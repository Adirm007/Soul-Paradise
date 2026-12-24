import { bridgePalette, paint, repeat, sides, slug } from './materials.js'
import { bookBay, corbels, prop, streetFigure } from './props.js'
import { vault } from './landmarks.js'
import { destination, revetment, riverBank, scarp, shelf, shorePlan, skyline } from './banks.js'
import { inRing } from '../../layout.js'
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
  if(ctx.districtLayout)return sculpt(p,id)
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
// 桥下的黑河、街面、楼板、栏杆与石梯由 terrainSkin 读同一组轮廓。
// 这里只补外露的崖脚、桥群纵深、城内配景和有实际坐标的灯光。
const sections=[
  ['covered',.69],['threeArch',2.84],['steelCurtain',.92],['towerGate',.638],
  ['rowhouseDeck',.672],['doubleDeck',3.012],['suspension',.787],['marketTimber',.836],['fiveArchOld',2.94]
]

// 左右岸在桥轴方向的退距、峡谷在上下游的偏移、邻跨型和上下游高度。
// 低街顺河转九十度，水门的通航口落在两岸之间。
const valley={
  clock_spire:       [23,21, 6, 2, 0, 1,  7,  0],
  span1_judges:      [25,20, 3,-5, 0, 2,  5,-12],
  span2_nobles:      [21,22,-3,-7, 1, 3, 12,-12],
  span3_whitecurtain:[24,24,-8, 5, 2, 4, 12,-12],
  span4_blackstone:  [20,19, 3, 7, 3, 5, 12,-12],
  span5_bookstreet:  [24,22,-6, 4, 4, 6, 12,-12],
  gorge_gate:        [23,24, 4,-5, 4, 5, 12,  0],
  span6_anatomy:     [22,21, 7,-6, 5, 7, 12,-12],
  cliff_arcades:     [24,17,-5, 4, 5, 7, 12,-12],
  span7_lantern:     [18,19,-7, 2, 6, 8, 12,-12],
  span8_market:      [21,22, 4,-6, 7, 9, 12,-12],
  span9_oldspan:     [20,22, 7, 3, 8, 0, 12, -6],
  arches_market:     [17,19,-3, 7, 9, 0, 12,  3],
  red_velvet_under:  [20,18, 4,-4, 0, 9,  6, 12],
  riverside_low:     [21,18,-5, 2, 0, 8,  9, 13],
  tenth_arch:        [15,17, 5,-3, 9, 0, 11,  8]
}

// 挡墙落到碎裂的页岩脚，纵向侧棱埋入墙内，不外插薄板。
function outcrop(p,w,h,i,reach){
  if(h<1.2)return
  const n=Math.ceil(w/4.6)
  for(let j=0;j<n;j++){
    const a=i*3.54+j*4.37,face=sin(a)
    const u=w*((j+.5+.17*face)/n-.5)
    const drop=Math.min(h,3.8+1.51*cos(a*.72))
    // 上部石砌扶壁和台地咬接，下部岩脊外宽内窄，向河床展脚。
    p.box('arch',u,-drop*.5,-.04,Math.min(1.33,w/n*.54),drop,.81,-.16)
    p.box('key',u,-drop+.31,.23,Math.min(1.54,w/n*.57),.49,1.2)
    p.place(u,-(h+drop*.55)/2,-.35,()=>p.cyl('strataRock',0,0,0,.51,1,h-drop*.49,7,0x9097ac),
      .3*face,[w/n*.91,1,reach*(4.26+1.49*face)])
  }
}
// 上部与基座分批。前方的楼、桥和独立墩随镜头退让，下面的河岸始终闭合。
function silhouette(p,name,draw,kind='bridge',lightId,{backdrop=false,bank,bridgeSupport,lotSupport}={}){
  if(!p.ctx.motion)return draw(p)
  p.ctx.motion({id:p.ctx.id+'.'+name,pivot:[0,0,0],draw:k=>draw(paint(k,p.ctx)),
    update(group){
      if(group.userData.cutKind===kind)return
      group.userData.cutKind=kind
      // 各段独立让视。没有位移动画的街景可共享同材质的索引段。
      if(!bank&&!bridgeSupport&&kind!=='bridge')group.userData.staticScenery=true
      if(bridgeSupport)group.userData.bridgeSupport=bridgeSupport
      if(lotSupport)group.userData.lotSupport=lotSupport
      if(lightId)group.userData.lightId=lightId
      if(backdrop)group.userData.layer='backdrop'
      // 街区挂点和公共接岸共用本区原点。真街区接替代画时，岸门及基座随接岸一同退出。
      if(bank)group.parent?.parent?.getObjectByName?.('far-bank/'+bank)?.add(group)
    }})
}

// 桥面与上部廊桥独立，承重石拱、压顶及墩脚由同一分孔表放样，端墩插入两岸。
function viaduct(p,key,top,bed,left,right,side,variation){
  const [name,y0]=sections[key-1]??['footArch',2.971]
  const w=right-left,count=key===9?5:key===4?3:key===1?2:3+(variation%2)
  const pitch=w/count,depth=4.42+.42*(variation%4),height=top-bed
  const rise=Math.min(.48*pitch,height*.42)
  const face=-side*depth/2
  p.k.addModel('arch.bridgeSpan.'+name+'.l24',{x:left,y:top-y0,w,d:depth,lod:1,lights:false,remap:bridgePalette(p)})
  p.box('damp',(left+right)/2,top-.52,0,w,1.11,depth)
  p.box('key',(left+right)/2,top-.52,face,w,.27,.48)
  for(let i=0;i<count;i++){
    p.place(left+pitch*(i+.5),top-.22,0,()=>{
      vault({...p,lod:0,fine:false},pitch,rise,depth-.27,key%2?'point':'round','key')
    })
  }
  for(let i=0;i<=count;i++){
    const x=left+i*pitch,r=i===0||i===count?2.26:1.17
    p.box('damp',x,top-height/2-.28,0,r*2,height,depth+.05)
    p.cyl('pier',x,top-height/2-.34,face,r*.67,r,height,7)
    for(const drop of [1.26,1.57+rise,height-.31])
      p.box('arch',x,top-drop,0,r*2+.32,.56,depth+1.32)
    p.box('key',x,top+.42,face,.74,1.28,.74)
    p.cyl('shaft',x,top+1.48,face,.073,.14,1.02,7)
    p.ball(p.phase.lit?'gas':'pane',x,top+2.05,face,.22,.29,.22)
    p.cyl('penny',x,top+2.34,face,.053,.32,.19,7)
  }
}

// 邻桥低于两侧坡顶的部分入隧。护墙从拱腹落到刚挖开的路堑，
// 柱脚和券背都接到岩层；高跨则通往一侧的看守廊或灯塔，不封桥心。
function abutment(p,x,side,top,bed,key,index){
  const h=top-bed,depth=4.42+.42*(index%4)
  p.place(x,top,0,()=>{
    p.box('pier',0,-h/2-.18,-3.15,7.25,h,7.25)
    p.box('key',0,-.21,-3.15,7.54,.53,7.41)
    const r=depth/2+.08
    if(top<0){
      const arch=5.83+.26*(key%4),rise=1.38+.14*(key%3)
      p.box('pier',0,arch-.18,-2.48,depth+2.51,.69,3.32)
      p.box('key',0,arch+.28,-2.48,depth+2.72,.28,3.54)
      p.place(0,arch, -2.48,()=>vault({...p,lod:0,fine:false},2*r,rise,2.93,
        key===3||key===7?'point':key===5?'basket':'round','key'))
      p.box('pier',0,arch*.43,-6.47,7.26,arch,1.1)
      for(const s of sides){
        p.box('damp',s*(r+.38),arch*.45,-3.21,.92,arch*.94,5.4)
        p.box('arch',s*(r+.38),.42,-.56,1.09,.84,1.11)
        p.box('key',s*(r+.38),arch-1.4-rise,-.61,1.27,.51,1.22)
        if(key%2)p.box('penny',s*r,1.86,-.24,.21,2.91,.19)
      }
    }else{
      const flank=side*(index%2?1:-1)
      const tower=(index+key+side)%3===0
      const height=tower?5.86:3.17
      p.box('shale',flank*2.09,height*.5,-4.72,2.84,height,3.64)
      p.box('key',flank*2.09,height,-4.72,3.18,.31,4.08)
      p.box('shaft',flank*2.09,height-.94,-2.84,1.17,1.27,.24)
      p.box(p.phase.lit?'gas':'pane',flank*2.09,height-.94,-2.69,.92,.89,.09)
      if(tower)p.cyl('tileRoof',flank*2.09,height+1.09,-4.72,.26,2.54,2.19,6)
      p.box('arch',-flank*3.26,.57,-3.26,.64,1.11,6.57)
    }
  },-side*PI/2)
}

// 按跨区通路局部标高切低河岸，避免用一整块岩石横截弧梯和渡口。
function approach(p,angle){
  const points=[]
  const local=({x,z,y},w)=>points.push({x:x*cos(angle)-z*sin(angle),z:x*sin(angle)+z*cos(angle),y,w})
  for(const c of p.ctx.terrainPlan?.links??p.ctx.districtLayout.connections){
    const line=c.steps?.anchors??c.centerline
    for(let i=1;i<line.length;i++){
      const a=line[i-1],b=line[i],n=Math.ceil(Math.hypot(a.x-b.x,a.z-b.z))||1
      for(let j=0;j<=n;j++){
        local({x:a.x+(b.x-a.x)*j/n,z:a.z+(b.z-a.z)*j/n,y:a.y+(b.y-a.y)*j/n},c.width/2+.64)
      }
    }
  }
  // 岩肩绕开接岸屋、下沉院、外墙与折返台。沿边采样，以免长边中段漏判。
  const reserve=(ring,y,w)=>{
    for(const [i,a] of ring.entries()){
      const b=ring[(i+1)%ring.length],n=Math.ceil(Math.hypot(a.x-b.x,a.z-b.z)/1.65)
      for(let j=0;j<n;j++)local({x:a.x+(b.x-a.x)*j/n,z:a.z+(b.z-a.z)*j/n,y},w)
    }
  }
  for(const s of p.ctx.districtLayout.surfaces)reserve(s.outline,s.elevation.y,.55)
  for(const l of p.ctx.districtLayout.lots)reserve(l.footprint,l.base.y,.4)
  for(const n of p.ctx.terrainPlan?.neighbors??[]){
    const {at,approach}=n,yaw=Math.atan2(approach.x-at.x,approach.z-at.z)
    for(let i=1;i<=9;i+=2)local({x:at.x-sin(yaw)*i,z:at.z-cos(yaw)*i,y:at.y},n.width/2+1.89)
  }
  return points
}

function oppositeBank(p,id){
  const {ctx}=p,d=ctx.districtLayout,bed=d.backdrop.find(s=>s.kind==='water').height-1.84
  const [west,east,north,south,up,down,high,low]=valley[id]
  const estuary=id==='riverside_low'||id==='tenth_arch'
  const angle=estuary?PI/2:d.lots.flatMap(l=>l.subHooks??[])[0]?.yaw??0
  const along=(q,fn)=>q.place(0,0,0,fn,angle)
  const routes=approach(p,angle)
  const index=west*3+east+up+south
  const spans=new Map(sides.map(s=>[s,s*Math.max(32+index%4,...routes.map(t=>s*t.z+t.w+5.18))]))
  const cut=(x,z,w,h)=>routes.filter(t=>Math.abs(t.x-x)<w+t.w&&Math.abs(t.z-z)<h+t.w)
  // 远岸与两侧山肩交叠。井口上层的四面高壁独立让视，底部埋入后坡。
  const seed=Object.keys(valley).indexOf(id)*5.77+index
  for(const side of sides){
    const end=Math.max(49,Math.abs(spans.get(side))+5.72)
    riverBank(p,'bend.'+side,angle,side,null,bed,routes,seed+side*8.9,end)
    if(id==='cliff_arcades'){
      const rear=Math.max(52,...routes.map(t=>side*t.x+t.w+9.45))
      scarp(p,'rim.x'+side,angle-side*PI/2,144,rear,bed,49,16,seed+side*6.18)
      scarp(p,'rim.z'+side,angle+(side>0?PI:0),142,end+4,bed,51,15,seed+side*4.79)
    }
  }
  // 河湾向近岸切入，越过桥栏就能看见对岸的灯窗。街屋往上收，岸墙跟随路线往下让。
  const banks=[]
  // 主街下面的窄院顺着各自的墙脚收口。宽、深分开定，留出吊笼外的栈道和暗室的坡口。
  function lowerCourt(x,y,z,yaw,w,depth,use,code){
    const h=y-bed,scale=[w/10.87,1,depth/8.7]
    along(p,()=>p.place(x,y,z,()=>{
      shelf(p,h,code,use==='orchard')
      revetment(p,use,code,h)
    },yaw,scale))
    silhouette(p,'lower.'+use,q=>along(q,()=>q.place(x,y,z,()=>skyline(q,use,code),yaw,scale)),'lot')
  }
  switch(id){
    case 'span1_judges':
      // 卷宗室面向法庭的弧梯。南廊的上层茶座与公证巷相接。
      lowerCourt(4.91,-4.77,5.42,PI,7.63,8.15,'cafe',2)
      break
    case 'span2_nobles':
      // 会所后门通往半层下沉的玫瑰园，阁廊一侧留空看主拱。
      lowerCourt(-7.79,-3.54,5.62,PI,4.12,7.92,'garden',1)
      break
    case 'span3_whitecurtain':
      lowerCourt(-17.16,-2.54,-7.1,0,9.37,8.4,'garden',2)
      break
    case 'span4_blackstone':
      // 公证厅的书记员廊院在暗室东墙外。北岸是上塔石阶下的守卫龛。
      lowerCourt(-4.66,-4.26,8.91,PI,8.28,7.42,'court',5)
      lowerCourt(-8.94,-3.35,-5.18,0,5.76,3.56,'fort',3)
      break
    case 'span5_bookstreet':
      // 五桥背阴的封档廊铺浅麻毡，铜压条止在门槛与扇梯前，随连廊让视。
      silhouette(p,'archiveRunner',q=>along(q,()=>{
        q.box('vellum',0,2.564,1.72,2.91,.028,10.18)
        for(const s of sides){
          q.box('claret',1.26*s,2.582,1.72,.24,.015,10.16)
          q.box('penny',1.06*s,2.582,1.72,.049,.015,10.16)
          q.box('penny',0,2.589,1.72+s*5,2.94,.019,.12)
        }
        for(const z of [-2.97,6.41])q.box('bile',0,2.582,z,2.09,.015,.084)
        // 书脊式边饰与馆藏印记，中央留出清晰的行走带。
        for(const s of sides){
          for(let i=0;i<10;i++)q.box('gilt',s*1.26,2.595,i-2.76,.19,.013,.072)
          for(const z of [-2.23,5.66])q.box('claret',s*.54,2.582,z,.47,.015,.47,0,PI/4,0)
        }
      }),'bridge',undefined,{bridgeSupport:d.surfaces.find(s=>s.id.endsWith('.seal')).id})
      silhouette(p,'archiveCases',q=>along(q,()=>{
        // 栏杆内侧放待校样书，长边平行护栏，和门口的主路分开。
        for(const [z,w] of [[-1.74,2.29],[4.9,1.62]]){
          q.box('calf',1.76,2.92,z,.59,.74,w)
          q.box('penny',1.76,3.3,z,.64,.065,w+.08)
          prop(q,'rareBooks',1.76,3.34,z-.22,.54,PI/2)
          q.box('vellum',1.76,3.35,z+w*.29,.48,.035,.45,0,.17,0)
        }
      }),'bridge',undefined,{bridgeSupport:d.surfaces.find(s=>s.id.endsWith('.seal')).id})
      // 检字架向南望晾纸场，北边的装帧间贴排屋收口，不越过书街升降井。
      lowerCourt(7.28,-3.27,13.16,PI,8.72,5.36,'linen',3)
      lowerCourt(7.14,-3.71,-8.04,0,5.43,7.92,'bindery',7)
      break
    case 'span6_anatomy':
      // 上层讲堂外的标本柜与等候椅贴南栏，和架空玻璃廊一起退出。
      for(const [i,x] of [-6.42,-2.54,4.28].entries()){
        silhouette(p,'college.'+i,q=>along(q,()=>{
          if(i===1)prop(q,'bench',x,3,1.39,.94,PI)
          else{
            q.box('walnut',x,3.37,1.31,2.71,.74,.87)
            q.box('penny',x,3.76,1.31,2.83,.075,.94)
            for(const s of sides)prop(q,'specimen',x+.84*s,3.8,1.31,s>0?.63:.87)
            prop(q,i?'patientBooks':'scalpelCase',x,3.8,1.31,.62)
          }
        }),'bridge',undefined,{bridgeSupport:d.surfaces.find(s=>s.id.endsWith('.glass')).id})
      }
      lowerCourt(-12.23,-4.2,-10.13,-PI/2,7.29,3.78,'glass',7)
      // 教学廊背面的药草圃顺升降井斜线退进。南岸下沉小院面向验尸所的侧门。
      lowerCourt(-4.99,-2.74,-13.84,0,6.5,5.85,'garden',4)
      lowerCourt(-11.68,-4.85,8.04,-PI/2,7.92,7.86,'court',2)
      break
    case 'cliff_arcades':
      // 水门北岸的值班房沿底层站台后退，顶层能望见挡水闸的小塔。
      lowerCourt(-1.15,-3.75,-14.75,0,9.14,6.35,'belfry',3)
      lowerCourt(-10.02,-2.21,-14.12,0,8.06,6.92,'orchard',5)
      // 南岸的巡闸廊和柏园夹着泄水口。背后的岩脊止于七桥之前，留足桥下通道。
      lowerCourt(-8.67,-3.34,17.12,PI,10.91,8.12,'balcony',2)
      lowerCourt(5.79,-4.12,17.94,PI,9.33,7.79,'garden',6)
      scarp(p,'rim.spillway',PI,52,24.96,bed,29.45,6.28,5.2)
      break
    case 'span7_lantern':
      // 烟斗铺以西的灯油坊用短烟道和吊梁，在窄桥下缘留出看得到的河面。
      lowerCourt(2.32,-4.27,5.22,PI,6.61,7.32,'mill',5)
      break
    case 'span8_market':
      // 邮局侧面的雨棚跨在旧栈场的石墙上，后方留出沿岸台阶。
      lowerCourt(-11.12,-3.15,7.08,PI,6.8,7.74,'canvas',3)
      // 下层货栈面向邮局，留出通往旅馆吊笼的河面。
      lowerCourt(-5.39,-3.56,9.77,-PI*.55,8.1,9.8,'warehouse',6)
      // 邮车在桥下的西厩卸货，厩顶低于鉴定台，檐口朝向秤台。
      lowerCourt(-10.66,-3.94,-5.39,0,7.27,8.14,'stable',8)
      lowerCourt(-10.22,-1.85,-13.61,0,7.72,6.77,'press',5)
      break
    case 'span9_oldspan':
      // 北岸的守墓人小堂向第五孔开门，东侧松园顺坡落向水面。
      // 南面沿粥棚外檐设晒衣场，留出贯穿旧桥的下层巷道及其两头的梯口。
      lowerCourt(-7.48,-2.92,-10.27,0,8.33,7.96,'chapel',3)
      // 小堂门外旧石坪。近景让视时仍能看见地面分缝和嵌铜十字。
      along(p,()=>{
        for(let j=0;j<4;j++)for(let i=-2;i<=2;i++){
          const x=-7.48+i*1.48,z=-11.34-j*1.85
          p.box((i+j)%3?'arch':'pier',x,-2.905,z,1.42,.058,1.79)
          if(i===0||j===0)continue
          p.box('penny',x,-2.862,z,.063,.026,1.11)
          p.box('penny',x,-2.861,z-.23,.61,.027,.061)
        }
      })
      lowerCourt(.65,-4.41,-7.88,.19,7.18,8.08,'orchard',6)
      lowerCourt(-.27,-4.69,12.36,PI,7.12,7.16,'linen',1)
      // 晾衣架以东的柳下洗石连到晒场外墙，低于旧桥栏顶。
      lowerCourt(6.7,-4.83,11.96,PI,6.78,7.49,'wash',7)
      break
  }
  for(const side of sides){
    const shore=[]
    for(let j=-4;j<=4;j++){
      const z=j*11,i=index+j+side*5,facing=-side*PI/2
      const [inset,grade,role]=shorePlan(id,side,j)
      const bend=(z<0?north:south)*Math.min(1,Math.abs(z)/34)
      const radius=side<0?west:east
      const lip=inset?side*inset:side*(radius+1.62*cos(.265*z+side*index)-Math.abs(z)*.081)+bend
      const crossing=j!==0&&Math.abs(spans.get(Math.sign(z))-z)<8.97
      const use=role&&!crossing
      // 第十拱南边两座低院之间是退潮石滩。整块岸脚露水，避免浅斜坡只剩三角形尖角。
      const shoal=id==='tenth_arch'&&side<0&&j===0
      const natural=grade??(shoal?bed+2.49:j===0?-3.29:1.34+2.76*sin(i*1.73)+.053*Math.abs(z))
      // 优先向崖内退一进，再考虑降低庭院。桥下检修道和住家的挑楼不会压低整条岸。
      // 退下来的河沿另砌低台，寺院、温房和印局仍能从桥上看见。
      const roofLimit=u=>Math.min(...cut(u+side*3.61,z,5.45,5.37).map(t=>t.y-1.01))
      let x=lip,upper=roofLimit(x)
      if(use&&upper<natural+8.9){
        for(const shift of [2.7,5.4,8.1,10.8]){
          const u=lip+side*shift
          if(Math.abs(u)>34)break
          const room=roofLimit(u)
          if(room<=upper+2)continue
          x=u
          upper=room
          if(upper>=natural+8.9)break
        }
      }
      const depth=48-Math.abs(x)
      const clear=cut(x+side*depth/2,z,depth/2+1.49,5.91)
      const limit=Math.min(...clear.map(t=>t.y-1.21))
      const top=Math.max(bed+.23,Math.min(natural,limit,use?upper-8.9:Infinity))
      const build=use&&upper-top>4
      const edge=(q,draw)=>along(q,()=>q.place(x,top,z,draw,facing))
      // 院台嵌入自然岸线，退让过的高院下留出沿水斜坡。
      if(build)edge(p,()=>shelf(p,top-bed,i,['ridge','orchard','ruin'].includes(role)))
      if(shoal&&!clear.length)edge(p,()=>{
        p.k.addModel('nature.rockSet.boulder.m',{x:1.4,y:-.59,z:-5.7,w:7.1,h:2.46,d:5.2,yaw:.42,lod:1})
        p.k.addModel('nature.rockSet.rubble.m',{x:-2.21,y:-.19,z:-2.26,w:5.42,h:1.19,d:3.47,yaw:-.21,lod:1})
      })
      shore.push({x,z,top,build})
      if(!build)continue
      edge(p,()=>revetment(p,role,i,top-bed))
      const height=Math.min(1,(upper-top)/10.5)
      const draw=q=>edge(q,()=>q.place(0,0,0,()=>skyline(Math.abs(j)===1?q:{...q,fine:false},role,i),0,[1,height,1]))
      const near=Math.abs(j)===1||p.fine&&Math.abs(j)===2&&top+10.5*height>8.6
      if(near&&top+10.5*height>0)silhouette(p,'shore.'+side+'.'+j,draw,'lot')
      else draw(p)
    }
    // 远跨比所在街区低时，从谷壁挖到对应的门洞。邻跨两岸用同一个终点。
    const mouths=[]
    for(const [z,top] of [[spans.get(-1),high],[spans.get(1),low]]){
      if(top>=0)continue
      const lip=shore.reduce((a,b)=>Math.abs(a.z-z)<Math.abs(b.z-z)?a:b)
      mouths.push({x:lip.x+side*4,z,w:2.94,y:top+.52})
    }
    riverBank(p,'bank.'+side,angle,side,shore,bed,routes.concat(mouths),seed+side*3.54)
    banks.push(shore)
  }
  for(const [i,n] of (ctx.terrainPlan?.neighbors??[]).entries()){
    if(ctx.terrainPlan.links.find(c=>c.id===n.link)?.kind==='ferry')continue
    destination(p,n,index+i,bed,silhouette)
  }
  // 两端均有相邻跨。非九桥段以泄洪券廊收尾，桥后透出第二岸的石级。
  for(const side of sides){
    const z=spans.get(side)
    const key=side<0?up:down,top=side<0?high:low
    const [left,right]=banks.map((shore,i)=>{
      const lip=shore.reduce((a,b)=>Math.abs(a.z-z)<Math.abs(b.z-z)?a:b)
      return lip.x+(i?4:-4)
    })
    silhouette(p,'aqueduct'+side,q=>along(q,()=>q.place(0,0,z,()=>{
      viaduct(q,key,top,bed,left,right,side,index)
      for(const [x,s] of [[left,-1],[right,1]])abutment(q,x,s,top,bed,key,index)
    })))
  }
}

// 贴合上口的岩柱一直落至当地水线。悬廊只在端部驳岸，避免柱身挡住下层视线。
function roots(p,d){
  const bottom=d.backdrop.find(b=>b.kind==='water').height-1.76
  for(const s of d.surfaces){
    if(['mezzanine','bridge_deck','catwalk'].includes(s.kind))continue
    const top=s.elevation.y,base=top-Math.max(.3,...s.edge.map(edge=>edge.drop??0))
    const h=base-bottom
    const ring=s.outline
    const mid=ring.reduce((q,r)=>({x:q.x+r.x/ring.length,z:q.z+r.z/ring.length}),{x:0,z:0})
    for(const [i,a] of ring.entries()){
      const b=ring[(i+1)%ring.length],span=Math.hypot(a.x-b.x,a.z-b.z)
      const x=(a.x+b.x)/2,z=(a.z+b.z)/2
      const depth=Math.abs((mid.x-x)*(b.z-a.z)-(mid.z-z)*(b.x-a.x))/span
      const yaw=Math.atan2(b.z-a.z,a.x-b.x)
      // 滴水边只占挡墙外半幅，梯道留口、摊前与栈板保持原净宽。
      if(s.edge[i].kind==='retain'&&span>2.41)p.place(x,top,z,()=>{
        const count=Math.ceil(span/1.37),gap=span/count
        repeat(count,j=>{
          const u=gap*(j+.5)-span*.5,r=.11+.054*cos(i*2+j)
          p.box(j%3?'lichenRock':'arch',u,-.13,.08,gap-.026,.22+r,.43+.12*sin(i+j),0,.047*sin(j))
          // 屋内地板压住滴水边，苔草只长在墙外。
          if((i+j)%3===0&&!d.lots.some(l=>inRing({x:x+u*cos(yaw)+.14*sin(yaw),z:z-u*sin(yaw)+.14*cos(yaw)},l.footprint))){
            p.ball('mossJoint',u,.043,.16,.52,.091,.28,0x92a75b)
            if(p.lod)p.k.addModel('nature.shrub.grassTuft',{x:u,y:.047,z:.11,w:.68,h:.39,d:.41,lod:1})
          }else p.box('riverPebble',u,-.014,.19,.31,r,.26,0,j,.28)
        })
        if(span>5&&p.lod){
          p.ball('wetLine',-.17*span,.005,-.45,.87,.014,.24,0x7e98a6)
          p.k.addModel('nature.shrub.ivyWall',{x:span*.19,y:-1.41,z:.16,w:1.44,d:.38,h:1.45,lod:1})
        }
      },yaw)
      if(h<.32)continue
      p.place(x,base+.04,z,()=>{
        p.box('damp',0,-h/2,-depth*.47,span+.13,h+.16,depth+.2)
        if(p.lod&&span>3)outcrop(p,span,h,i+ring.length,.74)
      },yaw)
    }
  }
}
// 在梯段的外缘嵌铁灯座。取相邻踏步的两点求切向，弧梯与回折处的灯都立在踏面上。
function stairLights(p,d){
  const taken=d.framing.map(f=>f.at)
  for(const c of d.connections){
    if(!c.steps)continue
    const line=c.steps.anchors
    const n=Math.max(1,Math.round(line.length/19))
    for(let j=0;j<n;j++){
      const i=Math.min(line.length-1,Math.max(1,Math.round(line.length*(j+.5)/n)))
      const a=line[i-1],b=line[i],dx=b.x-a.x,dz=b.z-a.z,r=Math.hypot(dx,dz)
      if(r<.08||r>.62)continue
      const side=(j+c.id.length)%2?1:-1,arm=side*(c.width/2-.047)/r
      const mid={x:(a.x+b.x)/2,y:Math.max(a.y,b.y),z:(a.z+b.z)/2}
      const x=mid.x+dz*arm,z=mid.z-dx*arm,y=mid.y
      if(taken.some(t=>Math.hypot(x-t.x,y-t.y,z-t.z)<2.68))continue
      taken.push({x,y,z})
      const name=c.id+'.riser'+j
      silhouette(p,name,q=>q.place(x,y,z,()=>{
        q.box('damp',0,.06,0,.24,.27,.23)
        q.cyl('shaft',0,.75,0,.051,.094,1.26,8)
        q.cyl('penny',0,1.35,0,.19,.087,.16,8)
        q.cyl(q.phase.lit?'gas':'pane',0,1.58,0,.16,.12,.31,8)
        q.cyl('shaft',0,1.8,0,.038,.215,.16,8)
      },Math.atan2(dx,dz)),'fixture',p.ctx.id+'.'+name)
      if(p.phase.lit)p.light(name,[x,y+1.58,z],0xffce8e,.83,5.4,.022,1.19,
        {kind:'door',drop:1.58,pool:2.54,target:mid})
    }
  }
}

function fogLights(p,d){
  let lamp=0,folio=0
  const entry=d.spawn.at,river=d.id.endsWith('riverside_low')
  for(const {at,kind,yaw,lightId} of d.framing){
    if(!['gas','turn','folio','bracket'].includes(kind))continue
    const book=kind==='folio',bracket=kind==='bracket',h=bracket?1.79:2.953
    const name=lightId?.split('.').at(-1)??(book?'folio'+(++folio):'gas'+(++lamp))
    const near=Math.hypot(at.x-entry.x,at.y-entry.y,at.z-entry.z)<3.5
    if(bracket){
      silhouette(p,name,q=>q.place(at.x,at.y,at.z,()=>{
        q.box('shaft',0,.89,0,.098,1.78,.094)
        q.box('penny',0,1.09,0,1.16,.09,.12)
        q.cyl(q.phase.lit?'gas':'pane',0,h,0,.14,.11,.3,8)
        q.cyl('shaft',0,h+.21,0,.034,.197,.15,8)
      },yaw),'fixture',lightId)
    }
    if(!p.phase.lit)continue
    const surface=book?d.id+'.s.folio':near?d.spawn.surface:undefined
    const target=near&&!book?{x:(at.x+entry.x)/2,y:at.y,z:(at.z+entry.z)/2}:at
    p.light(name,[at.x,at.y+h,at.z],bracket?0xabe2ef:0xffca80,book?1.64:1.48,near?7.4:5.76,.026,1.45,
      {kind:bracket?'cold':'cone',drop:h,main:book||(!river&&(near||kind==='turn')),surface,pool:near?3.24:2.48,target})
  }
  stairLights(p,d)
  // 水面在两岸之间反光，填亮木趸、梯脚和总阀平台。没有煤气供应时只保留天光。
  if(river&&p.phase.lit){
    for(const [j,[x,y,z]] of [[6.65,0,3.71],[2.64,-1,-1.75],[-6,-2,-1.2],[8.4,0,-8.16]].entries()){
      p.light('river'+j,[x,y+3.12,z],0xaecff0,.66,7.25,0,1,{kind:'cold',drop:3.12,pool:3.2})
    }
  }
}
// 石窗层收发廊。行包柜贴住宅后段，梯段落到北栏外的收货台，避开吊笼和两段折返梯。
function parcelArcade(p){
  const h=24
  const post=(q,fn)=>q.place(5.14,h,2.35,fn,-PI/2)
  silhouette(p,'oriel.post',q=>post(q,()=>{
    q.box('sootBrick',0,1.38,-2.51,4.07,2.78,4.62)
    q.box('tileRoof',0,2.81,-1.61,4.31,.16,6.43,.079)
    q.box('key',0,.27,-2.47,4.26,.56,4.55)
    q.box('penny',0,2.57,1.62,4.36,.11,.13)
    for(let i=-5;i<=5;i++){
      q.box(i%2?'ink':'claret',i*.38,2.47,1.62,.38,.15,.07)
      q.box('penny',i*.38,2.39,1.62,.37,.033,.08)
    }
    for(const x of [-1.79,1.79]){
      q.rod('shaft',[x,1.72,0],[x,2.56,1.43],.07)
      q.box('key',x,1.43,-.21,.33,2.86,.46)
    }
    q.box('ink',0,1.31,-.21,3.41,2.62,.34)
    for(let j=-2;j<=2;j++){
      const x=.61*j
      q.box(j===-1||p.phase.lit&&j===2?'gas':'pane',x,1.69,.01,.48,1.29,.069)
      q.box('penny',x,1.88,.059,.53,.053,.068)
    }
    q.box('ink',0,.5,.21,3.54,1,.65)
    q.box('penny',0,1.02,.22,3.71,.087,.79)
    prop(q,'luggage',-.93,1.06,.23,.56)
    prop(q,'ticketPunch',.94,1.06,.26,.66)
  }),'lot')
  // 从北端看见两个小券口和一段下行梯。拱背、货台和梯踏均在栏外。
  silhouette(p,'oriel.freight',q=>q.place(-1.62,h,-12.13,()=>{
    q.box('damp',0,-2.69,-.02,7.71,1.04,3.69)
    for(const x of [-3.47,3.47]){
      q.rod('shaft',[x,-2.94,.84],[x,-.31,-2.37],.16)
      q.box('arch',x,-1.26,-1.76,.47,2.54,.58)
    }
    for(const x of [-1.86,1.86]){
      q.place(x,1.41,-.88,()=>vault({...q,lod:0},3.64,.89,1.43,'round','key'))
      q.box('ink',x,-1.05,-1.37,3.43,2.32,.29)
      q.box('gas',x,-.98,-1.16,1.63,.63,.11)
      for(const a of [-.56,0,.56])q.box('shaft',x+a,-1,-1.09,.08,.76,.09)
    }
    for(const x of [-3.68,0,3.68])q.box('arch',x,-.96,-.81,.42,2.94,1.72)
    q.box('key',0,.67,-.85,7.94,.31,2.21)
    q.box('tileRoof',0,.86,-1.16,8.17,.18,2.84,.13)
    for(let j=0;j<12;j++){
      const y=2.17*(1-j/12)
      q.box('arch',j*.29-1.69,-2.17+y/2,.93,.3,y,1.39)
      q.box('key',j*.29-1.61,-2.21+y,.93,.19,.093,1.45)
    }
    q.rod('shaft',[-1.84,.74,.26],[1.79,-1.43,.26],.057)
    for(const x of [-1.82,1.71])q.box('shaft',x,x<0?.38:-1.79,.26,.092,.79,.09)
    prop(q,'luggage',2.72,-2.17,-.39,.72)
  },.278-PI),'lot')
  silhouette(p,'oriel.bench',q=>{
    // 临井长椅背后是通风孔，挑廊的下券贴住井壁一侧，梯口以外留出半跨。
    q.place(-6.24,h,-2.99,()=>{
      q.box('arch',0,-1.38,0,2.87,2.86,.6)
      q.box('key',0,-.14,.02,3.12,.33,.79)
      for(const x of [-1.27,1.27]){
        q.box('damp',x,1.11,0,.32,2.28,.54)
        q.box('key',x,1.64,0,.48,.19,.73)
        q.rod('shaft',[x,-2.73,0],[x,-.25,2.86],.13)
      }
      q.place(0,3.31,0,()=>vault({...q,lod:0},2.71,.54,.52,'round','key'))
      q.box('tileRoof',0,2.79,0,3.24,.18,1.33,.14)
      q.rod('penny',[0,1.95,0],[0,1.45,0],.052)
      q.ball('gas',0,1.38,0,.15,.22,.15)
    },PI/2)
    prop(q,'bench',-5.76,h,-2.98,.93,PI/2)
    prop(q,'luggage',-5.71,h,-4.16,.61,PI/2)
    prop(q,'flowerBox',-5.75,h,2.63,.8,PI/2)
  },'lot')
  // 铁镶边划出装卸车轮迹和等候线，不提高踏面。
  for(const x of [-2.68,1.93]){
    p.box('shaft',x,h+.014,-.49,.16,.026,14.92)
    p.box('penny',x,h+.031,-.49,.048,.012,14.92)
    for(const z of [-7.93,-1.58,5.36])p.box('key',x,h+.025,z,.42,.034,.42,0,.78)
  }
  // 井盖贴合地砖，轮槽与盖面齐平。近镜收起上部檐篷时地面仍有完整细节。
  for(const x of [-1.73,.98]){
    p.box('shaft',x,h+.012,-3.91,1.09,.019,2.32)
    for(let i=0;i<12;i++)p.box('key',x,h+.025,-4.94+i*.19,1.02,.013,.078)
    for(const s of sides)p.box('penny',x+s*.48,h+.032,-3.91,.041,.012,2.34)
  }
  p.light('oriel.postLamp',[4.03,h+2.23,1.74],0xffb568,1.42,6.9,0,1,
    {kind:'door',surface:p.ctx.districtLayout.id+'.s.oriel',drop:2.23,pool:2.93})
}
function arcades(p,d){
  const {box}=p
  const cage=d.connections.find(c=>c.machine?.kind==='cage')
  const stops=cage.machine.stops
  const y=stops.reduce((a,b)=>Math.abs(b-(p.ctx.at?.y??0))<Math.abs(a-(p.ctx.at?.y??0))?b:a)
  const base=d.backdrop.find(b=>b.kind==='water').height-1.8
  // 吊笼基础与整面东壁从水下连续上升。井架、楼道分别退让，保留人物所在站的落脚面。
  box('pier',-7,base/2-.12,0,3.46,-base,3.72)
  box('arch',-7,-.23,0,3.96,.43,4.05)
  // 候笼廊在六桥来路北侧。时刻表、长椅与行李靠墙，留出桥口至吊笼的横向通路。
  // 俯瞰时可同时看到五层井架，按材质合批。临街时每组独立避开视线。
  const tower=p.fine?p:{...p,ctx:{...p.ctx,motion:null}}
  parcelArcade(tower)
  silhouette(tower,'waiting',q=>{
    prop(q,'timetable',-4.64,0,-7.18,.93,.25)
    prop(q,'bench',-.85,0,-7.65,1.08)
    prop(q,'luggage',.99,0,-7.57,.84,-.51)
  },'lot')
  // 主崖在各层宅地后缘以外。前沿凸起只接触券背，背坡顺层向东延伸。
  scarp(p,'well.east',-PI/2,40.6,15.86,base,60.47,15,4.77,true)
  for(const [i,h] of stops.entries()){
    // 斜撑横跨站台下方。把它算进东墙的包围盒，会让站台上的人一直落在墙内。
    const bridgeSupport=i?d.surfaces.find(s=>s.layer===i&&['mezzanine','catwalk'].includes(s.kind))?.id:undefined
    silhouette(tower,'braces'+i,q=>{
      for(const side of sides){
        const z=side*6.3
        q.box('damp',7.48,h-.65,z,9.34,.87,12.42)
        for(const u of [-3,2]){
          // 斜撑上端内收至托座底，外侧只留埋在踏面下的水平悬梁。
          const end=z+u
          q.box('shaft',-1.26,h-.32,end,8.73,.33,.38)
          q.rod('shaft',[2.96,h-.89,end],[10.15,h-4.75,end],.21)
          q.rod('shaft',[6.21,h-.87,end],[6.21,h-2.68,end],.17)
        }
      }
    },'bridge',undefined,{bridgeSupport})
    if(!i||p.fine)for(const side of sides){
      // 东壁与外圈井壁同属山体。俯瞰从东侧切入时退掉背面，楼层与吊笼独立保留。
      silhouette(p,'landing'+i+'.'+side,q=>{
        const remap=bridgePalette(q),z=side*6.3
        for(const [tier,level] of p.fine?[[i,h]]:stops.entries()){
          const bay=['cliffDoor','arcadeTier','stoneWindowRow','balconyNiche','arcadeTier'][tier+(side>0?1:0)]??'cliffDoor'
          q.k.addModel('arch.cliffDwelling.'+bay+'.w12',
            {x:9.86,y:level-.08,z,yaw:-PI/2,w:12.6,h:8.16,d:2.12,remap,lights:false})
          q.box(tier%2?'shale':'arch',11.18,level+4.02,z,2.73,8.51,12.56)
          // 圆拱的砖背咬进山心，两端外露天然岩肩。
          q.box('shale',14.89,level+3.74,z,6.76,8.01,12.43)
          // 井口上方不再出柱，顶站拱肩齐檐收进山体。
          if(tier<4)q.box('arch',14.16,level+10.11,z,4.21,4.48,12.42)
        }
      },'lot',undefined,{backdrop:true})
    }
    if(i) silhouette(tower,'shaft'+i,q=>{
      q.k.addModel('arch.liftShaft.cageTower.h12',{x:-7,y:h-12,z:0,w:2.46,d:2.43,h:12,yaw:PI/2,remap:bridgePalette(q)})
      for(const z of [-1.34,1.34])q.box('penny',-6.27,h-6,z,.074,12,.076)
    })
    for(const z of [-1.34,1.34])silhouette(tower,'call.'+i+'.'+z,q=>{
      q.box('shaft',-6.24,h+1.16,z,.12,2.42,.124)
      q.box('penny',-6.09,h+2.47,z,.58,.094,.18)
      q.ball('gas',-5.9,h+2.26,z,.14,.21,.14)
    },'fixture',z>0?p.ctx.id+'.cage'+i:undefined)
    // 井下操作灯常明，光池只落在对应楼层。
    p.light('cage'+i,[-5.81,h+2.31,1.34],0xffbe71,p.phase.lit?1.1:.87,5.6,0,1,
      {kind:'door',drop:2.31,surface:d.surfaces[i].id,pool:2.42})
  }
  for(const z of [-.91,.91])silhouette(tower,'cage.wall'+z,q=>{
    q.box('shaft',-6.53,y+1.22,z,1.83,2.46,.084)
    q.box('penny',-6.53,y+2.51,z/1.82,1.91,.14,1)
  },'lot')
  box('iron',-6.94,y-.09,0,1.86,.17,2)
}
// 从叫价巷两端反求拱轴。阁楼板底在 3.30 m，券脚内缘退至 2.35 m，
// 让出 3.6 m 通路及两侧灯座。分开两座墩、三个券肋和棚摊，退让时不带走街面。
function bidHall(p,d){
  const lane=d.connections.find(c=>c.id.endsWith('.bids'))
  const a=lane.to.at,b=lane.from.at
  const yaw=Math.atan2(a.x-b.x,a.z-b.z),bed=d.backdrop.find(s=>s.kind==='water').height-.8
  const along=(q,draw)=>q.place(a.x,a.y,a.z,draw,yaw)
  const rise=1.02,radius=2.52,spring=1.98
  for(const s of sides){
    const x=2.94*s
    along(p,()=>p.box('shale',x,bed/2-.04,-6.82,1.17,-bed+.12,10.67))
    silhouette(p,'bid.pier'+s,q=>along(q,()=>{
      for(const z of [-2,-6.8,-11.6]){
        q.box('sootBrick',x,1.52,z,.98,3.17,1.2)
        q.box('arch',x,.19,z,1.16,.45,1.43)
        q.box('key',x,spring-.17,z,1.19,.28,1.48)
        q.cyl('shale',x-.39*s,1.08,z+.38,.18,.21,1.63,8)
      }
      q.box('arch',x,3.13,-6.8,1.13,.44,10.83)
      q.box('key',x,.12,-6.8,.86,.25,10.57)
      for(const z of [-4.4,-9.2]){
        q.box('shaft',x,.9,z,.09,.08,3.63)
        for(const u of [-1.43,-.7,0,.7,1.43])q.box('shaft',x,.53,z+u,.075,.89,.075)
      }
    }),'lot')
  }
  for(const [j,z] of [-2,-6.8,-11.6].entries()){
    silhouette(p,'bid.rib'+j,q=>along(q,()=>{
      const at=t=>[radius*cos(t),spring+rise*sin(t)]
      repeat(13,i=>{
        const [x0,y0]=at(PI*i/13),[x1,y1]=at(PI*(i+1)/13)
        const x=(x0+x1)/2,y=(y0+y1)/2
        q.box('sootBrick',x,(3.32+y)/2,z,x0-x1+.019,3.32-y,1.12)
        q.box(i===6?'lintel':i%2?'arch':'key',x,y,z,Math.hypot(x1-x0,y1-y0)+.02,
          i===6?.56:.37,1.29,0,0,Math.atan2(y1-y0,x1-x0))
      })
      q.box('shale',0,3.24,z,6.92,.24,1.39)
      if(j===0)q.box('key',0,3.42,z,7.18,.19,1.61)
    }))
    const s=j===1?-1:1,x=2.25*s
    const name='bid.sconce'+j
    silhouette(p,name,q=>along(q,()=>{
      q.box('shaft',x,1.68,z+.55,.12,.14,.91)
      q.cyl('penny',x,1.49,z+.9,.17,.24,.19,7)
      q.cyl(q.phase.lit?'gas':'pane',x,1.24,z+.9,.19,.13,.35,7)
      q.cyl('shaft',x,1,z+.9,.19,.045,.17,7)
    }),'fixture',p.ctx.id+'.'+name)
    if(p.phase.lit)p.light(name,[a.x+x*cos(yaw)+(z+.9)*sin(yaw),1.27,a.z-x*sin(yaw)+(z+.9)*cos(yaw)],
      0xffb65f,1.08,5.4,.029,1.12,{kind:'door',drop:1.27,pool:2.37})
  }
  for(const [asset,x,z,face,w,depth] of [
    ['bookStall',6.87,2.45,1.39,2.21,1.16],['stallCanopy',14.8,4.91,PI+.31,3,1.53],
    ['cornerClutter',-14.07,-3.24,.42,2.8,1.63],['grainScale',-8.69,3.59,2.49,2.04,1.52]
  ])silhouette(p,'bid.'+asset,q=>q.k.addModel('street.tradeSet.'+asset,
    {x,z,yaw:face,w,d:depth,lights:false}),'lot')
}
// 黑石桥的证人梯和上塔引道分别嵌冷窗、暖窗，分离暗处的墩墙与檐线。
function oathWindows(p,d){
  const yaw=d.lots[0].subHooks[0].yaw
  for(const s of sides){
    // 北梯向东北爬升，窗廊顺着折角旋转，不侵入桥梯的行走宽度。
    const z=s>0?8.31:-10.78,x=s>0?-14.78:-15.91,face=s>0?PI:PI*.75
    const top=s>0?1.53:2.29
    const depth=top-d.backdrop.find(b=>b.kind==='water').height-3.45
    p.place(0,0,0,()=>p.place(x,top-4.3-depth/2,z,()=>{
      p.place(0,0,0,()=>p.cyl('strataRock',0,0,0,.52,1,depth,7,0x898fa8),.15,[2.78,1,7.24])
    },face),yaw)
    silhouette(p,'oath.cellar'+s,q=>q.place(0,0,0,()=>q.place(x,top,z,()=>{
      q.box('damp',0,-2.93,0,1.14,5.86,7.51)
      q.box('shale',-.29,-4.87,0,1.83,2.23,7.75)
      q.box('key',.71,-.12,0,.14,.13,7.65,0,0,0,0xbad6ff)
      q.box('key',0,-.1,0,1.53,.27,7.89)
      for(const v of [-2.56,0,2.56]){
        q.place(.52,.85,v,()=>vault({...q,lod:0},2.52,.81,.63,'round','key'),PI/2)
        q.box('shaft',.59,-2.35,v,.27,2.51,2.27)
        for(const t of [-.54,0,.54]){
          q.box(p.phase.lit?(s<0?'gas':'surgical'):'pane',.77,-2.14,v+t,.12,1.22,.38)
          q.box('shaft',.86,-2.06,v+t,.09,.07,.47)
        }
        q.box('key',.78,-2.86,v,.53,.21,1.96)
        q.box('arch',.62,-2.15,v+1.19,.79,4.49,.4)
      }
    },face),yaw),'lot')
    if(!p.phase.lit)continue
    const u=x+1.18*cos(face),v=z-1.18*sin(face)
    p.light('witness'+s,[u*cos(yaw)+v*sin(yaw),.96,v*cos(yaw)-u*sin(yaw)],
      s<0?0xffc170:0x97cdfa,1.28,7.76,0,1,{kind:'cold',drop:2.67,pool:2.27})
  }
}
function bankFeatures(p,id,d){
  const {k,box}=p,remap=bridgePalette(p)
  switch(id){
    case 'clock_spire':
      // 铜包边的校时石刻。用有缝的石块和长短针嵌入路面，避免圆管在低视角下投出悬圈。
      p.place(-3,0,4.27,()=>{
        repeat(24,(i,a)=>{
          box(i%2?'arch':'crown',2.22*sin(a),.009,2.22*cos(a),.525,.021,.36,0,a)
          if(!(i%2))box('penny',2.13*sin(a),.023,2.13*cos(a),.096,.013,i%6?.31:.58,0,a)
        })
        for(const [a,r] of [[-.71,1.88],[1.04,1.28]]){
          box('pier',r*.5*sin(a),.013,r*.5*cos(a),.21,.025,r,0,a)
          box('penny',r*.5*sin(a),.028,r*.5*cos(a),.078,.01,r,0,a)
        }
        p.cyl('penny',0,.018,0,.23,.26,.039,8)
      })
      prop(p,'bench',-6.7,0,10.44,.91,PI)
      break
    case 'span4_blackstone':
      oathWindows(p,d)
      break
    case 'gorge_gate':
      silhouette(p,'stationPortal',q=>{
        q.k.addModel('arch.shrineGate.tunnelPortal.w8',{x:-19,z:0,yaw:PI/2,w:8,h:6,d:3.7,remap})
        // 闸门设在出城交互线以西。券后原本直视灰坡，在门墩间补一段带检修灯的轨道。
        q.place(-20.81,0,0,()=>{
          q.box('arch',0,-.23,-1.75,6.42,.41,5.26)
          q.box('coal',0,4.71,-1.95,6.46,.67,4.69)
          q.box('ink',0,2.18,-4.18,5.64,4.5,.24)
          for(const s of sides){
            q.box('sootBrick',s*2.73,2.21,-2.01,.94,4.59,4.64)
            q.box('shaft',s*.86,.012,-1.41,.09,.047,5.57)
            for(let j=0;j<3;j++){
              const z=-.57-j*1.45
              q.box('key',s*2.28,2.27,z,.43,4.57,.36)
              q.box('key',s*1.77,4.04,z,1.61,.47,.42,0,0,s*-.66)
              q.box('shaft',s*1.94,2.73,z,.43,.74,.34)
              q.box('gas',s*1.74,2.72,z,.14,.44,.29)
            }
            for(const y of [.49,2.02,3.49])q.box('shaft',s*1.11,y,-3.99,2.12,.17,.21)
          }
          for(let j=-6;j<=6;j++)q.box('walnut',j*.34,2.19,-4.03,.307,4.33,.12)
        },PI/2)
      },'lot')
      // 隧洞退让时仍有门槛石、两翼墩脚与侧栏。出城点在两列车辙之间。
      for(const s of sides){
        box('arch',-19.42,-.87,2.84*s,2.46,2.26,1.29)
        box('pier',-19.45,-3.92,2.82*s,1.84,4.53,1.13,-.11*s)
        box('key',-19.46,.34,2.84*s,2.54,.19,1.36)
        box('shaft',-15.2,.013,.86*s,7.6,.023,.09)
        for(const x of [-17.94,-15.68,-13.42,-11.16]){
          p.cyl('shaft',x,.48,2.88*s,.067,.088,1,8)
          p.cyl('penny',x,.99,2.88*s,.056,.121,.14,8)
        }
        for(const y of [.41,.84])box('shaft',-14.55,y,2.88*s,6.78,.084,.082)
      }
      box('key',-19.61,-.22,0,1.36,.453,4.84)
      silhouette(p,'outgoingBags',q=>{
        prop(q,'luggage',-12.43,0,-2.17,.9,-.11)
        prop(q,'luggage',-13.94,0,-2.35,.57,.18)
        prop(q,'timetable',-10.33,0,-2.32,.76,-.22)
      },'lot')
      k.addModel('street.tradeSet.cartRepair',{x:-11,y:-1.5,z:11.9,yaw:PI/2,w:3.45,d:2.33})
      for(const dz of [-.78,.78])box('shaft',-13.55,4.55,-15.3+dz,11,.13,.17)
      for(let i=0;i<13;i++)box('walnut',-18.81+i*.87,4.54,-15.3,.19,.075,2.54)
      // 轨道尽头正对下方守备院；枕梁只落在站台西缘，不穿进守备院。
      for(const dz of [-.78,.78]){
        p.rod('shaft',[-18.81,4.47,-15.3+dz],[-17.32,1.21,-15.3+dz],.14)
        p.rod('penny',[-18.81,4.47,-15.3+dz],[-18.81,5.41,-15.3+dz],.095)
      }
      box('claret',-18.81,5.33,-15.3,.21,.27,2.34)
      break
    case 'cliff_arcades':
      arcades(p,d)
      break
    case 'arches_market':
      bidHall(p,d)
      break
    case 'red_velvet_under':
      for(const side of sides) {
        p.k.addModel('interior.hangingDecor.drape',{x:1.22,y:4.56,z:side*3.55+1.5,yaw:PI/2,w:2.7,d:.61,h:4.23})
        p.cyl('penny',-7,-.06,side*7.92,.22,.31,6.1,8)
      }
      // 下沉厅沿剧院门轴铺红地毯。两边拼菱形石，不与上层检票台的铜栏混读。
      box('plush',-6.03,-2.989,0,10.24,.023,2.56)
      for(const s of sides){
        box('penny',-6.03,-2.974,s*1.15,10.24,.011,.049)
        for(let j=-5;j<=5;j++){
          const x=-6.03+j*.93,z=s*1.68
          box('graniteRose',x,-2.984,z,.51,.032,.51,0,PI/4)
          box('chalk',x,-2.962,z,.24,.014,.24,0,PI/4)
        }
      }
      // 吊灯由台口两座铜柱的短挑梁和拉索托起，包厢净空内不再横跨整根梁。
      for(const s of sides)silhouette(p,'operaWing'+s,q=>{
        const z=s*7.92
        q.cyl('shaft',-7,5.46,z,.124,.19,4.96,8)
        q.box('penny',-7,7.86,s*7.47,.34,.24,1.74)
        q.rod('shaft',[-7,6.47,z],[-7,7.8,s*6.76],.093)
        q.rod('shaft',[-7,7.78,s*6.72],[-7,6.84,0],.052)
      },'bridge')
      silhouette(p,'operaChandelier',q=>{
        q.k.addModel('interior.hangingDecor.chandelier',{x:-7,y:4,z:0,w:3.56,h:2.65,d:3.56})
        q.rod('shaft',[-7,4,0],[-7,6.84,0],.067)
        q.ball('penny',-7,6.84,0,.21,.23,.21)
      },'bridge',p.ctx.id+'.opera')
      p.light('opera',[-7,1.86,0],0xffaa6a,1.65,9.3,0,1,{kind:'room',pool:3.2,drop:4.86})
      break
    case 'riverside_low':
      for(const z of [-3.17,3.17]){
        p.k.addModel('street.mooring.bollard',{x:-15.51,y:-2,z:1+z,w:.58,h:.78,d:.52})
        p.rod('shaft',[-13.3,2.27,z*2.94],[-13.3,-2.43,z*2.94],.18)
      }
      box('penny',-11.05,2.18,0,.41,.38,20.24)
      for(const z of [-3.76,3.51]){
        box('shaft',-11.49,-.61,z,.37,5.91,.39)
        p.rod('shaft',[-11.49,.46,z],[-11.49,2.16,z-Math.sign(z)*1.56],.16)
        box('shaft',-11.56,1.91,z,1.11,.25,.46)
        p.cyl(p.phase.lit?'gas':'pane',-11.5,1.6,z,.17,.14,.48,8)
        if(p.phase.lit)p.light('hoist'+z,[-11.5,1.6,z],0xffb870,1.05,6.2,0,1,
          {kind:'cone',drop:3.6,pool:3.12,target:{x:-11.5,y:-2,z:0}})
      }
      k.addModel('street.tradeSet.ropeCoil',{x:-5.19,y:-2,z:4.4,w:1.25,d:1.03})
      unloading(p)
      break
    case 'span5_bookstreet':
      binding(p)
      break
    case 'tenth_arch':
      // 水门外的旧防撞桩沿石巷北肩弯过浅滩。渡船在 x=20 以东回转。
      k.addModel('nature.rockSet.boulder.m',{x:12.7,y:-3.4,z:-5.42,w:5.12,h:2.35,d:3.25,lod:1,yaw:-.34})
      k.addModel('nature.rockSet.rubble.m',{x:10.21,y:-2.81,z:-6.76,w:3.9,h:1.21,d:2.95,lod:1,yaw:.42})
      for(const [x,z,h] of [[11.46,-6.95,.83],[14.06,-5.88,1.41],[15.52,-4.29,1.12]]){
        p.cyl('walnut',x,-3.32+h/2,z,.26,.34,2.72+h,8)
        for(const dy of [.12,.23])p.cyl('penny',x,-1.96+h-dy,z,.29,.29,.074,8)
      }
      for(const x of [18.62,21.38]){
        for(const z of [-1.56,2.98]){
          p.cyl('walnut',x,-2.97,z,.14,.21,2.48,8)
          p.cyl('penny',x,-1.81,z,.17,.17,.11,8)
        }
        p.box('walnut',x,-2.26,.74,.27,.31,5.19)
        if(x<20)k.addModel('street.mooring.bollard',{x,y:-2,z:-1.51,w:.47,h:.59,d:.48})
      }
      k.addModel('street.tradeSet.ropeCoil',{x:19.1,y:-2,z:2.63,w:1.05,d:.87})
      for(const side of sides)silhouette(p,'maw.pier'+side,q=>q.place(-14,0,.47,()=>{
        q.box('damp',side*2.76,-1.7,0,1.57,4.58,4.62)
        q.box('arch',side*2.76,.87,0,1.24,.65,4.24)
        q.cyl('shale',side*2.76,1.22,0,.68,.98,5.41,7)
        for(const z of [-1.6,1.37]){
          q.cyl('key',side*2.76,1.63,z,.28,.38,1.28,7)
          q.cyl('penny',side*2.76,2.26,z,.41,.34,.23,7)
        }
        prop(q,'bollard',side*2.3,0,1.52,.69)
      },PI/2),'lot')
      silhouette(p,'maw.ribs',q=>q.place(-14,0,.47,()=>{
        for(let i=0;i<7;i++){
          const z=1.36-.49*i,r=2.62+.16*cos(i)
          q.curve(i%2?'bile':'bone',13,t=>[r*cos(PI*t),1.11+3.52*sin(PI*t),z],i%2?.25:.17)
        }
      },PI/2))
      silhouette(p,'maw.boundary',q=>q.k.addModel('street.streetLight.boundaryPost',{x:-13.14,z:2.68,remap}),'fixture')
      break
  }
}

function outriggers(p,d){
  for(const lot of d.lots){
    if(!lot.owner.includes('.infill.'))continue
    // 井廊挑楼、桥屋的楼底已由站台通梁支承。单独再画一副托架，
    // 上层街屋剖切后会只剩三根伸向井口的铁杆和两根水落管。
    if(d.id.endsWith('.cliff_arcades'))continue
    const [,b,c,v]=lot.footprint
    const w=Math.hypot(c.x-v.x,c.z-v.z),depth=Math.hypot(b.x-c.x,b.z-c.z)
    const dx=(c.x+v.x)/2,dz=(c.z+v.z)/2,y=lot.base.y
    const brace=q=>q.place(dx,y,dz,()=>{
      corbels(q,w,depth,Math.min(3.2,depth*.77),true)
      // 背墙的水落管束在两根挑梁之间，侧看仍能读出悬挑的进深。
      // 咖啡店背面直接出挑到河上，在梁底设短出水嘴，避免剖切后留下长立管。
      if(q.lod)for(const s of [-1,1]){
        if(lot.owner.endsWith('.infill.roaster')){
          q.box('shaft',s*(w*.5-.21),-.56,-depth,.21,.26,.86)
        }else q.box('shaft',s*(w*.5-.21),1.35,-depth,.082,4.71,.11)
        q.rod('penny',[s*w*.38,-.47,-depth],[s*w*.38,-.47,.05],.048)
      }
    },lot.yaw)
    // 书街的托架在街面以外，随各自的桥屋整件切去，不能由主桥的显隐决定。
    if(d.id.endsWith('.span5_bookstreet'))
      silhouette(p,'joists.'+lot.owner,brace,'lot',undefined,{lotSupport:lot.owner})
    else brace(p)
  }
}
function sculpt(p,id) {
  const d=p.ctx.districtLayout
  roots(p,d)
  outriggers(p,d)
  oppositeBank(p,id)
  fogLights(p,d)
  bankFeatures(p,id,d)
  workshops[id]?.(p)
}

// 地面嵌条留在桥头静态批次里，不随近景铺面退出。
function inlay(p,x,z,draw){
  const axis=p.ctx.districtLayout.lots.flatMap(l=>l.subHooks??[])[0]?.yaw??0
  p.place(0,0,0,()=>p.place(x,0,z,draw),axis)
}

// 桥头按本桥的局部 XZ 放样。挑檐和支架随铺面一起退出，低柜单独保留。
function frontage(p,name,x,y,z,yaw,draw,kind='lot',lamp){
  const axis=p.ctx.districtLayout.lots.flatMap(l=>l.subHooks??[])[0]?.yaw??0
  silhouette(p,name,q=>q.place(0,0,0,()=>q.place(x,y,z,draw,yaw),axis),kind,lamp&&p.ctx.id+'.'+name)
  // 灯芯与铺面共用让视标识。局部灯坐标先绕柜台，再绕桥轴。
  if(!lamp||!p.phase.lit)return
  const [u,h,v,intensity,range]=lamp
  const a=x+cos(yaw)*u+sin(yaw)*v,b=z-sin(yaw)*u+cos(yaw)*v
  p.light(name,[cos(axis)*a+sin(axis)*b,y+h,cos(axis)*b-sin(axis)*a],0xffbc72,intensity,range,0,1,
    {kind:'lamp',drop:h,pool:range*.38})
}

function figure(p,x,z,...style){
  const axis=p.ctx.districtLayout.lots.flatMap(l=>l.subHooks??[])[0]?.yaw??0
  streetFigure(p,x*cos(axis)+z*sin(axis),z*cos(axis)-x*sin(axis),...style)
}

function lantern(p,x,h,z){
  p.cyl(p.phase.lit?'gas':'vellum',x,h,z,.17,.13,.39,6)
  p.cyl('penny',x,h+.24,z,.061,.22,.14,6)
  p.cyl('shaft',x,h-.23,z,.17,.097,.12,6)
  for(const s of sides)p.rod('shaft',[x+.13*s,h-.21,z],[x+.17*s,h+.19,z],.021)
}

function counter(p,w,h=.84){
  p.box('walnut',0,h/2,0,w-.14,h,.72)
  p.box('calf',0,h-.04,0,w,.08,.84)
  for(const y of [.09,h-.14])p.box('penny',0,y,0,w-.08,.047,.78)
  for(const s of sides)p.box('ink',s*(w/2-.14),h*.49,.36,.11,h-.11,.1)
}
function awning(p,w,h,cloth,trim){
  const n=Math.round(w/.48)|1
  for(let i=0;i<n;i++){
    const x=w*((i+.5)/n-.5),m=i%2?trim:cloth
    p.box(m,x,h,.59,w/n+.005,.076,1.36,.29)
    p.box(m,x,h-.29,1.22,w/n,.23,.061)
    p.box('penny',x,h-.41,1.22,w/n,.034,.075)
  }
  for(const s of sides){
    const x=s*(w/2-.12)
    p.rod('shaft',[x,h-1,0],[x,h-.21,1.21],.039)
    p.rod('penny',[x,h+.18,-.08],[x,h-.2,1.26],.049)
  }
}
function binding(p){
  // 东书口北壁，排屋端墙和第一跨之间装木活字柜，台面向石坪。
  frontage(p,'binders',14.09,0,-3.35,PI/2,q=>{
    q.box('panel',0,1.54,0,3.16,3.08,.36)
    // 背街一面为书帖晾架。校样、铜夹和卷轴都用正面柜台的材质批次。
    for(const x of [-1.44,.34,1.44])q.box('calf',x,1.52,-.23,.13,2.98,.15)
    for(const y of [.26,1.11,2.67])q.box('calf',0,y,-.26,3.12,.14,.18)
    for(const [x,w,h,tilt] of [[-.95,.61,1.24,.045],[-.15,.66,1.08,-.065],[.91,.74,1.28,.025]]){
      const top=2.59
      q.place(x,top-h/2,-.25,()=>{
        q.box('vellum',0,0,0,w,h,.054)
        q.box('claret',0,h*.29,-.036,w*.73,.14,.032)
        for(let i=0;i<4;i++)q.box('ink',-.04,-i*.096+.07,-.04,w*(i===3?.42:.61),.025,.027)
        q.box('bile',w*.27,-h*.32,-.043,.12,.13,.029)
        q.box('penny',0,h*.5,-.08,.14,.14,.09)
      },tilt)
    }
    for(let i=0;i<4;i++)q.box('calf',-.51,.46+i*.14,-.21,1.64,.1,.076)
    q.place(0,.11,.34,()=>bookBay(q,2.83,2.43,3))
    awning(q,3.45,2.86,'claret','bile')
    for(const s of sides)q.box('penny',1.51*s,1.32,.21,.084,2.63,.11)
    q.place(0,0,.93,()=>counter(q,2.79))
    prop(q,'rareBooks',-.85,.85,.87,.61,.19)
    prop(q,'sealPress',.68,.85,.94,.78)
    prop(q,'contract',-.08,.85,1.04,.48)
    q.box('penny',.96,2.33,1.11,.06,.46,.06)
    lantern(q,.96,2.08,1.11)
  },'lot',[.96,2.08,1.11,1.03,4.7])
  frontage(p,'folios',14.37,0,2.94,-PI/2,q=>{
    counter(q,1.95)
    q.box('claret',0,.65,-.43,1.13,.4,.028)
    for(const s of sides){
      prop(q,'rareBooks',s*.43,.84,.04,s<0?.52:.61,s*.27)
      q.box('ink',s*.88,1.27,-.32,.1,2.54,.1)
    }
    q.box('walnut',0,2.45,-.32,2.07,.19,.18)
    for(let j=-2;j<=2;j++){
      q.box('vellum',j*.33,2.08,-.33,.29,.56,.027,0,.08*j,.035*j)
      for(const s of sides)q.box('bile',j*.33,2.09,-.33+s*.031,.18,.19,.055)
    }
  })
  // 桥面两侧压条接到装帧铺门口。沿用原石料批次，边花如书脊锁线。
  for(const s of sides){
    for(let i=0;i<10;i++){
      const x=14.33+.67*i
      p.box('graniteRose',x,.014,s*1.68,.65,.027,.19)
      p.box('graniteRose',x,.014,s*2.28,.65,.027,.08)
      p.box('graniteRose',x,.014,s*1.99,.27,.027,.27,0,PI/4)
    }
    p.box('graniteRose',20.96,.014,s*.81,.16,.027,1.62)
  }
  // 活字栈桥出口在 x=15.6。书车停在栈桥东侧，转向街内，给出口留出直路。
  p.box('graniteRose',16.54,-.093,2.74,2.2,.21,1.36,0,1.32)
  // 车身和书堆合入低矮铺面批次，照明沿用对面的装帧铺。上方不再悬挑第二盏灯。
  inlay(p,16.54,2.74,q=>q.place(0,0,0,()=>{
    q.box('ink',0,.58,0,2.54,.24,1.07)
    for(const s of sides){
      const z=s*.63
      q.ring('ink',-.41,.48,z,.426,.053)
      q.ring('penny',-.41,.48,z,.36,.036)
      repeat(8,(_,a)=>q.rod('calf',[-.41,.48,z],[-.41+.407*cos(a),.48+.407*sin(a),z],.033))
      q.box('calf',.19,.71,s*.46,2.95,.11,.1,0,0,.068)
      q.box('ink',.99,.28,s*.42,.11,.55,.11)
      q.box('calf',.15,.84,s*.49,2.36,.28,.08)
      for(const x of [-.87,.95])q.box('penny',x,.83,s*.55,.078,.37,.049)
    }
    for(let j=0;j<4;j++){
      q.box(j%2?'ink':'calf',-.74,.79+j*.134,0,.89,.127,.69,0,.07*j)
      q.box('penny',-.74,.79+j*.134,.36,.27,.055,.04,0,.07*j)
    }
    for(let i=0;i<8;i++){
      const x=-.14+i*.164,h=.53+.09*sin(5*i)
      q.box(i%3?'ink':'calf',x,.71+h/2,0,.16,h,.75)
      q.box('vellum',x,.71+h,0,.117,.018,.69)
      for(const s of sides)q.box('penny',x,.7+h*.72,s*.38,.126,.055,.022)
    }
    q.box('ink',.39,1.32,0,1.17,.073,.76)
    for(const s of sides){
      q.box('vellum',.39+s*.32,1.39,0,.67,.064,.77,0,0,s*.21)
      for(let j=-2;j<=2;j++)q.box('ink',.39+s*.32,1.424,j*.104,.42,.012,.02,0,0,s*.21)
    }
  },1.32,.79))
}

function bale(p,x,y,z){
  p.box('calf',x,y+.36,z,1.19,.72,.84)
  for(const s of sides)p.box('ink',x+s*.39,y+.36,z,.065,.75,.87)
  p.box('vellum',x,y+.36,z+.431,.29,.21,.027)
}
function unloading(p){
  // 黑水实测水面 -2.35。船首向岸，龙骨埋进水线，吊梁朝船首斜挑。
  frontage(p,'lighter',-2.99,-2.35,-6.97,0,q=>{
    q.box('walnut',-.14,.03,0,7.54,.71,2.58)
    for(let i=-4;i<=4;i++)q.box('calf',-.1,.401,.28*i,7.31,.074,.266)
    for(const s of sides){
      q.box('ink',-.22,.37,s*1.27,7.68,.82,.18)
      q.box('penny',-.22,.69,s*1.38,7.68,.064,.044)
      for(const end of sides){
        q.box('walnut',-.22+end*4.27,.39,s*.72,1.9,.86,.19,0,s*end*.74)
        q.rod('penny',[-.22+end*3.59,.78,s*1.32],[-.22+end*4.98,.85,0],.054)
      }
      q.box('walnut',-.22+4.19*s,.08,0,1.22,.62,1.05)
      q.cyl('shaft',s*4.88-.22,.48,0,.07,.16,1.46,8)
      q.rod('calf',[s*4.88-.22,1,0],[s*3.18,.64,2.17],.044)
      q.box('bile',-2.37,2.32,s*.73,3.43,.12,1.72,s*.39)
      for(const x of [-3.82,-.96])q.box('ink',x,1.25,s*1.14,.11,1.64,.11)
    }
    for(const x of [-2.98,-1.62,.16,1.52])for(const z of [-.5,.5])bale(q,x,.44,z)
    for(const z of [-.5,.5])bale(q,-2.38,1.17,z)
    q.cyl('walnut',2.66,2.1,0,.087,.15,3.42,8)
    q.box('claret',2.03,3.47,0,1.23,.55,.061)
    for(const s of sides)q.box('claret',-.2,.51,s*1.386,7.48,.18,.037)
    q.rod('shaft',[2.66,3.72,0],[4.61,.82,0],.024)
  })
  frontage(p,'wharfCrane',5.86,0,-4.67,0,q=>{
    q.cyl('arch',0,.27,0,.6,.74,.57,8)
    q.cyl('shaft',0,2.05,0,.21,.32,3.51,8)
    for(const h of [.65,2.43,3.15,3.78])q.cyl('penny',0,h,0,.33,.33,.13,8)
    q.rod('walnut',[.39,2.97,0],[-3.66,3.41,-.66],.17)
    q.rod('shaft',[0,.85,0],[-2.57,3.21,-.44],.13)
    q.rod('penny',[0,3.77,0],[-3.58,3.42,-.65],.047)
    q.ring('penny',-3.53,3.25,-.65,.24,.059)
    q.rod('shaft',[-.47,3.16,-.07],[-.47,2.92,.07],.044)
    q.cyl(q.phase.lit?'gas':'pane',-.47,2.78,.07,.16,.13,.31,8)
    q.cyl('shaft',-.47,2.97,.07,.09,.23,.1,8)
    q.rod('ink',[-3.53,3.18,-.65],[-3.53,1.37,-.65],.043)
    for(const s of sides)q.rod('calf',[-3.53,1.37,-.65],[-3.53+s*.42,.73,-.65],.036)
    bale(q,-3.53,.01,-.65)
    prop(q,'valve',0,1.09,.4,.74)
  })
  frontage(p,'bonded',-6.38,-2,2.54,PI,q=>{
    awning(q,4.22,2.92,'woad','linen')
    for(const x of [-1.34,0,1.34])bale(q,x,0,.51)
    bale(q,-.91,.73,.5)
    prop(q,'scales',1.32,.73,.5,.86)
  })
  frontage(p,'porter',7.94,0,4.03,PI-.12,q=>{
    q.box('walnut',0,.32,0,2.96,.28,1.29)
    for(const x of [-.71,.71])bale(q,x,.47,0)
    bale(q,-.49,1.2,0)
    for(const s of sides){
      q.ring('shaft',0,.41,s*.74,.39,.071)
      q.box('calf',1.09,.37,s*.59,3.86,.1,.1,0,0,.071)
      q.rod('shaft',[-.36,.42,s*.73],[.36,.42,s*.73],.048)
    }
  })
  // 船屋壁龛旁的收绳机和晾网桁，保持门口横向畅通。
  frontage(p,'capstan',11.72,0,-2.31,-PI/2,q=>{
    for(const s of sides){
      q.box('walnut',s*.88,.56,0,.17,1.12,1.19)
      q.box('penny',s*.88,1.02,0,.25,.17,1.23)
      q.ring('shaft',s*.67,.99,0,.83,.09,0,PI/2)
    }
    q.rod('ink',[-1.15,.99,0],[1.15,.99,0],.18)
    for(let j=-5;j<=5;j++)q.ring('calf',j*.118,.99,0,.5+.052*cos(j),.077,0,PI/2)
    prop(q,'rope',.23,0,1.22,.91)
  })
  // 船屋门前设低矮的修船滑床。两条曲舷沿岸收尖，横肋尚未铺满。
  frontage(p,'keel',10.79,0,-5.69,.19,q=>{
    for(const x of [-1.53,0,1.53])q.box('walnut',x,.16,0,.21,.31,1.98)
    q.box('ink',0,.36,0,5.24,.17,.28)
    for(const s of sides){
      for(const h of [.47,.89])q.curve('calf',14,t=>[(t-.5)*5.21,h+.42*cos(t*PI)**4,s*(.08+.79*sin(t*PI))],.087)
      for(let i=1;i<8;i++){
        const t=i/8,x=(t-.5)*5.21
        q.rod('walnut',[x,.36,0],[x,.94+.41*cos(t*PI)**4,s*(.09+.8*sin(t*PI))],.083)
      }
      q.rod('ink',[s*2.58,.32,0],[s*2.58,1.47,0],.14)
    }
    prop(q,'rope',1.92,.37,.11,.67)
  },'fixture')
  frontage(p,'nets',11.99,0,3.06,-PI/2,q=>{
    q.box('ink',0,1.13,0,2.09,2.26,.19)
    awning(q,2.47,2.51,'woad','damask')
    for(let i=-5;i<=5;i++)q.box('calf',i*.17,1.11,.19,.046,1.84,.041)
    for(let i=0;i<7;i++)q.box('calf',0,.38+i*.24,.2,1.82,.04,.049)
    prop(q,'gauge',.43,0,.67,.94)
  },'fixture')
  // 正对门槛是嵌在石路的过磅木床，接轨到车轴，车退开仍能看见卸货线。
  p.box('shaft',11.81,.015,3.84,4.86,.029,2.18)
  for(let i=0;i<14;i++)p.box(i%3?'walnut':'calf',9.61+i*.338,.034,3.84,.323,.027,2.04)
  for(const z of [3.24,4.65]){
    p.box('shaft',10.08,.053,z,7.94,.039,.097)
    p.box('penny',10.08,.074,z,7.95,.012,.043)
  }
  for(const z of [-1.41,1.41]){
    p.box('key',13.91,.017,z,7.18,.033,.39)
    p.box('arch',13.91,.02,z*.84,7.18,.037,.073)
  }
  // 靠岸泊位的绑缆叉。顺青石路边缘布置，过磅车能从两柱间驶过。
  frontage(p,'ropeWalk',10.79,0,.47,0,q=>{
    q.box('ink',0,.13,0,1.84,.25,.62)
    for(const s of sides){
      q.cyl('shaft',s*.54,.51,0,.14,.19,.84,8)
      q.cyl('penny',s*.54,.89,0,.24,.23,.13,8)
    }
    for(let i=0;i<4;i++)q.curve('calf',16,t=>[.78*sin(2*PI*t),.29+i*.11,.25*cos(2*PI*t)],.067)
  },'fixture')
  frontage(p,'dockFence',4.82,0,3.68,PI/2,q=>{
    for(const x of [-1.95,0,1.95]){
      q.box('arch',x,.33,0,.36,.88,.45)
      q.box('key',x,.82,0,.43,.12,.51)
      q.cyl('shaft',x,1,0,.09,.14,.31,8)
      if(x<1)q.curve('calf',8,t=>[x+1.95*t,1-.32*sin(PI*t),0],.046)
    }
    q.box('damp',0,-.14,0,4.32,.33,.75)
  },'fixture')
  for(const z of [-4.03,.71,1.09]){
    p.box('arch',7.89,.012,z,5.71,.023,.26)
    for(let j=0;j<15;j++)p.box('shaft',5.41+j*.36,.029,z,.082,.024,.21)
  }
  if(p.phase.lit)p.light('derrick',[5.39,2.78,-4.6],0xffc17c,1.26,7.6,0,1,
    {kind:'lamp',main:true,drop:3,target:{x:4,y:0,z:-3.4}})
}

// 花槽跨过栏脚、窄边压住石沿。长茎和簇花分开取色，背光面仍读得到轮廓。
function bloom(p,w,shade=0xaf80e3){
  p.box('arch',0,.29,0,w,.57,.73)
  p.box('lintel',0,.57,0,w+.13,.12,.81)
  p.box('ink',0,.63,0,w-.1,.046,.63)
  for(let i=0;i<Math.round(w*4);i++){
    const x=(i+.5)*w/Math.round(w*4)-w/2,h=.9+.3*sin(7.3*i),z=.15*cos(2*i)
    p.ball('leaf',x,.8,z,.28,.33,.26,0x8baf54)
    if(h<.82)continue
    p.rod('woad',[x,.74,z],[x,h+.23,z],.026)
    for(let j=0;j<3;j++)p.box('plaster',x+.071*sin(j*4),h+j*.12,z,.16,.17,.16,.18,i,.24,j===2?0xffde91:shade)
  }
}
// 多孔券廊以外侧铺面为基准向内起拱。柱脚的净距由实际通道决定。
function archway(p,w,h,stone,accent){
  const r=w/2
  for(const s of sides){
    p.box(stone,s*r,h*.5,0,.53,h,.71)
    for(const y of [.23,h-.16]){
      p.box('lintel',s*r,y,0,.78,.32,.93)
      p.box('penny',s*r,y+.18,0,.73,.063,.84)
    }
  }
  const n=15
  for(let i=0;i<n;i++){
    const a=PI*i/n,b=PI*(i+1)/n,x=r*cos(a),y=h+1.68*sin(a),dx=r*cos(b)-x,dy=h+1.68*sin(b)-y
    p.box(i===7?accent:i%2?'key':stone,x+.5*dx,y+.5*dy,0,Math.hypot(dx,dy)+.078,i===7?.8:.44,.82,0,0,Math.atan2(dy,dx))
  }
  p.box(accent,0,h+1.36,0,1.05,1.54,.92)
  for(const s of sides)p.ring('penny',0,h+1.29,s*.47,.32,.053)
}

const workshops={
  clock_spire(p){
    // 校时员面对待校的摆钟。铜摆悬在工具台边，前沿备有待换的钟盘。
    figure(p,-8.17,4.57,'cap','dial',0x409b97)
    frontage(p,'regulator',-7.06,0,4.62,-.32,q=>{
      for(const s of sides)q.box('ink',s*.52,.38,0,.13,.76,.69)
      q.box('calf',0,.8,0,1.52,.14,.84)
      q.box('walnut',.41,1.49,-.29,.58,1.29,.18)
      q.rod('penny',[.41,1.82,-.1],[.29,1.12,-.1],.039)
      q.ball('gilt',.29,1.12,-.1,.145,.145,.055)
      q.ball('bone',.41,2,-.13,.31,.31,.067)
      q.ring('penny',.41,2,-.1,.32,.058)
      for(const a of [0,1.9])q.rod('ink',[.41,2,0],[.41+.24*sin(a),2+.24*cos(a),0],.029)
      for(const x of [-.52,-.29,-.04])q.ring('penny',x,.91,.12,.104,.028,PI/2)
      q.rod('shaft',[-.66,.87,-.29],[-.66,1.72,-.29],.038)
      lantern(q,-.66,1.84,-.29)
    },'fixture',[-.66,1.84,-.29,1.08,4.7])
    frontage(p,'dialCradle',-7.07,0,8.22,-.18,q=>{
      for(const s of sides)q.box('walnut',s*.74,.36,0,.14,.72,1.27)
      q.box('ink',0,.66,0,2.28,.17,1.14)
      for(const s of sides){
        q.box('walnut',s*.84,1.14,-.24,.12,.91,.19)
        q.rod('calf',[s*.84,.72,.41],[s*.84,1.54,-.24],.058)
      }
      q.box('walnut',0,1.51,-.24,1.86,.14,.16)
      q.rod('shaft',[0,1.51,-.33],[0,1.51,.19],.077)
      q.ring('penny',0,1.51,0,.65,.073)
      repeat(8,(_,a)=>q.rod('penny',[0,1.51,0],[.65*cos(a),1.51+.65*sin(a),0],.038))
      q.ball('gilt',0,1.51,.13,.14,.14,.11)
    },'fixture')
    // 钟面嵌在街上，备用擒纵轮在北边靠窗对时。
    frontage(p,'escapement',-8.55,0,2.24,0,q=>{
      counter(q,3.69)
      for(const [x,r] of [[-.89,.8],[.54,.62],[1.44,.29]]){
        const y=1.79
        q.ring('penny',x,y,0,r,.093)
        q.box('ink',x,1.38,-.21,.13,1.09,.39)
        repeat(12,(i,a)=>{
          q.box('gilt',x+(r+.09)*sin(a),y+(r+.09)*cos(a),0,.082,.18,.11,0,0,-a)
          if(i%2===0)q.rod('penny',[x,y,0],[x+r*sin(a),y+r*cos(a),0],.039)
        })
      }
    })
    frontage(p,'cafe',-9.42,0,8.94,PI,q=>{
      awning(q,2.93,2.78,'bile','vellum')
      q.box('walnut',0,1.53,-.14,2.87,3.06,.28)
      q.box('pane',0,1.87,.011,2.47,1.29,.064)
      q.box('penny',0,1.17,.16,2.91,.11,.49)
      for(const x of [-.73,0,.73])q.box('ink',x,1.91,.09,.087,1.46,.16)
    })
    // 近侧店面退开时保留路沿咖啡座，托盘与脚座一起让视。
    frontage(p,'tables',-10.29,0,8.24,PI,q=>{
      for(const x of [-.78,.78]){
        q.cyl('shaft',x,.43,0,.09,.32,.87,8)
        q.cyl('calf',x,.91,0,.63,.63,.1)
        prop(q,'tea',x,.96,0,.73)
      }
      for(const x of [-1.62,1.62]){
        q.cyl('ink',x,.26,0,.11,.24,.52,8)
        q.cyl('bile',x,.54,0,.31,.31,.1,10)
      }
    },'fixture')
    // 校时线沿石座弯到咖啡馆阶前。曲尺刻度嵌在石材里，台下有接油盘。
    inlay(p,-9.8,6.16,q=>{
      for(let i=0;i<=14;i++){
        const a=(i-7)*.141
        q.place(2.74*sin(a),0,2.74*cos(a),()=>{
          q.box('arch',0,.011,0,.389,.026,.56)
          q.box('penny',0,.032,0,.054,.018,i%3?.19:.48)
          q.box('shaft',0,.028,.25,.4,.016,.054)
        },a)
      }
      q.box('walnut',2.73,.01,2.06,2.64,.025,1.58,0,-.18)
      for(const s of sides)q.box('penny',2.73+s*1.18,.035,2.06+s*.21,.09,.034,1.59,0,-.18)
    })
    // 从钟面沿刻度接到铜盘，留出西桥引道。
    for(const z of [3.11,7.42]){
      p.box('key',-7.89,.012,z,6.64,.024,.27)
      p.box('penny',-7.89,.031,z,6.64,.018,.071)
    }
    frontage(p,'clockGarden',-5.94,0,2.16,-.19,q=>bloom(q,1.86))
  },
  span1_judges(p){
    // 候审席在螺旋梯口内侧，台阶的整个宽度向外敞开。宣判顺序写在挑出的卷宗牌上。
    figure(p,14.22,1.79,'silk','writ',0x5c85cb,-1,.051)
    figure(p,15.85,2.41,'curls','writ',0xb46748,-1,.048)
    figure(p,17.57,1.87,'feather','punch',0x33968f,-1,.052)
    frontage(p,'petitioners',16.14,0,1.36,0,q=>{
      for(const x of [-2.33,-.52,1.79]){
        q.box('walnut',x,.48,0,.156,.96,.16)
        q.box('penny',x,.89,0,.22,.09,.22)
        q.ball('gilt',x,1.03,0,.095,.12,.095)
      }
      for(const y of [.22,.76])q.box('ink',-.27,y,0,4.22,.11,.13)
      for(let i=0;i<12;i++)q.box('shaft',i*.34-2.14,.48,0,.045,.48,.046)
    },'fixture')
    frontage(p,'registry',15.07,0,-3.38,.29,q=>{
      q.box('walnut',0,1.96,0,.15,3.94,.19)
      q.box('penny',0,3.85,.7,.11,.12,1.84)
      q.rod('penny',[0,3.09,0],[0,3.84,.58],.044)
      q.box('claret',0,2.87,.98,.055,1.87,1.18)
      for(const s of sides)q.box('gilt',s*.042,2.87,.98,.04,.59,.59,PI/4)
      q.box('gilt',0,1.9,.98,.1,.12,1.22)
      lantern(q,0,1.57,.98)
    },'fixture',[0,1.57,.98,.93,4.3])
    inlay(p,17.91,0,q=>{
      // 细铜边的石槽在桥头汇到横篦，中央仍是原有白石。
      for(const z of [-1.89,1.14]){
        q.box('arch',.15,.013,z,9.85,.026,.23)
        for(const s of sides)q.box('penny',.15,.031,z+.11*s,9.85,.017,.038)
        for(let i=-10;i<=10;i++)q.box('shaft',.15+i*.46,.032,z,.079,.021,.21)
      }
      q.box('pier',3.83,.016,-.375,.49,.03,2.73)
      for(let i=-6;i<=6;i++)q.box('shaft',3.83,.043,-.375+i*.21,.47,.023,.095)
    })
    frontage(p,'advocates',20.65,0,2.88,PI,q=>{
      q.box('walnut',0,1.41,0,2.74,2.82,.14)
      q.place(0,0,.57,()=>counter(q,2.86))
      prop(q,'scales',0,.84,.52,.91)
      prop(q,'contract',1.01,.84,.64,.5)
      q.box('penny',0,2.86,0,3.05,.14,.47)
    })
    frontage(p,'oathRail',16.89,0,-2.91,0,q=>{
      counter(q,2.01)
      prop(q,'gavel',-.49,.84,.07,.79)
      prop(q,'contract',.4,.84,.04,.73)
    })
    frontage(p,'dock',14.17,0,3.22,PI,q=>prop(q,'juror',0,0,0,.88))
  },
  span3_whitecurtain(p){
    frontage(p,'wash',-9.49,0,-2.73,0,q=>{
      q.box('walnut',0,.54,0,4.14,1.08,.83)
      for(const x of [-1.43,-.09,.96]){
        const n=x<0?3:5
        repeat(n,j=>q.box(j%2?'linen':'bone',x,1.15+.147*j,0,.87,.15,.65,0,.07*sin(j)))
        q.box('woad',x,1.08+.074*n,.34,.21,.15*n,.042)
      }
      awning(q,4.21,3.11,'linen','woad')
    })
    frontage(p,'salve',-15.76,0,-2.01,.22,q=>{
      q.cyl('penny',0,.43,0,.65,.5,.89)
      q.cyl('ink',0,.93,0,.85,.86,.12)
      prop(q,'draught',0,1,0,.93)
    })
    frontage(p,'wardGarden',-8.41,0,2.69,PI,q=>bloom(q,3.1,0xb6ddf7))
  },
  span7_lantern(p){
    // 沿链索上游挂试灯架，照相机留在阶脚下。
    // 灯桥悬索鞍座直接钉在木挑台上，横担下悬六角信号灯。
    frontage(p,'signal',11.84,0,0,PI/2,q=>{
      for(const s of sides){
        q.rod('ink',[s*2.37,-2,0],[s*1.96,6.34,0],.19)
        q.rod('walnut',[s*2.22,.15,1.78],[s*2.09,3.93,0],.14)
        q.rod('penny',[s*1.99,5.7,0],[s*2.24,.17,2.16],.058)
        q.rod('shaft',[s*2,5.78,0],[s*1.64,2.46,-7],.077)
        q.ring('penny',s*2,5.81,.16,.32,.064)
      }
      q.box('walnut',0,5.62,0,5.6,.28,.32)
      q.box('penny',0,5.79,0,5.82,.076,.42)
      for(let i=-1;i<=1;i++){
        const h=4.35-.51*Math.abs(i),x=i*1.16
        q.rod('shaft',[x,5.61,0],[x,h,0],.044)
        q.cyl(i?'poppy':'gas',x,h,0,.43,.34,.94,6)
        q.cyl('penny',x,h+.6,0,.11,.58,.39,6)
        q.cyl('penny',x,h-.54,0,.41,.14,.21,6)
      }
    })
    frontage(p,'windingBench',19.42,0,-1.46,-.93,q=>{
      for(const x of [-1.31,1.31]){
        q.box('ink',x,.72,0,.21,1.44,1.46)
        q.ring('penny',x,1.02,0,.94,.092,0,PI/2)
      }
      q.rod('shaft',[-1.58,1.02,0],[1.58,1.02,0],.31)
      for(let i=-6;i<=6;i++)q.ring('calf',i*.17,1.02,0,.61,.098,0,PI/2)
    },'fixture')
    frontage(p,'lampWorks',9.18,0,-1.91,0,q=>{
      for(const x of [-1.84,1.84])q.box('shaft',x,1.77,0,.12,3.54,.17)
      q.box('walnut',0,3.52,0,4.33,.18,.24)
      for(let i=-2;i<=2;i++){
        const x=i*.72,y=2.24+.31*cos(i*3)
        q.rod('penny',[x,y,0],[x,3.49,0],.036)
        q.cyl(q.phase.lit&&i%2?'gas':'pane',x,y,0,.21,.17,.57,6)
        for(const s of sides)q.cyl('penny',x,y+s*.32,0,.25,.23,.093,6)
      }
    })
    // 玻璃灯罩在桥口背风的一面冷却。托盘沿斜边铺开，留出点灯廊上梯。
    frontage(p,'cooling',17.63,0,-2.54,-.84,q=>{
      counter(q,2.06)
      for(let i=-1;i<=1;i++){
        const x=i*.57
        q.cyl('penny',x,.92,0,.22,.25,.15,8)
        q.cyl(i?'pane':'remedy',x,1.39,0,.22,.17,.81,8)
        q.cyl('shaft',x,1.88,0,.08,.28,.2,8)
        q.ring('penny',x,2.01,0,.1,.027)
      }
    },'fixture')
    frontage(p,'lampRack',12.49,0,3.38,PI/2,q=>{
      for(const x of [-1.03,1.03])q.box('walnut',x,1.47,0,.16,3.02,.24)
      q.box('tileRoof',0,3,.17,2.61,.15,1.18,.19)
      q.box('ink',0,2.84,.25,2.34,.17,.18)
      for(let j=-1;j<=1;j++){
        const x=j*.61,h=j?1.83:2.14
        q.rod('penny',[x,h,0],[x,2.86,.23],.023)
        q.cyl(q.phase.lit?'gas':'pane',x,h,0,.19,.17,.53,6)
        for(const s of sides)q.cyl('penny',x,h+s*.3,0,.23,.23,.09,6)
      }
      q.place(0,0,.04,()=>counter(q,2.18,.65))
      prop(q,'valve',0,.65,.24,.62)
    })
    frontage(p,'darkRoom',18.17,0,1.09,-1.18,q=>{
      counter(q,2.68)
      prop(q,'lens',-.61,.84,0,.72)
      prop(q,'caseBoard',.49,.84,-.12,.6)
    })
  },
  span8_market(p){
    // 邮局收件口内侧的分拣槽和信袋，顺屋基压住石坪边。门外到桥面用木条铺出搬运行道。
    inlay(p,-21,0,q=>{
      for(let i=0;i<18;i++){
        const x=.17+.333*i
        q.box(i%4?'calf':'walnut',x,.008,.19,.323,.023,2.33)
        for(const s of sides)q.box('shaft',x,.024,.19+s*.95,.334,.019,.092)
      }
      // 北侧留给压印寄件，南侧只有称重台，门口不放柜。
      q.box('walnut',-1.59,.34,2.63,1.16,.67,1.75)
      q.box('penny',-1.59,.69,2.63,1.22,.07,1.83)
      q.cyl('shaft',-1.59,.82,2.39,.39,.48,.22,10)
      q.cyl('penny',-1.59,.96,2.39,.51,.43,.095,10)
      for(let i=0;i<3;i++)q.box('vellum',-1.59,1.06+i*.117,2.39,.61,.113,.47,0,.24*i)
      {
        const z=-3.24
        q.box('walnut',-1.52,.27,z,1.22,.52,2.57)
        for(const s of sides){
          q.box('calf',-1.52+s*.52,.71,z,.14,.41,2.58)
          q.box('penny',-1.52+s*.52,.93,z,.15,.061,2.58)
        }
        for(let i=-2;i<=2;i++){
          q.box('calf',-1.52,.74,z+i*.58,1.18,.46,.065)
          if(i<2&&i!==0){
            q.box('vellum',-1.52,.71,z+i*.58+.27,.83,.31,.43,0,.067*i)
            q.box('claret',-1.52,.88,z+i*.58+.27,.13,.041,.46)
          }
        }
      }
    })
    // 邮局门前靠南的歇脚担，前筐装果，后筐为衬纸的瓶装果酒。
    figure(p,-19.03,-1.66,'cap','fruit',0xf19648,-1,.051)
    figure(p,-20.19,-2.21,'feather','punch',0x437d69,1,.049)
    figure(p,-10.36,1.06,'silk','parcel',0x805976,-1,.048)
    figure(p,-4.37,-1.68,'curls','writ',0x417574,1,.05)
    // 挑担旁把尝果台顺着邮局台阶摆开，给正门和送信道留出空位。
    frontage(p,'tasting',-20.26,0,-3.76,1.44,q=>{
      for(const x of [-.63,.63])q.box('walnut',x,.29,0,.12,.58,.72)
      q.box('calf',0,.59,0,1.83,.12,.77)
      q.box('bile',-.44,.66,0,.69,.029,.81)
      for(const z of [-.37,.37])q.box('ink',.38,.75,z,.98,.2,.067)
      for(const x of [-.08,.84])q.box('calf',x,.75,0,.091,.2,.73)
      for(let i=0;i<7;i++)
        q.ball('plaster',.37+(i%3-1)*.26,.79+(i===6?.18:0),i===6?0:i<3?-.15:.13,.13,.136,.133,i%3?0xf15320:0xffbf47)
      for(const x of [-.66,-.31]){
        q.cyl('remedy',x,.91,0,.081,.121,.46,7)
        q.cyl('penny',x,1.21,0,.056,.048,.16,7)
      }
    },'fixture')
    frontage(p,'orchard',-18.63,0,-4.07,1.72,q=>{
      q.curve('calf',10,t=>[(t-.5)*3.25,1.39+.28*sin(t*PI),0],.066)
      q.box('walnut',0,.81,0,.16,1.62,.16)
      q.box('calf',0,.13,0,.52,.25,.86)
      for(const s of sides){
        const x=s*1.12
        q.cyl('calf',x,.41,0,.59,.39,.78,10)
        for(const h of [.13,.54,.79])q.ring('ink',x,h,0,.36+.26*h,.046,PI/2)
        for(const t of sides)q.rod('calf',[s*1.32,1.46,0],[x,.67,.51*t],.034)
        for(let j=0;j<7;j++){
          const a=j*PI/3,u=x+(j?.33*cos(a):0),v=j?.33*sin(a):0
          if(s>0)q.ball('plaster',u,.84+(j?0:.22),v,.186,.18,.17,j%2?0xffad27:0xe44124)
          else{
            q.cyl('remedy',u,.95,v,.095,.145,.44,7)
            q.cyl('penny',u,1.2,v,.065,.061,.15,7)
          }
        }
      }
      q.box('bile',0,1.68,0,.76,.11,.25)
      lantern(q,0,1.89,0)
    },'fixture',[0,1.89,0,.84,4.2])
    frontage(p,'sorting',-17.64,0,4.39,PI,q=>{
      q.box('walnut',0,1.52,-.16,3.4,3.04,.23)
      for(let i=-3;i<=3;i++)for(let j=0;j<4;j++){
        q.box('calf',i*.46,1.27+.4*j,0,.41,.35,.24)
        q.box('penny',i*.46,1.27+.4*j,.14,.18,.081,.05)
      }
      q.place(0,0,.58,()=>counter(q,3.53))
      prop(q,'contract',0,.84,.52,.77)
      prop(q,'sealPress',1.07,.84,.64,.69)
    })
    frontage(p,'parcels',-16.36,0,3.1,-.24,q=>{
      bale(q,0,0,0)
      bale(q,-.08,.72,0)
    })
  },
  span9_oldspan(p){
    // 整修下游栏杆。斜撑向河侧吃力，双索将新压顶石悬在枕木上。
    figure(p,-8.51,1.81,'cap','mallet',0x4278ac,1,.052)
    frontage(p,'repair',-6.93,0,2.26,0,q=>{
      for(const x of [-.81,.81]){
        q.box('ink',x,.13,0,.24,.26,1.19)
        q.rod('calf',[x,.43,-.38],[x,.43,.38],.064)
      }
      for(const z of [-.25,.25])q.box('key',0,.41,z,2.82,.31,.44)
      q.box('arch',-.09,.75,-.04,2.69,.31,.5)
      // 吊臂从栏内探向水面，吊索在栏外。石条的两头由包铁箍套住。
      q.place(.13,0,.19,()=>{
        q.box('walnut',0,1.81,0,.24,3.72,.28)
        q.rod('calf',[-.63,.14,-.43],[0,2.51,0],.097)
        q.rod('walnut',[-.61,3.31,0],[3.01,4.17,0],.14)
        q.rod('walnut',[0,1.56,0],[1.97,3.92,0],.12)
        q.ring('penny',2.79,3.99,0,.23,.062)
        q.rod('calf',[2.79,3.94,0],[2.79,2.67,0],.047)
        for(const s of sides){
          q.rod('calf',[2.79,2.67,0],[2.79+s*.67,1.66,0],.047)
          q.box('ink',2.79+s*.67,1.43,0,.077,.54,.6)
        }
        q.box('lintel',2.79,1.41,0,1.89,.41,.52)
        q.box('key',2.79,1.65,0,1.97,.11,.56)
        // 栏外接料架用桅杆上拉索，梁底不低于 -0.67，给下方 -3 的桥洞留净空。
        for(const s of sides){
          q.box('ink',1.71,-.56,s*.56,3.81,.21,.2)
          q.rod('shaft',[0,2.92,0],[3.4,-.52,s*.64],.036)
          q.box('penny',3.4,-.48,s*.6,.17,.31,.17)
          q.box('walnut',2.79+s*.46,-.26,0,.16,.19,1.57)
        }
        for(let i=0;i<11;i++)q.box('calf',.83+i*.28,-.41,0,.267,.12,1.51)
        q.rod('shaft',[0,2.56,0],[0,2.56,.64],.045)
        lantern(q,0,2.25,.63)
      },-1.38)
      prop(q,'gavel',-.82,.92,-.16,.55)
    },'fixture',[-.49,2.25,.31,1.25,5.2])
    figure(p,-3.91,-1.91,'curls','mallet',0xad6d3c,1,.051)
    frontage(p,'coping',-2.54,0,-2.38,0,q=>{
      for(const x of [-.68,.68])q.box('walnut',x,.13,0,.23,.26,.75)
      for(const h of [.42,.76])q.box('key',0,h,0,1.93,.33,.67)
      for(const x of [-.71,.71])q.box('ink',x,.59,0,.11,.69,.7)
      q.box('arch',-.11,1.04,0,1.61,.23,.59)
      q.box('claret',-.48,1.17,0,.33,.033,.77)
      q.box('shaft',.14,1.19,0,.72,.051,.078,0,.22)
      q.box('penny',.45,1.19,-.05,.091,.068,.39)
    },'fixture')
    inlay(p,-7.29,1.53,q=>{
      for(let j=0;j<21;j++){
        const r=.047+.054*sin(13*j)**2
        q.box(j%3?'key':'chalk',1.89*cos(j*2.3),.026,.23*sin(7.3*j),r*1.64,.075,r,.31,j,.12)
      }
    })
    frontage(p,'tallow',-11.71,0,-2.38,0,q=>{
      counter(q,3.78)
      for(let i=-4;i<=4;i++){
        const h=.28+.38*cos(4*i)**2
        q.cyl('bone',i*.38,.84+h/2,0,.14,.14,h,8)
        q.cyl('ink',i*.38,.89+h,0,.017,.017,.12,6)
      }
      for(const x of [-1.59,1.59])prop(q,'candelabra',x,.84,-.22,.7)
      if(q.phase.lit)for(const i of [-2,0,3])q.ball('gas',i*.38,1.26+.38*cos(4*i)**2,0,.046,.106,.046)
    })
    frontage(p,'votive',-1.42,0,2.59,PI,q=>{
      q.box('arch',0,.62,0,3.81,1.24,.67)
      prop(q,'reliquary',0,1.24,0,.93)
      for(const x of [-1.31,1.31])prop(q,'flowerBox',x,1.24,0,.58)
    })
  },
  arches_market(p){
    frontage(p,'rostrum',13.54,0,1.43,-1.1,q=>{
      q.cyl('walnut',0,.17,0,1.51,1.57,.34,8)
      q.place(0,.34,0,()=>counter(q,2.15))
      prop(q,'gavel',-.43,1.18,.08,.76)
      prop(q,'pricing',.57,1.18,0,.66)
    })
    frontage(p,'showcase',9.95,0,3.7,PI,q=>{
      counter(q,2.03)
      prop(q,'reliquary',-.4,.84,0,.63)
      prop(q,'operaGlass',.45,.84,0,.51)
    },'fixture')
    frontage(p,'bidSeats',13.37,0,-2.57,-.36,q=>prop(q,'bench',0,0,0,1.12))
    p.ring('penny',13.54,.023,1.43,1.87,.061,PI/2)
    frontage(p,'brokerLots',11.06,0,4.73,PI,q=>{
      prop(q,'doubleCase',0,0,0,1.13)
      prop(q,'safe',-1.66,0,0,.91)
    })
  },
  red_velvet_under(p){
    // 检票员在帘下，观众沿海报墙递票。柜外保留通往弧梯与面具店的横路。
    figure(p,10.02,-1.55,'cap','punch',0xdc3341,1,.055)
    figure(p,12.21,-1.92,'feather','writ',0x46999f,-1,.049)
    figure(p,13.92,-2.52,'silk','punch',0x7460a0,-1,.054)
    figure(p,15.63,-1.47,'curls','writ',0xd88b43,-1,.048)
    frontage(p,'boxOffice',11.18,0,-1.73,PI/2,q=>{
      counter(q,1.59,.91)
      prop(q,'ticketPunch',.31,.91,0,.73)
      prop(q,'handBell',-.54,.91,0,.57)
      for(const s of sides){
        q.cyl('penny',.73*s,1.84,-.32,.05,.067,2,8)
        q.box('plush',s*.6,2.29,-.32,.26,1.07,.16)
        q.ball('gilt',s*.6,1.78,-.32,.15,.092,.13)
      }
      q.box('claret',0,2.91,-.51,1.93,.21,1.73)
      q.box('penny',0,2.77,.33,1.96,.1,.11)
      for(let i=-2;i<=2;i++)q.ball('gas',.4*i,2.68,.32,.073,.091,.073)
      q.curve('gilt',10,t=>[.73*cos(PI*t),1.88+.65*sin(PI*t),-.32],.046)
    },'fixture',[0,2.68,.32,1.43,5.7])
    inlay(p,13.14,-1.92,q=>{
      q.box('plush',0,.015,0,6.52,.029,2.19)
      for(const s of sides)q.box('penny',0,.034,s*.99,6.52,.015,.049)
      for(let i=-3;i<=3;i++)q.box('claret',3.03,.034,.247*i,.16,.012,.16,0,PI/4)
    })
    frontage(p,'queue',12.44,0,-3.91,.14,q=>{
      q.box('plush',0,1.81,-.13,5.73,3.62,.18)
      for(const x of [-2.27,0,2.27])prop(q,'playbill',x,.45,0,1.14)
      for(const x of [-1.06,1.06])prop(q,'goldLyre',x,.94,0,.74)
      q.box('claret',0,3.34,.51,6.08,.21,1.64,.29)
      q.box('gilt',0,3.09,1.32,6.15,.12,.12)
      for(let i=-6;i<=6;i++)q.ball('gas',.46*i,2.97,1.32,.066,.088,.066)
    })
    frontage(p,'cloak',14.34,0,3.71,PI,q=>{
      prop(q,'coatRack',-1.19,0,0)
      counter(q,1.71)
      prop(q,'operaGlass',0,.84,0,.93)
    })
    frontage(p,'ropeLine',12.32,0,-.86,.045,q=>{
      for(let i=-1;i<=1;i++){
        q.cyl('penny',i*1.68,.58,0,.052,.091,1.16,8)
        q.ball('penny',i*1.68,1.16,0,.12,.12,.12)
        if(i<1)q.curve('claret',7,t=>[(i+t)*1.68,1.06-.35*sin(t*PI),0],.049)
      }
    })
  },
  tenth_arch(p){
    // 闸房检修井。排水篦连向河侧，水轮和提闸链立在井边。
    for(const x of [5.62,6.37]){
      p.box('pier',x,.018,.06,.68,.035,7.77)
      for(let j=-12;j<=12;j++)p.box('shaft',x,.05,.06+j*.304,.64,.049,.12)
    }
    frontage(p,'ballast',11.53,0,-1.91,.27,q=>{
      q.box('arch',0,.15,0,1.56,.32,1.54)
      q.cyl('shaft',0,1.04,0,.45,.64,1.49,10)
      for(const h of [.56,1.41])q.cyl('penny',0,h,0,.62,.63,.11,10)
      prop(q,'valve',0,1.84,0,1.14)
      q.rod('shaft',[0,.88,0],[-1.69,.88,-.83],.19)
    },'fixture')
    frontage(p,'chainStand',4.49,0,2.34,PI,q=>{
      counter(q,2.94,.67)
      for(let i=-2;i<=2;i++){
        q.ring('shaft',i*.43,.91,0,.29,.083,.15,.42*i)
        q.ring('penny',i*.43+.17,.78,.21,.21,.046,PI/2)
      }
      prop(q,'gauge',1.21,.69,-.12,.84)
    },'fixture')
    frontage(p,'penstock',5.91,0,-2.38,0,q=>{
      for(const x of [-1.24,1.24]){
        q.box('pier',x,1.81,0,.53,3.62,.79)
        q.box('shale',x,3.58,0,.86,.24,.97)
        q.rod('penny',[x*.69,.04,0],[x*.69,3.24,0],.051)
      }
      q.box('walnut',0,3.24,0,3.21,.37,.52)
      q.box('shaft',0,1.57,0,.34,3.15,.51)
      q.ring('penny',0,1.63,.63,1.18,.12)
      repeat(8,(_,a)=>q.rod('ink',[0,1.63,.63],[1.19*cos(a),1.63+1.19*sin(a),.63],.083))
      prop(q,'valve',0,1.61,.81,.76)
    })
    frontage(p,'buoyRack',10.26,0,4.41,PI,q=>{
      for(const x of [-.94,.94])q.box('ink',x,.84,0,.14,1.68,.34)
      for(const h of [.4,1.48])q.box('walnut',0,h,0,2.51,.13,.22)
      for(const s of sides)q.ring('bile',s*.59,1,.16,.49,.14)
    },'fixture')
    frontage(p,'headGauge',1.92,0,2.97,PI,q=>{
      for(const x of [-1.61,1.61]){
        q.box('shaft',x,1.77,0,.36,3.54,.43)
        repeat(12,i=>q.box('vellum',x,.21+i*.27,.23,i%3?.14:.29,.076,.051))
      }
      q.box('penny',0,3.36,0,3.78,.24,.57)
      prop(q,'tideClock',0,0,0,1.29)
    })
    frontage(p,'oilPump',8.49,0,-3.18,0,q=>{
      for(const x of [-1.19,1.19]){
        q.cyl('shaft',x,1.23,0,.56,.58,2.46,10)
        for(const y of [.16,1.91,2.38])q.cyl('penny',x,y,0,.61,.61,.13,10)
      }
      q.rod('penny',[-1.19,1.13,0],[1.19,1.13,0],.24)
      prop(q,'valve',0,1.11,.28,.86)
    })
  },
  span2_nobles(p){
    // 试帽行从下半层接到马车道。衣帽架在去裁缝铺的梯口东侧。
    // 驼峰下的半圆回车场。花坛和黄铜镶线都循车轮转弯的半径。
    inlay(p,-20.67,-.31,q=>{
      for(const r of [2.87,3.15])q.curve('penny',26,t=>[r*cos(2*PI*t),-.008,r*sin(2*PI*t)],.037)
    })
    for(const [i,a] of [.32,.7,1.08,1.46,1.84].entries()){
      frontage(p,'rosary'+i,-20.67-4.91*sin(a),0,-.31+4.91*cos(a),PI/2-a,
        q=>bloom(q,1.78,0xda5272),'fixture')
    }
    // 俱乐部伸出的弧顶挑亭，雨帘从铜钩上垂至试帽台侧。
    frontage(p,'bonnet',-15.64,0,3.59,-PI/2,q=>{
      q.cyl('claret',0,4.06,.35,.38,2.19,1.45,12)
      q.cyl('plush',0,3.32,.35,2.2,2.15,.23,12)
      q.cyl('gilt',0,4.99,.35,.04,.19,.56,8)
      for(let i=0;i<=6;i++){
        const a=i*PI/6,x=2.13*cos(a),z=.35+2.13*sin(a)
        q.rod('penny',[x,3.36,z],[.36*cos(a),4.79,.35+.36*sin(a)],.043)
        q.ball('gilt',x,3.12,z,.078,.14,.078)
        if(i===1||i===5){
          q.cyl('ink',x,1.66,z,.074,.11,3.32,8)
          q.cyl('claret',x,2.25,z,.28,.095,1.98,8)
          q.cyl('penny',x,1.29,z,.15,.16,.12,8)
        }
      }
    })
    frontage(p,'silk',-15.66,0,3.44,-PI/2,q=>{
      q.box('panel',0,1.74,-.41,2.86,3.46,.38)
      q.box('woad',0,1.62,-.19,2.61,2.88,.13)
      awning(q,3.17,3.24,'woad','vellum')
      counter(q,2.73)
      for(let i=-1;i<=1;i++){
        const y=1.28+.17*cos(i*3)
        q.cyl('penny',i*.83,y-.19,0,.057,.12,2*y-2.06,8)
        q.cyl('ink',i*.83,y,0,.39,.42,.08,12)
        q.cyl(i?'claret':'ink',i*.83,y+.22,0,.28,.26,.42,10)
        q.cyl('penny',i*.83,y+.09,0,.29,.29,.056,10)
        q.rod('linen',[i*.83,y+.17,.23],[i*.83+.26,y+.67,.17],.054)
      }
    })
    frontage(p,'roses',-16.46,0,-3.49,-PI/2,q=>bloom(q,2.04,0xda5272))
    frontage(p,'hatter',-21.78,0,-.31,PI/2,q=>prop(q,'parasols'))
    frontage(p,'salon',-10.86,2.1,0,PI/2,q=>{
      for(const s of sides){
        q.cyl('arch',s*2.91,2.23,0,.21,.34,4.52,8)
        q.cyl('penny',s*2.91,4.32,0,.42,.27,.32,8)
        q.box('tileRoof',s*1.62,4.93,0,3.41,.17,2.04,0,0,-s*.26)
        q.rod('penny',[s*2.84,3.41,0],[s*1.76,4.51,0],.064)
      }
      q.box('walnut',0,4.49,0,6.43,.25,1.91)
      q.ring('penny',0,4.07,.87,.49,.071)
    })
  },
  span4_blackstone(p){
    // 宣誓门向下延伸成方形前院。两座带垛口的黑石墩夹住桥口。
    frontage(p,'assize',-14.13,0,0,-PI/2,q=>{
      for(const s of sides){
        const x=s*3.21
        q.box('pier',x,2.96,-.52,1.41,6.02,1.78)
        for(const y of [.43,3.64,5.82])q.box('shale',x,y,-.52,1.72,.34,1.99)
        for(const j of [-1,1])q.box('pier',x+j*.54,6.19,-.52,.52,.52,1.94)
        q.box('claret',x,3.44,.58,.83,3.41,.072)
        q.ring('penny',x,3.61,.659,.29,.055)
      }
      q.box('pier',0,5.34,-.52,5.27,.64,1.35)
      q.box('shale',0,5.74,-.52,5.37,.22,1.42)
      for(let i=-5;i<=5;i++)q.cyl('shaft',i*.43,4.78,-.52,.074,.009,.67+(i*i)*.05,5)
    })
    frontage(p,'jurors',-21.43,0,-2.23,PI/2,q=>{
      for(let i=0;i<2;i++){
        q.box('pier',0,.41,i*1.1,3.86,.82,.49)
        q.box('walnut',0,.83,i*1.1,4,.12,.61)
        for(const x of [-1.64,0,1.64])q.box('shale',x,.55,i*1.1,.32,1.13,.67)
      }
      prop(q,'contract',.77,.91,1.1,.89)
    },'fixture')
    inlay(p,-17.36,0,q=>{
      q.box('pier',-.85,.005,0,6.32,.024,3.16)
      for(const s of sides){
        q.box('penny',-.85,.034,s*1.47,6.32,.023,.064)
        for(let i=-3;i<=1;i++)q.box('shale',i+.13,.024,s*1.81,.87,.051,.5)
      }
      // 宣誓席的四只铜包角嵌入石面，避开进场者的靴尖。
      for(const x of [-1,1])for(const z of [-1,1]){
        q.box('penny',x*.88,.019,z*1.15,.76,.01,.086)
        q.box('penny',x*1.21,.019,z*.84,.09,.01,.68)
        q.box('penny',x*.91,.019,z*.85,.19,.01,.19,0,PI/4)
      }
    })
    frontage(p,'sealCounter',-14.19,0,-3.6,-PI/2,q=>{
      q.box('sootBrick',0,1.89,-.68,3.03,3.86,1.34)
      q.box('shale',0,3.8,-.58,3.36,.32,1.93)
      q.box('ink',0,1.67,.04,2.48,2.73,.17)
      prop(q,'keys',0,1.37,.21,1.09)
      q.place(0,0,.56,()=>counter(q,2.81))
      prop(q,'scales',.49,.84,.57,.58)
      prop(q,'gavel',-.74,.85,.55,.69)
      q.box('tileRoof',0,3.37,.48,3.21,.18,1.32,.34)
    })
    frontage(p,'testimony',-18.81,0,-3.61,.32,q=>{
      counter(q,2.12)
      prop(q,'witness',0,.84,0,.86)
    })
    frontage(p,'oathBanner',-12.5,0,0,PI/2,q=>{
      archway(q,5.58,3.07,'shale','claret')
      for(const s of sides)q.box('claret',s*2.56,2.22,.48,.55,2.38,.13)
    })
    frontage(p,'inkBed',-14.29,0,3.13,-PI/2,q=>bloom(q,1.97))
  },
  gorge_gate(p){
    frontage(p,'checking',-11.9,0,-3.08,0,q=>{
      q.box('shaft',0,3.56,.75,7.1,.24,2.65,.12)
      for(const x of [-3.26,3.26]){
        q.box('shaft',x,1.69,1.79,.19,3.41,.19)
        q.rod('penny',[x,2.26,1.79],[x,3.49,.49],.079)
        q.rod('penny',[x,2.26,1.79],[x-Math.sign(x)*1.13,3.41,1.79],.079)
      }
      q.box('penny',0,3.39,2.09,7.19,.14,.13)
      q.box('woad',-.31,2.83,1.96,3.4,1,.17)
      for(let j=0;j<4;j++)q.box('vellum',-1.54+.81*j,2.82,2.05,.52,.51,.045)
    })
    frontage(p,'express',-6.05,0,-2.68,0,q=>{
      counter(q,3.03)
      prop(q,'ticketPunch',-.85,.84,.06,.91)
      prop(q,'contract',.37,.84,.06,.88)
      prop(q,'handBell',1.06,.84,0,.64)
    })
    frontage(p,'dispatch',-11.48,0,3.16,PI,q=>{
      q.box('calf',0,.42,0,2.68,.15,1.05)
      for(const s of sides){
        for(const end of sides)q.ring('shaft',s*.9,.29,end*.52,.26,.056)
        q.box('ink',s*1.27,.87,0,.11,.83,1.03)
      }
      prop(q,'luggage',0,.51,0,.85)
    })
  },
  span6_anatomy(p){
    // 上部诊廊在阶边形成一面带采光顶的侧墙，下方保留贯通暗道。
    frontage(p,'conservatory',-20.44,0,-6.42,0,q=>{
      for(let i=-2;i<=2;i++){
        const x=i*1.38,h=3.63+.29*i
        q.box('woad',x,h*.5,0,1.39,h,.33)
        q.box('remedy',x,h*.54,.19,1.21,h-.92,.11)
        for(const y of [1.01,2.38])q.box('shaft',x,y,.27,1.37,.077,.08)
        q.box('shaft',x,h*.5,.26,.054,h,.08)
        q.box('pane',x,h+.17,.57,1.45,.12,1.78,.23,0,.21)
        q.rod('penny',[x-.69,h+.24,-.26],[x-.69,h-.14,1.43],.071)
      }
      q.box('shaft',0,3.61,1.4,7.28,.19,.17,0,0,.21)
      for(const s of sides)q.cyl('shaft',s*3.34,1.81+.34*s,1.4,.094,.13,3.62+.68*s,8)
      prop(q,'specimen',-1.52,.92,.88,1.4)
      prop(q,'draught',-2.51,.92,.88,1.2)
      q.box('chalk',-2.07,.46,.83,2.67,.92,1.14)
    })
    frontage(p,'washstand',-21.87,0,.31,0,q=>{
      q.cyl('key',0,.41,0,.68,.91,.82,10)
      q.cyl('bone',0,.94,0,1.14,.69,.34,10)
      q.cyl('remedy',0,1.12,0,.96,.96,.05,12)
      q.ring('bone',0,1.15,0,1.07,.11,PI/2)
      q.curve('penny',11,t=>[-.81+.44*cos(PI*t),1.31+.54*sin(PI*t)-.29*t,0],.068)
    },'fixture')
    // 下层通道以玻璃扇窗收口，净高从窗台下算。
    frontage(p,'fanlight',-16.36,0,0,-PI/2,q=>{
      for(const s of sides){
        q.box('woad',s*2.46,1.84,0,.22,3.69,.29)
        q.box('penny',s*2.46,.28,0,.43,.56,.51)
      }
      for(let i=-7;i<=7;i++){
        const h=1.88*Math.sqrt(1-(i/7.58)**2)
        q.box(i%2?'pane':'remedy',i*.322,3.05+h/2,0,.323,h,.096)
        q.rod('shaft',[0,3,.12],[i*.322,3.05+h,.12],.031)
      }
      q.curve('penny',20,t=>[2.46*cos(PI*t),3.04+1.91*sin(PI*t),.14],.092)
      q.box('shaft',0,3,.09,5.11,.16,.31)
      q.ring('penny',0,3.02,.22,.63,.068)
    })
    frontage(p,'surgery',-16.98,0,4.12,-PI/2,q=>{
      q.box('woad',0,1.77,-.25,2.62,3.54,.52)
      // 朝向桥梯的一面是洗消架。木裙防溅，铜钩分挂长钳、刮匙和折巾。
      q.box('walnut',0,.57,-.54,2.63,1.14,.11)
      for(const s of sides)q.box('panel',s*1.22,1.73,-.58,.16,3.46,.18)
      for(const y of [1.14,2.74])q.box('panel',0,y,-.61,2.47,.16,.19)
      for(const [i,x] of [-.85,-.39,.06,.61].entries()){
        q.ring('penny',x,2.62,-.73,.099,.024)
        if(i===3){
          q.box('linen',x,2.21,-.73,.54,.78,.09)
          q.box('bile',x,1.94,-.79,.54,.067,.026)
        }else{
          const end=1.63+.15*i
          for(const t of sides){
            q.rod('shaft',[x+t*.055,2.57,-.73],[x-t*.086,end,-.73],.029)
            q.ring('penny',x-t*.086,end,-.73,.059,.023)
          }
        }
      }
      q.box('calf',0,1.09,-.77,2.43,.083,.52)
      for(const x of [-.8,-.49,.82]){
        q.cyl('remedy',x,1.29,-.79,.118,.123,.32,8)
        q.cyl('penny',x,1.48,-.79,.072,.084,.072,8)
      }
      q.box('woad',0,1.74,.035,2.34,3.11,.14)
      q.box('tileRoof',0,3.61,.34,2.96,.19,1.87,.26)
      prop(q,'skeleton',0,.78,.36,.76)
      for(const s of sides)prop(q,'specimen',s*.83,.78,.41,.68)
      q.place(0,0,.37,()=>counter(q,2.7,.78))
      q.box('penny',0,3.09,.24,2.62,.11,.44)
    })
    frontage(p,'cutlery',-22.86,0,-2.44,PI/2,q=>{
      counter(q,2.49)
      prop(q,'scalpelCase',-.39,.84,0,.74)
      prop(q,'draught',.8,.84,0,.77)
      prop(q,'surgeonLight',-1.07,0,-.31,.97)
    })
    frontage(p,'ward',-13.72,0,-2.57,0,q=>{
      for(const x of [-2.76,0,2.76])q.box('shaft',x,1.8,0,.15,3.61,.23)
      q.box('shaft',0,3.58,0,5.79,.16,.24)
      for(const x of [-1.36,1.36]){
        q.box('pane',x,1.93,0,2.56,3.21,.14)
        for(let i=-1;i<=1;i++)q.box('penny',x+i*.64,1.92,.1,.043,3.21,.083)
        for(const y of [.31,1.54,2.7])q.box('shaft',x,y,.1,2.64,.085,.13)
      }
    })
    frontage(p,'herbs',-24.9,0,.74,PI/2,q=>bloom(q,2.1,0x72bfa5))
  },
  cliff_arcades(p){
    // 第三站是公寓住客的观景台。排椅、寄存行李和花箱压低在胸口以下，
    // 茶点棚靠北栏，来客与送货人分在行包带两侧。
    const loft=24
    for(const [x,z,yaw] of [[-3.95,-5.9,.12],[-1.2,-7.7,PI],[-3.9,9.6,PI/2]])
      p.place(x,loft,z,q=>prop(q,'bench'),yaw)
    for(const [x,z,yaw] of [[-5.35,-3.1,PI/2],[2.7,-9.5,-.14],[-5.35,12.3,PI/2],[1.7,12.2,.16]])
      p.place(x,loft,z,q=>prop(q,'flowerBox'),yaw)
    p.place(-1.55,loft,-3.7,q=>{
      q.box('walnut',0,.33,0,2.1,.12,1.05)
      for(const s of sides)for(const t of sides)q.ring('shaft',s*.72,.18,t*.52,.16,.04)
      q.rod('penny',[1.04,.36,-.4],[1.5,.98,-.4],.03);q.rod('penny',[1.04,.36,.4],[1.5,.98,.4],.03)
      q.rod('penny',[1.5,.98,-.4],[1.5,.98,.4],.03)
      prop(q,'luggage',-.5,.4,.05,.74);prop(q,'luggage',.42,.4,-.08,.6,PI)
    },.22)
    for(const s of sides)p.box('claret',-.9+s*.02,loft+.016,-1.05+s*.02,3.1-s*.12,.02,1.3-s*.12)
    silhouette(p,'loftTea',q=>q.place(2.9,loft,8.7,()=>{
      counter(q,3.1)
      awning(q,3.4,2.75,'claret','plush')
      for(const s of sides)q.box('shaft',s*1.5,1.42,-.42,.13,2.84,.15)
      prop(q,'draught',-.72,.86,.05,.9);prop(q,'handBell',.98,.85,.1,.8)
    },-PI/2-.1),'lot')
    streetFigure(p,1.2,8.2,'feather','writ',0x4f8a77,-1,.049,loft)
    streetFigure(p,-2.95,-3.05,'cap','parcel',0xa0523f,1,.052,loft)
    streetFigure(p,-3.4,8.6,'silk','fruit',0x6e5a9c,1,.049,loft)
    // 南端候梯口。柜台挑檐从托运所东墙向吊笼方向探出，回梯起点留净。
    figure(p,.13,11.52,'cap','parcel',0x4d81ae,1,.053)
    figure(p,.22,4.03,'silk','writ',0x9f4356,1,.049)
    figure(p,2.17,2.84,'feather','punch',0x498b75,-1,.051)
    // 候梯区以两道浅槽分出行包带，铜钉对齐站台门，留出交叉通道。
    for(const z of [2.24,10.94]){
      p.box('arch',-1.06,.011,z,8.75,.021,.47)
      p.box('penny',-1.06,.026,z,8.75,.013,.08)
      for(let j=0;j<10;j++)p.box('shaft',-4.88+j*.85,.026,z,.17,.019,.18,0,PI/4)
    }
    frontage(p,'rackLine',-.74,0,4.99,0,q=>{
      for(const x of [-1.7,0,1.7]){
        q.cyl('shaft',x,.54,0,.072,.094,1.08,8)
        q.cyl('penny',x,.12,0,.19,.27,.24,8)
        q.ball('penny',x,1.11,0,.1,.13,.1)
        if(x<1)q.curve('claret',7,t=>[x+1.7*t,1.04-.28*sin(PI*t),0],.046)
      }
      prop(q,'luggage',-.76,0,-.52,.78)
    },'fixture')
    frontage(p,'leftLuggage',1.98,0,1.59,0,q=>{
      q.box('walnut',0,.52,0,2.94,1.04,1.11)
      q.box('penny',0,1.06,0,3.08,.07,1.21)
      prop(q,'luggage',-.58,1.1,0,.79)
      prop(q,'handBell',1,1.1,0,.88)
      for(let i=-3;i<=3;i++)q.box('vellum',i*.39,.81,.57,.21,.17,.04)
      for(const x of [-1.39,1.39])q.box('shaft',x,1.52,-.47,.14,3.04,.18)
      awning(q,3.21,2.94,'claret','plush')
    })
    frontage(p,'waitingRail',-3.88,0,3.01,PI/2,q=>{
      prop(q,'bench',0,0,0,.88)
      prop(q,'luggage',1.64,0,.11,.57)
    },'fixture')
    frontage(p,'parcel',-5.19,0,9.87,PI/2,q=>{
      q.box('walnut',0,1.74,-.015,4.19,3.47,.18)
      q.box('shaft',0,3.42,0,4.59,.18,.39)
      for(const s of sides)q.box('calf',s*2.01,1.72,.16,.16,3.43,.19)
      awning(q,4.53,3.19,'bile','claret')
      q.place(0,0,.64,()=>counter(q,3.87))
      prop(q,'keys',-.82,1.17,.11,1.07)
      prop(q,'scales',.81,.84,.68,.69)
      prop(q,'handBell',-1.25,.84,.82,.83)
      prop(q,'luggage',-.47,0,1.77,.68)
    })
    frontage(p,'porterArch',-.71,0,6.47,0,q=>archway(q,7.42,3.03,'arch','bile'))
    frontage(p,'fuchsia',2.88,0,8.63,-PI/2,q=>bloom(q,2.42))
    frontage(p,'locker',2.38,0,12.54,.34,q=>{
      for(const x of [-1.84,1.84]){
        q.box('shaft',x,.74,0,.16,1.48,.91)
        q.box('penny',x,1.47,0,.22,.093,1.02)
      }
      for(const h of [.18,1.12]){
        q.box('walnut',0,h,0,3.92,.16,.89)
        q.box('penny',0,h,-.45,3.93,.049,.066)
      }
      for(const x of [-1.11,.03,1.16])prop(q,'luggage',x,.26,0,.72)
      prop(q,'luggage',-.94,1.2,0,.81,PI)
      prop(q,'luggage',.16,1.2,0,.61,PI)
      q.box('shaft',1.67,1.72,.28,.1,1.21,.1)
      lantern(q,1.67,2.41,.28)
    },'fixture',[1.67,2.41,.28,1.02,4.8])
  }
}
