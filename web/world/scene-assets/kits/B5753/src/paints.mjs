// 固定像素画笔。材质以名称缓存，网格以点色叠加种属、湿痕及接缝的结构明暗。
import * as T from '/three.module.js';
import {Paint,field,rand,ramp,mod,clamp,tint,TAU} from './pixel.mjs';
import {pigments} from './borrowed.mjs';
const recipes=new Map(),gpu=new Map(),surfaces=new Map();
export function register(key,draw,params={}){
  if(recipes.has(key))throw Error('材质重名 '+key);
  recipes.set(key,{draw,params});
}
function read([w,h,n,b]){
  const bytes=atob(b),p=new Paint(w,h);
  for(let i=0;i<w*h;i++){
    const j=n?3*bytes.charCodeAt(3*n+i):i*3;
    p.data.set([bytes.charCodeAt(j),bytes.charCodeAt(j+1),bytes.charCodeAt(j+2),255],i*4);
  }
  return p;
}
const style={
  rock:{data:'rock-rg',bump:.0038},iron:{data:'iron-hrm',metal:true,bump:.0027},
  copper:{data:'copper-hrm',metal:true,bump:.0027},
  timber:{data:'timber-rough',edge:true},end:{data:'end-rough',edge:true},
  'bog.mat.0':{data:'bog.mat.0-rough'},'oak.end':{edge:true},'oak.fan':{edge:true}
};
for(const [key,raw] of Object.entries(pigments))register(key,()=>read(raw),style[key]??{
  linear:/(-hrm|-rg|-rough)$/.test(key),edge:/^(timber|end)-/.test(key)
});
export const rawPaint=k=>{
  const r=recipes.get(k);
  if(!r)throw Error('找不到图案 '+k);
  return r.pixels??=r.draw();
};
export function texture(k){
  if(gpu.has(k))return gpu.get(k);
  const {data,w,h}=rawPaint(k),o=recipes.get(k).params;
  const map=new T.DataTexture(data,w,h,T.RGBAFormat,T.UnsignedByteType);
  map.name=k;map.colorSpace=o.linear?T.NoColorSpace:T.SRGBColorSpace;
  map.wrapS=map.wrapT=o.edge?T.ClampToEdgeWrapping:T.RepeatWrapping;
  map.generateMipmaps=true;map.minFilter=T.LinearMipmapLinearFilter;
  map.magFilter=T.NearestFilter;map.anisotropy=4;map.needsUpdate=true;
  gpu.set(k,map);return map;
}
export function material(k){
  if(surfaces.has(k))return surfaces.get(k);
  const o=recipes.get(k)?.params;
  if(!o||o.linear)throw Error('找不到表面 '+k);
  const data=o.data?texture(o.data):null;
  const m=new T.MeshStandardMaterial({name:k,vertexColors:true,map:texture(o.source??k),side:T.DoubleSide,
    roughness:o.rough??(data?1:.91),roughnessMap:data,metalness:o.metal?1:0,metalnessMap:o.metal?data:null,
    bumpMap:o.bump?data:null,bumpScale:o.bump??1,shadowSide:T.DoubleSide,envMapIntensity:o.env??.85,
    opacity:o.alpha??1,transparent:!!o.alpha,depthWrite:!o.alpha,alphaTest:o.cut??0,forceSinglePass:true});
  m.userData.order=o.order??0;
  surfaces.set(k,m);return m;
}
export const registered=()=>[...recipes.keys()].filter(k=>!recipes.get(k).params.source);
export const isLinear=k=>!!recipes.get(k)?.params.linear;
export const usedPaints=()=>[...gpu.keys()].sort();
export function disposePaints(){
  for(const m of surfaces.values())m.dispose();
  for(const t of gpu.values())t.dispose();
  surfaces.clear();gpu.clear();
}
function chalk(){
  const r=rand(7603),p=new Paint(32,32,'#f2efee');
  return p.flecks(r,28,4,2,ramp('fef8f0 d2d0d9 ebecf6 ffffff')).flecks(r,22,1.8,1,ramp('c9b4b3 ffffff e9edf8'));
}
function grit(){
  const r=rand(1187),a=ramp('5b4645 7c6056 a0795c b6976c c9ae82 e2cf95 f6dea3');
  return new Paint(48,48).fill((x,y)=>{
    const ridge=field(x/12,y/8,7,4,6),fine=field(x/2,y/1.5,21,24,32);
    return a[clamp(Math.round(1.1+ridge*2.7+fine*1.6),1,5)];
  }).flecks(r,33,2.2,1.4,[a[0],a[1],a[6]]).flecks(r,38,1,.85,[a[1],a[6]]);
}
function shoal(){
  const p=new Paint(48,48,'#564856'),r=rand(1176);
  const a=ramp('392e3a 65606a 837876 8d8481 ab9c84 c4ac86 737878');
  // 碎卵石下缘压暗，风化皮只占一侧。边界逐步退入同色底层。
  p.fill((x,y)=>tint(a[1],.81+.43*field(x/6,y/6,19,8,8)));
  for(let i=0;i<94;i++){
    const x=r(3,45),y=r(3,45),u=r(.65,2.98),v=u*r(.49,.91),c=a[~~r(1,7)];
    p.oval(x,y-.54,u+.48,v+.55,a[0],.82);p.oval(x,y,u,v,c);
    if(i%3!==0)p.dash(x-u*.48,y+.34*v,x+.3*u,y+.69*v,tint(c,1.32),.85);
  }
  return p;
}
function water(mode){
  const L=48,b=mode==='data',r=rand(8283),p=new Paint(L,L);
  const tones=ramp('9894a4 a2a7b4 b4bbc5 c2c9d4 cfd9dc d7e6eb e1effa');
  // 任意两方向拼接，四边颜色、法线高度和粗糙度都收回同一字节。
  p.fill((x,y)=>{
    const edge=Math.min(x,y,47-x,47-y),bend=2*Math.sin(y*.26+x*.24)+1.7*Math.sin(y*.13),
      a=field((x+bend)/4,y/12,571),s=field((x+bend)/2,y/6,38);
    const n=clamp(3+Math.round((a*3.1+s*1.8-2.45)*clamp(edge/3)),0,6);
    return b?[80+14*n,150-16*n,0]:tones[n];
  });
  for(let i=0;i<24;i++){
    const x=r(3,43),y=r(3,40),k=r(1.7,5),c=i%3;
    p.dash(x,y,x+r(-1.8,1.5),y+k,b?[c?159:90,c?61:113,0]:tones[c?5:1],.68);
  }
  return p;
}
function falling(){
  const r=rand(548),p=new Paint(48,48,'#9fb3c4');
  for(let i=0;i<110;i++){
    const x=r(0,48),y=r(0,48),s=r(1,16);
    p.dash(x,y,x+r(-.75,.75),y+s,['#c3dfea','#f2f6ef','#627f9c','#b3c1dd'][i%4],r(.23,.68));
  }
  return p;
}
register('chalk',chalk);register('sand',grit);register('shingle',shoal);
register('rills',()=>water('data'),{linear:true});
register('water',()=>water('color'),{data:'rills',bump:.021,alpha:.60,env:1,order:1});
register('veil',falling,{rough:.28,alpha:.87,order:2});
register('froth',null,{source:'chalk',rough:.46,alpha:.86,order:5});
register('film',null,{source:'water',rough:.24,alpha:.47,order:3});
register('wake',null,{source:'chalk',rough:.35,alpha:.57,order:4});
register('cutwater',null,{source:'water',rough:.47,alpha:.77,order:0});

// 叶脉和花瓣按单片展 UV。叶身用真实裁边网格，不依赖透明像素。
function veins(type){
  const w=16,h=32,r=rand(530+type);
  const pal=ramp(type===1?'9b757e b18b93 c7a9a4 e7d0bb fdefd6 fffdee':
       type===2?'89693d ae7750 c49b76 e2bb83 f0cd8d fcecbc':'697766 94a184 b5beaa d4d7b3 eef0d0 feffeb');
  const p=new Paint(w,h,null,false).fill((x,y)=>{
    const d=Math.abs(x-7.5)/8,t=y/h;
    if(type===1){
      const phase=Math.sin((x+1.2*t)*2.3+Math.cos(y*.24));
      return pal[clamp(~~(2.86+t*2+phase*.71+d*.46),1,5)];
    }
    if(type===2)return pal[clamp(~~(3+Math.cos(x*1.3)*.88+t*1.53-d*.41+Math.sin(x*.86+y*.24)*.82),0,5)];
    const s=mod(y-1.1*Math.abs(x-7.5)-Math.sin(y*.27),7);
    return pal[x===7||x===8?4:t<.18?1:s<.87?4:d>.94?2:x<8?3:2];
  });
  for(let i=0;i<15;i++){
    const x=r(0,15),y=r(1,31);
    p.dash(x,y,x+r(-1.4,1),y+r(1,5),pal[i%3===0?0:5],.41);
  }
  return p;
}
function softMoss(){
  const r=rand(944),p=new Paint(48,48,'#797d70');
  for(let i=0;i<142;i++){
    const x=r(0,48),y=r(0,48),l=r(.43,2.5);
    p.oval(x,y,l*1.38,l,i%2?'#8c9080':'#5a6054');
    p.oval(x,y+.51,l,l*.76,i%3?'#d5ce98':'#bdbb8e');
    if(i%3===0)p.px(x,y+l,'#fff7bc');
  }
  return p;
}
register('leaf',()=>veins(0),{edge:true});
register('petal',()=>veins(1),{edge:true,rough:.76});
register('husk',()=>veins(2),{edge:true});
register('moss',softMoss);
register('fruit',null,{source:'chalk',rough:.51});
