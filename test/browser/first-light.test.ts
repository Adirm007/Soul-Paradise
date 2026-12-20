import assert from 'node:assert/strict';
import { test } from 'node:test';
import { kitchen } from './fixture.ts';
import { seed } from '../fixtures/first-light.ts';
import { onTheRoad } from '../fixtures/road.ts';
import { rehearse } from '../fixtures/rehearse.ts';

test('触屏中文来回同一趟远征。模拟补全只收到日出的一次对白，切支不重发', async () => {
  const report = await rehearse({text:true});
  assert.equal(report.completions, 1);
  assert.ok(report.roomMs > 0);
});

test('独立三维地图不接模型，实点 31 步到日出，从第 24 步的日志另开登记厅分支', async t => {
  const page = await kitchen(t, false, seed);
  await onTheRoad(page, {text:false});
});

test('中文提议只打开对应预览。选字、取消与否定句都不会误行动，追问保留原话', async t => {
  const page = await kitchen(t, true, seed);
  const say = async (words: string) => {
    await page.fill('#words', words);
    await page.press('#words', 'Enter');
  };
  await say('我想去东桥内街看看。');
  await page.waitForSelector('#walkHere');
  await page.tap('#close');
  assert.equal(await page.getAttribute('main', 'data-place'), 'kitchen');
  await say('我不想去东桥内街。');
  assert.ok(!await page.isVisible('#walkHere'));
  await page.tap('#close');
  await page.tap('#extra');
  await page.tap('#extra');
  await page.tap('[data-go=bridge]');
  await say('我替守卫托住侧闸。');
  await page.tap('#commitFaith');
  await page.waitForSelector('#faithSheet:has-text("掌心的动静")');
  await page.tap('#close');
  await page.tap('[data-go=street]');
  await page.waitForSelector('#faith[data-mark=pending]');
  const words = '门里  和门外，谁先开口？';
  await page.fill('#words', '我追问：“' + words + '”');
  await page.dispatchEvent('#words', 'compositionstart');
  await page.press('#words', 'Enter');
  assert.ok(!await page.isVisible('#modal'));
  await page.dispatchEvent('#words', 'compositionend');
  await page.press('#words', 'Enter');
  assert.equal(await page.inputValue('#petitionWords'), words);
  await page.tap('#close');
  await page.tap('#faith');
  assert.ok(await page.isVisible('#wish-ask'));
});

test('窄屏指南显示四份日程，选点只看不走。不能隔着内街跳到拱洞，锅里的余魂能找回来', async t => {
  const page = await kitchen(t, true, seed);
  await page.setViewportSize({ width: 320, height: 640 });
  const read = async () => (await page.request.post(new URL('/api', page.url()).href, {
    data: { op: 'open', saveId: 'solo', branchId: 'main' },
  })).json();
  await page.tap('#guide');
  const book = page.locator('#routeBook');
  assert.match(await book.innerText(), /三餐 3.*供灯 1.*留足 4/);
  assert.match(await book.innerText(), /强化.*托闸/s);
  await page.tap('[data-stop=arch]');
  assert.equal(await page.isVisible('#walkHere'), false);
  assert.match(await book.innerText(), /回声/);
  assert.equal((await read()).state.version, 0);
  await page.tap('[data-stop=bridge]');
  await page.waitForSelector('#walkHere');
  assert.equal(await book.evaluate(el => el.scrollWidth <= el.clientWidth), true);
  await page.tap('#close');
  await page.fill('#words', '倒入五份');
  await page.tap('#send');
  await page.waitForSelector('#jugValue:has-text("3 份")');
  await page.tap('#plan');
  await page.getByRole('dialog').getByRole('button', {name:'东桥指南'}).tap();
  assert.match(await book.innerText(), /还差 1.*舀回/s);
  await page.tap('[data-stop=bridge]');
  await page.tap('#walkHere');
  await page.waitForSelector('main[data-place=bridge]');
  assert.equal((await read()).state.version, 2);
  await page.tap('#records');
  await page.getByRole('button', {name:'查看日程'}).tap();
  assert.match(await page.innerText('#content'), /回食堂/);
  assert.equal(await page.getByRole('button', {name:'结算一日'}).isEnabled(), false);
});
