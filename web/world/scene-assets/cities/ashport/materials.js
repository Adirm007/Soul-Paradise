import {getLightingPreset} from '../../city-kit-base.js'

// 使用 P1 的离散纹理、凹凸与气候响应，染色随顶点或实例进入同一材质批。
export const materials = Object.freeze({
  cliff:['granite',0x9bafbd], salt:['weatheredStone',0xcddeea], night:['basalt',0x575a86],
  tar:['soot',0x73899c], rivet:['iron',0x9fb8c5], rusted:['rust',0xeab49c],
  deck:['wood',0xd2bca6], pitch:['darkWood',0x8595ac], hemp:['thatch',0xe6d2ae],
  sail:['velvet',0xdde2d3], signal:['velvet',0xc8452f], indigo:['velvet',0x1c4565],
  jade:['copperPatina',0x72d8ce], beacon:['daylight',0xccefff], surf:['glass',0x88e2ec],
  bluewater:['water',0x224c63], brasswork:['brass',0xfed794], reef:['plaster',0xb8cfdb],
  cod:['crystal',0xa4ccd6], shingle:['slate',0x6b9ab4], amber:['light',0xfbb976],
  kelp:['moss',0x67a380], coral:['velvet',0xf28561], fog:['glass',0xd8f4ff]
})
const phases = {
  dawn:['dawn',{sky:0xd3ac92,key:0xffdbab,dir:[.8,.24,.52],fog:0xa3aeb2,fogNear:12,fogFar:82}],
  day:['noon',{sky:0x8caec0,key:0xe5f3f7,ambient:0x92a9bc,dir:[.2,.86,-.46],fog:0x92b2c1,fogFar:104,keyIntensity:1.24}],
  dusk:['dusk',{sky:0xb26158,ambient:0x434e68,key:0xff9866,dir:[-.9,.26,.35],fog:0x655463,fogNear:13,fogFar:72,lampBoost:.86}],
  night:['cityNight',{sky:0x09132a,fog:0x09172c,fogNear:12,fogFar:75,ambient:0x284061,key:0x86cbea,lampBoost:1.32}]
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
  return {...getLightingPreset(base),...adjust,id:'ashport.'+base,...(fog?{fogNear:6,fogFar:48}:{})}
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
  return (ctx.hookId??ctx.id).replace(/^(?:mdl\.)?ashport\.(?:b\.)?/,'').replace(/\.i\.main$/,'')
}
