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
import { cityInterior, roomDestination, roomSlab } from './interior.ts'
import { cityRoad, streetSteps, type StreetSteps } from './town-layout.ts'
import { position } from './space.ts'
import { axis } from './passage.ts'

type CityRoad=ReturnType<typeof cityRoad>
import { navPath } from './space3d/nav.ts'
import { distance, isCage, stopsOf } from './space3d/connection.ts'

const pedestrian=(r:CityRoad)=>r.connection?!r.connection.machine&&!r.blocked:r.kind==='stairs'||r.kind==='ramp'
export function onGallery(d:Block,p:Point){
  if(d.layoutV4)return p.y!==0&&d.stops?.some(y=>Math.abs(y-p.y)<1e-5)
  return p.y!==0&&d.stops?.includes(p.y)&&Math.abs(p.x)<=14&&Math.abs(p.z)<=3
}

// 同标高可能还有街面或坡道。只封闭实际落脚的独立吊笼平台，保留共边步廊和层间楼梯。
export function isolatedGallery(city:Atlas,d:Block,p:Point){
  if(!onGallery(d,p))return false
  const space=city.compiledV4?.districts[d.id]
  if(!d.layoutV4||!space)return true
  const {surfaces,connections,lots,gates,spawn}=space.layout
  const id=space.walk(p)?.surface
  if(!id||!connections.some(c=>isCage(c)&&stopsOf(c,surfaces).some(e=>e.surface===id)))return false
  const touches=(c:typeof connections[number])=>c.from.surface===id||c.to.surface===id
  if(spawn.surface===id||gates.some(g=>g.surface===id)||city.compiledV4!.roads.some(touches)||
    connections.some(c=>!isCage(c)&&touches(c))||lots.some(l=>l.door?.surface===id||
      l.extraDoors?.some(e=>e.surface===id)||l.workface?.some(w=>space.walk(w.front)?.surface===id)))return false
  // 相邻楼板的开放共边直接连网，没有独立连接件。
  const nodes=new Set(space.nav.nodes.filter(n=>n.surface===id).map(n=>n.id))
  return !space.nav.edges.some(e=>!e.via&&nodes.has(e.a)&&!nodes.has(e.b))
}

// 宽台阶沿横向按米分道。只在同一级横移，首末级与街格连接，台下不再保留穿墙的平地捷径。
function streetLanes({width,path}:StreetSteps,occupied:(p:Point)=>boolean){
  const a=path[0]!,b=path.at(-1)!,across=a.x!==b.x
  const side=across?'z':'x',along=across?'x':'z'
  const lanes:Point[][]=[]
  for(let u=Math.ceil(a[side]-width/2);u<=a[side]+width/2;u++){
    const lane=path.map(p=>({...p,[side]:u}))
    if(!lane.some(occupied))lanes.push(lane)
  }
  return {a,b,side,along,width,lanes} as const
}

function roadTarget(roads:CityRoad[],from:Point,to:Point){
  for(const road of roads){
    const {start,end,path,width}=road
    const along=start.x===end.x?'z':'x',side=along==='z'?'x':'z'
    const forward=Math.sign(end[along]-start[along])
    // 键盘保持街口方向，折梯走到转台自动转向。按反方向原路折返。
    const step=(to[along]-from[along])*forward
    if(road.folded&&to.y===from.y&&to[side]===from[side]&&Math.abs(Math.abs(step)-1)<1e-6){
      let i=path.findIndex(p=>position(p)===position(from))
      if(i>=0){
        const dir=Math.sign(step)
        let distance=0
        while(path[i+dir]&&distance<1){
          const v=delta(path[i+dir]!,path[i]!)
          distance+=Math.hypot(v.x,v.z)
          i+=dir
        }
        if(distance)return path[i]
      }
    }
    if((to[along]-start[along])*forward<=0||(to[along]-end[along])*forward>.55||
      Math.abs(to[side])>width/2)continue
    // 三跑折梯会在同一水平投影上重叠，必须把高度和侧向偏移一起计入。
    const cost=(p:Point)=>Math.hypot(to.x-p.x,to.z-p.z,to.y-p.y)
    const best=path.reduce((a,b)=>cost(a)<=cost(b)?a:b)
    if(to.y!==from.y&&to.y!==0&&Math.abs(to.y-best.y)>.55)continue
    if((to[along]-end[along])*forward>=0)return end
    return best
  }
}

function streetPath(city:Atlas,d:Block,from:Point,to:Point,allowCage=!d.stops?.length){
  const space=city.compiledV4!.districts[d.id]!
  const roads=localRoads(city,d).filter(pedestrian)
  const closest=(p:Point)=>{
    let best:{road:CityRoad;i:number}|undefined,gap=Infinity
    for(const road of roads)for(const [i,q] of road.path.entries()){
      if(!i||Math.abs(p.y-q.y)>.6||Math.hypot(p.x-q.x,p.z-q.z)>road.width/2)continue
      const dist=distance(p,q)
      if(dist<gap){gap=dist;best={road,i}}
    }
    return gap<1e-6||!space.walk(p)?best:undefined
  }
  const start=closest(from),end=closest(to)
  if(start&&end&&start.road===end.road){
    const {path}=start.road
    return start.i<=end.i?path.slice(start.i,end.i+1):path.slice(end.i,start.i+1).reverse()
  }
  const approach=start?start.road.path.slice(1,start.i+1).reverse():[]
  const path=navPath(space,start?.road.start??from,end?.road.start??to,allowCage)
  return [...approach,...path,...(end?end.road.path.slice(1,end.i+1):[])]
}

export function cagePath(city:Atlas,v:Visit,y:number){
  const space=city.compiledV4?.districts[v.district]
  if(!space)return cityPath(city,v,foot(0,v.at.y,0)).concat(foot(0,y,0))
  const target=space.layout.connections.flatMap(c=>isCage(c)?stopsOf(c,space.layout.surfaces):[])
    .find(e=>Math.abs(e.at.y-y)<.05)
  invariant(target,'该层没有吊笼接驳面。')
  return streetPath(city,block(city,v.district),v.at,target.at,true)
}

// 门前、楼板、梯级和跨区步道组成一张双向图。只有落在楼板的节点才向平面四邻扩展。
export function cityPath(city:Atlas,v:Visit,to:Point):Point[]{
  invariant([to.x,to.y,to.z].every(Number.isFinite),'请选择有效的落脚点。')
  const d=block(city,v.district),place=owner(city,v.owner)
  if(!place&&city.compiledV4)return streetPath(city,d,v.at,to)
  const room=place&&cityInterior(place)
  const fronts=room?null:cityFronts(city,d)
  const solids=fronts?[...fronts.doors.map(b=>b.solid),...fronts.infill.map(b=>b.solid)]:[]
  const occupied=(p:Point)=>solids.some(b=>b&&Math.abs(p.x-b.x)<b.width/2&&Math.abs(p.z-b.z)<b.depth/2)
  const links=new Map<string,Point[]>()
  const connect=(a:Point,b:Point)=>{
    const key=position(a),list=links.get(key)
    if(list)list.push(b)
    else links.set(key,[b])
  }
  function join(a:Point,b:Point){connect(a,b);connect(b,a)}
  function chain(path:Point[]){for(let i=1;i<path.length;i++)join(path[i-1]!,path[i]!)}
  const raised=new Set<string>()
  let start=v.at
  if(room){
    for(const stair of room.stairs)chain(stair.path)
    to=roomDestination(room,start,to)
  }else if(!onGallery(d,start)){
    const flights=streetSteps(d).map(f=>streetLanes(f,occupied)).filter(f=>f.lanes.length)
    for(const {a,b,lanes,along,side} of flights){
      for(const [i,lane] of lanes.entries()){
        chain(lane)
        const previous=lanes[i-1]
        if(previous&&lane[0]![side]===previous[0]![side]+1)lane.forEach((p,j)=>join(p,previous[j]!))
        const dir=Math.sign(b[along]-a[along])
        for(let u=a[along]+dir;(b[along]-u)*dir>0;u+=dir){
          raised.add(position({...a,[side]:lane[0]![side],[along]:u}))
        }
      }
    }
    const reaches=(p:Point)=>Math.abs(p.x)>d.width/2||Math.abs(p.z)>d.depth/2
    const roads=reaches(start)||reaches(to)?localRoads(city,d).filter(pedestrian):[]
    for(const road of roads)chain(road.path)
    function snap(p:Point){
      if(links.has(position(p)))return p
      for(const {a,b,lanes,width,along,side} of flights){
        if(Math.abs(p[side]-a[side])>width/2||p[along]<Math.min(a[along],b[along])-.3||
          p[along]>Math.max(a[along],b[along])+.3)continue
        const lane=lanes.reduce((u,v)=>Math.abs(u[0]![side]-p[side])<=Math.abs(v[0]![side]-p[side])?u:v)
        const useHeight=p.y!==0&&p.y!==start.y
        const gap=(q:Point)=>Math.abs(q[along]-p[along])+(useHeight?2*Math.abs(q.y-p.y):0)
        const nearest=lane.reduce((u,v)=>gap(u)<=gap(v)?u:v)
        if(p.y===0||p.y===start.y||Math.abs(nearest.y-p.y)<=.31)return nearest
      }
      const road=roadTarget(roads,start,p)
      if(road)return road
      // 键盘从斜面退回普通路面时携带的是上一步的高度。
      return p.y===start.y?foot(Math.round(p.x),0,Math.round(p.z)):p
    }
    if(raised.has(position(start)))start=snap(start) // 兼容旧档原先记在台下的零高度
    to=snap(to)
  }
  const floor=(p:Point)=>{
    if(!Number.isSafeInteger(p.x)||!Number.isSafeInteger(p.z))return false
    if(room)return roomSlab(room,p)
    if(p.y!==0)return p.y===v.at.y&&onGallery(d,p)
    return Math.abs(p.x)<=d.width/2&&Math.abs(p.z)<=d.depth/2&&
      !(d.neck&&Math.abs(p.x)<d.neck.halfLength&&Math.abs(p.z)>d.neck.halfWidth)&&
      !raised.has(position(p))&&!occupied(p)
  }
  const valid=(p:Point)=>links.has(position(p))||floor(p)
  invariant(valid(to)&&valid(start),'这里没有可站立的路面。')
  const queue=[start],back=new Map<string,Point|null>([[position(start),null]])
  const target=position(to)
  for(const p of queue){
    const key=position(p)
    if(key===target){
      const path:Point[]=[]
      for(let q:Point|null=p;q;q=back.get(position(q))??null)path.push(q)
      return path.reverse()
    }
    for(const q of links.get(key)??[]){
      const id=position(q)
      if(!back.has(id)){back.set(id,p);queue.push(q)}
    }
    if(links.has(key)&&!floor(p))continue
    for(const [dx,dz] of Object.values(axis)){
      const q=foot(p.x+dx,p.y,p.z+dz),id=position(q)
      if(!back.has(id)&&floor(q)){back.set(id,p);queue.push(q)}
    }
  }
  throw new Error('该交互面没有可用通路。')
}
export function localRoads(city:Atlas,d:Block){
  return city.roads.filter(r=>r.from===d.id||r.to===d.id)
    .map(r=>cityRoad(city,r.from===d.id?r:{...r,from:r.to,to:r.from})).filter(r=>!r.blocked)
}
export function moveDistrict(city:Atlas,v:Visit,to:string){
  const d=block(city,v.district),road=localRoads(city,d).find(r=>r.to===to)
  invariant(!v.owner&&road&&d.adj.includes(to),'目的地须从相接街口进入。')
  const dest=block(city,to),offset=delta(dest.center,d.center)
  const route=road.connection?cityPath(city,v,road.start).concat(road.path.slice(1)):pedestrian(road)?cityPath(city,v,road.end):cityPath(city,v,road.start).concat(road.path.slice(1))
  return arriveDistrict(v,road,route,offset)
}
function arriveDistrict(v:Visit,road:CityRoad,route:Point[],offset:Point){
  v.path=route.map(p=>delta(p,offset))
  v.at=delta(road.end,offset);v.district=road.to;v.via=road.kind
  return road
}
export function walkCity(city:Atlas,v:Visit,to:Point){
  const path=cityPath(city,v,to),at=path.at(-1)!
  if(!v.owner){
    const d=block(city,v.district)
    if(city.compiledV4||Math.abs(at.x)>d.width/2||Math.abs(at.z)>d.depth/2){
      const road=localRoads(city,d).find(r=>pedestrian(r)&&position(r.end)===position(at))
      if(road&&d.adj.includes(road.to))return arriveDistrict(v,road,path,delta(block(city,road.to).center,d.center))
    }
  }
  v.path=path;v.at=at
  if(path.some(p=>p.y!==at.y))v.via='stairs'
}
export function cityGateways(city:Atlas,d:Block){
  return city.gates.filter(g=>g.district===d.id).map(g=>({...g,at:cityThreshold(d,g),
    cityId:city.id,architectureStyle:city.architectureStyle,interiorTheme:d.role,
    landmarkModel:cityFronts(city,d).doors.find(x=>x.id===g.building)?.landmarkModel??'mdl.'+d.id}))
}
