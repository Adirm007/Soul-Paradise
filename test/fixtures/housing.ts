// 玩家提出第五种办法。只通过界面迁入登记厅，在同一存档复核桌面、触屏和简图。
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { chromium, type Page } from 'playwright-core';
import { startGame } from '../../src/server.ts';

const output=process.argv[2]?resolve(process.argv[2]):mkdtempSync(join(tmpdir(),'soul-housing-'));
mkdirSync(output,{recursive:true});
const browser=await chromium.launch({channel:process.env.SOUL_BROWSER||'chrome'});
const server=await startGame({file:':memory:',port:0,seed:'east-vigil'});
try {
  const problems:string[]=[];
  const open=async(touch=false)=>{
    const page=await browser.newPage({viewport:touch?{width:320,height:640}:{width:1280,height:720},
      hasTouch:touch,isMobile:touch,reducedMotion:'reduce'});
    page.on('pageerror',error=>problems.push(error.message));
    page.on('console',msg=>{if (msg.type()==='error') problems.push(msg.text());});
    page.setDefaultTimeout(15000);
    await page.goto(server.url);
    return page;
  };
  const shot=async(page:Page,name:string)=>{
    await page.mouse.move(1,1);
    await page.evaluate(async()=>{
      await document.fonts.ready;
      await new Promise<void>(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve())));
    });
    assert.ok(await page.evaluate(()=>['html','header','#modal','#content','#lodgingSheet'].every(s=>{
      const el=document.querySelector(s);
      return !el || el.scrollWidth<=el.clientWidth+1;
    })),name);
    await page.screenshot({path:join(output,name+'.jpg'),type:'jpeg',quality:94});
    console.log(name,await page.innerText('h1'));
  };
  console.log(browser.version(),output);
  const page=await open();
  await page.waitForSelector('#world[data-scene=kitchen]');
  await page.fill('#words','把登记厅的空房改成宿舍。桥先不动，我去看看城里究竟空了多少房子。');
  await page.press('#words','Enter');
  await page.click('#visitHall');
  await page.click('#lodgingSheet[data-at=bridge] #visitHall');
  await page.waitForSelector('#lodgingSheet[data-at=hall] #houseAction:enabled');
  await shot(page,'housing-plan');
  const phone=await open(true);
  await phone.waitForSelector('#world[data-scene=hall]');
  await phone.fill('#words','让四名桥工住进登记厅。');
  await phone.press('#words','Enter');
  await phone.waitForSelector('#houseAction:enabled');
  assert.equal(await phone.locator('#houseAction').evaluate(el=>{
    const modal=el.closest('dialog')!;
    return el.getBoundingClientRect().bottom<=modal.getBoundingClientRect().bottom;
  }),true);
  await shot(phone,'housing-mobile');
  await phone.close();
  await page.keyboard.press('Escape');
  await page.waitForSelector('#world[data-scene=hall]');
  await shot(page,'empty-room');
  await page.fill('#words','登记厅改成宿舍，安置四位桥工。');
  await page.press('#words','Enter');
  await page.click('#houseAction');
  await page.waitForSelector('main[data-beds="4"] #world[data-scene=hall]');
  await shot(page,'lodging');
  await page.click('#turnRight');
  await page.waitForSelector('#world[data-camera="1"]');
  await shot(page,'lodging-north');
  await page.addInitScript(()=>{
    const original=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(this:HTMLCanvasElement,kind:string,...args:unknown[]) {
      return kind==='webgl2'?null:Reflect.apply(original,this,[kind,...args]);
    } as typeof original;
  });
  await page.reload();
  await page.waitForSelector('main[data-beds="4"][data-render=flat] #map[data-scene=hall]');
  await shot(page,'lodging-flat');
  assert.deepEqual(problems,[]);
} finally {
  await browser.close();
  await server.close();
}
