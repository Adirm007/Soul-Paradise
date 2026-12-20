import * as T from '/three.module.js';
import {Shop,group,mount,PI,TAU,both,cos,sin,plus,Y,Z} from '../../B337/src/craft.mjs';
import {Pen,clod,radial,tube,add,anchor} from '../../B31/src/builder.mjs';
import {rand,range} from '../../B31/src/pixel.mjs';
import {finish} from './leaves.mjs';
export {group,mount,PI,TAU,both,cos,sin,plus,Y,Z,radial,range};
const zero=[0,0,0];

// 工坊使用已验桶的削角、局部顺纹和金属数据图，色差只留在顶点。
export class Bench extends Shop {
 constructor(root,seed=4057){
   super(seed);this.root=root;this.r=rand(seed);this.p=new Pen();
 }
 box(m,o,s,d=0,t=1,along=null){
   if(!Array.isArray(t))return super.box(m,o,s,d,t,along);
   const start=this.col.length;
   super.box(m,o,s,d,1,along);
   for(let k=start;k<this.col.length;k++)this.col[k]*=t[k%3];return this;
 }
 B(m,x,y,z,w,h,d,t=1,v=.007){return this.box(m,[x,y,z],[w,h,d],v,t)}
 C(m,x,y,z,r,h,dir=1,t=1,n=14,v=.004,top=r){return this.cyl(m,[x,y,z],r,h,n,t,dir,v,top)}
 R(m,o,a,b,r,dir=1,t=1,n=20){return this.ring(m,o,a,b,r,dir,n,t)}
 D(m,a,b,w,d=w,t=1,v=.006){return this.beam(m,a,b,w,d,v,t)}
 T(m,pts,r,t=1,n=6){return this.tube(m,pts,r,n,t)}
 S(name,pos,n=Y){return mount(this.root,name,pos,n)}
 work(x,y,z,detail){
    this.S('work',[x,y,z]);this.root.userData.use=detail;
 }
 grip(x,y,z,detail){this.S('grip',[x,y,z],Z);this.root.userData.use=detail}
 // 只需一项 0..1 控制量。转角用弧度，直线用格。嵌套轴同样随动。
 move(name,at,action,fn){
   const g=group(name,at);g.userData.drive=action;this.root.add(g);
   const b=new Bench(g,this.seq+1);fn(b);b.done();return g;
 }
 channel(name,at,fn){
   const g=group(name,at);this.root.add(g);const b=new Bench(g,this.seq+5);
   fn(b);b.done();return g;
 }
 stone(o,r,c,mat='shale',n=7,rough=.12){
   clod(this.p,o,r,c,this.r,{mat:'B4057.'+mat,n,rough});
 }
 wheel(pos,r,w=.12,paddles=false,dir=2){
   const m=paddles?'grain':'nut',d=paddles?12:8;
   this.frame(pos,dir===2?zero:dir===1?[-PI/2,0,0]:[0,PI/2,0],()=>{
    for(const s of both){
      this.R(m,[0,0,s*w*.36],r*.9,r*.9,r*.076,2,1,24);
      this.R('iron',[0,0,s*w*.48],r*.94,r*.94,r*.026,2,1.38,24);
    }
    for(let j=0;j<d;j++)this.frame(zero,[0,0,TAU*j/d],()=>{
      if(paddles||j%2===0)this.B(m,0,r*.48,0,r*.12,r*.88,w*.68,.81+j%3*.128);
      if(paddles)this.B('grain',0,r*.968,0,r*.069,r*.29,w*1.28,1.23);
      this.stud([0,r*.884,w*.556],r*.037);
    });
    this.C('nut',0,0,0,.24*r,w*1.2,2);
    this.C('iron',0,0,0,.165*r,w*1.42,2,1.32);
    this.C('bronze',0,0,0,.104*r,w*1.56,2,1.4,8);
   });
 }
 axle(x,y,z,r,len,dir=0,mat='grain'){
   this.C(mat,x,y,z,r,len,dir);
   for(const s of both){
    const o=[x,y,z];o[dir]+=s*(len*.5-r*.64);
    this.C('iron',...o,r*1.097,r*.58,dir,1.36);
   }
 }
 spiral(o,r,h,turns,mat='bronze',w=.011,dir=1){
   this.frame(o,dir===1?zero:dir===0?[0,0,-PI/2]:[PI/2,0,0],()=>{
     this.T(mat,range(turns*12+1,i=>radial(i*TAU/12,r,h*(i/(turns*12)-.5))),w,1.17,4);
   });
 }
 // 立柱、楔销、穿榫与横枨对齐，y 为承面。可选择只保留框，不封板。
 stand(w,d,h,top=true,th=.085,leg=.108){
   const dx=w/2-leg*.93,dz=d/2-leg*.93,n=Math.max(2,Math.ceil(d/.23));
   for(const s of both){
    const x=dx*s,z=dz*s;
    for(const q of both){
      this.B('nut',x,(h-th)/2,q*dz,leg,h-th,leg,1.08);
      this.B('iron',x,.056,q*dz,leg+.012,.059,leg+.012,1.21);
      this.B('grain',x,h-th-.067,q*dz,leg+.032,.11,leg+.03,.8);
      this.stud([x,.063,q*(dz+leg/2+.006)],.014,2,'bronze',1.23,q);
    }
    this.B('grain',0,h-th-.055,z,w-.049,.091,leg*.59);
    this.B('grain',x,h-th-.071,0,leg*.67,.1,d-.041,1.09);
    if(h>.53){
      this.B('nut',x,.208,0,leg*.59,.061,d-.05,1.23);
      this.D('grain',[x,.21,-dz],[x,h-.132,dz],.072,.052,.77);
      this.D('grain',[x,h*.49,-dz],[x*.36,h-th,-dz],.066,.067,.84);
    }
   }
   if(top)for(let i=0;i<n;i++){
     const z=-d*.5+(i+.5)*d/n;
     this.B('grain',0,h-th/2,z,w,th,d/n-.004,.91+.109*(i%3));
     for(const s of both)this.stud([s*dx,h,z],.012,1,'iron',1.28);
   }
 }
 tray(o,w,d,h,mat='grain',lined=false){
   this.frame(o,zero,()=>{
    this.B(lined?'lead':mat,0,.021,0,w,.042,d,lined?.76:.8);
    for(const s of both){
      this.B(mat,s*(w-.042)/2,h/2,0,.042,h,d,.88);
      this.B(mat,0,h/2,s*(d-.042)/2,w-.082,h,.042,1.17);
      for(const q of both)this.stud([q*(w/2-.068),h*.59,s*d/2],.012,2,'iron',1.48,s);
    }
   });
 }
 vessel(o,r,h,mat='bronze',th=.023,t=1,foot=.65){
   const low=r*foot;
   this.lathe(mat,o,[[0,low],[h*.19,low+.04*r],[h*.81,r],[h*.94,r*.98],[h,r*1.03,1.28],[h,r-th,1.36],
      [h*.79,r-th,.74],[h*.19,low-th,.52]],16,t);
 }
 handle(o,l,r=.034,dir=0){
   this.axle(...o,r,l,dir);
   const a=o.slice();a[dir]-=.31*l;
   this.C('hide',...a,r*1.09,l*.207,dir,1.2,9);
   for(const s of both){const q=a.slice();q[dir]+=l*.098*s;this.C('bronze',...q,r*1.16,r*.28,dir,1.21,10)}
 }
 peeled(L,r=.165){
   // 圆材沿轴线展开年轮之间的木纹，横截面单独取髓心。
   this.grid('grain',16,1,(u,v)=>[(v-.5)*L,r+r*cos(TAU*u),r*sin(TAU*u)],
      u=>[0,cos(TAU*u),sin(TAU*u)],1.63,(u,v)=>[v*.77+.05,u*.95]);
   for(const s of both)this.C('end',s*L*.5,r,0,r,.006,0,1.4,16);
 }
 log(o,L,r=.165,char=false,split=false){
   const x=L/2;
   const u=add(o,[-x,0,0]),v=add(o,[x,0,0]);
   tube(this.p,[[...u,r],[...add(o,[-.3*L,0,0]),r*.985],[...add(o,[.19*L,0,.004]),r*.973],[...v,r*.96]],
     char?0x494251:0xffffff,{n:12,mat:char?'B4057.char':'oak.bark',base:'oak.end',tip:'oak.end',u:r*4.15,v:1});
   for(const s of both){
     for(let i=0;i<7;i++){
       const a=i*2.4+.32,y=sin(a)*r*.913,z=cos(a)*r*.91;
       const b=add(o,[x*s,y,z]);
       this.T(char?'slab':'end',[b,add(b,[this.r(.012,.056)*s,.002,.001])],j=>j?.002:r*.076,char?.63:1.11,4);
     }
     if(char)this.C('slab',o[0]+s*(x+.002),o[1],o[2],r*.96,.009,0,.38,12);
   }
   if(split)this.B('nut',o[0]+.21*L,o[1]+.006,o[2]+r*.982,L*.59,.013,.011,.47);
 }
 done(){
   if(this.idx.length)this.finish(this.root,'joinery');
   if(this.p.parts.size)finish(this.p,this.root,'inlay');
 }
}
export function drive(g,u=0){
 if(!(Number.isFinite(u)&&u>=0&&u<=1))throw RangeError('行程限 0..1');
 g.traverse(o=>{
   if(o.userData.pleats)o.morphTargetInfluences[0]=u;
   const d=o.userData.drive;if(!d)return;
   if(!o.userData.home)o.userData.home=o.position.toArray();
   o.position.fromArray(o.userData.home);o.rotation.set(0,0,0);
   for(const [key,v] of Object.entries(d)){
     const axis=key.at(-1),target=key.startsWith('r')?o.rotation:o.position;
     target[axis]+=v*u;
   }
 });g.updateMatrixWorld(true);return g;
}
export function heat(g,on=true){
 let found=false;
 g.traverse(o=>{if(o.name==='heat'){
   found=true;o.traverse(m=>{
     if(!m.isMesh)return;
     if(!m.userData.hotLayer)throw Error('热表面没有配对材质');
     m.material=on?hot:cold;
   });
 }});
 return found;
}
let hot,cold;
export function ironBath(b,fn){
 const g=b.channel('heat',[0,0,0],fn);
 g.traverse(m=>{
   if(!m.isMesh)return;
   if(!hot){
     cold=m.material.clone();cold.color.set(0x898292);cold.roughness=.93;
     hot=cold.clone();hot.color.set(0xffb853);hot.emissive.set(0xff680e);hot.emissiveIntensity=6.2;
     hot.emissiveMap=hot.map;hot.name='B4057.hot';cold.name='B4057.cooled';
   }
   m.userData.hotLayer=true;m.material=cold;
 });
}
export function clearHeat(){cold?.dispose();hot?.dispose();cold=hot=null}
