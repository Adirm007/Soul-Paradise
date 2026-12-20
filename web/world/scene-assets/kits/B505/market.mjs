// MRK-02。斜撑属于货台，撤篷后不悬着垂片。摊布与果汁印共享两个展开面。
import {Build,group,piece,add,S,TAU,points,tone} from './geom.mjs';
const {PI,sin,cos,min,abs}=Math;
export const countertop=(u,v)=>[(u-.5)*.78,.755,-.19+.543*v];
export function apron(u,v){
  const a=sin(PI*6*u+.44*v),b=sin(PI*12*u-1.35*v);
  return [(u-.5)*(.78-.008*v),.755-v*(.341+.019*sin(PI*u)-.02*cos(PI*u*4)),.353+(.016*a+.008*b+.008)*v+.011*sin(v*PI)];
}
export function roof(u,v){
  const k=(u*7)%1;
  return [(u-.5)*.968,1.865-.275*v-.055*sin(v*PI)+.027*sin(PI*k)-.019*sin(PI*u),-.413+.72*v];
}
function flounce(u,v){
  const k=(u*7)%1;
  const [x,y,z]=roof(u,1);
  return [x,y-(.103+.065*sin(PI*k))*v,z+.016*sin(PI*v)+.024*sin(k*PI)*v+.012*v];
}
function post(b,x,s){
  const z=-.283;
  b.beam('oak',[x,.063,z],[x,1.83,z],.072,.075,.62);
  b.box('bronze',[x,.783,z],[.085,.084,.088],1.32);
  b.beam('oak',[x,1.337,z],[x,1.543,.146],.055,.043,.8,{face:[1,0,0]});
  b.beam('oak',[x,1.742,-.39],[x,1.491,.301],.058,.048,.9,{face:[1,0,0]});
  b.beam('oak',[x,1.439,z],[x-s*.172,1.695,z],.045,.048,.73);
  for(const [y,zz] of [[1.34,z],[1.55,.126],[1.692,z]]){
    b.rod('copper',[x-.038,y,zz],[x+.038,y,zz],.014,1.32,7);
  }
  for(const y of [1.255,1.684]){
    b.box('iron',[x,y,z],[.083,.035,.085],1.19);
    b.rod('copper',[x,y,z+.041],[x,y,z+.053],.011,1.6,7);
  }
}
export function MRK_02_1(){
  return piece('MRK_02_1',{foot:[0,0,0],front:[0,0,1],tray:[-.108,.755,.029],canopy:[[0,1.846,-.413],[0,1.571,.307]],lip:countertop(.5,1)},b=>{
    for(const s of S){
      const x=.401*s;
      for(const z of [-.283,.265]){
        b.turn('rock',[x,0,z],[[0,.08],[.064,.08],[.086,.064]],8,.89,{angle:PI/8});
        if(z>0)b.beam('oak',[x,.079,z],[x,.69,z],.081,.089,.71);
        b.box('iron',[x,.125,z],[.094,.088,.102],1.2);
        b.box('copper',[x,.163,z],[.098,.013,.104],1.35);
      }
      post(b,x,s);
      for(const z of [-.291,.265])b.rod('copper',[x,.188,z-.05],[x,.188,z+.05],.017,1.44,6);
      for(const y of [.189,.618])b.beam('oak',[x,y,-.299],[x,y,.275],.075,.07,.78);
      for(let k=0;k<4;k++)b.box('oak',[x,.274+.088*k,-.017],[.044,.084,.469],.6+.079*k);
      b.beam('oak',[x+s*.029,.222,-.259],[x+s*.029,.585,.22],.055,.031,.67,{face:[1,0,0]});
      b.beam('oak',[-.426,.174,s*.283],[.427,.174,s*.283],.095,.084,.81);
      b.beam('oak',[-.435,.621,s*.283],[.435,.621,s*.283],.087,.085,.88);
      for(let j=0;j<8;j++){
        const k=(j-3.5)*.089;
        b.beam('oak',[k,.202,s*.273],[k,.597,s*.273],.084,.034,.51+.081*((j*7)%5),{bevel:.006});
      }
      if(s<0)b.beam('oak',[-.36,.578,-.306],[.365,.214,-.306],.065,.036,.63);
      b.box('iron',[x,.623,.32],[.067,.107,.021],1.23);
      b.rod('copper',[x,.637,.321],[x,.637,.343],.015,1.36,7);
    }
    for(let j=0;j<5;j++)b.beam('oak',[-.467,.703,(j-2)*.138],[.467,.703,(j-2)*.138],.097,.137,.98+j*.038,{bevel:.008});
    b.beam('oak',[-.458,1.696,-.283],[.458,1.696,-.283],.071,.069,.73);
    b.rod('oak',[-.456,1.52,.278],[.456,1.52,.278],.026,.83,10);
    for(const s of S){
      b.orb('copper',[s*.458,1.52,.278],[.029,.035,.035],1.25,8,4);
      b.turn('iron',[s*.401,1.774,-.283],[[0,.046],[.027,.046],[.044,.027]],8);
    }
    // 厚麻布、滚边与下垂的两个缀穗，正面的小贝壳缺一块。
    b.box('flax',[0,.752,.0815],[.778,.005,.541],.94);
    b.grid('counter',4,3,countertop,1);
    b.grid('apron',32,10,apron,(u,v)=>1+.07*cos(u*PI*6+v*.2));
    for(const u of [.014,.986]){
      const p=apron(u,1);
      b.path('hem',points(9,t=>add(apron(u,t),[0,0,.001])),.0056,1.09,5);
      b.turn('twine',p,[[-.086,.019],[-.047,.009],[-.034,.006],[-.024,.014],[-.016,.012],[0,.005]],8,1.27);
      b.loop('copper',add(p,[0,-.031,0]),.011,.011,.004,1.51,'y',8,5);
    }
  });
}
export function MRK_02_2(){
  return piece('MRK_02_2',{rear:roof(.5,0),front:roof(.5,1),hem:flounce(.5,1)},b=>{
    b.grid('awning',42,16,roof,(u,v)=>.97+.05*cos(u*TAU*7+PI)+.03*sin(v*7));
    b.grid('scallop',42,5,flounce,(u,v)=>.92+.08*sin((u*7%1)*PI)+.04*v);
    for(let j=0;j<=7;j++){
      const u=j/7;
      b.path('twine',points(14,v=>add(roof(u,v),[0,.004,0])),.0048,.91,5);
      if(j>0&&j<7){
        const p=flounce(u,1);
        b.orb('copper',add(p,[0,-.013,0]),[.011,.016,.011],1.54,7,4);
      }
    }
    b.path('hem',points(56,u=>flounce(u,1)),.0052,1.23,5);
    for(const s of S){
      const x=.401*s;
      for(const v of [.053,.29,.82,.964]){
        const [_,y,z]=roof(.5+x/.968,v);
        b.loop('twine',[x,y-.051,z],.048,.073,.007,1.13,'z',12,5);
      }
      const y=roof(.5+x/.968,.18)[1];
      b.turn('bronze',[x,y,-.283],[[-.043,.054],[.005,.052],[.042,.03],[.081,.019]],8,1.32);
      b.orb('copper',[x,y+.089,-.283],[.026,.035,.026],1.57,8,5);
    }
    // 两侧的斜边向外翻下，不伸入顾客格。
    for(const u of [0,1])b.grid('port',18,3,(v,w)=>{
      const [x,y,z]=roof(u,v);
      return [x,y-w*(.087+.024*sin(v*PI)),z];
    },1.38);
  });
}
function pear(b,p,i,r){
  const color=[[1.02,.7,.32],[.73,.31,.25],[1.31,1.19,.6],[1.26,.85,.45]][i%4];
  b.local(p,[.052*sin(i*41),i*.7,.085*cos(i*27)],()=>{
    b.turn(i%4===2?'rush':'ochre',[0,0,0],[[0,.45*r],[r*.21,.81*r],[r*.84,r],[r*1.41,.87*r],[1.78*r,.51*r],[r*1.63,.13*r]],8,color);
    b.rod('oak',[0,1.63*r,0],[.013,2.17*r,0],.004,.42,5);
    if(i%3!==1){
      const a=[.011,2*r,0],d=add(a,[.043,.015,.017]);
      b.face('moss',[a,add(a,[.015,.017,-.009]),d,add(a,[.022,.004,.025])],[1.1,1.4,.59]);
    }
  });
}
export function MRK_02_3(){
  const pivot=[-.108,.755,.029];
  return piece('MRK_02_3',{base:pivot,fruit:add(pivot,[0,.046,0])},b=>{
    b.local(pivot,[0,-.062,0],()=>{
      b.box('oak',[0,.021,0],[.46,.042,.333],.96);
      for(const s of S){
        b.beam('oak',[-.257,.069,.174*s],[.257,.069,.174*s],.093,.029,.98);
        b.beam('oak',[.243*s,.074,-.163],[.243*s,.074,.163],.025,.105,.82);
        for(const z of [-.174,.174]){
          b.box('iron',[.224*s,.073,z],[.033,.103,.038],1.31);
          b.rod('copper',[.224*s,.081,z-.024],[.224*s,.081,z+.024],.009,1.71,6);
        }
        b.path('bronze',points(10,t=>[s*.248,.123+.043*sin(t*PI),(t-.5)*.123]),.009,1.42,5);
      }
      let k=0;
      for(let j=0;j<3;j++)for(let i=0;i<4;i++){
        pear(b,[(i-1.5)*.107,.042,(j-1)*.103],k++,.052);
      }
      for(let j=0;j<2;j++)for(let i=0;i<3;i++){
        if(i===2&&j===1)continue;
        pear(b,[(i-1)*.106,.114,(j-.5)*.104],k++,.051);
      }
    });
  });
}
export function MRK_02_4(){
  const root=group('MRK_02_4',{turn:countertop(.777,1),top:countertop(.777,.823),streak:apron(.777,.39)});
    const b=new Build(506);
    const u0=.624,u1=.954;
    b.grid('juice',10,4,(u,v)=>add(countertop(u0+u*(u1-u0),.665+.335*v),[0,.0013,0]));
    // 与宿主同分段，可随摊布整体移除。
    b.grid('spill',22,14,(u,v)=>add(apron(u0+u*(u1-u0),v*.72),[0,0,.0021]));
    b.mesh(root,'juice','trace');
    return root;
}
