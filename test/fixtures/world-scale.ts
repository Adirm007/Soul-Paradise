// 正常镜头的视宽从同档录像 inspectView 读出。未实测时只登记格数，不按设计值倒推。
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import example from '../../examples/潮尺工坊/content-pack.json' with {type:'json'};
import { routeTo } from '../../src/roads.ts';
import { extendContent } from '../../src/world/content-pack.ts';
import { doorsFit } from '../../src/world/doors.ts';
import { worldVersion } from '../../src/world/edition.ts';
import { library,type Library } from '../../src/world/library.ts';
import { bodyHeight,lift,machinery,slabDepth } from '../../src/world/passage.ts';
import { sceneOf,sceneRef } from '../../src/world/scene.ts';
import { sectionFits,sharedEdge,spaceInteractions,supportAt,validSpace } from '../../src/world/scene-space.ts';
import { openingsFor,roomHeight,streamFor,surfaceAt } from '../../src/world/scene-surfaces.ts';
import { navigation,position,sideLanes,type Point } from '../../src/world/space.ts';
import { create,here,observe,resolve,type Action,type State } from '../../src/world/simulation.ts';
import { bridgeArches,bridgePlan,edgeLots,environmentFor,roofPlan,contains,moved } from '../../web/world/scene-assets/layout.js';

const [output,prefix='新旅途',n='100',townWidth,fieldWidth]=process.argv.slice(2);
const count=Number(n),swap=extendContent(example);
assert.ok(output && Number.isSafeInteger(count) && count>=100,'输出文件、新种子前缀、数量、城街及野地实测视宽');
for(const w of [townWidth,fieldWidth]) if(w) assert.ok(Number.isFinite(Number(w)) && Number(w)>0);
function trace(s:State,kit:Library) {
  const view=()=>observe(s,kit),start=view().frame;
  const steps:Point[]=[start.foot];
  const receipts:unknown[]=[];
  function take(action:Action) {
    const tick=s.ticks,ref=sceneRef(s),result=resolve(s,action,kit);
    assert.ok(result.turn,JSON.stringify({action,tick,ref,reason:result.reason}));
    assert.deepEqual(sceneRef(s).layout,start.layout);
    const path=result.turn.scenePath;
    assert.ok(path?.length);
    steps.push(...path);
    receipts.push({action,tick,ref,delta:result.turn.ticks,steps:path.length,end:steps.length-1});
    assert.equal(position(steps.at(-1)!),position(view().frame.foot));
  }
  function measure(width:string|undefined,goal:number,main:number) {
    let distance=0,mainDistance=0;
    for(let i=1;i<steps.length;i++) {
      const a=steps[i-1]!,b=steps[i]!;
      distance+=Math.hypot(a.x-b.x,(a.y-b.y)*lift,a.z-b.z);
      if(i<main) mainDistance=distance;
    }
    const span=(axis:'x'|'z')=>{
      const vals=steps.slice(0,main).map(p=>p[axis]);
      return Math.max(...vals)-Math.min(...vals);
    };
    const x=span('x'),z=span('z'),net=Math.max(x,z),views=width?net/Number(width):null;
    return {layout:start.layout,x,z,net,views,goal,short:views===null?null:views<goal,mainDistance,distance,
      ticks:s.ticks,insideChanges:0,receipts,path:steps.map(position)};
  }
  return {view,take,measure,length:()=>steps.length};
}

function sample(seed:string,kit:Library) {
  const state=create(seed,kit),field=structuredClone(state),{map}=state;
  const city=sceneOf(map,map.start),streets=Object.values(map.routes).filter(r=>r.kind==='street');
  const loops=streets.length-city.sections.length+1;
  assert.ok(loops>=1 && streets.every(r=>sharedEdge(map,r)));
  const validate=(s:State,id:string)=>{
    const space=s.map.sites[id]!.space;
    assert.ok(validSpace(space) && sectionFits(s.map,id) && doorsFit(s.map,id),id);
    const cells=navigation(space)!;
    for(const face of spaceInteractions(space)) assert.equal(cells.get(position(face.front))?.deck,face.deck);
    return space.decks.filter(d=>d.layout.fallback).length;
  };
  const townFallback=Object.values(map.sites).filter(site=>site.settled)
    .reduce((n,site)=>n+validate(state,site.id),0);
  const town=trace(state,kit);
  const street=environmentFor(town.view());
  // 同一栋房先从邻段看、再走到门前。逐次比世界墙基和屋脊，保留近景的门号私有边界。
  const facades=new Map<string,{size:number[];views:string[];near:boolean;far:boolean}>();
  const streetSamples:{section:string;doors:number[];tallest:number;near:number;far:number;streetCells:number;
    lots:string[];roofs:{code:string;source:string;ratio:number;bands:number}[]}[]=[];
  const portals:{at:Point;clear:number;run:number;shift:number}[]=[];
  const shallow:{at:Point;width:number;depth:number;high:number}[]=[];
  function readStreet() {
    const scene=town.view(),env=environmentFor(scene);
    let near=0,far=0,tallest=0;
    const roofs:{code:string;source:string;ratio:number;bands:number}[]=[];
    for(const h of env.houses) {
      const foot=env.world(h.at),id=[position(foot),h.side].join('/');
      const size=[h.width,h.depth,h.shift,h.height,h.crest,h.floors,h.seed];
      const record=facades.get(id)??{size,views:[] as string[],near:false,far:false};
      assert.deepEqual(record.size,size,seed+' 相邻街段轮廓漂移 '+id);
      assert.ok(h.height>bodyHeight && h.crest>0 && h.depth>0 && h.width>0);
      if(h.near) {record.near=true;near++;}
      else {assert.equal(h.door,null);record.far=true;far++;}
      tallest=Math.max(tallest,(h.height+h.crest)/bodyHeight);
      const {fitted,code,ratio,bands}=roofPlan(h,scene.ground);
      if(h.shed) {
        assert.ok(!fitted && h.height+h.crest+.047<=10*lift-slabDepth,seed+' 浅进深铺檐侵入上层');
        if(h.near) shallow.push({at:foot,width:h.width,depth:h.depth,high:h.height+h.crest+.047});
      }
      roofs.push({code:h.shed?'zinc':code,source:fitted?'ticket':h.shed?'folded':h.near?'coursed':'adjacent',ratio,bands});
      record.views.push(scene.frame.section);
      facades.set(id,record);
    }
    const doors=scene.frame.components.doors.map(d=>d.clearHeight);
    assert.ok(doors.every(h=>h>bodyHeight));
    const stalls=edgeLots(scene,env),lots=stalls.map(p=>p.node??p.use);
    const displays=stalls.filter(l=>l.node).map(l=>l.node);
    assert.equal(new Set(displays).size,displays.length,seed+' 相邻工作摊重复展品');
    for(const g of env.gates) {
      const q=moved(g.origin,g.side,0,1.78);
      const shift=Math.hypot(q.x-g.at.x,q.z-g.at.z);
      assert.ok(shift+.5<g.clear/2 && g.run>=g.depth/2,seed+' 偏门净宽或进深不足');
      for(const side of [-.5,.5]) for(const out of [.5,1.78,1.78+g.run])
        assert.ok(contains(g.paving,moved(g.origin,g.side,side,out),.0001),seed+' 车道与出口脱开');
      portals.push({at:env.world(g.origin),clear:g.clear,run:g.run,shift});
    }
    streetSamples.push({section:scene.frame.section,near,far,tallest,doors,lots,roofs,
      streetCells:scene.frame.sections[0]!.surfaces.filter(p=>p.kind==='street').length});
  }
  readStreet();
  const houses=street.houses.filter((h:{near:boolean})=>h.near)
    .map((h:{width:number;depth:number;floors:number;height:number;crest:number})=>
      ({width:h.width,depth:h.depth,floors:h.floors,eave:h.height,ridge:h.height+h.crest}));
  const gates=street.gates.map((g:{height:number;clear:number;width:number})=>
    ({clear:g.clear,width:g.clear+2*g.width,height:g.height}));
  const halls=Object.values(map.sites).filter(site=>site.kind==='room').flatMap(({id,space})=>
    space.decks.filter(d=>roomHeight(space,d)>4).map(d=>({
      section:id,deck:d.id,height:roomHeight(space,d),windows:openingsFor(space,d).filter(w=>w.tracery)
        .map(w=>({side:w.side,width:w.width,height:w.height,sill:(w.y-d.y)*lift})),
    })));
  const urban=Object.values(map.sites).find(site=>site.district==='bridge')!.space;
  const citySpan=streamFor(urban)!.crossing;
  assert.equal(Math.min(citySpan.width,citySpan.depth),3);
  const streetCells=navigation(urban)!;
  const lanes=[...streetCells.values()].filter(p=>p.y===citySpan.y &&
    Math.abs(p.x-citySpan.x)<citySpan.width/2 && Math.abs(p.z-citySpan.z)<citySpan.depth/2);
  assert.equal(lanes.length,citySpan.width*citySpan.depth);
  function reach(district:string) {
    const path=routeTo(map.sites,state.at,id=>map.sites[id]!.district===district,id=>map.sites[id]!.kind==='town');
    assert.ok(path,district);
    for(const id of path) {
      town.take(town.view().exits.find(e=>e.id===id && e.kind==='street')!.action);
      readStreet();
    }
    assert.equal(here(state).district,district);
  }
  const main=new Set([state.at]);
  reach('quay');
  const end=town.length();
  for(const id of routeTo(map.sites,map.start,id=>id===state.at,id=>map.sites[id]!.kind==='town')!) main.add(id);
  reach('arcade');
  reach('gate');
  assert.equal(state.at,map.start);
  assert.ok(resolve(field,{type:'lamp'},kit).turn);
  const gate=observe(field,kit).exits.find(e=>e.kind==='boundary')!;
  const entry=resolve(field,gate.action,kit).turn;
  assert.equal(entry?.crossing?.kind,'boundary');
  const terrain=trace(field,kit),space=here(field).space,ref=sceneRef(field);
  const fieldFallback=validate(field,field.at);
  const retries=sceneOf(field.map,field.at).layout!.placementRetries?.[field.at]??0;
  const landmarks=new Map<string,Set<number>>();
  const loop=['entry','fork','creek','bank','ridge','peak','ridge','slope','fork','entry'];
  const branch=space.links.find(l=>l.to==='hut')!.from;
  const mountain=space.barriers?.filter(b=>b.kind==='cliff')??[];
  const tower=space.barriers?.find(b=>b.kind==='monument');
  assert.ok(tower && tower.height>bodyHeight*4 && mountain.length>0);
  const stairs=space.links.filter(l=>l.broad && l.access).map(l=>{
    const faces=machinery(l)!.surfaces.filter(s=>s.part==='tread');
    const first=faces[0]!;
    const width=Math.max(first.width,first.depth),pitch=Math.min(first.width,first.depth);
    const step=(first.y-l.path[0]!.y)*lift;
    assert.ok(width>=3.79 && Math.abs(step-.18)<.0001 && Math.abs(pitch-.28)<.0001);
    return {from:l.from,to:l.to,width,pitch,step,levels:(l.path.at(-1)!.y-l.path[0]!.y)*lift};
  });
  assert.ok(stairs.some(l=>l.to==='summit'));
  const crossing=space.links.find(l=>l.from==='slope' && l.to==='ridge')!;
  const bridge=space.covers!.find(c=>c.kind==='bridge')!;
  const paths=sideLanes(crossing);
  assert.equal(paths.length,2);
  const valley=space.decks.find(d=>d.id==='creek')!;
  const clearance=surfaceAt(space,valley).clearance;
  assert.ok(clearance && clearance>=bodyHeight && Math.abs(clearance-10*lift+slabDepth)<.001);
  let posts=0,arches=0;
  const views:{deck:string;tower:boolean;cliffs:number[]}[]=[];
  const exposed=new Set<number>();
  // 安全让开溪床、附屋和梯道时，峭壁可以只落在入口与坡顶。逐段核对公开的宿主，
  // 并确认走完全程能逐个看到所有已留地的岩床。不能把远处未公开的墙塞进溪谷。
  function checkOutcrop() {
    const scene=terrain.view(),env=environmentFor(scene),deck=scene.space.deck!.id;
    const hosts=new Set(scene.frame.sections[0]!.surfaces.map(p=>p.deck));
    hosts.add(deck);
    const cliffs=mountain.map((b,i)=>({b,i})).filter(({b})=>deck!=='hut' && b.deck && hosts.has(b.deck));
    assert.equal(env.ridges.length,cliffs.length,deck+' 的岩床投影');
    for(const [j,{b,i}] of cliffs.entries()) {
      const ridge=env.ridges[j],{x,y,z,width,depth,height,side}=b;
      assert.deepEqual(ridge.box,{x,y,z,width,depth,height,side});
      assert.ok(ridge.tiers.length>0 && ridge.tiers.every((t:{height:number})=>t.height>0));
      exposed.add(i);
    }
    if(['creek','ridge','slope','peak','summit'].includes(deck)) assert.deepEqual(env.tower,tower);
    else assert.ok(!env.tower);
    views.push({deck,tower:!!env.tower,cliffs:cliffs.map(c=>c.i)});
  }
  checkOutcrop();
  function walk(id:string) {
    const edge=terrain.view().space.connections.find(c=>c.toDeck===id);
    assert.ok(edge,id);
    terrain.take({type:'walk',at:ref,to:edge.to});
    const scene=terrain.view(),landmark=scene.wilderness?.landmark;
    assert.equal(scene.space.deck?.id,id);
    checkOutcrop();
    if (landmark) {
      const heights=landmarks.get(landmark.id)??new Set<number>();
      heights.add(scene.frame.foot.y);
      landmarks.set(landmark.id,heights);
    }
  }
  for(const id of loop.slice(1,6)) {
    walk(id!);
    if(id==='creek') {
      const env=environmentFor(terrain.view());
      assert.deepEqual(env.tower,tower);
      const plan=bridgePlan(env,bridge);
      const ribs=bridgeArches(env,bridge,plan);
      arches=ribs.length;
      assert.ok(arches && ribs.every((q:{drop:number})=>q.drop>0));
      posts=plan.posts.length;
      assert.equal(plan.width,3);
      for(const p of plan.posts) assert.ok(!env.layer.some((q:Point & {width:number;depth:number})=>
        q.y<bridge.y && Math.abs(q.x-p.foot.x)<q.width/2+p.size/2 && Math.abs(q.z-p.foot.z)<q.depth/2+p.size/2));
    }
  }
  const peak=terrain.length();
  walk('summit');
  assert.equal(terrain.view().frame.foot.y,20);
  walk('peak');
  for(const id of loop.slice(6)) {
    if(id==='slope') {
      const i=Math.floor(paths[0]!.length/2);
      for(const row of paths) {
        const stop=row[i]!;
        terrain.take({type:'walk',at:ref,to:position(stop)});
        assert.equal(supportAt(space)?.step,i+1);
        assert.equal(terrain.view().space.transit?.progress,i+1);
        assert.deepEqual(observe(JSON.parse(JSON.stringify(field)) as State,kit),terrain.view());
      }
    }
    walk(id!);
  }
  // 支路另走，避免把探屋和往返长度计入主路跨度。
  const index=loop.indexOf(branch);
  assert.ok(index>=0);
  for(const id of loop.slice(1,index+1)) walk(id!);
  walk('hut');walk(branch);
  for(const id of loop.slice(0,index).reverse()) walk(id!);
  assert.ok([...landmarks.values()].some(h=>h.size>=2));
  assert.equal(exposed.size,mountain.length,'未在真实路线采齐所有岩床');
  const wild=terrain.measure(fieldWidth,4,peak);
  const ratios={
    unit:'bodyHeight',gate:gates.map((g:{height:number})=>g.height/bodyHeight),
    hall:halls.map(h=>h.height/bodyHeight),tower:tower.height/bodyHeight,
    cliffs:mountain.map(m=>m.height/bodyHeight),clearance:clearance/bodyHeight,
    crossing:Math.max(bridge.width,bridge.depth)/bodyHeight,
    quay:Math.max(citySpan.width,citySpan.depth)/bodyHeight,
    tiers:stairs.map(t=>t.levels/bodyHeight),
  };
  const back=terrain.view().exits.find(e=>e.exit===gate.exit)!;
  assert.equal(resolve(field,back.action,kit).turn?.crossing?.kind,'boundary');
  assert.equal(field.at,map.start);
  assert.equal(sceneOf(field.map,ref.section).layout,undefined);
  return {seed,area:map.area.id,pack:kit.extension?.id??null,ratios,
    town:{...town.measure(townWidth,5,end),loops,branches:city.sections.filter(id=>!main.has(id)),sections:city.sections.length,
      fallback:townFallback,through:'arcade',houses,gates,halls,citySpan,bridgeTiles:lanes.length,
      streetSamples,portals,shallow,facades:Object.fromEntries(facades),
      sharedProfiles:[...facades.values()].filter(v=>v.near && v.far).length},
    wild:{...wild,branch,loop:[...loop.slice(0,6),'summit','peak',...loop.slice(6)],boundaries:2,
      stairs,tower,mountain,viewsByDeck:views,bridge,posts,arches,clearance,edgeStops:paths.length,
      fallback:fieldFallback,retries,simpleHut:!space.decks.find(d=>d.id==='hut')!.purpose,
      landmarks:[...landmarks].map(([id,heights])=>({id,heights:[...heights]}))}};
}
const rows:ReturnType<typeof sample>[]=[],failures:{seed:string;error:string}[]=[];
for(let i=0;i<count;i++) {
  const seed=prefix+'/'+i;
  try {rows.push(sample(seed,i%2?swap:library));}
  catch(e) {failures.push({seed,error:String(e)});}
}
const summary={worldVersion,prefix,count,townWidth,fieldWidth,complete:rows.length,failures,
  reference:{bodyHeight,lift,slabDepth},
  gateSites:rows.filter(r=>r.town.gates.length).length,
  gates:rows.flatMap(r=>r.town.portals).length,
  shifted:rows.flatMap(r=>r.town.portals).filter(p=>p.shift>.05).length,
  shallow:rows.flatMap(r=>r.town.shallow).length,
  sharedProfiles:rows.reduce((sum,r)=>sum+r.town.sharedProfiles,0),
  highHalls:rows.filter(r=>r.town.halls.some(h=>h.windows.length)).length,
  tallStreets:rows.filter(r=>r.town.houses.some((h:{floors:number})=>h.floors===3)).length,
  areas:[...new Set(rows.map(r=>r.area))],townShort:townWidth?rows.filter(r=>r.town.short).length:null,
  wildShort:fieldWidth?rows.filter(r=>r.wild.short).length:null,
  fallback:rows.filter(r=>r.town.fallback || r.wild.fallback).length,simpleHuts:rows.filter(r=>r.wild.simpleHut).length,
  placementPasses:[0,1,2,3].map(retries=>rows.filter(r=>r.wild.retries===retries).length),
  failureRate:failures.length/count,
  fallbackRate:rows.length?rows.filter(r=>r.wild.retries || r.town.fallback || r.wild.fallback || r.wild.simpleHut).length/rows.length:null};
writeFileSync(output,JSON.stringify({...summary,rows},null,2)+'\n',{flag:'wx'});
console.log(summary);
assert.deepEqual(failures,[]);
assert.ok(summary.sharedProfiles>0,'未采到同一墙基在近段与远段的交接');
assert.ok(summary.gateSites && summary.highHalls && summary.tallStreets,'本批有一类正式大结构始终未出现，请按保存的种子与留地排查');
