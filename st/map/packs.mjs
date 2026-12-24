import {createHash} from 'node:crypto';
import {zipSync} from 'fflate';
import {limit} from '../fixed.mjs';

const sha=data=>createHash('sha256').update(data).digest('hex');
const zip=entries=>zipSync(Object.fromEntries(entries),{level:6,mtime:new Date(2000,0,1)});

// 主包只随页面、清单和样式等变化。套件分组独立，更新某一套不会挤动其它套件的分卷边界。
/**
 * @param {Record<string, Uint8Array>} map
 * @returns {{output: Record<string, Uint8Array>, targets: Record<string, string>}}
 */
export function packMap(map) {
  const output={},targets={},main=[],groups=new Map();
  for(const key of Object.keys(map).sort()) {
    const bytes=map[key];
    const kind=key.endsWith('.woff2')?'font':key.endsWith('.png')&&bytes.length>=200000?'art':'';
    if(kind) {
      const name=kind+'-'+sha(bytes)+key.slice(key.lastIndexOf('.'));
      if(!targets[name]) {output[name]=bytes;targets[name]=key;continue;}
    }
    if(!/\.(?:png|glb)$/.test(key)) {main.push([key,bytes]);continue;}
    const group=key.match(/^map\/scene-assets\/models\/([^/]+)\//)?.[1]??'images';
    if(!groups.has(group)) groups.set(group,[]);
    groups.get(group).push([key,bytes]);
  }
  function flush(entries) {
    if(!entries.length) return;
    const data=zip(entries);
    if(data.length<=limit) {output['pack-'+sha(data)+'.bin']=data;return;}
    if(entries.length===1) throw Error('地图文件超出单卷限制 '+entries[0][0]);
    const mid=entries.length>>1;
    flush(entries.slice(0,mid));flush(entries.slice(mid));
  }
  for(const group of groups.values()) {
    let part=[],size=0;
    for(const entry of group) {
      if(size+entry[1].length>limit) {flush(part);part=[];size=0;}
      part.push(entry);size+=entry[1].length;
    }
    flush(part);
  }
  // 核心包记录配套分卷、独立图片和字体的目的路径，更新预检无需保留整份解压数据。
  const volumes=Object.keys(output).sort().map(name=>[name,targets[name]??null]);
  main.push(['volumes.json',new TextEncoder().encode(JSON.stringify(volumes))]);
  output['map.bin']=zip(main);
  for(const [key,data] of Object.entries(output))
    if(!data.length||data.length>limit) throw Error('固定资源大小不符 '+key);
  return {output,targets};
}
