// LIT-01 v1 · 每个材质可单独取用。颜色图 sRGB，配对数据图为线性 RGB。
export const forgeColors=Object.freeze({
  iron:['#242332','#39394a','#505163','#717888','#a0a8b4'],
  copper:['#4b2b2c','#844532','#b36c3b','#e3aa51','#f7d58b'],
  glass:['#283148','#394964','#627b96','#91b8cb','#c1d9de']
});
export const finish=Object.freeze({
  iron:{rough:[.86,.77,.69,.57,.43],metal:[.45,.56,.67,.76,.83]},
  copper:{rough:[.91,.75,.61,.49,.37],metal:[.29,.53,.72,.81,.88]},
  glass:{rough:[.41,.36,.29,.25,.18],metal:[0,0,0,0,0]}
});
export function newSurface(T,kind,[map,data]){
  const glass=kind==='glass';
  for(const tex of [map,data]){
    tex.colorSpace=tex===map?T.SRGBColorSpace:T.NoColorSpace;
    tex.magFilter=tex===map?T.NearestFilter:T.LinearFilter;
    tex.minFilter=T.LinearMipmapLinearFilter;
    tex.wrapS=tex.wrapT=T.RepeatWrapping;
    tex.anisotropy=4;tex.generateMipmaps=true;tex.needsUpdate=true;
  }
  // 玻璃在外壁、内壁和磨边间使用凸壳的正反两遍，内侧接缝藏在铅条内。
  return new T.MeshStandardMaterial({
    name:'LIT-01.v1/'+kind,map,roughness:1,roughnessMap:data,
    metalness:glass?0:1,metalnessMap:glass?null:data,bumpMap:data,bumpScale:glass?.0014:.0027,
    envMapIntensity:glass?.64:.79,vertexColors:false,
    transparent:glass,opacity:glass?.30:1,depthWrite:!glass,
    side:glass?T.DoubleSide:T.FrontSide,forceSinglePass:false
  });
}
export async function loadSurface(T,kind,loader=new T.TextureLoader()){
  if(!Object.hasOwn(forgeColors,kind))throw RangeError('iron / copper / glass');
  const pair=await Promise.all(['','-hrm'].map(tag=>loader.loadAsync(
    new URL('./maps/'+kind+tag+'.png',import.meta.url).href)));
  return newSurface(T,kind,pair);
}
export async function loadFinishes(T,loader=new T.TextureLoader()){
  const entries=await Promise.all(Object.keys(forgeColors).map(async k=>[k,await loadSurface(T,k,loader)]));
  return Object.fromEntries(entries);
}
export function disposeSurface(m){
  m.map.dispose();m.roughnessMap.dispose();m.dispose();
}
export function disposeFinishes(m){
  Object.values(m).forEach(disposeSurface);
}
