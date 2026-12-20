// TRC · 局部 XY 为贴附面，+Z 朝外。薄片、纤维和扣件都有侧边。
import {T,part,bake,joint,place,group,box,grid,plate,rod,ring,cord,ball,stud,oval,thread,prism,dims,
  sin,cos,PI,TAU,both} from './loom.mjs';
const sign=(id,anchors={})=>part(id,{attach:[0,0,0],...anchors},'surface');
export function affix(parent,item,point=[0,0,0],normal=[0,0,1],roll=0,reverse=false) {
  const n=new T.Vector3(...normal);
  if(n.lengthSq()<1e-12)throw Error('安装面法向不可为零');
  n.normalize();
  const up=Math.abs(n.y)>.99?new T.Vector3(0,0,-Math.sign(n.y)):new T.Vector3(0,1,0);
  const right=up.clone().cross(n).normalize();
  const frame=group(parent,...point);
  frame.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(right,n.clone().cross(right),n));
  frame.rotateZ(roll);
  const seat=group(frame);
  // 以独立根测量，允许在翻到背面时把最外一层贴到支撑面。
  item.removeFromParent();item.position.set(0,0,0);item.rotation.set(0,0,0);
  const bounds=dims(item);
  seat.position.z=.001+(reverse?bounds.max[2]:-bounds.min[2]);
  seat.rotation.y=reverse?PI:0;seat.add(item);
  return frame;
}
function braid(g,points,r=.006){
  cord(g,'silver',points,r,points.length*3,6);
  const curve=new T.CatmullRomCurve3(points.map(q=>new T.Vector3(...q)));
  const len=curve.getLength(),steps=Math.max(1,Math.round(len/.027));
  for(let j=0;j<steps;j++) {
    const a=curve.getPointAt((j+.14)/steps),b=curve.getPointAt((j+.42)/steps);
    rod(g,'iron',[a.x-r*.32,a.y+r*.67,a.z+r*.66],[b.x+r*.18,b.y-r*.61,b.z+r*.69],.00145,4);
  }
}
function knot(g,x,y,hand) {
  const path=[[-.038,-.004,0],[-.018,.001,.004],[.018,.019,.014],[.028,.001,.012],[.013,-.019,.002],
    [-.015,-.016,.001],[-.023,.012,.002],[.002,.024,.004],[.011,.007,.002],[-.011,-.012,.018],
    [.003,-.022,.018],[.024,-.009,.019],[.036,.003,.002]].map(([u,v,z])=>[x+u,y+v*hand,z+.008]);
  cord(g,'silver',path,.0076,39,7);
  cord(g,'ivory',path.map(([a,b,c])=>[a+.002,b,c+.006]),.0018,35,4);
  cord(g,'silver',[[x-.012,y-.019,.017],[x-.009,y,.036],[x-.014,y+.017,.02]],.0048,9);
}
export function TRC_02_1() {
  const g=sign('TRC_02_1',{knots:[[-.083,.004,.015],[.07,-.018,.015]],cut:[.195,.011,.009]});
  g.userData.sign='thread';
  braid(g,[[-.222,.034,.008],[-.184,.018,.008],[-.155,.021,.009],[-.121,0,.008]]);
  knot(g,-.083,.004,1);
  braid(g,[[-.047,.007,.01],[-.017,-.002,.008],[.003,-.019,.009],[.032,-.014,.008]]);
  knot(g,.07,-.018,-1);
  braid(g,[[.106,-.021,.01],[.142,-.013,.009],[.164,.003,.008],[.195,.011,.009]]);
  return bake(g);
}
export function TRC_02_2(){
  const g=sign('TRC_02_2',{cut:[0,0,0]});
  g.userData.fibers=7;
  for(let i=0;i<7;i++) {
    const y=(i-3)*.012,dx=[.068,.053,.082,.073,.048,.057,.077][i];
    cord(g,i%3===1?'ivory':'silver',[[0,.1*y,.009],[dx*.37,.27*y,.005+i*.001],
      [dx*.68,.84*y,.012+.003*cos(i)],[dx,y+.005*sin(3*i),.005+.002*i]],i===3?.0028:.002,8,5);
  }
  rod(g,'silver',[-.006,0,.009],[.012,0,.009],.0068,7,.0054);return bake(g);
}
export function threadSign({fray=true}={}) {
  const g=group(),twist=TRC_02_1();g.add(twist);g.name='thread';
  if(fray)place(g,TRC_02_2(),.195,.011,0,.03);
  return g;
}
export function TRC_04_1() {
  const g=sign('TRC_04_1',{back:[.009,.014,0],flap:[0,.002,.021]});
  g.userData.sign='receipt';
  plate(g,'paper',0,0,.003,[[-.176,-.096],[-.16,-.115],[-.017,-.114],[-.011,-.109],[0,-.116],
    [.171,-.114],[.176,-.092],[.174,.109],[.084,.113],[.079,.109],[-.174,.114]],.005,.0006);
  // 纸张先折起下半幅，再把略卷的上半幅压在其上
  plate(g,'flax',0,0,.007,[[-.174,-.112],[.17,-.112],[.169,.019],[.122,.025],[-.167,.018]],.003,.0006);
  plate(g,'ivory',.002,-.001,.01,[[-.173,-.109],[.168,-.109],[.169,.018],[-.15,.015],[-.167,-.005]],.002);
  rod(g,'paper',[-.173,-.11,.006],[.169,-.11,.006],.0059,7);
  const edge=(u,v)=>[(u-.5)*.348,.112-v*(.106+.057*(1-Math.abs(u*2-1))+.004*sin(17*u)),
    .012+.01*v+.006*cos(8*u)*v+.007*sin(v*PI)];
  grid(g,'paper',14,4,edge,{flip:true,gain:(u,v)=>.96+.15*v+.06*sin(9*u)});
  const points=Array.from({length:15},(_,i)=>edge(i/14,1));
  cord(g,'flax',points,.0026,21);
  rod(g,'paper',[-.173,.111,.007],[.174,.111,.007],.0069,8);
  plate(g,'paper',.128,-.108,.012,[[0,0],[.041,.001],[.041,.036]],.002).rotation.x=.16;
  // 背面的折痕与蜡分开
  for(const s of both)rod(g,'flax',[s*.166,.104,.0005],[s*.054,-.003,.0005],.0015,4);
  return bake(g);
}
function seal(g,id,r,broken=false,print=g){
  const outline=Array.from({length:28},(_,i)=>{
    const a=i*TAU/28,q=r*(1+sin(7*a)*.071+cos(3*a)*.08+sin(9*a)*.032);
    return [q*cos(a),q*sin(a)];
  });
  if(broken)outline.splice(21,5,[.007,-r*.54],[.002,-r*.35],[.019,-r*.45]);
  plate(g,id,0,0,.007,outline,.009,.002);
  const rim=ring(g,id,0,0,.014,r*.749,r*.092,24,broken?PI*1.62:TAU);
  rim.rotation.z=broken?-.33:0;
  if(!broken)plate(g,id,0,0,.014,oval(0,0,r*.67,r*.67,22),.003,.001,{gain:.81});
  // 压出缺口贝壳，保持货签正面空白
  for(let i=-2;i<=2;i++) {
    const a=i*.54;
    rod(print,id,[r*.07*i,-r*.285,.017],[r*.55*sin(a),r*(.67*cos(a)-.19),.017],r*.041,6,r*.081,1.34);
  }
  cord(print,id,[[-.31*r,-.21*r,.017],[0,-.36*r,.017],[r*.31,-.21*r,.017]],r*.055,7);
  if(broken) {
    plate(g,id,.028,-.045,.005,[[-.006,-.002],[-.002,.011],[.015,.014],[.009,0]],.007,.001);
    ball(g,id,-.054,.036,.004,.009,.006,.004,8);
  }
}
export function TRC_04_2() {
  const g=sign('TRC_04_2');seal(g,'wax',.058,true);return bake(g);
}
export function receiptSign({back=true,wax=true}={}) {
  const g=group(),paper=TRC_04_1();g.add(paper);g.name='receipt';
  if(wax) {
    const seal=place(g,TRC_04_2(),.009,back?.014:-.028,back?0:.024,back?PI:0);
    seal.name='TRC_04_2';
  }
  return g;
}

export function TRC_06_1() {
  const g=sign('TRC_06_1',{start:[-.18,-.029,.004],end:[.17,.021,.004]});
  const fold=[[-.18,-.029,.005],[-.126,-.003,.005],[-.057,-.014,.005],[.037,.021,.005],[.12,.011,.005],[.17,.021,.005]];
  const curve=new T.CatmullRomCurve3(fold.map(a=>new T.Vector3(...a)));
  cord(g,'port',fold,.006,24);
  for(let j=0;j<10;j++) {
    const [x,y]=curve.getPointAt((j+.34)/10).toArray(),s=j%2===0?-1:1;
    const d=.024+.004*sin(j*1.7);
    const left=[x-.01*s,y-d,.002],right=[x+.01*s,y+d,.002];
    for(const [a,b] of [left,right])ball(g,'nut',a,b,.003,.007,.005,.003,7);
    cord(g,j===6?'silver':'flax',[left,[x-.003*s,y-d*.45,.014],[x+.002,y+.004,.018],right],.0048,7,5);
  }
  cord(g,'flax',[[.157,.026,.008],[.18,.038,.01],[.17,.015,.017],[.148,.03,.022],[.194,.059,.004]],.0045,13);
  return bake(g);
}
export function TRC_06_2() {
  const g=sign('TRC_06_2',{newHole:[.105,0,.014]});
  const holes=[-.12,-.045,.03,.105].map((x,i)=>oval(x,0,i===3?.016:.012,i===3?.012:.014,10,.07*(i+1)));
  plate(g,'hide',0,0,.008,[[-.21,-.059],[.155,-.059],[.214,0],[.155,.059],[-.21,.059]],
    .014,.001,{holes});
  for(const s of both) {
    rod(g,'fell',[-.206,.048*s,.015],[.155,.048*s,.015],.0037,5);
    thread(g,'twine',[-.201,.038*s,.016],[.147,.038*s,.016],14,.00165,[0,.003,0]);
    rod(g,'twine',[.154,.038*s,.016],[.19,0,.016],.0019,4);
  }
  for(let i=0;i<4;i++) {
    const x=-.12+.075*i;
    ring(g,i===3?'twine':'fell',x,0,.016,.015,.0029,12).scale.set(i===3?1.2:.9,1,1);
  }
  for(let i=0;i<5;i++){
    const a=-.82+.42*i;
    rod(g,'twine',[.105+.019*cos(a),.015*sin(a),.016],
      [.105+(.023+.003*i)*cos(a),.024*sin(a),.022+(i%2)*.006],.0017,4,.0007);
  }
  return bake(g);
}
export function TRC_06_3() {
  const g=sign('TRC_06_3',{ends:[[-.218,0,.066],[.218,0,.066]]});
  const r=.046,z=.066;
  rod(g,'oak',[-.218,0,z],[.218,0,z],r,14);
  for(const s of both)rod(g,'end',[s*.217,0,z],[s*.22,0,z],r,14);
  cord(g,'nut',[[-.194,.012,z+.044],[-.103,.01,z+.045],[-.039,-.012,z+.045],[.018,0,z+.046]],.003,12);
  // 单根螺旋缠绳，收尾压在交叉处，端头可与家用长柄对接
  const points=Array.from({length:12*12+1},(_,i)=>[-.105+i*.0015,.052*sin(TAU*i/12),z+.052*cos(TAU*i/12)]);
  cord(g,'twine',points,.0096,12*12,6);
  for(const s of both) {
    const x=.104*s-.01;
    ring(g,'port',x,0,z,.052,.0081,15,TAU,'x');
    ring(g,'hem',x+.014*s,0,z,.05,.006,15,TAU,'x');
    cord(g,'flax',[[x,.044,z+.03],[x/2,.019,z+.059],[0,0,z+.064],[-x/2,-.019,z+.059],[-x,-.044,z+.03]],.0068,10);
  }
  ball(g,'twine',0,0,z+.064,.016,.012,.01,9);
  return bake(g);
}
export function TRC_06_4() {
  const g=sign('TRC_06_4');
  const shape=[[-.183,.043],[-.156,-.065],[-.05,-.081],[.047,-.063],[.168,-.071],
    [.19,.023],[.166,.074],[.049,.067],[-.089,.086],[-.161,.072]];
  plate(g,'iron',0,0,.009,shape,.012,.003);
  for(const s of both)for(const t of both){
    const x=s*.134,y=t*.036;
    ring(g,'bronze',x,y,.0165,.017,.0035,10);
    stud(g,x,y,.018,.015,'brass');
  }
  for(let i=0;i<3;i++)rod(g,'silver',[-.047+i*.017,-.031,.015],[.051+i*.015,.043,.015],.0015,4,.0008,.51);
  return bake(g);
}

function blank(g,x,y,z,w,h,id='ivory') {
  const face=joint(g,'blank',x,y,z);
  prism(face,id,0,0,0,w,h,.003,.011,.0007);
  g.userData.anchors.blank=[x,y,z+.0022];
  g.userData.printArea=[w-.022,h-.022];
  g.setBlank=visible=>{face.visible=!!visible;return g};
}
export function TRC_07_1() {
  const g=sign('TRC_07_1',{eyelet:[-.134,0,.01]});
  plate(g,'paper',0,0,.005,[[-.18,-.059],[-.125,-.104],[.177,-.104],[.17,.104],[-.125,.104],[-.18,.061]],
    .006,.001,{holes:[oval(-.134,0,.016,.016,12)]});
  ring(g,'bronze',-.134,0,.009,.019,.005,12);
  cord(g,'twine',[[-.135,.006,.007],[-.167,.025,.024],[-.229,.062,.019],[-.286,.049,.009],
      [-.268,.002,.011],[-.215,-.004,.008],[-.14,-.005,.003]],.0058,20);
  for(const s of both)rod(g,'hide',[-.102,s*.084,.009],[.154,s*.084,.009],.002,4);
  blank(g,.032,0,.011,.225,.122);
  return bake(g);
}
export function TRC_07_2(){
  const g=sign('TRC_07_2');
  for(const s of both)rod(g,'twine',[s*.113,.098,.008],[-s*.112,-.096,.008],.0078,7);
  const matrix=joint(g,'blank',0,0,.013);
  seal(group(g,0,0,.013),'clay',.105,false,matrix);
  g.userData.anchors.blank=[0,0,.031];
  g.userData.printArea=[.085,.069];
  g.setBlank=visible=>{matrix.visible=!!visible;return g};
  return bake(g);
}
export function TRC_07_3(){
  const g=sign('TRC_07_3',{eyelet:[-.184,0,.052]});
  for(let k=0;k<3;k++) {
    const path=Array.from({length:40},(_,j)=>{
      const a=TAU*(j/10+k/3);
      return [-.22+.44*j/39,.015*cos(a),.052+.015*sin(a)];
    });
    cord(g,k===1?'twine':'hem',path,.0128,40,6);
  }
  const profile=[[-.043,.024],[.043,.024],[.053,.037],[.053,.078],[.041,.094],[-.04,.094],[-.05,.08],[-.05,.04],[-.043,.024]];
  for(let i=0;i<profile.length-1;i++) {
    const [y,z]=profile[i],[Y,Z]=profile[i+1];
    const a=i===4?'ivory':'paper';
    grid(g,a,1,1,(u,v)=>[(u-.5)*.208,v?Y:y,v?Z:z],{flip:true});
  }
  for(const s of both)rod(g,'hide',[s*.088,-.044,.094],[s*.088,.043,.094],.0023,5);
  blank(g,0,0,.097,.15,.067,'flax');return bake(g);
}
export function TRC_07_4(){
  const g=sign('TRC_07_4',{eyelet:[0,.17,.022]});
  prism(g,'oak',0,0,.013,.375,.205,.018,.026,.0035);
  for(const s of both){
    ring(g,'bronze',s*.121,.1,.021,.019,.005,12);
    stud(g,s*.157,0,.024,.01,'brass');
  }
  cord(g,'fell',[[-.121,.106,.021],[-.071,.151,.023],[0,.182,.024],[.071,.151,.023],[.121,.106,.021]],.007,16,6);
  ring(g,'brass',0,.181,.024,.021,.005);
  prism(g,'bronze',0,0,.025,.289,.151,.005,.02,.0018);
  blank(g,0,0,.03,.272,.134,'flax');
  return bake(g);
}
