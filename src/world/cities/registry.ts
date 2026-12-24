import { readFileSync } from 'node:fs'
import { hookIdForBuilding, hookIdForDistrict, hookIdForProperty, hookIdForRoom, isValidId, mergeContentPack,
  type CityBlueprint, type ContentExtensionPack, type NationDef, type WorldRegistry } from '../contracts.ts'
import { layouts } from './v4/index.ts'
import { compileCity, surfaceOwners, type CheckedSpace } from '../space3d/compile.ts'
import { legacyDoors } from '../space3d/legacy.ts'
import { area, pointInRing, unionRings } from '../space3d/polygon.ts'
import { outlineOf } from '../space3d/projection.ts'
import { fingerprintHash } from '../space3d/fingerprint.ts'
import { extendDistrict } from '../planning.ts'
import { addShopLot } from '../annex.ts'
import type { CityLayoutV4, CompiledCityV4, V3 } from '../space3d/types.ts'
import { cityFronts } from '../doors.ts'
import { cityRoad, connectGrid, settlementGrid } from '../town-layout.ts'
import { settlementData } from './templates.ts'
import { foot, invariant, type Atlas } from './types.ts'

const read=<T>(file:string):T=>JSON.parse(readFileSync(new URL('./'+file,import.meta.url),'utf8')) as T
export const cityManifest=read<{version:number;cities:{id:string;file:string;module:string}[]}>('manifest.json')
const cities=cityManifest.cities.map(({id,file})=>{
  invariant(isValidId(id)&&file===id+'.json','城市清单的文件名应与城市 ID 一致。')
  const data=read<Atlas>(file)
  invariant(data.id===id,'城市清单与蓝图编号不符。')
  return data
})
export const defaultS4Pack:ContentExtensionPack={
  format:'soul-v2-pack/1',id:'s4.cities',name:'索兰聚落与自治领',version:cityManifest.version,
  nations:read<NationDef[]>('nations.json'),cities,settlementTemplates:settlementData.cultures
}
export function registerS4(reg:WorldRegistry){
  return mergeContentPack(reg,defaultS4Pack)
}
export function cityHooks(city:CityBlueprint){
  return [...city.districts.map(d=>hookIdForDistrict(d.id)),
    ...city.buildings.flatMap(b=>[hookIdForBuilding(b.id),...b.subHooks??[],...(b.rooms??[]).map(hookIdForRoom)]),
    ...city.properties.flatMap(p=>[hookIdForProperty(p.id),...p.rooms.map(hookIdForRoom)])]
}
export function starts(reg:WorldRegistry){
  return [...reg.cities.values()].filter(c=>!c.retired&&!(c as Atlas).generated&&c.districts.length)
    .map(c=>({id:c.id,name:c.name,alias:c.alias,nation:c.nationId,climate:c.climate,entry:(c as Atlas).entry??c.districts[0]!.id}))
}

// 允许扩展包提供最小契约。没有米制布点的新聚落按街网生成，不会覆盖预装城手排的坐标。
export function legacyAtlas(reg:WorldRegistry,id:string):Atlas{
  const source=reg.cities.get(id) as Atlas|undefined
  invariant(source&&!source.retired&&source.districts.length,'没有可进入的聚落。')
  const city:Atlas={...source,entry:source.entry??source.districts[0]!.id,
    architectureStyle:source.architectureStyle??source.climate,
    districts:structuredClone(source.districts),buildings:structuredClone(source.buildings),
    properties:structuredClone(source.properties.map(p=>reg.properties.get(p.id)??p))}
  delete city.compiledV4
  if(!city.roads||city.districts.some(d=>!d.center)){
    const grid=settlementGrid('ring',city.districts.length,()=>0)
    city.districts=city.districts.map((d,i)=>({...d,center:d.center??foot(grid[i]!.x,6*d.level,grid[i]!.z),
      width:d.width??96,depth:d.depth??48,adj:[],verticalLinks:[]}))
    city.roads=connectGrid(city.districts,'ring')
  }
  return city
}

// 编译结果含函数，绝不放入 WorldRegistry、Locality 或存档。跨读档按完整布局和扩建增量区分。
const compiledCache=new Map<string,CompiledCityV4>()
function expanded(city:Atlas,layout:CityLayoutV4){
  const districts={...layout.districts},roads=layout.roads.slice()
  let border=layout.civilization
  for(const d of city.districts){
    if(districts[d.id])continue
    const r=city.roads.find(r=>r.to===d.id)
    const parent=r&&districts[r.from]
    if(!parent||!d.id.includes('.d.new_'))continue
    const prev=city.districts.find(p=>p.id===parent.id)!
    const dx=d.center.x-(d.layoutV4?parent.origin.x:prev.center.x)
    const dz=d.center.z-(d.layoutV4?parent.origin.z:prev.center.z)
    const axis=d.layoutV4?.spawn.facing
    const x=axis!==undefined?Math.round(Math.sin(axis)):Math.abs(dx)>=Math.abs(dz)?Math.sign(dx):0
    const z=axis!==undefined?Math.round(Math.cos(axis)):x?0:Math.sign(dz)
    const next=extendDistrict(parent,d.id,x,z)
    districts[d.id]=d.layoutV4??next.layout
    roads.push(next.connection)
    const {from,to,width}=next.connection
    if(border?.length&&pointInRing(from.at,border)){
      const start={x:from.at.x-x,z:from.at.z-z}
      const lane=width/2
      const x0=Math.min(start.x,to.at.x)-lane,x1=Math.max(start.x,to.at.x)+lane
      const z0=Math.min(start.z,to.at.z)-lane,z1=Math.max(start.z,to.at.z)+lane
      const local=districts[d.id]!
      const cityEdge=outlineOf(local).map(p=>({x:p.x+local.origin.x,z:p.z+local.origin.z}))
      border=unionRings([border,[{x:x0,z:z0},{x:x1,z:z0},{x:x1,z:z1},{x:x0,z:z1}],cityEdge])[0]??border
    }
  }
  for(const b of city.buildings){
    const d=districts[b.district]
    if(d&&b.addition&&!d.lots.some(l=>l.owner===b.id))
      districts[d.id]=addShopLot(d,b.id,b.lotV4)
  }
  return {...layout,districts,roads,...(border&&{civilization:border})}
}
export function applyLayout(city:Atlas,layout:CityLayoutV4):Atlas{
  const extra=city.districts.filter(d=>!layout.districts[d.id])
  const additions=city.buildings.filter(b=>b.addition)
  const revision=fingerprintHash([extra,additions,city.districts.map(d=>d.id),city.gates,
    city.buildings.map(b=>[b.id,b.district,b.interior,b.subHooks]),city.properties.map(p=>[p.id,p.district])])
  const key=city.id+'/'+layout.layoutVersion+'/'+(layout===layouts[city.id]?'static':fingerprintHash(layout))+'/'+revision
  let compiled=compiledCache.get(key)
  if(!compiled){
    compiled=compileCity(city,expanded(city,layout))
    const old:Record<string,V3>={}
    if(!city.generated&&!city.compiledV4){
      for(const d of city.districts){
        if(!layout.districts[d.id])continue
        const base={...city,buildings:city.buildings.filter(b=>!b.addition||!b.lotV4)}
        for(const f of cityFronts(base,d).doors)if(f.door)old[f.id]=f.door.outside
      }
    }
    compiled.layout.legacy=legacyDoors(compiled,old)
    compiledCache.set(key,compiled)
    if(compiledCache.size>24)compiledCache.delete(compiledCache.keys().next().value!)
  }
  const owners=surfaceOwners(compiled.layout)
  const roads=compiled.roads.map(c=>{
    const from=owners.get(c.from.surface)!,to=owners.get(c.to.surface)!
    const old=city.roads.find(r=>r.from===from&&r.to===to||r.from===to&&r.to===from)
    return {from,to,connectionId:c.id,width:c.width,kind:c.machine?.kind==='rail'&&old?.kind==='tram'?'tram':c.steps?'stairs':c.kind}
  })
  const districts=city.districts.map(d=>{
    const space=compiled.districts[d.id]!,{min,max}=space.bounds
    const adj=[...new Set(roads.flatMap((r,i)=>r.from===d.id?[r.to]:r.to===d.id&&!compiled.roads[i]!.oneWay?[r.from]:[]))]
    return {...d,center:{...space.layout.origin},width:max.x-min.x,depth:max.z-min.z,adj,
      layoutV4:space.layout}
  })
  return {...city,layoutVersion:4,layoutV4:compiled.layout,compiledV4:compiled,roads,districts}
}
export function atlas(reg:WorldRegistry,id:string):Atlas{
  const city=legacyAtlas(reg,id)
  const layout=city.generated?(('lotVersion' in city&&city.lotVersion===2)?city.layoutV4:undefined):
    layouts[id]??city.layoutV4
  return layout?applyLayout(city,layout):city
}

// 1366×840 正常街景镜头的单屏实测参数（与 web/world/geometry.js street depth=15.0、elevation=0.50 及 #stage 956×718 视口一致）。
export const STREET_VIEW_WIDTH_1366 = 19.97
export const STREET_VIEW_AREA_1366 = 625

export interface DistrictMetrics {
  id: string
  grossArea: number
  builtArea: number
  builtRatio: number
  walkableArea: number
  measuredScreens: number
  maxEmptyGap: number
  enterableCount: number
  infillCount: number
}

// 按实际可走格 BFS 与建筑/连续街屋占地实测每区段的覆盖率、空铺跨度与屏数，彻底取代写死 screens。
export function measuredDistrictMetrics(city: Atlas, d: Atlas['districts'][number]): DistrictMetrics {
  const space=city.compiledV4?.districts[d.id] as CheckedSpace|undefined
  if(space){
    const {lots,surfaces}=space.layout
    const grossArea=surfaces.reduce((sum,s)=>sum+Math.abs(area(s.outline))-s.holes.reduce((n,h)=>n+Math.abs(area(h)),0),0)
    const builtArea=lots.reduce((sum,l)=>sum+Math.abs(area(l.footprint)),0)
    const ids=new Set(surfaces.map(s=>s.id))
    const walkableArea=space.nav.nodes.filter(n=>ids.has(n.surface)&&Number.isInteger(n.at.x)&&Number.isInteger(n.at.z)).length
    return {id:d.id,grossArea,builtArea,builtRatio:builtArea/(builtArea+walkableArea||1),walkableArea,
      measuredScreens:walkableArea/STREET_VIEW_AREA_1366,maxEmptyGap:space.maxEmptyGap,
      enterableCount:lots.filter(l=>l.door||l.service).length,infillCount:lots.filter(l=>l.owner.includes('.infill.')).length}
  }
  const fronts = cityFronts(city, d)
  const neckArea = d.neck ? Math.min(d.width, d.neck.halfLength * 2) * Math.max(0, d.depth - d.neck.halfWidth * 2) : 0
  const grossArea = d.width * d.depth - neckArea
  const solids = [...fronts.doors.map(b => b.solid), ...fronts.infill.map(b => b.solid)]
    .filter((b): b is NonNullable<typeof b> => !!b)
  // 裁剪到区段平面内的实际构筑物占地（并统计沿街连续遮挡，避免超一屏空铺地）
  const halfW = d.width / 2, halfD = d.depth / 2
  const rectArea = (b: { x: number; z: number; width: number; depth: number }) => {
    const x0 = Math.max(-halfW, b.x - b.width / 2), x1 = Math.min(halfW, b.x + b.width / 2)
    const z0 = Math.max(-halfD, b.z - b.depth / 2), z1 = Math.min(halfD, b.z + b.depth / 2)
    return Math.max(0, x1 - x0) * Math.max(0, z1 - z0)
  }
  const builtArea = solids.reduce((sum, b) => sum + rectArea(b), 0)
  const builtRatio = grossArea > 0 ? builtArea / grossArea : 0
  // 实测从 (0,0,0) 出发的 BFS 可走整米格数（加上高架停靠廊台面积），与 cityPath 共用完全一致的合法判定
  const valid = (x: number, z: number) =>
    Math.abs(x) <= halfW && Math.abs(z) <= halfD &&
    !(d.neck && Math.abs(x) < d.neck.halfLength && Math.abs(z) > d.neck.halfWidth) &&
    !solids.some(b => Math.abs(x - b.x) < b.width / 2 && Math.abs(z - b.z) < b.depth / 2)
  const seen = new Set<string>(['0,0'])
  const queue: [number, number][] = [[0, 0]]
  for (let head = 0; head < queue.length; head++) {
    const [x, z] = queue[head]!
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const nx = x + dx, nz = z + dz
      const k = nx + ',' + nz
      if (!seen.has(k) && valid(nx, nz)) { seen.add(k); queue.push([nx, nz]) }
    }
  }
  const galleryArea = (d.stops?.filter(y => y !== 0).length ?? 0) * 28 * 6
  const walkableArea = seen.size + galleryArea
  // 统计南北两侧沿街最大连续无建筑空铺跨度（米）
  let maxEmptyGap = 0
  for (const side of [-1, 1] as const) {
    const intervals = solids
      .filter(b => Math.sign(b.z) === side)
      .map(b => [Math.max(-halfW, b.x - b.width / 2), Math.min(halfW, b.x + b.width / 2)] as [number, number])
      .sort((a, b) => a[0] - b[0])
    let cursor = -halfW
    for (const [a, b] of intervals) {
      // 扣除河口桥颈本身（非陆地铺面）
      let gap = Math.max(0, a - cursor)
      if (d.neck) {
        const ov = Math.max(0, Math.min(a, d.neck.halfLength) - Math.max(cursor, -d.neck.halfLength))
        gap = Math.max(0, gap - ov)
      }
      if (gap > maxEmptyGap) maxEmptyGap = gap
      cursor = Math.max(cursor, b)
    }
    let tail = Math.max(0, halfW - cursor)
    if (d.neck) {
      const ov = Math.max(0, Math.min(halfW, d.neck.halfLength) - Math.max(cursor, -d.neck.halfLength))
      tail = Math.max(0, tail - ov)
    }
    if (tail > maxEmptyGap) maxEmptyGap = tail
  }
  const enterableCount = fronts.doors.filter(a => a.door !== null || a.facilities.length > 0).length
  return {
    id: d.id,
    grossArea,
    builtArea,
    builtRatio,
    walkableArea,
    measuredScreens: walkableArea / STREET_VIEW_AREA_1366,
    maxEmptyGap,
    enterableCount,
    infillCount: fronts.infill.length,
  }
}

// 进入时按实际几何把承载面、双向接缝、交通净宽及门牌同时纳入校验。
export function validateAtlas(city:Atlas){
  if(!city.compiledV4&&city.layoutV4)city=applyLayout(city,city.layoutV4)
  const ids=new Set<string>()
  for(const item of [...city.districts,...city.buildings,...city.properties,...city.gates]){
    invariant(isValidId(item.id)&&!ids.has(item.id),'街区或门牌编号冲突。')
    ids.add(item.id)
  }
  const graph=new Map(city.districts.map(d=>[d.id,new Set<string>()]))
  for(const r of city.roads){
    const edge=cityRoad(city,r)
    invariant(edge.path.every(p=>[p.x,p.y,p.z].every(Number.isFinite)),'通路标高无效。')
    graph.get(r.from)!.add(r.to)
    if(!edge.connection?.oneWay)graph.get(r.to)!.add(r.from)
  }
  const seen=new Set([city.entry])
  for(const key of seen)for(const near of graph.get(key)??[])seen.add(near)
  for(const d of city.districts){
    invariant(seen.has(d.id)&&graph.get(d.id)!.size===d.adj.length&&d.adj.every(a=>graph.get(d.id)!.has(a)),
      '街口缺少可返回的通道。')
    if(city.compiledV4)continue
    const fronts=cityFronts(city,d)
    const allSolids=[...fronts.doors.map(a=>({id:a.id,solid:a.solid})),...fronts.infill.map(a=>({id:a.id,solid:a.solid}))]
    for(const a of allSolids){
      const b=a.solid
      if(!b)continue
      invariant(Math.abs(b.x)+b.width/2<=d.width/2,'建筑越出街面。')
      invariant(!allSolids.some(p=>p.id!==a.id&&p.solid&&Math.abs(b.x-p.solid.x)<(b.width+p.solid.width)/2&&Math.abs(b.z-p.solid.z)<(b.depth+p.solid.depth)/2),
        '街面房屋占地冲突。')
    }
  }
  invariant([...city.properties,...city.buildings].every(p=>graph.has(p.district)),'门牌没有通向本城街面。')
  return city
}
