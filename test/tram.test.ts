import assert from 'node:assert/strict';
import { test, type TestContext } from 'node:test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Game } from '../src/game.ts';
import { checksum, type Journey } from '../src/archive.ts';
import { restoreSolo } from '../src/saves.ts';
import { solo } from './fixtures/first-light.ts';
import { installed, controls, start, deliver, sign } from './fixtures/installed.ts';

async function signed(t:TestContext) {
  const run=await installed(t);
  const {act,go,rest}=run;
  await act(start);
  await go('ridge');
  const first=await go('cable');
  assert.equal(first.scene.encounter,null);
  assert.equal(first.scene.tram,null);
  assert.equal(first.scene.operator,null);
  await go('well');
  await act(deliver);
  await rest();
  assert.equal((await go('cable')).scene.encounter,null);
  await go('ridge'); await go('camp');
  const camp=await act(sign);
  assert.equal(camp.scene.tram?.status,'tied');
  assert.ok(camp.scene.signs.some(line=>line.includes('索桥')));
  return run;
}

test('灯罩签收后才见倒雪，值班按白崖的钟。无意搭车仍可照常去井边或走下山',async t=>{
  const {go,open,rest}=await signed(t);
  await go('ridge');
  const deck=await go('cable');
  assert.equal(deck.scene.encounter?.form,'ray');
  assert.equal(deck.scene.encounter?.phase,'available');
  assert.equal(deck.scene.keeper?.leg,'up');
  assert.equal(deck.scene.operator?.name,'芬恩');
  assert.equal(deck.scene.operator?.working,true);
  assert.ok(deck.scene.signs.some(line=>line.includes('往天上')));
  assert.equal(deck.scene.tram?.status,'tied');
  assert.deepEqual((await open()).scene,deck.scene);
  let page=deck;
  for(let i=0;i<24 && page.scene.clock!=='21:30';i++) page=await rest();
  assert.equal(page.scene.clock,'21:30');
  assert.equal(page.scene.operator?.id,'lift-hand');
  const closed=await rest();
  assert.equal(closed.scene.clock,'22:00');
  assert.equal(closed.scene.operator,null);
  const well=await go('well');
  assert.equal(well.scene.operator?.id,'lift-hand');
  assert.equal(well.scene.operator?.working,false);
  assert.equal(well.scene.tram,null);
  assert.equal(well.scene.encounter,null);
  assert.equal((await go('cable')).scene.encounter?.phase,'available');
  await go('ridge');
  assert.equal((await go('camp')).scene.tram?.status,'tied');
});

async function deck(t:TestContext) {
  const run=await signed(t);
  await run.go('ridge');
  await run.go('cable');
  const fight=(move:'engage'|'skirt'|'leave'|'guard'|'chime'|'call'|'pulse'|'claim')=>run.act({type:'encounter',move});
  const step=(cell:number)=>run.act({type:'encounter',move:'step',cell});
  return {...run,fight,step};
}

test('听铃鳐以出手前的落点追列再追行，拨钟不换拍，撤离重遇仍接上次的出手',async t=>{
  const {act,fight,step,go}=await deck(t);
  await act({type:'equip',item:'bell'});
  const start=await fight('engage');
  assert.deepEqual(start.scene.encounter?.danger,[0,3,6]);
  assert.match(start.scene.encounter!.intent,/列/);
  assert.ok(!start.forecast.encounter?.choices.call);
  assert.doesNotMatch(start.steps.at(-1)!.label,/萤火/);
  const pause=await act({type:'invoke',item:'bell'});
  const before=pause.scene.encounter!;
  assert.equal(before.beat,0);
  assert.deepEqual(before.danger,[0,3,6]);
  const side=await step(4);
  assert.equal(side.scene.encounter!.vigor.hp,before.vigor.hp);
  assert.deepEqual(side.scene.encounter!.log,pause.forecast.encounter!.choices['step-4']!.log);
  assert.deepEqual(side.scene.encounter!.danger,[3,4,5]);
  assert.match(side.scene.encounter!.intent,/行/);
  const front=await step(1);
  assert.deepEqual(front.scene.encounter!.danger,[1,4,7]);
  assert.equal(front.scene.encounter!.vigor.hp,before.vigor.hp);
  assert.equal((await fight('leave')).scene.tram?.status,'tied');
  await go('well');
  const again=await go('cable');
  assert.equal(again.scene.encounter?.phase,'withdrawn');
  assert.equal(again.scene.encounter?.position,1);
  assert.deepEqual(again.scene.encounter?.danger,[1,4,7]);
  assert.equal((await fight('engage')).scene.encounter?.beat,2);
  assert.equal((await fight('guard')).scene.encounter?.vigor.hp,before.vigor.hp-1);
});

async function quiet(t:TestContext) {
  const run=await deck(t);
  const {fight,step}=run;
  assert.deepEqual((await fight('engage')).scene.encounter?.fixture,{cell:0,name:'站铃'});
  await step(0);
  const heard=await fight('chime');
  assert.ok(heard.forecast.encounter?.choices.call);
  assert.match(heard.steps.at(-1)!.label,/站铃/);
  const page=await fight('call');
  assert.equal(page.scene.encounter?.phase,'peace');
  assert.equal(page.scene.tram?.status,'ready');
  assert.equal(page.scene.tram?.night,true);
  assert.match(page.steps.at(-1)!.label,/夜.*牵车/);
  return run;
}

test('喊话平息后，值班钟响过，听铃鳐仍能在夜里牵车',async t=>{
  const {rest,open}=await quiet(t);
  let v=await open();
  for(let i=0;i<12 && v.scene.operator;i++) v=await rest();
  assert.equal(v.scene.operator,null);
  assert.equal(v.scene.tram?.status,'ready');
  assert.equal(v.scene.tram?.ticket,'双面车票');
  assert.equal(v.scene.encounter?.remains,0);
});

test('选择解绳绕行，白班通车，收班停运，井边仍有芬恩，平台不再刷鳐',async t=>{
  const {fight,rest,go}=await deck(t);
  const freed=await fight('skirt');
  assert.equal(freed.scene.encounter?.phase,'passed');
  assert.match(freed.steps.at(-1)!.label,/解开缆绳/);
  assert.equal(freed.scene.tram?.night,false);
  assert.equal(freed.scene.tram?.status,'ready');
  let page=freed;
  for(let i=0;i<12 && page.scene.operator;i++) page=await rest();
  assert.equal(page.scene.tram?.status,'closed');
  assert.equal((await go('well')).scene.operator?.id,'lift-hand');
  const again=await go('cable');
  assert.equal(again.scene.encounter?.phase,'passed');
  assert.equal(again.scene.tram?.status,'closed');
  assert.equal(again.scene.encounter?.remains,0);
});

test('打败听铃鳐，车票在吊篮里，四份残魂只收一次',async t=>{
  const {game,open,fight,step}=await deck(t);
  const before=await fight('engage');
  await step(4);
  await fight('pulse'); await fight('pulse');
  const end=await fight('pulse');
  assert.equal(end.scene.encounter?.phase,'won');
  assert.equal(end.scene.tram?.night,false);
  assert.equal(end.scene.tram?.ticket,'双面车票');
  assert.equal(end.scene.encounter?.remains,4);
  assert.equal(end.state.balances.jug,before.state.balances.jug);
  const after=await fight('claim');
  assert.equal(after.state.balances.jug,before.state.balances.jug!+4);
  assert.equal(after.scene.encounter?.remains,0);
  const saved=await open();
  const twice=await game.handle({...solo,op:'act',actionId:'twice',expectedVersion:after.state.version,
    action:{type:'encounter',move:'claim'}});
  assert.ok('result' in twice && !twice.result.ok);
    assert.deepEqual(await open(),saved);
});

const ride={type:'tram',move:'ride',from:'cable'} as const;
const climb={type:'tram',move:'ride',from:'camp'} as const;
const send={type:'tram',move:'send',from:'cable'} as const;

test('正面一趟车花半小时，留守同伴不被卷走。按出发地验票，重发、改站和再次使用不重复扣票',async t=>{
  const {act,open,game}=await quiet(t);
  const start=await act({type:'party',move:'wait',id:'night'});
  assert.equal(start.forecast.tram?.ride.after?.ticks,1);
  assert.equal(start.forecast.tram?.ride.after?.place,'野地营火');
  const arrival=await act(ride);
  assert.equal(arrival.steps.at(-1)?.turn?.ticks,1);
  assert.match(arrival.steps.at(-1)!.label,/缆车.*营火/);
  assert.equal(arrival.scene.here.id,'camp');
  assert.equal(arrival.party[0]?.at,'cable');
  assert.equal(arrival.scene.tram?.status,'used');
  assert.equal(arrival.forecast.tram?.ride.reason,'punched');
  assert.equal(arrival.forecast.tram?.send,null);
  assert.deepEqual(arrival.state.balances,start.state.balances);
  assert.equal(arrival.scene.clock,start.forecast.tram?.ride.after?.clock);
  const before=await open();
  const twice=await game.handle({...solo,op:'act',...arrival.steps.at(-1)!});
  assert.ok('result' in twice && twice.result.ok);
  for(const action of [ride,climb,send]) {
    const denied=await game.handle({...solo,op:'act',expectedVersion:arrival.state.version,
      actionId:'bad-'+action.from+action.move,action});
    assert.ok('result' in denied && !denied.result.ok);
  }
  assert.deepEqual(await open(),before);
});

test('05:30 托运，仓库在日结时只收一份，06:00 补上新孔。再坐车下山带着同行者，邮差仍在井边',async t=>{
  const {game,go,act,rest}=await quiet(t);
  let before=await go('well');
  for(let i=0;i<48 && before.scene.innClock!=='05:00';i++) before=await rest();
  assert.equal(before.scene.keeper?.id,'well-keeper');
  before=await go('cable');
  assert.equal(before.scene.innClock,'05:30');
  assert.equal(before.scene.tram?.working,false);
  assert.equal(before.forecast.tram?.send?.after?.jug,3);
  const receipt=await act(send);
  assert.equal(receipt.scene.innClock,'06:00');
  assert.equal(receipt.scene.here.id,'cable');
  assert.equal(receipt.scene.tram?.status,'ready');
  assert.equal(receipt.scene.tram?.working,true);
  assert.equal(receipt.state.balances.jug,3);
  assert.equal(receipt.state.consumed,before.state.consumed+4);
  assert.match(receipt.steps.at(-1)!.label,/1 份魂.*仓库/);
  const save=await game.handle({...solo,op:'export'});
  assert.ok('data' in save);
  const [prior,after]=save.data.snapshots.slice(-2).map(row=>row.state.region!);
  assert.equal(after!.town!.last!.opening,prior!.town!.reserve+1);
  assert.equal(after!.town!.reserve,after!.town!.last!.closing);
  assert.equal(after!.punch?.tick,prior!.ticks);
  const down=await act(ride);
  assert.equal(down.scene.innClock,'06:30');
  assert.equal(down.party[0]!.at,'camp');
  assert.equal(down.scene.keeper,null);
  assert.equal(down.scene.tram?.status,'used');
  assert.equal(down.scene.shade?.phase,'offer');
});

test('同一天正反面共用一个孔。托运不算消耗，不增减运费。壶空、出发站错、日结付不起都不改账',async t=>{
  const {game,act,open}=await quiet(t);
  const before=await open();
  const other={...solo,branchId:'morning'};
  await game.handle({...solo,op:'fork',atVersion:before.state.version,newBranch:other.branchId});
  const delivered=await act(send);
  assert.equal(delivered.state.balances.jug,before.state.balances.jug!-1);
  assert.equal(delivered.state.consumed,before.state.consumed);
  assert.equal(delivered.scene.here.id,'cable');
  assert.equal(delivered.forecast.tram?.ride.reason,'punched');
  assert.equal(delivered.forecast.tram?.send?.reason,'punched');
  assert.equal(delivered.scene.shade?.count,before.scene.shade?.count);
  const next=controls(game,other);
  const deny=async (action:typeof send|typeof ride|typeof climb,reason:string,id:string)=>{
    const page=await next.open();
    const result=await game.handle({...other,op:'act',expectedVersion:page.state.version,actionId:id,action});
    assert.ok('result' in result && !result.result.ok && result.result.reason===reason);
    assert.deepEqual(await next.open(),page);
  };
  await deny(climb,'out_of_reach','wrong');
  await next.act({type:'power',from:'jug',deviceId:'lamp',amount:4});
  await next.act({type:'lamp',on:false});
  let page=await next.go('well');
  for(let i=0;i<48 && page.scene.innClock!=='05:00';i++) page=await next.rest();
  page=await next.go('cable');
  assert.equal(page.scene.innClock,'05:30');
  assert.equal(page.forecast.tram?.send?.reason,'insufficient');
  await deny(send,'insufficient','day');
  await next.act({type:'power',from:'jug',deviceId:'lamp',amount:4});
  await deny(send,'insufficient','empty');
  await deny(ride,'insufficient','emptyday');
});

test('分叉一边坐车一边托运，同版恢复后账和孔仍各自独立。验票包括失败回执、起点和出发站',async t=>{
  const {game,open,act}=await quiet(t);
  const before=await open();
  const other={...solo,branchId:'cargo'};
  await game.handle({...solo,op:'fork',atVersion:before.state.version,newBranch:other.branchId});
  const freight=controls(game,other);
  const sent=await freight.act(send);
  await act(ride);
  const deny=await game.handle({...other,op:'act',expectedVersion:sent.state.version,actionId:'used',action:ride});
  assert.ok('result' in deny && !deny.result.ok && deny.result.reason==='punched');
  const stale=await game.handle({...other,op:'act',expectedVersion:before.state.version,actionId:'late',action:send});
  assert.ok('result' in stale && !stale.result.ok && stale.result.reason==='stale_version');
  await assert.rejects(game.handle({...other,op:'act',expectedVersion:sent.state.version,actionId:'extra',
    action:{...send,amount:2}}),/invalid_action/);
  const save=await game.handle({...solo,op:'export'});
  assert.ok('data' in save);
  const root=mkdtempSync(join(tmpdir(),'white-tram-'));
  t.after(()=>rmSync(root,{recursive:true,force:true}));
  const dest=join(root,'吊篮');
  const reject=async (edit:(data:Journey)=>void)=>{
    const data=structuredClone(save.data);
    edit(data);
    await assert.rejects(restoreSolo({...save,data,sha256:checksum(data)},dest),/缆车|车票/);
  };
  await reject(data=>Object.assign(data.events.find(e=>e.actionId==='used')!.action,{price:0}));
  await reject(data=>Object.assign(data.events.find(e=>e.actionId==='used')!.result,{reason:'insufficient'}));
  await reject(data=>Object.assign(data.events.find(e=>e.action.type==='tram' && e.result.ok)!.action,{from:'camp'}));
  await reject(data=>data.snapshots.at(-1)!.state.region!.punch!.tick++);
  await reject(data=>data.snapshots.at(-1)!.state.region!.town!.reserve++);
  await reject(data=>data.snapshots.at(-1)!.state.encounters!.cable!.phase='passed');
  await reject(data=>Object.assign(data.snapshots[0]!.state,{encounters:{cable:data.snapshots.at(-1)!.state.encounters!.cable}}));
  await assert.rejects(restoreSolo({...save,content:'east-bridge-2+snow-2'},dest),/内容包/);
  await restoreSolo(save,dest);
  const fresh=new Game(join(dest,'game.sqlite'));
  try {
    assert.deepEqual(await controls(fresh).open(),await open());
    assert.deepEqual(await controls(fresh,other).open(),await freight.open());
  } finally { fresh.close(); }
});

test('平台上的同伴看得见芬恩和鳐，票孔和账只由旅人查看，留守的桥头守卫不知山上情形',async t=>{
  const {game,act,open}=await quiet(t);
  const page=await act(send);
  const ask=async (viewer:string)=>{
    const request=await game.handle({...solo,op:'tell',viewer,mode:'tavern',requestId:'see-'+viewer,
      expectedVersion:page.state.version,prompt:'我想听听芬恩怎么说。'});
    assert.ok('prompt' in request);
    return request.prompt;
  };
  const player=await ask('player');
  assert.match(player,/双面车票.*托运.*灰港.*06:00/);
  assert.match(player,/听铃鳐.*夜/);
  const other=await ask('night');
  assert.match(other,/芬恩/);
  assert.match(other,/听铃鳐/);
  assert.doesNotMatch(other,/托运|随身壶|仓库|运费|车票|怎么说/);
  assert.doesNotMatch(await ask('witness'),/芬恩|听铃鳐|车票/);
  assert.equal(page.bonds.targets.filter(item=>item.id==='lift-hand').length,1);
  assert.ok(!page.bonds.targets.some(item=>item.id==='switch-pass'));
  assert.equal((await open()).state.version,page.state.version);
});
