import {sha256} from '@noble/hashes/sha2.js';
import {bytesToHex} from '@noble/hashes/utils.js';

// 助手端在挂入 DOM 之前调用。只向这一个 srcdoc 窗口提供已校验的资源和当前引擎。
// 千万不要替换宿主的 fetch、Image 或 THREE。收起地图时释放 URL，账本仍归聊天持有。
export function mountMap(frame,files,request,ticket,origin) {
  if(!/^https?:\/\//.test(origin) || origin!==frame.ownerDocument.location.origin ||
     !/^[0-9a-f-]{36}$/.test(ticket) || typeof request!=='function') throw Error('host_changed');
  const urls=new Map();
  const decode=new TextDecoder('utf-8',{fatal:true});
  let closed=false;
  function bytes(key) {
    if(closed) throw Error('host_changed');
    if(!Object.hasOwn(files,key) || !files[key]?.byteLength) throw Error('地图资源缺失 '+key);
    return files[key];
  }
  function objectUrl(key,type) {
    if(closed) throw Error('host_changed');
    if(!urls.has(key)) urls.set(key,URL.createObjectURL(new Blob([bytes(key)],{type})));
    return urls.get(key);
  }
  // 文件必须同时满足发行目录、扩展名和包内索引。二进制读取只复制当前切片。
  function kitPath(file) {
    return file.origin===origin && !file.search && !file.hash &&
      /^\/scene-assets\/(?:textures|models)\/(?:[\w-]+(?:\.[\w-]+)*\/)*(?:manifest\.json|[\w-]+(?:\.[\w-]+)*\.(?:png|glb))$/.test(file.pathname);
  }
  function resource(url,expected) {
    const file=new URL(url,origin);
    if(!kitPath(file)) throw Error('地图套件路径不符');
    const data=bytes('map'+file.pathname);
    if(expected && bytesToHex(sha256(data))!==expected) throw Error('地图套件校验失败 '+file.pathname);
    return file.pathname.endsWith('/manifest.json')?JSON.parse(decode.decode(data)):new Uint8Array(data);
  }
  function asset(url) {
    const file=new URL(url,origin);
    if(kitPath(file) && file.pathname.endsWith('.glb')) return objectUrl('map'+file.pathname,'model/gltf-binary');
    if(/^\/scene-assets\/(?:textures|models)\//.test(file.pathname) && !kitPath(file)) throw Error('地图套件路径不符');
    if(file.origin!==origin || file.search || file.hash || !file.pathname.endsWith('.png')) throw Error('地图贴图路径不符');
    return objectUrl('map'+file.pathname,'image/png');
  }
  function hooks(url) {
    const file=new URL(url,origin);
    if(file.origin!==origin || file.search || file.hash || !/^\/scene-assets\/cities\/[a-z][a-z0-9_.]*\/hooks\.json$/.test(file.pathname))
      throw Error('城市挂点路径不符');
    return JSON.parse(decode.decode(bytes('map'+file.pathname)));
  }
  function dispose() {
    closed=true;
    if(frame.__soulMap===host) delete frame.__soulMap;
    for(const url of urls.values()) URL.revokeObjectURL(url);
    urls.clear();
  }
  const host=Object.freeze({origin,ticket,asset,hooks,resource,
    async request(input) {
      if(closed || !frame.isConnected) throw Error('host_changed');
      // 引擎在请求和回包边界执行与原 JSON 接口一致的隔离。
      const result=await request(input);
      if(closed) throw Error('host_changed');
      return result;
    },
  });
  // 样式表自身也是 blob，里面的相对路径无处解析。字体先换成同源地址再装入。
  function styles() {
    const css=decode.decode(bytes('map/world.css')).replaceAll(/url\((\/fonts\/[\w-]+\.woff2)\)/g,
      (_,path)=>'url('+objectUrl('map'+path,'font/woff2')+')');
    const url=URL.createObjectURL(new Blob([css],{type:'text/css'}));
    urls.set('styles',url);
    return url;
  }
  try {
    frame.__soulMap=host;
    frame.srcdoc=decode.decode(bytes('map.html'))
      .replace('__MAP_STYLE__',styles())
      .replace('__MAP_SCRIPT__',objectUrl('map/app.js','text/javascript'));
    return dispose;
  } catch(error) {dispose();throw error;}
}
