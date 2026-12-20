import { DatabaseSync } from 'node:sqlite';
import { createHash } from 'node:crypto';
import type { Branch } from './journal.ts';
import { complete, type Model } from './model.ts';

export class GameError extends Error {
  status: number;
  constructor(code: string, status = 400) {
    super(code);
    this.status = status;
  }
}

export function id(value: unknown): string {
  if (typeof value !== 'string' || !/^[a-zA-Z0-9_-]{1,100}$/.test(value)) throw new GameError('invalid_id');
  return value;
}

export function version(value: unknown): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0) throw new GameError('invalid_version');
  return value;
}

export type Input = Record<string, unknown>;

type Timeline = {
  close():void;
  snapshot(ref:Branch):{version:number};
  origin(ref:Branch):(Branch & {version:number})|null;
  fork(ref:Branch,at:number,branchId:string):Branch;
};

export type EntryPage = Branch & {
  pageId:string; actionId:string|null; version:number; text:string; words?:string; replyTo?:string;
  mode:'local'|'model'|'tavern'; requests:number; tokens?:number; viewer?:string;
};
type Context<P> = {
  pages:P[]; actionId:string|null; independent?:boolean;
  local:()=>string; prompt:(earlier:P[])=>string; interpret:(text:string)=>{text:string};
};

// 同一套分支边界、聊天锚点和生成请求。具体世界只负责提供当时的可见事实和解释返回文字。
export abstract class Session<L extends Timeline, Page extends EntryPage> {
  readonly libraryId:string;
  protected readonly db:DatabaseSync;
  protected readonly ledger:L;
  protected readonly model: Model | undefined;
  private readonly pending = new Map<string, {
    branchId: string; version: number; viewer: string; cue:string; controller: AbortController; result: Promise<{ page: Page }>;
  }>();

  protected constructor(file:string, model:Model|undefined, connect:(db:DatabaseSync)=>L) {
    this.model=model;
    this.db=new DatabaseSync(file);
    try {
      this.db.exec('PRAGMA busy_timeout = 5000');
      this.ledger=connect(this.db);
      this.libraryId=this.install();
    } catch (error) {
      this.db.close();
      throw error;
    }
  }

  private install() {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS library (
        slot INTEGER PRIMARY KEY CHECK(slot=1), identity TEXT NOT NULL
      ) STRICT;
      INSERT OR IGNORE INTO library VALUES (1,lower(hex(randomblob(16))));
      CREATE TABLE IF NOT EXISTS pages (
        seq INTEGER PRIMARY KEY, save_id TEXT NOT NULL, branch_id TEXT NOT NULL,
        page_id TEXT NOT NULL, version INTEGER NOT NULL, page TEXT NOT NULL,
        UNIQUE(save_id, page_id),
        FOREIGN KEY(save_id, branch_id, version) REFERENCES snapshots(save_id, branch_id, version)
      ) STRICT;
      CREATE TABLE IF NOT EXISTS generations (
        save_id TEXT NOT NULL, request_id TEXT NOT NULL, branch_id TEXT NOT NULL,
        version INTEGER NOT NULL, mode TEXT NOT NULL, stopped INTEGER NOT NULL DEFAULT 0, cue TEXT,
        PRIMARY KEY(save_id, request_id)
      ) STRICT;
      CREATE TABLE IF NOT EXISTS page_cuts (
        save_id TEXT NOT NULL, branch_id TEXT NOT NULL, last_seq INTEGER NOT NULL,
        PRIMARY KEY(save_id, branch_id)
      ) STRICT;
      CREATE TRIGGER IF NOT EXISTS freeze_parent_pages AFTER INSERT ON snapshots
      WHEN NEW.parent_branch IS NOT NULL BEGIN
        INSERT INTO page_cuts VALUES(NEW.save_id, NEW.branch_id, (SELECT COALESCE(MAX(seq),0) FROM pages));
      END;
    `);
    // 只在本库用于区分同一端口下的不同数据目录，不导出。
    const libraryId = String(this.db.prepare('SELECT identity FROM library WHERE slot=1').get()!.identity);
    if (!/^[0-9a-f]{32}$/.test(libraryId)) throw new Error('数据目录标识损坏。');
    return libraryId;
  }

  close() {
    for (const job of this.pending.values()) job.controller.abort();
    this.ledger.close();
  }

  protected branches(saveId: string) {
    return this.db.prepare(`
      SELECT branch_id, MAX(version) AS head FROM snapshots WHERE save_id=?
      GROUP BY branch_id ORDER BY MIN(rowid)
    `).all(saveId).map(row => ({ branchId: String(row.branch_id), version: Number(row.head) }));
  }

  // 沿父支回溯，每段只读分叉当时已经存在的正文。父支日后在原版本重抽也不改子支。
  protected lineage(ref: Branch, head: number) {
    const segments = [];
    let current = ref;
    let end = head;
    let lastPage = Number.MAX_SAFE_INTEGER;
    for (;;) {
      const parent = this.ledger.origin(current);
      segments.unshift({ ref: current, start: parent?.version ?? 0, end, lastPage });
      if (!parent) return segments;
      const cut = this.db.prepare('SELECT last_seq FROM page_cuts WHERE save_id=? AND branch_id=?')
        .get(current.saveId, current.branchId);
      lastPage = Math.min(lastPage, Number(cut?.last_seq ?? 0));
      current = { saveId: parent.saveId, branchId: parent.branchId };
      end = parent.version;
    }
  }

  protected fork(ref: Branch, at: number, branchId: string) {
    const head = this.ledger.snapshot(ref).version;
    const source = this.lineage(ref, head).findLast(item => item.start <= at && item.end >= at);
    if (!source) throw new GameError('invalid_version');
    const next = { saveId: ref.saveId, branchId };
    if (this.branches(ref.saveId).some(branch => branch.branchId === branchId)) {
      const origin = this.ledger.origin(next);
      if (origin?.branchId !== source.ref.branchId || origin.version !== at) throw new GameError('branch_exists', 409);
    } else {
      this.ledger.fork(source.ref, at, branchId);
    }
    return next;
  }

  protected visiblePages(path:ReturnType<Session<L, Page>['lineage']>) {
    return path.flatMap(segment => this.db.prepare(`
      SELECT page FROM pages WHERE save_id=? AND branch_id=? AND version<=? AND seq<=?
        AND COALESCE(json_extract(page, '$.viewer'), 'player')='player' ORDER BY seq
    `).all(segment.ref.saveId, segment.ref.branchId, segment.end, segment.lastPage)
      .map(row => JSON.parse(String(row.page)) as Page));
  }

  protected abstract context(ref:Branch,viewer:string,line:string):Context<Page>;

  private record(page: Page) {
    const saved = this.db.prepare(`
      INSERT INTO pages (save_id, branch_id, page_id, version, page)
      SELECT ?, ?, ?, ?, ? WHERE
        (SELECT MAX(version) FROM snapshots WHERE save_id=? AND branch_id=?)=?
        AND NOT EXISTS (SELECT 1 FROM generations WHERE save_id=? AND request_id=? AND (stopped=1 OR ?='local'))
    `).run(page.saveId, page.branchId, page.pageId, page.version, JSON.stringify(page),
      page.saveId, page.branchId, page.version, page.saveId, page.pageId, page.mode);
    if (!saved.changes && page.mode==='local' && this.db.prepare(
      'SELECT 1 FROM generations WHERE save_id=? AND request_id=?').get(page.saveId,page.pageId))
      throw new GameError('request_id_conflict',409);
    if (!saved.changes) throw new GameError('stale_version', 409);
    return { page };
  }

  private claim(ref: Branch, pageId: string, expected: number, mode: string, cue:string) {
    // 发请求前写入编号。意外退出后宁可提示重新生成，也不自动重复计费。
    const result = this.db.prepare(`
      INSERT OR IGNORE INTO generations(save_id, request_id, branch_id, version, mode, cue)
      SELECT ?, ?, ?, ?, ?, ? WHERE NOT EXISTS (SELECT 1 FROM pages WHERE save_id=? AND page_id=?)
    `).run(ref.saveId, pageId, ref.branchId, expected, mode, cue, ref.saveId, pageId);
    if (!result.changes) {
      const row = this.db.prepare('SELECT stopped FROM generations WHERE save_id=? AND request_id=?')
        .get(ref.saveId, pageId);
      throw new GameError(row?.stopped ? 'stopped' : 'request_interrupted', 409);
    }
  }

  protected stop(ref: Branch, requestId: string) {
    const result = this.db.prepare(`
      UPDATE generations SET stopped=1 WHERE save_id=? AND branch_id=? AND request_id=?
      AND NOT EXISTS (SELECT 1 FROM pages WHERE save_id=? AND page_id=?)
    `).run(ref.saveId, ref.branchId, requestId, ref.saveId, requestId);
    if (result.changes) this.pending.get(ref.saveId + ':' + requestId)?.controller.abort();
    return { stopped: !!result.changes };
  }

  protected tell(ref: Branch, input: Input) {
    const pageId = id(input.requestId);
    const expected = version(input.expectedVersion);
    const viewer = input.viewer === undefined ? 'player' : input.viewer;
    if (typeof viewer!=='string') throw new GameError('invalid_viewer');
    const line=viewer==='player' && input.mode!=='local' && typeof input.prompt==='string' ?
      input.prompt.trim().toWellFormed() : '';
    const replyTo=input.replyTo===undefined?undefined:id(input.replyTo);
    if (replyTo && !line) throw new GameError('invalid_context');
    const cue=createHash('sha256').update(JSON.stringify([line,replyTo])).digest('hex');
    const source: Branch & { viewer?: string } = viewer === 'player' ? ref : { ...ref, viewer };
    const modeId = (mode: string) => viewer === 'player' ? mode : mode + '/' + viewer;
    const prior = this.db.prepare('SELECT page FROM pages WHERE save_id = ? AND page_id = ?').get(ref.saveId, pageId);
    if (prior) {
      const page = JSON.parse(String(prior.page)) as Page;
      if (page.branchId !== ref.branchId || page.version !== expected || page.mode !== input.mode ||
          (page.viewer ?? 'player') !== viewer || page.replyTo!==replyTo || (page.words??'')!==line) {
        throw new GameError('request_id_conflict', 409);
      }
      return { page };
    }
    if (expected !== this.ledger.snapshot(ref).version) throw new GameError('stale_version',409);
    const {pages,actionId,independent,local,prompt,interpret}=this.context(ref,viewer,line);
    const earlier:Page[]=[];
    if (replyTo) {
      const at=new Map(pages.filter(p=>p.version===expected).map(p=>[p.pageId,p]));
      for (let key:string|undefined=replyTo;key && earlier.length<4;) {
        const page=at.get(key);
        if (!page || independent) throw new GameError('invalid_context');
        earlier.unshift(page);
        key=page.replyTo;
      }
    }
    const story=(text:string)=>({...interpret(text),...(line?{words:line}:{}),...(replyTo?{replyTo}:{})});
    if (input.op === 'finish') {
      const job = this.db.prepare(`
        SELECT cue FROM generations WHERE save_id=? AND branch_id=? AND request_id=? AND version=?
          AND stopped=0 AND mode=?
      `).get(ref.saveId, ref.branchId, pageId, expected, modeId('tavern'));
      if (!job || input.mode !== 'tavern') throw new GameError('request_interrupted', 409);
      if (job.cue!==cue) throw new GameError('request_id_conflict',409);
      if (typeof input.text !== 'string' || !input.text.trim()) {
        throw new GameError('invalid_text');
      }
      return this.record({
        ...source, version: expected, pageId, actionId,
        mode: 'tavern', requests: 1, ...story(input.text.trim()),
      } as Page);
    }
    if (input.mode === 'tavern') {
      this.claim(ref, pageId, expected, modeId(input.mode),cue);
      return { prompt: prompt(earlier), requestId: pageId };
    }
    if (input.mode === 'model' && this.model) {
      const key = ref.saveId + ':' + pageId;
      const active = this.pending.get(key);
      if (active) {
        if (active.branchId !== ref.branchId || active.version !== expected || viewer !== active.viewer || active.cue!==cue) throw new GameError('request_id_conflict', 409);
        return active.result;
      }
      this.claim(ref, pageId, expected, modeId('model'),cue);
      const controller = new AbortController();
      const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(90_000)]);
      const result = complete(this.model, prompt(earlier), signal)
        .catch(() => { throw new GameError(signal.aborted ? 'stopped' : 'model_failed', signal.aborted ? 409 : 502); })
        .then(body => {
          if (signal.aborted) throw new GameError('stopped', 409);
          if (this.ledger.snapshot(ref).version !== expected) throw new GameError('stale_version', 409);
          return this.record({
            ...source, version: expected, pageId, actionId, mode: 'model', requests: 1, ...body,...story(body.text),
          } as Page);
        }).finally(() => this.pending.delete(key));
      this.pending.set(key, { branchId: ref.branchId, version: expected, viewer, cue, controller, result });
      return result;
    }
    if (input.mode !== 'local') throw new GameError('model_unavailable', 503);
    const text = local();
    return this.record({
      ...source, version: expected, pageId, actionId, mode: 'local', requests: 0, text,
    } as Page);
  }

}
