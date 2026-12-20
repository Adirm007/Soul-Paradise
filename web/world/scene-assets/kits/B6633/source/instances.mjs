// 对相同种子、姿态和可见层的静态摆放做实例化。活动设备和玻璃保持独立。
import {T} from './kit.mjs';
import {create,describe} from './catalog.mjs';
export function repeat(node,transforms,options={}){
  const one=create(node,options);
  if(describe(one).channels.length)throw Error('活动件请独立使用 '+node);
  if(!Array.isArray(transforms)||transforms.length<1||!transforms.every(m=>m.isMatrix4))throw TypeError('需要 Matrix4[]');
  one.updateMatrixWorld(true);
  const root=new T.Group();root.name='copies/'+node;
  const matrix=new T.Matrix4();
  one.traverseVisible(o=>{
    if(!o.isMesh)return;
    if(o.material.transparent)throw Error('透明层请逐件排序 '+node);
    const group=new T.InstancedMesh(o.geometry,o.material,transforms.length);
    group.name=o.name;group.castShadow=o.castShadow;group.receiveShadow=o.receiveShadow;
    transforms.forEach((m,i)=>group.setMatrixAt(i,matrix.multiplyMatrices(m,o.matrixWorld)));
    group.computeBoundingBox();group.computeBoundingSphere();root.add(group);
  });
  return root;
}
