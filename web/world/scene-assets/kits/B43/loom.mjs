// 固定件在可动层下按图集压成一件。局部坐标 X 右、Y 上、Z 朝观察者。
import * as T from '/three.module.js';
import {clothMaterial,swatch,sheet} from './weave.mjs';
export {T};
// 大范围镜头仅在同步构造期间关闭亚像素配件，不污染近景网格或材质。
export let distant=false;
export function reduced(make,options) {
  const was=distant;distant=true;
  try {const o=make(options);o.userData.lod='map';return o} finally {distant=was}
}
export const {PI,sin,cos,abs,sqrt,pow,min,max,hypot}=Math;
export const TAU=2*PI,both=[-1,1],clamp=t=>min(1,max(0,t)),lerp=(a,b,t)=>a+(b-a)*t;
export const direction=yaw=>[sin(yaw),0,cos(yaw)];
export function place(p,obj,x=0,y=0,z=0,yaw=0) {
  p?.add(obj);obj.position.set(x,y,z);obj.rotation.y=yaw;return obj;
}
export function group(p=null,x=0,y=0,z=0,yaw=0){return place(p,new T.Group(),x,y,z,yaw)}
export function joint(p,name,x=0,y=0,z=0,yaw=0) {
  const a=group(p,x,y,z,yaw);a.name=name;a.userData.joint=true;return a;
}
export function part(id,anchors={},mount='floor'){
  const g=group();g.name=id;g.userData={part:id,version:1,mount,anchors};return g;
}
export function mesh(p,geom,id,x=0,y=0,z=0,gain=1,orient=(u,v)=>[u,v]){
  const shade=swatch(id);
  const uv=geom.getAttribute('uv'),n=uv.count,tints=new Float32Array(3*n);
  for(let i=0;i<n;i++) {
    const u=uv.getX(i),v=uv.getY(i);
    const [a,b]=orient(u,v,i);
    uv.setXY(i,...shade.uv(clamp(a),clamp(b)));
    const k=typeof gain==='function'?gain(u,v,i):gain;
    tints[3*i]=tints[3*i+1]=tints[3*i+2]=k;
  }
  geom.setAttribute('color',new T.BufferAttribute(tints,3));
  const o=place(p,new T.Mesh(geom,clothMaterial),x,y,z);
  o.castShadow=o.receiveShadow=true;return o;
}
const normalMat=new T.Matrix3(),t=new T.Vector3();
function flatten(g) {
  const pos=[],normal=[],uv=[],indices=[],colors=[],m=new T.Matrix4();
  function read(node,local) {
    node.updateMatrix();
    const transform=m.multiplyMatrices(local,node.matrix).clone();
    if(node.isMesh) {
      const geom=node.geometry,attr=geom.attributes,start=pos.length/3;
      normalMat.getNormalMatrix(transform);
      // 球极点等缝线可能带未引用的副顶点。合批时剔除，开合重算法线时不留零向量。
      const index=geom.index,remap=index?new Int32Array(attr.position.count).fill(-1):null;
      if(index)for(const i of index.array)remap[i]=0;
      for(let i=0;i<attr.position.count;i++) {
        if(index&&remap[i]===-1)continue;
        if(index)remap[i]=pos.length/3;
        t.fromBufferAttribute(attr.position,i).applyMatrix4(transform);
        pos.push(t.x,t.y,t.z);
        t.fromBufferAttribute(attr.normal,i).applyNormalMatrix(normalMat);
        normal.push(t.x,t.y,t.z);
        uv.push(attr.uv.getX(i),attr.uv.getY(i));
        colors.push(attr.color.getX(i),attr.color.getY(i),attr.color.getZ(i));
      }
      if(index)for(const i of index.array)indices.push(remap[i]);
      else for(let i=0;i<attr.position.count;i++)indices.push(start+i);
    }
    for(const c of node.children)read(c,transform);
  }
  const base=new T.Matrix4();
  for(const c of [...g.children]) {
    if(c.userData.joint||c.userData.part||c.userData.separate)continue;
    read(c,base);g.remove(c);
  }
  if(!pos.length)return;
  const geo=new T.BufferGeometry();
  for(const [name,array,size] of [['position',pos,3],['normal',normal,3],['uv',uv,2],['color',colors,3]])
    geo.setAttribute(name,new T.Float32BufferAttribute(array,size));
  geo.setIndex(indices);geo.computeBoundingBox();geo.computeBoundingSphere();
  const o=new T.Mesh(geo,clothMaterial);o.name=g.name+'/shell';
  o.castShadow=o.receiveShadow=true;g.add(o);return o;
}
export function bake(root) {
  for(const a of root.children)if(a.userData.joint)bake(a);
  flatten(root);return root;
}
export function fade(layer,opacity) {
  const a=clamp(opacity);
  layer.visible=a>0;
  layer.traverse(c=>{
    if(!c.isMesh)return;
    c.castShadow=a===1;
    if(a===1||a===0){
      if(c.material!==clothMaterial){c.material.dispose();c.material=clothMaterial}
    }else{
      if(c.material===clothMaterial) {
        c.material=clothMaterial.clone();c.material.transparent=true;c.material.depthWrite=false;
        c.material.forceSinglePass=true;
      }
      c.material.opacity=a;
    }
  });
}
// 二维参数面。默认 u×v 指向正面；反面翻转三角形，织纹不随意镜像。
export function grid(p,id,nu,nv,get,{flip=false,gain=1,uv,wrap=false}={}) {
  const pos=[],coords=[],idx=[],stride=nu+1;
  for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){
    const u=i/nu,v=j/nv;
    pos.push(...get(u,v,i,j));coords.push(u,v);
    if(i===nu||j===nv)continue;
    const a=i+j*stride,b=a+1,c=a+stride,d=c+1;
    if(flip)idx.push(a,c,b,b,c,d);else idx.push(a,b,c,b,d,c);
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(coords,2));
  geo.setIndex(idx);geo.computeVertexNormals();
  if(wrap) {
    const n=geo.attributes.normal;
    for(let j=0;j<=nv;j++) {
      const a=j*stride,b=a+nu;
      t.fromBufferAttribute(n,a).add(new T.Vector3().fromBufferAttribute(n,b)).normalize();
      n.setXYZ(a,t.x,t.y,t.z);n.setXYZ(b,t.x,t.y,t.z);
    }
  }
  return mesh(p,geo,id,0,0,0,gain,uv);
}
export function quad(p,id,a,b,c,d,gain=1,uv) {
  return grid(p,id,1,1,(u,v)=>v?(u?d:c):(u?b:a),{gain,uv});
}
const wood=id=>sheet.layout[id].kind==='wood';
// 八棱倒角长材。沿最长轴铺顺纹，截端单独绘制年轮。
export function box(p,id,x,y,z,w,h,d,bevel=0,shade=1){
  if(distant) {
    if([w,h,d].sort((a,b)=>a-b)[1]<.019)return group();
    return mesh(p,new T.BoxGeometry(w,h,d),id,x,y,z,shade,
      wood(id)&&h>max(w,d)?(u,v)=>[v,u]:undefined);
  }
  const obj=group(p,x,y,z),isWood=wood(id);
  if(!isWood&&!bevel) {
    mesh(obj,new T.BoxGeometry(w,h,d),id,0,0,0,shade);return obj;
  }
  let W=w,H=h,L=d;
  if(w>=max(h,d)){obj.rotation.y=PI/2;W=d;L=w}
  else if(h>=d){obj.rotation.x=-PI/2;H=d;L=h}
  const a=W/2,b=H/2,r=min(bevel,a*.85,b*.85),q=L/2;
  const cross=r?[[-a+r,-b],[a-r,-b],[a,-b+r],[a,b-r],[a-r,b],[-a+r,b],[-a,b-r],[-a,-b+r]]:
    [[-a,-b],[a,-b],[a,b],[-a,b]];
  for(let i=0;i<cross.length;i++) {
    const A=cross[i],B=cross[(i+1)%cross.length],edge=r&&i%2;
    const o=(i*.135)%1,du=min(.995,L*.66),dv=min(.96,hypot(B[0]-A[0],B[1]-A[1])*1.65);
    quad(obj,id,[...A,-q],[...B,-q],[...A,q],[...B,q],shade*(edge?1.24:1),
      (u,v)=>[v*du+(1-du)*(i*.317%1),u*dv+(1-dv)*o]);
  }
  for(const s of both){
    const end=mesh(obj,new T.ShapeGeometry(new T.Shape(cross.map(([a,b])=>new T.Vector2(a,b)))),
      isWood?'end':id,0,0,q*s,shade,(u,v)=>[u/W+.5,v/H+.5]);
    if(s<0)end.rotation.y=PI;
  }
  return obj;
}
export function plate(p,id,x,y,z,points,d=.02,bevel=0,{holes=[],gain=1}={}) {
  const vectors=a=>a.map(([x,y])=>new T.Vector2(x,y));
  const path=new T.Shape(vectors(points));
  path.holes=holes.map(pts=>new T.Path(vectors(pts)));
  const size=new T.Box2().setFromPoints(vectors(points)),s=size.getSize(new T.Vector2());
  if(distant) {
    if(max(s.x,s.y)<.096)return group();
    bevel=0;
  }
  const g=new T.ExtrudeGeometry(path,{depth:d,bevelEnabled:bevel>0,bevelSegments:1,bevelThickness:bevel,bevelSize:bevel});
  g.translate(0,0,-d*.5);
  return mesh(p,g,id,x,y,z,gain,(u,v)=>[(u-size.min.x)/s.x,(v-size.min.y)/s.y]);
}
export function oval(x,y,a,b,n=16,phi=0) {
  return Array.from({length:n},(_,i)=>[x+a*cos(TAU*i/n+phi),y+b*sin(TAU*i/n+phi)]);
}
export function ball(p,id,x,y,z,rx,ry=rx,rz=rx,n=10,gain=1) {
  if(distant){if(max(rx,ry,rz)<.024)return group();n=6}
  const obj=mesh(p,new T.SphereGeometry(1,n,max(4,Math.ceil(n/2))),id,x,y,z,gain);
  obj.scale.set(rx,ry,rz);return obj;
}
export function cyl(p,id,x,y,z,top,base,h,n=12,gain=1) {
  if(distant){if(max(top,base)<.01)return group();n=min(n,top>.12?12:6)}
  return mesh(p,new T.CylinderGeometry(top,base,h,n),id,x,y,z,gain,wood(id)?(u,v)=>[v,u]:undefined);
}
export function turn(p,id,x,y,z,profile,n=12,gain=1){
  if(distant){n=7;profile=profile.filter((a,i)=>i===0||i===profile.length-1||i%2===1)}
  return mesh(p,new T.LatheGeometry(profile.map(([r,h])=>new T.Vector2(r,h)),n),id,x,y,z,gain,
    wood(id)?(u,v)=>[v,u]:undefined);
}
const Y=new T.Vector3(0,1,0);
export function rod(p,id,A,B,r=.01,n=7,r2=r,gain=1) {
  const a=new T.Vector3(...A),v=new T.Vector3(...B).sub(a);
  const m=cyl(p,id,...a.addScaledVector(v,.5).toArray(),r2,r,v.length(),n,gain);
  m.quaternion.setFromUnitVectors(Y,v.normalize());return m;
}
export function ring(p,id,x,y,z,r,th,n=16,arc=TAU,axis='z') {
  if(distant){if(th<.008||r<.037)return group();n=min(n,10)}
  const o=mesh(p,new T.TorusGeometry(r,th,5,n,arc),id,x,y,z);
  if(axis==='x')o.rotation.y=PI/2;
  if(axis==='y')o.rotation.x=PI/2;return o;
}
export function cord(p,id,points,r=.01,segments=points.length*2,sides=5,loop=false,gain=1) {
  if(distant){if(r<.008)return group();sides=3;segments=max(5,Math.ceil(segments*.5))}
  const curve=new T.CatmullRomCurve3(points.map(a=>new T.Vector3(...a)),loop);
  return mesh(p,new T.TubeGeometry(curve,segments,r,sides,loop),id,0,0,0,gain);
}
export function stud(p,x,y,z,r=.012,id='brass',s=1) {
  return ball(p,id,x,y,z,r,r,r*.56,7,s);
}
export function thread(p,id,A,B,count,r=.003,skew=[0,0,0]) {
  for(let i=0;i<count;i++){
    const at=u=>A.map((a,k)=>lerp(a,B[k],(i+u)/count)+(u>.5?1:-1)*skew[k]/2);
    rod(p,id,at(.12),at(.78),r,4);
  }
}
export function cap(p,x,y,z,r=.04,h=.113,id='oak') {
  turn(p,id,x,y,z,[[.67,0],[.7,.14],[.49,.21],[.52,.34],[.91,.53],[1,.64],[.78,.8],[.37,.92],[.08,1]]
    .map(([a,b])=>[a*r,b*h]),10);
  cyl(p,'brass',x,y+h*.16,z,r*.79,r*.82,h*.09,10);
  ball(p,'brass',x,y+h*.99,z,r*.21,h*.08,r*.21,7);
}
export function prism(p,id,x,y,z,w,h,d,cut=.02,bev=.002) {
  const a=w/2,b=h/2,r=min(a*.8,b*.8,cut);
  return plate(p,id,x,y,z,[[-a+r,-b],[a-r,-b],[a,-b+r],[a,b-r],[a-r,b],[-a+r,b],[-a,b-r],[-a,-b+r]],d,bev);
}
export function dims(root) {
  root.updateWorldMatrix(true,true);
  const bounds=new T.Box3().setFromObject(root,true),size=bounds.getSize(new T.Vector3());
  return {min:bounds.min.toArray(),max:bounds.max.toArray(),size:size.toArray()};
}
export function floorOf(o,base=0) {
  o.position.y+=base-dims(o).min[1];return o;
}
// 用于非交互、相同姿势的重复摆放。把当前姿势展开一次后再实例化。
export function instances(prototype,matrices) {
  const root=group();
  prototype.updateMatrixWorld(true);
  const inverse=prototype.matrixWorld.clone().invert();
  prototype.traverseVisible(node=>{
    if(!node.isMesh)return;
    const o=new T.Mesh(node.geometry,clothMaterial);o.applyMatrix4(inverse.clone().multiply(node.matrixWorld));root.add(o);
  });
  const a=flatten(root),meshOut=new T.InstancedMesh(a.geometry,clothMaterial,matrices.length);
  matrices.forEach((m,i)=>meshOut.setMatrixAt(i,m));
  meshOut.castShadow=meshOut.receiveShadow=true;return meshOut;
}
