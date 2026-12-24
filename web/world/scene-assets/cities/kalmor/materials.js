// 每个名称都绑定到 P1 的像素贴图、凹凸贴图及气候响应。染色在合批前进入顶点或实例。
import {getLightingPreset} from '../../city-kit-base.js'

export const materials = Object.freeze({
  lavaRock:{base:'kalmorBasaltCol',tint:0xe2d8dc},
  hotCrust:{base:'basalt',tint:0xcf8461},
  scoria:{base:'slagSeam',tint:0xb2684a},
  // 发光贴图不随染色衰减。金橙热面用较低辐亮度，白芯只留在最薄的开裂处。
  hotMetal:{base:'paper',tint:0xff6b21},
  oxide:{base:'lacquer',tint:0xb53014},
  magma:{base:'paper',tint:0xf66023},
  amber:{base:'light',tint:0xffc056},
  slag:{base:'obsidian',tint:0xb4a5cc},
  kiln:{base:'brick',tint:0xc58865},
  flue:{base:'soot',tint:0xccbdb0},
  seam:{base:'rust',tint:0xbb6c49},
  patina:{base:'copperPatina',tint:0x9fdbca},
  cog:{base:'brass',tint:0xffd692},
  cast:{base:'castIron',tint:0xe2d8cd},
  plate:{base:'kalmorFloorPlate',tint:0xf3e4d5},
  roof:{base:'kalmorRoofIron',tint:0xf8debf},
  scree:{base:'strataRock',tint:0xb7b1ae},
  pipe:{base:'copperPipe',tint:0xeeb885},
  mist:{base:'frostedGlass',tint:0xbce1e5},
  axle:{base:'bronze',tint:0xcab6a5},
  opal:{base:'glass',tint:0x6bf3cd},
  bone:{base:'marble',tint:0xe4ce8c},
  wine:{base:'velvet',tint:0x802c35},
  clinker:{base:'ash',tint:0xbdb7a1},
  resin:{base:'darkWood',tint:0xc98e71}
})

const paints = {box:10, rod:4, cylinder:8, ball:7, ring:9}
export function studio(raw,ctx={}) {
  if (raw.palette===materials) return raw
  const k={...raw, palette:materials, lod:ctx.lod??raw.lod??2}
  // 立面模型的基脚沿用同一组素石，窑眼保留各自的炉芯。
  k.addModel=(id,opts={})=>raw.addModel(id,id.startsWith('arch.facadeBayRegional.kalmor')?
    {...opts,remap:{kalmorSlagFoot:'basalt',...opts.remap}}:opts)
  for(const [method,index] of Object.entries(paints)) {
    k[method]=(name,...args)=>{
      const m=materials[name]
      if(m && args[index-1]===undefined) args[index-1]=m.tint
      raw[method](m?.base??name,...args)
    }
  }
  // P1 的半穹只有基材参数，沿用同一张像素材质和气候响应。
  k.vault=(name,...args)=>raw.vault(materials[name]?.base??name,...args)
  k.at=(x,y,z,draw,yaw=0,scale=1)=>raw.withTransform({x,y,z,yaw,scale},()=>draw(k))
  return k
}

// 扩展件不在基础图元表内，资源未到时按同一局部锚点装配替代件。
export function detail(k,id,opt,fallback) {
  if(!k.hasModel(id)) {
    k.withTransform(opt,()=>fallback(k))
    return
  }
  k.addModel(id,opt)
}

export function emitLight(ctx,source) {
  const register=typeof ctx.light==='function'?ctx.light:ctx.addLight
  if(typeof register==='function')register({kind:'lamp',pool:source.distance*.42,...source,id:ctx.id+'.'+source.id})
}

export function motion(k,ctx,id,pivot,draw,pose) {
  if(k.lod>0 && typeof ctx.motion==='function') {
    ctx.motion({id:ctx.id+'.'+id,pivot,draw:raw=>draw(studio(raw,ctx)),
      update(group,seconds) {
        const {x=0,y=0,z=0,yaw=0,scale=1,spin=0}=pose(seconds)
        group.position.set(pivot[0]+x,pivot[1]+y,pivot[2]+z)
        group.rotation.set(0,yaw,spin)
        if(Array.isArray(scale)) group.scale.set(...scale)
        else group.scale.setScalar(scale)
      }})
  } else {
    const {x=0,y=0,z=0,yaw=0,scale=1,spin=0}=pose(ctx.seconds??0)
    k.at(pivot[0]+x,pivot[1]+y,pivot[2]+z,s=>draw(s,spin),yaw,scale)
  }
}

export const sides=[-1,1], tau=2*Math.PI
export function around(count,draw) {
  for(let i=0;i<count;i++) {
    const a=tau*i/count
    draw(Math.sin(a),Math.cos(a),a,i)
  }
}

export function localHour(time,ctx={}) {
  const minutes=ctx.localMinuteOfDay??ctx.localMinute??time?.localMinuteOfDay??time?.localMinute
  if(Number.isFinite(minutes)) return (minutes%1440)/60
  const t=ctx.localHour??time?.localHour??time?.hour??time?.timeOfDay??time
  if(Number.isFinite(t)) return t>24?(t%1440)/60:t
  if(typeof t==='string' && /^\d{1,2}:\d\d/.test(t)) {
    const [h,m]=t.split(':').map(Number)
    return h+m/60
  }
  return ({night:0,cityNight:0,dawn:6.5,day:12,noon:12,dusk:17,scattered:10,velkNoonBeam:12,kalmorAshDay:12})[t]??12
}

// 冷灰天光保存岩面层次，炉芯与黄铜高光共用偏金的泛光色。
const shifts={
  dawn:{sky:0xb38673,fog:0x867274,key:0xffbd87,keyIntensity:1.14,dir:[.82,.4,.41],
    ambient:0x8184a0,ambientIntensity:.67,lampBoost:.96,exposure:1.06,bloom:.54,density:.019},
  noon:{sky:0xbbaba0,fog:0x908681,key:0xffe1bb,keyIntensity:1.31,dir:[.44,.71,.56],
    ambient:0x8995a8,ambientIntensity:.78,lampBoost:.77,exposure:.98,bloom:.31,density:.014},
  dusk:{sky:0xb06a55,fog:0x825d5d,key:0xff945a,keyIntensity:1.08,dir:[-.8,.31,.51],
    ambient:0x736b88,ambientIntensity:.58,lampBoost:1.08,exposure:1.05,bloom:.63,density:.02},
  night:{sky:0x202942,fog:0x42475c,key:0xb5cdfa,keyIntensity:.72,dir:[-.3,.76,-.59],
    ambient:0x8a99b6,ambientIntensity:.41,lampBoost:1.09,exposure:1.14,bloom:.42,density:.013}
}
export function lightingPreset(timeOfDay,ctx={}) {
  const h=localHour(timeOfDay,ctx)
  const eternal=ctx.civic===false || ['eternal','eternalNight'].includes(timeOfDay)
  const night=eternal || h<6 || h>=18
  const shift=night?'night':h<8?'dawn':h>=16?'dusk':'noon'
  const {exposure,bloom,density,...sun}=shifts[shift]
  const base=getLightingPreset(eternal?'eternalNight':night?'cityNight':'kalmorAshDay')
  const room=!!ctx.room,dark=room && ['dark','pitch'].includes(ctx.lit)
  const ambient=room?(dark?.11:.32):eternal?.2:sun.ambientIntensity
  return {...base,...(eternal?{}:sun),ambientIntensity:ambient,hd2d:{
    ambient,exposure:room?(dark?1.18:1):exposure,
    lampGain:room||night?1:shift==='noon'?.66:.85,
    ...(!room&&night&&!eternal?{solar:{key:sun.key,intensity:sun.keyIntensity,altitude:42}}:{}),
    bloom:{threshold:1.18,intensity:room?.32:bloom,tint:[1,.81,.57],knee:.47,haze:.18},
    fog:{density:room?.006:density,falloff:room?0:.17,baseY:0,inscatter:.3},
    grade:{shadows:[.82,.92,1.13],highlights:[1.09,1,.88],saturation:1.03,
      contrast:night?1:1.04,vignette:room?.22:.23,grain:.011},
    dof:{focusHalf:room?2.9:4,nearRamp:3.4,farRamp:12,nearCoC:10,farCoC:6,tilt:.6},
    ao:{radius:.72,intensity:1.05},
    water:{deep:night?'#10232e':'#194044',shallow:'#7fb7a8'},
    particles:room?['dust']:['ember'],shafts:dark?0:room?.13:night?.055:.035
  }}
}
