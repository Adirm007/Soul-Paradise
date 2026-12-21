import * as T from '../../three.module.js';
import {passMaterial,target} from './quad.js';

// Dual-Kawase 辉光。从 1/2 分辨率开始逐级下采样，再逐级上采样叠回。
// 最低两级作为大范围雾晕，权重压到 0.35。
const prefilter=/* glsl */`
  uniform sampler2D tColor;
  uniform vec2 texel;
  uniform float threshold,knee;
  varying vec2 vUv;
  vec3 pick(vec2 uv) { return min(texture2D(tColor,uv).rgb,vec3(48.0)); }
  void main() {
    vec3 c=(pick(vUv+texel*vec2(-1,-1))+pick(vUv+texel*vec2(1,-1))+pick(vUv+texel*vec2(-1,1))+pick(vUv+texel*vec2(1,1)))*0.25;
    float br=max(c.r,max(c.g,c.b));
    float soft=clamp(br-threshold+knee,0.0,2.0*knee);
    soft=soft*soft/(4.0*knee+1e-4);
    float k=max(soft,br-threshold)/max(br,1e-4);
    gl_FragColor=vec4(c*k,1.0);
  }
`;
const down=/* glsl */`
  uniform sampler2D tColor;
  uniform vec2 texel;
  varying vec2 vUv;
  void main() {
    vec3 c=texture2D(tColor,vUv).rgb*4.0;
    c+=texture2D(tColor,vUv+texel*vec2(-1,-1)).rgb;
    c+=texture2D(tColor,vUv+texel*vec2(1,-1)).rgb;
    c+=texture2D(tColor,vUv+texel*vec2(-1,1)).rgb;
    c+=texture2D(tColor,vUv+texel*vec2(1,1)).rgb;
    gl_FragColor=vec4(c*0.125,1.0);
  }
`;
const up=/* glsl */`
  uniform sampler2D tLow,tHigh;
  uniform vec2 texel;
  uniform float weight;
  varying vec2 vUv;
  void main() {
    vec3 c=vec3(0.0);
    c+=texture2D(tLow,vUv+texel*vec2(-2,0)).rgb;
    c+=texture2D(tLow,vUv+texel*vec2(2,0)).rgb;
    c+=texture2D(tLow,vUv+texel*vec2(0,-2)).rgb;
    c+=texture2D(tLow,vUv+texel*vec2(0,2)).rgb;
    c+=texture2D(tLow,vUv+texel*vec2(-1,-1)).rgb*2.0;
    c+=texture2D(tLow,vUv+texel*vec2(1,-1)).rgb*2.0;
    c+=texture2D(tLow,vUv+texel*vec2(-1,1)).rgb*2.0;
    c+=texture2D(tLow,vUv+texel*vec2(1,1)).rgb*2.0;
    gl_FragColor=vec4((c/12.0+texture2D(tHigh,vUv).rgb*weight)/(1.0+weight),1.0);
  }
`;

export function createBloom(quality) {
  const levels=quality==='high'?6:quality==='mid'?5:4;
  const pre=passMaterial(prefilter,{tColor:{value:null},texel:{value:new T.Vector2()},threshold:{value:1},knee:{value:.6}});
  const dn=passMaterial(down,{tColor:{value:null},texel:{value:new T.Vector2()}});
  const upm=passMaterial(up,{tLow:{value:null},tHigh:{value:null},texel:{value:new T.Vector2()},weight:{value:1}});
  let downs=[],ups=[];
  function free() {for(const rt of [...downs,...ups]) rt.dispose();downs=[];ups=[];}
  return {
    levels,
    setSize(w,h) {
      free();
      let bw=w,bh=h;
      for(let i=0;i<levels;i++) {
        bw=Math.max(1,bw>>1);bh=Math.max(1,bh>>1);
        downs.push(target(bw,bh,{name:'hd2d.bloom'+i}));
        if(i<levels-1) ups.push(target(bw,bh,{name:'hd2d.bloomUp'+i}));
      }
    },
    render(renderer,quad,{color,width,height,settings}) {
      pre.uniforms.tColor.value=color;
      pre.uniforms.texel.value.set(.5/width,.5/height);
      pre.uniforms.threshold.value=settings?.threshold??1;
      pre.uniforms.knee.value=settings?.knee??.6;
      quad.render(renderer,pre,downs[0]);
      for(let i=1;i<levels;i++) {
        dn.uniforms.tColor.value=downs[i-1].texture;
        dn.uniforms.texel.value.set(.5/downs[i-1].width,.5/downs[i-1].height);
        quad.render(renderer,dn,downs[i]);
      }
      let low=downs[levels-1];
      for(let i=levels-2;i>=0;i--) {
        upm.uniforms.tLow.value=low.texture;
        upm.uniforms.tHigh.value=downs[i].texture;
        upm.uniforms.texel.value.set(.5/low.width,.5/low.height);
        // 最低两级（最大的晕）权重 0.35，其余等权。
        upm.uniforms.weight.value=i>=levels-2?(settings?.haze??.35):1;
        quad.render(renderer,upm,ups[i]);
        low=ups[i];
      }
      return low.texture;
    },
    dispose() {free();pre.dispose();dn.dispose();upm.dispose();}
  };
}
