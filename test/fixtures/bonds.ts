import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright-core';
import { startGame } from '../../src/server.ts';

const target=process.argv[2]?resolve(process.argv[2]):mkdtempSync(join(tmpdir(),'soul-bonds-'));
mkdirSync(target,{recursive:true});
const browser=await chromium.launch({channel:process.env.SOUL_BROWSER||'chrome'});
try {
  for (const width of [1280,390,320]) {
    const mobile=width<761;
    const server=await startGame({file:':memory:',port:0,seed:'friends-and-crew'});
    const page=await browser.newPage({viewport:{width,height:width===1280?720:width===320?640:844},
      isMobile:mobile,hasTouch:mobile,reducedMotion:'reduce'});
    const errors:string[]=[];
    page.on('pageerror',err=>errors.push(err.message));
    try {
      await page.goto(server.url);
      await page.waitForSelector('#world[data-scene=kitchen]');
      page.setDefaultTimeout(7500);
      const click=async (...items:string[])=>{
        for(const selector of items) await (mobile?page.tap(selector):page.click(selector));
      };
      const take=async (name:string)=>{
        await page.evaluate(async()=>{
          await document.fonts.ready;
          await Promise.all(Array.from(document.images).filter(img=>img.offsetHeight>0).map(img=>img.decode()));
          await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
        });
        const overflow=await page.evaluate(()=>Array.from(document.querySelectorAll(
          'header,.story>.line,#guestSheet,.guestBody,.guestField,.guestFooter,.partyRow,.bondHero,.bondAdjust,.bondRow,.bondActions,#initiative,#kitSheet'))
          .filter(el=>el.scrollWidth>el.clientWidth+1).map(el=>el.className||el.id));
        assert.deepEqual(overflow,[],width+' '+name+' 出现横向滚动');
        await page.screenshot({path:join(target,name+'-'+width+'.jpg'),quality:93});
      };
      await click('#guests','#guestExample','#guestConfirm','#guestTravel','[data-member=night] .partyWait');
      await page.waitForSelector('[data-member=night][data-following=false]');
      await page.waitForSelector('.partyFace img');
      await take('party');
      await click('#partyBonds');
      await page.waitForSelector('#bondIndex');
      await take('list');
      await click('[data-bond="pine-1"]');
      await page.fill('#bondName','凯伊');
      await page.fill('#bondTitle','老搭档');
      await take('start');
      await click('#bondStart','#bondRecord');
      await page.fill('#bondWords','桥上起了风，凯伊把围巾借给了我。');
      await page.fill('#bondChange','39');
      await click('#bondCommit','#bondRecord');
      await page.fill('#bondWords','我把围巾洗好还给他。趁汤还热，我们坐在窗边聊了一会儿。');
      await page.fill('#bondChange','1');
      await take('moment');
      await click('#bondCommit');
      await page.waitForSelector('#bondProfile[data-score="40"]');
      await take('route');
      await click('#bondRecord');
      await page.fill('#bondWords','山路封了三天，他每天都来桥头等我。');
      await page.fill('#bondChange','40');
      await click('#bondCommit');
      await page.waitForSelector('#bondRest');
      await take('memory');
      await click('#bondBack','[data-bond="pine-2"]');
      await page.fill('#bondName','凯伊');
      await click('#bondStart','#bondBack');
      await take('two');
      await click('#close','[data-go=bridge]');
      await page.waitForSelector('#world[data-scene=bridge][data-escort=token][aria-label*="伊沃"]');
      await take('bridge');
      await click('#party','[data-member=night] .partyObserve');
      await page.waitForSelector('#personalSight');
      await take('sight');
      await click('#close','[data-go=street]');
      await page.waitForSelector('#world[data-scene=street]');
      await click('#party','.partyWait');
      await take('warning');
      await click('#waitCancel','#close','#feed','#challenge','#engage','[data-move=guard]');
      await page.waitForSelector('#execute');
      await take('support');
      await click('#execute');
      await page.waitForSelector('#prose:text("伊沃")');
      assert.deepEqual(errors,[]);
      console.log(width+' 宽同行与结缘实机图通过。');
    } finally { await page.close(); await server.close(); }
  }
  console.log(browser.version(),target);
} finally {await browser.close();}
