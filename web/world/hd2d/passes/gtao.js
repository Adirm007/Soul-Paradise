import * as T from '../../three.module.js';
import {passMaterial,target,viewGLSL,commonGLSL} from './quad.js';

// 地面接触 AO（GTAO，按 XeGTAO 的切片积分写法）。半分辨率，法线由线性视深重建。
// 输出 R=最终乘子（已排除自发光像素），G=线性视深，供双边去噪保边。
// high 6 方向 × 3 步（36 次取样）、mid 4 × 3。方向与步长用交错梯度噪声逐像素旋转，
// 4×4 邻域内方向互补，再经一次横纵保边模糊（每遍 9 取样，跨 1.5 纹素）还原为连续接触影。
const aoFragment=/* glsl */`
  #define PI 3.14159265
  #define HALF_PI 1.5707963
  ${viewGLSL}
  ${commonGLSL}
  uniform sampler2D tColor;
  uniform vec2 fullTexel;
  uniform float radius,intensity,power,far;
  varying vec2 vUv;
  float fastAcos(float x) { return acos(clamp(x,-1.0,1.0)); }
  void main() {
    float z=viewDepth(vUv);
    if(z>=far*0.98) { gl_FragColor=vec4(1.0,z,0.0,1.0); return; }
    vec3 P=viewAt(vUv,z);
    vec3 pr=viewAt(vUv+vec2(fullTexel.x,0.0)),pl=viewAt(vUv-vec2(fullTexel.x,0.0));
    vec3 pu=viewAt(vUv+vec2(0.0,fullTexel.y)),pd=viewAt(vUv-vec2(0.0,fullTexel.y));
    vec3 dx=abs(pr.z-P.z)<abs(P.z-pl.z)?pr-P:P-pl;
    vec3 dy=abs(pu.z-P.z)<abs(P.z-pd.z)?pu-P:P-pd;
    vec3 N=normalize(cross(dx,dy));
    vec3 V=normalize(-P);
    if(dot(N,V)<0.0) N=-N;
    vec2 extent=radius/(z*2.0*tanHalf);
    // 很远的像素半径不足一个纹素，直接视为无遮蔽。
    if(extent.y<fullTexel.y*1.5) { gl_FragColor=vec4(1.0,z,0.0,1.0); return; }
    float j0=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(0.06711056,0.00583715))));
    float j1=fract(j0*1.61803399+hash12(gl_FragCoord.yx+17.31)*0.25);
    float visibility=0.0;
    for(int i=0;i<DIRS;i++) {
      float phi=(float(i)+j0)/float(DIRS)*PI;
      vec2 d=vec2(cos(phi),sin(phi));
      vec3 dir3=vec3(d,0.0);
      vec3 orthoDir=dir3-dot(dir3,V)*V;
      vec3 axis=normalize(cross(dir3,V));
      vec3 projN=N-axis*dot(N,axis);
      float projLen=max(length(projN),1e-4);
      float cosN=clamp(dot(projN,V)/projLen,-1.0,1.0);
      float n=sign(dot(orthoDir,projN))*fastAcos(cosN);
      float low0=cos(n+HALF_PI),low1=cos(n-HALF_PI);
      float hc0=low0,hc1=low1;
      for(int s=0;s<STEPS;s++) {
        float t=(float(s)+j1)/float(STEPS);
        vec2 off=d*extent*(t*t*0.85+0.15);
        vec3 a=viewAt(vUv+off)-P,b=viewAt(vUv-off)-P;
        float la=length(a),lb=length(b);
        float fa=clamp(1.0-la*la/(radius*radius),0.0,1.0);
        float fb=clamp(1.0-lb*lb/(radius*radius),0.0,1.0);
        hc0=max(hc0,mix(low0,dot(a/max(la,1e-4),V),fa));
        hc1=max(hc1,mix(low1,dot(b/max(lb,1e-4),V),fb));
      }
      float h0=-fastAcos(hc1),h1=fastAcos(hc0);
      h0=n+clamp(h0-n,-HALF_PI,HALF_PI);
      h1=n+clamp(h1-n,-HALF_PI,HALF_PI);
      float sn=sin(n);
      visibility+=projLen*0.25*((cosN+2.0*h0*sn-cos(2.0*h0-n))+(cosN+2.0*h1*sn-cos(2.0*h1-n)));
    }
    visibility=clamp(visibility/float(DIRS),0.0,1.0);
    float ao=mix(1.0,pow(visibility,power),intensity);
    // 自发光（灯芯、纸窗、火口）不吃 AO。
    float glow=smoothstep(1.2,2.4,luma(texture2D(tColor,vUv).rgb));
    gl_FragColor=vec4(mix(1.0,ao,0.85*(1.0-glow)),z,0.0,1.0);
  }
`;

const blurFragment=/* glsl */`
  uniform sampler2D tAO;
  uniform vec2 step;
  varying vec2 vUv;
  void main() {
    vec2 c=texture2D(tAO,vUv).rg;
    float sum=c.r,weight=1.0;
    for(int i=-4;i<=4;i++) {
      if(i==0) continue;
      vec2 s=textureLod(tAO,vUv+step*float(i),0.0).rg;
      float w=exp(-float(i*i)/8.0)*exp(-abs(s.g-c.g)/(0.04*c.g+0.02));
      sum+=s.r*w;weight+=w;
    }
    gl_FragColor=vec4(sum/weight,c.g,0.0,1.0);
  }
`;

export function createGTAO(quality) {
  const dirs=quality==='high'?6:4,steps=3;
  const enabled=quality!=='compact';
  const uniforms={tLinear:{value:null},tColor:{value:null},tanHalf:{value:new T.Vector2(1,1)},
    fullTexel:{value:new T.Vector2()},radius:{value:.7},intensity:{value:1},power:{value:1.6},far:{value:260}};
  const ao=passMaterial(aoFragment,uniforms,{defines:{DIRS:dirs,STEPS:steps}});
  const blur=passMaterial(blurFragment,{tAO:{value:null},step:{value:new T.Vector2()}});
  let a,b;
  // 关闭时给出常量白图，合成通道不需要分支。
  const white=new T.DataTexture(new Uint8Array([255,255,255,255]),1,1);
  white.needsUpdate=true;
  return {
    enabled,
    setSize(w,h) {
      if(!enabled) return;
      a?.dispose();b?.dispose();
      const hw=Math.max(1,w>>1),hh=Math.max(1,h>>1);
      a=target(hw,hh,{name:'hd2d.ao'});b=target(hw,hh,{name:'hd2d.ao2'});
      uniforms.fullTexel.value.set(1/w,1/h);
    },
    render(renderer,quad,{linear,color,tanHalf,far,settings}) {
      if(!enabled || !a) return white;
      uniforms.tLinear.value=linear;uniforms.tColor.value=color;
      uniforms.tanHalf.value.copy(tanHalf);uniforms.far.value=far;
      uniforms.radius.value=settings?.radius??.7;
      uniforms.intensity.value=settings?.intensity??1;
      uniforms.power.value=settings?.power??1.6;
      quad.render(renderer,ao,a);
      // 跨 1.5 纹素的线性取样每次覆盖两个纹素，一遍横纵就达到原先两遍的去噪宽度。
      blur.uniforms.tAO.value=a.texture;blur.uniforms.step.value.set(1.5/a.width,0);
      quad.render(renderer,blur,b);
      blur.uniforms.tAO.value=b.texture;blur.uniforms.step.value.set(0,1.5/a.height);
      quad.render(renderer,blur,a);
      return a.texture;
    },
    dispose() {a?.dispose();b?.dispose();a=b=null;ao.dispose();blur.dispose();white.dispose();}
  };
}
