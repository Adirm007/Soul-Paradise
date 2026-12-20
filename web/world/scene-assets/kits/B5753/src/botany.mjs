// 植物共用的折面叶、穗轴、花被和分枝。沿叶脊展开，宽度由各个叶序定义。
import {TAU,range,clamp,lerp} from './pixel.mjs';
import {add,sub,scale,unit,cross,dot,at,offset,radial,up,color,lerpColor,plusY,rail,leaf,pick,clod} from './builder.mjs';
export const O=[0,0,0],X=[1,0,0],Z=[0,0,1],pi=Math.PI;
export const stalk=(p,path,r,col,tip=.42,n=4)=>rail(p,path,path.map((q,i)=>r*lerp(1,tip,i/(path.length-1))),col,
  'chalk',n,{base:false,tip:true,u:.09,v:1});
export const span=(pt,angle,len,h)=>add(pt,radial(angle,len,h));
export const curved=(a,b,c,t)=>at(at(a,b,t),at(b,c,t),t);
export function blade(p,path,widths,dir,c,opt={}){
  const {mat='leaf',fold=.27,twist=0,asym=.08,shade=.63}=opt;
  const n=path.length-1;
  const rows=path.map((pt,i)=>{
    const t=i/n,w=widths[i],a=typeof dir==='number'?radial(dir+pi/2+twist*t):dir;
    const forward=unit(sub(path[Math.min(i+1,n)],path[Math.max(i-1,0)]));
    const axis=unit(cross(forward,a)),base=c.isColor?c:color(c);
    const k=Math.sin(t*pi);
    const l=offset(offset(pt,a,-w*(1+asym*k)),axis,fold*w),r=offset(offset(pt,a,w*(1-asym*k)),axis,(fold-.09)*w);
    const mid=opt.rib?offset(pt,axis,opt.rib*w):pt;
    const tint=opt.tones?.[i]??color(base,lerp(shade,1.33,Math.min(1,t*1.4)));
    return {points:[l,mid,r],tones:[color(tint,.84),color(tint,1.1),color(tint,.72)],v:t};
  });
  for(let j=0;j<n;j++){
    const a=rows[j],b=rows[j+1];
    for(let i=0;i<2;i++){
      const u=.5*i,v=u+.5,A=a.points[i],B=b.points[i],C=b.points[i+1],D=a.points[i+1];
      if(widths[j+1]===0)p.face(mat,[A,B,D],[a.tones[i],b.tones[1],a.tones[i+1]],[[u,a.v],[.5,b.v],[v,a.v]]);
      else if(widths[j]===0)p.face(mat,[A,B,C],[a.tones[1],b.tones[i],b.tones[i+1]],[[.5,a.v],[u,b.v],[v,b.v]]);
      else p.face(mat,[A,B,C,D],[a.tones[i],b.tones[i],b.tones[i+1],a.tones[i+1]],[[u,a.v],[u,b.v],[v,b.v],[v,a.v]]);
    }
  }
  return rows;
}
export function spear(p,b,a,w,out,h,tip,c,twist=0,bent=.57){
  const down=tip<0;
  const crown=down?1.06:.81;
  const path=range(8,i=>{
    const t=i/7,u=t*t;
    const x=out*(.17*t+(down?1.19:.83)*u+(bent-.57)*t*(1-t));
    const y=down?h*(2.048*t-.94*u)-(.108*h-tip)*t**5:h*t*(1.38-.38*t)+tip*u;
    return span(b,a,x,y);
  });
  return blade(p,path,[.32,.66,.91,1,.87,.69,.4,0].map(x=>x*w),a,c,{twist,fold:.32,shade:.47});
}
export function saw(p,base,tip,w,c,r,n=4){
  const a=Math.atan2(tip[0]-base[0],tip[2]-base[2]),l=[],path=[];
  for(let j=0;j<=n*2;j++){
    const t=j/(2*n),m=Math.sin(pi*t),q=plusY(at(base,tip,t),m*w*.57);
    path.push(span(q,a+pi*.5,r(-.06,.06)*w*m,0));
    l.push(j===0||j===n*2?0:w*m*(j%2?1.15:.74));
  }
  blade(p,path,l,a,c,{fold:-.18,twist:.21,asym:.14});
}
// 旋转体支持中空的口、实心花托和自由变形的裙边。每圈给出半径、高度、颜色。
export function whorl(p,b,seq,m,n=9,modulate=()=>[1,0],caps='both',phase=0){
  const arr=seq.map(([radius,y,c],j)=>range(n,i=>{
    const a=phase+TAU*i/n,[dr,dy]=modulate(a,j);
    return span(b,a,radius*dr,y+dy);
  }));
  for(let k=1;k<arr.length;k++)for(let i=0;i<n;i++){
    const j=(i+1)%n,u=i/n,v=(i+1)/n,prev=(k-1)/(arr.length-1),t=k/(arr.length-1);
    const A=arr[k-1],B=arr[k],a=seq[k-1][2],d=seq[k][2];
    p.quad(A[i],A[j],B[j],B[i],[a,a,d,d],m,[[u,prev],[v,prev],[v,t],[u,t]]);
  }
  for(const [i,cover] of [[0,'bottom'],[seq.length-1,'top']]){
    if(caps!=='both'&&cover!==caps)continue;
    for(let j=0;j<n;j++){
      const k=(j+1)%n,ids=i?[j,k]:[k,j];
      p.tri(plusY(b,seq[i][1]),arr[i][ids[0]],arr[i][ids[1]],seq[i][2],m);
    }
  }
  return arr;
}
export function plume(p,pt,dir,w,n,r,c,skew=0){
  const end=add(pt,dir),side=unit(cross(unit(dir),Math.abs(unit(dir)[0])>.88?Z:X));
  const second=unit(cross(dir,side));
  for(let j=0;j<n;j++){
    const t=j/n,z=t*.87,angle=j*2.4,m=w*(.34+.76*Math.sin((t+.11)*pi))*(1-.13*t);
    const o=at(pt,end,z),h=at(pt,end,Math.min(t+.27,1));
    const tip=offset(offset(h,side,Math.cos(angle)*m),second,(Math.sin(angle)+skew)*m);
    leaf(p,o,tip,w*r(.105,.29),color(c,r(.66,1.37)),side,.33,'petal');
  }
  stalk(p,[pt,end],w*.061,c,.24,3);
}
export function pinHead(p,o,s,r,c,mat='chalk'){
  clod(p,o,[s,s*.94,s],c,r,{n:5,rough:.075,mat,profile:[[-1,.41],[.16,1],[.84,.61]]});
}
