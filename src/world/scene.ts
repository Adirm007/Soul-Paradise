import { createHash } from 'node:crypto';
import type { Point, Side } from './space.ts';
import type { Region, Site } from './map.ts';
import type { State } from './simulation.ts';

export const address=(seed:string,key:string)=>'s-'+createHash('sha256').update(JSON.stringify([seed,key])).digest('hex').slice(0,20);

// 地区只保存邻接关系。区段的局部楼面存在 Site.space，布局用区段号引用它，
// 不在分块、当次探索或出城账簿中重复保存一份几何。
export type SceneKind='town'|'interior'|'wild';
export type SceneLayout={
  id:string;visit:number;via:string;origins:Record<string,Point>;knownExits:string[];
  // 只在首次落位失败时记录该区段实际采用的备选轮次。不进入可见现场，随布局释放。
  placementRetries?:Record<string,number>;
};
export type SceneRecord={
  id:string;kind:SceneKind;sections:string[];visits:number;layout?:SceneLayout;
  anchor?:{section:string;deck:string;foot:Point;front:Point;facing:Side;tick:number};
};
export type SceneRef={area:string;scene:string;layout:string;section:string};
export type Endpoint={site:string;side:Side};
export type SceneRoute={
  id:string;kind:'street'|'door'|'boundary';a:Endpoint;b:Endpoint;
  open:boolean;locked:boolean;ticks:0|1;
};
export type SceneIndex={scenes:Record<string,SceneRecord>;routes:Record<string,SceneRoute>};
export type Motion={type:'walk'|'go';to:string;exit?:string;at?:SceneRef};

export function sceneOf(map:Region,siteId:string) {
  const site=map.sites[siteId];
  const scene=site && map.scenes[site.scene];
  if (!scene || !scene.sections.includes(siteId)) throw new Error('找不到所属场景 '+siteId);
  return scene;
}
export function hasLayout(map:Region,siteId:string) {
  const site=map.sites[siteId];
  return !!site && !!map.scenes[site.scene]?.layout?.origins[siteId] && !!site.space.decks.length;
}
export function sceneRef(s:State):SceneRef {
  const area=s.map.area.id,road=s.travel.road;
  if (road) return {area,scene:road.id,layout:road.id,section:'in-transit'};
  const scene=sceneOf(s.map,s.at);
  return {area,scene:scene.id,layout:scene.layout!.id,section:s.at};
}
export const sameSceneRef=(a:SceneRef,b:SceneRef)=>a.area===b.area && a.scene===b.scene &&
  a.layout===b.layout && a.section===b.section;

// 首次入野和重入只计算候选。是否成立由换景副本统一提交。常驻场景的访问不会重排。
export function nextLayout(seed:string,scene:SceneRecord,via:string):SceneLayout {
  const visit=scene.visits+1;
  const id=address(seed,JSON.stringify(['scene',scene.id,visit,via]));
  return {id,visit,via,origins:{},knownExits:[]};
}

export function registerSection(map:Region,site:Site,seed:string,origin:Point) {
  const kind:SceneKind=site.kind==='room'?'interior':site.kind==='town'?'town':'wild';
  const scene:SceneRecord=map.scenes[site.scene]??={id:site.scene,kind,sections:[],visits:0};
  if (kind!==scene.kind || scene.sections.includes(site.id)) throw new Error('区段归属冲突');
  scene.sections.push(site.id);
  if (kind!=='wild') {
    if (!scene.layout) {
      scene.layout=nextLayout(seed,scene,'');
      scene.visits=scene.layout.visit;
    }
    scene.layout.origins[site.id]=origin;
  }
}

export function sideBetween(a:Pick<Site,'x'|'y'>,b:Pick<Site,'x'|'y'>):Side {
  return b.x>a.x?'east':b.x<a.x?'west':b.y>a.y?'south':'north';
}
export const opposite:Record<Side,Side>={north:'south',south:'north',east:'west',west:'east'};
type RouteOptions=Partial<Pick<SceneRoute,'id'|'open'|'locked'|'ticks'>> & {side?:Side;back?:Side};

// 地点图的每个邻居只记一次，实际门址可以一对多。两端共用一条开合和上锁记录。
// 具体的门前落脚处留在各自的 Space，野地释放布局后不会从这里找回旧坐标。
export function connectSections(map:Region,from:Site,to:Site,options:RouteOptions={}) {
  const side=options.side??sideBetween(from,to),back=options.back??opposite[side];
  const a={site:from.id,side},b={site:to.id,side:back};
  const ends=from.id<to.id?[a,b]:[b,a];
  const id=options.id??address(map.area.id,JSON.stringify(ends));
  if (from.id===to.id || !map.sites[from.id] || !map.sites[to.id] || Object.hasOwn(map.routes,id) ||
      !/^[a-zA-Z0-9_-]{1,100}$/.test(id) || Object.hasOwn(Object.prototype,id)) throw new Error('出口编号或端点冲突');
  const kind=from.scene===to.scene?'street':from.kind==='room'||to.kind==='room'?'door':'boundary';
  const route:SceneRoute={id,a,b,kind,open:options.open??kind!=='door',locked:options.locked??false,ticks:options.ticks??1};
  map.routes[id]=route;
  if (!from.exits.includes(to.id)) from.exits.push(to.id);
  if (!to.exits.includes(from.id)) to.exits.push(from.id);
  return route;
}

export function routesFrom(map:Region,site:string) {
  return Object.values(map.routes).flatMap(route=>{
    const {a,b}=route;
    if (a.site!==site && b.site!==site) return [];
    const from=a.site===site?a:b,to=a.site===site?b:a;
    return map.sites[site]?.exits.includes(to.site) && map.sites[to.site]?.exits.includes(site)?
      [{route,from,to}]:[];
  });
}
export type PassageEnd=ReturnType<typeof routesFrom>[number];
export function routeFor(map:Region,from:string,to:string,exit?:string) {
  const candidates=routesFrom(map,from).filter(e=>e.to.site===to && (exit===undefined || exit===e.route.id));
  return candidates.length===1?candidates[0]:undefined;
}

import type { StatData, V2State, Verdict, Hook, WorldOp } from './contracts.ts';
import type { Ledger as CityLedger } from './cities/index.ts';
import { blankStat } from './narrative-sync.ts';
import type { Library } from './library.ts';

export type LinkAnchor={messageId:number;swipeId:number};
export type WorldReceipt={verdicts:Verdict[];hooks:Hook[];ops:WorldOp[]};
export type WorldState=CityLedger & Pick<StatData,'where'|'pc'|'time'|'pack'|'party'|'present'> & {
  base:number;tick:number;minute:number;anchor?:LinkAnchor;opsHash?:string;textHash?:string;
  receipt?:WorldReceipt;origin?:string;attitudes?:Record<string,number>;acknowledged?:string[];
  wildEntry?:{gate:string;site:string;route:string};
};
export function newWorldState(kit:Library):WorldState {
  const {time,where,pc,pack,party,present}=blankStat();
  if(kit.opening.start==='generated') where.zone='town';
  pc.hp.cur=pc.hp.max=kit.opening.hp;
  pc.stamina.cur=pc.stamina.max=kit.opening.stamina;
  pc.sanity.cur=kit.opening.sanity;
  return {version:2,depthVersion:1,rev:0,base:0,minute:0,tick:time.tick,where,time,pc,pack,party,present,
    sanity:{tick:time.tick,processed:time.tick},needs:{tick:time.tick,anchor:time.tick,lastSleep:time.tick}};
}
export function cityVisit(v:V2State) {return (v as CityLedger).cities?.visit;}
export function worldPlace(v:WorldState) {
  return v.where.room??v.where.building??v.where.district??v.where.settlement??v.where.city??
    v.where.tags.find(t=>t.startsWith('field.'))??v.where.zone;
}
export function worldSceneRef(v:WorldState) {
  const visit=cityVisit(v);
  if (!visit || visit.outside) return null;
  return {area:visit.city,scene:visit.owner??visit.city,section:visit.district,
    layout:v.where.room??visit.district,at:visit.at,floor:visit.floor??visit.at.y/3,via:visit.via,
    layoutVersion:visit.layoutVersion??v.cities?.layout?.[visit.city]??3};
}
