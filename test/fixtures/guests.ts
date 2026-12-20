import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright-core';
import { startGame } from '../../src/server.ts';

const target=process.argv[2]?resolve(process.argv[2]):mkdtempSync(join(tmpdir(),'soul-guests-'));
mkdirSync(target,{recursive:true});
const browser=await chromium.launch({channel:process.env.SOUL_BROWSER||'chrome'});
try {
  for (const width of [1280,390,320]) {
    const mobile=width<761;
    const server=await startGame({file:':memory:',port:0,seed:'ivo-demo'});
    const page=await browser.newPage({viewport:{width,height:width===1280?720:width===320?640:844},
      isMobile:mobile,hasTouch:mobile,reducedMotion:'reduce'});
    const errors:string[]=[];
    page.on('pageerror',err=>errors.push(err.message));
    try {
      await page.goto(server.url);
      await page.waitForSelector('#world[data-scene=kitchen]');
      const click=async (...items:string[])=>{for(const selector of items) await page.click(selector);};
      const take=async (name:string)=>{
        await page.evaluate(async()=>{
          await document.fonts.ready;
          await Promise.all(Array.from(document.images).filter(img=>img.offsetHeight>0).map(img=>img.decode()));
          await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
        });
        const overflow=await page.evaluate(()=>Array.from(document.querySelectorAll('header,.story>.line,#guestSheet,.guestBody,.guestField,.guestFooter,.guestPaper,.guestOptions'))
          .filter(el=>el.scrollWidth>el.clientWidth+1).map(el=>el.className));
        assert.deepEqual(overflow,[],width+' '+name+' 出现横向滚动');
        await page.screenshot({path:join(target,name+'-'+width+'.jpg'),quality:93});
      };
      await click('#guests');
      await take('welcome');
      await click('#guestExample');
      await page.waitForSelector('#guestName');
      await take('preview');
      await click('#guestConfirm');
      await page.waitForSelector('#guestDetail');
      await take('profile');
      await click('#close');
      await page.waitForSelector('#guestPins [data-art=token] img');
      await take('kitchen');
      await click('#guests','#guestFilePick');
      await page.setInputFiles('#guestFile',join(import.meta.dirname,'../../examples/伊沃.v2.png'));
      await page.waitForSelector('#guestName');
      await page.fill('#guestName','伊沃');
      await click('#guestConfirm');
      await page.waitForSelector('#guestDetail');
      await click('#close');
      await page.waitForSelector('#guestPins [data-art=portrait] img');
      await take('tokens');
      await click('#guests');
      await take('names');
      assert.deepEqual(errors,[]);
    } finally {
      await page.close();
      await server.close();
    }
  }
  console.log('来客名单、预览、肖像、地图和同名对照，三个尺寸。',target);
} finally {await browser.close();}
