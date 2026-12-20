import assert from 'node:assert/strict';
import { test, type TestContext } from 'node:test';
import { SoulLedger } from '../src/ledger.ts';
import type { Action } from '../src/rules.ts';

const main = { saveId: 'inn', branchId: 'kitchen' };
const kitchen = {
  balances: { jug: 8, pot: 0, cake: 0 },
  lives: { player: { souls: 2 } },
  devices: ['lamp'],
};

function setup(t: TestContext) {
  const ledger = new SoulLedger(':memory:');
  t.after(() => ledger.close());
  ledger.create(main, kitchen);
  const snapshot = () => ledger.snapshot(main);
  let counter = 0;
  function act(action: Action) {
    return ledger.submit({ ...main, expectedVersion: snapshot().version, actionId: String(++counter), action });
  }
  return { snapshot, act, ledger };
}

test('倒入汤锅不消耗，喝一份才记一份摄入，无魂糕点不回能量', (t) => {
  const { snapshot, act } = setup(t);
  assert.ok(act({ type: 'transfer', from: 'jug', to: 'pot', amount: 3 }).ok);
  assert.equal(snapshot().consumed, 0);
  assert.ok(act({ type: 'eat', from: 'pot', lifeId: 'player', amount: 1 }).ok);
  assert.deepEqual(snapshot().balances, { jug: 5, pot: 2, cake: 0 });
  assert.equal(snapshot().consumed, 1);
  assert.equal(snapshot().lives.player!.nourishment, 1);
  assert.ok(act({ type: 'eat', from: 'cake', lifeId: 'player', amount: 0 }).ok);
  assert.equal(snapshot().lives.player!.nourishment, 1);
  assert.equal(snapshot().consumed, 1);
  assert.equal(act({ type: 'eat', from: 'cake', lifeId: 'player', amount: 1 }).ok, false);
  assert.equal(snapshot().lives.player!.nourishment, 1);
});

test('设备供能、角色强化、用餐共用八份，目标不合法或余额不足都不扣款', (t) => {
  const { snapshot, act } = setup(t);
  const power = { type: 'power', from: 'jug', deviceId: 'lamp', amount: 3 } as const;
  const boost = { type: 'enhance', from: 'jug', lifeId: 'player', amount: 4 } as const;
  assert.ok(act(power).ok);
  assert.ok(act(boost).ok);
  assert.equal(snapshot().devices.lamp, 3);
  assert.equal(snapshot().lives.player!.enhancement, 4);
  assert.equal(snapshot().consumed, 7);
  const before = snapshot();
  assert.equal(act(power).ok, false);
  assert.equal(act({ ...power, deviceId: 'player', amount: 1 }).ok, false);
  assert.equal(act({ ...boost, lifeId: 'missing', amount: 1 }).ok, false);
  assert.deepEqual(snapshot(), before);
  assert.ok(act({ type: 'eat', from: 'jug', lifeId: 'player', amount: 1 }).ok);
  assert.equal(snapshot().balances.jug, 0);
  assert.equal(snapshot().consumed, 8);
});

test('死亡只留下未消费的存量，换动作编号也不能再掉落或拾取', (t) => {
  const { snapshot, act, ledger } = setup(t);
  const death = { type: 'death', lifeId: 'player' } as const;
  const pickup = { type: 'pickup', lifeId: 'player', to: 'pot' } as const;
  const meal = { type: 'eat', lifeId: 'player', from: 'jug', amount: 1 } as const;
  assert.ok(act(meal).ok);
  assert.equal(act(pickup).ok, false);
  assert.ok(act(death).ok);
  const dead = snapshot();
  assert.equal(dead.lives.player!.alive, false);
  assert.equal(dead.lives.player!.souls, 0);
  assert.equal(dead.lives.player!.remains, 2);
  assert.equal(act(death).ok, false);
  assert.equal(act(meal).ok, false);
  assert.equal(act({ ...pickup, to: 'missing' }).ok, false);
  assert.deepEqual(snapshot(), dead);
  assert.ok(act(pickup).ok);
  assert.equal(act(pickup).ok, false);
  assert.equal(act(death).ok, false);
  assert.equal(snapshot().lives.player!.remains, 0);
  assert.deepEqual(snapshot().balances, { jug: 7, pot: 2, cake: 0 });
  assert.equal(snapshot().consumed, 1);
  assert.equal(ledger.snapshot(ledger.fork(main, dead.version, 'unclaimed')).lives.player!.remains, 2);
});

test('小额残魂和容器用同一精度，0.1 加 0.2 恰好可付 0.3', (t) => {
  const ledger = new SoulLedger(':memory:');
  t.after(() => ledger.close());
  ledger.create(main, { balances: { pot: 0.1 }, lives: { plant: { souls: 0.2 } }, devices: ['lamp'] });
  function submit(version: number, action: Action) {
    return ledger.submit({ ...main, expectedVersion: version, actionId: String(version), action });
  }
  assert.ok(submit(0, { type: 'death', lifeId: 'plant' }).ok);
  assert.ok(submit(1, { type: 'pickup', lifeId: 'plant', to: 'pot' }).ok);
  assert.equal(ledger.snapshot(main).balances.pot, 0.3);
  assert.ok(submit(2, { type: 'power', from: 'pot', deviceId: 'lamp', amount: 0.3 }).ok);
  assert.equal(ledger.snapshot(main).balances.pot, 0);
  assert.equal(ledger.snapshot(main).consumed, 0.3);
});

test('初始库存必须能精确表示，每个生命、容器和设施的编号都唯一且非空', (t) => {
  const ledger = new SoulLedger(':memory:');
  t.after(() => ledger.close());
  for (const bad of [-1, NaN, Infinity, 0.0001, Number.MAX_SAFE_INTEGER]) {
    assert.throws(() => ledger.create(main, { balances: { pot: bad } }));
    assert.throws(() => ledger.create(main, { balances: {}, lives: { plant: { souls: bad } } }));
  }
  assert.throws(() => ledger.create(main, { balances: { ' ': 2 } }));
  assert.throws(() => ledger.create(main, { ...kitchen, devices: ['lamp', 'lamp'] }));
  assert.throws(() => ledger.create(main, { ...kitchen, devices: ['pot'] }));
  assert.throws(() => ledger.create(main, { ...kitchen, balances: { player: 0 } }));
  ledger.create(main, kitchen);
  const rejected = ledger.submit({ ...main, expectedVersion: 0, actionId: 'tiny',
    action: { type: 'transfer', from: 'jug', to: 'pot', amount: 0.0001 } });
  assert.deepEqual(rejected, { ok: false, version: 0, reason: 'invalid_amount' });
  assert.deepEqual(ledger.snapshot(main).balances, kitchen.balances);
});

test('每天按预存日程结算一次，跳日、重算或中途缺魂都不改变快照', (t) => {
  const ledger = new SoulLedger(':memory:');
  t.after(() => ledger.close());
  const daily = [
    { type: 'eat', from: 'jug', amount: 3, lifeId: 'player' },
    { type: 'power', from: 'jug', amount: 2, deviceId: 'lamp' },
  ] as const;
  ledger.create(main, { ...kitchen, daily });
  function settleDay(day: number, expectedVersion: number, actionId: string) {
    return ledger.submit({ ...main, expectedVersion, actionId, action: { type: 'settleDay', day } });
  }
  const first = settleDay(1, 0, 'day-1');
  assert.ok(first.ok);
  const after = ledger.snapshot(main);
  assert.equal(after.day, 1);
  assert.equal(after.consumed, 5);
  assert.equal(after.balances.jug, 3);
  assert.equal(after.lives.player!.nourishment, 3);
  assert.deepEqual(settleDay(1, 0, 'day-1'), first);
  assert.equal(settleDay(1, 1, 'again').ok, false);
  assert.equal(settleDay(3, 1, 'skip').ok, false);
  assert.deepEqual(settleDay(2, 1, 'day-2'), { ok: false, version: 1, reason: 'insufficient' });
  assert.deepEqual(ledger.snapshot(main), after);
});

test('日程拒绝无效引用，已死亡对象不再领餐，其余设施照常结算', (t) => {
  const ledger = new SoulLedger(':memory:');
  t.after(() => ledger.close());
  const meal = { type: 'eat', from: 'jug', amount: 1, lifeId: 'player' } as const;
  const power = { type: 'power', from: 'jug', amount: 1, deviceId: 'lamp' } as const;
  assert.throws(() => ledger.create(main, { ...kitchen, daily: [{ ...meal, lifeId: 'unknown' }] }));
  assert.throws(() => ledger.create(main, { ...kitchen, daily: [{ ...power, amount: -1 }] }));
  ledger.create(main, { ...kitchen, daily: [meal, power] });
  assert.ok(ledger.submit({ ...main, expectedVersion: 0, actionId: 'd',
    action: { type: 'death', lifeId: 'player' } }).ok);
  assert.ok(ledger.submit({ ...main, expectedVersion: 1, actionId: 'day',
    action: { type: 'settleDay', day: 1 } }).ok);
  const state = ledger.snapshot(main);
  assert.equal(state.consumed, 1);
  assert.equal(state.devices.lamp, 1);
  assert.equal(state.lives.player!.nourishment, 0);
});

test('不允许当前理智超过可恢复上限、上限超过基础或非有限值入档', (t) => {
  const ledger = new SoulLedger(':memory:');
  t.after(() => ledger.close());
  const good = { current: 52, recoverableMax: 80, baseMax: 100 };
  for (const patch of [{ current: -1 }, { current: 81 }, { recoverableMax: 101 }, { baseMax: NaN }]) {
    assert.throws(() => ledger.create(main, {
      balances: {}, lives: { player: { souls: 2, sanity: { ...good, ...patch } } },
    }));
  }
  assert.throws(() => ledger.create(main, { ...kitchen, seed: '' }));
  ledger.create(main, kitchen);
  assert.ok(ledger.snapshot(main).seed.length > 0);
});
