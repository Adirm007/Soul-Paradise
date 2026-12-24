// 用渲染器实际踏面复核主城。圆头包络对手绘错开、对接、并排的梯口会过报。
// 仅离线测试导出私有几何函数，不改变游戏模块或 GPU 状态。
import {registerHooks} from 'node:module'
import {readFileSync} from 'node:fs'
import {cross} from '../../src/world/space3d/polygon.ts'
import {translated} from '../../src/world/space3d/connection.ts'
import {localRoads} from '../../src/world/town.ts'
import {route,measure,crossing} from './road-clearance.mjs'
const skin=new URL('../../web/world/scene-assets/terrain-skin.js',import.meta.url)
const hooks=registerHooks({
  resolve(spec,ctx,next){
    return spec.endsWith('/three.module.js')?{shortCircuit:true,url:import.meta.resolve('three')}:next(spec,ctx)
  },
  load(url,ctx,next){
    if(url!==skin.href)return next(url,ctx)
    return {shortCircuit:true,format:'module',source:readFileSync(skin,'utf8')+'\nexport {routeRuns,walkFace,segments,railSpans,plinthBand}'}
  }
})
export const {routeRuns,walkFace,segments,railSpans,plinthBand,lotFrame}=await import(skin)
const {terrainPlan}=await import('../../web/world/scene-assets/layout.js')
hooks.deregister()

// Sutherland–Hodgman 裁出两踏面相交多边形。高差是仿射函数，极值在顶点。
function overlap(a,b){
  if(a.x1<=b.x0||b.x1<=a.x0||a.z1<=b.z0||b.z1<=a.z0)return
  let poly=a.ring
  for(const [i,p] of b.ring.entries()){
    const q=b.ring[(i+1)%3],out=[]
    for(const [j,u] of poly.entries()){
      const v=poly[(j+1)%poly.length],du=cross(p,q,u),dv=cross(p,q,v)
      if(du>=0)out.push(u)
      if((du<0)!==(dv<0)){
        const t=du/(du-dv)
        out.push({x:u.x+(v.x-u.x)*t,z:u.z+(v.z-u.z)*t})
      }
    }
    if(out.length<3)return
    poly=out
  }
  const area=poly.slice(2).reduce((n,p,i)=>n+Math.abs(cross(poly[0],poly[i+1],p))/2,0)
  if(area<1e-9)return
  const y=(f,p)=>f.a.y+f.gx*(p.x-f.a.x)+f.gz*(p.z-f.a.z)
  const dz=poly.map(p=>y(a,p)-y(b,p))
  const min=Math.max(0,Math.min(...dz),-Math.max(...dz))
  if(min>=2.56-1e-7)return
  return {min,max:Math.max(...dz.map(Math.abs)),area}
}
export function cityRoads(b){
  const l=b.compiledV4.layout,ds=Object.values(l.districts)
  // 跨区连接从两侧装配时，各自的转角、局部裁切点和站板都要检查。
  const pathsById=new Map()
  for(const district of b.districts){
    const d=l.districts[district.id],o=d.origin
    const plan=terrainPlan(d,localRoads(b,district),l.overview)
    const bed={walk:[],plan,borders:d.surfaces.flatMap(s=>[s.outline,...s.holes].flatMap(r=>segments(r,true)))}
    for(const c of plan.links){
      const item=pathsById.get(c.id)??{c,route:route(c,o),faces:[]}
      const start=bed.walk.length
      routeRuns(bed,c,b.id)
      for(const f of bed.walk.slice(start)){
        item.faces.push({...f,x0:f.x0+o.x,x1:f.x1+o.x,z0:f.z0+o.z,z1:f.z1+o.z,
          a:translated(f.a,o),ring:f.ring.map(p=>translated(p,o))})
      }
      pathsById.set(c.id,item)
    }
  }
  const paths=[...pathsById.values()]
  if(paths.length!==l.roads.length+ds.reduce((n,d)=>n+d.connections.length,0))throw Error(b.id+' 缺路')
  for(const p of paths)for(const key of ['x','z'])for(const i of [0,1]){
    const k=key+i
    p[k]=(i?Math.max:Math.min)(p.route[k],...p.faces.map(f=>f[k]))
  }
  const hits=[]
  for(const [i,a] of paths.entries())for(const b of paths.slice(0,i)){
    if(a.x1<=b.x0||b.x1<=a.x0||a.z1<=b.z0||b.z1<=a.z0)continue
    const kind=measure(a.route,b.route)
    let area=0,min=Infinity,max=0
    for(const u of a.faces)for(const v of b.faces){
      const r=overlap(u,v)
      if(r){area+=r.area;min=Math.min(min,r.min);max=Math.max(max,r.max)}
    }
    if(area||kind&&kind!=='overpass'){
      const common=[a.c.from,a.c.to].filter(p=>[b.c.from,b.c.to].some(q=>p.surface===q.surface))
      hits.push({a:a.c.id,b:b.c.id,kind,area,...(area?{min,max}:{}),crossing:crossing(a.route,b.route),common:common.map(e=>e.surface)})
    }
  }
  return {city:b.id,districts:ds.length,count:paths.length,hits}
}
