import * as T from '../three.module.js';

/*
 * 灯光配额、光池与主光阴影（3.4 节）。
 *
 * 测光标定（ACES 前线性值，曝光 1.0，衰减 decay=2，three 物理光照单位 cd）。
 * 漫反射出射 = albedo/π · I · cosθ / r²。以常见铺石 albedo≈0.35 计：
 *   kind     基准 cd   灯高   光池中心亮度    6 m 外
 *   lamp      90       3.0 m  ≈1.1–1.4       ≈0.10–0.13   （煤气灯，规范 1.2–1.6 / 0.08–0.15）
 *   paper     45       2.2 m  ≈1.0           ≈0.05        （纸灯笼，自发光 2.5 交给 bloom）
 *   window    40       —      —              —            （室内透窗，另配 SpotLight + 光柱）
 *   fire     120       1.2 m  ≈1.6–2.0       闪烁 ±15% 2–4 Hz（火盆、壁炉、熔炉）
 *   crystal   50       —      冷色           —
 *   room      70       2.5 m  ≈1.0–1.3       （室内吊灯、落地灯）
 * 持灯者室内 60 cd，户外 66 cd，白昼降至 15%，距离 9 m，暖色 #ffcf93，占第 0 位。
 * 超出配额的灯不熄灭，转为光池体积：按深度重建世界坐标与法线，加法叠加点光 35% 的亮度，
 * 因而落在台阶、墙脚上的形状与真实点光一致。
 */
export const candela={lamp:90,paper:45,window:40,fire:120,crystal:50,room:70,default:80};
// 按灯高自动标定：I = 目标光池中心亮度 · π / albedo(0.35) · h²。各城灯具高度差别很大（室内吊灯 1.2 m、
// 街灯 3 m、灯塔 20 m），用统一的地面亮度目标代替固定 cd，避免低挂灯烧白、高杆灯发暗。
// 街灯 0.88：门口多灯近距叠加时石墙不烧白，辉光仍由灯芯 HDR 承担。
export const poolTarget={lamp:.88,paper:.55,window:.4,fire:1.1,crystal:.5,room:.5,default:.7};
export const quotas={high:{point:16,shadow:1,pools:48},mid:{point:12,shadow:0,pools:32},compact:{point:6,shadow:0,pools:16}};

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
    gl_FragColor=vec4(vColor*lambert*edge*edge*0.35*0.318/(dist*dist+0.6),1.0);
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
  const group=new T.Group();
  group.name='hd2d.lights';
  scene.add(group);
  const bulbs=Array.from({length:quota.point},()=>{
    const l=new T.PointLight(0,0,10,2);
    group.add(l);
    return l;
  });
  // 室内阴影灯（high 档 1 盏，512 立方阴影图）。
  let shadowLamp=null;
  if(quota.shadow) {
    shadowLamp=new T.PointLight(0,0,10,2);
    shadowLamp.shadow.mapSize.set(512,512);
    shadowLamp.shadow.bias=-.002;shadowLamp.shadow.normalBias=.03;shadowLamp.shadow.radius=2;
    shadowLamp.shadow.camera.near=.15;
    // 室内陈设是静态的：立方阴影只在灯位变化或每 0.25 s（有动态时）重绘一次，避免每帧 6 面重绘。
    shadowLamp.shadow.autoUpdate=false;
    shadowLamp.layers.enable(PREPASS_LAYER);
    group.add(shadowLamp);
  }
  // 两道窗光 SpotLight，常驻以保持灯光种类数稳定，不随换景重编译着色器。
  const spots=Array.from({length:2},()=>{
    const s=new T.SpotLight(0,0,14,32*Math.PI/180,.6,2);
    group.add(s,s.target);
    return s;
  });
  let pools=null,poolMaterial=null;
  const poolGeometry=new T.IcosahedronGeometry(1,1);
  if(overlay && shared) {
    poolMaterial=new T.ShaderMaterial({
      vertexShader:poolVertex,fragmentShader:poolFragment,
      uniforms:{tLinear:shared.tLinear,tanHalf:shared.tanHalf,resolution:shared.resolution,camWorld:shared.camWorld,far:shared.far},
      transparent:true,depthTest:false,depthWrite:false,blending:T.AdditiveBlending,side:T.BackSide,toneMapped:false
    });
    pools=new T.InstancedMesh(poolGeometry,poolMaterial,quota.pools);
    pools.instanceColor=new T.InstancedBufferAttribute(new Float32Array(quota.pools*3),3);
    pools.frustumCulled=false;pools.count=0;pools.name='hd2d.pools';
    overlay.add(pools);
  }
  const weights=new WeakMap();
  const matrix=new T.Matrix4(),color=new T.Color();
  let picked=[];

  function candelaOf(spec,look,room,ground) {
    const kind=spec.kind??(room?'room':'lamp');
    // 灯具自带挂高优先：固定楼层的灯不随主角上下楼的落脚高度骤明骤暗。
    const h=Math.min(5,Math.max(1.1,spec.drop>0?spec.drop:(ground==null?2.6:spec.point.y-ground)));
    const base=(poolTarget[kind]??poolTarget.default)*Math.PI/.35*h*h;
    return Math.min(165,base*Math.min(1.25,Math.max(.6,Math.sqrt(spec.intensity??1))))*(look?.lampGain??1);
  }
  function flicker(spec,seconds) {
    let f=1+(spec.pulse??0)*Math.sin(seconds*(spec.frequency??1));
    if(spec.kind==='fire') f*=1+.15*Math.sin(seconds*17.3+spec.point.x)*Math.sin(seconds*5.1+spec.point.z);
    return f;
  }

  /**
   * @param {Array} specs chunk.lights：{point,color,distance,intensity,pulse,frequency,pool?,shaft?,kind?}
   * @param {T.Vector3} aim 瞄点（主角脚点上方）
   * @param {{look?:object,holder?:T.Vector3|null,room?:boolean,shaded?:boolean,seconds?:number,dt?:number,frustum?:T.Frustum,day?:boolean}} o
   */
  function update(specs=[],aim,o={}) {
    const {look,holder,room,shaded,seconds=0,dt=1/60,frustum,ground,reduced}=o;
    // 减少动态或静帧重绘时直接到位，不留半亮的过渡态。
    const ease=reduced||!(dt>0)?1:1-Math.exp(-dt/.25);
    const windows=[],points=[];
    for(const s of specs) (s.kind==='window'?windows:points).push(s);
    for(const s of points) s._score=s.point.distanceTo(aim)/Math.max(.05,s.intensity??1);
    points.sort((a,b)=>a._score-b._score);
    const slots=bulbs.length-(holder?1:0);
    const lit=shaded?[]:points.slice(0,slots);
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
      b.position.copy(holder);b.color.copy(warm);b.distance=9;
      b.intensity=(room?60:66)*(daylight?.15:1);
    }
    let shadowSpec=null;
    for(const s of order) {
      const b=bulbs[slot++];
      if(!b) break;
      b.position.copy(s.point);
      b.color.set(s.color??0xffc27a);
      b.distance=Math.max(8,(s.distance??8)*1.25);
      b.intensity=candelaOf(s,look,room,ground)*flicker(s,seconds)*(weights.get(s)??1);
      // 立方阴影只交给高挂主灯；矮落地灯、桌灯与壁炉火源包在灯罩/炉腔内，切过去会自遮出整片黑盘。
      const drop=s.drop>0?s.drop:(ground==null?s.point.y:s.point.y-ground);
      if(room && !shadowSpec && s.kind!=='fire' && drop>=2.2) shadowSpec={s,b};
    }
    for(;slot<bulbs.length;slot++) bulbs[slot].intensity=0;
    if(shadowLamp) {
      const on=!!(room && shadowSpec);
      if(shadowLamp.castShadow!==on) {shadowLamp.castShadow=on;shadowLamp.userData.drawn=false;}
      if(on) {
        // 最近的室内主灯改由阴影灯承担，原槽位熄灭，避免重复照明。
        const moved=!shadowLamp.position.equals(shadowSpec.b.position);
        if(moved || !shadowLamp.userData.drawn || (!reduced && seconds-(shadowLamp.userData.at??-1)>.25) || seconds<(shadowLamp.userData.at??0)) {
          shadowLamp.shadow.needsUpdate=true;shadowLamp.userData.at=seconds;shadowLamp.userData.drawn=true;
        }
        shadowLamp.position.copy(shadowSpec.b.position);
        shadowLamp.color.copy(shadowSpec.b.color);
        shadowLamp.distance=shadowSpec.b.distance;
        shadowLamp.intensity=shadowSpec.b.intensity;
        shadowSpec.b.intensity=0;
      } else shadowLamp.intensity=0;
    }
    for(const [i,spot] of spots.entries()) {
      const s=!shaded && windows[i];
      if(!s) {spot.intensity=0;continue;}
      spot.position.copy(s.point);
      const to=s.target?tmp.copy(s.target):tmp.copy(s.point).add(tmp2.set(...(s.direction??[0,-1,.6])).multiplyScalar(4));
      spot.target.position.copy(to);
      spot.color.set(s.color??(look?.day?0xdfe8ff:0x9fb2e6));
      spot.distance=s.distance??14;
      spot.intensity=candelaOf({...s,kind:'window'},look,room,ground)*2.2;
    }
    if(pools) {
      let n=0;
      for(const s of points) {
        if(n>=quota.pools) break;
        const w=chosen.has(s)?1-(weights.get(s)??1):1;
        if(w<=.01 || shaded) continue;
        const radius=Math.max(2.5,(s.pool??(s.distance??8)*.4)*1.6);
        if(frustum && !frustum.intersectsSphere(new T.Sphere(s.point,radius))) continue;
        matrix.makeScale(radius,radius,radius).setPosition(s.point);
        pools.setMatrixAt(n,matrix);
        color.set(s.color??0xffc27a).multiplyScalar(candelaOf(s,look,room,ground)*flicker(s,seconds)*w);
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
    const list=[...bulbs,...(shadowLamp?[shadowLamp]:[])].filter(b=>b.intensity>0);
    list.sort((a,b)=>a.position.distanceToSquared(at)-b.position.distanceToSquared(at));
    return list.slice(0,n);
  }
  // 立方阴影在主画面前单独重绘（镜头只看预渲染层：不画任何物件，只收集阴影灯并更新其阴影图）。
  // 室内静态时只在进屋、灯位变化时重绘一次，返回本次阴影绘制调用数供成本记录。
  let probe=null,probeTarget=null;
  function prepass(renderer,scene,camera) {
    if(!shadowLamp?.castShadow || !shadowLamp.shadow.needsUpdate || !renderer.shadowMap.enabled) return 0;
    probe??=new T.PerspectiveCamera();
    probeTarget??=new T.WebGLRenderTarget(1,1,{depthBuffer:false});
    probe.copy(camera);probe.layers.set(PREPASS_LAYER);
    const previous=renderer.getRenderTarget(),background=scene.background;
    scene.background=null;
    renderer.setRenderTarget(probeTarget);
    renderer.render(scene,probe);
    scene.background=background;
    renderer.setRenderTarget(previous);
    return renderer.info.render.calls;
  }
  return {
    update,nearest,group,prepass,
    dispose() {
      group.removeFromParent();
      for(const b of bulbs) b.dispose();
      shadowLamp?.dispose();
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
export function fitSun(sun,camera,aim,{ground=aim.y,mapSize=2048,dir,reach=2.4}={}) {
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
  const size=Math.ceil((Math.max(maxX-minX,maxY-minY)+6)/4)*4;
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
