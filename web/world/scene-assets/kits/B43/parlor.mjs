// HME-20 / 22 / 25 · 阅读角、窗边和针线。灯头由宿主注入，布料不自发光。
import {T,part,group,place,joint,bake,fade,grid,box,plate,prism,oval,turn,ball,stud,cyl,cap,cord,ring,rod,
  thread,TAU,PI,sin,cos,abs,both,lerp,max,min,clamp} from './loom.mjs';
import {pad,curtainPair,tassel} from './soft.mjs';

function leg(g,x,z,h=.34,r=.055) {
  const a=group(g,x,0,z);
  const profile=[[.77,0],[1,.07],[1,.16],[.78,.22],[.62,.37],[.91,.56],[1.04,.63],[.97,.73],[.79,.78],[.85,1]];
  turn(a,'nut',0,0,0,profile.map(([u,v])=>[u*r,v*h]),10);
  for(const v of [.14,.76])cyl(a,'bronze',0,h*v,0,r*1.02,r,.016,10);
  box(a,'oak',0,h*.929,0,r*1.88,h*.19,r*1.88,.008);
}
function nailEdge(g,w,y,z,n) {
  for(let i=0;i<n;i++)stud(g,(i/(n-1)-.5)*w,y,z,.0095);
}
export function HME_20_1() {
  const g=part('HME_20_1',{front:[0,0,.487],seat:[0,.58,.052],stand:[0,0,1.1]});
  for(const s of both)for(const t of both)leg(g,.39*s,.316*t,.346,.057);
  box(g,'nut',0,.347,0,.893,.119,.759,.018);
  prism(g,'oak',0,.342,.374,.881,.075,.029,.015,.003);
  plate(g,'bronze',0,.346,.394,[[0,.04],[.086,.014],[.053,-.024],[0,-.047],[-.053,-.024],[-.086,.014]],.009,.002);
  stud(g,0,.346,.403,.015,'brass');
  pad(g,'rose',0,.383,.047,.784,.214,.693,{pipe:'twine',depth:.114,round:.12,grain:2,tuft:.49,nu:22,nv:16,under:'port'});
  const back=group(g,0,.431,-.32);back.rotation.x=-.135;
  const p=[[-.433,0],[.433,0],[.435,.866],[.402,.944],[.319,.96],[.227,1.051],
    [.108,1.085],[0,1.114],[-.108,1.085],[-.227,1.051],[-.319,.96],[-.402,.944],[-.435,.866]];
  plate(back,'nut',0,0,0,p,.09,.011);
  const crest=p.slice(2).map(([x,y])=>[x,y,.042]);
  for(const s of both){
    cord(back,'oak',crest.map(([x,y])=>[x,y,.045*s]),.021,24,7);
    cord(back,'brass',crest.map(([x,y])=>[x*.984,y-.03,.058*s]),.0065,21);
    plate(back,'bronze',0,1.05,s*.064,[[0,.087],[.072,.015],[.045,-.033],[0,-.079],[-.045,-.033],[-.072,.015]],.009,.003);
    stud(back,0,1.05,.074*s,.031,'blue');
  }
  // 靠背正面斜拉软包，背后保留衬绒和密排铜钉
  const cushion=pad(back,'chair',0,.533,.038,.811,.199,.936,{pipe:'hem',under:'port',depth:.11,round:.134,tuft:1,nu:28,nv:24});
  cushion.rotation.x=PI/2;
  const lining=pad(back,'port',0,.53,-.049,.725,.048,.81,{pipe:'hide',round:.124,depth:.016,nu:12,nv:10});
  lining.rotation.x=-PI/2;
  for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){
    const k=1-.056*(abs(i)+abs(j));
    const z=.038+.199*(.41+.087+(.5-.14)*k);
    stud(back,.203*i,.533+.234*j,z,.017,'bronze');
  }
  for(const s of both) {
    const a=group(g,s*.423,0,0);
    box(a,'nut',0,.529,0,.089,.335,.675,.012);
    const panel=pad(a,'port',s*.035,.549,0,.307,.085,.652,{pipe:'twine',round:.155,nu:12,nv:12});
    panel.rotation.z=-s*PI/2;
    box(a,'oak',0,.674,.015,.134,.089,.761,.021);
    const arm=pad(a,'rose',0,.696,.038,.174,.136,.769,{pipe:'hem',round:.156,tuft:.32,grain:3,nu:12,nv:18});
    arm.rotation.x=.05;
    rod(a,'port',[0,.716,.356],[0,.716,.419],.09,16);
    ring(a,'hem',0,.716,.419,.073,.007,16);
    stud(a,0,.716,.423,.039,'rose');
    prism(a,'oak',0,.509,.349,.105,.298,.083,.026,.006);
    prism(a,'nut',0,.511,.395,.066,.184,.01,.018,.002);
    stud(a,0,.581,.405,.012);
    stud(a,0,.438,.405,.012);
    const wing=group(back,s*.392,.642,.127,s*.085);
    const wingPad=pad(wing,'rose',0,0,0,.156,.238,.655,{depth:.084,pipe:'hem',round:.188,under:'port'});
    wingPad.rotation.x=PI/2;
    for(let i=0;i<7;i++)stud(wing,s*.059,i*.078-.21,.182,.0083,'brass');
    for(let i=0;i<10;i++)stud(back,s*.37,.151+i*.077,-.053,.01,'bronze');
  }
  nailEdge(g,.694,.397,.383,14);
  g.setOpacity=value=>{fade(g,value);return g};
  return bake(g);
}
export function HME_20_2(){
  const g=part('HME_20_2',{front:[0,0,.253],top:[0,.356,0]});
  for(const s of both)for(const t of both)leg(g,.26*s,.168*t,.172,.042);
  box(g,'nut',0,.174,0,.629,.088,.422,.014);
  box(g,'oak',0,.196,0,.651,.033,.443,.008);
  pad(g,'chair',0,.196,0,.695,.171,.483,{pipe:'hem',under:'port',tuft:.76,round:.16,depth:.104,nu:20,nv:16});
  for(const s of both)nailEdge(g,.531,.167,.213*s,11);
  for(let i=-1;i<=1;i++)ball(g,'port',i*.17,.344,0,.016,.007,.016,7);
  return bake(g);
}
export function HME_20_3({lantern,lit=false}={}) {
  const g=part('HME_20_3',{front:[0,0,.266],head:[0,1.468,0],shelf:[0,.718,.154]});
  turn(g,'iron',0,0,0,[[.003,0],[.214,0],[.228,.031],[.207,.058],[.159,.074],[.133,.111],
    [.107,.142],[.069,.151],[.056,.251],[.042,.272],[.031,.296],[.031,1.286],[.052,1.333],[.087,1.404]],16);
  for(const [h,r] of [[.052,.207],[.141,.108],[.257,.056],[.706,.053],[1.281,.042],[1.404,.094]]) {
    ring(g,'brass',0,h,0,r,.009,16,TAU,'y');
  }
  for(const s of both) {
    cord(g,'bronze',[[s*.024,.357,.012],[s*.117,.502,.118],[s*.175,.577,.136],[s*.14,.647,.168],[s*.097,.625,.172],[s*.107,.583,.164]],.014,12);
    rod(g,'bronze',[s*.14,.618,.166],[s*.174,.671,.166],.012,6);
    cord(g,'brass',[[s*.024,1.099,0],[s*.119,1.193,0],[s*.127,1.276,0],[s*.067,1.296,0],[s*.067,1.249,0]],.012,12);
  }
  box(g,'oak',0,.691,.154,.503,.051,.232,.01);
  box(g,'nut',0,.736,.046,.504,.128,.039,.008);
  for(const s of both)box(g,'nut',s*.238,.752,.159,.039,.134,.226,.007);
  box(g,'bronze',0,.724,.259,.492,.031,.014,.003);
  cyl(g,'bronze',0,1.42,0,.166,.084,.053,16);
  cyl(g,'iron',0,1.454,0,.163,.166,.028,16);
  bake(g);
  g.setHead=(factory,on=false)=>{
    g.getObjectByName('lamp-head')?.removeFromParent();
    if(factory) {
      const obj=factory(g,0,1.468,0,.62,on);
      obj.name='lamp-head';obj.userData.separate=true;
    }
    return g;
  };
  return g.setHead(lantern,lit);
}
export function HME_20_4(){
  const g=part('HME_20_4',{spine:[0,.102,.012],stop:[0,.123,.141]},'table');
  pad(g,'indigo',0,0,0,.446,.092,.323,{pipe:'twine',round:.077});
  for(const s of both) {
    const wing=group(g,s*.106,.041,-.022);
    wing.rotation.order='XZY';wing.rotation.z=s*.206;wing.rotation.x=.229;
    pad(wing,'cushion',0,0,0,.221,.116,.287,{pipe:'hem',depth:.092,round:.142});
    rod(g,'port',[s*.191,.097,.114],[s*.025,.092,.114],.028,10);
    stud(g,s*.154,.123,.12,.01);
  }
  cord(g,'hem',[[0,.143,-.132],[0,.115,-.011],[0,.082,.129],[0,.038,.174]],.0055,10);
  return bake(g);
}

// 窗台上表面为 y=0。贴墙法向 +Z，内外帘在独立的轴上运行。
export function HME_22_1({open=0}={}) {
  const g=part('HME_22_1',{fit:[0,0,.281],rail:[0,2.088,0],tie:[1.002,.9,.044]},'rail');
  g.setOpacity=value=>{fade(g,value);return g};
  return curtainPair(g,{id:'portiere',half:1.14,base:.052,height:1.994,folds:6,wave:.043}).setOpen(open);
}
export function HME_22_2({open=0}={}) {
  const g=part('HME_22_2',{fit:[0,1.289,.129],rail:[0,.635,0]},'rail');
  g.setOpacity=value=>{fade(g,value);return g};
  return curtainPair(g,{id:'linen',half:1.005,base:.077,height:.516,folds:7,wave:.029,short:true}).setOpen(open);
}
export function HME_22_3() {
  const g=part('HME_22_3',{fit:[1.144,.915,.062],throat:[-.129,0,.248],mount:[0,0,0]},'wall');
  // 右侧单钩，左侧绕自己的 Z 轴旋转 π。
  plate(g,'bronze',0,0,.014,[[0,.119],[-.023,.084],[-.042,.041],[-.039,-.056],[0,-.115],[.039,-.056],[.042,.041],[.023,.084]],.019,.003);
  for(const s of both)stud(g,0,.072*s,.028,.011);
  cord(g,'brass',[[0,0,.02],[.029,0,.097],[.023,0,.241],[-.021,0,.357],[-.12,0,.389],[-.223,0,.377],[-.266,0,.352],[-.249,0,.334]],.0165,23,8);
  for(const [x,z] of [[.027,.108],[.026,.134]])rod(g,'bronze',[x,0,z],[x,0,z+.009],.024,10);
  ball(g,'brass',-.246,0,.334,.029,.029,.031,9);
  stud(g,-.247,0,.361,.014,'blue');
  return bake(g);
}
export function HME_22_4(){
  const g=part('HME_22_4',{fit:[0,0,.58],support:[0,0,0]},'sill');
  pad(g,'cushion',0,0,0,1.485,.163,.366,{under:'lake',depth:.085,tuft:.55,round:.09,grain:3,nu:26});
  for(const s of both){
    cord(g,'hem',[[s*.67,.066,-.163],[s*.697,.102,-.079],[s*.69,.113,.014],[s*.693,.095,.105],[s*.674,.069,.163]],.0048,9);
    ball(g,'lake',s*.363,.147,0,.018,.008,.018,8);
  }
  return bake(g);
}

// 家用针线盒。翻盖后沿轴心在箱体上缘后方，轴销与内面分层。
function spool(p,x,y,z,id,h=.086) {
  for(const k of [0,1])cyl(p,'oak',x,y+.007+k*(h-.014),z,.034,.034,.012,12);
  cyl(p,id,x,y+h/2,z,.029,.029,h-.017,12);
  cyl(p,'nut',x,y+h-.0005,z,.009,.009,.002,9);
  for(let i=0;i<3;i++)ring(p,id,x,y+.017+i*(h-.03)*.41,z,.029,.0026,13,TAU,'y');
}
export function HME_25_1({open=0}={}) {
  const g=part('HME_25_1',{front:[0,.15,.194],hinge:[0,.19,-.184],floor:[0,.036,0]},'table');
  const W=.274,D=.166;
  box(g,'nut',0,.023,0,.574,.039,.356,.008);
  box(g,'port',0,.042,0,.529,.014,.305,.004);
  for(const s of both){
    box(g,'oak',0,.108,s*D,.559,.151,.022,.003);
    box(g,'nut',0,.174,s*D,.571,.021,.026,.003);
    box(g,'nut',s*W,.108,0,.026,.153,.323,.004);
    box(g,'oak',s*W,.174,0,.029,.02,.316,.003);
    for(const k of both) {
      box(g,'bronze',s*.24,.046,k*.178,.063,.022,.005,.001);
      box(g,'bronze',s*.262,.064,k*.179,.019,.056,.006,.001);
      stud(g,s*.262,.071,k*.183,.005);
      cyl(g,'iron',s*.248,.006,k*.138,.021,.021,.012,8);
    }
    rod(g,'brass',[s*.128,.19,-.184],[s*.203,.19,-.184],.012,10);
    box(g,'bronze',s*.164,.157,-.178,.053,.061,.009,.003);
  }
  box(g,'nut',-.048,.102,0,.011,.118,.314,.002);
  box(g,'nut',.108,.092,.034,.306,.09,.011,.002);
  for(let i=0;i<2;i++)for(let j=0;j<3;j++)
    spool(g,-.203+.096*i,.05,-.1+j*.098,['rose','hem','lake','flax','lilac','indigo'][i*3+j],.102);
  for(let i=0;i<3;i++){
    const roll=group(g,.017+i*.087,.087,-.058);
    cyl(roll,i===0?'flax':i===1?'rose':'moss',0,0,0,.037,.037,.162,12).rotation.x=PI/2;
    ring(roll,'twine',0,0,.009,.037,.004,12);
  }
  for(let i=0;i<4;i++) {
    const x=.002+i*.065;
    cyl(g,i===2?'blue':'ivory',x,.056,.093,.024,.024,.013,12);
    ring(g,'bronze',x,.063,.093,.018,.0022,12,TAU,'y');
    for(const s of both)cyl(g,'nut',x+s*.006,.064,.093,.003,.003,.002,7);
  }
  prism(g,'bronze',0,.131,.182,.074,.092,.009,.009,.001);
  stud(g,0,.136,.191,.014,'brass');
  const lid=joint(g,'lid',0,.19,-.184);
  box(lid,'nut',0,.019,.184,.582,.039,.369,.009);
  box(lid,'oak',0,.041,.184,.528,.021,.323,.008);
  box(lid,'port',0,-.002,.184,.494,.009,.274,.004);
  for(const s of both) {
    box(lid,'bronze',s*.245,.053,.184,.009,.006,.278,.002);
    box(lid,'bronze',0,.053,.184+s*.136,.492,.006,.008,.002);
    box(lid,'bronze',s*.164,.016,.01,.048,.026,.027,.002);
    // 两条压带只固定在盖内，撤去箱底不影响 lid 轴。
    box(lid,'twine',s*.137,-.008,.184,.026,.005,.261,.001).rotation.y=.24*s;
    stud(lid,s*.242,.022,.369,.005,'brass');
    for(const t of both) {
      const leaf=plate(lid,'brass',s*.086,.054,.184,[[0,0],[s*.048,.046*t],[s*.115,.052*t],[s*.079,.016*t]],.003);
      leaf.rotation.x=-PI/2;
    }
  }
  for(const [r,y,id] of [[.116,.054,'nut'],[.089,.057,'hem'],[.069,.06,'lake']]) {
    plate(lid,id,0,y,.184,[[0,r*.82],[-r,0],[0,-r*.82],[r,0]],.003,.0008).rotation.x=-PI/2;
  }
  for(const s of [-1,0,1]) {
    const leaf=plate(lid,'brass',0,.064,.201,[[0,-.022],[.012,.014],[0,.038],[-.012,.014]],.003);
    leaf.rotation.order='XZY';leaf.rotation.x=-PI/2;leaf.rotation.z=s*.82;
  }
  prism(lid,'bronze',0,.004,.37,.032,.049,.009,.006,.001);
  g.setOpen=n=>{g.userData.open=clamp(n);lid.rotation.x=-g.userData.open*105*PI/180;lid.updateMatrixWorld(true);return g};
  bake(g);return g.setOpen(open);
}
export function HME_25_2() {
  const g=part('HME_25_2',{top:[0,.108,0]},'table');
  cyl(g,'nut',0,.01,0,.083,.079,.02,14);
  ring(g,'bronze',0,.019,0,.082,.006,16,TAU,'y');
  const lobe=(u,v)=>{
    const a=TAU*u,b=(v-.5)*2.86,r=.109*cos(b)*(1-.083*cos(a*8));
    return [r*sin(a),.064+.053*sin(b)-.009*v**8,r*cos(a)];
  };
  grid(g,'rose',48,12,lobe,{wrap:true,gain:(u,v)=>.84+.17*(1-cos(TAU*u*8))});
  for(let i=0;i<8;i++)cord(g,'twine',Array.from({length:9},(_,j)=>lobe(i/8,j/8)),.0025,10,4);
  cyl(g,'port',0,.108,0,.026,.032,.013,12);
  ball(g,'brass',0,.118,0,.012,.007,.012,7);
  for(let i=0;i<6;i++){
    const a=.46+2.364*i,r=i%2?.05:.074;
    const x=r*sin(a),z=r*cos(a),head=[1.39*x,.166+.024*sin(i*8.3),1.46*z];
    rod(g,'silver',[x,.081,z],head,.0017,5);
    ball(g,['ivory','blue','brass','lake','ivory','wax'][i],...head,.0085,.009,.0085,8);
  }
  return bake(g);
}
export function HME_25_3(){
  const g=part('HME_25_3',{tail:[.179,.004,.081]},'table');
  const profile=[[-.138,-.088],[-.097,-.088],[-.081,-.056],[.079,-.056],[.103,-.087],[.142,-.087],
    [.142,.087],[.123,.087],[.118,.055],[.112,.086],[.101,.086],[.079,.056],[-.084,.056],[-.101,.088],[-.138,.088]];
  plate(g,'oak',0,.025,0,profile,.023,.002,{holes:[oval(-.117,.036,.011,.011,10)]}).rotation.x=-PI/2;
  for(let i=0;i<15;i++) {
    const x=-.077+.0108*i,z=.061+.004*cos(i*4);
    const pts=[[x,.008,-z],[x,.0055,0],[x,.008,z],[x,.026,z+.008],[x,.044,z],[x+.004,.045,0],[x+.008,.045,-z],[x,.022,-z-.006]];
    cord(g,i<4?'twine':'lake',pts,.0054,13,5,true);
  }
  cord(g,'lake',[[.066,.046,.05],[.117,.044,-.057],[.147,.016,-.057],[.182,.006,.005],[.166,.005,.057],[.179,.005,.081]],.0036,15,4);
  bake(g);
  const mesh=g.children[0];
  mesh.geometry.translate(0,-mesh.geometry.boundingBox.min.y,0);
  g.userData.anchors.tail[1]=.005;
  return g;
}
export function HME_25_4(){
  const g=part('HME_25_4',{darn:[0,.377,0]},'table');
  turn(g,'oak',0,0,0,[[.002,0],[.073,0],[.082,.025],[.061,.063],[.041,.078],[.033,.153],
    [.041,.202],[.06,.221],[.094,.233],[.13,.25],[.137,.268],[.124,.298],[.092,.327],[.043,.342],[.003,.346]],18);
  for(const [y,r] of [[.055,.065],[.198,.042],[.221,.065]])ring(g,'nut',0,y,0,r,.006,16,TAU,'y');
  // 旧袜翻过蘑菇形楦头，露出原木手柄。袜口对折，下沿有两道色带。
  const rows=[[-.126,.054,.088,.1],[-.124,.09,.083,.09],[-.132,.117,.076,.078],
    [-.143,.182,.081,.071],[-.14,.233,.083,.085],[-.109,.285,.081,.098],
    [-.059,.309,.062,.106],[.006,.32,.054,.107],[.075,.304,.052,.088],[.111,.298,.029,.061],[.128,.29,.004,.004]];
  const sock=(u,v,i,j)=>{
    const [x,y,w,d]=rows[j],a=TAU*u;
    if(j<4)return [x+w*sin(a),y+.006*cos(2*a),d*cos(a)];
    const tilt=[0,0,0,0,.34,.71,1.28,1.57,1.79,1.91,1.96][j];
    return [x+w*sin(a)*cos(tilt),y-w*sin(a)*sin(tilt),d*cos(a)];
  };
  grid(g,'sock',24,10,sock,{wrap:true});
  ball(g,'rose',.127,.29,0,.0045,.008,.008,7);
  for(const j of [0,1,2]){
    cord(g,j===1?'flax':'port',Array.from({length:22},(_,i)=>sock(i/22,0,0,j)),.0076,24,6,true);
  }
  const patch=(u,v,lift=0)=>{
    const x=(u-.5)*.115,z=(.5-v)*.105;
    return [x,.377-2.47*x*x-2.3*z*z+lift,z];
  };
  grid(g,'lake',10,10,(u,v)=>patch(u,v),{gain:.97});
  for(let i=0;i<7;i++) {
    const a=(i+.43)/7;
    for(const side of [0,1]) {
      const b=side?-.09:.09;
      cord(g,'flax',[patch(side-b,a,-.012),patch(side,a,.005),patch(side+b,a+.024,.003)],.0028,4,4);
      cord(g,'twine',[patch(a,side-b,-.012),patch(a,side,.005),patch(a+.031,side+b,.003)],.0028,4,4);
    }
  }
  return bake(g);
}
