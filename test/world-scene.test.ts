import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ticksPerDay } from '../src/time.ts';
import { rescueTicks } from '../src/sanity.ts';
import { validAction } from '../src/world/commands.ts';
import { WorldGame } from '../src/world/game.ts';
import { library } from '../src/world/library.ts';
import { connectSections, hasLayout, routesFrom, sceneOf, sceneRef } from '../src/world/scene.ts';
import { landingAt, localPoint, renderChunks, sectionFits, sharedEdge, spaceInteractions, spaceSurfaces, supportAt,
  validSpace, worldPoint } from '../src/world/scene-space.ts';
import { releaseScene, type SceneHooks } from '../src/world/scene-transition.ts';
import { create, here, observe, resolve, type Action, type Interval, type State } from '../src/world/simulation.ts';
import { assemble, atDeck, firstSpace, gate, navigation, position, spatial, validDeck, walk, type Point } from '../src/world/space.ts';

function act(s:State,a:Action) {
  assert.ok(validAction(a,library));
  const result=resolve(s,a,library);
  assert.ok(result.turn,JSON.stringify([a,result]));
  return result.turn;
}
const moved=(p:Point,q:Point)=>Math.abs(p.x-q.x)+Math.abs(p.y-q.y)+Math.abs(p.z-q.z);
const main={saveId:'scene',branchId:'main'};

test('沿同一街段走到共边，跨一步换区段。分块、朝向和局部坐标都不能替旅人走钟',()=>{
  for (const seed of ['过雨','潮汐台','白石路']) {
    const s=create(seed,library),before=sceneRef(s);
    const town=sceneOf(s.map,s.at);
    // 整座城平移，不改变区段内的寻路和计时。
    for (const o of Object.values(town.layout!.origins)) {o.x+=1024;o.z-=2048;}
    const initial=structuredClone(s);
    const frame=observe(s,library).frame;
    const edge=frame.edges.find(e=>e.kind==='street')!;
    assert.ok(edge && edge.across);
    assert.equal(moved(edge.seam,edge.across),1);
    assert.ok(sharedEdge(s.map,s.map.routes[edge.id]!));
    const stacked=structuredClone(s.map);
    sceneOf(stacked,s.at).layout!.origins[edge.to]=frame.origin;
    assert.equal(sectionFits(stacked,s.at),false);
    assert.deepEqual(frame.foot,worldPoint(s.map,s.at,here(s).space.foot));
    const local=localPoint(s.map,s.at,edge.seam);
    assert.deepEqual(worldPoint(s.map,s.at,local),edge.seam);
    for (const face of ['east','north','west','south'] as const) {
      const chunks=renderChunks(frame.layout,frame.foot,face);
      assert.ok(chunks.some(c=>c.preload));
      assert.equal(new Set(chunks.map(c=>c.id)).size,chunks.length);
    }
    assert.deepEqual(s,initial);
    const approach=act(s,{type:'walk',to:position(local),at:before});
    assert.equal(approach.ticks,0);
    assert.equal(approach.scenePath!.at(-1)!.key,position(edge.seam));
    const step=observe(s,library).frame.edges.find(e=>e.id===edge.id)!.step;
    assert.ok(step);
    const crossed=act(s,step);
    assert.equal(crossed.scenePath!.length,1);
    assert.equal(crossed.scenePath![0]!.key,position(edge.across));
    assert.equal(crossed.crossing?.to.section,edge.to);
    assert.equal(s.at,edge.to);
    assert.equal(s.ticks,initial.ticks+edge.ticks);
    assert.equal(sceneRef(s).layout,before.layout);
    assert.equal(sceneOf(s.map,s.at).visits,town.visits);
    assert.equal(resolve(s,edge.action,library).reason,'stale_scene');
    const reverse=observe(s,library).frame.edges.find(e=>e.id===edge.id)!;
    act(s,reverse.step!);
    assert.deepEqual(sceneRef(s),before);
    assert.equal(position(here(s).space.foot),position(local));
    const direct=act(initial,edge.action);
    const points=[frame.foot,...direct.scenePath!];
    assert.ok(points.every((p,i)=>!i || moved(p,points[i-1]!)===1));
    assert.equal(direct.ticks,edge.ticks);
    assert.equal(direct.crossing?.from.scene,direct.crossing?.to.scene);
  }
});

test('楼面边界来自实际尺寸。薄墙、低梁、交互正面和上下重叠的承载面同时验算',()=>{
  const space=firstSpace('宽街','宽街','town');
  const d=space.decks[0]!;
  d.halfWidth=106;d.halfDepth=4;
  const edge=gate(space,'east');
  assert.equal(edge.x,106);
  assert.ok(validAction({type:'walk',to:'12345,-15.25,1048'},library));
  assert.ok(!validAction({type:'walk',to:'1e3,0,0'},library));
  assert.ok(!validAction({type:'walk',to:'0,0,1',at:{section:'only'}},library));
  assert.ok(walk(space,edge.key,true));
  assert.equal(atDeck(space)?.id,'entry');
  assert.equal(supportAt(space)?.kind,'floor');
  assert.equal(spaceSurfaces(space)[0]!.width,213);
  assert.equal(atDeck({...space,foot:{x:107,y:0,z:0}}),undefined);
  space.barriers=[{x:.5,y:0,z:0,width:.04,depth:9,height:2,kind:'wall'}];
  assert.ok(!validSpace(space));
  assert.ok(!walk(space,'-3,0,0',true));
  space.barriers=[];
  d.marks=[{x:2,y:0,z:1,role:'device',front:{x:1,y:0,z:1},name:'吊杆',art:'lift'}];
  assert.ok(validDeck(space,d));
  const front=spaceInteractions(space)[0]!.front;
  space.barriers.push({...front,y:4,width:.8,height:.15,depth:.8,kind:'beam'});
  assert.ok(!validDeck(space,d));
  space.barriers[0]!.y=7;
  assert.ok(validSpace(space));

  const shaft=firstSpace('转台','石岸','town');
  assert.ok(assemble(shaft,'转台',[{id:'bridge',from:'entry',style:'terrace',way:'up',name:'高桥'}]));
  assert.equal(supportAt(shaft,{x:0,y:0,z:0})?.deck,'entry');
  assert.equal(supportAt(shaft,{x:0,y:10,z:0})?.deck,'bridge');
  const tread=shaft.links[0]!.path.find(p=>p.y===5)!;
  assert.ok(walk(shaft,position(tread),true));
  assert.equal(atDeck(shaft),undefined);
  assert.equal(supportAt(shaft)?.step,spatial(shaft,true).transit?.progress);
  const saved=JSON.parse(JSON.stringify(shaft)) as typeof shaft;
  assert.deepEqual(supportAt(saved),supportAt(shaft));
  assert.ok(walk(saved,position(saved.links[0]!.path.at(-1)!),true));
  assert.equal(atDeck(saved)?.id,'bridge');
  shaft.barriers=[{...tread,y:tread.y+3,width:.2,height:.12,depth:.2,kind:'beam'}];
  assert.ok(!navigation(shaft));
});

test('同一室两扇门共用各自两侧的门锁。只走一扇，熄灯后不透出另一扇门址',()=>{
  const s=create('回廊两扇门',library);
  const street=here(s),door=routesFrom(s.map,s.at).find(e=>e.route.kind==='door')!;
  const room=s.map.sites[door.to.site]!;
  const second=connectSections(s.map,street,room,{id:'side-door',side:'west',back:'east'});
  for (const [site,end] of [[street,door.from],[room,door.to]] as const) {
    const main=landingAt(s.map,door.route,end)!;
    const used=new Set(routesFrom(s.map,site.id).map(e=>position(landingAt(s.map,e.route,e.from)!.foot)));
    const free=[...navigation(site.space)!.values()].find(t=>t.deck===main.deck && moved(t,main.foot)>=2 &&
      t.exits.length>1 && !used.has(t.key))!;
    (site.space.portals??={})[second.id]={deck:main.deck,foot:{x:free.x,y:free.y,z:free.z}};
  }
  const first=observe(s,library).exits.find(e=>e.exit===door.route.id)!;
  assert.equal(observe(s,library).exits.filter(e=>e.id===room.id).length,2);
  assert.equal(resolve(s,{type:'go',to:room.id,at:sceneRef(s)},library).reason,'unreachable');
  act(s,{type:'lamp'});
  act(s,first.action);
  if (s.on) act(s,{type:'lamp'});
  const dark=observe(s,library);
  assert.ok(!dark.here.lit);
  assert.deepEqual(dark.exits.filter(e=>e.id===street.id).map(e=>e.exit),[first.exit]);
  assert.ok(!JSON.stringify(dark.frame).includes(second.id));
  assert.equal(dark.frame.interactions.length,0);
  assert.equal(resolve(s,{type:'go',to:street.id,exit:second.id,at:sceneRef(s)},library).reason,'unreachable');
  const back=dark.exits.find(e=>e.exit===first.exit)!.action;
  s.map.routes[first.exit]!.locked=true;
  const locked=structuredClone(s);
  assert.equal(resolve(s,back,library).reason,'unavailable');
  assert.deepEqual(s,locked);
  s.map.routes[first.exit]!.locked=false;
  act(s,back);
  assert.equal(s.at,street.id);
  assert.equal(position(here(s).space.foot),first.gate.key);
});

test('出口后方被堵和段末断粮都不提交走位、用油、生成次数或试算账单',()=>{
  const s=create('雨后的路口',library);
  const room=observe(s,library).exits.find(e=>e.kind==='door')!;
  const route=s.map.routes[room.exit]!,end=route.a.site===room.id?route.a:route.b;
  const landing=landingAt(s.map,route,end)!;
  const space=s.map.sites[room.id]!.space;
  space.barriers=[{...landing.foot,kind:'swing',width:1,depth:1,height:2}];
  const blocked=structuredClone(s);
  assert.ok(resolve(s,room.action,library).reason);
  assert.deepEqual(s,blocked);
  delete space.barriers;
  act(s,{type:'lamp'});
  const gate=observe(s,library).exits.find(e=>e.kind==='boundary')!;
  s.map.routes[gate.exit]!.ticks=1;
  s.ticks=ticksPerDay-1;s.jug=0;
  const prior=structuredClone(s),forecast:Interval[]=[];
  assert.equal(resolve(s,gate.action,library,forecast).reason,'insufficient');
  assert.deepEqual(s,prior);
  assert.deepEqual(forecast,[]);
  assert.equal(sceneOf(s.map,gate.id).visits,0);
  assert.equal(hasLayout(s.map,gate.id),false);
});

test('预览取消、重复提交、历史分支和未插灯重入，旧动作不能操作同号区段的新现场',t=>{
  const game=new WorldGame(':memory:',{seed:'风穿过草甸'});
  t.after(()=>game.close());
  const start=game.open(main);
  const gate=start.scene.exits.find(e=>e.kind==='boundary')!;
  const request={...main,expectedVersion:0,actionId:'leave',action:gate.action};
  assert.ok(game.preview(request).turn);
  assert.deepEqual(game.open(main),start);
  const first=game.act(request);
  assert.ok(first.result.ok);
  assert.deepEqual(game.act(request),first);
  const previous=first.scene.frame,back=first.scene.exits.find(e=>e.exit===gate.exit)!.action;
  const returnRequest={...main,actionId:'return',expectedVersion:1,action:back};
  const home=game.act(returnRequest);
  assert.ok(home.result.ok);
  const away=game.act({...request,actionId:'revisit',expectedVersion:2});
  assert.ok(away.result.ok);
  assert.equal(away.scene.frame.scene,previous.scene);
  assert.notEqual(away.scene.frame.layout,previous.layout);
  assert.equal(away.scene.frame.visit,previous.visit+1);
  const stale=game.act({...returnRequest,actionId:'old',expectedVersion:3});
  assert.deepEqual(stale.result,{ok:false,version:3,reason:'stale_scene'});
  assert.deepEqual(game.branch(main,1,'midway').scene.frame,previous);
  assert.deepEqual(game.open(main).scene.frame,away.scene.frame);
});

test('独立事实交接失败保留原布局，成功后当前分支仅保留道路和访问号',()=>{
  const s=create('灯影越过山脊',library);
  const gate=observe(s,library).exits.find(e=>e.kind==='boundary')!;
  act(s,{type:'lamp'});
  act(s,gate.action);
  const scene=sceneOf(s.map,s.at),before=structuredClone(s);
  const ops:SceneHooks={build:()=>true,restore:()=>true,release:({sites})=>{
    assert.ok(sites.some(site=>site.id===s.at && site.space.decks.length));
    return false;
  }};
  assert.ok(!releaseScene(s,library,scene,ops));
  assert.deepEqual(s,before);
  const home=observe(s,library).exits.find(e=>e.exit===gate.exit)!;
  act(s,home.action);
  const previous=sceneOf(s.map,gate.id);
  assert.ok(!previous.layout);
  assert.equal(previous.visits,scene.visits);
  assert.ok(previous.sections.every(id=>!hasLayout(s.map,id) && !s.map.sites[id]!.space.decks.length));
  assert.ok(s.map.routes[gate.exit]);
});

test('段首倒下仍保留本次探索，实际复归才释放。跨地区的 away 不得带走弃置楼面',()=>{
  const s=create('背风的湖岸',library);
  const area=s.map.area.id;
  const wild=observe(s,library).exits.find(e=>e.kind==='boundary')!;
  act(s,wild.action);
  const inField=sceneRef(s);
  s.sanity.current=0;s.pursuit=rescueTicks;
  s.map.routes[wild.exit]!.ticks=1;
  const back=observe(s,library).exits.find(e=>e.exit===wild.exit)!;
  const stopped=act(s,back.action);
  assert.equal(stopped.ticks,0);
  assert.equal(s.hp,0);
  assert.deepEqual(sceneRef(s),inField);
  const drop=s.expedition.remains.find(r=>r.site===wild.id)!;
  assert.ok(drop.amount);
  act(s,{type:'choose',id:'field/return',at:inField});
  assert.equal(s.at,s.map.start);
  assert.equal(hasLayout(s.map,wild.id),false);
  assert.ok(s.expedition.remains.some(r=>r.id===drop.id && r.amount===drop.amount));

  // 刚复归的旅人还在低理智档，选最近的有灯班次，避免长航中再次倒下。
  const next=Object.values(s.travel.services).filter(p=>p.area!==area && p.route.lit)
    .sort((a,b)=>a.route.ticks-b.route.ticks)[0]!.area;
  s.jug=s.travel.services[next]!.route.fare+library.opening.dayCost;s.fuel=ticksPerDay;s.on=true;
  act(s,{type:'choose',id:'travel/depart/'+next});
  for (let i=0;s.travel.road && i<ticksPerDay;i++) act(s,{type:'choose',id:'travel/on'});
  assert.equal(s.map.area.id,next);
  const old=s.travel.away[area]!.map;
  assert.equal(hasLayout(old,old.start),true);
  assert.ok(!sceneOf(old,wild.id).layout);
  assert.deepEqual(old.sites[wild.id]!.space.decks,[]);
  assert.ok(!Object.values(old.scenes).some(scene=>scene.layout?.id===inField.layout));
});
