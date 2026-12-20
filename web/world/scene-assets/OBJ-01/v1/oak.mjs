// OBJ-01 v1 · 油木材质。坐标以 PNG 左上角为原点，长度单位为纹素。
export const ramp = [
  '#2a1921','#3b2427','#50352d','#67382d','#794332','#905036',
  '#a7603c','#b97244','#cb8951','#dea366','#edbc7e','#ffda9e'
]
export const regions = {
  boards: [16,64,112,160].map(y => [16,y,192,24]),
  edge: [16,208,192,32],
  long: [240,16,256,96],
  endA: [240,144,96,96],
  endB: [368,144,96,96]
}
// u 从 0 到 1 顺纤维，v 从 0 到 1 横切纤维。边界取外缘，像素中心在半格处。
export function oakUV([x,y,w,h],u,v) {
  return [(x+u*w)/512,1-(y+v*h)/256]
}
export async function loadOak(T, base = new URL('./maps/',import.meta.url)) {
  const loader = new T.TextureLoader()
  const [map, roughnessMap] = await Promise.all(['oak.png','oak-rough.png'].map(
    file => loader.loadAsync(new URL(file,base).href)))
  map.colorSpace = T.SRGBColorSpace
  roughnessMap.colorSpace = T.NoColorSpace
  for (const tex of [map, roughnessMap]) {
    tex.magFilter = T.NearestFilter
    tex.minFilter = T.LinearMipmapLinearFilter
    tex.anisotropy = 4
    tex.generateMipmaps = true
  }
  return {
    map, roughnessMap,
    material(vertexColors=false) {
      return new T.MeshStandardMaterial({name:'OBJ-01/oiled-oak', map, roughnessMap,
        vertexColors, roughness:1, metalness:0})
    },
    dispose() { map.dispose(); roughnessMap.dispose() }
  }
}
