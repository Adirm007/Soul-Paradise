import * as T from '../three.module.js';
import {group,shade,rod,box,cylinder,torus,ring,orb,batch,glow} from '../materials.js';
import {furnitureOrders,landmarkOrders,lightOrders,partCenter} from '../scene-catalog.js';
import {discardGeometry,fromPieces} from './library.js';
import {keyOf,rise,stakeMount,stableCode} from './layout.js';

// 三件可挂灯容器共用原正面。旧备用静物在桶顶放瓶、箱上放书、空篮也有果子，均已退出世界入口。
function storageBackup(id,filled) {
  const p=new T.Group(),iron='#49414a',hide='#774637',brass='#b48953';
  if(id==='basket') {
    const body=group(p);
    body.scale.z=.864;
    cylinder(body,'#644333',0,.056,0,.297,.263,.112,'wood',16);
    for(let i=0;i<9;i++) ring(body,i%2?'#a96938':'#c59055',0,.103+i*.043,0,.289+i*.014,.024,'wood');
    for(let i=0;i<14;i++) {
      const a=i*Math.PI/7,at=(r,y)=>[Math.sin(a)*r,y,Math.cos(a)*r];
      rod(body,'#e1b370',at(.279,.033),at(.422,.461),.027,'wood');
    }
    const at=i=>[Math.cos(i*Math.PI/12)*.393,.458+Math.sin(i*Math.PI/12)*.376,0];
    for(let j=0;j<12;j++) rod(body,'#ba844d',at(j),at(j+1),.042,'wood');
    if(filled) for(let i=0;i<8;i++) {
      const a=i*2.399,r=i===7?0:.225;
      orb(body,['#94432d','#b58844','#7e813b'][i%3],Math.sin(a)*r,i===7?.476:.387,Math.cos(a)*r,.101,.098,.102);
    }
  } else if(id==='barrel') {
    for(const s of [-1,1]) {
      cylinder(p,s<0?'#845135':'#986341',0,.489+s*.244,0,s<0?.39:.337,s<0?.337:.39,.489,'wood',16);
      for(const u of [.196,.412]) ring(p,iron,0,.489+s*u,0,u>.3?.351:.376,.026);
    }
    for(let j=0;j<16;j++) {
      const a=j*Math.PI/8,q=(r,y)=>[Math.sin(a)*r,y,Math.cos(a)*r];
      for(const sign of [-1,1]) rod(p,'#6a4434',q(.388,.489),q(.337,.489+sign*.478),.014,'wood');
    }
    cylinder(p,hide,.154,.965,-.077,.049,.051,.023,'wood',8);
  } else if(id==='crate') {
    box(p,'#374767',0,.436,0,.89,.87,.698,'cloth');
    for(const s of [-1,1]) {
      box(p,hide,.262*s,.441,0,.077,.884,.732,'wood');
      box(p,brass,.262*s,.612,.376,.101,.122,.017,'metal');
      box(p,iron,.262*s,.615,.386,.062,.069,.012,'metal');
      for(const k of [-1,1]) for(const y of [.078,.794])
        box(p,hide,s*.396,y,k*.319,.143,.149,.114,'wood');
      rod(p,brass,[s*.132,.859,0],[s*.121,.954,0],.034,'metal');
    }
    box(p,hide,0,.951,0,.268,.055,.059,'wood');
  } else return null;
  batch(p);
  return p;
}

// 物件中心来自旋转后包围盒，局部 +Z 为正面。世界 Y 在进入渲染前才换算。
export function furnishing(root,deck,part,frame) {
  const {id,angle,bodyWidth,bodyDepth}=part;
  const order=furnitureOrders[id];
  if (!order) return null;
  const {far}=frame.detail;
  const slot=part.slots.find(s=>s.id==='bowl');
  const filled=Object.keys(part.contents).length>0;
  const node=frame.make(order,'furniture/'+id,(art,kit,sources)=>{
    switch (id) {
      case 'counter': {
        const table=kit.make();
        if (slot) {
          const mount=table.getObjectByName('bowl');
          mount.position.set(slot.localX,slot.height,slot.localY);
          mount.add(sources[1].art.OBJ_03_1({detail:far?'map':'near'}));
        }
        return fromPieces(table,slot?['createCounterKit','OBJ_03_1']:['createCounterKit']);
      }
      case 'screen': return far?art.forMap('screen'):art.OBJ_02_1();
      case 'chest': return art.OBJ_04_1({open:part.open?1:0});
      case 'cot': return art.cot({layers:4});
      case 'cupboard': return art.OBJ_06_1({crown:!far});
      case 'stool': return art.OBJ_07_1();
      case 'barrel': return art.OBJ_08_1();
      case 'basket': return art.OBJ_09_1({contents:filled,far});
      case 'crate': return art.OBJ_10_1();
    }
  },{also:slot?['OBJ-03']:[],reuse:[far,!!part.open,filled,slot?.localX,slot?.localY,slot?.height],
    free:id==='screen'?discardGeometry:undefined});
  const model=node??storageBackup(id,filled);
  if (!model) return null;
  const p=partCenter(deck,part);
  const body=group(root,p.x-deck.x,0,p.z-deck.z,-angle*Math.PI/180);
  body.name=part.name;
  body.userData.pick=id;
  body.userData.front=part.front.key;
  body.userData.footprint=[bodyWidth,bodyDepth];
  shade(body,0,0,bodyWidth*1.42,bodyDepth*1.26);
  body.add(model);
  return body;
}

export function equipment(mark,scene,frame) {
  const order=landmarkOrders[mark.art];
  if(!order) return null;
  const active=!!scene.trouble?.active;
  const {far}=frame.detail;
  return frame.make(order,mark.role+'/'+mark.art,(art,kit)=>{
    switch (mark.art) {
      case 'light': return fromPieces(art.createLamp(T,kit,{active,point:9,distance:6,far}),['createLamp']);
      case 'shelter': return art.tubing(kit,{active});
      case 'signal': return art.chimes(kit,{active});
      case 'stump': return art.FOR_01_1();
      default: return art.landmark(mark.art,{drips:false,stains:!far});
    }
  },{reuse:[active,far],free:(o,art)=>{
    if (order.startsWith('MRK-')) art.disposeGeometry(o);
    if (order==='LIT-01') art.removeLamp(o);
  }});
}

// 灯不归箱盖控制。地面与容器都用规则给出的世界坐标，只在容器上沿用同一个局部朝向。
export function portableLight(frame,space,light) {
  const order=lightOrders[light.item];
  if (!order || light.remaining<=0) return null;
  const part=light.on && space.parts.find(p=>p.id===light.on);
  if (light.on && !part) return null;
  return frame.make(order,'light/'+(light.on??'floor'),(art,kit)=>
    art.placeLight(kit,light,part?.angle??0));
}

// 不从可插灯建议自行制造灯桩。预览只有玩家明确打开预览时才由界面传入。
// 灯芯和把手保留各自的锚点。实际发光与可见范围交给视图，组件不申请任何点光源。
export function stakeMark(root,seat,frame,sections,preview=false) {
  const mount=stakeMount(seat);
  if(!mount) return null;
  const {foot,yaw,lift,deck,remaining}=mount;
  const lit=!preview && remaining>0;
  const holder=group(root,foot.x,foot.y*rise,foot.z,yaw);
  holder.name=preview?'试放灯桩':lit?'插地灯':'熄灭的灯桩';
  Object.assign(holder.userData,{stake:mount,preview,wick:mount.core,active:lit});
  const rack=group(holder);
  const iron='#474055',copper=preview?'#679db1':'#c28d51',oak='#684433';
  const {base,scale}=mount;
  // 三枚脚钉在直径 .46 的圈内，各有掌面和斜撑。固定牌朝插灯人的操作面。
  for(let j=0;j<3;j++) {
    const a=(j+.5)*Math.PI*2/3,x=Math.sin(a)*.18,z=Math.cos(a)*.18;
    cylinder(rack,iron,x,.019,z,.046,.05,.038,'metal',6);
    rod(rack,copper,[x,.025,z],[0,.406,0],.047,'metal');
  }
  cylinder(rack,oak,0,base/2,0,.047,.061,base,'wood',7);
  for(const y of [.086,.366,.632,base-.037])
    cylinder(rack,copper,0,y,0,.067,.068,.048,'metal',8);
  cylinder(rack,iron,0,base-.018,0,.143,.083,.036,'metal',10);
  // 外笼单独锻造，不能把原灯压成扁盘。前方空一面，提环从上圈穿出。
  ring(rack,copper,0,base-.006,0,.139,.008);
  ring(rack,copper,0,base+.129,0,.083,.008);
  for(const s of [-1,1]) for(const k of [-1,1]) {
    const shoulder=[s*.106,lift+.014,k*.059];
    rod(rack,iron,[s*.09,base,k*.074],shoulder,.014,'metal');
    rod(rack,copper,shoulder,[s*.059,base+.129,k*.059],.013,'metal');
  }
  if(!preview) {
    box(rack,'#74463e',0,.692,.084,.184,.207,.041,'wood');
    box(rack,copper,0,.696,.11,.092,.092,.017,'metal').rotation.z=Math.PI/4;
    torus(rack,copper,0,.558,.071,.036,.01);
    box(rack,'#ad784c',0,.499,.071,.068,.067,.011,'metal');
    shade(holder,0,0,.78,.72);
  }
  const lamp=frame.make('CMP-05','stake/'+deck+'/'+keyOf(foot),art=>
    fromPieces(art.build('CMP_05_1',{lit,open:1,far:frame.detail.far}),['CMP_05_1']),
    {reuse:[preview,lit,frame.detail.far]});
  if(lamp) {
    lamp.position.set(0,base,0);
    lamp.scale.setScalar(scale);
    holder.add(lamp);
  } else {
    cylinder(rack,iron,0,base+.014,0,.046,.061,.028,'metal',10);
    cylinder(rack,lit?'#fbd286':'#514e61',0,base+.071,0,.042,.046,.086,lit?'lit':'glaze',8);
    cylinder(rack,iron,0,base+.13,0,.027,.061,.036,'metal',10);
    torus(rack,copper,0,base+.171,0,.032,.005);
  }
  batch(rack);
  if(lit) {
    holder.userData.flares=[glow(holder,0,lift,0,.63,'#ffac46',.72),glow(holder,0,lift,0,.18,'#fff1ba',.92)];
  }
  frame.record(holder,'stake',preview?'stake/preview':'stake/placed',foot,'metal');
  sections.push(holder);
  return holder;
}

// 旧材料画布只在浏览器载入。城市套件尚未流入时，以同一个局部占地铺设家具和器物。
import {bindInteriorFinish} from './building.js';
function localCluster(k,c,w,d,p) {
  const brass=p.metal,oak=p.trim,cloth=p.runner;
  const sides=[-1,1];
  const slab=(mat,y,h,x=1,z=1)=>k.box(mat,0,y,0,w*x,h,d*z);
  const leg=(x,z,y,h)=>k.box(oak,w*x,y,d*z,.067,h,.067);
  const parcel=(x,y,z,s)=>{
    k.box('parchment',x,y+s*.31,z,s,.61*s,.85*s);
    k.box(brass,x,y+s*.31,z,.033,.64*s,.89*s);
  };
  const seat=(x,z,tone)=>{
    k.cylinder(oak,x,.21,z,.04,.083,.42,8);
    k.cylinder('velvet',x,.443,z,.194,.172,.085,10,tone);
  };
  let top=.84;
  switch(c.kind) {
    case 'sleep': {
      const bunk=c.asset.endsWith('.bunk');
      for(const x of sides) for(const z of sides)leg(x*.44,z*.42,bunk?.96:.49,bunk?1.92:.98);
      for(const y of bunk?[.36,1.39]:[.37]){
        slab(oak,y,.15);slab('paper',y+.123,.16,.94,.98);
        k.box('velvet',0,y+.24,d*.12,w*.96,.116,d*.71,0,0,0,cloth);
        for(const s of sides)k.box(brass,0,y+.304,d*(.12+s*.29),w*.96,.013,.04);
        k.box('parchment',0,y+.29,-d*.32,w*.72,.17,d*.21);
      }
      return true;
    }
    case 'bath': {
      slab('basalt',.21,.42);slab('water',.42,.016,.93,.93);
      for(const s of sides) {
        k.box('cedarWood',s*(w/2-.08),.38,0,.16,.24,d);
        k.box('cedarWood',0,.38,s*(d/2-.08),w,.24,.16);
      }
      k.rod('bamboo',[0,.42,-d*.41],[0,.9,-d*.41],.062);
      k.rod('bamboo',[0,.9,-d*.41],[0,.85,-d*.23],.061);
      k.rod('water',[0,.85,-d*.23],[0,.42,-d*.23],.033);
      for(const r of [.08,.17])k.ring('crystal',0,.435,-d*.23,r,.009,Math.PI/2);
      return true;
    }
    case 'storage': case 'board': {
      k.box(oak,0,1,-d*.41,w,2,.11);
      for(const s of sides)k.box(oak,s*w*.47,1,0,.085,2,d);
      const count=Math.max(2,Math.floor(w/.44));
      for(let i=0;i<4;i++) {
        const y=.16+i*.56;
        slab('cedarWood',y,.079);
        if(i===3)break;
        for(let j=0;j<count;j++){
          const x=((j+.5)/count-.5)*w*.87;
          if((j+i)%3===0)parcel(x,y+.05,0,Math.min(.34,w/count*.82));
          else {
            k.box(i%2?'lacquer':'velvet',x,y+.206,-d*.06,w/count*.72,.31,d*.54,0,0,0,cloth);
            k.box('parchment',x,y+.24,d*.216,w/count*.42,.087,.02);
          }
        }
      }
      return true;
    }
    case 'hearth': {
      slab('granite',.25,.5);
      k.box('brick',0,.88,-d*.32,w,.96,d*.3);
      for(const sign of sides)k.box('basalt',sign*w*.405,.79,0,w*.18,.62,d);
      k.box('light',0,.59,d*.18,w*.57,.19,d*.52);
      for(let i=0;i<5;i++)k.cylinder('cinder',w*(i-2)*.102,.72,d*.18,.012,.12,.23+(i%3)*.1,6);
      k.cylinder('copper',0,1.46,0,.22,.61,.71,8);
      k.cylinder('iron',0,1.96,0,.183,.235,.34,8);
      return true;
    }
    case 'ritual': {
      if(c.asset.endsWith('.pewRow')) {
        slab(oak,.46,.14);
        k.box(oak,0,.75,-d*.39,w,.55,.12);
        for(const s of sides)k.box(oak,s*w*.39,.232,0,.13,.46,d*.89);
        return true;
      }
      slab('marble',.53,1.06,.88,.87);slab(brass,1.08,.07);
      k.box('velvet',0,.78,d*.45,w*.42,.68,.056,0,0,0,cloth);
      top=1.12;
      break;
    }
    case 'dining': {
      const low=c.asset.endsWith('.lowTable');
      top=low?.46:.81;
      if(c.asset.endsWith('.round4')){
        const r=Math.min(w,d)*.312;
        k.cylinder(oak,0,top/2,0,.083,.186,top,8);
        k.cylinder('cedarWood',0,top-.053,0,r,r,.106,16);
      }else{
        for(const x of sides)for(const z of sides)leg(x*.27,z*.26,top*.5,top);
        slab('cedarWood',top-.061,.122,.68,.64);
      }
      if(Math.min(w,d)>1.5)for(const s of sides){
        seat(w*.4*s,0,cloth);seat(0,d*.4*s,cloth);
      }
      break;
    }
    default: {
      top=c.kind==='bar'?1.1:.96;
      slab(oak,top*.48,top*.96,.91,.82);
      for(const y of [.12,top-.17])slab(brass,y,.033,.92,.87);
      slab('cedarWood',top-.043,.086);
      for(const x of sides)k.box(brass,x*w*.39,top/2,d*.413,.052,top,.026);
    }
  }
  if(c.decor.length){
    k.box('parchment',0,top+.02,0,Math.min(w*.29,.4),.04,Math.min(.34,d*.36),0,.12);
    for(const s of sides) {
      const x=s*Math.min(.34,w*.24);
      k.cylinder(brass,x,top+.065,0,.062,.087,.13,8);
      if(c.kind==='ritual'){
        k.cylinder('paper',x,top+.193,0,.031,.038,.175,8);
        k.ball('light',x,top+.32,0,.04,.084,.04);
      }
    }
  }
  return true;
}
// 城镇没有专属陈设回调时，也按同一操作面和包围盒装配。+Z 为工作面，
// 机械、台座和支撑留在同一个楼层组，切掉楼板时不会残留单独的悬挂零件。
function localEquipment(k,c,w,d,p){
  const signs=[-1,1],{feature}=c;
  const lamp=p.craft.pitch?'soot':'paper';
  const base=(mat,y,h)=>k.box(mat,0,y,0,w,h,d);
  const brace=(x,h)=>{
    k.box(p.trim,x,h/2,0,.142,h,d*.19);
    for(const s of signs)k.rod(p.trim,[x,.05,s*d*.43],[x,h*.63,0],.066);
  };
  switch(feature){
    case 'lens':{
      const r=Math.min(w,d)*.37;
      k.cylinder('castIron',0,.32,0,r*.83,r,.64,16);
      k.cylinder('brass',0,.78,0,r*1.11,r*.85,.28,20);
      k.ball(lamp,0,1.46,0,r*.62,.5,r*.62);
      for(let j=-4;j<=4;j++){
        const radius=r*(1-.014*j*j);
        k.ring(j%4?'crystal':'brass',0,1.46+j*.13,0,radius,.062,Math.PI/2);
      }
      for(const s of signs)k.rod('brass',[s*r,.91,0],[s*r,2.02,0],.042);
      k.cylinder('verdigrisCopper',0,2.1,0,r*.28,r,.19,16);
      break;
    }
    case 'keel':{
      // 龙骨两端翘起，肋拱中宽端窄，每根都由枕木向上过渡到舷缘。
      k.box('darkWood',0,.27,0,w*.95,.27,.22);
      const edge=(i,s)=>[i*w*.093,.37+1.17+i*i*.018,s*d*(.464-.014*i*i)];
      for(let i=-5;i<=5;i++){
        const x=i*w*.093;
        k.box('darkWood',x,.083,0,.18,.166,d*.86);
        for(const s of signs){
          const out=edge(i,s),bend=[x,.64,out[2]*.72];
          k.rod('cedarWood',[x,.32,0],bend,.082);
          k.rod('cedarWood',bend,out,.082);
          k.rod('wood',[x,.11,s*d*.39],bend,.052);
          if(i<5)k.rod('wood',out,edge(i+1,s),.064);
        }
      }
      break;
    }
    case 'stage':{
      base('parquet',.105,.21);
      k.box('brass',0,2.19,-d*.38,w,.15,.13);
      for(const s of signs)for(let j=0;j<5;j++){
        const x=s*w*(.465-j*.048);
        k.box('velvet',x,1.19,-d*(.33+j%2*.06),w*.065,1.97,.128,0,0,s*.025,0x9d243c);
        k.box('gold',x,1.04,-d*.269,w*.07,.083,.085);
      }
      k.cylinder('brass',0,.69,0,.04,.133,.96,12);
      k.box('darkWood',0,1.24,0,.86,.53,.075,-.33);
      for(const s of signs)k.box('parchment',s*.19,1.24,.05,.356,.441,.024,-.33);
      break;
    }
    case 'cable':case 'winch':{
      const wood=feature==='winch',r=Math.min(w*.21,d*.37);
      const barrel=wood?'cedarWood':'castIron',y=r+.36;
      base('granite',.09,.18);
      k.rod(barrel,[-w*.38,y,0],[w*.38,y,0],r*.7);
      for(let j=-5;j<=5;j++)k.ring(wood?'ropeHemp':'iron',j*w*.052,y,0,r*.73,.058,0,Math.PI/2);
      for(const s of signs){
        const x=s*w*.3;
        brace(s*w*.392,y*1.5);
        k.ring('bronze',x,y,0,r,.085,0,Math.PI/2);
        for(let j=0;j<16;j++){
          const a=j*Math.PI/8,dy=Math.cos(a)*r,dz=Math.sin(a)*r;
          k.box('brass',x,y+dy,dz,.159,.247,.107,a);
          if(j%2===0)k.rod('iron',[x,y,0],[x,y+dy,dz],.043);
        }
        k.rod(wood?'ropeHemp':'iron',[s*w*.18,y,-r*.75],[s*w*.18,y*1.79,-r*.75],.047);
      }
      break;
    }
    case 'tram':{
      base('basalt',.028,.056);
      for(let j=-6;j<=6;j++)k.box('darkWood',w*j*.077,.081,0,.16,.094,d*.96);
      for(const s of signs){
        k.box('iron',0,.144,s*d*.303,w,.097,.104);
        for(const t of signs)k.ring('castIron',t*w*.208,.416,s*d*.303,.181,.061);
      }
      k.box('lacquerRed',0,.891,0,w*.706,.801,d*.77);
      k.box('cedarWood',0,1.243,0,w*.72,.116,d*.786);
      k.box(lamp,0,1.632,0,w*.68,.67,d*.714);
      for(const s of signs)for(let i=-3;i<=3;i++)k.box('cedarWood',w*i*.115,1.645,s*d*.368,.091,.764,.095);
      k.box('yoimiBlackTile',0,2.044,0,w*.74,.175,d*.842);
      break;
    }
    case 'stable':{
      for(let j=-1;j<=1;j++){
        const x=w*j*.455;
        for(const s of signs)k.box(p.trim,x,.881,s*d*.42,.145,1.762,.147);
        for(const y of [.49,1.23])k.box('wood',x,y,0,.117,.179,d*.88);
      }
      for(const s of signs){
        const x=s*w*.23;
        for(const y of [.5,1.12])k.box('cedarWood',x,y,d*.42,w*.447,.15,.097);
        k.box('thatch',x,.34,-d*.12,w*.36,.68,d*.48);
        for(const t of signs)k.box('ropeHemp',x+t*w*.098,.35,-d*.12,.065,.699,d*.499);
      }
      break;
    }
    case 'bell':{
      const r=Math.min(w,d)*.377;
      for(const s of signs)brace(s*w*.42,2.18);
      k.box(p.trim,0,2.147,0,w,.18,.201);
      k.rod('iron',[0,.55,0],[0,2.21,0],.039);
      k.cylinder('bronze',0,1.363,0,r*.54,r,1.026,12);
      k.ring('brass',0,.85,0,r,.058,Math.PI/2);
      k.ball('iron',0,.647,0,.115,.135,.115);
      break;
    }
    default:return false;
  }
  return true;
}
// 只铺在本层实板上。选一个服务台或活动中心，优先把旁边的座席、边柜也纳入
// 同一片铺面。楼梯、墙洞、房契和入口形成硬边，不把长毯画到落空处。
const roomWeaves={
  alden:[0x873b37,0x334f5c,0xe3b974], ashport:[0x305468,0x884134,0xcda164],
  velk:[0x663445,0x46516a,0xd2c9a1], kalmor:[0x744330,0x3b444f,0xd18e57],
  sylvane:[0x31544a,0x734237,0xb89957], blackwell:[0x692845,0x323951,0xd4aa6b],
  mornhall:[0x33466b,0x46344d,0x98adac], yoimi:[0x345145,0x763235,0xcab77c]
};
function carpet(k,w,d,p,pattern,code){
  const [field,second,edge]=roomWeaves[p.craft.city];
  if(pattern==='medallion'||pattern==='rope'){
    const color=pattern==='rope'?0xd3b990:field;
    k.withTransform({scale:[w,.01,d]},()=>{
      k.cylinder(pattern==='rope'?'ropeHemp':'velvet',0,.49,0,.49,.49,.9,pattern==='rope'?16:8,color);
      let layer=1;
      for(const r of (pattern==='rope'?[.45,.38,.31,.24,.17,.10]:[.44,.4,.2])){
        k.cylinder(pattern==='rope'?'rattan':'linen',0,layer,0,r,r,.16,pattern==='rope'?16:8,edge);
        k.cylinder(pattern==='rope'?'ropeHemp':'velvet',0,layer+.12,0,r-.014,r-.014,.16,pattern==='rope'?16:8,color);
        layer+=.24;
      }
    });
    return;
  }
  if(pattern==='rush'||pattern==='iron'){
    const mats=pattern==='rush',n=Math.ceil(w/(mats?.89:1.36));
    for(let i=0;i<n;i++){
      const x=w*((i+.5)/n-.5);
      k.box(mats?'rattan':'rivetSteel',x,.004,0,w/n-.021,.008,d,0,0,0,mats?0xd6bb8d:0x93837b);
      for(const sign of [-1,1])k.box(mats?'felt':'copperPipe',x,.01,sign*(d/2-.096),w/n-.02,.004,.081,0,0,0,mats?field:0xd19663);
    }
    return;
  }
  const rug=pattern==='runner'||pattern==='felt',wet=pattern==='slats';
  const surface=wet?'boardwalk':rug?(pattern==='felt'?'felt':'velvet'):'slate';
  const color=wet?0xbca084:rug?(code%2?field:second):0x9f8d89;
  k.box(surface,0,.003,0,w,.006,d,0,0,0,color);
  if(wet){
    const n=Math.ceil(d/.192);
    for(let i=0;i<n;i++)k.box('wood',0,.009,d*((i+.5)/n-.5),w-.044,.008,d/n-.019,0,0,0,0xbda287);
    for(const s of [-1,1])k.box(p.trim,s*w*.419,.014,0,.044,.004,d);
    return;
  }
  const trim=rug?'linen':p.metal;
  for(const s of [-1,1]){
    k.box(trim,s*(w/2-.088),.007,0,.044,.002,d-.126,0,0,0,edge);
    k.box(trim,0,.007,s*(d/2-.088),w-.22,.002,.044,0,0,0,edge);
    if(!rug)continue;
    k.box('velvet',s*(w/2-.172),.007,0,.076,.002,d-.268,0,0,0,p.runner);
    k.box('velvet',0,.007,s*(d/2-.172),w-.422,.002,.076,0,0,0,p.runner);
    for(const t of [-1,1]){
      k.box('linen',s*(w/2-.219),.009,t*(d/2-.219),.161,.002,.161,0,Math.PI/4,0,edge);
      k.box('velvet',s*(w/2-.219),.011,t*(d/2-.219),.082,.002,.082,0,Math.PI/4,0,color);
    }
    if(k.lod&&pattern==='runner'){
      const n=Math.floor(d/.69);
      for(let i=1;i<n;i++)k.box('linen',s*(w/2-.168),.009,d*(i/n-.5),.061,.002,.061,0,Math.PI/4,0,edge);
    }
  }
}
function wovenZones(k,ctx,p,s){
  const {room}=ctx,c=p.craft,plan=room.planV4;
  const finish=c.lodge?.[3]??(c.works?'iron':c.wet?'slats':
    c.sacred?'runner':c.theme==='hospital'?'slate':c.theme==='home'&&c.city==='velk'?'felt':
    ({alden:['felt','medallion','bare'],ashport:['bare','rope','slats'],velk:['felt','bare','slate'],
      sylvane:['rush','rope','bare'],blackwell:['runner','medallion','bare'],kalmor:['iron','bare','slate'],
      mornhall:['slate','bare','felt'],yoimi:['rush','bare','slats']})[c.city][c.code%3]);
  if(finish==='bare'||s.y<0&&!c.wet||s.y>=2.35&&(c.code+s.floor)%2)return;
  const things=plan.clusters.filter(a=>a.at.y===s.y);
  const extent=a=>({x0:a.solid[0].x,x1:a.solid[2].x,z0:a.solid[0].z,z1:a.solid[2].z});
  const slab=plan.slabs.find(b=>b.id===s.slabId);
  const holes=s.cuts??slab?.holes.map(r=>extent({solid:r}))??[];
  const obstacles=[...holes,...room.stairs.filter(a=>a.to===s.floor||a.from===s.floor).flatMap(a=>a.runs)];
  const rect=(x,z,w,d)=>({x0:x-w/2,x1:x+w/2,z0:z-d/2,z1:z+d/2});
  for(const slot of room.slots)if(slot.at.y===s.y)obstacles.push(rect(slot.at.x,slot.at.z,1,1));
  for(const a of plan.openings)if(a.at.y===s.y)obstacles.push(rect(a.at.x,a.at.z,1.7,1.7));
  if(!s.floor)obstacles.push(rect(room.door.x,room.door.z,1.6,1.34));
  const occupied=new Set();
  function place(a,r,pattern,seed){
    const {x,z}=a;
    for(const gap of obstacles){
      // 保留一段可辨的裸地缝。相邻毯边在斜视下也不合成一条杂色边框。
      const margin=gap.woven?.48:.08;
      if(r.x0>=gap.x1+margin||r.x1<=gap.x0-margin||r.z0>=gap.z1+margin||r.z1<=gap.z0-margin)continue;
      // 在仍包含主件中心的连续矩形里选面积最大的一块。
      const cuts=[];
      if(x<gap.x0-margin)cuts.push({...r,x1:gap.x0-margin});
      if(z<gap.z0-margin)cuts.push({...r,z1:gap.z0-margin});
      if(x>gap.x1+margin)cuts.push({...r,x0:gap.x1+margin});
      if(z>gap.z1+margin)cuts.push({...r,z0:gap.z1+margin});
      const area=t=>(t.x1-t.x0)*(t.z1-t.z0);
      r=cuts.sort((u,v)=>area(v)-area(u))[0];
      if(!r)return false;
    }
    const w=r.x1-r.x0,d=r.z1-r.z0;
    if(Math.min(w,d)<1.02||w*d<2.65)return false;
    obstacles.push({...r,woven:true});
    k.withTransform({x:(r.x0+r.x1)/2,z:(r.z0+r.z1)/2,y:s.y},()=>carpet(k,w,d,p,pattern,seed));
    for(const t of things)if(t.at.x>r.x0&&t.at.x<r.x1&&t.at.z>r.z0&&t.at.z<r.z1)occupied.add(t);
    return true;
  }
  if(plan.family==='N06'&&!s.y){
    // 将观演席落在卡座脚下。按实际座位、梯井、门与隔间剪边。
    for(const t of things.filter(a=>a.asset.endsWith('.booth'))){
      const {x,z}=t.at;
      const bay=room.subRooms.find(a=>a.floor===s.floor&&x>=a.x0&&x<=a.x1&&z>=a.z0&&z<=a.z1);
      if(!bay)continue;
      place(t.at,{x0:Math.max(bay.x0+.1,x-1.79),x1:Math.min(bay.x1-.1,x+1.79),
        z0:Math.max(bay.z0+.1,z-1.36),z1:Math.min(bay.z1-.1,z+1.36)},'felt',c.code+occupied.size);
    }
  }
  const aisle=!s.floor&&(c.sacred||c.theme==='school'||c.theme==='station');
  if(aisle){
    const {wall}=plan.door;
    const dx=wall==='W'?1:wall==='E'?-1:0,dz=wall==='N'?1:wall==='S'?-1:0;
    const length=Math.min(9.2,plan.size[dx?0:1]*.48);
    const x=room.door.x+dx*(.94+length/2),z=room.door.z+dz*(.94+length/2);
    const a=room.subRooms.find(b=>b.y===s.y&&x>b.x0&&x<b.x1&&z>b.z0&&z<b.z1);
    if(a){
      const r=rect(x,z,dx?length:1.76,dz?length:1.76);
      place({x,z},{x0:Math.max(a.x0+.14,r.x0),x1:Math.min(a.x1-.14,r.x1),
        z0:Math.max(a.z0+.14,r.z0),z1:Math.min(a.z1-.14,r.z1)},c.city==='kalmor'?'iron':c.works?'work':'runner',1);
    }
  }
  const order={reception:7,bar:6,dining:5,work:4,bath:4,sleep:3,ritual:2,hearth:1};
  const score=t=>(order[t.kind]??0)+(t.workface?2:0);
  for(const a of room.subRooms.filter(a=>a.floor===s.floor)){
    const group=things.filter(t=>!t.feature&&t.at.x>=a.x0&&t.at.x<=a.x1&&t.at.z>=a.z0&&t.at.z<=a.z1);
    const limit=c.wet?2:1;
    let n=0;
    for(const t of group.sort((a,b)=>score(b)-score(a))){
      if(n>=limit)break;
      if(occupied.has(t)||!order[t.kind]||t.asset.endsWith('.lowTable')||t.asset.endsWith('.pewRow'))continue;
      if(c.city==='yoimi'&&!ctx.generated&&(t.kind==='sleep'||t.kind==='dining'))continue;
      const {x,z}=t.at;
      const pattern=t.kind==='bath'?'slats':t.kind==='hearth'?'slate':finish;
      const r=extent(t);
      // 配套件必须与主件在同一隔间内，隔走道的两组席面保持独立。
      const mate=!aisle&&!c.lodge&&group.filter(v=>v!==t&&!occupied.has(v)&&v.kind!==t.kind&&
        ['dining','bar','storage','reception','work','sleep'].includes(v.kind))
        .map(v=>({v,dist:Math.hypot(v.at.x-x,v.at.z-z)}))
        .filter(({v,dist})=>dist<4.35&&Math.min(Math.abs(v.at.x-x),Math.abs(v.at.z-z))<=1.1)
        .sort((a,b)=>a.dist-b.dist)[0]?.v;
      const q=mate?extent(mate):r;
      const pad=t.workface ? .66 : .39;
      const covered={x0:Math.max(a.x0+.15,Math.min(r.x0,q.x0)-pad),x1:Math.min(a.x1-.15,Math.max(r.x1,q.x1)+pad),
        z0:Math.max(a.z0+.15,Math.min(r.z0,q.z0)-pad),z1:Math.min(a.z1-.15,Math.max(r.z1,q.z1)+pad)};
      if(place(t.at,covered,pattern,c.code+n+Math.abs(s.floor)))n++;
    }
  }
}

// 窄位替换件的高度按摆完杯碟、行李和花瓶后的顶面计算，和绘制共用选型。
function compactType(c,w,d,p){
  const {dockside,band,theme}=p.craft;
  if(dockside&&c.asset.endsWith('.barrelRack'))return 'barrels';
  if(c.asset.includes('.barCounter.straight.')&&(band||d<1.25)||band&&c.asset.includes('.barCounter.curved.'))return 'counter';
  if(band&&c.at.y>0&&c.at.y<2.35&&c.asset.endsWith('.lectern'))return 'band';
  if((w>=1.44&&d>=1.25)||c.feature)return;
  if(c.kind==='dining'&&!c.asset.endsWith('.stoolRow'))return 'seat';
  if(c.kind==='storage'&&w<=1.6)return c.asset.endsWith('.crateStack')||theme==='inn'?'bags':'drawers';
}
const compactHeight={barrels:.963,counter:1.078,band:1.7,seat:.885,bags:.879,drawers:1.398};
function backType(c,w,d,p){
  if(c.feature||d<1.53||w<1.67)return;
  if(c.asset.endsWith('.stoolRow'))return 'bar';
  if(c.kind==='storage'&&d>=1.81)return 'luggage';
  if(c.kind==='work'&&!/anvil|glassBench|dissect|lathe/.test(c.asset))return 'job';
  if(c.kind==='bath'&&!/steamTiers|cascade/.test(c.asset))return 'bath';
  if(p.craft.city==='yoimi')return;
  if(c.kind==='sleep'&&!/alcove|bunk|hammock|wardBed/.test(c.asset))return 'berth';
  if(c.kind==='dining'&&!/lowTable|booth/.test(c.asset)&&stableCode(c.id)%3!==0)return 'meal';
}
const backHeight={bar:1.104,luggage:1.06,job:1.43,bath:1.22,berth:1.34,meal:1.211};
function fittingHeight(c,w,d,p,height){
  const type=compactType(c,w,d,p);
  if(type)return compactHeight[type];
  return Math.max(height,backHeight[backType(c,w,d,p)]??0);
}

// 狭位做单人位、短边柜或一只寄存箱。地契槽和服务面仍由原坐标控制。
// 只在群落自身碰撞范围内安装，局部 +Z 始终敞开。
function smallFitting(k,c,w,d,p){
  const oak=p.trim,metal=p.metal;
  if(p.craft.netHouse&&!c.at.y&&c.asset.endsWith('.barrelRack')&&w<1.2){
    const r=Math.min(w,d)*.31;
    k.cylinder('wood',0,.217,0,r,r*.96,.434,10);
    for(let j=0;j<5;j++)k.ring('ropeHemp',0,.471+j*.067,0,r,.043,Math.PI/2);
    for(const i of [-1,1]){
      k.rod('cedarWood',[0,.412,0],[i*r,1.143,i*.11],.032);
      k.ball('bronze',i*r,1.143,i*.11,.052,.088,.052);
    }
    return true;
  }
  if(p.craft.netHouse&&!c.at.y&&c.asset.endsWith('.stoolRow')&&w>1.22){
    // 缠线架与梭针压在原低凳的碰撞范围内。
    const r=Math.min(d*.23,w*.12);
    for(const s of [-1,1])k.box(oak,s*w*.39,.29,0,.093,.58,d*.76);
    k.box('wood',0,.609,0,w,.082,d*.946);
    for(const x of [-.29,-.037]){
      k.cylinder('ropeHemp',w*x,.85,0,r,r,.398,12);
      for(const y of [.685,1.055])k.cylinder('darkWood',w*x,y,0,r*1.14,r*1.14,.052,12);
      k.cylinder('brass',w*x,1.112,0,.044,.044,.087,8);
    }
    for(let i=-2;i<=2;i++){
      k.box('linen',w*.258,.678,i*.15,w*.34,.04,.074,0,.16);
      k.rod('ropeHemp',[w*.1,.699,i*.15],[w*.16,.19,i*.15],.021);
    }
    return true;
  }
  const type=compactType(c,w,d,p);
  if(!type)return false;
  const [cloth,shade]=roomWeaves[p.craft.city];
  if(type==='barrels'){
    // 码头客舍用单层桶架，柜后接待员能越过桶身看见来客。
    const n=Math.max(1,Math.round(w/.76)),r=Math.min(.34,w/n*.43,d*.4);
    for(const s of [-1,1])k.box(oak,0,.09,s*r*.58,w,.18,.11);
    for(let i=0;i<n;i++){
      const x=w*((i+.5)/n-.5);
      k.cylinder('cedarWood',x,.54,0,r*.9,r,.72,12);
      for(const y of [.287,.756])k.cylinder(metal,x,y,0,r*1.02,r*1.02,.052,12);
      k.cylinder('wood',x,.91,0,r*.82,r*.86,.032,12);
      k.ball('brass',x+r*.39,.937,.02,.044,.026,.044);
    }
    return true;
  }
  if(type==='counter'){
    // 双面递盘台不立酒架。深度不足或紧邻乐台时用矮柜和嵌铜台沿留出视线。
    const depth=Math.min(d,.86),height=.86;
    k.box(oak,0,.42,0,w*.96,.8,depth*.83);
    k.box('wood',0,height,0,w,.084,depth);
    const bays=Math.max(1,Math.round(w/.62));
    for(const side of [-1,1]){
      k.box(metal,0,height-.07,side*depth*.432,w*.98,.04,.038);
      for(let i=0;i<bays;i++){
        const x=w*.918*((i+.5)/bays-.5);
        k.box('wainscot',x,.417,side*depth*.417,w*.87/bays,.572,.03);
        k.box('brass',x,.617,side*depth*.453,.114,.048,.039);
      }
    }
    k.box('linen',-w*.22,.908,0,w*.36,.012,depth*.7,0,0,0,shade);
    for(const x of [-.31,-.126])k.cylinder('ceramicTile',x*w,.996,0,.064,.043,.164,10);
    k.box('parchment',w*.247,.919,0,w*.227,.032,depth*.45,0,.09);
    return true;
  }
  if(type==='band'){
    // 半层乐手席保留谱台，旁置鼓和弦乐器，不占前厅餐位。
    k.withTransform({scale:[Math.min(1,w/2.58),1,Math.min(1,d/1.24)]},()=>{
      k.cylinder(oak,0,.47,0,.051,.146,.92,8);
      k.box(oak,0,1.036,.018,.85,.52,.071,-.36);
      for(const s of [-1,1]){
        k.box('parchment',s*.184,1.056,.073,.351,.362,.024,-.36,0,0,0xdfc793);
        for(let i=0;i<4;i++)k.box('darkWood',s*.192,1.153-i*.05,.052+i*.018,.234,.01,.011,-.36);
      }
      k.cylinder('leather',-.82,.34,0,.35,.274,.68,10);
      for(const y of [.06,.64])k.cylinder(metal,-.82,y,0,.354,.354,.056,10);
      k.cylinder('linen',-.82,.695,0,.33,.33,.029,10);
      k.rod(oak,[.78,.39,0],[1.032,1.54,-.116],.069);
      k.ball('cedarWood',.78,.43,.039,.29,.381,.177);
      k.ball('darkWood',.78,.51,.21,.069,.08,.023);
      k.box(metal,1.048,1.566,-.129,.16,.24,.111,0,0,-.229);
      for(const s of [-1,1])k.rod(oak,[.78,.349,0],[.78+s*.25,.012,.082],.033);
    });
    return true;
  }
  if(type==='seat'){
    const radius=Math.min(w*.28,d*.32,.396);
    k.cylinder(oak,0,.34,-.092*d,.072,.167,.68,8);
    k.cylinder('wood',0,.691,-.092*d,radius,radius,.082,12);
    k.cylinder(metal,0,.736,-.092*d,radius*.59,radius*.54,.026,10);
    k.cylinder('ceramicTile',0,.811,-.092*d,.068,.043,.148,8);
    if(w>1.54)for(const s of [-1,1]){
      k.cylinder(oak,s*w*.36,.235,.15*d,.093,.108,.47,8);
      k.cylinder('velvet',s*w*.36,.471,.15*d,.198,.198,.079,8,cloth);
    }
    return true;
  }
  const bags=type==='bags';
  const height=bags?.55:1.02;
  k.box(oak,0,height*.47,0,w*.9,height*.94,d*.83);
  k.box('cedarWood',0,height,0,w,.12,d*.92);
  for(const s of [-1,1]){
    k.box(metal,s*.287*w,(height+.057)/2,0,.041,height+.063,d*.934);
    if(bags)k.box(metal,s*.287*w,height*.54,d*.485,.091,.105,.041);
  }
  if(!bags)for(let j=0;j<3;j++){
    const y=.19+j*.296;
    k.box('wood',0,y,d*.414,w*.85,.265,.052);
    k.box(metal,0,y,d*.458,.143,.056,.048);
  }
  if(bags){
    k.box('leather',-.08*w,height+.193,-.05*d,w*.66,.27,d*.63,0,.055,0,shade);
    k.box(metal,-.08*w,height+.193,-.05*d,.05,.272,d*.639,0,.055);
  }else{
    k.ball('glazedTile',0,height+.17,0,.13,.147,.13);
    k.cylinder('glazedTile',0,height+.314,0,.08,.053,.127,8);
  }
  return true;
}

// 纵深足够时，沿凳列加一条窄吧台，寄存架配装卸箱。给矮凳和柜身保留各自的厚度。
function servingBay(k,c,w,d,p){
  const stool=c.asset.endsWith('.stoolRow');
  const wood=p.trim,metal=p.metal;
  const size=d-(stool?.78:1.04),depth=Math.min(.91,size*.86);
  const h=stool?.96:.56;
  k.withTransform({z:(size-d)/2},()=>{
    k.box(wood,0,h/2,0,w*.91,h,depth*.83);
    k.box('wood',0,h,0,w,.087,depth);
    for(const s of [-1,1]){
      k.box(metal,s*w*.406,h/2,0,.043,h+.011,depth*.873);
      k.box(wood,0,h*.27,s*depth*.41,w*.93,.079,.058);
    }
    const count=Math.max(2,Math.round(w/.77));
    for(let i=0;i<count;i++){
      const x=((i+.5)/count-.5)*w;
      if(stool){
        k.cylinder('ceramicTile',x,h+.091,0,.132,.092,.091,9);
        k.cylinder(metal,x,h+.137,0,.101,.093,.013,9);
      }else{
        const span=w/count*.8,height=.27+i%3*.09;
        k.box(i%2?'cedarWood':'leather',x,h+.044+height/2,0,span,height,depth*.76);
        k.box('ropeHemp',x,h+.049+height/2,0,.041,height+.006,depth*.78);
        k.box(metal,x,h+.072+height/2,depth*.4,.128,.084,.049);
      }
    }
  });
  return size;
}

// 从整件占地的背边划出一条窄带，装矮护板、书架或挂巾杆，主件和桌饰一起向前让位。
function fittingBack(k,c,w,d,p){
  const type=backType(c,w,d,p);
  if(!type)return 0;
  const {city}=p.craft;
  if(type==='bar'||type==='luggage')return servingBay(k,c,w,d,p);
  const berth=type==='berth',job=type==='job',bath=type==='bath';
  const salt=stableCode(c.id);
  const [field,second,edge]=roomWeaves[city],cloth=salt%2?field:second;
  const wood=city==='sylvane'?'bamboo':p.trim;
  const size=Math.min(.401,d*.166),span=w*(salt%2?.91:.78);
  k.withTransform({z:(size-d)/2},()=>{
    const high=type==='meal'?.98:backHeight[type];
    const thick=Math.min(.105,size*.32);
    for(const s of [-1,1]){
      const x=s*(span/2-thick*.5);
      k.box(wood,x,high/2,0,thick,high,size*.87);
      k.box(p.metal,x,high-.083,0,thick+.017,.074,size*.96);
    }
    k.box(wood,0,high-.106,0,span,.092,.094);
    if(bath){
      for(let i=0;i<3;i++){
        const x=span*(i-1)*.25;
        k.box('linen',x,.887,0,span*.18,.561,.139,0,0,0,i===1?0x86acb0:0xd9c5a6);
        k.box('velvet',x,.684,0,span*.187,.041,.143,0,0,0,cloth);
      }
    }else if(berth){
      k.box(wood,0,.49,0,span,.96,.082);
      for(let i=-2;i<=2;i++){
        k.box('felt',i*span*.166,.779,0,span*.153,.781,.115,0,0,0,i%2?cloth:second);
        k.box('linen',i*span*.166,1.069,0,span*.132,.039,.119,0,0,0,edge);
      }
    }else if(job){
      for(const y of [.58,1.04]){
        k.box(wood,0,y,0,span,.072,size*.96);
        for(let i=0;i<6;i++){
          const h=.19+(i+salt)%3*.047,x=(i-2.5)*span*.134;
          k.box(i%2?'bookSpines':'leather',x,y+.036+h/2,0,span*.114,h,size*.74,0,0,0,i%2?edge:field);
          k.box('linen',x,y+.116,0,span*.094,.036,size*.762);
        }
      }
    }else{
      k.box(wood,0,.35,0,span,.68,size*.81);
      k.box('velvet',0,.451,0,span*.92,.414,size*.832,0,0,0,cloth);
      k.box(wood,0,.684,0,span,.062,size*.95);
      for(let i=-2;i<=2;i++)k.box(wood,i*span*.157,.797,0,.049,.211,.078);
      const x=span*(salt%2?.33:-.33);
      k.cylinder('ceramicTile',x,.964,0,.074,.085,.171,7);
      for(let j=-1;j<=1;j++)k.rod('leaf',[x,1.036,0],[x+j*.103,1.211-Math.abs(j)*.073,0],.028);
    }
  });
  return size;
}

// 门厅背墙的值班痕迹。都在墙内侧的窄带内，随实墙整件退让。
const innMarks={
  wheatlamp_inn:'keys',tidewatch_inn:'chart',frostlamp_inn:'valve',ledge_bunkhouse:'drying',
  ember_inn:'tools',steam_rest_inn:'valve',branchrest_inn:'herbs',hammock_loft:'drying',
  fogmoor_inn:'keys',gorge_coach_inn:'score',stonewindow_inn:'lamps',surface_wayfarer_inn:'tools',
  station_ticket_inn:'tickets',ryokan_moon:'herbs',ryokan_cedar:'drying',west_gate_stables:'tack',
  N01:'herbs',N02:'tack',N03:'drying',N04:'valve',N05:'herbs',N06:'score',N07:'tools',
  N08:'drying',N09:'tack',N10:'keys',N11:'lamps',N12:'tickets'
};
function activityRail(k,p,plan,width){
  const slug=plan.owner.split('.').at(-1);
  const mark=innMarks[plan.family??slug]??(
    /herb|moss|greenhouse|spice|apothecary|clinic|herbal/.test(slug)?'herbs':
    /boiler|furnace|pump|mine|lift|valve|pipe/.test(slug)?'valve':
    /ship|dock|harbor|chart|cable|navigation|pilot|wharf/.test(slug)?'chart':
    /sauna|wash|bath|spa|tailor|cloth|onsen/.test(slug)?'drying':
    /music|stage|theater|school|college|library|academy/.test(slug)?'score':
    /stable|coach|tack|net|hunter/.test(slug)?'tack':
    ({temple:'lamps',meal:'herbs',bath:'drying',workshop:'tools',station:'tickets',school:'score',
      home:['drying','lamps','herbs','tools'][p.craft.code%4],theater:'score',hospital:'herbs',
      library:'chart',office:'tickets',shop:'keys',casino:'tickets'})[p.craft.theme]??'tickets');
  const {post,rim,city,code}=p.craft;
  const [field,second,edge]=roomWeaves[city];
  const w=Math.min(width-.37,2.42);
  const count=Math.max(3,Math.floor(w/.39));
  k.box(post,0,.34,.084,w,.138,.11);
  for(const s of [-1,1])k.box(rim,s*w*.41,.34,.147,.047,.16,.047);
  if(mark==='valve'){
    for(const y of [.18,-.23])k.rod(rim,[-w*.45,y,.14],[w*.45,y,.14],.046);
    for(const s of [-1,1]){
      const x=s*w*.22;
      k.rod(rim,[x,-.31,.14],[x,.36,.14],.05);
      k.ring('castIron',x,.04,.202,.206,.036);
      for(let i=0;i<3;i++){
        const a=i*Math.PI/3+code%5,u=.2*Math.sin(a),v=.2*Math.cos(a);
        k.rod('brass',[x-u,.04-v,.21],[x+u,.04+v,.21],.015);
      }
    }
    return;
  }
  if(mark==='chart'||mark==='score'||mark==='tickets'){
    const n=mark==='chart'?1:mark==='score'?2:count;
    for(let i=0;i<n;i++){
      const span=w/n*.87,x=w*((i+.5)/n-.5),h=.69-i%3*.056;
      k.withTransform({x,y:.33-h/2,z:.17},()=>{
        k.box('parchment',0,0,0,span,h,.019,0,0,.035*(i%2?1:-1),0xf9d89f);
        k.ball('bronze',0,h*.39,.028,.032,.032,.02);
        if(mark==='chart'){
          k.ring(rim,span*.24,0,.03,.13,.017);
          k.rod('leather',[-span*.42,-.22,.03],[span*.31,.19,.03],.016);
          k.rod('leather',[-span*.27,.17,.03],[span*.25,-.22,.03],.012);
        }else for(let j=0;j<5;j++){
          k.box('leather',0,.12-j*.061,.021,span*(j===4?.48:.73),.013,.012);
          if(mark==='score')k.ball(post,span*(j%3-1)*.21,.12-j*.061,.037,.038,.023,.015);
        }
      });
    }
    return;
  }
  for(let i=0;i<count;i++){
    const x=w*((i+.5)/count-.5),size=w/count;
    const v=(code+i)%5;
    k.ball(rim,x,.34,.172,.042,.042,.039);
    if(i===code%count)continue; // 已借出的那一件
    k.withTransform({x,y:.3,z:.16},()=>{
      if(mark==='keys'){
        k.ring('brass',0,-.092,.03,.083,.018);
        k.rod('brass',[0,-.17,.03],[0,-.427,.03],.024);
        k.box('brass',.041,-.4,.03,.106,.082,.04);
        k.box('leather',-.064,-.216,0,.116,.167,.024);
      }else if(mark==='drying'){
        const h=.59+v*.044;
        k.box('linen',0,-h/2,0,size*.81,h,.074,0,0,0,[field,second,edge][v%3]);
        k.box('linen',0,.07-h,.041,size*.8,.04,.01,0,0,0,edge);
      }else if(mark==='tack'){
        for(const s of [-1,1])k.rod('leather',[0,0,.02],[s*.122,-.432,.02],.024);
        k.ring(rim,0,-.45,.019,.123,.027);
      }else if(mark==='lamps'){
        k.ring(rim,0,-.087,0,.086,.019);
        k.cylinder('stainedAmber',0,-.31,0,.098,.115,.27,6);
        for(const y of [-.18,-.46])k.cylinder(post,0,y,0,.133,.144,.061,6);
      }else if(mark==='tools'){
        k.rod('cedarWood',[0,0,.016],[0,-.53-v*.05,.016],.033);
        k.box('castIron',0,-.056,.02,size*.79,.118,.088,0,0,.09);
      }else{
        for(const s of [-1,0,1]){
          const y=-.345-v*.038;
          k.rod('bamboo',[0,0,0],[s*.081,y,0],.018);
          k.ball('leaf',s*.079,y,0,.069,.164,.062);
          k.ball('linen',s*.077,y-.13,.029,.046,.073,.049,edge);
        }
        k.box('ropeHemp',0,-.136,0,.123,.055,.058);
      }
    });
  }
}

bindInteriorFinish({activityRail,cluster:localCluster,feature:localEquipment,wovenZones,smallFitting,fittingHeight,fittingBack});
