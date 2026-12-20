// B5753 · Three.js 同步工厂。只读素材表只用于取名，运行不访问清单、文件系统或 DOM。
import * as T from '/three.module.js';
import {group} from './src/builder.mjs';
import {disposePaints} from './src/paints.mjs';
import {buildWater,waters,drop} from './src/water.mjs';
export {rawPaint,material,texture,registered,isLinear,usedPaints} from './src/paints.mjs';
export {waters,drop};
import {buildHerb} from './src/distribute.mjs';
import {buildTree} from './src/trees.mjs';
export {socketDiameter,attachBranch,species} from './src/trees.mjs';
const factories={WTR:buildWater,HER:buildHerb,TRE:buildTree};
const table=new Map(),cache=new Map();
const def=(id,letter,nums,code)=>nums.map((n,i)=>{
  const key=code+'_'+String(id).padStart(2,'0')+letter+'_'+n;
  table.set(key,[code,id,letter,n]);return (o={})=>build(key,o);
});
export function build(key,options={}){
  if(!table.has(key))throw Error('无此部件 '+key);
  const [type,id,letter,n]=table.get(key),{variant=0,grade=[0,0],bend=0,far=false,side='west',hide=[],time=0}=options;
  if(!Number.isInteger(variant)||variant<0||variant>3)throw Error('variant 取整数 0–3');
  if(!['west','east'].includes(side))throw Error('side 取 west 或 east');
  if(grade.length!==2||!grade.every(x=>Number.isFinite(x)&&Math.abs(x)<=.36))throw Error('grade 为 X、Z 坡度，单轴最大 ±0.36');
  if(!Number.isFinite(bend)||Math.abs(bend)>Math.PI/2)throw Error('bend 最大为直角');
  const cuts=options.cuts??'';
  if(!/^[NESW]*$/.test(cuts))throw Error('cuts 只接受 NESW 方位组合');
  const pond=type==='HER'&&id===12;
  const bedDepth=pond?options.bedDepth??.31:.31;
  if(!Number.isFinite(bedDepth)||bedDepth<.18||bedDepth>1.2)throw Error('睡莲平底水深应为 0.18–1.2 格');
  const o={variant,grade,bend,far:!!far,side,cuts,bedDepth};
  const custom=grade.some(Boolean)||bend!==0||pond&&bedDepth!==.31;
  const stamp=key+'/'+variant+'/'+o.far+'/'+side+'/'+cuts;
  let root;
  if(custom||!cache.has(stamp)){
    root=factories[type](id,letter,n,o);
    root.name=key;Object.assign(root.userData,{key,variant,far:o.far,custom});
    if(!custom)cache.set(stamp,root);
  }
  if(!custom)root=cache.get(stamp).clone(true);
  for(const layer of hide)setLayer(root,layer,false);
  return setTime(root,time);
}
export function setTime(root,seconds=0){
  if(!Number.isFinite(seconds))throw Error('秒数必须有限');
  root.traverse(o=>{
    if(o.userData.pulse==='spring'){
      const t=(o.userData.phase+(seconds%5.8)/5.8)%1;
      o.scale.setScalar(.24+1.026*((t+1)%1));
    }
  });
  return root;
}
export function setLayer(root,layer,visible){
  let found=0;
  root.traverse(o=>{if(o.name===layer&&o.isGroup){o.visible=!!visible;found++;}});
  return found;
}
const faded=new WeakMap();
export function fade(root,alpha=1){
  if(!(alpha>=0&&alpha<=1))throw Error('透明度超界');
  root.traverse(o=>{
    if(!o.isMesh)return;
    if(alpha===1){
      const entry=faded.get(o);
      if(entry){
        o.material.dispose();o.material=entry.mat;o.castShadow=entry.cast;o.visible=entry.visible;faded.delete(o);
      }
      return;
    }
    if(!faded.has(o)){
      faded.set(o,{mat:o.material,cast:o.castShadow,visible:o.visible});
      o.material=o.material.clone();o.material.transparent=true;o.material.depthWrite=false;
      o.castShadow=false;
    }
    const state=faded.get(o);
    o.material.opacity=state.mat.opacity*alpha;
    o.material.alphaTest=state.mat.alphaTest*alpha;o.visible=state.visible&&alpha>0;
  });
  return root;
}
export function cascade(id,opt={}){
  const g=group('cascade');
  if(!waters[id])throw Error('无此水道');
  for(const [n,y,z,side] of [[1,0,-1],[2,0,0],[3,-drop,1],[4,waters[id].h-drop,1],[5,0,0,'west'],[5,0,0,'east']]){
    const o=build('WTR_'+String(id).padStart(2,'0')+'C_'+n,{...opt,side:side??'west',cuts:n===1&&opt.cuts?.includes('N')?'N':n===3&&opt.cuts?.includes('S')?'S':''});
    o.position.set(0,y,z);g.add(o);
  }
  return g;
}
// 静态同网格实例化，保留透明排序。使用者负责在释放合批和活动实例后再释放公用材质和缓存。
export function instanceStatic(source){
  source.updateWorldMatrix(true,true);
  const inv=source.matrixWorld.clone().invert(), buckets=new Map(),out=group('fixed');
  source.traverseVisible(m=>{
    if(!m.isMesh)return;
    if(m.isInstancedMesh||m.isBatchedMesh||faded.has(m))throw Error('请使用复原后的普通网格');
    const matrix=new T.Matrix4().multiplyMatrices(inv,m.matrixWorld);
    if(matrix.determinant()<=0)throw Error('不能实例化反射矩阵');
    if(m.material.transparent){
      const copy=m.clone(false);copy.matrix.copy(matrix);copy.matrixAutoUpdate=false;
      out.add(copy);return;
    }
    const key=m.geometry.uuid+'/'+m.material.uuid+'/'+m.castShadow+'/'+m.receiveShadow;
    if(!buckets.has(key))buckets.set(key,{m,matrices:[]});
    buckets.get(key).matrices.push(matrix);
  });
  for(const {m,matrices} of buckets.values()){
    const inst=new T.InstancedMesh(m.geometry,m.material,matrices.length);
    inst.name=m.name;inst.castShadow=m.castShadow;inst.receiveShadow=m.receiveShadow;
    matrices.forEach((t,i)=>inst.setMatrixAt(i,t));inst.instanceMatrix.needsUpdate=true;
    inst.computeBoundingBox();inst.computeBoundingSphere();out.add(inst);
  }
  return out;
}
export function releaseInstance(root){
  // 只释放这件自定义构造的缓冲。子插口上另装的缓存件仍可在别处共用。
  fade(root,1);
  function visit(m,owned){
    if(m.userData.key)owned=!!m.userData.custom;
    if(m.isInstancedMesh)m.dispose();
    else if(owned&&m.isMesh)m.geometry.dispose();
    for(const sub of m.children)visit(sub,owned);
  }
  visit(root,false);
}
export function releaseResources(){
  cache.forEach(root=>root.traverse(m=>{if(m.isMesh)m.geometry.dispose();}));cache.clear();disposePaints();
}
export const [WTR_01A_1,WTR_01A_2,WTR_01A_3,WTR_01A_4]=def(1,'A',[1,2,3,4],'WTR');
export const [WTR_01B_1,WTR_01B_2,WTR_01B_3,WTR_01B_4]=def(1,'B',[1,2,3,4],'WTR');
export const [WTR_01C_1,WTR_01C_2,WTR_01C_3,WTR_01C_4,WTR_01C_5]=def(1,'C',[1,2,3,4,5],'WTR');
export const [WTR_05A_1,WTR_05A_2,WTR_05A_3,WTR_05A_4]=def(5,'A',[1,2,3,4],'WTR');
export const [WTR_05B_1,WTR_05B_2,WTR_05B_3,WTR_05B_4]=def(5,'B',[1,2,3,4],'WTR');
export const [WTR_05C_1,WTR_05C_2,WTR_05C_3,WTR_05C_4,WTR_05C_5]=def(5,'C',[1,2,3,4,5],'WTR');
export const [WTR_06A_1,WTR_06A_2,WTR_06A_3,WTR_06A_4]=def(6,'A',[1,2,3,4],'WTR');
export const [WTR_06B_1,WTR_06B_2,WTR_06B_3,WTR_06B_4]=def(6,'B',[1,2,3,4],'WTR');
export const [WTR_06C_1,WTR_06C_2,WTR_06C_3,WTR_06C_4,WTR_06C_5]=def(6,'C',[1,2,3,4,5],'WTR');
export const [WTR_13A_1,WTR_13A_2,WTR_13A_3,WTR_13A_4]=def(13,'A',[1,2,3,4],'WTR');
export const [WTR_13B_1,WTR_13B_2,WTR_13B_3,WTR_13B_4]=def(13,'B',[1,2,3,4],'WTR');
export const [WTR_13C_1,WTR_13C_2,WTR_13C_3,WTR_13C_4,WTR_13C_5]=def(13,'C',[1,2,3,4,5],'WTR');
export const [WTR_14A_1,WTR_14A_2,WTR_14A_3,WTR_14A_4]=def(14,'A',[1,2,3,4],'WTR');
export const [WTR_14B_1,WTR_14B_2,WTR_14B_3,WTR_14B_4]=def(14,'B',[1,2,3,4],'WTR');
export const [WTR_14C_1,WTR_14C_2,WTR_14C_3,WTR_14C_4,WTR_14C_5]=def(14,'C',[1,2,3,4,5],'WTR');
export const [HER_01A_1,HER_01A_2,HER_01A_3,HER_01A_4]=def(1,'A',[1,2,3,4],'HER');
export const [HER_01B_1,HER_01B_2,HER_01B_3,HER_01B_4]=def(1,'B',[1,2,3,4],'HER');
export const [HER_02A_1,HER_02A_2,HER_02A_3,HER_02A_4]=def(2,'A',[1,2,3,4],'HER');
export const [HER_02B_1,HER_02B_2,HER_02B_3,HER_02B_4]=def(2,'B',[1,2,3,4],'HER');
export const [HER_09A_1,HER_09A_2,HER_09A_3,HER_09A_4]=def(9,'A',[1,2,3,4],'HER');
export const [HER_09B_1,HER_09B_2,HER_09B_3,HER_09B_4]=def(9,'B',[1,2,3,4],'HER');
export const [HER_10A_1,HER_10A_2,HER_10A_3,HER_10A_4]=def(10,'A',[1,2,3,4],'HER');
export const [HER_10B_1,HER_10B_2,HER_10B_3,HER_10B_4]=def(10,'B',[1,2,3,4],'HER');
export const [HER_11A_1,HER_11A_2,HER_11A_3,HER_11A_4]=def(11,'A',[1,2,3,4],'HER');
export const [HER_11B_1,HER_11B_2,HER_11B_3,HER_11B_4]=def(11,'B',[1,2,3,4],'HER');
export const [HER_12A_1,HER_12A_2,HER_12A_3,HER_12A_4]=def(12,'A',[1,2,3,4],'HER');
export const [HER_12B_1,HER_12B_2,HER_12B_3,HER_12B_4]=def(12,'B',[1,2,3,4],'HER');
export const [HER_05A_1,HER_05A_2,HER_05A_3,HER_05A_4]=def(5,'A',[1,2,3,4],'HER');
export const [HER_05B_1,HER_05B_2,HER_05B_3,HER_05B_4]=def(5,'B',[1,2,3,4],'HER');
export const [HER_06A_1,HER_06A_2,HER_06A_3,HER_06A_4]=def(6,'A',[1,2,3,4],'HER');
export const [HER_06B_1,HER_06B_2,HER_06B_3,HER_06B_4]=def(6,'B',[1,2,3,4],'HER');
export const [HER_07A_1,HER_07A_2,HER_07A_3,HER_07A_4]=def(7,'A',[1,2,3,4],'HER');
export const [HER_07B_1,HER_07B_2,HER_07B_3,HER_07B_4]=def(7,'B',[1,2,3,4],'HER');
export const [HER_08A_1,HER_08A_2,HER_08A_3,HER_08A_4]=def(8,'A',[1,2,3,4],'HER');
export const [HER_08B_1,HER_08B_2,HER_08B_3,HER_08B_4]=def(8,'B',[1,2,3,4],'HER');
export const [HER_13A_1,HER_13A_2,HER_13A_3,HER_13A_4]=def(13,'A',[1,2,3,4],'HER');
export const [HER_13B_1,HER_13B_2,HER_13B_3,HER_13B_4]=def(13,'B',[1,2,3,4],'HER');
export const [HER_17A_1,HER_17A_2,HER_17A_3,HER_17A_4]=def(17,'A',[1,2,3,4],'HER');
export const [HER_17B_1,HER_17B_2,HER_17B_3,HER_17B_4]=def(17,'B',[1,2,3,4],'HER');
export const [HER_18A_1,HER_18A_2,HER_18A_3,HER_18A_4]=def(18,'A',[1,2,3,4],'HER');
export const [HER_18B_1,HER_18B_2,HER_18B_3,HER_18B_4]=def(18,'B',[1,2,3,4],'HER');
export const [TRE_01A_1,TRE_01A_2,TRE_01A_3,TRE_01A_4]=def(1,'A',[1,2,3,4],'TRE');
export const [TRE_01B_1,TRE_01B_2,TRE_01B_3,TRE_01B_4]=def(1,'B',[1,2,3,4],'TRE');
export const [TRE_01C_1,TRE_01C_2,TRE_01C_3,TRE_01C_4]=def(1,'C',[1,2,3,4],'TRE');
export const [TRE_02A_1,TRE_02A_2,TRE_02A_3,TRE_02A_4]=def(2,'A',[1,2,3,4],'TRE');
export const [TRE_02B_1,TRE_02B_2,TRE_02B_3,TRE_02B_4]=def(2,'B',[1,2,3,4],'TRE');
export const [TRE_02C_1,TRE_02C_2,TRE_02C_3,TRE_02C_4]=def(2,'C',[1,2,3,4],'TRE');
export const [TRE_03A_1,TRE_03A_2,TRE_03A_3,TRE_03A_4]=def(3,'A',[1,2,3,4],'TRE');
export const [TRE_03B_1,TRE_03B_2,TRE_03B_3,TRE_03B_4]=def(3,'B',[1,2,3,4],'TRE');
export const [TRE_03C_1,TRE_03C_2,TRE_03C_3,TRE_03C_4]=def(3,'C',[1,2,3,4],'TRE');
export const [TRE_04A_1,TRE_04A_2,TRE_04A_3,TRE_04A_4]=def(4,'A',[1,2,3,4],'TRE');
export const [TRE_04B_1,TRE_04B_2,TRE_04B_3,TRE_04B_4]=def(4,'B',[1,2,3,4],'TRE');
export const [TRE_04C_1,TRE_04C_2,TRE_04C_3,TRE_04C_4]=def(4,'C',[1,2,3,4],'TRE');
export const [TRE_05A_1,TRE_05A_2,TRE_05A_3,TRE_05A_4]=def(5,'A',[1,2,3,4],'TRE');
export const [TRE_05B_1,TRE_05B_2,TRE_05B_3,TRE_05B_4]=def(5,'B',[1,2,3,4],'TRE');
export const [TRE_05C_1,TRE_05C_2,TRE_05C_3,TRE_05C_4]=def(5,'C',[1,2,3,4],'TRE');
export const [TRE_06A_1,TRE_06A_2,TRE_06A_3,TRE_06A_4]=def(6,'A',[1,2,3,4],'TRE');
export const [TRE_06B_1,TRE_06B_2,TRE_06B_3,TRE_06B_4]=def(6,'B',[1,2,3,4],'TRE');
export const [TRE_06C_1,TRE_06C_2,TRE_06C_3,TRE_06C_4]=def(6,'C',[1,2,3,4],'TRE');
export const [TRE_07A_1,TRE_07A_2,TRE_07A_3,TRE_07A_4]=def(7,'A',[1,2,3,4],'TRE');
export const parts=Object.freeze([...table.keys()]);
