import { test } from 'node:test';
import { mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import assert from 'node:assert/strict';
import { resolveSegment, type Segment } from '../src/sanity.ts';

const start = { current: 52, recoverableMax: 80, baseMax: 100 };
const dark = { outside: true, lit: false } as const;
const light = { outside: true, lit: true } as const;
const city = { outside: false, lit: true, rest: true } as const;

test('设计算例 S 每段收支可追溯，外出 52/80 到进城复原 32/90', () => {
  const story: [Segment, number, number][] = [
    [{ ...dark, danger: true }, 36, 78],
    [{ ...light, faith: { prayer: 3, gift: 5 } }, 26, 76],
    [dark, 12, 74],
    [{ ...light, rest: true }, 14, 72],
    [{ ...light, rest: true }, 16, 70],
    [city, 24, 80],
    [city, 32, 90],
  ];
  let mind = start;
  for (const [context, current, recoverableMax] of story) {
    const turn = resolveSegment(mind, context);
    assert.deepEqual(turn.next, { current, recoverableMax, baseMax: 100 });
    assert.equal(Object.values(turn.sources).reduce((total, change) => total + change, 0), current - mind.current);
    mind = turn.next;
  }
});

test('灰区、无光放松、危险优先、耐受度和临界值', () => {
  assert.equal(resolveSegment(start, { ...dark, rest: true }).delta, -7);
  assert.equal(resolveSegment(start, { ...city, lit: false }).delta, -1);
  assert.equal(resolveSegment(start, { ...city, danger: true }).capChange, 0);
  assert.equal(resolveSegment(start, { ...city, danger: true }).delta, 0);
  assert.equal(resolveSegment(start, { ...light, resilient: true }).capChange, -1);
  assert.equal(resolveSegment({ ...start, current: 30 }, city).delta, 8);
  assert.equal(resolveSegment({ ...start, current: 31 }, city).delta, 10);
  const full = resolveSegment({ ...start, current: 80 }, { ...light, rest: true });
  assert.equal(full.next.current, 78);
  assert.equal(full.sources.limit, -6);
  const zero = resolveSegment({ ...start, current: 0, recoverableMax: 0 }, dark);
  assert.equal(zero.next.current, 0);
  assert.equal(zero.next.recoverableMax, 0);
  assert.throws(() => resolveSegment(start, { ...light, faith: { gift: -5 } }));
});

import { SoulLedger } from '../src/ledger.ts';
import type { Action } from '../src/rules.ts';
import { observe } from '../src/region.ts';

const main = { saveId: 'sanity', branchId: 'main' };
function expedition(ledger: SoulLedger, sanity = start, faith = {}) {
  ledger.create(main, {
    balances: { jug: 8, pot: 0 }, devices: ['lamp'],
    lives: { player: { souls: 2, sanity, faith }, night: { souls: 1 },
      witness: { souls: 1, sanity: { ...start } } },
  });
  let id = 0;
  const state = () => ledger.snapshot(main);
  const mind = () => state().lives.player!.sanity!;
  function act(action: Action) {
    const request = { ...main, action, actionId: String(++id), expectedVersion: state().version };
    const result = ledger.submit(request);
    assert.deepEqual(ledger.submit(request), result);
    return result;
  }
  const go = (to: string) => act({ type: 'travel', to });
  assert.ok(go('bridge').ok && go('street').ok);
  return { act, state, mind, go };
}

test('地图耗时行动只结算一段，跨门、重发和原地开关灯不消耗时间', t => {
  const ledger = new SoulLedger(':memory:');
  t.after(() => ledger.close());
  const { state, act, mind, go } = expedition(ledger);
  assert.deepEqual(mind(), start);
  assert.ok(go('arch').ok);
  assert.equal(mind().current, 40);
  assert.equal(mind().recoverableMax, 78);
  assert.equal(state().lives.witness!.sanity!.current, 56);
  assert.equal(state().lives.night!.sanity, null);
  assert.ok(act({ type: 'power', from: 'jug', deviceId: 'lamp', amount: 1 }).ok);
  assert.equal(mind().current, 40);
  assert.ok(act({ type: 'segment', activity: 'rest' }).ok);
  assert.equal(mind().current, 44);
  assert.equal(mind().recoverableMax, 76);
  assert.ok(go('street').ok);
  assert.ok(go('bridge').ok);
  assert.ok(act({ type: 'segment', activity: 'rest' }).ok);
  assert.equal(mind().current, 52);
  assert.equal(mind().recoverableMax, 84);
  assert.equal(observe(state()).clock, '08:00');
  // 第一段摸黑行走，之后才点灯。亮灯经历了休息、返程、回城休息三段。
  assert.equal(observe(state()).remaining, 1);
});

test('30 起失能，12 看见追杀。两段举灯互救回 16，分支迟救死亡只留一份残魂', t => {
  const ledger = new SoulLedger(':memory:');
  t.after(() => ledger.close());
  const { state, act, mind, go } = expedition(ledger, { ...start, current: 30 });
  assert.equal(act({ type: 'enhance', from: 'jug', amount: 1, lifeId: 'player' }).ok, false);
  assert.ok(act({ type: 'segment', activity: 'search' }).ok);
  assert.equal(mind().current, 12);
  const chase = state();
  assert.equal(observe(chase).threat?.left, 2);
  assert.equal(observe(chase, 'night').threat, null);
  assert.equal(observe(chase, 'witness').threat, null);
  const help = { type: 'segment', activity: 'help' } as const;
  assert.ok(act(help).ok);
  assert.equal(mind().current, 14);
  assert.equal(observe(state()).threat?.left, 1);
  assert.ok(act(help).ok);
  assert.equal(mind().current, 16);
  assert.equal(observe(state()).threat, null);
  assert.equal(state().balances.jug, 7);
  const doomed = ledger.fork(main, chase.version, 'alone');
  const submit = (actionId: string, action: Action) => ledger.submit({
    ...doomed, expectedVersion: ledger.snapshot(doomed).version, actionId, action });
  assert.ok(submit('1', { type: 'segment', activity: 'rest' }).ok);
  assert.ok(submit('2', { type: 'segment', activity: 'rest' }).ok);
  assert.equal(observe(ledger.snapshot(doomed)).threat?.left, 0);
  assert.ok(submit('3', help).ok);
  const fallen = ledger.snapshot(doomed);
  assert.equal(fallen.lives.player!.alive, false);
  assert.equal(fallen.lives.player!.remains, 2);
  assert.equal(fallen.balances.jug, 8);
  assert.equal(submit('4', help).ok, false);
  assert.deepEqual(ledger.snapshot(doomed), fallen);
  assert.ok(go('bridge').ok);
  assert.ok(act({ type: 'segment', activity: 'rest' }).ok);
  assert.ok(act({ type: 'segment', activity: 'rest' }).ok);
  assert.equal(mind().current, 32);
  assert.ok(state().lives.player!.alive);
});

test('食堂休整到次晨与逐段休整相同，日程在最后一段结束才供灯', t => {
  const ledger = new SoulLedger(':memory:');
  t.after(() => ledger.close());
  ledger.create(main, {
    balances: { jug: 5 }, devices: ['lamp'],
    lives: { player: { souls: 2, sanity: start }, witness: { souls: 1, sanity: start } },
    daily: [{ type: 'power', from: 'jug', deviceId: 'lamp', amount: 1 }],
  });
  const other = ledger.fork(main, 0, 'each');
  const advance = (expectedVersion: number) => ledger.submit({ ...other, expectedVersion,
    actionId: String(expectedVersion), action: { type: 'segment', activity: 'rest' } });
  for (let i = 0; i < 48; i++) assert.ok(advance(i).ok);
  const req = { ...main, expectedVersion: 0, actionId: 'dawn', action: { type: 'settleDay', day: 1 } } as const;
  assert.ok(ledger.submit(req).ok);
  assert.ok(ledger.submit(req).ok);
  const fast = ledger.snapshot(main);
  assert.deepEqual(fast, { ...ledger.snapshot(other), version: 1 });
  assert.equal(observe(fast).remaining, 4);
  assert.equal(fast.lives.player!.sanity!.current, 76);
  assert.equal(fast.lives.witness!.alive, true);
});

test('按生命来源与个人耐受逐人算，日结按各份信仰计费，不能在重试时重扣', t => {
  const ledger = new SoulLedger(':memory:');
  t.after(() => ledger.close());
  const faith = { bell: 2, ferry: 1 };
  ledger.create(main, { balances: {}, lives: {
    scout: { souls: 1, sanity: start, resilient: true, faith },
    shade: { souls: 1, nightborn: true, sanity: start, faith },
  } });
  const day = { ...main, expectedVersion: 0, actionId: 'd', action: { type: 'settleDay', day: 1 } } as const;
  assert.ok(ledger.submit(day).ok);
  assert.ok(ledger.submit(day).ok);
  const state = ledger.snapshot(main);
  assert.equal(state.lives.scout!.sanity!.current, 73);
  assert.equal(state.reports!.scout!.sources.daily, -3);
  assert.equal(state.lives.shade!.sanity, null);
  assert.equal(state.reports!.shade, undefined);
  for (const to of ['bridge','street','arch']) {
    assert.ok(ledger.submit({ ...main, actionId: to, expectedVersion: ledger.snapshot(main).version,
      action: { type: 'travel', to } }).ok);
  }
  const town = ledger.snapshot(main);
  assert.deepEqual(town.lives.scout!.sanity, { current: 61, recoverableMax: 99, baseMax: 100 });
  assert.equal(town.reports!.scout!.sources.daily, undefined);
  assert.throws(() => ledger.create({ ...main, saveId: 'bad' }, { balances: {},
    lives: { scout: { souls: 1, sanity: start, faith: { bell: 4 } } } }));
});

test('S 从旧街到拱洞再回城，祷告与受赠仅付一次，存读、重放、旧支都保留各自追杀进度', t => {
  const dir = mkdtempSync(join(tmpdir(), 'soul-expedition-'));
  const path = join(dir, 'test.sqlite');
  let ledger = new SoulLedger(path);
  t.after(() => { ledger.close(); rmSync(dir, { recursive: true, force: true }); });
  const { act, state, mind, go } = expedition(ledger, start, { listener: 2 });
  assert.deepEqual(mind(), start);
  assert.ok(act({ type: 'segment', activity: 'search' }).ok);
  assert.deepEqual(mind(), { ...start, current: 36, recoverableMax: 78 });
  assert.ok(act({ type: 'power', from: 'jug', deviceId: 'lamp', amount: 1 }).ok);
  const beforePrayer = state().version;
  assert.ok(act({ type: 'travel', to: 'arch', prayer: 'listener' }).ok);
  assert.deepEqual(state().reports!.player!.sources, { eternal: -6, light: 4, prayer: -3, gift: -5 });
  assert.deepEqual(mind(), { ...start, current: 26, recoverableMax: 76 });
  assert.ok(state().echo);
  assert.ok(act({ type: 'lamp', on: false }).ok && go('street').ok);
  assert.deepEqual(mind(), { ...start, current: 12, recoverableMax: 74 });
  const chase = state();
  const help = { type: 'segment', activity: 'help' } as const;
  assert.ok(act(help).ok);
  assert.deepEqual(mind(), { ...start, current: 14, recoverableMax: 72 });
  const middle = state();
  ledger.close();
  ledger = new SoulLedger(path);
  assert.deepEqual(ledger.snapshot(main), middle);
  assert.equal(observe(ledger.snapshot(main)).threat?.left, 1);
  const step = (action: Action) => {
    const expectedVersion = ledger.snapshot(main).version;
    const req = { ...main, actionId: 'after-' + expectedVersion, expectedVersion, action };
    assert.ok(ledger.submit(req).ok);
    assert.ok(ledger.submit(req).ok);
    return ledger.snapshot(main).lives.player!.sanity;
  };
  assert.deepEqual(step(help), { ...start, current: 16, recoverableMax: 70 });
  assert.equal(observe(ledger.snapshot(main)).threat, null);
  assert.deepEqual(step({ type: 'travel', to: 'bridge' }), { ...start, current: 16, recoverableMax: 70 });
  const rest = { type: 'segment', activity: 'rest' } as const;
  assert.deepEqual(step(rest), { ...start, current: 24, recoverableMax: 80 });
  assert.deepEqual(step(rest), { ...start, current: 32, recoverableMax: 90 });
  const saved = ledger.snapshot(main);
  const prior = ledger.fork(main, beforePrayer, 'without-prayer');
  assert.equal(ledger.snapshot(prior).echo, undefined);
  assert.deepEqual(ledger.snapshot(ledger.fork(main, chase.version, 'chase')), chase);
  const replay = ledger.fork(main, 0, 'replay');
  for (const entry of ledger.history(main)) assert.deepEqual(ledger.submit({ ...entry, ...replay }), entry.result);
  assert.deepEqual(ledger.snapshot(replay), saved);
});

test('救援计时随人过门，第三段开始就已致命，走远路也不能先抵达或拿到回声', t => {
  const ledger = new SoulLedger(':memory:');
  t.after(() => ledger.close());
  const { act, go, state } = expedition(ledger, { ...start, current: 15 });
  assert.equal(observe(state()).threat?.left, 2);
  assert.ok(act({ type: 'segment', activity: 'rest' }).ok);
  assert.ok(go('bridge').ok);
  assert.equal(observe(state()).threat?.left, 1);
  assert.ok(go('street').ok);
  assert.ok(act({ type: 'segment', activity: 'rest' }).ok);
  assert.equal(observe(state()).threat?.left, 0);
  assert.equal(go('kitchen').ok, false);
  const before = state();
  assert.ok(act({ type: 'travel', to: 'arch', prayer: 'listener' }).ok);
  const after = state();
  assert.deepEqual(after.region, before.region);
  assert.equal(after.echo, undefined);
  assert.equal(after.lives.player!.alive, false);
  assert.equal(after.lives.player!.remains, 2);
  assert.equal(ledger.history(main).at(-1)!.turn?.fallen, true);
  assert.equal(after.reports?.player, undefined);
});

test('先为整队举灯再逐人结算。同处的两人可分别脱险或遇难，结果与建档顺序无关', t => {
  const ledger = new SoulLedger(':memory:');
  t.after(() => ledger.close());
  const lives = {
    scout: { souls: 1.2, sanity: { ...start, current: 6 } },
    player: { souls: 2, sanity: { ...start, current: 14 } },
    night: { souls: 1, nightborn: true },
  };
  const repeat = (reverse: boolean) => {
    const ref = { ...main, saveId: reverse ? 'b' : 'a' };
    ledger.create(ref, { seed: 'east', balances: { jug: 1 }, devices: ['lamp'],
      lives: reverse ? Object.fromEntries(Object.entries(lives).reverse()) : lives });
    function act(action: Action) {
      const expectedVersion = ledger.snapshot(ref).version;
      assert.ok(ledger.submit({ ...ref, action, expectedVersion, actionId: String(expectedVersion) }).ok);
      return ledger.snapshot(ref);
    }
    act({ type: 'travel', to: 'bridge' });
    act({ type: 'travel', to: 'street' });
    const help = { type: 'segment', activity: 'help' } as const;
    const lit = act(help);
    assert.equal(lit.lives.scout!.sanity!.current, 8);
    assert.equal(lit.lives.player!.sanity!.current, 16);
    assert.equal(observe(lit, 'scout').threat?.left, 1);
    assert.equal(observe(lit).threat, null);
    assert.equal(lit.consumed, 1);
    act(help);
    const fallen = act(help);
    assert.ok(fallen.lives.player!.alive);
    assert.equal(fallen.lives.scout!.alive, false);
    assert.equal(fallen.lives.scout!.remains, 1.2);
    assert.equal(fallen.consumed, 1);
    return fallen;
  };
  assert.deepEqual(repeat(false), repeat(true));
});

test('护送回城按剩余距离算，同行举灯不免除路耗，进城仍有追杀', t => {
  const ledger = new SoulLedger(':memory:');
  t.after(() => ledger.close());
  const { act, go, state } = expedition(ledger, { ...start, current: 28 });
  assert.ok(go('room').ok);
  assert.equal(state().lives.player!.sanity!.current, 14);
  const retreat = { type: 'escort' } as const;
  assert.ok(act(retreat).ok);
  const home = state();
  assert.equal(observe(home).here.id, 'bridge');
  assert.equal(observe(home).clock, '07:00');
  assert.equal(observe(home).remaining, 3);
  assert.equal(observe(home).threat?.left, 1);
  assert.deepEqual(home.lives.player!.sanity, { ...start, current: 10, recoverableMax: 76 });
  assert.equal(home.balances.jug, 7);
  assert.equal(act(retreat).ok, false);
  assert.ok(act({ type: 'segment', activity: 'help' }).ok);
  assert.equal(observe(state()).threat, null);
  assert.ok(go('street').ok);
  const before = state();
  assert.ok(act(retreat).ok);
  assert.deepEqual(state().region?.ticks, before.region?.ticks);
  assert.deepEqual(state().lives, before.lives);
  assert.deepEqual(state().balances, before.balances);
  assert.ok(go('street').ok);
  assert.ok(act({ type: 'death', lifeId: 'night' }).ok);
  const alone = state();
  assert.equal(act(retreat).ok, false);
  assert.equal(act({ type: 'segment', activity: 'help' }).ok, false);
  assert.deepEqual(state(), alone);
});
