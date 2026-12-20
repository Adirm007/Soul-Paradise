import { photograph } from './photograph.ts';
import { shadeRoad } from './shade-road.ts';

await photograph(async (page,capture,mobile,flat)=>{
  const record=async (name:string)=>{
    if(!['well','wash','cable','camp','up','ridge'].includes(name)) return;
    await page.locator('#postalNote').waitFor();
    await page.locator('#postalNote').scrollIntoViewIfNeeded();
    await page.waitForSelector('#modal:not([open])',{state:'attached'});
    await page.waitForSelector('#notice',{state:'hidden'});
    if(!flat) await page.waitForSelector('main[data-render=three]');
    await capture(name);
    if(flat) return;
    await page.click('#zoom');
    await capture(name+'-near');
    if(!mobile) for(let i=1;i<4;i++) {
      await page.click('#turnRight');
      await capture(name+'-near'+i);
    }
    await page.click('#zoom');
  };
  await shadeRoad(page,record);
  await page.click('[data-go=ridge]');
  await page.waitForSelector('#postalNote:has-text("上山")');
  await record('up');
});
