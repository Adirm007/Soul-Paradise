// 公用工台。局部 +Z 为正面，+Y 为上。所有形体沿握心、铰轴或支承面分组。
import * as T from '/three.module.js';
import {Bench,sides,tau,arc,curve,radial,stop} from './bench.mjs';
import {disposeSurfaces,recipes,pigments} from './surfaces.mjs';
import {pin,strap,rails,planks,post,tableFrame,handleRing,lip,hoop,spoked,screen,flatTray} from './joinery.mjs';
export {T,Bench,sides,tau,arc,curve,radial,stop,pin,strap,rails,planks,post,tableFrame,handleRing,lip,hoop,spoked,screen,flatTray};
export const {cos,sin,PI,sqrt,abs,max,min,hypot}=Math,half=PI/2;
export const X=[1,0,0],Y=[0,1,0],Z=[0,0,1],O=[0,0,0];
export const range=(n,f)=>Array.from({length:n},(_,i)=>f(i));
export const add=(a,b)=>a.map((v,i)=>v+b[i]),mul=(a,t)=>a.map(v=>v*t),lerp=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
export const opposite=a=>mul(a,-1), round=x=>Number(x.toFixed(5)),clean=p=>p.map(round);
export const vec=a=>new T.Vector3(...a);
export const rnd=seed=>{let v=seed|0;return (a=0,b=1)=>{v=Math.imul(v,1664525)+1013904223|0;return a+(b-a)*(v>>>0)/4294967296}};
export const port=(p,n=Z,more={})=>({p:clean(p),n,...more});
export const pair=(name,pts,ns)=>Object.fromEntries(pts.map((p,i)=>[name+i,port(p,ns[i])]));
export const spanPorts=(w=2,h=0)=>({west:port([-w/2,0,0],[-1,0,0]),east:port([w/2,h,0],X)});
export const bbox=(root,visible=true)=>{
  root.updateWorldMatrix(true,true);const box=new T.Box3(),p=new T.Vector3();
  root[visible?'traverseVisible':'traverse'](o=>{
    if(!o.isMesh)return;
    const v=o.geometry.attributes.position,inst=o.isInstancedMesh?new T.Matrix4():null;
    for(let j=0;j<(inst?o.count:1);j++){
      if(inst){o.getMatrixAt(j,inst);inst.premultiply(o.matrixWorld)}
      for(let i=0;i<v.count;i++)box.expandByPoint(p.fromBufferAttribute(v,i).applyMatrix4(inst??o.matrixWorld));
    }
  });
  return box;
};
export function warp(root,fn) {
  // 在装配完成但尚未制成共享模板时，按真实纵剖线变换几何。保留每个分面独立 UV。
  root.updateMatrixWorld(true);
  const p=new T.Vector3();
  root.traverse(m=>{
    if(!m.isMesh)return;
    const inv=m.matrixWorld.clone().invert(),g=m.geometry,v=g.attributes.position;
    const normals=g.attributes.normal,worldNormal=new T.Matrix3().getNormalMatrix(m.matrixWorld),
      localNormal=new T.Matrix3().getNormalMatrix(inv),E=1e-5;
    const N=new T.Vector3(),M=new T.Matrix3(),basis=new T.Matrix4();
    for(let i=0;i<v.count;i++){
      p.fromBufferAttribute(v,i).applyMatrix4(m.matrixWorld);
      const {x,y,z}=p;
      // 用局部导数变换法线，保留分面、圆柱平滑和端面上的独立法线。
      const derivative=(a,b,c)=>vec(fn(x+a,y+b,z+c)).sub(vec(fn(x-a,y-b,z-c))).multiplyScalar(.5/E);
      basis.makeBasis(derivative(E,0,0),derivative(0,E,0),derivative(0,0,E));
      N.fromBufferAttribute(normals,i).applyNormalMatrix(worldNormal).applyNormalMatrix(M.getNormalMatrix(basis)).applyNormalMatrix(localNormal);
      normals.setXYZ(i,N.x,N.y,N.z);
      p.fromArray(fn(x,y,z)).applyMatrix4(inv);
      v.setXYZ(i,p.x,p.y,p.z);
    }
    g.computeBoundingBox();g.computeBoundingSphere();
  });
  return root;
}
export function slide(s,channel,p,delta,draw,opts={}){
  return s.layer(channel,p,draw,O,{motion:{channel,from:p,to:add(p,delta),...opts}});
}
export function hinge(s,channel,p,axis,angle,draw,opts={}){
  return s.layer(channel,p,draw,O,{motion:{channel,axis,angle,...opts}});
}
export function veil(s,name,draw,visible=true,pos=O){
  const node=s.layer(name,pos,draw,O,{switchable:true});
  node.visible=visible;return node;
}
export function layer(root,name,show){
  const o=root.getObjectByName(name);
  if(!o||!o.userData.switchable)throw Error('无可切换层 '+name);
  o.visible=!!show;return root;
}
export function move(root,channel,t){
  if(!Number.isFinite(t))throw TypeError('姿态应为 0 到 1 的有限数');
  
  function enact(tag,v,stack=[]){
    if(stack.includes(tag))throw Error('轴联锁循环');
    const targets=[];
    root.traverse(o=>{if(o.userData.motion?.channel===tag)targets.push(o)});
    if(!targets.length)throw Error(root.name+' 无此活动轴 '+tag);
    for(const o of targets){
      const m=o.userData.motion;
      if(m.requires&&v>0)enact(m.requires,1,[...stack,tag]);
      if(v<1)root.traverse(d=>{if(d.userData.motion?.requires===tag)enact(d.userData.motion.channel,0,[...stack,tag])});
      if(m.axis)o.rotation[m.axis]=v*m.angle;
      if(m.from)o.position.fromArray(lerp(m.from,m.to,v));
      m.value=v;
      if(m.channel==='press'){
        const thread=o.getObjectByName('thread');
        if(thread?.userData.motion)enact('thread',v,[...stack,tag]);
      }
    }
  }
  enact(channel,stop(t));root.updateMatrixWorld(true);return root;
}
export function socket(root,key,world=false) {
  const a=root.userData.ports[key];
  if(!a)throw Error(root.name+' 缺少拼口 '+key);
  const support=a.parent?root.getObjectByName(a.parent):root;
  if(!support)throw Error('拼口所在的部件没有装配');
  root.updateWorldMatrix(true,true);
  const m=support.matrixWorld.clone();
  if(!world)m.premultiply(root.matrixWorld.clone().invert());
  return {...a,p:clean(vec(a.p).applyMatrix4(m).toArray()),n:clean(vec(a.n).transformDirection(m).toArray())};
}
export function place(root,key,child,offset=O){
  const a=root.userData.ports[key];
  if(!a)throw Error('未定义挂点 '+key);
  const host=a.parent?root.getObjectByName(a.parent):root;
  host.add(child);child.position.fromArray(add(a.p,offset));root.updateMatrixWorld(true);
  return root;
}
const cache=new Map();
export function prepare(node,draw,options={}) {
  const seed=(options.seed??3555)>>>0,key=node+'@'+seed;
  if(!cache.has(key)){
    const s=new Bench(),root=new T.Group();
    const info=draw(s,node,rnd(seed^((Number(node.slice(-1))+1)*359)),seed)??{};
    const g=s.finish();g.name='datum';
    g.traverse(o=>{
      if(!o.isMesh)return;
      if(o.material.userData.key==='syrup')o.renderOrder=1;
      if(['glass','frost'].includes(o.material.userData.key))o.renderOrder=3;
    });
    if(info.deform)warp(g,info.deform);
    delete info.deform;
    const box=bbox(g,false);
    if(box.isEmpty())throw Error('空件 '+node);
    const center=box.getCenter(new T.Vector3());
    // 成套道路、边栏按拼口对齐，其他独立物件按支撑底面中心对齐。
    if(!info.fixed)g.position.set(-center.x,-box.min.y,-center.z);
    const off=g.position.toArray();
    const ports={};
    for(const [k,a] of Object.entries(info.ports??{})){
      ports[k]=a.parent?a:{...a,p:clean(add(a.p,off))};
    }
    if(info.kind==='station'){
      const backstep=({'FOD_04_2':.36,'FOD_04_3':.993,'KIL_28_3':.31,'FOD_31_4':.149,'FOD_40_3':.163})[node]??0;
      ports.stand=port([0,0,box.max.z+off[2]+.62+backstep],[0,0,-1],{clearance:.5});
      if(!ports.tool)ports.tool={...ports.work};
    }
    root.name=node;root.add(g);
    root.userData={...info,id:node,seed,ports,datum:clean(off)};
    root.updateMatrixWorld(true);cache.set(key,root);
  }
  const obj=cache.get(key).clone(true);
  if(options.layers)for(const [k,v] of Object.entries(options.layers))layer(obj,k,v);
  if(options.pose)for(const [k,v] of Object.entries(options.pose))move(obj,k,v);
  return obj;
}
export function release(){
  for(const r of cache.values())r.traverse(o=>o.geometry?.dispose());
  cache.clear();disposeSurfaces();
}
// 器具与物料使用底面支撑，握心或提取点独立可查。
export function hand(p,detail,ports={},normal=Y){return {kind:'tool',detail,ports:{grip:port(p,normal),...ports}}}
export function goods(p,detail,stage='备料',ports={}){return {kind:'supply',detail,stage,ports:{take:port(p,Y),...ports}}}
export function work(p,detail,ports={},opts={}){return {kind:'station',detail,ports:{work:port(p,Y),...ports},...opts}}
export const pick=(a,i)=>a[(i%a.length+a.length)%a.length];
export function row(n,length,draw,mid=0){for(let i=0;i<n;i++)draw(mid+((i+.5)/n-.5)*length,i,length/n)}
export function loop(n,draw,start=0){for(let i=0;i<n;i++)draw(start+i*tau/n,i)}
// 正面截形挤出，支持凹轮廓。XY 点列，z 为中心。
// 共面三角形共用同一个 XY 展开，避免孔洞周围因三角化产生斜纹断口。
export function planar(s,p,pts,z,sign=1,shade=1){
  const f=recipes[pigments[p].key][1]/128;
  s.face(p,pts.map(([x,y])=>[x,y,z]),[0,0,sign],pts.map(([x,y])=>[.5+x*f,.5+y*f]),shade);
}
export function cavity(s,p,xy,z,holes,sign=1,depth=.012,edge='grainGold',bottom='baked'){
  const v=a=>a.map(([x,y])=>new T.Vector2(x,y));
  const rings=holes.map(([x,y,r,h,n=9])=>range(n,i=>[x+r*cos(i*tau/n),y+h*sin(i*tau/n)]));
  const faces=T.ShapeUtils.triangulateShape(v(xy),rings.map(v)),pts=[...xy,...rings.flat()];
  for(const f of faces)planar(s,p,f.map(j=>pts[j]),z,sign);
  for(const [j,[x,y]]of holes.entries()){
    const q=rings[j],d=z-depth*sign;
    for(let l=0;l<q.length;l++){
      const a=q[l],b=q[(l+1)%q.length];
      s.face(edge,[[...a,z],[...b,z],[...b,d],[...a,d]],[x-a[0],y-a[1],0]);
    }
    planar(s,bottom,q,d,sign);
  }
}
export function panel(s,p,xy,z,d,edge=p,shade=1){
  const points=xy.map(([x,y])=>new T.Vector2(x,y));
  const tris=T.ShapeUtils.triangulateShape(points,[]);
  const sidesign=T.ShapeUtils.isClockWise(points)?-1:1;
  const vert=(i,a)=>[...xy[i],z+a*d/2];
  for(const a of sides)for(const f of tris)planar(s,p,f.map(i=>xy[i]),z+a*d/2,a,shade);
  for(let i=0;i<xy.length;i++){
    const j=(i+1)%xy.length,dx=xy[j][0]-xy[i][0],dy=xy[j][1]-xy[i][1];
    if(hypot(dx,dy)>1e-8)s.face(edge,[vert(i,-1),vert(j,-1),vert(j,1),vert(i,1)],[dy*sidesign,-dx*sidesign,0],null,shade*.92);
  }
}
export function loopTube(s,p,center,u,v,r,n=16,k=5){
  // 椭圆环以同一组首尾截面闭合。按弦法线的角平分线取限长斜接，防止紧弯内侧翻折。
  const axis=vec(u).cross(vec(v)).normalize(),A=vec(u),B=vec(v);
  const line=range(n,i=>vec(center).addScaledVector(A,cos(i*tau/n)).addScaledVector(B,sin(i*tau/n)));
  const dirs=range(n,i=>line[(i+1)%n].clone().sub(line[i]).normalize());
  const meridians=range(n,i=>{
    const prev=dirs[(i+n-1)%n],next=dirs[i],rad=prev.clone().add(next).normalize().cross(axis);
    // 保留短轴内孔，截面只在两端局部变细。
    let length=r;
    for(const j of [(i+n-1)%n,(i+1)%n]){
      const delta=line[j].clone().sub(line[i]);
      length=min(length,.47*delta.length()/max(.001,abs(rad.dot(delta.normalize()))));
    }
    return range(k,j=>line[i].clone().addScaledVector(rad,length*cos(tau*j/k)).addScaledVector(axis,r*sin(tau*j/k)).toArray());
  });
  for(let i=0;i<n;i++)for(let j=0;j<k;j++){
    const a=meridians[i],b=meridians[(i+1)%n],l=(j+1)%k;
    const verts=[a[j],b[j],b[l],a[l]];
    const mid=verts.reduce((v,p)=>v.addScaledVector(vec(p),.25),new T.Vector3());
    const aim=mid.sub(line[i].clone().lerp(line[(i+1)%n],.5)).toArray();
    s.face(p,verts,aim);
  }
}
export function bolt(s,x,y,z,r=.018,p='brass'){
  s.cyl('wrought',x,y,z,r*1.44,r*.54,9);
  s.cyl(p,x,y+r*.48,z,r,r*.6,6,r*.95);
}
export function plankTable(s,w,d,top=.84,n=5,opts={}){
  tableFrame(s,w,d,top,opts);planks(s,0,top,0,w,d,opts.depth??.09,n,opts.paints);
}
export function oval(s,p,c,r,rot=O,n=9){s.pose(c,rot,a=>a.egg(p,0,0,0,...r,n,5,true))}
export function vine(s,p,pts,r,n=5,k=7){
  s.tube(p,curve(pts,k),Array.isArray(r)?range(k+1,i=>r[0]+(r[1]-r[0])*i/k):r,n);
}
// 对折叶片。薄棱和两面均有法线，不使用广告牌。
export function leaf(s,p,a,b,wide,bow=.16,lit=1){
  const dir=vec(b).sub(vec(a)),side=vec(wide),normal=dir.clone().cross(side).normalize();
  if(normal.lengthSq()<.1)return;
  const N=normal.toArray(),at=(t,w,bend)=>add(add(lerp(a,b,t),mul(wide,w)),mul(N,bend*side.length()));
  const mid=at(.46,0,bow+.23);
  for(const k of sides){
    const m=at(.35,k*.93,bow),n=at(.69,k*.71,bow*.45);
    for(const tri of [[a,m,mid],[mid,m,n],[mid,n,b]])for(const j of sides)
      s.face(p,tri,mul(N,j),null,lit*(k>0?1.15:.88)*(j>0?1:.78));
  }
}
export function fluted(s,p,x,y,z,r,h,n=12,amp=.09){
  s.lathe(x,y,z,[[0,0,p],[r*.83,0],[r,h*.24],[r*.99,h*.8],[r*.78,h],[0,h]],2*n,
    {flat:true,warp:(q,t,a)=>radial(q*(1+amp*cos(a*n)),a,t)});
}
export function pot(s,x,y,z,r,h,p='milk',inner='pool',band='trench',options={}){
  const {foot=.63,mouth=1,belly=.98,thick=.095,n=20}=options;
  const f=r*foot,b=r*belly,m=r*mouth,k=r*thick,H=h;
  s.lathe(x,y,z,[[0,0,'foot'],[f*.88,0],[f,.048*H,p],[f,.12*H],[b,.59*H],[m*.95,.87*H,band],[m,.91*H],
    [m,.971*H,p],[m-k*.39,H],[m-k*.84,H,inner],[m-k,.93*H],[m-k*1.22,.88*H],[b-k,.59*H],[f-k,.17*H],[0,.17*H]],n);
}
export function bottle(s,x,y,z,r,h,p='seaGlass',fill='cherryJam',top='seal'){
  s.pose([x,y,z],O,t=>{
    t.lathe(0,0,0,[[0,0,p],[r*.82,0],[r,h*.075],[r,h*.59],[r*.81,h*.73],[r*.42,h*.809],
      [r*.42,h*.91],[r*.54,h*.92],[r*.54,h*.955],[r*.3,h*.955],[r*.3,h*.81],[r*.77,h*.71],[r*.91,h*.58],[r*.91,h*.09],[0,h*.09]],14);
    t.cyl(fill,0,h*.334,0,r*.886,h*.48,14);
    t.cyl('sack',0,h*.94,0,r*.283,h*.12,8);
    t.cyl(top,0,h*.983,0,r*.47,h*.052,10,r*.48);
    t.ring('rope',0,h*.84,0,r*.43,r*.06,14,4);
  });
}
export function stoneSlab(s,p,x,y,z,w,h,d,ch=.06,q=1){
  const u=w/2,v=d/2,a=Math.min(ch,u*.5,v*.6);
  s.tile(p,[[-u+a,-v],[u-a*.61,-v],[u,-v+a],[u,v-a*1.17],[u-a,v],[-u+a*.74,v],[-u,v-a*.61],[-u,-v+a*1.3]].map(([i,j])=>[x+i,z+j]),y,h,q);
}
// 源自 OBJ-08 v1 的分片橡木桶。内壁沿外廓收分，湿痕只留在下端。
export function cask(s,r,h,{n=16,bulge=.132,open=true,band='iron',dose=.06,wet=true}={}){
  const R=t=>r*(1-bulge*(2*t-1)**2),w=min(r*.11,.042);
  const levels=[0,.09,.21,.48,.74,.9,1];
  loop(n,(a,i)=>{
    const point=(k,t,d=0)=>radial(R(t)-d,a+k*PI/n*.979,h*t);
    const at=radial(1,a),q=.75+.1*((i*13)%5);
    for(let j=1;j<levels.length;j++){
      const t=levels[j-1],u=levels[j],p=t<.09&&wet?'stain':pick(['cask','brand','cask','porter','cask'],i);
      const o=i*.198,k=h*.75,v=t*k+o,b=u*k+o,span=r*tau/n*.75;
      s.face(p,[point(-1,t),point(1,t),point(1,u),point(-1,u)],at,[[v,o],[v,o+span],[b,o+span],[b,o]],q*(wet&&t<.21?.7:1));
      for(const m of sides)s.face('porter',[point(m,t),point(m,u),point(m,u,w),point(m,t,w)],[m*cos(a),0,-m*sin(a)],null,.56);
    }
    s.face('oak',[point(-1,1),point(1,1),point(1,1,w),point(-1,1,w)],Y,null,q);
  });
  s.lathe(0,0,0,[[0,0,'dark'],...levels.map(t=>[R(t)-w*.35,h*t,'stain']),[R(1)-w,h,'porter'],
    ...levels.slice(1,-1).reverse().map(t=>[R(t)-w,t*h,'stain']),[R(0)-w,.068*h],[0,.068*h]],n,{flat:true});
  for(const k of [.11,.73,.92])hoop(s,R(k),h*k,min(dose,h*.098),n,band,6);
  if(!open)s.cyl('oak',0,h*.98,0,R(1)-w,h*.04,n);
  return R;
}
// 采集当前批次的承面三角形。每个采样点沿 Y 投到真实的三角面上。
export function bedHeight(s,floor=0) {
  const inv=s.m.clone().invert(),tri=[];
  for(const {p,index} of s.bins.values()){
    const v=range(p.length/3,i=>new T.Vector3().fromArray(p,i*3).applyMatrix4(inv));
    for(let i=0;i<index.length;i+=3){
      const a=v[index[i]],b=v[index[i+1]],c=v[index[i+2]];
      const u=b.x-a.x,w=c.x-a.x,d=b.z-a.z,e=c.z-a.z,det=u*e-w*d;
      if(det>=-1e-10)continue;
      tri.push([a,u,w,d,e,1/det,b.y-a.y,c.y-a.y]);
    }
  }
  return (x,z)=>{
    let y=floor;
    for(const [a,u,w,d,e,q,b,c]of tri){
      const h=x-a.x,k=z-a.z,f=(h*e-w*k)*q,l=(u*k-h*d)*q;
      if(f>=-.00001&&l>=-.00001&&f+l<=1.00001)y=max(y,a.y+f*b+l*c);
    }
    return y;
  };
}
// 局部小物整件落在指定承面。按新增顶点平移，保留原有法线和局部纹理。
export function rest(s,draw,ground=0){
  const counts=new Map([...s.bins].map(([k,b])=>[k,b.p.length]));
  draw(s);
  const v=new T.Vector3(),inv=s.m.clone().invert();
  let delta=-Infinity;
  for(const [k,b] of s.bins)for(let i=counts.get(k)??0;i<b.p.length;i+=3){
    v.fromArray(b.p,i).applyMatrix4(inv);
    delta=max(delta,(typeof ground==='function'?ground(v.x,v.z):ground)-v.y);
  }
  if(!Number.isFinite(delta))throw Error('支承物无新增实面');
  const e=s.m.elements;
  for(const [k,b] of s.bins)for(let i=counts.get(k)??0;i<b.p.length;i+=3)
    for(let j=0;j<3;j++)b.p[i+j]+=e[4+j]*delta;
}
export function mound(s,p,x,y,z,w,h,d,n=14){
  s.pose([x,y,z],O,t=>t.lathe(0,0,0,[[0,0,p],[w*.98,0],[w,h*.076],[w*.752,h*.475],[w*.481,h*.793],[w*.211,h*.954],[0,h]],n,{flat:true}),[1,1,d/w]);
}
export function seeds(s,rng,p,x,y,z,w,d,n=32,b=.018){
  const above=bedHeight(s,y),grain=Array.isArray(p)&&p.includes('grainGold')&&b>.021;
  for(let i=0;i<n;i++){
    const a=rng(0,tau),rr=sqrt(rng()),f=rng(.67,1.21)*b;
    const X=x+rr*cos(a)*w,Z=z+rr*sin(a)*d,turn=rng(0,PI);
    rest(s,t=>t.pose([X,0,Z],[.2,turn,.19],u=>{
      const dye=Array.isArray(p)?pick(p,i):p;
      if(grain)u.egg(dye,0,0,0,f*.406,f*.383,f*1.097,6,4,true);
      else u.egg(dye,0,0,0,f*.56,f*.51,f,5,3,true);
    }),above);
  }
}
export function trough(s,x,y,z,w,d,h,p='teak',rim=.044){
  s.box('bark',x,y+rim/2,z,w,rim,d,.005);
  rails(s,x,y+(h+rim)/2,z,w,d,h-rim,rim,[p,p]);
}
export function basket(s,r=.31,h=.27){
  s.cyl('bark',0,.019,0,r*.75,.038,14,r*.8);
  for(let j=0;j<6;j++){
    const f=j/5;
    s.ring(j%2?'cereal':'oak',0,.025+f*(h-.045),0,r*(.78+f*.22),h*.092,16,5);
  }
  loop(14,a=>s.rod('sack',radial(.752*r,a,.014),radial(r*1.02,a,h),min(.018,r*.057),5));
}
