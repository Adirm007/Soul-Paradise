import * as T from '../../three.module.js';
import {passMaterial,target} from './quad.js';

// 移轴 + 深度景深。CoC 以全分辨率像素计（已按 h/1080 缩放），负值为近景。
// 近景先做 3×3 最大值膨胀，让前景屋檐、栏杆、灌木的虚边盖过背后的清晰物体。
const cocGLSL=/* glsl */`
  uniform sampler2D tLinear;
  uniform float focus,sharpNear,sharpFar,nearRamp,farRamp,nearCoC,farCoC,tilt,hasFrame;
  uniform sampler2D tFrame;
  uniform vec4 sharp[16];
  float shielded(vec2 uv) {
    float s=0.0;
    for(int i=0;i<16;i++) {
      if(sharp[i].z<=0.0) continue;
      vec2 d=(uv-sharp[i].xy)/sharp[i].zw;
      s=max(s,1.0-smoothstep(0.7,1.0,length(d)));
    }
    return s;
  }
  float cocAt(vec2 uv) {
    float z=texture2D(tLinear,uv).r;
    float dz=z-focus;
    float keep=1.0-shielded(uv);
    float near=nearCoC*clamp((-dz-sharpNear)/nearRamp,0.0,1.0);
    if(hasFrame>0.5 && texture2D(tFrame,uv).r>0.5)
      near=max(near,nearCoC*.65*smoothstep(0.,nearRamp,-dz));
    if(near>0.0) return -near*keep;
    float far=farCoC*clamp((dz-sharpFar)/farRamp,0.0,1.0);
    float band=max(smoothstep(0.82,1.0,uv.y),1.0-smoothstep(0.0,0.12,uv.y));
    return max(far,band*tilt*farCoC)*keep;
  }
`;

const prepare=/* glsl */`
  uniform sampler2D tColor;
  ${cocGLSL}
  varying vec2 vUv;
  void main() {
    // 弥散层单独压低极亮样本，清晰层与光晕仍使用原始灯色。
    vec3 c=texture2D(tColor,vUv).rgb;
    float peak=max(c.r,max(c.g,c.b));
    float excess=max(0.,peak-1.);
    c*=1.-(excess/max(peak,1e-5))*(excess/(1.4+excess));
    gl_FragColor=vec4(c,cocAt(vUv));
  }
`;

const dilate=/* glsl */`
  uniform sampler2D tCoc;
  uniform vec2 texel;
  varying vec2 vUv;
  void main() {
    vec4 c=texture2D(tCoc,vUv);
    float near=min(c.a,0.0);
    for(int x=-1;x<=1;x++) for(int y=-1;y<=1;y++) near=min(near,textureLod(tCoc,vUv+vec2(x,y)*texel,0.0).a);
    gl_FragColor=vec4(c.rgb,near<-0.5?min(near,c.a):c.a);
  }
`;

const bokeh=/* glsl */`
  uniform sampler2D tCoc;
  uniform vec2 texel;
  varying vec2 vUv;
  void main() {
    vec4 c=texture2D(tCoc,vUv);
    float r=abs(c.a)*0.5;
    if(r<0.5) { gl_FragColor=vec4(c.rgb,abs(c.a)); return; }
    vec3 sum=c.rgb;float weight=1.0;
    for(int k=0;k<TAPS;k++) {
      float f=sqrt((float(k)+0.5)/float(TAPS));
      float a=float(k)*2.39996323;
      vec2 o=vec2(cos(a),sin(a))*f*r;
      vec4 s=textureLod(tCoc,vUv+o*texel,0.0);
      float reach=abs(s.a)*0.5;
      // 远景只收能把自己扩散到这里的样本，避免清晰前景渗进背景虚化。
      float w=smoothstep(f*r-1.0,f*r+0.5,reach);
      // 近梁只扩散同侧的虚焦样本，不把梁后明亮的烛芯拉成斜带。
      if(c.a<0.) w*=1.-smoothstep(-.6,.4,s.a);
      sum+=s.rgb*w;weight+=w;
    }
    gl_FragColor=vec4(sum/weight,abs(c.a));
  }
`;

const combine=/* glsl */`
  ${cocGLSL}
  uniform sampler2D tColor,tBlur,tNear;
  varying vec2 vUv;
  void main() {
    vec3 sharpColor=texture2D(tColor,vUv).rgb;
    vec4 blur=texture2D(tBlur,vUv);
    // 远景弥散圈直接取虚化层 alpha（准备通道已算好的 |CoC|），不再逐像素重算 cocAt；近景取膨胀后的值。
    float near=-min(texture2D(tNear,vUv).a,0.0);
    float coc=max(blur.a,near)*(1.0-shielded(vUv));
    float peak=max(sharpColor.r,max(sharpColor.g,sharpColor.b));
    float detail=.3*smoothstep(.65,1.6,peak);
    gl_FragColor=vec4(mix(sharpColor,blur.rgb,smoothstep(.65,2.5,coc)*(1.-detail)),1.0);
  }
`;

export function createDOF(quality) {
  const shared={tLinear:{value:null},focus:{value:30},sharpNear:{value:1.5},sharpFar:{value:16},nearRamp:{value:3.5},farRamp:{value:12},
    nearCoC:{value:10},farCoC:{value:6},tilt:{value:.6},hasFrame:{value:0},tFrame:{value:null},
    sharp:{value:Array.from({length:16},()=>new T.Vector4())}};
  const a=passMaterial(prepare,{...shared,tColor:{value:null}});
  const b=passMaterial(dilate,{tCoc:{value:null},texel:{value:new T.Vector2()}});
  const c=passMaterial(bokeh,{tCoc:{value:null},texel:{value:new T.Vector2()}},{defines:{TAPS:quality==='compact'?9:16}});
  const d=passMaterial(combine,{...shared,tColor:{value:null},tBlur:{value:null},tNear:{value:null}});
  let half,dilated,blurred;
  return {
    uniforms:shared,
    setSize(w,h) {
      half?.dispose();dilated?.dispose();blurred?.dispose();
      const hw=Math.max(1,w>>1),hh=Math.max(1,h>>1);
      half=target(hw,hh,{name:'hd2d.coc'});dilated=target(hw,hh,{name:'hd2d.near'});blurred=target(hw,hh,{name:'hd2d.bokeh'});
      b.uniforms.texel.value.set(1/hw,1/hh);c.uniforms.texel.value.set(1/hw,1/hh);
    },
    // settings 为 Look.dof；scale=h/1080；sharp 为屏幕保护椭圆（uv 中心 + 半径）。
    render(renderer,quad,{color,linear,focus,frameMask,settings,scale,sharp=[],output}) {
      const s=settings;
      shared.tLinear.value=linear;
      shared.focus.value=focus;
      shared.tFrame.value=frameMask??linear;
      shared.hasFrame.value=frameMask?1:0;
      for(const key of ['sharpNear','sharpFar','nearRamp','farRamp']) shared[key].value=s[key];
      shared.nearCoC.value=s.nearCoC*scale;
      shared.farCoC.value=(quality==='compact'?Math.min(3,s.farCoC):s.farCoC)*scale;
      shared.tilt.value=quality==='compact'?0:s.tilt;
      shared.sharp.value.forEach((v,i)=>sharp[i]?v.copy(sharp[i]):v.set(0,0,0,0));
      a.uniforms.tColor.value=color;
      quad.render(renderer,a,half);
      b.uniforms.tCoc.value=half.texture;
      quad.render(renderer,b,dilated);
      c.uniforms.tCoc.value=dilated.texture;
      quad.render(renderer,c,blurred);
      Object.assign(d.uniforms.tColor,{value:color});
      d.uniforms.tBlur.value=blurred.texture;d.uniforms.tNear.value=dilated.texture;
      quad.render(renderer,d,output);
    },
    dispose() {half?.dispose();dilated?.dispose();blurred?.dispose();half=dilated=blurred=null;for(const m of [a,b,c,d]) m.dispose();}
  };
}
