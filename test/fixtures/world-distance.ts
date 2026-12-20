import assert from 'node:assert/strict';
import { validateLibrary, type Library } from '../../src/world/library.ts';
import { create, type Action } from '../../src/world/simulation.ts';
import { passengerNotes, serviceLine } from '../../src/world/travel.ts';
import { checkAccounts, swappedWatch, take } from './world-watch.ts';

// 调查和交接只按事实、方式与实际编号组合。将内容编号整组换掉，也换掉彼此的引用。
export function distanceKit(tag:string,offset=7,ticks=3,post=4) {
  const kit=swappedWatch(tag),c=kit.campaign;
  Object.assign(kit.opening,{souls:300,lampLife:850,sanity:100});
  kit.density={foes:0,devices:0};
  c.journeys=[{id:'through',name:tag+'夜班',detail:'车上不供灯。',lit:false,offset,daylight:18,ticks,post,fare:2}];
  c.postage={letter:2,parcel:3,record:4,greeting:tag+'的平安信。'};
  const rename=(rows:{id:string;name?:string}[],prefix:string)=>{
    const ids=new Map<string,string>();
    for(const [i,row] of rows.entries()) {
      const id=prefix+'-'+i;
      ids.set(row.id,id);row.id=id;
      if(row.name) row.name=tag+row.name;
    }
    return ids;
  };
  rename(kit.regions,'area');rename(kit.signs,'sign');
  rename(c.shipments,'load');rename(c.fleets,'fleet');rename(c.expeditions,'course');
  rename(c.stories,'case');rename(c.settlements,'agreement');
  const paths=rename(c.investigations,'evidence'),via=rename(c.handoffs,'method');
  for(const r of c.stories) r.paths=r.paths.map(k=>paths.get(k)!);
  for(const r of c.settlements) r.via=r.via.map(k=>via.get(k)!);
  kit.signs.forEach(v=>{v.text=tag+v.text;});
  c.expeditions.forEach(v=>{v.report=tag+v.report;});
  validateLibrary(kit);
  return kit;
}

// 每一步保留原动作，供存档、分支与迁移共用。取站点和人物时只依赖本次生成的地图。
export function investigate(seed:string,kit:Library,method:'carry'|'mail'|'witness'='carry') {
  const s=create(seed,kit),steps:Action[]=[];
  const {play,choose,go,rest,travel}=take(s,kit,steps);
  if(method==='witness') {
    const witness=Object.values(s.company.members).find(p=>!p.mind)!;
    choose('people/join/'+witness.id);
  }
  choose('story/start');
  // 每次换景后从已提交的状态按原案号重查证据，避免误读提交前的对象。
  let t=s.chronicle.thread!;
  const identity=t.id;
  play({type:'lamp'});
  t.trail.slice(1).forEach(go);
  play({type:'trace'});
  t.trail.slice(0,-1).reverse().forEach(go);
  t=s.chronicle.thread!;
  assert.equal(t.id,identity);
  assert.equal(t.step,'send',seed);
  assert.equal(t.proof.find(p=>p.kind==='trace')!.ref,s.troubles[t.site]!.id);
  const proof=structuredClone(t.proof.find(p=>p.kind==='trace')!);
  assert.deepEqual(s.map.sites[t.site]!.space.decks,[]);
  const handoff=kit.campaign.handoffs.find(h=>h.mode===method)!;
  choose('story/send/'+t.id+'/'+handoff.id);
  travel(t.target);
  t=s.chronicle.thread!;
  assert.equal(t.id,identity);
  assert.deepEqual(s.travel.away[t.origin]!.map.sites[t.site]!.space.decks,[]);
  assert.deepEqual(t.proof.find(p=>p.kind==='trace'),proof);
  if(method==='mail') {
    const m=s.travel.mail.find(v=>v.id===t.mail)!;
    assert.equal(m.kind,'record');assert.equal(m.fee,kit.campaign.postage.record);
    rest(Math.max(0,m.due-s.ticks));
    assert.equal(m.arrived,m.due);assert.equal(m.taken,false);
    choose('travel/receive/'+m.id);
    assert.equal(s.travel.mail.find(v=>v.id===m.id)!.received,s.chronicle.thread!.received);
  } else choose('story/present/'+t.id);
  travel(t.origin);
  t=s.chronicle.thread!;
  assert.equal(t.id,identity);
  assert.deepEqual(t.proof.find(p=>p.kind==='trace'),proof);
  assert.equal(t.step,'return',seed);
  return {s,steps,kit,t,home:t.origin,target:t.target};
}

type Trip=ReturnType<typeof investigate>;
export function finishTrip({s,steps,kit,t}:Trip,benefit='post') {
  const result=kit.campaign.settlements.find(v=>v.benefit===benefit && v.via.includes(t.handoff!) &&
    (!v.requires.length || t.proof.some(p=>v.requires.includes(p.kind))))!;
  take(s,kit,steps).choose('story/finish/'+t.id+'/'+result.id);
  const receipt=s.chronicle.complete.at(-1)!;
  assert.equal(receipt.id,t.id);assert.equal(receipt.settlement,result.id);
  assert.ok(receipt.opened<=receipt.sent && receipt.sent<=receipt.received && receipt.received<=receipt.closed);
  return receipt;
}

export function measure({s,steps,kit,t}:Trip) {
  const {choose,go,travel}=take(s,kit,steps);
  choose('story/archive');
  let chart=s.chronicle.charts.at(-1)!;
  t.trail.slice(1).forEach(go);
  choose('story/sea/mark/'+chart.id+'/trail');
  t.trail.slice(0,-1).reverse().forEach(go);
  travel(t.target);
  choose('story/sea/log/'+chart.id);
  choose('story/sea/compare/'+chart.id);
  chart=s.chronicle.charts.find(v=>v.id===chart.id)!;
  assert.equal(new Set(chart.logs.map(v=>v.fleet)).size,2);
  assert.deepEqual(chart.compared!.logs,chart.logs.map(v=>v.id));
  assert.equal(chart.sample!.id,chart.compared!.sample);
  return chart;
}

export function distanceBatch(count:number,tag:string) {
  const summary={count,ticks:0,tickets:0,legs:0,loads:0,reported:0,declined:0,letters:0,signatures:0};
  for(let n=0;n<count;n++) {
    const group=Math.floor(n/3),aid=['light','copy','stay'][group%3]!;
    const method=(['carry','mail','witness'] as const)[n%3]!;
    const kit=distanceKit(['汀','岬','湾'][(n+group)%3]!,[-9,0,7][(n+2*group)%3]!,1+n%4,1+n%5);
    if(n%2) kit.campaign.residentNames=['同名'];
    validateLibrary(kit);
    const trip=investigate(tag+'/'+n,kit,method);
    const {s,steps,t,home,target}=trip,{choose,travel,rest}=take(s,kit,steps);
    const supply=method==='witness' && group%2;
    finishTrip(trip,supply?'supply':'post');
    // 有独行不经营线，也有已返回原地时的异地入仓。
    if(n%2) {
      const single=kit.campaign.shipments.find(v=>v.count===1)!;
      choose('town/supply/'+target+'/'+single.id);
      const load=s.travel.shipments[0]!.loads[0]!;
      rest(load.due-s.ticks);
      assert.equal(load.received,load.due);summary.loads++;
    }
    if(aid==='stay') {
      choose('story/stay');summary.declined++;
      assert.equal(s.chronicle.archive,false);
    } else {
      const c=measure(trip);
      const plan=kit.campaign.expeditions.find(v=>v.aid===aid)!;
      choose('story/sea/send/'+c.id+'/'+plan.id);
      const run=c.crossing!;
      rest(run.due-s.ticks);
      assert.equal(run.returned,run.returns);assert.equal(run.arrived,run.due);
      choose('story/sea/read/'+c.id);
      const route=serviceLine(s,home);
      travel(home);
      assert.equal(s.travel.tickets.at(-1)!.report?.id,route.report?.id);
      assert.equal(s.travel.tickets.at(-1)!.legs.length,route.ticks);
      assert.equal(run.read,run.due);summary.reported++;
    }
    for(const v of s.travel.tickets) {
      assert.equal(v.end-v.start,v.legs.length,s.seed);
      assert.equal(v.legs.at(-1)!.passed,v.total);
      summary.legs+=v.legs.length;
    }
    if(t.witness) {
      const notes=passengerNotes(s,t.witness);
      assert.equal(notes.length,s.travel.tickets.reduce((sum,r)=>sum+r.legs.length,0));
      summary.signatures++;
    }
    assert.ok(s.hp,s.seed);
    checkAccounts(s);
    summary.letters+=s.travel.mail.length;summary.tickets+=s.travel.tickets.length;summary.ticks+=s.ticks;
  }
  return summary;
}

if(import.meta.main) {
  const count=Number(process.argv[2]??120);
  assert.ok(Number.isSafeInteger(count) && count>0);
  console.log(distanceBatch(count,process.argv[3]??'远行'));
}
