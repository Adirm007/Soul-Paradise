import {sha256} from '@noble/hashes/sha2.js';
import {bytesToHex} from '@noble/hashes/utils.js';
import {valid,validVersion,mapIndex} from './fixed.mjs';

// 首发清单直接随卡。后续版本必须是同仓库 GitHub 不可变正式 Release，清单摘要取自附件记录。
const bundled=__SOUL_FIXED__;
const repo='Adirm007/Soul-Paradise', doc=window.parent.document;
const digest=bytes=>bytesToHex(sha256(bytes));
function compare(a,b){
  const parts=b.split('.');
  return a.split('.').reduce((n,x,i)=>n||Number(x)-Number(parts[i]),0);
}
const canonical=m=>JSON.stringify(m,(_,v)=>v&&typeof v==='object'&&!Array.isArray(v)
  ?Object.fromEntries(Object.entries(v).sort(([a],[b])=>a<b?-1:a>b?1:0)):v);
function openCache(){
  return new Promise((resolve,reject)=>{
    const request=indexedDB.open('SoulParadise.Fixed',1);
    request.onupgradeneeded=()=>request.result.createObjectStore('assets');
    request.onsuccess=()=>resolve(request.result);
    request.onerror=()=>reject(Error('无法打开浏览器存储，请允许酒馆网站保存数据。'));
  });
}
function transaction(db,key,value){
  return new Promise((resolve,reject)=>{
    const tx=db.transaction('assets',value===undefined?'readonly':'readwrite');
    const store=tx.objectStore('assets');
    const op=value===undefined?store.get(key):store.put(value,key);
    tx.oncomplete=()=>resolve(op.result);
    tx.onabort=()=>reject(Error('浏览器存储失败，请检查剩余空间和网站权限。'));
  });
}
const lifetime=new AbortController();
const signal=lifetime.signal;
let db,activeDialog;
const owner=doc.createElement('div');
owner.id='soul-fixed-session';
doc.getElementById(owner.id)?.dispatchEvent(new Event('soul-stop'));
doc.body.append(owner);
function stop(){
  if(signal.aborted) return;
  lifetime.abort();db?.close();owner.remove();panel.remove();activeDialog?.remove();
}
window.addEventListener('pagehide',stop,{once:true});
owner.addEventListener('soul-stop',stop,{once:true});
const panel=doc.createElement('div');
panel.id='soul-download';
panel.setAttribute('role','status');
const words=doc.createElement('span'),meter=doc.createElement('progress'),choices=doc.createElement('div');
choices.className='soul-choices';
const look=doc.createElement('style');
look.textContent=`
  #soul-download,#soul-update-dialog{box-sizing:border-box;font:14px/1.7 -apple-system,"PingFang SC","HarmonyOS Sans SC","Microsoft YaHei UI","Microsoft YaHei",system-ui,sans-serif}
  #soul-download{width:100%;padding:10px 14px 12px;color:var(--SmartThemeBodyColor,#ece5da);font-variant-numeric:tabular-nums}
  #soul-download progress{appearance:none;display:block;width:100%;height:3px;margin-top:8px;border:0;border-radius:2px;background:rgba(127,115,98,.3);overflow:hidden}
  #soul-download progress::-webkit-progress-bar{background:rgba(127,115,98,.3)}
  #soul-download progress::-webkit-progress-value{background:#e2b877}
  #soul-download progress::-moz-progress-bar{background:#e2b877}
  #soul-download [hidden]{display:none}
  .soul-choices{display:flex;flex-wrap:wrap;gap:8px}
  .soul-choices:not(:empty){margin-top:10px}
  .soul-choices button{appearance:none;width:auto;min-height:40px;margin:0;padding:6px 18px;border:0;border-radius:8px;background:rgba(127,115,98,.26);color:inherit;font:inherit;text-shadow:none;cursor:pointer}
  .soul-choices button[data-main]{background:#e2b877;color:#1c140a;font-weight:600}
  .soul-choices button:focus-visible{outline:2px solid #e2b877;outline-offset:2px}
  @media(hover:hover){.soul-choices button:hover{background:rgba(127,115,98,.4)}.soul-choices button[data-main]:hover{background:#eecb93}}
  @media(pointer:coarse){.soul-choices button{min-height:44px}}
  #soul-update-dialog{width:min(420px,calc(100vw - 32px));max-width:none;padding:24px;border:1px solid rgba(240,225,200,.1);border-radius:16px;background:#1d1915;color:#ece5da;font-size:15px;white-space:pre-line;box-shadow:0 24px 80px rgba(0,0,0,.55)}
  #soul-update-dialog::backdrop{background:rgba(8,6,5,.66)}
  #soul-update-dialog strong{display:block;margin-bottom:6px;font-size:17px;font-weight:600;line-height:1.5}
  #soul-update-dialog .soul-choices{justify-content:flex-end;margin-top:20px}
`;
owner.append(look);
panel.append(words,meter,choices);
function button(label,click,main=false){
  const el=doc.createElement('button');
  el.type='button';el.textContent=label;el.onclick=click;
  if(main) el.dataset.main='';
  return el;
}
function show(text,part){
  if(signal.aborted) return;
  if(!panel.isConnected) (doc.getElementById('form_sheld')??doc.body).prepend(panel);
  words.textContent=text;choices.replaceChildren();
  meter.hidden=part==null;meter.value=part??0;
}
function dialog(message,action){
  if(signal.aborted) return Promise.resolve(false);
  return new Promise(resolve=>{
    const el=doc.createElement('dialog');activeDialog=el;
    el.id='soul-update-dialog';
    const body=doc.createElement('div'),row=doc.createElement('div'),[first,...rest]=message.split('\n');
    // 有说明时首行作标题，单句直接写在正文里。
    if(rest.length) {
      const title=doc.createElement('strong');
      title.textContent=first;body.append(title,rest.join('\n'));
    } else body.textContent=first;
    row.className='soul-choices';
    row.append(button(action?'暂不更新':'知道了',()=>el.close(),!action));
    if(action) row.append(button(action,()=>el.close('ok'),true));
    el.append(body,row);
    el.onclose=()=>{resolve(el.returnValue==='ok');el.remove();};
    doc.body.append(el);el.showModal();
  });
}
async function download(url,limit,timeout=30000){
  const cancel=new AbortController();
  const timer=setTimeout(()=>cancel.abort(),timeout);
  const onStop=()=>cancel.abort();
  signal.addEventListener('abort',onStop,{once:true});
  try {
    signal.throwIfAborted();
    const res=await fetch(url,{signal:cancel.signal,credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer'});
    if(!res.ok || Number(res.headers.get('content-length'))>limit) throw Error('HTTP '+res.status);
    const data=new Uint8Array(await res.arrayBuffer());
    if(data.length>limit) throw Error('文件过大');
    return data;
  } finally {clearTimeout(timer);signal.removeEventListener('abort',onStop);}
}
async function fixed(version,name,hash,size){
  const tag='v'+version+'/fixed/'+name;
  for(const url of ['https://raw.githubusercontent.com/'+repo+'/'+tag,
    'https://cdn.jsdelivr.net/gh/'+repo+'@'+tag,'https://fastly.jsdelivr.net/gh/'+repo+'@'+tag]){
    try {
      const data=await download(url,size,Math.max(30000,Math.ceil(size/131072)*1000));
      if(data.byteLength===size && digest(data)===hash) return data;
    } catch {signal.throwIfAborted();}
  }
  throw Error('v'+version+' 的 '+name.slice(0,18)+' 下载或校验失败。请检查网络后重试。');
}
async function getFiles(m,checkOnly=false){
  if(!valid(m)) throw Error('固定版本清单无效。');
  const {finish,add}=mapIndex(checkOnly),queue=Object.entries(m.files);
  const total=queue.reduce((n,[,f])=>n+f.bytes,0);
  let done=0,failed;
  function progress(){
    show('正在准备 Soul Paradise v'+m.version+' · '+(done/1048576).toFixed(1)+' / '+(total/1048576).toFixed(1)+' MB',done/total);
  }
  async function worker(){
    while(queue.length && !failed){
      const [name,f]=queue.shift();
      try {
        let data=await transaction(db,f.sha256);
        if(!(data instanceof Uint8Array)||data.byteLength!==f.bytes||digest(data)!==f.sha256){
          data=await fixed(m.version,name,f.sha256,f.bytes);
          await transaction(db,f.sha256,data);
        }
        add(name,f,data);
        done+=data.length;progress();
      } catch(error) {failed=error;}
    }
  }
  progress();await Promise.all(Array.from({length:5},worker));
  if(failed) throw failed;
  return finish();
}
const decode=bytes=>JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
const selection='installed:'+bundled.version;
async function checkUpdates(current){
  try {
    const release=decode(await download('https://api.github.com/repos/'+repo+'/releases/latest',1048576,15000).catch(error=>{
      signal.throwIfAborted();
      const status=/^HTTP (\d+)/.exec(error.message)?.[1];
      throw Error(status?'GitHub 暂时没有应答（'+status+'），请稍后再试。':'连不上 GitHub，请检查网络后再试。',{cause:error});
    }));
    const version=release.tag_name?.slice(1);
    const asset=release.assets?.find(a=>a.name==='manifest.json');
    if(release.immutable!==true||release.draft||release.prerelease||!validVersion(version)||
      release.tag_name!=='v'+version||!/^sha256:[0-9a-f]{64}$/.test(asset?.digest)||
      !Number.isSafeInteger(asset.size)||asset.size<1||asset.size>1048576) throw Error('未能确认不可变发行记录。');
    const m=decode(await fixed(version,'manifest.json',asset.digest.slice(7),asset.size));
    if(!valid(m)||m.version!==version) throw Error('发行记录与清单不一致。');
    const installed=await transaction(db,selection)??current;
    if(compare(version,installed.version)<0) throw Error('远端清单比已安装版本旧。');
    if(version===installed.version) {
      if(canonical(installed)!==canonical(m)) throw Error('同版本摘要不一致。');
      return dialog(version===current.version?'当前已是最新完整版本 v'+version+'。':'已安装 v'+version+'，重新打开本卡生效。');
    }
    if(m.contentId!==bundled.contentId||m.cardId!==bundled.cardId){
      if(await dialog('v'+version+' 更换了世界内容\n需要下载新的角色卡并新建聊天。当前版本可以继续游玩。','查看新版'))
        window.parent.open('https://github.com/'+repo+'/releases/tag/v'+version,'_blank','noopener,noreferrer');
      return;
    }
    if(!await dialog('发现完整内容更新\nv'+current.version+' → v'+version+'\n确认后下载并校验资源。下次打开本卡生效。','下载更新')) return;
    try {
      await getFiles(m,true);
      signal.throwIfAborted();
      await transaction(db,selection,m);
    } finally {panel.remove();}
    await dialog('已安装 v'+version+'。本次游玩保持 v'+current.version+'，重新打开本卡生效。');
  } catch(error) {
    await dialog('检查或安装失败，当前版本已保留\n'+String(error.message).slice(0,160));
  }
}
async function moduleOf(bytes){
  const url=URL.createObjectURL(new Blob([bytes],{type:'text/javascript'}));
  try {return await import(url);} finally {URL.revokeObjectURL(url);}
}
async function launch(){
  let installed;
  try {
    show('正在读取本机里的 Soul Paradise…');
    db??=await openCache();
    installed=await transaction(db,selection);
    const m=installed??bundled;
    if(!valid(m)||m.contentId!==bundled.contentId||m.cardId!==bundled.cardId||compare(m.version,bundled.version)<0)
      throw Error('本机资源与这张卡不匹配。');
    const files=await getFiles(m);
    signal.throwIfAborted();
    const [engineModule,runtime]=await Promise.all([moduleOf(files['engine.js']),moduleOf(files['runtime.js'])]);
    const engine=engineModule.default;
    if(engine.contentId!==m.contentId) throw Error('内容指纹不一致。');
    signal.throwIfAborted();
    await runtime.start({engine,files,checkUpdates:()=>checkUpdates(m),version:m.version,signal});
    panel.remove();
  } catch(error) {
    if(signal.aborted) return;
    const why={changed_library:'其他窗口已换用另一份账本，请刷新页面。',storage_error:'无法读取浏览器账本，请检查存储权限。',storage_full:'存储空间不足。'};
    show('未能进入世界。'+(why[error.message]??String(error.message).slice(0,160)));
    choices.append(button('重试',launch,true));
    if(installed) choices.append(button('恢复卡内版本',async()=>{
      await transaction(db,selection,null);await launch();
    }));
    console.error('[Soul Paradise]',error);
  }
}
void launch();
