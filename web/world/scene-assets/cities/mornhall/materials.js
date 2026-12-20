import { getLightingPreset } from '../../city-kit-base.js'

// 使用 P1 的像素高度场和天气响应。色差写入实例或顶点，避免为每种漆面复制纹理。
export const materials = Object.freeze({
  gneiss:['granite',0xb8d2eb], shale:['granite',0x78869c], salt:['granite',0xffe5b5],
  coal:['basalt',0x645671], web:['iron',0xb9d9f0], steel:['iron',0xfbeed8],
  bell:['bronze',0xffdcad], oxide:['copperPatina',0xc1ddd1], lip:['brass',0xffedd1],
  rivet:['brass',0xebac77], pitwood:['darkWood',0xf3e1af], bunk:['wood',0xffd89d],
  quartz:['crystal',0x9df3ff], flame:['light',0xffcb73], chalk:['parchment',0xdaf7ff],
  sump:['water',0x517c91], warning:['velvet',0xab3930], felt:['velvet',0x24605f],
  sootGlass:['glass',0x78acba], vein:['crystal',0x97d8ef]
})
const phases = {
  dawn: {sky:0x98b9cc, fog:0x586578, ambient:0x9fbfce, ambientIntensity:.81, keyIntensity:.61, lampBoost:.55, fogFar:134},
  noon: {sky:0xd8edff, fog:0x627786, ambientIntensity:.97, keyIntensity:.72, lampBoost:.31, fogFar:149},
  dusk: {sky:0x586479, fog:0x353b54, ambient:0x797988, ambientIntensity:.64, keyIntensity:.46, lampBoost:.86, fogFar:113},
  night:{sky:0x121326, fog:0x17192b, ambient:0x545571, ambientIntensity:.38, keyIntensity:.12, lampBoost:1.34, fogFar:58}
}
export function period(time = 'noon') {
  if (typeof time === 'number') {
    const hour = time >= 24 ? time / 60 : time
    return hour < 6 || hour >= 18 ? 'night' : hour < 8 ? 'dawn' : hour >= 16 ? 'dusk' : 'noon'
  }
  if (typeof time==='string' && /^\d\d?:\d\d/.test(time)) return period(Number(time.split(':')[0]))
  return ({eternal:'night',eternalNight:'night',afternoon:'noon',cityNight:'night',evening:'dusk',day:'noon',morning:'dawn'})[time] ?? time
}
export function lightingPreset(timeOfDay, ctx = {}) {
  const phase = period(ctx.localHour ?? timeOfDay ?? ctx.timeOfDay ?? ctx.light)
  const base = getLightingPreset('mornhallSourceless')
  return {...base, ...(phases[phase] ?? phases.noon)}
}
export const sides = [-1,1], half = Math.PI/2
export function kit(k, ctx) {
  const lod = ctx.lod ?? k.lod ?? 2
  const phase = period(ctx.localHour ?? ctx.timeOfDay ?? (typeof ctx.light==='string' ? ctx.light : undefined))
  const dye = name => materials[name] ?? [name,0xffffff]
  function b(name,x,y,z,w,h,d,rx=0,ry=0,rz=0) {
    const [base,tint] = dye(name)
    k.box(base,x,y,z,w,h,d,rx,ry,rz,tint)
  }
  function c(name,x,y,z,top,bottom,h,n=12) {
    const [base,tint] = dye(name)
    k.cylinder(base,x,y,z,top,bottom,h,n,tint)
  }
  function o(name,x,y,z,w,h,d) {
    const [base,tint] = dye(name)
    k.ball(base,x,y,z,w,h,d,tint)
  }
  function t(name,x,y,z,r,width,rx=0,ry=0,rz=0) {
    const [base,tint] = dye(name)
    k.ring(base,x,y,z,r,width,rx,ry,rz,tint)
  }
  function r(name,a,end,radius) {
    const [base,tint] = dye(name)
    k.rod(base,a,end,radius,tint)
  }
  function path(name,radius,...points) {
    for (let i=1;i<points.length;i++) r(name,points[i-1],points[i],radius)
  }
  function at(x,y,z,draw,yaw=0,scale=1) {
    k.withTransform({x,y,z,yaw,scale},draw)
  }
  function light(position,color=0xffb35b,intensity=1,distance=5) {
    const emit = typeof ctx.light === 'function' ? ctx.light : ctx.addLight
    if (lod && typeof emit === 'function') emit({id:(ctx.hookId ?? ctx.id)+'/'+position.join('/'),position,color,intensity,distance})
  }
  return { k,b,c,o,t,r,path,at,light,lod,phase,fine:lod>=2,night:phase==='night' }
}
export function buildModel(models,k,ctx) {
  const key = ctx.key ?? (ctx.hookId ?? ctx.id).replace(/^mdl\.[^.]+\./,'')
  return models[key](kit(k,ctx),ctx)
}
