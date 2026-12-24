import assert from 'node:assert/strict';
import { library as generated, type Library } from './generated.ts';
import world from '../../content/world.json' with {type:'json'};
import { options } from '../../src/world/objects.ts';
import { plan } from '../../src/world/planning.ts';
import { sceneOf, sceneRef } from '../../src/world/scene.ts';
import { sectionFits, validSpace, worldPoint } from '../../src/world/scene-space.ts';
import { create, here, observe, resolve, type Action, type State } from '../../src/world/simulation.ts';
import { atDeck, navigation, spatial, validDeck, type Point } from '../../src/world/space.ts';

// 旧生成资料只有四种委托物品。另带上现行补给与插灯费用，保留换包和天气表。
export function withTravelSupplies(kit:Library):Library {
  const supplies:Library['items']=[];
  for(const id of ['itm.hot_meal','itm.flare','itm.stake']) {
    if(kit.items.some(item=>item.id===id)) continue;
    const item=world.items.find(item=>item.id===id);
    assert.ok(item,id);
    supplies.push(item);
  }
  return {...kit,items:[...supplies,...kit.items],
    opening:{...kit.opening,start:'generated',stock:'full',plant:kit.opening.plant??world.opening.plant}};
}
const library=withTravelSupplies(generated);
const ways=['up','down','east','west','north','south'];
const templates=library.places.filter(p=>p.kind==='room');
const directions=new Set<string>(),parts=new Set<string>(),names=new Set<string>(),motives=new Set<string>();
const delivered=new Set<string>(),signs=new Set<string>();
let steps=0,away=0,sameDeck=0,rotated=0,checkedFirst=0,checkedLater=0,byItem=0,detours=0,indoor=0;

const fieldErrors:string[]=[];
let simpleHuts=0,matchingTerrain=0;
function traverse(s:State,width:number|null) {
  const home=s.at;
  let boundaries=0,insideChanges=0;
  const move=(a:Action)=>{
    const result=resolve(s,a,library);
    assert.ok(result.turn,JSON.stringify([s.seed,a,result]));
    const crossing=result.turn.crossing;
    if (crossing && crossing.from.scene!==crossing.to.scene) {
      boundaries++;
      if (a.type==='walk') insideChanges++;
    }
    return result.turn;
  };
  move({type:'lamp'});
  const gate=observe(s,library).exits.find(e=>e.kind==='boundary')!;
  move(gate.action);
  const at=sceneRef(s),space=here(s).space,scene=sceneOf(s.map,s.at);
  assert.ok(validSpace(space) && sectionFits(s.map,s.at));
  const hut=space.decks.find(d=>d.id==='hut')!;
  assert.ok(hut.layout.items.some(i=>i.id==='chest'));
  const simpleHut=!hut.purpose && (space.semantic?.roles.hut!=='refuge' || hut.layout.items.length<=1);
  const firstRoute=JSON.stringify(space.links);
  const entered=s.ticks,tiles=[...navigation(space)!.values()];
  const span=(points:Point[],axis:'x'|'z')=>{
    const values=points.map(t=>t[axis]);
    return Math.max(...values)-Math.min(...values);
  };
  const X=span(tiles,'x'),Z=span(tiles,'z');
  const main=space.semantic!.main;
  const path=[...main,...main.slice(0,-1).reverse()];
  const route:Point[]=[worldPoint(s.map,s.at,space.foot)],decks=['entry'];
  let distance=0;
  const reach=(id:string)=>{
    const next=spatial(space,true).connections.find(c=>c.toDeck===id)!;
    const turn=move({type:'walk',at,to:next.to});
    assert.equal(turn.ticks,0);
    assert.equal(atDeck(space)?.id,id);
    assert.deepEqual(sceneRef(s),at);
    assert.ok(!turn.crossing && turn.scenePath?.length);
    for (const step of turn.scenePath) {
      const prev=route.at(-1)!;
      distance+=Math.hypot(step.x-prev.x,step.y-prev.y,step.z-prev.z);
      route.push(step);
    }
    decks.push(id);
  };
  const branch=space.links.find(l=>l.to==='hut')!.from;
  let visited=false;
  for (const deck of path.slice(1)) {
    reach(deck);
    if (deck===branch && !visited) {reach('hut');reach(deck);visited=true;}
  }
  assert.ok(visited && scene.visits===1);
  assert.equal(s.ticks,entered);
  const net=Math.max(span(route,'x'),span(route,'z'));
  const via=scene.layout!.via,visit=scene.visits;
  const back=observe(s,library).exits.find(e=>e.exit===gate.exit)!;
  move(back.action);
  assert.equal(s.at,home);
  assert.equal(sceneOf(s.map,at.section).layout,undefined);
  assert.ok(!s.map.sites[at.section]!.space.decks.length);
  move(gate.action);
  const again=sceneRef(s);
  assert.equal(again.scene,at.scene);
  assert.notEqual(again.layout,at.layout);
  assert.equal(sceneOf(s.map,s.at).visits,2);
  assert.equal(resolve(s,{type:'walk',at,to:back.gate.key},library).reason,'stale_scene');
  assert.equal(insideChanges,0);
  assert.equal(boundaries,3);
  const sameRoute=firstRoute===JSON.stringify(here(s).space.links);
  if (sameRoute) matchingTerrain++;
  if (simpleHut) simpleHuts++;
  return {seed:s.seed,area:at.area,scene:at.scene,layout:at.layout,again:again.layout,via,branch,
    simpleHut,sameRoute,
    visit,revisit:sceneOf(s.map,s.at).visits,x:X,z:Z,span:net,views:width?net/width:null,
    walked:route.length-1,distance,loop:decks,insideChanges,boundaries};
}

function revisit(i:number,prefix:string,width:number|null) {
  const seed=prefix+i,way=ways[i%ways.length]!,group=Math.floor(i/ways.length);
  const state=create(seed,library),start=state.at;
  try { console.log(JSON.stringify({wild:traverse(structuredClone(state),width)})); }
  catch (error) { fieldErrors.push(seed);console.error(seed,error); }
  const at=()=>observe(state,library);
  function apply(a:Action) {
    const result=resolve(state,a,library);
    assert.ok(result.turn,JSON.stringify({seed,way,a,reason:result.reason}));
    steps+=result.turn.path?.length??0;
  }
  function cross(guided=false) {
    const scene=at(),to=scene.space.connections[0]!.to;
    if (guided) assert.equal(scene.errandStep?.to,to,seed);
    apply({type:'walk',to});
  }
  const speaker=group%2?'next':'entry',mode=Math.floor(group/2)%3;
  const template=templates[Math.floor(group/6)%templates.length]!;
  const spec=library.errands[Math.floor(group/12)%library.errands.length]!;
  // 附层由算法挑选物件。部分房间另有一条指向附层的入口记号，两条线索都要保留。
  const reverse=speaker==='next' && Math.floor(group/6)%3!==2;
  const furniture=template.furniture!,entryPart=furniture[i%furniture.length]!;
  const idea={name:'铺面'+i,template:template.id,event:'clue',
    // 晾网夹层和油料间没有默认木箱，寄存委托在原有陈设之外申请一只。
    ...(!furniture.includes('chest')?{layout:{furniture:[...furniture,'chest'],rules:[]}}:{}),
    zones:[{id:'next',name:'里间'+i,from:'entry',way,style:way==='down'?'stone':'timber'}],
    ...(reverse?{clues:[{on:entryPart,leads:'next',sign:library.signs[i%library.signs.length]!.id}]}:{})};
  const {action,fallback}=plan(state,library,idea,true,true);
  assert.ok(action && !fallback && !action.idea.event && action.idea.zones?.[0]?.clues?.length,seed);
  apply(action);
  const id=at().exits.find(e=>e.name===idea.name)!.id,site=state.map.sites[id]!;
  const zone=reverse?'entry':'next',target=site.space.decks.find(d=>d.id===zone)!;
  const {on,sign}=target.clues![0]!;
  function study() {
    assert.equal(at().space.deck?.id,zone,seed);
    if (on==='chest' && !at().space.parts.find(p=>p.id===on)!.open) apply({type:'lid',open:true});
    apply({type:'study',id:on});
    const part=at().space.parts.find(p=>p.id===on)!;
    assert.ok(part.near && part.clue?.includes(library.signs.find(s=>s.id===sign)!.text),seed);
  }

  apply({type:'lamp'});
  apply({type:'go',to:id});
  assert.ok(at().errands.every(p=>p.action.event.zone==='entry'),seed);
  const angle=group%2?37:251;
  const tile=options(site.space,'chest',angle)[0];
  if (tile) {
    apply({type:'arrange',id:'chest',x:tile.x,y:tile.y,angle});
    rotated++;
  }
  const stored=library.items.find(item=>!item.tags.includes(spec.need))!;
  apply({type:'lid',open:true});
  apply({type:'store',id:'chest',item:stored.id});
  if (mode===0 && zone==='entry') study();
  if (group%2) apply({type:'lid',open:false});
  cross();
  if (mode===0 && zone==='next') study();
  cross();
  apply({type:'go',to:start});
  const prior=structuredClone(site);
  const lookup=plan(state,library,{...idea,event:'auto'},true,true);
  assert.ok(lookup.existing?.id===id && !lookup.action,seed);
  const record=at().deposits[0]!;
  assert.deepEqual(record.stock,[{name:stored.name,count:1}],seed);
  assert.ok(!record.here && record.name===site.name && record.on==='chest' && record.step,seed);
  assert.equal(record.step.action.type,'go',seed);
  assert.equal(record.step.action.to,id,seed);
  // 一半直接回去。另一半绕到相邻街面或野外，再按寄存记录折返。
  if (group%2) {
    const side=at().exits.find(e=>state.map.sites[e.id]!.kind===(i%2?'town':'wild'))!;
    apply({type:'go',to:side.id});
    const passage=at().space.connections[0];
    if (passage) {
      apply({type:'walk',to:passage.to});
      const exit=at().deposits[0]!.step!;
      assert.equal(exit.action.type,'walk',seed);
      apply(exit.action);indoor++;
    }
    const back=at().deposits[0]!.step!;
    assert.equal(back.action.type,'go',seed);
    assert.equal(back.action.to,start,seed);
    apply(back.action);detours++;
  }
  const facing=at().exits.find(e=>e.id===id)!.side;
  apply(at().deposits[0]!.step!.action);
  assert.ok(at().deposits[0]?.here,seed);
  // 人沿本次进门方向站定。仍要核对脚下位置、各层门面、家具朝向、线索和寄存完全没变。
  assert.deepEqual(state.map.sites[id],{...prior,space:{...prior.space,facing}},seed);
  if (!at().here.lit) apply({type:'lamp'});
  if (speaker==='next') cross();
  const before=structuredClone(site),stock=structuredClone(state.charges);
  const proposal=at().errands.find(p=>p.action.event.zone===zone && p.action.event.motive===spec.id);
  assert.ok(proposal && proposal.action.from===id && proposal.action.event.on===on,seed);
  assert.equal(proposal.ready,mode===0,seed);
  assert.equal(at().job,null,seed);
  assert.deepEqual(site,before,seed);
  apply({type:'lamp'});
  assert.deepEqual(at().errands,[],seed);
  assert.equal(resolve(state,proposal.action,library).reason,'need_light',seed);
  apply({type:'lamp'});
  apply(proposal.action);
  const arrived=at(),job=arrived.job;
  assert.ok(job?.inside && !job.accepted && job.ready===proposal.ready,seed);
  assert.equal(job.inside.speaker,speaker,seed);
  assert.equal(job.inside.zone,zone,seed);
  assert.equal(job.inside.on,on,seed);
  assert.equal(job.motive,spec.id,seed);
  const person=site.space.decks.find(d=>d.id===speaker)!.marks!.find(m=>m.role==='person')!;
  assert.equal(person.name,job.person,seed);
  (before.space.decks.find(d=>d.id===speaker)!.marks??=[]).push(structuredClone(person));
  assert.ok(resolve(state,proposal.action,library).reason,seed);
  assert.deepEqual(state.map.sites[id],before,seed);
  assert.ok(site.space.decks.every(d=>validDeck(site.space,d)),seed);
  assert.deepEqual(state.charges,stock,seed);
  const front=arrived.space.marks.find(m=>m.role==='person')!.front.key;
  apply({type:'accept',id:job.id});
  assert.equal(at().space.foot.key,front,seed);
  const jug=state.jug,report={type:'report',id:job.id} as const;
  if (mode!==0) assert.equal(resolve(state,report,library).reason,'unfinished',seed);
  if (mode===2) {
    const items=library.items.filter(item=>item.tags.includes(job.inside!.need));
    const item=items[i%items.length]!;
    apply({...report,item:item.id});
    stock[item.id]!--;
    assert.equal(at().job?.delivered,item.id,seed);
    assert.equal(at().job?.ready,false,seed);
    delivered.add(item.id);byItem++;
  } else {
    if (mode===1) {
      if (speaker!==zone) cross(true);
      study();
      if (speaker!==zone) cross(true);
      checkedLater++;
    } else checkedFirst++;
    assert.equal(at().job?.ready,true,seed);
    apply(report);
  }
  assert.equal(at().space.foot.key,front,seed);
  assert.ok(at().job?.paid && !at().errands.length,seed);
  assert.ok(resolve(state,report,library).reason,seed);
  assert.equal(state.jug,jug+spec.reward,seed);
  assert.deepEqual(state.charges,stock,seed);
  if (speaker==='next') cross();
  if (!at().space.parts.find(p=>p.id==='chest')!.open) apply({type:'lid',open:true});
  apply({type:'take',id:'chest',item:stored.id});
  assert.deepEqual(at().deposits,[],seed);
  assert.equal(state.charges[stored.id],stored.charges,seed);
  apply({type:'go',to:start});
  assert.equal(state.at,start,seed);
  assert.equal(site.space.links[0]!.way,way,seed);
  directions.add(site.space.links[0]!.way);
  names.add(job.person);motives.add(job.motive);parts.add(job.inside.on);signs.add(sign);
  if (job.inside.speaker!=='entry') away++;
  if (job.inside.speaker===job.inside.zone) sameDeck++;
}
if(import.meta.main) {
  const count=Number(process.argv[2]??360),prefix=process.argv[3]??'又见面了';
  assert.ok(Number.isSafeInteger(count) && count>0,'请输入正整数委托数量。');
  // 统一取景时可传入同机位的正常视宽（格）。未测时只输出实距。
  const width=process.argv[4]===undefined?null:Number(process.argv[4]);
  assert.ok(width===null || Number.isFinite(width) && width>0);
  for(let i=0;i<count;i++) revisit(i,prefix,width);
  console.log({prefix,count,fieldErrors,simpleHuts,matchingTerrain,away,sameDeck,rotated,checkedFirst,checkedLater,byItem,detours,indoor,steps,parts:parts.size,
    names:names.size,motives:motives.size,directions:directions.size,signs:signs.size,delivered:delivered.size});
  assert.deepEqual(fieldErrors,[],'野地失败种子');
}
