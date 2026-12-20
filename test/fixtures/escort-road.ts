import assert from 'node:assert/strict';
import type { FrameLocator, Page } from 'playwright-core';

type Screen=Page|FrameLocator;

// 从食堂的正常入口招募。保留原始编号，避免同名来客造成误判。
export async function bringGuide(game:Screen,touch=false) {
  const use=async (selector:string)=>{
    const choice=game.locator(selector);
    if(touch) await choice.tap();
    else await choice.click();
  };
  for (const selector of ['#guests','#guestExample','#guestConfirm']) await use(selector);
  const id=await game.locator('#guestDetail').getAttribute('data-id');
  assert.ok(id);
  await use('#guestTravel');
  await game.locator('[data-member="'+id+'"][data-following=true]').waitFor();
  await use('[data-member=night] .partyWait');
  await game.locator('[data-member=night][data-following=false]').waitFor();
  await use('#close');
  return id;
}

export async function faceDeer(game:Screen) {
  const id=await bringGuide(game);
  for (const selector of ['[data-go=bridge]','[data-go=street]','#feed','#challenge','#engage']) {
    await game.locator(selector).click();
  }
  await game.locator('main[data-fight=active] #world[data-scene=street][data-escort=token]').waitFor();
  return id;
}

// 解压版与酒馆框架的边距不同。以实际战场画布为准，在四号格外沿点伊沃的围巾。
export async function inspectGuide(game:Screen,id:string) {
  const world=game.locator('main[data-fight=active] #world[data-scene=street][data-escort=token]');
  await world.waitFor();
  await game.locator('#field [data-cell="6"]').click();
  const before=await game.locator('#outcome').innerText();
  assert.match(before,/移到第 7 格.*伊沃/);
  const mark='#'+id.slice(-6).toUpperCase();
  for (const selector of ['#world','#map','#initiative span']) {
    const label=await game.locator(selector).getAttribute('aria-label');
    assert.ok(label?.includes(mark),selector+' 与来客资料的编号不符');
  }
  const {width,height}=(await world.boundingBox())!;
  const scale=Math.min(width/7.4,height/5.8);
  await world.click({position:{x:width/2-2.53*scale,y:height*.49+.3*scale}});
  await game.locator('#guestDetail[data-id="'+id+'"]').waitFor();
  assert.equal(await game.locator('#guestTravel:enabled,#guestEdit:enabled,#guestRemove:enabled').count(),0);
  await game.locator('#close').click();
  assert.equal(await game.locator('#outcome').innerText(),before);
  assert.equal(await game.locator('#field').getAttribute('data-position'),'3');
  assert.match(await game.locator('#day').innerText(),/06:00/);
}
