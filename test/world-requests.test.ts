import {prose} from './fixtures/world-journey.ts';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { WorldGame } from './fixtures/generated.ts';
import { library } from './fixtures/generated.ts';
import { create, resolve, type Action } from '../src/world/simulation.ts';
import { story } from '../src/world/story.ts';
import { routesFrom } from '../src/world/scene.ts';
import { routeTo } from '../src/roads.ts';
import { conversation, journey } from './fixtures/world-journey.ts';

const ref={saveId:'solo',branchId:'main'};
test('模型不能指定门外坐标、人物图、结算或天气。不存在的方向和交互面不能记成已建现场',async t=>{
  const game=new WorldGame(':memory:',{seed:'楼上的铅字'});
  t.after(()=>game.close());
  const {read}=journey(game),ask=conversation(game),start=read();
  const name='铅字作坊',template=library.places.find(p=>p.kind==='room')!.id;
  const place={name,template};
  const layout={furniture:['stool','basket','crate'],rules:[],facing:{crate:'south'}};
  const zone={id:'loft',name:'排字间',way:'up',style:'timber',from:'entry',layout};
  for(const bad of [
    {place:{...place,x:91,z:14}},{place:{...place,retained:true}},{place:{...place,exit:'other',scene:'other'}},
    {annex:{name,way:'up',style:'stone',at:start.scene.frame.layout}},
    {place,ticks:15},{place,lighting:'sun'},{place,reward:90},{place,portrait:'someone'},
    {choice:1,action:{type:'plant'}},{choice:1,address:'unknown'},
  ]) {
    const {page}=await ask(bad,'在这条街上找间作坊');
    assert.ok(page.corrected && !page.speaker && !page.offer,JSON.stringify(bad));
  }
  for(const invalid of [
    {...zone,from:'missing'},{...zone,way:'throughWall'},
    {...zone,layout:{...layout,facing:{crate:'sky'}}},
    {...zone,clues:[{on:'chest',sign:library.signs[0]!.id,leads:'entry'}]},
  ]) {
    const {page}=await ask({place:{...place,zones:[invalid]}},'找一处楼上的排字间');
    if(page.offer) {
      assert.ok(page.offer.action.type==='explore');
      assert.ok(page.offer.fallback && !page.offer.action.idea.zones);
      assert.ok(game.preview({...ref,expectedVersion:0,action:page.offer.action}).turn);
    } else assert.ok(page.corrected);
  }
  assert.deepEqual(read().scene,start.scene);
  assert.deepEqual(read().steps,start.steps);
  assert.deepEqual(read().state,start.state);
});

test('插灯菜单不靠关键词，正文只产生 Tier 2 待办。点灯、引语、改天气、假保留和取消均不留地',async t=>{
  const seed='城外的一盏风灯',game=new WorldGame(':memory:',{seed});
  t.after(()=>game.close());
  const {read,send}=journey(game),ask=conversation(game);
  const s=create(seed,library);
  const lit=send({type:'lamp'}),exit=lit.scene.exits.find(e=>e.kind==='boundary')!;
  const before=send(exit.action),field=before.scene.wilderness!;
  assert.ok(resolve(s,{type:'lamp'},library).turn && resolve(s,exit.action,library).turn);
  assert.ok(field?.action && field.preview);
  for(const words of ['点灯','不用插灯','别人说“在此插灯”','插灯会怎样？','请把灯借给我','生一堆营火','只是介绍插灯','我想知道怎么插灯']) {
    const context=story(s,library,undefined,words);
    assert.ok(context.menu().some(o=>o.action.type==='plant'));
    assert.ok(context.menu().some(o=>o.action.type==='lamp'));
    for(const bad of [{plant:true},{weather:'晴朗'},{retained:true},{choice:1,at:field.action.at},{beats:[1],season:'winter'}]) {
      const item=context.interpret(prose(words,{op:'weather',...bad}));
      assert.ok(!item.offer && !item.settle && item.verdicts?.some(v=>!v.ok));
    }
  }
  const words='我想在这里插一盏灯';
  const proposal=story(s,library,undefined,words).interpret(prose('旅人取出一盏灯。',{op:'plant'}));
  assert.equal(proposal.pending?.[0]?.op.op,'plant');
  assert.ok(!proposal.settle);
  const choice=story(s,library,undefined,words).menu().findIndex(o=>o.action.type==='plant')+1;
  assert.ok(choice);
  const {page,prompt}=await ask({choice},words);
  assert.ok(prompt.includes(before.scene.weather.text) && prompt.includes('永夜'));
  assert.ok(!prompt.includes(field.action.at.layout));
  assert.deepEqual(page.offer?.action,field.action);
  const expectedVersion=before.state.version;
  const args={...ref,expectedVersion,action:field.action,pageId:page.pageId};
  const trial=await game.handle({...args,op:'preview'});
  assert.ok('confirmation' in trial && trial.turn.plant);
  assert.equal(trial.turn.plant.scope,field.scope);
  assert.equal(trial.calendar.phase,'eternal');
  assert.deepEqual(read().scene,before.scene);
  const fork=game.branch(ref,expectedVersion,'unstaked');
  const confirm={...args,op:'act',actionId:'pin',confirmation:trial.confirmation};
  await assert.rejects(game.handle({...args,op:'act',actionId:'missing'}),/invalid_context/);
  await assert.rejects(game.handle({...confirm,action:{...field.action,at:{...field.action.at,layout:'another'}}}),/invalid_context/);
  await assert.rejects(game.handle({...confirm,branchId:fork.branchId}),/invalid_context/);
  await assert.rejects(game.handle({...confirm,action:{...field.action,to:'9,9,9'}}),/invalid_context/);
  const result=await game.handle(confirm);
  assert.ok('scene' in result && result.scene.frame.retained);
  assert.deepEqual(result,await game.handle(confirm));
  assert.equal(game.open({...ref,branchId:fork.branchId}).scene.frame.retained,false);
  assert.equal(result.state.ticks-before.state.ticks,trial.turn.ticks);
});

test('旧址问路保留目标门号。两扇门共用起步，确认时改门、换页或跨分支都拒绝',async t=>{
  const seed='两扇店门的去向',game=new WorldGame(':memory:',{seed});
  t.after(()=>game.close());
  const {read,send}=journey(game),ask=conversation(game);
  const {map,at:home}=create(seed,library);
  const room=Object.values(map.sites).find(p=>p.kind==='room' && p.exits.length===2)!;
  send({type:'lamp'});
  for(const dest of [...routesFrom(map,room.id).map(e=>e.to.site),home]) {
    const path=routeTo(map.sites,read().scene.here.id,k=>k===dest,k=>map.sites[k]!.kind==='town');
    assert.ok(path);
    for(const step of path) send(read().scene.exits.find(e=>e.id===step)!.action);
  }
  const start=read(),rows=start.scene.routes.filter(r=>r.id===room.id);
  assert.equal(rows.length,2);
  const [a,b]=rows;
  assert.ok(a?.step && b?.step && b.exit);
  assert.deepEqual(a.step.action,b.step.action);
  const ambiguous=await ask({place:{name:room.name}},'旧店怎么走？');
  assert.ok(!ambiguous.page.offer && rows.every(r=>ambiguous.page.text.includes(r.label)));
  const guessed=await ask({place:{name:b.name,exit:b.exit}},'去'+b.name);
  assert.ok(!guessed.page.offer && rows.every(r=>guessed.page.text.includes(r.label)));
  const wrong=await ask({place:{name:b.name,exit:a.exit}},'去'+b.label);
  assert.ok(!wrong.page.offer);
  const {page}=await ask({place:{name:b.name,exit:b.exit}},'去'+b.label);
  assert.equal(page.offer?.address,b.address);
  assert.ok(page.text.includes(b.label));
  const base={...ref,expectedVersion:start.state.version,action:b.step.action,address:b.address,pageId:page.pageId};
  const preview=await game.handle({...base,op:'preview'});
  assert.ok('confirmation' in preview);
  assert.equal(preview.turn.ticks,start.scene.exits.find(e=>e.exit===b.step!.action.exit)!.ticks);
  const accept={...base,confirmation:preview.confirmation,op:'act',actionId:'first-door'};
  await assert.rejects(game.handle({...accept,address:a.address}),/invalid_context/);
  await assert.rejects(game.handle({...accept,pageId:ambiguous.page.pageId}),/invalid_context/);
  game.branch(ref,base.expectedVersion,'other');
  await assert.rejects(game.handle({...base,op:'preview',branchId:'other'}),/invalid_context/);
  assert.deepEqual(read().state,start.state);
  await game.handle(accept);
  for(let i=1;i<b.legs;i++) {
    const step=read().scene.routes.find(r=>r.address===b.address)?.step;
    assert.ok(step);
    send(step.action);
  }
  assert.equal(read().steps.at(-1)?.crossing?.exit,b.exit);
  await assert.rejects(game.handle({...base,op:'preview'}),/stale_version/);
});

test('约到清晨的试算按当地日期和日历落账，旧页仍保留上次实际天气',async t=>{
  const game=new WorldGame(':memory:',{seed:'季末的路程'});
  t.after(()=>game.close());
  const {read,send}=journey(game),before=read();
  const saved=await game.handle({...ref,op:'tell',mode:'local',expectedVersion:0,requestId:'before'});
  assert.ok('page' in saved && saved.page.text.includes(before.scene.weather.text));
  const action={type:'rest',until:'dawn'} as const;
  const trial=game.preview({...ref,expectedVersion:0,action});
  assert.ok(trial.turn && trial.turn.ticks>0);
  assert.deepEqual(read().state,before.state);
  const after=send(action);
  assert.deepEqual(trial.calendar,after.scene.calendar);
  assert.ok(after.state.localDay>before.state.localDay);
  assert.equal(after.pages[0]!.text,saved.page.text);
});
test('新增野外事件后，房间里的来访者只认本档实地勘查过的路。提议、见面、接单与报酬分开',async t=>{
  for (const seed of ['晒衣绳','纸风车','小船']) {
    const kit=structuredClone(library);
    kit.motives.forEach((m,i)=>m.id='wish-'+i);
    const game=new WorldGame(':memory:',{kit,seed});
    t.after(()=>game.close());
    const open=()=>game.open(ref);
    const act=(action:Action)=>{
      const expectedVersion=open().state.version;
      const after=game.act({...ref,expectedVersion,action,actionId:'a'+expectedVersion});
      assert.ok(after.result.ok,JSON.stringify(after.result));return after;
    };
    const home=open();
    const room=home.scene.exits.find(e=>e.settled && game.preview({...ref,expectedVersion:0,action:{type:'go',to:e.id}}).reason===undefined &&
      kit.places.some(p=>p.kind==='room' && e.name.endsWith(p.name)))!;
    const idea={name:'石坡'+seed,template:kit.places.find(p=>p.kind==='wild')!.id,fixture:kit.fixtures[0]!.id};
    const added=act(game.plan(ref,0,idea).action!);
    const destination=added.scene.exits.find(e=>e.name===idea.name)!.id;
    const survey=kit.motives.find(m=>m.goals.some(g=>g.includes('traced')))!;
    const meet={type:'meet' as const,destination,motive:survey.id};
    const testMeet=(action=meet)=>game.preview({...ref,expectedVersion:open().state.version,action});
    assert.ok(testMeet().reason);
    act({type:'lamp'});
    act({type:'go',to:room.id});
    assert.deepEqual(open().scene.prospects,[]);
    assert.ok(testMeet().reason);
    act({type:'go',to:home.scene.here.id});
    act({type:'go',to:destination});
    act({type:'trace'});
    act({type:'lamp'});
    act({type:'go',to:home.scene.here.id});
    const before=act({type:'go',to:room.id});
    const expectedVersion=before.state.version;
    assert.ok(before.scene.prospects.some(p=>p.motive===survey.id && p.destination===destination));
    assert.ok(testMeet({...meet,destination:'unknown'}).reason);
    await assert.rejects(game.handle({...ref,expectedVersion,op:'act',actionId:'forge',action:{...meet,reward:999}}),/invalid_action/);
    const input={...ref,op:'tell',mode:'tavern',requestId:'ask',expectedVersion,prompt:'谁在打听刚才那条路？'};
    const sent=await game.handle(input);
    assert.ok('prompt' in sent);
    const choice=sent.prompt.split('\n').find(row=>row.includes(survey.role) && row.includes(idea.name) && /^act\.\d+ /.test(row));
    assert.ok(choice,sent.prompt);
    const response=await game.handle({...input,op:'finish',text:JSON.stringify({choice:Number(choice.split(' ')[0]!.slice(4))})});
    assert.ok('page' in response);
    assert.deepEqual(response.page.offer!.action,meet);
    assert.ok(!testMeet().reason);
    assert.deepEqual(open().scene,before.scene);
    const after=act(meet),job=after.scene.job!;
    assert.equal(job.role,survey.role);
    assert.equal(job.ready,true);
    assert.equal(job.accepted,false);
    assert.deepEqual(job.route,[home.scene.here.id,destination]);
    assert.equal(after.state.jug,before.state.jug);
    assert.ok(testMeet().reason);
    const front=after.scene.space.marks.find(m=>m.role==='person')!.front;
    const accepted=act({type:'accept',id:job.id});
    assert.equal(accepted.scene.space.foot.key,front.key);
    const paid=act({type:'report',id:job.id});
    assert.equal(paid.state.jug,before.state.jug+survey.reward);
    assert.equal(paid.scene.prospects.length,0);
    assert.equal(game.branch(ref,expectedVersion,'away').scene.job,null);
  }
});
