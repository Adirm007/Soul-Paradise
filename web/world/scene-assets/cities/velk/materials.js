// 每个名称都绑定到 P1 的像素贴图、凹凸贴图及气候响应。染色在合批前进入顶点或实例。
import {getLightingPreset} from '../../city-kit-base.js'

export const materials = Object.freeze({
  oxblood:{base:'lacquer',tint:0xb7a6ba},     // 松脂红漆
  barkSeal:{base:'cedarWood',tint:0xc4bfbf},
  underIce:{base:'granite',tint:0x839bbb},
  blueRoof:{base:'snowRoof',tint:0xc5e3ff},
  rime:{base:'frost',tint:0xd3edff},
  floe:{base:'ice',tint:0x8fc9ff},
  steam:{base:'glass',tint:0xebffff},
  feed:{base:'copper',tint:0xffd591},
  returnPipe:{base:'copperPatina',tint:0x98dada},
  hoist:{base:'iron',tint:0x899fce},
  enamel:{base:'marble',tint:0xecffff},
  lampwick:{base:'light',tint:0xffb364},
  mirror:{base:'crystal',tint:0xb5eaff},
  felt:{base:'velvet',tint:0x3a647c},
  notice:{base:'parchment',tint:0xfff1c5},
  bank:{base:'snow',tint:0xe3f5ff}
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
  return ({night:0,cityNight:0,dawn:8,day:10,noon:12,dusk:15.5,scattered:10,velkNoonBeam:12,kalmorAshDay:12})[t]??12
}

export function lightingPreset(timeOfDay,ctx={}) {
  if(ctx.civic===false || timeOfDay==='eternal'||timeOfDay==='eternalNight')return {...getLightingPreset('eternalNight')}
  const h=localHour(timeOfDay,ctx)
  if(h<8 || h>=16) return {...getLightingPreset('cityNight'),sky:0x101d39,fog:0x203251,
    key:0x86bbf3,ambient:0x324a71,lampBoost:1.35}
  if(h>=11 && h<13 && ctx.beam!==false) return {...getLightingPreset('velkNoonBeam'),dir:[0,1,0],fogNear:22,keyIntensity:1.84}
  const dawn=h<9,dusk=h>=15
  return {...getLightingPreset(dawn?'dawn':dusk?'dusk':'noon'),sky:dawn?0x96b4d6:dusk?0x8c94ad:0xb4c7d8,
    key:dusk?0xe8d3d6:0xd2e6f9,keyIntensity:dawn? .45:dusk? .37:.56,ambient:0x97aac5,
    fog:dawn?0x819db8:dusk?0x736f88:0x9fb9d0,ambientIntensity:dusk? .5:.67,lampBoost:dawn||dusk? .84:.55,shaft:false}
}
