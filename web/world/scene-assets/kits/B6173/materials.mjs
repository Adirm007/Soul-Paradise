import * as T from '/three.module.js';
import {atlas} from './tiles.mjs';
export {atlas};
export const files=['facade.png','finish.png'];
const opaque=new T.MeshStandardMaterial({vertexColors:true,roughness:1,side:T.DoubleSide,envMapIntensity:.76});
const surface=(name,params={})=>Object.assign(opaque.clone(),{name:'B6173/'+name},params);
const pane=(name,opacity,roughness)=>surface(name,{opacity,roughness,transparent:true,depthWrite:false,forceSinglePass:false});
export const materials={
  main:surface('实面'),needle:surface('松针',{alphaTest:.39}),
  glass:pane('厚玻璃',.34,.92),frost:pane('磨砂玻璃',.64,2.8),
  water:pane('水',.71,1),oil:pane('油迹',.68,.42),
  light:surface('点燃的灯芯',{emissive:new T.Color(0xff8b31),emissiveIntensity:1.55})
};
let ready;
export function bindTextures([map,data]){
  for(const t of [map,data]){
    t.colorSpace=t===map?T.SRGBColorSpace:T.NoColorSpace;
    t.magFilter=t===map?T.NearestFilter:T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;
    t.wrapS=t.wrapT=T.ClampToEdgeWrapping;t.generateMipmaps=true;t.anisotropy=4;t.needsUpdate=true;
  }
  for(const m of Object.values(materials))Object.assign(m,{map,roughnessMap:data,metalnessMap:data,metalness:1,needsUpdate:true});
  return materials;
}
export function prepare(loader=new T.TextureLoader()){
  return ready??=Promise.all(files.map(f=>loader.loadAsync(new URL('./textures/'+f,import.meta.url).href)))
    .then(bindTextures).catch(e=>{ready=undefined;throw e});
}
export function disposeMaterials(){
  materials.main.map?.dispose();materials.main.roughnessMap?.dispose();
  for(const m of Object.values(materials)){m.map=m.roughnessMap=m.metalnessMap=null;m.dispose()}
  ready=undefined;
}
export function tile(id){
  const t=atlas.regions[id];
  if(!t)throw Error('找不到纹理 '+id);
  return t;
}
export function uv(id,u,v){
  const t=tile(id);return [(t.x+t.w*u)/atlas.w,1-(t.y+t.h*v)/atlas.h];
}
