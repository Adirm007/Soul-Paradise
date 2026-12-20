import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { Game } from '../../src/game.ts';
import { packSolo, restoreSolo } from '../../src/saves.ts';
import type { Action } from '../../src/rules.ts';
import { read, solo } from './first-light.ts';
import { walkToSnow } from './first-snow.ts';
import { controls, deliver, letter, sign, start } from './installed.ts';

export const weekSeed = 'copper-post';

// 新档先登记随包的伊沃，再去营火。分支都从这趟路上已经走过的时刻出发。
export async function firstEvening(game: Game) {
  const opening = await read(game);
  assert.equal(opening.state.version, 0);
  const sample = await game.handle({ ...solo, op:'guestPreview', sample:true, expectedVersion:0 });
  assert.ok('source' in sample);
  const saved = await game.handle({ ...solo, op:'guestSave', mode:'create', actionId:'ivo',
    source:sample.source, profile:sample.profile, expectedVersion:0 });
  assert.ok('result' in saved && saved.result.ok);
  const ivo = saved.guests[0]!.id;
  const { act, go } = controls(game);
  await act({ type:'party', id:ivo, move:'join' });
  await act({ type:'party', id:'night', move:'wait' });
  const deck = await walkToSnow(game);
  assert.equal(deck.scene.escortId, ivo);
  await act({ type:'encounter', move:'engage' });
  await act({ type:'encounter', move:'step', cell:0 });
  await act({ type:'encounter', move:'chime' });
  const peace = await act({ type:'encounter', move:'call' });
  assert.equal(peace.scene.encounter?.phase, 'peace');
  await act({ type:'tram', move:'ride', from:'cable' });
  await go('street');
  await go('bridge');
  return go('kitchen');
}

type View = Awaited<ReturnType<typeof read>>;
type Run = ReturnType<typeof controls>;
const send = { type:'tram', move:'send', from:'cable' } as const;
const cancel = { type:'shade', move:'cancel' } as const;
const ride = (from:'camp'|'cable') => ({ type:'tram', move:'ride', from } as const);

// 重发原回执和在同一时刻再次申请是两件事。两者都不能多拿一次报酬或多用一次车票。
async function retry(game:Game, view:View, action:Action, reason:string) {
  const { saveId, branchId, state } = view;
  const { actionId, expectedVersion, action:original, result } = view.steps.at(-1)!;
  const duplicate = await game.handle({op:'act',saveId,branchId,actionId,expectedVersion,action:original});
  assert.ok('result' in duplicate);
  assert.deepEqual(duplicate.result, result);
  const twice = await game.handle({op:'act',saveId,branchId,actionId:'again-'+actionId,expectedVersion:state.version,action});
  assert.ok('result' in twice);
  assert.deepEqual(twice.result, {ok:false, version:state.version, reason});
  assert.deepEqual(twice.state, state);
  assert.deepEqual(twice.scene, view.scene);
}

async function collect(run:Run, label?:string) {
  const { act, open } = run;
  let at = await open();
  if (label) {
    const trail = at.scene.tracks.find(t=>!t.fixed && t.phase==='available' && t.label.endsWith(label));
    assert.ok(trail, '没有可见的'+label);
    at = await act({type:'track', id:trail.id});
  }
  const foe = at.scene.encounter!;
  assert.equal(foe.ally, at.guests[0]!.id);
  let turn = await act({type:'encounter', move:'engage'});
  // 第九拱第三拍前移到中格，躲开合拱。其余个体按可见生命和当前站位震灯。
  for (let beat=0; beat<4 && turn.scene.encounter?.phase==='active'; beat++) {
    const move = foe.form==='arch' && beat===2 ? 'step-4' : 'pulse';
    const pick = turn.forecast.encounter?.choices[move];
    assert.ok(pick && pick.hp>0 && pick.action.type==='encounter');
    turn = await act(pick.action);
  }
  assert.equal(turn.scene.encounter?.phase, 'won');
  const claimed = await act({type:'encounter', move:'claim'});
  assert.equal(claimed.scene.encounter?.remains, 0);
  const amount = claimed.state.balances.jug! - at.state.balances.jug!;
  assert.equal(amount, turn.scene.encounter!.remains);
  return { name:(foe.mark??'')+foe.name, amount };
}

async function morning(run:Run, day:number) {
  const { go, act, rest } = run;
  await go('bridge');
  await go('street');
  if (day===3) return [await collect(run,'照水鹿')];
  const street = await collect(run, day===2 ? undefined : '沿阴鹿');
  await go('bridge');
  await act({type:'lamp', on:false});
  for (let i=0;i<(day===2?6:2);i++) await rest();
  await act({type:'lamp', on:true});
  await go('street');
  const arch = await go('arch');
  if (day===7) assert.ok(arch.scene.tracks.some(t=>t.label.endsWith('叠影鹿')));
  const below = await collect(run, day===2 ? undefined : day<=5 ? '照水鹿' : '沿阴鹿');
  await go('street');
  return [street,below];
}

function oldLetter(view:View) {
  assert.equal(view.scene.mail?.status,'installed');
  assert.equal(view.scene.mail?.letter,letter);
  assert.match(view.scene.mail?.reply??'',/太阳正照着井沿/);
}

async function delivery(game:Game, run:Run, day:number, freight:boolean) {
  const { open, act, go, rest } = run;
  if ((await open()).scene.lampOn) await act({type:'lamp', on:false});
  const camp = await go('camp');
  oldLetter(camp);
  assert.equal(camp.scene.tram?.status,'ready');
  assert.equal(camp.scene.tram?.used,null);
  assert.equal(camp.scene.shade?.phase,'offer');
  assert.equal(camp.scene.shade?.count,day-1);
  const given = await act(start);
  assert.equal(given.scene.shade?.held,1);
  if (freight) {
    const ridge = await go('ridge');
    assert.equal(ridge.scene.here.source,'beacon');
    await go('cable');
  }
  const punched = await act(freight ? send : ride('camp'));
  assert.equal(punched.scene.tram?.used?.move, freight?'send':'ride');
  assert.equal(punched.scene.operator?.working,true);
  assert.equal(punched.scene.encounter?.phase,'peace');
  assert.equal(punched.state.balances.jug, camp.state.balances.jug! - Number(freight));
  await retry(game, punched, freight ? ride('cable') : send, 'punched');
  const well = await go('well');
  oldLetter(well);
  assert.equal(well.scene.keeper?.name,'诺尔');
  assert.equal(well.scene.keeper?.leg,undefined);
  const wash = await act(deliver);
  assert.equal(wash.scene.keeper?.leg,'wash');
  assert.equal(wash.scene.shade?.left,4);
  assert.equal((await rest()).scene.keeper?.leg,'down');
  assert.equal((await go('cable')).scene.keeper?.leg,'down');
  const ridge = await go('ridge');
  assert.equal(ridge.scene.here.source,'beacon');
  assert.equal(ridge.scene.keeper?.leg,'down');
  const arrived = await go('camp');
  assert.equal(arrived.scene.keeper?.leg,'stop');
  assert.equal(arrived.scene.shade?.phase,'ready');
  const signed = await act(sign);
  assert.equal(signed.state.balances.jug, punched.state.balances.jug! + 1);
  assert.equal(signed.scene.shade?.count,day);
  assert.equal(signed.scene.shade?.phase,'done');
  assert.equal(signed.scene.tram?.status,'used');
  await retry(game, signed, sign, 'shade_unavailable');
  if (signed.scene.remaining) await act({type:'lamp', on:true});
  await go('street');
  await go('bridge');
  return go('kitchen');
}

export async function walkWeek(game:Game) {
  const run = controls(game);
  const evening = await firstEvening(game);
  const days = [];
  let shipped = 0, jug = 8, reserve = 180;
  for (let day=1;day<=7;day++) {
    const freight = day===4 || day===6;
    const encounters = day===1 ? [] : await morning(run, day);
    const haul = encounters.reduce((sum,item)=>sum+item.amount,0);
    const before = day===1 ? await run.act({type:'lamp', on:true}) : await delivery(game,run,day,freight);
    const next = before.forecast.overnight?.after;
    assert.ok(next?.alive);
    const dawn = await run.act({type:'settleDay',day});
    const { state, scene, forecast } = dawn;
    const book = forecast.council!.last!;
    const squad = scene.hunt!.shipped - shipped;
    shipped += squad;
    reserve += Number(freight) - 1;
    jug += haul + 1 - Number(freight) - (day===1 ? 3 : 0) - 4;
    assert.equal(before.forecast.council!.reserve,reserve);
    assert.equal(book.opening,reserve);
    assert.equal(book.squad,squad);
    assert.equal(book.near,80);
    reserve += 330 + 80 - 300 - 90;
    assert.equal(book.closing,reserve);
    assert.equal(forecast.council!.reserve,reserve);
    assert.equal(state.day,day);
    assert.equal(state.lives.player!.nourishment,3*day);
    assert.equal(state.devices.lamp,3+day);
    assert.equal(state.consumed,3+4*day);
    assert.equal(state.balances.jug,jug);
    assert.equal(next.jug,jug);
    assert.equal(state.lives.player!.sanity!.current,next.current);
    assert.equal(scene.clock,'06:00');
    assert.equal(scene.remaining,next.remaining);
    assert.equal(scene.remaining,4);
    assert.equal(dawn.steps.at(-1)?.turn?.ticks,next.ticks);
    assert.deepEqual(dawn.party.map(p=>[p.at,p.following,p.alive]),[['kitchen',false,true],['kitchen',true,true]]);
    const signed = dawn.steps.filter(step=>step.action.type==='shade' && step.action.move==='sign').length;
    const tickets = dawn.steps.map(step=>step.action).filter(action=>action.type==='tram');
    assert.equal(signed,day);
    assert.equal(tickets.length,day);
    assert.equal(dawn.pages.length,0);
    days.push({ day, encounters, haul, signed, ticket:tickets.at(-1)!.move, squad, reserve, jug,
      returned:before.scene.clock, current:next.current, version:state.version });
  }
  return {days, evening};
}

async function alternatives(game:Game, evening:View) {
  const beforeDelivery = evening.steps.find(({action:a})=>a.type==='shade' && a.move==='deliver')!.expectedVersion;
  const beforeRide = evening.steps.find(({action:a})=>a.type==='tram')!.expectedVersion;
  async function fork(newBranch:string, atVersion:number) {
    await game.handle({...solo, op:'fork', newBranch, atVersion});
    return controls(game, {...solo, branchId:newBranch});
  }
  const dark = await fork('dark',evening.state.version);
  const dawn = await dark.act({type:'settleDay', day:1});
  assert.equal(dawn.state.lives.player!.sanity!.current,12);
  assert.equal(dawn.scene.threat?.left,1);

  // 到井边也可以不交件。带回营火退还，运费回仓，路和镜灯照旧，索桥没有听铃鳐。
  const returned = await fork('returned',beforeDelivery);
  assert.equal((await returned.open()).scene.shade?.phase,'carry');
  assert.equal((await returned.go('cable')).scene.encounter,null);
  assert.equal((await returned.go('ridge')).scene.here.source,'beacon');
  const carry = await returned.go('camp');
  assert.equal(carry.scene.shade?.held,1);
  const empty = await returned.act(cancel);
  oldLetter(empty);
  assert.equal(empty.scene.shade?.phase,'offer');
  assert.equal(empty.scene.shade?.held,0);
  assert.equal(empty.scene.tram,null);
  assert.equal(empty.state.balances.jug,5);
  await retry(game,empty,cancel,'shade_unavailable');
  await returned.go('street');
  const bridge = await returned.go('bridge');
  assert.equal(bridge.forecast.council!.reserve,180);

  // 平息后的同一时刻，原支乘车，另两支步行，其中一支先托运再下山。
  for (const freight of [false,true]) {
    const run = await fork(freight?'freight':'foot',beforeRide);
    const station = await run.open();
    assert.equal(station.scene.clock,'20:00');
    assert.equal(station.scene.tram?.status,'ready');
    if (freight) {
      const punched = await run.act(send);
      await retry(game,punched,ride('cable'),'punched');
    }
    assert.equal((await run.go('ridge')).scene.here.source,'beacon');
    const down = await run.go('camp');
    oldLetter(down);
    assert.equal(down.scene.innClock,freight?'17:30':'17:00');
    assert.equal(down.scene.tram?.status,freight?'used':'ready');
    assert.equal(down.scene.tram?.used?.move,freight?'send':undefined);
    assert.equal(down.state.balances.jug,freight?5:6);
    assert.equal(down.scene.shade?.count,1);
    await run.go('street');
    const home = await run.go('bridge');
    assert.equal(home.forecast.council!.reserve,freight?180:179);
  }

  const shift = await fork('shift',beforeRide);
  for (let i=0;i<3;i++) await shift.rest();
  const late = await shift.open();
  assert.equal(late.scene.clock,'21:30');
  assert.equal(late.scene.operator?.name,'芬恩');
  const off = await shift.rest();
  assert.equal(off.scene.clock,'22:00');
  assert.equal(off.scene.operator,null);
  assert.equal(off.scene.tram?.status,'ready');
  const well = await shift.go('well');
  oldLetter(well);
  assert.equal(well.scene.operator?.working,false);
  assert.equal(well.scene.keeper?.name,'诺尔');
  assert.equal(well.scene.keeper?.leg,undefined);
  for (let i=0;i<22;i++) await shift.rest();
  const early = await shift.open();
  assert.equal(early.scene.clock,'09:30');
  assert.equal(early.scene.operator?.id,late.scene.operator?.id);
  const next = await shift.go('cable');
  assert.equal(next.scene.clock,'10:00');
  assert.equal(next.scene.innClock,'06:00');
  assert.equal(next.scene.operator?.working,true);
  assert.equal(next.scene.operator?.id,late.scene.operator?.id);
  assert.equal(next.scene.shade?.phase,'offer');
  assert.equal(next.state.day,1);
}

export async function verifyWeek() {
  const root = mkdtempSync(join(tmpdir(),'soul-week-'));
  const file = join(root,'game.sqlite');
  try {
    const game = new Game(file,undefined,weekSeed);
    let result;
    try {
      result = await walkWeek(game);
      const end = await read(game);
      await alternatives(game,result.evening);
      assert.deepEqual((await read(game)).state,end.state);
    } finally { game.close(); }
    const save = packSolo(file);
    const folder = join(root,'同版 恢复');
    const report = await restoreSolo(save, folder);
    const copy = join(folder,'game.sqlite');
    assert.deepEqual(packSolo(copy),save);
    const reopened = new Game(file);
    const restored = new Game(copy);
    try {
      const main = await read(reopened);
      for (const {branchId} of main.branches) {
        const ref = {...solo,branchId};
        const view = await read(reopened,ref);
        assert.deepEqual(await read(restored,ref),view);
      }
      // 各支都核完再继续走。任何一支多走两步都会改变全档的分支列表。
      for (const branchId of ['returned','freight','foot']) {
        const run = controls(restored,{...solo,branchId});
        await run.go('street');
        const camp = await run.go('camp');
        oldLetter(camp);
        const status = branchId==='returned' ? undefined : branchId==='freight' ? 'used' : 'ready';
        assert.equal(camp.scene.tram?.status,status);
      }
      const {go} = controls(restored);
      await go('bridge'); await go('street');
      const camp = await go('camp');
      oldLetter(camp);
      assert.equal(camp.scene.shade?.count,7);
      assert.equal(camp.scene.shade?.phase,'offer');
      assert.equal(camp.scene.tram?.status,'ready');
      assert.equal((await go('ridge')).scene.here.source,'beacon');
      assert.equal((await go('cable')).scene.encounter?.phase,'peace');
      assert.equal((await read(reopened)).state.version,main.state.version);
    } finally { reopened.close(); restored.close(); }
    return { save, seed:weekSeed, days:result.days, ...report, bytes:statSync(file).size, sha256:save.sha256 };
  } finally { rmSync(root,{recursive:true,force:true,maxRetries:3}); }
}

if (import.meta.main) {
  const sample = process.argv[2]==='--sample';
  if (sample && (existsSync('first-week.soul') || existsSync('data-week/game.sqlite'))) process.exit(0);
  const {save,...result} = await verifyWeek();
  console.table(result.days.map(({encounters,...day})=>({...day, encounters:encounters.map(hit=>hit.name).join('、')})));
  console.log(result.branches+' 条分支，'+result.snapshots+' 份快照，恢复后再导出一致。');
  if (sample) writeFileSync('first-week.soul',JSON.stringify(save)+'\n',{flag:'wx'});
  else if (process.argv[2]) writeFileSync(process.argv[2],JSON.stringify(result,null,2)+'\n');
}
