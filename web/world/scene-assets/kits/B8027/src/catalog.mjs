// B8027 运行入口。三维资源按部件与变体缓存。方位、运动、透明度与可见层在实例上独立。
import * as T from '/three.module.js';
import * as ground from './geo/catalog.mjs';
import {disposePaints as disposeWater} from './water/paints.mjs';
import {disposePaints as disposeShop} from './jobs/materials.mjs';
import {buildWater,cascade as makeCascade} from './water/water.mjs';
import {buildHerb} from './water/distribute.mjs';
import {road} from './places/road.mjs';
import {iceBridge} from './places/bridge.mjs';
import {bridge as makeBridge,roadRun as makeRoad} from './places/crossing.mjs';
import {abyss} from './places/hollows.mjs';
import {horizon} from './places/horizon.mjs';
import {effect} from './water/effects.mjs';
import {makeJob,shopLayout as makeShop} from './jobs/assembly.mjs';
const index=new Map(),cache=new Map();
const raw=o=>({...o,factory:build});
export const cascade=(id,opt={})=>makeCascade(id,raw(opt));
export const bridge=opt=>makeBridge(raw(opt));
export const roadRun=opt=>makeRoad(raw(opt));
export const shopLayout=(trade,opt={})=>makeShop(trade,raw(opt));
export function register(key,label){
 const m=/^([A-Z]+)_(\d\d)([ABCD]?)_(\d)$/.exec(key);
 if(!m||index.has(key))throw Error('编号未识别或重复 '+key);
 const [,group,number,letter,part]=m,id=Number(number),n=Number(part);
 if(group==='GEO')ground.register(key);
 index.set(key,{key,label,group,id,letter,n});
 return opt=>build(key,opt);
}
export const nodes=()=>Object.freeze([...index.keys()]);
function create({group:g,key,id,letter:l,n},opts){
 switch(g){
   case 'WTR':return buildWater(id,l,n,opts);
   case 'HER':return buildHerb(id,l,n,opts);
   case 'RTE':return road(key,l,n,opts);
   case 'BRG':return iceBridge(key,l,n,opts);
   case 'ABY':return abyss(key,id,n,opts);
   case 'KIL':case 'FOD':return makeJob(key,id,n,opts);
   case 'DOC':case 'FAR':return horizon(key,g,id,n,opts);
   case 'FX':return effect(key,id,n,opts);
   default:throw Error('未登记的系列 '+g);
 }
}
function parameters(info,opt){
 const {variant=0,far=false}=opt;
 if(!Number.isInteger(variant)||variant<0||variant>3)throw Error('variant 取 0–3');
 const o={variant,far:!!far};
 if(info.group==='WTR'){
   const {side='west',cuts=''}=opt;
   if(!['west','east'].includes(side)||typeof cuts!=='string'||/[^NESW]/.test(cuts))throw Error('岸段参数应为 west / east 及 NESW 裸边');
   o.cuts=[...'NESW'].filter(x=>cuts.includes(x)).join('');
   if(info.letter==='C'&&info.n===5)o.side=side;
 }
 if(info.group==='HER'){
   const {bend=0,grade=[0,0],exposed=false}=opt;
   if(!Number.isFinite(bend)||Math.abs(bend)>Math.PI/2+1e-7||!Array.isArray(grade)||grade.length!==2||grade.some(q=>!Number.isFinite(q)||Math.abs(q)>.55))throw Error('草带转角至 90°，坡度每轴不超过 .55');
   Object.assign(o,{bend,grade,exposed:!!exposed});
 }
 return o;
}
export function build(key,opt={}){
 const info=index.get(key);
 if(!info)throw Error('B8027 无此部件 '+key);
 const {turn=0,hide=[],pose=0,time=0,animate=true,alpha=1}=opt;
 if(!Number.isSafeInteger(turn)||!Array.isArray(hide))throw Error('turn 为四分之一圈数，hide 为层名数组');
 let root;
 if(info.group==='GEO')root=ground.build(key,opt);
 else{
   const opts=parameters(info,opt),id=key+JSON.stringify(opts);
   if(!cache.has(id)){
     const o=create(info,opts);o.name=key;
     if(!o.getObjectByName('support')&&!o.getObjectByName('@foot')){
       const at=new T.Object3D();at.name='support';at.userData.normal=[0,1,0];o.add(at);
     }
     cache.set(id,o);
   }
   root=cache.get(id).clone(true);
 }
 const meta=root.userData;
 Object.assign(meta,{key,node:key,label:info.label,batch:'B8027',version:1,turn:((turn%4)+4)%4,variant:opt.variant??0,
   interactive:false,light:false,far:!!opt.far});
 root.rotation.y=-meta.turn*Math.PI/2;
 meta.layers=root.children.filter(q=>q.isGroup).map(q=>q.name);
 meta.channels=[];
 root.traverse(o=>{if(o.userData.motion||o.userData.pulse)meta.channels.push(o.name);});
 if(meta.channels.length)setMotion(root,pose,time,animate);
 for(const layer of hide)setLayer(root,layer,false);
 if(alpha!==1)fade(root,alpha);
 return root;
}
export function setLayer(root,name,visible=true){
 let found=0;
 root.traverse(o=>{if(o.name===name){o.visible=!!visible;found++;}});
 return found;
}
// pose 为 0..1，或 {cover:.6, wheel:.3}。均为从原点重算的绝对姿态。
export function setMotion(root,pose=0,seconds=0,animate=true){
 if(!Number.isFinite(seconds))throw Error('秒数需为有限数');
 root.traverse(o=>{
   const m=o.userData.motion;
   if(m){
     const t=typeof pose==='number'?pose:pose?.[o.name]??0;
     if(!Number.isFinite(t)||t<0||t>1)throw Error('活动行程须在 0–1 内');
     o.position.fromArray(m.origin).addScaledVector(new T.Vector3(...m.delta),t);
     o.quaternion.setFromAxisAngle(new T.Vector3(...m.axis),m.angle*t);
   }
   const tag=o.userData.pulse;
   if(tag){
     const base=o.userData.basePosition??=o.position.toArray();
     o.position.fromArray(base);o.scale.setScalar(1);
     const cycle=(animate?seconds:0)*Math.PI*2;
     if(tag==='spring'){
       const t=(((animate?seconds:0)/5.8+o.userData.phase)%1+1)%1;
       o.scale.setScalar(.14+.86*t);
     }else if(tag==='steam'){
       o.scale.setScalar(1+.076*Math.sin(cycle/3));o.position.x+=.026*Math.sin(cycle/4);
     }else if(tag==='drip')o.position.y-=.041*(1-Math.cos(cycle));
     else if(tag==='ring')o.scale.setScalar(.82+.18*Math.cos(cycle/4));
     else if(tag==='drift')o.position.z+=.026*Math.sin(cycle/4);
   }
 });
 return root;
}
const originals=new WeakMap(),copies=new Set();
export function fade(root,alpha=1){
 if(!Number.isFinite(alpha)||alpha<0||alpha>1)throw Error('透明度取 0–1');
 root.traverse(o=>{
   if(!o.isMesh||o.isInstancedMesh)return;
   if(alpha<1&&!originals.has(o)){
     originals.set(o,{material:o.material,cast:o.castShadow});
     o.material=o.material.clone();copies.add(o.material);
   }
   const src=originals.get(o);
   if(!src)return;
   if(alpha<1){
     o.material.transparent=true;o.material.depthWrite=false;o.material.opacity=src.material.opacity*alpha;o.castShadow=false;
   }else{
     copies.delete(o.material);o.material.dispose();o.material=src.material;o.castShadow=src.cast;originals.delete(o);
   }
 });
 return root;
}
export function releaseInstance(root){fade(root,1);root.removeFromParent();}
export function freezeStatic(root){
 root.updateWorldMatrix(true,true);
 const inverse=root.matrixWorld.clone().invert(),packs=new Map(),result=new T.Group();
 result.name='static';
 root.traverseVisible(o=>{
   if(!o.isMesh||o.isInstancedMesh)return;
   const key=[o.geometry.uuid,o.material.uuid,o.castShadow,o.receiveShadow,o.renderOrder].join('/');
   const m=new T.Matrix4().multiplyMatrices(inverse,o.matrixWorld);
   if(o.material.transparent){
     const mesh=o.clone(false);mesh.matrix.copy(m);mesh.matrixAutoUpdate=false;result.add(mesh);return;
   }
   if(!packs.has(key))packs.set(key,{o,ms:[]});
   packs.get(key).ms.push(m);
 });
 for(const {o,ms} of packs.values()){
   const mesh=new T.InstancedMesh(o.geometry,o.material,ms.length);
   ms.forEach((m,i)=>mesh.setMatrixAt(i,m));mesh.instanceMatrix.needsUpdate=true;
   mesh.name=o.name;mesh.castShadow=o.castShadow;mesh.receiveShadow=o.receiveShadow;mesh.renderOrder=o.renderOrder;
   mesh.computeBoundingSphere();result.add(mesh);
 }
 return result;
}
export function releaseFrozen(root){root.traverse(o=>{if(o.isInstancedMesh)o.dispose();});root.removeFromParent();}
export function releaseResources(){
 for(const m of copies)m.dispose();copies.clear();
 for(const v of cache.values())v.traverse(o=>{if(o.isMesh)o.geometry.dispose();});
 cache.clear();disposeWater();disposeShop();ground.releaseResources();
}
