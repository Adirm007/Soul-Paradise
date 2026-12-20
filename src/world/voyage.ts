import { catalog, type Furniture } from '../furniture.ts';
import { address, pickFrom } from './map.ts';
import { interact } from './objects.ts';
import { atDeck } from './space.ts';
import { atPort, serviceLine, stamp, witnessCounter } from './travel.ts';
import { shineDuration } from './illumination.ts';
import type { Chapter, Context } from './decisions.ts';
import type { Library } from './library.ts';
import type { State } from './simulation.ts';

type Log={id:string;area:string;site:string;fleet:string;at:number};
type Sample={id:string;area:string;site:string;zone:string;on?:Furniture;sign?:string;place:string;mark:string;at:number};
type Crossing={
  id:string;area:string;site:string;expedition:string;aid:string;item?:string;sent:number;returns:number;due:number;
  service:string;post:number;returned?:number;arrived?:number;read?:number;change?:string;
};
export type Chart={
  id:string;record:string;origin:string;target:string;logs:Log[];
  sample?:Sample;compared?:{area:string;at:number;logs:string[];sample:string;finding:string};crossing?:Crossing;
};
type Location={area:string;site:string;zone:string;title:string};
export const warning='整片大陆由同一体夜王占据。已知的挑战者都在交锋的瞬间死亡。带回记录的是没有挑战它的人。其他能力仍然未知。';
const name=(s:State,area:string)=>s.travel.services[area]!.name;
const other=(chart:Chart,area:string)=>area===chart.origin?chart.target:chart.origin;
const member=(chart:Pick<Chart,'origin'|'target'>,area:string)=>chart.origin===area || chart.target===area;
const fleet=(kit:Library,log:Log)=>kit.campaign.fleets.find(v=>v.id===log.fleet)!;
const expedition=(kit:Library,run:Crossing)=>kit.campaign.expeditions.find(v=>v.id===run.expedition)!;
const label=(s:State,c:Chart)=>name(s,c.origin)+' ↔ '+name(s,c.target);
const place=(s:State,c:Chart)=>s.chronicle.complete.find(v=>v.id===c.record)!;
const effect=(aid:string,ticks:number)=>aid==='light'?'两地以后的班次全程有灯。':
  ticks>1?'两地以后的行程从 '+ticks+' 段缩短到 '+(ticks-1)+' 段。':'现有班次只需一段，保留航报备查。';

// 每条双向航线沿用第一次交回的路图。先读哪一头都能取到相同的船队记录。
function routes(s:State) {
  const seen=new Set<string>();
  return s.chronicle.complete.flatMap(v=>{
    const id=address(s.seed,'sea/'+[v.origin,v.target].sort().join('/'));
    if(seen.has(id)) return [];
    seen.add(id);
    return [{id,record:v.id,origin:v.origin,target:v.target}];
  });
}
function logAt(s:State,kit:Library,c:Chart,area:string):Log {
  const pick=pickFrom(c.id),list=kit.campaign.fleets;
  const first=pick(list);
  const entry=area===c.origin?first:pick(list.filter(v=>v.id!==first.id));
  return {id:address(c.id,'log/'+area),area,site:s.at,fleet:entry.id,at:s.ticks};
}

// 船队按封航时的班次送回记录，资料留在送行地。读到回报后才将实测的航路交给车船行。
export function returnLogs(s:State) {
  for(const c of s.chronicle.charts) {
    const r=c.crossing;
    if(!r || r.arrived!==undefined) continue;
    if(r.returned===undefined && r.returns<=s.ticks) r.returned=r.returns;
    if(r.due<=s.ticks) r.arrived=r.due;
  }
}

function samples({s,kit,entry,lit}:Context,book:Chapter,c:Chart) {
  const area=s.map.area.id;
  if(!lit || !member(c,area) || c.sample) return;
  const site=s.map.sites[s.at]!,deck=atDeck(site.space);
  if(!deck) return;
  const prefix='sea/mark/'+c.id+'/';
  const source=place(s,c);
  const record=source.name+' · '+fleet(kit,c.logs[0]!).object;
  if(entry && area===c.origin && source.site===s.at && s.troubles[s.at]?.traced) {
    book.add(prefix+'trail','用勘查过的路面校准比例',record+'。重测自己走过的一段路，保留当地的尺幅。需要半小时。',()=>({
      text:'按原地的脚印量了十步，把尺幅贴在漂来物的拓片旁。',ticks:1,
      afterTime:()=>{
        c.sample={id:address(c.id,'trail/'+s.at),area,site:s.at,zone:deck.id,place:site.name,mark:'按复查的路段量了十步。',at:s.ticks};
        witnessCounter(s,'我们在'+site.name+'量了十步，给漂来物的拓片作比尺。');
      },
    }));
  }
  for(const clue of deck.clues??[]) {
    const item=deck.layout.items.find(i=>i.id===clue.on);
    if(!item) continue;
    const on=item.id,mark=deck.examined?.[on];
    const sign=kit.signs.find(v=>v.id===clue.sign);
    if(!sign || !mark || !mark.startsWith(sign.text) || on==='chest' && !item.open) continue;
    const part=catalog[on].name;
    const id=address(c.id,[s.at,deck.id,on,clue.sign].join('/'));
    book.add(prefix+id,'取下'+part+'上记号的拓印',
      record+'。走到正面，把亲眼见过的记号拓在同一张纸上作比尺。需要半小时。',()=>{
        const touched=interact(s,site.space,kit,{type:'study',id:on});
        if(touched.reason!==undefined) return {reason:touched.reason};
        return {text:'把'+part+'的记号和漂来物的纹路并排拓了下来。',ticks:1,path:touched.path,
          afterTime:()=>{
            c.sample={id,area,site:s.at,zone:deck.id,on,sign:clue.sign,
              place:site.name+(deck.id==='entry'?'':' · '+deck.name)+' · '+part,mark,at:s.ticks};
            witnessCounter(s,'我看着旅人在'+deck.name+'拓下'+part+'上的记号，拿来跟漂来物比对。');
          }};
      });
  }
}

export function seaOrders(ctx:Context,book:Chapter) {
  const {s,kit,lit,entry}=ctx,h=s.chronicle,area=s.map.area.id;
  if(!h.complete.length || s.travel.road) return;
  const desk=entry && atPort(s) && lit;
  if(desk && !h.declined) {
    const unopened=routes(s).filter(v=>member(v,area) && !h.charts.some(c=>c.id===v.id));
    for(const [i,v] of unopened.entries()) {
      const first=!h.archive && i===0;
      const c:Chart={...v,logs:[]};
      book.add(first?'archive':'sea/open/'+v.id,first?'调阅远航记录':'调阅海图 · '+label(s,c),
        '凭「'+place(s,c).title+'」查本地船队的日志，领一件漂来物留样。需要半小时。',()=>({
          text:'抄下'+name(s,area)+'的船队记录，把漂来物收进手记。'+warning,ticks:1,
          afterTime:()=>{
            const log=logAt(s,kit,c,area);
            c.logs.push(log);h.charts.push(c);h.archive=true;
            witnessCounter(s,'在'+name(s,area)+'的柜台，我看着旅人领走了'+fleet(kit,log).object+'。');
          },
        }));
    }
  }
  if(h.declined) book.lines.push('你已谢绝远航。'+(h.archive?'抄过的海图和记录仍在。':'其他旅程照常。'));
  for(const c of h.charts) {
    const prefix='sea/',title=label(s,c),run=c.crossing;
    if(run) {
      if(desk && area===run.area && run.arrived!==undefined && run.read===undefined) {
        book.add(prefix+'read/'+c.id,'取回航报 · '+title,'回报已送到当初的送行地。看过后交给两地的车船行。',()=>{
          const line=serviceLine(s,other(c,area));
          run.change=effect(run.aid,line.ticks);
          run.read=s.ticks;
          witnessCounter(s,'我在'+name(s,area)+'看到旅人把航报交给车船行。'+run.change);
          return {text:expedition(kit,run).report+run.change};
        });
      }
      continue;
    }
    if(h.declined) continue;
    samples(ctx,book,c);
    if(!desk || !member(c,area)) continue;
    if(!c.logs.some(v=>v.area===area)) {
      book.add(prefix+'log/'+c.id,'查对另一支船队的日志',title+'。在当地抄下原件，需要半小时。',()=>({
        ticks:1,text:'补上了'+name(s,area)+'的船队日志。',afterTime:()=>{
          const log=logAt(s,kit,c,area);
          c.logs.push(log);
          witnessCounter(s,'我在'+name(s,area)+'见到旅人抄下'+fleet(kit,log).name+'的航海日志。');
        },
      }));
    } else if(c.logs.length===2 && c.sample && !c.compared) {
      const sample=c.sample,finding=fleet(kit,c.logs[0]!).finding;
      book.add(prefix+'compare/'+c.id,'校核海图 · '+title,
        '按'+sample.place+'留下的比尺，将漂来物和两份图记摆在一起。需要半小时。',()=>({
          ticks:1,text:finding+'无法据此判断登岸后的情形。',
          afterTime:()=>{
            c.compared={area,at:s.ticks,logs:c.logs.map(v=>v.id),sample:sample.id,finding};
            witnessCounter(s,'我在'+name(s,area)+'看过旅人摆在一起的两张海图。'+finding);
          },
        }));
    } else if(c.compared) {
      const line=serviceLine(s,other(c,area));
      for(const spec of kit.campaign.expeditions) {
        const lamp=spec.aid==='light';
        if(lamp && line.lit) continue;
        const items=lamp?kit.items.filter(i=>shineDuration(i) && s.charges[i.id]):[undefined];
        const returns=s.ticks+spec.ticks,due=returns+line.post;
        const result=effect(spec.aid,line.ticks);
        for(const item of items) book.add(prefix+'send/'+c.id+'/'+spec.id+(item?'/'+item.id:''),
          spec.name+(item?' · '+item.name:''),
          title+'。'+(item?'交出一份'+item.name+'。':'')+'你留在岸上。预计当地 '+stamp(s,area,due)+' 在这里领航报。拆阅后，'+result,()=>{
            if(item && !s.charges[item.id]) return {reason:'empty'};
            if(item) s.charges[item.id]!--;
            c.crossing={id:address(c.id,'sailing/'+spec.id),area,site:s.at,expedition:spec.id,aid:spec.aid,sent:s.ticks,
              returns,due,service:line.id,post:line.post,...(item?{item:item.id}:{})};
            witnessCounter(s,'我和旅人在'+name(s,area)+'送行。'+spec.departure);
            return {text:spec.departure+'约在'+name(s,area)+'取回这次的航报。'};
          });
      }
    }
  }
  if(desk && !h.declined) book.add('stay',h.archive?'只保留海图':'谢绝远航',
    '不再调阅海图或给船队送行。已出发的船仍会带回记录。其他旅程照常。',()=>{
    h.declined=true;h.decline={area,at:s.ticks};
    return {text:(h.archive?'把海图夹回手记，':'')+'谢绝后续远航。其他旅程照常。'};
  });
}

// 手记只交付查过的原件、到场留下的比尺和亲自拆阅的回报。导航地址来自已交回的调查。
export function seaJournal(s:State,kit:Library) {
  const h=s.chronicle;
  if(!h.complete.length) return null;
  const files=h.charts.map(c=>{
    const info=place(s,c),sample=c.sample,first=fleet(kit,c.logs[0]!),run=c.crossing;
    const notes=c.logs.map(log=>{
      const f=fleet(kit,log);
      return name(s,log.area)+' · '+stamp(s,log.area,log.at)+' · '+f.name+'。'+f.log;
    });
    notes.push('漂来物 · '+first.object+'。'+first.mark);
    if(sample) notes.push('现场比尺 · '+sample.place+' · '+stamp(s,sample.area,sample.at)+'。'+sample.mark);
    if(c.compared) notes.push('校核于'+name(s,c.compared.area)+' · '+stamp(s,c.compared.area,c.compared.at)+'。'+c.compared.finding);
    if(run) {
      const spec=expedition(kit,run);
      notes.push('送行于'+name(s,run.area)+' · '+stamp(s,run.area,run.sent)+'。'+spec.departure+
        (run.item?'交出一份'+kit.items.find(v=>v.id===run.item)!.name+'。':''));
      if(run.read!==undefined) {
        const post=kit.campaign.journeys.find(v=>v.id===run.service)!;
        notes.push('船队于 '+stamp(s,run.area,run.returned!)+' 返航。航报交给'+post.name+'，走了 '+run.post+' 段，'+
          stamp(s,run.area,run.arrived!)+' 送到，'+stamp(s,run.area,run.read)+' 拆阅。'+spec.report+run.change);
        const firstRide=s.travel.tickets.findIndex(t=>t.report?.id===run.id);
        if(firstRide>=0) {
          const ticket=s.travel.tickets[firstRide]!;
          notes.push('采用航报的票根 · 第 '+(firstRide+1)+' 程。'+stamp(s,ticket.from,ticket.start)+' 从'+
            name(s,ticket.from)+'乘'+ticket.vehicle+'出发，'+(run.aid==='light'?'按约点灯。':'原定全程 '+ticket.total+' 段。'));
        }
      }
    }
    const goals:Location[]=[];
    const counter=(area:string,title:string)=>goals.push({area,site:'',zone:'entry',title});
    const next:string[]=[];
    if(run) {
      if(run.read===undefined) {
        next.push((run.arrived===undefined?'预计':'已于')+name(s,run.area)+'当地 '+stamp(s,run.area,run.arrived??run.due)+
          (run.arrived===undefined?' 送回航报。':' 送到。回柜台拆阅。'));
        counter(run.area,'取航报');
      } else next.push('两地都已收到航报。');
    } else if(!h.declined) {
      if(c.logs.length===1) counter(other(c,c.logs[0]!.area),'查另一份日志');
      if(!sample) {
        next.push('在两地细看带记号的物件，开盖后再拓印。也可以回'+info.name+'勘查路况，量一段路作比尺。');
        goals.push({area:c.origin,site:info.site,zone:'entry',title:'复勘旧路'});
      }
      if(sample && c.logs.length===2) {
        const local=s.map.area.id;
        counter(member(c,local)?local:c.origin,c.compared?'给船队送行':'校核海图');
        next.push(c.compared?'你可以只做研究。愿意送行时，带上复图或给缺灯的线路备一份照明物资。':'到两端任一柜台，在亮处校核。');
      }
    }
    return {id:c.id,title:label(s,c),source:info.title+' · '+info.name,notes,next,goals,
      logs:c.logs.length,sampled:!!sample,compared:!!c.compared,report:run?.read!==undefined};
  });
  const unopened=h.declined?[]:routes(s).filter(v=>!h.charts.some(c=>c.id===v.id)).map(v=>({
    id:v.id,area:member(v,s.map.area.id)?s.map.area.id:v.origin,
    title:'调阅远航记录 · '+name(s,v.origin)+' ↔ '+name(s,v.target),
  }));
  return {warning:h.archive?warning:'',declined:h.declined,
    declinedAt:h.decline?name(s,h.decline.area)+' · '+stamp(s,h.decline.area,h.decline.at):'',files,unopened};
}
