import * as T from '../three.module.js';
import {onSurface,surfaceY} from '../scene-assets/layout.js';
import {chainCompile} from './volume.js';

/*
 * 灯光配额、光池与主光阴影（3.4 节）。
 *
 * 测光标定（ACES 前线性值，曝光 1.0，衰减 decay=2，three 物理光照单位 cd）。
 * 漫反射出射 = albedo/π · I · cosθ / r²。以常见铺石 albedo≈0.35 计：
 *   kind     基准 cd   灯高   光池中心亮度    6 m 外
 *   lamp      90       3.0 m  ≈1.1–1.4       ≈0.10–0.13   （煤气灯，规范 1.2–1.6 / 0.08–0.15）
 *   paper     45       2.2 m  ≈1.0           ≈0.05        （纸灯笼，自发光 2.5 交给 bloom）
 *   window    —        —      —              —            （只供光柱，窗内反射另用 bounce / fill）
 *   fire     120       1.2 m  ≈1.6–2.0       闪烁 ±15% 2–4 Hz（火盆、壁炉、熔炉）
 *   crystal   50       —      冷色           —
 *   room      ≤18      2.5 m  ≤0.32          （按灯高、床面净距、灯组强度收光）
 * 持灯者室内 7 cd，户外 66 cd，白昼降至 15%，暖色 #ffcf93，占第 0 位。
 * 超出配额的灯不熄灭，转为光池体积：按深度重建世界坐标与法线，加法叠加点光 35% 的亮度，
 * 因而落在台阶、墙脚上的形状与真实点光一致。
 */
export const candela={lamp:90,paper:45,window:40,fire:120,crystal:50,room:18,default:80};
// 按灯高自动标定：I = 目标光池中心亮度 · π / albedo(0.35) · h²。各城灯具高度差别很大（室内吊灯 1.2 m、
// 街灯 3 m、灯塔 20 m），用统一的地面亮度目标代替固定 cd，避免低挂灯烧白、高杆灯发暗。
// 街灯 0.88：门口多灯近距叠加时石墙不烧白，辉光仍由灯芯 HDR 承担。
export const poolTarget={lamp:.88,paper:.55,window:.4,fire:1.1,crystal:.5,room:.32,default:.7};
export const quotas={high:{point:16,shadow:2,pools:48},mid:{point:12,shadow:1,pools:32},compact:{point:6,shadow:0,pools:16}};

// 材质在切档时复用，按场景共享当前层的受光高度和峰值，不随灯的槽位切换。
const roomBands=new WeakMap();
function roomBand(scene) {
  if(!roomBands.has(scene)) roomBands.set(scene,{value:new T.Vector4(-1e4,1e4,0,0),fade:{value:.22}});
  return roomBands.get(scene);
}
const receivingLayer=/* glsl */`
  uniform vec4 hdRoomBand;
  uniform float hdSillFade;
  float hdReceiver(float y) {
    return smoothstep(hdRoomBand.x-hdSillFade,hdRoomBand.x-.035,y)*
      (1.-smoothstep(hdRoomBand.y-.24,hdRoomBand.y,y));
  }
  vec3 hdLocalFlux(vec3 flux,float y) {
    if(hdRoomBand.z<=0.) return flux;
    float peak=max(flux.r,max(flux.g,flux.b));
    return flux*hdReceiver(y)/(1.+peak/hdRoomBand.z);
  }
`;

const poolVertex=/* glsl */`
  varying vec3 vCenter;
  varying float vRadius;
  varying vec3 vColor;
  void main() {
    vec4 c=modelMatrix*instanceMatrix*vec4(0.0,0.0,0.0,1.0);
    vCenter=c.xyz;
    vRadius=length((modelMatrix*instanceMatrix*vec4(1.0,0.0,0.0,0.0)).xyz);
    vColor=instanceColor;
    gl_Position=projectionMatrix*viewMatrix*modelMatrix*instanceMatrix*vec4(position,1.0);
  }
`;
const poolFragment=/* glsl */`
  ${receivingLayer}
  uniform sampler2D tLinear;
  uniform vec2 tanHalf;
  uniform vec2 resolution;
  uniform mat4 camWorld;
  uniform float far;
  varying vec3 vCenter;
  varying float vRadius;
  varying vec3 vColor;
  void main() {
    vec2 uv=gl_FragCoord.xy/resolution;
    float z=texture2D(tLinear,uv).r;
    if(z>=far*0.98) discard;
    vec3 world=(camWorld*vec4((uv*2.0-1.0)*tanHalf*z,-z,1.0)).xyz;
    vec3 d=vCenter-world;
    float dist=length(d);
    if(dist>vRadius) discard;
    vec3 n=normalize(cross(dFdx(world),dFdy(world)));
    if(dot(n,cameraPosition-world)<0.0) n=-n;
    float lambert=max(0.0,dot(n,d/max(dist,1e-3)));
    float edge=1.0-dist*dist/(vRadius*vRadius);
    // 0.35/π ≈ 光池亮度：albedo 0.35 的铺石在点光 35% 下的出射。
    vec3 flux=hdLocalFlux(vColor/(dist*dist+0.6),world.y);
    gl_FragColor=vec4(flux*lambert*edge*edge*0.35*0.318,1.0);
  }
`;

const tmp=new T.Vector3(),tmp2=new T.Vector3();
// 预渲染层：只有阴影灯在这一层，用于在主画面之外单独重绘立方阴影。
const PREPASS_LAYER=31;
const warm=new T.Color(0xffcf93);

/**
 * @param {T.Scene} scene 主场景（真实点光挂在这里）
 * @param {'high'|'mid'|'compact'} quality
 * @param {{overlay?:T.Object3D,shared?:object}} hooks overlay 为管线的光池层，shared 为管线公共 uniform
 */
export function createLightRig(scene,quality='high',{overlay,shared}={}) {
  const quota=quotas[quality]??quotas.high;
  const band=roomBand(scene);
  const group=new T.Group();
  group.name='hd2d.lights';
  scene.add(group);
  const bulbs=Array.from({length:quota.point},()=>{
    const l=new T.PointLight(0,0,10,2);
    group.add(l);
    return l;
  });
  const priority=Array.from({length:quota.shadow},()=>{
    const l=new T.PointLight(0,0,10,2);
    // 保持着色器中立方阴影槽数量稳定。空槽只绑定 Three 的空深度纹理。
    l.castShadow=true;
    l.shadow.mapSize.set(512,512);
    Object.assign(l.shadow,{bias:-.002,normalBias:.03,radius:2,autoUpdate:false});
    l.shadow.camera.near=.15;
    l.layers.enable(PREPASS_LAYER);group.add(l);
    return l;
  });
  const spots=Array.from({length:quality==='compact'?2:5},()=>{
    const s=new T.SpotLight(0,0,14,32*Math.PI/180,.6,2);
    group.add(s,s.target);
    return s;
  });
  let pools=null,poolMaterial=null;
  const poolGeometry=new T.IcosahedronGeometry(1,1);
  if(overlay && shared) {
    poolMaterial=new T.ShaderMaterial({
      vertexShader:poolVertex,fragmentShader:poolFragment,
      uniforms:{hdRoomBand:band,hdSillFade:band.fade,tLinear:shared.tLinear,tanHalf:shared.tanHalf,resolution:shared.resolution,camWorld:shared.camWorld,far:shared.far},
      transparent:true,depthTest:false,depthWrite:false,blending:T.AdditiveBlending,side:T.BackSide,toneMapped:false
    });
    pools=new T.InstancedMesh(poolGeometry,poolMaterial,quota.pools);
    pools.instanceColor=new T.InstancedBufferAttribute(new Float32Array(quota.pools*3),3);
    pools.frustumCulled=false;pools.count=0;pools.name='hd2d.pools';
    overlay.add(pools);
  }
  const weights=new WeakMap(),accents=new Map();
  const matrix=new T.Matrix4(),color=new T.Color();
  let picked=[];

  function candelaOf(spec,look,room,ground,pulse=1) {
    const kind=spec.kind??(room?'room':'lamp');
    const f=fixture(spec);
    const gain=look?.lampGain??1;
    // 窗内反射采用有限半径、零距离指数的宽光，靠近窗格时没有 1/r² 的奇点。
    if(f===fixtures.bounce) {
      const night=look?.phase==='night';
      const strength=T.MathUtils.clamp(spec.intensity??(night?.21:.55),0,night?.28:.8);
      return strength*Math.min(1,gain);
    }
    // 灯具自带挂高优先：固定楼层的灯不随主角上下楼的落脚高度骤明骤暗。
    const h=T.MathUtils.clamp(spec.drop>0?spec.drop:(ground==null?2.6:spec.point.y-ground),room?.45:1.1,5);
    const target=poolTarget[kind]??poolTarget.default;
    const base=(room?Math.min(target,poolTarget.room):target)*Math.PI/.35*h*h;
    if(room) {
      const relative=f.power*(spec.main?1.2:1)*(spec._rank>4?.48:1);
      const strength=T.MathUtils.clamp(spec.intensity??1,0,1.2);
      const clear=Math.max(.65,h-.76);
      return Math.min(candela.room,4.2*clear*clear,base*relative*strength*gain*pulse);
    }
    // 街灯按灯罩高度定标。主次在限幅后分配，高杆辅灯也不会和主光一样亮。
    const accent=accents.get(spec)??0;
    const fill=.43-.20*T.MathUtils.smoothstep(spec._score,3,8);
    return Math.min(125,base*f.power)*gain*pulse*(fill+(1.12-fill)*accent);
  }
  function flicker(spec,seconds) {
    let f=1+(spec.pulse??0)*Math.sin(seconds*(spec.frequency??1));
    if(fixture(spec)===fixtures.furnace) f*=1+.15*Math.sin(seconds*17.3+spec.point.x)*Math.sin(seconds*5.1+spec.point.z);
    return f;
  }

  /**
   * @param {Array} specs chunk.lights：{point,color,distance,intensity,pulse,frequency,pool?,shaft?,kind?}
   * @param {T.Vector3} aim 瞄点（主角脚点上方）
   * @param {{look?:object,holder?:T.Vector3|null,room?:boolean,shaded?:boolean,seconds?:number,dt?:number,frustum?:T.Frustum,day?:boolean}} o
   */
  function update(specs=[],aim,o={}) {
    const {look,holder,room,seconds=0,dt=1/60,frustum,reduced}=o;
    const shaded=o.shaded||look?.dark||look?.pitch;
    const limits=o.visible?.band;
    const ground=limits?.bottom??o.ground;
    band.fade.value=limits?.fade??.22;
    band.value.set(limits?.bottom??-1e4,limits?.top??1e4,room?4.6:0,look?.pitch?1:0);
    // 减少动态或静帧重绘时直接到位，不留半亮的过渡态。
    const ease=reduced||!(dt>0)?1:1-Math.exp(-dt/.25);
    const points=[],cones=[],candles=[],fills=[];
    for(const s of specs) {
      const f=fixture(s);
      if(shaded||f===fixtures.window||!s.point||s.intensity===0||!ownerVisible(s.ownerNode)) continue;
      if(f===fixtures.bounce&&!room) continue;
      if(frustum&&!frustum.intersectsSphere(new T.Sphere(s.point,radiusOf(s,room)))) continue;
      if(o.visible&&!o.visible(s)) continue;
      s._score=s.point.distanceTo(aim)/((s.main?1.2:1)*f.power);
      if(f===fixtures.bounce) fills.push(s);
      else if(f.spot) cones.push(s);
      else if(f===fixtures.candle&&quality==='compact') candles.push(s);
      else points.push(s);
    }
    const compare=(a,b)=>a._score-b._score;
    // 多个地标同时入镜时，近处的优先。给普通街灯留出配额。
    const active=[];
    let landmark=false;
    for(const s of cones.sort(compare)) {
      if(active.length===spots.length) break;
      if(fixture(s)===fixtures.flood) {
        if(landmark) continue;
        landmark=true;
      }
      active.push(s);
    }
    points.sort(compare);
    [...active,...points,...candles].sort(compare).forEach((s,i)=>s._rank=i);
    const slots=bulbs.length-(holder?1:0)-active.length;
    // 反射光不参与普通灯的降级排名，不进入加法光池。
    const fill=fills.sort(compare).slice(0,Math.min(2,slots));
    const lit=[...fill,...points.slice(0,slots-fill.length)];
    if(room) accents.clear();
    else {
      // 每个街区只在可见实灯中选一盏主光。优先美术标记与地标，远处让给近景。
      // 保留短暂的亮度过渡，避免角色跨过两灯中线时整片墙面跳色。
      const candidates=[...active,...lit];
      let key,best=Infinity;
      for(const s of candidates) {
        const score=(s._score+1)/(s.priority?2:s.main?1.55:1);
        if(score<best) {best=score;key=s;}
      }
      // 只保留仍在实灯槽中的过渡份额。降为光池的旧主灯立即释放额度。
      let remaining=1;
      for(const [s,prev] of accents) {
        if(!candidates.includes(s)) {accents.delete(s);continue;}
        const carry=prev*(1-ease);
        accents.set(s,carry);
        remaining-=carry;
      }
      if(key) accents.set(key,(accents.get(key)??0)+remaining);
    }
    const chosen=new Set(lit);
    for(const s of points) {
      // 新场景的灯直接到位；只有场景内换入配额的灯才做 0.25 s 渐入。
      const w=weights.get(s)??(picked.length?0:1);
      weights.set(s,chosen.has(s)?w+(1-w)*ease:0);
    }
    // 已在配额内的灯尽量保持原槽位，减少换位闪动。
    const order=[];
    for(const s of picked) if(chosen.has(s)) order.push(s);
    for(const s of lit) if(!order.includes(s)) order.push(s);
    picked=order;
    let slot=0;
    if(holder) {
      const b=bulbs[slot++];
      // 部分城市全天共用同一个预设，晨昏还要按当地时段保留暖光。
      const daylight=!room && look?.day && !shaded && (o.day??(look.id!=='dusk' && look.id!=='dawn'));
      b.position.copy(holder);b.color.copy(warm);b.distance=room?5.2:9;b.decay=2;
      b.intensity=(room?7:66)*(daylight?.15:1);
    }
    const keyLights=[];
    for(const s of order) {
      const b=bulbs[slot++];
      if(!b) break;
      b.position.copy(s.point);
      const f=fixture(s);
      b.color.set(s.color??f.color);
      b.distance=radiusOf(s,room);b.decay=f.decay;
      b.intensity=candelaOf(s,look,room,ground,flicker(s,seconds))*(weights.get(s)??1);
      // 立方阴影只交给高挂主灯；矮落地灯、桌灯与壁炉火源包在灯罩/炉腔内，切过去会自遮出整片黑盘。
      const drop=s.drop>0?s.drop:(ground==null?s.point.y:s.point.y-ground);
      if((room||accents.get(s)>.5)&&f!==fixtures.bounce&&f!==fixtures.furnace&&s.shadow!==false&&
        (s.priority||s.main||(room&&s.kind!=='room'&&drop>=2.2))) keyLights.push(b);
    }
    for(;slot<bulbs.length;slot++) bulbs[slot].intensity=0;
    for(const [i,l] of priority.entries()) {
      const source=keyLights[i];
      // 空槽不发光也不重绘，重新点亮时补一次六面阴影。
      if(!source) {
        l.intensity=0;l.userData.drawn=false;l.shadow.needsUpdate=false;
        continue;
      }
      if(!l.position.equals(source.position)||!l.userData.drawn||(!reduced&&seconds-l.userData.at>.25)||seconds<l.userData.at) {
        l.shadow.needsUpdate=true;l.userData.at=seconds;l.userData.drawn=true;
      }
      l.position.copy(source.position);l.color.copy(source.color);l.distance=source.distance;
      l.decay=source.decay;
      l.intensity=source.intensity;source.intensity=0;
    }
    for(const [i,spot] of spots.entries()) {
      const s=active[i];
      if(!s) {spot.intensity=0;continue;}
      const f=fixture(s);
      spot.position.copy(s.point);
      const to=s.target?(Array.isArray(s.target)?tmp.fromArray(s.target):tmp.copy(s.target)):
        tmp.copy(s.point).add(tmp2.set(...(s.direction??[0,-1,.14])).multiplyScalar(4));
      spot.target.position.copy(to);
      spot.color.set(s.color??f.color);spot.distance=radiusOf(s,room);spot.decay=f.decay;
      const street=!room&&f===fixtures.cone;
      // 大角度灯罩从轴心起渐暗，斜向余光可达临街墙体。地标仍按指定方向照射。
      spot.angle=(room?40:street?86:54)*Math.PI/180;
      spot.penumbra=room?(f===fixtures.cone?.25:.45):street?.96:.83;
      spot.intensity=candelaOf(s,look,room,ground)*(f===fixtures.cone?(street?.21:.36):1);
    }
    if(pools) {
      let n=0;
      for(const s of [...candles,...points]) {
        if(n>=quota.pools) break;
        const w=chosen.has(s)?1-(weights.get(s)??1):1;
        if(w<=.01 || shaded) continue;
        const radius=radiusOf(s,room);
        if(frustum && !frustum.intersectsSphere(new T.Sphere(s.point,radius))) continue;
        matrix.makeScale(radius,radius,radius).setPosition(s.point);
        pools.setMatrixAt(n,matrix);
        color.set(s.color??fixture(s).color).multiplyScalar(candelaOf(s,look,room,ground,flicker(s,seconds))*w);
        pools.setColorAt(n,color);
        n++;
      }
      pools.count=n;
      pools.instanceMatrix.needsUpdate=true;
      pools.instanceColor.needsUpdate=true;
    }
    return {points:order.length+(holder?1:0),pools:pools?.count??0};
  }
  /** 最近 n 盏有效光源（位置、颜色×强度），供水面倒影与角色受光。 */
  function nearest(at,n=4) {
    const list=[...bulbs,...priority,...spots].filter(b=>b.intensity>0);
    list.sort((a,b)=>a.position.distanceToSquared(at)-b.position.distanceToSquared(at));
    return list.slice(0,n);
  }
  // 立方阴影在主画面前单独重绘（镜头只看预渲染层：不画任何物件，只收集阴影灯并更新其阴影图）。
  // 室内静态时只在进屋、灯位变化时重绘一次，返回本次阴影绘制调用数供成本记录。
  let probe=null,probeTarget=null;
  function prepass(renderer,scene,camera) {
    if(!priority.some(l=>l.castShadow&&l.shadow.needsUpdate)||!renderer.shadowMap.enabled) return 0;
    probe??=new T.PerspectiveCamera();
    probeTarget??=new T.WebGLRenderTarget(1,1,{depthBuffer:false});
    probe.copy(camera);probe.layers.set(PREPASS_LAYER);
    const previous=renderer.getRenderTarget(),background=scene.background;
    scene.background=null;
    try {
      renderer.setRenderTarget(probeTarget);
      renderer.render(scene,probe);
      return renderer.info.render.calls;
    } finally {
      scene.background=background;
      renderer.setRenderTarget(previous);
    }
  }
  return {
    update,nearest,group,prepass,
    dispose() {
      accents.clear();
      group.removeFromParent();
      for(const b of bulbs) b.dispose();
      for(const l of priority) l.dispose();
      for(const s of spots) s.dispose();
      if(pools) {pools.removeFromParent();pools.dispose();}
      poolGeometry.dispose();poolMaterial?.dispose();probeTarget?.dispose();
    }
  };
}

/**
 * 主光阴影相机按视锥地面投影拟合，并按阴影纹素对齐防止游泳闪烁。
 * @param {T.DirectionalLight} sun 已设好方向（position - target）的主光
 */
export function fitSun(sun,camera,aim,{ground=aim.y,mapSize=2048,dir,reach=2.4,extent}={}) {
  const forward=(dir?tmp.copy(dir):tmp.copy(sun.position).sub(sun.target.position)).normalize();
  const right=new T.Vector3().crossVectors(Math.abs(forward.y)>.98?new T.Vector3(1,0,0):new T.Vector3(0,1,0),forward).normalize();
  const up=new T.Vector3().crossVectors(forward,right);
  const ray=new T.Ray(),plane=new T.Plane(new T.Vector3(0,1,0),-ground);
  const limit=camera.position.distanceTo(aim)*reach;
  let minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity;
  const p=new T.Vector3(),q=new T.Vector3();
  for(const x of [-1,0,1]) for(const y of [-1,0,1]) {
    ray.origin.setFromMatrixPosition(camera.matrixWorld);
    ray.direction.set(x,y,.5).unproject(camera).sub(ray.origin).normalize();
    const hit=ray.intersectPlane(plane,p);
    if(!hit || hit.distanceTo(ray.origin)>limit) ray.at(limit,p);
    for(const lift of [0,10]) {
      q.copy(p);q.y+=lift;
      const u=q.dot(right),v=q.dot(up);
      minX=Math.min(minX,u);maxX=Math.max(maxX,u);minY=Math.min(minY,v);maxY=Math.max(maxY,v);
    }
  }
  if(extent) {
    minX=maxX=aim.dot(right);minY=maxY=aim.dot(up);
  }
  const size=extent?extent*2:Math.ceil((Math.max(maxX-minX,maxY-minY)+6)/4)*4;
  const texel=size/mapSize;
  const cu=Math.round((minX+maxX)/2/texel)*texel,cv=Math.round((minY+maxY)/2/texel)*texel;
  const along=aim.dot(forward);
  const center=new T.Vector3().addScaledVector(right,cu).addScaledVector(up,cv).addScaledVector(forward,along);
  const cam=sun.shadow.camera;
  cam.left=-size/2;cam.right=size/2;cam.top=size/2;cam.bottom=-size/2;
  cam.near=.5;cam.far=220;
  cam.updateProjectionMatrix();
  sun.target.position.copy(center);
  sun.position.copy(center).addScaledVector(forward,110);
  sun.target.updateMatrixWorld();
  sun.updateMatrixWorld();
  return size;
}

export const fixtures={
  bounce:{distance:5.2,decay:0,power:1,color:0xb7d5ff},
  room:{distance:4.6,decay:2,power:1,color:0xffd397},
  candle:{distance:3.2,decay:2,power:.8,color:0xff7c00},
  door:{distance:4.8,decay:2,power:1.4,color:0xffdfa0},
  cone:{distance:4.8,decay:1,power:1.6,color:0xffbc59,spot:true},
  flood:{distance:16,decay:2,power:3,color:0xffdfa0,spot:true},
  window:{power:.9,color:0xffd9a0},
  furnace:{distance:6.4,decay:2,power:2.2,color:0xff8a3a},
  cold:{distance:6.4,decay:2,power:1.2,color:0x8fd6ff}
};
function fixture(s) {
  const alias={fill:'bounce',lamp:'cone',street:'cone',wall:'door',paper:'door',fire:'furnace',crystal:'cold',landmark:'flood'};
  return fixtures[s.kind]??fixtures[alias[s.kind]]??fixtures.door;
}
function radiusOf(spec,room) {
  const f=fixture(spec);
  if(!room) return f===fixtures.cone?7.6:f.distance;
  const r=spec.distance>0?spec.distance:f.distance;
  return Math.min(r,f===fixtures.bounce?6.5:5.6);
}
function ownerVisible(node) {
  for(;node;node=node.parent) if(node.visible===false) return false;
  return true;
}

// 逐面检查从灯芯到人物的线段。正上方隔层的灯也要被楼板或桥面遮住。
export function lightVisibility(ground,room,foot) {
  const surfaces=room?.planV4?.slabs??ground.layout?.surfaces;
  if(!surfaces) return;
  const floor=ground.walk?.(foot)?.layer??ground.layer;
  const inside=!!room?.planV4;
  const level=inside && surfaces.find(s=>s.floor===floor&&s.kind!=='landing');
  const visible=spec=>{
    const a=spec.point,b=foot,dx=b.x-a.x,dz=b.z-a.z,dy=b.y+.8-a.y;
    const slab=spec.slab?.id??spec.slab??spec.slabId;
    const owner=surfaces.find(s=>s.id===(slab??spec.surface));
    if(inside) {
      if(slab!=null&&!owner) return false;
      if(level && (owner && owner.floor!==floor || spec.floor!=null && spec.floor!==floor)) return false;
      // 未标层的旧灯仍需通过下方楼板与墙体的线段检查。
      if(owner && (a.y<=owner.y || spec.drop!=null && spec.drop<=0)) return false;
    } else if(owner && owner.layer!==floor && owner.layer!=null && owner.ceiling!=null) return false;
    for(const s of surfaces) {
      const h=surfaceY(s,a),diff=dy+h-surfaceY(s,b);
      if(Math.abs(diff)>.0001) {
        const t=(h-a.y)/diff;
        if(t>.001&&t<.999&&onSurface(s,{x:a.x+dx*t,z:a.z+dz*t})) return false;
      }
      for(const [i,e] of (s.edge??[]).entries()) {
        if(e.kind!=='wall'&&e.kind!=='retain') continue;
        const u=s.outline[i],v=s.outline[(i+1)%s.outline.length];
        const x=v.x-u.x,z=v.z-u.z,det=dx*z-dz*x;
        if(Math.abs(det)<1e-6) continue;
        const t=((u.x-a.x)*z-(u.z-a.z)*x)/det;
        const q=((u.x-a.x)*dz-(u.z-a.z)*dx)/det;
        if(t<=0||t>=1||q<0||q>1) continue;
        const y=a.y+dy*t-surfaceY(s,{x:u.x+x*q,z:u.z+z*q});
        if(y>=-(e.drop??0)&&y<=(e.height??0)) return false;
      }
    }
    return true;
  };
  if(level) {
    // 矮台和下沉池与主地坪互相挖空，不能用旁边台阶的标高切掉整间的墙面和桌面。
    // 只有上覆楼层才设接光上限。灯芯的所属层及光路仍逐个按上面的规则检查。
    const top=surfaces.reduce((y,s)=>{
      if(s.y<=level.y||s.kind==='landing'||s.kind==='stage'||s.kind==='pit') return y;
      if(level.kind==='pit'&&s.kind==='floor'&&s.y===0) return y;
      return Math.min(y,s.y);
    },1e4);
    visible.band={bottom:level.y,top};
    if(level.kind==='stage') {
      // 矮台墙裙上的光衰减到下一层踏面即止，既不截断墙面也不照到下方地板。
      const sill=surfaces.reduce((y,s)=>s.kind!=='landing'&&s.y<level.y?Math.max(y,s.y):y,0);
      visible.band.fade=Math.max(.22,level.y-sill);
    }
  }
  return visible;
}

export function sunDirection(dir,altitude,out) {
  const a=Math.atan2(dir[0],dir[2]),e=altitude*Math.PI/180;
  return out.set(Math.sin(a)*Math.cos(e),Math.sin(e),Math.cos(a)*Math.cos(e));
}

// 远级不叠加光照，仅提供阴影。近级投影的外缘 10% 逐步混入远级。
export function cascadedSun(scene,sun) {
  const band=roomBand(scene);
  const far=new T.DirectionalLight(0xffffff,0);
  far.shadow.mapSize.set(1024,1024);
  Object.assign(far.shadow,{normalBias:.05,bias:-.0004,radius:2});
  // 远级是深度通道的零强度辅助灯，随渲染调用进出，避免参与场景常驻光源的管理。
  return {
    render(draw) {
      if(!far.castShadow) return draw();
      scene.add(far,far.target);
      try {return draw();}
      finally {far.removeFromParent();far.target.removeFromParent();}
    },
    fit(camera,aim,dir) {
      far.castShadow=sun.castShadow;
      far.shadow.camera.layers.mask=sun.shadow.camera.layers.mask;
      // 日照增强时让遮光面保留部分漫射亮度，近级半影以米标定，切档不变宽。
      // 夜光、洞窟和室内弱光沿用原投影，零强度光不产生额外辐照。
      const daylight=T.MathUtils.smoothstep(sun.intensity,1.7,2.45);
      sun.shadow.intensity=far.shadow.intensity=1-.23*daylight;
      sun.shadow.radius=T.MathUtils.lerp(3,.22*sun.shadow.mapSize.x/50,daylight);
      far.shadow.radius=2+.45*daylight;
      fitSun(sun,camera,aim,{dir,mapSize:sun.shadow.mapSize.x,extent:25});
      fitSun(far,camera,aim,{dir,mapSize:1024,extent:Math.max(78,camera.position.distanceTo(aim)*1.35)});
    },
    bind(root) {
      function bindMaterial(mat) {
        if(!mat?.isMeshStandardMaterial) return;
        chainCompile(mat,'hd-csm-3',shader=>{
          shader.uniforms.hdRoomBand=band;
          shader.uniforms.hdSillFade=band.fade;
          const chunk=T.ShaderChunk.lights_fragment_begin
            .replace(/directLight\.color \*= .*getShadow\( directionalShadowMap.*;/,
              line=>`#if NUM_DIR_LIGHT_SHADOWS == 2 && UNROLLED_LOOP_INDEX == 0
                directionalLightShadow=directionalLightShadows[ 1 ];
                hdFarShadow=getShadow(directionalShadowMap[ 1 ],directionalLightShadow.shadowMapSize,
                  directionalLightShadow.shadowIntensity,directionalLightShadow.shadowBias,
                  directionalLightShadow.shadowRadius,vDirectionalShadowCoord[ 1 ]);
                hdNearUV=abs(vDirectionalShadowCoord[ 0 ].xy/vDirectionalShadowCoord[ 0 ].w-.5);
                directionalLightShadow=directionalLightShadows[ 0 ];
                directLight.color*=(directLight.visible && receiveShadow) ? mix(
                  getShadow(directionalShadowMap[ 0 ],directionalLightShadow.shadowMapSize,
                  directionalLightShadow.shadowIntensity,directionalLightShadow.shadowBias,
                  directionalLightShadow.shadowRadius,vDirectionalShadowCoord[ 0 ]),
                  hdFarShadow,smoothstep(.445,.495,max(hdNearUV.x,hdNearUV.y))) : 1.;
              #else
                ${line}
              #endif`)
            .replace(/getSpotLightInfo\( spotLight, geometryPosition, directLight \);[\s\S]*?RE_Direct\( [^;]+;/,
              block=>'hdSpecular=reflectedLight.directSpecular;\n'+block+
                '\n if(spotLight.decay<1.5) reflectedLight.directSpecular=mix(hdSpecular,reflectedLight.directSpecular,.1);')
            .replace(/get(?:Point|Spot)LightInfo\( [^;]+;/g,line=>
              line+'\n directLight.color=hdLocalFlux(directLight.color,hdWorldY);');
          // 规则熄灯时连同固定灯芯的自发光一起关闭，保留旅人及其实际持灯。
          shader.fragmentShader=receivingLayer+shader.fragmentShader.replace('#include <lights_fragment_begin>',
            'if(hdRoomBand.w>.5) totalEmissiveRadiance=vec3(0.);\n'+
            'float hdFarShadow; vec2 hdNearUV; vec3 hdSpecular;\n'+
            'float hdWorldY=cameraPosition.y-dot(viewMatrix[1].xyz,vViewPosition);\n'+chunk);
        });
      }
      root.traverse(o=>{
        if(Array.isArray(o.material)) o.material.forEach(bindMaterial);
        else bindMaterial(o.material);
      });
    },
    dispose(){far.shadow.dispose();far.removeFromParent();far.target.removeFromParent();}
  };
}
