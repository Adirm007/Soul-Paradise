// 对已确定不再拆分的静态结构，按材质合并顶点。安装挂点保持可查询。
// 合并后若需移除某跨栏杆，请丢弃该合并件，从保留的原树重新装配。
export function packStatic(kit,source){
  const T=kit.T,out=new T.Group(),bins=new Map()
  out.name=source.name+'/packed'
  out.userData=structuredClone(source.userData)
  out.userData.packed=true
  out.position.copy(source.position);out.quaternion.copy(source.quaternion);out.scale.copy(source.scale)
  source.updateWorldMatrix(true,true)
  const inv=source.matrixWorld.clone().invert()
  source.traverse(obj=>{
    if(obj.userData.when||obj.isSprite||obj.isLight||obj.isInstancedMesh||
        obj.isMesh&&(obj.material.transparent||obj.material.isMeshBasicMaterial))
      throw Error('仅合并不透明静景。请保留灯、活动件与独立遮挡节点。')
  })
  source.traverseVisible(obj=>{
    const relative=inv.clone().multiply(obj.matrixWorld)
    if(obj.isGroup&&obj.userData.normal){
      const anchor=obj.clone(false)
      relative.decompose(anchor.position,anchor.quaternion,anchor.scale)
      out.add(anchor)
    }
    if(!obj.isMesh)return
    if(!bins.has(obj.material))bins.set(obj.material,[])
    bins.get(obj.material).push({obj,relative})
  })
  for(const [material,items] of bins){
    const geometry=new T.BufferGeometry(),members=[]
    const count=items.reduce((n,p)=>n+p.obj.geometry.attributes.position.count,0)
    const n=items.reduce((n,p)=>n+p.obj.geometry.index.count,0)
    for(const [key,size] of [['position',3],['normal',3],['color',3],['uv',2]]){
      geometry.setAttribute(key,new T.BufferAttribute(new Float32Array(count*size),size))
    }
    const indices=count<65535?new Uint16Array(n):new Uint32Array(n)
    let v=0,t=0
    for(const {obj,relative} of items){
      const g=obj.geometry
      const normalMatrix=new T.Matrix3().getNormalMatrix(relative)
      const p=new T.Vector3(),pos=g.attributes.position,norm=g.attributes.normal
      const dst=geometry.attributes
      for(let i=0;i<pos.count;i++){
        p.fromBufferAttribute(pos,i).applyMatrix4(relative)
        dst.position.setXYZ(v+i,p.x,p.y,p.z)
        p.fromBufferAttribute(norm,i).applyNormalMatrix(normalMatrix)
        dst.normal.setXYZ(v+i,p.x,p.y,p.z)
      }
      dst.uv.array.set(g.attributes.uv.array,v*2)
      dst.color.array.set(g.attributes.color.array,v*3)
      members.push({node:obj.name,first:t/3,count:g.index.count/3})
      const flip=relative.determinant()<0
      for(let j=0;j<g.index.count;j+=3){
        indices[t++]=v+g.index.getX(j)
        indices[t++]=v+g.index.getX(j+(flip?2:1))
        indices[t++]=v+g.index.getX(j+(flip?1:2))
      }
      v+=pos.count
    }
    geometry.setIndex(new T.BufferAttribute(indices,1))
    geometry.computeBoundingBox();geometry.computeBoundingSphere()
    const mesh=new T.Mesh(geometry,material)
    mesh.name=out.name+'/'+items[0].obj.userData.skin
    mesh.userData={members,skin:items[0].obj.userData.skin}
    mesh.castShadow=mesh.receiveShadow=true
    out.add(mesh);kit.geometries.add(geometry)
  }
  return out
}
export function releasePack(kit,out){
  if(!out.userData.packed)throw Error('仅释放 packStatic 返回的合并件')
  out.removeFromParent()
  out.traverse(o=>{if(o.isMesh){kit.geometries.delete(o.geometry);o.geometry.dispose()}})
  out.clear()
}
