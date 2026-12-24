// 与渲染侧 ShapeUtils 使用同一份 Earcut 实现，无 DOM 依赖。
// @ts-expect-error Three 的内部 JS 模块没有独立类型声明，在此限定调用接口。
import earcutJS from 'three/src/extras/lib/earcut.js'
import type { Ring, Surface, V2 } from './types.ts'

const earcut:(vertices:number[],holes:number[],dim:number)=>number[]=earcutJS
const EPS=1e-7
export const cross=(a:V2,b:V2,c:V2)=>(b.x-a.x)*(c.z-a.z)-(b.z-a.z)*(c.x-a.x)
export const lerp2=(a:V2,b:V2,t:number)=>({x:a.x+t*(b.x-a.x),z:a.z+t*(b.z-a.z)})
export const planar=(a:V2,b:V2)=>Math.hypot(b.x-a.x,b.z-a.z)
export const area=(r:Ring)=>r.reduce((s,p,i)=>s+p.x*r[(i+1)%r.length]!.z-p.z*r[(i+1)%r.length]!.x,0)/2

export function bounds2(r:Ring){
  let x0=Infinity,z0=Infinity,x1=-Infinity,z1=-Infinity
  for(const {x,z} of r){x0=Math.min(x0,x);x1=Math.max(x1,x);z0=Math.min(z0,z);z1=Math.max(z1,z)}
  return {x0,x1,z0,z1}
}
export function closestOnSegment(p:V2,a:V2,b:V2){
  const x=b.x-a.x,z=b.z-a.z
  return lerp2(a,b,Math.min(1,Math.max(0,((p.x-a.x)*x+(p.z-a.z)*z)/(x*x+z*z||1))))
}
export function boundaryDistance(p:V2,r:Ring){
  let min=Infinity
  for(let i=0,j=r.length-1;i<r.length;j=i++)min=Math.min(min,planar(p,closestOnSegment(p,r[j]!,r[i]!)))
  return min
}
export function pointInRing(p:V2,r:Ring,boundary=true){
  let inside=false
  for(let i=0,j=r.length-1;i<r.length;j=i++){
    const a=r[j]!,b=r[i]!
    if(Math.abs(cross(a,b,p))<EPS&&p.x>=Math.min(a.x,b.x)-EPS&&p.x<=Math.max(a.x,b.x)+EPS&&
       p.z>=Math.min(a.z,b.z)-EPS&&p.z<=Math.max(a.z,b.z)+EPS)return boundary
    if((a.z>p.z)!==(b.z>p.z)&&p.x<a.x+(b.x-a.x)*(p.z-a.z)/(b.z-a.z))inside=!inside
  }
  return inside
}
export function contains(p:V2,outline:Ring,holes:Ring[]=[]){
  return pointInRing(p,outline)&&!holes.some(h=>pointInRing(p,h))
}
export const onSurface=(s:Surface,p:V2)=>contains(p,s.outline,s.holes)

// 线段按所有相交点拆分。包含共线部分的两个端点，保留极窄巷和洞口。
function cuts(a:V2,b:V2,polygons:Ring[]){
  const ts=[0,1],dx=b.x-a.x,dz=b.z-a.z,len2=dx*dx+dz*dz
  if(!len2)return ts
  const push=(t:number)=>{if(t>EPS&&t<1-EPS)ts.push(t)}
  for(const r of polygons)for(let i=0,j=r.length-1;i<r.length;j=i++){
    const c=r[j]!,d=r[i]!
    const det=dx*(d.z-c.z)-dz*(d.x-c.x)
    if(Math.abs(det)<EPS){
      if(Math.abs(cross(a,b,c))<EPS)for(const p of [c,d])push(((p.x-a.x)*dx+(p.z-a.z)*dz)/len2)
    }else{
      const u=-cross(a,b,c)/det
      if(u>=-EPS&&u<=1+EPS)push(cross(c,d,a)/det)
    }
  }
  return ts.sort((a,b)=>a-b).filter((t,i,arr)=>!i||t-arr[i-1]!>EPS)
}
export function segmentEvery(a:V2,b:V2,rings:Ring[],ok:(p:V2)=>boolean){
  const ts=cuts(a,b,rings)
  for(let i=1;i<ts.length;i++)if(!ok(lerp2(a,b,(ts[i-1]!+ts[i]!)/2)))return false
  return true
}
// 仅共享墙线不计面积相交。
export function overlap(a:Ring,b:Ring){
  const interior=(r:Ring,s:Ring)=>r.some((p,i)=>pointInRing(p,s,false)||
    !segmentEvery(p,r[(i+1)%r.length]!,[s],q=>!pointInRing(q,s,false)))
  if(interior(a,b)||interior(b,a))return true
  return triangulate(a).some(([p,q,r])=>pointInRing(lerp2(lerp2(p,q,.5),r,1/3),b,false))
}
export function triangulate(outline:Ring,holes:Ring[]=[]):[V2,V2,V2][]{
  const vertices=outline.slice(),indices:number[]=[]
  for(const h of holes){indices.push(vertices.length);vertices.push(...h)}
  const order:number[]=earcut(vertices.flatMap(p=>[p.x,p.z]),indices,2)
  const result:[V2,V2,V2][]=[]
  for(let i=0;i<order.length;i+=3)result.push([vertices[order[i]!]!,vertices[order[i+1]!]!,vertices[order[i+2]!]!])
  return result
}
export function offsetRing(r:Ring,distance:number):Ring{
  const sign=Math.sign(area(r))
  function normal(a:V2,b:V2){
    const k=sign/(planar(a,b)||1)
    return {x:(b.z-a.z)*k,z:(a.x-b.x)*k}
  }
  return r.flatMap((p,i)=>{
    const u=normal(r.at(i-1)!,p),v=normal(p,r[(i+1)%r.length]!)
    const den=1+u.x*v.x+u.z*v.z
    if(den<.125)return [u,v].map(n=>({x:p.x+distance*n.x,z:p.z+distance*n.z}))
    return [{x:p.x+distance*(u.x+v.x)/den,z:p.z+distance*(u.z+v.z)/den}]
  })
}
export function clipGrid(outline:Ring,holes:Ring[]=[],step=1){
  if(!(step>0))throw Error('格距无效')
  const {x0,x1,z0,z1}=bounds2(outline),cells:Ring=[]
  for(let z=Math.ceil(z0/step);z<=z1/step;z++)for(let x=Math.ceil(x0/step);x<=x1/step;x++){
    const p={x:x*step,z:z*step}
    if(contains(p,outline,holes))cells.push(p)
  }
  return cells
}

// 沿并集外侧缝合边界。内缘反向，保留凹形码头、错台及跨水栈道的实际折角。
export function unionRings(polygons:Ring[]):Ring[]{
  const edges=new Map<string,Map<string,V2>>()
  const key=(p:V2)=>Math.round(p.x*1e6)+','+Math.round(p.z*1e6)
  const inside=(p:V2)=>polygons.some(r=>pointInRing(p,r,false))
  for(const r of polygons)for(let i=0,j=r.length-1;i<r.length;j=i++){
    const a=r[j]!,b=r[i]!,length=planar(a,b)
    if(length<EPS)continue
    const ts=cuts(a,b,polygons),x=(a.z-b.z)*1e-5/length,z=(b.x-a.x)*1e-5/length
    for(let k=1;k<ts.length;k++){
      const l=ts[k-1]!,h=ts[k]!,m=lerp2(a,b,(l+h)/2)
      const left=inside({x:m.x+x,z:m.z+z}),right=inside({x:m.x-x,z:m.z-z})
      if(left===right)continue
      const start=key(lerp2(a,b,left?l:h)),end=lerp2(a,b,left?h:l)
      const bucket=edges.get(start)??new Map<string,V2>()
      bucket.set(key(end),end);edges.set(start,bucket)
    }
  }
  const rings:Ring[]=[]
  for(const [start,bucket] of edges)while(bucket.size){
    let here=start
    const loop:Ring=[]
    do{
      const choices=edges.get(here),next=choices?.values().next().value
      if(!next)break
      loop.push(next);here=key(next);choices!.delete(here)
    }while(here!==start)
    if(here===start&&loop.length>=3)rings.push(loop)
  }
  return rings.sort((a,b)=>area(b)-area(a))
}
export function elevationAt(s:Surface,p:V2){
  const e=s.elevation
  if(e.kind==='flat')return e.y
  if(e.kind==='plane')return e.y0+e.gx*p.x+e.gz*p.z
  const {x0,z0,x1,z1}=bounds2(s.outline)
  const cols=e.cols??Math.ceil((x1-x0)/e.grid)+1,rows=e.rows??Math.ceil((z1-z0)/e.grid)+1
  const x=Math.max(0,Math.min(cols-1,(p.x-(e.origin?.x??x0))/e.grid))
  const z=Math.max(0,Math.min(rows-1,(p.z-(e.origin?.z??z0))/e.grid))
  const i=Math.floor(x),j=Math.floor(z)
  const line=(row:number)=>e.ys[row*cols+i]!*(1-x+i)+e.ys[row*cols+Math.min(cols-1,i+1)]!*(x-i)
  return line(j)*(1-z+j)+line(Math.min(rows-1,j+1))*(z-j)
}
