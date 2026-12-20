import assert from 'node:assert/strict';
import {test} from 'node:test';
import {chromium} from 'playwright-core';
import type {WorldGame} from '../fixtures/generated.ts';
import {startWorld} from '../fixtures/generated.ts';
import {filmPage} from '../fixtures/world-film.ts';
import {reader} from '../fixtures/world-talk.ts';

type Snapshot=ReturnType<WorldGame['open']>;

test('同一入野快照分出无灯、提灯、插灯三支，实走原界，折返只保留插灯的一支',async t=>{
  const seed='北岸旧渡·三次折返';
  const host=await startWorld({file:':memory:',port:0,seed});
  t.after(()=>host.close());
  const browser=await chromium.launch({channel:process.env.SOUL_BROWSER||'chrome'});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:390,height:844},locale:'zh-CN',isMobile:true,
    hasTouch:true,reducedMotion:'reduce'});
  await filmPage(page,t,[3,8],'returns','standalone',seed);
  const errors:string[]=[];
  page.on('pageerror',e=>errors.push(e.message));
  const v=reader(page);
  const read=async(op:string,run:()=>Promise<unknown>)=>{
    const [response]=await Promise.all([page.waitForResponse(r=>r.url()===host.url+'/api' &&
      r.request().postDataJSON()?.op===op),run()]);
    assert.equal(response.status(),200);
    const s=await response.json() as Snapshot&{result?:{ok:boolean;reason?:string}};
    if(op==='act') assert.ok(s.result?.ok,s.result?.reason);
    await v.el('main[data-ready=yes][data-branch="'+s.branchId+'"][data-version="'+s.state.version+'"]:not([aria-busy=true])').waitFor();
    await v.el('#stage[data-render=three] #world:not([data-moving])[data-art-state=ready]').waitFor();
    if(process.env.SOUL_ROUTE_FILM) await page.waitForTimeout(260);
    return s;
  };
  const home=await read('open',()=>page.goto(host.url));
  const gate=home.scene.exits.find(e=>e.kind==='boundary')!;
  const cross=async()=>{
    await v.click('[data-tab=route]');
    await v.el('[data-go][data-exit="'+gate.exit+'"]').tap();
    const s=await read('act',()=>v.el('#confirm').tap());
    assert.equal(s.steps.at(-1)?.crossing?.exit,gate.exit);
    return s;
  };
  const base=await cross(),field=base.scene.frame;
  assert.equal(base.state.version,1);
  assert.ok(field.layout && !field.retained && !base.state.on);
  const ids=new Set<string>();
  for(const mode of ['dark','lamp','plant'] as const) {
    await v.click('#save');await v.el('#version').selectOption('1');
    let s=await read('fork',()=>v.el('#fork').tap());
    ids.add(s.branchId);
    assert.deepEqual(s.scene,base.scene);
    assert.deepEqual(s.state,base.state);
    if(mode==='lamp') s=await read('act',()=>v.el('#lamp').tap());
    if(mode==='plant') {
      await v.click('[data-tab=world]');await v.click('[data-chapter=field]');await v.click('[data-op=plant]');
      await v.click('#close');await v.version(1);
      await v.click('[data-op=plant]');
      s=await read('act',()=>v.el('#confirm').tap());
    }
    assert.equal(s.scene.here.lit,mode!=='dark');
    assert.equal(s.scene.frame.retained,mode==='plant');
    assert.equal(s.state.on,mode==='lamp');
    const resume=await read('open',()=>page.reload());
    assert.deepEqual(resume.scene,s.scene);
    assert.deepEqual(resume.state,s.state);
    const street=await cross();
    assert.equal(street.scene.frame.layout,home.scene.frame.layout);
    const back=await cross();
    assert.equal(back.branchId,s.branchId);
    assert.equal(back.scene.frame.scene,field.scene);
    assert.equal(back.scene.frame.layout===field.layout,mode==='plant');
    assert.equal(back.scene.frame.visit,mode==='plant'?1:2);
    assert.equal(back.scene.frame.retained,mode==='plant');
    assert.equal(back.scene.here.sky,'eternal');
    assert.equal(back.scene.here.settled,false);
    await v.click('#save');
    const parent=await read('open',()=>v.el('#body [data-branch=main]').tap());
    assert.deepEqual(parent.scene,base.scene);
    assert.deepEqual(parent.state,base.state);
  }
  assert.equal(ids.size,3);
  assert.deepEqual(errors,[]);
});
