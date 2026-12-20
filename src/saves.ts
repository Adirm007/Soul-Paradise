import { constants, copyFileSync, existsSync, linkSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { isDeepStrictEqual } from 'node:util';
import { archive, archiveFormat, archiveVersion, checksum, contentVersion, type Journey } from './archive.ts';
import { Game, id, version } from './game.ts';
import { verifyJourney } from './verify-save.ts';
import { storeGuestFiles } from './guests.ts';

export function packSolo(file: string) {
  if (!existsSync(file)) throw new Error('找不到原始存档。请确认数据目录。');
  const db = new DatabaseSync(file, {readOnly:true});
  try {
    db.exec('PRAGMA busy_timeout = 5000');
    return archive(db);
  } finally { db.close(); }
}

function unpack(input: unknown): Journey {
  if (!input || typeof input !== 'object' || !('format' in input) || input.format !== archiveFormat)
    throw new Error('无法识别独立存档。请选择导出的 .soul 文件。');
  const file = input as ReturnType<typeof archive>;
  if (file.version!==archiveVersion) throw new Error('存档格式版本不兼容。请使用与存档对应的游戏版本。');
  if (!file.data || file.sha256 !== checksum(file.data)) throw new Error('存档校验失败。请重新复制原文件。');
  if (file.content!==contentVersion) throw new Error('缺少匹配的内容包。请核对东桥和雪路版本。');
  verifyJourney(file.data);
  return file.data;
}

// 只向本版游戏自己建好的表写入。原库、其他存档、模型地址及连接配置都不随档移动。
function populate(file: string, data: Journey) {
  new Game(file).close();
  const db = new DatabaseSync(file);
  try {
    db.exec('BEGIN IMMEDIATE');
    if (data.guestFiles) storeGuestFiles(db,'solo',data.guestFiles);
    const snapshot = db.prepare(`
      INSERT INTO snapshots(save_id,branch_id,version,state,parent_branch) VALUES('solo',?,?,?,?)
    `);
    const cut = db.prepare("UPDATE page_cuts SET last_seq=? WHERE save_id='solo' AND branch_id=?");
    for (const row of data.snapshots) {
      snapshot.run(id(row.branchId), version(row.version), JSON.stringify(row.state), row.parent);
      if (row.parent !== null) cut.run(version(row.pageCut), row.branchId);
    }
    const event = db.prepare("INSERT INTO events(save_id,branch_id,action_id,entry) VALUES('solo',?,?,?)");
    for (const entry of data.events) event.run(id(entry.branchId), id(entry.actionId), JSON.stringify(entry));
    const page = db.prepare("INSERT INTO pages(save_id,branch_id,page_id,version,page) VALUES('solo',?,?,?,?)");
    for (const p of data.pages) page.run(id(p.branchId), id(p.pageId), version(p.version), JSON.stringify(p));
    const request = db.prepare(`
      INSERT INTO generations(save_id,branch_id,request_id,version,mode,stopped) VALUES('solo',?,?,?,?,?)
    `);
    for (const r of data.requests) request.run(id(r.branchId), id(r.requestId), version(r.version), r.mode, r.stopped);
    db.exec('COMMIT');
  } finally { db.close(); }
}

async function reopen(file: string, data: Journey) {
  if (!isDeepStrictEqual(packSolo(file).data, data)) throw new Error('迁移后历史不一致。');
  const game = new Game(file);
  try {
    const branches = new Set(data.snapshots.map(row => row.branchId));
    for (const branchId of branches) await game.handle({op:'open',saveId:'solo',branchId});
    return { branches:branches.size, snapshots:data.snapshots.length, events:data.events.length, pages:data.pages.length };
  } finally { game.close(); }
}

export async function restoreSolo(input: unknown, folder: string) {
  const data = unpack(input);
  const target = join(folder, 'game.sqlite');
  const checkTarget = () => {
    if (['','-journal','-wal','-shm'].some(suffix => existsSync(target + suffix)))
      throw new Error('目标已有存档或正在使用，请改用新的数据目录。');
  };
  checkTarget();
  mkdirSync(folder, {recursive:true});
  const staging = mkdtempSync(join(folder, '.restore-'));
  const file = join(staging,'game.sqlite');
  try {
    populate(file, data);
    const report = await reopen(file, data);
    checkTarget();
    // 在目标所在卷发布已关库的完整文件。无硬链接支持的介质仍须排他创建。
    try { linkSync(file,target); }
    catch (error) {
      if (!['ENOTSUP','EPERM','ENOSYS','EOPNOTSUPP'].includes((error as NodeJS.ErrnoException).code ?? '')) throw error;
      copyFileSync(file,target,constants.COPYFILE_EXCL);
    }
    return report;
  } finally {
    rmSync(staging, {recursive:true, force:true});
  }
}
