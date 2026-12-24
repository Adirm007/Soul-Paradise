import type { Atlas, Journal, Owner, Visit } from '../cities/types.ts'
import type { CompiledCityV4, DistrictSpace, LegacyMap, V3 } from './types.ts'
import { distance, pathOf, relative } from './connection.ts'

type InteriorRemap=(owner:Owner,p:V3)=>V3
export function legacyDoors(layout:CompiledCityV4,old:Record<string,V3>):LegacyMap{
  const {doors,anchors}=layout.layout.legacy
  const mapped={...doors}
  for(const d of Object.values(layout.districts))for(const l of d.layout.lots){
    if(!l.door||!old[l.owner])continue
    mapped[l.owner]={v3:old[l.owner]!,v4:l.door.outside,surface:l.door.surface}
  }
  return {doors:mapped,anchors}
}
function nearest(space:DistrictSpace,p:V3){
  const floor=new Set(space.layout.surfaces.map(s=>s.id))
  let result=space.layout.spawn.at,score=Infinity
  for(const n of space.nav.nodes){
    const q=n.at
    if(!floor.has(n.surface)||Math.abs(q.y-p.y)>1.5)continue
    const side=Number(p.z*q.z<0)+Number(p.x*q.x<0)
    const cost=distance(p,q)+side*128
    if(cost<score){score=cost;result=q}
  }
  return result
}
function atProgress(path:V3[],t:number){
  const d=path.map((p,i)=>i?distance(p,path[i-1]!):0)
  const total=d.reduce((s,n)=>s+n,0)
  let remaining=total*Math.min(1,Math.max(0,t))
  for(let i=1;i<path.length;i++){
    if(remaining<=d[i]!/2)return path[i-1]!
    remaining-=d[i]!
  }
  return path.at(-1)!
}
export function migrateVisit(visit:Visit,city:Atlas,mapRoom?:InteriorRemap):Visit{
  const compiled=city.compiledV4
  if(!compiled||visit.city!==city.id||visit.layoutVersion===4)return visit
  const space=compiled.districts[visit.district]
  if(!space)throw Error('旧档街区无法定位 '+visit.district)
  const {doors,anchors}=compiled.layout.legacy
  const v:Visit={...visit,path:[],layoutVersion:4}
  delete v.previousPath
  delete v.floor
  const d=space.layout
  const place=[...city.buildings,...city.properties].find(o=>o.id===v.owner)
  const doorOwner=v.owner??v.via?.replace(/\.door$/,'')
  const door=doorOwner?doors[doorOwner]:undefined
  const gate=d.gates.find(g=>g.gateId===v.gate)
  const anchor=(v.via&&anchors[v.via])||Object.values(anchors).find(({v3,v4})=>distance(v3,v.at)<.05&&
    ('surface' in v4?d.surfaces.some(s=>s.id===v4.surface):d.connections.some(c=>c.id===v4.connection)))
  if(v.owner&&!v.outside){
    if(!place)throw Error('旧档房间无法定位 '+v.owner)
    v.at=mapRoom&&v.roomVersion!==4?mapRoom(place,v.at):{...v.at}
    v.roomVersion=4
  }else{
    delete v.owner
    const match=door??Object.values(doors).find(a=>distance(a.v3,v.at)<.05&&d.surfaces.some(s=>s.id===a.surface))
    if(gate)v.at=gate.at
    else if(match&&d.surfaces.some(s=>s.id===match.surface)&&(visit.owner||distance(match.v3,v.at)<.1))v.at=match.v4
    else if(anchor&&'surface' in anchor.v4){
      const {surface,at}=anchor.v4
      v.at=space.walk(at)?.surface===surface?at:nearest(space,at)
    }
    else{
      const hint=anchor&&'connection' in anchor.v4?anchor.v4:undefined
      const id=hint?.connection??v.via
      const local=d.connections.find(c=>c.id===id)
      const road=compiled.roads.find(c=>c.id===id)
      const c=local??road
      if(c){
        const path=pathOf(c)
        const t=hint?.t??(v.path.length>1?Math.max(0,v.path.findIndex(p=>distance(p,v.at)<.05))/(v.path.length-1):0)
        const q=atProgress(path,t)
        v.at=local?q:relative(q,d.origin)
      }else v.at=nearest(space,v.at)
    }
  }
  v.at={...v.at}
  return v
}
// 先计算两个落点，再整体提交。读档投影传入浅副本，只有已接受的规则动作写回版本。
export function migrateJournal(j:Journal,city:Atlas,mapRoom?:InteriorRemap){
  if(!city.compiledV4||j.layout?.[city.id]===4)return true
  try{
    const map=(v?:Visit)=>v&&migrateVisit(v,city,mapRoom)
    const visit=map(j.visit),back=map(j.returnTo)
    if(visit&&visit!==j.visit&&j.visit){j.legacyVisit=structuredClone(j.visit);j.visit=visit}
    if(back&&back!==j.returnTo&&j.returnTo){j.legacyReturnTo=structuredClone(j.returnTo);j.returnTo=back}
    j.layout={...j.layout,[city.id]:4}
    if(j.layoutRollback?.[city.id])j.layoutRollback={...j.layoutRollback,[city.id]:false}
    return true
  }catch{
    j.layout={...j.layout,[city.id]:3}
    j.layoutRollback={...j.layoutRollback,[city.id]:true}
    return false
  }
}
export function rollbackLayout(j:Journal,cityId:string){
  if(j.legacyVisit?.city===cityId){j.visit=j.legacyVisit;delete j.legacyVisit}
  if(j.legacyReturnTo?.city===cityId){j.returnTo=j.legacyReturnTo;delete j.legacyReturnTo}
  j.layout={...j.layout,[cityId]:3}
  j.layoutRollback={...j.layoutRollback,[cityId]:true}
}
