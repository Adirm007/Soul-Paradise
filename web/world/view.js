import * as T from './three.module.js';
import { group,release,ring,shade,glow,box,orb } from './materials.js';
import { figure,releaseFigures } from './figures.js';
import { makeDeck,makeLinks,makeMark,capsuleOccludes,cutawayRig } from './geometry.js';
import { partCenter,touchSurfaces } from './scene-catalog.js';
import { createLibrary,detailFor,recordCost } from './scene-assets/library.js';
import { releaseTerrain,foreground } from './terrain.js';
import { lightRig } from './lighting.js';
import { atmosphere,weatherLook } from './weather.js';
import { skyBackdrop,fieldSight } from './landscape.js';
import { batchCityShadows,disposeCityKit } from './scene-assets/city-kit-base.js';
import { riverSurface } from './water.js';
import { faceBox,poseFor,pos } from './render-clock.js';
import { axes,contains,environmentFor } from './scene-assets/layout.js';
import { inkAt } from './atlas.js';
import { createHD2D,qualityFor,qualityLevels } from './hd2d/pipeline.js';
import { hd2dCamera,frameCamera,streetHeight,streetAim,streetShot,streetFocus } from './hd2d/camera.js';
import { adoptWater } from './hd2d/water.js';
import { lookFor } from './hd2d/look.js';
import { cascadedSun } from './hd2d/lights.js';
import { litSpriteMaterial,SHADOW_LAYER } from './hd2d/sprite.js';
import { chainCompile } from './hd2d/volume.js';

export { createHD2D,qualityFor,hd2dCamera,frameCamera,adoptWater };

const displayed=new WeakMap(),keys=new WeakMap();
export function inspectView(canvas,points) {return displayed.get(canvas)?.(points)??null;}

const visible=node=>{
  for(let p=node;p;p=p.parent) if(!p.visible) return false;
  return true;
};
const clamp=t=>Math.max(0,Math.min(1,t));

// 只有走到侧渡的已知连接时才装配该处的水面。桥长由两个岸沿之间的格数决定，
// 不从楼层种子反推隐蔽支路。熄灯、仅有界灯或尚未公开两端时沿用原来的局部投影。
function riverView(scene) {
  if(scene.frame?.metre || !scene.wilderness || !scene.here.lit || scene.here.source==='stake' || !scene.here.outdoor) return scene;
  const link=scene.space.links.find(l=>l.from==='inlet' && (l.to==='islet'||l.to==='bank'));
  if(!link || link.path.length<3) return scene;
  const a=link.path[1],b=link.path.at(-2),x=(a.x+b.x)*.5,z=(a.z+b.z)*.5;
  const width=Math.abs(a.x-b.x)+1,depth=Math.abs(a.z-b.z)+1;
  const crossing={x,y:a.y,z,kind:'bridge',width,depth};
  const flow={north:'east',east:'south',south:'west',west:'north'}[link.side];
  const main=scene.wilderness.stream;
  // 侧渡两岸不会投影主桥。按入口轴和眼前的渡口对齐水道中线，保留两端各 16 格雾岸，
  // 避免踏上桥板、切回完整河道时水纹与岸线整体滑动。只补水面，不补主桥或另一岸的落脚点。
  const stream=main?{...main,crossing}:{
    x:width===1?x/2:x,y:a.y-2,z:depth===1?z/2:z,bed:a.y-4,
    width:width===1?Math.abs(x)+33:width,depth:depth===1?Math.abs(z)+33:depth,flow,crossing,
  };
  return {...scene,wilderness:{...scene.wilderness,stream}};
}

// 不随脚步、时间和相机重新生成整片。仅对已交付的可见几何、遮挡关系和实体状态取键。
function siteKey(snapshot) {
  if(keys.has(snapshot)) return keys.get(snapshot);
  const {scene,state}=snapshot,{frame,space,here,weather}=scene;
  const obscured=!here.lit || here.source==='stake';
  const landscape=obscured?[space.tiles,space.adjacent,space.links,space.marks]:[frame?.sections,frame?.components,frame?.fronts,scene.wilderness?.stream,
    scene.wilderness?.bridge,scene.wilderness?.landmark,scene.wilderness?.cliffs,space.landings,
    space.links.map(l=>[l.path,l.curve,l.access,l.broad,l.closed,l.side,l.from,l.to]),
    space.parts.map(p=>[p.id,p.x,p.y,p.open,p.angle,p.bodyWidth,p.bodyDepth,p.slots,
      p.id==='basket' && Object.keys(p.contents).length>0]),
    space.marks.filter(m=>!['person','foe'].includes(m.role))];
  const light=here.roomLight;
  const outlet=weather?.opening?[weather.sense,weather.opening,weather.kind,weather.wind,weather.intensity]:
    ['open','shelter'].includes(weather?.sense);
  const key=JSON.stringify([snapshot.saveId,snapshot.branchId,frame?.scene,frame?.layout,frame?.layoutVersion,frame?.fingerprint,frame?.metre,frame?.section,frame?.origin,
    obscured?null:scene.wilderness?.terrainV4,here.id,here.lit,here.source,here.outdoor,here.settled,state.on,scene.ground,space.deck,landscape,frame?.abutments,outlet,
    light && [light.item,light.on,light.at,light.lift],scene.wilderness?.anchor,scene.shelter,
    scene.trouble?.active,scene.trouble?.foe?.phase,scene.services?.map(s=>s.kind),
    scene.calendar?.season,frame?.kind==='wild' && scene.calendar?.season==='winter' && weather?.snow>.44,
    frame?.chunks?.[0]?.size,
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
  const lens=new T.Vector4();
  const count={value:0},ink={value:0},uniforms={spLens:{value:lens},spHoles:{value:points},spCount:count,spBodies:ink,
    spHeights:{value:lift},spAxes:{value:axes},spGallery:{value:.8}};
  const screen=/* glsl */`
    uniform vec4 spHoles[32];
    uniform int spCount;
    uniform int spBodies;
    uniform int spSection;
    uniform float spHeights[32];
    uniform vec4 spAxes;
    uniform float spGallery;
    // spHoles.z 是线性视深。用各自的深度还原相机竖轴坐标，再旋回世界高度。
    uniform vec4 spLens;
    float spHeight(vec4 at,float z) {
      float v=(gl_FragCoord.y-spLens.z)*z-(at.y-spLens.z)*at.z;
      return v*spAxes.x+(at.z-z)*spAxes.y;
    }
    float spGrain() {
      return fract(52.982*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))));
    }
    void spCut() {
      if(spSection==0) return;
      // 剖面只作用在相机的颜色通道。深度阴影、天气和规则仍使用完整楼板。
      if(spSection==3) discard;
      float z=spLens.x/(spLens.y-gl_FragCoord.z*spAxes.z);
      float px=spAxes.w*spHoles[0].z;
      if((spSection==9 || spSection==10) && spBodies>0) {
        float height=spHeight(spHoles[0],z)+spHeights[0];
        float dz=spHoles[0].z-z;
        vec2 delta=(gl_FragCoord.xy-spHoles[0].xy)*px;
        if(spSection==9) {
          // 顶板、岸坡和桥面碎屑取同一个屏幕样本。净空以下不切同层栏杆和踏面。
          if(height<=1.68 || dz<=0.) return;
          float r=length((delta-vec2(0.,.32))/vec2(4.94,3.62));
          float clear=(1.-smoothstep(.61,1.,r))*smoothstep(0.,.83,dz);
          if(spGrain()<clear) discard;
        } else if(height>1.35 && dz>0.) {
          // 野地实崖、塔和树冠按前距逐渐让出视野。扣掉立面高度贡献，保留对岸轮廓。
          float front=dz-(height-spHeights[0])*spAxes.y;
          float nearWeight=smoothstep(2.,10.,dz);
          float halfH=spLens.z*px;
          vec2 radius=mix(vec2(4.,3.08),max(vec2(9.,6.6),vec2(2.18,1.5)*halfH),nearWeight);
          float r=length((delta-vec2(0.,.45))/radius);
          float clear=smoothstep(.85,2.25,front)*smoothstep(1.35,2.21,height);
          if(spGrain()<clear*(1.-smoothstep(.62,1.15,r))) discard;
        }
      }
      if(spSection==6 && spBodies>0) {
        float h=spHeight(spHoles[0],z)+spHeights[0];
        if(h>0.036) discard;
      }
      if((spSection==5 || spSection==8) && spBodies>0) {
        // 仅城镇上层桥跨局部让视。低于净空的铺面不能再落到通用人物圆窗。
        vec2 delta=(gl_FragCoord.xy-spHoles[0].xy)*px;
        float dz=spHoles[0].z-z;
        float h=spHeight(spHoles[0],z)+spHeights[0];
        if(spSection==8 && h<1.7) return;
        float front=dz-(h-spHeights[0])*spAxes.y;
        float clear=smoothstep(-0.23,1.88,front)*(1.0-smoothstep(8.75,13.2,front));
        clear*=1.0-smoothstep(1.67,4.76,abs(delta.x));
        clear*=1.0-smoothstep(1.16,2.68,delta.y);
        clear*=smoothstep(.038,.83,h);
        if(spSection==8) clear*=.76*(1.0-smoothstep(.66,2.15,abs(delta.x)));
        if(spGrain()<clear) discard;
      }
      if((spSection==2 || spSection==4) && spBodies>0) {
        float front=spHoles[0].z-z;
        float height=spHeight(spHoles[0],z)+spHeights[0];
        // 梁架只剖到人物前方，远侧阶口、转台、后檐和承重券连在一起。
        if(height>0.69 && (spSection==2 || front-(height-spHeights[0])*spAxes.y>spGallery)) discard;
      }
      float edge=1.0;
      for(int i=0;i<spCount;i++) {
        vec4 at=spHoles[i];
        vec2 delta=gl_FragCoord.xy-at.xy;
        if(spSection==7 && i<spBodies) {
          vec2 offset=abs(delta)*spAxes.w*at.z;
          float front=at.z-z;
          float cloth=(1.0-smoothstep(.72,2.35,offset.x))*(1.0-smoothstep(.90,1.87,offset.y));
          if(front>.025 && spGrain()<cloth) discard;
        }
        vec2 mask=delta;
        if(i<spBodies) mask.x*=1.54;
        float d2=dot(mask,mask)*at.w*at.w;
        if(d2>=edge) continue;
        float dz=at.z-z;
        float h=spHeight(at,z)+spHeights[i];
        if(i==0 && abs(h)<0.065 && abs(dz)<1.36 && abs(delta.x)*px<0.69) return;
        // 画稿沿脚点竖直放置。背后的窗框、坡面和灯座不因自身高度较高而被掏穿。
        if(dz-(h-spHeights[i])*spAxes.y<=0.015 || h<0.038) continue;
        edge=d2;
        if(edge<0.52) discard;
      }
      if(edge<1.0 && spGrain()>smoothstep(0.52,1.0,edge)) discard;
    }
  `;
  function update(guards) {
    renderer.getDrawingBufferSize(size);
    count.value=ink.value=0;
    const px=2/(size.y*camera.projectionMatrix.elements[5]);
    lens.set(camera.near*camera.far,camera.far,size.y*.5,0);
    axes.set(camera.matrixWorld.elements[5]*px,camera.matrixWorld.elements[9],camera.far-camera.near,px);
    for(const q of guards) {
      p.copy(q).applyMatrix4(camera.matrixWorldInverse);
      const z=-p.z;
      if(z<=camera.near || z>=camera.far) continue;
      p.applyMatrix4(camera.projectionMatrix);
      const x=(p.x+1)*.5*size.x,y=(p.y+1)*.5*size.y;
      const radius=(q.aperture??.72)/(z*px);
      if(x<-radius || y<-radius || x>size.x+radius || y>size.y+radius) continue;
      lift[count.value]=q.lift??0;
      if(q.body) ink.value++;
      points[count.value++].set(x,y,z,1/radius);
      if(count.value===max) break;
    }
  }
  function cut(x,y,d,w,h,interactive=false,span=0) {
    const a=Math.floor(x*size.x/w)+.5,b=size.y-Math.floor(y*size.y/h)-.5;
    const z=lens.x/(lens.y-d*axes.z),px=axes.w*points[0].z;
    const heightAt=(q,i)=>((b-lens.z)*z-(q.y-lens.z)*q.z)*axes.x+(q.z-z)*axes.y+lift[i];
    const smooth=(lo,hi,z)=>{const t=clamp((z-lo)/(hi-lo));return t*t*(3-2*t);};
    const grain=52.982*((Math.floor(a)*.06711056+Math.floor(b)*.00583715)%1)%1;
    if(span===9 && ink.value) {
      const at=points[0];
      if(heightAt(at,0)<=1.68 || z>=at.z) return false;
      const r=Math.hypot((a-at.x)*px/4.94,((b-at.y)*px-.32)/3.62);
      if(grain<(1-smooth(.61,1,r))*smooth(0,.83,at.z-z)) return true;
    } else if(span && ink.value) {
      const at=points[0],depth=at.z-z;
      const height=heightAt(at,0);
      if(span===8 && height<1.7) return false;
      const front=depth-(height-lift[0])*axes.y;
      const deck=span===8?.76*(1-smooth(.66,2.15,Math.abs((a-at.x)*px))):1;
      const clear=deck*smooth(-.23,1.88,front)*(1-smooth(8.75,13.2,front))*
        (1-smooth(1.67,4.76,Math.abs((a-at.x)*px)))*
        (1-smooth(1.16,2.68,(b-at.y)*px))*smooth(.038,.83,height);
      if(grain<clear) return true;
    }
    let edge=1;
    for(let i=0;i<(interactive?ink.value:count.value);i++) {
      const q=points[i],dx=a-q.x,dy=b-q.y,dz=q.z-z;
      const mx=i<ink.value?dx*1.54:dx;
      const d2=(mx*mx+dy*dy)*q.w*q.w;
      if(d2>=edge) continue;
      const height=heightAt(q,i);
      if(i===0 && Math.abs(height)<.065 && Math.abs(dz)<1.36 && Math.abs(dx)*px<.69) return false;
      if(dz-(height-lift[i])*axes.y<=.015 || height<.038) continue;
      edge=d2;
      if(edge<.52) return true;
    }
    if(edge>=1) return false;
    return grain>smooth(.52,1,edge);
  }
  function bind(original,interactive,mode) {
    if(original.sectionMaterial) return original.sectionMaterial(mode,interactive?ink:count);
    const ghost=original.clone();
    // StandardMaterial.copy 会重置 defines，GLB 的 UV、顶点 AO 和檐脚分带必须沿用。
    if(original.defines) ghost.defines={...original.defines};
    const key=original.customProgramCacheKey();
    ghost.customProgramCacheKey=()=>key+'/sp-cut-7';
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

// 竖直精灵按同一投影平面做有墨像素拾取。保留逐阶截断的脚影和本场逐灯遮挡查询。
function paperLight(sprite) {
  const material=litSpriteMaterial(sprite.material.map);
  material.alphaTest=sprite.material.alphaTest;
  const {hdLight,hdRim,hdTexel,hdRimDir}=material.userData.hd2d;
  const origin=new T.Vector3(),dir=new T.Vector3(),delta=new T.Vector3(),right=new T.Vector3();
  const wick=new T.Vector3();
  // 只让手灯画稿中明亮的金色像素超过辉光阈值。
  chainCompile(material,'field-wick',shader=>{
    shader.uniforms.spWick={value:wick};
    shader.fragmentShader='uniform vec3 spWick;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      #ifdef USE_MAP
        vec2 d=(vMapUv-spWick.xy)/hdTexel*spWick.z;
        float core=step(0.0001,spWick.z)*(1.0-smoothstep(.3,1.,length(d)));
        outgoingLight+=vec3(4.9,2.25,.48)*core*smoothstep(.4,.9,diffuseColor.r)*smoothstep(.18,.7,diffuseColor.g);
      #endif
      #include <opaque_fragment>`);
  });
  sprite.material=material;
  sprite.raycast=function({ray,camera,near,far},hits) {
    if(!camera) return;
    origin.setFromMatrixPosition(sprite.matrixWorld);
    right.setFromMatrixColumn(camera.matrixWorld,0);
    dir.set(-right.z,0,right.x);
    const den=dir.dot(ray.direction);
    if(Math.abs(den)<1e-6) return;
    const distance=delta.subVectors(origin,ray.origin).dot(dir)/den;
    if(distance<near || distance>far) return;
    ray.at(distance,delta).sub(origin);
    const u=sprite.center.x+delta.dot(right)/sprite.scale.x;
    const v=sprite.center.y+delta.y*Math.max(.5,camera.matrixWorld.elements[5])/sprite.scale.y;
    if(inkAt(sprite.userData.cel,u,1-v,sprite.userData.flip))
      hits.push({object:sprite,point:delta.clone().add(origin),distance,uv:new T.Vector2(u,v)});
  };
  function update(cel,direct,local,frame,axis,feet,shelter,hero) {
    if(sprite.material!==material) {
      material.map=sprite.material.map;
      sprite.material=material;
    }
    const s=frame.sky,bright=frame.snapshot.scene.here.lit;
    const key=hdLight.value,rim=hdRim.value;
    key.setScalar(!bright?.32:direct && s.sun?.94:local?.72:s.outside?.49:.62);
    key.lerp(rim.set(direct?s.key:s.shade),bright?.32:.09);
    if(!shelter && s.rain) key.multiplyScalar(1-.1*s.rain);
    if(local) {
      const reach=Math.min(1,local.power);
      rim.copy(local.source.color);
      key.r+=rim.r*reach*.43;key.g+=rim.g*reach*.37;key.b+=rim.b*reach*.35;
      rim.multiplyScalar(.13+.45*reach);
      delta.subVectors(local.source.p,feet);delta.y-=.92;
    } else {
      delta.fromArray(s.dir);
      rim.set(s.key).multiplyScalar(!bright?0:direct?.19:.08);
    }
    hdRimDir.value.set(delta.dot(axis)*(sprite.userData.flip?-1:1),delta.y).normalize();
    hdTexel.value.set(1/cel.w,1/cel.h);
    const hand=hero && frame.snapshot.state.on && cel.gear?.find(g=>g.index>=0 && g.index<6);
    if(hand) wick.set(hand.point[0]/cel.w,1-hand.point[1]/cel.h,1/Math.max(2,.1*cel.h));
    else wick.set(0,0,0);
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
      const x=u*right.x+v*dir.x,z=u*right.z+v*dir.z;
      const n=support.normal,dy=n?.y?-(n.x*x+n.z*z)/n.y:0;
      pos.setXYZ(i,feet.x+x,support.y*(env.rise??.36)+dy+.018,feet.z+z);
    }
    pos.needsUpdate=true;
  }
  return {patch,update,read:()=>patch.visible?{y:pos.getY(0),clip:clip.toArray()}:null};
}

function addActor(root,env,mark,selectable) {
  const rise=env.rise??.36;
  const hero=mark.role==='player';
  const unit=figure(root,mark.action,mark.name,{id:mark.id,lift:mark.lift,still:mark.still});
  const body=unit.userData,ink=paperLight(body.sprite);
  const shadow=silhouette(root,env);
  const contact=shade(root,0,0,.9,.45,.017);
  contact.material=contact.material.clone();contact.material.opacity=.55;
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
    const support=env.trail?.walk(p)??env.layer.find(s=>Math.abs(s.y-p.y)<.022 && contains(s,p,.002));
    exposed=hero && !frame.walking?!!frame.snapshot.scene.weather?.exposed:env.weatherAt(p).exposed;
    const lift=mark.lift??0;
    torso.copy(feet);torso.y+=lift+.84;
    const direct=lights.directAt(torso);
    const local=lights.litBy(torso,p);
    right.setFromMatrixColumn(camera.matrixWorld,0);
    ink.update(sample.cel,direct,local,frame,right,feet,!exposed,hero);
    const sunlight=direct && (frame.sky.sun || !local || local.power<.28);
    shadow.update(sample.cel,ink.material.map,feet,right,sunlight && lights.dir,local,support,lift);
    contact.visible=!!support && support.kind!=='rung' && sample.motion!=='climb';
    if(contact.visible) {
      // 靴底压影的长轴随二维人物的肩线转，踏面不足时收回到原矩形。
      // 投影的方向另由太阳、手灯或现场灯决定，窄梯上不能将影子延伸到下一阶。
      const free=support.width/2-Math.abs(p.x-support.x)>.92 &&
        support.depth/2-Math.abs(p.z-support.z)>.92;
      const w=Math.min(.9,support.width),d=Math.min(.45,support.depth);
      const within=(v,c,r)=>Math.max(c-r,Math.min(c+r,v));
      contact.rotation.set(-Math.PI/2,free?-Math.atan2(right.z,right.x):0,0,'YXZ');
      if(support.normal) {
        const align=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),new T.Vector3().copy(support.normal).normalize());
        contact.quaternion.premultiply(align);
      }
      contact.scale.set(w,d,1);
      contact.position.set(within(p.x,support.x,(support.width-w)/2),support.y*rise+.026,
        within(p.z,support.z,(support.depth-d)/2));
    }
  }
  return {mark,unit,ink,contact,pose,shadeBody,anchor:feet,readShade:()=>({contact:contact.visible?contact.position.toArray():null,
      cast:shadow.read()}),get sheet(){return body.sprite.userData.cel.sheet;},
    get sample(){return sample;},get exposed(){return exposed;}};
}

export function createView(canvas,context) {
  let rise=.36,cascades,framing,lastCut;
  let field,fieldShadow;
  const trailShot={};
  const point=(p,lift=0)=>new T.Vector3(p.x,p.y*rise+lift,p.z);
  const renderer=new T.WebGLRenderer({canvas,context,alpha:true,antialias:false});
  const stage=new T.Scene(),camera=hd2dCamera();
  const ray=new T.Raycaster();
  ray.layers.set(0);
  const library=createLibrary(canvas),ghosts=new Map(),aperture=apertures(renderer,camera);
  const origin=new T.Vector3(),aimPoint=new T.Vector3(),focus=new T.Vector3();
  const sky=skyBackdrop(stage,T);
  let hd,look,water,leaves,sun,lastShadow,reflection;
  const sections=[],interactive=[],occupants=[],tokens=[],obstacles=[];
  const guards=[],bounds=new Map(),hiddenPlates=[];
  let key,root,live,env,light,air,hint,viewport,actorsKey,perspective,detail,scale,lastSight;
  let chunksFor,activeChunks,sequence=0;
  function world(p,h=0) {return point(p,h).add(origin);}
  function clearActors() {
    for(const actor of occupants) {actor.ink.material.dispose();actor.contact.material.dispose();}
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
    water?.dispose();
    cascades?.dispose();cascades=undefined;
    framing?.dispose();framing=lastCut=undefined;
    if(fieldShadow){
      fieldShadow.removeFromParent();
      disposeCityKit(fieldShadow);
      fieldShadow=undefined;
    }
    if(field){fieldSight(field);field=undefined;}
    water=leaves=sun=reflection=lastShadow=undefined;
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
    const near=combat?Math.min(.51,lens):lens;
    // 探索视宽沿用原有步行尺度，在焦平面换算为透视相机的距离。
    const width=combat?9.8:crossing?12.1:open?19.6:16;
    const height=combat?8.2:crossing?9.7:open?14.85:12.5;
    let pitch=0,halfH=open?streetHeight(w,h,near):.5*Math.max(height+(5.3-height)*near,(width+(6.2-width)*near)*h/w);
    aimPoint.copy(point(center,open?streetAim(near):.73+.1*lens));
    trailShot.settling=false;
    const beds=scene.shelter?.beds;
    if(!combat&&!crossing&&beds?.length&&scene.space.deck) {
      // 扎营后以旅人和铺位共同构图。临崖的向前探镜会把身后整排铺位挤出画布。
      const bounds=new T.Box3().setFromPoints([point(frame.world??center)]);
      const offset=point(scene.frame?.origin??{x:0,y:0,z:0});
      for(const bed of beds) for(const p of [bed,bed.end]) bounds.expandByPoint(point(p).add(offset));
      const target=bounds.getCenter(new T.Vector3());
      target.y+=.85;
      aimPoint.lerp(target,1-near);
      const radius=bounds.getSize(new T.Vector3()).length()*.5+1;
      halfH=Math.max(halfH,(1-near)*radius*Math.max(1,h/w)*1.18);
    } else if(open&&scene.frame?.metre&&scene.here.lit&&scene.here.source!=='stake') {
      const shot=streetShot(trailShot,environmentFor(scene).trail,frame.player,frame);
      aimPoint.x+=shot.x-frame.player.x;
      aimPoint.y+=shot.y-frame.player.y-streetAim(near);
      aimPoint.z+=shot.z-frame.player.z;
      halfH=shot.halfH;pitch=shot.pitch;
    }
    frameCamera(camera,{mode:combat?'battle':scene.here.outdoor?'street':'room',
      angle,lens:near,aim:aimPoint,halfH,pitch,w,h,ms:frame.ms,reduced:frame.reduced});
    if(open) look.dof.sharpNear=streetFocus(camera,point(frame.world??center));
    scale=h/(2*camera.userData.hd2d.now.halfH);
  }
  function preset(frame) {
    const s=frame.sky,{scene}=frame.snapshot;
    const wild=scene.frame?.kind==='wild' && !s.day;
    const id=s.day?s.p<.2?'dawn':s.p>.79?'dusk':'noon':wild?'eternalNight':'cityNight';
    return weatherLook(lookFor({id,sky:s.top,fog:s.fog},{
      room:!scene.here.outdoor,lit:scene.here.lit?'lit':'pitch',weather:scene.weather?.kind,
      time:s.day?id:'night',wild
    }),frame);
  }
  // 保留逐灯遮挡、窗孔投影和点灯时序。水面取同一份实时灯位，灯芯只在 HDR 通道发光。
  function prepareLight() {
    sun=stage.children.find(o=>o.isDirectionalLight);
    cascades=cascadedSun(stage,sun);
    Object.assign(sun.shadow,{normalBias:.02,bias:-.0002,radius:3});
    reflection=light.entries.map(entry=>{
      const lamp={position:new T.Vector3(),color:entry.color,intensity:0};
      if(entry.kind==='stake') {
        // 局部受光和足点仍由 litTiles 判定。只在原灯芯处提供高亮像素。
        const core=new T.Mesh(new T.CylinderGeometry(.031,.052,.104,7),
          new T.MeshBasicMaterial({color:new T.Color(10,5.6,1.55),toneMapped:false}));
        core.position.copy(entry.p);
        core.raycast=()=>{};core.userData.temporary=true;
        entry.core=core;root.add(core);
      }
      return lamp;
    });
  }
  function daylight(frame,pose) {
    light.update(frame,camera,pose);
    const s=frame.sky;
    // 有照明的野地由现场光照统一控制。未知区和桩灯不获得天空反射。
    const openField=env.allowed&&s.outside&&s.biome;
    const moon=s.outside && !s.day;
    sun.castShadow=s.sun || moon;
    if(!env.allowed) sun.castShadow=false;
    if(sun.castShadow) {
      const stamp=[frame.angle,scale,frame.w,frame.h,camera.userData.hd2d.now.elevation,...s.dir].join('/');
      if(lastShadow?.stamp!==stamp || lastShadow.center.distanceToSquared(aimPoint)>.42) {
        cascades.fit(camera,aimPoint,light.dir);
        lastShadow={stamp,center:aimPoint.clone(),position:sun.position.clone(),target:sun.target.position.clone()};
        renderer.shadowMap.needsUpdate=true;
      } else {
        sun.position.copy(lastShadow.position);sun.target.position.copy(lastShadow.target);
      }
    } else {lastShadow=undefined;cascades.fit(camera,aimPoint,light.dir);}
    if(stage.fog) {
      // 远坡的淡出距离相对焦平面，避免变焦时露出谷底接缝。
      const distance=camera.position.distanceTo(aimPoint);
      stage.fog.near=distance+(openField?7:Math.max(3,7-s.mist*3));
      stage.fog.far=openField?distance+62:stage.fog.near+17-s.mist*4;
    }
    for(const [i,entry] of light.entries.entries()) {
      const lamp=reflection[i];
      lamp.position.copy(entry.p).add(origin);
      // HD 水面倒影没有同层格遮罩，桩灯只走经过 spSeat 的地表通道。
      lamp.intensity=entry.kind==='stake'?0:entry.intensity*4.8;
      entry.halo.visible=false;
      for(const flare of entry.flares??[]) flare.visible=false;
    }
  }
  // 细栏杆可能穿过两条射线中间。将组件包围盒投影到相机的右、上、深度三轴，
  // 只给覆盖已知目标的候选件挂切片材质。实际遮挡由片元深度决定。
  const relative=new T.Vector3(),right=new T.Vector3(),up=new T.Vector3(),forward=new T.Vector3();
  function obscures(o,targets,margin=0,minHeight=.031) {
    const b=bounds.get(o);
    if(!b) return false;
    const {center,half}=b;
    const extent=v=>Math.abs(v.x)*half.x+Math.abs(v.y)*half.y+Math.abs(v.z)*half.z;
    const w=extent(right),h=extent(up),d=extent(forward);
    return targets.some(p=>{
      relative.subVectors(center,p);
      const front=relative.dot(forward);
      if(relative.y+half.y<=-(p.lift??0)+minHeight || front+d<=-.12-(p.lift??0)*forward.y) return false;
      sight.subVectors(camera.position,p);
      const depth=sight.dot(forward);
      if(depth<camera.near || front-d>=depth) return false;
      const radius=(margin || p.radius || .42)*Math.max(.2,1+(d-front)/depth);
      // 透视下，保护点到相机的连线会向画心收拢。按包围盒的前后半深扩张投影。
      const overlaps=(axis,halfSize)=>{
        const slope=sight.dot(axis)/depth;
        return Math.abs(relative.dot(axis)-slope*front)<halfSize+radius+Math.abs(slope)*d;
      };
      return overlaps(right,w) && overlaps(up,h) &&
        capsuleOccludes(b.box,p,camera.position,Math.max(radius,1.2));
    });
  }
  const sight=new T.Vector3();
  // 只检测眼前的独立树冠。这里的包围盒和脚点都在当前野地的局部坐标中。
  const trailEye=new T.Vector3(),chest=new T.Vector3(),nearTree=new T.Vector3();
  function clearTrail(player) {
    trailEye.copy(camera.position).sub(origin);
    chest.set(player.x,player.y+.91,player.z);
    const right=relative.setFromMatrixColumn(camera.matrixWorld,0);
    const dx=-right.z,dz=right.x;
    // 竖屏的机位比横屏远。按树冠近缘与镜头的实际距离筛选。
    const eyeDepth=(trailEye.x-player.x)*dx+(trailEye.z-player.z)*dz;
    fieldSight(field,(box,hidden)=>{
      if(box.max.y<player.y+.26)return false;
      const offset=box.getCenter(nearTree).sub(chest);
      const depth=offset.x*dx+offset.z*dz;
      const extent=.5*(Math.abs(dx)*(box.max.x-box.min.x)+Math.abs(dz)*(box.max.z-box.min.z));
      if(depth<.22||depth-extent>eyeDepth)return false;
      const radius=(hidden?.32:0)+Math.min(2.15,1.26+depth*.072);
      if(Math.abs(offset.dot(right))>radius+.55*((box.max.x-box.min.x)+(box.max.z-box.min.z)))return false;
      return capsuleOccludes(box,chest,trailEye,radius);
    });
  }

  // 整栋剖面只看人物到镜头的实际射线。
  // 把脚下至肩头的线段扩到箱体上测试，不能错切在人物斜后方的另一栋楼。
  function cutsSight(box,p) {
    sight.subVectors(camera.position,p);
    let from=.035,to=sight.length();
    sight.normalize();
    for(const axis of ['x','z','y']) {
      const radius=box.half[axis]+(axis==='y'?(p.body?.94:.32):(p.body?.44:.28));
      const delta=box.center[axis]-p[axis],speed=sight[axis];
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
    // 桥板厚度以米计，脚点与桥面标高则以级计。逐跨判定，走到桥头时立即更新。
    const under=span=>(span.y-player.y)*rise-(span.thickness??.25)>1.7 && contains(span,player);
    const canopy=env.kind==='wild'?env.decks.filter(under):[];
    const turn=Math.round(angle*36),zoom=Math.round(frame.lens*10);
    const state=[turn,zoom,scale,camera.userData.hd2d.now.elevation,frame.w,frame.h,frame.orbiting,hint && pos(hint),walking?.index,
      walking?Math.floor(walking.progress*3):pos(player),!!frame.cue?.fallen,...env.spans.map(under),
      ...canopy.map(p=>p.deck)].join('/');
    if(state===lastSight) {
      if(walking && guards[0]) guards[0].copy(world(player,.91));
      aperture.update(guards);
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
    aperture.update(guards);
    const faded=[],nearHouses=new Set();
    hiddenPlates.length=0;
    hiddenPlates.push(...canopy);
    // 当整面街屋位于人物和镜头之间时，在一条连续的窗台线收住。屋后不生成室内陈设。
    // 身旁的出口仅局部让出路标，远处的出口不能连带剖开整排房屋。
    const foot=world(player);
    const wildFront=env.kind==='wild' && scene.here.outdoor && env.allowed;
    const eyeLine=[guards[0]],wideRadius=Math.max(10.5,1.26*frame.h/scale);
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
      const component=part.userData.component?.part;
      let mode=0;
      if(canopy.length && (part.userData.terrainDetail || component==='grade' || component==='apron')) {
        mode=9;
      } else if(wildFront && (component==='ridge' || component==='monument' || component==='skyline' ||
        component==='grove') && obscures(part,eyeLine,wideRadius,1.35)) {
        mode=10;
      } else if(cut?.kind==='ceiling') {
        mode=cut.planes?.some(keepsArcade)?4:3;
        if(cut.planes) hiddenPlates.push(...cut.planes);
      } else if(cut?.kind==='span' && under(cut.span)) {
        if(env.kind==='wild' && cut.profile) {
          // 溪谷两桥重叠时整座上桥按覆层退隐，避免把低桥和栏杆圈在网点里。
          // 模式 3 只剔除颜色片元，梁、券、端枕仍完整投影、挡雨。
          mode=3;
          if(cut.profile==='deck') hiddenPlates.push(cut.span);
        } else if(!cut.profile || cut.profile==='deck') {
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
      // 过桥和踏入引道时，严禁通用遮挡再次把同层桥板、栏杆、桥头座切开。
      if(!mode && !(cut?.kind==='span' && cut.profile) &&
        (!meta?.part || meta.part!==selected?.id) && obscures(part,meta?bodies:targets)) mode=1;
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
    makeDeck(root,space,frame.angle,riverView(scene),add,art,sections);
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
    prepareLight();
    if(hd.supported && (env.stream||env.wildV4)) {
      water=adoptWater(root,hd.layers.water,{shared:hd.shared,look,maps:art.waterMaps()});
    }
    air=atmosphere(root,env,scene,detail,light,aperture,hd);
    leaves=foreground(stage,art,env,scene);
    cascades.bind(root);
    if(env.wildV4){
      field=root.children.find(o=>o.userData.field);
      if(field){
        sun.shadow.camera.layers.enable(SHADOW_LAYER);
        fieldShadow=batchCityShadows(field,SHADOW_LAYER,{localToRoot:true});
      }
      framing=cutawayRig(root);
    }
    stage.updateMatrixWorld();
    obstacles.push(...new Set([...sections,...interactive.filter(p=>{
      const meta=p.userData.worldPick;
      return meta.part || ['landmark','device','camp'].includes(meta.role);
    })]));
    for(const part of obstacles) {
      const box=new T.Box3().setFromObject(part);
      if(!box.isEmpty()) bounds.set(part,{box,center:box.getCenter(new T.Vector3()),
        half:box.getSize(new T.Vector3()).multiplyScalar(.5)});
    }
    const current=sequence;
    const refresh=frame.refresh;
    art.commit(()=>{
      if(sequence!==current || context.isContextLost() || canvas.hidden) return;
      key=undefined;refresh?.();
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
      if(!visible(hit.object) || hit.object.userData.noPick || hit.object.isSprite && !hit.object.userData.actor) continue;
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
  function spriteBox(actor) {
    const {unit,sample:{cel}}=actor;
    const s=unit.userData.sprite;
    const p=s.getWorldPosition(new T.Vector3());
    const dy=s.scale.y/Math.max(.5,camera.matrixWorld.elements[5]);
    const bottom=p.clone();bottom.y-=s.center.y*dy;
    p.y+=(1-s.center.y)*dy;
    bottom.project(camera);p.project(camera);
    const height=(p.y-bottom.y)*viewport.h*.5;
    return {height,center:{x:(1+p.x)*viewport.w*.5,y:(1-p.y)*viewport.h*.5+height*cel.base}};
  }
  function faceZones() {
    return occupants.filter(a=>a.unit.visible).map(actor=>{
      const {height,center}=spriteBox(actor);
      return faceBox(center,actor.sample.cel,height);
    });
  }
  // 上下两条可走面投在同一像素时，透过让视口选中下层。只用于已公开的落脚候选。
  function cutSurface(x,y,depth,tile) {
    const plate=tile && hiddenPlates.find(p=>p.y===tile.y && contains(p,tile));
    if(tile && env.onSpan(tile)) {
      if(!plate) return false;
      if(env.kind==='wild') return true;
    }
    if(plate && !env.spans.includes(plate)) {
      if(env.kind==='wild' && env.decks.includes(plate))
        return aperture.cut(x,y,(depth+1)*.5,viewport.w,viewport.h,false,9);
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
    const tier=qualityFor(frame);
    if(hd?.quality!==tier) {
      if(hd) {reset();hd.dispose();}
      hd=createHD2D(renderer,{quality:tier});
      perspective=undefined;
    }
    const ratio=Math.min(devicePixelRatio,setup.pixels,qualityLevels[tier].ratio)*(level>=4?.8:1);
    const screen=[w,h,ratio].join('/');
    if(screen!==perspective) {
      hd.resize(w,h,ratio);
      perspective=screen;
    }
    setup.shadow=tier==='compact'?1024:2048;
    look=preset(frame);
    hd.setPreset(look);
    sky.update(frame);
    renderer.info.autoReset=false;renderer.info.reset();
    renderer.shadowMap.enabled=true;renderer.shadowMap.autoUpdate=false;renderer.shadowMap.type=T.PCFShadowMap;
    rise=snapshot.scene.frame?.metre?1:.36;
    aim(frame);
    const geometry=siteKey(snapshot);
    focus.copy(point(frame.world??frame.center,.9));
    const rebuilt=key!==geometry || setup.id!==detail?.id || setup.compact!==detail?.compact;
    if(rebuilt) {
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
    daylight(frame,pose);
    for(const actor of occupants) actor.shadeBody(frame,camera,light);
    cutaway(frame);
    const changing=framing?.update(camera,point(frame.world??frame.center),Math.min(.25,(frame.ms-(lastCut??frame.ms-16))*.001),frame.reduced,false);
    if(field)clearTrail(frame.player);
    lastCut=frame.ms;
    for(const entry of light.entries) if(entry.core) {
      // 铜罩的原件包含不透明内胆。将亮芯沿原投影射线移至灯罩表面，
      // 仍受人物与前景深度遮挡。光源和点选坐标保持在真实灯芯处。
      const p=relative.copy(entry.p).add(origin);
      entry.core.position.copy(entry.p).addScaledVector(sight.subVectors(camera.position,p).normalize(),.145);
      p.project(camera);
      entry.core.visible=entry.active && !aperture.cut((p.x+1)*.5*w,(1-p.y)*.5*h,(p.z+1)*.5,w,h,true);
    }
    leaves?.update(frame,camera,faceZones());
    const weather=air.update(frame,camera,renderer,look);
    if(water) {
      water.sync();
      if(env.stream) riverSurface(hd.layers.water,env.stream,look,frame.sky,camera.position.distanceTo(aimPoint));
    }
    if(canvas.dataset.pose!==String(pose.cel.pose)) canvas.dataset.pose=String(pose.cel.pose);
    if(canvas.dataset.face!==pose.face) canvas.dataset.face=pose.face;
    if(canvas.dataset.action!==pose.motion) canvas.dataset.action=pose.motion;
    const feet=point(frame.player);
    const sharp=occupants.filter(a=>a.unit.visible && (a.mark.role==='player' ||
      a.anchor.distanceToSquared(feet)<36)).map(actor=>({
        point:world(actor.mark.role==='player'?frame.player:actor.mark,actor.mark.lift??0),
        height:actor.sample.cel.height
      }));
    if(frame.hint) sharp.unshift({point:world(frame.hint),height:.75});
    const anchor=snapshot.scene.wilderness?.anchor;
    if(anchor?.foot) sharp.unshift({point:world(anchor.foot),height:1.7});
    for(const entry of light.entries) if(entry.kind==='stake'&&entry.active)
      sharp.unshift({point:entry.p.clone().add(origin),height:.9});
    for(const e of snapshot.scene.exits) if(e.gate) sharp.push({point:world(e.gate),height:2,protectText:true});
    for(const p of snapshot.scene.space.marks) if(p.front) sharp.push({point:world(p),height:1.35});
    // 首次展开或换景时先批量提交着色器，由浏览器并行编译，避免逐个绘制时同步等待。
    const precompile=rebuilt&&hd.supported;
    if(precompile) {
      const previous=renderer.getRenderTarget(),target=new T.WebGLRenderTarget(1,1,{depthBuffer:false});
      try {
        renderer.setRenderTarget(target);
        cascades.render(()=>renderer.compile(stage,camera));
      } finally {
        renderer.setRenderTarget(previous);
        target.dispose();
      }
    }
    const stats=cascades.render(()=>hd.render(stage,camera,{seconds:frame.reduced?0:frame.ms*.001,
      focus,sharp,framing:!!leaves||!!env.wildV4,ground:focus.y-.9,sun,lamps:reflection,reduced:frame.reduced}));
    // 视锥外的材质可能尚未绘制，先完成首次链接检查，再允许后续换景释放它们。
    if(precompile) for(const program of renderer.info.programs) program.getUniforms();
    // targets 仍记录全档移轴焦带是否启用，独立统计实际执行的管线通道。
    const targets=Number(hd.supported && hd.quality!=='compact' && look.dof.tilt>0);
    flushMaterials();
    if(!displayed.has(canvas)) displayed.set(canvas,inspect);
    const cost=recordCost(canvas,renderer,{...library.usage(),targets,actors:occupants.length,
      ...activeChunks,water:weather.water,passes:stats.passes,waterMeshes:water?.count??0,tier});
    return {...cost,...weather,continuous:!!(weather.continuous||changing||camera.userData.hd2d.blend<1||frame.ms-trailShot.at<600||trailShot.settling),
      face:pose.face,pose:pose.cel.pose};
  }
  // 联验时从真实场景取坐标，平时不把整套人物、墙体和命中射线抄进 DOM。
  function inspect(points=[]) {
    if(!viewport || !root) return null;
    const {data,snapshot,walking,sky,player}=viewport;
    const {scene}=snapshot;
    // 按物种计数，一棵树拆成树皮、叶簇等多个材质槽时只计一次。
    const nature={...field?.userData.fieldCounts};
    for(const node of sections) if(node.name.startsWith('nature.') && node.children[0]?.isInstancedMesh)
      nature[node.name]=node.children[0].count;
    return {origin:origin.toArray(),focus:viewport.center,world:viewport.world,scale,
      projection:points.map(p=>project(p,p.lift)),
      faces:faceZones(),directions:interactive.filter(o=>o.userData.guide).map(o=>({
        foot:pos(o.userData.guide),visible:o.visible,...project(o.userData.guide,.058),
      })),
      viewWidth:viewport.w/scale,fov:camera.fov,quality:hd.quality,hd2d:hd.supported,
      nature,biome:sky.biome,waterMeshes:water?.count??0,wetness:look.wetness,snowCover:look.snowCover,
      layout:scene.frame?.layout,section:scene.frame?.section,
      sun:sky.sun,direction:light.dir.toArray(),day:!!sky.day,season:sky.season,
      wet:sky.wet,snow:sky.snow,wind:[sky.windX,sky.windZ],
      surface:env.weatherAt(player),stream:!!env.stream,spans:env.spans.length,
      impact:air.impactAt(player),opening:air.opening,glimpse:air.glimpse,cutaway:canvas.dataset.cutaway,
      remains:interactive.filter(o=>o.userData.worldPick.drop).map(o=>({
        id:o.userData.worldPick.drop,...project({x:o.position.x,y:o.position.y/rise,z:o.position.z},.23),
      })),
      active:light.entries.filter(e=>e.active).map(e=>({kind:e.kind,p:e.p.toArray(),radius:e.radius,
        pool:e.kind==='stake'?look.stakePool:undefined})),
      actors:occupants.filter(a=>a.unit.visible).map(actor=>{
        const {mark,sample:{cel,face,motion}}=actor;
        const p=mark.role==='player'?player:mark;
        return {id:mark.id,role:mark.role,pose:cel.pose,face,motion,art:cel.art,
          exposed:actor.exposed,foot:pos(p),pixel:project(p),isSprite:actor.unit.userData.sprite.isSprite,
          displayHeight:spriteBox(actor).height,shade:actor.readShade(),
          box:[cel.w,cel.h,cel.foot,cel.base,cel.height,mark.lift]};
      }),
      targets:scene.space.tiles.map(p=>({key:p.key,...project(p)})),
      links:scene.space.links.map(l=>({way:l.way,path:l.path.map(p=>({key:pos(p),height:p.y,...project(p,.012)}))})),
      parts:scene.space.parts.map(p=>({id:p.id,front:p.front.key,...project(partCenter(scene.space.deck,p),.39)})),
      moving:!!walking,route:walking?.motion,shadows:!!sky.sun,resources:library.usage(),...activeChunks};
  }
  function suspend() {
    reset();library.clear();sky.dispose();hd?.dispose();hd=look=undefined;releaseFigures();
    Object.assign(camera.userData.hd2d,{mode:null,now:null,from:null});
    viewport=perspective=detail=activeChunks=undefined;displayed.delete(canvas);
    for(const k of ['light','sight','cutaway','remains','surface','foot','footPixel','detail','worldFoot',
      'moving','pose','face','action','weather','sense','season','phase','quality','level']) delete canvas.dataset[k];
    renderer.renderLists.dispose();
  }
  return {draw,project,pick,faceZones,cutSurface,suspend,dispose(){suspend();renderer.dispose();}};
}
