// 四组痕迹。独立附面，移走时不改宿主材质、UV 或几何。
import * as T from '/three.module.js';
import {Build,group,clamp} from './geom.mjs';
export const stamps={
  TRC_01_1:['rub',.572,.185],TRC_01_2:['chip',.465,.129],
  TRC_03_1:['coal',.376,.289],TRC_03_2:['dust',.386,.262],
  TRC_05_1:['barrel',.827,.827],TRC_05_2:['foot',.255,.255],
  TRC_05_3:['shine',.908,.179],TRC_05_4:['mat',1.128,.756],
  TRC_08_1:['soot',.594,.594],TRC_08_2:['tide',.731,.802],
  TRC_08_3:['salt',1.204,.532],TRC_08_4:['rain',.819,1.171]
};
export const stampKeys=Object.keys(stamps);
function intervals(gaps=[],span){
  const parts=[];
  let a=-span/2;
  for(const [center,width] of gaps.slice().sort((a,b)=>a[0]-b[0])){
    if(!Number.isFinite(center)||!Number.isFinite(width)||width<0)throw RangeError('灰缝需要中心位置与宽度');
    const start=clamp(center-width/2,-span/2,span/2),end=clamp(center+width/2,-span/2,span/2);
    if(start-a>1e-6)parts.push([a,start]);
    a=Math.max(a,end);
  }
  if(span/2-a>1e-6)parts.push([a,span/2]);
  return parts;
}
export function orient(root,point,normal,roll=0,lift=.0012){
  const z=new T.Vector3(...normal);
  if(z.lengthSq()<1e-9||![...point,...normal,roll,lift].every(Number.isFinite))throw TypeError('附面向量');
  z.normalize();
  const up=Math.abs(z.y)>.999?new T.Vector3(0,0,z.y>0?-1:1):new T.Vector3(0,1,0);
  const x=up.cross(z).normalize(),y=z.clone().cross(x);
  root.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,z));
  root.rotateZ(roll);
  root.position.set(...point).addScaledVector(z,lift);
  return root;
}
export function affix(parent,root,point,normal,roll=0,lift=.0012){
  parent.add(root);return orient(root,point,normal,roll,lift);
}
export function trace(id,options={}){
  if(!Object.hasOwn(stamps,id))throw RangeError('未知痕迹 '+id);
  const [key,w,h]=stamps[id],floor=id.startsWith('TRC_05');
  const normal=options.normal??(floor?[0,1,0]:[0,0,1]);
  const root=group(id,{origin:[0,0,0],normal:[0,0,1],mountNormal:[...normal],size:[w,h]},{key});
  const b=new Build();
  // U 从中心向右，V 从中心向下。断开无承托的部分，不拉伸其余纹素。
  const xx=intervals(options.gapsU,w),yy=intervals(options.gapsV,h);
  if(!xx.length||!yy.length)throw RangeError('整张都落在缝内');
  for(const [x0,x1] of xx)for(const [a,d] of yy){
    b.grid(key,1,1,(u,v)=>[x0+u*(x1-x0),-a-v*(d-a),0],1,
      {st:(u,v)=>[.5+(x0+u*(x1-x0))/w,.5+(a+v*(d-a))/h]});
  }
  b.mesh(root,key,'trace');
  orient(root,options.point??[0,0,0],normal,options.roll??0,options.lift??.0012);
  root.setRevealed=on=>{root.visible=!!on;return root};
  if(floor){
    root.setMoved=on=>root.setRevealed(on);
    root.setMoved(options.moved??true);
  }else root.setRevealed(options.revealed??true);
  return root;
}
export const TRC_01_1=o=>trace('TRC_01_1',o);
export const TRC_01_2=o=>trace('TRC_01_2',o);
export const TRC_03_1=o=>trace('TRC_03_1',o);
export const TRC_03_2=o=>trace('TRC_03_2',o);
export const TRC_05_1=o=>trace('TRC_05_1',o);
export const TRC_05_2=o=>trace('TRC_05_2',o);
export const TRC_05_3=o=>trace('TRC_05_3',o);
export const TRC_05_4=o=>trace('TRC_05_4',o);
export const TRC_08_1=o=>trace('TRC_08_1',o);
export const TRC_08_2=o=>trace('TRC_08_2',o);
export const TRC_08_3=o=>trace('TRC_08_3',o);
export const TRC_08_4=o=>trace('TRC_08_4',o);
export function sign(key,options={}){
  if(!['rub','charcoal'].includes(key))throw RangeError('本批只覆盖 rub 和 charcoal');
  const rub=key==='rub';
  const root=group(key,{origin:[0,0,0],normal:[0,0,1]},{sign:key});
  root.add(trace(rub?'TRC_01_1':'TRC_03_1',{point:rub?[-.027,.034,0]:[-.04,.023,0],lift:0}),
    trace(rub?'TRC_01_2':'TRC_03_2',{point:rub?[.017,-.046,0]:[.052,-.044,0],lift:.0008}));
  root.visible=options.revealed??true;
  return orient(root,options.point??[0,0,0],options.normal??[0,0,1],options.roll??0,options.lift??.0012);
}
