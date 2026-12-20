import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test, type TestContext } from 'node:test';
import { SoulLedger } from '../src/ledger.ts';

const main = { saveId: 'kitchen', branchId: 'main' };
const start = { balances: { jug: 8, pot: 0 } };

function testFile(t: TestContext) {
  const dir = mkdtempSync(join(tmpdir(), 'soul-ledger-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return join(dir, 'save.sqlite');
}
const pour = {
  ...main, actionId: 'a1', expectedVersion: 0,
  action: { type: 'transfer', from: 'jug', to: 'pot', amount: 3 },
} as const;

test('壶 8 锅 0，倒 3、重发、再试倒 6，始终只转移 3 份', (t) => {
  const ledger = new SoulLedger(':memory:');
  t.after(() => ledger.close());
  ledger.create(main, start);
  const checkBalances = () => {
    const { balances } = ledger.snapshot(main);
    assert.deepEqual(balances, { jug: 5, pot: 3 });
    assert.equal(balances.jug! + balances.pot!, 8);
  };

  const first = ledger.submit(pour);
  assert.equal(first.ok, true);
  checkBalances();
  assert.deepEqual(ledger.submit(pour), first);
  checkBalances();
  const denied = ledger.submit({
    ...pour, actionId: 'a2', expectedVersion: 1, action: { ...pour.action, amount: 6 },
  });
  assert.deepEqual(denied, { ok: false, version: 1, reason: 'insufficient' });
  checkBalances();
});

test('关闭文件再打开，余额、版本和原动作回执一并恢复', (t) => {
  const path = testFile(t);
  const first = new SoulLedger(path);
  first.create(main, start);
  const result = first.submit(pour);
  first.close();

  const reopened = new SoulLedger(path);
  try {
    assert.deepEqual(reopened.snapshot(main).balances, { jug: 5, pot: 3 });
    assert.equal(reopened.snapshot(main).version, 1);
    assert.deepEqual(reopened.history(main), [{ ...pour, result }]);
    assert.deepEqual(reopened.submit(pour), result);
    assert.equal(reopened.history(main).length, 1);
    assert.equal(reopened.snapshot(main).version, 1);
  } finally {
    reopened.close();
  }
});

test('不能写入事件的动作不会留下孤立快照，原编号可在更正后使用', (t) => {
  const ledger = new SoulLedger(':memory:');
  t.after(() => ledger.close());
  ledger.create(main, start);
  const cyclic = { ...pour.action, extra: {} };
  cyclic.extra = cyclic;
  assert.throws(() => ledger.submit({ ...pour, action: cyclic }));
  assert.equal(ledger.snapshot(main).version, 0);
  assert.deepEqual(ledger.snapshot(main).balances, start.balances);
  assert.deepEqual(ledger.history(main), []);
  assert.deepEqual(ledger.submit(pour), { ok: true, version: 1 });
});

test('会被 JSON 静默改写的动作不占用编号，不能产生重放结果不同的历史', (t) => {
  const ledger = new SoulLedger(':memory:');
  t.after(() => ledger.close());
  ledger.create(main, start);
  for (const action of [
    { ...pour.action, amount: NaN },
    { ...pour.action, amount: Infinity },
    { ...pour.action, toJSON: () => ({ ...pour.action, amount: 6 }) },
  ]) {
    assert.throws(() => ledger.submit({ ...pour, action }), /无损/);
    assert.deepEqual(ledger.history(main), []);
    assert.equal(ledger.snapshot(main).version, 0);
  }
  assert.ok(ledger.submit(pour).ok);
});

test('重启后保留种子、三项理智和日程，按动作记录从旧版本重放得到相同快照', (t) => {
  const path = testFile(t);
  const first = new SoulLedger(path);
  const sanity = { current: 52, recoverableMax: 80, baseMax: 100 };
  const setup = {
    ...start, seed: 'inn-001',
    lives: { player: { souls: 2, sanity }, night: { souls: 1 } },
    daily: [{ type: 'eat', from: 'pot', amount: 1, lifeId: 'player' }],
  } as const;
  const day = { ...main, actionId: 'd1', expectedVersion: 1, action: { type: 'settleDay', day: 1 } } as const;
  try {
    first.create(main, setup);
    assert.ok(first.submit(pour).ok);
    assert.ok(first.submit(day).ok);
  } finally {
    first.close();
  }
  const ledger = new SoulLedger(path);
  try {
    const state = ledger.snapshot(main);
    assert.equal(state.seed, setup.seed);
    assert.deepEqual(ledger.snapshot(main, 1).lives.player!.sanity, sanity);
    // M04 起休整到次晨经历 24 段白昼、24 段无灯的夜晚。
    assert.deepEqual(state.lives.player!.sanity, { ...sanity, current: 76, recoverableMax: 100 });
    assert.equal(state.lives.night!.sanity, null);
    assert.deepEqual(state.daily, setup.daily);
    assert.equal(state.day, 1);
    assert.deepEqual(ledger.submit(day), { ok: true, version: 2 });
    const replay = ledger.fork(main, 0, 'replay');
    for (const { result, ...record } of ledger.history(main)) {
      assert.deepEqual(ledger.submit({ ...record, ...replay }), result);
    }
    assert.deepEqual(ledger.snapshot(replay), state);
    assert.deepEqual(ledger.snapshot(main), state);
  } finally {
    ledger.close();
  }
});

test('空标识无法创建存档、分支或动作，失败操作不产生半条历史', (t) => {
  const ledger = new SoulLedger(':memory:');
  t.after(() => ledger.close());
  assert.throws(() => ledger.create({ ...main, saveId: ' ' }, start));
  ledger.create(main, start);
  assert.throws(() => ledger.fork(main, 0, ''));
  assert.throws(() => ledger.submit({ ...pour, actionId: '' }));
  assert.deepEqual(ledger.history(main), []);
  assert.equal(ledger.snapshot(main).version, 0);
  assert.ok(ledger.submit(pour).ok);
});

test('损坏的 Unicode 标识不能串到另一条合法历史，读写检查一致', (t) => {
  const ledger = new SoulLedger(':memory:');
  t.after(() => ledger.close());
  const real = { ...main, branchId: '分支\ufffd' };
  const broken = { ...main, branchId: '分支\ud800' };
  ledger.create(real, start);
  assert.ok(ledger.submit({ ...pour, ...real }).ok);
  assert.throws(() => ledger.snapshot(broken));
  assert.throws(() => ledger.origin(broken));
  assert.throws(() => ledger.history(broken));
  assert.throws(() => ledger.submit({ ...pour, ...broken, expectedVersion: 1, actionId: 'a2' }));
  assert.equal(ledger.snapshot(real).version, 1);
});

test('不存在的目标、原地转移和无效数量均不改变状态，未登记动作不能被当成转移', (t) => {
  const ledger = new SoulLedger(':memory:');
  t.after(() => ledger.close());
  ledger.create(main, start);
  const original = ledger.snapshot(main);
  const invalid = [
    { to: 'gone' }, { from: 'missing' }, { to: 'jug' }, { from: 'constructor' },
    { amount: 0 }, { amount: -2 }, { amount: Number.MAX_SAFE_INTEGER + 1 },
    { type: 'unknown' },
  ];
  for (const [i, patch] of invalid.entries()) {
    const action = { ...pour.action, ...patch } as typeof pour.action;
    const result = ledger.submit({ ...pour, actionId: String(i), action });
    assert.equal(result.ok, false, JSON.stringify(action));
    assert.deepEqual(ledger.snapshot(main), original);
  }
  assert.equal(ledger.history(main).length, invalid.length);
});

test('倒入前后各开一支，重名动作、同名异档和迟到回复分别留在原处', (t) => {
  const ledger = new SoulLedger(':memory:');
  t.after(() => ledger.close());
  ledger.create(main, start);
  ledger.submit(pour);
  const before = ledger.fork(main, 0, 'before');
  const after = ledger.fork(main, 1, 'after');
  const other = { ...main, saveId: 'other' };
  ledger.create(other, start);
  assert.deepEqual(ledger.snapshot(before).balances, start.balances);
  assert.deepEqual(ledger.snapshot(after), ledger.snapshot(main));
  assert.deepEqual(ledger.origin(after), { ...main, version: 1 });
  assert.equal(ledger.origin(main), null);
  for (const [ref, amount] of [[before, 1], [other, 2]] as const) {
    assert.ok(ledger.submit({ ...pour, ...ref, action: { ...pour.action, amount } }).ok);
  }
  assert.ok(ledger.submit({ ...pour, actionId: 'late', expectedVersion: 1 }).ok);
  assert.deepEqual(ledger.snapshot(main).balances, { jug: 2, pot: 6 });
  assert.deepEqual(ledger.snapshot(main, 0).balances, start.balances);
  assert.deepEqual(ledger.snapshot(after).balances, { jug: 5, pot: 3 });
  assert.deepEqual(ledger.snapshot(before).balances, { jug: 7, pot: 1 });
  assert.deepEqual(ledger.snapshot(other).balances, { jug: 6, pot: 2 });
  assert.throws(() => ledger.fork(main, 9, 'missing'));
  assert.throws(() => ledger.fork(main, 2, 'before'));
  assert.throws(() => ledger.create(after, start));
  assert.deepEqual(ledger.history(after), []);
});

test('两个连接同时拿到版本 0，迟到的另一动作失败，重试只读原回执', (t) => {
  const path = testFile(t);
  const one = new SoulLedger(path);
  const two = new SoulLedger(path);
  try {
    one.create(main, start);
    const late = { ...pour, actionId: 'late', expectedVersion: two.snapshot(main).version };
    const result = one.submit(pour);
    const failed = two.submit(late);
    assert.deepEqual(failed, { ok: false, version: 1, reason: 'stale_version' });
    assert.deepEqual(one.submit(late), failed);
    assert.deepEqual(two.submit(pour), result);
    assert.deepEqual(one.snapshot(main).balances, { jug: 5, pot: 3 });
    assert.equal(one.history(main).length, 2);
  } finally {
    two.close();
    one.close();
  }
});

test('失败也入账，补足余额并重启后仍返回原失败，同一编号不能换参数', (t) => {
  const path = testFile(t);
  const ledger = new SoulLedger(path);
  const over = { ...pour, actionId: 'over', expectedVersion: 1, action: { ...pour.action, amount: 6 } };
  try {
    ledger.create(main, start);
    ledger.submit(pour);
    const denied = ledger.submit(over);
    assert.deepEqual(denied, { ok: false, version: 1, reason: 'insufficient' });
    assert.ok(ledger.submit({
      ...pour, expectedVersion: 1, actionId: 'return',
      action: { ...pour.action, from: 'pot', to: 'jug' },
    }).ok);
  } finally {
    ledger.close();
  }

  const reopened = new SoulLedger(path);
  try {
    assert.deepEqual(reopened.submit(over), { ok: false, version: 1, reason: 'insufficient' });
    assert.deepEqual(reopened.submit({ ...over, expectedVersion: 2 }),
      { ok: false, version: 2, reason: 'action_id_conflict' });
    assert.equal(reopened.submit({ ...pour, action: over.action }).ok, false);
    assert.deepEqual(reopened.snapshot(main).balances, start.balances);
    assert.equal(reopened.history(main).length, 3);
  } finally {
    reopened.close();
  }
});
