// 双笔触。色图只含矿物固有色及凹缝积色，数据图的 R/G 为起伏与粗糙度。
// 掌握固定的离散笔宽，低于一纹素的细节由断笔表示。
import {Paint,range,rand,field,grain,mix,tint,mod,clamp,lerp,rgb,TAU} from './pixel.mjs';

export const bands=(c,n)=>c[clamp(Math.round(n),0,c.length-1)];
export const noise=(x,y,k)=>field(x,y,k)-.5;
export function canvas(w,h,f,seed,wrap=false) {
  const p=new Paint(w,h,null,wrap),rg=new Paint(w,h,null,wrap);
  const {primary:a,inclusion:b,rough}=f;
  const r=rand(seed);
  function put(x,y,ink,height=128,gloss=rough,alpha=1) {
    p.px(x,y,ink,alpha);
    rg.px(x,y,[clamp(Math.round(height),0,255),clamp(Math.round(gloss),0,255),0],alpha);
  }
  function dash(x,y,tx,ty,...args) {
    const n=Math.ceil(Math.max(Math.abs(x-tx),Math.abs(y-ty)))||1;
    for(let i=0;i<=n;i++)put(lerp(x,tx,i/n),lerp(y,ty,i/n),...args);
  }
  function oval(x,y,rx,ry,...args){
    for(let j=Math.ceil(y-ry);j<=y+ry;j++)for(let i=Math.ceil(x-rx);i<=x+rx;i++)
      if(((x-i)/rx)**2+((y-j)/ry)**2<=1)put(i,j,...args);
  }
  function fill(cb){
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const result=cb(x,y);
      if(result)put(x,y,...result);
    }
  }
  // 颗粒分块，选取底色做短断线，棱线只在部分边缘出现。
  function drifts(count,spread=4,contrast=.32,skew=0) {
    for(let n=0;n<count;n++){
      const x0=r(0,w),y0=r(0,h),length=r(2,8),scale=r(.62,.95);
      for(let j=0;j<length;j++){
        const d=r(-spread,spread),x=Math.round(x0+d),y=Math.round(y0+r(-1.8,1.8)+skew*d);
        if(!wrap&&(x<0||y<0||x>=w||y>=h))continue;
        const base=p.get(x,y),[ht,ro]=rg.get(x,y),edge=r()<.38;
        const dark=tint(base,1-contrast*scale);
        put(x,y,dark,ht-27,ro+6,.92);
        if(edge)put(x+(r()<.3?1:0),y-1,tint(base,1+contrast*.88),ht+20,ro-16,.83);
        else if(r()<.35)put(x+1,y,dark,ht-19,ro+6,.67);
      }
    }
  }
  return {p,rg,r,w,h,f,a,b,rough,seed,put,dash,oval,fill,drifts};
}
// 距离场的两次最短距离之差用于结构裂线。选项控制倾斜隔板和近六边形节理。
export function cells(x,y,pitchX,pitchY,k,drift=.34,stagger=.2) {
  const u=x/pitchX,v=y/pitchY,ix=Math.floor(u),iy=Math.floor(v);
  let d=1e8,d2=d,X=0,Y=0,key;
  for(let j=iy-1;j<=iy+1;j++)for(let i=ix-1;i<=ix+1;i++){
    const h=grain(i,j,k);
    const sx=i+.5+((h&65535)/32768-1)*drift+((j&1)-.5)*stagger;
    const sy=j+.5+((h>>>16)/32768-1)*drift;
    const l=(u-sx)**2+(v-sy)**2;
    if(l<d){d2=d;d=l;X=u-sx;Y=v-sy;key=h;}
    else if(l<d2)d2=l;
  }
  d=Math.sqrt(d);
  return {d,edge:(Math.sqrt(d2)-d)*.5*Math.min(pitchX,pitchY),X,Y,key,v:key/4294967296};
}
export function grainMap(f){
  const ctx=canvas(48,48,f,2239,true);
  const {fill,r,oval,p,rg}=ctx;
  fill((x,y)=>{
    const n=field(x/6,y/4,813,8,12)*.66+field(x/2,y/2,114,24,24)*.34;
    return [[225+Math.floor(n*4)*9,224+Math.floor(n*4)*9,225+Math.floor(n*4)*9],80+n*95,230];
  });
  for(let i=0;i<48;i++)oval(r(0,48),r(0,48),r(.6,2.6),r(.6,1.65),i%3?'#c2bdc0':'#fff9ee',i%3?106:190,228,.57);
  return {p,rg};
}
// 软泥、凝灰岩、熔渣上的异形细孔，背壁有底。
export function pit(c,x,y,r,ratio=1,depth=1,light=false){
  const {a,b,oval}=c,h=r*ratio;
  oval(x+.12,y+.47,r+.6,h+.5,a[light?7:5],154,199,.66*depth);
  oval(x,y,r+.23,h+.23,a[2],79,218,.94*depth);
  oval(x,y-.17,r*.76,h*.76,a[0],31,233,depth);
  if(r>1.6)oval(x-r*.29,y-h*.28,r*.39,h*.29,a[1],45,208,depth);
}
// 分带圆砾，各粒有独立的破角、矿物细边和沉降方向。
export function pebble(c,x,y,rx,ry,colors,i,tilt=.23,wet=false) {
  const {put,r}=c,t=tilt*r(-.71,1.1),s=r(-.11,.1),quartz=r()<.21;
  for(let j=Math.floor(-ry-2);j<=ry+2;j++)for(let k=Math.floor(-rx-1);k<=rx+1;k++){
    const u=k/rx,v=(j-k*t)/ry;
    const d=Math.hypot(u,v)*(1+s*Math.sin(Math.atan2(v,u)*3));
    if(d>1.04){
      if(d<1+1.09/Math.max(rx,ry)&&j>=0)put(x+k,y+j,colors[0],63,198,.84);
      continue;
    }
    let b=i+(d>.73?(v<-.24?1.62:-1.69):0)+.43*u;
    if(v>.43)b-=.8;
    if(quartz&&Math.abs(v+.6*u)<.14)b+=1.35;
    put(x+k,y+j,bands(colors,b),118+(1-d)*87,wet?118:184);
  }
}
// 分叉的断裂线、根须和水槽按段落笔。长度在坐标系内，画笔末端自然变细。
export function trace(c,x,y,count,angle,colors,breaks=.18,reach=1,vein=false) {
  const {put,r}=c;
  function arm(x,y,len,ang,k){
    for(let i=0;i<len;i++){
      if(i%4===0)ang+=r(-.49,.49);
      const drop=r();
      if(drop>breaks){
        if(k&&i<len*.69)put(x+.2,y+1,colors[0],58,209,.9);
        put(x,y,k?colors[1]:colors[0],vein?158:68,vein?168:154,.94);
        if(drop>.67)put(x,y-1,colors[2],170,165,k?.96:.61);
      }
      if(k&&i===Math.floor(len*.45))arm(x,y,len*.46,ang+(r()<.5?1:-1)*.9,0);
      x+=Math.sin(ang)*reach;y+=Math.cos(ang)*reach;
    }
  }
  arm(x,y,count,angle,1);
}
export function helix(c,x,y,size,inks,turns=1.4,squash=.81){
  for(let j=0;j<=52;j++){
    const t=j/52,a=t*TAU*turns+.81,d=(.12+.88*t)*size;
    const u=x+d*Math.cos(a),v=y-d*squash*Math.sin(a);
    c.put(u,v+.8,inks[0],84,211,.75);
    if(j%9!==1)c.put(u,v,j%9===2?inks[2]:inks[1],174,178,.88);
  }
}
