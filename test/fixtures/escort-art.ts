// 只测来客的客户端读图、拾取与换图。导入校验和实际走图另由 guests、party 覆盖。
import assert from 'node:assert/strict';
import { readFileSync,writeFileSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { startGame } from '../../src/server.ts';

const browser=await chromium.launch({channel:process.env.SOUL_BROWSER||'chrome'});
const host=await startGame({file:':memory:',port:0,seed:'escort-art'});
try {
  const page=await browser.newPage({viewport:{width:960,height:540},reducedMotion:'reduce'});
  const errors:string[]=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.route(new URL('/',host.url).href,route=>route.fulfill({
    contentType:'text/html',body:'<!DOCTYPE html><link rel="icon" href="data:,">',
  }),{times:1});
  await page.goto(host.url);
  const result=await page.evaluate(async original=>{
    const load=(name:string)=>import('/'+name+'.js');
    const T=await load('three.module');
    const {guestPictures,escortFor}=await load('escort');
    const {figure,releaseFigures}=await load('figures');
    const {release}=await load('materials');
    const {inkAt,drawing}=await load('atlas');
    const renderer=new T.WebGLRenderer({alpha:true});
    renderer.setSize(960,540);
    const root=new T.Scene(),camera=new T.OrthographicCamera(-3.2,3.2,1.8,-1.8,.05,50);
    const ray=new T.Raycaster();
    const keyOf=async (body:string)=>Array.from(new Uint8Array(
      await crypto.subtle.digest('SHA-256',new TextEncoder().encode(body))
    ),n=>n.toString(16).padStart(2,'0')).join('');
    let requests=0,body=original;
    const pictures=guestPictures(async ()=>{requests++;return {image:body};});
    const person={id:'guide',name:'伊沃',images:{token:await keyOf(body)}};
    const guests=Array.from({length:4},(_,i)=>i===0?person:{...person,id:'guide-'+i});
    pictures.keep(guests);
    // 同时绘制在场名单、同行名单和地图。都使用同一张伊沃原稿。
    const waiting=Promise.all(guests.map(g=>pictures.choose(g,()=>true)));
    let actor=escortFor(undefined,person,pictures,()=>true);
    const all=await waiting;
    await actor.pending;
    const frame=actor.frame;
    if (all.some(a=>a.kind!=='token' || a.tile!==all[0].tile) || actor.kind!=='token' || requests!==1)
      throw Error('重复取图或同稿未共用');
    if (Math.max(frame.w,frame.h)>640 || escortFor(actor,person,pictures,()=>true)!==actor)
      throw Error('同一位援护者没有复用缩略图');
    const sample={people:guests.length,requests,width:frame.w,height:frame.h};
    // 不对称留白、非居中空洞和一格低于拾取阈值的残影。转过四面都要按原稿命中。
    const canvas=document.createElement('canvas');
    const pen=canvas.getContext('2d')!;
    const shape=(n:number,w:number,h:number)=>{
      canvas.width=w;canvas.height=h;
      pen.fillStyle='rgba(255,255,255,.05)';pen.fillRect(0,0,1,1);
      pen.fillStyle='rgb('+n+',109,220)';
      pen.fillRect(w/8,h/4,w/2,h/2);
      pen.clearRect(w/4,h*3/8,w/8,h/4);
      return canvas.toDataURL().split(',')[1]!;
    };
    const count=48;
    let turns=0,peakTextures=0;
    for (let i=0;i<count;i++) {
      const large=i%8===0;
      const wide=i%3===0;
      const size=large?2048:128;
      const w=wide?size*2:size,h=wide?size:size*2;
      body=shape(i,w,h);
      person.images.token=await keyOf(body);
      pictures.keep([person]);
      actor=escortFor(actor,person,pictures,()=>true);
      await actor.pending;
      const cel=actor.frame;
      if (actor.kind!=='token' || !drawing(cel) || Math.max(cel.w,cel.h)>640 ||
        Math.abs(cel.w-Math.min(1,640/Math.max(w,h))*w/2)>2 ||
        Math.abs(cel.h-Math.min(1,640/Math.max(w,h))*h/2)>2)
        throw Error('透明边界或缩放错误 '+[w,h,cel.w,cel.h]);
      release(root);
      releaseFigures([cel.sheet]);
      const ally=figure(root,'guest','伊沃',{still:cel,lift:0});
      const {sprite,orient}=ally.userData;
      if (sprite.scale.x>1.54001 || sprite.scale.y>1.58001 || sprite.center.y!==0)
        throw Error('超出援护位或脚底偏移');
      for (let k=0;k<4;k++) {
        const angle=Math.PI*k/2;
        camera.position.set(Math.sin(angle)*8,0,Math.cos(angle)*8);
        camera.lookAt(0,0,0);
        orient(angle);
        renderer.render(root,camera);
        const {textures}=renderer.info.memory;
        peakTextures=Math.max(peakTextures,textures);
        if (textures!==1 || sprite.userData.flip) throw Error('旧纹理未释放或翻转了原稿');
        // 与渲染器独立算出画面位置。空洞在左侧，右侧同高处有墨。
        for (const [u,v,expected] of [[.375,.5,false],[.625,.5,true],[.375,.15,true]] as const) {
          const ndc={x:(u-.5)*sprite.scale.x/3.2,y:(1-v)*sprite.scale.y/1.8};
          ray.setFromCamera(ndc,camera);
          const hit=ray.intersectObject(sprite).length!==0;
          if (hit!==expected || inkAt(cel,u,v,false)!==expected)
            throw Error('射线与简图蒙版不符 '+[i,k,u,v]);
        }
        turns++;
      }
    }
    pictures.keep([]);
    release(root);
    releaseFigures();
    const afterRelease=renderer.info.memory.textures;
    renderer.dispose();
    if (afterRelease!==0 || requests!==sample.requests+count) throw Error('换图读取或纹理计数不符');
    return {sample,changes:count,large:count/8,turns,pointPairs:turns*3,requests,peakTextures,afterRelease};
  },readFileSync('examples/伊沃-棋子.png').toString('base64'));
  assert.deepEqual(errors,[]);
  const report=JSON.stringify({node:process.version,chrome:browser.version(),...result},null,2);
  if(process.argv[2]) writeFileSync(process.argv[2],report+'\n');
  console.log(report);
} finally {
  await browser.close();
  await host.close();
}
