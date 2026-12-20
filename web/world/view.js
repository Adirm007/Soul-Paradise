import * as T from './three.module.js';
import { group,release,ring,shade,glow,box,orb } from './materials.js';
import { figure,releaseFigures } from './figures.js';
import { makeDeck,makeLinks,makeMark,rise } from './geometry.js';
import { partCenter,touchSurfaces } from './scene-catalog.js';
import { createLibrary,detailFor,recordCost } from './scene-assets/library.js';
import { releaseTerrain } from './terrain.js';
import { lightRig,focusPass } from './lighting.js';
import { atmosphere } from './weather.js';
import { faceBox,poseFor,pos } from './render-clock.js';
import { axes,contains } from './scene-assets/layout.js';

const displayed=new WeakMap(),keys=new WeakMap();
export function inspectView(canvas,points) {return displayed.get(canvas)?.(points)??null;}
const point=(p,lift=0)=>new T.Vector3(p.x,p.y*rise+lift,p.z);
const visible=node=>{
  for(let p=node;p;p=p.parent) if(!p.visible) return false;
  return true;
};
const clamp=t=>Math.max(0,Math.min(1,t));

// 不随脚步、时间和相机重新生成整片。仅对已交付的可见几何、遮挡关系和实体状态取键。
function siteKey(snapshot) {
  if(keys.has(snapshot)) return keys.get(snapshot);
  const {scene,state}=snapshot,{frame,space,here,weather}=scene;
  const obscured=!here.lit || here.source==='stake';
  const landscape=obscured?[space.tiles,space.adjacent,space.links,space.marks]:[frame?.sections,frame?.components,frame?.fronts,scene.wilderness?.stream,
    scene.wilderness?.bridge,scene.wilderness?.landmark,scene.wilderness?.cliffs,space.landings,
    space.links.map(l=>[l.path,l.access,l.broad,l.closed,l.side,l.from,l.to]),
    space.parts.map(p=>[p.id,p.x,p.y,p.open,p.angle,p.bodyWidth,p.bodyDepth,p.slots,
      p.id==='basket' && Object.keys(p.contents).length>0]),
    space.marks.filter(m=>!['person','foe'].includes(m.role))];
  const light=here.roomLight;
  const outlet=weather?.opening?[weather.sense,weather.opening,weather.kind,weather.wind,weather.intensity]:
    ['open','shelter'].includes(weather?.sense);
  const key=JSON.stringify([snapshot.saveId,snapshot.branchId,frame?.scene,frame?.layout,frame?.section,frame?.origin,
    here.id,here.lit,here.source,here.outdoor,here.settled,state.on,scene.ground,space.deck,landscape,frame?.abutments,outlet,
    light && [light.item,light.on,light.at,light.lift],scene.wilderness?.anchor,scene.shelter,
    scene.trouble?.active,scene.trouble?.foe?.phase,scene.services?.map(s=>s.kind),
    scene.calendar?.season,frame?.chunks?.[0]?.size,
    scene.exits.map(e=>[e.id,e.exit,e.side,e.gate,e.open,e.locked]),scene.remains?.map(d=>[d.id,d.point])]);
  keys.set(snapshot,key);
  return key;
}

// 让视只切去保护点前的片元。相机、目标、深度和点击共用底部为原点的像素坐标。
// 不用半透明叠加整层楼板。保留弓肋、岸台和远处屋脊的实体轮廓与阴影。
function apertures(renderer,camera) {
  const max=32,points=Array.from({length:max},()=>new T.Vector4());
  const size=new T.Vector2(),p=new T.Vector3();
  const lift=new Float32Array(max),axes=new T.Vector4();
  const count={value:0},ink={value:0},uniforms={spHoles:{value:points},spCount:count,spBodies:ink,
    spHeights:{value:lift},spAxes:{value:axes},spGallery:{value:.8}};
  const screen=/* glsl */`
    uniform vec4 spHoles[32];
    uniform int spCount;
    uniform int spBodies;
    uniform int spSection;
    uniform float spHeights[32];
    uniform vec4 spAxes;
    uniform float spGallery;
    void spCut() {
      if(spSection==0) return;
      // 剖面只作用在相机的颜色通道。深度阴影、天气和规则仍使用完整楼板。
      if(spSection==3) discard;
      if(spSection==6 && spBodies>0) {
        float dz=(spHoles[0].z-gl_FragCoord.z)*spAxes.z;
        float h=(gl_FragCoord.y-spHoles[0].y)*spAxes.x+dz*spAxes.y+spHeights[0];
        if(h>0.036) discard;
      }
      if((spSection==5 || spSection==8) && spBodies>0) {
        // 桥面仍留可辨的板纹，净开的窗口只围住下方人物和落点。两侧扶手只走下方局部遮挡。
        vec2 delta=(gl_FragCoord.xy-spHoles[0].xy)*spAxes.w;
        float dz=(spHoles[0].z-gl_FragCoord.z)*spAxes.z;
        float h=delta.y*spAxes.x/spAxes.w+dz*spAxes.y+spHeights[0];
        float front=dz-(h-spHeights[0])*spAxes.y;
        float clear=smoothstep(-0.23,1.88,front)*(1.0-smoothstep(8.75,13.2,front));
        clear*=1.0-smoothstep(1.67,4.76,abs(delta.x));
        clear*=1.0-smoothstep(1.16,2.68,delta.y);
        clear*=smoothstep(.038,.83,h);
        if(spSection==8) clear*=.76*(1.0-smoothstep(.66,2.15,abs(delta.x)));
        float grain=fract(52.982*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))));
        if(grain<clear) discard;
      }
      if((spSection==2 || spSection==4) && spBodies>0) {
        float front=(spHoles[0].z-gl_FragCoord.z)*spAxes.z;
        float height=(gl_FragCoord.y-spHoles[0].y)*spAxes.x+front*spAxes.y+spHeights[0];
        // 梁架只剖到人物前方，远侧阶口、转台、后檐和承重券连在一起。
        if(height>0.69 && (spSection==2 || front-(height-spHeights[0])*spAxes.y>spGallery)) discard;
      }
      float edge=1.0;
      for(int i=0;i<spCount;i++) {
        vec4 at=spHoles[i];
        vec2 delta=gl_FragCoord.xy-at.xy;
        if(spSection==7 && i<spBodies) {
          vec2 offset=abs(delta)*spAxes.w;
          float front=(at.z-gl_FragCoord.z)*spAxes.z;
          float cloth=(1.0-smoothstep(.72,2.35,offset.x))*(1.0-smoothstep(.90,1.87,offset.y));
          if(front>.025 && cloth>0.0 &&
            fract(52.982*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))))<cloth) discard;
        }
        vec2 mask=delta;
        if(i<spBodies) mask.x*=1.54;
        float d2=dot(mask,mask)*at.w*at.w;
        if(d2>=edge) continue;
        // 正交相机的纵向像素差与景深差换回真实高度，脚下同层的石面和桥板不参与切除。
        float dz=(at.z-gl_FragCoord.z)*spAxes.z;
        float h=delta.y*spAxes.x+dz*spAxes.y+spHeights[i];
        if(i==0 && abs(h)<0.065 && abs(dz)<1.36 && abs(delta.x)*spAxes.w<0.69) return;
        // 画稿沿脚点竖直放置。背后的窗框、坡面和灯座不因自身高度较高而被掏穿。
        if(dz-(h-spHeights[i])*spAxes.y<=0.015 || h<0.038) continue;
        edge=d2;
        if(edge<0.52) discard;
      }
      if(edge<1.0) {
        float grain=fract(52.982*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))));
        if(grain>smoothstep(0.52,1.0,edge)) discard;
      }
    }
  `;
  function update(guards,frame,scale) {
    renderer.getDrawingBufferSize(size);
    count.value=ink.value=0;
    const px=frame.h/(size.y*scale);
    axes.set(camera.matrixWorld.elements[5]*px,camera.matrixWorld.elements[9],camera.far-camera.near,px);
    for(const q of guards) {
      p.copy(q).project(camera);
      const x=(p.x+1)*.5*size.x,y=(p.y+1)*.5*size.y;
      const radius=(q.aperture??.72)*scale*size.y/frame.h;
      if(x<-radius || y<-radius || x>size.x+radius || y>size.y+radius) continue;
      lift[count.value]=q.lift??0;
      if(q.body) ink.value++;
      points[count.value++].set(x,y,(p.z+1)*.5,1/radius);
      if(count.value===max) break;
    }
  }
  function cut(x,y,d,w,h,interactive=false,span=0) {
    const a=Math.floor(x*size.x/w)+.5,b=size.y-Math.floor(y*size.y/h)-.5;
    if(span && ink.value) {
      const at=points[0],depth=(at.z-d)*axes.z;
      const height=(b-at.y)*axes.x+depth*axes.y+lift[0];
      const front=depth-(height-lift[0])*axes.y;
      const smooth=(lo,hi,z)=>{const t=clamp((z-lo)/(hi-lo));return t*t*(3-2*t);};
      const deck=span===8?.76*(1-smooth(.66,2.15,Math.abs((a-at.x)*axes.w))):1;
      const clear=deck*smooth(-.23,1.88,front)*(1-smooth(8.75,13.2,front))*
        (1-smooth(1.67,4.76,Math.abs((a-at.x)*axes.w)))*
        (1-smooth(1.16,2.68,(b-at.y)*axes.w))*smooth(.038,.83,height);
      const grain=52.982*((Math.floor(a)*.06711056+Math.floor(b)*.00583715)%1);
      if(grain%1<clear) return true;
    }
    let edge=1;
    for(let i=0;i<(interactive?ink.value:count.value);i++) {
      const q=points[i],dx=a-q.x,dy=b-q.y,dz=(q.z-d)*axes.z;
      const mx=i<ink.value?dx*1.54:dx;
      const d2=(mx*mx+dy*dy)*q.w*q.w;
      if(d2>=edge) continue;
      const height=dy*axes.x+dz*axes.y+lift[i];
      if(i===0 && Math.abs(height)<.065 && Math.abs(dz)<1.36 && Math.abs(dx)*axes.w<.69) return false;
      if(dz-(height-lift[i])*axes.y<=.015 || height<.038) continue;
      edge=d2;
      if(edge<.52) return true;
    }
    if(edge>=1) return false;
    const t=(edge-.52)/.48,grain=52.982*((Math.floor(a)*.06711056+Math.floor(b)*.00583715)%1);
    return grain%1>t*t*(3-2*t);
  }
  function bind(original,interactive,mode) {
    if(original.sectionMaterial) return original.sectionMaterial(mode,interactive?ink:count);
    const ghost=original.clone();
    const key=original.customProgramCacheKey();
    ghost.customProgramCacheKey=()=>key+'/sp-cut-4';
    ghost.onBeforeCompile=(shader,renderer)=>{
      original.onBeforeCompile.call(ghost,shader,renderer);
      Object.assign(shader.uniforms,uniforms);
      shader.uniforms.spSection={value:mode};
      if(interactive) shader.uniforms.spCount=ink;
      shader.fragmentShader=screen+shader.fragmentShader.replace('#include <clipping_planes_fragment>',
        '#include <clipping_planes_fragment>\nspCut();');
    };
    return ghost;
  }
  return {bind,update,cut,screen,uniforms};
}

// 实体仍挡雨、投影，恢复原引用后才能将节点交还素材库。
function fade(root,mode,pool,aperture) {
  if((root.userData.faded||0)===(mode||0)) return;
  root.userData.faded=mode;
  const interactive=!!root.userData.worldPick;
  function dim(original) {
    const id=original.id*32+Number(interactive)*16+mode;
    if(!pool.has(id)) pool.set(id,aperture.bind(original,interactive,mode));
    return pool.get(id);
  }
  root.traverse(o=>{
    if(!o.isMesh) return;
    if(o.userData.original) {
      o.material=o.userData.original;
      delete o.userData.original;
    }
    if(mode) {
      const original=o.material;
      o.userData.original=original;
      o.material=Array.isArray(original)?original.map(dim):dim(original);
    }
  });
}

// 人物始终只有一张面向镜头的透明画稿。光沿原像素的有墨边界着色，不扩张可点面积。
function paperLight(sprite) {
  const material=sprite.material.clone();
  const edge=new T.Vector3(),source=new T.Color(),key=new T.Color();
  const terms={spRimPixel:{value:edge},spRimTint:{value:source},spShade:{value:key}};
  // 鞋边保留暗部。迎光描边只在有墨处着色，透明通道与命中图始终不动。
  material.customProgramCacheKey=()=> 'sp-actor-rim-3';
  sprite.userData.upright=true;
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,terms);
    // 正交相机下只修正深度，屏幕上的轮廓、宽高与脚点不变。近看时高窗仍在头发后。
    shader.vertexShader=shader.vertexShader.replace('mvPosition.xy += rotatedPosition;',`
      mvPosition.xy += rotatedPosition;
      mvPosition.z += rotatedPosition.y * viewMatrix[1].z / max(.1,viewMatrix[1].y);
    `);
    shader.fragmentShader='uniform vec3 spRimPixel,spRimTint,spShade;\n'+shader.fragmentShader
      .replace('outgoingLight = diffuseColor.rgb;',/* glsl */`
        vec2 spUV=vMapUv;
        float spAlpha=texture2D(map,spUV+spRimPixel.xy).a;
        float spSide=clamp(0.5+(spUV.x-0.5)*spRimPixel.z,0.0,1.0);
        vec3 spWarm=spRimTint*(0.16*spSide+0.57*(1.0-spAlpha));
        float spHigh=smoothstep(0.06,0.54,spUV.y);
        vec3 spGround=mix(vec3(.76,.735,.75),vec3(1.0),spHigh);
        outgoingLight=diffuseColor.rgb*(spShade*spGround+spWarm)+spWarm*(.035+.038*spHigh);
      `);
  };
  sprite.material=material;
  function update(cel,lit,local,frame,right,feet,underRoof) {
    if(sprite.material!==material) {
      material.map=sprite.material.map;
      sprite.material=material;
    }
    const s=frame.sky;
    const bright=frame.snapshot.scene.here.lit;
    key.setScalar(!bright?.44:lit?1.01:local?.79:s.outside?.67:.76);
    key.lerp(new T.Color(lit?s.key:s.shade),bright?.17:.09);
    if(!underRoof && s.rain) key.multiplyScalar(1-.084*s.rain);
    const side=local?Math.sign((local.source.p.x-feet.x)*right.x+(local.source.p.z-feet.z)*right.z):Math.sign(
      s.dir[0]*right.x+s.dir[2]*right.z);
    const inkSide=sprite.userData.flip?-side:side;
    edge.set(inkSide/cel.w,.84/cel.h,inkSide*2.3);
    if(local) {
      source.copy(local.source.color).multiplyScalar(Math.min(1.39,.78*local.power));
      key.r+=source.r*.14;key.g+=source.g*.14;key.b+=source.b*.14;
    } else source.set(lit?s.key:s.shade).multiplyScalar(!bright?0:lit?.82:.31);
  }
  return {material,update};
}

function silhouette(root,env) {
  const mat=new T.MeshBasicMaterial({color:0x100e20,transparent:true,opacity:.34,
    alphaTest:.06,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,polygonOffset:true,polygonOffsetFactor:-1});
  const patch=new T.Mesh(new T.PlaneGeometry(1,1),mat);
  patch.visible=false;patch.raycast=()=>{};patch.frustumCulled=false;
  patch.userData.temporary=true;
  root.add(patch);
  const dir=new T.Vector3(),clip=new T.Vector4();
  mat.customProgramCacheKey=()=> 'sp-actor-shadow-1';
  mat.onBeforeCompile=shader=>{
    shader.uniforms.spClip={value:clip};
    shader.vertexShader='varying vec2 spBase;\n'+shader.vertexShader.replace('#include <project_vertex>',
      'spBase=(modelMatrix*vec4(transformed,1.0)).xz;\n#include <project_vertex>');
    shader.fragmentShader='varying vec2 spBase;\nuniform vec4 spClip;\n'+shader.fragmentShader
      .replace('#include <map_fragment>','if(any(greaterThan(abs(spBase-spClip.xy),spClip.zw))) discard;\n#include <map_fragment>');
  };
  const pos=patch.geometry.getAttribute('position'),uv=patch.geometry.getAttribute('uv');
  function update(cel,map,feet,right,sun,light,support,lift) {
    patch.visible=!!support && support.kind!=='rung' && !!(sun||light);
    if(!patch.visible) return;
    mat.map=map;
    if(sun) dir.copy(sun).multiplyScalar(-1);
    else dir.copy(feet).sub(light.source.p);
    dir.multiplyScalar(1/Math.max(.31,Math.abs(dir.y)));dir.y=0;
    if(dir.length()>1.52) dir.setLength(1.52);
    mat.opacity=sun?.34:.17+clamp(light.power)*.13;
    clip.set(support.x+env.origin.x,support.z+env.origin.z,support.width*.5,support.depth*.5);
    for(let i=0;i<4;i++) {
      const u=(uv.getX(i)-cel.foot)*cel.height*cel.w/cel.h;
      const v=(uv.getY(i)+cel.base-1)*cel.height+lift;
      pos.setXYZ(i,feet.x+u*right.x+v*dir.x,feet.y+.018,feet.z+u*right.z+v*dir.z);
    }
    pos.needsUpdate=true;
  }
  return {patch,update,read:()=>patch.visible?{y:pos.getY(0),clip:clip.toArray()}:null};
}

function addActor(root,env,mark,selectable) {
  const hero=mark.role==='player';
  const unit=figure(root,mark.action,mark.name,{id:mark.id,lift:mark.lift,still:mark.still});
  const body=unit.userData,ink=paperLight(body.sprite);
  const shadow=silhouette(root,env);
  const contact=shade(root,0,0,1,.6,.017);
  const ringMark=hero?ring(root,'#dcb575',0,.024,0,.394,.015,'lit'):
    mark.distress?ring(root,'#ffa06e',0,.043,0,.45,.046,'lit'):null;
  if(!mark.departing) selectable(body.sprite,{role:mark.role,person:mark.person,jobId:mark.jobId,key:mark.key});
  const right=new T.Vector3(),feet=new T.Vector3(),torso=new T.Vector3();
  let sample,exposed;
  function pose(frame) {
    const p=hero?frame.player:mark;
    const hidden=mark.departing && !frame.cue?.fallen;
    unit.visible=!hidden;
    if(hidden) {contact.visible=shadow.patch.visible=false;return;}
    feet.set(p.x,p.y*rise,p.z);
    unit.position.copy(feet);
    sample=body.sample(poseFor(mark,frame).options);
    frame.faces?.set(mark.id,sample.face);
    if(ringMark) {
      ringMark.position.copy(feet);ringMark.position.y+=hero?.032:.04;
      ringMark.visible=sample.motion!=='climb' && !frame.walking;
    }
    return sample;
  }
  function shadeBody(frame,camera,lights) {
    if(!unit.visible) return;
    const p=hero?frame.player:mark;
    const support=env.layer.find(s=>Math.abs(s.y-p.y)<.022 && contains(s,p,.002));
    exposed=hero && !frame.walking?!!frame.snapshot.scene.weather?.exposed:env.weatherAt(p).exposed;
    const lift=mark.lift??0;
    torso.copy(feet);torso.y+=lift+.84;
    const direct=lights.directAt(torso);
    const local=lights.litBy(torso,p);
    right.setFromMatrixColumn(camera.matrixWorld,0);
    ink.update(sample.cel,direct,local,frame,right,feet,!exposed);
    shadow.update(sample.cel,ink.material.map,feet,right,direct && lights.dir,local,support,lift);
    contact.visible=!!support && support.kind!=='rung' && sample.motion!=='climb';
    if(contact.visible) {
      // 靴底压影的长轴随二维人物的肩线转，踏面不足时收回到原矩形。
      // 投影的方向另由太阳、手灯或现场灯决定，窄梯上不能将影子延伸到下一阶。
      const free=support.width/2-Math.abs(p.x-support.x)>.92 &&
        support.depth/2-Math.abs(p.z-support.z)>.92;
      const w=Math.min(free?1.83:1.49,support.width),d=Math.min(free?1.23:.91,support.depth);
      const within=(v,c,r)=>Math.max(c-r,Math.min(c+r,v));
      contact.rotation.set(-Math.PI/2,free?-Math.atan2(right.z,right.x):0,0,'YXZ');
      contact.scale.set(w,d,1);
      contact.position.set(within(p.x,support.x,(support.width-w)/2),support.y*rise+.026,
        within(p.z,support.z,(support.depth-d)/2));
    }
  }
  return {mark,unit,ink,pose,shadeBody,readShade:()=>({contact:contact.visible?contact.position.toArray():null,
      cast:shadow.read()}),get sheet(){return body.sprite.userData.cel.sheet;},
    get sample(){return sample;},get exposed(){return exposed;}};
}

export function createView(canvas,context) {
  const renderer=new T.WebGLRenderer({canvas,context,alpha:true,antialias:true});
  const stage=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.1,128);
  const ray=new T.Raycaster();
  const library=createLibrary(canvas),ghosts=new Map(),aperture=apertures(renderer,camera);
  const focus=focusPass(renderer),origin=new T.Vector3();
  const sections=[],interactive=[],occupants=[],tokens=[],obstacles=[];
  const guards=[],bounds=new Map(),hiddenPlates=[];
  let key,root,live,env,light,air,hint,viewport,actorsKey,perspective,detail,scale,lastSight;
  let chunksFor,activeChunks,sequence=0;
  function world(p,h=0) {return point(p,h).add(origin);}
  function clearActors() {
    for(const actor of occupants) actor.ink.material.dispose();
    occupants.length=tokens.length=0;
    if(live) {release(live);live.removeFromParent();}
    live=actorsKey=hint=undefined;
  }
  // 切区时先还原工厂件。让新一帧取得相同程序的引用后，再释放旧场景的材质。
  // 一次至多保留一代，隐藏或失去上下文时立即清空，不保留纹理或网格。
  const deferred=[];
  function flushMaterials() {
    for(const mat of deferred) mat.dispose();
    deferred.length=0;
  }
  function reset(next=false) {
    sequence++;
    flushMaterials();
    clearActors();
    for(const p of obstacles) if(p.userData.faded) fade(p,false,ghosts);
    for(const mat of ghosts.values()) if(next) deferred.push(mat);else mat.dispose();
    ghosts.clear();
    air?.dispose(next?deferred:null);light?.dispose();
    library.detach();
    releaseTerrain(stage);
    release(stage);
    bounds.clear();
    guards.length=obstacles.length=sections.length=interactive.length=hiddenPlates.length=0;
    root=env=air=light=key=lastSight=chunksFor=undefined;
  }
  function aim(frame) {
    const {w,h,angle,lens,center,snapshot:{scene}}=frame;
    const crossing=scene.frame?.kind==='transit';
    const combat=!!frame.data.cells.length;
    const open=scene.here.outdoor && !crossing && !combat;
    const tilt=combat?.71:open?.485-.081*lens:.597-.148*lens;
    const c=point(center,open?1.42-.56*lens:.73+.10*lens);
    const width=combat?9.8:crossing?12.1:open?19.6:16;
    const height=combat?8.2:crossing?9.7:open?14.85:12.5;
    const near=combat?Math.min(.51,lens):lens;
    scale=Math.min(w/(width+(6.2-width)*near),h/(height+(5.3-height)*near));
    const offset=w<560?-.036*(1-near)*w:0;
    const left=(-w/2-offset)/scale,top=(h/2+(w<560?12:-2))/scale;
    Object.assign(camera,{left,right:left+w/scale,top,bottom:top-h/scale});
    camera.position.set(Math.sin(angle)*Math.cos(tilt),Math.sin(tilt),Math.cos(angle)*Math.cos(tilt))
      .multiplyScalar(44).add(c);
    camera.lookAt(c);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }
  // 细栏杆可能穿过两条射线中间。将组件包围盒投影到相机的右、上、深度三轴，
  // 只给覆盖已知目标的候选件挂切片材质。实际遮挡由片元深度决定。
  const relative=new T.Vector3(),right=new T.Vector3(),up=new T.Vector3(),forward=new T.Vector3();
  function obscures(o,targets) {
    const b=bounds.get(o);
    if(!b) return false;
    const {center,half}=b;
    const extent=v=>Math.abs(v.x)*half.x+Math.abs(v.y)*half.y+Math.abs(v.z)*half.z;
    const w=extent(right),h=extent(up),d=extent(forward);
    return targets.some(p=>{
      relative.subVectors(center,p);
      const radius=p.radius??.42;
      return relative.y+half.y>-(p.lift??0)+.031 && relative.dot(forward)+d>-.12-(p.lift??0)*forward.y &&
        Math.abs(relative.dot(right))<w+radius && Math.abs(relative.dot(up))<h+radius;
    });
  }
  // 投影包围框的空角经常罩住旁边的人。整栋剖面只看人物到正交镜头的实射线。
  // 把脚下至肩头的线段扩到箱体上测试，不能错切在人物斜后方的另一栋楼。
  function cutsSight(box,p) {
    let from=.035,to=24;
    for(const axis of ['x','z','y']) {
      const radius=box.half[axis]+(axis==='y'?(p.body?.94:.32):(p.body?.44:.28));
      const delta=box.center[axis]-p[axis],speed=forward[axis];
      if(Math.abs(speed)<.00001) {
        if(Math.abs(delta)>radius) return false;
        continue;
      }
      const center=delta/speed,span=radius/Math.abs(speed);
      from=Math.max(from,center-span);
      to=Math.min(to,center+span);
      if(to<from) return false;
    }
    return true;
  }
  // 有真实桥跨的街基须与远端引道、券脚相接。普通楼板在四周剖开以后
  // 没有这个远端，保留半片会将截面悬在门楣上。拾取也按同一块板判别。
  function keepsArcade(plate) {
    return env.kind==='town' && env.stream && plate.deck==='entry' &&
      env.spans.some(span=>span.y===plate.y);
  }
  function cutaway(frame) {
    const {snapshot:{scene},player,walking,hint,angle,data}=frame;
    const {space}=scene;
    // 进入覆街下方时，连续让出身后四格步道。逐帧按脚点到覆街外缘的距离回推，
    // 直到脚点离开街基，远端桥台仍与街面衔接。拾取与着色使用同一截面。
    let gallery=.8,ceiling=false,arcade=false;
    if(env.kind==='town' && space.deck) for(const d of env.decks) {
      if(d.y<=space.deck.y || d.section!==env.section || !contains(d,space.deck)) continue;
      ceiling=true;
      if(!keepsArcade(d)) continue;
      arcade=true;
      const gap=Math.max(0,Math.abs(player.x-d.x)-d.width/2,Math.abs(player.z-d.z)-d.depth/2);
      const t=clamp(gap/3.25);
      gallery=Math.min(gallery,-3.84+4.64*t*t*(3-2*t));
    }
    aperture.uniforms.spGallery.value=gallery;
    const turn=Math.round(angle*36),zoom=Math.round(frame.lens*10);
    const state=[turn,zoom,frame.orbiting,hint && pos(hint),walking?.index,
      walking?Math.floor(walking.progress*3):pos(player),!!frame.cue?.fallen].join('/');
    if(state===lastSight) {
      if(walking && guards[0]) guards[0].copy(world(player,.91));
      aperture.update(guards,frame,scale);
      return;
    }
    lastSight=state;
    // 不移动真实门址。人物正站在出口或地面标志投到另一人的头肩时收起箭头，
    // 格面命中、方向按钮、锁和门轴仍按原位置处理。
    const faces=faceZones(),margin=.46*scale;
    for(const node of interactive) if(node.userData.guide) {
      const gate=node.userData.guide,{x,y}=project(gate,.058);
      node.visible=!faces.some(f=>x+margin>f.left && x-margin<f.right && y+margin>f.top && y-margin<f.bottom)
        && !occupants.some(a=>a.unit.visible && Math.abs(a.unit.position.y-gate.y*rise)<.12 &&
          Math.hypot(a.unit.position.x-gate.x,a.unit.position.z-gate.z)<.49);
    }
    right.setFromMatrixColumn(camera.matrixWorld,0);
    up.setFromMatrixColumn(camera.matrixWorld,1);
    forward.setFromMatrixColumn(camera.matrixWorld,2);
    const bodies=[],targets=[];
    guards.length=0;
    function body(p,lift=0) {
      const c=world(p,lift+.91);c.lift=lift+.91;c.radius=1.2;
      c.aperture=p===player?1.47:1.39;c.body=true;
      bodies.push(c);guards.push(c);
    }
    body(player);
    for(const m of data.marks) if(m.action && (!m.departing || frame.cue?.fallen)) body(m,m.lift);
    if(hint) {const p=world(hint,.27);p.lift=.27;guards.push(p);bodies.push(p);}
    const seenDrops=new Set();
    for(const drop of scene.remains??[]) if(drop.point && !seenDrops.has(pos(drop.point))) {
      seenDrops.add(pos(drop.point));
      const p=world(drop.point,.29);p.lift=.29;
      guards.push(p);targets.push(p);
    }
    for(const m of data.marks) {
      if(m.departing && !frame.cue?.fallen) continue;
      if(!m.action) {
        const p=world(m,.86);p.lift=.86;
        targets.push(p,world(m,1.24));
      }
    }
    const selected=space.parts.find(p=>p.front.key===hint?.key);
    for(const p of space.parts) {
      const q=partCenter(space.deck,p),a=world(q,.37),b=world(q,.86);
      a.lift=.37;b.lift=.86;
      targets.push(a,b);
      if(p===selected) {bodies.push(a,b);guards.push(b);}
    }
    if(walking) {
      const next=point(walking.to,.14);next.lift=.14;
      targets.push(next);
      if(next.distanceToSquared(guards[0])<2.21) guards.push(next);
    }
    for(const p of space.adjacent) {
      const q=world(p,.08);q.lift=.08;
      targets.push(q);
    }
    for(const c of data.cells) {
      const p=world(c,.09);p.lift=.09;targets.push(p);guards.push(p);
    }
    for(const exit of scene.exits) {
      const q=world(exit.gate,.08);q.lift=.08;
      targets.push(q);
      if(!scene.trouble?.active && q.distanceToSquared(guards[0])<3.81) guards.push(q);
    }
    targets.push(...bodies);
    aperture.update(guards,frame,scale);
    const faded=[],nearHouses=new Set();
    hiddenPlates.length=0;
    // 当整面街屋位于人物和镜头之间时，在一条连续的窗台线收住。屋后不生成室内陈设。
    // 身旁的出口仅局部让出路标，远处的出口不能连带剖开整排房屋。
    const foot=world(player);
    for(const part of obstacles) {
      const cut=part.userData.cutaway;
      if(cut?.kind!=='facade' || nearHouses.has(cut.id)) continue;
      const b=bounds.get(part);
      if(!b) continue;
      relative.subVectors(b.center,foot);
      const front=relative.x*forward.x+relative.z*forward.z;
      if(front<.68 || front>15.6) continue;
      if(bodies.some(p=>cutsSight(b,p))) nearHouses.add(cut.id);
    }
    for(const part of obstacles) {
      const meta=part.userData.worldPick;
      const cut=part.userData.cutaway;
      let mode=0;
      if(cut?.kind==='ceiling') {
        mode=cut.planes?.some(keepsArcade)?4:3;
        if(cut.planes) hiddenPlates.push(...cut.planes);
      } else if(cut?.kind==='span' && cut.span.y-player.y>5.4) {
        if(!cut.profile || cut.profile==='deck') {
          mode=cut.profile?8:5;
          if(!hiddenPlates.includes(cut.span)) {
            if(cut.profile) hiddenPlates.unshift(cut.span);
            else hiddenPlates.push(cut.span);
          }
        } else if(obscures(part,targets)) mode=1;
      } else if(cut?.kind==='above') mode=6;
      else if(cut?.kind==='awning' && obscures(part,bodies)) mode=7;
      else if(cut?.kind==='frame') mode=ceiling && !arcade?6:4;
      else if(cut?.kind==='gate') {
        const [x,z]=axes[cut.side];
        if(x*forward.x+z*forward.z>.46 && obstacles.some(o=>o.userData.cutaway?.kind==='gate' &&
          o.userData.cutaway.side===cut.side && obscures(o,bodies))) mode=2;
      }
      else if(cut?.kind==='room') {
        const [x,z]=axes[cut.side];
        if(x*forward.x+z*forward.z>.22) mode=2;
      } else if(cut?.kind==='column' && cut.x*forward.x+cut.z*forward.z>0 && obscures(part,targets)) mode=2;
      else if((cut?.kind==='facade' || cut?.kind==='portal') && nearHouses.has(cut.id)) mode=2;
      if(!mode && (!meta?.part || meta.part!==selected?.id) && obscures(part,meta?bodies:targets)) mode=1;
      fade(part,mode,ghosts,aperture);
      if(mode) faded.push(part.name || meta?.role || '通路');
    }
    canvas.dataset.cutaway=[...new Set(faded)].join('、');
  }
  function build(frame) {
    reset(true);
    const {snapshot,data}=frame,{scene}=snapshot,{space}=scene;
    const art=library.begin(detail,[snapshot.saveId,snapshot.branchId]);
    origin.copy(point(scene.frame?.origin??{x:0,y:0,z:0}));
    root=group(stage);
    root.position.copy(origin);
    const add=(o,target)=>{o.userData.worldPick=target;interactive.push(o);};
    makeDeck(root,space,frame.angle,scene,add,art,sections);
    env=art.environment;
    // 黑暗与桩灯只在已交付的触摸面上承接脚影。避免向环境缓存补入隐蔽的楼面。
    if(!env.allowed) env={...env,layer:touchSurfaces(space).map(p=>({...p,kind:p.part}))};
    chunksFor=art.chunksFor;
    sections.push(...makeLinks(root,space,art));
    for(const m of data.marks) if(!m.action) makeMark(root,m,scene,add,art);
    const drops=new Set();
    for(const drop of scene.remains??[]) {
      const p=drop.point;
      if(!p || drops.has(pos(p))) continue;
      drops.add(pos(p));
      const lost=group(root,p.x,p.y*rise+.06,p.z);
      ring(lost,'#abbffc',0,.01,0,.31,.025,'lit');
      orb(lost,'#e0ebff',0,.23,0,.117,.21,.117,'lit');
      orb(lost,'#90a8ed',.14,.42,-.05,.046,.08,.046,'lit');
      glow(lost,0,.24,0,1.12,'#8ea8ff',.41);
      add(lost,{drop:drop.id});
    }
    canvas.dataset.remains=String(drops.size);
    light=lightRig(stage,root,renderer,snapshot,art,env);
    air=atmosphere(root,env,scene,detail,light,aperture);
    stage.updateMatrixWorld();
    obstacles.push(...new Set([...sections,...interactive.filter(p=>{
      const meta=p.userData.worldPick;
      return meta.part || ['landmark','device','camp'].includes(meta.role);
    })]));
    for(const part of obstacles) {
      const box=new T.Box3().setFromObject(part);
      if(!box.isEmpty()) bounds.set(part,{center:box.getCenter(new T.Vector3()),
        half:box.getSize(new T.Vector3()).multiplyScalar(.5)});
    }
    const current=sequence;
    const refresh=frame.refresh;
    art.commit(()=>{
      if(sequence!==current || context.isContextLost() || canvas.hidden) return;
      key=undefined;refresh();
    });
    renderer.shadowMap.needsUpdate=true;
  }
  function buildActors(data) {
    clearActors();
    live=group(stage);
    live.position.copy(origin);
    const add=(o,target)=>{o.userData.worldPick=target;tokens.push(o);};
    for(const m of [data.hero,...data.marks]) if(m.action) occupants.push(addActor(live,env,m,add));
    releaseFigures([...new Set(occupants.map(o=>o.sheet))]);
    hint=group(live);
    ring(hint,'#a1cfff',0,.043,0,.362,.029,'lit');
    for(const t of data.cells) {
      const p=group(live,t.x,t.y*rise+.036,t.z);
      const tint=t.danger?'#ff976d':t.reachable?'#a1cfff':'#8791a5';
      for(const s of [-1,1]) {
        box(p,tint,0,0,s*.48,.96,.01,.022,'lit');
        box(p,tint,s*.48,0,0,.022,.01,.96,'lit');
      }
      if(t.danger) for(const s of [-1,1]) box(p,tint,0,0,0,.67,.015,.028,'lit').rotation.y=s*.785;
    }
    lastSight=undefined;
  }

  function pick(x,y) {
    if(!viewport) return;
    const {w,h}=viewport;
    ray.setFromCamera(new T.Vector2(2*x/w-1,1-2*y/h),camera);
    let behind;
    for(const hit of ray.intersectObjects([...tokens,...interactive],true)) {
      if(!visible(hit.object) || hit.object.isSprite && !hit.object.userData.actor) continue;
      let obj=hit.object;
      while(obj && !obj.userData.worldPick) obj=obj.parent;
      if(!obj) continue;
      const target=obj.userData.worldPick;
      if(obj.userData.faded===3 || obj.userData.faded===2 &&
        hit.point.y>origin.y+viewport.player.y*rise+.69) continue;
      const masked=hit.object.userData.original &&
        aperture.cut(x,y,(hit.point.clone().project(camera).z+1)*.5,w,h,true);
      if(masked || hit.object.material?.transparent && !hit.object.isSprite) {
        // 淡出的柜子后有可见人物时让人物优先，但柜门仍可从未被人物占用的一侧选中。
        if(obj.userData.faded && hit.object.userData.original?.transparent===false)
          behind??=target;
        continue;
      }
      return target;
    }
    return behind;
  }
  function project(p,lift=0) {
    const v=world(p,lift).project(camera);
    return {x:(v.x+1)*viewport.w/2,y:(1-v.y)*viewport.h/2,depth:v.z};
  }
  function faceZones() {
    return occupants.filter(a=>a.unit.visible).map(({mark,sample:{cel}})=>
      faceBox(project(mark.role==='player'?viewport.player:mark,mark.lift??0),cel,cel.height*scale*camera.zoom));
  }
  // 上下两条可走面投在同一像素时，透过让视口选中下层。只用于已公开的落脚候选。
  function cutSurface(x,y,depth,tile) {
    const plate=tile && hiddenPlates.find(p=>p.y===tile.y && contains(p,tile));
    if(plate && !env.spans.includes(plate)) {
      if(!keepsArcade(plate)) return true;
      const q=world(tile).sub(world(viewport.player));
      if(q.y>.69 && q.x*forward.x+q.z*forward.z>aperture.uniforms.spGallery.value) return true;
      return aperture.cut(x,y,(depth+1)*.5,viewport.w,viewport.h);
    }
    return viewport && aperture.cut(x,y,(depth+1)*.5,viewport.w,viewport.h,false,plate?8:0);
  }
  function draw(snapshot,data,frame) {
    viewport=frame;
    const {w,h,near,quality,level}=frame;
    const setup=detailFor(w,near,!!data.cells.length,quality);
    const ratio=Math.min(devicePixelRatio,setup.pixels)*(level>=4?.8:1);
    const screen=[w,h,ratio].join('/');
    if(screen!==perspective) {
      renderer.setPixelRatio(ratio);
      renderer.setSize(w,h,false);
      perspective=screen;
    }
    renderer.info.autoReset=false;renderer.info.reset();
    renderer.shadowMap.enabled=true;renderer.shadowMap.autoUpdate=false;renderer.shadowMap.type=T.PCFShadowMap;
    aim(frame);
    const geometry=siteKey(snapshot);
    if(key!==geometry || setup.id!==detail?.id || setup.compact!==detail?.compact) {
      detail=setup;build(frame);key=geometry;
    }
    activeChunks=chunksFor?.(snapshot.scene.frame?.chunks)??{chunks:0,preload:0};
    if(actorsKey?.data!==data || actorsKey.revision!==frame.portraitRevision) {
      const signature=JSON.stringify([data.cells,data.marks.filter(m=>m.action).map(m=>[
        m.role,m.id,m.name,m.action,m.direction,m.lift,m.person,m.jobId,m.key,pos(m),m.still?.sheet,
        m.distress,m.departing,m.lit,
      ])]);
      if(actorsKey?.signature!==signature) buildActors(data);
      actorsKey={data,signature,revision:frame.portraitRevision};
      lastSight=undefined;
    }
    hint.visible=!!frame.hint;
    if(frame.hint) hint.position.copy(point(frame.hint));
    for(const actor of occupants) actor.pose(frame);
    const pose=occupants[0].sample;
    light.update(frame,camera,pose);
    for(const actor of occupants) actor.shadeBody(frame,camera,light);
    cutaway(frame);
    // 近景让出人物时，灯桩的灯芯与光晕同时隐退，四周的地面仍接收同一盏灯的暖光。
    for(const entry of light.entries) if(entry.flares) {
      const p=relative.copy(entry.p).add(origin).project(camera);
      const hidden=aperture.cut((p.x+1)*.5*w,(1-p.y)*.5*h,(p.z+1)*.5,w,h,true);
      entry.halo.visible=entry.active && !hidden;
      for(const flare of entry.flares) flare.visible=entry.halo.visible;
    }
    const weather=air.update(frame,camera,renderer);
    if(canvas.dataset.pose!==String(pose.cel.pose)) canvas.dataset.pose=String(pose.cel.pose);
    if(canvas.dataset.face!==pose.face) canvas.dataset.face=pose.face;
    if(canvas.dataset.action!==pose.motion) canvas.dataset.action=pose.motion;
    const targets=focus.render(stage,camera,detail.focus && env.allowed && level<4,guards,scale);
    flushMaterials();
    if(!displayed.has(canvas)) displayed.set(canvas,inspect);
    const cost=recordCost(canvas,renderer,{...library.usage(),targets,actors:occupants.length,
      ...activeChunks,water:weather.water});
    return {...cost,...weather,face:pose.face,pose:pose.cel.pose};
  }
  // 联验时从真实场景取坐标，平时不把整套人物、墙体和命中射线抄进 DOM。
  function inspect(points=[]) {
    if(!viewport || !root) return null;
    const {data,snapshot,walking,sky,player}=viewport;
    const {scene}=snapshot;
    return {origin:origin.toArray(),focus:viewport.center,world:viewport.world,scale,
      projection:points.map(p=>project(p,p.lift)),
      faces:faceZones(),directions:interactive.filter(o=>o.userData.guide).map(o=>({
        foot:pos(o.userData.guide),visible:o.visible,...project(o.userData.guide,.058),
      })),
      viewWidth:(camera.right-camera.left)/camera.zoom,
      layout:scene.frame?.layout,section:scene.frame?.section,
      sun:sky.sun,direction:light.dir.toArray(),day:!!sky.day,season:sky.season,
      wet:sky.wet,snow:sky.snow,wind:[sky.windX,sky.windZ],
      surface:env.weatherAt(player),stream:!!env.stream,spans:env.spans.length,
      impact:air.impactAt(player),opening:air.opening,glimpse:air.glimpse,cutaway:canvas.dataset.cutaway,
      remains:interactive.filter(o=>o.userData.worldPick.drop).map(o=>({
        id:o.userData.worldPick.drop,...project({x:o.position.x,y:o.position.y/rise,z:o.position.z},.23),
      })),
      active:light.entries.filter(e=>e.active).map(e=>({kind:e.kind,p:e.p.toArray(),radius:e.radius})),
      actors:occupants.filter(a=>a.unit.visible).map(actor=>{
        const {mark,sample:{cel,face,motion}}=actor;
        const p=mark.role==='player'?player:mark;
        return {id:mark.id,role:mark.role,pose:cel.pose,face,motion,art:cel.art,
          exposed:actor.exposed,foot:pos(p),pixel:project(p),isSprite:actor.unit.userData.sprite.isSprite,
          displayHeight:Math.abs(actor.unit.userData.sprite.scale.y)*scale*camera.zoom,shade:actor.readShade(),
          box:[cel.w,cel.h,cel.foot,cel.base,cel.height,mark.lift]};
      }),
      targets:scene.space.tiles.map(p=>({key:p.key,...project(p)})),
      links:scene.space.links.map(l=>({way:l.way,path:l.path.map(p=>({key:pos(p),height:p.y,...project(p,.012)}))})),
      parts:scene.space.parts.map(p=>({id:p.id,front:p.front.key,...project(partCenter(scene.space.deck,p),.39)})),
      moving:!!walking,route:walking?.motion,shadows:!!sky.sun,resources:library.usage(),...activeChunks};
  }
  function suspend() {
    reset();library.clear();focus.release();releaseFigures();
    viewport=perspective=undefined;displayed.delete(canvas);
    for(const k of ['light','sight','cutaway','remains','surface','foot','footPixel','detail','worldFoot',
      'moving','pose','face','action','weather','sense','season','phase','quality','level']) delete canvas.dataset[k];
    renderer.renderLists.dispose();
  }
  return {draw,project,pick,faceZones,cutSurface,suspend,dispose(){suspend();renderer.dispose();}};
}
