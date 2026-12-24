import type { CityLayoutV4, DistrictLayout, Ring, SpaceFingerprint, V2 } from './types.ts'
import { area, lerp2, planar } from './polygon.ts'
import { outlineOf } from './projection.ts'

const tau=2*Math.PI
const numeric=(a:number,b:number)=>a-b
const quant=(n:number)=>Math.round(n*1e4)/1e4
export function fingerprintHash(input:unknown){
  let a=2166136261,b=0x9e3779b9
  for(const c of JSON.stringify(input)){
    a=Math.imul(a^c.charCodeAt(0),16777619)
    b=Math.imul(b^c.charCodeAt(0),0x5bd1e995)
  }
  return [a,b].map(n=>(n>>>0).toString(16).padStart(8,'0')).join('')
}
export function cosine(a:readonly number[],b:readonly number[]){
  const dot=a.reduce((n,v,i)=>n+v*(b[i]??0),0)
  const x=Math.hypot(...a),y=Math.hypot(...b)
  return x&&y?Math.max(-1,Math.min(1,dot/x/y)):Number(x===y)
}
function heading(a:V2,b:V2){return Math.atan2(b.z-a.z,b.x-a.x)}
// 按周长而非顶点序号采样，消去边上冗余共线点。以有符号转角的循环序列消去起点和镜像。
export function turningFunction(ring:Ring){
  const r=area(ring)<0?ring.slice().reverse():ring
  const lengths=r.map((p,i)=>planar(p,r[(i+1)%r.length]!)),perimeter=lengths.reduce((a,b)=>a+b,0)
  if(!perimeter)return Array<number>(32).fill(0)
  const max=Math.max(...lengths),options:number[][]=[]
  for(const [start,len] of lengths.entries())if(Math.abs(len-max)<1e-6){
    const samples=Array.from({length:32},(_,j)=>{
      let dist=j*perimeter/32,i=start
      while(dist>lengths[i]!){dist-=lengths[i]!;i=(i+1)%r.length}
      return lerp2(r[i]!,r[(i+1)%r.length]!,dist/(lengths[i]||1))
    })
    const angles=samples.map((p,i)=>heading(p,samples[(i+1)%32]!))
    const turns=angles.map((v,i)=>quant(((v-angles.at(i-1)!+tau*1.5)%tau)-Math.PI))
    options.push(turns,[turns[0]!,...turns.slice(1).reverse()])
  }
  return options.sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b),'en'))[0]!
}
function histogram(angles:number[]){
  const bins=Array<number>(8).fill(0)
  for(const a of angles){
    const j=(Math.round(a*8/tau)%8+8)%8
    bins[j]=bins[j]!+1
  }
  return bins
}
export function fingerprintDistrict(d:DistrictLayout,outline=outlineOf(d)):SpaceFingerprint{
  const bands=d.bands.slice().sort(numeric),bandDiffs=bands.slice(1).map((v,i)=>quant(v-bands[i]!))
  const doorHist=histogram([...d.lots.flatMap(l=>l.door?[l.door.facing]:[]),...d.gates.map(g=>g.facing)])
  const turning=turningFunction(outline)
  const routeSentence=d.connections.map(c=>c.kind+(c.to.at.y>c.from.at.y?'↑':c.to.at.y<c.from.at.y?'↓':'')).join('→')
  const shapes=d.surfaces.map(s=>[s.kind,s.layer,quant(Math.abs(area(s.outline))),s.holes.length]).sort()
  const macroHash=fingerprintHash([shapes,d.connections.map(c=>c.kind).sort(),bandDiffs,turning,doorHist])
  return {macroHash,turning,doorHist,bandDiffs,routeSentence}
}
export function fingerprintVector(f:SpaceFingerprint){
  return [f.turning,f.doorHist,f.bandDiffs].flatMap(xs=>{
    const norm=Math.hypot(...xs)||1
    return xs.map(v=>v/norm)
  })
}
export function similarity(a:SpaceFingerprint,b:SpaceFingerprint){
  return cosine(fingerprintVector(a),fingerprintVector(b))
}

export function fingerprintCity(city:CityLayoutV4){
  const ds=Object.values(city.districts),adj=ds.map(()=>new Set<number>())
  const surfaces=new Map(ds.flatMap((d,i)=>d.surfaces.map(s=>[s.id,{i,layer:s.layer}] as const)))
  let crossLayer=0,bridges=0,longest=0
  const kinds:string[]=[]
  for(const c of city.roads){
    const a=surfaces.get(c.from.surface)!,b=surfaces.get(c.to.surface)!
    adj[a.i]!.add(b.i);adj[b.i]!.add(a.i)
    if(a.layer!==b.layer||Math.abs(c.to.at.y-c.from.at.y)>.05)crossLayer++
    if(c.kind==='bridge'||c.under?.length)bridges++
    kinds.push(c.kind)
  }
  const degrees=adj.map(n=>n.size),bands=ds.flatMap(d=>d.bands.map(y=>quant(d.origin.y+y)))
  const low=Math.min(...bands)
  // 图直径、邻域度数和配对距离均不依赖节点命名、投影朝向或遍历顺序。
  const signatures=ds.map((d,i)=>{
    const distances=new Map([[i,0]])
    for(const [u,depth] of distances)for(const v of adj[u]!)if(!distances.has(v))distances.set(v,depth+1)
    longest=Math.max(longest,...distances.values())
    return [degrees[i],Array.from(adj[i]!,j=>[degrees[j],quant(planar(d.origin,ds[j]!.origin))]).sort(),
      d.bands.map(quant).sort(numeric),d.connections.map(c=>c.kind).sort(),d.gates.length]
  }).sort()
  const exits=ds.flatMap(d=>d.gates.map(g=>g.facing))
  const orientation=exits.flatMap(a=>[1,-1].map(k=>histogram(exits.map(b=>k*(b-a))))).sort()[0]
  return fingerprintHash([degrees.sort(numeric),city.roads.length-ds.length+1,longest,bridges,crossLayer,
    bands.map(n=>quant(n-low)).sort(numeric),orientation,kinds.sort(),signatures])
}

// 输入为首视线缩到 64×36 后的灰度值。取二维 DCT 的 8×8 低频系数中位数。
export function viewHash(gray:ArrayLike<number>){
  if(gray.length!==64*36)throw Error('首视线必须是 64×36 灰度图')
  const coeff=Array.from({length:64},(_,k)=>{
    let n=0
    for(let y=0;y<36;y++)for(let x=0;x<64;x++)
      n+=gray[y*64+x]!*Math.cos(Math.PI*(x+.5)*(k%8)/64)*Math.cos(Math.PI*(y+.5)*(k>>3)/36)
    return n
  })
  const median=coeff.slice(1).sort(numeric)[31]!
  return coeff.map(n=>n>median?'1':'0').join('')
}
export function hamming(a:string,b:string){
  if(a.length!==b.length)throw Error('指纹长度不一致')
  return [...a].reduce((n,c,i)=>n+Number(c!==b[i]),0)
}
