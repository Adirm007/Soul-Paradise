// B43 · 鸢尾与退潮线。左上角为织稿原点，所有笔画先落到整数纹素。
// 两张同坐标图集：颜色 sRGB；表面 G=粗糙，B=金属。无烘焙照明。
import * as T from '/three.module.js';

export const dyes = {
  //              暗       中       亮       磨损      基材
  oak:    ['4a2930','96502e','bc7843','e5a765','wood','橡木'],
  end:    ['41232a','8c4a31','bc7746','e2a970','end','木端面'],
  nut:    ['301d29','65342d','935338','c9834a','wood','胡桃木'],
  bark:   ['211b26','482c2b','683b31','a15a3a','wood','褐木'],
  bronze: ['4a3030','9b6032','d8984b','f5c377','metal','旧铜'],
  brass:  ['754028','dda04b','ffcf75','ffe7a6','metal','黄铜'],
  iron:   ['212031','4a4759','716e80','abaabc','metal','锻铁'],
  silver: ['4b4863','b7bccd','ebebe7','ffefca','metal','银线'],
  hide:   ['341d2b','7b3a2a','ac5c34','dc9756','leather','鞣皮'],
  fell:   ['241c2b','493039','784337','b0754c','leather','深皮'],
  mud:    ['311f24','5b3829','855534','ab7241','earth','湿泥'],
  pitch:  ['17141f','292131','413348','755359','leather','靴底'],
  wax:    ['5f1831','ae2b32','ec5340','ff9862','wax','封蜡'],
  clay:   ['772f28','bc6041','e58c57','ffbc76','earth','封泥'],
  paper:  ['ad6d43','e7bc81','ffdda3','fff0c9','paper','亚麻纸'],
  flax:   ['8b6047','d8b785','f7d99e','ffeacc','flax','亚麻'],
  ivory:  ['a07d69','ecd5ad','fff0c9','fffae4','flax','漂洗布'],
  twine:  ['624131','b97b42','dea761','f1d292','rope','麻绳'],
  hem:    ['77422e','d49347','f3bf68','ffe2a1','rope','金线'],
  rose:   ['531d39','9e3040','ca4142','e97856','wool','茜红呢'],
  port:   ['321a37','671f3b','92334c','cb564d','wool','酒红绒'],
  indigo: ['192337','2e425f','466889','829eae','wool','靛蓝毛料'],
  lake:   ['172535','225465','38828b','6da9a5','wool','湖蓝粗布'],
  moss:   ['232b34','405754','698279','a4a786','oil','油布'],
  lilac:  ['30223e','695071','94678b','cd92a9','wool','紫灰毡'],
  chalk:  ['332d43','665969','92848c','baa69b','stone','灰紫石'],
  blue:   ['1b253b','364a6a','6484a8','9cb3c2','glaze','蓝釉'],
};
const physical = {
  wood:[.79,0],end:[.86,0],metal:[.42,.56],leather:[.69,0],earth:[.9,0],
  wax:[.4,0],paper:[.94,0],flax:[.94,0],rope:[.88,0],wool:[.97,0],
  oil:[.53,0],stone:[.91,0],glaze:[.29,.08]
};
const {sin,cos,abs,floor,min,max,round,hypot,PI}=Math;
const clamp=(x,a=0,b=1)=>max(a,min(b,x));
const hex=s=>parseInt(s,16);
const rgb=(r,g,b)=>(clamp(round(r),0,255)<<16)|(clamp(round(g),0,255)<<8)|clamp(round(b),0,255);
const mix=(a,b,f)=>rgb((a>>16)*(1-f)+(b>>16)*f,((a>>8)&255)*(1-f)+((b>>8)&255)*f,(a&255)*(1-f)+(b&255)*f);
function tint(c,f) {return rgb((c>>16)*f,(c>>8&255)*f,(c&255)*f)}
function grain(x,y,s=0) {
  let h=Math.imul(374761393,x)+Math.imul(668265263,y)+s*37491;
  h=Math.imul(h^(h>>>13),1274126177);
  return ((h^(h>>>16))>>>0)/4294967296;
}
function fiber(x,y) {
  // 成簇的经纬粗细变化，隔行挑线
  const over=((x>>1)+y)%3===0, shift=grain(x>>1,0)*.084+grain(0,y)*.072;
  return .868+shift+(over?.121:.014)+(x%2?-.021:.022)
    +(grain(x>>2,y>>3,1)-.5)*.08+(grain(x,y,61)>.985?.118:0);
}
function paintGround(id,x,y,w,h) {
  const [dark,mid,light,worn,kind]=dyes[id], c=hex(mid);
  const r=grain(x,y,27), l=grain(x>>2,y>>2,16);
  if (kind==='wood') {
    // U 横向顺纹，遇节疤时生长线向两边让开
    let knot=0,dy=0;
    for(const [px,py] of [[.28,.36],[.78,.77]]) {
      const dx=(x-px*w)/11,v=(y-py*h)/3,d=dx*dx+v*v;
      dy+=v*6.7/(.29+d); if(d<1.38)knot=1.38-d;
    }
    const W=2*PI*x/w;
    const k=y-dy+sin(W+sin(y*.12))*.97+sin(W*2+y*.14)*.46+sin(W*4-y*.21)*.24;
    const ring=sin(k*1.61+.75*cos(k*.5)), v=grain(0,floor(k/3));
    let color=mix(c,hex(dark),clamp((.17-v)*2.5+(ring<-.75?.34:0)+knot*.63));
    if (ring>.83&&v>.26) color=mix(color,hex(light),.58);
    if (grain(x>>4,round(k*1.32))>.965) color=mix(color,hex(worn),.38);
    return tint(color,.91+.095*grain(x>>3,floor(k))+.08*v+.024*floor(3*r));
  }
  if(kind==='end') {
    const a=x-w*.42,b=y-h*.59,d=hypot(a,b)+sin(a*.33)*.73+sin(b*.6)*.46;
    const cut=abs(b+.52*a)<.63&&a>9;
    return tint(c,cut?.49:sin(d*1.93)<-.6?.71:sin(d*1.93)>.54?1.17:.96);
  }
  if (kind==='metal') {
    const chip=grain(x>>2,y>>1,11), score=grain(x>>3,y+(x>>4),22);
    let v=mix(c,hex(light),chip>.83?.28:0);
    if(score>.98)v=mix(v,hex(worn),.41);
    else if (l<.07&&r<.55) v=mix(v,hex(dark),.45);
    return tint(v,.915+.11*l+.04*grain(x>>1,y));
  }
  if(kind==='leather'||kind==='oil') {
    const seam=y+round(2*sin(x*.31+y*.15)+sin(y*.3));
    let v=grain(x>>3,seam,2);
    const a=mix(c,hex(light),v>.972?.43:0);
    return tint(a,(.875+.135*l+.09*grain(x>>1,y>>1))*(v<.066?.79:1)*(kind==='oil'?fiber(x,y):1));
  }
  if(kind==='paper') {
    const seg=grain(x>>3,y,78), fleck=grain(x,y>>1);
    return tint(seg>.989?mix(c,hex(worn),.41):fleck>.992?mix(c,hex(dark),.44):c,.957+.052*l+.032*grain(x>>3,y>>2));
  }
  if(kind==='rope')return tint(c,((x+2*y)%7<2?.81:1.07)+.06*l);
  if(kind==='wool'||kind==='flax')return tint(c,1+(fiber(x,y)-1)*(kind==='wool'?1:.65));
  const d=.9+.14*grain(x>>3,y>>2)+.095*l;
  return tint(c,kind==='wax'?.55+d*.46:d);
}

// 小幅织稿。描线、套色、断纱和边梭均在局部像素格内。
class Draft {
  constructor(w,h,base) {
    this.w=w;this.h=h;this.pix=new Uint32Array(w*h);
    for(let y=0;y<h;y++)for(let x=0;x<w;x++)this.put(x,y,typeof base==='function'?base(x,y):base);
  }
  get(x,y){return this.pix[round(y)*this.w+round(x)]}
  put(x,y,c){x=round(x);y=round(y);if(x>=0&&y>=0&&x<this.w&&y<this.h)this.pix[y*this.w+x]=c}
  line(x,y,X,Y,c,r=0) {
    const n=max(1,abs(X-x),abs(Y-y));
    for(let i=0;i<=n;i++) {
      const u=x+(X-x)*i/n,v=y+(Y-y)*i/n;
      if(r)this.oval(u,v,r,r,c);else this.put(u,v,c);
    }
  }
  path(pts,c,r=0) {
    for(let i=2;i<pts.length;i+=2)this.line(pts[i-2],pts[i-1],pts[i],pts[i+1],c,r);
  }
  poly(pts,c) {
    for(let y=0;y<this.h;y++){
      const xs=[];
      for(let i=0,j=pts.length-2;i<pts.length;j=i,i+=2) {
        const a=pts[i+1],b=pts[j+1];
        if((a>y)!==(b>y))xs.push(round(pts[i]+(pts[j]-pts[i])*(y-a)/(b-a)));
      }
      xs.sort((a,b)=>a-b);
      for(let i=1;i<xs.length;i+=2)this.line(xs[i-1],y,xs[i],y,c);
    }
    this.path(pts.concat(pts.slice(0,2)),c);
  }
  oval(x,y,u,v,c,thin=false) {
    for(let j=-Math.ceil(v);j<=v;j++)for(let i=-Math.ceil(u);i<=u;i++) {
      const d=i*i/u/u+j*j/v/v;
      if(d<=1&&(!thin||d>(1-1/min(u,v))**2))this.put(x+i,y+j,c);
    }
  }
  dart(x,y,r,c){this.poly([x,y-r,x+r,y,x,y+r,x-r,y],c)}
  finish(wear=()=>0) {
    for(let y=0;y<this.h;y++)for(let x=0;x<this.w;x++) {
      const f=wear(x,y), v=this.get(x,y), fluff=grain(x>>1,y,33);
      const rubbed=mix(v,0xe5cba3,clamp(f*(.13+.22*fluff+(fluff>.91?.23:0))));
      this.put(x,y,tint(rubbed,fiber(x,y)));
    }
    return this;
  }
}
const gold=0xcf914c,sun=0xf3c979,reed=0x81a695,sea=0x437977,ink=0x1e2439,milk=0xffe4ab,coral=0xbd4950;
function braid(p,edge,stride=12,c=gold) {
  const w=p.w,h=p.h;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const dx=min(x,w-1-x),dy=min(y,h-1-y),d=min(dx,dy)-edge;
    const along=dx<dy?y:x;
    if(d===-1||d===6)p.put(x,y,ink);
    if(d===0||d===5)p.put(x,y,c);
    if(d===1&&along%3===0)p.put(x,y,sun);
    if(d>0&&d<5&&abs((along%stride)-stride/2)+abs(d-2.5)<2.8)p.put(x,y,d===2?sun:c);
  }
}
function iris(p,cx,cy,s,flip=false,petal=0xc390aa,crest=0xf6ceb0) {
  const map=q=>q.map((v,i)=>round((i%2?cy:cx)+s*(i%2||!flip?1:-1)*v));
  const shape=(a,c)=>p.poly(map(a),c), trace=(a,c)=>p.path(map(a),c);
  // 弯茎，外翻的萼，三片直立的花瓣
  trace([0,5,-2,14,0,27,-2,36,-1,48],sea);
  trace([1,5,0,13,2,28,0,38,-1,49],reed);
  shape([0,39,-5,31,-9,17,-16,12,-9,23,-7,35,0,43],sea);
  trace([-2,38,-8,26,-10,19,-16,12],reed);
  shape([0,45,2,30,9,20,14,10,12,23,6,34],reed);
  trace([3,37,9,25,12,19],0xb4b68b);
  shape([1,15,3,9,9,5,16,5,10,8,8,13,4,11],sea);
  shape([0,2,-9,-7,-10,-15,-7,-13,-5,-14,-1,-10,1,-3],0x8e668b);
  trace([-8,-14,-7,-8,-2,-1],petal);
  shape([1,0,1,-13,7,-19,9,-19,10,-14,8,-8,4,-1],petal);
  trace([3,-7,4,-12,9,-18],crest);
  shape([0,1,-4,-7,-4,-15,0,-22,3,-19,4,-12,2,-6],crest);
  trace([0,-17,0,-10,1,-5],petal);
  shape([-1,-1,-8,-5,-14,-5,-18,-1,-17,5,-13,7,-11,6,-10,3,-6,2,0,3],petal);
  trace([-17,2,-15,-2,-9,-3,-5,-1],crest);
  shape([2,-1,7,-6,13,-7,17,-4,17,0,13,4,11,3,10,1,5,3],crest);
  trace([16,-1,12,1,10,-2,5,-1],petal);
  shape([0,-1,-5,4,-7,9,-5,13,0,15,3,12,6,13,7,8,4,3],0x87618a);
  shape([-1,2,-4,7,-3,11,0,12,3,9,4,6,1,2],petal);
  trace([-4,10,-2,7,0,3,2,5,3,9],crest);
  trace([-5,0,0,1,6,-2],gold);
  trace([0,0,0,6],sun);
}
function screenDraft(index,back) {
  const mid=index===1, bg=mid?0x20495c:0x2b3857, hi=mid?0x316475:0x3b4c69;
  const p=new Draft(56,152,(x,y)=>mix(bg,hi,.3+.23*sin(.12*x)+.2*cos(y*.09)+.08*grain(x>>2,y>>3)));
  const X=i=>index===2?55-i:i;
  for(let j=0;j<6;j++) {
    // 双潮，最上圈在背后缺一段
    for(let i=6;i<50;i++) {
      let y=116+j*3+round(2.5*sin(.26*i+j*.54)+1.2*cos(i*.53));
      p.put(i,y,j===0||j===5?gold:sea);
    }
  }
  for(const side of [-1,1]) {
    const x=27.5+side*16;
    p.path([x,104,x,88,x-side*4,81,x-side*4,75,x,69,x,44,x-side*2,39,27,23],sea);
    for(let i=0;i<5;i++)p.dart(x-side*(i%2?2:0),41+13*i,1,i%2?reed:gold);
    for(let j=0;j<4;j++)p.path([x,112-j*6,x-side*4,106-j*6,x,110-j*6],j%2?sea:reed);
  }
  const Y=mid?60:70;
  for(const r of [16,18])for(let i=0;i<128;i++) {
    if(i>71&&i<(mid?81:89)) continue;
    const a=i*PI/64;
    p.put(27.5+r*cos(a),Y-8+r*1.18*sin(a),r===18?gold:0xb07543);
  }
  p.dart(27,Y-34,4,gold);p.dart(27,Y-34,2,milk);
  p.line(27,11,27,Y-39,gold);
  p.line(28,Y-28,28,Y-24,sun);
  if(mid)iris(p,28,60,1.1,false,0xd29491,0xffe5b0);
  else iris(p,X(26),70,.92,index===2,0x9580af,0xe7c9c1);
  p.path([10,105,18,107,28,115,38,107,45,105],gold);
  for(let j=0;j<3;j++)p.dart(18+10*j,137,3,j===1?sun:gold);
  for(let i=9;i<47;i+=3)p.put(i,143,reed);
  braid(p,1,10);p.line(8,14,47,14,reed);
  for(let y=0;y<p.h;y++)for(let x=0;x<p.w;x++){
    const old=p.get(x,y);
    if(back) {
      const thread=grain(x>>3,y,81);
      p.put(x,y,mix(old,0x5b5260,thread>.9?.67:.33));
      if(thread>.97&&x%9<6)p.put(x,y,0x716771);
    } else if(grain(x>>2,y,19)>.966)p.put(x,y,mix(old,bg,.25));
  }
  if(index===0||index===2&&back) {
    const a=index?32:9,b=index?34:95;
    p.poly([a,b+2,a+12,b,a+14,b+15,a+1,b+17],back?0x885549:0x376271);
    for(let i=1;i<14;i+=3){
      p.line(a+i,b-1,a+i+1,b+2,0xc9a66e);
      p.line(a+i,b+14,a+i+1,b+17,0xc9a66e);
      p.line(a-1,b+i,a+2,b+i+1,0xc9a66e);
      p.line(a+12,b+i,a+15,b+i+1,0xc9a66e);
    }
  }
  return p.finish((x,y)=>.1+max(0,(y-116)/49)+.34*(grain(x>>3,y>>3,8)>.9));
}
function damask(w,h,base,bloom,trim=gold) {
  const p=new Draft(w,h,base);
  for(let j=-1;j<=h/24+1;j++)for(let i=-1;i<=w/24+1;i++){
    const x=i*24+(j%2)*12,y=j*24;
    for(const s of [-1,1]) {
      p.path([x,y+8,x+s*6,y+3,x+s*7,y-1,x+s*5,y-4,x+s*3,y-1,x+s*4,y+2,x+s*7,y+3],bloom);
      p.path([x,y+8,x+s*3,y+9,x+s*8,y+7],bloom);
    }
    p.dart(x,y-4,2,bloom);p.line(x,y-1,x,y+8,bloom);p.put(x,y+3,trim);
  }
  braid(p,1,12,trim);
  for(let i=9;i<w-8;i++) {
    const u=i%16;
    p.put(i,h-10-round(abs(u-8)*.58),trim);
    if(u===8)p.dart(i,h-14,1,sun);
  }
  return p.finish((x,y)=>.22*(y>h-29)+.16*(x<6||x>w-7));
}
function linen(w,h) {
  const p=new Draft(w,h,0xe7cca3);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const d=min(x,w-1-x,y,h-1-y);
    if(d===3||d===8||d===11)p.put(x,y,0x557381);
    if(d===5||d===6)p.put(x,y,0xaf6245);
    if(d===14&&(x+y)%4<2)p.put(x,y,0xaf8054);
    if((x+y)%27===0&&x%27<3)p.put(x,y,0xcb9e74);
  }
  return p.finish();
}
function medallion(p,x,y,r,c=gold) {
  p.dart(x,y,r,ink);p.dart(x,y,r-2,c);p.dart(x,y,r-4,0x843144);
  p.dart(x,y,r-6,ink);
  for(let i=0;i<8;i++) {
    const a=i*PI/4,c=cos(a),s=sin(a),d=r*(i%2?.39:.65);
    p.poly([x,y,x+d*.49*c-s*3,y+d*.49*s+c*3,x+d*c,y+d*s,x+d*.49*c+s*3,y+d*.49*s-c*3],i%2?reed:sun);
  }
  p.dart(x,y,3,coral);p.dart(x,y,1,milk);
}
function carpet(kind,w,h) {
  const p=new Draft(w,h,kind===1?0x295360:0x932c38);
  if(kind===0) {
    for(let y=10;y<h-10;y++)for(let x=10;x<w-10;x++) {
      const u=abs(x-w/2),v=abs(y%24-12);
      if((u+v)%12===0)p.put(x,y,0x672039);
      if((u+v)%12===1)p.put(x,y,0xb24b3e);
      if(abs(u-22)+v<4)p.put(x,y,0xdd9d4b);
    }
    for(let i=0;i<5;i++)medallion(p,w/2,h/2+(i-2)*38,20,i%2?reed:gold);
    braid(p,1);braid(p,9,8,0x4a7b78);
  }
  if(kind===1) {
    for(let i=0;i<w;i++)for(let j=0;j<h;j++)if((i+abs(j-32))%8===1)p.put(i,j,0x396771);
    p.poly([22,12,74,12,72,29,67,40,57,48,48,54,39,48,29,40,24,29],sun);
    p.poly([25,15,71,15,69,28,64,38,56,45,48,50,40,45,32,38,27,28],0x702439);
    p.poly([48,15,71,15,69,28,64,38,56,45,48,50],coral);
    iris(p,48,29,.45,false,0xd68d54,milk);
    for(const x of [15,80]){p.dart(x,29,4,gold);p.dart(x,29,2,sun)}
    braid(p,1,8);
  }
  if(kind===2) {
    const set=[0x863744,0xd09956,0x325668,0x5c435e,0xbc653d,0x608178];
    for(let j=0;j<4;j++)for(let i=0;i<5;i++) {
      const x=6+i*24,y=6+j*24,n=(j*2+i*5+floor(6*grain(i,j)))%6;
      for(let a=0;a<24;a++)for(let b=0;b<24;b++) {
        const sel=j%2===i%2?a>b:a+b>24;
        p.put(x+a,y+b,set[(n+(sel?2:0))%6]);
        if(a===0||b===0)p.put(x+a,y+b,ink);
        if(a===1&&b%4!==0||b===1&&a%4!==0)p.put(x+a,y+b,milk);
      }
      if((i+j)%2){p.dart(x+12,y+12,6,ink);p.dart(x+12,y+12,4,sun);p.dart(x+12,y+12,2,coral)}
    }
    braid(p,0,9);
  }
  if(kind===3) {
    const cx=w/2-.5,cy=h/2-.5;
    for(let x=0;x<w;x++)for(let y=0;y<h;y++) {
      const d=hypot(x-cx,y-cy),a=Math.atan2(y-cy,x-cx);
      const ring=abs(d-49), scallop=cos(16*a);
      let c=0x3d536d;
      if (d<36+5*cos(8*a))c=0x7c384a;
      if (d<18+6*cos(8*a))c=0x91634c;
      if (d<11+3*cos(8*a))c=ink;
      if (abs(d-36-5*cos(8*a))<1.1||abs(d-17-6*cos(8*a))<1.1||ring<1||abs(d-60)<1.3)c=gold;
      if (ring<5&&abs(scallop)>.94)c=reed;
      if (d>52&&d<58)c=sin(a*32+d*.64)>.1?gold:0x762f46;
      if (d>61)c=ink;
      p.put(x,y,c);
    }
    medallion(p,64,64,12);
  }
  return p.finish((x,y)=>{
    const dx=abs(x-w*(.45+.075*sin(y*.07)))/w;
    return (kind===3?.31:.02)+max(0,.58-2.5*dx)*(.55+grain(x>>2,y>>3))*(.45+.65*y/h);
  });
}

const width=1024,height=608,pad=10;
const drafts=new Map();
function add(id,draft,kind) {drafts.set(id,{draft,kind})}
for(const [id,data] of Object.entries(dyes)) {
  const kind=data[4],w=kind==='wood'?128:kind==='metal'?32:48,h=kind==='metal'?32:48;
  add(id,new Draft(w,h,(x,y)=>paintGround(id,x,y,w,h)),kind);
}
for(let i=0;i<3;i++)for(const back of [false,true])add('iris'+i+(back?'B':''),screenDraft(i,back),'wool');
add('drape',damask(80,192,0x76203d,0x97344b),'wool');
add('portiere',damask(96,144,0x215361,0x34717b),'wool');
add('linen',linen(144,172),'flax');
add('cover',damask(136,80,0x333e60,0x4a5d83),'wool');
add('chair',damask(72,82,0x993542,0xb04848,0xd89555),'wool');
add('cushion',damask(64,48,0x326572,0x568789),'wool');
add('trim',damask(128,32,0x322845,0x83516a),'wool');
add('shawl',damask(80,96,0x34525a,0x45656a,0xc89652),'oil');
add('sock',damask(48,40,0x854047,0xa75350,0xdfb170),'wool');
for(const [i,w,h] of [[0,72,224],[1,96,64],[2,132,108],[3,128,128]])add('rug'+i,carpet(i,w,h),'wool');
const albedo=new Uint8Array(width*height*4),rm=new Uint8Array(width*height*4);
const layout={};
let x=0,y=0,rowHeight=0;
for (const [id,{draft:p,kind}] of [...drafts.entries()].sort((a,b)=>b[1].draft.h-a[1].draft.h)) {
  const w=p.w,h=p.h;
  if(x+w+2*pad>width){y+=rowHeight;x=0;rowHeight=0}
  if(y+h+pad*2>height)throw Error('图集容量不足 '+id);
  const X=x+pad,Y=y+pad;
  layout[id]={x:X,y:Y,w,h,kind};
  const [rough,metal]=physical[kind];
  for(let j=-pad;j<h+pad;j++)for(let i=-pad;i<w+pad;i++){
    const u=clamp(i,0,w-1),v=clamp(j,0,h-1),c=p.get(u,v),offset=((Y+j)*width+X+i)*4;
    albedo.set([c>>16,(c>>8)&255,c&255,255],offset);
    const polish=kind==='metal'?.13:kind==='wood'?.066:.035;
    rm.set([0,round(255*clamp(rough-polish*(grain(u>>1,v>>1,2)-.5)*2)),round(255*metal),255],offset);
  }
  x+=w+2*pad;rowHeight=max(rowHeight,h+2*pad);
}
drafts.clear();
export const sheet={width,height,pad,layout,albedo,rm};
function dataTexture(bytes,name,space) {
  const t=new T.DataTexture(bytes,width,height,T.RGBAFormat);
  t.name=name;t.colorSpace=space;t.magFilter=T.NearestFilter;
  t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=4;
  t.needsUpdate=true;return t;
}
const map=dataTexture(albedo,'B43 / color',T.SRGBColorSpace);
const surface=dataTexture(rm,'B43 / rough-metal',T.NoColorSpace);
export const clothMaterial=new T.MeshStandardMaterial({name:'B43 · 鸢尾',map,roughnessMap:surface,metalnessMap:surface,
  roughness:1,metalness:1,vertexColors:true,side:T.DoubleSide,shadowSide:T.DoubleSide});
export function swatch(id='lake') {
  const tile=layout[id];
  if(!tile)throw Error('不存在的织稿 '+id);
  return {material:clothMaterial,tile,uv:(u,v)=>[(tile.x+.5+(tile.w-1)*u)/width,(tile.y+.5+(tile.h-1)*(1-v))/height]};
}
