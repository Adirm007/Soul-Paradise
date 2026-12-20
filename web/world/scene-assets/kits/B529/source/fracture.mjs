// 墙芯碎料。用不等大的石籽切分断口，不在破面上重复整行块石。
import {rng,mix,lerp,clamp} from '../surface.mjs';
import {mid,span,rect} from './mesh.mjs';
import {red,rolling,dressed,chip} from './blocks.mjs';

export function clip(p,value){
  const out=[];
  for(let i=0;i<p.length;i++){
    const a=p.at(i-1),b=p[i];
    const va=value(a),vb=value(b);
    if((va<0)!==(vb<0)){
      const q=lerp(a,b,va/(va-vb));
      if(Math.hypot(q[0]-a[0],q[1]-a[1])>1e-6&&Math.hypot(q[0]-b[0],q[1]-b[1])>1e-6)out.push(q);
    }
    if(vb>=-1e-8)out.push(b);
  }
  return out;
}
export function sound(p){
  if(p.length<3||span(p,0)<.012||span(p,1)<.014)return false;
  let area=0;
  for(let i=0;i<p.length;i++)area+=p[i][1]*p.at(i-1)[0]-p[i][0]*p.at(i-1)[1];
  return area>.001;
}
export function aggregate(o,c,f,p,k,{h=.024,z=0,ink=.91,size=.107}={}){
  if(!sound(p))return;
  const random=rng(k,136);
  const w=span(p,0),d=span(p,1),l=Math.min(...p.map(q=>q[0])),b=Math.min(...p.map(q=>q[1]));
  const count=clamp(Math.floor(w*d/(size*size)),1,26),centers=[];
  for(let i=0;i<count;i++){
    let best,score=-1;
    for(let r=0;r<3;r++){
      const x=random()*w+l,y=random()*d+b;
      const dist=centers.reduce((s,a)=>Math.min(s,(x-a[0])**2+(y-a[1])**2),10);
      if(dist>score){best=[x,y];score=dist;}
    }
    centers.push(best);
  }
  for(const pt of centers){
    let cell=p;
    for(const other of centers){
      if(pt===other)continue;
      const dx=other[0]-pt[0],dy=other[1]-pt[1],mx=pt[0]+dx/2,my=pt[1]+dy/2;
      cell=clip(cell,([x,y])=>(mx-x)*dx+(my-y)*dy);
      if(cell.length<3)break;
    }
    if(!sound(cell))continue;
    const id=rolling(k,centers.indexOf(pt));
    const tile=random()<.48?c.mat.face+id%8:c.mat.heart;
    const center=mid(cell);
    const shrink=.08+random()*.07;
    const face=cell.map(v=>lerp(v,center,shrink));
    o.relief(f,face,tile,{k:id,h:h*(.45+random()*.55),z,bevel:.012,
      random:h*.24,ink:ink*(.76+.53*random())});
  }
}

// 外皮崩裂后露出的双层砖或两侧大料，落在小料和砂浆两边。
export function reveal(o,c,f,width,length,k,{vertical=false,h=.06}={}){
  const {kind,mat}=c;
  const region=(u,v,s,t)=>vertical?rect(v,u,t,s):rect(u,v,s,t);
  const id=rolling(k,7);
  const rand=rng(k,9),half=width/2;
  if(kind===red){
    for(let j=0;j<2;j++){
      const n=length>.30?2:1;
      const cuts=n===1?[0,length]:[0,length*mix(.33,.65,rand()),length];
      for(let a=1;a<=n;a++){
        const key=id+11*j+5*a;
        const pos=region(cuts[a-1],(j-1)*half,cuts[a],j*half);
        dressed(o,f,pos,mat.foot+key%8,key,{h:h*(.38+.6*rand()),gap:.005,chip:.031,hard:true,
          bevel:.018,random:h*.26,ink:.92+rand()*.19});
      }
    }
  }else{
    aggregate(o,c,f,region(0,-.089,length,.089),k,{h:h*.76,ink:.93,size:.085});
    for(const dir of [-1,1]){
      const left=dir<0?-half:.088,right=dir<0?-.088:half;
      const rate=rand();
      const cuts=length>.162&&rate>.52?[0,length*(.27+.46*rand()),length]:[0,length];
      for(let i=1;i<cuts.length;i++){
        const id2=id+dir*11+i;
        const pos=region(cuts[i-1],left,cuts[i],right);
        dressed(o,f,pos,mat.face+id2%8,id2,{h:h*(.44+rand()*.56),hard:true,
          bevel:.014,chip:.032,random:.014,gap:.004,ink:.91+rand()*.17});
      }
    }
  }
}
// 破块的尖角朝不同方向，最大块靠近断口肩部。底部沉进墙心。
export function shard(o,c,f,x,y,w,d,h,angle,k){
  const r=rng(k,63),brick=c.kind===red,cs=Math.cos(angle),sn=Math.sin(angle);
  const pts=brick?chip(rect(-w/2,-d/2,w/2,d/2),k,.02):
    [[-.5,-.28],[-.18,-.5],[.33,-.44],[.5,.09],[.12,.47],[-.38,.36]].map(([u,v])=>[u*w,v*d]);
  const dx=(r()-.5)*.32*w,dy=(r()-.5)*.23*d;
  const loc=(u,v,z)=>[x+u*cs-v*sn,y+u*sn+v*cs,z];
  const lower=pts.map(([u,v])=>loc(u,v,-.004));
  const angleX=(r()-.5)*1.06,angleY=(r()-.5)*.52,ar=brick?.86:.56+r()*.23;
  const raised=pts.map(([u,v])=>loc(u*ar+dx,v*ar+dy,h*(1+angleX*u/w+angleY*v/d)));
  const tile=c.mat.face+k%8;
  o.ring(f,lower,raised,brick?c.mat.foot+k%8:tile,.96,k);
  o.patch(f,raised,tile,1.09,k);
}
