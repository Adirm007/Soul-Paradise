import { half, sides, kit } from './materials.js'
import { prop, mineFinish, foundry, seam } from './props.js'
import { rails } from './landmarks.js'

// 所有窗以楼层底为零、外墙皮为 z=0。弧券与铆钉尽量沿用钢梁、砌块的实例批次。
function lintel({b},mat,x0,y0,x1,y1,z,h,d) {
  b(mat,(x0+x1)/2,(y0+y1)/2,z,Math.hypot(x1-x0,y1-y0)+.018,h,d,0,0,Math.atan2(y1-y0,x1-x0))
}

// 叠涩矿窗。窄内口与斜削的外口间留两层石槛，暖晶嵌入青铜锁石。
function cavernKeystoneBay(g,glass,detail) {
  const {b}=g
  b('coal',0,1.76,.07,1.76,1.97,.17)
  b(glass,0,1.84,.165,.96,1.94,.067)
  b('salt',0,.75,.19,2.08,.24,.66)
  for(const s of sides) {
    b('gneiss',s*.73,1.55,.21,.43,1.46,.47,0,-s*.19,-s*.065)
    b('shale',s*.68,2.33,.24,.5,.27,.55)
    lintel(g,'salt',s*.82,2.45,s*.18,2.98,.25,.35,.56)
    b('web',s*.22,1.81,.29,.074,1.96,.1)
    if(detail) {
      b('rivet',s*.73,1.35,.47,.24,.08,.08)
      b('quartz',s*.73,1.65,.47,.115,.32,.085,0,0,.21*s)
    }
  }
  b('bell',0,2.9,.32,.48,.6,.61)
  b('flame',0,2.95,.64,.21,.21,.06,0,0,Math.PI/4)
  b('steel',0,1.98,.34,1.29,.1,.11)
}

// 双联传声口。两列朝下的铸铜百叶和中脊的形状来自倒悬的钟口。
function bellSlitBay(g,glass,detail) {
  const {b}=g
  b('web',0,1.84,.08,1.86,2.38,.24)
  for(const s of sides) {
    const x=s*.43
    b(glass,x,1.84,.21,.54,1.98,.095)
    b('bell',s*.81,1.86,.27,.14,2.22,.28)
    lintel(g,'lip',s*.97,2.89,0,3.23,.25,.18,.44)
    const n=detail?7:4
    for(let j=0;j<n;j++) b('bell',x,1+j*1.74/(n-1),.35,.68,.11,.34,.48)
  }
  b('oxide',0,1.85,.28,.21,2.43,.37)
  b('bell',0,.72,.26,2.06,.26,.65,.13)
  b('lip',0,.61,.53,2.18,.09,.17)
}

// 八角钢骨凸窗。内外两圈之间是铆接的斜面，压力表装在伸出的外槛。
function pressureOriel(g,glass,detail) {
  const {b}=g
  const y=1.88
  // 截角从八边形的对边距计算，灯面不会在四个斜角外露出方角。
  for(const [mat,apothem,z,depth] of [['web',.857,.2,.44],[glass,.774,.48,.18]]) {
    const halfEdge=apothem*Math.tan(Math.PI/8)
    b(mat,0,y,z,2*apothem,2*halfEdge,depth)
    b(mat,0,y,z,2*halfEdge,2*apothem,depth-.01)
    for(const s of sides)for(const p of sides) {
      const center=(apothem+halfEdge)/2
      lintel(g,mat,s*halfEdge,y+p*center,s*center,y+p*halfEdge,z,
        Math.SQRT2*(apothem-halfEdge)/2,depth-.02)
    }
  }
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4,x=Math.sin(a),dy=Math.cos(a)
    b('steel',x*.87,y+dy*.87,.33,.77,.2,.78,0,0,-a)
    b('bell',x*.81,y+dy*.81,.72,.71,.12,.12,0,0,-a)
    if(detail)b('rivet',x*.85,y+dy*.85,.81,.094,.094,.081,0,0,-a)
  }
  b('web',0,y,.63,.09,1.56,.13)
  b('web',0,y,.64,1.56,.09,.13)
  b('oxide',0,.86,.32,1.71,.16,.91)
  if(detail)prop(g,'gauge',0,.54,.81,.68)
  else b('lip',0,.88,.82,.42,.42,.07,0,0,Math.PI/4)
}

// 三心拱的两肩用小半径，中央平缓收券。灯臂离开窗栅，链灯垂在壁龛前。
function mineLanternBay(g,glass,detail) {
  const {b}=g
  b('coal',0,1.64,.1,1.98,1.98,.25)
  b(glass,0,1.76,.24,1.38,1.9,.08)
  b('salt',0,.66,.28,2.22,.23,.8)
  for(const s of sides) {
    b('gneiss',s*.93,1.54,.27,.31,1.68,.64)
    lintel(g,'shale',s*.95,2.26,s*.77,2.71,.27,.34,.66)
    lintel(g,'salt',s*.77,2.71,s*.43,2.91,.27,.31,.66)
    lintel(g,'gneiss',s*.43,2.91,0,2.97,.27,.31,.66)
    for(const x of [.23,.57]) b('web',s*x,1.77,.43,.073,2.12,.12)
  }
  b('steel',0,1.35,.44,1.72,.083,.12)
  b('web',0,2.91,.6,.17,.16,1.25)
  b('bell',0,2.74,.76,.13,.13,.74,.48)
  if(detail)prop(g,'chainLamp',0,2.85,1.1,.78)
  else {
    b('web',0,2.55,1.06,.068,.65,.068)
    b('flame',0,2.01,1.06,.31,.46,.31)
    for(const y of [1.76,2.26])b('bell',0,y,1.06,.39,.088,.39)
  }
}

const mineBays=[cavernKeystoneBay,bellSlitBay,pressureOriel,mineLanternBay]
function mineBay(g,kind,x,y,z,yaw,glass,front=false,scale=1) {
  g.at(x,y,z,()=>{
    if(!g.k.hasModel('arch.glassWindow.t2'))return mineBays[kind](g,glass,g.fine&&front)
    const {b,k}=g
    const ore=glass==='quartz'
    const remap={stone:'weatheredStone',light:front?(ore?'crystal':'light'):'darkWood'}
    if(kind===2 && front) {
      pressureOriel(g,glass,g.fine)
      return
    }
    b('coal',0,1.69,.034,1.68,2.06,.126)
    k.add('glassWindow',{y:.73,z:.228,remap,lights:false})
    b('ashlar',0,.65,.21,1.94,.2,.63)
    if(!front)return
    k.add('arch',{w:2.23,h:3.14,d:.47,z:.21,mat:'granite'})
    if(kind===1){
      for(let i=0;i<5;i++)b('bell',0,1.96+i*.17,.46,1.37,.092,.24,.48)
      b('lip',0,1.74,.47,.081,1.89,.1)
    }else if(kind===3) {
      b('web',0,2.95,.66,.15,.14,1.07)
      prop(g,'chainLamp',0,2.9,1.1,.72)
    }else b('rivet',0,2.99,.49,.27,.32,.13,0,0,Math.PI/4)
  },yaw,[scale,1,scale])
}

// 屋面起点是原屋板上皮，屋板高度仍然传给原有轨道、风管、招牌和角楼。
function dripRoof(g,w,d,h) {
  const {b,k}=g
  if(k.hasModel('arch.hipRoof.t2')){
    k.add('hipRoof',{z:-d/2,y:h-.03,w:w+.86,d:d+.73,h:2.27,lights:false})
    for(const s of sides)k.add('chimney',{x:s*w*.33,y:h+.51,z:-d*.66,scale:.42,remap:{brick:'granite'}})
    return
  }
  for(let i=0;i<3;i++) {
    const width=w*(.96-.18*i),depth=d*(.94-.17*i)
    b(i===1?'shale':'coal',0,h+.24+i*.55,-d/2,width,.54,depth)
    b('gneiss',0,h+.51+i*.55,-d/2,width+.21,.12,depth+.22)
    if(g.fine)for(let j=-2;j<=2;j++)b('steel',j*width*.18,h+.24+i*.55,-(d-depth)/2,.13,.47,.1)
  }
  b('oxide',0,h+1.92,-d/2,w*.45,.62,d*.29)
  for(const s of sides) {
    b('quartz',0,h+1.98,-d/2+s*d*.15,w*.4,.28,.098)
    for(let i=-3;i<=3;i++) b('bell',i*w*.06,h+1.98,-d/2+s*(d*.15+.07),.09,.41,.14,.24*s)
    b('oxide',0,h+2.34,-d/2+s*d*.085,w*.5,.19,d*.19,s*.27)
    b('web',s*w*.49,h+.1,-d/2,.44,.16,d+.31)
    b('oxide',s*(w*.49+.17),h+.23,-d/2,.096,.25,d+.33)
    b('bell',s*w*.49,h/2,-d+.21,.22,h+.21,.23)
  }
}

function ribBarrel(g,w,d,h) {
  const {b}=g
  if(g.k.hasModel('arch.pitchedRoof.t2')){
    g.k.add('pitchedRoof',{y:h-.035,z:-d/2,w:w+.87,h:2.54,d:d+.61,remap:{tile:'slate'}})
    for(const s of sides)g.detail('arch.dormer',{x:s*w*.232,y:h+.38,z:-d*.12,scale:1.32},
      ()=>b('oxide',0,.52,0,1.3,1.04,1.2))
    return
  }
  const radius=w*.49,rise=Math.min(2.64,w*.2),n=g.fine?12:8
  for(let i=0;i<n;i++) {
    const a=i*Math.PI/n,u=(i+1)*Math.PI/n
    const x0=radius*Math.cos(a),x1=radius*Math.cos(u),y0=rise*Math.sin(a),y1=rise*Math.sin(u)
    const width=x0-x1,y=h+(y0+y1)*.5
    b('shale',(x0+x1)*.5,h+(y-h)*.5,-d/2,width+.01,y-h,d-.2)
    lintel(g,i%2?'gneiss':'shale',x0,h+y0,x1,h+y1,-d/2,.37,d+.16)
    for(const z of [-.08,-d*.49,-d+.08]) {
      lintel(g,'web',x0,h+y0+.1,x1,h+y1+.1,z,.53,.44)
      if(g.fine&&z===-.08)b('rivet',(x0+x1)/2,y+.1,.17,.13,.13,.09)
    }
  }
  b('oxide',0,h+rise+.34,-d/2,.43,.18,d+.39)
  for(const s of sides)b('bell',s*radius,h+.23,-d/2,.39,.52,d+.38)
}

function resonanceDome(g,w,d,h) {
  const {b,c,at}=g
  const r=Math.min(w,d)*.43,z=-d/2,rise=r*.78
  c('oxide',0,h+.38,z,r,r+.21,.84,12)
  if(g.k.hasModel('arch.dome.mornhall')){
    g.k.add('dome',{city:'mornhall',z,y:h+.74,w:2*r,h:rise,d:2*r,remap:{daylight:'copperPatina',marble:'bronze'}})
    return
  }
  const rings=g.fine?6:4
  for(let j=0;j<rings;j++){
    const a=j*half/rings,u=(j+1)*half/rings
    const y=rise*(Math.sin(a)+Math.sin(u))*.5
    c('bell',0,h+.79+y,z,j+1===rings?0:r*Math.cos(u),r*Math.cos(a),rise*(Math.sin(u)-Math.sin(a)),12)
  }
  for(let i=0;i<12;i++) at(0,h,z,()=>{
    b('coal',0,.4,r*.99,r*.28,.47,.22)
    b('lip',0,.71,r*1.01,r*.34,.12,.24)
    b('steel',0,.4,r*1.02,.07,.48,.12)
    for(let j=0;j<3;j++){
      const a=j*Math.PI/6,u=(j+1)*Math.PI/6
      const dz=r*(Math.cos(a)-Math.cos(u)),dy=rise*(Math.sin(u)-Math.sin(a))
      b('oxide',0,.88+rise*Math.sin(a)+dy/2,r*Math.cos(a)-dz/2,.13,.13,Math.hypot(dz,dy)+.08,Math.atan2(dy,dz))
      if(g.fine)b('rivet',0,.96+rise*Math.sin(a),r*Math.cos(a),.19,.19,.19)
    }
  },i*Math.PI/6)
  c('oxide',0,h+rise+.95,z,.41,.69,.44,12)
  c('quartz',0,h+rise+1.45,z,.061,.28,.77,6)
}

function hoistParapet(g,w,d,h) {
  const {b,at}=g
  for(const s of sides){
    const z=-d/2+s*(d/2-.26)
    b('gneiss',0,h+.26,z,w,.55,.6)
    b('shale',s*(w/2-.24),h+.31,-d/2,.54,.64,d-.5)
    const count=Math.floor(w/1.72)
    for(let i=0;i<count;i++)b('shale',w*((i+.5)/count-.5),h+.79,z,w*.58/count,.57,.63)
    for(let i=1;i<5;i++)b('gneiss',s*(w/2-.24),h+.84,-d*i/5,.61,.46,d*.126)
  }
  // 后角警钟亭与顶锚。链索落到中部绞盘底座，不跨街。
  const tx=w*.31,tz=-d*.73
  at(tx,h,tz,()=>{
    b('shale',0,.77,0,2.38,1.54,2.44)
    for(const s of sides)for(const p of sides)b('web',s*.98,2.47,p*.98,.22,2.05,.22)
    b('steel',0,3.53,0,2.72,.26,2.72)
    g.c('bell',0,2.81,0,.32,.62,1.08,8)
    g.c('lip',0,2.24,0,.62,.76,.2,8)
    g.k.add('hipRoof',{y:3.61,scale:[.48,.44,.58],remap:{slate:'copperPatina'}})
    g.c('quartz',0,4.94,0,.02,.26,.95,5)
    b('flame',0,1.05,1.24,.51,.57,.11)
  })
  const x=-w*.29,z=-d*.42
  b('web',x,h+1.55,z,.41,3.1,.45)
  b('bell',x,h+2.94,z+.26,.32,.28,d*.74)
  b('steel',x,h+1.98,z+d*.17,.21,.21,Math.hypot(d*.34,1.9),-Math.atan2(1.9,d*.34))
  b('web',x,h+1.95,z+d*.36,.074,1.87,.076)
  b('rivet',x,h+1.11,z+d*.36,.54,.32,.31)
  b('web',0,h+.28,-d*.47,2.12,.56,1.82)
  if(g.fine)g.k.add('winch',{y:h+.56,z:-d*.47,scale:.74})
  else b('bell',0,h+.94,-d*.47,1.6,.84,.94)
  for(const [ax,ay,az] of [[tx-.98,3.39,tz+.98],[x,2.94,z]]){
    b('lip',ax,h+ay,az,.38,.41,.34)
    g.t('steel',ax,h+ay,az,.224,.052,0,half)
    const cable=u=>[ax*u,h+1.08+(ay-1.08)*u-.37*Math.sin(Math.PI*u),-d*.47+(az+d*.47)*u]
    for(let i=0;i<5;i++)g.r('steel',cable(i/5),cable((i+1)/5),.06)
    if(g.fine)for(let i=1;i<16;i++)g.t('steel',...cable(i/16),.128,.031,i%2*half,0,.33)
  }
}

const mineRoofs=[dripRoof,resonanceDome,hoistParapet,ribBarrel]
function mineStyle(key) {
  if(/bell_|axis_shrine|dome_|guildhall|notary/.test(key))return [1,1]
  if(/fort_|blockhouse|nightwatch|shaft_|cable_|scout|signal_box|survey/.test(key))return [0,2]
  if(/steam_|armory|river_|toll_|smithy|repair|ore_|school/.test(key))return [2,3]
  return [3,0]
}

function stonework(g,w,d,h,infill=false) {
  const {k,b,detail}=g
  // 收口压入实墙，檐口按两米一节分段。暗色勒脚仅沿墙走，不压门槛。
  const n=Math.ceil(w/2.28), step=w/n
  for(let i=0;i<n;i++){
    const x=(i+.5)*step-w/2
    detail('arch.eave.mornhall',{x,y:h-.27,z:.15,w:step},()=>b('bell',0,.18,0,step,.36,.31))
  }
  for(const s of sides) {
    const x=s*(w/2-.22), span=(w-2.92)/2
    b('coal',s*(1.46+span/2),.19,-.14,span,.38,.77)
    b('shale',s*(1.46+span/2),.42,-.13,span,.115,.84)
    for(let j=0;j<Math.ceil(h/2);j++){
      const rise=h/Math.ceil(h/2)
      detail('arch.quoin',{x,y:j*rise,z:-.05,h:rise,w:.66,d:.71},()=>b('ashlar',0,rise/2,0,.63,rise,.69))
    }
    detail('arch.cornice',{x:0,y:h-.27,z:s>0?-d:.025,w:w+.41,h:.21,d:.41},
      ()=>b('ashlar',0,.1,0,w+.41,.2,.41))
    if(!infill){
      detail('street.lampPost.wall',{x:s*1.54,y:2.28,z:.005},()=>prop(g,'chainLamp',0,.98,.54,.7))
      g.light([s*1.54,2.54,.65],0xffbf77,.66,6.76,{kind:'lamp',pool:2.84})
    }
  }
  if(!infill && w>=9){
    detail('street.shopSign.mornhall',{x:w*.414,y:2.76,z:-.02},
      ()=>k.add('signboard',{scale:.88,y:-2.46}))
  }
  k.add('doorFrame',{z:infill?.17:-.36,w:2.78,h:3.08,d:.45,lights:false})
}

// 门洞的两侧实体分砌。背街照样压窗台、排水管和楼板端头。
function hall(g,w,d,levels,mat,crest) {
  const {b,r,k,lod}=g, h=levels*3.8
  const [bay,roof]=mineStyle(g.buildingKey)
  k.contact(0,0,-d/2,w+1.8,d+1)
  stonework(g,w,d,h)
  b('shale',0,-.52,-d/2,w+.5,1,d+.36)
  b(mat,0,h/2,-d/2-.54,w,h,d-1.08)
  b('pitwood',0,1.5,-1.04,2.7,3,.12)
  b(mat,0,(h+3)/2,-.74,2.8,h-3,.68)
  for(const s of sides) {
    b(mat,s*(w+2.7)/4,h/2,-.75,(w-2.7)/2,h,.7)
    b('steel',s*1.44,1.57,-.27,.24,3.14,.44)
    b('lip',s*.19,1.4,-.95,.09,.48,.1)
    b('shale',s*(w/2-.48),h/2,-.56,.89,h,1.06)
    if(lod) {
      r('oxide',[s*w/2,0,-d+.7],[s*w/2,h,-d+.7],.12)
      b('pitwood',s*1.29,1.49,-.73,.16,2.98,.62)
    }
  }
  b('web',0,3.21,-.26,4.74,.31,.64)
  b('rivet',0,3.44,-.27,4.98,.16,.69)
  for(let i=0;i<levels;i++) {
    const y=i*3.8
    b('web',0,y+3.72,-d/2,w+.32,.24,d+.32)
    for(const s of sides) {
      const glass=i===0?'flame':(i+bay)%2?'quartz':'flame'
      const x=Math.max(2.36,w*.31),scale=Math.min(1,(w/2-x-.56)/1.15)
      mineBay(g,bay,s*x,y,-.38,0,glass,true,scale)
      if(lod) {
        mineBay(g,(bay+1)%4,s*w*.26,y,-d,Math.PI,glass,false,.84)
        for(const z of [.28,.67])mineBay(g,bay,s*w/2,y,-d*z,s*half,glass,false,Math.min(.84,d*.128))
      }
    }
  }
  b('shale',0,h+.19,-d/2,w+.64,.48,d+.54)
  // 竞速场屋面保留矿车轨道，靠后布置石垒；其余按用途选屋顶。
  if(g.buildingKey==='cart_derby')g.at(0,0,-3.8,()=>hoistParapet(g,w,d-3.8,h+.43))
  else mineRoofs[roof](g,w,d,h+.43)
  if(crest) prop(g,crest,0,h>5?4:h+.42,h>5?-.18:-.86,1.48)
  if(levels>1)k.add('stainedWindow',{y:4.06,z:-.28,h:2.79,w:1.63,lights:false})
  return h+.43
}

function bastion(g,x,h,d) {
  g.c('shale',x,h/2,-d,1.74,2,h,8)
  for(const y of [1,h-2,h]) g.c('steel',x,y,-d,2.01,2.01,.41,8)
  for(let j=0;j<8;j++) g.at(x,h,-d,()=>g.b('gneiss',0,.47,1.66,.94,.97,.52),j*Math.PI/4)
  g.b('coal',x,h-1,-d+1.83,.45,1.13,.16)
}
function gallery(g,w,y){
  g.b('web',0,y,-.2,w,.26,1.56)
  const n=Math.ceil(w/4)
  for(let i=0;i<n;i++){
    const x=w*((i+.5)/n-.5)
    g.k.add('railing',{x,y:y+.13,z:.52,w:w/n})
    for(const s of sides)g.r('steel',[x+s*1.1,y,.52],[x+s*1.1,y-.98,-.59],.096)
  }
}
function heat(g,x,y,d) {
  g.c('oxide',x,y+1.83,-d,.48,.69,3.7,8)
  for(const h of [.37,2,3.6]) g.c('rivet',x,y+h,-d,.72,.72,.22,8)
  g.c('coal',x,y+3.72,-d,.44,.44,.07,12)
  for(const s of sides)g.r('steel',[x+s*.44,y+3.68,-d],[x+s*.44,y+4.12,-d],.037)
  g.c('bell',x,y+4.19,-d,.21,.76,.23,12)
}
function canopy(g,w,y,mat){
  g.b(mat,0,y,-1.4,w,.23,4,.16)
  for(const s of sides) g.r('bell',[s*(w/2-.3),y-.51,.42],[s*(w/2-.3),0,.42],.14)
}
export const models = {
  surface_blockhouse(g){
    hall(g,15,13,2,'shale','signal')
    for(const s of sides){
      bastion(g,s*7.5,11,3)
      g.b('warning',s*3,5,-.19,1.38,4,.13)
    }
  },
  miners_guildhall(g){
    const h=hall(g,17,14,3,'gneiss','axisMark')
    for(const s of sides){
      g.b('warning',s*5.25,8.36,-.08,1.78,6,.15)
      prop(g,'minersPick',s*2.5,h,-2,2.4)
      for(const x of [3.41,7.61]) g.c('web',s*x,5.7,-.1,.39,.57,11.5,8)
    }
    gallery(g,13,7.6)
    g.b('lip',0,h+.24,-.17,8,.41,.36)
  },
  toll_house(g){
    hall(g,14,8,2,'salt','assayScales')
    for(const s of sides) {
      g.b('oxide',s*4.35,1.17,.13,3.7,.17,1)
      prop(g,'brassTickets',s*4.4,1.27,.21)
      prop(g,'railSwitch',s*7.3,0,-.52)
    }
    canopy(g,12,3.77,'oxide')
    bastion(g,-6.45,9.3,6.3)
    prop(g,'tollBarrier',-7.58,0,-1.44)
  },
  guard_armory(g){
    hall(g,13,12,1,'shale','axisMark')
    prop(g,'watchRack',3,0,-.07)
    for(const s of sides) bastion(g,s*6.1,6.2,3)
  },
  nightwatch_post(g){
    hall(g,10,8,2,'coal','brokenToken')
    bastion(g,5.5,12,5)
    g.r('steel',[5.5,12,-5],[5.5,16,-5],.08)
    g.b('warning',4,15,-5,3,1,.12)
    prop(g,'soundCone',-3,8.1,-1.3,2)
    prop(g,'hoodedBrazier',-5.4,0,-.58)
  },
  axis_shrine(g){
    const h=hall(g,12,11,2,'shale','axisMark')
    prop(g,'axisMark',0,h+1.06,-.42,2.1)
    for(const s of sides) prop(g,'counterweight',s*5.6,0,-.6,2)
  },
  toplight_niche(g){
    hall(g,8,6,1,'salt','brokenToken')
    g.t('quartz',0,4.84,-.16,.58,.087)
  },
  deep_school(g){
    hall(g,18,14,3,'salt','gauge')
    gallery(g,16,7.57)
    for(const s of sides) {
      prop(g,'drillBit',s*7.31,0,-.39,2.65)
      prop(g,'surveyTripod',s*5,11.86,-3,1.7)
    }
  },
  ore_exchange(g){
    hall(g,16,10,2,'gneiss','assayScales')
    canopy(g,14,3.84,'felt')
    for(const s of sides) {
      prop(g,'oreCrate',s*3,0,-.17,1.44)
      for(let i=0;i<4;i++) g.c('quartz',s*(i+2),8.1+i*.31,-3,.13,.72,1.6+i*.69,5)
    }
  },
  cart_derby(g){
    hall(g,16,9,1,'shale')
    g.at(0,4.12,-2,()=>rails(g,16,0))
    for(const x of [-5,0,5])prop(g,'oreTruck',x,4.24,-2)
    for(const s of sides){
      prop(g,'signal',s*7,0,-.41,1.41)
      for(let i=0;i<6;i++)g.b(i%2?'chalk':'coal',s*(2.4+i*.59),3.38,-.04,.59,.46,.21)
    }
  },
  steam_grotto(g){
    const h=hall(g,13,13,1,'gneiss','pipeValve')
    for(const s of sides){
      heat(g,s*4,h,7)
      for(let i=0;i<3;i++)g.c('shale',s*6.4,2+i*.88,-i*3-2,1.14,1.93,4+i*1.77,6)
    }
    g.t('oxide',0,4.45,-5,3.6,.44,half)
  },
  stonewindow_inn(g){
    hall(g,12,10,4,'gneiss')
    for(let i=1;i<4;i++)gallery(g,11,i*3.8)
    for(const x of sides)g.b('felt',x*2.2,9,-.1,.71,10,.21)
    prop(g,'chainLamp',0,6,-.06,1.58)
  },
  bell_press(g){
    const h=hall(g,10,9,1,'salt','punchClock')
    for(let i=-1;i<=1;i++)g.b('chalk',i*.76,h+.76,-3,.64,1.55,.1,0,0,.13*i)
    prop(g,'shiftBoard',-3.3,0,-.05)
    heat(g,3,h,6)
  },
  shaft_post(g){
    const h=hall(g,9,9,2,'gneiss','routeChart')
    for(let i=0;i<3;i++)g.c('oxide',4.65,h/2+i,-2-2*i,.29,.29,h+2*i)
    g.b('warning',-3,.66,0,1,1.32,.62)
    g.b('coal',-3,1,.34,.7,.16,.08)
  },
  long_table(g){
    heat(g,3,hall(g,16,9,1,'salt','stewPot'),6)
    canopy(g,14,3.7,'warning')
    for(const s of sides)prop(g,'kegTap',s*5,0,-.15,1.16)
  },
  doll_repair(g){
    hall(g,12,8,2,'gneiss','prosthesis')
    for(const s of sides){
      prop(g,'ventilator',s*3.6,4.47,-.21)
      prop(g,'drillRig',s*4,0,-.27)
    }
    g.path('oxide',.25,[-5,0,0],[-5,8.5,0],[5,8.5,0],[5,0,0])
  },
  lamp_tavern(g){
    heat(g,-4,hall(g,13,9,2,'pitwood','pitLamp'),4)
    gallery(g,12,3.8)
    for(let i=-3;i<=3;i++)if(i)prop(g,'chainLamp',i*1.66,4,.46,.8)
    prop(g,'shiftBoard',4,0,0)
    prop(g,'kegTap',-4,0,0)
  },
  notary_desk(g){
    hall(g,10,7,1,'gneiss','sealPress')
    g.b('bell',0,4.13,-3.5,10.6,.18,7.4)
    for(const x of [-4,-2.31,2.31,4])g.c('salt',x,2,-.02,.19,.36,4,8)
  },
  'p.bunk_niche'(g){
    hall(g,7,6,1,'shale')
    prop(g,'lunchPail',2,0,-.12)
  },
  'p.window_flat'(g){
    hall(g,10,8,2,'gneiss','chainLamp')
    gallery(g,7,3.8)
    for(const x of sides) g.b('oxide',x*3,6.7,-.1,2.32,.18,.68,.17)
  },
  'p.gallery_house'(g){
    hall(g,14,10,2,'pitwood')
    for(const s of sides)g.r('web',[s*6,0,-.1],[s*3,7.6,-.1],.14)
    gallery(g,15,3.78)
    heat(g,5,8.03,6)
  },
  'p.dome_suite'(g){
    const h=hall(g,18,14,3,'salt','axisMark')
    for(const x of sides) {
      bastion(g,x*7.24,h+2.34,4)
      g.c('oxide',x*7.24,h+3.68,-4,.51,2.27,2.22,8)
      prop(g,'chainLamp',x*3,7,-.08,1.45)
    }
    gallery(g,12,7.6)
  },
  fort_quartermaster(g){
    const h=hall(g,14,10,2,'shale','signal')
    canopy(g,12,3.68,'web')
    for(const s of sides){
      bastion(g,s*6.6,h+2.2,3)
      g.b('warning',s*3.4,5.4,-.14,1.25,2.4,.12)
      prop(g,'oreCrate',s*4.2,0,-.12,1.18)
    }
    prop(g,'watchRack',-2.6,0,-.15)
  },
  surface_wayfarer_inn(g){
    const h=hall(g,13,10,2,'gneiss','pitLamp')
    canopy(g,11.5,3.72,'oxide')
    gallery(g,11,3.8)
    heat(g,4.2,h,6)
    for(const s of sides){
      g.b('felt',s*2.8,5.8,-.14,.84,2.8,.14)
      prop(g,'hoodedBrazier',s*5.2,0,-.18,1.15)
    }
    if(g.fine)for(const x of [-3.4,3.4])prop(g,'chainLamp',x,3.7,.45,.82)
  },
  bell_tea_counter(g){
    const h=hall(g,13,9,2,'salt','soundCone')
    canopy(g,11.5,3.74,'oxide')
    heat(g,-3.8,h,5.4)
    for(const s of sides){
      g.b('pitwood',s*4.2,.56,.12,3.1,1.12,.92)
      g.b('bell',s*4.2,1.14,.12,3.26,.12,1)
      prop(g,s<0?'stewPot':'tankard',s*4.2,1.22,.14,s<0?.92:1.1)
      g.b('warning',s*2.9,5.5,-.14,1.1,2.3,.12)
    }
    g.b('lip',0,h+.14,-.14,5,.27,.46)
  },
  vein_survey_hall(g){
    const h=hall(g,14,10,2,'salt','gauge')
    gallery(g,12,3.8)
    prop(g,'surveyTripod',-4.8,h+.12,-2.2,1.45)
    prop(g,'faultModel',4.2,0,-.18,1.1)
    prop(g,'routeChart',-4.2,0,-.12,1.08)
    for(const s of sides)for(let i=0;i<3;i++) g.c('quartz',s*(2.2+i*1.1),h+.7+i*.32,-4.5,.15,.64,1.4+i*.55,6)
  },
  quartz_lamp_shop(g){
    const h=hall(g,12,9,2,'gneiss','pitLamp')
    canopy(g,10.8,3.74,'bell')
    heat(g,3.8,h,5.5)
    for(let i=-2;i<=2;i++)if(i){
      g.b('quartz',i*2.1,2.2,.2,.46,.72,.24)
      if(g.fine)prop(g,'chainLamp',i*2.1,3.62,.42,.76)
    }
    for(const s of sides)prop(g,'pitLamp',s*4.2,0,-.15,1.35)
  },
  dome_canteen(g){
    const h=hall(g,15,10,2,'gneiss','stewPot')
    canopy(g,13.6,3.7,'warning')
    for(const s of sides){
      heat(g,s*4.6,h,6)
      prop(g,'kegTap',s*5.2,0,-.14,1.1)
      g.b('bunk',s*2.8,.45,.15,2.4,.9,.86)
      prop(g,'lunchPail',s*2.8,.94,.16,1.05)
    }
  },
  rail_armory_booth(g){
    const h=hall(g,13,10,2,'shale','axisMark')
    bastion(g,6.1,h+2.2,3.2)
    prop(g,'watchRack',-4.2,0,-.14,1.05)
    prop(g,'blastBox',3.8,0,-.14,1.08)
    g.b('warning',-3.4,5.6,-.14,1.4,2.5,.12)
  },
  patrol_infirmary(g){
    const h=hall(g,13,10,2,'salt','ventilator')
    canopy(g,11.6,3.72,'felt')
    g.b('chalk',0,5.8,-.14,2.4,2.4,.14)
    g.b('warning',0,5.8,-.04,.46,1.7,.1)
    g.b('warning',0,5.8,-.04,1.7,.46,.1)
    for(const s of sides)prop(g,'ventilator',s*4.1,4.6,-.2,.88)
    prop(g,'bunkChest',-4.4,0,-.15,1.05)
  },
  ore_weigh_station(g){
    const h=hall(g,14,10,2,'gneiss','assayScales')
    canopy(g,12.2,3.76,'web')
    g.b('bell',0,h+.08,-4.98,14.6,.19,10.2)
    prop(g,'oreTruck',-4.6,0,.05,.92)
    prop(g,'oreCrate',4.4,0,-.12,1.22)
    prop(g,'assayScales',3.2,3.95,-.05,1.18)
  },
  pickaxe_smithy(g){
    const h=hall(g,14,10,2,'coal','minersPick')
    for(const s of sides){
      heat(g,s*4.4,h,6.2)
      prop(g,s<0?'drillRig':'hoodedBrazier',s*4.8,0,-.14,1.18)
      g.b('flame',s*3.8,1.9,-.12,1.9,1.8,.12)
    }
    prop(g,'drillBit',0,h+.2,-3.2,2.1)
    canopy(g,12.4,3.66,'web')
  },
  cable_grease_shop(g){
    const h=hall(g,13,9,2,'gneiss','pipeValve')
    gallery(g,11.5,3.8)
    g.b('web',0,h+.8,-1.2,4.4,.36,3.6)
    prop(g,'chainBlock',0,h+.6,.2,1.25)
    prop(g,'cableReel',-4.6,0,-.12,1.18)
    prop(g,'pipeValve',4.4,0,-.16,1.12)
    for(const s of sides)g.c('oxide',s*5.2,h+1.4,-5.5,.85,.92,2.8,8)
  },
  catwalk_noodle_bar(g){
    const h=hall(g,12,9,2,'pitwood','stewPot')
    canopy(g,10.8,3.68,'warning')
    gallery(g,11,3.8)
    heat(g,-3.6,h,5.2)
    for(const s of sides){
      g.b('bunk',s*3.9,.54,.14,2.8,1.08,.84)
      prop(g,s<0?'stewPot':'tankard',s*3.9,1.14,.16,1.02)
    }
  },
  upper_drygoods(g){
    const h=hall(g,13,9,2,'salt','assayScales')
    canopy(g,11.6,3.72,'felt')
    for(const s of sides){
      prop(g,s<0?'bunkChest':'oreCrate',s*4.5,0,-.12,1.12)
      g.b('bell',s*3.4,5.6,-.12,1.2,2.2,.12)
    }
    g.b('oxide',0,h+.45,-4.4,9.6,.9,7.2)
  },
  station_ticket_inn(g){
    const h=hall(g,14,10,3,'gneiss','punchClock')
    gallery(g,12.6,3.8)
    gallery(g,12.6,7.6)
    prop(g,'routeChart',-4.4,0,-.12,1.06)
    prop(g,'punchClock',4.4,0,-.12,1.1)
    prop(g,'gauge',0,h+.35,-1.4,1.8)
    for(const s of sides)g.b('warning',s*4.8,9.2,-.1,1.1,3.2,.12)
  },
  steam_bento_stall(g){
    const h=hall(g,12,8,1,'pitwood','lunchPail')
    canopy(g,11.2,3.68,'oxide')
    heat(g,3.4,h,4.8)
    for(const s of sides){
      g.b('bunk',s*3.8,.52,.16,2.8,1.04,.88)
      prop(g,s<0?'lunchPail':'stewPot',s*3.8,1.1,.18,1.05)
    }
    g.b('warning',0,h+.65,-1.6,6.4,1.1,.28)
  },
  bridge_signal_box(g){
    const h=hall(g,12,9,2,'shale','gauge')
    gallery(g,11.2,3.8)
    for(const s of sides){
      prop(g,'signal',s*5.2,0,-.2,1.18)
      g.b('web',s*4.8,h+1.6,-3.8,.32,3.2,.32)
    }
    g.b('oxide',0,h+2.6,-3.8,10.2,.44,2.8)
    prop(g,'railSwitch',-3.6,0,.15,1.05)
  },
  bridge_lamp_post(g){
    const h=hall(g,12,9,2,'gneiss','pitLamp')
    canopy(g,11,3.72,'bell')
    for(const s of sides){
      prop(g,'pitLamp',s*4.4,0,-.15,1.4)
      prop(g,'cableReel',s*5.3,0,-.45,.92)
    }
    g.b('quartz',0,5.9,-.14,2.8,1.2,.18)
    g.b('web',0,h+.55,-4.4,8.6,1.1,6.4)
  },
  bridge_tea_hut(g){
    const h=hall(g,11,8,1,'pitwood','kegTap')
    canopy(g,10.2,3.66,'warning')
    heat(g,-3.2,h,4.6)
    prop(g,'hoodedBrazier',-4.4,0,-.12,1.12)
    prop(g,'kegTap',4.2,0,-.14,1.14)
    g.b('oxide',0,h+.4,-4,8.4,.8,6)
  },
  tunnel_scout_hall(g){
    const h=hall(g,14,10,2,'coal','brokenToken')
    bastion(g,-6.4,h+2.4,3.4)
    prop(g,'soundCone',3.8,h+.1,-1.8,1.85)
    prop(g,'routeChart',4.4,0,-.12,1.08)
    for(const s of sides)prop(g,'hoodedBrazier',s*5.2,0,-.12,1.24)
    g.b('warning',0,5.6,-.12,2.6,1.4,.12)
  },
  blackroad_oil_store(g){
    const h=hall(g,13,9,2,'shale','pitLamp')
    canopy(g,11.8,3.68,'web')
    for(const s of sides){
      g.c('oxide',s*4.8,h+1.3,-5.4,.95,1.02,2.6,8)
      prop(g,s<0?'blastBox':'pipeValve',s*4.6,0,-.14,1.08)
    }
    g.b('warning',0,5.4,-.14,3.2,1.1,.14)
    prop(g,'watchRack',-3.4,0,-.18,.94)
  },
  river_ferry_shed(g){
    const h=hall(g,14,10,2,'pitwood','cableReel')
    for(const s of sides){
      prop(g,s<0?'cableReel':'hoodedBrazier',s*5.1,0,-.16,1.16)
    }
    g.b('web',0,h+1.1,-.6,3.2,.3,3.2)
    prop(g,'chainBlock',0,h+.9,.6,1.25)
  }
}

// 莫恩霍尔连续非可进沿街岩砌工坊/行会宿楼：窗与屋顶按预装地块的 variant 配对。
export function buildInfill(k, lot = {}, ctx = {}) {
  const g = kit(k, ctx)
  const { b, fine } = g
  const w = Math.min((lot.solid?.width ?? 18) - .8, 16.8)
  const d = Math.min((lot.solid?.depth ?? 14) - 1, 12)
  const stories = Math.max(1, Math.min(3, lot.stories ?? 2))
  const v = ((lot.variant ?? 0) % 6 + 6) % 6
  const floorH = 3.6, h = stories * floorH
  const wall = ['shale', 'gneiss', 'salt', 'gneiss', 'shale', 'pitwood'][v]
  const awning = ['oxide', 'web', 'warning', 'oxide', 'felt', 'web'][v]
  const plate = v % 2 ? 'warning' : 'felt'

  k.contact(0, 0, -d / 2, w + 1.2, d + .8)
  b('shale', 0, .34, -d / 2, w + .36, .68, d + .28)
  b(wall, 0, h / 2, -d / 2 - .12, w, h, d - .24)
  stonework(g,w,d,h,true)

  // 竖向钢肋、转角铆接柱与每层铁腰线
  for (const s of sides) {
    b('web', s * (w / 2 - .18), h / 2, -.06, .42, h + .2, .46)
    b('web', s * (w / 2 - .18), h / 2, -d + .14, .42, h + .2, .42)
    b('steel', s * (w * .17), h / 2, -.04, .22, h, .24)
    // 沿侧墙铜质排气管
    if (s === (v % 2 ? 1 : -1)) {
      b('oxide', s * (w / 2 + .18), h / 2 + .6, -d * .35, .34, h + 1.4, .34)
      b('rivet', s * (w / 2 + .18), floorH, -d * .35, .44, .18, .44)
    }
  }
  for (let f = 1; f <= stories; f++) {
    const y = f * floorH
    b('web', 0, y - .08, -d / 2 - .08, w + .38, .26, d + .14)
    b('rivet', 0, y + .08, -.02, w + .28, .12, .22)
  }

  // 一楼大门、铆铁雨棚、警示铜牌与链灯
  b('coal', 0, 1.46, -.05, 2.74, 2.92, .22)
  b('pitwood', 0, 1.44, -.02, 2.32, 2.74, .16)
  b('bell', 0, 2.94, .06, 3.16, .26, .34)
  b(awning, 0, 3.24, .56, Math.min(w - 1.4, 11.4), .22, 1.66, .18)
  b('rivet', 0, 3.06, 1.32, Math.min(w - 1.4, 11.4), .12, .14)
  b(plate, 0, 3.62, .12, 3.2, .72, .16)
  b('lip', 0, 3.62, .08, 3.44, .88, .1)
  for (const s of sides) {
    b('steel', s * 1.42, 1.46, .06, .24, 2.94, .28)
    b('steel', s * (w * .28), 2.86, .58, .12, .72, .12, -.55)
    prop(g,'chainLamp',s*2.4,3.12,1.03,.59)
  }

  // 同一条巷的工坊与工人住所共用矿窗构件，背面和转角也开窗。
  const frontXs = w >= 14 ? [-w * .35, 0, w * .35] : [-w * .32, w * .32]
  const kind=[0,1,2,3,1,0][v]
  for (let f = 0; f < stories; f++) {
    const y = f * floorH
    const glass = f && (f+v)%2 ? 'quartz' : 'flame'
    for(const x of frontXs) {
      if(f || x)mineBay(g,kind,x,y,-.18,0,glass,true,.91)
      if(g.lod && x)mineBay(g,kind,x,y,-d,Math.PI,glass,false,.78)
    }
    for(const s of sides)for(const frac of [.25,.69]) {
      mineBay(g,(kind+1)%4,s*w/2,y,-d*frac,s*half,glass,false,.82)
    }
  }

  // 多层建筑增加二层铆接铁廊阳台
  if (stories >= 2) {
    const by = floorH + .04, bw = w * .72
    b('web', 0, by, .52, bw, .22, 1.24)
    for(const s of sides)k.add('railing',{x:s*bw/4,y:by+.11,z:1.06,w:bw/2})
  }

  b('shale',0,h+.27,-d/2,w+.56,.54,d+.34)
  mineRoofs[[0,2,3,1,0,3][v]](g,w,d,h+.54)

  if (fine) {
    const sidewalk = ['oreCrate', 'cableReel', 'kegTap', 'bunkChest', 'hoodedBrazier', 'pipeValve'][v]
    prop(g, sidewalk, (v % 2 ? 1 : -1) * (w * .36), 0, .58, .92)
  }
}

export function build(k,ctx) {
  const key=ctx.key??(ctx.hookId??ctx.id).replace(/^mdl\.mornhall\./,'')
  const g=kit(k,ctx)
  g.buildingKey=key
  if(ctx.lot)return carvedFront(g,ctx.lot,key)
  return models[key](g,ctx)
}

// 门外站位与屋基已在地形层装配。这里所有尺寸都相对门槛，不重复偏航。
const badges={
  surface_blockhouse:'signal',miners_guildhall:'axisMark',toll_house:'assayScales',
  guard_armory:'watchRack',nightwatch_post:'brokenToken',axis_shrine:'axisMark',
  toplight_niche:'chimeLantern',deep_school:'faultModel',ore_exchange:'assayScales',
  cart_derby:'raceDial',steam_grotto:'pressureBath',stonewindow_inn:'chimeLantern',
  bell_press:'shiftBoard',shaft_post:'punchClock',long_table:'lunchPail',
  doll_repair:'prosthesis',lamp_tavern:'pitLamp',notary_desk:'sealPress',
  'p.bunk_niche':'bunkChest','p.window_flat':'pitLamp','p.gallery_house':'wireSpools','p.dome_suite':'chimeLantern',
  fort_quartermaster:'blastBox',surface_wayfarer_inn:'minersPick',bell_tea_counter:'stewPot',
  vein_survey_hall:'surveyTripod',quartz_lamp_shop:'chimeLantern',dome_canteen:'tankard',
  rail_armory_booth:'repairVice',patrol_infirmary:'gauge',ore_weigh_station:'assayScales',
  pickaxe_smithy:'minersPick',cable_grease_shop:'cableReel',catwalk_noodle_bar:'stewPot',
  upper_drygoods:'wireSpools',station_ticket_inn:'brassTickets',steam_bento_stall:'lunchPail',
  bridge_signal_box:'signal',bridge_lamp_post:'pitLamp',bridge_tea_hut:'kegTap',
  tunnel_scout_hall:'surveyTripod',blackroad_oil_store:'pipeValve',river_ferry_shed:'railSwitch'
}

function carvedFront(g,lot,key){
  const {b,r,k}=g,[a,u,v]=lot.footprint
  const w=Math.hypot(a.x-u.x,a.z-u.z),d=Math.hypot(u.x-v.x,u.z-v.z)
  const h=lot.stories*3.15,span=w/2
  const [bay]=mineStyle(key)
  const housing=key.startsWith('p.')||key==='stonewindow_inn'
  const timber=/inn|tea|canteen|noodle|tavern|long_table|bento/.test(key)
  const guard=/blockhouse|armory|nightwatch|scout/.test(key)
  const shrine=/shrine|toplight/.test(key)
  const wall=housing?'oreSeam':timber?'pitwood':'stratum'
  b(wall,0,h/2,-d*.5-.16,w,h,d-.32)
  b('footstone',0,.24,-d/2,w+.11,.48,d+.06)
  for(const s of sides){
    b('oreSeam',s*(span-.14),h/2,-.18,.38,h,.56)
    b('web',s*1.03,1.22,-.12,.2,2.44,.41)
    b('lip',s*1.02,1.81,.103,.246,.07,.11)
    b('pitwood',s*.48,1.24,-.075,.94,2.43,.13)
    if(g.lod){
      b('rivet',s*.16,1.11,.04,.079,.47,.1)
      r('oxide',[s*span,0,-d+.28],[s*span,h,-d+.28],.095)
      for(let f=0;f<lot.stories;f++)mineBay(g,(bay+f)%4,s*span,3.15*f,-d*.52,s*half,
        f%2?'quartz':'flame',false,Math.min(.85,d/5))
    }
    const pane=(span-1.25)*.5
    const x=s*(1.15+pane)
    const id=s<0?lot.facade.bays[0]:lot.facade.bays.at(-1)
    if(k.hasModel(id)){
      k.addModel(id,{x,z:.29,w:pane*2,h:3,d:.68,lights:false,remap:mineFinish})
      b(timber?'flame':'quartz',x,1.65,-.315,pane*1.32,1.16,.055)
    }else mineBay(g,bay,x,0,-.21,0,timber?'flame':'quartz',true,Math.min(1,pane*.8))
  }
  k.add('doorFrame',{z:.075})
  b(timber?'bell':'cageSkin',0,2.8,.1,2.7,.23,.47)
  for(let i=1;i<lot.stories;i++){
    const y=3.15*i
    b('cageSkin',0,y,-d/2,w+.21,.22,d+.42)
    if(housing){
      foundry(g,key.includes('flat')?'arch.cliffDwelling.balconyNiche.w8':'arch.cliffDwelling.stoneWindowRow.w8',
        0,y,-.55,w,3.1,1.12)
    }else{
      const n=Math.max(2,lot.facade.bays.length)
      for(let j=0;j<n;j++)mineBay(g,(bay+i-1)%4,w*((j+.5)/n-.5),y,-.19,0,
        i===1||shrine?'flame':'quartz',true,Math.min(.93,w/n/3))
    }
  }
  b('cageSkin',0,h,-d/2,w+.34,.24,d+.55)
  if(k.hasModel(lot.roof))k.addModel(lot.roof,{y:h+.09,z:-d/2,w:w+.5,d:d+.6,h:shrine?3.2:guard?1.06:1.85,
    remap:{...mineFinish,slateRoof:'mornhallRoofCage',clayRoofTile:'copperPatina'}})
  else dripRoof(g,w,d,h+.09)
  k.addModel('street.signage.mornhallBracket',{x:1.25,y:2.16,z:.27,lights:false})
  b('steel',span-.83,1.09,.21,1.23,.12,.76)
  prop(g,badges[key],span-.83,1.15,.28,.48)
  if(guard){
    for(const s of sides){
      g.at(s*(span-.43),0,-.87,()=>bastion(g,0,h+1.67,0),0,[.48,1,.51])
      b('warning',s*(span-1.44),h-.45,.48,.52,2.24,.1)
    }
    if(key==='surface_blockhouse'){
      b('snow',0,h+1.22,-d/2,w+.68,.18,d+.55)
      k.addModel('arch.liftShaft.winchTimber.h12',{x:-1,y:h+1.27,z:-d/2,w:3,h:5.6,d:3,remap:mineFinish})
    }
  }else if(shrine){
    k.add('stoneArchway',{y:0,z:.32,w:4.45,h:4.57,d:.95,remap:{stone:'mornhallOreVein'}})
    prop(g,'axisMark',0,3.51,.97,1.35)
    for(const s of sides)prop(g,'chainLamp',s*2.06,3.2,.66,.84)
    g.light([0,3,.85],0x8fd6ff,1,6.4,{kind:'crystal'})
  }else if(key==='ore_exchange'||key==='miners_guildhall'||key==='deep_school'){
    gallery(g,w-.68,3.11)
    for(const s of sides){
      g.c('bell',s*(span-.25),h*.5,.3,.17,.29,h,10)
      prop(g,key==='miners_guildhall'?'minersPick':'axisMark',s*2.4,h,.24,.86)
    }
    if(key==='ore_exchange')k.add('clockFace',{y:5.14,z:.4,r:1.06})
  }else if(key==='cart_derby'){
    // 顶部露天环轨，两道直线由双半圆连接。
    for(const radius of [1.22,1.83]){
      for(const s of sides){
        b('steel',0,h+2.06,-d*.5+s*radius,w-5,.16,.12)
        for(let j=0;j<10;j++){
          const p=i=>[s*(span-2.5+radius*Math.sin(i*Math.PI/10)),h+2.06,-d*.5+radius*Math.cos(i*Math.PI/10)]
          r('bell',p(j),p(j+1),.083)
        }
      }
    }
    prop(g,'oreTruck',1,h+2.19,-d*.5+1.54,.78)
  }else if(key==='steam_grotto'||key==='pickaxe_smithy'){
    heat(g,-span*.52,h+1.1,d*.5)
    seam(g,.45,2.94,.25,2.6,.65)
    g.light([1.4,2.23,.68],key==='steam_grotto'?0x96eaff:0xff812d,.94,6,{kind:key==='steam_grotto'?'crystal':'fire'})
  }else if(timber){
    canopy(g,w*.74,2.84,key.includes('tea')?'felt':'warning')
    if(lot.stories>1)gallery(g,w*.62,3.26)
    prop(g,'chainLamp',1.83,2.84,.65,.7)
  }else if(key==='bridge_signal_box'||key==='vein_survey_hall'){
    prop(g,key==='bridge_signal_box'?'signal':'surveyTripod',0,h+1.8,-d*.48,1.21)
  }
  return true
}
