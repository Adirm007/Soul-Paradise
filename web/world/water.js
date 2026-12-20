import * as T from './three.module.js';
import {axes,bridgeArches,bridgePlan,archLevel,rise} from './scene-assets/layout.js';

// 水面只在原件 water 材质和同高的转弯面上着色。正交相机中，倒影的落点为
// 物件平面坐标 + (物件高 - 水位) * 相机水平向量 / 相机垂直分量。
export const waterGLSL=/* glsl */`
  uniform sampler2D spBridge;
  uniform vec4 spBank;
  uniform vec4 spRiver;
  uniform vec3 spWaterTint;
  uniform vec3 spSkylight;
  uniform vec3 spViewAxis;
  uniform float spWetTime;
  uniform float spReflectionDetail;
  vec3 spWater(vec3 p,vec3 base) {
    vec2 eye=spViewAxis.xz/max(0.22,spViewAxis.y);
    vec2 axis=spRiver.xy;
    vec2 crossAxis=vec2(-axis.y,axis.x);
    float along=dot(p.xz,axis);
    float across=dot(p.xz,crossAxis);
    float r=sin(along*4.9-spWetTime*2.1+sin(across*3.3)*1.1);
    float crest=sin(across*17.0+sin(along*6.3-spWetTime)*2.3+spWetTime*0.73);
    float wave=r*0.69+crest*0.31;
    vec2 jitter=axis*wave*0.094+crossAxis*crest*0.029;
    vec2 uv=(p.xz+jitter-spBank.xy)*spBank.zw+0.5;
    vec3 mirror=vec3(0.0);
    if(all(greaterThan(uv,vec2(0.0))) && all(lessThan(uv,vec2(1.0)))) mirror=texture2D(spBridge,uv).rgb;
    float skyWeight=(0.13+0.12*wave+0.10*length(eye))*spRiver.w;
    vec3 color=mix(base,spWaterTint,0.29+0.12*wave)+spSkylight*skyWeight*0.48;
    color*=1.0-mirror.r*0.66-mirror.b*0.22;
    color+=spSkylight*(0.06*mirror.g+0.066*smoothstep(0.81,0.98,wave))*(1.0-0.8*mirror.r);
    for(int i=0;i<6;i++) {
      vec3 source=spLamp[i].xyz;
      float h=source.y-spRiver.z;
      if(h<=0.0 || spLamp[i].w<=0.0 || !spReceives(i,p)) continue;
      vec2 d=p.xz-source.xz-eye*h+jitter*2.6;
      float width=0.095+h*0.066;
      vec2 v=normalize(eye+vec2(0.001,0.0));
      d-=v*dot(v,d)*(0.57+0.21*spReflectionDetail);
      float falloff=dot(d,d)/(width*width);
      if(falloff>17.0) continue;
      vec3 ray=p-source;
      float range=length(ray);
      float u=fract(atan(ray.x,ray.z+0.00001)/6.28318531+0.5);
      float e=asin(clamp(ray.y/max(0.0001,range),-1.0,1.0))/3.14159265+0.5;
      float limit=texture2D(spReach,vec2(u,(float(i)+clamp(e,0.011,0.989))/6.0)).r*spLamp[i].w;
      if(range>limit+0.08) continue;
      float shimmer=0.22+0.45*smoothstep(-0.53,0.88,crest+wave);
      color+=spFlame[i]*exp(-falloff*0.39)*shimmer/(1.0+0.56*h);
    }
    return color;
  }
`;

function stamp(pen,env,cx,cz,size,axis,detail) {
  const w=env.stream;
  const sy=Math.max(.23,axis.y),dx=axis.x/sy,dz=axis.z/sy;
  pen.setTransform(1,0,0,1,0,0);
  pen.fillStyle='black';pen.fillRect(0,0,size,size);
  pen.setTransform(size/cx,0,0,size/cz,size/2-w.x*size/cx,size/2-w.z*size/cz);
  const height=w.y*rise;
  function face(p,c,heightOffset=0,width=p.width,depth=p.depth) {
    const h=Math.max(0,(p.y-w.y)*rise+heightOffset);
    pen.fillStyle=c;
    pen.fillRect(p.x+h*dx-width/2,p.z+h*dz-depth/2,width,depth);
  }
  function upright(p,top,width,color) {
    pen.lineWidth=width;pen.strokeStyle=color;
    pen.beginPath();pen.moveTo(p.x,p.z);
    pen.lineTo(p.x+dx*top,p.z+dz*top);pen.stroke();
  }
  for(const house of env.houses) {
    const {body}=house;
    if(Math.abs(body.x-w.x)>cx/2+3 || Math.abs(body.z-w.z)>cz/2+3) continue;
    face(body,'#100078',body.height*.71);
  }
  for(const b of env.spans) {
    if(b.y<=w.y) continue;
    const plan=bridgePlan(env,b);
    face(b,'#690000',-(b.thickness??.25));
    face(b,'#ba0c00');
    const x=b.width>b.depth;
    if(detail) {
      for(const sign of [-1,1]) {
        const edge={...b};
        if(x) edge.z+=sign*(b.depth*.5+.087);
        else edge.x+=sign*(b.width*.5+.087);
        const metal=b.material==='metal';
        face(edge,'#9e1900',metal?1.21:.92,x?b.width:.087,x?.087:b.depth);
        face(edge,'#991c00',metal?.205:.27,x?b.width:.059,x?.059:b.depth);
      }
      for(const p of plan.seats) face(p,'#c94c00',0,.28,.28);
    }
    const head=(b.y-w.y)*rise-.25;
    for(const rib of bridgeArches(env,b,plan)) {
      const steps=detail?22:8;
      const trace=(t,h)=>{
        const u=rib.u+(t-.5)*rib.width;
        pen.lineTo(b.x+(x?u:-rib.v)+dx*h,b.z+(x?rib.v:u)+dz*h);
      };
      pen.fillStyle='#ad1500';pen.beginPath();
      trace(0,head);trace(1,head);
      for(let j=steps;j>=0;j--) {
        const t=j/steps;
        trace(t,Math.max(0,head+archLevel(rib.width,rib.drop,t)));
      }
      pen.closePath();pen.fill();
    }
    // 桥台与竖柱来自同一筛选表，低岸一侧的留空与真实桥洞一致。
    for(const p of plan.posts) {
      const top=p.top.y*rise-height;
      if(top>0) upright(p.foot,top,p.size,'#c52700');
    }
  }
}

export function createWater(env,detail) {
  const w=env.stream;
  if(!env.allowed || !w) return;
  const center=env.world(w),dx=w.width+2,dz=w.depth+2;
  const canvas=document.createElement('canvas'),size=detail.reflection?384:112;
  canvas.width=canvas.height=size;
  const pen=canvas.getContext('2d',{alpha:false});
  const map=new T.CanvasTexture(canvas);
  map.flipY=false;map.generateMipmaps=false;map.minFilter=T.LinearFilter;
  const axis=new T.Vector3(),color=new T.Color(),sky=new T.Color();
  const flow=axes[w.flow]??[1,0];
  const river=new T.Vector4(flow[0],flow[1],center.y*rise,0);
  const uniforms={spBridge:{value:map},spBank:{value:new T.Vector4(center.x,center.z,1/dx,1/dz)},
    spRiver:{value:river},spWaterTint:{value:color},spSkylight:{value:sky},spViewAxis:{value:axis},
    spWetTime:{value:0},spReflectionDetail:{value:Number(detail.reflection)}};
  let last,angle,time=-Infinity,precision;
  function update(frame,camera) {
    axis.setFromMatrixColumn(camera.matrixWorld,2);
    const fine=detail.reflection && frame.level<2;
    const step=fine?25:90;
    const t=frame.reduced?0:frame.ms;
    uniforms.spWetTime.value=Math.floor(t/step)*step*.001;
    uniforms.spReflectionDetail.value=Number(fine);
    color.set(frame.sky.water);sky.set(frame.sky.low);
    river.w=frame.sky.sun?.84:.36;
    const heading=axis.toArray().map(v=>Math.round(v*500)).join('/');
    if(precision!==fine || angle!==heading && (frame.reduced || t-time>=step || last===heading)) {
      stamp(pen,env,dx,dz,size,axis,fine);
      map.needsUpdate=true;
      angle=heading;time=t;precision=fine;
    }
    last=heading;
  }
  return {update,uniforms,dispose(){map.dispose();canvas.width=canvas.height=0;}};
}
