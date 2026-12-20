import assert from 'node:assert/strict';
import { test, type TestContext } from 'node:test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { checksum } from '../src/archive.ts';
import { restoreSolo } from '../src/saves.ts';
import { Game } from '../src/game.ts';
import { read, solo } from './fixtures/first-light.ts';
import type { Action } from '../src/rules.ts';
import { snow } from '../src/content.ts';

async function start(t:TestContext,chime=false) {
  const game = new Game(':memory:',undefined,'mountain-mail');
  t.after(()=>game.close());
  let view = await read(game);
  let id = 0;
  const act = async (action:Action) => {
    const next = await game.handle({...solo,op:'act',expectedVersion:view.state.version,actionId:'pass-'+ ++id,action});
    assert.ok('result' in next && next.result.ok,JSON.stringify(action));
    view = next;
    return view;
  };
  const go = (to:string)=>act({type:'travel',to});
  await go('bridge');
  if (chime) await act({type:'evidence',clue:'chime'});
  await go('street');
  await go('camp');
  return {game,act,go,camp:view};
}

test('野地营火出发，三段入天井，正午只落在山城，灰港仍是清晨',async t=>{
  const {game,go,act,camp} = await start(t);
  assert.equal(camp.scene.clock,'06:30');
  assert.ok(camp.scene.known.includes('ridge'));
  assert.ok(!camp.scene.known.includes('well'));
  const ridge = await go('ridge');
  assert.equal(ridge.scene.here.sky,'eternal');
  assert.equal(ridge.scene.here.lit,false);
  assert.equal(ridge.scene.detail,null);
  assert.equal(ridge.scene.clock,'11:00');
  assert.equal(ridge.state.lives.player!.sanity!.current,38);
  const cable = await go('cable');
  assert.equal(cable.scene.here.sky,'eternal');
  assert.equal(cable.scene.here.source,'fire');
  assert.ok(!cable.scene.here.settled);
  assert.equal(cable.forecast.routes.well?.after?.clock,'12:00');
  const noon = await go('well');
  assert.equal(noon.scene.clock,'12:00');
  assert.equal(noon.scene.here.name,'日井镇');
  assert.equal(noon.scene.here.source,'sun');
  assert.equal(noon.scene.keeper?.id,'well-keeper');
  assert.ok(noon.scene.here.settled && !noon.scene.here.canSpawn);
  assert.equal(noon.state.lives.player!.sanity!.current,40);
  assert.equal(noon.state.day,0);
  const watch = await game.handle({...solo,op:'observe',viewer:'witness',expectedVersion:noon.state.version});
  assert.ok('clock' in watch && watch.clock==='08:00' && watch.here.sky==='morning');
  assert.ok(!watch.known.includes('well'));
  for (let i=0;i<2;i++) await act({type:'segment',activity:'rest'});
  const later = await read(game);
  assert.equal(later.scene.clock,'13:00');
  assert.equal(later.scene.here.source,'fire');
  assert.equal(later.state.lives.player!.sanity!.recoverableMax,94);
  const ledge=await go('cable');
  assert.ok('place' in ledge.forecast.home && ledge.forecast.home.place==='日井镇');
  assert.equal((await act({type:'escort'})).scene.here.id,'well');
});

const message='天井里的人也要翻过手心晒太阳吗？';
test('同一只邮箱带灯芯去，送镜片回。同行见匣不见字，不在端点的人不能隔空开信',async t=>{
  const {game,act,go,camp} = await start(t);
  const post = await act({type:'mail',move:'send',words:message});
  assert.equal(post.scene.clock,camp.scene.clock);
  assert.deepEqual(post.state.balances,camp.state.balances);
  assert.equal(post.scene.mail?.status,'up');
  assert.equal(post.scene.mail?.cargo,'白麻灯芯');
  assert.equal(post.scene.mail?.reply,undefined);
  const fuel = await act({type:'power',from:'jug',deviceId:'lamp',amount:2});
  const ridge = await go('ridge');
  assert.equal(ridge.scene.mail?.status,'up');
  assert.equal(ridge.scene.mail?.cargo,'白麻灯芯');
  assert.equal(ridge.scene.mail?.letter,undefined);
  assert.equal(ridge.scene.remaining,fuel.scene.remaining-1);
  assert.equal((await go('cable')).scene.mail?.status,'up');
  const well = await go('well');
  assert.equal(well.scene.mail?.status,'arrived');
  assert.equal(well.scene.mail?.letter,message);
  assert.ok(!well.scene.mail?.reply);
  const night = await game.handle({...solo,op:'observe',viewer:'night',expectedVersion:well.state.version});
  assert.ok('known' in night && night.mail?.status==='arrived');
  assert.doesNotMatch(JSON.stringify(night),/翻过手心/);
  const rest=await act({type:'segment',activity:'rest'});
  assert.equal(rest.scene.mail?.status,'down');
  assert.equal(rest.scene.mail?.cargo,'银背镜片');
  assert.match(rest.scene.mail?.reply??'',/太阳/);
  await go('cable');
  const crossing=await go('ridge');
  assert.equal(crossing.scene.mail?.status,'down');
  assert.equal(crossing.scene.mail?.reply,undefined);
  const back=await go('camp');
  assert.equal(back.scene.mail?.status,'ready');
  assert.equal(back.scene.mail?.reply,rest.scene.mail?.reply);
  assert.equal(back.scene.clock,'10:00');
  const collected=await act({type:'mail',move:'take'});
  assert.equal(collected.scene.mail?.status,'carried');
  assert.deepEqual(collected.state.balances,back.state.balances);
  const last = await go('ridge');
  assert.equal(last.scene.remaining,0);
  assert.equal(last.scene.here.lit,false);
  const dark=await game.handle({...solo,op:'act',actionId:'dark',expectedVersion:last.state.version,action:{type:'mail',move:'install'}});
  assert.ok('result' in dark && !dark.result.ok && dark.result.reason==='need_light');
  await act({type:'power',from:'jug',deviceId:'lamp',amount:1});
  const lit=await act({type:'mail',move:'install'});
  assert.equal(lit.scene.mail?.status,'installed');
  assert.equal(lit.scene.here.source,'beacon');
  assert.equal(lit.scene.here.sky,'eternal');
  assert.ok(!lit.scene.here.settled && !lit.scene.here.canSpawn);
  const repeated=await game.handle({...solo,op:'act',actionId:'try-again',expectedVersion:lit.state.version,action:{type:'mail',move:'install'}});
  assert.ok('result' in repeated && !repeated.result.ok);
  assert.deepEqual((await read(game)).state,lit.state);
});

test('原地等七段才能收到镜片。远处的回信不提前进提示词，重述和重复寄送不复制货物',async t=>{
  const {game,act,camp}=await start(t);
  const send={type:'mail',move:'send',words:message} as const;
  const sent=await act(send);
  for (const invalid of [{...send,reply:'代写'}, {...send,words:'   '},{...send,words:'信'.repeat(121)},
      {type:'mail',move:'take',count:2}]) {
    await assert.rejects(game.handle({...solo,op:'act',action:invalid,expectedVersion:sent.state.version,actionId:'x'}),/invalid_action/);
  }
  const prompt=async (id:string,viewer:string)=>{
    const result=await game.handle({...solo,op:'tell',mode:'tavern',requestId:id,viewer,
      expectedVersion:(await read(game)).state.version});
    assert.ok('prompt' in result);
    return result.prompt;
  };
  for(let i=0;i<6;i++) await act({type:'segment',activity:'rest'});
  const waiting=await read(game);
  assert.ok(!waiting.scene.mail?.reply);
  assert.doesNotMatch(await prompt('before','player'),/太阳正照着井沿|银背镜片/);
  const falseTake=await game.handle({...solo,op:'act',actionId:'early',expectedVersion:waiting.state.version,action:{type:'mail',move:'take'}});
  assert.ok('result' in falseTake && !falseTake.result.ok && falseTake.result.reason==='mail_not_here');
  const at=await act({type:'segment',activity:'rest'});
  assert.equal(at.scene.mail?.status,'ready');
  assert.match(await prompt('mine','player'),/太阳正照着井沿/);
  for(const viewer of ['night','witness']) assert.doesNotMatch(await prompt(viewer,viewer),/翻过手心|太阳正照着井沿/);
  const page=await game.handle({...solo,op:'tell',requestId:'news',mode:'local',expectedVersion:at.state.version});
  assert.ok('page' in page && page.page.text.includes('太阳正照着井沿'));
  const duplicate=await game.handle({...solo,op:'act',actionId:'again',expectedVersion:at.state.version,action:send});
  assert.ok('result' in duplicate && !duplicate.result.ok && duplicate.result.reason==='mail_sent');
  assert.equal((await read(game)).state.version,camp.state.version+8);
});

test('沿途换机，原支和重发请求都只有一匣。其他版本和提前出现的回信不得写库',async t=>{
  const {game,act,go,camp}=await start(t);
  const folder=mkdtempSync(join(tmpdir(),'snow-relay-'));
  t.after(()=>rmSync(folder,{recursive:true,force:true}));
  const fork={...solo,branchId:'missed'};
  await game.handle({...solo,op:'fork',atVersion:camp.state.version,newBranch:fork.branchId});
  const posted=await act({type:'mail',move:'send',words:message});
  await go('ridge');
  const ridge=await read(game);
  const save=await game.handle({...solo,op:'export'});
  assert.ok('data' in save);
  assert.equal(save.content,'east-bridge-2+snow-3');
  const dest=join(folder,'新库');
  const early=structuredClone(save.data);
  early.snapshots.at(-1)!.state.region!.mail!.reply='提前交货';
  await assert.rejects(restoreSolo({...save,data:early,sha256:checksum(early)},dest),/邮箱/);
  await assert.rejects(restoreSolo({...save,content:'east-bridge-1+snow-3'},dest),/内容包/);
  await assert.rejects(restoreSolo({...save,content:'east-bridge-1'},dest),/内容包/);
  await restoreSolo(save,dest);
  const moved = new Game(join(dest,'game.sqlite'));
  try {
    assert.deepEqual(await read(moved),ridge);
    const again=await moved.handle({...solo,op:'act',...posted.steps.at(-1)!});
    assert.ok('result' in again && again.result.ok);
    assert.deepEqual(await read(moved),ridge);
    for (const ref of [fork,solo]) {
      for(const [i,destination] of (ref===solo ? ['cable','well']:['ridge','cable','well']).entries()){
        const value=await moved.handle({...ref,op:'act',expectedVersion:(await read(moved,ref)).state.version,
          actionId:'walk'+i,action:{type:'travel',to:destination}});
        assert.ok('result' in value && value.result.ok);
      }
    }
    assert.equal((await read(moved)).scene.mail?.letter,message);
    assert.equal((await read(moved,fork)).scene.mail?.status,'idle');
  } finally { moved.close(); }
});

test('追踪铃声要凭据，预览不泄露位置。同段只付一次神术理智，听见货签也不能开信',async t=>{
  const {game,act}=await start(t,true);
  await act({type:'devote',to:'redbell',change:1});
  await act({type:'mail',move:'send',words:message});
  const wait={type:'segment',activity:'rest'} as const;
  const before=await act(wait);
  const option=before.forecast.mail?.chime;
  assert.ok(option && 'cost' in option && option.cost===3);
  assert.equal(before.scene.mail?.here,false);
  assert.ok(!before.scene.mail?.heard);
  assert.doesNotMatch(JSON.stringify(option),/背光山脊/);
  const listen={type:'mail',move:'chime'} as const;
  const heard=await act(listen);
  assert.equal(heard.scene.clock,before.scene.clock);
  assert.equal(heard.state.lives.player!.sanity!.current,before.state.lives.player!.sanity!.current-3);
  assert.equal(heard.report?.sources.miracle,-3);
  assert.match(heard.scene.mail?.heard??'',/背光山脊/);
  const twice=await game.handle({...solo,op:'act',actionId:'second',expectedVersion:heard.state.version,action:listen});
  assert.ok('result' in twice && !twice.result.ok && twice.result.reason==='unchanged');
  for (let i=0;i<4;i++) await act(wait);
  const late=await act(listen);
  assert.match(late.scene.mail?.heard??'',/索桥平台/);
  assert.match(late.steps.at(-1)!.label,/索桥平台/);
  assert.match(late.steps.at(-5-1)!.label,/背光山脊/);
  assert.ok(!late.scene.mail?.reply);
  const noProof=await start(t);
  await noProof.act({type:'mail',move:'send',words:message});
  const plain=await noProof.act(wait);
  const attempt=await noProof.game.handle({...solo,op:'act',actionId:'no',expectedVersion:plain.state.version,action:listen});
  assert.ok('result' in attempt && !attempt.result.ok && attempt.result.reason==='no_proof');
  assert.deepEqual((await read(noProof.game)).state,plain.state);
});

test('邮件过夜按封箱时的天光写定。日结失败不挪货、换机不能把阴影版改成日照版',async t=>{
  const {game,act,go}=await start(t);
  await go('ridge'); await go('cable'); await go('well');
  const rest={type:'segment',activity:'rest'} as const;
  for (let i=4;i<40;i++) await act(rest);
  await go('cable'); await go('ridge'); await go('camp');
  const posted=await act({type:'mail',move:'send',words:message});
  assert.equal(posted.scene.innClock,'03:30');
  for (let i=0;i<4;i++) await act(rest);
  const eve=await read(game);
  assert.equal(eve.scene.snowClock,'09:30');
  const sealed=await game.handle({...solo,op:'export'});
  assert.ok('data' in sealed && sealed.data.snapshots.at(-1)?.state.region?.mail?.reply===snow.events.mail.shade);
  assert.equal(eve.scene.mail?.reply,undefined);
  const branch={...solo,branchId:'empty'};
  await game.handle({...solo,op:'fork',atVersion:eve.state.version,newBranch:branch.branchId});
  const empty=await game.handle({...branch,op:'act',expectedVersion:eve.state.version,actionId:'use-oil',
    action:{type:'power',deviceId:'lamp',from:'jug',amount:5}});
  assert.ok('result' in empty && empty.result.ok);
  const failed=await game.handle({...branch,op:'act',expectedVersion:empty.state.version,actionId:'overnight',action:rest});
  assert.ok('result' in failed && !failed.result.ok);
  assert.deepEqual((await read(game,branch)).state,empty.state);
  const dawn=await act(rest);
  assert.equal(dawn.state.day,1);
  assert.equal(dawn.scene.clock,'06:00');
  assert.equal(dawn.scene.mail?.status,'away');
  assert.equal(dawn.state.balances.jug,4);
  await act(rest);
  const arrived=await act(rest);
  assert.equal(arrived.scene.snowClock,'11:00');
  assert.equal(arrived.scene.mail?.reply,snow.events.mail.shade);
  const exported=await game.handle({...solo,op:'export'});
  assert.ok('data' in exported);
  const folder=mkdtempSync(join(tmpdir(),'over-night-'));
  t.after(()=>rmSync(folder,{recursive:true,force:true}));
  const broken=structuredClone(exported.data);
  broken.snapshots.find(row=>row.branchId==='main' && row.version===arrived.state.version)!.state.region!.mail!.reply=snow.events.mail.sun;
  await assert.rejects(restoreSolo({...exported,data:broken,sha256:checksum(broken)},join(folder,'错信')),/邮箱/);
  await restoreSolo(exported,join(folder,'原信'));
  const loaded=new Game(join(folder,'原信','game.sqlite'));
  try {
    assert.deepEqual(await read(loaded),await read(game));
    assert.deepEqual((await read(loaded,branch)).state,empty.state);
  } finally {loaded.close();}
});
