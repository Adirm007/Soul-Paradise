import { getLightingPreset } from '../../city-kit-base.js'

const dyes={
  heart:['sylvaneCarvedCedar',0xffe1ae], spur:['cedarWood',0xf8c497], peel:['rootBark',0xdcc5ad],
  soffit:['sylvaneRoofBark',0xd5c09a], joint:['sylvaneMossFoot',0xb0c7ac], plank:['sylvaneFloorRing',0xffe2b1],
  rope:['ropeHemp',0xfde1ad], brassLeaf:['verdigrisCopper',0xc4edc6],
  tar:['darkWood',0x918e98], cane:['bamboo',0xffdfad], knot:['thatch',0xedcb98],
  sap:['crystal',0x87e9a7], crown:['leaf',0xb2e391], shade:['moss',0x82a8ab],
  bog:['mud',0x8a9884], lens:['copperPatina',0x84c3af], marsh:['water',0xffffff], flask:['glass',0x9dfafa],
  verdigris:['copperPatina',0x9ef2bc], wire:['brass',0xffdc94], kettle:['copper',0xffbb8c],
  chain:['iron',0xa4beb7], orchid:['velvet',0xd187af], cream:['velvet',0xffefbf],
  oath:['parchment',0xf3d388], dawnleaf:['leaf',0xfffe91], bloom:['crystal',0xd0ffae]
}
const times={
  dawn:{sky:0xc5b990,key:0xffcd86,keyIntensity:1.05,ambient:0x849995,ambientIntensity:.64,fog:0x889f8e,dir:[.83,.46,.31],lampBoost:.62},
  noon:{sky:0x9fbfac,key:0xfff3bc,keyIntensity:1.35,ambient:0x779a91,ambientIntensity:.75,fog:0x779d89,dir:[.39,.86,.48],lampBoost:.26},
  dusk:{sky:0xb8785a,key:0xffa554,keyIntensity:.96,ambient:0x817585,ambientIntensity:.56,dir:[-.82,.39,.32],fog:0x966c60,lampBoost:.91},
  night:{sky:0x10182b,fog:0x172f39,key:0x90b6da,keyIntensity:.42,ambient:0x54737f,ambientIntensity:.42,dir:[-.34,.79,-.47],lampBoost:1.14}
}
const grading={
  dawn:{exposure:1.06,bloom:.43,density:.016,shafts:.092},
  noon:{exposure:.99,bloom:.32,density:.011,shafts:.075},
  dusk:{exposure:1.07,bloom:.49,density:.017,shafts:.074},
  night:{exposure:1.2,bloom:.61,density:.022,shafts:.045}
}
const floor=/\.(mire_edge|root_quarter|whisper_hollows?|sawmill_clearing|moth_lodge|root_\w+|mire_watch|winch_station)(\.|$)/
export function lightingPreset(time,ctx={}) {
  if (typeof time==='object' && time) return lightingPreset(time.timeOfDay,time)
  const clock=ctx.localMinuteOfDay??ctx.localMinute
  const hour=typeof time==='number'?time:ctx.localHour??(clock!=null?clock/60:null)
  const scheduled=hour==null?null:hour<6||hour>=18?'night':hour<8?'dawn':hour<16?'noon':'dusk'
  const named=({morning:'dawn',day:'noon',cityNight:'night',evening:'dusk'})[time]??time
  const period=Object.hasOwn(times,named)?named:scheduled??'noon'
  const datum=ctx.districtLayout?.origin.y
  const low=datum!=null ? datum+(ctx.at?.y??0)<15 : ctx.level===0 || floor.test(ctx.id) || floor.test(ctx.districtId??ctx.district)
  const room=!!ctx.room || /\.i\.main$/.test(ctx.id)
  const dark=room && ['dark','pitch'].includes(ctx.lit)
  const sun=times[period],grade=grading[period],day=period!=='night'
  const snow=/snow|雪/.test(ctx.weather?.kind??ctx.weather)
  const wet=/rain|shower|storm|雨/.test(ctx.weather?.kind??ctx.weather)
  const lampBoost=low?Math.max(.68,sun.lampBoost):sun.lampBoost
  const moon=!room&&!day
  const hd2d={
    day:day&&!dark,exposure:room?(dark?1.13:1):grade.exposure+(low?.06:0),
    ambient:room?(dark?.11:.31):moon?(low?.39:.36):sun.ambientIntensity*(low?.78:1),
    ...(moon?{solar:{key:0x9bbdef,intensity:low?.73:.69,altitude:36}}:{}),
    lampGain:room?1:lampBoost,
    bloom:{threshold:1.05,knee:.55,intensity:room?.45:grade.bloom,tint:[1,.92,.64],mix:.48,haze:low?.31:.24},
    fog:{density:room?.005:moon?(wet?.016:low?.013:.011):Math.max(wet?.026:0,grade.density+(low?.011:0)),falloff:room?0:low?.21:.14,baseY:0,inscatter:low?.29:.36},
    water:{deep:day?'#0e3833':'#071d22',shallow:day?'#519d78':'#19534c',foam:'#d7f0d9',flow:[[.09,.036],[-.04,.071]]},
    grade:{shadows:[.83,.99,1.08],highlights:[1.08,1.025,.86],saturation:1.03,contrast:moon?1.01:1.07,vignette:room?.29:moon?.21:.24},
    shafts:room?(dark?.045:.12):grade.shafts,
    particles:room?['dust']:wet?['spore','rain']:snow?['spore','snow']:['spore']
  }
  return {...getLightingPreset('sylvaneCanopyDapple'),...sun,low,lampBoost,hd2d,
    keyIntensity:sun.keyIntensity*(low?.65:1),
    ambientIntensity:hd2d.ambient,
    fog:low?(day?0x496d60:0x102932):sun.fog,fogNear:low?8:15,fogFar:low?52:86}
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
  // 扩展件与替代几何共用挂点、朝向和缩放。灯具由场景分配光池。
  function model(id,opt,fallback) {
    if(!k.hasModel(id)) return fallback ? k.withTransform(opt,()=>fallback(p)) : false
    return k.addModel(id,{lights:false,...opt})
  }
  function light(name,position,color,intensity,distance,pulse=0,frequency=1,options={}) {
    const emit=typeof ctx.light==='function'?ctx.light:ctx.addLight
    if (lod>0 && intensity>0 && typeof emit==='function') emit({
      kind:options.kind??'lamp',direction:options.direction,shaft:options.shaft,
      main:options.main,slab:options.slab,floor:options.floor,surface:options.surface,
      drop:options.drop,pool:options.pool,id:ctx.id+'.'+name,position,color,intensity,distance,pulse,frequency})
  }
  const p={k,ctx,phase,lod,fine:lod>1,model,box,ball,cyl,ring,rod,curve,place,motion,light}
  return p
}
export function slug(ctx) {
  return (ctx.hookId??ctx.id).replace(/^(mdl\.)?[^.]+\.(?:d\.|b\.|p\.)?/,'').replace(/\.i\.main$/,'')
}
