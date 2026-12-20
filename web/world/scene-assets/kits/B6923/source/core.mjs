// B6923。共用底心、局部轴与关节，原型只缓存几何和材质。
import * as T from '/three.module.js'
import {Bench,stop} from './bench.mjs'
import {disposeSurfaces} from './surfaces.mjs'
export {T}
export {tau,arc,curve,radial,sides,stop} from './bench.mjs'
export const {sin,cos,PI,abs,min,max,sqrt,hypot}=Math
export const O=[0,0,0],X=[1,0,0],Y=[0,1,0],Z=[0,0,1],RX=[PI/2,0,0],RZ=[0,0,-PI/2]
export const seq=(n,f)=>Array.from({length:n},(_,i)=>f(i,i*2*PI/n))
export const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t)
export const add=(a,b)=>a.map((v,i)=>v+b[i])
export const mul=(a,t)=>a.map(v=>v*t)
export const rand=i=>{let a=Math.imul((i|0)^3127469,0x9e3779b1);a=Math.imul((a>>>16)^a,0x21f0aaad);return ((a^(a>>>15))>>>0)/4294967296}
export function around(s,n,fn,x=0,y=0,z=0,start=0){seq(n,(j,a)=>s.pose([x,y,z],[0,a+start,0],u=>fn(u,j,a+start)))}
export function arr(s,n,fn,delta,center=O){
  seq(n,i=>s.pose(add(center,mul(delta,i-(n-1)/2)),O,b=>fn(b,i)))
}
const parts=new Map(),cache=new Map()
// 由行程实测给前缘留量，站位不穿过已展开的箱门、踏板或抽屉。
const overhang={MIN_13_1:.006,MIN_31_3:.981,CIV_43_1:.061,CIV_13_2:.45,CIV_22_4:.38,CIV_28_4:.028}
export function ticket(code,description,...builders){
  builders.forEach((draw,i)=>{
    const id=code+'_'+(i+1)
    if(parts.has(id))throw Error(id)
    parts.set(id,{draw,description})
  })
}
export const keys=()=>[...parts.keys()]
Bench.prototype.pin=function(name,p,n=Y){
  const a=new T.Object3D();a.name='@'+name
  a.position.fromArray(p).applyMatrix4(this.m)
  a.userData.normal=new T.Vector3(...n).transformDirection(this.m).toArray()
  this.group.add(a);return a
}
Bench.prototype.move=function(name,pos,axis,low,high,draw,channel=name,start=0){
  const g=this.layer(name,pos,draw)
  g.userData.drive={channel,axis,low,high,start,pos:g.position.toArray(),q:g.quaternion.toArray()}
  return g
}
Bench.prototype.switch=function(name,draw,on=false,channel=name,reverse=false){
  return this.layer(name,O,draw,O,{toggle:{channel,on,reverse}})
}
Bench.prototype.note=function(text){this.group.userData.note=text}
Bench.prototype.mount=function(mode){this.group.userData.mount=mode}
Bench.prototype.work=function(x,y,z,n=Y){this.pin('work',[x,y,z],n)}
Bench.prototype.grip=function(x,y,z,n=X){this.pin('grip',[x,y,z],n)}
// 沿轴的位移是相对距离，转动是弧度。每个通道 0…1，复位不累积误差。
const ax={x:X,y:Y,z:Z}
export function set(root,state={}){
  const saved=root.userData.state??={}
  Object.assign(saved,state)
  root.traverse(o=>{
    const {drive:d,toggle:t}=o.userData
    if(t)o.visible=Boolean(saved[t.channel]??t.on)!==t.reverse
    if(!d)return
    const x=stop(Number(saved[d.channel]??d.start))
    if(!Number.isFinite(x))throw RangeError(d.channel)
    const v=d.low+x*(d.high-d.low),axis=new T.Vector3(...ax[d.axis[1]])
    o.quaternion.fromArray(d.q);o.position.fromArray(d.pos)
    if(d.axis[0]==='r')o.rotateOnAxis(axis,v)
    else if(d.axis[0]==='s')o.scale[d.axis[1]]=v
    else o.translateOnAxis(axis,v)
  })
  // 翻板斜撑为滑动套管。每帧用上下两个真实销点解算长度与方向。
  root.updateWorldMatrix(true,true)
  root.traverse(g=>{
    if(!g.userData.stay)return
    const target=g.parent.getObjectByName('@'+g.userData.stay)
    const direction=g.parent.worldToLocal(target.getWorldPosition(new T.Vector3())).sub(g.position)
    const length=direction.length()
    g.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),direction.normalize())
    if(g.userData.piston)g.scale.y=length
    else g.children.find(c=>c.name==='extension').position.y=length
    g.updateWorldMatrix(false,true)
  })
  return root
}
export function reset(o,opts){o.userData.state={};return set(o,opts)}
export function bounds(o,visible=true){
  o.updateWorldMatrix(true,true)
  const bb=new T.Box3(),q=new T.Vector3()
  const addNode=m=>{
    if(!m.isMesh)return
    const p=m.geometry.attributes.position
    const world=new T.Matrix4()
    for(let j=0;j<(m.isInstancedMesh?m.count:1);j++){
      if(m.isInstancedMesh){m.getMatrixAt(j,world);world.premultiply(m.matrixWorld)}
      else world.copy(m.matrixWorld)
      for(let i=0;i<p.count;i++)bb.expandByPoint(q.fromBufferAttribute(p,i).applyMatrix4(world))
    }
  }
  if(visible)o.traverseVisible(addNode);else o.traverse(addNode)
  return bb
}
export function sockets(root,world=false){
  root.updateWorldMatrix(true,true)
  const inv=world?new T.Matrix4():root.matrixWorld.clone().invert()
  const out={}
  root.traverse(g=>{
    if(!g.userData.normal)return
    const m=inv.clone().multiply(g.matrixWorld),id=g.name.slice(1)
    if(out[id])throw Error('重名安装点 '+root.name+' '+id)
    out[id]={p:new T.Vector3().setFromMatrixPosition(m).toArray(),n:new T.Vector3(...g.userData.normal).transformDirection(m).toArray()}
  })
  return out
}
export function channels(root){
  const map={}
  root.traverse(g=>{
    const {drive:d,toggle:t}=g.userData
    if(d)map[d.channel]=d.start
    if(t)map[t.channel]=t.on
  });return map
}
export function create(id,settings={}){
  if(!cache.has(id)){
    const part=parts.get(id)
    if(!part)throw Error('未分配 '+id)
    const s=new Bench()
    try{part.draw(s)}catch(e){throw new Error(id+' '+e.message,{cause:e})}
    const datum=s.finish(),root=new T.Group()
    root.name=id;datum.name='datum';root.add(datum);set(root)
    const a=bounds(root)
    if(a.isEmpty())throw Error('空物件 '+id)
    const delta=a.getCenter(new T.Vector3()).negate()
    delta.y=-a.min.y;datum.position.copy(delta)
    const mount=datum.userData.mount??'base'
    root.userData={id,datum:delta.toArray(),mount,description:part.description,note:datum.userData.note??'',state:{}}
    function anchor(name,p,n){
      if(root.getObjectByName('@'+name))return
      const o=new T.Object3D();o.position.fromArray(p);o.name='@'+name;o.userData.normal=n;root.add(o)
    }
    const [w,h,d]=a.getSize(new T.Vector3()).toArray()
    anchor('base',O,[0,-1,0])
    anchor('front',[0,h*.5,d/2],Z)
    if(mount==='wall')anchor('wall',[0,h/2,-d/2],[0,0,-1])
    if(mount==='hang')anchor('hang',[0,h,0],Y)
    if(mount==='corner')anchor('corner',[-w/2,h/2,-d/2],[-Math.SQRT1_2,0,-Math.SQRT1_2])
    if(id.startsWith('MIN')||id.startsWith('CIV')){
      const type=Number(id.split('_')[1])%3
      if(type===1){
        if(!root.getObjectByName('@work'))throw Error('未标工作面 '+id)
        anchor('stand',[0,0,d/2+.55+(overhang[id]??0)],[0,0,-1])
        if(overhang[id])anchor('approach',[0,0,d/2+.55],[0,0,-1])
      }else if(type===0)anchor('pick',[0,h,0],Y)
    }
    root.userData.anchors=sockets(root)
    cache.set(id,root)
  }
  return set(cache.get(id).clone(true),settings)
}
export function pose(o,[x,y,z],degrees=0){o.position.set(x,y,z);o.rotation.y=-degrees*PI/180;o.updateMatrixWorld(true);return o}
export function dock(o,key,where,angle=0){
  const p=sockets(o)[key].p;pose(o,O,angle)
  o.position.fromArray(where).sub(new T.Vector3(...p).applyQuaternion(o.quaternion))
  o.updateWorldMatrix(true,true);return o
}
export function dispose(){
  cache.forEach(g=>g.traverse(o=>o.geometry?.dispose()));cache.clear();disposeSurfaces()
}
// 同型静件快照合批，透明件、需要操作的关节保留原件时不调用。
export function instances(prototype,transforms){
  const g=new T.Group();prototype.updateWorldMatrix(true,true)
  const inv=prototype.matrixWorld.clone().invert()
  prototype.traverseVisible(m=>{
    if(!m.isMesh)return
    const local=inv.clone().multiply(m.matrixWorld)
    const mesh=new T.InstancedMesh(m.geometry,m.material,transforms.length)
    transforms.forEach((mat,i)=>mesh.setMatrixAt(i,mat.clone().multiply(local)))
    mesh.castShadow=m.castShadow;mesh.receiveShadow=true;g.add(mesh)
  })
  return g
}
