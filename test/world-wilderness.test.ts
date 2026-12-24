import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ticksPerDay } from '../src/time.ts';
import { rescueTicks } from '../src/sanity.ts';
import { validAction } from '../src/world/commands.ts';
import { WorldGame } from './fixtures/generated.ts';
import { library, type Library } from './fixtures/generated.ts';
import { covered } from '../src/world/passage.ts';
import { hasLayout, routeFor, sceneOf, sceneRef } from '../src/world/scene.ts';
import { landingAt, sectionFits, supportAt, validSpace } from '../src/world/scene-space.ts';
import { create, here, light, observe, resolve, type Action, type Interval, type State } from '../src/world/simulation.ts';
import { atDeck, board, navigation, position, type Space } from '../src/world/space.ts';
import { pack, restore } from './fixtures/generated.ts';
import { facts } from '../src/world/story.ts';
import {restoreCreek} from './fixtures/wild-route.ts';
import { solo } from './fixtures/world-journey.ts';

function move(s:State,a:Action,kit:Library=library) {
  assert.ok(validAction(a,kit));
  const change=resolve(s,a,kit);
  assert.ok(change.turn,JSON.stringify([s.seed,a,change]));
  return change.turn;
}
function enter(seed:string,kit:Library=library) {
  const s=create(seed,kit);
  move(s,{type:'lamp'},kit);
  const exit=observe(s,kit).exits.find(e=>e.kind==='boundary')!;
  assert.ok(!hasLayout(s.map,exit.id));
  move(s,exit.action,kit);
  return s;
}
function hike(s:State,id:string,kit:Library=library) {
  const space=here(s).space;
  if (space.decks.some(d=>d.id==='approach') &&
    (atDeck(space)?.id==='entry'&&id==='fork'||atDeck(space)?.id==='fork'&&id==='entry')) hike(s,'approach',kit);
  const next=observe(s,kit).space.connections.find(c=>c.toDeck===id);
  assert.ok(next,JSON.stringify([s.seed,id,here(s).name,here(s).space.foot]));
  const step=move(s,{type:'walk',to:next.to,at:sceneRef(s)},kit);
  assert.equal(step.ticks,0);
  assert.ok(step.scenePath?.length);
  assert.equal(atDeck(here(s).space)?.id,id);
  return step;
}
function via(s:State,id:string,kit:Library=library) {
  return observe(s,kit).exits.find(e=>e.id===id)!.action;
}
const layout=(space:Space)=>structuredClone({decks:space.decks,links:space.links,covers:space.covers,portals:space.portals});

test('相同种子和来路在原档与重放中落成相同的路。替换地标并撤去屋舍模板仍保留附屋储物面',()=>{
  const seed='溪边立柱的来路',s=enter(seed),again=enter(seed);
  assert.deepEqual(sceneRef(again),sceneRef(s));
  assert.deepEqual(layout(here(again).space),layout(here(s).space));
  const kit:Library=structuredClone(library);
  for (const spec of kit.places) if (spec.kind==='wild') spec.landmark='column';
  // 仍可生成普通房间，但没有木屋侧门能用的带箱陈设。
  kit.rooms=kit.rooms.filter(r=>!r.levels.includes('side') || !r.styles.includes('timber') || !r.furniture.includes('chest'));
  const changed=enter(seed,kit);
  const hut=here(changed).space.decks.find(d=>d.id==='hut')!;
  assert.equal(hut.purpose,undefined);
  assert.ok(hut.layout.items.some(i=>i.id==='chest'));
  assert.ok(validSpace(here(changed).space));
  const m=here(changed).space.semantic!;
  for(const node of m.main.slice(1,m.main.indexOf(m.landmark)+1)) hike(changed,node,kit);
  assert.equal(observe(changed,kit).wilderness?.landmark?.name,here(changed).space.decks.find(d=>d.id===m.landmark)!.marks![0]!.name);
});

test('旧档林口、桥下、坡顶和回环有连续承载面。半途读档与对峙都不换现场',()=>{
  const kit=structuredClone(library);
  kit.density.foes=100;
  for (const seed of ['冷泉过桥','风吹旧屋','半道遇雨']) {
    const s=enter(seed,kit),ref=sceneRef(s);
    restoreCreek(s,kit);
    const space=here(s).space;
    const start=s.ticks;
    assert.ok(validSpace(space) && sectionFits(s.map,s.at));
    assert.equal(observe(s,kit).wilderness?.landmark,null);
    hike(s,'fork',kit);
    hike(s,'creek',kit);
    const low=observe(s,kit).wilderness!;
    assert.ok(low.landmark && low.bridge);
    const under=space.decks.find(d=>d.id==='creek')!;
    assert.ok(covered(under,low.bridge));
    const above={x:under.x,y:low.bridge.y,z:under.z};
    assert.equal(supportAt(space,under)?.deck,'creek');
    assert.equal(supportAt(space,above)?.kind,'hall');
    assert.ok(!covered(above,low.bridge));
    hike(s,'bank',kit);
    const stairs=space.links.find(l=>l.from==='bank' && l.to==='ridge')!;
    const step=stairs.path.find(p=>p.y===5)!;
    move(s,{type:'walk',to:position(step),at:ref},kit);
    const resumed=JSON.parse(JSON.stringify(s)) as State;
    assert.deepEqual(observe(resumed,kit),observe(s,kit));
    assert.equal(observe(s,kit).wilderness?.action,null);
    hike(s,'ridge',kit);
    hike(s,'peak',kit);
    const peak=observe(s,kit);
    assert.deepEqual(peak.wilderness?.landmark,low.landmark);
    // 地标是现场说明的最后一个分句。正文、地图读屏和模型分别在输出时封句。
    assert.ok(peak.space.facts.endsWith('从这里能望见溪谷边的'+low.landmark.name),peak.space.facts);
    assert.ok(facts(peak,s,kit).includes(peak.space.facts+'。'));
    hike(s,'ridge',kit);
    move(s,{type:'walk',to:position(above),at:ref},kit);
    assert.equal(observe(s,kit).space.transit?.kind,'hall');
    hike(s,'slope',kit);
    hike(s,'fork',kit);
    hike(s,'entry',kit);
    assert.equal(s.ticks,start);
    assert.deepEqual(sceneRef(s),ref);
    const lamp=observe(s,kit).wilderness!.action!;
    move(s,{type:'fight',move:'enter',at:ref},kit);
    const duel=structuredClone(s);
    assert.equal(resolve(s,lamp,kit).reason,'in_encounter');
    assert.deepEqual(s,duel);
    move(s,{type:'fight',move:'leave',at:ref},kit);
    assert.deepEqual(sceneRef(s),ref);
    assert.equal(sceneOf(s.map,s.at).visits,1);
    assert.equal(light(s,kit).sky,'eternal');
  }
});

test('在同一地点分出不供光、普通提灯、主动插灯三支。邻地另算，途中和离开后分别可回读',()=>{
  // 从生成的边界选择两块相邻野地，不把单个地名或出口方向编进路线。
  let candidate:State|undefined;
  for (let n=0;n<32 && !candidate;n++) {
    const s=enter('水岸向北'+n);
    if (here(s).exits.some(id=>s.map.sites[id]!.kind==='wild')) candidate=s;
  }
  const source=candidate;
  assert.ok(source);
  const wild=source.at,original=sceneRef(source),town=source.map.start;
  const other=here(source).exits.find(id=>source.map.sites[id]!.kind==='wild')!;
  const old=observe(source,library).wilderness!.action!;
  assert.ok(old);
  const first=layout(here(source).space);
  for (const mode of ['dark','ordinary','plant']) {
    const s:State=structuredClone(source);
    if (mode==='dark') move(s,{type:'lamp',at:original});
    if (mode==='plant') move(s,old);
    assert.equal(light(s,library).lit,mode!=='dark');
    assert.equal(light(s,library).sky,'eternal');
    assert.equal(here(s).settled,false);
    assert.deepEqual(layout(here(s).space),first);
    const resumable=JSON.parse(JSON.stringify(s)) as State;
    assert.deepEqual(observe(resumable,library),observe(s,library));
    assert.deepEqual(sceneRef(resumable),original);
    // 黑暗的一支只认走过的回城路。另两支去相邻野地。
    const outside=mode==='dark'?town:other;
    move(s,via(s,outside));
    const left=sceneOf(s.map,wild);
    assert.equal(hasLayout(s.map,wild),mode==='plant');
    assert.equal(left.visits,1);
    if (mode!=='plant') {
      assert.equal(left.layout,undefined);
      assert.deepEqual(s.map.sites[wild]!.space.decks,[]);
      assert.deepEqual(s.map.sites[wild]!.space.links,[]);
    }
    if (outside===other) assert.equal(observe(s,library).wilderness?.retained,false);
    move(s,via(s,wild));
    assert.equal(sceneRef(s).scene,original.scene);
    assert.equal(sceneRef(s).layout===original.layout,mode==='plant');
    assert.equal(sceneOf(s.map,wild).visits,mode==='plant'?1:2);
    assert.equal(hasLayout(s.map,other),false);
    if (mode==='plant') {
      assert.deepEqual(layout(here(s).space),first);
      assert.ok(observe(s,library).wilderness?.retained);
      assert.equal(resolve(s,old,library).reason,'already_planted');
    } else {
      const before=structuredClone(s);
      assert.equal(resolve(s,old,library).reason,'stale_scene');
      assert.equal(resolve(s,{type:'walk',to:old.to,at:old.at},library).reason,'stale_scene');
      assert.deepEqual(s,before);
    }
  }
  assert.equal(sceneOf(source.map,wild).anchor,undefined);
  assert.deepEqual(layout(here(source).space),first);
});

test('从附屋进出不换访问号。保留已开箱子，熄灯、休息与随后出入都不收走这块地',()=>{
  const s=enter('溪谷边的存放处'),ref=sceneRef(s),home=s.map.start;
  const source=here(s).space.links.find(l=>l.to==='hut')!.from;
  const path=here(s).space.semantic!.main.slice(1);
  const approach=path.slice(0,path.indexOf(source)+1);
  for (const deck of approach) hike(s,deck);
  hike(s,'hut');
  assert.equal(observe(s,library).wilderness?.reason,'plant_ground');
  move(s,{type:'lid',open:true,at:ref});
  const item=library.items[0]!;
  move(s,{type:'store',item:item.id,id:'chest',at:ref});
  const hut=()=>here(s).space.decks.find(d=>d.id==='hut')!;
  const saved=structuredClone(hut());
  hike(s,source);
  assert.deepEqual(sceneRef(s),ref);
  for (const deck of [...approach.slice(0,-1).reverse(),'entry']) hike(s,deck);
  // 离开曲桥落脚处，站在入口九格对峙区旁，保留整片营地。
  const entry=atDeck(here(s).space)!;
  move(s,{type:'walk',at:ref,to:position({...entry,x:entry.x+2})});
  const plan=observe(s,library).wilderness!;
  assert.ok(plan.action && plan.preview);
  const {jug,ticks,fuel}=s,foot=structuredClone(here(s).space.foot);
  const turn=move(s,plan.action);
  assert.deepEqual(turn.plant,plan.preview);
  assert.deepEqual(here(s).space.foot,foot);
  assert.equal(s.jug,jug);assert.equal(s.ticks,ticks);assert.equal(s.fuel,fuel);
  move(s,{type:'lamp'});
  assert.equal(light(s,library).source,'stake');
  for (let n=0;n<library.opening.lampLife;n++) move(s,{type:'rest'});
  assert.equal(light(s,library).source,null);
  assert.equal(observe(s,library).wilderness?.anchor,null);
  assert.ok(observe(s,library).wilderness?.retained);
  move(s,via(s,home));
  assert.ok(hasLayout(s.map,ref.section));
  move(s,{type:'lamp'});
  move(s,via(s,ref.section));
  assert.deepEqual(sceneRef(s),ref);
  assert.equal(observe(s,library).wilderness?.anchor?.remaining,0);
  assert.deepEqual(observe(s,library).wilderness?.anchor?.litTiles,[]);
  assert.deepEqual(hut(),saved);
  assert.equal(sceneOf(s.map,s.at).visits,1);
});

test('桥头插灯只照上层，过坡和回城不动整块布局。入口交接常住也不把白昼送到谷底',()=>{
  const s=enter('林中两岸'),home=s.map.start,ref=sceneRef(s);
  here(s).settled=true;
  assert.equal(observe(s,library).wilderness?.action,null);
  const space=here(s).space,main=space.semantic!.main;
  hike(s,main[1]!);
  assert.equal(light(s,library).sky,'eternal');
  assert.ok(!observe(s,library).here.settled);
  hike(s,main[2]!);
  const plan=observe(s,library).wilderness!;
  assert.ok(plan.action && plan.preview);
  const {foot,front}=plan.preview;
  assert.equal(foot.y,space.decks.find(d=>d.id===main[2])!.y);
  move(s,plan.action);
  assert.deepEqual(here(s).space.foot,front);
  assert.ok(validSpace(here(s).space));
  move(s,{type:'lamp'});
  assert.equal(light(s,library).source,'stake');
  hike(s,main[1]!);
  assert.equal(light(s,library).source,null);
  assert.equal(observe(s,library).wilderness?.anchor,null);
  assert.ok(observe(s,library).wilderness?.retained);
  move(s,{type:'lamp'});
  hike(s,'entry');
  move(s,via(s,home));
  move(s,via(s,ref.section));
  assert.deepEqual(sceneRef(s),ref);
  const anchor=sceneOf(s.map,s.at).anchor!;
  assert.equal(anchor.deck,main[2]);
  assert.deepEqual(anchor.foot,foot);
  assert.deepEqual(anchor.front,front);
  assert.equal(sceneOf(s.map,s.at).visits,1);
});

test('出口锁住、对侧落脚被挡、跨日扣费失败都保留当前探索，成功过界才释放',()=>{
  const s=enter('关门前的雾'),home=s.map.start,ref=sceneRef(s);
  hike(s,here(s).space.semantic!.main[1]!);hike(s,'entry');
  const action=via(s,home),end=routeFor(s.map,s.at,home,action.exit)!;
  const blocked=(reason:string)=>{
    const before=structuredClone(s),forecast:Interval[]=[];
    assert.equal(resolve(s,action,library,forecast).reason,reason);
    assert.deepEqual(forecast,[]);
    assert.deepEqual(s,before);
    assert.deepEqual(sceneRef(s),ref);
    assert.equal(sceneOf(s.map,s.at).visits,1);
  };
  end.route.locked=true;
  blocked('unavailable');
  end.route.locked=false;
  const target=s.map.sites[home]!.space;
  const landing=landingAt(s.map,end.route,end.to)!;
  (target.barriers??=[]).push({...landing.foot,kind:'wall',width:1,depth:1,height:2});
  blocked('blocked_layout');
  target.barriers.pop();
  end.route.ticks=1;
  s.ticks=ticksPerDay-1;s.jug=0;
  blocked('insufficient');
  s.jug=library.opening.dayCost;
  move(s,action);
  assert.equal(s.at,home);
  assert.equal(hasLayout(s.map,ref.section),false);
  assert.equal(sceneOf(s.map,ref.section).visits,1);
});

test('预览取消、旧版提交和重复请求只读一份回执。半途分支和同版迁档保留各自的路',t=>{
  const root=mkdtempSync(join(tmpdir(),'wild-revisit-'));
  t.after(()=>rmSync(root,{recursive:true,force:true}));
  const file=join(root,'world.sqlite');
  const game=new WorldGame(file,{seed:'灯桩与岔路'});
  const start=game.open(solo);
  const gate=start.scene.exits.find(e=>e.kind==='boundary')!;
  game.act({...solo,actionId:'fire',expectedVersion:0,action:{type:'lamp'}});
  const first=game.act({...solo,actionId:'enter',expectedVersion:1,action:gate.action});
  assert.ok(first.result.ok);
  const action=first.scene.wilderness!.action!;
  assert.ok(action);
  const request={...solo,actionId:'stake',expectedVersion:2,action};
  const preview=game.preview(request);
  assert.deepEqual(game.open(solo).scene,first.scene);
  assert.ok(preview.turn?.plant);
  const other={...solo,branchId:'return'};
  const fork=game.branch(solo,2,other.branchId);
  assert.deepEqual(fork.scene,first.scene);
  const confirmed=game.act(request);
  assert.deepEqual(confirmed.steps.at(-1)?.plant,preview.turn.plant);
  assert.deepEqual(game.act(request),confirmed);
  assert.deepEqual(game.act({...request,action:{...action,to:'0,0,0'}}).result,
    {ok:false,reason:'action_id_conflict',version:3});
  assert.deepEqual(game.act({...request,actionId:'late'}).result,{ok:false,reason:'stale_version',version:3});
  assert.throws(()=>game.preview(request),/stale_version/);
  const back=first.scene.exits.find(e=>e.exit===gate.exit)!.action;
  for (const branch of [solo,other]) {
    const version=game.open(branch).state.version;
    const leave=game.act({...branch,actionId:'leave',expectedVersion:version,action:back});
    assert.ok(leave.result.ok);
    const fresh=game.act({...branch,actionId:'again',expectedVersion:version+1,action:gate.action});
    assert.ok(fresh.result.ok);
    assert.equal(fresh.scene.frame.layout===first.scene.frame.layout,branch===solo);
  }
  const before=[game.open(solo),game.open(other)];
  game.close();
  const save=pack(file),target=join(root,'copy');
  assert.equal(restore(save,target).branches,2);
  const restored=join(target,'world.sqlite'),copy=new WorldGame(restored);
  try {assert.deepEqual([copy.open(solo),copy.open(other)],before);}
  finally {copy.close();}
  assert.deepEqual(pack(restored),save);
});

test('灯桩不能占门口、对峙格、必经脚点或本人站位。跨日断粮整笔回滚，已配置代价只收一次',()=>{
  const kit:Library=structuredClone(library),item=kit.items[0]!;
  kit.opening.plant={souls:2,ticks:1,item:{id:item.id,count:1}};
  const s=enter('跨日的插灯预览',kit);
  const field=observe(s,kit).wilderness!;
  assert.ok(field.preview && field.action);
  const a=field.action;
  assert.deepEqual(field.preview.item,{id:item.id,name:item.name,count:1});
  assert.equal(field.preview.souls,2);assert.equal(field.preview.ticks,1);
  assert.ok(!validAction({type:'plant',to:a.to,deck:a.deck},kit));
  for (const extra of [{retained:true},{area:s.map.area.id},{souls:0},{ticks:0},{radius:999}])
    assert.ok(!validAction({...a,...extra},kit));
  for (const to of [...board(here(s).space).map(p=>p.key),position(here(s).space.foot),
    ...observe(s,kit).exits.map(e=>e.gate.key),'123,0,4']) {
    const before=structuredClone(s);
    assert.ok(resolve(s,{...a,to},kit).reason);
    assert.deepEqual(s,before);
  }
  const buried=structuredClone(s);
  here(buried).space.barriers=[{...field.preview.foot,kind:'wall',width:.9,depth:.9,height:2}];
  const prior=structuredClone(buried);
  assert.equal(resolve(buried,a,kit).reason,'blocked_layout');
  assert.deepEqual(buried,prior);
  s.charges[item.id]=0;
  assert.equal(resolve(s,a,kit).reason,'empty');
  s.charges[item.id]=1;
  s.ticks=ticksPerDay-1;s.jug=kit.opening.dayCost-1;
  const before=structuredClone(s),forecast:Interval[]=[];
  assert.equal(resolve(s,a,kit,forecast).reason,'insufficient');
  assert.deepEqual(forecast,[]);
  assert.deepEqual(s,before);
  s.jug=kit.opening.dayCost+2;
  const turn=move(s,a,kit);
  assert.equal(turn.ticks,1);
  assert.equal(s.jug,0);assert.equal(s.charges[item.id],0);
  assert.equal(resolve(s,a,kit).reason,'already_planted');
  assert.equal(sceneOf(s.map,s.at).visits,1);
  assert.equal(navigation(here(s).space)!.has(a.to),false);
});

test('复归先核对残魂，再释放无灯地形。跨区 away 保留插灯的一片，车船内禁止插灯',()=>{
  for (const keep of [false,true]) {
    const kit=structuredClone(library);
    for (const route of kit.campaign.journeys) {route.ticks=2;route.lit=true;}
    const s=enter('雾里返程'+keep,kit),ref=sceneRef(s);
    const old=observe(s,kit).wilderness!.action!;
    if (keep) move(s,old,kit);
    s.sanity.current=0;s.pursuit=rescueTicks;
    move(s,{type:'rest'},kit);
    assert.equal(s.hp,0);
    assert.deepEqual(sceneRef(s),ref);
    const drop=s.expedition.remains.find(d=>d.site===ref.section)!;
    assert.ok(drop.amount);
    move(s,{type:'choose',id:'field/return',at:ref},kit);
    assert.ok(s.expedition.remains.some(d=>d.id===drop.id && d.amount===drop.amount));
    assert.equal(hasLayout(s.map,ref.section),keep);
    const other=Object.keys(s.travel.services).find(id=>id!==ref.area)!;
    s.jug=100;
    move(s,{type:'choose',id:'travel/depart/'+other},kit);
    assert.ok(s.travel.road);
    assert.equal(observe(s,kit).wilderness,null);
    assert.equal(resolve(s,{...old,at:sceneRef(s)},kit).reason,'in_transit');
    move(s,{type:'choose',id:'travel/on'},kit);
    const away=s.travel.away[ref.area]!.map;
    assert.equal(hasLayout(away,ref.section),keep);
    assert.equal(!!sceneOf(away,ref.section).anchor,keep);
    if (!keep) assert.deepEqual(away.sites[ref.section]!.space.decks,[]);
    move(s,{type:'choose',id:'travel/depart/'+ref.area},kit);
    move(s,{type:'choose',id:'travel/on'},kit);
    move(s,via(s,ref.section,kit),kit);
    assert.equal(sceneRef(s).layout===ref.layout,keep);
    assert.equal(light(s,kit).sky,'eternal');
  }
});
