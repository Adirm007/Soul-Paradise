import societyData from '../../content/society.json' with { type: 'json' }
import { pursuitLine, resolveFaith, type Sanity } from '../sanity.ts';
import { add } from '../souls.ts';
import { chapter, type Context } from './decisions.ts';
import { vitality, costOfFaith, knownRemains } from './expedition.ts';
import { address } from './map.ts';
import { areaOf, localTime, spendingLimit } from './travel.ts';
import { atDeck } from './space.ts';
import { remember, rosterName, type Member } from './company.ts';
import { assigned, dutyOf, finishShift } from './watch.ts';
import type { State } from './simulation.ts';
import type { Library } from './library.ts';

type Petition={
  id:string;area:string;at:string;source:string;name:string;heard:number;voice:string;
  asked:boolean;reply?:string;words?:string;mark?:string;
} & ({kind:'job';zone:string;held:number;mind:Sanity}|{kind:'shift';worker:string;duty:string});
type Invocation={to:string;at:string;form:string;words:string;answer:string;cost:number;ticks:number};
type Patron=Library['campaign']['faiths'][number];
export function devotions(kit:Library) {
  const known=kit.campaign.faiths.filter(f=>f.reach==='广传').map(f=>f.id);
  return {
    known,depth:{} as Record<string,number>,taught:'',veil:false,warningUntil:0,
    history:[] as Invocation[],petitions:[] as Petition[],last:{} as Record<string,number>,lastWatch:{} as Record<string,number>,
    // 每位受祷者有自己的供桌。祭物和赠回的份额均按来源转移。
    altars:Object.fromEntries(kit.campaign.faiths.map(f=>[f.id,3])) as Record<string,number>,
  };
}
export type Faith=ReturnType<typeof devotions>;
export const dailyFaith=(s:State)=>Object.values(s.faith.depth).reduce((a,b)=>a+b,0);

function storedAt(s:State) {
  const stocked=(stock?:Record<string,number>)=>stock && Object.values(stock).some(n=>n>0);
  return s.visited.map(id=>s.map.sites[id]!).find(site=>
    s.troubles[site.id]?.absent?.rooms.some(r=>r.items.some(i=>stocked(i.stock))) ||
    site.space.decks.some(d=>d.storage && Object.values(d.storage).some(stocked)));
}
function evidence(s:State,p:Patron) {
  if (p.reach==='广传') return true;
  switch(p.gift) {
    case 'locate':return knownRemains(s).length || !!storedAt(s);
    case 'veil':return Object.values(s.troubles).some(t=>t.traced);
    case 'warmth':return Object.values(s.company.bonds).some(b=>b.score>=20);
    case 'warn':return s.travel.mail.some(m=>m.taken) || s.travel.letters.some(m=>m.phase==='taken' && m.reply && !['missing','blocked'].includes(m.reply.result));
    default:return s.expedition.victories>0;
  }
}

// 交付是真实指向证据，求助者和旅人分开以后才能听见这次祈告。世界中没有“神职”等级。
export function hear(s:State,kit:Library) {
  if (!s.hp) return;
  for (const p of kit.campaign.faiths)
    if (!s.faith.known.includes(p.id) && evidence(s,p)) s.faith.known.push(p.id);
  if (vitality(s,kit)<10) return;
  for (const region of [s,...Object.values(s.travel.away)]) {
    for (const job of Object.values(region.jobs)) {
      if (!job.paid || !s.travel.road && job.origin===s.at || s.faith.petitions.some(v=>v.source===job.id)) continue;
      const voice='“那天帮我交接的人，听得见吗？门外有脚步声，一直在绕圈。要不要把灯留着？”';
      const prayer:Petition={kind:'job',zone:job.inside?.speaker??'entry',id:address(job.id,'voice'),source:job.id,area:region.map.area.id,at:job.origin,
        name:job.person,heard:s.ticks,asked:false,voice,held:0,mind:{current:70,recoverableMax:100,baseMax:100}};
      prayer.mind=resolveFaith(prayer.mind,{prayer:1}).next;
      s.faith.petitions.push(prayer);
    }
  }
}

function chargeResident(p:Member,amount:number,gift=false) {
  if (!p.mind) return;
  const before=p.mind.current;
  p.mind=resolveFaith(p.mind,gift?{gift:amount}:{prayer:amount}).next;
  if(before>pursuitLine || p.mind.current>pursuitLine) p.pursuit=0;
}

// 轮班单就是指向。祈告只从确实到岗的那个人发出，扣他的理智，不复制人物资料。
// 每地每天最多一次。长时间休息、异地旅行也逐段收听、到期。
export function hearWatch(s:State,kit:Library) {
  if (!s.hp || vitality(s,kit)<10) return;
  for(const post of Object.values(s.society.stations)) {
    const {watch,site,area}=post,current=watch.shift;
    if (!current || current.prayer || current.due<=s.ticks || !s.travel.road && site===s.at) continue;
    const day=localTime(s,area).day;
    // 一地一天的收听记录随旅人保存。撤营重建、换班和清理旧回音都不能重领。
    if(s.faith.lastWatch[site]===day) continue;
    const worker=s.company.members[current.worker]!;
    if(!assigned(s,post).includes(worker) || worker.mind && worker.mind.current<=31) continue;
    const duty=dutyOf(kit,current.duty),id=address(current.id,'call');
    chargeResident(worker,1);
    remember(worker,s.ticks,'我朝轮班单上留下的记号祈祷，想请旅人帮忙。');
    current.prayer=id;
    s.faith.lastWatch[site]=day;
    const name=rosterName(worker);
    s.faith.petitions.push({kind:'shift',id,source:current.id,area,at:site,name,worker:worker.id,
      duty:duty.id,heard:s.ticks,asked:false,voice:'“是我，'+name+'。'+duty.voice+'”'});
  }
  const old=s.faith.petitions.filter(p=>p.kind==='shift' && !!p.reply);
  if(old.length>32) s.faith.petitions=s.faith.petitions.filter(p=>!old.slice(0,-32).includes(p));
}

function reached(s:State,call:Petition) {
  if (call.kind==='job') {
    const job=areaOf(s,call.area)?.jobs[call.at];
    return job?.id===call.source && job.paid;
  }
  const post=s.society.stations[call.at],current=post?.watch.shift;
  return !!post && post.area===call.area && current?.id===call.source && current.worker===call.worker &&
    current.prayer===call.id && current.due>s.ticks && assigned(s,post).some(p=>p.id===call.worker);
}

// 只下发祈求者自己说出的片段和旅人能够记得的答复。
export function voices(s:State) {
  const calls=s.faith.petitions.filter(c=>!c.reply && reached(s,c));
  const pending=calls.map(c=>{
    const left=c.kind==='shift'?s.society.stations[c.at]!.watch.shift!.due-s.ticks:null;
    return {id:c.id,voice:c.voice,left,asked:c.asked};
  });
  const history=s.faith.petitions.filter(c=>c.reply).slice(-6).reverse().map(c=>({
    id:c.id,voice:c.voice,answer:c.words??'',mark:c.mark??'',ended:c.reply==='ended',
  }));
  return {pending,history};
}

export function deliverGifts(s:State,area:string) {
  const store=s.society.areas[area]!;
  for(const c of s.faith.petitions) if(c.kind==='job' && c.area===area && c.held) {
    store.stock=add(store.stock,c.held);
    store.deposited=add(store.deposited,c.held);
    c.held=0;
  }
}

function gift(s:State,p:Patron) {
  switch(p.gift) {
    case 'echo':{
      const last=s.faith.history.findLast(r=>r.at===s.at && r.answer!=='没有回应。');
      return last?'你又听到自己上次留下的话，“'+last.words+'”。':'最初的一句话绕回来，在你耳边停下。';
    }
    case 'share':
      if (!s.faith.altars[p.id]) return '';
      s.faith.altars[p.id]!--;s.jug=add(s.jug,1);
      return '供桌给你的壶分来 1 份魂。';
    case 'locate':{
      const lost=knownRemains(s).at(-1);
      if (lost) return '失落的残魂还在'+lost.where+'。';
      const place=storedAt(s);
      return place?'你记起了在'+place.name+'的寄存。':'掌心里只剩一片空壳。';
    }
    case 'veil':s.faith.veil=true;return '下一次迎面而来的攻击会错开。';
    case 'warmth':s.stamina=Math.max(s.stamina,4);return '疲倦散去了一些。';
    case 'warn':s.faith.warningUntil=s.ticks+6;return '接下来六段，能提前辨认对手下一拍的动静。';
    default:return '';
  }
}

function invoke(s:State,p:Patron,form:string,words:string) {
  const f=s.faith,depth=f.depth[p.id]??0;
  const cost=1+depth;
  if (form==='仪式') {
    if (s.jug<1) return {reason:'insufficient'};
    s.jug=add(s.jug,-1);f.altars[p.id]!++;
  }
  costOfFaith(s,{prayer:cost});
  const addressed=f.known.includes(p.id) && p.power>=10;
  const answered=addressed && (form==='仪式' || depth>0 || form==='咒文' && f.taught===p.id);
  const help=answered && (f.last[p.id]??-1)<s.ticks?gift(s,p):'';
  if (help) {
    costOfFaith(s,{gift:2});f.taught=p.id;f.last[p.id]=s.ticks;
  }
  const answer=help?p.sign+help+'你记下了神术的用法。':'没有回应。';
  const text=words||'请指给我一条能走下去的路。';
  f.history.push({to:p.id,at:s.at,form,words:text,answer,cost:cost+(help?2:0),ticks:s.ticks});
  if(f.history.length>32) f.history.shift();
  return {text:'向'+p.name+'发出'+form+'。祈祷 −'+cost+' 理智。'+(form==='仪式'?'供桌收下 1 份魂。':'')+
    (help?'获赠 −2 理智。':'')+answer};
}

export function prayers(ctx:Context) {
  const {s,kit,lit}=ctx;
  const book=chapter('faith','祈愿'),{lines,add:offer}=book,f=s.faith;
  if(s.travel.road) return responses(ctx,book);
  const active=kit.campaign.faiths.filter(p=>f.known.includes(p.id));
  if (dailyFaith(s)) lines.push('下次清晨，维持信仰消耗 '+dailyFaith(s)+' 点理智。');
  if (f.veil) lines.push(societyData.faith.veilReminder);
  if (f.taught) lines.push('已领受神术。施术时另付代价。');
  for (const p of active) {
    const depth=f.depth[p.id]??0;
    lines.push(p.name+' · '+p.reach+' · '+societyData.faith.depthLabels[depth]+'。'+p.link+'。'+
      (depth?'你有些'+p.impulse[depth-1]+'。':''));
    offer('pray/'+p.id,'向'+p.name+'祈祷','理智 −'+(1+depth)+'。得到回应时另扣 2 点。',words=>invoke(s,p,'祷词',words),'想向对方求什么？');
    if (lit) offer('rite/'+p.id,'向'+p.name+'献上一份魂','以仪式指向对方。祈祷 −'+(1+depth)+' 理智，获赠另扣 2 点。',words=>invoke(s,p,'仪式',words),'仪式中的请求');
    if (f.taught===p.id) offer('chant/'+p.id,'重念'+p.name+'的咒文','理智 −'+(1+depth)+'。获赠另扣 2 点。',words=>invoke(s,p,'咒文',words),'请求的内容');
    for (const delta of [1,-1]) {
      const next=depth+delta;
      if(next<0||next>3) continue;
      offer((delta>0?'closer/':'distance/')+p.id,(delta>0?'加深':'淡化')+'对'+p.name+'的信仰',
        '深度 '+depth+' → '+next+'，每个清晨为这份信仰付出 '+next+' 点理智。',()=>{
          f.depth[p.id]=next;
          return {text:'对'+p.name+'的信仰变为'+societyData.faith.depthLabels[next]+'。'};
        });
    }
  }
  for(const old of f.history.slice(-3)) lines.push('回想 · '+old.form+'，'+old.answer);
  return responses(ctx,book);
}

function responses({s,kit,lit}:Context,book:ReturnType<typeof chapter>) {
  const {add:offer,lines}=book;
  for(const call of s.faith.petitions) {
    const post=call.kind==='shift'?s.society.stations[call.at]:undefined;
    const phase=post?.watch.shift;
    const worker=call.kind==='shift'?s.company.members[call.worker]:undefined;
    if (call.reply) {
      const zone=call.kind==='job'?call.zone:'entry';
      if (!s.travel.road && lit && call.at===s.at && atDeck(s.map.sites[s.at]!.space)?.id===zone &&
          call.reply!=='ended' && call.reply!=='silent' && (!worker ||
            worker.alive && !worker.removed && worker.area===call.area && worker.site===s.at && worker.zone===zone))
        lines.push(call.name+'的回音 · '+call.mark+
          (call.kind==='job' && call.reply==='give'?(call.held?' 对方手里还留着 '+call.held+' 份魂。':' 赠魂已交到本区仓库。'):''));
      continue;
    }
    if(!reached(s,call)) continue;
    const deadline=phase?'这班还剩 '+(phase.due-s.ticks)+' 段。':'';
    lines.unshift('有人正向你祈祷。'+call.voice+deadline);
    if (!call.asked) offer('ask/'+call.id,'再听清一点','追问一次，仍可稍后答复。'+deadline,()=>{
      call.asked=true;
      call.voice=call.kind==='shift'?'“我是'+call.name+'，在'+areaOf(s,call.area)!.map.sites[call.at]!.name+'。'+dutyOf(kit,call.duty).question+'”':
        '“门后是空的，可门闩在自己往上滑。帮我把灯留到下一班吧。”';
      if(worker) remember(worker,s.ticks,'我听见旅人在追问，又说了一遍。');
      return {text:'掌心又传来敲门声。'+call.voice};
    });
    const given=worker && !worker.mind?'对方生于永夜，免受理智诅咒。':'对方获赠 −5 理智。';
    const quicker=phase?Math.min(2,phase.due-s.ticks-1):0;
    for(const reply of societyData.legacy.replies) {
      const {id,name,price}=reply;
      const shift=id==='give'?post:phase;
      const detail=(shift && reply.shift?reply.shift:reply.detail).replace('{ticks}',String(quicker))+(id==='give'?given:'');
      if(id==='answer' && phase && !quicker) continue;
      const blessing=id==='answer' && (!worker || worker.mind)?'对方获赠 −2 理智。':'';
      offer(id+'/'+call.id,name,detail+(price?'你消耗 '+price+' 点理智。':'')+blessing,words=>{
        if(!reached(s,call) || call.reply) return {reason:'unavailable'};
        if(id==='give') {
          const reason=spendingLimit(s,kit,3);
          if(reason) return {reason};
        }
        if(price) costOfFaith(s,{miracle:price});
        let mark='';
        switch(id) {
          case 'give':
            s.jug=add(s.jug,-3);
            if(call.kind==='job') {
              call.held=add(call.held,3);
              call.mind=resolveFaith(call.mind,{gift:5}).next;
              mark='一只杯子在你掌心浮现，杯底的牙齿咬住了边沿。赠魂到了对方手里。';
            } else {
              post!.watch.pot=add(post!.watch.pot,3);
              chargeResident(worker!,5,true);
              mark='掌纹里长出一排细小的手。对方接过三份魂，收进值守公用的油钱里。';
            }
            break;
          case 'answer':
            if (call.kind==='job') {
              const key=call.at+'/'+call.zone;
              s.expedition.light[key]=Math.max(s.expedition.light[key]??0,s.ticks+6);
              call.mind=resolveFaith(call.mind,{gift:2}).next;
              mark='灯壁上睁开一只眼。光会在祈求者身边停留六段。';
            } else {
              chargeResident(worker!,2,true);
              phase!.progress+=quicker;
              phase!.due-=quicker;
              mark='你的掌纹从两边同时卷起，替对方分担了 '+quicker+' 段工作。';
            }
            break;
          case 'harm':{
            const mind=call.kind==='job'?call.mind:worker!.mind;
            if(mind) {
              if(worker && mind.current>pursuitLine) worker.pursuit=0;
              mind.current=Math.max(0,mind.current-12);
            }
            mark=post?'墨水从轮班单里往外爬。这班提前中断。':'灯芯发出一声尖叫，门外的脚步停在了门里。';
            break;
          }
          case 'bargain':
            if (phase) phase.due++;
            s.faith.warningUntil=Math.max(s.faith.warningUntil,s.ticks+4);
            mark='一串细小的耳朵沿掌纹张开，你听见了远处的脚步。'+(phase?'对方多留一段。':'');
            break;
          case 'decline':mark='祈求者听到了你的拒绝。';break;
          case 'silent':mark='这次祈告归于寂静。';break;
        }
        call.reply=id;call.mark=mark;
        if(words) call.words=words;
        if(worker && id!=='silent') remember(worker,s.ticks,'我收到了回应。'+
          (words?'旅人说，“'+words+'”':'')+(id==='give'?'我把赠魂留作油钱。':id==='harm'?'我没能交完这一班。':name+'。'));
        if(id==='harm' && post) finishShift(s,kit,post,'值守中断');
        const who=call.kind==='shift'?call.name+'的祈告 · ':'';
        return {text:who+name+'。'+(words?'你说，“'+words+'”':'')+mark};
      },id==='silent'?undefined:'你想怎样回答？');
    }
  }
  return book;
}

// 夜历四百年。上方保留旧档的轮班、仓储和同伴回音接口，正式域由注册表驱动。
import type { Deity, DivineArt, SecretChain, StatData, WorldRegistry, V2State } from './contracts.ts'
import { TICKS_PER_DAY as FAITH_DAY } from './contracts.ts'
import { active, activeEffect, announce, chance, field, learn, requireFact, shock, spend, transaction, type Turn, type Ledger } from './factions.ts'

const {effectTicks,defaultEffectTicks,witness}=societyData.faith
const durations:Record<string,number>=effectTicks

// JSON 的数字和模式会扩宽为 number / string，先核对契约再交给注册表。
function faithLevel(n:number):DivineArt['minDepth'] {
  if(n===1 || n===2 || n===3 || n===4 || n===5) return n
  throw new Error('受祷者资料含无效深度 '+n)
}
export const defaultDeities:Deity[]=societyData.deities.map((row):Deity=>{
  const {imprintMode}=row
  if(imprintMode!=='none' && imprintMode!=='gradual' && imprintMode!=='passive')
    throw new Error(row.id+' 的浸染模式无效')
  return {...row,imprintMode,
    imprint:row.imprint.map(mark=>({...mark,depth:faithLevel(mark.depth)})),
    arts:row.arts.map(art=>({...art,minDepth:faithLevel(art.minDepth)}))}
})
export const defaultSecrets:SecretChain[]=societyData.secrets

type Plea={id:string,from:string,voice:string,mind:number,souls:number,asked:boolean,answer?:string}
function newFaith() {
  return {tick:0,checked:-1,capProtected:false,depth:{} as Record<string,number>,marks:[] as string[],
    scars:{} as Record<string,number>,until:{} as Record<string,number>,mods:{} as Record<string,number>,
    secrets:[] as string[],clues:[] as string[],teaching:{} as Record<string,string[]>,imprints:[] as string[],
    passive:[] as string[],owed:0,bookmark:0,backlash:null as string|null,primary:null as string|null,
    costs:{pray:0,maintain:0,receive:0,art:0},petitions:[] as Plea[],deeds:0,
    known:[] as string[],voices:{} as Record<string,string>,soulGifts:{} as Record<string,number>,
    signals:[] as {to:string,words:string,tick:number}[],heating:{} as Record<string,number>,
    witnesses:{} as Record<string,{deeds:number,mind:number,souls:number,intercessions:string[]}>,
    answered:{} as Record<string,string>,serial:0}
}
type FaithBook=ReturnType<typeof newFaith> & Record<string,unknown>
function faithBook(s:Ledger) {
  const f=(s.faith?.costs && s.faith.petitions ? s.faith : Object.assign(newFaith(),s.pc.faith,s.faith)) as FaithBook
  f.marks=[...new Set([...f.marks,...s.pc.faith.marks])]
  if(f.readerMark===true && !f.marks.includes('readerMark')) f.marks.push('readerMark')
  s.faith=f
  return f
}
function publishFaith(t:Turn,f:FaithBook) {
  const gods=active(t.r.deities)
  const imposed=new Set(gods.flatMap(g=>g.imprint.map(x=>x.text)))
  f.mods={}; f.imprints=t.s.pc.faith.imprints.filter(x=>!imposed.has(x)); f.passive=[]
  for(const g of gods) {
    if(g.requiresMark && g.imprintMode==='passive' && f.marks.includes(g.requiresMark)) f.depth[g.id]??=1
    const n=f.depth[g.id]??0
    if(g.imprintMode==='passive' && n && (!g.requiresMark || f.marks.includes(g.requiresMark))) {
      f.passive.push(...g.arts.filter(a=>a.passive && a.minDepth<=n).map(a=>a.effectId))
    }
    if(g.imprintMode==='gradual') f.scars[g.id]=Math.max(n,f.scars[g.id]??0)
    const level=g.imprintMode==='gradual'?f.scars[g.id]??0:n
    for(const stain of g.imprint.filter(m=>m.depth===level)) f.imprints.push(stain.text)
    for(const stain of g.imprint.filter(m=>m.depth<=level))
      for(const [k,v] of Object.entries(stain.mods??{})) if(typeof v==='number') f.mods[k]=Math.max(f.mods[k]??0,v)
  }
  f.capProtected=f.passive.includes('clarity')
  if(!f.primary || !f.depth[f.primary]) f.primary=gods.find(g=>f.depth[g.id])?.id??null
  const {primary,depth,marks,imprints,backlash}=f
  t.s.pc.faith={primary,depth,marks,imprints,backlash,readerMark:marks.includes('readerMark')}
}
function priceFaith(t:Turn,f:FaithBook,k:keyof FaithBook['costs'],amount:number) {
  const cost=Math.max(0,Math.ceil(amount))
  shock(t.s,cost); f.costs[k]+=cost
}
function backlash(t:Turn,f:FaithBook) {
  const rivals=active(t.r.deities).filter(g=>g.jealous && (f.depth[g.id]??0)>0)
  if(rivals.length<2) return false
  const day=Math.floor(t.tick/FAITH_DAY)
  if(f.checked===day) return true
  f.checked=day
  const weight=rivals.reduce((n,g)=>n+f.depth[g.id]!,0)
  const roll=chance(t.seed,day,'backlash')
  if(roll<Math.min(.9,.025*weight*weight)) {
    t.s.pc.hp.cur=0
    f.backlash='诸声同时索取你的最后一口气。你当场死去。'
  } else if(roll<Math.min(1,.32+.13*weight)) {
    const m=t.s.pc.sanity
    m.base=Math.max(0,m.base-20);m.cap=Math.max(0,m.cap-20);shock(t.s,0)
    f.backlash='精神碎裂，理智基础与可恢复上限各损失二十。'
  } else {shock(t.s,weight);f.backlash='耳边同时响起索债声，失去 '+weight+' 理智。'}
  announce(t,'backlash',f.backlash)
  return true
}
function activeClues(t:Turn,f:FaithBook) {
  return activeChains(t.r).flatMap(c=>{
    const clue=c.clues.find(x=>!f.clues.includes(x.id))
    return clue && clue.cityId===t.city?[{c,clue}]:[]
  })
}
const activeChains=(r:WorldRegistry)=>[...r.secrets.values()]
export function deityView(s:V2State,r:WorldRegistry,city:string,viewer='resident') {
  const f=s.faith as FaithBook|undefined
  const known=viewer==='pc'?f?.secrets:f?.teaching?.[viewer]
  return active(r.deities).flatMap(g=>{
    const revealed=!!g.truthGroupId && !!known?.includes(g.truthGroupId)
    const local=g.aliases.filter(a=>a.city===city || a.nation && a.nation===r.cities.get(city)?.nationId ||
      a.region && a.region===r.cities.get(city)?.regionId)
    const names=local.length?local:[{id:g.id,name:g.name}]
    return names.filter(a=>g.tier==='true' || revealed || a.id!==g.id || viewer==='pc' && (f?.depth?.[g.id]||f?.known?.includes(g.id)))
      .map(a=>({id:a.id,name:a.name,...(revealed?{also:g.name}:{} )}))
  })
}
export function tickFaith(t:Turn) {
  const f=faithBook(t.s),{pc,where}=t.s
  if(!f.tick || t.tick%FAITH_DAY===0) publishFaith(t,f)
  if(where.tags.includes('solar_miracle') && !activeEffect(t.s,'drive_dark',t.tick) && !activeEffect(t.s,'steady_light',t.tick))
    where.tags=where.tags.filter(x=>x!=='solar_miracle')
  if(f.owed && !activeEffect(t.s,'numb',t.tick)) {
    shock(t.s,f.owed);announce(t,'faith','散场后狂欢索回 '+f.owed+' 点理智。');f.owed=0
  }
  if(t.tick%FAITH_DAY===0 && t.tick>f.tick && pc.hp.cur>0) {
    for(const g of active(t.r.deities)) if(f.depth[g.id]) priceFaith(t,f,'maintain',f.depth[g.id]!*g.costs.maintainPerDay)
    backlash(t,f)
    pc.faith.backlash=f.backlash
    const m=(k:string)=>f.mods[k]??0
    const debt=Array.isArray(t.s.economy?.debts) && t.s.economy.debts.length
    const distress=(!t.s.party?.length?m('alone')+m('silence'):0)+(where.room?m('closed'):0)+
      (where.observed?m('gaze'):0)+(debt?m('debt'):0)+(t.s.time?.light==='day'?m('day'):0)+
      (t.s.pack.weapons.some(w=>w.damp)?m('wear'):0)+(!activeEffect(t.s,'feast',t.tick)?m('revel'):0)
    if(distress) {shock(t.s,distress);announce(t,'imprint',f.imprints.join('、')+'，理智 −'+distress+'。')}
    if(m('peel')) pc.hp.cur=Math.max(0,pc.hp.cur-m('peel'))
    if(m('blackout') && where.tags.some(x=>['tide','harbor','sea'].includes(x))) {
      t.s.pack.lamp.lit=false;shock(t.s,m('blackout'));announce(t,'faith','涨潮时手指自己拧灭了提灯，远处的灯塔还亮着。')
    }
    if(f.passive.includes('vortex')) {
      const lead=activeClues(t,f)[0]
      if(lead) announce(t,'lead','衣袋里多了一张写着 '+(lead.clue.buildingId??lead.clue.cityId)+' 的旧收据。',t.city,{clue:lead.clue.id})
    }
    if(f.passive.includes('marginalia') && chance(t.seed,t.tick,'page')<.4) {
      const crisis=active(t.r.crises).find(c=>c.city===t.city)
      const stage=crisis && (t.s.crises?.lines as Record<string,{stage:number}>|undefined)?.[crisis.id]?.stage
      const future=crisis?.stages[(stage??0)+1]
      if(future) announce(t,'omen','页边的铅笔字预告了一个可能的明天。'+future.text)
    }
    if(f.deeds>=witness.deeds || Object.values(pc.skills).some(v=>v>=10)) {
      const from=t.s.party?.[0]?.id??'household.'+t.city
      if(chance(t.seed,t.tick,from)<.35) hearPrayer(t,from,'灯要灭了……当初救人的那双手还在吗？')
    }
  }
  if(pc.sanity.cur<=0 && f.passive.includes('bookmark') && f.bookmark<=t.tick) {
    shock(t.s,-30); f.bookmark=t.tick+FAITH_DAY*3; announce(t,'faith','旧页拦住坠落的念头，理智回转三十。')
  }
  if(t.s.faith) t.s.faith.tick=t.tick
}
export function hearPrayer(t:Turn,from:string,voice:string) {
  const f=faithBook(t.s)
  const id='plea.'+(++f.serial)
  f.petitions.push({id,from,voice:[...voice].slice(0,28).join(''),mind:68,souls:0,asked:false})
  announce(t,'petition','掌纹里传来半句话。'+f.petitions.at(-1)!.voice,t.city,{id})
}
export function recordDeed(t:Turn,who:string) {
  const f=faithBook(t.s)
  if(++f.deeds>=witness.deeds && who) hearPrayer(t,who,'求您再听一次……轮班的灯还差一盏。')
  // 随队者也能凭共同经历成为指向。只记录同行时见证的事迹和实际分到的魂。
  for(const ally of t.s.party??[]) {
    const profile=f.witnesses[ally.id]??={deeds:0,mind:80,souls:0,intercessions:[]}
    profile.deeds++
  }
}
function mortalPrayer(t:Turn,f:FaithBook,id:string) {
  const listener=f.witnesses[id]
  requireFact(listener && listener.deeds>=witness.deeds && listener.souls>=witness.souls,'这份事迹还不足以让呼声抵达。')
  priceFaith(t,f,'pray',witness.pray)
  const roll=chance(t.seed,id,t.tick,++f.serial)
  const fragment=[...field(t.op.words)].slice(0,16).join('')
  listener.intercessions.push(fragment)
  const answer=listener.mind<=0 || roll<.18?'沉默':roll<.36?'追问':roll<.7?'赐福':roll<.92?'交换':'降灾'
  if(answer==='赐福') {
    listener.souls-=100;t.s.pack.zhan+=100;priceFaith(t,f,'receive',witness.receive)
  } else if(answer==='交换') {
    f.until.foresee=t.tick+2;listener.mind+=3;priceFaith(t,f,'receive',witness.bargain)
  } else if(answer==='降灾') shock(t.s,8)
  if(answer!=='沉默') listener.mind-=2
  announce(t,'petition',answer==='沉默'?'呼声断在半途。':'另一副指骨从掌纹里长出来。对方只听清了「'+fragment+'」，给出了'+answer+'。',t.city,{answer})
}
function answerPrayer(t:Turn,f:FaithBook) {
  const p=f.petitions.find(x=>x.id===(t.op.event??t.op.id) && !x.answer)
  requireFact(p,'这句祷告已经断了。')
  const action=field(t.op.action)
  if(action==='ask') {
    p.asked=true;p.voice='我是'+p.from+'，求你分些灯油，撑到接班。'
    announce(t,'petition',p.voice);return
  }
  requireFact(['silent','bless','bargain','curse'].includes(action),'可追问、沉默、赐福、交换或降灾。')
  if(action==='bless') {spend(t,100); p.souls+=100;p.mind-=3}
  if(action==='curse') p.mind=Math.max(0,p.mind-24)
  if(action==='bargain') {p.mind-=6;f.until.foresee=t.tick+6}
  p.answer=action
  announce(t,'petition',action==='silent'?'掌纹间的声音远去了。':'一片巨大的掌纹覆在求告者窗前。对方还剩 '+p.mind+' 点理智和 '+p.souls+' 厘魂。')
}
function miracle(t:Turn,f:FaithBook,g:Deity,a:DivineArt) {
  const {pc,pack,where}=t.s,k=a.effectId,target=field(t.op.target),words=field(t.op.words)
  const fight=(t.s.combat?.foes as {id:string,hp:number,owner?:string,move:number,kind:string,gauge:number}[]|undefined)
    ?.find(x=>!x.owner && x.hp>0 && (!target||x.id===target))
  let note=a.effect
  switch(k) {
    case 'drive_dark':case 'steady_light':
      if(k==='steady_light') requireFact(where.room,'稳光需要在室内。')
      where.lit='bright';where.tags=[...new Set([...where.tags,'solar_miracle'])];break
    case 'sear':
      requireFact(fight && Number.isFinite(fight.hp) && fight.hp>0,'火光没有照到交战目标。')
      fight.hp=Math.max(0,fight.hp-12);fight.gauge=Math.max(0,fight.gauge-3);break
    case 'purify':pc.wounds=pc.wounds.filter(w=>!['infection','poison','rot'].includes(w.kind));break
    case 'morale':
      pc.stamina.cur=pc.stamina.max
      for(const p of t.s.party??[]) p.mood='振奋'
      break
    case 'share_soul':
      requireFact(target && target!=='__proto__' && (t.s.party?.some(p=>p.id===target)||f.petitions.some(p=>p.from===target)),'没有那位同席者。')
      spend(t,100); f.soulGifts[target]=(f.soulGifts[target]??0)+100
      if(f.witnesses[target]) f.witnesses[target].souls+=100
      else {
        const p=f.petitions.find(x=>x.from===target)
        if(p) p.souls+=100
        else f.witnesses[target]={deeds:0,mind:80,souls:100,intercessions:[]}
      }
      break
    case 'clot':{
      const wound=pc.wounds.find(w=>w.bleeding)
      requireFact(wound,'身上没有流血处。')
      wound.bleeding=false;wound.treated=true;pc.hp.cur=Math.min(pc.hp.max,pc.hp.cur+5);break
    }
    case 'feast':shock(t.s,-4);break
    case 'mend':{
      const w=pack.weapons.find(w=>w.id===target)
      requireFact(w,'要修的武器不在身边。');w.damp=false
      Object.assign(w,{durability:100,broken:false})
      if(t.s.arms?.wear) (t.s.arms.wear as Record<string,number>)[target]=0
      if(f.mods.repair) f.until.unbreakable=t.tick+f.mods.repair
      break
    }
    case 'pressure':f.heating[t.city]=t.tick+FAITH_DAY;where.tags=where.tags.filter(x=>x!=='cold');break
    case 'graft':{
      const w=pc.wounds.find(w=>w.part===target && /arm|leg/.test(w.part))
      requireFact(w,'此处没有残肢创口。');pc.wounds=pc.wounds.filter(x=>x!==w);learn(t.s,'prosthetic.'+w.part);break
    }
    case 'echo':case 'senses':{
      if(k==='senses') {
        const speaker=t.s.present?.find(p=>p.talkable)
        requireFact(speaker,'附近没有交谈的人。')
        note=speaker.name+' 的声音传过来，语气'+(speaker.attitude<0?'警惕':'平静')+'。'
        learn(t.s,'listening');break
      }
      const voice=f.voices[where.building??t.city]
      requireFact(voice,'这里没有留下回应。');note=voice;break
    }
    case 'trace':case 'soul_trace':{
      const docs=t.s.orgs?.contracts as {id:string,remains:string,beneficiary:string}[]|undefined
      const mail=t.s.transport?.mail as {id:string,to:string,status:string}[]|undefined
      const item=k==='trace'?mail?.find(x=>x.id===target):docs?.find(x=>x.id===target)
      requireFact(item,'案卷里找不到指向。');note='to' in item?item.to+' · '+item.status:item.remains||item.beneficiary;break
    }
    case 'choke':{
      const pact=(t.s.orgs?.contracts as {id:string,kind:string,status:string,due:number}[]|undefined)?.find(c=>c.id===target)
      requireFact(pact?.kind==='throat' && pact.status==='live','没有尚待履行的喉契。')
      if(pact.due<=t.tick) {pact.status='broken';pc.hp.cur=0}
      else {
        f.until['throat.'+target]=pact.due
        note='履行时限仍有 '+(pact.due-t.tick)+' 段，气管里已能摸到契印。'
      }
      break
    }
    case 'bell_warning':
      requireFact(target && words && (t.s.party?.some(p=>p.id===target)||t.s.present?.some(p=>p.id===target)||f.petitions.some(p=>p.from===target)),'需要熟人和警告。')
      f.signals.push({to:target,words,tick:t.tick});break
    case 'recall':{
      const mail=(t.s.transport?.mail as {id:string,status:string,due:number}[]|undefined)?.find(x=>x.id===target && x.status==='returning')
      requireFact(mail,'没有对应退件。');mail.status='signed';mail.due=t.tick;break
    }
    case 'foresee':note=(fight && t.r.monsters.get(fight.kind)?.moves[fight.move]?.tell)??'耳后先响起一声危钟。';break
    case 'dim_corner':where.lit='dark';break
    case 'no_observer':where.observed=false;break
    case 'encore':pc.stamina.cur=Math.min(pc.stamina.max,pc.stamina.cur+2*(pc.hp.max-pc.hp.cur));break
    case 'numb':f.owed+=12;shock(t.s,-6);break
  }
  f.until[k]=t.tick+(durations[k]??defaultEffectTicks)+(k==='mend'?(f.mods.repair??0):0)
  priceFaith(t,f,'art',g.costs.art+a.sanity)
  announce(t,'miracle',a.manifest+(note===a.effect?'。':'。'+note),t.city,{effect:k,until:f.until[k],target})
}


export function devotionAction(t:Turn) {
  const f=faithBook(t.s),{op,s,r,city}=t
  publishFaith(t,f)
  if(op.op==='respond') return answerPrayer(t,f)
  if(op.op==='investigate') {
    if(op.action==='confide') {
      const target=s.present?.find(person=>person.id===op.target && person.talkable)
      const c=r.secrets.get(field(op.id))
      requireFact(target && c && f.secrets.includes(c.id),'只可向在场的交谈对象出示已经拼合的卷宗。')
      const shared:string[]=f.teaching[target.id]??=[]
      if(!shared.includes(c.id)) shared.push(c.id)
      announce(t,'secret',target.name+' 看过了证据，今后认得这组名字。',city,{viewer:target.id})
      return
    }
    const step=activeClues(t,f).find(v=>(op.id===v.c.id || op.id===v.clue.id) &&
      (!v.clue.buildingId || v.clue.buildingId===s.where.building))
    requireFact(step,'需要按线索到现场核对。')
    const {c,clue}=step
    f.clues.push(clue.id)
    const complete=c.clues.every(v=>f.clues.includes(v.id))
    if(complete) {f.secrets.push(c.id);learn(s,'investigation')}
    announce(t,'secret',clue.summary+(complete?c.revelation:'下一份记录在 '+c.clues.find(v=>!f.clues.includes(v.id))!.cityId+'。'))
    return
  }
  const relic=r.relics.get(field(op.relic))
  const hosted=relic?.hostedArt
  const key=op.deity??op.to??op.id??hosted?.deity
  if(op.op==='pray' && typeof key==='string' && Object.hasOwn(f.witnesses,key)) return mortalPrayer(t,f,key)
  const g=active(r.deities).find(v=>v.id===key || v.name===key || v.aliases.some(a=>a.id===key || a.name===key))
  requireFact(g,'尊名或指向不明。')
  const id=g.id,current=f.depth[id]??0
  const race=r.races.get(s.pc.race)
  const borrowed=hosted && (op.op==='divine'||op.op==='pray' && op.art)
  if(!borrowed) requireFact(!race?.forbiddenDeities?.includes(id) && !g.forbiddenRaces?.includes(s.pc.race),'血脉无法承受这份信仰。')
  if(!f.known.includes(id) && !borrowed) f.known.push(id)
  const marked=!g.requiresMark || f.marks.includes(g.requiresMark)
  if(op.op==='convert'||op.op==='second_faith') {
    const depth=op.depth??current+1
    requireFact(typeof depth==='number' && Number.isInteger(depth) && depth>=0 &&
      depth<=Math.max(3,...g.imprint.map(x=>x.depth)),'信仰深度超出可达层次。')
    requireFact(!depth || marked,'没有得到回应，无法立誓。')
    if(!depth && current && g.jealous) {
      shock(s,5*current);s.pc.hp.cur=Math.max(0,s.pc.hp.cur-current*2)
      announce(t,'curse','旧誓反咬，喉间有了铁锈味。')
    }
    f.depth[id]=depth
    if(depth && op.op==='convert') f.primary=id
    publishFaith(t,f);backlash(t,f);s.pc.faith.backlash=f.backlash
    announce(t,'faith',(g.aliases.find(a=>a.city===city)?.name??g.name)+' · '+(!depth?'离誓':societyData.faith.depthLabels[Math.min(depth,3)])+' '+depth)
    return
  }
  if(op.art || op.op==='divine') {
    const a=g.arts.find(x=>x.id===(op.art??hosted?.art))
    requireFact(a && !a.passive && g.imprintMode!=='passive','没有可以主动施展的神术。')
    if(hosted) {
      const provenance=s.relics?.provenance as Record<string,{fake:boolean}>|undefined
      requireFact(relic && !relic.retired && !provenance?.[relic.id]?.fake && hosted.relic===relic.id && hosted.art===a.id &&
        hosted.deity===id && s.pack.relics.some(x=>x.id===op.relic && !x.fake),'寄宿物与神术不符。')
      if(relic.mechanic==='bell_warning') {
        requireFact(op.rhythm==='三短一长' && [...field(op.words)].length<=10,'铜哨只传十字，须吹三短一长。')
        s.pc.wounds.push({part:'head',kind:'bitten_lip',grade:1,bleeding:true,treated:false})
        f.until.irritable=t.tick+4
        if(s.relics) s.relics.angerUntil=t.tick+4
      } else requireFact(op.ritual===hosted.condition,hosted.condition)
    } else requireFact(current>=a.minDepth && marked,'这份信仰还不足以施术。')
    miracle(t,f,g,a);return
  }
  const altar=s.facilities?.altar===id?1:0
  priceFaith(t,f,'pray',Math.max(1,g.costs.pray-altar))
  const roll=chance(t.seed,id,++f.serial,t.tick)
  const contested=backlash(t,f)
  if(!s.pc.hp.cur) return
  const action=field(op.action)
  let answer='沉默'
  if(g.requiresMark && !marked) {
    if(roll<.002) {f.marks.push(g.requiresMark);f[g.requiresMark]=true;answer='赐福'}
  } else if(g.imprintMode==='passive') {
    if(roll<.04) answer='赐福'
  } else if(action==='exchange' && f.answered[id]==='交换') {
    spend(t,100);answer='赐福'
  } else if(roll<(contested ? .65 : .06)) answer='降灾'
  else if(!contested && roll<.24+.06*current+(f.answered[id]==='追问' && field(op.words)? .15:0)) answer='赐福'
  else if(roll<.55) answer='追问'
  else if(roll<.73) answer='交换'
  if(answer==='降灾') {shock(s,9);s.pc.hp.cur=Math.max(0,s.pc.hp.cur-4)}
  if(answer==='赐福') {
    priceFaith(t,f,'receive',g.costs.receive)
    if(g.imprintMode==='passive') f.depth[id]=Math.max(1,current)
    else {s.pc.stamina.cur=Math.min(s.pc.stamina.max,s.pc.stamina.cur+8);f.until['blessing.'+id]=t.tick+12}
  }
  publishFaith(t,f)
  const response=answer==='追问'?'还愿意为谁承受这件事？':answer==='交换'?'以一盏已有的魂换取赐福。':
    answer==='沉默'?'没有回应。':g.reveal+'。'+answer
  f.answered[id]=answer
  if(answer!=='沉默') f.voices[s.where.building??city]=response
  announce(t,'prayer',response,city,{answer})
}
export const resolveDevotion=transaction(devotionAction)
export function projectDevotion(state:V2State,_registry:WorldRegistry):Partial<StatData> {
  const pc=(state as Ledger).pc
  return pc?{pc:structuredClone(pc)}:{}
}
