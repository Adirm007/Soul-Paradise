// 断面的局部 UV 沿边展开，每格 48 纹素。上部土层与深部夹层独立于顶纹。
import {TAU,clamp,mix,tint,mod,field,range,rand,ramp,lerp} from './pixel.mjs';
import {strata} from './subsoil.mjs';
import {canvas,noise,bands,cells,pit,pebble,trace,helix} from './brushes.mjs';
const {sin,cos,abs,floor}=Math;
const rockDust=ramp('292531 3f353d 574852 796465 977e72 c3a47d');
const glaze=ramp('232331 2a3043 394758 525f6e 748586 a09d8a');
const wall={};
wall.clay=(c,x,y,h,n,q)=>{
  const {a,b}=c,m=h+1.34*n+.94*sin(x*.33);
  if(m<5.15){
    const d=mod(x+.18*y+n,13.7);
    if(d<.9)return [a[0],62,166];
    return [bands(a,5+n+(m<1.45?1:-.15)-(m>3.61?1.46:0)),163+q*26,228];
  }
  const dry=m>10&&m<17||m>24&&m<29;
  const base=dry?bands(a,3.8+n+q*.62):bands(b,1.85+n+.67*q);
  if(abs(m-18.8)<1.08||abs(m-31)<1.1)return [a[0],63,156];
  return [base,112+31*q+(dry?19:-12),dry?205:131+q*25];
};
wall.slate=(c,x,y,h,n,q)=>{
  const {a,b}=c;
  const v=h+.55*x+sin(x*TAU*3/96)+.4*n;
  const {edge:e,v:k,Y}=cells(x-.33*h,v,18.2,5.2,c.seed,.33,.36);
  if(e<.33&&k>.8)return [bands(b,2.2+q),117,174];
  const t=e<.43?.35:e<1.28?(Y>0?2.15:5.5):2.59+q+k*2.22+.65*n;
  return [bands(a,t),75+t*14,192+q*35];
};
// 两格一个完整的水位周期。矿层在半程接头回到相同高度，中间顺着退水线分岔。
export function limeBand(s){
  const u=s*TAU;
  return 1.92*sin(u)+1.38*sin(2*u)+.58*sin(5*u)-.62*sin(3*u)+.27*sin(9*u);
}
wall.travertine=(c,x,y,h,n,q)=>{
  const {a,b}=c,d=h-limeBand((x+.5)/96)+.62*sin(x*TAU/24+.6*sin(h*.31))+n*.76;
  const t=mod(d,8.5);
  if(d>21&&t<2.54)return [b[t<1.3?1:2],99,177];
  const col=bands(a,(t<1.39?3.72:t<3.09?6.8:5.16)+q+n);
  return [col,t<1.39?92:152+q*24,204];
};
wall.halite=(c,x,y,h,n,q)=>{
  const {a,b}=c,d=h+1.85*n+q;
  if(d<8.73)return [bands(a,d<2.73?7+n:5.7+n+q*1.66),171+n*18,115+q*37];
  const bed=mod(d+.76*sin(x*.13),10);
  return [bands(b,(bed<1.5?1.2:bed<3.34?3.1:1.92)+q+n*.73),96+q*21,135+q*44];
};
wall.alluvium=(c,x,y,h,n,q)=>{
  const d=h+2.3*sin(x*TAU/48)+1.21*n;
  const coarse=d<8||d>12&&d<19||d>24&&d<33;
  return [bands(c.a,(coarse?2.32:4.61)+n+q),112+q*25,219];
};
wall.dune=(c,x,y,h,n,q)=>{
  const d=h+n*.7+2.76*sin(x*TAU/48)+1.77*sin(x*TAU/96+h*.33);
  const t=mod(d,10),diagonal=mod(x*.34+h+n,3.33);
  const a=t<1.16?1.76:t<2.46?5.81:t<4.53?4.27:t<8.5?(diagonal<1.1?3.7:4.65):3.21;
  return [bands(c.a,a+q*.82+n*.48),122+q*23,241];
};
wall.clinker=(c,x,y,h,n,q)=>{
  const {a,b}=c,v=h+.21*x+q;
  const {edge:e,v:f,Y}=cells(x-.18*h,v,10.61,7.31,127,.36);
  if(e<.51)return [a[0],65,217];
  if(f<.18)return [bands(glaze,2.39+n-Y),139+q*24,111];
  if(f>.76)return [bands(b,3.56+n+q-Y),153+q*31,203];
  return [bands(a,3.47+n+q-2.33*Y),137+q*32,217];
};
// 每半幅都有不同的断折，三处安装口的矿心同高。剖面挤出和纹理均只调用这条轨迹。
export function oreLine(s){
  const t=s*TAU;
  return 15.2+5.49*sin(t)+2.36*sin(3*t)+1.72*sin(4*t)+.68*sin(8*t)+1.8*sin(2*t);
}
wall.ore=(c,x,y,h,n,q)=>{
  const {a,b}=c;
  const seam=abs(h-oreLine((x+.5)/96)+n*.71);
  const joint=mod(x+.44*h+n*1.56,11);
  if(seam<2.63+q*.91)return [bands(b,(seam<1.13?4.05:2.68)+q+n),154+q*47,159+q*21];
  if(joint<1.19)return [b[0],67,142];
  if(seam<4.44)return [b[1],89,116];
  return [bands(a,3.36+q+n-(joint<2.34?1.43:0)),118+n*21,206];
};
wall.ash=(c,x,y,h,n,q)=>{
  const t=h+1.17*sin(x*TAU/48)+n*.76;
  if(t<5.8)return [bands(c.a,5.53+n+q),149,241];
  const bed=mod(t,12.35),coarse=bed>6.22;
  if(coarse)return [bands(c.b,2.61+q+n),107+n*35,218];
  return [bands(c.a,(bed<1.34?5.18:3.57)+q+n),111+q*24,232];
};
wall.cullet=(c,x,y,h,n,q)=>{
  const {a,b}=c;
  const dist=Math.hypot(mod(x+11,39)-19.5,(h-17+4*sin(x*.127))*1.27);
  const v=h+4.18*sin(x*TAU*3/96+q*.46)+1.56*n;
  const shell=dist<10+2*q;
  const t=mod(shell?dist:v,shell?3.55:7.1);
  let col=bands(a,2.8+q+n+(t<.95?-1.5:t<1.89?2.14:.28));
  if(v>23&&!shell)col=mix(col,bands(b,2.91+n+q),.36);
  return [col,t<1?91:161+16*q,133+q*29];
};
wall.prism=(c,x,y,h,n,q)=>{
  const d=x+.079*h+.32*q;
  const i=floor(d/10.66),side=mod(d,10.66),step=mod(h+1.81*q+sin(i*29)*5,17.2);
  let t=3.64+sin(i*71)*.86+q*.66+n*.56;
  t+=side<.94?-3:side<2.11?1.67:side>7.72?-1.25:0;
  if(step<1.12)t-=1.67;else if(step<1.94)t+=.97;
  return [bands(c.a,t),side<1.12?58:126+q*28,214];
};
wall.tuff=(c,x,y,h,n,q)=>{
  const d=mod(h+.69*n+1.26*sin(x*TAU/48),15.4);
  const t=d<1.67?1.9:d<3.86?5.79:d<8?4.46:d<9.3?2.91:d<11.43?4.84:3.27;
  return [bands(c.a,t+n+q),106+8*t+q*18,219];
};
wall.flowstone=(c,x,y,h,n,q)=>{
  const u=x+1.1*sin(.29*h)+.74*n,d=mod(u,8.11);
  const v=h+3.83*cos(u*TAU/23)+.74*n;
  const t=mod(v,6.21);
  const layer=t<1?-.89:t<2?1.32:0;
  return [bands(c.a,4.5+(d<1.1?-2.76:d<2.72?1.57:d>6.26?-.89:.32)+layer+q),d<1.1?76:155+q*18,161+q*31];
};
wall.silt=(c,x,y,h,n,q)=>{
  const t=h+1.8*sin(x*TAU/48)+q,scar=abs(mod(t+2.12*n,12)-6);
  if(scar<1.3)return [c.b[q<0?0:1],79,103];
  return [bands(c.a,2.94+n+q+(t<6.51?1:0)+(scar<2.77?.72:0)),112+q*26,131+q*32];
};
wall.granite=(c,x,y,h,n,q)=>{
  const {a,b,sub}=c,t=h+2.72*n+q;
  if(t>18)return [sub.get(x,y),112+q*36,206+q*23];
  if(t<3.84)return [bands(b,3.26+q+n),151+n*22,207];
  const {edge:e,d}=cells(x+n,h,15,12,773);
  return [bands(a,4.9+n+1.74*q-2*d-(e<.87?2.12:0)),151+q*18,217];
};
export function wallPaint(f){
  const c=canvas(96,48,f,f.seed+822,true);
  const {a,b,r,seed:k,put,oval,fill,drifts,rg,p}=c;
  if(f.key==='peat'){
    const peat=strata(true);
    rg.fill((x,y)=>[112+floor(noise(x/5,y/5,443)*69),y>42?178:y>25?147:95,0]);
    return {p:peat,rg};
  }
  if(f.key==='granite')c.sub=strata(false);
  fill((x,y)=>{
    const n=noise(x/8,y/4,k)*1.48+noise(x/4,y/2,k+33)*.93;
    const q=noise(x/2.42,y/1.7,k+35)*1.6+noise(x/4,y/6,k+38);
    return wall[f.key](c,x,y,47-y,n,q);
  });
  switch(f.key){
    case 'clay':
      for(let i=0;i<42;i++){
        const x=r(0,96),y=r(13,41),w=r(.66,1.87);
        oval(x,y-.57,w+.64,w*.82,a[0],68,125,.89);
        oval(x,y,w,w*.8,i%4?b[4]:a[6],158,216);
      }
      for(let j=0;j<7;j++)trace(c,r(0,96),46,r(3.2,8),3.13,[a[0],a[1],a[5]],.07);
      break;
    case 'slate':
      for(let j=0;j<62;j++){
        const x=r(0,96),y=r(6,46),d=r(3.13,14.67);
        c.dash(x,y,x+d,y+d*.55,a[0],79,192,.8);
        c.dash(x,y+.91,x+d*.83,y+.91+d*.45,j%6? a[6]:b[4],178,179,.76);
      }
      break;
    case 'travertine':case 'tuff':case 'clinker':
      for(let i=0;i<77;i++) {
        const x=r(0,96),y=r(4,46),s=r(.63,2.16);
        if(f.key==='tuff'&&i%5===3)pebble(c,x,y,s*1.51,s*1.22,b,3,0);
        else pit(c,x,y,s,r(.53,.98),f.key==='travertine'?.62:.88,i%2===1);
      }
      break;
    case 'halite':
      for(let j=0;j<85;j++){
        const x=r(0,96),y=r(37,46);
        put(x,y,a[3],97,178);put(x+1,y,a[7],179,109);
        if(j%2)put(x+1,y+1,a[8],176,134);
      }
      break;
    case 'ash':case 'alluvium':
      for(let i=0;i<340;i++){
        const x=r(0,96),t=r(1,40),s=f.key==='ash'?
          (mod(t,12)<6?r(.46,.85):r(.87,1.88)):
          (t<8?r(1.6,3.9):t<13?r(.59,.83):t<20?r(1,2.46):t<23?.62:r(.96,3.47));
        const y=47-t+1.66*sin(x*TAU/48);
        pebble(c,x,y,s,s*r(.44,.87),i%3?b:a,r(2.6,4.49),.2);
      }
      break;
    case 'ore':
      for(let i=0;i<17;i++){
        const x=r(0,96),y=47-oreLine((x+.5)/96);
        trace(c,x,y,r(4.93,16.46),3+r(-.17,.17),[b[0],b[1],b[3]],.19);
      }
      break;
    case 'cullet':
      for(let i=0;i<36;i++)pit(c,r(0,96),r(2,46),r(.68,1.82),.96,.73);
      break;
    case 'flowstone':
      for(let j=0;j<5;j++){
        const x=r(0,96),y=r(21,43);
        for(let i=4;i>=0;i--)oval(x+.33*i,y-1.51*i,1.69*i+1,1.67*i+1,i%2?b[2]:a[6],117+i*5,165,.68);
      }
      break;
    case 'granite':case 'silt':
      for(let i=0;i<12;i++)trace(c,r(0,96),45,r(8,21),r(2.18,4.18),['#31212a','#865031','#c48b52'],.06,.94,true);
      break;
  }
  drifts(f.key==='dune'?38:26,4.6,.264,f.key==='slate'?.54:0);
  return {p,rg};
}
