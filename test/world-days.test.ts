import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { WorldGame } from './fixtures/generated.ts';
import { library } from './fixtures/generated.ts';
import { pack, restore } from './fixtures/generated.ts';
import { create, observe, resolve, type Action } from '../src/world/simulation.ts';
import { ticksPerDay } from '../src/time.ts';
import { anchor,atDeck,position } from '../src/world/space.ts';
import { validSpace } from '../src/world/scene-space.ts';

const ref={saveId:'solo',branchId:'main'};
const dawn={type:'rest',until:'dawn'} as const;
function journey(game:WorldGame,branchId='main') {
  const id={...ref,branchId};
  let number=0;
  const read=()=>game.open(id);
  function send(action:Action,error?:string) {
    const before=read();
    const request={...id,expectedVersion:before.state.version,actionId:branchId+'-'+number++,action};
    const trial=game.preview(request);
    assert.deepEqual(read(),before);
    const after=game.act(request);
    assert.deepEqual(game.act(request),after);
    if (error) {
      assert.equal(trial.reason,error);
      assert.deepEqual(after.result,{ok:false,version:before.state.version,reason:error});
      assert.deepEqual(read(),before);
    } else {
      assert.ok('after' in trial && after.result.ok,JSON.stringify([action,after.result]));
      const {version,...state}=after.state;
      assert.equal(version,before.state.version+1);
      assert.deepEqual(trial.after,state);
      assert.deepEqual(after.steps.at(-1)?.text,trial.turn.text);
    }
    return after;
  }
  return {read,send};
}

test('连续七次日结。换地名与工种后仍能靠出工生活，换街不能重复预支，重开和迁档逐步对账',async t=>{
  for (const seed of ['山风','小平原','高塔']) {
    const dir=mkdtempSync(join(tmpdir(),'sp-days-')),file=join(dir,'world.sqlite');
    const kit=structuredClone(library);
    kit.places.forEach((p,i)=>{p.id='role-'+i;p.name='街区'+i;});
    kit.supply.shifts.forEach((p,i)=>p.name='交接工作'+i);
    const g=new WorldGame(file,{seed,kit});
    t.after(()=>{g.close();rmSync(dir,{recursive:true,force:true,maxRetries:3});});
    const {read,send}=journey(g);
    const before=read(),start=before.scene.here.id;
    const other=before.scene.exits.find(p=>p.settled && kit.places.some(q=>q.kind==='town' && p.name.endsWith(q.name)));
    assert.ok(other);
    let wages=0;
    for (let day=1;day<=7;day++) {
      const offer=read().scene.supply!.shift!;
      assert.match(offer.name,/交接工作/);
      const action={type:'shift' as const,id:offer.id};
      assert.ok(offer.ticks>0);
      const paid=send(action);
      assert.equal(paid.state.ticks,(day-1)*ticksPerDay+offer.ticks);
      assert.equal(offer.wage,Math.floor(kit.supply.wage*offer.ticks/16));
      wages+=offer.wage;
      assert.equal(paid.state.jug,kit.opening.souls+wages-(day-1)*kit.opening.dayCost);
      assert.ok(paid.scene.supply!.shift && paid.scene.supply!.shift.id!==offer.id);
      send(action,'unavailable');
      if(day===1) {
        assert.ok(send({type:'go',to:other.id}).scene.supply!.shift);
        send({type:'go',to:start});
      }
      const morning=send(dawn);
      assert.ok(morning.state.hp);
      assert.equal(morning.state.day,day+1);
      assert.equal(morning.state.clock,'06:00');
      assert.equal(morning.state.consumed,day*kit.opening.dayCost);
      assert.equal(morning.state.earned,wages);
      assert.notEqual(morning.scene.supply!.shift!.id,offer.id);
      send(action,'unavailable');
    }
    const alternate=g.branch(ref,0,'other');
    assert.deepEqual(alternate.scene.supply,before.scene.supply);
    const copy=join(dir,'迁到这里');
    restore(pack(file,kit),copy,kit);
    const reopened=new WorldGame(join(copy,'world.sqlite'),{kit});
    try {
      assert.deepEqual(reopened.open(ref),read());
      const v=journey(reopened,'other').send(dawn);
      assert.equal(v.state.earned,0);
      assert.equal(v.state.day,2);
    } finally {reopened.close();}
    await assert.rejects(g.handle({...ref,op:'act',actionId:'extra',expectedVersion:read().state.version,
      action:{type:'shift',id:read().scene.supply!.shift!.id,reward:900}}),/invalid_action/);
  }
});

test('清晨前缺魂，整次休整回滚。最后一段还能在街上接班，预支和三餐分别入账',()=>{
  for (const seed of ['歇脚','新手镇','盐湖']) {
    const kit=structuredClone(library);
    const s=create(seed,kit);
    const play=(action:Action)=>resolve(s,action,kit);
    for(let i=0;i<ticksPerDay*4-1;i++) assert.ok(play({type:'rest'}).turn);
    assert.equal(s.jug,1);
    const game=new WorldGame(':memory:',{seed,kit});
    try {
      const {read,send}=journey(game);
      for(let i=0;i<3;i++) send(dawn);
      send(dawn,'insufficient');
      assert.equal(read().state.ticks,144);
      const single=create(seed,kit);
      for(let i=0;i<144;i++) resolve(single,{type:'rest'},kit);
      assert.deepEqual(read().state.sanity,single.sanity);
      assert.equal(read().state.jug,single.jug);
    } finally {game.close();}
    assert.ok(play({type:'lamp'}).turn);
    assert.equal(s.jug,0);
    const offer=observe(s,kit).supply!.shift!;
    const worked=play({type:'shift',id:offer.id});
    assert.ok(worked.turn);
    assert.equal(s.jug,offer.wage-kit.opening.dayCost);
    assert.equal(s.ticks,191+offer.ticks);
  }
});

test('途中用过物品，补充要付魂且不能超出携带量。可执行动作只在能走到的街面出现',async t=>{
  const kit=structuredClone(library);
  kit.density={foes:100,devices:100};
  kit.items.forEach((i,n)=>{i.name='试制品'+n;i.id='sample-'+n;});
  const g=new WorldGame(':memory:',{kit,seed:'采买'});
  t.after(()=>g.close());
  const {read,send}=journey(g),home=read();
  const ask=async()=>{
    const n=read().state.version;
    const r=await g.handle({...ref,expectedVersion:n,requestId:'q-'+n,op:'tell',mode:'tavern',prompt:'我想补充用过的物品'});
    assert.ok('prompt' in r);return r.prompt;
  };
  assert.ok(!(await ask()).includes('补充试制品'));
  send({type:'supply',id:home.items[0]!.id},'full');
  send({type:'lamp'});
  const road=send({type:'go',to:home.scene.exits.find(e=>!e.settled)!.id});
  const tool=road.items.find(i=>i.tags.includes(road.scene.trouble!.foe!.calm))!;
  const buy={type:'supply' as const,id:tool.id};
  send({type:'use',id:tool.id});
  send(buy,'unavailable');
  send(dawn,'unavailable');
  send({type:'go',to:home.scene.here.id});
  assert.ok((await ask()).includes('补充'+tool.name));
  const before=read();
  const back=send(buy);
  assert.equal(back.state.jug,before.state.jug-kit.supply.price);
  assert.equal(back.state.traded,kit.supply.price);
  assert.deepEqual(back.items,home.items);
  assert.equal(back.scene.space.foot.key,back.scene.space.marks.find(m=>m.role==='landmark')!.front.key);
  send(buy,'full');
  send({type:'walk',to:home.scene.space.connections.find(c=>c.way==='up')!.to});
  assert.equal(read().scene.space.floor,1);
  assert.equal(read().scene.supply,null);
  send(buy,'unavailable');
  assert.ok(!(await ask()).includes('补充试制品'));
});

test('R9-9 生成聚落的补给按本层实际摊位结算，只走到本层交互面',()=>{
  const s=create('采买',library);
  const market=()=>s.map.sites[s.at]!.space;
  const stall=atDeck(market())!.marks!.find(m=>m.role==='landmark')!;
  assert.ok(resolve(s,{type:'lamp'},library).turn);
  const up=observe(s,library).space.connections.find(c=>c.way==='up')!;
  assert.ok(resolve(s,{type:'walk',to:up.to},library).turn);
  const item=library.items[0]!,cash=s.jug;
  const buy={type:'supply' as const,id:item.id};
  s.charges[item.id]=item.charges-1;
  assert.equal(resolve(s,buy,library).reason,'unavailable');
  assert.equal(s.jug,cash);
  const room=atDeck(market())!;
  assert.ok(room.y>0);
  assert.ok(anchor(market(),s.seed,[{role:'landmark',name:stall.name,art:stall.art}],undefined,room.id));
  assert.ok(validSpace(market()));
  assert.equal(observe(s,library).supply?.place,stall.name);
  const front=position(room.marks![0]!.front);
  const result=resolve(s,buy,library);
  assert.ok(result.turn,result.reason);
  assert.equal(position(market().foot),front);
  assert.equal(atDeck(market())!.id,room.id);
  assert.equal(item.price[0],1);
  assert.equal(s.jug,cash-1);
  assert.equal(s.charges[item.id],item.charges);
  assert.equal(resolve(s,buy,library).reason,'full');
});

test('整段跨夜会在追杀余时为零的段首先停下，不能在失败的分支偷算天亮或三餐',t=>{
  const kit=structuredClone(library);kit.opening.sanity=12;kit.opening.souls=1;
  const game=new WorldGame(':memory:',{seed:'无光的房间',kit});
  t.after(()=>game.close());
  const {send,read}=journey(game);
  const to=read().scene.exits.find(e=>e.settled && kit.places.some(p=>p.kind==='room' && e.name.endsWith(p.name)))!.id;
  const first=send({type:'go',to});
  assert.equal(first.state.rescue,1);
  const trial=game.preview({...ref,expectedVersion:1,action:dawn});
  assert.ok(trial.turn && trial.forecast.length===1 && !trial.after.hp);
  assert.equal(trial.forecast[0]!.source,null);
  assert.deepEqual(read().state,first.state);
  const fallen=send(dawn);
  assert.deepEqual([fallen.state.ticks,fallen.state.hp,fallen.state.jug],[2,0,0]);
  assert.match(fallen.steps.at(-1)!.text,/留下 1 份残魂/);
  assert.equal(fallen.steps.at(-1)!.ticks,1);
  assert.match(fallen.steps.at(-1)!.text,/07:00/);
  send({type:'lamp'},'fallen');
  const retry=game.branch(ref,1,'retry');
  assert.deepEqual(retry.state,first.state);
  const v=journey(game,'retry').send({type:'go',to:first.scene.exits[0]!.id});
  assert.equal(v.state.hp,kit.opening.hp);
  assert.equal(read().state.hp,0);
});

test('街上听见招工时，没油没魂也能接班。夜色不暴露地标和人物，签错工作不会进账',async t=>{
  for (const seed of ['一顿饭','最后一格灯油']) {
    const kit=structuredClone(library);kit.opening.souls=1;
    const g=new WorldGame(':memory:',{seed,kit});t.after(()=>g.close());
    const {read,send}=journey(g);
    const start=read();
    send({type:'lamp'});
    const wait=()=>g.act({...ref,actionId:'rest-'+read().state.version,expectedVersion:read().state.version,action:{type:'rest'}});
    for (let i=0;i<47;i++) assert.ok(wait().result.ok);
    const night=read(),offer=night.scene.supply?.shift;
    assert.equal(night.state.jug,0);
    assert.equal(night.state.fuel,0);
    assert.equal(night.scene.job,null);
    assert.ok(offer && !night.scene.here.lit);
    const p=await g.handle({...ref,expectedVersion:night.state.version,mode:'local',op:'tell',requestId:'hear'});
    assert.ok('page' in p && p.page.text.includes(offer.name));
    for(const m of start.scene.space.marks) assert.ok(!p.page.text.includes(m.name));
    send({type:'shift',id:'bad'},'unavailable');
    const morning=send({type:'shift',id:offer.id});
    assert.equal(morning.state.day,2);
    assert.equal(morning.state.jug,offer.wage-kit.opening.dayCost);
    assert.equal(morning.state.earned,offer.wage);
  }
});
