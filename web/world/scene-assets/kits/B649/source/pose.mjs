import * as T from '/three.module.js'
import { solid, clear, releaseMaps } from './surfaces.mjs'
import { group } from './joinery.mjs'
const clamp=v=>{
  if(!Number.isFinite(v))throw new TypeError('行程或透明度须为有限数')
  return Math.max(0,Math.min(1,v))
}
const up=new T.Vector3(0,1,0)
const axis={x:new T.Vector3(1,0,0),y:up,z:new T.Vector3(0,0,1)}
const temp=new T.Vector3()
function place(obj,d,state){
  const t=state[d.input]
  if(d.axis){
    obj.quaternion.setFromAxisAngle(axis[d.axis],d.angle*t)
    temp.fromArray(d.pivot).applyQuaternion(obj.quaternion)
    obj.position.fromArray(d.pivot).sub(temp)
  }else if(d.offset)obj.position.fromArray(d.offset).multiplyScalar(t)
}
const cache=new Map(),opacityCache=new WeakMap()
const rigid=new WeakSet()
const clothHandlers=new Map()
export function motion(name,fn){clothHandlers.set(name,fn)}
export function setPose(root,next={}){
  let state=root.userData.pose
  const t=clamp(next.open??state.open)
  // 正在移动时不显示伸出的锁舌。退回闭位不会自动上栓。
  const bolt=t>0?0:clamp(next.bolt??state.bolt)
  root.traverse(o=>{
    if(o.userData.pose)o.userData.pose={open:t,bolt}
    const drive=o.userData.drive
    if(!drive)return
    if(drive.handler){
      const f=clothHandlers.get(drive.handler)
      if(!f)throw Error('缺少运动驱动 '+drive.handler)
      f(o,drive,t,bolt)
    } else place(o,drive,{open:t,bolt})
  })
  root.updateWorldMatrix(true,true)
  return root
}
export const setOpen=(root,open)=>setPose(root,{open})
export const setBolt=(root,bolt)=>setPose(root,{bolt})
export function setTravel(root,t){
  t=clamp(t)
  return setPose(root,{open:Math.max(0,(t-.125)/.875),bolt:Math.max(0,1-t*8)})
}
export function layers(root){
  const list=new Set()
  root.traverse(o=>{if(o.userData.layer)list.add(o.userData.layer)})
  return [...list]
}
export function setLayer(root,key,show){
  root.traverse(o=>{if(o.userData.layer===key)o.visible=!!show})
  return root
}
export function setOpacity(root,amount){
  const a=clamp(amount)
  // 按网格保留原材质引用，允许在同一扇门里单独淡出任意一个附件。
  root.traverse(o=>{
    if(!o.isMesh)return
    if(a===1){
      const info=opacityCache.get(o)
      if(info){
        o.material=info.original
        o.castShadow=info.shadow
        o.visible=info.visible
        info.clone.dispose()
        opacityCache.delete(o)
      }
      return
    }
    if(!opacityCache.has(o)){
      const original=o.material,clone=original.clone()
      clone.transparent=true;clone.depthWrite=false
      opacityCache.set(o,{original,clone,shadow:o.castShadow,visible:o.visible})
      o.material=clone
    }
    const info=opacityCache.get(o)
    o.visible=info.visible&&a>0
    o.castShadow=false
    o.material.opacity=info.original.opacity*a
  })
  return root
}
// 根局部或世界坐标，取当前姿态。空挂点不携带材质，也不增加绘制次数。
export function anchors(root,world=false,kind=null){
  root.updateWorldMatrix(true,true)
  const inv=root.matrixWorld.clone().invert(),result=[]
  root.traverse(o=>{
    const a=o.userData.anchor
    if(!a||kind&&a.kind!==kind)return
    const m=world?o.matrixWorld:new T.Matrix4().multiplyMatrices(inv,o.matrixWorld)
    const p=new T.Vector3().setFromMatrixPosition(m)
    const n=new T.Vector3(...a.normal).applyNormalMatrix(new T.Matrix3().getNormalMatrix(m))
    result.push({name:o.name,kind:a.kind,point:p.toArray(),normal:n.toArray()})
  })
  return result
}
export const grips=(root,world=false)=>anchors(root,world,'grip')
export function instance(name,map,buildPart){
  const cacheId=name+(map?':m':':n')
  if(!cache.has(cacheId)){
    const template=group(null,name)
    template.userData={part:name,pose:{open:0,bolt:0},detail:map?'map':'near'}
    buildPart(template)
    template.traverse(o=>{if(o.isMesh&&!o.userData.flex)rigid.add(o.geometry)})
    cache.set(cacheId,template)
  }
  const part=cache.get(cacheId).clone()
  part.traverse(o=>{if(o.userData.flex)o.geometry=o.geometry.clone()})
  return part
}
export function apply(root,options){
  setPose(root,options)
  for(const [name,state] of Object.entries(options.layers??{}))setLayer(root,name,state)
  if(options.opacity!=null)setOpacity(root,options.opacity)
  return root
}
export function free(root){
  setOpacity(root,1)
  root.traverse(o=>{
    if(o.isMesh&&!rigid.has(o.geometry))o.geometry.dispose()
    if(o.isInstancedMesh)o.dispose()
  })
  root.removeFromParent()
}
export function disposeLibrary(){
  for(const item of cache.values())item.traverse(o=>{if(o.isMesh)o.geometry.dispose()})
  cache.clear()
  releaseMaps()
}
// 固定姿态可合并到一次不透明绘制。透明体保留每道门的独立排序。
export function freeze(root,matrices=[new T.Matrix4()]){
  if(!matrices.length)throw Error('至少需要一个实例')
  root.updateWorldMatrix(true,true)
  const origin=root.matrixWorld.clone().invert(),result=group(null,root.name+'.static')
  for(const material of [solid,clear]){
    const pos=[],nor=[],uv=[],colors=[],index=[]
    root.traverseVisible(mesh=>{
      if(!mesh.isMesh)return
      if(mesh.material!==solid&&mesh.material!==clear)throw Error('请先恢复原始材质后再固定姿态')
      if(mesh.material!==material)return
      const g=mesh.geometry.clone().applyMatrix4(new T.Matrix4().multiplyMatrices(origin,mesh.matrixWorld))
      const base=pos.length/3
      for(const [arr,key] of [[pos,'position'],[nor,'normal'],[uv,'uv'],[colors,'color']]){
        for(const a of g.attributes[key].array)arr.push(a)
      }
      for(const i of g.index.array)index.push(i+base)
      g.dispose()
    })
    if(!index.length)continue
    const geo=new T.BufferGeometry()
    for(const [name,a,n] of [['position',pos,3],['normal',nor,3],['uv',uv,2],['color',colors,3]])
      geo.setAttribute(name,new T.Float32BufferAttribute(a,n))
    geo.setIndex(index)
    geo.computeBoundingBox();geo.computeBoundingSphere()
    if(material===solid){
      const mesh=new T.InstancedMesh(geo,solid,matrices.length)
      matrices.forEach((m,i)=>mesh.setMatrixAt(i,m))
      mesh.castShadow=mesh.receiveShadow=true;mesh.computeBoundingSphere()
      result.add(mesh)
    }else{
      for(const m of matrices){
        const mesh=new T.Mesh(geo,clear)
        mesh.applyMatrix4(m)
        mesh.receiveShadow=true
        result.add(mesh)
      }
    }
  }
  return result
}
