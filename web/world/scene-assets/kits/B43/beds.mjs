// HME-04 / 05 · 架高绳床与可拆四柱顶。四柱服从主床的柱头插座。
import {distant,part,group,place,joint,bake,fade,grid,box,plate,prism,oval,turn,ball,stud,cyl,cap,cord,ring,rod,
  thread,TAU,PI,sin,cos,abs,both,lerp,max,min,clamp} from './loom.mjs';
import {pad,curtainPair,tassel} from './soft.mjs';
const X=.737,Z=.897,post=z=>z<0?1.305:.908;
const sockets=both.flatMap(s=>both.map(t=>[s*X,post(t),t*Z]));
const asBed=(id,anchors={})=>part(id,{front:[0,0,1],stand:[0,0,1.6],...anchors});
function postLeg(g,x,z){
  const height=post(z);
  const foot=group(g,x,0,z);
  turn(foot,'nut',0,0,0,[[.058,0],[.069,.026],[.066,.079],[.043,.113],[.04,.168],[.057,.228],
    [.071,.264],[.068,.292],[.052,.314],[.058,.404],[.074,.454]],10);
  cyl(foot,'iron',0,.016,0,.07,.069,.032,10);
  cyl(foot,'bronze',0,.318,0,.062,.066,.023,10);
  box(foot,'nut',0,(height+.384)/2,0,.13,height-.384,.128,.013);
  for(const [y,h,id,w] of [[.425,.038,'oak',.143],[.622,.027,'bronze',.134],[height-.099,.02,'bronze',.141],[height-.04,.057,'oak',.149],[height-.007,.014,'nut',.153]]){
    box(foot,id,0,y,0,w,h,w*.92,.006);
  }
  for(const s of both) {
    stud(foot,0,.532,.064*s,.018);stud(foot,0,height-.16,.064*s,.015,'bronze');
  }
}
function backboard(g) {
  const capY=u=>1.236+.205*(1-u*u)**2;
  const arch=Array.from({length:21},(_,i)=>[.691*(i/10-1),capY(i/10-1)]);
  // 透雕三叶孔，同一块木板有前后实体边。
  const holes=[oval(0,1.27,.034,.071,10),oval(-.076,1.24,.024,.049,9),oval(.076,1.24,.024,.049,9)];
  plate(g,'nut',0,0,-Z,[[.69,.485],[-.69,.485],...arch],.076,.006,{holes});
  for(const s of both) {
    const z=-Z+s*.046;
    cord(g,'oak',arch.map(([x,y])=>[x,y,z]),.022,20,7);
    cord(g,'brass',arch.map(([x,y])=>[x,y-.036,z]),.0058,20);
    box(g,'oak',0,.726,z,1.362,.048,.022,.006);
    for(let i=-3;i<=3;i++){
      const x=i*.184,top=capY(x/.69)-.127;
      if(i) {
        prism(g,'oak',x,(top+.774)/2,z,.145,top-.774,.022,.025,.003);
        prism(g,'nut',x,(top+.79)/2,z+.014*s,.114,top-.836,.012,.019,.003);
        plate(g,'bronze',x,top-.074,z+.024*s,[[0,.035],[-.024,0],[0,-.036],[.024,0]],.009,.002);
      }
    }
    // 透雕下的成对长叶
    for(const k of both){
      plate(g,'bronze',0,1.07,z+.026*s,[[0,-.097],[k*.02,.034],[k*.109,.12],[k*.065,.036]],.01,.002);
      rod(g,'brass',[0,1.019,z+.033*s],[k*.096,1.179,z+.033*s],.0046,5);
    }
    plate(g,'brass',0,1.083,z+.026*s,[[0,.111],[.021,.038],[0,-.091],[-.021,.038]],.011);
  }
}
export function HME_04_1({finials=true}={}) {
  const g=asBed('HME_04_1',{sockets,rope:[0,.558,0],linen:[0,.613,0]});
  for(const s of both) {
    for(const t of both)postLeg(g,s*X,t*Z);
    box(g,'nut',s*X,.52,0,.098,.213,1.802,.009);
    box(g,'oak',s*X,.592,0,.113,.045,1.797,.005);
    box(g,'bronze',s*X,.45,0,.104,.018,1.801,.003);
    for(let i=0;i<9;i++) {
      const z=(i-4)*.178;
      rod(g,'bronze',[s*.783,.538,z],[s*.803,.538,z],.013,8);
    }
  }
  backboard(g);
  const front=group(g,0,0,Z);
  box(front,'nut',0,.562,0,1.408,.296,.095,.012);
  box(front,'oak',0,.711,0,1.387,.055,.11,.008);
  box(front,'oak',0,.436,0,1.363,.048,.11,.008);
  for(const s of both) {
    for(let i=-2;i<=2;i++) {
      prism(front,'oak',i*.257,.574,s*.05,.223,.167,.012,.026,.003);
      prism(front,'nut',i*.257,.574,s*.059,.191,.139,.009,.022,.002);
      plate(front,i===0?'brass':'bronze',i*.257,.574,s*.069,[[0,.052],[.059,0],[0,-.052],[-.059,0]],.009,.0015);
      stud(front,i*.257,.574,s*.075,.019,i===0?'blue':'nut');
    }
  }
  const tops=joint(g,'finials');
  for(const [x,y,z] of sockets)cap(tops,x,y,z,.062,.157);
  tops.visible=finials;
  return bake(g);
}
export function HME_04_2() {
  const g=part('HME_04_2',{fit:[0,.558,0],rim:[0,.05,.824]},'bed-rim');
  for(const s of both) {
    box(g,'bark',s*.664,.019,0,.055,.038,1.68,.004);
    box(g,'nut',0,.019,s*.812,1.344,.038,.06,.004);
  }
  const n=11,m=13,a=.119,b=.123;
  if(distant){box(g,'twine',0,.028,0,1.318,.034,1.62);return bake(g)}
  // 经绳在每一根纬绳处交替上下，避免用平面格子纹模拟。
  for(let i=0;i<n;i++){
    const x=(i-5)*a;
    const pts=Array.from({length:m},(_,j)=>[x,.035+.0135*((i+j)%2?1:-1),b*(j-6)]);
    cord(g,'twine',[[x,.031,-.823],...pts,[x,.031,.823]],.012,m*2+4,5);
    for(const s of both)ring(g,'twine',x,.024,s*.816,.033,.009,9,TAU,'x');
  }
  for(let j=0;j<m;j++){
    const z=(j-6)*b;
    const pts=Array.from({length:n},(_,i)=>[(i-5)*a,.035-.0135*((i+j)%2?1:-1),z]);
    cord(g,'flax',[[-.669,.031,z],...pts,[.669,.031,z]],.0115,n*2+4,5);
    for(const s of both)ring(g,'twine',s*.664,.025,z,.03,.009,9);
  }
  return bake(g);
}
export function HME_04_3(){
  const g=part('HME_04_3',{fit:[0,.827,.505],axis:[1,0,0]},'sheet');
  const cx=.147,r=.147;
  grid(g,'cover',distant?4:10,distant?12:24,(u,v)=> {
    const R=r*(.989+.017*sin(6*PI*u)+.009*sin(17*v+u));
    return [(u-.5)*1.182,cx+R*sin(v*TAU),R*cos(v*TAU)];
  });
  for(const s of both) {
    const x=s*.593;
    rod(g,'indigo',[s*.581,cx,0],[x,cx,0],.143,24);
    const spiral=Array.from({length:60},(_,i)=>{
      const q=i/59,a=TAU*2.75*q,R=.015+.116*q;
      return [s*.596,cx+R*cos(a),R*sin(a)];
    });
    cord(g,'cushion',spiral,.012,60,6);
    for(const offset of [0,.019])ring(g,offset?'hem':'port',x-s*(.037+offset),cx,0,.147,.007,24,TAU,'x');
    const belt=group(g,.372*s,cx,0);
    cyl(belt,'hide',0,0,0,.15,.15,.062,24).rotation.z=PI/2;
    for(const side of both)ring(belt,'fell',side*.025,0,0,.15,.003,20,TAU,'x');
    box(belt,'brass',0,.123,.093,.073,.02,.063,.004).rotation.x=.91;
    stud(belt,0,.127,.104,.01,'nut');
  }
  // 留下一折压到床面
  grid(g,'cover',15,5,(u,v)=>[(u-.5)*1.16,.018+.064*v*v+.007*sin(19*u),.235-.111*v]);
  return bake(g);
}

export function HME_04_4() {
  const g=part('HME_04_4',{fit:[0,.613,0],pillow:[0,.216,-.546],roll:[0,.214,.505]},'rope');
  pad(g,'flax',0,0,0,1.393,.197,1.648,{pipe:'twine',depth:.02,round:.045});
  const at=(u,v)=>{
    const a=u*2-1,b=v*2-1,A=abs(a),B=abs(b),t=clamp((A-.74)/.26);
    const drop=t*t*(.39+.018*cos(b*13)+.04*sin(b*7+a));
    const fold=sin(8*PI*b+1.9*a+t*.7)+.4*sin(17*PI*b-.3*t);
    const x=Math.sign(a)*(.805*min(1,A/.81)+t*(.023+.011*fold)-.013*A**2*B**12);
    const y=.217-drop-.026*B**6-.032*A**7+.005*sin(14*b+a*5)+.009*sin(23*b-2*a)*A**5;
    const z=-b*(.827-.053*A**5)+.012*t*sin(7*b+1.3*a);
    return [x,y,z];
  };
  grid(g,'linen',distant?16:32,distant?12:32,at,{gain:(u,v)=>1-.16*abs(2*u-1)**9-.12*abs(2*v-1)**8});
  for(const s of [0,1]) {
    cord(g,'flax',Array.from({length:33},(_,i)=>at(s,i/32)),.0055,36);
    for(const offset of [.019,.045,.161]) {
      const pts=Array.from({length:33},(_,i)=>{
        const [x,y,z]=at(s===1?1-offset:offset,i/32);
        return [x+(offset<.15?(s?1:-1)*.006:0),y+(offset>.15?.006:0),z];
      });
      cord(g,offset<.04?'port':'indigo',pts,.0048,34);
    }
    // 床尾与床头的折边在两根木横梁内垂下
    grid(g,'flax',20,1,(u,v)=>{
      const [x,y,z]=at(.171+.658*u,s);
      return [x,y-v*.159,z+(s?1:-1)*.009*v];
    },{flip:s===1});
  }
  return bake(g);
}
export function HME_04_5() {
  const g=part('HME_04_5',{fit:[0,.829,-.546]},'sheet');
  pad(g,'ivory',0,0,0,1.054,.257,.455,{pipe:'twine',depth:.123,round:.18,grain:4,nu:22,nv:13});
  for(const s of both){
    cord(g,'flax',[[s*.451,.116,-.193],[s*.466,.171,-.143],[s*.468,.192,0],[s*.466,.17,.143],[s*.451,.116,.193]],.0053,14);
    for(let i=0;i<3;i++){
      const t=i-1;
      rod(g,'twine',[s*.505,.103,.012*t],[s*(.549+i*.013),.11+t*.014,.061*t],.0038,4,.0015);
    }
  }
  return bake(g);
}
export function bed({roll=true,pillow=true,linen=true,finials=true}={}) {
  const g=group();g.name='HME-04';g.add(HME_04_1({finials}));
  for(const o of [...(distant&&linen?[]:[HME_04_2()]),...(linen?[HME_04_4()]:[]),...(roll&&linen?[HME_04_3()]:[]),...(pillow&&linen?[HME_04_5()]:[])])
    place(g,o,...o.userData.anchors.fit);
  return g;
}

const beamY=2.346;
const rails={
  south:{at:[0,0,1.035],yaw:0,half:.838},
  west:{at:[-.91,0,0],yaw:-PI/2,half:.888},
  east:{at:[.91,0,0],yaw:PI/2,half:.888},
};
export function HME_05_1(){
  const g=part('HME_05_1',{fit:[0,.908,0],sockets:sockets.map(([x,y,z])=>[x,y-.908,z])},'posts');
  for(const [x,y,z] of sockets) {
    const a=group(g,x,y-.908,z),H=beamY-y;
    const prof=[[.055,0],[.059,.036],[.044,.065],[.062,.128],[.056,.146],[.038,.19],[.041,H-.245],
      [.056,H-.212],[.058,H-.173],[.043,H-.15],[.06,H-.121],[.072,H-.093],[.062,H]];
    turn(a,'nut',0,0,0,prof,12);
    for(const d of [.016,.163,H-.192,H-.115])cyl(a,'brass',0,d,0,.059,.061,.02,12);
    for(let i=0;i<6;i++) {
      const c=cos(i*PI/3)*.039,s=sin(i*PI/3)*.039;
      rod(a,'oak',[c,.187,s],[c,H-.239,s],.0049,5);
    }
    box(a,'oak',0,H-.032,0,.134,.073,.131,.009);
    for(const k of both)stud(a,0,H-.035,k*.067,.018);
  }
  return bake(g);
}
function cornice(a,half,front=true) {
  const w=2*half;
  box(a,'nut',0,.044,0,w+.045,.123,.105,.011);
  box(a,'oak',0,.101,0,w+.073,.046,.133,.009);
  box(a,'brass',0,.073,0,w+.053,.018,.124,.004);
  box(a,'bronze',0,.005,0,w+.05,.018,.115,.004);
  if(front)rod(a,'bronze',[-half,-.048,0],[half,-.048,0],.015,10);
  const shape=(u,v)=>[
    (u-.5)*w,.04-v*(.153+.096*(.5-.5*cos(u*6*PI))),
    .076+.011*cos(24*u*PI)+.012*v
  ];
  grid(a,'trim',distant?18:48,distant?2:5,shape,{flip:true,uv:(u,v)=>[u,1-v]});
  cord(a,'hem',Array.from({length:49},(_,j)=>shape(j/48,1)),.008,49);
  for(let i=0;i<3;i++){
    const x=(i-1)*w/3;
    tassel(a,x,-.202,.095,.77);
    stud(a,x,.032,.088,.017);
  }
}
export function HME_05_2({roof=false}={}) {
  const g=part('HME_05_2',{fit:[0,beamY,0],rails:Object.values(rails).map(r=>[r.at[0],-.048,r.at[2]])},'posts');
  for(const {at,yaw,half} of Object.values(rails))cornice(group(g,...at,yaw),half);
  cornice(group(g,0,0,-.901,PI),.896,false);
  for(const s of both)for(const t of both) {
    box(g,'nut',s*.822,.03,t>0?.966:-.89,.277,.079,t>0?.194:.125,.009);
    box(g,'oak',s*X,.033,t*Z,.138,.084,.138,.008);
    cap(g,s*X,.119,t*Z,.064,.168);
    plate(g,'bronze',s*X,.118,t*Z,oval(0,0,.075,.075,12),.016,.002).rotation.x=PI/2;
  }
  const top=joint(g,'roof');
  grid(top,'cover',distant?8:22,distant?8:20,(u,v)=>[(u-.5)*1.806,.092-.106*sin(u*PI)*sin(v*PI)+.008*cos(18*u),.982-v*1.86]);
  for(const s of both)cord(top,'hem',[[s*.87,.104,.985],[s*.459,.057,.519],[0,-.011,.052],[-s*.459,.057,-.414],[-s*.87,.104,-.89]],.009,24);
  top.visible=roof;
  g.setRoof=on=>{top.visible=!!on;return g};return bake(g);
}
function makeSides(g,build) {
  const sides={};
  for(const [name,{at,yaw,half}] of Object.entries(rails)) {
    const a=joint(g,name,...at,yaw);sides[name]=a;build(a,half);
  }
  g.setOpen=(value,side)=>{
    if(side&&!sides[side])throw Error('床帷侧名 '+side);
    for(const [key,a] of Object.entries(sides))if(!side||key===side)a.setOpen(value);
    return g;
  };
  g.setSideOpacity=(side,opacity)=>{
    const a=sides[side];if(!a)throw Error('床帷侧名 '+side);
    a.userData.alpha=clamp(opacity);fade(a,opacity);
    if(g.name==='HME_05_3')a.visible=opacity>0&&a.userData.open>=.93;
    return g;
  };
  return g;
}
export function HME_05_3({open=1}={}) {
  const g=part('HME_05_3',{fit:[0,0,0],waist:[0,1,0]},'curtain');
  makeSides(g,(a,half)=>{
    for(const s of both){
      const x=s*(half-.012)*.875;
      const b=group(a,x,1.005,.043);
      const rx=half*.152;
      grid(b,'hem',distant?12:24,distant?1:2,(u,v)=>[rx*sin(TAU*u),.057*(v-.5)-.014*cos(TAU*u),.068*cos(TAU*u)],{wrap:true});
      for(const t of both) {
        cord(b,'bronze',Array.from({length:20},(_,i)=>{
          const k=TAU*i/20;
          return [rx*sin(k),t*.028-.014*cos(k),.068*cos(k)];
        }),.0058,20,5,true);
      }
      plate(b,'brass',0,-.015,.07,[[0,-.056],[.042,0],[0,.056],[-.042,0]],.013,.002);
      stud(b,0,-.015,.082,.02,'wax');
      for(const t of both) {
        const h=t<0?-.181:-.113;
        cord(b,'hem',[[0,-.036,.074],[t*.038,h*.77,.111],[t*.037,h,.124]],.008,7);
        tassel(b,t*.037,h,.124,.83,t===1?'twine':'hem');
      }
    }
    a.setOpen=value=>{a.userData.open=clamp(value);a.visible=value>=.93&&a.userData.alpha!==0};
  });
  bake(g);return g.setOpen(open);
}
export function HME_05_4({open=0}={}) {
  const g=part('HME_05_4',{fit:[0,0,0],suspension:[0,2.298,0]},'rails');
  makeSides(g,(a,half)=>{
    curtainPair(a,{half,height:2.22,base:.036,wave:.039});
    // 门襟两侧的小回片沿转角遮住铁环之间的直视缝。
    if(a.name==='south') {
      const edges=group();
      for(const s of both) {
        grid(edges,'port',6,10,(u,v)=>[s*(.82+.091*u+.009*sin(3*PI*u)),
          .061+2.2*v,-.162*u+.008*cos(5*u)],{flip:s<0});
        cord(edges,'hem',[[s*.82,.061,.008],[s*.868,.051,-.054],[s*.911,.061,-.132]],.005,7);
      }
      bake(edges);edges.name='returns';edges.userData.separate=true;a.add(edges);
    }
  });
  return g.setOpen(open);
}
export function canopy({open=1,roof=false}={}) {
  const root=bed({finials:false});root.name='HME-05';
  const frame=HME_05_1(),crown=HME_05_2({roof}),ties=HME_05_3({open}),drapes=HME_05_4({open});
  for(const a of [frame,crown,ties,drapes])place(root,a,...a.userData.anchors.fit);
  root.setOpen=(value,side)=>{drapes.setOpen(value,side);ties.setOpen(value,side);return root};
  root.setSideOpacity=(side,alpha)=>{
    drapes.setSideOpacity(side,alpha);ties.setSideOpacity(side,alpha);
    return root;
  };
  root.setRoof=on=>{crown.setRoof(on);return root};
  return root;
}
