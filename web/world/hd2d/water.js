import * as T from '../three.module.js';

/*
 * 水体着色器（3.7 节）。在管线的水面层渲染，读取第 1 步的线性视深副本求水厚。
 * 深浅吸收、双层像素法线、菲涅尔天光、沿岸水深变化驱动的白沫与接触岸线、
 * 最近 8 盏点光的竖向拉长倒影、雨滴涟漪。禁止任何石、泥贴图上水面。
 */
const vertex=/* glsl */`
  varying vec3 vWorld;
  varying vec3 vDye;
  varying float vViewZ;
  varying float vTop;
  void main() {
    vec3 dye=vec3(1.0);
    #ifdef USE_COLOR
      dye*=color.rgb;
    #endif
    #ifdef USE_INSTANCING_COLOR
      dye*=instanceColor;
    #endif
    vDye=dye;
    vec4 local=vec4(position,1.0);
    #ifdef USE_INSTANCING
      local=instanceMatrix*local;
    #endif
    vec4 world=modelMatrix*local;
    vWorld=world.xyz;
    vec3 n=normal;
    #ifdef USE_INSTANCING
      n=mat3(instanceMatrix)*n;
    #endif
    vTop=normalize(mat3(modelMatrix)*n).y;
    vec4 view=viewMatrix*world;
    vViewZ=-view.z;
    gl_Position=projectionMatrix*view;
  }
`;
const fragment=/* glsl */`
  uniform sampler2D tLinear,normalMap,foamMap;
  uniform vec2 resolution;
  uniform float time,normalScale,rain,foamLevel,dyeMix,far,lampGain,chroma,glintGain;
  uniform vec3 deep,shallow,foamColor,skyTop,skyHorizon;
  uniform vec2 flowA,flowB;
  uniform vec3 sunDir,sunColor;
  uniform vec4 lampPos[8];
  uniform vec3 lampColor[8];
  varying vec3 vWorld;
  varying vec3 vDye;
  varying float vViewZ;
  varying float vTop;
  vec2 ripple(vec2 p,float t) {
    vec2 cell=floor(p*0.9),f=fract(p*0.9)-0.5;
    float h=fract(sin(dot(cell,vec2(12.9898,78.233)))*43758.5453);
    float phase=fract(t+h);
    float r=length(f-vec2(h-0.5,fract(h*7.13)-0.5)*0.5);
    float ring=sin((r-phase*0.45)*40.0)*(1.0-phase)*smoothstep(0.02,0.0,abs(r-phase*0.45)-0.04);
    return (f/max(r,1e-3))*ring;
  }
  void main() {
    // 侧面（大水体盒的四壁）只给深色，避免泥色条纹。
    if(vTop<0.5) { gl_FragColor=vec4(deep*0.6,1.0); return; }
    vec2 px=floor(vWorld.xz*32.0)/32.0;
    vec2 uvA=px/6.0+flowA*time/6.0,uvB=px/6.0*1.37+flowB*time/6.0;
    vec3 n1=texture2D(normalMap,uvA).xyz*2.0-1.0,n2=texture2D(normalMap,uvB).xyz*2.0-1.0;
    vec2 tilt=(n1.xy+n2.xy)*normalScale;
    if(rain>0.0) {
      vec2 rp=vec2(0.0);
      for(int i=0;i<4;i++) rp+=ripple(px*(1.0+float(i)*0.37)+float(i)*3.1,time*(0.9+0.1*float(i))+float(i)*0.25);
      tilt+=rp*0.12*rain;
    }
    vec3 N=normalize(vec3(tilt.x,1.0,tilt.y));
    vec3 V=normalize(cameraPosition-vWorld);
    float scene=texture2D(tLinear,gl_FragCoord.xy/resolution).r;
    float t=scene>=far*0.98?50.0:max(0.0,scene-vViewZ);
    vec3 dyeTone=mix(vec3(1.0),vDye/max(0.001,max(vDye.r,max(vDye.g,vDye.b))),dyeMix);
    vec3 body=mix(shallow,deep,1.0-exp(-t*0.9))*dyeTone;
    float luminance=dot(body,vec3(.2126,.7152,.0722));
    body=mix(vec3(luminance),body,chroma);
    float fres=0.02+0.98*pow(1.0-max(dot(N,V),0.0),5.0);
    vec3 R=reflect(-V,N);
    vec3 sky=mix(skyHorizon,skyTop,clamp(R.y,0.0,1.0));
    vec3 color=mix(body,sky,fres);
    // 保留顺光的零星闪点，浅水的平缓波纹不整片截成白色。
    float glint=pow(max(dot(R,sunDir),0.0),310.0);
    color+=sunColor*smoothstep(.54,.97,glint)*glintGain;
    // 灯影：沿视线与横向两轴重投到局部起伏法线的切平面并正交化，半程向量的两个分子随波纹偏转，
    // 竖向光带被像素法线切成断续的亮片，暗水间隙保留；倒影仍落在灯的正下方延长线上。
    vec3 Nr=normalize(vec3(tilt.x*0.7,1.0,tilt.y*0.7));
    vec3 flat0=normalize(vec3(V.x,0.0,V.z)+vec3(1e-4,0.0,0.0));
    vec3 along=normalize(flat0-Nr*dot(flat0,Nr));
    vec3 across=normalize(cross(Nr,along));
    for(int i=0;i<8;i++) {
      if(lampPos[i].w<=0.0) continue;
      vec3 L=lampPos[i].xyz-vWorld;
      float d2=dot(L,L);
      vec3 H=normalize(normalize(L)+V);
      float hn=max(dot(H,Nr),1e-3);
      float ha=dot(H,along)/hn,hc=dot(H,across)/hn;
      // 半程向量沿视线方向的分量放宽（约 0.27），形成竖向拉长的灯影光带；横向略展，随波纹断开。
      float lobe=exp(-(hc*hc/0.0026+ha*ha/0.075));
      // 距离衰减放缓：远处岸灯也能在夜海上拉出清晰的竖向倒影。日间灯影另乘 lampGain。
      vec3 glow=lampColor[i]*lobe*0.9*lampGain/(d2*0.20+2.0);
      // 保色压顶：单灯倒影最亮通道限到 2.4，亮芯留灯色而不烧成实白。
      color+=glow*min(1.0,2.4/max(1e-3,max(glow.r,max(glow.g,glow.b))));
    }
    // 下方三个语句也是野地 water.js 接入岸雾、抗锯齿和流向的锚点。
    float foam=0.0;
    float f=texture2D(foamMap,px/3.0+flowA*time*0.1).r;
    if(t<0.24) {
      float thr=0.59+0.26*t/0.24+0.04*sin(time*1.3);
      foam=step(thr,f);
    }
    float g=texture2D(foamMap,px/1.7-flowB*time*0.05+0.37).r;
    float rim=0.018+0.058*clamp(0.65*f+0.55*g-0.2,0.0,1.0);
    if(t<rim) foam=1.0;
    // 平底浅渠也会整片满足浅水阈值。用垂直水厚的空间变化辨别岸脚，
    // 与水面像素的世界尺寸相比，避免镜头拉远时每一块礁石都被描白。
    float depthChange=fwidth(t*max(V.y,0.));
    float footprint=max(.001,length(fwidth(vWorld.xz)));
    float shore=smoothstep(.035,.45,depthChange/footprint);
    foam*=mix(.06,1.,shore)*(1.-smoothstep(.08,.24,t));
    foam*=.36+.54*smoothstep(.30,.83,.54*f+.46*g);
    // 岸脚仍有断续的浅色回水。两层浪纹偏转天光，在平缓水面保留大片明暗。
    float crest=smoothstep(.12,.73,.38*f+.62*g);
    float washLight=shore*(1.-smoothstep(.025,.19,t))*(.045+.24*crest);
    foam=max(foam,washLight);
    float swell=dot(n1.xy+n2.xy,vec2(.64,-.77));
    color*=1.+.18*clamp(swell,-1.,1.);
    float wetLine=1.0-smoothstep(rim,rim+.22,t);
    color*=1.0-.13*wetLine;
    color=mix(color,foamColor*foamLevel,foam*(.34+.22*g));
    float alpha=max(foam,mix(0.62,1.0,clamp(t/1.2,0.0,1.0)));
    gl_FragColor=vec4(color,alpha);
  }
`;

// ---- 程序回退贴图：像素风法线（6 级量化高度场）与白沫胞元。缺 _shared 贴图时使用。 ----
let fallback=null,users=0;
function proceduralMaps() {
  const size=64,h=new Float32Array(size*size);
  const tau=Math.PI*2;
  for(let y=0;y<size;y++) for(let x=0;x<size;x++) {
    const u=x/size*tau,v=y/size*tau;
    let s=Math.sin(u*2+Math.sin(v*3)*.8)*.5+Math.sin(v*3+u)*.35+Math.sin(u*5-v*4)*.18+Math.sin(u*7+v*2+1.3)*.1;
    h[y*size+x]=Math.round((s+1.1)*3)/6;
  }
  const n=new Uint8Array(size*size*4);
  for(let y=0;y<size;y++) for(let x=0;x<size;x++) {
    const at=(i,j)=>h[((j+size)%size)*size+(i+size)%size];
    const dx=at(x+1,y)-at(x-1,y),dy=at(x,y+1)-at(x,y-1);
    const l=Math.hypot(dx,dy,.5);
    const i=(y*size+x)*4;
    n[i]=Math.round((-dx/l*.5+.5)*255);n[i+1]=Math.round((-dy/l*.5+.5)*255);n[i+2]=Math.round((.5/l*.5+.5)*255);n[i+3]=255;
  }
  const f=new Uint8Array(size*size*4);
  const seeds=Array.from({length:18},(_,k)=>[(Math.sin(k*91.7)*.5+.5)*size,(Math.sin(k*47.3+2)*.5+.5)*size]);
  for(let y=0;y<size;y++) for(let x=0;x<size;x++) {
    let d=1e9;
    for(const [sx,sy] of seeds) for(const ox of [-size,0,size]) for(const oy of [-size,0,size])
      d=Math.min(d,Math.hypot(x-sx-ox,y-sy-oy));
    const v=Math.max(0,Math.min(255,Math.round(255*(1-d/9))));
    const i=(y*size+x)*4;f[i]=f[i+1]=f[i+2]=v;f[i+3]=255;
  }
  const make=data=>{
    const t=new T.DataTexture(data,size,size);
    t.wrapS=t.wrapT=T.RepeatWrapping;t.magFilter=t.minFilter=T.NearestFilter;t.generateMipmaps=false;
    t.needsUpdate=true;return t;
  };
  return {normal:make(n),foam:make(f)};
}
let external=null;
/** E2 加载 textures/_shared/water_normal.png、water_foam.png 后可注入；未注入时用程序回退。 */
export function setWaterTextures(maps) {
  external=maps && maps.normal?maps:null;
  if(external) for(const t of [external.normal,external.foam]) if(t) {
    t.wrapS=t.wrapT=T.RepeatWrapping;t.magFilter=T.NearestFilter;t.needsUpdate=true;
  }
}

const linear=hex=>new T.Color(hex);

/**
 * @param {{deep?:string,shallow?:string,foam?:string,flow?:number[][],wave?:number,chroma?:number,shared?:object,maps?:object|null,vertexColors?:boolean,rain?:number,day?:boolean}} opts
 */
export function waterMaterial(opts={}) {
  if(!fallback) fallback=proceduralMaps();
  users++;
  const maps=(opts.maps===undefined?external:opts.maps)??fallback;
  const shared=opts.shared??{};
  const material=new T.ShaderMaterial({
    vertexShader:vertex,fragmentShader:fragment,
    uniforms:{
      tLinear:shared.tLinear??{value:null},resolution:shared.resolution??{value:new T.Vector2(1,1)},
      time:shared.time??{value:0},far:shared.far??{value:260},
      normalMap:{value:maps.normal},foamMap:{value:maps.foam??fallback.foam},
      chroma:{value:opts.chroma??1},glintGain:{value:opts.glint??.32},normalScale:{value:(opts.rain?.46:.31)*(opts.wave??1)},
      rain:{value:opts.rain??0},foamLevel:{value:opts.day?1:.55},lampGain:{value:opts.day?.3:1},dyeMix:{value:.25},
      deep:{value:linear(opts.deep??'#071420')},shallow:{value:linear(opts.shallow??'#1b4652')},
      foamColor:{value:linear(opts.foam??'#e8f1f2')},
      skyTop:{value:new T.Color(0x1a2236)},skyHorizon:{value:new T.Color(0x2a3550)},
      flowA:{value:new T.Vector2(...(opts.flow?.[0]??[.18,.05]))},flowB:{value:new T.Vector2(...(opts.flow?.[1]??[-.07,.13]))},
      lampPos:shared.lampPos??{value:Array.from({length:8},()=>new T.Vector4())},
      lampColor:shared.lampColor??{value:Array.from({length:8},()=>new T.Color(0,0,0))},
      sunDir:shared.sunDir??{value:new T.Vector3(0,1,0)},sunColor:shared.sunColor??{value:new T.Color(0,0,0)}
    },
    vertexColors:!!opts.vertexColors,transparent:true,depthWrite:true,toneMapped:false
  });
  material.name='hd2d/water';
  material.addEventListener('dispose',()=>{
    if(--users<=0 && fallback) {fallback.normal.dispose();fallback.foam.dispose();fallback=null;users=0;}
  });
  return material;
}

/** 城内与野地的大水面：E2 合批后的 city/water 网格、旧版 water 材质、或显式标注 hd2dWater 的网格。 */
export function isWater(mesh) {
  if(!mesh?.isMesh || mesh.userData.hd2dOwned) return false;
  if(mesh.userData.hd2dWater===true) return true;
  const m=mesh.material;
  if(Array.isArray(m)) return false;
  return mesh.name==='city/water' || m?.name==='city/water' || m?.userData?.kind==='water';
}

/**
 * 为场景树中的水面建立水体代理：共用原网格几何与实例矩阵，原网格隐藏但保留在原批次中，
 * 释放仍由原批次负责。返回 {meshes,update(look),dispose()}。
 */
export function adoptWater(root,layer,{shared,look,maps}={}) {
  const proxies=[];
  root.traverse(o=>{
    if(!isWater(o) || o.userData.hd2dProxy) return;
    const box=(o.geometry.boundingBox??(o.geometry.computeBoundingBox(),o.geometry.boundingBox));
    const material=waterMaterial({...look?.water,shared,maps,vertexColors:!!o.geometry.attributes.color && !o.isInstancedMesh,
      rain:look?.particles?.includes('rain')?1:0,day:look?.day});
    material.uniforms.skyTop.value.setRGB(...(look?.sky??[.1,.13,.2]),T.SRGBColorSpace);
    material.uniforms.skyHorizon.value.setRGB(...(look?.fog?.color??[.15,.2,.3]),T.SRGBColorSpace);
    let proxy;
    if(o.isInstancedMesh) {
      proxy=new T.InstancedMesh(o.geometry,material,o.count);
      proxy.instanceMatrix=o.instanceMatrix;
      if(o.instanceColor) proxy.instanceColor=o.instanceColor;
      proxy.boundingSphere=o.boundingSphere;
    } else proxy=new T.Mesh(o.geometry,material);
    // 合批几何可能带变形目标（实例变形纹理），代理沿用原网格的同一份数据，渲染器才能按相同布局绑定。
    if(Object.keys(o.geometry.morphAttributes??{}).length) {
      proxy.morphTargetInfluences=o.morphTargetInfluences;
      proxy.morphTargetDictionary=o.morphTargetDictionary;
      if(o.isInstancedMesh) proxy.morphTexture=o.morphTexture;
    }
    proxy.name='hd2d.water';
    proxy.layers.mask=o.layers.mask;
    proxy.userData.noPick=true;proxy.raycast=()=>{};
    proxy.matrixAutoUpdate=false;
    proxy.userData.hd2dOwned=true;
    proxy.frustumCulled=o.frustumCulled;
    o.userData.hd2dProxy=proxy;
    proxies.push({source:o,proxy,box,visible:o.visible});
    layer.add(proxy);
    o.visible=false;
  });
  return {
    count:proxies.length,
    sync() {
      for(const {source,proxy,visible} of proxies) {
        source.updateWorldMatrix(true,false);
        proxy.matrix.copy(source.matrixWorld);proxy.matrixWorld.copy(source.matrixWorld);
        let v=source.parent,shown=visible;
        while(v) {if(!v.visible && v.parent) {shown=false;break;} v=v.parent;}
        proxy.visible=shown;
      }
    },
    dispose() {
      for(const {source,proxy,visible} of proxies) {
        proxy.removeFromParent();
        // 释放代理自己的 WebGL 绑定。实例矩阵、颜色和变形纹理由源批次持有，
        // 不能调用会连带 dispose 这些对象的 InstancedMesh.dispose()。
        T.Object3D.prototype.dispose.call(proxy);
        proxy.material.dispose();
        delete source.userData.hd2dProxy;
        source.visible=visible;
      }
      proxies.length=0;
    }
  };
}
