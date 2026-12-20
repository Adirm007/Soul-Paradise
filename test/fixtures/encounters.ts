// 从新档走到旧街与桥下。所有图片都是实际浏览器画面。
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright-core';
import { startGame } from '../../src/server.ts';

const folder = process.argv[2] ? resolve(process.argv[2]) : mkdtempSync(join(tmpdir(),'east-bridge-'));
mkdirSync(folder,{recursive:true});
const browser = await chromium.launch({ channel:process.env.SOUL_BROWSER || 'chrome' });
const server = await startGame({ file:':memory:', port:0, seed:'east-bridge' });
try {
  const desktop={width:1280,height:720}, phone={width:390,height:844};
  const page=await browser.newPage({viewport:desktop,reducedMotion:'reduce'});
  const errors:string[]=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  const click=async (...selectors:string[])=>{for(const selector of selectors) await page.click(selector);};
  const wait=(selector:string)=>page.waitForSelector(selector);
  const shot=async (name:string,render='three')=>{
    await page.mouse.move(0,0);
    await page.evaluate(()=>document.fonts.ready.then(()=>true));
    await wait('main[data-render='+render+']');
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await page.screenshot({path:join(folder,name+'.jpg'),type:'jpeg',quality:94});
    console.log(name,await page.innerText('#day'),await page.getAttribute('#world','data-calls'),'次绘制');
  };
  console.log(browser.version(),folder);
  page.setDefaultTimeout(10000);
  await page.goto(server.url);
  await wait('#world[data-scene=kitchen]');
  await click('[data-go=bridge]','[data-go=street]','#feed');
  await wait('#challenge');
  await shot('tracks');
  await click('#challenge','#engage');
  await wait('#field[data-position="3"]');
  await click('[data-cell="6"]');
  await shot('deer');
  await page.setViewportSize(phone);
  await shot('deer-mobile');
  await click('#execute');
  await wait('#field[data-position="6"]');
  await click('[data-move=chime]','#execute');
  await wait('[data-move=call]:not(.unready)');
  await click('[data-move=call]','#execute');
  await wait('main[data-fight=peace]');
  await page.setViewportSize(desktop);
  await click('[data-go=arch]','#challenge','#engage');
  await wait('#field[data-position="3"]');
  await click('[data-move=pulse]');
  await shot('ninth');
  await page.setViewportSize(phone);
  await shot('ninth-mobile');
  await page.addInitScript(()=>{
    const original=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(this:HTMLCanvasElement,kind:string,...args:unknown[]) {
      return kind==='webgl2'?null:Reflect.apply(original,this,[kind,...args]);
    } as typeof original;
  });
  await page.reload();
  await wait('main[data-render=flat] #field[data-position="3"]');
  await click('[data-cell="0"]');
  await shot('ninth-flat','flat');
  assert.deepEqual(errors,[]);
} finally {
  await browser.close();
  await server.close();
}
