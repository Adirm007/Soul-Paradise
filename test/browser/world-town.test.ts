import { filmPage } from '../fixtures/world-film.ts';
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {chromium} from 'playwright-core';
import type {WorldGame} from '../fixtures/generated.ts';
import {opposite} from '../../src/world/scene.ts';
import {position} from '../../src/world/space.ts';
import {startWorld} from '../fixtures/generated.ts';
import {mockModel} from '../fixtures/world-model.ts';
import {reader} from '../fixtures/world-talk.ts';

type Snapshot=ReturnType<WorldGame['open']>;
type Exit=Snapshot['scene']['exits'][number];
const keys={north:'w',south:'s',east:'d',west:'a'};

// 只用公开回执选择可见的街面和踏步。补全服务给用途与相对方向，门号和楼梯均由本地确定。
for (const width of [1280,320]) test(width+' 宽，两段街面各开同名铺，梯腰转镜重连，逐门回原街',async t=>{
  const mobile=width===320,seed=mobile?'晴天的船帆':'码头收件';
  const name=mobile?'木帆修理铺':'羊毛商店';
  let proposal:object={};
  const model=await mockModel(()=>JSON.stringify({place:proposal}));
  t.after(()=>model.close());
  const server=await startWorld({port:0,file:':memory:',seed,model:model.options});
  t.after(()=>server.close());
  const browser=await chromium.launch({channel:process.env.SOUL_BROWSER||'chrome',
    args:[mobile?'--disable-webgl':'--enable-unsafe-swiftshader']});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width,height:mobile?844:800},hasTouch:mobile,isMobile:mobile,reducedMotion:'reduce'});
  await filmPage(page,t,[1],'town','standalone-mock-model',seed);
  const errors:string[]=[];
  page.on('pageerror',e=>errors.push(e.message));
  t.after(()=>assert.deepEqual(errors,[]));
  const {el,version,choose,ask}=reader(page);
  async function press(selector:string) {
    const button=el(selector);
    if (mobile) await button.tap();else await button.click();
    await el('main:not([aria-busy=true])').waitFor();
  }
  async function capture(op:'act'|'open',perform:()=>Promise<unknown>) {
    const request=page.waitForResponse(r=>r.url().endsWith('/api') && r.request().method()==='POST' &&
      r.request().postDataJSON()?.op===op);
    await perform();
    const reply=await request;
    assert.ok(reply.ok());
    const data=await reply.json() as Snapshot;
    await version(data.state.version);
    return data;
  }
  const act=(selector:string)=>capture('act',()=>press(selector));
  async function go(exit:Exit) {
    await press('[data-tab=route]');
    await press('[data-go="'+exit.id+'"]');
    const next=await act('#confirm');
    assert.equal(next.steps.at(-1)?.crossing?.exit,exit.exit);
    assert.equal(next.scene.here.id,exit.id);
    return next;
  }
  const arrived=await capture('open',()=>page.goto(server.url));
  const city=arrived.scene.frame.layout;
  let at=arrived;
  const addresses:Exit[]=[];
  for (let i=0;i<2;i++) {
    const street=at.scene.here;
    const kind=at.scene.templates.find(p=>p.kind==='room')!;
    const frontage=kind.frontages?.[0];
    assert.ok(frontage);
    const room='楼上库房'+(i+1);
    proposal={name,frontage,template:kind.id,zones:[{id:'store',name:room,way:'up',from:'entry',
      style:'timber',access:'stairs',layout:{furniture:['counter','crate','stool'],rules:[]}}]};
    await choose('model');
    await ask('在这条街的另一处门面找一家叫'+name+'的铺子，楼上有库房。');
    await press('#offer');
    assert.ok((await el('#body').innerText()).includes(room));
    const built=await act('#confirm');
    assert.equal(built.state.ticks,at.state.ticks);
    const door=built.scene.exits.find(e=>e.name===name && e.side===frontage)!;
    assert.equal(door.kind,'door');
    addresses.push(door);
    let inside=await go(door);
    if (!inside.scene.here.lit) inside=await act('#lamp');
    assert.notEqual(inside.scene.frame.layout,city);
    assert.ok(inside.scene.here.room);
    const upper=await act('[data-way=up]');
    assert.equal(upper.scene.space.name,room);
    const stair=upper.scene.space.links.find(l=>l.to==='store')!;
    // 人已在上口，沿梯的外法线退到第一处平台。以下每个按钮均取自实际相邻的踏步。
    let mid=await capture('act',()=>page.keyboard.press(keys[stair.side]));
    assert.equal(mid.scene.space.foot.key,position(stair.path.at(-2)!));
    for (let step=stair.path.length-3;step>=Math.floor(stair.path.length/2);step--) {
      await press('[data-tab=here]');
      mid=await act('[data-step="'+position(stair.path[step]!)+'"]');
    }
    assert.equal(mid.scene.space.deck,null);
    assert.equal(mid.state.ticks,inside.state.ticks);
    for (let turn=0;turn<4;turn++) await press('#right');
    const resumed=await capture('open',()=>page.reload());
    assert.deepEqual(resumed.scene.frame.support,mid.scene.frame.support);
    assert.deepEqual(resumed.scene.space.foot,mid.scene.space.foot);
    assert.deepEqual(resumed.scene.space.transit,mid.scene.space.transit);
    const downstairs=await act('[data-way=down]');
    at=await go(downstairs.scene.exits.find(e=>e.exit===door.exit)!);
    assert.equal(at.scene.here.id,street.id);
    assert.equal(at.scene.frame.layout,city);
    assert.equal(at.scene.space.foot.key,door.gate.key);
    assert.equal(at.scene.space.facing,opposite[door.side]);
    assert.equal(at.scene.exits.find(e=>e.exit===door.exit)?.open,true);
    assert.ok(await el('#scroll').evaluate(e=>e.scrollWidth<=e.clientWidth+1));
    if (!i) {
      const streetExit=at.scene.exits.find(e=>e.kind==='street')!;
      const before=at;
      at=await go(streetExit);
      assert.equal(at.scene.frame.layout,city);
      assert.equal(at.state.ticks,before.state.ticks+streetExit.ticks);
      assert.notDeepEqual(at.scene.frame.origin,before.scene.frame.origin);
    }
  }
  assert.equal(new Set(addresses.map(e=>e.id)).size,2);
  assert.equal(new Set(addresses.map(e=>e.exit)).size,2);
  assert.equal(model.prompts.length,2);
});
