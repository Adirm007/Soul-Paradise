// FOR-01 v1 · B31 独立淡出与静态合批。
import * as T from '/three.module.js';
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
      m.material.opacity=fadeState.get(m).mat.opacity*opacity;
      // alphaTest 比例同步，避免低透明度时整冠消失。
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
