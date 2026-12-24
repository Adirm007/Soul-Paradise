import { getLightingPreset } from '../../city-kit-base.js'

// 石层冷灰，矿木与铸铜偏暖。染色只作用于顶点，保留共用法线和粗糙度。
export const materials = Object.freeze({
  stratum:['mornhallCutRock',0xd5e1e7], oreSeam:['mornhallOreVein',0xb6d9ef],
  cageSkin:['mornhallRoofCage',0xc2d0da], footstone:['mornhallFloorShale',0xc4c4cd],
  gneiss:['granite',0xb8d2eb], shale:['weatheredStone',0x9faabd], salt:['granite',0xffe5b5],
  bedding:['strataRock',0xb3adab], fault:['blackwellShale',0x929eb0],
  spall:['strataRock',0xb4bec7], seep:['blackwellDampFoot',0x929aab],
  coal:['basalt',0x645671], web:['iron',0xb9d9f0], steel:['iron',0xfbeed8],
  bell:['bronze',0xffdcad], oxide:['copperPatina',0xc1ddd1], lip:['brass',0xffedd1],
  rivet:['brass',0xebac77], pitwood:['darkWood',0xf3e1af], bunk:['wood',0xffd89d],
  quartz:['crystal',0x9df3ff], flame:['light',0xffcb73], chalk:['parchment',0xdaf7ff],
  sump:['water',0x719aaa], bedrock:['basalt',0x374757], paver:['wetCobble',0x9fb0c5],
  flag:['mortar',0xa6b5ce], wornFlag:['mortar',0x8799b5], dustFlag:['ash',0x98a6bf],
  paleFlag:['ash',0xc4cbd6], patch:['stone',0x8c99b3], ballast:['wetCobble',0x8393aa],
  cut:['mortar',0xa4a4a7], ashlar:['stone',0xc4ccdd], grating:['iron',0x767380], warning:['velvet',0xab3930], felt:['velvet',0x24605f],
  sootGlass:['glass',0x78acba], vein:['crystal',0x97d8ef], ember:['light',0xba6228]
})
// 地表军堡独享风雪天光。地下按班次调节矿脉漫反射，远处雾色不跟着变亮。
const openAir = {
  dawn: {sky:0x829cb6, fog:0x445876, ambient:0xb0c4e3, ambientIntensity:.45, key:0xf1e4cd, keyIntensity:.76, lampBoost:.81, fogFar:92},
  noon: {sky:0xa7c3d5, fog:0x536d86, ambient:0xc0d6ea, ambientIntensity:.50, key:0xd9edff, keyIntensity:.93, lampBoost:.67, fogFar:106},
  dusk: {sky:0x536482, fog:0x384561, ambient:0x9e9fbd, ambientIntensity:.4, key:0xeec4a6, keyIntensity:.58, lampBoost:.9, fogFar:82},
  night:{sky:0x151e32, fog:0x1d2c45, ambient:0x7489b1, ambientIntensity:.32, key:0x95bce5, keyIntensity:.32, lampBoost:1, fogFar:68}
}
const underground = {
  dawn: {sky:0x0a1422, fog:0x192d41, ambient:0xbad5eb, ambientIntensity:.83, key:0xc3d9ee, keyIntensity:1.18, lampBoost:.96, fogFar:88},
  noon: {sky:0x0c1826, fog:0x1e364b, ambient:0xcde2f3, ambientIntensity:.98, key:0xd2e7f5, keyIntensity:1.54, lampBoost:.92, fogFar:104},
  dusk: {sky:0x0c1322, fog:0x1b2b42, ambient:0xb6c7df, ambientIntensity:.78, key:0xd7c4b1, keyIntensity:1.07, lampBoost:1, fogFar:86},
  night:{sky:0x060e1b, fog:0x122339, ambient:0x97b7d9, ambientIntensity:.66, key:0xa5c7e8, keyIntensity:.83, lampBoost:1.04, fogFar:80}
}
export function period(time = 'noon') {
  if (typeof time === 'number') {
    const hour = time >= 24 ? time / 60 : time
    return hour < 6 || hour >= 18 ? 'night' : hour < 8 ? 'dawn' : hour >= 16 ? 'dusk' : 'noon'
  }
  if (typeof time==='string' && /^\d\d?:\d\d/.test(time)) return period(Number(time.split(':')[0]))
  return ({eternal:'night',eternalNight:'night',afternoon:'noon',cityNight:'night',evening:'dusk',day:'noon',morning:'dawn'})[time] ?? time
}
export const roomUnlit=ctx=>!!ctx.room&&(ctx.lightsOn===false||
  ['pitch','dark'].includes(ctx.lit)||['pitch','dark'].includes(ctx.light))
export function lightingPreset(timeOfDay, ctx = {}) {
  const phase = period(ctx.localHour ?? timeOfDay ?? ctx.timeOfDay ?? ctx.light)
  const district=ctx.districtLayout?.id??ctx.district?.id??ctx.district
  const cavern=district!=='mornhall.d.surface_fort'
  const room=!!ctx.room, dark=roomUnlit(ctx)
  const surface=!cavern&&!room
  const phases=surface?openAir:underground
  const p=phases[phase]??phases.noon
  const night=phase==='night', noon=phase==='noon'
  const ambient=room?(dark?0:night?.36:.5):p.ambientIntensity
  const exposure=room?1.06:surface?(night?1.12:1):night?1.19:noon?1.09:1.14
  const solar={key:p.key,intensity:room?(dark?0:.57):p.keyIntensity,altitude:night?41:56}
  return {...getLightingPreset('mornhallSourceless'), ...p, cavern, sourceless:cavern, ambientIntensity:ambient,
    dir:surface?[.34,.88,-.33]:[-.29,.93,.24],fogFar:surface?(night?58:86):p.fogFar,
    keyIntensity:solar.intensity,
    hd2d:{
      cavern,ambient,exposure,...(!surface&&{solar}),
      lampGain:dark?0:room?.86:p.lampBoost,
      bloom:{threshold:1.22,knee:.32,intensity:room?.29:night?.37:noon?.24:.31,tint:[1,.94,.88],haze:.17},
      fog:{color:p.fog,density:room?.004:night?.013:noon?.009:.011,
        falloff:room?0:surface?.115:.012,startOffset:room?4:15,baseY:0,inscatter:.22},
      grade:{shadows:[.91,.98,1.09],highlights:[1.05,1,.91],saturation:1.04,contrast:1.01,vignette:room?.2:.23},
      dof:{focusHalf:room?3.2:4.6,nearRamp:3.6,farRamp:room?10:14,nearCoC:9,farCoC:6,tilt:.54},
      ao:{radius:room?.48:.66,intensity:.77,power:1.22},
      water:{deep:night?'#040c19':'#091a2b',shallow:night?'#163342':'#235163',
        foam:'#86abb7',flow:[[.13,.025],[-.043,.08]]},
      particles:surface?['snow']:['dust'],shafts:dark?0:room?.08:surface?.09:0, rim:night?.47:.31
    }}
}
export const sides = [-1,1], half = Math.PI/2
export function kit(k, ctx) {
  const lod = ctx.lod ?? k.lod ?? 2
  const phase = period(ctx.localHour ?? ctx.timeOfDay ?? (typeof ctx.light==='string' ? ctx.light : undefined))
  const unlit=roomUnlit(ctx)
  const dye = name => {
    const value=materials[name]??[name,0xffffff]
    if(unlit&&['crystal','light','daylight'].includes(value[0]))return materials.sootGlass
    return value
  }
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
  // 附件和其程序替身共用定位。清单未加载时仍保留灯位和实体。
  function detail(id,opts,fallback) {
    if (!k.hasModel(id)) return at(opts.x??0,opts.y??0,opts.z??0,fallback,opts.yaw,opts.scale)
    k.addModel(id,{lights:false,...opts})
  }
  function light(position,color=0xffbd78,intensity=.86,distance=7,opts={}) {
    if(unlit)return
    const emit = typeof ctx.light === 'function' ? ctx.light : ctx.addLight
    if (typeof emit!=='function') return
    const {kind=ctx.room?'room':'lamp',direction=[0,-1,0],shaft=false,drop=position[1],pool=distance*.42}=opts
    emit({id:(ctx.hookId??ctx.id)+'/'+position.join('/'), position,color,intensity,distance,
      ...opts,kind,direction,shaft,drop,pool})
  }
  return { k,b,c,o,t,r,path,at,light,detail,lod,phase,fine:lod>=2,night:phase==='night',ctx }
}
export function buildModel(models,k,ctx) {
  const key = ctx.key ?? (ctx.hookId ?? ctx.id).replace(/^mdl\.[^.]+\./,'')
  return models[key](kit(k,ctx),ctx)
}
