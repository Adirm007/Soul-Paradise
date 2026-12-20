// 单独测普通单位的成本。真实路线的帧间隔另列，避免把提交耗时误当整帧。
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { startGame } from '../../src/server.ts';
import { snowRoad } from './snow-road.ts';
import { shadeRoad } from './shade-road.ts';

const browser=await chromium.launch({channel:process.env.SOUL_BROWSER||'chrome'});
const host=await startGame({file:':memory:',port:0,seed:'cast'});
const page=await browser.newPage({viewport:{width:1280,height:720},reducedMotion:'reduce'});
const errors:string[]=[];
page.on('pageerror',error=>errors.push(error.message));
try {
  // 在同源的空页首次解码，避免食堂预载的旅人图集缩短读数或占用同一套材质。
  await page.route(new URL('/',host.url).href,route=>route.fulfill({
    contentType:'text/html',body:'<!DOCTYPE html><link rel="icon" href="data:,">',
  }),{times:1});
  await page.goto(host.url);
  const result=await page.evaluate(async ()=>{
    const load=(name:string)=>import('/'+name+'.js');
    const T=await load('three.module');
    const {figure,releaseFigures}=await load('figures');
    const {prepareArt,atlas,equipped,drawing}=await load('atlas');
    const opened=performance.now();
    if (!await prepareArt(Object.keys(atlas))) throw Error('图集缺失');
    const decodeMs=+(performance.now()-opened).toFixed(2);
    const compositeStart=performance.now();
    for(const frame of equipped) if(!drawing(frame)) throw Error('随身灯合成失败');
    const compositeMs=+(performance.now()-compositeStart).toFixed(2);
    const originals=Object.values(atlas).flat();
    const cels=[...originals,...equipped] as {w:number,h:number}[];
    const frames=cels.length;
    const pixels=cels.reduce((sum,f)=>sum+f.w*f.h,0);
    const maskBytes=cels.reduce((sum,f)=>sum+Math.ceil(f.w*f.h/8),0);
    const {release,batch}=await load('materials');
    const renderer=new T.WebGLRenderer({antialias:true,alpha:true});
    renderer.setSize(960,540);
    const gl=renderer.getContext();
    const pixel=new Uint8Array(4);
    const root=new T.Scene();
    const camera=new T.OrthographicCamera(-10,10,5.625,-5.625,.05,75);
    camera.position.set(0,24,24);camera.lookAt(0,.75,0);
    const legs=['wash','down','up','wait','stop','ray','winch','break','player','friend',
      'flax-rope','flax-pack','pine-rope','pine-pack','cart','sentry','缺角','白蹄','灰额','斑背','银耳','褐尾','arch','deer'];
    const summary=(numbers:number[])=>{
      numbers.sort((a,b)=>a-b);
      const at=(q:number)=>Math.round(numbers[Math.ceil(q*numbers.length)-1]!*100)/100;
      return {p50:at(.5),p95:at(.95)};
    };
    const runs=[];
    let triangles=0,geometryBytes=0;
    const samples=60;
    for(const count of [1,8,24,48,96]) {
      const populate=()=>{
        const actors=[];
        for(let i=0;i<count;i++) {
          const kind=legs[i%legs.length]!;
          const leg=kind==='player' && Math.floor(i/legs.length)%2?'player-lit':kind;
          const actor=figure(root,leg,leg,{lift:leg==='ray'?1.46:.035});
          actor.position.set((i%12-5.5)*1.42,0,(Math.floor(i/12)-3.5)*1.52);
          actor.rotation.y=(i%4-.45)*Math.PI*.5;
          actor.userData.orient(0);
          actors.push(actor);
        }
        batch(root);
        return actors;
      };
      const roster=populate();
      const shape=roster[0].userData.sprite.geometry;
      triangles=shape.index.count/3;
      // 位置和 UV 是同一块交错缓冲区的两个视图，只加一次。
      const buffers=new Set<ArrayBufferLike>([shape.index.array.buffer]);
      for(const attr of Object.values(shape.attributes)) buffers.add((attr as {array:Float32Array}).array.buffer);
      geometryBytes=[...buffers].reduce((sum,buffer)=>sum+buffer.byteLength,0);
      const used=new Set<number>();
      const cpu:number[]=[],submit:number[]=[],readback:number[]=[];
      for(let frame=-10;frame<samples;frame++) {
        const t=performance.now();
        for(let i=0;i<count;i++) {
          const a=roster[i].userData;
          if ((frame+10)%12===0) a.orient(Math.floor((frame+10)/12)*Math.PI/2);
          a.pose((frame+10+3*i)%48);
          used.add(a.sprite.material.map.source.id);
        }
        const posed=performance.now();
        renderer.render(root,camera);
        const sent=performance.now();
        gl.readPixels(480,270,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
        if(frame<0) continue;
        cpu.push(posed-t); submit.push(sent-t); readback.push(performance.now()-t);
      }
      const {calls,triangles:total}=renderer.info.render;
      const {textures,geometries}=renderer.info.memory;
      if (textures!==used.size || textures>frames) throw Error('图稿复用不符 '+textures+' / '+used.size);
      release(root); releaseFigures();
      runs.push({count,calls,triangles:total,geometries,textures,poseMs:summary(cpu),submitMs:summary(submit),
        readbackMs:summary(readback),afterRelease:renderer.info.memory.textures});
      for(let i=0;i<5;i++) {
        populate(); renderer.render(root,camera); release(root); releaseFigures();
        if(renderer.info.memory.textures!==0 || renderer.info.memory.geometries!==1) throw Error('场景资源未回收');
      }
    }
    const antialias=!!gl.getContextAttributes()?.antialias;
    renderer.dispose();
    return {width:960,height:540,antialias,samples,warmup:10,cycles:5,
      art:{sheets:Object.keys(atlas).length,originals:originals.length,composites:equipped.length,
        frames,pixels,maskBytes,decodeMs,compositeMs},triangles,geometryBytes,runs};
  });
  assert.equal(result.geometryBytes,4*5*4+6*2);
  for(const run of result.runs) {
    assert.equal(run.calls,run.count);
    assert.equal(run.triangles,run.count*result.triangles);
    assert.equal(run.geometries,1);
    assert.equal(result.triangles,2);
    assert.ok(run.textures>0 && run.textures<=result.art.frames);
    if (run.count>=48) assert.equal(run.textures,result.art.frames,'应覆盖整套图集');
    assert.equal(run.afterRelease,0);
  }
  const street: Array<Record<string,string|number|boolean>>=[];
  await page.goto(host.url);
  await page.waitForSelector('#world[data-scene=kitchen]');
  await snowRoad(page);
  const sample=async (stage:string)=>{
    await page.waitForSelector('#world[data-scene=cable]');
    for(const subject of stage==='first'?['全景','诺尔']:['全景','诺尔','芬恩','听铃鳐']) {
      if(subject==='诺尔') await page.click('#zoom');
      else if(subject!=='全景') await page.click('#lookAt');
      if(subject!=='全景') await page.waitForSelector('#world[data-portrait="'+subject+'"]');
      await page.emulateMedia({reducedMotion:'no-preference'});
      const frames=await page.evaluate(async ()=>{
        const canvas=document.querySelector<HTMLCanvasElement>('#world')!;
        // 一次真实场景绘制会清理若干目标。按同一个动画帧的时间合并，在测试页退出前复原。
        const times:number[]=[];
        const gl=canvas.getContext('webgl2')!;
        const clear=gl.clear;
        gl.clear=function(mask:number) {
          const t=Number(document.timeline.currentTime);
          if (times.at(-1)!==t) times.push(t);
          clear.call(this,mask);
        };
        const start=performance.now();
        try {
          while(times.length<72 && performance.now()-start<20000)
            await new Promise(requestAnimationFrame);
        } finally {
          gl.clear=clear;
        }
        if(times.length<72) throw Error('没有采到 72 次真实画面更新');
        const intervals=times.slice(12).map((v,i)=>v-times[i+11]!);
        intervals.sort((a,b)=>a-b);
        const mean=intervals.reduce((sum,n)=>sum+n,0)/intervals.length;
        return {width:canvas.width,height:canvas.height,calls:Number(canvas.dataset.calls),
          samples:intervals.length,drawMeanMs:+mean.toFixed(2),drawP95Ms:+intervals[Math.ceil(.95*intervals.length)-1]!.toFixed(2)};
      });
      await page.emulateMedia({reducedMotion:'reduce'});
      const idle=await page.evaluate(async ()=>{
        const next=()=>new Promise(requestAnimationFrame);
        await next(); await next(); await next();
        const gl=document.querySelector<HTMLCanvasElement>('#world')!.getContext('webgl2')!;
        const clear=gl.clear;
        const times=new Set<number>();
        gl.clear=function(mask:number) {
          times.add(Number(document.timeline.currentTime));
          clear.call(this,mask);
        };
        const start=performance.now();
        try {
          while(performance.now()-start<500) await next();
          return {reducedMs:Math.round(performance.now()-start),idleDraws:times.size};
        } finally { gl.clear=clear; }
      });
      assert.equal(idle.idleDraws,0,'减弱动效后应停止持续绘制 '+stage+' '+subject);
      street.push({stage,subject,...frames,...idle});
    }
    await page.click('#zoom');
  };
  await shadeRoad(page,async name=>{ if(name==='cable') await sample('first'); });
  await page.click('[data-go=ridge]');
  await page.click('[data-go=cable]');
  await page.waitForSelector('main[data-fight=available] #tram[data-status=tied]');
  await sample('return');
  assert.deepEqual(errors,[]);
  const report=JSON.stringify({node:process.version,chrome:browser.version(),isolated:result,cable:street},null,2);
  if(process.argv[2]) writeFileSync(process.argv[2],report+'\n');
  console.log(report);
} finally {
  await browser.close();
  await host.close();
}
