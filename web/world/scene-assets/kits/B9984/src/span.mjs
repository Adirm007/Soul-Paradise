import {T,S,X,Y,Z,D,O,PI,TAU,cos,sin,seq,clamp,add,sub,mul,v,arch,bricks,hideable} from './work.mjs';
// BRG-02A v2 已有主拱和半墩。支点向下接，背肋沿原内弧咬入，保留贯穿腹孔。
export const stoneSpan={r:(1.31**2+1.13**2)/2.26,cy:-.41-(1.31**2+1.13**2)/2.26,foot:-2.148,side:1.096,cap:.159};
export function bridge(b,s,n){
 if(s==='B'){
   if(n===1){
     for(let i=0;i<3;i++){
       const w=.907-i*.043,d=1.27-i*.046,y=-.684+i*.228;
       b.poly(i?'stone':'slate',[[-w,-d],[w,-d],[w,d],[.09,d+.372],[0,d+.425],[-w,d]],y,y+.227,1,.94+i*.11);
       for(const a of S)b.b('slate',[a*w,y+.12,.045],[.028,.134,d*1.76],.007,1.26);
     }
     b.anchor('pier',O,Y,'半墩合口，局部标高 −2.148');b.anchor('bed',[0,-.684,0],D);
   }
   if(n===2){
     const {cy,r}=stoneSpan,a=Math.asin(1.31/r);
     for(const z of S){
       arch(b,'slate',0,cy,z*.594,r-.118,.139,.189,17,2*a,PI/2-a);
       for(let i=-8;i<=8;i+=2){
         const t=i*a/8.5;
         b.cyl('iron',[(r-.056)*sin(t),cy+(r-.056)*cos(t),z*.692],.023,.019,2,1.38,7);
       }
       for(const s of S)b.b('stone',[1.314*s,-1.566,.594*z],[.238,.113,.28],.009,1.18);
     }
     for(const a of S)b.anchor('spring'+a,[a*1.31,-1.54,0],D);
     b.anchor('crown',[0,-.528,0],D);
   }
   if(n===3){
     for(const x of S){
       b.b('iron',[x*1.579,-1.242,0],[.085,.08,2.063],.009);
       for(const z of S){
         b.frame([x*1.579,-1.242,z*.997],[0,0,PI/4],q=>q.b('iron',O,[.237,.237,.059],.02,1.15));
         b.cyl('lead',[x*1.579,-1.242,z*1.04],.059,.042,2,1.13,6);
         b.cyl('gold',[x*1.579,-1.242,z*1.071],.022,.025,2);
         b.anchor('pin'+x+'-'+z,[x*1.579,-1.242,z*.94],[0,0,z]);
       }
     }
   }
   if(n===4){
     for(let j=0;j<2;j++)b.b(j?'stone':'slate',[0,-.544+.333*j,0],[1.12-j*.12,.33,2.55-j*.24],.02,1.12);
     for(const z of S){
       b.b('iron',[0,-.168,z*.949],[.177,.329,.113],.013);
       b.cyl('iron',[0,.059,z*.949],.032,.119,1,1,7);
     }
     b.b('chalk',[0,-.022,0],[1,.044,2.205],.004);
     b.anchor('apron',O,Y,'接 A2 底面，竖销入石');
   }
   return;
 }
 const length=n===3?1:n===2?.218:2,L=length/2;
 b.anchor('W',[-L,0,0],[-1,0,0]);b.anchor('E',[L,0,0],X);b.anchor('plinth',O,D,'接 A4，栏底 y=0.159');
 if(n===2||n===3){
   const x=n===3?.354:0;
   b.b('stone',[x,.412,0],[.196,.824,.188],.013);
   b.b('chalk',[x,.854,0],[.218,.076,.216],.011);
   b.b('iron',[x,.697,0],[.203,.089,.205],.009);
   b.rock('stone',[x,.979,0],[.097,.106,.097],1.32,8,.053);
   for(const z of S)b.cyl('gold',[x,.697,.105*z],.024,.012,2,1.17,8);
   if(n===2)return;
   b.poly('stone',[[-.5,0],[.276,0],[.276,.768],[-.5,.47]],-.078,.078,2);
   b.beam('chalk',[-.5,.506,0],[.269,.804,0],.184,.082,.007,1.1);return;
 }
 const chip=n===4;
 for(let i=0;i<5;i++){
   const x=(i-2)*.4;
   b.b('stone',[x,.059,0],[.398,.118,.154],.006,.93+i*.05);
   if(chip&&i===2)continue;
   if(chip&&(i===1||i===3)){
     const s=i-2;
     b.poly('stone',[[x-.163*s,.111],[x+.191*s,.111],[x+.191*s,.662],[x+.04*s,.589],[x+.03*s,.332],[x-.08*s,.28]],-.072,.072,2);
     b.rock('chalk',[x,.281,.024],[.064,.04,.069],1.05);continue;
   }
   for(const t of S)b.b('stone',[x+t*.163,.364,0],[.064,.499,.127],.005,1.08);
   arch(b,'stone',x,.485,0,.126,.064,.131,7);
   b.b('chalk',[x,.708,0],[.398,.083,.178],.009,1.14);
 }
}
// 山榆 A 未留枝口，装接时用射线从外向内找到实际木质面，不修改旧树根和顶点。
const diameters=[0,.077,.049,.094,.043];
export function mountElm(host,twig,{azimuth=0,height=1.91}={}){
 const timber=host.getObjectByName('timber');
 if(!timber||!twig.userData.diameter)throw Error('需成年山榆的 timber 与 B 组枝口');
 host.updateWorldMatrix(true,true);
 for(const delta of [0,.12,-.12,.25,-.25,.45,-.45,.68,-.68]){
   const e=v([cos(azimuth),0,sin(azimuth)]),p=v([0,height,0]),off=v([-e.z,0,e.x]).multiplyScalar(delta);
   const from=p.add(off).addScaledVector(e,2.65).applyMatrix4(host.matrixWorld);
   const dir=e.clone().negate().transformDirection(host.matrixWorld);
   const hits=new T.Raycaster(from,dir,0,5.3).intersectObject(timber,true);
   const hit=hits.find(m=>m.distance>1.81&&m.distance<3.5);
   if(!hit)continue;
   const local=host.worldToLocal(hit.point.clone());
   twig.position.copy(local);twig.rotation.y=-azimuth;host.add(twig);return local.toArray();
 }
 throw Error('指定位置未命中实木');
}
export function leaf(b,k,a,z,w,c=1){
 // 折面、叶脊与锯缘共享尖端，俯看与背面都能辨出方向。
 const d=sub(z,a),side=v(d).cross(v(Y));if(side.lengthSq()<.00001)side.set(1,0,0);
 side.normalize().multiplyScalar(w);
 const mid=add(a,mul(d,.47));mid[1]+=w*.33;
 for(const s of S){
   const outside=[.2,.34,.45,.55,.68,.79].map((t,j)=>add(add(a,mul(d,t)),mul(side.toArray(),s*[.66,.92,.71,1,.56,.62][j])));
   const path=[a,...outside,z];
   for(let i=1;i<path.length;i++)b.face(k,[mid,path[i-1],path[i]],c*(s>0?1.14:.91));
 }
}
function sprig(b,start,end,scale,dark){
 const d=sub(end,start);
 b.rod('bark',start,end,.012*scale,.003*scale,.97,5);
 for(let i=0;i<9;i++){
   const t=i*2.4,r=(.076+.15*b.rand(i,19))*scale;
   const a=add(start,mul(d,.23+i*.091)),e=add(a,[cos(t)*r,(.04+sin(t)*.089)*scale,sin(t)*r]);
   leaf(b,i%5?'leaf':'moss',a,e,.046*scale,(dark?.75:1.14)*(.79+.49*b.rand(i,3)));
 }
}
function branch(b,n,far){
 const R=diameters[n]/2,head=n===1,low=n===4;
 const m=head?[.18,.958,-.054]:n===2?[.661,.31,-.104]:n===3?[1.246,.42,.091]:[.725,-.649,.05];
 const track=seq(7,t=>[m[0]*t+.053*sin(t*8),m[1]*t+(low?.224:.092)*sin(PI*t),m[2]*t+.081*sin(t*5)]);
 b.wire('bark',[[-.055,0,0],...track],t=>R*(1.09-.87*t),1,8);
 b.cyl('bark',[0,0,0],R,.077,0,1.1,8);
 b.anchor('plug',O,[-1,0,0],'榆枝直径 '+diameters[n]+'，木中埋入 0.055');
 b.g.userData.diameter=diameters[n];
 for(let i=1;i<8;i++){
   const a=track[i],t=i*2.4,L=.25+.19*b.rand(i,87);
   const z=add(a,[cos(t)*L,(low?-.68:head?.86:.45)*L,sin(t)*L]);
   const e=add(a,[cos(t+.5)*L*.66,(low?-.24:.21)*L,sin(t+.5)*L*.49]);
   b.wire('bark',[a,e,z],u=>R*.54*(1-u*.74),1.1,5);
   for(let j=0;j<(far?2:4);j++){
     const c=t+j*1.61;
     sprig(b,z,add(z,[cos(c)*.19,low?-.223:.087+.13*sin(c),sin(c)*.18]),.8+.35*b.rand(i,j),n===2);
   }
 }
}
export function elm(b,s,n,opts){
 if(s==='B'){branch(b,n,opts.far);return}
 const slope=clamp(opts.grade??0,-.36,.36);
 if(n===1){
   for(let i=0;i<8;i++){
     const theta=i*2.4,len=.49+.46*b.rand(i,75),a=seq(7,t=>{
       const x=cos(theta+t*.24)*(.165+len*t),z=sin(theta+t*.36)*(.154+len*t);
       return [x,slope*x+.238*(1-t)**3+.018-.034*t,z];
     });
     b.wire('bark',a,t=>.097-.083*t,.94,7);
     if(i%2)b.rock('stone',add(a[4],[0,-.038,0]),[.155,.116,.105],1.15);
   }
   b.anchor('trunk',O,Y,'避开底心，接 A1 根颈');
 }else if(n===2){
   b.wire('bark',[[-.61,.094,.015],[-.12,.115,-.11],[.304,.12,.07],[.648,.049,-.056]],t=>.098-.055*t);
   b.rod('end',[-.613,.094,.015],[-.631,.094,.021],.083,.066);
   for(let i=0;i<4;i++)b.rod('end',[-.617,.075+i*.016,.025],[-.657-.059*b.rand(8,i),.069+i*.02,.022],.014,.002);
   sprig(b,[.306,.116,.073],[.363,.329,.162],.89,true);
 }else if(n===3){
   for(let i=0;i<3;i++){
     const x=i*.18-.18,z=.12*cos(i*3.41);
     b.wire('bark',[[x,0,z],[x-.042,.24,z],[x+.038,.466+i*.095,z]],t=>.021-.016*t,1.24);
     for(let j=0;j<5;j++)sprig(b,[x,.19+j*.062,z],[x+.125*cos(2.4*j),.353+j*.067,z+.123*sin(2.4*j)],.68,i===1);
   }
 }else hideable(b,'litter',q=>{
   for(let i=0;i<37;i++){
     const t=i*2.4,r=.309+.151*q.rand(i,4),a=[r*cos(t),.005,r*sin(t)];
     leaf(q,i%3?'straw':'leaf',a,add(a,[.077*sin(t),.009,.092*cos(t)]),.03,.76+q.rand(i,9)*.54);
   }
 });
 b.anchor('earth',O,D,'根盘随坡，散落件独立');
}
