import { guestArt, guestBook, guestId, prepareGuest, rejectedGuest, storeGuestFiles, type GuestFile } from '../guest-store.ts';
import { previewGuest } from '../guest-files.ts';
import { witnessed } from './company.ts';
import { createHash, randomUUID } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import type { DatabaseSync } from 'node:sqlite';
import { Journal, type Branch, type Request } from '../journal.ts';
import type { Model } from '../model.ts';
import { GameError, Session, id, version, type Input } from '../session.ts';
import { library, validateLibrary, type Library } from './library.ts';
import { inventory, progress } from './events.ts';
import { describe, plan, type Plan } from './planning.ts';
import { describeRoom, planRoom } from './annex.ts';
import { options } from './objects.ts';
import { atDeck, detourPreview, passagePreview } from './space.ts';
import { create, light, observe, passageOutlook, resolve, returnOutlook, status, trailhead, travellingParty, type State, type Action, type Turn, type Interval } from './simulation.ts';

import { story, type Page } from './story.ts';
import { parseAction } from './commands.ts';
import { worldVersion } from './edition.ts';
import { sceneRef } from './scene.ts';

import { ledgerSchema, worldEdition } from './edition.ts';
import { cityCatalog, registryDigest, scopedRegistry } from './components.ts';
import { exportStatData, opBus, worldActs, stakeQuote } from './simulation.ts';
import { citySpace } from './scene-space.ts';
import { s1View } from './expedition.ts';
import { s2View } from './newspaper.ts';
import { s3View } from './life-sim.ts';
import { hashText, hashOps, parseReply, isExpression, sanitizeProse, validateStatData, type LinkedStat } from './narrative-sync.ts';
import { cleanOp, validOp } from './commands.ts';
import type { StatData, WorldOp } from './contracts.ts';
import { cityVisit, type LinkAnchor } from './scene.ts';

export type LinkedPage=Page & {rev?:number;baseRev?:number;issues?:string[];found?:boolean};
type Head=Branch & {rev:number;version:number};
function chatId(value:unknown) {
  if (typeof value!=='string' || !value.trim() || value.length>1024) throw new GameError('invalid_chat');
  return /^st_[0-9a-f]{64}$/.test(value)?value:'chat_'+hashText(value);
}
const anchorOf=(data:Input):LinkAnchor=>({messageId:version(data.messageId),swipeId:version(data.swipeId??0)});
function replyOps(value:unknown):WorldOp[] {
  if (!Array.isArray(value) || !value.every(validOp)) throw new GameError('invalid_ops');
  return value.map(cleanOp);
}
import { depthPreview, depthView } from './depth-bus.ts';
function publicState(s:State,kit:Library) {
  const reg=scopedRegistry(s.v2);
  const acts=worldActs(s.v2,kit,reg);
  const statData=exportStatData(s,kit,reg,acts);
  const cityScene=citySpace(s,reg);
  const nativeMap=!cityVisit(s.v2) && s.v2.where.zone!=='opening';
  return {rev:s.v2.rev,baseRev:s.v2.base,statData,acts,cityScene,nativeMap,depthView:depthView(s.v2,reg,s.seed,stakeQuote(s,kit)),
    s1View:s1View(s.v2,reg),s2View:s2View(s.v2,reg),s3View:s3View(s.v2,reg)};
}
export function worldStory(s:State,kit:Library,last:Turn|undefined,line:string) {
  // 生成地图的楼面、在场者与动作必须来自该段观察；未选城的空镜像不能覆盖它。
  if (!cityVisit(s.v2) && s.v2.where.zone!=='opening')
    return story(s,kit,last,line,{rev:s.v2.rev,base:s.v2.base});
  const v=s.v2,registry=scopedRegistry(v),bus=opBus(kit);
  const statData=exportStatData(s,kit,registry);
  const scene=story(s,kit,last,line,{registry,partials:bus.partials(v,registry),known:bus.known(),
    acts:offset=>worldActs(v,kit,registry,offset),mode:'linked',rev:v.rev,base:v.base,statData,
    ...(v.anchor?{anchor:v.anchor}:{})});
  if (cityVisit(v)?.outside) return scene;
  const opening=!cityVisit(v);
  const here=citySpace(s,registry);
  const place=here?[here.name,here.districtName,here.addresses.find(a=>a.id===here.building)?.name].filter(Boolean).join(' · '):
    '尚未启程。选择出发地、种族和来历，也可从小聚落或城外开始。';
  const local=()=>[place,v.time.clock,last?.text,statData.hooks.map(h=>h.text).join(' ')].filter(Boolean).join('。');
  // 城内不能把回归街区的旧出口或旧人物告诉模型。保留 story 的共用提示词与历史裁剪。
  const prompt=(earlier:Page[])=>{
    const actions=scene.acts().filter(a=>a.op).map(a=>a.id+' '+a.label+
      (a.detail?' · '+a.detail:'')+(a.fields?' '+JSON.stringify(a.fields):''));
    const creation=opening?[
      '将选择写成一个 begin 动作。可选城市和种族编号如下。',
      ...[...registry.cities.values()].filter(c=>!c.retired).map(c=>c.id+' '+c.name+'（'+c.alias+'）'),
      ...[...registry.races.values()].filter(r=>!r.retired).map(r=>[r.id,r.name,...r.lineages?.map(l=>l.id+' '+l.name)??[]].join(' ')),
      ...(kit.extension?['已启用自制包的生成地图模板 '+kit.places.map(p=>p.id+'='+p.name).join('、')]:[]),
    ]:[];
    const facts=[place,...creation,last?.text,here&&JSON.stringify({at:here.at,doors:here.doors.map(d=>[d.id,d.name]),
      roads:here.roads,gates:here.gates,floor:here.floor,furniture:here.furniture,details:here.details}),
      '可执行动作，使用 {"op":"act","id":"act.N"}，可填写所列字段',...actions].filter(Boolean);
    return scene.prompt(earlier).replace(/<现场参考>[\s\S]*?<\/现场参考>/,()=>'<现场参考>\n'+facts.join('\n')+'\n</现场参考>');
  };
  const speakers=new Map(statData.present.map(p=>[p.id,p]));
  const person=(id:string,expression:string)=>{
    const p=speakers.get(id);
    const art=p && 'art' in p && typeof p.art==='string'?p.art:'';
    return p && art?{id,name:p.name,guest:false,art,expression}:undefined;
  };
  const interpret=(text:string)=>{
    const page=scene.interpret(text);
    if (page.ops) {
      delete page.speaker;
      for (const op of page.ops) if (op.op==='face'||op.op==='talk') {
        const speaker=person(String(op.who),isExpression(op.expression)?op.expression:'neutral');
        if (speaker) {page.speaker=speaker;break;}
      }
    }
    return page;
  };
  const validSpeaker=(page:Page)=>page.speaker && page.ops?
    isExpression(page.speaker.expression) && isDeepStrictEqual(person(page.speaker.id,page.speaker.expression),page.speaker):
    scene.validSpeaker(page);
  return {...scene,guests:scene.guests.slice(0,0),local,prompt,interpret,validSpeaker};
}

export type Settings={seed?:string;kit?:Library;model?:Model};
type Scene=ReturnType<typeof observe>;
export type Preview={reason:string;turn?:never}|{turn:Turn;statData?:LinkedStat;rev?:number;pending?:StatData['pending'];after:ReturnType<typeof status>;calendar:Scene['calendar'];stock:Record<string,number>;stored?:number;
  proposal?:string[];passage?:ReturnType<typeof passagePreview>;detour?:ReturnType<typeof detourPreview>;
  forecast:Interval[];outlook?:ReturnType<typeof passageOutlook>;returning?:ReturnType<typeof returnOutlook>;reason?:never};
export const edition=(kit:Library)=>worldEdition+createHash('sha256').update(registryDigest()).update(JSON.stringify(kit)).digest('hex');

// 每次都按目标整串取当前一步。不同目标可以共用第一步，不能由相同的 to 推断同一目的地。
function firstStep(scene:Scene,address:string) {
  const route=scene.routes.find(r=>r.address===address)??scene.deposits.find(d=>d.id===address)??
    scene.roomRoutes.find(r=>r.id===address && !r.here);
  if(route) return route.step?.action;
  if(address==='counter:local') return scene.counter?.step?.action;
  const collections={stay:scene.party,bond:scene.bonds,mail:scene.mailbox,freight:scene.freight,
    chart:scene.charts,drop:scene.remains};
  for(const [kind,entries] of Object.entries(collections)) {
    const hit=entries.find(p=>kind+':'+p.id===address);
    if(hit) return hit.guide?.step?.action;
  }
}

export function checkEdition(db:DatabaseSync,kit:Library) {
  if (!db.prepare("SELECT 1 FROM sqlite_schema WHERE type='table' AND name='world_edition'").get() ||
      db.prepare('SELECT content FROM world_edition WHERE slot=1').get()?.content!==edition(kit))
    throw new Error('存档与世界规则或内容版本不匹配，请保留旧目录，用本版另开新档，迁入时须使用同一组扩展包。');
}
function connect(db:DatabaseSync,kit:Library) {
  db.exec('BEGIN IMMEDIATE');
  try {
    if (!db.prepare("SELECT 1 FROM sqlite_schema WHERE type='table'").get()) {
      db.exec('CREATE TABLE world_edition (slot INTEGER PRIMARY KEY CHECK(slot=1), content TEXT NOT NULL) STRICT');
      db.prepare('INSERT INTO world_edition VALUES(1,?)').run(edition(kit));
    }
    checkEdition(db,kit);
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
  return new WorldLedger(db,kit);
}

export class WorldLedger extends Journal<State,Action,string,Turn,GuestFile> {
  readonly kit:Library;
  private writing='';
  private restoring:number|undefined;
  private linking:LinkedPage|undefined;
  constructor(db:DatabaseSync,kit:Library) {
    super(db);
    this.kit=kit;
    db.exec(ledgerSchema);
    opBus(kit);
  }
  nextRevision(saveId:string) {
    return Number(this.db.prepare('SELECT coalesce(max(rev),-1)+1 AS n FROM v2_rev WHERE chat=?').get(saveId)!.n);
  }
  override submit(request:Request<Action>,files:GuestFile[]=[],page?:LinkedPage) {
    this.writing=request.saveId;
    this.linking=page;
    try {return super.submit(request,files);}
    finally {this.writing='';this.linking=undefined;}
  }
  // 导出按支线组织，原始修订号可能交错。导入仍在 Journal 事务里逐步执行同一规则。
  replay(request:Request<Action>,rev:number|undefined) {
    this.restoring=rev;
    try {return this.submit(request);}
    finally {this.restoring=undefined;}
  }
  protected rejected(a:Action) {return a.type==='guest'?rejectedGuest(a):a;}
  protected saveFiles(saveId:string,files:GuestFile[]) {storeGuestFiles(this.db,saveId,files);}
  protected createWorld(seed:string) {return create(seed,this.kit);}
  protected resolve(state:State,action:Action) {
    const outcome=resolve(state,action,this.kit,undefined,this.restoring??this.nextRevision(this.writing));
    const page=this.linking;
    if (outcome.turn && page) {
      // 在 Journal 事务内写回裁决。快照或历史写入失败时，正文仍维持未结算状态，可按同一请求号重试。
      const {rev,base,receipt}=state.v2;
      const {pending,hooks}=exportStatData(state,this.kit);
      const saved:LinkedPage={...page,rev,baseRev:base,verdicts:receipt?.verdicts??[],pending,hooks};
      const update=this.db.prepare('UPDATE pages SET page=? WHERE save_id=? AND branch_id=? AND page_id=? AND version=?')
        .run(JSON.stringify(saved),this.writing,page.branchId,page.pageId,page.version);
      if (!update.changes) throw new GameError('stale_version',409);
    }
    return outcome;
  }
}

export class WorldGame extends Session<WorldLedger,Page> {
  private readonly seed:string|undefined;
  private readonly content:string;
  constructor(file:string,settings:Settings={}) {
    const kit:Library=structuredClone(settings.kit??library);
    validateLibrary(kit);
    super(file,settings.model,db=>connect(db,kit));
    this.seed=settings.seed;
    const extra=kit.extension;
    this.content=worldVersion+' · 世界 '+kit.version+' · '+kit.campaign.id+' '+kit.campaign.version+
      (extra?' · '+extra.name+' '+extra.version:'')+' · '+edition(kit).slice(0,21);
  }
  // 重述和原回答各自落在独立修订。手记只带同一问题、同一父修订的其他回答，
  // 不把另一条分支的账目、后续对话或提案混进本支的 pages。
  private readings(ref:Branch,pages:LinkedPage[],rev:number) {
    let page=pages.findLast(p=>p.rev===rev);
    if (!page) return [];
    const chain:LinkedPage[]=[];
    const siblings=this.db.prepare(`SELECT page FROM pages WHERE save_id=? AND version=?
      AND json_extract(page,'$.baseRev')=? AND json_extract(page,'$.rev') IS NOT NULL ORDER BY seq`);
    for (let depth=0;page?.baseRev!==undefined && depth<4;depth++) {
      const parent:LinkedPage=page;
      const variants=siblings.all(ref.saveId,parent.version,parent.baseRev!)
        .map(row=>JSON.parse(String(row.page)) as LinkedPage)
        .filter(p=>p.words===parent.words && p.replyTo===parent.replyTo && p.mode===parent.mode);
      chain.unshift(...variants);
      page=parent.replyTo?pages.find(p=>p.pageId===parent.replyTo):undefined;
    }
    return chain;
  }
  open(ref:Branch) {
    if (ref.branchId==='main') this.ledger.create(ref,this.seed??randomUUID(),true);
    const snap=this.ledger.snapshot(ref);
    const path=this.lineage(ref,snap.version);
    const steps=path.flatMap(segment=>this.ledger.history(segment.ref)
      .filter(e=>e.result.ok && e.result.version<=segment.end)
      .map(e=>({actionId:e.actionId,version:e.result.version,...e.turn!})));
    const world=publicState(snap,this.ledger.kit);
    const ends=new Map(path.map(segment=>[segment.ref.branchId,segment.end]));
    // 正文以发问版本存页，回答造成的结算则落在下一版。分叉在回答之前时不继承那一页。
    const pages=this.visiblePages(path).filter((p:LinkedPage)=>!p.ops ||
      p.rev!==undefined&&p.version<(ends.get(p.branchId)??0));
    // 手记沿旧页追问时，酒馆仍保留被跳过的楼。仅提供对页用的索引，不带其它支线的正文。
    const tavernIndex=world.nativeMap && ref.saveId.startsWith('st_')?this.db.prepare(`
      SELECT page_id AS pageId, branch_id AS branchId, version,
        json_extract(page,'$.actionId') AS actionId, json_extract(page,'$.replyTo') AS replyTo,
        json_extract(page,'$.rev') AS rev, json_extract(page,'$.baseRev') AS baseRev
      FROM pages WHERE save_id=? AND json_extract(page,'$.mode')='tavern' ORDER BY seq
    `).all(ref.saveId):undefined;
    return {saveId:ref.saveId,branchId:ref.branchId,...world,content:this.content,state:{...status(snap),version:snap.version},scene:observe(snap,this.ledger.kit),steps,
      items:inventory(snap,this.ledger.kit),
      pages,readings:this.readings(ref,pages,snap.v2.rev),tavernIndex,branches:this.branches(ref.saveId),hasModel:!!this.model};
  }
  branch(ref:Branch,at:number,key:string) { return this.open(this.fork(ref,at,key)); }
  plan(ref:Branch,expected:number,input:unknown):Plan {
    const s=this.ledger.snapshot(ref);
    if (s.version!==expected) throw new GameError('stale_version',409);
    if (s.travel.road) return {reason:'in_transit',fallback:false};
    const sky=light(s,this.ledger.kit);
    return plan(s,this.ledger.kit,input,sky.lit && sky.source!=='stake',true);
  }
  annex(ref:Branch,expected:number,input:unknown):ReturnType<typeof planRoom> {
    const s=this.ledger.snapshot(ref);
    if (s.version!==expected) throw new GameError('stale_version',409);
    if (s.travel.road) return {reason:'in_transit',fallback:false};
    const sky=light(s,this.ledger.kit);
    return planRoom(s,this.ledger.kit,input,sky.lit && sky.source!=='stake',true);
  }
  placements(ref:Branch,expected:number,item:string,angle:number) {
    const s=this.ledger.snapshot(ref);
    if (s.version!==expected) throw new GameError('stale_version',409);
    const layout=observe(s,this.ledger.kit).here.layout;
    if (!layout) throw new GameError('need_light');
    return options(s.map.sites[s.at]!.space,item,angle);
  }
  preview({saveId,branchId,expectedVersion,action:raw}:Omit<Request<unknown>,'actionId'>):Preview {
    const action=parseAction(raw,this.ledger.kit);
    const s=this.ledger.snapshot({saveId,branchId});
    if (expectedVersion!==s.version) throw new GameError('stale_version',409);
    const forecast:Interval[]=[];
    const trail=action.type==='go'?trailhead(s,this.ledger.kit,action.to):null;
    const party=travellingParty(s);
    const result=resolve(s,action,this.ledger.kit,forecast,this.ledger.nextRevision(saveId));
    if (!result.turn) return {reason:result.reason};
    const after=status(s),calendar=observe(s,this.ledger.kit).calendar;
    if (action.type.startsWith('world_')) {
      const statData=exportStatData(s,this.ledger.kit);
      return {turn:result.turn,after,calendar,stock:s.charges,forecast,statData,rev:s.v2.rev,pending:statData.pending};
    }
    if (action.type==='errand') {
      const job=progress(s,this.ledger.kit,s.jobs[s.at]!);
      const text='会在'+job.originName+'遇到一位'+job.role+'。见面后再决定是否接下委托。';
      const target=job.place+'的'+job.inside!.part;
      const proof=job.ready?'你已查过'+target+'，可以用先前的记录':'可去细看'+target;
      return {turn:{...result.turn,text},after,calendar,stock:s.charges,forecast,
        proposal:[job.name+' · 报酬 '+job.reward+' 份魂。',proof+'，也可以当面交一份能提供「'+job.inside!.need+'」的物品。']};
    }
    const silent=action.type==='choose' && /^story\/(archive$|sea\/(open|log|compare|read)\/)/.test(action.id);
    const turn=action.type==='study'?{...result.turn,text:'走到正面仔细查看，确认后再记下发现。'}:
      silent && s.hp?{...result.turn,text:'确认后在远行手记中查看本次取得的记录。'}:result.turn;
    return {turn,after,calendar,stock:s.charges,forecast,
      ...(s.travel.road?{outlook:passageOutlook(s,this.ledger.kit,forecast,party)}:{}),
      ...(trail && s.hp?{returning:returnOutlook(s,this.ledger.kit,trail,forecast)}:{}),
      ...(action.type==='annex'?{proposal:describeRoom(atDeck(s.map.sites[s.at]!.space)!.name,action,this.ledger.kit),
        passage:passagePreview(s.map.sites[s.at]!.space)}:{}),
      ...(action.type==='shortcut'?{proposal:['确认后仍在'+atDeck(s.map.sites[s.at]!.space)!.name+'，原路也能走。'],
        passage:passagePreview(s.map.sites[s.at]!.space),detour:detourPreview(s.map.sites[s.at]!.space)}:{}),
      ...(action.type==='kindle'?{stored:atDeck(s.map.sites[s.at]!.space)?.storage?.[action.id]?.[action.item]??0}:{}),
      ...(action.type==='explore'?{proposal:describe(action.idea,this.ledger.kit)}:{})};
  }
  act({saveId,branchId,actionId,expectedVersion,action:raw}:Request<unknown>) {
    const action=parseAction(raw,this.ledger.kit);
    const ref={saveId,branchId};
    const result=this.ledger.submit({...ref,actionId,expectedVersion,action});
    return {result,...this.open(ref)};
  }
  private proposal(ref:Branch,expectedVersion:number,input:Input) {
    const action=parseAction(input.action,this.ledger.kit);
    const {address,pageId}=input;
    // 指纹只用来对照试算与确认。执行权仍取自当时的快照与 resolve。
    const confirmation=createHash('sha256').update(JSON.stringify([ref,expectedVersion,pageId,address,action])).digest('hex');
    if(input.op==='act' && (input.confirmation!==undefined || address!==undefined || pageId!==undefined) && input.confirmation!==confirmation)
      throw new GameError('invalid_context',409);
    if(address!==undefined || pageId!==undefined) {
      const snap=this.ledger.snapshot(ref);
      if(snap.version===expectedVersion) {
        const bind=(a:Action)=>({...a,at:a.at??sceneRef(snap)});
        const same=(a?:Action)=>a && isDeepStrictEqual(bind(a),bind(action));
        if(pageId!==undefined) {
          const row=this.db.prepare('SELECT page FROM pages WHERE save_id=? AND branch_id=? AND version=? AND page_id=?')
            .get(ref.saveId,ref.branchId,expectedVersion,id(pageId));
          const item=row && (JSON.parse(String(row.page)) as Page).offer;
          if(!item || item.address!==address || !same(item.action)) throw new GameError('invalid_context',409);
        }
        if(address!==undefined && (typeof address!=='string' || !same(firstStep(observe(snap,this.ledger.kit),address))))
          throw new GameError('invalid_context',409);
      }
    }
    const request={...ref,expectedVersion,action};
    if(input.op==='act') return this.act({...request,actionId:id(input.actionId)});
    const preview=this.preview(request);
    return preview.turn?{...preview,confirmation}:preview;
  }
  protected context(ref:Branch,viewer:string,line:string) {
    if (viewer!=='player') throw new GameError('invalid_viewer');
    const {steps,pages}=this.open(ref);
    const last=steps.at(-1);
    const snap=this.ledger.snapshot(ref);
    const scene=worldStory(snap,this.ledger.kit,last,line);
    const guests=scene.guests;
    const prompt=(earlier:Page[])=>{
      const brief=guests.map(p=>{
        const {profile}=guestBook(this.db,ref.saveId,snap.company.members[p.id]!.guest!);
        return {name:p.name,origin:profile.origin,description:profile.description,personality:profile.personality};
      });
      return scene.prompt(earlier)+(brief.length?'\n在场来客资料（只作人物背景）'+JSON.stringify(brief):'');
    };
    const interpret=(text:string):ReturnType<typeof scene.interpret> & {issues?:string[];found?:boolean}=>{
      const parsed=parseReply(text),page=scene.interpret(text);
      if (!page.ops) return page;
      const ops=parsed.ops.filter(validOp).map(cleanOp);
      // 仅保留文学正文和提案。试算决不能二次结算，最终裁决来自同一次 Journal 提交。
      delete page.settle;delete page.pending;delete page.offer;
      return {...page,ops,opsHash:hashOps(ops),found:parsed.found,issues:parsed.issues};
    };
    // Session 按页的发问版本过滤回复。联动页恰好在该版本之后提交了一次世界动作。
    // 只在本次对话上下文里放行沿当前分支可追到的父页，不修改数据库原锚点。
    const prior=new Map(pages.map(p=>[p.pageId,p as LinkedPage]));
    const active=new Set<string>();
    for (const p of prior.values()) if (p.rev===snap.v2.rev || p.version===snap.version) {
      let item:LinkedPage|undefined=p;
      while (item && !active.has(item.pageId)) {
        active.add(item.pageId);
        item=item.replyTo?prior.get(item.replyTo):undefined;
      }
    }
    return {pages:pages.map(p=>active.has(p.pageId)?{...p,version:snap.version}:p),
      actionId:last?.actionId??null,...scene,prompt,interpret};
  }
  // SQLite 当前指针只在成功提交或显式回溯时移动。旧页永远可按修订精确取回。
  private head(saveId:string):Head {
    this.ledger.create({saveId,branchId:'main'},this.seed??randomUUID(),true);
    const row=this.db.prepare(`SELECT h.rev,h.branch,r.version FROM v2_head h JOIN v2_rev r
      ON h.chat=r.chat AND h.rev=r.rev WHERE h.chat=?`).get(saveId);
    if (!row) throw new GameError('unknown_chat',404);
    return {saveId,branchId:String(row.branch),rev:Number(row.rev),version:Number(row.version)};
  }
  private revision(saveId:string,rev:number):Head {
    const row=this.db.prepare('SELECT branch,version FROM v2_rev WHERE chat=? AND rev=?').get(saveId,rev);
    if (!row) throw new GameError('unknown_revision',404);
    return {saveId,branchId:String(row.branch),rev,version:Number(row.version)};
  }
  private writable(point:Head,force=false):Head {
    if (!force && this.ledger.snapshot(point).version===point.version) return point;
    return {...point,...this.ledger.fork(point,point.version,'v2_'+randomUUID().replaceAll('-',''))};
  }
  private linked(point:Head) {
    const s=this.ledger.snapshot(point,point.version);
    const statData=exportStatData(s,this.ledger.kit);
    return {...point,statData,verdicts:s.v2.receipt?.verdicts??[],pending:statData.pending,hooks:statData.hooks};
  }
  rollbackToAnchor(chatKey:string,rev:number) {
    const saveId=chatId(chatKey),head=this.head(saveId);
    if (head.rev===rev) return this.linked(head);
    const point=this.writable(this.revision(saveId,rev));
    this.db.prepare('UPDATE v2_head SET rev=?,branch=? WHERE chat=?').run(rev,point.branchId,saveId);
    return this.linked(point);
  }
  private commitLinked(point:Head,action:Action,actionId:string,page?:LinkedPage) {
    const result=this.ledger.submit({saveId:point.saveId,branchId:point.branchId,expectedVersion:point.version,actionId,action},[],page);
    if (!result.ok) throw new GameError(result.reason,409);
    const {v2}=this.ledger.snapshot(point,result.version);
    return {saveId:point.saveId,branchId:point.branchId,version:result.version,rev:v2.rev};
  }
  syncNarrativeOps(input:Input) {
    const key=String(input.chatKey),saveId=chatId(input.chatKey);
    const head=this.head(saveId),base=version(input.baseRev);
    const anchor=anchorOf(input),ops=replyOps(input.ops);
    const prose=sanitizeProse(String(input.prose??''));
    const issues=Array.isArray(input.issues)?input.issues.filter((s):s is string=>typeof s==='string'):[];
    const textHash=typeof input.textHash==='string'?input.textHash:hashText(prose);
    const opsHash=typeof input.opsHash==='string'?input.opsHash:hashOps(ops);
    const found=input.found!==false;
    const prior=this.db.prepare(`SELECT rev FROM v2_rev WHERE chat=? AND base=? AND message=? AND swipe=? AND ops_hash=?
      ORDER BY rev DESC LIMIT 1`).get(saveId,base,anchor.messageId,anchor.swipeId,opsHash);
    if (prior) {
      const rev=Number(prior.rev),point=this.revision(saveId,rev);
      const record=this.ledger.history(point).find(e=>e.result.ok&&e.result.version===point.version)?.action;
      if (record?.type==='world_reply' && record.found===found && isDeepStrictEqual(record.ops,ops) &&
          isDeepStrictEqual(record.issues,issues)) {
        this.db.prepare('UPDATE v2_rev SET text_hash=? WHERE chat=? AND rev=?').run(textHash,saveId,rev);
        this.db.prepare('INSERT OR REPLACE INTO v2_anchor VALUES(?,?,?,?)').run(saveId,anchor.messageId,anchor.swipeId,rev);
        return this.rollbackToAnchor(key,rev);
      }
    }
    const start=base===head.rev?head:this.writable(this.revision(saveId,base),true);
    const point=this.commitLinked(start,{type:'world_reply',anchor,ops,prose,found,issues,textHash,opsHash},
      'msg_'+hashText(JSON.stringify([base,anchor,ops,found,issues])));
    return this.linked(point);
  }
  private confirmation(input:Input) {
    const chat=input.chatKey!==undefined;
    const ref=chat?this.head(chatId(input.chatKey)):{saveId:id(input.saveId),branchId:id(input.branchId)};
    const snap=this.ledger.snapshot(ref);
    const base=snap.v2.rev;
    if (input.baseRev!==undefined && base!==version(input.baseRev) ||
      input.expectedVersion!==undefined && snap.version!==version(input.expectedVersion)) throw new GameError('stale_version',409);
    const action=parseAction({type:'world_confirm',id:input.id,accept:input.accept},this.ledger.kit);
    const point=this.commitLinked({...ref,version:snap.version,rev:base},action,'confirm_'+hashText(base+'/'+input.id));
    return chat?this.linked(point):this.open(point);
  }
  private adopt(input:Input) {
    const saveId=chatId(input.chatKey);
    const rows=input.anchors??[];
    const check=(value:unknown)=>{
      if (!validateStatData(value).ok || !validOp({op:'snapshot',value})) throw new GameError('invalid_stat_data');
      const stat=value as StatData;
      const nonnegative=(n:number)=>Number.isFinite(n)&&n>=0;
      const label=(id:string)=>typeof id==='string' && !!id && !Object.hasOwn(Object.prototype,id);
      if (!stat.pending.every(p=>p && validOp(p.op)&&/^cf\.\d+$/.test(p.id)&&Number.isSafeInteger(p.expires)&&p.expires>0) ||
        new Set(stat.pending.map(p=>p.id)).size!==stat.pending.length ||
        !stat.pc.hp || !stat.pc.stamina || !stat.pc.sanity || !stat.pc.faith || !stat.pc.hunger ||
        !stat.pc.skills || !stat.pc.rep || !stat.pc.faith.depth || !stat.pack.jug || !stat.pack.lamp || !stat.time.weather ||
        ![stat.pc.hp.cur,stat.pc.hp.max,stat.pc.stamina.cur,stat.pc.stamina.max,stat.pc.sanity.cur,
          stat.pc.sanity.cap,stat.pc.sanity.base,stat.pack.jug.stored,stat.pack.lamp.oilTicks].every(nonnegative) ||
        ![stat.pc.wounds,stat.pc.licenses,stat.where.tags,stat.pc.faith.marks,stat.pc.faith.imprints,
          stat.pack.items,stat.pack.weapons,stat.pack.relics].every(Array.isArray) ||
        !stat.pack.items.every(row=>row&&label(row.id)&&Number.isSafeInteger(row.n)&&row.n>=0) ||
        ![stat.assets.homes,stat.assets.bills,stat.assets.debts,stat.assets.contracts,stat.assets.courses,stat.assets.bets]
          .every(rows=>Array.isArray(rows)&&rows.every(x=>x&&label(x.id))) ||
        !stat.assets.homes.every(h=>Array.isArray(h.mods)&&h.mods.every(label)&&['buy','rent'].includes(h.tenure)) ||
        !stat.hooks.every(h=>h&&label(h.id)&&typeof h.text==='string') ||
        !stat.party.every(p=>p&&label(p.id)) || !stat.present.every(p=>p&&label(p.id)))
        throw new GameError('invalid_stat_data');
      return stat;
    };
    if (!Array.isArray(rows)) throw new GameError('invalid_anchor');
    // 末页已随锚点传入时无需再传第二份，给较大的单页留出完整的请求空间。
    const latest=check(input.statData??rows.at(-1)?.statData);
    const anchors=rows.map((row:Input)=>{
      if (!row || typeof row!=='object') throw new GameError('invalid_anchor');
      const stat=row.statData?check(row.statData):undefined;
      if (stat && stat._rev!==row.rev) throw new GameError('invalid_anchor');
      return {...anchorOf(row),rev:version(row.rev),mode:row.mode,stat};
    });
    const head=this.head(saveId);
    let parent=this.revision(saveId,version(input.baseRev??0));
    const remap:(LinkAnchor & {rev:number;approximate?:boolean;statData?:LinkedStat})[]=[];
    let branch:Head|undefined;
    for (const [i,row] of anchors.entries()) {
      const anchor={messageId:row.messageId,swipeId:row.swipeId};
      if (row.mode==='linked' && !branch) {
        parent=this.revision(saveId,row.rev);
        remap.push({...anchor,rev:parent.rev});
        continue;
      }
      const stat=row.stat??(i===anchors.length-1?latest:undefined);
      if (!stat) {
        remap.push({...anchor,rev:parent.rev,approximate:true});
        continue;
      }
      branch??=this.writable(parent,true);
      branch=this.commitLinked(branch,{type:'world_adopt',stat,anchor},'adopt_'+randomUUID());
      parent=branch;
      // 离线移动只改地名。本机落地后，居民、动作表、地名和裁决均按该页的实景重新投影。
      // 让助手一次接回整批准确快照，避免逐页 checkout 移动当前指针。
      remap.push({...anchor,rev:branch.rev,statData:this.linked(branch).statData});
    }
    if (!branch) {
      const anchor=anchors.at(-1)??latest._anchor;
      branch=this.commitLinked(this.writable(anchors.length?parent:head,true),
        {type:'world_adopt',stat:latest,anchor:{messageId:anchor?.messageId??-1,swipeId:anchor?.swipeId??0}},'adopt_'+randomUUID());
      const last=remap.at(-1);
      if (last) last.rev=branch.rev;
    }
    return {...this.linked(branch),anchors:remap};
  }
  exportStatData(ref:Branch) {
    return exportStatData(this.ledger.snapshot(ref),this.ledger.kit);
  }
  ackNarratedEvents(ref:Branch,ids:string[]) {
    const s=this.ledger.snapshot(ref);
    const visible=new Set(exportStatData(s,this.ledger.kit).hooks.map(h=>h.id));
    const heard=[...new Set(ids)].filter(id=>visible.has(id));
    const current={...ref,version:s.version,rev:s.v2.rev};
    if (!heard.length) return this.linked(current);
    return this.linked(this.commitLinked(current,{type:'world_ack',ids:heard},'ack_'+randomUUID()));
  }
  private async linkedTell(ref:Branch,input:Input) {
    const result=await this.tell(ref,input);
    if (!('page' in result) || !result.page || result.page.mode==='local' || !result.page.ops) return result;
    const page=result.page as LinkedPage;
    if (page.rev!==undefined) return {page,...this.linked(this.revision(ref.saveId,page.rev))};
    const prev=this.ledger.snapshot(ref,page.version);
    const scene=worldStory(prev,this.ledger.kit,undefined,page.words??'');
    const raw=page.ops??[];
    const menu:Action[]=raw.some(o=>o.op==='act')?
      JSON.parse(JSON.stringify(scene.menu().map(m=>m.action))):[];
    const action:Action={type:'world_reply',ops:raw,found:page.found??true,prose:page.text,issues:page.issues??[],
      textHash:page.textHash??hashText(page.text),opsHash:page.opsHash??hashOps(raw),
      ...(menu.length?{menu}:{}),hooks:(page.hooks??[]).filter(h=>h.kind==='perspective')};
    const point=this.commitLinked({...ref,rev:prev.v2.rev,version:page.version},action,'page_'+hashText(page.pageId),page);
    const linked=this.linked(point);
    const saved:LinkedPage={...page,rev:point.rev,baseRev:prev.v2.rev,verdicts:linked.verdicts,pending:linked.pending,hooks:linked.hooks};
    return {page:saved,...linked};
  }
  async handle(input:Input) {
    switch(input.op) {
      case 'cities':return cityCatalog();
      case 'link.stat':case 'statdata':return this.linked(this.head(chatId(input.chatKey)));
      case 'ingest':return this.syncNarrativeOps(input);
      case 'checkout':return this.rollbackToAnchor(String(input.chatKey??''),version(input.rev));
      case 'confirm':return this.confirmation(input);
      case 'adopt':return this.adopt(input);
    }
    const ref={saveId:id(input.saveId),branchId:id(input.branchId)};
    const expected=()=>version(input.expectedVersion);
    if (input.op==='open' && ref.branchId==='main') return this.open(ref);
    if (!this.branches(ref.saveId).some(b=>b.branchId===ref.branchId)) throw new GameError('unknown_branch',404);
    const fields=(...keys:string[])=>Object.keys(input).every(k=>
      ['op','saveId','branchId','expectedVersion',...keys].includes(k));
    if(input.op==='depthPreview') {
      const snap=this.ledger.snapshot(ref);
      if(input.expectedVersion!==undefined&&expected()!==snap.version) throw new GameError('stale_version',409);
      if(!validOp(input.depthOp)) throw new GameError('invalid_action');
      return depthPreview(snap.v2,scopedRegistry(snap.v2),cleanOp(input.depthOp),snap.seed,stakeQuote(snap,this.ledger.kit));
    }
    if(input.op==='guestPreview' || input.op==='witness') {
      const snap=this.ledger.snapshot(ref);
      if (snap.version!==expected()) throw new GameError('stale_version',409);
      if(input.op==='witness') {
        if(!fields('id')) throw new GameError('invalid_action');
        const sky=light(snap,this.ledger.kit);
        const sight=witnessed(snap,id(input.id),sky.lit && sky.source!=='stake');
        if(!sight) throw new GameError('invalid_viewer');
        return {sight};
      }
      if(!fields('file','draft','images')) throw new GameError('invalid_action');
      return previewGuest(input);
    }
    if(input.op==='guestBook' || input.op==='guestArt') {
      const at=expected(),key=id(input.id);
      const segment=this.lineage(ref,this.ledger.snapshot(ref).version).findLast(item=>item.start<=at && at<=item.end);
      if(!segment) throw new GameError('invalid_version');
      const who=this.ledger.snapshot(segment.ref,at).company.members[key];
      if(!who?.guest) throw new GameError('invalid_target');
      if(input.op==='guestBook') return {guestPack:guestBook(this.db,ref.saveId,who.guest)};
      const kind=input.kind===undefined?input.portraitOnly===true:input.kind;
      if(typeof kind!=='boolean' && kind!=='token' && kind!=='portrait' && kind!=='illustration')
        throw new GameError('invalid_action');
      return {image:guestArt(this.db,ref.saveId,who.guest,kind)};
    }
    if(input.op==='guestSave') {
      if(!fields('mode','actionId','id','source','profile')) throw new GameError('invalid_action');
      const move=input.mode,actionId=id(input.actionId);
      if((move!=='create' && move!=='update') || (move==='create' && input.id!==undefined)) throw new GameError('invalid_action');
      const key=move==='create'?guestId(ref.saveId,ref.branchId,actionId):id(input.id);
      const {identity,files}=prepareGuest(input.source,input.profile);
      const result=this.ledger.submit({...ref,actionId,expectedVersion:expected(),action:{type:'guest',move,id:key,identity}},files);
      return {result,...this.open(ref)};
    }
    switch(input.op) {
      case 'open':return this.open(ref);
      case 'fork':return this.branch(ref,version(input.at),id(input.next));
      case 'preview':case 'act':return this.proposal(ref,expected(),input);
      case 'plan':return this.plan(ref,expected(),input.idea);
      case 'annex':return this.annex(ref,expected(),input.idea);
      case 'placements':return {tiles:this.placements(ref,expected(),id(input.item),version(input.angle))};
      case 'tell':case 'finish':return this.linkedTell(ref,input);
      case 'ackNarratedEvents':
        if (!Array.isArray(input.ids)||!input.ids.every(x=>typeof x==='string')) throw new GameError('invalid_action');
        return this.ackNarratedEvents(ref,input.ids);
      case 'stop':return this.stop(ref,id(input.requestId));
      default:throw new GameError('invalid_operation');
    }
  }
}
