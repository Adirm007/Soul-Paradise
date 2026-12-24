// 每个名称都绑定到 P1 的像素贴图、凹凸贴图及气候响应。染色在合批前进入顶点或实例。
import {getLightingPreset} from '../../city-kit-base.js'

export const materials = Object.freeze({
  oxblood:{base:'velkRedLacquer',tint:0xffb69f},     // 松脂红漆
  barkSeal:{base:'cedarWood',tint:0xc4bfbf},
  underIce:{base:'granite',tint:0x839bbb},
  blueRoof:{base:'velkRoofSnow',tint:0xc5e3ff},
  rime:{base:'frost',tint:0xd3edff},
  floe:{base:'velkIceBrick',tint:0x8fc9ff},
  panel:{base:'wainscot',tint:0xe9ae89},
  feed:{base:'copperPipe',tint:0xffdfaf},
  returnPipe:{base:'verdigrisCopper',tint:0x98dada},
  hoist:{base:'castIron',tint:0x899fce},
  enamel:{base:'marble',tint:0xecffff},
  lampwick:{base:'light',tint:0xffb364},
  mirror:{base:'crystal',tint:0xb5eaff},
  felt:{base:'velvet',tint:0x3a647c},
  notice:{base:'parchment',tint:0xfff1c5},
  grate:{base:'velkFloorGrate',tint:0xb0c0da},
  blueGlass:{base:'frostedGlass',tint:0xaedaff},
  deepIce:{base:'glacier',tint:0x96bade},
  amber:{base:'stainedAmber',tint:0xffd6a0},
  bank:{base:'driftSnow',tint:0xe3f5ff}
})

const paints = {box:10, rod:4, cylinder:8, ball:7, ring:9}
export function studio(raw,ctx={}) {
  if (raw.palette===materials) return raw
  const k={...raw, palette:materials, lod:ctx.lod??raw.lod??2}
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

// 扩展件统一走清单。异步资源尚未到达和离线缺件时保留同尺寸轮廓。
export function detail(k,id,options,fallback) {
  if(!k.hasModel(id)) return fallback()
  k.addModel(id,{...options,lights:false})
}

export function emitLight(ctx,{kind='lamp',direction,shaft=false,drop,pool,...source}) {
  const register=typeof ctx.light==='function'?ctx.light:ctx.addLight
  if(typeof register==='function')register({...source,kind,direction,shaft,drop,pool,id:ctx.id+'.'+source.id})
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
  return ({night:0,cityNight:0,dawn:8,day:10,noon:12,dusk:15.5,scattered:10,velkNoonBeam:12,kalmorAshDay:12})[t]??12
}

const climates={
  dawn:  {sky:0x9dbed5,fog:0x829ab4,key:0xffdebb,keyIntensity:.89,dir:[-.86,.47,.22],ambient:0x9cbde2},
  noon:  {sky:0xb8d3e7,fog:0x94b4ce,key:0xe8f3ff,keyIntensity:1.13,dir:[-.38,.91,.27],ambient:0xa0c1e9},
  velkNoonBeam:{sky:0xc1dfee,fog:0xa8c9e0,key:0xfff2d4,keyIntensity:1.84,dir:[.01,1,-.12],ambient:0x93b6e0,fogNear:22},
  dusk:  {sky:0xa28eab,fog:0x766b8e,key:0xffb684,keyIntensity:.78,dir:[.82,.41,.36],ambient:0x999fda},
  cityNight:{sky:0x101c38,fog:0x1b3456,key:0x90bdf7,keyIntensity:.59,dir:[-.54,.76,.36],ambient:0x789acc}
}

export function lightingPreset(timeOfDay,ctx={}) {
  const h=localHour(timeOfDay,ctx)
  const eternal=ctx.civic===false || timeOfDay==='eternal'||timeOfDay==='eternalNight'
  const beam=!eternal && h>=11 && h<13 && ctx.beam!==false
  const id=eternal?'eternalNight':h<8 || h>=16?'cityNight':beam?'velkNoonBeam':h<9?'dawn':h>=15?'dusk':'noon'
  const night=eternal || id==='cityNight',dusk=id==='dusk',dawn=id==='dawn'
  const room=!!ctx.room,dark=room && ['pitch','dark'].includes(ctx.lit??ctx.light)
  const ambient=room?(dark?.12:.29):eternal?.2:night?.54:beam?.79:dawn?.64:dusk?.54:.74
  const lampGain=room?(dark?.64:.87):night?1.1:dusk?.78:dawn?.54:beam?.28:.37
  const hd2d={
    ambient,lampGain,exposure:room?(dark?1.12:.99):night?1.21:beam?.92:dusk?1.06:dawn?1.02:.97,
    bloom:{threshold:room?1.06:1.12,knee:.55,intensity:room?.45:night?.57:beam?.31:dusk?.46:.35,
      tint:room||night?[1,.79,.54]:[.93,.96,1],mix:.49,haze:night?.29:.2},
    grade:{shadows:room?[.89,.95,1.09]:night?[.87,.99,1.17]:[.82,.95,1.16],
      highlights:room||dusk||night?[1.12,1,.84]:[1.05,1,.95],balance:room?.16:.08,
      contrast:night?1.025:1.06,saturation:room?1.05:1.11,vignette:room?.32:night?.31:.22,grain:.009},
    fog:{density:room?.004:night?.018:beam?.007:dusk?.014:.01,falloff:room?0:night?.24:.13,inscatter:room?.14:.29},
    ao:{radius:room?.55:.73,intensity:room?.94:1.03,power:1.55},
    particles:room?['dust']:['snow'],shafts:room?(dark?.04:.13):beam?.18:night?.043:dusk?.055:.032,
    rim:room?.39:night?.61:.26,water:{deep:'#10323e',shallow:'#7fb7a8'}
  }
  // 飘雪开启时共享着色器默认覆雪 .85。井底晒台受暖管伴热，雪留在街面和压石外侧。
  if(!room && ctx.district==='velk.d.well_floor') {
    const cold=ctx.heatOn===false || ['snow','blizzard'].includes(ctx.weather?.kind??ctx.weather)
    hd2d.snowCover=(beam?.12:.23)+(cold?.1:0)
  }
  return {...getLightingPreset(id),...climates[id],ambientIntensity:ambient,lampBoost:lampGain,shaft:beam&&!room,hd2d}
}
