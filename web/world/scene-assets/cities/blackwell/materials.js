import { getLightingPreset } from '../../city-kit-base.js'

const dyes={
  quay:['wetCobble',0x919bad], pier:['basalt',0x9095ae], key:['granite',0xc2c4d8],
  arch:['weatheredStone',0x939aa2], crown:['slate',0x75779c], lintel:['stone',0xc5baca],
  coal:['obsidian',0x98839e], shaft:['iron',0x887f91], penny:['brass',0xfed28e],
  gilt:['gold',0xffdf97], claret:['velvet',0x931437], plush:['velvet',0x450e27],
  bone:['marble',0xf4f9ff], linen:['velvet',0xf3fcff], poppy:['stainedGlass',0xff4853],
  ink:['darkWood',0x946381], calf:['wood',0xb67d70], tide:['water',0x203249],
  mist:['glass',0xb4c5dd], remedy:['glass',0x7ad1ad], bile:['velvet',0x9a4e46],
  vellum:['parchment',0xffdfbe], gas:['light',0xffd489], surgical:['daylight',0xd0ffff]
}
const times={
  dawn:{sky:0x99a3ae,fog:0x798695,fogNear:6,fogFar:68,key:0xb2bed2,keyIntensity:.57,ambientIntensity:.64,lampBoost:0},
  noon:{sky:0xc3cbcc,fog:0xa0a9ac,fogNear:11,fogFar:61,key:0xe4eaed,keyIntensity:.78,ambientIntensity:.8,lampBoost:0},
  dusk:{sky:0x646275,fog:0x625f72,key:0xc0aab3,keyIntensity:.46,ambientIntensity:.54,lampBoost:1.1},
  night:{sky:0x131a31,fog:0x222a40,fogNear:6,fogFar:56,ambient:0x424a67,key:0x7195ba,keyIntensity:.37,lampBoost:1.46}
}
export function lightingPreset(time,ctx={}) {
  if (typeof time==='object' && time) return lightingPreset(time.timeOfDay,time)
  const clock=ctx.localMinuteOfDay??ctx.localMinute
  const hour=typeof time==='number'?time:ctx.localHour??(clock!=null?clock/60:null)
  const scheduled=hour==null?null:hour<6||hour>=20?'night':hour<9?'dawn':hour<17?'noon':'dusk'
  const named=({morning:'dawn',day:'noon',cityNight:'night',evening:'dusk'})[time]??time
  const period=Object.hasOwn(times,named)?named:scheduled??'noon'
  const base=times[period]??times.noon
  const minute=clock??(hour!=null?hour*60:null)
  const lit=ctx.gaslampsOn ?? (minute!=null ? minute>=900 || minute<360 : base.lampBoost>0)
  return {...getLightingPreset('gaslampFog'),...base,lit,lampBoost:lit?base.lampBoost||1:0}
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
    // cityView 只取最近五灯。俯瞰时保留灯芯、钟面和门窗的自发光，投光留给两座桥。
    // 跟随近景仍按脚点选路灯，室内、河岸和下街不参与这次分配。
    if(lod===1 && !ctx.room && phase.lit &&
      (ctx.span || /\.(clock_spire|cliff_arcades|gorge_gate)$/.test(ctx.district??ctx.id)) &&
      (name==='dial'||name==='porch'||name==='ward'||name.startsWith('cross'))) return
    const emit=typeof ctx.light==='function'?ctx.light:ctx.addLight
    if (lod>0 && intensity>0 && typeof emit==='function') emit({id:ctx.id+'.'+name,position,color,intensity,distance,pulse,frequency})
  }
  const p={k,ctx,phase,lod,fine:lod>1,box,ball,cyl,ring,rod,curve,place,motion,light}
  return p
}
export function slug(ctx) {
  return (ctx.hookId??ctx.id).replace(/^(mdl\.)?[^.]+\.(?:d\.|b\.|p\.)?/,'').replace(/\.i\.main$/,'')
}
