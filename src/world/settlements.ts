import societyData from '../../content/society.json' with { type: 'json' }
import { ticksPerDay } from '../time.ts';
import { add } from '../souls.ts';
import { chapter, type Context } from './decisions.ts';
import { consume } from './expedition.ts';
import { deliverGifts } from './devotion.ts';
import { shipmentOrders, shippingDesk } from './shipments.ts';
import { rosterName } from './company.ts';
import { hasLayout } from './scene.ts';
import { safe } from './events.ts';
import { localTime, locations, type RegionSave } from './travel.ts';
import { board, position, spatial, validDeck, walk, type Bunk, type Space } from './space.ts';
import type { State } from './simulation.ts';
import type { Library } from './library.ts';
import { assigned, availableCrew, finishShift, handoverOrder, mealReserve, newWatch, servicePath, payStation, readyForWork,
  rotate, shiftBook, watchEffect, watchOrders, type Service, type Watch } from './watch.ts';

export type Station={
  area:string;site:string;stage:1|2|3;housing:string;style:number;beds:Bunk[];berths?:number;crew:string[];turn:number;
  supplied:boolean;automatic:boolean;note:string;watch:Watch;
};
type Transfers={sentLoads:string[];receivedLoads:string[]};
type Day=Transfers & {
  inbound:number;outbound:number;relief:number;
  ticks:number;opening:number;deposited:number;building:number;expenses:number;before:number;
  imported:number;partners:string[];workers:string[];wages:number;hunted:number;food:number;fuel:number;donated:number;after:number;short:number;
};
type Warehouse=Transfers & {
  stock:number;power:boolean;hunt:boolean;bath:boolean;days:Day[];hours:Record<string,number>;
  opening:number;deposited:number;building:number;expenses:number;inbound:number;outbound:number;relief:number;
};
export function society() {
  return {areas:{} as Record<string,Warehouse>,stations:{} as Record<string,Station>,services:{} as Record<string,Service>};
}
export type Society=ReturnType<typeof society>;
export function establish(s:State,kit:Library) {
  const {stock}=kit.campaign.town;
  s.society.areas[s.map.area.id]??={stock,power:true,hunt:false,bath:false,days:[],hours:{},
    opening:stock,deposited:0,building:0,expenses:0,inbound:0,outbound:0,relief:0,sentLoads:[],receivedLoads:[]};
}
export function staffed(s:State,p:Station) {
  return assigned(s,p).filter(readyForWork).map(person=>person.id);
}
export const campLight=(s:State,at:string)=>s.society.stations[at]?.supplied===true;

function deliverHunt(s:State,region:RegionSave,kit:Library) {
  const occupied=new Set(Object.values(s.company.members).filter(p=>p.alive && !p.removed && !(s.travel.road && p.joined)).map(p=>p.site));
  const target=Object.keys(region.troubles).find(key=>{
    const t=region.troubles[key]!,f=t.foe;
    return !s.expedition.remains.some(r=>r.site===key) && hasLayout(region.map,key) && region.map.sites[key]!.space.decks.find(d=>d.id==='entry')?.marks?.some(m=>m.role==='foe') &&
      !region.map.sites[key]!.settled && (s.travel.road || s.at!==key) && !occupied.has(key) && !s.society.stations[key] &&
      f && f.phase==='watch' && !f.odd && !s.expedition.observations[f.id] &&
      watchEffect(s,key,'warning')?.subject!==f.id && !s.company.bonds[f.id] &&
      !Object.values(s.society.stations).some(p=>p.watch.shift?.subject===f.id) &&
      ![s.chronicle.thread,...s.chronicle.pending].some(j=>j?.subject===f.id) &&
      !Object.values(region.jobs).some(j=>!j.paid && j.subject===f.id) &&
      region.map.sites[key]!.exits.some(id=>region.map.sites[id]!.settled);
  });
  if (!target) return 0;
  const foe=region.troubles[target]!.foe!;
  foe.phase='won';foe.hp=0;foe.remains=0;
  const deck=region.map.sites[target]!.space.decks.find(d=>d.id==='entry')!;
  deck.marks=(deck.marks??[]).filter(m=>m.role!=='foe');
  return kit.creatures.find(c=>c.id===foe.kind)!.souls;
}

// 同一对地区只开一条同向补给线。多次交接不重复加成，日结使用已有的进口账。
function imports(s:State,kit:Library,area:string,closing=false) {
  const agreements=s.chronicle.complete.filter(c=>c.origin===area && c.benefit==='supply' && (!closing || c.closed<s.ticks));
  const partners=[...new Set(agreements.map(c=>c.target))];
  return {partners,imported:kit.campaign.town.dailyImport+2*partners.length};
}

export function handover(s:State,kit:Library) {
  const policy=kit.campaign.town;
  for(const [key,value] of Object.entries(s.society.services)) if(value.until<=s.ticks) delete s.society.services[key];
  for(const region of locations(s)) {
    const area=region.map.area.id,store=s.society.areas[area]!;
    const stations=Object.values(s.society.stations).filter(p=>p.area===area);
    for (const p of handoverOrder(stations,kit,s.ticks)) {
      const site=region.map.sites[p.site]!;
      if (site.sunrise!==undefined && s.ticks>=site.sunrise) delete site.sunrise;
      rotate(s,kit,p);
    }
    if (!localTime(s,area).dawn) continue;
    if(store.days.at(-1)?.ticks===s.ticks) continue;
    deliverGifts(s,area);
    const {opening,deposited,building,expenses,inbound,outbound,relief,sentLoads,receivedLoads}=store,before=store.stock;
    const workers=Object.keys(store.hours).filter(id=>store.hours[id]!>=kit.campaign.workday.required);
    const wages=workers.length*kit.campaign.workday.pay;
    const hunted=store.hunt?deliverHunt(s,region,kit):0;
    const {partners,imported}=imports(s,kit,area,true);
    store.stock=add(store.stock,add(imported,hunted+wages));
    const need=mealReserve(s,kit,area);
    const food=Math.min(need,store.stock);
    store.stock=add(store.stock,-food);
    const total=policy.fuel+Number(store.bath);
    store.power=store.stock>=total;
    let fuel=store.power?total:0,donated=0;
    store.stock=add(store.stock,-fuel);
    let short=need-food+total-fuel;
    // 每个据点先算足一日的油再亮灯，代管只在储备不够时暂停，不会自动弃居。
    for (const p of stations) {
      const due=p.stage===1?1:2;
      const payment=payStation(s,kit,p,due);
      p.supplied=!!payment;
      if (!payment) {short+=due;continue;}
      fuel+=payment.warehouse;
      donated+=payment.donated;
    }
    store.days.push({ticks:s.ticks,opening,deposited,building,expenses,inbound,outbound,relief,sentLoads,receivedLoads,before,partners,imported,workers,wages,
      hunted,food,fuel,donated,after:store.stock,short});
    store.sentLoads=[];store.receivedLoads=[];
    store.opening=store.stock;store.hours={};store.deposited=store.building=store.expenses=store.inbound=store.outbound=store.relief=0;
    if(store.days.length>14) store.days.shift();
  }
}

// 先试出实际能站、能进出的床位。避开九格、门、本人、设备和交互面。
export function shelters(space:Space,n:number,expanded=false) {
  const view=spatial(space,true),deck=view.deck;
  if (!deck || deck.id!=='entry') return [];
  const blocked=new Set([view.foot.key,...board(space).map(t=>t.key),...view.marks.map(m=>m.front.key)]);
  const cells=view.tiles.filter(t=>t.y===deck.y && !blocked.has(t.key) && Math.abs(t.x-deck.x)<=(expanded?5:3) && Math.abs(t.z-deck.z)<=(expanded?4:2));
  const free=new Set(cells.map(p=>p.key));
  const actual=space.decks[0]!;
  const styles=societyData.shifts.shelters;
  return (Object.keys(styles) as (keyof typeof styles)[]).flatMap(name=>{
    const mode=styles[name];
    const candidates:Bunk[]=[];
    for (const {x,y,z} of cells) {
      if (mode===0?z>-2:mode===1?Math.abs(x)<3:z<2) continue;
      const end={x:x+Number(mode!==1),y,z:z+Number(mode===1)};
      const front={x:x-(mode===1?Math.sign(x):0),y,z:z-(mode===1?0:Math.sign(z))};
      if (free.has(position(end)) && free.has(position(front))) candidates.push({x,y,z,end,front});
    }
    function fit(beds:Bunk[],from:number):Bunk[]|undefined {
      if (beds.length===n) {
        const candidate={...actual,beds};
        return validDeck({...space,decks:[candidate,...space.decks.slice(1)]},candidate)?beds:undefined;
      }
      for(let i=from;i<=candidates.length-n+beds.length;i++) {
        const pick=candidates[i]!;
        if (beds.some(b=>[b,b.end].some(p=>[pick,pick.end].some(t=>position(p)===position(t))))) continue;
        const result=fit([...beds,pick],i+1);
        if (result) return result;
      }
    }
    const beds=fit([],0);
    return beds?[{name,mode,beds}]:[];
  });
}

// 柜台展示留守名册上的预计需求。实际入仓、封单和已结账目始终按发生当时的事实计。
function postedRations(s:State,kit:Library,area:string) {
  return kit.campaign.town.meal*Object.values(s.company.members).filter(p=>
    p.resident && !p.removed && p.origin===area && (p.alive || p.stay && !p.fallSeen)).length;
}

export function stationDesk({s,kit,entry,lit,engaged}:Context) {
  if (!entry || !lit || engaged || !!s.travel.road || !s.hp) return null;
  const area=s.map.area.id,counter=s.map.sites[s.at]!.kind==='town';
  const local=s.society.stations[s.at];
  if(!counter && !local) return null;
  const store=s.society.areas[area]!,day=kit.campaign.workday;
  const rosters=Object.values(s.society.stations).filter(p=>p.area===area && (p.stage>1 || p.watch.reports.length))
    .map(p=>shiftBook(s,kit,p));
  const workers=Object.values(s.company.members).filter(p=>p.resident && p.origin===area && p.met).map(p=>({
    id:p.id,name:p.name,role:p.role,label:p.roster??p.name+' · '+p.role,segments:store.hours[p.id]??0,
    duty:p.fallSeen?'缺员':p.stay?'留守':p.post?'前哨值守':p.recovering?'回城休整':p.joined?'同行':p.inSight && !readyForWork(p)?'需要休息':'街面工作',
  }));
  return {rosters,workers,day,shipments:counter?shippingDesk(s):[],pending:workers.filter(a=>a.segments>=day.required).length*day.pay,
    stock:store.stock,need:postedRations(s,kit,area),power:store.power};
}

export function community(ctx:Context) {
  const {s,kit,lit,entry}=ctx;
  const book=chapter('town','聚落'),{add:offer,lines}=book;
  const area=s.map.area.id,site=s.map.sites[s.at]!,p=s.society.stations[s.at];
  const store=s.society.areas[area]!,policy=kit.campaign.town;
  const counter=entry && site.kind==='town' && lit;
  const wild=entry && site.kind==='wild';
  const need=mealReserve(s,kit,area);
  if (counter || p && lit && entry) {
    const {partners,imported}=imports(s,kit,area);
    const estimate=postedRations(s,kit,area);
    lines.push('仓库 '+store.stock+' 份魂 · 名册 '+estimate/policy.meal+' 人，预计一天 '+estimate+' 份口粮。'+
      (estimate?'现有储备够 '+Math.floor(store.stock/estimate)+' 天。':''),
      '日常运入 '+imported+' 份，设施'+(store.power?'有电':'停供')+'，近郊猎队'+(store.hunt?'轮班中。':'已休班。'));
    if(partners.length) lines.push('下个本地清晨的进口含'+partners.map(a=>s.travel.services[a]!.name).join('、')+'的货路，每地 2 份。');
    const w=kit.campaign.workday;
    const done=Object.values(store.hours).filter(n=>n>=w.required).length;
    lines.push('街面出工 · '+done+' 人做满 '+w.required+' 段。商队下个清晨交来 '+done*w.pay+' 份魂。');
    const freight=(v:Warehouse|Day)=>(v.inbound?' ＋调入 '+v.inbound:'')+(v.outbound?' −发运 '+v.outbound:'')+
      (v.relief?' −应急餐 '+v.relief:'');
    if(store.deposited || store.building || store.expenses)
      lines.push('本日 · 期初 '+store.opening+' ＋存入 '+(store.deposited-store.inbound)+' −建设 '+store.building+
        ' −值守 '+(store.expenses-store.outbound-store.relief)+freight(store)+' ＝ '+store.stock+'。');
    for(const d of store.days.slice(-3)) lines.push('第 '+localTime(s,area,d.ticks).day+' 日清晨 · '+d.opening+
      (d.deposited>d.inbound?' ＋存入 '+(d.deposited-d.inbound):'')+(d.building?' −建设 '+d.building:'')+
      (d.expenses>d.outbound+d.relief?' −值守 '+(d.expenses-d.outbound-d.relief):'')+freight(d)+
      ' ＋进口 '+d.imported+' ＋出工 '+d.wages+' ＋交回 '+d.hunted+' −餐费 '+d.food+' −供能 '+d.fuel+
      ' ＝ '+d.after+(d.donated?'，另用赠魂 '+d.donated:'')+(d.short?'，欠供 '+d.short:'')+'。');
    offer('fund','给仓库存 3 份魂','从随身壶转入公共库存。',()=>{
      if (s.jug<3) return {reason:'insufficient'};
      s.jug=add(s.jug,-3);store.stock=add(store.stock,3);store.deposited+=3;
      return {text:'仓库收到 3 份魂，现有 '+store.stock+' 份。'};
    });
    // 街面柜台和正在供给的据点可以当场分餐。只补这一餐的缺口，不能把应急份额领走。
    const missing=kit.opening.dayCost-s.jug;
    if(entry && (counter || p?.supplied) && missing>0 && (s.ticks+1)%ticksPerDay===0) {
      const spare=store.stock-need;
      if(spare>=missing) offer('relief','领一份应急餐','为居民留足口粮后，从本区仓库补 '+missing+' 份魂。和壶里的余量一起用在下一段的三餐。',()=>{
        store.stock=add(store.stock,-missing);
        store.expenses=add(store.expenses,missing);
        store.relief=add(store.relief,missing);
        s.jug=add(s.jug,missing);
        return {text:'本区仓库补了 '+missing+' 份魂，凑齐今天的三餐。',ticks:1,context:{rest:true}};
      });
      else lines.push('仓库留足居民口粮后，余量不够补一份应急餐。');
    }
    for(const c of Object.values(s.society.stations).filter(a=>a.area===area)) {
      const sheet=shiftBook(s,kit,c);
      lines.push(s.map.sites[c.site]!.name+' · '+frontier.stageNames[c.stage-1]+'，'+c.housing+
        (sheet.active?'，'+sheet.active.worker+'正在'+sheet.active.label+'，还剩 '+sheet.active.left+' 段':c.stage>1?'，等待交班':'')+
        '。'+(c.supplied?'有灯。':'暂无供灯。')+(c.automatic?'居民代管。':'')+(sheet.pot?'另存赠魂 '+sheet.pot+' 份。':''));
      if(sheet.record[0]) lines.push('最近交班 · '+sheet.record[0].label+'。'+sheet.record[0].detail);
    }
  }
  if(counter) {
    shipmentOrders(ctx,book);
    offer('hunt',store.hunt?'让猎队休班':'安排猎队轮班','只取近郊空闲的普通个体。已跟踪、受委托、有人或已常住的地方会跳过。',()=>{
      store.hunt=!store.hunt;
      return {text:store.hunt?'下个清晨起，按实际猎获交回。':'交班后不再出猎。'};
    });
    if (!store.bath) offer('build','合建公共浴场','投入 3 份魂，仓库每天多付 1 份供能。',()=>{
      if (!consume(s,3)) return {reason:'insufficient'};
      store.bath=true;
      return {text:'浴场开始收客。在有电的日子，居民可以在这里休息。',ticks:1};
    });
    else if (store.power) offer('bath','泡一会儿热水','一小时 · 热水让人放松，照常计算灯光和理智。',()=>{
      return {text:'在公共浴场休息一小时。',ticks:2,context:{rest:true}};
    });
  }
  if(!wild || !lit) return book;
  const t=s.troubles[s.at];
  const clear=!t?.foe || safe(t);
  const back=servicePath(s,s.at,s.map.start,'return');
  if(!p) {
    if(!back?.length || !clear) {
      lines.push('先确认一条回聚落的路，让眼前的生物平静下来。');
      return book;
    }
    const choices=shelters(site.space,policy.hands);
    if(!choices.length) lines.push('门前和设备旁的空地不够安排床位。');
    for(const {name,mode,beds} of choices)
      offer('camp/'+mode,'用'+name+'建营地',policy.camp+' 份魂 · '+beds.length+' 个落脚处，仍在永夜中。',words=>{
        if(!consume(s,policy.camp)) return {reason:'insufficient'};
        site.space.decks[0]!.beds=beds;
        s.society.stations[s.at]={area,site:s.at,housing:name,style:mode,stage:1,beds,berths:beds.length,crew:[],turn:0,supplied:true,
          automatic:false,note:words,watch:newWatch(s.at,kit)};
        return {text:'在'+site.name+'搭好'+name+'，点起营灯。'+(words?'留下安排，“'+words+'”':''),ticks:1};
      },'给值守人留一句安排');
    return book;
  }
  if (clear) for (const [i,bed] of p.beds.entries()) {
    const name=p.housing+'的第 '+(i+1)+' 张铺';
    offer(i?'sleep/'+i:'sleep','在'+name+'小睡','走到铺前休息一小时，照常计算灯光和理智。',()=>{
      const target=position(bed.front);
      const path=position(site.space.foot)===target?[]:walk(site.space,target,lit);
      if(!path) return {reason:'unreachable'};
      return {text:'走到'+name+'前，小睡了一小时。',ticks:2,context:{rest:true},path};
    });
  }
  if (p.note) lines.push('营地留言 · '+p.note);
  const ready=availableCrew(s,area,p.site);
  if(p.stage===1) {
    if(ready.length<policy.hands) lines.push('还需要 '+(policy.hands-ready.length)+' 名能在这里轮班的居民。');
    else if(back?.length && clear) {
      const group=ready.slice(0,policy.hands),crew=group.map(v=>v.person);
      offer('post','设立前哨',group.map(r=>rosterName(r.person)+'走 '+r.segments+' 段').join('、')+'。仓库支付 '+policy.outpost+
        ' 份魂。他们调离街面，抵达后轮流值守。',()=>{
        if(store.stock<policy.outpost) return {reason:'insufficient'};
        store.stock=add(store.stock,-policy.outpost);
        store.building+=policy.outpost;
        p.stage=2;p.crew=crew.map(r=>r.id);
        for(const r of crew) r.post=p.site;
        return {text:'发出轮班单，值守人会沿路来交接。前哨仍在聚落外。',ticks:1};
      });
    }
    else lines.push('确认到出发地的退路，先处理沿途的危险。');
  } else {
    watchOrders(s,kit,book,p);
    const vacancy=p.crew.findIndex(id=>!s.company.members[id]!.alive);
    const replace=ready[0];
    if (vacancy>=0 && replace) offer('replace','请'+rosterName(replace.person)+'补班','沿路走 '+replace.segments+' 段，抵达后接班。',()=>{
      delete s.company.members[p.crew[vacancy]!]!.post;
      p.crew[vacancy]=replace.person.id;
      replace.person.post=p.site;
      return {text:rosterName(replace.person)+'收到了补班的安排。',ticks:1};
    });
  }
  if(p.stage===2) {
    const n=staffed(s,p).length;
    if (n<policy.hands) lines.push('已到岗 '+n+' / '+policy.hands+'。人齐后才能交接常住。');
    else if(clear && p.supplied && back?.length) offer('settle','交接常住',policy.found+' 份仓储 · 停止自然生怪，下个当地清晨第一次见光。',()=>{
      if(store.stock<policy.found+need) return {reason:'short_rations'};
      store.stock=add(store.stock,-policy.found);
      store.building+=policy.found;
      p.stage=3;site.settled=true;
      const offset=s.travel.services[area]!.offset;
      site.sunrise=s.ticks+ticksPerDay-((s.ticks+offset+ticksPerDay)%ticksPerDay);
      return {text:'值守人决定搬来常住。'+site.name+'并入住区，近处猎场停产。',ticks:1};
    });
  }
  if(p.stage===3 && site.sunrise!==undefined) lines.push('距第一次清晨还有 '+(site.sunrise-s.ticks)+' 段。');
  offer('manage',p.automatic?'接回管理':'交给居民代管','代管时先留足下一天口粮，有人手时让疲惫的值守人轮流回城休息。',()=>{
    p.automatic=!p.automatic;
    return {text:p.automatic?'下一班交给居民。':'接回供灯安排。'};
  });
  if(p.stage>1) offer('withdraw','迁回居民','通知居民沿原路迁回，只留营地。此地恢复永夜。',()=>{
    finishShift(s,kit,p,'迁回居民');
    for(const id of p.crew) delete s.company.members[id]!.post;
    p.crew=[];p.turn=0;p.stage=1;site.settled=false;delete site.sunrise;
    delete s.society.services[p.site+'/rest'];
    p.watch.plan=newWatch(s.at,kit).plan;
    return {text:'结束常住和值守。原来的营地、设施和足迹都还在。',ticks:1};
  });
  else offer('remove','撤掉营地','撤去营灯，清出床位。'+(p.watch.pot?'余下赠魂 '+p.watch.pot+' 份交回本区仓库。':''),()=>{
    store.stock=add(store.stock,p.watch.pot);store.deposited+=p.watch.pot;
    delete site.space.decks[0]!.beds;
    delete s.society.stations[s.at];return {text:'收起营具。'+(p.watch.pot?'余下 '+p.watch.pot+' 份赠魂交回仓库。':'')+'原有设施保留。'};
  });
  return book;
}


import type { V2State, WorldRegistry, StatData, CityBlueprint } from './contracts.ts'
import { TICKS_PER_DAY as DAY } from './contracts.ts'
import { cityClock, minuteOfDay } from './travel.ts'
import { announce, field, requireFact, spend, stock, transaction, type Turn } from './factions.ts'
import { cityAccounts } from './company.ts'

const {frontier}=societyData
type Outpost={id:string,city:string,stage:1|2|3,retreat:string,hearth:boolean,materials:number,watch:string[],
  settlers:string[],reserve:number,hunting:boolean,spawn:boolean,civic:boolean,daylight:boolean,
  dawn:number,lastDawn:number,abandoned:boolean,loss:number}
type Frontier={sites:Record<string,Outpost>,tick:number,unbound?:string}
type Ruin={ruined:boolean,blueprint:CityBlueprint}
function frontierBook(s:V2State) {
  if(!s.frontier?.sites) s.frontier={sites:{},tick:0,...s.frontier}
  const book=s.frontier as Frontier
  const where=(s as Turn['s']).where
  const stake=where.wild?.stakeId
  // 未立灯时营火随当次探索的场景编号保存，原地立灯后才迁至可重访的灯号。
  if(stake && stake!==where.zone && !book.sites[stake] && Object.hasOwn(book.sites,where.zone)) {
    const camp=book.sites[where.zone]!
    book.sites[stake]={...camp,id:stake,retreat:stake}
    delete book.sites[where.zone]
  }
  if(book.unbound && (stake || !where.wild || where.zone!==book.unbound)) {
    if(!book.sites[book.unbound]?.civic) delete book.sites[book.unbound]
    delete book.unbound
  }
  return book
}
export function frontierTarget(s:V2State) {
  const where=(s as Turn['s']).where
  return where.settlement??where.wild?.stakeId??(where.wild?where.zone:null)
}
function nextDawn(t:Turn,city:string) {
  const light=minuteOfDay(t.r.cities.get(city)?.sky.dawn??frontier.dawn),clock=cityClock(t.r,city,t.tick)
  const span=(1440+light-clock.minute)%1440
  return t.tick+(span?Math.ceil(span/30):DAY)
}
export function settlementAction(t:Turn) {
  const {s,op,tick}=t,book=frontierBook(s),id=frontierTarget(s)
  requireFact(id && !Object.hasOwn(Object.prototype,id),'须在城外现场或废城开拓。')
  const ruins=s.settlements?.byId as Record<string,Ruin>|undefined,ruin=ruins?.[id]
  const old=book.sites[id]
  const action=op.op==='frontier'?field(op.action):op.op
  const {camp,outpost,handover,supply,evacuate}=frontier
  if(action==='camp') {
    requireFact(!old && (!ruin||ruin.ruined),'这里已经有人驻扎。')
    spend(t,camp.cost);stock(s,camp.item,-camp.quantity)
    book.sites[id]={id,city:ruin?id:t.city,stage:1,retreat:s.where.zone,hearth:true,materials:0,watch:[],
      settlers:[],reserve:camp.reserve,hunting:true,spawn:true,civic:false,daylight:false,dawn:nextDawn(t,ruin?id:t.city),
      lastDawn:tick,abandoned:false,loss:0}
    if(s.where.wild && !s.where.wild.anchored && !ruin) book.unbound=id
    s.where.lit='bright'
    announce(t,'frontier',camp.notice);return
  }
  requireFact(old,'尚未搭好营地。')
  const ads=s.press?.applicants as {id:string,accepted:boolean,kind:string}[]|undefined
  const available=[...new Set([...(s.party??[]).map(x=>x.id),...(ads??[]).filter(a=>a.accepted && a.kind==='hire').map(x=>x.id)])]
    .filter(x=>!Object.values(book.sites).some(b=>b!==old && (b.watch.includes(x)||b.settlers.includes(x))))
  if(action==='outpost') {
    requireFact(old.stage===1 && old.hearth,'先把火圈升起来。')
    requireFact(s.where.wild?.anchored || ruin || s.where.tags.includes('retreat'),'需要已查明的退路或界灯。')
    const paid=Math.max(0,outpost.watch-available.length)
    spend(t,outpost.cost+paid*outpost.hire)
    old.watch=[...available.slice(0,outpost.watch),...Array.from({length:paid},(_,i)=>'watch.'+id+'.'+i)]
    old.materials=outpost.materials;old.stage=2;old.reserve+=outpost.reserve
    old.retreat=s.where.wild?.stakeId??id
    announce(t,'frontier',outpost.notice.replace('{watch}',()=>old.watch.join('、')))
  } else if(action==='supply') {
    spend(t,supply.cost);old.reserve+=supply.reserve;old.hearth=true
    announce(t,'frontier',supply.notice)
  } else if(action==='handover') {
    requireFact(old.stage===2 && old.materials>=outpost.materials && old.watch.length>=outpost.watch && old.hearth,'需要退路、建材、值夜和火圈齐备的前哨。')
    const families=available.filter(x=>!old.watch.includes(x))
    const hired=Math.max(0,handover.families-families.length)
    spend(t,handover.cost+hired*handover.hire)
    old.settlers=[...families,...Array.from({length:hired},(_,i)=>'home.'+id+'.'+i)]
    old.materials-=outpost.materials;old.reserve+=handover.reserve;old.stage=3;old.civic=true;old.abandoned=false
    old.hunting=false;old.spawn=false;old.dawn=nextDawn(t,old.city);old.loss=old.settlers.length*handover.lossPerFamily
    const account=cityAccounts(t,old.city)
    account.daily-=old.loss;account.population+=old.settlers.length
    account.closedHunts.push(id)
    if(ruin) ruin.ruined=false
    s.where.civic=true
    s.where.tags=[...new Set([...s.where.tags,...frontier.tags])]
    announce(t,'frontier',handover.notice.replace('{families}',String(old.settlers.length))
      .replace('{loss}',String(old.loss)).replace('{dawn}',cityClock(t.r,old.city,old.dawn).stamp))
  } else if(action==='evacuate') {
    requireFact(old.civic,'此处没有常住人口。')
    const account=cityAccounts(t,old.city)
    account.population=Math.max(0,account.population-old.settlers.length)
    old.settlers=[];old.watch=[];old.abandoned=true;old.civic=false
    old.dawn=nextDawn(t,old.city)
    announce(t,'frontier',evacuate.notice)
  } else requireFact(false,'请选择营地、前哨、补给、常住交接或撤离。')
}
export function tickFrontier(t:Turn) {
  const b=frontierBook(t.s)
  for(const site of Object.values(b.sites)) {
    if(site.dawn>t.tick) continue
    site.lastDawn=site.dawn;site.dawn+=DAY
    if(site.abandoned) {
      const city=cityAccounts(t,site.city)
      city.closedHunts=city.closedHunts.filter(x=>x!==site.id);city.daily+=site.loss
      const ruin=(t.s.settlements?.byId as Record<string,Ruin>|undefined)?.[site.id]
      if(ruin) ruin.ruined=true
      delete b.sites[site.id]
      if(frontierTarget(t.s)===site.id) {
        t.s.where.civic=false
        t.s.where.tags=t.s.where.tags.filter(x=>!frontier.tags.includes(x))
      }
      announce(t,'frontier',frontier.evacuate.abandoned,site.city,{site:site.id},false)
      continue
    }
    const need=site.civic?site.settlers.length*frontier.handover.upkeepPerFamily:
      site.stage===1?frontier.camp.upkeep:frontier.outpost.upkeep
    if(site.civic) {
      if(!site.daylight) announce(t,'frontier',frontier.handover.sunrise,site.city,{site:site.id})
      site.daylight=true
      const city=cityAccounts(t,site.city)
      const shortage=Math.max(0,need-site.reserve)
      city.reserve=Math.max(0,city.reserve-shortage)
      if(shortage>0 && !city.reserve) city.pressure=Math.min(frontier.pressureCap,city.pressure+frontier.shortagePressure)
    }
    site.hearth=site.civic || site.reserve>=need
    site.reserve=Math.max(0,site.reserve-need)
  }
  b.tick=t.tick
}
export const resolveSettlements=transaction(settlementAction)
export function projectSettlements(s:V2State,r:WorldRegistry):Partial<StatData> {
  const id=frontierTarget(s),book=s.frontier as Frontier|undefined
  const site=id?book?.sites[id]:undefined
  if(!site) return {}
  const where=structuredClone((s as Turn['s']).where)
  where.civic=site.civic;where.tags=[...new Set([...where.tags,...(!site.spawn?frontier.tags:[])])]
  if(!site.daylight || !(s as Turn['s']).time) return {where}
  const city=r.cities.get(site.city),minutes=cityClock(r,site.city,book!.tick).minute
  const day=minutes>=minuteOfDay(city?.sky.dawn??frontier.dawn) && minutes<minuteOfDay(city?.sky.dusk??frontier.dusk)
  return {where,time:{...(s as Turn['s']).time!,light:day?'day':'night'}}
}
