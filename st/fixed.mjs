import {unzipSync} from 'fflate';

export const limit=15*1024*1024;
const core=['engine.js','engine.wasm','runtime.js','map.bin'];
const sha=/^[0-9a-f]{64}$/;
const image=/^map\/(?:[\w-]+(?:\.[\w-]+)*\/)*[\w-]+(?:\.[\w-]+)*\.png$/;
const font=/^map\/fonts\/[\w-]+\.woff2$/;
const binary=/^map\/scene-assets\/models\/(?:[\w-]+(?:\.[\w-]+)*\/)+[\w-]+(?:\.[\w-]+)*\.glb$/;
const required=['volumes.json','map.html','map/app.js','map/world.css','NOTICE.txt',
  'map/scene-assets/textures/manifest.json',
  ...['arch','interior','nature','street'].map(kit=>'map/scene-assets/models/'+kit+'/manifest.json')];
export const validVersion=v=>typeof v==='string'&&/^(?:0|[1-9]\d{0,6})(?:\.(?:0|[1-9]\d{0,6})){2}$/.test(v);
export function valid(m) {
  if(m?.schema!==1 || m.repo!=='Adirm007/Soul-Paradise' || !validVersion(m.version) ||
    typeof m.cardId!=='string' || !sha.test(m.cardId) || typeof m.contentId!=='string' || !m.contentId ||
    !core.every(name=>Object.hasOwn(m.files??{},name))) return false;
  const targets=new Set();
  for(const [name,f] of Object.entries(m.files)) {
    if(typeof f?.sha256!=='string'||!sha.test(f.sha256)||!Number.isSafeInteger(f.bytes)||f.bytes<=0||f.bytes>limit) return false;
    const single=name==='art-'+f.sha256+'.png'?image:name==='font-'+f.sha256+'.woff2'?font:null;
    if(single) {
      if(typeof f.target!=='string'||!single.test(f.target)||targets.has(f.target)) return false;
      targets.add(f.target);
    } else if(Object.hasOwn(f,'target')||(!core.includes(name)&&name!=='pack-'+f.sha256+'.bin')) return false;
  }
  return true;
}

// 每次只解一个已校验的分卷。更新预检仅保留文件名，当前地图仍可使用。
export function mapIndex(checkOnly=false) {
  const files=Object.create(null),loaded=new Map();
  let expected;
  function put(path,bytes) {
    if(Object.hasOwn(files,path)||!bytes.length) throw Error('资源重复或为空 '+path);
    files[path]=checkOnly?true:bytes;
  }
  function add(name,info,data) {
    if(!core.includes(name)){
      if(loaded.has(name)) throw Error('重复分卷 '+name);
      loaded.set(name,info.target??null);
    }
    if(!name.endsWith('.bin')) return put(info.target??name,data);
    const main=name==='map.bin',seen=new Set();
    const entries=unzipSync(data,{filter:entry=>{
      const path=entry.name;
      if(seen.has(path)||Object.hasOwn(files,path)||!(
        image.test(path)||binary.test(path)||main&&(required.includes(path)||/^map\/(?:[\w-]+\/)+[\w.-]+\.json$/.test(path))
      )) throw Error('地图分卷路径无效 '+path);
      seen.add(path);
      return true;
    }});
    if(!seen.size||main&&!required.every(key=>seen.has(key))) throw Error('地图分卷内容不完整');
    if(main){
      if(expected) throw Error('重复地图主包');
      expected=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(entries['volumes.json']));
      seen.delete('volumes.json');
    }
    for(const path of seen) put(path,entries[path]);
  }
  function finish(){
    const actual=[...loaded.keys()].sort().map(name=>[name,loaded.get(name)]);
    if(JSON.stringify(expected)!==JSON.stringify(actual)) throw Error('地图分卷与主包清单不一致');
    return files;
  }
  return {files,add,finish};
}
