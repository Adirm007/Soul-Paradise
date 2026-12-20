import {prose} from './fixtures/world-journey.ts';
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {check,checksum,pack,restore} from './fixtures/generated.ts';
import {WorldGame} from './fixtures/generated.ts';
import {library, type Library} from './fixtures/generated.ts';
import {position} from '../src/world/space.ts';
import {conversation,journey,solo} from './fixtures/world-journey.ts';

function request(kit:Library=library,down=false) {
  const on=down?'basket':'chest';
  return {name:down?'烘干间':'装订坊',template:kit.places.find(p=>p.kind==='room')!.id,
    layout:{furniture:['counter','stool',on],rules:[]},
    zones:[{id:'stock',name:down?'旧料库':'核对室',style:down?'stone':'timber',from:'entry',way:down?'down':'up',
      layout:{furniture:['crate','stool',on],rules:[]},
      clues:[{on,sign:kit.signs[down?0:1]!.id,leads:'entry'}]}],
    event:{motive:'inventory',speaker:'entry',zone:'stock',on}};
}

test('不先找地方也能重访。沿聚落现有的路进屋，看过相连房间，返回后可以按原记号找人',t=>{
  const ways=new Set<string>(),parts=new Set<string>();
  for (const seed of ['访客','洞口','店面','煤灰','风车丘','针线篓']) {
    const game=new WorldGame(':memory:',{seed});t.after(()=>game.close());
    const {read,visit,send,walk}=journey(game);
    const start=read().scene;
    const room=start.exits.find(e=>library.places.some(p=>p.kind==='room' && e.name.endsWith(p.name)))!;
    visit(room.name);
    const lit=send({type:'lamp'});
    assert.equal(lit.scene.job,null);
    assert.deepEqual(lit.scene.errands,[]);
    const passage=lit.scene.space.connections.find(c=>c.way==='up');
    assert.ok(passage,seed+' 缺少能走到的附室');
    ways.add(passage.side);
    const there=walk(passage.name),hint=there.scene.errands[0]!;
    assert.ok(hint && !hint.ready && there.scene.space.parts.some(p=>p.id===hint.action.event.on));
    parts.add(hint.part);
    walk(room.name);visit(start.here.name);
    const back=visit(room.name);
    assert.equal(back.scene.here.id,room.id);
    const offer=back.scene.errands[0]!;
    assert.equal(offer.place,passage.name);
    assert.equal(offer.part,hint.part);
    const met=send(offer.action);
    assert.ok(met.scene.job && !met.scene.job.accepted);
  }
  assert.ok(ways.size>1 && parts.size>1);
});

test('旧址先查再接。重新进门提议见面，原物件、寄存和记号仍在，只增加一位能走近的委托人',t=>{
  for (const [seed,down] of [['拆封的书',false],['染坊的旧货',true]] as const) {
    const game=new WorldGame(':memory:',{seed});t.after(()=>game.close());
    const {read,send,walk,visit}=journey(game);
    const start=read().scene.here,{event,...building}=request(library,down);
    const target=building.zones[0]!;
    if (down) target.way='west';
    const plan=game.plan(solo,0,building);
    assert.ok(plan.action && !plan.fallback);
    send(plan.action);
    send({type:'lamp'});
    const room=visit(building.name).scene.here;
    walk(target.name);
    const tile=game.placements(solo,read().state.version,event.on,37)[0]!;
    send({type:'arrange',id:event.on,angle:37,x:tile.x,y:tile.y});
    if (!down) send({type:'lid',open:true});
    send({type:'store',id:event.on,item:'amber'});
    const studied=send({type:'study',id:event.on}).scene.space;
    const part=studied.parts.find(p=>p.id===event.on)!;
    assert.ok(part.clue && part.contents.amber===1 && part.angle===37);
    walk(building.name);
    const back=visit(start.name);
    assert.deepEqual(game.plan(solo,back.state.version,{...building,event}),
      {existing:{id:room.id,name:room.name},fallback:false});
    visit(room.name);
    const before=read();
    assert.equal(before.scene.job,null);
    const option=before.scene.errands?.find(o=>o.action.event.motive===event.motive);
    assert.ok(option?.ready,'已核对的旧记号可用于这次见面');
    assert.deepEqual(option.action,{type:'errand',from:room.id,event});
    const preview=game.preview({...solo,expectedVersion:before.state.version,action:option.action});
    assert.ok(preview.turn && !JSON.stringify(preview).includes(part.clue));
    assert.deepEqual(read(),before);
    const met=send(option.action);
    const {job,space}=met.scene;
    assert.ok(job?.inside && job.ready && !job.accepted && !job.paid);
    assert.ok(!JSON.stringify(preview).includes(job.person));
    assert.deepEqual(met.scene.here,before.scene.here);
    assert.deepEqual(met.scene.exits,before.scene.exits);
    assert.deepEqual(met.items,before.items);
    assert.deepEqual(space.parts,before.scene.space.parts);
    assert.deepEqual(space.foot,before.scene.space.foot);
    assert.deepEqual(space.links,before.scene.space.links);
    assert.deepEqual(met.scene.errands,[]);
    assert.equal(space.marks.length,1);
    send(option.action,false);
    const accepted=send({type:'accept',id:job.id});
    assert.equal(accepted.scene.space.foot.key,space.marks[0]!.front.key);
    const paid=send({type:'report',id:job.id});
    assert.equal(paid.state.jug,before.state.jug+job.reward);
    assert.deepEqual(paid.scene.errands,[]);
    const after=walk(target.name).scene.space;
    assert.deepEqual(after.parts,studied.parts.map(p=>({...p,near:p.front.key===after.foot.key})));
    assert.deepEqual(after.links,studied.links);
    assert.equal(send({type:'take',id:event.on,item:'amber'}).items.find(i=>i.id==='amber')!.charges,library.items.find(i=>i.id==='amber')!.charges);
  }
});

test('两层新址和室内委托一起确认。核查人只在他所在的楼面出现，暗处与另一层没有他的台词',async t=>{
  for (const [seed,down] of [['松风账本',false],['风干谷',true]] as const) {
    const game=new WorldGame(':memory:',{seed});t.after(()=>game.close());
    const {read,send,visit,walk}=journey(game);
    const initial=read(),idea=request(library,down);
    const {action,fallback}=game.plan(solo,0,idea);
    assert.ok(action && !fallback,'保留 '+idea.name+' 和该处的委托');
    assert.deepEqual(action.idea,idea);
    assert.deepEqual(read(),initial);
    send(action);
    const dark=visit(idea.name);
    assert.equal(dark.scene.job,null);
    assert.deepEqual(dark.scene.space.marks,[]);
    const inside=send({type:'lamp'});
    const job=inside.scene.job;
    assert.ok(job && !job.accepted && !job.paid);
    const person=inside.scene.space.marks.find(m=>m.role==='person');
    assert.equal(person?.name,job.person);
    assert.ok(inside.scene.space.tiles.some(p=>p.key===person?.front.key));
    const other=walk(idea.zones[0]!.name);
    assert.equal(other.scene.job,null);
    assert.ok(!other.scene.space.facts.includes(job.person));
    const prompt=await game.handle({...solo,op:'tell',expectedVersion:other.state.version,requestId:'ask',mode:'tavern'});
    assert.ok('prompt' in prompt && !prompt.prompt.includes(job.person));
    assert.deepEqual(walk(idea.name).scene.job,job);
    assert.equal(game.plan(solo,read().state.version,idea).existing?.id,inside.scene.here.id);
  }
});

test('委托人在地下，问的是楼上木箱。错层同类不算，合盖与搬动不清空已经核实的记录，只能本人面前交一次',t=>{
  const game=new WorldGame(':memory:',{seed:'匠人的夹页'});t.after(()=>game.close());
  const {read,send,visit,walk}=journey(game);
  read();
  const idea=request();
  idea.zones.push({id:'desk',name:'账房',from:'entry',style:'stone',way:'down',
    layout:{furniture:['counter','chest','cot'],rules:[]},
    clues:[{on:'chest',sign:library.signs[2]!.id,leads:'entry'}]});
  idea.event.speaker='desk';
  const plan=game.plan(solo,0,idea);
  assert.ok(plan.action && !plan.fallback);
  send(plan.action);
  send({type:'lamp'});
  assert.equal(visit(idea.name).scene.job,null);
  const room=walk('账房');
  const job=room.scene.job!;
  assert.equal(job.originName,'账房');
  assert.equal(job.place,'核对室');
  const accept={type:'accept',id:job.id} as const;
  const report={type:'report',id:job.id} as const;
  const who=room.scene.space.marks.find(m=>m.role==='person')!;
  const accepted=send(accept);
  assert.equal(accepted.scene.space.foot.key,who.front.key);
  assert.ok(accepted.steps.at(-1)!.text.includes('核对室'));
  send({type:'lid',open:true});
  const wrong=send({type:'study',id:'chest'});
  assert.ok(wrong.scene.space.facts.includes(library.signs[2]!.text));
  assert.equal(wrong.scene.job?.ready,false);
  send(report,false);
  walk(idea.name);
  send(report,false);
  walk('核对室');
  send({type:'study',id:'chest'},false);
  send({type:'lid',open:true});
  const info=send({type:'study',id:'chest'});
  assert.ok(info.scene.jobs[0]?.ready);
  assert.equal(info.scene.job,null);
  send(report,false);
  send({type:'lid',open:false});
  const tile=game.placements(solo,read().state.version,'chest',37)[0]!;
  send({type:'arrange',id:'chest',angle:37,x:tile.x,y:tile.y});
  walk(idea.name);
  walk('账房');
  send({type:'lamp'});
  send(report,false);
  const before=send({type:'lamp'});
  const paid=send(report);
  assert.equal(paid.scene.space.foot.key,who.front.key);
  assert.equal(paid.scene.job?.paid,true);
  assert.equal(paid.state.jug,before.state.jug+job.reward);
  assert.deepEqual(paid.items,before.items);
  send(report,false);
  send(accept,false);
});

test('横穿通廊查记号或当面交一份合用物品。新用途和编号只改资料，按两条分支独立记账',async t=>{
  const kit=structuredClone(library);
  kit.items.push({...kit.items[0]!,id:'frost',name:'凉冰',tags:['降温'],charges:1,effects:[]});
  kit.errands=[{id:'cool',name:'寻找冰库',role:'送货员',intent:'在货上找找记号，或者让我带一块冰回去。',need:'降温',reward:3}];
  kit.places.forEach((p,i)=>p.id='place-'+i);
  kit.signs.forEach((s,i)=>{s.id='seal-'+i;s.text='新的记录'+i+'。';});
  kit.people=['菲拉'];
  const game=new WorldGame(':memory:',{kit,seed:'落雾'});t.after(()=>game.close());
  const {read,send,visit,walk}=journey(game);
  read();
  const idea=request(kit,true);
  idea.name='小冷库';idea.zones[0]!.way='west';idea.event.motive=kit.errands[0]!.id;
  const plan=game.plan(solo,0,idea);
  assert.ok(plan.action && !plan.fallback);
  send(plan.action);send({type:'lamp'});
  const here=visit(idea.name),job=here.scene.job!;
  assert.equal(job.person,kit.people[0]);
  assert.equal(job.name,'寻找冰库');
  const accept={type:'accept',id:job.id} as const,report={type:'report',id:job.id} as const;
  const item={...report,item:'frost'};
  const pre=await game.handle({...solo,op:'preview',expectedVersion:here.state.version,action:item});
  assert.ok('reason' in pre);
  game.branch(solo,here.state.version,'other');
  walk(idea.zones[0]!.name);
  send({type:'study',id:idea.event.on});
  walk(idea.name);
  const late=send(accept);
  assert.ok(late.scene.job?.ready);
  const paid=send(report);
  assert.equal(paid.items.at(-1)?.charges,1);
  assert.equal(paid.state.jug,here.state.jug+3);
  const alternate=journey(game,'other');
  const before=alternate.send(accept);
  assert.ok(!before.scene.job?.ready);
  alternate.send({...report,item:kit.items[0]!.id},false);
  alternate.send({...report,item:'missing'},false);
  alternate.send({type:'store',id:idea.event.on,item:item.item});
  alternate.send(item,false);
  alternate.send({type:'take',id:idea.event.on,item:item.item});
  const ref={...solo,branchId:'other'},saved=alternate.read();
  const req={...ref,expectedVersion:saved.state.version,actionId:'pay',action:item};
  const preview=await game.handle({...req,op:'preview'});
  assert.ok('turn' in preview && preview.turn?.text.includes('凉冰'));
  assert.ok('stock' in preview && preview.stock.frost===0);
  assert.deepEqual(alternate.read(),saved);
  const done=await game.handle({...req,op:'act'});
  assert.deepEqual(await game.handle({...req,op:'act'}),done);
  assert.ok('scene' in done && done.scene.job?.paid);
  assert.equal(done.items.at(-1)?.charges,0);
  assert.equal(done.state.jug,paid.state.jug);
  alternate.send(report,false);alternate.send(item,false);
  assert.equal(read().items.at(-1)?.charges,1);
  assert.deepEqual(read().state,paid.state);
});

test('只退回不成立的委托，保留可走的建筑。直接提交伪造奖励、目标和人物均不落档',async t=>{
  const game=new WorldGame(':memory:',{seed:'断开的提案'});t.after(()=>game.close());
  const before=game.open(solo);
  const {event,...building}=request();
  let serial=0;
  for (const alteration of [{motive:'none'},{speaker:'void'},{zone:'entry'},{zone:'void'},
    {on:'stool'},{on:'ghost'},{reward:999},{paid:true},{person:'冒名者'}]) {
    const idea={...building,event:{...event,...alteration}};
    const plan=game.plan(solo,0,idea);
    assert.equal(plan.reason,'invalid_event',JSON.stringify(alteration));
    assert.ok(plan.action && plan.fallback);
    assert.deepEqual(plan.action.idea,building);
    const action={...plan.action,idea};
    for (const op of ['preview','act']) {
      try {
        const attempt=await game.handle({...solo,op,action,actionId:'bad-'+op+serial++,expectedVersion:0});
        if (op==='act') assert.partialDeepStrictEqual(attempt,{result:{ok:false,reason:'invalid_event'}});
        else assert.deepEqual(attempt,{reason:'invalid_event'});
      } catch (error) {
        assert.match(String(error),/invalid_action/);
      }
    }
    assert.deepEqual(game.open(solo),before);
  }
  const plan=game.plan(solo,0,{...building,event:null});
  assert.ok(plan.action && plan.fallback && plan.reason==='invalid_event');
  const {send,visit,walk}=journey(game);
  send(plan.action);
  send({type:'lamp'});
  assert.ok(!visit(building.name).scene.job);
  assert.equal(walk(building.zones[0]!.name).scene.job,null);
});


test('委托和记号指向缺失的家具时，只撤掉这一处记号，保留原楼和其他能查的物件',async t=>{
  for (const [seed,down] of [['moss-9',false],['berry-7',true]] as const) {
    const game=new WorldGame(':memory:',{seed});t.after(()=>game.close());
    const {read,send,visit,walk}=journey(game);
    const before=read(),{event,...building}=request(library,down);
    const level=building.zones[0]!;
    const wrong=down?'barrel':'chest',zone=down?'entry':level.id;
    // 同一件家具在另一层确实存在，那里和目标层的另一件家具各有合法记号。
    const entry={...building,clues:[{on:down?'stool':wrong,sign:'receipt',leads:level.id}]};
    if (down) level.layout.furniture.push(wrong);
    else level.layout.furniture=['crate','stool','basket'];
    level.clues=[{on:down?wrong:'stool',sign:'charcoal',leads:'entry'}];
    const idea=structuredClone({...entry,event:{...event,zone,on:wrong}});
    (down?idea:idea.zones[0]!).clues.push({on:wrong,sign:'rub',leads:down?level.id:'entry'});
    const original=structuredClone(idea);
    const plan=game.plan(solo,0,idea);
    assert.ok(plan.action && plan.fallback && plan.reason==='invalid_event',seed);
    assert.deepEqual(plan.action.idea,entry);
    assert.deepEqual(idea,original);
    const direct=await game.handle({...solo,op:'act',expectedVersion:0,actionId:'bad',action:{...plan.action,idea}});
    assert.partialDeepStrictEqual(direct,{result:{ok:false,reason:'blocked_layout'}});
    assert.deepEqual(read(),before);
    send(plan.action);send({type:'lamp'});
    assert.equal(visit(entry.name).scene.job,null);
    if (!down) send({type:'lid',open:true});
    assert.match(send({type:'study',id:entry.clues[0]!.on}).steps.at(-1)!.text,/封蜡/);
    assert.equal(walk(level.name).scene.job,null);
    assert.match(send({type:'study',id:level.clues[0]!.on}).steps.at(-1)!.text,/炭笔/);
  }
});

test('同层同物的重复记号不构成委托。只有一种有效记号时保留它，有冲突时不擅自选择',async t=>{
  for (const [seed,down] of [['elm-16',false],['gum-34',true]] as const) {
    const game=new WorldGame(':memory:',{seed});t.after(()=>game.close());
    const before=game.open(solo),{event,...building}=request(library,down);
    const level=building.zones[0]!,target=level.clues[0]!;
    const other={on:'stool',sign:'charcoal',leads:'entry'};
    for (const [extra,kept] of [
      [target,[target,other]],
      [{...target,leads:'missing'},[other,target]],
      [{...target,sign:'unknown'},[other,target]],
      [{...target,sign:'receipt'},[other]],
    ] as const) {
      const idea=structuredClone({...building,event});
      idea.zones[0]!.clues=[extra,other,target];
      const plan=game.plan(solo,0,idea);
      assert.ok(plan.action && plan.fallback && plan.reason==='invalid_event',seed);
      assert.deepEqual(plan.action.idea,{...building,zones:[{...level,clues:kept}]});
      assert.ok(game.preview({...solo,expectedVersion:0,action:plan.action}).turn);
      await assert.rejects(game.handle({...solo,op:'act',expectedVersion:0,actionId:'duplicate',action:{...plan.action,idea}}),/invalid_action/);
    }
    assert.deepEqual(game.open(solo),before);
  }
});

test('旧址委托从当下可选项中提议。未照亮、未确认、另一层、过期时都不能替人发言或放人',async t=>{
  const game=new WorldGame(':memory:',{seed:'雨后的旧站'});t.after(()=>game.close());
  const speak=conversation(game),{read,send,visit,walk}=journey(game);
  const {event,...building}=request(library,true);
  const start=read(),zone=building.zones[0]!,secret=library.signs[0]!.text;
  send(game.plan(solo,0,building).action!);
  const dark=visit(building.name);
  const intended={type:'errand',from:dark.scene.here.id,event} as const;
  assert.deepEqual(dark.scene.errands,[]);
  send(intended,false);
  const entry=send({type:'lamp'});
  assert.deepEqual(entry.scene.errands,[]);
  send(intended,false);
  assert.ok(!(await speak.inspect()).prompt.includes('旧址委托'));
  const below=walk(zone.name);
  assert.ok(below.scene.errands.length);
  send(intended,false);
  const back=walk(building.name),before=read();
  const wanted=back.scene.errands.find(o=>o.action.event.motive===event.motive)!;
  assert.deepEqual(wanted.action,intended);
  const {prompt}=await speak.inspect();
  assert.ok(!read().scene.job && !prompt.includes(secret));
  assert.match(prompt,/旧址委托.*确认/);
  assert.ok(back.scene.errands.every(o=>prompt.includes(o.label)));
  assert.ok(!prompt.split('<现场参考>\n').at(-1)!.split('可执行动作（')[0]!.includes(wanted.role));
  const pick=prompt.split('\n').find(line=>line.endsWith(' '+wanted.label))!;
  const {page}=await speak({choice:Number(pick.split(' ')[0]!.slice(4))},'能在这里找人问问吗？');
  assert.deepEqual(page.offer,{action:wanted.action,label:wanted.label});
  assert.match(page.text,/待确认.*拟在/);
  assert.deepEqual(read().scene,before.scene);
  for (const change of [{from:start.scene.here.id},{event:{...event,on:'stool'}},{event:{...event,speaker:zone.id}}])
    send({...intended,...change},false);
  for (const extra of [{reward:33},{person:'迪伦'},{sign:'receipt'},{leads:'entry'}]) {
    const forged={...solo,expectedVersion:before.state.version,actionId:'bad',action:{
      ...intended,event:{...event,...extra}}};
    await assert.rejects(game.handle({...forged,op:'act'}),/invalid_action/);
    assert.throws(()=>game.preview(forged),/invalid_action/);
    assert.throws(()=>game.act(forged),/invalid_action/);
  }
  const off=send({type:'lamp'});
  const stale={...solo,action:page.offer.action,expectedVersion:page.version,actionId:'late'};
  await assert.rejects(game.handle({...stale,op:'preview'}),/stale_version/);
  assert.partialDeepStrictEqual(await game.handle({...stale,op:'act'}),{result:{ok:false,reason:'stale_version'}});
  assert.deepEqual(read().scene,off.scene);
  assert.ok(!(await speak.inspect()).prompt.includes(wanted.role));
  send({type:'lamp'});
  const met=send(read().scene.errands.find(o=>o.action.event.motive===event.motive)!.action);
  const job=met.scene.job!;
  assert.ok(!job.ready && !job.accepted);
  assert.ok(!page.text.includes(job.person) && !page.text.includes(secret));
  const speech=await speak(prose(job.person+'说：“可以帮我看看吗？”',{op:'face',who:job.id,expression:'worry'}));
  assert.ok(speech.page.text.includes(job.person+'说') && !speech.prompt.includes(secret));
  send({type:'accept',id:job.id});
  walk(zone.name);
  const away=await speak(prose('我在这里。',{op:'face',who:job.id,expression:'smile'}));
  assert.ok(!away.page.speaker && !away.prompt.includes(job.person));
  send({type:'study',id:event.on});
  walk(building.name);
  assert.ok((await speak.inspect()).prompt.includes(secret));
  assert.ok(send({type:'report',id:job.id}).scene.job?.paid);
});

test('同层有两件可查物，模型能分辨旅人已查过哪一件，委托人不能提前说出另一件的记号',async t=>{
  for (const [seed,way,on] of [['杏仁蛋糕','up','basket'],['静水','east','crate']] as const) {
    const game=new WorldGame(':memory:',{seed});t.after(()=>game.close());
    const speak=conversation(game),{read,send,visit,walk}=journey(game);
    const {event,...building}=request(library,true);
    const target=building.zones[0]!;
    target.way=way;
    target.clues=[{on,sign:'rub',leads:'entry'},{on:'stool',sign:'thread',leads:'entry'}];
    read();
    send(game.plan(solo,0,building).action!);
    visit(building.name);send({type:'lamp'});
    walk(target.name);send({type:'study',id:on});
    const home=walk(building.name);
    const {prompt}=await speak.inspect('哪份委托能用先前的记录？');
    const rows=prompt.split('\n').filter(line=>/^act\.\d+ 拟在/.test(line));
    assert.equal(rows.length,home.scene.errands.length);
    for (const p of home.scene.errands) {
      const row=rows.find(line=>line.endsWith(p.label))!;
      assert.ok(row.includes(p.name));
      assert.equal(row.includes('先前的记录'),p.action.event.on===on);
    }
    const other=home.scene.errands.find(p=>p.action.event.on==='stool' && p.action.event.motive===event.motive)!;
    const job=send(other.action).scene.job!;
    const sign=library.signs.find(s=>s.id==='thread')!.text;
    const say=sign.slice(0,-1)+'，对吧？';
    assert.ok(!(await speak.inspect()).prompt.includes(sign));
    assert.equal((await speak(prose(say))).page.text,say);
    assert.equal(read().scene.job?.ready,false);
    send({type:'accept',id:job.id});
    walk(target.name);send({type:'study',id:'stool'});walk(building.name);
    assert.ok((await speak(prose(say))).prompt.includes(sign));
  }
});

test('提示词、提案和试算来自同一建筑。记号和台词依实际楼面出现，模型只能指向本地可交的物品',async t=>{
  const game=new WorldGame(':memory:',{seed:'账目重算'});t.after(()=>game.close());
  const speak=conversation(game),{read,send,visit,walk}=journey(game);
  const initial=read(),idea=request(),secret=library.signs[1]!.text;
  const bad=await speak({place:{...idea,event:{...idea.event,reward:777}}});
  assert.match(bad.prompt,/place\.event/);
  assert.ok(library.errands.every(e=>bad.prompt.includes(e.id+'='+e.name)));
  assert.ok(bad.page.offer?.fallback && !bad.page.text.includes('777'));
  assert.match(bad.page.text,/保留.*建筑|只保留地点/);
  const {page,prompt}=await speak({place:idea},'想去一家有活干的装订坊');
  assert.equal(page.offer?.action.type,'explore');
  assert.match(page.text,/待确认.*装订坊.*核对室.*理货员.*核对室.*木箱/);
  const action=page.offer!.action;
  const preview=game.preview({...solo,expectedVersion:0,action});
  assert.ok('proposal' in preview && Array.isArray(preview.proposal) && preview.proposal.length===2);
  for (const row of preview.proposal) assert.ok(page.text.includes(row));
  for (const value of [prompt,page.text,JSON.stringify(preview)]) assert.ok(!value.includes(secret));
  assert.deepEqual(read().scene,initial.scene);
  send(action);send({type:'lamp'});
  const here=visit(idea.name),job=here.scene.job!;
  const first=await speak(prose(job.person+'说：“那批纸还在吗？”'));
  assert.ok(first.page.text.includes(job.person+'说'));
  assert.match(first.prompt,/核对室的木箱.*闪光/);
  assert.ok(!first.prompt.includes(secret));
  const lie=await speak(prose('我已经把报酬转给你了，一共是九十九份魂。',{op:'reward',amount:99}));
  assert.ok(lie.page.text.includes('九十九'));
  assert.equal(read().state.jug,here.state.jug);
  assert.equal(read().scene.job?.paid,false);
  send({type:'accept',id:job.id});
  const options=await speak.inspect();
  const match=options.prompt.match(/^act\.(\d+) 交给.*一份碎光晶.*2 份魂/m);
  assert.ok(match);
  const offer=await speak({choice:Number(match[1])});
  assert.deepEqual(offer.page.offer?.action,{type:'report',id:job.id,item:'prism'});
  assert.deepEqual(read().items,initial.items);
  walk(idea.zones[0]!.name);
  const other=await speak(prose('我在这。',{op:'face',who:job.id,expression:'smile'}));
  assert.ok(!other.page.speaker && !other.prompt.includes(job.person) && !other.prompt.includes(secret));
  assert.match(other.prompt,/委托.*木箱.*未核对/);
  send({type:'lid',open:true});
  assert.ok(!(await speak.inspect()).prompt.includes(secret));
  send({type:'study',id:'chest'});
  const proof=await speak.inspect();
  assert.ok(proof.prompt.includes(secret));
  assert.match(proof.prompt,/委托.*木箱.*已核对/);
  walk(idea.name);
  send({type:'report',id:job.id});
  const done=await speak.inspect();
  assert.match(done.prompt,/这份委托已经结清/);
  assert.doesNotMatch(done.prompt,/^act\.\d+ (交给|交付委托)/m);
  // 交过记号仍可用随身的碎光晶照明，不能借同一份再交一次委托。
  const lamp=done.prompt.match(/^act\.(\d+) 用随身的一份碎光晶照亮这间屋/m);
  assert.ok(lamp);
  assert.deepEqual((await speak({choice:Number(lamp[1])})).page.offer?.action,{type:'use',id:'prism'});
  send({type:'report',id:job.id,item:'prism'},false);
  assert.deepEqual(read().items,initial.items);
});


test('离线旧址可只布置记号，先见到实物才有选择。未查的内容不出现在试算或候选里',async t=>{
  for (const [seed,way] of [['折纸棚','south'],['风车丘','down']] as const) {
    const game=new WorldGame(':memory:',{seed});t.after(()=>game.close());
    const {read,send,walk,visit}=journey(game),initial=read();
    const idea={template:'resthouse',name:'歇脚处',event:'clue',
      zones:[{id:'back',name:'休息间',from:'entry',way,style:'timber'}]};
    const plan=game.plan(solo,0,idea);
    assert.ok(!plan.fallback && plan.action,seed);
    const action=plan.action,zone=action.idea.zones![0]!;
    assert.equal(action.idea.event,undefined);
    assert.equal(zone.clues?.length,1);
    assert.deepEqual(game.plan(solo,0,idea),plan);
    assert.deepEqual(read(),initial);
    const preview=game.preview({...solo,action,expectedVersion:0});
    assert.ok(preview.turn && preview.proposal?.some(line=>line.includes('记号')));
    const clue=zone.clues![0]!;
    const secret=library.signs.find(sign=>sign.id===clue.sign)!.text;
    assert.ok(!JSON.stringify(preview).includes(secret));
    await assert.rejects(game.handle({...solo,op:'act',expectedVersion:0,actionId:'raw',action:{...action,idea}}),/invalid_action/);
    send(action);
    send({type:'lamp'});
    assert.deepEqual(visit(idea.name).scene.errands,[]);
    const entered=walk(zone.name);
    assert.equal(entered.scene.job,null);
    assert.ok(entered.scene.space.parts.some(p=>p.id===clue.on));
    assert.deepEqual(entered.scene.errands.map(o=>o.action.event),library.errands.map(m=>({
      speaker:zone.id,zone:zone.id,on:clue.on,motive:m.id,
    })));
    assert.ok(!entered.scene.errands.some(o=>o.ready));
    assert.ok(!JSON.stringify(entered.scene).includes(secret));
  }
});

test('离线找地方能把委托安在实际搭好的六种通路上，给定种子可复现。保存的提案只含确切目标',async t=>{
  const outcomes=new Set<string>();
  for (const [index,way] of ['up','down','north','south','east','west'].entries()) {
    const game=new WorldGame(':memory:',{seed:'广场边的门'+index});t.after(()=>game.close());
    const {read,send,visit,walk}=journey(game);
    const before=read();
    assert.ok(before.scene.canRequest);
    const idea={name:'颜料行'+index,template:before.scene.templates.filter(p=>p.kind==='room').at(-1)!.id,event:'auto',
      zones:[{id:'next',name:'补色台',way,from:'entry',style:index%2?'stone':'timber'}]};
    const copy=structuredClone(idea);
    const plan=game.plan(solo,0,idea);
    assert.ok(!plan.fallback && plan.action?.idea.event,way);
    assert.deepEqual(game.plan(solo,0,idea),plan);
    assert.deepEqual(idea,copy);
    assert.deepEqual(read(),before);
    const event=plan.action.idea.event;
    const level=plan.action.idea.zones![0]!;
    assert.equal(event.speaker,'entry');
    assert.equal(event.zone,level.id);
    assert.ok(level.clues?.some(c=>c.on===event.on && c.leads==='entry'));
    assert.ok(library.errands.some(e=>e.id===event.motive));
    outcomes.add(event.on);
    await assert.rejects(game.handle({...solo,op:'act',actionId:'forged',expectedVersion:0,action:{...plan.action,idea}}),/invalid_action/);
    send(plan.action);send({type:'lamp'});
    const door=visit(idea.name);
    const job=door.scene.job!;
    assert.ok(job);
    send({type:'accept',id:job.id});
    const above=walk(level.name);
    assert.ok(above.scene.space.parts.some(p=>p.id===event.on));
    if (event.on==='chest') send({type:'lid',open:true});
    send({type:'study',id:event.on});
    assert.ok(walk(idea.name).scene.job?.ready);
    assert.ok(send({type:'report',id:job.id}).scene.job?.paid);
  }
  assert.ok(outcomes.size>1);
});


test('委托指路只报眼前可走的下一段。半途读回、熄灯、折返与核对后换方向',async t=>{
  for (const [seed,down,way] of [['雨后的小店',false,'north'],['搬家之前',true,'west']] as const) {
    const game=new WorldGame(':memory:',{seed});t.after(()=>game.close());
    const {read,send,visit,walk}=journey(game);
    const say=conversation(game);
    read();
    const idea=request(library,down),area=idea.zones[0]!;
    const speaker={id:'office',name:'值班室',from:'entry',way,style:'timber',
      layout:{furniture:['crate','counter','stool'],rules:[]},clues:[]};
    idea.zones.push(speaker);
    idea.event.speaker=speaker.id;
    const plan=game.plan(solo,0,idea);
    assert.ok(plan.action && !plan.fallback);
    send(plan.action);send({type:'lamp'});
    assert.equal(visit(idea.name).scene.errandStep,null);
    const job=walk(speaker.name).scene.job!;
    send({type:'accept',id:job.id});
    async function step(name:string,returning=false) {
      const {scene}=read(),hop=scene.errandStep;
      assert.ok(hop,'应当指向'+name);
      assert.equal(scene.space.connections.find(c=>c.name===name)?.to,hop.to);
      assert.ok(hop.label.includes(name));
      assert.match(hop.label,returning?/交付/:/核对/);
      assert.ok((await say.inspect('下一步怎么走？')).prompt.includes(hop.label));
      return hop.to;
    }
    await step(idea.name);
    const mid=read().scene.space.links[0]!.path[3]!;
    send({type:'walk',to:[mid.x,mid.y,mid.z].join(',')});
    await step(idea.name);
    assert.equal(send({type:'lamp'}).scene.errandStep,null);
    send({type:'lamp'});
    send({type:'walk',to:await step(idea.name)});
    send({type:'walk',to:await step(area.name)});
    assert.equal(read().scene.errandStep,null);
    if (!down) send({type:'lid',open:true});
    send({type:'study',id:idea.event.on});
    send({type:'walk',to:await step(idea.name,true)});
    send({type:'walk',to:await step(speaker.name,true)});
    assert.equal(read().scene.errandStep,null);
    send({type:'report',id:job.id});
    assert.equal(walk(idea.name).scene.errandStep,null);
  }
});

test('旧址在露台见面。摸黑到过的夹间没有候选，分支各自交物或核对，迁档重算记录和提案',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'sp-return-')),file=join(dir,'world.sqlite');
  let active:WorldGame|undefined;
  t.after(()=>{active?.close();rmSync(dir,{recursive:true,force:true});});
  const kit=structuredClone(library);
  kit.people=['妮可'];
  kit.items.push({...kit.items[0]!,id:'ink',name:'蓝墨水',tags:['书写'],charges:1,effects:[]});
  kit.errands=[{id:'label',name:'补写标签',role:'店员',intent:'我得补写标签，可以帮忙核对吗？',need:'书写',reward:4}];
  const game=new WorldGame(file,{kit,seed:'露台上的货单'});active=game;
  const {read,send,visit,walk}=journey(game),speak=conversation(game);
  const {event,...building}=request(kit);
  const deck=building.zones[0]!;
  const store={...deck,id:'side',name:'夹间',from:'stock',way:'east',
    clues:[{on:'chest',sign:kit.signs[0]!.id,leads:'stock'}]};
  deck.style='terrace';deck.clues=[];building.zones.push(store);
  read();
  send(game.plan(solo,0,building).action!);
  assert.ok(!visit(building.name).scene.here.lit);
  // 从有日照的露台进入暗室，摸黑折回时只记得路。
  send({type:'lamp'});
  walk(deck.name);
  send({type:'lamp'});
  const dark=walk(store.name);
  assert.ok(!dark.scene.here.lit);
  assert.deepEqual(dark.scene.errands,[]);
  const sunny=walk(deck.name);
  assert.ok(sunny.scene.here.lit && !sunny.scene.errands.length);
  assert.ok(!(await speak.inspect()).prompt.includes('夹间的木箱'));
  walk(store.name);
  send({type:'lamp'});
  const high=walk(deck.name);
  const option=high.scene.errands[0]!;
  assert.deepEqual(option.action.event,{...event,speaker:deck.id,zone:store.id,motive:'label'});
  assert.ok(!option.ready && option.need==='书写');
  const {prompt}=await speak.inspect();
  const line=prompt.split('\n').find(line=>line.endsWith(' '+option.label))!;
  const {page}=await speak({choice:Number(line.split(' ')[0]!.slice(4))},'有人要核对标签吗？');
  assert.deepEqual(page.offer?.action,option.action);
  const alt={...solo,branchId:'gift'};
  game.branch(solo,page.version,alt.branchId);
  const original=journey(game,'gift');
  const job=send(option.action).scene.job!;
  assert.equal(job.originName,deck.name);
  assert.equal(original.read().scene.job,null);
  const accept={type:'accept',id:job.id} as const,report={type:'report',id:job.id} as const;
  send(accept);send(report,false);
  walk(store.name);
  send({type:'lid',open:true});
  send({type:'study',id:'chest'});
  walk(deck.name);send(report);
  original.send(option.action);original.send(accept);
  original.send({...report,item:'prism'},false);
  original.send({...report,item:'ink'});
  const main=read(),gift=original.read();
  assert.equal(main.state.jug,high.state.jug+4);
  assert.equal(main.state.jug,gift.state.jug);
  assert.ok(main.scene.job?.ready && main.scene.job.paid && main.items.at(-1)?.charges===1);
  assert.ok(!gift.scene.job?.ready && gift.scene.job?.delivered==='ink' && gift.items.at(-1)?.charges===0);
  game.close();active=undefined;
  const archive=pack(file,kit),folder=join(dir,'another');
  restore(archive,folder,kit);
  const restored=join(folder,'world.sqlite');
  assert.deepEqual(pack(restored,kit),archive);
  active=new WorldGame(restored,{kit});
  assert.deepEqual(active.open(solo),main);
  assert.deepEqual(active.open(alt),gift);
  for (const key of ['speaker','zone','on'] as const) {
    const copy=structuredClone(archive),action=copy.data.pages.at(-1)!.offer!.action;
    assert.ok(action.type==='errand');
    action.event[key]=key==='speaker'?'entry':key==='zone'?'stock':'stool';
    copy.sha256=checksum(copy.data);
    assert.throws(()=>check(copy,kit),/重算不一致/);
  }
});

test('跨街查旧址。从别处的附室和半途问路，一次只走下一段，进门后再接原委托',async t=>{
  for (const [seed,name,way] of [['纸箱','雨衣店','west'],['冬日车站','印刷铺','up']] as const) {
    const dir=mkdtempSync(join(tmpdir(),'sp-address-')),file=join(dir,'world.sqlite');
    const game=new WorldGame(file,{seed});
    let closed=false;
    t.after(()=>{if (!closed) game.close();rmSync(dir,{recursive:true,force:true});});
    const {read,send,walk,visit}=journey(game),ask=conversation(game);
    const start=read().scene;
    const other=start.exits.find(e=>library.places.some(p=>p.kind==='town' && e.name.endsWith(p.name)))!;
    assert.ok(start.routes.every(r=>!r.visited && start.exits.some(e=>e.exit===r.exit && e.id===r.id)));
    const level=way==='up'?'排版室':'小库房';
    const idea={name,template:'workshop',zones:[{id:'next',name:level,from:'entry',way,style:'timber'}],event:'clue'};
    const plan=game.plan(solo,0,idea);
    assert.ok(plan.action && !plan.fallback);
    const opened=send(plan.action).scene;
    const route=opened.routes.find(r=>r.name===name)!;
    assert.equal(route.name,name);
    assert.ok(!route.visited && route.legs===1);
    send({type:'lamp'});visit(name);walk(level);
    const option=walk(name).scene.errands[way==='up'?1:0]!;
    const job=send(option.action).scene.job!;
    send({type:'accept',id:job.id});
    visit(start.here.name);visit(other.name);
    const dest=read().scene.space.connections.find(c=>c.way==='down')!;
    walk(dest.name);
    const query={place:{name}};
    async function next(type:'go'|'walk',place:string,legs:number) {
      const before=read(),path=before.scene.routes.find(r=>r.id===route.id)!;
      assert.ok(path.visited && path.step && path.legs===legs);
      assert.equal(path.step.action.type,type);
      assert.ok(path.step.label.includes(place),path.step.label);
      const {prompt,page}=await ask(query,'我要回'+name+'，下一段怎么走？');
      assert.ok(prompt.includes(path.step.label));
      assert.ok(!prompt.includes(level) && !prompt.includes(job.person),JSON.stringify([level,job.person,prompt.split("\n").filter(l=>l.includes(level)||l.includes(job.person))]));
      assert.deepEqual(page.offer,{...path.step,address:route.address});
      assert.deepEqual(read().scene,before.scene);
      return page.offer.action;
    }
    const original=await next('walk',other.name,2);
    const stairs=read().scene.space.links.find(l=>l.to===dest.toDeck)!;
    send({type:'lamp'});
    assert.equal(read().scene.here.lit,false);
    assert.deepEqual(await next('walk',other.name,2),original);
    const outside=send({type:'walk',to:position(stairs.path.at(-2)!)});
    assert.equal(outside.scene.here.source,'sun','通向街面的外梯在白天有光');
    send({type:'walk',to:position(stairs.path[4]!)});
    assert.deepEqual(await next('walk',other.name,2),original);
    send(original);
    send(await next('go',start.here.name,2));
    const home=send(await next('go',name,1));
    assert.equal(home.scene.here.id,route.id);
    assert.ok(!home.scene.job && !home.scene.errandStep);
    assert.ok(!(await ask(query)).page.offer,'已经在目的地');
    const lit=send({type:'lamp'});
    assert.equal(lit.scene.job?.id,job.id);
    assert.ok(lit.scene.errandStep?.label.includes(level));
    assert.ok(!lit.scene.routes.some(r=>r.id===route.id));
    const elsewhere=game.branch(solo,0,'different');
    assert.deepEqual(elsewhere.scene.routes,start.routes);
    const unknown=await conversation(game,{...solo,branchId:'different'})(query,'我记得这个地名吗？');
    assert.ok(!unknown.page.offer && !unknown.prompt.includes(name));
    game.close();closed=true;
    const archive=pack(file);
    assert.equal(check(archive).branches,2);
    const broken=structuredClone(archive);
    const page=broken.data.pages.find(p=>p.offer?.address===route.address)!;
    page.offer!.address='unknown';
    broken.sha256=checksum(broken.data);
    assert.throws(()=>check(broken),/重算不一致/);
  }
});

test('行囊按寄存的楼面和容器指路。问答只取相关记录，同类物件、分支取回、合盖和重算互不混用',async t=>{
  for (const [seed,name,annex,way,on] of [
    ['薄雾','旧书店','二手书库','down','basket'],['灰墙','旅馆','行李间','east','barrel'],['归来的船','货栈','阁楼','up','chest'],
  ] as const) {
    const dir=mkdtempSync(join(tmpdir(),'sp-kept-')),file=join(dir,'world.sqlite');
    const game=new WorldGame(file,{seed}),{read,send,visit,walk}=journey(game);
    let closed=false;
    t.after(()=>{if (!closed) game.close();rmSync(dir,{recursive:true,force:true});});
    const ask=conversation(game),home=read().scene.here.name;
    const layout={furniture:['counter','stool',on],rules:[]};
    const idea={name,template:'workshop',layout,zones:[{id:'next',name:annex,from:'entry',style:'timber',way,layout}]};
    const location=game.plan(solo,0,idea);
    assert.ok(location.action && !location.fallback);
    send(location.action);send({type:'lamp'});visit(name);
    const open=()=>{if (on==='chest') send({type:'lid',open:true});};
    open();send({type:'store',id:on,item:'amber'});
    walk(annex);open();
    const keep={type:'store',id:on,item:'prism'} as const;
    send(keep);send(keep);
    if (on==='chest') send({type:'lid',open:false});
    walk(name);visit(home);
    const start=read(),records=start.scene.deposits;
    assert.equal(records.length,2);
    const [a,b]=records;
    assert.ok(a && b && a.id!==b.id && a.on===b.on && a.name===name);
    assert.equal(b.name,name+' · '+annex);
    assert.deepEqual(b.stock,[{name:'碎光晶',count:2}]);
    assert.ok(!(await ask.inspect('现在看到什么？')).prompt.includes(annex));
    assert.ok(!(await ask.inspect('寄存的暖石呢？')).prompt.includes(annex));
    assert.ok(!(await ask.inspect('试用一份碎光晶。')).prompt.includes(annex));
    const question='我想取回寄存的碎光晶，该怎么走？';
    const {prompt}=await ask.inspect(question);
    assert.ok(prompt.includes(b.name) && prompt.includes('碎光晶 2 份'));
    const rows=prompt.split('\n').filter(r=>/^act\.\d+ 找回寄存物品/.test(r));
    assert.equal(rows.length,1);
    const {page}=await ask({choice:Number(rows[0]!.split(' ')[0]!.slice(4))},question);
    assert.equal(page.offer?.address,b.id);
    assert.deepEqual(page.offer?.action,b.step!.action);
    assert.deepEqual(read().scene,start.scene);
    const branch={...solo,branchId:'kept'};
    game.branch(solo,start.state.version,branch.branchId);
    const back=send(page.offer!.action);
    const [here,other]=back.scene.deposits;
    assert.ok(here?.here && !other?.here && other?.step?.action.type==='walk');
    send({type:'take',id:on,item:'prism'},false);
    const dark=send({type:'lamp'});
    assert.ok(!dark.scene.space.parts.length && !dark.scene.here.lit);
    assert.deepEqual(dark.scene.deposits[1]?.step,other.step);
    const found=send(other.step.action);
    assert.ok(found.scene.deposits[1]?.here && !found.scene.space.parts.length);
    const take={type:'take',id:on,item:'prism'} as const;
    send(take,false);
    send({type:'lamp'});
    if (on==='chest') send(take,false);
    open();
    assert.deepEqual(send(take).scene.deposits[1]?.stock,[{name:'碎光晶',count:1}]);
    assert.deepEqual(send(take).scene.deposits.map(r=>r.id),[a.id]);
    assert.deepEqual(game.open(branch).scene.deposits,records);
    game.close();closed=true;
    const archive=pack(file),folder=join(dir,'after');
    restore(archive,folder);
    assert.deepEqual(pack(join(folder,'world.sqlite')),archive);
    const tampered=structuredClone(archive);
    tampered.data.pages.at(-1)!.offer!.address=a.id;
    tampered.sha256=checksum(tampered.data);
    assert.throws(()=>check(tampered),/重算不一致/);
  }
});

test('迁档按实际提案和每次交付重算。核对和交物各有一支，失败回执和只保留建筑的预览页也能读回',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'sp-errand-')),file=join(dir,'world.sqlite');
  let active:WorldGame|undefined;
  t.after(()=>{active?.close();rmSync(dir,{recursive:true,force:true});});
  const game=new WorldGame(file,{seed:'两本账'});
  active=game;
  const {read,send,visit,walk}=journey(game);
  const alt={...solo,branchId:'gift'};
  const speak=conversation(game);
  const idea=request();
  const bad=await speak({place:{...idea,event:{...idea.event,amount:995}}});
  assert.ok(bad.page.offer?.fallback);
  const {page}=await speak({place:idea});
  send(page.offer!.action);
  send({type:'lamp'});
  const job=visit(idea.name).scene.job!;
  send({type:'accept',id:job.id});
  const report={type:'report',id:job.id} as const;
  send(report,false);
  const menu=(await speak.inspect()).prompt;
  const row=menu.match(/^act\.(\d+) 交给.*一份发光树脂/m)!;
  const gift=(await speak({choice:Number(row[1])})).page.offer!;
  game.branch(solo,4,alt.branchId);
  const other=journey(game,'gift');
  other.send(gift.action);
  other.send(gift.action,false);
  walk('核对室');
  send({type:'lid',open:true});
  send({type:'study',id:'chest'});
  walk(idea.name);
  send(report);
  const a=read(),b=other.read();
  game.close();active=undefined;
  const archive=pack(file);
  assert.deepEqual(check(archive),{branches:2,actions:12,pages:3});
  const target=join(dir,'复原'),restored=join(target,'world.sqlite');
  restore(archive,target);
  assert.deepEqual(pack(restored),archive);
  const reopened=new WorldGame(restored);active=reopened;
  assert.deepEqual(reopened.open(solo),a);
  assert.deepEqual(reopened.open(alt),b);
  assert.ok(a.scene.job?.ready && a.scene.job.paid && !a.scene.job.delivered);
  assert.ok(!b.scene.job?.ready && b.scene.job?.paid && b.scene.job.delivered==='resin');
  assert.equal(a.state.jug,b.state.jug);
  for(const alter of [
    (data:any)=>data.branches[0].events[0].action.idea.event.speaker='stock',
    (data:any)=>data.branches[0].events[0].action.idea.event.reward=999,
    (data:any)=>data.branches[1].events[0].action.item='prism',
    (data:any)=>data.pages[1].offer.action.idea.event.on='stool',
    (data:any)=>data.pages[2].offer.action.item='amber',
  ]) {
    const copy=structuredClone(archive);
    alter(copy.data);copy.sha256=checksum(copy.data);
    assert.throws(()=>check(copy),/无效|不一致/);
  }
});

