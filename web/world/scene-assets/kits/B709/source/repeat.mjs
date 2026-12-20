// 静态陈列用。把单种窗在某一状态焊接后重复摆放。
// 同平面彩窗可以焊为一组。凸窗三面与外翻气扇仍保留不同的透明排序中心。
function join(T,items){
  const data={position:[],normal:[],uv:[],color:[]},indices=[];
  const pos=new T.Vector3(),n=new T.Vector3(),m=new T.Matrix3();
  for(const mesh of items){
    const g=mesh.geometry,a=g.attributes,base=data.position.length/3;
    m.getNormalMatrix(mesh.matrixWorld);
    for(let i=0;i<a.position.count;i++){
      pos.fromBufferAttribute(a.position,i).applyMatrix4(mesh.matrixWorld);
      n.fromBufferAttribute(a.normal,i).applyMatrix3(m).normalize();
      data.position.push(pos.x,pos.y,pos.z);data.normal.push(n.x,n.y,n.z);
      data.uv.push(a.uv.getX(i),a.uv.getY(i));data.color.push(a.color.getX(i),a.color.getY(i),a.color.getZ(i));
    }
    for(const i of g.index.array)indices.push(i+base);
  }
  const geo=new T.BufferGeometry();
  for(const [name,values] of Object.entries(data))geo.setAttribute(name,new T.Float32BufferAttribute(values,name==='uv'?2:3));
  geo.setIndex(indices);geo.computeBoundingBox();geo.computeBoundingSphere();return geo;
}
const resources=new WeakMap();
export function fixedCopies(T,unit,placements){
  if(!placements.length)throw RangeError('至少给一个安装位');
  const opaque=new Map(),glass=[],root=new T.Group(),owned=[];
  root.name=unit.name+'.static';
  unit.updateMatrixWorld(true);
  unit.traverseVisible(m=>{
    if(!m.isMesh)return;
    if(m.material.transparent){glass.push(m);return}
    if(!opaque.has(m.material))opaque.set(m.material,[]);
    opaque.get(m.material).push(m);
  });
  const matrices=placements.map(([x,y,z,angle=0])=>new T.Matrix4().makeRotationY(angle).setPosition(x,y,z));
  for(const [mat,items] of opaque){
    const geo=join(T,items);
    const mesh=new T.InstancedMesh(geo,mat,placements.length);
    mesh.name=mat.name;mesh.castShadow=items[0].castShadow;mesh.receiveShadow=true;
    matrices.forEach((m,i)=>mesh.setMatrixAt(i,m));
    mesh.computeBoundingSphere();mesh.computeBoundingBox();mesh.instanceMatrix.needsUpdate=true;
    root.add(mesh);owned.push(mesh,geo);
  }
  if(unit.userData.id==='03'&&glass.length>1){
    const geo=join(T,glass),pane=new T.Mesh(geo,glass[0].material);
    pane.name='B709/fixed.fern';pane.receiveShadow=true;
    owned.push(geo);glass.splice(0,glass.length,pane);
  }
  for(const m of glass)for(const matrix of matrices){
    const copy=m.clone(false);
    copy.matrix.copy(matrix).multiply(m.matrixWorld);copy.matrixAutoUpdate=false;
    root.add(copy);
  }
  resources.set(root,owned);
  root.updateMatrixWorld(true);
  return root;
}
export function disposeCopies(root){
  for(const o of resources.get(root)??[])o.dispose();
  resources.delete(root);root.clear();
}
