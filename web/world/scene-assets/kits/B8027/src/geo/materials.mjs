// 基于 WAY-01 v1 的 sRGB 色图、线性 RG 数据、4× 各向异性接口。
// 使用 Three.DataTexture，不依赖 DOM、PNG 解码器或文件系统。
import * as T from '/three.module.js';
import {family} from './strata.mjs';
import {mod} from './pixel.mjs';
import {tilePaint,regionPaint,clearSurfaces,period,worldUV} from './surface.mjs';
import {grainMap} from './brushes.mjs';
import {detailMap} from './mineral.mjs';
import {wallPaint as faultPaint} from './surface.mjs';
import {wallPaint as cliffPaint} from './wallpaint.mjs';
const wallPaint=f=>+f.no<=17?cliffPaint(f):faultPaint(f);
const data=new Map(),maps=new Map(),mats=new Map(),recipes=new Map();
function record(id,brush,params={}) {
  if(!recipes.has(id))recipes.set(id,{brush,...params});
  return id;
}
function register(){
  record('grain',()=>grainMap(family('15')),{scale:.0017});
  record('polish',null,{source:'grain',scale:.0011,roughness:.58});
  record('copper',null,{source:'grain',scale:.0021,roughness:.53,metalness:.67});
  record('ice.face',null,{source:'grain',scale:.001,roughness:.33,alpha:.62});
  record('resin',null,{source:'grain',scale:.0008,roughness:.41});
}
register();
export function stoneKey(zone,kind='tile',options={}){
  const f=family(zone),{variant=0,grid:coords,turn=0,arms:ways='NES'}=options;
  if(kind==='inlay')return record(f.key+'.inlay',()=>detailMap(f),{scale:.0032});
  if(kind==='bank')return record(f.key+'.bank',()=>wallPaint(f),{scale:.0055,wall:true});
  if(kind==='field'||coords&&kind==='tile')
    return record(f.key+'.field',()=>regionPaint(f),{scale:.0042});
  const lane=/^C[1-5]$/.test(kind);
  if(!lane&&kind!=='tile')throw Error('材质可取 tile、field、bank 或 C1 至 C5');
  if(!Number.isInteger(variant)||variant<0||variant>3)throw Error('variant 可取 0 至 3');
  const arms=kind==='C5'?[...'NESW'].filter(d=>ways.includes(d)).join(''):'NS';
  if(kind==='C5'&&(/[^NESW]/.test(ways)||arms.length<2))throw Error('岔路至少需要两个有效方向');
  let grid;
  if(coords!=null){
    if(!Array.isArray(coords)||![2,3].includes(coords.length)||!coords.every(Number.isSafeInteger)||!Number.isSafeInteger(turn))
      throw Error('着色格址取整数，方向使用整四分之一圈数');
    grid=[mod(coords[0],period),mod(coords[1],period),mod(coords[2]??turn,4)];
  }
  const name=f.key+'.'+kind+'.'+variant+(kind==='C5'?'.'+arms:'')+(grid?'.g'+grid.join(''):'');
  return record(name,()=>tilePaint(f,lane?kind:'A1',variant,lane?arms:'',grid),{clamp:true,scale:lane?.0034:.0042});
}
export const topUV=([x,y,z],grid)=>grid?worldUV(x+.5,z+.5,grid).map(t=>t/(period*48)):[x+.5,z+.5];
export function rawPaint(key) {
  const id=key.replace(/-rg$/,''),rec=recipes.get(id);
  if(!rec)throw Error('未登记的画笔 '+key+'，请先调用 stoneKey');
  const k=rec.source??id;
  if(!data.has(k))data.set(k,recipes.get(k).brush());
  return data.get(k)[id===key?'p':'rg'];
}
export function texture(key) {
  if(maps.has(key))return maps.get(key);
  const linear=key.endsWith('-rg'),rec=recipes.get(key.replace(/-rg$/,''));
  const {w,h,data}=rawPaint(key);
  const map=new T.DataTexture(data,w,h,T.RGBAFormat,T.UnsignedByteType);
  map.name=key;
  map.colorSpace=linear?T.NoColorSpace:T.SRGBColorSpace;
  map.wrapS=rec.clamp?T.ClampToEdgeWrapping:T.RepeatWrapping;
  map.wrapT=rec.clamp||rec.wall?T.ClampToEdgeWrapping:T.RepeatWrapping;
  map.generateMipmaps=true;
  map.magFilter=linear?T.LinearFilter:T.NearestFilter;
  map.minFilter=T.LinearMipmapLinearFilter;map.anisotropy=4;
  map.needsUpdate=true;
  maps.set(key,map);
  return map;
}
export function material(id){
  if(mats.has(id))return mats.get(id);
  const rec=recipes.get(id);
  if(!rec)throw Error('请先调用 stoneKey 或 terrainMaterial '+id);
  const name=rec.source??id,rg=texture(name+'-rg');
  const m=new T.MeshStandardMaterial({
    name:id,map:texture(name),bumpMap:rg,bumpScale:rec.scale,roughnessMap:rg,
    roughness:rec.roughness??1,metalness:rec.metalness??0,transparent:rec.alpha!=null,opacity:rec.alpha??1,depthWrite:!rec.alpha,vertexColors:true,
    side:T.DoubleSide,shadowSide:T.DoubleSide,envMapIntensity:.52
  });
  m.forceSinglePass=true;
  mats.set(id,m);return m;
}
export const terrainMaterial=(zone,kind,options)=>material(stoneKey(zone,kind,options));
export const usedPaints=()=>[...maps.keys()].sort();
export function disposePaints(){
  for(const m of mats.values())m.dispose();
  for(const t of maps.values())t.dispose();
  mats.clear();maps.clear();data.clear();recipes.clear();clearSurfaces();register();
}
