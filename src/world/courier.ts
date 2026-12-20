import { routeTo } from '../roads.ts';
import { address } from './map.ts';
import { areaOf, atPort, stamp, serviceLine, witnessCounter, type RegionSave } from './travel.ts';
import { deckGraph, indoors, navigation, position } from './space.ts';
import { leaveLight, shineDuration } from './illumination.ts';
import { consume } from './expedition.ts';
import { passable, servicePath } from './watch.ts';
import { routeFor } from './scene.ts';
import { memberLabel, nearby, worldLight, type Member } from './company.ts';
import type { Library } from './library.ts';
import type { State } from './simulation.ts';
import type { Chapter, Context } from './decisions.ts';

type Stop={site:string;zone:string;via?:string;label?:string;registered?:true};
type Phase='out'|'walk'|'seal'|'back'|'home'|'ready'|'taken';
type Result='lit'|'dark'|'used'|'kept'|'missing'|'blocked';
type Reply={result:Result;text:string;at:number};
type Scan={at:number;index:number;phase:Phase|'wait'};
export type Mailbag={
  id:string;from:string;to:string;who:string;name:string;place:string;words:string;
  sent:number;service:string;fee:number;post:number;seal:number;stops:Stop[];index:number;phase:Phase;due:number;
  scans:Scan[];readAt?:number;
  item?:string;reply?:Reply;waiting?:true;taken?:number;
};

const enclosed=(m:Mailbag)=>m.item && m.reply?.result!=='used'?m.item:undefined;
export const delivered=(m:Mailbag)=>!!m.reply && !['missing','blocked'].includes(m.reply.result);
export const readLetter=(m:Mailbag)=>delivered(m) && m.readAt!==undefined;

function scan(m:Mailbag,at:number) {
  const phase=m.waiting?'wait':m.phase,index=m.index,last=m.scans.at(-1);
  if(last?.phase!==phase || last.index!==index) m.scans.push({phase,index,at});
}

// 黑暗中可以收下信封，原话要到本人真正见光时才进见闻。乘车时不能借用出发地的光。
export function readWaitingLetters(s:State,kit:Library,lit=false) {
  for(const m of s.travel.letters) {
    if(m.readAt!==undefined || !delivered(m)) continue;
    const p=s.company.members[m.who];
    if(!p?.alive || p.removed) continue;
    const here=nearby(s,p) && (lit || s.on && s.fuel>0);
    const visible=p.joined && s.travel.road?s.travel.road.route.lit:worldLight(s,p,s.ticks,kit);
    if(here || visible) m.readAt=s.ticks;
  }
}

// 来信始终取自那次交接。改名、回邮领走、居民的日常见闻更新都不会改写它。
export function personalMail(s:State,who:string) {
  return s.travel.letters.flatMap((m,i)=>{
    if(m.who!==who || !delivered(m)) return [];
    const at=m.reply!.at,number='第 '+(i+1)+' 封';
    const words=m.words && readLetter(m)?'上面写着，“'+m.words+'”':'';
    const notes=[{at,line:'我在'+m.place+'收到旅人的信（'+number+'）。'+
      (m.readAt===at?words:'')+'我回了话，“'+m.reply!.text+'”'}];
    if(words && m.readAt!==at) notes.push({at:m.readAt!,line:'我在光下读了'+number+'信。'+words});
    return notes;
  });
}

// 只按旅人亲自走过的街道和楼面写地址。不提前读取异地路况和收信人的私事。
function itinerary(region:RegionSave,p:Member) {
  const {map,visited}=region,site=map.sites[p.site];
  if(!site || !visited.includes(p.site)) return;
  const streets=servicePath(region,map.start,p.site,'mail');
  if(!streets) return;
  const stops:Stop[]=[{site:map.start,zone:'entry'},...streets.map(e=>({...e,zone:'entry'}))];
  // 离开的野地只认本人留下的收信处。寄送到已核实的边界，再按登记交给本人，不重放旧楼面。
  const fact=region.troubles[p.site]?.absent?.rooms.find(r=>r.zone===p.zone && r.addressed);
  if(fact) {
    if(p.zone!=='entry') stops.push({site:p.site,zone:p.zone,label:fact.name,registered:true});
    const place=site.name+(p.zone==='entry'?'':' · '+fact.name);
    return {place,stops,room:fact.indoor};
  }
  if(!site.space.seen.includes(p.zone)) return;
  const through=(closed:boolean)=>routeTo(deckGraph(site.space,closed),'entry',id=>id===p.zone,id=>site.space.seen.includes(id));
  const doors=through(false)??through(true);
  if(!doors) return;
  const deck=site.space.decks.find(d=>d.id===p.zone)!;
  const place=site.name+(p.zone==='entry'?'':' · '+deck.name);
  for(const zone of doors) stops.push({site:p.site,zone,label:site.space.decks.find(d=>d.id===zone)!.name});
  return {place,stops,room:indoors(deck)};
}

// 街道在递件的半小时重新判断。楼内要有当前可通行的连接，踏步、地门和两端落脚点由地图校验。
function connected(region:RegionSave,a:Stop,b:Stop,back=false) {
  const site=region.map.sites[a.site]!;
  if(a.site!==b.site) {
    const edge=routeFor(region.map,a.site,b.site,back?a.via:b.via)?.route;
    return a.zone==='entry' && b.zone==='entry' && !!edge?.open && !edge.locked && passable(region,b.site);
  }
  const address=a.registered?a:b.registered?b:undefined;
  if(address) {
    const saved=region.troubles[a.site]?.absent?.rooms.find(r=>r.zone===address.zone);
    if(saved) return !!saved.addressed;
    return !!site.space.decks.length && !!routeTo(deckGraph(site.space),'entry',id=>id===address.zone);
  }
  const link=site.space.links.find(l=>!l.closed &&
    (l.from===a.zone && l.to===b.zone || l.to===a.zone && l.from===b.zone));
  if(!link) return false;
  const tiles=navigation(site.space);
  return !!tiles && link.path.every((p,i)=>!i || tiles.get(position(link.path[i-1]!))?.exits.includes(position(p)));
}

function headingBack(m:Mailbag,ticks:number) {
  delete m.waiting;
  m.phase=m.index?'back':'home';
  m.due=ticks+(m.index?1:m.post);
}
function returned(m:Mailbag,s:State,kit:Library,reason:'blocked'|'missing') {
  m.reply={at:s.ticks,result:reason,text:kit.campaign.courier[reason]};
  headingBack(m,s.ticks);
}

// 封信时记下本人此刻能见到的事实。收信后即使人已动身，回执仍是这个时刻的见闻。
function handOver(s:State,kit:Library,m:Mailbag,region:RegionSave) {
  const p=s.company.members[m.who],stop=m.stops.at(-1)!;
  if(!p || p.removed || !p.alive || p.joined || !p.stay ||
      p.area!==m.to || p.site!==stop.site || p.zone!==stop.zone) return returned(m,s,kit,'missing');
  const space=region.map.sites[p.site]!.space,deck=space.decks.find(d=>d.id===p.zone);
  const away=region.troubles[p.site]?.absent?.rooms.find(r=>r.zone===p.zone && r.addressed);
  if(!deck && !away) return returned(m,s,kit,'blocked');
  const permanent=worldLight(s,p,s.ticks,kit);
  const lit=permanent || nearby(s,p) && s.on && !!s.fuel;
  let result:Result=lit?'lit':'dark';
  if(m.item && permanent) result='kept';
  else if(m.item && !deck) {
    // 只能交给已登记的室内留守者。按实际签收时刻点亮，重入只安放剩下的灯时。
    const item=kit.items.find(i=>i.id===m.item);
    if(!item || !away?.indoor || !shineDuration(item)) return returned(m,s,kit,'blocked');
    away.light={item:item.id,until:s.ticks+shineDuration(item)};
    result='used';
  } else if(m.item && deck) {
    const item=kit.items.find(i=>i.id===m.item)!;
    // 像本人落灯一样验证一格空地，优先取靠近房间中央的可达格。已有光源留在原处。
    const tiles=navigation(space);
    const doors=new Set(space.links.flatMap(l=>[position(l.path[0]!),position(l.path.at(-1)!)]));
    const tile=tiles && [...tiles.values()].filter(t=>t.deck===deck.id && !doors.has(t.key))
      .sort((a,b)=>Math.hypot(a.x-deck.x,a.z-deck.z)-Math.hypot(b.x-deck.x,b.z-deck.z))[0];
    if(!tile || !indoors(deck)) return returned(m,s,kit,'blocked');
    const {x,y,z}=tile;
    const lamp=leaveLight(deck,s.ticks,item,{at:{x,y,z}});
    result='text' in lamp?'used':'kept';
  }
  const text=kit.campaign.courier[result];
  m.reply={result,at:s.ticks,text};
  if(result!=='dark') m.readAt=s.ticks;
  m.phase='seal';m.due=s.ticks+m.seal;
}

// 一段只走一格街路或一条楼内连接。折返信沿实际走过的段数回去，来路暂时不通就等。
export function advanceCourier(s:State,kit:Library) {
  for(const m of s.travel.letters) {
    if(s.ticks<m.due || m.phase==='taken' || m.phase==='ready') continue;
    const region=areaOf(s,m.to)!;
    switch(m.phase) {
      case 'out':
        if(m.stops.length===1) handOver(s,kit,m,region);
        else {m.phase='walk';m.due=s.ticks+1;}
        break;
      case 'walk':
        if(!connected(region,m.stops[m.index]!,m.stops[m.index+1]!)) returned(m,s,kit,'blocked');
        else if(++m.index===m.stops.length-1) handOver(s,kit,m,region);
        else m.due=s.ticks+1;
        break;
      case 'seal':headingBack(m,s.ticks);break;
      case 'back':
        if(connected(region,m.stops[m.index]!,m.stops[m.index-1]!,true)) {
          m.index--;headingBack(m,s.ticks);
        } else {
          m.waiting=true;m.due=s.ticks+1;
        }
        break;
      case 'home':m.phase='ready';break;
    }
    scan(m,s.ticks);
  }
  readWaitingLetters(s,kit);
}

const labels:Record<Phase,string>={out:'送往异地',walk:'正在投递',seal:'正在封回邮',back:'送回柜台',
  home:'回邮在途',ready:'回邮待领',taken:'已领回邮'};
function journey(m:Mailbag) {
  const length=m.stops.length-1;
  switch(m.phase) {
    case 'out':return length*2+m.seal+m.post;
    case 'walk':return length-m.index-1+length+m.seal+m.post;
    case 'seal':return length+m.post;
    case 'back':return m.index-1+m.post;
    default:return 0;
  }
}

// 在途只公开封皮、已走的里程和可领时间。寄件底稿供旅人查阅，签收前不把回信内容交给界面或模型。
export function mailbox(s:State,kit:Library) {
  const names=s.travel.services;
  return s.travel.letters.map((m,i)=>{
    const ready=m.phase==='ready',taken=m.phase==='taken';
    const region=areaOf(s,m.to)!;
    const trail=m.stops.map(({site,zone,label})=>{
      const here=region.map.sites[site]!;
      return zone==='entry'?here.name:label??here.space.decks.find(d=>d.id===zone)?.name??m.place;
    });
    const hint=m.waiting?'从'+trail[m.index]+'回'+trail[m.index-1]+'的路受阻。'+
      (m.stops[m.index]!.site===m.stops[m.index-1]!.site?'请打开这两处之间的地门。':'请先让沿路的生物平静下来。'):'';
    const item=m.item?kit.items.find(it=>it.id===m.item)!.name:'';
    const label='第 '+(i+1)+' 封 · '+m.name;
    const status=m.waiting?'回程受阻':labels[m.phase];
    const where=names[m.from]!.name+' → '+names[m.to]!.name+' · '+m.place;
    const until=m.due+journey(m);
    const clock=taken?stamp(s,m.from,m.taken!)+' 已领':ready?'到'+names[m.from]!.name+'的柜台领取':
      m.waiting?'路通后继续投递。':'预计 '+stamp(s,m.from,until)+' 回到'+names[m.from]!.name;
    const detail=taken?stamp(s,m.to,m.reply!.at)+' · '+m.reply!.text:'';
    const returned=taken && !delivered(m);
    return {id:m.id,who:m.who,phase:m.phase,trail,hint,label,status,where,clock,words:m.words,detail,item,sent:stamp(s,m.from,m.sent),
      ready,taken,fee:m.fee,returned,reason:returned?m.reply!.result:'',origin:m.from,steps:m.stops.length-1,passed:m.index,
      cargo:taken && item?(enclosed(m)?'已退回行囊':'已在收信处使用'):'',waiting:!!m.waiting};
  }).reverse();
}

export function postalOrders({s,lit,entry,kit}:Context,book:Chapter) {
  if(!entry || !atPort(s) || !lit) return;
  const {letters,services}=s.travel,from=s.map.area.id;
  const {fee,seal}=kit.campaign.courier;
  for(const p of Object.values(s.company.members)) {
    if(!p.met || p.removed || p.joined || p.fallSeen || !p.stay || p.area===from) continue;
    const region=areaOf(s,p.area);
    if(!region) continue;
    const route=itinerary(region,p),name=memberLabel(p,s);
    if(!route) {
      book.lines.push(name+'的收信处没有已走过的通路，请先核对地门与来路。');
      continue;
    }
    const {post,id:service}=serviceLine(s,p.area),local=route.stops.length-1;
    const expected=s.ticks+post+local;
    const price='往返 '+fee+' 份魂。去程 '+post+' 段，另走 '+local+' 段到'+route.place+'。'+
      '预计 '+stamp(s,p.area,expected)+' 交给本人，'+stamp(s,from,expected+seal+local+post)+' 回到这里。';
    const send=(item?:Library['items'][number])=>{
      const label=(item?'给'+name+'寄一份'+item.name+'照亮房间':'给'+name+'写信');
      const detail=services[p.area]!.name+' · '+price+(item?
        '交到本人手里后照亮此屋 '+shineDuration(item)+' 段。原灯仍亮或投递未成会退回。':'未遇到本人会原件退回。');
      book.add('letter/'+p.area+'/'+p.id+(item?'/'+item.id:''),label,detail,words=>{
        if(item && !s.charges[item.id]) return {reason:'empty'};
        if(!consume(s,fee)) return {reason:'insufficient'};
        if(item) s.charges[item.id]!--;
        const id=address(s.seed,'letter/'+letters.length);
        letters.push({id,from,to:p.area,who:p.id,name,words,sent:s.ticks,service,fee,post,seal,place:route.place,
          scans:[{at:s.ticks,index:0,phase:'out'}],
          stops:route.stops,index:0,phase:'out',due:s.ticks+post,...(item?{item:item.id}:{})});
        witnessCounter(s,'我在'+services[from]!.name+'看到旅人寄出了一封封好的信。');
        return {text:label+'。第 '+letters.length+' 封已寄出。'+detail};
      },'给留守者的信，可只请对方报平安');
    };
    send();
    if(route.room) for(const item of kit.items) if(shineDuration(item) && s.charges[item.id]) send(item);
  }
  for(const [i,m] of letters.entries()) {
    if(m.phase!=='ready' || m.from!==from) continue;
    const cargo=enclosed(m),item=cargo?kit.items.find(it=>it.id===cargo)!:null;
    book.add('collect/'+m.id,'领取第 '+(i+1)+' 封回邮 · '+m.name,
      m.place+'。'+(item?'内有退回的'+item.name+'一份，行囊需要留出空位。':'在柜台拆信。'),()=>{
        if(item && s.charges[item.id]!>=item.charges) return {reason:'full'};
        if(item) s.charges[item.id]!++;
        m.taken=s.ticks;m.phase='taken';scan(m,s.ticks);
        witnessCounter(s,'我在'+services[from]!.name+'看到旅人领了一封回邮。');
        return {text:'领到第 '+(i+1)+' 封回邮。'+(item?item.name+'已退回行囊。':'')+'在「邮路」里可以翻阅。'};
      });
  }
}
