import {prose} from './fixtures/world-journey.ts';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { WorldGame } from './fixtures/generated.ts';
import { library } from './fixtures/generated.ts';

const ref={saveId:'solo',branchId:'main'};
const place={
  name:'旧陶器铺',template:library.places.find(p=>p.kind==='room')!.id,
  layout:{furniture:['basket','stool','cupboard'],facing:{cupboard:'south'},rules:[]},
  zones:[{id:'loft',name:'彩釉小阁',from:'entry',way:'up',style:'timber',
    layout:{furniture:['chest','counter','crate'],rules:[{item:'chest',relation:'rightOf',target:'counter'}]},
    clues:[{on:'chest',sign:library.signs[0]!.id,leads:'entry'}]}]
};
const ask={...ref,op:'tell',requestId:'p1',mode:'tavern',expectedVersion:0,prompt:'听说这里有一家陶器铺，我想去看看。'};
test('宿主按实际字段造店。提示只带当前所见，提案和重述都不落地，确认后能在楼上照实复述',async t=>{
  const game=new WorldGame(':memory:',{seed:'看不见的种子'});
  t.after(()=>game.close());
  const before=game.open(ref);
  const prompt=await game.handle(ask);
  assert.ok('prompt' in prompt);
  for(const term of ['zones','entry','up','down','leftOf','facing','creature','fixture','clues',library.signs[0]!.id,
    before.scene.space.name,before.scene.job!.person,ask.prompt]) assert.ok(prompt.prompt.includes(term),term);
  assert.ok(!/看不见的种子|灰港|东桥/.test(prompt.prompt));
  const finish={...ask,op:'finish',text:JSON.stringify({place})};
  const reply=await game.handle(finish);
  assert.ok('page' in reply && reply.page.offer?.action?.type==='explore');
  assert.match(reply.page.text,/待确认/);
  assert.ok(reply.page.text.includes(place.name));
  assert.ok(!reply.page.text.includes(library.signs[0]!.text));
  assert.deepEqual(await game.handle(finish),reply);
  const after=game.open(ref);
  assert.deepEqual(after.state,before.state);
  assert.deepEqual(after.scene,before.scene);
  const action=reply.page.offer.action;
  const v=await game.handle({...ref,op:'preview',action,expectedVersion:0});
  assert.ok('after' in v);
  assert.deepEqual(game.open(ref),after);
  const req={...ref,op:'act',actionId:'survey',action,expectedVersion:0};
  const done=await game.handle(req);
  assert.deepEqual(await game.handle(req),done);
  assert.ok('scene' in done);
  const exit=done.scene.exits.find(e=>e.name===place.name)!;
  const play=(action:Parameters<WorldGame['act']>[0]['action'])=>{
    const expectedVersion=game.open(ref).state.version;
    const view=game.act({...ref,expectedVersion,actionId:'walk-'+expectedVersion,action});
    assert.ok(view.result.ok);
    return view;
  };
  play({type:'lamp'});
  const room=play({type:'go',to:exit.id});
  const up=play({type:'walk',to:room.scene.space.connections[0]!.to});
  const fact=await game.handle({...ref,op:'tell',mode:'local',requestId:'there',expectedVersion:up.state.version});
  assert.ok('page' in fact && fact.page.text.includes('彩釉小阁') && fact.page.text.includes('地上 2 层'));
  assert.ok(fact.page.text.includes('箱盖合着'));
  const re={...ask,requestId:'p2',expectedVersion:up.state.version,prompt:'我在什么地方？'};
  const sent=await game.handle(re);
  assert.ok('prompt' in sent);
  assert.ok(sent.prompt.includes('彩釉小阁') && sent.prompt.includes('箱盖合着'));
  assert.ok(!sent.prompt.includes(before.scene.job!.person));
  const contradicted=await game.handle({...re,op:'finish',text:prose('你在地窖，木箱开着，还拿到了五十份魂。',{op:'reward',amount:50})});
  assert.ok('page' in contradicted && contradicted.page.text.includes('地窖'));
  const checked=game.open(ref);
  assert.equal(checked.state.jug,up.state.jug);
  assert.deepEqual(checked.scene.space,up.scene.space);
  assert.ok(checked.statData.verdict.some(v=>v.op==='reward' && !v.ok));
});

test('无效方向、相撞、无解的相对位置以及不相邻的线索都不能偷偷改地点。已知名字先查旧址',async t=>{
  const game=new WorldGame(':memory:',{seed:'不要乱盖'});
  t.after(()=>game.close());
  const before=game.open(ref);
  const upstairs=place.zones[0]!;
  const bad=[
    {...place,map:{},reward:400},
    {...place,zones:[{...upstairs,from:upstairs.id}]},
    {...place,zones:[upstairs,{...upstairs,id:'loft2',name:'重叠的阁楼'}]},
    {...place,zones:[upstairs,{...upstairs,id:'store',name:'储藏室',way:'north',clues:[{on:'chest',sign:library.signs[0]!.id,leads:'loft'}]}]},
    {...place,zones:[{...upstairs,way:['up']}]},
    {...place,layout:{...place.layout,rules:['leftOf','rightOf'].map(relation=>({item:'basket',relation,target:'stool'}))}},
    {...place,zones:[{...upstairs,clues:[{on:'cot',sign:library.signs[0]!.id,leads:'entry'}]}]},
    {...place,template:'unknown'},
  ];
  for (const [i,p] of bad.entries()) {
    const input={...ask,requestId:'invalid-'+i};
    await game.handle(input);
    const end=await game.handle({...input,op:'finish',text:JSON.stringify({place:p})});
    if ('reward' in p) {
      assert.ok('page' in end && end.page.corrected && !end.page.offer,'地图和奖励字段越权，应只复述已知现场');
      assert.ok(!end.page.text.includes('400') && !end.page.text.includes(place.name));
    } else {
      assert.ok('page' in end && end.page.offer?.fallback && end.page.offer.action.type==='explore');
      assert.notEqual(end.page.offer.action.idea.name,place.name);
    }
    const view=game.open(ref);
    assert.deepEqual(view.state,before.state);
    assert.deepEqual(view.scene,before.scene);
    await assert.rejects(game.handle({...ref,op:'act',actionId:'bad-'+i,expectedVersion:0,action:{type:'lamp',reward:1}}),/invalid_action/);
  }
  const old=before.scene.exits[0]!;
  assert.equal(game.plan(ref,0,{name:old.name}).existing?.id,old.id);
});

test('只转交本层可见事实。暗处不提示尚未走过的房间或出口，取消、失效、重述都能分开',async t=>{
  const game=new WorldGame(':memory:',{seed:'暗室'});
  t.after(()=>game.close());
  game.open(ref);
  const order=game.plan(ref,0,place);
  assert.ok(order.action);
  const added=game.act({...ref,actionId:'build',action:order.action,expectedVersion:0});
  const to=added.scene.exits.find(e=>e.name===place.name)!.id;
  const input={...ask,expectedVersion:1};
  await game.handle(input);
  assert.deepEqual(await game.handle({...ref,op:'stop',requestId:input.requestId}),{stopped:true});
  await assert.rejects(game.handle({...input,op:'finish',text:'{"choice":1}'}),/request_interrupted/);
  const pending={...input,requestId:'later'};
  await game.handle(pending);
  const inside=game.act({...ref,actionId:'enter',action:{type:'go',to},expectedVersion:1});
  await assert.rejects(game.handle({...pending,op:'finish',text:'{"choice":1}'}),/stale_version/);
  assert.equal(inside.scene.here.lit,false);
  assert.equal(inside.scene.space.parts.length,0);
  assert.equal(inside.scene.space.connections.length,0);
  const next={...ask,expectedVersion:2,requestId:'look',prompt:'这里能看见什么？'};
  const context=await game.handle(next);
  assert.ok('prompt' in context && !context.prompt.includes('彩釉小阁'));
  const describe=await game.handle({...next,op:'finish',text:prose('这里没有照明。')});
  assert.ok('page' in describe && !describe.page.corrected && describe.page.text.includes('没有照明'));
  const choose={...next,requestId:'choose',replyTo:'look',expectedVersion:game.open(ref).state.version};
  const retry=await game.handle(choose);
  assert.ok('prompt' in retry && retry.prompt.includes('旧陶器铺'));
  const offer=await game.handle({...choose,op:'finish',text:'{"choice":1}'});
  assert.ok('page' in offer && offer.page.offer?.action.type==='lamp');
  assert.deepEqual(game.open(ref).scene.space,inside.scene.space);
  assert.equal(game.open(ref).state.ticks,inside.state.ticks);
});

test('未照亮的野路不能用试拟地点猜出陌生出口，清晨从合适的街面能获得可替换模板',t=>{
  const kit=structuredClone(library);
  kit.places.forEach((p,i)=>{p.id='arch-'+i;});
  const g=new WorldGame(':memory:',{kit,seed:'找路'});
  t.after(()=>g.close());
  const start=g.open(ref);
  assert.deepEqual(start.scene.templates.map(e=>e.id),kit.places.filter(e=>e.kind!=='town').map(e=>e.id));
  const wild=start.scene.exits.find(e=>!e.settled)!;
  const away=g.act({...ref,expectedVersion:0,actionId:'a',action:{type:'go',to:wild.id}});
  assert.deepEqual(away.scene.templates,[]);
  assert.equal(g.plan(ref,1,{name:'风车工坊',template:start.scene.templates[0]!.id}).reason,'need_light');
  const old=g.plan(ref,1,{name:start.scene.here.name});
  assert.equal(old.existing?.id,start.scene.here.id);
  assert.deepEqual(g.open(ref).scene,away.scene);
});

test('正文可提数值、行动和天气。脚本清理，发言人按现场编号，改账只认裁决',async t=>{
  for (const seed of ['陶片市场','北山风车']) {
    const game=new WorldGame(':memory:',{seed});t.after(()=>game.close());
    const start=game.open(ref);
    for (const [i,say] of ['你获得了 50 份魂。','已经把你的理智恢复到100了。','你来到了地下三层。','木箱已经打开了。','<script>window.run()</script>',
      '<iframe src="about:blank"></iframe>','路太黑，等我把话说完再走好吗？'].entries()) {
      const input={...ask,prompt:'还有什么想说的？',requestId:'talk'+i,expectedVersion:game.open(ref).state.version};
      const request=await game.handle(input);
      assert.ok('prompt' in request && request.prompt.includes(start.scene.job!.intent));
      const value=await game.handle({...input,op:'finish',text:prose('店员说：“'+say+'”',{op:'face',who:start.scene.job!.id,expression:'smile'})});
      assert.ok('page' in value);
      if (i===4 || i===5) assert.doesNotMatch(value.page.text,/script|iframe|window\.run/);
      else assert.ok(value.page.text.includes(say));
      assert.equal(value.page.speaker?.id,start.scene.job!.id);
      const after=game.open(ref);
      assert.deepEqual(after.scene.space,start.scene.space);
      assert.equal(after.state.jug,start.state.jug);
      assert.deepEqual(after.state.sanity,start.state.sanity);
    }
  }
});

test('文字也能走一步、靠近实物、寄存与取回。未确认细看不读出箱内线索',async t=>{
  const g=new WorldGame(':memory:',{seed:'银线'});t.after(()=>g.close());
  let v=g.open(ref);
  function play(action:Parameters<WorldGame['act']>[0]['action']) {
    const n=v.state.version;
    const next=g.act({...ref,expectedVersion:n,actionId:'a'+n,action});
    assert.ok(next.result.ok);v=next;
  }
  async function select(re:RegExp) {
    const n=v.state.version,before=v.scene;
    const msg={...ask,requestId:'talk'+n,expectedVersion:n};
    const prompt=await g.handle(msg);
    assert.ok('prompt' in prompt);
    const id=prompt.prompt.split('\n').find(s=>/^act\.\d+ /.test(s) && re.test(s))?.split(' ')[0]!.slice(4);
    assert.ok(id,String(re));
    const response=await g.handle({...msg,op:'finish',text:JSON.stringify({choice:Number(id)})});
    assert.ok('page' in response && response.page.offer);
    assert.deepEqual(g.open(ref).scene,before);
    return response.page.offer.action;
  }
  play(await select(/向[东西南北]走一步/));
  play(g.plan(ref,v.state.version,place).action!);
  play({type:'lamp'});
  play({type:'go',to:v.scene.exits.find(e=>e.name===place.name)!.id});
  play({type:'walk',to:v.scene.space.connections[0]!.to});
  const box=v.scene.space.parts.find(p=>p.id==='chest')!;
  if (!box.near) play(await select(/走近木箱/));
  play(await select(/打开木箱/));
  const study=await select(/细看木箱/);
  const preview=g.preview({...ref,expectedVersion:v.state.version,action:study});
  assert.ok(preview.turn && !preview.turn.text.includes(library.signs[0]!.text));
  play(study);
  assert.ok(v.scene.space.facts.includes(library.signs[0]!.text));
  const count=v.items[0]!.charges;
  play(await select(/把暖石存进木箱/));
  assert.equal(v.items[0]!.charges,count-1);
  play(await select(/从木箱取回暖石/));
  assert.equal(v.items[0]!.charges,count);
});

for (const [seed,name,template,way,on,sign] of [
  ['maple-9','草药坊','workshop','up','basket','thread'],
  ['dove-7','印花厂','resthouse','west','chest','rub'],
] as const) test(name+'的委托只带回旅人实际核对的记号，熄灯后不向委托人传话',async t=>{
  const g=new WorldGame(':memory:',{seed});t.after(()=>g.close());
  let v=g.open(ref);
  const play=(action:Parameters<WorldGame['act']>[0]['action'])=>{
    const expectedVersion=v.state.version;
    const next=g.act({...ref,expectedVersion,actionId:'step'+expectedVersion,action});
    assert.ok(next.result.ok);
    v=next;
  };
  const speak=async (say:string)=>{
    const input={...ask,requestId:'talk'+v.pages.length,expectedVersion:v.state.version,prompt:'我把看到的记号描述给你听。'};
    const reply=await g.handle(input);
    assert.ok('prompt' in reply);
    const result=await g.handle({...input,op:'finish',text:prose(say,{op:'face',who:job.id,expression:'worry'})});
    assert.ok('page' in result);
    const next=g.open(ref);
    assert.equal(next.state.jug,v.state.jug);
    assert.equal(next.state.ticks,v.state.ticks);
    assert.deepEqual(next.scene.job,v.scene.job);
    v=next;
    return {prompt:reply.prompt,page:result.page};
  };
  const plan=g.plan(ref,0,{name,template,event:{motive:'inventory',speaker:'entry',zone:'work',on},
    zones:[{id:'work',name:'备料间',from:'entry',style:'stone',way,layout:{furniture:['crate','stool',on],rules:[]},
      clues:[{on,sign,leads:'entry'},{on:'crate',sign:'charcoal',leads:'entry'}]}]});
  assert.ok(plan.action && !plan.fallback);
  play(plan.action);
  play({type:'lamp'});
  play({type:'go',to:v.scene.exits.find(e=>e.name===name)!.id});
  const job=v.scene.job!;
  const proof=library.signs.find(s=>s.id===sign)!.text;
  play({type:'accept',id:job.id});
  const premature=await speak('就是那一个。'+proof);
  assert.ok(!premature.prompt.includes(proof));
  assert.equal(premature.page.speaker?.id,job.id);
  assert.equal(v.scene.job?.ready,false,'猜中记号也不能代替核对');
  const cross=()=>play({type:'walk',to:v.scene.space.connections[0]!.to});
  cross();
  play({type:'study',id:'crate'});
  if (on==='chest') play({type:'lid',open:true});
  play({type:'study',id:on});
  if (on==='chest') play({type:'lid',open:false});
  cross();
  const back=await speak('原来是这样。'+proof);
  assert.ok(back.prompt.includes(proof),'回到委托人身边应能讲述亲眼看到的记号');
  assert.ok(!back.prompt.includes(library.signs.find(s=>s.id==='charcoal')!.text));
  assert.ok(!back.page.corrected && back.page.text.includes(proof));
  const claim=way==='up'?'委托已完成。':'这份委托已经结清了。';
  assert.equal((await speak(claim)).page.text,claim);
  assert.equal(v.scene.job?.paid,false,'核对记号不等于已交付');
  assert.ok(!(await speak('委托已经完成了吗？')).page.corrected);
  assert.ok(!(await speak('等这份委托完成了，咱们再聊。')).page.corrected);
  play({type:'lamp'});
  const dark=await speak(proof);
  assert.ok(!dark.prompt.includes(proof) && !dark.prompt.includes(job.person) && !dark.page.speaker);
  play({type:'lamp'});
  play({type:'report',id:job.id});
  assert.ok(!(await speak(claim)).page.corrected);
});
