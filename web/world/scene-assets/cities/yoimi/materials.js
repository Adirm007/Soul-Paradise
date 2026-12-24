import { getLightingPreset } from '../../city-kit-base.js'

// 染色是目标色，PBR 管线按底色与孔隙率混合。纸窗、灯芯和旧纸分别处理。
export const materials = Object.freeze({
  vermilion:['lacquer',0xe34429], wine:['lacquer',0x812638], sumi:['slate',0x33384d],
  ridge:['tile',0x87919e], ink:['darkWood',0x342738], cedar:['cedarWood',0x954d34],
  reed:['bamboo',0xd2ad65], jade:['bamboo',0x548674], goldLeaf:['gold',0xf3bd63],
  screen:['paper',0xffc389], lantern:['paper',0xff5a30], candle:['light',0xffb353],
  rice:['plaster',0xe1d1b7], silk:['velvet',0x29385b], petal:['velvet',0xe7969c],
  port:['brick',0x9b483b], tramGreen:['copperPatina',0x285351], rain:['wetCobble',0x646679],
  bath:['water',0xa2f3dc], ripple:['glass',0x98d9de], mirrored:['brass',0xc6a16a],
  lichen:['moss',0x657144], sea:['water',0x256981], ashlar:['weatheredStone',0x777577],
  curb:['granite',0xa09c92], seabed:['basalt',0x232e40], mulberry:['parchment',0xd6ba94],
  blossom:['leaf',0xd77c93], maple:['leaf',0xb44a27], pine:['leaf',0x335648],
  hillside:['moss',0x30493e]
})

// 花瓣和纸灯原来共用 paper 的发光通道。只在树上换材质，保留叶脉法线、
// 顶点遮蔽和花簇内外两种明度，夜里树只受灯光照射。
export const foliage={
  sakura:{remap:{paper:'leaf',velvet:'moss'},tint:materials.blossom[1]},
  maple:{tint:materials.maple[1]}
}

// 同一组墨瓦、熟砖和龟甲墙用于门槛、屋架、挡墙与露天汤池。
export const yoimiFinish=Object.freeze({
  brick:'yoimiRedBrick',retainAshlar:'yoimiIshigaki',stone:'yoimiIshigaki',
  slateRoof:'yoimiBlackTile',clayRoofTile:'yoimiBlackTile',slate:'yoimiBlackTile',
  paper:'washiPanel',lacquer:'lacquerRed',wood:'cedarWood',tatami:'yoimiFloorTatamiEdge'
})

const phases = {
  dawn:{sky:0xe7c4ba,fog:0x9a98a7,ambient:0x898ba6,key:0xffc387,dir:[.69,.41,.55],
    ambientIntensity:.7,keyIntensity:1.08,fogFar:83,lampBoost:.63,
    exposure:1.05,bloom:.45,density:.014,falloff:.19,wetness:.53,water:['#103749','#447f85']},
  noon:{sky:0xbad9ec,fog:0x96b3bd,ambient:0x9dabbe,key:0xfff4d6,dir:[.26,.91,.33],
    ambientIntensity:.9,keyIntensity:1.42,fogFar:105,lampBoost:.36,
    exposure:.95,bloom:.30,density:.008,falloff:.14,wetness:.32,water:['#0d3646','#429296']},
  dusk:{sky:0xab6970,fog:0x68566e,ambient:0x695776,key:0xff9658,dir:[-.72,.33,.61],
    ambientIntensity:.6,keyIntensity:.99,fogFar:70,lampBoost:.94,
    exposure:1.05,bloom:.55,density:.018,falloff:.21,wetness:.62,water:['#0c253b','#326371']},
  night:{sky:0x18223c,fog:0x25354d,ambient:0x445174,key:0x99b8eb,dir:[-.34,.74,-.58],
    ambientIntensity:.33,keyIntensity:.69,fogFar:69,lampBoost:1,
    exposure:1.13,bloom:.39,density:.013,falloff:.23,wetness:.72,water:['#071622','#1c4954']}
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
  const {exposure,bloom,density,falloff,wetness,water,...sky}=phases[phase]??phases.noon
  const room=!!ctx.room, dark=room&&['dark','pitch'].includes(ctx.lit)
  // 低斜阳下，海天的冷色漫反射托起背光瓦面与湿石路。保持原海色、天雾和曝光。
  if(!room && phase==='dusk' && ctx.district==='yoimi.d.harbor_town'){
    Object.assign(sky,{ambient:0x9597b5,ambientIntensity:.82,
      key:0xffb272,keyIntensity:1.14,dir:[-.72,.51,.61]})
  }
  const spring=/onsen|ryokan|sento|bath_stall/.test([ctx.district,ctx.building].join('/'))
  const night=phase==='night', weather=ctx.weather?.kind??ctx.weather
  const snow=/snow|雪/.test(weather)
  const rain=!snow&&(night||/rain|storm|shower|雨/.test(weather))
  const ambient=room?(dark?.19:night?.25:.46):sky.ambientIntensity
  const hd2d={
    exposure:room?(dark?1.14:1):exposure, ambient,
    lampGain:room?1:night?.94:phase==='dusk'?.68:phase==='dawn'?.43:.13,
    wetness:room?0:snow?.18:rain?Math.max(wetness,.71):wetness,
    bloom:{threshold:room?1.43:1.32,knee:.27,intensity:room?.28:bloom,tint:night?[1,.78,.54]:[1,.86,.68]},
    fog:{density:room?.004:night?density:rain?Math.max(.018,density):density,
      falloff:room?0:falloff,baseY:0,inscatter:night?.16:spring?.39:.33},
    grade:{shadows:night?[.88,.94,1.12]:[.88,.94,1.09],highlights:[1.04,.98,.9],
      saturation:room?1.01:1.05,contrast:room||night?1.02:1.06,vignette:night?.23:.24},
    dof:{focusHalf:room?2.8:4,nearRamp:3.5,farRamp:12,nearCoC:10,farCoC:6,tilt:.6},
    ao:{radius:room?.55:.72,intensity:room?.9:1},
    water:spring?{deep:room?'#153842':'#214f59',shallow:room?'#478380':'#6da49c',
      foam:room?'#79a39e':'#add3c8',flow:[[.035,.016],[-.025,.045]]}
      :{deep:water[0],shallow:water[1],foam:'#e8f1f2',flow:[[.18,.05],[-.07,.13]]},
    particles:room?['dust']:snow?['snow']:rain?['rain']:spring?[]:['dust'],
    shafts:room?0:night?.024:.035
  }
  return {...getLightingPreset('yoimiRainLantern'),...sky,ambientIntensity:ambient,hd2d}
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
  // 挂点外的旋转由 cityChunk 负责。这里同步记录局部变换，避免缩放后的灯位与灯具分离。
  let point=p=>p
  function at(x,y,z,draw,yaw=0,scale=1) {
    const parent=point,[sx,sy,sz]=Array.isArray(scale)?scale:[scale,scale,scale]
    const co=Math.cos(yaw),si=Math.sin(yaw)
    point=([a,b,c])=>parent([x+co*sx*a+si*sz*c,y+sy*b,z-si*sx*a+co*sz*c])
    try { k.withTransform({x,y,z,yaw,scale},draw) } finally { point=parent }
  }
  function light(local,color=0xffb35b,intensity=1,distance=5,options={}) {
    const emit=typeof ctx.light==='function'?ctx.light:ctx.addLight
    if(typeof emit!=='function')return
    const position=point(local)
    const {kind='lamp',direction,shaft=false,drop=local[1],pool=distance*.48,...rest}=options
    emit({id:(ctx.hookId??ctx.id)+'/'+position.join('/'),position,color,intensity,distance,
      kind,direction,shaft,drop,pool,...rest})
  }
  function model(id,options,fallback=()=>{}) {
    if(!k.hasModel(id))return fallback()
    k.addModel(id,{lights:false,...options})
  }
  return {k,b,c,o,t,r,path,at,light,model,ctx,point:p=>point(p),lod,phase,fine:lod>=2,night:phase==='night'}
}
export function buildModel(models,k,ctx) {
  const key = ctx.key ?? (ctx.hookId ?? ctx.id).replace(/^mdl\.[^.]+\./,'')
  return models[key](kit(k,ctx),ctx)
}
