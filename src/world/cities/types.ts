import type { CityBlueprint, District, Building, Property, StatData, V2State, CityRuleDef } from '../contracts.ts'
import type { Point, Side } from '../space.ts'
import type { Connection, DistrictLayout, Lot, CityLayoutV4, CompiledCityV4, InteriorPlanV4 } from '../space3d/types.ts'

export type Road = { from:string; to:string; kind:string; width:number; connectionId?:string }
export type Block = District & {
  center:Point; width:number; depth:number; neck?:{halfLength:number;halfWidth:number}
  layoutV4?:DistrictLayout
  stops?:number[]; span?:number; frontier?:boolean
}
// 门牌只保存设计参数。实尺边界、墙段、操作面和梯级由 interior.ts 一次展开。
export type Archetype = 'shop'|'parlour'|'studio'|'stall'|'nave'|'quay'|'tower'|'forge'|'ward'|'cloister'|
  'exchange'|'gallery'|'archive'|'manor'|'court'|'lodge'|'theatre'|'ryokan'
export type StairKind = 'wing'|'elbow'|'return'
export type InteriorPlan = {
  archetype:Archetype; width:number; depth:number; mirror:boolean
  stair?:StairKind; stairX?:number; cellarX?:number; portalCenters?:number[]; names?:string[]
}
export type Bounds = {x0:number;x1:number;z0:number;z1:number}
export type RoomSurface = Bounds & {floor:number;y:number}
export type SubRoom = RoomSurface & {id:string;name:string;theme:string}
export type Aperture = {center:number;width:number;kind:'door'|'arch'|'screen'}
export type Partition = {
  id:string;floor:number;y:number;axis:'x'|'z';at:number;start:number;end:number
  thickness:number;height:number;openings:Aperture[]
}
export type RoomStair = {
  kind:StairKind|'cellar';width:number;from:number;to:number;path:Point[];runs:Bounds[]
}
export type RoomSolid = Point & {kind:'wall'|'fixture'|'zone';halfX:number;halfZ:number;source:string}
export type WorkFace = {at:Point;front:Point;roomId:string}
export type Interior = {
  id:string;model:string;archetype:Archetype;door:Point;clearance:number;shellKit?:string
  surfaces:RoomSurface[];subRooms:SubRoom[];corridors:SubRoom[];partitions:Partition[]
  stairs:RoomStair[];solids:RoomSolid[]
  zones:(WorkFace & {label:string;service:string})[];slots:(WorkFace & {index:number})[]
  planV4?:InteriorPlanV4
}
type InteriorDesign = {interiorPlan?:InteriorPlan;interiorTheme?:string;architectureStyle?:string}
export type Parcel = Building & InteriorDesign & {addition?:boolean;lotV4?:Lot;structure?:boolean;basements?:number;activities?:string[]}
export type Residence = Property & InteriorDesign
export type Gate = CityBlueprint['gates'][number] & { side?:Side|'sea'|'line'; offshoreMeters?:number }
export type Atlas = Omit<CityBlueprint,'districts'|'gates'|'buildings'|'properties'> & {
  architectureStyle:string; entry:string; districts:Block[]; roads:Road[]; buildings:Parcel[]; gates:Gate[]; properties:Residence[]
  generated?:boolean
  population:CityBlueprint['population'] & { lineages?:string[]; deities?:string[]; names?:string }
  layoutVersion?:number; layoutV4?:CityLayoutV4; compiledV4?:CompiledCityV4
}
export type CrisisSeed = {id:string;name:string;pressure:string;problem:string;solution:string;relief:string;days:number}
export type Locality = {
  blueprint:Atlas;ruined:boolean;crisis:CrisisSeed;solved:boolean;origin:string;scale:string;layout:string;born:number
  lotVersion?:number;layoutV4?:CityLayoutV4;fingerprint?:string
}
export type DistrictAddition = {district:Block; road:Road; connectionV4?:Connection}
export type Visit = {
  city:string; district:string; owner?:string; at:Point; path:Point[]; gate?:string
  // 只有下车端发生变化时重新定位。跨门路径绝不跨不同坐标系插值。
  layoutVersion?:number; floor?:number; roomVersion?:number
  outside?:boolean; via?:string; approach?:StatData['where']; previousPath?:Point[]
}
export type Journal = {
  tick:number; visit?:Visit; returnTo?:Visit; changes:Record<string, {streets:DistrictAddition[];shops:(Building & {lotV4?:Lot})[]}>
  effects:Record<string,number>; decisions:Record<string,string>; temperature:number
  layout?:Record<string,number>; legacyVisit?:Visit; legacyReturnTo?:Visit; layoutRollback?:Record<string,boolean>
}
export type Ledger = V2State & {
  pc?:StatData['pc']; pack?:StatData['pack']; time?:StatData['time']; where?:StatData['where']
  cities?:Journal; settlements?:{byId:Record<string,Locality>}
}
export type Owner = Parcel | Residence
export type Rule = CityRuleDef & {params:Record<string,unknown>}
export const foot = (x=0,y=0,z=0):Point=>({x,y,z})
export const add = (p:Point,q:Point)=>foot(p.x+q.x,p.y+q.y,p.z+q.z)
export const delta = (p:Point,q:Point)=>foot(p.x-q.x,p.y-q.y,p.z-q.z)
export const wrap = (n:number,mod:number)=>((n%mod)+mod)%mod
export const minuteOf = (city:CityBlueprint,tick:number)=>wrap(tick*30+city.clockOffsetMin,1440)
export const inWindow = (m:number,a:number,b:number)=>a<=b?m>=a&&m<b:m>=a||m<b
export const minute = (label:string)=>Number(label.split(':')[0])*60+Number(label.split(':')[1])
export const clock = (m:number)=>[Math.floor(m/60),m%60].map(v=>String(v).padStart(2,'0')).join(':')
export function block(city:Atlas,id:string){
  const district=city.districts.find(d=>d.id===id)
  if(!district) throw new Error('街区不在这份蓝图中。')
  return district
}
export function owner(city:Atlas,id?:string):Owner|undefined {
  const p=city.buildings.find(b=>b.id===id)??city.properties.find(p=>p.id===id)
  // 新聚落和扩建店铺只在城级保存建筑文化。补齐现场材质提示，保持存档原件不变。
  return p&&!p.architectureStyle?{...p,architectureStyle:city.architectureStyle}:p
}
export function invariant(condition:unknown,message:string):asserts condition {
  if(!condition) throw new Error(message)
}
