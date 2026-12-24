import initSqlJs from 'sql.js/dist/sql-wasm-browser.js';
import { WorldGame, edition } from '../../src/world/game.ts';
import { library } from '../../src/world/library.ts';
import { GameError } from '../../src/session.ts';
import { GuestFileError } from '../../src/guest-png.ts';
import { openStore, load, save } from './storage.mjs';

export { renderSegments, loadLoreBook, parseReply, hashOps, opLabel } from '../../src/world/narrative-sync.ts';
export const contentId=edition(library);

const links=new Set(['link.stat','ingest','checkout','confirm']);
function inputOf(request) {
  // 与原 HTTP 接口保持一致。入参和回包都不允许共享引用，避免 UI 改到规则表。
  const text=JSON.stringify(request);
  if (!text) throw Error('invalid_request');
  const value=JSON.parse(text);
  if (!value||typeof value!=='object'||Array.isArray(value)) throw Error('invalid_request');
  const guest=value.op==='guestPreview'||value.op==='guestSave';
  const limit=guest?24*1024*1024:links.has(value.op)?262144:65536;
  if (Buffer.byteLength(text)>limit) throw Error('request_too_large');
  return value;
}

function problem(error) {
  if (error instanceof GameError||error instanceof GuestFileError) return error;
  if (['changed_library','stale_version','storage_error','storage_full'].includes(error?.message)) return error;
  return Error(error instanceof SyntaxError||error instanceof TypeError?'invalid_request':'storage_error',{cause:error});
}

export async function openEngine(wasmBytes) {
  const SQL=await initSqlJs({wasmBinary:wasmBytes});
  const store=await openStore().catch(error=>{throw problem(error);});
  let head,image,stale,db,game;
  function release() {
    game?.close();
    game=db=undefined;
  }
  async function flush() {
    const next=db.export();
    head=await save(store,head,image,next,game.libraryId,contentId,stale);
    image=next;
    stale=undefined;
  }
  async function refresh() {
    const snapshot=await load(store,head,contentId);
    if (game&&head===snapshot.head) return;
    release();
    stale=snapshot.stale;
    if (snapshot.image) image=snapshot.image;
    head=snapshot.head;
    db=new SQL.Database(image);
    game=new WorldGame(db);
    if (!head) await flush();
    else if (game.libraryId!==head.libraryId) throw Error('changed_library');
  }
  try {
    // 两个新标签页同时建库时，率先提交者决定 libraryId。
    try {await refresh();}
    catch (error) {
      if (error.message!=='stale_version') throw error;
      await refresh();
    }
  } catch (error) {
    release();
    store.close();
    throw problem(error);
  }

  const count=()=>db.exec('SELECT total_changes()')[0].values[0][0];
  async function handle(input) {
    try {
      await refresh();
      const initial=count();
      const result=JSON.parse(JSON.stringify(await game.handle(input)));
      if (count()!==initial) await flush();
      return result;
    } catch (error) {
      // 包括配额耗尽、并行写冲突。丢弃未落盘的内存数据库，下次从最后一次提交恢复。
      release();
      throw problem(error);
    }
  }

  // 地图和原生聊天共用同一条串行队列。跨窗口则由 IndexedDB 事务比较修订号。
  let queue=Promise.resolve(),closed=false;
  return {
    libraryId:game.libraryId,
    async request(input) {
      if (closed) throw Error('engine_closed');
      const data=inputOf(input);
      const result=queue.then(()=>handle(data));
      queue=result.catch(()=>{});
      return result;
    },
    async close() {
      closed=true;
      await queue;
      release();
      store.close();
    },
  };
}
