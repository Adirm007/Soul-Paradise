// 以弧长定位草带。坡度跟随实际支撑点，弧两端各保留一处连接点。
// 层孔菌贴直立木面，睡莲的缩放只影响露水面部分和横向范围。
import {Pen,group,port,unit,add,sub,up,offset,scale} from './builder.mjs';
import {rand,range,clamp} from './pixel.mjs';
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
export function buildHerb(id,letter,k,opt){
  const form=forms[id];if(!form)throw Error('未登记的植株');
  const border=letter==='B',water=id===12,wood=id===17,flat=border&&k===3,dry=border&&k===4,young=!border&&k===4;
  const {grade:[gx,gz],far,variant}=opt,length=border?lengths[k]:0,bend=border?opt.bend:0,width=widths[k];
  const r=rand(id*9479+k*311+variant*457+(border?391:0)),root=group('herb');
  const growth=new Pen(),details=new Pen(),span=id===13||id===17||id===18?.143:water?.255:.218;
  const count=border?[0,id===13?10:id===17||id===18?8:6,3,5,3][k]:[0,1,wood||water?2:3,wood?6:water?4:5,1][k];
  const baseDepth=water?opt.bedDepth+(border?(Math.abs(gx)*(length/2+.07)+Math.abs(gz)*(length*.29+.24)):.34*(Math.abs(gx)+Math.abs(gz))):0;
  const mount=(s,v)=>{
    const q=curve(s,v,bend,length);
    q[1]=q[0]*gx+q[2]*gz;
    return q;
  };
  if(border){
    for(const t of [-1,1]){
      const c=bend*t*.5,dx=t*Math.cos(c),dz=t*Math.sin(c);
      const q=mount(t*length/2,0);
      if(water)q[1]=0;
      port(root,t===1?'end':'start',q,unit([dx,water?0:gx*dx+gz*dz,dz]),{halfWidth:width});
    }
  }
  const waterClamp=(q)=>baseDepth-q[0]*gx-q[2]*gz;
  for(let rank=0;rank<count;rank++){
    const p=new Pen(),f=new Pen(),one=count===1,thin=!one||far;
    const phi=rank*2.39996+r(-.15,.15),d=one?0:span*(k===2?1.31:1.085)*r(.76,1.15);
    const marginL=k===1?.183:k===2?.122:.15;
    const marginR=flat?(water||wood?.247:[9,10,11].includes(id)?.482:.362):marginL;
    const along=border?clamp((rank+r(-.156,.156))/(count-1)):0;
    const s=border?-length/2+marginL+along*(length-marginL-marginR):Math.cos(phi)*d;
    const v=wood?0:border?width*r(-.28,.28):Math.sin(phi)*d;
    const yo=wood?(border?r(.01,.17):one?0:rank*.089):0;
    const a=wood?0:border&&k===2?r(1.1,1.9):id===9&&one?1.555:r(-.7,1.4)+(one?0:phi);
    const size=border?r(.708,.947)*(flat?.92:1):one?young?.481:1:k===2?r(.61,.813):rank===0?1.13:r(.762,1.031);
    form({p,f,r,a,rank,thin,young,dry,pressed:flat,far});
    const base=mount(s,v),D=water?waterClamp(base):0;
    const anchor=water?[base[0],-D,base[2]]:[base[0],base[1]+yo,base[2]];
    // 菌盖随木面弯曲，支点法向沿弧的横截面。直立方向始终是 +Y。
    const a0=bend?s*bend/length:0;
    port(root,'root'+rank,anchor,wood?[-Math.sin(a0),0,Math.cos(a0)]:unit([-gx,1,-gz]),
      {surface:wood?'timber':water?'bed':'ground',s,v,yo});
    const warp=(x,y,z)=>{
      const above=water?Math.max(0,y):y;
      const press=flat?(water?.55:wood?.41:.28):1;
      const lean=flat?wood?.24:water?.36:.667:dry?.156:0;
      const ahead=(x*size+Math.max(0,above)*size*lean);
      let across=z*size;
      let u=s+ahead;
      if(border){
        // 靠近两端收拢末梢。根点保持原弧长，避让线在实际截面之外。
        const dx=ahead>0?length*.5-s:length*.5+s;
        const u0=ahead/dx;
        u=s+ahead/Math.sqrt(1+u0*u0);
        if(!wood){
          const dz=across>0?width-v:width+v;
          across=dz*Math.tanh(across*(k===2?.617:1)/dz);
        }else across=width*Math.tanh(across/width);
      }
      const q=mount(u,v+across);
      if(water)q[1]=y<0?y*D/.31:y*size*press;
      else q[1]+=yo+y*size*press;
      return q;
    };
    transform(p,growth,warp,dry);transform(f,details,warp,dry);
  }
  if(growth.parts.size)growth.attach(group('growth',root),'growth');
  if(details.parts.size)details.attach(group('detail',root),'detail');
  root.userData={id,count,length,halfWidth:border?width:0,bend,grade:[gx,gz],baseDepth,attach:wood?'bark':water?'pond':'soil'};
  return root;
}
