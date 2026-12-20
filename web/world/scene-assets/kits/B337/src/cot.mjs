// 军旅折床按支承面分为四件。床头在 −Z，铺面沿两根纵杆下垂。这里只提供承重姿态。
import {Shop,info,mount,cached,both,PI,TAU,abs,sin,cos,clamp,max,min,sqrt,hypot,X,Y,Z} from './craft.mjs';
const sag=x=>.047*(x/.577)**2;
const base=.448;
const hollow=(x,z)=>.031*cos(x*5.03)**2*cos(z*2.45)**2;
const tuft=(x,z)=>{
 const a=abs(abs(x)-.284),b=abs(z-.47*Math.round(z/.47));
 return .014*max(0,1-hypot(a,b)/.113)**1.5;
};
const crown=(x,z)=>.155+.38*sag(x)-hollow(x,z)-tuft(x,z)+.003*sin(z*29+2*x)*sin(x*9);
const mattressTop=(x,z)=>base+crown(x,z);
const seatPlane=.603;
function buildFrame(r){
 info(r,'cot',2,2);
 mount(r,'mattress',[0,base,0]);mount(r,'blanket',[0,seatPlane,0]);
 mount(r,'pillow',[0,.596,-.621]);mount(r,'head',[0,.49,-.948],[0,0,-1]);
 const b=new Shop(38);
 for(const s of both){
   b.box('nut',[s*.64,.447,-.027],[.084,.117,1.83],.011,1.48,2);
   b.box('grain',[s*.64,.488,-.027],[.094,.053,1.835],.009,1.07,2);
   for(const z of both){
     const zz=z*.823;
     // 两组互错的剪刀脚。中销跨过交叉处的间隔。
     const a=[-s*.508,.054,zz+s*.041],c=[s*.637,.45,zz+s*.041];
     b.beam('grain',a,c,.089,.078,.007,s<0?.84:1.02);
     b.box('nut',[a[0],.034,a[2]],[.154,.068,.107],.009,1.02);
     b.box('iron',[a[0],.024,a[2]],[.141,.024,.115],.004);
     b.cyl('bronze',[c[0],c[1],zz+z*.081],.032,.024,10,1.38,2,.004);
     b.box('iron',[s*.644,.454,zz],[.102,.125,.081],.006,1.08);
     b.stud([s*.697,.47,zz],.019,0,'bronze',1.58,s);
     b.cyl('iron',[s*.639,.475,z*.921-.027],.054,.04,10,1.17,2,.005);
     b.stud([s*.639,.475,z*.941-.027],.02,2,'bronze',1.2,z);
   }
   b.box('nut',[s*.383,.101,s*.041],[.048,.056,1.694],.006,1.18,2);
   for(let i=0;i<13;i++){
     const z=(i-6)*.133;
     const path=[[s*.539,.486,z-.026],[s*.609,.528,z-.014],[s*.689,.524,z],
       [s*.694,.454,z+.007],[s*.677,.393,z+.013],[s*.588,.42,z+.025],[s*.544,.479,z+.028]];
     b.tube('cord',path,.011,5,1.1);
   }
 }
 for(const s of both){
   const z=s*.823;
   b.cyl('iron',[0,.2297,z],.061,.175,14,1.02,2,.005);
   b.cyl('bronze',[0,.2297,z+.096*s],.047,.02,10,1.5,2,.003);
   b.stud([0,.2297,z+.109*s],.022,2,'iron',1.07,s);
   b.box('grain',[0,.408,s*.821],[1.164,.066,.076],.008,.82);
 }
 // 杆间的帆布兜，留出绳扣负形。
 for(const s of both)b.grid('oil',20,3,(u,v)=>{
   const x=(u-.5)*1.119;return [x,base+(s>0?0:-.012)+sag(x),(v-.5)*1.759];
 },[0,s,0],s>0?.86:.69);
 for(const s of both){
   b.tube('cord',Array.from({length:17},(_,i)=>{const x=(i/16-.5)*1.11;return [x,base+sag(x)-.007,s*.88]}),.007,5);
   b.cyl('nut',[s*.56,.571,-.872],.034,.286,10,1.26,1,.005);
   b.cyl('bronze',[s*.56,.72,-.872],.037,.028,10,1.42,1,.004);
 }
 b.box('grain',[0,.655,-.88],[1.116,.057,.052],.007,1.14);
 b.finish(r,'trestle');
}
function buildMattress(r){
 const b=new Shop(91);mount(r,'rest',[0,0,0],[0,-1,0]);mount(r,'surface',[0,seatPlane-base,0]);
 const squash=(u,v)=>{
   const x=(u-.5)*1.155,z=(v-.5)*1.755;
   const d=max(0,abs(u-.5)*2-.84)*max(0,abs(v-.5)*2-.89);
   return [x*(1-d*3.12),z*(1-d*2.34)];
 };
 const point=(u,v,s=0)=>{
   const [x,z]=squash(u,v);
   const frac=max(abs(2*u-1),abs(2*v-1));
   const inset=max(0,(frac-.865)/.135)**2;
   return [x,(s?crown(x,z)-.027*inset:sag(x)+.019*inset),z];
 };
 b.grid('tick',32,40,(u,v)=>point(u,v,1),Y,(u,v)=>1-.19*max(abs(u-.5)*2,abs(v-.5)*2)**9);
 b.grid('flax',16,14,(u,v)=>point(u,v),[0,-1,0],.7);
 for(const s of both)for(const side of [false,true]){
   const rim=(u,k)=>side?point((s+1)/2,u,k):point(u,(s+1)/2,k);
   const normal=side?[s,0,0]:[0,0,s];
   const edge=(u,v)=>{
     const a=rim(u,0),d=rim(u,1);
     const k=.028*sin(v*PI)*(.93+.07*sin(u*67));
     return [a[0]+k*normal[0],a[1]*(1-v)+d[1]*v,a[2]+k*normal[2]];
   };
   b.grid('tick',24,5,edge,normal,(u,v)=>.75+.31*v,(u,v)=>[u,.066*v]);
   for(const z of [.16,.84])b.tube('cord',Array.from({length:25},(_,i)=>edge(i/24,z)),.006,5,z===.16?.87:1.19,{ref:Y});
 }
 for(const s of both)for(const z of [-.47,0,.47])b.cyl('flax',[s*.284,crown(.284,z)+.004,z],.02,.009,8,.69,1,.002);
 b.finish(r,'pad');
}
function buildBlanket(r){
 const b=new Shop(12);
 mount(r,'rest',[0,0,0],[0,-1,0]);
 // 参数连续跨过侧杆与床脚。折面保留整幅经纬，中央不平铺重复图章。
 function point(u,v){
   const p=2*u-1,a=abs(p),x0=p*.83,z0=-.293+v*1.424;
   const side=clamp((a-.682)/.318),end=clamp((z0-.777)/.354);
   const x=side>0?Math.sign(p)*(.56606+.165*(1-(1-side)**3.55)+.008*side+.013*sin(41*v)*side):x0;
   const z=end>0?.777+.201*(1-(1-end)**4)+.007*sin(u*41)*end:z0;
   const fold=.014*sin(v*41+a*4+.9)*a**3+.008*cos(u*22)*(.2+v)+.005*sin(u*17+v*22);
   const surface=mattressTop(Math.sign(x)*min(abs(x),.557),min(z,.77));
   const drop=.203*max(side**1.91,end**1.96)+.072*(side*end)**2;
   const air=.026+fold+.022*Math.exp(-v*30);
   const ease=max(.0085,air-.024*Math.exp(-((x/.349)**2+((z-.25)/.29)**2)));
   const h=surface-seatPlane+ease-drop+tuft(x,z);
   return [x,h,z];
 }
 const norm=(u,v)=>[Math.sign(u-.5)*clamp((abs(2*u-1)-.68)*4),1-clamp((v-.79)*4),clamp((v-.74)*5)];
 b.grid('cover',44,36,point,norm,(u,v)=>1.04+.1*sin(v*41+abs(2*u-1)*4));
 const bottom=(u,v)=>{const [x,y,z]=point(u,v);return [x*.995,y-.012,z*.996]};
 b.grid('oil',22,18,bottom,(u,v)=>norm(u,v).map(k=>-k),.68);
 // 床头翻回一小段，缝线随起伏抬起。
 b.grid('hem',44,6,(u,v)=>{const [x,y,z]=point(u,v*.067);return [x*1.011,y+.012+.014*sin(PI*v),z-.006]},
   (u,v)=>norm(u,.057*v),1.02);
 for(const s of [0,1]){
   const across=Array.from({length:45},(_,i)=>point(i/44,s)),long=Array.from({length:37},(_,i)=>point(s,i/36));
   b.tube('hem',across,.007,5,1.3);b.tube('cord',long,.006,5,1.12,{ref:X});
 }
 for(let j=0;j<24;j++){
   const [x,y,z]=point(.09+j*.035,1);
   b.tube('cord',[[x,y,z],[x-.004,y-.024,z+.003],[x+.007*sin(j*3),y-.043-.008*cos(j),z-.001]],.0045,4,1.2);
 }
 b.finish(r,'coverlet');
}
function buildBolster(r){
 const b=new Shop(22);mount(r,'rest',[0,0,0],[0,-1,0]);
 const profile=u=>.144+.012*cos(u*17)-.03*(abs(u-.5)*2)**8-.016*Math.exp(-(((abs(u-.5)-.331)*43)**2));
 const pt=(u,v)=>{
   const a=v*TAU,R=profile(u),y=R*(.923-.04*sin(13*v*TAU));
   return [(u-.5)*1.048,max(.0,.13+y*cos(a)+.012*(abs(u-.5)*2)**2,
    mattressTop((u-.5)*1.048,-.621+R*1.31*sin(a))-.596-.0025),R*1.31*sin(a)];
 };
 b.grid('bolster',40,28,pt,(u,v)=>[0,cos(v*TAU),sin(v*TAU)],(u,v)=>1.02+.078*cos(v*TAU*12));
 for(const s of both){
   const end=(s+1)/2,band=.5+s*.331;
   b.grid('strap',4,28,(u,v)=>{
     const [x,y,z]=pt(band+(u-.5)*.039,v);return [x,y*1.054+.0002,z*1.066];
   },(u,v)=>[0,cos(v*TAU),sin(v*TAU)],1.34,(u,v)=>[v,u*.16]);
   b.tube('hem',Array.from({length:28},(_,i)=>pt(end,i/28)),.007,6,1.21,{loop:true,ref:X});
   for(let i=0;i<28;i++){
     const strip=[pt(end,i/28),pt(end,(i+1)/28),[s*.53,.136,0]];
     b.face('flax',strip,[s,0,0],i%2?.91:1.05);
   }
   b.stud([s*.529,.136,0],.034,0,'cord',1.2,s);
   const [x,y,z]=pt(band,.177);
   b.frame([x,y+.004,z+.012],[-.49,0,0],()=>{
     b.box('bronze',[0,0,0],[.058,.044,.009],.004,1.3);
     b.box('strap',[0,0,.005],[.039,.03,.006],.002);
     b.stud([0,0,.009],.008);
   });
 }
 b.finish(r,'roll');
}
export const OBJ_05_1=()=>cached('OBJ_05_1','v1',buildFrame);
export const OBJ_05_2=()=>cached('OBJ_05_2','v1',buildMattress);
export const OBJ_05_3=()=>cached('OBJ_05_3','v1',buildBlanket);
export const OBJ_05_4=()=>cached('OBJ_05_4','v1',buildBolster);
export function cot({layers=4}={}){
 const root=OBJ_05_1();
 const fittings=[['mattress',OBJ_05_2],['blanket',OBJ_05_3],['pillow',OBJ_05_4]];
 for(const [i,[at,create]] of fittings.entries())if(i+2<=layers)root.getObjectByName(at).add(create());
 return root;
}
