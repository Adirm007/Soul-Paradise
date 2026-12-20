import {T,S,O,D,X,Y,Z,PI,TAU,half,cos,sin,abs,seq,loop,clamp,add,sub,mul,v,put,group,setState} from './work.mjs';
import {leaf} from './span.mjs';
import {sprout} from './town.mjs';
export const fxPorts={
 1:['floor','floor','floor','floor'],2:['wall','wall','wall','wall'],3:['wall','wall','wall','wall'],
 4:['wall','floor','wall','floor'],5:['floor','floor','floor','floor'],6:['floor','floor','floor','floor'],
 7:['floor','floor','floor','wall'],10:['wall','soffit','floor','floor'],11:['floor','floor','wall','floor'],
 13:['wall','wall','wall','wall'],14:['wall','wall','wall','floor']};
function wet(b,n){
 // 每一面保留小块细分网格，装入斜面时可直接贴随宿主石材。
 if(n===1||n===4){
   const p=(x,z)=>[x*.991,.003+(n===1?.0009:.0003)*sin(z*13+x*18),z*.991];
   for(let i=0;i<16;i++)for(let j=0;j<16;j++){
     const x=i/16-.5,z=j/16-.5;
     if(n===4&&z>.13+.032*sin(x*13)||n===1&&b.rand(i,j)<.044)continue;
     b.face(n===1?'film':'stone',[p(x,z),p(x+.0625,z),p(x+.0625,z+.0625),p(x,z+.0625)],n===1?1.13:1.34);
   }
 }else if(n===2){
   for(let j=0;j<3;j++)b.wire('film',seq(16,t=>[t-.5,.004,(j-1)*.293+.006*sin(19*t)]),.009,1.17,5);
   for(let i=-1;i<=1;i++)b.wire('water',seq(9,t=>[.255*i,.003,t*.286-.287]),.004,1.21,4);
 }else{
   const outline=loop(41,(a,i)=>[(.308+.061*b.rand(i,63))*cos(a),.004,(.221+.049*b.rand(i,11))*sin(a)]);
   for(let j=0;j<41;j++){
     const a=outline[j],c=outline[(j+1)%41];if(j%9===0)continue;
     const low=p=>[p[0]*.896,.002,p[2]*.896];
     b.face('film',[a,c,low(c),low(a)],1.18);
   }
 }
}
function age(b,n){
 if(n===1){
   for(let i=0;i<4;i++){
     b.wire('nut',seq(22,t=>[(.061+.021*i)*cos(t*TAU),(.018+.009*i)*sin(TAU*t),.004]),.003,1.23,4);
   }
   for(let i=0;i<7;i++)b.cyl('seam',[.218*b.rand(i,7)-.127,.083*b.rand(i,43)-.071,.003],.006+.006*b.rand(i,13),.004,2,1.16,6);
 }else if(n===2){
   for(let i=0;i<16;i++){
     const w=.061+.209*b.rand(i,3);
     b.b(i%4?'nut':'green',[w/2,i*.027-.204,.004],[w,.026,.005],.001,.71+.34*b.rand(i,6));
   }
 }else if(n===3){
   b.poly('nut',loop(21,(a,i)=>[cos(a)*(.171+.041*b.rand(i,5)),sin(a)*(.136+.063*b.rand(4,i))]),0,.006,2,.72);
   b.ring('seam',[0,0,.008],.114,.015,2,.73,17,.006);
   for(let i=0;i<13;i++)b.rock('seam',[.088*cos(i*2.4),.068*sin(i*2.4),.005],[.051,.029,.004],1.19,5);
 }else for(let i=0;i<11;i++){
   const x=.142*sin(i*2.41),y=.091*cos(i*2.37);
   b.face(i%3?'blue':'green',[[x,y,0],[x+.038,y-.017,.003],[x+.049,y+.051,.029],[x+.013,y+.046,.041]],1.22);
   b.face('pine',[[x,y,0],[x+.018,y-.016,.001],[x+.023,y+.04,.003]],1.11);
 }
}
function patina(b,n){
 if(n===1){
   b.cyl('iron',[0,0,.016],.054,.034,2,1.24,8);
   b.ring('rust',[0,0,.004],.067,.028,2,1.21,11,.008);
   for(let i=0;i<7;i++){
     const x=(i-3)*.016;
     b.wire('rust',seq(9,t=>[x+.012*sin(t*19+i),-t*(.073+.311*b.rand(i,9))-.032,.003]),t=>.009-.007*t,1.14,4);
   }
 }else if(n===2||n===3){
   for(let i=0;i<22;i++){
     const x=.237*cos(i*2.4)*Math.sqrt(i/22),y=.158*sin(i*2.4)*Math.sqrt(i/22);
     b.rock(n===2?'green':i%3?'rust':'iron',[x,y,.004],[.026+.052*b.rand(i,3),.018+.034*b.rand(i,15),n===2?.006:.017],1.11,5);
     if(n===3)b.face('rust',[[x,y,.011],[x+.021,y-.013,.016],[x+.034,y+.029,.041]],1.22);
   }
 }else{
   for(let i=0;i<3;i++){
     const p=seq(18,t=>[(.142+i*.012)*cos(t*4.49+i*.91),(.142+i*.012)*sin(t*4.49+i*.91),.005]);
     b.wire(i===2?'lead':'gold',p,.006,1.27,5);
   }
 }
}
function border(b,n){
 if(n===1){
   for(let i=0;i<7;i++)b.wire(i%3?'nut':'hemp',seq(10,t=>[.217*sin(i)+.048*sin(t*5+i)*t,.06-.521*t*(.48+.49*b.rand(i,26)),.011+.007*sin(t*8)]),t=>.011-.009*t,1.23,5);
 }else if(n===2){
   for(let i=0;i<32;i++)b.rock(i%3?'moss':'leaf',[i*.026-.397,.015,.057+.129*b.rand(i,32)],[.031,.022+.042*b.rand(i,53),.073],1.07,5);
 }else if(n===3){
   for(let j=0;j<19;j++){
     const x=.131*cos(j*2.4),y=.125*sin(j*2.4);
     b.rock('moss',[x,y,.018],[.039,.03,.021],1.21,6);
     if(j%2===0)b.ring('straw',[x,y,.046],.017,.007,2,1.17,8,.007);
   }
 }else for(let j=0;j<6;j++)sprout(b,[(j-2.5)*.081,.003,.071*cos(j)],.12+.131*b.rand(j,71),2.4*j,j%2?'violet':'straw');
}
function streetLitter(b,n){
 if(n===1){
   b.rock('flax',[0,.05,0],[.078,.061,.082],1.12,6,.39);
   for(const a of S)b.face('hemp',[[0,.029,0],[a*.118,.048,.033],[a*.067,.093,0]],1.29);
 }else if(n===2){
   b.poly('flax',[[-.074,-.053],[.038,-.052],[.067,-.024],[.081,.043],[-.069,.036]],.002,.007,1,1.17);
   b.face('hemp',[[-.074,.007,-.053],[-.069,.007,.036],[-.109,.022,.013]],1.21);
   b.ring('nut',[.042,.008,-.019],.006,.004,1,1,7,.002);
 }else if(n===3){
   for(let i=0;i<4;i++)b.frame([.089*cos(2.4*i),.019,.084*sin(i*2.4)],[0,1.87*i,0],q=>{
     q.cyl('pine',O,.019,.052,0,1.26,7,.023);
     q.ring('claret',[.019,0,0],.021,.004,0,.95,7,.008);
   });
 }else{
   const path=seq(14,t=>[t*.3-.15,.013+.008*sin(PI*t),.063*sin(6.1*t)]);
   b.wire('hemp',path,.012,1.13,6);
   for(let i=0;i<5;i++)b.rod('pine',path[0],[-.177,.006+.004*i,.015*(i-2)],.004,.001,1.31,4);
 }
}
function litter(b,n,o){
 const N=Math.round([0,42,7,23,13][n]*clamp(o.density??1,.16,1));
 for(let i=0;i<N;i++){
   const a=b.rand(i,8)*TAU,r=.312+.121*b.rand(i,5),p=[r*cos(a),.004,r*sin(a)];
   if(n===1)b.rod(i%2?'leaf':'straw',p,add(p,[.112*sin(i),.003,.104*cos(i)]),.005,.001,1.17,4);
   if(n===2)b.frame(add(p,[0,.037,0]),[.301,.763*i,.813],q=>{
     q.rock('nut',O,[.029,.068,.031],1.28,6);
     for(let j=0;j<4;j++)q.cyl(j%2?'pine':'oak',[0,(j-1.5)*.023,0],.043-.004*abs(j-1),.022,1,1.24,7,.022);
   });
   if(n===3)leaf(b,i%3?'leaf':'straw',p,add(p,[.098*cos(i*2.4),.019,.061*sin(i*2.4)]),.031,1.17);
   if(n===4)b.frame(p,[0,2.4*i,0],q=>{
     q.poly(i%2?'bark':'nut',[[-.076,-.026],[.038,-.027],[.081,.004],[.046,.026],[-.061,.024]],0,.021,1,1.16,0);
   });
 }
}
function core(b,n){
 if(n===1){
   b.lathe('amber',O,[[0,0],[.022,.027],[.067,.039],[.107,.027],[.162,.002],[.164,0]],7,1,1.19);
   b.rod('ivory',[0,.063,0],[.036,.161,0],.023,.002,1.14,6);
 }else if(n===2){
   b.lathe('amber',O,[[0,0],[.006,.043],[.084,.067],[.131,.049],[.189,.036],[.197,.012],[.197,0]],10,1,1.13);
   b.ring('ivory',[0,.042,0],.051,.011,1,1.17,9,.021);
 }else if(n===3)for(let j=0;j<23;j++)b.rock(j%4?'amber':'rust',[.241*cos(j*2.4)*b.rand(j,15),.016,.142*sin(j*2.4)],[.032,.022,.026],1.17,5);
 else b.poly('amber',[[-.144,-.169],[.144,-.169],[.104,.161],[-.104,.161]],-.005,.005,2,1.12);
 b.anchor('socket',O,n===4?Z:Y,'受外部照度驱动，无点光');
}
function frost(b,n){
 if(n===1){
   b.b('glass',[.147,.148,0],[.291,.293,.016],.001,.91);
   for(const s of S)for(let i=0;i<9;i++){
     const t=.172*i,r=.126+.153*b.rand(i,3),x=r*cos(t),y=r*sin(t);
     b.rod('froth',[0,0,s*.012],[x,y,s*.012],.008,.001,1.14,4);
     for(let j=0;j<5;j++){
       const m=.166+.146*j;
       b.rod('snow',[x*m,y*m,s*.013],[x*m+.029*cos(t+.661),y*m+.026*sin(t+.661),s*.013],.004,.001,1.18,4);
     }
   }
 }else if(n===2){
   for(let j=0;j<11;j++){
     const x=(j-5)*.078;
     b.rod('ice',[x,0,0],[x,-.149-.379*b.rand(j,71),0],.026+.017*b.rand(j,42),.002,1.26,6);
     b.rock('snow',[x,-.014,0],[.058,.029,.053],1.07,6);
   }
 }else if(n===3){
   b.b('snow',[0,.027,0],[.979,.061,.184],.017,1.07);
   for(let j=0;j<8;j++)b.rock('snow',[(j-3.5)*.118,.057,0],[.079,.017+.054*b.rand(j,31),.091],1.06,7);
 }else for(let j=0;j<12;j++){
   const x=(j-5.5)*.079,h=.058+.144*b.rand(j,2);
   b.rock('snow',[x,h*.57,.137],[.147,h*.69,.113+.057*b.rand(j,44)],1.05,7);
 }
}
function sand(b,n){
 if(n===1)b.poly('sand',[[0,0],[.372,0],[.314,.023],[.04,.113],[0,.104]],-.15,.15,2,1.13);
 if(n===2)for(let j=0;j<13;j++)b.rock('sand',[(j-6)*.071,.028,.069+.046*sin(j*.462)],[.117,.049+.059*b.rand(j,14),.113],1.13,6);
 if(n===3)for(let i=0;i<17;i++){
   const x=-.335+.214*b.rand(i,21);
   b.rod(i%3?'sand':'pine',[x,.012*i,.004],[x+.207+.317*b.rand(i,58),.013*i+.022,.005],.007,.002,1.14,5);
 }
 if(n===4){
   b.poly('sand',[[-.121,0],[.151,0],[.056,.054],[-.113,.113]],-.443,.443,0,1.09);
   for(let i=0;i<12;i++)b.rock('loam',[.064*i-.371,.013,.119],[.04,.017,.053],1.21,5);
 }
}
function night(b,n){
 if(n===1)for(let j=0;j<17;j++){
   const x=.37*cos(j*2.4)*b.rand(j,18),y=.296*sin(j*2.4),r=.009+.021*b.rand(j,14);
   b.poly(j%2?'violet':'lead',[[x,y+r],[x+r*.53,y],[x,y-r],[x-r*.53,y]],.001,.014+.006*(j%4),2,1.26);
 }
 if(n===2)for(let i=0;i<4;i++){
   const r=.087+i*.049;
   b.wire(i%2?'rust':'green',seq(29,t=>[.031*i+r*cos(TAU*t),-.011*i+r*sin(TAU*t),.006+.004*i]),.005+i*.001,1.12,5);
 }
 if(n===3)for(let j=0;j<11;j++){
   const x=(j-5)*.061,y=.069*b.rand(j,71);
   b.rod(j%2?'ice':'violet',[x,y,.011],[x+.021,y+.124+.201*b.rand(j,45),.054],.024,.002,1.19,6);
   b.rock('glass',[x,y,.017],[.029,.032,.021],1.27,5);
 }
 if(n===4)for(let i=0;i<19;i++){
   const t=i*2.4,x=.289*cos(t)*b.rand(i,57),y=.206*sin(t);
   b.face(i%4?'glass':'violet',[[x,y,.009],[x+.063,y+.101,.044],[x+.164,y-.048,.006]],1.28);
 }
}
function dust(b,n){
 if(n===1){
   const p=(r,t)=>[r*cos(half*t),-r*sin(half*t)-.024*sin(PI*t),.027*r*sin(t*4)+.022];
   for(let j=0;j<9;j++)b.wire('flax',seq(7,t=>p(.075+.456*t,j/8)),.0026,.92,4);
   for(let i=0;i<5;i++)b.wire('flax',seq(32,t=>p(.106+i*.103+.018*cos(TAU*8*t),t)),.0021,.94,4);
 }else if(n===2)for(let j=0;j<19;j++){
   const x=.254*b.rand(j,37),y=j*.011;
   b.rod('hemp',[x,y,.003],[x+.38*b.rand(j,8),y+.004,.003],.005,.001,1.07,4);
 }else if(n===3)for(let j=0;j<12;j++){
   const x=.209*sin(j*2.4),y=.178*cos(j*2.4);
   b.poly(j%2?'chalk':'stone',[[x,y],[x+.031,y+.061],[x+.083,y+.048],[x+.071,y+.007]],.002,.013,2,1.16);
 }else for(let j=0;j<9;j++){
   b.b(j%2?'hemp':'flax',[.018*sin(j*2.4),.002+j*.003,j*.009],[.26,.003,.011],.001,.88+.022*j);
 }
}
const kinds={1:wet,2:age,3:patina,4:border,5:streetLitter,6:litter,7:core,10:frost,11:sand,13:night,14:dust};
export function overlays(b,id,n,o){
 const axis=fxPorts[id][n-1],light=id===7;
 b.g.userData.surface=axis;b.g.userData.decorative=true;
 b.anchor('mount',O,axis==='wall'?[0,0,-1]:axis==='floor'?D:Y,'附着于宿主，不生成交互、光源或行走面');
 b.layer('coating',O,(m,p)=>{
   const strength=clamp(p.strength??1);
   m.visible=p.enabled!==false&&strength>0&&(id!==13||p.permitted===true)&&(!light||!!p.lit);
   for(const a of m.children)if(a.isMesh){
     const k=a.material;a.userData.opacity??=k.opacity;
     k.opacity=strength*a.userData.opacity;
     if(light)k.emissiveIntensity=m.visible?clamp(Number(p.lit))*strength:0;
   }
 },a=>kinds[id](a,n,o),{film:true,glow:light,field:light?'lit':id===13?'permitted':'enabled',travel:'strength 0 到 1，显隐不改变宿主'});
}
// 装到独立宿主根后调用。先按原顶点射线贴合，命中不完整则撤销，不把残片悬在洞前。
// 每件均有自己的几何，投影不会改变其他实例的贴层或宿主。
export function attach(host,fx,position=O,{yaw=0,fit=false,reach=.25}={}){
 if(fx.parent)throw Error('附层已装配');
 const targets=[];host.traverseVisible(m=>{if(m.isMesh)targets.push(m)});
 put(host,fx,position,yaw);host.updateWorldMatrix(true,true);
 if(fit){
   const dir=fx.userData.surface==='wall'?Z:fx.userData.surface==='floor'?Y:D;
   const ray=new T.Raycaster(),waiting=[];
   let count=0,miss=0;
   fx.traverse(m=>{
     if(!m.isMesh)return;
     const attr=m.geometry.attributes.position,base=m.original??=attr.array.slice(),values=new Float32Array(base.length);
     const out=v(dir).transformDirection(m.matrixWorld),axis=dir.findIndex(a=>a!==0),inv=m.matrixWorld.clone().invert();
     const map=new Map();
     for(let i=0;i<base.length;i+=3){
       const p=new T.Vector3().fromArray(base,i),h=p.getComponent(axis);p.setComponent(axis,0);
       const key=p.toArray().join('/');
       if(!map.has(key)){
         const a=p.applyMatrix4(m.matrixWorld).addScaledVector(out,reach);
         ray.set(a,out.clone().negate());ray.far=reach*2;
         const hit=ray.intersectObjects(targets,false)[0];
         map.set(key,hit?hit.point.applyMatrix4(inv).toArray():null);
       }
       const q=map.get(key);
       if(!q){miss++;continue}
       values.set(q,i);values[i+axis]+=h;count++;
     }
     waiting.push([m.geometry,values]);
   });
   if(miss||!count){fx.removeFromParent();throw Error('贴合面缺失 '+miss)}
   for(const [g,values] of waiting){
     g.attributes.position.array.set(values);g.attributes.position.needsUpdate=true;g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere();
   }
   fx.userData.projected=count;
 }
 return fx;
}
