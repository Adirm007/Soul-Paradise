import {getLightingPreset} from '../../city-kit-base.js'

// 使用 P1 的离散纹理、凹凸与气候响应，染色随顶点或实例进入同一材质批。
export const materials = Object.freeze({
  cliff:['granite',0x9bafbd], salt:['weatheredStone',0xcddeea], night:['basalt',0x687584], quay:['wetCobble',0x899eaa], kiln:['brick',0xb4806e],
  tar:['soot',0x73899c], rivet:['iron',0x9fb8c5], rusted:['rust',0xeab49c],
  deck:['wood',0xd2bca6], pitch:['darkWood',0x8595ac], hemp:['thatch',0xe6d2ae],
  sail:['velvet',0xdde2d3], signal:['velvet',0xc8452f], indigo:['velvet',0x1c4565],
  jade:['copperPatina',0x72d8ce], beacon:['light',0xccefff], pane:['copperPatina',0x73a9ae],
  bluewater:['water',0x8eadbf], brasswork:['brass',0xfed794], reef:['plaster',0xb8cfdb],
  cod:['marble',0xa4ccd6], shingle:['slate',0x6b9ab4], amber:['light',0xfbb976],
  kelp:['moss',0x67a380], coral:['velvet',0xf28561],
  spume:['ashportBarnacle',0xa2b4ab], granitePier:['weatheredStone',0x879fb5],
  zinc:['ashportRoofZinc',0x91b2ce], caulk:['ashportFloorDeck',0xdab98d],
  pulley:['rivetSteel',0x8fa2ae], line:['ropeHemp',0xe3c99e], tarpaulin:['canvas',0xfaf1dc]
})
const phases = {
  dawn:['dawn',{sky:0xd3ac92,key:0xffdbab,dir:[.8,.24,.52],fog:0xa3aeb2,fogNear:12,fogFar:82}],
  day:['noon',{sky:0x8caec0,key:0xe5f3f7,ambient:0x92a9bc,dir:[.2,.86,-.46],fog:0x92b2c1,fogFar:104,keyIntensity:1.24}],
  dusk:['dusk',{sky:0xb26158,ambient:0x434e68,key:0xff9866,dir:[-.9,.26,.35],fog:0x655463,fogNear:13,fogFar:72,lampBoost:.86}],
  night:['cityNight',{sky:0x09132a,fog:0x09172c,fogNear:12,fogFar:75,ambient:0x284061,key:0x86cbea,lampBoost:1.32}]
}
export function lightingPreset(timeOfDay,ctx={}) {
  const hour=ctx.localHour??(ctx.localMinuteOfDay!=null?ctx.localMinuteOfDay/60:undefined)
  if(hour!=null && (timeOfDay==='day'||timeOfDay==null))timeOfDay=hour
  const phase=typeof timeOfDay==='number'
    ? timeOfDay<6||timeOfDay>=18?'night':timeOfDay<8?'dawn':timeOfDay>=16?'dusk':'day'
    : ({noon:'day',morning:'dawn',evening:'dusk',cityNight:'night',daytime:'day'})[timeOfDay]??timeOfDay
  const eternal=phase==='eternalNight'||phase==='eternal'||ctx.light==='eternal'||ctx.eternalNight
  const [base,adjust]=eternal?['eternalNight',{}]:phases[phase]??phases.day
  const weather=ctx.weather?.kind??ctx.weather??''
  const rain=/rain|storm|shower|雨/.test(weather), fog=/fog|mist|雾/.test(weather)
  const room=!!ctx.room, dark=room&&['dark','pitch'].includes(ctx.lit)
  const [deep,shallow,ambient,gain,bloom,density,exposure]={
    dawn:['#0c2231','#326873',.62,.54,.49,.015,1.06],
    noon:['#0c293a','#367a80',.81,.26,.34,.009,.98],
    dusk:['#101e32','#335769',.55,.75,.59,.018,1.07],
    cityNight:['#061322','#194353',.39,1,.67,.023,1.2],
    eternalNight:['#050d18','#163246',.2,1.12,.75,.032,1.24]
  }[base]
  const hd2d={
    ambient:room?(dark?.11:.29):ambient, lampGain:room?(dark?.48:.82):gain,
    // 海雾只在石缝和船架上凝潮。低于积水阈值保留表面法线，降雨才形成水洼。
    exposure:room?(dark?1.12:.97):exposure, wetness:room?0:rain?.48:fog?.19:.13,
    shafts:.12, particles:room?['dust']:rain?['spray','rain']:fog?['spray','dust']:['spray'],
    fog:{density:room?.005:Math.max(density,fog?.034:rain?.026:0),falloff:room?0:.24,baseY:-.8},
    bloom:{threshold:1.04,knee:.56,intensity:room?.5:rain?bloom*.77:bloom,tint:[1,.82,.59],mix:.5,haze:room?.24:.34},
    water:{deep,shallow,foam:'#e1f3f3',flow:[[.17,.06],[-.08,.14]]},
    grade:{shadows:[.83,.95,1.1],highlights:[1.1,1,.88],contrast:1.08,saturation:1.03}
  }
  return {...getLightingPreset(base),...adjust,id:eternal?base:'ashport.'+base,hd2d,
    ...(fog&&!room?{fogNear:6,fogFar:48}:{})}
}
export const sides=[-1,1], tau=2*Math.PI
export function studio(k,ctx={}) {
  const lod=ctx.lod??k.lod??2
  const port=ctx.lot||ctx.districtLayout||ctx.room?.planV4
  // 藤壶只用于明确指定的桩脚和水位线，岸上用冷灰粗石。
  const aliases=port?{cliff:'granitePier',deck:'caulk',quay:'granitePier',shingle:'zinc',rivet:'pulley',hemp:'line',sail:'tarpaulin'}:{}
  const base=m=>materials[aliases[m]??m]?.[0]??m, dye=m=>materials[aliases[m]??m]?.[1]??0xffffff
  const b=(m,x,y,z,w,h,d,rx=0,ry=0,rz=0)=>k.box(base(m),x,y,z,w,h,d,rx,ry,rz,dye(m))
  const c=(m,x,y,z,t,a,h,n=12)=>k.cylinder(base(m),x,y,z,t,a,h,n,dye(m))
  const s=(m,x,y,z,w,h=w,d=w)=>k.ball(base(m),x,y,z,w,h,d,dye(m))
  const o=(m,x,y,z,r,t,rx=0,ry=0,rz=0)=>k.ring(base(m),x,y,z,r,t,rx,ry,rz,dye(m))
  const r=(m,a,e,width)=>k.rod(base(m),a,e,width,dye(m))
  const at=(x,y,z,draw,yaw=0,scale=1)=>k.withTransform({x,y,z,yaw,scale},draw)
  const light=(id,position,color,intensity,distance,pulse=0,frequency=1,options={})=>{
    const register=typeof ctx.light==='function'?ctx.light:ctx.addLight
    if (ctx.lightsOn!==false && typeof register==='function')
      register({kind:'lamp',id,position,color,intensity,distance,pulse,frequency,...options})
  }
  // 扩展件与标准图元分开处理。清单未到时由调用端原位绘制替代件。
  const model=(id,opts,fallback)=>{
    if(!k.hasModel(id)) return fallback()
    k.addModel(id,{...opts,lights:false})
  }
  const add=(part,opts)=>k.add(part,{...opts,lights:false})
  return {b,c,s,o,r,at,light,lod,model,add}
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
