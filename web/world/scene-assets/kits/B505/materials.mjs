import * as T from '/three.module.js';
import {atlas} from './tiles.mjs';

let ready;
const main=new T.MeshStandardMaterial({name:'B505 · 木石、纤维与五金',vertexColors:true,roughness:1,metalness:0,side:T.DoubleSide});
const thin=main.clone(),trace=main.clone(),drops=main.clone();
Object.assign(thin,{name:'B505 · 湿布',transparent:true,depthWrite:false,forceSinglePass:true});
Object.assign(drops,{name:'B505 · 水滴',transparent:true,opacity:.59,roughness:.19,depthWrite:false,forceSinglePass:true});
Object.assign(trace,{name:'B505 · 附面',transparent:true,side:T.FrontSide,depthWrite:false,roughness:.95,
  polygonOffset:true,polygonOffsetFactor:-.5,polygonOffsetUnits:-1});
export const materials={main,thin,trace,drops};
export const files=['market.png','finish.png','traces.png'];

export function bindTextures(textures){
  const [body,data,marks]=textures;
  for(const tex of textures){
    tex.colorSpace=tex===data?T.NoColorSpace:T.SRGBColorSpace;
    tex.wrapS=tex.wrapT=T.ClampToEdgeWrapping;
    tex.magFilter=T.NearestFilter;
    tex.minFilter=T.LinearMipmapLinearFilter;
    tex.anisotropy=4;
    tex.generateMipmaps=true;
    tex.needsUpdate=true;
  }
  for(const m of [main,thin,drops]){
    Object.assign(m,{map:body,metalnessMap:data,roughnessMap:data,metalness:1,needsUpdate:true});
  }
  trace.map=marks;trace.needsUpdate=true;
  return materials;
}
// 浏览器在载入阶段调用一次，可跨场景共用。根据模块地址解析，不依赖网页入口。
export function prepare(loader=new T.TextureLoader()){
  return ready??=Promise.all(files.map(k=>loader.loadAsync(new URL('./textures/'+k,import.meta.url).href)))
    .then(bindTextures).catch(err=>{ready=undefined;throw err});
}
export function disposeMaterials(){
  const maps=new Set();
  for(const m of Object.values(materials)){
    if(m.map)maps.add(m.map);
    if(m.roughnessMap)maps.add(m.roughnessMap);
    m.map=m.roughnessMap=m.metalnessMap=null;m.metalness=0;
    m.dispose();
  }
  for(const t of maps)t.dispose();
  ready=undefined;
}
export function tile(id){
  const sheet=atlas.overlay.regions[id]?atlas.overlay:atlas.body;
  const r=sheet.regions[id];
  if(!r)throw Error('未知用料 '+id);
  return {...r,width:sheet.w,height:sheet.h};
}
export function uv(id,u,v){
  const t=tile(id);
  return [(t.x+u*t.w)/t.width,1-(t.y+v*t.h)/t.height];
}
export {atlas};
