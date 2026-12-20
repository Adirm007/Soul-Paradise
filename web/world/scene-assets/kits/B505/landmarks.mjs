import * as T from '/three.module.js';
import {group,clamp} from './geom.mjs';
import {MRK_01_1,MRK_01_2,MRK_01_3,MRK_01_4} from './laundry.mjs';
import {MRK_02_1,MRK_02_2,MRK_02_3,MRK_02_4} from './market.mjs';
import {MRK_03_1,MRK_03_2,MRK_03_3,MRK_03_4} from './barrow.mjs';
import {MRK_04_1,MRK_04_2,MRK_04_3,MRK_05_1,MRK_05_2,MRK_05_3} from './wayside.mjs';
import {MRK_06_1,MRK_06_2,MRK_06_3} from './ruin.mjs';
export const families={
  linen:[MRK_01_1,MRK_01_2,MRK_01_3,MRK_01_4],
  stall:[MRK_02_1,MRK_02_2,MRK_02_3,MRK_02_4],
  barrow:[MRK_03_1,MRK_03_2,MRK_03_3,MRK_03_4],
  cairn:[MRK_04_1,MRK_04_2,MRK_04_3],
  spire:[MRK_05_1,MRK_05_2,MRK_05_3],
  column:[MRK_06_1,MRK_06_2,MRK_06_3]
};
export const arts=Object.keys(families);
export function landmark(art,options={}){
  if(!Object.hasOwn(families,art))throw RangeError('无此地标 '+art);
  const root=group(art,{base:[0,0,0],front:[0,0,1]},{art,footprint:[1,1]});
  const nodes=families[art].map(make=>make());
  root.add(...nodes);
  root.part=i=>{
    if(!Number.isInteger(i)||!nodes[i-1])throw RangeError('分件自 1 计数');
    return nodes[i-1];
  };
  root.setPart=(i,on=true)=>{root.part(i).visible=!!on;return root};
  if(art==='linen'){
    root.setDrips=on=>{root.getObjectByName('drops').visible=!!on;return root};
    root.setDrips(options.drips??true);
  }
  if(art==='stall'){
    let raised=options.canopy??true;
    root.setCanopy=on=>{raised=!!on;return root.setPart(2,raised)};
    // 正交镜头下，用调用方提供的顾客世界坐标采样，仅在挡住立绘时隐去本件布篷。
    root.clearCanopy=(camera,points)=>{
      if(!raised)return root.setPart(2,false);
      root.updateWorldMatrix(true,true);
      const dir=camera.getWorldDirection(new T.Vector3()).negate();
      const blocked=points.some(p=>new T.Raycaster(p,dir,0,64).intersectObject(root.part(2),true).length>0);
      return root.setPart(2,!blocked);
    };
    root.setCanopy(options.canopy??true).setPart(4,options.stains??true);
  }
  if(art==='barrow'){
    const wheel=root.getObjectByName('wheelset');
    root.setWheel=(radians,chocked=false)=>{
      if(!Number.isFinite(radians))throw TypeError('轮角以弧度计');
      if(chocked&&Math.abs(radians)>1e-9)throw RangeError('轮楔就位前先停回零位');
      wheel.rotation.x=radians;
      return root.setPart(3,chocked);
    };
    root.setWheel(options.radians??0,options.chocked??!options.radians).setPart(2,options.loaded??true);
  }
  if(art==='column')root.setPart(2,options.core??true);
  if(options.hide)for(const id of options.hide)root.setPart(id,false);
  return root;
}
// 仅取已经由现场确定的位置。Mark.front 是格坐标，家具 pose.angle 不参与。
export function placeMark(root,mark){
  const {x,y,z,front,art}=mark;
  if(art!==root.userData.art||!front||![x,y,z,front.x,front.z].every(Number.isFinite)
    ||Math.abs(front.x-x)+Math.abs(front.z-z)!==1||!Number.isInteger(front.x-x)||!Number.isInteger(front.z-z))
    throw TypeError('需要本件的 mark 与相邻正面格');
  root.position.set(x,.36*y,z);
  root.rotation.y=Math.atan2(front.x-x,front.z-z);
  return root;
}
export const fromMark=(mark,options)=>placeMark(landmark(mark.art,options),mark);
// 淡出时分离材质，恢复时逐个释放副本。不会改变同材质的其他工件。
const originals=new WeakMap();
export function fade(root,value=1){
  if(!Number.isFinite(value))throw TypeError('透明度');
  const alpha=clamp(value);
  root.traverse(o=>{
    if(!o.isMesh)return;
    let record=originals.get(o);
    if(alpha===1){
      if(record){
        o.material.dispose();o.material=record.m;o.castShadow=record.cast;originals.delete(o);
      }
    }else{
      if(!record){
        record={m:o.material,cast:o.castShadow};originals.set(o,record);
        o.material=record.m.clone();
        o.material.transparent=true;o.material.depthWrite=false;o.material.forceSinglePass=true;
      }
      o.material.opacity=record.m.opacity*alpha;
      o.castShadow=false;
    }
  });
  return root;
}
