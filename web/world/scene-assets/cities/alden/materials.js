import {getLightingPreset} from '../../city-kit-base.js'

// 使用 P1 的离散纹理、凹凸与气候响应，染色随顶点或实例进入同一材质批。
export const materials = Object.freeze({
  chalk:['marble',0xfff9f4], honey:['sandstone',0xffeac9], ashlar:['stone',0xe5d6c6],
  butter:['plaster',0xffedbc], russet:['brick',0xe7ad94], wine:['velvet',0x812643],
  harvest:['thatch',0xffe08c], linen:['velvet',0xffe9c4], patina:['copperPatina',0xb2dbc7],
  gilt:['gold',0xffe49a], plum:['slate',0xc293a9], ink:['darkWood',0x947983],
  oak:['wood',0xffd4ab], olive:['leaf',0xc9b354], berry:['velvet',0xbf3946],
  sky:['glass',0xb0d8ed], sun:['light',0xffe69c], saffron:['velvet',0xebad40],
  ironwork:['iron',0x908088], oldRail:['rust',0xbf998b], sootTile:['wetCobble',0x746981]
})
const phases = {
  dawn:['dawn',{sky:0xffcf92,key:0xffd898,dir:[.78,.39,.47],fog:0xdab59a,fogFar:93}],
  day:['noon',{sky:0xace2ff,key:0xfff4cc,keyIntensity:1.57,dir:[.04,.99,.08],fog:0xffedce,fogFar:125,shaft:true}],
  dusk:['dusk',{sky:0xdc8359,ambient:0x76526a,key:0xffae62,dir:[-.84,.25,.49],fog:0x995e51,lampBoost:.72}],
  night:['cityNight',{sky:0x212036,fog:0x211d38,ambient:0x41405e,key:0x839dc9,lampBoost:1.21}]
}
export function lightingPreset(timeOfDay,ctx={}) {
  const hour=ctx.localHour??(ctx.localMinuteOfDay!=null?ctx.localMinuteOfDay/60:undefined)
  if(timeOfDay==='eternal'||ctx.light==='eternal')return getLightingPreset('eternalNight')
  if(hour!=null && (timeOfDay==='day'||timeOfDay==null))timeOfDay=hour
  const phase=typeof timeOfDay==='number'
    ? timeOfDay<6||timeOfDay>=18?'night':timeOfDay<8?'dawn':timeOfDay>=16?'dusk':'day'
    : ({noon:'day',morning:'dawn',evening:'dusk',cityNight:'night',daytime:'day'})[timeOfDay]??timeOfDay
  if (phase==='eternalNight'||ctx.eternalNight) return getLightingPreset('eternalNight')
  const [base,adjust]=phases[phase]??phases.day
  const fog=/fog|mist|雾/.test(ctx.weather?.kind??ctx.weather)
  return {...getLightingPreset(base),...adjust,id:'alden.'+base,...(fog?{fogNear:10,fogFar:62}:{})}
}
export const sides=[-1,1], tau=2*Math.PI
export function studio(k,ctx={}) {
  const lod=ctx.lod??k.lod??2
  const base=m=>materials[m]?.[0]??m, dye=m=>materials[m]?.[1]??0xffffff
  const b=(m,x,y,z,w,h,d,rx=0,ry=0,rz=0)=>k.box(base(m),x,y,z,w,h,d,rx,ry,rz,dye(m))
  const c=(m,x,y,z,t,a,h,n=12)=>k.cylinder(base(m),x,y,z,t,a,h,n,dye(m))
  const s=(m,x,y,z,w,h=w,d=w)=>k.ball(base(m),x,y,z,w,h,d,dye(m))
  const o=(m,x,y,z,r,t,rx=0,ry=0,rz=0)=>k.ring(base(m),x,y,z,r,t,rx,ry,rz,dye(m))
  const r=(m,a,e,width)=>k.rod(base(m),a,e,width,dye(m))
  const at=(x,y,z,draw,yaw=0,scale=1)=>k.withTransform({x,y,z,yaw,scale},draw)
  const light=(id,position,color,intensity,distance,pulse=0,frequency=1)=>{
    const register=typeof ctx.light==='function'?ctx.light:ctx.addLight
    if (lod && ctx.lightsOn!==false && typeof register==='function')
      register({id,position,color,intensity,distance,pulse,frequency})
  }
  return {b,c,s,o,r,at,light,lod}
}

// 动件的局部原点由外层挂点定位。静帧与减弱动态模式也有同一套几何。
export function motion(k,ctx,id,pivot,draw,update) {
  if(typeof ctx.motion==='function' && !ctx.reducedMotion && (ctx.lod??k.lod)!==0) {
    ctx.motion({id,pivot,draw:q=>draw(q,0),update})
  } else {
    const [x,y,z]=pivot
    k.withTransform({x,y,z},()=>draw(k,ctx.seconds??0))
  }
}
export function slug(ctx) {
  return (ctx.hookId??ctx.id).replace(/^(?:mdl\.)?alden\.(?:b\.)?/,'').replace(/\.i\.main$/,'')
}
