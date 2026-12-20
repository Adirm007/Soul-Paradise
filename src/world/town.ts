import { bindDoor, boundaryMouth, streetMouths } from './doors.ts';
import type { Region, Site } from './map.ts';
import { opposite, routesFrom, sceneOf } from './scene.ts';
import { joinStreet, landingAt, sectionFits, sharedEdge, validSpace, visibleEnds } from './scene-space.ts';
import type { State } from './simulation.ts';
import { wayName, type Side } from './space.ts';
import { pave, waterfront } from './town-layout.ts';

// 街面排定后再放屋门。先登记所有街口，确保校验单段时可以同时看到其它方向的来路。
export function connectTown(map:Region,bridge:Site,quay:Site,along:Side,flank:Side) {
  const routes=Object.values(map.routes);
  const streets=routes.filter(r=>r.kind==='street');
  for (const route of streets) streetMouths(map,route);
  for (const route of routes) if (route.kind==='boundary') {
    for (const end of [route.a,route.b]) {
      const site=map.sites[end.site]!;
      if (site.kind==='town' && !boundaryMouth(site,route,end)) throw new Error('城门缺少落脚点');
    }
  }
  for (const route of streets) {
    if (!joinStreet(map,route)) throw new Error('街面没有连续的双向通路 '+route.id);
    for (const end of [route.a,route.b]) {
      const site=map.sites[end.site]!;
      if (site!==bridge || end.side!==along) pave(site,route.id,end.side);
    }
  }
  waterfront(bridge,along,flank);
  for (const route of routes) if (route.kind==='door' && !bindDoor(map,route))
    throw new Error('临街门斗无法落位 '+route.id);
  const quayside=routesFrom(map,quay.id).find(e=>e.to.site===bridge.id);
  if (!quayside || quayside.from.side!==opposite[along] ||
      streets.some(route=>!sharedEdge(map,route))) throw new Error('桥台或街面没有接入对岸');
  for (const site of Object.values(map.sites)) if (site.kind!=='wild' &&
    (!validSpace(site.space) || !sectionFits(map,site.id))) throw new Error('街区通路受阻 '+site.id);
}

export type StreetAddress={id:string;name:string;street:string;side:Side;exit:string;label:string};

// 玩家只知道亲自通过、确认新建、亮处看清的门。走过整座城中的另一段不算见过这里。
// 出口编号决定地址。即使是同一栋楼，也按各自的街侧描述前后门。
export function knownAddresses(s:State,lit:boolean):StreetAddress[] {
  if (s.travel.road) return [];
  const {map,visited}=s;
  const visible=new Set(visibleEnds(map,s.at,lit,visited).map(e=>e.route.id));
  const rows:StreetAddress[]=[];
  for (const dest of Object.values(map.sites)) {
    const room=dest.kind==='room';
    for (const {route,from,to} of routesFrom(map,dest.id)) {
      const near=map.sites[to.site]!;
      const walked=sceneOf(map,near.id).layout?.knownExits.includes(route.id);
      const frontage=room && (dest.added || lit && visited.includes(near.id) && near.space.decks[0]?.observed);
      const reverse=room && lit && visited.includes(dest.id) && dest.space.decks[0]?.observed;
      if (!frontage && !reverse && !walked && !(visible.has(route.id) && (room || near.id===s.at)) &&
          !(dest.added && visited.includes(near.id))) continue;
      const street=near.name,side=to.side;
      const offset=room && (frontage || walked)?landingAt(map,route,to)?.offset:0;
      const position=offset?' · '+(offset<0?'左':'右')+Math.abs(offset)+' 格':'';
      rows.push({id:from.site,name:dest.name,exit:route.id,street,side,
        label:dest.name+' · '+street+wayName[side].slice(1)+(room?'侧门':'侧')+position});
      if (!room) break;
    }
  }
  return rows;
}

import type { Point } from './space.ts'
import type { Atlas, Visit, Block } from './cities/types.ts'
import { block, delta, foot, invariant, owner } from './cities/types.ts'
import { cityFronts, cityThreshold } from './doors.ts'
import { cityInterior, roomFoot } from './interior.ts'
import { cityRoad } from './town-layout.ts'
import { position } from './space.ts'
import { axis } from './passage.ts'

// 在玩家可站立的同层图上寻路，不用跨墙直线补间。下层禁止进入楼梯下方的低净高区。
// 门槛和交互面是整数米网格节点，楼梯和运输段另用连续路径。
export function cityPath(city:Atlas,v:Visit,to:Point):Point[]{
  const d=block(city,v.district),place=owner(city,v.owner)
  const room=place&&cityInterior(place)
  const fronts=room?null:cityFronts(city,d)
  const solids=fronts?[...fronts.doors.map(b=>b.solid),...fronts.infill.map(b=>b.solid)]:[]
  const valid=(p:Point)=>{
    if(!Number.isSafeInteger(p.x)||!Number.isSafeInteger(p.z)||p.y!==v.at.y)return false
    if(room)return roomFoot(room,p)
    if(p.y!==0)return !!d.stops?.includes(p.y)&&Math.abs(p.x)<=14&&Math.abs(p.z)<=3
    return Math.abs(p.x)<=d.width/2&&Math.abs(p.z)<=d.depth/2&&
      !(d.neck&&Math.abs(p.x)<d.neck.halfLength&&Math.abs(p.z)>d.neck.halfWidth)&&
      !solids.some(b=>b&&Math.abs(p.x-b.x)<b.width/2&&Math.abs(p.z-b.z)<b.depth/2)
  }
  invariant(valid(to)&&valid(v.at),'请在同层路面选落脚处，上下层从楼梯或吊笼通行。')
  const queue=[v.at],back=new Map<string,Point|null>([[position(v.at),null]])
  for(const p of queue){
    if(position(p)===position(to)){
      const path:Point[]=[]
      for(let q:Point|null=p;q;q=back.get(position(q))??null)path.push(q)
      return path.reverse()
    }
    for(const [dx,dz] of Object.values(axis)){
      const q=foot(p.x+dx,p.y,p.z+dz),key=position(q)
      if(!back.has(key)&&valid(q)){back.set(key,p);queue.push(q)}
    }
  }
  throw new Error('该交互面没有可用通路。')
}
export function localRoads(city:Atlas,d:Block){
  return city.roads.filter(r=>r.from===d.id||r.to===d.id)
    .map(r=>cityRoad(city,r.from===d.id?r:{...r,from:r.to,to:r.from}))
}
export function moveDistrict(city:Atlas,v:Visit,to:string){
  const d=block(city,v.district),road=localRoads(city,d).find(r=>r.to===to)
  invariant(!v.owner&&road&&d.adj.includes(to),'目的地须从相接街口进入。')
  const dest=block(city,to),offset=delta(dest.center,d.center)
  const path=cityPath(city,v,road.start).concat(road.path.slice(1)).map(p=>delta(p,offset))
  const at=delta(road.end,offset)
  v.path=path;v.at=at;v.district=to;v.via=road.kind
  return road
}
export function cityGateways(city:Atlas,d:Block){
  return city.gates.filter(g=>g.district===d.id).map(g=>({...g,at:cityThreshold(d,g),
    cityId:city.id,architectureStyle:city.architectureStyle,interiorTheme:d.role,
    landmarkModel:cityFronts(city,d).doors.find(x=>x.id===g.building)?.landmarkModel??'mdl.'+d.id}))
}
