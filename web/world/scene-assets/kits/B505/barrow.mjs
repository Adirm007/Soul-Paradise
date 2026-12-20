// MRK-03。双轮同轴，车斗、把手、包裹和轮楔各留在自己的局部坐标。
import {Build,group,piece,add,points,circle,TAU,S,X,Y,Z} from './geom.mjs';
const {PI,sin,cos,abs,sqrt,sign}=Math;
export const axle=[0,.298,-.116],radius=.298,wheelX=.371;
const cot=[0,.409,-.131];
export const tie=[0,.575,.214];
function wheels(root){
  const pivot=group('wheelset',{axle:[0,0,0],axis:X});
  pivot.position.set(...axle);root.add(pivot);
  const b=new Build(507);
  for(const s of S){
    const x=s*wheelX;
    b.local([x,0,0],[0,0,-PI/2],()=>{
      // 四段弯木与外圈锻铁。剖面内孔贯通，铜销沿轮辐受力点分布。
      b.turn('oak',[0,0,0],[[-.033,.235],[-.036,.246],[-.036,.28],[.036,.28],[.036,.246],[.033,.235],[-.033,.235]],32,
        (i,k)=>.6+.23*((i>>2)%2)+.09*(k%2),{cap:false});
      b.turn('iron',[0,0,0],[[-.038,.277],[-.039,.291],[-.033,radius],[.033,radius],[.039,.291],[.038,.277],[-.038,.277]],32,
        (i,k)=>k===3?1.08:1.46,{cap:false});
      b.turn('oak',[0,0,0],[[-.063,.062],[-.047,.074],[.047,.074],[.063,.062]],12,.88);
      b.turn('iron',[0,s*.062,0],[[-.009,.065],[.009,.065]],12,1.29);
      b.turn('bronze',[0,s*.08,0],[[-.016,.046],[.016,.046]],10,1.38);
      b.turn('copper',[0,s*.097,0],[[-.009,.029],[.009,.029]],6,1.71);
      for(let j=0;j<10;j++){
        const a=j*TAU/10;
        b.local([0,0,0],[0,a,0],()=>{
          b.beam('oak',[.061,0,0],[.244,0,0],.038,.029,.91,{face:Y,bevel:.006});
          b.box('iron',[.078,0,0],[.019,.038,.043],1.36);
          b.rod('copper',[.26,s*.034,0],[.26,s*.044,0],.011,1.68,6);
        });
      }
    });
  }
  b.mesh(pivot,'wheels');
}
export function MRK_03_1(){
  return piece('MRK_03_1',{foot:[0,0,0],front:[0,0,1],axle,axis:X,cargo:cot,tie,handles:[[-.23,.46,.469],[.23,.46,.469]]},(b,root)=>{
    wheels(root);
    b.rod('iron',[-.39,.298,-.116],[.39,.298,-.116],.042,.96,12);
    for(const x of [-.184,.184]){
      b.box('iron',[x,.322,-.116],[.069,.076,.147],1.23);
      b.beam('oak',[x,.348,-.45],[x,.348,.173],.064,.067,.73);
    }
    for(let i=0;i<5;i++){
      const x=(i-2)*.105;
      b.beam('oak',[x,.388,-.46],[x,.388,.187],.103,.042,.94-.064*i);
    }
    for(const s of S){
      const x=s*.279;
      for(let i=0;i<3;i++){
        const y=.445+.078*i;
        b.beam('oak',[x,y,-.461],[x,y,.177],.045,.072,.71+i*.144);
      }
      b.beam('oak',[x,.646,-.466],[x,.646,.192],.058,.039,1.02);
      for(const z of [-.422,.137]){
        b.box('iron',[s*.302,.516,z],[.025,.272,.048],1.21);
        b.box('bronze',[s*.277,.646,z],[.076,.051,.047],1.25);
        for(const y of [.446,.592])b.rod('copper',[s*.307,y,z],[s*.323,y,z],.012,1.74,6);
      }
      b.beam('oak',[s*.187,.327,.098],[s*.191,.021,.176],.055,.061,.59);
      b.box('iron',[s*.19,.025,.174],[.064,.05,.078],1.19);
      b.beam('oak',[s*.157,.336,-.053],[s*.188,.121,.149],.037,.041,.83);
      // 两把向外微张，柄顶用了磨暗的卷皮与止滑铜圈。
      b.beam('oak',[s*.178,.328,-.048],[s*.226,.444,.396],.061,.054,.98);
      b.rod('hide',[s*.215,.417,.289],[s*.231,.465,.464],.034,1.18,10);
      for(let k=0;k<6;k++){
        const t=k/5;
        b.loop(k===0||k===5?'copper':'hide',[s*(.215+.016*t),.417+.048*t,.289+.173*t],.033,.033,k===0||k===5?.007:.0043,k===0||k===5?1.38:.78,'z',10,4);
      }
      b.orb('bronze',[s*.231,.465,.464],[.033,.031,.022],1.48,9,4);
    }
    for(const z of [-.44,.161]){
      for(let i=0;i<3;i++){
        const y=.445+.078*i;
        b.beam('oak',[-.258,y,z],[.258,y,z],.072,.047,.78+.09*i);
      }
      for(const s of S){
        b.box('iron',[.207*s,.526,z+.023*sign(z)],[.044,.241,.021],1.17);
        for(const y of [.452,.589])b.rod('copper',[.207*s,y,z],[.207*s,y,z+.043*sign(z)],.012,1.5,7);
      }
    }
  });
}
const parcels=[
  {x:0,y:cot[1],z:-.288,w:.464,h:.326,d:.224,c:[.96,.84,.76],turn:.03},
  {x:0,y:cot[1],z:-.014,w:.465,h:.254,d:.239,c:[.66,.77,.84],turn:-.028},
  {x:-.039,y:cot[1]+.254,z:-.018,w:.335,h:.168,d:.215,c:[1.21,1.19,1.07],turn:.095}
];
const power=(x,p)=>sign(x)*abs(x)**p;
// 两角压瘪、四面鼓起的麻包。缝线沿局部袋口展开。
export function bundlePoint(a,t,p) {
  const w=p.w*.5,d=p.d*.5;
  const e=power(cos(t),.36),v=power(sin(t),.38);
  const x=w*power(cos(a),.36)*e,z=d*power(sin(a),.36)*e;
  const pinch=1-.037*(Math.exp(-((x/p.w)**2)*395)+Math.exp(-((z/p.d)**2)*345));
  const y=p.h*.5*(1+v*pinch);
  return [x,y,z];
}
function packet(b,p,i){
  b.local([p.x,p.y,p.z],[0,p.turn,0],()=>{
    const ring=(u,v)=>bundlePoint(u*TAU,PI*(.492-v*.984),p);
    b.grid('cargo',24,12,ring,(u,v)=>p.c.map(k=>k*(.9+sin(23*u+i)*.038+.11*v)));
    for(const v of [0,1]){
      const poly=circle(24,a=>ring(a/TAU,v));
      b.face('flax',poly,p.c,circle(24,a=>[.5+.4*cos(a),.5+.4*sin(a)]),[0,v?-1:1,0]);
    }
    b.path('twine',circle(28,a=>bundlePoint(a,.098,p)),.0042,.83,4,true);
    for(let j=0;j<2;j++){
      // 绳径不把包裹底面垫高，底段嵌在折缝里。
      const loop=circle(28,t=>{
        const [x,y,z]=bundlePoint(j*PI/2,t,p);
        const lift=y>p.h*.5?(j?.008:.003):.007;
        return [x*1.016,y+lift,z*1.045];
      });
      b.path('cord',loop,.0106,1.23,7,true);
    }
    if(i===1){
      // 上方小包压住第二只包的顶面，绳结打在外侧。
      b.orb('cord',[.026,.127,p.d*.51],[.022,.021,.014],1.13,8,4);
      return;
    }
    const top=p.h+.005;
    b.orb('cord',[0,top,0],[.029,.021,.026],1.29,9,5);
    for(const s of S){
      const q=points(12,t=>[s*(.084*sin(t*PI)+.003),top+.028*sin(PI*t)+s*.009*sin(2*t*PI),.033*sin(t*TAU)]);
      b.path('cord',q,.0082,1.27,6);
      b.path('cord',[[0,top,0],[s*.017,top+.014,s*.023],[s*.026,top+.01,s*.044],[s*.069,top-.005,s*.071]],.0079,1.22,5);
    }
  });
}
export function MRK_03_2(){
  return piece('MRK_03_2',{base:cot,knots:parcels.map((p,i)=>i===1?[p.x+.026,p.y+.127,p.z+p.d*.51]:[p.x,p.y+p.h+.005,p.z])},b=>parcels.forEach((p,i)=>packet(b,p,i)));
}
export const wedgeAngle=PI*3/16;
export function MRK_03_3(){
  const a=wedgeAngle;
  const tip=axle[2]+radius*Math.tan(a/2),back=tip+.158,h=(back-tip)*Math.tan(a);
  const hit=[wheelX,axle[1]-radius*cos(a),axle[2]+radius*sin(a)];
  return piece('MRK_03_3',{toe:[wheelX,0,tip],contact:hit,normal:[0,cos(a),-sin(a)]},b=>{
    const L=[],R=[];
    for(const s of S){
      const x=wheelX+s*.06;
      const pts=[[x,0,tip],[x,0,back],[x,h,back]];
      b.face('oak',pts,1.14,[[.08,.14],[.158,.14],[.158,.29]],[s,0,0]);(s<0?L:R).push(...pts);
    }
    for(let i=0;i<3;i++){
      const j=(i+1)%3;
      b.face(i===1?'end':'oak',[L[i],L[j],R[j],R[i]],i===0?.53:1.03,[[.31,.23],[.42,.23],[.42,.37],[.31,.37]]);
    }
    b.box('iron',[wheelX,.046,back+.002],[.118,.031,.009],1.32);
    b.loop('twine',[wheelX,.047,back+.025],.035,.028,.0069,1.18,'y',14,5);
    for(const s of S)b.rod('copper',[wheelX+s*.041,.045,back],[wheelX+s*.041,.045,back+.014],.01,1.61,6);
  });
}
export function MRK_03_4(){
  return piece('MRK_03_4',{back:[0,.54,.1845],clip:tie,axis:X},b=>{
    b.beam('iron',[0,.417,.195],[0,.636,.195],.081,.024,1.38);
    for(const y of [.451,.613])b.rod('copper',[0,y,.198],[0,y,.224],.015,1.76,7);
    b.rod('bronze',[-.062,.563,.218],[.062,.563,.218],.016,1.64,9);
    b.path('copper',[[-.047,.565,.218],[-.056,.499,.232],[-.031,.48,.237],[.031,.48,.237],[.056,.499,.232],[.047,.565,.218]],.012,1.72,8);
    for(const s of S)b.path('cord',[[s*.019,.49,.217],[s*.017,.473,.237],[s*.022,.507,.261],[s*.038,.529,.246],[s*.065,.518,.233],[s*.108,.467,.222],[s*.115,.402,.232]],.0086,1.21,6);
    b.orb('cord',[0,.489,.239],[.026,.019,.022],1.32,7,4);
  });
}
