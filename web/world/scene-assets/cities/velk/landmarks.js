import {emitLight,studio,around,sides,tau,localHour,lightingPreset,motion} from './materials.js'
import {put,pipe,icicles,plume} from './props.js'

function whiteFurnace(k,ctx) {
  const z=-9,hot=ctx.heatOn!==false
  k.contact(0,0,z,16,15)
  // 铸岩井座、白瓷保温鼓、上下两圈分水器和浮动排汽冠
  for(const [m,y,a,b,h] of [
    ['underIce',.8,6.2,7.6,1.6],['hoist',2,5.5,6.2,.8],['enamel',6.2,5.2,5.2,7.6],
    ['feed',10.6,4.1,5.3,1.2],['enamel',13,3.6,4,3.6],['hoist',15,3.85,3.65,.42],
    ['feed',16,1.95,3.8,1.6],['enamel',17.7,1.76,1.88,2.1],['hoist',18.8,2,2,.26]
  ]) k.cylinder(m,0,y,z,a,b,h,24)
  k.cylinder(hot?'daylight':'hoist',0,18.96,z,1.74,1.74,.12,24)
  for(const y of [3,5.5,8.7,9.7,12,14.4]) k.ring(y===5.5?'returnPipe':'feed',0,y,z,y<10?5.28:4-(y-11)*.1,y===5.5? .37:.18,tau/4)
  around(16,(x,d,a,i)=>{
    k.at(0,0,z,()=>{
      k.box('hoist',0,6,5.18,.32,8.1,.36)
      k.box(hot?'lampwick':'floe',.79,7.1,5.14,.78,2.18,.21)
      if(k.lod)for(const y of [3,5.5,8.7,9.7])k.ball('brass',0,y,5.59,.15,.15,.15)
      if(i%2===0) {
        k.rod('feed',[0,15,3.76],[0,17.7,1.92],.21)
        k.cylinder('feed',0,13.4,4.37,.23,.23,4.8,8)
        k.cylinder('hoist',0,15.81,4.37,.34,.36,.21,8)
        if(hot)k.ball('steam',0,16.2,4.37,.32,.47,.31)
      }
      if(i%2 && i!==1 && i!==15) {
        pipe(k,[0,1,6.72],[0,7,6.72],.41)
        pipe(k,[0,7,6.72],[0,9,5.31],.41)
        k.box('underIce',0,1,6.41,1.5,2,1.77)
      }
    },a)
  })
  for(const s of sides){
    pipe(k,[s*4,4.65,z],[s*8.24,4.65,z],.73)
    pipe(k,[s*8.24,-1,z],[s*8.24,13.5,z],.73)
    pipe(k,[s*8.24,13.5,z],[s*8.24,16,-17.1],.73)
    pipe(k,[s*6.2,.45,z],[s*6.2,.45,-1.2],.47,'returnPipe')
    k.box('hoist',s*1.4,1.72,-1.31,.51,3.44,1.4)
    put(k,'pressure',s*2.89,2.36,-2.09,1.8)
    put(k,'lamp',s*1.42,3.46,-1.26)
  }
  k.box('hoist',0,1.61,-1.55,2.8,3.22,.58)
  k.box('feed',0,3.23,-1.21,3.34,.27,1.2)
  k.box('oxblood',0,1.36,-1.22,2.2,2.72,.16)
  k.rod('feed',[0,5.32,-4],[0,5.32,-1.87],.67)
  put(k,'handwheel',0,3.79,-1.32,2.85)
  put(k,'sunSeal',0,11.45,-4.86,1.73)
  if(hot) {
    plume(k,ctx,'column',0,19,z,3.4)
    for(const s of sides)plume(k,ctx,'waste'+s,s*4.37,15.9,z,1.1)
    emitLight(ctx,{id:'whiteHearth',position:[0,6,-2.4],color:0xffc077,intensity:7,distance:9,pulse:.18,frequency:2.1})
  }
}

function cableStation(k,ctx) {
  k.box('underIce',0,-1,-8,19,2,16)
  k.box('barkSeal',0,-.1,-7,18.6,.2,14)
  for(const s of sides) {
    // 两座 X 形塔脚穿入倒挂的三角承架
    for(const z of [-2,-13.4]) {
      k.box('hoist',s*7.7,3,z,.55,18,.55)
      k.rod('hoist',[s*7.7,-6,z],[s*2.7,-1,z],.29)
      k.box('feed',s*7.7,.4,z,.97,.82,.97)
      for(let i=0;i<4;i++){
        k.rod('hoist',[s*7.7,3*i,z],[s*5.6,3*i+3,z],.14)
        k.rod('hoist',[s*5.6,3*i,z],[s*7.7,3*i+3,z],.14)
      }
      k.box('hoist',s*5.6,6,z,.43,12,.43)
      k.box('hoist',0,11.66,z,16.8,.67,.7)
      k.box('bank',0,12.1,z,17,.27,.85)
    }
    k.box('hoist',s*6.6,11.43,-7.7,2.7,.77,13.3)
    k.box('blueRoof',s*6.6,11.9,-7.7,3.19,.19,13.5)
    k.box('oxblood',s*6.56,1.87,-6.74,3.8,3.74,6.6)
    k.box('blueRoof',s*6.56,3.88,-6.74,4.4,.39,7)
    k.box('lampwick',s*6.56,2,-3.36,2.46,1.28,.14)
    for(let i=-1;i<=1;i++)k.box('hoist',s*6.56+i*.62,2,-3.25,.09,1.43,.14)
    put(k,'cableReel',s*6.56,.26,-1.67,1.7)
    put(k,'bell',s*4.8,9.29,-1.77,2)
    k.rod('feed',[s*4.8,10.84,-1.77],[s*4.8,11.54,-1.77],.095)
    put(k,'brake',s*3.89,0,-2)
  }
  icicles(k,0,11.42,-1.65,16,27)
  for(const s of sides) {
    const x=s*1.48
    for(const z of [-2,-13.4]){
      put(k,'cableReel',x,8.61,z,1.65,tau/4)
      k.box('hoist',x,10.56,z,.35,2.1,.4)
    }
    k.rod('hoist',[x,9.09,-.36],[x,9.09,-17.74],.146)
    k.rod('rime',[x,9.2,-.36],[x,9.2,-17.74],.087)
  }
  const h=localHour(ctx.timeOfDay,ctx)
  const running=ctx.cableRunning??(h>=10 && h<22 && !['storm','blizzard'].includes(ctx.weather?.kind??ctx.weather))
  const drawBasket=s=>{
    for(const d of sides) {
      s.box('feed',d*1.48,0,0,.48,.54,1.42)
      for(const e of sides)s.rod('hoist',[d*1.48,0,0],[d*1.91,-2.17,e*1.27],.103)
      s.box('hoist',0,d*1.45-3.59,0,4.36,.24,3.07)
      s.box('oxblood',0,-4.36,d*1.39,4.05,1,.15)
      for(const e of sides)s.box('feed',d*1.95,-3.5,e*1.32,.15,2.7,.15)
      s.box('floe',d*2,-3.13,0,.07,1.51,2.7)
    }
    s.box('bank',0,-1.95,0,4.17,.17,2.92)
    put(s,'postBag',-1,-4.87,0,1.54)
    put(s,'soulRack',.78,-4.87,0)
    put(s,'lamp',0,-4.45,1.5,.75)
  }
  if(running && k.lod>=2) motion(k,ctx,'basket',[0,9.08,-8.52],drawBasket,t=>({z:5.26*Math.sin(.26*t)}))
  else k.at(0,9.08,-8.52+(running?0:5.26),()=>drawBasket(k))
  k.contact(0,0,-8,18,15)
}

function gallery(k) {
  // X 桥面，中央梯口向 +Z 敞开。铆钉板穿接抛物线下弦与上拱。
  k.box('hoist',0,-.31,-4,19.9,.5,8)
  for(let i=0;i<40;i++)k.box('barkSeal',i*.5-9.75,-.06,-4,.477,.12,7.93)
  for(const z of [-.29,-7.71]) {
    for(const s of sides){
      k.box('underIce',s*9,-3.8,z,1.8,8.2,1.55)
      k.box('hoist',s*9,2.6,z,.44,6,.5)
      k.rod('hoist',[s*9,5.63,z],[s*9,5.63,-4],.21)
      put(k,'lamp',s*9,5.64,z,1.34)
    }
    const span=x=>1-x*x/81
    for(let i=-9;i<9;i++){
      k.rod('hoist',[i,-5+4.45*span(i),z],[i+1,-5+4.45*span(i+1),z],.22)
      k.rod('feed',[i,-.29,z],[i+1,-5+4.45*span(i+1),z],.094)
      k.rod('hoist',[i,5.36-2.5*span(i),z],[i+1,5.36-2.5*span(i+1),z],.12)
      if(z>-1 && i>=-2 && i<2) continue
      k.box('hoist',i,.54,z,.093,1.08,.1)
      k.box('rime',i+.5,1.09,z,1.01,.12,.16)
      if(i%2===0)k.rod('hoist',[i,.92,z],[i,5.36-2.5*span(i),z],.051)
      if(k.lod)k.ring('feed',i+.5,.61,z,.38,.034)
    }
    pipe(k,[-9.7,-.57,z],[9.7,-.57,z],.275,z<-1?'returnPipe':'feed')
    icicles(k,0,-.68,z,18,31)
  }
  for(const s of sides) k.rod('hoist',[s*9,5.63,-7.71],[s*9,5.63,-.29],.18)
}

function seats(k,ctx){
  const beam=lightingPreset(ctx.timeOfDay,ctx).shaft
  k.cylinder('underIce',0,-.166,-8,7.72,7.98,.33,32)
  for(const r of [1.4,4.65,7.34])k.ring('feed',0,0,-8,r,.045,tau/4)
  around(16,(x,d,a,i)=>{
    k.at(0,0,-8,()=>{
      k.box('brass',0,.012,3,.072,.024,2.59)
      if(i%4===0)return
      for(const p of sides)k.box('hoist',p*.76,.29,5.93,.11,.58,.64)
      for(let j=-1;j<=1;j++)k.box('barkSeal',0,.59,5.93+j*.26,2.04,.13,.24)
      pipe(k,[-1.19,.89,6.39],[1.19,.89,6.39],.13)
      if(beam && i%2) {
        k.cylinder('barkSeal',.32,.5,4.13,.39,.39,.12)
        for(const p of sides) k.box('hoist',.32+p*.25,.24,4.13,.1,.48,.34)
      }
    },a)
  })
  if(beam) {
    // 留出透明中心和人物剪影。外圈低密度剖光线与向下飘动的冰尘分层。
    motion(k,ctx,'shaft',[0,0,-8],s=>{
      s.cylinder('steam',0,23.55,0,2.83,3.13,47,24)
      around(22,(x,z,a,i)=>s.rod('steam',[x*3.1,.08,z*3.1],[x*2.84,47,z*2.84],i%3? .025:.065))
      if(k.lod===2)around(47,(x,z,a,i)=>s.ball('daylight',x*(1+i%3),.3+(i*3.47)%19,z*(1+i%3),.036,.062,.037))
    },t=>({yaw:t*.031}))
    emitLight(ctx,{id:'noon',position:[0,5,-8],color:0xfff8df,intensity:21,distance:10,pulse:0,frequency:0})
  }
}

export const landmarks={central_furnace:whiteFurnace,cable_station:cableStation,iron_gallery_bridge:gallery,sunbench_ring:seats}
export function build(k,ctx) {
  landmarks[ctx.id.split('.').at(-1)](studio(k,ctx),ctx)
}
