import { validDecision } from './decisions.ts';
import { validBond } from './company.ts';
import { isFacing, validAngle } from '../furniture.ts';
import { GameError } from '../session.ts';
import { fields, validErrand, validIdea } from './planning.ts';
import { validRoom } from './annex.ts';
import type { Library } from './library.ts';
import type { Action } from './simulation.ts';

import type { WorldOp, Hook } from './contracts.ts';
import type { LinkAnchor } from './scene.ts';

export type WorldAction=
  | {type:'world_op';op:WorldOp}
  | {type:'world_confirm';id:string;accept:boolean}
  | {type:'world_ack';ids:string[]}
  | {type:'world_reply';ops:WorldOp[];found:boolean;issues:string[];prose:string;opsHash:string;textHash:string;
      anchor?:LinkAnchor;hooks?:Hook[];menu?:Action[]}
  | {type:'world_adopt';stat:import('./contracts.ts').StatData;anchor:LinkAnchor};

function safeJson(value:unknown):boolean {
  if (!value || typeof value!=='object') return typeof value!=='number'||Number.isFinite(value);
  return Object.entries(value).every(([k,x])=>!['__proto__','prototype','constructor'].includes(k) && safeJson(x));
}
export function validOp(value:unknown):value is WorldOp {
  return !!value && typeof value==='object' && !Array.isArray(value) && Object.hasOwn(value,'op') &&
    typeof (value as WorldOp).op==='string' && safeJson(value);
}
export function cleanOp(op:WorldOp):WorldOp {
  const copy={...op};
  delete copy.confirmed;
  return copy;
}
const word=(v:unknown)=>typeof v==='string' && /^[a-zA-Z0-9_.-]{1,100}$/.test(v);
const coord=(v:unknown)=>typeof v==='number' && Number.isFinite(v) && Number.isSafeInteger(Math.trunc(v));
// 这里核对规范写法，落点是否真实存在由所指布局的 navigation 决定。
const key=(v:unknown)=>typeof v==='string' && v.length<=72 && v.split(',').length===3 &&
  v.split(',').every(n=>/^-?\d+(?:\.\d{1,5})?$/.test(n) && coord(Number(n)) && String(Number(n))===n);

export function validSceneRef(v:unknown) {
  return fields(v,['area','scene','layout','section']) && word(v.area) && word(v.scene) && word(v.layout) && word(v.section);
}

export function validAction(a:unknown,kit:Library):a is Action {
  if (a===null || typeof a!=='object' || !Object.hasOwn(a,'type')) return false;
  const {at,...v}=a as Record<string,unknown>;
  if (Object.hasOwn(a,'at') && !validSceneRef(at)) return false;
  const only=(...keys:string[])=>fields(v,['type',...keys]);
  switch(v.type) {
    case 'world_op':return only('op') && validOp(v.op);
    case 'world_confirm':return only('id','accept') && typeof v.id==='string' && /^cf\.\d+$/.test(v.id) && typeof v.accept==='boolean';
    case 'world_ack':return only('ids') && Array.isArray(v.ids) && v.ids.every(x=>typeof x==='string');
    case 'world_reply':return only('ops','found','issues','prose','opsHash','textHash','anchor','hooks','menu') &&
      Array.isArray(v.ops) && v.ops.every(validOp) && typeof v.found==='boolean' && typeof v.prose==='string' &&
      typeof v.opsHash==='string' && typeof v.textHash==='string' && Array.isArray(v.issues) && v.issues.every(x=>typeof x==='string') &&
      (v.hooks===undefined || Array.isArray(v.hooks) && v.hooks.every(h=>typeof h?.text==='string' && typeof h?.id==='string')) &&
      (v.menu===undefined || Array.isArray(v.menu) && v.menu.every(x=>typeof x?.type==='string' &&
        !x.type.startsWith('world_') && x.type!=='guest' && validAction(x,kit))) && safeJson(v);
    case 'choose':return validDecision(v);
    case 'bond':return only('id','moment','delta','words') && validBond(v);
    case 'guest':return v.move==='remove' && only('id','move') && word(v.id);
    case 'lamp':case 'claim':case 'trace':return only();
    case 'plant':return at!==undefined && only('deck','to') && word(v.deck) && key(v.to);
    case 'rest':return only() || only('until') && v.until==='dawn';
    case 'walk':return key(v.to) && (only('to') || only('to','exit') && word(v.exit) && at!==undefined);
    case 'go':return word(v.to) && (only('to') || only('to','exit') && word(v.exit) && at!==undefined);
    case 'meet':return only('motive','destination') && word(v.destination) && kit.motives.some(m=>m.id===v.motive);
    case 'errand':return only('from','event') && word(v.from) && validErrand(v.event,kit);
    case 'report':return word(v.id) && (only('id') || only('id','item') && word(v.item));
    case 'use':case 'study':case 'accept':case 'shift':case 'supply':return only('id') && word(v.id);
    case 'lid':return only('open') && typeof v.open==='boolean';
    case 'arrange':return word(v.id) && coord(v.x) && coord(v.y) &&
      (only('id','x','y','angle') && validAngle(v.angle) || only('id','x','y','facing') && isFacing(v.facing));
    case 'store':case 'take':return only('id','item') && word(v.id) && word(v.item);
    case 'kindle':return only('from','zone','id','item') && word(v.from) && word(v.zone) && word(v.id) && word(v.item);
    case 'fight':
      return v.move==='step'?only('move','cell') && Number.isSafeInteger(v.cell):
        only('move') && typeof v.move==='string' && ['enter','guard','pulse','leave'].includes(v.move);
    case 'explore':return only('from','idea') && word(v.from) && validIdea(v.idea,kit);
    case 'annex':return only('from','zone','idea') && word(v.from) && word(v.zone) && validRoom(v.idea,kit);
    case 'hatch':return only('from','zone','to','open') && word(v.from) && word(v.zone) && word(v.to) && typeof v.open==='boolean';
    case 'shortcut':return word(v.from) && word(v.zone) && word(v.to) && (only('from','zone','to') ||
      only('from','zone','to','access') && (v.access==='ladder'||v.access==='stairs'||v.access==='straight'));
    default:return false;
  }
}

export function parseAction(v:unknown,kit:Library) {
  if (!validAction(v,kit) || v.type==='world_reply' || v.type==='world_adopt') throw new GameError('invalid_action');
  return v.type==='world_op'?{...v,op:cleanOp(v.op)}:v;
}
