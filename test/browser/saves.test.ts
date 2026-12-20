import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { chromium } from 'playwright-core';
import { startGame } from '../../src/server.ts';
import { kitchen } from './fixture.ts';
import { Game } from '../../src/game.ts';
import { restoreSolo } from '../../src/saves.ts';
import { read } from '../fixtures/first-light.ts';
import { onTheRoad } from '../fixtures/road.ts';

test('不接模型，停掉三维和全部 PNG，触屏仍能完整走到日出并从日志回到登记厅', async t => {
  const page = await kitchen(t,true,'east-vigil');
  await page.route(/\/(?:three\.module\.js|[^/]+\.png)$/, route=>route.abort());
  await page.reload();
  await page.waitForSelector('main[data-render=flat] #assetNote:visible');
  const {original,branch} = await onTheRoad(page,{text:true});
  assert.equal(original.hasModel,false);
  assert.equal(branch.state.version,26);
});

test('三维资源、桥面底图和人物图都缺失时给出提示，仍能见到简图、写页、绕行和重开',async t=>{
  const page = await kitchen(t,true);
  await page.route(/\/(?:three\.module\.js|(?:bridge|pieces|kitchen|pilgrims|crew|underpass)\.png)$/,route=>route.abort());
  await page.reload();
  await page.waitForSelector('main[data-render=flat] #assetNote:visible');
  assert.match(await page.innerText('#assetNote'),/食堂.*物件/);
  await page.tap('[data-go=bridge]');
  await page.waitForSelector('#map[data-scene=bridge]');
  assert.match(await page.innerText('#assetNote'),/缺图.*简图/);
  await page.tap('#moveBowl');
  await page.waitForSelector('main[data-bowl=pack]');
  await page.tap('[data-go=street]');
  await page.waitForSelector('#map[data-scene=street]');
  await page.tap('#feed');
  await page.tap('#challenge');
  await page.tap('#skirt');
  await page.waitForSelector('main[data-fight=passed]');
  await page.tap('#retell');
  await page.waitForSelector('#retell:enabled:has-text("重述")');
  await page.unrouteAll();
  await page.reload();
  await page.waitForSelector('#world[data-scene=street]');
  assert.ok(!await page.isVisible('#assetNote'));
  assert.equal(await page.getAttribute('main','data-bowl'),'pack');
  assert.match(await page.innerText('#bottle'),/7 份/);
  assert.match(await page.innerText('#prose'),/绕过/);
});

test('同一端口切换数据目录，旧页面和未回执操作都不能写入新档。切回旧库仍可恢复', async t => {
  const dir = mkdtempSync(join(tmpdir(),'soul-switch-'));
  const first = join(dir,'first.sqlite'), second = join(dir,'second.sqlite');
  const browser = await chromium.launch({channel:process.env.SOUL_BROWSER || 'chrome'});
  let server = await startGame({file:first,port:0});
  t.after(async()=>{
    await browser.close();
    await server.close();
    rmSync(dir,{recursive:true,force:true});
  });
  const context = await browser.newContext({reducedMotion:'reduce'});
  const page = await context.newPage();
  const other = await context.newPage();
  const next = new Game(second,undefined,'new-world');
  await read(next).finally(()=>next.close());
  const port = Number(new URL(server.url).port);
  const open = async (tab:typeof page) => {
    await tab.goto(server.url);
    await tab.waitForSelector('#world[data-scene=kitchen]');
    tab.setDefaultTimeout(4500);
    await tab.waitForSelector('#take:enabled');
  };
  await open(page);
  await open(other);
  await page.route('**/api',route=>route.abort(),{times:1});
  await page.click('#take');
  await page.waitForSelector('#problem');
  await server.close();
  server = await startGame({file:second,port});
  await open(page);
  assert.equal(await page.innerText('#jugValue'),'8 份');
  await other.click('#take');
  await other.waitForSelector('#problem:has-text("数据目录")');
  await other.click('#retry');
  await other.waitForSelector('#take:enabled');
  assert.equal(await other.innerText('#jugValue'),'8 份');
  await server.close();
  server = await startGame({file:first,port});
  await open(page);
  assert.equal(await page.innerText('#jugValue'),'5 份');
  await open(page);
  assert.equal(await page.innerText('#jugValue'),'5 份');
});

test('旅途记录可下载完整独立档，下载不走时，不写日志，恢复后两支余额各自保留',async t=>{
  const page = await kitchen(t,false);
  await page.click('#take');
  await page.waitForSelector('#jugValue:has-text("5 份")');
  await page.click('#retell');
  await page.waitForSelector('#retell:has-text("重述"):enabled');
  await page.click('#records');
  await page.getByRole('button',{name:'从开局分支'}).click();
  await page.waitForSelector('#jugValue:has-text("8 份")');
  await page.click('#records');
  await page.click('#portable');
  assert.match(await page.innerText('#content'),/所有分支.*日志/s);
  const pending = page.waitForEvent('download');
  await page.click('#downloadSolo');
  const download = await pending;
  assert.match(download.suggestedFilename(),/\.soul$/);
  const data = JSON.parse(readFileSync(await download.path(),'utf8'));
  const dir = mkdtempSync(join(tmpdir(),'soul-export-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  assert.deepEqual(await restoreSolo(data,dir),{branches:2,pages:1,events:1,snapshots:3});
  const game = new Game(join(dir,'game.sqlite'));
  try {
    const main = await read(game);
    const branch = await read(game,{saveId:'solo',branchId:main.branches[1]!.branchId});
    assert.equal(main.state.balances.jug,5);
    assert.equal(branch.state.balances.jug,8);
    assert.equal(branch.pages.length,0);
  } finally { game.close(); }
  assert.match(await page.innerText('#day'),/06:00/);
});
