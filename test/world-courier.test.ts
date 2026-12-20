import {prose} from './fixtures/world-journey.ts';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdtempSync,rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { previewGuest } from '../src/guest-files.ts';
import { WorldGame } from './fixtures/generated.ts';
import { library,validateLibrary,type Library } from './fixtures/generated.ts';
import { create,observe,resolve,type Action,type State } from '../src/world/simulation.ts';
import { localTime,passengerNotes,roadReserve,serviceLine } from '../src/world/travel.ts';
import { witnessed } from '../src/world/company.ts';
import { personalMail,readLetter } from '../src/world/courier.ts';
import { pursuitLine,rescueTicks } from '../src/sanity.ts';
import { shineDuration } from '../src/world/illumination.ts';
import { navigation,position } from '../src/world/space.ts';
import { check,checksum,pack,restore } from './fixtures/generated.ts';
import { journey,solo,conversation } from './fixtures/world-journey.ts';
import { checkAccounts,swappedWatch,take,watchRoute } from './fixtures/world-watch.ts';
import { distanceKit } from './fixtures/world-distance.ts';

const away=(s:State)=>Object.keys(s.travel.services).find(id=>id!==s.map.area.id)!;
const choose=(id:string)=>({type:'choose',id} as const);
function refused(s:State,kit:Library,action:Action,reason:string) {
  const before=structuredClone(s);
  assert.equal(resolve(s,action,kit).reason,reason);
  assert.deepEqual(s,before);
}

test('不同班次上车前要留足跨日的三餐。前进和折返各按实际经过的清晨扣一次',()=>{
  for(const [i,line] of library.campaign.journeys.entries()) for(const seed of ['独行','夜行']) {
    const kit=structuredClone(library);
    kit.campaign.journeys=[{...line}];
    const {dayCost}=kit.opening,spare=i%dayCost;
    kit.opening.souls=1+line.fare+dayCost+spare;
    kit.opening.lampLife=46;
    validateLibrary(kit);
    const s=create(seed+line.id,kit),to=away(s);
    const {play,rest}=take(s,kit);
    const depart=choose('travel/depart/'+to);
    const poor=structuredClone(s),low=take(poor,kit);
    low.choose('town/fund');low.play({type:'lamp'});low.rest(46);
    assert.equal(poor.jug,line.fare+spare);
    refused(poor,kit,depart,'journey_rations');
    play({type:'lamp'});rest(46);play(depart);
    assert.equal(s.travel.road?.route.id,line.id);
    assert.equal(s.jug,dayCost+spare);
    assert.equal(roadReserve(s,kit),dayCost);
    assert.equal(observe(s,kit).road!.reserved,dayCost);
    for(const direction of ['on','back']) {
      const branch=structuredClone(s),trip=take(branch,kit);
      while(branch.travel.road) trip.choose('travel/'+direction);
      assert.equal(branch.map.area.id,direction==='on'?to:s.travel.home);
      assert.equal(branch.ticks,46+(direction==='on'?line.ticks:2));
      assert.equal(branch.jug,spare);
      assert.equal(branch.consumed,1+line.fare+dayCost);
      assert.equal(branch.society.areas[s.travel.home]!.days.length,1);
      checkAccounts(branch);
    }
  }
});

test('改变方向会改变到站时刻。只拒绝缺粮的走法，已买的票仍能到站',()=>{
  for(const dir of ['on','back']) {
    const kit=swappedWatch('旧表');
    kit.campaign.journeys.forEach(j=>Object.assign(j,{ticks:4,fare:2}));
    kit.opening.souls=3;kit.opening.lampLife=43;
    const s=create('最后一班'+dir,kit),to=away(s);
    const {play,rest,choose:move}=take(s,kit);
    play({type:'lamp'});rest(43);move('travel/depart/'+to);
    move('travel/on');move('travel/'+dir);
    assert.equal(s.ticks,46);
    assert.equal(s.jug,0);
    assert.equal(roadReserve(s,kit),0);
    refused(s,kit,choose(dir==='on'?'travel/back':'travel/on'),'journey_rations');
    const guide=observe(s,kit).counter;
    assert.deepEqual(guide?.step?.action,choose('travel/'+dir));
    move('travel/'+dir);
    assert.equal(s.travel.road,null);
    assert.equal(s.map.area.id,dir==='on'?to:s.travel.home);
    assert.equal(s.ticks,47);
  }
});

test('两次改向只买一张票。逐段记录真实里程、跨日三餐和乘员，不向同名留守者追写到站见闻',()=>{
  const kit=distanceKit('晚风',-9,4,5);
  kit.campaign.residentNames=['阿渡'];
  const s=create('去而复返',kit),to=away(s),third=kit.regions.find(v=>![to,s.map.area.id].includes(v.id))!;
  const {play,choose:move,rest,panel}=take(s,kit);
  const passengers=Object.values(s.company.members);
  const who=passengers.find(p=>!p.mind)!,other=passengers.find(p=>p.id!==who.id)!;
  move('people/join/'+who.id);
  play({type:'lamp'});rest(44);
  move('travel/post/'+third.id);
  const start=s.jug;
  move('travel/depart/'+to);
  assert.deepEqual(observe(s,kit).freight[0]!.guide!.step!.action,choose('travel/on'));
  move('travel/on');
  play({type:'lamp'});
  move('travel/back');
  const history=passengerNotes(s,who.id);
  assert.equal(history.length,3);
  assert.ok(history.at(-1)!.line.includes('折回'));
  assert.deepEqual(observe(s,kit).freight[0]!.guide!.step!.action,choose('travel/back'));
  assert.equal(roadReserve(s,kit),kit.opening.dayCost);
  play({type:'lamp'});
  move('travel/on');move('travel/on');move('travel/on');
  const ticket=s.travel.tickets[0]!;
  assert.equal(ticket.result,'arrived');assert.equal(ticket.turns,2);
  assert.equal(ticket.end-ticket.start,6);
  assert.deepEqual(ticket.crewIds,[who.id]);
  assert.deepEqual(ticket.legs.map(v=>v.passed),[1,2,1,2,3,4]);
  assert.deepEqual(ticket.legs.map(v=>v.lit),[true,true,false,true,true,true]);
  assert.deepEqual(ticket.legs.map(v=>v.meal),[0,0,0,kit.opening.dayCost,0,0]);
  assert.equal(start-s.jug,ticket.fare+ticket.meals);
  assert.deepEqual(passengerNotes(s,who.id).slice(0,3),history);
  assert.ok(passengerNotes(s,who.id).at(-1)!.line.includes('到达'+s.map.area.name));
  assert.ok(!passengerNotes(s,who.id).some(v=>v.line.includes('三餐扣')));
  assert.deepEqual(passengerNotes(s,other.id),[]);
  assert.equal(observe(s,kit).tickets[0]!.steps.length,6);
  assert.ok(panel().some(o=>o.action.id==='travel/depart/'+third.id));
});

test('途中倒下仍留在原签名，只记本人走过的段。旅人已超期时前进和折返都不能再借灯或安慰',()=>{
  const kit=distanceKit('连夜',-3,4,4),s=create('两人一车',kit);
  const {play,choose:move,travel}=take(s,kit);
  const people=Object.values(s.company.members);
  const calm=people.find(p=>!p.mind)!,weak=people.find(p=>p.mind)!;
  move('people/join/'+weak.id);move('people/join/'+calm.id);
  play({type:'lamp'});move('travel/depart/'+away(s));
  weak.mind!.current=pursuitLine;
  const late=structuredClone(s);
  late.sanity.current=pursuitLine;late.pursuit=rescueTicks;
  for(const direction of ['on','back']) {
    refused(late,kit,choose('travel/'+direction+'/rescue/'+calm.id),'unavailable');
    refused(late,kit,choose('travel/'+direction+'/comfort/'+weak.id),'unavailable');
  }
  weak.pursuit=rescueTicks;
  move('travel/on');move('travel/on');move('travel/on');
  const ticket=s.travel.tickets[0]!;
  assert.ok(!weak.alive && ticket.crewIds.includes(weak.id));
  const steps=observe(s,kit).tickets[0]!.steps;
  assert.match(steps[1]!,/没有继续这一段/);
  assert.equal(steps.filter(line=>line.includes('没有继续这一段')).length,1);
  assert.equal(passengerNotes(s,weak.id).length,1);
  assert.ok(!passengerNotes(s,weak.id)[0]!.line.includes('到达'));
  assert.equal(passengerNotes(s,calm.id).length,4);
  travel(s.travel.home);
  assert.deepEqual(s.travel.tickets[1]!.crewIds,[calm.id]);
  assert.equal(passengerNotes(s,weak.id).length,1);
});

test('在途补油、给前哨赠魂与清晨用餐共用余额，拒绝时不动当班人的钱和回音',()=>{
  for(const spare of [0,1,3]) {
    const kit=swappedWatch('雾海');
    kit.density.foes=0;
    kit.campaign.journeys.forEach(j=>Object.assign(j,{ticks:3,fare:2}));
    kit.opening.lampLife=46;
    kit.opening.souls=1+kit.campaign.town.camp+2+kit.opening.dayCost+spare;
    const route=watchRoute('晚车'+spare,kit),s=create(route.seed,kit);
    const {play,go,rest,choose:move}=take(s,kit);
    play({type:'lamp'});rest(42);go(route.at);move('town/camp');move('town/post');go(route.home);
    assert.equal(s.ticks,46);
    move('travel/depart/'+away(s));
    const station=s.society.stations[route.at]!,call=observe(s,kit).calls.pending[0]!;
    const give=choose('faith/give/'+call.id);
    if(spare<3) refused(s,kit,give,'journey_rations');
    else play(give);
    if(spare===1) play({type:'lamp'});
    else refused(s,kit,{type:'lamp'},'journey_rations');
    assert.equal(station.watch.pot,spare===3?3:0);
    assert.equal(s.jug,kit.opening.dayCost);
    move('travel/on');
    assert.equal(s.jug,0);
    const daily=s.society.areas[s.travel.home]!.days.at(-1)!;
    assert.equal(station.watch.pot+daily.donated,spare===3?3:0);
    move('travel/on');checkAccounts(s);
  }
});

function postOffice(tag:string) {
  const kit=swappedWatch(tag);
  kit.campaign.journeys.forEach(j=>Object.assign(j,{ticks:2,post:4,offset:0,daylight:18}));
  Object.assign(kit.campaign.courier,{fee:2,seal:2,used:tag+'的灯已经点好了。'});
  validateLibrary(kit);
  return kit;
}

test('替换邮费、封装时间和答复时拒绝空白、负数和越界的资料',()=>{
  for(const bad of [{fee:0},{fee:0.5},{seal:-1},{seal:25},{used:''},{missing:' '},{blocked:undefined}]) {
    const kit=postOffice('杉木');
    Object.assign(kit.campaign.courier,bad);
    assert.throws(()=>validateLibrary(kit));
  }
});

test('普通平安信和托运分别计费，异地天未亮时不代签。行囊满、重领和余额不足均不动账',()=>{
  const kit=distanceKit('小满',-8,2,4),s=create('前一日的回执',kit);
  const {play,rest,travel}=take(s,kit),dest=away(s);
  const item=kit.items[0]!,tag=kit.campaign.postage;
  const parcel=choose('travel/ship/'+dest+'/'+item.id);
  const poor=structuredClone(s);poor.jug=tag.parcel-1;
  refused(poor,kit,parcel,'insufficient');
  const balance=s.jug,words='第三件放在最里面。';
  play(choose('travel/post/'+dest));play({...parcel,words});
  assert.equal(balance-s.jug,tag.parcel+tag.letter);
  assert.deepEqual(s.travel.mail.map(m=>[m.kind,m.fee,m.words]),[
    ['letter',tag.letter,tag.greeting],['parcel',tag.parcel,words],
  ]);
  const m=s.travel.mail[1]!,receive=choose('travel/receive/'+m.id);
  assert.equal(m.service,kit.campaign.journeys[0]!.id);
  travel(dest);rest(m.due-s.ticks);
  assert.ok(!localTime(s).sunny);
  refused(s,kit,receive,'unavailable');
  assert.equal(m.arrived,m.due);assert.equal(m.received,undefined);
  play({type:'lamp'});
  const full=structuredClone(s);
  take(full,kit).play({type:'supply',id:item.id});
  refused(full,kit,receive,'full');
  rest(1);play(receive);refused(s,kit,receive,'unavailable');
  assert.equal(m.received,m.due+1);
  assert.equal(s.charges[item.id],item.charges);
  assert.equal(s.travel.letters.length,0);assert.equal(s.travel.mail[0]!.taken,false);
  const status=observe(s,kit).freight.find(v=>v.id===m.id)!;
  assert.equal(status.fee,tag.parcel);assert.equal(status.kind,'parcel');
  assert.equal(status.guide,null);assert.equal(status.receipt,m.reply);
});

test('普通信和实物按目的地时间到站。回执从签收后可查，不进私人邮袋',()=>{
  for(const offset of [-6,8]) {
    const kit=postOffice('湖岸');
    kit.campaign.journeys.forEach(line=>line.offset=offset);
    const s=create('转运'+offset,kit),to=away(s),{play,rest,travel}=take(s,kit);
    const item=kit.items[0]!,words='请留到下午再取';
    play({type:'lamp'});
    play(choose('travel/post/'+to));play({...choose('travel/ship/'+to+'/'+item.id),words});
    const manifest=()=>observe(s,kit).freight;
    const parcel=manifest().find(v=>v.words===words)!;
    const receive=choose('travel/receive/'+parcel.id);
    assert.equal(s.charges[item.id],item.charges-1);
    assert.equal(manifest().length,2);
    assert.ok(manifest().every(v=>!v.ready && !v.taken && !v.receipt));
    rest(serviceLine(s,to).post);
    assert.ok(manifest().every(v=>v.ready && !v.receipt));
    const arrival=localTime(s,to).clock;
    assert.ok(manifest().every(v=>v.clock.includes(arrival)));
    refused(s,kit,receive,'unavailable');
    travel(to);play(receive);refused(s,kit,receive,'unavailable');
    assert.equal(s.charges[item.id],item.charges);
    const signed=manifest().find(v=>v.id===parcel.id)!;
    assert.ok(signed.taken && signed.receipt && !signed.ready);
    assert.ok(signed.receipt.includes(arrival) && signed.clock.includes(localTime(s).clock));
    assert.equal(signed.words,words);
    assert.ok(manifest().some(v=>v.id!==parcel.id && v.ready));
    assert.equal(observe(s,kit).mailbox.length,0);
  }
});

// 留守者先亲自爬到新房。分支里旅人可以赶在送信人之前回来，改动人或通路。
function leaveAddress(tag:string,way:'up'|'down',bonded=false) {
  const kit=postOffice(tag),s=create(tag,kit),home=s.travel.home,port=s.at;
  const {play,go,travel}=take(s,kit);
  const who=Object.values(s.company.members).find(p=>!p.mind)!.id;
  play(choose('people/join/'+who));
  const name=tag+'修理店',template=kit.places.find(v=>v.kind==='room')!.id;
  play({type:'explore',from:port,idea:{name,template,
    layout:{furniture:['stool','barrel','crate'],rules:[]},
    zones:[{from:'entry',id:'store',name:tag+'仓间',way,access:'ladder',style:'stone',
      layout:{furniture:['cot','stool','basket'],rules:[]}}]}});
  const site=Object.values(s.map.sites).find(v=>v.name===name)!;
  const walk=(to:string)=>play({type:'walk',to:observe(s,kit).space.connections.find(v=>v.toDeck===to)!.to});
  play({type:'lamp'});go(site.id);walk('store');
  if(bonded) {
    const target=observe(s,kit).targets.find(p=>p.id===who)!;
    play({type:'bond',id:who,delta:40,moment:target.moment,words:'一起爬下来核对了货单。'});
  }
  play(choose('people/stay/'+who));walk('entry');go(port);
  const office=away(s);
  travel(office);
  const item=kit.items.find(i=>shineDuration(i)>1)!;
  const id='travel/letter/'+home+'/'+who;
  assert.equal(witnessed(s,who),undefined);
  return {s,kit,site,home,port,office,who,item,id,send:choose(id+'/'+item.id)};
}

test('留守者和已记住的结缘地都指向实际房间。隔着地门先开门，再爬梯，重逢同行后仍能找回原地',()=>{
  const {s,kit,home,port,site,who}=leaveAddress('山坡','down',true);
  const {play}=take(s,kit);
  const guides=()=>{
    const {party,bonds}=observe(s,kit);
    return {person:party.find(p=>p.id===who)!.guide,bond:bonds.find(b=>b.id===who)!.guide};
  };
  const next=()=>{
    const {person,bond}=guides();
    assert.ok(person?.step && bond?.step);
    assert.deepEqual(person.step.action,bond.step.action);
    return person.step.action;
  };
  assert.deepEqual(next(),choose('travel/depart/'+home));
  play(next());
  assert.deepEqual(next(),choose('travel/on'));
  play(next());
  assert.deepEqual(next(),observe(s,kit).exits.find(e=>e.id===site.id)!.action);
  play(next());
  const hatch={type:'hatch',from:site.id,zone:'entry',to:'store',open:false} as const;
  play(hatch);play({type:'lamp'});
  assert.equal(guides().person?.step,null);
  assert.match(guides().person!.label,/点灯|照亮/);
  play({type:'lamp'});
  assert.deepEqual(next(),{...hatch,open:true});
  play(next());
  assert.equal(next().type,'walk');
  play(next());
  assert.equal(guides().person,null);
  assert.ok(guides().bond?.here);
  play(choose('people/join/'+who));
  play({type:'walk',to:observe(s,kit).space.connections.find(v=>v.toDeck==='entry')!.to});
  play({type:'go',to:port});
  assert.equal(guides().person,null);
  assert.deepEqual(guides().bond?.step?.action,observe(s,kit).exits.find(e=>e.id===site.id)!.action);
});

test('在梯子中间记下的结缘地保留实际落脚点。两端都能带回同一位置',()=>{
  const {s,kit,site,home,who}=leaveAddress('风帽','up');
  const {travel,go,play}=take(s,kit);
  travel(home);go(site.id);
  const walk=(to:string)=>play({type:'walk',to:observe(s,kit).space.connections.find(v=>v.toDeck===to)!.to});
  walk('store');play(choose('people/join/'+who));
  const edge=site.space.links[0]!,mid=position(edge.path[Math.floor(edge.path.length/2)]!);
  play({type:'walk',to:mid});
  const target=observe(s,kit).targets.find(p=>p.id===who)!;
  play({type:'bond',id:who,delta:40,moment:target.moment,words:'我在爬梯上扶了你一把。'});
  const guide=()=>observe(s,kit).bonds.find(b=>b.id===who)!.guide!;
  assert.ok(guide().here);
  for(const end of ['entry','store']) {
    walk(end);
    assert.deepEqual(guide().step?.action,{type:'walk',to:mid});
    play(guide().step!.action);
    assert.equal(position(site.space.foot),mid);
    assert.ok(guide().here);
  }
});

test('同一段送到同一房间的灯只用一份。收件人按先后看到明暗，普通托运、原信、回邮各自记账',()=>{
  for(const way of ['up','down'] as const) {
    const {s,kit,site,home,who,item,id,send}=leaveAddress(way==='up'?'银铃':'铜铃',way);
    const {play,rest}=take(s,kit);
    const {fee,seal,used,kept}=kit.campaign.courier,post=serviceLine(s,home).post;
    const stock=s.charges[item.id]!,start=s.ticks,jug=s.jug;
    const words='明天会有一场雨';
    const room=site.space.decks.find(d=>d.id==='store')!;
    const unlit=kit.items.find(i=>!shineDuration(i))!;
    refused(s,kit,choose(id+'/'+unlit.id),'unavailable');
    play(choose('travel/ship/'+home+'/'+unlit.id));
    play(choose(id));
    const sent=play({...send,words});play(send);play(choose(id));
    assert.ok(!sent.text.includes(words));
    assert.equal(s.ticks,start);
    assert.equal(s.jug,jug-4*fee-1);
    assert.equal(s.charges[item.id],stock-2);
    assert.equal(s.travel.mail.length,1);
    const letter=s.travel.letters[1]!,collect=choose('travel/collect/'+letter.id);
    const map=s.travel.away[home]!.map;
    const door=Object.values(map.routes).find(r=>r.kind==='door' &&
      [r.a.site,r.b.site].includes(site.id) && [r.a.site,r.b.site].includes(map.start))!;
    assert.ok(door);
    assert.deepEqual(letter.stops,[{site:map.start,zone:'entry'},{site:site.id,zone:'entry',via:door.id},
      {site:site.id,zone:'store',label:room.name}]);
    rest(post+1);
    assert.ok(s.travel.mail[0]!.reply && !s.travel.mail[0]!.taken);
    assert.ok(!room.light && !personalMail(s,who).length);
    assert.equal(letter.index,1);
    rest(1);
    assert.deepEqual(s.travel.letters.map(m=>m.reply?.result),['dark','used','kept','lit']);
    const delivered=start+post+2;
    const lamp=site.space.decks.find(d=>d.id==='store')!.light!;
    assert.equal(lamp.until,delivered+shineDuration(item));
    assert.ok('at' in lamp.anchor && navigation(site.space)!.get(position(lamp.anchor.at))?.deck==='store');
    assert.deepEqual(Object.keys(s.company.members).filter(id=>personalMail(s,id).some(m=>m.line.includes(words))),[who]);
    assert.equal(personalMail(s,who).find(m=>m.line.includes(words))!.at,delivered);
    assert.equal(witnessed(s,who),undefined);
    assert.deepEqual(s.company.bonds,{});
    rest(seal+2+post-1);
    refused(s,kit,collect,'unavailable');
    rest(1);
    assert.equal(site.space.decks.find(d=>d.id==='store')!.light,undefined);
    assert.ok(observe(s,kit).mailbox.every(m=>m.ready && !m.detail));
    play(collect);
    refused(s,kit,collect,'unavailable');
    assert.equal(s.charges[item.id],stock-2);
    const receipt=observe(s,kit).mailbox.find(m=>m.id===letter.id)!;
    assert.equal(receipt.words,words);
    assert.deepEqual(receipt.trail.slice(1),[site.name,room.name]);
    assert.ok(receipt.detail.includes(used));
    const refund=choose('travel/collect/'+s.travel.letters[2]!.id);
    const full=structuredClone(s),shop=take(full,kit);
    shop.play({type:'supply',id:item.id});shop.play({type:'supply',id:item.id});
    refused(full,kit,refund,'full');
    play(refund);refused(s,kit,refund,'unavailable');
    assert.equal(s.charges[item.id],stock-1);
    assert.ok(observe(s,kit).mailbox.some(m=>m.detail.includes(kept)));
    assert.ok(!s.travel.mail[0]!.taken);
  }
});

test('去程地门合上、本人已动身都原件退回。交接后回程受阻则等到重新开门',()=>{
  const {s,kit,site,home,who,port,office,item,send}=leaveAddress('车间','down');
  const words='窗外的鸟又回来了';
  const original=s.charges[item.id]!,{play,travel,go}=take(s,kit);
  play({...send,words});travel(home);go(site.id);
  const letter=s.travel.letters[0]!,arrival=letter.sent+letter.post+2;
  assert.ok(s.ticks<arrival);
  const hatch={type:'hatch',from:site.id,zone:'entry',to:'store',open:false} as const;
  const collect=choose('travel/collect/'+letter.id);
  for(const reason of ['blocked','missing','used'] as const) {
    const branch=structuredClone(s),trip=take(branch,kit);
    const bag=branch.travel.letters[0]!;
    const walk=(to:string)=>trip.play({type:'walk',to:observe(branch,kit).space.connections.find(v=>v.toDeck===to)!.to});
    if(reason==='blocked') trip.play(hatch);
    if(reason==='missing') {
      walk('store');trip.choose('people/join/'+who);walk('entry');
    }
    trip.rest(arrival-branch.ticks);
    assert.equal(bag.reply?.result,reason);
    const hasLetter=()=>personalMail(branch,who).some(m=>m.line.includes(words));
    assert.equal(hasLetter(),reason==='used');
    if(reason==='used') {
      walk('store');
      assert.ok(witnessed(branch,who)?.memories.some(m=>m.includes(words)));
      trip.choose('people/join/'+who);walk('entry');trip.play(hatch);
      trip.rest(bag.seal+3);
      const delayed=observe(branch,kit).mailbox[0]!;
      assert.ok(delayed.waiting && delayed.hint.includes('地门'));
      assert.equal(bag.scans.filter(v=>v.phase==='wait').length,1);
      assert.deepEqual(delayed.guide?.step?.action,{...hatch,open:true});
      assert.equal(delayed.returned,false);assert.equal(delayed.reason,'');
      assert.equal(bag.index,2);
      assert.equal(bag.reply?.at,arrival);
      trip.play({...hatch,open:true});
    }
    const returnTime=branch.ticks+bag.index+bag.post;
    trip.rest(returnTime-branch.ticks-1);
    assert.ok(!observe(branch,kit).mailbox[0]!.ready);
    trip.rest(1);
    const ready=observe(branch,kit).mailbox[0]!;
    assert.ok(ready.ready);
    assert.equal(ready.reason,'');assert.equal(ready.returned,false);
    trip.go(port);
    refused(branch,kit,collect,'unavailable');
    trip.travel(office);trip.play(collect);
    assert.equal(branch.charges[item.id],original-Number(reason==='used'));
    assert.equal(bag.reply?.at,arrival);
    const signed=observe(branch,kit).mailbox[0]!;
    assert.ok(signed.detail.includes(kit.campaign.courier[reason]));
    assert.equal(signed.returned,reason!=='used');
    assert.equal(signed.reason,reason==='used'?'':reason);
    assert.equal(bag.scans.at(-1)!.phase,'taken');
    refused(branch,kit,collect,'unavailable');
    assert.equal(hasLetter(),reason==='used');
  }
});

test('收下信封、领到回邮和后来见光读信分别记时。楼外日光、隔层灯和另一分支都不能提前拆信',()=>{
  const {s,kit,home,who,id,site}=leaveAddress('楼梯井','up');
  const words='二层的木牌没有字';
  const {play,rest,travel,go}=take(s,kit);
  play({...choose(id),words});
  const m=s.travel.letters[0]!;
  rest(m.post+2);
  assert.equal(m.reply!.result,'dark');assert.equal(readLetter(m),false);
  assert.equal(m.reply!.at,s.ticks);
  assert.equal(personalMail(s,who).length,1);
  const knows=()=>personalMail(s,who).some(v=>v.line.includes(words));
  assert.equal(knows(),false);
  rest(m.seal+2+m.post);
  play(choose('travel/collect/'+m.id));
  assert.equal(m.taken,s.ticks);assert.equal(knows(),false);
  assert.equal(observe(s,kit).mailbox[0]!.returned,false);
  assert.deepEqual(m.scans.map(v=>[v.phase,v.index]),[
    ['out',0],['walk',0],['walk',1],['seal',2],['back',2],['back',1],['home',0],['ready',0],['taken',0],
  ]);
  const prior=structuredClone(s),logs=structuredClone(m.scans);
  travel(home);go(site.id);
  assert.equal(knows(),false);
  play({type:'lamp'});
  play({type:'walk',to:observe(s,kit).space.connections.find(v=>v.toDeck==='store')!.to});
  assert.equal(knows(),false);
  play({type:'lamp'});
  const opened=s.ticks;
  assert.ok(readLetter(m) && knows());assert.equal(m.readAt,opened);
  assert.ok(witnessed(s,who,true)!.observations.some(v=>v.at===opened && v.line.includes(words)));
  rest(1);
  assert.equal(m.readAt,opened);
  assert.equal(personalMail(s,who).filter(v=>v.line.includes(words)).length,1);
  assert.equal(personalMail(prior,who).some(v=>v.line.includes(words)),false);
  assert.deepEqual(m.scans,logs);
});

test('投递前本人在远地倒下，未确认死讯时只收到未能交接的原件，不交给同名留守者',()=>{
  const {s,kit,who,item,send}=leaveAddress('夜雨','down');
  const {play,rest}=take(s,kit),stock=s.charges[item.id]!;
  const p=s.company.members[who]!;
  const twin=Object.values(s.company.members).find(v=>v.id!==who && v.origin===p.origin)!;
  Object.assign(twin,{name:p.name,stay:true,met:true,site:p.site,zone:p.zone,mind:null});
  play({...send,words:'请只交给我写的那一位'});
  p.mind={current:pursuitLine,recoverableMax:100,baseMax:100};p.pursuit=rescueTicks;
  const m=s.travel.letters[0]!;
  rest(2*m.post+4);
  assert.equal(m.who,who);assert.equal(p.alive,false);
  assert.ok(!p.fallSeen);
  assert.equal(m.reply!.result,'missing');assert.equal(m.phase,'ready');
  assert.deepEqual(personalMail(s,who),[]);assert.deepEqual(personalMail(s,twin.id),[]);
  const collect=choose('travel/collect/'+m.id);
  play(collect);refused(s,kit,collect,'unavailable');
  assert.equal(s.charges[item.id],stock);
  const row=observe(s,kit).mailbox[0]!;
  assert.equal(row.reason,'missing');assert.equal(row.returned,true);
  assert.doesNotMatch(row.detail,/死亡|倒下|残魂/);
});

test('同名来客按编号收信。写信、改名、移除、拆信和在途存档互相独立，原话按话题与当事人提供',async t=>{
  const root=mkdtempSync(join(tmpdir(),'soul-courier-')),file=join(root,'world.sqlite');
  t.after(()=>rmSync(root,{recursive:true,force:true}));
  const kit=postOffice('岸边'),game=new WorldGame(file,{seed:'同一张邮票',kit});
  const {read,send}=journey(game);
  const branches=['main','unsent','removed','outbound'];
  let saved;
  try {
    const name='露妮',words='把窗台的花留给我';
    const {source,profile}=previewGuest({draft:{name}});
    const start=read(),home=kit.regions.find(a=>a.name===start.scene.area)!.id;
    const dest=kit.regions.find(a=>a.id!==home)!.id;
    for(const actionId of ['invite-first','invite-other']) {
      const result=await game.handle({...solo,op:'guestSave',mode:'create',actionId,source,profile,expectedVersion:read().state.version});
      assert.partialDeepStrictEqual(result,{result:{ok:true}});
    }
    const guests=read().scene.party.filter(v=>v.guest);
    assert.equal(guests.length,2);
    const who=guests[0]!.id,other=guests[1]!.id;
    send(choose('travel/depart/'+dest));send(choose('travel/on'));
    const before=read();
    game.branch(solo,before.state.version,'unsent');
    const actions=before.scene.panels.flatMap(p=>p.options).filter(o=>o.action.id.startsWith('travel/letter/'));
    assert.equal(new Set(actions.map(a=>a.label)).size,2);
    const first=actions.find(a=>a.action.id==='travel/letter/'+home+'/'+who)!;
    const ask=conversation(game),question=first.label+'，信上写“'+words+'”。';
    const prompt=(await ask.inspect(question)).prompt;
    const line=prompt.split('\n').find(row=>/^act\.\d+ /.test(row) && row.includes(first.label))!;
    const choice=Number(line.split(' ')[0]!.slice(4));
    assert.ok(choice);
    const changed=await ask({choice,words:'把窗台的花带过来'},question);
    assert.ok(changed.page.corrected && !changed.page.offer);
    const proposed=await ask({choice,words},question);
    assert.deepEqual(proposed.page.offer?.action,{...first.action,words});
    assert.deepEqual(read().state,before.state);
    assert.equal(read().scene.mailbox.length,0);
    const unrelated=await ask.inspect('看看脚下',proposed.page.pageId);
    assert.ok(!unrelated.prompt.includes(words));
    const sent=send(proposed.page.offer!.action);
    assert.equal(sent.state.jug,before.state.jug-kit.campaign.courier.fee);
    assert.ok(!sent.steps.at(-1)!.text.includes(words));
    const bag=sent.scene.mailbox[0]!,collect=choose('travel/collect/'+bag.id);
    assert.equal(bag.who,who);
    game.branch(solo,sent.state.version,'removed');
    game.branch(solo,sent.state.version,'outbound');
    const fork=journey(game,'removed');
    fork.send({type:'guest',move:'remove',id:who});
    assert.ok(!(await ask.inspect('看看脚下')).prompt.includes(words));
    const renamed=await game.handle({...solo,op:'guestSave',mode:'update',id:who,actionId:'rename',
      source,profile:{...profile,name:'温蒂'},expectedVersion:sent.state.version});
    assert.partialDeepStrictEqual(renamed,{result:{ok:true}});
    const duration=2*kit.campaign.journeys[0]!.post+kit.campaign.courier.seal;
    for(let i=0;i<duration;i++) {
      send({type:'rest'});fork.send({type:'rest'});
    }
    const original=kit.campaign.courier.lit,returned=kit.campaign.courier.missing;
    const query='查第 1 封回邮，回信里写了什么？';
    const sealed=await ask.inspect(query);
    assert.ok(!sealed.prompt.includes(original) && !sealed.prompt.includes(words));
    assert.equal(read().scene.mailbox[0]!.detail,'');
    assert.equal(fork.read().scene.mailbox[0]!.detail,'');
    const opens=send(collect);send(collect,false);
    const missing=fork.send(collect);
    assert.ok(opens.scene.mailbox[0]!.detail.includes(original));
    assert.ok(missing.scene.mailbox[0]!.detail.includes(returned));
    assert.ok(missing.scene.party.some(p=>p.id===other));
    const reply=await ask(prose('她沿着折痕翻开了回执。'),query);
    assert.ok(reply.prompt.includes(original));
    const afterReply=await ask.inspect('向身旁的人打个招呼',reply.page.pageId);
    assert.ok(!afterReply.prompt.includes(original) && !afterReply.prompt.includes(words));
    const draft=await ask(prose('底稿压在空信封下。'),'第 1 封私信，我写过什么？');
    assert.ok(draft.prompt.includes(words));
    const track=await ask.inspect('邮路上还有几封在途？',draft.page.pageId);
    assert.ok(!track.prompt.includes(words) && !track.prompt.includes(original));
    const outside=await ask.inspect('向身旁的人打个招呼',draft.page.pageId);
    assert.ok(!outside.prompt.includes(original) && !outside.prompt.includes(words));
    await assert.rejects(ask.inspect('跳回上一修订',reply.page.pageId),/invalid_context/);
    send(choose('travel/depart/'+home));send(choose('travel/on'));
    const seen=read(),targets=seen.scene.targets;
    for(const id of [who,other]) {
      const sight=await game.handle({...solo,op:'witness',id,expectedVersion:seen.state.version});
      assert.ok('sight' in sight);
      assert.equal(sight.sight.memories.some(line=>line.includes(words)),id===who);
      const speaker=targets.findIndex(p=>p.id===id)+1;
      assert.ok(speaker);
      const meeting=await ask.inspect(targets[speaker-1]!.name+' · '+id.slice(-4)+'，还记得我上次给你的信吗？');
      assert.equal(meeting.prompt.includes(words),id===who);
    }
    assert.ok(!JSON.stringify(journey(game,'unsent').read()).includes(words));
    assert.equal(journey(game,'outbound').read().scene.mailbox[0]!.phase,'out');
    saved=branches.map(branch=>journey(game,branch).read());
  } finally {game.close();}
  const archive=pack(file,kit),copy=join(root,'恢复'),restored=join(copy,'world.sqlite');
  const tampered=structuredClone(archive);
  const proposed=tampered.data.pages.find(p=>p.offer?.action.type==='choose')!.offer!.action;
  assert.ok(proposed.type==='choose');
  proposed.words='私自更改的原句';
  tampered.sha256=checksum(tampered.data);
  assert.throws(()=>check(tampered,kit));
  restore(archive,copy,kit);
  assert.deepEqual(pack(restored,kit),archive);
  const reopened=new WorldGame(restored,{kit});
  try {
    assert.deepEqual(branches.map(branch=>journey(reopened,branch).read()),saved);
    const pending=journey(reopened,'outbound');
    pending.send({type:'lamp'});
    const morning=pending.send({type:'rest',until:'dawn'});
    const only=morning.scene.mailbox[0]!;
    assert.ok(only.ready && !only.detail);
    const signed=pending.send(choose('travel/collect/'+only.id));
    assert.ok(signed.scene.mailbox[0]!.detail.includes(kit.campaign.courier.lit));
  }
  finally {reopened.close();}
});
