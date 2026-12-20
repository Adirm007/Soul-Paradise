import assert from 'node:assert/strict';
import { fork } from 'node:child_process';
import { once } from 'node:events';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { SoulLedger, type Request } from '../src/ledger.ts';

test('两个进程同时倒魂，重启后只扣一次，两个回执和倒入前的快照均可用', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'soul-writers-'));
  t.after(() => rmSync(dir, { recursive: true, force: true, maxRetries: 3 }));
  const path = join(dir, 'save.sqlite');
  const main = { saveId: 'kitchen', branchId: 'main' };
  const initial = new SoulLedger(path);
  try {
    initial.create(main, { balances: { jug: 8, pot: 0 } });
  } finally {
    initial.close();
  }

  const requests = ['a1', 'a2'].map((actionId): Request => ({
    ...main, actionId, expectedVersion: 0,
    action: { type: 'transfer', from: 'jug', to: 'pot', amount: 3 },
  }));
  const writer = new URL('./fixtures/writer.ts', import.meta.url);
  const children = requests.map(request =>
    fork(writer, [path, JSON.stringify(request)], { timeout: 15_000 }));
  const exits = children.map(child => once(child, 'close'));
  try {
    // 两个进程都读到 0 后再放行。若子进程提前退出，立即结束等待。
    const ready = Promise.all(children.map(async child => {
      const [version] = await once(child, 'message');
      return version;
    }));
    assert.deepEqual(await Promise.race([ready, ...exits]), [0, 0]);
    for (const child of children) child.send('start');
    assert.deepEqual(await Promise.all(exits), [[0, null], [0, null]]);
  } finally {
    for (const child of children) if (child.connected) child.kill();
    await Promise.allSettled(exits);
  }

  const reopened = new SoulLedger(path);
  try {
    const history = reopened.history(main);
    assert.deepEqual(history.map(entry => entry.result), [
      { ok: true, version: 1 },
      { ok: false, version: 1, reason: 'stale_version' },
    ]);
    for (const request of requests) {
      const original = history.find(entry => entry.actionId === request.actionId);
      assert.deepEqual(reopened.submit(request), original?.result);
    }
    assert.deepEqual(reopened.history(main), history);
    assert.equal(reopened.snapshot(main).version, 1);
    assert.deepEqual(reopened.snapshot(main).balances, { jug: 5, pot: 3 });
    const before = reopened.fork(main, 0, 'before');
    assert.deepEqual(reopened.snapshot(before).balances, { jug: 8, pot: 0 });
  } finally {
    reopened.close();
  }
});
