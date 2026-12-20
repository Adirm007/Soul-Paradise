// 临时新档。七响传来时存下断点，由同一笔祷告走出四种神迹。
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright-core';
import { startGame } from '../../src/server.ts';

const output=process.argv[2] ? resolve(process.argv[2]) : mkdtempSync(join(tmpdir(),'soul-faith-'));
mkdirSync(output,{recursive:true});
const browser=await chromium.launch({channel:process.env.SOUL_BROWSER || 'chrome'});
const server=await startGame({file:':memory:',port:0,seed:'east-vigil'});
try {
  const desktop={width:1280,height:720},phone={width:390,height:844},narrow={width:320,height:640};
  const page=await browser.newPage({viewport:desktop,reducedMotion:'reduce'});
  page.setDefaultTimeout(15000);
  const errors:string[]=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  const click=async(...selectors:string[])=>{for (const selector of selectors) await page.click(selector);};
  const wait=(selector:string)=>page.waitForSelector(selector);
  async function shot(name:string,size=desktop) {
    await page.setViewportSize(size);
    if (await page.isVisible('#faithCheck')) await page.locator('#faithCheck').scrollIntoViewIfNeeded();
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
  await click('#outfit','#grow','#outfit','#grow','[data-go=bridge]');
  await wait('#world[data-scene=bridge]');
  await shot('bridge');
  await click('#faith','#wish-chime','#commitFaith');
  await wait('#wish-signal');
  await click('#wish-signal');
  await page.fill('#petitionWords','留一盏灯，孩子们还没到齐。');
  await shot('bell');
  await click('#commitFaith','#faith','#wish-gate','#commitFaith');
  await wait('#faithSheet:has-text("掌心的动静")');
  await click('#close','[data-go=street]','#faith');
  await wait('#wish-ask');
  await shot('palm',phone);
  await click('#wish-ask');
  await page.fill('#petitionWords','能让门外那个人再说一遍吗？');
  await click('#commitFaith');
  await wait('#faithBody:has-text("晚了半拍")');
  await click('#wish-speak');
  await page.fill('#petitionWords','把灯罩扣紧，当心那根门闩。');
  await shot('reply',desktop);
  await shot('reply-small',narrow);
  await page.setViewportSize(desktop);
  await click('#close','[data-go=camp]','#faith','#faithTabs [data-voice=local]','#wish-knot','#commitFaith');
  await wait('#wish-veil');
  await click('#wish-veil');
  await shot('knot',phone);
  await page.setViewportSize(desktop);
  await click('#close','[data-go=street]','#faith','#wish-press','#commitFaith','[data-go=bridge]');
  await wait('#world[data-scene=bridge]');
  await wait('#sight:has-text("合拢")');
  await shot('press');
  await click('#zoom');
  await shot('closer');
  const main={saveId:'solo',branchId:'main'};
  const read=async (data:object)=>(await page.request.post(server.url+'/api',{data})).json();
  const view=await read({op:'open',...main});
  const version=view.steps.find((s:any)=>s.action.choice==='ask').result.version;
  for (const [choice,text] of [['gift','放下'],['lift','托起'],['blight','咬合']] as const) {
    await read({op:'fork',...main,atVersion:version,newBranch:choice});
    await page.reload();
    await wait('#world[data-scene=bridge]');
    await click('#records');
    await page.selectOption('select[aria-label=切换分支]',choice);
    await wait('#faith[data-mark=pending]');
    await click('#faith','#wish-'+choice,'#commitFaith','[data-go=bridge]');
    await wait('#world[data-scene=bridge]');
    await wait('#sight:has-text("'+text+'")');
    await shot(choice);
    await click('#records');
    await page.selectOption('select[aria-label=切换分支]','main');
    await wait('#sight:has-text("合拢")');
  }
  await page.addInitScript(()=>{
    const original=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(this:HTMLCanvasElement,kind:string,...args:unknown[]) {
      return kind==='webgl2'?null:Reflect.apply(original,this,[kind,...args]);
    } as typeof original;
  });
  await page.reload();
  await wait('main[data-render=flat] #sight:has-text("合拢")');
  await shot('press-flat');
  assert.deepEqual(errors,[]);
} finally {
  await browser.close();
  await server.close();
}
