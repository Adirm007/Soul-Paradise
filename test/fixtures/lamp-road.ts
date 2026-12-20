import assert from 'node:assert/strict';
import type { Page, FrameLocator } from 'playwright-core';

// 新档开场，全程只从画面交互。独立版、解压包和酒馆内嵌页共用。
export async function lampRoad(frame:Page|FrameLocator,shot=async (_name:string)=>{},touch=false) {
  const use=async (...selectors:string[])=>{
    for(const key of selectors) {
      const el=frame.locator(key);
      if (touch) await el.tap();
      else await el.click();
    }
  };
  const wait=(s:string)=>frame.locator(s).waitFor();
  const read=(s:string)=>frame.locator(s).innerText();
  const go=async (id:string)=>{
    await use('[data-go='+id+']');
    await wait('main[data-place='+id+'] :is(#world,#map)[data-scene='+id+']:visible');
  };
  await go('bridge');
  await use('#moveBowl','#feed');
  await go('street'); await go('room');
  await use('#chest','#chestLid');
  await wait('#chestDeposit:enabled');
  await shot('deposit');
  await use('#chestDeposit');
  await wait('#chestSheet[data-phase=marked]');
  assert.equal(await read('#chestStock'),'2 份');
  await use('#close');
  await go('street'); await go('room');
  await use('#chest');
  await wait('#chestBowl');
  await shot('options');
  await use('#chestBowl');
  await wait('#dialPreview');
  assert.match(await read('#dialPreview'),/不走时/);
  assert.match(await read('#day'),/07:30/);
  await use('#dialBack','#chestReflect');
  await wait('#dialPreview');
  await shot('reflection');
  await use('#dialConfirm');
  await wait('main[data-bowl=table] #chest[data-phase=ready]');
  await wait('#words:enabled');
  assert.match(await read('#day'),/07:30/);
  await use('#switchLight');
  await wait('main[data-lit=false] #chest');
  await use('#chest');
  assert.equal(await frame.locator('#chestPlan').count(),0);
  await shot('ring');
  await use('#chestLight');
  await wait('main[data-lit=true] #chest[data-left="4"]');
  await use('#lighting','#boundary');
  await wait('#lightKey:has-text("回程灯 4 段")');
  assert.match(await read('#environment'),/聚落外.*回程灯/);
  assert.equal(await read('#bottle'),'壶 5 份');
  await shot('lit');
  await use('#rest');
  await wait('#chest[data-left="3"]');
  await use('#chest');
  assert.equal(await read('#chestStock'),'1 份');
  assert.equal(await frame.locator('.burnTime i.on').count(),3);
  await shot('remaining');
  await use('#close');
}

export async function useFlatMap(page:Page) {
  await page.addInitScript(()=>{
    const get=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(this:HTMLCanvasElement,kind:string,...args:unknown[]) {
      return kind==='webgl2'?null:Reflect.apply(get,this,[kind,...args]);
    };
  });
}
