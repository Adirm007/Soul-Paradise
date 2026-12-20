import assert from 'node:assert/strict';
import type { Page, FrameLocator } from 'playwright-core';

// 用同样的控件走完解压包与酒馆 iframe，不能靠开发目录里的模块或直接写状态。
export async function snowRoad(frame:Page|FrameLocator,letter?:string) {
  const visible=async (sel:string)=>frame.locator(sel).waitFor({state:'visible'});
  const click=async (...names:string[])=>{for(const name of names) await frame.locator(name).click();};
  const go=async (to:string)=>{
    await click('[data-go='+to+']');
    await visible(':is(#world,#map)[data-scene='+to+']:visible');
  };
  await go('bridge'); await go('street'); await go('camp');
  await click('#mail');
  if (letter!==undefined) await frame.locator('#letter').fill(letter);
  await click('#mail-send');
  await visible('#mail[data-status=up]');
  await click('#feed');
  await go('ridge'); await go('cable'); await go('well');
  await visible('#day:has-text("12:00")');
  await click('#rest');
  await visible('#mail[data-status=down]');
  await click('#mail');
  assert.match(await frame.locator('#mountainBook').innerText(),/太阳正照着井沿/);
  await click('#close','#feed');
  await go('cable'); await go('ridge'); await go('camp');
  await click('#mail','#mail-take');
  await visible('#mail[data-status=carried]');
  await go('ridge');
  await visible('main[data-lit=false]');
  await click('#feed','#mail','#mail-install');
  await visible('#mail[data-status=installed]');
  await click('#switchLight');
  await visible('#switchLight:has-text("点灯")');
  await visible('#environment:has-text("镜灯")');
  assert.match(await frame.locator('#day').innerText(),/永夜/);
  console.log('日井镇 12:00 抵达，回信、镜片、装灯和熄灯后的镜光可见。');
}
