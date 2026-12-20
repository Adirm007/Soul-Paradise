// 七天的浏览器路线。另开一份同种子参考档，只取可见的动作与收支。
// 实际页面上每次都点击控件，逐步核对回执，不向接口代发行动。
import assert from 'node:assert/strict';
import type { Page } from 'playwright-core';
import { Game } from '../../src/game.ts';
import type { Action } from '../../src/rules.ts';
import { read } from './first-light.ts';
import { walkWeek, weekSeed } from './week.ts';
import { firstRide, homeFromCamp, lightAtDusk, openNight } from './night-road.ts';
import { photograph } from './photograph.ts';

async function reference() {
  const game = new Game(':memory:',undefined,weekSeed);
  try {
    const {days} = await walkWeek(game);
    const {steps,state} = await read(game);
    return {days,state,steps:steps.slice(days[0]!.version)};
  } finally { game.close(); }
}

type Capture = (name:string)=>Promise<void>;
async function perform(page:Page, action:Action, mobile:boolean, capture:Capture) {
  const press = async (...selectors:string[])=>{
    for (const selector of selectors) {
      if (mobile) await page.locator(selector).tap();
      else await page.locator(selector).click();
    }
  };
  switch (action.type) {
    case 'travel': return press('[data-go='+action.to+']');
    case 'lamp': return press('#switchLight');
    case 'segment':
      assert.equal(action.activity,'rest');
      return press('#rest');
    case 'track':
      await press('#tracks');
      if (await page.locator('#trails').getByText(/叠影鹿/).count()) await capture('tracks');
      return press('[data-track="'+action.id+'"]');
    case 'encounter':
      if (action.move==='engage') return press('#challenge','#engage');
      if (action.move==='claim') return press('#claim');
      if (action.move==='step') return press('#field [data-cell="'+action.cell+'"]','#execute');
      return press('#moves [data-move='+action.move+']','#execute');
    case 'tram':
      await press('#tram');
      if (action.move==='send') {
        await press('#tramBack');
        await capture('send');
      }
      return press('#stamp');
    case 'shade': return press('#mail','#shade-'+action.move);
    case 'settleDay':
      await openNight(page);
      if (action.day===7) await capture('last-night');
      return press('#settleDay');
    default: throw new Error('没有对应的画面操作 '+action.type);
  }
}

export async function playWeek(page:Page, mobile:boolean, expected:Awaited<ReturnType<typeof reference>>, capture:Capture) {
  page.setDefaultTimeout(9500);
  const id = await firstRide(page);
  await homeFromCamp(page);
  await lightAtDusk(page,capture);
  for (const {action,expectedVersion,result,turn} of expected.steps) {
    try {
      const [response] = await Promise.all([
        page.waitForResponse(r=>r.url().endsWith('/api') && r.request().postDataJSON().op==='act'),
        perform(page,action,mobile,capture),
      ]);
      const sent = response.request().postDataJSON();
      assert.equal(sent.expectedVersion,expectedVersion);
      assert.deepEqual(sent.action,action);
      const view = await response.json();
      assert.deepEqual(view.result,result);
      assert.deepEqual(view.steps.at(-1).turn,turn);
      assert.equal(view.party[1].id,id);
      assert.ok(view.party[1].here && view.party[1].following && view.party[1].alive);
      assert.equal(view.party[0].at,'kitchen');
      if (action.type==='settleDay') {
        const day = expected.days[action.day-1]!;
        await page.waitForSelector('#day:has-text("第 '+(day.day+1)+' 日")');
        assert.equal(view.forecast.council.reserve,day.reserve);
        assert.equal(await page.innerText('#jugValue'),day.jug+' 份');
        assert.equal(await page.innerText('#mind'),day.current+' / 100');
        console.log('第 '+day.day+' 次日结，第 '+result.version+' 步，壶 '+day.jug+'，仓库 '+day.reserve);
      }
    } catch (error) {
      console.error('第 '+(expectedVersion+1)+' 步',action);
      await capture('interrupted');
      throw error;
    }
  }
  await page.reload();
  await page.waitForSelector('#day:has-text("第 8 日")');
  assert.equal(await page.innerText('#jugValue'),expected.state.balances.jug+' 份');
  await openNight(page);
  await page.getByRole('button',{name:'猎队交班记录',exact:true}).click();
  assert.match(await page.innerText('#content'),/累计交回 99 份/);
  await capture('hunt');
  await page.click('#close');
  await page.click('#records');
  assert.match(await page.innerText('#content'),/244 步.*0 页来自模型/s);
  await capture('eighth');
  const requests:string[]=[];
  page.on('request',req=>{if (req.url().endsWith('/api')) requests.push(req.postDataJSON().op);});
  const index = page.locator('#dayIndex');
  await index.locator('summary').click();
  assert.equal(await index.getByRole('button').count(),8);
  assert.ok(await index.evaluate(el=>el.scrollWidth<=el.clientWidth));
  await capture('days');
  for (const day of expected.days) {
    const bookmark = index.locator('[data-day="'+(day.day+1)+'"]');
    const label = await bookmark.innerText();
    assert.ok(label.includes('仓库 '+day.reserve+' 份') && label.includes('第 '+day.version+' 步'));
  }
  await index.locator('[data-day="2"]').click();
  const first = page.locator('.entry:focus');
  assert.match(await first.innerText(),/第 44 步.*仓库余 199 份.*理智 \+16/s);
  assert.ok(await first.evaluate(el=>el.getBoundingClientRect().top>=
    document.querySelector('#modal>.line')!.getBoundingClientRect().bottom));
  await capture('back');
  await first.getByRole('button',{name:'返回日期'}).click();
  await index.locator('[data-day="8"]').click();
  assert.match(await page.locator('.entry:focus').innerText(),/第 244 步.*仓库余 315 份/s);
  assert.deepEqual(requests,[]);
}

if (import.meta.main) {
  const expected = await reference();
  await photograph(async (page,capture,mobile)=>playWeek(page,mobile,expected,capture),'kitchen');
}
