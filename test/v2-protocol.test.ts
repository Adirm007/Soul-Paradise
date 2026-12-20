import assert from 'node:assert/strict';
import {test} from 'node:test';
import {makeSp,spData,blankStat,project,parseReply,parseConfirm,normalizeOps,renderPrompt,validateStatData,OP_INDEX} from '../src/world/narrative-sync.ts';
import {resolve} from '../src/world/simulation.ts';
import {library} from '../src/world/library.ts';
import {voyageBook} from '../src/world/voyage-book.ts';
import {type WorldOp} from '../src/world/contracts.ts';
import {start,run,view} from './fixtures/v2-world.ts';
import {adoptNotes,emptyNarrative} from '../src/world/narrative-sync.ts';

test('手记续传 · 折回同页、滑动八条窗口、分支新旧页及非法值',()=>{
  const n=emptyNarrative(),origin='开局记忆';
  const text=Array.from({length:12},(_,i)=>'浮标 '+i);
  for(const [i,line] of text.entries()){
    const visible=[origin,...text.slice(0,i+1)].slice(-8);
    adoptNotes(n,visible,i+1,origin);
    adoptNotes(n,visible,i+1,origin);
    assert.equal(n.notes.length,i+1);
    assert.equal(n.notes.at(-1)?.text,line);
  }
  const branch=structuredClone(n);
  adoptNotes(branch,[...text.slice(-7),'换渡船'],14,origin);
  assert.equal(branch.notes.at(-1)?.text,'换渡船');
  assert.deepEqual(n.notes.map(r=>r.text),text);
  assert.deepEqual(n.notes.map(r=>r.rev),text.map((_,i)=>i+1));
  assert.equal(new Set(n.notes.map(r=>r.id)).size,text.length);
  assert.equal(validateStatData({...blankStat(),_notes:[{text:'不能接收对象'}]}).ok,false);
});

test('高风险指令须独立成句。核对、疑问、后接转折和残缺编号不可代替同意',()=>{
  const one=[{id:'cf.4'}],two=[...one,{id:'cf.5'}];
  for(const text of ['确认房契上有谁的签名？','同意？','取消马车预订','就这么办？先等等。','确认 cf.4 这张票贵不贵','同意 cf.4x','算了吧，还是再看看。'])
    assert.equal(parseConfirm(text,one),null,text);
  assert.equal(parseConfirm('确认',two),null);
  assert.equal(parseConfirm('确认 cf.5',one),null);
  assert.deepEqual(parseConfirm('同意。',one),{id:'cf.4',accept:true});
  assert.deepEqual(parseConfirm('  确认 cf.5！',two),{id:'cf.5',accept:true});
  assert.deepEqual(parseConfirm('取消 cf.4',two),{id:'cf.4',accept:false});
});

test('#166 #167 盏和厘、出城、支线课程、续局、手术、购退票与远航的指令兼容；伪造授权无效',()=>{
  const sp=makeSp(spData());
  assert.deepEqual([0,1,10,100,1000,1010,10000].map(v=>sp.money(v)),['0 盏','0.01 盏','0.1 盏','1 盏','10 盏','10.1 盏','100 盏']);
  const ops:WorldOp[]=[
    {op:'gamble',game:'g',zhan:1.23},{op:'gamble',game:'g',action:'stand'},
    {op:'gamble',game:'g',stake:5001},{op:'bet_big',game:'g',amount:5500},
    {op:'sign',kind:'throat',zhan:10,days:4,confirmed:true},{op:'give',who:'p',zhan:51,confirmed:true},
    {op:'give',who:'p',amount:6000,confirmed:true},{op:'ticket',line:'rail',to:'mornhall.b.central_station'},
    {op:'ticket',action:'refund',ticket:'ticket.1'},{op:'voyage',voyage:'voyage.ship.3'},
    {op:'surgery',org:'org.gear_guild',action:'limb',target:'right_arm'},{op:'surgery',service:'fac.gear',part:'right_arm'},
    {op:'study',course:'gen.b.new.course.local',action:'attend'},{op:'city',action:'visit',settlement:'gen.s.abc'},
    {op:'city',action:'cross',gate:'alden.gate.0'},{op:'cast',tier:3,spell:'spell.wall'},
    {op:'act',id:'act.1',stake:5900,confirmed:true}
  ];
  const result=normalizeOps(ops,{pools:{people:['p'],games:['g'],lines:['rail']},rev:1,stage:['city'],
    acts:[{id:'act.1',label:'开局',op:{op:'gamble',game:'g',stake:100},fields:{stake:'押金厘'}}]});
  assert.deepEqual(result.verdicts,[]);
  assert.equal(result.accepted.length,ops.length);
  const clean=result.accepted.map(x=>x.op);
  assert.equal(clean[0]!.amount,123);assert.equal(clean[4]!.amount,1000);
  assert.equal(clean[5]!.amount,5100);assert.equal(clean[15]!.tier,3);
  assert.equal(clean[8]!.ticket,'ticket.1');
  assert.equal(clean[10]!.target,'right_arm');
  assert.equal(clean[11]!.service,'fac.gear');
  assert.ok(!clean.some(x=>'confirmed' in x));
  for(const index of [2,3,4,5,6,9,10,11,16])assert.equal(result.accepted[index]!.tier,2,String(index));
  assert.ok(result.accepted.every(x=>OP_INDEX.has(x.op.op)));
});

test('#166 多域投影空表不覆盖已有消息、门牌知识、夜王、案卷和资产；未鉴定仿品不暴露底账',()=>{
  const first=blankStat();
  const relic={id:'relic.crack_whistle',usedToday:false,appraised:false,fake:true,provenance:'封存来源'};
  first.pack.relics=[relic,{...relic,id:'relic.late_clock',appraised:true}];
  first.where.loreUids=[1,7];
  first.world.news=[{city:'alden',press:'press.wheat_morning',title:'招人',day:'7',arrives:'6:00'}];
  first.world.secrets=['一张收据'];
  first.world.nightKings=[{id:'night.1',known:true,lastOmen:'回头'}];
  first.assets.homes=[{id:'home.1',mods:[],tenure:'buy'}];
  first.assets.bills=[{id:'bill.1',zhan:2500,payableAt:'ashport',issuer:'alden'}];
  first.quests=[{id:'q.1',title:'灯油',stage:'寻访',next:'城门'}];
  first.hooks=[{id:'h.1',kind:'deed',text:'线索',must:true}];
  const other=blankStat();
  const stat=project({mode:'linked',base:2,rev:3,partials:[first,{hooks:[],world:other.world,quests:[],
    assets:other.assets,where:{loreUids:[]},time:{tick:49},pack:{zhan:1000.3}}]});
  for(const key of ['assets','quests','hooks','world'] as const)assert.deepEqual(stat[key],first[key]);
  assert.deepEqual(stat.where.loreUids,[1,7]);
  assert.equal(stat.time.tick,1);
  assert.equal(stat.pack.zhan,1000);
  assert.ok(!Object.hasOwn(stat.pack.relics[0]!,'fake'));
  assert.equal(stat.pack.relics[1]!.fake,true);
  assert.doesNotMatch(JSON.stringify(stat),/provenance|封存来源/);
  assert.equal(first.pack.relics[0]!.fake,true);
});

test('#167 确认登船才过日。四域钟齐平、船队实结并入报，拒绝不扣款，不可重放已决确认',()=>{
  const s=start('ashport');
  const ship=voyageBook(s.v2)[0]!;
  const op={op:'voyage',voyage:ship.id,confirmed:true};
  const initial=s.v2.tick,money=s.v2.pack.zhan;
  run(s,op,false);
  const pending=view(s).pending[0]!;
  assert.equal(s.v2.tick,initial);
  assert.equal(voyageBook(s.v2)[0]!.status,'open');
  assert.ok(!Object.hasOwn(pending.op,'confirmed'));
  const cancel=resolve(s,{type:'world_confirm',id:pending.id,accept:false},library);
  assert.ok(cancel.turn && !view(s).pending.length);
  assert.equal(s.v2.tick,initial);assert.equal(s.v2.pack.zhan,money);
  assert.equal(resolve(s,{type:'world_confirm',id:pending.id,accept:true},library).reason,'unknown_pending');
  // 原生正文允许按航线订船，落到同一班仍开放的航次。
  run(s,{op:'voyage',line:ship.line,to:ship.to});
  const v=s.v2;
  assert.ok(v.tick>initial+48);
  for(const tick of [v.tick,v.sanity?.tick,v.press?.tick,v.transport?.tick,v.needs?.tick,v.cities?.tick])assert.equal(tick,ship.due);
  assert.ok(['returned','lost'].includes(voyageBook(v)[0]!.status));
  assert.ok(JSON.stringify(v.press?.issues).includes(ship.name));
  assert.ok(view(s).hooks.some(h=>h.kind==='confirmed'));
  assert.ok(validateStatData(view(s)).ok);
});

test('自由正文只消费末段指令。非法提案独立拒绝，未串改其他项。当前地图消息保留至下一段正文',()=>{
  const s=start();
  run(s,{op:'move',to:'alden.b.lamp_chandler'});
  const stat=view(s);
  assert.ok(stat._map?.length);
  const text='斜阳把她的肩膀染成一片金黄。她拨开雨水，把数过两遍的十盏魂放在灯油旁。';
  const ops=[{op:'note',text:'在灯匠家等雨停。'},{op:'move',to:'yoimi.b.tram_line'},
    {op:'buy',item:'itm.oil',n:1},{op:'give',who:'npc.missing',zhan:100,confirmed:true},{op:'invent',zhan:1e5}];
  const page=parseReply(text+'\n<world_ops>[{"op":"bad"}]</world_ops>\n<world_ops>'+JSON.stringify(ops)+'</world_ops>');
  assert.equal(page.prose,text);assert.deepEqual(page.ops,ops);assert.deepEqual(page.issues,['multiple']);
  const result=resolve(s,{type:'world_reply',prose:page.prose,ops:page.ops,issues:page.issues,found:true,textHash:'a',opsHash:'b'},library);
  assert.ok(result.turn);
  const after=view(s);
  assert.ok(!after._map?.length);
  assert.equal(after.where.building,stat.where.building);
  assert.equal(after.pack.items.find(i=>i.id==='itm.oil')!.n,2);
  assert.ok(after.pack.zhan<stat.pack.zhan);
  assert.ok(after._notes?.includes('在灯匠家等雨停。'));
  assert.equal(after.pending.length,0);
  for(const op of ['give','invent','move'])assert.ok(after.verdict.some(x=>x.op===op&&!x.ok));
  const prompt=renderPrompt(after,{mode:'linked'});
  assert.match(prompt,/<world_ops>/);
  assert.match(prompt,/<\/world_ops>/);
});
