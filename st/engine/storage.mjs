// 每次写入只替换有变化的块，元数据与所有变更在同一笔事务中提交。
// 不靠 beforeunload 保存，刷新时若有尚未完成的事务，只会读到完整的某一版。
const STORE='sqlite';
const BLOCK=64*1024;
const HEAD='head';

function failure(error) {
  if (error?.name==='QuotaExceededError') return Error('storage_full');
  return Error('storage_error',{cause:error});
}

export function openStore() {
  return new Promise((resolve,reject)=>{
    const request=indexedDB.open('soul-paradise-world',1);
    request.onupgradeneeded=()=>request.result.createObjectStore(STORE);
    request.onerror=()=>reject(failure(request.error));
    request.onsuccess=()=>{
      const db=request.result;
      db.onversionchange=()=>db.close();
      resolve(db);
    };
  });
}

function transaction(db,mode,act) {
  return new Promise((resolve,reject)=>{
    const tx=db.transaction(STORE,mode,{durability:'strict'});
    const store=tx.objectStore(STORE);
    let result,error;
    tx.oncomplete=()=>resolve(result);
    tx.onabort=()=>reject(error??failure(tx.error));
    tx.onerror=event=>{error??=failure(event.target.error);};
    const get=store.get(HEAD);
    get.onsuccess=()=>{
      try {result=act(store,get.result);}
      catch (reason) {error=reason instanceof DOMException?failure(reason):reason;tx.abort();}
    };
  });
}

export async function load(db,current,contentId) {
  const result=await transaction(db,'readonly',(store,head)=>{
    if (head===undefined) {
      if (current) throw Error('changed_library');
      // 有数据块却没有目录时不能按新档覆盖。
      return {count:store.count()};
    }
    // 内容换过版本，原账本按新规则读不通。首次打开时交给 save 换成新账本。
    if (!current&&head.contentId!==contentId) return {stale:head};
    if (head.contentId!==contentId || current&&current.libraryId!==head.libraryId) throw Error('changed_library');
    if (!Number.isSafeInteger(head.size)||head.size<=0||!Number.isSafeInteger(head.revision)||head.revision<1)
      throw Error('storage_error');
    if (current?.revision===head.revision) return {head:current};
    return {head,rows:store.getAll(IDBKeyRange.bound(0,Math.ceil(head.size/BLOCK)-1))};
  });
  if (result.count?.result) throw Error('storage_error');
  if (!result.rows) return {head:result.head,stale:result.stale};
  const {head}=result,blocks=result.rows.result;
  if (blocks.length!==Math.ceil(head.size/BLOCK)) throw Error('storage_error');
  const image=new Uint8Array(head.size);
  for (const [i,bytes] of blocks.entries()) {
    if (!(bytes instanceof Uint8Array)||bytes.length!==Math.min(BLOCK,image.length-i*BLOCK)) throw Error('storage_error');
    image.set(bytes,i*BLOCK);
  }
  return {head,image};
}

function changes(previous,next) {
  const updates=[];
  // SQLite 文件按整页分配，块首和文件长度都是四的倍数。
  const a=previous&&new Uint32Array(previous.buffer,previous.byteOffset,previous.length/4);
  const b=new Uint32Array(next.buffer,next.byteOffset,next.length/4);
  for (let start=0;start<next.length;start+=BLOCK) {
    const end=Math.min(start+BLOCK,next.length);
    let changed=!a||end>previous.length||end<previous.length&&end===next.length;
    for (let i=start/4;!changed&&i<end/4;i++) changed=a[i]!==b[i];
    // 使用 slice 避免 IndexedDB 为一个局部视图复制整个 SQLite 文件。
    if (changed) updates.push([start/BLOCK,next.slice(start,end)]);
  }
  return updates;
}

export function save(db,head,previous,image,libraryId,contentId,stale) {
  const updates=changes(previous,image);
  return transaction(db,'readwrite',(store,latest)=>{
    if (head&&(latest?.libraryId!==libraryId||latest?.contentId!==contentId)) throw Error('changed_library');
    const base=head??stale;
    if (latest?.revision!==base?.revision||stale&&latest.libraryId!==stale.libraryId) throw Error('stale_version');
    // 原数据块与新目录在同一笔事务里替换，中途失败时原账本仍完整。
    if (stale) store.clear();
    for (const [index,bytes] of updates) store.put(bytes,index);
    for (let i=Math.ceil(image.length/BLOCK);i<Math.ceil((previous?.length??0)/BLOCK);i++) store.delete(i);
    const next={libraryId,contentId,size:image.length,revision:(head?.revision??0)+1};
    store.put(next,HEAD);
    return next;
  });
}
