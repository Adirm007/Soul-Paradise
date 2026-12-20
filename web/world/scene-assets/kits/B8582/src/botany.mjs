// 叶背由双面折片保留，轮廓直接切成几何，透明纹素不参与叶缘。
// 色阶为线性顶点色，叶脉及花瓣底图为 sRGB。
import {S,O,X,Y,Z,NY,TAU,add,mul,steps,rot,sub,len,unit,cross} from './kit.mjs';
import {PI,polarAt,tube,rock} from './common.mjs';
export const green=[.25,.63,.27],blue=[.26,.64,.61],lime=[.68,.89,.26],wine=[.74,.18,.27],
  pine=[.13,.39,.21],cream=[1.44,1.49,1.64],gold=[1.33,.68,.14],mauve=[.81,.38,1.04],dry=[.69,.43,.21];
export const plus=(p,a,r,y=0)=>polarAt(p,r,a,y);
export const ring=(count,fn,shift=0)=>{for(let j=0;j<count;j++)fn(shift+j*TAU/count,j);};
export function stem(k,pts,r,color=green,n=4,m='leaf'){
  tube(k,m,pts,r,color,n,Z);
}
export function seed(k,c,w,h,d,color,m='bloom',n=5,lean=0){
  const around=(a,r,y)=>add(c,[w*r*Math.cos(a)+y*lean,h*y,d*r*Math.sin(a)]);
  // 上下两圈都保留，近看能分辨腰部和种脐。
  for(let i=0;i<n;i++){
    const a=TAU*i/n,b=TAU*(i+1)/n,u=i/n,v=(i+1)/n;
    const A=around(a,.885,-.44),B=around(b,.885,-.44),C=around(b,.941,.36),D=around(a,.941,.36);
    k.face(m,[A,B,around(a,0,-1)],[[u,.36],[v,.36],[u,.05]],mul(color,.53));
    k.face(m,[A,D,C,B],[[u,.36],[u,.72],[v,.72],[v,.36]],color);
    k.face(m,[D,around(a,0,1),C],[[u,.72],[u,.97],[v,.72]],mul(color,1.33));
  }
}
// 从叶鞘往外展。折脊与侧面低点分开，真正的叶尖在末段闭合。
export function blade(k,p,a,reach,rise,width,tint=green,{bend=.064,curl=0,fold=.21,type='leaf',shape='oval',far=false,twist=0,thick=0}={}){
  const outline=shape==='spike'?[.53,.74,.53,.28]:shape==='sword'?[.46,.94,.84,.38]:
    shape==='heart'?[.25,1,.81,.46]:shape==='petal'?[.25,.69,.95,.88]:shape==='lobed'?[.32,.89,.53,1,.41]:
    shape==='pod'?[.25,.74,1,.88,.48]:[.21,.86,1,.66];
  const widths=far?[outline[0],.9]:outline;
  const N=widths.length;
  const center=u=>plus(p,a+twist*u,reach*u,rise*u+bend*4*u*(1-u)+curl*u**3);
  const line=widths.map((f,i)=>{
    const u=i/N,c=center(u),w=width*f;
    const pt=s=>plus(c,a+twist*u+PI/2,s*w,-w*fold+(s*twist*.33*w));
    return [pt(-1),c,pt(1)];
  });
  for(let j=0;j<N;j++){
    const u=j/N,v=(j+1)/N,t1=mul(tint,.59+.59*u),t2=mul(tint,.59+.59*v);
    for(const i of [0,1]){
      const L=line[j],R=line[j+1],c=i===0?.81:1.08;
      const q=R?[L[i],L[i+1],R[i+1],R[i]]:[L[i],L[i+1],center(1)];
      const uv=R?[[i*.5,u],[(i+1)*.5,u],[(i+1)*.5,v],[i*.5,v]]:[[i*.5,u],[(i+1)*.5,u],[.5,1]];
      const tones=R?[t1,t1,t2,t2]:[t1,t1,t2];
      k.face(type,q,uv,1,null,tones.map(t=>mul(t,c)));
      if(thick){
        const low=q.map(v=>add(v,Y,-thick));
        k.face(type,low.slice().reverse(),uv.slice().reverse(),mul(tint,.58));
        const e=i?1:0,f=R?(i?2:3):2;
        const side=[q[e],low[e],low[f],q[f]];
        k.face(type,side,[[0,u],[.1,u],[.1,v],[0,v]],mul(tint,.87));
      }
    }
  }
  return center(1);
}
export function head(k,p,r,tint=cream,lean=0,far=false,center=gold){
  // 倾倒后整朵花和花心绕同一花托转动。
  k.map(([x,y,z])=>add(p,[x*Math.cos(lean)+y*Math.sin(lean),y*Math.cos(lean)-x*Math.sin(lean),z]),()=>{
    ring(far?6:11,(a,i)=>blade(k,O,a,r*(i%2?.94:1),r*(i%2?.13:.08),r*.203,tint,
      {bend:r*.109,fold:.19,type:'bloom',shape:'petal',far:true}));
    seed(k,[0,.074*r,0],.342*r,.207*r,.342*r,center,'bloom',far?5:8);
    if(!far)ring(6,a=>seed(k,plus(O,a,r*.196,r*.248),.067*r,.054*r,.067*r,[1.19,.75,.13],'bloom',4));
  });
}
export function rosette(k,p,n,r,h,tint,far,form='oval',long=false){
  const q=far?Math.max(5,Math.round(n*.59)):n;
  for(let j=0;j<q;j++){
    const a=j*2.39996,u=(j+1)/q;
    blade(k,p,a,r*(1-.89*u)*k.random(.94,1.1),h*(.14+.96*u),r*(long?.128:.313)*(1-.52*u),
      mul(tint,k.random(.76,1.28)),{bend:h*.16,fold:long?.53:.25,shape:form,far,twist:k.random(-.21,.21),thick:far||long?0:.012});
  }
}
// 瓶草和杯菌共用的开口构造，外壁、唇边、内腔均为真面。
// 轮廓表由底向外再转入内侧，最后用凹底封住。口沿可起伏或偏心。
export function hollow(k,o,profile,n,angle,m='bloom'){
  const rings=profile.map(([y,r,offset,tint,wave=0],rank)=>steps(n,i=>{
    const a=TAU*i/n,dr=r*(1+.074*Math.sin(3*a+angle)+.052*Math.cos(5*a));
    return plus(plus(o,angle,offset),a,dr,y+wave*(.61*Math.sin(3*a+angle)+.3*Math.cos(7*a)));
  }));
  for(let j=1;j<rings.length;j++)for(let i=0;i<n;i++){
    const A=rings[j-1],B=rings[j],v=(i+1)%n,t=(j-1)/(rings.length-1),u=j/(rings.length-1);
    const c=profile[j-1][3],d=profile[j][3];
    k.face(m,[A[i],B[i],B[v],A[v]],[[i/n,t],[i/n,u],[(i+1)/n,u],[(i+1)/n,t]],c,null,[c,d,d,c]);
  }
  for(const j of [0,rings.length-1]){
    const q=rings[j],mid=q.reduce((a,b)=>add(a,b,1/n),O);
    for(let i=0;i<n;i++)k.face(m,[q[i],mid,q[(i+1)%n]],[[i/n,0],[.5,.5],[(i+1)/n,0]],profile[j][3],j===0?NY:Y);
  }
}
export function runners(k,p,h,r,color,far,side=1){
  const path=steps(far?9:23,i=>{
    const t=i/(far?8:22);return plus(p,side*t*TAU*2.14,r*(1-.36*t),h*t);
  });
  stem(k,path,.011,color,4);
  return path;
}
export function beanPod(k,p,sign=1,far=false){
  const pts=[p,add(p,[.038*sign,-.033,.009]),add(p,[.062*sign,-.119,.031]),add(p,[.062*sign,-.173,.027]),add(p,[.041*sign,-.221,.042])];
  stem(k,pts,[.006,.021,.028,.018,.003],lime,far?4:6);
  if(!far)for(let i=1;i<=3;i++)seed(k,add(pts[i],[0,0,.008]),.021,.024,.023,[.56,.93,.27],'leaf',5);
}
