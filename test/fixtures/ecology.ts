// 只用临时新档。旅人第六段抵达拱洞，换目标不会重算那一班的猎获。
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright-core';
import { startGame } from '../../src/server.ts';

const output=process.argv[2] ? resolve(process.argv[2]) : mkdtempSync(join(tmpdir(),'soul-trails-'));
mkdirSync(output,{recursive:true});
const browser=await chromium.launch({channel:process.env.SOUL_BROWSER || 'chrome'});
const server=await startGame({file:':memory:',port:0,seed:'shadows-5'});
try {
  const desktop={width:1280,height:720},phone={width:390,height:844};
  const page=await browser.newPage({viewport:desktop,reducedMotion:'reduce'});
  page.setDefaultTimeout(12000);
  const errors:string[]=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  const click=async(...selectors:string[])=>{for (const selector of selectors) await page.click(selector);};
  const wait=(selector:string)=>page.waitForSelector(selector);
  async function shot(name:string,size=desktop) {
    await page.setViewportSize(size);
    await page.mouse.move(1,1);
    await page.evaluate(async()=>{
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
  await click(...Array(5).fill('#rest'),'[data-go=bridge]','[data-go=street]','[data-go=arch]','#feed');
  await wait('#tracks');
  await wait('#world[data-scene=arch]');
  await shot('shore');
  await click('#tracks');
  await shot('trails',phone);
  await click('[data-track]:has-text("灰额叠影鹿")');
  await wait('#foe:text("灰额叠影鹿")');
  await click('#zoom');
  await shot('echo');
  await click('#challenge','#engage','[data-move=pulse]','#execute');
  await wait('#intent:text("叠影·回身")');
  await click('[data-move=guard]');
  await shot('danger');
  await shot('danger-mobile',phone);
  await page.addInitScript(()=>{
    const original=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(this:HTMLCanvasElement,kind:string,...args:unknown[]) {
      return kind==='webgl2'?null:Reflect.apply(original,this,[kind,...args]);
    } as typeof original;
  });
  await page.reload();
  await wait('main[data-render=flat] #field[data-position="3"]');
  await click('[data-move=leave]','#execute');
  await wait('main[data-fight=withdrawn]');
  await shot('shore-flat',phone);
  await click('[data-go=street]','[data-go=bridge]','#hunt');
  await shot('shift',phone);
  assert.deepEqual(errors,[]);
} finally {
  await browser.close();
  await server.close();
}
