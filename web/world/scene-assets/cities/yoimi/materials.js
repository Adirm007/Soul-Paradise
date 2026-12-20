import { getLightingPreset } from '../../city-kit-base.js'

// 使用 P1 的像素高度场和天气响应。色差写入实例或顶点，避免为每种漆面复制纹理。
export const materials = Object.freeze({
  vermilion:['lacquer',0xffdac2], wine:['lacquer',0x993f56], sumi:['tile',0xb0b8d8],
  ridge:['tile',0xe0eafa], ink:['darkWood',0x646374], cedar:['cedarWood',0xffdea9],
  reed:['bamboo',0xffefaf], jade:['bamboo',0x659784], goldLeaf:['gold',0xffdea3],
  screen:['paper',0xfff1dd], lantern:['paper',0xfb3423], candle:['light',0xffbe70],
  rice:['plaster',0xfff2d8], silk:['velvet',0x29385b], petal:['velvet',0xdf9197],
  port:['brick',0xc9a2a1], tramGreen:['velvet',0x185450], rain:['wetCobble',0xbcd7ec],
  bath:['water',0xaae8db], ripple:['glass',0xbdeeff], mirrored:['brass',0xc0dacf],
  lichen:['moss',0xc6c06b], sea:['water',0x3e789e]
})
const phases = {
  dawn: {sky:0xc5c2bd, fog:0x8b969f, ambient:0xb7b4be, key:0xffdfc9, ambientIntensity:.76, keyIntensity:.73, fogFar:70, lampBoost:.76},
  noon: {sky:0xe0e5e9, fog:0x9aadb8, ambient:0xd3d9e1, key:0xfff5e4, ambientIntensity:.92, keyIntensity:1.08, fogFar:92, lampBoost:.41},
  dusk: {sky:0x85677b, fog:0x53495d, ambient:0x997882, key:0xffae73, ambientIntensity:.63, keyIntensity:.66, fogFar:61, lampBoost:1.06},
  night:{sky:0x192438, fog:0x25354b, ambient:0x4b5777, ambientIntensity:.47, keyIntensity:.35, fogFar:52, lampBoost:1.32}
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
  const base = getLightingPreset('yoimiRainLantern')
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
