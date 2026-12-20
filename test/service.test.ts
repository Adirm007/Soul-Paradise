import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { test, type TestContext } from 'node:test';
import { startGame } from '../src/server.ts';

const main = { saveId: 'solo', branchId: 'main' };
const pour = {
  op: 'act', ...main, actionId: 'pour', expectedVersion: 0,
  action: { type: 'transfer', from: 'jug', to: 'pot', amount: 3 },
};

async function fixture(t: TestContext, options = {}) {
  const server = await startGame({ file: ':memory:', port: 0, ...options });
  t.after(() => server.close());
  const call = async (input: object, expectedStatus = 200) => {
    const response = await fetch(server.url + '/api', {
      method: 'POST', headers: { 'content-type': 'application/json', origin: server.url },
      body: JSON.stringify(input),
    });
    const body = await response.json() as any;
    assert.equal(response.status, expectedStatus, JSON.stringify(body));
    return body;
  };
  return { call, url: server.url };
}

test('两个入口重连读取同一进度，重复提交一次倒魂只留一笔地图行动', async t => {
  const { call } = await fixture(t);
  const initial = await call({ op: 'open', ...main });
  assert.equal(initial.state.version, 0);
  const [first, retry] = await Promise.all([call(pour), call(pour)]);
  assert.deepEqual(first.result, { ok: true, version: 1 });
  assert.deepEqual(retry.result, first.result);
  const read = await call({ op: 'open', ...main });
  assert.equal(read.state.balances.jug, 5);
  assert.equal(read.state.balances.pot, 3);
  assert.equal(read.steps.length, 1);
  assert.deepEqual(read.pages, []);
  const other = await call({ op: 'open', saveId: 'chat-b', branchId: 'main' });
  assert.equal(other.state.balances.jug, 8);
  assert.deepEqual((await call({ ...pour, actionId: 'late' })).result,
    { ok: false, version: 1, reason: 'stale_version' });
});

const tell = { op: 'tell', ...main, expectedVersion: 1, requestId: 'p1', mode: 'local' };

test('移交只能在内街或食堂亲自办理。守卫只知道眼前的班，重看不催换班',async t=>{
  const {call}=await fixture(t,{seed:'east-vigil'});
  let view=await call({...main,op:'open'}),i=0;
  const request=(action:object)=>({...main,op:'act',actionId:'office'+(++i),expectedVersion:view.state.version,action});
  const task={type:'delegate',on:true};
  for(const action of [{...task,on:'true'},{...task,order:'trade'},{...task,reserve:500},{type:'delegate'}]) {
    assert.equal((await call(request(action),400)).error,'invalid_action');
  }
  const stale=request(task);
  const signed=request(task);
  view=await call(signed);
  assert.equal(view.forecast.council.delegated,true);
  assert.match(view.steps.at(-1).label,/交给了后勤组/);
  assert.equal((await call(stale)).result.reason,'stale_version');
  assert.deepEqual((await call(signed)).state,view.state);
  const read=(viewer:string,mode='tavern')=>call({...tell,mode,viewer,requestId:'read'+(++i),expectedVersion:view.state.version});
  assert.match((await read('player')).prompt,/松脂班.*轮休/);
  const worker=await read('witness');
  assert.match(worker.prompt,/麻绳班.*交班/);
  assert.doesNotMatch(worker.prompt,/仓库|松脂班|排班表/);
  assert.equal((await call({...main,op:'open'})).state.version,1);
  for(const to of ['bridge','hall']) view=await call(request({type:'travel',to}));
  assert.equal(view.forecast.council,null);
  assert.equal((await call(request({...task,on:false}))).result.reason,'out_of_reach');
  assert.equal((await call(request({type:'lodge',place:'hall',people:4}))).result.reason,'under_care');
  assert.equal((await call({...main,op:'open'})).state.version,3);
  view=await call(request({type:'travel',to:'bridge'}));
  assert.match((await read('player','local')).page.text,/麻绳班.*交班/);
  view=await call(request({...task,on:false}));
  assert.equal(view.forecast.council.delegated,false);
  assert.match(view.steps.at(-1).label,/交回排班表/);
});

test('自拟登记厅方案只读试算，照现场核验人数、铺位与余料。拒绝代写房间和过期签字',async t=>{
  const {call}=await fixture(t,{seed:'east-vigil'});
  let view=await call({...main,op:'open'}),i=0;
  const words='把登记厅的空房改成宿舍。桥先不动，我去看看城里究竟空了多少房子。';
  const propose=(text=words,expectedVersion=view.state.version)=>({...main,op:'propose',expectedVersion,text});
  const request=(action:object)=>({...main,op:'act',actionId:'roof'+(++i),expectedVersion:view.state.version,action});
  const first=await call(propose());
  assert.equal(first.reason,'visit_hall');
  assert.equal(first.beds,null);
  assert.deepEqual(await call({...main,op:'open'}),view);
  for (const to of ['bridge','hall']) view=await call(request({type:'travel',to}));
  assert.equal((await call(propose(words,0),409)).error,'stale_version');
  const before=await call({...main,op:'open'});
  for(const text of ['让五位桥工搬去登记厅','我提议在登记厅安置 12 人','登记厅给十六个人睡']) {
    assert.equal((await call(propose(text))).reason,'no_volunteers',text);
  }
  assert.equal((await call(propose('让两人搬进登记厅'))).reason,'keep_together');
  for(const text of ['不要把登记厅改成宿舍','把地窖改成宿舍','给登记厅添个新柜子','把登记厅的账拿走',
    '登记厅安排 5.4 人过夜','登记厅要安置4人还是5人','登记厅给三四人打地铺','登记厅改成宿舍住5户',
    '登记厅不安排桥工入住','登记厅安置-4人','别让人搬到登记厅','登记厅安置几个人']) {
    assert.equal((await call(propose(text),400)).error,'unknown_proposal',text);
  }
  assert.equal((await call(propose('登记厅改宿舍，想让 ５ 人住下'))).reason,'no_volunteers');
  assert.equal((await call(propose('登记厅给四名桥工铺四张床'))).reason,null);
  const offer=await call(propose('腾出登记厅，给四名桥工铺床。'));
  assert.deepEqual(offer.action,{type:'lodge',place:'hall',people:4});
  assert.equal(offer.reason,null);
  assert.equal(offer.beds.length,4);
  assert.deepEqual(offer.stock,{frame:1,rolls:4});
  assert.deepEqual(await call({...main,op:'open'}),before);
  for(const action of [{...offer.action,bedding:[]},{...offer.action,place:'cellar'},{...offer.action,people:1.5}]) {
    assert.equal((await call(request(action),400)).error,'invalid_action');
  }
  const stale=request(offer.action);
  view=await call(request({type:'segment',activity:'rest'}));
  assert.equal((await call(stale)).result.reason,'stale_version');
  const ok=request(offer.action);
  view=await call(ok);
  assert.ok(view.result.ok);
  assert.deepEqual(view.scene.layout.bedding,offer.beds);
  assert.deepEqual((await call(ok)).state,view.state);
  assert.ok(!JSON.stringify(view.steps).includes(words));
  assert.match(view.steps.at(-1).label,/宿舍/);
  assert.equal((await call(propose())).reason,'occupied');
  const write=await call({...tell,expectedVersion:view.state.version});
  assert.match(write.page.text,/四个睡袋/);
  view=await call(request({type:'travel',to:'bridge'}));
  assert.equal(view.forecast.council.lodging,'hall');
  assert.equal(view.forecast.council.options.outpost.reason,'occupied');
  assert.equal(view.forecast.council.options.keep.reason,null);
  assert.equal(view.forecast.council.options.keep.budget.net,20);
});

test('东桥只收方案，日结写下交接当时的仓库、第一场日出和早餐摊。反复重述不换账',async t=>{
  const {call}=await fixture(t,{seed:'east-vigil'});
  let view=await call({...main,op:'open'}),i=0;
  const request=(action:object)=>({...main,op:'act',expectedVersion:view.state.version,actionId:'east'+(++i),action});
  const sign=(order:string)=>({type:'settlement',order});
  for (const action of [sign('district'),{...sign('expand'),reserve:900},{...sign('trade'),sunrise:1}]) {
    assert.equal((await call(request(action),400)).error,'invalid_action');
  }
  assert.equal((await call(request(sign('outpost')))).result.reason,'survey_required');
  assert.deepEqual(await call({...main,op:'open'}),view);
  const act=async(action:object)=>{
    const message=request(action);
    view=await call(message);
    assert.equal(view.result.ok,true,view.result.reason);
    return message;
  };
  const go=(to:string)=>act({type:'travel',to});
  const skirt=()=>act({type:'encounter',move:'skirt'});
  await go('bridge');await go('street');
  assert.equal(view.forecast.council,null);
  await act({type:'power',from:'jug',deviceId:'lamp',amount:2});
  await skirt();await go('arch');await skirt();await go('street');
  for (const stop of ['room','camp']) {await go(stop);await go('street');}
  await go('bridge');
  const post=await act(sign('outpost'));
  assert.match(view.steps.at(-1).label,/前哨/);
  const terms=view.forecast.council.options.trade;
  assert.equal(terms.budget.net,10);
  await act(sign('trade'));
  assert.equal(view.scene.east,'waiting');
  assert.match(view.steps.at(-1).label,/通行权/);
  await go('kitchen');
  const morning=await act({type:'settleDay',day:1});
  const book=view.forecast.council;
  assert.deepEqual(book.last,{...terms.next,day:1});
  assert.equal(book.reserve,terms.next.closing);
  assert.equal(view.state.balances.jug,2);
  const note=view.steps.at(-1).label;
  assert.match(note,/第一次.*日出/);
  assert.match(note,/早餐摊/);
  assert.ok(note.includes('仓库余 '+book.reserve+' 份'));
  for(const mode of ['local','local','tavern']) {
    const result=await call({...tell,expectedVersion:view.state.version,requestId:'dawn'+(++i),mode});
    const body=result.prompt??result.page.text;
    assert.match(body,/早餐摊/);
    assert.doesNotMatch(body,/桥那头还黑着|东桥只亮了一半/);
  }
  assert.deepEqual((await call(morning)).forecast.council,book);
  await act(sign('save'));
  assert.equal(view.scene.east,'district');
  assert.equal(view.steps.at(-2).label,note);
  const other=await call({...main,op:'fork',atVersion:post.expectedVersion+1,newBranch:'post'});
  assert.equal(other.scene.east,'outpost');
  assert.equal(other.forecast.council.last,null);
  assert.equal(other.pages.length,0);
});

test('换装与调用只收物件编号，能力目录、预览、重述与存档都对应当时的实际代价', async t=>{
  const {call}=await fixture(t);
  let view=await call({...main,op:'open'}), i=0;
  const send=async (action:object)=>{
    const request={...main,op:'act',expectedVersion:view.state.version,actionId:'kit'+(++i),action};
    view=await call(request);
    assert.ok(view.result.ok,view.result.reason);
    return request;
  };
  for (const action of [{type:'equip',item:'fake'},{type:'equip'},{type:'invoke',item:null},
    {type:'invoke',item:'wisp',cost:0},{type:'equip',item:'tide',echo:true}]) {
    const result=await call({...main,op:'act',expectedVersion:0,actionId:'bad'+(++i),action},400);
    assert.equal(result.error,'invalid_action');
  }
  assert.equal(view.forecast.gear.items.tide.reason,'no_echo');
  assert.equal(view.forecast.gear.growth.after.max.hp,9);
  await send({type:'equip',item:'wisp'});
  assert.equal(view.forecast.gear.equipped,'wisp');
  assert.match(view.steps.at(-1).label,/萤石/);
  for(const to of ['bridge','street']) await send({type:'travel',to});
  const expected=view.forecast.gear.invoke.after;
  assert.equal(expected.jug,7);
  const mark=await send({type:'invoke',item:'wisp'});
  const replay=await call(mark);
  assert.deepEqual(replay.state,view.state);
  assert.equal(view.state.balances.jug,expected.jug);
  assert.equal(view.scene.wisp.remaining,2);
  assert.match(view.steps.at(-1).label,/萤火.*两段/);
  const page=await call({...tell,expectedVersion:view.state.version});
  assert.match(page.page.text,/萤火/);
  assert.equal(page.page.requests,0);
  await send({type:'equip',item:null});
  await send({type:'power',from:'jug',deviceId:'lamp',amount:1});
  await send({type:'travel',to:'arch',prayer:'listener'});
  assert.ok(!view.forecast.gear.items.tide.reason);
  await send({type:'equip',item:'tide'});
  await send({type:'encounter',move:'engage'});
  assert.equal(view.forecast.gear.growth.reason,'in_encounter');
  await send({type:'encounter',move:'pulse'});
  const cast=view.forecast.gear.invoke;
  assert.deepEqual(cast.report.sources,{miracle:-2});
  assert.equal(cast.after.current,42);
  await send({type:'invoke',item:'tide'});
  const step=view.steps.at(-1);
  assert.equal(step.turn.ticks,0);
  assert.deepEqual(step.turn.report,cast.report);
  assert.deepEqual(view.forecast.gear.vigor,cast.after.vigor);
  assert.match(step.label,/治愈潮汐/);
  assert.equal(view.state.lives.player.sanity.current,42);
  const read=await call({...main,op:'open'});
  assert.deepEqual(read.forecast.gear,view.forecast.gear);
  assert.equal(read.state.version,view.state.version);
});

test('只接受现场遭遇指令，预览、停表和重述都不走时，灯随人移动，拱洞可用回声回应',async t=>{
  const {call}=await fixture(t);
  let view=await call({...main,op:'open'}), i=0;
  const send=async (action:object)=>{
    view=await call({...main,op:'act',expectedVersion:view.state.version,actionId:String(++i),action});
    assert.ok(view.result.ok,view.result.reason);
  };
  for(const to of ['bridge','street']) await send({type:'travel',to});
  assert.equal(view.scene.encounter,null);
  await send({type:'power',from:'jug',deviceId:'lamp',amount:1});
  await send({type:'travel',to:'arch',prayer:'listener'});
  const at=view.state.version;
  assert.equal(view.scene.encounter.canCall,true);
  assert.equal(view.forecast.encounter.engage.after.current,38);
  assert.equal(view.forecast.encounter.skirt.after.current,42);
  assert.deepEqual((await call({...main,op:'open'})).state,view.state);
  for(const action of [{move:'step',cell:12},{move:'win'},{move:'pulse',amount:99},{move:'step',cell:'4'}]) {
    await call({...main,op:'act',expectedVersion:at,actionId:'bad'+(++i),action:{type:'encounter',...action}},400);
  }
  const origin=view.scene.ground;
  await send({type:'encounter',move:'engage'});
  assert.deepEqual(view.scene.ground,origin);
  const {state,scene}=view;
  await call({...tell,expectedVersion:state.version,requestId:'draw'});
  const reopened=await call({...main,op:'open'});
  assert.deepEqual(reopened.state,state);
  assert.deepEqual(reopened.scene,scene);
  assert.equal(reopened.scene.clock,'06:30');
  await send({type:'encounter',move:'step',cell:0});
  assert.notDeepEqual(view.scene.ground.actor,origin.actor);
  assert.deepEqual(view.scene.ground.actor,view.scene.ground.tiles[0]);
  const position=view.scene.ground.actor;
  await send({type:'encounter',move:'call'});
  assert.deepEqual(view.scene.ground.actor,position);
  assert.equal(view.scene.encounter.phase,'peace');
  assert.equal(view.scene.clock,'07:00');
  assert.equal(view.state.lives.player.sanity.current,38);
  assert.equal(view.scene.remaining,2);
  assert.equal(view.pages[0].requests,0);
});

test('叙述和重抽各有页号，重连重发返回原页，不能通过文案改变事实', async t => {
  const { call } = await fixture(t);
  await call({ op: 'open', ...main });
  const { state } = await call(pour);
  const first = await call(tell);
  assert.equal(first.page.actionId, 'pour');
  assert.equal(first.page.version, 1);
  assert.equal(first.page.pageId, 'p1');
  assert.equal(first.page.requests, 0);
  assert.deepEqual((await call(tell)).page, first.page);
  const second = await call({ ...tell, requestId: 'p2' });
  assert.notEqual(second.page.text, first.page.text);
  const read = await call({ op: 'open', ...main });
  assert.deepEqual(read.state, state);
  assert.deepEqual(read.pages, [first.page, second.page]);
  assert.equal(read.steps.length, 1);
  await call({ ...tell, requestId: 'p3', expectedVersion: 0 }, 409);
});

test('独立端只把现场交给模拟补全服务，同一请求并发与重试只生成一次', async t => {
  const calls: string[] = [];
  const provider = createServer(async (req, res) => {
    let data = '';
    for await (const chunk of req) data += chunk;
    calls.push(data);
    res.end(JSON.stringify({
      choices: [{ message: { content: '锅里浮着金光。' } }], usage: { total_tokens: 29 },
      action: { type: 'transfer', from: 'jug', to: 'pot', amount: 5 },
    }));
  });
  provider.listen(0, '127.0.0.1');
  t.after(() => { provider.close(); provider.closeAllConnections(); });
  await once(provider, 'listening');
  const address = provider.address();
  assert.ok(address && typeof address !== 'string');
  const model = { url: 'http://127.0.0.1:' + address.port, model: 'mock' };
  const { call } = await fixture(t, { model });
  await call({ op: 'open', ...main });
  const { state } = await call(pour);
  assert.equal(calls.length, 0);
  const request = { ...tell, mode: 'model', prompt: '我朝门口望去。' };
  const [a, b] = await Promise.all([call(request), call(request)]);
  assert.deepEqual(a.page, b.page);
  assert.equal(a.page.text, '锅里浮着金光。');
  assert.equal(a.page.tokens, 29);
  assert.equal(a.page.requests, 1);
  assert.deepEqual((await call(request)).page, a.page);
  assert.equal(calls.length, 1);
  assert.match(calls[0]!, /门口/);
  assert.doesNotMatch(calls[0]!, /seed|saveId|daily|solo/);
  assert.deepEqual((await call({ op: 'open', ...main })).state, state);
});

test('停止独立生成会中断连接，同一编号不能因迟到重发再次发起请求', async t => {
  const started = Promise.withResolvers<void>();
  const ended = Promise.withResolvers<void>();
  let count = 0;
  const provider = createServer((_req, res) => {
    count++;
    started.resolve();
    res.on('close', ended.resolve);
  });
  provider.listen(0, '127.0.0.1');
  t.after(() => { provider.close(); provider.closeAllConnections(); });
  await once(provider, 'listening');
  const address = provider.address();
  assert.ok(address && typeof address !== 'string');
  const { call } = await fixture(t, { model: { url: 'http://127.0.0.1:' + address.port, model: 'mock' } });
  await call({ op: 'open', ...main });
  await call(pour);
  const job = { ...tell, mode: 'model' };
  const result = call(job, 409);
  await started.promise;
  assert.equal((await call({ ...job, op: 'stop' })).stopped, true);
  await ended.promise;
  assert.equal((await result).error, 'stopped');
  assert.equal((await call(job, 409)).error, 'stopped');
  assert.equal(count, 1);
  assert.deepEqual((await call({ op: 'open', ...main })).pages, []);
});

test('宿主接管时同一动作只签发一次生成，切聊天、停止与过期回复不能落到当前页', async t => {
  const { call } = await fixture(t);
  const start = { ...tell, mode: 'tavern' };
  const finish = { ...start, op: 'finish', text: '食堂的木窗开了一条缝。' };
  await call({ ...main, op: 'open' });
  await call({ ...main, saveId: 'chat-b', op: 'open' });
  await call(pour);
  const job = await call(start);
  assert.match(job.prompt, /锅内 3/);
  await call(start, 409);
  await call({ ...finish, saveId: 'chat-b' }, 409);
  await call({ ...start, op: 'stop' });
  await call(finish, 409);
  await call({ ...start, requestId: 'p2' });
  const second = { ...finish, requestId: 'p2' };
  const page = (await call(second)).page;
  assert.equal(page.text, finish.text);
  assert.deepEqual((await call(second)).page, page);
  await call({ ...start, requestId: 'p3' });
  await call({ ...pour, actionId: 'next', expectedVersion: 1 });
  await call({ ...finish, requestId: 'p3' }, 409);
  assert.deepEqual((await call({ ...main, op: 'open' })).pages, [page]);
  assert.deepEqual((await call({ ...main, saveId: 'chat-b', op: 'open' })).pages, []);
});

test('从回复对应的动作前分支，只继承截至分叉点的楼层和地图行动，断线重发不再开支', async t => {
  const { call } = await fixture(t);
  await call({ op: 'open', ...main });
  await call(pour);
  const early = (await call(tell)).page;
  await call({ ...pour, actionId: 'drink', expectedVersion: 1,
    action: { type: 'eat', from: 'pot', lifeId: 'player', amount: 1 } });
  const late = (await call({ ...tell, expectedVersion: 2, requestId: 'p2' })).page;
  const fork = { op: 'fork', ...main, atVersion: late.version - 1, newBranch: 'before-drink' };
  const branch = await call(fork);
  assert.equal(branch.state.balances.pot, 3);
  assert.deepEqual(branch.pages, [early]);
  assert.equal(branch.steps.length, 1);
  assert.deepEqual((await call(fork)).branches, branch.branches);
  assert.equal(branch.branches.length, 2);
  await call({ ...fork, atVersion: 0 }, 409);
  const old = await call({ op: 'open', ...main });
  assert.equal(old.state.balances.pot, 2);
  assert.deepEqual(old.pages, [early, late]);
  const nested = await call({ ...fork, branchId: 'before-drink', atVersion: 0, newBranch: 'before-pour' });
  assert.equal(nested.state.balances.jug, 8);
  assert.deepEqual(nested.pages, []);
  assert.deepEqual(nested.steps, []);
});

test('浏览器首页、画面、脚本可离线载入，非本地来源不能提交游戏操作', async t => {
  const { url } = await fixture(t);
  for (const [route, type] of [['/', 'text/html'], ['/kitchen.png', 'image/png'], ['/app.js', 'text/javascript'], ['/style.css', 'text/css']] as const) {
    const response = await fetch(url + route);
    assert.equal(response.status, 200, route);
    assert.ok(response.headers.get('content-type')?.startsWith(type));
    assert.ok((await response.arrayBuffer()).byteLength > 100);
  }
  const cross = await fetch(url + '/api', {
    method: 'POST', headers: { origin: 'https://example.org', 'content-type': 'application/json' },
    body: JSON.stringify({ ...main, op: 'open' }),
  });
  assert.equal(cross.status, 403);
  assert.equal((await fetch(url + '/data/game.sqlite')).status, 404);
});

test('父支分叉后在相同版本重述，子支仍只看得到分叉时已写好的页', async t => {
  const { call } = await fixture(t);
  await call({ op: 'open', ...main });
  await call(pour);
  const original = (await call(tell)).page;
  await call({ op: 'fork', ...main, atVersion: 1, newBranch: 'copy' });
  await call({ ...tell, requestId: 'later' });
  const copy = await call({ op: 'open', ...main, branchId: 'copy' });
  assert.deepEqual(copy.pages, [original]);
  assert.equal((await call({ op: 'open', ...main })).pages.length, 2);
});

test('食堂入口不会让糕点变成魂容器，或把不在菜单内的生命结算指令当成用餐', async t => {
  const { call } = await fixture(t);
  const before = await call({ ...main, op: 'open' });
  for (const action of [
    { ...pour.action, to: 'cake' }, { type: 'death', lifeId: 'player' },
    { type: 'eat', from: 'jug', lifeId: 'mint', amount: 2 },
  ]) {
    await call({ ...pour, action }, 400);
  }
  assert.deepEqual((await call({ ...main, op: 'open' })).state, before.state);
});

test('离开食堂后不能远程喝汤，暗室的模型上下文不泄漏夜生者的观察', async t => {
  const { call } = await fixture(t);
  await call({ op: 'open', ...main });
  await call(pour);
  const basement = await call({ ...pour, expectedVersion: 1, actionId: 'down', action: { type: 'travel', to: 'cellar' } });
  assert.equal(basement.scene.here.id, 'cellar');
  assert.equal(basement.scene.detail, null);
  assert.ok(!('region' in basement.state));
  const meal = await call({ ...pour, actionId: 'far', expectedVersion: 2,
    action: { type: 'eat', lifeId: 'player', from: 'pot', amount: 1 } });
  assert.equal(meal.result.reason, 'out_of_reach');
  assert.equal(meal.state.balances.pot, 3);
  const job = await call({ ...tell, mode: 'tavern', expectedVersion: 2 });
  assert.match(job.prompt, /地窖/);
  assert.doesNotMatch(job.prompt, /空餐壶|塞子|铁环|汤锅|锅内/);
  const local = await call({ ...tell, requestId: 'local', expectedVersion: 2 });
  assert.doesNotMatch(local.page.text, /空餐壶|塞子|铁环|汤锅|锅里/);
});

test('每条路线都能试算抵达与回城，途中灯灭按下一段无光算，不提前耗时、写入或扣魂', async t => {
  const { call } = await fixture(t);
  let view = await call({ ...main, op: 'open' });
  async function act(action: object) {
    view = await call({ ...pour, expectedVersion: view.state.version, actionId: 'step-' + view.state.version, action });
    assert.ok(view.result.ok);
  }
  const go = (to: string) => act({ type: 'travel', to });
  await go('bridge');
  await go('street');
  await act({ type: 'power', from: 'jug', deviceId: 'lamp', amount: 0.25 });
  const preview = view.forecast.routes.arch;
  assert.equal(preview.after.current, 50);
  assert.equal(preview.after.recoverableMax, 78);
  assert.equal(preview.after.remaining, 0);
  assert.deepEqual(preview.report.sources, { eternal: -6, light: 4 });
  assert.equal(preview.home.current, 38);
  assert.equal(preview.home.recoverableMax, 76);
  assert.equal(preview.home.ticks, 1);
  assert.equal(preview.home.clock, '07:00');
  assert.equal(view.forecast.activities.search.after.current, 46);
  assert.equal(view.forecast.activities.rest.after.current, 56);
  const reopened = await call({ ...main, op: 'open' });
  assert.equal(reopened.steps.length, 3);
  assert.deepEqual(reopened.state, view.state);
  assert.equal(reopened.scene.remaining, 1);
  await go('arch');
  assert.deepEqual(view.report, preview.report);
  assert.deepEqual(view.forecast.home, preview.home);
  await go('street');
  await go('bridge');
  assert.equal(view.state.lives.player.sanity.current, preview.home.current);
  assert.equal(view.scene.clock, preview.home.clock);
  assert.equal(view.state.balances.jug, 7.75);
});

test('未信者沿途求问，已收过回声再祷告仍扣一笔，重述不复制赠礼或行动', async t => {
  const { call } = await fixture(t);
  let view = await call({ op: 'open', ...main });
  async function act(action: object) {
    const request = { ...pour, actionId: 'step-' + view.state.version, expectedVersion: view.state.version, action };
    view = await call(request);
    assert.ok(view.result.ok);
    assert.deepEqual(await call(request), view);
  }
  await act({ type: 'travel', to: 'bridge' });
  await act({ type: 'travel', to: 'street' });
  await act({ type: 'power', deviceId: 'lamp', from: 'jug', amount: 1 });
  const prayer = { type: 'travel', to: 'arch', prayer: 'listener' };
  assert.deepEqual(view.forecast.activities.listen.report.sources, { eternal: -6, light: 4, prayer: -1, gift: -5 });
  await act(prayer);
  const first = view.state;
  assert.equal(first.lives.player.sanity.current, 44);
  assert.match(view.steps.at(-1).label, /回声/);
  assert.equal(view.steps.at(-1).turn.report.sources.gift, -5);
  for (const requestId of ['once', 'twice']) {
    const { page } = await call({ ...tell, requestId, expectedVersion: first.version });
    assert.ok(page.text.includes(first.echo.words));
  }
  assert.deepEqual((await call({ ...main, op: 'open' })).state, first);
  await act({ type: 'travel', to: 'street' });
  assert.equal(view.forecast.activities.listen.report.sources.gift, undefined);
  await act(prayer);
  assert.equal(view.state.lives.player.sanity.current, 39);
  assert.equal(view.report.sources.prayer, -1);
  assert.equal(view.report.sources.gift, undefined);
  assert.deepEqual(view.state.echo, first.echo);
  const silence = await call({ ...tell, requestId: 'silent', mode: 'tavern', expectedVersion: view.state.version });
  assert.match(silence.prompt, /没有回应/);
  assert.ok(!silence.prompt.includes(first.echo.words));
});

test('追杀只在本人见闻和模型请求中出现，同地只见惊恐，远处听不到，切换或重述不走时', async t => {
  const { call } = await fixture(t);
  let view = await call({ op: 'open', ...main });
  const act = async (action: object) => {
    view = await call({ ...pour, actionId: 'v' + view.state.version, expectedVersion: view.state.version, action });
    assert.ok(view.result.ok);
  };
  await act({ type: 'travel', to: 'bridge' });
  await act({ type: 'travel', to: 'street' });
  const search = { type: 'segment', activity: 'search' };
  await act(search);
  await act(search);
  await act({ type: 'segment', activity: 'rest' });
  const { version } = view.state;
  assert.equal(view.state.lives.player.sanity.current, 11);
  assert.equal(view.scene.threat.left, 2);
  assert.equal(view.state.pursuits, undefined);
  assert.equal(view.state.lives.witness?.sanity, undefined);
  const observe = (viewer: string) => call({ ...main, op: 'observe', expectedVersion: view.state.version, viewer });
  const night = await observe('night');
  assert.equal(night.threat, null);
  assert.match(night.signs.join(''), /旅人.*惊恐/);
  assert.doesNotMatch(JSON.stringify(night), /湿漉漉|追杀|理智|pursuits/);
  assert.deepEqual((await observe('witness')).signs, []);
  const prompt = async (viewer: string) => (await call({ ...tell, expectedVersion: version,
    mode: 'tavern', viewer, requestId: 'prompt-' + viewer })).prompt;
  assert.match(await prompt('player'), /湿漉漉/);
  const companion = await prompt('night');
  assert.match(companion, /惊恐/);
  assert.doesNotMatch(companion, /湿漉漉|追杀|异象|玩家的话|壶内/);
  assert.doesNotMatch(await prompt('witness'), /惊恐|追杀|湿漉漉|旧街|背包/);
  await call({ ...tell, expectedVersion: version, viewer: 'unknown', requestId: 'missing' }, 400);
  const other = await call({ ...tell, expectedVersion: version, viewer: 'night', requestId: 'night' });
  assert.doesNotMatch(other.page.text, /湿漉漉/);
  assert.match(other.page.text, /惊恐/);
  const local = await call({ ...tell, expectedVersion: version, requestId: 'player' });
  assert.match(local.page.text, /湿漉漉/);
  const reopened = await call({ ...main, op: 'open' });
  assert.deepEqual(reopened.pages, [local.page]);
  assert.deepEqual(reopened.state, view.state);
  assert.equal(reopened.scene.threat.left, 2);
  await act({ type: 'travel', to: 'bridge' });
  assert.match((await observe('witness')).signs.join(''), /惊恐/);
  assert.equal(view.scene.threat.left, 2);
});

test('按可见足迹追踪并记名，服务只收现场编号，重述、停表与分支不泄露夜王身份或猎场底账',async t=>{
  const {call}=await fixture(t,{seed:'shadows-5'});
  let view=await call({...main,op:'open'}),seq=0;
  const request=(action:object)=>({...main,op:'act',expectedVersion:view.state.version,actionId:'hoof'+(++seq),action});
  const act=async (action:object)=>{
    const message=request(action);
    view=await call(message);
    assert.ok(view.result.ok,view.result.reason);
    return message;
  };
  const prompt=async(viewer:string)=>(await call({...tell,mode:'tavern',requestId:'t'+(++seq),
    expectedVersion:view.state.version,viewer})).prompt;
  for(let i=0;i<5;i++) await act({type:'segment',activity:'rest'});
  for(const to of ['bridge','street','arch']) await act({type:'travel',to});
  const hidden=view;
  assert.deepEqual(hidden.scene.tracks,[]);
  assert.equal(hidden.scene.encounter,null);
  assert.doesNotMatch(JSON.stringify(hidden),/灰额|银耳|叠影鹿|nightKing|herd|bornAt|shipped|issued/);
  assert.match(await prompt('night'),/灰额叠影鹿/);
  for(const viewer of ['player','witness']) assert.doesNotMatch(await prompt(viewer),/叠影鹿|灰额|猎队/);
  await act({type:'power',from:'jug',deviceId:'lamp',amount:1});
  assert.deepEqual(view.scene.tracks.map((d:any)=>d.label),['第九拱','白蹄沿阴鹿','灰额叠影鹿']);
  const target=view.scene.tracks[2];
  const track={type:'track',id:target.id};
  const whenDark=await call({...main,op:'fork',atVersion:hidden.state.version,newBranch:'dark'});
  const denied=await call({...request(track),branchId:whenDark.branchId,expectedVersion:whenDark.state.version});
  assert.deepEqual(denied.result,{ok:false,version:hidden.state.version,reason:'out_of_reach'});
  assert.deepEqual(denied.scene,hidden.scene);
  for (const action of [{...track,nightKing:false},{...track,souls:90},{...track,site:'street'},{type:'track'}]) {
    assert.equal((await call(request(action),400)).error,'invalid_action');
  }
  const before=view;
  const sent=await act(track);
  assert.deepEqual((await call(sent)).scene,view.scene);
  assert.equal(view.scene.clock,before.scene.clock);
  assert.equal(view.scene.encounter.id,target.id);
  assert.equal(view.scene.encounter.mark,'灰额');
  assert.doesNotMatch(JSON.stringify(view),/nightKing|bornAt|shipped|issued|talent|银耳/);
  assert.match(view.steps.at(-1).label,/灰额叠影鹿/);
  const text=(await call({...tell,expectedVersion:view.state.version,requestId:'retell'})).page;
  assert.equal(text.requests,0);
  assert.match(text.text,/灰额叠影鹿/);
  assert.match(await prompt('player'),/灰额叠影鹿/);
  assert.doesNotMatch(await prompt('witness'),/灰额|叠影鹿|猎队/);
  await act({type:'encounter',move:'engage'});
  const rejected=await call(request({type:'track',id:'ninth-arch'}));
  assert.equal(rejected.result.reason,'in_encounter');
  assert.deepEqual(rejected.scene,view.scene);
  await act({type:'encounter',move:'leave'});
  await act({type:'track',id:'ninth-arch'});
  assert.match(view.steps.at(-1).label,/第九拱/);
  assert.match(view.steps.find((step:any)=>step.actionId===sent.actionId).label,/灰额叠影鹿/);
  const other=await call({...main,op:'fork',newBranch:'other-trail',atVersion:before.state.version});
  assert.deepEqual(other.scene,before.scene);
  assert.deepEqual(other.pages,[]);
});

test('只在亮着的食堂和内街读猎队交班记录。只记已交份额，六段整重试或玩家进场都不重复入账',async t=>{
  const {call}=await fixture(t,{seed:'midnight'});
  let view=await call({...main,op:'open'}),n=0;
  const act=async(action:object)=>{
    const request={...main,op:'act',expectedVersion:view.state.version,actionId:'shift'+(++n),action};
    view=await call(request);
    assert.ok(view.result.ok);
    return request;
  };
  const rest={type:'segment',activity:'rest'};
  for(let i=0;i<5;i++) await act(rest);
  assert.deepEqual(view.scene.hunt,{until:1,latest:null,shipped:0});
  const fork=await call({...main,op:'fork',newBranch:'away',atVersion:view.state.version});
  const sixth={...main,op:'act',actionId:'duty',expectedVersion:fork.state.version,action:rest,branchId:'away'};
  const remote=await call(sixth);
  assert.deepEqual(remote.scene.hunt,{until:6,latest:{street:1,arch:1},shipped:2});
  assert.equal(remote.state.balances.jug,8);
  assert.deepEqual((await call(sixth)).scene.hunt,remote.scene.hunt);
  for(const to of ['bridge','street','arch']) await act({type:'travel',to});
  assert.equal(view.scene.hunt,null);
  assert.equal(view.scene.clock,'09:00');
  assert.doesNotMatch(JSON.stringify(view),/shipped|issued|herd|nightKing/);
  for(const to of ['street','bridge']) await act({type:'travel',to});
  assert.deepEqual(view.scene.hunt,{until:5,latest:{street:1,arch:0},shipped:1});
  assert.equal(view.state.balances.jug,8);
  await act({type:'travel',to:'kitchen'});
  const day=await act({type:'settleDay',day:1});
  assert.equal(view.state.balances.jug,4);
  const today=view.scene.hunt;
  assert.ok(today.shipped>1);
  assert.deepEqual((await call(day)).scene.hunt,today);
  await act({type:'lamp',on:false});
  for(let i=0;i<24;i++) await act(rest);
  assert.equal(view.scene.here.lit,false);
  assert.equal(view.scene.hunt,null);
});

test('祈愿只给已知线索与自己的代价预估，换信仰、报信和拒绝伪造均不改旁人的见闻',async t=>{
  const {call}=await fixture(t,{seed:'east-vigil'});
  let i=0,view=await call({...main,op:'open'});
  const act=async(action:object)=>{
    const request={...main,op:'act',actionId:'wish'+(++i),expectedVersion:view.state.version,action};
    view=await call(request);
    assert.equal(view.result.ok,true,view.result.reason);
    return request;
  };
  const entries=()=>view.forecast.faith;
  const option=(key:string)=>entries().options[key];
  assert.deepEqual(entries().voices.map((v:any)=>v.id),['listener']);
  assert.doesNotMatch(JSON.stringify(view),/闭港|红钟|nightKing|powers|gatehouse|belfry/);
  assert.deepEqual(option('echo').sources,{prayer:-1});
  assert.equal(option('echo').current,51);
  assert.equal(option('less-listener').reason,'faith_limit');
  assert.equal(option('more-listener').daily,1);
  assert.equal(entries().pending,null);
  assert.deepEqual((await call({...main,op:'open'})),view);
  for (const action of [
    {type:'devote',to:'player',change:1},{type:'devote',to:'listener',change:3},
    {type:'devote',to:'listener',change:1,powers:[]},{type:'pray',rite:'unknown'},
    {type:'pray',rite:'echo',offer:false},{type:'pray',rite:'signal',offer:true,words:' '},
    {type:'pray',rite:'signal',offer:3,words:'信'},{type:'pray',rite:'signal',offer:false,words:'风'.repeat(121)},
    {type:'evidence',clue:'knot',identity:'mortal'},{type:'evidence',clue:'ship'},
    {type:'respond',id:'plea-1',choice:'gift',amount:9},{type:'respond',id:'plea-1',choice:'speak'},
    {type:'respond',id:'plea-1',choice:'decline',words:'别过来'},
    {type:'respond',id:'plea-1',choice:'ask',words:'来\n吧'},
  ]) {
    const result=await call({...main,op:'act',actionId:'bad'+(++i),expectedVersion:0,action},400);
    assert.equal(result.error,'invalid_action');
  }
  assert.deepEqual((await call({...main,op:'open'})),view);
  await act({type:'devote',to:'listener',change:1});
  assert.equal(entries().daily,1);
  assert.match(entries().voices[0].feeling,/私语/);
  assert.deepEqual(option('echo').sources,{prayer:-2});
  await act({type:'travel',to:'bridge'});
  assert.equal(option('gate').stamina,view.forecast.gear.vigor.stamina-1);
  assert.ok(option('chime'));
  await act({type:'evidence',clue:'chime'});
  assert.equal(option('chime'),undefined);
  assert.equal(option('signal').jug,7);
  assert.equal(option('withhold').jug,8);
  await act({type:'travel',to:'street'});
  const signal=await act({type:'pray',rite:'signal',offer:true,words:' 在门前留条缝。 '});
  assert.equal(view.state.balances.jug,7);
  assert.doesNotMatch(JSON.stringify(view.state),/belfry|witness/);
  assert.deepEqual((await call(signal)).state,view.state);
  const tellAt=(viewer:string)=>call({...tell,mode:'tavern',requestId:'read'+(++i),expectedVersion:view.state.version,viewer});
  assert.match((await tellAt('witness')).prompt,/留条缝/);
  assert.doesNotMatch((await tellAt('night')).prompt,/留条缝|私语/);
  await act({type:'travel',to:'camp'});
  assert.ok(option('knot'));
  await act({type:'evidence',clue:'knot'});
  assert.equal(option('knot'),undefined);
  assert.deepEqual(option('veil').sources,{prayer:-1,gift:-2});
  const predicted=option('veil');
  await act({type:'pray',rite:'veil'});
  assert.equal(view.state.lives.player.sanity.current,predicted.current);
  assert.match(entries().effects.join(''),/避目/);
  assert.deepEqual(option('veil').sources,{prayer:-1});
  assert.doesNotMatch(JSON.stringify(view),/nightKing|无岸者|identity|powers/);
  assert.doesNotMatch((await tellAt('witness')).prompt,/闭港|船结|避目|私语/);
  const reread=await call({...tell,expectedVersion:view.state.version});
  assert.match(reread.page.text,/避目/);
  assert.equal(reread.page.requests,0);
  assert.deepEqual((await call({...main,op:'open'})).state,view.state);
  await act({type:'travel',to:'street'});
  const memory=(await tellAt('player')).prompt;
  assert.match(memory,/红钟.*三短一长/);
  assert.match(memory,/闭港圣母.*闭眼船结/);
  assert.match(memory,/避目尚在/);
  assert.doesNotMatch(memory,/nightKing|无岸者|identity|powers|夜王/);
  assert.doesNotMatch((await tellAt('night')).prompt,/闭港|船结|避目|三短一长/);
});

test('掌心七响在地图、日志与当事人的正文留痕。重述不应答，切支不偷听，回答只结算一回',async t=>{
  const {call}=await fixture(t,{seed:'east-vigil'});
  let view=await call({...main,op:'open'}),i=0;
  const act=async(action:object)=>{
    const request={op:'act',...main,action,expectedVersion:view.state.version,actionId:'hand'+(++i)};
    view=await call(request);
    assert.equal(view.result.ok,true,view.result.reason);
    return request;
  };
  const prayer=()=>view.forecast.faith;
  const read=async(viewer:string)=>call({...tell,mode:'tavern',viewer,requestId:'listen'+(++i),expectedVersion:view.state.version});
  const note=async()=>call({...tell,requestId:'memo'+(++i),expectedVersion:view.state.version});
  await act({type:'travel',to:'bridge'});
  await act({type:'evidence',clue:'gate'});
  assert.equal(prayer().deed.ready,false);
  await act({type:'enhance',from:'jug',lifeId:'player',amount:2});
  assert.equal(prayer().deed.ready,true);
  await act({type:'travel',to:'street'});
  const incoming=view;
  const {id}=prayer().pending;
  assert.match(prayer().pending.words,/父亲/);
  assert.equal(prayer().options.gift.jug,3);
  assert.deepEqual(prayer().options.blight.sources,{miracle:-4});
  assert.doesNotMatch(JSON.stringify(prayer().pending),/sender|witness|bridge|place|costs|sanity/);
  assert.match(view.steps.at(-1).label,/掌心.*七下/);
  for (let n=0;n<2;n++) assert.match((await note()).page.text,/父亲/);
  assert.equal((await call({...main,op:'open'})).forecast.faith.pending.id,id);
  assert.doesNotMatch((await read('night')).prompt,/敲了七下|父亲/);
  const words='门外有几个人？';
  await act({type:'respond',id,choice:'ask',words});
  assert.equal(prayer().pending.question,words);
  assert.match(prayer().pending.fragment,/晚了半拍/);
  assert.equal(prayer().options.ask.reason,'already_asked');
  assert.match((await read('witness')).prompt,/门外有几个人/);
  assert.equal((await read('player')).prompt.split(words).length,2);
  await act({type:'travel',to:'camp'});
  const remembered=(await read('player')).prompt;
  assert.match(remembered,/七道浅痕/);
  assert.match(remembered,/门外有几个人.*晚了半拍/s);
  assert.doesNotMatch(remembered,/守卫|witness|东桥内街/);
  assert.doesNotMatch((await read('night')).prompt,/门外有几个人|七道浅痕|晚了半拍/);
  await act({type:'travel',to:'street'});
  const predicted=prayer().options.press;
  const receipt=await act({type:'respond',id,choice:'press'});
  assert.equal(prayer().pending,null);
  assert.equal(view.state.lives.player.sanity.current,predicted.current);
  assert.deepEqual((await call(receipt)).state,view.state);
  assert.match((await read('witness')).prompt,/指骨/);
  assert.doesNotMatch((await read('night')).prompt,/指骨/);
  await act({type:'travel',to:'bridge'});
  assert.equal(view.scene.gate,'press');
  assert.match((await note()).page.text,/指骨/);
  const other=await call({...main,op:'fork',atVersion:incoming.state.version,newBranch:'listener'});
  assert.deepEqual(other.forecast.faith,incoming.forecast.faith);
  assert.doesNotMatch(JSON.stringify(other),/门外有几个人|指骨/);
});
