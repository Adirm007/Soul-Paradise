// 同一份试玩路径，实际点击并截取游戏画面。演绎端只在本机返回固定样文。
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdirSync, mkdtempSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join,resolve } from 'node:path';
import { chromium } from 'playwright-core';
import { startGame } from '../../src/server.ts';
import { snowRoad } from './snow-road.ts';
import { shadeRoad } from './shade-road.ts';

const out=process.argv[2]?resolve(process.argv[2]):mkdtempSync(join(tmpdir(),'soul-delivery-'));
mkdirSync(out,{recursive:true});
const mock=createServer(async(req,res)=>{
  for await(const _chunk of req) { /* 不留请求原文 */ }
  const content='诺尔把湿手在袖口上擦了擦，拇指按住铜圈。\n\n“从这头开始吧。你看，这里有一小段没刻完。”';
  res.end(JSON.stringify({choices:[{message:{content}}]}));
});
mock.listen(0,'127.0.0.1');
await once(mock,'listening');
const addr=mock.address();
assert.ok(addr && typeof addr!=='string');
const model={url:'http://127.0.0.1:'+addr.port,model:'well-fixture'};
const browser=await chromium.launch({channel:process.env.SOUL_BROWSER||'chrome'});
try {
  for (const width of [1280,390,320]) {
    const mobile=width<720;
    const server=await startGame({file:':memory:',port:0,seed:'daylight-on-copper',model});
    const page=await browser.newPage({viewport:{width,height:mobile?(width===320?640:844):720},
      reducedMotion:'reduce',isMobile:mobile,hasTouch:mobile});
    page.setDefaultTimeout(12000);
    const errors:string[]=[];
    page.on('pageerror',err=>errors.push(err.message));
    const shot=async (name:string)=>{
      if (!mobile) await page.mouse.move(1,1);
      await page.evaluate(async()=>{
        await document.fonts.ready;
        await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
      });
      const overflow=await page.evaluate(()=>Array.from(document.querySelectorAll(
        'html,header,.story>.line,.mode,#modal,#content,#mountainBook,#shadeSlip,.eventField,#command'))
        .filter(el=>el.scrollWidth>el.clientWidth+1).map(el=>el.id||el.className));
      assert.deepEqual(overflow,[],name+' '+width+' 宽横向溢出');
      await page.screenshot({path:join(out,name+'-'+width+'.jpg'),quality:94});
    };
    try {
      await page.goto(server.url);
      await page.waitForSelector('#world[data-scene=kitchen]');
      await shot('kitchen');
      await snowRoad(page);
      await shadeRoad(page,async name=>{
        if (name==='offer') await shot(name);
        if (name==='cable') {
          await page.waitForSelector('#world[data-scene=cable]');
          await shot(name);
        }
        if (name==='ready' || name==='done') await shot(name);
      });
      if (!mobile) await shot('camp');
      await page.click('#records');
      const entry=page.locator('.entry').filter({hasText:'诺尔接过灯罩'}).first();
      await entry.getByText('从行动前分支',{exact:true}).click();
      await page.waitForSelector('main[data-place=well] #mail[data-shade=carry]');
      await page.selectOption('#mode','model');
      await page.fill('#words','我把灯罩交给诺尔，问他能不能扶着铜圈，让我拓下这圈花纹。');
      await page.press('#words','Enter');
      await page.waitForSelector('#eventLine');
      await shot('handoff');
      await page.click('#shade-deliver');
      await page.waitForSelector('#prose:has-text("没刻完")');
      await page.waitForSelector('#words:enabled');
      if (mobile) await page.locator('#command').scrollIntoViewIfNeeded();
      await shot('reply');
      await page.click('#read');
      await shot('conversation');
      assert.deepEqual(errors,[]);
      console.log(width+' 宽 · '+out);
    } finally {
      await page.close();
      await server.close();
    }
  }
} finally {
  await browser.close();
  mock.close();
  mock.closeAllConnections();
}
