import { bridgePalette, dimensions, paint, repeat, sides, slug, tau } from './materials.js'
import { corbels, ticketBooth, prop } from './props.js'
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
  // 贴着主券两侧的是窄三拱巡廊。峡谷水位与岸脚统一由街区装配。
  for(const s of sides) {
    box('pier',s*55,-depth*.52,0,14,depth,73)
    repeat(10,i=>{
      const r=3.72+.86*cos(index+i*7)
      p.cyl('arch',s*(50+r),-depth/2-.82*i,i*10-45,r,r+2,depth,7)
    })
    box(trim,0,-.48,s*20.94,96,.42,.82)
    for (const sign of sides){
      // 南北道路穿过中心 8 米开口，桥头沿 X 进入。
      if(p.k.hasModel('arch.archBridge.blackwell')) {
        repeat(4,i=>{
          const x=sign*(9.5+11*i)
          p.k.add('archBridge',{x,z:s*22.06,scale:[1.375,1.15,.93]})
          for(const u of [-5.15,-1.71,1.71,5.15]){
            rod('arch',[x+u,-2.27,s*22.35],[x+u,-3.92,s*20.62],.34)
          }
        })
        continue
      }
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
    for(const x of [-44,-24,24,44])prop(p,'gasLamp',x,0,s*20.18,1.12)
    const z=s*(p.k.hasModel('arch.archBridge.blackwell')?23.35:21.47)
    if(index===1){
      // 法官桥的冠饰与两列金属垂链。
      p.curve('penny',32,t=>[(t-.5)*84,-2-4.1*sin(PI*t),z],.11)
      repeat(9,i=>prop(p,'scales',i*8-32,-5.7,z,1.23,s>0?0:PI))
    }else if(index===2) {
      repeat(6,i=>{const x=-40+16*i;ring('penny',x,-2.81,z,1.43,.16)
        rod('gilt',[x,-4,z],[x,-1.51,z],.18)})
    }else if(index===3){
      repeat(8,i=>{
        const x=(i<4?-1:1)*(9.5+i%4*11)
        box('pier',x,-1.06,z,1.47,1.98,.27)
        p.k.add('roseWindow',{x,y:-1.21,z:z+s*.22,yaw:s>0?0:PI,scale:.76,lights:false})
        p.model('nature.ivy.wall',{x:x+1.61,y:-2.47,z,yaw:s>0?0:PI},
          ()=>box('moss',0,1,0,.44,2,.08))
      })
    }else if(index===4) {
      for(const x of [-32,32]){box('coal',x,-10,z,2.6,20,1.33);ring('gilt',x,-3,z+.87*s,1.06,.1)}
    }else if(index===5){
      repeat(4,i=>{const x=i*24-36;box('calf',x,-.57,z,10,.64,2.14)
        for(const q of sides)rod('shaft',[x+q*3.84,-.51,z],[x+q*5,-3,z-s],.18)})
    }else if(index===6){
      repeat(9,i=>p.cyl('bone',i*10-40,-2.57,z,.17,.09,3.43,8))
    }else if(index===7){
      repeat(6,i=>p.model('street.stringLights',{x:i*15-37.5,y:-.41,z,w:15,h:1.39,lights:false,
        remap:p.phase.lit?{}:{light:'parchment'}},()=>p.curve('shaft',12,t=>[15*t-7.5,-1.23*sin(t*PI),0],.06)))

    }else if(index===8){
      repeat(10,i=>box(i%2?'claret':'plush',i*9-40.5,-1.95,z,7.91,.21,2.32,s*.32))
    }else {
      repeat(10,i=>p.model('nature.rock.m',{x:i*9-41,y:-1.88-.35*sin(i),z,scale:1.69},
        ()=>box('arch',0,.46,0,1.24,.93,.75)))
      for(const x of [-30,34])p.curve('shaft',9,t=>[x+sin(4*t),-18*t,z],.12)
    }
  }
}
function bridges(p) {
  if(p.ctx.span) return bridge(p,Number(p.ctx.span))
  spans.forEach((_,i)=>p.place(0,(8-i)*12,(i-4)*108,()=>bridge(p,i+1)))
}
function spire(p,x,y,z,r,h) {
  p.k.add('spire',{x,y,z,scale:[r,h/6,r],tier:2,remap:{tile:'slate'}})
  p.rod('penny',[x,y+h,z],[x,y+h+1.36,z],.057)
}
function clock(p) {
  const {box,place,rod,ring,cyl}=p
  box('pier',0,17,-8,12,34,12)
  box('arch',0,4,-8,15,8,15)
  p.k.add('doorFrame',{y:0,z:-.18,w:4.48,h:5.54,d:.62,tier:3})
  p.k.add('balcony',{y:5.62,z:.32,w:6.7,d:1.95})
  for(const s of sides){
    p.k.add('glassWindow',{x:s*4.74,y:1.12,z:-.29,w:2.24,h:3.72,lights:false,remap:{light:p.phase.lit?'paper':'darkWood'}})
    p.k.add('column',{x:s*6.43,z:-.16,h:7.64,r:.43})
  }
  repeat(4,(i,a)=>place(0,0,-8,()=>{
    for(const x of [-5.69,5.69]){
      box('key',x,17,5.91,.89,34,.91)
      if(p.lod)repeat(6,j=>box('shaft',x,8.5+3.84*j,5.98,1.1,.28,1.23))
    }
    repeat(3,j=>{
      const x=j*2.74-2.74
      box('coal',x,15,6.18,1.66,12,.26)
      for(const h of [9.26,15.09])p.k.add('stainedWindow',{x,y:h,z:6.42,w:1.63,h:5.53,d:.37,lights:false})
    })
    const y=27.42,z=6.33,r=4.61
    if(p.k.hasModel('arch.clockFace.t2')&&typeof p.ctx.motion==='function'){
      // 四面表独立批次，指针只随游戏时钟更新。烘焙初始角分别为 0.804π、0.254π。
      const t=(p.ctx.localMinuteOfDay??p.ctx.localMinute??(p.ctx.localHour??12)*60)*tau/60
      p.ctx.motion({id:p.ctx.id+'.face'+i,pivot:[z*sin(a),y,-8+z*cos(a)],
        draw:k=>k.add('clockFace',{w:2*r,h:2*r,d:.58,remap:p.phase.lit?{marble:'paper'}:{}}),
        update(group){
          if(group.userData.setTime)return
          group.rotation.y=a
          for(const [key,angle] of [['iron',t/12+.804*PI],['copper',t+.254*PI]]){
            const hand=group.getObjectByName('city/'+key)
            if(hand)hand.rotation.z+=PI/2-angle
          }
          group.userData.setTime=true
        }})
      return
    }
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
  p.k.add('giantBell',{y:34.28,z:-8,scale:1.5})
  spire(p,0,41,-8,7.32,21.6)
  for(const s of sides)prop(p,'gasLamp',s*3.14,0,-.22,1.06)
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
  p.k.add('archBridge',{y:13.79,z:-9,scale:[2.39,1.23,1.72]})
  for(const s of sides) {
    p.model('nature.vine.hang',{x:s*6.83,y:5.21,z:-2.45,scale:1.63},()=>p.rod('moss',[0,0,0],[0,2.4,0],.09))
  }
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
    p.k.add('stainedWindow',{x:s*3.72,y:13.56,z:-1.21,w:2.08,h:7.47,lights:false})
    prop(p,'gasLamp',s*3.22,0,-.51,1.09)
    p.k.add('glassWindow',{x:s*4.09,y:.86,z:-1.28,w:1.84,h:3.6,lights:false,
      remap:{light:p.phase.lit?'paper':'darkWood'}})
  }
  p.k.add('doorFrame',{z:-1.21,w:4.22,h:5.38,d:.57,tier:3})
  p.k.add('balcony',{y:5.79,z:.36,w:6.91,d:1.76})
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
      if(i===0&&y<5||i===15&&y<5)continue
      p.k.add('glassWindow',{x:1.58,y:y-2.74,z:8.59,yaw:PI/16,w:2.04,h:5.33,d:.43,
        remap:{light:p.phase.lit&&i%3?'paper':'darkWood'},lights:false})
    }
    p.curve('shaft',11,t=>[0,16.43+6.82*sin(t*PI/2),8.26*cos(t*PI/2)],.118)
  },a))
  p.k.add('dome',{y:16.41,z:-9,w:16.4,h:6.8,d:16.4})
  p.k.add('doorFrame',{z:-.17,w:4.88,h:4.71,d:.56,tier:3})
  cyl('shaft',0,23.43,-9,1.7,1.7,.63)
  cyl('crown',0,24.93,-9,.21,2.11,2.64)
  for(const s of sides){
    prop(p,'gasLamp',s*3.53,0,-.18,1.14)
    rod('bone',[s*2.76,0,-.39],[s*2.76,5,-.39],.32)
    spire(p,s*2.76,5,-.39,.56,1.82)
  }
  box('key',0,4.82,-.43,6.39,.51,.91)
  prop(p,'skeleton',0,5.11,-.42,1.68)
  p.k.add('roseWindow',{y:8.27,z:-.11,w:2.71,h:2.71,lights:false})
}
const works={clocktower:clock,nine_bridges:bridges,tenth_arch_maw:tenth,blackstone_tower:tower,anatomy_college:college}
export function build(k,ctx){
  const id=slug(ctx),p=paint(k,ctx),match=/^nine_bridges\.span([1-9])$/.exec(id)
  if(ctx.districtLayout&&match)return spanV4(p,Number(match[1]))
  if(ctx.lot)return monument(p,id)
  if(match)bridge(p,Number(match[1]))
  else works[id](p)
}
// 子挂点就是各跨自己的桥心与桥轴。长度、路宽、标高来自可走面，桥板顶比石铺装低 18mm。
// 有屋顶的结构单独参与剖切，不能把峡壁和整条街跟着桥顶淡出。
const spansV4=[
  ['covered',.69,26,6.5],['threeArch',2.84,24,7.2],['steelCurtain',.92,38,6.6],
  ['towerGate',.638,28,6],['rowhouseDeck',.672,28,6.4],['doubleDeck',.414,34,5.2],
  ['suspension',.787,24,4],['marketTimber',.836,30,9.2],['fiveArchOld',2.94,30,6]
]

// 子挂点坐标系由街区装配器提供。桥面与杆件各自按本跨原点挂接。
function bridgePiece(p,name,kind,draw){
  if(!p.ctx.motion)return draw(p)
  p.ctx.motion({id:p.ctx.id+'.'+name,pivot:[0,0,0],
    draw:k=>draw(paint(k,p.ctx)),update(group){group.userData.cutKind=kind}})
}
function glassVault(p){
  for(const x of [-9,-6,-3,0,3,6,9]){
    for(const z of [-2.05,1.9]){
      p.box('shaft',x,4.02,z,.097,2.22,.11)
      p.box('penny',x,4.96,z,.16,.19,.18)
    }
    p.curve('shaft',10,t=>[x,5.1+1.17*sin(t*PI),1.9-3.95*t],.063)
    p.box('pane',x,5.67,1,2.99,.09,2.24,.46)
    p.box('pane',x,5.67,-1.05,2.99,.09,2.25,-.46)
  }
  p.box('penny',0,6.17,-.04,21.09,.14,.23)
  for(const s of sides)p.box('shaft',0,5.16,s*2.02-.07,21.15,.14,.17)
}
function steelAndStone(p,i){
  const [model,deck,length,width]=spansV4[i-1], half=length/2
  const remap=bridgePalette(p)
  const section=(x,len,d=width,scaleY=1)=>{
    const id='arch.bridgeSpan.'+model+(len<16?'.l12':'.l24')
    if(p.k.hasModel(id)){
      p.k.addModel(id,{x,y:-deck*scaleY-.018,w:len,h:scaleY*4,d,remap,lights:false})
      return
    }
    // 资料包加载期间仍有边梁和券面，保留 terrainSkin 的可走铺装。
    for(const side of sides){
      const z=side*(d/2-.07)
      p.box('shale',x+len/2,-.42,z,len,.5,.22)
      const bays=Math.max(2,Math.ceil(len/3.6))
      for(let j=0;j<=bays;j++){
        const u=x+len*j/bays
        if(i===1||i===4||i===6)p.box('shaft',u,1.5,z,.19,3,.2)
        if(i===7&&j<bays)p.rod('shaft',[u,1+2*cos(PI*j/bays)**2,z],
          [u+len/bays,1+2*cos(PI*(j+1)/bays)**2,z],.063)
      }
      if(i===1)p.box('tileRoof',x+len/2,3.3,z/2,len,.2,d*.54,side*.25)
    }
  }
  switch(i){
    case 3:
      // 西段南面通往四桥的斜梯与北面两道护士梯分别留口。缺跨的北面补上铁栅。
      section(-19,4.45);section(-10.45,5.1);section(6.5,12.5)
      for(const y of [.18,1.03])p.box('shaft',-12.5,y,-3.17,4.14,.11,.12)
      for(let j=1;j<=7;j++)p.box('shaft',-14.55+.5125*j,.58,-3.17,.088,.91,.11)
      break
    case 4:
      section(-half,length)
      break
    case 5:
      // 档案连廊上方挑梁，内缘留出 3.6 米，骑楼模型只用于对岸支巷。
      for(const s of sides) {
        for(const u of [-12,-8,-4,4,8,12]) {
          p.rod('shaft',[u,-.23,s*6.4],[u,-3.7,s*2.7],.141)
          p.box('walnut',u,-.34,s*4.3,.32,.36,4.65)
        }
        p.box('shale',0,-.56,s*3.02,length,.71,.48)
        p.box('penny',0,-.29,s*3.28,length,.09,.12)
        for(const x of [-2.1,2.1])p.box('shaft',x,1.14,s*1.77,.148,2.28,.14)
      }
      for(const s of sides)p.box('penny',s*2.16,2.3,0,.09,.09,3.68)
      break
    case 6:
      // 0.414 与 3.012 是同一模型的两条步行基准。
      section(-10.6,21.2,5.2,3/(3.012-.414))
      for(const x of [-14,14])p.box('shaft',x,-.41,0,6.4,.4,5.05)
      break
    case 8:
      section(-half,10.5);section(1,7.3);section(11.5,3.5)
      break
    case 9:
      section(-half,length,width,.65)
      break
    default: section(-half,length,width,i===1?1.24:1)
  }
}

// 街口陈设仍用桥轴坐标。二桥以驼峰为基准，九桥的下穿出口在旧桥面下三米。
function bridgehead(p,i){
  switch(i){
    case 1:
      prop(p,'noticeBoard',14.79,0,-3.49,.89,.15)
      break
    case 2:
      prop(p,'bench',-20.64,-2.1,4.29,.86,PI)
      prop(p,'flowerBox',-21.61,-2.1,3.33,.76,-.82)
      break
    case 3:
      p.box('arch',7.11,3.22,-10.67,1.48,.44,1.4)
      prop(p,'flowerBox',7.11,3.44,-10.67,.85,PI/2)
      break
    case 4:
      p.box('shale',15.32,.48,2.13,1.95,.96,1.04)
      p.box('ink',15.32,.97,2.13,2.12,.16,1.14)
      prop(p,'witness',15.32,1.06,2.13,.9,PI)
      break

    case 6:
      prop(p,'bench',-22.36,0,4.27,.78,PI)
      break
    case 7:
      prop(p,'fogCamera',13.12,0,-3.1,1.06,-1.18)
      break
    case 8:
      prop(p,'letterBox',-16.32,0,-2.55,.94,-.68)
      break
    case 9:
      // 穿过旧桥暗孔先见手锻短栏、崖墓和老杉。碑碣靠西缘，避开 x=-6 的坡口。
      p.box('arch',-9.77,-3.22,-9.72,3.05,.53,2.14,0,.14)
      for(const x of [-10.74,-9.02])p.rod('shale',[x,-3.01,-10.44],[x,-5.04,-8.34],.25)
      for(const [x,z,h] of [[-10.41,-8.73,1.63],[-9.11,-9.08,1.16]]){
        p.box('shale',x,-2.85,z,1.04,.34,.74)
        p.box('arch',x,-2.72+.5*h,z,.73,h,.38)
        p.box('key',x,-2.73+h,z,.97,.21,.46)
        p.box('penny',x,-3.05+h,z+.21,.42,.25,.057)
      }
      p.k.addModel('nature.tree.cedar.c',{x:-10.47,y:-3.12,z:-10.12,w:3.06,h:6.72,d:2.74,lod:1})
      p.k.addModel('nature.shrub.ivyWall',{x:-9.15,y:-4.68,z:-10.69,w:2.58,h:1.79,d:.61,lod:1,yaw:PI})
      p.box('shaft',-10.83,-2.14,-7.43,.08,.09,2.44)
      for(const z of [-6.24,-6.82,-7.39,-7.98,-8.55])p.box('shaft',-10.83,-2.51,z,.088,.98,.089)
      break
  }
}

function spanV4(p,i){
  const [,deck,length,width]=spansV4[i-1]
  const district=p.ctx.districtLayout
  const water=district.backdrop.find(b=>b.kind==='water').height
  const depth=-water+(i===2?2.1:0)+1.3
  const sidesOfPier=(p,x,w,top)=>{
    const height=depth+top+.5
    p.box('shale',x,top-height/2,0,w,height,width-.18)
    for(const s of sides){
      p.place(x,top-height/2,s*(width/2-.09),()=>p.cyl('damp',0,0,0,w*.28,w*.54,height,7),0,[1,1,1.5])
      // 收分墩脚埋在水下，破水尖在常水位处展开。每根券肋正好落在墩帽中线。
      p.box('arch',x,top-.09,s*width/2,w+.46,.46,.98)
      p.place(x,1.29-depth,s*(width/2+.3),()=>p.cyl('pier',0,0,0,w*.61,w*.93,2.83,6),0,[1,1,1.62])
      for(let y=top-3;y>-Math.min(depth,29);y-=6){
        p.box('key',x,y,s*width/2,w+.16,.34,.64)
        p.box('damp',x,y-.34,s*width/2,w+.1,.31,.88)
      }
    }
  }
  if(i===9||i===2){
    const n=i===9?5:3,pier=i===9?.47:.724,top=i===9?-deck*.65:-deck
    const pitch=(length-length*pier/24)/n
    for(let j=0;j<=n;j++){
      const x=(j-n/2)*pitch
      // 暗孔下路过 -6m 的一跨时，两侧墩脚分别让视，保留其余四孔和整条桥路。
      if(i===9&&x>-10&&x<0)bridgePiece(p,'oldPier'+j,'lot',q=>sidesOfPier(q,x,.73,top+.08))
      else sidesOfPier(p,x,i===9?.73:.91,top+.08)
    }
    if(!p.k.hasModel('arch.bridgeSpan.'+spansV4[i-1][0]+'.l24')){
      p.box('damp',0,-.5,0,length,.56,width-.26)
      for(let j=0;j<n;j++)p.place((j+.5-n/2)*pitch,0,0,()=>
        vault(p,pitch,1.54,width-.34,'round','arch'))
    }
  }else{
    const count=[0,1,3,2,1,3,2,1,4][i],pitch=length/count
    p.box('shale',0,-.53,0,length,.52,width-.32)
    for(let j=0;j<count;j++){
      p.place((j+.5)*pitch-length/2,-.13,0,()=>vault(p,pitch,
        Math.min(pitch*.69,depth*.48),width-.46,i===1||i===4?'point':'round',i===4?'coal':'shale'))
    }
    for(let j=0;j<=count;j++)sidesOfPier(p,j*pitch-length/2,1.62,-1.44)
  }
  // 桥台由 terrainSkin 按下穿净高分脚，这里只保留两侧墩帽，避免再截一整面墙。
  for(const s of sides)for(const r of sides){
    const x=s*(length/2-.28),z=r*(width/2-.27)
    p.box('arch',x,-.62,z,1.61,.71,.9)
    p.box('key',x,-.31,z,1.93,.16,1.05)
  }
  bridgePiece(p,'truss',i===1?'lot':'bridge',q=>steelAndStone(q,i))
  // 书口陈设已接入装订铺，跟各自的店面让视。
  if(i!==5)bridgePiece(p,'bridgehead',i===9?'lot':'fixture',q=>bridgehead(q,i))
  if(i===4)bridgePiece(p,'gateArch','lot',q=>q.k.addModel('arch.passageArch.single.w6',
    {x:-4.97,y:-.028,yaw:-PI/2,w:6.5,h:4.51,d:9.94,remap:bridgePalette(q)}))
  if(i===8){
    bridgePiece(p,'awning','lot',q=>q.k.addModel('street.tradeSet.stallCanopy',
      {x:-1.75,z:3.25,w:3.75,d:2.21,lights:false,yaw:PI}))
    bridgePiece(p,'kiosk','lot',q=>q.k.addModel('street.tradeSet.bookStall',
      {x:10,z:-3.31,w:2.54,d:2.2,lights:false}))
  }
  // 六桥玻璃顶从下桥承重架脱开，避免上层脚点在整桥盒内时把人物罩住。
  if(i===6)bridgePiece(p,'glassVault','lot',glassVault)
  if(i===3)for(const [j,left,right] of [[0,-5.35,-1.04],[1,-.94,2.7],[2,2.8,6.5]]){
    bridgePiece(p,'linen'+j,'lot',q=>{
      for(const x of [left,right])q.box('shaft',x,1.5,3.21,.082,3,.095)
      q.rod('penny',[left,3,3.22],[right,3,3.22],.064)
      const n=j===1?2:3,w=(right-left)/n
      for(let k=0;k<n;k++){
        const x=left+(k+.5)*w,bottom=.44+.14*sin(j*3+k)
        q.box(j===1?'bone':'linen',x,(3+bottom)/2,3.23,w+.03,3-bottom,.091,.032,.11*sin(x))
        q.box('woad',x,bottom+.14,3.32,w,.076,.028,0,.11*sin(x))
      }
    })
  }
}

// 缩放旧钟芯的指针批次时，同步变换其局部枢轴。外墙留在门槛面后方。
function mounted(p,draw,scale){
  const {ctx,k}=p
  const motion=ctx.motion&&(({pivot,draw,update,id})=>ctx.motion({id,
    pivot:pivot.map((n,i)=>n*scale[i]),draw,update(group,t){update(group,t);group.scale.set(...scale)}
  }))
  p.place(0,0,0,()=>draw(paint(k,{...ctx,motion})),0,scale)
}

function livingMouth(p,w,d){
  p.k.addModel('arch.passageArch.embankment.w6',{w,h:5.3,d,remap:bridgePalette(p)})
  p.box('coal',0,1.64,-d+.05,w*.81,3.3,.25)
  p.k.add('doorFrame',{y:.02,z:-.18,w:2.14,d:.38})
  for(const s of sides){
    p.box('shale',s*2.04,.058,-1.46,.83,.33,3.36)
    p.box('key',s*2.04,.178,-1.46,.89,.086,3.41)
  }
  p.motion('breath',[0,0,-.15],q=>{
    for(let j=0;j<6;j++){
      const curve=(u,r,z)=>[r*cos(PI*u),.21+1.35*r*sin(PI*u),z]
      q.curve('bile',12,u=>curve(u,2.13,-j*.52),.27)
      q.curve('bone',12,u=>curve(u,1.89,.12-j*.52),.115)
      if(!j)repeat(15,n=>{
        const u=(n+1)/16
        q.rod('bone',curve(u,2.04,.1),curve(u,1.54+.12*sin(n),.37),.07)
      })
    }
  },t=>({scale:[1,1+.047*sin(t*1.2),1]}))
  for(const s of sides)p.k.add('spire',{x:s*w*.37,y:4.88,z:-d*.72,w:1.17,h:3.5,d:1.36})
}

function monument(p,id){
  const {w,d,h}=dimensions(p.ctx.lot)
  if(id==='nine_bridges')return ticketBooth(p,id)
  if(id==='tenth_arch_maw')return livingMouth(p,w,d)
  corbels(p,w,d,3.7,id==='anatomy_college')
  if(id==='clocktower'){
    mounted(p,clock,[w/15,.53,d/16])
    p.k.addModel('arch.facadeBayRegional.blackwellGasLamp.w45',{x:0,y:4.17,z:.09,w:4.3,h:2.9})
    p.light('dial',[0,14.5,.36],0xffc681,p.phase.lit?1.23:.3,6)
  }else if(id==='blackstone_tower'){
    mounted(p,tower,[w/18.8,h/22,d/18])
    for(const s of sides)p.box('shale',s*w*.36,1.36,-.32,w*.23,2.7,.6)
  }else{
    mounted(p,college,[w/17.5,h/16,d/18])
    for(const s of sides)p.place(s*3.22,0,-.8,()=>prop(p,'specimenWall',0,.3,0,.65),-s*.33)
  }
}
