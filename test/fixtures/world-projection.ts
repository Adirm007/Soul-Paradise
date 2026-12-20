import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { library } from '../../src/world/library.ts';
import { startWorld } from '../../src/world/server.ts';
import { create,observe,resolve } from '../../src/world/simulation.ts';
import { firstSpace,navigation,position,spatial,type Point,type Link } from '../../src/world/space.ts';
import { axis,buildPassage,machinery,lift,certified,fitsLinks,type Assembly } from '../../src/world/passage.ts';
import { touchSurfaces } from '../../web/world/scene-catalog.js';

// 在实际简图上检查整个楼面和踏面。点选、重开与回程另由 world.test.ts 实走。
type View=Pick<ReturnType<typeof spatial>,'foot'|'deck'|'links'|'parts'>;
const views:{seed:string;space:View}[]=[];
const ways=new Set<string>(),sides=new Set<string>();
const prefix=process.argv[2]??'走过街檐';
const count=Number(process.argv[3]??100);
assert.ok(Number.isSafeInteger(count) && count>=100,'投影批次至少取一百个新种子');
type Receipt=NonNullable<ReturnType<typeof resolve>['turn']>;
type SideView=Pick<ReturnType<typeof observe>,'frame'|'space'|'here'>;
const crossings:{seed:string;from:SideView;to:SideView;turn:Receipt}[]=[];
function checkMounts(link:Link) {
  const art=machinery(link);
  if(!art) return;
  assert.ok(certified(link));
  const close=(a:number,b:number)=>assert.ok(Math.abs(a-b)<1e-4,a+' ≠ '+b);
  for (const mount of art.mounts) {
    const surfaces:Assembly['surfaces']=art.surfaces.filter(s=>s.section===mount.section);
    const {x,y,z,forward:f}=mount;
    const at=(u:number,v:number)=>({x:x+u*f.x-v*f.z,z:z+u*f.z+v*f.x});
    if(mount.piece==='run') {
      assert.equal(surfaces.length,9);
      for (const [i,p] of surfaces.entries()) {
        const a=at(.28*(i+.5),0);
        if(link.broad) {
          assert.ok(Math.abs(a.x-p.x)<=p.width/2 && Math.abs(a.z-p.z)<=p.depth/2);
          assert.ok(art.steps.some(t=>t.p.y===p.y && Math.hypot(t.p.x-a.x,t.p.z-a.z)<.0001));
        } else {
          close(a.x,p.x);close(a.z,p.z);
          assert.ok(art.steps.some(t=>position(t.p)===position(p)));
        }
        close((p.y-y)*lift,(i+1)*.18);
      }
    } else if(mount.piece==='ladder') {
      assert.equal(surfaces.length,12);
      const a=at(-.2,0);
      for (const [i,p] of surfaces.entries()) {
        close(a.x,p.x);close(a.z,p.z);close((p.y-y)*lift,(i+1)*.30);
        assert.ok(art.steps.some(t=>t.section==='climb' && position(t.p)===position(p)));
      }
      assert.equal(art.rails.filter(r=>r.part==='anchor' && r.a.y===r.b.y).length,8);
    } else if(mount.piece==='turn') {
      const t=surfaces[0]!,a=at(.60,0);
      if(link.broad) {
        assert.ok(Math.abs(a.x-t.x)<=t.width/2 && Math.abs(a.z-t.z)<=t.depth/2);
        assert.ok(art.steps.some(s=>s.section==='turn' && s.p.y===t.y && Math.hypot(s.p.x-a.x,s.p.z-a.z)<.0001));
      } else {
        close(a.x,t.x);close(a.z,t.z);
        assert.ok(art.steps.some(s=>s.section==='turn' && position(s.p)===position(t)));
      }
      close(y,t.y);
      assert.ok(!fitsLinks([link],[{...a,y:y-4,kind:'beam',width:.2,depth:.2,height:.1}]));
      // 回转内弯与后侧端柱各占独立高度，不能只量平台中心。
      // at 的第二轴是踏步前向的左法线，外侧加宽向负半轴延伸。两根端柱均不可穿过。
      for(const v of [1.25,link.broad?-3.75:-1.25])
        assert.ok(!fitsLinks([link],[{...at(1.15,v),y:y+1.10/lift,kind:'eave',width:.03,depth:.03,height:.02}]));
    } else {
      const t=surfaces[0]!,a=at(.1655,0);
      close(a.x,t.x);close(a.z,t.z);close(y,t.y);
      assert.equal(surfaces.filter(s=>s.part==='beam').length,2);
      const first=art.steps.find(s=>s.section==='exit')!;
      close(first.p.x,at(-.036,0).x);close(first.p.z,at(-.036,0).z);
      assert.ok(!fitsLinks([link],[{...at(-.514,.488),y:y-.257/lift,kind:'beam',width:.02,depth:.02,height:.01}]));
      assert.ok(!fitsLinks([link],[{...at(-.70,0),y:y+.5/lift,kind:'lantern',width:.02,depth:.02,height:.08}]));
      assert.ok(fitsLinks([link],[{...at(-.70,0),y:y+1.91/lift,kind:'lantern',width:.02,depth:.02,height:.08}]));
      assert.equal(art.surfaces.some(s=>s.part==='hatch'),!!link.closed);
    }
  }
}
// 另铺一对空楼面，完整覆盖三种通路和反走。生成地名、入口朝向或随机抽到的梯型都不影响此组。
for (const side of ['north','east','south','west'] as const) for (const access of ['stairs','straight','ladder'] as const) {
  const seed=side+'/'+access;
  const site=firstSpace(seed,'下层','stone');
  site.decks.push({...site.decks[0]!,id:'above',name:'上层',y:10});
  const [dx,dz]=axis[side];
  const base={x:dx*4,z:dz*3,y:0};
  const path=buildPassage(base,side,access).steps.map(s=>s.p);
  const up:Link={side,access,way:'up',from:'entry',to:'above',path};
  const down:Link={side,access,way:'down',from:'above',to:'entry',path:path.toReversed()};
  site.links=[up];
  checkMounts(up);checkMounts(down);
  if(access!=='ladder') {
    const broad={...up,broad:true as const};
    checkMounts(broad);checkMounts({...down,broad:true});
    const foot=path.find(p=>p.y===7.5)!;
    const view=spatial({...site,foot,links:[broad]},true);
    views.push({seed:seed+'/wide',space:{foot:view.foot,deck:view.deck,links:view.links,parts:view.parts}});
    const dark=spatial({...site,foot,links:[broad]},false);
    const current=touchSurfaces(dark).find((p:Point)=>position(p)===position(foot));
    assert.equal(current.part,'tread');
    assert.ok(Math.max(current.width,current.depth)<=.78);
  }
  assert.deepEqual(machinery(up)!.surfaces,machinery(down)!.surfaces);
  assert.deepEqual(machinery(up)!.mounts,machinery(down)!.mounts);
  const foot=path[Math.floor(path.length/2)]!;
  site.foot=foot;
  assert.ok(navigation(site)?.has(position(foot)));
  const dark=spatial(site,false);
  const pads=touchSurfaces(dark);
  assert.deepEqual(pads.map((p:Point)=>position(p)),dark.tiles.map(position));
  assert.ok(!pads.some((p:Point)=>position(p)===position(path.at(-1)!)));
  for(const landing of [base,foot,path.at(-1)!]) {
    const {foot,deck,links,parts}=spatial({...site,foot:landing},true);
    views.push({seed,space:{foot,deck,links,parts}});
  }
  if (access==='ladder') {
    const closed={...up,closed:true as const};
    checkMounts(closed);
    assert.ok(!navigation({...site,foot:base,links:[closed]})?.has(position(foot)));
    const {deck,links,parts}=spatial({...site,foot:base,links:[closed]},true);
    views.push({seed:seed+'/closed',space:{foot:{...base,key:position(base)},deck,links,parts}});
  }
  const barrier={...foot,y:foot.y+4,kind:'slab' as const,width:.3,depth:.3,height:.2};
  assert.equal(navigation({...site,barriers:[barrier]}),undefined);
}
for(let i=0;i<count;i++) {
  const seed=prefix+'／'+i;
  const state=create(seed,library),{map}=state,site=map.sites[map.start]!.space;
  function add(landing:Point) {
    const {foot,deck,links,parts}=spatial({...site,foot:landing},true);
    views.push({seed,space:{foot,deck,links,parts}});
  }
  add(site.foot);
  for(const link of site.links) {
    checkMounts(link);
    ways.add(link.way);
    if(link.way==='up'||link.way==='down') sides.add(link.side);
    add(link.path.at(-1)!);
    add(link.path[Math.floor(link.path.length/2)]!);
  }
  // 只取正式算法已通过通行判定的双向街缝，切换区段时世界脚点要恰好相邻。
  const read=():SideView=>{
    const {frame,here,space}=observe(state,library);
    return {frame,here,space};
  };
  const first=read();
  const street=first.frame.edges.find(e=>e.kind==='street' && e.open && !e.locked && e.across);
  assert.ok(street,seed);
  for(const direction of [0,1]) {
    const from=direction?read():first;
    const edge=from.frame.edges.find(e=>e.id===street.id);
    assert.ok(edge?.across,seed);
    const {turn}=resolve(state,edge.action,library);
    assert.ok(turn?.scenePath?.length,seed);
    const to=read();
    assert.equal(from.frame.layout,to.frame.layout);
    assert.notEqual(from.frame.section,to.frame.section);
    assert.equal(position(turn.scenePath.at(-1)!),position(to.frame.foot));
    const previous=[from.frame.foot,...turn.scenePath];
    for(let j=1;j<previous.length;j++) {
      const a=previous[j-1]!,b=previous[j]!;
      assert.ok(Math.hypot(a.x-b.x,a.z-b.z)<=1.0001,seed+' 世界铺面断开');
    }
    crossings.push({seed,from,to,turn});
  }
}
assert.equal(ways.size,6);
assert.equal(sides.size,4);

const host=await startWorld({file:':memory:',seed:'窗边视野',port:0});
try {
  const browser=await chromium.launch({channel:process.env.SOUL_BROWSER||'chrome',args:['--disable-webgl']});
  try {
    const p=await browser.newPage({viewport:{width:320,height:844},reducedMotion:'reduce',hasTouch:true,isMobile:true});
    await p.goto(host.url);
    await p.waitForSelector('main[data-ready=yes]');
    // 直接使用舞台的路迹插值，逐段取样，不用额外动画循环模拟一次走路。
    for(let i=0;i<crossings.length;i+=12) await p.evaluate(async list=>{
      const url='/render-clock.js';
      const {routeFor,walkAt,inWorld,localTo}=await import(url);
      for(const {seed,from,to,turn} of list) {
        const before={saveId:'projection',branchId:'main',scene:from,state:{version:0}};
        const after={...before,state:{version:1},scene:to,steps:[turn]};
        const route=routeFor(before,after,0);
        if(!route?.through) throw Error(seed+' 街缝被当成独立门址');
        let switched=0,was=false;
        let previous:Point=from.frame.foot;
        const samples=40*route.segments.length;
        for(let j=0;j<samples;j++) {
          const f=walkAt(route,route.total*j/samples);
          const scene=f.destination?to:from;
          if(f.destination!==was) switched++;
          was=f.destination;
          const a=inWorld(scene,localTo(scene,f.foot));
          if(Math.hypot(a.x-f.foot.x,a.y-f.foot.y,a.z-f.foot.z)>1e-6 ||
              Math.hypot(previous.x-a.x,previous.z-a.z)>.10)
            throw Error(seed+' 相邻取样未沿世界铺面连续前进');
          previous=a;
        }
        if(switched!==1 || !was || walkAt(route,route.total)!==undefined)
          throw Error(seed+' 过街收步或区段切换异常');
      }
    },crossings.slice(i,i+12));
    const sizes=[[320,290],[320,304],[360,290],[390,304],[320,380],[390,380],[896,690]] as const;
    const result=await p.evaluate(async ({list,sizes})=>{
      const url='/flat.js';
      const {createSketch}=await import(url);
      const catalog='/scene-catalog.js';
      const {partCenter}=await import(catalog);
      const canvas=document.createElement('canvas'),sketch=createSketch(canvas);
      let frames=0,steps=0,decks=0;
      for(const {seed,space} of list) for(const [w,h] of sizes) for(let turn=0;turn<4;turn++) {
        const snapshot={scene:{space,here:{lit:true},exits:[]},state:{on:true}};
        sketch.draw(snapshot,{cells:[],player:space.foot,marks:[],direction:0},
          {w,h,near:false,turn,target:space.deck??space.foot});
        frames++;
        if(canvas.dataset.artState!=='flat' || canvas.dataset.foot!==space.foot.key)
          throw Error(seed+' 简图未保留落脚点');
        // 转向只取直角。对角两点界定完整的投影矩形，底边还要计入台阶厚度。
        function check(at:Point,dx:number,dz:number,thickness:number) {
          const a=sketch.project({x:at.x-dx,y:at.y,z:at.z-dz});
          const b=sketch.project({x:at.x+dx,y:at.y,z:at.z+dz});
          const unit=Math.abs(b.x-a.x)/(turn%2?2*dz:2*dx);
          const bottom=Math.max(a.y,b.y)+unit*thickness;
          if(!(unit>0 && Math.min(a.x,b.x)>=0 && Math.max(a.x,b.x)<=w && Math.min(a.y,b.y)>=0 && bottom<=h))
            throw new Error(JSON.stringify({seed,foot:space.foot,w,h,turn,at,a,b,bottom}));
        }
        if(space.deck) {
          check(space.deck,space.deck.halfWidth+.5,space.deck.halfDepth+.5,.34);decks++;
          for(const part of space.parts) {
            const p=sketch.project(partCenter(space.deck,part));
            const hit=sketch.pick(p.x,p.y);
            if(hit?.role!=='player' && hit?.part!==part.id)
              throw Error(JSON.stringify({seed,turn,part:part.id,hit}));
          }
        }
        for(const link of space.links) for(const step of link.path) {check(step,.5,.5,.16);steps++;}
      }
      return {frames,steps,decks};
    },{list:views,sizes});
    assert.equal(result.frames,views.length*sizes.length*4);
    assert.ok(result.decks>0 && result.steps>0);
    console.log('Chrome',browser.version(),{prefix,count,crossings:crossings.length,
      views:views.length,ways:[...ways],sides:sides.size,...result});
  } finally {await browser.close();}
} finally {await host.close();}
