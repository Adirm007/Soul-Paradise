import type { Atlas } from '../cities/types.ts'
import { hookIdForBuilding, hookIdForProperty, primaryRoomId } from '../contracts.ts'
import type { CityLayoutV4, CompiledCityV4, DistrictLayout, DistrictSpace, Ring, Surface, V3 } from './types.ts'
import { SCALE } from './scale.ts'
import { area, boundaryDistance, elevationAt, lerp2, onSurface, overlap, planar, pointInRing } from './polygon.ts'
import { checkedConnection, distance, relative, stopsOf } from './connection.ts'
import { buildNav, navAnchor, shortestPaths } from './nav.ts'
import { cityOverview } from './projection.ts'
import { fingerprintCity, fingerprintDistrict, fingerprintHash } from './fingerprint.ts'

function assert(value:unknown,reason:string):asserts value{
  if(!value)throw Error(reason)
}
function ring(r:Ring,id:string){
  assert(r.length>=3&&Math.abs(area(r))>1e-6&&r.every((p,i)=>Number.isFinite(p.x)&&Number.isFinite(p.z)&&
    planar(p,r.at(i-1)!)>1e-6),id+' · 多边形退化')
}
function unique(ids:string[],kind:string){
  assert(ids.length===new Set(ids).size,kind+' · 编号重复')
}
function support(s:Surface,surfaces:Surface[]){
  ring(s.outline,s.id)
  for(const h of s.holes){
    ring(h,s.id)
    assert(h.every(p=>pointInRing(p,s.outline)),s.id+' · 孔洞越界')
  }
  assert(s.edge.length===s.outline.length,s.id+' · 边处理数量不符')
  assert(s.outline.every(p=>Number.isFinite(elevationAt(s,p))),s.id+' · 高程无效')
  for(const [i,e] of s.edge.entries()){
    if(e.kind!=='retain'&&e.kind!=='skirt'&&e.kind!=='water')continue
    assert(e.drop>0&&Number.isFinite(e.drop),s.id+' · 边缘落差无效')
    const a=s.outline[i]!,b=s.outline[(i+1)%s.outline.length]!
    const sign=Math.sign(area(s.outline)),factor=.001*sign/planar(a,b)
    for(const t of [.1,.5,.9]){
      const p=lerp2(a,b,t),outside={x:p.x+(b.z-a.z)*factor,z:p.z+(a.x-b.x)*factor}
      const y=elevationAt(s,p),lower=surfaces.filter(o=>o!==s&&onSurface(o,outside))
        .map(o=>y-elevationAt(o,p)).filter(drop=>drop>SCALE.endpointTolerance)
      if(!lower.length)continue
      const gap=Math.min(...lower)
      assert(e.kind==='retain'?Math.abs(gap-e.drop)<=SCALE.endpointTolerance+1e-6:e.drop>=gap+.3-1e-6,
        s.id+' · 第 '+i+' 边落差 '+e.drop+' 与相邻高差 '+gap+' 不符')
    }
  }
}
// 对整张可达图的最短路径树累计连续空程。用街宽的一半作为沿街可见带，悬桥下的门不计入桥面。
export function maxBlankRun(space:DistrictSpace){
  const d=space.layout,origin=navAnchor(space,d.spawn.at).node
  const root=shortestPaths(space.nav,origin)
  const markers:V3[]=[...d.gates.map(g=>g.at),...d.framing.map(f=>f.at),
    ...d.connections.flatMap(c=>[c.from.at,c.to.at]),
    ...d.lots.flatMap(l=>[...(l.door?[l.door.outside]:[]),...(l.workface??[]).map(w=>w.front),
      ...(l.subHooks??[]).map(h=>h.at)])]
  const machines=new Set(d.connections.filter(c=>c.machine).map(c=>c.id))
  const lit=new Set<string>()
  for(const n of root.order){
    const p=n.at
    if(machines.has(n.surface)||markers.some(q=>Math.abs(q.y-p.y)<=SCALE.H&&planar(p,q)<=SCALE.mainStreetMax/2)||
      d.lots.some(l=>!l.door&&Math.abs(p.y-l.base.y)<=SCALE.H&&boundaryDistance(p,l.footprint)<=SCALE.mainStreetMax/2))
      lit.add(n.id)
  }
  // 从出生点和最远端双向测量，避免出生点把一条连续空街截成两个短段。
  let longest=0
  for(const {order,previous} of [root,shortestPaths(space.nav,root.order.at(-1)!)]){
    const runs=new Map<string,number>()
    for(const n of order){
      const prev=previous.get(n.id)
      const run=lit.has(n.id)||!prev?0:(runs.get(prev.id)??0)+distance(prev.at,n.at)
      runs.set(n.id,run);longest=Math.max(longest,run)
    }
  }
  return longest
}
export type CheckedSpace=DistrictSpace & {maxEmptyGap:number}
export function compileDistrict(input:DistrictLayout):CheckedSpace{
  const {id,surfaces,lots}=input
  assert(surfaces.length&&input.bands[0]===0,id+' · 缺少基准标高或地表')
  unique([...surfaces,...input.connections].map(s=>s.id),id)
  unique(lots.map(l=>l.owner),id)
  for(const s of surfaces)support(s,surfaces)
  for(const [i,l] of lots.entries()){
    ring(l.footprint,l.owner)
    for(const other of lots.slice(0,i)){
      const lo=Math.max(l.base.y-l.base.plinth,other.base.y-other.base.plinth)
      const hi=Math.min(l.base.y+Math.max(1,l.stories)*3,other.base.y+Math.max(1,other.stories)*3)
      assert(hi<=lo+1e-6||!overlap(l.footprint,other.footprint),l.owner+' · 占地冲突 '+other.owner)
    }
    for(const door of [...(l.door?[l.door]:[]),...l.extraDoors??[]]){
      const gap=planar(door.threshold,door.outside)
      assert(gap>=SCALE.doorOutsideMin-1e-6&&gap<=SCALE.doorOutsideMax+1e-6,l.owner+' · 门前净距无效')
    }
  }
  const connections=input.connections.map(c=>checkedConnection(c,surfaces,lots))
  const layout={...input,connections,fingerprint:fingerprintDistrict(input).macroHash}
  const space=buildNav(layout)
  for(const l of lots)for(const door of [...(l.door?[l.door]:[]),...l.extraDoors??[]]){
    const s=surfaces.find(s=>s.id===door.surface)!
    assert(space.walk(door.outside,s.layer)?.surface===door.surface,l.owner+' · 门外没有同层路面')
  }
  const maxEmptyGap=maxBlankRun(space)
  assert(maxEmptyGap<=SCALE.maxBlankRun+1e-6,id+' · 连续空段 '+maxEmptyGap.toFixed(2)+' m')
  return {...space,maxEmptyGap}
}

function inventory(city:Atlas,layout:CityLayoutV4){
  assert(city.id===layout.cityId&&layout.layoutVersion===4,'城号或布局版本不符')
  const ds=Object.values(layout.districts)
  assert(city.districts.length===ds.length&&city.districts.every(d=>layout.districts[d.id]?.id===d.id),city.id+' · 街区集合不符')
  const owners=[...city.buildings,...city.properties]
  const lots=ds.flatMap(d=>d.lots)
  unique(lots.map(l=>l.owner),city.id)
  const expected=new Set(owners.map(o=>o.id))
  for(const l of lots)assert(expected.has(l.owner)||l.owner.includes('.infill.'),l.owner+' · 未登记门牌')
  for(const o of owners){
    const l=layout.districts[o.district]?.lots.find(l=>l.owner===o.id)
    assert(l,o.id+' · 缺少地块')
    const home='tier' in o
    assert(l.hookId===(home?hookIdForProperty(o.id):hookIdForBuilding(o.id)),o.id+' · 挂点不匹配')
    if(home||o.interior!=='none')assert(l.door?.room===primaryRoomId(o.id),o.id+' · 主门房间缺失')
  }
  for(const block of city.districts){
    const d=layout.districts[block.id]!
    const stops=d.connections.flatMap(c=>c.machine?stopsOf(c,d.surfaces):[])
    for(const y of block.stops??[])assert(stops.some(e=>Math.abs(e.at.y-y)<.05),block.id+' · 缺少吊笼停靠层 '+y)
  }
  const existing=city.buildings.flatMap(b=>b.subHooks??[]).sort()
  const actual=lots.flatMap(l=>l.subHooks?.map(h=>h.hookId)??[]).sort()
  assert(JSON.stringify(existing)===JSON.stringify(actual),city.id+' · 子挂点集合不符')
  assert(city.gates.length===ds.reduce((n,d)=>n+d.gates.length,0)&&city.gates.every(g=>
    g.district&&layout.districts[g.district]?.gates.some(p=>p.gateId===g.id)),city.id+' · 城门集合不符')
}
export function surfaceOwners(layout:CityLayoutV4){
  const table=new Map<string,string>()
  for(const d of Object.values(layout.districts))for(const s of d.surfaces){
    assert(!table.has(s.id),s.id+' · 跨区地面重名')
    table.set(s.id,d.id)
  }
  return table
}
function globalSurface(s:Surface,origin:V3):Surface{
  const world=(r:Ring)=>r.map(p=>({x:p.x+origin.x,z:p.z+origin.z}))
  const e=s.elevation
  return {...s,outline:world(s.outline),holes:s.holes.map(world),
    ...(s.ceiling!==undefined&&{ceiling:s.ceiling+origin.y}),
    elevation:e.kind==='flat'?{...e,y:e.y+origin.y}:e.kind==='plane'?
      {...e,y0:e.y0+origin.y-origin.x*e.gx-origin.z*e.gz}:
      {...e,ys:Array.from(e.ys,y=>y+origin.y),...(e.origin&&{origin:world([e.origin])[0]!})}}
}
const districtCache=new WeakMap<DistrictLayout,{revision:string,space:CheckedSpace}>()
export function compileCity(city:Atlas,input:CityLayoutV4):CompiledCityV4{
  inventory(city,input)
  const owners=surfaceOwners(input),districts:Record<string,CheckedSpace>={}
  const graph=new Map<string,Set<string>>()
  for(const d of Object.values(input.districts)){
    const cached=districtCache.get(d),revision=fingerprintHash(d)
    const space=cached?.revision===revision?cached.space:compileDistrict(d)
    districtCache.set(d,{revision,space})
    districts[d.id]=space
    graph.set(d.id,new Set())
  }
  const all=Object.values(input.districts)
  const surfaces=all.flatMap(d=>d.surfaces.map(s=>globalSurface(s,d.origin)))
  const lots=all.flatMap(d=>d.lots.map(l=>({...l,base:{...l.base,y:l.base.y+d.origin.y},
    footprint:l.footprint.map(p=>({x:p.x+d.origin.x,z:p.z+d.origin.z}))})))
  unique(input.roads.map(c=>c.id),city.id)
  const roads=input.roads.map(c=>{
    const a=owners.get(c.from.surface),b=owners.get(c.to.surface)
    assert(a&&b&&a!==b,c.id+' · 道路两端必须分属已登记街区')
    graph.get(a)!.add(b)
    if(!c.oneWay)graph.get(b)!.add(a)
    const road=checkedConnection(c,surfaces,lots)
    for(const end of [road.from,road.to]){
      const space=districts[owners.get(end.surface)!]!
      navAnchor(space,relative(end.at,space.layout.origin))
    }
    return road
  })
  for(const source of graph.keys()){
    const seen=new Set([source])
    for(const id of seen)for(const next of graph.get(id)!)seen.add(next)
    assert(seen.size===graph.size,source+' · 城内道路无法往返')
  }
  const layout:CityLayoutV4={...input,roads,districts:Object.fromEntries(Object.entries(districts).map(([k,s])=>[k,s.layout]))}
  layout.overview=cityOverview(layout)
  return {cityId:city.id,layoutVersion:4,layout,districts,roads,fingerprint:fingerprintCity(layout)}
}
