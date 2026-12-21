import * as T from '../../three.module.js';
import {passMaterial,target} from './quad.js';

// 移轴 + 深度景深。CoC 以全分辨率像素计（已按 h/1080 缩放），负值为近景。
// 近景先做 3×3 最大值膨胀，让前景屋檐、栏杆、灌木的虚边盖过背后的清晰物体。
const cocGLSL=/* glsl */`
  uniform sampler2D tLinear;
  uniform float focus,focusHalf,nearRamp,farRamp,nearCoC,farCoC,tilt,heroY;
  uniform vec4 sharp[8];
  float shielded(vec2 uv) {
    float s=0.0;
    for(int i=0;i<8;i++) {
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
    if(dz< -focusHalf) return -nearCoC*smoothstep(0.0,1.0,(-dz-focusHalf)/nearRamp)*keep;
    float far=farCoC*clamp((dz-focusHalf)/farRamp,0.0,1.0);
    float band=smoothstep(0.22,0.48,abs(uv.y-heroY));
    far=max(far,band*tilt*farCoC);
    return far*keep;
  }
`;

const prepare=/* glsl */`
  uniform sampler2D tColor;
  ${cocGLSL}
  varying vec2 vUv;
  void main() { gl_FragColor=vec4(texture2D(tColor,vUv).rgb,cocAt(vUv)); }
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
      float w=c.a<0.0?1.0:smoothstep(f*r-1.0,f*r+0.5,reach);
      sum+=s.rgb*w;weight+=w;
    }
    gl_FragColor=vec4(sum/weight,abs(c.a));
  }
`;

const combine=/* glsl */`
  uniform sampler2D tColor,tBlur,tNear;
  varying vec2 vUv;
  void main() {
    vec3 sharpColor=texture2D(tColor,vUv).rgb;
    vec4 blur=texture2D(tBlur,vUv);
    // 远景弥散圈直接取虚化层 alpha（准备通道已算好的 |CoC|），不再逐像素重算 cocAt；近景取膨胀后的值。
    float near=-min(texture2D(tNear,vUv).a,0.0);
    float coc=max(blur.a,near);
    gl_FragColor=vec4(mix(sharpColor,blur.rgb,smoothstep(0.6,2.2,coc)),1.0);
  }
`;

export function createDOF(quality) {
  const shared={tLinear:{value:null},focus:{value:30},focusHalf:{value:4},nearRamp:{value:3.5},farRamp:{value:12},
    nearCoC:{value:10},farCoC:{value:6},tilt:{value:.6},heroY:{value:.45},
    sharp:{value:Array.from({length:8},()=>new T.Vector4())}};
  const a=passMaterial(prepare,{...shared,tColor:{value:null}});
  const b=passMaterial(dilate,{tCoc:{value:null},texel:{value:new T.Vector2()}});
  const c=passMaterial(bokeh,{tCoc:{value:null},texel:{value:new T.Vector2()}},{defines:{TAPS:quality==='compact'?9:16}});
  const d=passMaterial(combine,{tColor:{value:null},tBlur:{value:null},tNear:{value:null}});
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
    render(renderer,quad,{color,linear,focus,heroY,settings,scale,sharp=[],output,wide=false}) {
      const s=settings??{};
      // 俯瞰沙盘整图都是信息，虚化只留常规的 28%，中心之外不再糊成一片。
      const soft=wide?.28:1;
      shared.tLinear.value=linear;
      shared.focus.value=focus;shared.heroY.value=heroY;
      shared.focusHalf.value=s.focusHalf??4;shared.nearRamp.value=s.nearRamp??3.5;shared.farRamp.value=s.farRamp??12;
      shared.nearCoC.value=(s.nearCoC??10)*scale*soft;shared.farCoC.value=(s.farCoC??6)*scale*soft;
      shared.tilt.value=(quality==='compact'?0:s.tilt??.6)*soft;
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
