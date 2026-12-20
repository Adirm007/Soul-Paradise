// 统一画布坐标。地形、物件、人物、照明和可选图层各自绘制，坐标以脚底为准。
import { projectField, hoofprints, trailOrigin } from './field.js';
import { drawing, prepareArt, readArt, sceneSheets, frameAt, deerAction, inkAt, pace } from './atlas.js';
const width = 1536, height = 1024;
const canvas = document.querySelector('#map');
const world = document.querySelector('#world');
const pen = canvas.getContext('2d');
const sources = new Map();
let revision = 0;
let painting;
let targets = [];
let hover;
let lastScene, lastLayers;
let engine, failed=false, selectObject, moveObject, editing;
let missingEngine = false, missingArt = false;
const kitchenImage = document.querySelector('.painting img:not(#phantom)');
const phantomImage = document.querySelector('#phantom');
function assetStatus() {
  const label = document.querySelector('#assetNote');
  const flat = document.querySelector('main').dataset.render === 'flat';
  const lost = image => image.complete && !image.naturalWidth;
  const noTable = flat && lastScene?.here.id === 'kitchen' && lost(kitchenImage);
  kitchenImage.classList.toggle('unavailable', lost(kitchenImage));
  phantomImage.classList.toggle('unavailable', lost(phantomImage));
  label.textContent = noTable ? '食堂缺图，可选下方物件' :
    lastScene?.threat && lost(phantomImage) ? '手影缺图，留意追杀提示' :
    flat && missingArt ? '局部缺图，已用简图标记' :
    flat && missingEngine ? '三维资源未载入，已用简图' : '';
  label.hidden = !label.textContent;
}
for (const image of [kitchenImage,phantomImage]) image.addEventListener('error',assetStatus);
function switchRenderer(lost) {
  failed=lost;
  if (lastScene) renderMap(lastScene,lastLayers).catch(()=>{canvas.hidden=false});
}
world.addEventListener('webglcontextlost',event=>{
  event.preventDefault();
  switchRenderer(true);
});
world.addEventListener('webglcontextrestored',()=>queueMicrotask(()=>switchRenderer(false)));
function cameraTools(inside,close) {
  const name=engine.portraitName();
  for (const id of ['turnLeft','turnRight']) document.getElementById(id).hidden=!inside && !(name && close);
  const button=document.getElementById('zoom');
  button.hidden=false;
  button.setAttribute('aria-pressed',String(!!close));
  button.textContent=close?'全景':'近看';
  button.title=name && !close?'近看'+name:button.textContent;
}
export function setupView({select, move}) {
  selectObject=select; moveObject=move;
  document.querySelector('#turnLeft').onclick=()=>engine?.turn(-1);
  document.querySelector('#turnRight').onclick=()=>engine?.turn(1);
  document.querySelector('#zoom').onclick=()=>cameraTools(lastScene.interior,engine.closer());
  document.querySelector('#lookAt').onclick=()=>engine?.switchPortrait();
}
export function draft(edit) {
  editing=edit;
  if (lastScene) return renderMap(lastScene,lastLayers);
}

function load(name,retry) {
  if (!sources.has(name) || (retry && sources.get(name)===null)) {
    sources.set(name, readArt(name,sources.has(name)).catch(() => {
      sources.set(name,null);
      return null;
    }));
  }
  return sources.get(name);
}
function path(points, fill, border, lineWidth = 2) {
  pen.beginPath();
  for (const [x, y] of points) pen.lineTo(x, y);
  pen.closePath();
  if (fill) { pen.fillStyle = fill; pen.fill(); }
  if (border) { pen.strokeStyle = border; pen.lineWidth = lineWidth; pen.stroke(); }
}
function ellipse(x, y, rx, ry, fill, stroke) {
  pen.beginPath();
  pen.ellipse(x, y, rx, ry, 0, 0, 2 * Math.PI);
  pen.fillStyle = fill;
  pen.fill();
  if (stroke) { pen.lineWidth = 3; pen.strokeStyle = stroke; pen.stroke(); }
}
function glow(x, y, size, color) {
  const gradient = pen.createRadialGradient(x, y, 0, x, y, size);
  gradient.addColorStop(0, color);
  gradient.addColorStop(1, 'transparent');
  pen.save();
  pen.globalCompositeOperation = 'screen';
  pen.fillStyle = gradient;
  pen.fillRect(x - size, y - size, size * 2, size * 2);
  pen.restore();
}
function label(x, y, text, color) {
  pen.save();
  pen.font = canvas.clientWidth < 640 ? 'bold 39px "Microsoft YaHei", sans-serif' : 'bold 26px "Microsoft YaHei", sans-serif';
  pen.textAlign = 'center';
  pen.shadowBlur = 8;
  pen.shadowColor = '#000';
  pen.strokeStyle = '#0b141b';
  pen.lineWidth = 6;
  pen.strokeText(text, x, y);
  pen.fillStyle = color;
  pen.fillText(text, x, y);
  pen.restore();
}
function sprite(image, index, cols, x, y, size, alpha = 1) {
  if (!image) {
    const accent = ['#efaa6b','#9de5dc','#f1d299','#fe8751'][index];
    const cy = y - size * .32, radius = size * .27;
    ellipse(x,cy,radius,radius,'#12212c',accent);
    label(x,cy + 12,['旅','伴','摊','火'][index],accent);
    return;
  }
  const cut = image.width / cols;
  pen.save();
  pen.globalAlpha = alpha;
  const foot = cols === 3 ? [.84,.88,.92,.79,.86,.86][index] : .92;
  ellipse(x, y - size * .04, size * .35, size * .105, '#080e166b');
  pen.drawImage(image, index % cols * cut, Math.floor(index / cols) * cut, cut, cut,
    x - size / 2, y - size * foot, size, size);
  pen.restore();
}
function sideGate(scene) {
  const x=875,y=716;
  const mark=scene.gate;
  const height={press:0,lift:106,gift:73,blight:44}[mark]??67;
  const light=mark==='blight'?'#ff8560':'#8cffdf';
  pen.save();
  pen.translate(x,y);
  ellipse(0,0,116,39,'#10111bd6');
  pen.transform(1,-.37,0,1,0,0);
  pen.lineCap='round';
  pen.lineJoin='round';
  for (let i=0;i<5;i++) {
    const u=i*11,v=i*18;
    path([[u-74,v],[u+74,v],[u+85,v+11],[u-63,v+11]],'#78604c','#271a20',3);
  }
  const rail=(a,b,c,d,width,color)=>{
    pen.beginPath(); pen.moveTo(a,b); pen.lineTo(c,d);
    pen.strokeStyle=color; pen.lineWidth=width; pen.stroke();
  };
  for(const s of [-1,1]) {
    rail(79*s,0,79*s,-160,23,'#211a20');
    rail(79*s,0,79*s,-155,16,'#6e4633');
    for(const j of [15,116,146]) rail(79*s-12,-j,79*s+12,-j,6,'#c39452');
  }
  rail(-92,-148,92,-148,21,'#422e2a');
  rail(-99,-160,99,-160,5,'#c4924f');
  for(let i=-3;i<=3;i++) {
    const u=i*19;
    rail(u,-146,u,-height-28,6,'#291b22');
    rail(u,-height-41,u,-height-9,18,i%2?'#835a38':'#694630');
    ellipse(u,-height-12,4,4,'#edbb76');
    if (!mark || (mark==='gift' && Math.abs(i)>1)) continue;
    const c=(mark==='blight'?(i%2?-14:14):-i*3)+u,b=-92-height*.38;
    rail(u,-150,c,b,6,'#f0ddbd');
    rail(c,b,u,-height-23,5,'#d3b48b');
    ellipse(c,b,6,6,light,'#fff7dc');
    if (mark==='gift') ellipse(u,-height-4,5,8,'#d2ffed');
  }
  ellipse(0,-154,10,13,mark?light:'#ffce79','#9d6935');
  if (mark) glow(0,-95,130,light+'71');
  pen.restore();
  if (scene.here.id==='bridge' && scene.here.lit) targets.push({id:'gate',x,y:y-74,radius:93});
}
function bowl(x, y) {
  glow(x, y, 45, '#ffffd8a0');
  path([[x-20,y],[x-11,y+15],[x+11,y+15],[x+20,y]], '#a49579', '#312a20');
  ellipse(x, y, 20, 8, '#aa9982', '#fff3d0');
  targets.push({ id: 'bowl', x, y: y+4, radius: 36 });
}

// 简图和三维地图取同一格画稿，按鞋底定位。保留不透明区域，鼠标可以穿过空白。
function flatUnit(action,x,y,{id,right=false,back=false,step=pace.steps,scale=108,opacity=1,short='人',still}={}) {
  const frame=still??frameAt(action,step,back);
  const tile=drawing(frame);
  const flip=!still && frame.right!==right;
  const h=frame.height*scale,w=h*frame.w/frame.h;
  const px=flip?1-frame.foot:frame.foot;
  const left=x-px*w, top=y-frame.base*h;
  const cx=left+w*.5,cy=top+h*.53;
  if (!tile) {
    ellipse(cx,cy,36,36,'#12212c','#f1d299');
    label(cx,cy+12,short,'#f1d299');
    if (id) targets.push({id,x:cx,y:cy,radius:48});
    return;
  }
  pen.save();
  pen.globalAlpha=opacity;
  pen.translate(x,y);
  if (flip) pen.scale(-1,1);
  pen.drawImage(tile,-frame.foot*w,-frame.base*h,w,h);
  pen.restore();
  if (id) targets.push({id,x:cx,y:cy,hit:(u,v)=>inkAt(frame,(u-left)/w,(v-top)/h,flip)});
}
function drawResident(id,leg='wait') {
  const worker=leg==='winch'||leg==='break';
  const [x,y]=worker ? (leg==='winch'?[360,694]:[371,595]) :
    ({well:[993,562],cable:[1181,579],ridge:[441,712],camp:[1250,614]})[id];
  ellipse(x,y,54,15,'#0e141978');
  flatUnit(leg,x,y,{id:worker?'tram':'mail',right:worker||leg==='up',short:worker?'芬':'诺'});
}

function roadside(scene) {
  if (scene.encounter?.phase==='active') return;
  const id=scene.here.id;
  const dark='#2b2024',gold='#d3a765';
  function beam(x,y,u,v,thickness,color) {
    pen.beginPath();
    pen.moveTo(x,y); pen.lineTo(u,v);
    pen.lineWidth=thickness; pen.strokeStyle=color; pen.stroke();
  }
  if (scene.crew?.working) {
    const [x,y]=id==='bridge'?[655,500]:[934,366];
    const shift=scene.crew.id==='flax'?'flax':'pine';
    for(const s of [-1,1]) ellipse(x+48*s,y-14*s,41,11,'#0e141978');
    flatUnit(shift+'-pack',x+48,y-14,{id:'crew',scale:94,short:'工'});
    flatUnit(shift+'-rope',x-48,y+14,{id:'crew',scale:94,right:true,short:'工'});
  }
  if (scene.sentry) {
    ellipse(813,510,44,12,'#0e141978');
    flatUnit('sentry',813,510,{id:'sentry',scale:98,short:'守'});
  }
  if (scene.operator) drawResident(id,scene.operator.working?'winch':'break');
  if (scene.keeper) drawResident(id,scene.keeper.leg);
  if (!scene.dispatch) return;
  const [x,y]=({bridge:[283,771],street:[599,698],arch:[684,717],camp:[592,687]})[id];
  pen.save();pen.translate(x,y);
  pen.transform(1,-.26,0,1,0,0);
  ellipse(0,0,78,17,'#13131682');
  beam(-47,-23,127,-27,8,'#6a422d');
  path([[-58,-24],[-70,-64],[39,-64],[51,-22]],'#804a29',dark,4);
  for(const u of [-55,-44,-33]) beam(-61,u,39,u,4,'#c98a50');
  for(const s of [-1,1]) beam(s*32-13,-71,s*32-13,-20,6,'#56351d');
  for(const s of [-1,1]) ellipse(s*20-11,-67,18,12,s===1?'#547163':'#e3c496',dark);
  ellipse(-12,-18,23,22,'#553827','#251a1e');
  for(let i=0;i<5;i++) {
    const u=Math.sin(i*.628)*20,v=Math.cos(i*.628)*20;
    beam(-12-u,-18-v,-12+u,-18+v,3,'#c6864d');
  }
  ellipse(-12,-18,5,5,gold);
  pen.restore();
  targets.push({id:'dispatch',x:x-8,y:y-40,radius:70});
  ellipse(x+118,y-16,48,12,'#0e141978');
  flatUnit('cart',x+118,y-16,{id:'dispatch',scale:96,right:true,short:'车'});
}

function flatPost(scene,x,y,station=true) {
  pen.save();
  pen.translate(x,y);
  const gold='#f0c17a';
  ellipse(0,0,91,24,'#080e166b');
  if (station) {
    path([[-64,-6],[-64,-110],[58,-110],[60,-5]],'#923f2c',gold,4);
    path([[60,-5],[60,-110],[94,-135],[94,-34]],'#582d29','#ba884f',4);
    path([[-73,-110],[-39,-139],[104,-139],[67,-110]],'#bc8052',gold,4);
    path([[-42,-90],[40,-90],[40,-83],[-42,-83]],'#311f1c',gold,3);
    path([[-42,-65],[0,-40],[39,-65],[0,-16]],'#6e3025',gold,3);
    ellipse(0,-40,8,8,gold);
  }
  if (scene.mail?.here) {
    if (station) pen.translate(9,-124);
    path([[-51,-3],[-51,-46],[46,-46],[46,-3]],'#9f6b3f',gold,3);
    path([[-51,-46],[-25,-63],[72,-63],[46,-46]],'#dfb178',gold);
    for(const x of [-32,28]) path([[x,-46],[x+9,-46],[x+9,-1],[x,-1]],'#583125');
    path([[-18,-42],[15,-42],[15,-24],[-18,-24]],'#f2dfb8');
    ellipse(0,-30,6,6,'#c2452c');
    if(['down','ready'].includes(scene.mail.status)) {
      ellipse(11,-55,26,10,'#a5f2e7',gold); glow(11,-55,71,'#6bf3da');
    } else for(const i of [-1,0,1]) ellipse(11+i*11,-56,18,8,'transparent','#fff3ca');
  }
  pen.restore();
  targets.push({id:'mail',x,y:y-(station?73:33),radius:108});
}

// 简图直接以点线绘制山腹、吊篮和镜灯。缺失纹理时仍能从轮廓区分各站。
function winter(scene,pieces) {
  const {id,source}=scene.here, day=source==='sun', gold='#ebbc72', wood='#5d3830', ink='#1a2634';
  const beam=(a,b,c,w)=>path([a,b],null,c,w);
  const band=pen.createLinearGradient(0,0,0,height);
  band.addColorStop(0,'#0d1933'); band.addColorStop(.61,'#587990'); band.addColorStop(1,'#162231');
  pen.fillStyle=band; pen.fillRect(0,0,width,height);
  if (id==='well') {
    ellipse(768,592,912,489,day?'#ae8061':'#494250','#766860');
    for(let j=-3;j<=3;j++) {
      const x=768+260*j, y=363+j*j*26;
      pen.save(); pen.translate(x,y); pen.transform(1,j*.134,0,1,0,0);
      path([[-132,-490],[132,-490],[132,0],[-132,0]],'#493940',ink,5);
      for (let i=-2;i<=2;i++) {
        const u=i*52;
        path([[u-27,-216],[u+27,-216],[u+27,-86],[u-27,-86]],i%2?'#f7c069':'#d98644','#4d3129',6);
        path([[u-26,-310],[u+26,-310],[u+36,-195],[u-35,-195]],i%2?'#ebd5ad':j%2?'#863835':'#367273',gold,3);
        ellipse(u,-193,28,18,i%2?'#ebd5ad':j%2?'#863835':'#367273',gold);
      }
      path([[-132,-63],[132,-63],[132,0],[-132,0]],wood,'#98694b',4);
      beam([-129,-65],[129,-65],gold,11);
      glow(0,-123,157,'#ffaf4d94');
      pen.restore();
    }
    for(const r of [320,335,446]) ellipse(768,547,r,r*.46,'transparent',gold);
    for(let j=0;j<40;j++) {
      const a=j*Math.PI/20, r=j%5?393:430;
      beam([768+360*Math.sin(a),547+166*Math.cos(a)],[768+r*Math.sin(a),547+.46*r*Math.cos(a)],gold,j%5?3:9);
    }
    ellipse(768,478,163,81,'#3c3032',gold);
    path([[605,389],[931,389],[931,475],[605,475]],'#746350');
    ellipse(768,389,163,81,'#937657',gold);
    ellipse(768,389,128,58,day?'#ffdf9b':'#326273',gold);
    ellipse(768,389,71,33,'transparent',day?'#fff2c7':'#77cbbf');
    if(day) {
      path([[403,0],[763,0],[929,414],[627,413]],'#ffe29736');
      glow(768,371,441,'#ffca68df');
    }
    flatPost(scene,1191,634);
  } else {
    for(let j=0;j<11;j++) {
      const x=j*187-152, y=60+Math.sin(j*15.3)*114;
      path([[x-369,564],[x,y],[x+408,564]],'#344761','#7597aa',3);
      path([[x-369,564],[x,y],[x-71,y+193],[x+2,y+251],[x-77,560]],'#526f89');
      path([[x-152,y+207],[x,y],[x+111,y+141],[x+38,y+112],[x+24,y+182],[x-29,y+104],[x-75,y+192],[x-65,y+157]],'#b8d6e2');
    }
    path([[0,640],[1536,272],[1536,638],[0,975]],'#b6cee1','#e9f5ff',17);
    for(let j=0;j<15;j++) {
      const x=j*108,y=637-x*.243;
      for(let i=2;i>=0;i--) {
        path([[x-75+i*3,y-80+i*31],[x,y-237+i*29],[x+81,y-80+i*31]],'#193742');
        path([[x-64,y-110+i*31],[x,y-237+i*29],[x+61,y-110+i*31]],'#95bcce');
      }
    }
    if (id==='cable') {
      for(let i=0;i<18;i++) {
        const x=i*70+73,y=618-x*.22;
        path([[x,y],[x+65,y-13],[x+178,y+348],[x+111,y+361]],i%3?'#87543a':'#734231','#49312c',4);
      }
      for(const x of [344,645]) beam([x,213],[x,593],wood,36);
      beam([253,213],[723,213],wood,56); beam([247,183],[729,183],'#c2e1ec',19);
      for(const y of [0,36]) {
        beam([0,101+y],[485,239+y],ink,12); beam([485,239+y],[width,12+y],ink,12);
      }
      ellipse(495,301,95,95,wood,gold);
      for(let j=0;j<8;j++) beam([495,301],[495+86*Math.sin(j*.7854),301+86*Math.cos(j*.7854)],gold,8);
      ellipse(495,301,22,22,'#292739',gold);
      for(const x of [867,1102]) beam([x,332],[987,135],ink,11);
      path([[867,309],[1102,309],[1102,418],[867,418]],'#9b4431',gold,7);
      beam([859,308],[1113,308],'#c3e1ec',19);
      ellipse(902,286,19,33,'#ffe9a0',gold); glow(902,290,155,'#ffbc51');
      if (scene.tram) targets.push({id:'tram',x:985,y:348,radius:116});
    } else {
      for(let k=-12;k<=12;k++) {
        const x=768+k*58;
        ellipse(x,808-x*.228+21*(k%2),21,9,'#62849c');
      }
      for(const x of [305,526,860,1214]) {
        const y=636-x*.228;
        beam([x,y],[x,y-253],wood,24);
        path([[x-147,y-187],[x-93,y-220],[x+77,y-220],[x+77,y-153],[x-93,y-153]],'#774431',gold,4);
        beam([x-90,y-220],[x+79,y-220],'#c8e1eb',13);
        path([[x,y-103],[x+123,y-78],[x+179,y-103],[x+122,y-54],[x,y-78]],'#c4482b');
      }
      ellipse(883,352,83,83,'#243244',gold); ellipse(883,352,68,68,source==='beacon'?'#ffeabc':'#496571',gold);
      if (source==='beacon') {
        path([[849,352],[912,352],[535,712],[286,716]],'#ffc3664d');
        glow(883,352,393,'#ffd368');
      }
      if (scene.here.lit) targets.push({id:'mail',x:883,y:352,radius:108});
    }
    if (scene.mail?.here) flatPost(scene,485,674,false);
    for(let j=0;j<132;j++) ellipse((j*149)%width,(j*79)%height,2+j%3,2+j%3,'#e6f7ffae');
    if(!scene.here.lit) {pen.fillStyle='#010819b5';pen.fillRect(0,0,width,height);}
  }
  if(id!=='ridge') {
    const [x,y]=id==='well'?[515,571]:[1293,502];
    glow(x,y-9,300,'#f689329e');
    sprite(pieces,3,2,x,y,192);
  }
  return id==='cable' && scene.ground?[708,637]:[777,656];
}

const iso = (x, y, up = 0) => [685 + (x-y)*84, 203 + (x+y)*40 - up];
const wood = ['#604938','#634d3b','#755942','#755642','#624b39','#594133'];
const stone = ['#454952','#4b505a','#424754','#474c53','#50545c','#444750'];
const furniture = {
  counter:['木桌',67],cot:['折床',57],cupboard:['高柜',162],
  chest:['木箱',55],screen:['屏风',137],stool:['小凳',41],
  barrel:['木桶',82],basket:['果篮',33],crate:['行李箱',63],
};
function block(item,withBowl) {
  const [name,h]=furniture[item.id];
  const {bodyWidth:w,bodyDepth:d}=item;
  const cx=item.x+item.width/2,cy=item.y+item.depth/2;
  const a=item.angle*Math.PI/180,c=Math.cos(a),s=Math.sin(a);
  const local=(u,v,z=0)=>iso(cx+u*c-v*s,cy+u*s+v*c,z);
  const selected=editing?.draft?.id===item.id;
  const top=item.id==='cot'?'#678283':item.id==='screen'?'#995549':item.id==='chest'&&item.open?'#382028':'#b58250';
  const u=w*.461, v=d*.454;
  const plane=z=>[local(-u,-v,z),local(u,-v,z),local(u,v,z),local(-u,v,z)];
  const base=plane(0),lid=plane(h);
  const [x,y]=local(0,0);
  pen.save();
  if(!selected && hover===item.id) pen.globalAlpha=.64;
  path(base,'#191721',selected?'#ffe7a6':'#281f23',selected?9:4);
  for (let i=0;i<4;i++) {
    const j=(i+1)%4;
    if(base[j][0]>base[i][0]) continue;
    path([base[i],base[j],lid[j],lid[i]],i===2?'#a36a3c':'#674535','#251e21',4);
    if(i===2) path([local(-u,v,h*.72),local(u,v,h*.72)],null,'#f0c472',5);
  }
  path(lid,top,selected?'#ffd584':'#e8b56e',4);
  if(item.open) path([lid[0],lid[1],local(u,-v,h+55),local(-u,-v,h+55)],'#95552c','#fcd982',4);
  path([local(-.142,v-.161,h+3),local(.142,v-.161,h+3),local(0,v+.016,h+3)],'#ffe7b0','#452918');
  label(x,y-h-(item.open?57:22),item.open?'开箱':name,selected?'#ffdc9a':'#fff2d6');
  pen.restore();
  targets.push({id:item.id,x,y:y-h*.52,radius:Math.max(62,h*.68)});
  if(item.id==='counter' && withBowl) {
    const slot=item.slots.find(slot=>slot.id==='bowl');
    if(slot) bowl(...iso(slot.x,slot.y,h+18));
  }
}
function returnOrigin(scene) {
  const draft=editing?.draft;
  const slot=draft?.id==='chest' && draft.slots.find(s=>s.id==='returnLamp');
  return slot?[slot.x,slot.height,slot.y]:scene.returnLamp.origin;
}
function interior(scene) {
  const tones = scene.here.id === 'cellar' ? stone : wood;
  pen.fillStyle = '#0c141b';
  pen.fillRect(0, 0, width, height);
  glow(715, 517, 742, '#3a5360a6');
  path([iso(0,7),iso(9,7),iso(9,0),iso(9,0,-43),iso(9,7,-43),iso(0,7,-43)], '#2a2322', '#897154');
  for (let i = 0; i < 9; i++) {
    for (let j = 0; j < 7; j++) {
      path([iso(i,j),iso(i+1,j),iso(i+1,j+1),iso(i,j+1)],
        tones[(i*3+j*7+i*j)%tones.length], '#211f22', 2);
      for (let k = 1; k < 5; k++) {
        const v = j + k/5;
        path([iso(i+.02,v),iso(i+.96,v)], null, k === 1 ? '#ffdead20' : '#120e1530', 1);
      }
    }
  }
  for (const side of [0,1]) {
    const point = (t, z) => side ? iso(t,0,z) : iso(0,t,z);
    const limit = side ? 9 : 7;
    for (let row = 0; row < 5; row++) {
      for (let i = 0; i < limit; i++) {
        const a = row * 34;
        path([point(i,a),point(i+1,a),point(i+1,a+34),point(i,a+34)],
          side ? '#484348' : '#38343b', '#201e24', 3);
      }
    }
    for (let i = 0; i <= limit; i += 3) {
      path([point(i,0),point(i+.13,0),point(i+.13,170),point(i,170)], '#382c25','#715643');
    }
    path([point(0,170),point(limit,170)], null, '#977655', 6);
  }
  path([iso(4,0),iso(5,0),iso(5,0,140),iso(4,0,140)], '#191b21','#967b61',5);
  path([iso(4,6.2),iso(5,6.2),iso(5,7),iso(4,7)], '#813e35','#d2aa68');
  for (const [index,bed] of (scene.layout?.bedding??[]).entries()) {
    const wide=bed.facing==='north'||bed.facing==='south';
    const at=(x,y,z)=>iso(bed.x+(wide?x:y),bed.y+(wide?y:x),z);
    const piece=(u,v,h)=>[at(u,.07,h),at(v,.07,h),at(v,.93,h),at(u,.93,h)];
    path(piece(.05,1.95,5),'#f0d5a1','#332f2a',4);
    path(piece(.08,.52,15),'#fff1c6','#7c604c',3);
    path(piece(.63,1.97,11),index%2?'#a14738':'#3e7b7d','#522e26',3);
    for (const x of [.7,.8,1.83]) path(piece(x,x+.036,12),'#ffe4ac');
  }
  const chosen=editing?.draft;
  const items = (scene.layout?.items ?? []).map(p=>p.id===chosen?.id?chosen:p);
  const mark=scene.chest?.mark;
  if (mark && (chosen?.reveals??mark.exposed)) {
    const [x,y]=iso(mark.x,mark.y);
    const a=mark.angle*Math.PI/180;
    ellipse(x,y,41,20,'#382d29','#ffdfa9');
    ellipse(x,y,29,14,'#443834','#c3d7ff');
    path([[x,y],iso(mark.x-.35*Math.sin(a),mark.y+.35*Math.cos(a))],null,'#ffe2b6',5);
    targets.push({id:'mark',x,y,radius:42});
  }
  const [actorX, actorY] = iso(scene.foot[0],scene.foot[2]);
  for(const spot of editing?.spots??[]) {
    const [x,y]=iso(spot.x+spot.width/2,spot.y+spot.depth/2);
    ellipse(x,y,9,5,spot.reveals===false?'#877680':'#b8ccfa');
  }
  if(chosen) {
    const [x,y]=iso(chosen.front[0]+.5,chosen.front[1]+.5);
    ellipse(x,y,37,18,'#f4c8653b','#fee3a0');
  }
  for (const item of items.sort((a,b) => a.x+a.y-b.x-b.y)) block(item,scene.bowl==='table');
  if (scene.returnLamp) {
    const [x,h,z]=returnOrigin(scene);
    const [u,v]=iso(x,z,h*100);
    glow(u,v,235,'#ffb962cb');
    ellipse(u,v,10,10,'#fff4c7','#ffc173');
  }
  if (!scene.detail) {
    pen.fillStyle = '#07101aea';
    pen.fillRect(0, 0, width, height);
  } else glow(actorX, actorY-100, 680, scene.lampOn ? '#ce824443' : '#b8ccfa32');
  return [actorX,actorY];
}

const westDeck=[[0,650],[800,391],[800,733],[302,1024],[0,1024]];
const eastDeck=[[800,391],[1536,139],[1536,260],[800,733]];
const wholeDeck=[westDeck[0],...eastDeck,westDeck[3],westDeck[4]];
function drawLayer(scene, layers, x, y, bridge) {
  const here = scene.here;
  if (layers.boundary) {
    if (bridge && (scene.east==='district' || scene.east==='waiting')) {
      path(wholeDeck,'#789df244','#b8ccfa',4);
      label(705,565,scene.east==='waiting'?'旧街入城 · 待日出':'东桥住区','#e1e9ff');
    } else if (bridge) {
      path(westDeck,'#789df255','#b8ccfa');
      pen.setLineDash([14,9]);
      path([[800,390],[800,737]], null, '#d9e8ff', 5);
      pen.setLineDash([]);
      label(667, 527, '城内', '#e1e9ff');
      label(1160,352,scene.east==='outpost'?'前哨 · 永夜':'永夜','#f2e6cc');
    } else {
      pen.strokeStyle = here.settled ? '#b8ccfa' : '#8590ac';
      pen.lineWidth = 14;
      pen.strokeRect(0,0,width,height);
      label(1016,171,here.settled ? '聚落内' : '聚落外', '#dbe2ef');
    }
  }
  if (layers.lighting) {
    if (bridge && scene.clock >= '06:00' && scene.clock < '18:00') {
      path(scene.east==='district'?wholeDeck:westDeck,'#ffd89129','#ffdf96');
    }
    pen.save();
    if (scene.layout) {
      path([iso(0,0),iso(9,0),iso(9,7),iso(0,7)]);
      pen.clip();
    }
    if (scene.lampOn) ellipse(x, y, 173, 85, '#fadd8a3d', '#ffda87');
    if (scene.returnLamp) {
      const [u,,v]=returnOrigin(scene);
      ellipse(...iso(u,v),278,132,'#ffca721f','#ffdfaa');
    }
    pen.restore();
    if (here.id === 'camp' || here.id === 'arch') ellipse(1105,582,248,116,'#ffbf502e','#ffce7d');
    if (here.id==='cable') ellipse(1293,502,341,157,'#ffbf502e','#ffce7d');
    if (here.id==='well') {
      ellipse(515,571,341,157,'#ffbf502e','#ffce7d');
      if (here.source==='sun') ellipse(768,538,433,211,'#ffdf9027','#ffe494');
    }
    if (here.source==='beacon') ellipse(882,516,379,166,'#ffdf9027','#ffe494');
    const labelText = ({ lamp:'提灯照明', returnLamp:'回程灯照明', sun:'日照', fire:'营火照明', wisp:'光球照明',beacon:'镜灯照明' })[here.source] ?? '脚下无光';
    label(x,y+87,labelText,'#ffde95');
  }
}

// 旧街和河滩各自的透视以探索时的来路为锚。镜头放大时仍使用同一个逆变换拾取。
function flatGround(scene, origin) {
  const {tiles,pitch} = scene.ground;
  const [start,,front] = tiles[3];
  const street = scene.here.id === 'street';
  function xy([x,,z]) {
    const u=(x-start)/pitch, v=(z-front)/pitch;
    return [origin[0]+u*105+v*(street?48:24),origin[1]-u*(street?37:17)+v*76];
  }
  const [midX,midY] = xy(tiles[4]);
  const active = scene.encounter?.phase === 'active';
  const zoom = active ? 2.04 : 1;
  const dx = active ? width*.5-midX*zoom : 0, dy = active ? height*.55-midY*zoom : 0;
  projectField(scene,(x,y,z)=>{
    const [u,v]=xy([x,y,z]);
    return [(u*zoom+dx)*100/width,(v*zoom+dy)*100/height];
  });
  return {xy,zoom,dx,dy};
}
// 简图沿用平展的鳐，静止的雪粒用朝上的细尾指明流向。
function flatRay(x,y,phase) {
  const quiet=phase==='peace';
  const moon='#c9e4ff';
  if (!quiet) {
    ellipse(x,y,91,19,'#130f2e66');
    for (let i=0;i<43;i++) {
      const t=i/43, u=x-108+Math.sin(21*t)*81+138*t, v=y-19-309*t;
      if(i%6===2) path([[u-10,v+14],[u,v],[u+9,v+13]],null,moon,5);
      else path([[u,v-5],[u-5,v],[u,v+15],[u+5,v]],'#e7edffce');
    }
  }
  flatUnit('ray',x,y-121,{step:0,scale:quiet?82:99,short:'鳐',
    id:phase==='active'?undefined:quiet?'tram':'encounter'});
}

function flatSubject(scene, xy) {
  const f=scene.encounter;
  const tracks=trailOrigin(scene);
  if (tracks) {
    const [x,y]=xy(tracks);
    pen.save();
    pen.translate(x-90,y-36);
    hoofprints(pen,180,72);
    pen.restore();
    targets.push({id:'tracks',x,y,radius:91});
  }
  if (f?.form==='ray' && f.phase==='peace') flatRay(847,547,f.phase);
  if (!f || ['passed','peace'].includes(f.phase)) return;
  const at=i=>xy(scene.ground.tiles[i]);
  const [x,y]=at(f.target);
  const [u,v]=at(f.fixture.cell);
  ellipse(u-29,v,12,6,'#81552d','#f0c472');
  if (f.form==='ray') {
    path([[u-43,v],[u-43,v-80],[u-12,v-80]],null,'#251f28',9);
    path([[u-19,v-74],[u-6,v-74],[u+1,v-51],[u-27,v-51]],'#f0c472','#271528',3);
    if (f.chimed) glow(u-14,v-55,71,'#e3f3ff');
    if(f.phase!=='won') return flatRay(x,y,f.phase);
  } else label(u-29,v-16,f.fixture.name,'#ffe3ab');
  if(f.phase==='won' && !f.remains) return;
  ellipse(x,y,43,15,'#080e1670','#ffe3ab');
  if(f.phase==='won') {
    glow(x,y-33,87,'#98fbe7');
    label(x,y-28,'残魂','#b7f6ea');
    if (f.phase!=='active') targets.push({id:'encounter',x,y:y-40,radius:68});
    return;
  }
  const id=f.phase==='active'?undefined:'encounter';
  if(f.form==='deer') {
    const action=deerAction(f);
    const step=action==='deer' && !id?1:0;
    if(f.name==='照水鹿') ellipse(x,y,61,22,'#68dfd52e','#81e1e8');
    if(f.name==='叠影鹿') flatUnit(action,x-39,y-12,{scale:91,opacity:.45,step});
    flatUnit(action,x,y,{id,scale:91,step,short:'鹿'});
  } else flatUnit('arch',x,y-8,{id,scale:91,short:'拱'});
  if (id) label(x,y-193,(f.mark??'')+f.name,'#ffe3ab');
}

export function renderMap(scene,layers) {
  painting=paintMap(scene,layers);
  return painting;
}
async function paintMap(scene, layers) {
  const changed = scene.here.id !== lastScene?.here.id;
  if (changed || !scene.layout) editing=null;
  else if (editing && scene!==lastScene) {
    // 新存档快照到达时撤去旧预览。不可把上一次的箱盖状态覆盖到新布局上。
    const draft=scene.layout.items.find(item=>item.id===editing.draft.id);
    editing=draft ? {draft,spots:[]} : null;
  }
  lastScene = scene;
  lastLayers = layers;
  const id = scene.here.id;
  if (!scene.ground) projectField(scene);
  const area=document.querySelector('#areaKey'), light=document.querySelector('#lightKey');
  area.hidden=!layers.boundary;
  area.classList.toggle('wild',!scene.here.settled);
  area.textContent=scene.here.settled?'聚落内':'聚落外';
  light.hidden=!layers.lighting;
  const source=({sun:'日照',fire:'营火',beacon:'镜灯'})[scene.here.source];
  light.textContent=[source,scene.lampOn && '提灯',scene.wisp && '光球 '+scene.wisp.remaining+' 段',
    scene.returnLamp && '回程灯 '+scene.returnLamp.remaining+' 段'].filter(Boolean).join('与') || '脚下无光';
  document.querySelector('#legend').hidden=id==='kitchen'||(area.hidden && light.hidden);
  const phantom = document.querySelector('#phantom');
  phantom.toggleAttribute('hidden', !scene.threat);
  function haunt(x, y) {
    if (!scene.threat) return;
    const left = scene.threat.left;
    const size = 305 - 38 * left;
    phantom.style.width = size / width * 100 + '%';
    phantom.style.left = (x - 65 + left * 94) / width * 100 + '%';
    phantom.style.top = (y - 104 + left * 15) / height * 100 + '%';
  }
  haunt(660, 690);
  const ticket = ++revision;
  targets = [];
  delete canvas.dataset.scene;
  delete canvas.dataset.escort;
  const bridge = id === 'bridge' || id === 'street';
  const mountain = ['ridge','cable','well'].includes(id);
  const inside = scene.interior;
  const tools=document.querySelectorAll('#turnLeft,#turnRight,#zoom');
  if (changed) {
    engine?.hide(scene);
    canvas.hidden=true;
    hover=undefined;
    canvas.style.cursor='';
    for (const button of tools) button.hidden=true;
    document.querySelector('#assetNote').hidden=true;
  }
  if (!failed && !engine && !world.getContext('webgl2',{antialias:true,alpha:true})) failed=true;
  const complete=await prepareArt(sceneSheets(scene),changed);
  if (ticket!==revision) return;
  if (!failed && complete) {
    try {
      engine ??= await import('./engine.js');
      if (id==='camp'||mountain) await engine.prepareSnow();
      if (ticket !== revision) return;
      engine.bind(selectObject,moveObject);
      if (engine.render(scene,layers,editing)) {
        assetStatus();
        cameraTools(inside,engine.isClose());
        canvas.hidden=true;
        return;
      }
    } catch (error) { missingEngine=true; console.warn('三维场景未能载入，切换简图。',error); }
    failed=true;
  }
  engine?.hide();
  document.querySelector('main').dataset.render='flat';
  for (const button of tools) button.hidden=true;
  canvas.hidden = id === 'kitchen';
  missingArt = !complete;
  if (canvas.hidden) return assetStatus();
  // pieces 只取摊车和火盆。室内与背光山脊没有这两样，外景图缺失也不应提示本地缺图。
  const needsPieces=!inside && id!=='ridge';
  const [background, pieces] = await Promise.all([
    inside || mountain ? null : load(bridge ? 'bridge' : 'riverside',changed),
    needsPieces ? load('pieces',changed) : null,
  ]);
  if (ticket !== revision) return;
  missingArt ||= (!inside && !mountain && !background) || (needsPieces && !pieces);
  assetStatus();
  let actor;
  if (inside) actor = interior(scene);
  else if (mountain) actor = winter(scene,pieces);
  else {
    if (background) pen.drawImage(background, 0, 0, width, height);
    else {
      // 缺图也重绘整个画面，避免带着前一个地点的底图赶路。
      pen.fillStyle = '#0c1c29';
      pen.fillRect(0,0,width,height);
      for (let i=0;i<18;i++) ellipse((i*277)%width,(i*83)%height,112,2,'#4c8ba258');
      if (bridge) {
        path([[-30,655],[width,50],[width,521],[-30,1110]],'#364451','#978566',8);
        for (let i=0;i<16;i++) {
          const x=i*102, y=652-x*.38;
          path([[x,y],[x,y+460],[x+99,y+422],[x+99,y-37]],'#20293444','#a8bdba50');
        }
      } else path([[0,505],[620,429],[1280,185],[width,230],[width,height],[0,height]],'#304147','#59736e',6);
    }
    if (bridge) {
      if (scene.clock < '06:00' || scene.clock >= '18:00') {
        pen.fillStyle = '#09172db8'; pen.fillRect(0,0,810,height);
      } else if (scene.east==='district') {
        pen.save();
        path(eastDeck);
        pen.clip();
        pen.globalCompositeOperation='screen';
        pen.fillStyle='#f8d39270';
        pen.fillRect(800,0,width-800,height);
        pen.restore();
        glow(1335,197,665,'#ffd18566');
      }
      actor = id === 'bridge' ? [653,655] : [1020,487];
    } else {
      glow(1105,553,410,'#ec7b2d99');
      sprite(pieces,3,2,1105,582,220);
      glow(1111,525,138,'#ffaf33b0');
      actor = id === 'camp' ? [936,676] : [424,708];
      if(id==='camp') flatPost(scene,488,527);
    }
  }
  const ground = scene.ground && flatGround(scene,actor);
  const [x,y] = ground ? ground.xy(scene.ground.actor) : actor;
  const companion = [actor[0]-116,actor[1]+55];
  haunt(x, y);
  drawLayer(scene, layers, x, y, bridge);
  if (editing && inside) { canvas.dataset.scene=id; return; }
  if (bridge) {
    sideGate(scene);
    const [u,v,size]=scene.stall==='street'?[1295,410,240]:[416,652,300];
    sprite(pieces,2,2,u,v,size,hover === 'stall' ? .48 : 1);
    if (id===scene.stall && scene.here.lit && scene.encounter?.phase!=='active') {
      targets.push({id:'stall',x:u,y:v-size*.39,radius:size*.45});
      if (scene.bowl === 'table') bowl(u+4,v-size*.34);
    }
  }
  if (!inside) roadside(scene);
  if (scene.lampOn) glow(x+24,y-40,284,'#fca94dcc');
  if (scene.wisp) {
    const [u,v]=ground ? ground.xy(scene.wisp.origin) : actor;
    glow(u,v-45,260,'#55e8cd99');
    if (layers.lighting) ellipse(u,v,200,95,'#55e8cd29','#84fbe3');
    for (let i=0;i<(scene.wisp.remaining===2?9:6);i++) {
      const a=u+62*Math.cos(i*2.4), b=v+27*Math.sin(i*2.4)-20*(i%4)-22;
      glow(a,b,27,'#84fbe3');
      ellipse(a,b,4,5,'#e6ffb6');
    }
  }
  if (ground) flatSubject(scene,ground.xy);
  if (!scene.escort && scene.nightHere && (scene.encounter?.phase!=='active' || scene.encounter.ally==='night')) {
    ellipse(...companion,49,15,'#080e1670');
    flatUnit('friend',...companion,{short:'伴'});
  }
  if (scene.status === 'fallen') {
    glow(x,y,90,'#8ddbc7');
    label(x,y,'残魂','#f2e6cc');
  } else {
    ellipse(x,y,68,30,'#dab57823','#f8d796');
    flatUnit(scene.lampOn?'player-lit':'player',x,y,{right:true,back:true,short:'旅'});
  }
  if (ground?.zoom>1) {
    const {zoom,dx,dy}=ground;
    pen.drawImage(canvas,-dx/zoom,-dy/zoom,width/zoom,height/zoom,0,0,width,height);
    targets=[];
  }
  if (scene.escort) {
    // 放大以后再画援护者。图与透明取样使用同一套最终坐标，避开一号格。
    const {zoom=1,dx=0,dy=0}=ground??{};
    const u=(companion[0]-(zoom>1?30:0))*zoom+dx;
    const v=companion[1]*zoom+dy;
    ellipse(u,v,49*zoom,15*zoom,'#080e1670');
    flatUnit('guest',u,v,{id:scene.escort.id,still:scene.escort.frame,scale:108*zoom});
    canvas.dataset.escort=scene.escort.kind;
  }
  canvas.dataset.scene=id;
}

function atPoint(event) {
  const rect = canvas.getBoundingClientRect();
  const x = (event.clientX - rect.left)*width/rect.width;
  const y = (event.clientY - rect.top)*height/rect.height;
  const order=[...targets].reverse();
  const exact=order.find(item=>item.hit?item.hit(x,y):Math.hypot(x-item.x,y-item.y)<item.radius);
  if (exact || event.pointerType!=='touch') return exact?.id;
  // 窄屏下只为空出的触点补到 44px，优先选最近一人。
  let best=22,id;
  for(const item of order) if(item.hit) {
    const d=Math.max(Math.abs(x-item.x)*rect.width/width,Math.abs(y-item.y)*rect.height/height);
    if(d<=best) { id=item.id;best=d; }
  }
  return id;
}
// 点灯或移位时菜单先更新，图集可能还在解码。等同一次绘制完成再拾取，
// 期间换地点、读档或切换渲染器就丢弃旧点击，避免命中上一幕的对象。
function afterPaint(handle) {
  return async event=>{
    const ticket=revision;
    const target=event.currentTarget;
    try { await painting; } catch { return; }
    if (revision===ticket && !target.hidden && target.dataset.scene===lastScene?.here.id) handle(event);
  };
}
export function onObject(pick) {
  world.onclick=afterPaint(event=>engine?.pick(event));
  canvas.onclick = afterPaint(event => {
    if(editing) {
      const rect=canvas.getBoundingClientRect();
      const dx=((event.clientX-rect.left)*width/rect.width-685)/84;
      const dy=((event.clientY-rect.top)*height/rect.height-203)/40;
      moveObject?.((dy+dx)*.5,(dy-dx)*.5);
      return;
    }
    const item=atPoint(event);
    if(item) (selectObject??pick)(item);
  });
  function point(next) {
    if (next === hover) return;
    hover = next;
    canvas.style.cursor = hover ? 'pointer' : '';
    if (lastScene) void renderMap(lastScene, lastLayers);
  }
  canvas.onpointermove = event => { if (!editing && event.pointerType === 'mouse') point(atPoint(event)); };
  canvas.onpointerleave = () => point(undefined);
}
