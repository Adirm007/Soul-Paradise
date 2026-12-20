import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pursuitLine, rescueTicks } from '../src/sanity.ts';
import { WorldGame } from './fixtures/generated.ts';
import { library, validateLibrary, type Library } from './fixtures/generated.ts';
import { memberLabel, witnessed } from '../src/world/company.ts';
import { records } from '../src/world/chronicle.ts';
import { create, observe, resolve } from '../src/world/simulation.ts';
import { address } from '../src/world/map.ts';
import { plan } from '../src/world/planning.ts';
import { areaSeed, serviceLine, stamp } from '../src/world/travel.ts';
import { seaJournal, warning } from '../src/world/voyage.ts';
import { pack, restore } from './fixtures/generated.ts';
import { journey, solo } from './fixtures/world-journey.ts';
import { take } from './fixtures/world-watch.ts';
import { distanceKit, finishTrip, investigate, measure } from './fixtures/world-distance.ts';

test('换资料时按新编号组装。空白原件、失配引用、相斥证据、漏掉独行及拒航路线均在建库前拦下',()=>{
  const original=library.campaign.fleets.find(v=>v.id==='slow-fire')!;
  assert.match(original.log,/左半边锅底/);
  assert.match(original.mark,/三层/);
  assert.match(original.finding,/两支船队/);
  assert.equal(original.object,'挂着绳网的粗陶油罐');
  const kit=distanceKit('换卷');
  const invalid:((k:Library)=>void)[]=[
    k=>{k.campaign.fleets.length=1;},
    k=>{k.campaign.fleets[0]!.id=k.campaign.fleets[1]!.id;},
    k=>{k.campaign.fleets[0]!.finding=' ';},
    k=>{k.campaign.expeditions[0]!.aid='light';},
    k=>{k.campaign.expeditions[1]!.ticks=0;},
    k=>{k.items.forEach(i=>{i.effects=i.effects.filter(e=>e.op!=='shine');});},
    k=>{k.campaign.shipments[0]!.count=0;},
    k=>{k.campaign.shipments[0]!.amount=-1;},
    k=>{k.campaign.shipments[0]!.fee=0.5;},
    k=>{k.campaign.postage.greeting='';},
    k=>{k.campaign.postage.record=1201;},
    k=>{k.campaign.postage.letter=-1;},
    k=>{k.campaign.stories[0]!.paths.push(library.campaign.investigations[0]!.id);},
    k=>{k.campaign.stories[0]!.need='rumour';},
    k=>{k.campaign.stories.forEach(v=>{v.need='report';});},
    k=>{k.campaign.investigations[0]!.proofs=['letter-words'];},
    k=>{Object.assign(k.campaign.investigations.at(-1)!,{proofs:['peace','won'],minimum:2});},
    k=>{k.campaign.handoffs.forEach(h=>{h.mode='witness';});},
    k=>{k.campaign.settlements[0]!.via.push('absent');},
    k=>{k.campaign.settlements.forEach(v=>{v.requires=['report'];});},
    k=>{k.signs[0]!.id=k.signs[1]!.id;},
    k=>{Object.assign(k.signs[0]!,{id:undefined});},
  ];
  for(const [i,change] of invalid.entries()) {
    const copy=structuredClone(kit);
    change(copy);
    assert.throws(()=>validateLibrary(copy),/世界资料/,String(i));
  }
  validateLibrary(kit);
});

test('同名同尾号的见证人分开签名。改名不重写原记录，失散、撤离或倒下不能让另一人代签',()=>{
  const kit=distanceKit('回廊',-7,3,4),s=create('两位见证人',kit);
  const {play,choose,panel,go,travel}=take(s,kit);
  const first='guest-'+'a'.repeat(19)+'1abcd',second='guest-'+'a'.repeat(19)+'2abcd';
  const identity={name:'同行人',nightborn:false,talent:'guide' as const,images:{},sheet:'a'.repeat(64)};
  for(const id of [first,second]) {
    play({type:'guest',move:'create',id,identity});
    choose('people/join/'+id);
  }
  choose('story/start');
  const t=s.chronicle.thread!,at=s.company.members[first]!;
  play({type:'lamp'});
  t.trail.slice(1).forEach(go);
  play({type:'trace'});
  const witnesses=t.proof.filter(v=>v.kind==='witness');
  assert.deepEqual(witnesses.map(v=>[v.person,v.ref]),[[first,first],[second,second]]);
  assert.equal(new Set(witnesses.map(v=>v.label)).size,2);
  assert.ok(witnesses[0]!.label.includes('1abcd'));
  t.trail.slice(0,-1).reverse().forEach(go);
  const method=kit.campaign.handoffs.find(v=>v.mode==='witness')!;
  const prefix='story/send/'+t.id+'/'+method.id+'/';
  const options=()=>panel().filter(v=>v.action.id.startsWith(prefix));
  assert.equal(new Set(options().map(v=>v.label)).size,2);
  choose(prefix+first);
  choose('story/revise/'+t.id);
  play({type:'guest',move:'update',id:first,identity:{...identity,name:'新署名'}});
  const signed=memberLabel(at,s);
  assert.ok(options().find(v=>v.action.id===prefix+first)!.label.includes(signed));
  choose(prefix+first);
  assert.ok(witnesses[0]!.label.includes('同行人'));
  assert.ok(t.entries[0]!.label.includes('同行人'));
  assert.equal(t.entries.at(-1)!.witness,first);
  const present='story/present/'+t.id;
  for(const absence of ['stay','removed','fallen'] as const) {
    const fork=structuredClone(s),step=take(fork,kit);
    if(absence==='stay') step.choose('people/stay/'+first);
    if(absence==='removed') step.play({type:'guest',move:'remove',id:first});
    if(absence==='fallen') {
      const p=fork.company.members[first]!;
      p.mind!.current=pursuitLine;p.pursuit=rescueTicks;
    }
    step.travel(t.target);
    if(absence==='fallen') {
      assert.equal(fork.company.members[first]!.alive,false);
      assert.deepEqual(fork.travel.tickets[0]!.crewIds,[second]);
    }
    assert.equal(fork.company.members[second]!.joined,true);
    assert.equal(resolve(fork,{type:'choose',id:present},kit).reason,'unavailable');
    step.choose('story/alone/'+t.id);
    step.choose(present);
    assert.equal(fork.chronicle.thread!.step,'return');
    assert.equal(fork.chronicle.thread!.witness,undefined);
    assert.deepEqual(fork.chronicle.thread!.proof,t.proof);
  }
  travel(t.target);
  const passed=s.ticks;
  choose(present);
  assert.equal(s.ticks,passed);
  assert.equal(t.entries.at(-1)!.witness,first);
  assert.ok(t.entries.at(-1)!.label.includes(signed));
  assert.equal(resolve(s,{type:'choose',id:present},kit).reason,'unavailable');
  assert.ok(witnessed(s,first,true)!.observations.some(v=>v.line.includes('当面作了证')));
  assert.ok(!witnessed(s,second,true)!.observations.some(v=>v.line.includes('当面作了证')));
  travel(t.origin);
  const agreement=kit.campaign.settlements.find(v=>v.benefit==='supply')!;
  choose('story/finish/'+t.id+'/'+agreement.id);
  assert.equal(s.chronicle.complete[0]!.witness,first);
  const history=records(s,kit).history[0]!;
  assert.ok(history.entries.some(line=>line.includes(stamp(s,t.target,passed)) && line.includes(signed)));
  assert.ok(history.entries.some(line=>line.includes(witnesses[0]!.label)));
});

test('先查哪一头，原地的日志都不换船。两份日志仍缺比尺，楼上木箱须开盖、亲自细看并在正面拓印',()=>{
  const kit=distanceKit('石库',-7),trip=investigate('木箱上的记号',kit);
  finishTrip(trip);
  const {s,target,home}=trip,reverse=structuredClone(s);
  const {choose,play,panel,travel,go}=take(s,kit);
  const other=take(reverse,kit);
  choose('story/archive');
  const chart=s.chronicle.charts[0]!,id=chart.id;
  other.travel(target);other.choose('story/archive');other.travel(home);other.choose('story/sea/log/'+id);
  travel(target);choose('story/sea/log/'+id);
  assert.deepEqual(chart.logs.map(({id,area,fleet})=>({id,area,fleet})),
    reverse.chronicle.charts[0]!.logs.map(({id,area,fleet})=>({id,area,fleet})).reverse());
  assert.equal(resolve(s,{type:'choose',id:'story/sea/compare/'+id},kit).reason,'unavailable');
  const sign=kit.signs.at(-1)!,name='比尺库',port=s.at;
  const room=plan(s,kit,{name,template:kit.places.find(v=>v.kind==='room')!.id,
    layout:{furniture:['counter','stool','chest'],rules:[]},
    zones:[{id:'stock',name:'核对室',style:'timber',from:'entry',way:'up',
      layout:{furniture:['crate','stool','chest'],rules:[]},clues:[{on:'chest',sign:sign.id,leads:'entry'}]}]},true);
  assert.ok(room.action && !room.fallback);
  play(room.action);
  const site=Object.values(s.map.sites).find(v=>v.name===name)!;
  assert.equal(site.id,address(areaSeed(s),site.x+','+site.y));
  assert.notEqual(site.id,address(areaSeed(s,home),site.x+','+site.y));
  go(site.id);
  const mark=()=>panel().find(o=>o.action.id.startsWith('story/sea/mark/'+id+'/'))?.action;
  const walk=(to:string)=>play({type:'walk',to:observe(s,kit).space.connections.find(v=>v.toDeck===to)!.to});
  walk('stock');assert.equal(mark(),undefined);
  play({type:'lid',open:true});assert.equal(mark(),undefined);
  play({type:'study',id:'chest'});
  const rub=mark()!;
  assert.ok(rub);
  play({type:'lid',open:false});
  assert.equal(resolve(s,rub,kit).reason,'unavailable');
  play({type:'lid',open:true});walk('entry');
  assert.equal(resolve(s,rub,kit).reason,'unavailable');
  walk('stock');
  play({type:'study',id:'stool'});
  play(rub);
  assert.ok(observe(s,kit).space.parts.find(p=>p.id==='chest')!.near);
  assert.equal(chart.sample!.sign,sign.id);assert.equal(chart.sample!.on,'chest');
  assert.equal(chart.sample!.zone,'stock');assert.equal(chart.sample!.site,site.id);
  assert.equal(chart.sample!.area,target);assert.ok(chart.sample!.mark.startsWith(sign.text));
  assert.equal(resolve(s,rub,kit).reason,'unavailable');
  walk('entry');go(port);
  const fleet=kit.campaign.fleets.find(f=>f.id===chart.logs[0]!.fleet)!;
  const notes=()=>seaJournal(s,kit)!.files[0]!.notes.join('');
  assert.ok(!notes().includes(fleet.finding));
  choose('story/sea/compare/'+id);
  assert.ok(notes().includes(fleet.finding) && notes().includes(sign.text));
  assert.equal(chart.compared!.sample,chart.sample!.id);
  assert.deepEqual(chart.compared!.logs,chart.logs.map(l=>l.id));
  assert.equal(chart.crossing,undefined);
});

test('船队返航、航报送达、送行地拆阅是三个时点。只给随后购票的两地改线或点灯，原票和第三地不变',()=>{
  for(const [aid,ticks] of [['copy',4],['light',3],['copy',1]] as const) {
    const kit=distanceKit('岸线',-7,ticks,5);
    const trip=investigate('送行/'+aid+'/'+ticks,kit,'witness');
    finishTrip(trip);
    const chart=measure(trip),{s,t,home,target}=trip;
    const {choose,travel,play,rest,panel}=take(s,kit);
    const other=kit.regions.find(v=>v.id!==home && v.id!==target)!.id;
    const spec=kit.campaign.expeditions.find(v=>v.aid===aid)!;
    const prefix='story/sea/send/'+chart.id+'/'+spec.id;
    const action=panel().find(o=>o.action.id===prefix || o.action.id.startsWith(prefix+'/'))!.action;
    const old=structuredClone(s.travel.tickets),items={...s.charges};
    play(action);
    const run=chart.crossing!;
    assert.equal(run.area,target);assert.equal(run.site,s.at);
    assert.equal(run.post,4);assert.equal(run.due,run.returns+4);
    assert.equal(run.returns,run.sent+spec.ticks);
    assert.equal(resolve(s,action,kit).reason,'unavailable');
    if(aid==='light') {
      assert.ok(run.item);items[run.item]!--;
    } else assert.equal(run.item,undefined);
    assert.deepEqual(s.charges,items);
    if(aid==='light') choose('story/stay');
    const request={type:'choose',id:'story/sea/read/'+chart.id} as const;
    const notes=()=>seaJournal(s,kit)!.files[0]!.notes.join('');
    rest(spec.ticks);
    assert.equal(run.returned,run.returns);assert.equal(run.arrived,undefined);
    assert.equal(resolve(s,request,kit).reason,'unavailable');
    const elsewhere=structuredClone(s),branch=take(elsewhere,kit);
    branch.travel(home);branch.rest(run.due-elsewhere.ticks);
    assert.equal(elsewhere.chronicle.charts[0]!.crossing!.arrived,run.due);
    assert.equal(resolve(elsewhere,request,kit).reason,'unavailable');
    assert.equal(elsewhere.travel.tickets.at(-1)!.report,undefined);
    rest(run.post+1);
    assert.equal(run.arrived,run.due);
    assert.ok(!notes().includes(spec.report));
    assert.equal(serviceLine(s,home).report,null);
    const at=s.ticks;
    play(request);
    assert.equal(run.read,at);assert.ok(notes().includes(spec.report));
    for(const date of [run.returns,run.due,at]) assert.ok(notes().includes(stamp(s,target,date)));
    assert.equal(resolve(s,request,kit).reason,'unavailable');
    const line=serviceLine(s,home);
    assert.equal(line.ticks,aid==='copy'?Math.max(1,ticks-1):ticks);
    assert.equal(line.lit,aid==='light');
    assert.deepEqual(serviceLine(s,target,home),line);
    assert.equal(serviceLine(s,other).report,null);
    assert.deepEqual(s.travel.tickets,old);
    play({type:'lamp'});
    travel(home);
    const actual=s.travel.tickets.at(-1)!;
    assert.equal(actual.total,line.ticks);
    assert.equal(actual.report?.id,ticks>1?run.id:undefined);
    assert.ok(actual.legs.every(v=>v.lit===(aid==='light')));
    assert.equal(notes().includes('采用航报的票根'),ticks>1);
    assert.equal(witnessed(s,t.witness!,true)!.observations.some(v=>v.line.includes('按航报')),ticks>1);
  }
});

test('谢绝远航可早于调档，也可在抄过日志后。独行者不建营地、不邀人仍能继续下一程',()=>{
  const kit=distanceKit('淡水'),trip=investigate('留在岸上',kit);
  finishTrip(trip);
  for(const opened of [true,false]) {
    const s=structuredClone(trip.s),{choose,panel,travel}=take(s,kit);
    if(opened) choose('story/archive');
    choose('story/stay');
    const journal=seaJournal(s,kit)!;
    assert.equal(journal.declined,true);assert.ok(journal.declinedAt.includes(stamp(s,trip.home,s.ticks)));
    assert.equal(journal.warning,opened?warning:'');
    assert.equal(journal.files.length,Number(opened));assert.deepEqual(journal.unopened,[]);
    assert.equal(resolve(s,{type:'choose',id:'story/stay'},kit).reason,'unavailable');
    travel(trip.target);
    assert.ok(!panel().some(o=>/^story\/(?:archive|sea\/|stay)/.test(o.action.id)));
    choose('story/start');
    assert.equal(s.chronicle.thread!.origin,trip.target);
    assert.deepEqual(s.society.stations,{});
    assert.ok(s.travel.tickets.every(v=>v.crewIds.length===0));
  }
});

function sequel(need:'ticket'|'report') {
  const kit=distanceKit('旧表',7,2,4),c=kit.campaign;
  c.stories=[c.stories.find(v=>v.need==='trace')!,c.stories.find(v=>v.need===need)!];
  c.town.stock=120;
  validateLibrary(kit);
  return kit;
}

test('路单续篇核对真实的两地交接。专信、未领回邮和其他地区的签收单都不能代替，底单不抄附言',()=>{
  const kit=sequel('ticket'),trip=investigate('续查路单',kit,'mail');
  const {s,target,home}=trip,{choose,travel,play,rest,go}=take(s,kit);
  const old=finishTrip(trip);
  const other=kit.regions.find(r=>r.id!==home && r.id!==target)!.id;
  const id='guest-'+'b'.repeat(24),secret='只有本人知道的落款';
  // 先在对象地留一位收信人，寄出一封回到原地的普通信；另一地的信到了也不能算交接。
  play({type:'choose',id:'travel/post/'+other,words:secret});
  travel(target);
  play({type:'guest',move:'create',id,identity:{name:'收信人',nightborn:true,talent:'guide',images:{},sheet:'b'.repeat(64)}});
  play({type:'choose',id:'travel/post/'+home,words:secret});
  const ordinary=s.travel.mail.at(-1)!;
  travel(home);
  play({type:'choose',id:'travel/letter/'+target+'/'+id,words:secret});
  const privateMail=s.travel.letters[0]!;
  choose('town/supply/'+target+'/'+kit.campaign.shipments.find(v=>v.count===1)!.id);
  const shipment=s.travel.shipments[0]!.loads[0]!;
  choose('story/start');
  const t=s.chronicle.thread!;
  assert.equal(t.story,kit.campaign.stories[1]!.id);assert.equal(t.target,target);
  assert.ok(!t.proof.some(v=>v.ref===old.mail));
  if(!s.visited.includes(t.site)) {
    assert.equal(t.proof.length,0);
    t.trail.slice(1).forEach(go);
    assert.ok(!t.proof.some(v=>v.kind==='ticket'));
    t.trail.slice(0,-1).reverse().forEach(go);
  }
  rest(privateMail.sent+2*privateMail.post+privateMail.seal-s.ticks);
  const proof=(kind:string)=>t.proof.find(v=>v.kind===kind);
  assert.equal(proof('ticket')!.ref,s.travel.tickets.at(-1)!.id);
  assert.equal(proof('shipment')!.ref,shipment.id);
  assert.equal(proof('reply'),undefined);assert.equal(proof('freight'),undefined);
  assert.equal(ordinary.taken,false);
  assert.equal(t.step,'send');
  const detour=structuredClone(s),alternate=take(detour,kit);
  const unrelated=detour.travel.mail.find(m=>m.to===other)!;
  alternate.travel(other);alternate.choose('travel/receive/'+unrelated.id);alternate.travel(home);
  assert.ok(unrelated.taken);
  assert.ok(!detour.chronicle.thread!.proof.some(p=>p.kind==='freight'));
  assert.equal(detour.chronicle.thread!.proof.find(p=>p.kind==='ticket')!.ref,proof('ticket')!.ref);
  choose('travel/receive/'+ordinary.id);
  assert.equal(proof('freight')!.ref,ordinary.id);
  choose('travel/collect/'+privateMail.id);
  assert.equal(proof('reply')!.ref,privateMail.id);
  assert.ok(!JSON.stringify(records(s,kit)).includes(secret));
  const method=kit.campaign.handoffs.find(v=>v.mode==='mail')!;
  const send={type:'choose',id:'story/send/'+t.id+'/'+method.id,words:secret} as const;
  play(send);
  assert.equal(resolve(s,send,kit).reason,'unavailable');
  const mail=s.travel.mail.at(-1)!;
  assert.equal(mail.dossier,t.id);assert.equal(mail.kind,'record');
  assert.equal(mail.fee,kit.campaign.postage.record);
  travel(target);rest(mail.due-s.ticks);
  choose('travel/receive/'+mail.id);travel(home);
  const reduced=kit.campaign.settlements.find(v=>v.requires.includes('freight'))!;
  const firstFare=s.travel.tickets.at(-1)!.fare;
  choose('story/finish/'+t.id+'/'+reduced.id);
  assert.equal(serviceLine(s,target).fare,firstFare-1);
  assert.equal(serviceLine(s,home,target).fare,firstFare-1);
  assert.equal(serviceLine(s,other).fare,firstFare);
  assert.ok(!JSON.stringify(s.chronicle.complete).includes(secret));
  assert.equal(s.chronicle.complete.at(-1)!.mail,mail.id);
  assert.equal(s.chronicle.complete.at(-1)!.entries.filter(v=>v.mail===mail.id).length,2);
});

test('航报续篇须拆阅并到过指定现场。下一程用新班次，原始航报、续篇与票根引用同一编号',()=>{
  const kit=sequel('report'),trip=investigate('海图背面',kit);
  finishTrip(trip);
  const c=measure(trip),{s,home,target}=trip,{choose,go,rest,travel}=take(s,kit);
  choose('story/sea/send/'+c.id+'/'+kit.campaign.expeditions.find(v=>v.aid==='copy')!.id);
  const run=c.crossing!;
  rest(run.due-s.ticks);
  const waiting=structuredClone(s),unread=take(waiting,kit);
  unread.travel(home);unread.choose('story/start');
  assert.equal(waiting.chronicle.thread!.story,kit.campaign.stories[0]!.id);
  choose('story/sea/read/'+c.id);travel(home);
  const ticket=s.travel.tickets.at(-1)!;
  assert.equal(ticket.report!.id,run.id);
  choose('story/start');
  const t=s.chronicle.thread!;
  assert.equal(t.story,kit.campaign.stories[1]!.id);assert.equal(t.target,target);
  if(!s.visited.includes(t.site)) {
    assert.ok(!t.proof.some(v=>v.kind==='report'));
    t.trail.slice(1).forEach(go);
    assert.ok(!t.proof.some(v=>v.kind==='report'));
    t.trail.slice(0,-1).reverse().forEach(go);
  }
  assert.equal(t.step,'send');
  assert.equal(t.proof.find(v=>v.kind==='report')!.ref,run.id);
  assert.equal(t.proof.find(v=>v.kind==='ticket')!.ref,ticket.id);
  assert.ok(records(s,kit).current!.steps.some(v=>v.title.includes('海陆班次') && v.count===2));
  const carry=kit.campaign.handoffs.find(v=>v.mode==='carry')!;
  choose('story/send/'+t.id+'/'+carry.id);travel(target);choose('story/present/'+t.id);travel(home);
  choose('story/finish/'+t.id+'/'+kit.campaign.settlements.find(v=>v.requires.includes('report'))!.id);
  assert.equal(s.chronicle.complete.length,2);
  assert.equal(s.chronicle.charts.length,1);
  assert.deepEqual(seaJournal(s,kit)!.unopened,[]);
  assert.equal(serviceLine(s,target).ticks,1);
});

for(const [seed,tag] of [['留在柜台的航报','回水'],['港口晚班','岩湾']] as const)
test('同版迁移前保留未拆分支，预览不读出航报，重开后再按原件结算一次 · '+tag,t=>{
  const root=mkdtempSync(join(tmpdir(),'soul-sailing-')),file=join(root,'world.sqlite');
  t.after(()=>rmSync(root,{recursive:true,force:true}));
  const kit=distanceKit(tag,-3,3,4),trip=investigate(seed,kit,'mail');
  finishTrip(trip);
  const c=measure(trip),{s,steps,home}=trip;
  const plan=kit.campaign.expeditions.find(v=>v.aid==='light')!;
  const {choose,rest}=take(s,kit,steps);
  choose('story/sea/send/'+c.id+'/'+plan.id);
  rest(c.crossing!.due-s.ticks);
  const read={type:'choose',id:'story/sea/read/'+c.id} as const;
  const game=new WorldGame(file,{kit,seed});
  let delivered:ReturnType<WorldGame['open']>,withheld:typeof delivered;
  try {
    const actor=journey(game);
    for(const step of steps) actor.send(step);
    const sealed=actor.read();
    assert.equal(sealed.scene.sea!.files[0]!.report,false);
    assert.ok(!JSON.stringify(sealed.scene.sea).includes(plan.report));
    const preview=game.preview({...solo,expectedVersion:sealed.state.version,action:read});
    assert.ok(preview.turn && !JSON.stringify(preview).includes(plan.report));
    assert.deepEqual(actor.read(),sealed);
    withheld=game.branch(solo,sealed.state.version,'unread');
    actor.send(read);actor.send(read,false);
    actor.send({type:'choose',id:'travel/depart/'+home});
    while(actor.read().scene.road) actor.send({type:'choose',id:'travel/on'});
    delivered=actor.read();
    assert.equal(delivered.scene.tickets[0]!.report,c.crossing!.id);
    assert.ok(delivered.scene.sea!.files[0]!.notes.some(line=>line.includes(plan.report)));
    // 未拆分支仍在原步，只有共用目录中的主支推进到了回城后的步数。
    withheld={...withheld,branches:withheld.branches.map(b=>b.branchId==='main'?{...b,version:delivered.state.version}:b)};
    assert.deepEqual(journey(game,'unread').read(),withheld);
  } finally {game.close();}
  const bundle=pack(file,kit),dir=join(root,'转移'),next=join(dir,'world.sqlite');
  restore(bundle,dir,kit);
  assert.deepEqual(pack(next,kit),bundle);
  const game2=new WorldGame(next,{kit});
  try {
    const branch=journey(game2,'unread');
    assert.deepEqual(game2.open(solo),delivered);
    assert.deepEqual(branch.read(),withheld);
    branch.send({type:'choose',id:'story/stay'});
    branch.send(read);branch.send(read,false);
    const after=branch.read();
    assert.equal(after.scene.sea!.declined,true);
    assert.equal(after.scene.sea!.files[0]!.report,true);
    assert.ok(after.scene.tickets.every(v=>!v.report));
    const branches=delivered.branches.map(b=>b.branchId==='unread'?{...b,version:withheld.state.version+2}:b);
    assert.deepEqual(game2.open(solo),{...delivered,branches});
  } finally {game2.close();}
});
