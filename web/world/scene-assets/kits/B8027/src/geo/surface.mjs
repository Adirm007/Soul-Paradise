// 地面画笔。所有坐标均以三个轴中局部 X、Z 为准，48 纹素一格。
// 天然材料 → 道路压实 → 共享接边。变体和岔路方向在装配时确定。
import {TAU,rand,field,clamp,lerp,mod,mix,tint,ramp} from './pixel.mjs';
import {canvas,noise,bands,cells,pit,pebble,trace,helix} from './brushes.mjs';
const abs=Math.abs,sin=Math.sin,cos=Math.cos,floor=Math.floor;
const strokes={};
function patch(c,x,y,s=1) {
  return noise(x/(13*s),y/(12*s),c.seed)*1.37+noise(x/5,y/5,c.seed+9)*1.45+noise(x/2,y/2,c.seed+82)*.7;
}
// B8027 的天然表面和剖层共用笔触。剖层左下角为壁底，地表左上方向为局部北。
const brush=c=>{const {w,h,region}=c;const area=region?1:w*h/2304;return (count,callback)=>{for(let i=0;i<Math.round(count*area);i++)callback(c.r(0,region?48:w),c.r(0,region?48:h),i)}};
const texture=(c,base,extras)=>{c.fill(base);extras(brush(c));};
strokes.strand=c=>{
 const {a,b,seed:k,put,oval,r,wall}=c;
 const tide=(x,y)=>y+2.1*sin(.11*x)+4.6*sin(.059*x+1.1)+1.7*noise(.24*x,.21*y,k);
 texture(c,(x,y)=>{
   const t=mod(tide(x,y),36),q=patch(c,x,y),u=mod(t,7.2),grain=noise(x*.83,y*.68,k+1);
   const raw=t<17?4.58:2.16;
   const s=wall?3.6+.63*cos(y*.71)+.94*sin(tide(x*.78,y)*.4):raw+(.68-u*.16)+(t>33?1.3:0);
   return [bands(a,s+q*.6+grain*1.97),124+q*16+grain*62+(t>33?14:0),wall?221:t<17?234:89];
 },each=>each(152,(x,y,i)=>{
   const t=mod(tide(x+(c.xoff||0),y+(c.yoff||0)),36);
   if(!wall&&t>=3&&t<32&&i%10)return;
   const s=r(.5,1.5); oval(x,y+.72,s+.3,s*.5,a[1],80,164);
   oval(x,y,s,s*.55,b[i%3+2],148,167);if(i%3===0)put(x+.71,y-.7,b[5],168,132);
   if(i%6===0)helix(c,x,y,2,[b[2],b[4],b[5]],1.17,.77);
 }));
};
strokes.reef=c=>{
 const {a,b,seed:k,put,r,wall}=c;
 texture(c,(x,y)=>{
   const q=patch(c,x,y),{v,edge,d}=cells(x+q*1.6,y+q,16,wall?7:17,k,.32,.11);
   const h=edge+q*.51;
   if(h<1.16&&!wall)return [bands(b,1.22+q*.36),77+h*7,76];
   const collar=h<1.86&&v>.32;
   return [bands(a,4.13+v*2.16+q*.7-1.3*d+(collar?1.7:0)),147+q*22-d*31,wall?196:171];
 },each=>each(25,(x,y,i)=>{
   const s=r(.61,2.31);
   pit(c,x,y,s,.71,1,true);
   if(i%4===1)for(let j=0;j<6;j++){
     const u=x+r(-4,3),v=y+r(-2,3);
     put(u,v,b[3],171,174);put(u,v-.93,b[5],185,189);
     if(j%3===1)put(u+1,v,b[4],181,179);
   }
 }));
};
strokes.tundra=c=>{
 const {a,b,seed:k,oval,put,r,dash,wall}=c;
 texture(c,(x,y)=>{
   const q=patch(c,x,y),{v,edge,d,X,Y}=cells(x+.74*q,y,14.5,wall?13:10.2,k);
   if(wall&&abs(mod(x+2.9*sin(.12*y),24)-12)<.093*(y-11))return [bands(b,3.9+.9*q),122+q*12,99];
   if(edge<.58)return [v<.42?b[3]:a[1],80,141];
   if(Y>.25&&noise(x/5,y/4,k+5)>.01)return [bands(b,1.1+q*.76),149,222];
   return [bands(a,4+v*1.52+.61*q-2*d-.81*Y-1.2*X+(edge<1.5?1.1:0)),173-d*74+q*13,216];
 },each=>each(32,(x,y,i)=>{
   if(i%4===0){
     const l=r(1,3.6);
     dash(x,y,x+.72*l,y-l,b[3],135,96);
     dash(x-1,y,x+.72*l-1,y-l,b[4],163,95);put(x-.9,y,b[5],176,78);
   }else oval(x,y,r(.8,2.1),.98,b[i%3],150,223,.79);
 }));
};
strokes.floe=c=>{
 const {a,b,seed:k,oval,put,dash,r,wall}=c;
 texture(c,(x,y)=>{
   const q=patch(c,x,y,2),u=x+y*.44+q;
   const {edge,v,Y}=cells(u,y+q*.67,28,21,k,.421);
   const s=wall?2.7+y*.051+.81*sin(.7*y+.053*x):4.65;
   if(edge<.56)return [b[v<.51?1:0],78,145];
   if(edge<1.58)return [a[v<.36?6:8],150,107];
   return [bands(a,s+q*.63+Y*1.51+.72*v+.41*cos(u*.68)),134+q*8,103+q*13];
 },each=>each(8,(x,y,i)=>{
    const s=r(3,11);
    if(i%2)dash(x,y,x-s*.44,y+s,b[4],133,122,.56);
    for(let j=0;j<6;j++){
      const u=x+r(-2.6,2.7),v=y+r(-.61,1.7),h=r(.65,1.59);
      oval(u,v,h,h*.74,b[1],125,119,.5);put(u-.59,v-.76,b[5],161,105,.76);
    }
 }));
};
strokes.tafoni=c=>{
 const {a,b,seed:k,wall,put,dash,r}=c;
 texture(c,(x,y)=>{
   const q=patch(c,x,y),v=y+1.22*sin(x*TAU/48)+.57*cos(x*TAU/24)+q*.56;
   const band=mod(v,13.2),p=wall?3.35+1.48*y/c.h:4.86;
   const n=p+q*.76+.94*cos(v*.43)+(band<1?-2.32:band<2.2?1.18:0);
   return [bands(a,n),124+17*q+(band<.9?-36:band<2.1?26:0),234];
 },each=>each(wall?26:9,(x,y,i)=>{
   if(wall&&r()<y/c.h*.98)return;
   const s=r(.7,2.67);pit(c,x,y,s,.83,.94,true);
   if(i%2===0)pit(c,x+1.6*s,y+2,s*.68,.74,.91,true);
   dash(x,y+3,x+3.2,y+3,a[7],161,225,.58);
 }));
};
strokes.verdigris=c=>{
 const {a,b,seed:k,put,wall,r,oval}=c;
 texture(c,(x,y)=>{
   const q=patch(c,x,y),u=x+y*.24+1.52*sin(y*.19)+q;
   const {v,Y,edge}=cells(u,y,13,32,k,.28,.4);
   const seam=abs(mod(u,24)-11);
   if(seam<.74)return [a[7],176,91];
   if(seam<2.41||edge<1&&v>.54)return [bands(b,2.45+q+1.43*Y),145+q*28,221];
   return [bands(a,2.76+q*.62+1.3*v-Y+(edge<.79?-2:0)),136+q*18+(edge<.78?-35:0),201];
 },each=>each(16,(x,y,i)=>{
   const u=x+(c.xoff||0),v=y+(c.yoff||0);
   const l=x-mod(u+v*.24+1.52*sin(v*.19),24)+11;
   for(let j=0;j<6;j++)oval(l+r(-4,4),y+r(-2,3),r(.62,1.52),.84,b[j%4+1],144+j*6,236,.86);
   put(l+.83,y-.65,a[8],172,76);
 }));
};
strokes.sedge=c=>{
 const {a,b,seed:k,put,oval,dash,r}=c;
 texture(c,(x,y)=>{
    const q=patch(c,x,y),delta=noise(x/13,y/5,k+14)+.12*q;
    if(delta<-.29)return [b[delta<-.37?0:1],81,79];
    return [bands(a,3.38+1.27*q+delta+sin(.8*x)*.46),117+16*q,191];
 },each=>each(47,(x,y,i)=>{
   const u=r(-.54,.72)+(i%3?1:-.13),v=i%3?r(-.46,.34):1,h=r(3.2,15);
   dash(x,y+1,x+u*h,y+v*h+1,a[0],74,188,.9);
   dash(x,y,x+u*h,y+v*h,b[2+i%3],151,216,.89);
   put(x+h*u*.61,y+h*v*.61,a[2],95,188);
   put(x+h*u*.62,y+h*v*.61-.79,b[5],163,208);
   if(i%7===1)trace(c,x,y,10,1.29,[a[1],b[3],b[5]]);
 }));
};
strokes.druse=c=>{
 const {a,b,seed:k,put,dash,r}=c;
 texture(c,(x,y)=>{
   const q=patch(c,x,y),{v,edge,X}=cells(x+y*.31+q,y,10.4,18.1,k);
   if(edge<.84)return [v>.72?b[2]:a[0],72,189];
   return [bands(a,2.5+v*1.75-X*1.73+q*.52+(edge<1.66?.94:0)),126+q*13+(v-.5)*32,185];
 },each=>each(6,(x,y,i)=>{
   for(let j=0;j<6;j++){
     const u=x+r(-3.6,3.6),v=y+r(-3.6,3.6),h=r(1,6.6);
     for(let l=0;l<3;l++)dash(u+l,v,u+l-.38*h,v-h,b[[1,3,2][l]],142+7*l,133,.92);
     put(u+1-.38*h,v-h,b[4],174,106,.89);
   }
 }));
};
strokes.hypha=c=>{
 const {a,b,seed:k,dash,r,wall}=c;
 texture(c,(x,y)=>{
    const q=patch(c,x,y),v=cos(.33*y+sin(x*.19)+q*.42);
    return [bands(a,3.12+q*.88+v*.81),127+11*q+v*12,219];
 },each=>each(15,(x,y,i)=>{
   const s=r(0,TAU);
   if(i%4===0) {
     const path=j=>[x+j,y+cos(.37*j+s)*2.71];
     for(let j=0;j<19;j++)for(let row=0;row<4;row++){
       const [u,v]=path(j);c.put(u,v+row,a[[1,2,5,3][row]],110+row*14,220);
     }
   }
   trace(c,x,y,r(8,22),wall?.94:s,[a[1],b[3],b[5]],.1,.94,true);
   if(wall&&i%3===0)pit(c,x,y,r(.9,2),1.1,.91,true);
 }));
};
strokes.ropeflow=c=>{
 const {a,b,seed:k,dash,r,wall}=c;
 texture(c,(x,y)=>{
    const q=patch(c,x,y),{v,X,edge}=cells(x,y,11,13,k);
    const u=y+3.18*cos(x*.174)+sin(y*.18+x*.083)+q*.46;
    if(wall&&y<c.h*.7||noise(x/19,y/13,k+11)>.234)return [bands(a,edge<.81?.71:2.92+q*.73+v+X*1.67),edge<.81?74:122+q*14,225];
    const w=mod(u,5.9);
    return [bands(a,w<1?.6:w<2?2.1:4.2+q*.63-.56*(w-3.3)),w<1?72:w<2?119:184-w*8,219];
 },each=>each(9,(x,y,i)=>{
    if(i%3)trace(c,x,y,9,.58,[a[0],a[1],a[5]],.16);
    else pit(c,x,y,r(.84,1.94),.9,.81);
 }));
};
export function wallPaint(f){
 const c=canvas(96,48,f,f.seed+3103,true);c.wall=true;strokes[f.key](c);
 // 外露端面长两格、取上方 .72 格。最外两列回到同一沉积高度。
 const {p,rg}=c;
 for(let j=0;j<48;j++){
   const base=p.get(0,j),h=rg.get(0,j);
   for(let i=0;i<4;i++){
     const k=1-i/4;
     p.px(95-i,j,base,k);rg.px(95-i,j,h,k);
   }
 }
 return {p,rg};
}
strokes.clay=c=>{
  const {a,b,seed:k,fill,r,oval,put}=c;
  fill((x,y)=>{
    const q=patch(c,x,y),v=noise(x/3,y/3,k)*1.29;
    const cell=cells(x+v+.65*q,y+noise(x/4,y/5,k+7),12.5,11.6,k+71,.32,.29);
    const {edge:e,X,Y,v:f}=cell;
    const lit=Y-X*.6<.04;
    const dry=4.42+(f-.5)*2.47+.87*q+.55*(X-Y);
    if(e<.43+(f>.76?.2:0))return [e<.24?a[0]:b[1],40,143];
    if(e<1.24)return [lit?bands(a,dry+2.09):bands(a,dry-1.8),lit?205:168,198];
    if(e<2.05&&q>.13)return [bands(a,dry+1),174,213];
    return [bands(a,dry),119+q*18+37/(e+.2),c.rough];
  });
  for(let j=0;j<3;j++)trace(c,r(0,48),r(0,48),r(6,14),r(0,TAU),[b[0],a[2],a[6]],.24);
  for(let j=0;j<5;j++){
    const u=r(1,46),v=r(1,46);
    for(let i=0;i<5;i++){
      const x=u+r(-4,4),y=v+r(-2,2);
      oval(x,y+.86,1.05,.85,b[1],77,192,.86);put(x,y,i?b[4]:b[5],189,171);
    }
  }
  c.drifts(9,3,.23);
};
strokes.slate=c=>{
  const {a,b,seed:k,fill,r,dash,put}=c;
  const tilt=.53+r(-.08,.08);
  fill((x,y)=>{
    const v=y+x*tilt,u=x-y*.32;
    const {edge:e,v:f,Y}=cells(u,v+noise(u/5,v/4,k)*1.31,19,5.9,k+35,.29,.36);
    const q=noise(u/9,v/2,k)*1.69+noise(u/3,v/1.15,k+79)*.76;
    const split=mod(v+q*.47+2.5*f,3.6);
    let t=3.76+2.45*(f-.5)+q-Y;
    if(e<.47)t=Y>.04?.75:1.45;
    else if(e<1.1&&Y<.1)t+=1.78;
    else if(split<.62&&f>.38)t-=1.47;
    if(f>.79&&e<.65&&Y<-.12)return [b[q<.12?2:3],156,193];
    return [bands(a,t),e<.43?68:122+33*(t-3.5)*.55,c.rough+14*q];
  });
  for(let j=0;j<18;j++){
    const x=r(-8,44),y=r(1,54),d=r(2.4,13.3),z=y-d*tilt;
    dash(x,y,x+d,z,a[1],70,208,.79);
    if(j%2===0)dash(x+1,y-.94,x+d*.81,z+d*tilt*.19-.94,j%6===0?b[3]:a[6],163,158,.86);
    if(j%5===1)put(x+1,y-1,b[4],175,156);
  }
  c.drifts(12,3,.29,-tilt);
};
// 两组弧线在近处相切，池唇上留白，旧水线像等高线一样被截断。
strokes.travertine=c=>{
  const {a,b,seed:k,fill,r,put}=c;
  fill((x,y)=>{
    const q=patch(c,x,y);
    const h=y+x*.27+4.9*sin(x*.21+.026*y+k)+2.7*sin(x*.097-y*.082+k*.01)+q*.91+
      3.25*sin(x*.089+y*.047+k*.87)+9.4*noise(x/40,y/29,k+271);
    const d=mod(h+3.2*sin(y*.149+x*.04),12.3);
    const depth=noise(x/19,y/8,k+4);
    if(d<1.25)return [a[8],202,194];
    if(d<2.2)return [a[6],172,205];
    if(d<3.37)return [b[depth<-.11?2:3],72,147];
    if(d<4.4)return [a[4],99,182];
    if(depth<-.03&&d<8.72)return [b[d<5.8?3:depth<-.25?4:5],91,122];
    return [bands(a,5.3+q*.94+(d>10.6?.88:0)),127+q*8,209];
  });
  for(let j=0;j<9;j++){
    const x=r(1,47),y=r(1,47);pit(c,x,y,r(.8,1.53),.7,.62,true);
    put(x+1,y-1,a[7],163,191);
  }
  c.drifts(8,3,.18);
};
strokes.halite=c=>{
  const {a,b,seed:k,fill,r,put,p,rg}=c;
  fill((x,y)=>{
    const mass=patch(c,x,y,1.32);
    const {edge:e,v:f,Y}=cells(x+.65*mass,y+noise(x/4,y/4,k+6),14,13,k+3,.27,.47);
    const salt=field(x/2,y/2,k+43);
    if(f<.173&&e>1.35)return [bands(b,1.6+mass*.66+salt),68+salt*15,108+salt*62];
    if(e<.54&&salt<.59)return [a[mass<0?2:3],85,198];
    if(e<1.27+salt*1.39)return [a[e+salt<1.7?8:7],202-salt*15,111+salt*48];
    return [bands(a,5.18+(f-.42)*1.9+mass*.71+salt*.84),126+salt*18,190+14*mass];
  });
  for(let i=0;i<19;i++) {
    const x=r(2,45),y=r(2,45);
    if(rg.get(x,y)[0]<118)continue;
    for(let k=0;k<5;k++){
      const u=x+r(-3,3),v=y+r(-1.7,1.7);
      put(u,v+1.04,a[3],124,172,.68);put(u,v,a[7],189,138);
    }
  }
};
strokes.alluvium=c=>{
  const {a,b,seed:k,fill,r}=c;
  fill((x,y)=>{
    const q=patch(c,x,y),d=y+.34*x+2.8*sin(x*.17);
    return [bands(a,3.88+q+sin(d*.59)*.73),123+q*13,223];
  });
  c.drifts(35,3.6,.31,-.32);
  const slate=ramp('30282e 443439 63423e 86504b a65f4d bd7861 d8a473');
  for(let j=0;j<238;j++){
    const x=r(-3,51),y=r(-2,50),shift=cos((y+x*.34+2.8*sin(x*.17))*.317);
    if(shift<-.47&&r()>.18)continue;
    const t=shift>.38?r(1.64,4.87):r(.87,2.08),palette=r()<.54?b:r()<.29?slate:a;
    pebble(c,x,y,t,t*r(.48,.83),palette,r(2,palette.length-1.92),-.47);
  }
};
// 主波跨过整个格口，正负半轴平滑相接。支波只在波腹内分叉。
strokes.flowstone=c=>{
  const {a,b,seed:k,fill,r}=c;
  fill((x,y)=>{
    const q=patch(c,x,y);
    const wet=field(x/16,y/14,k+26);
    const {edge:e,d,v:f}=cells(x+2.4*sin(y*.23)+q*.91,y+q*1.73,25,17.2,k+287,.38,.12);
    const shelf=y*.724+x*.27+4.39*sin(x*.17+q*.38)+1.6*q;
    const h=mod(lerp(shelf,d*18+.76*q,clamp(1.8*(.81-wet)))+2.1*wet,5.77);
    if(wet>.52){
      const t=mod(shelf,10.18);
      return [bands(a,4.46+q*.94+(t<1.41?1.76:t<4.68?.39:t>8.1?-1.21:0)),127+q*22,153+q*18];
    }
    if(d<.093&&f<.7)return [b[1],58,112];
    if(d<.136&&f<.7)return [a[7],176,136];
    let t=4.44+q*.78+1.17*(f-.4)+(h<1.16?-1.36:h>3.04?1.69:0)+(e<1.1?.85:0);
    return [f<.28?mix(bands(a,t),bands(b,t-1.9),.59):bands(a,t),123+t*5+11*q,148+t*7];
  });
  for(let i=0;i<8;i++)pit(c,r(1,47),r(1,47),r(.79,2.21),r(.65,1.1),.77,true);
  c.drifts(5,3,.2);
};
strokes.granite=c=>{
  const {a,b,seed:k,fill,r,oval}=c;
  fill((x,y)=>{
    const n=patch(c,x,y),{d,edge:e,Y,v:f}=cells(x,y,18.2,15.3,k,.32,.25);
    const moss=field(x/6,y/5,k+4)+n*.16+.13*d;
    if(e<.6)return [a[0],47,187];
    if(moss>.679)return [bands(b,2.2+n+2.12*(moss-.53)+noise(x/2,y/2,k+3)*2),146+21*moss,208];
    const p=4.82+1.32*(f-.5)-1.13*Y+n*.66+noise(x/1.45,y/1.31,k)*2.72;
    return [bands(a,p-1.71*d+(e<1.4?-1.48:0)),156-d*64,196+n*27];
  });
  for(let i=0;i<55;i++){
    const x=r(1,47),y=r(1,47);
    if(c.p.get(x,y)[1]<c.p.get(x,y)[0])oval(x,y,r(.69,1.46),r(.55,1.39),i%2?a[2]:a[7],143,211,.74);
  }
  c.drifts(17,2.65,.3);
};
// 已验 B31 GEO-13A、03A 顶面最外侧半行，整边镜像；新片可直接拼向旧地基。
const lips={
  peat:ramp('523f38 515b38 63703b 515b38 515b38 896147 523b38 30434c 263040 30434c 30434c 524338 30434c 5b4c3a 515b38 515b38 4f3e37 4f3d37 263040 30434c 523d38 515038 515b38 63703b'),
  forest:ramp('5c4e39 555a38 515b38 565438 63553a 98714a 624639 624639 624639 624639 513a34 624739 605639 63703b 515b38 564737 624639 513a34 433136 513a34 624639 624639 5c5739 565938')
};
export function roadDistance(x,z,arms){
  let d=Math.hypot(x,z);
  if(arms.includes(z<0?'N':'S'))d=Math.min(d,abs(x));
  if(arms.includes(x<0?'W':'E'))d=Math.min(d,abs(z));
  return d;
}
function footway(c,id,arms) {
  const {p,rg,put,f,r,seed:k}=c,{pavers:a}=f;
  const shoulder=id==='C2',rising=id==='C3',leaving=id==='C4',fork=id==='C5';
  for(let y=0;y<48;y++)for(let x=0;x<48;x++){
    const u=x-23.5,v=y-23.5,d=roadDistance(u,v,arms);
    const q=patch(c,x,y),m=noise(x/3,y/4,k+4),sh=noise(u/4,v/8,k);
    const width=shoulder?10.33:rising?11.3+v*.083:leaving?11.26-v*.087:12.5;
    const l=d+q*1.62+sh;
    if(l>width+4.5)continue;
    let i=2.32+q*.73+sh*1.63+m*.72-.037*d;
    i+=.38*cos(u*.69+sh)-.16*cos(v*.57+q);
    if(shoulder)i-=.21;
    if(rising)i-=.46+.32*v/23.5;
    if(leaving)i+=.24-.28*v/23.5;
    if(d>width-2.3)i-=.99;
    if(f.key==='dune'||f.key==='silt')i+=.28*clamp(1-d/12);
    if(f.key==='tuff'||f.key==='travertine')i-=.19;
    if(fork)i+=.28*clamp(1-d/10);
    let ink=mix(bands(a,i),p.get(x,y),clamp(.09+q*.066+(shoulder?.09:0)));
    let h=111+q*14,rough=182+13*q;
    if(f.key==='dune'){
      if(abs(l-width)<1.41)ink=mix(ink,a[1],.77);
      if(d<5.2)ink=mix(ink,a[3],.36);
    }
    if(f.key==='silt'){
      rough=97+q*22;
      if(m<-.26)ink=mix(ink,f.inclusion[3],.45);
      if(d<6.4)ink=mix(ink,a[3],.23*clamp(1-d/10));
      if(l>width-.71&&l<width+2.13){ink=f.primary[q>0?6:4];h=159;rough=171;}
    }
    if(f.key==='halite')rough=143+q*17;
    if(rising&&v>6&&abs(v+1.61*sin(x*.29)+q*1.56-15)<1.37) ink=i<1.16?a[0]:tint(ink,.83);
    if(leaving&&v<-7.5&&abs(v+q*2.67+14.5)<1.82)ink=tint(ink,1.13);
    put(x,y,ink,h,rough,clamp((width+3.66-l)/3.84));
  }
  // 碎屑压入路身，不把硬粒做成高出路心的障碍。
  for(let j=0;j<(shoulder?42:29);j++){
    const x=r(2,46),y=r(2,46),d=roadDistance(x-23.5,y-23.5,arms);
    if(d>13||(d<6&&j%3))continue;
    const bank=f.inclusion,h=f.key;
    if(h==='alluvium'&&j%3!==0){
      const s=r(1.18,2.36);pebble(c,x,y,s,s*.65,j%4?bank:f.primary,3.2,-.25);
    }else if(['slate','prism','cullet'].includes(h)){
      const dx=r(1,4);
      c.dash(x,y,x+dx,y-.51*dx,f.primary[1],76,190,.72);
      c.dash(x,y-1,x+dx*.8,y-.41*dx-1,f.primary[6],142,165,.72);
    }else if(h==='travertine'||h==='flowstone'||h==='tuff'){
      pit(c,x,y,r(.65,1.4),.74,.59,true);
    }else if(h==='dune'){
      const m=cos(.16*x)*.51;
      c.dash(x,y,x+2.91,y+m,a[0],91,212,.55);
      c.dash(x,y-1,x+2.91,y+m-1,a[4],133,217,.73);
    }else if(h==='silt'){
      c.dash(x,y,x+r(.76,3.1),y,bank[4],107,91,.68);
      if(d>8&&j%2)c.put(x-1,y,f.primary[6],151,169);
    }else{
      const tone=h==='halite'?f.primary[7]:h==='ash'?bank[2]:h==='granite'?f.primary[6]:bank[4];
      for(let i=0;i<3;i++){
        const u=x+r(-1.8,1.8),v=y+r(-1,1);
        put(u,v+1,a[0],92,182,.6);put(u,v,tone,136,158,.73);
      }
    }
  }
  for(let j=0;j<(shoulder?38:18);j++){
    const x=r(3,45),y=r(3,45),d=roadDistance(x-23.5,y-23.5,arms);
    if(d<8||d>17)continue;
    const dir=x>23?1:-1;
    put(x,y,a[0],107,178,.77);put(x+dir,y-1,a[3],132,176,.67);
  }
}
const plain=new Map();
function deposit(f,v){
  const key=f.key+v;
  if(!plain.has(key)){
    const c=canvas(48,48,f,f.seed+v*773);
    strokes[f.key](c,v);
    plain.set(key,{p:c.p,rg:c.rg});
  }
  return plain.get(key);
}
function hem(c,arms,grid) {
  const {f,p,rg,seed:k,put}=c,original=deposit(f,7),organic=['peat','silt','granite'].includes(f.key);
  for(let y=0;y<48;y++)for(let x=0;x<48;x++){
    const h=Math.min(x,y,47-x,47-y);
    if(h>5)continue;
    const side=h===y?'N':h===x?'W':h===47-x?'E':'S',along=side==='N'||side==='S'?x:y;
    const d=Math.min(along,47-along),offset=23.5-d,canWalk=arms.includes(side);
    if(grid&&!canWalk)continue;
    let ink=original.p.get(d,h),[height,rough]=original.rg.get(d,h);
    if(organic){
      const peat=f.key==='peat';
      ink=lips[peat?'peat':'forest'][d];
      rough=peat?([7,8,9,10,12,18,19].includes(d)?77:195):240;
      height=128;
    }
    if(grid){
      const [s,t]=worldUV(x+.5,y+.5,grid,1/48);
      ink=regionPaint(f).p.get(Math.floor(s),Math.floor(t));
      [height,rough]=regionPaint(f).rg.get(Math.floor(s),Math.floor(t));
    }
    if(canWalk){
      const q=noise(offset/4,.19,f.seed)*1.94+noise(offset/2,2.5,f.seed+1)*.92;
      const u=clamp((14.1+q-offset)/3);
      ink=mix(ink,bands(f.pavers,2.31+q-offset*.041),u);
      height=lerp(height,113+q*14,u);
      rough=lerp(rough,f.key==='silt'?104:182+11*q,u);
    }
    let power=h===0?1:clamp(.85-h*.301+noise(x/4,y/4,k+129)*.59);
    if(f.key==='dune'&&(side==='N'||side==='S')&&!canWalk&&h>0)power=0;
    if(organic&&h>0)power=clamp(power+.21-h*.036);
    put(x,y,ink,height,rough,power);
  }
}
export function tilePaint(f,id='A1',variant=0,arms='',grid) {
  const c=canvas(48,48,f,f.seed+variant*773+id.charCodeAt(1)*727);
  if(grid){
    const {p,rg}=regionPaint(f);
    for(let y=0;y<48;y++)for(let x=0;x<48;x++){
      const [s,t]=worldUV(x+.5,y+.5,grid,1/48);
      const i=floor(s),j=floor(t);
      c.p.px(x,y,p.get(i,j));c.rg.px(x,y,rg.get(i,j));
    }
  }else{
    const raw=deposit(f,variant);
    c.p.data.set(raw.p.data);c.rg.data.set(raw.rg.data);
  }
  if(arms)footway(c,id,arms);
  hem(c,arms,grid);
  return {p:c.p,rg:c.rg};
}
export function clearSurfaces(){plain.clear();regions.clear();}

// 连铺时将同一种材料画满 5 × 5 格。顶部按格址取 UV，切边、坡道和洼坑也可取用。
// grid 为 [格心 X, 格心 Z, 绕 Y 负向四分之一圈数]。米字路口按局部方向落笔。
// 这里返回以纹素为单位的坐标。方块边界落在纹素边界，端面不会取到另一层。
export const period=5;
export function worldUV(u,v,[x,z,t],unit=1){
  const a=u*unit-.5,b=v*unit-.5;
  const [X,Z]=[[a,b],[-b,a],[-a,-b],[b,-a]][t];
  return [48*(x+.5+X),48*(z+.5+Z)];
}
const regions=new Map();
export function regionPaint(f){
  if(regions.has(f.key))return regions.get(f.key);
  const W=period*48,k=f.seed+7861,c=canvas(W,W,f,k,true);
  // 只在整幅画布的回卷口过渡，内侧的风纹、游丝和矿脉按连续坐标直接穿格。
  function baseBrush(cb){
    c.fill((x,y)=>{
      if(f.key==='dune')return cb(x,y);
      const weight=u=>clamp(1.23-u/15+noise(x/7,y/7,k+5)*.48);
      const u=weight(x),v=weight(y);
      const two=(a,b,t)=>[mix(a[0],b[0],t),lerp(a[1]??128,b[1]??128,t),lerp(a[2]??f.rough,b[2]??f.rough,t)];
      const row=j=>u===0?cb(x,j):two(cb(x,j),cb(x+W,j),u);
      return v===0?row(y):two(row(y),row(y+W),v);
    });
  }
  for(let j=0;j<period;j++)for(let i=0;i<period;i++){
    const dx=48*i,dy=48*j;
    const offset=brush=>(x,y,...args)=>brush(x+dx,y+dy,...args);
    const local=paint=>({get:offset((x,y)=>paint.get(x,y))});
    const piece={...c,p:local(c.p),rg:local(c.rg),region:true,xoff:dx,yoff:dy,
      r:rand(k+i*383+j*853),put:offset(c.put),oval:offset(c.oval),
      dash:(x,y,a,b,...args)=>c.dash(x+dx,y+dy,a+dx,b+dy,...args),
      fill:i||j?()=>{}:baseBrush};
    strokes[f.key](piece,0);
  }
  regions.set(f.key,{p:c.p,rg:c.rg});
  return regions.get(f.key);
}
