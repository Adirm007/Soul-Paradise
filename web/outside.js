import * as T from './three.module.js';
import { box, group, cylinder, torus, rod, ring, orb, rock, lathe, shade, surface, point, glow, random, batch, curtain } from './materials.js';
import { iron, oak, bark, walnut, cream, brass, gilt, lantern, basket, bottle, barrel, bowl, rationBowl } from './models.js';
import { town, water, tree, ivy } from './town.js';
import { beam, plume, dust, waver } from './atmosphere.js';
import { roadside } from './porters.js';

const sides=[-1,1], half=2.726, tau=Math.PI*2;
const stone=['#8f8684','#a29a92','#7e7675','#878079','#a59c8f'];
const masonry=()=>surface(2,'#a6a3aa');
const copper=()=>surface(4,'#ffdfc2',.455);

// 同一座桥同时出现在内街和外街。此遮罩只衰减太阳直射光，灯火、月光和环境反射保留。
const masked=new WeakMap();
function sunrise(root) {
  root.traverse(obj=>{
    if (!obj.material?.isMeshStandardMaterial) return;
    const mat=obj.material;
    if(!masked.has(mat)) {
      const clone=mat.clone();
      clone.onBeforeCompile=shader=>{
        shader.vertexShader='varying float worldEast;\n'+shader.vertexShader.replace('#include <project_vertex>',`
          vec4 worldPoint=vec4(transformed,1.);
          #ifdef USE_INSTANCING
            worldPoint=instanceMatrix*worldPoint;
          #endif
          worldEast=(modelMatrix*worldPoint).x;
          #include <project_vertex>`);
        const lights=T.ShaderChunk.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );',
          'getDirectionalLightInfo( directionalLight, directLight );\n directLight.color*=1.-smoothstep(-.14,.14,worldEast);');
        shader.fragmentShader='varying float worldEast;\n'+shader.fragmentShader.replace('#include <lights_fragment_begin>',lights);
      };
      masked.set(mat,clone);
    }
    obj.material=masked.get(mat);
  });
}
function crate(p,x,y,z,size=1) {
  const frame=group(p,x,y,z,.13);
  frame.scale.setScalar(size);
  box(frame,walnut,0,.344,0,.78,.669,.761,'wood');
  for (const s of sides) {
    for(let j=0;j<5;j++) {
      box(frame,oak,0,.094+j*.131,.399*s,.786,.117,.053,'wood');
      box(frame,oak,.396*s,.094+j*.131,0,.058,.117,.827,'wood');
    }
    for(const t of sides) box(frame,bark,.377*s,.356,.379*t,.089,.721,.093,'wood');
    rod(frame,walnut,[-.37,.06,.441*s],[.37,.662,.441*s],.071,'wood');
  }
  shade(frame,0,0,1.394,1.2);
}
function booth(parent,east,hasBowl,props) {
  // 搬过桥后把车停在九格东边，南侧留出一整条通路。
  const stall=group(parent,east?6.88:-3.935,0,east?-.63:-1.272,-.204);
  if (props) {
    stall.userData.pick='stall';
    props.set('stall',stall);
  }
  shade(stall,0,0,3.72,2.304);
  box(stall,bark,0,.574,0,2.199,.628,.956,'wood');
  for (let i=0;i<13;i++) box(stall,i%2?oak:walnut,(i-6)*.164,.581,.492,.157,.607,.054,'wood');
  for(const h of [.325,.82]) box(stall,bark,0,h,.537,2.194,.084,.076,'wood');
  box(stall,surface(5),.12,.592,.589,.645,.706,.036);
  for(let i=0;i<5;i++) box(stall,oak,0,.917,(i-2)*.252,2.395,.111,.245,'wood');
  for(const x of [-.989,.989]) {
    for (const z of [-.47,.473]) {
      box(stall,walnut,x,1.123,z,.105,1.838,.112,'wood');
      for(const y of [1.087,1.69,1.972]) ring(stall,brass,x,y,z,.076,.016);
    }
    const axle=group(stall,x,.366,.016,Math.PI/2);
    torus(axle,bark,0,0,0,.329,.057,'wood');
    torus(axle,iron,0,0,0,.377,.023);
    for(let i=0;i<5;i++) box(axle,oak,0,0,0,.049,.648,.05,'wood').rotation.z=i*Math.PI/5;
    cylinder(axle,brass,0,0,0,.09,.09,.153,'metal').rotation.x=Math.PI/2;
    rod(stall,walnut,[x,1.956,0],[x,2.411,-.151],.094,'wood');
    rod(stall,bark,[x,1.799,.45],[x,1.998,.811],.068,'wood');
  }
  for(const [z,h] of [[.736,1.986],[-.143,2.489],[-.736,2.018]]) box(stall,walnut,0,h,z,2.712,.09,.094,'wood');
  for(let i=-4;i<=4;i++) {
    const shade=i%2?'#ffdb9b':'#c54d34', x=i*.304;
    const profile=[[-.839,2.01],[-.634,2.085],[-.42,2.211],[-.141,2.544],[.14,2.318],[.422,2.147],[.813,2.039]];
    for (let j=1;j<profile.length;j++) {
      const [z,h]=profile[j-1],[v,u]=profile[j];
      const cloth=box(stall,shade,x,(h+u)*.5,(z+v)*.5,.307,.042,Math.hypot(h-u,z-v)+.023,'cloth');
      cloth.rotation.x=Math.atan2(h-u,v-z);
    }
    box(stall,shade,x,1.965,.814,.304,.163,.038,'cloth');
    cylinder(stall,shade,x,1.893,.811,.151,.151,.037,'cloth').rotation.x=Math.PI/2;
    torus(stall,gilt,x,1.893,.817,.151,.009,'cloth');
  }
  lathe(stall,copper(),-.536,.979,.011,[[0,0],[.191,0],[.259,.14],[.216,.31],[.189,.34],[.212,.38]],'metal',20);
  ring(stall,gilt,-.536,1.361,.011,.215,.02);
  torus(stall,brass,-.536,1.417,.013,.239,.022);
  glow(stall,-.48,1.28,.172,.621,'#ffad43',.691);
  for(let i=0;i<4;i++) box(stall,i%2?'#334661':'#586d88',.892,1.052+i*.114,.13,.435,.113,.752,'cloth');
  for(let j=0;j<6;j++) orb(stall,j%2?'#ce7533':'#e79e57',.069+j*.089,1.051,-.269,.102,.067,.139,'cloth');
  bottle(stall,-.809,.977,-.315,.88);
  lantern(stall,-1.127,1.18,.401,.733);
  basket(stall,1.463,.012,.412,1.15);
  batch(stall);
  if(props && hasBowl) {
    const item=rationBowl(stall,.102,.993,.389,1.21);
    glow(item,0,.189,.104,.65,'#fff8ba',.38);
  }
  point(stall,-.347,1.375,.707,4.45,3.388,0xff9847);
}
function shrine(p,x,z) {
  const post=group(p,x,0,z);
  for(let i=0;i<5;i++) box(post,stone[i],0,.19+i*.321,0,.583-i*.044,.316,.581-i*.046,'stone');
  for(const y of [.181,.763,1.517,2.271]) {
    box(post,stone[2],0,y,0,.608,.104,.614,'stone');
    box(post,brass,0,y+.064,0,.561,.043,.564,'metal');
  }
  cylinder(post,'#ffdc81',0,1.916,0,.159,.159,.63,'lit',8);
  for(const s of sides) for(const v of sides) cylinder(post,stone[3],.201*s,1.913,.201*v,.058,.071,.735,'stone',7);
  cylinder(post,surface(3),0,2.636,0,.081,.519,.694,'metal',4).rotation.y=.785;
  for(let i=0;i<4;i++){
    const spire=group(post,0,0,0,i*Math.PI*.5);
    rod(spire,brass,[.329,2.291,.329],[0,3.052,0],.038,'metal');
    cylinder(spire,brass,.285,2.521,.285,.006,.057,.521,'metal',6);
  }
  cylinder(post,brass,0,3.167,0,.021,.061,.638,'metal');
  torus(post,gilt,0,3.247,0,.133,.018);
  glow(post,0,1.908,.151,1.431,'#ffc063',.87);
}
function stonework(p,x,y,z,radius,thick,depth,n=19) {
  const width=Math.PI*(radius+thick)/n;
  for(let j=0;j<n;j++){
    const a=((j+.5)/n-.5)*Math.PI;
    const c=Math.cos(a),s=Math.sin(a);
    const middle=j===Math.floor(n/2);
    box(p,stone[j%5],x+s*radius,y+radius*c,z,width*.928,thick*(middle?1.28:1),depth+(middle?.097:0),'stone').rotation.z=-a;
  }
}
function bridgeDeck(p) {
  for(let i=-3;i<=3;i++) {
    const x=i*5.33;
    box(p,surface(0,'#c2b9ad',.591),x,-.181,0,5.337,.362,half*2);
    for (const s of sides) {
      const edge=group(p,x,0,s*half);
      for (let j=-4;j<=4;j++) {
        const u=j*.592;
        box(edge,stone[(j+4)%5],u,.047,0,.589,.184,.303,'stone');
        if (s===1 && i===0 && j>=1 && j<=3) continue; // 南面留出通往侧闸的石阶。
        box(edge,stone[(j+7)%5],u,.657,0,.59,.156,.242,'stone');
        box(edge,stone[(j+6)%5],u-.28,.369,0,.134,.486,.191,'stone');
        box(edge,stone[(j+6)%5],u-.28,.567,0,.201,.076,.218,'stone');
        for(const v of sides) rod(edge,stone[3],[u+v*.217,.34,0],[u,.59,0],.081,'stone');
      }
      box(edge,masonry(),0,-.369,0,5.343,.525,.345);
      box(edge,stone[2],0,-.217,0,5.34,.117,.433,'stone');
      box(edge,stone[3],0,-.623,0,5.337,.097,.317,'stone');
      const post=group(edge,-2.664,0,0);
      box(post,masonry(),0,-.586,0,.56,2.719,.475);
      for(const v of [.101,.801,-.34,-1.636]) box(post,stone[1],0,v,0,.61,.155,.568,'stone');
      cylinder(post,stone[0],0,.994,0,.176,.406,.237,'stone',4).rotation.y=.785;
      if(s===1 && i%2) ivy(post,.16,.443,.315,11+i,37+i,.42);
      if(s===-1 && i%2) lantern(post,0,1.107,0,.74);
      if(s===1 && i!==0) lantern(post,0,1.102,0,.62,i%2===0);
    }
    // 每个拱洞留出贯通的水道，弧顶与桥面之间用逐级收短的石条填充。
    for(let j=-9;j<=9;j++){
      const u=j*.232,h=2.622-Math.sqrt(Math.max(0,2.19**2-u*u));
      box(p,masonry(),x+u,-.48-h*.5,0,.238,h,half*2-.009);
    }
    stonework(p,x,-3.181,0,2.296,.376,half*2+.218,23);
    box(p,masonry(),x-2.668,-2.577,0,.962,5.13,half*2+.144);
    for(const s of sides) {
      const pier=group(p,x-2.666,-4.811,s*(half+.241));
      cylinder(pier,masonry(),0,1.63,0,.387,.664,3.242,'stone',7);
      cylinder(pier,stone[2],0,3.334,0,.19,.485,.382,'stone',7);
    }
  }
  shrine(p,0,-half);
  box(p,brass,0,.005,0,.033,.017,half*2,'metal');
  for(let j=-6;j<=6;j++) box(p,brass,0,.015,j*.401,.089,.011,.089,'metal').rotation.y=.785;
}
// 通往码头的小闸。七颗铜钉与门外伸进来的指节逐一对应，主路始终畅通。
function sideGate(parent,mark,props) {
  const gate=group(parent,1.184,0,half);
  if (props) {
    gate.userData.pick='gate';
    props.set('gate',gate);
  }
  const lift={press:0,lift:1.51,blight:.63,gift:1.03}[mark]??.98;
  const color=mark==='blight'?'#ff7353':'#78f1d9';
  for (let i=0;i<6;i++) {
    box(gate,walnut,0,.056-i*.189,.266+i*.226,1.711,.119,.259,'wood');
    if (i%2===0) for(const s of sides) box(gate,bark,.758*s,-.951,.246+i*.23,.122,2.34,.117,'wood');
  }
  for (const s of sides) {
    const x=s*.862;
    box(gate,walnut,x,1.031,0,.19,2.066,.254,'wood');
    box(gate,stone[2],x,.288,0,.312,.572,.328,'stone');
    box(gate,iron,x,1.26,.146,.059,1.392,.054,'metal');
    for(const y of [.535,.701,1.72,2.019]) box(gate,brass,x,y,0,.25,.061,.303,'metal');
    rod(gate,bark,[s*.849,1.448,.005],[s*.463,1.936,.005],.093,'wood');
    rod(gate,bark,[s*.779,.341,.235],[s*.779,-.519,1.294],.081,'wood');
    cylinder(gate,gilt,x,2.265,0,.007,.164,.286,'metal',5);
  }
  box(gate,walnut,0,2.026,0,2.116,.193,.278,'wood');
  box(gate,brass,0,2.142,0,2.174,.033,.314,'metal');
  const panel=group(gate,0,lift+.117,.031);
  for(const y of [.095,.493]) box(panel,iron,0,y,0,1.545,.083,.125,'metal');
  box(panel,bark,0,.072,0,1.581,.129,.154,'wood');
  for (let i=-3;i<=3;i++) {
    const x=i*.215;
    box(panel,i%2?walnut:oak,x,.309,0,.201,.578,.071,'wood');
    cylinder(panel,gilt,x,.086,.091,.045,.053,.052,'metal',7).rotation.x=Math.PI/2;
    box(panel,iron,x,1.009-lift/2,0,.064,1.84-lift,.077,'metal');
    if (!mark || (mark==='gift' && Math.abs(i)>1)) continue;
    const bone=mark==='blight'?'#dbc6ab':'#ffead0';
    const y=lift+.317, u=mark==='blight'?(i%2?-.132:.132):-x*.17;
    const joints=[[x,2.052,.141],[x+u,1.885,.282],[x+u*.56,y+(1.87-y)*.56,.378],[x,y,.31],[x,y-.078,.154]];
    for (let j=1;j<joints.length;j++) {
      const radius=.076-j*.006;
      rod(gate,bone,joints[j-1],joints[j],radius*1.27,'stone');
      orb(gate,bone,...joints[j],radius,radius,radius*.91,'stone');
      if(j===2) orb(gate,color,x+u*.56,joints[j][1],.44,.035,.043,.012,'lit');
    }
    if (mark==='gift') {
      orb(gate,'#e4fff4',x,y-.214,.318,.058,.094,.06,'lit');
      glow(gate,x,y-.192,.333,.582,color,.87);
    }
  }
  torus(gate,brass,0,2.076,.205,.152,.028);
  orb(gate,mark?color:'#ffd283',0,2.069,.217,.071,.107,.042,'lit');
  batch(gate);
  if (mark) {
    glow(gate,0,1.91,.53,1.246,color,.36);
    point(gate,-.31,1.719,.872,2.124,2.23,color);
  }
}
function bedding(p) {
  const line=group(p,-6.369,0,-1.923,.23);
  for(const s of sides) {
    cylinder(line,oak,s*1.29,1.16,0,.046,.063,2.311,'wood');
    rod(line,cream,[s*1.283,2.199,0],[0,1.987,0],.025,'cloth');
  }
  for(const [x,y,c,a] of [[-.614,1.394,'#cfcaac',.122],[.631,1.373,'#819495',-.151]]) {
    const cloth=group(line,x,y,.041);
    cloth.rotation.z=-a;
    box(cloth,c,0,0,0,1.014,1.419,.045,'cloth');
    for(const y of [-.625,-.561,.526]) box(cloth,bark,0,y,.029,1.02,.027,.013,'cloth');
    for(const i of sides) box(cloth,oak,i*.413,.719,0,.046,.141,.061,'wood');
  }
  crate(line,1.244,0,.26,.85);
  basket(line,-1.333,0,.387,1.42);
}

// 轮换人带来的油布棚只遮住木箱和储水桶。长住交接后，晾衣绳才从老界柱牵向东岸。
function watchShelter(parent) {
  const tent=group(parent,6.17,0,-1.754);
  crate(tent,-.54,0,-.059,1.123);
  barrel(tent,.483,0,.068);
  for (const side of sides) {
    const x=side*1.131;
    for (const z of [-.547,.547]) {
      cylinder(tent,oak,x,.868,z,.044,.06,1.734,'wood',8);
      for(const y of [.237,1.559]) ring(tent,brass,x,y,z,.068,.016);
    }
    for (const z of [-.547,.547]) rod(tent,walnut,[x,1.66,z],[x,2.042,0],.062,'wood');
    box(tent,'#346277',0,1.864,side*.337,2.542,.048,.819,'cloth').rotation.x=side*.594;
    box(tent,'#477f89',0,1.537,side*.679,2.546,.238,.035,'cloth');
    box(tent,cream,0,1.467,side*.706,2.546,.025,.014,'cloth');
    for(const u of [-.799,0,.799]) box(tent,gilt,u,1.557,side*.706,.076,.076,.014,'cloth').rotation.z=.785;
  }
  rod(tent,bark,[-1.365,2.063,0],[1.365,2.063,0],.087,'wood');
  bottle(tent,-.612,.787,-.038,.83);
  lantern(tent,-.926,.004,.548,.688,false);
}
function eastLine(parent) {
  const z=-2.474;
  cylinder(parent,walnut,5.268,1.02,z,.043,.063,2.045,'wood',8);
  const peg=x=>[x,1.946-.342*Math.sin((x-.23)*.623),z];
  for(let i=0;i<8;i++) rod(parent,cream,peg(.23+i*.63),peg(.86+i*.63),.021,'cloth');
  for(const [x,color,h] of [[.884,'#c54d34',.659],[1.765,cream,.794],[3.416,'#638d91',.568],[4.324,cream,.71]]) {
    const quilt=group(parent,...peg(x));
    quilt.rotation.z=-.207*Math.cos((x-.23)*.623);
    box(quilt,color,0,-h*.5,0,.723,h,.046,'cloth');
    for(const s of sides) {
      box(quilt,oak,s*.281,-.02,.034,.037,.158,.048,'wood');
      box(quilt,bark,0,-h+.093+s*.034,.028,.72,.018,.012,'cloth');
    }
  }
}

export function street(scene,root,overlays) {
  const city=scene.here.id==='bridge';
  const day=scene.clock>='06:00'&&scene.clock<'18:00';
  const district=scene.east==='district';
  const settled=district || scene.east==='waiting';
  const nearby=scene.here.lit && scene.encounter?.phase!=='active';
  const props=new Map();
  const stoneBridge=group(root);
  bridgeDeck(stoneBridge);
  bedding(stoneBridge);
  barrel(stoneBridge,-5.638,0,-1.733,1.19);
  crate(stoneBridge,-5.933,0,-.829,.706);
  if (settled) eastLine(stoneBridge);
  const sheltered=scene.east==='outpost' || scene.east==='waiting';
  if (sheltered) watchShelter(stoneBridge);
  else if (district) {
    crate(stoneBridge,9.27,0,-1.917,1.172);
    barrel(stoneBridge,8.727,0,-.882);
  } else {
    crate(stoneBridge,4.876,0,-1.917,1.172);
    barrel(stoneBridge,5.887,0,-1.688);
  }
  for(const x of [3.219,3.96]) rod(stoneBridge,walnut,[x,-3.426,half+1.262],[x,.979,half+.221],.095,'wood');
  for(let i=0;i<13;i++) rod(stoneBridge,oak,[3.231,.75-i*.338,half+.255+i*.081],[3.979,.75-i*.338,half+.255+i*.081],.071,'wood');
  const rand=random(728);
  for(let i=0;i<119;i++) {
    const x=rand()*20-10, z=(rand()>.5?1:-1)*(2.439-Math.pow(rand(),3)*1.592);
    rock(stoneBridge,['#93613b','#515535','#b88a34','#753b24'][i%4],x,.015,z,.067,.009,.034).rotation.y=rand()*tau;
  }
  batch(stoneBridge);
  sideGate(root,scene.gate,city && nearby ? props : null);
  roadside(scene,root,props);
  if (sheltered && scene.crew?.working) {
    point(root,5.187,1.584,-.163,9.43,4.26,0xffcf97);
    point(root,6.173,3.816,-1.282,6.69,4.21,0x82b8ee);
  }
  booth(root,district,scene.bowl==='table',nearby && (district?!city:city) ? props : null);
  town(group(root,0,-.22,-2.37));
  water(root,-4.61);
  point(root,.013,1.799,-2.347,3.31,3.82,0xffad43);
  point(root,2.736,-.052,4.568,4.92,5.681,0x7392ba);
  if(day) {
    point(root,-1.698,3.269,.652,9.25,5.355,0xffc46e);
    if (!district) sunrise(root);
    else {
      point(root,4.776,3.239,.857,10.47,6.66,0xffcb87);
      dust(root,[4.052,1.394,.186],[8.048,2.726,5.377],197,2.83);
    }
    dust(root,[-3.39,1.394,.186],[6.459,2.726,5.377],208,2.83);
    const side=district?1:-1;
    for(let i=0;i<3;i++) beam(root,[side*(9.385-i*1.216),6.982,-1.89+i*.316],[side*(3.314-i*1.516),-.112,.142+i*.622],2.35,3.051,'#ffd590',district?.128:.083);
  }
  // 新住区今夜已经安全，太阳要到下一个清晨才越过原来的铜线。
  if (!settled) for(let j=-9;j<=9;j++) box(overlays.boundary,'#bdd3ff',0,.039,j*.277,.054,.018,.169,'lit');
  for (const s of sides) {
    box(overlays.boundary,'#bdd3ff',settled?0:-5.14,.039,s*2.49,settled?20.56:10.28,.018,.031,'lit');
    if(day) box(overlays.lighting,'#ffdf82',district?0:-4.97,.04,s*2.33,district?19.62:9.81,.018,.038,'lit');
  }
  batch(overlays.boundary);
  const friend=city?[-2.343,.024,.647]:[.652,.024,.442];
  const eastView=district || (sheltered && !city);
  const target=eastView ? new T.Vector3(city?.85:3.551,1.07,.123) : new T.Vector3(city?-.834:1.544,.554,.123);
  return {props,friend,target,span:14.233,height:8.103,elev:eastView?.54:.588,az:eastView?-.479:-.718,
    lens:{focus:[3.66,9.11,3.76,11.487],blur:4.34,bloom:.381}};
}

function grotto(p) {
  // 拱顶横贯河滩。石条和拱圈本身留出通道，洞内的路面延伸到背光处。
  const tunnel=group(p,-3.39,0,-2.458,.091);
  const opening=2.063, roof=1.306;
  for(const s of sides) {
    for (let j=0;j<(s<0?4:1);j++) {
      box(tunnel,masonry(),s*(opening+1.497+j*2.79),2.766,-2.014,2.832,5.856,4.083);
    }
    for (let i=0;i<5;i++) {
      box(tunnel,stone[i],s*2.211,.151+i*.278,.206,.556,.267,.534,'stone');
      box(tunnel,stone[(i+2)%5],s*2.799,.176+i*.341,.153,.609,.331,.416,'stone');
    }
    box(tunnel,stone[2],s*2.181,1.389,.324,.872,.246,.765,'stone');
    box(tunnel,masonry(),s*3.462,1.365,.425,.688,2.736,1.004);
    box(tunnel,stone[3],s*3.463,2.766,.454,.913,.153,1.123,'stone');
    cylinder(tunnel,stone[2],s*3.463,3.217,.527,.141,.583,.821,'stone',4).rotation.y=.785;
    for (let j=0;j<3;j++) {
      const x=s*(2.191+.614*j);
      box(tunnel,iron,x,1.024,.572,.256,.315,.132,'metal');
      torus(tunnel,iron,x,.846,.694,.146,.032);
      for(const v of sides) orb(tunnel,brass,x+v*.082,1.091,.652,.016,.017,.013,'metal');
    }
    ivy(tunnel,s*2.619,4.641,.314,19,52+s,.649);
    ivy(tunnel,s*1.874,4.47,.296,13,36+s,.978);
    for(const z of [-.549,-1.864,-3.482]) box(tunnel,masonry(),s*1.994,.669,z,.378,1.414,1.627);
  }
  for(let j=-11;j<=11;j++) {
    const u=j*.192,h=4.383-Math.sqrt(Math.max(0,2.086**2-u*u));
    box(tunnel,masonry(),u,5.674-h*.5,-2.013,.197,h,4.054);
  }
  stonework(tunnel,0,roof,.042,2.138,.493,.926);
  for(const z of [-1.096,-2.851]) stonework(tunnel,0,roof,z,2.138,.493,1.764);
  box(tunnel,'#090e19',0,1.683,-4.005,4.312,3.727,.197);
  box(tunnel,masonry(),0,-.117,-2.262,4.83,.247,4.701);
  for(let i=-6;i<=6;i++) rod(tunnel,iron,[i*.296,0,-3.624],[i*.296,3.426,-3.624],.069,'metal');
  for(const y of [.841,2.151]) box(tunnel,iron,0,y,-3.611,3.927,.057,.053,'metal');
  for (let i=-2;i<=2;i++) {
    box(tunnel,stone[3],i*2.404,4.104,.166,2.403,.219,.317,'stone');
    box(tunnel,masonry(),i*2.404,4.691,.116,2.409,.981,.219);
  }
  const footing=group(tunnel,4.965,0,.12);
  box(footing,masonry(),0,2.861,0,.921,5.741,1.26);
  for(const y of [.123,1.095,3.637,4.36]) box(footing,stone[1],0,y,0,1.077,.249,1.373,'stone');
  ivy(footing,.112,4.21,.686,23,18,.677);
  const cable=group(tunnel,.012,.017,.564);
  for (let i=0;i<16;i++) {
    const u=i*.22, h=.832*Math.max(0,1-i*.157)**2;
    const next=.832*Math.max(0,1-(i+1)*.157)**2;
    rod(cable,'#98734b',[-2.19+u*.453,h,.082+u],[-2.19+(u+.22)*.453,next,u+.302],.055,'cloth');
  }
  for(const s of sides) {
    for (let i=0;i<8;i++) {
      const x=.113+s*.177+i*.111;
      rod(tunnel,'#2a2425',[x,.018,.188+i*.433],[x+.108,.02,.571+i*.433],.061,'stone');
    }
  }
}

export const fireSite=[2.973,0,.348];
function firepit(p) {
  const hearth=group(p,...fireSite);
  const rand=random(93);
  shade(hearth,0,0,3.617,2.794);
  for(let j=0;j<15;j++) {
    const a=j/15*tau;
    rock(hearth,stone[j%5],Math.sin(a)*.77,.118,Math.cos(a)*.77,.182,.104+rand()*.147,.174).rotation.y=a;
    const size=rand()*.116;
    rock(hearth,'#ff681a',Math.sin(a)*.371,.106,Math.cos(a)*.341,size+.04,.119,size,'lit');
  }
  for(let j=0;j<8;j++) {
    const piece=group(hearth,0,0,0,j*tau/8);
    cylinder(piece,bark,0,.194,.357,.093,.129,.803,'wood',9).rotation.x=-1.184;
    cylinder(piece,oak,0,.049,.731,.105,.116,.021,'wood',9).rotation.x=-1.184;
  }
  for (let j=0;j<21;j++) {
    const flame=group(hearth);
    const a=rand()*tau, r=.423*rand(),h=.381+rand()*.67;
    const fire=cylinder(flame,j%2?'#ff7513':'#ffb318',0,h*.5,0,.007,.179,h,'lit',6);
    fire.rotation.z=(rand()-.5)*.473;
    rock(flame,'#fff39a',0,.131,.003,.13,.191,.121,'lit');
    flame.position.set(Math.sin(a)*r,.159,Math.cos(a)*r);
    flame.userData.motion=t=>{
      flame.scale.y=.911+.237*Math.sin(t*6.796+j*1.793)+.106*Math.cos(t*9+j);
      flame.rotation.z=.13*Math.sin(t*3.87+j);
    };
  }
  for(const s of [-1,1]) {
    for(const v of [-1,1]) rod(hearth,bark,[s*.906,0,v*.44],[s*.907,1.676,-v*.058],.087,'wood');
    for(let j=0;j<5;j++) ring(hearth,cream,s*.906,1.41+j*.048,0,.11,.025,'cloth');
  }
  rod(hearth,iron,[-1.113,1.583,0],[1.106,1.583,0],.071,'metal');
  for(let j=0;j<4;j++) torus(hearth,iron,0,1.549-j*.067,0,.057,.014).rotation.y=j%2?1.571:0;
  torus(hearth,iron,0,1.082,0,.293,.029);
  lathe(hearth,iron,0,.696,0,[[0,0],[.197,.021],[.315,.161],[.246,.372],[.278,.408],[.231,.413],[.196,.312],[0,.316]],'metal',22);
  ring(hearth,brass,0,1.107,0,.266,.029);
  glow(hearth,0,.622,.377,2.983,'#ff922b',.98);
  glow(hearth,0,.364,.486,1.347,'#ffce45',.93);
  plume(hearth,0,1.071,0,1.326,'#ffd59a',.141);
  dust(hearth,[.018,1.557,0],[1.653,2.5,1.039],99,3.8,0xffad48);
  waver(point(hearth,-.09,.825,.227,21.5,6.263,0xff8821),.066);
}
function tent(p) {
  const tent=group(p,4.927,.002,-2.296,-.643);
  const drape='#956b50';
  for(const s of sides) {
    box(tent,drape,s*.699,1.13,0,2.701,.029,3.281,'cloth').rotation.z=-s*1.016;
    for(const z of [-1.684,1.692]) {
      rod(tent,oak,[s*1.524,.012,z],[-s*.103,2.462,z],.079,'wood');
      rod(tent,cream,[s*.119,2.19,z],[s*1.915,.018,z+.382],.019,'cloth');
      cylinder(tent,walnut,s*1.916,.113,z+.382,.041,.031,.281,'wood',7);
    }
    curtain(tent,'#966349',0,.019,1.64,s*1.381,2.275,.65);
    rod(tent,cream,[0,2.278,1.693],[s*.327,1,1.717],.021,'cloth');
    rod(tent,cream,[s*.327,1,1.717],[s*.579,.033,1.688],.019,'cloth');
    rod(tent,bark,[s*.331,.987,1.716],[s*.785,1.01,1.713],.037,'cloth');
    for (let i=0;i<5;i++) {
      box(tent,brass,s*(.196+.151*i),1.883-.27*i,1.721,.063,.061,.016,'cloth').rotation.z=.785;
    }
  }
  rod(tent,walnut,[0,2.341,-1.776],[0,2.341,1.815],.108,'wood');
  box(tent,'#384855',0,.061,.37,1.209,.12,2.216,'cloth');
  cylinder(tent,cream,0,.188,-.441,.159,.151,1.189,'cloth').rotation.z=1.571;
  basket(tent,1.561,.033,1.634);
  bowl(tent,.811,.019,1.934,1.23);
  lantern(tent,-.096,.001,1.962,.743);
  crate(p,5.51,0,1.008,1.147);
  bottle(p,5.512,.838,1.032);
  barrel(p,6.418,0,.883,.983);
  for(let j=0;j<4;j++) {
    const z=1.836+j*.185;
    cylinder(p,walnut,3.541,.104,z,.108,.113,1.836,'wood',10).rotation.z=1.571;
    cylinder(p,oak,2.611,.104,z,.09,.095,.017,'wood',10).rotation.z=1.571;
  }
}
export function bank(scene,root,overlays) {
  const camp=scene.here.id==='camp';
  const terrain=group(root);
  const rand=random(112);
  const path=surface(0,'#968c7b',.743);
  for(let j=0;j<2;j++) for(let i=-3;i<=3;i++) {
    box(terrain,path,i*4.343,-.278,-3.042+j*4.339,4.35,.547,4.347).rotation.y=i%2*Math.PI;
  }
  for(let i=0;i<93;i++) {
    const z=3.373+rand()*.872,x=(rand()-.5)*25;
    const r=.148+rand()*.483;
    if(x>-4.764 && x<-2.515) continue;
    rock(terrain,stone[i%5],x,-.206,z,r*1.073,r*.734,r*.937).rotation.y=i;
    if(i%2) for(let j=0;j<5;j++) {
      const weed=cylinder(terrain,j%2?'#4f643b':'#7f7c34',x+j*.077,.043,z,0,.046,.424+rand()*.646,'cloth',4);
      weed.rotation.z=j*.151+rand()*.692-.584;
    }
  }
  for(let i=0;i<179;i++) {
    const x=(rand()-.5)*17,z=rand()*5.923-2.73;
    const r=.019+rand()*.081;
    rock(terrain,i%2?stone[i%5]:'#5b4739',x,-.001,z,r,.004+r*.371,r*.746).rotation.y=i*17.44;
  }
  grotto(terrain);
  for(let i=0;i<13;i++){
    const x=1.055+i*.865;
    rock(terrain,stone[i%5],x,.331,-4.217,.988,.778+rand()*.837,.982);
    tree(terrain,x,.411,-4.844-rand()*2.294,31+i,1.214+rand()*.827);
  }
  for(const x of [-8.617,7.964,9.376]) tree(terrain,x,0,-.722,56+x,1.315);
  for(const x of [-4.946,-2.538,.298,5.647]) {
    cylinder(terrain,walnut,x,-.235,3.617,.122,.145,1.929,'wood',10);
    for(let j=0;j<5;j++) ring(terrain,cream,x,.348+j*.054,3.617,.118,.033,'cloth');
  }
  for(let i=0;i<12;i++) box(terrain,oak,-3.682,-.139,3.332+.227*i,2.224,.138,.219,'wood');
  barrel(terrain,-4.411,0,2.844,.76);
  crate(terrain,-5.175,0,2.252,.791);
  tent(terrain);
  batch(terrain);
  water(root,-.613);
  firepit(root);
  point(root,-4.146,1.568,-3.3,2.673,4.774,0x548ddb);
  point(root,-3.659,3.804,1.891,7.431,6.8,0x82ace7);
  point(root,4.94,2.423,-4.812,8.816,6.448,0x98b8f4);
  for (let i=0;i<4;i++) beam(root,[-6.399+i*1.193,6.39,-1.212],[-3.263+i*1.02,.01,3.683],.758,1.95,'#9bc9ff',.088);
  dust(root,[-3.214,1.191,.386],[5.856,3.581,5.233],109,2.626,0x9ec5ff);
  ring(overlays.lighting,'#ffbf59',fireSite[0],.039,fireSite[2],2.655,.021,'lit');
  const inside=scene.east==='waiting' || scene.east==='district';
  for(const z of [-2.027,3.014]) {
    box(overlays.boundary,'#9287ce',inside?4.25:0,.033,z,inside?8.5:17,.025,.033,'lit');
    if (inside) box(overlays.boundary,'#bdd3ff',-4.25,.033,z,8.5,.025,.033,'lit');
  }
  if (inside) for(let j=0;j<=16;j++) box(overlays.boundary,'#bdd3ff',0,.039,-1.92+j*.30,.054,.018,.169,'lit');
  const props=new Map();
  roadside(scene,root,props);
  const friend=camp?[.264,.027,.369]:[-4.144,.027,.961];
  return {props,friend,target:new T.Vector3(camp?1.16:-1.42,.867,.058),
    span:14.316,height:8.129,elev:.501,az:camp?-.381:-.198,
    lens:{focus:[3.138,6.762,3.689,8.734],blur:4.12,bloom:.436}};
}
