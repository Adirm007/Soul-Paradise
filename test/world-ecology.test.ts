import assert from 'node:assert/strict';
import { test } from 'node:test';
import { library } from './fixtures/generated.ts';
import { create, here, light, observe, resolve, type Action } from '../src/world/simulation.ts';
import { sceneOf, sceneRef } from '../src/world/scene.ts';
import { board, position, validDeck } from '../src/world/space.ts';
import { WorldGame } from './fixtures/generated.ts';

function setup(seed:string,fixture='shelter') {
  const kit=structuredClone(library);
  kit.supply.darkTicks=6;
  kit.density={devices:100,foes:100};
  kit.creatures=kit.creatures.map((c,i)=>({...c,hp:2,id:'native-'+i,name:'野生种'+i,calm:['回声']}));
  kit.fixtures=kit.fixtures.map((f,i)=>({...f,id:'device-'+i,need:'热量',benefit:fixture}));
  for (const m of kit.motives) m.goals=[['safe']];
  const s=create(seed,kit);
  const home=s.at;
  const to=here(s).exits.find(id=>!s.map.sites[id]!.settled)!;
  const site=s.map.sites[to]!;
  const issue=s.troubles[to]!;
  const read=()=>observe(s,kit);
  const act=(action:Action)=>{
    const result=resolve(s,action,kit);
    assert.ok(result.turn,JSON.stringify([seed,action,result]));
  };
  const wait=(n:number)=>{for (let i=0;i<n;i++) act({type:'rest'});};
  const lit=()=>{if(!light(s,kit).lit) act({type:'lamp'});};
  const tool=(tag:string)=>({type:'use',id:kit.items.find(i=>i.tags.includes(tag))!.id}) as const;
  const leave=()=>{act({type:'go',to:home});if(s.on) act({type:'lamp'});};
  const enter=()=>{if(!s.on) act({type:'lamp'});act({type:'go',to});lit();};
  const anchor=()=>{
    const walk=(id:string)=>act({type:'walk',at:sceneRef(s),to:read().space.connections.find(c=>c.toDeck===id)!.to});
    walk(s.map.sites[s.at]!.space.semantic!.main[1]!);
    // 先走离弯桥横断面，再在地块内插灯。
    act({type:'walk',at:sceneRef(s),to:position(read().space.deck!)});
    act(read().wilderness!.action!);
    walk('entry');
  };
  const kill=()=>{act({type:'fight',move:'enter'});act({type:'fight',move:'pulse'});};
  return {s,kit,home,to,site,issue,read,act,wait,lit,tool,leave,enter,kill,anchor};
}

test('曲桥落地处受桥面净空限制，插灯预览与正式放置必须一致',()=>{
  for(const seed of ['黑岩','雨季']){
    const {s,kit,enter,read,act}=setup(seed);
    enter();
    const id=here(s).space.semantic!.main[1]!;
    act({type:'walk',at:sceneRef(s),to:read().space.connections.find(c=>c.toDeck===id)!.to});
    const offer=read().wilderness!;
    if(!offer.action){
      assert.equal(offer.reason,'blocked_layout');
      assert.equal(offer.preview,null);
      continue;
    }
    const result=resolve(s,offer.action,kit);
    assert.ok(result.turn,JSON.stringify([seed,offer.action,result.reason]));
    assert.deepEqual(result.turn.plant,offer.preview);
  }
});

test('只有空出的黑暗野地可再次生怪。同一只在场、受伤、安抚后或还留着残魂时不换人',()=>{
  for (const seed of ['初雪','树皮','黑岩']) for (const branch of ['peace','remain','withdrawn','torch','new']) {
    const r=setup(seed,branch==='torch'?'light':'shelter');
    const {issue,act,site,kit,s,read}=r;
    r.enter();
    const original=issue.foe!.id;
    const before=site.space.decks[0]!.marks!.filter(m=>m.role!=='foe');
    if(branch==='new') r.anchor();
    if (branch==='torch') act(r.tool('热量'));
    if (branch==='peace') act(r.tool('回声'));
    else if (branch==='withdrawn') {
      act({type:'fight',move:'enter'});act({type:'fight',move:'leave'});
    } else {
      r.kill();
      assert.ok(issue.foe!.remains>0);
      if(branch!=='remain') act({type:'claim'});
    }
    r.wait(kit.supply.darkTicks);
    assert.equal(issue.foe!.id,original);
    const left=structuredClone(issue.foe);
    r.leave();
    r.wait(kit.supply.darkTicks-2);
    assert.deepEqual(issue.foe,left);
    r.wait(1);
    if (branch==='new') {
      assert.notEqual(issue.foe!.id,original);
      assert.equal(issue.foe!.phase,'watch');
      assert.equal(issue.foe!.remains,0);
      const deck=site.space.decks[0]!;
      assert.deepEqual(deck.marks!.filter(m=>m.role!=='foe'),before);
      assert.ok(validDeck(site.space,deck));
      assert.equal(position(deck.marks!.find(m=>m.role==='foe')!),board(site.space)[issue.foe!.cell]!.key);
      const next=issue.foe!.id;
      assert.ok(!JSON.stringify(read()).includes(next));
      const snapshot=structuredClone(s);
      r.enter();
      assert.equal(read().trouble!.foe!.id,next);
      assert.equal(resolve(s,{type:'claim'},kit).reason,'no_remains');
      assert.equal(s.jug,snapshot.jug-(snapshot.fuel?0:1));
    } else {
      assert.deepEqual(issue.foe,left);
      if (branch==='remain') {
        r.enter();act({type:'claim'});
        assert.equal(resolve(s,{type:'claim'},kit).reason,'no_remains');
      }
    }
    assert.ok(!Object.values(s.map.sites).some(site=>site.settled && s.troubles[site.id]));
  }
});

test('离场后的微光按实际段数保护空地。点灯不会翻新敌人，关掉自然密度也不会给原本空的资料加敌人',()=>{
  for (const seed of ['干草','雨季','风暴']) {
    const {s,kit,issue,act,tool,enter,leave,kill,wait,anchor}=setup(seed);
    enter();anchor();kill();act({type:'claim'});
    const old=issue.foe!.id;
    act(tool('闪光'));
    const glow=issue.glowUntil-s.ticks;
    assert.ok(glow>0);
    leave();
    wait(glow+kit.supply.darkTicks-2);
    assert.equal(issue.foe!.id,old);
    wait(1);
    assert.notEqual(issue.foe!.id,old);
    kit.density.foes=0;kit.creatures=[];kit.motives=[];
    const empty=create(seed,kit);
    for(let n=0;n<36;n++) assert.ok(resolve(empty,{type:'rest'},kit).turn);
    assert.ok(Object.values(empty.troubles).every(t=>!t.foe));
  }
});

test('任务记录锁定当时的个体。回程交班前有新生物也不能撤销原功劳或复制酬金',t=>{
  const {kit}=setup('守夜');
  const game=new WorldGame(':memory:',{kit,seed:'轮班'});
  t.after(()=>game.close());
  const ref={saveId:'solo',branchId:'main'};
  let view=game.open(ref);
  const act=(action:Action)=>{
    const n=view.state.version;
    const req={...ref,action,expectedVersion:n,actionId:'tick'+n};
    const after=game.act(req);
    assert.ok(after.result.ok,JSON.stringify(after.result));view=after;
  };
  const job=view.scene.job!;
  act({type:'accept',id:job.id});
  act({type:'lamp'});
  for(const to of job.route) act({type:'go',to});
  const old=view.scene.trouble!.foe!.id;
  const walk=(id:string)=>act({type:'walk',to:view.scene.space.connections.find(c=>c.toDeck===id)!.to});
  const trail=view.scene.space.connections.find(c=>c.toDeck!=='entry')!;
  walk(trail.toDeck);
  act({type:'walk',to:position(view.scene.space.deck!)});
  act(view.scene.wilderness!.action!);
  walk('entry');
  act({type:'fight',move:'enter'});act({type:'fight',move:'pulse'});
  if(!view.state.on) act({type:'lamp'});
  act({type:'claim'});
  for(const to of [job.origin,...job.route.slice(0,-1)].reverse()) act({type:'go',to});
  if(view.state.on) act({type:'lamp'});
  act({type:'rest',until:'dawn'});
  assert.ok(view.scene.job!.ready);
  const before=view.state.jug;
  act({type:'report',id:job.id});
  assert.equal(view.state.jug,before+job.reward);
  assert.equal(game.preview({...ref,expectedVersion:view.state.version,action:{type:'report',id:job.id}}).reason,'unavailable');
  act({type:'lamp'});
  for(const to of job.route) act({type:'go',to});
  if (!view.scene.here.lit) act({type:'lamp'});
  assert.notEqual(view.scene.trouble!.foe!.id,old);
  assert.ok(view.scene.jobs[0]!.paid && view.scene.jobs[0]!.ready);
});

test('未插灯的野地离开后不累积空场段数，也不凭地图草案产生猎获',()=>{
  for(const seed of ['路尽头','换一处猎场']) {
    const {s,kit,enter,leave,kill,act,wait,issue,site,to}=setup(seed);
    enter();kill();act({type:'claim'});
    const area=s.map.area.id;
    s.society.areas[area]!.hunt=true;
    leave();
    const old=structuredClone(issue);
    wait(kit.supply.darkTicks*2);
    assert.deepEqual(issue,old);
    assert.equal(sceneOf(s.map,to).layout,undefined);
    assert.deepEqual(site.space.decks,[]);
    act({type:'rest',until:'dawn'});
    assert.equal(s.society.areas[area]!.days.at(-1)!.hunted,0);
    assert.equal(issue.births,undefined);
    assert.equal(issue.vacant,undefined);
  }
});

test('入口脚下有桩光时远处仍暗，整层照明另算',()=>{
  const {s,kit,enter,act,read,issue}=setup('背光的营地');
  enter();
  const open=read().space.tiles;
  const front=read().wilderness!.action!;
  act(front);act({type:'lamp'});
  assert.equal(light(s,kit).source,'stake');
  const before=issue.darkHistory??0;
  const anchor=read().wilderness!.anchor!;
  assert.ok(anchor.litTiles.includes(read().space.foot.key));
  const distant=open.find(p=>Math.hypot(p.x-anchor.foot.x,p.z-anchor.foot.z)>anchor.radius+2)!;
  assert.ok(distant && !anchor.litTiles.includes(distant.key));
  assert.ok(!read().space.tiles.some(p=>p.key===distant.key));
  act({type:'rest'});
  assert.equal(issue.darkHistory,before+1);
  act({type:'lamp'});
  act({type:'rest'});
  assert.equal(issue.darkHistory,before+1);
});
