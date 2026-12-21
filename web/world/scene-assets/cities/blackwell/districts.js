import { paint, repeat, sides, slug } from './materials.js'
import { prop } from './props.js'
import { vault } from './landmarks.js'
const {PI,cos,sin}=Math

// 九桥本体由 children 的对应分跨提供；本模块塑造各区差异化铺装、观峡护栏、跨街煤气灯拱、
// 临峡崖壁与可见上下层桥体，彻底消除“矩形平板 + 两条平行直道”的同构观感。
const streets={
  clock_spire:['tideClock','gauge','tower'],
  span1_judges:['scales','contract','court'],
  span2_nobles:['noticeBoard','bench','drive'],
  span3_whitecurtain:['gasLamp','bench','flowerBox'],
  span4_blackstone:['sealPress','safe','oath'],
  span5_bookstreet:['bookstall','rareBooks','books'],
  gorge_gate:['luggage','timetable','rail'],
  span6_anatomy:['noticeBoard','hydrant','medical'],
  cliff_arcades:['mirror','reliquary','arcade'],
  span7_lantern:['fogCamera','brassPlaque','watch'],
  span8_market:['letterBox','contraband','market'],
  span9_oldspan:['bollard','valve','ruins'],
  arches_market:['rifleRack','oddsBoard','cellar'],
  red_velvet_under:['playbill','goldLyre','foyer'],
  riverside_low:['bollard','tideClock','dock'],
  tenth_arch:['gauge','valve','maw']
}
const supported=new Set(['sealPress','contract','brassPlaque','rareBooks','specimen'])

// 跨街维多利亚锻铁煤气灯拱：净高 6.0 米以上，立柱退至 z = ±5.8，绝不遮挡门斗与人行通道。
function gasArch(p,x,halfZ=5.9,grand=false) {
  const {box,rod,ring,curve,lod}=p
  for(const s of sides) {
    box('pier',x,.45,s*halfZ,.66,.9,.66)
    box('shaft',x,3.15,s*halfZ,.28,5.6,.28)
    box('penny',x,5.9,s*halfZ,.44,.16,.44)
    if(lod) {
      rod('shaft',[x,4.4,s*halfZ],[x,5.85,s*(halfZ-1.85)],.07)
      prop(p,'gasLamp',x,0,s*(halfZ-.45),.78)
    }
  }
  curve('shaft',lod?14:8,t=>[x,5.92+(grand?1.35:.92)*sin(t*PI),(t-.5)*2*halfZ],.12)
  if(lod) {
    curve('penny',10,t=>[x,5.74+(grand?1.15:.76)*sin(t*PI),(t-.5)*2*(halfZ-.6)],.045)
    ring('penny',x,5.92+(grand?1.1:.72),0,.46,.055,0,PI/2)
    box(p.phase.lit?'gas':'pane',x,5.38+(grand?.95:.55),0,.38,.52,.38)
    box('shaft',x,5.72+(grand?.95:.55),0,.52,.14,.52)
  }
}

// 临峡哥特石栏与锻铁护栏：用于钟楼峭壁台、悬崖廊与九桥敞口观峡缘。
function canyonBalustrade(p,x0,x1,z,y=0) {
  const len=x1-x0
  if(len<1.5) return
  const cx=(x0+x1)/2
  if(p.k.hasModel('arch.railing.t2')){
    const n=Math.ceil(len/4.61)
    repeat(n,i=>p.k.add('railing',{x:x0+len*(i+.5)/n,y,z,w:len/n,h:1.2,d:.32}))
    return
  }
  p.box('key',cx,y+.22,z,len,.44,.52)
  p.box('shaft',cx,y+1.16,z,len,.11,.15)
  p.box('penny',cx,y+1.24,z,len,.05,.09)
  const posts=Math.max(2,Math.round(len/4.2))
  for(let i=0;i<=posts;i++) {
    const px=x0+len*(i/posts)
    p.box('pier',px,y+.72,z,.46,1.44,.58)
    p.box('key',px,y+1.5,z,.54,.14,.64)
  }
  if(p.lod) {
    const bars=Math.min(28,Math.max(4,Math.round(len/1.15)))
    for(let i=1;i<bars;i++) {
      const rx=x0+len*(i/bars)
      p.box('shaft',rx,y+.76,z,.065,.78,.065)
    }
  }
}

// 护栏外面单独吊灯。即便跟随镜头把投光名额让给了街灯，灯芯和拱边仍有明确的轮廓。
const waterY=-16.5
export const quayWaterY=-1.4
function tollLodge(p,x,y,z) {
  const {box,k,phase}=p
  box('sootBrick',x,y+2.38,z,4.5,4.76,3.62)
  for(const h of [.21,2.42,4.76])box('key',x,y+h,z,4.83,.19,3.92)
  k.add('pitchedRoof',{x,y:y+4.82,z,w:4.97,h:2.23,d:4.16,lights:false,remap:{light:phase.lit?'paper':'darkWood'}})
  k.add('chimney',{x:x+1.27,y:y+3.84,z:z-.79,scale:.48})
  k.add('doorFrame',{x,y,z:z+1.94,scale:.81})
  for(const s of sides)k.add('glassWindow',{x:x+1.12*s,y:y+2.73,z:z+1.96,w:1.28,h:1.68,
    lights:false,remap:{light:phase.lit?'paper':'darkWood'}})
}

// 上桥中央留出南北跨区梯的净空。梯的上沿在此处可达 y=2.9，拱腹中间 9m 低边 y=6.3。
function overpass(p,y,z,span,depth) {
  p.box('arch',0,y-.95,z,span,.5,depth)
  for(const s of sides) {
    p.box('key',0,y-.95,z+s*depth*.5,span,.49,.34)
    const run=span/2-4.5
    repeat(6,i=>{
      const a=i/6,b=(i+1)/6
      const h=5*b*b
      p.box('pier',s*(4.5+run*(a+b)/2),y-1-h/2,z,run/6+.03,h,depth)
      p.box('key',s*(4.5+run*(a+b)/2),y-1-2.5*(a*a+b*b),z,
        Math.hypot(run/6,5*(b*b-a*a))+.1,.52,depth+.27,0,0,-s*Math.atan(5*(a+b)/run))
    })
  }
}

// 远桥各段以桥面为原点。留空两端进出道路以及跨区阶梯上方的中央券。
function siblingBridge(p,y,z,w,street=false) {
  const {box,lod,phase,k}=p,half=w/2+10,depth=5.3
  const pitch=(2*half-4)/7
  repeat(7,i=>{
    const x=(i-3)*pitch
    if(street&&y>0&&i===3) {
      overpass(p,y,z,pitch,depth)
      box('quay',0,y-.37,z,pitch,.74,depth)
      for(const s of sides)k.add('railing',{y,z:z+s*2.36,w:pitch})
    }else{
      k.add('archBridge',{x,y,z,scale:[pitch/8,1.6,depth/2.6]})
      box('pier',x,y-5.3,z,pitch,4.26,depth*.65)
      for(const s of sides)box('key',x+s*pitch*.155,y-4.52,z,1.25,3.81,depth*.93)
    }
  })
  repeat(8,i=>{
    const x=(i-3.5)*pitch
    box('pier',x,(y-19)/2,z,2.43,y+19,depth+.19)
    for(const h of [y-2.86,y-7.31,-16.62])box('arch',x,h,z,3.11,.76,depth+1.17)
    box('key',x,y+.78,z+2.39,.64,1.57,.65)
    if(lod)prop(p,'gasLamp',x,y+1.57,z+2.39,.78)
  })
  if(lod) for(const s of sides) for(const u of [pitch,2.5*pitch])tollLodge(p,s*u,y,z-.18)
  if(!phase.lit||!lod)return
  for(const x of (z>0?[-28,0,28]:[-20,20])) {
    const face=z+depth/2
    p.model('street.lampPost.wall',{x,y:y-.91,z:face-.11,lights:false},()=>{
      box('shaft',0,.04,.31,.11,.12,.77)
      p.cyl('gas',0,.26,.65,.16,.13,.48,6)
    })
    p.light((z>0?'south':'north')+x,[x,y-.65,face+.54],0xffb86b,.86,8.8,.035,1.57,
      {kind:'lamp',pool:3.33,drop:3.1})
  }
}

function channel(p,w,d,y) {
  // 暗台顶面沉入水下 0.74 m，白沫只沿出水岩壁的起伏生成。
  p.box('pier',0,y-3.55,0,w+2,1.2,d+2,0,0,0,0x222138)
  p.box('tide',0,y-.06,0,w,.12,d)
  for(const s of sides) {
    p.box('arch',s*(w/2-3),y-1,0,6,.52,d)
    repeat(9,i=>{
      const x=s*(w/2-6.31+.82*sin(i*4)),z=(i-4)*d/9
      const h=Math.max(2.42,2.48+.93*sin(i))
      p.model('nature.cliff.1',{x,y:y-1.87,z,yaw:-s*PI/2,w:d/8.8,h},
        ()=>p.cyl('pier',0,1,0,1.75,2.46,2.5,7))
    })
  }
}

// 以局部 +Z 为岩壁朝外面。玄武岩有前后错层，石灰岩带、排水窟与壁龛沿同一断面生长。
function crag(p,width,top,seed,niche) {
  const {box,lod}=p
  if(lod) {
    p.model('nature.cliff.1',{x:-width*.16,y:top-4,z:-2.68,w:width*.79,h:5.66,d:4.11},
      ()=>p.cyl('pier',0,2.44,0,2.3,3.61,4.88,7))
    const dz=seed%2?-.46:-1.27
    p.model('nature.ivy.wall',{x:-width*.31,y:9.46,z:dz,scale:[1.41,2.94,1.68]},
      ()=>box('moss',0,2.52,0,1.31,5.11,.29))
  }
  const heights=[-24,-12,-4,4,11,top]
  const face=i=>.7*sin(4*seed+i)-i*.53
  for(let i=0;i<5;i++) {
    const low=heights[i],high=heights[i+1],u=face(i)
    box(i%2?'arch':'pier',0,(low+high)/2,(u-7.1)/2,width+.07,high-low,7.1+u)
    box(i%2?'lintel':'key',0,high-.24,u-.17,width+.21,.48,1.43)
    if(lod) {
      const dx=width*.21*sin(seed*8+i)
      box('pier',dx,high-.87,u+.19,width*.54,.57,.79,0,0,.046*cos(i+seed))
      box('arch',-width*.37,(low+high)/2,u+.38,width*.17,high-low,.98)
    }
  }
  // 顶层风化面错开走向，露出斜裂隙，三面岩肩共用玄武岩和风化石批次。
  for(const s of sides) {
    const tilt=.18*sin(seed*3+s),height=3.1+1.35*cos(seed+s)
    box('pier',s*width*.225,top-height*.5-.55,-4.22,width*.43,height,4.04,
      .11,tilt,tilt,0xb0b6ca)
    box('arch',s*width*.23,top-height-.35,face(4)+.04,width*.41,.47,1.14,
      .06,tilt,-tilt)
  }
  // 扶壁的脚入水，收分至顶层的石檐下。
  const bx=width*.39
  box('pier',bx,-5.75,.41,1.7,28.5,1.48)
  box('arch',bx,9.2,-.64,1.42,7.6,1.74,-.24)
  for(const y of [-11.7,-3.7,4.3,12.8]) box('key',bx,y,y>5?-1.32:.52,2.03,.59,1.81)
  if(!lod) return
  const u=face(3),x=-width*.08,gate=width*.37
  // 内壁留暗，细石肋从两侧合拢成尖券；灯龛先接壁，再向外悬挑。
  box('pier',x,6.12,u+.18,gate,4.34,.44,0,0,0,0x34394b)
  for(const s of sides) {
    box('key',x+s*gate*.5,6.11,u+.46,.39,4.4,.67)
    box('arch',x+s*gate*.25,9.33,u+.34,gate*.5,2.84,.43,0,0,-s*.51)
    box('lintel',x+s*gate*.25,9.37,u+.58,Math.hypot(gate*.5,2.32)+.27,.51,.68,0,0,-s*Math.atan(4.64/gate))
  }
  box('key',x,10.44,u+.7,.86,1.21,.8)
  if(niche) {
    const lamp=p.phase.lit?'gas':'pane'
    box('shaft',x,8.81,u+.91,1.83,.32,1.54)
    box(lamp,x,7.71,u+1.26,1.07,1.88,.65)
    box('shaft',x,6.67,u+.93,1.55,.22,1.33)
    box('shaft',x,7.71,u+1.63,.13,1.96,.13)
  }
  const drain=face(0)
  box('pier',x,-14.67,drain+.21,gate,4.92,.54,0,0,0,0x202637)
  // 排水孔只有外露的半圆券，六块楔石即可，避免在崖体内重复砌整座桥。
  repeat(6,i=>{
    const a=i*PI/6,b=(i+1)*PI/6,dx=gate*.5*(cos(b)-cos(a)),dy=1.64*(sin(b)-sin(a))
    box(i===2||i===3?'key':'arch',x+gate*.5*cos(a)+dx*.5,-14.12+1.64*sin(a)+dy*.5,
      drain+.61,Math.hypot(dx,dy)+.1,.52,.7,0,0,Math.atan2(dy,dx))
  })
  for(const s of sides) box('key',x+s*gate/2,-15.44,drain+.64,.49,3.4,.72)
  if(p.fine) repeat(5,i=>box('shaft',x+gate*(i-2)/6,-14.6,drain+.75,.14,3.91,.17))
}

function gorge(p,w,hd,street) {
  const {box,lod,phase}=p,hw=w/2
  // 北墙为整条峡谷的远景。桥间换层路径穿过 x=0，双侧退让，避免升降井被封住。
  const gap=street?5:0,bay=(hw+12-gap)/5
  for(const s of sides) {
    repeat(5,i=>{
      const x=s*(gap+(i+.5)*bay),seed=i*7+s
      const z=-(hd+16.9)
      p.place(x,0,z,()=>crag(p,bay,16+(i*5+s+7)%7,seed,true))
      if(phase.lit && i===3) p.light('niche'+s,[x-bay*.08,7.71,z+2.4],0xffb45d,6,18)
    })
    // 两侧桥头断成前后两翼，z=±6 之间给横向通路。扶壁在地表以下锚住平台。
    const reach=hd+12,step=(reach-6)/3
    for(const t of sides) {
      repeat(3,i=>{
        const z=t*(6+step*(i+.5)),x=s*(hw+(street?6.5:6.9))
        p.place(x,0,z,()=>crag(p,step,14+(i*3+t*s+7)%7,9*i+3*t+s,i!==1),-s*PI/2)
      })
      for(const z of [t*(hd-5),t*(hd+10.8)]) {
        const anchor=Math.abs(z)>hd
        const y=anchor?(t<0?(street?7.5:-5):street?-7:-6.5):0
        box('arch',s*(hw+4),y-5.3,z,13.83,1.46,2.2,0,0,-s*.68)
        box('key',s*(hw+1),y-1.84,z,3.6,1.54,2.64)
      }
    }
  }
  channel(p,w+34,2*(hd+49),waterY)
  siblingBridge(p,street?-7:-6.5,hd+(street?11.5:10.5),w,street)
  siblingBridge(p,street?7.5:-5,-(hd+(street?11.5:12)),w,street)
}

// 北岸第一块门牌为水巷。按门槛挖出阶梯和船坞，其余临水建筑、通路均有石基承托。
function lowQuay(p,w,d,mode) {
  const {k,box,model}=p,hw=w/2,hd=d/2,level=quayWaterY
  const lot=p.ctx.doors?.find(f=>f.id?.endsWith(mode==='maw'?'.tenth_arch_maw':'.river_steps'))
  const cx=lot?.at.x??-14,z=lot?.at.z??-8,r=8.85
  function bench(a,b,z0,z1){
    box('pier',(a+b)/2,-3,(z0+z1)/2,b-a,5.41,z1-z0)
    box('quay',(a+b)/2,-.16,(z0+z1)/2,b-a,.32,z1-z0)
  }
  channel(p,w+32,d+95,level)
  bench(-hw,hw,z,hd)
  bench(-hw,cx-r,-hd,z)
  bench(cx+r,hw,-hd,z)
  for(const s of sides){
    for(const dz of [2,6,10,14]){
      model('arch.quayWall',{x:cx+s*(r+.17),y:-2.06,z:z-dz,yaw:-s*PI/2},
        ()=>box('arch',0,1,0,4,2,.75))
    }
    // 浸水阶脚的两种深度决定白沫宽窄。
    box('arch',cx+s*(r-.35),level-.35,(z-hd)/2,.81,.29,z+hd)
    k.add('railing',{x:cx+s*5.75,z:z+.04,w:6.1})
    prop(p,'gasLamp',cx+s*3.14,0,z+.42,1.02)
    const x=s*24
    for(let i=0;i<10;i++)box('arch',x,-.175-i*.15,hd+.21+i*.42,4.63,.23,.426)
    prop(p,'mooringPost',x-s*2.93,0,hd-.48)
    prop(p,'rope',x+s*3.1,0,hd-.7)
    model('street.fishingBoat',{x,y:level,z:hd+6.31,yaw:s*.13},()=>box('ink',0,.15,0,6.21,.62,1.7))
  }
  for(let x=-hw+3;x<hw-1;x+=4) {
    if(Math.abs(Math.abs(x)-24)<4||Math.abs(x)<4.1)continue
    p.model('arch.quayWall',{x,y:-2.03,z:hd-.01},()=>box('arch',0,1,0,4,2,.8))
    box('pier',x,level-.31,hd+.61,4,.35+.12*sin(x),.72+.3*sin(x))
    if(x%3===0) {
      p.model('street.pierPost',{x,y:level-.34,z:hd+1.53},()=>p.cyl('ink',0,.78,0,.21,.26,1.6))
      p.model('nature.reeds',{x:x-.65,y:level-.41,z:hd+1.16,scale:.74},()=>p.cyl('leaf',0,.73,0,.05,.23,1.46))
    }else if(x%3===1)prop(p,'gasLamp',x,0,hd-.58)
    else prop(p,'mooringPost',x,0,hd-.5)
  }
  siblingBridge(p,12,-hd-22,w,true)
}

function cliff(p,mode,w,d) {
  const {box,cyl,place,lod}=p
  const hw=w/2,hd=d/2
  const waterside=['maw','dock'].includes(mode)
  const gallery=['arcade','cellar','foyer'].includes(mode)

  if(waterside) {
    lowQuay(p,w,d,mode)
  } else {
    box('quay',0,-.77,0,w,1.54,d)
    box('pier',0,-10.2,0,w-.6,17.4,d-.58)
    // 峭壁区段四周加石质承托扶壁与临峡护栏，杜绝光秃大平板边沿。
    for(const s of sides) {
      canyonBalustrade(p,-hw+1,-5.5,s*(hd-.45))
      canyonBalustrade(p,5.5,hw-1,s*(hd-.45))
      for(let x=-hw+6;x<=hw-6;x+=12) {
        box('arch',x,-6.8,s*(hd+.35),1.9,13.6,1.6)
        if(lod && Math.abs(x)>6) box('key',x,-.28,s*(hd+.55),2.2,.65,1.9)
      }
    }
    if(mode==='tower' || mode==='arcade' || mode==='rail') {
      // 钟楼蓝图实际路面深 44m，外侧另有两米石肩。景观用 24m 半深，路面、街口仍用实际深度。
      gorge(p,w,mode==='tower'?24:hd,false)
    } else {
      channel(p,w+28,d+68,-8.32)
      for(const s of sides) repeat(10,i=>{
        const x=(i-4.5)*w/10,z=s*(hd+17)
        if(Math.abs(x)<7) return
        const h=24+5*sin(3*i)
        cyl('pier',x,h/2-15,z,4.6,6.1,h,7)
      })
    }
  }
  if(gallery) {
    for(const s of sides) for(const x of [-39.55,-25.55,-11.55,11.55,25.55,39.55]) {
      const z=s*(hd+(mode==='arcade'?(s>0?7.6:9.1):10.5))
      place(x,11.5,z,()=>vault(p,14,6.4,4.6,'point','arch'))
      const base=mode==='arcade'?(s>0?-6.5:-5):-3.5
      for(const t of sides) box('pier',x+t*6.46,(11.5+base)/2,z,1.33,11.5-base,mode==='arcade'?1.4:3.2)
      if(mode==='foyer') box('claret',x,6,z,4,9,.14)
    }
  }
  if(mode==='rail') {
    for(const x of [-1.25,1.25]) box('shaft',x,.035,0,.095,.056,d)
    repeat(32,i=>box('ink',0,.01,(i-15.5)*d/32,3.1,.02,.28))
    // 谷口双铁轨门拱
    gasArch(p,-26,6.4,true)
    gasArch(p,26,6.4,true)
  }
}

function ornament(p,mode,x,z,s) {
  const {box,ring,rod}=p
  p.place(x,0,z,()=>{
    if(mode==='court'||mode==='oath'){
      box('pier',0,.73,0,1.66,1.46,1.31)
      box('key',0,1.52,0,1.86,.13,1.48)
      prop(p,mode==='court'?'gavel':'sealPress',0,1.63,0)
    }else if(mode==='flowerBox'){
      prop(p,'flowerBox')
    }else if(mode==='drive'||mode==='foyer'){
      for(const t of sides) prop(p,'bollard',t*1.45,0,0)
      p.curve('claret',9,t=>[(t-.5)*2.9,.8-.43*sin(t*PI),0],.076)
    }else if(mode==='medical'||mode==='watch'){
      p.cyl('shaft',0,1.21,0,.14,.3,2.42)
      prop(p,mode==='medical'?'specimen':'fogCamera',0,2.39,0,.71)
      ring('penny',0,2.87,0,.56,.061)
    }else if(mode==='books'||mode==='market'||mode==='cellar'){
      for(const q of sides) box('ink',q*1.19,1.23,0,.11,2.46,.11)
      repeat(6,i=>box(i%2?'ink':'claret',i*.42-1.05,2.46,0,.42,.098,1.81,.18))
      prop(p,mode==='books'?'bookstall':'contraband',0,0,0,.93)
    }else if(mode==='ruins'||mode==='maw'||mode==='dock'){
      repeat(4,i=>p.cyl('arch',i*.64-.94,.11,0,.36,.4,.56+.33*cos(i),6))
      prop(p,'bollard',0,.34,0)
    }else prop(p,mode==='arcade'?'noticeBoard':mode==='tower'?'valve':'timetable')
  },s<0?0:PI)
}

function liftArcade(p) {
  const {box,rod,ctx}=p
  const stops=ctx.stops??[0,12,24,36,48],active=ctx.at?.y??(ctx.floor??0)*3,top=stops.at(-1)+5
  for(const s of sides) for(const z of [-3.81,3.81]) {
    box('pier',s*14.83,top/2,z,.88,top,.91)
    for(const h of stops) box('key',s*14.83,h+.17,z,1.12,.56,1.09)
    box('shaft',s*2.33,top/2,z,.19,top,.18)
    rod('penny',[s*2.33,top,z],[s*2.33,active+3,z],.053)
    box('shaft',s*2.33,active+1.5,z,.23,3,.24)
    box('key',s*8.41,top,z,13.4,.42,.45)
  }
  for(const z of [-3.81,3.81]) {
    box('penny',0,active+3,z,4.81,.17,.23)
    box('shaft',0,top,z,5.11,.36,.54)
  }
  for(const y of stops) {
    if(y<=0||y>active) continue
    for(const s of sides) {
      box('quay',s*8.51,y-.23,0,12.36,.46,7.61)
      for(const z of [-3.76,3.76]) {
        repeat(3,i=>p.k.add('railing',{x:s*(8.51+4.11*(i-1)),y,z,w:4.11,h:1.17,d:.23}))
        p.curve('arch',16,t=>[s*(8.51+6.16*cos(t*PI)),y-6.1+5.41*sin(t*PI),z],.37)
      }
      if(y===active) prop(p,'gasLamp',s*13.21,y,-3.61)
    }
    if(y===active) box('ink',0,y-.23,0,4.66,.46,7.61)
  }
}

// 黄铜标线区分车行道和步道，路口留出进出门、横穿与通往阶梯的连续铺装。
function clockMosaic(p,r) {
  const {box,ctx,k}=p
  // kit 的局部变换只有水平转角。单独装配表盘批次，把朝 +Z 的正面转至 +Y。
  if(k.hasModel('arch.clockFace.t2')&&typeof ctx.motion==='function'){
    ctx.motion({id:ctx.id+'.inlay',pivot:[0,.014,0],
      draw:m=>m.add('clockFace',{w:2*r,h:2*r,d:.02,remap:{marble:'weatheredStone'}}),
      update(group){group.rotation.x=-PI/2}})
  }else{
    p.cyl('arch',0,.01,0,r,r,.008,48)
    p.ring('penny',0,.015,0,r*.94,.009,PI/2)
    repeat(12,(i,a)=>box('shaft',.82*r*sin(a),.016,.82*r*cos(a),.091,.006,r*.17,0,a))
    box('penny',r*.23,.022,r*.305,.094,.006,r*.764,0,.646)
    box('shaft',-r*.215,.018,r*.105,.122,.006,r*.479,0,-1.116)
  }
  repeat(24,(i,a)=>{
    const distance=r+.18
    box(i%3?'pier':'penny',distance*sin(a),.012,distance*cos(a),distance*.239,.009,.225,0,a)
  })
}
function paving(p,mode,onBridge,w,d) {
  const {box,lod}=p
  const tower=mode==='tower'
  const shoulder=({tower:'graniteRose',drive:'arch',court:'key',flowerBox:'arch',foyer:'graniteRose',dock:'crown',maw:'pier'})[mode]??'pier'
  for(const s of sides) {
    box(shoulder,0,.004,s*5.51,w,.008,2.85)
    box('pier',0,.008,s*4.16,w,.013,.36)
    box('bronze',0,.016,s*4.27,w,.009,.043)
    for(const t of sides) {
      const x=s*14+t*4
      box('penny',x,.012,0,.044,.012,8.11)
      box('pier',x+s*.126,.01,0,.182,.01,8.14)
    }
    if(lod)for(let x=-44;x<=44;x+=8){
      if(!x)continue
      box('shaft',x,.016,s*4.08,.7,.008,.27)
      repeat(6,i=>box('coal',x-.268+.107*i,.021,s*4.08,.064,.006,.216))
    }
  }
  if(mode!=='rail'&&mode!=='arcade'){
    const r=tower?3.67:onBridge?2.61:2.33
    p.cyl('graniteRose',0,.002,0,r+.46,r+.46,.01,24)
    clockMosaic(p,r)
    for(const s of sides)for(const t of sides) {
      const x=s*(r+.87),z=t*(r+.87)
      box('pier',x,.009,z,.67,.006,.67,0,PI/4)
      box('penny',x,.015,z,.38,.006,.38,0,PI/4)
      box('key',x,.021,z,.18,.006,.18)
    }
  }
  if(mode==='foyer'){
    for(const s of sides) {
      box('plush',s*14,.014,0,5.4,.015,13.95)
      for(const t of sides)box('penny',s*14+t*2.52,.023,0,.056,.006,13.92)
    }
  }
  if(tower)for(const s of sides)for(const t of sides){
    const x=s*10.5,z=t*5.86
    p.k.add('column',{x,z,scale:[1.24,.31,1.24]})
    prop(p,'gasLamp',x,1.3,z,.92)
  }
  if(onBridge) {
    for(const x of [-24,24])gasArch(p,x,7.03,mode==='court'||mode==='books')
    for(const s of sides)for(const t of sides) {
      const z=s*(d/2-.84)
      prop(p,'mooringPost',t*4.51,0,z,.89)
      if(lod)prop(p,'rope',t*4.66,0,z-s*1.16,.75)
    }
  }
}

function dais(p,x,z,n) {
  // 石台与灌木落在同一支座上，枝条不跨到门前。
  p.box('pier',x,.254,z,.88,.51,.85)
  p.box('key',x,.525,z,.96,.088,.94)
  p.model('nature.bush.'+n,{x,y:.53,z,scale:.68},()=>p.ball('leaf',0,.36,0,.49,.52,.49))
}
// 白帘桥北巷通往升降台。窗洞与矮墙分列石券两侧，给六米通路留出完整净宽。
function northPassage(p) {
  const {k,box,cyl,phase}=p,z=-15.42
  k.add('arch',{z,w:11.6,h:5.65,d:1.32,tier:2,mat:'weatheredStone',trim:'granite'})
  for(const s of sides){
    const x=s*4.13
    box('arch',x,1.46,z+.61,1.39,2.92,1.24)
    for(const y of [.24,2.72])box('key',x,y,z+.61,1.58,.21,1.47)
    k.add('glassWindow',{x,y:.83,z:z+1.32,w:.93,h:1.52,d:.29,lights:false,
      remap:{light:phase.lit?'paper':'darkWood'}})
    // 沿巷折回低石栏，两道浅色路缘引向门内。
    box('arch',x,.36,z+2.45,.44,.72,2.52)
    box('key',x,.73,z+2.45,.53,.12,2.59)
    box('key',x,.48,z+3.71,.62,.96,.62)
    box('crown',x,.99,z+3.71,.72,.12,.72)
    box('arch',s*3.19,.007,-14.04,.36,.014,13.84)
  }
  // 铁罩吊灯下沿高于三米，只在券下留一处暖光。
  const drop=3.58
  p.rod('shaft',[0,5.61,z],[0,drop+.38,z],.032)
  cyl('shaft',0,drop+.33,z,.087,.357,.21,8)
  cyl(phase.lit?'paper':'pane',0,drop,z,.295,.188,.47,8)
  cyl('penny',0,drop-.27,z,.226,.11,.093,8)
  if(phase.lit)p.light('passage',[0,drop,z],0xffc98c,.54,7.4,0,1,{kind:'paper',drop,pool:3.12})
}
function promenade(p,mode,left,right,bridge) {
  const {k,lod,box,phase}=p
  const ward=mode==='flowerBox'
  // 主交叉口先装灯，四处落点都在双向通路外缘。
  for(const s of sides)for(const t of sides) {
    const x=t*5.69,z=s*4.97,yaw=s<0?0:PI
    prop(p,'gasLamp',x,.009,z,1.07)
    if(!lod)continue
    prop(p,'bollard',t*4.46,0,s*4.33,.8)
    prop(p,ward||s*t<0?'flowerBox':'bench',t*7.43,0,s*5.61,.94,yaw)
    prop(p,'bollard',t*9.06,0,s*4.5,.71)
    dais(p,t*5.64,s*6.44,s*t>0?3:1)
    const feature=({flowerBox:'bench',watch:'fogCamera',books:'bookstall',rail:'luggage',foyer:'playbill',
      dock:'mooringPost',maw:'bollard',drive:'letterBox',market:'contraband'})[mode]
    if(mode!=='tower')prop(p,feature??(s*t<0?'hydrant':'noticeBoard'),t*10.67,0,s*6.33,.85,yaw)
    prop(p,'flowerBox',t*17.86,0,s*6.39,.93,yaw)
    prop(p,'bollard',t*16.27,0,s*4.45,.87)
    prop(p,'gasLamp',t*19.48,0,s*5.17,.97)
    if(p.fine) {
      prop(p,s*t<0?'letterBox':'hydrant',t*21.52,0,s*6.18,.77,yaw)
      // 门前是齐地排水槽与嵌铜踏石，长椅背后的花枝和立柱都不横跨步道。
      for(const u of [-1,1]){
        box('pier',t*14+u*1.34,.015,s*6.2,.24,.014,1.57)
        box('penny',t*14+u*1.34,.022,s*5.51,.12,.006,.12,0,PI/4)
      }
    }
    // 沿街橱窗下的二级灯串，弧线两端收在铁杆上。八个发光芯共用街灯光池。
    if(ward||mode==='market'||mode==='foyer'||mode==='books'||mode==='watch') {
      const h=3.37
      for(const u of [6.31,11.91]){
        p.rod('shaft',[t*u,.01,s*6.82],[t*u,h,s*6.82],.038)
        p.cyl('penny',t*u,h,s*6.82,.073,.073,.16,8)
      }
      p.model('street.stringLights',{x:t*9.11,y:h,z:s*6.82,w:5.6,lights:false,remap:phase.lit?{}:{light:'parchment'}},
        ()=>p.curve('shaft',9,r=>[5.6*r-2.8,-.51*sin(r*PI),0],.034))
    }
    const name=s*t>0?left:right,top=supported.has(name)?.91:0
    const at=t*(mode==='rail'?28:26.51)
    if(top)k.add('crates',{x:at,z:s*6.19,scale:[.97,.606,.67]})
    prop(p,name,at,top,s*6.19,.84,yaw)
    k.contact(at,0,s*6.19,1.78,1.36)
    if(!bridge)prop(p,'gasLamp',t*23.73,0,s*4.94)
    prop(p,'bollard',t*(mode==='rail'?29.65:29.05),0,s*4.54,.86)
    prop(p,'flowerBox',t*30.44,0,s*6.11,.95,yaw)
    prop(p,'gasLamp',t*32.03,0,s*5.23)
    prop(p,'bench',t*37.47,0,s*5.41,.92,yaw)
    ornament(p,mode,t*41.2,s*6.25,s)
    prop(p,'gasLamp',t*43.37,0,s*4.96)
    k.add(s*t>0?'crates':'barrelStack',{x:t*45.6,z:s*6.18,scale:.86,yaw})
    if(!p.fine)continue
    // 近景栅栏在交叉口外侧，枝蔓向墙面回收。框景批次沿用清单 noPick。
    p.model('nature.frame.fence',{x:t*6.45,z:s*7.39,w:3.36,h:1.09,yaw},()=>k.add('railing',{w:3.36}))
    p.model('nature.frame.leaves',{x:t*5.64,y:.62,z:s*7.82,w:1.52,h:1.09,d:1.15,yaw},()=>p.ball('leaf',0,.45,0,.47,.51,.41))
    for(const u of [4.7,8.62,20.49,28.82,40.16]){
      const x=t*u,z=s*(6.5+.18*cos(u*2))
      p.model('nature.grass.tuft.1',{x,z,scale:.63},()=>p.cyl('leaf',0,.1,0,.04,.14,.21,5))
      if(ward)p.model('nature.flowers.1',{x:x+.24*t,z,scale:.56},()=>p.ball('leaf',0,.13,0,.12,.17,.11))
    }
  }
}

export function build(k,ctx) {
  const p=paint(k,ctx),id=slug(ctx),[left,right,mode]=streets[id]??['bookstall','rareBooks','books']
  const onBridge=id.startsWith('span')
  const w=ctx.width??96,d=ctx.depth??(onBridge?42:48)

  if(!onBridge) {
    cliff(p,mode,w,d)
  } else {
    gorge(p,w,d/2,true)
  }

  if(mode==='arcade') liftArcade(p)
  if(id==='span3_whitecurtain')northPassage(p)

  // 地块承托石肩：仅给非桥面悬崖建筑补齐外侧石托（桥上建筑由桥体与拱肩承托）。
  if(!onBridge && !['maw','dock'].includes(mode)) {
    const lots=ctx.doors?.filter(f=>f.solid).map(f=>[f.at.x,Math.sign(f.at.z)])??[[-14,-1],[14,1],[14,-1],[-14,1]]
    for(const [x,s] of lots) {
      const reach=mode==='tower'||mode==='arcade'||mode==='rail'?5.4:8.8
      p.box('pier',x,-.63,s*(d/2+reach/2),19,1.24,reach)
      for(const dx of [-7,0,7]) p.rod('arch',[x+dx,-1.35,s*(d/2+reach-.6)],[x+dx,-7.2,s*(d/2-.6)],.62)
    }
  }

  paving(p,mode,onBridge,w,d)

  promenade(p,mode,left,right,onBridge)
}
