// 每个名称都绑定到 P1 的像素贴图、凹凸贴图及气候响应。染色在合批前进入顶点或实例。
import {getLightingPreset} from '../../city-kit-base.js'

export const materials = Object.freeze({
  lavaRock:{base:'basalt',tint:0x8d8096},
  hotCrust:{base:'cinder',tint:0xe66c45},
  magma:{base:'light',tint:0xff5521},
  amber:{base:'light',tint:0xffc056},
  slag:{base:'obsidian',tint:0xb4a5cc},
  kiln:{base:'brick',tint:0xc58865},
  flue:{base:'soot',tint:0xccbdb0},
  sootCloud:{base:'glass',tint:0x29202a},
  patina:{base:'copperPatina',tint:0x9fdbca},
  cog:{base:'brass',tint:0xffd692},
  cast:{base:'iron',tint:0xb9a9a3},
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

export function emitLight(ctx,source) {
  const register=typeof ctx.light==='function'?ctx.light:ctx.addLight
  if(typeof register==='function')register({...source,id:ctx.id+'.'+source.id})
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

export function lightingPreset(timeOfDay,ctx={}) {
  if(ctx.civic===false || timeOfDay==='eternal'||timeOfDay==='eternalNight')return {...getLightingPreset('eternalNight')}
  const h=localHour(timeOfDay,ctx)
  if(h<6 || h>=18) return {...getLightingPreset('cityNight'),sky:0x160f1c,fog:0x311c24,
    fogFar:42,key:0x937694,ambient:0x533246,lampBoost:1.42}
  const base=getLightingPreset('kalmorAshDay')
  if(h<8) return {...base,sky:0x654042,fog:0x553532,key:0xff9b63,keyIntensity:.72,dir:[.82,.3,.4],lampBoost:.9}
  if(h>=16) return {...base,sky:0x712f1e,fog:0x4e282a,key:0xff6630,keyIntensity:.85,dir:[-.8,.26,.5],lampBoost:1.04}
  return {...base,ambient:0x796052,fogFar:54,keyIntensity:.94}
}
