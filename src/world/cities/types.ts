import type { CityBlueprint, District, Building, Property, StatData, V2State, CityRuleDef } from '../contracts.ts'
import type { Point, Side } from '../space.ts'

export type Road = { from:string; to:string; kind:string; width:number }
export type Block = District & {
  center:Point; width:number; depth:number; neck?:{halfLength:number;halfWidth:number}
  stops?:number[]; span?:number; frontier?:boolean
}
export type Parcel = Building & { structure?:boolean; basements?:number; interiorTheme?:string; activities?:string[] }
export type Gate = CityBlueprint['gates'][number] & { side?:Side|'sea'|'line'; offshoreMeters?:number }
export type Atlas = Omit<CityBlueprint,'districts'|'gates'|'buildings'> & {
  architectureStyle:string; entry:string; districts:Block[]; roads:Road[]; buildings:Parcel[]; gates:Gate[]
  generated?:boolean
  population:CityBlueprint['population'] & { lineages?:string[]; deities?:string[]; names?:string }
}
export type CrisisSeed = {id:string;name:string;pressure:string;problem:string;solution:string;relief:string;days:number}
export type Locality = {blueprint:Atlas;ruined:boolean;crisis:CrisisSeed;solved:boolean;origin:string;scale:string;layout:string;born:number}
export type DistrictAddition = {district:Block; road:Road}
export type Visit = {
  city:string; district:string; owner?:string; at:Point; path:Point[]; gate?:string
  // 只有下车端发生变化时重新定位。跨门路径绝不跨不同坐标系插值。
  outside?:boolean; via?:string; approach?:StatData['where']; previousPath?:Point[]
}
export type Journal = {
  tick:number; visit?:Visit; returnTo?:Visit; changes:Record<string, {streets:DistrictAddition[];shops:Building[]}>
  effects:Record<string,number>; decisions:Record<string,string>; temperature:number
}
export type Ledger = V2State & {
  pc?:StatData['pc']; pack?:StatData['pack']; time?:StatData['time']; where?:StatData['where']
  cities?:Journal; settlements?:{byId:Record<string,Locality>}
}
export type Owner = Parcel | Property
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
  return city.buildings.find(b=>b.id===id)??city.properties.find(p=>p.id===id)
}
export function invariant(condition:unknown,message:string):asserts condition {
  if(!condition) throw new Error(message)
}
