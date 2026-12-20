import { half, sides, buildModel, kit } from './materials.js'
import { prop } from './props.js'

const {sin,cos,PI,atan2,hypot} = Math

// 车削截面留空腔。沿前侧子午线把相邻钟壁削短，裂口两侧再露出新铜。
function bell(g,ctx) {
  const {at,b,c,t,r,o,lod,fine,path,k}=g
  at(0,0,-7,()=>{
    k.contact(0,0,0,12,9)
    for(const s of sides){
      for(const z of [-2,2]){
        b('gneiss',s*6,1,z,2.3,2,2.3)
        c('web',s*6,7,z,.42,.76,11,8)
        for(const y of [2,3,9,11,12]) c('bell',s*6,y,z,.78,.78,.23,8)
        r('steel',[s*6,8,z],[s*3,12.5,z],.28)
        r('web',[s*6,2,z],[s*8,0,z],.38)
      }
      b('web',s*6,12.4,0,1,1.3,6.2)
      b('bell',0,12.76,2*s,14,.72,.94)
      b('lip',0,13.13,2*s,14.2,.09,.98)
      for(const x of [-1,1]){
        const a=[x*1.3,9.8,s*.7],end=[x*2.2,12.6,s*2]
        r('steel',a,end,.12)
        if(lod) for(let i=0;i<9;i++) t('web',a[0]+x*i*.1,9.9+i*.315,a[2]+s*i*.144,.244,.075,s*.43,i%2*half,-x*.3)
      }
      prop(g,'hoodedBrazier',s*6,0,3.9,1.6)
      prop(g,'axisMark',s*6,3,2.74,1.4)
    }
    b('web',0,9.94,0,4,.56,2)
    for(const x of sides) t('bell',x*.89,9.45,0,.75,.24)
    c('bell',0,9,0,1.16,2.04,.74,28)
    const alarm=ctx.alarm || ctx.tags?.includes('alarm')
    if(alarm && lod && typeof ctx.motion==='function') {
      ctx.motion({id:'clapper',pivot:[0,8.76,-7],draw(part){
        part.cylinder('iron',0,-2.77,0,.16,.21,5.54)
        part.ball('iron',0,-5.59,0,.48,.7,.48)
      },update(group,seconds){ group.rotation.z=.47*Math.sin(seconds*3.7) }})
    }else{
      const x=alarm?2.49:0
      r('web',[0,8.76,0],[x,alarm?3.74:3.17,0],.19)
      o('steel',x,alarm?3.74:3.17,0,.48,.7,.48)
    }
    const profile=[[3,3.52],[3.35,3.46],[3.77,2.98],[4.36,2.68],[5,2.49],[5.5,2.42],[6.24,2.32],[7.75,2.21],[8.63,2.04]]
    const count=lod===2?44:lod?28:16
    const fracture=[-.28,-.04,-.14,.21,-.11,.1,-.06,.03,0]
    for(let i=1;i<profile.length;i++){
      const [y0,d0]=profile[i-1],[y1,d1]=profile[i],mid=(d0+d1)/2
      const step=2*PI/count,halfGap=.18*(1-i/10)
      for(let j=0;j<count;j++){
        const a=(j+.5)*step
        const edge=j===0||j===count-1
        const off=edge?(j===0?1:-1)*halfGap/2:0
        at(0,0,0,()=>b(i===1?'lip':'bell',off,(y0+y1)/2,mid,
          2*Math.tan(step/2)*(mid+.14)-(edge?halfGap:0),hypot(y1-y0,d1-d0)+.052,.26,atan2(d1-d0,y1-y0)),a)
      }
      path('coal',.061,[fracture[i-1],y0,d0+.16],[fracture[i],y1,d1+.16])
      if(fine)r('lip',[fracture[i-1]+.064,y0,d0+.175],[fracture[i]+.064,y1,d1+.175],.019)
      if([2,4,7,8].includes(i)) t(i===4?'oxide':'rivet',0,y1,0,d1+.12,.08,half)
    }
    path('coal',.047,[-.11,5,2.65],[-.68,5.52,2.49],[-.71,6,2.4],[-1.19,6.38,2.13])
    if(lod) for(let i=1;i<24;i++) at(0,0,0,()=>{
      b('oxide',0,7.24,2.4,.29,.51,.079,0,0,PI/4)
      o('lip',0,7.24,2.47,.09,.1,.055)
      if(fine) b('rivet',0,4.1,2.99,.14,.33,.08,-.49)
    },i*PI/12)
    for(const d of [2.1,3.5,4.1]) t('bell',0,.032,0,d,.04,half)
  })
  g.light([0,4,-5],0xffb864,2,10)
}

// 天幕外壳与岩壁。四个轴向拱脚抬升，给连通外区的坡道、桥和站口留出净空。
function dome(g,ctx) {
  const {k,night,at,b,c,r,o,lod,phase}=g
  const lit=ctx.inhabited!==false && ctx.civic!==false && !night && !ctx.tags?.includes('ruined')
  const height=100, radius=ctx.domeRadius??65, base=45
  if(ctx.showCeiling) k.vault(lit?'daylight':'basalt',0,base,0,radius,height-base)
  const n=lod?32:20
  for(let i=0;i<n;i++){
    const a=i*2*PI/n
    at(0,0,0,()=>{
      const width=radius*2*Math.tan(PI/n)
      const d=radius+1.6*sin(i*24)
      const clearance=i%(n/4)===0?19:-7
      c('shale',0,(48+clearance)*.5,-d,width*.69,width*.61,48-clearance,7)
      for(let j=0;j<4;j++){
        const u=(j+.5)*PI/8, y=base+(height-base)*sin(u)
        const span=hypot(radius*sin(u),55*cos(u))*PI/8
        b(lit?(phase==='dusk'?'vein':'daylight'):'shale',0,y,-radius*cos(u),width*(cos(u)+.25),7,span+4,-atan2(55*cos(u),radius*sin(u)))
      }
      if(lod && clearance<0){
        o('gneiss',0,32,-d+width*.39,width*.34,12+i%9,width*.31)
        c('gneiss',0,42,-d+width*.8,5,.27,15+i%9,6)
        // 仅岩壁纵向矿脉发亮，顶壳没有裂缝。
        for(let j=0;j<4;j++) r('quartz',[3*sin(i+j),6+7*j,-d+width*.74],[3*sin(i+j+1),13+7*j,-d+width*.74],.28)
      }
    },a)
  }
}

function cage(g,freight) {
  const {b,r,lod}=g
  for(const y of [0,4,8]){
    b('steel',0,y-.11,0,11,.24,9.2)
    for(const z of sides) b('bell',0,y-.16,z*4.61,11.4,.33,.18)
  }
  for(const x of sides){
    for(const z of [-4.4,0,4.4]) b('web',x*5.31,4,z,.33,8.2,.36)
    for(const floor of [0,4]){
      r('steel',[5.31*x,floor,-4.4],[5.31*x,floor+4,4.4],.12)
      b('steel',x*5.31,floor+1,0,.14,.13,9)
      for(const z of sides) b('rivet',x*3.9,floor+1,z*4.5,2.88,.13,.14)
      if(lod) for(let i=-6;i<=6;i++) b('web',i*.8,floor+2,-4.4,.07,4,.07)
    }
    r('steel',[x*5,8,0],[0,10,0],.18)
    prop(g,'chainLamp',x*3,7.9,3.7)
  }
  if(freight) for(const x of [-3,0,3]) prop(g,'oreTruck',x,4,0,1.18)
}
function lift(number) {
  return g=>{
    const {b,c,t,r,at,lod,fine,k}=g
    at(0,0,-9,()=>{
      // 20 m 内径，贯通地面 300 m。下部开放，百米以上套入实岩。
      for(let i=0;i<12;i++) at(0,0,0,()=>{
        const entry=i===6?8:0
        b('web',0,150+entry/2,-9.75,.42,300-entry,.48)
        b('steel',0,54+entry/2,-9.46,.15,108-entry,.17)
        b('gneiss',0,200,-10.36,5.74,200,.88)
        if(i!==6){
          c('gneiss',0,1.1,-9.48,.68,1.08,2.2,8)
          if(lod) for(let j=0;j<13;j++){
            const y=8*j
            r(j%2?'web':'steel',[-2.58,y,-9.53],[2.58,y+8,-9.53],.16)
            if(fine) b('rivet',0,y+2,-9.1,.7,.38,.17)
          }
        }
      },i*PI/6)
      for(let y=8;y<=104;y+=8){
        t('web',0,y,0,9.68,.31,half)
        if(lod) t('rivet',0,y+.38,0,9.68,.08,half)
      }
      for(const s of sides){
        b('steel',s*5.7,150,0,.48,300,.55)
        r('web',[s*4,8,0],[s*4,300,0],.14)
        b('steel',0,16,s*2.2,18.9,.75,.6)
        r('web',[s*8.6,16,-2.2],[s*8.6,16,2.2],.67)
        t('bell',s*6.2,17,0,2,.27)
        r('web',[s*6.2,17,-3.25],[s*6.2,17,3.25],.95)
        for(let i=-5;i<=5;i++) t(i%2?'web':'rivet',s*6.2,17,i*.31,1,.14)
        for(let i=0;i<8;i++)r('steel',[s*6.2,17,0],[s*6.2+2*cos(i*PI/4),17+2*sin(i*PI/4),0],.09)
        r('steel',[s*6.2,16,1],[s*6.2,10,1],.12)
        prop(g,'counterweight',s*6.2,8,1)
        c('oxide',s*7.21,2,3,1,1.21,4)
        for(const y of [1,3,4]) t('bell',s*7.21,y,3,1.15,.15,half)
        c('daylight',s*7.21,4.27,3,.71,.81,.53)
        r('oxide',[s*7.21,4,3],[s*7.21,16,3],.29)
        prop(g,'gauge',s*7.21,1.6,4.15,1.25)
        prop(g,'signal',s*4.1,0,7,1.2)
      }
      cage(g,number===3)
      prop(g,'tollBooth',-5.46,0,6.76)
      prop(g,'watchRack',5.39,0,6.38)
      for(const s of sides)prop(g,'tollBarrier',s*2.48,0,7.71)
      for(let i=0;i<number;i++) b('flame',(i-(number-1)/2)*.51,6.4,8.9,.23,1.32,.2)
      b('web',0,6.4,8.64,4,2,.43)
      for(const x of sides) b('steel',x*1.85,3.2,8.54,.21,6.4,.25)
      k.contact(0,0,0,18,17)
    })
    g.light([0,5,-3],0xb5e9ff,2.5,11)
  }
}

export function rails(g,length,z,y=0) {
  for(const s of sides) g.b('steel',0,y+.064,z+s*.78,length,.13,.12)
  if(g.lod) for(let i=-length/2+.45;i<length/2;i+=.92) g.b('pitwood',i,y,z,.22,.1,2.5)
}
export function engine(g) {
  const {b,r,c,t,o,fine,path}=g
  b('web',0,1.11,0,9,.38,2.5)
  r('oxide',[-2.6,2.36,0],[4,2.36,0],1.09)
  for(const x of [-2,-.4,1.2,2.8,4]) t('bell',x,2.36,0,1.1,.075,0,half)
  c('web',2.95,3.89,0,.53,.34,1.36)
  c('bell',2.95,4.55,0,.62,.54,.23)
  b('pitwood',-3.31,2.6,0,2.25,2.85,2.64)
  b('steel',-3.31,4.13,0,2.73,.27,3.21)
  for(const s of sides){
    b('flame',-3.3,3,s*1.34,1.68,1,.08)
    b('web',-3.3,3,s*1.39,.12,1,.1)
    for(const x of [-3.36,-1.82,-.28,1.26,2.8]){
      t('steel',x,.8,s*1.06,.63,.11)
      if(fine) for(let i=0;i<4;i++) b('bell',x,.8,s*1.07,.063,1.17,.08,0,0,i*PI/4)
    }
    b('rivet',-.28,.66,s*1.22,6.5,.16,.12)
    path('bell',.079,[-2,2,s*1.12],[2,2,s*1.12],[3.4,1.43,s*1.12])
  }
  o('flame',4.04,2.5,0,.18,.3,.3)
  steam(g,2.95,4.7,0)
}
export function steam(g,x,y,z) {
  if(g.lod) for(let i=0;i<7;i++) g.o('sootGlass',x-i*.23,y+.38*i,z+.2*sin(i),.3+i*.11,.39,.29+.09*i)
}
function station(g,ctx){
  const {b,r,at,k}=g
  b('gneiss',0,-.3,-8,19,.59,16)
  rails(g,19,-10)
  if(g.lod && typeof ctx.motion==='function'){
    ctx.motion({id:'engine',pivot:[0,.12,-10],draw:k=>engine(kit(k,ctx)),update(group,seconds){
      const phase=seconds%32
      // 进站制动、靠站，再沿调车线缓慢退回。
      group.position.x=phase<10 ? -4.6*Math.cos(phase*PI/10) :
        phase<20 ? 4.6 : phase<30 ? 4.6*Math.cos((phase-20)*PI/10) : -4.6
    }})
  }else at(-1,.12,-10,()=>engine(g))
  for(const x of [-8,-4,4,8]){
    b('steel',x,3,-5,.3,6,.31)
    for(const z of sides){
      r('steel',[x,4,-5],[x,6,-5+z*3],.14)
      if(x===-8)b('oxide',0,6.54,-5+z*2.2,18.7,.23,4.63,.24*z)
      prop(g,'chainLamp',x,6,-5+z*3.3)
    }
  }
  for(const s of sides) prop(g,'oreTruck',s*6,0,-2)
  prop(g,'railSwitch',6,0,-7)
  prop(g,'signal',8,0,-9)
  k.contact(0,0,-5,18,8)
}
export function truss(g,length){
  const {b,r}=g
  b('shale',0,-.39,0,length,.76,5.8)
  rails(g,length,0)
  for(const s of sides) {
    const z=s*2.8
    for(const y of [-3,-.3]) b('steel',0,y,z,length,.41,.27)
    for(const a of sides)b('steel',a*(length+6)/4,1.1,z,(length-6)/2,.13,.27)
    for(let i=0;i<length/3;i++){
      const x=3*i-length/2
      r('web',[x,-3,z],[x+3,0,z],.13)
      r('web',[x,0,z],[x+3,-3,z],.13)
      if(Math.abs(x)<3)continue
      b('web',x,.54,z,.135,1.12,.13)
      if(i%4===0) prop(g,'pitLamp',x,1.16,z,.84)
    }
    b('gneiss',s*(length/2-1),-4,0,2.1,8,6)
  }
}
export function arch(g) {
  const {b,c,r,at,t,fine}=g
  for(const z of [-3,-9,-15]){
    for(const x of sides) {
      b('shale',x*6,4,z,2.55,8,2.8)
      c('coal',x*6,1,z,1.82,2,2,8)
      prop(g,'brokenToken',x*6,4,z+1.46,2)
    }
    for(let j=0;j<17;j++){
      const a=PI*(j+.5)/17
      b(j===8?'bell':'gneiss',6*cos(a),8+6*sin(a),z,2.66,1.37,2.79,0,0,a)
    }
  }
  b('coal',0,-.21,-9,15,.4,18)
  for(const s of sides) prop(g,'hoodedBrazier',s*4,0,-1,1.25)
  if(fine) for(let j=0;j<63;j++){
    const x=4.4*sin(j*2.4),z=-7-j%11,y=(j*7.23)%12
    r('coal',[x,y,z],[x+.09,y+.82,z],.025)
    if(j%4===0) t('sump',x,.02,z,.34,.023,half)
  }
}
export const models = {
  cracked_bell:bell, sourceless_dome:dome,
  lift_one:lift(1), lift_two:lift(2), lift_three:lift(3),
  central_station:station, rail_bridge:g=>g.at(0,0,-7,()=>truss(g,18)),
  black_road_arch:arch
}
export function build(k,ctx) { return buildModel(models,k,ctx) }
