import societyData from '../../content/society.json' with { type: 'json' }
import { condition, panicLine, type Sanity } from '../sanity.ts';
import { ticksPerDay } from '../time.ts';
import { type GuestAction, type Identity, plainLabel } from '../guest-store.ts';
import { address, pickFrom } from './map.ts';
import { residentArt } from './appearance.ts';
import { stakeLight } from './illumination.ts';
import { campLight } from './settlements.ts';
import { chapter, wordsOk, type Context, type Effect } from './decisions.ts';
import { areaOf, localTime, passengerNotes, stamp } from './travel.ts';
import { personalMail } from './courier.ts';
import { knownRemains, leaveRemains, settleMind, timeToRescue } from './expedition.ts';
import { type Point, atDeck, crossingIndex, navigation, onFloor, position, spatial } from './space.ts';
import { jobHere } from './events.ts';
import { commuters, servicePath, watchEffect, workSegment } from './watch.ts';
import type { State } from './simulation.ts';
import type { Library } from './library.ts';

export type Member={
  id:string;name:string;role:string;art:string;talent:string;alive:boolean;
  area:string;origin:string;site:string;zone:string;home:string;workplace:string;duty:string;
  resident:boolean;met:boolean;joined:boolean;stay:boolean;post?:string;guest?:Identity;removed?:true;
  foot?:Point;
  fallSeen?:true;fallAt?:number;inSight?:true;awaiting?:true;
  mind:Sanity|null;pursuit:number;lastAid:number;known:string[];history:string[];faith:string;depth:number;
  priorMind?:{mind:Sanity;pursuit:number};
  companion?:string;assist?:string;recovering?:boolean;roster?:string;
  memories:{at:number;line:string}[];
};
export type Memory={
  id:string;at:number;area:string;site:string;zone:string;place:string;name:string;
  before:number;after:number;unlocked:number[];words:string;
};
type Bond={name:string;score:number;area:string;site:string;zone:string;crossing?:string;place:string;skills:number[];moments:Memory[];latest:string};
export function company() {
  return {members:{} as Record<string,Member>,bonds:{} as Record<string,Bond>,witness:0,
    spent:{} as Record<string,true>,leader:''};
}
export type Company=ReturnType<typeof company>;
export type BondAction={type:'bond';id:string;moment:string;delta:number;words:string};

function mind(nightborn:boolean):Sanity|null {
  return nightborn?null:{current:88,recoverableMax:100,baseMax:100};
}
export function makeMember(id:string,name:string,area:string,site:string):Member {
  return {id,name,role:'来客',art:'',talent:'guide',alive:true,area,origin:area,site,zone:'entry',home:site,workplace:site,
    duty:'等待同行',resident:false,met:false,joined:false,stay:true,mind:mind(false),pursuit:0,lastAid:-1,
    known:[site],history:[],memories:[],faith:'',depth:0};
}

// 个人见闻和路上的明暗记录分开。只有本人在场时才能翻看这些事。
export function remember(p:Member,at:number,line:string) {
  p.memories.push({at,line});
  if(p.memories.length>12) p.memories.shift();
}
export function supportOf(p:Member,kit:Library) {
  const usable=kit.campaign.assists.filter(a=>a.talents.includes(p.talent));
  return usable.find(a=>a.id===p.assist)??usable.find(a=>a.talents[0]===p.talent)??usable[0]!;
}

export const rosterName=(p:Member)=>p.roster??p.name;
// 尾号只作称呼。遇到重号就延长到能区分为止，仍然用原始 id 记账。
/** 名字后面的短编号只用来分开同名的人。 */
export function memberLabel(p:Member,s:State) {
  const name=rosterName(p);
  const others=Object.values(s.company.members).filter(q=>q.id!==p.id && (q.met || q.joined) && rosterName(q)===name);
  if(!others.length) return name;
  let n=4;
  while(n<p.id.length && others.some(q=>q.id.endsWith(p.id.slice(-n)))) n++;
  return name+' · '+p.id.slice(-n);
}
export const rescueLeft=(p:Member)=>p.alive && !p.removed?timeToRescue(p.mind,p.pursuit):null;
export function villagers(s:State,kit:Library) {
  const area=s.map.area.id;
  const streets=Object.values(s.map.sites).filter(site=>site.kind==='town' && site.id!==s.map.start);
  const arrivals:Member[]=[];
  for(const [i,r] of kit.campaign.residents.entries()) {
    const id=address(s.map.start,'resident/'+r.id);
    if(s.company.members[id]) continue;
    const seed=pickFrom(id);
    const pool=kit.campaign.residentNames;
    const names=pool.filter(n=>!kit.people.includes(n) && !Object.values(s.company.members).some(p=>p.name===n));
    const name=seed(names.length?names:pool);
    const person=makeMember(id,name,area,s.map.start);
    const post=streets[i%streets.length];
    const faith=kit.campaign.faiths.filter(p=>p.reach==='广传');
    const art=residentArt(id,r.role,r.art,[...Object.values(s.jobs),...Object.values(s.company.members)].map(p=>p.art));
    Object.assign(person,{resident:true,mind:mind(r.nightborn),role:r.role,art,duty:r.work,stay:false,
      workplace:post?.id??s.map.start,talent:r.talent,faith:i%2 && faith.length?seed(faith).id:'',depth:i%2});
    if(!person.faith) person.depth=0;
    s.company.members[id]=person;
    arrivals.push(person);
  }
  // 只给新入册的同名居民补称呼。调班、出远门或新地区又遇见同名者，都沿用当初的签名。
  const residents=Object.values(s.company.members).filter(p=>p.resident);
  for(const p of arrivals) {
    const names=residents.filter(v=>v.name===p.name);
    if(names.length===1) continue;
    const peers=names.filter(v=>v.role===p.role);
    p.roster=p.name+'（'+p.role+(peers.length>1?' '+(peers.indexOf(p)+1)+' 号':'')+'）';
  }
}

export function nearby(s:State,p:Member) {
  if (p.removed) return false;
  if (p.joined) return true;
  const deck=atDeck(s.map.sites[s.at]!.space);
  return !s.travel.road && p.area===s.map.area.id && p.site===s.at && deck?.id===p.zone;
}
const members=(s:State)=>Object.values(s.company.members).filter(p=>!p.removed);
// 只记已经看清的公共动作，祷词、信件、相处原话和独见内容各走自己的记录。
export function rememberHere(s:State,line:string) {
  for(const p of members(s)) if(p.alive && nearby(s,p)) remember(p,s.ticks,line);
}
export function helper(s:State) {
  const group=members(s).filter(p=>p.joined && p.alive && (!p.mind || p.mind.current>panicLine));
  return group.find(p=>p.id===s.company.leader)??group[0];
}
export function follow(s:State,lit:boolean) {
  const room=atDeck(s.map.sites[s.at]!.space);
  // 离开名册不删除已经落下的残魂。照到本人原来所在的楼面才能确认。
  if(lit && room && !s.travel.road) for(const drop of s.expedition.remains) {
    if(!drop.owner || drop.area!==s.map.area.id || drop.site!==s.at) continue;
    const owner=s.company.members[drop.owner];
    if(owner?.removed && owner.zone===room.id) owner.fallSeen=true;
  }
  for(const p of members(s)) {
    if (p.joined) {
      delete p.foot;
      p.area=s.map.area.id;
      p.site=s.at;
      p.zone=room?.id??'';
    }
    if (!nearby(s,p)) {
      delete p.inSight;
      if(p.met && p.stay && p.alive) p.awaiting=true;
      continue;
    }
    if(!lit && !p.joined) {delete p.inSight;continue;}
    if(p.awaiting && p.stay && p.alive && !s.travel.road)
      remember(p,s.ticks,'在'+(room?.name??s.map.sites[s.at]!.name)+'又见到了旅人。');
    delete p.awaiting;
    p.inSight=true;
    p.met=true;
    if(!p.alive) p.fallSeen=true;
    if(p.alive && lit && !s.travel.road && !p.known.includes(s.at)) p.known.push(s.at);
  }
}

function nextStop(s:State,p:Member,kit:Library,ticks:number) {
  if (p.joined || p.stay || !p.resident) return;
  const region=areaOf(s,p.area)!;
  if (p.recovering && p.site===p.home && (!p.mind ||
      p.mind.current>=80 && p.mind.recoverableMax===p.mind.baseMax)) delete p.recovering;
  const assigned=p.recovering?p.home:p.post??(commuters(s,kit,p.area,ticks)?p.workplace:p.home);
  if (assigned===p.site) return;
  const next=servicePath(region,p.site,assigned)?.[0]?.site;
  if (next) {p.site=next;p.zone='entry';delete p.foot;}
}

export function worldLight(s:State,p:Member,ticks:number,kit:Library) {
  const region=areaOf(s,p.area)!,site=region.map.sites[p.site]!;
  const deck=site.space.decks.find(d=>d.id===p.zone);
  const trouble=region.troubles[p.site];
  const away=trouble?.absent?.rooms.find(r=>r.zone===p.zone);
  const outdoor=deck?['wild','terrace','town'].includes(deck.style):p.zone==='entry' && !!away && !away.indoor;
  const settled=site.settled && (site.kind!=='wild' || p.zone==='entry');
  const publicLamp=p.resident && !p.stay && !p.joined && site.kind==='town' && p.zone==='entry' && s.society.areas[p.area]?.power;
  return !!(publicLamp || (settled && site.sunrise===undefined && outdoor && localTime(s,p.area,ticks).sunny) ||
    (deck && p.foot && stakeLight(region.map,p.site,p.foot,ticks,kit)) ||
    (away?.light && away.light.until>ticks) || (deck?.light && deck.light.until>ticks) || (s.expedition.light[p.site+'/'+p.zone]??0)>ticks ||
    p.zone==='entry' && (campLight(s,p.site) || watchEffect(s,p.site,'beacon') || (trouble?.glowUntil??0)>ticks ||
      (trouble?.active && kit.fixtures.some(f=>f.id===trouble.fixture && f.benefit==='light'))));
}

// 判定必须早于换地图、跟随、登车、交接和扣费。多人同时倒下时共用移动前的站位。
export function fallenAtStart(s:State,lit:boolean) {
  const expired=members(s).filter(p=>rescueLeft(p)===0);
  if(!expired.length) return '';
  const aboard=!!s.travel.road;
  const actors=!aboard && lit && expired.some(p=>nearby(s,p))?
    standTogether(s,lit,spatial(s.map.sites[s.at]!.space,lit)).actors:[];
  const reports:string[]=[];
  for(const p of expired) {
    const site=areaOf(s,p.area)!.map.sites[p.site]!,space=site.space;
    const seen=p.joined || lit && nearby(s,p);
    const onRoad=p.joined && aboard;
    // 路上的遗物送回登车处。留守者只在自己的楼面找空位，梯段上跟随旅人实际走到的踏步。
    const actor=actors.find(a=>a.person===p.id);
    const tiles=space.decks.length && !p.joined?navigation(space):undefined;
    const known=p.foot && tiles?.get(position(p.foot));
    const spot=actor??(p.joined?space.foot:known?.deck===p.zone?known:
      [...(tiles?.values()??[])].find(t=>t.deck===p.zone));
    const landing=spot?{point:{x:spot.x,y:spot.y,z:spot.z}}:{zone:p.zone};
    if(seen) {
      p.fallSeen=true;p.met=true;
      reports.push(memberLabel(p,s)+'倒下了。'+(onRoad?'残魂送回了'+site.name+'的出发处。':''));
    }
    p.alive=false;p.joined=false;p.fallAt=s.ticks;
    if(s.company.leader===p.id) s.company.leader='';
    leaveRemains(s,space,{area:p.area,site:p.site,where:site.name,...landing,owner:p.id,
      id:address(p.id,'fall'),amount:1,who:memberLabel(p,s)+'的'});
  }
  if(lit && reports.length) rememberHere(s,reports.join(''));
  return reports.join('');
}

export function clockCompany(s:State,kit:Library,lit:boolean,rest:boolean,danger:boolean,aid?:string,borrowed=false,local=false) {
  const ticks=s.ticks;
  for(const p of members(s)) {
    if (!p.alive) continue;
    const aboard=!!(p.joined && s.travel.road);
    const from=p.site;
    const helping=p.id===aid;
    if (!helping) nextStop(s,p,kit,ticks);
    const area=areaOf(s,p.area)!,site=area.map.sites[p.site]!;
    const sees=p.joined?lit:worldLight(s,p,ticks,kit) || (nearby(s,p) && lit && !local);
    if (sees && !p.known.includes(p.site) && !aboard) p.known.push(p.site);
    const deck=site.space.decks.find(d=>d.id===p.zone);
    const current=aboard?s.travel.road!.route.name:!sees?'暗处':site.name+
      (p.zone==='entry'?'':' · '+(deck?.name??area.troubles[p.site]?.absent?.rooms.find(r=>r.zone===p.zone)?.name??'半途'));
    const station=p.post?s.society.stations[p.post]:undefined;
    const duty=station?.watch.shift?.worker===p.id;
    const line=current+' · '+(sees?'有光':'无光')+(helping?'，陪伴休息':p.joined?'，正在同行':p.stay?'，留守':station?
      p.site!==station.site?'，在赶路':duty?'，正在值守':'，等候接班':'');
    if(p.history.at(-1)!==line) {
      p.history.push(line);
      if(p.history.length>8)p.history.shift();
      if(!aboard) remember(p,ticks,stamp(s,p.area,ticks)+' · '+line+'。');
    }
    if(helping && !aboard) remember(p,ticks+1,borrowed?'我借给旅人一盏灯，陪着休息了半小时。':'旅人在光下陪了我半小时。');
    if (!helping && from===p.site) workSegment(s,kit,p,sees);
    if (!p.mind) continue;
    const dawn=(ticks+1)%ticksPerDay===0;
    const off=station && station.site===p.site && !duty;
    const relaxed=helping || (p.joined?rest && !aboard:!!off || (p.site===p.home && !station) || p.stay);
    const result=settleMind(p.mind,p.pursuit,{outside:aboard || !site.settled || site.kind==='wild' && p.zone!=='entry',lit:sees,rest:relaxed,
      care:!aboard && p.zone==='entry' && !!watchEffect(s,p.site,'rest'),
      danger:p.joined && danger,resilient:p.talent==='guide',faith:{daily:dawn?p.depth:0}});
    p.mind=result.next;
    p.pursuit=result.pursuit;
  }
}

export function editVisitor(s:State,a:GuestAction):Effect {
  if(a.move==='rejected') return {reason:'invalid_action'};
  const p=s.company.members[a.id],zone=atDeck(s.map.sites[s.at]!.space);
  if(!s.hp || s.travel.road || !zone || s.troubles[s.at]?.foe?.phase==='active') return {reason:'unavailable'};
  if (a.move==='remove') {
    if (!p?.guest || p.removed) return {reason:'invalid_target'};
    p.removed=true;p.joined=false;
    if(s.company.leader===p.id) s.company.leader='';
    return {text:memberLabel(p,s)+'已离开，过去的经历保留。'};
  }
  if (a.move==='create'?!!p:!p?.guest || !!p.removed) return {reason:'invalid_target'};
  const {identity}=a;
  const name=plainLabel(identity.name),person=p??makeMember(a.id,name,s.map.area.id,s.at);
  if(!p) {
    person.zone=zone.id;
    person.mind=mind(identity.nightborn);
  } else if(p.guest!.nightborn!==identity.nightborn) {
    // 更正来源时暂停非夜生的旧记录。再改回来不能刷新可恢复上限和追杀余时。
    if(identity.nightborn) {
      if(person.mind) person.priorMind={mind:person.mind,pursuit:person.pursuit};
      person.mind=null;person.pursuit=0;
    } else {
      person.mind=person.priorMind?.mind??mind(false);
      person.pursuit=person.priorMind?.pursuit??0;
      delete person.priorMind;
    }
  }
  person.name=name;
  person.met=true;
  person.guest=identity;
  person.talent=identity.talent;
  s.company.members[a.id]=person;
  if(!p) {
    const space=s.map.sites[s.at]!.space;
    const {x,y,z}=standTogether(s,true,spatial(space,true)).actors.find(v=>v.person===person.id)??space.foot;
    person.foot={x,y,z};
  }
  const bond=s.company.bonds[a.id];
  if(bond) bond.name=name;
  return {text:p?'更新了'+memberLabel(person,s)+'的来客资料。':memberLabel(person,s)+'在这里和你见面。'};
}

export function witnessed(s:State,id:string,lit?:boolean) {
  const p=s.company.members[id];
  if (!s.hp || !p?.met || p.removed || !p.alive || !nearby(s,p) || !(lit??p.inSight) && !p.joined) return;
  const shared=(s.company.bonds[p.id]?.moments??[]).map(m=>({at:m.at,line:m.place+' · '+m.words}));
  const observations=[...p.memories,...personalMail(s,p.id),...passengerNotes(s,p.id),...shared]
    .sort((a,b)=>a.at-b.at).map(({at,line})=>({at,line}));
  const rescue=rescueLeft(p);
  const shadow=rescue!==null?pickFrom(address(p.id,'shadow'))(['ray','herd']):null;
  const vision=shadow==='ray'?'你头顶有片影子，一张一合，像在呼吸。':'鞋底下的影子站起来了。你停下，它还在走。';
  const approach=rescue===0?'它抓住了你。':p.pursuit?'它已经贴到你身边了。':'';
  return {id,name:rosterName(p),history:p.history.slice(),observations,memories:observations.map(m=>m.line),
    condition:condition({alive:p.alive,sanity:p.mind}),
    mind:p.mind?{current:p.mind.current,limit:p.mind.recoverableMax,base:p.mind.baseMax}:null,
    private:shadow?vision+approach:'',rescue,shadow};
}

export function companyView(s:State,lit:boolean) {
  const leader=helper(s)?.id;
  return members(s).filter(p=>p.met || p.joined || (lit && nearby(s,p))).map(p=>{
    const here=nearby(s,p) && (lit || p.joined);
    const place=here?'在身边':p.stay && p.area===s.map.area.id && s.visited.includes(p.site)?s.map.sites[p.site]?.name:'不在这里';
    // 分别后记得的是约定的地点。没看见人，也没确认过倒下，就不能凭名册知道对方的生死。
    const alive=here || p.fallSeen?p.alive:null;
    const alarm=here && p.alive && !!p.mind && p.mind.current<=panicLine;
    const station=p.post?s.society.stations[p.post]:undefined;
    return {id:p.id,name:rosterName(p),role:p.role,art:p.art,guest:!!p.guest,portrait:!!p.guest?.images.portrait,
      hasArt:!!(p.guest?.images.token || p.guest?.images.portrait),picture:p.guest?.images.token??p.guest?.images.portrait??'',joined:p.joined,here,place,alive,
      sight:here && p.alive && !!s.hp,distress:alarm,talent:p.talent,nightborn:!p.mind,
      duty:alive===false?'倒下了':!here?'':alarm?'惊恐求助':p.joined?'同行':p.stay?'在这里等候':
        p.recovering?p.site===p.home?'回城休整':'回城途中':
        station?station.site!==p.site?'赶去前哨':station.watch.shift?.worker===p.id?'当班':'轮休':p.site===p.home?'歇脚':p.duty,
      leader:p.joined && leader===p.id,companion:p.companion??''};
  });
}

// 同伴的落脚点从本层可达空位中挑选。先让出门、交互面、照明和对峙的九格，再围绕玩家排开。
export function standTogether(s:State,lit:boolean,view:ReturnType<typeof import('./space.ts').spatial>) {
  const party=companyView(s,lit),deck=view.deck;
  if (!deck || !lit) return {party,actors:[]};
  const site=s.map.sites[s.at]!;
  const blocked=new Set([view.foot.key,...view.parts.map(p=>p.front.key),...view.marks.map(m=>m.front.key),
    ...view.links.flatMap(l=>[position(l.path[0]!),position(l.path.at(-1)!)])]);
  if(!s.travel.road) {
    for(const p of s.society.stations[site.id]?.beds??[]) blocked.add(position(p.front));
    for(const drop of knownRemains(s)) if(drop.point && drop.area===s.map.area.id && drop.site===site.id) blocked.add(position(drop.point));
  }
  const space=s.travel.road?.space??site.space;
  const floor=space.decks.find(d=>d.id===deck.id)!;
  for(const portal of Object.values(space.portals??{})) blocked.add(position(portal.foot));
  if(floor.light && 'at' in floor.light.anchor) blocked.add(position(floor.light.anchor.at));
  const slots=view.tiles.filter(p=>{
    const dx=Math.abs(p.x-deck.x),dz=Math.abs(p.z-deck.z);
    return !blocked.has(p.key) && onFloor(floor,p) && (deck.id!=='entry' || dx>1 || dz>1);
  });
  const reserved=new Set(party.flatMap(v=>{
    const foot=s.company.members[v.id]?.foot;
    return v.sight && v.alive && foot?[position(foot)]:[];
  }));
  // 只对尚未指定落点的人分散站位。按四面转向中最挤的一面留出脸和脚的空间，
  // 再用街道宽度安排前后层。近处没有空位时仍用同层可达的次选位置。
  const crowd:Point[]=[view.foot,...view.marks];
  const open=deck.style==='town'||deck.style==='wild';
  const gap=(p:Point,q:Point)=>{
    const x=p.x-q.x,z=p.z-q.z,a=.972*x-.234*z,b=.234*x+.972*z;
    return Math.max(0,1-Math.min(Math.hypot(a,b*.28),Math.hypot(b,a*.28)));
  };
  const actors=party.filter(p=>p.alive && p.sight).sort((a,b)=>Number(b.leader)-Number(a.leader) || Number(b.joined)-Number(a.joined))
    .flatMap(person=>{
      const near=person.joined?view.foot:deck;
      const distance=person.joined?2.4:open?Math.min(deck.halfWidth,deck.halfDepth)*.72:2.9;
      const score=(p:Point)=>{
        const radius=Math.hypot(p.x-near.x,p.z-near.z);
        let value=Math.abs(radius-distance)*.76+Math.max(0,distance-radius)*.51;
        for (const q of crowd) value+=gap(p,q)*11+Math.max(0,2.24-Math.hypot(p.x-q.x,p.z-q.z))*1.7;
        return value;
      };
      const foot=s.company.members[person.id]!.foot;
      let loc=foot && slots.find(p=>p.key===position(foot));
      if (!loc) {
        let best=Infinity;
        for (const p of slots) if (!reserved.has(p.key)) {
          const n=score(p);
          if (n<best) {loc=p;best=n;}
        }
      }
      if (!loc) return [];
      crowd.push(loc);
      reserved.delete(loc.key);
      for(let i=slots.length-1;i>=0;i--) if(!reserved.has(slots[i]!.key) &&
        Math.hypot(slots[i]!.x-loc.x,slots[i]!.z-loc.z)<1.5) slots.splice(i,1);
      return [{...loc,role:'ally',person:person.id,name:person.name,front:view.foot,art:person.art,picture:person.picture,
        companion:person.companion,leader:person.leader}];
    });
  return {party,actors};
}

export function bondTargets(s:State,lit:boolean) {
  if (!s.hp || s.travel.road || s.troubles[s.at]?.foe?.phase==='active') return [];
  // 好感看实际互动，生死只限制发言、见闻和同行。亲眼确认过的遗体仍可成为悼念对象。
  const people=members(s).filter(p=>nearby(s,p) && (lit || p.joined)).map(p=>({id:p.id,name:rosterName(p),role:p.role}));
  const job=lit && jobHere(s);
  if (job) people.push({id:job.id,name:job.person,role:'委托人'});
  const space=s.map.sites[s.at]!.space,trouble=s.troubles[s.at];
  const foe=lit && atDeck(space)?.id==='entry' && trouble?.foe;
  if(foe) people.push({id:foe.id,name:foe.odd?.name??space.decks[0]!.marks?.find(m=>m.role==='foe')?.name??'曾在这里的生物',role:'生物'});
  return people.map(p=>({...p,score:s.company.bonds[p.id]?.score??0,
    moment:address(p.id,'memory/'+s.company.witness)}));
}
export function validBond(v:Record<string,unknown>) {
  return Object.keys(v).length===5 && typeof v.id==='string' && /^[a-z0-9-]{1,75}$/.test(v.id) &&
    typeof v.moment==='string' && /^s-[a-f0-9]{20}$/.test(v.moment) &&
    typeof v.delta==='number' && Number.isInteger(v.delta) && Math.abs(v.delta)<=100 && wordsOk(v.words);
}
export function changeBond(s:State,a:BondAction,lit:boolean):Effect {
  const person=bondTargets(s,lit).find(p=>p.id===a.id && p.moment===a.moment);
  if(!person || s.company.spent[a.moment]) return {reason:'invalid_target'};
  const space=s.map.sites[s.at]!.space;
  const deck=atDeck(space);
  const link=!deck && space.links.find(l=>crossingIndex(l,position(space.foot))>=0);
  const zone=deck?.id??(link && space.seen.includes(link.from)?link.from:link?link.to:'entry');
  const place=s.map.sites[s.at]!.name+(link?' · 半途':zone==='entry'?'':' · '+deck!.name);
  const b:Bond=s.company.bonds[a.id]??{name:person.name,score:0,skills:[],moments:[],area:s.map.area.id,
    site:s.at,zone,...(link?{crossing:position(space.foot)}:{}),place,latest:''};
  const next=b.score+a.delta;
  if(next<0 || next>100) return {reason:'bond_range'};
  const newSkills=[40,80].filter(n=>next>=n && !b.skills.includes(n));
  b.moments.push({id:a.moment,at:s.ticks,area:s.map.area.id,site:s.at,zone,place,
    name:person.name,before:b.score,after:next,unlocked:newSkills,words:a.words});
  b.score=next;b.latest=a.words;
  s.company.spent[a.moment]=true;
  b.skills.push(...newSkills);
  s.company.bonds[a.id]=b;
  const member=s.company.members[a.id];
  const label=member?memberLabel(member,s):b.name;
  return {text:'记下与'+label+'的互动，好感 '+next+'。'+newSkills.map(n=>n===40?'记住了结缘地。':'可以在休息时回想这段经历。').join('')};
}

export function bondHistory(s:State,b:Bond) {
  return b.moments.map((m,i)=>({number:i+1,name:m.name,where:s.travel.services[m.area]!.name+' · '+m.place,
    when:stamp(s,m.area,m.at),before:m.before,after:m.after,unlocked:m.unlocked,words:m.words})).reverse();
}

export function together(ctx:Context) {
  const {s,lit,kit}=ctx,book=chapter('people','同行与结缘'),{lines,add:offer}=book;
  const deck=atDeck(s.map.sites[s.at]!.space);
  const group=members(s).filter(p=>nearby(s,p) && (lit || p.joined));
  const day=Math.floor(s.ticks/ticksPerDay);
  const inTime=timeToRescue(s.sanity,s.pursuit)!==0;
  const leader=helper(s)?.id;
  for(const p of group) {
    const display=memberLabel(p,s);
    if(!p.alive) {lines.push(display+'已经倒下。');continue;}
    const anxious=p.mind && p.mind.current<=panicLine;
    const name=display+' · '+p.role;
    if (p.faith) {
      const f=kit.campaign.faiths.find(r=>r.id===p.faith)!;
      lines.push(display+'说自己'+f.impulse[p.depth-1]+'。');
    }
    if (p.joined && deck)
      offer('stay/'+p.id,'让'+display+'留在这里',name+'。回来后可以再邀。',()=>{
        const space=s.map.sites[s.at]!.space;
        const actor=standTogether(s,true,spatial(space,true)).actors.find(a=>a.person===p.id);
        const {x,y,z}=actor??space.foot;
        p.foot={x,y,z};
        p.joined=false;p.stay=true;
        if(s.company.leader===p.id) s.company.leader='';
        remember(p,s.ticks,'我约好在'+deck.name+'等旅人回来。');
        return {text:display+'决定留在'+deck.name+'。'};
      });
    else if (!p.joined && !p.post && !p.recovering && deck && (!p.companion || s.chronicle.recruited.includes(p.companion)))
      offer('join/'+p.id,'邀请'+display+'同行',name+'。'+(p.mind?'在暗处也会害怕。':'生于永夜。'),()=>{
        p.joined=true;p.stay=false;delete p.foot;
        remember(p,s.ticks,'我在'+deck.name+'加入了队伍。');
        return {text:display+'加入队伍。'};
      });
    if(p.resident && p.stay && p.area===p.origin && deck?.id==='entry' && !p.post && !p.joined &&
        servicePath(s,s.at,p.home))
      offer('resume/'+p.id,'请'+display+'回去上班','结束留守，沿路回到自己的住处或工作地点。',()=>{
        p.stay=false;delete p.foot;
        return {text:display+'收起行李，准备回去上班。'};
      });
    if (p.joined && !anxious && leader!==p.id)
      offer('aid/'+p.id,'请'+display+'负责援护',name+'。每一拍只由一人协助。',()=>{
        s.company.leader=p.id;return {text:'由'+display+'负责援护。'};
      });
    if (p.joined && !anxious && leader===p.id) {
      const current=supportOf(p,kit);
      lines.push(display+'负责援护 · '+current.name+'。'+current.note);
      for (const a of kit.campaign.assists.filter(a=>a.talents.includes(p.talent) && a.id!==current.id))
        offer('assist/'+p.id+'/'+a.id,'请'+display+'换一种援护 · '+a.name,a.note,()=>{
          p.assist=a.id;
          return {text:display+'答应了你的安排。'+a.note};
        });
    }
    if (inTime && anxious && lit && rescueLeft(p)!==0) offer('comfort/'+p.id,'陪'+display+'坐下','有光处休息半小时。',()=>{
      return {text:'你陪'+display+'停下来，让视线落到灯上。',ticks:1,context:{rest:true},companionship:p.id};
    });
    if (inTime && s.sanity.current<=panicLine && !anxious && p.lastAid!==day)
      offer('rescue/'+p.id,'向'+display+'求助','借一盏灯，陪伴休息半小时。今天能借一次。',()=>{
        p.lastAid=day;
        return {text:display+'点起随身的小灯，陪你坐了一会儿。',ticks:1,context:{rest:true},companionship:p.id,borrowed:true};
      });
  }
  for(const [id,b] of Object.entries(s.company.bonds)) {
    const p=s.company.members[id],label=p?memberLabel(p,s):b.name;
    if (b.skills.includes(80)) offer('recall/'+id,'回想和'+label+'的经历','半小时 · 休整额外恢复 2 点理智。',()=>({
      text:'想起了和'+label+'一起度过的时光。',ticks:1,context:{rest:true,memory:true},
    }));
  }
  if(!group.length) lines.push(lit?'这里暂时没有可以同行的人。':'天太暗了，先点灯找人。');
  return book;
}


// 危机影响城中户口、猎队、封盏库存和班次。增量按结局入账，物价基数来自城市蓝图。
import type { V2State, WorldRegistry, StatData, Crisis } from './contracts.ts'
import { announce, chance, transaction, requireFact, field, type Turn } from './factions.ts'
const {accounts}=societyData
const {hunting}=accounts
export interface DistrictAccount {
  population:number; priceIndex:number; base:number; pressure:number; reserve:number; daily:number
  spawn:number; closed:string[]; flags:string[]; casualties:number; lastDay:number
  income:number; closedHunts:string[]; missing:string[]
}
export type StageRecord={stage:number,next:number,lean:string,scores:Record<string,number>,seen:string[],ended?:string}
export type CrisisLedger={cities:Record<string,DistrictAccount>,lines:Record<string,StageRecord>,tick:number}
export function crisisLedger(s:V2State) {
  if(!s.crises?.lines) s.crises={cities:{},lines:{},tick:0,...s.crises}
  return s.crises as CrisisLedger
}
export function cityAccounts(t:Turn,id:string) {
  const city=t.r.cities.get(id),book=crisisLedger(t.s)
  const base=city?.priceIndex??accounts.basePrice
  return book.cities[id]??={population:city?.population.named??accounts.population,priceIndex:base,base,pressure:0,
    reserve:accounts.reserve,daily:0,spawn:1,closed:[],flags:[],casualties:0,lastDay:-1,income:0,closedHunts:[],missing:[]}
}
function priceOfDay(a:DistrictAccount) {
  const shortage=(accounts.reserve-a.reserve)/accounts.priceScale
  a.priceIndex=Math.min(accounts.maxPrice,Math.max(accounts.minPrice,Math.round(100*(a.base+a.pressure+shortage))/100))
}
export function enact(t:Turn,c:Crisis,effects:string[]) {
  const a=cityAccounts(t,c.city)
  for(const effect of effects) {
    const [k,key,value]=effect.split(':')
    if(!key) continue
    const n=Number(key)
    switch(k) {
      case 'price':a.pressure+=n/100;break
      case 'population':a.population=Math.max(0,a.population+n);break
      case 'spawn':a.spawn=Math.max(0,a.spawn+n/100);break
      case 'income':a.daily+=n;break
      case 'close':if(!a.closed.includes(key)) a.closed.push(key);break
      case 'open':a.closed=a.closed.filter(x=>x!==key);break
      case 'hunt':if(!a.closedHunts.includes(key)) a.closedHunts.push(key);break
      case 'flag':if(!a.flags.includes(key)) a.flags.push(key);break
      case 'rep':t.s.pc.rep[key]=(t.s.pc.rep[key]??0)+Number(value);break
    }
  }
  priceOfDay(a)
}
export function settleHunters(t:Turn,city:string,day:number) {
  const a=cityAccounts(t,city)
  if(a.lastDay>=day) return
  a.lastDay=day
  const risk=Math.min(hunting.riskCap,hunting.spawnRisk*a.spawn+hunting.closedRisk*a.closedHunts.length+
    (a.reserve<=0?hunting.shortageRisk:0))
  const losses=chance(t.seed,day,city,'hunt')<risk?1+Math.floor(chance(city,day,'loss')*hunting.groupSize):0
  const lost=Math.min(losses,a.population)
  const yieldLi=Math.round(chance(t.seed,city,day,'yield')*hunting.yieldRange)-hunting.yieldOffset
  a.population-=lost;a.casualties+=lost
  a.income=yieldLi+a.daily-hunting.costPerLoss*lost;a.reserve=Math.max(0,a.reserve+a.income)
  if(lost) {
    const count=t.r.cities.get(city)?.population.named??0
    const ids:string[]=[]
    const start=Math.floor(chance(t.seed,city,day,'roster')*count)
    for(let i=0;i<count && ids.length<lost;i++) {
      const id='npc.r.'+city+'.'+String((start+i)%count+1).padStart(4,'0')
      if(!a.missing.includes(id) && !t.s.party?.some(x=>x.id===id) && !t.s.present?.some(x=>x.id===id)) ids.push(id)
    }
    while(ids.length<lost) ids.push('hunter.'+city+'.'+day+'.'+ids.length)
    a.missing.push(...ids)
    const mail=t.s.transport?.lostResidents
    if(Array.isArray(mail)) mail.push(...ids)
    announce(t,'casualty','城外第 '+day+' 班少归 '+lost+' 人。未销号的灯牌为 '+ids.join('、')+'。',city,{lost,ids},false)
  }
  priceOfDay(a)
}
export function companyAction(t:Turn) {
  const a=cityAccounts(t,t.city),id=field(t.op.id)
  requireFact(a.missing.includes(id),'这张灯牌不在本地失联册中。')
  requireFact(t.s.where.wild || (t.s.pc.skills.cartography??0)>0,'需走访失联边地或取得测绘经验。')
  a.missing=a.missing.filter(x=>x!==id)
  a.population++;a.casualties--
  const mail=t.s.transport?.lostResidents
  if(Array.isArray(mail)) mail.splice(0,mail.length,...mail.filter(x=>x!==id))
  announce(t,'rescue',id+' 在撤退路标下获救，已复籍。')
}
export const resolveCompany=transaction(companyAction)
export function projectCompany(state:V2State,r:WorldRegistry):Partial<StatData> {
  const cities:StatData['world']['cities']={},book=state.crises as CrisisLedger|undefined
  for(const [id,c] of r.cities) if(!c.retired) cities[id]={priceIndex:book?.cities[id]?.priceIndex??c.priceIndex??accounts.basePrice,crises:[]}
  for(const c of r.crises.values()) {
    const step=book?.lines[c.id]
    if(!c.retired && step) cities[c.city]?.crises.push({id:c.id,stage:step.stage,lean:step.ended??step.lean})
  }
  return {world:{cities,news:[],secrets:[],nightKings:[]}}
}
