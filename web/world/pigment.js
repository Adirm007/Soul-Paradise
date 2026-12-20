import * as T from './three.module.js';

// 街道、内景、山壁和器物共用的绘制通道。成百种原料只换图和数值。
// 保留工厂顶点色、图集矩形、金属/粗糙度与法线浮雕，阴影仍取实际的世界光栅。
// 特种水面、陌生的工厂着色器以及透射材质留在原通道。
const vertex=/* glsl */`
  #include <common>
  #include <batching_pars_vertex>
  #include <shadowmap_pars_vertex>
  #include <fog_pars_vertex>
  uniform vec4 spSource;
  uniform mat3 spUv,spReliefUv;
  varying vec3 spNormal,vViewPosition;
  varying vec2 vMapUv,vBumpMapUv;
  varying vec4 spDye;
  varying vec2 spRaw;
  void main(){
    #include <batching_vertex>
    vec3 objectNormal=normal;
    #include <defaultnormal_vertex>
    spNormal=normalize(transformedNormal);
    spDye=vec4(1.0);
    if(spSource.x>0.5) {
      #ifdef USE_COLOR_ALPHA
        spDye=color;
      #else
        spDye.rgb=color.rgb;
      #endif
    }
    #ifdef USE_INSTANCING_COLOR
      spDye.rgb*=instanceColor;
    #endif
    #ifdef USE_BATCHING_COLOR
      spDye*=getBatchingColor(getIndirectIndex(gl_DrawID));
    #endif
    vMapUv=(spUv*vec3(uv,1.0)).xy;
    vBumpMapUv=(spReliefUv*vec3(uv,1.0)).xy;
    if(spSource.y>0.5) {
      mat4 basis=modelMatrix;
      #ifdef USE_INSTANCING
        basis=basis*instanceMatrix;
      #endif
      vec3 extent=vec3(length(basis[0].xyz),length(basis[1].xyz),length(basis[2].xyz));
      vec2 face=abs(normal.x)>.5?extent.zy:(abs(normal.y)>.5?extent.xz:extent.xy);
      vec2 grain=(uv-.5)*face*.63;
      if(spSource.y>1.5 && face.y>face.x) grain=grain.yx;
      vMapUv=grain+vec2(.5)+fract(extent.xy*vec2(2.7,1.9)+extent.z*.73);
      vBumpMapUv=vMapUv;
    }
    vec3 transformed=position;
    spRaw=uv;
    // SP_POSITION
    vec4 worldPosition=vec4(spWorld,1.0);
    vViewPosition=-mvPosition.xyz;
    #include <shadowmap_vertex>
    #include <fog_vertex>
  }
`;

const fragment=/* glsl */`
  #include <common>
  #include <lights_pars_begin>
  #include <shadowmap_pars_fragment>
  #include <shadowmask_pars_fragment>
  #include <fog_pars_fragment>
  varying vec2 vMapUv,vBumpMapUv;
  varying vec3 spNormal,vViewPosition;
  varying vec4 spDye;
  uniform vec4 spSource,spAlbedo,spGloss,spMaps;
  uniform sampler2D spPigment,spRough,spMetal;
  uniform vec3 spEmber;
  uniform float spValley;
  uniform mat3 spRoughUv,spMetalUv;
  varying vec2 spRaw;
  #define USE_BUMPMAP
  #include <bumpmap_pars_fragment>
  void main(){
    spCut();
    vec4 diffuseColor=spDye*spAlbedo;
    if(spMaps.x>0.5) diffuseColor*=texture2D(spPigment,vMapUv);
    if(diffuseColor.a<spGloss.w) discard;
    float side=gl_FrontFacing?1.0:-1.0;
    vec3 normal=normalize(spNormal)*side;
    if(spSource.z>0.5) normal=normalize(cross(dFdx(vViewPosition),dFdy(vViewPosition)));
    if(spMaps.y>0.5) normal=perturbNormalArb(-vViewPosition,normal,dHdxy_fwd(),side);
    float roughnessFactor=spGloss.x;
    float metalnessFactor=spGloss.y;
    if(spMaps.z>0.5) roughnessFactor*=texture2D(spRough,(spRoughUv*vec3(spRaw,1.0)).xy).g;
    if(spMaps.w>0.5) metalnessFactor*=texture2D(spMetal,(spMetalUv*vec3(spRaw,1.0)).xy).b;
    // SP_WEATHER
    // 天光、斜阳和小面积镜面分开。石木以漫反射为主，亮边随法线、湿度和视角移动。
    vec3 eye=normalize(vViewPosition);
    vec3 soft=ambientLightColor;
    #if NUM_HEMI_LIGHTS > 0
      HemisphereLight hemi=hemisphereLights[0];
      float hemiWeight=clamp(dot(normal,hemi.direction)*.5+.5,0.,1.);
      soft+=mix(hemi.groundColor,hemi.skyColor,hemiWeight)*.40;
    #endif
    vec3 shade=soft+spHaze*.15;
    float NoV=clamp(dot(normal,eye),0.,1.);
    float reflection=pow(1.-NoV,4.);
    float rough=clamp(roughnessFactor,.11,1.);
    vec3 gleam=vec3(.045)*(1.-metalnessFactor)+diffuseColor.rgb*metalnessFactor;
    vec3 polish=gleam*(soft+spHaze)*(.19+.35*reflection)*spGloss.z*(1.-rough*.80);
    #if NUM_DIR_LIGHTS > 0
      DirectionalLight key=directionalLights[0];
      float facing=max(0.,dot(normal,key.direction));
      vec3 direct=key.color*getShadowMask();
      shade+=direct*(facing*.374);
      vec3 halfAngle=normalize(key.direction+eye);
      float spec=pow(max(0.,dot(normal,halfAngle)),2.+2./(rough*rough));
      polish+=direct*gleam*spec*facing*(.11+.36/(rough+.22));
    #endif
    vec3 outgoingLight=diffuseColor.rgb*shade*(1.-metalnessFactor*.53)+polish+spEmber;
    if(spSource.w>0.5) diffuseColor.a*=.32+1.87*(1.-NoV)*(1.-NoV);
    // SP_FINISH
    // 金属高光有压缩余量，石木的暗部保留冷色。避免在线性缓冲中先将亮窗截成纯白。
    vec3 lightExcess=max(outgoingLight-.68,0.0);
    outgoingLight=min(outgoingLight,vec3(.68))+lightExcess/(1.0+lightExcess*2.93);
    gl_FragColor=vec4(outgoingLight,diffuseColor.a);
    #include <colorspace_fragment>
    #ifdef USE_FOG
      if(spNature.w>0.5) {
        // 远坡后面是连续的群山轮廓。根脚先没入山岚，越过雾带的枝尖和屋脊仍有受光侧。
        // 保持预乘透明度，直出与景深缓冲用相同的消隐距离，不让坡底露在天幕上。
        float span=(vFogDepth-fogNear)/(fogFar-fogNear);
        float crest=smoothstep(-3.24,.68,spWorld.y);
        float haze=smoothstep(-.17,.82,span);
        float fall=smoothstep(.16+.23*crest,.81+.18*crest,span);
        vec3 distant=fogColor*(.28+.24*crest+.09*spUp);
        gl_FragColor.rgb=mix(gl_FragColor.rgb,distant,haze*.70);
        gl_FragColor*=1.0-fall;
      } else {
        #include <fog_fragment>
        if(spValley>0.5) {
          float fall=smoothstep(fogNear+2.9,fogFar,vFogDepth);
          gl_FragColor*=1.0-fall;
        }
      }
    #endif
  }
`;

const straight=new T.Matrix3();
function transform(map) {
  if(!map) return straight;
  if(map.matrixAutoUpdate) map.updateMatrix();
  return map.matrix;
}
const slot=value=>({value});
const basic=T.Material.prototype.onBeforeCompile;
export function paintSurfaces({windGLSL,projectGLSL,surfaceGLSL,lampGLSL,coatGLSL,finishGLSL,aperture}) {
  const vertexShader=windGLSL+vertex.replace('// SP_POSITION',projectGLSL);
  const fragmentShader='#define SP_PIGMENT\n'+surfaceGLSL+lampGLSL+aperture.screen+fragment
    .replace('// SP_WEATHER',coatGLSL).replace('// SP_FINISH',finishGLSL);
  const lights=T.UniformsUtils.clone({...T.UniformsLib.lights,...T.UniformsLib.fog});
  return (source,params,key)=>{
    if(source.isMeshPhysicalMaterial || source.normalMap || source.aoMap || source.alphaMap ||
       source.emissiveMap || source.lightMap || source.displacementMap || source.envMap) return;
    const timber=key==='grain-long-1',planar=key==='grain-planar-1',vessel=key==='B6633-thick-glass';
    if(source.onBeforeCompile!==basic && !timber && !planar && !vessel) return;
    const {color:c,map,bumpMap,roughnessMap,metalnessMap,opacity,alphaTest}=source;
    const common={...params,...aperture.uniforms,...lights,
      spAlbedo:slot(new T.Vector4(c.r,c.g,c.b,opacity)),
      spSource:slot(new T.Vector4(+source.vertexColors,timber?2:planar?1:0,+source.flatShading,+vessel)),
      spMaps:slot(new T.Vector4(+!!map,+!!bumpMap,+!!roughnessMap,+!!metalnessMap)),
      spGloss:slot(new T.Vector4(source.roughness,source.metalness,source.envMapIntensity,alphaTest)),
      spEmber:slot(source.emissive.clone().multiplyScalar(source.emissiveIntensity)),
      spValley:slot(+!!source.userData.valley),
      spPigment:slot(map),spUv:slot(transform(map)),bumpMap:slot(bumpMap),
      bumpScale:slot(source.bumpScale),spReliefUv:slot(transform(bumpMap)),
      spRough:slot(roughnessMap),spRoughUv:slot(transform(roughnessMap)),
      spMetal:slot(metalnessMap),spMetalUv:slot(transform(metalnessMap)),
    };
    // 复用底图和通道，不通过 clone 深复制整套角色、光场和贴图。
    function sectionMaterial(mode,spCount) {
      const m=new T.ShaderMaterial({name:source.name,lights:true,fog:true,vertexColors:true,
        vertexShader,fragmentShader,uniforms:{...common,spCount,spSection:slot(mode)}});
      for(const k of ['side','shadowSide','transparent','opacity','depthTest','depthWrite','depthFunc',
        'polygonOffset','polygonOffsetFactor','polygonOffsetUnits','blending','forceSinglePass','colorWrite',
        'premultipliedAlpha','visible','alphaToCoverage']) m[k]=source[k];
      // 投影程序仍按原料裁切枝叶和织物的透明区。
      if(alphaTest>0) {m.map=map;m.alphaTest=alphaTest;}
      m.userData=source.userData;
      m.sectionMaterial=sectionMaterial;
      return m;
    }
    return sectionMaterial(0,aperture.uniforms.spCount);
  };
}
