import * as T from './three.module.js';
import {finishResponse} from './scene-catalog.js';
import {axes,grain,heightAt,rise,yawFor,widthOf,depthOf} from './scene-assets/layout.js';
import {lampGLSL as directLight} from './lighting.js';
import {createParticles} from './hd2d/particles.js';
import {fieldLight,unlitLook} from './hd2d/look.js';
import {createWater,waterGLSL} from './water.js';
import {paintSurfaces,fieldSurface,fieldLampGLSL} from './pigment.js';
import {wildBiome} from './landscape.js';
import {hd2dMaterial,disposeCityMaterial} from './scene-assets/city-kit-base.js';

// 在原有逐灯可见性、阻挡距离和桩灯遮罩之内提高斜照踏面的反射。半径外仍严格为零。
const lampGLSL='uniform float spTrail;\n'+directLight.replace('float light=max(0.0,dot(n,toLamp));',`
  float light=max(0.0,dot(n,toLamp));
  float tread=spTrail*smoothstep(.25,.88,n.y);
  gain*=1.+tread*(.05+.49*smoothstep(.12,.8,range/reach));
  `).replace('sheen*glint','(sheen+tread*.18)*glint')+fieldLampGLSL;

const clamp=t=>Math.max(0,Math.min(1,t));
const still=()=>{};
const tau=Math.PI*2;
const wrap=n=>n-Math.floor(n);

// 每帧把 skyFor 已插值的地表余湿与积雪交给同一个 Look。pipeline.render 在主绘制前
// 调用 setSurfaceWeather(look)，包括停雨后、转室内、切换到仅能摸索的暗处。
export function weatherLook(look,frame) {
  const {sky:s,snapshot:{scene},data}=frame;
  const allowed=s.allowed && scene.here.lit && scene.here.source!=='stake';
  const field=fieldLight(s,allowed);
  const open=allowed && s.outside && s.visible;
  look.ambient=field.ambient;
  look.solar=field.solar;
  look.wetness=open?clamp(s.wet):0;
  look.snowCover=open?clamp(s.snow):0;
  look.stakePool=scene.wilderness?.anchor?.remaining>0?8.6:0;
  look.particles=[];
  if(!allowed) {
    look.grade.vignette=.52;
    look.grade.contrast=1.08;
    Object.assign(look.ao,{intensity:1,power:1.6});
    look.dof.tilt=0;
    look.exposure=scene.here.lit?1.13:.87;
    return unlitLook(look);
  }
  if(field.wild) Object.assign(look.fog,field.fog);
  if(open) {
    if(s.rain>0) look.particles.push('rain');
    if(s.flakes>0) look.particles.push('snow');
    if(!data.cells.length) {
      if(s.rain<.2 && s.flakes<.15) look.particles.push('dust');
      if(!s.day && scene.frame?.kind==='wild' && ['forest','fen'].includes(s.biome??scene.ground) &&
         s.season!=='winter' && s.rain<.17 && s.flakes<.05) look.particles.push('firefly');
      if(s.biome && s.rain<.12 && s.flakes<.05) {
        if(s.biome==='fen') look.particles.push('spore');
        if(s.biome==='slate') look.particles.push('ember');
        if(s.biome==='reef' && scene.wilderness?.stream) look.particles.push('spray');
      }
    }
    if(!field.wild) {
      look.fog.density+=s.mist*.029+s.rain*.005+s.flakes*.007;
      look.fog.falloff*=1-.3*s.mist;
    } else {
      const marsh=s.biome==='fen',ice=s.biome==='ice',shore=marsh || s.biome==='reef';
      look.shafts=marsh?.04:.026;
      look.water.shallow=ice?'#508095':marsh?'#295149':shore?'#236078':look.water.shallow;
      look.water.deep=ice?'#123144':marsh?'#0e2326':shore?'#092332':look.water.deep;
      if(!data.cells.length) Object.assign(look.dof,{nearRamp:4.6,farRamp:15,farCoC:5,tilt:.35});
    }
  }
  if(data.cells.length) {
    Object.assign(look.dof,{focusHalf:6,tilt:0,farCoC:3,nearCoC:4});
  } else if(field.openNight) {
    look.grade.shadows=[.89,.97,1.12];
    look.grade.highlights=[1.09,1,.85];
    if(field.wild) {
      const warm=['clay','slate','ruin'].includes(s.biome);
      look.grade.shadows=warm?[.99,.96,1.12]:[.9,.99,1.14];
      look.grade.vignette=.24;
      look.grade.contrast=1.02;
      look.ao.intensity=.76;
    }
  }
  return look;
}

// 红通道取最高接触面，绿通道取承托面，蓝通道保留踏步与桥、水的区别。
// 数据按现场裁切后在世界格线上栅格化。屋顶退隐只改变显示材质，不重算遮雨。
function catchment(env,scene,compact) {
  const foot=scene.space.foot;
  const exposed=env.allowed && scene.here.outdoor && ['open','shelter'].includes(scene.weather?.sense);
  const size=exposed?(compact?6:10):1;
  const levels=exposed?env.levels:[];
  const extent=(k,d)=>{
    const a=levels.map(p=>p[k]-p[d]/2),b=levels.map(p=>p[k]+p[d]/2);
    const from=Math.floor(Math.min(foot[k],...a))-8,to=Math.ceil(Math.max(foot[k],...b))+8;
    if(!exposed) return [0,1];
    // 正常+近看以及两侧预载带。超长道路按脚点所在分区保留邻区。
    const chunk=12*Math.floor(foot[k]/12);
    return [Math.max(chunk-30,from),Math.min(chunk+42,to)];
  };
  const [x0,x1]=extent('x','width'),[z0,z1]=extent('z','depth');
  const width=Math.round((x1-x0)*size),depth=Math.round((z1-z0)*size);
  const samples=new Float32Array(width*depth*4);
  const oy=env.origin.y*rise;
  for(let i=0;i<samples.length;i+=4) samples[i]=samples[i+1]=-10000;
  function cover(p,kind,height,support=false) {
    const lo=Math.max(0,Math.floor((p.x-x0-p.width/2)*size));
    const top=Math.max(0,Math.floor((p.z-z0-p.depth/2)*size));
    const hi=Math.min(width,Math.ceil((p.x-x0+p.width/2)*size));
    const end=Math.min(depth,Math.ceil((p.z-z0+p.depth/2)*size));
    for(let v=top;v<end;v++) for(let u=lo;u<hi;u++) {
      const y=height(x0+(u+.5)/size,z0+(v+.5)/size)+oy;
      const i=(v*width+u)*4;
      if(support && y>samples[i+1]) samples[i+1]=y;
      if(samples[i]>y+.001) continue;
      if(Math.abs(samples[i]-y)>.001 || kind>samples[i+2]) samples[i+2]=kind;
      samples[i]=y;samples[i+3]=1;
    }
  }
  if(exposed) {
    if(env.stream) cover(env.stream,4,()=>env.stream.y*rise,true);
    for(const p of env.fringe?.fringe.values()??[]) {
      const [a,b,c,d]=p.corners;
      cover({...p,width:1,depth:1},0,(x,z)=>{
        const u=clamp(x-p.x+.5),v=clamp(z-p.z+.5);
        return u>v?a+(d-a)*u+(c-d)*v:a+(b-a)*v+(c-b)*u;
      },true);
    }
    for(const p of env.layer) {
      const step=p.kind==='tread' || p.kind==='rung';
      cover(p,step?2:p.bridge?3:1,()=>p.y*rise,true);
    }
    for(const g of env.gates) cover(g.paving,1,()=>g.at.y*rise,true);
    for(const c of levels) {
      const type=c.kind==='bridge'?3:c.kind==='floor'?1:5;
      cover(c,type,(x,z)=>heightAt(c,{x,z}).y*rise);
    }
  }
  const map=new T.DataTexture(samples,width,depth,T.RGBAFormat,T.FloatType);
  map.magFilter=map.minFilter=T.NearestFilter;
  map.needsUpdate=true;
  const rect=new T.Vector4(env.origin.x+x0,env.origin.z+z0,1/(x1-x0),1/(z1-z0));
  const index=(x,z)=>{
    const u=Math.floor((x-x0)*size),v=Math.floor((z-z0)*size);
    return u<0 || v<0 || u>=width || v>=depth?-1:(v*width+u)*4;
  };
  const top=(x,z)=>{
    const i=index(x,z);
    return i<0 || !samples[i+3]?-Infinity:samples[i]-oy;
  };
  const water=(x,z)=>{
    const i=index(x,z);
    return i>=0 && samples[i+2]===4;
  };
  return {map,rect,top,water,exposed};
}

// 只在当前踏面上烘接触阴影和窗下漫反射。楼上楼下沿用各自的平面与物件，
// 角色的脚影仍由逐帧姿势决定。室内没有实际开口时不添加窗光。
function contactField(root,env,scene,compact) {
  const d=env.allowed && scene.space.deck;
  if(!d) return {bounds:new T.Vector4(),height:0};
  const unit=compact?7:11,w=widthOf(d),h=depthOf(d);
  const sizeX=w+10,sizeZ=h+10,width=unit*sizeX,depth=unit*sizeZ;
  const bytes=new Uint8Array(width*depth*4);
  const left=d.x-sizeX/2,back=d.z-sizeZ/2;
  const stamp=(x,z,l,b,r,channel,power)=>{
    const u0=Math.max(0,Math.floor((x-left-l-r)*unit)),u1=Math.min(width,Math.ceil((x-left+l+r)*unit));
    const v0=Math.max(0,Math.floor((z-back-b-r)*unit)),v1=Math.min(depth,Math.ceil((z-back+b+r)*unit));
    for(let v=v0;v<v1;v++) for(let u=u0;u<u1;u++) {
      const a=Math.max(0,Math.abs(left+(u+.5)/unit-x)-l);
      const c=Math.max(0,Math.abs(back+(v+.5)/unit-z)-b);
      const t=clamp(1-Math.sqrt(a*a+c*c)/r),i=(u+v*width)*4+channel;
      const strength=power*t*t*(3-2*t);
      bytes[i]=Math.max(bytes[i],Math.round(255*strength));
    }
  };
  const mass=(p,w,h,s=1)=>{
    if(!p || Math.abs(p.y-d.y)>.05) return;
    stamp(p.x,p.z,w*.46,h*.46,.59,0,.69*s);
    stamp(p.x,p.z,w*.49,h*.49,1.62,0,.42*s);
  };
  for(const q of env.houses) mass(q.body,q.body.width,q.body.depth);
  const street=d.style==='town';
  if(street) {
    // 墙脚和柱廊把间接光挡在外侧。只有确有露天、同标高路面的街口
    // 才把天空漫反射带到廊下。无门外来光时不将室内、桥底照亮。
    for(const q of env.houses) {
      const a=q.body,dy=(a.y-d.y)*rise;
      if(dy<-.02 || dy>6.1) continue;
      stamp(a.x,a.z,a.width*.5,a.depth*.5,1.06,0,.91);
      stamp(a.x,a.z,a.width*.5,a.depth*.5,2.28,0,.54);
    }
    for(const e of scene.exits??[]) {
      const p=e.gate,dir=axes[e.side];
      if(e.kind==='door' || !dir || p?.y!==d.y || env.weatherAt(p).exposed) continue;
      const [x,z]=dir;
      const road={x:p.x+x,z:p.z+z,y:p.y};
      if(!env.weatherAt(road).exposed) continue;
      stamp(p.x+x*.13,p.z+z*.13,z?.84:.17,x?.84:.17,3.97,2,.89);
    }
  }
  for(const q of env.gates) for(const p of q.piers) mass(p,p.width,p.depth);
  for(const q of env.mounts) if(q.deck===d.id) {
    const turn=q.angle%180!==0;
    mass(q.at,turn?q.size.depth:q.size.width,turn?q.size.width:q.size.depth,.78);
  }
  for(const q of scene.space.marks??[]) if(q.role!=='person' && q.role!=='foe') {
    if(['stall','linen','barrow'].includes(q.art)) mass(q,1.33,1.04,1.1);
    else mass(q,.52,.52,.75);
  }
  // 柱脚压出的暗沿只落在这层真实的街面，棚布投影仍服从本地天光。
  for(const o of root.children) if(o.userData.posts) for(const p of o.userData.posts)
    mass(p,.29,.29,.94);
  if(env.tower) mass(env.tower,2.97,2.97);
  if(['timber','stone'].includes(d.style)) {
    for(const s of [-1,1]) {
      mass({...d,x:d.x+s*(w/2+.08)},.27,h);
      mass({...d,z:d.z+s*(h/2+.08)},w,.27);
    }
    if(d.y>=0) for(const p of env.windows.filter(p=>p.deck===d.id)) {
      const [x,z]=axes[p.side];
      stamp(p.x-x*.31,p.z-z*.31,z?p.width*.42:.14,x?p.width*.42:.14,
        p.tracery?4.5:2.3,2,p.tracery?1:.69);
    }
  }
  // 小路和铺门沿真实出入口汇聚。两种视距只改变采样精度。
  const ends=(scene.exits??[]).map(e=>e.gate);
  if(d.style==='wild') for(const l of env.links) {
    if(l.from===d.id) ends.push(l.path[0]);
    if(l.to===d.id) ends.push(l.path.at(-1));
  }
  for(const p of ends) {
    if(!p || p.y!==d.y) continue;
    const n=Math.ceil(Math.hypot(d.x-p.x,d.z-p.z)*2);
    for(let i=0;i<=n;i++) {
      const t=n?i/n:0,x=p.x+(d.x-p.x)*t,z=p.z+(d.z-p.z)*t;
      const bend=d.style==='wild'?Math.sin((1-t)*Math.PI)*Math.min(.47,n*.052)*Math.sin(d.x+d.z+(1-t)*3.6):0;
      stamp(x-bend*(p.z-d.z)*2/(n||1),z+bend*(p.x-d.x)*2/(n||1),0,0,d.style==='town'?2.27:1.45,1,.86);
      if(d.style==='town' && n>5) {
        const u=(p.x-d.x)*2/n,v=(p.z-d.z)*2/n;
        // 车辙沿通路收束，在广场中央自然磨平。保留原料逐石倒角。
        for(const s of [-.66,.66]) stamp(x-v*s,z+u*s,0,0,.37,3,.82*(1-t*t));
      }
    }
  }
  for(const q of env.doors) if(q.deck===d.id)
    stamp(q.front.x,q.front.z,.27,.27,1.56,1,1);
  for(const o of root.children) {
    if(o.userData.supports) for(const a of o.userData.supports)
      if(a.foot.y<d.y && a.anchor.y>d.y) mass({...a.anchor,y:d.y},a.size,a.size);
    for(const [x,y,z] of o.userData.wind?.roots??[]) if(o.userData.wind.kind==='tree' && Math.abs(y-d.y*rise)<.71)
      stamp(x,z,.3,.3,1.63,0,.66);
    if(o.name.startsWith('街边/')) mass({x:o.position.x,z:o.position.z,y:o.position.y/rise},1.3,1.35);
  }
  const map=new T.DataTexture(bytes,width,depth);
  map.magFilter=map.minFilter=T.LinearFilter;map.needsUpdate=true;
  const bounds=new T.Vector4(left+env.origin.x,back+env.origin.z,1/sizeX,1/sizeZ);
  return {map,bounds,height:(d.y+env.origin.y)*rise,street};
}

const windGLSL=/* glsl */`
  uniform vec3 spBreeze;
  uniform float spBend;
  varying vec3 spWorld;
`;
const projectGLSL=/* glsl */`
  vec4 mvPosition=vec4(transformed,1.0);
  #ifdef USE_BATCHING
    mvPosition=batchingMatrix*mvPosition;
  #endif
  #ifdef USE_INSTANCING
    mvPosition=instanceMatrix*mvPosition;
  #endif
  vec4 spObject=modelMatrix*mvPosition;
  spWorld=spObject.xyz;
  if(spBend>0.0) {
    float sway=sin(spBreeze.x*2.41+spWorld.x*0.42+spWorld.z*0.26);
    float ripple=sin(spBreeze.x*4.2+spWorld.y*2.73+spWorld.z);
    spWorld.xz+=spBend*spBreeze.yz*(0.037*sway+0.013*ripple);
  }
  mvPosition=viewMatrix*vec4(spWorld,1.0);
  gl_Position=projectionMatrix*mvPosition;
`;
const surfaceGLSL=/* glsl */`
  varying vec3 spWorld;
  uniform vec4 spWeather;
  uniform vec4 spResponse;
  uniform vec4 spNature;
  uniform vec4 spField;
  uniform vec4 spLeaves;
  uniform vec3 spHaze;
  uniform sampler2D spCover;
  uniform sampler2D spGroundContact;
  uniform vec4 spContactBounds;
  uniform vec3 spContactLight;
  float spNoise(vec2 at) {
    vec3 p=fract(vec3(at.xyx)*vec3(0.1031,0.103,0.0973));
    p+=dot(p,p.yzx+33.33);
    return fract((p.x+p.y)*p.z);
  }
  vec4 spExposure(vec3 p) {
    vec2 uv=(p.xz-spField.xy)*spField.zw;
    if(any(lessThan(uv,vec2(0.0))) || any(greaterThanEqual(uv,vec2(1.0)))) return vec4(0.0);
    return texture2D(spCover,uv);
  }
`;
const coatGLSL=/* glsl */`
  vec3 spN=normalize(transformDirectionByInverseViewMatrix(normal,viewMatrix));
  vec4 spLevel=spExposure(spWorld);
  vec2 spGrid=spWorld.xz;
  float spCoarse=spNoise(floor(spGrid*2.7));
  float spFine=spNoise(floor(spGrid*17.0));
  float spOpen=spLevel.a*smoothstep(-0.14,-0.023,spWorld.y-spLevel.x);
  float spUp=smoothstep(0.12,0.94,spN.y);
  vec2 spFootUv=(spGrid-spContactBounds.xy)*spContactBounds.zw;
  float spFloor=spUp*(1.0-smoothstep(0.05,0.19,abs(spWorld.y-spContactLight.x)));
  vec3 spUnder=vec3(0.0);
  if(spFloor>0.0 && spContactBounds.z>0.0 && min(spFootUv.x,spFootUv.y)>0.0 && max(spFootUv.x,spFootUv.y)<1.0) {
    vec4 sole=texture2D(spGroundContact,spFootUv)*spFloor;
    spUnder=sole.rgb;
    vec2 bed=floor(spGrid*22.0)*.04545;
    float worn=0.5+0.25*sin(dot(bed,vec2(1.31,0.54)))+0.17*cos(dot(bed,vec2(-0.39,1.81)))+
      0.08*cos(bed.x*3.91+sin(bed.y*2.11));
    vec3 tread=mix(vec3(1.13,1.08,1.02),vec3(1.52,1.28,1.05),worn);
    diffuseColor.rgb*=mix(vec3(.94,.94,1.0),tread,spUnder.g);
    diffuseColor.rgb*=.74+.39*worn+.071*spCoarse;
    diffuseColor.rgb*=mix(vec3(1.),vec3(.54,.49,.58),sole.a*(.61+.39*spFine));
    if(spContactLight.z>.5) {
      // 同一石路上，车辙和出入口磨亮，墙根、缝隙积土。斑驳随世界坐标，
      // 地图转向、重访和降档都不另抽一遍花纹。
      float chalk=smoothstep(.16,.87,worn+.11*spCoarse-.07*spFine);
      float traffic=spUnder.g*(.69+.31*chalk);
      vec3 patina=mix(vec3(.74,.79,.92),vec3(1.33,1.19,1.03),chalk);
      patina*=mix(vec3(1.),vec3(1.38,1.19,1.02),traffic);
      float silt=smoothstep(.27,.66,spUnder.r+(.46-worn)*.22+spFine*.17);
      diffuseColor.rgb*=mix(patina,vec3(.68,.79,.53),silt*.68);
      roughnessFactor=mix(roughnessFactor,.47,traffic*.65);
    }
  }
  float spWet=spWeather.x*spOpen*(0.18+0.82*spUp);
  float spPath=step(0.5,spLevel.b)*(1.0-step(3.5,spLevel.b));
  vec2 spCell=abs(fract(spGrid+0.5)-0.5);
  float spEdge=smoothstep(0.26,0.49,max(spCell.x,spCell.y));
  float spGrain=mix(spFine,spCoarse,0.63);
  float spPool=spWet*spResponse.z*smoothstep(0.24,0.88,spGrain+spEdge*0.26);
  if(spNature.y>0.5) {
    vec2 plank=spGrid;
    #if defined(USE_MAP) || defined(SP_PIGMENT)
      plank=vMapUv;
    #endif
    spPool*=0.61+0.38*cos(137.0*plank.y+2.1*sin(9.1*plank.x));
  }
  float spCatch=spResponse.w*spOpen*spUp;
  float spPowder=spWeather.y*spCatch;
  float spPrint=mix(1.0,0.56+0.29*spEdge,spPath);
  if(abs(spLevel.b-2.0)<0.25) spPrint*=0.52;
  float spPack=smoothstep(0.015,0.62,spPowder*(0.71+spFine*0.19+spCoarse*0.62))*spPrint;
  float spFrost=spWeather.w*spOpen*spUp*min(0.26,spWet*spGrain);
  float spLeaf=spNature.x;
  if(spLeaf>0.0) {
    float spBud=spNoise(floor(spGrid*5.0)+floor(spWorld.y*7.0));
    float spChange=spLeaf>1.5?0.15:1.0;
    if(spLeaf<1.5 && spBud<spLeaves.w) discard;
    vec3 spHue=spLeaves.rgb*(0.73+spBud*0.46);
    float spLuma=max(0.055,dot(diffuseColor.rgb,vec3(0.26,0.62,0.12)));
    diffuseColor.rgb=mix(diffuseColor.rgb,spLuma*spHue,spChange*0.72);
    spPack*=smoothstep(0.16,1.5,spWorld.y-spLevel.g);
  }
  diffuseColor.rgb*=1.0-spWet*spResponse.y*(0.47+0.19*spGrain);
  vec3 spSnowTint=mix(vec3(0.55,0.65,0.84),vec3(0.89,0.93,0.99),spGrain);
  diffuseColor.rgb=mix(diffuseColor.rgb,spSnowTint,min(0.95,spPack+spFrost));
  roughnessFactor=mix(roughnessFactor,spResponse.x,0.13);
  roughnessFactor=mix(roughnessFactor,0.16,clamp(spWet*spResponse.z+spPool,0.0,0.89));
  roughnessFactor=mix(roughnessFactor,0.89,spPack);
  metalnessFactor*=1.0-spPack;
`;
const finishGLSL=/* glsl */`
  vec3 spEye=normalize(transformDirectionByInverseViewMatrix(normalize(vViewPosition),viewMatrix));
  vec3 spLocal=spLamps(spWorld,spN,spEye,spResponse.z+spPool)+spBounce(spWorld,spN);
  outgoingLight+=spLocal*(diffuseColor.rgb+vec3(0.032))+spThroughGlass(spWorld,spN,diffuseColor.rgb);
  float spRim=pow(clamp(1.0-dot(spN,spEye),0.0,1.0),3.0);
  outgoingLight+=spHaze*(spPool*0.13+spRim*spWet*0.074)*(1.0-spPack);
  if(spNature.z>0.5) outgoingLight+=spLocal*(0.23+0.27*spRim)+spHaze*spRim*spOpen*0.15;
  if(spNature.z>1.5) {
    // 只有室内已公开的实际窗玻璃才接天光。无日照时不自发光，未获准的天气不参与染色。
    outgoingLight+=spWindowLight.w*spWindowTint*(diffuseColor.rgb+.039)*(.35+.71*spRim);
  }
  if(spNature.w>0.5) outgoingLight*=0.83;
  outgoingLight*=1.0-spUnder.r*vec3(0.79,0.86,0.79);
  vec3 spScatter=mix(vec3(.85,.91,1.15),vec3(.86,1.02,1.29),spContactLight.z);
  outgoingLight+=(diffuseColor.rgb+vec3(.057))*spScatter*spUnder.b*spContactLight.y*(1.-.65*spUnder.r);
`;

const leaves=/^(leaf|petal|mass\d+|lobes|spruce|wisp|saw|stonepine|catkin|larch|husk)$/;
function finishOf(material,tag,wind) {
  const label=(material.name||'').toLowerCase();
  if(label==='water' || label==='地层/water') return 'water';
  if(leaves.test(label)) return 'leaf';
  if(/(bark|staves|wood|timber|oak|birch|willow|scales|end$|plank|cedar|walnut)/.test(label)) return 'wood';
  if(/(glass|glaze)/.test(label)) return 'glass';
  if(/(metal|alloy|burnish|iron|brass|copper)/.test(label) || material.metalness>=.55) return 'metal';
  if(/(tile|roof|瓦)/.test(label)) return 'tile';
  if(/(stone|rock|brick|slate|shingle|masonry|石)/.test(label)) return 'stone';
  if(/(cloth|fabric|canvas|linen)/.test(label) || wind==='cloth') return 'cloth';
  if(wind==='herb') return 'leaf';
  if(/(earth|fir\.|sand|soil|moss|bog\.)/.test(label)) return 'earth';
  for(const kind of [material.userData.finish,tag]) if(Object.hasOwn(finishResponse,kind) && kind!=='water') return kind;
  return 'stone';
}

// Three 在 onBeforeShadow 前将表面贴图复制到深度材质。实心投影无需采样，
// 在上传 uniform 前清空引用，避免切简图后共享深度程序再次读取已关闭的底色图。
function solidShadow(renderer,object,camera,shadowCamera,geometry,depth) {
  if(depth.alphaTest || depth.displacementMap) return;
  depth.map=depth.alphaMap=null;
}
function solidMapped(mat) {
  return mat.map && !mat.alphaTest && !mat.alphaToCoverage && !mat.displacementMap;
}

// 工厂材质可能由许多地点持有。只替换本次提交的引用，归还实例前恢复原指针。
const strata={
  forest:['rootLoam','weatheredStone'],clay:['mudShingle','ochreCliff'],
  slate:['slagSeam','lavaGlass'],ice:['driftSnow','glacier'],
  reef:['tidalSand','mudShingle'],fen:['fenMud','rootLoam'],
  ruin:['pilgrimSlab','weatheredStone'],ridge:['granite','slate'],
};

// 保留现有路面顶点磨损、三向世界坐标、ORM 及灯光通道。新贴图按帧借用，
// 退场随 weather 材质释放，不能在地表缓存中永久持有某一地区的贴图。
function regionalSurface(source,params,shared,biome) {
  const soil=source.name.startsWith('earth/') && source.name!=='earth/stake';
  const cliff=source.name==='地层/cliff' && !source.userData.valley;
  if(!biome || !(soil || cliff)) return;
  const kind=strata[biome][cliff?1:0],base=hd2dMaterial(kind);
  if(!base.userData.hd2d) {disposeCityMaterial(base);return;}
  base.name=source.name;
  base.side=source.side;
  base.vertexColors=source.vertexColors;
  const material=fieldSurface(base,params,shared);
  material.addEventListener('dispose',()=>disposeCityMaterial(base));
  material.userData.biomeSurface=kind;
  const compile=material.onBeforeCompile,key=material.customProgramCacheKey();
  material.customProgramCacheKey=()=>key+'/biome/'+biome;
  material.onBeforeCompile=(shader,renderer)=>{
    compile.call(material,shader,renderer);
    // 压实处显露原土与浅色砾粒。冰川、古道和石谷保持各自的底色。
    const trail=biome==='ice' || biome==='ruin'?.2:biome==='clay'?.71:.49;
    shader.fragmentShader=shader.fragmentShader
      .replace('loam,track*.84','loam,track*'+trail)
      .replace('vec3 hdDyeColor=hdTint;',`
        vec2 band=hdWorld.xz*vec2(.47,.39);
        float shelf=sin(hdWorld.y*5.1+1.7*sin(band.x)+.8*cos(band.y));
        float vein=smoothstep(.58,.96,shelf)*(1.-smoothstep(.42,.94,hdA.y));
        hdTex.rgb*=1.05+.091*hdNoise+.16*vein;
        vec3 hdDyeColor=hdTint;`);
  };
  return material;
}

function responses(root,field,lamps,water,contact,aperture,ground,river,biome) {
  const assigned=[],variants=new Map(),hidden=[];
  const shared={ground,windGLSL,projectGLSL,surfaceGLSL,lampGLSL};
  const weather=new T.Vector4(),breeze=new T.Vector3(),season=new T.Vector4(),haze=new T.Color();
  const shade=new T.Vector3(contact.height,0,Number(!!contact.street));
  const uniforms={spTrail:{value:biome?1:0},spPoolMeters:{value:0},spWeather:{value:weather},spBreeze:{value:breeze},spLeaves:{value:season},
    spContactLight:{value:shade},spContactBounds:{value:contact.bounds},spGroundContact:{value:contact.map??null},
    spCover:{value:field.map},spField:{value:field.rect},spHaze:{value:haze},...lamps.uniforms};
  const paint=aperture && paintSurfaces({windGLSL,projectGLSL,surfaceGLSL,lampGLSL,coatGLSL,finishGLSL,aperture});
  function coat(original,tag,wind,far,window) {
    if(!original.isMeshStandardMaterial) return original;
    const name=finishOf(original,tag,wind);
    const liquid=name==='water' && !!water;
    const key=[original.id,name,wind,far,window].join('/');
    let material=variants.get(key);
    if(material) return material;
    const f=finishResponse[name];
    // 背坡林簇和 FAR-03 均为针叶林。四季保留常绿的枝梢与林隙，不按阔叶脱落整块丢弃。
    const leaf=name==='leaf'?far||['spruce','stonepine','mass6'].includes(original.name)?2:1:0;
    const bend=wind==='sign'?.22:wind==='cloth'?.54:leaf?wind==='tree'?1:.46:0;
    const params={...uniforms,
      spResponse:{value:new T.Vector4(f.roughness,f.absorption,f.reflection,f.snow)},
      spNature:{value:new T.Vector4(leaf,Number(name==='wood'),name==='glass'?window?2:1:0,Number(far))},
      spBend:{value:bend},...(liquid?water.uniforms:{})};
    const signature=original.customProgramCacheKey();
    // 共用一份绘制程序。让视不是新的材质组合，取样和切层改从逐件参数读取。
    if(!liquid) material=regionalSurface(original,params,shared,biome)??fieldSurface(original,params,shared)??paint?.(original,params,signature);
    if(material) {variants.set(key,material);return material;}
    material=original.clone();
    variants.set(key,material);
    material.customProgramCacheKey=()=>signature+(liquid?'/sp-stream-4':'/sp-surface-4');
    material.onBeforeCompile=(shader,renderer)=>{
      original.onBeforeCompile.call(material,shader,renderer);
      Object.assign(shader.uniforms,params);
      shader.vertexShader=windGLSL+shader.vertexShader.replace('#include <project_vertex>',projectGLSL);
      const tail=liquid?'outgoingLight=spWater(spWorld,outgoingLight);':finishGLSL;
      shader.fragmentShader=surfaceGLSL+lampGLSL+(liquid?waterGLSL:'')+shader.fragmentShader
        .replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\n'+coatGLSL)
        .replace('#include <opaque_fragment>',tail+'\n#include <opaque_fragment>');
    };
    return material;
  }
  function apply(o,finish,wind,far,pane=false) {
    const data=o.userData;
    if(data.temporary && !data.earthMap && !data.stakeGround || data.actor || data.contact) return;
    const inherited=data.finish??finish;
    const key=data.wind?.kind??wind;
    const distant=!!(data.farGround||far);
    const glazed=pane || !!data.window;
    if(o.isMesh) {
      if(data.hd2dProxy) return;
      const src=o.material;
      if(river && src.name==='wake' && o.visible) {
        hidden.push(o);o.visible=false;
        return;
      }
      const bind=m=>coat(m,inherited,key,distant,glazed);
      const material=Array.isArray(src)?src.map(bind):bind(src);
      if(material!==src) {
        assigned.push([o,src]);
        o.material=material;
        if(o.castShadow && o.onBeforeShadow===T.Object3D.prototype.onBeforeShadow &&
          (Array.isArray(material)?material.some(solidMapped):solidMapped(material))) {
          o.onBeforeShadow=solidShadow;
        }
      }
    }
    for(const child of o.children) apply(child,inherited,key,distant,glazed);
  }
  apply(root,undefined,undefined,false);
  function update(frame,look) {
    const s=frame.sky;
    uniforms.spPoolMeters.value=look.stakePool;
    shade.y=s.day?.24+.55*s.strength:0;
    const mild=frame.snapshot.scene.ground==='clay';
    const t=s.stage;
    weather.set(look.wetness,look.snowCover,s.strength,s.season==='winter' && !mild?1:0);
    breeze.set(frame.reduced?0:frame.ms*.001,s.windX,s.windZ);
    const here=frame.snapshot.scene.here;
    haze.set(s.low).multiplyScalar(!here.lit || here.source==='stake'?0:s.sun?.83:.34);
    // 物候只影响已见植被。同一季节的干地、泉谷、石原保留差异，积雪始终由地区气候决定。
    switch(s.season) {
      case 'spring':season.set(1.18-.41*t,1.62-.19*t,.52,.28*(1-t));break;
      case 'summer':season.set(.41,1.29,.58,0);break;
      case 'autumn':season.set(1.68+1.34*t,1.04-.55*t,.24,.52*t*t);break;
      case 'winter':season.set(1.21,.92,.81,(mild?.57:.88)-.17*t);break;
    }
    if(mild) {season.x*=1.15;season.y*=.89;}
  }
  function dispose(defer) {
    for(const o of hidden) o.visible=true;
    for(const [o,src] of assigned) {
      if(o.onBeforeShadow===solidShadow) delete o.onBeforeShadow;
      o.material=src;
    }
    assigned.length=0;
    for(const material of variants.values()) if(defer) defer.push(material);else material.dispose();
    variants.clear();
  }
  return {update,dispose};
}

// 窗和门采用公开的那一个观察孔，独立内外景之间不搬运地形或角色。
// 画布只表达洞外的天气与远色，四边和朝向均由房间组件提供。
function openingFor(root,env,scene) {
  const w=scene.weather;
  if(!env.allowed || !w?.opening || scene.here.outdoor || !['window','door'].includes(w.sense)) return;
  const door=w.sense==='door';
  const {side,offset}=w.opening;
  const h=(door?env.doors:env.windows).find(p=>p.side===side && p.offset===offset &&
    (!door || p.open && !p.locked && p.room) && p.deck===scene.space.deck?.id);
  if(!h) return;
  const p=door?h.origin:h,width=door?h.clearWidth:h.width,height=door?h.clearHeight:h.height;
  let host;
  root.traverse(o=>{
    const data=o.userData;
    if(door?data.portal===h.id:data.window?.side===side && data.window.offset===offset) host=o;
  });
  const [dx,dz]=axes[side];
  const tile=document.createElement('canvas');
  tile.width=h.tracery?Math.ceil(width*75):112;tile.height=h.tracery?Math.ceil(height*75):door?178:112;
  const pen=tile.getContext('2d');
  const map=new T.CanvasTexture(tile);
  map.colorSpace=T.SRGBColorSpace;map.generateMipmaps=false;
  map.magFilter=T.NearestFilter;map.minFilter=T.LinearFilter;
  const material=new T.MeshBasicMaterial({map,toneMapped:false,transparent:true,opacity:door?.68:.72,depthWrite:false});
  const panel=new T.Mesh(new T.PlaneGeometry(width-.085,height-.074),material);
  panel.position.set(p.x+dx*.027,p.y*rise+height*.5,p.z+dz*.027);
  panel.rotation.y=yawFor(side);panel.raycast=still;
  panel.userData.temporary=true;
  root.add(panel);
  let stamp;
  const wind=(-dz*w.wind.x+dx*w.wind.z)*w.wind.force;
  const falling=w.kind==='rain'||w.kind==='snow';
  function update(frame,camera) {
    const facing=camera.matrixWorld.elements;
    let blocked=false;
    // 模式 1 只在人物前方逐片元让视，身后的整排窗格仍在。近墙剖面才收起洞外天气。
    for(let parent=host;parent;parent=parent.parent)
      if(!parent.visible || parent.userData.faded>1) blocked=true;
    panel.visible=!blocked && dx*facing[8]+dz*facing[10]<-.17;
    if(!panel.visible) return;
    const t=frame.reduced || !falling?0:Math.floor(frame.ms/80);
    const key=[t,frame.sky.key,frame.sky.shade,frame.sky.day].join('/');
    if(key===stamp) return;
    stamp=key;
    const W=tile.width,H=tile.height;
    if(h.tracery) {
      const radius=W/2;
      pen.clearRect(0,0,W,H);
      pen.save();
      pen.beginPath();
      pen.moveTo(0,H);pen.lineTo(0,radius);
      pen.arc(radius,radius,radius,Math.PI,tau);
      pen.lineTo(W,H);pen.closePath();pen.clip();
    }
    const g=pen.createLinearGradient(0,0,0,H);
    const day=frame.sky.day;
    const css=color=>'#'+color.toString(16).padStart(6,'0');
    g.addColorStop(0,day?css(frame.sky.shade):'#253550');g.addColorStop(.61,day?css(frame.sky.key):'#465373');
    g.addColorStop(1,day?'#786e62':'#212537');
    pen.fillStyle=g;pen.fillRect(0,0,W,H);
    if(w.kind==='fog' || w.kind==='cloudy') {
      pen.fillStyle=day?'#c5d5de':'#697494';
      pen.globalAlpha=(w.kind==='fog'?.66:.39)*w.intensity;
      pen.fillRect(0,0,W,H);pen.globalAlpha=1;
    }
    if(falling) {
      const snow=w.kind==='snow',speed=snow?.028:.14;
      pen.fillStyle=day?'#fffdf3':'#d6e3ff';
      pen.strokeStyle=day?'#f1faffc1':'#98afe4aa';pen.lineWidth=1.2;
      pen.beginPath();
      for(let k=0;k<12+w.intensity*68;k++) {
        const x=W*wrap(k*.2379+t*.017*wind),y=H*wrap(k*.6167+t*speed);
        if(snow) pen.fillRect(Math.floor(x),Math.floor(y),1+k%2,2);
        else {pen.moveTo(x,y);pen.lineTo(x+wind*6,y+12);}
      }
      pen.stroke();
    }
    if(h.tracery) pen.restore();
    map.needsUpdate=true;
  }
  return {update,falling,get visible(){return panel.visible;},dispose(){map.dispose();tile.width=tile.height=0;}};
}

function particles(root,env,field,detail,hd) {
  if(!field.exposed) return;
  const total=detail.compact?520:1280;
  const overlay=hd?.supported?new T.Group():null;
  if(overlay) {
    overlay.position.copy(root.position);
    hd.layers.fx.add(overlay);
  }
  const rain=new Float32Array((total+256)*6),splash=new Float32Array(240*8*6);
  const snow=new Float32Array(total*3);
  function batch(array,material,points=false) {
    const shape=new T.BufferGeometry();
    const position=new T.BufferAttribute(array,3);
    position.setUsage(T.DynamicDrawUsage);shape.setAttribute('position',position);
    const mesh=points?new T.Points(shape,material):new T.LineSegments(shape,material);
    mesh.frustumCulled=false;mesh.userData.temporary=true;mesh.raycast=still;
    (overlay??root).add(mesh);
    return n=>{
      shape.setDrawRange(0,n/3);mesh.visible=n>0;
      if(n) {position.clearUpdateRanges();position.addUpdateRange(0,n);position.needsUpdate=true;}
    };
  }
  const line=new T.LineBasicMaterial({transparent:true,depthWrite:false,toneMapped:false});
  const drop=line.clone();
  const flake=new T.PointsMaterial({transparent:true,depthWrite:false,toneMapped:false,sizeAttenuation:false,size:2});
  const pour=batch(rain,line),land=batch(splash,drop),drift=batch(snow,flake,true);
  const gutters=[];
  root.traverse(o=>{if(o.userData.drain && o.userData.lip) gutters.push(o.userData);});
  const cloud=[],palette=new T.Color();
  let originKey;
  function reset(x,z) {
    // 以固定四格区块为单位滚动。邻区和当前区在同一个格子走到同一颗雨滴。
    const u=Math.floor((x+env.origin.x)/4),v=Math.floor((z+env.origin.z)/4);
    const key=u+','+v;
    if(originKey===key) return;
    originKey=key;cloud.length=0;
    for(let i=u-3;i<=u+3;i++) for(let j=v-3;j<=v+3;j++) {
      for(let k=0;k<(detail.compact?10:25);k++) {
        const a=i*4-env.origin.x,b=j*4-env.origin.z;
        const r=grain(env.origin,a,b,Math.imul(k+1,0x49c41));
        const phase=(r&1023)/1024;
        const dx=(r>>>10&2047)/512,dz=(r>>>21)/512;
        const x=a+dx,z=b+dz;
        const y=field.top(x,z);
        if(!Number.isFinite(y)) continue;
        cloud.push({x,y,z,phase,reach:5.8+(r%19)*.14,threshold:(r%829)/829,water:field.water(x,z)});
      }
    }
  }
  function update(frame,camera,renderer) {
    const {sky,player,reduced,ms}=frame;
    if(!sky.rain && !sky.flakes && !(gutters.length && sky.wet>.3)) {
      pour(0);land(0);drift(0);return 0;
    }
    reset(player.x,player.z);
    const t=reduced?0:ms*.001;
    const alpha=detail.combat?.29:1;
    line.color.copy(palette.set(sky.sun?0xe3f2ff:0x95b4d9));
    drop.color.copy(line.color);flake.color.set(sky.sun?0xfffdf9:0xbbd1ea);
    line.opacity=(.21+.23*sky.rain)*alpha;
    drop.opacity=.48*alpha;flake.opacity=.74*alpha;
    flake.size=(frame.near?3.2:2.2)*renderer.getPixelRatio();
    const density=(frame.level>=3?.47:1)*(detail.combat?.33:1)*(overlay?.34:1);
    let r=0,s=0,b=0;
    const mark=(x,y,z,age,water)=>{
      if(b+48>splash.length || age<0 || age>.16) return;
      const q=age/.16,radius=(water?.19:.061)*(.12+q);
      y+=water?.021:.028;
      const n=water?8:3;
      for(let k=0;k<n;k++) {
        const a=k*tau/n,end=(k+1)*tau/n;
        splash[b++]=x+Math.cos(a)*radius;splash[b++]=y;splash[b++]=z+Math.sin(a)*radius;
        splash[b++]=x+Math.cos(water?end:a)*radius*(water?1:1.57);
        splash[b++]=y+(water?0:Math.sin(q*Math.PI)*.069);
        splash[b++]=z+Math.sin(water?end:a)*radius*(water?1:1.57);
      }
    };
    // 透视下远近处不能沿用同一投影比例。把真实脚点与每一滴雨都投到单位焦平面上。
    const m=camera.matrixWorldInverse.elements;
    const {origin}=env;
    const windows=[];
    let u,v;
    function project(x,y,z) {
      x+=origin.x;y+=origin.y*rise;z+=origin.z;
      const d=-(x*m[2]+y*m[6]+z*m[10]+m[14]);
      if(d<=camera.near) return 0;
      u=(x*m[0]+y*m[4]+z*m[8]+m[12])/d;
      v=(x*m[1]+y*m[5]+z*m[9]+m[13])/d;
      return 1/d;
    }
    function shield(p,half,bottom,top) {
      const k=project(p.x,p.y*rise,p.z);
      if(k) windows.push([u-half*k,u+half*k,v+bottom*k,v+top*k]);
    }
    shield(player,.47,-.1,2.15);
    for(const mark of frame.data.marks) if(mark.action && (!mark.departing || frame.cue?.fallen)) {
      const lift=(mark.lift??0)*m[5];
      shield(mark,.47,lift-.1,lift+2.15);
    }
    if(frame.hint) shield(frame.hint,.46,-.27,.27);
    for(const p of frame.data.cells) if(p.danger) shield(p,.33,-.2,.2);
    const avoid=(x,y,z)=>{
      if(!project(x,y,z)) return true;
      for(const w of windows) if(u>w[0] && u<w[1] && v>w[2] && v<w[3]) return true;
      return false;
    };
    for(const p of cloud) {
      if(overlay && r/6+s/3>=(detail.compact?121:370)) break;
      if(p.threshold>density*Math.max(sky.rain,sky.flakes)) continue;
      const flurry=sky.flakes>sky.rain;
      const speed=flurry?1.3:11.8;
      const phase=wrap(t*speed/p.reach+p.phase),h=(1-phase)*p.reach;
      const y=p.y+h+.012;
      const gain=flurry?.61:.23;
      const dx=sky.windX*gain,dz=sky.windZ*gain;
      const x=p.x-h*dx+(flurry?.27*Math.sin(h*1.4+t+p.phase*6)*Math.min(1,h):0);
      const z=p.z-h*dz;
      if(y<=field.top(x,z)+.008 || avoid(x,y,z)) continue;
      if(flurry) {
        snow[s++]=x;snow[s++]=y;snow[s++]=z;
      } else {
        const length=.17+p.phase*.23;
        const ex=x-dx*length,ez=z-dz*length;
        if(y+length<=field.top(ex,ez) || avoid(ex,y+length,ez)) continue;
        rain[r++]=x;rain[r++]=y;rain[r++]=z;
        rain[r++]=ex;rain[r++]=y+length;rain[r++]=ez;
        if(p.phase<.27) mark(p.x,p.y,p.z,p.reach*phase/speed,p.water);
      }
    }
    for(const {drain,lip} of gutters) {
      if(r+6>rain.length || !sky.rain && sky.wet<.3) break;
      const f=wrap(t*(sky.rain?4.2:1.2)+drain.x);
      if(f>.44 && !sky.rain) continue;
      const y=drain.y*rise+.015;
      if(avoid(drain.x,y,drain.z) || avoid(lip.x,lip.y*rise,lip.z)) continue;
      rain[r++]=lip.x;rain[r++]=lip.y*rise;rain[r++]=lip.z;
      rain[r++]=drain.x;rain[r++]=y;rain[r++]=drain.z;
      mark(drain.x,y,drain.z,f*.17,false);
    }
    pour(r);drift(s);land(b);
    return r/6+s/3;
  }
  return {update,dispose(){
    if(!overlay) return;
    overlay.removeFromParent();
    for(const mesh of overlay.children) {mesh.geometry.dispose();mesh.material.dispose();}
    overlay.clear();
  }};
}

// 低雾依附于有承托的岸、街和水面，上层雾用相机深度。低雾片不接收拾取。
function lowMist(root,field,env,detail) {
  if(!field.exposed || detail.compact || detail.combat) return;
  const tile=document.createElement('canvas');
  tile.width=128;tile.height=48;
  const pen=tile.getContext('2d');
  for(let i=0;i<11;i++) {
    const x=18+i*9,y=19+Math.sin(i*8)*6;
    const glow=pen.createRadialGradient(x,y,0,x,y,18);
    glow.addColorStop(0,'#ffffff85');glow.addColorStop(1,'#ffffff00');
    pen.fillStyle=glow;pen.fillRect(x-19,y-19,38,38);
  }
  const texture=new T.CanvasTexture(tile);
  const mat=new T.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true});
  const sheet=new T.InstancedMesh(new T.PlaneGeometry(1,1),mat,24);
  const pin=new T.Object3D();
  sheet.instanceMatrix.setUsage(T.DynamicDrawUsage);
  sheet.frustumCulled=false;sheet.userData.temporary=true;
  sheet.raycast=still;root.add(sheet);
  function update(frame,look) {
    const {sky,level,player,reduced}=frame;
    const vapor=sky.biome==='fen'?.46:sky.biome==='ice'?.34:sky.biome && env.stream?.22:0;
    sheet.visible=level===0 && (sky.mist>.05 || vapor>0);
    if(!sheet.visible) return;
    if(sky.biome&&!sky.day) mat.color.setRGB(...look.fog.color,T.SRGBColorSpace);
    else mat.color.set(sky.fog);
    mat.opacity=(sky.day?.14:.075)*Math.max(sky.mist,vapor);
    const t=reduced?0:frame.ms*.00024;
    const u=Math.floor((player.x+env.origin.x)/5),v=Math.floor((player.z+env.origin.z)/5);
    const c=Math.cos(frame.angle),s=Math.sin(frame.angle);
    pin.rotation.set(-.8,frame.angle,0,'YXZ');
    let n=0;
    for(let i=-2;i<=2;i++) for(let j=-2;j<=2;j++) {
      const a=(i+u)*5-env.origin.x,b=(j+v)*5-env.origin.z;
      const k=grain(env.origin,a,b);
      const x=a+2.5+sky.windX*Math.sin(t+k%11)*1.6;
      const z=b+2.5+sky.windZ*Math.cos(t+k%7)*1.5;
      if((x-player.x)*s+(z-player.z)*c>-.8 || n>=24) continue;
      const y=field.top(x,z);
      if(!Number.isFinite(y)) continue;
      pin.scale.set(5+k%4,.82+k%3*.37+.16*Math.sin(k%8+t),1);
      pin.position.set(x,y+.52,z);pin.updateMatrix();
      sheet.setMatrixAt(n++,pin.matrix);
    }
    sheet.count=n;sheet.instanceMatrix.needsUpdate=true;
  }
  return {update,dispose(){texture.dispose();tile.width=tile.height=0;}};
}

// 在水面完成后叠加细雪、雨溅和林间光点。用与雨线相同的高度场决定溅点，
// 桥下、屋檐下和模型外的空洞不生成粒子。静态帧只冻结时间，不另起动画循环。
function fieldParticles(hd,field) {
  if(!hd?.supported || !field.exposed) return;
  const effects=new Map(),center=new T.Vector3();
  const counts={rain:85,snow:90,firefly:22,dust:32,spore:27,ember:12,spray:26};
  const make=kind=>{
    const budget=Math.round(counts[kind]*(hd.quality==='compact'?.33:1));
    const fx=createParticles(kind,{quality:hd.quality,budget});
    const mat=fx.points.material;
    Object.assign(mat.uniforms,{spCover:{value:field.map},spField:{value:field.rect}});
    mat.vertexShader='uniform sampler2D spCover; uniform vec4 spField;\n'+mat.vertexShader
      .replace('vec4 mv=viewMatrix*vec4(world,1.0);',`
        vec3 at=world;
        vec2 fieldUV=(at.xz-spField.xy)*spField.zw;
        vec4 cover=texture2D(spCover,fieldUV);
        if(any(lessThan(fieldUV,vec2(0.))) || any(greaterThanEqual(fieldUV,vec2(1.))) || cover.a<.5)
          vFade=0.;
        if(mode==1) at.y=cover.r+.032;
        else if(mode==5) {
          if(abs(cover.b-4.)>.25) vFade=0.;
          at.y=cover.r+abs(local.y)+.035;
        }
        else vFade*=smoothstep(.02,.4,at.y-cover.r);
        vFade*=smoothstep(.48,1.46,length(local.xz));
        vec4 mv=viewMatrix*vec4(at,1.0);`);
    if(kind==='firefly') mat.uniforms.color.value.set(1.25,1.86,.68);
    fx.gain=mat.uniforms.gain.value;
    effects.set(kind,fx);
    hd.layers.fx.add(fx.points);
    return fx;
  };
  function update(frame,camera,renderer,look) {
    for(const fx of effects.values()) fx.points.visible=false;
    const {ms,world,sky,reduced}=frame;
    center.set(world.x,world.y*rise,world.z);
    const size=frame.h*renderer.getPixelRatio()*camera.projectionMatrix.elements[5]*.5;
    let n=0;
    for(const kind of look.particles) {
      const fx=effects.get(kind)??make(kind);
      const amount=kind==='rain'?sky.rain:kind==='snow'?sky.flakes:
        kind==='dust'?.39*(1-sky.rain):1-sky.rain*4;
      fx.points.visible=amount>0;
      fx.points.material.uniforms.gain.value=fx.gain*clamp(amount)*(frame.data.cells.length?.37:1);
      fx.update(reduced?0:ms*.001,center,size);
      if(fx.points.visible) n+=fx.count;
    }
    return n;
  }
  return {update,dispose(){for(const fx of effects.values()) fx.dispose();effects.clear();}};
}

export function atmosphere(root,env,scene,detail,lamps,aperture,hd) {
  const field=catchment(env,scene,detail.compact);
  const river=!!(hd?.supported && env.stream && hd.layers.water.children.length);
  const stream=river?null:createWater(env,detail);
  const contact=contactField(root,env,scene,detail.compact);
  const biome=env.allowed && env.kind==='wild' && scene.wilderness && scene.here.outdoor?
    wildBiome(scene.frame.layout,scene.ground):null;
  const surface=responses(root,field,lamps,stream,contact,aperture,scene.ground,river,biome);
  const hole=openingFor(root,env,scene);
  const drops=particles(root,env,field,detail,hd);
  const fx=fieldParticles(hd,field);
  const mist=lowMist(root,field,env,detail);
  const distant=[];
  root.traverse(o=>{if(o.userData.farGround) distant.push(o);});
  function update(frame,camera,renderer,look) {
    surface.update(frame,look);
    stream?.update(frame,camera);
    hole?.update(frame,camera);
    mist?.update(frame,look);
    const count=(drops?.update(frame,camera,renderer)??0)+(fx?.update(frame,camera,renderer,look)??0);
    for(const node of distant) node.visible=frame.level<1 || !!node.userData.essential;
    const s=frame.sky;
    return {particles:count,water:river || !!stream,opening:!!hole,
      continuous:!!(river || stream || count || s.mist || hole?.falling || lamps.entries.length || s.windX || s.windZ)};
  }
  function dispose(defer) {
    fx?.dispose();drops?.dispose();
    surface.dispose(defer);stream?.dispose();hole?.dispose();mist?.dispose();field.map.dispose();contact.map?.dispose();
    for(const node of distant) node.visible=true;
  }
  function impactAt(p) {
    const y=field.top(p.x,p.z);
    return Number.isFinite(y)?y/rise:null;
  }
  return {update,dispose,impactAt,opening:!!hole,get glimpse(){return !!hole?.visible;}};
}
