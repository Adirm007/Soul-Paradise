import { photograph } from './photograph.ts';
import { shadeRoad } from './shade-road.ts';
import { tramRoad } from './tram-road.ts';

await photograph(async (page,capture,mobile,flat)=>{
  const click=(selector:string)=>page.locator(selector).click();
  async function around(name:string) {
    await capture(name);
    if (!mobile) for(let i=1;i<4;i++) {
      await click('#turnRight');
      await capture(name+i);
    }
  }
  await shadeRoad(page);
  await tramRoad(page,async name=>{
    await page.waitForSelector('#notice',{state:'hidden'});
    await page.evaluate(()=>window.scrollTo(0,0));
    if(!flat) await page.waitForSelector('main[data-render=three]');
    await capture(name);
    if (name==='deck' && !flat) {
      await click('#zoom');
      await click('#lookAt');
      await around('finn');
      await click('#lookAt');
      await around('ray');
      await click('#zoom');
    }
  });
  await click('[data-go=ridge]');
  await click('[data-go=cable]');
  await click('[data-go=well]');
  await page.waitForSelector('main[data-place=well] #tram[data-status=off]');
  await page.waitForSelector(':is(#world,#map)[data-scene=well]:visible');
  await capture('after-hours');
  if(!flat) {
    await click('#zoom');
    await click('#lookAt');
    await around('break');
  }
});
