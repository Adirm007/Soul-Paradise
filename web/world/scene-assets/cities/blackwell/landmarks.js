import { paint, repeat, sides, slug, tau } from './materials.js'
import { prop } from './props.js'
const {PI,cos,sin,hypot,atan2,abs}=Math
// 九跨的分孔宽度、矢高、拱曲线与石材。河面统一低于老九桥 24 米。
const spans=[
  [[96],36,'point','key'],
  [[23,50,23],21,'basket','lintel'],
  [[48,48],19,'round','bone'],
  [[16,64,16],31,'point','coal'],
  [[24,24,24,24],10,'round','arch'],
  [[30,36,30],16,'point','pier'],
  [[42,54],18,'shallow','key'],
  [[16,32,32,16],11,'basket','lintel'],
  [[18,23,32,23],9,'ruin','arch']
]
// 以切线铺楔形券面，拱上逐块补实到路床，拱下保持空腔。穿水的墩脚单独收分。
export function vault(p,w,rise,d,shape,trim) {
  const {box,lod}=p
  const n=lod?(w>40?32:20):10
  function point(t) {
    const x=2*t-1
    const f=shape==='point'?1-abs(x)**1.47:shape==='shallow'?1-x*x:
      shape==='basket'?(1-x**4)**.49:Math.sqrt(Math.max(0,1-x*x))
    return [x*w/2,-1.44-rise*(1-f)]
  }
  repeat(n,i=>{
    const [a,b]=point(i/n),[u,v]=point((i+1)/n)
    const x=(a+u)/2,y=(b+v)/2,angle=atan2(v-b,u-a),len=hypot(u-a,v-b)
    box('pier',x,(y-.61)/2,0,u-a+.015,-y-.61,d)
    box('arch',x,y,0,len+.099,1.11,d+.09,0,0,angle)
    if(lod)for(const s of sides) {
      const worn=shape==='ruin'&&i%4===0
      box(worn?'pier':trim,x,y,s*(d*.5+.14),len-.016,worn?.88:1.28,.44,0,0,angle)
      if(p.fine)box('key',x-sin(angle)*.66,y+cos(angle)*.66,s*(d*.5+.29),len+.026,.15,.24,0,0,angle)
    }
  })
  for(const s of sides)box(trim,0,-1.41,s*(d*.5+.33),1.09,1.94,.59)
}
function pier(p,x,depth,w,mat) {
  const {box,cyl,place}=p
  box('pier',x,-depth*.5,0,w,depth,42)
  for(const s of sides) {
    box('arch',x,-depth+.34,s*18,w+1.46,3.12,7)
    box(mat,x,-3,s*21,w+.57,2.4,1.6)
    place(x,-depth*.5,s*21,()=>cyl('pier',0,0,0,w*.54,w*.82,depth,6),0,[1,1,1.53])
    if(p.lod)for(let y=5;y<depth;y+=8)box(mat,x,-y,s*21,w+.88,.45,w*1.93)
  }
}
function bridge(p,index) {
  const [widths,rise,shape,trim]=spans[index-1]
  const depth=26+(9-index)*12,{box,rod,place,ring,lod}=p
  box('quay',0,-.42,0,96,.84,42)
  let edge=-48
  for (const w of widths) {
    const height=rise*(w/Math.max(...widths))**.78
    place(edge+w/2,0,0,()=>vault(p,w,height,42,shape,trim))
    pier(p,edge,depth,edge===-48?5:2.75,trim)
    edge+=w
  }
  pier(p,48,depth,5,trim)
  // 桥体、桥下水道和岩岸。各跨在 LOD0 下仍保留真实孔数、跨度与矢高。
  box('tide',0,1.68-depth,0,98,.53,108)
  for(const s of sides) {
    box('pier',s*55,-depth*.52,0,14,depth,73)
    repeat(10,i=>{
      const r=3.72+.86*cos(index+i*7)
      p.cyl('arch',s*(50+r),-depth/2-.82*i,i*10-45,r,r+2,depth,7)
    })
    box(trim,0,-.48,s*20.94,96,.42,.82)
    for (const sign of sides){
      // 南北道路穿过中心 8 米开口，桥头沿 X 进入。
      box('shaft',sign*26,1.17,s*20.61,44,.116,.13)
      box(trim,sign*26,.18,s*20.61,44,.36,.51)
      repeat(12,i=>box('pier',sign*(4+4*i),.78,s*20.61,.44,1.53,.58))
      if(lod)repeat(44,i=>{
        const x=sign*(4.5+i)
        box('shaft',x,.69,s*20.61,.079,.86,.071)
        if(p.fine && i%2===0)ring('shaft',x,.73,s*20.61,.34,.037)
      })
    }
    if(!lod)continue
    for(const x of [-44,-24,24,44])prop(p,'soulLamp',x,.19,s*20.26,1.12)
    const z=s*21.47
    if(index===1){
      // 法官桥的冠饰与两列金属垂链。
      p.curve('penny',32,t=>[(t-.5)*84,-2-4.1*sin(PI*t),z],.11)
      repeat(9,i=>prop(p,'scales',i*8-32,-5.7,z,1.23,s>0?0:PI))
    }else if(index===2) {
      repeat(6,i=>{const x=-40+16*i;ring('penny',x,-2.81,z,1.43,.16)
        rod('gilt',[x,-4,z],[x,-1.51,z],.18)})
    }else if(index===3){
      repeat(6,i=>prop(p,'curtain',-40+i*16,-4.16,z,1.44))
    }else if(index===4) {
      for(const x of [-32,32]){box('coal',x,-10,z,2.6,20,1.33);ring('gilt',x,-3,z+.87*s,1.06,.1)}
    }else if(index===5){
      repeat(4,i=>{const x=i*24-36;box('calf',x,-.57,z,10,.64,2.14)
        for(const q of sides)rod('shaft',[x+q*3.84,-.51,z],[x+q*5,-3,z-s],.18)})
    }else if(index===6){
      repeat(9,i=>p.cyl('bone',i*10-40,-2.57,z,.17,.09,3.43,8))
    }else if(index===7){
      p.curve('shaft',30,t=>[90*t-45,-.8-1.38*abs(sin(t*PI*6)),z],.08)
      repeat(6,i=>prop(p,'soulLamp',i*15-37.5,-5.06,z,.79))
    }else if(index===8){
      repeat(10,i=>box(i%2?'claret':'plush',i*9-40.5,-1.95,z,7.91,.21,2.32,s*.32))
    }else {
      repeat(10,i=>p.ball('arch',i*9-41,-1.34-.35*sin(i),z,1.22,.77,.79))
      for(const x of [-30,34])p.curve('shaft',9,t=>[x+sin(4*t),-18*t,z],.12)
    }
  }
}
function bridges(p) {
  if(p.ctx.span) return bridge(p,Number(p.ctx.span))
  spans.forEach((_,i)=>p.place(0,(8-i)*12,(i-4)*108,()=>bridge(p,i+1)))
}
function spire(p,x,y,z,r,h) {
  p.cyl('crown',x,y+h/2,z,.064,r,h,8)
  repeat(8,(i,a)=>p.rod('shaft',[x+sin(a)*r,y,z+cos(a)*r],[x,y+h,z],.062))
  p.ball('penny',x,y+h,z,.19,.29,.19)
  p.rod('penny',[x,y+h,z],[x,y+h+1.36,z],.057)
}
function clock(p) {
  const {box,place,rod,ring,cyl}=p
  box('pier',0,17,-8,12,34,12)
  box('arch',0,4,-8,15,8,15)
  box('ink',0,2.68,-.28,4.15,5.37,.46)
  repeat(4,(i,a)=>place(0,0,-8,()=>{
    for(const x of [-5.69,5.69]){
      box('key',x,17,5.91,.89,34,.91)
      if(p.lod)repeat(6,j=>box('shaft',x,8.5+3.84*j,5.98,1.1,.28,1.23))
    }
    repeat(3,j=>{
      const x=j*2.74-2.74
      box('coal',x,15,6.18,1.66,12,.26)
      box('mist',x,15,6.34,1.17,11,.14)
      box('penny',x,15,6.46,.08,11.17,.13)
    })
    const y=27.42,z=6.33,r=4.61
    rod(p.phase.lit?'gas':'bone',[0,y,6],[0,y,z],r)
    ring('penny',0,y,z,r,.23)
    ring('shaft',0,y,z+.024,r-.88,.077)
    repeat(p.fine?60:12,(j,b)=>{
      const heavy=!p.fine||j%5===0
      box('shaft',4.12*sin(b),y+4.12*cos(b),z+.059,heavy?.187:.075,heavy?.7:.24,.14,0,0,-b)
    })
    const t=(p.ctx.localMinuteOfDay??p.ctx.localMinute??(p.ctx.localHour??12)*60)*tau/60
    for(const [angle,len,width] of [[t,3.73,.106],[t/12,2.5,.18]])rod('coal',[-.63*sin(angle),y-.63*cos(angle),z+.21],[len*sin(angle),y+len*cos(angle),z+.21],width)
    p.ball('penny',0,y,z+.32,.36,.36,.24)
  },a))
  for(const y of [8,21.6,33.4,41])box('key',0,y,-8,y===8?16:13.9,.84,y===8?16:13.9)
  for(const s of sides)for(const t of sides){
    box('arch',s*5.36,37,-8+t*5.36,1.19,8,1.19)
    spire(p,s*5.36,41,-8+t*5.36,1.78,7)
  }
  cyl('penny',0,38,-8,1.26,2.59,4.45,16)
  cyl('penny',0,35.61,-8,2.59,3.29,.55,16)
  rod('shaft',[0,40.91,-8],[0,34.78,-8],.25)
  p.ball('shaft',0,34.92,-8,.51,.66,.51)
  spire(p,0,41,-8,7.32,21.6)
  p.light('dial',[0,27.5,.26],0xffc369,p.phase.lampBoost*11,14)
}

function tenth(p){
  // 废旧承重桥下的第二层活拱。底脚低于水面，呼吸只改变肋弧，不推移通行面。
  p.place(0,13,-9,()=>vault(p,16,8,12,'ruin','arch'))
  p.box('pier',0,13,-9,18,1.42,12)
  for (const s of sides) {
    p.box('arch',s*8.2,3,-9,2.14,10.6,13)
    p.cyl('pier',s*8.2,.1,-3,1.61,2.14,4,8)
  }
  const breath=t=>Math.sin(t*tau/184)
  p.motion('ribs',[0,-1.44,-8.25],q=>{
    const point=(t,r,z)=>[r*cos(t*PI),r*.88*sin(t*PI),z]
    repeat(q.lod?13:5,i=>{
      const z=4.73-i*(q.lod?.79:2.37)
      q.curve('bile',16,t=>point(t,6.37,z),.69)
      if(q.lod)q.curve(i%3?'bone':'claret',16,t=>point(t,5.92,z+.41),.254)
    })
    repeat(17,(i)=>{
      const t=(i+1)/18
      q.ball('bone',...point(t,6.52,5.02),.63,.68,.49)
      q.rod('bone',point(t,6.29,5.05),point(t,5.31+.38*cos(i),5.31),.19)
      if(q.lod)q.curve('claret',12,u=>point(t+.014*sin(14*u),5.69,5-9.22*u),.073)
    })
  },t=>({scale:[1,1+.083*breath(t),1]}))
  p.motion('backwash',[0,-.26,-8.8],q=>{
    q.box('tide',0,0,0,19,.31,17)
    repeat(14,i=>q.ball('mist',6*sin(i),.165,i*1.12-7.5,2.3,.036,.14))
  },t=>({y:.075*breath(t),scale:[1,1,1+.021*breath(t)]}))
  for(const s of sides)prop(p,'bollard',s*4.5,0,-1.25,1.32)
}
function tower(p) {
  const {box,cyl,rod,ring}=p
  box('coal',0,11,-9,12.4,22,15)
  for (const s of sides){
    box('pier',s*7.4,7,-9,3.72,14,13)
    spire(p,s*7.4,14,-9,2.47,7)
    for(const x of [2.47,5.84,8.53]) {
      box('arch',s*x,6.29,-2.62,.69,12.59,4.94)
      cyl('penny',s*x,5.98,-.33,.16,.21,11.91,8)
      box('penny',s*x,12.14,-.34,.86,.42,.63)
    }
    box('ink',s*.97,2.73,-1.24,1.89,5.44,.52)
    repeat(4,i=>box('mist',s*3.72,14.33+2*i,-1.38,1.27,1.64,.27))
  }
  for(const y of [5.66,12.49,22.06])box('pier',0,y,-8.88,y<14?18.32:13.12,.54,17.54)
  prop(p,'scales',0,5.96,-.69,2.47)
  ring('penny',0,16.92,-1.34,2.8,.136)
  rod('bone',[0,19,-1.12],[0,15,-1.12],.36)
  cyl('shaft',0,23.83,-9,3.81,5.84,3.46,8)
  spire(p,0,25.57,-9,4.55,12)
}
function college(p) {
  const {box,cyl,place,rod}=p
  cyl('pier',0,8,-9,8.36,8.65,16,16)
  cyl('key',0,16.17,-9,8.7,8.7,.48,16)
  repeat(16,(i,a)=>place(0,0,-9,()=>{
    box('arch',0,8,8.29,.56,16,.57)
    for(const y of [4.37,11.76]) {
      box('shaft',1.47,y,8.28,1.74,5.69,.32,0,.18)
      box('remedy',1.47,y,8.45,1.44,5.33,.12,0,.18)
      box('shaft',1.47,y,8.56,.09,5.36,.11)
    }
    p.curve('shaft',11,t=>[0,16.43+6.82*sin(t*PI/2),8.26*cos(t*PI/2)],.118)
  },a))
  p.k.vault('glass',0,16.41,-9,8.19,6.8)
  cyl('shaft',0,23.43,-9,1.7,1.7,.63)
  cyl('crown',0,24.93,-9,.21,2.11,2.64)
  for(const s of sides){
    box('calf',s*1.16,2.22,-.18,2.28,4.44,.32)
    rod('bone',[s*2.76,0,-.39],[s*2.76,5,-.39],.32)
    spire(p,s*2.76,5,-.39,.56,1.82)
  }
  box('key',0,4.82,-.43,6.39,.51,.91)
  prop(p,'skeleton',0,5.11,-.42,1.68)
  p.light('lantern',[0,19,-9],0xb7e8dc,12,16)
}
const works={clocktower:clock,nine_bridges:bridges,tenth_arch_maw:tenth,blackstone_tower:tower,anatomy_college:college}
export function build(k,ctx){
  const id=slug(ctx),p=paint(k,ctx),match=/^nine_bridges\.span([1-9])$/.exec(id)
  if(match)bridge(p,Number(match[1]))
  else works[id](p)
}
