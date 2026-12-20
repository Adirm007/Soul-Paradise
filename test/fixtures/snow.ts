// 从食堂走雪路。每轮新建内存档，所有时间、照明与信件均来自实际动作。
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright-core';
import { startGame } from '../../src/server.ts';

const out=process.argv[2] ? resolve(process.argv[2]) : mkdtempSync(join(tmpdir(),'soul-snow-'));
mkdirSync(out,{recursive:true});
const browser=await chromium.launch({channel:process.env.SOUL_BROWSER || 'chrome'});
const errors:string[]=[];
console.log(browser.version(),out);
async function trip(width:number,flat:boolean) {
  const server=await startGame({file:':memory:',port:0,seed:'snow-on-the-sill'});
  const mobile=width<720;
  const page=await browser.newPage({viewport:{width,height:mobile?(width===320?640:844):720},
    hasTouch:mobile,isMobile:mobile,reducedMotion:'reduce'});
  page.setDefaultTimeout(15000);
  page.on('pageerror',error=>errors.push(error.message));
  page.on('console',msg=>{if(msg.type()==='error' || msg.type()==='warning' && msg.text().includes('切换简图')) errors.push(msg.text());});
  try {
    if(flat) await page.addInitScript(()=>{
      const old=HTMLCanvasElement.prototype.getContext;
      Object.defineProperty(HTMLCanvasElement.prototype,'getContext',{value:function(id:string,...args:unknown[]){
        return id.startsWith('webgl')?null:Reflect.apply(old,this,[id,...args]);
      }});
    });
    await page.goto(server.url);
    await page.waitForSelector(flat?'#take:enabled':'#world[data-scene=kitchen]');
    const click=async (...names:string[])=>{for(const selector of names) {
      if(mobile) await page.tap(selector); else await page.click(selector);
    }};
    async function stop(id:string) {
      await click('[data-go='+id+']');
      await page.waitForSelector((flat?'#map':'#world')+'[data-scene='+id+']');
    }
    async function shot(id:string) {
      if(!mobile) await page.mouse.move(1,1);
      // Chrome 触屏模拟会把点击高亮短暂留在下一页上。
      if(mobile) await page.waitForTimeout(300);
      const name=(flat?'flat-':mobile?'touch-':'')+id;
      await page.evaluate(async()=>{
        await document.fonts.ready;
        await new Promise<void>(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve())));
      });
      assert.ok(await page.evaluate(()=>['html','#modal','#content','#mountainBook','#routeBook'].every(q=>{
        const node=document.querySelector(q);
        return !node||node.scrollWidth<=node.clientWidth+1;
      })),name+' 横向溢出');
      console.log(name,await page.innerText('#day'),await page.getAttribute('#world','data-calls'));
      await page.screenshot({path:join(out,name+'.jpg'),type:'jpeg',quality:94});
    }
    await stop('bridge'); await stop('street'); await stop('camp');
    if (!mobile) await shot('camp');
    await click('#mail');
    if(!flat) await shot('send');
    await click('#mail-send');
    await page.waitForSelector('#mail[data-status=up]');
    await click('#feed','#guide');
    if(!flat) await shot('map');
    await click('#close');
    await stop('ridge'); await shot('ridge');
    await stop('cable'); await shot('cable');
    await stop('well'); await shot('noon');
    await click('#rest');
    await page.waitForSelector('#mail[data-status=down]');
    await click('#mail'); await shot('reply');
    await click('#close','#rest');
    await page.waitForSelector('#day:has-text("13:00")');
    await shot('shade');
    await click('#feed');
    await stop('cable'); await stop('ridge'); await stop('camp');
    await click('#mail','#mail-take');
    await page.waitForSelector('#mail[data-status=carried]');
    await stop('ridge');
    await click('#feed','#mail','#mail-install');
    await page.waitForSelector('#mail[data-status=installed]');
    await click('#switchLight');
    await page.waitForSelector('#switchLight:has-text("点灯")');
    await shot('beacon');
  } finally {
    await page.close();
    await server.close();
  }
}
try {
  const mode=process.argv[3];
  if (!mode || mode==='desktop') await trip(1280,false);
  if (!mode || mode==='touch') await trip(390,false);
  if (!mode || mode==='flat') await trip(320,true);
  assert.deepEqual(errors,[]);
} finally { await browser.close(); }
