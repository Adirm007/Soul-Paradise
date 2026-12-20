import { group, box, orb, cylinder, ring, torus, rod, shade, glow, batch, surface, lathe } from './materials.js';

export const brass='#e3aa51', gilt='#ffd27f', iron='#505163', oak='#ad7244', bark='#50352d', walnut='#794332', cream='#f6deaf';
const sides=[-1,1];
const timber=(...args)=>box(...args,'wood');
const metal=(...args)=>box(...args,'metal');

export function lantern(parent,x,y,z,size=1, lit=true) {
  const p=group(parent,x,y,z);
  p.scale.setScalar(size);
  cylinder(p,iron,0,.05,0,.22,.24,.1,'metal',8);
  cylinder(p,brass,0,.135,0,.155,.21,.08,'metal',8);
  cylinder(p,lit?'#ffdf87':'#38506a',0,.385,0,.164,.16,.42,lit?'lit':'glaze',8);
  for(let i=0;i<6;i++) {
    const a=i*Math.PI/3;
    metal(p,bark,Math.sin(a)*.175,.38,Math.cos(a)*.175,.024,.49,.024);
  }
  cylinder(p,brass,0,.65,0,.10,.25,.15,'metal',8);
  ring(p,gilt,0,.58,0,.228,.017);
  torus(p,brass,0,.805,0,.106,.02);
  if (lit) glow(p,0,.4,.02,1.55,'#ffae37',.85);
  return p;
}
export function bottle(parent,x,y,z,size=1,color='#367d77') {
  const p=group(parent,x,y,z);
  p.scale.setScalar(size);
  cylinder(p,color,0,.165,0,.14,.125,.29,'glaze');
  cylinder(p,color,0,.346,0,.054,.141,.087,'glaze');
  cylinder(p,color,0,.448,0,.052,.06,.15,'glaze');
  ring(p,brass,0,.51,0,.058,.014);
  cylinder(p,oak,0,.545,0,.047,.045,.07,'wood');
  cylinder(p,cream,0,.192,0,.14,.135,.084,'cloth');
  return p;
}
export function bowl(parent,x,y,z,size=1,color='#fff3cf') {
  const p=group(parent,x,y,z);
  p.scale.setScalar(size);
  // 圈足、弧形腹壁、卷口与碗底连成一圈，内壁在反向镜头下也能接住灯影。
  lathe(p,color,0,0,0,[
    [0,.016],[.071,.016],[.072,0],[.089,0],[.091,.027],[.13,.042],[.168,.07],
    [.199,.108],[.216,.146],[.217,.156],[.21,.162],[.203,.158],[.187,.119],
    [.159,.083],[.124,.059],[.081,.045],[.04,.041],[0,.04],
  ],'glaze',36);
  ring(p,'#31576d',0,.116,0,.202,.005,'glaze');
  ring(p,'#557487',0,.137,0,.212,.0025,'glaze');
  ring(p,'#3c7285',0,.047,0,.085,.0038,'glaze');
  return p;
}
export function rationBowl(parent,x,y,z,size) {
  const item=bowl(parent,x,y,z,size);
  item.userData.pick='bowl';
  // 只有从早餐摊带走的这一只带补过的磕痕。
  for (const [a,b] of [
    [[-.014,.161,.21],[-.019,.132,.212]], [[-.019,.132,.212],[.015,.105,.199]],
    [[.015,.105,.199],[.008,.083,.183]],
  ]) rod(item,walnut,a,b,.008);
  return item;
}
export function books(p,x,y,z,number=3) {
  const stack=group(p,x,y,z,.17);
  for(let i=0;i<number;i++) {
    const book=group(stack,0,.041+i*.081,0,Math.sin(i*13.7)*.24);
    const color=['#653736','#394e55','#ab723f','#675171'][i%4];
    box(book,cream,0,0,0,.36,.062,.25,'cloth');
    for (const s of sides) box(book,color,0,.036*s,0,.39,.012,.27,'cloth');
    box(book,color,0,0,.13,.39,.074,.016);
    for (const s of sides) metal(book,brass,s*.15,0,.142,.015,.06,.008);
  }
  return stack;
}
export function barrel(p,x,y,z,size=1) {
  const root=group(p,x,y,z);
  root.scale.setScalar(size);
  shade(root,0,0,1.2,1);
  cylinder(root,iron,0,.022,0,.377,.372,.044,'metal',14);
  for (const s of sides) cylinder(root,oak,0,.49+s*.23,0,.402-s*.034,.402+s*.034,.46,'wood',14);
  for (const h of [.105,.38,.63,.88]) cylinder(root,iron,0,h,0,.448-Math.abs(h-.5)*.14,.448-Math.abs(h-.5)*.14,.052,'metal',14);
  for(let i=0;i<14;i++){
    const stave=group(root,0,0,0,i*2*Math.PI/14);
    for (const s of sides) rod(stave,bark,[0,.49,.43],[0,.49+.46*s,.362],.012,'wood');
  }
  ring(root,bark,0,.95,0,.363,.024,'wood');
}
export function basket(p,x,y,z,size=1) {
  const b=group(p,x,y,z);
  b.scale.setScalar(size);
  cylinder(b,'#bc8855',0,.153,0,.31,.25,.29,'wood',18);
  for (let j=0;j<5;j++) ring(b,'#e5bc75',0,.07+.058*j,0,.258+.012*j,.018,'wood');
  for(let i=0;i<9;i++) {
    const a=i*2.38,r=i===8 ? 0:.21;
    orb(b,['#ab4736','#da913e','#719143'][i%3],Math.sin(a)*r,.31+(i===8?.1:.02),Math.cos(a)*r,.089,.09,.089);
  }
}

function trunk(p,open) {
  // 局部 +Z 是正面，盖子沿背面的 X 轴开启，全部零件保持在 1×1 占地内。
  for(const side of sides) {
    for(const z of [-.25,.25]) timber(p,bark,side*.355,.08,z,.12,.16,.12);
    for(let i=0;i<3;i++) {
      timber(p,i===1?'#965232':oak,0,.185+i*.131,.31*side,.88,.124,.06);
      timber(p,walnut,side*.41,.185+i*.131,0,.055,.124,.565);
    }
    for(const x of [-.392,.392]) metal(p,brass,x,.318,side*.346,.06,.438,.025);
    for(const h of [.147,.47]) {
      for(const x of [-.39,.39]) orb(p,gilt,x,h,side*.362,.012,.012,.008,'metal');
      metal(p,brass,.441*side,h,0,.019,.024,.639);
    }
    metal(p,brass,.445*side,.312,0,.03,.131,.127).rotation.x=.785;
    torus(p,brass,side*.457,.299,0,.081,.016).rotation.y=Math.PI/2;
  }
  timber(p,bark,0,.117,0,.86,.095,.65);
  box(p,surface(5,'#cc8d8c'),0,.17,0,.75,.023,.525);
  for(const y of [.103,.522]) {
    for(const s of sides) {
      metal(p,brass,0,y,.329*s,.92,.046,.054);
      metal(p,brass,.432*s,y,0,.053,.046,.62);
    }
  }
  const axle=-.287;
  const lid=group(p,0,.553,axle);
  for(const x of [-.275,.275]) {
    for(const s of sides) {
      metal(p,iron,x,.315,.351*s,.082,.424,.026);
      for(let i=0;i<3;i++) orb(p,gilt,x,.17+i*.15,.371*s,.018,.018,.012,'metal');
    }
    cylinder(p,brass,x,lid.position.y,axle,.04,.04,.164,'metal').rotation.z=Math.PI/2;
    for(const s of sides) cylinder(p,gilt,x+s*.072,lid.position.y,axle,.044,.044,.017,'metal').rotation.z=Math.PI/2;
    metal(p,brass,x,.521,-.334,.119,.045,.103);
    metal(p,brass,x,.473,-.372,.123,.133,.024);
    for(const s of sides) orb(p,gilt,x+s*.036,.442,-.387,.011,.011,.007,'metal');
  }
  for(let i=0;i<7;i++) {
    const arc=(i-3)*.206;
    const z=.31+.48*Math.sin(arc),y=.48*Math.cos(arc)-.327;
    timber(lid,i%2?oak:'#995a34',0,y,z,.87,.05,.104).rotation.x=arc;
    for(const x of [-.415,-.275,.275,.415]) {
      metal(lid,Math.abs(x)>.3 ? brass:iron,x,y+.033,z,.074,.031,.109).rotation.x=arc;
    }
    for(const x of [-.406,.406]) timber(lid,walnut,x,y/2,z,.055,Math.max(.012,y),.103);
  }
  metal(lid,brass,0,.01,.643,.93,.054,.044);
  for(const s of sides) {
    for(const z of [.098,.511]) orb(lid,gilt,.275*s,.141,z,.014,.011,.014,'metal');
    for(const y of [.206,.421]) metal(p,bark,.379*s,y,0,.015,.027,.563);
  }
  for (const s of sides) metal(lid,brass,.43*s,0,.31,.06,.034,.65);
  metal(lid,gilt,0,-.065,.677,.092,.18,.031);
  metal(p,brass,0,.39,.385,.178,.172,.04).rotation.z=Math.PI/4;
  metal(p,bark,0,.39,.409,.126,.126,.014).rotation.z=Math.PI/4;
  torus(p,gilt,0,.39,.421,.071,.008);
  orb(p,'#150e15',0,.407,.42,.025,.022,.008);
  box(p,'#150e15',0,.385,.423,.024,.046,.009);
  for (const x of [-.273,.273]) {
    metal(lid,iron,x,-.01,.054,.083,.022,.145);
    orb(lid,gilt,x,-.028,.083,.015,.012,.015,'metal');
  }
  lid.userData.hinge=true;
  lid.rotation.x=open ? -1.49 : 0;
  return lid;
}
function table(p,slot) {
  for(const side of sides) {
    for(const z of [-.32,.32]) {
      timber(p,bark,.807*side,.365,z,.118,.73,.117);
      metal(p,brass,.807*side,.112,z,.129,.054,.129);
    }
    timber(p,walnut,.81*side,.225,0,.085,.08,.67);
    timber(p,walnut,0,.615,.346*side,1.826,.18,.079);
  }
  for(let i=0;i<4;i++) timber(p,i%2?oak:'#bd8351',0,.739,-.337+i*.225,1.94,.104,.217);
  books(p,-.55,.799,.09,2);
  bottle(p,.733,.797,-.245,.98);
  bottle(p,.45,.797,-.238,.69,'#804627');
  box(p,'#28626b',.14,.803,.022,.435,.018,.95,'cloth');
  box(p,'#28626b',.14,.669,.489,.435,.277,.018,'cloth');
  for(const s of sides) box(p,brass,.14+s*.167,.813,.025,.022,.01,.945,'cloth');
  if (slot) rationBowl(p,slot.localX,slot.height,slot.localY,1.14);
}
function cupboard(p) {
  for(const x of [-.81,.81]) for(const z of [-.277,.277]) timber(p,bark,x,.057,z,.137,.114,.119);
  timber(p,bark,0,1,0,1.83,1.89,.70);
  timber(p,walnut,0,2,0,1.95,.131,.825);
  for(let i=-4;i<=4;i++) timber(p,i%2?walnut:'#784638',i*.195,1,-.369,.184,1.864,.047);
  for(const y of [.216,1.08,1.78]) {
    timber(p,bark,0,y,-.413,1.832,.111,.068);
    for(const x of [-.819,-.47,.471,.813]) orb(p,brass,x,y,-.448,.013,.014,.014,'metal');
    for(const s of sides) timber(p,walnut,s*.927,y,0,.042,.124,.749);
  }
  for(const s of sides) {
    for (const z of [-.315,.31]) timber(p,bark,.937*s,1,z,.048,1.875,.076);
    timber(p,walnut,s*.874,1,-.427,.077,1.83,.069);
    rod(p,bark,[.85*s,.246,-.416],[.066*s,1.752,-.416],.086,'wood');
  }
  for(const s of sides) {
    timber(p,oak,.44*s,1,.382,.84,1.695,.072);
    for(const y of [.62,1.46]) {
      timber(p,'#875134',.44*s,y,.428,.686,.605,.052);
      timber(p,walnut,.44*s,y,.458,.565,.519,.02);
    }
    torus(p,brass,.116*s,1.05,.475,.061,.014);
    for(const y of [.286,1.776]) metal(p,brass,.814*s,y,.459,.17,.046,.02);
  }
  basket(p,-.4,2.08,0,.95);
  for(let i=0;i<3;i++) bottle(p,.1+i*.26,2.08,.086*Math.cos(i*2),.67+i*.146,i%2?'#3c7471':'#b3612b');
}
function cot(p) {
  for(const z of [-.87,.87]) {
    timber(p,walnut,0,z<0?.55:.365,z,1.8,z<0?.8:.43,.097);
    for(const x of [-.827,.827]) {
      timber(p,bark,x,.5,z,.136,1,.14);
      orb(p,brass,x,1.019,z,.095,.083,.095,'metal');
    }
  }
  timber(p,bark,0,.341,0,1.71,.254,1.7);
  box(p,cream,0,.507,0,1.566,.176,1.604,'cloth');
  for(const side of sides) orb(p,cream,.373*side,.662,-.49,.366,.136,.205,'cloth');
  box(p,'#476f79',0,.626,.218,1.68,.15,1.084,'cloth');
  for(const z of [-.23,-.16,.62]) box(p,'#dbae61',0,.703,z,1.69,.012,.028,'cloth');
}
function screen(p) {
  for (let i=0;i<3;i++) {
    const pane = group(p,(i-1)*.61,0,0,(i%2?1:-1)*.27);
    box(pane,surface(5,'#d1aea4'),0,.973,0,.589,1.54,.065);
    for(const s of sides) {
      timber(pane,bark,.296*s,.905,0,.051,1.81,.087);
      timber(pane,bark,0,.97+.731*s,0,.593,.089,.096);
      for (const h of [.246,1.743]) metal(pane,brass,.293*s,h,0,.062,.115,.098);
    }
  }
}
export function stool(p,x=0,y=0,z=0) {
  const legs=group(p,x,y,z);
  for (const s of sides) for(const v of sides) rod(legs,walnut,[.23*s,.0137,.23*v],[.15*s,.431,.15*v],.074,'wood');
  cylinder(legs,oak,0,.464,0,.338,.324,.099,'wood',14);
  ring(legs,brass,0,.433,0,.328,.012);
}
export function positionFurniture(p,item) {
  p.position.set(item.x+item.width/2,0,item.y+item.depth/2);
  p.rotation.y=-item.angle*Math.PI/180;
}
export function furniture(parent,item,withBowl=false) {
  const p=group(parent);
  positionFurniture(p,item);
  p.name=item.name;
  p.userData.width=item.bodyWidth;
  p.userData.pick=item.id;
  shade(p,0,0,item.bodyWidth*1.42,item.bodyDepth*1.26);
  switch(item.id) {
    case 'chest': {
      const body=group(p);
      const lid=trunk(body,item.open);
      p.add(lid);
      batch(lid);
      batch(body);
      return p;
    }
    case 'counter': table(p,withBowl && item.slots.find(slot=>slot.id==='bowl')); break;
    case 'cot': cot(p); break;
    case 'cupboard': cupboard(p); break;
    case 'screen': screen(p); break;
    case 'stool': stool(p); break;
    case 'barrel':
      barrel(p,0,0,0,.979);
      cylinder(p,brass,0,.409,.423,.038,.057,.11,'metal').rotation.x=Math.PI/2;
      metal(p,brass,0,.465,.461,.107,.029,.032);
      bottle(p,-.122,.947,-.039,.771);
      bottle(p,.138,.947,.046,.605,'#986433');
      break;
    case 'basket':
      basket(p,0,.011,0,1.268);
      torus(p,oak,0,.402,0,.377,.021,'wood');
      torus(p,cream,0,.402,0,.391,.011,'cloth');
      box(p,'#9b4536',0,.214,.393,.193,.154,.014,'cloth');
      box(p,brass,0,.214,.407,.07,.07,.016,'metal').rotation.z=.785;
      break;
    case 'crate':
      timber(p,bark,0,.326,0,.78,.641,.785);
      for(const s of sides) {
        for(let j=0;j<5;j++) {
          timber(p,oak,0,.072+j*.127,.399*s,.786,.116,.041);
          timber(p,oak,.396*s,.072+j*.127,0,.058,.116,.827);
        }
        for(const t of sides) timber(p,bark,.382*s,.3335,.387*t,.084,.667,.09);
        rod(p,walnut,[-.365,.045,.441*s],[.365,.592,.441*s],.069,'wood');
      }
      for(let j=0;j<5;j++) timber(p,oak,0,.66,(j-2)*.156,.807,.061,.148);
      books(p,-.136,.703,.058,3);
      cylinder(p,'#496575',.221,.815,-.043,.127,.127,.668,'cloth').rotation.x=Math.PI/2;
      for (const z of [-.256,.113]) torus(p,cream,.221,.815,z,.126,.013,'cloth');
      break;
  }
  if (!withBowl || item.id!=='counter') batch(p);
  return p;
}
