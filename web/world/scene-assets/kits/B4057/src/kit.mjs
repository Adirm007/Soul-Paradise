import * as T from '/three.module.js';
import {prepare as atlas} from '../../B337/src/craft.mjs';
import {fade,freezeStatic,releaseFrozen} from '../../B31/assets.mjs';
import {anchor,group} from '../../B31/src/builder.mjs';
import {grow} from './trees.mjs';
import {clearIce} from './leaves.mjs';
import {Bench,drive,heat,clearHeat} from './shop.mjs';
import {FOD,timber} from './harvest.mjs';
import {resin,kiln} from './forest-trades.mjs';
import {saw,carpentry} from './mill.mjs';
import {cooper} from './cooper.mjs';
import {paper,willow} from './fibre.mjs';
import {forge} from './foundry.mjs';
export {drive,heat,freezeStatic,releaseFrozen,fade};
const plan=new Map(),masters=new Map();
let painted;
export async function prepare(loader){
 if(!painted){
   const base=await atlas(loader);
   if(!painted){
     painted=base.clone();painted.name='B4057.craft';painted.side=T.DoubleSide;painted.shadowSide=T.DoubleSide;
     painted.forceSinglePass=true;
   }
 }
 return painted;
}
export function register(name){
 plan.set(name,plan.size);return options=>build(name,options);
}
const recipes=[...FOD,...timber,...resin,...kiln,...saw,...carpentry,...cooper,...paper,...willow,...forge];
export const bounds=o=>new T.Box3().setFromObject(o,true);
function master(name,far){
 const root=group(name),body=group('body',root);
 root.userData.node=name;
 const tre=name.startsWith('TRE');
 if(tre){
   const kind=name[6];
   grow(body,Number(name.slice(4,6)),kind,+name.at(-1),far);
   Object.assign(root.userData,body.userData);
   // 树木以根颈为零点，根尖进入土体。独立林下散件按最低支点落地。
   if(kind==='C')ground(body,true);
   if(kind==='A')anchor(root,'soil',[0,0,0],[0,-1,0]);
 }else{
   if(!painted)throw Error('先 await prepare(loader) 载入 OBJ-08 v1 图集');
   const n=plan.get(name)-204,b=new Bench(body,4057+n);
   recipes[n](b);b.done();
   root.userData.family=Math.floor(n/12);
   root.userData.role=['station','tool','stock'][Math.floor(n/4)%3];
   root.userData.use=body.userData.use??'独立摆放，按底面承托。';
   body.traverse(m=>{if(m.isMesh&&m.material.name.startsWith('B337'))m.material=painted});
   drive(body,0);ground(body,true);
   anchor(root,'base',[0,0,0],[0,-1,0]);
   const size=bounds(root);
   if(root.userData.role==='station'){
     anchor(root,'front',[0,0,size.max.z],[0,0,1]);
     anchor(root,'stand',[0,0,size.max.z+.57],[0,0,-1]);
   }
 }
 root.updateMatrixWorld(true);
 return root;
}
function ground(o,center){
 const b=bounds(o),q=b.getCenter(new T.Vector3());
 o.position.set(center?-q.x:0,-b.min.y,center?-q.z:0);
}
export function build(name,{far=false,u=0,hot=false}={}){
 if(!plan.has(name))throw Error('无该部件 '+name);
 const key=name+(far&&name.startsWith('TRE')?'/far':'');
 if(!masters.has(key))masters.set(key,master(name,far));
 const g=masters.get(key).clone(true);
 if(hot)heat(g,true);return drive(g,u);
}
export function graft(tree,branch,yaw=0){
 if(tree.userData.kind!=='A'||branch.userData.kind!=='B'||branch.userData.id!==tree.userData.id||!Number.isFinite(yaw))throw Error('接枝需同树种 A + B');
 const port=tree.getObjectByName('graft.'+branch.userData.k),joint=branch.getObjectByName('joint');
 if(!port||port.userData.bore!==joint.userData.bore||port.children.length)throw Error('枝口已占用或孔径不合');
 port.add(branch);branch.position.set(0,0,0);branch.rotation.set(0,yaw,0);tree.updateMatrixWorld(true);return branch;
}
export function release(){
 for(const g of masters.values())g.traverse(m=>m.geometry?.dispose());
 masters.clear();painted?.dispose();painted=null;clearHeat();clearIce();
 // 材质、图集和画笔缓存归 B31 / B337 持有。此处不干预先前或同时使用它们的实例。
}
