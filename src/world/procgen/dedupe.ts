import {randomFrom} from '../../furniture.ts'
import type {SpaceFingerprint,V3} from '../space3d/types.ts'

export const spaces={wild:[8,6,5,4,6],settlement:[8,6,4,4,3]} as const
export type Family=keyof typeof spaces
export type Structure={index:number;digits:[number,number,number,number,number]}
export type StreetPrint={form:string;shape:string;job:string;front:string}
export type Signature=SpaceFingerprint & {routeSentence:string;warn?:true;street?:StreetPrint;settlement?:SettlementPrint}
export const stream=(seed:string,stage:string)=>randomFrom(seed+'/'+stage)

// 沿用聚落已有的地区历史。三列分别淘汰最近用过的选项，旧档/野地没有街口指纹。
// 表耗尽时轮换最久未出现的类别。不要把道具的差别算进路网相似度。
export function streetChoice(seed:string,form:string,recent:StreetPrint[],shapes:string[],jobs:string[],fronts:string[]):StreetPrint{
  const past=recent.filter(p=>p.form===form)
  function fresh(key:'shape'|'job'|'front',list:string[]){
    const last=past.slice(1-list.length).map(p=>p[key])
    const pool=list.filter(v=>!last.includes(v))
    return pool[stream(seed,'junction/'+key)(pool.length)]!
  }
  return {form,shape:fresh('shape',shapes),job:fresh('job',jobs),front:fresh('front',fronts)}
}

export function code(s:string){
  let h=2166136261
  for(const c of s)h=Math.imul(h^c.charCodeAt(0),16777619)
  return h>>>0
}

// Cycle walking 在质数域的置换上删去域外元素。不能直接取模，也不能只给越界者 serial+1。
export function structure(family:Family,region:string,serial:number):Structure{
  const radices=spaces[family],n=radices.reduce<number>((a,b)=>a*b,1)
  const prime=family==='wild'?5779:2309
  const roll=stream(region,family),a=1+roll(prime-1),b=roll(prime)
  let k=((serial%n)+n)%n
  do k=(a*k+b)%prime
  while(k>=n)
  const index=k
  const digits=radices.map(r=>{const d=k%r;k=Math.floor(k/r);return d}) as Structure['digits']
  return {index,digits}
}

type Network={nodes:V3[];edges:[number,number][];crossings:number;angles:number[];route:V3[];actions:string[]}
const angle=(p:V3,q:V3)=>Math.atan2(q.z-p.z,q.x-p.x)
const wrap=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a))
const length=(p:V3,q:V3)=>Math.hypot(q.x-p.x,q.z-p.z)
const byValue=(a:number,b:number)=>a-b

// 以入口到第一节点为本地轴。镜像时把第一次非零转向归为正向。
export function fingerprint({nodes,edges,crossings,angles,route,actions}:Network):Signature{
  const graph=nodes.map(()=>[] as number[])
  let vertical=0
  for(const [a,b] of edges){
    graph[a]!.push(b);graph[b]!.push(a)
    if(Math.abs(nodes[a]!.y-nodes[b]!.y)>.15)vertical++
  }
  let diameter=0
  for(const i of graph.keys()){
    const hops=new Map([[i,0]])
    for(const [p,h] of hops)for(const j of graph[p]!)if(!hops.has(j)){
      hops.set(j,h+1);diameter=Math.max(h+1,diameter)
    }
  }
  const bins=new Map<number,number>(),zero=nodes[0]!.y
  for(const p of nodes){
    const h=Math.round((p.y-zero)*10)+0
    bins.set(h,(bins.get(h)??0)+1)
  }
  const base=angle(route[0]!,route[1]!)
  const ds=route.slice(1).map((q,i)=>length(route[i]!,q))
  const bearings=route.slice(1).map((q,i)=>angle(route[i]!,q))
  const sign=Math.sign(bearings.map(a=>wrap(a-base)).find(a=>Math.abs(a)>.00001)??1)
  const doorHist=Array<number>(8).fill(0)
  for(const a of angles)doorHist[(8+Math.round(4*sign*wrap(a-base)/Math.PI))%8]!++
  const turning=Array<number>(32).fill(0),sum=ds.reduce((a,b)=>a+b,0)
  let travelled=0
  for(const [i,a] of bearings.entries()){
    const pos=Math.min(31,Math.floor(32*travelled/sum))
    if(i)turning[pos]!+=sign*wrap(a-bearings[i-1]!)
    travelled+=ds[i]!
  }
  const bandDiffs=nodes.slice(1).map((p,i)=>Math.round(100*(p.y-nodes[i]!.y))/100+0)
  const macro=[graph.map(n=>n.length).sort(byValue),edges.length-nodes.length+1,diameter,crossings,vertical,
    [...bins].sort(([a],[b])=>a-b),doorHist,edges.map(([a,b])=>Math.round(length(nodes[a]!,nodes[b]!)*2)).sort(byValue)]
  return {macroHash:code(JSON.stringify(macro)).toString(36),turning:turning.map(n=>Math.round(n*1000)/1000+0),
    doorHist,bandDiffs,routeSentence:actions.join('→')}
}

type Segment=[number,number,number,number]
type DistrictPrint={skeleton:string;platforms:Segment[]}
type SettlementPrint={form:string;districts:DistrictPrint[]}

// 取真实台面长轴，略去桥上短歇脚台。保留米制坐标，独立于城心、镜头和踏步细分。
export function districtPrint(skeleton:string,axes:[V3,V3][]):DistrictPrint{
  const main=axes.filter(([p,q])=>length(p,q)>=8)
  if(!main.length)return {skeleton,platforms:[]}
  const x=main.reduce((s,[a,b])=>s+a.x+b.x,0)/(2*main.length)
  const z=main.reduce((s,[a,b])=>s+a.z+b.z,0)/(2*main.length)
  const metre=(n:number)=>Math.round(n*10)/10
  return {skeleton,platforms:main.map(([a,b])=>[metre(a.x-x),metre(a.z-z),metre(b.x-x),metre(b.z-z)])}
}

// 枚举最长一条街在另一个街区的对应街，允许反向、镜像和乱序。
// 比两端的实距而非中心点直方图，十字和两条平行街不能混作同一分布。
function samePlatforms(a:DistrictPrint,b:DistrictPrint){
  const spans=a.platforms,other=b.platforms
  if(spans.length!==other.length||!spans.length)return false
  const size=([x,z,u,v]:Segment)=>Math.hypot(u-x,v-z)
  const axis=([x,z,u,v]:Segment)=>Math.atan2(v-z,u-x)
  const anchor=spans.reduce((s,t)=>size(s)>size(t)?s:t)
  const near=a.skeleton===b.skeleton?3.8:2.3
  for(const target of other){
    if(Math.abs(size(target)-size(anchor))>2*near)continue
    for(const flip of [-1,1])for(const sign of [-1,1]){
      const theta=axis(target)-flip*axis(anchor),c=sign*Math.cos(theta),s=sign*Math.sin(theta)
      const used=new Set<Segment>()
      for(const [x,z,u,v] of spans){
        const px=x*c-z*s*flip,pz=x*s+z*c*flip,qx=u*c-v*s*flip,qz=u*s+v*c*flip
        const match=other.find(t=>{
          if(used.has(t))return false
          const [i,j,k,l]=t
          return Math.hypot(px-i,pz-j)<near&&Math.hypot(qx-k,qz-l)<near||
            Math.hypot(px-k,pz-l)<near&&Math.hypot(qx-i,qz-j)<near
        })
        if(!match)break
        used.add(match)
      }
      if(used.size===spans.length)return true
    }
  }
  return false
}

// 独立生成没有地区历史时，命名序列也按序轮换。无编号的种子仍使用完整散列。
// 序列号只决定街网，绝不挪用下一座城的结构号。
export function streetOrdinal(seed:string,fallback:number){
  const label=seed.match(/[._/-]([a-z]|\d+)(?=$|[._/-])/i)?.[1]??seed.match(/\d+$/)?.[0]
  if(!label)return fallback
  const index=/[a-z]/i.test(label)?label.toUpperCase().charCodeAt(0)-65:Number(label)
  return Number.isSafeInteger(index)?index:fallback
}

export function streetCycle(form:string,plans:string[],serial:number,recent:Signature[]){
  const past=recent.flatMap(r=>r.settlement?.form===form?[r.settlement.districts[0]!.skeleton]:[])
  // 每轮全部用一遍，再换起点。偶数种图纸只跨偶数格，前一轮末与后一轮首必异。
  const n=plans.length,lap=Math.floor(serial/n)
  const shift=lap&&n%2===0?2*stream(form,'cycle/'+lap)(n/2):0
  const offset=((serial+shift)%n+n)%n
  const order=plans.slice(offset).concat(plans.slice(0,offset))
  // 优先保留天然轮序；地貌被别的地貌隔开时，跳过最近出现的主街。
  const fresh=order.filter(s=>!past.slice(1-plans.length).includes(s))
  return [...fresh,...order.filter(s=>!fresh.includes(s)&&s!==past.at(-1))]
}

export function nearEntrance(a:Signature,b:Signature){
  const x=a.settlement,y=b.settlement
  return !!(x&&y&&x.form===y.form&&samePlatforms(x.districts[0]!,y.districts[0]!))
}

function unit(v:number[]){
  const norm=Math.hypot(...v)||1
  return v.map(x=>x/norm)
}
function dot(a:number[],b:number[]){
  const x=unit(a),y=unit(b)
  return x.reduce((s,n,i)=>s+n*(y[i]??0),0)
}
export function similarity(a:Signature,b:Signature,guardEntrance=false){
  if(a.macroHash===b.macroHash||a.routeSentence===b.routeSentence)return 1
  // 大图检查整组街区。入口单独把关，不让其它区的长路径稀释入口雷同。
  if(nearEntrance(a,b)){
    if(guardEntrance)return 1
    const x=a.settlement!.districts,y=b.settlement!.districts
    if(x.length===y.length&&x.slice(1).every((d,i)=>d.skeleton===y[i+1]!.skeleton&&samePlatforms(d,y[i+1]!)))return 1
  }
  return .75*dot(a.turning,b.turning)+.1*dot(a.doorHist,b.doorHist)+.15*dot(a.bandDiffs,b.bandDiffs)
}

// 保留此序号专有的五维槽。重试只轮换槽内的细分结构，避免消耗下一序号。
export function chooseLayout<T extends {fingerprint:Signature}>(recent:Signature[],make:(retry:number)=>T){
  let best:T|undefined,score=Infinity
  for(let i=0;i<6;i++){
    const item=make(i)
    const nearest=Math.max(0,...recent.slice(-64).map(v=>similarity(v,item.fingerprint,true)))
    if(nearest<.92)return item
    if(nearest<score){best=item;score=nearest}
  }
  best!.fingerprint.warn=true
  return best!
}
