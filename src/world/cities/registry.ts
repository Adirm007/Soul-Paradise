import { readFileSync } from 'node:fs'
import { hookIdForBuilding, hookIdForDistrict, hookIdForProperty, hookIdForRoom, isValidId, mergeContentPack,
  type CityBlueprint, type ContentExtensionPack, type NationDef, type WorldRegistry } from '../contracts.ts'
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
export function atlas(reg:WorldRegistry,id:string):Atlas{
  const source=reg.cities.get(id) as Atlas|undefined
  invariant(source&&!source.retired&&source.districts.length,'没有可进入的聚落。')
  const city:Atlas={...source,entry:source.entry??source.districts[0]!.id,
    architectureStyle:source.architectureStyle??source.climate,
    properties:source.properties.map(p=>reg.properties.get(p.id)??p)}
  if(!city.roads||city.districts.some(d=>!d.center)){
    const grid=settlementGrid('ring',city.districts.length,()=>0)
    city.districts=city.districts.map((d,i)=>({...d,center:d.center??foot(grid[i]!.x,6*d.level,grid[i]!.z),
      width:d.width??96,depth:d.depth??48,adj:[],verticalLinks:[]}))
    city.roads=connectGrid(city.districts,'ring')
  }
  return city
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
  const ids=new Set<string>()
  for(const item of [...city.districts,...city.buildings,...city.properties,...city.gates]){
    invariant(isValidId(item.id)&&!ids.has(item.id),'街区或门牌编号冲突。')
    ids.add(item.id)
  }
  const graph=new Map(city.districts.map(d=>[d.id,new Set<string>()]))
  for(const r of city.roads){
    const edge=cityRoad(city,r)
    invariant(edge.path.every(p=>[p.x,p.y,p.z].every(Number.isFinite)),'通路标高无效。')
    graph.get(r.from)!.add(r.to);graph.get(r.to)!.add(r.from)
  }
  const seen=new Set([city.entry])
  for(const key of seen)for(const near of graph.get(key)??[])seen.add(near)
  for(const d of city.districts){
    invariant(seen.has(d.id)&&graph.get(d.id)!.size===d.adj.length&&d.adj.every(a=>graph.get(d.id)!.has(a)),
      '街口缺少可返回的通道。')
    const fronts=cityFronts(city,d)
    const allSolids=[...fronts.doors.map(a=>({id:a.id,solid:a.solid})),...fronts.infill.map(a=>({id:a.id,solid:a.solid}))]
    for(const a of allSolids){
      const b=a.solid
      if(!b)continue
      invariant(Math.abs(b.x)+b.width/2<=d.width/2&&Math.abs(b.z)-b.depth/2>=3,'街道净宽不足。')
      invariant(!allSolids.some(p=>p.id!==a.id&&p.solid&&Math.abs(b.x-p.solid.x)<(b.width+p.solid.width)/2&&Math.abs(b.z-p.solid.z)<(b.depth+p.solid.depth)/2),
        '街面房屋占地冲突。')
    }
  }
  invariant([...city.properties,...city.buildings].every(p=>graph.has(p.district)),'门牌没有通向本城街面。')
  return city
}
