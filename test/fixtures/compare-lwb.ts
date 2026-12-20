// 单独运行。参数为维护方发布的 dist/tools/state3.cjs，不将插件打入游戏包。
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const tool = process.argv[2];
if (!tool) throw new Error('请指定小白X 的 dist/tools/state3.cjs 路径');
const fixture = fileURLToPath(new URL('./lwb/', import.meta.url));
const dir = mkdtempSync(join(tmpdir(), 'soul-lwb-'));
const file = join(dir, 'actions.json');
function run(...amounts: number[]) {
  writeFileSync(file, JSON.stringify(amounts.map(amount => ({ action: 'pour', params: { amount } }))));
  const args = amounts.length ? ['try', fixture, file] : ['check', fixture];
  const output = spawnSync(process.execPath, [tool!, ...args], { encoding: 'utf8' });
  if (output.error) throw output.error;
  assert.ok(output.stdout, output.stderr);
  const result = JSON.parse(output.stdout);
  assert.equal(output.status === 0, result.ok);
  console.log(amounts.length ? amounts : '开局', result.state ?? result.diagnostics[0].code);
  return result;
}

try {
  assert.deepEqual(run().state, { jug: 8, pot: 0 });
  assert.deepEqual(run(3).state, { jug: 5, pot: 3 });
  assert.deepEqual(run(3, 3).state, { jug: 2, pot: 6 });
  assert.equal(run(3, 6).diagnostics[0].code, 'action-precondition');
} finally {
  rmSync(dir, { recursive: true, force: true });
}
