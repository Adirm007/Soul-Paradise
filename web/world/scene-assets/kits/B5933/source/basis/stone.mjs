// WAY-01 / v1 · 其他砖、墙、岩块可只导入此模块和 rock*.png，传入项目的 THREE。
export const strata=Object.freeze({
  mortar:'#302d39', wet:'#454353', shade:'#575462', body:'#686573',
  cold:'#77798a', cleft:'#9196a3', worn:'#aaa9ac', salt:'#beb9ae'
});
export const swatches=Object.freeze([
  ['缝底',strata.mortar,.99],['暗层',strata.shade,.93],
  ['中灰',strata.body,.86],['亮层',strata.cleft,.75],['磨面',strata.worn,.51]
]);
export function sample(T,pair,kind='rock'){
  const [map,data]=pair;
  for (const tex of pair) {
    tex.magFilter=tex===map?T.NearestFilter:T.LinearFilter;
    tex.minFilter=T.LinearMipmapLinearFilter;
    tex.anisotropy=4;
    tex.generateMipmaps=true;
    tex.wrapS=tex.wrapT=kind==='rock'?T.RepeatWrapping:T.ClampToEdgeWrapping;
    tex.colorSpace=tex===map?T.SRGBColorSpace:T.NoColorSpace;
    tex.needsUpdate=true;
  }
  return new T.MeshStandardMaterial({name:'WAY-01.v1/'+kind,map,
    roughnessMap:data,roughness:1,bumpMap:data,bumpScale:kind==='rock'?.0038:.0024,
    metalness:0,envMapIntensity:.52,vertexColors:kind==='setts'});
}
export async function loadStone(T,kind='rock',loader=new T.TextureLoader()){
  if(kind!=='rock'&&kind!=='setts') throw RangeError('rock / setts');
  const pair=await Promise.all(['','-rg'].map(s=>loader.loadAsync(new URL(
    './maps/'+kind+s+'.png',import.meta.url).href)));
  return sample(T,pair,kind);
}
export function disposeStone(material){
  material.map?.dispose();
  material.roughnessMap?.dispose();
  material.dispose();
}
