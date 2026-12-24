import * as T from '../three.module.js';

// 体积光柱、高度雾（3.6 节）与材质着色器补丁的串接工具。

/**
 * 串接 onBeforeCompile。不同模块（E2 的表面注入、剖切让视、雾）可以各自挂补丁，互不覆盖。
 * 同一 key 重复挂载时只更新参数，不重复注入。
 */
export function chainCompile(material,key,patch) {
  // Material.clone 通过 JSON 拷贝 userData，Map 和函数都会丢失。
  if(!(material.userData.hd2dPatches instanceof Map)) {
    material.userData.hd2dPatches=new Map();
    delete material.userData.hd2dBase;
  }
  const patches=material.userData.hd2dPatches;
  if(!material.userData.hd2dBase) {
    const base=material.onBeforeCompile;
    const baseKey=material.customProgramCacheKey;
    material.userData.hd2dBase={base,baseKey};
    material.onBeforeCompile=function(shader,renderer) {
      if(base && base!==T.Material.prototype.onBeforeCompile) base.call(this,shader,renderer);
      for(const fn of patches.values()) fn(shader,renderer);
    };
    material.customProgramCacheKey=function() {
      const head=baseKey && baseKey!==T.Material.prototype.customProgramCacheKey?baseKey.call(this):'';
      return head+'|'+[...patches.keys()].join(',');
    };
  }
  const fresh=!patches.has(key);
  patches.set(key,patch);
  if(fresh) material.needsUpdate=true;
  return material;
}

const shaftVertex=/* glsl */`
  varying float vAxial;
  varying vec3 vViewPos;
  varying vec3 vViewNormal;
  varying vec3 vAxis;
  varying vec3 vWorld;
  void main() {
    vAxial=0.5-position.y;
    vec4 world=modelMatrix*vec4(position,1.0);
    vWorld=world.xyz;
    vec4 view=viewMatrix*world;
    vViewPos=view.xyz;
    vViewNormal=normalize(normalMatrix*normal);
    vAxis=normalize(modelViewMatrix[1].xyz);
    gl_Position=projectionMatrix*view;
  }
`;
const shaftFragment=/* glsl */`
  uniform sampler2D tLinear;
  uniform vec2 resolution;
  uniform vec3 color;
  uniform float intensity,time;
  varying float vAxial;
  varying vec3 vViewPos;
  varying vec3 vViewNormal;
  varying vec3 vAxis;
  varying vec3 vWorld;
  float vnoise(vec3 p) {
    vec3 i=floor(p),f=fract(p);
    f=f*f*(3.0-2.0*f);
    float n=dot(i,vec3(1.0,57.0,113.0));
    vec4 a=fract(sin(vec4(n,n+1.0,n+57.0,n+58.0))*43758.5453);
    vec4 b=fract(sin(vec4(n+113.0,n+114.0,n+170.0,n+171.0))*43758.5453);
    vec4 m=mix(a,b,f.z);
    vec2 k=mix(m.xy,m.zw,f.y);
    return mix(k.x,k.y,f.x);
  }
  void main() {
    float facing=abs(dot(normalize(vViewNormal),normalize(-vViewPos)));
    // 边缘按 facing^2.8 柔化，两头平滑消隐：光束像空气中的丁达尔散射，不是实心光锥。
    float profile=pow(facing,2.8);
    float ends=smoothstep(0.0,0.22,vAxial)*(1.0-smoothstep(0.42,1.0,vAxial));
    vec3 p=vWorld*1.7+vec3(0.0,-time*0.03*1.7,time*0.011);
    float n=0.55+0.45*vnoise(p)*vnoise(p*2.3+7.1);
    float scene=texture2D(tLinear,gl_FragCoord.xy/resolution).r;
    float soft=clamp((scene+vViewPos.z)/1.2,0.0,1.0);
    // 贴着视线方向的光柱容易成为一整面亮板，正对镜头时淡出。
    float grazing=smoothstep(.04,.34,1.-abs(dot(normalize(vViewPos),vAxis)));
    gl_FragColor=vec4(color*min(intensity,.12)*profile*ends*n*soft*grazing,1.0);
  }
`;

/**
 * 截锥体光柱，加法混合，不写深度。
 * @param {{from:T.Vector3|number[],to:T.Vector3|number[],radiusTop?:number,radiusBottom?:number,color?:number|string,intensity?:number}} spec
 * @param {{tLinear:{value:T.Texture},resolution:{value:T.Vector2},time:{value:number}}} shared 管线公共 uniform
 */
export function shaftMesh(spec,shared) {
  const from=new T.Vector3().fromArray(spec.from.toArray?spec.from.toArray():spec.from);
  const to=new T.Vector3().fromArray(spec.to.toArray?spec.to.toArray():spec.to);
  const length=Math.max(.01,from.distanceTo(to));
  const geometry=new T.CylinderGeometry(spec.radiusTop??.35,spec.radiusBottom??1.4,1,20,1,true);
  const material=new T.ShaderMaterial({
    vertexShader:shaftVertex,fragmentShader:shaftFragment,
    uniforms:{tLinear:shared.tLinear,resolution:shared.resolution,time:shared.time,
      color:{value:new T.Color(spec.color??0xdfe8ff)},intensity:{value:spec.intensity??.14}},
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.FrontSide,toneMapped:false
  });
  const mesh=new T.Mesh(geometry,material);
  mesh.name='hd2d.shaft';
  mesh.scale.y=length;
  mesh.position.copy(from).add(to).multiplyScalar(.5);
  mesh.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),from.clone().sub(to).normalize());
  mesh.userData.hd2dOwned=true;
  mesh.frustumCulled=true;
  return mesh;
}

// 只积分起雾面以后的射线。穿过水岸基准面时，低于基准的部分保持常密度。
const opticalDepth=/* glsl */`
  float hdDensity(float a,float b,float falloff) {
    float lo=min(a,b),hi=max(a,b);
    if(hi<=0.) return 1.;
    float floorHeight=max(0.,lo);
    float span=hi-floorHeight;
    float d=max(0.,falloff)*span;
    float above=exp(-falloff*floorHeight)*(d<.001?1.-.5*d:(1.-exp(-d))/d);
    return lo>=0.?above:(hi*above-lo)/(hi-lo);
  }
`;

/** 后期高度雾：由线性视深重建世界坐标，沿视线对指数高度密度积分。 */
export const fogFragment=/* glsl */`
  ${opticalDepth}
  uniform sampler2D tLinear;
  uniform vec2 tanHalf;
  uniform mat4 camWorld;
  uniform vec3 camPos,fogColor,sunDir,sunColor,skyColor;
  uniform float density,falloff,baseY,inscatter,start,far,nightField;
  varying vec2 vUv;
  void main() {
    float z=texture2D(tLinear,vUv).r;
    if(z>=far*0.98) discard;
    vec3 world=(camWorld*vec4((vUv*2.0-1.0)*tanHalf*z,-z,1.0)).xyz;
    vec3 ray=world-camPos;
    float dist=length(ray);
    if(dist<=start) discard;
    float travel=dist-start;
    float h0=mix(camPos.y,world.y,start/max(dist,1e-3))-baseY;
    float avg=hdDensity(h0,world.y-baseY,falloff);
    // 近岸留出阶唇与倒影，远坡向天顶色收暗，高处仍能隐约看到背坡剪影。
    float farSlope=nightField*smoothstep(4.,46.,travel);
    float depth=density*travel*mix(avg,1.,.32*farSlope);
    float amount=1.-exp(-depth*mix(.55,1.,smoothstep(0.,12.,travel)));
    float sc=pow(max(0.0,dot(ray/max(dist,1e-3),sunDir)),8.0)*inscatter;
    vec3 air=mix(fogColor,min(fogColor,skyColor),.62*farSlope);
    vec3 scatter=mix(sunColor*sc,min(sunColor*sc,air*.12),nightField);
    gl_FragColor=vec4(air+scatter,min(amount,.85-.1*nightField));
  }
`;

/**
 * 给前向透明材质单独挂高度雾（后期雾只覆盖写深度的表面）。参数取自 Look.fog。
 * @param {T.Material} material
 */
export function heightFog(material,look) {
  const fog=look?.fog??{};
  const uniforms={hdFogColor:{value:new T.Color().setRGB(...(fog.color??[.1,.12,.18]),T.SRGBColorSpace)},
    hdFog:{value:new T.Vector4(fog.density??.022,fog.falloff??.3,fog.baseY??0,fog.start??0)}};
  material.userData.hd2dFog=uniforms;
  return chainCompile(material,'hd2d-fog',shader=>{
    Object.assign(shader.uniforms,uniforms);
    // 只有 varying 的声明与赋值按需注入；雾 uniform 与 fog_fragment 替换总是执行，避免其他补丁已声明同名 varying 时整段雾被跳过。
    if(!shader.vertexShader.includes('hdFogWorld')) {
      shader.vertexShader='varying vec3 hdFogWorld;\n'+shader.vertexShader.replace('#include <project_vertex>',
        '#include <project_vertex>\n  hdFogWorld=(modelMatrix*vec4(transformed,1.0)).xyz;');
    }
    if(!shader.fragmentShader.includes('varying vec3 hdFogWorld')) shader.fragmentShader='varying vec3 hdFogWorld;\n'+shader.fragmentShader;
    if(!shader.fragmentShader.includes('uniform vec4 hdFog;')) shader.fragmentShader='uniform vec3 hdFogColor;\nuniform vec4 hdFog;\n'+shader.fragmentShader;
    shader.fragmentShader=opticalDepth+shader.fragmentShader;
    shader.fragmentShader=shader.fragmentShader.replace('#include <fog_fragment>',`
        {
          vec3 ray=hdFogWorld-cameraPosition;
          float distanceToEye=length(ray);
          float dist=max(0.,distanceToEye-hdFog.w);
          float h0=mix(cameraPosition.y,hdFogWorld.y,min(1.,hdFog.w/max(distanceToEye,1e-3)))-hdFog.z;
          float avg=hdDensity(h0,hdFogWorld.y-hdFog.z,hdFog.y);
          float depth=hdFog.x*dist*avg*mix(.55,1.,smoothstep(0.,12.,dist));
          gl_FragColor.rgb=mix(gl_FragColor.rgb,hdFogColor,min(.85,1.-exp(-depth)));
        }
      `);
  });
}
