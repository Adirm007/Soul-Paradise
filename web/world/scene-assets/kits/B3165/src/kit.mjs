// 工件以装配坐标建模。画面与实测共用这一套工厂和活动轴。
import * as T from '/three.module.js'
import {release as freeBase,Shop,body,cached,group,mount,clamp,PI,TAU,both,X,Y,Z,sin,cos,minus,unit,plus,mix,mul} from './craft.mjs'
export * from './craft.mjs'
export {T}
export const seq=(n,f)=>Array.from({length:n},(_,i)=>f(i,i/n))
export const arc=(n,f)=>seq(n+1,i=>f(i/n,i))
export const polar=(x,y,z,r,a)=>[x+r*cos(a),y+r*sin(a),z]
export const around=(n,f,shift=0)=>seq(n,(i,u)=>f(TAU*u+shift,i))
export const rad=PI/180
const special=new Map()
export function release(){for(const v of special.values())v.dispose(); special.clear();freeBase()}
function finish(b,g,name,type='body'){
 if(!b.idx.length)return
 const m=b.finish(g,name)
 if(type==='body')return m
 if(!special.has(type)||special.get(type).map!==body.map){
  const v=body.clone(); v.name='B3165.'+type
  if(type==='glass'){
   v.transparent=true; v.opacity=.77; v.depthWrite=false
   v.side=T.DoubleSide;v.forceSinglePass=false;v.bumpScale=.0009
  }
  if(type==='lit'){v.emissive.set(0xffb74b);v.emissiveIntensity=1.35}
  special.set(type,v)
 }
 m.material=special.get(type);m.castShadow=false;m.userData.layer=type
 if(type==='glass')m.renderOrder=4
 return m
}
export function layer(root,name,at,draw,options={}){
 const g=group(name,at);root.add(g)
 const {turn,move,rotation,type,role,channel='open'}=options
 if(rotation)g.rotation.set(...rotation)
 if(turn||move)g.userData.motion={turn,move,base:at,angle:g.rotation.toArray().slice(0,3),channel,rate:options.rush||1,delay:options.delay||0}
 if(role)g.userData.role=role
 const b=new Shop(23+root.children.length)
 draw(b,g);finish(b,g,name+'.surface',type);return g
}
export function cut(root,on=true){
 root.traverse(n=>{
  if(!n.isMesh)return
  if(on){if(n.userData.saved)return
   const old=n.material; n.userData.saved=true
   fading.set(n,[old,n.castShadow]);n.material=old.clone()
   Object.assign(n.material,{transparent:true,opacity:.115,depthWrite:false});n.castShadow=false
  }else if(fading.has(n)){
   n.material.dispose();[n.material,n.castShadow]=fading.get(n);fading.delete(n);delete n.userData.saved
  }
 })
 return root
}
const fading=new WeakMap()
export function setState(root,opts={}){
 if(typeof opts==='number')opts={open:opts}
 root.traverse(n=>{
   const {motion:a,role,layer:mat,link}=n.userData
   if(a&&opts[a.channel]!=null){
     const t=clamp((opts[a.channel]-a.delay)*a.rate)
     if(a.turn)n.rotation.set(...plus(a.angle,mul(a.turn,t)))
     if(a.move)n.position.fromArray(plus(a.base,mul(a.move,t)))
   }
   if(link&&opts.open!=null){
    const end=new T.Vector3(...link.end).applyAxisAngle(new T.Vector3(1,0,0),clamp((opts.open-.4)/.6)*PI/2).add(new T.Vector3(...link.hinge))
    const line=end.sub(n.position);n.scale.y=line.length();n.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),line.normalize())
   }
   if(role&&opts[role]!=null)n.visible=!!opts[role]
   if(mat==='glass'&&opts.glass!=null)n.visible=!!opts.glass
   if(mat==='lit'&&opts.lit!=null){
     const target=opts.lit?special.get('lit'):body
     if(fading.has(n)){fading.get(n)[0]=target;n.material.emissive.copy(target.emissive);n.material.emissiveIntensity=target.emissiveIntensity}
     else n.material=target
   }
 })
 root.updateMatrixWorld(true)
 return root
}
export function component(id,draw,options={},variant='base'){
 const obj=cached(id,variant,root=>{
  const b=new Shop([...id].reduce((k,c)=>k+c.charCodeAt(0),0))
  draw(b,root)
  finish(b,root,id+'.body')
  if(root.userData.kind){
   const a=new T.Box3().setFromObject(root,true), c=a.getCenter(new T.Vector3()),size=a.getSize(new T.Vector3())
   const base=group('stock',[-c.x,-a.min.y,-c.z]);base.add(...root.children);root.add(base)
   const {kind,dock}=root.userData
   root.userData.anchors={}

   mark(root,'foot',[0,0,0]);mark(root,'front',[0,size.y*.42,size.z/2],Z)
   if(kind==='station'){mark(root,'operator',[0,0,size.z/2+.59],[0,0,-1]);mark(root,'work',dock?plus(dock,base.position.toArray()):[0,size.y,0],Y)}
   else mark(root,kind==='tool'?'grip':'lift',dock?plus(dock,base.position.toArray()):[0,size.y/2,0],Y)
  }
  root.updateMatrixWorld(true)
  root.traverse(o=>{if(o.userData.normal)root.userData.anchors[o.name]=o.getWorldPosition(new T.Vector3()).toArray()})
 })
 return setState(obj,{open:0,lit:false,...options})
}
export function place(g,o,x=0,y=0,z=0,yaw=0){
 o.position.set(x,y,z);o.rotation.y=yaw;g.add(o);return o
}
export function rail(b,m,a,c,r,n=8,k=1){
 const d=minus(c,a),axis=new T.Vector3(...unit(d))
 const mat=new T.Matrix4().makeRotationFromQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),axis))
 b.frame(mix(a,c,.5),mat,()=>b.cyl(m,[0,0,0],r,Math.hypot(...d),n,k))
}
export function bulb(b,m,p,[x,y,z],shade=1,n=10){
 b.frame(p,new T.Matrix4().makeScale(x,y,z),()=>b.lathe(m,[0,0,0],[[-1,.21,.78],[-.7,.77,.9],[0,1],[.71,.75,1.08],[1,.22,1.12]],n,shade))
}
export function band(b,m,x,y,z,inner,outer,depth,n=32,k=1,start=0,end=TAU,bevel=.003){
 const point=(r,a)=>[x+r*cos(a),y+r*sin(a)]
 for(let j=0;j<n;j++){
  const a=start+(end-start)*j/n,c=start+(end-start)*(j+1)/n
  b.shape(m,[point(inner,a),point(outer,a),point(outer,c),point(inner,c)],2,z-depth/2,z+depth/2,bevel,k*(1+.06*sin(j*2.7)))
 }
}
export function studs(b,x,y,z,r,n,size=.024,tex='bronze',phase=0){
 around(n,a=>b.stud(polar(x,y,z,r,a),size,2,tex,1.35,Math.sign(z)||1),phase)
}
export function upright(b,m,x,y,z,w,h,d,k=1){
 b.box(m,[x,y+h/2,z],[w,h,d],Math.min(.012,w/9),k)
}
export function octet(b,p,r,dir=2,m='bronze'){
 b.cyl(m,p,r,r*.54,8,1.22,dir,.002)
 b.stud(plus(p,mul([X,Y,Z][dir],r*.31)),r*.51,dir,'iron',1.08)
}
export function mark(root,name,at,normal=Y){
 return mount(root,name,at,normal)
}
export function link(root,name,base,hinge,end){
 const k=layer(root,name,base,b=>{
  b.cyl('iron',[0,.5,0],.018,1,8);b.cyl('bronze',[0,.28,0],.027,.54,8,1.22)
 })
 k.userData.link={hinge,end}
 return k
}
export function phase(root,info){Object.assign(root.userData,info)}

