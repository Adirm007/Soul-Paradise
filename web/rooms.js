import * as T from './three.module.js';
import { group, box, cylinder, ring, rod, orb, point, shade, glow, batch, surface, torus } from './materials.js';
import { furniture, lantern, brass, oak, bark, walnut, iron, cream, bottle, books } from './models.js';

const shale = ['#736d6a','#7f7672','#857c74','#675f62','#736b6b','#878078'];
function rack(p,x,lit) {
  const shelf=group(p,x,1.21,.082);
  for (const y of [-.504,.21,.876]) box(shelf,walnut,0,y,.061,1.194,.069,.289,'wood');
  for (const s of [-1,1]) box(shelf,bark,s*.562,.17,.04,.074,1.65,.253,'wood');
  for (let i=0;i<4;i++) bottle(shelf,i*.237-.355,-.466,.085,.594+.14*(i%3),['#57746a','#b87b43','#654d56','#435968'][i]);
  books(shelf,-.22,.253,.071,4).scale.setScalar(.89);
  lantern(shelf,.255,.245,.08,.643,lit);
  for (const x of [-.44,-.23,.136,.397]) {
    rod(shelf,brass,[x,-.514,.15],[x,-.659,.15],.012,'metal');
    torus(shelf,brass,x,-.72,.153,.068,.012);
  }
}

function gate(p,width,lit) {
  const door=group(p,width/2,0,0);
  box(door,'#100e15',0,.99,.014,1.18,2,.058);
  for(let i=0;i<6;i++) box(door,walnut,(i-2.5)*.165,.92,.066,.157,1.82,.052,'wood');
  for(const s of [-1,1]) {
    box(door,bark,s*.555,.94,.095,.124,1.88,.18,'wood');
    for(let j=0;j<5;j++) box(door,shale[j],s*.675,.21+.406*j,.108,.173,.39,.205,'stone');
    box(door,iron,0,.97+s*.536,.114,1.02,.093,.042,'metal');
    for(const x of [-.406,-.143,.143,.406]) orb(door,brass,x,.97+s*.536,.146,.021,.021,.021);
  }
  box(door,bark,0,1.96,.111,1.53,.198,.21,'wood');
  for(let i=-3;i<=3;i++) {
    const a=i*.412;
    box(door,shale[Math.abs(i)],Math.sin(a)*.623,1.996+Math.cos(a)*.527,.122,.242,.266,.204,'stone').rotation.z=-a;
  }
  cylinder(door,brass,.311,.868,.146,.058,.058,.1,'metal').rotation.x=Math.PI/2;
  if (lit) {
    box(door,'#ffbf64',0,.039,.11,1,.035,.026,'lit');
    glow(door,0,.06,.22,1.55,'#f9a143',.44);
  }
}

function wall(parent,px,pz,rotation,width,tall,hasDoor,lit,seed,cellar) {
  const p=group(parent,px,0,pz,rotation);
  // 柱脚、门轴和置物架在房间网格外，靠墙的柜门和箱盖才有完整净空。
  p.translateZ(-.364);
  box(p,bark,width/2,-.14,.202,width,.28,.42,'wood');
  const h=tall?2.54:.104;
  box(p,'#31292b',width/2,h/2-.246,-.16,width,h+.47,.302,'stone');
  if (!tall) {
    box(p,bark,width/2,h,-.142,width,.133,.346,'wood');
    box(p,brass,width/2,h+.07,-.238,width,.014,.018,'metal');
    return;
  }
  for(let i=0;i<3;i++){
    box(p,surface(cellar?2:1,cellar?'#b4b0b5':'#c9bfc4'),width*(i+.5)/3,1.28,-.028,width/3,2.56,.076);
    shade(p,width*(i+.5)/3,.064,width*.59,1.39,.024);
  }
  for(const y of [.162,1.974,2.537]) box(p,walnut,width/2,y,.036,width,.116,.154,'wood');
  box(p,oak,width/2,2.63,-.113,width+.14,.122,.437,'wood');
  for(const x of [.097,2.22,width-2.22,width-.097]) {
    box(p,bark,x,1.333,.094,.155,2.66,.173,'wood');
    for(const y of [.36,2.12]) box(p,iron,x,y,.102,.174,.087,.195,'metal');
    for(const s of [-1,1]) if (x+s*.666>0 && x+s*.666<width)
      rod(p,walnut,[x,1.969,.108],[x+s*.661,2.487,.102],.092,'wood');
  }
  if (hasDoor) gate(p,width,lit);
  else {
    const niche=group(p,width*.5,1.46,.033);
    box(niche,bark,0,0,0,1.799,1.229,.094,'wood');
    box(niche,lit?'#db8044':'#273841',0,.026,.049,1.58,1.062,.023,lit?'lit':'matte');
    for(let i=-3;i<=3;i++) box(niche,iron,i*.213,0,.075,.034,1.13,.041,'metal');
    box(niche,iron,0,.096,.081,1.592,.042,.041,'metal');
    box(niche,oak,0,-.598,.085,1.946,.106,.235,'wood');
    if(lit) glow(niche,0,0,.12,2.72,'#fd9d55',.47);
  }
  if (cellar || seed%2) rack(p,width-1.176,lit);
  for (const x of cellar || seed%2 ? [1.176] : [1.176,width-1.176]) {
    const flag=group(p,x,1.618,.083);
    box(flag,'#773735',0,0,0,.57,1.31,.034,'cloth');
    for(const s of [-1,1]) {
      box(flag,brass,s*.223,0,.026,.014,1.315,.017);
      box(flag,brass,0,s*.583,.026,.55,.023,.017);
    }
    box(flag,brass,0,.044,.034,.243,.243,.024).rotation.z=.785;
    box(flag,bark,0,.044,.053,.197,.197,.017).rotation.z=.785;
    box(flag,brass,0,.044,.064,.028,.524,.026);
    rod(flag,brass,[-.396,.669,.02],[.396,.669,.02],.055,'metal');
  }
  for (let i=0;i<9;i++){
    const x=width*.5+(i%2?1:-1)*(1.08+.247*(i%5));
    const y=2.453-.066*(i%3);
    rod(p,bark,[x,2.55,.119],[x,y-.16,.136],.017);
    for(let j=0;j<4;j++) {
      const sprig=orb(p,['#918745','#857849','#556332','#946736'][j],x+(j-1.5)*.037,y-.221,.153,.034,.15+.038*(j%2),.038);
      sprig.rotation.z=(j-1.5)*.265;
    }
  }
}
function bedding(parent,beds) {
  for (const [i,bed] of beds.entries()) {
    const wide=bed.facing==='north'||bed.facing==='south';
    const pad=group(parent,bed.x+(wide?1:.5),0,bed.y+(wide?.5:1),wide?0:-Math.PI/2);
    const cloth=['#366467','#ad5038','#605279','#456779'][i%4];
    shade(pad,0,0,2.06,1.05);
    box(pad,'#806044',0,.046,0,1.96,.075,.93,'cloth');
    box(pad,cream,0,.108,0,1.925,.09,.896,'cloth');
    orb(pad,'#ead6b4',-.691,.174,0,.236,.112,.38,'cloth');
    box(pad,cloth,.308,.174,0,1.317,.124,.941,'cloth');
    for (const x of [-.278,-.186,.83]) box(pad,'#d9ad65',x,.239,0,.032,.012,.94,'cloth');
    for (const s of [-1,1]) {
      box(pad,cloth,.308,.141,s*.463,1.317,.152,.036,'cloth');
      box(pad,cream,.3,.239,s*.402,1.24,.009,.02,'cloth');
    }
    box(pad,'#e0b96c',.349,.24,0,.194,.009,.194,'cloth').rotation.y=Math.PI/4;
    box(pad,cloth,.349,.249,0,.133,.01,.133,'cloth').rotation.y=Math.PI/4;
  }
}

// 灯纹留在第一次存入时的地板上。薄底盘也给斜视时的拾取留出一块连续区域。
function impression(root,mark,solved) {
  const dial=group(root,mark.x,.022,mark.y,-mark.angle*Math.PI/180);
  dial.userData.pick='mark';
  dial.name='灯盘压痕';
  const edge=solved?'#b29372':'#ffe0a9', ink=solved?'#a59d90':'#c3d7ff';
  cylinder(dial,'#43322b',0,0,0,.349,.351,.006,'wood',32);
  ring(dial,edge,0,.006,0,.325,.012,'lit');
  ring(dial,ink,0,.009,0,.222,.008,'lit');
  for (let i=1;i<16;i++) {
    const tooth=group(dial,0,.012,0,i*Math.PI/8);
    box(tooth,edge,0,0,.27,.022,.012,i%4?.042:.103,'lit');
  }
  for (const s of [-1,1]) for (const t of [-1,1])
    rod(dial,ink,[.088*s,.012,0],[0,.012,.191*t],.019,'lit');
  box(dial,edge,0,.016,.255,.035,.014,.179,'lit');
  batch(dial);
  dial.visible=mark.exposed;
  return dial;
}

function fittings(box,scene,item) {
  const {chest,returnLamp}=scene;
  if (chest?.souls>0) {
    const r=.06+.062*Math.min(1,chest.souls/2);
    orb(box,'#c2d9ff',0,.288,0,r,r*1.29,r,'lit');
    glow(box,0,.345,0,.92,'#9aafff',.64);
  }
  if (chest?.phase!=='ready' && !returnLamp) return;
  const {localX:x,height:y,localY:z}=item.slots.find(s=>s.id==='returnLamp');
  torus(box,'#be8646',x,y-.133,z,.087,.015);
  torus(box,'#edb16d',x,y-.05,z,.027,.011).rotation.y=Math.PI/2;
  orb(box,returnLamp?'#fff6dd':'#7292bb',x,y,z,.056,.056,.034,returnLamp?'lit':'metal');
  if (returnLamp) {
    point(box,x,y,z,7.8,6.4,0xffbe78).name='回程灯';
    glow(box,x,y,z+.044,1.64,'#ffb962',.83);
    glow(box,x,y,z+.044,.54,'#ffedc2',.95);
  }
}

export function room(scene,root,angle) {
  const cellar=scene.here.id==='cellar',day=scene.here.source==='sun',lit=scene.lampOn||day;
  const floor=group(root);
  box(floor,bark,4.5,-.309,3.5,9.4,.56,7.4,'wood');
  for(let j=0;j<2;j++) for(let i=0;i<2;i++){
    const mat=cellar ? surface(0,'#b7bccb',.57) : surface(1,'#bbbab4');
    box(floor,mat,i*4.5+2.25,-.055,j*3.5+1.75,4.5,.11,3.5).rotation.y=(i+j)%2*Math.PI;
  }
  for(const x of [-.08,9.08]) box(floor,oak,x,-.14,3.5,.146,.3,7.35,'wood');
  for(const z of [-.08,7.08]) box(floor,oak,4.5,-.141,z,9,.3,.153,'wood');
  for(const z of [.48,6.52]) {
    box(floor,surface(5),4.5,.008,z,1.32,.022,.919);
  }
  wall(floor,0,0,0,9,Math.cos(angle)>0,true,lit,63,cellar);
  wall(floor,9,7,Math.PI,9,Math.cos(angle)<0,true,lit,6,cellar);
  wall(floor,0,7,Math.PI/2,7,Math.sin(angle)>0,false,lit,25,cellar);
  wall(floor,9,0,-Math.PI/2,7,Math.sin(angle)<0,false,lit,96,cellar);
  for(const [x,z] of [[-.312,-.312],[9.312,-.312],[-.312,7.312],[9.312,7.312]]) {
    box(floor,walnut,x,.06,z,.433,1.196,.433,'wood');
    box(floor,brass,x,.68,z,.51,.079,.51,'metal');
    lantern(floor,x,.723,z,.87,lit);
  }
  for(let i=0;i<3;i++) box(floor,shale[i],4.5,-.115-i*.177,7.258+i*.298,1.74+i*.3,.203,.336,'stone');
  if (lit) {
    point(floor,.66,1.61,3.48,day?6:10,5,0xff8e45);
    point(floor,8.33,1.66,3.55,day?14:6,day?8:4,day?0xffe0ac:0xffb566);
    point(floor,4.8,1.3,5.752,day?6:16,7,0xffb658);
    point(floor,6.52,1.976,1.23,7,6,0x99c7ff);
  }
  bedding(floor,scene.layout?.bedding??[]);
  batch(floor);
  const props = new Map();
  for (const item of scene.layout?.items ?? []) {
    const prop=furniture(root,item,scene.bowl==='table');
    if (item.id==='chest') fittings(prop,scene,item);
    props.set(item.id,prop);
  }
  if (scene.chest?.mark) props.set('mark',impression(root,scene.chest.mark,scene.chest.phase==='ready'));
  return { props, target:new T.Vector3(4.5,.90,3.5), span:13.32, friend:[4.5,.03,6.87] };
}

export function lampArc(overlay,actor,color='#ffd175',radius=1.89) {
  // 逐段把圆弧裁进四面墙内。灯扣转到哪面，照度圈就跟到哪面。
  const root=group(overlay);
  const [x,,z]=actor;
  const at=t=>[x+Math.sin(t)*radius,.063,z+Math.cos(t)*radius];
  for(let i=0;i<96;i++){
    const start=at(i*Math.PI/48),end=at((i+1)*Math.PI/48);
    let low=0,high=1;
    for (const axis of [0,2]) {
      const delta=end[axis]-start[axis], limit=axis===0?8.975:6.975;
      if (Math.abs(delta)<1e-9) {
        if (start[axis]<.025 || start[axis]>limit) high=-1;
        continue;
      }
      const a=(.025-start[axis])/delta,b=(limit-start[axis])/delta;
      low=Math.max(low,Math.min(a,b));
      high=Math.min(high,Math.max(a,b));
    }
    const cut=t=>start.map((n,k)=>n+(end[k]-n)*t);
    if (high>low) rod(root,color,cut(low),cut(high),.032,'lit');
  }
  batch(root);
}
export function guide(root, item, spots) {
  for(const slot of spots) {
    const c=cylinder(root,slot.reveals===false?'#877680':'#b8ccfa',slot.x+slot.width/2,.036,slot.y+slot.depth/2,.042,.042,.011,'lit',6);
    c.userData.pick='spot';
  }
  const cross=group(root,item.front[0]+.5,.068,item.front[1]+.5,-item.angle*Math.PI/180);
  ring(cross,'#fff2cb',0,0,0,.278,.018,'lit');
  for(const s of [-1,1]) rod(cross,'#ffe3a7',[0,.012,-.17],[.144*s,.012,.047],.04,'lit');
  const pivot=group(root,item.x+item.width/2,.052,item.y+item.depth/2,-item.angle*Math.PI/180);
  const { bodyWidth:w, bodyDepth:d }=item;
  for(const s of [-1,1]) {
    box(pivot,'#f7c76d',0,0,d/2*s,w,.014,.036,'lit');
    box(pivot,'#f7c76d',w/2*s,0,0,.036,.014,d,'lit');
  }
  batch(root);
}

// 沿正交相机的视线探测实际网格。只换遮挡者的材质，不动共用材质、世界位置或碰撞。
const translucent=new WeakMap();
function fade(prop,enabled) {
  if (!!prop.userData.faded===enabled) return;
  prop.userData.faded=enabled;
  prop.traverse(mesh=>{
    if (!mesh.isMesh || !mesh.castShadow) return;
    if (!enabled) {
      mesh.material=mesh.userData.original;
      delete mesh.userData.original;
      return;
    }
    const mat=mesh.material;
    if (!translucent.has(mat)) {
      const soft=mat.clone();
      soft.transparent=true;
      soft.opacity=.115;
      translucent.set(mat,soft);
    }
    mesh.userData.original=mat;
    mesh.material=translucent.get(mat);
  });
}
export function reveal(level, camera, chosen) {
  const direction=camera.getWorldDirection(new T.Vector3());
  const points=[];
  if (chosen) {
    const origin=chosen.getWorldPosition(new T.Vector3());
    const width=chosen.userData.width;
    for (const x of [-.31,0,.31]) for (const y of [.22,.61]) {
      points.push(new T.Vector3(x*width,y,0).applyQuaternion(chosen.quaternion).add(origin));
    }
  } else {
    for(const [x,,z] of [level.actor,level.friend]) {
      for (const h of [.48,1.05]) points.push(new T.Vector3(x,h,z));
    }
  }
  const rays=points.map(p=>new T.Raycaster(p.addScaledVector(direction,-8),direction,0,7.98));
  const faded=[];
  for(const prop of level.props.values()) {
    // 来客与家具都能点选。二维人物不遮蔽家具，也无需投射室内探测射线。
    if (prop.userData.sprite) continue;
    const blocked=prop!==chosen && rays.some(ray=>ray.intersectObject(prop,true).some(hit=>hit.object.castShadow));
    fade(prop,blocked);
    if (blocked) faded.push(prop.name);
  }
  return faded;
}
