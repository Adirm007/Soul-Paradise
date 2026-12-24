import { doorFits, doorway } from './components.ts';
import type { Region, Site } from './map.ts';
import { axis, fitsLinks, lift, type Barrier } from './passage.ts';
import { opposite, routesFrom, type Endpoint, type SceneRoute } from './scene.ts';
import { sectionFits, spaceSurfaces, validSpace } from './scene-space.ts';
import { located, streamFor } from './scene-surfaces.ts';
import { gate, navigation, ports, position, same, type Point, type Side, type Space } from './space.ts';
import { dimensions, margin, reach, settlementFronts } from './town-layout.ts';

const footOf=({x,y,z}:Point):Point=>({x,y,z});
const entry=(space:Space)=>space.decks.find(d=>d.id==='entry')!;
const occupied=(space:Space,p:Point)=>Object.values(space.portals??{}).some(q=>same(p,q.foot));
const conflict=(a:Barrier,b:Barrier)=>Math.abs(a.x-b.x)<(a.width+b.width)/2 &&
  Math.abs(a.z-b.z)<(a.depth+b.depth)/2 && (a.y-b.y)*lift<b.height && (b.y-a.y)*lift<a.height;

function reserve(space:Space,id:string,side:Side,foot:Point) {
  (space.portals??={})[id]={deck:'entry',foot:footOf(foot),facing:opposite[side]};
}

// 共边两端偏移取反。折返梯在门槛正切的正侧上行，车道从负侧让开转台与栏杆。
export function streetMouths(map:Region,route:SceneRoute) {
  const {a,b}=route,left=map.sites[a.site]!.space,right=map.sites[b.site]!.space;
  const offset=ports(left,'entry').includes(a.side)?-3:ports(right,'entry').includes(b.side)?3:0;
  reserve(left,route.id,a.side,margin(entry(left),a.side,offset));
  reserve(right,route.id,b.side,margin(entry(right),b.side,-offset));
}

// 普通边界也要逐号记住来路。野地重排时由该次布局重新分配，不向未进入的地块写回坐标。
export function boundaryMouth(site:Site,route:SceneRoute,end:Endpoint) {
  const {space}=site,d=entry(space);
  if (!d) return false;
  const side=end.side,tiles=navigation(space);
  const candidates=ports(space,d.id).includes(side)?[-3,-2,3,2]:[0,-2,2,-3,3];
  const foot=candidates.map(k=>margin(d,side,k)).find(p=>!occupied(space,p) && tiles?.get(position(p))?.deck===d.id);
  if (!foot) return false;
  reserve(space,route.id,side,foot);
  return true;
}

// 房屋四面墙由装配端展开。街侧实体进深从门斗后缘起算，不能拿它占用已有的路面、楼梯或邻段。
// 门斗内保留完整扫区。墙体底面和檐面分别参与碰撞、遮雨，不把开门状态复制到任一端。
function shopfront(space:Space,foot:Point,side:Side) {
  const depth=2.64;
  const body:Barrier={...located(foot,side,0,2.06+depth/2),...dimensions(side,3.2,depth),kind:'wall',height:3.02};
  if (!fitsLinks(space.links,[body]) || space.barriers?.some(b=>conflict(b,body))) return false;
  (space.barriers??=[]).push(body);
  (space.covers??=[]).push({...located(foot,side,0,-.17),y:foot.y+9,
    ...dimensions(side,3.2,1.9),kind:'eave'});
  return true;
}

export function doorsFit(map:Region,id:string) {
  const {space}=map.sites[id]!;
  const seen:Barrier[]=[];
  for (const {route,from} of routesFrom(map,id)) {
    const portal=space.portals?.[route.id];
    if (route.kind!=='door' || !portal?.facing) continue;
    const d=space.decks.find(d=>d.id===portal.deck),side=from.side;
    if (!d || opposite[portal.facing]!==side) return false;
    const anchor=margin(d,side);
    if (portal.foot.y!==anchor.y || (axis[side][0]?portal.foot.x!==anchor.x:portal.foot.z!==anchor.z)) return false;
    const door=doorway({...route,gate:portal.foot,side},d,portal.foot);
    if (!doorFits(space,door) || !fitsLinks(space.links,[door.envelope])) return false;
    const b=door.envelope;
    if (seen.some(other=>conflict(other,b)) || space.barriers?.some(other=>conflict(other,b))) return false;
    seen.push(b);
  }
  return true;
}

// 试装门址和扩建通用这一条复核。校验以候选区段覆盖索引，不在预览中替换原物件。
export function roomFits(map:Region,site:Site,space:Space) {
  const candidate={...map,sites:{...map.sites,[site.id]:{...site,space}}};
  const water=streamFor(space);
  if (water && spaceSurfaces(space).some(p=>p.y<water.crossing.y &&
    Math.abs(p.x-water.x)<(p.width+water.width)/2 && Math.abs(p.z-water.z)<(p.depth+water.depth)/2)) return false;
  return validSpace(space) && doorsFit(candidate,site.id) && sectionFits(candidate,site.id);
}

function mount(map:Region,route:SceneRoute,end:Endpoint) {
  const site=map.sites[end.site]!,space=site.space,d=entry(space);
  const {side}=end,town=site.kind==='town';
  const along=reach(d,axis[side][0]?'north':'west');
  const offsets=ports(space,d.id).includes(side)?[-3,-2,-4]:[0,-2,2,-3,3,-4,4];
  const options=offsets.filter(n=>Math.abs(n)<along).map(n=>margin(d,side,n));
  if (!town && d.entrance===side) options.unshift(footOf(gate(space,side)));
  const tiles=navigation(space);
  for (const p of options) {
    if (occupied(space,p) || tiles?.get(position(p))?.deck!==d.id) continue;
    const next:Space={...space,portals:{...space.portals}};
    reserve(next,route.id,side,p);
    if (town) {
      next.barriers=[...(space.barriers??[])];
      next.covers=[...(space.covers??[])];
      if (!shopfront(next,p,side)) continue;
    }
    if (!roomFits(map,site,next)) continue;
    site.space=next;
    return true;
  }
  return false;
}

// 两个落点按同一门号成对提交。候选失败时连第一侧临时增加的檐面也一起退回。
export function bindDoor(map:Region,route:SceneRoute) {
  if (route.kind!=='door') return false;
  const left=map.sites[route.a.site]!,right=map.sites[route.b.site]!;
  if (left.space.portals?.[route.id] || right.space.portals?.[route.id]) return false;
  const before=left.space;
  if (!mount(map,route,route.a)) return false;
  if (mount(map,route,route.b)) return true;
  left.space=before;
  return false;
}

import type { Atlas, Block, Gate, Owner } from './cities/types.ts'
import { foot, invariant } from './cities/types.ts'
import { hookIdForBuilding, hookIdForDistrict, hookIdForProperty, primaryRoomId } from './contracts.ts'
import { interiorEntrance } from './interior.ts'

import { bounds2, lerp2 } from './space3d/polygon.ts'
import type { Lot } from './space3d/types.ts'

export function cityThreshold(d:Block,g:Gate) {
  const gate=d.layoutV4?.gates.find(v=>v.gateId===g.id)
  if(gate)return gate.at
  const [dx,dz]=axis[g.side==='line'||g.side==='sea'||!g.side?'south':g.side]
  return foot(dx*d.width/2,0,dz*d.depth/2)
}

export interface CityInfillLot {
  id: string;
  at: Point;
  yaw: number;
  solid: { x: number; z: number; width: number; depth: number };
  variant: number;
  stories: number;
  overlook?: boolean;
  lowFront?: boolean;
  lot?: Lot;
}

// 彩排与正式装配同用一份门牌。街面的门槛与独立内景的南门双向绑定。
// 沿街建筑贴近主街两侧形成商业级连续街面，空余地块由连续非可进街屋补齐，不留超一屏空铺地。
export function cityFronts(city:Atlas,d:Block) {
  const meta={cityId:city.id,district:d.id,architectureStyle:city.architectureStyle}
  const owners:Owner[]=[...city.buildings,...city.properties].filter(b=>b.district===d.id&&!b.retired)
    .sort((a,b)=>Number('addition' in a)-Number('addition' in b))
  const layout=city.compiledV4?.districts[d.id]?.layout
  if(layout){
    const solid=(l:Lot)=>{
      const {x0,x1,z0,z1}=bounds2(l.footprint)
      return {x:(x0+x1)/2,z:(z0+z1)/2,width:x1-x0,depth:z1-z0}
    }
    const facade=(l:Lot)=>{
      const a=l.footprint[l.facade.edge]!,b=l.footprint[(l.facade.edge+1)%l.footprint.length]!
      return {...lerp2(a,b,.5),y:l.base.y}
    }
    const doors=owners.map(place=>{
      const lot=layout.lots.find(l=>l.owner===place.id)
      invariant(lot,'缺少门牌地块 '+place.id)
      const home='tier' in place,portal=lot.door
      const at=portal?.threshold??lot.workface?.[0]?.front??layout.gates.find(g=>
        city.gates.some(v=>v.id===g.gateId&&v.building===place.id))?.at??layout.spawn.at
      const door=portal?{...portal,id:place.id+'.door',inside:interiorEntrance(place)}:null
      return {...meta,lot,id:place.id,name:place.name,landmarkModel:lot.hookId,at,yaw:lot.yaw,door,
        interiorTheme:home?place.name:place.interiorTheme??place.name,facilities:home?[]:place.facilities,
        solid:solid(lot),subHooks:home?[]:place.subHooks??[],shellKit:home?'shellResidence':place.shellKit}
    })
    const infill:CityInfillLot[]=layout.lots.filter(l=>l.owner.includes('.infill.')).map((lot,i)=>({
      lot,id:lot.owner,at:facade(lot),yaw:lot.yaw,stories:lot.stories,solid:solid(lot),variant:i%6}))
    const children=layout.lots.flatMap(l=>(l.subHooks??[]).map(h=>({...meta,at:h.at,yaw:h.yaw,landmarkModel:h.hookId})))
    const {cultureCityId,coreLandmark,townScale,squareModel}=city as import('./town-layout.ts').TownAtlas
    return {...meta,cultureCityId,coreLandmark,townScale,squareModel,landmarkModel:hookIdForDistrict(d.id),doors,infill,children}
  }
  const frontZ=d.span?7:d.depth>=52?9:8
  const xSlots=d.neck?[-26,-26,26,26,-42,-42,42,42]:[-14,14,14,-14,-34,34,34,-34]
  const solidWidth=d.neck?15:18
  const solidDepth=d.span?14:Math.min(16,Math.max(13,Math.floor(d.depth/2)-frontZ-1))
  const usedSlots=new Set<number>()
  let slot=0
  const doors=owners.map(place=>{
    const home='tier' in place,structure=!home&&place.structure
    const model=home?hookIdForProperty(place.id):hookIdForBuilding(place.id)
    const gate=city.gates.find(g=>g.district===d.id&&g.building===place.id)
    const n=slot,sign=n%2?1:-1
    // 每对地块左右错开，南北两面相向。区段调换建筑次序不会修改门号。
    const x=xSlots[n]
    invariant(structure||x!==undefined,'本街面已满，可从岔口增辟一段街。')
    const z=sign*frontZ
    const at=structure?(gate&&!d.neck?cityThreshold(d,gate):foot()):foot(x!,0,z)
    if(!structure){usedSlots.add(n);slot++}
    const homeOrShop=home||place.interior!=='none'
    // 模型锚在门槛。街上出入站在门前一格，避开门扇、立柱与最下一级踏步。
    const outside=structure?at:foot(at.x,at.y,at.z-sign)
    const door=homeOrShop?{id:place.id+'.door',outside,inside:interiorEntrance(place),room:primaryRoomId(place.id)}:null
    return {...meta,id:place.id,name:place.name,landmarkModel:model,interiorTheme:home?place.name:place.interiorTheme??place.name,
      at,yaw:structure?0:sign>0?Math.PI:0,door,facilities:home?[]:place.facilities,
      solid:structure?null:{x:at.x,z:z+sign*(solidDepth/2),width:solidWidth,depth:solidDepth},
      subHooks:home?[]:place.subHooks??[],shellKit:home?'shellResidence':place.shellKit}
  })
  // 连续非可进街屋：填补每段沿街空位；九桥外侧两角改为观峡桥亭 + 13 米敞口石栏，既保密度又露深谷与下层桥。
  let hash=2166136261
  for(const ch of d.id) hash=Math.imul(hash^ch.charCodeAt(0),16777619)
  const infill:CityInfillLot[]=[]
  for(let n=0;n<xSlots.length;n++){
    if(usedSlots.has(n)) continue
    const overlook=!!d.span && (n===6||n===7)
    const sign=n%2?1:-1
    const x=overlook?(xSlots[n]!>0?38:-38):xSlots[n]!
    const z=overlook?sign*(frontZ+3):sign*frontZ
    const w=overlook?12:solidWidth
    const dep=overlook?8:solidDepth
    const lowFront=!overlook && sign>0 && doors.some(dr=>dr.at.x===x && dr.at.z<0 && dr.door)
    const code=Math.imul(hash^(n+1)*2654435761,1597334677)>>>0
    infill.push({
      id:d.id+'.infill.'+n,
      at:foot(x,0,z),
      yaw:sign>0?Math.PI:0,
      solid:{x,z:z+sign*(dep/2),width:w,depth:dep},
      variant:code%6,
      stories:overlook||lowFront?1:d.span?2+(code%2):1+(code%3),
      ...(overlook?{overlook:true}:{}),
      ...(lowFront?{lowFront:true}:{})
    })
  }
  const children=city.buildings.flatMap(b=>(b.subHooks??[]).flatMap(model=>{
    const slug=model.split('.').at(-1)
    const gate=city.gates.find(g=>g.district===d.id&&g.side===slug&&g.building===b.id)
    const parent=doors.find(a=>a.id===b.id)
    const at=gate?cityThreshold(d,gate):d.span&&slug==='span'+d.span?foot():
      parent&&['track','car'].includes(slug!)?parent.at:null
    return at?[{...meta,landmarkModel:model,at,yaw:gate?
      ({north:Math.PI,south:0,east:Math.PI/2,west:-Math.PI/2} as Record<string,number>)[gate.side!]??0:parent?.yaw??0}]:[]
  }))
  const result={...meta,landmarkModel:hookIdForDistrict(d.id),doors,infill,children}
  return city.generated ? settlementFronts(city,d,result) : result
}
