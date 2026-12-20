// LIT-01 / v1 · 场景设备 lamps → light。外部传入与现场同一个 THREE。
import {loadFinishes,disposeFinishes} from './metal.mjs';
import {Smith} from './workshop.mjs';
import {pedestal} from './pedestal.mjs';
import {focus,ports,drill} from './astrolabe.mjs';
import {cage,canopy,glazing,pane} from './lantern.mjs';
import {distant} from './distant.mjs';
import {burner,filament} from './wick.mjs';

export {loadSurface,disposeSurface,forgeColors,finish} from './metal.mjs';
export {focus,ports,pane};

export const sockets=Object.freeze({id:'lamps',benefit:'light',foot:[0,0,0],
  front:[0,0,1],focus,cell:[1,1]});
const lamps=new WeakMap();

// 玻璃亮态的纵向散射带。只调节灯芯周围的暖色，暗态材料不含此图。
function diffusion(T,surface){
  const data=new Uint8Array(48*4);
  for(let j=0;j<48;j++){
    const y=(j+.5)/48;
    const v=Math.exp(-(((y-.43)/.29)**2));
    const t=Math.round(255*Math.round(12*v)/12);
    data.set([t,t,t,255],j*4);
  }
  const tex=new T.DataTexture(data,1,48);
  tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearFilter;
  tex.channel=1;tex.needsUpdate=true;
  const glass=surface.clone();
  glass.name='LIT-01.v1/warm-pane';glass.opacity=.21;
  glass.emissiveMap=tex;glass.emissive.setRGB(1.95,.33,.019);
  return glass;
}
const parts=[
  ['base',[pedestal]],['rim',[drill]],['frame',[cage,canopy]],
  ['glass',[glazing]],['socket',[burner]],['wick',[filament]]
];

// 一个库对多个实例。铁、铜、厚玻璃、明芯、暗芯与全部几何只创建一次。
export async function prepareLamp(T,loader=new T.TextureLoader()){
  const m=await loadFinishes(T,loader);
  for(const surface of Object.values(m))surface.vertexColors=true;
  const bright=new T.MeshBasicMaterial({name:'LIT-01.v1/bright',vertexColors:true,toneMapped:false});
  const dark=new T.MeshStandardMaterial({name:'LIT-01.v1/char',vertexColors:true,
    color:0x332933,roughness:.94,metalness:.01});
  const master=new T.Group();master.name='LIT-01.引路灯';
  for(const [name,builders] of parts){
    const s=new Smith(T);
    for(const draw of builders)draw(s);
    master.add(s.group(name,{...m,wick:dark}));
  }
  const warm=diffusion(T,m.glass);
  const g=master.getObjectByName('glass/glass').geometry;
  const uv1=new Float32Array(g.attributes.position.count*2);
  for(let j=0;j<uv1.length/2;j++){
    uv1[2*j]=.5;
    uv1[2*j+1]=(g.attributes.position.getY(j)-pane.foot)/(pane.apex-pane.foot);
  }
  g.setAttribute('uv1',new T.BufferAttribute(uv1,2));
  let reduced;
  const ghost=new Map();
  return {master,materials:m,bright,dark,warm,
    far:()=>reduced??=distant(T,master,m),
    faded(original){
      if(!ghost.has(original)){
        const copy=original.clone();
        copy.name=original.name+'/cutaway';copy.transparent=true;
        copy.opacity=original.opacity*.115;copy.depthWrite=false;
        ghost.set(original,copy);
      }
      return ghost.get(original);
    },
    dispose(){
      for(const copy of ghost.values())copy.dispose();
      ghost.clear();
      reduced?.getObjectByName('fixed').traverse(o=>o.geometry?.dispose());
      master.traverse(o=>o.geometry?.dispose());
      disposeFinishes(m);dark.dispose();bright.dispose();warm.emissiveMap.dispose();warm.dispose();
    }
  };
}

// 可选的现场演示照明，无照度判定。主线若已有点光，保留默认值，不叠加。
function attachLights(T,anchor,{point=0,project=0,distance=6}){
  const lights=new T.Group();
  lights.name='illumination';anchor.add(lights);
  if(point>0){
    const lamp=new T.PointLight(0xffb25b,point,distance,1.6);
    lamp.name='warm';lights.add(lamp);
  }
  if(project>0){
    // 单独验证透孔投影。关闭逆平方衰减，防止近处铜盘过曝。
    const beam=new T.SpotLight(0xfff4db,project,3.5,.782,.048,0);
    beam.name='apertures';beam.position.set(0,0,0);beam.castShadow=true;
    beam.shadow.mapSize.set(1024,1024);
    Object.assign(beam.shadow.camera,{near:.08,far:3.5});
    beam.shadow.camera.updateProjectionMatrix();
    beam.shadow.bias=-.00008;beam.shadow.normalBias=.0005;beam.shadow.radius=1;
    beam.target.position.set(0,-focus[1],0);
    lights.add(beam,beam.target);
  }
  return lights;
}
export function createLamp(T,library,{active=false,point=0,project=0,distance=6,far=false}={}){
  const root=(far?library.far():library.master).clone(true);
  const anchor=new T.Group();anchor.name='focus';anchor.position.set(...focus);
  root.add(anchor);
  const lighting=attachLights(T,anchor,{point,project,distance});
  const wick=root.getObjectByName('wick/wick');
  const glass=root.getObjectByName('glass/glass');
  const solid=new Map();
  root.traverse(o=>{if(o.isMesh&&o!==glass&&o!==wick)solid.set(o,o.material);});
  lamps.set(root,{library,lighting,wick,glass,solid});
  root.userData.device={...sockets};root.userData.cutaway=false;
  setActive(root,active);
  return root;
}
function updateAppearance(root,state){
  const {library,wick,glass,solid}=state;
  const {active,cutaway}=root.userData;
  const show=m=>cutaway?library.faded(m):m;
  wick.material=show(active?library.bright:library.dark);
  glass.material=show(active?library.warm:library.materials.glass);
  for(const [o,m] of solid)o.material=show(m);
}
// 相机遮挡只影响此实例的外观，保留现场的灯光、遮光轮廓与焦点。
export function setCutaway(root,enabled){
  const state=lamps.get(root);
  if(!state||typeof enabled!=='boolean')throw TypeError('需要灯根和布尔值');
  root.userData.cutaway=enabled;updateAppearance(root,state);
  return root;
}
export function setActive(root,active){
  if(typeof active!=='boolean')throw TypeError('请传入现场确认的布尔状态');
  const state=lamps.get(root);
  if(!state)throw Error('需要 createLamp 创建的独立根节点');
  root.userData.active=active;
  updateAppearance(root,state);
  state.lighting.visible=active;
  state.lighting.traverse(o=>{if(o.isLight)o.visible=active;});
  return root;
}
export function removeLamp(root){
  const state=lamps.get(root);
  if(!state)return;
  setActive(root,false);
  state.lighting.traverse(o=>{if(o.isLight)o.dispose();});
  root.removeFromParent();lamps.delete(root);
}
