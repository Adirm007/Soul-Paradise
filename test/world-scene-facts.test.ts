import assert from 'node:assert/strict';
import { test } from 'node:test';
import { routeTo } from '../src/roads.ts';
import { jobHere, progress } from '../src/world/events.ts';
import { leaveRemains } from '../src/world/expedition.ts';
import { shineDuration } from '../src/world/illumination.ts';
import { library, type Library } from './fixtures/generated.ts';
import { plan, type Idea } from '../src/world/planning.ts';
import { openings, toward } from '../src/world/map.ts';
import { hasLayout, routesFrom, sceneOf, sceneRef } from '../src/world/scene.ts';
import { validSpace } from '../src/world/scene-space.ts';
import { create, here, observe, resolve, type State } from '../src/world/simulation.ts';
import { atDeck, deckGraph, navigation, position } from '../src/world/space.ts';
import { advanceWeather } from '../src/world/weather.ts';
import { checkAccounts, swappedWatch, take } from './fixtures/world-watch.ts';

function walkTo(s:State,kit:Library,zone:string) {
  const space=here(s).space;
  const path=routeTo(deckGraph(space),atDeck(space)!.id,id=>id===zone);
  assert.ok(path);
  for(const next of path) {
    const step=observe(s,kit).space.connections.find(c=>c.toDeck===next);
    assert.ok(step);
    take(s,kit).play({type:'walk',to:step.to,at:sceneRef(s)});
  }
}

test('未插灯野地的同一人、原箱、原个体和轮班单跨区交接，重访各领一次',()=>{
  for(const [i,tag] of ['河床','山地'].entries()) {
    const kit=swappedWatch(tag);
    kit.opening.souls=180;
    kit.creatures.forEach(c=>c.hp=1);
    kit.campaign.residentNames=['安'];
    kit.campaign.residents.forEach(r=>r.nightborn=true);
    for(const m of kit.motives) m.goals=[['traced','safe']];
    const s=create(tag+'的旧约',kit),home=s.at,area=s.map.area.id;
    const other=kit.regions.find(r=>r.id!==area)!.id;
    const {play,go,choose,travel,rest}=take(s,kit);
    const person=Object.values(s.company.members)[0]!,{id,art}=person;
    const job=s.jobs[home]!;
    const report={type:'report',id:job.id} as const;
    play({type:'accept',id:job.id});
    choose('people/join/'+id);
    play({type:'lamp'});
    const site=here(s).exits.find(k=>s.map.sites[k]!.kind==='wild')!;
    go(site);
    const original=sceneRef(s),foe=s.troubles[site]!.foe!;
    choose('field/record/'+foe.id);
    play({type:'trace'});
    play({type:'fight',move:'enter'});
    play({type:'fight',move:'pulse'});
    const amount=s.troubles[site]!.foe!.remains;
    assert.ok(amount);
    choose('town/camp');choose('town/post');
    walkTo(s,kit,'hut');
    choose('people/stay/'+id);
    const item=kit.items.find(it=>it.charges>0 && !shineDuration(it))!.id;
    play({type:'lid',open:true});
    play({type:'store',id:'chest',item});
    if(i) play({type:'lid',open:false});
    const record=observe(s,kit).deposits[0]!;
    const stale={type:'take',id:'chest',item,at:original} as const;
    walkTo(s,kit,'entry');
    const old=structuredClone(s);
    go(home);
    const signed=s.society.stations[site]!.watch.shift;
    assert.ok(signed);
    const storage=observe(s,kit).deposits.find(r=>r.id===record.id)!;
    assert.equal(storage.step?.action.to,site);
    assert.deepEqual(storage.step?.action.at,sceneRef(s));
    assert.equal(hasLayout(s.map,site),false);
    assert.equal(s.society.stations[site]!.beds.length,0);
    assert.equal(s.company.members[id]!.foot,undefined);
    assert.equal(observe(s,kit).party.find(p=>p.id===id)!.alive,null);
    assert.deepEqual(storage.stock,record.stock);
    const expected=structuredClone(s);
    travel(other);
    const elapsed=Math.max(1,signed.due-s.ticks);
    rest(elapsed);
    const saved=s.travel.away[area]!;
    assert.deepEqual(saved.map.sites[site]!.space.decks,[]);
    assert.equal(sceneOf(saved.map,site).layout,undefined);
    assert.equal(saved.troubles[site]!.foe?.id,foe.id);
    assert.equal(saved.troubles[site]!.foe?.remains,amount);
    assert.ok(!JSON.stringify(observe(s,kit)).includes(foe.id));
    assert.equal(s.society.stations[site]!.watch.reports.filter(r=>r.id===signed.id).length,1);
    const lamp=kit.items.find(it=>shineDuration(it)>0 && s.charges[it.id])!;
    choose('travel/letter/'+area+'/'+id+'/'+lamp.id);
    const mail=s.travel.letters.at(-1)!;
    const collect='travel/collect/'+mail.id;
    const route=mail.stops.find(stop=>stop.site===site && stop.zone==='entry')!.via!;
    assert.ok(saved.map.routes[route]);
    const signedAt=mail.sent+mail.post+mail.stops.length-1;
    const round=2*(mail.post+mail.stops.length-1)+mail.seal;
    // 同一封信在另一分支途中锁门。投递不能借另一条路签收，退件也只能领回一次。
    const locked=structuredClone(s),branch=take(locked,kit);
    locked.travel.away[area]!.map.routes[route]!.locked=true;
    branch.rest(round);
    assert.equal(locked.travel.letters.at(-1)!.phase,'ready');
    assert.equal(locked.travel.letters.at(-1)!.reply?.result,'blocked');
    assert.equal(observe(locked,kit).mailbox.at(-1)!.detail,'');
    assert.equal(locked.travel.away[area]!.troubles[site]!.absent!.rooms.find(r=>r.zone==='hut')!.light,undefined);
    const held=locked.charges[lamp.id]!;
    branch.choose(collect);
    assert.equal(locked.charges[lamp.id],held+1);
    assert.equal(resolve(locked,{type:'choose',id:collect},kit).reason,'unavailable');
    const roomLight=()=>s.travel.away[area]!.troubles[site]!.absent!.rooms.find(r=>r.zone==='hut')!.light;
    rest(signedAt-s.ticks-1);
    assert.equal(roomLight(),undefined);
    rest(1);
    assert.equal(s.travel.letters.at(-1)!.reply!.at,signedAt);
    assert.equal(roomLight()!.until,signedAt+shineDuration(lamp));
    rest(mail.sent+round-s.ticks);
    assert.equal(s.travel.letters.at(-1)!.phase,'ready');
    choose(collect);
    assert.equal(s.travel.letters.at(-1)!.reply?.result,'used');
    assert.equal(resolve(s,{type:'choose',id:collect},kit).reason,'unavailable');
    travel(area);
    while(expected.ticks<s.ticks) {expected.ticks++;advanceWeather(expected,kit);}
    assert.deepEqual(s.weather,expected.weather);
    const current=observe(s,kit);
    assert.equal(current.deposits[0]!.id,record.id);
    assert.equal(current.party.find(p=>p.id===id)!.art,art);
    assert.ok(current.party.find(p=>p.id===id)!.guide?.label.includes('边界'));
    if(!s.on) play({type:'lamp'});
    const before=structuredClone(s);
    go(site);
    take(before,kit).go(site);
    assert.deepEqual(s,before);
    assert.notEqual(sceneRef(s).layout,original.layout);
    assert.ok(validSpace(here(s).space));
    assert.equal(s.society.stations[site]!.beds.length,kit.campaign.town.hands);
    assert.equal(s.expedition.observations[foe.id]!.outcome,'已战胜');
    assert.equal(s.troubles[site]!.foe!.phase,'won');
    assert.ok(!observe(s,kit).space.marks.some(m=>m.role==='foe'));
    assert.equal(observe(s,kit).deposits[0]!.step,null);
    const balance=s.jug;
    play({type:'claim'});
    assert.equal(s.jug,balance+amount);
    assert.equal(resolve(s,{type:'claim'},kit).reason,'no_remains');
    walkTo(s,kit,'hut');
    const actor=observe(s,kit).actors.find(p=>p.person===id)!;
    assert.equal(actor.art,art);
    assert.ok(navigation(here(s).space)!.has(position(actor)));
    assert.equal(resolve(s,stale,kit).reason,'stale_scene');
    const box=observe(s,kit).space.parts.find(p=>p.id==='chest')!;
    assert.equal(!!box.open,!i);
    const claim={...stale,at:sceneRef(s)};
    if(i) {
      assert.equal(resolve(s,claim,kit).reason,'closed');
      play({type:'lid',open:true});
    }
    const stock=s.charges[item]!;
    play(claim);
    assert.equal(position(here(s).space.foot),box.front.key);
    assert.equal(s.charges[item],stock+1);
    assert.equal(resolve(s,claim,kit).reason,'empty');
    assert.deepEqual(observe(s,kit).deposits,[]);
    choose('people/join/'+id);
    walkTo(s,kit,'entry');go(home);
    assert.equal(sceneRef(old).layout,original.layout);
    assert.equal(old.troubles[site]!.foe!.remains,amount);
    assert.equal(observe(old,kit).deposits[0]!.id,record.id);
    if(job.destination!==site) {
      for(const stop of job.route) go(stop);
      take(s,kit).calm();play({type:'trace'});
      for(const stop of [home,...job.route.slice(0,-1)].reverse()) go(stop);
    }
    const beforePay=s.jug,reward=s.jobs[home]!.reserve;
    play(report);
    assert.equal(s.jug,beforePay+reward);
    assert.equal(resolve(s,report,kit).reason,'unavailable');
    assert.equal(s.jobs[home]!.reserve,0);
    checkAccounts(s);
  }
});

test('原目标消失不是完成证据，同名者也不能代签或交付',()=>{
  const kit=swappedWatch('同名');
  kit.people=['琳'];
  kit.motives.forEach(m=>m.goals=[['safe']]);
  const s=create('两名委托人',kit),job=s.jobs[s.at]!;
  const peer=Object.values(s.jobs).find(j=>j.id!==job.id)!;
  assert.equal(peer.person,job.person);
  const marker=atDeck(here(s).space)!.marks!.find(m=>m.role==='person')!;
  assert.equal(marker.jobId,job.id);
  assert.equal(marker.art,job.art);
  marker.jobId=peer.id;
  assert.equal(jobHere(s),undefined);
  assert.equal(resolve(s,{type:'accept',id:job.id},kit).reason,'unavailable');
  marker.jobId=job.id;
  const issue=s.troubles[job.destination]!;
  const original=issue.foe!;
  issue.foe={...original,id:peer.id,phase:'won'};
  assert.equal(progress(s,kit,job).ready,false);
  delete issue.foe;
  assert.equal(progress(s,kit,job).ready,false);
});

test('无法给原物重排操作面时拒绝整次换景，不提交试排中已找回的另一件东西',()=>{
  const s=create('无处接收的旧箱',library),home=s.at;
  const {go,play}=take(s,library);
  play({type:'lamp'});
  const site=here(s).exits.find(k=>!s.map.sites[k]!.settled)!;
  go(site);
  walkTo(s,library,'hut');
  const kept=library.items.find(i=>i.charges>0)!.id;
  play({type:'lid',open:true});
  play({type:'store',id:'chest',item:kept});
  walkTo(s,library,'entry');
  go(home);
  assert.equal(observe(s,library).deposits.length,1);
  // 构造独立事实缺少相应用途的失败输入。不能用另一间同名房或入口层顶替。
  s.troubles[site]!.absent!.rooms.push({zone:'lost-storage',name:'旧柜房',indoor:true,
    items:[{id:'chest',open:false,stock:{[library.items[0]!.id]:1}}]});
  const original=structuredClone(s);
  assert.equal(resolve(s,{type:'go',to:site},library).reason,'blocked_layout');
  assert.deepEqual(s,original);
  assert.equal(sceneOf(s.map,site).visits,1);
  assert.equal(hasLayout(s.map,site),false);
});

test('同层多次倒下可共用可达落点，每次只取指定编号的残魂',()=>{
  const kit=swappedWatch('多层遗物');
  const s=create('屋里一叠旧事',kit),home=s.at;
  const {play,go,choose}=take(s,kit);
  const site=here(s).exits.find(k=>s.map.sites[k]!.kind==='wild')!;
  play({type:'lamp'});go(site);
  walkTo(s,kit,'hut');
  const space=here(s).space;
  for(let i=0;i<64;i++) leaveRemains(s,space,{id:'past-'+i,site,area:s.map.area.id,
    who:'你的',amount:1,where:here(s).name,point:{...space.foot}});
  walkTo(s,kit,'entry');go(home);
  assert.ok(s.expedition.remains.every(r=>!r.point && r.zone==='hut'));
  go(site);
  assert.equal(observe(s,kit).remains.filter(r=>r.point).length,0);
  walkTo(s,kit,'hut');
  const room=atDeck(here(s).space)!;
  const rows=Object.entries(room.claims!);
  assert.equal(rows.length,64);
  assert.ok(validSpace(here(s).space));
  assert.equal(room.layout.items.filter(i=>i.id==='chest').length,1);
  const [id,point]=rows.find(([id,pos])=>rows.some(([k,p])=>id!==k && pos===p))!;
  const before=s.jug,code='field/recover/'+id;
  choose(code);
  assert.equal(s.jug,before+1);
  assert.equal(position(here(s).space.foot),point);
  assert.equal(resolve(s,{type:'choose',id:code},kit).reason,'unavailable');
  const others=atDeck(here(s).space)!.claims!;
  assert.equal(others[id],undefined);
  assert.ok(Object.values(others).includes(point));
  assert.equal(Object.keys(others).length,63);
});

test('同一房间两扇门从远处共用第一步，门口分流，未见、上锁和过期的出口不能执行',()=>{
  const s=create('两扇店门的去向',library),home=s.at;
  const {play}=take(s,library);
  const house=Object.values(s.map.sites).find(p=>p.kind==='room' && p.exits.length===2)!;
  const [a,b]=routesFrom(s.map,house.id);
  assert.ok(a && b);
  const rows=()=>observe(s,library).routes.filter(r=>r.id===house.id);
  const street=(id:string)=>{
    const path=routeTo(s.map.sites,s.at,k=>k===id,k=>s.map.sites[k]!.kind==='town');
    assert.ok(path);
    for(const to of path) play(observe(s,library).exits.find(e=>e.id===to)!.action);
  };
  assert.equal(rows().length,0);
  play({type:'lamp'});
  street(a.to.site);
  assert.deepEqual(rows().map(r=>r.exit),[a.route.id]);
  street(b.to.site);
  street(home);
  const choices=rows();
  assert.equal(choices.length,2);
  assert.deepEqual(choices[0]!.step,choices[1]!.step);
  assert.equal(new Set(choices.map(r=>r.label)).size,2);
  for(const option of choices) {
    assert.equal(option.address,JSON.stringify([house.id,option.exit]));
    const copy=structuredClone(s);
    for(let i=0;i<option.legs;i++) {
      const row=observe(copy,library).routes.find(r=>r.address===option.address)!;
      const action=row.step!.action;
      assert.deepEqual(action.at,sceneRef(copy));
      assert.ok(action.exit);
      if(i+1===option.legs) assert.equal(action.exit,option.exit);
      take(copy,library).play(action);
    }
    assert.equal(copy.at,house.id);
    assert.equal(resolve(copy,option.step!.action,library).reason,'stale_scene');
  }
  street(b.to.site);
  const old=rows().find(r=>r.exit===b.route.id)!.step!.action;
  s.map.routes[b.route.id]!.locked=true;
  assert.ok(!rows().some(r=>r.exit===b.route.id && r.step));
  const before=structuredClone(s);
  assert.equal(resolve(s,old,library).reason,'unavailable');
  assert.deepEqual(s,before);
});

test('同名店以整串门址区分，室内委托人的标记、外观和交付均指向本人',()=>{
  const kit=structuredClone(library);
  kit.people=['同名'];
  const s=create('门口认人',kit),home=s.at;
  const {play}=take(s,kit);
  const shop:Idea={name:'沿河小店',template:kit.places.find(p=>p.kind==='room')!.id,
    layout:{furniture:['counter','chest','stool','basket'],rules:[]},
    zones:[{id:'rear',name:'货架间',from:'entry',way:'up',access:'stairs',style:'timber',
      layout:{furniture:['cot','crate','cupboard'],rules:[]},clues:[{on:'crate',sign:kit.signs[0]!.id,leads:'entry'}]}],
    event:{motive:kit.errands[0]!.id,speaker:'entry',zone:'rear',on:'crate'}};
  play(plan(s,kit,shop,true).action!);
  play(observe(s,kit).exits.find(e=>e.kind==='street')!.action);
  shop.frontage=toward(here(s),openings(s.map,[here(s)])[0]!);
  play(plan(s,kit,shop,true).action!);
  play({type:'lamp'});
  const shops=observe(s,kit).routes.filter(r=>r.name===shop.name);
  assert.equal(shops.length,2);
  assert.equal(new Set(shops.map(r=>r.id)).size,2);
  assert.equal(new Set(shops.map(r=>r.address)).size,2);
  for(const row of shops) {
    const copy=structuredClone(s),actions=take(copy,kit);
    for(let i=0;i<row.legs;i++)
      actions.play(observe(copy,kit).routes.find(r=>r.address===row.address)!.step!.action);
    const view=observe(copy,kit),person=view.space.marks.find(m=>m.role==='person')!;
    assert.equal(copy.at,row.id);
    assert.equal(view.job!.person,s.jobs[home]!.person);
    assert.notEqual(view.job!.id,s.jobs[home]!.id);
    assert.equal(person.jobId,view.job!.id);
    assert.equal(person.art,view.job!.art);
    actions.play({type:'accept',id:view.job!.id});
    walkTo(copy,kit,'rear');
    assert.equal(jobHere(copy),undefined);
    actions.play({type:'study',id:'crate'});
    walkTo(copy,kit,'entry');
    const report={type:'report',id:view.job!.id} as const;
    actions.play(report);
    assert.equal(resolve(copy,report,kit).reason,'unavailable');
    assert.equal(jobHere(copy)?.art,person.art);
    assert.equal(copy.jobs[home]!.paid,false);
  }
});
