import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join,resolve } from 'node:path';
import { chromium } from 'playwright-core';
import { startGame } from '../../src/server.ts';
import { lampRoad, useFlatMap } from './lamp-road.ts';

const out=process.argv[2]?resolve(process.argv[2]):mkdtempSync(join(tmpdir(),'soul-lamp-'));
mkdirSync(out,{recursive:true});
const browser=await chromium.launch({channel:process.env.SOUL_BROWSER||'chrome'});
try {
  for (const width of [1280,390,320]) {
    const mobile=width<720;
    const server=await startGame({file:':memory:',port:0,seed:'sunrise'});
    const page=await browser.newPage({viewport:{width,height:mobile?(width===320?640:844):720},
      reducedMotion:'reduce',isMobile:mobile,hasTouch:mobile});
    if (width===320) await useFlatMap(page);
    page.setDefaultTimeout(12000);
    const errors:string[]=[];
    page.on('pageerror',error=>errors.push(error.message));
    const shot=async (name:string)=>{
      if (!mobile) await page.mouse.move(1,1);
      else await page.waitForTimeout(250); // 等浏览器的触摸高亮消退。
      await page.evaluate(async()=>{
        await document.fonts.ready;
        await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
      });
      const overflow=await page.evaluate(()=>Array.from(document.querySelectorAll(
        'html,#modal,#content,#chestSheet,#dialPreview,#chestCost,.lampChart,#legend,#routes'))
        .filter(el=>el.scrollWidth>el.clientWidth+1).map(el=>el.id||el.className));
      await page.screenshot({path:join(out,name+'-'+width+'.jpg'),quality:95});
      assert.deepEqual(overflow,[],name+' '+width+' 宽横向溢出');
    };
    try {
      await page.goto(server.url);
      await page.waitForSelector('#world[data-scene=kitchen], main[data-render=flat] #take:enabled');
      await lampRoad(page,shot,mobile);
      if (!mobile) {
        const click=async (...keys:string[])=>{for (const key of keys) await page.click(key);};
        await click('#lighting','#boundary','[data-go=street]','[data-go=bridge]','[data-go=hall]');
        await click('#chest','#chestLid','#chestDeposit');
        await page.waitForSelector('#chestSheet[data-phase=marked]');
        await click('#close','[data-go=bridge]','[data-go=hall]','#chest','#chestMove');
        await page.waitForSelector('#placement[data-saved=false][data-reveal=true]');
        await shot('moving');
        await click('#placeItem:enabled');
        await page.waitForSelector('#placement[data-saved=true]');
        await click('#finishDecor');
        await shot('mark');
        await click('#chest','#chestSearch');
        await shot('search');
      }
      assert.deepEqual(errors,[]);
      console.log(width+' 宽 · '+out);
    } finally {
      await page.close();
      await server.close();
    }
  }
} finally { await browser.close(); }
