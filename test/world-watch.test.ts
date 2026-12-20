import {prose} from './fixtures/world-journey.ts';
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pack,restore} from './fixtures/generated.ts';
import {WorldGame} from './fixtures/generated.ts';
import {library,validateLibrary,type Library} from './fixtures/generated.ts';
import {create,observe,resolve,light,type Interval} from '../src/world/simulation.ts';
import {localTime} from '../src/world/travel.ts';
import {helper,witnessed} from '../src/world/company.ts';
import {position} from '../src/world/space.ts';
import {mealReserve,watchEffect} from '../src/world/watch.ts';
import {story} from '../src/world/story.ts';
import {journey,conversation,solo} from './fixtures/world-journey.ts';
import {checkAccounts,openWatch,swappedWatch,take,watchRoute,watchBatch} from './fixtures/world-watch.ts';

const schedule=(kit:Library,effect:string,to:string)=>'town/duty/'+kit.campaign.duties.find(v=>v.effect===effect)!.id+'/'+to;

test('值守、出工、预告和援护使用替换后的资料。排除不可完成的工时、无条件应变和空援护',()=>{
  const kit=swappedWatch('水边');
  const invalid=[
    (a:Library)=>a.campaign.duties[0]!.cost=1,
    (a:Library)=>a.campaign.duties[1]!.cost=0,
    (a:Library)=>a.campaign.duties[2]!.segments=0,
    (a:Library)=>a.campaign.workday.required=19,
    (a:Library)=>a.campaign.workday.start=18,
    (a:Library)=>a.campaign.reactions[0]!.when=['far','close'],
    (a:Library)=>a.campaign.reactions[0]!.when=[],
    (a:Library)=>a.campaign.reactions[0]!.shape='invisible',
    (a:Library)=>a.campaign.assists[0]!.guard=0,
    (a:Library)=>a.campaign.assists.forEach(v=>v.talents=['comfort']),
  ];
  for(const edit of invalid) {const copy=structuredClone(kit);edit(copy);assert.throws(()=>validateLibrary(copy));}
  const out=watchBatch(12,'普通轮换/');
  assert.equal(out.answers,12);
  assert.equal(out.beacons,6);
  assert.equal(out.signals,6);
  assert.equal(Object.keys(out.replies).length,12);
  assert.ok(out.immune && out.wages && out.away && out.expired && out.withoutOil);
});

test('祈告认到岗本人和原班，听过后可选六条答复。不同当事人各自记得，离岗则不能再答',()=>{
  for(const [i,kit] of [structuredClone(library),swappedWatch('月'),swappedWatch('日')].entries()){
    if(i===2) kit.campaign.residents.forEach(r=>r.nightborn=true);
    kit.opening.lampLife=90;
    const {s,route,station}=openWatch('铃'+i,kit,i);
    const original=station.watch.shift!;
    const {go,choose}=take(s,kit);
    choose(schedule(kit,'beacon',route.road));
    assert.equal(station.watch.shift!.duty,kit.campaign.duties[0]!.id);
    assert.equal(observe(s,kit).calls.pending.length,0);
    go(route.home);
    const c=s.faith.petitions.find(v=>v.source===original.id)!;
    assert.ok(c.kind==='shift' && c.worker===original.worker);
    const person=s.company.members[c.worker]!,before=person.mind?.current;
    assert.equal(witnessed(s,person.id),undefined);
    assert.ok(!story(s,kit,undefined,'看看脚下').prompt([]).includes(c.voice));
    assert.ok(story(s,kit,undefined,'我听到了什么祈告').prompt([]).includes(c.voice));
    const listened='faith/ask/'+c.id;
    choose(listened);
    assert.ok(c.asked && c.voice.includes(s.map.sites[route.at]!.name));
    assert.equal(resolve(s,{type:'choose',id:listened},kit).reason,'unavailable');
    const preserved=structuredClone(s);
    for(const [id,paid,cost] of [
      ['answer',2,2],['give',0,5],['bargain',2,0],['decline',0,0],['silent',0,0],['harm',4,12],
    ] as const) {
      const branch=structuredClone(s),p=branch.society.stations[route.at]!,worker=branch.company.members[person.id]!;
      const {play,go,rest}=take(branch,kit);
      const words='等我到路口';
      const message=id==='silent'?{}:{words};
      play({type:'choose',id:'faith/'+id+'/'+c.id,...message});
      assert.equal(branch.sanity.current,s.sanity.current-paid);
      assert.equal(branch.jug,s.jug-(id==='give'?3:0));
      assert.equal(p.watch.pot,id==='give'?3:0);
      assert.equal(worker.mind?.current,before===undefined?undefined:before-cost);
      assert.equal(worker.memories.some(m=>m.line.includes(words)),id!=='silent');
      assert.ok(Object.values(branch.company.members).every(v=>v===worker||!v.memories.some(m=>m.line.includes(words))));
      assert.equal(observe(branch,kit).calls.pending.length,0);
      assert.equal(resolve(branch,{type:'choose',id:'faith/give/'+c.id},kit).reason,'unavailable');
      if(id==='harm'){
        assert.equal(p.watch.reports.at(-1)!.reason,'值守中断');
        assert.notEqual(p.watch.shift?.id,original.id);
      } else {
        assert.equal(p.watch.shift!.due,original.due+(id==='bargain'?1:id==='answer'?-2:0));
        assert.equal(p.watch.shift!.progress,original.progress+(id==='answer'?2:0));
        if(id==='bargain') assert.equal(branch.faith.warningUntil,s.ticks+4);
        go(route.at);
        if(id!=='silent') assert.ok(witnessed(branch,person.id)?.memories.some(line=>line.includes(words)));
        rest(p.watch.shift!.due-branch.ticks);
        assert.equal(p.watch.reports[0]!.reason,'');
        assert.ok(watchEffect(branch,route.at,'rest'));
        assert.equal(p.watch.shift!.target,route.road);
        assert.notEqual(p.watch.shift!.worker,person.id);
      }
      checkAccounts(branch);
    }
    assert.deepEqual(s,preserved);
    take(s,kit).rest(original.due-s.ticks);
    assert.equal(c.reply,'ended');
    assert.equal(resolve(s,{type:'choose',id:'faith/give/'+c.id},kit).reason,'unavailable');
  }
});

test('在路上也能听见当班人的求助。油钱先用在原站，迁回撤营归还余额，已经挂出的灯依钟熄灭',()=>{
  for(const tag of ['断云','星雨']) {
    const kit=swappedWatch(tag);
    const {s,station,route}=openWatch('远地'+tag,kit,1);
    const {play,choose,go,rest,ensureLight}=take(s,kit);
    const area=s.map.area.id,away=kit.regions.find(v=>v.id!==area)!.id;
    choose(schedule(kit,'beacon',route.road));
    go(route.home);choose('travel/depart/'+away);
    assert.ok(s.travel.road);
    const call=observe(s,kit).calls.pending[0]!;
    assert.ok(call.left && !observe(s,kit).desk);
    choose('faith/ask/'+call.id);choose('faith/give/'+call.id);
    assert.equal(station.watch.pot,3);
    assert.ok(!observe(s,kit).panels.some(p=>p.id==='faith'));
    while(s.travel.road) choose('travel/on');
    assert.ok(!observe(s,kit).desk?.rosters.length);
    take(s,kit).travel(area);
    while(!watchEffect(s,route.road,'beacon')) {
      assert.ok(s.ticks<25);rest(1);
    }
    const report=station.watch.reports.find(r=>r.target===route.road)!;
    assert.equal(report.warehouse,0);assert.equal(report.donated,1);
    assert.equal(station.watch.pot,2);
    const stock=s.society.areas[area]!.stock;
    ensureLight();go(route.at);choose('town/withdraw');choose('town/remove');
    assert.equal(s.society.areas[area]!.stock,stock+2);
    assert.equal(s.society.stations[route.at],undefined);
    assert.equal(s.map.sites[route.at]!.space.decks[0]!.beds,undefined);
    go(route.road);
    if(s.on) play({type:'lamp'});
    assert.equal(light(s,kit).source,'beacon');
    assert.ok(observe(s,kit).services.some(v=>v.kind==='beacon'));
    rest(report.until-s.ticks);
    assert.equal(light(s,kit).source,null);
    assert.equal(watchEffect(s,route.road,'beacon'),undefined);
    assert.equal(s.map.sites[route.road]!.settled,false);
    checkAccounts(s);
  }
});

test('值守的铺位有两个落脚点。有光休整才多恢复，安排换班不会重置当前工时',()=>{
  for(const tag of ['篷下','板房']) {
    const kit=swappedWatch(tag);
    const {s,route,station}=openWatch(tag,kit,1);
    const {choose,rest}=take(s,kit);
    const current=station.watch.shift!,crew=station.crew.slice();
    choose('town/relieve');
    assert.notDeepEqual(station.crew,crew);
    assert.equal(station.watch.shift!.id,current.id);
    assert.equal(station.watch.shift!.progress,1);
    assert.ok(!station.crew.includes(crew[1]!));
    rest(current.due-s.ticks);
    s.sanity.current=35;
    const other=structuredClone(s);
    delete other.society.services[route.at+'/rest'];
    const beds=station.beds;
    assert.equal(beds.length,2);
    for (const [n,b] of beds.entries()) {
      const action='town/sleep'+(n?'/'+n:'');
      choose(action);take(other,kit).choose(action);
      assert.equal(position(s.map.sites[route.at]!.space.foot),position(b.front));
      assert.equal(s.sanity.current-other.sanity.current,4*(n+1));
    }
    checkAccounts(s);
  }
});

test('代管讲究实收。要先留足口粮，赠魂和仓库不足时两边都不扣，下一班仍可继续',()=>{
  const kit=swappedWatch('晚风');
  kit.campaign.duties[1]!.cost=4;
  const {s,route,station}=openWatch('薄粮',kit);
  const {choose,rest,go}=take(s,kit);
  const store=s.society.areas[station.area]!;
  choose(schedule(kit,'beacon',route.road));choose('town/manage');
  go(route.home);choose('faith/give');
  const reserve=mealReserve(s,kit,station.area);
  store.building+=store.stock-reserve;store.stock=reserve;
  rest(11);
  assert.equal(station.watch.reports.at(-1)!.reason,'要先留足口粮');
  assert.equal(store.stock,reserve);assert.equal(station.watch.pot,3);
  assert.ok(!watchEffect(s,route.road,'beacon'));
  choose('town/fund');rest(6);
  assert.equal(store.stock,reserve+2);
  assert.equal(station.watch.pot,0);
  assert.equal(station.watch.reports.at(-1)!.donated,3);
  assert.ok(watchEffect(s,route.road,'beacon'));
  checkAccounts(s);
});

test('远地按当地清晨交账。一次睡到天亮与逐段休息的账、轮班、人物状态相同，旅人的三餐按出发地计',()=>{
  for(const offset of [8,6,-6,-4]) {
    const kit=swappedWatch('河');
    kit.campaign.journeys.forEach(v=>v.offset=offset);
    validateLibrary(kit);
    const {s,route,station}=openWatch('他乡'+offset,kit);
    const {go,choose,travel,play}=take(s,kit);
    choose('town/settle');choose('town/manage');
    go(route.home);
    if(s.on) play({type:'lamp'});
    travel(kit.regions.find(r=>r.id!==station.area)!.id);
    // 远行后当地可能已是深夜。让两支同样有灯，独见致死另作对照。
    play({type:'lamp'});
    const other=structuredClone(s),start=s.ticks,forecast:Interval[]=[];
    const slept=resolve(s,{type:'rest',until:'dawn'},kit,forecast);
    assert.ok(slept.turn);
    const n=48-(start+offset+48)%48;
    assert.equal(s.ticks,start+n);
    assert.equal(forecast.length,n);
    assert.ok(forecast.every(frame=>frame.source));
    assert.equal(s.fuel,other.fuel-n);
    assert.equal(forecast.at(-1)!.end,localTime(s).clock);
    assert.equal(s.jug,other.jug-(s.ticks>=48?kit.opening.dayCost:0));
    assert.ok(localTime(s).dawn);
    take(other,kit).rest(n);
    assert.deepEqual(s.sanity,other.sanity);
    assert.equal(s.jug,other.jug);
    assert.deepEqual(s.society,other.society);
    assert.deepEqual(s.company.members,other.company.members);
    assert.deepEqual(s.faith.petitions,other.faith.petitions);
    assert.equal(s.society.areas[s.map.area.id]!.days.at(-1)!.ticks,s.ticks);
    checkAccounts(s);
  }
});

test('短日照地区熄灯休息，独见追上时停在当段。未到的清晨不能提前交账',()=>{
  for(const name of ['河灯','远岸']) {
    const kit=swappedWatch(name);
    for(const line of kit.campaign.journeys) Object.assign(line,{offset:6,daylight:6,ticks:3,lit:false});
    validateLibrary(kit);
    const {s,route,station}=openWatch(name,kit);
    const {go,choose,travel,play}=take(s,kit);
    choose('town/settle');choose('town/manage');
    go(route.home);if(s.on) play({type:'lamp'});
    travel(kit.regions.find(r=>r.id!==station.area)!.id);
    assert.ok(!light(s,kit).lit);
    const other=structuredClone(s),start=s.ticks,amount=s.jug,forecast:Interval[]=[];
    const end=resolve(s,{type:'rest',until:'dawn'},kit,forecast);
    assert.ok(end.turn && end.turn.text.includes('独见'));
    assert.equal(s.hp,0);
    assert.ok(s.ticks<42 && s.ticks>start);
    assert.equal(forecast.length,s.ticks-start);
    assert.equal(s.society.areas[s.map.area.id]!.days.length,0);
    assert.equal(s.expedition.remains.at(-1)!.amount,amount);
    const {play:step}=take(other,kit);
    for(let i=start;i<=s.ticks;i++) step({type:'rest'});
    assert.equal(other.ticks,s.ticks);
    assert.equal(other.hp,0);
    assert.deepEqual(other.expedition.remains,s.expedition.remains);
    assert.deepEqual(other.society,s.society);
    assert.deepEqual(other.company.members,s.company.members);
    assert.deepEqual(other.faith.petitions,s.faith.petitions);
    checkAccounts(s);
  }
});

test('援护按到点的先后结算，迟到的挡护留到下一击。撤退保留预告，换方式要本人到场',()=>{
  for(const tag of ['冷雨','阵风']){
    const kit=swappedWatch(tag);
    kit.creatures.forEach(v=>{
      v.speed=8;v.hp=30;
      v.moves=[{...v.moves[0]!,shape:'column',tell:'石屑飞散。',power:4},{...v.moves[1]!,shape:'row',tell:'有声音贴地传来。',power:4}];
    });
    const route=watchRoute(tag,kit,true);
    const s=create(route.seed,kit);
    const {play,go,choose}=take(s,kit);
    choose('people/join');
    const ally=helper(s)!;
    const aid=kit.campaign.assists.find(v=>v.stamina===2)!;
    assert.equal(ally.talent,'guide');
    const baseline=structuredClone(s);
    for(const cover of [true,false]) {
      Object.assign(s,structuredClone(baseline));
      if(!cover) choose('people/assist/'+ally.id+'/'+aid.id);
      play({type:'lamp'});go(route.at);
      const f=s.troubles[s.at]!.foe!;
      delete f.odd;
      const act=(move:'enter'|'pulse'|'guard'|'leave')=>play({type:'fight',move});
      act('enter');
      const hp=s.hp,start=s.stamina;
      act('pulse');
      assert.deepEqual(observe(s,kit).trouble!.foe!.order,['player','foe','night','player']);
      act('pulse');
      assert.equal(s.hp,hp-4);
      assert.equal(s.stamina,start-(cover?4:2));
      assert.equal(f.cover,cover?2:0);
      assert.equal(f.plan?.reaction,undefined);
      assert.ok(witnessed(s,ally.id)?.memories.some(line=>line.includes('援护')));
      act('pulse');
      assert.equal(s.hp,hp-(cover?6:8));
      assert.equal(f.plan?.reaction,cover?kit.campaign.reactions.find(v=>v.when.includes('winded'))!.id:undefined);
      const aimed=structuredClone(f.intent),plan=structuredClone(f.plan);
      act('leave');assert.equal(f.cover,undefined);
      act('enter');
      assert.deepEqual(f.intent,aimed);assert.deepEqual(f.plan,plan);
      assert.equal(resolve(s,{type:'choose',id:'people/assist/'+ally.id+'/'+aid.id},kit).reason,'unavailable');
    }
  }
});

test('请模型转述当班祈告只接收原话，确认前不扣魂。赠魂与降祸分支、重开和同版复原相互独立',async t=>{
  const root=mkdtempSync(join(tmpdir(),'soul-watch-')),file=join(root,'world.sqlite');
  t.after(()=>rmSync(root,{force:true,recursive:true}));
  const kit=swappedWatch('远舟'),{s,route,steps}=openWatch('灰蓝云',kit);
  const plan=schedule(kit,'warning',route.road);
  const {go,choose}=take(s,kit,steps);choose(plan);go(route.home);choose('faith/ask');
  const game=new WorldGame(file,{seed:route.seed,kit});
  const {send,read}=journey(game);
  const words='把灯留到我回来';
  let final,other;
  try {
    for(const a of steps) send(a);
    const start=read(),c=start.scene.calls.pending[0]!;
    // 请求模型以前分一次支，再从同一步已有提案的时点分支，分别核对两份页序。
    game.branch(solo,start.state.version,'harm');
    const ask=conversation(game),question='回应祈告，赠给对方三份魂，告诉对方“'+words+'”。';
    const glance=await ask.inspect('看看脚下');
    assert.ok(!glance.prompt.includes(c.voice));
    const {prompt}=await ask.inspect(question);
    const choice=Number(/^act\.([0-9]+) 赠出 3 份魂/m.exec(prompt)?.[1]);
    assert.ok(choice && prompt.includes(c.voice));
    for(const bad of [{choice,words:'把灯交给队长'},{choice,words,earned:3},{choice,words:' '}]){
      const answer=await ask(bad,question);
      assert.ok(answer.page.corrected && !answer.page.offer);
    }
    const yes=await ask({choice,words},question);
    const a=yes.page.offer!.action;
    assert.deepEqual(a,{type:'choose',id:'faith/give/'+c.id,words});
    assert.deepEqual(read().state,start.state);
    const proposed=read();
    const late=game.branch(solo,start.state.version,'undecided');
    assert.deepEqual(late.pages,proposed.pages);
    assert.deepEqual(late.scene.calls,start.scene.calls);
    const fork=journey(game,'harm');
    fork.send({type:'choose',id:'faith/harm/'+c.id});
    send(a);send(a,false);
    const own=await game.handle({...solo,op:'tell',expectedVersion:read().state.version,mode:'local',requestId:'personal'});
    assert.ok('page' in own && own.page.text.includes(words));
    const unrelated=await ask.inspect('向身旁的人打个招呼',own.page.pageId);
    assert.ok(!unrelated.prompt.includes(words));
    const recall=await ask(prose('那句祈告还留在记忆里。'),'上次祈告我说过什么？');
    assert.ok(recall.prompt.includes(words));
    const street=await ask.inspect('看看街上还有谁',recall.page.pageId);
    assert.ok(!street.prompt.includes(words) && !street.prompt.includes(c.voice));
    for(const j of [{send},fork]) j.send({type:'go',to:route.at});
    final=read();other=fork.read();
    assert.equal(final.scene.desk!.rosters[0]!.pot,3);
    assert.equal(other.scene.desk!.rosters[0]!.pot,0);
    assert.ok(other.scene.desk!.rosters[0]!.record.some(r=>!r.success));
    assert.ok(!JSON.stringify(other).includes(words));
    assert.equal(final.scene.calls.history[0]!.answer,words);
    const undecided=journey(game,'undecided').read();
    assert.deepEqual(undecided.scene,start.scene);
    assert.deepEqual(undecided.pages,proposed.pages);
    assert.ok(undecided.pages.at(-1)?.offer);
  } finally {game.close();}
  const archive=pack(file,kit),dir=join(root,'同版');
  restore(archive,dir,kit);
  assert.deepEqual(pack(join(dir,'world.sqlite'),kit),archive);
  const again=new WorldGame(join(dir,'world.sqlite'),{kit});
  try {assert.deepEqual(again.open(solo),final);assert.deepEqual(journey(again,'harm').read(),other);}
  finally {again.close();}
});

test('两处前哨的同名求助可按名册区分。只把原话交给选中的一人，别人不能据为亲历',async()=>{
  for(const [i,tag] of ['铜壶','油布','旧井','布伞'].entries()) {
    const kit=swappedWatch(tag);
    kit.campaign.residentNames=['莫'];
    if(i%2) kit.campaign.residents.forEach(p=>p.role=i===3?'邮路值班员':'巡夜人');
    kit.campaign.duties.forEach(d=>d.segments=12);
    validateLibrary(kit);
    const {s,route,steps}=openWatch(tag,kit);
    const {go,choose,calm,rest}=take(s,kit,steps);
    go(route.road);calm();choose('town/camp');choose('town/post');go(route.at);go(route.home);
    // 第二处的援手按新路网走到前哨才发出当班的求助。
    for (let n=0;n<5 && !s.society.stations[route.road]!.watch.shift;n++) rest(1);
    const game=new WorldGame(':memory:',{kit,seed:route.seed});
    try {
      const {send,read}=journey(game),ask=conversation(game);
      for(const a of steps) send(a);
      const {scene}=read(),rosters=scene.desk!.rosters,calls=scene.calls.pending;
      assert.equal(rosters.length,2);
      assert.equal(new Set(rosters.flatMap(r=>r.team.map(t=>t.name))).size,4);
      assert.equal(calls.length,2);
      assert.notEqual(calls[0]!.voice,calls[1]!.voice);
      for(const r of rosters) {
        assert.ok(calls.some(p=>p.voice.includes(r.active!.worker)));
        assert.equal(r.team.find(p=>p.status==='值守')!.name,r.active!.worker);
        assert.ok(!calls.some(p=>p.voice.includes(r.place)));
      }
      const r=rosters[i%2]!,other=rosters[1-i%2]!;
      const chosen=calls.find(c=>c.voice.includes(r.active!.worker))!;
      send({type:'choose',id:'faith/ask/'+chosen.id});
      const listened=read().scene.calls.pending.find(v=>v.id===chosen.id)!;
      assert.ok(listened.voice.includes(r.place) && !listened.voice.includes(other.place));
      const words=i===3?'请把回信留到下一班':'请把写有月亮的纸条收好';
      const line='给正在祈告的'+r.active!.worker+'赠魂，告诉对方“'+words+'”。';
      const {prompt}=await ask.inspect(line);
      const matches=prompt.split('\n').filter(row=>/^act\.\d+ 赠出 3 份魂/.test(row));
      assert.equal(matches.length,2);
      assert.doesNotMatch(prompt,/旅人在查阅自己的记录|你的寄件附言/);
      const choice=Number(matches.find(row=>row.includes(listened.voice))!.split(' ')[0]!.slice(4));
      const answer=await ask({choice,words},line);
      const action=answer.page.offer!.action;
      assert.deepEqual(action,{type:'choose',id:'faith/give/'+chosen.id,words});
      const result=send(action),after=result.scene;
      assert.ok(result.steps.at(-1)!.text.includes(r.active!.worker));
      assert.ok(!result.steps.at(-1)!.text.includes(other.active!.worker));
      assert.equal(after.desk!.rosters.find(p=>p.at===r.at)!.pot,3);
      assert.equal(after.desk!.rosters.find(p=>p.at===other.at)!.pot,0);
      assert.equal(after.calls.pending.length,1);
      assert.notEqual(after.calls.pending[0]!.id,chosen.id);
      assert.ok(after.targets.length);
      const bystander=await ask.inspect('跟身旁的人打个招呼');
      assert.ok(!bystander.prompt.includes(words));
      const told=await ask(prose(words),'我当面把这句话告诉你，'+words);
      assert.ok(!told.page.corrected && told.page.text.includes(words));
      send({type:'go',to:route.at});
      if(r.at!==route.at) send({type:'go',to:r.at});
      const arrived=read(),speaker=arrived.scene.targets.findIndex(p=>p.name===r.active!.worker)+1;
      assert.ok(speaker);
      const own=await ask(prose(words,{op:'face',who:read().scene.targets[speaker-1]!.id,expression:'smile'}),'说说上次祈告收到的回音');
      assert.ok(!own.page.corrected && own.page.text.includes(words));
      for(const person of r.team) {
        const seen=await game.handle({...solo,op:'witness',id:person.id,expectedVersion:read().state.version});
        assert.ok('sight' in seen);
        assert.equal(seen.sight.name,person.name);
        assert.equal(seen.sight.memories.some(m=>m.includes(words)),person.name===r.active!.worker);
      }
    } finally { game.close(); }
  }
});

test('原地撤营重建不能重置当天的祈告。第二个当地清晨重新计日',()=>{
  for(const tag of ['榛树','漫长','落星']) {
    const kit=swappedWatch(tag);
    const {s,route}=openWatch('再来'+tag,kit);
    const {go,choose,play,rest}=take(s,kit);
    go(route.home);choose('faith/decline');go(route.at);
    choose('town/withdraw');choose('town/remove');choose('town/camp');choose('town/post');go(route.home);
    rest(1);
    const calls=()=>s.faith.petitions.filter(c=>c.kind==='shift' && c.at===route.at);
    assert.equal(calls().length,1);
    assert.equal(observe(s,kit).calls.pending.length,0);
    const today=localTime(s).day;
    play({type:'rest',until:'dawn'});
    assert.equal(localTime(s).day,today+1);
    assert.equal(calls().length,2);
    assert.equal(calls()[1]!.heard,s.ticks);
    assert.equal(observe(s,kit).calls.pending.length,1);
    checkAccounts(s);
  }
});

test('两处前哨同时给同一路口送光，先验长班。相同效果不重付，长班断供还有短班',()=>{
  for(const [i,tag] of ['白尘','尖塔','篱笆','雾屋'].entries()) {
    const kit=swappedWatch(tag);
    kit.density.foes=i%2?0:100;
    const poor=i===3;
    if(poor) kit.campaign.town.stock=kit.campaign.town.outpost*2+1;
    // 两处前哨之间有两段路，第二班组还要从聚落赶来。使头班工时与实走到岗间隔相同。
    kit.campaign.duties.forEach(d=>d.segments=poor?8:9);
    const short=kit.campaign.duties.find(d=>d.effect==='beacon')!;
    const long={...short,name:tag+'长明灯',id:'long',duration:short.duration+4,cost:2};
    kit.campaign.duties.push(long);
    validateLibrary(kit);
    // 从实际路网找三处相连野地。两端建前哨，中央路口不建站。
    const find=()=>{
      for(let n=0;n<40;n++){
        const world=openWatch(tag+n,kit),{s,route}=world;
        const other=s.map.sites[route.road]!.exits.find(x=>x!==route.at && !s.map.sites[x]!.settled);
        if(other) return {...world,other};
      }
      throw Error('找不到三处相连野地 '+tag);
    };
    const {s,station,other,route}=find(),{go,calm,choose,rest}=take(s,kit);
    go(route.road);calm();go(other);calm();choose('town/camp');choose('town/post');
    const second=s.society.stations[other]!;
    for(let n=0;n<5 && !second.watch.shift;n++) rest(1);
    const until=second.watch.shift!.due;
    assert.equal(until,station.watch.shift!.due);
    choose('town/duty/'+(i?long:short).id+'/'+route.road);
    go(route.road);go(route.at);choose(schedule(kit,'beacon',route.road));
    if(i<2) choose('faith/give/'+second.watch.shift!.prayer!);
    const before=second.watch.pot,store=s.society.areas[s.map.area.id]!,stock=store.stock;
    rest(until+short.segments-s.ticks);
    const firstWins=!i || poor;
    const [winner,otherPost]=firstWins?[station,second]:[second,station];
    const active=watchEffect(s,route.road,'beacon')!,paid=winner.watch.reports.at(-1)!,skipped=otherPost.watch.reports.at(-1)!;
    assert.equal(active.from,winner.site);
    assert.equal(active.until,s.ticks+(firstWins?short:long).duration);
    assert.equal(paid.until,active.until);
    assert.equal(paid.warehouse+paid.donated,firstWins?short.cost:long.cost);
    assert.equal(stock-store.stock,paid.warehouse);
    assert.equal(before-second.watch.pot,paid.donated);
    if(i===0) assert.equal(second.watch.pot,3);
    if(i===1) assert.equal(second.watch.pot,1);
    assert.match(skipped.reason,poor?/储备不足/:/不能延长/);
    assert.equal(skipped.warehouse+skipped.donated+skipped.until,0);
    checkAccounts(s);
  }
});

test('调查手记只认现场核实的交班成果。迟到、暗处和已平息的目标不会补证或继续报信',()=>{
  for(const [tag,kind] of [['山影','beacon'],['雨路','warning'],['晴空','warning']] as const) {
    const kit=swappedWatch(tag);
    kit.density.devices=0;
    kit.campaign.stories=kit.campaign.stories.filter(t=>t.paths.includes('patrol'));
    validateLibrary(kit);
    const find=()=>{
      for(let n=0;n<60;n++){
        const route=watchRoute(tag+n,kit,true),preview=create(route.seed,kit);
        take(preview,kit).choose('story/start');
        if(preview.chronicle.thread!.site===route.road) return openWatch(tag+n,kit,n%3,true);
      }
      throw Error('找不到邻路的调查 '+tag);
    };
    const {s,station,route}=find(),{go,rest,choose,play,calm}=take(s,kit);
    choose(schedule(kit,kind,route.road));
    go(route.home);choose('story/start');
    const thread=s.chronicle.thread!;
    assert.equal(thread.site,route.road);
    const count=(world:typeof s)=>world.chronicle.thread!.proof.filter(p=>p.kind==='watch').length;
    rest(station.watch.shift!.due-s.ticks);
    go(route.at);choose(schedule(kit,'rest',route.at));
    rest(station.watch.shift!.due-s.ticks);
    const done=watchEffect(s,route.road,kind)!;
    assert.ok(done);
    assert.equal(thread.step,'search');
    assert.equal(count(s),0);
    const late=structuredClone(s),delayed=take(late,kit);
    delayed.rest(done.until-late.ticks);
    delayed.go(route.road);
    assert.equal(count(late),0);
    assert.equal(late.chronicle.thread!.step,'search');
    play({type:'lamp'});
    go(route.road);
    if(kind==='warning') {
      assert.equal(light(s,kit).lit,false);
      assert.equal(count(s),0);
      play({type:'lamp'});
      assert.ok(observe(s,kit).trouble!.foe!.warning);
    } else assert.equal(light(s,kit).source,'beacon');
    assert.equal(count(s),1);
    assert.equal(thread.step,'send');
    assert.ok(observe(s,kit).services.some(r=>r.kind===kind));
    if(kind==='warning') {
      calm();
      assert.equal(observe(s,kit).trouble!.foe!.warning,'');
      assert.ok(!observe(s,kit).services.some(r=>r.kind===kind));
    }
    rest(done.until-s.ticks);
    assert.equal(count(s),1);
    assert.equal(watchEffect(s,route.road,kind),undefined);
    checkAccounts(s);
  }
});

test('交班只认开班时核实的个体，换成同种生物不签预警、不扣供给',()=>{
  const kit=swappedWatch('换班');
  const {s,route,station}=openWatch('路边两串足迹',kit,1,true);
  const {choose,rest}=take(s,kit);
  choose(schedule(kit,'warning',route.road));
  rest(station.watch.shift!.due-s.ticks);
  const signed=station.watch.shift!;
  const issue=s.troubles[route.road]!,subject=issue.foe!;
  assert.equal(signed.subject,subject.id);
  issue.foe={...subject,id:subject.id+'-later'};
  const before=s.society.areas[station.area]!.stock;
  rest(signed.due-s.ticks);
  const record=station.watch.reports.find(r=>r.id===signed.id)!;
  assert.ok(record.reason);
  assert.equal(record.subject,subject.id);
  assert.equal(record.warehouse+record.donated,0);
  assert.equal(s.society.areas[station.area]!.stock,before);
  assert.equal(watchEffect(s,route.road,'warning'),undefined);
});

test('常住只保入口的床和门，空地与山后重建，撤回居民不影响已有灯桩',()=>{
  const kit=swappedWatch('营地');
  const {s,route,station}=openWatch('营地的背坡',kit);
  const {go,choose,play,rest}=take(s,kit);
  for(let n=0;n<8 && station.crew.some(id=>s.company.members[id]!.site!==route.at);n++) rest(1);
  choose('town/settle');
  const front=()=>s.map.sites[route.at]!.space;
  const beds=structuredClone(station.beds),doors=structuredClone(front().portals);
  const first=observe(s,kit).frame.layout;
  go(route.home);
  assert.equal(front().decks.length,0);
  assert.deepEqual(station.beds,beds);
  go(route.at);
  assert.notEqual(observe(s,kit).frame.layout,first);
  assert.deepEqual(front().portals,doors);
  assert.deepEqual(front().decks[0]!.beds,beds);
  assert.ok(observe(s,kit).here.settled);
  const walk=(zone:string)=>play({type:'walk',to:observe(s,kit).space.connections.find(c=>c.toDeck===zone)!.to});
  if(observe(s,kit).space.connections.some(c=>c.toDeck==='approach')) walk('approach');
  walk('fork');
  const outside=observe(s,kit);
  assert.equal(outside.here.settled,false);
  assert.equal(outside.here.sky,'eternal');
  play(outside.wilderness!.action!);
  if(observe(s,kit).space.connections.some(c=>c.toDeck==='approach')) walk('approach');
  walk('entry');
  choose('town/withdraw');
  assert.equal(observe(s,kit).here.settled,false);
  go(route.home);go(route.at);
  assert.equal(observe(s,kit).frame.layout,outside.frame.layout);
  assert.ok(observe(s,kit).wilderness?.retained);
});
