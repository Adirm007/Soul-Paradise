// 只由标高、步深和通行净宽决定几何。局部脚线 z=0，向 -Z 登梯。
// 根在入口的完成面，出口在 (0,half,-length)。平台本身承担末个踢面。
import {Shop,cached,group,mount,both,PI,TAU,sin,cos,roll,rect,X,Y,Z} from './forge.mjs';
export const level=3.6,half=level/2;
const profiles={};
export function register(key,name,count,going,clear,depth,style,hand=.98){
 const w=clear+.2,rail=(clear+.1)/2;
 profiles[key]=Object.freeze({key,name,count,going,clear,depth,style,hand,w,rail,half,rise:half/count,length:(count-1)*going,entry:Math.max(1.3,clear+.13)});
}
register('00','石灰岩折返梯',10,.28,1.10,1.20,'stone');
export function profile(key='00'){
 const p=profiles[key];if(!p)throw Error('未分配梯型 '+key);return p;
}
export function slot(parent,child,x,y,z,yaw=0,name){
 child.position.set(x,y,z);child.rotation.y=yaw;if(name)child.name=name;
 parent.add(child);return child;
}
export function flightPorts(root,p){
 mount(root,'in',[0,0,0],Z);mount(root,'out',[0,half,-p.length],[0,0,-1]);
 const path=[];
 for(let i=0;i<p.count-1;i++){
  const pt=[0,(i+1)*p.rise,-(i+.5)*p.going];path.push(pt);mount(root,'foot-'+(i+1),pt);
 }
 root.userData.profile=p;root.userData.treads=path;
}
export function landingPorts(root,p,straight=false){
 mount(root,'in',[straight?0:-p.w/2,0,0],Z);
 mount(root,'out',[straight?0:p.w/2,0,straight?-p.depth:0],straight?[0,0,-1]:Z);
 mount(root,'turn',[0,0,-p.depth/2]);mount(root,'bed',[0,0,-p.depth/2],[0,-1,0]);
 root.userData.profile=p;
}
export function joinPorts(root,p,upper){
 mount(root,'flight',[0,0,0],[0,0,-1]);mount(root,'deck',[0,0,p.entry],Z);
 for(const s of both)mount(root,'joint-'+s,[s*p.rail,p.hand,0],Z);
 root.userData.upper=upper;
}
// 沿剖面锯出连续台阶，梯底一次收坡。前端有水平支座，避免尖脚悬空。
export function saw(p,cap,belly){
 const path=[];
 for(let i=0;i<p.count-1;i++)path.push([-i*p.going,(i+1)*p.rise-cap],[-(i+1)*p.going,(i+1)*p.rise-cap]);
 path.push([-p.length,half-belly],[-Math.min(.39,p.going*1.25),0],[0,0]);
 return path;
}
export function stairsPath(p){
 const {w,length:L,depth:D,count:n,going:d,rise:r,entry:e}=p;
 const path=[],push=(x,y,z,yaw,phase)=>path.push({at:[x,y,z],yaw,phase});
 push(-w/2,0,e-.30,0,'approach');push(-w/2,0,d/2,0,'first');
 for(let i=1;i<n;i++)push(-w/2,i*r,-(i-.5)*d,0,'run-1');
 push(-w/2,half,-L-d/2,0,'landing');
 // 路径在同一平台上拐弯，角点走圆弧，无高度插值。
 for(let i=0;i<=10;i++){
  const a=i*PI/10;
  push(-w/2*cos(a),half,-L-.26-(D*.59-.26)*sin(a),-a,'turn');
 }
 push(w/2,half,-L+d/2*-1,-PI,'landing');
 for(let i=1;i<n;i++)push(w/2,half+i*r,-L+(i-.5)*d,-PI,'run-2');
 push(w/2,level,d/2,-PI,'last');push(w/2,level,e-.30,-PI,'leave');
 return path;
}
export function sawAssembly(p,{run,land,shoe,turnRail,slope,post,inner},options={}){
 const {w,length:L,entry:E,rail:R}=p,root=group('stair-'+p.key);
 const {rails=true,ends=true}=options;
 const {lower=false,upper=false,back=false,entrance=false,exit=false}=options.walls??{};
 const sides={lower,upper,back,entrance,exit};
 const a=slot(root,group('lower'),-w/2,0,0);
 const mid=slot(root,group('platform'),0,half,-L);
 const b=slot(root,group('upper'),w/2,half,-L,PI);
 const lo=slot(root,group('entrance'),-w/2,0,0);
 const hi=slot(root,group('exit'),w/2,level,0);
 // 两端收口均往 +Z 伸。上跑在局部坐标内仍向 -Z。
 for(const [f,index] of [[a,0],[b,1]])f.add(run(index));
 mid.add(land());
 if(ends){lo.add(shoe(false));hi.add(shoe(true))}
 if(rails){
  // 上跑已经转了半圈，负 X 仍指向临墙的外侧。只撤临墙段，内弯和受力件独立。
  for(const f of [a,b])for(const s of both){
   if(s===-1&&(f===a?lower:upper))continue;
   slot(f,slope(s),s*R,0,0,0,'guard-'+s);
  }
  if(!(lower&&upper&&back))mid.add(turnRail(sides));
  if(inner)mid.add(inner());
  if(ends)for(const [f,top] of [[lo,false],[hi,true]])for(const s of both){
   if(top?s===1&&exit:s===-1&&entrance)continue;
   slot(f,post(top,s),s*R,0,0,0,'terminal-'+s);
  }
 }
 mount(root,'lower-in',[-w/2,0,E],Z);mount(root,'upper-out',[w/2,level,E],Z);
 root.userData={profile:p,route:stairsPath(p),rails,ends,walls:sides};
 return root;
}
