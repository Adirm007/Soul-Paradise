import assert from 'node:assert/strict';
import {test} from 'node:test';
import {previewGuest} from '../src/guest-files.ts';
import {card} from '../src/world/card.ts';
import {WorldGame} from '../src/world/game.ts';
import {projectCityScene} from '../src/world/cities/index.ts';
import {library} from '../src/world/library.ts';
import {s3Menu} from '../src/world/life-sim.ts';
import {hashText,makeSp,narrativeOf,renderSegments,spData,SP_SEGMENTS,STAT_LIMIT_BYTES,type LinkedStat} from '../src/world/narrative-sync.ts';
import {exportStatData,resolve,worldActs} from '../src/world/simulation.ts';
import {attachRoom,firstSpace,roomAccess,spatial,walk} from '../src/world/space.ts';
import {validSpace} from '../src/world/scene-space.ts';
import {reg,run,start} from './fixtures/v2-world.ts';
import {counter,lives,operate,place,refused,settled} from './fixtures/v2-life.ts';
import type {WorldOp} from '../src/world/contracts.ts';
import {conversation,journey,prose,solo} from './fixtures/world-journey.ts';
import {WorldGame as GeneratedGame} from './fixtures/generated.ts';

// 只替换聊天宿主、楼层读写与本地传输。取成卡的 DATA、解析器、精简引擎及完整 ingestMessage。
function receive(text:string,linked?:WorldGame,previous?:LinkedStat){
  const script=card.data.extensions.tavern_helper.scripts[0]!.content;
  const part=(from:string,to:string)=>{
    const i=script.indexOf(from),j=script.indexOf(to,i+from.length);
    assert.ok(i>=0&&j>i,from);
    return script.slice(i,j);
  };
  const code=[
    part('const DATA =','const doc ='),part('async function digest(','const save ='),
    part('const OPS_BLOCK=','function parseConfirm('),part('const mini=','let current=null'),
    part('async function ingestMessage(','async function onSwiped('),
    `const chatKey='隔离聊天',bound=chatKey,chat=()=>bound,channel=null,mark=()=>null;
    let mode=link?'linked':'tavern',stamp,stat;
    const history=()=>[{message_id:1,swipe_id:0,role:'assistant',swipes:[text]}];
    const baseFor=()=>({rev:previous?._rev??0,stat:previous??mini.blank()});
    const setMark=(_id,_swipe,data)=>{stamp=data;},writeStat=s=>{stat=s;};
    return ingestMessage(1).then(()=>({stat,stamp}));`
  ].join('\n');
  const send=linked?(_op:string,input:Record<string,unknown>)=>linked.syncNarrativeOps(input):null;
  return new Function('text','link','previous',code)(text,send,previous) as Promise<{
    stat:LinkedStat;stamp:{textHash:string;mode:string;rev:number}
  }>;
}

const begin={op:'begin',city:'blackwell',race:'race.human'};
const longText='每一扇窗都有一盏灯。'.repeat(1300)+'最后只剩下三盏。';
class LedgerGame extends WorldGame {
  lastReply(ref:typeof solo){
    const action=this.ledger.history(ref).at(-1)?.action;
    assert.ok(action?.type==='world_reply');
    return action;
  }
}

test('R9-3 纯酒馆在雾桥开局，进城后的实际提示分段可见全部七门课',async()=>{
  const {stat,stamp}=await receive(prose('一辆马车驶入桥市。',begin));
  assert.equal(stamp.mode,'tavern');
  assert.equal(stat.where.city,begin.city);
  const ids=[...reg.courses.values()].filter(c=>c.city===begin.city).map(c=>c.id).sort();
  assert.equal(ids.length,7);
  assert.deepEqual(stat._ids?.courses?.toSorted(),ids);
  const scene=renderSegments(stat,{mode:'tavern'}).find(s=>s.key==='scene');
  assert.ok(scene);
  for(const id of ids)assert.ok(scene.text.includes(id),id);
});

test('R7 军械铺的完整可购清单在 24 KiB 镜像内仍有名称，含动作摘要以外的弹药',()=>{
  const s=start('alden',{race:'race.dwarf'});
  run(s,{op:'move',to:'alden.b.gate_armory'});
  const acts=worldActs(s.v2,library),stat=exportStatData(s,library);
  const stock=acts.filter(a=>a.op?.op==='buy').map(a=>String(a.op!.item));
  assert.ok(stock.includes('wpn.double')&&stock.includes('amm.lead'));
  assert.ok(stock.length>(stat._acts??[]).filter(a=>a.op?.op==='buy').length);
  assert.ok(Buffer.byteLength(JSON.stringify(stat))<=STAT_LIMIT_BYTES);
  for(const id of stock){
    const def=reg.weapons.get(id)??reg.ammo.get(id)??reg.armor.get(id)??reg.items.get(id);
    assert.ok(def&&stat._ids?.goods?.includes(id),id);
    assert.equal(stat._names?.[id],def.name,id);
  }
});

test('R9-4 同一人先升后降，逐条按上界结算，不能合并或丢第二条',()=>{
  const s=start();
  run(s,{op:'npc',id:'new',name:'安迪',role:'摄影师',attitude:3});
  const who=Object.values(narrativeOf(s.v2).npcs).find(p=>p.name==='安迪')!.id;
  const ops=[1,-1].map(delta=>({op:'attitude',who,delta}));
  const result=resolve(s,{type:'world_reply',prose:'她先道谢，听到价钱又皱起了眉。',ops,found:true,issues:[],textHash:'a',opsHash:'b'},library);
  assert.ok(result.turn,result.reason);
  assert.deepEqual(s.v2.receipt?.verdicts.map(v=>[v.op,v.ok]),[['attitude',true],['attitude',true]]);
  assert.equal(narrativeOf(s.v2).npcs[who]!.attitude,2);
});

test('R9-6/8 独立入口完整保留三千字输入和超一万二千五百字正文，重读账本与页面相同',async t=>{
  const g=new LedgerGame(':memory:',{seed:'灯光'});
  t.after(()=>g.close());
  const words='雨'.repeat(2996)+'回到桥边';
  assert.equal(words.length,3000);
  assert.ok(longText.length>12500);
  const {prompt,page}=await conversation(g)(prose(longText,begin),words);
  assert.ok(prompt.includes(words));
  assert.equal(page.words,words);
  assert.equal(page.text,longText);
  assert.equal(g.open(solo).pages.at(-1)?.text,longText);
  assert.equal(g.lastReply(solo).prose,longText);
});

test('R9-8 长正文末尾的金额能触发纯酒馆核账，整楼哈希及连接 SQLite 后的正文均无截断',async t=>{
  const text=prose(longText,begin);
  const {stat,stamp}=await receive(text);
  assert.equal(stamp.mode,'tavern');
  assert.equal(stamp.textHash,hashText(text));
  assert.equal(stat._rev,1);
  assert.ok(stat.verdict.some(v=>!v.ok&&v.op==='note'&&v.why?.includes('钱款')));
  const g=new LedgerGame(':memory:',{seed:'桥下'});
  t.after(()=>g.close());
  const linked=await receive(text,g);
  assert.equal(linked.stamp.mode,'linked');
  const ref=g.rollbackToAnchor('隔离聊天',linked.stamp.rev);
  const action=g.lastReply(ref);
  assert.equal(action.prose,longText);
  assert.equal(action.textHash,stamp.textHash);
});

test('R9-7 五张来客卡同时随行，完整设定和长性格均进入提示',async t=>{
  const g=new GeneratedGame(':memory:',{seed:'五人同行'});
  t.after(()=>g.close());
  const {read,send}=journey(g);
  const profiles=['安妮','芙蕾','诺拉','梅尔','伊芙'].map(name=>({
    name,description:'雪'.repeat(1998)+name,personality:name+'喜欢看雨。'.repeat(180)
  }));
  for(const [i,data] of profiles.entries()){
    const file=Buffer.from(JSON.stringify({spec:'chara_card_v2',spec_version:'2.0',data})).toString('base64');
    const {source,profile}=previewGuest({file});
    const out=await g.handle({...solo,op:'guestSave',mode:'create',actionId:'visitor-'+i,
      expectedVersion:read().state.version,source,profile});
    assert.partialDeepStrictEqual(out,{result:{ok:true}});
    const guest=read().scene.party.find(p=>p.guest&&!p.joined)!;
    send({type:'choose',id:'people/join/'+guest.id});
  }
  assert.equal(read().scene.party.filter(p=>p.joined&&p.guest&&p.sight).length,5);
  const {prompt}=await conversation(g).inspect('大家都聊聊沿途的见闻吧。');
  for(const p of profiles){
    assert.equal(p.description.length,2000);
    assert.ok(prompt.includes(p.description)&&prompt.includes(p.personality),p.name);
  }
});

test('R9-9 从金叶咖啡馆登梯上夹层，交谈耗时、面包入包扣款，结算后仍在楼上',()=>{
  const s=start();
  run(s,{op:'move',to:'alden.b.goldleaf_cafe'});
  run(s,{op:'city',action:'stairs',floor:1});
  const floor=()=>projectCityScene(s.v2,reg)!.floor;
  assert.equal(floor(),1);
  run(s,{op:'npc',id:'new',name:'维拉',role:'侍应'});
  const who=Object.values(narrativeOf(s.v2).npcs).find(p=>p.name==='维拉')!.id;
  const tick=s.v2.tick;
  run(s,{op:'talk',who,topic:'今天的面包'});
  assert.equal(s.v2.tick,tick+1);
  assert.equal(floor(),1);
  const item='itm.bread',count=()=>s.v2.pack.items.find(i=>i.id===item)?.n??0;
  const n=count(),cash=s.v2.pack.zhan;
  run(s,{op:'buy',item,n:1});
  assert.equal(count(),n+1);
  assert.ok(s.v2.pack.zhan<cash);
  assert.equal(floor(),1);
});

test('R9-10 同楼逐间打通至十二间，每间净空、连通与原路返回都有效',()=>{
  let space=firstSpace('走廊','门厅','timber');
  const step=(id:string)=>{
    const exit=spatial(space,true).connections.find(c=>c.toDeck===id);
    assert.ok(exit,id);
    assert.ok(walk(space,exit.to,true));
    assert.equal(spatial(space,true).deck?.id,id);
  };
  for(let i=1;i<=11;i++){
    const id='room'+i,from=space.decks.at(-1)!.id;
    assert.ok(roomAccess(space,true).ways.includes('east'),from);
    const next=attachRoom(space,'长廊'+i,{id,from,style:'stone',name:'课室'+i,way:'east'},validSpace);
    assert.ok(next,id);
    space=next;
    step(id);
  }
  assert.equal(space.decks.length,12);
  for(const d of space.decks.slice(0,-1).reverse())step(d.id);
  assert.ok(validSpace(space));
});

test('R9-11 异地议价仍须先看房。同城公证所显示房号、报价，按菜单实际结算并可签约',()=>{
  const home='alden.p.bread_rowhouse',initial=lives();
  const bid={op:'home',action:'offer',home,amount:1};
  assert.match(refused(counter(initial,'notary'),bid),/先到现场看房/);
  const seen=operate(place(initial,home),{op:'home',action:'view',home,tenure:'buy'});
  const desk=counter(seen,'notary');
  assert.notEqual(desk.where.building,home);
  const option=s3Menu(desk,reg).find(m=>m.op.action==='offer'&&m.op.home===home);
  assert.ok(option&&option.label.includes('议价'));
  assert.deepEqual(option.op,{...bid,amount:seen.housing.offers[home]!.quote});
  const accepted=operate(desk,option.op);
  assert.equal(accepted.housing.offers[home]!.accepted,true);
  assert.ok(s3Menu(accepted,reg).some(m=>m.op.op==='buy_home'&&m.op.home===home));
});

// 使用正文入口保留当轮否决的回执，不能让地图快捷操作代为确认。
function replyOp(s:ReturnType<typeof start>,text:string,op:WorldOp){
  const result=resolve(s,{type:'world_reply',prose:text,ops:[op],found:true,issues:[],
    textHash:hashText(text),opsHash:hashText(JSON.stringify([op]))},library);
  assert.ok(result.turn,result.reason);
  const verdict=s.v2.receipt?.verdicts.find(v=>v.op===op.op);
  assert.ok(verdict,JSON.stringify(s.v2.receipt));
  return verdict;
}

const property='alden.p.bread_rowhouse';
const purchase={op:'buy_home',property,plan:'cash'};
const alden={...begin,city:'alden'};

test('R11 串联过户先议价，再发一张确认单，确认时按议定价扣款并登记产权',()=>{
  const s=start(),housing=()=>settled(s.v2).housing;
  s.v2.pack.zhan=500000;
  run(s,{op:'move',to:property});
  run(s,{op:'home',action:'view',home:property,tenure:'buy'});
  run(s,{op:'move',to:'alden.b.notary_house'});
  assert.equal(s.v2.where.building,'alden.b.notary_house');
  const cash=s.v2.pack.zhan;
  assert.equal(housing().offers[property]?.accepted,false);
  const denied=replyOp(s,'我请公证员办理过户。',purchase);
  assert.equal(denied.ok,false);
  assert.match(denied.why??'',/需先议定价格/);
  assert.deepEqual(exportStatData(s,library).pending,[]);
  assert.equal(housing().homes[property],undefined);
  assert.equal(s.v2.pack.zhan,cash);
  run(s,{op:'home',action:'offer',home:property,amount:housing().offers[property]!.quote});
  const offer=housing().offers[property]!;
  assert.ok(offer.accepted&&offer.quote>0);
  const accepted=replyOp(s,'屋主点了头，我重新递交契据。',purchase);
  assert.equal(accepted.ok,true,accepted.why);
  const pending=exportStatData(s,library).pending;
  assert.equal(pending.length,1);
  const id=pending[0]!.id;
  assert.match(id,/^cf\.\d+$/);
  assert.equal(pending[0]!.op.property,property);
  assert.equal(s.v2.pack.zhan,cash);
  assert.equal(housing().homes[property],undefined);
  const result=resolve(s,{type:'world_confirm',id,accept:true},library);
  assert.ok(result.turn,result.reason);
  assert.equal(s.v2.pack.zhan,cash-offer.quote);
  assert.equal(housing().homes[property]?.tenure,'buy');
  const stat=exportStatData(s,library);
  assert.equal(stat.assets.homes.find(h=>h.id===property)?.tenure,'buy');
  assert.deepEqual(stat.pending,[]);
});

test('R11 纯酒馆余额不足买房、在城内插灯均当轮否决，无待办也无扣款',async()=>{
  const initial=await receive(prose('抵达奥尔登。',alden));
  for(const [op,reason] of [[purchase,/封盏不足/],[{op:'plant'},/城外野地/]] as const){
    const {stat,stamp}=await receive(prose('抵达奥尔登后，我提出了请求。',alden,op));
    assert.equal(stamp.mode,'tavern');
    assert.equal(stat.where.city,alden.city);
    const verdict=stat.verdict.find(v=>v.op===op.op);
    assert.equal(verdict?.ok,false);
    assert.match(verdict?.why??'',reason);
    assert.deepEqual(stat.pending,[]);
    assert.deepEqual(stat.assets.homes,[]);
    assert.equal(stat.pack.zhan,initial.stat.pack.zhan);
  }
});

const baker={op:'npc',id:'new',name:'琳娜',role:'面包师',race:'人类'};
const porter={op:'npc',id:'new',name:'托林',role:'脚夫',race:'兽人'};
const bread={op:'buy',item:'面包',count:2};

test('R13 串联按中文登记人类、兽人，传闻保留自由来源并将现场人名转为编号',()=>{
  const s=start();
  for(const [op,race] of [[baker,'race.human'],[porter,'race.beastfolk']] as const){
    const verdict=replyOp(s,op.name+'走了过来。',op);
    assert.ok(verdict.ok,verdict.why);
    assert.equal(Object.values(narrativeOf(s.v2).npcs).find(p=>p.name===op.name)?.race,race);
  }
  const who=exportStatData(s,library).present.find(p=>p.name===porter.name);
  assert.ok(who);
  for(const [source,expected] of [['佐伯','佐伯'],[porter.name,who.id]] as const){
    const rumor={op:'rumor',about:'东岬巡夜人',source,text:source+'说巡夜人昨夜换了岗。'};
    const verdict=replyOp(s,rumor.text,rumor);
    assert.ok(verdict.ok,verdict.why);
    assert.partialDeepStrictEqual(narrativeOf(s.v2).rumors.at(-1),{
      text:rumor.text,about:rumor.about,source:expected
    });
  }
});

test('R13 串联金叶咖啡馆按面包和 count 结算，与编号和 n 的实际扣款、入包一致',()=>{
  const s=start();
  run(s,{op:'move',to:'alden.b.goldleaf_cafe'});
  const control=structuredClone(s),cash=s.v2.pack.zhan;
  const n=()=>s.v2.pack.items.find(i=>i.id==='itm.bread')?.n??0;
  const before=n();
  run(control,{op:'buy',item:'itm.bread',n:2});
  const verdict=replyOp(s,'我要两份面包。',bread);
  assert.ok(verdict.ok,verdict.why);
  assert.equal(n(),before+2);
  assert.ok(s.v2.pack.zhan<cash);
  assert.equal(s.v2.pack.zhan,control.v2.pack.zhan);
});

test('R13 串联现场两人重名时否决态度变更并提示改用编号，两人的账均不动',()=>{
  const s=start();
  for(const role of ['面包师','学徒'])run(s,{...baker,role,attitude:0});
  const people=exportStatData(s,library).present.filter(p=>p.name===baker.name);
  assert.equal(new Set(people.map(p=>p.id)).size,2);
  const verdict=replyOp(s,'琳娜笑了。',{op:'attitude',who:baker.name,delta:1});
  assert.equal(verdict.ok,false);
  assert.match(verdict.why??'',/重名.*编号/);
  for(const p of people)assert.equal(narrativeOf(s.v2).npcs[p.id]!.attitude,0);
});

test('R13 纯酒馆中文种族与面包 count 入账，和编号购买两份的账目一致',async()=>{
  const {stamp,stat}=await receive(prose('琳娜交给我两份面包。',alden,baker,porter,bread));
  assert.equal(stamp.mode,'tavern');
  assert.equal(stat.present.find(p=>p.name===baker.name)?.race,'race.human');
  assert.equal(stat.present.find(p=>p.name===porter.name)?.race,'race.beastfolk');
  assert.equal(stat.verdict.find(v=>v.op==='buy')?.ok,true);
  assert.equal(stat.pack.items.find(i=>i.id==='itm.bread')?.n,2);
  const initial=await receive(prose('抵达奥尔登。',alden));
  const control=await receive(prose('取走两份面包。',alden,{op:'buy',item:'itm.bread',n:2}));
  assert.ok(stat.pack.zhan<initial.stat.pack.zhan);
  assert.equal(stat.pack.zhan,control.stat.pack.zhan);
});

test('R13 纯酒馆现场两人重名时提示改用编号，不猜测态度变更对象',async()=>{
  const {stat}=await receive(prose('两位同名的面包师和学徒都在柜台旁。',alden,baker,
    {...baker,role:'学徒'},{op:'attitude',who:baker.name,delta:1}));
  const people=stat.present.filter(p=>p.name===baker.name);
  assert.equal(new Set(people.map(p=>p.id)).size,2);
  const verdict=stat.verdict.find(v=>v.op==='attitude');
  assert.equal(verdict?.ok,false);
  assert.match(verdict?.why??'',/重名.*编号/);
  assert.ok(people.every(p=>p.attitude===0));
});

const cast={op:'cast',spell:'spell.wall'};
const extinguish={op:'light',on:false};
const cross={op:'city',action:'cross',gate:'alden.gate.0'};

function checkDarkField(stat:LinkedStat,joined:boolean){
  assert.ok(stat.where.wild);
  assert.equal(stat.where.civic,false);
  assert.ok(['pitch','dark'].includes(stat.where.lit),stat.where.lit);
  assert.equal(stat.pack.lamp.lit,false);
  assert.equal(stat.party.length,joined?1:0);
  assert.equal(stat.where.observed,joined);
}

for(const change of ['leave','join'] as const){
  const leaving=change==='leave';
  const words=leaving?'托林走远后，我尝试折壁。':'托林加入队伍，我尝试折壁。';
  test('R14 串联野外熄灯，同轮 '+change+' 后按新观测状态施法并结算理智',()=>{
    const s=start();
    run(s,{op:'move',to:cross.gate});
    run(s,extinguish);
    run(s,porter);
    const who=exportStatData(s,library).present.find(p=>p.name===porter.name)!.id;
    if(leaving)run(s,{op:'join',who});
    const before=exportStatData(s,library);
    checkDarkField(before,leaving);
    assert.ok((leaving?before.party:before.present).some(p=>p.id===who));
    const sanity=s.v2.pc.sanity.cur,ops=[{op:change,who},cast];
    const result=resolve(s,{type:'world_reply',prose:words,ops,found:true,issues:[],
      textHash:hashText(words),opsHash:hashText(JSON.stringify(ops))},library);
    assert.ok(result.turn,result.reason);
    const rows=s.v2.receipt!.verdicts;
    assert.deepEqual(rows.map(v=>[v.op,v.ok]),[[change,true],['cast',leaving]],JSON.stringify(rows));
    assert.equal(s.v2.where.observed,!leaving);
    assert.deepEqual(s.v2.party.map(p=>p.id),leaving?[]:[who]);
    if(leaving)assert.ok(s.v2.pc.sanity.cur<sanity);
    else {
      assert.match(rows[1]!.why??'',/有人正在直视施法点/);
      assert.equal(s.v2.pc.sanity.cur,sanity);
    }
  });

  test('R14 纯酒馆野外熄灯，同轮 '+change+' 后按新观测状态施法并结算理智',async()=>{
    const field=await receive(prose('出了城门，熄灭提灯。',alden,cross,extinguish));
    checkDarkField(field.stat,false);
    const {stat:met}=await receive(prose('托林走过来。',porter),undefined,field.stat);
    assert.equal(met.present.length,1);
    const who=met.present[0]!.id;
    const before=leaving?(await receive(prose('托林与我同行。',{op:'join',who}),undefined,met)).stat:met;
    // 精简引擎也计入在场目击者。模拟尚未抬头的路人，入队时须按同行者重算。
    if(!leaving){
      before.present[0]!.talkable=false;
      before.where.observed=false;
    }
    checkDarkField(before,leaving);
    const sanity=before.pc.sanity.cur;
    const {stat,stamp}=await receive(prose(words,{op:change,who},cast),undefined,before);
    assert.equal(stamp.mode,'tavern');
    assert.deepEqual(stat.verdict.map(v=>[v.op,v.ok]),[[change,true],['cast',leaving]],JSON.stringify(stat.verdict));
    assert.equal(stat.where.observed,!leaving);
    assert.deepEqual(stat.party.map(p=>p.id),leaving?[]:[who]);
    if(leaving)assert.ok(stat.pc.sanity.cur<sanity);
    else {
      assert.match(stat.verdict[1]!.why??'',/有人看着.*观测/);
      assert.equal(stat.pc.sanity.cur,sanity);
    }
  });
}

test('R15 城内协议完整保留买租顺序、房产字段和赌局续局，预算裁剪不丢行',()=>{
  const stat=exportStatData(start(),library),env={mode:'linked'} as const;
  assert.equal(stat.where.civic,true);
  const protocol=renderSegments(stat,env).find(s=>s.key==='protocol')!;
  const source=SP_SEGMENTS.find(s=>s.key==='protocol')!;
  assert.equal(protocol.text,source.render(stat,makeSp(spData()),env));
  assert.match(protocol.text,/置业\/长租.*move.*view.*tenure:"buy"\|"rent".*offer.*公证所.*buy_home\/rent_home/);
  assert.ok(protocol.text.includes('home{property?,action?,tenure?}'));
  assert.match(protocol.text,/赌局.*续局.*hit\|stand/);
});

const flat='alden.p.brick_flat',flatName='红砖公寓';
for(const byZhan of [false,true]){
  test('R15 中文 property 买房看房后'+(byZhan?'按 zhan 换算厘':'省略 amount 按挂牌价')+'议定',()=>{
    const s=start(),offer=()=>settled(s.v2).housing.offers[flat]!;
    run(s,{op:'move',to:flat});
    const home={op:'home',property:flatName};
    const seen=replyOp(s,'我想买这套公寓。',{...home,action:'view',tenure:'buy'});
    assert.ok(seen.ok,seen.why);
    const listed=offer().quote;
    assert.ok(listed>100);
    assert.equal(offer().tenure,'buy');
    assert.equal(offer().accepted,false);
    const bid=replyOp(s,'我向房主出价。',{...home,action:'offer',...(byZhan?{zhan:(listed-1)/100}:{})});
    assert.ok(bid.ok,bid.why);
    assert.equal(offer().accepted,true);
    assert.equal(offer().quote,byZhan?listed-1:listed);
  });
}

test('R15 公证所未看房即提过户或出价，当轮指出房名和缺失步骤，不生成确认单',()=>{
  const s=start();
  s.v2.pack.zhan=500000;
  run(s,{op:'move',to:'alden.b.notary_house'});
  assert.equal(s.v2.where.building,'alden.b.notary_house');
  for(const op of [{op:'buy_home',property:flatName,plan:'cash'},{op:'home',action:'offer',property:flatName}]){
    const denied=replyOp(s,'我向公证员递交申请。',op);
    assert.equal(denied.ok,false);
    assert.match(denied.why??'',/红砖公寓.*view/);
    if(op.op==='buy_home')assert.match(denied.why??'',/view.*offer/);
    assert.deepEqual(exportStatData(s,library).pending,[]);
    assert.equal(settled(s.v2).housing.offers[flat],undefined);
    assert.equal(settled(s.v2).housing.homes[flat],undefined);
  }
});

for(const outside of [false,true]){
  test('R16 串联同轮'+(outside?'出城':'走进学院')+'再登记护卫，次轮在新现场可见并能同行',()=>{
    const s=start();
    if(outside){
      // 直接 move 到 gate 会自动出城，这里只走到门内街区。
      run(s,{op:'move',to:'alden.d.academy_close'});
      assert.equal(s.v2.where.district,'alden.d.academy_close');
    }
    assert.equal(s.v2.where.city,'alden');
    const words=outside?'我走出城门，遇见护卫科林。':'我走进学院，认识了护卫科林。';
    const move=outside?cross:{op:'move',to:'alden.b.solar_academy'};
    const ops=[move,{op:'npc',id:'new',name:'科林',role:'护卫',race:'人类'}];
    const result=resolve(s,{type:'world_reply',prose:words,ops,found:true,issues:[],
      textHash:hashText(words),opsHash:hashText(JSON.stringify(ops))},library);
    assert.ok(result.turn,result.reason);
    const rows=s.v2.receipt!.verdicts;
    assert.deepEqual(rows.map(v=>[v.op,v.ok]),[[move.op,true],['npc',true]],JSON.stringify(rows));
    const npc=Object.values(narrativeOf(s.v2).npcs).find(p=>p.name==='科林');
    assert.ok(npc);
    const stat=exportStatData(s,library);
    if(outside){
      assert.ok(stat.where.wild);
      assert.match(npc.place??'',/^field\..+/);
      assert.equal(npc.place,stat.where.tags.find(tag=>tag.startsWith('field.')));
    }else{
      assert.equal(stat.where.room,'alden.b.solar_academy.i.main');
      assert.equal(npc.place,stat.where.room);
    }
    assert.ok(stat.present.some(p=>p.id===npc.id&&p.name==='科林'));
    const joined=replyOp(s,'科林答应同行。',{op:'join',who:npc.id});
    assert.equal(joined.ok,true,joined.why);
    assert.ok(exportStatData(s,library).party.some(p=>p.id===npc.id));
  });
}

const shipTicket={op:'ticket',line:'line.ship.ashport_yoimi',action:'buy'};
const railTicket={op:'ticket',line:'line.greyrail.main',action:'buy'};
const ticketMoney=100000;

test('R17 串联宵见分署省略 to 买票，船票指向阿什港并按票价扣款',()=>{
  const s=start('yoimi');
  run(s,{op:'move',to:'yoimi.b.ocean_office'});
  assert.equal(s.v2.where.building,'yoimi.b.ocean_office');
  s.v2.pack.zhan=ticketMoney;
  const bought=replyOp(s,'我在分署买一张邮轮船票。',shipTicket);
  assert.equal(bought.ok,true,bought.why);
  const tickets=s.v2.transport?.tickets as {line:string,from:{place:string},to:{place:string},fare:number}[];
  assert.equal(tickets.length,1);
  const ticket=tickets[0]!;
  assert.equal(ticket.line,shipTicket.line);
  assert.equal(ticket.from.place,'yoimi');
  assert.equal(ticket.to.place,'ashport');
  assert.ok(ticket.fare>0);
  assert.equal(s.v2.pack.zhan,ticketMoney-ticket.fare);
});

test('R17 串联奥尔登灰轨多站省略 to 时明确否决，不出票不扣款',()=>{
  const s=start();
  run(s,{op:'move',to:'alden.b.rail_station'});
  assert.equal(s.v2.where.building,'alden.b.rail_station');
  s.v2.pack.zhan=ticketMoney;
  const denied=replyOp(s,'我想买张灰轨车票。',railTicket);
  assert.equal(denied.ok,false);
  assert.match(denied.why??'',/多个可达站点.*to/);
  assert.deepEqual(s.v2.transport?.tickets,[]);
  assert.equal(s.v2.pack.zhan,ticketMoney);
});

test('R17 城内协议区分跨城车船票和远洋赌局，预算裁剪后仍保留完整提示',()=>{
  const stat=exportStatData(start('yoimi'),library),env={mode:'linked'} as const;
  assert.equal(stat.where.civic,true);
  const protocol=renderSegments(stat,env).find(s=>s.key==='protocol')!;
  const source=SP_SEGMENTS.find(s=>s.key==='protocol')!;
  assert.equal(protocol.text,source.render(stat,makeSp(spData()),env));
  assert.ok(protocol.text.includes('跨城坐车船用 ticket{line,to?}（两端唯一可省to），voyage 为远洋赌局/航次。'));
});

for(const ship of [true,false]){
  test('R17 纯酒馆省略 to '+(ship?'从宵见乘船抵达阿什港':'奥尔登灰轨多站须指定终点，不扣款不换城'),async()=>{
    const city=ship?'yoimi':'alden';
    const {stat:before}=await receive(prose('在城里安顿下来。',{...begin,city}));
    assert.equal(before.where.city,city);
    before.pack.zhan=ticketMoney;
    const {stat,stamp}=await receive(prose('我买一张客票。',ship?shipTicket:railTicket),undefined,before);
    assert.equal(stamp.mode,'tavern');
    const verdict=stat.verdict.find(v=>v.op==='ticket');
    assert.ok(verdict);
    assert.equal(verdict.ok,ship,verdict.why);
    if(ship){
      assert.equal(stat.where.city,'ashport');
      assert.ok(stat.pack.zhan<ticketMoney);
    }else{
      assert.match(verdict.why??'',/多个可达站点.*to/);
      assert.equal(stat.where.city,'alden');
      assert.equal(stat.pack.zhan,ticketMoney);
    }
  });
}
