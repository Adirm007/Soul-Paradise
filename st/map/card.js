// 仅在地图子窗口内执行，先于 app.js。模块表由构建器按白名单生成。
import { DefaultLoadingManager } from '/three.module.js';
import modules from '/modules.js';

const host=window.frameElement?.__soulMap;
if(!host || host.origin!==globalThis.origin || location.protocol!=='about:') throw Error('host_changed');

// 局域网 HTTP 可能没有 randomUUID，但仍提供 getRandomValues。
function uuid() {
  const bytes=crypto.getRandomValues(new Uint8Array(16));
  bytes[6]=(bytes[6]&15)|64;
  bytes[8]=(bytes[8]&63)|128;
  const hex=Array.from(bytes,n=>n.toString(16).padStart(2,'0')).join('');
  return [hex.slice(0,8),hex.slice(8,12),hex.slice(12,16),hex.slice(16,20),hex.slice(20)].join('-');
}
async function load(url) {
  const file=new URL(url,host.origin);
  const open=modules.get(file.pathname);
  if(file.origin!==host.origin || !open) throw Error('未登记的地图模块 '+file.pathname);
  return open();
}
// srcdoc 与宿主的 ArrayBuffer 构造函数不同。交给 GLTFLoader 前转回本窗口，
// 即使宿主包缺文件也绝不退回网络加载。
function resource(url,expected) {
  const data=host.resource(url,expected);
  if(new URL(url,host.origin).pathname.endsWith('/manifest.json')) return data;
  return new Uint8Array(data).buffer;
}
globalThis.__soulMap=Object.freeze({...host,uuid,load,resource});
DefaultLoadingManager.setURLModifier(host.asset);
