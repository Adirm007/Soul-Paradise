import { half, sides } from './materials.js'

// 坐标在器物底面中心。挂索、链灯以悬点为原点，壁件的背面在 z=0。
export function prop(g,name,x,y,z,scale=1,yaw=0) {
  g.at(x,y,z,()=>props[name](g),yaw,scale)
}
function spokes({r,t,o},x,y,z,d) {
  t('web',x,y,z,d,.07)
  o('lip',x,y,z,.105,.105,.1)
  for(let i=0;i<6;i++) r('steel',[x,y,z],[x+d*Math.cos(i*Math.PI/3),y+d*Math.sin(i*Math.PI/3),z],.035)
}
// 岩石由底面起算，手工替身保留分面和收分，便于低档与流式换装。
export function rock(g,id,x,y,z,w,h,d,yaw=0) {
  const cliff=id.startsWith('cliff')
  const remap=id==='cliff.2'?{sandstone:'granite',thatch:'basalt'}:
    cliff?{leaf:'basalt',moss:'slate'}:id==='rock.l'?{leaf:'basalt'}:undefined
  g.detail('nature.'+id,{x,y,z,w,h,d,yaw,remap},()=>{
    g.at(0,0,0,()=>g.c(cliff?'shale':'coal',0,h*.5,0,.36,.54,h,6),0,[w,1,d])
  })
}
export function geode(g,x,y,z,size=1,lit=true) {
  rock(g,'rock.m',x,y,z,1.32*size,.51*size,1.02*size,.43)
  g.at(x,y,z,()=>{
    for(const [dx,dz,h,tilt] of [[-.3,0,.77,.25],[0,-.12,1.29,-.09],[.26,.08,.74,-.37],[-.07,.22,.52,.29]]) {
      const end=[dx-h*Math.sin(tilt),.28+h,dz]
      g.r('vein',[dx,.21,dz],end,.14)
      g.c('quartz',end[0],end[1]+.11,dz,.009,.145,.24,5)
    }
  },0,size)
  if(lit)g.light([x,y+size*1.05,z+.24],0x74dfff,.93,6.6,{kind:'crystal',drop:size,pool:2.7})
}
export function bench(g,x,y,z,yaw=0) {
  g.detail('street.bench',{x,y,z,yaw},()=>{
    g.b('pitwood',0,.45,0,2,.13,.66)
    g.b('bunk',0,.8,-.31,2,.32,.1)
    for(const s of sides)g.b('web',s*.82,.22,0,.13,.44,.56)
  })
}
export function bollard(g,x,y,z) {
  g.detail('street.bollard',{x,y,z},()=>{
    g.c('web',0,.46,0,.135,.21,.92,8)
    g.c('bell',0,.91,0,.19,.19,.09,8)
  })
}
export function board(g,x,y,z,yaw=0) {
  g.detail('street.noticeBoard',{x,y,z,yaw},()=>prop(g,'shiftBoard',0,0,0,.88))
}
export function streetLight(g,x,y,z,stone=false) {
  if(stone)g.detail('street.stoneLantern',{x,y,z},()=>{
    g.c('ashlar',0,.5,0,.22,.38,1,8)
    prop(g,'pitLamp',0,1,0)
  })
  else g.k.add('gasLamp',{x,y,z,lights:false})
  const drop=stone?1.342:2.46
  g.light([x,y+drop,z],stone?0xffc47e:0xffb96d,stone?.68:.93,stone?6:9,
    {kind:'lamp',drop,pool:stone?2.48:3.7})
}
export const props = {
  pitLamp({t,c,b}) {
    c('flame',0,.41,0,.19,.2,.47)
    for(const y of [.14,.68]) c('bell',0,y,0,.23,.26,.13,8)
    for(const x of sides) b('web',x*.19,.42,.07,.035,.55,.04)
    t('steel',0,.8,0,.17,.028)
  },
  chainLamp(g) {
    for(let i=0;i<5;i++) g.t('steel',0,-i*.17,0,.12,.027,0,i%2*half)
    prop(g,'pitLamp',0,-1.6,0)
  },
  oreTruck(g) {
    const {b,c,t,r}=g
    b('web',0,.53,0,2.4,.2,1.38)
    for(const s of sides){
      b('pitwood',0,.99,s*.72,2.38,.86,.13,-s*.16)
      b('pitwood',s*1.13,.99,0,.13,.86,1.46)
      for(const x of [-.8,.8]){
        t('steel',x,.31,s*.66,.25,.068)
        b('bell',x,1,s*.81,.09,.92,.08,-s*.16)
      }
      r('web',[s*.8,.31,-.7],[s*.8,.31,.7],.1)
      rock(g,'rock.s',.47*s,1.01,0,1.15,.66,1.18,s*.31)
      for(const dx of [-.8,.8]) {
        t('bell',dx,.31,s*.71,.12,.034)
        for(let j=0;j<4;j++) b('web',dx,.31,s*.68,.041,.49,.058,0,0,j*Math.PI/4)
      }
      b('steel',0,.61,s*.78,2.48,.08,.09)
      b('bell',0,1.44,s*.83,2.46,.08,.09)
      c('quartz',s*.72,1.56,.17,.04,.21,.55,5)
    }
  },
  drillBit({c,t,b}) {
    c('steel',0,1,0,.09,.38,2,8)
    for(let i=0;i<8;i++) t('lip',0,.22+i*.2,0,.36-i*.028,.04,1.35,i*.62)
    b('web',0,.1,0,1,.2,1)
  },
  gauge({b,t,o,r}) {
    o('chalk',0,.53,0,.47,.47,.08)
    t('bell',0,.53,.08,.47,.065)
    for(let i=-3;i<=3;i++) b('web',Math.sin(i*.59)*.37,.53+Math.cos(i*.59)*.37,.092,.035,.1,.02,0,0,-i*.59)
    r('warning',[0,.53,.11],[.29,.76,.11],.031)
  },
  chainBlock(g) {
    g.b('web',0,0,0,1,.28,.56)
    spokes(g,0,-.49,0,.43)
    g.path('bell',.072,[.45,-.49,0],[.45,-1.31,0],[0,-1.6,0],[-.21,-1.36,0])
  },
  railSwitch({r,o,b}) {
    b('web',0,.11,0,.6,.22,.7)
    r('steel',[0,.22,0],[.64,1.58,0],.08)
    o('warning',.64,1.58,0,.17,.17,.17)
  },
  signal({b,c,o}) {
    c('web',0,1.59,0,.086,.12,3.18)
    b('web',0,2.71,0,.65,1.48,.37)
    b('flame',0,2.36,.22,.33,.33,.13,0,0,Math.PI/4)
    o('warning',0,3.07,.22,.23,.23,.13)
    b('bell',0,3.44,.22,.77,.12,.81)
  },
  assayScales({c,r,t}) {
    c('bell',0,.68,0,.046,.1,1.36)
    r('lip',[-.72,1.26,0],[.72,1.26,0],.035)
    for(const s of sides){
      for(const z of sides) r('lip',[s*.6,1.26,0],[s*.6,.56,z*.32],.015)
      c('bell',s*.6,.5,0,.33,.18,.14)
    }
    t('lip',0,1.43,0,.11,.023)
  },
  oreCrate(g) {
    g.k.add('crates',{scale:[.71,.49,.6]})
    for(const s of sides) g.c('quartz',s*.29,.73,0,.04,.17,.4,5)
  },
  coreSamples({b,r}) {
    b('pitwood',0,.06,0,1.64,.12,1)
    for(let i=0;i<5;i++) r(['salt','quartz','gneiss','oxide','shale'][i],[-.71,.18,i*.18-.36],[.69,.18,i*.18-.36],.084)
  },
  minersPick({r,b}) {
    r('bunk',[-.31,0,0],[.18,1.44,0],.062)
    b('steel',.13,1.31,0,1.1,.17,.19,0,0,-.31)
    r('steel',[.58,1.15,0],[.83,.84,0],.05)
  },
  surveyTripod({r,c,t}) {
    for(const x of sides) r('bunk',[x*.49,0,.22],[0,1.38,0],.05)
    r('bunk',[0,0,-.55],[0,1.38,0],.05)
    c('lip',0,1.39,0,.32,.32,.11)
    r('bell',[0,1.66,-.4],[0,1.66,.5],.15)
    t('oxide',0,1.66,.51,.16,.04)
  },
  blastBox({b,r}) {
    b('warning',0,.43,0,.83,.86,.64)
    for(const x of sides) b('web',x*.32,.43,0,.08,.89,.7)
    r('steel',[0,.87,0],[0,1.42,0],.06)
    b('pitwood',0,1.39,0,.79,.12,.13)
  },
  respirator({o,b,c}) {
    o('pitwood',0,.3,0,.37,.31,.3)
    for(const x of sides) b('sootGlass',x*.14,.41,.26,.21,.16,.06)
    c('steel',0,.14,.31,.16,.15,.17,8)
    b('web',0,.26,-.26,.42,.1,.24)
  },
  shiftBoard({b,t}) {
    b('pitwood',0,.87,0,2.43,1.74,.14)
    for(let i=-3;i<=3;i++) for(let j=1;j<=3;j++){
      t('lip',i*.31,j*.47,.12,.07,.017)
      if((i+j)%4) b(j===2?'warning':'chalk',i*.31,j*.47-.16,.13,.2,.28,.04)
    }
  },
  routeChart({b,path}) {
    b('felt',0,.95,0,3,1.9,.11)
    for(const s of sides){
      path('lip',.026,[-1.3,.88,.08],[-.37,1+s*.55,.08],[.53,1,.08],[1.28,1-s*.41,.08])
      b('flame',-.37,1+s*.55,.1,.11,.11,.04,0,0,Math.PI/4)
    }
  },
  punchClock(g) {
    g.b('web',0,.67,0,.85,1.34,.62)
    prop(g,'gauge',0,.66,.33,.6)
    g.b('chalk',0,.48,.41,.49,.25,.03,.27)
    g.b('lip',0,.29,.39,.67,.06,.14)
  },
  tariffLedger({b}) {
    for(const s of sides){
      b('chalk',s*.34,.13,0,.68,.17,.83,0,0,s*.12)
      for(let i=0;i<4;i++) b('web',s*.32,.222,i*.12-.21,.42,.012,.02,0,0,s*.12)
    }
    b('warning',0,.2,.16,.06,.03,.68)
  },
  sealPress({b,c,t}) {
    b('web',0,.07,0,.77,.14,.61)
    b('bell',0,.42,-.21,.13,.84,.13)
    b('bell',0,.8,0,.2,.11,.55)
    c('lip',0,.53,.13,.04,.12,.56)
    t('warning',0,.99,.12,.2,.035)
  },
  coinRolls({c}) {
    for(let i=-2;i<=2;i++){
      const h=.26+.08*Math.cos(i*4)
      c(i<0?'rivet':'lip',i*.21,h/2,0,.1,.1,h)
      c('chalk',i*.21,h/2,0,.104,.104,.1)
    }
  },
  axisMark(g) {
    spokes(g,0,1,0,.75)
    for(let i=0;i<12;i++) g.b('lip',.85*Math.sin(i*Math.PI/6),1+.85*Math.cos(i*Math.PI/6),0,.16,.29,.18,0,0,-i*Math.PI/6)
    g.t('oxide',0,1,0,.61,.086)
  },
  brokenToken({o,path,t}) {
    o('bell',0,.31,0,.29,.29,.037)
    path('coal',.027,[0,.57,.05],[.11,.32,.05],[-.06,.26,.05],[0,.04,.05])
    t('lip',0,.65,0,.08,.021)
  },
  soundCone({c,t}) {
    c('bell',0,.52,0,.21,.55,1,16)
    t('lip',0,.07,0,.56,.045,half)
    t('web',0,1.19,0,.19,.053)
  },
  pipeValve(g) {
    g.r('oxide',[-.9,.48,0],[.9,.48,0],.21)
    for(const s of sides) g.t('lip',s*.61,.48,0,.23,.055,0,half)
    spokes(g,0,.51,.27,.41)
  },
  ventilator(g) {
    g.b('shale',0,.96,0,2,1.92,.36)
    g.t('bell',0,.96,.2,.84,.075)
    for(let i=0;i<6;i++) g.b('oxide',.42*Math.sin(i*Math.PI/3),.96+.42*Math.cos(i*Math.PI/3),.24,.26,.76,.09,0,0,.36-i*Math.PI/3)
  },
  counterweight({c,t}) {
    for(let i=0;i<5;i++) c('web',0,.16+i*.31,0,.49,.52,.28,8)
    t('bell',0,1.73,0,.22,.075)
  },
  cableReel({r,t}) {
    r('pitwood',[0,.52,-.47],[0,.52,.47],.47)
    for(let i=-3;i<=3;i++) t('steel',0,.52,i*.1,.48,.05)
    for(const z of sides) t('bell',0,.52,z*.42,.49,.065)
  },
  drillRig(g) {
    g.b('web',0,.29,0,1.6,.58,1)
    g.b('oxide',-.52,1.1,0,.24,1.8,.42)
    g.b('bell',0,1.97,0,1.31,.37,.69)
    g.c('steel',.35,1.32,0,.19,.03,1.12)
    prop(g,'gauge',-.52,.98,.24,.43)
  },
  prosthesis({r,t,o}) {
    r('bell',[0,.16,0],[0,.81,0],.15)
    t('steel',0,.84,0,.18,.06)
    r('oxide',[0,.92,0],[.19,1.48,0],.18)
    o('pitwood',0,.1,.11,.21,.1,.31)
  },
  repairVice({b,r}) {
    b('web',0,.16,0,.94,.32,.52)
    for(const s of sides) b('steel',s*.24,.37,0,.17,.38,.54)
    r('lip',[-.76,.18,0],[.73,.18,0],.077)
    r('lip',[.69,0,0],[.69,.55,0],.035)
  },
  wireSpools({c,t}) {
    for(let i=-1;i<=1;i++){
      c('oxide',i*.38,.25,0,.16,.16,.5)
      for(const y of [.04,.46]) t('lip',i*.38,y,0,.16,.036,half)
    }
  },
  kegTap({c,t,r}) {
    c('bunk',0,.62,0,.47,.52,1.24)
    for(const y of [.14,.66,1.11]) t('web',0,y,0,.52,.043,half)
    r('lip',[0,.68,.46],[0,.68,.83],.065)
  },
  tankard({c,t}) {
    c('steel',0,.24,0,.22,.19,.48)
    c('chalk',0,.48,0,.21,.21,.04)
    t('bell',.23,.26,0,.123,.037)
  },
  stewPot({o,t,c}) {
    o('web',0,.32,0,.61,.36,.61)
    c('rivet',0,.54,0,.52,.52,.05)
    t('lip',0,.53,0,.53,.04,half)
    for(const x of sides) t('steel',x*.61,.37,0,.13,.034)
  },
  lunchPail({t,b}) {
    b('oxide',0,.22,0,.69,.44,.39)
    b('bell',0,.46,0,.73,.085,.43)
    t('steel',0,.51,0,.18,.031)
  },
  pressureBath({c,t,r}) {
    c('oxide',0,.36,0,1.22,1.12,.72,16)
    t('lip',0,.73,0,1.2,.085,half)
    c('sump',0,.745,0,1.12,1.12,.044,16)
    for(const x of sides) r('steel',[x*.55,0,-1],[x*.55,1,-1],.063)
  },
  bathSalts({c,o}) {
    c('pitwood',0,.17,0,.34,.23,.34)
    for(let i=-1;i<=1;i++) o('salt',i*.16,.36,0,.14,.13,.17)
  },
  chimeLantern({c,t,b}) {
    c('web',0,.48,0,.28,.47,.96,8)
    for(const y of [.12,.87]) c('bell',0,y,0,.49-y*.18,.49-y*.18,.082,8)
    c('grating',0,.99,0,.41,.28,.15,8)
    c('ember',0,1.25,0,.11,.18,.42,6)
    for(const x of sides)for(const z of sides)
      b('web',x*.196,1.26,z*.196,.052,.5,.052)
    c('oxide',0,1.56,0,.12,.46,.19,8)
    t('bell',0,1.47,0,.41,.028,half)
    c('rivet',0,1.69,0,.04,.11,.13,8)
  },
  hoodedBrazier({c,t,b}) {
    c('web',0,.58,0,.33,.54,1.16,8)
    c('flame',0,1.23,0,.43,.24,.51)
    for(const y of [1,1.5]) t('steel',0,y,0,.46,.06,half)
    b('bell',0,1.7,-.27,1,.09,.71,-.38)
  },
  raceDial(g) {
    g.b('pitwood',0,.1,0,1.86,.2,1.86)
    for(const r of [.42,.63,.81]) g.t('lip',0,.22,0,r,.027,half)
    for(let i=0;i<8;i++) g.b(i%2?'warning':'chalk',.67*Math.cos(i*Math.PI/4),.27,.67*Math.sin(i*Math.PI/4),.14,.09,.14)
  },
  brassTickets({b,c}) {
    b('pitwood',0,.08,0,1.2,.16,.58)
    for(let i=-2;i<=2;i++){
      b('lip',i*.21,.18,0,.18,.06,.41)
      c('coal',i*.21,.22,.09,.035,.035,.01)
    }
  },
  bunkChest({b,t}) {
    b('pitwood',0,.41,0,1.51,.82,.91)
    for(const x of sides) b('bell',x*.53,.42,0,.11,.87,.97)
    t('lip',0,.54,.5,.1,.04)
  },
  faultModel({b}) {
    for(let i=-2;i<=2;i++) for(const s of sides)
      b(['shale','salt','coal','oxide','gneiss'][i+2],s*.46,.58+i*.18+s*.1,0,.9,.18,.95,0,0,.17)
  },
  watchRack({b,r,t}){
    b('pitwood',0,.11,0,2.1,.22,.63)
    for(const s of sides)b('steel',s*.94,.86,0,.13,1.71,.37)
    b('bell',0,1.29,-.07,2,.14,.16)
    for(const x of [-.57,0,.57]){
      b('bunk',x,.49,.17,.19,.64,.21,-.11)
      b('web',x,.89,.13,.25,.29,.23)
      t('lip',x+.12,.83,.22,.086,.019)
      for(const s of sides)r('steel',[x+.058*s,.93,.13],[x+.058*s,1.94,.13],.05)
    }
  },
  tollBarrier({b,c,t}){
    c('web',0,.67,0,.14,.22,1.34,8)
    t('lip',0,1.28,.16,.22,.067)
    b('steel',0,2.47,0,.22,2.76,.19)
    for(let j=0;j<6;j++)b(j%2?'warning':'salt',0,1.55+j*.41,.106,.23,.39,.034)
    c('flame',0,3.94,0,.11,.17,.22)
  },
  tollBooth(g){
    g.b('shale',0,.71,0,2.3,1.42,1.92)
    g.b('oxide',0,3.23,0,2.85,.22,2.51,.055)
    for(const x of sides)for(const z of sides)g.b('web',x,2.29,z*.83,.17,1.74,.17)
    g.b('sootGlass',0,2.36,-.79,1.9,1.67,.12)
    g.b('bell',0,1.42,.97,2.29,.13,.71)
    prop(g,'tariffLedger',0,1.49,1,.74)
    prop(g,'pitLamp',-.68,1.49,.94,.74)
  },
  ballastStop({b,r}) {
    b('warning',0,.87,0,2.6,.21,.34)
    for(const x of sides) {
      r('web',[x*.9,0,-.82],[x*.9,.87,0],.105)
      b('steel',x*.9,.45,0,.19,.9,.23)
      b('chalk',x*.9,.87,.18,.38,.19,.04)
    }
  }
}

// 窟壁石窗与升降机来自同一套矿城铸件。石窗原点在后缘，石壁原点在顶面前缘。
export const mineFinish = {
  lichenRock:'blackwellDampFoot',
  zincRoof:'mornhallRoofCage',stone:'mornhallFloorShale',kalmorFloorPlate:'rivetSteel',
  ochreCliff:'strataRock',moss:'blackwellShale'
}

export function foundry(g,id,x,y,z,w,h,d,yaw=0){
  g.detail(id,{x,y,z,w,h,d,yaw,remap:mineFinish},()=>{
    if(id.startsWith('arch.liftShaft.')){
      for(const i of sides)for(const j of sides){
        const a=i*w*.43,b=j*d*.43
        g.b('cageSkin',a,h/2,b,.22,h,.22)
        for(let v=0;v<h-2;v+=3)g.r('web',[a,v,b],[-a,v+3,b],.066)
      }
      g.b('steel',0,h-.15,0,w,.3,d)
    }else if(id.startsWith('arch.cliffDwelling.')){
      g.b('stratum',0,h/2,.4,w,h,.8)
      for(let j=-w/2+1;j<w/2;j+=2)g.b('flame',j,h*.58,.84,1.1,1.6,.08)
    }else if(id.includes('cliffFace')){
      g.b('oreSeam',0,-h*.5,-d*.5,w,h,d)
    }else g.c('stratum',0,h/2,0,w*.1,w*.45,h,6)
  })
}

// 成列铆钉、错位绞索和铜接箍让地下冷光在小尺寸下仍有落点。
export function girder(g,a,b,width=.14){
  g.r('cageSkin',a,b,width)
  for(const p of [a,b])g.b('bell',...p,width*2.4,width*2.4,width*2.4)
}

export function seam(g,x,y,z,w,h,angle=0){
  g.at(x,y,z,()=>{
    const ends=[]
    for(let i=0;i<=6;i++){
      const p=[w*(i/6-.5),h*(.12*i+.12*Math.sin(i*2.6)),.06*Math.cos(i*3)]
      if(i){
        g.r('oreSeam',ends.at(-1),p,.17)
        if(i!==4)g.r('vein',ends.at(-1).map((v,j)=>j===2?v+.15:v),[p[0],p[1],p[2]+.16],.035)
      }
      if(i===2||i===5)g.r('oxide',p,[p[0]-.3,p[1]+.76,.1],.074)
      ends.push(p)
    }
  },angle)
}
