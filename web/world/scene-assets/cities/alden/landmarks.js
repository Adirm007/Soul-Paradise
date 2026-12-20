import {studio, sides, tau, motion, slug} from './materials.js'

const {cos,sin,PI}=Math
const upright=PI/2

// 日冕花窗。内外各一圈铅条，彩瓣交替向外仰。
export function corona(k,ctx,x,y,z,size=1) {
  const {at,b,o,s,r,lod}=studio(k,ctx)
  at(x,y,z,()=>{
    o('chalk',0,0,0,1.08,.12)
    o('gilt',0,0,.1,.97,.042)
    s('sun',0,0,0,.94,.94,.06)
    for(let i=0;i<12;i++) {
      const a=tau*i/12, u=cos(a),v=sin(a)
      b(i%2?'stainedGlass':'sky',u*.63,v*.63,.1,.55,.23,.09,0,0,a)
      if(lod) {
        o('bronze',u*.69,v*.69,.17,.155,.018)
        r('ink',[u*.29,v*.29,.14],[u*.95,v*.95,.14],.019)
      }
    }
    o('gilt',0,0,.18,.32,.046)
    s('sun',0,0,.2,.25,.25,.08)
  },0,size)
}

function belfry(k,ctx) {
  const {b,c,r,o,s,lod}=studio(k,ctx)
  b('chalk',0,6.3,0,3.25,12.6,3.25)
  for(const x of sides) for(const z of sides) {
    b('honey',x*1.43,7,z*1.43,.64,14,.64)
    c('chalk',x*1.43,14.9,z*1.43,.04,.45,2,6)
    c('chalk',x*1.12,14.65,z*1.12,.19,.28,4)
    if(lod) s('gilt',x*1.43,15.9,z*1.43,.12)
  }
  for(const y of [1,5.4,10.5,12.6,16.5]) {
    b('ashlar',0,y,0,3.7,.36,3.7)
    b('gilt',0,y+.23,0,3.55,.085,3.55)
  }
  for(const sign of sides) for(const y of [3.3,8.2]) {
    b('ink',0,y,1.64*sign,1.65,3.2,.09)
    for(const x of [-.5,0,.5]) {
      b('sky',x,y,1.7*sign,.38,3,.07)
      c('chalk',x,y+1.8,1.72*sign,0,.3,.69,4)
    }
  }
  c('bronze',0,15,0,.47,.86,1.63)
  c('gilt',0,14.19,0,.86,1.05,.2)
  s('ink',0,14,0,.19)
  c('patina',0,20.8,0,.06,1.97,8.2,8)
  for(let i=0;i<8;i++) {
    const a=tau*i/8
    r(i%2?'gilt':'chalk',[1.97*cos(a),16.65,1.97*sin(a)],[0,25,0],.069)
  }
  s('gilt',0,25,0,.24)
  o('gilt',0,25.92,0,.54,.07)
  r('gilt',[0,25,0],[0,26.93,0],.065)
}

// 扶壁越过侧廊托在高窗下，后殿用半圆列柱收束。
function cathedral(k,ctx) {
  const {b,c,o,r,s,at,lod}=studio(k,ctx)
  k.contact(0,0,-9,21,20)
  b('chalk',0,5.82,-8,9.5,11.64,16)
  b('chalk',0,2.57,-8.5,16,5.14,14)
  c('chalk',0,4.6,-15,4.53,4.53,9.2,16)
  c('patina',0,10.08,-15,.65,4.9,1.77,16)
  for(const sign of sides) {
    at(sign*6.17,0,-2.1,()=>belfry(k,ctx))
    b('plum',sign*2.33,13.2,-8,5.86,.44,16.55,0,0,-sign*.63)
    b('patina',sign*6.25,5.9,-8.5,4.3,.32,14.6,0,0,-sign*.44)
    for(let i=0;i<5;i++) {
      const z=-3-i*2.83
      b('ashlar',sign*8.45,3.5,z,1.1,7,.87)
      c('chalk',sign*8.45,8,z,.09,.72,2.1,4)
      r('chalk',[sign*8.45,6.5,z],[sign*4.75,10.7,z],.31)
      r('honey',[sign*8.4,5.2,z],[sign*4.7,9.5,z],.17)
      b('stainedGlass',sign*4.81,9.1,z-1,.13,3.47,1.15)
      if(lod) {
        b('gilt',sign*4.89,9.14,z-1,.05,3.44,.07)
        b('ink',sign*8.03,2.89,z-1,.08,3.13,1.23)
        for(let j=-1;j<=1;j++) b(j?'sky':'stainedGlass',sign*8.09,2.85,z-1+j*.4,.06,3,.34)
      }
    }
    for(let i=0;i<3;i++) {
      const x=sign*(2.12+.39*i)
      c('chalk',x,2.45,.12,.17,.26,4.9)
      r('gilt',[x,4.9,.12],[0,6.5+i*.38,.12],.105)
    }
    b('oak',sign*.97,2.26,.055,1.92,4.52,.11)
    for(const y of [1,3.5]) b('bronze',sign*.98,y,.13,1.9,.2,.1)
    o('gilt',sign*.26,2,.25,.17,.039)
  }
  for(let j=0;j<16;j++) {
    const width=9.5*(16-j)/16
    b('chalk',0,11.64+(j+.5)*.21,-8,width,.214,16)
  }
  for(const u of sides){
    r('gilt',[u*4.86,11.67,.32],[0,15.19,.32],.115)
    r('gilt',[u*4.86,11.67,-16.32],[0,15.19,-16.32],.115)
  }
  o('gilt',0,13.34,.15,.61,.087)
  s('sun',0,13.33,.17,.39,.39,.093)
  corona(k,ctx,0,9.7,.08,2.41)
  for(let i=0;i<16;i++) {
    const a=i*tau/16,x=cos(a),z=sin(a)
    r('gilt',[4.28*x,14.3,-9+4.28*z],[3.09*x,17.26,-9+3.09*z],.087)
    r('gilt',[3.09*x,17.26,-9+3.09*z],[0,18.57,-9],.077)
    s('sun',4.28*x,14.3,-9+4.28*z,.13)
  }
  c('chalk',0,13.4,-9,4.3,4.55,1.93,16)
  k.vault('glass',0,14.3,-9,4.29,4.28)
  k.vault('stainedGlass',0,14.3,-9,4,3.6)
  o('gilt',0,14.3,-9,4.29,.17,upright)
  c('gilt',0,19.5,-9,.05,.83,2.23,8)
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
        s('sky',x*4.01,1.18,z*4.01,.16,.08,.16)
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
    s('sun',0,5.72,-3.87,.27)
    const hour=ctx.localHour??(typeof ctx.timeOfDay==='number'?ctx.timeOfDay:({dawn:6.5,dusk:17.5,day:12,noon:12})[ctx.timeOfDay])
    if(hour>=6 && hour<18 && !ctx.eternalNight && ctx.timeOfDay!=='eternal') {
      const t=(hour-12)*PI/12, a=Math.atan2(.67*sin(t),cos(t))
      b('ink',2.31*sin(a),1.149,-2.31*cos(a),.13,.038,4.62,0,-a)
    }
  })
  k.contact(0,0,-7,15,15)
}

function windmill(k,ctx) {
  const {b,c,r,o,at,lod}=studio(k,ctx)
  at(0,0,-5,()=>{
    c('ashlar',0,1.25,0,4.5,5,2.5,12)
    c('butter',0,7.1,0,2.62,4.52,9.2,12)
    c('plum',0,13.5,0,.42,3.53,3.9,12)
    for(const y of [3,6.1,9,11.68]) o('oak',0,y,0,4.5-(y-2.5)*.2,.17,upright)
    for(let i=0;i<12;i++) {
      const a=i*tau/12,x=sin(a),z=cos(a)
      r('oak',[x*4.55,2.5,z*4.55],[x*2.7,11.7,z*2.7],.14)
      if(lod) {
        r('ink',[x*4.1,4.63,z*4.1],[x*5.17,6.03,z*5.17],.099)
        b('oak',x*4.46,6.04,z*4.46,2.46,.17,1.59,0,a)
        b('oak',x*5.1,6.6,z*5.1,.11,1.1,.11)
        b('sky',x*3.5,7.91,z*3.5,1,1.62,.12,0,a)
      }
    }
    o('ink',0,7.1,0,5.1,.075,upright)
    r('ironwork',[0,11,0],[0,11,5.86],.46)
    b('oak',0,1.5,4.91,2,3,.25)
  })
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

export function steam(k,ctx,id,pivot) {
  if(!(ctx.lod??k.lod??2))return
  for(let i=0;i<3;i++) {
    const drift=(t)=>((t*.24+i/3)%1)
    const puff=(q,t)=>{
      const {s}=studio(q,ctx)
      const a=drift(t)
      if(typeof ctx.motion==='function' && !ctx.reducedMotion) s('glass',0,0,0,.56,.66,.52)
      else s('glass',a*.97,a*3.5,.27*sin(a*tau),.57,.66,.52)
    }
    motion(k,ctx,id+i,pivot,puff,(g,t)=>{
      const a=drift(t), wind=Number.isFinite(ctx.weather?.windX)?ctx.weather.windX:.6
      g.position.set(pivot[0]+a*wind*1.64,pivot[1]+3.5*a,pivot[2]+.27*sin(a*tau))
      g.scale.setScalar(Math.max(.001,sin(a*PI)*(.54+1.14*a)))
    })
  }
}

function flour(k,ctx) {
  const {b,c,r,s,o,lod}=studio(k,ctx)
  b('russet',0,3.3,-6,12,6.6,12)
  for(let i=0;i<4;i++) {
    const z=-1.5-i*3
    b('ink',0,6.99,z-1.41,12,.82,.24)
    b('sky',0,7.39,z-1.26,12,1.6,.14,.18)
    b('plum',0,7.39,z+.08,12.8,.23,3.34,.52)
    for(const u of sides) b('ironwork',u*6,3.65,z,.39,7.3,.36)
  }
  for(const u of sides) {
    b('ink',u*4,3.6,.08,3.12,4.9,.12)
    for(let i=0;i<4;i++) b('sky',u*4-.98+i*.66,3.63,.17,.58,4.7,.14)
    c('russet',u*4.4,11.75,-9,.78,1.25,9.3,12)
    for(let j=0;j<5;j++) c('ironwork',u*4.4,10+j*1.53,-9,1.15-j*.085,1.15-j*.085,.19)
    steam(k,ctx,'chimney'+u,[u*4.4,16.38,-9])
    c('copper',u*7.63,3.8,-6,1.46,1.46,6)
    s('copper',u*7.63,6.62,-6,1.46,.86,1.46)
    for(const y of [1,3,5]) o('ironwork',u*7.63,y,-6,1.48,.1,upright)
    if(lod) for(const z of [-6.9,-5.1]) {
      r('ironwork',[u*7.64,0,z],[u*7.64,1,z],.17)
      r('bronze',[u*7.64,7,z],[u*4.9,9,z],.15)
    }
  }
  b('oak',0,2,.08,3.43,4,.14)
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
  for(let i=0;i<17;i++) {
    const a=i*PI/16
    b('ashlar',3.17*cos(a),4.84+3.17*sin(a),-2,1.02,.69,4.26,0,0,a)
  }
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
export function build(k,ctx) {return builders[slug(ctx)](k,ctx)}
