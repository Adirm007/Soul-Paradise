import * as T from './three.module.js';
import {glow,orb,sky} from './materials.js';
import {portableLight} from './scene-assets/fittings.js';
import {fieldLight} from './hd2d/look.js';
import {sunDirection} from './hd2d/lights.js';
import {axes,depthOf,widthOf,traceryAt,paneColors} from './scene-assets/layout.js';

const count=6,columns=128,rows=48,tau=Math.PI*2;
const positionFor=env=>(p,h=0)=>new T.Vector3(p.x,p.y*(env.rise??.36)+h,p.z);
const up=new T.Vector3(0,1,0);
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);
const clamp=t=>Math.min(1,Math.max(0,t));

// 材质使用统一世界坐标取样。各灯的可达距离按方位、仰角记录，隔层遮挡和剖开墙体仍有效。
export const lampGLSL=/* glsl */`
  uniform vec4 spLamp[6];
  uniform int spLights;
  uniform vec3 spFlame[6];
  uniform sampler2D spReach;
  uniform sampler2D spSeat;
  uniform vec4 spStake;
  uniform sampler2D spSunprint;
  uniform vec4 spSunField;
  uniform vec4 spWindowLight;
  uniform vec3 spWindowTint;
  vec3 spThroughGlass(vec3 p,vec3 n,vec3 albedo) {
    if(spWindowLight.w<0.001 || n.y<0.05) return vec3(0.0);
    float h=p.y-spWindowLight.x;
    if(h< -0.04 || h>0.17) return vec3(0.0);
    vec2 uv=(p.xz-spSunField.xy)*spSunField.zw+0.5;
    if(any(lessThan(uv,vec2(0.0))) || any(greaterThan(uv,vec2(1.0)))) return vec3(0.0);
    vec4 pane=texture2D(spSunprint,uv);
    return (albedo+vec3(0.044))*spWindowTint*pane.rgb*pane.a*
      spWindowLight.w*n.y*(1.0-smoothstep(0.088,0.17,h));
  }
  bool spReceives(int i,vec3 p) {
    if(i!=0 || spStake.w<=0.0) return true;
    vec3 offset=p-spStake.xyz;
    vec2 uv=offset.xz*spStake.w+0.5;
    return offset.y>=-0.06 && offset.y<2.25 && all(greaterThanEqual(uv,vec2(0.0))) &&
      all(lessThan(uv,vec2(1.0))) && texture2D(spSeat,uv).r>0.5;
  }
  // 射线程含半格余量。光池以桩脚为圆心，在规则半径内收尽，不能靠插值扩张格界。
  float spStakeFalloff(float range) {
    float radius=max(.01,spLamp[0].w-.5);
    return 1.-smoothstep(.14,.94,range/radius);
  }
  vec3 spLamps(vec3 p,vec3 n,vec3 eye,float sheen) {
    vec3 answer=vec3(0.0);
    for(int i=0;i<spLights;i++) {
      float reach=spLamp[i].w;
      vec3 d=spLamp[i].xyz-p;
      float range=length(d);
      if(range<0.002 || range>=reach || !spReceives(i,p)) continue;
      vec3 toLamp=d/range;
      float elevation=asin(clamp(-toLamp.y,-1.0,1.0))/3.14159265+0.5;
      float u=fract(atan(-d.x,-d.z+0.00001)/6.28318531+0.5);
      vec2 uv=vec2(u,(float(i)+clamp(elevation,0.011,0.989))/6.0);
      vec2 hit=texture2D(spReach,uv).rg;
      float limit=hit.r*reach;
      // 与射线相交的那层踏面也是接光面。按真实层高消去角度量化形成的同心暗环。
      float receiver=hit.g>0.0?1.0-smoothstep(0.047,0.096,abs(d.y-hit.g*reach)):0.0;
      float visible=max(receiver,1.0-smoothstep(limit+0.035,limit+0.16,range));
      float gain=(1.0-range/reach);
      if(i==0 && spStake.w>0.0) {
        float radial=length(p.xz-spStake.xz);
        gain=(1.-radial/reach)*spStakeFalloff(radial);
      }
      float light=max(0.0,dot(n,toLamp));
      float glint=pow(max(0.0,dot(n,normalize(toLamp+eye))),32.0);
      answer+=spFlame[i]*(light+0.12+sheen*glint)*visible*gain*gain/(0.65+range*range*0.29);
    }
    return answer;
  }
`;

function walls(env,deck,indoor) {
  const rise=env.rise??.36;
  const boxes=[];
  function add(p,w,h,d,bottom=p.y*rise,angle=0,receiver=false) {
    const r=angle*Math.PI/180;
    boxes.push({x:p.x,z:p.z,w:w/2,d:d/2,low:bottom,high:bottom+h,c:Math.cos(r),s:Math.sin(r),receiver});
  }
  for(const p of env.solids) add(p,p.width,p.height,p.depth);
  for(const m of env.mounts) if(m.opaque) add(m.at,m.size.width,m.size.height,m.size.depth,m.at.y*rise,m.angle);
  for(const p of env.levels) {
    const h=p.thickness??.16;
    add(p,p.width,h,p.depth,p.y*rise-h,0,p.kind==='floor'||p.kind==='bridge');
  }
  for(const d of env.doors) {
    const p=d.open?d.sweep.at(-1):d.sweep[0],hinge=d.pivot;
    const mid={x:(p.x+hinge.x)/2,y:p.y,z:(p.z+hinge.z)/2};
    add(mid,Math.abs(p.x-hinge.x)+.08,d.clearHeight,Math.abs(p.z-hinge.z)+.08);
  }
  // 完整的独立内景不把室内光投向墙后的下一层。真正的透光来自进光平面。
  if(deck && indoor) for(const sign of [-1,1]) {
    add({...deck,x:deck.x+sign*widthOf(deck)/2},.12,env.components.roomHeight||3.6,depthOf(deck));
    add({...deck,z:deck.z+sign*depthOf(deck)/2},widthOf(deck),env.components.roomHeight||3.6,.12);
  }
  return boxes;
}

function across(v,d,half) {
  if(Math.abs(d)<1e-7) return Math.abs(v)>half?[Infinity,-Infinity]:[-Infinity,Infinity];
  return d>0?[(-half-v)/d,(half-v)/d]:[(half-v)/d,(-half-v)/d];
}
function span(p,x,z,b) {
  const dx=p.x-b.x,dz=p.z-b.z;
  const [a,c]=across(dx*b.c+dz*b.s,x*b.c+z*b.s,b.w);
  const [d,e]=across(dz*b.c-dx*b.s,z*b.c-x*b.s,b.d);
  const start=Math.max(.008,a,d),end=Math.min(c,e);
  return end<start?null:[start,end];
}

const bearings=Array.from({length:columns},(_,i)=>{
  const a=((i+.5)/columns-.5)*tau;
  return [Math.sin(a),Math.cos(a)];
});
const elevation=Array.from({length:rows},(_,i)=>{
  const a=((i+.5)/rows-.5)*Math.PI;
  return [Math.tan(a),1/Math.cos(a)];
});
function reachMask(boxes) {
  const data=new Uint8Array(columns*rows*count*2);
  const map=new T.DataTexture(data,columns,rows*count,T.RGFormat);
  map.wrapS=T.RepeatWrapping;
  map.needsUpdate=true;
  const last=[];
  function stamp(i,p,radius,force=false) {
    if(!force && last[i] && distance(last[i],p)<.085) return;
    last[i]=p.clone();
    const offset=i*rows*columns*2;
    for(let at=offset;at<offset+rows*columns*2;at+=2) {data[at]=255;data[at+1]=0;}
    for(const b of boxes) {
      const dx=p.x-b.x,dz=p.z-b.z;
      if(p.y-b.high>radius || b.low-p.y>radius || Math.hypot(dx,dz)>radius+Math.hypot(b.w,b.d)) continue;
      if(p.y>=b.low && p.y<=b.high && Math.abs(dx*b.c+dz*b.s)<b.w && Math.abs(dz*b.c-dx*b.s)<b.d) continue;
      for(let x=0;x<columns;x++) {
        const [sx,sz]=bearings[x];
        const range=span(p,sx,sz,b);
        if(!range || range[0]>radius) continue;
        const [start,end]=range;
        for(let y=0;y<rows;y++) {
          const [slope,k]=elevation[y];
          const low=(b.low-p.y)/slope,high=(b.high-p.y)/slope;
          const entry=Math.max(start,Math.min(low,high));
          if(entry>Math.min(end,Math.max(low,high))) continue;
          const key=offset+2*(y*columns+x),value=Math.round(255*entry*k/radius);
          if(value>=data[key]) continue;
          data[key]=value;
          data[key+1]=b.receiver && p.y>b.high?Math.round(255*(p.y-b.high)/radius):0;
        }
      }
    }
    map.needsUpdate=true;
  }
  function test(i,p,q,radius) {
    const dx=q.x-p.x,dz=q.z-p.z;
    const d=distance(p,q);
    if(d>=radius) return false;
    const x=Math.floor((Math.atan2(dx,dz)/tau+.5)*columns)%columns;
    const y=Math.min(rows-1,Math.floor((Math.atan2(q.y-p.y,Math.hypot(dx,dz))/Math.PI+.5)*rows));
    const index=2*((i*rows+y)*columns+x);
    return d<=radius*data[index]/255+.095 || data[index+1]>0 && Math.abs(p.y-q.y-radius*data[index+1]/255)<.064;
  }
  return {stamp,test,map};
}

// 背光墙不能通过挪动一张发亮的贴花获得窗光。从每个接收点反向穿过洞口的两侧。
function windowLight(root,env,scene,boxes) {
  const rise=env.rise??.36;
  const d=scene.space.deck;
  if(!d || !env.allowed || scene.here.outdoor || !scene.here.settled || d.y<0) return;
  const gaps=[...env.windows.filter(p=>p.deck===d.id),...env.doors.filter(p=>p.deck===d.id && p.room && p.open && !p.locked)
    .map(p=>({...p.origin,side:p.side,width:p.clearWidth,height:p.clearHeight,thickness:.5,door:true}))];
  if(!gaps.length) return;
  const width=widthOf(d),depth=depthOf(d),W=Math.min(224,Math.ceil(width*13)),H=Math.min(224,Math.ceil(depth*13));
  const samples=new Uint8Array(W*H*4);
  const map=new T.DataTexture(samples,W,H);
  map.magFilter=map.minFilter=T.LinearFilter;
  // 把穿窗光留给实际地材着色。直射区域的铅条、木纹和地砖缝不被独立色片盖住。
  const o=env.world(d);
  const bounds=new T.Vector4(o.x,o.z,1/width,-1/depth);
  const color=new T.Color(),power=new T.Vector4(o.y*rise,0,0,0);
  let old;
  const y=d.y*rise+.02;
  const blockers=boxes.filter(b=>b.high>y+.03 && b.low<y+(env.components.roomHeight||3.1) &&
    Math.abs(b.x-d.x)<width/2-.1 && Math.abs(b.z-d.z)<depth/2-.1);
  const beams=[];
  // 像素衣角和实际地块共用窗扇、墙厚、家具、横档判定。
  function transmit(beam,x,base,z,pixel=-1) {
    const {gap,sx,sy,sz,nx,nz,incidence,delta,half}=beam;
    const enter=((gap.x-x)*nx+(gap.z-z)*nz)/incidence;
    if(enter<=0) return 0;
    const h=base+enter*sy-gap.y*rise;
    const offset=(x+enter*sx-gap.x)*nz-(z+enter*sz-gap.z)*nx;
    const edge=Math.min(half-Math.abs(offset),h-delta*sy,gap.height-h-delta*sy);
    if(edge<=0) return 0;
    for(const b of blockers) {
      const q=span({x,z},sx,sz,b);
      if(q && q[0]<enter && base+sy*q[0]<=b.high && base+sy*Math.min(q[1],enter)>=b.low) return 0;
    }
    const pane=gap.tracery?traceryAt(gap,-offset,h):0;
    if(pane<0) return 0;
    const rgb=paneColors[pane];
    if(pixel>=0) for(let i=0;i<3;i++) samples[pixel+i]=rgb?rgb[i]:255;
    const bars=gap.tracery?!pane:!gap.door && (Math.abs(offset)<.045 || Math.abs(h-gap.height*.49)<.044);
    return (bars?37:219)*clamp(edge*6)*clamp(1-enter*.11);
  }
  function update(light) {
    power.w=light.day?.67+2.48*light.strength:0;
    if(!light.day) return;
    color.set(light.key);
    const [sx,sy,sz]=light.dir;
    const stamp=light.dir.join(',');
    if(stamp===old) return;
    old=stamp;
    beams.length=0;
    samples.fill(0);
    for(const gap of gaps) {
      const [nx,nz]=axes[gap.side],incidence=sx*nx+sz*nz;
      if(incidence<.09) continue;
      const delta=gap.thickness*.48/incidence;
      const half=gap.width*.5-Math.abs(sz*nx-sx*nz)*delta;
      if(half<.022 || gap.height<=2*delta*sy) continue;
      const beam={gap,sx,sy,sz,nx,nz,incidence,delta,half};
      beams.push(beam);
      for(let i=0;i<W;i++) for(let k=0;k<H;k++) {
        const x=d.x+((i+.5)/W-.5)*width,z=d.z+(.5-(k+.5)/H)*depth;
        const alpha=transmit(beam,x,y,z,(k*W+i)*4);
        if(!alpha) continue;
        const pixel=(k*W+i)*4;
        // 采用命中的实际窗格色，铅条只留微弱散射。
        samples[pixel+3]=Math.max(samples[pixel+3],Math.round(alpha));
      }
    }
    map.needsUpdate=true;
  }
  return {update,map,bounds,power,color,lit:p=>power.w>0 && beams.some(b=>transmit(b,p.x,p.y,p.z)>38),
    dispose:()=>map.dispose()};
}

// 桩灯使用规则已经裁过的同层格。普通提灯并用时也不能让桩光越过遮挡或出现在下层。
function stakeField(scene,env,mount) {
  const rise=env.rise??.36;
  const seat=mount && scene.wilderness?.anchor;
  const side=seat?2*Math.ceil(seat.radius)+1:1;
  const pixels=new Uint8Array(side*side);
  const rect=new T.Vector4(0,0,0,0);
  if(seat) {
    const base=env.world(seat.foot);
    rect.set(base.x,base.y*rise,base.z,1/side);
    const lit=new Set(seat.litTiles);
    // 仅取规则明确下发的受光格，不把桩脚、路标或相邻触摸面补入接光表。
    for(const p of scene.space.tiles) if(p.y===seat.foot.y && lit.has(p.key)) {
      const x=p.x-seat.foot.x,z=p.z-seat.foot.z;
      if(Math.max(Math.abs(x),Math.abs(z))<side/2)
        pixels[Math.floor(side/2+x)+side*Math.floor(side/2+z)]=255;
    }
  }
  const map=new T.DataTexture(pixels,side,side,T.RedFormat);
  map.minFilter=map.magFilter=T.NearestFilter;
  map.needsUpdate=true;
  const accepts=p=>{
    if(!seat || Math.abs(seat.foot.y-p.y)>.01) return false;
    const x=Math.floor(side/2+p.x-seat.foot.x),z=Math.floor(side/2+p.z-seat.foot.z);
    return x>=0 && x<side && z>=0 && z<side && pixels[x+side*z]>0;
  };
  return {map,rect,accepts};
}

function lampsOn(root,snapshot,art,env) {
  const at=positionFor(env);
  const {scene}=snapshot;
  const entries=[];
  const sources=[];
  let stakeNode;
  const local=scene.here.roomLight;
  if(local && env.allowed && scene.space.deck && local.remaining>0) {
    const housing=portableLight(art,scene.space,local);
    if(housing) root.add(housing);
    const p=at(local.at,local.lift);
    if(!housing) orb(root,'#d3ebff',p.x,p.y,p.z,.079,.106,.079,'lit');
    sources.push(['room',p,6.3,0x99cdff,1.54]);
  }
  if(env.allowed && snapshot.state.on && scene.here.lit) sources.unshift(['hand',at(scene.space.foot,1.03),6.8,0xffa04d,2.37]);
  if(env.allowed && (scene.here.source==='magic' || scene.here.source==='glow')) {
    const v=scene.here.source==='magic';
    sources.push([v?'magic':'glow',at(scene.space.foot,v?2.17:.55),v?5.8:4.1,0x94cfff,v?1.33:.82]);
  }
  root.updateWorldMatrix(true,true);
  const inverse=root.matrixWorld.clone().invert();
  const hidden=[];
  root.traverse(o=>{
    const meta=o.userData;
    if(meta.stake && !meta.preview) {
      stakeNode=o;
      if(meta.active) sources.unshift(['stake',at(meta.wick),meta.stake.radius,0xffac51,2.42]);
    } else if(env.allowed && meta.active && o.name.startsWith('街边/')) {
      const focus=o.getObjectByName('focus');
      const p=(focus?focus.getWorldPosition(new T.Vector3()):
        new T.Vector3(0,1.312,0).applyMatrix4(o.matrixWorld)).applyMatrix4(inverse);
      sources.push(['street',p,5.5,0xffb869,1.95]);
    }
    if(!o.isPointLight || !o.visible || o.intensity<=0) return;
    if(!env.allowed) {hidden.push(o);o.visible=false;return;}
    const p=o.getWorldPosition(new T.Vector3()).applyMatrix4(inverse);
    sources.push(['fixture',p,o.distance||6,o.color,Math.min(2.1,o.intensity*.24)]);
    // 用这盏灯的真实位置统一做局部遮挡，避开原始无阴影点光透过墙体。
    hidden.push(o);o.visible=false;
  });
  for(const [kind,p,radius,color,power] of sources.slice(0,count)) {
    const halo=glow(root,p.x,p.y,p.z,kind==='hand'?1.27:1.96,color,.36);
    halo.material=halo.material.clone();
    halo.userData.temporary=true;
    const flares=kind==='stake'?stakeNode?.userData.flares:null;
    entries.push({kind,p,radius,color:new T.Color(color),power,halo,flares,active:true});
  }
  return {entries,stakeNode,restore(){for(const o of hidden) o.visible=true;}};
}

export function lightRig(stage,root,renderer,snapshot,art,env) {
  const at=positionFor(env);
  const {scene}=snapshot,deck=scene.space.deck;
  const blockers=walls(env,deck,scene.here.room);
  const aperture=windowLight(root,env,scene,blockers);
  const mask=reachMask(blockers);
  const {entries,stakeNode,restore}=lampsOn(root,snapshot,art,env);
  const seat=stakeField(scene,env,stakeNode?.userData.active);
  const ambient=new T.HemisphereLight(0xacc1ef,0x583e58,0);
  const sun=new T.DirectionalLight(0xffe2bd,0);
  const offset=at(env.origin);
  const shadow=sun.shadow,res=art.detail.shadow;
  shadow.mapSize.set(res,res);
  const extent=art.detail.compact?10:12;
  Object.assign(shadow.camera,{left:-extent,right:extent,top:extent,bottom:-extent,near:.15,far:82});
  shadow.camera.updateProjectionMatrix();
  shadow.bias=-.00029;shadow.normalBias=.021;shadow.radius=1.72;
  stage.add(ambient,sun,sun.target);
  stage.environment=env.allowed?sky:null;
  stage.environmentIntensity=0;
  const fog=new T.Fog(0x383d56,49,65);
  stage.fog=env.allowed?fog:null;
  let lastStamp,lastFocus;
  const dir=new T.Vector3(),right=new T.Vector3(),vertical=new T.Vector3();
  function daylight(frame) {
    const light=frame.sky;
    const field=fieldLight(light,env.allowed && scene.here.lit && scene.here.source!=='stake');
    const {solar,openNight,wild}=field;
    ambient.color.set(wild?0xaac4e2:0x9fb4d8);
    ambient.groundColor.set(wild?0x647088:0x5a4a3a);
    ambient.intensity=field.ambient;
    stage.environmentIntensity=field.environment;
    sun.intensity=solar.intensity;
    sun.castShadow=light.sun && sun.intensity>0;
    // 正交机位距焦点 44 格。色雾从中景开始，给近街和后岸至少留出一座拱的纵深。
    // 在日出、浓雾和雨天收低远处亮度，避免把城门后的石街直接漂白。
    if(wild) {
      fog.color.setRGB(...field.fog.color,T.SRGBColorSpace);
      fog.near=44+field.fog.startOffset;
      fog.far=44+62;
    } else {
      fog.color.set(light.fog).lerp(new T.Color(light.shade),.38).multiplyScalar(openNight?.68:.59);
      fog.near=44+Math.max(3.18,(openNight?5.21:6.45)-light.mist*3.1-light.cloud*.58);
      fog.far=fog.near+Math.max(9.78,(openNight?17:18)-light.mist*5.8-light.cloud*1.35);
    }
    sunDirection(light.dir,solar.altitude,dir);
    if(!light.sun) {
      if(openNight) {
        sun.color.set(solar.key);
        sun.target.position.set(0,0,0);
        sun.position.copy(dir).multiplyScalar(36);
      }
      lastFocus=lastStamp=undefined;return;
    }
    sun.color.set(solar.key);
    const stamp=light.dir.join('/');
    const center=at(frame.center);
    if(lastStamp===stamp && lastFocus && center.distanceToSquared(lastFocus)<.55) return;
    lastStamp=stamp;lastFocus=center.clone();
    right.crossVectors(up,dir).normalize();vertical.crossVectors(dir,right);
    const snap=2*extent/res;
    for(const axis of [right,vertical,dir]) {
      const v=axis.dot(center);
      center.addScaledVector(axis,Math.round(v/snap)*snap-v);
    }
    sun.target.position.copy(center);
    sun.position.copy(center).addScaledVector(dir,36);
    renderer.shadowMap.needsUpdate=true;
  }
  const positions=Array.from({length:count},()=>new T.Vector4(0,0,0,0));
  const flames=Array.from({length:count},()=>new T.Color(0));
  const uniforms={spLamp:{value:positions},spLights:{value:entries.length},spFlame:{value:flames},spReach:{value:mask.map},
    spStake:{value:seat.rect},spSeat:{value:seat.map},spSunprint:{value:aperture?.map??null},
    spSunField:{value:aperture?.bounds??new T.Vector4()},spWindowTint:{value:aperture?.color??new T.Color()},
    spWindowLight:{value:aperture?.power??new T.Vector4(0,0,0,0)}};
  const side=new T.Vector3(),lift=new T.Vector3();
  function update(frame,camera,pose) {
    daylight(frame);
    aperture?.update(frame.sky);
    const {ms,reduced,player}=frame;
    const placed=pose.motion!=='plant' || pose.cel.placed;
    if(stakeNode) stakeNode.visible=placed;
    const traveler=at(player);
    side.setFromMatrixColumn(camera.matrixWorld,0);
    lift.setFromMatrixColumn(camera.matrixWorld,1);
    for(let i=0;i<entries.length;i++) {
      const a=entries[i];
      a.active=a.kind==='room'?!frame.walking?.passage:a.kind!=='stake' || placed;
      if(a.kind==='hand') {
        const cel=pose.cel,hand=cel.gear?.find(item=>item.index>=0 && item.index<6);
        a.active=!!hand;
        if(hand) {
          const [x,y]=hand.point;
          const unit=cel.height/cel.h;
          a.p.copy(traveler).addScaledVector(side,(x-cel.w*cel.foot)*unit)
            .addScaledVector(lift,(cel.h*cel.base-y-3)*unit);
        }
      } else if(a.kind==='magic'||a.kind==='glow') {
        a.p.copy(traveler);a.p.y+=a.kind==='magic'?2.17:.55;
      }
      const t=reduced?0:ms*.001;
      const flicker=reduced?1:1+.053*Math.sin(t*7.82+i*2.645)+.028*Math.sin(t*11.6+i*1.7);
      const intensity=a.active?a.power*flicker*(frame.sky.day?.51+.49*frame.sky.glow:1):0;
      a.intensity=intensity;
      const radius=a.kind==='stake'?a.radius+.5:a.radius;
      positions[i].set(a.p.x+offset.x,a.p.y+offset.y,a.p.z+offset.z,a.active?radius:0);
      flames[i].copy(a.color).multiplyScalar(intensity);
      a.halo.visible=a.active;
      a.halo.position.copy(a.p);
      a.halo.material.opacity=Math.min(.55,.19*intensity);
      if(a.active) mask.stamp(i,a.p,radius);
    }
  }
  const litBy=(p,foot)=>{
    let brightest=0,source;
    for(const [i,a] of entries.entries()) {
      const stake=a.kind==='stake',radius=stake?a.radius+.5:a.radius;
      if(!a.active || stake && !seat.accepts(foot) || !mask.test(i,a.p,p,radius)) continue;
      const power=clamp(1-distance(a.p,p)/radius)**2*a.intensity;
      if(power>brightest) {source=a;brightest=power;}
    }
    return source && {source,power:brightest};
  };
  function directAt(p) {
    if(!sun.castShadow) return !!aperture?.lit(p);
    return !blockers.some(b=>{
      if(b.high<=p.y) return false;
      const q=span(p,dir.x,dir.z,b);
      return q && p.y+dir.y*q[0]<b.high && p.y+dir.y*q[1]>b.low;
    });
  }
  function dispose() {
    restore();
    aperture?.dispose();
    mask.map.dispose();seat.map.dispose();
    stage.environment=null;stage.fog=null;
  }
  return {uniforms,entries,litBy,directAt,update,dispose,dir};
}

// 只标准探索档使用额外色深目标。保护足点、阶面、人物和提示对象，不对整屏叠加滤镜。
export function focusPass(renderer) {
  let buffer,quad,screen,eye;
  const protect=Array.from({length:16},()=>new T.Vector3(-10,-10,0));
  const resolution=new T.Vector2();
  function release() {
    buffer?.dispose();quad?.geometry.dispose();quad?.material.dispose();
    buffer=quad=screen=eye=undefined;
  }
  function create() {
    buffer=new T.WebGLRenderTarget(resolution.x,resolution.y,{
      depthTexture:new T.DepthTexture(resolution.x,resolution.y,T.UnsignedIntType),depthBuffer:true,
      minFilter:T.LinearFilter,magFilter:T.LinearFilter,generateMipmaps:false,
    });
    const material=new T.ShaderMaterial({
      depthTest:false,depthWrite:false,blending:T.NoBlending,toneMapped:false,
      uniforms:{sceneColor:{value:buffer.texture},sceneDepth:{value:buffer.depthTexture},
        resolution:{value:resolution},protectedPoint:{value:protect},plane:{value:new T.Vector3()},pitch:{value:1}},
      vertexShader:'varying vec2 vUv; void main(){vUv=uv;gl_Position=vec4(position.xy,0.0,1.0);}',
      fragmentShader:/* glsl */`
        varying vec2 vUv;
        uniform sampler2D sceneColor,sceneDepth;
        uniform vec2 resolution;
        uniform vec3 protectedPoint[16],plane;
        uniform float pitch;
        float facing(vec2 uv,float d) {
          float delta=(d-texture2D(sceneDepth,uv).r)*(plane.y-plane.x);
          return sign(delta)*smoothstep(.054,.21,abs(delta))*(1.0-smoothstep(.44,.97,abs(delta)));
        }
        float joint(vec2 shift,float d) {
          return max(0.,facing(vUv+shift,d)+facing(vUv-shift,d));
        }
        vec3 spark(vec2 shift) {
          vec4 p=texture2D(sceneColor,vUv+shift);
          return p.rgb*smoothstep(.57,.94,dot(p.rgb,vec3(.31,.56,.13)))*p.a;
        }
        void main() {
          vec4 base=texture2D(sceneColor,vUv);
          float z=texture2D(sceneDepth,vUv).r;
          float depth=mix(plane.x,plane.y,z);
          float d=depth-plane.z;
          float blur=d>0.0?smoothstep(3.4,9.4,d):smoothstep(3.1,7.6,-d);
          if(blur>0.001 && base.a>0.001) {
            for(int i=0;i<16;i++) {
              vec3 at=protectedPoint[i];
              if(at.z<=0.0) break;
              float distancePx=length((vUv-at.xy)*resolution);
              blur*=smoothstep(at.z,at.z*1.46,distancePx);
            }
            float spread=(d>0.?2.56:3.45)*clamp(.021*pitch,.83,1.27);
            vec2 stride=vec2(spread*blur)/resolution;
            // 小半径用双线性内圈，大半径加错开的八向外圈。
            // 粗屋脊与窗线不再被六个相同权重的斜向副影打断。
            vec2 a=stride*vec2(.34,.34),b=a*vec2(-1.,1.);
            vec4 sum=base*1.55;
            sum+=texture2D(sceneColor,vUv+a)+texture2D(sceneColor,vUv-a);
            sum+=texture2D(sceneColor,vUv+b)+texture2D(sceneColor,vUv-b);
            float weight=smoothstep(.24,.81,blur)*.55;
            if(weight>0.) {
              vec2 x=stride*vec2(.91,.13),y=stride*vec2(-.13,.91);
              a=stride*vec2(.74,-.56);b=stride*vec2(.56,.74);
              sum+=weight*(texture2D(sceneColor,vUv+x)+texture2D(sceneColor,vUv-x)
                +texture2D(sceneColor,vUv+y)+texture2D(sceneColor,vUv-y)
                +texture2D(sceneColor,vUv+a)+texture2D(sceneColor,vUv-a)
                +texture2D(sceneColor,vUv+b)+texture2D(sceneColor,vUv-b));
            }
            base=mix(base,sum/(5.55+8.*weight),blur*.96);
          }
          if(base.a>.98 && blur<.98) {
            // 成对取深度，斜坡两侧的同等升降抵消。墙脚、梁下和砖缝近处留一点环境遮蔽。
            vec2 ray=vec2(clamp(.099*pitch,2.,9.))/resolution;
            float ao=joint(ray*vec2(1.,0.),z)+joint(ray*vec2(.50,.866),z)+joint(ray*vec2(-.50,.866),z);
            base.rgb*=1.-min(.314,ao*.104)*(1.-blur);
            // 只散开峰值高光，像素轮廓取原色。无光地图、战斗和精简模式均不走这里。
            vec2 v=vec2(clamp(.073*pitch,1.8,6.))/resolution;
            vec2 w=v*vec2(-1.,1.);
            base.rgb+=.054*(spark(v)+spark(-v)+spark(w)+spark(-w))*(1.-blur);
          }
          if(base.a>.001 && base.a<1.) base.rgb/=base.a;
          // 在有真实颜色的区域展开心部层次，保持黑场和透明处为零。
          // 高光的色相仍来自现场光，避免给雨、室内及冷夜刷同一层暖色。
          float luma=dot(base.rgb,vec3(.2126,.7152,.0722));
          vec3 ink=mix(vec3(luma),base.rgb,1.+.157*smoothstep(.008,.138,luma));
          base.rgb=max(vec3(0.),ink)*(.889+.245*smoothstep(.021,.283,luma));
          gl_FragColor=base;
          #include <colorspace_fragment>
          gl_FragColor.rgb*=gl_FragColor.a;
        }
      `,
    });
    screen=new T.Scene();
    eye=new T.OrthographicCamera(-1,1,1,-1,0,1);
    quad=new T.Mesh(new T.PlaneGeometry(2,2),material);
    quad.frustumCulled=false;screen.add(quad);
  }
  const ndc=new T.Vector3();
  function render(stage,camera,enabled,targets,scale) {
    if(!enabled) {
      if(buffer) release();
      renderer.render(stage,camera);return 0;
    }
    renderer.getDrawingBufferSize(resolution);
    if(!buffer) create();
    else buffer.setSize(resolution.x,resolution.y);
    quad.material.uniforms.plane.value.set(camera.near,camera.far,44);
    quad.material.uniforms.pitch.value=scale*renderer.getPixelRatio();
    for(let i=0;i<protect.length;i++) {
      const point=targets[i];
      if(!point) {protect[i].z=0;break;}
      ndc.copy(point).project(camera);
      protect[i].set((1+ndc.x)/2,(1+ndc.y)/2,(point.radius??.94)*scale*renderer.getPixelRatio());
    }
    renderer.setRenderTarget(buffer);
    try {renderer.render(stage,camera);}
    finally {renderer.setRenderTarget(null);}
    renderer.render(screen,eye);
    return 1;
  }
  return {render,release};
}
