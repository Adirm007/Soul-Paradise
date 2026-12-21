import * as T from '../three.module.js';
import {createQuad,passMaterial,target} from './passes/quad.js';
import {createGTAO} from './passes/gtao.js';
import {createDOF} from './passes/dof.js';
import {createBloom} from './passes/bloom.js';
import {createGrade} from './passes/grade.js';
import {fogFragment} from './volume.js';
import {tanHalf} from './camera.js';
import {lookFor} from './look.js';
import {setSurfaceWeather} from './surface.js';

/*
 * 统一 HD-2D 渲染管线（3.3、3.5 节）。固定顺序：
 *   1 场景 → HDR（半浮点，high 4×/mid 2× MSAA，DepthTexture）
 *   2 线性视深副本  3 GTAO（1/2）→ 4 合成（颜色×AO，回写深度）→ 光池层（超配额灯）
 *   5 水面层（读深度副本求水厚，写深度）→ 线性视深更新
 *   6 高度雾  7 光柱与粒子层  8 移轴 Bokeh 景深  9 Dual-Kawase 辉光  10 ACES + 调色 → sRGB 画布
 * renderer.toneMapping 保持 NoToneMapping。没有浮点渲染目标（极少数驱动）时退化为直出 + 渲染器内 ACES，不报警。
 * 颜色缓冲之外的法线与自发光遮罩不另开 MRT：法线由线性视深重建，自发光遮罩取 HDR 亮度（>1.2 渐入），
 * 内置材质无需逐个改写输出，E2 的表面注入与 GLB 材质照常工作。
 */
const linearize=/* glsl */`
  uniform sampler2D tDepth;
  uniform float near,far;
  varying vec2 vUv;
  void main() {
    float d=texture2D(tDepth,vUv).r;
    float z=d>=1.0?far:(near*far)/(far-(far-near)*d);
    gl_FragColor=vec4(z,0.0,0.0,1.0);
  }
`;
const compose=/* glsl */`
  uniform sampler2D tColor,tDepth,tAO;
  varying vec2 vUv;
  void main() {
    gl_FragColor=vec4(texture2D(tColor,vUv).rgb*texture2D(tAO,vUv).r,1.0);
    gl_FragDepth=texture2D(tDepth,vUv).r;
  }
`;

export const qualityLevels={high:{samples:4,ratio:1.5},mid:{samples:2,ratio:1.25},compact:{samples:0,ratio:1}};

/** 由 stage 的 frame.quality / frame.level 推出管线档位。 */
export function qualityFor(frame) {
  if(frame?.quality==='compact' || frame?.preference==='coarse') return 'compact';
  const level=frame?.preference==='auto'?frame.level??0:0;
  return level>=2?'mid':'high';
}

export function hd2dSupported(renderer) {
  const gl=renderer.getContext();
  return typeof WebGL2RenderingContext!=='undefined' && gl instanceof WebGL2RenderingContext &&
    !!renderer.extensions.has('EXT_color_buffer_float');
}

/**
 * @param {T.WebGLRenderer} renderer
 * @param {{quality?:'high'|'mid'|'compact'}} options
 */
export function createHD2D(renderer,{quality='high'}={}) {
  const supported=hd2dSupported(renderer);
  const spec=qualityLevels[quality]??qualityLevels.high;
  renderer.toneMapping=supported?T.NoToneMapping:T.ACESFilmicToneMapping;
  renderer.outputColorSpace=T.SRGBColorSpace;
  const quad=createQuad();
  const shared={
    tLinear:{value:null},tanHalf:{value:new T.Vector2(1,1)},resolution:{value:new T.Vector2(1,1)},
    camWorld:{value:new T.Matrix4()},far:{value:260},time:{value:0},
    lampPos:{value:Array.from({length:8},()=>new T.Vector4())},
    lampColor:{value:Array.from({length:8},()=>new T.Color(0,0,0))},
    sunDir:{value:new T.Vector3(0,1,0)},sunColor:{value:new T.Color(0,0,0)}
  };
  // 叠加层用 Group 而非 Scene：不触发场景级 onBeforeRender/onAfterRender，观测与调试拿到的仍是主场景。
  const layers={pools:new T.Group(),water:new T.Group(),fx:new T.Group()};
  for(const [name,s] of Object.entries(layers)) s.name='hd2d.'+name;
  const gtao=createGTAO(quality),dof=createDOF(quality),bloom=createBloom(quality),grade=createGrade();
  const linearMat=passMaterial(linearize,{tDepth:{value:null},near:{value:1},far:{value:260}});
  const composeMat=passMaterial(compose,{tColor:{value:null},tDepth:{value:null},tAO:{value:null}},
    {depthTest:true,depthWrite:true,depthFunc:T.AlwaysDepth});
  const fogUniforms={tLinear:shared.tLinear,tanHalf:shared.tanHalf,camWorld:shared.camWorld,far:shared.far,
    camPos:{value:new T.Vector3()},fogColor:{value:new T.Color()},sunDir:{value:new T.Vector3(0,1,0)},sunColor:{value:new T.Color()},
    density:{value:.022},falloff:{value:.3},baseY:{value:0},inscatter:{value:.35},start:{value:0}};
  const fogMat=passMaterial(fogFragment,fogUniforms,{transparent:true,blending:T.NormalBlending});
  let sceneRT,compRT,linearRT,postRT,width=0,height=0,look=lookFor({id:'cityNight'},{}),focus=null,lastSeconds=null;
  const stats={calls:0,triangles:0,passes:0};
  const v=new T.Vector3();

  function free() {
    for(const rt of [sceneRT,compRT,linearRT,postRT]) if(rt) {rt.depthTexture?.dispose();rt.dispose();}
    sceneRT=compRT=linearRT=postRT=null;
  }
  function resize(w,h,ratio=1) {
    renderer.setPixelRatio(ratio);
    renderer.setSize(w,h,false);
    const size=renderer.getDrawingBufferSize(new T.Vector2());
    if(!supported || (size.x===width && size.y===height && sceneRT)) return;
    width=size.x;height=size.y;
    free();
    sceneRT=target(width,height,{depth:true,samples:spec.samples,name:'hd2d.scene'});
    sceneRT.depthTexture=new T.DepthTexture(width,height,T.UnsignedIntType);
    compRT=target(width,height,{depth:true,name:'hd2d.comp'});
    compRT.depthTexture=new T.DepthTexture(width,height,T.UnsignedIntType);
    linearRT=target(width,height,{type:T.FloatType,format:T.RedFormat,filter:T.NearestFilter,name:'hd2d.linear'});
    postRT=target(width,height,{name:'hd2d.post'});
    shared.tLinear.value=linearRT.texture;
    shared.resolution.value.set(width,height);
    gtao.setSize(width,height);dof.setSize(width,height);bloom.setSize(width,height);
  }
  function setPreset(next) {look=next??look;}

  /**
   * @param {T.Scene} scene
   * @param {T.PerspectiveCamera} camera
   * @param {{seconds?:number,focus?:T.Vector3,sharp?:Array<{point:T.Vector3,height?:number}>,sun?:T.DirectionalLight,ground?:number,lamps?:T.PointLight[]}} frame
   */
  function render(scene,camera,frame={}) {
    const seconds=frame.seconds??0;
    // PBR 表面的湿润与积雪跟随当前 Look；只改共享 uniform，不触发重编译。
    setSurfaceWeather(look);
    const dt=lastSeconds==null?1/60:Math.min(.25,Math.max(0,seconds-lastSeconds));
    lastSeconds=seconds;
    if(!supported) {
      renderer.toneMappingExposure=look.exposure;
      renderer.setRenderTarget(null);
      renderer.render(scene,camera);
      stats.calls=renderer.info.render.calls;stats.triangles=renderer.info.render.triangles;stats.passes=1;
      return stats;
    }
    camera.updateMatrixWorld();
    tanHalf(camera,shared.tanHalf.value);
    shared.camWorld.value.copy(camera.matrixWorld);
    shared.far.value=camera.far;
    shared.time.value=seconds;
    // 最近 8 盏灯给水面倒影。
    const lamps=frame.lamps??[];
    shared.lampPos.value.forEach((p,i)=>{
      const l=lamps[i];
      if(l && l.intensity>0) {p.set(l.position.x,l.position.y,l.position.z,1);shared.lampColor.value[i].copy(l.color).multiplyScalar(l.intensity);}
      else {p.set(0,0,0,0);shared.lampColor.value[i].setRGB(0,0,0);}
    });
    if(frame.sun) {
      shared.sunDir.value.copy(frame.sun.position).sub(frame.sun.target.position).normalize();
      shared.sunColor.value.copy(frame.sun.color).multiplyScalar(frame.sun.intensity);
    }
    const autoClear=renderer.autoClear;
    let passes=0;
    // 1 场景
    renderer.autoClear=true;
    renderer.setRenderTarget(sceneRT);
    renderer.render(scene,camera);
    stats.calls=renderer.info.render.calls;stats.triangles=renderer.info.render.triangles;
    renderer.autoClear=false;
    // 2 线性视深
    linearMat.uniforms.tDepth.value=sceneRT.depthTexture;
    linearMat.uniforms.near.value=camera.near;linearMat.uniforms.far.value=camera.far;
    quad.render(renderer,linearMat,linearRT);
    // 3 GTAO → 4 合成
    const ao=gtao.render(renderer,quad,{linear:linearRT.texture,color:sceneRT.texture,tanHalf:shared.tanHalf.value,far:camera.far,settings:look.ao});
    composeMat.uniforms.tColor.value=sceneRT.texture;composeMat.uniforms.tDepth.value=sceneRT.depthTexture;composeMat.uniforms.tAO.value=ao;
    quad.render(renderer,composeMat,compRT);
    // 光池（超配额灯）
    renderer.setRenderTarget(compRT);
    if(layers.pools.children.length) {renderer.render(layers.pools,camera);passes++;}
    // 5 水面
    let water=false;
    for(const o of layers.water.children) if(o.visible) {water=true;break;}
    if(water) {
      renderer.render(layers.water,camera);
      linearMat.uniforms.tDepth.value=compRT.depthTexture;
      quad.render(renderer,linearMat,linearRT);
      passes+=2;
    }
    // 6 高度雾
    const fog=look.fog;
    if(fog.density>0) {
      fogUniforms.camPos.value.copy(camera.position);
      fogUniforms.fogColor.value.setRGB(...fog.color,T.SRGBColorSpace);
      fogUniforms.density.value=fog.density;fogUniforms.falloff.value=fog.falloff;
      fogUniforms.baseY.value=(frame.ground??0)-1.5+(fog.baseY??0);
      fogUniforms.inscatter.value=fog.inscatter??.35;
      fogUniforms.start.value=fog.start??camera.position.distanceTo(frame.focus??camera.position)*.7;
      if(frame.sun) {
        fogUniforms.sunDir.value.copy(frame.sun.position).sub(frame.sun.target.position).normalize();
        fogUniforms.sunColor.value.copy(frame.sun.color).multiplyScalar(Math.min(1,frame.sun.intensity)*.25);
      } else fogUniforms.sunColor.value.setRGB(0,0,0);
      quad.render(renderer,fogMat,compRT);
      passes++;
    }
    // 7 光柱与粒子
    renderer.setRenderTarget(compRT);
    if(layers.fx.children.length) {renderer.render(layers.fx,camera);passes++;}
    // 8 景深：焦点为主角脚点上方 0.9 m，0.2 s 平滑
    const at=frame.focus??v.set(0,0,0);
    v.copy(at).applyMatrix4(camera.matrixWorldInverse);
    const target=Math.max(camera.near,-v.z);
    // 0.2 s 平滑；首帧、减少动态、静帧重绘或跳变（换场景）时直接对焦。
    focus=focus==null||frame.reduced||!(dt>0)||Math.abs(target-focus)>6?target:focus+(target-focus)*(1-Math.exp(-dt/.2));
    const heroY=v.copy(at).project(camera).y*.5+.5;
    const sharp=[];
    for(const s of (frame.sharp??[]).slice(0,8)) {
      const a=v.copy(s.point).project(camera);
      const ax=a.x*.5+.5,ay=a.y*.5+.5;
      const b=v.copy(s.point);b.y+=s.height??1.4;b.project(camera);
      const ry=Math.max(.02,Math.abs(b.y*.5+.5-ay))*1.1;
      sharp.push(new T.Vector4(ax,ay+ry*.4,ry*.7*height/width,ry));
    }
    dof.render(renderer,quad,{color:compRT.texture,linear:linearRT.texture,focus,heroY,settings:look.dof,
      scale:height/1080,sharp,output:postRT,wide:!!frame.wide});
    // 9 辉光 → 10 调色输出
    const glow=bloom.render(renderer,quad,{color:postRT.texture,width,height,settings:look.bloom});
    grade.render(renderer,quad,{color:postRT.texture,bloom:glow,look,width,height,time:seconds});
    renderer.autoClear=autoClear;
    stats.passes=passes+8+bloom.levels*2;
    return stats;
  }
  function dispose() {
    free();
    gtao.dispose();dof.dispose();bloom.dispose();grade.dispose();
    linearMat.dispose();composeMat.dispose();fogMat.dispose();quad.dispose();
    for(const s of Object.values(layers)) s.clear();
    renderer.setRenderTarget(null);
  }
  return {supported,quality,shared,layers,stats,resize,render,setPreset,dispose,get look() {return look;}};
}
