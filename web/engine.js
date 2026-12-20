import * as T from './three.module.js';
import { sky, release, shade, group, point, ring, glow, orb } from './materials.js';
import { room, guide, reveal, lampArc } from './rooms.js';
import { positionFurniture } from './models.js';
import { kitchen } from './kitchen.js';
import { createLens } from './lens.js';
import { street, bank } from './outside.js';
import { projectField } from './field.js';
import { figure, releaseFigures } from './figures.js';
import { sceneSheets } from './atlas.js';
import { visitors } from './visitors.js';

const canvas=document.getElementById('world');
const root=document.querySelector('main');
const phantom=document.getElementById('phantom');
const bearing=document.getElementById('bearing');
const cutaway=document.getElementById('cutaway');
const portraitNote=document.getElementById('portraitNote');
const camera=new T.OrthographicCamera(-6,6,4,-4,.05,150);
const hits=new T.Raycaster();
const ground=new T.Plane(new T.Vector3(0,1,0),0);
const stage=new T.Scene();
let renderer, level, scene, layers, editor, selected, view=0, zoom=0;
let onSelect,onMove;
let currentId,sceneKey,moving=[],pixels=[],figures=[];
const angle=()=>(level?.az??Math.PI*.188)+Math.PI*.5*view;
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
let timer,lastFrame=0,lens;
let snow;
let portrait=0;
const sitter=()=>level?.portraits?.[portrait];
export const portraitName=()=>sitter()?.userData.portraitName;
const portraitLens={focus:[.79,2.45,1.15,3.35],blur:5.4,bloom:.22};
export async function prepareSnow() { snow ??= await import('./snow.js'); }
function paint() {
  if (lens) return lens(stage,camera,zoom && sitter()?portraitLens:level.lens);
  renderer.render(stage,camera);
  return renderer.info.render.calls;
}
function animate(t) {
  timer=null;
  if (document.hidden || !level || !moving.length) return;
  if (reduced.matches) return motionPreference();
  if (t-lastFrame>=1000/24) {
    lastFrame=t;
    moving=moving.filter(motion=>motion(t/1000)!==false);
    paint();
  }
  if (moving.length) timer=requestAnimationFrame(animate);
}
function resume() {
  if(!timer && moving.length && !document.hidden && !reduced.matches) timer=requestAnimationFrame(animate);
}
function motionPreference() {
  if (!reduced.matches) return resume();
  // 烟雾可以停在当前帧。开合对应已入档的动作，须直接落在终点。
  if (!level) return;
  moving=moving.filter(motion=>{
    motion.freeze?.();
    if (!motion.finish) return true;
    motion.finish();
    return false;
  });
  paint();
}

function initialize() {
  if (!canvas.getContext('webgl2',{ antialias:true, alpha:true })) return false;
  renderer=new T.WebGLRenderer({ canvas, antialias:true, alpha:true });
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.autoUpdate=false;
  renderer.shadowMap.type=T.PCFShadowMap;
  renderer.toneMapping=T.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.19;
  renderer.setClearColor(0x0b1522,0);
  lens=createLens(renderer);
  stage.environment=sky;
  new ResizeObserver(()=>{if(level && !canvas.hidden) draw()}).observe(canvas);
  canvas.addEventListener('webglcontextrestored',()=>{ if (level) draw(); });
  document.addEventListener('visibilitychange',resume);
  reduced.addEventListener('change',motionPreference);
  return true;
}
function stand(parent,coordinates,role) {
  const p=group(parent,...coordinates);
  shade(p,0,0,1.15,.99);
  if (role==='guest') {
    const {id,name,frame}=scene.escort;
    const ally=figure(p,role,name,{still:frame});
    Object.assign(ally.userData,{pick:id,eye:frame.height*.53});
    level.props.set(id,ally);
    return;
  }
  if (role==='player' && scene.status==='fallen') {
    glow(p,0,.36,0,1.76,'#a2f3db',.88);
    return;
  }
  const buddy=role==='friend';
  if (!buddy) ring(p,'#fdd683',0,.021,0,.474,.021,'lit');
  const actor=figure(p,!buddy && scene.lampOn?'player-lit':role,buddy?'夜生同行者':'旅人',{tone:scene.here.lit?'day':'night'});
  const az=level.az??Math.PI*.188;
  actor.rotation.y=az+Math.PI*(buddy?-.28:.72);
  if (!buddy && scene.encounter?.phase==='active') {
    const [x,,z]=scene.ground.tiles[scene.encounter.target];
    actor.rotation.y=Math.atan2(x-coordinates[0],z-coordinates[2]);
  }
}
function light(isDark,home,outdoor) {
  const ambient=new T.HemisphereLight(isDark?0x637aa1:0xa4c7ff,0x6b485b,isDark?.25:.76);
  stage.add(ambient);
  const sun=new T.DirectionalLight(isDark?0x84a5f7:0xffe4bf,isDark?.08:1.03);
  sun.position.set(-2,10,5.1);sun.target.position.set(4.5,0,3.5);
  if(home) {
    sun.position.set(3.86,5.453,-4.482);
    sun.target.position.set(0,0,0);
    sun.intensity=isDark?.22:1.69;
    sun.color.set(isDark?0xaabaff:0xffdc9a);
    ambient.intensity=.439;
  }
  if(outdoor) {
    sun.position.set(-6.6,11,6.74);
    sun.target.position.set(0,0,0);
    sun.intensity=isDark?.47:4.245;
    sun.color.set(isDark?0xa2c3ff:0xffd291);
    ambient.color.set(0x7599df);
    ambient.groundColor.set(0x3a425a);
    ambient.intensity=.758;
    stage.fog=new T.Fog(0x314864,37.684,56.9);
  }
  sun.castShadow=!isDark || outdoor;
  sun.shadow.mapSize.set(1536,1536);
  Object.assign(sun.shadow.camera,{left:-8,right:8,top:8,bottom:-8,near:.2,far:32});
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias=-.00036;
  sun.shadow.normalBias=.014;
  sun.shadow.radius=3;
  stage.add(sun,sun.target);
  stage.environmentIntensity=outdoor?.312:isDark?.04:.5;
}

// 萤群在施法时的格子上盘旋。照度圈、投光点和萤群共享一个世界坐标。
function wispLight({origin,remaining}, overlay, outside) {
  const [x,y,z]=origin;
  const swarm=group(stage,x,y,z);
  const cyan='#84fbe3';
  if (outside) ring(overlay,cyan,x,y+.064,z,2.25,.019,'lit');
  else lampArc(overlay,origin,cyan,2.25);
  const light=point(swarm,0,1.01,0,outside?6.6:14, outside?5.6:7,0x5bffe2);
  const intensity=light.intensity;
  glow(swarm,0,.3,0,2.46,'#44d8bc',.41);
  const sparks=[];
  for (let i=0;i<(remaining===2?9:6);i++) {
    const p=group(swarm);
    const size=i%3===0?.040:.023;
    orb(p,'#e6ffb6',0,0,0,size,size*1.32,size,'lit');
    glow(p,0,0,0,size*17,cyan,.84);
    sparks.push(p);
  }
  const orbit=t=>{
    light.intensity=intensity*(1+.06*Math.sin(t*2.82));
    sparks.forEach((p,i)=>{
      const theta=i*2.4+t*(.31+.023*i);
      const r=.49+.17*Math.cos(theta*1.7+i);
      p.position.set(Math.cos(theta)*r,.24+.19*(i%4)+.099*Math.sin(t*1.8+i),Math.sin(theta)*r);
    });
  };
  orbit(0);
  swarm.userData.motion=orbit;
}
function lidAngle() {
  return level?.props.get('chest')?.children.find(obj=>obj.userData.hinge)?.rotation.x;
}
function preview() {
  if (!editor) return;
  const {draft,spots}=editor;
  for(const item of scene.layout.items) {
    const prop=level.props.get(item.id);
    positionFurniture(prop,item.id===draft.id ? draft : item);
  }
  selected=level.props.get(draft.id);
  if (level.props.has('mark') && draft.reveals!==undefined) level.props.get('mark').visible=draft.reveals;
  if (level.lampOverlay) {
    release(level.lampOverlay);
    const light=level.props.get('chest').getObjectByName('回程灯');
    lampArc(level.lampOverlay,light.getWorldPosition(new T.Vector3()).toArray(),'#ffdfaa',2.34);
  }
  release(level.guide);
  guide(level.guide,draft,spots);
  renderer.shadowMap.needsUpdate=true;
}
function showLayers() {
  const {boundary,lighting}=level.overlays;
  const changed=boundary.visible!==layers.boundary || lighting.visible!==layers.lighting;
  boundary.visible=layers.boundary;
  lighting.visible=layers.lighting;
  return changed;
}
function sheetsFor(data) {
  const keep=sceneSheets(data);
  if (data.escort) keep.push(data.escort.frame.sheet);
  return keep;
}
function build(previousLid,entering=false) {
  const previousPost=level?.postman?.userData;
  release(stage);
  releaseFigures(sheetsFor(scene));
  stage.fog=null;
  const home=scene.here.id==='kitchen';
  const bridge=['bridge','street'].includes(scene.here.id);
  const mountain=['ridge','cable','well'].includes(scene.here.id);
  const outside=mountain||bridge||['camp','arch'].includes(scene.here.id);
  const dark=mountain || home ? scene.here.source!=='sun' :
    outside ? !bridge||scene.clock<'06:00'||scene.clock>='18:00' : !scene.here.lit;
  light(dark,home,outside);
  const base=group(stage);
  const overlays={boundary:group(stage),lighting:group(stage)};
  level=null;
  if(home) level=kitchen(scene,base);
  else if(bridge) level=street(scene,base,overlays);
  else if(mountain) level=snow.alpine(scene,base,overlays);
  else if(outside) level=bank(scene,base,overlays);
  else level=room(scene,base,angle());
  if (scene.here.id==='camp') snow.postbox(scene,base,level.props,-.86,1.89);
  const active=scene.encounter?.phase==='active';
  if (scene.keeper && !active) level.postman=snow.postman(scene,base,level.props,previousPost,entering);
  level.portraits=active?[]:[level.postman,level.props.get(scene.operator?.id),level.props.get('ray')].filter(Boolean);
  if (!sitter()) portrait=0;
  level.actor=scene.foot;
  if (scene.ground) {
    visitors(scene,base,level.props);
    if (active) {
      const [x,y,z] = scene.ground.tiles[4];
      level.target.set(x,.46,z);
      Object.assign(level,{span:7.4,height:5.8,elev:.76,az:bridge?-.51:-.32});
      // 以九格中央为原点，沿战场左缘留出一个援护位。两档取景不移动脚底。
      const c=Math.cos(level.az),s=Math.sin(level.az);
      level.friend=[x-2.49*c+1.42*s,y,z+2.49*s+1.42*c];
    }
  }
  level.overlays=overlays;
  level.guide=group(stage);
  if (scene.returnLamp) {
    level.lampOverlay=group(overlays.lighting);
    if (!editor) lampArc(level.lampOverlay,scene.returnLamp.origin,'#ffdfaa',2.34);
  }
  selected=null;
  preview();
  if (!editor && level.actor) {
    stand(stage,level.actor,'player');
    if (scene.escort) stand(stage,level.friend,'guest');
    else if (scene.nightHere && (!active || scene.encounter.ally==='night')) stand(stage,level.friend,'friend');
    if (outside && scene.lampOn) point(stage,level.actor[0]+.13,1.023,level.actor[2]+.137,5.4,4,0xffad57);
  }
  if(!home && !outside) {
    const line=group(overlays.boundary,4.5,.048,3.5);
    const mat=new T.LineBasicMaterial({ color:scene.here.settled?0xb8ccfa:0xaf98ee });
    const shape = new T.BufferGeometry().setFromPoints([[-4.48,-3.48],[4.48,-3.48],[4.48,3.48],[-4.48,3.48]].map(([x,z])=>new T.Vector3(x,0,z)));
    const rim=new T.LineLoop(shape,mat);
    rim.userData.temporary=true; line.add(rim);
  }
  if(scene.lampOn && level.actor) {
    if(outside) ring(overlays.lighting,'#ffd175',level.actor[0],.063,level.actor[2],1.89,.024,'lit');
    else lampArc(overlays.lighting,level.actor);
  }
  if (scene.wisp) wispLight(scene.wisp,overlays.lighting,outside);
  showLayers();
  moving=[]; pixels=[]; figures=[];
  level.touchTargets=[];
  stage.traverse(obj=>{
    if (obj.userData.orient) figures.push(obj.userData.orient);
    if (obj.userData.body && obj.userData.pick && (obj.userData.eye!=null || obj.userData.ray)) level.touchTargets.push(obj);
    if (obj.userData.motion) {
      if (reduced.matches) obj.userData.motion.freeze?.();
      moving.push(obj.userData.motion);
    }
    if (obj.userData.pixels) pixels.push(obj);
    if(obj.userData.hinge && !reduced.matches && previousLid!==undefined && previousLid!==obj.rotation.x) {
      const end=obj.rotation.x;
      let start;
      obj.rotation.x=previousLid;
      const swing=t=>{
        start??=t;
        const u=Math.min(1,(t-start)/.382);
        obj.rotation.x=T.MathUtils.lerp(previousLid,end,u*u*(3-2*u));
        renderer.shadowMap.needsUpdate=true;
        return u<1;
      };
      swing.finish=()=>{ obj.rotation.x=end; renderer.shadowMap.needsUpdate=true; };
      moving.push(swing);
    }
  });
  renderer.shadowMap.needsUpdate=true;
  draw();
  resume();
}
function screen(position) {
  const v=position.clone().project(camera);
  return [(v.x+1)*50,(1-v.y)*50];
}
function draw() {
  if (!level || canvas.hidden) return;
  const w=canvas.clientWidth, h=canvas.clientHeight;
  if(w<2 || h<2) return;
  const scale=Math.min(2,devicePixelRatio,1850/w);
  if(canvas.width!==Math.round(w*scale)||canvas.height!==Math.round(h*scale))
    renderer.setSize(Math.round(w*scale),Math.round(h*scale),false);
  const aspect=w/h;
  const target=level.target.clone();
  const post=zoom && sitter();
  const ray=post && post.userData.ray;
  const next=document.getElementById('lookAt');
  next.hidden=!post || level.portraits.length<2;
  if (!next.hidden) next.textContent='换看 · '+level.portraits[(portrait+1)%level.portraits.length].userData.portraitName;
  portraitNote.hidden=!post || !post.userData.activity;
  if (!portraitNote.hidden) portraitNote.textContent=portraitName()+' · '+post.userData.activity;
  if (post) canvas.dataset.portrait=portraitName();
  else delete canvas.dataset.portrait;
  const close=post || (zoom && selected);
  const tall=close && !post && ['cupboard','screen'].includes(editor.draft.id);
  if (close) {
    close.getWorldPosition(target);
    target.y+=post ? post.userData.eye : tall?1.24:.65;
  }
  const scaleZoom=zoom ? (scene.encounter?.phase==='active'?.87:.68) : 1;
  const span=ray ? 4.28 : post ? 3.1 : close ? 4.9 : level.span*scaleZoom;
  const half=Math.max(span/aspect,ray?3.53:post?2.91:close?(tall?4.6:3.5):level.height?level.height*scaleZoom:span*.757)/2;
  const az=post ? post.userData.portrait+view*Math.PI*.5 : angle();
  const elev=ray?.537:post ? post.userData.elevations?.[view]??(view?.485:.358) : close?.52:(level.elev??.684);
  // 距离固定 35。保留近处的整口井、火盆与鳐尾，把远处的前景山石裁掉。
  camera.near=post?32.45:.05;
  camera.position.set(Math.sin(az)*Math.cos(elev),Math.sin(elev),Math.cos(az)*Math.cos(elev))
    .multiplyScalar(35).add(target);
  camera.lookAt(target);
  const lift=(editor ? .035 : -.02)*half;
  Object.assign(camera,{left:-half*aspect,right:half*aspect,top:half+lift,bottom:-half+lift});
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
  hits.near=camera.near;
  for (const orient of figures) orient(az);
  // 近看时，镜头前的炉火光晕和烟雾会把衣料上的墨线整片冲白。
  // 保留炉火本体、地面和背景光，只撤下盖在画稿前面的叠加光斑。
  if (level.portraits.length) {
    const offset=new T.Vector3();
    stage.traverse(obj=>{
      if (!obj.isSprite || obj.material.blending!==T.AdditiveBlending) return;
      if (!post) { obj.visible=true; return; }
      obj.getWorldPosition(offset).applyMatrix4(camera.matrixWorldInverse);
      obj.visible=offset.z<=-35 || Math.abs(offset.x)>obj.scale.x*.42+.24;
    });
  }
  projectField(scene,(x,y,z)=>screen(new T.Vector3(x,y,z)));
  bearing.hidden=!scene.layout && !post;
  if (!bearing.hidden) {
    stage.updateMatrixWorld();
    const faded=scene.layout?reveal(level,camera,selected):[];
    cutaway.textContent=selected && faded.length ? faded.join('、')+'已淡化' : '';
    // 把世界北向投影到屏幕平面，俯角改变时仍与房间两侧平行。
    const north=Math.atan2(Math.sin(az),Math.cos(az)*Math.sin(elev));
    bearing.querySelector('g').setAttribute('transform','rotate('+north*180/Math.PI+')');
    bearing.querySelector('text').setAttribute('transform','translate('+Math.sin(north)*26+' '+(-Math.cos(north)*26)+')');
  }
  if (level.spots) for(const [id,spot] of level.spots) {
    const [x,y]=screen(spot.pos);
    const button=document.querySelector('.spot.'+id);
    Object.assign(button.style,{
      left:x+'%',top:y+'%',width:spot.width/(half*aspect*2)*100+'%',height:spot.height/(half*2)*100+'%',
    });
  }
  if (scene.threat && level.actor) {
    const [x,y]=screen(new T.Vector3(...level.actor));
    const left=scene.threat.left;
    const size=(2.99-.38*left)/(2*half*aspect)*100;
    phantom.style.width=size+'%';
    phantom.style.left=(x+size*(left*.28-.17))+'%';
    phantom.style.top=(y-size*.245*aspect)+'%';
  }
  for(const obj of pixels) obj.material.size=obj.userData.pixels*scale*Math.min(1,w/720);
  canvas.dataset.calls=paint();
  canvas.dataset.scene=scene.here.id;
  if (scene.escort && !editor) canvas.dataset.escort=scene.escort.kind;
  else delete canvas.dataset.escort;
  canvas.dataset.camera=String(view);
}
export function pick(event) {
  if (!level) return;
  const rect=canvas.getBoundingClientRect();
  const uv=new T.Vector2((event.clientX-rect.left)/rect.width*2-1,1-(event.clientY-rect.top)/rect.height*2);
  hits.setFromCamera(uv,camera);
  if (editor) {
    const p=hits.ray.intersectPlane(ground,new T.Vector3());
    if (p) onMove?.(p.x,p.z);
    return;
  }
  for (const hit of hits.intersectObjects([...level.props.values()].filter(prop=>prop.visible),true)) {
    for (let obj=hit.object;obj;obj=obj.parent) {
      if (obj.userData.pick) return onSelect?.(obj.userData.pick);
    }
  }
  // 手指偏在小尺寸画稿边上时才扩大点按区域，实物和画稿本身优先。
  if (event.pointerType==='touch') {
    let distance=22, nearest;
    for(const person of level.touchTargets) {
      const {body,eye,pick}=person.userData;
      const [x,y]=screen(body.localToWorld(new T.Vector3(0,person.userData.ray?0:eye,0)));
      const d=Math.max(Math.abs(event.clientX-rect.left-x*rect.width/100),
        Math.abs(event.clientY-rect.top-y*rect.height/100));
      if (d<=distance) { distance=d; nearest=pick; }
    }
    if (nearest) onSelect?.(nearest);
  }
}
export function turn(delta) {
  if (!level) return;
  view=(view+delta+4)%4;
  if (sitter()) draw();
  else build(lidAngle());
}
export function switchPortrait() {
  if (!zoom || !sitter()) return;
  portrait=(portrait+1)%level.portraits.length;
  view=0;
  draw();
}
export function closer() {
  if (sitter()) { view=0;portrait=0; }
  zoom=zoom?0:1; draw(); return zoom;
}
export function bind(select,move) { onSelect=select; onMove=move; }
// 换地点先清掉取景和拾取目标。新地图还在解码时可以继续走，不让旧人留在新地名下。
// 保留两地共用的精灵纹理和来路，断开 WebGL 或转简图时才全部释放。
export function hide(next) {
  if (level) release(stage);
  releaseFigures(next?sheetsFor(next):[]);
  if (timer!=null) cancelAnimationFrame(timer);
  timer=null;
  moving=[];pixels=[];figures=[];level=null;sceneKey=null;
  view=zoom=portrait=0;
  if (!next) currentId=null;
  for (const spot of document.querySelectorAll('.spot')) spot.removeAttribute('style');
  canvas.hidden=true;
  delete canvas.dataset.scene;
  delete canvas.dataset.escort;
  delete canvas.dataset.portrait;
  portraitNote.hidden=true;
  document.getElementById('lookAt').hidden=true;
  bearing.hidden=true;
  root.removeAttribute('data-render');
}
export function render(data,overlays,edit) {
  if (!renderer && !initialize()) return false;
  const entering=!!currentId && data.here.id!==currentId;
  const previousLid=data.here.id===currentId ? lidAngle() : undefined;
  if (data.here.id!==currentId) {
    view=0;zoom=0;
    currentId=data.here.id;
  }
  if (editor && !edit) zoom=0;
  if (entering || !!scene?.keeper!==!!data.keeper || !!scene?.operator!==!!data.operator ||
      scene?.encounter?.phase!==data.encounter?.phase) { view=0; zoom=0;portrait=0; }
  // 图层开关只改变可见性。拖动与转向预览复用房间和模型，提交后才按快照重建。
  const key=JSON.stringify([currentId,data.here.source,data.clock.slice(0,2),data.lampOn,data.status,data.threat,data.layout,data.bowl,
    data.chest,data.returnLamp,data.nightHere,data.escort?.frame.sheet,data.encounter,data.tracks,data.foot,data.wisp,data.gate,data.east,data.sentry,data.crew?.id,data.crew?.working,data.dispatch?.route,
    data.mail?.status,data.mail?.here,data.keeper?.id,data.keeper?.leg,data.operator,data.tram?.status,!!edit]);
  const changedDraft=edit && edit!==editor;
  layers=overlays;
  editor=edit;
  scene=data;
  root.dataset.render='three';
  canvas.hidden=false;
  phantom.hidden=!scene.threat;
  if (sceneKey!==key) build(previousLid,entering);
  else if (changedDraft) { showLayers(); preview(); draw(); }
  else if (showLayers()) canvas.dataset.calls=paint();
  sceneKey=key;
  return true;
}
export const isClose=()=>!!zoom;
