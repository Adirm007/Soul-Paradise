import { getLightingPreset } from '../../city-kit-base.js'

const dyes={
  shale:['blackwellShale',0xcac7d7], damp:['blackwellDampFoot',0xb1acbe],
  tileRoof:['blackwellRoofSlate',0x878ca9],
  quay:['wetCobble',0x726f82], pier:['basalt',0x575569], key:['granite',0xb9babc],
  arch:['weatheredStone',0xbeb2a5], crown:['slate',0x75779c], lintel:['stone',0xc5baca],
  coal:['obsidian',0x98839e], shaft:['iron',0xabb6c3], penny:['brass',0xfed28e],
  gilt:['gold',0xffdf97], claret:['velvet',0x931437], plush:['velvet',0x450e27],
  bone:['marble',0xf4f9ff], linen:['velvet',0xf3fcff], poppy:['stainedGlass',0xff4853],
  ink:['darkWood',0x543339], calf:['wood',0xdda66d], tide:['water',0x203249],
  pane:['glass',0x92a3c5], graniteRose:['granite',0xa58579],
  walnut:['wainscot',0x986448], damask:['wallpaper',0x48525b], woad:['plaster',0x809d8c],
  chalk:['marble',0xccc4b3], panel:['darkWood',0x4a3030], sootBrick:['brick',0xb47866], remedy:['glass',0x7ad1ad], bile:['velvet',0x9a4e46],
  vellum:['parchment',0xffdfbe], gas:['light',0xffd489], surgical:['daylight',0xd0ffff]
}
// 雨雾和天色分开。晨光从东岸照过桥面，傍晚换成对岸的铜色侧光。
const times={
  dawn:{sky:0x919cae,fog:0x85889e,ambient:0xb2bdcf,key:0xffd6ae,dir:[.75,.48,.32],
    keyIntensity:.76,ambientIntensity:.67,lampBoost:.43},
  noon:{sky:0xc1ced4,fog:0x98a6b4,ambient:0xc7d6ed,key:0xffebd8,dir:[.49,.84,.39],
    keyIntensity:1.12,ambientIntensity:.94,lampBoost:0},
  dusk:{sky:0x75647a,fog:0x716079,ambient:0xb1a7cd,key:0xffac76,dir:[-.79,.42,.44],
    keyIntensity:.71,ambientIntensity:.54,lampBoost:.76},
  night:{sky:0x1b2b45,fog:0x35465e,ambient:0xacc8e6,key:0xb3ceeb,dir:[-.46,.73,.51],
    keyIntensity:.72,ambientIntensity:.4,lampBoost:1}
}
const looks={
  dawn:{density:.022,falloff:.18,shafts:.085,bloom:.48,vignette:.26,exposure:1.08,deep:'#112d40',shallow:'#33565f'},
  noon:{density:.013,falloff:.16,shafts:.045,bloom:.32,vignette:.23,exposure:1.06,deep:'#0e2f3d',shallow:'#22525d'},
  dusk:{density:.025,falloff:.2,shafts:.075,bloom:.58,vignette:.3,exposure:1.09,deep:'#17243b',shallow:'#40516a'},
  night:{density:.012,falloff:.19,shafts:.032,bloom:.42,vignette:.22,exposure:1.17,deep:'#071420',shallow:'#1b4652'}
}
export function lightingPreset(time,ctx={}) {
  if (typeof time==='object' && time) return lightingPreset(time.timeOfDay,time)
  const clock=ctx.localMinuteOfDay??ctx.localMinute
  const hour=typeof time==='number'?time:ctx.localHour??(clock!=null?clock/60:null)
  const scheduled=hour==null?null:hour<6||hour>=18?'night':hour<8?'dawn':hour<16?'noon':'dusk'
  const named=({morning:'dawn',day:'noon',cityNight:'night',evening:'dusk'})[time]??time
  const period=Object.hasOwn(times,named)?named:scheduled??'noon'
  const base=times[period]??times.noon
  const minute=clock??(hour!=null?hour*60:null)
  const lit=ctx.gaslampsOn ?? (minute!=null ? minute>=900 || minute<360 : base.lampBoost>0)
  const room=!!ctx.room,dark=room&&['pitch','dark'].includes(ctx.lit)
  const {density,falloff,shafts,bloom,vignette,exposure,deep,shallow}=looks[period]
  const rain=!room&&/rain|storm|shower|雨/.test(ctx.weather?.kind??ctx.weather)
  const lowArchNight=period==='night'&&/riverside_low|arches_market|cliff_arcades|tenth_arch/.test(ctx.districtLayout?.id)
  const ambient=room?(dark?.15:.34):lowArchNight?.46:base.ambientIntensity
  const lampGain=room?(dark?.64:.76):lit?base.lampBoost||.42:0
  const hd2d={
    ambient,lampGain,exposure:room?(dark?1.05:.99):exposure,
    ...(!room&&period==='night'&&{solar:{key:base.key,intensity:lowArchNight?.82:.72,altitude:42}}),
    bloom:{intensity:room?.46:bloom,threshold:room?1.14:1,tint:[1,.81,.58],mix:.51,haze:room?.21:.33},
    grade:{shadows:room?[.92,.95,1.06]:[.86,.9,1.14],highlights:[1.09,1,.88],
      contrast:room?1.06:period==='night'?1.01:1.07,saturation:1.05,vignette:room?.35:vignette,vignetteSoft:.47},
    fog:{density:room?.005:rain?Math.max(.014,density):density,falloff:room?0:falloff,inscatter:room?.16:.31},
    shafts:room?(dark?0:.14):shafts,particles:rain?['dust','rain']:['dust'],
    water:{deep,shallow,foam:'#e4eff2',flow:[[.055,.18],[.13,-.067]]}
  }
  return {...getLightingPreset('gaslampFog'),...base,lit,lampBoost:lit?base.lampBoost||.42:0,ambientIntensity:ambient,hd2d}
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
  function light(name,position,color,intensity,distance,pulse=0,frequency=1,opts={}) {
    const {kind=ctx.room?'room':'lamp',direction,shaft,drop,pool,main,surface,target,slab,floor}=opts
    const emit=typeof ctx.light==='function'?ctx.light:ctx.addLight
    if (lod>0 && intensity>0 && typeof emit==='function') emit({
      id:ctx.id+'.'+name,position,color,intensity,distance,pulse,frequency,kind,direction,shaft,drop,pool,main,surface,target,slab,floor
    })
  }
  // 扩展件无图元名。清单未到时按同一挂点、朝向和缩放绘制简化轮廓。
  function model(id,opts,draw) {
    if(k.hasModel(id)) k.addModel(id,opts)
    else place(opts.x??0,opts.y??0,opts.z??0,draw,opts.yaw,opts.scale)
  }
  const p={k,ctx,phase,lod,fine:lod>1,box,ball,cyl,ring,rod,curve,place,motion,light,model}
  return p
}
export function slug(ctx) {
  return (ctx.hookId??ctx.id).replace(/^(mdl\.)?[^.]+\.(?:d\.|b\.|p\.)?/,'').replace(/\.i\.main$/,'')
}
// 近处打湿的勒脚和较干燥的页岩砌体分开。煤气总阀只影响光源与玻璃自发光。
export function bridgePalette(p) {
  return {
    retainAshlar:'blackwellShale',slateRoof:'blackwellRoofSlate',cedarShingle:'blackwellRoofSlate',
    wetCobble:'blackwellDampFoot',plaster:'blackwellShale',light:p.phase.lit?'light':'glass'
  }
}
export function dimensions(lot) {
  const [a,b,c]=lot.footprint
  return {w:Math.hypot(b.x-a.x,b.z-a.z),d:Math.hypot(c.x-b.x,c.z-b.z),h:3.35*lot.stories}
}
