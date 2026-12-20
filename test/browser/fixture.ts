import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { TestContext } from 'node:test';
import { chromium } from 'playwright-core';
import { startGame } from '../../src/server.ts';
import { restoreSolo } from '../../src/saves.ts';
import { firstSnow } from '../fixtures/first-snow.ts';
import type { Model } from '../../src/narration.ts';

export async function kitchen(t: TestContext, mobile: boolean, seed='cellar-109',model?:Model,expectedApiErrors:number[]=[]) {
  const page=await openPage(t,mobile,{file:':memory:',port:0,seed,...(model?{model}:{})},expectedApiErrors);
  // 菜单可能先于纹理与首帧出现。等到画面就绪，再按原来的交互时限操作。
  await page.waitForSelector('#world[data-scene=kitchen], main[data-render=flat] #take:enabled');
  page.setDefaultTimeout(5000);
  await page.waitForSelector('#take:enabled');
  return page;
}

// 和 Snow.cmd 共用实际走出来的存档，避免给每条画面回归重复走一遍送信路线。
export async function snowPlatform(t:TestContext, mobile=false) {
  const root=mkdtempSync(join(tmpdir(),'soul-platform-'));
  const folder=join(root,'data-snow');
  try {
    await restoreSolo(await firstSnow(),folder);
    const page=await openPage(t,mobile,{file:join(folder,'game.sqlite'),port:0},[]);
    await page.waitForSelector('main[data-fight=available] #world[data-scene=cable]');
    page.setDefaultTimeout(5000);
    return page;
  } finally {
    t.after(()=>rmSync(root,{recursive:true,force:true,maxRetries:3}));
  }
}

async function openPage(t:TestContext,mobile:boolean,settings:Parameters<typeof startGame>[0],expectedApiErrors:number[]) {
  const server = await startGame(settings);
  const browser = await chromium.launch({ channel: process.env.SOUL_BROWSER || 'chrome' });
  const page = await browser.newPage({
    viewport: mobile ? { width: 390, height: 844 } : { width: 1280, height: 720 },
    isMobile: mobile, hasTouch: mobile, reducedMotion: 'reduce',
  });
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  const expected=[...expectedApiErrors];
  page.on('console', message => {
    if (message.type() !== 'error') return;
    const api=message.location().url===new URL('/api',server.url).href;
    if (api && expected.length && message.text().includes('server responded with a status of '+expected[0]+' ')) {
      expected.shift();
    } else errors.push(message.text());
  });
  t.after(async () => {
    await browser.close();
    await server.close();
    assert.deepEqual(errors.filter(text => !text.includes('ERR_FAILED')), []);
    assert.deepEqual(expected,[],'缺少预期的接口错误');
  });
  await page.goto(server.url);
  return page;
}
