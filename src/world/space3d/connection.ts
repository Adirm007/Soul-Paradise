import type { Connection, Lot, Surface, V2, V3 } from './types.ts'
import { SCALE } from './scale.ts'
import { boundaryDistance, closestOnSegment, elevationAt, lerp2, onSurface, planar, pointInRing } from './polygon.ts'

export const distance=(a:V3,b:V3)=>Math.hypot(b.x-a.x,b.y-a.y,b.z-a.z)
export const lerp=(a:V3,b:V3,t:number):V3=>({...lerp2(a,b,t),y:a.y+(b.y-a.y)*t})
export const translated=(p:V3,o:V3)=>({x:p.x+o.x,y:p.y+o.y,z:p.z+o.z})
export const relative=(p:V3,o:V3)=>({x:p.x-o.x,y:p.y-o.y,z:p.z-o.z})
export const pathLength=(ps:V3[])=>ps.reduce((n,p,i)=>i?n+distance(ps[i-1]!,p):0,0)
export function along(ps:V3[],fraction:number){
  let remaining=Math.min(1,Math.max(0,fraction))*pathLength(ps)
  for(let i=1;i<ps.length;i++){
    const a=ps[i-1]!,b=ps[i]!,len=distance(a,b)
    if(remaining<=len)return lerp(a,b,remaining/(len||1))
    remaining-=len
  }
  return ps.at(-1)!
}
export function samplePolyline(points:V3[],step:number=SCALE.maxArcSampleStep){
  if(!(step>0))throw Error('采样间距无效')
  const out=points.slice(0,1)
  for(let i=1;i<points.length;i++){
    const a=points[i-1]!,b=points[i]!,n=Math.ceil(distance(a,b)/Math.min(SCALE.maxArcSampleStep,step))
    for(let j=1;j<n;j++)out.push(lerp(a,b,j/n))
    if(n)out.push(b)
  }
  return out
}
export function sampleArc(center:V2,radius:number,start:number,sweep:number,y0:number,y1:number){
  const n=Math.max(1,Math.ceil(Math.hypot(radius*sweep,y1-y0)/SCALE.maxArcSampleStep))
  return Array.from({length:n+1},(_,i)=>{
    const angle=start+sweep*i/n
    return {x:center.x+radius*Math.cos(angle),z:center.z+radius*Math.sin(angle),y:y0+(y1-y0)*i/n}
  })
}
export function stepAnchors(line:V3[],steps:number){
  if(!Number.isInteger(steps)||steps<1||line.length<2)throw Error('梯级数无效')
  return Array.from({length:steps+1},(_,i)=>i===steps?line.at(-1)!:along(line,i/steps))
}
export const isCage=(c:Connection)=>c.machine?.kind==='cage'||c.machine?.kind==='winch'
export function stopsOf(c:Connection,surfaces:Surface[]){
  const ends=[c.from,c.to]
  if(!isCage(c))return ends
  for(const y of c.machine!.stops){
    if(ends.some(e=>Math.abs(e.at.y-y)<EPS))continue
    for(let i=1;i<c.centerline.length;i++){
      const a=c.centerline[i-1]!,b=c.centerline[i]!
      if(a.y===b.y||(y-a.y)*(y-b.y)>0)continue
      const at={...lerp(a,b,(y-a.y)/(b.y-a.y)),y}
      const s=surfaces.find(s=>Math.abs(elevationAt(s,at)-y)<EPS&&onSurface(s,at))
      if(s)ends.push({at,surface:s.id})
      break
    }
  }
  return ends
}
export const pathOf=(c:Connection)=>c.steps?.anchors??c.centerline
const flipped=<T>(xs:T[])=>xs.slice().reverse()
export function reverse(c:Connection):Connection{
  return {...c,from:c.to,to:c.from,centerline:flipped(c.centerline),
    ...(c.steps&&{steps:{...c.steps,anchors:flipped(c.steps.anchors)}}),
    ...(c.landings&&{landings:flipped(c.landings)}),
    ...(c.machine&&{machine:{...c.machine,stops:flipped(c.machine.stops)}})}
}
export function transformConnection(c:Connection,transform:(p:V3)=>V3):Connection{
  const endpoint=(e:Connection['from'])=>({...e,at:transform(e.at)})
  return {...c,from:endpoint(c.from),to:endpoint(c.to),centerline:c.centerline.map(transform),
    ...(c.machine&&{machine:{...c.machine,stops:c.machine.stops.map(y=>transform({...c.from.at,y}).y)}}),
    ...(c.steps&&{steps:{...c.steps,anchors:c.steps.anchors.map(transform)}}),
    ...(c.landings&&{landings:c.landings.map(l=>({...l,at:transform(l.at)}))})}
}
const EPS=1e-6
export function endpointFits(s:Surface,p:V3){
  return Math.abs(elevationAt(s,p)-p.y)<=SCALE.endpointTolerance+EPS&&
    [s.outline,...s.holes].some(r=>boundaryDistance(p,r)<=SCALE.endpointTolerance+EPS)
}
export function lotAt(l:Lot,p:V3,r=0,height:number=SCALE.H){
  return p.y+height>l.base.y-l.base.plinth+EPS&&p.y<l.base.y+Math.max(1,l.stories)*3-EPS&&
    (pointInRing(p,l.footprint)||r>0&&boundaryDistance(p,l.footprint)<r-EPS)
}
// 在已经通过容差检查后，消除导出舍入带来的悬空几厘米。门前/街面仍按原始轮廓校验。
function snapEndpoint(end:Connection['from'],s:Surface){
  if(onSurface(s,end.at))return end
  let best=s.outline[0]!
  for(const ring of [s.outline,...s.holes])for(const [i,a] of ring.entries()){
    const p=closestOnSegment(end.at,a,ring[(i+1)%ring.length]!)
    if(planar(p,end.at)<planar(best,end.at))best=p
  }
  return {surface:end.surface,at:{...best,y:elevationAt(s,best)}}
}
export function checkedConnection(c:Connection,surfaces:Surface[],lots:Lot[]=[]):Connection{
  const check=(ok:unknown,why:string)=>{if(!ok)throw Error(c.id+' · '+why)}
  check(c.width>0&&Number.isFinite(c.width)&&c.clearance>=SCALE.minStairHeadroom&&Number.isFinite(c.clearance),'净宽或净空不足')
  check(!c.oneWay||c.kind==='zipline','单向通路仅限滑索')
  for(const end of [c.from,c.to]){
    const surface=surfaces.find(s=>s.id===end.surface)
    check(surface&&endpointFits(surface,end.at),'端点偏离 '+end.surface+' 边或高程')
  }
  const anchored=(ps:V3[])=>ps.length>=2&&distance(ps[0]!,c.from.at)<=EPS&&distance(ps.at(-1)!,c.to.at)<=EPS&&
    ps.every(p=>[p.x,p.y,p.z].every(Number.isFinite))
  check(anchored(c.centerline),'折线首尾与端点不一致')
  if(['straight','arc','fan','dogleg','switchback','spiral','quaystep'].includes(c.kind)&&
    c.centerline.some(p=>Math.abs(p.y-c.from.at.y)>EPS))check(c.steps,'缺少逐级锚点')
  if(c.kind==='ramp')for(let i=1;i<c.centerline.length;i++){
    const a=c.centerline[i-1]!,b=c.centerline[i]!
    check(Math.abs(a.y-b.y)<=planar(a,b)*SCALE.maxWalkSlope+EPS,'坡度超过 1:8')
  }
  if(c.steps){
    const {anchors,riser,tread}=c.steps
    check(anchored(anchors),'踏级首尾未接入平台')
    check(riser>=SCALE.riserMin-EPS&&riser<=SCALE.riserMax+EPS&&
      tread>=SCALE.treadMin-EPS&&tread<=SCALE.treadMax+EPS,'踏高或踏深越界')
    let flight=0
    for(const l of c.landings??[])check(Math.min(l.size.x,l.size.z)>=SCALE.minLandingDepth-EPS,'转台过窄')
    for(let i=1;i<anchors.length;i++){
      const a=anchors[i-1]!,b=anchors[i]!,rise=Math.abs(b.y-a.y)
      if(rise>EPS){
        check(Math.abs(rise-riser)<=.005+EPS,'第 '+i+' 级踏高不符')
        const run=planar(a,b)
        check(run<=SCALE.treadMax+.01&&run>=SCALE.treadMin-.01,'第 '+i+' 级实测踏深不符')
        check(++flight<=SCALE.maxFlightSteps,'连续梯级超过 16 级')
      }
      if(c.landings?.some(l=>Math.abs(l.at.y-b.y)<.005&&Math.abs(l.at.x-b.x)<=l.size.x/2+EPS&&
        Math.abs(l.at.z-b.z)<=l.size.z/2+EPS))flight=0
    }
  }
  check(JSON.stringify(reverse(reverse(c)))===JSON.stringify(c),'通路逆变换不守恒')
  const from=snapEndpoint(c.from,surfaces.find(s=>s.id===c.from.surface)!)
  const to=snapEndpoint(c.to,surfaces.find(s=>s.id===c.to.surface)!)
  const aligned=(ps:V3[])=>[from.at,...ps.slice(1,-1),to.at]
  const centerline=samplePolyline(aligned(c.centerline))
  check(centerline.length>1,'连接件长度为零')
  for(const id of c.under??[])check(surfaces.some(s=>s.id===id),'下穿面不存在 '+id)
  const platforms=new Set(stopsOf(c,surfaces).map(e=>e.surface))
  // 端面为梯段本身的支承面。扫掠侧缘与中心线，桥下的有效净高仍须容纳角色。
  for(const [i,p] of centerline.entries()){
    const a=centerline[Math.max(0,i-1)]!,b=centerline[Math.min(centerline.length-1,i+1)]!
    const scale=(c.width/2-.001)/(planar(a,b)||1)
    for(const side of [-1,0,1]){
      const q={x:p.x+(b.z-a.z)*scale*side,y:p.y,z:p.z-(b.x-a.x)*scale*side}
      for(const s of surfaces){
        if(!onSurface(s,q))continue
        const dy=elevationAt(s,q)-p.y
        const landing=platforms.has(s.id)&&(c.machine||side!==0||boundaryDistance(p,s.outline)<=SCALE.endpointTolerance)
        if(dy>SCALE.endpointTolerance&&!landing){
          check(dy+EPS>=(c.under?.includes(s.id)?SCALE.H:c.clearance),'上方净空被 '+s.id+' 占用')
        }
        if(Math.abs(dy)<SCALE.endpointTolerance&&s.ceiling!==undefined)
          check(s.ceiling-p.y>=SCALE.H-EPS,'桥腹净高不足')
      }
      for(const l of lots)check(!lotAt(l,q,side===0?c.width/2-.001:0,c.clearance),'通路与地块相交 '+l.owner)
    }
  }
  return {...c,from,to,centerline:c.machine?aligned(c.centerline):centerline,...(c.steps&&{steps:{...c.steps,anchors:aligned(c.steps.anchors)}})}
}
