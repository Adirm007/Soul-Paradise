import { readFileSync } from 'node:fs';
import { archive, checkEdition } from './archive.ts';
import { isViewer, isViewerId, partyView } from './party.ts';
import { bondView, parseBond, interpretResponse } from './bonds.ts';
import { guestArt, guestBook, guestId, guestList, prepareGuest } from './guests.ts';
import { previewGuest } from './guest-files.ts';
import { SoulLedger, type Branch } from './ledger.ts';
import type { Action, Setup } from './rules.ts';
import { observe, ticksPerDay } from './region.ts';
import { forecast, previewHousing } from './forecast.ts';
import { isAbility } from './abilities.ts';
import { validLetter } from './mail.ts';
import { parseTram } from './tram.ts';
import { parseShade } from './shade.ts';
import { parseChest } from './return-lamp.ts';
import { isDevotionTarget, validWords } from './faith.ts';
import { interpretHousing, isOrder } from './settlement.ts';
import { isFacing, placements, validAngle } from './layout.ts';
import { describe, localText, scenePrompt, type Page, type Model } from './narration.ts';

import { GameError, id, version, Session, type Input } from './session.ts';
export { GameError, id, version, type Input } from './session.ts';

const kitchen: Setup = {
  balances: { jug: 8, pot: 0, cake: 0 },
  lives: {
    player: { souls: 2, sanity: { current: 52, recoverableMax: 80, baseMax: 100 } },
    night: { souls: 1, nightborn: true }, witness: { souls: 1, sanity: { current: 100, recoverableMax: 100, baseMax: 100 } },
    mint: { souls: 0.2 },
  },
  devices: ['lamp'],
  daily: [
    { type: 'eat', lifeId: 'player', from: 'jug', amount: 3 },
    { type: 'power', deviceId: 'lamp', from: 'jug', amount: 1 },
  ],
};

function action(input: unknown): Action {
  if (!input || typeof input !== 'object' || !('type' in input)) throw new GameError('invalid_action');
  const item = input as Record<string, unknown>;
  const { type } = input;
  const only=(...keys:string[])=>Object.keys(item).every(k=>k==='type' || keys.includes(k));
  if (type==='chest') {
    const step=parseChest(item);
    if (step) return step;
    throw new GameError('invalid_action');
  }
  if (type==='bond') {
    const data=parseBond(item);
    if (data) return data;
    throw new GameError('invalid_action');
  }
  if (type==='party') {
    if (only('id','move') && (item.move==='join' || item.move==='wait')) return {type,id:id(item.id),move:item.move};
    throw new GameError('invalid_action');
  }
  if (type==='guest') {
    if (item.move==='remove' && only('move','id')) return {type,move:'remove',id:id(item.id)};
    throw new GameError('invalid_action');
  }
  if (type==='tram') {
    const trip=parseTram(item);
    if (trip) return trip;
    throw new GameError('invalid_action');
  }
  if (type==='shade') {
    const job=parseShade(item);
    if (job) return job;
    throw new GameError('invalid_action');
  }
  if (type==='mail') {
    const { move,words }=item;
    if (move==='send' && only('move','words') && validLetter(words)) return {type,move,words:words.trim()};
    if ((move==='take' || move==='install' || move==='chime') && only('move')) return {type,move};
    throw new GameError('invalid_action');
  }
  if (type==='delegate') {
    if (typeof item.on==='boolean' && only('on')) return {type,on:item.on};
    throw new GameError('invalid_action');
  }
  if (type==='settlement') {
    if (isOrder(item.order) && only('order')) return {type,order:item.order};
    throw new GameError('invalid_action');
  }
  if (type==='lodge') {
    const {place,people}=item;
    if (place==='hall' && typeof people==='number' && Number.isSafeInteger(people) && people>0 && only('place','people'))
      return {type,place,people};
    throw new GameError('invalid_action');
  }
  if (type==='devote') {
    const {to,change}=item;
    if (isDevotionTarget(to) && (change===1 || change===-1) && only('to','change')) return {type,to,change};
    throw new GameError('invalid_action');
  }
  if (type==='evidence') {
    const {clue}=item;
    if ((clue==='chime' || clue==='knot' || clue==='gate') && only('clue')) return {type,clue};
    throw new GameError('invalid_action');
  }
  if (type==='pray') {
    const {rite,offer,words}=item;
    if (rite==='signal' && typeof offer==='boolean' && validWords(words) && only('rite','offer','words'))
      return {type,rite,offer,words:words.trim()};
    if ((rite==='echo' || rite==='veil' || rite==='stare') && only('rite')) return {type,rite};
    throw new GameError('invalid_action');
  }
  if (type==='respond') {
    const {choice,words}=item;
    if ((choice==='ask' || choice==='speak') && validWords(words) && only('id','choice','words'))
      return {type,id:id(item.id),choice,words:words.trim()};
    if ((choice==='silent' || choice==='decline' || choice==='gift' || choice==='press' ||
        choice==='lift' || choice==='blight') && only('id','choice')) return {type,id:id(item.id),choice};
    throw new GameError('invalid_action');
  }
  if (type === 'track') {
    if (typeof item.id !== 'string' || Object.keys(item).some(key => key !== 'type' && key !== 'id')) {
      throw new GameError('invalid_action');
    }
    return { type, id:id(item.id) };
  }
  if (type === 'equip' || type === 'invoke') {
    if (Object.keys(item).some(key => key !== 'type' && key !== 'item')) throw new GameError('invalid_action');
    if (type === 'equip' && item.item === null) return { type, item:null };
    if (!isAbility(item.item)) throw new GameError('invalid_action');
    return { type, item:item.item };
  }
  if(type==='encounter') {
    const {move,cell}=item;
    if(Object.keys(item).some(k=>k!=='type' && k!=='move' && !(move==='step' && k==='cell'))) throw new GameError('invalid_action');
    if(move==='step' && typeof cell==='number' && Number.isInteger(cell) && cell>=0 && cell<9) return {type,move,cell};
    if(move==='engage'||move==='skirt'||move==='leave'||move==='pulse'||move==='guard'||
      move==='chime'||move==='call'||move==='claim') return {type,move};
    throw new GameError('invalid_action');
  }
  if (type === 'escort') return { type };
  if (type === 'lid' && typeof item.open === 'boolean') return { type, open:item.open };
  if (type === 'arrange') {
    const { x, y, angle, facing } = item;
    if (typeof x !== 'number' || typeof y !== 'number' || !Number.isFinite(x) || !Number.isFinite(y)) throw new GameError('invalid_action');
    if (validAngle(angle) && facing === undefined) return { type, id:id(item.id), x, y, angle };
    if (isFacing(facing) && angle === undefined) return { type, id:id(item.id), x, y, facing };
    throw new GameError('invalid_action');
  }
  if (type === 'segment' && (item.activity === 'rest' || item.activity === 'search' || item.activity === 'help')) {
    if (!only('activity','memory') || item.memory!==undefined && item.activity!=='rest') throw new GameError('invalid_action');
    if (item.memory!==undefined) return {type,activity:item.activity,memory:id(item.memory)};
    return { type, activity: item.activity };
  }
  if (type === 'travel') {
    if (item.prayer === undefined) return { type, to: id(item.to) };
    if (item.prayer !== 'listener') throw new GameError('invalid_action');
    return { type, to: id(item.to), prayer: item.prayer };
  }
  if (type === 'lamp' && typeof item.on === 'boolean') return { type, on: item.on };
  if (type === 'bowl' && typeof item.take === 'boolean') return { type, take: item.take };
  if (type === 'settleDay') {
    if (!only('day')) throw new GameError('invalid_action');
    return { type, day: version(item.day) };
  }
  const from = id(item.from);
  const amount = item.amount;
  if (typeof amount !== 'number' || !Number.isFinite(amount)) throw new GameError('invalid_amount');
  if (type === 'transfer' && ((from === 'jug' && item.to === 'pot') || (from === 'pot' && item.to === 'jug'))) {
    return { type, from, to: item.to, amount };
  }
  if (type === 'eat' && item.lifeId === 'player' && ((from === 'cake' && amount === 0) || (from === 'pot' && amount > 0))) {
    return { type, from, lifeId: item.lifeId, amount };
  }
  if (type === 'enhance' && item.lifeId === 'player' && from === 'jug') return { type, from, lifeId: item.lifeId, amount };
  if (type === 'power' && item.deviceId === 'lamp' && from === 'jug') return { type, from, deviceId: item.deviceId, amount };
  throw new GameError('invalid_action');
}

export class Game extends Session<SoulLedger,Page> {
  private readonly opening:Setup;
  constructor(file:string, model?:Model, seed?:string) {
    super(file,model,db=>{
      checkEdition(db,true);
      return new SoulLedger(db);
    });
    this.opening = seed === undefined ? kitchen : { ...kitchen, seed };
  }

  private view(ref: Branch) {
    const branches = this.branches(ref.saveId);
    if (!branches.some(branch => branch.branchId === ref.branchId)) throw new GameError('missing_branch', 404);
    const snapshot = this.ledger.snapshot(ref);
    const { version, balances, consumed, day, devices, lives, reports, echo } = snapshot;
    const { jug,pot,cake }=balances;
    const state = { version, balances:{jug,pot,cake}, consumed, day, devices, lives: { player: lives.player }, echo };
    const scene = observe(snapshot);
    const path = this.lineage(ref, state.version);
    // 沿当前分支累计实际经过的段数。半小时休整和路上跨日也能找到，山上的当地午夜不另起一天。
    let elapsed = 0;
    const steps = path.flatMap(segment => this.ledger.history(segment.ref)
      .filter(entry => entry.result.ok && entry.result.version <= segment.end)
      .map(entry => {
        const previous = Math.floor(elapsed/ticksPerDay);
        elapsed += entry.turn?.ticks ?? 0;
        const day = Math.floor(elapsed/ticksPerDay);
        return { ...entry, label: describe(entry.action,entry.turn), ...(day>previous ? {daybreak:day+1} : {}) };
      }));
    const pages=this.visiblePages(path);
    return { ...ref, state, scene, steps, pages, branches, guests:guestList(snapshot), party:partyView(snapshot), report: reports?.player,
      bonds:bondView(snapshot,scene), forecast: forecast(snapshot), hasModel: !!this.model };
  }

  protected context(ref:Branch,viewer:string,line:string) {
    const state=this.ledger.snapshot(ref);
    if (!isViewerId(viewer) || !isViewer(state,viewer)) throw new GameError('invalid_viewer');
    const {steps,pages}=this.view(ref);
    const step=viewer==='player'?steps.at(-1):undefined;
    return {
      pages,actionId:step?.actionId??null,independent:!!state.moment,
      prompt:(earlier:Page[])=>scenePrompt(state,step?.action,line,step?.turn,viewer,earlier),
      local:()=>localText(state,step?.action,pages.filter(page=>page.version===state.version).length,step?.turn,viewer),
      interpret:(text:string)=>viewer==='player'?interpretResponse(state,text):{text},
    };
  }

  async handle(input: Input) {
    const ref = { saveId: id(input.saveId), branchId: id(input.branchId) };
    if (input.op === 'export' && ref.saveId === 'solo') return archive(this.db);
    const guestFields=(...keys:string[])=>Object.keys(input).every(k=>
      ['saveId','branchId','op','expectedVersion',...keys].includes(k));
    if (input.op==='guestPreview') {
      if (!guestFields('file','draft','images','sample')) throw new GameError('invalid_action');
      const state=this.ledger.snapshot(ref);
      if (state.version!==version(input.expectedVersion)) throw new GameError('stale_version',409);
      if (input.sample===true && guestFields('sample')) {
        let file;
        try { file=readFileSync(new URL('../examples/伊沃.guest.json',import.meta.url),'base64'); }
        catch { throw new GameError('missing_guest_file'); }
        return previewGuest({file});
      }
      return previewGuest(input);
    }
    if (input.op==='guestBook' || input.op==='guestArt') {
      const key=id(input.id), at=version(input.expectedVersion);
      const head=this.ledger.snapshot(ref).version;
      const segment=this.lineage(ref,head).findLast(item=>item.start<=at && at<=item.end);
      if (!segment) throw new GameError('invalid_version');
      const state=this.ledger.snapshot(segment.ref,at);
      if (!state.guests || !Object.hasOwn(state.guests,key)) throw new GameError('invalid_target');
      if (input.op==='guestArt') return {image:guestArt(this.db,ref.saveId,state.guests[key]!,input.portraitOnly===true)};
      return {guestPack:guestBook(this.db,ref.saveId,state.guests[key]!)};
    }
    if (input.op==='guestSave') {
      if (!guestFields('id','mode','actionId','source','profile')) throw new GameError('invalid_action');
      const mode=input.mode;
      if ((mode!=='create' && mode!=='update') || (mode==='create' && input.id!==undefined)) throw new GameError('invalid_action');
      const actionId=id(input.actionId), expectedVersion=version(input.expectedVersion);
      const key=mode==='create' ? guestId(ref.saveId,ref.branchId,actionId) : id(input.id);
      const {identity,files}=prepareGuest(input.source,input.profile);
      const result=this.ledger.submit({...ref,actionId,expectedVersion,action:{
        type:'guest',move:mode,id:key,identity,
      }},files);
      return {result,...this.view(ref)};
    }
    if (input.op === 'fork') return this.view(this.fork(ref, version(input.atVersion), id(input.newBranch)));
    if (input.op==='propose') {
      const state=this.ledger.snapshot(ref);
      if (state.version!==version(input.expectedVersion)) throw new GameError('stale_version',409);
      const plan=interpretHousing(input.text);
      if (!plan) throw new GameError('unknown_proposal');
      return previewHousing(state,plan);
    }
    if (input.op === 'placements') {
      const state = this.ledger.snapshot(ref, version(input.expectedVersion));
      const region = state.region;
      const scene=observe(state);
      if (!region || !scene.layout) throw new GameError('out_of_reach');
      if (input.angle !== undefined && !validAngle(input.angle)) throw new GameError('invalid_action');
      const mark=scene.chest?.phase==='returned'?scene.chest.mark:undefined;
      return placements(region.layouts[region.at]!, id(input.id), input.angle, mark??undefined);
    }
    if (input.op === 'observe') {
      const world=this.ledger.snapshot(ref,version(input.expectedVersion));
      if (input.viewer==='player' || !isViewer(world,input.viewer)) throw new GameError('invalid_viewer');
      return observe(world,input.viewer);
    }
    if (input.op === 'stop') return this.stop(ref, id(input.requestId));
    if (input.op === 'tell' || input.op === 'finish') return this.tell(ref, input);
    if (input.op === 'open') {
      if (ref.branchId === 'main') this.ledger.create(ref, this.opening, true);
      return this.view(ref);
    }
    if (input.op === 'act') {
      const result = this.ledger.submit({
        ...ref, actionId: id(input.actionId), expectedVersion: version(input.expectedVersion), action: action(input.action),
      });
      return { result, ...this.view(ref) };
    }
    throw new GameError('unknown_operation');
  }
}
