import { half, sides, buildModel, kit } from './materials.js'
import { prop, rock, geode, bench, board } from './props.js'

const {sin,cos,PI,atan2,hypot} = Math

// 车削截面留空腔。沿前侧子午线把相邻钟壁削短，裂口两侧再露出新铜。
function bell(g,ctx) {
  if(!g.k.hasModel('arch.giantBell.t2'))return turnedBell(g,ctx)
  const {b,k,t,at,r}=g
  // 精模包含四脚木钟架。按车削截面半径定位断口和翻出的铜唇，环箍处略抬。
  at(0,0,-6.96,()=>{
    k.add('giantBell',{tier:2,lights:false})
    const cut=[[.024,3.12,.768],[-.046,2.98,.762],[.064,2.67,.831],[-.087,2.43,.866],
      [.11,2.1,.927],[-.141,1.85,.992],[.02,1.68,1.041],[-.09,1.408,1.151],
      [.058,1.283,1.261],[-.011,1.183,1.346],[-.041,1.068,1.3],[-.041,1.078,1.227]]
    const fracture=(points,width)=>{
      for(let i=1;i<points.length;i++){
        const a=points[i-1],z=points[i],rad=width*(.4+.6*i/points.length)
        r('bedrock',a,z,rad)
        r('rivet',[a[0]+rad,a[1],a[2]],[z[0]+rad,z[1],z[2]],rad*.29)
      }
    }
    fracture(cut,.043)
    fracture([[-.471,2.09,.8],[-.247,2.014,.916],cut[5]],.024)
    fracture([[.35,1.87,.928],[.19,1.735,1.004],cut[6]],.022)
    for(const s of sides){
      for(const z of sides)for(const y of [.72,2.92,3.47]){
        b('bell',s*1.5,y,z*1.5,.42,.096,.421)
        b('lip',s*1.5,y,z*1.716,.048,.048,.021,0,0,PI/4)
      }
      b('oxide',s*1.5,3.77,1.745,.38,1.06,.04)
      prop(g,'axisMark',s*1.5,3.69,1.79,.158)
    }
  },0,2.51)
  for(const s of sides){
    k.add('column',{x:s*5.48,z:-3.17,r:.48,h:9.76})
    prop(g,'chimeLantern',s*4.48,0,-1.34,1.14)
    g.light([s*4.48,1.42,-1.34],0xff9b48,.56,5.6,{kind:'fire',pool:2.1})
    r('bell',[s*5.48,8.62,-3.17],[s*3.78,10.21,-3.17],.18)
    geode(g,s*4.91,0,-9.13,1.52)
  }
  b('pitwood',0,9.95,-3.17,11.84,.5,.49)
  k.add('hipRoof',{y:10.66,z:-6.96,w:11.14,h:1.87,d:10.1,remap:{slate:'copperPatina'}})
  for(const radius of [2.4,2.6,3.92])t('bell',0,.023,-6.96,radius,.034,half)
  // 警报时外击槌绕独立吊轴摆动，不重复生成精模自带的钟舌。
  k.contact(0,0,-6.96,10.4,9.23)
  const pivot=[5.02,8.16,-6.96]
  b('pitwood',5.02,8.36,-6.96,.39,.34,7.68)
  for(const s of sides)r('steel',[3.78,10.18,-6.96+s*3.73],[5.02,8.35,-6.96+s*2.6],.105)
  const hammer=part=>{
    for(const x of [-.29,.29])part.rod('iron',[x,0,0],[x,-4.47,0],.044)
    part.rod('darkWood',[0,-4.47,-1.04],[0,-4.47,.83],.32)
    for(const z of [-.97,.71])part.ring('bronze',0,-4.47,z,.33,.064)
  }
  for(const x of [-.29,.29])r('iron',[5.02,8.4,-6.96+x],[5.02,8.16,-6.96+x],.078)
  if((ctx.alarm||ctx.tags?.includes('alarm')) && typeof ctx.motion==='function'){
    ctx.motion({id:'striker',pivot,draw:hammer,update(group,seconds){
      group.rotation.set(.073+.164*sin(seconds*3.7),half,0,'YXZ')
    }})
  }else at(...pivot,()=>hammer(k),half)
  g.light([-3.08,4.9,-1.8],0xffc184,.39,7,{kind:'lamp',pool:2.4})
}

function turnedBell(g,ctx) {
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
      prop(g,'chimeLantern',s*4.48,0,5.66,1.14)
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
  g.light([-3.08,4.9,-1.8],0xffc184,.39,7,{kind:'lamp',pool:2.4})
}

// 百米穹顶单壳合拢，矿脉仅在外缘岩壁上。
function dome(g,ctx) {
  const {k,night,at,lod}=g
  const lit=ctx.inhabited!==false && ctx.civic!==false && !night && !ctx.tags?.includes('ruined')
  const radius=ctx.domeRadius??65,base=45
  if(!lit && !k.hasModel('arch.dome.mornhall'))k.vault('basalt',0,base,0,radius,55)
  else k.add('dome',{city:'mornhall',y:base,scale:[radius/6,55/4,radius/6],
    remap:lit?{}:{daylight:'basalt'},lights:false})
  const n=lod?28:20
  for(let i=0;i<n;i++){
    const width=radius*2*Math.tan(PI/n), clearance=i%(n/4)===0?16:-8
    at(0,0,0,()=>{
      rock(g,'cliff.2',0,clearance,-radius,width*1.37,48-clearance,12,.06*sin(i))
      if(clearance<0)rock(g,'basaltColumn',1,-4,-radius+3.4,width*.68,37+i%7,9.81)
    },i*PI*2/n)
  }
}

function cage(g,freight) {
  const {b,r,lod,k}=g
  if(k.hasModel('arch.lift.t2')){
    k.add('lift',{tier:2,scale:[3.56,1.92,3.05],y:-.43,lights:false})
    // 第二层笼台正好落在铜框顶端。
    b('steel',0,5.21,0,8.91,.21,7.52)
    k.add('railing',{y:5.32,z:-3.65,w:8.6})
    for(const s of sides){
      k.add('railing',{x:s*3.04,y:5.32,z:3.62,w:2.6})
      k.add('winch',{x:s*3.21,y:0,z:-2.57,scale:.69})
      prop(g,'chainLamp',s*2.24,4.71,3.57)
      if(freight)prop(g,'oreTruck',s*2.28,5.32,0,1.18)
      else k.add('crates',{x:s*2.35,y:5.32,z:-2.18})
    }
    return
  }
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
        k.add('boiler',{x:s*7.21,z:3,scale:1.15,lights:false})
        k.add('pipes',{x:s*7.21,y:3.23,z:3})
        r('oxide',[s*7.21,4,3],[s*7.21,16,3],.29)
        for(const h of [5,8,11,14])t('lip',s*7.21,h,3,.33,.08,half)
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
    g.light([0,3.48,-4.82],0x9be7ff,1.18,10,{kind:'crystal'})
    for(const s of sides)g.light([s*7.21,1,-4.68],0xff8c3f,.83,5,{kind:'fire'})
  }
}

export function rails(g,length,z,y=0) {
  for(const s of sides) g.b('steel',0,y+.064,z+s*.78,length,.13,.12)
  if(g.lod) for(let i=-length/2+.45;i<length/2;i+=.92) g.b('pitwood',i,y,z,.22,.1,2.5)
}
export function engine(g) {
  const {b,r,c,t,fine,path}=g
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
  b('flame',4.06,2.5,0,.12,.4,.4,0,0,PI/4)
  t('bell',4.14,2.5,0,.3,.064,0,half)
  for(const s of sides)g.k.add('pipes',{x:.61,y:1.51,z:s*1.08,yaw:s<0?PI:0,scale:.72})
}
function station(g,ctx){
  const {b,at,k}=g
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
  for(const x of [-6,0,6]){
    k.add('vaultRib',{x,z:-5,w:6.46,h:7.74,d:6.82,mat:'granite'})
    prop(g,'chainLamp',x,6.91,-5,1.46)
    g.light([x,5.11,-5],0xffc078,.74,10,{kind:'lamp',drop:5.11,pool:4.1})
  }
  for(const s of sides){
    k.add('railing',{x:s*5.93,z:-7.83,w:5.62})
    bench(g,s*4.67,0,-3.73)
    board(g,s*7.22,0,-4.69)
    k.add('crates',{x:s*8.01,z:-1.68,scale:.84})
    prop(g,'oreTruck',s*5.79,0,-6.58,.8)
  }
  k.add('clockFace',{y:5.23,z:-1.86,scale:.82})
  b('web',0,6.26,-1.86,.17,1.42,.22)
  prop(g,'railSwitch',2.04,0,-7)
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
    const openings=length===96?[0,14,34,46]:[0]
    const free=x=>!openings.some(a=>Math.abs(Math.abs(x)-a)<(a===0?3:1.72))
    for(let i=0;i<length;i++){
      const x=i-length/2+.5
      if(free(x)) b('steel',x,1.1,z,1,.13,.19)
    }
    for(let i=0;i<length/3;i++){
      const x=3*i-length/2
      r('web',[x,-3,z],[x+3,0,z],.13)
      r('web',[x,0,z],[x+3,-3,z],.13)
      if(!free(x))continue
      b('web',x,.54,z,.135,1.12,.13)
      if(i%4===0) prop(g,'pitLamp',x,1.16,z,.84)
      else if(g.fine){
        for(const y of [.17,.92])b('bell',x,y,z,.18,.12,.19)
        b('rivet',x,.92,z+s*.1,.09,.09,.06,0,0,PI/4)
      }
    }
    b('gneiss',s*(length/2-1),-4,0,2.1,8,6)
    if(length===96)for(const x of [-40,-25,-7.5,7.5,25,40]){
      g.k.add('arch',{x,y:-4.47,z,w:5.61,h:4.1,d:.83,mat:'granite'})
      if(g.fine)g.k.add('pipes',{x,y:-2.14,z:z+s*.3,scale:.71,yaw:s<0?PI:0})
    }
  }
}
export function arch(g) {
  const {b,r,fine,k}=g
  for(const z of [-3,-9,-15]){
    k.add('stoneArchway',{z,w:14.41,h:14,d:2.8,remap:{stone:'basalt'}})
    for(const s of sides)prop(g,'brokenToken',s*6,4,z+1.46,2)
  }
  b('coal',0,-.21,-9,15,.4,18)
  for(const s of sides) prop(g,'hoodedBrazier',s*4,0,-1,1.25)
  if(fine) for(let j=0;j<63;j++){
    const x=4.4*sin(j*2.4),z=-7-j%11,y=(j*7.23)%12
    r('coal',[x,y,z],[x+.09,y+.82,z],.025)
    if(j%4===0) b('paver',x,.014,z,.47,.036,.58,0,j*.34)
  }
}
export const models = {
  cracked_bell:bell, sourceless_dome:dome,
  lift_one:lift(1), lift_two:lift(2), lift_three:lift(3),
  central_station:station, rail_bridge:g=>g.at(0,0,-7,()=>truss(g,18)),
  black_road_arch:arch
}
export function build(k,ctx) { return buildModel(models,k,ctx) }
