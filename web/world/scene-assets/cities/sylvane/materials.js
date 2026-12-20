import { getLightingPreset } from '../../city-kit-base.js'

const dyes={
  heart:['cedarWood',0xffdda2], spur:['wood',0xf8c497], peel:['bark',0xcab9a3],
  tar:['darkWood',0x918e98], cane:['bamboo',0xffdfad], knot:['thatch',0xedcb98],
  sap:['water',0x68ef98], crown:['leaf',0xb2e391], shade:['moss',0x82a8ab],
  bog:['mud',0x8a9884], pool:['glass',0x549576], flask:['glass',0x9dfafa],
  verdigris:['copperPatina',0x9ef2bc], wire:['brass',0xffdc94], kettle:['copper',0xffbb8c],
  chain:['iron',0xa4beb7], orchid:['velvet',0xd187af], cream:['velvet',0xffefbf],
  oath:['parchment',0xf3d388], dawnleaf:['leaf',0xfffe91], bloom:['crystal',0xd0ffae]
}
const times={
  dawn:{key:0xffcf92,keyIntensity:.86,ambient:0x78957e,fog:0x68887e,dir:[.78,.37,.36],lampBoost:.62,spot:0xffdc91},
  noon:{key:0xeaffb4,keyIntensity:1.28,ambientIntensity:.76,fogFar:92,lampBoost:.26,spot:0xebff9b},
  dusk:{key:0xff994a,keyIntensity:.78,dir:[-.82,.29,.37],sky:0x84514c,fog:0x745558,lampBoost:.95,spot:0xff974c},
  night:{sky:0x10182b,fog:0x172b32,key:0x6b93b3,keyIntensity:.33,ambient:0x345658,ambientIntensity:.48,lampBoost:1.28,spot:0x92dcbc}
}
const floor=/\.(mire_edge|root_quarter|whisper_hollows?|sawmill_clearing|moth_lodge|root_\w+|mire_watch|winch_station)(\.|$)/
export function lightingPreset(time,ctx={}) {
  if (typeof time==='object' && time) return lightingPreset(time.timeOfDay,time)
  const clock=ctx.localMinuteOfDay??ctx.localMinute
  const hour=typeof time==='number'?time:ctx.localHour??(clock!=null?clock/60:null)
  const scheduled=hour==null?null:hour<6||hour>=20?'night':hour<9?'dawn':hour<17?'noon':'dusk'
  const named=({morning:'dawn',day:'noon',cityNight:'night',evening:'dusk'})[time]??time
  const period=Object.hasOwn(times,named)?named:scheduled??'noon'
  const low=ctx.level===0 || floor.test(ctx.id) || floor.test(ctx.districtId??ctx.district)
  return {...getLightingPreset('sylvaneCanopyDapple'),...(times[period]??times.noon),low,
    ...(low?{fog:0x172c27,fogNear:7,fogFar:41,ambient:0x42635a,keyIntensity:.19,lampBoost:1.14,spot:0x69eb9b}:{})}
}

// 保留 P1 的纹理、法线与干湿响应。染色进入 instanceColor 或合批顶点色。
export const materials = Object.freeze(Object.fromEntries(
  Object.entries(dyes).map(([name,[base,tint]]) => [name,{base,tint}])
))

export const sides = [-1,1]
export const tau = Math.PI * 2
export function repeat(n,draw) {
  for (let i=0;i<n;i++) draw(i,i*tau/n)
}
export function paint(k,ctx={}) {
  const lod = ctx.lod ?? k.lod ?? 2
  const phase = lightingPreset(ctx.timeOfDay,ctx)
  const m = name => materials[name] ?? {base:name}
  function box(name,x,y,z,w,h,d,rx=0,ry=0,rz=0,tint=m(name).tint) {
    k.box(m(name).base,x,y,z,w,h,d,rx,ry,rz,tint)
  }
  function ball(name,x,y,z,w,h,d,tint=m(name).tint) {
    k.ball(m(name).base,x,y,z,w,h,d,tint)
  }
  function cyl(name,x,y,z,top,bottom,h,n=12,tint=m(name).tint) {
    k.cylinder(m(name).base,x,y,z,top,bottom,h,n,tint)
  }
  function ring(name,x,y,z,r,t,rx=0,ry=0,rz=0) {
    k.ring(m(name).base,x,y,z,r,t,rx,ry,rz,m(name).tint)
  }
  function rod(name,a,b,r) { k.rod(m(name).base,a,b,r,m(name).tint) }
  function curve(name,n,fn,r) {
    let a=fn(0)
    repeat(n,i=>{const b=fn((i+1)/n); rod(name,a,b,r); a=b})
  }
  function place(x,y,z,draw,yaw=0,scale=1) {
    k.withTransform({x,y,z,yaw,scale},()=>draw(p))
  }
  // 动态件始终以挂点为坐标系，允许静态画册用 seconds 指定姿态。
  function motion(name,pivot,draw,pose) {
    const state = pose(ctx.seconds ?? 0)
    if (typeof ctx.motion==='function' && lod>0) {
      ctx.motion({id:ctx.id+'.'+name,pivot,draw:kit=>draw(paint(kit,ctx)),update(group,t){
        const {x=0,y=0,z=0,yaw=0,scale=1}=pose(t)
        group.position.set(pivot[0]+x,pivot[1]+y,pivot[2]+z)
        group.rotation.y=yaw
        if (Array.isArray(scale)) group.scale.set(...scale)
        else group.scale.setScalar(scale)
      }})
    } else place(pivot[0]+(state.x??0),pivot[1]+(state.y??0),pivot[2]+(state.z??0),draw,state.yaw,state.scale)
  }
  function light(name,position,color,intensity,distance,pulse=0,frequency=1) {
    const emit=typeof ctx.light==='function'?ctx.light:ctx.addLight
    if (lod>0 && intensity>0 && typeof emit==='function') emit({id:ctx.id+'.'+name,position,color,intensity,distance,pulse,frequency})
  }
  const p={k,ctx,phase,lod,fine:lod>1,box,ball,cyl,ring,rod,curve,place,motion,light}
  return p
}
export function slug(ctx) {
  return (ctx.hookId??ctx.id).replace(/^(mdl\.)?[^.]+\.(?:d\.|b\.|p\.)?/,'').replace(/\.i\.main$/,'')
}
