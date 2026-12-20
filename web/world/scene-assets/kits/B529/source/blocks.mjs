import {clamp,hash,lerp,mix,rng} from '../surface.mjs';
import {mid,rect,span,tint} from './mesh.mjs';
import {H,SILL,TOE} from './profile.mjs';

export const rough='02',red='05',lime='06';
const levels={
  '02':[0,.18,.48,.9,1.154,1.51,1.916,2.20,2.487,2.70],
  '05':Array.from({length:16},(_,i)=>i*.18),
  '06':[0,.18,.50,.82,.90,1.222,1.548,1.875,2.2,2.548,2.7]
};
export function courses(kind,a=0,b=H){
  const y=levels[kind],r=[];
  for(let i=1;i<y.length;i++){
    const bottom=Math.max(a,y[i-1]),top=Math.min(b,y[i]);
    if(top-bottom>1e-5)r.push({bottom,top,index:i-1});
  }
  return r;
}
export const layer=y=>y<TOE-1e-5?1:y<SILL-1e-5?2:3;
export const rolling=(k,n=0)=>Math.floor(hash(k,n)*2147483647);
export function gap(kind){return kind===rough?.006:kind===red?.006:.004;}
export function edges(kind,l,r,row,k,spacing,shift){
  if(r-l<.16)return [l,r];
  const a=[l],rand=rng(k,row,160);
  if(kind===rough&&!spacing){
    const n=Math.max(1,Math.round((r-l)/(.40+.16*rand())));
    let sum=0;
    const parts=Array.from({length:n},()=>sum+=.65+.80*rand());
    for(let j=0;j<n-1;j++)a.push(mix(l,r,parts[j]/sum));
  }else{
    const step=spacing??(kind===red?(row%2?.36:.18):.62);
    const phase=shift??(kind===red?(row%4===1?.25:row%4===3?.75:0):(row%2?.5:0));
    for(let x=l+phase*step;x<r-.35*step;x+=step)
      if(x-l>=step*.35-1e-5)a.push(x);
  }
  a.push(r);
  return a;
}
// 在原有四角上分出八个断口。退让量随边长缩小，窄封边不会翻面。
export function chip(p,k,size=.023){
  const r=rng(k,776);
  const cut=(a,b)=>lerp(a,b,clamp((.28+r()*.96)*size/(Math.hypot(a[0]-b[0],a[1]-b[1])||1),.005,.32));
  return p.flatMap((a,i)=>[cut(a,p.at(i-1)),cut(a,p[(i+1)%p.length])]);
}
export function dressed(o,f,p,tile,k,opts={}){
  const center=mid(p),width=span(p,0),height=span(p,1);
  const space=opts.gap??.005;
  const cut=opts.chip??.014;
  const foot=p.map(([x,y])=>[x+(center[0]-x)*clamp(2*space/width,0,.38),
    y+(center[1]-y)*clamp(2*space/height,0,.38)]);
  const q=!cut||o.far&&!opts.hard?foot:chip(foot,k,cut);
  o.relief(f,q,tile,{k,...opts});
}
export function stone(o,f,c,p,k,opts={}){
  const {kind,mat}=c;
  const r=rng(k,9),y=mid(p)[1];
  const isRock=kind===rough,isBrick=kind===red;
  const end=opts.end,base=opts.base??y<.51;
  const header=opts.header??(isBrick&&span(p,0)<.249);
  const fired=header&&(end||r()<.47);
  const tide=base||isRock&&y<.77&&r()<.42;
  const special=opts.fossil&&!isBrick;
  const tile=opts.tile??(special?mat.mark:(isBrick?fired: tide)?mat.foot+Math.floor(8*r()):mat.face+Math.floor(8*r()));
  let h=opts.h??(.021+r()*(isRock?.018:isBrick?.009:.006));
  const chroma=isRock?[1,.98,.99]:isBrick?[1,1.01,1.02]:[1,.99,.98];
  let value=(isRock?.85+.34*r():isBrick?.85+.31*r():.91+.17*r());
  if(y<.19)value*=.78;
  if(isRock&&tide)value*=.9;
  if(opts.quoin)value*=isBrick?1.08:1.12;
  const ink=opts.ink??tint(chroma,value);
  dressed(o,f,p,tile,k,{h,ink,center:special,gap:opts.gap??gap(kind),
    bevel:isRock?.019:isBrick?.009:.010,chip:isRock?.039:isBrick?.011:.012,
    random:isRock?.005:.001,...opts});
}
function buckle(x,i,k,l,r){
  if([0,1,3,7,9].includes(i))return 0;
  const phase=clamp((x-l)/(r-l),0,1);
  return mix(hash(i,k,44)-.5,hash(i,k,55)-.5,phase)*.074;
}
// 各层压缝，粗石使用斜卧灰床和局部薄垫石，红砖交替顺丁，灰岩对齐细凿缝。
export function facing(o,f,c,l,r,b,t,k,params={}){
  const {kind}=c;
  if(r-l<.01||t-b<.001)return;
  const series=courses(kind,b,t);
  for(const {bottom:y,top:v,index:i} of series){
    const rock=kind===rough,brick=kind===red;
    const line=edges(kind,l,r,i,k,params.pitch,params.phase);
    const jig=(j,yy)=>j===0||j===line.length-1?0:rock?(hash(k,i,yy,j)-.5)*.061:0;
    const pt=(j,upper)=>{
      const x=line[j]+jig(j,upper?1:0);
      const yy=upper?v:y;
      return [x,yy+(rock&&yy>b+.0001&&yy<t-.0001?buckle(x,i+Number(upper),k,l,r):0)];
    };
    for(let j=1;j<line.length;j++){
      const a=pt(j-1,false),d=pt(j-1,true),b0=pt(j,false),e=pt(j,true);
      const id=rolling(rolling(k,i),j);
      const w=b0[0]-a[0],h=v-y;
      const p=[a,b0,e,d],quoin=params.quoin?.(j,line.length,i)??false;
      const opts={quoin,header:brick&&!(i%2)};
      if(quoin){
        Object.assign(opts,{h:brick?.036:.039,chip:rock?.021:.009,bevel:rock?.014:.009});
        if(brick&&(!(i%2)||w<.21))opts.tile=c.mat.foot+id%8;
      }
      if(params.visit?.(p,id,i,j,opts)===false)continue;
      if(rock&&h>.285&&w>.244&&!quoin&&hash(id,41)<.31){
        const d0=.56+.2*hash(id,42),d1=.52+.25*hash(id,43);
        const m=lerp(a,d,d0),n=lerp(b0,e,d1);
        stone(o,f,c,[a,b0,n,m],id,opts);
        if(w>.49&&hash(id,44)<.64){
          const q=lerp(m,n,.37),s=lerp(d,e,.52);
          stone(o,f,c,[m,q,s,d],id+3,{...opts,h:.017});
          stone(o,f,c,[q,n,e,s],id+6,{...opts,h:.024});
        }else stone(o,f,c,[m,n,e,d],id+3,{...opts,h:.021});
      }else{
        const fossil=!o.fossil&&!brick&&!quoin&&w>.4&&h>.306&&y>.56&&hash(id,81)<.026;
        if(fossil)o.fossil=true;
        stone(o,f,c,p,id,{fossil,...opts});
      }
    }
  }
}
// 灰床按格分幅，防止长段纵向纹理被拉长。
export function bed(o,f,l,r,b,t,tile,k,ink=.84,z=0){
  if(t-b<.0001||r-l<.0001)return;
  const nx=Math.ceil(r-l-1e-6),ny=Math.ceil(t-b-1e-6);
  for(let i=0;i<nx;i++)for(let j=0;j<ny;j++){
    o.patch(f,rect(mix(l,r,i/nx),mix(b,t,j/ny),mix(l,r,(i+1)/nx),mix(b,t,(j+1)/ny)),
      tile,ink,rolling(k,i*97+j),z);
  }
}
// 墙心小料。双皮红砖在顶面一顺一丁穿插，剥蚀的石墙露出不规则楔片。
export function fill(o,f,c,l,r,b,t,k,{z=0,h=.014,ink=.84,hard=false,cap=false}={}){
  const {kind,mat}=c;
  const n=kind===red?2:Math.max(2,Math.round((t-b)/.108));
  for(let j=0;j<n;j++){
    const y0=mix(b,t,j/n),y1=mix(b,t,(j+1)/n);
    const cuts=edges(kind,l,r,j,k,kind===red?.32:kind===lime?.225:.156,j%2?.48:0);
    for(let i=1;i<cuts.length;i++){
      const a=cuts[i-1],d=cuts[i];
      const id=rolling(k,67*j+i);
      let tile=cap&&kind!==rough?mat.cap:mat.heart;
      if(kind===red)tile=(i+j)%3===0?mat.foot+(id%8):mat.face+(id%8);
      else if(hash(id,84)<.48)tile=mat.face+id%8;
      const p=rect(a,y0,d,y1);
      const tilt=kind===rough?.035:0;
      if(i>1)p[3][0]+=tilt*(hash(k,j,i)-.5);
      if(i<cuts.length-1)p[2][0]+=tilt*(hash(k,j,i+1)-.5);
      const v=.73+.49*hash(k,j,i,9);
      dressed(o,f,p,tile,id,{z,h:h*(.62+.38*hash(id,84)),ink:ink*v,hard,gap:.004,
        chip:kind===rough?.022:.007,bevel:.008});
    }
  }
}
