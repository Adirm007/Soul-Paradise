import { Form, TAU, noise } from './form.mjs'

// 自制的半透矿物、绷皮和霜花。颜色在 sRGB 内选阶，镶入物的位置固定在 UV 上。
export const chips={
  ice:['#405977','#6e95b9','#8eb9dc','#cce6ee','#f7ffff'],
  resin:['#68253a','#a43e25','#d77320','#f5a339','#ffde86'],
  gem:['#2d2348','#4a477b','#5966a0','#7195be','#b7e3f2'],
  skin:['#745045','#a46d51','#c3956e','#e9c491','#ffe4ac']
}
function paint(T,kind){
  const N=96,data=new Uint8Array(N*N*4)
  const rgb=chips[kind].map(c=>[1,3,5].map(i=>parseInt(c.slice(i,i+2),16)))
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){
    const u=TAU*Math.floor(x/2)/48,v=TAU*Math.floor(y/2)/48
    const r=noise(x+N*y,93),flake=noise((x>>1)+48*(y>>1),100)
    let k=2
    if(kind==='ice'){
      const vein=Math.sin(4*u+2*v+Math.cos(v)*.7)+.55*Math.sin(3*v-2*u)
      const branch=Math.abs(Math.sin(7*v-4*u+.4*Math.cos(8*v)))
      k=vein<-.96?1:vein>.6?3:2
      if(branch<.16&&vein>-.14||Math.abs(vein)<.11)k=4
    }else if(kind==='resin'){
      const band=Math.sin(2*v-3*u+.62*Math.sin(4*u+2*v)+.45*Math.cos(u-v*5))
      k=band<-.84?1:band<-.4?2:3
      if(Math.abs(band)<.09&&flake>.35)k=4
      if(flake<.025)k=0
    }else if(kind==='skin'){
      const fold=Math.sin(4*u+2*v+.6*Math.sin(11*v))+.5*Math.cos(2*u+7*v)
      k=fold<-.9?1:fold>.93?3:2
      if((x+3*y)%16===0&&r<.51) k--
    }else{
      const vein=Math.sin(2*u+v+.28*Math.cos(2*v-u))
      k=vein<-.8?1:vein>.8?3:2
      if(Math.abs(vein)<.063||((x-y+96)%24===0&&r<.42))k++
    }
    if(r<.017)k++
    data.set([...rgb[Math.min(4,k)],255],4*(x+y*N))
  }
  const tex=new T.DataTexture(data,N,N)
  tex.name='B349/'+kind;tex.wrapS=tex.wrapT=T.RepeatWrapping
  tex.magFilter=T.NearestFilter;tex.minFilter=T.LinearMipmapLinearFilter
  tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;tex.generateMipmaps=true;tex.needsUpdate=true
  return tex
}
function glow(T){
  const n=64,d=new Uint8Array(n*n*4)
  for(let i=0;i<n*n;i++){
    const r=Math.hypot(i%n-31.5,Math.floor(i/n)-31.5)/32
    d.set([255,255,255,Math.round(255*Math.max(0,1-r)**3)],4*i)
  }
  const tex=new T.DataTexture(d,n,n)
  tex.name='B349/halo';tex.magFilter=tex.minFilter=T.LinearFilter;tex.needsUpdate=true
  return new T.SpriteMaterial({map:tex,color:0xffa352,opacity:.5,blending:T.AdditiveBlending,depthWrite:false})
}
function materials(T,original={}){
  const m={...original}
  function standard(name,color,roughness,opts={}){
    m[name]=new T.MeshStandardMaterial({name:'B349/'+name,color,vertexColors:true,roughness,...opts})
  }
  for(const [kind,tint] of Object.entries({rock:0x777587,oak:0xa35d37,iron:0x4f5261,copper:0xcd8a49,glass:0x83a8b8})){
    if(!m[kind])standard(kind,tint,.75,kind==='glass'?{side:T.DoubleSide,transparent:true,depthWrite:false,opacity:.32}:{})
    m[kind].vertexColors=true
  }
  const hot=m.glass.clone()
  hot.name='B349/warm-glass';hot.color.set(0xffd78c);hot.opacity=.171
  m.warmGlass=hot
  // 透光色只随这一盏的材质槽切换，离线黑场仍然完全无光。
  m.glass.userData.coldPane=true
  const film={transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:false}
  for(const [kind,roughness,opacity] of [['ice',.27,.77],['skin',.78,1],['gem',.23,.40],['resin',.29,.51]]){
    standard(kind,0xffffff,roughness,{map:paint(T,kind),...(opacity===1?{}:{...film,opacity})})
  }
  standard('water',0x699fcf,.135,{...film,opacity:.86,metalness:.38})
  standard('cinder',0x3d2530,.77)
  for(const [key,c] of Object.entries({flame:0xffb658,heart:0xfff5b3,lumen:0x92dcff,ember:0xffa32a})){
    m[key]=new T.MeshBasicMaterial({name:'B349/'+key,color:c,vertexColors:true,toneMapped:false})
  }
  m.halo=glow(T)
  return m
}
// 正常渲染载入三件已验前置，按调用方指定的版本目录找文件。无需复制原件。
export async function prepare(T,{base=new URL('../../../',import.meta.url)}={}){
  const load=path=>import(new URL(path,base).href)
  const [{loadOak},{loadStone},{loadFinishes}]=await Promise.all([
    load('OBJ-01/v1/oak.mjs'),load('WAY-01/v1/stone.mjs'),load('LIT-01/v1/metal.mjs')
  ])
  const [oak,rock,metal]=await Promise.all([loadOak(T),loadStone(T,'rock'),loadFinishes(T)])
  // Three.js 同深度表面会按材质编号排序。并行读图结束后依次生成材质，
  // 让细小的钉头和镶边在冷、热缓存下有相同绘制次序。只共享贴图本身。
  const ordered={}
  for(const m of ['rock','iron','copper','glass']){
    const source=m==='rock'?rock:metal[m]
    ordered[m]=source.clone()
    source.dispose()
  }
  return workshop(T,{oak:oak.material(true),...ordered})
}
// 无 DOM 的几何检查可以用 workshop(T)。它不替代带 P0 贴图的画面验收。
export function workshop(T,original){
  const materialsById=materials(T,original),cache=new Map(),geometries=new Set(),ghosts=new Map()
  const kit={T,geometries,materials:materialsById,cache,ghosts,
    dispose(){
      const maps=new Set()
      for(const m of Object.values(materialsById)){
        for(const v of Object.values(m))if(v?.isTexture)maps.add(v)
        m.dispose()
      }
      for(const m of ghosts.values())m.dispose()
      for(const m of maps)m.dispose()
      for(const g of geometries)g.dispose()
      cache.clear();ghosts.clear();geometries.clear()
    }}
  return kit
}
const defaults={active:false,shade:true,flame:true,halo:false}
const panes=new WeakMap()
export function setState(root,patch={}){
  const flags={...defaults,...root.userData.controls,...patch}
  root.userData.controls=flags
  root.traverse(o=>{
    const cond=o.userData.when
    if(cond)o.visible=Object.keys(cond).every(k=>!!flags[k]===cond[k])
    if(o.isSprite&&o.name==='halo')o.raycast=()=>{}
    if(panes.has(o)){
      const {kit,cold,hot}=panes.get(o),m=flags.active&&flags.flame?hot:cold
      if(saved.has(o)){
        saved.get(o).material=m
        o.material=ghost(kit,m)
      }else o.material=m
    }
  })
  return root
}
const saved=new WeakMap()
function ghost(kit,m){
  if(!kit.ghosts.has(m)){
    const mat=m.clone();mat.transparent=true;mat.depthWrite=false;mat.opacity*=.115
    kit.ghosts.set(m,mat)
  }
  return kit.ghosts.get(m)
}
export function cutaway(kit,root,on){
  root.traverse(o=>{
    if(!o.isMesh&&!o.isSprite)return
    if(!on){
      if(saved.has(o)){Object.assign(o,saved.get(o));saved.delete(o)}
      return
    }
    if(saved.has(o))return
    const m=o.material
    saved.set(o,{material:m,castShadow:o.castShadow})
    o.material=ghost(kit,m);o.castShadow=false
  })
  return root
}
export function part(kit,id,key,draw,options={}){
  const tag=id+'/'+JSON.stringify(key)
  if(!kit.cache.has(tag)){
    const s=new Form(kit,id,options.variant??0)
    draw(s)
    s.root.userData.part=id
    kit.cache.set(tag,s.finish())
  }
  const obj=kit.cache.get(tag).clone()
  obj.traverse(o=>{
    if(o.isMesh&&o.userData.skin==='glass')panes.set(o,{kit,cold:kit.materials.glass,hot:kit.materials.warmGlass})
  })
  return setState(obj,options)
}
// 只提取当前可见的不透明网格。用于固定建筑，切换状态和逐件淡出的对象仍用原树。
export function instanceStatic(kit,root){
  const T=kit.T,groups=new Map(),result=new T.Group()
  result.name=root.name+'/static'
  result.position.copy(root.position);result.quaternion.copy(root.quaternion);result.scale.copy(root.scale)
  root.updateWorldMatrix(true,true)
  const inv=root.matrixWorld.clone().invert()
  root.traverseVisible(o=>{
    if(!o.isMesh||o.material.transparent||o.material.isMeshBasicMaterial)return
    const tag=o.geometry.uuid+'/'+o.material.uuid
    if(!groups.has(tag))groups.set(tag,[])
    groups.get(tag).push(o)
  })
  for(const objs of groups.values()){
    const first=objs[0],all=new T.InstancedMesh(first.geometry,first.material,objs.length)
    objs.forEach((o,i)=>all.setMatrixAt(i,inv.clone().multiply(o.matrixWorld)))
    all.castShadow=first.castShadow;all.receiveShadow=first.receiveShadow;all.name=first.name
    all.instanceMatrix.needsUpdate=true;all.computeBoundingSphere();result.add(all)
  }
  return result
}
