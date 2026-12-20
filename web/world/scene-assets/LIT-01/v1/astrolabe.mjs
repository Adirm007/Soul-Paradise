// 偏心铜盘。孔道由灯芯沿射线切穿，外侧口比内侧口更宽。
import {TAU,steps,polar,sub,unit,len} from './workshop.mjs';
export const focus=Object.freeze([0,1.51,0]);
export const lip=Object.freeze({top:1.134,bottom:1.109,inner:.157,outer:.413});
const expand=(focus[1]-lip.bottom)/(focus[1]-lip.top);
const shift=[.017,-.009];
// 角度、距偏心轴半径、孔的外径一半、形状。大孔的星芒沿切线旋转。
const chart=[
  [0,.305,.029,1],[13,.326,.012],[17,.29,.008],
  [42,.29,.011],[53,.306,.017],[64,.296,.01],[74,.309,.014],
  [102,.296,.013],[116,.296,.022,1],[129,.284,.010],[137,.311,.013],
  [160,.316,.01],[173,.295,.015],[181,.318,.012],[193,.299,.009],[199,.314,.010],
  [225,.305,.015],[234,.292,.009],[243,.323,.026,1],[257,.303,.012],
  [281,.322,.018],[297,.287,.01],[308,.306,.014],[315,.318,.008],
  [341,.308,.012],[350,.281,.008]
];
export const ports=Object.freeze(chart.map(([deg,r,size,star],id)=>{
  const a=deg*Math.PI/180;
  const x=r*Math.sin(a)+shift[0],z=r*Math.cos(a)+shift[1];
  return {id,x,z,size,star:!!star,y:lip.top,angle:a,
    ground:[x*focus[1]/(focus[1]-lip.top),0,z*focus[1]/(focus[1]-lip.top)]};
}));
function ring(n,x,z,r,a=0,star=false){
  return steps(n,i=>{
    const theta=a+TAU*i/n;
    const s=star&&i%2?r*.385:r;
    return [x+s*Math.sin(theta),z+s*Math.cos(theta)];
  });
}
export function drill(s,far=false){
  const T=s.T;
  const top=[ring(far?24:48,0,0,lip.outer),ring(far?12:24,0,0,lip.inner),...ports.map(p=>ring(
    far&&!p.star?6:8,p.x,p.z,p.size,p.angle,p.star))];
  const lower=top.map((poly,i)=>i<2?poly:poly.map(([x,z])=>[x*expand,z*expand]));
  const project=([x,z])=>[x+.5,z+.5];
  for(const [list,y,sign] of [[top,lip.top,1],[lower,lip.bottom,-1]]){
    const contours=list.map(poly=>poly.map(([x,z])=>new T.Vector2(x,z)));
    const faces=T.ShapeUtils.triangulateShape(contours[0],contours.slice(1));
    const pts=list.flat();
    for(const ids of faces){
      const points=ids.map(id=>pts[id]);
      s.face('copper',points.map(([x,z])=>[x,y,z]),points.map(project),sign>0?1.21:.61,[0,sign,0]);
    }
  }
  for(let k=0;k<top.length;k++){
    const p=top[k],q=lower[k], center=k<2?[0,0,0]:[ports[k-2].x,lip.top,ports[k-2].z];
    for(let i=0;i<p.length;i++){
      const j=(i+1)%p.length,at=(pair,y)=>[pair[0],y,pair[1]];
      const a=at(p[i],lip.top),b=at(p[j],lip.top);
      const c=at(q[j],lip.bottom),d=at(q[i],lip.bottom),w=len(sub(b,a));
      const out=k===0?sub(a,center):sub(center,a);out[1]=0;
      s.face('copper',[a,b,c,d],[[.12,.35],[.12+w,.35],[.12+w,.375],[.12,.375]],.6,out);
    }
  }
  if(far){
    s.spin('iron',[[.401,1.109,.66],[.439,1.109,.83],[.439,1.14,1.65],[.4,1.134,1.06]],16);
    return;
  }
  s.spin('iron',[[.403,1.101,.48],[.427,1.101,.6],[.439,1.114,1.25],
    [.438,1.136,.84],[.428,1.144,1.67,'copper'],[.409,1.144,1.73],[.408,1.134,.95,'iron'],
    [.409,1.109,.5],[.403,1.101,.48]],32);
  // 偏心刻线与细短的分度。不跨过孔，也不使用透明镂空贴面。
  const center=[shift[0],0,shift[1]];
  for(const r of [.251,.365]){
    s.spin('copper',[[r-.003,1.133,.55],[r,1.14,1.78],[r+.003,1.133,.72]],36,0,center);
  }
  for(let i=0;i<24;i++){
    const a=i*TAU/24;
    const point=(r,t)=>[shift[0]+Math.sin(a+t)*r,1.135,shift[1]+Math.cos(a+t)*r];
    const l=i%3===0?.018:.009;
    s.face('iron',[point(.25,-.012),point(.25,.012),point(.25-l,0)],[[0,0],[.009,0],[.004,l]],.66,[0,1,0]);
  }
}
