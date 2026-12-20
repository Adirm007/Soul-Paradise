// WAL-01A。正面 +Z，长向 +X，根在中心线底面。所有长度均由同一纵剖面生成。
import {Build,group,S,X,Y,Z,mul,add,lerp,tone,clamp} from './geom.mjs';
import {tile} from './materials.mjs';
const {min,max,abs,floor,PI,sin,cos}=Math;
const oak=[.43,.405,.528];
export const grid=.5,foot=.18,shoulder=2.56,height=2.76,postR=.232;
export const tiers=[
 // 层、下沿、上沿、半厚、材质、线性染色。半厚变化的台阶只取露出的水平面。
 ['base',0,.134,.156,'schist',.81],
 ['base',.134,foot,.166,'rock',1.09],
 ['frame',foot,.248,.147,'oak',tone(oak,.71)],
 ['frame',.248,.306,.14,'oak',tone(oak,1.18)],
 ['frame',.306,.813,.11,'plaster',.87],
 ['frame',.813,.855,.135,'oak',tone(oak,.8)],
 ['frame',.855,.953,.153,'oak',tone(oak,1.2)],
 ['frame',.953,2.345,.11,'plaster',1.03],
 ['frame',2.345,2.49,.149,'oak',tone(oak,1.15)],
 ['frame',2.49,shoulder,.161,'oak',tone(oak,.74)],
 ['head',shoulder,2.611,.18,'oak',tone(oak,1.28)],
 ['head',2.611,2.699,.21,'oak',tone(oak,.82)],
 ['head',2.699,2.737,.228,'oak',tone(oak,1.47)],
 ['head',2.737,height,.216,'oak',tone(oak,.7)]
];
export const wallProfile={step:grid,baseHeight:foot,bodyHeight:shoulder,top:height,postHalf:postR,
  halfDepth:tiers.map(([,y0,y1,d])=>[y0,y1,d]),normal:[0,0,1],cut:['full','frame','base']};

const standard=[[0,0],[1,0],[1,1],[0,1]];
function mapping(tex,w,h,seed){
  const r=tile(tex);
  const u=clamp(w*96/r.w,.08,1),v=clamp(h*96/r.h,.055,1);
  const x=abs(sin(31.113*seed))*(1-u),y=abs(cos(13.271*seed))*(1-v);
  return standard.map(([a,b])=>[x+u*a,y+v*b]);
}
function wallFace(b,x0,x1,s,band,k,seed,front){
  const [,a,d,r,id,c]=band;
  const L=x1-x0;
  let n=id==='plaster'?max(1,Math.round(L)):1;
  for(let i=0;i<n;i++){
    const l=x0+L*i/n,h=x0+L*(i+1)/n;
    const T=id==='plaster'?'plaster'+((seed*3+i+front+k+seed)%3):id;
    const t=seed*11+i*31+front*3+k;
    let st=mapping(T,h-l,d-a,t);
    if(id==='plaster'){
      const fraction=h-l<.68?.5:1,left=fraction===1?0:t%2?.5:0;
      const y0=a>.81?.025:.72,y1=a>.81?.717:.997;
      st=standard.map(([u,v])=>[left+fraction*u,y0+v*(y1-y0)]);
    }
    b.face(T,[[l,d,s*r],[h,d,s*r],[h,a,s*r],[l,a,s*r]],
      j=>tone(c,id==='plaster'?(j<2?.88:1):1),st,[0,0,s]);
  }
}
function ledge(b,tex,l,h,y,z0,z1,c,up=true) {
  const mat=tex==='plaster'?'travertine':tex;
  b.face(mat,[[l,y,z0],[h,y,z0],[h,y,z1],[l,y,z1]],c,
    mapping(mat,h-l,abs(z1-z0),b.seed++),[0,up?1:-1,0]);
}
export function endFace(b,x,side,band){
  const [,y0,y1,r,id,c]=band;
  const tex=id==='oak'?'end':id==='plaster'?'plaster1':id;
  b.face(tex,[[x,y1,-r],[x,y1,r],[x,y0,r],[x,y0,-r]],tone(c,.81),
    mapping(tex,r*2,y1-y0,b.seed++),[side,0,0]);
}
export function frameBuffers(seed=0){
  return {base:new Build(35+seed),frame:new Build(177+seed),head:new Build(365+seed),
    floorLid:new Build(87+seed),frameLid:new Build(85+seed)};
}
// 同一层之间不做内部端面。临时剖顶只在切去上层时出现。
export function railSection(B,x0,x1,seed,{openA=false,openB=false,onlyHead=false,includeHead=true}={}){
  for(let i=0;i<tiers.length;i++){
    const band=tiers[i],[layer,a,d,r,id,c]=band;
    if((onlyHead&&layer!=='head')||(!includeHead&&layer==='head'))continue;
    const b=B[layer];
    const before=tiers[i-1],after=tiers[i+1];
    const lo=onlyHead&&a===shoulder?0:before?.[3]??0;
    const hi=!includeHead&&d===shoulder?0:after?.[3]??0;
    for(const s of S){
      wallFace(b,x0,x1,s,band,i,seed,s===1?0:1);
      if(lo<r&&lo!==0)ledge(b,id,x0,x1,a,s*lo,s*r,tone(c,.72),false);
      if(hi<r&&hi!==0)ledge(b,id,x0,x1,d,s*hi,s*r,tone(c,1.07),true);
    }
    if(!lo)ledge(b,id,x0,x1,a,-r,r,tone(c,.7),false);
    if(!hi)ledge(b,id,x0,x1,d,-r,r,tone(c,1.26));
    if(d===foot)ledge(B.floorLid,'rock',x0,x1,d,-hi,hi,1.02);
    if(d===shoulder&&includeHead)ledge(B.frameLid,'oak',x0,x1,d,-r,r,tone(oak,1.06));
    if(!openA)endFace(b,x0,-1,band);
    if(!openB)endFace(b,x1,1,band);
  }
}
function brad(b,x,y,z,s,amount=1){
  b.rod('iron',[x,y,z],[x,y,z+.009*s],.017*amount,1.07,7);
  b.rod('copper',[x,y,z+.009*s],[x,y,z+.012*s],.009*amount,1.38,6);
}
// 端头切平的斜撑。外侧榫口、榫钉与中央柱依次凸出抹灰面。
function brace(b,a,d,s,r=.057,k=1){
  const [x0,y0]=a,[x1,y1]=d;
  const l=Math.hypot(x1-x0,y1-y0);
  const tint=tone(oak,k);
  const p=(t,u,v)=>[x0+(x1-x0)*t+u*r,y0+(y1-y0)*t,s*v];
  const strip=(u,v,q,h,c,dir)=>{
    b.face('oak',[p(0,u,v),p(1,u,v),p(1,q,h),p(0,q,h)],tone(tint,c),
      mapping('oak',l,Math.hypot((u-q)*r,v-h),b.seed++),dir);
  };
  strip(-.84,.158,.84,.158,1,[0,0,s]);
  for(const f of S){
    strip(f,.145,f*.84,.158,1.56,[f,0,s]);
    strip(f,.108,f,.145,.72,[f,0,0]);
    const t=f<0?0:1;
    b.face('end',[p(t,-1,.108),p(t,-1,.145),p(t,-.84,.158),p(t,.84,.158),p(t,1,.145),p(t,1,.108)],
      tone(tint,.75),[[0,0],[0,.42],[.1,.5],[.9,.5],[1,.42],[1,0]],[0,f,0]);
  }
  for(const t of [.075,.925]){
    const [x,y,z]=p(t,0,.158);
    brad(b,x,y,z,s,.89);
  }
}
function bracket(b,x,s,sw=1){
  // 楼板外挑处的三层木托。底部让出一截斜切面，顶端托住主梁。
  b.beam('oak',[x,2.078,s*.122],[x,2.459,s*.19],.107*sw,.046,tone(oak,1.24));
  b.beam('oak',[x,2.397,s*.176],[x,2.526,s*.176],.133*sw,.075,tone(oak,1.1));
  b.box('oak',[x,2.535,s*.18],[.163*sw,.05,.085],tone(oak,1.56));
  b.box('iron',[x,2.425,s*.216],[.118*sw,.034,.008],.85);
  brad(b,x,2.422,.22*s,s,.91);
}
function timber(b,x,w,s,seed,i,count){
  const solid=w>=.75;
  const post=solid?.125:.098;
  b.beam('oak',[x,.26,s*.137],[x,2.486,s*.137],post,.071,tone(oak,.85+.07*((i+seed)%3)));
  if(solid){
    const orient=((i+seed)%2?1:-1)*s;
    if(count>1){
      // 双格相向大斜撑，翼面两侧不共用同一组斜线。
      brace(b,[x+orient*(w*.382),.953],[x-orient*(w*.381),2.345],s,.068,1.13);
    }else{
      for(const u of S)brace(b,[x+u*.084,1.247],[x+u*(w*.418),2.345],s,.056,1.13);
    }
    if((seed+i)%2===0){
      brace(b,[x-orient*.085,.306],[x-orient*w*.383,.813],s,.055,.93);
    }
  }else if(w>.37){
    const u=(seed%2?1:-1)*s;
    brace(b,[x+.039*u,1.516],[x+u*(w*.5-.06),2.345],s,.048,1.1);
  }
  // 立柱楔销与铸铁搭片，避开低处供痕迹贴附的抹灰面。
  for(const y of [.27,.897]){
    b.box('end',[x,y,s*.18],[post*.78,.054,.027],tone(oak,1.46));
    brad(b,x,y,s*.194,s);
  }
  if(solid){
    for(const u of S){
      const xd=x+u*.135;
      b.box('iron',[xd,.899,s*.159],[.123,.041,.014],1.02);
      brad(b,xd+u*.038,.899,s*.166,s,.79);
    }
  }
  bracket(b,x,s,solid?1:.82);
}
export function finishWall(root,B,cut='full'){
  const layers={};
  for(const [id,b] of Object.entries(B))if(b.idx.length)layers[id]=b.mesh(root,id);
  root.setCut=level=>{
    if(!wallProfile.cut.includes(level))throw RangeError('切层应为 full / frame / base');
    for(const [k,node] of Object.entries(layers)){
      node.visible=({base:true,frame:level!=='base',head:level==='full',floorLid:level==='base',frameLid:level==='frame'})[k];
    }
    root.userData.cut=level;
    return root;
  };
  return root.setCut(cut);
}
export function spanPorts(l){
  return {left:{p:[-l/2,0,0],n:[-1,0,0]},right:{p:[l/2,0,0],n:[1,0,0]}};
}
export function bay(length,opts={}){
  if(!Number.isFinite(length)||length<.25||length>2.00001)throw RangeError('墙段单节长度为 0.25 至 2');
  const name=opts.name??(length>1?'WAL_01A_2':length>=.75?'WAL_01A_1':'WAL_01A_3');
  const seed=opts.variant??2;
  const B=frameBuffers(seed);
  const root=group(name,spanPorts(length),{length,step:grid,wall:true});
  railSection(B,-length/2,length/2,seed,{openA:opts.openA,openB:opts.openB,includeHead:opts.crown??false});
  const count=length>=1.49?2:1,width=length/count;
  for(let i=0;i<count;i++){
    const x=-length/2+(i+.5)*width;
    for(const s of S)timber(B.frame,x,width,s,seed,i,count);
  }
  return finishWall(root,B,opts.cut);
}
export function WAL_01A_1(options={}){return bay(1,options)}
export function WAL_01A_2(options={}){return bay(2,options)}
export function WAL_01A_3(options={}){return bay(.5,options)}
export function WAL_01A_4({length=1,openA=false,openB=false,variant=2}={}){
  if(!Number.isFinite(length)||length<.25||length>2.00001)throw RangeError('墙顶压条长 0.25 至 2');
  const B=frameBuffers(variant);
  const ports=spanPorts(length);
  for(const end of Object.values(ports))end.p[1]=shoulder;
  const root=group('WAL_01A_4',{...ports,seat:[0,shoulder,0]},{length,step:grid,wall:true});
  railSection(B,-length/2,length/2,variant,{openA,openB,onlyHead:true});
  return finishWall(root,B);
}
