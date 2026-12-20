import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { Game } from '../src/game.ts';
import { answer, firstLight, hall, read, seed, solo } from './fixtures/first-light.ts';

test('同一趟远征，八份魂从掌心七响走到第一次日出。跨页回到议事前另安置，重开仍是两条路', async t => {
  const folder = mkdtempSync(join(tmpdir(), 'soul-light-'));
  t.after(() => rmSync(folder, { recursive: true, force: true }));
  const file = join(folder, 'game.sqlite');
  const game = new Game(file, undefined, seed);
  const trip = await firstLight(game).finally(() => game.close());
  const { start, prayer, bypass, paused, peace, room, hunted, helped, home, choice, dawn, street, lodging } = trip;
  assert.equal(start.state.balances.jug, 8);
  assert.match(prayer.forecast.faith.pending!.words, /父亲/);
  assert.ok(bypass.steps.some(step => step.label.includes(answer)));
  assert.equal(bypass.scene.encounter?.phase, 'passed');
  assert.equal(paused.scene.clock, '07:00');
  assert.equal(paused.scene.encounter?.phase, 'active');
  assert.equal(peace.scene.encounter?.phase, 'peace');
  assert.match(peace.state.echo!.words, /最后一根绳/);
  assert.ok(room.scene.layout?.items.some(item => item.id === 'cot'));
  assert.deepEqual([hunted, helped, home].map(v => [v.scene.here.id, v.state.lives.player!.sanity!.current,
    v.scene.threat?.left, v.scene.remaining, v.state.balances.jug]), [
    ['street', 12, 2, 1, 4], ['street', 14, 1, 0, 4], ['bridge', 14, 1, 0, 4],
  ]);
  assert.equal(choice, 24);
  assert.equal(dawn.forecast.council?.plan, 'save');
  assert.equal(dawn.forecast.council?.sunrise, 1);
  assert.equal(dawn.state.consumed, 8);
  assert.equal(street.state.balances.jug, 0);
  assert.equal(street.state.version, 31);
  assert.equal(street.scene.here.source, 'sun');
  assert.equal(street.scene.bowl, 'table');
  assert.equal(street.scene.dispatch?.route, 'outer');
  assert.equal(lodging.scene.layout?.bedding?.length, 4);
  assert.equal(lodging.scene.east, 'wild');
  assert.equal(lodging.state.day, 0);
  assert.equal(lodging.state.balances.jug, 4);
  assert.deepEqual(lodging.steps.slice(0, choice), street.steps.slice(0, choice));
  assert.deepEqual(lodging.pages.slice(0, -1), street.pages.filter(p => p.version <= choice));
  assert.match(lodging.pages.at(-1)!.text, /四个睡袋/);
  assert.match(street.pages.at(-1)!.text, /第一次朝西/);
  assert.ok(street.pages.every(page => page.mode === 'local' && page.requests === 0));
  const again = new Game(file);
  try {
    assert.deepEqual(await read(again, hall), lodging);
    assert.deepEqual(await read(again, solo), street);
  } finally {
    again.close();
  }
});
