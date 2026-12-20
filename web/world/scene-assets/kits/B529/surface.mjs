// B529 · 内部材质表。前三组与末两行共用一对图集，切换构件无需切换材质。
export const CELL=128, PAD=16, PX=96, SIZE=1024;
export const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(x,b));
export const mix=(a,b,t)=>a+(b-a)*t;
export const lerp=(a,b,t)=>a.map((v,i)=>mix(v,b[i],t));
export const rgb=s=>s.replace('#','').match(/../g).map(n=>parseInt(n,16));
export function hash(...keys){
  let h=0x51faad6b;
  for(const k of keys)h=Math.imul((h^(k|0))>>>0,0x45d9f3b)^(h>>>16);
  h=Math.imul(h^(h>>>15),0x7feb352d);
  h=Math.imul(h^(h>>>13),0x846ca68b);
  return ((h^(h>>>16))>>>0)/4294967296;
}
export function rng(...keys){
  const k=hash(...keys)*4294967296;
  let i=0;
  return ()=>hash(k,++i);
}
export const types=Object.freeze({
  '02':{label:'粗砌石墙',face:0,foot:8,mortar:48,heart:51,cap:57,mark:60,
    shades:['#393445','#545163','#807988','#a69c99','#c3b6a0'],rough:[.98,.68,.88,.82,.72]},
  '05':{label:'红砖券墙',face:16,foot:24,mortar:49,heart:52,cap:58,mark:61,
    shades:['#4c3238','#783e38','#ad5641','#cf7852','#dc9d73'],rough:[.96,.72,.88,.82,.76]},
  '06':{label:'石灰岩墙',face:32,foot:40,mortar:50,heart:53,cap:59,mark:62,
    shades:['#726263','#9c8c7d','#c7b59b','#dbcdb1','#ebdfc5'],rough:[.99,.94,.89,.84,.76]}
});
export const trim={iron:54,copper:55,slate:56,gilt:63};
export function stoneMaterial(T,map,relief){
  for(const m of [map,relief]){
    m.name='B529/'+(m===map?'masonry':'masonry-rg');
    m.colorSpace=m===map?T.SRGBColorSpace:T.NoColorSpace;
    m.wrapS=m.wrapT=T.ClampToEdgeWrapping;
    m.magFilter=m===map?T.NearestFilter:T.LinearFilter;
    m.minFilter=T.LinearMipmapLinearFilter;
    m.generateMipmaps=true;
    m.anisotropy=4;
    m.needsUpdate=true;
  }
  return new T.MeshStandardMaterial({
    name:'B529/墙体',map,roughnessMap:relief,roughness:1,bumpMap:relief,
    bumpScale:.0038,metalness:0,vertexColors:true,envMapIntensity:.46
  });
}
export async function loadMasonry(T,loader=new T.TextureLoader()){
  return stoneMaterial(T,...await Promise.all(['masonry','masonry-rg'].map(f=>
    loader.loadAsync(new URL('./maps/'+f+'.png',import.meta.url).href))));
}
export function disposeMasonry(m){
  m.map?.dispose();m.roughnessMap?.dispose();m.dispose();
}
