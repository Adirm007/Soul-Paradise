import assert from 'node:assert/strict';
import type { FrameLocator, Page } from 'playwright-core';
import { bringGuide } from './escort-road.ts';
import { snowRoad } from './snow-road.ts';
import { shadeRoad } from './shade-road.ts';
import { tramRoad } from './tram-road.ts';
import { letter } from './installed.ts';

type Screen = Page|FrameLocator;
type Capture = (name:string)=>Promise<void>;
export async function firstRide(screen:Screen) {
  const guest = await bringGuide(screen);
  await snowRoad(screen,letter);
  await shadeRoad(screen);
  await tramRoad(screen);
  return guest;
}

export async function homeFromCamp(screen:Screen) {
  for (const to of ['street','bridge','kitchen']) await screen.locator('[data-go='+to+']').click();
  await screen.locator('main[data-place=kitchen] #day:has-text("17:00")').waitFor();
  assert.equal(await screen.locator('#mind').innerText(),'30 / 64');
}

export async function openNight(screen:Screen) {
  await screen.locator('#records').click();
  await screen.locator('#content').getByRole('button',{name:'查看日程',exact:true}).click();
  const sheet = screen.locator('#nightSheet');
  await sheet.waitFor();
  assert.ok(await sheet.evaluate(el=>[el,el.closest('dialog')!].every(e=>e.scrollWidth<=e.clientWidth+1)));
  return sheet;
}

// 只使用页面里的余油。翻日程和查看逐段收支没有请求，点灯与日结各发一个已确认的行动。
export async function lightAtDusk(screen:Screen, capture:Capture = async()=>{}) {
  const sheet = await openNight(screen);
  const before = await sheet.innerText();
  assert.match(before,/12 \/ 100.*18:00 起无光.*24 段.*独见追杀.*1 段救援.*余油 4 段.*清晨理智 46/s);
  assert.match(before,/壶 6 → 2 份.*提灯还可用 8 段/s);
  await capture('dusk');
  const slider = sheet.getByRole('slider');
  await slider.press('Home');
  await slider.press('ArrowRight');
  await slider.press('ArrowRight');
  assert.match(await sheet.locator('output').innerText(),/17:30–18:00 日照.*48 \/ 84/);
  await capture('sun');
  await sheet.getByRole('button',{name:'点亮余灯'}).click();
  await sheet.getByRole('button',{name:'熄灭提灯'}).waitFor();
  const after = await sheet.innerText();
  assert.match(after,/46 \/ 100.*19:00 起无光.*22 段.*清晨理智 12/s);
  assert.match(after,/壶 6 → 2 份.*提灯还可用 4 段/s);
  assert.match(await screen.locator('#day').innerText(),/17:00/);
  assert.equal(await screen.locator('#jugValue').innerText(),'6 份');
  await capture('lit');
  await sheet.getByRole('button',{name:'结算一日',exact:true}).click();
  await screen.locator('main[data-mood=steady] #day:has-text("第 2 日")').waitFor();
  assert.equal(await screen.locator('#mind').innerText(),'46 / 100');
  assert.equal(await screen.locator('#jugValue').innerText(),'2 份');
  await capture('dawn');
  await screen.locator('#records').click();
  const entry = screen.locator('.entry').first();
  assert.match(await entry.innerText(),/仓库余 199 份.*休整 26 段合计.*理智 \+16.*上限 \+36/s);
  await capture('journal');
  await screen.locator('#close').click();
}
