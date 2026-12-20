// 独立档实走。先在地窖试光球，旧街移位，再赴桥下预览神术。
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright-core';
import { startGame } from '../../src/server.ts';

const output = process.argv[2] ? resolve(process.argv[2]) : mkdtempSync(join(tmpdir(),'soul-kit-'));
mkdirSync(output,{recursive:true});
const browser = await chromium.launch({channel:process.env.SOUL_BROWSER || 'chrome'});
const server = await startGame({ file:':memory:', port:0, seed:'east-bridge' });
try {
  const desktop = {width:1280,height:720}, phone = {width:390,height:844};
  const page=await browser.newPage({viewport:desktop,reducedMotion:'reduce'});
  const errors:string[]=[];
  page.on('pageerror',error=>errors.push(error.message));
  page.on('console',msg=>{if(msg.type()==='error') errors.push(msg.text());});
  page.setDefaultTimeout(10000);
  const click=async (...selectors:string[])=>{for(const s of selectors) await page.click(s);};
  const wait=(selector:string)=>page.waitForSelector(selector);
  async function shot(name:string,size=desktop) {
    await page.setViewportSize(size);
    await page.mouse.move(0,0);
    await page.evaluate(async ()=>{
      await document.fonts.ready;
      await new Promise<void>(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done())));
    });
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await page.screenshot({path:join(output,name+'.jpg'),type:'jpeg',quality:94});
    console.log(name,await page.innerText('#day'));
  }
  console.log(browser.version(),output);
  await page.goto(server.url);
  await wait('#world[data-scene=kitchen]');
  await click('[data-go=cellar]','#outfit','[data-kit=wisp]','#equip');
  await wait('#invoke');
  await shot('kit');
  await shot('kit-mobile',phone);
  await click('#invoke','#lighting');
  await wait('#world[data-scene=cellar]');
  await shot('cellar');
  await click('[data-go=kitchen]','[data-go=bridge]','[data-go=street]','#outfit','#invoke','#challenge','#engage');
  await wait('#world[data-scene=street]');
  await click('[data-cell="4"]','#execute');
  await wait('#field[data-position="4"]');
  await click('[data-move=invoke]');
  await shot('wisp');
  await shot('wisp-mobile',phone);
  await page.setViewportSize(desktop);
  await click('[data-move=leave]','#execute','#feed','#listen','#commit');
  await wait('#world[data-scene=arch]');
  await click('#outfit','[data-kit=tide]','#equip');
  await wait('#unequip');
  await click('#close','#challenge','#engage','[data-move=pulse]','#execute');
  await wait('#tactics[data-health="7"]');
  await click('[data-move=invoke]');
  await shot('tide');
  await shot('tide-mobile',phone);
  assert.deepEqual(errors,[]);
} finally {
  await browser.close();
  await server.close();
}
