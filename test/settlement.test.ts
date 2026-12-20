import { test, type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { SoulLedger, type Branch } from '../src/ledger.ts';
import { settle, type Action } from '../src/rules.ts';
import { budget, closeBooks, supplies } from '../src/settlement.ts';
import { receipt } from '../src/ecology.ts';
import { habitat, observe, roadHome } from '../src/region.ts';
import { forecast } from '../src/forecast.ts';
import { describe } from '../src/narration.ts';

const main={saveId:'inn',branchId:'main'};
const rest={type:'segment',activity:'rest'} as const;
function inn(t:TestContext, jug=16) {
  const dir=mkdtempSync(join(tmpdir(),'inn-'));
  const file=join(dir,'book.sqlite');
  let ledger=new SoulLedger(file);
  t.after(()=>{ledger.close();rmSync(dir,{recursive:true,force:true});});
  const sanity={current:100,recoverableMax:100,baseMax:100};
  ledger.create(main,{seed:'midnight',balances:{jug,pot:0},devices:['lamp'],lives:{
    player:{souls:2,sanity},witness:{souls:1,sanity},night:{souls:1,nightborn:true}
  },daily:[{type:'eat',lifeId:'player',from:'jug',amount:3},{type:'power',deviceId:'lamp',from:'jug',amount:1}]});
  const state=(ref=main)=>ledger.snapshot(ref);
  let index=0;
  function act(action:Action,ref:Branch=main,error?:string) {
    const before=state(ref);
    const request={...ref,action,expectedVersion:before.version,actionId:'east'+(++index)};
    const result=ledger.submit(request);
    if (error) {
      assert.deepEqual(result,{ok:false,reason:error,version:before.version});
      assert.deepEqual(state(ref),before);
    } else assert.deepEqual(result,{ok:true,version:before.version+1});
    assert.deepEqual(ledger.submit(request),result);
    return request;
  }
  const open=()=>{ledger.close();ledger=new SoulLedger(file);return ledger;};
  const go=(to:string,ref=main)=>act({type:'travel',to},ref);
  return {state,act,open,go,get ledger(){return ledger;}};
}

test('G 日均四案共用百人三餐。扩张第四天优先保饭与照明，货梯缺六十份不透支',()=>{
  const plans=(['keep','expand','save','trade'] as const).map(budget);
  assert.deepEqual(plans.map(b=>[b.outer,b.near,b.trade,b.meals,b.facilities,b.net]),[
    [330,80,0,300,90,20],[330,0,0,300,90,-60],[330,0,0,300,30,0],[330,0,70,300,90,10],
  ]);
  let reserve=180;
  for (const expected of [120,60,0,0]) {
    const day=closeBooks('expand',reserve,0);
    assert.equal(day.shortfall,reserve===0?60:0);
    assert.equal(day.paid,reserve===0?330:390);
    assert.equal(day.closing,expected);
    reserve=day.closing;
  }
  assert.equal(closeBooks('save',0,0).closing,0);
  assert.equal(closeBooks('trade',0,0).closing,10);
});

test('仓库从 180 到 200，交班记录已在近桥八十份内。快进与逐段一致，缺个人日程整笔回滚',t=>{
  const {act,state,ledger,open}=inn(t,4);
  const slow=ledger.fork(main,0,'slow');
  const request=act({type:'settleDay',day:1});
  const done=state();
  const book=done.region!.town!;
  assert.equal(book.reserve,200);
  assert.equal(book.last!.squad,receipt(done).shipped);
  assert.ok(book.last!.squad>0);
  assert.equal(book.last!.near,80);
  assert.equal(done.balances.jug,0);
  assert.equal(done.consumed,4);
  for(let i=0;i<48;i++) act(rest,slow);
  assert.deepEqual({...state(slow),version:done.version},done);
  assert.deepEqual(open().submit(request),{ok:true,version:1});
  assert.deepEqual(state(),done);
  act({type:'settleDay',day:2},main,'insufficient');
  assert.deepEqual(state(),done);
});

test('旧档从当前交班数起记，跨日不追补往日或重复计入之前的班次',t=>{
  const {act,state}=inn(t);
  act({type:'settleDay',day:1});
  for(let i=0;i<47;i++) act(rest);
  const old=state();
  delete old.region!.town;
  const before=receipt(old).shipped;
  assert.ok(before>2);
  assert.equal(settle(old,rest),undefined);
  const town=old.region!.town!;
  assert.equal(town.reserve,200);
  assert.equal(town.last!.squad,receipt(old).shipped-before);
  assert.equal(town.last!.day,2);
});

const post={type:'settlement',order:'outpost'} as const;
const expand={type:'settlement',order:'expand'} as const;
const keep={type:'settlement',order:'keep'} as const;

test('摸黑进过空屋不能当作核实床位。点亮提灯后记下，回去不用再查',t=>{
  const {state,go,act,ledger,open}=inn(t);
  go('bridge');go('street');go('room');
  assert.equal(observe(state()).layout,null);
  const dark=ledger.fork(main,state().version,'blind');
  act({type:'power',from:'jug',amount:1,deviceId:'lamp'});
  assert.ok(observe(state()).layout?.items.some(it=>it.id==='cot'));
  act({type:'lamp',on:false});
  for(const ref of [main,dark]) {go('street',ref);go('bridge',ref);}
  const surveyed=(ref=main)=>forecast(state(ref)).council!.checks.find(check=>check.id==='room')!.done;
  open();
  assert.equal(surveyed(dark),false);
  assert.equal(surveyed(),true);
});

test('首班车过桥后可在下一站追上。迁回不让已出发的班车再走一次，旧分支仍走旧路',t=>{
  const game=inn(t,30);
  const {state,go,act,ledger,open}=game;
  survey(game);
  act(post);
  const old=ledger.fork(main,state().version,'near');
  act(keep,old);
  act({type:'settlement',order:'save'});
  for(const ref of [main,old]) act({type:'settleDay',day:1},ref);
  const cart=(ref=main)=>observe(state(ref)).dispatch;
  go('bridge');go('street');
  assert.equal(cart()?.route,'outer');
  assert.match(cart()!.words,/首班.*坡道/);
  assert.equal(observe(state(),'witness').dispatch,null);
  go('camp');
  assert.match(cart()!.words,/营火/);
  go('street');go('bridge');
  act(keep);
  for(let i=0;i<2;i++) act(rest);
  open();
  assert.equal(observe(state()).clock,'08:00');
  assert.equal(cart(),null);
  assert.equal(forecast(state()).council!.shift.departure,'06:00');
  go('bridge',old);
  assert.equal(cart(old),null);
  for(let i=0;i<4;i++) act(rest,old);
  assert.equal(cart(old)?.route,'near');
  go('street',old);go('arch',old);
  assert.equal(cart(old),null);
  act({type:'power',deviceId:'lamp',amount:1,from:'jug'},old);
  assert.match(cart(old)!.words,/拱洞/);
  act(rest,old);
  assert.equal(cart(old),null);
});

function survey(game:ReturnType<typeof inn>) {
  const {act,go}=game;
  go('bridge');go('street');
  act({type:'power',deviceId:'lamp',from:'jug',amount:2});
  act({type:'encounter',move:'skirt'});
  go('arch');
  act({type:'encounter',move:'skirt'});
  go('street');go('camp');go('street');go('room');go('street');
  go('bridge');go('kitchen');
}

test('勘察两处退路、营火和床位后才能轮值。前哨仍在永夜，入住即停生，次晨才见光',t=>{
  const game=inn(t);
  const {act,state,go}=game;
  act(post,main,'survey_required');
  act(expand,main,'outpost_required');
  survey(game);
  const before=state();
  assert.equal(before.region!.ticks,8);
  assert.equal(forecast(before).council!.options.outpost.reason,null);
  act(post);
  go('bridge');go('street');
  assert.equal(observe(state()).east,'outpost');
  assert.equal(observe(state()).here.canSpawn,true);
  act(expand,main,'out_of_reach');
  go('bridge');
  act(expand);
  const waiting=state();
  assert.equal(waiting.region!.ticks,8);
  assert.equal(observe(waiting).east,'waiting');
  assert.equal(observe(waiting).bowl,'table');
  assert.equal(habitat(waiting.region!,'arch').canSpawn,false);
  go('street');
  const edge=observe(state());
  assert.equal(edge.here.settled,true);
  assert.equal(edge.here.lit,false);
  assert.equal(edge.here.canSpawn,false);
  assert.deepEqual(roadHome(state().region!),[]);
  assert.equal(edge.exits.find(x=>x.id==='camp')!.settled,false);
  for(const id of ['room','arch']) assert.equal(edge.exits.find(x=>x.id===id)!.settled,true);
  act({type:'escort'},main,'already_home');
  go('bridge');go('kitchen');
  act({type:'settleDay',day:1});
  const dawn=state();
  assert.equal(observe(dawn).east,'district');
  assert.equal(dawn.region!.town!.reserve,120+receipt(waiting).shipped);
  assert.equal(dawn.region!.bowl.at,'street');
  assert.equal(receipt(dawn).shipped,receipt(waiting).shipped);
  for (const site of ['street','arch'] as const)
    assert.deepEqual(dawn.ecology!.grounds[site].herd,waiting.ecology!.grounds[site].herd);
  act({type:'lamp',on:false});
  go('bridge');
  assert.equal(observe(state()).bowl,null);
  go('street');
  assert.equal(observe(state()).here.source,'sun');
  assert.equal(observe(state()).bowl,'table');
  assert.match(observe(state()).detail!,/早餐摊/);
  act({type:'bowl',take:true});
  act({type:'bowl',take:false});
  go('arch');
  assert.equal(observe(state()).here.lit,false);
  assert.equal(observe(state()).here.canSpawn,false);
  assert.equal(state().reports!.player!.sources.eternal,undefined);
  go('street');go('bridge');
  act(keep);
  assert.equal(state().region!.bowl.at,'bridge');
  go('street');
  assert.equal(observe(state()).here.canSpawn,true);
  assert.equal(observe(state()).here.sky,'eternal');
  assert.deepEqual(state().region!.layouts,before.region!.layouts);
});

test('同一前哨四种去留都能重开重放。停梯与商路单算，带在身上的碗不跟着摊车复制',t=>{
  const game=inn(t,40);
  const {act,state,go,ledger,open}=game;
  go('bridge');act({type:'bowl',take:true});go('kitchen');
  survey(game);
  act(post);
  const at=state();
  const carry=receipt(at).shipped;
  for(const [order,net] of [['keep',20],['expand',-60],['trade',10],['save',0]] as const) {
    const ref=order==='save'?main:ledger.fork(main,at.version,order);
    const signed=act({type:'settlement',order},ref);
    act({type:'settleDay',day:1},ref);
    assert.equal(state(ref).region!.town!.reserve,180+net+(order==='keep'?0:carry));
    act({type:'settleDay',day:2},ref);
    assert.deepEqual(ledger.submit(signed),{ok:true,version:at.version+1});
    assert.equal(state(ref).region!.bowl.at,'pack');
    assert.equal(state(ref).region!.town!.reserve,180+net*2+(order==='keep'?0:carry));
    assert.equal(state(ref).region!.town!.plan,order);
  }
  const saved=state();
  const again=open();
  assert.deepEqual(state(),saved);
  assert.equal(observe(state({...main,branchId:'keep'})).east,'wild');
  const replay=again.fork(main,0,'replay');
  for (const event of again.history(main)) assert.deepEqual(again.submit({...event,...replay}),event.result);
  assert.deepEqual(state(replay),saved);
});

test('受伤的野鹿没有随前哨或城界重置，第一场日出后可借日光重逢',t=>{
  const game=inn(t,20);
  const {act,state,go}=game;
  survey(game);
  for (let i=0;i<24 && !state().ecology!.grounds.street.herd.length;i++) act(rest);
  go('bridge');go('street');
  act({type:'power',deviceId:'lamp',from:'jug',amount:1});
  const deer=observe(state()).tracks.find(track=>!track.fixed)!;
  assert.ok(deer);
  act({type:'track',id:deer.id});
  act({type:'encounter',move:'engage'});
  act({type:'encounter',move:'pulse'});
  act({type:'encounter',move:'leave'});
  const wounded=state().encounters![deer.id]!;
  assert.ok(wounded.health<wounded.maxHealth);
  go('bridge');act(post);act(expand);go('kitchen');
  act({type:'settleDay',day:1});
  act({type:'lamp',on:false});
  go('bridge');go('street');
  assert.equal(observe(state()).here.source,'sun');
  assert.deepEqual(state().encounters![deer.id],wounded);
  assert.ok(forecast(state()).encounter?.engage.after);
  act({type:'encounter',move:'engage'});
  assert.match(observe(state()).encounter!.log[0]!,/日光/);
  act({type:'encounter',move:'leave'});
  assert.equal(state().reports!.player!.sources.light,4);
  assert.equal(state().reports!.player!.sources.eternal,undefined);
});

test('05:30 入住，最后半小时仍无日照。随身壶不足时城界、摊位和仓库都不能提前跨日',t=>{
  const game=inn(t,6);
  const {act,state,go,ledger}=game;
  survey(game);
  for (let i=8;i<47;i++) act(rest);
  assert.equal(observe(state()).clock,'05:30');
  act(post);
  act(expand);
  const before=state();
  assert.equal(observe(before).east,'waiting');
  const short=ledger.fork(main,before.version,'empty');
  act({type:'transfer',from:'jug',to:'pot',amount:1},short);
  act(rest,short,'insufficient');
  assert.deepEqual(state(short).region,before.region);
  const fast=ledger.fork(main,before.version,'fast');
  act({type:'settleDay',day:1},fast);
  go('bridge');go('street');
  assert.equal(observe(state()).here.source,null);
  act(rest);
  const dawn=state();
  assert.equal(dawn.region!.town!.sunrise,1);
  assert.equal(observe(dawn).here.source,'sun');
  assert.equal(dawn.reports!.player!.sources.dark,-6);
  assert.equal(dawn.reports!.player!.sources.eternal,undefined);
  assert.equal(observe(dawn).bowl,'table');
  assert.deepEqual(dawn.region!.town,state(fast).region!.town);
  assert.deepEqual(dawn.ecology,state(fast).ecology);
  const event=ledger.history(main).at(-1)!;
  assert.match(describe(event.action,event.turn),/第一次.*日出/);
  assert.doesNotMatch(describe(event.action,event.turn),/仓库/);
});

test('轮值需要交接人和一班口粮。搭棚、安置与撤回只分配一套木料和四个睡袋',t=>{
  const game=inn(t);
  const {act,state,ledger}=game;
  survey(game);
  const unstaffed=ledger.fork(main,state().version,'empty-post');
  act({type:'death',lifeId:'witness'},unstaffed);
  act(post,unstaffed,'no_steward');
  const lean=state();
  lean.region!.town!.reserve=3;
  assert.equal(settle(lean,post),'no_rations');
  const original=state();
  assert.deepEqual(supplies(original),{frame:1,rolls:4});
  act(post);
  assert.deepEqual(supplies(state()),{frame:0,rolls:4});
  const copy=state();
  copy.region!.town!.stock!.rolls=3;
  assert.equal(settle(copy,expand),'no_rolls');
  act(expand);
  assert.deepEqual(supplies(state()),{frame:0,rolls:0});
  assert.equal(state().region!.town!.reserve,180);
  act({type:'settlement',order:'save'});
  assert.deepEqual(supplies(state()),{frame:0,rolls:0});
  act(keep);
  assert.deepEqual(supplies(state()),supplies(original));
  act(keep,main,'unchanged');
  act(post);act(keep);
  assert.deepEqual(supplies(state()),supplies(original));
});

test('登记厅安置须现场确认。缺席、人数不符、材料不足或已有住客都不能重复签。留桥开猎、重访与迁回一致',t=>{
  const game=inn(t);
  const {act,state,go,open}=game;
  const proposal={type:'lodge',place:'hall',people:4} as const;
  act(proposal,main,'visit_hall');
  go('bridge');go('hall');
  const empty=state();
  const layout=empty.region!.layouts.hall!;
  assert.ok(observe(empty).detail?.includes('登记厅'));
  assert.equal(observe(empty).here.settled,true);
  assert.ok(layout && !layout.bedding);
  act({...proposal,people:5},main,'no_volunteers');
  act({...proposal,people:1},main,'keep_together');
  const noWood=state();
  noWood.region!.town={east:'wild',plan:'keep',reserve:180,counted:0,stock:{rolls:4,frame:0}};
  assert.equal(settle(noWood,proposal),'no_frame');
  const full=state();
  full.region!.layouts.hall!.bedding=[{x:0,y:0,facing:'south'}];
  assert.equal(settle(full,proposal),'occupied');
  act(proposal);
  const signed=state();
  assert.equal(signed.region!.layouts.hall?.bedding?.length,4);
  assert.deepEqual(signed.region!.layouts.hall?.items,layout.items);
  assert.deepEqual(supplies(signed),{frame:0,rolls:0});
  assert.match(observe(signed).detail!,/睡袋/);
  act(proposal,main,'occupied');
  go('bridge');
  act(post,main,'occupied');
  go('kitchen');
  assert.match(observe(state()).detail!,/登记厅/);
  act({type:'settleDay',day:1});
  open();
  assert.equal(state().region!.town!.reserve,200);
  assert.equal(state().region!.bowl.at,'bridge');
  assert.equal(observe(state()).east,'wild');
  assert.ok(habitat(state().region!,'street').canSpawn);
  go('bridge');go('hall');
  assert.deepEqual(state().region!.layouts.hall,signed.region!.layouts.hall);
  go('bridge');
  act(keep);
  assert.deepEqual(supplies(state()),{frame:1,rolls:4});
  go('hall');
  assert.deepEqual(state().region!.layouts.hall,layout);
});

test('桥工每三小时轮休。旧街天亮后首班提前两小时走外线，货梯与商队改变，改约不收回已给的路权',t=>{
  const game=inn(t,30);
  const {state,go,act,ledger,open}=game;
  const shift=(ref=main)=>forecast(state(ref)).council!.shift;
  const first=shift();
  assert.equal(first.departure,'08:00');
  assert.equal(first.route,'near');
  assert.equal(first.lift,'open');
  assert.equal(first.on.at,'bridge');
  assert.equal(first.off.at,'kitchen');
  for(let i=0;i<6;i++) act(rest);
  assert.equal(shift().on.id,first.off.id);
  assert.equal(shift().off.id,first.on.id);
  survey(game);
  act(post);
  assert.equal(shift().on.at,'street');
  assert.equal(shift().off.at,'kitchen');
  const saved=ledger.fork(main,state().version,'lift');
  act({type:'settlement',order:'save'},saved);
  assert.equal(shift(saved).lift,'idle');
  assert.equal(shift(saved).freight,'ramp');
  act({type:'settlement',order:'trade'});
  assert.equal(shift().route,'outer');
  assert.equal(shift().off.at,'room');
  assert.equal(shift().passage,true);
  for (const ref of [main,saved]) act({type:'settleDay',day:1},ref);
  assert.equal(shift().departure,'06:00');
  assert.equal(shift().freight,'lift');
  assert.equal(shift().caravan,true);
  assert.equal(shift(saved).passage,false);
  assert.equal(shift(saved).caravan,false);
  go('bridge');go('street');
  assert.equal(observe(state()).crew?.id,first.on.id);
  assert.match(observe(state()).crew!.words,/交班|外线/);
  go('camp');
  assert.equal(observe(state()).crew,null);
  assert.equal(observe(state(),'witness').crew,null);
  go('street');go('bridge');
  act({type:'settlement',order:'save'});
  open();
  assert.equal(shift().passage,true);
  assert.equal(shift().caravan,false);
  assert.equal(shift().freight,'ramp');
  assert.equal(shift(saved).passage,false);
});

test('独行不强制经营。移交后缺口当日自动停梯保饭，不签贸易协议，未移交分支保留停供记录',t=>{
  const game=inn(t,30);
  const {state,act,go,ledger,open}=game;
  const letGo={type:'delegate',on:true} as const;
  survey(game);
  act(post);act(expand);
  const self=ledger.fork(main,state().version,'own');
  const receipt=act(letGo);
  act(letGo,main,'unchanged');
  act({type:'settlement',order:'trade'},main,'under_care');
  const counsel=(ref=main)=>forecast(state(ref)).council!;
  assert.equal(counsel().delegated,true);
  assert.equal(counsel(self).delegated,false);
  for (let day=1;day<=3;day++) for (const ref of [main,self]) {
    act({type:'settleDay',day},ref);
    assert.equal(state(ref).region!.town!.plan,'expand');
  }
  assert.equal(counsel().options.expand.next.plan,'save');
  assert.equal(counsel(self).options.expand.next.plan,'expand');
  go('bridge');go('street');
  for (let i=0;i<48;i++) act(rest);
  go('bridge');go('kitchen');
  act({type:'settleDay',day:4},self);
  assert.equal(counsel().plan,'save');
  assert.equal(counsel().last?.shortfall,0);
  assert.equal(counsel().last?.paid,330);
  assert.equal(counsel().shift.passage,false);
  assert.equal(counsel(self).shift.lift,'unpaid');
  assert.equal(counsel(self).plan,'expand');
  assert.ok(counsel(self).last!.shortfall>0);
  assert.equal(state().balances.jug,state(self).balances.jug);
  assert.equal(state().region!.bowl.at,'street');
  assert.equal(open().submit(receipt).ok,true);
  act({type:'delegate',on:false});
  act({type:'settlement',order:'trade'});
  assert.equal(counsel().shift.passage,true);
  assert.equal(counsel().delegated,false);
});
