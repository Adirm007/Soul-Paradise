import { routeTo } from '../roads.ts';
import { catalog } from '../furniture.ts';
import type { Library } from './library.ts';
import type { Site } from './map.ts';
import { routeFor, routesFrom, sceneOf, sceneRef, type Motion, type PassageEnd } from './scene.ts';
import { visibleEnds } from './scene-space.ts';
import { knownAddresses, type StreetAddress } from './town.ts';
import { crossingIndex, deckGraph, nextConnection, wayName, type spatial } from './space.ts';
import type { progress } from './events.ts';
import type { State, Action } from './simulation.ts';
import type { Mailbag } from './courier.ts';
import { areaOf, journeyCost, locations, serviceLine, spendingLimit } from './travel.ts';

type View=ReturnType<typeof spatial>;
type Destination={area:string;site:string;zone:string;crossing?:string};
export type Guide={here:boolean;label:string;step:{label:string;action:Action}|null};

// 留守地和结缘地都按当时的地区、街道、楼面寻路。一次只交给玩家能在脚下执行的那一步。
export function reunion(s:State,kit:Library,view:View,lit:boolean,dest:Destination,title:string,routes?:Address[]):Guide|null {
  const area=areaOf(s,dest.area),service=s.travel.services[dest.area];
  if(!service) return null;
  // 未到过的目的地只知道班次和柜台。先不生成那里的街道、居民或房间。
  const counter=dest.site==='';
  const goalSite=counter?area?.map.start:dest.site;
  const site=goalSite && area?.map.sites[goalSite];
  const deck=site && site.space.decks.find(d=>d.id===dest.zone);
  if(!counter && (!area || !site || !area.visited.includes(dest.site))) return null;
  const uncertain=site && site.kind==='wild' && (!deck || !site.space.seen.includes(dest.zone));
  if(!counter && !uncertain && (!site || !deck || !site.space.seen.includes(dest.zone))) return null;
  const place=site && uncertain?site.name+' · 已知边界':site && deck?site.name+(dest.crossing?' · 半途':dest.zone==='entry'?'':' · '+deck.name):'交接柜台';
  const label=title+' · '+service.name+' · '+place;
  const wait=(why:string,here=false):Guide=>({here,label:label+'，'+why,step:null});
  const next=(what:string,action:Action):Guide=>({here:false,label,step:{label:what,
    action:action.type==='walk' && s.map.sites[s.at]?.kind==='wild'?{...action,at:sceneRef(s)}:action}});
  if(!s.hp || s.troubles[s.at]?.foe?.phase==='active') return null;
  const r=s.travel.road;
  if(r) {
    // 第三地要先换车。改向会动用下一餐时，只指往仍有预留的终点。
    const change=dest.area!==r.from && dest.area!==r.to;
    const requested=change?r.back:dest.area===r.from;
    const canGo=(back:boolean)=>!spendingLimit(s,kit,0,journeyCost(s,kit,back?r.passed:r.route.ticks-r.passed));
    const back=canGo(requested)?requested:r.back;
    if(!canGo(back)) return wait('不够支付途中三餐');
    const via=s.travel.services[back?r.from:r.to]!.name;
    const step=back?'往回一段':'前进一段';
    const why=change?'，先到'+via+'换车':back!==requested?'，改向会动用餐费，先到'+via:'';
    return next(step+why,{type:'choose',id:back?'travel/back':'travel/on'});
  }
  const local=dest.area===s.map.area.id,goal=local?goalSite!:s.map.start;
  const current=s.map.sites[s.at]!,{space}=current;
  if(goal===s.at && local && uncertain) return wait('已经到达这片野地，先核对眼前的通路');
  const target=goal===s.at && local?dest.zone:'entry';
  const crossing=goal===s.at && local?dest.crossing:undefined;
  if(crossing) {
    if(view.foot.key===crossing) return wait('就在这里',true);
    const edge=space.links.find(l=>crossingIndex(l,crossing)>=0);
    if(edge && view.deck && (view.deck.id===edge.from || view.deck.id===edge.to) && edge.closed) {
      if(!lit) return wait('先照亮脚下，核对地门');
      const to=view.deck.id===edge.from?edge.to:edge.from;
      return next('拉开通往'+title+'的地门',{type:'hatch',from:s.at,zone:view.deck.id,to,open:true});
    }
    if(view.tiles.some(t=>t.key===crossing)) return next(title==='结缘地'?'回到结缘时停留的位置':'走到残魂留下的位置',{type:'walk',to:crossing});
    if(edge && (view.deck?.id===edge.from || view.deck?.id===edge.to || crossingIndex(edge,view.foot.key)>=0) && !lit)
      return wait('先点灯看清中途的落脚点');
  }
  if(view.deck?.id!==target) {
    const known=(id:string)=>space.seen.includes(id);
    // 优先走通路。无可用路径时只提示眼前的一扇地门，绝不隔空开门。
    for(const closed of [false,true]) {
      const graph=deckGraph(space,closed);
      const from=view.deck?.id;
      const route=from?routeTo(graph,from,k=>k===target,known):
        routeTo(graph,target,k=>view.connections.some(c=>c.toDeck===k),known);
      if(!route) continue;
      const to=from?route[0]:route.at(-1)??target;
      const step=view.connections.find(c=>c.toDeck===to);
      if(step) return next(step.verb+'到'+step.name,{type:'walk',to:step.to});
      const door=view.hatches.find(h=>h.to===to && !h.open);
      if(from && door) return next('拉开通往'+door.name+'的地门',{type:'hatch',from:s.at,zone:from,to:door.to,open:true});
    }
    return wait(lit?'先核对这层的来路':'先点灯核对通路和地门');
  }
  if(goal!==s.at) {
    const rows=routes??returnRoutes(s,new Set(s.visited),view,visibleEnds(s.map,s.at,lit,s.visited),lit);
    const first=rows.find(r=>r.id===goal && r.step)?.step;
    return first?next(first.label,first.action):wait('先核对沿途的出口');
  }
  if(local) return wait(lit?'就在这里':'已到约定的位置，先点灯看清现场',true);
  const line=serviceLine(s,dest.area);
  const meal=journeyCost(s,kit,line.ticks);
  if(spendingLimit(s,kit,line.fare,meal)) return wait('先备足车费和途中三餐，共 '+(line.fare+meal)+' 份魂');
  return next('乘'+line.name+'去'+service.name+' · 票价 '+line.fare+' 份魂',{type:'choose',id:'travel/depart/'+dest.area});
}

export function counterGuide(s:State,kit:Library,view:View,lit:boolean,area:string,title:string,routes?:Address[]) {
  return reunion(s,kit,view,lit,{area,site:'',zone:'entry'},title,routes);
}

// 退路不通时，只按信封上的原路找障碍。近路能让旅人赶到任意一端，但不能替原邮件重写记录。
export function postGuide(s:State,kit:Library,view:View,lit:boolean,m:Mailbag,routes?:Address[]):Guide|null {
  if(m.phase==='ready') return counterGuide(s,kit,view,lit,m.from,'领回邮',routes);
  if(!m.waiting || m.phase!=='back' || !s.hp) return null;
  const a=m.stops[m.index]!,b=m.stops[m.index-1]!;
  const guide=reunion(s,kit,view,lit,{area:m.to,...b},'回邮受阻处',routes);
  if(!guide || s.travel.road || s.map.area.id!==m.to || s.at!==b.site || !view.deck) return guide;
  const stop=(detail:string):Guide=>({label:'回邮受阻处 · '+detail,step:null,here:true});
  if(a.site!==b.site) {
    if(view.deck.id!=='entry') return guide;
    if(!lit) return stop('先点灯确认路况');
    const edge=routeFor(s.map,b.site,a.site,a.via)?.route;
    if(!edge?.open || edge.locked) return stop('信封所记的出口还不能通行');
    const foe=s.troubles[s.at]?.foe;
    return stop(foe && !s.map.sites[s.at]!.settled && !['won','peace'].includes(foe.phase)?
      '让这里的生物平静下来，送信人才能通过':'通路已恢复，送信人会在下一段继续走');
  }
  if(view.deck.id!==a.zone && view.deck.id!==b.zone) return guide;
  if(!lit) return stop('先点灯核对地门');
  const next=view.deck.id===a.zone?b.zone:a.zone;
  const door=view.hatches.find(h=>h.to===next);
  if(door && !door.open) return {label:'回邮受阻处 · '+view.name,here:true,step:{
    label:'拉开通往'+door.name+'的地门',action:{type:'hatch',from:s.at,zone:view.deck.id,to:next,open:true}}};
  return stop('通路已恢复，送信人会在下一段继续走');
}
type Step={label:string;action:Motion};
export type Address=Pick<StreetAddress,'id'|'name'|'label'> & Partial<Pick<StreetAddress,'exit'|'street'|'side'>> &
  {address:string;visited:boolean;legs:number;step:Step|null};
export type RoomAddress={id:string;name:string;visited:boolean;here:boolean;step:Step|null};
type Deposit={
  id:string;name:string;part:string;on:string;here:boolean;
  step:{label:string;action:Motion|(Extract<Action,{type:'choose'}> & {to?:never})}|null;
  stock:{name:string;count:number}[];
};

export function errandStep(place:Site,view:View,job?:ReturnType<typeof progress>) {
  if (!job?.inside || job.paid) return null;
  const next=nextConnection(place.space,view,job.ready?job.inside.speaker:job.inside.zone);
  if (!next) return null;
  return {to:next.to,label:(job.ready?'回去交付':'去核对记号')+' · '+next.verb+'到'+next.name};
}

// 本楼的门牌按地址和楼面区分。已确认的新房可记住名字，但未走过的路仍需要照明。
export function roomRoutes(site:Site,view:View,lit:boolean,at:ReturnType<typeof sceneRef>):RoomAddress[] {
  const {space}=site;
  if (!site.settled || space.decks.length===1 && site.kind!=='room') return [];
  const known=new Set([...space.seen,...view.connections.map(c=>c.toDeck)]);
  // 整栋提案在确认时已逐间列名。自然生成的楼只记得在亮处看清过的门牌。
  // 摸黑到过的楼面仍能原路返回，不能从那里推断门后的房间。
  if (lit) {
    const observed=new Set(space.decks.filter(d=>d.observed).map(d=>d.id));
    for (const {from,to} of space.links) {
      if (site.added || observed.has(from)) known.add(to);
      if (observed.has(to)) known.add(from);
    }
  }
  return space.decks.filter(d=>d.added || known.has(d.id)).map(d=>{
    const next=nextConnection(space,view,d.id);
    const step:Step|null=next?{label:next.verb+'到'+next.name,action:{type:'walk',to:next.to,at}}:null;
    return {id:site.id+'#'+d.id,name:d.name,visited:space.seen.includes(d.id),here:d.id===view.deck?.id,step};
  });
}

// 只在见过的街段间寻路。目的门作为最后一段单独接入，不能从另一扇门抄进目标店铺。
// 即使两条路线在当前街段共用一步，也始终保留玩家选择的那扇门。
export function returnRoutes(s:State,seen:Set<string>,view:View,exits:PassageEnd[],lit:boolean) {
  const {map}=s,{sites}=map,here=sites[s.at]!;
  const inside=view.deck?.id!=='entry';
  const passage=inside && nextConnection(here.space,view,'entry');
  const canMove=s.hp>0 && s.troubles[s.at]?.foe?.phase!=='active';
  const at=sceneRef(s);
  const leave:Step|null=passage?{label:passage.verb+'到'+passage.name,
    action:{type:'walk',to:passage.to,at}}:null;
  const visible=new Set(exits.map(e=>e.route.id));
  const doors=knownAddresses(s,lit).filter(d=>sites[d.id]?.kind==='room' && map.routes[d.exit]?.kind==='door');
  const byExit=new Map(doors.map(d=>[d.exit,d]));
  const rows:Address[]=[];
  const paths=new Map<string,PassageEnd[]>([[s.at,[]]]);
  const usable=(e:PassageEnd)=>{
    const {route,from,to}=e;
    if(route.locked || !route.open && route.kind!=='door') return false;
    if(from.site===s.at && !inside && !visible.has(route.id)) return false;
    if(route.kind==='door') return byExit.has(route.id) || visible.has(route.id);
    const known=[from.site,to.site].some(id=>sceneOf(map,id).layout?.knownExits.includes(route.id) ||
      s.troubles[id]?.passages?.includes(route.id));
    return known || visible.has(route.id) || !!sites[to.site]?.added;
  };
  const push=(dest:Site,path:PassageEnd[],door?:StreetAddress)=>{
    const first=path[0]!;
    const name=sites[first.to.site]!.name;
    const step:Step|null=!canMove?null:inside?leave:{
      label:wayName[first.from.side]+'去'+(door && first.route.id===door.exit?door.label:name),
      action:{type:'go',to:first.to.site,exit:first.route.id,at},
    };
    const boundary=dest.kind==='wild' && !sceneOf(map,dest.id).layout;
    rows.push({id:dest.id,name:dest.name,label:dest.name+(boundary?' · 已知边界':''),...door,
      address:door?JSON.stringify([dest.id,door.exit]):dest.id,visited:seen.has(dest.id),legs:path.length,step});
  };
  for(const [via,path] of paths) {
    if(!seen.has(via)) continue;
    for(const end of routesFrom(map,via)) {
      const id=end.to.site,dest=sites[id]!;
      if(id===s.at || !usable(end)) continue;
      if(dest.kind==='room') {
        const door=byExit.get(end.route.id);
        if(door?.id===id) push(dest,[...path,end],door);
        continue;
      }
      if(paths.has(id) || !seen.has(id) && !dest.added) continue;
      const onward=[...path,end];
      paths.set(id,onward);
      push(dest,onward);
    }
  }
  return rows;
}

// 同层同类家具唯一。楼面释放后从寄存事实读，重新落位后只读本次布局里的真实余量。
export function deposits(s:State,kit:Library,view:View,routes:Address[]) {
  const records:Deposit[]=[];
  for(const region of locations(s)) for(const id of region.visited) {
    const site=region.map.sites[id]!,local=region.map.area.id===s.map.area.id;
    const rooms=region.troubles[id]?.absent?.rooms??site.space.decks.map(deck=>({
      zone:deck.id,name:deck.name,items:deck.layout.items.map(item=>({id:item.id,stock:deck.storage?.[item.id]})),
    }));
    for (const deck of rooms) for(const {id:on,stock:contents} of deck.items) {
      if (!contents) continue;
      const stock=kit.items.flatMap(i=>contents[i.id]?[{name:i.name,count:contents[i.id]!}]:[]);
      if (!stock.length) continue;
      const here=local && id===s.at && view.deck?.id===deck.zone;
      let step:Deposit['step']=null;
      if(!local) {
        const guide=counterGuide(s,kit,view,false,region.map.area.id,'回去取寄存物',routes);
        const action=guide?.step?.action;
        if(guide?.step && (action?.type==='choose' || action?.type==='go' || action?.type==='walk'))
          step={label:guide.step.label,action};
      } else if (id!==s.at) step=routes.find(r=>r.id===id && r.step)?.step??null;
      else if (s.hp && !here && site.space.seen.includes(deck.zone) && s.troubles[id]?.foe?.phase!=='active') {
        const next=nextConnection(site.space,view,deck.zone);
        if (next && site.space.seen.includes(next.toDeck))
          step={label:next.verb+'到'+next.name,action:{type:'walk',to:next.to,at:sceneRef(s)}};
      }
      const place=deck.zone==='entry'?site.name:site.name+' · '+deck.name;
      const name=local?place:region.map.area.name+' · '+place;
      records.push({id:[id,deck.zone,on].join('/'),name,part:catalog[on].name,on,stock,here,step});
    }
  }
  return records;
}
