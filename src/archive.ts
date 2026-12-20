import { createHash } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import type { SoulLedger } from './ledger.ts';
import type { World } from './rules.ts';
import type { Page } from './narration.ts';
import { content } from './content.ts';
import type { GuestFile } from './guests.ts';

type SaveRow = { branchId: string; version: number; parent: string | null; state: World; pageCut?: number };
type Claim = { branchId: string; requestId: string; version: number; mode: string; stopped: number };
export type Journey = {
  snapshots: SaveRow[];
  events: ReturnType<SoulLedger['history']>;
  pages: Page[];
  requests: Claim[];
  guestFiles?: GuestFile[];
};

export const archiveFormat = 'soul-paradise/solo';
// 第四版的日程回执记整次休整的收支。旧版只记最后一段，不能用来核对整晚。
export const archiveVersion = 4;
export const contentVersion = content.version;

// 直接打开数据目录与读 .soul 用同一版本边界。仅新建的空库写入标记。
export function checkEdition(db:DatabaseSync, create=false) {
  const tables=db.prepare("SELECT name FROM sqlite_schema WHERE type='table'").all();
  if (create && !tables.length) {
    db.exec('BEGIN IMMEDIATE');
    try {
      db.exec('CREATE TABLE IF NOT EXISTS edition (slot INTEGER PRIMARY KEY CHECK(slot=1), version INTEGER, content TEXT) STRICT');
      db.prepare('INSERT OR IGNORE INTO edition VALUES(1,?,?)').run(archiveVersion,contentVersion);
      db.exec('COMMIT');
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  } else if (!tables.some(row=>row.name==='edition')) {
    throw new Error('数据目录缺少版本标记。请保留原件，使用同版游戏或在新目录开局。');
  }
  const row=db.prepare('SELECT version,content FROM edition WHERE slot=1').get();
  if (row?.version!==archiveVersion || row.content!==contentVersion)
    throw new Error('数据目录版本不匹配。请保留原件，使用同版游戏或在新目录开局。');
}

export function checksum(data: Journey) {
  return createHash('sha256').update(JSON.stringify(data)).digest('hex');
}

// 在同一个只读事务中冻结独立端。页码和截止点都重排为本档内的序号，舍弃同库聊天造成的空隙。
export function archive(db: DatabaseSync) {
  db.exec('BEGIN');
  try {
    checkEdition(db);
    const snapshots: SaveRow[] = db.prepare(`
      SELECT branch_id,version,parent_branch,state FROM snapshots WHERE save_id='solo' ORDER BY rowid
    `).all().map(row => ({
      branchId:String(row.branch_id), version:Number(row.version),
      parent:row.parent_branch === null ? null : String(row.parent_branch), state:JSON.parse(String(row.state)),
    }));
    if (!snapshots.length) throw new Error('还没有独立档。请先打开一次独立入口。');
    const events = db.prepare("SELECT entry FROM events WHERE save_id='solo' ORDER BY sequence").all()
      .map(row => JSON.parse(String(row.entry)));
    const pages: Page[] = db.prepare("SELECT page FROM pages WHERE save_id='solo' ORDER BY seq").all()
      .map(row => JSON.parse(String(row.page)));
    const cut = db.prepare(`
      SELECT count(*) AS n FROM pages WHERE save_id='solo' AND seq <=
        (SELECT last_seq FROM page_cuts WHERE save_id='solo' AND branch_id=?)
    `);
    for (const row of snapshots) {
      if (row.parent !== null) row.pageCut = Number(cut.get(row.branchId)?.n ?? 0);
    }
    // 进程和未完成的网络请求不随档迁移。原机器可继续生成，副本保留编号并拒收迟到回复。
    const finished = new Set(pages.map(page => page.pageId));
    const requests = db.prepare(`
      SELECT branch_id,request_id,version,mode,stopped FROM generations WHERE save_id='solo' ORDER BY rowid
    `).all().map(row => ({
      branchId:String(row.branch_id), requestId:String(row.request_id), version:Number(row.version),
      mode:String(row.mode), stopped:finished.has(String(row.request_id)) ? Number(row.stopped) : 1,
    }));
    const data: Journey = { snapshots, events, pages, requests };
    const files=db.prepare("SELECT hash,kind,body FROM guest_files WHERE save_id='solo' ORDER BY hash").all();
    if (files.length) data.guestFiles=files.map(row=>({
      hash:String(row.hash),kind:row.kind as GuestFile['kind'],body:String(row.body),
    }));
    return { format:archiveFormat, version:archiveVersion, content:contentVersion, sha256:checksum(data), data };
  } finally {
    db.exec('ROLLBACK');
  }
}
