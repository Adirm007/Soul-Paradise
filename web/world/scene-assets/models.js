import * as T from '../three.module.js';
import {GLTFLoader} from '../hd2d/vendor/GLTFLoader.js';
import {setWaterTextures} from '../hd2d/water.js';
import {cityMaterials,hd2dMaterial,disposeCityMaterial} from './city-kit-base.js';

export const extras=Object.freeze({
  cobble:'wetCobble',terracotta:'tile',herringbone:'wood',checkerMarble:'marble',
  wainscot:'darkWood',wallpaper:'plaster',carpet:'velvet',shoji:'paper',grass:'moss',
  mudShingle:'mud',snowSpring:'snow',slagSeam:'cinder',rootLoam:'moss',glacier:'ice',
  ochreCliff:'sandstone',fenMud:'mud',tidalSand:'sandstone',lavaGlass:'obsidian',
  pilgrimSlab:'weatheredStone',reedRoof:'thatch',kilnTile:'tile',splitLog:'bark',
  driftSnow:'snow',laneAlden:'stone',laneAshport:'wetCobble',laneVelk:'granite',
  laneKalmor:'basalt',laneSylvane:'wood',laneBlackwell:'slate',laneMornhall:'granite',
  laneYoimi:'stone',
  // 保留直接回退键，二级材质缺图时优先使用最近的完整贴图组。
  retainAshlar:'stone',copingStone:'marble',stairNosing:'stone',mossJoint:'moss',
  wetLine:'wetCobble',saltCrust:'sandstone',sootStreak:'soot',snowSlush:'snow',
  strataRock:'granite',lichenRock:'weatheredStone',riverPebble:'cobble',tidalWet:'tidalSand',
  iceCrack:'ice',sandRipple:'sandstone',rootBark:'bark',slateRoof:'slate',
  clayRoofTile:'terracotta',cedarShingle:'cedarWood',zincRoof:'iron',plasterLime:'plaster',
  timberFrame:'darkWood',boardwalk:'wood',washiPanel:'shoji',lacquerRed:'lacquer',
  verdigrisCopper:'copperPatina',castIron:'iron',rivetSteel:'iron',copperPipe:'copper',
  frostedGlass:'glass',stainedAmber:'stainedGlass',parquet:'herringbone',terrazzo:'tile',
  ceramicTile:'tile',glazedTile:'kilnTile',tatami:'shoji',felt:'velvet',leather:'velvet',
  brocade:'velvet',linen:'paper',bookSpines:'parchment',canvas:'paper',ropeHemp:'thatch',rattan:'bamboo',
  aldenLoessWall:'sandstone',aldenPlinth:'stone',aldenRoofOchre:'terracotta',aldenFloorSun:'marble',
  ashportTarGranite:'granite',ashportBarnacle:'tidalSand',ashportRoofZinc:'iron',ashportFloorDeck:'wood',
  velkIceBrick:'ice',velkRedLacquer:'lacquer',velkRoofSnow:'snowRoof',velkFloorGrate:'iron',
  kalmorBasaltCol:'basalt',kalmorSlagFoot:'cinder',kalmorRoofIron:'rust',kalmorFloorPlate:'iron',
  sylvaneCarvedCedar:'cedarWood',sylvaneMossFoot:'moss',sylvaneRoofBark:'bark',sylvaneFloorRing:'wood',
  blackwellShale:'slate',blackwellDampFoot:'wetCobble',blackwellRoofSlate:'slate',blackwellFloorCheck:'checkerMarble',
  mornhallCutRock:'granite',mornhallOreVein:'obsidian',mornhallRoofCage:'iron',mornhallFloorShale:'slate',
  yoimiIshigaki:'granite',yoimiBlackTile:'slate',yoimiRedBrick:'brick',yoimiFloorTatamiEdge:'shoji'
});
// 首次加载前程序化图元也需要同一条链的终点。不要在模块初始化时读取循环导入的 cityMaterials。
const chains=new Map();
for(const kind of Object.keys(extras)) {
  const chain=[];
  for(let key=kind;Object.hasOwn(extras,key);key=extras[key]) {
    if(chain.includes(extras[key])) throw Error('材质回退成环 '+kind);
    chain.push(extras[key]);
  }
  chains.set(kind,chain);
}
export function baseMaterial(kind) {return chains.get(kind)?.at(-1)??kind;}
const warnings=new Set(),instances=new WeakMap(),materials=new Map();
let active,pending,revision=0;
export function kitRevision() {return revision;}
function warn(key,error) {
  if(lifetime.signal.aborted || error?.name==='AbortError' || warnings.has(key)) return;
  warnings.add(key);
  console.warn('HD-2D 套件采用回退',key,error);
}

// 五套清单、GLB 和每个贴图通道共用三个 HTTP 名额，给交互和模块加载留出连接。
// 收完响应体才交棒。校验、解码和卡包读盘均不占用名额。
const lifetime=new AbortController(),waiting=[];
let requests=0;
globalThis.addEventListener?.('pagehide',event=>{
  if(!event.persisted) lifetime.abort();
});
async function download(path) {
  if(requests<3) requests++;
  else await new Promise(resolve=>waiting.push(resolve));
  try {
    const {signal}=lifetime;
    signal.throwIfAborted();
    const response=await fetch(new URL('./'+path,import.meta.url),{
      mode:'same-origin',redirect:'error',priority:'low',signal
    });
    if(!response.ok) {
      await response.body?.cancel();
      throw Error(path+' HTTP '+response.status);
    }
    return await response.arrayBuffer();
  } finally {
    if(waiting.length) waiting.shift()();
    else requests--;
  }
}

// 只接受本地清单里的相对文件名。srcdoc 从包读，不会因资源缺失切回 fetch。
async function read(path,expected) {
  if(!/^(?:textures|models)\/(?:[\w-]+(?:\.[\w-]+)*\/)*(?:manifest\.json|[\w-]+(?:\.[\w-]+)*\.(?:png|glb))$/.test(path))
    throw Error('套件路径不符 '+path);
  const card=globalThis.__soulMap;
  if(card) return card.resource('/scene-assets/'+path,expected);
  const data=await download(path);
  if(path.endsWith('/manifest.json')) return JSON.parse(new TextDecoder().decode(data));
  if(expected) {
    const digest=await crypto.subtle.digest('SHA-256',data);
    if(Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('')!==expected)
      throw Error('SHA-256 不符 '+path);
  }
  return data;
}

async function bitmap(file,sha256,srgb,tileMeters) {
  const data=await read('textures/'+file,sha256);
  const blob=new Blob([data],{type:'image/png'});
  let image;
  if(typeof createImageBitmap==='function') {
    image=await createImageBitmap(blob,{premultiplyAlpha:'none',colorSpaceConversion:'none'});
  } else {
    const url=URL.createObjectURL(blob);
    try {image=new Image();image.src=url;await image.decode();}
    finally {URL.revokeObjectURL(url);}
  }
  const slot={image,file,srgb,tileMeters,refs:0,retired:false};
  try {globalThis.trackPng?.(image,file);}
  catch(error) {closeBitmap(slot);throw error;}
  return slot;
}

class PngSourceError extends Error {
  constructor(slot,action) {
    const {file,image,refs,retired}=slot;
    super('PNG '+action+'异常 '+file+' '+image.width+'×'+image.height+
      ' refs='+refs+' retired='+retired+' revision='+revision);
    this.name='PngSourceError';
  }
}
function checkedImage(slot,action) {
  const {image}=slot;
  if(slot.retired || !(image.width>0 && image.height>0)) throw new PngSourceError(slot,action);
  return image;
}
function closeBitmap(slot) {
  if(slot.refs!==0) throw new PngSourceError(slot,'关闭');
  slot.retired=true;
  slot.image.close?.();
}

function takeTexture(slot) {
  const image=checkedImage(slot,'借用');
  if(!slot.refs) {
    const t=new T.Texture(image);
    // Three 上传前经 texture.image 读取 source.data，克隆纹理也共用这份图源。
    Object.defineProperty(t.source,'data',{get:()=>checkedImage(slot,'上传')});
    t.name=slot.file;
    t.flipY=false;
    if(slot.srgb) t.colorSpace=T.SRGBColorSpace;
    t.wrapS=t.wrapT=T.RepeatWrapping;
    t.repeat.setScalar(8/slot.tileMeters);
    t.magFilter=T.NearestFilter;
    t.minFilter=T.LinearMipmapLinearFilter;
    t.anisotropy=4;
    t.generateMipmaps=true;
    t.needsUpdate=true;
    slot.texture=t;
  }
  slot.refs++;
  return slot.texture;
}
function dropTexture(slot) {
  if(slot.refs<=0) throw new PngSourceError(slot,'归还');
  if(--slot.refs===0) {
    slot.texture.dispose();
    slot.texture=null;
    if(slot.retired) closeBitmap(slot);
  }
}

// 城镇溪流只借水面的两张共享图。独立于整城套件，切出野地时不借用将被归还的图源。
export async function loadStreamMaps() {
  const {shared}=await read('textures/manifest.json');
  const results=await Promise.allSettled(['waterNormal','waterFoam'].map(async key=>{
    const {file,sha256,tileMeters}=shared[key];
    return bitmap(file,sha256,false,tileMeters);
  }));
  const slots=results.filter(r=>r.status==='fulfilled').map(r=>r.value);
  function release() {
    for(const slot of slots) {
      slot.retired=true;
      if(slot.refs) dropTexture(slot);
      else closeBitmap(slot);
    }
    slots.length=0;
  }
  try {
    const failed=results.find(r=>r.status==='rejected');
    if(failed) throw failed.reason;
    return {maps:{normal:takeTexture(slots[0]),foam:takeTexture(slots[1])},release};
  } catch(error) {
    release();
    throw error;
  }
}

// 水体由管线使用，不依赖某一种墙面材质的生命周期。
export function sharedTexture(name) {
  const slot=active?.shared.get(name);
  if(!slot) return null;
  if(!active.pins.has(slot)) {
    takeTexture(slot);
    active.pins.add(slot);
  }
  return slot.texture;
}
export function acquireSurface(kind,{albedoOnly=false}={}) {
  const row=active?.textures.get(kind)??active?.fallbacks.get(kind);
  if(!row) return null;
  const slots=new Set(),shared={},maps={};
  function get(slot) {
    if(!slot) return null;
    if(slots.has(slot)) return slot.texture;
    const texture=takeTexture(slot);
    slots.add(slot);
    return texture;
  }
  function release() {
    for(const slot of slots) dropTexture(slot);
    slots.clear();
  }
  try {
    // 地表混色的辅层只采样底色。整组借用会让上一区的法线、ORM 在离场后仍有引用。
    if(albedoOnly) maps.albedo=get(row.slots.albedo);
    else {
      for(const [key,slot] of Object.entries(row.slots)) maps[key]=get(slot);
      for(const key of ['macro','grime','puddle']) shared[key]=get(active.shared.get(key));
      shared.snow=get(active.textures.get('snow')?.slots.albedo);
    }
    return {spec:row.spec,shared,maps,release};
  } catch(error) {
    release();
    throw error;
  }
}

async function textures(catalog,manifest) {
  const all={...manifest.materials,...manifest.extras};
  const jobs=[];
  for(const [key,spec] of Object.entries(manifest.shared??{})) jobs.push(async()=>{
    catalog.shared.set(key,await bitmap(spec.file,spec.sha256,false,spec.tileMeters??4));
  });
  for(const [kind,spec] of Object.entries(all)) {
    if(!cityMaterials.includes(kind) && !Object.hasOwn(extras,kind)) continue;
    jobs.push(async()=>{
      // 任一通道损坏时整组回退，已经解码成功的兄弟通道也要关闭。
      const names=['albedo','normal','orm'];
      if(spec.emissive) names.push('emissive');
      const result=await Promise.allSettled(names.map(key=>bitmap(spec[key],spec.sha256?.[key],
        key==='albedo'||key==='emissive',spec.tileMeters??4)));
      const failed=result.find(r=>r.status==='rejected');
      if(failed) {
        for(const r of result) if(r.status==='fulfilled') closeBitmap(r.value);
        warn(kind,failed.reason);
        return;
      }
      catalog.textures.set(kind,{spec,slots:Object.fromEntries(names.map((key,i)=>[key,result[i].value]))});
    });
  }
  await run(jobs,'textures');
  // 所有解码完成后才选取回退，避免依赖下载顺序。别名只借用通道，不重复持有或释放位图。
  for(const [kind,chain] of chains) {
    if(catalog.textures.has(kind)) continue;
    const source=chain.find(key=>catalog.textures.has(key));
    if(!source) continue;
    const {spec,slots}=catalog.textures.get(source);
    const {finish=spec.finish,transparent=false}=all[kind]??{};
    catalog.fallbacks.set(kind,{slots,spec:{...spec,finish,transparent}});
  }
}

// 在 GLTFLoader 解析前拒绝所有外部缓冲区和嵌图。套件只有几何与裸材质名。
const manager=new T.LoadingManager();
manager.setURLModifier(()=>{throw Error('套件不允许外部资源');});
const parser=new GLTFLoader(manager);
async function parseModel(file,sha) {
  const data=await read(file,sha);
  const view=new DataView(data);
  if(view.getUint32(0,true)!==0x46546c67 || view.getUint32(16,true)!==0x4e4f534a) throw Error('无效 GLB '+file);
  const json=JSON.parse(new TextDecoder().decode(new Uint8Array(data,20,view.getUint32(12,true))));
  if(json.images?.length || json.buffers?.some(b=>b.uri!=null)) throw Error('套件应自包含 '+file);
  const {scene}=await parser.parseAsync(data,'');
  const slots=[],source=new Set();
  scene.updateMatrixWorld();
  scene.traverse(mesh=>{
    if(!mesh.isMesh) return;
    const {material,geometry}=mesh;
    source.add(material);
    if(!geometry.boundingBox) geometry.computeBoundingBox();
    const {min,max}=geometry.boundingBox;
    const bands=new Float32Array(geometry.attributes.position.count*2);
    for(let i=0;i<bands.length;i+=2) {bands[i]=min.y;bands[i+1]=max.y;}
    geometry.setAttribute('hdBands',new T.BufferAttribute(bands,2));
    slots.push({kind:material.name,geometry,double:material.side===T.DoubleSide,matrix:mesh.matrixWorld.clone()});
  });
  for(const mat of source) mat.dispose();
  if(!slots.length || slots.some(s=>!cityMaterials.includes(s.kind) && !Object.hasOwn(extras,s.kind))) {
    for(const g of new Set(slots.map(s=>s.geometry))) g.dispose();
    throw Error('模型缺网格或材质名无效 '+file);
  }
  return {slots,refs:0};
}

async function models(catalog,manifest,kit) {
  const jobs=[];
  for(const [id,spec] of Object.entries(manifest.assets)) {
    if(!id.startsWith(kit+'.')) continue;
    const asset={id,spec,levels:[]};
    for(const [lod,entry] of [spec,spec.lod1].entries()) if(entry) jobs.push(async()=>{
      const file=typeof entry==='string'?entry:entry.file;
      const sha=lod===0?spec.sha256:entry.sha256??spec.lod1Sha256;
      asset.levels[lod]=await parseModel('models/'+kit+'/'+file,sha);
      catalog.assets.set(id,asset);
    });
  }
  await run(jobs,kit);
}

// 控制并发解码量，五个清单并行，单个坏文件不阻塞其余套件。
async function run(jobs,kit) {
  let index=0;
  await Promise.all(Array.from({length:Math.min(4,jobs.length)},async()=>{
    while(index<jobs.length && !lifetime.signal.aborted) {
      const at=index++;
      try {await jobs[at]();}
      catch(error) {warn(kit+'/'+at,error);}
    }
  }));
}

export function loadKits() {
  if(typeof window==='undefined') return Promise.resolve(null);
  if(pending) return pending;
  const catalog={assets:new Map(),parts:new Map(),textures:new Map(),fallbacks:new Map(),
    shared:new Map(),pins:new Set()};
  pending=Promise.all(['textures','arch','street','interior','nature'].map(async kit=>{
    try {
      const manifest=await read((kit==='textures'?kit:'models/'+kit)+'/manifest.json');
      if(kit==='textures') await textures(catalog,manifest);
      else await models(catalog,manifest,kit);
    } catch(error) {warn(kit,error);}
  })).then(()=>{
    if(lifetime.signal.aborted) {
      releaseCatalog(catalog);
      return null;
    }
    for(const [id,{spec}] of catalog.assets) if(spec.part) {
      catalog.parts.set([spec.part,spec.variant??'',spec.tier??2].join('/'),id);
    }
    // 一次性交换，避免每到一件资产就重建整城。
    active=catalog;
    try {
      setWaterTextures({normal:sharedTexture('waterNormal'),foam:sharedTexture('waterFoam')});
    } catch(error) {
      active=pending=null;
      releaseCatalog(catalog);
      throw error;
    }
    revision++;
    return {models:catalog.assets.size,textures:catalog.textures.size};
  });
  return pending;
}

function disposeGeometry(level) {
  for(const g of new Set(level.slots.map(s=>s.geometry))) g.dispose();
  level.released=true;
}
// 由 library 最后一个使用者且预载已结算时调用。独立实例仍可存活到自己的 release。
export function disposeKits() {
  if(!active) return;
  setWaterTextures(null);
  releaseCatalog(active);
  active=pending=null;
  revision++;
}
function releaseCatalog(catalog) {
  for(const asset of catalog.assets.values()) for(const level of asset.levels) {
    if(level && !level.refs && !level.released) disposeGeometry(level);
  }
  for(const pin of catalog.pins) dropTexture(pin);
  const slots=[...catalog.shared.values()];
  for(const {slots:maps} of catalog.textures.values()) slots.push(...Object.values(maps));
  for(const slot of slots) {
    slot.retired=true;
    if(!slot.refs) closeBitmap(slot);
  }
}

export function modelFor(part,{tier=2,city}={}) {
  if(!active) return null;
  for(const variant of city?[city,'']:['']) for(const t of new Set([tier,2,3,1])) {
    const id=active.parts.get([part,variant,t].join('/'));
    if(id) return id;
  }
  return null;
}
export function modelSpec(id) {return active?.assets.get(id)?.spec;}

function takeMaterial(kind,double,tint,scope) {
  // 剖切替换只作用于当前街区。不同街区共享贴图租约，材质随各自的根释放。
  const key=[scope,revision,kind,double,tint].join('/');
  let entry=materials.get(key);
  if(!entry) {
    const value=hd2dMaterial(kind,{glb:true,bands:true,tint});
    value.vertexColors=true;
    if(double) value.side=T.DoubleSide;
    entry={value,key,refs:0};
    materials.set(key,entry);
  }
  entry.refs++;
  return entry;
}

// 贴墙装饰由背后的实体墙投影。草叶、灯串等细小轮廓保留受光和接触遮蔽。
const surfaceDetails=new Set(['glassWindow','paperWindow','stainedWindow','roseWindow','lantern',
  'arch.quoin','arch.windowBox','street.flowerBox','street.paperLantern','street.lampPost.wall',
  'nature.ivy.wall','nature.reeds','nature.lilypad']);
export function instantiate(id,lod=0,{tint=0xffffff,remap={},low,scope}={}) {
  const asset=active?.assets.get(id);
  if(!asset) return null;
  const {spec,levels}=asset;
  const cast=!spec.noPick && spec.layer!==3 && !(low??(spec.dimensions?.[1]<.65)) &&
    !surfaceDetails.has(spec.part) && !surfaceDetails.has(id) && !/^(?:nature\.(?:grass|flowers|foregroundFrame)|street\.(?:signage|streetLight\.doorLamp)|arch\.(?:quoin|windowBox))(?:\.|$)/.test(id);
  const level=levels[lod]??levels[0]??levels[1];
  if(level.released) {
    // 保留 CPU 属性作为模板。离场后再次使用时分配新的 Three 对象编号。
    for(const slot of level.slots) slot.geometry=slot.geometry.clone();
    level.released=false;
  }
  const group=new T.Group(),refs=[];
  group.name=id;
  if(spec.layer===2||spec.layer===3) group.layers.set(spec.layer);
  group.userData={model:id,lights:spec.lights??[],pivots:spec.pivots??[],noPick:!!spec.noPick,layer:spec.layer};
  level.refs++;
  instances.set(group,{level,refs});
  try {
    for(const slot of level.slots) {
      const kind=Object.hasOwn(remap,slot.kind)?remap[slot.kind]:slot.kind;
      const entry=takeMaterial(kind,slot.double,tint,scope);
      refs.push(entry);
      const mesh=new T.Mesh(slot.geometry,entry.value);
      mesh.layers.mask=group.layers.mask;
      mesh.name='city/'+kind;
      mesh.applyMatrix4(slot.matrix);
      mesh.castShadow=cast && !entry.value.transparent && !['light','daylight','water'].includes(kind);
      mesh.receiveShadow=true;
      Object.assign(mesh.userData,{finish:entry.value.userData.finish,model:id,noPick:!!spec.noPick,layer:spec.layer});
      if(spec.noPick) mesh.raycast=()=>{};
      group.add(mesh);
    }
    return group;
  } catch(error) {
    disposeModel(group);
    if(error instanceof PngSourceError) throw error;
    warn(id,error);
    return null;
  }
}
export function disposeModel(group) {
  const lease=instances.get(group);
  if(!lease) return;
  instances.delete(group);
  if(!--lease.level.refs) disposeGeometry(lease.level);
  for(const entry of lease.refs) if(!--entry.refs) {
    materials.delete(entry.key);
    disposeCityMaterial(entry.value);
  }
}
