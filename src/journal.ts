import { DatabaseSync } from 'node:sqlite';
import { isDeepStrictEqual } from 'node:util';
export type Branch = { saveId: string; branchId: string };
export type Request<A> = Branch & { actionId: string; expectedVersion: number; action: A };
export type Result = { ok: true; version: number } | { ok: false; version: number; reason: string };
type Entry<A,T> = Request<A> & { result: Result; turn?: T };

function encode(value: unknown) {
  const json = JSON.stringify(value);
  if (!isDeepStrictEqual(JSON.parse(json), value)) {
    throw new TypeError('无法无损保存动作或状态');
  }
  return json;
}

function requireIds(...ids: string[]) {
  if (ids.some(id => typeof id !== 'string' || !id.trim() || id.includes('\0') || !id.isWellFormed())) {
    throw new TypeError('需要非空且有效的标识');
  }
}

// 规则只改本次读出的副本。行动、快照与附带资源共用一笔事务。
export abstract class Journal<W extends object, A, Setup, T, F=never> {
  protected readonly db: DatabaseSync;
  protected abstract createWorld(setup: Setup): W;
  protected abstract resolve(state: W, action: A): { reason?: string; turn?: T };
  protected rejected(action: A): A { return action; }
  protected saveFiles(saveId: string, files: F[]) {}

  constructor(file: string | DatabaseSync) {
    this.db = typeof file === 'string' ? new DatabaseSync(file) : file;
    this.db.exec(`
      PRAGMA busy_timeout = 5000;
      CREATE TABLE IF NOT EXISTS guest_files (
        save_id TEXT NOT NULL, hash TEXT NOT NULL, kind TEXT NOT NULL, body TEXT NOT NULL,
        PRIMARY KEY(save_id, hash)
      ) STRICT;
      CREATE TABLE IF NOT EXISTS snapshots (
        save_id TEXT NOT NULL, branch_id TEXT NOT NULL, version INTEGER NOT NULL,
        state TEXT NOT NULL, parent_branch TEXT,
        PRIMARY KEY (save_id, branch_id, version)
      ) STRICT;
      CREATE TABLE IF NOT EXISTS events (
        sequence INTEGER PRIMARY KEY,
        save_id TEXT NOT NULL, branch_id TEXT NOT NULL, action_id TEXT NOT NULL,
        entry TEXT NOT NULL,
        UNIQUE (save_id, branch_id, action_id)
      ) STRICT;
    `);
  }

  close() {
    this.db.close();
  }

  private write<T>(operation: () => T): T {
    // 先取得写锁，再读版本和动作，避免两个连接基于同一份旧余额提交。
    this.db.exec('BEGIN IMMEDIATE');
    try {
      const value = operation();
      this.db.exec('COMMIT');
      return value;
    } catch (error) {
      this.db.exec('ROLLBACK');
      throw error;
    }
  }

  private save({ saveId, branchId }: Branch, version: number, state: W, parent: string | null = null) {
    this.db.prepare('INSERT INTO snapshots VALUES (?, ?, ?, ?, ?)')
      .run(saveId, branchId, version, encode(state), parent);
  }

  private exists({ saveId, branchId }: Branch) {
    requireIds(saveId, branchId);
    const row = this.db.prepare('SELECT 1 FROM snapshots WHERE save_id = ? AND branch_id = ? LIMIT 1')
      .get(saveId, branchId);
    return !!row;
  }

  create(ref: Branch, setup: Setup, ifMissing = false) {
    this.write(() => {
      if (this.exists(ref)) {
        if (ifMissing) return;
        throw new Error('分支已存在');
      }
      this.save(ref, 0, this.createWorld(setup));
    });
  }

  fork(source: Branch, version: number, branchId: string): Branch {
    return this.write(() => {
      const target = { saveId: source.saveId, branchId };
      if (this.exists(target)) throw new Error('分支已存在');
      this.save(target, version, this.read(source, version).state, source.branchId);
      return target;
    });
  }

  origin({ saveId, branchId }: Branch) {
    requireIds(saveId, branchId);
    const first = this.db.prepare(`
      SELECT parent_branch, version FROM snapshots WHERE save_id = ? AND branch_id = ?
      ORDER BY version LIMIT 1
    `).get(saveId, branchId);
    if (!first) throw new Error('存档或分支不存在');
    return first.parent_branch === null
      ? null
      : { saveId, branchId: String(first.parent_branch), version: Number(first.version) };
  }

  private read({ saveId, branchId }: Branch, version?: number) {
    requireIds(saveId, branchId);
    const row = this.db.prepare(`
      SELECT version, state FROM snapshots WHERE save_id = ? AND branch_id = ?
      AND version <= ? ORDER BY version DESC LIMIT 1
    `).get(saveId, branchId, version ?? Number.MAX_SAFE_INTEGER);
    if (!row || (version !== undefined && row.version !== version)) {
      throw new Error('存档、分支或版本不存在');
    }
    return { version: Number(row.version), state: JSON.parse(String(row.state)) as W };
  }

  snapshot(ref: Branch, atVersion?: number) {
    const { version, state } = this.read(ref, atVersion);
    return { ...state, version };
  }

  history({ saveId, branchId }: Branch): Entry<A,T>[] {
    requireIds(saveId, branchId);
    return this.db.prepare(`
      SELECT entry FROM events WHERE save_id = ? AND branch_id = ? ORDER BY sequence
    `).all(saveId, branchId).map(row => JSON.parse(String(row.entry)));
  }

  submit(request: Request<A>, files:F[]=[]): Result {
    const { saveId, branchId, actionId, expectedVersion, action } = request;
    requireIds(saveId, branchId, actionId);
    if (!Number.isSafeInteger(expectedVersion) || expectedVersion < 0) {
      throw new TypeError('需要有效的预期版本');
    }
    return this.write(() => {
      const prior = this.db.prepare(`
        SELECT entry FROM events WHERE save_id = ? AND branch_id = ? AND action_id = ?
      `).get(saveId, branchId, actionId);
      if (prior) {
        const entry = JSON.parse(String(prior.entry)) as Entry<A,T>;
        const compared=entry.result.ok ? action : this.rejected(action);
        if (entry.expectedVersion === request.expectedVersion && isDeepStrictEqual(entry.action, compared)) {
          return entry.result;
        }
        return { ok: false, version: this.read(request).version, reason: 'action_id_conflict' };
      }

      const { state, version } = this.read(request);
      const {reason,turn} = request.expectedVersion === version ? this.resolve(state,action) : {reason:'stale_version'};
      const result:Result = reason ? {ok:false, version, reason} : {ok:true,version:version+1};
      const entry: Entry<A,T> = {saveId,branchId,actionId,expectedVersion,action,result};
      if (result.ok) {
        if (turn!==undefined) entry.turn=turn;
        if (files.length) this.saveFiles(saveId,files);
        this.save(request,result.version,state);
      } else entry.action=this.rejected(action);
      this.db.prepare(`
        INSERT INTO events (save_id, branch_id, action_id, entry) VALUES (?, ?, ?, ?)
      `).run(saveId, branchId, actionId, encode(entry));
      return result;
    });
  }
}
