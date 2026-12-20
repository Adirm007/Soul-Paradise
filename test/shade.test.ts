import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Game } from '../src/game.ts';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { checksum, type Journey } from '../src/archive.ts';
import { restoreSolo } from '../src/saves.ts';
import type { Action } from '../src/rules.ts';
import { read, solo } from './fixtures/first-light.ts';

import { installed, controls, letter, start, deliver, sign } from './fixtures/installed.ts';

test('换灯罩 · 领件从仓库预留一份，旅人还没领钱。交还原件撤单，信件、镜灯和段钟不动',async t=>{
  const {game,open,act,go}=await installed(t);
  const camp=await open();
  assert.equal(camp.scene.shade?.phase,'offer');
  const taken=await act(start);
  assert.equal(taken.scene.shade?.phase,'carry');
  assert.equal(taken.scene.shade?.held,1);
  assert.equal(taken.scene.clock,camp.scene.clock);
  assert.deepEqual(taken.state.balances,camp.state.balances);
  const returned=await act({type:'shade',move:'cancel'});
  assert.deepEqual(returned.scene.shade,camp.scene.shade);
  assert.deepEqual(returned.scene.mail,camp.scene.mail);
  const data=await game.handle({...solo,op:'export'});
  assert.ok('data' in data);
  assert.deepEqual(data.data.snapshots.slice(-3).map(row=>row.state.region!.town!.reserve),[180,179,180]);
  assert.equal((await go('ridge')).scene.here.source,'beacon');
});

test('交接后跟着诺尔下山，营火签收只付一次，邮差回井边，次日再跑',async t=>{
  const {game,open,act,go,rest}=await installed(t);
  const camp=await act(start);
  const deny=async (action:Action)=>{
    const before=await open();
    const result=await game.handle({...solo,op:'act',expectedVersion:before.state.version,
      actionId:'no-'+before.state.version+'-'+action.type+('move' in action?action.move:''),action});
    assert.ok('result' in result && !result.result.ok);
    assert.deepEqual(await open(),before);
  };
  await deny(deliver);
  await deny(start);
  await go('ridge'); await go('cable'); await go('well');
  const wash=await act(deliver);
  assert.equal(wash.scene.keeper?.leg,'wash');
  await deny(deliver);
  await deny(sign);
  assert.equal((await rest()).scene.keeper?.leg,'down');
  for (const place of ['cable','ridge']) {
    const view=await go(place);
    assert.equal(view.scene.keeper?.id,'well-keeper');
    assert.equal(view.scene.keeper?.leg,'down');
    assert.equal(view.scene.shade?.phase,'down');
    assert.ok(!view.scene.mail?.letter);
    assert.equal(view.scene.mail?.status,'installed');
  }
  const arrival=await go('camp');
  assert.equal(arrival.scene.keeper?.leg,'stop');
  assert.equal(arrival.scene.shade?.phase,'ready');
  assert.deepEqual(arrival.scene.mail,camp.scene.mail);
  const paid=await act(sign);
  assert.equal(paid.scene.shade?.phase,'done');
  assert.equal(paid.scene.shade?.count,1);
  assert.equal(paid.scene.shade?.held,0);
  assert.equal(paid.state.balances.jug,camp.state.balances.jug!+1);
  const twice=await game.handle({...solo,op:'act',...paid.steps.at(-1)!});
  assert.ok('result' in twice && twice.result.ok);
  assert.deepEqual(twice,paid);
  assert.deepEqual((await open()).state,paid.state);
  await deny(sign);
  await deny(start);
  assert.equal((await go('ridge')).scene.keeper?.leg,'up');
  assert.equal((await go('cable')).scene.keeper?.leg,'up');
  const home=await go('well');
  assert.equal(home.scene.keeper?.id,'well-keeper');
  assert.equal(home.scene.keeper?.leg,undefined);
  for (let i=20;i<48;i++) await rest();
  await go('cable'); await go('ridge'); await go('camp');
  const next=await act(start);
  assert.equal(next.scene.shade?.count,1);
  assert.equal(next.scene.shade?.held,1);
  assert.equal(next.state.balances.jug,4);
  await go('ridge'); await go('cable'); await go('well');
  await act(deliver);
  await go('cable'); await go('ridge');
  const early=await go('camp');
  assert.equal(early.scene.keeper,null);
  await deny(sign);
  for(let i=0;i<4;i++) await rest();
  assert.equal((await open()).scene.keeper,null);
  const late=await act(sign);
  assert.equal(late.state.balances.jug,5);
  assert.equal(late.scene.shade?.count,2);
});

test('途中迁档 · 在途与退件两支各留原信，拒绝改仓库、改交件时刻、冒领、调换信件和伪装旧包',async t=>{
  const {game,act,go,rest}=await installed(t);
  const at=await act(start);
  const other={...solo,branchId:'cancel'};
  await game.handle({...solo,op:'fork',atVersion:at.state.version,newBranch:other.branchId});
  await controls(game,other).act({type:'shade',move:'cancel'});
  await go('ridge'); await go('cable'); await go('well'); await act(deliver);
  await rest(); await go('cable');
  const save=await game.handle({...solo,op:'export'});
  assert.ok('data' in save);
  const root=mkdtempSync(join(tmpdir(),'second-trip-'));
  t.after(()=>rmSync(root,{recursive:true,force:true}));
  const dest=join(root,'在途');
  const reject=async (edit:(data:Journey)=>void)=>{
    const data=structuredClone(save.data);
    edit(data);
    await assert.rejects(restoreSolo({...save,data,sha256:checksum(data)},dest),/换灯罩/);
  };
  await reject(data=>data.snapshots.at(-1)!.state.region!.town!.reserve++);
  await reject(data=>data.snapshots.at(-1)!.state.region!.shade!.job!.given!--);
  await reject(data=>data.snapshots.at(-1)!.state.balances.jug!++);
  await reject(data=>data.snapshots.at(-1)!.state.region!.mail!.letter='另一个人的信');
  await reject(data=>Object.assign(data.events.find(e=>e.action.type==='shade')!.action,{fee:2}));
  await assert.rejects(restoreSolo({...save,content:'east-bridge-1+snow-1'},dest),/内容包/);
  await restoreSolo(save,dest);
  const newer=new Game(join(dest,'game.sqlite'));
  try {
    assert.deepEqual(await read(newer),await read(game));
    assert.deepEqual(await read(newer,other),await read(game,other));
    const next=controls(newer);
    await next.go('ridge'); await next.go('camp');
    const paid=await next.act(sign);
    assert.equal(paid.scene.mail?.letter,letter);
    assert.equal(paid.state.balances.jug,8);
    assert.equal((await read(newer,other)).state.balances.jug,7);
    assert.equal((await read(newer,other)).scene.shade?.phase,'offer');
  } finally {newer.close();}
});

test('缺粮时诺尔与灯罩都停在山脊。正常日结先付四份，不能提前动用运费',async t=>{
  const {game,go,act,rest,open}=await installed(t);
  await act(start); await go('ridge'); await go('cable'); await go('well');
  for(let i=13;i<44;i++) await rest();
  await act(deliver); await rest(); await go('cable');
  const ridge=await go('ridge');
  assert.equal(ridge.scene.innClock,'05:30');
  assert.equal(ridge.scene.shade?.left,1);
  assert.equal(ridge.scene.keeper?.leg,'down');
  const empty={...solo,branchId:'empty'};
  await game.handle({...solo,op:'fork',atVersion:ridge.state.version,newBranch:empty.branchId});
  const other=controls(game,empty);
  await other.act({type:'power',deviceId:'lamp',from:'jug',amount:4});
  const before=await other.open();
  const failed=await game.handle({...empty,op:'act',expectedVersion:before.state.version,
    actionId:'dawn',action:{type:'travel',to:'camp'}});
  assert.ok('result' in failed && !failed.result.ok && failed.result.reason==='insufficient');
  assert.deepEqual(await other.open(),before);
  const camp=await go('camp');
  assert.equal(camp.scene.keeper?.leg,'stop');
  assert.equal(camp.state.balances.jug,3);
  assert.equal((await act(sign)).state.balances.jug,4);
  assert.equal((await open()).scene.shade?.phase,'done');
  assert.equal((await other.open()).scene.keeper?.leg,'down');
});

test('留守者只看见同站的灯罩与诺尔。旅行日志和模型不会把他同时留在井边',async t=>{
  const {game,act,go,rest}=await installed(t);
  await act(start);
  await go('ridge'); await act({type:'party',move:'wait',id:'night'});
  await go('cable'); await go('well'); await act(deliver); await rest(); await rest();
  const view=await rest();
  assert.equal(view.scene.keeper,null);
  const get=async (viewer:string)=>{
    const request=await game.handle({...solo,op:'tell',viewer,expectedVersion:view.state.version,
      mode:'tavern',requestId:'see-'+viewer});
    assert.ok('prompt' in request);
    return request.prompt;
  };
  const prompt=await get('night');
  assert.match(prompt,/诺尔.*灯罩/);
  assert.doesNotMatch(prompt,/等雪停了|井沿等信|运费|签收/);
  assert.doesNotMatch(await get('witness'),/灯罩|诺尔/);
  assert.doesNotMatch(await get('player'),/井沿等信/);
  const seen=await game.handle({...solo,op:'observe',viewer:'night',expectedVersion:view.state.version});
  assert.ok('here' in seen && seen.keeper?.leg==='down' && !seen.shade);
  const page=await game.handle({...solo,op:'tell',viewer:'night',expectedVersion:view.state.version,
    mode:'local',requestId:'note'});
  assert.ok('page' in page && page.page.text.includes('灯罩'));
});

test('井边交接交给模型演绎。旅人能另提做法，诺尔记得来信，旁人只见清洗，事实和下一步分开',async t=>{
  const {game,act,go,open}=await installed(t);
  await act(start);
  await go('ridge'); await go('cable'); await go('well');
  const view=await act(deliver);
  const line='我想拿纸拓下铜圈上的花纹，问诺尔能不能替我扶稳。';
  const request={...solo,op:'tell',mode:'tavern',prompt:line,expectedVersion:view.state.version};
  const ask=async (viewer:string)=>{
    const result=await game.handle({...request,viewer,requestId:'well-'+viewer});
    assert.ok('prompt' in result);
    return result.prompt;
  };
  const prompt=await ask('player');
  assert.ok(prompt.includes(line));
  assert.ok(prompt.includes(letter));
  assert.match(prompt,/诺尔.*半小时.*三段.*营火/);
  assert.match(prompt,/运费.*签收/);
  assert.match(prompt,/下一步.*玩家/);
  assert.doesNotMatch(prompt,/你先走|替玩家|不执行|不编造|避免中式|禁止|只能选择/);
  const other=await ask('night');
  assert.match(other,/诺尔.*灯罩/);
  assert.doesNotMatch(other,/等雪停了|拓下|运费|签收|回信上写着/);
  assert.doesNotMatch(await ask('witness'),/灯罩|井水|诺尔|拓下/);
  const local=await game.handle({...request,mode:'local',requestId:'well-log'});
  assert.ok('page' in local && !local.page.requests);
  assert.match(local.page.text,/诺尔.*灯罩.*半小时/);
  assert.doesNotMatch(local.page.text,/你先走|拓下/);
  assert.deepEqual((await open()).state,view.state);
});

test('灯罩只按货单记录，退件与交件不改好感，诺尔沿途使用同一人物编号',async t=>{
  const {game,go,act,rest}=await installed(t);
  for(const cancel of [true,false]) {
    const carry=await act(start);
    assert.equal(carry.scene.shade?.phase,'carry');
    assert.equal(carry.scene.shade.held,1);
    assert.ok(!carry.bonds.targets.some(item=>item.id==='lampshade'));
    const result=await game.handle({...solo,op:'act',expectedVersion:carry.state.version,
      actionId:'shade-bond-'+cancel,action:{type:'bond',move:'start',id:'lampshade',name:'小窗',title:''}});
    assert.ok('result' in result && !result.result.ok && result.result.reason==='invalid_target');
    if (!cancel) {
      await go('ridge'); await go('cable'); await go('well');
      await act({type:'bond',move:'start',id:'well-keeper',name:'',title:'搭档'});
    }
    const given=await act(cancel?{type:'shade',move:'cancel'}:deliver);
    assert.ok(!given.bonds.targets.some(item=>item.id==='lampshade'));
    assert.equal(given.scene.shade?.phase,cancel?'offer':'wash');
    if (!cancel) assert.equal(given.bonds.targets.find(p=>p.id==='well-keeper')?.score,0);
  }
  await rest(); await go('cable'); await go('ridge'); await go('camp');
  const paid=await act(sign);
  const noel=paid.bonds.targets.filter(item=>item.id==='well-keeper');
  assert.equal(noel.length,1);
  assert.equal(noel[0]!.title,'搭档');
  assert.equal(noel[0]!.score,0);
});
