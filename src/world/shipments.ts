import { add } from '../souls.ts';
import { address } from './map.ts';
import { areaOf, completedTrip, localTime, serviceLine, stamp, witnessCounter } from './travel.ts';
import { mealReserve } from './watch.ts';
import type { Chapter, Context } from './decisions.ts';
import type { State } from './simulation.ts';
import type { Library } from './library.ts';

// 每班单独封车。交接保留该刻的仓库变化，档案不从后来的人口、运价或结余倒推。
type Receipt={site:string;before:number;after:number};
type Load={
  id:string;service:string;sent:number;due:number;mode:string;amount:number;fee:number;reserve:number;
  origin:Receipt;received?:number;destination?:Receipt;
};
type Rate=Library['campaign']['shipments'][number];
export type Shipment={
  id:string;from:string;to:string;rate:Rate;loads:Load[];ticket:string;
  checked:number;skipped:number;missing:number;cancelled?:number;
};

import { depthMods } from './depth-bus.ts';
import { worldRegistry } from './components.ts';
const more=(run:Shipment)=>run.cancelled===undefined && run.loads.length<run.rate.count;
const waiting=(load:Load)=>load.received===undefined;
const unfinished=(run:Shipment)=>more(run) || run.loads.some(waiting);
const need=(run:Rate)=>run.amount+run.fee;
const gap=(s:State,kit:Library,from:string,rate:Rate)=>
  Math.max(0,need(rate)+mealReserve(s,kit,from)-s.society.areas[from]!.stock);

// 只在封车时取一次现行线路。换线只改以后尚未扣款的班次。
function send(s:State,kit:Library,run:Shipment) {
  run.checked=s.ticks;
  run.missing=gap(s,kit,run.from,run.rate);
  if(run.missing) {run.skipped++;return;}
  const from=s.society.areas[run.from]!;
  const before=from.stock,cost=need(run.rate);
  const site=run.loads[0]?.origin.site??s.at;
  const reserve=mealReserve(s,kit,run.from);
  from.stock=add(from.stock,-cost);
  from.expenses=add(from.expenses,cost);
  from.outbound=add(from.outbound,cost);
  const service=serviceLine(s,run.to,run.from);
  const id=address(run.id,'load/'+run.loads.length);
  from.sentLoads.push(id);
  run.loads.push({id,service:service.id,sent:s.ticks,
    due:s.ticks+service.post,mode:service.name,amount:run.rate.amount,fee:run.rate.fee,reserve,
    origin:{site,before,after:from.stock}});
}

// 同一段抵达的货先全部入仓，再结各地的餐费和灯油。承诺中的下一班不算现货。
export function unload(s:State) {
  for(const run of s.travel.shipments) for(const load of run.loads) {
    if(!waiting(load) || load.due>s.ticks) continue;
    const store=s.society.areas[run.to]!;
    const {amount}=load,before=store.stock;
    store.stock=add(store.stock,amount);
    store.deposited=add(store.deposited,amount);
    store.inbound=add(store.inbound,amount);
    store.receivedLoads.push(load.id);
    load.received=s.ticks;
    load.destination={site:areaOf(s,run.to)!.map.start,before,after:store.stock};
  }
}

// 自动发车等所有地区结账后再办，按订立顺序取用余款。缺口只记一次，下一清晨重试。
export function loadAtDawn(s:State,kit:Library) {
  for(const run of s.travel.shipments) {
    if(more(run) && run.checked<s.ticks && localTime(s,run.from).dawn) send(s,kit,run);
  }
}

export function shipmentOrders({s,kit}:Context,book:Chapter) {
  const from=s.map.area.id,runs=s.travel.shipments;
  for(const to of Object.keys(s.society.areas)) {
    if(to===from) continue;
    const name=s.travel.services[to]!.name;
    const active=runs.find(v=>v.from===from && v.to===to && unfinished(v));
    if(active) {
      if(more(active)) book.add('cancel/'+active.id,'停止向'+name+'续送',
        '已发出的照常运到。其余 '+(active.rate.count-active.loads.length)+' 班取消，不再支出。',()=>{
          active.cancelled=s.ticks;
          active.missing=0;
          return {text:'停止向'+name+'续送。已经封车的货还会按约抵达。'};
        });
      continue;
    }
    const ticket=completedTrip(s,from,to);
    if(!ticket) {
      book.lines.push('与'+name+'之间还没有直达票根。坐完两地间的一程，就可以从仓库发运物资。');
      continue;
    }
    const line=serviceLine(s,to);
    for(const base of kit.campaign.shipments) {
      const mods=depthMods(s.v2,worldRegistry(),'pc')
      const rate={...base,amount:Math.round(base.amount*(mods.freightMul??1))}
      const missing=gap(s,kit,from,rate);
      const info='每班运 '+rate.amount+' 份魂，运费 '+rate.fee+' 份。首班立即发出，预计'+name+'当地 '+
        stamp(s,to,s.ticks+line.post)+' 入仓。'+(rate.count>1?'以后每个本地清晨结账后续送一班，缺款就顺延。':'')+
        '本区仓库先留口粮 '+mealReserve(s,kit,from)+' 份。'+(missing?'还差 '+missing+' 份。':'');
      book.add('supply/'+to+'/'+rate.id,rate.name+'到'+name,info,()=>{
        if(missing) return {reason:'short_rations'};
        const run:Shipment={from,to,rate:{...rate},id:address(s.seed,'supply/'+runs.length),ticket:ticket.id,
          checked:s.ticks,skipped:0,missing:0,loads:[]};
        send(s,kit,run);
        runs.push(run);
        witnessCounter(s,'我在'+s.map.area.name+'看着第一班补给出发，给'+name+'送去 '+rate.amount+' 份魂。');
        return {text:'从本区仓库扣 '+need(rate)+' 份魂，首班交给'+line.name+'。'+info};
      });
    }
  }
}

// 出发地查发车单，收货地只能查已到的交接。第三地看不到两端的账本。
export function shippingDesk(s:State) {
  const area=s.map.area.id,names=s.travel.services;
  return s.travel.shipments.flatMap((run,i)=>{
    const origin=run.from===area;
    if(!origin && run.to!==area) return [];
    const transfers=run.loads.flatMap((l,n)=>{
      if(!origin && waiting(l)) return [];
      const when=stamp(s,run.to,l.received??l.due);
      const book=origin?l.origin:l.destination!;
      const detail=origin?'发运 '+l.amount+' 份，运费 '+l.fee+' 份，预留口粮 '+l.reserve+' 份':
        '收到 '+l.amount+' 份';
      const text='第 '+(n+1)+' 班 · '+l.mode+'，'+stamp(s,run.from,l.sent)+' 发出，'+
        (waiting(l)?'预计 '+when+' 到站':'已于 '+when+' 入仓')+'。'+
        areaOf(s,area)!.map.sites[book.site]!.name+' · '+detail+'，仓库 '+book.before+' → '+book.after+'。';
      return [{id:l.id,text}];
    });
    if(!transfers.length) return [];
    const label='第 '+(i+1)+' 单 · '+names[run.from]!.name+' → '+names[run.to]!.name;
    const sent=run.loads.length,delivered=run.loads.filter(l=>!waiting(l)).reduce((sum,l)=>sum+l.amount,0);
    const fees=run.loads.reduce((sum,l)=>sum+l.fee,0);
    const cost=fees+run.loads.reduce((sum,l)=>sum+l.amount,0);
    const note=origin?'已发 '+sent+' / '+run.rate.count+' 班，仓库共付 '+cost+' 份，含运费 '+fees+' 份。'+
      (run.cancelled!==undefined?stamp(s,area,run.cancelled)+' 已停止续送。':run.missing?
        stamp(s,area,run.checked)+' 发车还差 '+run.missing+' 份，等下个清晨再核对。':
        more(run)?'下个清晨继续。':'')+(run.skipped?'顺延过 '+run.skipped+' 次。':''):'';
    return [{id:run.id,label,loads:transfers.map(v=>v.text),loadIds:transfers.map(v=>v.id),note,received:delivered,amount:run.rate.amount,
      pending:origin && unfinished(run),cancel:origin && more(run)}];
  }).reverse();
}
