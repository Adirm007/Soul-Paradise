import * as T from './three.module.js';
import { box, group, cylinder, torus, rod, ring, orb, rock, lathe, shade, surface, point, glow, random, batch } from './materials.js';
import { iron, oak, bark, walnut, cream, brass, gilt, lantern, basket, barrel } from './models.js';
import { beam, plume, dust, waver } from './atmosphere.js';
import { fireSite } from './outside.js';
import { figure } from './figures.js';
import { updraft } from './ray.js';
import { pace } from './atlas.js';

const snow='#e2f4ff', shadow='#7a96ae', slate='#435770', fir='#1c4248', dye='#cf4931';
const tau=2*Math.PI, sides=[-1,1];
const deckFire=[2.205,-.351], wellFire=[-2.267,.552];
const timber=(p,c,x,y,z,w,h,d)=>box(p,c,x,y,z,w,h,d,'wood');
const beamwood=(p,c,a,b,w)=>rod(p,c,a,b,w,'wood');
const brasswork=(p,x,y,z,w,h,d)=>box(p,brass,x,y,z,w,h,d,'metal');

function dispatch(p,x,y,z,returning=false) {
  const bag=group(p,x,y,z);
  box(bag,'#b48049',0,.176,0,.74,.35,.48,'cloth');
  box(bag,cream,0,.327,0,.753,.067,.508,'cloth');
  for (const s of sides) box(bag,bark,s*.218,.185,0,.063,.368,.536,'wood');
  box(bag,cream,0,.225,.259,.238,.135,.013,'cloth').rotation.z=.185;
  orb(bag,dye,.023,.228,.267,.038,.037,.012,'glaze');
  if (returning) {
    torus(bag,brass,0,.361,0,.162,.021).rotation.x=Math.PI/2;
    cylinder(bag,'#a3efee',0,.367,0,.147,.147,.016,'lit',24);
    glow(bag,0,.408,0,.64,'#7fefec');
  } else for(let i=-1;i<=1;i++) ring(bag,cream,i*.083,.386,0,.12,.041,'cloth');
}

// 每一处都能认出同样的铜封和红漆。箱顶只在亲眼看到货物时才加上行李。
export function postbox(scene,root,props,x,z) {
  const p=group(root,x,0,z,-.26);
  shade(p,0,0,2.04,1.23);
  for (const s of sides) for (const d of sides) timber(p,bark,s*.33,.24,d*.204,.097,.48,.09);
  timber(p,oak,0,.45,0,.965,.092,.62);
  box(p,dye,0,.793,0,.89,.638,.554,'wood');
  for(const y of [.51,1.077]) brasswork(p,0,y,0,.932,.069,.583);
  for(const s of sides) brasswork(p,s*.39,.79,0,.041,.522,.575);
  box(p,bark,0,.895,.282,.475,.071,.021);
  brasswork(p,0,.955,.309,.543,.035,.133);
  for (const s of sides) rod(p,gilt,[0,.643,.296],[s*.22,.784,.296],.024,'metal');
  orb(p,gilt,0,.662,.308,.057,.061,.035,'metal');
  timber(p,walnut,0,1.133,0,1.037,.077,.689);
  if(scene.mail?.here) dispatch(p,0,1.175,0,['down','ready'].includes(scene.mail.status));
  else {
    box(p,cream,-.125,1.178,0,.382,.014,.24,'cloth').rotation.y=-.28;
    orb(p,dye,-.125,1.19,0,.045,.02,.049,'glaze');
  }
  if (scene.here.id==='camp') {
    lantern(p,-.747,.007,.023,.784);
    point(p,-.634,.73,.44,1.76,2.75);
  }
  batch(p);
  p.userData.pick='mail';
  props.set('mail',p);
}

// 雪花依据自己的下落速度和风向循环。关闭动态效果时保留第一帧的分布。
function flurry(p,count,scale,speed) {
  const rand=random(count);
  const positions=new Float32Array(count*3), origins=new Float32Array(count*4);
  for(let i=0;i<count;i++) origins.set([rand()*20,rand()*11,rand()*14-8,.67+rand()*.69],i*4);
  const geo=new T.BufferGeometry(), attr=new T.BufferAttribute(positions,3);
  geo.setAttribute('position',attr);
  const mat=new T.PointsMaterial({color:0xd8efff,transparent:true,opacity:.68,sizeAttenuation:false,depthWrite:false});
  const flakes=new T.Points(geo,mat);
  flakes.userData.temporary=true;
  flakes.userData.pixels=scale;
  flakes.userData.motion=t=>{
    for (let i=0;i<count;i++) {
      const drift=t*speed*origins[i*4+3];
      positions[i*3]=(origins[i*4]+drift*.43)%20-10+.23*Math.cos(i+t);
      positions[i*3+1]=8-(origins[i*4+1]+drift)%11;
      positions[i*3+2]=origins[i*4+2]+.16*Math.sin(i+t*.74);
    }
    attr.needsUpdate=true;
  };
  flakes.userData.motion(0);
  p.add(flakes);
}

function spruce(p,x,y,z,size,seed) {
  const trunk=group(p,x,y,z,seed);
  trunk.scale.setScalar(size);
  cylinder(trunk,bark,0,.637,0,.061,.115,1.27,'wood',8);
  for(let j=0;j<4;j++) {
    const r=.8-j*.157, lift=.95+j*.49;
    const tier=group(trunk,0,lift,0,seed+j*.63);
    cylinder(tier,fir,0,0,0,0,r,1.184,'rock',8);
    cylinder(tier,snow,0,.107,0,0,r*.913,1.084,'rock',8);
    for(let i=0;i<6;i++) {
      const a=i*tau/6+j, spread=.71+.077*Math.sin(seed+i*9+j);
      const branch=group(tier,0,-.312+.043*Math.cos(i*19),0,a);
      rock(branch,fir,0,-.078,r*spread,r*.367,.116,r*.488).rotation.x=.284;
      rock(branch,snow,0,.02,r*spread,r*.342,.137,r*.444).rotation.x=.314;
    }
  }
}

function crags(p,platform) {
  const rand=random(347);
  for (let i=0;i<25;i++) {
    const x=i*1.55-18,z=-7.4-rand()*6.7;
    const peak=group(p,x,-6.33,z,rand()*tau);
    const h=3.74+rand()*5.3,r=1.36+rand()*2.63;
    peak.rotation.z=(rand()-.5)*.39;
    cylinder(peak,i%2?shadow:slate,0,h*.5,0,0,r,h,'rock',6);
    cylinder(peak,snow,0,h*.819,0,0,r*.384,h*.385,'rock',6);
    rock(peak,slate,r*.233,h*.37,0,r*.773,h*.426,r*.675).rotation.z=-.226;
  }
  for(let i=0;i<34;i++) {
    const x=i*.867-13,z=-3.8-rand()*4.3;
    if (platform && x>1 && x<8) continue;
    spruce(p,x,-3.25+rand(),z,.49+rand()*.818,i);
  }
  for(let i=0;i<16;i++) {
    const x=i*1.98-13;
    rock(p,slate,x,-6.32,-5,2.16,3.6,3.87);
  }
}

function iceShelf(p,platform=false) {
  const rand=random(185);
  const bed='#adc3d0';
  for(let i=-2;i<=2;i++) {
    const x=i*3.172;
    box(p,bed,x,-.23,.497,3.176,.456,5.67,'stone');
    for (const d of sides) {
      for(let j=-2;j<=2;j++) {
        const z=d*(2.87+rand()*.48)+.54,u=x+j*.692;
        rock(p,slate,u,-1.82,z,.75+rand()*.64,1.99,.63+rand()*.6);
        // 积雪垂在平台外沿。靠近格子的这一段不要穿过木板或遮住第七至九格。
        const lip=platform && Math.abs(u)<4.85;
        rock(p,snow,u,lip?-.47:-.22,z+(lip?d*.77:0),.906,.24+rand()*.37,.72+rand()*.443).rotation.y=j;
        const ice=.722+rand()*1.73;
        cylinder(p,shadow,u,-.23-ice*.5,z+d*.621,.074,.011,ice,'glaze',5);
      }
    }
  }
  for (let i=0;i<88;i++) {
    const u=rand()*15.92-8,v=rand()*5.8-2.4,r=.042+rand()*.138;
    if (Math.abs(v-.65)>1.27 && !(platform && Math.abs(u)<4.55))
      rock(p,i%5?snow:slate,u,-.003,v,r,r*.651,r*.89);
  }
  for (let i=-7;i<=7;i++) {
    const u=i*.834,v=1.1+.34*Math.sin(i*.63);
    if (!platform || Math.abs(i)>5) {
      for (const s of sides) orb(p,shadow,u+s*.192,.001,v+s*.124,.159,.011,.071,'stone').rotation.y=-s*.091;
    }
  }
  for (const s of sides) {
    for (let i=0;i<6;i++) {
      const u=s*(4.89+rand()*3.38),v=rand()*2.65-2.54;
      spruce(p,u,0,v,1+rand()*.7,i);
    }
    spruce(p,s*6.807,-.4,2.987,1.317,7);
  }
}

function bell(p,x,y,z,size=1) {
  const b=group(p,x,y,z);
  b.scale.setScalar(size);
  torus(b,iron,0,.37,0,.111,.028);
  lathe(b,brass,0,-.216,0,[[.297,0],[.344,.029],[.318,.073],[.233,.135],[.177,.432],[.139,.487],[0,.51]],'metal');
  for (const h of [.117,.152]) ring(b,gilt,0,h,0,.197,.016);
  orb(b,brass,0,-.273,0,.085,.095,.085,'metal');
}

function marker(p,x,z,yaw,lit=false,main=false) {
  const mast=group(p,x,0,z,yaw);
  shade(mast,0,0,1.75,1.193);
  const h=main?2.74:1.91;
  timber(mast,bark,0,h*.5,0,.169,h,.191);
  box(mast,snow,0,h+.026,0,.23,.094,.227);
  for(const s of sides) beamwood(mast,walnut,[s*.49,.06,0],[0,.86,0],.125);
  for(let i=0;i<4;i++) ring(mast,cream,0,h-.88-i*.054,0,.131,.032,'cloth');
  const sign=group(mast,0,h-.52,.181);
  sign.rotation.z=.059;
  timber(sign,oak,-.196,0,0,1.699,.346,.116);
  box(sign,snow,-.194,.196,0,1.726,.078,.121);
  for (const s of sides) rod(sign,cream,[-.911,0,.071],[-.696,s*.104,.071],.041,'cloth');
  for(let j=0;j<3;j++) box(sign,cream,-.514+.226*j,0,.073,.131,.038,.018,'cloth');
  for(let i=0;i<2;i++) {
    const scarf=group(mast,.122,h-(main?1.673:.851),.138,i*.127);
    if(main) scarf.rotation.y=2.9;
    rod(scarf,dye,[0,0,0],[.814,-.14-.154*i,0],.108,'cloth');
    rod(scarf,dye,[.814,-.14-.154*i,0],[1.427-.23*i,-.091-.383*i,.143],.097,'cloth');
  }
  if(!main) return;
  timber(mast,walnut,0,h-.141,0,2.445,.125,.125);
  box(mast,snow,0,h-.03,0,2.494,.105,.169);
  bell(mast,-1.025,h-.587,0,.786);
  const eye=group(mast,.88,h-.884,.032,.054);
  torus(eye,iron,0,0,0,.548,.107);
  for(const r of [.457,.624]) torus(eye,brass,0,0,.081,r,.024);
  for (let i=0;i<12;i++) {
    const d=group(eye);
    d.rotation.z=tau*i/12;
    brasswork(d,0,.641,0,.049,i%3?.136:.28,.095);
  }
  if (!lit) return;
  orb(eye,'#ffe2a0',0,0,0,.452,.452,.124,'lit');
  torus(eye,'#fff9e8',0,0,.093,.368,.036,'lit');
  glow(eye,0,.026,.18,4.03,'#f9af48',.94);
  beam(eye,[0,0,.1],[-1.65,-1.83,2.066],.663,3.91,'#ffcb68',.41);
  point(eye,-.381,-.1,.636,15.39,6.91);
  dust(eye,[-.9,-1,1.41],[2.487,1.88,2.355],67,3.9);
}

function ridge(root,land,scene,props,overlays) {
  const lit=scene.here.source==='beacon';
  for(const x of [-4.762,-2.876,3.34,5.257]) marker(land,x,-1.361+.22*x,x*.143-.19);
  const lamp=group(root,1.025,0,-.466);
  marker(lamp,0,0,-.46,lit,true);
  if (scene.mail?.here) dispatch(lamp,1.183,.018,1.078,scene.mail.status==='down');
  if (lit) for(let i=-7;i<=0;i++) {
    const u=x=>[x*.834,.016,1.101+.34*Math.sin(x*.63)];
    rod(land,'#ffdc83',u(i),u(i+1),.018,'lit');
  }
  batch(lamp);
  if (scene.here.lit) { lamp.userData.pick='mail'; props.set('mail',lamp); }
  if (lit) ring(overlays.lighting,'#fbd174',.97,.068,.58,2.74,.026,'lit');
  for (const x of [-4.84,-3.89,3.28]) {
    const sled=group(land,x,0,2.716,-.143);
    rock(sled,slate,0,.172,0,.817,.732,.61);
    rock(sled,snow,0,.597,0,.721,.378,.531);
  }
}

function brazier(p,x,z) {
  const fire=group(p,x,0,z);
  fire.name='火盆';
  shade(fire,0,0,2.34,1.68);
  cylinder(fire,slate,0,.133,0,.552,.661,.266,'stone',8);
  cylinder(fire,iron,0,.389,0,.638,.369,.294,'metal',12);
  ring(fire,brass,0,.523,0,.619,.043);
  cylinder(fire,'#fc722f',0,.536,0,.537,.442,.032,'lit',12);
  for(let i=0;i<11;i++) {
    const coal=group(fire,0,.542,0,i*2.393);
    cylinder(coal,bark,0,.067,.217,.065,.081,.743,'wood',7).rotation.z=1.278;
    const h=.318+.098*(i%5);
    cylinder(coal,i%2?'#ffa433':'#ffe597',.045,h*.443,.23,0,.116,h,'lit',7).rotation.z=.32;
  }
  waver(point(fire,0,1.17,.027,11.693,5.623,0xff9234));
  glow(fire,0,.941,.23,3.21,'#ff8e29',.955);
  dust(fire,[0,1.56,0],[.761,1.89,.646],47,3.34,0xffad47);
  plume(fire,0,1.12,0,1.543,'#e3d8b7',.088,6);
}

function pulley(p,x,y,z,r) {
  const wheel=group(p,x,y,z);
  torus(wheel,bark,0,0,0,r,.104,'wood');
  torus(wheel,brass,0,0,.072,r,.031);
  cylinder(wheel,iron,0,0,0,.147,.147,.33,'metal').rotation.x=Math.PI/2;
  for (let i=0;i<8;i++) {
    const a=i*tau/8;
    beamwood(wheel,oak,[0,0,0],[r*Math.cos(a),r*Math.sin(a),0],.081);
    orb(wheel,gilt,r*Math.cos(a),r*Math.sin(a),.092,.043,.043,.041,'metal');
  }
}

function cable(root,land,scene,props,overlays) {
  for(let i=-12;i<=12;i++) {
    const x=i*.351;
    box(land,i%4===0?walnut:oak,x,-.036,.503,.341,.094,5.817,'wood');
    for(const z of [-1.923,2.79]) cylinder(land,iron,x,.016,z,.029,.026,.019,'metal',6);
  }
  for (const z of [-1.857,2.878]) {
    for(let i=-2;i<=2;i++) {
      if(z>0 && !i) continue;
      timber(land,bark,i*1.91,.37,z,.143,.748,.143);
      box(land,snow,i*1.91,.766,z,.197,.061,.2);
      if(i<2 && (z<0 || i!==-1)) {
        const x=i*1.91;
        rod(land,cream,[x,.579,z],[x+.955,.431,z],.046,'cloth');
        rod(land,cream,[x+.955,.431,z],[x+1.91,.579,z],.046,'cloth');
      }
    }
  }
  const frame=group(land,-1.629,.012,-.984);
  for (const d of sides) {
    timber(frame,walnut,d*1.05,1.968,0,.253,3.936,.333);
    beamwood(frame,bark,[d*1.05,.06,.928],[d*1.05,1.81,0],.14);
    beamwood(frame,oak,[d*1.05,2.518,0],[d*.35,3.489,0],.161);
    for(const y of [.319,2.213,3.74]) brasswork(frame,d*1.05,y,0,.293,.131,.373);
  }
  timber(frame,bark,0,3.596,0,3.754,.24,.439);
  box(frame,snow,0,3.765,0,3.817,.139,.472);
  pulley(frame,0,2.923,.278,.712);
  bell(frame,-1.56,2.932,0,1.191);
  bell(frame,1.52,3.011,0,.912);
  barrel(frame,-1.815,0,.793,.968);
  barrel(frame,-2.165,0,1.609,.844);
  for(let i=0;i<5;i++) ring(frame,cream,-.195,.081+i*.063,.044,.516,.065,'cloth');
  for (const z of [-1.26,-.526]) {
    const path=[[-16,6.92,z+1.88],[-6,4.038,z+.627],[-1.639,3.416,z],[3.044,3.777,z-1.541],[6.631,4.644,z-2.716],[16,7.88,z-5.697]];
    for(let i=1;i<path.length;i++) rod(land,iron,path[i-1],path[i],.067,'metal');
  }
  // 两个悬点与前后承索重合，吊篮在断崖外。
  const cage=group(scene.tram?root:land,3.044,1.013,-2.434,-.068);
  for(const s of sides) {
    for(const d of sides) {
      timber(cage,bark,s*.784,.458,d*.443,.087,.89,.087);
      rod(cage,iron,[s*.784,.869,d*.443],[0,2.763,d*.366],.047,'metal');
    }
    for(let i=0;i<4;i++) timber(cage,i===2?dye:walnut,0,.113+i*.186,s*.443,1.653,.153,.094);
  }
  timber(cage,oak,0,0,0,1.728,.135,1.034);
  box(cage,snow,0,.798,0,1.716,.088,1.021);
  barrel(cage,.317,.08,0,.819);
  lantern(cage,-.693,.837,0,.798);
  point(cage,-.52,1.164,.36,2.354,3.27);
  if (scene.tram) {
    batch(cage);
    cage.userData.pick='tram';
    props.set('cage',cage);
  }
  brazier(land,...deckFire);
  ring(overlays.lighting,'#ffbf59',deckFire[0],.062,deckFire[1],2.746,.022,'lit');
  if (scene.mail?.here) {
    const packageBox=group(root,-1.683,.021,1.563,-.354);
    dispatch(packageBox,0,0,0,scene.mail.status==='down');
    batch(packageBox);
    packageBox.userData.pick='mail'; props.set('mail',packageBox);
  }
}

function house(parent,angle,index) {
  const row=group(parent,0,0,0,angle), shop=group(row,0,0,-5.89);
  const stone=surface(2,'#968477');
  box(shop,stone,0,2.323,-.657,3.568,4.648,2.07);
  for(const s of sides) {
    timber(shop,walnut,s*1.445,2.187,.47,.218,4.356,.191);
    box(shop,stone,s*1.442,.23,.473,.421,.46,.389);
    box(shop,stone,s*1.442,2.059,.473,.361,.18,.343);
    for (let i=0;i<7;i++) {
      const a=s*(i+.5)*Math.PI/14;
      const stoneBlock=box(shop,stone,1.404*Math.sin(a),2.211+1.404*Math.cos(a),.473,.323,.267,.247);
      stoneBlock.rotation.z=-a;
    }
    const shutter=group(shop,s*.726,1.883,.411);
    timber(shutter,oak,0,0,0,.88,1.368,.087);
    box(shutter,index%2?'#edb572':'#fed289',0,0,.056,.742,1.182,.033,'lit');
    for (let j=-1;j<=1;j++) timber(shutter,bark,j*.204,0,.087,.035,1.219,.04);
    for (const j of sides) timber(shutter,bark,0,j*.212,.092,.777,.036,.042);
    glow(shutter,0,0,.192,1.918,'#ffb86b',.311);
  }
  box(shop,stone,0,3.988,.583,3.354,.222,.544);
  box(shop,snow,0,4.189,.618,3.454,.192,.692);
  for(let i=-4;i<=4;i++) {
    const x=i*.339,c=i%4===0?cream:index%2?'#a63731':'#2f7371';
    box(shop,c,x,2.871,1.051,.34,.046,1.41,'cloth').rotation.x=.329;
    box(shop,c,x,2.509,1.726,.34,.284,.048,'cloth');
    orb(shop,c,x,2.374,1.722,.171,.139,.034,'cloth');
    brasswork(shop,x,2.469,1.762,.336,.023,.024);
  }
  for (const s of sides) {
    timber(shop,bark,s*1.443,1.317,1.653,.091,2.634,.115);
    beamwood(shop,oak,[s*1.443,1.975,1.653],[s*1.113,2.581,1.653],.087);
    timber(shop,walnut,s*1.113,.446,1.24,.139,.884,.134);
  }
  timber(shop,oak,0,.901,1.239,2.717,.109,.861);
  lantern(shop,-1.143,.971,1.342,.736);
  basket(shop,.73,.964,1.229,.834);
  for(let j=0;j<4;j++) orb(shop,j%2?'#e69140':'#bf3923',.617+j*.095,1.237,1.21+.054*(j%2),.117,.121,.115,'glaze');
  if(index%2) {
    barrel(shop,-1.045,.046,2.062,.91);
    barrel(shop,-.309,.046,2.015,.699);
    plume(shop,-1.099,1.217,1.369,1.32,'#fbe5c5',.108,5);
  } else {
    for(const s of sides) for(const d of sides) timber(shop,walnut,s*.213,.231,2.127+d*.182,.083,.46,.089);
    timber(shop,oak,0,.469,2.127,.568,.074,.557);
  }
}

function market(root,land,scene,props,overlays) {
  const sun=scene.here.source==='sun';
  const flagstone=surface(0,'#d1c3aa');
  const rand=random(326);
  for(let i=-6;i<=6;i++) for(let j=-5;j<=5;j++) {
    box(land,flagstone,i*1.168,-.284,j*1.168,1.16,.566,1.16).rotation.y=(i+j)*Math.PI/2;
  }
  for(let i=-9;i<=9;i++) {
    const x=i*1.171;
    rock(land,i%2?slate:shadow,x,1.65,-7.11+rand(),2.17,3.91+rand()*2.7,1.992);
    rock(land,slate,x,-2.33,5.53,1.61,2.68,1.96);
    if (Math.abs(i)>5) for(let j=-4;j<4;j++) {
      const y=rand()*.623;
      rock(land,slate,x,y-1.136,j*1.126,1.546,2.426,1.228);
      rock(land,snow,x,y+.659,j*1.126,1.372,.781,1.277);
    }
  }
  for(let i=-3;i<=3;i++) house(land,i*.515,i+4);
  for (const r of [2.221,2.322,3.518,3.701]) ring(land,brass,0,.013,0,r,.022);
  for(let i=0;i<48;i++) {
    const ray=group(land,0,0,0,i*tau/48);
    brasswork(ray,0,.013,2.682,i%4?.041:.097,.024,i%4?.407:1.077);
    if(i%4===0) {
      box(ray,'#4e8788',0,.018,3.233,.206,.023,.206,'glaze').rotation.y=.785;
      for(const s of sides) rod(ray,brass,[s*.121,.018,3.288],[0,.018,3.523],.035,'metal');
    }
  }
  const basin=group(land,0,.023,-.863);
  shade(basin,0,0,3.414,3.414,.026);
  cylinder(basin,flagstone,0,.079,0,1.158,1.167,.158,'stone',24);
  cylinder(basin,slate,0,.342,0,.924,.927,.412,'stone',24);
  for (let i=0;i<16;i++) {
    const tile=group(basin,0,0,0,i*tau/16);
    box(tile,flagstone,0,.388,.92,.396,.439,.213);
    box(tile,flagstone,0,.655,.925,.428,.15,.347);
    brasswork(tile,0,.426,1.037,.068,.153,.023);
  }
  ring(basin,brass,0,.7,0,1.091,.046);
  ring(basin,gilt,0,.721,0,.756,.031);
  cylinder(basin,sun?'#f8ce7f':'#44747c',0,.614,0,.77,.77,.061,sun?'lit':'glaze',32);
  for(const r of [.294,.587]) ring(basin,sun?'#fff2ac':'#69afb3',0,.654,0,r,.018,'lit');
  if (sun) {
    for (let j=-3;j<=3;j++) beam(root,[-3.061+j*.585,8,-1.483+j*.173],[.133+j*.667,.042,-.736+j*.174],.731,1.713,'#ffdc83',j%2?.213:.345);
    glow(root,-.049,.863,-.886,4.938,'#ffd078',.739);
    dust(root,[0,1.893,-.663],[4.399,4.884,3.125],136,3.632,0xffe89e);
    ring(overlays.lighting,'#ffe993',0,.069,0,3.508,.027,'lit');
  }
  brazier(land,...wellFire);
  ring(overlays.lighting,'#ffbf59',wellFire[0],.066,wellFire[1],2.847,.027,'lit');
  ring(overlays.boundary,'#bdd3ff',0,.063,0,4.098,.029,'lit');
  postbox(scene,root,props,2.513,1.204);
  for(const s of sides) point(root,s*3.376,1.768,-2.796,sun?3.84:8.17,4.863,0xffb85b);
}

export function postman(scene,root,props,previous,entering) {
  const {leg='wait',id}=scene.keeper;
  // 鞋底对齐各站地面。下山朝西，上山朝东，洗灯罩对着井沿，手朝着火塘。
  const spots={well:[1.771,.002,-.283],cable:[3.323,.012,1.264],ridge:[-2.66,.002,.88],
    camp:[fireSite[0]+1.42,0,fireSite[2]+.81]};
  // 新到一个可见站点才走最后几步。照度变化续播当前帧，重载存档直接站定。
  const frame=entering?0:previous?.leg===leg?previous.frame:pace.steps;
  const actor=figure(root,leg,scene.keeper.name,{step:frame});
  actor.position.set(...spots[scene.here.id]);
  actor.rotation.y={wait:-.79,wash:-1.88,down:-1.25,stop:Math.atan2(-1.42,-.81),up:1.23}[leg];
  // 让返程的视线从鳐的两侧穿过，烘手时避开吊锅两边的立柱。
  actor.userData.portrait={wait:-.23,wash:-.51,down:-.61,stop:-1.67,up:.78}[leg];
  // 绕过酒瓶和帐篷时抬高镜头，保留两只手和白毛衣摆。火塘正面仍从锅架下望过去。
  if (leg==='stop') actor.userData.elevations=[.358,.485,.79,.765];
  const contact=shade(actor.userData.body,0,0,1.06,.8,-.021);
  contact.raycast=()=>{};
  Object.assign(actor.userData,{pick:'mail',portraitName:scene.keeper.name,eye:leg==='stop'?.65:.83});
  props.set(id,actor);
  return actor;
}

function liftCrew(root,scene,props) {
  const {id,working,name}=scene.operator;
  const actor=figure(root,working?'winch':'break',name);
  // 收班坐在井台西北沿。旧坐标落在火盆内，绕到背面时凳子会穿过炉壁。
  const [x,z,yaw]=working?[-3.19,1.946,.66]:[-1.92,-1.53,.81];
  actor.position.set(x,working?.013:.003,z);
  actor.rotation.y=yaw;
  if (working) {
    // 站台的绞盘底座固定在地上。拉杆和手在同一张画稿内。
    const station=group(root,x,.013,z,yaw);
    timber(station,oak,0,.185,.34,.29,.37,.26);
    brasswork(station,0,.39,.34,.27,.064,.23);
    ring(station,brass,0,.059,.34,.18,.018);
    batch(station);
  }
  shade(actor,0,0,1.01,1.129).raycast=()=>{};
  Object.assign(actor.userData,{portrait:working?-.32:.41,portraitName:name,
    activity:working?'操作绞车':'在井边暖手',eye:working?.81:.61,pick:'tram'});
  props.set(id,actor);
}

function cableRay(scene,root,props) {
  const {phase,target}=scene.encounter;
  const quiet=phase==='peace';
  if (!quiet) updraft(root);
  const actor=figure(root,'ray','听铃鳐',{lift:1.46});
  if (quiet) {
    actor.position.set(2.038,1.121,-1.294);
    actor.rotation.y=-.72;
    actor.scale.setScalar(.85);
  } else {
    actor.position.set(...scene.ground.tiles[target]);
    actor.rotation.y=-.53;
    const shadeSpot=shade(root,actor.position.x,actor.position.z,2.46,1.27,.03);
    shadeSpot.raycast=()=>{};
  }
  Object.assign(actor.userData,{portrait:actor.rotation.y+.32,portraitName:'听铃鳐',
    activity:quiet?'牵着吊篮':'逆雪游动',eye:quiet?1.22:1.46,
    pick:quiet?'tram':'encounter',ray:true});
  props.set('ray',actor);
}

export function alpine(scene,root,overlays) {
  const land=group(root), props=new Map();
  const well=scene.here.id==='well', platform=scene.here.id==='cable';
  if (well) market(root,land,scene,props,overlays);
  else {
    crags(land,platform);
    iceShelf(land,platform);
    if(platform) cable(root,land,scene,props,overlays);
    else ridge(root,land,scene,props,overlays);
    for (const z of [-2.149,3.079]) box(overlays.boundary,'#af98ee',0,.061,z,16,.02,.044,'lit');
    flurry(root,223,1.86,.79);
    flurry(root,89,2.914,1.157);
    for(const s of sides) point(root,s*3.834,3.446,-2.281,6.924,7.94,0x8ac9ff);
  }
  batch(land);
  if (scene.operator && scene.encounter?.phase!=='active') liftCrew(root,scene,props);
  if (platform && scene.encounter && !['passed','won'].includes(scene.encounter.phase)) cableRay(scene,root,props);
  // 探索时让同伴站在前沿，避开西面的值班工人。对峙时由九格决定援护位。
  const friend=platform && scene.ground ? [-.356,.035,2.394]:[-1.058,.037,1.358];
  return {props,friend,target:new T.Vector3(0,platform?1.15:.866,.035),
    span:well?12.68:13.719,height:well?8.289:8.168,elev:well?.579:.484,az:well?-.191:-.326,
    lens:{focus:[3.144,6.739,4.139,8.767],blur:4.124,bloom:well?.352:.436}};
}
