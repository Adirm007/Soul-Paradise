import { align } from '../history.js';

// 部分嵌入页禁用浏览器存储。分支、选页和指路仅保存索引，事实仍由当前存档提供。
export function preferences(name) {
  const transient=new Map();
  return {
    getItem(key) {
      if (transient.has(key)) return transient.get(key);
      try {return window[name].getItem(key);} catch {return transient.get(key)??null;}
    },
    setItem(key,value) {
      try {window[name].setItem(key,value);transient.delete(key);} catch {transient.set(key,value);}
    },
    removeItem(key) {
      try {window[name].removeItem(key);transient.delete(key);} catch {transient.set(key,null);}
    },
  };
}

// 每个聊天只接一条专用消息通道。握手前没有可用存档，不回落到独立档。
// statChanged：酒馆一侧的 stat_data 变化（原生聊天结算、改页回溯）后通知地图刷新。
export function connectHost({storageKey,changed,disconnected,get,statChanged}) {
  const pending=new Map();
  let port,saveId,rows=[],closed=false,revision=0;
  let resolveReady,rejectReady;
  let generation;
  const prepared=input=>generation && generation.requestId===input.requestId &&
    generation.saveId===input.saveId && generation.branchId===input.branchId &&
    generation.version===input.expectedVersion && generation.revision===revision;
  const ready=new Promise((resolve,reject)=>{resolveReady=resolve;rejectReady=reject;});
  const limit=setTimeout(close,12000);
  const key=()=>storageKey+saveId+':history';
  const digest=s=>typeof s==='string' && /^[0-9a-f]{64}$/.test(s);
  function close() {
    if (closed) return;
    closed=true;
    clearTimeout(limit);
    removeEventListener('message',connect);
    for (const item of pending.values()) item.finish(null,'host_changed');
    if (saveId) disconnected();
    else rejectReady(Error('host_changed'));
    port?.close();
  }
  function stop(requestId) {
    if(generation?.requestId===requestId) generation=undefined;
    if(!closed) port?.postMessage({op:'stop',requestId});
    for (const item of pending.values()) if (item.requestId===requestId) item.finish(null,'stopped');
  }
  function ask(op,data) {
    return new Promise((resolve,reject)=>{
      if (closed || !port || !saveId) return reject(Error('host_changed'));
      const tag=crypto.randomUUID();
      const snapshot=get(),branchId=data.branchId??snapshot.branchId,version=data.version??snapshot.state.version;
      if(op==='generate') generation={saveId,branchId,version,requestId:data.requestId,revision};
      if(op==='publish') {
        const page=data.page;
        if(!prepared({saveId,branchId,expectedVersion:version,requestId:data.requestId}) ||
           page.version!==version || page.branchId!==branchId || page.saveId!==saveId)
          return reject(Error('host_revised'));
        generation=undefined;
      }
      function finish(value,error) {
        clearTimeout(timer);pending.delete(tag);
        if (error) reject(Error(error));
        else resolve(value);
      }
      const timer=setTimeout(()=>{
        if (op==='generate') port.postMessage({op:'stop',requestId:data.requestId});
        finish(null,op==='generate'?'model_failed':'host_busy');
      },op==='generate'?180000:15000);
      pending.set(tag,{requestId:data.requestId,finish});
      port.postMessage({op,tag,saveId,branchId,version,...data});
    });
  }
  function receive({data}) {
    if (!data || closed) return;
    if (data.op==='stat') {
      if (data.statData && data.statData._schema==='soul.stat/1') {latestStat=data.statData;statChanged?.(data.statData);}
      return;
    }
    if (data.tag) {
      const item=pending.get(data.tag);
      if(item) item.finish(data.value,data.error);
      return;
    }
    if (data.op==='disconnect') return close();
    if (data.op!=='rows') return;
    const optionalId=value=>value===undefined || typeof value==='string' && /^[\w-]{1,100}$/.test(value);
    if (typeof data.saveId!=='string' || !/^st_[0-9a-f]{64}$/.test(data.saveId) ||
        !Array.isArray(data.rows) || !data.rows.every(r=>r && digest(r.hash) &&
          optionalId(r.pageId) && optionalId(r.resume))) return close();
    if (saveId && data.saveId!==saveId) return close();
    // 只留指纹、页号和完整性标记。原聊天、头像和文件名不传入本地服务。
    const next=data.rows.map(({hash,pageId,broken,resume})=>({hash,pageId,broken:!!broken,resume}));
    if(next.length!==rows.length || next.some((r,i)=>r.hash!==rows[i].hash || r.pageId!==rows[i].pageId ||
        r.broken!==rows[i].broken || r.resume!==rows[i].resume)) revision++;
    rows=next;
    if (saveId) return changed();
    clearTimeout(limit);
    saveId=data.saveId;
    resolveReady(saveId);
  }
  // 卡内地图从同源的外层页取得一次性票据，其他窗口发来的端口一概不接。
  function connect({data,ports,origin,source}) {
    const card=globalThis.__soulMap;
    if (port || !card || window===parent || data?.type!=='soul-world-port' || !ports[0]) return;
    if (origin!==globalThis.origin || origin!==card.origin || (source!==parent && source?.parent!==parent)) return;
    if (typeof data.ticket!=='string' || !/^[0-9a-f-]{36}$/.test(data.ticket) || data.ticket!==card.ticket) return;
    removeEventListener('message',connect);
    port=ports[0];
    port.onmessage=receive;
    port.onmessageerror=close;
    port.postMessage({op:'ready'});
  }
  addEventListener('message',connect);
  if(globalThis.__soulMap) window.frameElement?.dispatchEvent(new Event('soul-map-listening'));
  function load() {
    try {
      const v=JSON.parse(localStorage.getItem(key()));
      if (v && Array.isArray(v.rows) && Number.isSafeInteger(v.start) && v.start>=0 && v.start<=v.rows.length &&
          v.rows.every(r=>r && digest(r.hash))) return v;
    } catch { /* 本地索引缺失时仍逐页对照本地记录。 */ }
    return {rows:[],start:0};
  }
  const alike=(a,b)=>a?.hash===b?.hash && a?.pageId===b?.pageId && !!a?.broken===!!b?.broken && a?.resume===b?.resume;
  // 明确切换进度时，已有楼层只作背景。之后仍检查这些楼层是否被改动。
  function remember(start=rows.length) {
    // 屏蔽持久存储的宿主仍可用本次会话里的楼层指纹。
    const value={start,rows};
    cache=value;
    try {localStorage.setItem(key(),JSON.stringify(value));} catch { /* 仅保留当前会话 */ }
  }
  function compare(game) {
    const before=cache??load();
    // 从末尾删楼时，桥已按剩下的最后一处记录退回，这里只把索引收短。
    const kept=rows.length<before.rows.length && rows.every((r,i)=>alike(r,before.rows[i]))?rows:before.rows;
    const start=Math.min(before.start,kept.length);
    if (kept.slice(0,start).some((r,i)=>!alike(r,rows[i]))) return {ok:false,version:0,selected:[]};
    const prev=kept.slice(start);
    const pages=[...(game.tavernIndex??[]).map(p=>({...p,replyTo:p.replyTo??undefined})),
      ...game.pages.filter(p=>p.mode==='tavern')];
    const agreement=align(prev,rows.slice(start),pages);
    if (!agreement.ok) return agreement;
    remember(start);
    const latest=agreement.selected.at(-1);
    const previous=prev.findLast(r=>r.pageId)?.pageId;
    // 同一轮会有即时回执和延迟事件。只有酒馆真的换页才跟随，保留玩家刚在地图里翻到的页。
    const select=latest && latest!==previous && pages.some(p=>p.pageId===latest&&
      (p.version===game.state.version || p.rev!=null && p.rev===game.rev));
    return {ok:true,pageId:select?latest:undefined};
  }
  let cache,latestStat=null;
  // 地图上做完一步（引擎已结算）后告诉酒馆：插入或合并一条〔地图〕旅人动作消息，不自动生成。
  function mapAction({text,rev,baseRev,statData,silent}={}) {
    if(closed || !port) return;
    const clean=typeof text==='string'?text.trim().slice(0,300):'';
    if(!silent && !clean) return;
    const data={text:silent?'':clean,rev,baseRev,...(statData?{statData}:{}),...(silent?{silent:true}:{})};
    if(globalThis.__soulMap) return ask('map_action',data);
    port.postMessage({op:'map_action',...data});
  }
  return {ready,ask,stop,compare,remember,prepared,mapAction,
    get stat(){return latestStat;},get revision(){return revision;},get closed(){return closed;}};
}
