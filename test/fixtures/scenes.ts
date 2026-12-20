// 在内存档复现 D2，各次截屏只读取游戏已渲染的画面。默认输出到临时目录。
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright-core';
import { startGame } from '../../src/server.ts';

const folder=process.argv[2] ? resolve(process.argv[2]) : mkdtempSync(join(tmpdir(),'soul-scenes-'));
mkdirSync(folder,{recursive:true});
const seed='cellar-109';
const browser=await chromium.launch({channel:process.env.SOUL_BROWSER || 'chrome'});
const server=await startGame({file:':memory:',port:0,seed});
try {
  const viewport={width:1440,height:900};
  const page=await browser.newPage({viewport,reducedMotion:'reduce'});
  page.setDefaultTimeout(12000);
  const errors:string[]=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  const click=(selector:string)=>page.click(selector);
  const wait=(selector:string)=>page.waitForSelector(selector);
  const saved=()=>wait('#placement[data-saved=true]');
  const go=async (id:string)=>{
    await click('[data-go='+id+']');
    await wait('#world[data-scene='+id+']');
  };
  const shot=async (name:string,stageOnly=false)=>{
    await page.mouse.move(0,0);
    await page.evaluate(()=>document.fonts.ready.then(()=>true));
    assert.equal(await page.getAttribute('main','data-render'),'three');
    const target=stageOnly?page.locator('.stage'):page;
    await target.screenshot({path:join(folder,name+'.jpg'),type:'jpeg',quality:94});
    console.log(name,await page.innerText('#day'),await page.getAttribute('#world','data-calls'),'次绘制');
  };
  const place=async ()=>{
    if (await page.isEnabled('#placeItem')) await click('#placeItem');
    await saved();
  };
  const diagonal=async ()=>{
    await page.fill('#degrees','37');
    await page.press('#degrees','Enter');
    await wait('#placement[data-facing=diagonal]');
    await place();
    assert.equal(await page.inputValue('#degrees'),'37');
  };
  // 同步点击开销，排除等待下一帧和读文件。先热身两次，另取十二次的中位数。
  const measure=async (control:string)=>{
    const ms=await page.evaluate(async control=>{
      const samples:number[]=[];
      for(let i=0;i<14;i++){
        await new Promise(requestAnimationFrame);
        const start=performance.now();
        const selector=control==='wall' ? (i%2?'[data-wall=north]':'[data-wall=south]') : control;
        document.querySelector<HTMLButtonElement>(selector)!.click();
        await Promise.resolve();
        if (i>=2) samples.push(performance.now()-start);
      }
      samples.sort((a,b)=>a-b);
      return (samples[5]!+samples[6]!)/2;
    },control);
    console.log(control,'同步点击中位数',ms.toFixed(2),'ms');
  };
  const snapshot=async ()=>{
    const res=await page.request.post(server.url+'/api',{data:{op:'open',saveId:'solo',branchId:'main'}});
    const {scene,state}=await res.json();
    return {scene,state};
  };
  console.log('Chrome/Chromium',browser.version(),'种子',seed,folder);
  await page.goto(server.url);
  await wait('#world[data-scene=kitchen]');
  await shot('kitchen');
  await go('cellar');
  await click('#feed');
  await wait('[data-lit=true] #arrange');
  await shot('cellar');
  await click('#arrange');
  await wait('#lid:enabled');
  await click('#lid');
  await wait('#lid[data-open=true]:enabled');
  await measure('wall');
  await measure('#lighting');
  await click('#zoom');
  for(const wall of ['north','east','west','south']) {
    await click('[data-wall='+wall+']');
    await place();
    await shot('chest-'+wall,true);
  }
  const before=await snapshot();
  await click('#turnRight');
  await click('#turnRight');
  await shot('chest-reverse',true);
  assert.deepEqual(await snapshot(),before);
  await click('#turnLeft');
  await click('#turnLeft');
  await diagonal();
  await shot('diagonal');
  await page.setViewportSize({width:390,height:844});
  await shot('portrait');
  await page.setViewportSize(viewport);
  await click('#finishDecor');
  await go('kitchen');
  await go('bridge');
  await measure('#boundary');
  await click('#lighting');
  await click('#boundary');
  await shot('bridge');
  await click('#moveBowl');
  await wait('[data-bowl=pack]');
  await go('street');
  await shot('street');
  await click('#lighting');
  await click('#boundary');
  await go('arch');
  await shot('arch');
  await go('street');
  await go('room');
  await click('#moveBowl');
  await wait('[data-bowl=table]');
  await shot('room');
  await click('#arrange');
  await page.selectOption('#furniture','counter');
  await saved();
  await diagonal();
  await click('#zoom');
  await shot('table',true);
  await click('#finishDecor');
  await go('street');
  await go('camp');
  await shot('camp');
  assert.deepEqual(errors,[]);
} finally {
  await browser.close();
  await server.close();
}
