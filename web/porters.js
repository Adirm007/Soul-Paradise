// 东桥两人一班。工人和车夫用画稿，车轮、车架和货箱是地图物件。
import { group, box, cylinder, torus, rod, shade, batch, point } from './materials.js';
import { brass, iron, oak, bark, walnut, cream, bottle } from './models.js';
import { figure } from './figures.js';

const sides=[-1,1],pine='#42796a';
function porter(parent,x,z,yaw,job) {
  const name=job==='sentry'?'桥头守卫':job==='cart'?'车夫':job.endsWith('rope')?'收绳工':'背货工';
  const actor=figure(parent,job,name);
  actor.position.set(x,.018,z);
  actor.rotation.y=yaw;
  Object.assign(actor.userData,{pick:parent.userData.pick,eye:.8});
  shade(actor,0,0,.93,.7).raycast=()=>{};
}

function handcart(parent) {
  shade(parent,0,.015,2.03,1.346);
  for (let j=-3;j<=3;j++) box(parent,oak,j*.184,.413,0,.178,.078,.807,'wood');
  for(const s of sides) {
    const wheel=group(parent,-.055,.343,s*.476);
    torus(wheel,walnut,0,0,0,.299,.043,'wood');
    torus(wheel,iron,0,0,0,.342,.018);
    for (let j=0;j<5;j++) box(wheel,oak,0,0,0,.034,.592,.041,'wood').rotation.z=j*Math.PI/5;
    cylinder(wheel,brass,0,0,0,.082,.082,.16,'metal',10).rotation.x=Math.PI/2;
    rod(parent,walnut,[-.624,.336,s*.277],[1.724,.691,s*.277],.068,'wood');
    for (const x of [-.598,.596]) box(parent,bark,x,.604,s*.361,.064,.404,.065,'wood');
    for (const y of [.542,.732]) box(parent,oak,0,y,s*.363,1.278,.087,.052,'wood');
  }
  for (const h of [.59,.873]) {
    const w=h>.7?.174:.233;
    cylinder(parent,h>.7?pine:cream,-.254,h,0,w,w,.667,'cloth',12).rotation.x=Math.PI/2;
    for(const s of sides) torus(parent,bark,-.254,h,s*.201,w,.018,'cloth');
  }
  for (const z of [-.15,.15]) bottle(parent,.314,.479,z,.88);
  porter(parent,1.372,0,Math.PI/2,'cart');
}

export function roadside(scene,root,props) {
  if (scene.encounter?.phase==='active') return;
  const id=scene.here.id;
  function add(key,x,z,yaw) {
    const model=group(root,x,0,z,yaw);
    model.userData.pick=key;
    props.set(key,model);
    return model;
  }
  if (scene.sentry) porter(add('sentry',-.038,1.768,0),0,0,-1.345,'sentry');
  if (scene.crew?.working) {
    const team=id==='bridge'?add('crew',-.62,-1.45,0):add('crew',4.035,-1.863,0);
    const shift=scene.crew.id==='flax'?'flax':'pine';
    porter(team,-.548,0,.757,shift+'-rope');
    porter(team,.527,.167,-1.12,shift+'-pack');
  }
  if (scene.dispatch) {
    // 车辙避开九格站位、摊前的碗和下拱洞的梯口。
    const spots={bridge:[-4.127,1.21,.204],street:[6.59,1.312,.063],camp:[5.258,2.278,.109],arch:[-2.37,2.252,.073]};
    const cart=add('dispatch',...spots[id]);
    handcart(cart);
    if (id==='camp') point(cart,.408,1.498,1.175,3.71,4.12,0xffb562);
    batch(cart);
  }
}
