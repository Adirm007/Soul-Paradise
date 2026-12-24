import societyData from '../../content/society.json' with { type: 'json' }
import { chapter, type Context } from './decisions.ts';
import { routeTo } from '../roads.ts';
import { address, pickFrom, toward } from './map.ts';
import { atPort, areaOf, completedTrip, dispatch, sameLine, serviceLine, stamp, witnessCounter } from './travel.ts';
import { delivered } from './courier.ts';
import { memberLabel, remember, rescueLeft } from './company.ts';
import { visibleEnds } from './scene-space.ts';
import { atDeck, wayName } from './space.ts';
import { watchEffect } from './watch.ts';
import { seaOrders, type Chart } from './voyage.ts';
import type { State } from './simulation.ts';
import { proofNames, type Library } from './library.ts';

type Evidence={kind:string;ticks:number;label:string;ref:string;person?:string};
type Entry={area:string;at:number;label:string;witness?:string;mail?:string};
type Thread={
  id:string;story:string;origin:string;target:string;site:string;name:string;subject?:string;
  trail:string[];step:'search'|'send'|'deliver'|'return';proof:Evidence[];entries:Entry[];opened:number;
  handoff?:string;mail?:string;witness?:string;sent?:number;received?:number;
};
type Result={
  id:string;story:string;title:string;site:string;end:string;origin:string;target:string;
  handoff:string;benefit:string;settlement:string;proof:Evidence[];entries:Entry[];name:string;
  opened:number;sent:number;received:number;closed:number;witness?:string;mail?:string;
};
export function chronicle() {
  return {thread:null as Thread|null,pending:[] as Thread[],complete:[] as Result[],
    recruited:[] as string[],archive:false,declined:false,decline:null as {area:string;at:number}|null,charts:[] as Chart[]};
}
export type Chronicle=ReturnType<typeof chronicle>;
const active=(c:Chronicle)=>c.thread?[c.thread,...c.pending]:c.pending;
const specFor=(kit:Library,t:Thread)=>kit.campaign.stories.find(r=>r.id===t.story)!;
const has=(t:Thread,kind:string)=>t.proof.some(p=>p.kind===kind);
const known=(t:Thread,keys:string[])=>keys.filter(k=>has(t,k)).length;
const routes=(kit:Library,t:Thread)=>specFor(kit,t).paths.map(id=>kit.campaign.investigations.find(p=>p.id===id)!);
const hand=(kit:Library,t:Thread)=>kit.campaign.handoffs.find(h=>h.id===t.handoff);
const areaName=(s:State,id:string)=>s.travel.services[id]!.name;
const available=(s:State,t:Thread)=>t.proof.filter(e=>{
  const p=e.person && s.company.members[e.person];
  return p && p.joined && p.alive && !p.removed && p.area===s.map.area.id && p.site===s.at && p.zone==='entry' && rescueLeft(p)!==0;
});
const reportFor=(s:State,from:string,to:string)=>s.chronicle.charts.find(c=>
  sameLine(from,to,c.origin,c.target) && c.crossing?.read!==undefined);

function nextStory(s:State,kit:Library) {
  const area=s.map.area.id,c=s.chronicle;
  // 一地只挂一份未交接的原件。出门后仍可接另一地的事，回程不必顺次清空。
  if(active(c).some(t=>t.origin===area)) return;
  const regions=kit.regions.filter(r=>r.id!==area);
  if(!regions.length) return;
  const local=c.complete.filter(v=>v.origin===area);
  const id=address(s.seed,'journey/'+area+'/'+local.length),pick=pickFrom(id);
  const other=Object.entries(s.troubles);
  const pool=kit.campaign.stories.flatMap(spec=>{
    // 续篇只指向已实际抵达过、或双方确已拿到航报的地区。未参加远航仍可接普通调查。
    const targets=spec.need==='ticket'?regions.filter(r=>completedTrip(s,area,r.id)):
      spec.need==='report'?regions.filter(r=>reportFor(s,area,r.id)):regions;
    if(!targets.length) return [];
    return other.flatMap(([site,t])=>{
      if(spec.need==='fixture' && !t.fixture || spec.need==='calm' && !t.foe) return [];
      return [{spec,site,t,targets}];
    });
  });
  if(!pool.length) return;
  // 先走不同题材，再换地点与目标区。按当地已完成记录排序，不受异地接单次序影响。
  const recent=local.at(-1);
  const unseen=pool.filter(o=>!local.some(v=>v.story===o.spec.id));
  const choices=unseen.length?unseen:pool;
  const fresh=choices.filter(o=>o.spec.id!==recent?.story && o.site!==recent?.site);
  const {spec,site,t,targets}=pick(fresh.length?fresh:choices);
  const unused=targets.filter(r=>!local.some(v=>v.target===r.id));
  const target=pick(unused.length?unused:targets).id;
  return {spec,id,make:():Thread=>({id,story:spec.id,origin:area,target,site,name:s.map.sites[site]!.name,
    trail:[s.map.start,...routeTo(s.map.sites,s.map.start,k=>k===site)!],step:'search',proof:[],entries:[],opened:s.ticks,...(t.foe?{subject:t.foe.id}:{})})};
}

// 查阅本人手里的票根、回执和柜台入仓记录。只抄单号，信件正文、受阻退件与未领航报不作证据。
function deskProof(s:State,kit:Library,t:Thread) {
  const onLine=(v:{from:string;to:string})=>sameLine(t.origin,t.target,v.from,v.to);
  const wants=new Set(routes(kit,t).flatMap(r=>r.proofs));
  if(!['ticket','freight','reply','shipment','report'].some(kind=>wants.has(kind) && !has(t,kind))) return;
  function file(kind:string,ref:string,number:string) {
    if(wants.has(kind) && !has(t,kind)) t.proof.push({kind,ref,ticks:s.ticks,label:proofNames[kind]+' · '+number});
  }
  const ticket=completedTrip(s,t.origin,t.target);
  if(ticket) file('ticket',ticket.id,'第 '+(s.travel.tickets.indexOf(ticket)+1)+' 程');
  const parcel=s.travel.mail.findLast(m=>onLine(m) && m.kind!=='record' && m.taken && m.received!==undefined);
  if(parcel) file('freight',parcel.id,'第 '+(s.travel.mail.indexOf(parcel)+1)+' 件');
  const reply=s.travel.letters.findLast(m=>onLine(m) && m.phase==='taken' && delivered(m));
  if(reply) file('reply',reply.id,'第 '+(s.travel.letters.indexOf(reply)+1)+' 封');
  const run=s.travel.shipments.findLast(v=>onLine(v) && v.loads.some(l=>l.received!==undefined));
  const load=run?.loads.findLast(l=>l.received!==undefined);
  if(run && load) file('shipment',load.id,'第 '+(s.travel.shipments.indexOf(run)+1)+' 单第 '+(run.loads.indexOf(load)+1)+' 班');
  const chart=reportFor(s,t.origin,t.target);
  if(chart?.crossing) file('report',chart.crossing.id,areaName(s,chart.origin)+' ↔ '+areaName(s,chart.target));
}

// 只在已提交的行动及独立试算里采集。勘查与观察有个人记录，其他事实须在场看清。
// 新出现的同种生物不能顶替原个体。曾经看清的事不随熄灯、拆营或离队而消失。
function collect(s:State,kit:Library,t:Thread,lit:boolean) {
  const region=areaOf(s,t.origin)!;
  const trouble=region.troubles[t.site]!;
  const present=lit && !s.travel.road && s.map.area.id===t.origin && s.at===t.site &&
    atDeck(region.map.sites[t.site]!.space)?.id==='entry';
  const before=t.proof.length;
  function record(kind:string,ref:string,person?:string) {
    if(t.proof.some(e=>e.kind===kind && e.person===person)) return;
    const label=person?memberLabel(s.company.members[person]!,s)+'在场':proofNames[kind]!;
    t.proof.push({kind,ref,label,ticks:s.ticks,...(person?{person}:{})});
    if(person) remember(s.company.members[person]!,s.ticks,'我在'+t.name+'陪旅人核对过「'+specFor(kit,t).name+'」的现场。');
  }
  if(region.visited.includes(t.site)) {
    if(lit && atPort(s) && s.map.area.id===t.origin) deskProof(s,kit,t);
    if(trouble.traced) record('trace',trouble.id);
    if(t.subject && s.expedition.observations[t.subject]?.site===t.site) record('study',t.subject);
    if(present) {
      if(trouble.active && trouble.fixture) record('fixture',trouble.fixture);
      if(t.subject && trouble.foe?.id===t.subject && ['won','peace'].includes(trouble.foe.phase)) record(trouble.foe.phase,t.subject);
      if(s.society.stations[t.site]?.supplied) record('camp',t.site);
      const signal=watchEffect(s,t.site,'warning');
      const service=watchEffect(s,t.site,'rest') ?? watchEffect(s,t.site,'beacon') ??
        (signal && signal.subject===t.subject && trouble.foe?.id===t.subject &&
          trouble.foe && !['peace','won'].includes(trouble.foe.phase)?signal:undefined);
      if(service) record('watch',service.shift);
      for(const p of Object.values(s.company.members)) {
        if(p.joined && p.alive && !p.removed && p.area===t.origin && p.site===t.site &&
            p.zone==='entry' && p.known.includes(t.site)) record('witness',p.id,p.id);
      }
    }
  }
  if(t.step==='search' && routes(kit,t).some(p=>known(t,p.proofs)>=p.minimum)) {
    t.step='send';
    return '手记添了一条线索。'+specFor(kit,t).middle;
  }
  if(before<t.proof.length) return t.name+'补记了'+t.proof.slice(before).map(e=>e.label).join('、')+'。';
  return '';
}

export function advanceStory(s:State,kit:Library,lit=false) {
  const news:string[]=[];
  for(const t of active(s.chronicle)) {
    if(t.step==='search'||t.step==='send') {
      const detail=collect(s,kit,t,lit);
      if(detail) news.push(detail);
    }
    const receipt=t.step==='deliver' && t.mail && s.travel.mail.find(m=>m.id===t.mail && m.kind==='record' &&
      m.dossier===t.id && m.from===t.origin && m.to===t.target && m.sent===t.sent && m.reply && m.taken);
    if(receipt) {
      t.step='return';t.received=receipt.received??s.ticks;
      t.entries.push({area:t.target,at:t.received,label:'签收第 '+(s.travel.mail.indexOf(receipt)+1)+' 件调查专信',mail:receipt.id});
      news.push('回执上有'+t.name+'的记号。可以回去交接了。');
    }
  }
  return news.join('');
}

// 送信人交给旅人的只有路线和终点。按当时的门位抄下方向，不透露沿途未到访地点的名字。
function guidance(s:State,t:Thread,lit:boolean) {
  if(s.travel.road) return null;
  const area=s.map.area.id;
  const destination=t.step==='deliver'?t.target:t.origin;
  const searching=t.step==='search' && area===t.origin;
  const goal=searching?t.site:s.map.start;
  const name=searching?t.name:s.map.sites[s.map.start]!.name;
  const local=area===destination;
  const through=searching?t.trail.indexOf(s.at):-1;
  const following=through>=0?t.trail[through+1]:undefined;
  const next=following && visibleEnds(s.map,s.at,lit,s.visited).find(e=>e.to.site===following &&
    !e.route.locked && (e.route.open || e.route.kind==='door'));
  const known=s.visited.includes(goal);
  const waypoint=known?goal:next?next.to.site:s.map.start;
  const entry=atDeck(s.map.sites[s.at]!.space)?.id==='entry';
  const at=s.at===goal && entry;
  const label=!entry?'先沿本次走过的通路回到入口':at?(local?(searching?'核对现场':'在亮处办理交接'):'从邮路前往'+areaName(s,destination)):
    next?'按路图'+wayName[next.from.side]+'走，前往'+name:
    following?'先核对眼前可走的出口':
    !known?'先回'+s.map.sites[s.map.start]!.name+'，对照路图重新找路':'回到'+name;
  return {label,waypoint,at,port:at && !local,searching,site:area===t.origin && s.visited.includes(t.site)?t.site:null};
}

function resultChoices(s:State,kit:Library,t:Thread,via:string) {
  return kit.campaign.settlements.filter(r=>r.via.includes(via) &&
    (!r.requires.length || r.requires.some(key=>has(t,key)))).map(r=>{
      const used=s.chronicle.complete.some(v=>v.benefit===r.benefit &&
        (v.origin===t.origin && v.target===t.target || r.benefit!=='supply' && v.origin===t.target && v.target===t.origin));
      const line=serviceLine(s,t.target,t.origin);
      const limit=r.benefit==='post' && line.post<=1 || r.benefit==='fare' && line.fare===0;
      const detail=used||limit?'这条线路已经有相同安排，只补一份档案。':r.note;
      return {...r,detail};
    });
}

// 界面可翻已交接的原件，不把整本档案、未发现的证据和备选结局塞进每一次模型请求。
export function records(s:State,kit:Library,lit=false) {
  const c=s.chronicle,t=c.thread;
  const entries=(v:Thread|Result)=>[
    ...v.proof.map(e=>({at:e.ticks,area:v.origin,label:e.label})),...v.entries,
  ].sort((a,b)=>a.at-b.at).map(e=>areaName(s,e.area)+' '+stamp(s,e.area,e.at)+' · '+e.label);
  return {
    current:t?{id:t.id,guide:guidance(s,t,lit),title:specFor(kit,t).name,site:t.name,origin:areaName(s,t.origin),target:areaName(s,t.target),
      stage:t.step,steps:routes(kit,t).map(p=>({title:p.name,minimum:p.minimum,count:known(t,p.proofs),note:p.note,
        needs:p.proofs.map(k=>({name:proofNames[k]!,done:has(t,k)}))})),
      entries:entries(t)}:null,
    history:c.complete.map(v=>({id:v.id,title:v.title,place:v.name,route:areaName(s,v.origin)+' → '+areaName(s,v.target),
      end:v.end,method:kit.campaign.handoffs.find(h=>h.id===v.handoff)!.name,
      result:kit.campaign.settlements.find(r=>r.id===v.settlement)!.name,
      entries:entries(v),dates:[v.opened,v.sent,v.received,v.closed].map((time,i)=>{
        const area=i===2?v.target:v.origin;
        return areaName(s,area)+' '+stamp(s,area,time)+' ';
      })})).reverse(),
  };
}

export function stories(ctx:Context) {
  const {s,kit,lit,entry}=ctx,book=chapter('story','远行手记'),{add:offer,lines}=book;
  const town=lit && entry && atPort(s),area=s.map.area.id;
  const c=s.chronicle,t=c.thread;
  if(town) {
    const next=nextStory(s,kit);
    if(next) offer('start/'+next.id,'听一听 · '+next.spec.name,next.spec.start,()=>{
      if(t) c.pending.push(t);
      const current=next.make();
      c.thread=current;
      return {text:next.spec.start+'记下了'+current.name+'的去向。'+collect(s,kit,current,lit)};
    });
  }
  for(const other of c.pending) {
    const title=specFor(kit,other).name;
    const phase=societyData.shifts.phases[other.step];
    offer('resume/'+other.id,'翻到「'+title+'」',areaName(s,other.origin)+' · '+other.name+' · '+phase+'。保留其余记录。',()=>{
      c.pending=c.pending.filter(v=>v.id!==other.id);
      if(t) c.pending.push(t);
      c.thread=other;
      return {text:'摊开「'+title+'」的记录。'};
    });
  }
  if(c.complete.length) lines.push('已交接 '+c.complete.length+' 份记录。最近一次 · '+c.complete.at(-1)!.end);
  if(t) {
    const spec=specFor(kit,t),origin=areaName(s,t.origin),dest=areaName(s,t.target);
    const from=town && area===t.origin,there=town && area===t.target;
    lines.push(spec.name+' · '+spec.start);
    const where=guidance(s,t,lit);
    if(where) lines.push('路图 · '+where.label+'。');
    if(t.proof.length) lines.push('已经记下 · '+t.proof.map(p=>p.label).join('、')+'。');
    if(t.step==='search') {
      const region=areaOf(s,t.origin)!;
      const way=t.trail.slice(1).map((id,i)=>wayName[toward(region.map.sites[t.trail[i]!]!,region.map.sites[id]!)]);
      lines.push('从'+origin+'的出发地'+way.join('、')+'到'+t.name+'核对。以下任选一条。');
      for(const p of routes(kit,t)) {
        lines.push(p.name+' · '+p.proofs.map(k=>proofNames[k]).join('、')+'中核对 '+p.minimum+' 项。');
        if(region.visited.includes(t.site) && p.proofs.includes('ticket')) lines.push(p.note);
      }
    } else if(t.step==='send') {
      lines.push(spec.middle+'仍可回'+t.name+'补证。到'+origin+'的出发地选择交接方式，送到'+dest+'。普通信件不附调查记录。');
      const offered=routes(kit,t).flatMap(p=>p.proofs);
      for(const result of kit.campaign.settlements.filter(v=>v.requires.some(k=>
          offered.includes(k) || !['ticket','freight','shipment','reply','report'].includes(k)))) {
        const evidence=result.requires.map(k=>proofNames[k]).join('、');
        const how=kit.campaign.handoffs.filter(h=>result.via.includes(h.id)).map(h=>h.name);
        lines.push(result.name+' · '+(result.requires.some(k=>has(t,k))?'证据已齐':'还需其中一项：'+evidence)+'。可选'+how.join('或')+'。');
      }
      if(from) for(const h of kit.campaign.handoffs) {
        const people=available(s,t);
        if(h.mode==='witness' && !people.length) {
          lines.push('要当面作证，先带同行者到现场看清，再一起回来。');
          continue;
        }
        const choices=resultChoices(s,kit,t,h.id);
        const cost=h.mode==='mail'?s.travel.postage.record+' 份魂 · '+serviceLine(s,t.target).post+' 段后到。':'';
        const detail=cost+h.note+'回来后可以选择'+choices.map(v=>'「'+v.name+'」').join('、')+'。';
        for(const person of h.mode==='witness'?people:[undefined]) {
          const who=person?.person,display=who?memberLabel(s.company.members[who]!,s):'';
          const label=h.mode==='witness'?'请'+display+'同行作证':h.name;
          offer('send/'+t.id+'/'+h.id+(who?'/'+who:''),label,detail,words=>{
            let note='';
            if(h.mode==='mail') {
              const sent=dispatch(s,t.target,words||t.name+'的调查记录。',undefined,t.id);
              if(sent.reason!==undefined) return {reason:sent.reason};
              t.mail=sent.id;note=sent.text;
            }
            t.sent=s.ticks;t.step='deliver';t.handoff=h.id;
            if(who) t.witness=who;
            t.entries.push({area,at:s.ticks,label,...(who?{witness:who}:{}),...(t.mail?{mail:t.mail}:{})});
            if(who) remember(s.company.members[who]!,s.ticks,'我答应和旅人一起去'+dest+'说明在'+t.name+'看到的事。');
            return {text:label+'。'+note+'下一站是'+dest+'。'};
          },h.mode==='mail'?'随专信附上的话':undefined);
        }
      }
    } else if(t.step==='deliver') {
      const h=hand(kit,t)!;
      if(t.mail) {
        const mail=s.travel.mail.find(m=>m.id===t.mail)!;
        lines.push('到'+dest+'的邮路柜台签收第 '+(s.travel.mail.indexOf(mail)+1)+' 件调查专信。'+
          (mail.reply?'专信已到站。':'还需 '+(mail.due-s.ticks)+' 段。'));
      } else {
        const witness=t.witness && s.company.members[t.witness];
        const together=!t.witness || available(s,t).some(p=>p.person===t.witness);
        lines.push('到'+dest+'的交接处'+(witness?'和'+memberLabel(witness,s)+'一起说明经过。':'核对原件。'));
        if(!together) lines.push('见证人不在身边。可以重新邀请，或改交随身原件。');
        if(t.witness) {
          const carry=kit.campaign.handoffs.find(v=>v.mode==='carry')!;
          offer('alone/'+t.id,'改为自己送原件','不再要求见证人随行，已经收集的记录仍保留。',()=>{
            t.entries.push({area,at:s.ticks,label:'改为自己送原件'});
            delete t.witness;t.handoff=carry.id;
            return {text:'收好原件，打算亲自到'+dest+'核对。'};
          });
        }
        if(from) offer('revise/'+t.id,'重新整理证据','先收回原件，再去现场补证或改寄专信。',()=>{
          t.entries.push({area,at:s.ticks,label:'收回原件，重新整理'});
          delete t.handoff;delete t.witness;delete t.sent;t.step='send';
          return {text:'原件留在手边，仍可补证。'+collect(s,kit,t,lit)};
        });
        const signature=witness?memberLabel(witness,s):'';
        if(there && together) offer('present/'+t.id,'当面交接 · '+h.name,signature?'由'+signature+'核对，双方当场签收。':'核对原件需要半小时。',()=>{
          return {text:dest+'收下了记录。带回执返回'+origin+'。',ticks:t.witness?0:1,
            afterTime:()=>{
              t.step='return';t.received=s.ticks;
              t.entries.push({area,at:s.ticks,label:signature?signature+'当面作证，双方签收':'原件核对完毕，当面签收',
                ...(t.witness?{witness:t.witness}:{})});
              if(witness) remember(witness,s.ticks,'我在'+dest+'为「'+spec.name+'」当面作了证。');
              else witnessCounter(s,'我在'+dest+'见到旅人交了原件，带走一张回执。');
            }};
        });
      }
    } else {
      lines.push('把回执送回'+origin+'的出发地。');
      if(from) for(const r of resultChoices(s,kit,t,t.handoff!)) {
        offer('finish/'+t.id+'/'+r.id,r.name,r.detail,()=>{
          const end=spec.end+r.detail;
          c.complete.push({id:t.id,story:t.story,title:spec.name,site:t.site,name:t.name,end,origin:t.origin,target:t.target,
            settlement:r.id,benefit:r.benefit,proof:t.proof,entries:t.entries,handoff:t.handoff!,opened:t.opened,
            sent:t.sent!,received:t.received!,closed:s.ticks,...(t.mail?{mail:t.mail}:{}),...(t.witness?{witness:t.witness}:{})});
          c.thread=c.pending.shift()??null;
          return {text:end};
        });
      }
    }
  }
  seaOrders(ctx,book);
  return book;
}


import type { Crisis, V2State, WorldRegistry } from './contracts.ts'
import { TICKS_PER_DAY as DAY } from './contracts.ts'
import { active as currentDefs, announce, chance, field, requireFact, spend, transaction, type Turn } from './factions.ts'
import { cityAccounts, crisisLedger, enact, projectCompany, type StageRecord } from './company.ts'

export type Storyline=Crisis & {sites?:string[],appeal?:string}
export const defaultCrises:Storyline[]=societyData.crises
const {council}=societyData

function lineState(t:Turn,c:Crisis):StageRecord {
  const book=crisisLedger(t.s)
  return book.lines[c.id]??={stage:0,next:t.tick+(c.stages[0]?.ticksToAdvance??DAY),lean:council.undecided,scores:{},seen:[]}
}
export function tickChronicle(t:Turn) {
  const book=crisisLedger(t.s)
  for(const c of currentDefs(t.r.crises)) {
    if(!c.stages.length||!c.branches.length) continue
    const line=lineState(t,c)
    while(!line.ended && t.tick>=line.next) {
      if(line.stage<c.stages.length-1) {
        line.stage++
        const stage=c.stages[line.stage]!
        line.next+=Math.max(1,stage.ticksToAdvance??DAY)
        announce(t,'crisis',c.news[line.stage]??stage.text,c.city,{crisis:c.id,stage:line.stage},false)
      } else {
        const balance=cityAccounts(t,c.city)
        const weight=(b:Crisis['branches'][number])=>{
          let urgency=0
          if(balance.reserve<council.lowReserve && b.effects.some(x=>x.startsWith('income:') && Number(x.split(':')[1])>0)) urgency+=council.incomeWeight
          if(balance.missing.length && b.effects.some(x=>x.startsWith('spawn:-'))) urgency+=council.missingWeight
          return (line.scores[b.id]??0)+urgency+chance(t.seed,c.id,b.id,'council')*council.randomWeight
        }
        const b=[...c.branches].sort((x,y)=>weight(y)-weight(x))[0]!
        line.ended=b.id;line.lean=b.id
        enact(t,c,b.effects)
        announce(t,'crisis',b.outcome,c.city,{crisis:c.id,end:b.id},false)
      }
    }
  }
  book.tick=t.tick
}
export function crisisAction(t:Turn) {
  const c=t.r.crises.get(field(t.op.id??t.op.crisis)) as Storyline|undefined
  requireFact(c && !c.retired && c.city===t.city,'这件案子需要到本地介入。')
  const line=lineState(t,c),site=c.sites?.[line.stage]
  requireFact(!line.ended,'案子已经结案。')
  const b=c.branches.find(x=>x.id===t.op.branch || x.when===t.op.branch)
  requireFact(b,'请选择支持的主张。')
  const stage=c.stages[line.stage]!
  requireFact(!line.seen.includes(stage.id),'这段证词已经入卷。')
  const near=!site || t.s.where.building===site
  if(!near) spend(t,council.donation)
  const archive=t.s.transport?.archive
  const special=c.appeal==='charts' && Array.isArray(archive) && archive.length>=council.chartsNeeded ||
    c.appeal==='heat' && Number((t.s.faith?.heating as Record<string,number>|undefined)?.[t.city])>t.tick
  line.scores[b.id]=(line.scores[b.id]??0)+(near?council.near:council.remote)+(special?council.special:0)
  line.seen.push(stage.id);line.lean=b.id
  cityAccounts(t,t.city).reserve+=near?0:council.donation
  announce(t,'deed',c.title+'，'+(near?'现场证词':'三盏援助')+'支持了「'+b.when+'」。',t.city,{crisis:c.id,branch:b.id})
}
export const resolveChronicle=transaction(crisisAction)
export function projectChronicle(s:V2State,r:WorldRegistry){return projectCompany(s,r)}
