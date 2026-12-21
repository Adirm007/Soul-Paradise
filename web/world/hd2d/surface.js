import * as T from '../three.module.js';

// 所有编译变体共用这两个 uniform，天气变化不触发重新编译。
const wetness={value:0},snowCover={value:0};
export function setSurfaceWeather(look={}) {
  const kind=typeof look==='string'?look:look.kind;
  const wet=look.wetness??({rain:.85,storm:.85,fog:.35,mist:.35,snow:.2})[kind]??0;
  const inside=look.indoor||look.room;
  const snow=kind==='snow'||look.particles?.includes('snow');
  wetness.value=inside?0:T.MathUtils.clamp(wet,0,1);
  snowCover.value=inside?0:T.MathUtils.clamp(look.snowCover??(snow?.85:0),0,1);
}

const coordinates=/* glsl */`
varying vec3 hdWorld;
varying vec2 hdHeight;
`;
const vertex=/* glsl */`
  mat4 hdWorldMatrix=modelMatrix;
  #ifdef USE_INSTANCING
    hdWorldMatrix*=instanceMatrix;
  #endif
  hdWorld=(hdWorldMatrix*vec4(transformed,1.)).xyz;
  #ifdef HD_BANDS
    // 合批前每面墙自己的地坪和檐口，随父物件一起平移、缩放。
    vec2 hdEnds=hdWorldMatrix[3].yy+hdWorldMatrix[1].yy*hdBands;
  #else
    vec2 hdEnds=hdWorldMatrix[3].yy+vec2(-.5,.5)*abs(hdWorldMatrix[1].y);
  #endif
  hdHeight=vec2(hdWorld.y-hdEnds.x,hdEnds.y-hdWorld.y);
`;

const helpers=/* glsl */`
uniform sampler2D hdMacro, hdGrime, hdPuddle, hdSnow;
uniform vec3 hdBase, hdTint;
uniform bool hdStone;
uniform float wetness, snowCover, hdTile, hdPorosity, hdDye, hdMixLimit;
uniform vec4 hdShared;
vec2 hdX,hdY,hdZ,hdUV;
vec3 hdWeights;
const mat2 hdTurn=mat2(.79863551,.60181502,-.60181502,.79863551);
vec4 hdRead(sampler2D tex, mat2 turn) {
  #ifdef HD_GLB
    return texture2D(tex,turn*hdUV);
  #else
    // 轴对齐硬面只采样一次。斜边在相邻投影之间用 0.2 宽的过渡带。
    vec4 c=vec4(0.);
    if(hdWeights.x>0.) c+=hdWeights.x*texture2D(tex,turn*hdX);
    if(hdWeights.y>0.) c+=hdWeights.y*texture2D(tex,turn*hdY);
    if(hdWeights.z>0.) c+=hdWeights.z*texture2D(tex,turn*hdZ);
    return c;
  #endif
}
vec3 hdHue(vec3 c,float angle) {
  const vec3 axis=vec3(.57735027);
  return c*cos(angle)+cross(axis,c)*sin(angle)+axis*dot(axis,c)*(1.-cos(angle));
}
`;
const paint=/* glsl */`
  vec3 hdN=normalize(vNormal*mat3(viewMatrix));
  vec3 hdA=abs(hdN);
  #ifdef HD_GLB
    hdUV=vMapUv;
  #else
    vec3 p=hdWorld/hdTile;
    float hdDominant=max(max(hdA.x,hdA.y),hdA.z);
    hdWeights=smoothstep(vec3(hdDominant-.2),vec3(hdDominant),hdA);
    hdWeights/=dot(hdWeights,vec3(1.));
    hdX=vec2(-sign(hdN.x)*p.z,-p.y);
    hdY=vec2(p.x,sign(hdN.y)*p.z);
    hdZ=vec2(sign(hdN.z)*p.x,-p.y);
    hdUV=hdA.y==hdDominant?hdY:(hdA.z==hdDominant?hdZ:hdX);
    #ifdef HD_ROOF
      if(hdA.y>.1 && length(hdN.xz)>.01) {
        vec3 ridge=normalize(cross(vec3(0.,1.,0.),hdN));
        hdUV=vec2(dot(ridge,p),dot(cross(ridge,hdN),p));
        hdX=hdY=hdZ=hdUV;
        hdWeights=vec3(0.,1.,0.);
      }
    #endif
  #endif
  float hdM=mix(.5,texture2D(hdMacro,hdWorld.xz/37.).r,hdShared.x);
  float hdNoise=2.*hdM-1.;
  float hdMix=hdMixLimit*smoothstep(.18,.88,hdM);
  vec4 hdTex=hdRead(map,mat2(1.));
  // 只混合颜色细节，镂空叶片和玻璃始终沿主 UV 读 alpha。
  if(hdMixLimit>0.) hdTex.rgb=mix(hdTex.rgb,hdRead(map,hdTurn*1.37).rgb,hdMix);
  vec3 hdDyeColor=hdTint;
  float hdStrength=hdDye;
  float hdBakedAO=1.;
  #if defined(USE_COLOR) || defined(USE_COLOR_ALPHA)
    #ifdef HD_GLB
      hdBakedAO=vColor.r;
      hdStrength*=vColor.a;
    #else
      hdDyeColor=vColor.rgb;
    #endif
  #endif
  // 旧件未指定染色时以纯白作哨兵，不应除以深色底色。
  if(all(greaterThanEqual(hdDyeColor,vec3(.99999)))) hdStrength=0.;
  hdTex.rgb=mix(hdTex.rgb,hdTex.rgb*hdDyeColor/max(hdBase,vec3(.001)),hdStrength);
  hdTex.rgb=max(vec3(0.),hdHue(hdTex.rgb,.05235988*hdNoise))*(1.+.12*hdNoise);
  float hdWall=(1.-smoothstep(.25,.75,hdA.y))*smoothstep(.65,1.55,hdHeight.x+hdHeight.y);
  float hdFoot=1.-smoothstep(0.,.6,hdHeight.x);
  float hdEave=1.-smoothstep(0.,.4,hdHeight.y);
  float hdWallAO=1.-.38*hdWall*max(hdFoot,hdEave);
  float hdDirt=texture2D(hdGrime,vec2(hdWorld.x+hdWorld.z,hdWorld.y)/6.).r;
  hdTex.rgb=mix(hdTex.rgb,vec3(.04231,.02843,.02122),
    .35*hdShared.y*hdDirt*hdWall*max(1.-smoothstep(0.,.9,hdHeight.x),hdEave));
  float hdUp=smoothstep(.85,.96,hdN.y);
  float hdWater=hdShared.z*hdUp*step(.001,wetness)*
    step(1.-wetness*.45,texture2D(hdPuddle,hdWorld.xz/11.).r);
  float hdFrost=hdShared.w*smoothstep(.35,.93,hdN.y)*smoothstep(0.,1.,snowCover+(hdM-.5)*.8)*step(.001,snowCover);
  hdWater*=1.-hdFrost;
  hdTex.rgb*=(1.-.35*wetness*hdPorosity)*(1.-.45*hdWater);
  hdTex.rgb=mix(hdTex.rgb,texture2D(hdSnow,hdWorld.xz/4.).rgb,hdFrost);
  diffuseColor*=hdTex;
  vec3 hdORM=hdRead(aoMap,mat2(1.)).rgb;
  float hdOcclusion=mix(1.,hdORM.r,aoMapIntensity)*hdBakedAO*hdWallAO;
`;

// r187 的物理光照计算有 0.045 的粗糙度下限，平静水洼在该步骤后再设镜面值。
export function applySurface(material,{kind,baseColor,tint=0xffffff,glb=false,bands=false,
  tileMeters=4,porosity=.5,dyeStrength=.6,macro:limit=.35},shared) {
  const {macro,grime,puddle,snow}=shared;
  // 石面保持像素色块，只插值放大后的法线，避免相邻纹素的反光方向跳变。
  const stone=['wetCobble','cobble','stone','weatheredStone','basalt','granite','sandstone','brick','mortar'].includes(kind);
  if(stone && material.normalMap) material.normalMap.magFilter=T.LinearFilter;
  // 和标准贴图槽一样显式登记，跨区时资源核对能追踪到仅被 uniform 持有的积雪贴图。
  Object.assign(material,{hdMacro:macro,hdGrime:grime,hdPuddle:puddle,hdSnow:snow});
  const uniforms={wetness,snowCover,hdMacro:{value:macro},hdGrime:{value:grime},hdPuddle:{value:puddle},
    hdSnow:{value:snow},hdBase:{value:new T.Color(baseColor)},hdTint:{value:new T.Color(tint)},
    hdTile:{value:tileMeters},hdPorosity:{value:porosity},hdDye:{value:dyeStrength},hdStone:{value:stone},
    hdMixLimit:{value:T.MathUtils.clamp(limit,0,.35)},
    hdShared:{value:new T.Vector4(...[macro,grime,puddle,snow].map(t=>Number(!!t)))}};
  if(glb) material.defines.HD_GLB=1;
  if(bands) material.defines.HD_BANDS=1;
  if(!glb && ['tile','slate','snowRoof','thatch'].includes(kind)) material.defines.HD_ROOF=1;
  material.userData.hd2d=true;
  material.customProgramCacheKey=()=>'hd2d-surface-2';
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,uniforms);
    shader.vertexShader=coordinates+'\n#ifdef HD_BANDS\nattribute vec2 hdBands;\n#endif\n'+
      shader.vertexShader.replace('#include <worldpos_vertex>','#include <worldpos_vertex>\n'+vertex);
    shader.fragmentShader=coordinates+helpers+shader.fragmentShader
      .replace('#include <map_fragment>',paint)
      .replace('#include <color_fragment>','')
      .replace('#include <roughnessmap_fragment>',`
        float roughnessFactor=mix(roughness*hdORM.g,.08,wetness*(1.-hdPorosity*.5));
        roughnessFactor=mix(roughnessFactor,.88,hdFrost);`)
      .replace('#include <metalnessmap_fragment>','float metalnessFactor=metalness*hdORM.b*(1.-hdFrost);')
      .replace('#include <normal_fragment_begin>',T.ShaderChunk.normal_fragment_begin.replace('vNormalMapUv','hdUV'))
      .replace('#include <normal_fragment_maps>',`
        vec3 hdDetail=hdRead(normalMap,mat2(1.)).xyz*2.-1.;
        hdDetail.xy*=normalScale*(1.-hdWater)*(1.-.65*hdFrost);
        if(hdStone) {
          // 细石缝的法线在一个屏幕像素内急变时展开高光。水洼在物理光照段独立处理。
          vec2 hdSlope=fwidth(hdDetail.xy);
          roughnessFactor=max(roughnessFactor,.26+min(.22,.22*(hdSlope.x+hdSlope.y)));
        }
        normal=normalize(tbn*hdDetail);`)
      .replace('#include <emissivemap_fragment>',`
        #ifdef USE_EMISSIVEMAP
          totalEmissiveRadiance*=hdRead(emissiveMap,mat2(1.)).rgb;
        #endif`)
      .replace('#include <lights_physical_fragment>',
        '#include <lights_physical_fragment>\nmaterial.roughness=mix(material.roughness,.03,hdWater);')
      .replace('#include <aomap_fragment>',`
        reflectedLight.indirectDiffuse*=hdOcclusion;
        reflectedLight.indirectSpecular*=hdOcclusion;`);
  };
  return material;
}
