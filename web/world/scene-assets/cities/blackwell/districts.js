import { paint, repeat, sides, slug } from './materials.js'
import { prop } from './props.js'
import { vault } from './landmarks.js'
const {PI,cos,sin}=Math

// 九桥本体由 children 的对应分跨提供；本模块塑造各区差异化铺装、观峡护栏、跨街煤气灯拱、
// 临峡崖壁与可见上下层桥体，彻底消除“矩形平板 + 两条平行直道”的同构观感。
const streets={
  clock_spire:['tideClock','gauge','tower'],
  span1_judges:['scales','contract','court'],
  span2_nobles:['coatRack','candelabra','drive'],
  span3_whitecurtain:['shadeLamp','trolley','linen'],
  span4_blackstone:['sealPress','safe','oath'],
  span5_bookstreet:['bookstall','rareBooks','books'],
  gorge_gate:['luggage','timetable','rail'],
  span6_anatomy:['specimen','surgeonLight','medical'],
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
      prop(p,'soulLamp',x,0,s*(halfZ-.45),.78)
    }
  }
  curve('shaft',lod?14:8,t=>[x,5.92+(grand?1.35:.92)*sin(t*PI),(t-.5)*2*halfZ],.12)
  if(lod) {
    curve('penny',10,t=>[x,5.74+(grand?1.15:.76)*sin(t*PI),(t-.5)*2*(halfZ-.6)],.045)
    ring('penny',x,5.92+(grand?1.1:.72),0,.46,.055,0,PI/2)
    box(p.phase.lit?'gas':'mist',x,5.38+(grand?.95:.55),0,.38,.52,.38)
    box('shaft',x,5.72+(grand?.95:.55),0,.52,.14,.52)
  }
}

// 临峡哥特石栏与锻铁护栏：用于钟楼峭壁台、悬崖廊与九桥敞口观峡缘。
function canyonBalustrade(p,x0,x1,z,y=0) {
  const len=x1-x0
  if(len<1.5) return
  const cx=(x0+x1)/2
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
function tollLodge(p,x,y,z) {
  const {box,lod}=p,glass=p.phase.lit?'gas':'mist'
  box('pier',x,y+2.38,z,4.5,4.76,3.62)
  for(const h of [.21,2.42,4.78]) box('key',x,y+h,z,4.83,.24,3.92)
  for(const s of sides) {
    box('crown',x+s*1.16,y+5.58,z,2.93,.22,4.16,0,0,-s*.58)
    box('arch',x+s*2.09,y+2.38,z,.48,4.76,4.03)
    for(const h of [1.43,3.64]) {
      const face=z+s*1.85
      box(glass,x,y+h,face,3.22,1.27,.13)
      for(const u of [-.89,0,.89]) box('shaft',x+u,y+h,face+s*.09,.13,1.32,.11)
      if(lod) box(glass,x+s*2.34,y+h,z,.11,1.24,1.07)
    }
  }
  box('penny',x,y+6.41,z,.23,.24,4.32)
  box('shaft',x,y+1.12,z+2.01,1.03,2.24,.19)
  box('key',x,y+2.37,z+2.11,1.46,.21,.84,.22)
  box(glass,x,y+1.68,z+2.12,.58,.49,.06)
  box('arch',x+1.16,y+5.97,z-.95,.61,1.98,.65)
  box('key',x+1.16,y+6.97,z-.95,.78,.24,.82)
  // 封住两端山墙。
  for(const s of sides) repeat(4,i=>box('arch',x,y+4.98+i*.32,z+s*1.78,4.25-i,.34,.2))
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

function siblingBridge(p,y,z,w,withVaults=true,street=false) {
  const {box,lod,phase}=p,half=w/2+10,depth=6.4
  const pitch=(2*half-4)/5,glass=phase.lit?'gas':'mist'
  box('quay',0,y-.44,z,half*2,.88,depth)
  // 两端压入桥台，五个孔跨在中心对称。起拱线相对桥面 -8.5m。
  repeat(6,i=>{
    const x=(i-2.5)*pitch
    box('pier',x,(y-19)/2,z,3.4,y+19,depth+.24)
    box('arch',x,y-8.52,z,4.03,.85,depth+.81)
    box('arch',x,-16.26,z,4.22,2.3,depth+1.32)
    for(const s of sides) box('key',x,y-4.4,z+s*(depth/2+.22),1.06,7.41,.48)
    if(i===5||!withVaults) return
    if(street && y>0 && i===2) overpass(p,y,z,pitch-3,depth)
    else p.place(x+pitch/2,y,z,()=>vault(p,pitch-3,7.06,depth,'point','key'))
  })
  for(const s of sides) {
    const edge=z+s*(depth/2-.17)
    box('lintel',0,y-.44,edge,half*2,.42,.69)
    box('arch',0,y+.26,edge,half*2,.52,.41)
    box('penny',0,y+1.12,edge,half*2,.13,.19)
    for(let x=-48;x<=48;x+=12) {
      box('key',x,y+.63,edge,.65,1.26,.66)
      box('shaft',x,y+1.83,edge,.17,1.62,.17)
      box(glass,x,y+2.89,edge,.62,.9,.62)
      box('shaft',x,y+3.4,edge,.83,.18,.82)
      if(!lod) continue
      box('penny',x,y+3.63,edge,.16,.32,.16)
      for(const t of sides) box('shaft',x+t*3,y+.78,edge,.13,.65,.14)
    }
    for(const t of sides) box('key',t*(half-2),y+.57,edge,1.1,1.14,.66)
  }
  // 留空桥心，亭子靠向远侧栏杆，不压临街石拱。
  if(lod) for(const s of sides) for(const u of [16.8,40.8]) tollLodge(p,s*u,y,z-1.02)
  if(!phase.lit || !lod) return
  const seats=z>0?[-28,0,28]:[-20,20]
  for(const x of seats) {
    const face=z+depth/2
    box('shaft',x,y+.88,face+.93,.14,.16,2.1)
    box('shaft',x,y+.41,face+1.9,.15,1.06,.15)
    box('gas',x,y-.31,face+1.9,.48,.65,.51)
    p.light((z>0?'south':'north')+x,[x,y-.31,face+1.9],0xffb45d,6.6,22)
    if(y>waterY && y<=8) repeat(8,i=>{
      const glow=i===1||i===4
      box(glow?'gas':'mist',x+.47*sin(i*9+x),waterY+.036,face+1.34+i*.62,
        .76+.55*cos(i*7)+i*.1,.024,glow?.082:.24,0,.12*sin(i),0,0xffb45d)
    })
  }
}

// 以局部 +Z 为岩壁朝外面。玄武岩有前后错层，石灰岩带、排水窟与壁龛沿同一断面生长。
function crag(p,width,top,seed,niche) {
  const {box,lod}=p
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
    const lamp=p.phase.lit?'gas':'mist'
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
  // 水面标高指上表面，反光带与吊灯共用同一组投影位置。
  box('tide',0,waterY-.32,0,w+24,.64,2*(hd+31))
  if(lod) for(const s of sides) repeat(11,i=>{
    const x=(i-5)*9.9
    p.ball('mist',x,waterY+1.15+.37*cos(i),s*(hd+9+8*sin(i*2)),5.96,.35,2.08)
  })
  siblingBridge(p,street?-7:-6.5,hd+(street?11.5:10.5),w,true,street)
  siblingBridge(p,street?7.5:-5,-(hd+(street?11.5:12)),w,true,street)
}

// 停泊在黑水河岸的摆渡暗船与灯杆。
function riverSkiff(p,x,y,z,yaw=0) {
  p.place(x,y,z,()=>{
    p.box('ink',0,.45,0,7.8,1.05,2.5)
    p.box('calf',0,.96,0,7.2,.18,2.2)
    p.box('ink',4.1,.62,0,1.4,.95,1.4,0,PI/4)
    p.box('ink',-4.1,.62,0,1.4,.95,1.4,0,PI/4)
    p.box('shaft',2.8,1.7,0,.1,1.6,.1)
    p.box(p.phase.lit?'gas':'mist',2.8,2.55,0,.32,.42,.32)
  },yaw)
}

function cliff(p,mode,w,d) {
  const {box,cyl,place,lod}=p
  const hw=w/2,hd=d/2
  const waterside=['maw','dock'].includes(mode)
  const gallery=['arcade','cellar','foyer'].includes(mode)

  if(waterside) {
    // 河岸低街与第十拱：石砌护岸直接贴近可走区段南缘，黑水河面、阶梯码头与暗船就在视野里。
    box('quay',0,-.77,-4,w,1.54,d-8)
    box('pier',0,-6.5,-4,w-.4,10.8,d-8.4)
    box('tide',0,-1.85,hd+10,w+44,.9,34)
    box('key',0,-.12,hd-8,w,.42,1.1)
    // 河岸下水石阶（避开中央 8 米通道）
    for(const sx of [-24,24]) {
      for(let i=0;i<6;i++) box('arch',sx,-.22-i*.28,hd-7.4+i*.68,5.4,.34,.72)
    }
    for(let x=-hw+5;x<=hw-5;x+=8.5) {
      if(Math.abs(x)<5.5) continue
      cyl('ink',x,-1.2,hd-5.4,.28,.34,3.4,8)
      if(lod) prop(p,'bollard',x,0,hd-8.6,.82)
    }
    riverSkiff(p,-22,-1.6,hd+1.8,.12)
    riverSkiff(p,24,-1.6,hd+3.4,-.18)
    if(lod) repeat(7,i=>p.ball('mist',(i-3)*13,-1.32,hd+5+sin(i*3)*3,3.8,.18,1.9))
    // 上方高悬的老九桥与第八桥剪影（自河岸抬头俯仰可见重桥压顶）
    siblingBridge(p,12,-hd-22,w)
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
      for(const s of sides) repeat(10,i=>{
        const x=(i-4.5)*w/10,z=s*(hd+17)
        if(Math.abs(x)<7) return
        const h=24+5*sin(3*i)
        cyl('pier',x,h/2-15,z,4.6,6.1,h,7)
      })
    }
  }
  if(gallery) {
    for(const s of sides) for(const x of [-36,-22,-8,8,22,36]) {
      const z=s*(hd+(mode==='arcade'?(s>0?7.6:9.1):10.5))
      place(x,11.5,z,()=>vault(p,14,6.4,4.6,'point','arch'))
      const base=mode==='arcade'?(s>0?-6.5:-5):-3.5
      for(const t of sides) box('pier',x+t*6.46,(11.5+base)/2,z,1.33,11.5-base,mode==='arcade'?1.4:3.2)
      if(mode==='foyer') box('claret',x,6,z,4,9,.14)
    }
  }
  if(mode==='rail') {
    for(const x of [-1.25,1.25]) {
      box('shaft',x,.028,0,.095,.056,d)
      repeat(16,i=>box('ink',0,.01,(i-7.5)*d/16,3.1,.02,.28))
    }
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
    }else if(mode==='linen'){
      for(const t of sides) rod('key',[t*1.17,0,0],[t*1.17,2.74,0],.071)
      prop(p,'curtain',0,.12,0)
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
    }else prop(p,mode==='arcade'?'coffin':mode==='tower'?'valve':'timetable')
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
        box('shaft',s*8.51,y+1.1,z,12.34,.1,.12)
        repeat(12,i=>box('shaft',s*(2.76+i),y+.53,z,.071,1.14,.071))
        p.curve('arch',16,t=>[s*(8.51+6.16*cos(t*PI)),y-6.1+5.41*sin(t*PI),z],.37)
      }
      if(y===active) prop(p,'soulLamp',s*13.21,y,-3.61)
    }
    if(y===active) box('ink',0,y-.23,0,4.66,.46,7.61)
  }
}

// 依街区气质与桥层铺设非同构地面纹样：放射钟盘、桥面石肋、绒毯廊道、铁轨或棋盘广场。
function paving(p,mode,onBridge,w,d) {
  const {box,ring,lod}=p
  if(mode==='tower') {
    // 钟楼尖区：大型八角辐射铜钟广场（取代平行双道）
    box('arch',0,.01,0,22,.02,22,0,PI/4)
    box('quay',0,.016,0,18.4,.02,18.4,0,PI/4)
    for(const r of [3.6,6.4,9.8]) ring(r>7?'key':'penny',0,.032,0,r,.075,PI/2)
    repeat(12,(i,a)=>{
      box(i%3===0?'penny':'shaft',6.6*sin(a),.028,6.6*cos(a),i%3===0?.24:.11,.026,6.2,0,a)
    })
    // 东西连桥道辅铺
    box('key',-28,.012,0,36,.024,5.4)
    box('key',28,.012,0,36,.024,5.4)
    // 钟楼广场四隅哥特守卫灯塔
    for(const sx of sides) for(const sz of sides) {
      box('pier',sx*10.5,.62,sz*5.8,1.4,1.24,1.4)
      box('key',sx*10.5,1.28,sz*5.8,1.6,.14,1.6)
      if(lod) prop(p,'soulLamp',sx*10.5,1.35,sz*5.8,.88)
    }
    return
  }

  if(onBridge) {
    // 九桥桥面：横向拱券石肋 + 差异化中脊带 + 桥腹中央观峡凹台，彻底告别呆板双直条。
    const centerMat=mode==='drive'?'claret':mode==='linen'?'bone':mode==='oath'?'coal':
      mode==='medical'?'lintel':mode==='books'?'calf':'arch'
    box(centerMat,0,.012,0,w-2,.024,4.2)
    // 每 12 米一道横向承重石肋与铸铁泄水篦
    for(let x=-42;x<=42;x+=12) {
      box('key',x,.02,0,.64,.032,12.4)
      if(lod) for(const s of sides) box('shaft',x,.028,s*4.9,.76,.03,.44)
    }
    // 中央桥心（x=0）石砌十字观景台与星纹嵌铜
    box('key',0,.022,0,8.2,.03,14.8)
    ring('penny',0,.036,0,2.85,.065,PI/2)
    ring('shaft',0,.034,0,3.45,.045,PI/2)
    repeat(8,(i,a)=>box('penny',2.1*sin(a),.035,2.1*cos(a),.24,.03,.88,0,a))
    // 桥缘观峡铁栏与桥肩外挑灯座（在门牌间空隙 x=±24 与桥端 x=±45，让街景直接读出桥体！）
    for(const s of sides) {
      for(const gx of [-45,-24,24,45]) {
        box('key',gx,.06,s*(d/2-1.2),5.4,.12,2.4)
        canyonBalustrade(p,gx-2.6,gx+2.6,s*(d/2-.35))
        if(lod) prop(p,'soulLamp',gx,.12,s*(d/2-1.1),.96)
      }
      // 中央十字路口两侧桥缘低栏（避开 x ∈ [-3.6, +3.6] 南北步梯口）
      for(const tx of sides) canyonBalustrade(p,tx*4.2,tx*6.4,s*(d/2-.35))
    }
    // 桥面跨街维多利亚锻铁灯拱（x = ±24 居中照亮书摊与桥道，净高 > 6m）
    gasArch(p,-24,5.9,mode==='court'||mode==='books')
    gasArch(p,24,5.9,mode==='court'||mode==='books')
    return
  }

  // 非桥面区段（foyer / cellar / dock / maw / arcade / rail）：按地貌差异铺砌
  const runner=mode==='foyer'?'claret':mode==='dock'||mode==='maw'?'arch':'key'
  box(runner,0,.012,0,w-6,.024,5.2)
  for(let x=-36;x<=36;x+=12) box('pier',x,.02,0,.48,.028,8.6)
  if(lod) {
    ring('shaft',0,.028,0,2.7,.048,PI/2)
    ring('penny',0,.032,0,2.25,.032,PI/2)
    repeat(8,(i,a)=>box('key',1.85*sin(a),.03,1.85*cos(a),.32,.03,.74,0,a))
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

  // 沿街煤气灯与特色行业陈设（全部避开 x=±14、±34 门斗与中央十字通道）
  for(const s of sides) {
    for(const x of [-42,-24,-6,6,24,42]) {
      const z=s*5.35
      if((p.lod || Math.abs(x)===6) && !(onBridge && Math.abs(x)===24)) prop(p,'soulLamp',x,0,z,.9)
      if(p.phase.lit && p.lod && Math.abs(x)===6) {
        p.light('cross'+s+x,[x,3.15,z],0xffb45d,5.4*p.phase.lampBoost,9,.04,1.5)
      }
    }
    if(!p.lod) continue
    for(const x of [-24,24]) {
      const name=x*s>0?left:right,y=supported.has(name)?.91:0,z=s*6.2
      if(y) p.box('ink',x,.455,z,1.68,.91,.99)
      prop(p,name,x,y,z,.95,s<0?0:PI)
      k.contact(x,0,z,2.1,1.6)
    }
    ornament(p,mode,s*42,s*6.1,s)
    if(p.fine) repeat(14,i=>{
      const x=sin(9*i+2)*w*.44,z=s*(1.4+.9*sin(i))
      p.ball('mist',x,.019,z,.35+.28*sin(i+3),.006,.084+.048*cos(i))
    })
  }
}
