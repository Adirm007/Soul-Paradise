import * as T from '../../three.module.js';
import {passMaterial,commonGLSL} from './quad.js';

// 曝光 → ACES Filmic（与 three 的 ACESFilmicToneMapping 同式）→ 对比 → 饱和 → 分离色调 → 暗角 → 颗粒 → sRGB。
// tone mapping 只在这里做一次，renderer.toneMapping 保持 NoToneMapping。
const fragment=/* glsl */`
  ${commonGLSL}
  uniform sampler2D tColor,tBloom;
  uniform float exposure,bloomIntensity,bloomMix,contrast,saturation,balance,vignette,vignetteRadius,vignetteSoft,grain,time,aspect;
  uniform vec3 bloomTint,shadowTint,highlightTint;
  varying vec2 vUv;
  vec3 RRTAndODTFit(vec3 v) {
    vec3 a=v*(v+0.0245786)-0.000090537;
    vec3 b=v*(0.983729*v+0.4329510)+0.238081;
    return a/b;
  }
  vec3 acesFilmic(vec3 color) {
    const mat3 inputMat=mat3(vec3(0.59719,0.07600,0.02840),vec3(0.35458,0.90834,0.13383),vec3(0.04823,0.01566,0.83777));
    const mat3 outputMat=mat3(vec3(1.60475,-0.10208,-0.00327),vec3(-0.53108,1.10813,-0.07276),vec3(-0.07367,-0.00605,1.07602));
    color*=1.0/0.6;
    color=outputMat*RRTAndODTFit(inputMat*color);
    return clamp(color,0.0,1.0);
  }
  vec3 toSRGB(vec3 c) {
    return mix(c*12.92,pow(c,vec3(1.0/2.4))*1.055-0.055,step(0.0031308,c));
  }
  void main() {
    vec3 hdr=texture2D(tColor,vUv).rgb;
    vec3 glow=texture2D(tBloom,vUv).rgb*bloomTint*bloomIntensity;
    hdr=hdr+glow*(bloomMix/0.55);
    vec3 c=acesFilmic(hdr*exposure);
    c=0.18*pow(max(c,vec3(0.0))/0.18,vec3(contrast));
    float l=luma(c);
    c=max(mix(vec3(l),c,saturation),0.0);
    float shadowW=1.0-smoothstep(0.0,0.45+balance,l);
    float highW=smoothstep(0.35+balance,1.0,l);
    c*=mix(vec3(1.0),shadowTint,shadowW)*mix(vec3(1.0),highlightTint,highW);
    vec2 q=(vUv-0.5)*vec2(aspect,1.0);
    float d=length(q)/length(vec2(aspect,1.0)*0.5);
    c*=mix(1.0-vignette,1.0,1.0-smoothstep(vignetteRadius-vignetteSoft,vignetteRadius+vignetteSoft*0.25,d));
    c=clamp(c,0.0,1.0);
    c=toSRGB(c);
    float n=hash12(gl_FragCoord.xy+fract(time)*vec2(97.0,57.0))-0.5;
    c+=n*grain;
    // 量化前的 1/255 抖动，避免暗部夜色出现色带。
    c+=(hash12(gl_FragCoord.yx+3.7)-0.5)/255.0;
    gl_FragColor=vec4(c,1.0);
  }
`;

export function createGrade() {
  const uniforms={tColor:{value:null},tBloom:{value:null},exposure:{value:1},bloomIntensity:{value:.7},bloomMix:{value:.55},
    bloomTint:{value:new T.Color(1,.84,.62)},contrast:{value:1.08},saturation:{value:1.06},balance:{value:.1},
    shadowTint:{value:new T.Color(.88,.94,1.1)},highlightTint:{value:new T.Color(1.08,.99,.86)},
    vignette:{value:.32},vignetteRadius:{value:.78},vignetteSoft:{value:.45},grain:{value:.012},time:{value:0},aspect:{value:1}};
  const material=passMaterial(fragment,uniforms);
  return {
    uniforms,
    render(renderer,quad,{color,bloom,look,width,height,time}) {
      const g=look.grade,b=look.bloom;
      uniforms.tColor.value=color;uniforms.tBloom.value=bloom;
      uniforms.exposure.value=look.exposure;
      uniforms.bloomIntensity.value=b.intensity;uniforms.bloomMix.value=b.mix??.55;
      uniforms.bloomTint.value.setRGB(...b.tint);
      uniforms.contrast.value=g.contrast;uniforms.saturation.value=g.saturation;uniforms.balance.value=g.balance??.1;
      uniforms.shadowTint.value.setRGB(...g.shadows);uniforms.highlightTint.value.setRGB(...g.highlights);
      uniforms.vignette.value=g.vignette;uniforms.vignetteRadius.value=g.vignetteRadius??.78;uniforms.vignetteSoft.value=g.vignetteSoft??.45;
      uniforms.grain.value=g.grain??.012;uniforms.time.value=time;uniforms.aspect.value=width/Math.max(1,height);
      quad.render(renderer,material,null);
    },
    dispose() {material.dispose();}
  };
}
