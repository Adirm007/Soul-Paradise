import {prepare,T,move,layer,socket,place,O,vec,release,bbox,round,clean} from './kit.mjs';
import {makeBorder} from './ends.mjs';
import {makeRoad} from './roads.mjs';
import {firing} from './ceramics.mjs';
import {stonework} from './stonework.mjs';
import {roofware} from './roofware.mjs';
import {bread} from './bread.mjs';
import {mill} from './mill.mjs';
import {herbs} from './herbs.mjs';
import {brew} from './brew.mjs';
import {dairy} from './dairy.mjs';
import {brine} from './brine.mjs';
import {preserves} from './preserves.mjs';
import {nursery} from './nursery.mjs';
import {grain} from './grain.mjs';
import {apiary} from './apiary.mjs';
import {court} from './court.mjs';

function draw(s,node,rng){
  if(node.startsWith('BDR'))return makeBorder(s,node,rng);
  if(node.startsWith('RTE'))return makeRoad(s,node,rng);
  const c=Number(node.slice(4,6)),i=Number(node.at(-1));
  const fn=node.startsWith('CRY')?court:node.startsWith('KIL')?c<7?firing:c<28?stonework:roofware:
    c<4?mill:c<7?bread:c===12?herbs:c<16?brew:c<19?dairy:c<22?brine:c<25?preserves:c<28?nursery:c<34?grain:apiary;
  return fn(s,c,i,rng);
}
const registry=new Map();
export function part(node,title){
  const factory=(options={})=>{
    const root=prepare(node,draw,options);
    root.userData.title=title;
    return root;
  };
  Object.defineProperty(factory,'name',{value:node});
  registry.set(node,factory);
  return factory;
}
export function create(node,options={}){
  const factory=registry.get(node);
  if(!factory)throw RangeError('本批无 '+node);
  return factory(options);
}
// 以安装面的局部坐标对接。活动层的挂点随活动层一起移动。
export function dock(root,key,child,childKey,adjust=O){
  const p=childKey?vec(socket(child,childKey).p).multiply(child.scale).applyQuaternion(child.quaternion):vec(O);
  return place(root,key,child,vec(adjust).sub(p).toArray());
}
// 共用几何与材质，关闭时恢复每个子层自身的显示状态。
export function cutaway(root,hidden){root.visible=!hidden;return root}
export function describe(root){
  const channels=[],layers=[],pivots={};
  root.traverse(o=>{
    const m=o.userData.motion;
    if(m){channels.push(m.channel);pivots[m.channel]={...m,origin:clean(o.position.toArray())}}
    if(o.userData.switchable)layers.push(o.name);
  });
  return {channels,layers,pivots};
}
export {move,layer,socket,place,bbox,release};
export {surface,recipes,pigments,strips} from './surfaces.mjs';
export {borders} from './borders.mjs';
export {tileSpec} from './roofware.mjs';
export {plugs} from './nursery.mjs';
