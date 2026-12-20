import {newSurface} from './basis/metal.mjs'
import {sample} from './basis/stone.mjs'
import {regions,oakUV} from './basis/oak.mjs'

// 名称、每格 UV 周数、粗糙度、金属度、暗中亮及磨损取样。原色为 sRGB。
export const palette={
  rock:['石灰紫',.5,.9,0,'302d39 686573 9196a3 beb9ae'],
  salt:['盐蚀灰岩',.5,.84,0,'564b53 938b81 cbc4ae ece0c7'],
  strata:['倒卷玄武岩',.25,.86,0,'1b1828 494558 817c87 b5b3aa'],
  chalk:['矿化断面',1,.94,0,'9d8c90 a99ca7 e3e5ee fffefd'],
  oak:['油橡木',1,.75,0,'3b2427 794332 b97244 edbc7e'],
  iron:['锻铁',1,.67,.56,'242332 505163 717888 a0a8b4'],
  copper:['锤纹黄铜',1,.5,.7,'4b2b2c b36c3b e3aa51 f7d58b'],
  glass:['厚玻璃',1,.28,0,'283148 627b96 91b8cb c1d9de'],
  mirror:['黑曜石',1,.198,.54,'101426 1c2439 323c59 6c7d99'],
  slip:['锡釉',.75,.27,.035,'975a39 edd6b1 fff1db fffaf0'],
  wet:['液面',.75,.24,.045,'295165 54838f 8fc5c7 c0e0ce'],
  hide:['鞣革',2,.7,0,'341d2b 7b3a2a ac5c34 dc9756'],
  port:['酒红绒',2,.97,0,'321a37 671f3b 92334c cb564d'],
  indigo:['靛蓝毛料',2,.97,0,'192337 2e425f 466889 829eae'],
  ivory:['漂洗布',2,.94,0,'a07d69 ecd5ad fff0c9 fffae4'],
  twine:['麻绳',2,.87,0,'624131 b97b42 dea761 f1d292'],
  flax:['亚麻',2,.94,0,'8b6047 d8b785 f7d99e ffeacc'],
  wax:['红封蜡',2,.4,0,'5f1831 ae2b32 ec5340 ff9862'],
  veil:['反绒织稿',1,.91,0,'1b172b 5c2a4a b8564e eaba6b']
}
// 仅用顶点色区分料面和石节。同一组内暗缝、磨边、色差合成一批。
const tint={
  ash:['rock',1.17,1.11,1.08],mortar:['rock',.36,.33,.43],soot:['rock',.145,.12,.146],
  lime:['salt',.81,.78,.77],pale:['salt',1.31,1.23,1.13],stain:['salt',.4,.4,.44],
  sea:['strata',.75,1.18,1.27],rift:['strata',.37,.36,.56],reef:['strata',1.53,1.73,1.73],
  fossil:['chalk',.58,.41,.26],quartz:['chalk',.61,.79,.83],clay:['chalk',.57,.267,.135],
  coal:['iron',.31,.28,.35],steel:['iron',1.94,2.05,2.17],silver:['iron',3.66,3.62,3.27],
  bronze:['copper',.61,.56,.55],gold:['copper',1.28,1.48,1.39],patina:['copper',.24,.72,1.28],
  wood:['oak',1,1,1],nut:['oak',.54,.49,.56],bark:['oak',.32,.30,.37],honey:['oak',1.39,1.35,1.18],
  leather:['hide',.69,.56,.61],boot:['hide',.31,.28,.36],red:['port',1.55,1.28,1.04],
  blue:['indigo',1.39,1.33,1.22],felt:['indigo',.63,.48,.65],rope:['twine',.86,.92,.91],
  linen:['flax',1,1,1],ochre:['flax',.97,.61,.27],seal:['wax',.68,.56,.65],
  glaze:['slip',.97,.82,.64],waxen:['slip',.96,.713,.43],bone:['slip',.71,.52,.34],
  ink:['slip',.028,.02,.038],cobalt:['slip',.071,.20,.35],rust:['slip',.33,.053,.028],
  water:['wet',.24,.56,.63],wine:['wet',.52,.087,.087],amber:['glass',3.7,1.6,.49]
}
export const dye=m=>tint[m]??[m,1,1,1]
export function textileUV(m,uv,opts){
  if(m==='oak'){
    const tile=opts?.end?regions.endA:regions.long
    const u=uv.map(p=>p[0]),v=uv.map(p=>p[1])
    const a=Math.min(...u),b=Math.min(...v),w=Math.max(.001,Math.max(...u)-a),h=Math.max(.001,Math.max(...v)-b)
    const k=Math.min(96,tile[2]/w,tile[3]/h)
    const i=opts?.offset??[.35,.4]
    return uv.map(([x,y])=>oakUV(tile,((x-a)*k+(tile[2]-w*k)*i[0])/tile[2],((y-b)*k+(tile[3]-h*k)*i[1])/tile[3]))
  }
  const k=palette[m]?.[1]
  if(!k)throw Error('缺材料 '+m)
  return k===1?uv:uv.map(([u,v])=>[u*k,v*k])
}
export async function finishes(T,loader=new T.TextureLoader()){
  const images=new Map(),load=k=>{
    if(!images.has(k))images.set(k,loader.loadAsync(new URL('../textures/'+k+'.png',import.meta.url).href))
    return images.get(k)
  }
  const entries=await Promise.all(Object.entries(palette).map(async([k,[, ,roughness,metalness]])=>{
    const key=k==='mirror'?'glass':k
    const data=key==='rock'?'-rg':key==='oak'?'-rough':['iron','glass','copper'].includes(key)?'-hrm':null
    const [map,aux]=await Promise.all([load(key),data&&load(key+data)])
    let m
    if(k==='rock')m=sample(T,[map,aux])
    else if(['iron','glass','copper'].includes(k))m=newSurface(T,k,[map,aux])
    else{
      map.colorSpace=T.SRGBColorSpace
      for(const t of [map,aux])if(t){
        t.magFilter=t===map?T.NearestFilter:T.LinearFilter
        t.minFilter=T.LinearMipmapLinearFilter
        t.generateMipmaps=true;t.anisotropy=4
        t.wrapS=t.wrapT=k==='oak'?T.ClampToEdgeWrapping:T.RepeatWrapping
        t.needsUpdate=true
      }
      m=new T.MeshStandardMaterial({map,roughness,metalness})
      if(k==='oak'){m.roughnessMap=aux;m.roughness=1}
      if(k==='mirror'){m.color.set(0x41415b);m.envMapIntensity=.64}
      if(k==='wet'){m.transparent=true;m.opacity=.85;m.depthWrite=false;m.side=T.DoubleSide}
    }
    m.name='B5933/'+k;m.vertexColors=true
    return [k,m]
  }))
  return Object.fromEntries(entries)
}
export function disposeFinishes(mats){
  const textures=new Set()
  for(const m of Object.values(mats)){for(const p of [m.map,m.bumpMap,m.roughnessMap,m.metalnessMap])if(p)textures.add(p);m.dispose()}
  for(const t of textures)t.dispose()
}
