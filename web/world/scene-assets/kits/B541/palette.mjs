// B541  ·  图集分区以左上角为原点，色板从暗面到断口。
export const ramps = {
  cedar: ['#271c24','#43272a','#60372e','#794332','#85503b','#9b6349','#b38059','#cf9e6b','#e6bf8a','#ffda9e'],
  fired: ['#351f2a','#552a2a','#76312d','#8b3734','#a44234','#b9573b','#cd6f44','#e2905d','#f5b677','#ffd5a0'],
  shale: ['#1d2031','#302d39','#33364c','#404661','#4d5475','#616e93','#7688ac','#95acc4','#b0c2c9','#cbd5cd'],
  oak:   ['#2a1921','#3b2427','#50352d','#67382d','#794332','#905036','#a7603c','#b97244','#cb8951','#dea366','#edbc7e','#ffda9e'],
  stone: ['#302d39','#454353','#575462','#686573','#77798a','#9196a3','#aaa9ac','#beb9ae'],
  lead:  ['#201e2c','#302e3c','#404052','#505163','#686c7b','#808797','#a0acb5','#b8c5ca','#d0d9d7','#e1e1d6'],
  copper:['#271d2b','#3a2630','#573630','#744533','#955436','#b37643','#d29850','#e3aa51','#f4cb81','#ffe2a3'],
  iron:  ['#141520','#1f1e2b','#2c2935','#3b3947','#505163','#626677','#838697','#b6af9d','#d2ccba','#eee9d3']
}
export const width=1024, height=512
export const strips=['beam','board','split','heart','weather','tar','ridge','edge',
  'lead','bronze','iron','brass','ends','ashlar','felt','oxide']
export const zones = {}
for (const [r,name] of ['cedar','fired','shale'].entries())
  for(let i=0;i<16;i++) zones[name+i]=[64*i+12,r*80+12,40,56]
for (const [i,k] of strips.entries()){
  const x=i%4*256, y=240+Math.floor(i/4)*68
  if (k==='ends') {
    for(let j=0;j<4;j++) zones['end'+j]=[x+j*64+12,y+12,40,44]
  } else zones[k]=[x+16,y+12,224,44]
}
export async function loadRoofMaterial(T, base=new URL('./maps/',import.meta.url), loader=new T.TextureLoader()){
  const [map, data]=await Promise.all(['roofs','roofs-rgm'].map(n=>loader.loadAsync(new URL(n+'.png',base).href)))
  for (const tex of [map,data]){
    tex.colorSpace=tex===map ? T.SRGBColorSpace : T.NoColorSpace
    tex.magFilter=tex===map ? T.NearestFilter : T.LinearFilter
    tex.minFilter=T.LinearMipmapLinearFilter
    tex.generateMipmaps=true
    tex.anisotropy=4
    tex.needsUpdate=true
  }
  return new T.MeshStandardMaterial({name:'B541 / weathered roofs',vertexColors:true,map,
    bumpMap:data,bumpScale:.0022,roughness:1,roughnessMap:data,metalness:1,metalnessMap:data})
}
export function disposeRoofMaterial(m){
  m.map?.dispose()
  m.roughnessMap?.dispose()
  m.dispose()
}
