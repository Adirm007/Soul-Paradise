import {climbing,spanName,type Access} from './passage.ts';
import {address,completeZones,pickFrom,roomName,stockRoomName} from './map.ts';
import {catalog,type Furniture} from '../furniture.ts';
import {visitRoom} from './events.ts';
import {fields} from './planning.ts';
import {roomFits} from './doors.ts';
import {sceneRef} from './scene.ts';
import {roomRoutes,type RoomAddress} from './wayfinding.ts';
import type {Library} from './library.ts';
import type {State} from './simulation.ts';
import {attachRoom,atDeck,sameName,shortcut,spatial,validZones,wayName,type Zone} from './space.ts';

type RoomIdea=Pick<Zone,'name'|'style'|'way'|'access'|'layout'> & {
  purpose?:string;
  clue?:{on:Furniture;sign:string};
  event?:{motive:string;speaker:'here'|'there'};
};
export type Annex={type:'annex';from:string;zone:string;idea:RoomIdea};
export type Shortcut={type:'shortcut';from:string;zone:string;to:string;access?:Access};
type Plan={action?:Annex;reason?:string;existing?:RoomAddress;fallback:boolean};

// 用途允许说明和标点，建议的门牌仍须能直接提交。用整套可选名称避让程序生成的屋子，
// 这样建议名不会因隔壁藏着一间未发现的房而改变。
export function roomKinds(kit:Library,known:RoomAddress[],generated:boolean) {
  const used=new Set(known.map(r=>sameName(r.name)));
  if (generated) for (const r of kit.rooms) for (let n=1;n<=Math.max(10,known.length+2);n++)
    used.add(sameName(stockRoomName(r.name,n)));
  return kit.rooms.map(({name,levels,styles})=>{
    const suggestion=roomName((generated?'新':'')+stockRoomName(name),used);
    return {name,levels,styles,suggestion};
  });
}

// 资料中可有多种同用途的布置，只有方向、样式和指定实物都合适的才可采用。
function roomSpec(kit:Library,purpose:unknown,way:unknown,style:unknown,on?:Furniture) {
  const level=way==='up'||way==='down'?way:'side';
  return kit.rooms.find(r=>r.name===purpose && r.levels.includes(level) && r.styles.some(s=>s===style) &&
    (!on || r.furniture.includes(on)));
}

export function validRoom(input:unknown,kit:Library):input is RoomIdea {
  if (!fields(input,['name','way','style','layout','access','purpose','clue','event'])) return false;
  const {clue,event,purpose,...building}=input;
  return validZones([{...building,id:'room',from:'entry'}]) &&
    (purpose===undefined || !building.layout && !!roomSpec(kit,purpose,building.way,building.style)) &&
    (clue===undefined || fields(clue,['on','sign']) && typeof clue.on==='string' && clue.on!=='bowl' &&
      Object.hasOwn(catalog,clue.on) && kit.signs.some(g=>g.id===clue.sign)) &&
    (event===undefined || !!clue && fields(event,['motive','speaker']) &&
      (event.speaker==='here' || event.speaker==='there') && kit.errands.some(e=>e.id===event.motive));
}

export function describeRoom(here:string,{idea}:Annex,kit:Library) {
  const {name,clue,event}=idea;
  const material=idea.style==='stone'?'石室':idea.style==='timber'?'木屋':'露台';
  const rows=[(idea.purpose?idea.purpose+' · ':'')+material+'。确认后仍留在'+here+'。'];
  if (event && clue) {
    const work=kit.errands.find(e=>e.id===event.motive)!;
    rows.push('拟在'+(event.speaker==='here'?here:name)+'遇到一位'+work.role+'。见面后可以再决定是否接下委托。',
      '细看'+name+'的'+catalog[clue.on].name+'上的记号，或当面交一份能提供「'+work.need+'」的物品。报酬 '+work.reward+' 份魂。');
  } else if (clue) rows.push('新房间里有可以细看的记号。');
  return rows;
}

// 只向旧楼补一个邻接楼面。新编号、起点与实际踏面都由本地提供。
function draft(s:State,kit:Library,a:Annex) {
  const site=s.map.sites[s.at]!,space=site.space,deck=atDeck(space);
  if (!deck || !site.settled || deck.style==='town' || a.from!==s.at || a.zone!==deck.id)
    return {reason:'invalid_target'};
  const {idea}=a;
  const id=address(s.at,JSON.stringify([deck.id,idea.way,idea.name]));
  if (space.decks.some(d=>d.id===id || sameName(d.name)===sameName(idea.name))) return {reason:'known'};
  const {clue,event,purpose,...building}=idea;
  const spec=purpose && roomSpec(kit,purpose,building.way,building.style,clue?.on);
  if (purpose && !spec) return {reason:'invalid_target'};
  const zone=completeZones(kit,id,[{...building,id,from:deck.id,
    ...(spec?{layout:{furniture:spec.furniture as Furniture[],rules:[]}}:{}),
    ...(clue?{clues:[{...clue,leads:deck.id}]}:{})}])[0]!;
  if (clue && !zone.layout!.furniture.includes(clue.on)) return {reason:'invalid_target'};
  // 候选房间可能越过本区段，在另一街坊占去已成立的楼面。逐个试落梯侧，旧楼原地保留。
  const next=attachRoom(space,id,zone,candidate=>roomFits(s.map,site,candidate));
  if (!next) return {reason:'blocked_layout'};
  if (purpose) next.decks.at(-1)!.purpose=purpose;
  let job;
  if (event && clue) {
    const speaker=event.speaker==='here'?deck.id:id;
    // 只有这次约见的楼面会新增人物，其余旧楼面仍沿用原记录。
    if (speaker===deck.id) next.decks[next.decks.indexOf(deck)]=structuredClone(deck);
    job=visitRoom(s,kit,next,{speaker,zone:id,on:clue.on,motive:event.motive});
    if (!job || !roomFits(s.map,site,next)) return {reason:'invalid_event'};
  }
  const link=next.links.at(-1)!;
  const via=link.access?wayName[link.side]+'走到'+spanName[link.access]+'，':'';
  const verb=link.access==='ladder'?climbing(idea.way):wayName[idea.way];
  return {space:next,job,text:'从'+deck.name+via+verb+'可以到'+idea.name+'。'};
}

export function attach(s:State,kit:Library,a:Annex) {
  const built=draft(s,kit,a);
  if (!built.space) return {reason:built.reason};
  s.map.sites[s.at]!.space=built.space;
  if (built.job) s.jobs[s.at]=built.job;
  return {text:built.text};
}

// 选项与确认按同一份实际门址和梯段验算。沿室外露台向邻段加近路也要保留对侧退路。
function checkedShortcut(s:State,to:string,access?:Access) {
  const site=s.map.sites[s.at]!;
  const built=shortcut(site.space,to,site.id,access);
  if (built && roomFits(s.map,site,built.next)) return built;
}

export function shortcuts(s:State,lit:boolean) {
  const site=s.map.sites[s.at]!,from=atDeck(site.space);
  if (!lit || !s.hp || !site.settled || !from) return [];
  return site.space.decks.flatMap(({name,id})=>{
    const route=checkedShortcut(s,id);
    if (!route) return [];
    const {link:{way,side},legs}=route;
    const action:Shortcut={type:'shortcut',from:s.at,zone:from.id,to:id};
    const label='从'+from.name+'找通往'+name+'的近路';
    const alternatives=way==='up'||way==='down'?(['ladder','straight'] as const).flatMap(access=>{
      if (!checkedShortcut(s,id,access)) return [];
      return [{action:{...action,access},label:label+' · '+spanName[access]}];
    }):[];
    return [{action,label,name,way,side,legs,alternatives}];
  });
}

export function connectRooms(s:State,a:Shortcut) {
  const site=s.map.sites[s.at]!,from=atDeck(site.space);
  if (!site.settled || a.from!==s.at || from?.id!==a.zone) return;
  const route=checkedShortcut(s,a.to,a.access);
  if (!route) return;
  const {way,side,access}=route.link;
  const name=site.space.decks.find(d=>d.id===a.to)!.name;
  const via=access?wayName[side]+'走到'+spanName[access]+'，'+(access==='ladder'?climbing(way):wayName[way]):wayName[way]+'穿过通廊';
  site.space=route.next;
  return '从'+from.name+via+'就能到'+name+'。';
}

export function planRoom(s:State,kit:Library,input:unknown,lit:boolean,local=false):Plan {
  if (!s.hp) return {reason:'fallen',fallback:false};
  const site=s.map.sites[s.at]!;
  const invalid={reason:'invalid_proposal',fallback:false};
  if (!input || typeof input!=='object' || !('name' in input) || typeof input.name!=='string') return invalid;
  const target=sameName(input.name);
  const existing=roomRoutes(site,spatial(site.space,lit),lit,sceneRef(s)).find(d=>sameName(d.name)===target);
  if (Object.keys(input).length===1) return existing?{existing,fallback:false}:{reason:'unknown_place',fallback:false};
  const auto=local && 'event' in input && (input.event==='auto' || input.event==='clue')?input.event:null;
  const plain:Record<string,unknown>={...input};
  if (auto) delete plain.event;
  if (!validRoom(plain,kit) || auto && (plain.clue || !kit.signs.length)) return invalid;
  if (existing) return {existing,fallback:false};
  if (!lit) return {reason:'need_light',fallback:false};
  const deck=atDeck(site.space);
  if (!deck) return invalid;
  const source={type:'annex' as const,from:s.at,zone:deck.id};
  let idea=plain;
  if (auto) {
    // 离线先按用途试建，从确实排进去的家具中选一件。保存时只留下可重算的具体提案。
    const result=draft(s,kit,{...source,idea:plain});
    if (!result.space) return {reason:result.reason,fallback:false};
    const room=result.space.decks.at(-1)!;
    const pick=pickFrom(room.id+'/clue');
    const clue={on:pick(room.layout.items).id,sign:pick(kit.signs).id};
    const event=auto==='auto' && kit.errands.length?{motive:pick(kit.errands).id,speaker:'here' as const}:null;
    idea={...plain,clue,...(event?{event}:{})};
  }
  const action:Annex={...source,idea};
  const result=draft(s,kit,action);
  if (result.reason==='invalid_event') {
    const {event:_,...retained}=idea;
    const fallback={...source,idea:retained};
    if (draft(s,kit,fallback).space) return {action:fallback,fallback:true,reason:result.reason};
    return {reason:'blocked_layout',fallback:false};
  }
  return result.reason?{reason:result.reason,fallback:false}:{action,fallback:false};
}

import type { Atlas, Journal } from './cities/types.ts'
import { block, invariant } from './cities/types.ts'
import { digest, settlementData, shopAt } from './cities/settlement.ts'
import { cityFronts } from './doors.ts'
import { validName } from './planning.ts'

import { hookIdForBuilding, primaryRoomId } from './contracts.ts'
import type { DistrictLayout, Lot, V3 } from './space3d/types.ts'
import { compileDistrict } from './space3d/compile.ts'
import { elevationAt, lerp2, onSurface, overlap, planar } from './space3d/polygon.ts'
import { lotAt } from './space3d/connection.ts'

// 优先启用既存街屋，空地新建时从可走面的边缘向外生长，保留已有门位和梯口。
export function addShopLot(d:DistrictLayout,id:string,saved?:Lot):DistrictLayout{
  const append=(lot:Lot,old?:Lot)=>({...d,lots:[...d.lots.filter(l=>l!==old),lot]})
  if(saved)return append(saved,d.lots.find(l=>l.owner.includes('.infill.')&&overlap(l.footprint,saved.footprint)))
  function offer(threshold:V3,yaw:number,old?:Lot){
    const dx=Math.sin(yaw),dz=Math.cos(yaw)
    const outside={x:threshold.x+dx*1.1,z:threshold.z+dz*1.1,y:threshold.y}
    const s=d.surfaces.find(s=>onSurface(s,outside)&&Math.abs(elevationAt(s,outside)-outside.y)<.45)
    if(!s||d.lots.some(l=>l!==old&&lotAt(l,outside,.3)))return
    outside.y=elevationAt(s,outside)
    const offset=(w:number,z:number)=>({x:threshold.x+w*dz-z*dx,z:threshold.z-w*dx-z*dz})
    const footprint=old?.footprint??[offset(-2,0),offset(2,0),offset(2,4),offset(-2,4)]
    if(d.lots.some(l=>l!==old&&Math.abs(l.base.y-threshold.y)<3&&overlap(footprint,l.footprint)))return
    const lot:Lot={...old,owner:id,footprint,yaw,hookId:hookIdForBuilding(id),base:old?.base??{y:outside.y,plinth:.4},
      facade:old?.facade??{edge:0,bays:[]},stories:old?.stories||2,roof:old?.roof??'gable',
      door:{threshold,outside,facing:yaw,surface:s.id,room:primaryRoomId(id)}}
    const next=append(lot,old)
    try{compileDistrict(next);return next}catch{return}
  }
  for(const l of d.lots){
    if(!l.owner.includes('.infill.')||l.subHooks?.length)continue
    const a=l.footprint[l.facade.edge]!,b=l.footprint[(l.facade.edge+1)%l.footprint.length]!
    if(!a||!b)continue
    for(const t of [.5,.35,.65]){
      const next=offer({...lerp2(a,b,t),y:l.base.y},l.yaw,l)
      if(next)return next
    }
  }
  for(const s of d.surfaces)for(const [i,a] of s.outline.entries()){
    const b=s.outline[(i+1)%s.outline.length]!,length=planar(a,b)
    if(length<4||s.edge[i]?.kind==='water')continue
    for(let j=2;j<=length-2;j+=2)for(const sign of [1,-1]){
      const p=lerp2(a,b,j/length)
      const next=offer({...p,y:elevationAt(s,p)},Math.atan2((a.z-b.z)*sign,(b.x-a.x)*sign))
      if(next)return next
    }
  }
  throw Error('现有街屋与临街空地已用尽，请先增辟街口。')
}
export function annexShop(journal:Journal,city:Atlas,name:unknown,template:unknown) {
  const district=block(city,journal.visit!.district)
  const p=settlementData.prototypes.find(t=>t.id===template)
  invariant(p&&validName(name),'新店需要具名门牌与已登记的设施类型。')
  invariant(!district.neck&&!city.buildings.some(b=>sameName(b.name)===sameName(name)),
    '此处须保持河道通畅，店名也需与其他门牌区分。')
  const id='gen.b.'+digest(district.id+'/'+name)
  const shop={...shopAt(p,id,district.id,name),addition:true}
  const base=city.compiledV4?.districts[district.id]
  if(base){
    const lotV4=addShopLot(base.layout,id).lots.at(-1)!
    const delta=journal.changes[city.id]??={streets:[],shops:[]}
    delta.shops.push({...shop,lotV4})
    return id
  }
  cityFronts({...city,buildings:[...city.buildings,shop]},district)
  ;(journal.changes[city.id]??={streets:[],shops:[]}).shops.push(shop)
  return id
}
