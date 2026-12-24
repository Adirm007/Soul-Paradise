import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { SoulLedger, type Branch } from './ledger.ts';
import type { Action } from './rules.ts';

const main = { saveId: 'inn', branchId: 'main' };
const pour = {
  ...main, actionId: 'pour', expectedVersion: 0,
  action: { type: 'transfer', from: 'jug', to: 'pot', amount: 3 },
} as const;

const directory = mkdtempSync(join(tmpdir(), 'soul-demo-'));
const path = join(directory, 'inn.sqlite');
function open(run: (ledger: SoulLedger) => void) {
  const ledger = new SoulLedger(path);
  try { run(ledger); } finally { ledger.close(); }
}

function show(ledger: SoulLedger, branch: Branch, title: string, expected: number[]) {
  const { version, balances: { jug, pot }, consumed } = ledger.snapshot(branch);
  assert.deepEqual([jug, pot, consumed], expected);
  console.log(`${title}  〔${branch.branchId} · v${version}〕 壶 ${jug}  锅 ${pot}  已消耗 ${consumed}`);
}

try {
  console.log('Soul Paradise  /  灰港的食堂');
  open(ledger => {
    ledger.create(main, {
      seed: 'morning', balances: { jug: 8, pot: 0, cake: 0 },
      lives: { player: { souls: 2 }, mint: { souls: 0.2 } },
    });
    show(ledger, main, '清晨开灶', [8, 0, 0]);
    const receipt = ledger.submit(pour);
    assert.ok(receipt.ok);
    show(ledger, main, '倒入三份', [5, 3, 0]);
    assert.deepEqual(ledger.submit(pour), receipt);
    assert.equal(ledger.history(main).length, 1);
    show(ledger, main, '重发同一动作', [5, 3, 0]);
    assert.deepEqual(ledger.submit({
      ...pour, actionId: 'over', expectedVersion: 1, action: { ...pour.action, amount: 6 },
    }), { ok: false, version: 1, reason: 'insufficient' });
    show(ledger, main, '再倒六份，余量不足', [5, 3, 0]);
  });
  open(ledger => {
    show(ledger, main, '关闭后重新读档', [5, 3, 0]);
    const before = ledger.fork(main, 0, 'before');
    show(ledger, before, '回到倒魂前另开分支', [8, 0, 0]);
    const act = (ref: Branch, actionId: string, action: Action) =>
      ledger.submit({ ...ref, expectedVersion: ledger.snapshot(ref).version, actionId, action }).ok;
    assert.ok(act(main, 'drink', { type: 'eat', lifeId: 'player', from: 'pot', amount: 1 }));
    show(ledger, main, '喝一碗汤', [5, 2, 1]);
    assert.ok(act(main, 'cake', { type: 'eat', lifeId: 'player', from: 'cake', amount: 0 }));
    assert.equal(ledger.snapshot(main).lives.player!.nourishment, 1);
    show(ledger, main, '吃无魂糕点', [5, 2, 1]);
    assert.ok(act(before, 'harvest', { type: 'death', lifeId: 'mint' }));
    assert.ok(!act(before, 'again', { type: 'death', lifeId: 'mint' }));
    assert.ok(act(before, 'collect', { type: 'pickup', lifeId: 'mint', to: 'jug' }));
    assert.ok(!act(before, 'repeat', { type: 'pickup', lifeId: 'mint', to: 'jug' }));
    show(ledger, before, '另一支收取薄荷残魂，一次有效', [8.2, 0, 0]);
    show(ledger, main, '原支仍在早餐时', [5, 2, 1]);
  });
} finally {
  rmSync(directory, { recursive: true, force: true, maxRetries: 3 });
}
