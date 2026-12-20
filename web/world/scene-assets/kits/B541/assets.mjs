// B541 · 环境件。调用方传入 Three.js，单件与套件均不写入场景或游戏状态。
import {Builder} from './mesh.mjs'
import {profiles,assignment,anchors} from './profiles.mjs'
import {loadRoofMaterial,disposeRoofMaterial} from './palette.mjs'
import {base} from './panels.mjs'
import {joints} from './joints.mjs'
import {openings,socket} from './openings.mjs'
import {damage} from './damage.mjs'
export {profiles,loadRoofMaterial,disposeRoofMaterial}
export {ramps,zones} from './palette.mjs'
const pair=(p,n)=>[p,n]
const up=[0,1,0],south=[0,0,1],east=[1,0,0],west=[-1,0,0],north=[0,0,-1]
export function interfaceFor(node,o={}){
  const {p,key:k}=assignment(node),lift=o.lift??.72
  const ports=anchors(p,k==='A2'||k==='C3'?1:2)
  const R=p.rise,P=p.pitch,h=p.lip
  switch(k){
    case 'A3': return {soffit:pair([0,.04,1],up),front:pair([0,.04,1],south)}
    case 'A4': return {fascia:pair([0,.146,1],north),lip:pair([0,.261,1.103],south)}
    case 'B1': return {ridge:pair([0,0,0],up),west:pair([-1,0,0],west),east:pair([1,0,0],east)}
    case 'B2': return {west:ports.west,north:pair([0,P,-1],north),toe:pair([1,0,1],up),peak:pair([-1,R,-1],up)}
    case 'B3': return {east:ports.east,south:pair([0,P,1],south),toe:pair([1,0,1],up),peak:pair([-1,R,-1],up)}
    case 'B4': return {west:pair([-1,P+lift,0],west),east:ports.east,low:pair([.5,0,1],south),
      high:pair([-.5,lift,1],south),lowTop:pair([.5,R,-1],north),highTop:pair([-.5,R+lift,-1],north)}
    case 'B5': return {ridgeEnd:pair([0,0,0],west),face:pair([.165,.221,-.007],east)}
    case 'C1':case 'C2':case 'C4':{
      const {x,y,z,dir}=socket(p,k)
      if(k==='C4')return {bracket:pair([.32,.17,1.064],north),outlet:pair([x,y,z],dir)}
      return {...ports,seat:pair([x,y,z],dir)}
    }
    case 'C3':return {...ports,wall:pair([.5,P+h+.151,0],east)}
    case 'D4':return {west:ports.west,high:ports.high,eave:pair([-.29,0,1],south),eastCut:pair([1,1.57*P,-.57],east)}
    default:return ports
  }
}
function params(o={}){
  const seed=o.seed??541,offset=o.offset??0,lift=o.lift??.72
  if(!Number.isSafeInteger(seed)||!Number.isFinite(offset)||!Number.isFinite(lift))throw TypeError('seed 为整数，offset 和 lift 为有限数')
  const corner=o.corner||''
  if(corner&&!['insideLeft','insideRight','outsideLeft','outsideRight'].includes(corner))throw RangeError('檐角需要指定内外与左右')
  return {seed,offset,lift,corner,far:!!o.far}
}
export function geometry(T,node,options){
  const o=params(options),{p,key}=assignment(node)
  const b=new Builder(T,o)
  ;({A:base,B:joints,C:openings,D:damage})[key[0]](b,p,key,o)
  const g=b.finish()
  g.name=node+(o.far?'/far':'')
  const ports=interfaceFor(node,o)
  const hole=['C1','C2','C4'].includes(key)?socket(p,key):null
  Object.assign(g.userData,{node,series:p.id,key,...o,rise:p.rise,pitch:p.pitch,lap:p.lap,ports,hole})
  return g
}
function decorate(T,m,g){
  m.name=g.userData.node
  m.userData={...g.userData,ports:interfaceFor(m.name,g.userData)}
  m.castShadow=m.receiveShadow=true
  for(const key of ['seat','outlet','wall']){
    if(!m.userData.ports[key])continue
    const [position,normal]=m.userData.ports[key]
    const mount=new T.Object3D()
    mount.name=key
    mount.position.set(...position)
    mount.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),new T.Vector3(...normal))
    mount.userData.normal=normal
    m.add(mount)
  }
  return m
}
function piece(node){
  return (T,material,o)=>{
    const g=geometry(T,node,o)
    return decorate(T,new T.Mesh(g,material),g)
  }
}
export const ROF_01A_1=piece('ROF_01A_1')
export const ROF_01A_2=piece('ROF_01A_2')
export const ROF_01A_3=piece('ROF_01A_3')
export const ROF_01A_4=piece('ROF_01A_4')
export const ROF_01B_1=piece('ROF_01B_1')
export const ROF_01B_2=piece('ROF_01B_2')
export const ROF_01B_3=piece('ROF_01B_3')
export const ROF_01B_4=piece('ROF_01B_4')
export const ROF_01B_5=piece('ROF_01B_5')
export const ROF_01C_1=piece('ROF_01C_1')
export const ROF_01C_2=piece('ROF_01C_2')
export const ROF_01C_3=piece('ROF_01C_3')
export const ROF_01C_4=piece('ROF_01C_4')
export const ROF_01D_1=piece('ROF_01D_1')
export const ROF_01D_2=piece('ROF_01D_2')
export const ROF_01D_3=piece('ROF_01D_3')
export const ROF_01D_4=piece('ROF_01D_4')
export const ROF_02A_1=piece('ROF_02A_1')
export const ROF_02A_2=piece('ROF_02A_2')
export const ROF_02A_3=piece('ROF_02A_3')
export const ROF_02A_4=piece('ROF_02A_4')
export const ROF_02B_1=piece('ROF_02B_1')
export const ROF_02B_2=piece('ROF_02B_2')
export const ROF_02B_3=piece('ROF_02B_3')
export const ROF_02B_4=piece('ROF_02B_4')
export const ROF_02B_5=piece('ROF_02B_5')
export const ROF_02C_1=piece('ROF_02C_1')
export const ROF_02C_2=piece('ROF_02C_2')
export const ROF_02C_3=piece('ROF_02C_3')
export const ROF_02C_4=piece('ROF_02C_4')
export const ROF_02D_1=piece('ROF_02D_1')
export const ROF_02D_2=piece('ROF_02D_2')
export const ROF_02D_3=piece('ROF_02D_3')
export const ROF_02D_4=piece('ROF_02D_4')
export const ROF_03A_1=piece('ROF_03A_1')
export const ROF_03A_2=piece('ROF_03A_2')
export const ROF_03A_3=piece('ROF_03A_3')
export const ROF_03A_4=piece('ROF_03A_4')
export const ROF_03B_1=piece('ROF_03B_1')
export const ROF_03B_2=piece('ROF_03B_2')
export const ROF_03B_3=piece('ROF_03B_3')
export const ROF_03B_4=piece('ROF_03B_4')
export const ROF_03B_5=piece('ROF_03B_5')
export const ROF_03C_1=piece('ROF_03C_1')
export const ROF_03C_2=piece('ROF_03C_2')
export const ROF_03C_3=piece('ROF_03C_3')
export const ROF_03C_4=piece('ROF_03C_4')
export const ROF_03D_1=piece('ROF_03D_1')
export const ROF_03D_2=piece('ROF_03D_2')
export const ROF_03D_3=piece('ROF_03D_3')
export const ROF_03D_4=piece('ROF_03D_4')
export const parts=Object.freeze({
  ROF_01A_1,ROF_01A_2,ROF_01A_3,ROF_01A_4,ROF_01B_1,ROF_01B_2,ROF_01B_3,ROF_01B_4,ROF_01B_5,ROF_01C_1,ROF_01C_2,ROF_01C_3,ROF_01C_4,ROF_01D_1,ROF_01D_2,ROF_01D_3,ROF_01D_4,
  ROF_02A_1,ROF_02A_2,ROF_02A_3,ROF_02A_4,ROF_02B_1,ROF_02B_2,ROF_02B_3,ROF_02B_4,ROF_02B_5,ROF_02C_1,ROF_02C_2,ROF_02C_3,ROF_02C_4,ROF_02D_1,ROF_02D_2,ROF_02D_3,ROF_02D_4,
  ROF_03A_1,ROF_03A_2,ROF_03A_3,ROF_03A_4,ROF_03B_1,ROF_03B_2,ROF_03B_3,ROF_03B_4,ROF_03B_5,ROF_03C_1,ROF_03C_2,ROF_03C_3,ROF_03C_4,ROF_03D_1,ROF_03D_2,ROF_03D_3,ROF_03D_4
})
export function createRoofKit(T,material){
  if(!material?.isMaterial)throw TypeError('请先传入 loadRoofMaterial(T) 返回的共享材质')
  const shapes=new Map(),faded=new WeakMap()
  let ghost
  function shared(node,options){
    const opts=params(options),k=JSON.stringify([node,opts])
    if(!shapes.has(k))shapes.set(k,geometry(T,node,opts))
    return shapes.get(k)
  }
  function make(node,o){
    const g=shared(node,o)
    return decorate(T,new T.Mesh(g,material),g)
  }
  function instances(node,matrices,o){
    if(!matrices?.length)throw RangeError('实例需要至少一个局部矩阵')
    const g=shared(node,o),m=new T.InstancedMesh(g,material,matrices.length)
    matrices.forEach((a,i)=>m.setMatrixAt(i,a))
    m.name=node+'/static'
    m.castShadow=m.receiveShadow=true
    m.computeBoundingBox();m.computeBoundingSphere();m.instanceMatrix.needsUpdate=true
    return m
  }
  function cutaway(group,mode='show'){
    if(!['hide','fade','show'].includes(mode))throw RangeError('show / fade / hide')
    group.visible=mode!=='hide'
    group.traverse(mesh=>{
      if(!mesh.isMesh)return
      if(mode==='fade'&&mesh.material===material){
        if(!ghost){
          ghost=material.clone()
          ghost.name=material.name+'/cutaway'
          ghost.transparent=true;ghost.depthWrite=false;ghost.opacity=.115
        }
        faded.set(mesh,[mesh.material,mesh.castShadow])
        mesh.material=ghost;mesh.castShadow=false
      }
      if(mode!=='fade'&&faded.has(mesh)){
        const [original,casts]=faded.get(mesh)
        mesh.material=original;mesh.castShadow=casts
        faded.delete(mesh)
      }
    })
    return group
  }
  return {make,instances,shared,cutaway,material,dispose(){
    for(const g of shapes.values())g.dispose()
    shapes.clear()
    ghost?.dispose()
  }}
}
