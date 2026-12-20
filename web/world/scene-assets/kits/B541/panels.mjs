import {boxPlanes,rand,sample,clip,rect} from './mesh.mjs'
import {slopeFrame,highHeight,lowHeight} from './profiles.mjs'
const {floor,ceil,abs,min,max}=Math
export const addPlanes=(mask,planes)=>({...mask,planes:[...mask.planes||[],...planes]})
export const addHole=(mask,planes)=>({...mask,holes:[...mask.holes||[],planes]})
export const field=(p,mask={},dx=0)=>({frame:slopeFrame(p,dx),scaleZ:p.slope,mask})
// 同一行的左右端从同一条无穷长瓦列截取，半跨和整跨均可从任意格开始。
function edge(p,row,i,seed){
  const u=rand(seed,row,i,11)-.5
  return ((i+(row%2)*.5)+(p.id===1?.24:p.id===2?.013:.076)*u)*2/p.cols
}
function outline(p,a,b,f,e,s,far){
  const w=b-a,z=1-f,t=1-e,point=(u,v)=>[a+u*w,z-v]
  const n=i=>rand(s,i)
  let bottom
  if(p.id===1){
    const j=n(1),k=n(2)
    bottom=[point(1,.01+k*.023),point(.94,k*.01)]
    if(!far&&n(3)>.68){
      const u=.25+n(4)*.48
      bottom.push(point(u+.066,.003),point(u,.039+n(8)*.05),point(u-.037,.001))
    }
    bottom.push(point(.07,j*.016),point(0,.013+j*.021))
  }else if(p.id===2){
    // 浅圆尾平瓦。轮廓为圆弧近似，山墙处仍是直切口。
    const cuts=far?4:8
    bottom=Array.from({length:cuts+1},(_,i)=>point(1-i/cuts,.044*(1-Math.sqrt(max(0,1-(1-i*2/cuts)**2)))))
  }else{
    const left=.114+n(2)*.17,right=.075+n(5)*.13
    bottom=[point(1,.031+n(3)*.028),point(1-right,.004)]
    if(!far)bottom.push(point(.69,.006+n(4)*.007),point(.46,n(1)*.008))
    bottom.push(point(left,.008*n(7)),point(0,.027+n(8)*.045))
  }
  return [[a,t],[b,t],...bottom]
}
function layTile(b,p,o,row,i){
  const {seed=541,offset=0,damage}=o,s=floor(rand(seed,row,i,p.id)*1e8)
  const n=k=>rand(s,k)
  const a=edge(p,row,i,seed)-1-offset+.0035,bx=edge(p,row,i+1,seed)-1-offset-.0035
  const mid=(a+bx)*.5,front=p.step*row
  const repair=damage==='patch'&&abs(mid+.055)<.545&&abs((front+p.step*.45)-.94)<.435
  const starts=front+(row===0?.001:n(0)*(p.id===1?.029:p.id===2?.006:.014))
  const ends=min(2,front+p.step+p.lap)
  const poly=outline(p,a,bx,starts,ends,s,b.far)
  const fragments=clip(poly,b.mask)
  if(!fragments.length)return
  // 断螺和盐蚀只占小部分格子，避免在一排屋顶上形成可误读的图标。
  const pick=floor(n(9)*16)
  const varId=(pick===14&&n(11)>.32||p.id===3&&pick===7&&n(11)>.14)?(2+floor(n(12)*5)):pick
  const key=p.skin+varId
  const tint=(.72+n(6)*.39)*(repair?1.25:1)
  const h=(repair?.046:0)+(p.id===1?n(7)*.009:n(7)*.004)
  const t=(x,z)=>(1-z-front)/p.step
  const lo=(x,z)=>lowHeight(p,t(x,z))+h,hi=(x,z)=>highHeight(p,t(x,z))+h
  const uv=sample(key,s,1,min(1,p.slope*(ends-starts)*96/56))
  const side=['','weather','ridge','edge'][p.id]
  // 切断搭缝后露出的短片要有承托。只在受损边加暗色垫层，完整瓦不加厚。
  const clipped=o.broken&&(fragments.length>1||fragments[0].length!==poly.length||
    fragments[0].some(([x,z],i)=>Math.abs(x-poly[i][0])+Math.abs(z-poly[i][1])>1e-7))
  if(clipped)b.solid(poly,.196,(x,z)=>lo(x,z)+.001,'tar',{seed:s,tint:.74})
  b.solid(poly,lo,hi,key,{seed:s,tint,uv:(u,v)=>uv(u,1-v),bounds:[a,bx,1-ends,1-starts],
    side,sideLight:p.id===1?.69:.79,under:side,bottomLight:.68})
  if(b.far)return
  if(p.id===2){
    // 背钩在木条上坡一侧下探。取瓦中心窄榫，保留前后空腔。
    const hook=front+p.step*.86
    b.box(mid-.039,mid+.039,1-hook-.027,1-hook,.212,(x,z)=>lo(x,z)+.005,'ridge',
      {seed:s,sideLight:.75,tint:tint*.88})
  }
  if(p.id===3&&n(10)>.83){
    const x=mid+.033,z=1-starts-.021
    if(clip(rect(x-.009,x+.009,z-.011,z+.025),b.mask).length){
      b.box(x-.008,x+.008,z-.024,z+.021,(u,v)=>hi(u,v)-.006,(u,v)=>hi(u,v)+.008,'bronze',{seed:s})
      b.box(x-.008,x+.008,z+.012,z+.022,lo,(u,v)=>hi(u,v)+.006,'bronze',{seed:s})
    }
  }
}
export function boarding(b,p,o){
  const {seed=541}=o
  if(b.far){
    b.box(-1,1,-1,1,.151,.273,'tar',{seed})
    return
  }
  // 拼板连成封底，圆锯色差只留在接缝里。檩条垂直于椽。
  for(let i=0;i<10;i++){
    const z=1-i*.2
    b.box(-1,1,z-.2,z,.151,.201,i%3?'board':'weather',{seed:seed+31*i,end:true,tint:.67+rand(seed,i)*.18})
  }
  for(let i=0;i<p.rows;i++){
    const z=1-(i+.861)*p.step
    b.box(-1,1,z,z+.045,.201,.273,'beam',{seed:seed+47*i,end:true})
  }
  b.box(-1,1,.964,.999,.201,lowHeight(p,0),'beam',{end:true,seed})
}
export function rafters(b,p,o){
  const {seed=541}=o
  for(const [i,x] of [-.926,-.48,0,.48,.926].entries()){
    if(b.far&&!o.broken&&i%2===1)continue
    b.box(x-.051,x+.051,-1,1,.04,.151,i%2?'beam':'split',{swap:true,end:true,seed:seed+15*i,tint:.91})
  }
}
export function panel(b,p,o={}){
  const {seed=541,offset=0,limits=[-1,1],mask={},frame=slopeFrame(p),tileMask=mask,deckMask=mask,beamMask=mask}=o
  const border=boxPlanes([...limits,-1,1])
  const scope={scaleZ:p.slope,frame}
  b.scope({...scope,mask:addPlanes(beamMask,border)},()=>b.section('椽',()=>rafters(b,p,o)))
  b.scope({...scope,mask:addPlanes(deckMask,border)},()=>b.section('封板及挂瓦条',()=>boarding(b,p,o)))
  b.scope({...scope,mask:addPlanes(tileMask,border)},()=>b.section('瓦与扣件',()=>{
    for(let r=0;r<p.rows;r++){
      const a=floor((limits[0]+offset+1)*p.cols/2)-2, c=ceil((limits[1]+offset+1)*p.cols/2)+1
      for(let i=a;i<c;i++)layTile(b,p,o,r,i)
    }
  }))
}
export function soffit(b,p,o={}){
  const {seed=541}=o
  b.section('檐底衬板',()=>{
    for(let i=0;i<4;i++){
      let z=.53+.116*i
      b.box(-1,1,z,z+.116,.011,.04,i%2?'board':'weather',{end:true,seed:seed+i,tint:.82})
    }
    b.box(-1,1,.516,.566,0,.065,'beam',{seed,end:true})
    // 斜椽托木。下表面整平，前端压低。
    for(const [i,x] of [-.926,-.48,0,.48,.926].entries()){
      b.box(x-.047,x+.047,.552,.991,.04,(_,z)=>.04+(1-z)*p.pitch,'beam',{seed:seed+i,swap:true,end:true})
    }
    if(!b.far)for(const x of [-.78,-.22,.22,.78])
      b.box(x-.019,x+.019,.56,.986,.003,.012,p.strap,{swap:true,seed})
  })
}
export function fascia(b,p,o={}){
  const {seed=541,broken=false}=o
  b.section('正檐、滴水边与紧箍',()=>{
    const stop=broken?.42:1
    // 凿出的凹口落在檐楣下缘，压木上方有向内翻的滴水片。
    const prof=[[1,.016],[1.052,.016],[1.077,.04],[1.077,.067],[1.064,.082],[1.064,.20],
      [1.086,.211],[1.086,.239],[1.059,.261],[1,.261]]
    b.sweep(prof,(t,z,y)=>[-1+(1+stop)*t,y,z],p.id===1?'split':p.id===2?'beam':'tar',
      {end:'end1',lights:[.65,.85,.84,.69,.96,1.13,1.08,.98,.87,.75],seed})
    b.box(-1,stop,1.068,1.08,.046,.061,p.id===3?'lead':'heart',{seed,tint:.88})
    b.box(-1,stop,.978,1.103,.261,.274,p.flashing,{seed})
    b.box(-1,stop,1.09,1.103,.229,.27,p.flashing,{seed})
    if(!b.far){
      for(const [i,x] of [-.861,-.405,.405,.861].entries()){
        if(x>stop-.04)continue
        const w=i===1||i===2?.023:.042
        const strap=[[x-w,.025],[x+w,.025],[x+w,.072],[x+w*.7,.095],[x+w*.7,.171],
          [x+w,.19],[x+w,.26],[x-w,.26],[x-w,.195],[x-w*.7,.174],[x-w*.7,.09],[x-w,.068]]
        b.sweep(strap,(t,x,y)=>[x,y,1.059+.033*t],p.strap,{seed:i+seed})
        for(const y of [.056,.205])b.stud([x,y,1.092],[0,0,1],.0145,p.id===2?'lead':'brass',i)
      }
      // 铆在中间的菱形搭扣，有两种金属叠边。
      const tab=[[0,.062],[.126,.139],[0,.207],[-.126,.139]]
      b.sweep(tab,(t,x,y)=>[x,y,1.062+.018*t],p.strap,{seed})
      b.sweep(tab,(t,x,y)=>[x*.61,.139+(y-.139)*.61,1.08+.01*t],p.flashing,{seed})
      b.stud([0,.139,1.09],[0,0,1],.018,'brass')
    }
  })
}
export function base(b,p,k,o){
  if(k==='A1')panel(b,p,o)
  if(k==='A2')panel(b,p,{...o,limits:[-.5,.5],offset:(o.offset||0)-.5})
  const s=o.corner?.endsWith('Right')?1:-1
  const outer=o.corner?.startsWith('outside')
  if(k==='A3'){
    const mask=outer?{planes:[[-s,1,0]]}:{}
    b.scope({mask},()=>soffit(b,p,o))
  }
  if(k==='A4'){
    // 转角檐口的两段各走到 45° 线，紧箍位置保持原样。
    const frame=([x,y,z])=>[x+(o.corner&&x===s?s*(outer?1:-1)*max(0,z-1):0),y,z]
    b.scope({frame},()=>fascia(b,p,o))
  }
}
