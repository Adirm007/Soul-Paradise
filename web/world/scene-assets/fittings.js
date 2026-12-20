import * as T from '../three.module.js';
import {group,shade,rod,box,cylinder,torus,ring,orb,batch,glow} from '../materials.js';
import {furnitureOrders,landmarkOrders,lightOrders,partCenter} from '../scene-catalog.js';
import {discardGeometry,fromPieces} from './library.js';
import {keyOf,rise,stakeMount} from './layout.js';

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
