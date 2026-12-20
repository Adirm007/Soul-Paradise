// B31 · 低语森林与泥炭沼地。仅依赖 three，同步构造，无网络和 DOM 依赖。
import * as T from '/three.module.js';
import {stump} from './src/oak.mjs';
import {forestFloor,forestRoad} from './src/tiles.mjs';
import {pine} from './src/pine.mjs';
import {basket} from './src/basket.mjs';
import {foundation,cut,way} from './src/bank.mjs';
import {relief} from './src/relief.mjs';
import {directions} from './src/soil.mjs';
import {disposePaints} from './src/pigments.mjs';
export {pigments,material,texture,usedPaints,rawPaint} from './src/pigments.mjs';
export {soilPaint} from './src/soil.mjs';

const constructors=new Map(),templates=new Map();
const plant=(name,create)=>{constructors.set(name,create);return options=>build(name,options);};
const flora=(key,n,f)=>plant(key+'_'+n,o=>f(n,o));
const land=(zone,kind,n)=>plant('GEO_'+zone+kind+'_'+n,o=>({A:foundation,B:cut,C:way}[kind])(n,zone==='13',o));
export const FOR_01_1=plant('FOR_01_1',stump);
export const FOR_02_1=flora('FOR_02',1,forestFloor);
export const FOR_02_2=flora('FOR_02',2,forestFloor);
export const FOR_02_3=flora('FOR_02',3,forestFloor);
export const FOR_02_4=flora('FOR_02',4,forestFloor);
export const FOR_03_1=flora('FOR_03',1,pine);
export const FOR_03_2=flora('FOR_03',2,pine);
export const FOR_03_3=flora('FOR_03',3,pine);
export const FOR_03_4=flora('FOR_03',4,pine);
export const FOR_04_1=flora('FOR_04',1,forestRoad);
export const FOR_04_2=flora('FOR_04',2,forestRoad);
export const FOR_04_3=flora('FOR_04',3,forestRoad);
export const FOR_04_4=flora('FOR_04',4,forestRoad);
export const OBJ_09_1=plant('OBJ_09_1',basket);
export const GEO_03A_1=land('03','A',1);
export const GEO_03A_2=land('03','A',2);
export const GEO_03A_3=land('03','A',3);
export const GEO_03A_4=land('03','A',4);
export const GEO_03B_1=land('03','B',1);
export const GEO_03B_2=land('03','B',2);
export const GEO_03B_3=land('03','B',3);
export const GEO_03B_4=land('03','B',4);
export const GEO_03B_5=land('03','B',5);
export const GEO_03C_1=land('03','C',1);
export const GEO_03C_2=land('03','C',2);
export const GEO_03C_3=land('03','C',3);
export const GEO_03C_4=land('03','C',4);
export const GEO_03C_5=land('03','C',5);
export const GEO_03D_1=flora('GEO_03D',1,relief);
export const GEO_03D_2=flora('GEO_03D',2,relief);
export const GEO_03D_3=flora('GEO_03D',3,relief);
export const GEO_03D_4=flora('GEO_03D',4,relief);
export const GEO_13A_1=land('13','A',1);
export const GEO_13A_2=land('13','A',2);
export const GEO_13A_3=land('13','A',3);
export const GEO_13A_4=land('13','A',4);
export const GEO_13B_1=land('13','B',1);
export const GEO_13B_2=land('13','B',2);
export const GEO_13B_3=land('13','B',3);
export const GEO_13B_4=land('13','B',4);
export const GEO_13B_5=land('13','B',5);
export const GEO_13C_1=land('13','C',1);
export const GEO_13C_2=land('13','C',2);
export const GEO_13C_3=land('13','C',3);
export const GEO_13C_4=land('13','C',4);
export const GEO_13C_5=land('13','C',5);
export const parts=Object.freeze([...constructors.keys()]);

function mask(string,minimum) {
  if(typeof string!=='string'||/[^NESW]/.test(string))throw Error('方位只接受 NESW 的组合');
  const clean=directions.filter(d=>string.includes(d)).join('');
  if(clean.length<minimum)throw Error('连接方向不足');
  return clean;
}
export function build(name,{variant=0,scatter=true,contents=true,arms='NES',faces,fadeRuts='',far=false}={}) {
  if(!constructors.has(name))throw Error('未知部件 '+name);
  if(!Number.isInteger(variant)||variant<0||variant>3)throw Error('variant 只接受 0、1、2、3');
  if(!['','N','S','NS'].includes(fadeRuts))throw Error('车辙淡出端只能为 N、S、NS 或空串');
  const o={
    far:name==='OBJ_09_1'&&Boolean(far),
    fadeRuts:name==='FOR_04_3'?fadeRuts:'',
    variant:name==='FOR_01_1'||name==='OBJ_09_1'?0:variant,
    arms:/C_5$/.test(name)?mask(arms,2):undefined,
    faces:/A_[123]$/.test(name)?mask(faces??'NESW',0):/C_[1-5]$/.test(name)?mask(faces??'S',0):undefined
  };
  const key=name+JSON.stringify(o);
  if(!templates.has(key))templates.set(key,constructors.get(name)(o));
  const root=templates.get(key).clone(true);
  root.userData.node=name;
  if(!scatter)setLayer(root,'scatter',false);
  if(!contents)setLayer(root,'contents',false);
  return root;
}
export function setLayer(root,layer,visible){
  if(!['scatter','contents','crown'].includes(layer))throw Error('未知的可拆层 '+layer);
  const part=root.getObjectByName(layer);
  if(part)part.visible=Boolean(visible);
  return Boolean(part);
}

// 只对这一份实例克隆材质。复原时连同投影一起恢复，原始材质从未改写。
const fadeState=new WeakMap();
export function fade(root,opacity=1){
  if(!(opacity>=0&&opacity<=1))throw Error('不透明度必须介于 0 和 1');
  root.traverse(m=>{
    if(!m.isMesh)return;
    const state=fadeState.get(m);
    if(opacity===1){
      if(state){
        m.material.dispose();m.material=state.mat;m.castShadow=state.cast;fadeState.delete(m);
      }
    }else{
      if(!state){
        fadeState.set(m,{mat:m.material,cast:m.castShadow});
        m.material=m.material.clone();
        m.material.transparent=true;m.material.depthWrite=false;m.material.forceSinglePass=true;
        m.castShadow=false;
      }
      m.material.opacity=opacity;
      // 松针仍有二值剪影。alphaTest 比例同步，避免低透明度时整冠消失。
      m.material.alphaTest=fadeState.get(m).mat.alphaTest*opacity;
    }
  });
  return root;
}

// 将静态组合冻结为一份新的局部坐标副本。需继续换层、拾取或遮挡淡出的物件留在原树。
// 输入为由本批普通部件组成的组。输出不接管原组的父级位姿。
export function freezeStatic(source,{byMaterial=false}={}){
  const out=new T.Group(),buckets=new Map();
  source.updateWorldMatrix(true,true);
  const inv=new T.Matrix4().copy(source.matrixWorld).invert();
  source.traverseVisible(o=>{
    if(!o.isMesh)return;
    if(o.isInstancedMesh||o.isBatchedMesh||o.material.transparent||o.matrixWorld.determinant()<=0)
      throw Error('只对未淡出、未实例化、朝向正常的实物合批');
    const key=[byMaterial?'*':o.geometry.uuid,o.material.uuid,o.castShadow,o.receiveShadow].join('/');
    if(!buckets.has(key))buckets.set(key,{o,instances:[],geometries:new Set()});
    const bucket=buckets.get(key);
    bucket.geometries.add(o.geometry);
    bucket.instances.push({geometry:o.geometry,matrix:new T.Matrix4().multiplyMatrices(inv,o.matrixWorld)});
  });
  for(const {o,instances,geometries} of buckets.values()){
    let mesh;
    if(geometries.size===1){
      mesh=new T.InstancedMesh(o.geometry,o.material,instances.length);
      instances.forEach(({matrix},i)=>mesh.setMatrixAt(i,matrix));
      mesh.instanceMatrix.needsUpdate=true;
    }else{
      let points=0,indices=0;
      for(const g of geometries){points+=g.attributes.position.count;indices+=g.index.count;}
      mesh=new T.BatchedMesh(instances.length,points,indices,o.material);
      const ids=new Map();
      for(const g of geometries)ids.set(g,mesh.addGeometry(g));
      for(const {matrix,geometry} of instances)
        mesh.setMatrixAt(mesh.addInstance(ids.get(geometry)),matrix);
    }
    mesh.name=o.name;mesh.castShadow=o.castShadow;mesh.receiveShadow=o.receiveShadow;
    mesh.computeBoundingBox();mesh.computeBoundingSphere();out.add(mesh);
  }
  return out;
}
export function releaseFrozen(root){
  root.traverse(o=>{if(o.isInstancedMesh||o.isBatchedMesh)o.dispose();});
}
export function releaseResources(){
  // 所有实例已撤下、淡出已复原、合批副本已释放后再调用。
  templates.forEach(o=>o.traverse(m=>{if(m.isMesh)m.geometry.dispose();}));
  templates.clear();disposePaints();
}
