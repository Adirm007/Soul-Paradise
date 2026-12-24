import type { WildLayout } from './wild-layout.ts';
import type { Region, Site } from './map.ts';
import { hasLayout, nextLayout, sceneOf, sceneRef, type Motion, type PassageEnd,
  type SceneLayout, type SceneRecord, type SceneRef, type SceneRoute } from './scene.ts';
import { landingAt, seamPoint, sectionFits, sharedEdge, validSpace, visibleEnds, worldPoint } from './scene-space.ts';
import { atDeck, navigation, position, same, walk, type Point, type Space } from './space.ts';
import { buildS4Wilderness as buildWilderness, generateMap } from './map.ts';
import { routesFrom, cityVisit, type WorldState } from './scene.ts';
import { areaSeed } from './travel.ts';
import { populate } from './events.ts';
import { syncWildFacts } from './scene-facts.ts';
import type { WorldRegistry } from './contracts.ts';
import type { Ledger as CityLedger } from './cities/types.ts';
import { doorsFit } from './doors.ts';
import { releaseSceneFacts, restoreSceneFacts } from './scene-facts.ts';
import type { Library } from './library.ts';
import type { State } from './simulation.ts';

// 只在 resolve 的动作副本上工作。任何一步失败都连同未提交的访问号、布局、灯油和独立事实一起放弃。
export type SceneWork={s:State;kit:Library;scene:SceneRecord;layout:SceneLayout;sites:Site[]};
export type SceneHooks={
  build:(work:SceneWork)=>boolean;
  restore:(work:SceneWork)=>boolean;
  release:(work:SceneWork)=>boolean;
};
export type PathPoint=Point & {key:string};
export type SceneStep=PathPoint & {section:string};
export type Crossing={exit:string;kind:SceneRoute['kind'];from:SceneRef;to:SceneRef};
type CrossResult={reason:string}|{path:PathPoint[];scenePath:SceneStep[];crossing:Crossing};

const point=({x,y,z}:Point):Point=>({x,y,z});
const emptySpace=():Space=>({decks:[],links:[],seen:[],foot:{x:0,y:0,z:0}});

// populate 与扩图会先试排委托和地标。未实际进入的野地只留下稳定记录，不占用一次探索。
export function discardUnentered(map:Region) {
  for (const scene of Object.values(map.scenes)) if (scene.kind==='wild' && !scene.layout) {
    for (const id of scene.sections) {
      const site=map.sites[id]!;
      if (site.space.decks.length) site.space=emptySpace();
    }
  }
}

function sceneWork(s:State,kit:Library,scene:SceneRecord):SceneWork {
  return {s,kit,scene,layout:scene.layout!,sites:scene.sections.map(id=>s.map.sites[id]!)};
}

// 先铺入口和路网，再由独立事实按原编号重落。单独建地形不会生成第二份委托目标。
const hooks:SceneHooks={
  build:buildWilderness,
  restore:restoreSceneFacts,
  release:releaseSceneFacts,
};

export function prepareDestination(s:State,kit:Library,seed:string,id:string,via:string,ops=hooks) {
  const scene=sceneOf(s.map,id);
  if (scene.layout) {
    if(hasLayout(s.map,id))return true;
    if(!scene.anchor||scene.kind!=='wild')return false;
    // 完整现场直接复用。只有压缩存档缺几何时才用原种子和原版本重新铺设。
    const work=sceneWork(s,kit,scene);
    if(!ops.build(work))return false;
    const a=scene.anchor,site=s.map.sites[a.section];
    if(!site)return false;
    (site.space.barriers??=[]).push({...a.foot,kind:'lantern',deck:a.deck,width:.48,depth:.48,height:1.2});
    return work.sites.every(x=>validSpace(x.space)&&sectionFits(s.map,x.id));
  }
  if (scene.kind!=='wild' || scene.anchor) return false;
  scene.layout=nextLayout(seed,scene,via);
  const work=sceneWork(s,kit,scene);
  if (!ops.build(work) || !ops.restore(work)) return false;
  if (!work.sites.every(site=>hasLayout(s.map,site.id) && validSpace(site.space) && sectionFits(s.map,site.id))) return false;
  scene.visits=work.layout.visit;
  return true;
}

// 回城、进入邻地、复归和换区共用这条释放链。已插灯的野地不会因断油、失去日照或撤营而释放。
export function releaseScene(s:State,kit:Library,scene:SceneRecord,ops=hooks) {
  if (scene.kind!=='wild' || !scene.layout || scene.anchor) return true;
  const work=sceneWork(s,kit,scene);
  if (!ops.release(work)) return false;
  for (const site of work.sites) {site.space=emptySpace();delete site.nodeSeats;}
  delete scene.layout;
  return true;
}
export function releaseRegion(s:State,kit:Library) {
  for (const scene of Object.values(s.map.scenes)) if (!releaseScene(s,kit,scene)) return false;
  discardUnentered(s.map);
  return true;
}

// 回到地区柜台时优先取入口中心南侧，候选点必须来自实际可走面。
export function arriveHome(s:State) {
  const site=s.map.sites[s.map.start]!,space=site.space;
  const deck=space.decks.find(d=>d.id==='entry');
  const tiles=navigation(space);
  if (!deck || !tiles || !hasLayout(s.map,site.id)) return false;
  const p=tiles.get(position({x:deck.x,y:deck.y,z:deck.z+1}))??[...tiles.values()].find(t=>t.deck==='entry');
  if (!p || p.deck!=='entry') return false;
  space.foot=point(p);
  delete space.facing;
  s.at=site.id;
  return validSpace(space) && sectionFits(s.map,site.id);
}

export function sceneSteps(map:Region,section:string,path:Point[]):SceneStep[] {
  return path.map(p=>{
    const world=worldPoint(map,section,p);
    return {...world,key:position(world),section};
  });
}

export function selectedExit(s:State,a:Motion,lit:boolean) {
  if (a.exit!==undefined && !a.at) return;
  const options=visibleEnds(s.map,s.at,lit,s.visited).filter(({route,to})=>
    (a.exit===undefined || route.id===a.exit) && (a.type==='go'?a.to===to.site:
      a.at!==undefined && a.exit!==undefined && route.kind==='street'));
  return options.length===1?options[0]:undefined;
}

function walkTo(space:Space,target:Point,lit:boolean) {
  return same(space.foot,target)?[]:walk(space,position(target),lit);
}

// 同景路段沿两侧的铺面移动。跨场景只交出走到门前的路径，不在不相干的坐标系之间插值。
export function crossScene(s:State,kit:Library,seed:string,a:Motion,end:PassageEnd,lit:boolean,ops=hooks):CrossResult {
  const {map}=s,{route,from,to}=end;
  const before=sceneRef(s);
  if (from.site!==s.at || route.locked || !route.open && route.kind!=='door') return {reason:'unavailable'};
  const source=map.sites[from.site]!,target=map.sites[to.site]!;
  const departure=landingAt(map,route,from);
  if (!departure || atDeck(source.space)?.id!==departure.deck || !validSpace(source.space) ||
      !sectionFits(map,source.id) || !doorsFit(map,source.id)) return {reason:'unreachable'};
  const through=source.scene===target.scene;
  if (through!==(route.kind==='street') || a.type==='walk' && !through) return {reason:'unreachable'};
  if (!prepareDestination(s,kit,seed,to.site,route.id,ops)) return {reason:'blocked_layout'};
  const landing=landingAt(map,route,to);
  if (!landing || !validSpace(target.space) || !sectionFits(map,target.id) || !doorsFit(map,target.id) ||
      through && !sharedEdge(map,route)) return {reason:'blocked_layout'};

  const leaveAt=through?seamPoint(map,route,from,departure):departure.foot;
  const enterAt=through?seamPoint(map,route,to,landing):landing.foot;
  if (a.type==='walk' && (!same(source.space.foot,leaveAt) || a.to!==position(enterAt))) return {reason:'unreachable'};
  const path=walkTo(source.space,leaveAt,lit);
  if (!path) return {reason:'unreachable'};
  const scenePath=sceneSteps(map,source.id,path);
  target.space.foot=point(enterAt);
  if (!target.space.seen.includes(landing.deck)) target.space.seen.push(landing.deck);
  if (through) {
    const onward=a.type==='go'?walkTo(target.space,landing.foot,lit):[];
    if (!onward) return {reason:'unreachable'};
    scenePath.push(...sceneSteps(map,target.id,[enterAt,...onward]));
  }
  target.space.facing=landing.facing;
  route.open=true;
  const previous=sceneOf(map,source.id),next=sceneOf(map,target.id);
  for (const scene of [previous,next]) {
    const known=scene.layout!.knownExits;
    if (!known.includes(route.id)) known.push(route.id);
  }
  s.at=target.id;
  if (!s.visited.includes(s.at)) s.visited.push(s.at);
  if (!through && !releaseScene(s,kit,previous,ops)) return {reason:'blocked_layout'};
  return {path,scenePath,crossing:{exit:route.id,kind:route.kind,from:before,to:sceneRef(s)}};
}

// 城内与原生野地有各自的坐标原点。门外只落在真实通道的接缝，不复用城内的米制坐标。
export function alignRegion(s:State,kit:Library,reg:WorldRegistry) {
  const v=cityVisit(s.v2);
  if (!v) return true;
  const to=reg.cities.get(v.city)?.regionId;
  if (!to || to===s.map.area.id || !kit.regions.some(r=>r.id===to)) return true;
  if (!releaseRegion(s,kit)) return false;
  let target=s.travel.away[to];
  if (!target) {
    const map=generateMap(areaSeed(s,to),kit,to);
    const {jobs,troubles}=populate(map,kit);
    discardUnentered(map);
    target={map,jobs,troubles,visited:[map.start]};
  }
  const {map,visited,jobs,troubles}=s;
  s.travel.away[map.area.id]={map,visited,jobs,troubles};
  delete s.travel.away[to];
  Object.assign(s,target);
  return arriveHome(s);
}

export function crossWorldBoundary(s:State,kit:Library,reg:WorldRegistry,prior:WorldState) {
  const prev=cityVisit(prior),next=cityVisit(s.v2);
  if (!next) return true;
  const localities=(s.v2 as CityLedger).settlements?.byId;
  if (prev?.outside && !next.outside) {
    if (s.v2.gathering) (s.v2.gathering as {nodes:unknown[]}).nodes=[];
    const leaving=sceneOf(s.map,s.at);
    if (localities?.[next.city]) {
      const ends=routesFrom(s.map,s.at).filter(e=>!e.route.locked && e.route.open);
      const entrance=ends.find(e=>e.route.id===leaving.layout?.via)??ends.find(e=>e.route.kind!=='street')??ends[0];
      if (!entrance) return false;
      s.v2.wildEntry={gate:prev.gate??prev.city,site:s.at,route:entrance.route.id};
    } else delete s.v2.wildEntry;
    if (!releaseScene(s,kit,leaving) || !arriveHome(s)) return false;
  }
  if (!alignRegion(s,kit,reg)) return false;
  if (!next.outside || prev?.outside) return true;
  // 野外的归途通向出来的那条街，路牌写它在城里的名字。
  const town=reg.cities.get(next.city),street=town?.districts.find(d=>d.id===next.district)?.name??town?.name;
  if (street) for (const site of Object.values(s.map.sites)) if (site.settled) site.name=street;
  // 从发现的聚落折返时优先使用进入前的接驳点。已定路的场景沿用原布局。
  const saved=s.v2.wildEntry;
  const back=saved && saved.gate===next.gate && s.map.sites[saved.site]?
    routesFrom(s.map,saved.site).find(e=>e.route.id===saved.route):undefined;
  const end=back??routesFrom(s.map,s.map.start).find(e=>e.route.kind==='boundary' &&
    sceneOf(s.map,e.to.site).kind==='wild' && e.route.open && !e.route.locked);
  if (!end) return false;
  const dest=back?end.from:end.to;
  if (!prepareDestination(s,kit,areaSeed(s),dest.site,end.route.id)) return false;
  const landing=landingAt(s.map,end.route,dest);
  if (!landing || !doorsFit(s.map,dest.site)) return false;
  const site=s.map.sites[dest.site]!;
  site.space.foot=point(landing.foot);
  site.space.facing=landing.facing;
  if (!site.space.seen.includes(landing.deck)) site.space.seen.push(landing.deck);
  if (!validSpace(site.space) || !sectionFits(s.map,site.id)) return false;
  s.at=site.id;
  if (!s.visited.includes(s.at)) s.visited.push(s.at);
  const known=sceneOf(s.map,s.at).layout!.knownExits;
  if (!known.includes(end.route.id)) known.push(end.route.id);
  s.v2.wildEntry={gate:next.gate??next.city,site:s.at,route:end.route.id};
  const local=prev && localities?.[prev.city];
  if (local && local.origin===next.gate) local.origin='field.'+sceneOf(s.map,s.at).id;
  syncWildFacts(s);
  return true;
}

import { delveModule } from './delve.ts';
import { refresh } from './cities/index.ts';
import { address } from './scene.ts';
import type { WorldOp } from './contracts.ts';

// 入口原景与秘境的楼层分开保管。只保存已插灯层的实体灯位，敌群与开箱记录由 FloorPlan 持有。
type FloorReturn={at:string;site:Site;scene:SceneRecord;visit:NonNullable<ReturnType<typeof cityVisit>>;where:WorldState['where']};
export function syncDelveFloor(s:State,kit:Library,r:WorldRegistry,old:WorldState,op:WorldOp,flare=false) {
  const v=s.v2,a=delveModule.read(v).active,prev=delveModule.read(old).active;
  const visit=cityVisit(v);
  if (!visit) return;
  let back=v.floorReturn as FloorReturn|undefined;
  type FloorLamp=NonNullable<SceneRecord['anchor']>&{layout?:WildLayout};
  const anchors=(v.floorAnchors??={}) as Record<string,FloorLamp>;
  if (!back&&a) {
    const site=visit.outside?s.map.sites[s.at]:Object.values(s.map.sites).find(x=>x.kind==='wild');
    if (!site) return;
    back={site:structuredClone(site),scene:structuredClone(sceneOf(s.map,site.id)),at:s.at,
      visit:structuredClone(visit),where:structuredClone(old.where)};
    v.floorReturn=back;
  }
  if (!back) return;
  const site=s.map.sites[back.site.id]!,scene=s.map.scenes[site.scene]!;
  if (prev) {
    if (scene.anchor) anchors[prev.plan.seed]={...scene.anchor,...(scene.layout?{layout:scene.layout}:{})};
    else delete anchors[prev.plan.seed];
  }
  if (!a) {
    s.map.sites[site.id]=back.site;
    s.map.scenes[scene.id]=back.scene;
    v.cities!.visit=back.visit;
    v.where=back.where;
    s.at=back.at;
    delete v.floorReturn;delete v.delveDeck;
    if (flare&&back.visit.outside) {
      back.visit.outside=false;
      delete back.visit.approach;
      releaseScene(s,kit,back.scene);
      arriveHome(s);
    }
    if (cityVisit(v)?.outside) syncWildFacts(s);
    else refresh(v,r);
    if (v.combat) Object.assign(v.combat,{active:false,foes:[],pursuit:[]});
    return;
  }
  if (!prev||prev.plan.seed!==a.plan.seed) {
    s.at=site.id;
    visit.outside=true;
    v.present=[];
    v.where.tags=['wild','eternal',...a.plan.rooms[0]?.tags??[]];
    site.name=delveModule.read(v).sites[a.id]!.name+' · 第 '+a.floor+' 层';
    const anchor=a.plan.anchored?anchors[a.plan.seed]:undefined;
    scene.layout=anchor?.layout??nextLayout(a.plan.seed,scene,'');
    scene.layout.id=address(a.plan.seed,site.id);
    delete scene.anchor;
    const work=sceneWork(s,kit,scene);
    if (!buildWilderness(work)) throw new Error('楼层没有可用入口。');
    if (anchor) {
      const {layout:_,...lamp}=anchor;
      scene.anchor=lamp;
      (site.space.barriers??=[]).push({...anchor.foot,kind:'lantern',deck:anchor.deck,width:.48,depth:.48,height:1.2});
    }
    delete v.delveDeck;
    if (v.combat) Object.assign(v.combat,{active:false,foes:[],pursuit:[]});
    syncWildFacts(s);
  }
  if (op.op==='delve'&&op.action==='room') {
    const decks=site.space.decks.filter(d=>d.style==='wild'&&d.id!=='entry');
    const index=a.plan.rooms.findIndex(x=>x.id===a.room);
    const {boss,down}=site.space.semantic!.dungeon;
    const target=a.room===a.plan.stairs.up?'entry':a.room===a.plan.stairs.down?down:
      a.plan.rooms[index]?.kind==='boss'?boss:decks[index%decks.length]?.id;
    const tile=[...navigation(site.space)?.values()??[]].find(x=>x.deck===target);
    if (tile) {
      site.space.foot=point(tile);
      if (target&&!site.space.seen.includes(target)) site.space.seen.push(target);
      v.delveDeck=target;
    }
    v.where.room=a.room;
  }
}
