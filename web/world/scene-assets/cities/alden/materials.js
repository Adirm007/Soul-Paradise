import {getLightingPreset} from '../../city-kit-base.js'

// 使用 P1 的离散纹理、凹凸与气候响应，染色随顶点或实例进入同一材质批。
export const materials = Object.freeze({
  sunWall:['aldenLoessWall',0xffefd6], sunFoot:['stone',0xbfc5cb],
  sunRoof:['aldenRoofOchre',0xffe3c3],
  copings:['copingStone',0xfffaf0], twill:['linen',0xffebc3],
  // 屋基用砌石，耕地与草坡只取无灰缝的实地材质。
  loam:['sylvaneMossFoot',0xe2ba89], fallow:['sandRipple',0xd0aa72], sod:['moss',0xc4c780],
  scarp:['strataRock',0xc3ae92], bankRock:['lichenRock',0xc8c2a7], towpath:['sandRipple',0xead1a6],
  jade:['linen',0x308678], canopyRed:['linen',0xd34947], wheatSilk:['linen',0xffbb46],
  orchard:['leaf',0x80bc47], bloom:['plaster',0xfc8695], peel:['plaster',0xffa634], pulp:['plaster',0xd63336],
  fenceBlue:['wood',0x4e8093], soot:['stone',0x485264], jadeTile:['copperPatina',0x85b596],
  brasswork:['brass',0xffcf80], cask:['timberFrame',0xc59565], corn:['thatch',0xffcc6c],
  paving:['cobble',0xe7d7c5], fired:['terracotta',0xf5c1a2], parquet:['herringbone',0xdab68f],
  canalBed:['basalt',0x405561], dado:['wainscot',0xbb9177], aisle:['checkerMarble',0xffebd2],
  chalk:['marble',0xfff9f4], honey:['sandstone',0xffeac9], ashlar:['stone',0xe5d6c6],
  ochreStone:['sandstone',0xedd6b1], limestone:['sandstone',0xf4e5d5], oatStone:['sandstone',0xe7d9c3],
  pearl:['marble',0xe4dcd5], ivory:['marble',0xf4e5ce], shadowStone:['stone',0xa3968a],
  butter:['plaster',0xffedbc], russet:['brick',0xe7ad94], wine:['velvet',0x812643],
  harvest:['thatch',0xffe08c], linen:['velvet',0xffe9c4], patina:['copperPatina',0xb2dbc7],
  gilt:['gold',0xffe49a], plum:['slate',0xc293a9], ink:['darkWood',0x947983],
  oak:['wood',0xffd4ab], olive:['leaf',0xc9b354], berry:['velvet',0xbf3946],
  sky:['glass',0xb0d8ed], sun:['light',0xffe69c], saffron:['velvet',0xebad40],
  ironwork:['iron',0x908088], oldRail:['rust',0xbf998b], sootTile:['wetCobble',0x746981]
})
// 日出时从东南扫过石材，午后转向西侧。窗火和街灯由同一份时辰表衰减。
const phases={
  dawn:{base:'dawn',sky:0xffd39c,key:0xffd59b,dir:[.78,.42,.45],fog:0xe2bda6,
    exposure:1.04,ambient:.68,bloom:.43,shafts:.085,density:.012,falloff:.17,lamp:.38,water:['#103244','#549a90']},
  day:{base:'noon',sky:0xb5ddf7,key:0xfff2cd,dir:[.36,.84,.41],fog:0xdbcdb9,
    exposure:.94,ambient:.83,bloom:.30,shafts:.045,density:.006,falloff:.13,lamp:.06,water:['#123849','#459792']},
  dusk:{base:'dusk',sky:0xe3936e,key:0xffad70,dir:[-.81,.34,.46],fog:0xb08278,
    exposure:1.04,ambient:.57,bloom:.51,shafts:.08,density:.014,falloff:.19,lamp:.69,water:['#112e42','#476e78']},
  night:{base:'cityNight',sky:0x212843,key:0x94aed9,dir:[-.42,.74,-.53],fog:0x25273e,
    exposure:1.18,ambient:.39,bloom:.62,shafts:.047,density:.019,falloff:.25,lamp:1,water:['#071722','#1d4655']}
}
function phaseFor(time,ctx) {
  const hour=ctx.localHour??(ctx.localMinuteOfDay!=null?ctx.localMinuteOfDay/60:undefined)
  if(time==='eternal'||time==='eternalNight'||ctx.light==='eternal'||ctx.eternalNight)return 'eternal'
  if(hour!=null && (time==='day'||time==null))time=hour
  return typeof time==='number'
    ? time<6||time>=18?'night':time<8?'dawn':time>=16?'dusk':'day'
    : ({noon:'day',morning:'dawn',evening:'dusk',cityNight:'night',daytime:'day'})[time]??time
}
export const lamplit=ctx=>['dusk','night','eternal'].includes(phaseFor(ctx.timeOfDay,ctx))
export function lightingPreset(timeOfDay,ctx={}) {
  const phase=phaseFor(timeOfDay,ctx)
  const eternal=phase==='eternal', night=eternal||phase==='night'
  const row=eternal?phases.night:phases[phase]??phases.day
  const {base,sky,key,dir,fog,water}=row
  const source=getLightingPreset(eternal?'eternalNight':base)
  const weather=ctx.weather?.kind??ctx.weather
  const room=!!ctx.room, dark=room&&(['dark','pitch'].includes(ctx.lit)||ctx.floor<0)
  const haze=/fog|mist|雾/.test(weather), rain=/rain|storm|shower|雨/.test(weather),snow=/snow|雪/.test(weather)
  const particles=room?['dust']:rain?['rain']:snow?['snow']:['dust']
  const plaza=!room&&ctx.district==='alden.d.cathedral_square'
  const hd2d={
    exposure:room?(dark?1.1:.98):row.exposure,ambient:room?(dark?.1:.29):eternal?.2:row.ambient,
    lampGain:room?1:row.lamp*(plaza?.84:1),
    fog:{density:room?.005:haze?.032:rain?.026:row.density,falloff:room?0:row.falloff,inscatter:night?.23:.36},
    bloom:{threshold:1.04,knee:.54,intensity:room?.46:row.bloom*(plaza?.82:1),tint:[1,.83,.61],haze:room?.19:.29},
    grade:{shadows:night?[.83,.92,1.13]:[.89,.96,1.08],highlights:[1.08,1,.87],
      saturation:night?1.03:1.07,contrast:room?1.06:1.09,vignette:room?.32:night?.29:.22,grain:.009},
    water:{deep:water[0],shallow:water[1]},particles,shafts:dark?0:room?(night?.08:.14):row.shafts
  }
  return {...source,...(eternal?{}:{id:'alden.'+base,sky,key,dir,fog}),
    ...(haze?{fogNear:10,fogFar:62}:{}),hd2d}
}
export const sides=[-1,1], tau=2*Math.PI
// 通过挂点的独立批次隔开可遮挡件。即使关闭动画也要在装配时登记包围盒。
export function streetPart(k,ctx,kind,id,draw,lightId,bridgeSupport) {
  if(!ctx.motion)return draw(k)
  ctx.motion({id:ctx.districtLayout.id+'/'+id,pivot:[0,0,0],draw,update(group){
    group.userData.cutKind=kind
    // 街区原点下的定景可以合批，列车父组含独立运动件，保留原层级。
    if((kind==='lot'||kind==='fixture')&&id!=='express/stock')group.userData.staticScenery=true
    if(bridgeSupport)group.userData.bridgeSupport=bridgeSupport
    if(lightId)group.userData.lightId=lightId
  }})
}
export function studio(k,ctx={}) {
  const lod=ctx.lod??k.lod??2
  const base=m=>materials[m]?.[0]??m, dye=m=>materials[m]?.[1]??0xffffff
  const b=(m,x,y,z,w,h,d,rx=0,ry=0,rz=0)=>k.box(base(m),x,y,z,w,h,d,rx,ry,rz,dye(m))
  const c=(m,x,y,z,t,a,h,n=12)=>k.cylinder(base(m),x,y,z,t,a,h,n,dye(m))
  const s=(m,x,y,z,w,h=w,d=w)=>k.ball(base(m),x,y,z,w,h,d,dye(m))
  const o=(m,x,y,z,r,t,rx=0,ry=0,rz=0)=>k.ring(base(m),x,y,z,r,t,rx,ry,rz,dye(m))
  const r=(m,a,e,width)=>k.rod(base(m),a,e,width,dye(m))
  const at=(x,y,z,draw,yaw=0,scale=1)=>k.withTransform({x,y,z,yaw,scale},draw)
  const light=(id,position,color,intensity,distance,pulse=0,frequency=1,options={})=>{
    const register=typeof ctx.light==='function'?ctx.light:ctx.addLight
    // 低细节档仍登记光源，实际投光数量由共享灯光配额控制。
    if (ctx.lightsOn!==false && typeof register==='function')
      register({id,position,color,intensity,distance,pulse,frequency,...options})
  }
  // 扩展件未就绪时保持同一个局部坐标系，不额外注册清单中的灯。
  const model=(id,opt,fallback)=>{
    if(!k.hasModel(id))return fallback()
    k.addModel(id,{lights:false,...opt})
  }
  return {b,c,s,o,r,at,light,lod,model}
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
  return (ctx.hookId??ctx.id).replace(/^(?:mdl\.)?alden\.(?:b\.)?/,'').replace(/\.i\.main$/,'')
}

// 建筑钩子所在的变换已含门槛和朝向，投影轮廓只取局部进深，不能再乘一次 yaw。
export function lotSize(lot) {
  const {footprint,facade:{edge},yaw}=lot
  const a=footprint[edge],b=footprint[(edge+1)%footprint.length]
  const width=Math.hypot(a.x-b.x,a.z-b.z)
  const depth=Math.max(...footprint.map(p=>(a.x-p.x)*Math.sin(yaw)+(a.z-p.z)*Math.cos(yaw)))
  return {w:width,d:depth,h:lot.stories*3.35}
}
export const goldenStone={
  sandstone:'aldenLoessWall',retainAshlar:'aldenLoessWall',stone:'aldenPlinth',
  slateRoof:'aldenRoofOchre',clayRoofTile:'aldenRoofOchre',tile:'aldenRoofOchre',marble:'sandstone'
}
