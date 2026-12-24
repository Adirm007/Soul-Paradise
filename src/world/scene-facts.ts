import { catalog, type Furniture } from '../furniture.ts';
import { address, type Site } from './map.ts';
import { markSite, nature, trouble, type Trouble } from './events.ts';
import { furnish } from './interior.ts';
import { shelters } from './settlements.ts';
import { lostPlace, type Remains } from './expedition.ts';
import { spaceInteractions, validSpace } from './scene-space.ts';
import { board, crossingIndex, halfDepth, halfWidth, indoors, navigation, position, type Deck, type Point, type Space } from './space.ts';
import type { SceneWork } from './scene-transition.ts';
import type { Member } from './company.ts';

// 只记承诺和所有权。楼面编号表示用途，箱子按地点、用途、同层唯一物件号定位。
// 失去布局后没有坐标、可视范围或可供寻路的边。原有账簿仍是各自唯一的结算来源。
type Holding={id:Furniture;open?:boolean;stock?:Record<string,number>;examined?:string};
type RoomFact={
  zone:string;name:string;indoor:boolean;items:Holding[];addressed?:true;clues?:Deck['clues'];
  light?:{item:string;until:number;on?:Furniture};
};
export type DetachedFacts={
  rooms:RoomFact[];passable:boolean;
  // 只有已交接常住的入口保留既有建筑和门位。其余营具只留数量与式样。
  residence?:{portals:NonNullable<Space['portals']>;marks:NonNullable<Deck['marks']>};
};
const byId=(a:{id:string},b:{id:string})=>a.id<b.id?-1:a.id>b.id?1:0;
const point=({x,y,z}:Point):Point=>({x,y,z});
const atSite=(work:SceneWork,site:Site,p:{area:string;site:string})=>
  p.area===work.s.map.area.id && p.site===site.id;

function detachRoom(d:Deck,ticks:number):RoomFact|undefined {
  const active=d.light && d.light.until>ticks?d.light:undefined;
  const on=active && 'on' in active.anchor?active.anchor.on:undefined;
  const room:RoomFact={zone:d.id,name:d.name,indoor:indoors(d),items:[]};
  if(active) room.light={item:active.item,until:active.until,...(on?{on}:{})};
  if(d.clues?.length) room.clues=structuredClone(d.clues);
  const required=new Set([...(d.clues??[]).map(c=>c.on),...Object.keys(d.examined??{})]);
  if(on) required.add(on);
  for(const [id,stock] of Object.entries(d.storage??{})) if(Object.values(stock).some(n=>n>0)) required.add(id);
  for(const id of [...required].sort()) {
    const item=d.layout.items.find(i=>i.id===id);
    if(!item) return;
    const stock=d.storage?.[id],examined=d.examined?.[id];
    room.items.push({id:item.id,...(item.open!==undefined?{open:item.open}:{}),
      ...(stock?{stock:structuredClone(stock)}:{}),...(examined?{examined}:{})});
  }
  return room;
}

// 只由换景事务调用。没有通过校验时返回 false，由调用方丢弃整笔动作。
export function releaseSceneFacts(work:SceneWork):boolean {
  const {s,layout}=work;
  for(const site of work.sites) {
    const t=s.troubles[site.id],{space}=site,station=s.society.stations[site.id];
    const entry=space.decks.find(d=>d.id==='entry');
    if(!entry || !t || t.absent || t.foe?.phase==='active') return false;
    const facts:DetachedFacts={rooms:[],passable:!t.foe || t.foe.phase==='peace' || t.foe.phase==='won'};
    for(const d of space.decks) {
      const fact=detachRoom(d,s.ticks);
      if(!fact) return false;
      const occupants=Object.values(s.company.members).filter(p=>atSite(work,site,p) && !p.joined && !p.removed && p.zone===d.id);
      const letter=s.travel.letters.some(m=>m.to===s.map.area.id && !['home','ready','taken'].includes(m.phase) &&
        m.stops.some(stop=>stop.registered && stop.site===site.id && stop.zone===d.id));
      if(letter || occupants.some(p=>p.stay && p.met)) fact.addressed=true;
      const spell=(s.expedition.light[site.id+'/'+d.id]??0)>s.ticks;
      if(d.id==='entry' || occupants.length || letter || spell || fact.items.length || fact.light) facts.rooms.push(fact);
    }
    if(station) {
      if(station.area!==s.map.area.id || !station.beds.length || station.beds.length!==entry.beds?.length) return false;
      station.berths=station.beds.length;
      if(station.stage===3) facts.residence=structuredClone({portals:space.portals??{},
        marks:(entry.marks??[]).filter(m=>m.role==='device' || m.role==='landmark')});
      else station.beds=[];
    }
    for(const p of Object.values(s.company.members)) if(atSite(work,site,p)) delete p.foot;
    for(const drop of s.expedition.remains) if(atSite(work,site,drop)) {
      drop.zone=lostPlace(space,drop).zone;
      delete drop.point;
    }
    for(const b of Object.values(s.company.bonds)) if(atSite(work,site,b) && b.crossing) {
      const edge=space.links.find(l=>crossingIndex(l,b.crossing!)>=0);
      b.zone=edge && space.seen.includes(edge.from)?edge.from:edge?.to??'entry';
      delete b.crossing;
    }
    // 受祷赐光只跟随仍有依据的照明关系，踏步上的余光不会碰巧挂到另一条新路。
    for(const ref of Object.keys(s.expedition.light)) if(ref.startsWith(site.id+'/') &&
        !facts.rooms.some(r=>site.id+'/'+r.zone===ref)) delete s.expedition.light[ref];
    t.passages=[...new Set([...(t.passages??[]),...layout.knownExits])].sort();
    t.absent=facts;
    delete t.vacant;
    const f=t.foe;
    if(f && !tracked(work,site,t) && !station) delete t.foe;
  }
  return true;
}

import { worldPlace, type WorldState } from './scene.ts';
import { narrativeOf } from './narrative-sync.ts';
import type { Ledger as CityLedger } from './cities/types.ts';

// 陈设叙述按房间保存。占地、层高与槽位永远采用房契实际结算的结果。
export function cityFacts(v:WorldState) {
  const n=narrativeOf(v);
  return {details:n.details[worldPlace(v)]??{},faces:n.faces};
}
import { delveModule, tideOf } from './delve.ts';
import { gatheringModule } from './gathering.ts';
import { hash } from './growth.ts';
import { atDeck } from './space.ts';
import { wildNodeSeats } from './wild-layout.ts';
import { worldRegistry } from './components.ts';

export function syncWildFacts(s:SceneWork['s']) {
  const scene=s.map.scenes[s.map.sites[s.at]!.scene]!;
  if (scene.kind!=='wild' || !scene.layout) return;
  const where=s.v2.where;
  where.zone=where.zone==='sea'?'sea':'wild';
  where.city=null;where.settlement=null;where.building=null;where.district=null;where.room=null;
  where.civic=false;where.observed=s.v2.party.length>0;
  // 插灯改变勘探记录所用的地址，已发现的聚落仍是原来那一座。
  const field='field.'+scene.id;
  for (const item of Object.values((s.v2 as CityLedger).settlements?.byId??{})) {
    if (item.origin===field || item.origin===scene.id) item.origin=scene.anchor?scene.id:field;
  }
  where.wild={regionId:s.map.area.id,anchored:!!scene.anchor,
    ...(scene.anchor?{stakeId:scene.id}:{})};
  where.tags=[...new Set(['wild','eternal',...where.tags.filter(tag=>!tag.startsWith('field.')),
    'field.'+scene.id])];
  const v=s.v2,a=delveModule.read(v).active,g=gatheringModule.read(v),site=s.map.sites[s.at]!;
  const seats=site.nodeSeats??=wildNodeSeats(site.space,a?.plan);
  if (a) {
    const deck=atDeck(site.space)?.id;
    if (deck && deck!==v.delveDeck) {
      const dungeon=site.space.semantic?.dungeon;
      const room=deck==='entry'?a.plan.stairs.up:deck===(dungeon?.boss??'peak')?a.plan.rooms.find(x=>x.kind==='boss')?.id:
        deck===(dungeon?.down??'summit')?a.plan.stairs.down:seats.find(x=>x.deck===deck)?.room;
      if (room) a.room=room;
      v.delveDeck=deck;
    }
    where.zone=a.id+'.'+a.floor;
    where.room=a.room;
    where.wild.anchored=a.plan.anchored;
    g.nodes=[];
  } else {
    const key=scene.layout.id+'.'+s.at, r=worldRegistry(), kinds=[...r.depth.gatherYields.keys()];
    const region=r.regions.get(s.map.area.id);
    const biomes=[...r.depth.biomes.keys()];
    const biome=biomes[Math.floor(hash(key+'bio')*biomes.length)]??'bio.mine';
    const tide=tideOf(s.seed,s.map.area.id,Math.floor(v.tick/1440));
    g.nodes=seats.slice(0,Math.floor(hash(key+'nodes')*4)).map((seat,i)=>({
      ...seat,id:'node.'+key+'.'+i,kind:kinds[Math.floor(hash(key+i)*kinds.length)]!,biome,
      darkAge:region?.dangerTier??1,tide:v.tick>=tide.start&&v.tick<tide.end}));
  }
  v.gathering=g;
}

function tracked({s}:SceneWork,site:Site,t:Trouble) {
  const f=t.foe;
  return !!f && (f.phase!=='watch' || t.seenFoe===f.id || !!f.odd || !!f.remains || t.traced ||
    !!s.expedition.observations[f.id] || !!s.company.bonds[f.id] ||
    Object.values(s.jobs).some(j=>j.subject===f.id) ||
    [s.chronicle.thread,...s.chronicle.pending].some(j=>j?.subject===f.id) ||
    Object.values(s.society.stations).some(p=>p.watch.shift?.subject===f.id) ||
    Object.values(s.society.services).some(v=>v.until>s.ticks && v.target===site.id && v.subject===f.id));
}

function encounter(work:SceneWork,site:Site,t:Trouble) {
  if(site.settled || work.s.society.stations[site.id] || tracked(work,site,t)) return;
  const seed=address(work.layout.id,site.id+'/encounter');
  if(work.layout.visit===1) {
    // 初排可能来自已确认的模型提案，保留原物种。已经受委托或记录的个体不换号。
    if(t.foe) t.foe.id=address(seed,'life');
  } else if(!t.foe) {
    const fresh=trouble(seed,work.kit).foe;
    if(fresh) {
      t.foe=fresh;
      nature(work.s.map,{troubles:{...work.s.troubles,[site.id]:t}},site.id,work.kit);
    }
  }
}

function refurnish(space:Space,d:Deck,fact:RoomFact,seed:string,stage:number) {
  const required=fact.items.map(i=>i.id);
  if(d.id==='hut' && !required.includes('chest')) required.push('chest');
  if(required.some(id=>!Object.hasOwn(catalog,id))) return false;
  if(required.some(id=>!d.layout.items.some(i=>i.id===id)) || stage>=2 && indoors(d)) {
    const doors:[number,number][]=[];
    for(const l of space.links) {
      const end=l.from===d.id?l.path[0]:l.to===d.id?l.path.at(-1):undefined;
      if(end) doors.push([4+end.x-d.x,3+end.z-d.z]);
    }
    const extras: Furniture[]=stage<2?d.layout.items.map(i=>i.id):['stool','basket','barrel'];
    const furniture=[...new Set([...required,...extras])].slice(0,stage<2?6:Math.max(3,required.length));
    const layout=furnish(seed,{furniture,rules:[]},doors);
    if(!layout) return false;
    d.layout=layout;
    if(stage>=2) d.layout.items=d.layout.items.filter(i=>required.includes(i.id));
  }
  for(const held of fact.items) {
    const item=d.layout.items.find(i=>i.id===held.id);
    if(!item) return false;
    if(held.open!==undefined) item.open=held.open;
    if(held.stock) (d.storage??={})[held.id]=structuredClone(held.stock);
    if(held.examined) (d.examined??={})[held.id]=held.examined;
  }
  if(fact.clues) {
    if(fact.clues.some(c=>!space.decks.some(r=>r.id===c.leads))) return false;
    d.clues=structuredClone(fact.clues);
  }
  return true;
}

// 扩充时只向没有接通路的两侧让出停步区，所有端点、楼板净高和屋顶仍要复核。
function expand(space:Space,d:Deck) {
  const ends=space.links.flatMap(l=>l.from===d.id?[l.path[0]!]:l.to===d.id?[l.path.at(-1)!]:[]);
  if(!ends.some(p=>p.x!==d.x)) d.halfWidth=halfWidth(d)+2;
  else if(!ends.some(p=>p.z!==d.z)) d.halfDepth=halfDepth(d)+2;
  for(const c of space.covers??[]) if(c.kind==='roof' && c.x===d.x && c.z===d.z) {
    c.width=halfWidth(d)*2+1;c.depth=halfDepth(d)*2+1;
  }
}

type Placement={space:Space;people:Map<Member,Point>;drops:Map<Remains,Point>};
function place(work:SceneWork,site:Site,t:Trouble,stage:number):Placement|undefined {
  const {s,kit,layout}=work,station=s.society.stations[site.id];
  const space=structuredClone(site.space),entry=space.decks.find(d=>d.id==='entry');
  if(!entry) return;
  const facts=t.absent,home=facts?.residence,seed=layout.id+'/'+site.id+'/'+stage;
  const people=Object.values(s.company.members).filter(p=>atSite(work,site,p) && p.alive && !p.joined && !p.removed).sort(byId);
  const drops=s.expedition.remains.filter(r=>atSite(work,site,r)).sort(byId);
  const rooms=facts?.rooms??[];
  if(home) {
    if(!site.settled || station?.stage!==3) return;
    entry.beds=structuredClone(station.beds);
    Object.assign(space.portals??={},structuredClone(home.portals));
  }
  if(stage>0) for(const d of space.decks) {
    if(d===entry && !home || d!==entry && (people.some(p=>p.zone===d.id) ||
      drops.some(r=>r.zone===d.id) || rooms.some(r=>r.zone===d.id))) expand(space,d);
  }
  for(const fact of rooms) {
    const deck=space.decks.find(d=>d.id===fact.zone);
    if(!deck || fact.indoor!==indoors(deck) || !refurnish(space,deck,fact,seed+'/'+deck.id,stage)) return;
  }
  const map={...s.map,sites:{...s.map.sites,[site.id]:{...site,space}}};
  if(!markSite(map,{...s,troubles:{...s.troubles,[site.id]:t}},site.id,kit,seed)) return;
  if(home) {
    for(const m of entry.marks??[]) {
      if(m.role!=='device' && m.role!=='landmark') continue;
      const old=home.marks.find(k=>k.role===m.role);
      if(!old) return;
      Object.assign(m,point(old),{front:point(old.front)});
    }
  }
  if(!validSpace(space)) return;
  if(station && !home) {
    const beds=shelters(space,station.berths??station.beds.length,stage>0).find(row=>row.mode===station.style)?.beds;
    if(!beds?.length) return;
    entry.beds=beds;
  }
  const tiles=navigation(space);
  if(!tiles) return;
  const blocked=new Set([position(space.foot),...board(space).map(p=>p.key),
    ...spaceInteractions(space).map(f=>position(f.front)),
    ...space.links.flatMap(l=>[position(l.path[0]!),position(l.path.at(-1)!)])]);
  // 每个站位旁要有实际可走的同层格。先为固定物留出门前与操作面。
  const take=(zone:string)=>{
    const d=space.decks.find(v=>v.id===zone);
    if(!d) return;
    const slots=[...tiles.values()].filter(v=>v.deck===zone && !blocked.has(v.key) &&
      v.exits.some(k=>tiles.get(k)?.deck===zone && !blocked.has(k)));
    const distance=(p:Point)=>Math.abs(p.x-d.x)+Math.abs(p.z-d.z);
    const spot=slots.sort((a,b)=>distance(a)-distance(b))[0];
    if(!spot) return;
    blocked.add(spot.key);
    const front=spot.exits.find(k=>tiles.get(k)?.deck===zone && !blocked.has(k))!;
    blocked.add(front);
    return point(spot);
  };
  const placed:Placement={space,people:new Map(),drops:new Map()};
  for(const room of rooms) if(room.light && room.light.until>s.ticks) {
    const {on,item,until}=room.light,deck=space.decks.find(d=>d.id===room.zone)!;
    const at=on?undefined:take(room.zone);
    if(on) deck.light={item,until,anchor:{on}};
    else if(at) deck.light={item,until,anchor:{at}};
    else return;
  }
  for(const p of people) {
    const loc=take(p.zone);
    if(!loc) return;
    placed.people.set(p,loc);
  }
  // 残魂不阻挡通路。空间耗尽时同层几份可共用一个已验落点，领取仍逐份核销。
  const shared=new Map<string,Point>();
  for(const drop of drops) {
    const zone=drop.zone??'entry',loc=take(zone)??(stage===3 && shared.get(zone));
    if(!loc) return;
    shared.set(zone,loc);
    placed.drops.set(drop,point(loc));
    (space.decks.find(d=>d.id===zone)!.claims??={})[drop.id]=position(loc);
  }
  if((station || rooms.length || drops.length) && !validSpace(space)) return;
  return placed;
}

// 无灯重建时，用语义落点接回独立账目，未保留的支路只保用途。灯锚和未离开的现场不改编号。
function reseat(work:SceneWork,site:Site,t:Trouble){
  const {space}=site,m=space.semantic,s=work.s;
  if(!m||work.scene.anchor)return;
  const keys=new Set(space.decks.map(d=>d.id));
  const zone=(id:string)=>{
    if(keys.has(id))return id;
    const legacy=m.legacy as Record<string,string>;
    if(Object.hasOwn(legacy,id))return legacy[id]!;
    const step=Number(id.split('-')[1]);
    return Number.isInteger(step)?m.main[Math.min(m.main.length-1,1+Math.abs(step-1))]!:m.legacy.fork;
  };
  for(const r of t.absent?.rooms??[]){
    const to=zone(r.zone);
    if(to!==r.zone){
      const prev=site.id+'/'+r.zone,next=site.id+'/'+to;
      if(s.expedition.light[prev]){
        s.expedition.light[next]=Math.max(s.expedition.light[prev]!,s.expedition.light[next]??0);
        delete s.expedition.light[prev];
      }
      r.zone=to;
    }
    for(const clue of r.clues??[])clue.leads=zone(clue.leads);
  }
  for(const p of [...Object.values(s.company.members),...Object.values(s.company.bonds),...s.expedition.remains])
    if(atSite(work,site,p)&&p.zone)p.zone=zone(p.zone);
  for(const l of s.travel.letters)if(l.to===s.map.area.id)
    for(const stop of l.stops)if(stop.site===site.id&&stop.zone)stop.zone=zone(stop.zone);
}

export function restoreSceneFacts(work:SceneWork):boolean {
  const pending:{site:Site;t:Trouble;placed:Placement;retries:number}[]=[];
  for(const site of [...work.sites].sort(byId)) {
    const current=work.s.troubles[site.id];
    if(!current) return false;
    const t=structuredClone(current);
    reseat(work,site,t);
    encounter(work,site,t);
    // 原样、扩充、精简、换种布局。各次试排都从同一张刚生成的底图出发。
    let placed:Placement|undefined;
    let passes=0;
    while(passes<4 && !placed) placed=place(work,site,t,passes++);
    if(!placed) return false;
    pending.push({site,t,placed,retries:passes-1});
  }
  for(const {site,t,placed,retries} of pending) {
    if(retries) (work.layout.placementRetries??={})[site.id]=retries;
    delete t.absent;
    work.s.troubles[site.id]=t;
    site.space=placed.space;
    const station=work.s.society.stations[site.id];
    if(station) station.beds=site.space.decks.find(d=>d.id==='entry')!.beds!;
    for(const [person,foot] of placed.people) person.foot=foot;
    for(const [drop,foot] of placed.drops) {drop.point=foot;delete drop.zone;}
  }
  return true;
}
