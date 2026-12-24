import { climbing,spanName } from './passage.ts';
import { catalog, isFacing, validProposal, type Furniture, type Proposal } from '../furniture.ts';
import { validateRoads } from '../roads.ts';
import { markSite, nature, placeErrand, trouble, type Errand } from './events.ts';
import type { Library } from './library.ts';
import { openings, pickFrom, place, streetName, completeZones, toward, type Site } from './map.ts';
import { assemble, atDeck, sameName, validZones, wayName, type Clue, type Deck, type Side, type Zone } from './space.ts';
import { bindDoor, boundaryMouth, roomFits } from './doors.ts';
import { knownAddresses, type StreetAddress } from './town.ts';
import { routeFor } from './scene.ts';
import { validSpace } from './scene-space.ts';
import type { State } from './simulation.ts';
import { areaSeed } from './travel.ts';

export type Idea={name:string;template:string;frontage?:Side;layout?:Proposal;clues?:Clue[];zones?:Zone[];creature?:string;fixture?:string;event?:Errand};
export type Explore={type:'explore';from:string;idea:Idea};
export type Plan={action?:Explore;fallback:boolean;reason?:string;existing?:{id:string;name:string;exit?:string};choices?:StreetAddress[]};
type Built={site:Site;text:string;reason?:never}|{reason:string;site?:never;text?:never};

export function fields(obj:unknown,keys:string[]):obj is Record<string,unknown> {
  return obj!==null && typeof obj==='object' && !Array.isArray(obj) && Object.keys(obj).every(k=>keys.includes(k));
}
export function validName(s:unknown):s is string {
  return typeof s==='string' && /^[\p{L}\p{N}· ]{1,20}$/u.test(s) && s.trim()===s && s.normalize('NFC')===s;
}
function validClue(kit:Library,c:unknown):c is Clue {
  return fields(c,['on','sign','leads']) && typeof c.on==='string' && typeof c.leads==='string' &&
    kit.signs.some(s=>s.id===c.sign);
}
function validClues(kit:Library,v:unknown) {
  if (v===undefined) return true;
  return Array.isArray(v) && v.length<=6 && new Set(v.map(c=>c?.on)).size===v.length &&
    v.every(c=>validClue(kit,c));
}
export function validErrand(v:unknown,kit:Library):v is Errand {
  return fields(v,['motive','speaker','zone','on']) && kit.errands.some(e=>e.id===v.motive) &&
    [v.speaker,v.zone,v.on].every(key=>typeof key==='string' && /^[a-z][a-z0-9-]{0,22}$/.test(key));
}
export function validIdea(value:unknown,kit:Library):value is Idea {
  if (!fields(value,['name','template','frontage','fixture','creature','layout','zones','clues','event']) || !validName(value.name)) return false;
  const kind=kit.places.find(p=>p.id===value.template)?.kind;
  return !!kind && (value.frontage===undefined || kind==='room' && isFacing(value.frontage)) &&
    (value.layout===undefined || kind==='room' && validProposal(value.layout)) &&
    (value.zones===undefined || kind==='room' && validZones(value.zones) && value.zones.every(z=>validClues(kit,z.clues))) &&
    (value.clues===undefined || kind==='room' && validClues(kit,value.clues)) &&
    (value.event===undefined || kind==='room' && validErrand(value.event,kit)) &&
    (value.fixture===undefined || kind==='wild' && kit.fixtures.some(f=>f.id===value.fixture)) &&
    (value.creature===undefined || kind==='wild' && kit.creatures.some(c=>c.id===value.creature));
}

// 只读通过试建的提案。这里不展示人物姓名、记号内容和未确认的结算。
export function describe(idea:Idea,kit:Library) {
  const names=new Map([['entry',idea.name]]);
  const rows=(idea.zones??[]).map(z=>{
    names.set(z.id,z.name);
    const via=z.access?'沿'+spanName[z.access]:'';
    return '从'+names.get(z.from)+via+(z.access==='ladder'?climbing(z.way):wayName[z.way])+'到'+z.name+'。';
  });
  if (idea.frontage) rows.unshift('从当前街道的'+wayName[idea.frontage].slice(1)+'侧进门。');
  if (idea.event) {
    const {motive,speaker,zone,on}=idea.event;
    const spec=kit.errands.find(e=>e.id===motive)!;
    rows.push('拟在'+names.get(speaker)+'遇到一位'+spec.role+'，请你核对'+names.get(zone)+'的'+catalog[on as Furniture].name+'上的记号，或交一份能提供「'+spec.need+'」的物品。');
  } else if (idea.clues?.length || idea.zones?.some(z=>z.clues?.length)) {
    rows.push('这里有可以细看的记号。');
  }
  return rows;
}

function lookup(s:State,name:string,lit:boolean,frontage?:Side,exit?:string):Plan|undefined {
  const match=(p:{name:string})=>sameName(p.name)===sameName(name);
  const choices=knownAddresses(s,lit).filter(p=>match(p) && (exit===undefined || p.exit===exit) &&
    (!frontage || p.side===frontage && s.map.sites[p.id]!.kind==='room' && !!routeFor(s.map,s.at,p.id,p.exit)));
  if (choices.length>1) return {fallback:false,reason:'ambiguous_place',choices};
  const [hit]=choices;
  if (hit) return {fallback:false,existing:{id:hit.id,name:hit.name,...(exit?{exit:hit.exit}:{})}};
  // 本人站立处和去过的野外边界可按稳定地点问路。旧布局的出口坐标不在选择结果中。
  if (!frontage && !exit) {
    const known=s.visited.map(id=>s.map.sites[id]!).filter(p=>p.kind!=='room' && match(p));
    if (known.length===1) return {fallback:false,existing:{id:known[0]!.id,name:known[0]!.name}};
  }
}

function fitsClue(site:Site,deck:Deck,clue:Clue) {
  return deck.layout.items.some(i=>i.id===clue.on) &&
    site.space.links.some(l=>l.from===deck.id && l.to===clue.leads || l.to===deck.id && l.from===clue.leads);
}

export function extend(s:State,kit:Library,action:Explore):Built {
  const origin=s.map.sites[s.at]!,idea=action.idea;
  if (atDeck(origin.space)?.id!=='entry') return {reason:'entrance'};
  if (action.from!==s.at || !validIdea(idea,kit)) return {reason:'invalid_proposal'};
  if (lookup(s,idea.name,true,idea.frontage)) return {reason:'known'};
  const part=kit.places.find(p=>p.id===idea.template)!;
  if (origin.kind!=='town' && part.kind!=='wild' || part.kind==='town') return {reason:'boundary'};
  const slots=openings(s.map,[origin]).filter(slot=>!idea.frontage || toward(origin,slot)===idea.frontage);
  if (!slots.length) return {reason:'no_space'};
  const first=slots.indexOf(pickFrom(origin.id+'/'+idea.name)(slots));
  let reason='blocked_layout';
  for (const slot of [...slots.slice(first),...slots.slice(0,first)]) {
    // 换址只替换试排中的这个区段、增量出口和新屋。失败不留下半扇门、人物或另一份目标。
    const source=structuredClone(origin);
    const trial={...s,jobs:{...s.jobs},troubles:{...s.troubles},
      map:{...s.map,scenes:{...s.map.scenes},routes:{...s.map.routes},sites:{...s.map.sites,[source.id]:source}}};
    const candidate=build(trial,kit,idea,{...slot,from:source},part);
    if (!candidate.site) {
      if (candidate.reason==='invalid_event') reason=candidate.reason;
      continue;
    }
    s.map=trial.map;s.jobs=trial.jobs;s.troubles=trial.troubles;
    return candidate;
  }
  return {reason};
}

function build(s:State,kit:Library,idea:Idea,slot:ReturnType<typeof openings>[number],part:Library['places'][number]):Built {
  const origin=slot.from;
  const site=place(s.map,areaSeed(s),slot,part,idea.name,idea.layout);
  if (site.space.decks[0]!.layout.fallback) return {reason:'blocked_layout'};
  if (idea.zones?.length && !assemble(site.space,site.id,completeZones(kit,site.id,idea.zones),idea.layout??{furniture:part.furniture as Proposal['furniture'],rules:[]})) return {reason:'blocked_layout'};
  if (idea.clues) site.space.decks[0]!.clues=idea.clues;
  for (const deck of site.space.decks) for (const clue of deck.clues??[])
    if (!fitsClue(site,deck,clue)) return {reason:'blocked_layout'};
  const {route,from}=routeFor(s.map,origin.id,site.id)!;
  if (route.kind==='door'?!bindDoor(s.map,route):!boundaryMouth(origin,route,from))
    return {reason:'blocked_layout'};
  site.added=true;
  if (!site.settled) s.troubles[site.id]=trouble(site.id,kit,idea.fixture,idea.creature);
  if (!site.settled) nature(s.map,s,site.id,kit);
  if (idea.event && !placeErrand(s,kit,site.id,idea.event)) return {reason:'invalid_event'};
  if (!markSite(s.map,s,site.id,kit) || !roomFits(s.map,origin,origin.space) ||
      !(site.kind==='wild'?validSpace(site.space):roomFits(s.map,site,site.space))) return {reason:'blocked_layout'};
  validateRoads(s.map.sites,s.map.start);
  return {text:'在'+origin.name+'旁确认了通往'+site.name+'的路。',site};
}

function unavailable(s:State,lit:boolean) {
  if (s.hp<=0) return 'fallen';
  if (s.troubles[s.at]?.foe?.phase==='active') return 'in_encounter';
  if (atDeck(s.map.sites[s.at]!.space)?.id!=='entry') return 'entrance';
  if (!lit) return 'need_light';
}

export function templates(s:State,kit:Library,lit:boolean) {
  const origin=s.map.sites[s.at]!;
  const slots=openings(s.map,[origin]);
  if (unavailable(s,lit) || !slots.length) return [];
  const frontages=slots.map(slot=>toward(origin,slot));
  return kit.places.filter(p=>p.kind==='wild' || (p.kind==='room' && origin.kind==='town'))
    .map(({id,name,kind})=>({id,name,kind,...(kind==='room'?{frontages}:{})}));
}

// 先看实际排好的物件，再从中选目标。借用既有记号时不改原来的去向。
function withClue(site:Site,kit:Library,building:Idea,meet:boolean):Idea|undefined {
  if ((meet && !kit.errands.length) || !kit.signs.length || !building.zones?.length) return;
  const pick=pickFrom(site.id+'/errand');
  const zones=structuredClone(building.zones);
  const zone=pick(zones);
  const deck=site.space.decks.find(d=>d.id===zone.id)!;
  if (!deck.layout.items.length) return;
  if (!zone.clues?.length) zone.clues=[{on:pick(deck.layout.items).id,sign:pick(kit.signs).id,leads:zone.from}];
  if (!meet) return {...building,zones};
  const on=pick(zone.clues).on;
  return {...building,zones,event:{motive:pick(kit.errands).id,speaker:'entry',zone:zone.id,on}};
}

// 去掉委托后仍不能试建，才检查它所指的物件。其他楼层和物件上的记号必须原样通过校验。
function salvageBuilding(s:State,kit:Library,building:object,event:unknown):Explore|undefined {
  if (!validErrand(event,kit)) return;
  const idea=structuredClone(building);
  const zones='zones' in idea && validZones(idea.zones)?idea.zones:[];
  const target=event.zone==='entry'?idea:zones.find(z=>z.id===event.zone);
  if (!target || !('clues' in target) || !Array.isArray(target.clues)) return;
  const clues=target.clues;
  if (!clues.some(c=>c?.on===event.on)) return;
  target.clues=clues.filter(c=>c?.on!==event.on);
  if (!validIdea(idea,kit)) return;
  const action:Explore={type:'explore',from:s.at,idea};
  const {site}=extend(structuredClone(s),kit,action);
  if (!site) return;
  // 重复写在同一件物品上的记号，只有能唯一确定内容和去向时才保留一条。
  const deck=site.space.decks.find(d=>d.id===event.zone)!;
  const valid=clues.filter(c=>c?.on===event.on && validClue(kit,c) && fitsClue(site,deck,c));
  const first=valid[0];
  if (first && valid.every(c=>c.sign===first.sign && c.leads===first.leads)) {
    const keep=clues.indexOf(first);
    target.clues=clues.filter((c,i)=>c?.on!==event.on || i===keep);
  }
  if (validIdea(idea,kit)) return action;
}

// 和楼内问路一样，只接受地名或完整有效的提案。离线选项由本地给附室补齐委托。
function validLookup(input:object,kit:Library,local:boolean) {
  if (fields(input,['name','exit']) || validIdea(input,kit)) return true;
  if (!local || !('event' in input)) return false;
  const {event,...building}=input;
  return (event==='auto' || event==='clue') && validIdea(building,kit) && !!building.zones?.length;
}

// 先找旧址。自动补出的备选只供查看，和模型方案一样，唯有确认行动才会存下。
export function plan(s:State,kit:Library,input:unknown,lit:boolean,local=false):Plan {
  const origin=s.map.sites[s.at]!;
  const reason=unavailable(s,lit);
  if (input && typeof input==='object' && 'name' in input && validName(input.name)) {
    const selection='exit' in input;
    if (selection && (!fields(input,['name','exit']) || typeof input.exit!=='string' || !input.exit))
      return {reason:'invalid_proposal',fallback:false};
    const exit=selection && typeof input.exit==='string'?input.exit:undefined;
    const frontage='frontage' in input && isFacing(input.frontage)?input.frontage:undefined;
    const old=lookup(s,input.name,lit,frontage,exit);
    if (old) {
      if (!validLookup(input,kit,local)) return {reason:'invalid_proposal',fallback:false};
      return old;
    }
    if (selection) return {reason:'unknown_place',fallback:false};
  }
  // 只有地名是在问路，不因没有记录而试建另一栋房子。
  if (fields(input,['name','exit']) && ('name' in input || 'exit' in input)) return {reason:'unknown_place',fallback:false};
  if (reason) return {reason,fallback:false};
  if (validIdea(input,kit)) {
    const action:Explore={type:'explore',from:s.at,idea:input};
    const attempt=extend(structuredClone(s),kit,action);
    if (attempt.site) return {action,fallback:false};
    if (attempt.reason!=='blocked_layout' && attempt.reason!=='known' && attempt.reason!=='invalid_event')
      return {reason:attempt.reason!,fallback:false};
  }
  if (input && typeof input==='object' && 'event' in input) {
    const {event,...building}=input;
    if (validIdea(building,kit) && kit.places.some(p=>p.id===building.template && p.kind==='room')) {
      const action:Explore={type:'explore',from:s.at,idea:building};
      const bare=extend(structuredClone(s),kit,action);
      if (bare.site) {
        if (local && (event==='auto' || event==='clue')) {
          const idea=withClue(bare.site,kit,building,event==='auto');
          if (idea) {
            const candidate={...action,idea};
            if (extend(structuredClone(s),kit,candidate).site) return {action:candidate,fallback:false};
          }
        }
        return {action,fallback:true,reason:'invalid_event'};
      }
    }
    const retained=salvageBuilding(s,kit,building,event);
    if (retained) return {action:retained,fallback:true,reason:'invalid_event'};
  }
  const slots=openings(s.map,[origin]);
  if (!slots.length) return {reason:'no_space',fallback:true};
  const parts=kit.places.filter(p=>p.kind===(origin.kind==='town'?'room':'wild'));
  const pick=pickFrom(s.at+'/'+slots.length);
  const part=pick(parts);
  const name=streetName(s.map,part,pick);
  const action:Explore={type:'explore',from:s.at,idea:{template:part.id,name}};
  const trial=extend(structuredClone(s),kit,action);
  return trial.site?{fallback:true,action}:{fallback:true,reason:trial.reason!};
}

import type { Atlas, Journal } from './cities/types.ts'
import { block, invariant } from './cities/types.ts'
import { digest } from './cities/settlement.ts'
import { axis } from './passage.ts'

import type { Connection, DistrictLayout, Lot, Surface, V3 } from './space3d/types.ts'
import { compileDistrict } from './space3d/compile.ts'
import { elevationAt, lerp2 } from './space3d/polygon.ts'
import { lotAt, stepAnchors, translated } from './space3d/connection.ts'

// 沿原街真实外缘接出新巷。朝向、天井、错台级数和店面宽度由新街编号固定。
export function extendDistrict(parent:DistrictLayout,id:string,dx:number,dz:number){
  const seed=parseInt(digest(id).slice(0,6),16)
  const portals=parent.surfaces.flatMap(s=>s.outline.flatMap((a,i)=>{
    const b=s.outline[(i+1)%s.outline.length]!
    return [.5,.25,.75].flatMap(t=>{
      const p=lerp2(a,b,t),at={...p,y:elevationAt(s,p)}
      if(parent.lots.some(l=>lotAt(l,at,1.4))||s.edge[i]?.kind==='water')return []
      const score=p.x*dx+p.z*dz-.2*Math.abs(p.x*dz-p.z*dx)-.1*Math.abs(at.y)
      return [{surface:s.id,at:translated(at,parent.origin),score}]
    })
  })).sort((a,b)=>b.score-a.score)
  const entrance=portals[0]
  invariant(entrance,'此侧缺少稳固街口。')
  const {surface,at}=entrance
  const offset=(u:number,v:number,y=0)=>({x:dx*u-dz*v,y,z:dz*u+dx*v})
  const origin=translated(at,offset(21+seed%4,0))
  const steps=9+seed%5,h=steps/6,turn=(seed%3-1)*1.25
  const edge=1+steps*.3,end=13+seed%4
  const slab=(slug:string,layer:number,outline:V3[],y:number):Surface=>({
    id:id+'.s.'+slug,kind:layer?'terrace':'lane',layer,outline,holes:[],elevation:{kind:'flat',y},
    material:parent.surfaces[0]!.material,edge:outline.map(()=>({kind:'open'}))})
  const lower=slab('court',0,[offset(-13,-4),offset(-9,-6),offset(1,-5),offset(1,6),offset(-6,6),offset(-13,4)],0)
  const upper=slab('rise',1,[offset(edge,-5),offset(end,-6),offset(end,4),offset(end-3,6),offset(edge,5)],h)
  const a=offset(1,turn),b=offset(edge,turn,h)
  const lots:Lot[]=[]
  for(const [u,v,w,y] of [[-9,-1,5,0],[-2,-1,5.5,0],[-6,1,6,0],[edge+3,1,5,h],[end-3,-1,5,h]] as const){
    const z=v*(3+((seed>>lots.length)&1)*.5)
    const footprint=[offset(u-w/2,z),offset(u+w/2,z),offset(u+w/2,z+v*5),offset(u-w/2,z+v*5)]
    lots.push({owner:id+'.infill.'+lots.length,footprint,base:{y,plinth:.4},yaw:Math.atan2(dz*v,-dx*v),
      stories:1+(seed+lots.length)%3,roof:'gable',facade:{edge:0,bays:[]},hookId:'mdl.'+id})
  }
  const layout:DistrictLayout={id,origin,bands:[0,h],surfaces:[lower,upper],lots,connections:[{
    id:id+'.c.rise',kind:'straight',from:{at:a,surface:lower.id},to:{at:b,surface:upper.id},
    width:2.4,steps:{riser:1/6,tread:.3,anchors:stepAnchors([a,b],steps)},centerline:[a,b],clearance:3}],
    backdrop:[],framing:[],spawn:{at:offset(-9,0),surface:lower.id,facing:Math.atan2(dx,dz)},
    views:[{id:id+'.view',at:offset(-11,0),angle:Math.atan2(dx,dz),note:'沿错落店檐望向高街'}],gates:[]}
  const to=translated(origin,offset(-13,0))
  const connection:Connection={id:parent.id+'~'+id,kind:'bridge',from:{surface,at},to:{surface:lower.id,at:to},
    width:2.4,centerline:[at,to],clearance:3}
  return {layout,connection}
}

// 规划阶段只提交街名和方向，承载面由本地从已成立街口推出。
// 在副本中写增量，重访时与同版资料叠合，不重抽聚落种子。
export function planStreet(journal:Journal,city:Atlas,name:unknown,side:unknown) {
  invariant(validName(name)&&isFacing(side),'请给出街名与相邻的方向。')
  const from=block(city,journal.visit!.district),[dx,dz]=axis[side]
  const base=city.compiledV4?.districts[from.id]
  if(base){
    invariant(!city.gates.some(g=>g.district===from.id&&g.side===side),'这条通路须留给原城门。')
    const id=city.id+'.d.new_'+digest(from.id+'/'+name)
    const {layout,connection}=extendDistrict(base.layout,id,dx,dz)
    const space=compileDistrict(layout),center=layout.origin
    const width=space.bounds.max.x-space.bounds.min.x,depth=space.bounds.max.z-space.bounds.min.z
    invariant(!city.districts.some(d=>sameName(d.name)===sameName(name)||
      Math.abs(center.x-d.center.x)<(width+d.width)/2&&Math.abs(center.z-d.center.z)<(depth+d.depth)/2),
      '同名地段或相邻地块已占用。')
    const delta=journal.changes[city.id]??={streets:[],shops:[]}
    delta.streets.push({district:{id,name,role:from.name+'延伸出的阶巷',level:from.level,
      center,width,depth,civic:from.civic,model:true,adj:[from.id],layoutV4:layout},
      road:{from:from.id,to:id,width:connection.width,kind:'street'},connectionV4:connection})
    return id
  }
  const center={x:from.center.x+132*dx,y:from.center.y,z:from.center.z+108*dz}
  invariant(!city.districts.some(d=>sameName(d.name)===sameName(name)||
    Math.abs(center.x-d.center.x)<(96+d.width)/2+12&&Math.abs(center.z-d.center.z)<(48+d.depth)/2+12),
    '同名地段或相邻地块已占用。')
  invariant(!city.gates.some(g=>g.district===from.id&&g.side===side)&&!from.neck,'这条通路须留给原城门或河道。')
  const id=city.id+'.d.new_'+digest(from.id+'/'+name)
  const delta=journal.changes[city.id]??={streets:[],shops:[]}
  delta.streets.push({district:{id,name,role:from.name+'延伸出的新街，预留沿街门址。',level:from.level,
    center,width:96,depth:48,civic:from.civic,model:true,adj:[from.id]},
    road:{from:from.id,to:id,width:6,kind:'street'}})
  return id
}
