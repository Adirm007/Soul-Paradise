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
  laneYoimi:'stone'
});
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
  return {image,file,srgb,tileMeters,refs:0};
}

function takeTexture(slot) {
  if(!slot.refs++) {
    const t=slot.texture=new T.Texture(slot.image);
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
  }
  return slot.texture;
}
function dropTexture(slot) {
  if(--slot.refs===0) {
    slot.texture.dispose();
    slot.texture=null;
    if(slot.retired) slot.image.close?.();
  }
}

// 水体由管线使用，不依赖某一种墙面材质的生命周期。
export function sharedTexture(name) {
  const slot=active?.shared.get(name);
  if(!slot) return null;
  if(!active.pins.has(slot)) {
    active.pins.add(slot);
    takeTexture(slot);
  }
  return slot.texture;
}
export function acquireSurface(kind) {
  const row=active?.textures.get(kind)??active?.textures.get(active.fallbacks.get(kind));
  if(!row) return null;
  const slots=new Set(),shared={},maps={};
  function get(slot) {
    if(!slot) return null;
    if(slots.has(slot)) return slot.texture;
    slots.add(slot);
    return takeTexture(slot);
  }
  for(const [key,slot] of Object.entries(row.slots)) maps[key]=get(slot);
  for(const key of ['macro','grime','puddle']) shared[key]=get(active.shared.get(key));
  shared.snow=get(active.textures.get('snow')?.slots.albedo);
  return {spec:row.spec,shared,maps,release(){
    for(const slot of slots) dropTexture(slot);
    slots.clear();
  }};
}

async function textures(catalog,manifest) {
  const all={...manifest.materials,...manifest.extras};
  const jobs=[];
  for(const [key,spec] of Object.entries(manifest.shared??{})) jobs.push(async()=>{
    catalog.shared.set(key,await bitmap(spec.file,spec.sha256,false,spec.tileMeters??4));
  });
  for(const [kind,spec] of Object.entries(all)) {
    if(!cityMaterials.includes(kind) && !Object.hasOwn(extras,kind)) continue;
    if(Object.hasOwn(extras,kind) && cityMaterials.includes(spec.fallback)) catalog.fallbacks.set(kind,spec.fallback);
    jobs.push(async()=>{
      // 任一通道损坏时整组回退，已经解码成功的兄弟通道也要关闭。
      const names=['albedo','normal','orm'];
      if(spec.emissive) names.push('emissive');
      const result=await Promise.allSettled(names.map(key=>bitmap(spec[key],spec.sha256?.[key],
        key==='albedo'||key==='emissive',spec.tileMeters??4)));
      const failed=result.find(r=>r.status==='rejected');
      if(failed) {
        for(const r of result) r.value?.image.close?.();
        warn(kind,failed.reason);
        return;
      }
      catalog.textures.set(kind,{spec,slots:Object.fromEntries(names.map((key,i)=>[key,result[i].value]))});
    });
  }
  await run(jobs,'textures');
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
  const catalog={assets:new Map(),parts:new Map(),textures:new Map(),fallbacks:new Map(Object.entries(extras)),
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
    setWaterTextures({normal:sharedTexture('waterNormal'),foam:sharedTexture('waterFoam')});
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
    if(!slot.refs) slot.image.close?.();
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

function takeMaterial(kind,double,tint) {
  const key=[revision,kind,double,tint].join('/');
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
export function instantiate(id,lod=0,{tint=0xffffff,remap={},low}={}) {
  const asset=active?.assets.get(id);
  if(!asset) return null;
  const {spec,levels}=asset;
  const cast=!spec.noPick && !(low??(spec.dimensions?.[1]<.65)) &&
    !surfaceDetails.has(spec.part) && !surfaceDetails.has(id) && !/^nature\.(grass|flowers)\./.test(id);
  const level=levels[lod]??levels[0]??levels[1];
  if(level.released) {
    // 保留 CPU 属性作为模板。离场后再次使用时分配新的 Three 对象编号。
    for(const slot of level.slots) slot.geometry=slot.geometry.clone();
    level.released=false;
  }
  const group=new T.Group(),refs=[];
  group.name=id;
  group.userData={model:id,lights:spec.lights??[],pivots:spec.pivots??[],noPick:!!spec.noPick,layer:spec.layer};
  level.refs++;
  instances.set(group,{level,refs});
  try {
    for(const slot of level.slots) {
      const kind=Object.hasOwn(remap,slot.kind)?remap[slot.kind]:slot.kind;
      const entry=takeMaterial(kind,slot.double,tint);
      refs.push(entry);
      const mesh=new T.Mesh(slot.geometry,entry.value);
      mesh.name='city/'+kind;
      mesh.applyMatrix4(slot.matrix);
      mesh.castShadow=cast && !entry.value.transparent && !['light','daylight','water'].includes(kind);
      mesh.receiveShadow=true;
      Object.assign(mesh.userData,{finish:entry.value.userData.finish,model:id,noPick:!!spec.noPick,layer:spec.layer});
      if(spec.noPick) mesh.raycast=()=>{};
      group.add(mesh);
    }
    return group;
  } catch(error) {disposeModel(group);warn(id,error);return null;}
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
