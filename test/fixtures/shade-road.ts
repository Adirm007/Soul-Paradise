import assert from 'node:assert/strict';
import type { Page, FrameLocator } from 'playwright-core';

// 从已装镜的山脊接着走。正式包、酒馆和开发环境只用画面中的操作。
export async function shadeRoad(frame:Page|FrameLocator,shot=async (_name:string)=>{},
  inspect=async ()=>frame.locator('#mail').click()) {
  const click=async (...names:string[])=>{for(const name of names) await frame.locator(name).click();};
  const phase=async (stage:string)=>frame.locator('#mail[data-shade='+stage+']').waitFor();
  const go=async (place:string)=>{
    await click('[data-go='+place+']');
    await frame.locator('main[data-place='+place+'] :is(#world,#map)[data-scene='+place+']:visible').waitFor();
  };
  const jug=async ()=>Number.parseFloat(await frame.locator('#jugValue').innerText());
  const before=await jug();
  await go('camp');
  await click('#mail');
  await frame.locator('#shade-start').waitFor();
  await shot('offer');
  await click('#shade-start');
  await phase('carry');
  assert.equal(await jug(),before);
  await go('ridge'); await go('cable'); await go('well');
  await shot('well');
  await click('#mail','#shade-deliver');
  await phase('wash');
  await shot('wash');
  await click('#rest');
  await phase('down');
  await go('cable');
  await shot('cable');
  await inspect();
  await frame.locator('#shadeSlip').waitFor();
  assert.match(await frame.locator('#shadeSlip').innerText(),/还需 2 段/);
  await shot('down');
  await click('#close');
  await go('ridge'); await shot('ridge'); await go('camp');
  await phase('ready');
  await shot('camp');
  await click('#mail');
  await shot('ready');
  await click('#shade-sign');
  await phase('done');
  assert.equal(await jug(),before+1);
  await click('#mail');
  await frame.locator('#shadeSlip').waitFor();
  assert.equal(await frame.locator('#shade-sign').count(),0);
  await shot('done');
  await click('#mountainBook summary');
  assert.match(await frame.locator('#mountainBook blockquote').innerText(),/太阳正照着井沿/);
  await click('#close');
}
