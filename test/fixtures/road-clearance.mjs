// 与运行时独立的连续检查。线段上的两个行程参数 u,v 各自落在 [0,1]。
// 段间高差是 u,v 的仿射函数。按净高裁出参数多边形，再投影到相对 xz，
// 检查原点到凸多边形的最短距离。含折角圆端、梯级、升降段与四方落台的外接圆。
import {translated,pathOf} from '../../src/world/space3d/connection.ts'
import {closestOnSegment,planar,cross} from '../../src/world/space3d/polygon.ts'
const zero={x:0,z:0},deck=.36
function grade(a,b,limit){
  const delta=(p,q)=>({x:p.x-q.x,z:p.z-q.z,y:p.y-q.y})
  let poly=[delta(a.p,b.p),delta(a.p,b.q),delta(a.q,b.q),delta(a.q,b.p)]
  for(const k of [1,-1]){
    const next=[]
    for(const [i,p] of poly.entries()){
      const q=poly[(i+1)%poly.length]
      if(p.y*k<limit)next.push(p)
      if((p.y*k<limit)!==(q.y*k<limit)){
        const u=(limit*k-p.y)/(q.y-p.y)
        next.push({x:p.x+u*(q.x-p.x),z:p.z+u*(q.z-p.z),y:k*limit})
      }
    }
    poly=next
  }
  if(!poly.length)return false
  const r=a.r+b.r-1e-7
  let pos=false,neg=false
  for(const [i,p] of poly.entries()){
    const q=poly[(i+1)%poly.length]
    if(planar(zero,closestOnSegment(zero,p,q))<r)return true
    const side=cross(p,q,zero)
    if(side>1e-9)pos=true
    if(side< -1e-9)neg=true
  }
  return pos!==neg
}
export function route(c,o){
  const at=p=>o?translated(p,o):p
  const segments=[],line=pathOf(c).map(at)
  function segment(p,q,r){
    segments.push({p,q,r,x0:Math.min(p.x,q.x)-r,x1:Math.max(p.x,q.x)+r,z0:Math.min(p.z,q.z)-r,z1:Math.max(p.z,q.z)+r})
  }
  for(let i=1;i<line.length;i++)segment(line[i-1],line[i],c.width/2)
  for(const {at:p,size} of c.landings??[])segment(at(p),at(p),Math.hypot(size.x,size.z)/2)
  const bound=(f,fun)=>fun(...segments.map(s=>s[f]))
  return {id:c.id,ends:[line[0],line.at(-1)],segments,x0:bound('x0',Math.min),x1:bound('x1',Math.max),
    z0:bound('z0',Math.min),z1:bound('z1',Math.max)}
}
const intersects=(a,b)=>a.x1>b.x0&&a.x0<b.x1&&a.z1>b.z0&&a.z0<b.z1
// 对滑索等不铺设实体路面的通路，仍要挡住净空不足的中线实交。
// 同一站上的出入口可以相接，不能以共享台面为由放过另一处交叉。
export function crossing(a,b){
  const same=(p,q)=>planar(p,q)<1e-6&&Math.abs(p.y-q.y)<1e-6
  for(const u of a.segments)for(const v of b.segments){
    if(!intersects(u,v))continue
    const joint=a.ends.find(p=>b.ends.some(q=>same(p,q))&&[u.p,u.q].some(q=>same(p,q))&&[v.p,v.q].some(q=>same(p,q)))
    if(joint){
      // 仅端点重合可接驳，同向且共线的两条引道从第一段就已重叠。
      const x=same(joint,u.p)?u.q:u.p,y=same(joint,v.p)?v.q:v.p
      const dot=(x.x-joint.x)*(y.x-joint.x)+(x.z-joint.z)*(y.z-joint.z)
      if(dot>1e-12&&Math.abs(cross(joint,x,y))<1e-10)return true
      continue
    }
    if(grade({...u,r:1e-6},{...v,r:1e-6},2.2+deck))return true
  }
  return false
}
export function measure(a,b){
  if(!intersects(a,b))return
  let covered=false
  for(const p of a.segments)for(const q of b.segments){
    if(!intersects(p,q)||!grade(p,q,1e4))continue
    covered=true
    if(grade(p,q,2.2+deck))return a.ends.some(p=>b.ends.some(q=>planar(p,q)<1e-6&&Math.abs(p.y-q.y)<1e-6))?'shared':'separate'
  }
  if(covered)return 'overpass'
}
