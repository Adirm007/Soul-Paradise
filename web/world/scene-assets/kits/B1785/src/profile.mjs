import {PI,cos,sin,sqrt,abs,clamp,range,lerp,rand,beam,cord,skin,unit,sub,cross,atan2,hypot} from './brush.mjs';
// 编号、表皮、收口、承力材、抬升、搭盖、表皮最高结构线、剖面。
export const recipes={
 '04':['straw','twine','oak',1.26,.14,.188,'扎束陡坡'],
 '05':['copper','patina','oak',.92,.055,.101,'立边坡面'],
 '06':['zinc','iron','iron',.58,.088,.088,'波纹单坡'],
 '07':['glass','bronze','iron',1.04,.055,.102,'温室单坡'],
 '08':['cloth','band','oak',.64,.075,.044,'四角张拉'],
 '09':['clay','lime','clay',1.48,.042,.121,'半穹拱壳'],
 '10':['peel','bark','bark',.98,.134,.122,'卷皮坡面'],
 '16':['turf','bark','oak',.73,.095,.191,'覆土缓坡'],
 '11':['lead','brass','iron',2.48,.048,.088,'放射扇段'],
 '12':['oak','leaf','oak',.18,.046,.096,'透空棚架'],
 '13':['soot','zinc','iron',1.13,.067,.091,'锯齿高窗'],
 '14':['rock','lime','rock',.105,.038,.082,'石板微坡'],
 '15':['slate','lime','rock',2.14,.079,.103,'尖券半拱']
};
export const series=Object.keys(recipes); // 交付顺序由交付单决定。
export const datum=.46,step=.42;
export function profile(id,options={}){
 const [mat,cap,frame,rise,lap,lip,shape]=recipes[id],cone=id==='11',arch=id==='09'||id==='15';
 const width=options.half?1:2,b=width/2,seed=options.seed??1785;
 const H=z=>{
   const t=(1-z)/2;
   let y=t;
   if(id==='09')y=sin(clamp(t,0,1.06)*PI*.5)**.74;
   if(id==='15')y=t<0?0:1.34*t**.65-.34*t;
   return datum+y*rise;
 };
 const R=z=>1.08+.92*z;
 const P=(x,z,d=0)=>cone?[R(z)*sin(x*PI/4),H(z)+d,R(z)*cos(x*PI/4)]:[x,H(z)+d,z];
 const world=(x,z)=>cone?[atan2(x,z)*4/PI,(hypot(x,z)-1.08)/.92]:[x,z];
 const Y=(x,z)=>H(world(x,z)[1]);
 const normal=(x,z)=>unit(cross(sub(P(x+.0001,z),P(x,z)),sub(P(x,z-.0001),P(x,z))));
 const across=(x,z)=>unit(sub(P(x+.0001,z),P(x,z)));
 const steps=cone?16:arch?10:1;
 const path=(x0,z0,x1,z1,dh=0,n=steps)=>range(n+1,i=>{
   const t=i/n;return P(lerp(x0,x1,t),lerp(z0,z1,t),typeof dh==='function'?dh(t):dh);
 });
 const line=(p,m,a,c,d,w,h,shade=1,n=arch||cone?Math.max(1,Math.ceil((cone?abs(c[0]-a[0]):abs(c[1]-a[1]))*steps*.5)):1)=>{
   const pos=path(...a,...c,d,n);
   for(let i=0;i<n;i++)beam(p,m,pos[i],pos[i+1],w,h,shade,p.lod?0:.005);
 };
 const cover=(p,m,x0,x1,z0,z1,dy,t,shade=1,extra={})=>{
   const nx=extra.nx??(cone?Math.max(1,Math.ceil((x1-x0)*8)):1);
   const nz=extra.nz??(arch?Math.max(1,Math.ceil((z1-z0)*5)):1);
   skin(p,m,nx,nz,(u,v)=>{
     const x=lerp(x0,x1,u),z=lerp(z1,z0,v);
     return P(x,z,typeof dy==='function'?dy(x,z,u,v):dy);
   },t,shade,extra);
 };
 const cx=0,cz=cone?1.08:0;
 return {id,mat,cap,frame,rise,lap,lip,shape,arch,cone,width,b,H,P,R,Y,world,normal,across,steps,path,line,cover,cx,cz,
   dz:cone?1.84:2,seed,random:rand(seed+Number(id)*911),options};
}
export function opening(s,subtype){
 const {cx,cz}=s,sky=subtype===1,n=sky?4:8,a=sky?.34:.226;
 const contour=(add=0)=>range(n,i=>{
   const t=(i+.5)*2*PI/n,r=(a+add)/cos(PI/n);
   return [cx+r*cos(t),cz+r*sin(t)];
 });
 const rim=contour(.104);
 const values=rim.map(([x,z])=>s.Y(x,z));
 return {n,a,cx,cz,contour,y:Math.max(...values)+s.lip+.139,low:Math.min(...values)-.148};
}
