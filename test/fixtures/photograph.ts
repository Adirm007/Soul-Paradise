// 本地新档实走。可指定输出目录与宽度，320 同时核对没有 WebGL 的简图。
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join,resolve } from 'node:path';
import { chromium,type Page } from 'playwright-core';
import { startGame } from '../../src/server.ts';
import { snowRoad } from './snow-road.ts';


type Shoot=(page:Page,capture:(name:string)=>Promise<void>,mobile:boolean,flat:boolean)=>Promise<void>;
export async function photograph(shoot:Shoot,start:'ridge'|'kitchen'='ridge') {
  const out=process.argv[2]?resolve(process.argv[2]):mkdtempSync(join(tmpdir(),'soul-courier-'));
  mkdirSync(out,{recursive:true});
  const browser=await chromium.launch({channel:process.env.SOUL_BROWSER||'chrome'});
  console.log(browser.version(),out);
  try {
    for(const width of process.argv[3]?[Number(process.argv[3])]:[1280,390,320]) {
      const mobile=width<720, flat=width===320;
      const host=await startGame({file:':memory:',port:0,seed:'copper-post'});
      const page=await browser.newPage({viewport:{width,height:mobile?width===320?640:844:720},
        isMobile:mobile,hasTouch:mobile,reducedMotion:'reduce'});
      const errors:string[]=[];
      page.on('pageerror',e=>errors.push(e.message));
      if(flat) await page.addInitScript(()=>{
        const get=HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext=function(this:HTMLCanvasElement,kind:string,...args:unknown[]) {
          return kind==='webgl2'?null:Reflect.apply(get,this,[kind,...args]);
        };
      });
      try {
        await page.goto(host.url);
        await page.waitForSelector(flat?'main[data-render=flat] #take:enabled':'#world[data-scene=kitchen]');
        if (start==='ridge') await snowRoad(page);
        const capture=async (name:string)=>{
          await page.evaluate(async ()=>{
            await document.fonts.ready;
            await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
          });
          assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
          if (await page.locator('#tramSheet').count()) assert.ok(await page.evaluate(()=>[
            '#tramSheet','#modal','#content','#ridePreview','.linePrint',
          ].every(id=>{const el=document.querySelector(id);return !el || el.scrollWidth<=el.clientWidth+1;})));
          await page.screenshot({path:join(out,name+'-'+width+'.jpg'),quality:94});
        };
        await shoot(page,capture,mobile,flat);
        assert.deepEqual(errors,[]);
        console.log(width,'实拍完成');
      } finally { await page.close(); await host.close(); }
    }
  } finally { await browser.close(); }
}
