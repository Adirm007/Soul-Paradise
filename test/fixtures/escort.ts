import assert from 'node:assert/strict';
import { photograph } from './photograph.ts';
import { bringGuide } from './escort-road.ts';
import { snowRoad } from './snow-road.ts';
import { shadeRoad } from './shade-road.ts';

// 每条路都从食堂邀请本人。用旅途记录开支，不把另一条路的战斗和灯油带过来。
await photograph(async (page,capture,mobile,flat)=>{
  const click=async (...steps:string[])=>{
    for (const step of steps) await (mobile?page.tap(step):page.click(step));
  };
  const scene=async (place:string,shot=place,art='token')=>{
    await page.waitForSelector((flat?'#map':'#world')+'[data-scene='+place+'][data-escort='+art+']');
    await page.waitForSelector('#notice',{state:'hidden'});
    if (await page.isVisible('#guestPins')) await page.waitForSelector('#guestPins .guestToken[data-art]');
    await page.evaluate(()=>window.scrollTo(0,0));
    await capture(shot);
  };
  const restart=async ()=>{
    await click('#records');
    await page.getByRole('button',{name:'从开局分支'}).click();
    await page.waitForSelector('main[data-place=kitchen] #take:enabled');
  };
  async function fight(place:string) {
    await click('#challenge','#engage');
    await page.waitForSelector('main[data-fight=active] #field[data-position="3"]');
    await click('#field [data-cell="6"]');
    assert.match(await page.innerText('#outcome'),/移到第 7 格.*伊沃/);
    await scene(place,place+'-fight');
    if (!flat) {
      await click('#zoom');
      await scene(place,place+'-near');
    }
  }
  await bringGuide(page,mobile);
  await click('[data-go=bridge]');
  await scene('bridge');
  await click('[data-go=street]','#feed');
  await scene('street');
  await fight('street');
  await restart();
  await bringGuide(page,mobile);
  await click('[data-go=bridge]','[data-go=street]','#feed','[data-go=arch]');
  await fight('arch');
  await restart();
  const original=await bringGuide(page,mobile);
  await click('[data-go=bridge]');
  for (const [part,kind] of [['地图棋子','portrait'],['肖像','name']] as const) {
    await click('#guests','.guestRow','#guestEdit','[aria-label="移除'+part+'"]','#guestConfirm');
    await page.waitForSelector('#guestDetail[data-id="'+original+'"]');
    await click('#close');
    await scene('bridge',kind,kind);
  }
  await restart();
  const id=await bringGuide(page,mobile);
  for (let i=0;i<3;i++) {
    await click('#guests','#guestExample','#guestConfirm','#guestTravel');
    await page.waitForSelector('#partyList');
    await click('#close');
  }
  await page.waitForSelector('#guestPins .guestToken[data-art]');
  await capture('kitchen');
  await click('[data-go=cellar]','#feed');
  await scene('cellar');
  // 雪路要在取到镜片时刚好烧完灯油，从地窖点灯前另走一支。
  await click('#records');
  await page.getByRole('button',{name:'从行动前分支'}).first().click();
  await page.waitForSelector('main[data-place=cellar][data-lit=false]');
  await click('[data-go=kitchen]');
  await snowRoad(page);
  await shadeRoad(page,async name=>{
    if (['well','cable','ridge','camp'].includes(name)) await scene(name);
  });
  await click('[data-go=ridge]','[data-go=cable]');
  await scene('cable','deck');
  await click('#lighting','#boundary');
  await scene('cable','layers');
  await click('#lighting','#boundary');
  await fight('cable');
  assert.equal(await page.innerText('#initiative small'),'#'+id.slice(-6).toUpperCase());
},'kitchen');
