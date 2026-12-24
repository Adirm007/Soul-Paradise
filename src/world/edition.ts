// 制卡工具和独立端使用同一份版本及完整模式标记。存档另由 game.ts 校验规则和内容。
declare const __SOUL_VERSION__: string;
export const worldVersion=typeof __SOUL_VERSION__==='string'?__SOUL_VERSION__:'0.5.0-v2';
export const sceneTag='【Soul Paradise · 现场提案】';
export const saveFormat=2;
export const worldEdition='world-v2-';

// 快照是唯一的完整状态。修订只保存指向快照的外键，避免在两个账本各扣一次钱。
// 同一快照可在分支起点重用，分支的第一次有效操作才分配新修订号。
export const ledgerSchema=`
CREATE TABLE IF NOT EXISTS v2_rev(
 chat TEXT NOT NULL, rev INTEGER NOT NULL, base INTEGER NOT NULL,
 branch TEXT NOT NULL, version INTEGER NOT NULL, message INTEGER NOT NULL DEFAULT -1,
 swipe INTEGER NOT NULL DEFAULT 0, ops_hash TEXT, text_hash TEXT, created INTEGER NOT NULL,
 PRIMARY KEY(chat,rev), UNIQUE(chat,branch,version),
 FOREIGN KEY(chat,branch,version) REFERENCES snapshots(save_id,branch_id,version)
) STRICT;
CREATE TABLE IF NOT EXISTS v2_head(
 chat TEXT PRIMARY KEY, rev INTEGER NOT NULL, branch TEXT NOT NULL,
 FOREIGN KEY(chat,rev) REFERENCES v2_rev(chat,rev)
) STRICT;
CREATE TABLE IF NOT EXISTS v2_anchor(
 chat TEXT NOT NULL, message INTEGER NOT NULL, swipe INTEGER NOT NULL, rev INTEGER NOT NULL,
 PRIMARY KEY(chat,message,swipe), FOREIGN KEY(chat,rev) REFERENCES v2_rev(chat,rev)
) STRICT;
CREATE TABLE IF NOT EXISTS v2_ops(
 chat TEXT NOT NULL, rev INTEGER NOT NULL, seq INTEGER NOT NULL, op TEXT NOT NULL,
 tier INTEGER, ok INTEGER NOT NULL, why TEXT, PRIMARY KEY(chat,rev,seq),
 FOREIGN KEY(chat,rev) REFERENCES v2_rev(chat,rev)
) STRICT;
CREATE TABLE IF NOT EXISTS v2_pending(
 chat TEXT NOT NULL, rev INTEGER NOT NULL, id TEXT NOT NULL, op TEXT NOT NULL, expires INTEGER NOT NULL,
 PRIMARY KEY(chat,rev,id), FOREIGN KEY(chat,rev) REFERENCES v2_rev(chat,rev)
) STRICT;
CREATE TRIGGER IF NOT EXISTS v2_record AFTER INSERT ON snapshots WHEN NEW.parent_branch IS NULL BEGIN
 INSERT INTO v2_rev(chat,rev,base,branch,version,message,swipe,ops_hash,text_hash,created)
 VALUES(NEW.save_id,json_extract(NEW.state,'$.v2.rev'),json_extract(NEW.state,'$.v2.base'),NEW.branch_id,NEW.version,
   coalesce(json_extract(NEW.state,'$.v2.anchor.messageId'),-1),coalesce(json_extract(NEW.state,'$.v2.anchor.swipeId'),0),
   json_extract(NEW.state,'$.v2.opsHash'),json_extract(NEW.state,'$.v2.textHash'),unixepoch());
 INSERT OR REPLACE INTO v2_head VALUES(NEW.save_id,json_extract(NEW.state,'$.v2.rev'),NEW.branch_id);
 INSERT OR REPLACE INTO v2_anchor SELECT chat,message,swipe,rev FROM v2_rev
   WHERE chat=NEW.save_id AND branch=NEW.branch_id AND version=NEW.version AND message>=0;
 INSERT INTO v2_ops SELECT NEW.save_id,json_extract(NEW.state,'$.v2.rev'),key,json_extract(value,'$.op'),
   json_extract(value,'$.tier'),json_extract(value,'$.ok'),json_extract(value,'$.why')
   FROM json_each(NEW.state,'$.v2.receipt.verdicts');
 INSERT INTO v2_pending SELECT NEW.save_id,json_extract(NEW.state,'$.v2.rev'),json_extract(value,'$.id'),
   json_extract(value,'$.op'),json_extract(value,'$.expires') FROM json_each(NEW.state,'$.v2.narrative.pending');
END;`;
