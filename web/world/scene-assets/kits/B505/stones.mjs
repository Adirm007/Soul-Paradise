// 砾石、层岩与撕裂的柱材。侧壁贴图沿立面延续，顶面另从块石本地坐标投影。
import {TAU,S,rng,clamp,add,sub,mul,lerp,cross,norm,dot,tone,circle} from './geom.mjs';
const {PI,sin,cos,abs,min,max,hypot}=Math;

// 按剖面各圈的弧长与高度对齐纹理。上圈、下圈的顶点数一致，允许凹凸和错位。
export function cliff(b,tex,rings,{c=1,seed=0,height=1.65,y0=0,offset=0}={}){
  const n=rings[0].length,R=rng(seed+17);
  const shade=Array.from({length:n},()=>.87+.23*R());
  const st=(i,v)=>[clamp(offset+.94*i/n),clamp(1-(v[1]-y0)/height,.005,.995)];
  for(let j=1;j<rings.length;j++)for(let i=0;i<n;i++){
    const next=(i+1)%n;
    const v=[rings[j-1][i],rings[j][i],rings[j][next],rings[j-1][next]];
    const col=typeof c==='function'?c(i,j):c;
    const u=[st(i,v[0]),st(i,v[1]),st(i+1,v[2]),st(i+1,v[3])];
    b.face(tex,v,tone(col,shade[i]*(.97+.06*R())),u);
  }
}
export function topUV(p,center,w,d){
  return [clamp(.5+(p[0]-center[0])/w),clamp(.5+(p[2]-center[2])/d)];
}
// 用相邻形状的同编号顶点构成台面，接受破角、多边高差与真孔。
export function rim(b,tex,outer,inner,center,w,d,c=1,up=true) {
  const st=v=>topUV(v,center,w,d);
  const n=outer.length;
  for(let i=0;i<n;i++){
    const k=(i+1)%n,v=[outer[i],inner[i],inner[k],outer[k]];
    b.face(tex,v,typeof c==='function'?c(i):c,v.map(st),[0,up?1:-1,0]);
  }
}
export function cap(b,tex,ring,center,w,d,c=1,up=true){
  const n=ring.length,st=v=>topUV(v,center,w,d);
  for(let i=0;i<n;i++){
    const v=[ring[i],center,ring[(i+1)%n]];
    b.face(tex,v,typeof c==='function'?c(i):c,v.map(st),[0,up?1:-1,0]);
  }
}
// 自下而上收肩。支撑面在下、上环处找平，周缘的棱口各不相同。
export function rock(b,tex,p,r,seed,c=1,n=9,options={}){
  const [x,y,z]=p,[rx,h,rz]=r,R=rng(seed+31),rot=R()*TAU;
  const offsets=circle(n,a=>{
    const t=a+(R()-.5)*2.06/n;
    const j=.87+.19*R();
    return [rx*j*cos(t),rz*j*sin(t)];
  },rot);
  const profile=[[0,.74,.72],[.17,.98,.83],[.68,1,1],[.92,.84,1.19],[1,.67,1.18]];
  const rings=profile.map(([hy,rho],j)=>offsets.map(([u,v],i)=>{
    const m=rho*(.95+R()*.099);
    return [x+u*m+(options.shift??.067)*rx*(hy-.5),
      y+h*(hy+(j===2?(R()-.5)*.32:j===1?(R()-.5)*.17:j===3?(R()-.5)*.093:0)),
      z+v*m+.088*rz*(hy-.5)];
  }));
  const h0=tex==='rock'?.93:1.9;
  cliff(b,tex,rings,{seed,height:h0,y0:y-(h0-h)*R(),c:(i,j)=>tone(c,profile[j][2])});
  cap(b,tex,rings[0],[x,y,z],2*rx,2*rz,tone(c,.55),false);
  cap(b,tex,rings.at(-1),[x,y+h,z],2*rx,2*rz,tone(c,1.13));
  return rings;
}
// 零散盐壳紧贴某一实体三角面。内层色浅，外圈深，边界有天然缺口。
export function vein(b,tri,seed,count=9,tex='travertine',tint=1.39){
  const R=rng(seed+28);
  const [a,p,q]=tri,e=sub(p,a),f=sub(q,a),normal=norm(cross(e,f));
  const point=(u,v,h)=>add(add(a,mul(e,u)),add(mul(f,v),mul(normal,h)));
  for(let i=0;i<count;i++){
    const u=.11+.56*R(),v=.15+.08*sin(u*11)+R()*.056,k=.018+R()*.054;
    const h=.0009+i*.00009;
    b.face(tex,[point(u-k,v,h),point(u-k*.7,v-k*.57,h),point(u+k,v,h),point(u+k*.71,v+k,h)],tone(tint,.8+.34*R()),[[.22,.35],[.24,.35],[.24,.39],[.22,.39]]);
  }
}
export function scrap(b,tex,p,s,seed,c=1){
  const [x,y,z]=p,R=rng(seed+413);
  const ring=circle(5,t=>[x+s[0]*cos(t)*(.76+R()*.22),y,z+s[2]*sin(t)*(.8+R()*.19)],R()*PI);
  const above=ring.map(([u,_,v])=>[x+(u-x)*.51+s[0]*.18,y+s[1]*(.52+R()*.48),z+(v-z)*.63]);
  cliff(b,tex,[ring,above],{c,height:s[1]*4,y0:y-s[1],seed});
  cap(b,tex,above,[x,y+s[1],z],s[0]*2,s[2]*2,tone(c,1.26));
  cap(b,tex,ring,[x,y,z],s[0]*2,s[2]*2,tone(c,.54),false);
}
