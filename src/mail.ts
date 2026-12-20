import type { Region, SiteId } from './region.ts';
import { content, snow, sunWindow } from './content.ts';
import type { World } from './rules.ts';
import { chargeFaith, miracleCosts } from './sanity.ts';

export type Mail = { sent:number; letter:string; reply?:string; taken?:true; installed?:true; rang?:number };
export type MailAction = {type:'mail';move:'send';words:string} | {type:'mail';move:'take'|'install'|'chime'};
const contract = snow.events.mail;
const {path,hold} = contract;
const up = path.length-1;
const down = up+hold;
const back = down+up;
const miracle = snow.miracles.chime;
const goods:Record<string,{name:string}>=snow.objects;
export const keeperId=contract.keeper;
export const keeper=content.lives[keeperId]!;
const stopAt=(age:number)=>path[age<=up ? age : Math.min(up,Math.max(0,back-age))]!;
const sealedReply=(sent:number)=>sunWindow(sent+down,keeper.home)?contract.sun:contract.shade;
export function bellNote(region:Region) {
  const box=region.mail;
  if (!box || box.rang===undefined) return;
  const age=box.rang-box.sent;
  return '你听见'+content.sites[stopAt(age)]!.name+'传来铃声。'+(age>=down?
    '两声短响，箱子已在回程。':'一声长响，灯芯还在上山。');
}
export function hearMail(world:World) {
  const {region}=world;
  const box=region?.mail;
  const player=world.lives.player;
  if (!player || !region || !box || !path.includes(region.at) || region.ticks-box.sent>=back) return 'out_of_reach';
  if (!world.prayers?.proofs.redbell) return 'no_proof';
  if (box.rang===region.ticks) return 'unchanged';
  const cost=miracleCosts[miracle.cost as keyof typeof miracleCosts]+(player.faith?.[miracle.patron]??0);
  if (player.sanity && player.sanity.current<cost) return 'low_sanity';
  chargeFaith(world,'player',{miracle:cost});
  box.rang=region.ticks;
}
export function validMail(region:Region) {
  const box=region.mail;
  if (box===undefined) return true;
  if (!box || !Number.isSafeInteger(box.sent) || box.sent<0 || box.sent>region.ticks ||
      !validLetter(box.letter) || box.letter!==box.letter.trim() ||
      !region.visited.includes(path[0] as SiteId)) return false;
  const age=region.ticks-box.sent;
  if (box.rang!==undefined && (!Number.isSafeInteger(box.rang) || box.rang<box.sent ||
    box.rang>region.ticks || box.rang-box.sent>=back)) return false;
  if (age<down) {
    if (box.reply!==undefined) return false;
  } else {
    const reply=sealedReply(box.sent);
    if (box.reply!==reply) return false;
  }
  if (box.taken!==undefined && (box.taken!==true || age<back)) return false;
  if (box.installed!==undefined && (box.installed!==true || !box.taken || age<=back || !region.visited.includes(contract.target as SiteId))) return false;
  return true;
}
export const validLetter = (words:unknown):words is string=>typeof words==='string' && words.isWellFormed()
  && !!words.trim() && [...words].length<=120 && !/[\u0000-\u001f\u007f]/.test(words);

// 行程由同一个段钟推算。回信在山上封箱时写定，稍后天色变化不能改写它。
export function carryMail(region:Region) {
  const box=region.mail;
  if (box && region.ticks-box.sent===down && !box.reply) box.reply=sealedReply(box.sent);
}

export function handleMail(region:Region,action:MailAction,visible:boolean) {
  const {at,ticks,mail} = region;
  if (!visible) return 'need_light';
  if (action.move==='send') {
    if (at!==path[0]) return 'out_of_reach';
    if (!validLetter(action.words)) return 'invalid_letter';
    if (mail) return 'mail_sent';
    region.mail={sent:ticks,letter:action.words.trim()};
    return;
  }
  if (action.move==='take') {
    if (at!==path[0]) return 'out_of_reach';
    if (!mail?.reply || ticks-mail.sent<back) return 'mail_not_here';
    if (mail.taken) return 'unchanged';
    mail.taken=true;
    return;
  }
  if (action.move==='install') {
    if (at!==contract.target) return 'out_of_reach';
    if (!mail?.taken) return 'no_lens';
    if (mail.installed) return 'unchanged';
    mail.installed=true;
    return;
  }
  return 'invalid_action';
}

// 只有跟到邮箱的人能看见它经过。投递两端可读自己的信，路上只能看到外面的货签。
export function mailView(region:Region,at:SiteId,viewer:string,visible:boolean) {
  if (!path.includes(at)) return null;
  const {mail} = region;
  const player = viewer==='player';
  const age = region.ticks-(mail?.sent??0);
  const phase = !mail?'idle':mail.installed?'installed':mail.taken?'carried':
    age>=back?'ready':age>=down?'down':age>=up?'arrived':'up';
  const position = stopAt(age);
  const inHand = player && mail?.taken && !mail.installed;
  const here = !!mail && !mail.taken && position===at && visible;
  const station = at===path[0] || at===path[up];
  const opened = player && visible && station && mail &&
    (at===path[0] || age>=up);
  const readReply = opened && (at===path[up] || age>=back);
  const mounted = mail?.installed && (player || at===contract.target && visible);
  const cargo = here || inHand ? goods[age<down?contract.up:contract.down]!.name : null;
  const words = here ? (phase==='ready'?'邮箱回到了营火边。':phase==='arrived'?
    '诺尔打开邮箱，取出白麻灯芯。':'邮箱的铜牌上刻着“'+cargo+'”。') : null;
  return {
    status:mounted?'installed':inHand?'carried':here?phase:mail && player?'away':'idle',
    here, cargo, visible, station, words, heard:player && mail?.rang===region.ticks?bellNote(region):undefined,
    ...(opened ? {letter:mail.letter} : {}),
    ...(readReply && mail.reply ? {reply:sealedReply(mail.sent)} : {}),
  };
}
