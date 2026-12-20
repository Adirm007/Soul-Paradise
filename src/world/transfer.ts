import { guestId, guestIndex, storeGuestFiles, type GuestFile } from '../guest-store.ts';
import { createHash } from 'node:crypto';
import { constants, copyFileSync, existsSync, linkSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { isDeepStrictEqual } from 'node:util';
import { id, version } from '../session.ts';
import { WorldGame, WorldLedger, checkEdition, edition, worldStory, type LinkedPage } from './game.ts';
import { library, type Library } from './library.ts';
import { validAction, validOp } from './commands.ts';
import { fields } from './planning.ts';
import type { Page } from './story.ts';
import { hashOps } from './narrative-sync.ts';
import { saveFormat } from './edition.ts';
import type { WorldState } from './scene.ts';
import { observe } from './simulation.ts';

const format='soul-paradise/world';
const saveId='solo';
const digest=(text:string)=>createHash('sha256').update(text).digest('hex');
export const checksum=(data:unknown)=>digest(JSON.stringify(data));
type Step=ReturnType<WorldLedger['history']>[number] & {state?:string;rev?:number};
type Origin={branchId:string;at:number;cut:number};
type Book={branchId:string;parent:Origin|null;initial:string;events:Step[];v2:WorldState};
type Claim={branchId:string;requestId:string;version:number;mode:string;stopped:number;cue:string};
type RecordSet={seed:string;files?:GuestFile[];branches:Book[];pages:LinkedPage[];requests:Claim[]};

function insist(condition:unknown):asserts condition {
  if (!condition) throw new Error('历史记录无效，或与本版规则重算的结果不一致。');
}

// 每步只带动作、回执与当时全场的摘要。地图从种子重建，导入时不接受外部提供的余额或快照。
function collect(db:DatabaseSync):RecordSet {
  const seed=db.prepare("SELECT json_extract(state,'$.seed') AS seed FROM snapshots WHERE save_id=? AND branch_id='main' AND version=0").get(saveId)?.seed;
  if (typeof seed!=='string') throw new Error('尚未建立独立档，请先打开独立入口。');
  const cut=db.prepare('SELECT COUNT(*) AS n FROM pages WHERE save_id=? AND seq<=(SELECT last_seq FROM page_cuts WHERE save_id=? AND branch_id=?)');
  const branches=new Map<string,Book>();
  const states=new Map<string,{hash:string;rev:number}>();
  for (const row of db.prepare('SELECT branch_id,version,parent_branch,state FROM snapshots WHERE save_id=? ORDER BY rowid').iterate(saveId)) {
    const branchId=String(row.branch_id),at=Number(row.version),hash=digest(String(row.state));
    const v2=(JSON.parse(String(row.state)) as {v2:WorldState}).v2;
    insist(v2?.version===saveFormat && Number.isSafeInteger(v2.rev) && Number.isSafeInteger(v2.base));
    if (!branches.has(branchId)) {
      const parent=row.parent_branch===null?null:{branchId:String(row.parent_branch),at,cut:Number(cut.get(saveId,saveId,branchId)!.n)};
      branches.set(branchId,{branchId,parent,initial:hash,events:[],v2});
    } else {
      states.set(branchId+':'+at,{hash,rev:v2.rev});
      branches.get(branchId)!.v2=v2;
    }
  }
  for (const row of db.prepare('SELECT entry FROM events WHERE save_id=? ORDER BY sequence').iterate(saveId)) {
    const event:Step=JSON.parse(String(row.entry));
    if (event.result.ok) {
      const key=event.branchId+':'+event.result.version;
      const hash=states.get(key);
      insist(hash && states.delete(key));
      event.state=hash.hash;event.rev=hash.rev;
    }
    branches.get(event.branchId)!.events.push(event);
  }
  insist(!states.size);
  const pages:Page[]=db.prepare('SELECT page FROM pages WHERE save_id=? ORDER BY seq').all(saveId).map(r=>JSON.parse(String(r.page)));
  const finished=new Set(pages.map(p=>p.pageId));
  const requests:Claim[]=db.prepare('SELECT * FROM generations WHERE save_id=? ORDER BY rowid').all(saveId).map(r=>({
    branchId:String(r.branch_id),requestId:String(r.request_id),version:Number(r.version),mode:String(r.mode),
    stopped:finished.has(String(r.request_id))?Number(r.stopped):1,cue:String(r.cue),
  }));
  const files=db.prepare('SELECT hash,kind,body FROM guest_files WHERE save_id=? ORDER BY hash').all(saveId)
    .map(r=>({hash:String(r.hash),kind:r.kind as GuestFile['kind'],body:String(r.body)}));
  return {seed,branches:Array.from(branches.values()),pages,requests,...(files.length?{files}:{})};
}

export function pack(file:string,kit:Library=library) {
  if (!existsSync(file)) throw new Error('找不到世界存档。');
  const db=new DatabaseSync(file,{readOnly:true});
  try {
    db.exec('PRAGMA busy_timeout = 5000; BEGIN');
    checkEdition(db,kit);
    const data=collect(db);
    return {format,version:saveFormat,edition:edition(kit),sha256:checksum(data),data};
  } finally {db.close();}
}

function replay(ledger:WorldLedger,db:DatabaseSync,data:RecordSet) {
  const assets=guestIndex(data.files);
  if(data.files) storeGuestFiles(db,saveId,data.files);
  // 支线之间允许提交顺序交错。修订必须全档唯一连续、同支严格递增。
  const revisions=data.branches.flatMap(b=>b.events.flatMap(e=>e.result.ok?[version(e.rev)]:[])).sort((a,b)=>a-b);
  insist(revisions.every((n,i)=>n===i+1));
  const parents=new Map<string,Origin|null>();
  const turnFor=new Map<string,Step|null>();
  const slot=(branch:string,at:number)=>branch+':'+at;
  const changeCut=db.prepare('UPDATE page_cuts SET last_seq=? WHERE save_id=? AND branch_id=?');
  for (const book of data.branches) {
    const ref={saveId,branchId:id(book.branchId)},parent=book.parent;
    let last:Step|null=null;
    if (!parent) {
      insist(!parents.size && book.branchId==='main');
      ledger.create(ref,data.seed);
    } else {
      const key=slot(id(parent.branchId),version(parent.at));
      insist(turnFor.has(key) && version(parent.cut)<=data.pages.length);
      last=turnFor.get(key)!;
      ledger.fork({saveId,branchId:parent.branchId},parent.at,book.branchId);
      changeCut.run(parent.cut,saveId,book.branchId);
    }
    parents.set(book.branchId,parent);
    turnFor.set(slot(book.branchId,parent?.at??0),last);
    let base=ledger.snapshot(ref).v2.rev;
    for (const event of book.events) {
      insist(event.branchId===book.branchId && event.saveId===saveId);
      const a=event.action;
      if(a.type==='guest') {
        if (a.move==='rejected') insist(!event.result.ok && fields(a,['type','move','fingerprint']) && /^[a-f0-9]{64}$/.test(a.fingerprint));
        else if (a.move==='remove') insist(event.result.ok && validAction(a,ledger.kit));
        else {
          insist(event.result.ok && (a.move==='create' || a.move==='update') && fields(a,['type','move','id','identity']) &&
            fields(a.identity,['name','talent','nightborn','sheet','images']) && assets.valid(a.identity));
          if (a.move==='create') insist(a.id===guestId(saveId,book.branchId,event.actionId));
        }
      } else insist(validAction(a,ledger.kit));
      if (event.result.ok) insist(event.rev!==undefined && event.rev>base);
      else insist(event.rev===undefined);
      const result=ledger.replay({...ref,actionId:id(event.actionId),expectedVersion:version(event.expectedVersion),action:event.action},event.rev);
      insist(isDeepStrictEqual(result,event.result));
      if (result.ok) {
        const v=ledger.snapshot(ref,result.version).v2;
        insist(v.rev===event.rev && v.base===base);base=v.rev;
        turnFor.set(slot(book.branchId,result.version),event);
      }
    }
    insist(isDeepStrictEqual(ledger.snapshot(ref).v2,book.v2));
  }
  db.prepare('UPDATE v2_head SET rev=?,branch=(SELECT branch FROM v2_rev WHERE chat=? AND rev=?) WHERE chat=?')
    .run(revisions.length,saveId,revisions.length,saveId);

  insist(assets.complete());
  const pages=new Map<string,{page:LinkedPage;seq:number}>();
  const putPage=db.prepare('INSERT INTO pages(save_id,branch_id,page_id,version,page) VALUES(?,?,?,?,?)');
  for (const page of data.pages) {
    insist(fields(page,['saveId','branchId','pageId','version','mode','text','words','replyTo','actionId','requests','tokens','offer','corrected','speaker',
      'ops','opsHash','textHash','settle','pending','verdicts','hooks','rev','baseRev','issues','found']));
    const key=slot(id(page.branchId),version(page.version)),last=turnFor.get(key);
    insist(page.saveId===saveId && last!==undefined && page.actionId===(last?.actionId??null));
    insist(typeof page.text==='string' && page.text.length>0 && page.text.length<=12000 && page.text.isWellFormed());
    insist(page.words===undefined || typeof page.words==='string' && page.words.length>0 && page.words.length<=2000 &&
      page.words===page.words.trim() && page.words.isWellFormed());
    const ownCut=parents.get(page.branchId)?.cut??0;
    insist(ownCut<=pages.size);
    if (page.replyTo!==undefined) {
      const earlier=pages.get(id(page.replyTo));
      insist(earlier && earlier.page.version<=page.version && page.words);
      let branch=page.branchId;
      while (branch!==earlier.page.branchId) {
        const parent=parents.get(branch);
        insist(parent && earlier.seq<=parent.cut && page.version<=parent.at);
        branch=parent.branchId;
      }
    }
    const s=ledger.snapshot({saveId,branchId:page.branchId},page.version);
    const context=worldStory(s,ledger.kit,last?.turn,page.words??'');
    if (page.mode!=='local') insist(context.validSpeaker(page));
    if (page.ops!==undefined) {
      insist(page.mode!=='local' && Array.isArray(page.ops) && page.ops.every(validOp) && page.opsHash===hashOps(page.ops));
      const step=turnFor.get(slot(page.branchId,page.version+1));
      insist(step?.action.type==='world_reply' && step.actionId==='page_'+digest(page.pageId) &&
        step.rev===page.rev && page.baseRev===s.v2.rev && isDeepStrictEqual(step.action.ops,page.ops) &&
        step.action.textHash===page.textHash && step.action.prose===page.text && step.action.found===page.found &&
        isDeepStrictEqual(step.action.issues,page.issues));
      const settled=ledger.snapshot({saveId,branchId:page.branchId},page.version+1).v2;
      insist(isDeepStrictEqual(settled.receipt?.verdicts,page.verdicts));
    } else insist(page.rev===undefined && page.baseRev===undefined && !page.pending && !page.settle);
    if (page.replyTo) {
      const parentPage=pages.get(page.replyTo)!.page;
      if (parentPage.version!==page.version) {
        const parentStep=turnFor.get(slot(page.branchId,parentPage.version+1))??
          turnFor.get(slot(parentPage.branchId,parentPage.version+1));
        insist(parentPage.rev!==undefined && parentPage.rev===parentStep?.rev && parentPage.rev<=s.v2.rev);
      }
    }
    if (page.mode==='local') {
      insist(page.requests===0 && !page.offer && !page.words && page.text===context.local() && page.corrected===undefined);
    } else {
      insist((page.mode==='model'||page.mode==='tavern') && page.requests===1);
      insist(page.corrected===undefined || page.corrected===true && !page.offer);
    }
    if (page.tokens!==undefined) insist(page.mode==='model' && version(page.tokens)>=0);
    if (page.offer!==undefined) {
      const {action,fallback}=page.offer;
      insist(validAction(action,ledger.kit));
      if (action.type==='bond') {
        const target=observe(s,ledger.kit).targets.findIndex(p=>p.id===action.id)+1;
        const proposed=context.interpret(JSON.stringify({bond:{target,words:action.words,delta:action.delta}}));
        insist(proposed.text===page.text && isDeepStrictEqual(proposed.offer,page.offer));
      } else if (action.type==='explore') {
        // 只保存能落地的方案。无效委托保留原建筑，无法布置的原案则按当时的空位另选。
        const plans=fallback?[{...action.idea,event:{}},{}]:[action.idea];
        insist(fallback===undefined || fallback===true);
        insist(plans.some(place=>{
          const proposed=context.interpret(JSON.stringify({place}));
          return proposed.text===page.text && isDeepStrictEqual(proposed.offer,page.offer);
        }));
      } else if (action.type==='annex') {
        // 替代案只存实际能落地的房间和记号。重新验证当时确有无法安排的约见。
        const {idea}=action;
        const offers=fallback && idea.clue && !idea.event && ledger.kit.errands.length?
          ['here','there'].map(speaker=>({...idea,event:{speaker,motive:ledger.kit.errands[0]!.id}})):[idea];
        insist(offers.some(annex=>{
          const proposed=context.interpret(JSON.stringify({annex}));
          return page.text===proposed.text && isDeepStrictEqual(page.offer,proposed.offer);
        }));
      } else {
        const scene=observe(s,ledger.kit);
        const route=scene.routes.find(r=>r.address===page.offer!.address);
        const room=scene.roomRoutes.find(r=>r.id===page.offer!.address);
        if (room || route) {
          const proposed=context.interpret(JSON.stringify(room?{annex:{name:room.name}}:{place:{name:route!.name,exit:route!.exit}}));
          insist(page.text===proposed.text && isDeepStrictEqual(page.offer,proposed.offer));
        } else if (action.type==='shortcut' && !action.access) {
          const target=scene.shortcuts.find(r=>r.action.to===action.to);
          insist(target);
          const proposed=context.interpret(JSON.stringify({shortcut:{name:target.name}}));
          insist(page.text===proposed.text && isDeepStrictEqual(page.offer,proposed.offer));
        } else {
          // 重新按本轮的称呼、话题和原话选一次，避免同名对象或同一动作的不同路线串页。
          const options=context.menu();
          const words=action.type==='choose'?action.words:undefined;
          const choice=options.findIndex(o=>words===undefined?isDeepStrictEqual(o,page.offer):
            o.action.type==='choose' && action.type==='choose' && o.action.id===action.id && o.address===page.offer!.address)+1;
          insist(choice);
          const proposed=context.interpret(JSON.stringify({choice,words}));
          const old=action.type==='go' && scene.exits.find(e=>e.id===action.to && e.exit===action.exit);
          const known=old && context.interpret(JSON.stringify({place:{name:old.name}}));
          insist(proposed.text===page.text && isDeepStrictEqual(proposed.offer,page.offer) ||
            known && known.text===page.text && isDeepStrictEqual(known.offer,page.offer));
        }
      }
    }
    const seq=putPage.run(saveId,page.branchId,id(page.pageId),page.version,JSON.stringify(page)).lastInsertRowid;
    pages.set(page.pageId,{page,seq:Number(seq)});
  }
  const putRequest=db.prepare('INSERT INTO generations VALUES(?,?,?,?,?,?,?)');
  for (const job of data.requests) {
    const entry=pages.get(id(job.requestId));
    insist(turnFor.has(slot(id(job.branchId),version(job.version))) && ['model','tavern'].includes(job.mode));
    insist(typeof job.cue==='string' && /^[a-f0-9]{64}$/.test(job.cue));
    if (entry) {
      const {page}=entry;
      insist(job.stopped===0 && page.mode===job.mode && page.branchId===job.branchId && page.version===job.version);
      insist(checksum([page.words??'',page.replyTo])===job.cue);
      pages.delete(job.requestId);
    } else insist(job.stopped===1);
    putRequest.run(saveId,job.requestId,job.branchId,job.version,job.mode,job.stopped,job.cue);
  }
  insist(Array.from(pages.values()).every(e=>e.page.mode==='local'));
  // 比较重算产生的初始态、所有逐步摘要、回执、分支与页序，也拒绝重复动作编号和多余字段。
  insist(isDeepStrictEqual(data,collect(db)));
}

function rebuild(input:unknown,kit:Library,folder?:string) {
  const source=input as ReturnType<typeof pack>;
  if (!source || source.format!==format || source.version!==saveFormat || source.edition!==edition(kit))
    throw new Error('存档版本或内容不匹配。请保留旧档，使用同版本与同一组扩展包，旧版请另开新档。');
  if (!fields(source,['format','version','edition','sha256','data']) || !source.data ||
      !fields(source.data,['seed','files','branches','pages','requests']) ||
      !Array.isArray(source.data.branches) || !Array.isArray(source.data.pages) || !Array.isArray(source.data.requests) ||
      (source.data.files!==undefined && !Array.isArray(source.data.files)) || source.sha256!==checksum(source.data))
    throw new Error('存档校验失败。请核对原件。');
  const target=folder?resolve(folder,'world.sqlite'):undefined;
  if (target && existsSync(target)) throw new Error('目的地已有存档，请选择新目录。');
  const root=target?dirname(target):tmpdir();
  mkdirSync(root,{recursive:true});
  const temp=mkdtempSync(join(root,'.world-import-'));
  const file=join(temp,'world.sqlite');
  try {
    const data=source.data;
    new WorldGame(file,{kit}).close();
    const db=new DatabaseSync(file);
    try {
      insist(typeof data.seed==='string' && data.seed.isWellFormed() && data.branches.length);
      replay(new WorldLedger(db,kit),db,data);
    } catch (cause) {
      throw new Error('存档内容无效或历史重算不一致。',{cause});
    } finally {db.close();}
    const game=new WorldGame(file,{kit});
    try {for (const row of data.branches) game.open({saveId,branchId:row.branchId});}
    finally {game.close();}
    if (target) {
      try {linkSync(file,target);}
      catch (e) {
        if ((e as NodeJS.ErrnoException).code==='EEXIST') throw new Error('目的地已有存档，请选择新目录。');
        copyFileSync(file,target,constants.COPYFILE_EXCL);
      }
    }
    return {branches:data.branches.length,actions:data.branches.reduce((n,b)=>n+b.events.length,0),pages:data.pages.length};
  } finally {
    if (dirname(temp)===resolve(root)) rmSync(temp,{recursive:true,force:true});
  }
}
export const check=(input:unknown,kit:Library=library)=>rebuild(input,kit);
export const restore=(input:unknown,folder:string,kit:Library=library)=>rebuild(input,kit,resolve(folder));
