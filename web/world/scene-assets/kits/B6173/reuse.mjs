// 固定同姿态陈设的选用优化。以传入根为局部零点，按材质合并再实例化。
// 独立层、可转轮与单件淡出需要分开保留，透明层仍按单件排序。
import * as T from '/three.module.js';
import {group} from './geom.mjs';
function bake(nodes,inv){
  const count=nodes.reduce((n,o)=>n+o.geometry.attributes.position.count,0);
  const out=new T.BufferGeometry(),indices=[];
  const arrays={};
  for(const [key,d] of Object.entries({position:3,uv:2,normal:3,color:3})){
    const v=new T.BufferAttribute(new Float32Array(count*d),d);out.setAttribute(key,v);arrays[key]=v.array;
  }
  let off=0;
  for(const item of nodes){
    const g=item.geometry.clone().applyMatrix4(inv.clone().multiply(item.matrixWorld));
    for(const key of Object.keys(arrays))arrays[key].set(g.attributes[key].array,off*g.attributes[key].itemSize);
    for(const i of g.index.array)indices.push(i+off);
    off+=g.attributes.position.count;
    g.dispose();
  }
  out.setIndex(indices);out.computeBoundingBox();out.computeBoundingSphere();
  return out;
}
export function fixedCopies(model,poses){
  if(!Array.isArray(poses)||!poses.length||!poses.every(p=>p.isMatrix4))throw TypeError('需要各实例的局部 Matrix4');
  const root=group(model.name+'.fixed',{}, {instances:poses.length});
  model.updateWorldMatrix(true,true);
  const inv=model.matrixWorld.clone().invert(),byMaterial=new Map();
  model.traverseVisible(m=>{
    if(!m.isMesh)return;
    if(m.isInstancedMesh||Array.isArray(m.material))throw Error('只适用于本批未合批实物');
    const k=m.material;
    if(!byMaterial.has(k))byMaterial.set(k,[]);
    byMaterial.get(k).push(m);
  });
  for(const [material,nodes] of byMaterial){
    if(material.transparent){
      for(const o of nodes){
        const geom=bake([o],inv);
        for(const m of poses){
          const mesh=new T.Mesh(geom,material);
          mesh.applyMatrix4(m);mesh.renderOrder=o.renderOrder;mesh.name=o.name;
          mesh.castShadow=o.castShadow;mesh.receiveShadow=o.receiveShadow;root.add(mesh);
        }
      }
    }else{
      const g=bake(nodes,inv),mesh=new T.InstancedMesh(g,material,poses.length);
      poses.forEach((m,i)=>mesh.setMatrixAt(i,m));
      mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();mesh.computeBoundingBox();
      mesh.name='solid';mesh.castShadow=mesh.receiveShadow=true;root.add(mesh);
    }
  }
  return root;
}
