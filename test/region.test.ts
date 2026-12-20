import assert from 'node:assert/strict';
import { test, type TestContext } from 'node:test';
import { DatabaseSync } from 'node:sqlite';
import { mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { SoulLedger } from '../src/ledger.ts';
import { createWorld, type Action } from '../src/rules.ts';
import { initial, observe } from '../src/region.ts';

const main = { saveId: 'inn', branchId: 'main' };
function start(t: TestContext) {
  const ledger = new SoulLedger(':memory:');
  t.after(() => ledger.close());
  ledger.create(main, {
    seed: 'east', balances: { jug: 8, pot: 0 }, devices: ['lamp'],
    lives: { player: { souls: 2 }, night: { souls: 1 }, witness: { souls: 1 } },
  });
  let index = 0;
  const state = () => ledger.snapshot(main);
  function act(action: Action) {
    return ledger.submit({ ...main, expectedVersion: state().version, actionId: String(index++), action });
  }
  const go = (to: string) => act({ type: 'travel', to });
  const look = () => observe(state());
  return { ledger, go, state, look, act };
}

test('桥头守卫只在能看清的内街现身，离桥、入夜或守卫遇难都撤下画稿', t => {
  const {state,go,look}=start(t);
  assert.equal(look().sentry,false);
  assert.ok(go('bridge').ok);
  const bridge=state();
  assert.equal(observe(bridge).sentry,true);
  bridge.region!.ticks+=24;
  assert.equal(observe(bridge).here.lit,false);
  assert.equal(observe(bridge).sentry,false);
  assert.equal(observe(bridge,'night').sentry,true);
  const loss=state();
  loss.lives.witness!.alive=false;
  assert.equal(observe(loss).sentry,false);
  assert.ok(go('street').ok);
  assert.equal(look().sentry,false);
});

test('食堂只能从已有出口扩展，桥心同一时刻一边清晨一边永夜，跨城界不额外计时', t => {
  const { look, state, go } = start(t);
  assert.equal(look().here.id, 'kitchen');
  assert.equal(look().here.sky, 'morning');
  assert.equal(look().known.includes('room'), false);
  const initial = state();
  assert.equal(go('camp').ok, false);
  assert.equal(go('missing').ok, false);
  assert.equal(go('constructor').ok, false);
  assert.deepEqual(state(), initial);
  assert.ok(go('bridge').ok);
  const within = look();
  assert.equal(within.here.settled, true);
  assert.equal(within.here.canSpawn, false);
  assert.equal(within.exits.find(exit => exit.id === 'street')?.sky, 'eternal');
  assert.ok(go('street').ok);
  assert.equal(look().clock, within.clock);
  assert.equal(look().here.settled, false);
  assert.equal(look().here.sky, 'eternal');
  assert.equal(look().here.canSpawn, true);
  assert.equal(look().here.lit, false);
  assert.ok(go('bridge').ok);
  assert.equal(look().here.id, 'bridge');
  assert.ok(look().known.includes('street'));
});

test('地窖无光仍属聚落，夜生者能识物。提灯照亮脚下却不建立聚落或抹去别处黑暗', t => {
  const { act, go, look, state } = start(t);
  assert.ok(go('cellar').ok);
  assert.equal(look().here.canSpawn, false);
  assert.equal(look().here.lit, false);
  assert.equal(look().detail, null);
  assert.match(observe(state(), 'night').detail!, /空餐壶/);
  assert.equal(observe(state(), 'witness').here.id, 'bridge');
  assert.ok(go('kitchen').ok);
  assert.ok(go('bridge').ok);
  assert.ok(go('street').ok);
  assert.ok(go('arch').ok);
  assert.equal(look().clock, '06:30');
  assert.equal(look().detail, null);
  assert.ok(look().here.darkTicks > 0);
  const previous = look().here.darkTicks;
  assert.equal(act({ type: 'lamp', on: true }).ok, false);
  assert.ok(act({ type: 'power', deviceId: 'lamp', from: 'jug', amount: 1 }).ok);
  assert.equal(look().here.lit, true);
  assert.equal(look().here.settled, false);
  assert.equal(look().here.sky, 'eternal');
  assert.equal(look().here.canSpawn, false);
  assert.equal(look().exits[0]!.canSpawn, true);
  assert.equal(look().here.darkTicks, previous);
  assert.match(look().detail!, /铁环/);
  assert.equal(observe(state(), 'witness').known.includes('arch'), false);
  assert.ok(act({ type: 'lamp', on: false }).ok);
  assert.equal(look().here.lit, false);
  assert.equal(look().here.canSpawn, true);
  assert.ok(go('street').ok);
  assert.ok(go('camp').ok);
  assert.equal(look().here.lit, true);
  assert.equal(look().here.settled, false);
  assert.equal(look().here.canSpawn, false);
});

test('时间只随有时长的路段推进，天黑后内街不生怪，次晨结算日程一次', t => {
  const ledger = new SoulLedger(':memory:');
  t.after(() => ledger.close());
  ledger.create(main, { balances: { jug: 8 }, lives: { player: { souls: 2 } },
    daily: [{ type: 'eat', lifeId: 'player', from: 'jug', amount: 3 }] });
  const take = (to: string) => {
    const version = ledger.snapshot(main).version;
    const request = { ...main, expectedVersion: version, actionId: String(version), action: { type: 'travel', to } } as const;
    const receipt = ledger.submit(request);
    assert.ok(receipt.ok);
    assert.deepEqual(ledger.submit(request), receipt);
  };
  take('bridge');
  take('street');
  for (let i = 0; i < 12; i++) { take('camp'); take('street'); }
  take('bridge');
  const dusk = ledger.snapshot(main);
  assert.equal(observe(dusk).clock, '18:00');
  assert.equal(observe(dusk).here.sky, 'night');
  assert.equal(observe(dusk).here.canSpawn, false);
  take('street');
  for (let i = 0; i < 12; i++) { take('camp'); take('street'); }
  const dawn = ledger.snapshot(main);
  assert.equal(dawn.day, 1);
  assert.equal(dawn.balances.jug, 5);
  assert.equal(observe(dawn).clock, '06:00');
  assert.equal(observe(dawn).here.sky, 'eternal');
  const other = ledger.fork(main, dusk.version, 'dusk');
  assert.deepEqual(ledger.snapshot(other), dusk);
});

test('在东桥装起白陶碗，送到旧屋再重访，碗不复制，旧布局和分支各自保留', t => {
  const { act, go, state, look, ledger } = start(t);
  assert.ok(go('bridge').ok);
  const atBridge = state().version;
  assert.equal(look().bowl, 'table');
  assert.ok(act({ type: 'bowl', take: true }).ok);
  assert.equal(act({ type: 'bowl', take: true }).ok, false);
  assert.ok(go('street').ok);
  assert.equal(act({ type: 'bowl', take: false }).ok, false);
  assert.ok(go('room').ok);
  assert.equal(look().layout, null);
  assert.equal(act({ type: 'bowl', take: false }).ok, false);
  assert.ok(act({ type: 'power', deviceId: 'lamp', from: 'jug', amount: 1 }).ok);
  const first = look().layout;
  assert.ok(first?.items.length);
  assert.ok(act({ type: 'bowl', take: false }).ok);
  assert.equal(look().bowl, 'table');
  assert.ok(go('street').ok);
  assert.ok(go('bridge').ok);
  assert.equal(look().bowl, null);
  assert.ok(go('street').ok);
  assert.ok(go('room').ok);
  assert.deepEqual(look().layout, first);
  assert.equal(look().bowl, 'table');
  const old = ledger.fork(main, atBridge, 'old');
  assert.equal(observe(ledger.snapshot(old)).bowl, 'table');
  assert.equal(ledger.snapshot(old).region?.layouts.room, undefined);
  const replay = ledger.fork(main, 0, 'replay');
  for (const entry of ledger.history(main)) assert.deepEqual(ledger.submit({ ...entry, ...replay }), entry.result);
  assert.deepEqual(ledger.snapshot(replay), state());
});

test('同一只箱子能摆到前排开盖，交互面封墙和移动到门口拒绝，读档、分支、重放各自保留', t => {
  const { go, act, state, look, ledger } = start(t);
  assert.ok(go('cellar').ok);
  const open = { type:'lid', open:true } as const;
  assert.equal(act(open).ok, false);
  assert.ok(act({ type:'power', from:'jug', deviceId:'lamp', amount:1 }).ok);
  const old = state();
  assert.ok(act(open).ok);
  assert.equal(act(open).ok, false);
  const place = { type:'arrange', id:'chest', facing:'north', x:0, y:6 } as const;
  const placed = [1,2,3,5,6,7,8,0].find(x => act({ ...place, x }).ok);
  assert.notEqual(placed, undefined);
  const changed = state();
  assert.equal(look().clock, '06:00');
  assert.equal(look().remaining, 4);
  const chest = () => look().layout!.items.find(item => item.id === 'chest')!;
  assert.equal(chest().facing, 'north');
  assert.equal(chest().open, true);
  assert.equal(chest().y, 6);
  assert.equal(act({ ...place, x:4 }).ok, false);
  assert.equal(act({ ...place, x:placed!, facing:'south' }).ok, false);
  assert.deepEqual(state(), changed);
  assert.ok(go('kitchen').ok && go('cellar').ok);
  assert.equal(chest().open, true);
  assert.equal(chest().x, placed);
  assert.ok(act({ type:'lid', open:false }).ok);
  assert.deepEqual(ledger.snapshot(ledger.fork(main, old.version, 'old')), old);
  assert.deepEqual(ledger.snapshot(ledger.fork(main, changed.version, 'open')), changed);
  const replay = ledger.fork(main, 0, 'again');
  for (const entry of ledger.history(main)) assert.deepEqual(ledger.submit({ ...entry, ...replay }), entry.result);
  assert.deepEqual(ledger.snapshot(replay), state());
});

test('旧屋里的长桌调头、横放和斜放都带着唯一的陶碗，碗的世界坐标随分支保留', async t => {
  const { placements }=await import('../src/layout.ts');
  const {go,act,state,look,ledger}=start(t);
  assert.ok(go('bridge').ok);
  assert.ok(act({type:'bowl',take:true}).ok);
  assert.ok(go('street').ok && go('room').ok);
  assert.ok(act({ type:'power', from:'jug', deviceId:'lamp', amount:1 }).ok);
  assert.ok(act({type:'bowl',take:false}).ok);
  const before=state();
  const table=()=>look().layout!.items.find(p=>p.id==='counter')!;
  const pos=()=>table().slots.find(slot=>slot.id==='bowl')!;
  const original=pos();
  for(const angle of [0,90,180,270,37]) {
    const spot=placements(state().region!.layouts.room!,'counter',angle).find(p=>
      p.x!==table().x || p.y!==table().y || p.angle!==table().angle);
    assert.ok(spot);
    assert.ok(act({type:'arrange',id:'counter',angle,x:spot.x,y:spot.y}).ok);
    const radians=angle*Math.PI/180;
    if(angle%180===0) assert.deepEqual([table().width,table().depth],[2,1]);
    if(angle%180===90) assert.deepEqual([table().width,table().depth],[1,2]);
    const expectedX=spot.x+spot.width/2+.14*Math.cos(radians)-.144*Math.sin(radians);
    const expectedY=spot.y+spot.depth/2+.14*Math.sin(radians)+.144*Math.cos(radians);
    assert.ok(Math.hypot(pos().x-expectedX,pos().y-expectedY)<1e-7);
    assert.equal(look().bowl,'table');
    assert.deepEqual(state().region!.bowl,before.region!.bowl);
    assert.equal(state().region!.ticks,before.region!.ticks);
  }
  const saved=pos();
  assert.ok(go('street').ok && go('room').ok);
  assert.deepEqual(pos(),saved);
  assert.equal(look().bowl,'table');
  const branch=ledger.fork(main,before.version,'old-table');
  const first=observe(ledger.snapshot(branch)).layout!.items.find(p=>p.id==='counter')!;
  assert.deepEqual(first.slots[0],original);
  assert.ok(act({type:'bowl',take:true}).ok);
  assert.equal(look().bowl,'pack');
  assert.equal(observe(ledger.snapshot(branch)).bowl,'table');
});

test('合成 v1 文件重开与分支，空屋不增补家具，原桌、箱、碗按旧坐标保留',t=>{
  const dir=mkdtempSync(join(tmpdir(),'soul-v1-'));
  const file=join(dir,'room.sqlite');
  const old=createWorld({seed:'old-east',balances:{jug:7},lives:{player:{souls:2}},devices:['lamp']});
  old.region={...initial(),at:'room',visited:['kitchen','bridge','street','room'],ticks:1,
    bowl:{id:'bridge-bowl',at:'room'},lampOn:true,fuel:1000,layouts:{room:{
      version:1,fallback:false,items:[{id:'counter',x:2,y:3},{id:'chest',x:1,y:0}],
    }}};
  // v1 快照无 facing/angle。只在临时文件里构造保存数据，读写都走现有账本。
  const db=new DatabaseSync(file);
  new SoulLedger(db);
  db.prepare('INSERT INTO snapshots(save_id,branch_id,version,state) VALUES(?,?,?,?)')
    .run(main.saveId,main.branchId,5,JSON.stringify(old));
  db.close();
  let ledger=new SoulLedger(file);
  t.after(()=>{ ledger.close(); rmSync(dir,{recursive:true,force:true}); });
  const before=observe(ledger.snapshot(main));
  assert.equal(before.bowl,'table');
  assert.deepEqual(before.layout!.items.map(p=>[p.id,p.x,p.y,p.angle]),[['counter',2,3,0],['chest',1,0,0]]);
  assert.deepEqual(before.layout!.items[0]!.slots.map(p=>[p.x,p.y]),[[3.14,3.644]]);
  const moved=ledger.fork(main,5,'moved');
  for(const [i,action] of ([
    {type:'lid',open:true},
    {type:'arrange',id:'counter',angle:90,x:2,y:3},
    {type:'travel',to:'street'},{type:'travel',to:'room'},
  ] satisfies Action[]).entries()) {
    assert.ok(ledger.submit({...moved,actionId:String(i),expectedVersion:5+i,action}).ok);
  }
  ledger.close();
  ledger=new SoulLedger(file);
  const after=observe(ledger.snapshot(moved));
  assert.equal(after.bowl,'table');
  assert.deepEqual(after.layout!.items.map(p=>[p.id,p.x,p.y,p.angle]),[['counter',2,3,90],['chest',1,0,0]]);
  assert.equal(after.layout!.items[1]!.open,true);
  assert.deepEqual(ledger.snapshot(main),{...old,version:5});
  assert.deepEqual(observe(ledger.snapshot(main)),before);
});

test('地窖的木桶和果篮可以分别挪动，斜摆后编号、通路和开箱角度独立', async t=>{
  const {placements,inspectLayout}=await import('../src/layout.ts');
  const {go,act,state,look}=start(t);
  assert.ok(go('cellar').ok);
  assert.ok(act({ type:'power',from:'jug',deviceId:'lamp',amount:1 }).ok);
  assert.ok(act({ type:'lid',open:true }).ok);
  const initial=look().layout!.items;
  for(const [id,angle] of [['barrel',222],['basket',61]] as const) {
    const original=initial.find(item=>item.id===id);
    assert.ok(original);
    const room=state().region!.layouts.cellar!;
    const [possible]=placements(room,id,angle);
    assert.ok(possible);
    assert.ok(act({ type:'arrange',id,angle,x:possible.x,y:possible.y }).ok);
    assert.equal(look().layout!.items.find(p=>p.id===id)?.angle,angle);
    assert.deepEqual(inspectLayout(state().region!.layouts.cellar!.items),[]);
  }
  assert.deepEqual(look().layout!.items.find(p=>p.id==='chest'),initial.find(p=>p.id==='chest'));
  assert.equal(look().clock,'06:00');
});
