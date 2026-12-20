// B709 · Three.js r187。所有几何以窗台安装原点为准，+Z 看室外。
// const kit=await loadKit(THREE); const unit=assemble(kit,'01',{open:.75});
import {fixedCopies} from './source/repeat.mjs';
export {disposeCopies} from './source/repeat.mjs';
import {materials,loadMaterials} from './surfaces.mjs';
import {Carver,clamp,rad} from './source/carve.mjs';
import {opening,spec,specs} from './source/socket.mjs';
import diamond from './source/diamond.mjs';
import lancet from './source/lancet.mjs';
import louvre from './source/louvre.mjs';
import oriel from './source/oriel.mjs';
import florid from './source/florid.mjs';
import mill from './source/mill.mjs';
export {opening,specs,spec};
const programs={'01':diamond,'02':lancet,'04':louvre,'05':oriel,'03':florid,'06':mill};
const partName=(id,i)=>'WIN_'+id+(i<4?'A':'B')+'_'+(i%4+1);

export function makeKit(T,palette=materials(T)){
  const cache=new Map(),ghost=new Map();
  return {
    T,palette,cache,ghost,
    dispose(){
      const geos=new Set(),tex=new Set();
      for(const root of cache.values())root.traverse(o=>{if(o.isMesh)geos.add(o.geometry)});
      for(const g of geos)g.dispose();
      for(const m of [...Object.values(palette),...ghost.values()]){
        for(const item of [m.map,m.roughnessMap,m.bumpMap,m.metalnessMap])if(item)tex.add(item);
        m.dispose();
      }
      for(const t of tex)t.dispose();
      cache.clear();ghost.clear();
    }
  };
}
export async function loadKit(T,base,loader){return makeKit(T,await loadMaterials(T,base,loader))}

function prototype(kit,id,i,far){
  const name=partName(id,i),key=name+(far?'.far':'');
  if(!kit.cache.has(key)){
    const b=new Carver(kit.T,kit.palette,name,far);
    programs[id][i](b,spec(id));
    const root=b.finish();
    root.userData={...root.userData,id,slot:i,far,ports:opening(id)};
    kit.cache.set(key,root);
  }
  return kit.cache.get(key);
}
const defaults={open:1,left:null,right:null,vent:0,slats:.68,transmit:true,glass:true,cover:true,
  wear:true,fade:false,colors:{}};
const owner=new WeakMap();
function init(kit,root,opts){
  owner.set(root,kit);
  root.userData.state={...defaults,colors:{}};
  return setState(root,opts);
}
function factory(id,i){
  return (kit,opts={})=>init(kit,prototype(kit,id,i,!!opts.far).clone(true),opts);
}
export function assemble(kit,which,opts={}){
  const s=spec(which),id=s.id,far=!!opts.far;
  const root=new kit.T.Group();
  root.name='WIN-'+id;
  root.userData={id,ports:opening(id),far};
  for(let i=0;i<(opts.shellOnly?4:8);i++){
    const part=prototype(kit,id,i,far).clone(true);
    owner.set(part,kit);
    root.add(part);
  }
  return init(kit,root,opts);
}
export function repeat(kit,which,placements,opts={}){
  if(opts.fade)throw Error('淡出需使用独立装配件');
  return fixedCopies(kit.T,assemble(kit,which,opts),placements);
}
function getGhost(kit,source){
  if(!kit.ghost.has(source)){
    const m=source.clone();m.name=source.name+'.cutaway';m.transparent=true;m.depthWrite=false;
    m.opacity=source.transparent?.052:.115;
    kit.ghost.set(source,m);
  }
  return kit.ghost.get(source);
}
export function setState(root,changes={}){
  const kit=owner.get(root);if(!kit)throw Error('请用 assemble 或单件工厂创建实例');
  const st={...defaults,...root.userData.state};
  for(const k of Object.keys(defaults)){
    if(!Object.hasOwn(changes,k))continue;
    const v=changes[k];
    if(k==='colors')st.colors=v?{...st.colors,...v}:{};
    else if(typeof defaults[k]==='boolean')st[k]=!!v;
    else if(v===null&&(k==='left'||k==='right'))st[k]=null;
    else if(Number.isFinite(v))st[k]=clamp(v);
    else throw TypeError(k+' 需要有限数');
  }
  root.userData.state=st;
  root.traverse(o=>{
    if(o.userData.slot===5)o.visible=st.cover;
    const a=o.userData.action;
    if(a)switch(a.type){
      case 'swing':o.rotation[a.axis]=a.span*(st[a.side]??st.open);break;
      case 'vent':o.rotation.x=-a.span*st.vent;break;
      case 'louver':o.rotation.x=(a.max-(a.max-a.min)*st.slats)*rad;break;
      case 'tint':o.visible=st.colors[a.key]!==false;break;
      case 'hem':o.position.y=a.low+st.open*a.travel;break;
      case 'panel':o.scale.y=1-st.open*(1-a.min);break;
      case 'roll':o.rotation.x=a.span*st.open;break;
      case 'slat':o.visible=st.open<a.max;o.position.y=o.visible?a.y+a.h*st.open:2.112;break;
      case 'wear':o.visible=st.wear&&(o.name!=='ash.line'||st.glass);break;
    }
    if(!o.isMesh)return;
    const kind=o.userData.finish,glass=kind==='glass';
    const m=kit.palette[glass&&!st.transmit?'blocked':kind];
    o.material=st.fade?getGhost(kit,m):m;
    o.visible=!glass||st.glass;
    o.castShadow=!st.fade&&(!glass||!st.transmit);
  });
  root.updateMatrixWorld(true);
  return root;
}
export const WIN_01A_1=factory('01',0);
export const WIN_01A_2=factory('01',1);
export const WIN_01A_3=factory('01',2);
export const WIN_01A_4=factory('01',3);
export const WIN_01B_1=factory('01',4);
export const WIN_01B_2=factory('01',5);
export const WIN_01B_3=factory('01',6);
export const WIN_01B_4=factory('01',7);

export const WIN_02A_1=factory('02',0);
export const WIN_02A_2=factory('02',1);
export const WIN_02A_3=factory('02',2);
export const WIN_02A_4=factory('02',3);
export const WIN_02B_1=factory('02',4);
export const WIN_02B_2=factory('02',5);
export const WIN_02B_3=factory('02',6);
export const WIN_02B_4=factory('02',7);

export const WIN_04A_1=factory('04',0);
export const WIN_04A_2=factory('04',1);
export const WIN_04A_3=factory('04',2);
export const WIN_04A_4=factory('04',3);
export const WIN_04B_1=factory('04',4);
export const WIN_04B_2=factory('04',5);
export const WIN_04B_3=factory('04',6);
export const WIN_04B_4=factory('04',7);

export const WIN_05A_1=factory('05',0);
export const WIN_05A_2=factory('05',1);
export const WIN_05A_3=factory('05',2);
export const WIN_05A_4=factory('05',3);
export const WIN_05B_1=factory('05',4);
export const WIN_05B_2=factory('05',5);
export const WIN_05B_3=factory('05',6);
export const WIN_05B_4=factory('05',7);

export const WIN_03A_1=factory('03',0);
export const WIN_03A_2=factory('03',1);
export const WIN_03A_3=factory('03',2);
export const WIN_03A_4=factory('03',3);
export const WIN_03B_1=factory('03',4);
export const WIN_03B_2=factory('03',5);
export const WIN_03B_3=factory('03',6);
export const WIN_03B_4=factory('03',7);

export const WIN_06A_1=factory('06',0);
export const WIN_06A_2=factory('06',1);
export const WIN_06A_3=factory('06',2);
export const WIN_06A_4=factory('06',3);
export const WIN_06B_1=factory('06',4);
export const WIN_06B_2=factory('06',5);
export const WIN_06B_3=factory('06',6);
export const WIN_06B_4=factory('06',7);
