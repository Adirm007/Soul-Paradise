// 以弧长定位草带。坡度跟随实际支撑点，弧两端各保留一处连接点。
import {Pen,group,port,unit,add,sub,up,offset,scale} from './builder.mjs';
import {rand,range,clamp} from '../geo/pixel.mjs';
import {forms} from './herbs.mjs';
const lengths=[0,2,.68,1.22,.88],widths=[0,.335,.132,.297,.25];
export function curve(s,z,arc,length){
  if(!arc)return [s,0,z];
  const R=length/arc,a=s/R;
  return [(R-z)*Math.sin(a),0,R-(R-z)*Math.cos(a)];
}
function transform(src,out,warp,decay){
  for(const [id,q] of src.parts){
    if(!out.parts.has(id))out.parts.set(id,{pos:[],uv:[],rgb:[],ix:[]});
    const v=out.parts.get(id),base=v.pos.length/3;
    for(let i=0;i<q.pos.length;i+=3){
      const [x,y,z]=warp(q.pos[i],q.pos[i+1],q.pos[i+2]);
      v.pos.push(x,y,z);v.uv.push(q.uv[i/3*2],q.uv[i/3*2+1]);
      if(decay){
        const level=.35*q.rgb[i]+.52*q.rgb[i+1]+.13*q.rgb[i+2];
        v.rgb.push(level*1.12,level*.643,level*.327);
      }else v.rgb.push(q.rgb[i],q.rgb[i+1],q.rgb[i+2]);
    }
    for(const i of q.ix)v.ix.push(base+i);
  }
}
// 沿坡面重新投影全部根点。两头收窄避免拐弯时跨出控制半宽。
export function buildHerb(id,letter,k,opt){
 const form=forms[id],border=letter==='B',flat=border&&k===3,dry=border&&k===4,young=!border&&k===4;
 const {grade:[gx,gz],far,variant}=opt,length=border?lengths[k]:0,bend=border?opt.bend:0,width=widths[k];
 const r=rand(id*9479+k*311+variant*457+(border?391:0)),root=group('herb');
 const growth=new Pen(),details=new Pen(),span=id===23?.152:.177;
 const count=border?[0,id===23?8:6,3,5,3][k]:[0,1,3,5,1][k];
 const mount=(s,v)=>{const q=curve(s,v,bend,length);q[1]=q[0]*gx+q[2]*gz;return q;};
 if(border)for(const t of [-1,1]){
   const c=bend*t/2,dx=t*Math.cos(c),dz=t*Math.sin(c);
   port(root,t===1?'end':'start',mount(t*length/2,0),unit([dx,gx*dx+gz*dz,dz]),{halfWidth:width});
 }
 for(let rank=0;rank<count;rank++){
   const p=new Pen(),f=new Pen(),one=count===1;
   const phi=rank*2.39996+r(-.15,.15),d=one?0:span*(k===2?1.31:1.085)*r(.76,1.15);
   const margin=k===1?.183:k===2?.122:.15;
   const along=border?clamp((rank+r(-.156,.156))/(count-1)):0;
   const s=border?-length/2+margin+along*(length-2*margin-(flat?.156:0)):Math.cos(phi)*d;
   const v=border?width*r(-.28,.28):Math.sin(phi)*d;
   const a=r(-.7,1.4)+(one?0:phi);
   const size=border?r(.708,.947)*(flat?.92:1):one?young?.481:1:k===2?r(.61,.813):rank===0?1.13:r(.762,1.031);
   form({p,f,r,a,rank,thin:far||!one,young,dry,flat,far,exposed:opt.exposed});
   port(root,'root'+rank,mount(s,v),unit([-gx,1,-gz]),{surface:id===22?'reef':'ground',s,v});
   const warp=(x,y,z)=>{
     const press=flat?.26:dry?.56:1,lean=flat?.66:dry?.29:0;
     const ahead=(x*size+Math.max(0,y)*size*lean);
     let across=z*size,u=s+ahead;
     if(border){
       const dx=ahead>0?length*.5-s:length*.5+s,du=ahead/dx;
       u=s+ahead/Math.sqrt(1+du*du);
       const dz=across>0?width-v:width+v;
       across=dz*Math.tanh(across*(k===2?.617:1)/dz);
     }
     const q=mount(u,v+across);q[1]+=Math.max(0,y)*size*press;return q;
   };
   transform(p,growth,warp,dry);transform(f,details,warp,dry);
 }
 growth.attach(group('growth',root),'growth');
 if(details.parts.size)details.attach(group('detail',root),'detail');
 root.userData={id,count,length,halfWidth:border?width:0,bend,grade:[gx,gz],blocks:false,collision:'detail',attach:id===22?'reef':'soil',exposed:id===22&&opt.exposed};
 return root;
}
