// 矿道到田埂间共用的像素画笔。只写材料本身，入射光和接触影由现场投射。
import {Paint,field,rand,ramp,mix,mod,clamp} from './pixel.mjs';
const dyes={
  earth:['压实砂土','372430 523532 734938 936143 a8774f c59462 deb27a f2d99e'],
  mud:['湿泥与沟底','262131 392a32 493337 63483f 815d47 99755b b69a6b dbbc8b'],
  salt:['井盐结壳','4e475f 76687d 92879a ada5ab c9bcbd e3d6c9 f0e4d1 fdf4df'],
  tessera:['磨圆冷玻璃','233045 344259 48627a 698799 82a4ac a2c0be c0d8c8 e4ebd9'],
  canvas:['粗织亚麻','503939 755043 956c51 b68e64 c6a97c d8bd92 eace9f f6e1b6'],
  felt:['靛染羊毛毡','20243d 2d304a 3b415e 4d5876 606d85 858d9b aab0ac e0d8bf'],
  straw:['干草与柳篾','573136 79412e 93532f b27338 c98e43 d9a452 efc879 ffdf9a'],
  leaf:['折脉叶片','322930 554440 86684a aa8d61 c2af7a d7ce95 ebe8bb fff8d3'],
  bloom:['花瓣与杯菌','513039 834644 a76452 c78363 dea177 f0c096 f5dcaf fdf2d0'],
  crystal:['含金属矿粒','161627 252337 36354b 514c66 675f77 887c8a b2a391 ecc78f'],
  char:['焦木炭灰','161421 211d2b 2c252d 38303b 54454a 6d615d 8d8174 c6b396'],
  wick:['余烬和灯芯','561d24 7c2922 b73b1b e86c20 f59838 fde16d fff2b8 fff8e3'],
  sap:['树脂与茎汁','754632 a36d43 c89356 d9ae60 edc975 f6d987 f8eeb1 fff9dd']
};
export const dyeCards=Object.fromEntries(Object.entries(dyes).map(([k,[title,h]])=>{
  const t=h.split(' ');return [k,[title,...[1,3,5,7].map(i=>'#'+t[i])]];
}));
const wave=(s,m)=>Math.sin(2*Math.PI*s/m);
export function dyed(key){
  const [,code]=dyes[key],color=ramp(code),seed=8582+Object.keys(dyes).indexOf(key)*539,r=rand(seed);
  const p=new Paint(96,96);
  const tex=(x,y,a,b)=>field(x/a,y/b,seed+a,96/a,96/b);
  const level=(v)=>color[clamp(Math.round(v),0,7)];
  const fabric=key==='canvas'||key==='felt',mineral=key==='salt'||key==='crystal'||key==='tessera';
  const fine=key==='leaf'||key==='bloom';
  p.fill((x,y)=>{
    const X=x&~1,Y=y&~1,s=tex(X,Y,16,12),m=tex(X,Y,6,4);
    let v=1+s*2.6+m*1.6;
    if(fabric){
      const base=(x+(y>>1)*2)%4;
      const weft=base<2?(y%2?.4:-.42):(x%2?.7:-.54);
      v+=weft+.27*wave(x,8)+.46*wave(x,32)+.42;
    }else if(fine){
      // 叶中心浅中脉和侧脉。叶形用局部 0..1，花瓣从花托向外展。
      const u=Math.abs(x-48),vein=mod(y-u*.52+3*wave(y,48),16);
      v=3.4+tex(x,y,3,16)*1.8+s*.7+.55*wave(x,24)-.59*u/48;
      v+=key==='leaf'?(u<2?1.6:vein<2?.9:vein<4?-.48:0):.55*wave(x+y*.125,12);
    }else if(mineral){
      const q=tex(X,Y,12,8)+.015*wave(y,48),line=mod(q*6,1);
      v=.45+Math.floor(q*5)*.73+1.6*m+(line<.12?1.7:line>.91?-.7:.17);
      if(key==='salt')v+=.8;
    }else if(key==='straw'||key==='char'){
      const strand=mod(y+Math.round(1.92*wave(x,48)),8);
      v=1.78+tex(X,y,24,2)*3.4+.69*s+(strand<1?-1.1:strand===1?.82:0);
      if(key==='char')v-=.95;
    }else if(key==='wick'||key==='sap'){
      v=1.43+tex(x,y,8,24)*3.27+1.61*wave(x+y/2,24)+.6*s;
    }else{
      const basin=mod(7*tex(X,Y,24,12),1);
      if(key==='mud')v+=basin<.15?-.98:.12;
      v+=.5*wave(y,24);
    }
    return level(v);
  });
  const n=fine?80:fabric?54:127;
  for(let i=0;i<n;i++){
    const x=r(0,96),y=r(0,96),d=r(1,2.7);
    if(mineral){
      p.dash(x-d,y+d,x,y,color[1],.54);p.dash(x,y,x+d*1.6,y+1,color[6],.69);
      if(i%7===0)p.dash(x,y-1,x+d,y,color[7],.73);
    }else if(fine||fabric){
      p.dash(x,y,x+r(-1,1),y+r(1,5),i%4?color[3]:color[7],.56);
    }else if(key==='earth'||key==='mud'){
      p.oval(x,y,d,r(.55,1.5),color[1],.65);p.oval(x,y+.8,d*.81,1,color[i%2?4:6],.8);
    }else{
      p.dash(x,y,x+d*r(1,4),y-1,color[i%3?2:6],.56);
    }
  }
  // 露矿的断脉刻在石层里，连续冷面靠不同斜率分区。
  if(key==='crystal')for(const [u,v] of [[9,13],[48,71],[77,45]]){
    for(let i=0;i<33;i++){
      const x=u+i,y=v+Math.floor(i*.31+2*wave(i,17));
      p.dash(x,y,x,y+r(1,4),color[1],.77);
      if(i%5)p.px(x,y+1,mix(color[7],color[4],r()));
    }
  }
  return p;
}
