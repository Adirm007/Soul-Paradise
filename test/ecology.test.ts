import assert from 'node:assert/strict';
import { test, type TestContext } from 'node:test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { habitat, initial, observe } from '../src/region.ts';
import { pressure } from '../src/ecology.ts';
import { SoulLedger, type Branch } from '../src/ledger.ts';
import { createWorld, settle, type Action } from '../src/rules.ts';
import { forecast } from '../src/forecast.ts';

const ref={saveId:'deer',branchId:'main'};
const rest={type:'segment',activity:'rest'} as const;
const dawn={type:'settleDay',day:1} as const;
function begin(t:TestContext,seed='midnight',file=':memory:') {
  let ledger=new SoulLedger(file);
  function reopen() {
    ledger.close();
    ledger=new SoulLedger(file);
    return ledger;
  }
  t.after(()=>ledger.close());
  ledger.create(ref,{ seed,balances:{jug:18},devices:['lamp'],
    lives:{player:{souls:2,sanity:{current:100,recoverableMax:100,baseMax:100}},night:{souls:1,nightborn:true}} });
  let seq=0;
  const state=(where:Branch=ref)=>ledger.snapshot(where);
  function send(action:Action,where:Branch=ref,reason?:string) {
    const before=state(where);
    const request={...where,expectedVersion:before.version,actionId:'m'+(++seq),action};
    const result=ledger.submit(request);
    if (reason) {
      assert.deepEqual(result,{ok:false,reason,version:before.version});
      assert.deepEqual(state(where),before);
    } else assert.ok(result.ok,JSON.stringify({action,result}));
    return request;
  }
  const go=(to:string,where:Branch=ref)=>send({type:'travel',to},where);
  const light=(where:Branch=ref)=>send({type:'power',from:'jug',deviceId:'lamp',amount:1},where);
  return {ledger,send,state,light,go,reopen};
}

test('营火与城界是稳定光源，地窖、营火和缺少开阔地的屋内不生鹿。提灯不会改写距离',()=>{
  const region=initial();
  region.at='street';
  region.ticks=30;
  region.darkTicks={street:29,arch:30,cellar:30,bridge:6};
  assert.equal(habitat(region,'bridge').distance,0);
  assert.equal(habitat(region,'street').distance,1);
  assert.equal(habitat(region,'arch').distance,2);
  for(const site of ['kitchen','cellar','bridge','camp','room'] as const) {
    assert.equal(pressure(habitat(region,site),6,0).birth,0,site);
  }
  const ground=habitat(region,'street');
  assert.ok(ground.space>0);
  const normal=pressure(ground,5,0);
  assert.ok(normal.birth>0 && normal.birth<1);
  assert.ok(normal.king>0 && normal.king<1);
  for(const larger of [{...ground,distance:2},{...ground,darkTicks:60},{...ground,space:ground.space*2}]) {
    const next=pressure(larger,5,0);
    assert.ok(next.birth>normal.birth);
    assert.ok(next.king>normal.king);
  }
  assert.ok(pressure(ground,10,0).king>normal.king);
  assert.equal(pressure(ground,5,normal.capacity).birth,0);
  region.lampOn=true;
  const lit=habitat(region,'street');
  assert.equal(lit.distance,ground.distance);
  assert.equal(lit.darkTicks,29);
  assert.equal(pressure(lit,5,0).birth,0);
  assert.ok(pressure(habitat(region,'arch'),5,0).birth>0);
});

test('远地按日快进与逐段同种同档，诞生的魂只在鹿群或猎队，查看、重发不跨时',t=>{
  const {ledger,state,send}=begin(t);
  const slow=ledger.fork(ref,0,'slow');
  const request=send(dawn);
  const fast=state();
  const ecology=fast.ecology!;
  assert.equal(ecology.through,48);
  assert.deepEqual(Object.keys(ecology.grounds).sort(),['arch','street']);
  for(const zone of Object.values(ecology.grounds)){
    assert.ok(zone.born>0);
    assert.ok(zone.shipped>0);
    assert.equal(zone.run,48);
    assert.equal(zone.born,zone.herd.length+zone.caught);
    assert.equal(zone.issued,zone.shipped+zone.herd.reduce((n,deer)=>n+deer.souls,0));
  }
  assert.equal(fast.balances.jug,18);
  assert.equal(fast.consumed,0);
  assert.deepEqual(ledger.submit(request),{ok:true,version:1});
  forecast(fast); observe(fast);
  assert.deepEqual(state(),fast);
  for(let i=0;i<48;i++) send(rest,slow);
  assert.deepEqual({...state(slow),version:1},fast);
});

test('交班段抵达拱洞，现场的一头鹿不会也交给猎队。无光只让夜生同行者看清足迹',t=>{
  const {ledger,state,send,go,light}=begin(t);
  for(let i=0;i<5;i++) send(rest);
  const before=state();
  const deer=before.ecology!.grounds.arch.herd[0]!;
  assert.ok(deer && !deer.nightKing);
  const away=ledger.fork(ref,before.version,'away');
  send(rest,away);
  const far=state(away).ecology!.grounds.arch;
  assert.equal(far.shipped,deer.souls);
  assert.ok(!far.herd.some(d=>d.id===deer.id));
  go('bridge'); go('street'); go('arch');
  const arrived=state();
  const local=arrived.ecology!.grounds.arch;
  assert.equal(arrived.region!.ticks,6);
  assert.equal(local.shipped,0);
  assert.deepEqual(local.herd[0],deer);
  assert.deepEqual(observe(arrived).tracks,[]);
  assert.ok(observe(arrived,'night').signs.some(s=>s.includes(deer.mark)));
  assert.ok(!JSON.stringify(observe(arrived,'witness')).includes(deer.mark));
  light();
  const lit=state();
  assert.equal(observe(lit).encounter!.id,'ninth-arch');
  assert.ok(observe(lit).tracks.some(track=>track.id===deer.id && track.label.includes(deer.mark)));
  assert.deepEqual(lit.ecology,arrived.ecology);
  forecast(lit);
  assert.deepEqual(state(),lit);
});

test('追踪转入现场生命账，切换回原遭遇后仍可找回伤鹿。停表不能换目标，猎队不再收这头鹿',t=>{
  const {ledger,state,send,go,light}=begin(t);
  send(rest);
  const deer=state().ecology!.grounds.street.herd[0]!;
  const track={type:'track',id:deer.id} as const;
  const original={type:'track',id:'east-deer'} as const;
  send(track,ref,'out_of_reach');
  go('bridge'); go('street');
  send(track,ref,'out_of_reach');
  light();
  send({type:'track',id:'ninth-arch'},ref,'out_of_reach');
  const before=state();
  const chosen=send(track);
  const marked=state();
  assert.equal(marked.region!.ticks,before.region!.ticks);
  assert.deepEqual(marked.balances,before.balances);
  assert.equal(marked.lives[deer.id]!.souls,deer.souls);
  assert.ok(!marked.ecology!.grounds.street.herd.some(d=>d.id===deer.id));
  assert.equal(observe(marked).encounter!.id,deer.id);
  assert.equal(observe(marked).encounter!.health,deer.maxHealth);
  send(track,ref,'unchanged');
  send({type:'encounter',move:'engage'});
  send(original,ref,'in_encounter');
  send({type:'encounter',move:'pulse'});
  const hurt=observe(state()).encounter!;
  assert.equal(hurt.health,deer.maxHealth-3);
  send({type:'encounter',move:'leave'});
  send(original);
  assert.equal(observe(state()).encounter!.id,'east-deer');
  assert.equal(observe(state()).encounter!.phase,'available');
  go('bridge'); go('kitchen');
  while(state().region!.ticks<6) send(rest);
  const returned=state();
  assert.equal(returned.ecology!.grounds.street.shipped,0);
  assert.equal(returned.lives[deer.id]!.souls,deer.souls);
  go('bridge'); go('street'); light();
  send(track);
  const back=observe(state()).encounter!;
  assert.equal(back.phase,'withdrawn');
  assert.equal(back.health,hurt.health);
  assert.deepEqual(back.gauge,hurt.gauge);
  const latest=state();
  assert.deepEqual(ledger.submit(chosen),{ok:true,version:marked.version});
  assert.deepEqual(state(),latest);
});

test('猎队、身上、地面和壶内的魂不重算。未拾取先切走，明日仍可取，拾取后重试不再给',t=>{
  const {ledger,state,send,go,light}=begin(t);
  send(rest);
  go('bridge'); go('street'); light();
  const deer=state().ecology!.grounds.street.herd[0]!;
  const track={type:'track',id:deer.id} as const;
  send(track);
  send({type:'encounter',move:'engage'});
  const pulse={type:'encounter',move:'pulse'} as const;
  send(pulse);
  const prior=state();
  const finish=send(pulse);
  const won=state();
  assert.deepEqual(ledger.submit(finish),{ok:true,version:won.version});
  assert.equal(won.lives[deer.id]!.remains,deer.souls);
  assert.equal(won.lives[deer.id]!.souls,0);
  assert.equal(won.balances.jug,17);
  assert.equal(won.region!.ticks,prior.region!.ticks+1);
  send({type:'track',id:'east-deer'});
  go('bridge'); go('kitchen');
  send({type:'death',lifeId:deer.id},ref,'out_of_reach');
  send({type:'pickup',lifeId:deer.id,to:'jug'},ref,'out_of_reach');
  const claim={type:'encounter',move:'claim'} as const;
  send(claim,ref,'out_of_reach');
  send(dawn);
  const zone=state().ecology!.grounds.street;
  assert.equal(zone.born,zone.caught+zone.herd.length+1);
  assert.equal(zone.issued,zone.shipped+deer.souls+zone.herd.reduce((s,d)=>s+d.souls,0));
  go('bridge'); go('street'); light();
  assert.equal(observe(state()).tracks.find(d=>d.id===deer.id)?.phase,'won');
  send(track);
  assert.equal(observe(state()).encounter!.remains,deer.souls);
  const pickup=send(claim);
  const done=state();
  assert.equal(done.balances.jug,17);
  assert.equal(done.lives[deer.id]!.remains,0);
  assert.equal(done.region!.ticks,48);
  assert.deepEqual(ledger.submit(pickup),{ok:true,version:done.version});
  send(claim,ref,'no_remains');
  send({type:'track',id:'east-deer'});
  send(track,ref,'out_of_reach');
  assert.equal(state().balances.jug,17);
  assert.equal(ledger.snapshot(ledger.fork(ref,prior.version,'reconsider')).lives[deer.id]!.souls,deer.souls);
});

test('拱洞里的鹿有自己的行动。叠影保留上一拍，照水把蹄印映到斜对面。回声只应第九拱',t=>{
  for (const [seed,talent] of [['shadows-5','echo'],['shadows-71','mirror']] as const) {
    const {state,send,go,light}=begin(t,seed);
    for(let i=0;i<5;i++) send(rest);
    const king=state().ecology!.grounds.arch.herd.find(d=>d.nightKing)!;
    assert.equal(king.talent,talent);
    go('bridge'); go('street'); light();
    send({type:'travel',to:'arch',prayer:'listener'});
    assert.ok(observe(state()).encounter!.canCall);
    send({type:'track',id:king.id});
    const fight=()=>observe(state()).encounter!;
    assert.equal(fight().name,king.name);
    assert.equal(fight().mark,king.mark);
    assert.equal(fight().canCall,false);
    assert.equal(fight().fixture.name,'铁环');
    assert.deepEqual(fight().danger,talent==='echo'?[3,4]:[1,3,4]);
    send({type:'encounter',move:'engage'});
    send({type:'encounter',move:'call'},ref,'unheard');
    const predicted=forecast(state()).encounter!.choices['step-4']!;
    send({type:'encounter',move:'step',cell:4});
    assert.equal(fight().vigor.hp,predicted.hp);
    assert.equal(predicted.hp,8-king.force);
    assert.deepEqual(fight().danger,talent==='echo'?[0,3,4,6]:[0,1,2,3,6]);
    const next=forecast(state()).encounter!.choices.pulse!;
    send({type:'encounter',move:'pulse'});
    assert.equal(state().vigor!.hp,next.hp);
    assert.equal(state().encounters![king.id]!.health,next.health);
    assert.equal(state().encounters![king.id]!.phase,next.phase);
    assert.equal(next.hp,talent==='echo'?0:4);
    assert.equal(next.phase,talent==='echo'?'lost':'active');
  }
});

test('同地同种的鹿可凭痕迹区分。点灯、选中与换回固定遭遇都不会给别的鹿换记号',t=>{
  const {state,send,go,light}=begin(t,'cellar-109');
  send(dawn);
  go('bridge'); go('street'); light(); go('arch');
  const read=()=>observe(state()).tracks.filter(d=>!d.fixed);
  const tracks=read();
  assert.ok(tracks.length>=2);
  assert.equal(new Set(tracks.map(d=>d.label)).size,tracks.length);
  for (const d of tracks) {
    send({type:'track',id:d.id});
    assert.equal(observe(state()).encounter!.id,d.id);
    send({type:'track',id:'ninth-arch'});
    send({type:'lamp',on:false});
    assert.deepEqual(read(),[]);
    send({type:'lamp',on:true});
    assert.deepEqual(new Map(read().map(a=>[a.id,a.label])),new Map(tracks.map(a=>[a.id,a.label])));
  }
});

test('停表关库、强化、跨日、分支和重放都保留同一只夜王的伤势、招式与行动进度',t=>{
  const dir=mkdtempSync(join(tmpdir(),'soul-herd-'));
  const {state,send,go,light,reopen}=begin(t,'shadows-98',join(dir,'game.sqlite'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  send(rest);
  const deer=state().ecology!.grounds.street.herd[0]!;
  assert.equal(deer.nightKing,true);
  send(dawn);
  assert.deepEqual(state().ecology!.grounds.street.herd.find(d=>d.id===deer.id),deer);
  go('bridge'); go('street'); light();
  send({type:'track',id:deer.id});
  const engage={type:'encounter',move:'engage'} as const;
  send(engage);
  const move=send({type:'encounter',move:'pulse'});
  const held=state();
  const ledger=reopen();
  assert.deepEqual(state(),held);
  assert.deepEqual(ledger.submit(move),{ok:true,version:held.version});
  const escape=ledger.fork(ref,held.version,'escape');
  send({type:'encounter',move:'leave'},escape);
  send({type:'encounter',move:'skirt'},escape);
  assert.equal(state(escape).encounters![deer.id]!.phase,'passed');
  assert.equal(state(escape).lives[deer.id]!.souls,4);
  assert.deepEqual(state(),held);
  send({type:'encounter',move:'leave'});
  const injury=state().encounters![deer.id]!;
  send({type:'lamp',on:false});
  go('bridge'); go('kitchen');
  send({type:'enhance',lifeId:'player',from:'jug',amount:8});
  send({type:'settleDay',day:2});
  go('bridge'); go('street'); light();
  assert.deepEqual(state().encounters![deer.id],injury);
  send(engage);
  const back=observe(state()).encounter!;
  const original=observe(held).encounter!;
  assert.equal(back.max.hp,original.max.hp+8);
  for (const k of ['id','health','maxHealth','force','speed','gauge','position','danger','intent','mark'] as const) {
    assert.deepEqual(back[k],original[k],k);
  }
  const replay=ledger.fork(ref,0,'replay');
  for (const e of ledger.history(ref)) assert.deepEqual(ledger.submit({...e,...replay}),e.result);
  assert.deepEqual(state(replay),state());
});

test('满场时已追踪的鹿仍占地。提灯和光球保住原有个体，旧街与桥下的黑暗各自延续',t=>{
  const {state,send,go,light,ledger}=begin(t,'shadows-71');
  for(let i=0;i<3;i++) send(rest);
  const before=state();
  const lit=ledger.fork(ref,before.version,'lit');
  const street=()=>state().ecology!.grounds.street;
  const site=(where:Branch)=>state(where).ecology!.grounds.street;
  go('bridge',lit); go('street',lit);
  send({type:'equip',item:'wisp'},lit);
  send({type:'invoke',item:'wisp'},lit);
  for (let i=0;i<2;i++) send(rest,lit);
  assert.equal(observe(state(lit)).wisp,null);
  assert.equal(site(lit).run,0);
  assert.equal(state(lit).region!.darkTicks.street,3);
  assert.deepEqual(site(lit).herd,before.ecology!.grounds.street.herd);
  send(rest,lit);
  assert.equal(site(lit).run,1);
  assert.equal(state(lit).region!.darkTicks.street,4);
  send(rest);
  assert.equal(street().herd.length,2);
  go('bridge'); go('street'); light();
  const full=street();
  for(const deer of full.herd) send({type:'track',id:deer.id});
  assert.equal(street().herd.length,0);
  send(rest);
  assert.equal(street().run,0);
  assert.equal(state().region!.darkTicks.street,4);
  send({type:'lamp',on:false});
  send(rest);
  assert.deepEqual(state().ecology!.grounds.arch,state(lit).ecology!.grounds.arch);
  for(let i=0;i<5;i++) send(rest);
  assert.equal(street().born,2);
  assert.equal(street().shipped,0);
  send({type:'lamp',on:true});
  assert.deepEqual(observe(state()).tracks.filter(d=>!d.fixed).map(d=>d.id),full.herd.map(d=>d.id));
  send({type:'encounter',move:'skirt'});
  send({type:'lamp',on:false});
  go('bridge'); go('kitchen');
  send(dawn);
  assert.ok(street().born>2);
  assert.equal(street().born,street().herd.length+street().caught+2);
  for (const deer of full.herd) assert.equal(state().lives[deer.id]?.souls,deer.souls);
});

test('已有站位下追踪别的足迹，脚下的提灯不跳回入口，原地光球和两方各自的行动进度保留',t=>{
  const {state,send,go,light}=begin(t);
  send(rest);
  go('bridge'); go('street'); light();
  const deer=state().ecology!.grounds.street.herd[0]!;
  send({type:'equip',item:'wisp'});
  send({type:'encounter',move:'engage'});
  send({type:'encounter',move:'step',cell:6});
  send({type:'encounter',move:'leave'});
  send({type:'invoke',item:'wisp'});
  const before=observe(state());
  assert.equal(before.encounter?.position,6);
  send({type:'track',id:deer.id});
  const switched=observe(state());
  assert.deepEqual(switched.foot,before.foot);
  assert.deepEqual(switched.wisp,before.wisp);
  assert.equal(switched.encounter!.position,6);
  assert.equal(switched.remaining,before.remaining);
  assert.notDeepEqual(switched.encounter!.gauge,before.encounter!.gauge);
  send({type:'track',id:'east-deer'});
  assert.deepEqual(observe(state()).encounter,before.encounter);
});

test('没有生态字段的旧档从当前时刻交接。重开第 47 段的停表，原鹿带伤，次晨不补发八班魂',t=>{
  const dir=mkdtempSync(join(tmpdir(),'soul-pre-herd-'));
  const file=join(dir,'old.sqlite');
  const old=createWorld({seed:'midnight',balances:{jug:8},devices:['lamp'],lives:{player:{souls:2}}});
  old.region={...initial(),at:'street',visited:['kitchen','bridge','street'],ticks:47,
    darkTicks:{street:47,arch:47},fuel:1000,lampOn:true};
  for(const move of ['engage','pulse'] as const) assert.equal(settle(old,{type:'encounter',move}),undefined);
  assert.equal(old.encounters?.street?.health,3);
  assert.equal(old.ecology,undefined);
  const db=new DatabaseSync(file);
  new SoulLedger(db);
  db.prepare('INSERT INTO snapshots(save_id,branch_id,version,state) VALUES(?,?,?,?)')
    .run(ref.saveId,ref.branchId,19,JSON.stringify(old));
  db.close();
  let ledger=new SoulLedger(file);
  t.after(()=>{ledger.close();rmSync(dir,{recursive:true,force:true});});
  const next=ledger.fork(ref,19,'next');
  const before=ledger.snapshot(next);
  assert.equal(observe(before).encounter?.phase,'active');
  assert.deepEqual(observe(before).tracks,[]);
  forecast(before);
  assert.deepEqual(ledger.snapshot(next),before);
  assert.ok(ledger.submit({...next,expectedVersion:19,actionId:'finish',action:{type:'encounter',move:'pulse'}}).ok);
  ledger.close();
  ledger=new SoulLedger(file);
  const after=ledger.snapshot(next);
  assert.equal(after.day,1);
  assert.equal(after.ecology?.through,48);
  assert.equal(after.ecology!.grounds.street.born,0);
  assert.ok(after.ecology!.grounds.arch.born<=1);
  for (const ground of Object.values(after.ecology!.grounds)) assert.equal(ground.shipped,0);
  assert.equal(after.lives['east-deer']!.remains,1);
  assert.deepEqual(ledger.snapshot(ref),{...old,version:19});
});

test('追踪切回初次接触的沿阴鹿，不能把旧档的同编号生命或物件当成它',t=>{
  const ledger=new SoulLedger(':memory:');
  t.after(()=>ledger.close());
  ledger.create(ref,{seed:'midnight',balances:{jug:3},devices:['lamp'],lives:{
    player:{souls:2},'east-deer':{souls:32},'wild-street-1':{souls:24},
  }});
  const send=(action:Action)=>{
    const v=ledger.snapshot(ref).version;
    return ledger.submit({...ref,action,actionId:String(v),expectedVersion:v});
  };
  assert.ok(send(rest).ok);
  const wild=ledger.snapshot(ref).ecology!.grounds.street.herd[0]!;
  assert.notEqual(wild.id,'wild-street-1');
  for(const to of ['bridge','street']) assert.ok(send({type:'travel',to}).ok);
  assert.ok(send({type:'power',deviceId:'lamp',from:'jug',amount:1}).ok);
  assert.ok(send({type:'track',id:wild.id}).ok);
  const before=ledger.snapshot(ref);
  assert.deepEqual(send({type:'track',id:'east-deer'}),{ok:false,version:before.version,reason:'invalid_target'});
  assert.deepEqual(ledger.snapshot(ref),before);
});

test('连续三十天无人到场，百个种子都能保留夜王和普通鹿的生境，交接不重算、不锁死',()=>{
  for (let n=0;n<100;n++) {
    const world=createWorld({seed:'census-'+n,balances:{jug:8}});
    const kings=new Map<string,string>();
    let atTwenty=0;
    for(let day=1;day<=30;day++) {
      assert.equal(settle(world,{type:'settleDay',day}),undefined);
      const {grounds,through}=world.ecology!;
      assert.equal(through,day*48);
      const present=new Set<string>();
      for(const site of ['street','arch'] as const) {
        const area=grounds[site];
        const capacity=site==='street'?2:3;
        assert.ok(area.herd.length<=capacity);
        assert.ok(area.herd.filter(d=>d.nightKing).length<capacity,world.seed+' 第 '+day+' 天 '+site);
        assert.equal(area.born,area.herd.length+area.caught);
        assert.equal(area.issued,area.shipped+area.herd.reduce((sum,d)=>sum+d.souls,0));
        for (const deer of area.herd) {
          assert.ok(!present.has(deer.id));
          present.add(deer.id);
          if (!deer.nightKing) continue;
          if (kings.has(deer.id)) assert.equal(kings.get(deer.id),JSON.stringify(deer));
          kings.set(deer.id,JSON.stringify(deer));
        }
      }
      for (const id of kings.keys()) assert.ok(present.has(id),id);
      if (day===20) atTwenty=grounds.street.shipped+grounds.arch.shipped;
      if (day===30) assert.ok(grounds.street.shipped+grounds.arch.shipped>atTwenty);
    }
    assert.equal(world.balances.jug,8);
  }
});
