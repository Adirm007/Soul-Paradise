import * as T from '/three.module.js';
import {TAU, Paint, rand, range, field, mod, clamp, mix, tint, ramp} from './pixel.mjs';

// 四级色标依次为结构暗部、固有色、亮部、擦亮或风化面。
export const pigments = {
  bark:    ['老橡树皮','301f27 50352d 8a5741 bf8860'],
  heart:   ['挤压年轮','713932 b16a3d d99b5d f4cf8e'],
  bracket: ['层孔菌','6c3633 ab502b e78f36 fbe6ad'],
  fern:    ['石蕊与蕨','284139 5b713b 99ac53 dccc74'],
  needles: ['黑松针束','152832 274344 456962 8da381'],
  willow:  ['金柳','6a3c28 a76636 daa259 f6d591'],
  hide:    ['扣带与铆钉','442431 723834 b9653f e3aa51'],
  fruit:   ['果皮','5b1930 a52d31 db5736 f2ac55'],
  earth:   ['林下腐土','34262e 554037 816149 b6986a'],
  shale:   ['碎页岩','383341 635d66 968581 c6af93'],
  peat:    ['泥炭纤维','211e2b 392e37 614645 996a53'],
  sphagnum:['水苔','223c38 445940 859347 ccbc6e'],
  mire:    ['湿泥','1e2936 384044 586256 8d8e68'],
  track:   ['踩实的土','553835 886248 ba8956 ddaf75']
};

function bark() {
  const w=144,h=96, p=new Paint(w,h), r=rand(49215);
  const shades=ramp('2b1d25 3c2930 50352d 624032 784b3a 965f43 b07b59 d59c69');
  const lanes=range(19,i=>i*w/19+r(-2.55,2.55));
  const flow=(x,y)=>x+2.8*Math.sin(y*TAU/h+Math.sin(x*TAU/w*3))+
      1.3*Math.sin(y*3*TAU/h+x*TAU/w*4)+.65*Math.sin(y*TAU*7/h+x*TAU/w*2);
  // 每一片木栓都有自己的宽度、横裂和钝口，左右及纵向均能循环。
  p.fill((x,y)=>{
    const t=mod(flow(x,y)-lanes[0],w)+lanes[0];
    let i=0;while(i<18&&t>lanes[i+1])i++;
    const d=t-lanes[i],span=(i===18?lanes[0]+w:lanes[i+1])-lanes[i];
    const k=field((x+10)/6,y/16,41,24,6), grain=field(x/2,y/5.33333,83,72,18);
    const seam=mod(y+Math.floor(x/3)*.55+16*Math.sin(i*8.2),24);
    let l=2.2+1.22*k+1.8*(grain-.48)+.34*Math.cos(i*13);
    if(d<.55||span-d<.46)l-=2.5;
    else if(d<1.55) l+=1.95;
    else if(d/span>.71)l-=.8;
    if(seam<.95&&d/span<.86)l-=1.4;
    if(seam>22.7&&d/span<.5)l+=.95;
    return shades[clamp(Math.round(l),0,6)];
  });
  for(let j=0;j<215;j++){
    const x=r(0,w),y=r(0,h),n=Math.floor(r(4,28)),a=r(-.11,.11);
    const dark=j%4!==0;
    for(let i=0;i<n;i++){
      const at=x+flow(x,y)-flow(x,y+i)+a*i;
      if(r()<.93)p.px(at,y+i,shades[dark?0:6],r(.36,.78));
      if(dark && i<n*.66 && j%3===0)p.px(at+1,y+i,shades[5],.75);
    }
  }
  for(const [x,y,t] of [[23,61,1],[99,27,.82],[130,82,.55],[56,9,.68]]){
    for(let k=4;k>=1;k--)p.oval(x+k*.27,y,k*t*1.24,k*t*2.25,shades[[0,0,4,1,5][k]],.88);
    p.dash(x,y-3*t,x-2,y-10*t,shades[0]);
  }
  // 地衣只在少数树皮缝里生长。
  for(let j=0;j<13;j++){
    const x=r(0,w),y=r(0,h);
    for(let i=0;i<18;i++){
      const dx=x+r(-4,4),dy=y+r(-7,7);
      p.oval(dx,dy,r(.5,2),r(1,2),i%2?'#616246':'#3d4637',.86);
      if(i%3===0)p.px(dx,dy+1,'#b2a462',.88);
    }
  }
  return p;
}
function rings() {
  const s=64,p=new Paint(s,s,null,false);
  const colors=ramp('562e2b 80402f a35234 b9673a c77b43 d89255 e4a761 f0c686 f9dfa6');
  p.fill((x,y)=>{
    // 各圈共用偏心髓心。相邻年轮在东侧收拢，西侧间距舒展。
    const u=(x-31.5)/30,v=(y-31.5)/30, dx=u-.36,dy=v+.13;
    const a=Math.atan2(dy,dx), d=Math.hypot(dx,dy),k=.36*Math.cos(a)-.13*Math.sin(a);
    const radius=Math.sqrt(k*k+1-.36**2-.13**2)-k;
    let f=d/radius;
    f+=.009*Math.sin(a*7+f*3)+.009*Math.sin(a*3-f*5)+.007*Math.sin(a*11+f);
    const phase=mod(f*8.85+.12*Math.sin(18*f)+.084*Math.sin(42*f),1);
    let b=phase<.19?1:phase<.32?3:phase<.5?6:phase<.81?5:4;
    if(f<.11)b-=1;
    if(d<.04)b=0;
    if(f>.88)b=phase<.16?4:7;
    if(f>.976)b=5;
    if(f>1.01)b=2;
    b+=Math.round((field(x/5,y/6,2)-.47)*1.56);
    return colors[clamp(b,0,8)];
  });
  for(const [x,y,ex,ey] of [[6,48,19,41],[35,1,38,14],[58,48,51,43],[3,22,28,24],[51,5,48,14],[36,62,36,55],[12,12,19,18]]){
    const mx=(ex+x)*.5+2,my=(ey+y)*.5-2;
    p.dash(x,y+1,mx,my+1,colors[8],.88);
    p.dash(x,y,mx,my,colors[0]);p.dash(mx,my,ex,ey,colors[0],.88);
    p.dash(mx,my,mx-2,my-3,colors[1],.91);
  }
  return p;
}
function pore() {
  const c=ramp('6c3633 973e28 c86228 e78f36 f4b75c f4ce78 fbe6ad');
  return new Paint(48,24,null,false).fill((x,y)=>{
    const t=y+.65*Math.sin(x*.47)+.34*Math.sin(x*1.55)+.6*Math.cos(x*.25);
    const l=t<6?0:t<7?2:t<11?1:t<13?3:t<16?2:t<19?3:t<21?5:6;
    const shade=Math.sin(x*1.89+y*.2)>.67?.88:1;
    return tint(c[l],shade);
  });
}
function chalk() {
  const r=rand(581);
  const p=new Paint(48,48,'#eeeae4');
  p.flecks(r,75,5,3,ramp('e3e5ee a99ca7 fffefd ffffff'));
  p.flecks(r,48,2,1.33,ramp('9d8c90 ffffff fff8f2'));
  return p;
}
function willow(){
  const r=rand(983);
  const p=new Paint(48,12,'#eddbbf');
  for(let i=0;i<21;i++){
    const x=r(0,48),y=r(0,12);
    p.dash(x,y,x+r(4,27),y+r(-.88,.88),i%3?'#fcf9e5':'#a87555',r(.35,.73));
  }
  return p;
}

const recipes=new Map(), materials=new Map(), textures=new Map();
export function paintWith(id,factory,params={}) {
  if(!recipes.has(id))recipes.set(id,{factory,params});
  return id;
}
paintWith('oak.bark',bark);
paintWith('oak.end',rings,{clamp:true,roughness:.83});
paintWith('oak.fan',pore,{clamp:true});
paintWith('chalk',chalk);
paintWith('willow',willow,{roughness:.78});
paintWith('fruit',chalk,{source:'chalk',roughness:.47});
paintWith('brass',chalk,{source:'chalk',metalness:.49,roughness:.42});
export function rawPaint(id){
  const r=recipes.get(id);
  if(!r)throw Error('没有这个颜料 '+id);
  if(r.params.source)return rawPaint(r.params.source);
  return r.pixels??=r.factory();
}
export function texture(id) {
  if(textures.has(id))return textures.get(id);
  const p=rawPaint(id),o=recipes.get(id).params;
  const map=new T.DataTexture(p.data,p.w,p.h,T.RGBAFormat,T.UnsignedByteType);
  map.name=id;
  map.colorSpace=o.data?T.NoColorSpace:T.SRGBColorSpace;
  map.wrapS=map.wrapT=o.clamp ? T.ClampToEdgeWrapping : T.RepeatWrapping;
  map.generateMipmaps=true;
  map.minFilter=T.LinearMipmapLinearFilter;
  map.magFilter=T.NearestFilter;
  map.anisotropy=2;
  map.needsUpdate=true;
  textures.set(id,map);
  return map;
}
export function material(id) {
  if(materials.has(id))return materials.get(id);
  const p=recipes.get(id)?.params;
  if(!p)throw Error('未注册材质 '+id);
  const mat=new T.MeshStandardMaterial({
    name:id, map:texture(p.source??id), vertexColors:true, side:T.DoubleSide,
    roughness:p.roughness??.94, metalness:p.metalness??0, alphaTest:p.cutoff??0,
    roughnessMap:p.wet?texture(p.wet):null, shadowSide:T.DoubleSide
  });
  mat.forceSinglePass=true;
  materials.set(id,mat);
  return mat;
}
export function usedPaints(){return [...textures.keys()].sort();}
export function disposePaints(){
  for(const m of materials.values())m.dispose();
  for(const t of textures.values())t.dispose();
  materials.clear();textures.clear();
}
