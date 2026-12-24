import type { DistrictLayout, DistrictSpace, NavEdge, NavNode, Surface, V2, V3 } from './types.ts'
import { SCALE } from './scale.ts'
import { boundaryDistance, bounds2, clipGrid, cross, elevationAt, lerp2, onSurface, planar, segmentEvery } from './polygon.ts'
import { distance, isCage, lotAt, pathOf, samplePolyline, stopsOf } from './connection.ts'

const eps=1e-6
const key=(p:V2)=>p.x+','+p.z
const gridKey=(p:V2)=>Math.floor(p.x)+','+Math.floor(p.z)
const solid=(d:DistrictLayout,p:V3,r=0)=>d.lots.some(l=>lotAt(l,p,r))
function fits(d:DistrictLayout,s:Surface,p:V3,r=0){
  return onSurface(s,p)&&(s.ceiling===undefined||s.ceiling-p.y>=SCALE.H-eps)&&
    (!r||[s.outline,...s.holes].every(ring=>boundaryDistance(p,ring)>=r-eps))&&!solid(d,p,r)
}
function clear(d:DistrictLayout,s:Surface,a:V3,b:V3){
  const borders=[s.outline,...s.holes,...d.lots.map(l=>l.footprint)]
  return segmentEvery(a,b,borders,p=>fits(d,s,{...p,y:elevationAt(s,p)}))
}

// 梯带按踏步的后端标高，坡道按切线高度。与前端地形铺设的梯带共用同一组点。
function strips(layout:DistrictLayout){
  return layout.connections.flatMap(c=>{
    if(c.machine||c.kind==='ladder')return []
    const path=pathOf(c)
    return path.slice(1).flatMap((b,i)=>{
      const a=path[i]!,x=b.x-a.x,z=b.z-a.z,len=Math.hypot(x,z)
      if(len<eps)return []
      const k=c.steps?0:(b.y-a.y)/(len*len)
      const height=(p:V2)=>b.y+k*((p.x-b.x)*x+(p.z-b.z)*z)
      const has=(p:V2,r=0)=>{
        const u=((p.x-a.x)*x+(p.z-a.z)*z)/len
        return u>=-eps&&u<=len+eps&&Math.abs(cross(a,b,p))/len+r<=c.width/2+eps
      }
      const layer=layout.surfaces.find(s=>s.id===(i*2<path.length?c.from.surface:c.to.surface))!.layer
      return [{id:c.id,layer,has,height,slope:(p:V2)=>k*(p.x*x+p.z*z)}]
    })
  })
}
function surfacesOf(layout:DistrictLayout){
  const lanes=strips(layout)
  const walk:DistrictSpace['walk']=(p,hint)=>{
    let best:ReturnType<DistrictSpace['walk']>=null,gap=SCALE.walkLayerTolerance+eps
    for(const s of layout.surfaces){
      if(hint!==undefined&&hint!==s.layer)continue
      const y=elevationAt(s,p),dy=Math.abs(y-p.y)
      if(dy<gap&&fits(layout,s,{...p,y})){best={surface:s.id,y};gap=dy}
    }
    for(const l of lanes){
      if(hint!==undefined&&l.layer!==hint)continue
      const y=l.height(p),dy=Math.abs(y-p.y)
      if(dy<gap-eps&&l.has(p)&&!solid(layout,{...p,y})){best={surface:l.id,y};gap=dy}
    }
    return best
  }
  const occupied:DistrictSpace['occupied']=(p,r,hint)=>{
    const support=walk(p,hint)
    if(!support)return true
    const s=layout.surfaces.find(s=>s.id===support.surface)
    if(s)return !fits(layout,s,{...p,y:support.y},r)
    return !lanes.some(l=>l.id===support.surface&&l.has(p,r))||solid(layout,{...p,y:support.y},r)
  }
  const pick:DistrictSpace['pick']=(origin,dir)=>{
    let depth=Infinity,result:ReturnType<DistrictSpace['pick']>=null
    const point=(t:number)=>({x:origin.x+t*dir.x,z:origin.z+t*dir.z,y:origin.y+t*dir.y})
    for(const s of layout.surfaces){
      const e=s.elevation
      const test=(t:number)=>{
        if(!Number.isFinite(t)||t<0||t>=depth)return
        const at=point(t)
        if(!fits(layout,s,at))return
        result={surface:s.id,at};depth=t
      }
      if(e.kind!=='samples'){
        const slope=e.kind==='plane'?dir.x*e.gx+dir.z*e.gz:0
        test((elevationAt(s,origin)-origin.y)/(dir.y-slope))
        continue
      }
      // 在每个网格内，射线高度减双线性地面高度为二次式。
      const box=bounds2(s.outline)
      const ticks=[0]
      for(const axis of ['x','z'] as const){
        if(!dir[axis])continue
        const min=axis==='x'?box.x0:box.z0,max=axis==='x'?box.x1:box.z1
        const base=e.origin?.[axis]??min
        for(let i=Math.floor((min-base)/e.grid);i<=Math.ceil((max-base)/e.grid);i++){
          const t=(base+i*e.grid-origin[axis])/dir[axis]
          if(t>0)ticks.push(t)
        }
      }
      if(!dir.x&&!dir.z){test((elevationAt(s,origin)-origin.y)/dir.y);continue}
      ticks.sort((a,b)=>a-b)
      const diff=(t:number)=>point(t).y-elevationAt(s,point(t))
      for(let i=1;i<ticks.length;i++){
        const a=ticks[i-1]!,b=ticks[i]!,c=diff(a),end=diff(b)
        const u=2*(end+c-2*diff((a+b)/2)),v=end-c-u
        const root=(k:number)=>{if(k>=0&&k<=1)test(a+k*(b-a))}
        if(Math.abs(u)<eps)root(-c/v)
        else{
          const det=Math.sqrt(v*v-4*u*c)
          root((-v-det)/(2*u));root((-v+det)/(2*u))
        }
      }
    }
    for(const l of lanes){
      const t=(l.height(origin)-origin.y)/(dir.y-l.slope(dir))
      if(!(t>=0&&t<depth))continue
      const at=point(t)
      if(l.has(at)&&!solid(layout,at)){depth=t;result={surface:l.id,at}}
    }
    return result
  }
  return {walk,pick,occupied}
}

export function pins(d:DistrictLayout){
  return [d.spawn,...d.gates,...d.connections.flatMap(c=>stopsOf(c,d.surfaces)),
    ...d.lots.flatMap(l=>[...(l.door?[l.door]:[]),...l.extraDoors??[]].map(p=>({at:p.outside,surface:p.surface})))]
}
type Graph=DistrictSpace['nav']
type Neighbors={node:NavNode,cost:number,via?:string}[]
const adjacency=new WeakMap<Graph,Map<string,Neighbors>>()
function links(g:Graph){
  const known=adjacency.get(g)
  if(known)return known
  const table=new Map(g.nodes.map(n=>[n.id,n])),out=new Map<string,Neighbors>()
  for(const {a,b,cost,via} of g.edges){
    const list=out.get(a)??[]
    list.push({node:table.get(b)!,cost,...(via&&{via})});out.set(a,list)
  }
  adjacency.set(g,out)
  return out
}

export function buildNav(d:DistrictLayout):DistrictSpace{
  const nodes:NavNode[]=[],edges:NavEdge[]=[]
  const query=surfacesOf(d)
  const graph={nodes,edges}
  function node(at:V3,surface:string,layer:number){
    const n={id:String(nodes.length),at,surface,layer}
    nodes.push(n)
    return n
  }
  function join(a:NavNode,b:NavNode,via?:string,oneWay=false){
    if(a===b)return
    const cost=distance(a.at,b.at)
    edges.push({a:a.id,b:b.id,cost,...(via&&{via})})
    if(!oneWay)edges.push({a:b.id,b:a.id,cost,...(via&&{via})})
  }
  const grids=new Map<string,Map<string,NavNode>>()
  const buckets=new Map<string,NavNode[]>()
  const index=(n:NavNode)=>{
    const k=gridKey(n.at),list=buckets.get(k)??[]
    list.push(n);buckets.set(k,list)
  }
  const points=d.surfaces.flatMap(s=>s.outline.map(p=>({...p,y:elevationAt(s,p)})))
  points.push(...d.connections.flatMap(c=>c.centerline),...d.lots.flatMap(l=>l.footprint.map(p=>({...p,y:l.base.y}))))
  const box=bounds2(points)
  if(box.x1-box.x0>SCALE.maxDistrictSpan+eps||box.z1-box.z0>SCALE.maxDistrictSpan+eps)
    throw Error(d.id+' · 街区超过 64×64 m')
  for(const s of d.surfaces){
    const grid=new Map<string,NavNode>()
    grids.set(s.id,grid)
    function mesh(step:number){
      for(const p of clipGrid(s.outline,s.holes,step)){
        const at={...p,y:elevationAt(s,p)}
        if(!fits(d,s,at))continue
        const n=node(at,s.id,s.layer)
        grid.set(key(p),n);index(n)
        for(const prev of [grid.get((p.x-step)+','+p.z),grid.get(p.x+','+(p.z-step))])
          if(prev&&clear(d,s,prev.at,at))join(prev,n)
      }
    }
    mesh(1)
    if(!grid.size)mesh(.5)
  }
  function pin(s:Surface,p:V3){
    const grid=grids.get(s.id)!,old=grid.get(key(p))
    if(old)return old
    const n=node(p,s.id,s.layer)
    grid.set(key(p),n)
    for(let x=Math.floor(p.x)-2;x<=Math.floor(p.x)+2;x++)for(let z=Math.floor(p.z)-2;z<=Math.floor(p.z)+2;z++)
      for(const m of buckets.get(x+','+z)??[]){
        if(m.surface===s.id&&planar(m.at,p)<=1.65&&clear(d,s,m.at,p))join(m,n)
      }
    index(n)
    return n
  }
  // 共边只在两侧均开放且等高处打通。点接触、栏杆和同投影叠层不构成通路。
  for(const [i,s] of d.surfaces.entries())for(const t of d.surfaces.slice(0,i)){
    for(const [j,a] of s.outline.entries()){
      if(s.edge[j]?.kind!=='open')continue
      const b=s.outline[(j+1)%s.outline.length]!,length=planar(a,b)
      for(const [k,c] of t.outline.entries()){
        if(t.edge[k]?.kind!=='open')continue
        const e=t.outline[(k+1)%t.outline.length]!
        if(Math.abs(cross(a,b,c))>eps||Math.abs(cross(a,b,e))>eps)continue
        const ratio=(q:V2)=>((q.x-a.x)*(b.x-a.x)+(q.z-a.z)*(b.z-a.z))/(length*length)
        const lo=Math.max(0,Math.min(ratio(c),ratio(e))),hi=Math.min(1,Math.max(ratio(c),ratio(e)))
        if(hi-lo<=eps)continue
        const count=Math.ceil((hi-lo)*length)
        for(let u=0;u<count;u++){
          const p=lerp2(a,b,lo+(hi-lo)*(u+.5)/count)
          const pa={...p,y:elevationAt(s,p)},pb={...p,y:elevationAt(t,p)}
          if(distance(pa,pb)<=SCALE.endpointTolerance&&fits(d,s,pa)&&fits(d,t,pb))join(pin(s,pa),pin(t,pb))
        }
      }
    }
  }
  const byId=new Map(d.surfaces.map(s=>[s.id,s]))
  const targets=pins(d)
  for(const {owner,workface} of d.lots)for(const {front} of workface??[]){
    const support=query.walk(front)
    if(!support)throw Error(d.id+' · 操作面不可达 '+owner)
    targets.push({surface:support.surface,at:front})
  }
  const anchors=targets.map(({at,surface})=>{
    const s=byId.get(surface)
    if(!s||Math.abs(elevationAt(s,at)-at.y)>SCALE.endpointTolerance+eps||!fits(d,s,at))
      throw Error(d.id+' · 锚点没有同层支承 '+surface+' '+JSON.stringify(at))
    return pin(s,at)
  })
  for(const c of d.connections){
    const path=c.machine?samplePolyline(pathOf(c)):pathOf(c)
    const stops=stopsOf(c,d.surfaces).slice(2)
    let prev=pin(byId.get(c.from.surface)!,c.from.at)
    for(let i=1;i<path.length;i++){
      const a=path[i-1]!,b=path[i]!
      for(const e of stops.filter(e=>(e.at.y-a.y)*(e.at.y-b.y)<=0&&a.y!==b.y&&e.at.y!==a.y)
        .sort((u,v)=>distance(a,u.at)-distance(a,v.at))){
        const stop=pin(byId.get(e.surface)!,e.at)
        join(prev,stop,c.id);prev=stop
      }
      if(distance(prev.at,b)<eps&&i!==path.length-1)continue
      const next=i===path.length-1?pin(byId.get(c.to.surface)!,c.to.at):
        node(path[i]!,c.id,byId.get(i*2<path.length?c.from.surface:c.to.surface)!.layer)
      join(prev,next,c.id,c.oneWay);prev=next
    }
  }
  // 两遍有向连通性。滑索的回程也必须另有可达路线。
  const reached=(reverse:boolean)=>{
    const table=new Map<string,string[]>(),seen=new Set([anchors[0]!.id])
    for(const edge of edges){
      const a=reverse?edge.b:edge.a,b=reverse?edge.a:edge.b,list=table.get(a)??[]
      list.push(b);table.set(a,list)
    }
    for(const id of seen)for(const other of table.get(id)??[])seen.add(other)
    const missed=anchors.find(n=>!seen.has(n.id))
    if(missed)throw Error(d.id+' · '+(reverse?'无法返回':'无法抵达')+' '+missed.surface+' '+JSON.stringify(missed.at))
    return seen
  }
  const seen=reached(false)
  if(d.connections.some(c=>c.oneWay))reached(true)
  const reachable=nodes.filter(n=>seen.has(n.id))
  for(const s of d.surfaces)if(!reachable.some(n=>n.surface===s.id))throw Error(d.id+' · 孤立面 '+s.id)
  const ys=[...points.map(p=>p.y),...nodes.map(n=>n.at.y)]
  return {layout:d,...query,nav:reachable.length===nodes.length?graph:{
    nodes:reachable,edges:edges.filter(e=>seen.has(e.a)&&seen.has(e.b))},
    bounds:{min:{x:box.x0,y:Math.min(...ys),z:box.z0},max:{x:box.x1,y:Math.max(...ys),z:box.z1}}}
}

// 最短路树同时供寻路和街段空程审计使用。升降笼只由指定停靠动作启用。
export function shortestPaths(nav:Graph,origin:NavNode,goal?:NavNode,blocked?:Set<string>){
  const neighbors=links(nav)
  const previous=new Map<string,NavNode>(),costs=new Map([[origin.id,0]])
  type Item={cost:number,node:NavNode}
  const heap:Item[]=[{cost:0,node:origin}]
  const order:NavNode[]=[]
  function enqueue(q:Item){
    let i=heap.length
    while(i){
      const parent=(i-1)>>1
      if(heap[parent]!.cost<=q.cost)break
      heap[i]=heap[parent]!;i=parent
    }
    heap[i]=q
  }
  while(heap.length){
    const first=heap[0]!,tail=heap.pop()!
    if(heap.length){
      let i=0
      while(i*2+1<heap.length){
        let child=i*2+1
        if(child+1<heap.length&&heap[child+1]!.cost<heap[child]!.cost)child++
        if(heap[child]!.cost>=tail.cost)break
        heap[i]=heap[child]!;i=child
      }
      heap[i]=tail
    }
    const {cost,node}=first
    if(cost!==costs.get(node.id))continue
    order.push(node)
    if(node===goal)break
    for(const step of neighbors.get(node.id)??[]){
      if(step.via&&blocked?.has(step.via))continue
      const total=cost+step.cost
      if(total>=(costs.get(step.node.id)??Infinity)-eps)continue
      previous.set(step.node.id,node);costs.set(step.node.id,total);enqueue({cost:total,node:step.node})
    }
  }
  return {order,previous,costs}
}
export function navAnchor(space:DistrictSpace,p:V3){
  if(solid(space.layout,p))throw Error('这里被建筑占用。')
  const hit=space.walk(p)
  const surface=hit&&space.layout.surfaces.find(s=>s.id===hit.surface)
  const at=hit?{...p,y:hit.y}:p
  let best:NavNode|undefined,gap=Infinity
  for(const n of space.nav.nodes){
    const d=distance(n.at,at)
    if(d>=gap)continue
    if(d<eps&&distance(n.at,p)<eps)return {node:n,at:n.at}
    if(surface&&n.surface===surface.id&&d<1.7&&clear(space.layout,surface,at,n.at)){best=n;gap=d}
  }
  // 点击梯面或从梯上迈步只吸附到同一梯带的实际踏级。
  let stair:NavNode|undefined,delta=Infinity
  for(const c of space.layout.connections){
    if(c.machine||hit&&!surface&&hit.surface!==c.id)continue
    for(const n of space.nav.nodes){
      if(n.surface!==c.id||Math.abs(n.at.y-p.y)>SCALE.walkLayerTolerance)continue
      const d=distance(p,n.at)
      if(d<delta&&planar(p,n.at)<=Math.hypot(c.width/2,.5)+eps){stair=n;delta=d}
    }
  }
  if(stair&&(!best||delta<Math.abs(at.y-p.y)))return {node:stair,at:stair.at}
  if(!best)throw Error('这里没有可站立的同层路面。')
  return {node:best,at}
}
export function navPath(space:DistrictSpace,from:V3,to:V3,allowCage=true){
  const start=navAnchor(space,from),end=navAnchor(space,to)
  const blocked=new Set(space.layout.connections.filter(c=>!allowCage&&isCage(c)).map(c=>c.id))
  const {previous,costs}=shortestPaths(space.nav,start.node,end.node,blocked)
  if(!costs.has(end.node.id))throw Error('该交互面没有可用通路。')
  const path=[end.at]
  for(let n:NavNode|undefined=end.node;n;n=previous.get(n.id))if(distance(n.at,path.at(-1)!)>eps)path.push(n.at)
  if(distance(start.at,path.at(-1)!)>eps)path.push(start.at)
  return path.reverse()
}
