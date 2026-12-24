import {studio, sides, tau, motion, slug, lotSize, goldenStone} from './materials.js'

const {cos,sin,PI}=Math
const upright=PI/2

// 圆心为锚点，玻璃与铅条一体。只给主窗单独配光，避免重复的光柱。
export function corona(k,ctx,x,y,z,size=1) {
  const {o}=studio(k,ctx)
  k.add('roseWindow',{x,y,z,scale:size,tier:3,lights:false,remap:{stone:'marble'}})
  o('gilt',x,y,z+.03*size,1.036*size,.048*size)
}

function belfry(k,ctx) {
  const {b,c,model}=studio(k,ctx)
  b('pearl',0,6.3,0,3.25,12.6,3.25)
  b('shadowStone',0,.26,0,3.57,.52,3.57)
  for(const u of sides)for(const v of sides) {
    b('limestone',u*1.43,6.7,v*1.43,.64,13.4,.64)
    for(const j of [0,2,5,8,10,13,16,20,23]) {
      b((j+u*v)%3?'ochreStone':'oatStone',u*1.43,.94+j*.495,v*1.43,.71,.48,.71)
    }
    k.add('spire',{x:u*1.43,y:13.31,z:v*1.43,tier:3,scale:[.46,.62,.46]})
    k.add('column',{x:u*1.13,y:12.53,z:v*1.13,r:.22,h:4,remap:{stone:'marble'}})
  }
  for(const y of [.5,5.23,10.54,12.57,16.5]) {
    b('shadowStone',0,y-.27,0,3.57,.24,3.57)
    b('ashlar',0,y,0,3.64,.34,3.64)
    b('gilt',0,y+.21,0,3.53,.093,3.53)
    model('arch.eave.alden',{y:y-.22,z:1.69,w:3.69,h:.39},
      ()=>b('honey',0,y,1.74,3.68,.35,.32))
  }
  for(let j=0;j<4;j++)for(const y of [1.17,6.02]) {
    const yaw=j*PI/2
    k.add('stainedWindow',{x:1.71*sin(yaw),z:1.71*cos(yaw),y,yaw,w:1.69,h:3.65,tier:3,lights:false})
  }
  k.add('clockFace',{y:11.5,z:1.74,scale:.73})
  k.add('giantBell',{y:12.82,scale:.78})
  k.add('spire',{y:16.66,tier:3,scale:[1.97,1.71,1.97],remap:{stone:'marble'}})
  c('gilt',0,27,0,.034,.18,.6,8)
}

// 双钟楼、侧廊、扶壁及铜绿穹顶。后殿单独下砌地基，避免伸出街区后悬空。
function cathedral(k,ctx) {
  const {b,c,r,at,light,model}=studio(k,ctx)
  k.contact(0,0,-9,19,20)
  b('ashlar',0,-4.03,-8.2,16.4,8.12,16.5)
  c('ashlar',0,-4.03,-15,4.82,4.94,8.12,16)
  b('ivory',0,5.82,-8,9.5,11.64,16)
  b('pearl',0,2.57,-8.5,16,5.14,14)
  c('limestone',0,4.6,-15,4.53,4.53,9.2,16)
  b('shadowStone',0,11.31,-8,9.8,.33,16.25)
  k.add('dome',{y:9.16,z:-15,scale:[.8,.47,.8]})
  k.add('pitchedRoof',{y:11.55,z:-8,yaw:PI/2,w:16.85,d:10.3,h:3.94,mat:'slate',tier:3})
  for(const sign of sides) {
    at(sign*6.17,0,-2.1,()=>belfry(k,ctx))
    b('shadowStone',sign*6.1,4.94,-8.5,4.49,.29,14.27)
    b('ashlar',sign*6.1,.38,-8.5,4.22,.76,14.12)
    k.add('hipRoof',{x:sign*6.1,y:5.1,z:-8.5,w:4.84,d:14.62,h:1.65,mat:'copperPatina'})
    for(let i=0;i<5;i++) {
      const z=-3-i*2.83
      b('ashlar',sign*8.37,3.5,z,1.04,7,.89)
      k.add('spire',{x:sign*8.37,y:6.91,z,tier:3,scale:[.61,.5,.61]})
      r('chalk',[sign*8.37,6.5,z],[sign*4.75,10.7,z],.3)
      r('honey',[sign*8.37,5.2,z],[sign*4.7,9.5,z],.17)
      for(const [x,y] of [[4.85,7.13],[8.1,1.06]]) {
        k.add('stainedWindow',{x:sign*x,y,z:z-1.31,yaw:sign*PI/2,w:1.54,h:3.79,tier:3,lights:false})
      }
    }
    model('street.lampPost.wall',{x:sign*3.66,y:2.47,z:.09,remap:{light:'paper'}},
      ()=>b('sun',sign*3.66,2.73,.47,.24,.39,.25))
    // 光心在灯罩前，避免灯光在近墙与柱头叠成一片。
    light('portal.'+sign,[sign*3.66,2.54,1.25],0xffbc76,.43,5.8,0,1,
      {kind:'lamp',pool:2.21,drop:1.62})
    k.add('column',{x:sign*3.97,z:.19,h:11.53,r:.32,tier:3,remap:{stone:'sandstone'}})
    b('shadowStone',sign*3.97,.22,.19,1.08,.44,1.09)
    b('ashlar',sign*3.97,.49,.19,1.14,.12,1.14)
  }
  k.add('doorFrame',{z:.17,w:3.79,h:4.7,d:.39,tier:3,mat:'sandstone'})
  k.add('stoneArchway',{city:'alden',z:.51,w:7.18,h:7.13,d:1.18})
  k.add('stainedWindow',{y:4.41,z:.23,w:2.01,h:1.79,lights:false})
  corona(k,ctx,0,9.38,.32,2.38)
  light('rose',[0,9.38,.81],0xffbd9b,.51,12,0,1,
    {kind:'window',shaft:true,direction:[.23,-1,.56],pool:3,drop:3.75})
  c('chalk',0,13.36,-9,4.29,4.53,2.25,16)
  k.add('dome',{y:14.36,z:-9,scale:[.756,1.01,.756],tier:3})
  k.add('spire',{y:18.31,z:-9,tier:3,scale:[.86,.6,.86]})
}

// 地平式日晷。按当地太阳时展开经线，圆盘留出刻度与外围祭礼踏面。
function sundial(k,ctx) {
  const {b,c,r,s,o,at,lod}=studio(k,ctx)
  at(0,0,-7,()=>{
    for(let i=0;i<4;i++) c(i===3?'bronze':'chalk',0,.14+i*.28,0,6.66-i*.54,6.8-i*.54,.28,48)
    for(const rad of [1.2,2.4,3.6,4.75,5]) o('gilt',0,1.13,0,rad,.051,upright)
    for(let i=-24;i<=24;i++) {
      if(!lod && i%4) continue
      const t=i*PI/48,a=Math.atan2(.67*sin(t),cos(t)),x=sin(a),z=-cos(a)
      const start=i%4?4.26:1.21
      r(i%4?'patina':'gilt',[x*start,1.134,z*start],[x*4.7,1.134,z*4.7],i%4?.027:.048)
      if(!(i%4)) {
        c('patina',x*4.01,1.18,z*4.01,.13,.16,.073,8)
        at(x*5.43, .86,z*5.43,()=>{
          // 早六到晚六，南侧俯看，刻字随半径旋转。
          const numeral=['VI','VII','VIII','IX','X','XI','XII','I','II','III','IV','V','VI'][6+i/4]
          for(let j=0;j<numeral.length;j++){
            const x=(j-(numeral.length-1)/2)*.24
            if(numeral[j]==='I')b('bronze',x,.04,0,.046,.06,.334)
            else for(const u of sides){
              const offset=numeral[j]==='V'?u*.057:0
              b('bronze',x+offset,.04,0,.046,.06,.36,0,u*.33)
            }
          }
        },-a)
      }
    }
    c('patina',0,1.31,0,.8,.98,.35)
    r('gilt',[0,1.42,0],[0,5.72,-3.87],.165)
    r('patina',[0,1.12,-3.87],[0,5.72,-3.87],.15)
    for(let i=1;i<=6;i++) {
      const z=-i*.56
      r('bronze',[0,1.12,z],[0,1.42-z*1.11,z],.051)
      if(i>1)o('gilt',0,1.58,z,.24,.046,0,upright)
    }
    o('gilt',0,5.72,-3.87,.54,.074)
    s('gilt',0,5.72,-3.87,.24)
    const hour=ctx.localHour??(typeof ctx.timeOfDay==='number'?ctx.timeOfDay:({dawn:6.5,dusk:17.5,day:12,noon:12})[ctx.timeOfDay])
    if(hour>=6 && hour<18 && !ctx.eternalNight && ctx.timeOfDay!=='eternal') {
      const t=(hour-12)*PI/12, a=Math.atan2(.67*sin(t),cos(t))
      b('ink',2.31*sin(a),1.149,-2.31*cos(a),.13,.038,4.62,0,-a)
    }
  })
  k.contact(0,0,-7,15,15)
}

function windmill(k,ctx) {
  const {b,c,r,o,at,lod,model,light}=studio(k,ctx)
  at(0,0,-5,()=>{
    c('ashlar',0,1.25,0,4.5,5,2.5,12)
    c('butter',0,7.1,0,2.62,4.52,9.2,12)
    k.add('spire',{y:10.19,tier:2,scale:[3.11,1.08,3.11],remap:{tile:'terracotta',stone:'sandstone'}})
    for(const y of [3,6.1,9,11.68]) o('oak',0,y,0,4.5-(y-2.5)*.2,.17,upright)
    for(let i=0;i<12;i++) {
      const a=i*tau/12,x=sin(a),z=cos(a)
      r('oak',[x*4.55,2.5,z*4.55],[x*2.7,11.7,z*2.7],.14)
      if(lod) {
        r('ink',[x*4.1,4.63,z*4.1],[x*5.17,6.03,z*5.17],.099)
        b('oak',x*4.46,6.04,z*4.46,2.46,.17,1.59,0,a)
        k.add('railing',{x:x*5.04,y:6.1,z:z*5.04,w:2.71,yaw:a})
        if(i%2===0)k.add('glassWindow',{x:x*3.55,y:6.98,z:z*3.55,w:1.04,h:1.61,yaw:a,lights:false})
      }
    }
    r('ironwork',[0,11,0],[0,11,5.86],.46)
    k.add('doorFrame',{z:4.95,w:2.23,h:2.89,tier:3})
  })
  for(const u of sides){
    const x=u*1.62
    model('street.lampPost.wall',{x,y:1.75,z:-.72,yaw:u*.34},
      ()=>b('sun',x,2.01,-.26,.16,.32,.16))
    light('mill.'+u,[x+u*.21,2.01,-.04],0xffc783,.56,4.8,0,1,{kind:'paper',pool:2.07})
  }
  const speed=.22+Math.min(.38,Math.abs(Number(ctx.weather?.windX)||0)*.1)
  motion(k,ctx,'sails',[0,11,.87],(q,t)=>{
    const {b,r,o,s}=studio(q,ctx)
    for(let i=0;i<4;i++) {
      const a=i*PI/2+.36+t*speed
      const p=(d,h,z=0)=>[d*cos(a)-h*sin(a),d*sin(a)+h*cos(a),z]
      r('oak',p(0,0),p(8.6,0),.17)
      b('linen',...p(5,.93,-.08),6.9,1.73,.13,0,0,a)
      r('oak',p(1.58,1.8),p(8.49,1.8),.072)
      for(let j=0;j<=(lod?10:2);j++) {
        const d=1.58+j*(lod?.69:3.45)
        r('oak',p(d,0,.05),p(d,1.92,.05),.064)
      }
      b('wine',...p(8.14,.97,.02),.23,1.62,.07,0,0,a)
      r('ink',p(0,0,.82),p(6.6,0),.033)
    }
    o('bronze',0,0,.1,.81,.12)
    s('gilt',0,0,.24,.62,.62,.78)
  },(g,t)=>{g.rotation.z=t*speed})
  k.contact(0,0,-5,11,11)
}

function flour(k,ctx) {
  const {b,c,r,s,o,lod,model}=studio(k,ctx)
  b('russet',0,3.3,-6,12,6.6,12)
  b('sootTile',0,.27,-6,12.26,.54,12.24)
  for(let i=-2;i<=2;i++)model('arch.cornice',{x:2.44*i,y:6.18,z:.15,w:2.44,h:.47},
    ()=>b('ashlar',2.44*i,6.46,.09,2.44,.35,.4))
  for(let i=0;i<4;i++) {
    const z=-1.5-i*3
    k.add('pitchedRoof',{y:6.54,z,w:12.83,h:1.69,d:3.08,mat:'slate'})
    for(const u of sides) b('ironwork',u*6,3.65,z,.39,7.3,.36)
  }
  for(const u of sides) {
    for(const t of sides)k.add('glassWindow',{x:u*4+t*.77,y:1.09,z:.16,h:4.72,w:1.46,lights:false,remap:{light:'slate'}})
    k.add('chimney',{x:u*4.4,y:6.64,z:-9,scale:[1.31,1.39,1.31]})
    k.add('pipes',{x:u*4,y:.22,z:.65,w:3.1,h:2.64})
    c('copper',u*7.63,3.8,-6,1.46,1.46,6)
    s('copper',u*7.63,6.62,-6,1.46,.86,1.46)
    for(const y of [1,3,5]) o('ironwork',u*7.63,y,-6,1.48,.1,upright)
    if(lod) for(const z of [-6.9,-5.1]) {
      r('ironwork',[u*7.64,0,z],[u*7.64,1,z],.17)
      r('bronze',[u*7.64,7,z],[u*4.9,9,z],.15)
    }
  }
  k.add('doorFrame',{z:.14,w:3.47,h:4.06,mat:'granite'})
  k.add('clockFace',{z:.18,y:5.4,scale:.78})
  o('gilt',0,5.4,.24,1,.15)
  for(let i=0;i<10;i++) b('brass',1.08*cos(i*tau/10),5.4+1.08*sin(i*tau/10),.24,.45,.18,.28,0,0,i*tau/10)
  k.contact(0,0,-6,18.6,13)
}

function gate(k,ctx,mark) {
  const {b,c,s,r,o,lod}=studio(k,ctx)
  for(const u of sides) {
    c('ashlar',u*5,5,-2,2.44,2.78,10,10)
    for(const y of [.5,4.65,9.62]) c('chalk',u*5,y,-2,2.85,2.81,.58,10)
    b('chalk',u*8.36,3.53,-2,3.25,7.06,2.49)
    for(let i=0;i<10;i++) {
      const a=i*tau/10
      b('chalk',u*5+2.25*cos(a),10.5,-2+2.25*sin(a),.76,1.22,.71,0,-a)
    }
    for(const y of [2,6.5,8]) b('ink',u*5,y,.5,.31,1.3,.23)
    b('wine',u*4,7.15,.49,1.25,4.19,.16)
    for(let i=0;i<mark;i++) b('gilt',u*4,6+i*.62,.6,.39,.39,.05,0,0,PI/4)
    if(lod) for(const z of [-.23,-3.78]) {
      o('bronze',u*2.88,4.4,z,.34,.094)
      r('ironwork',[u*2.88,4.6,z],[u*2.88,7.86,z],.09)
    }
  }
  b('chalk',0,8.5,-2,8,3,3.83)
  b('honey',0,9.8,-2,8.2,.38,4.2)
  k.add('stoneArchway',{city:'alden',z:-2,w:8.8,h:8.68,d:4.24})
  for(let i=-7;i<=7;i++) {
    const foot=ctx.closed?.24:5.25
    b('ironwork',i*.33,(foot+8)/2,-2,.16,8-foot,.27)
    c('ironwork',i*.33,foot-.21,-2,.14,0,.42,4)
  }
  for(let y=ctx.closed?.68:5.53;y<8;y+=.82) b('bronze',0,y,-2,5.07,.16,.39)
  s('gilt',0,8.58,.22,.69,.69,.22)
}

const builders={
  cathedral,grand_sundial:sundial,great_windmill:windmill,steam_flourmill:flour,
  iron_gates(k,ctx) {
    const {b,o}=studio(k,ctx)
    for(const u of sides) {
      b('ashlar',u*2.6,.12,.78,.75,.24,.75)
      o('gilt',u*2.6,.249,.78,.27,.043,upright)
    }
    for(let i=0;i<8;i++) b('bronze',.9*cos(i*PI/4),.014,.89+.65*sin(i*PI/4),.52,.03,.086,0,-i*PI/4)
  }
}
for(const [i,dir] of ['north','east','south','west'].entries()) builders['iron_gates.'+dir]=(k,ctx)=>gate(k,ctx,i+1)
export const landmarks=Object.keys(builders)
// 四座门的子锚已经由门道所属区投影。不在西门的父钩子里重复建造。
export function build(k,ctx) {
  const name=slug(ctx)
  if(ctx.districtLayout&&name.startsWith('iron_gates.')){
    const dir=name.split('.')[1]
    const spec={
      north:{style:'triumphArch',w:7.2,h:7.7,fh:7.4,d:2.4},
      east:{style:'tunnelPortal',w:6.4,h:5,fh:5.4,d:3.2},
      south:{style:'drawbridgeGate',w:6.8,h:7.2,fh:6.5,d:2.5},
      west:{style:'bastionGate',w:8,h:7.8,fh:7.8,d:2.8}
    }[dir]
    const {b,c,r,o,model}=studio(k,ctx)
    const width=spec.w
    model('arch.shrineGate.'+spec.style+'.w8',{w:width,h:spec.h,d:spec.d,remap:goldenStone},
      ()=>k.add('stoneArchway',{city:'alden',w:width,h:spec.fh,d:spec.d}))
    for(const u of sides){
      b('sunFoot',u*width*.394,-.75,0,1.8,1.55,spec.d+.18)
      for(let i=0;i<4;i++)c('ironwork',u*(.32+i*.48),3.62,0,.093,.02,.62,5)
    }
    if(dir==='north'){
      corona(k,ctx,0,spec.fh-.75,spec.d*.52,.78)
      for(const u of sides)c('gilt',u*width*.36,spec.fh+.55,0,.18,.28,1.1,8)
    }else if(dir==='east'){
      for(const u of sides){
        b('ashlar',u*(width*.46),spec.fh*.48,0,.95,spec.fh*.96,spec.d+.45)
        k.add('lantern',{x:u*width*.35,y:3.4,z:spec.d*.55,lights:false})
      }
    }else if(dir==='south'){
      b('bronze',0,4.25,0,width*.72,.18,.34)
      for(const u of sides){
        o('bronze',u*width*.28,5.15,spec.d*.52,.28,.075)
        r('ironwork',[u*width*.28,5.15,spec.d*.52],[u*width*.28,1.65,spec.d*.52],.065)
      }
    }else{
      for(let i=-3;i<=3;i++)b('chalk',i*1.12,spec.fh+.45,spec.d*.42,.62,.9,.52)
    }
    return true
  }
  if(!ctx.lot)return builders[name](k,ctx)
  const {w,h,d}=lotSize(ctx.lot)
  if(name==='grand_sundial'){
    // 服务钩子以操作点为原点，中心回退门前净距和半座深。
    k.withTransform({z:-1.18-d/2},()=>{
      const {model}=studio(k,ctx)
      model('street.civicMonument.sundialDais',{w,d,h:2.22,remap:goldenStone},
        ()=>k.withTransform({z:7*w/13.6,scale:w/13.6},()=>sundial(k,ctx)))
    })
    return true
  }
  if(name==='iron_gates'){
    k.withTransform({z:-1.18-d/2},()=>{
      const {b,c}=studio(k,ctx)
      c('sunFoot',0,.39,0,.63,.76,.78,8)
      b('oak',0,1.43,0,.14,1.4,.16)
      for(const [i,dir] of [1,-1,1].entries())b(i===1?'wine':'sunWall',dir*.18,1.09+i*.36,0,1.29,.25,.12)
      k.add('lantern',{y:2.49,lights:false})
    })
    return true
  }
  // 保留逐块砌出的钟楼与转动翼帆，按地籍宽深和真实檐高缩放几何、动态件和配光。
  const [sx,sy,sz]=name==='cathedral'?[w/17.84,h/11.64,d/20]:
    name==='great_windmill'?[w/10,h/11.7,d/10]:[w/18.4,h/8.23,d/12.25]
  const scale=[sx,sy,sz]
  const lift=p=>p.map((v,i)=>v*scale[i])
  const register=typeof ctx.light==='function'?ctx.light:ctx.addLight
  const local={...ctx,light:spec=>register?.({...spec,position:lift(spec.position)})}
  if(ctx.motion)local.motion=spec=>ctx.motion({...spec,pivot:lift(spec.pivot),draw:q=>
    q.withTransform({scale:[sx,sx,sx]},()=>spec.draw(q))})
  k.withTransform({scale},()=>builders[name](k,local))
  const {model}=studio(k,ctx)
  if(name==='cathedral')for(const u of sides)
    model('arch.facadeBayRegional.aldenRoseDoor.w45',{x:u*w*.288,y:.12,z:.52,w:2.18,h:3.7,d:.53,remap:goldenStone},()=>{})
  if(name==='steam_flourmill'){
    model('arch.chimneyStack.ironTriple.h12',{x:-w*.19,y:h*.79,z:-d*.63,w:1.65,h:8.4,d:1.8},()=>{})
    for(const u of sides)model('arch.facadeBayRegional.aldenMillLoft.w45',
      {x:u*w*.215,y:h*.45,z:.38,w:w*.22,h:3.08,d:.58,remap:goldenStone},()=>{})
  }
  return true
}
