import assert from 'node:assert/strict';
import { test, type TestContext } from 'node:test';
import { Game } from '../src/game.ts';
import { mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { archiveVersion, checksum } from '../src/archive.ts';
import { restoreSolo } from '../src/saves.ts';
import { previewGuest } from '../src/guest-files.ts';
import { settle, type Action } from '../src/rules.ts';
import { firstLight, hall, read, solo, seed } from './fixtures/first-light.ts';

async function journey(t:TestContext) {
  const game=new Game(':memory:',undefined,'friends');
  t.after(()=>game.close());
  let view=await read(game);
  let seq=0;
  const request=(action:Action)=>({...solo,op:'act',expectedVersion:view.state.version,actionId:'step-'+ ++seq,action});
  const act=async (action:Action,reason?:string)=>{
    const result=await game.handle(request(action));
    assert.ok('result' in result);
    if (reason) assert.deepEqual(result.result,{ok:false,reason,version:view.state.version});
    else assert.ok(result.result.ok,JSON.stringify([result.result,action]));
    view=result;
    return view;
  };
  const bond=(id:string)=>view.bonds.targets.find(p=>p.id===id)!;
  const record=(id:string,change:number,words='我们一起走过大桥。')=>act({type:'bond',move:'record',id,words,change});
  return {game,request,act,bond,record,current:()=>view};
}

test('好感 J · 两位同名桥工分别结缘。首次过线才解锁，重述和再次过线不复制',async t=>{
  const {game,act,bond,record,current}=await journey(t);
  const crew=current().bonds.targets.filter(x=>x.name==='桥工');
  assert.equal(crew.length,2);
  const firstId=crew[0]!.id,secondId=crew[1]!.id;
  assert.notEqual(firstId,secondId);
  assert.notEqual(bond(firstId).mark,bond(secondId).mark);
  for (const id of ['night',firstId,secondId]) {
    await act({type:'bond',move:'start',id,name:'',title:'搭档'});
    assert.equal(bond(id).score,0);
    assert.equal(bond(id).title,'搭档');
  }
  await record(firstId,39);
  assert.deepEqual(bond(firstId).unlocked,[]);
  const first=await record(firstId,1);
  assert.equal(bond(firstId).score,40);
  assert.match(first.steps.at(-1)!.label,/39.*40.*认得来路/s);
  assert.deepEqual(bond(firstId).unlocked,['route']);
  const rise=first.steps.at(-1)!;
  const again=await game.handle({...rise,op:'act'});
  assert.ok('result' in again && again.result.ok);
  assert.deepEqual(again.state,first.state);
  for (const requestId of ['a','b']) {
    const page=await game.handle({...solo,op:'tell',mode:'local',expectedVersion:first.state.version,requestId});
    assert.ok('page' in page && /认得来路/.test(page.page.text));
  }
  await record(firstId,39);
  assert.equal(bond(firstId).score,79);
  const second=await record(firstId,1);
  assert.match(second.steps.at(-1)!.label,/79.*80.*安心一会儿/s);
  await record(firstId,-80,'我们吵了一架。');
  assert.deepEqual(bond(firstId).unlocked,['route','rest']);
  const back=await record(firstId,100);
  assert.doesNotMatch(back.steps.at(-1)!.label,/解锁/);
  assert.equal(bond(firstId).relation,'无可替代');
  assert.deepEqual(bond(firstId).unlocked,['route','rest']);
  for (const id of [secondId,'night']) assert.equal(bond(id).score,0);
  await record('night',80,'我们走了一整夜。');
  assert.equal(bond('night').unlocked.length,2);
  assert.equal(current().scene.clock,'06:00');
  assert.equal(current().party.length,1);
  const save=await game.handle({...solo,op:'export'});
  assert.ok('data' in save && save.version===archiveVersion);
  assert.deepEqual(save.data.snapshots.at(-1)!.state.lives,save.data.snapshots[0]!.state.lives);
});

test('物品、装备、房间和地点都不列入结缘，伪造编号或旧存物指令不能改变新档',async t=>{
  const {act,current,game}=await journey(t);
  const check=async (...ids:string[])=>{
    const before=current().state;
    for (const id of ids) {
      assert.ok(!current().bonds.targets.some(item=>item.id===id),id);
      await act({type:'bond',move:'start',id,name:'',title:''},'invalid_target');
    }
    assert.deepEqual(current().state,before);
    assert.ok(current().bonds.targets.every(b=>b.skills.every(skill=>['route','rest'].includes(skill.key))));
  };
  await check('bag-1','bag-2','bell','jug','lamp','cloth','pot','cake','place-kitchen');
  for (const command of [{move:'meal',store:true},{move:'pocket',item:'cloth'}]) {
    await assert.rejects(game.handle({...solo,op:'act',actionId:'obsolete-'+command.move,expectedVersion:0,
      action:{type:'bond',id:'bag-1',...command}}),/invalid_action/);
  }
  assert.deepEqual((await read(game)).state,current().state);
  await act({type:'power',deviceId:'lamp',from:'jug',amount:1});
  await act({type:'travel',to:'cellar'});
  assert.ok(current().scene.layout);
  await check('cellar-chest','cellar-counter');
  await act({type:'travel',to:'kitchen'});
  await act({type:'travel',to:'bridge'});
  await check('bridge-bowl','gate','stall');
  await act({type:'travel',to:'street'});
  await check('street-fixture');
  await act({type:'travel',to:'camp'});
  await check('mailbox','wick','fire');
});

test('来往人物、遇见的生物和手写人物按编号结缘。改名和同名不影响彼此',async t=>{
  const {game,act,bond,record,current,request}=await journey(t);
  const start=(id:string)=>act({type:'bond',move:'start',id,name:'',title:''});
  assert.ok(!bond('well-keeper'));
  await act({type:'power',deviceId:'lamp',from:'jug',amount:1});
  await act({type:'travel',to:'bridge'});
  await start('witness');
  await act({type:'bond',move:'edit',id:'witness',name:'米拉',title:'搭档'});
  await record('witness',50,'我帮她捡起钥匙。');
  await act({type:'travel',to:'hall'});
  assert.equal(bond('witness').score,50);
  assert.equal(bond('witness').name,'米拉');
  assert.equal(bond('witness').title,'搭档');
  await act({type:'travel',to:'bridge'});
  await act({type:'travel',to:'street'});
  await start('east-deer');
  await act({type:'encounter',move:'engage'});
  await act({type:'bond',move:'record',id:'east-deer',words:'看向它',change:2},'in_encounter');
  for(let i=0;i<2;i++) await act({type:'encounter',move:'pulse'});
  await record('east-deer',20,'我把花放在蹄印上。');
  assert.equal(bond('east-deer').relation,'熟悉');
  const id='memory-'+crypto.randomUUID();
  await act({type:'bond',move:'remember',id,name:'米拉',title:'旅伴'});
  await record(id,40,'我认得这个方向。');
  assert.equal(bond(id).score,40);
  assert.equal(bond('witness').score,50);
  const before=current().state;
  await act({type:'bond',move:'start',id:'witness',name:'替换',title:''},'unchanged');
  await act({type:'bond',move:'record',id,words:'回忆',change:61},'bond_range');
  await act({type:'bond',move:'record',id,words:'回忆',change:-41},'bond_range');
  for(const input of [{change:0.5},{change:101},{words:' '},{words:'断\n行'},{score:90},{unlocked:['meal']}]) {
    const r=request({type:'bond',move:'record',id,words:'回忆',change:1});
    await assert.rejects(game.handle({...r,action:{...r.action,...input}}),/invalid_action/);
  }
  assert.deepEqual((await read(game)).state,before);
});

test('桥头守卫的羁绊能按走过的路指回原地，回忆只补旅人这一段的休整，不叠加也不免永夜',async t=>{
  const {act,bond,record,current}=await journey(t);
  await act({type:'travel',to:'bridge'});
  await act({type:'bond',move:'start',id:'witness',name:'',title:''});
  await record('witness',40,'第一次在桥边见到他。');
  assert.deepEqual(bond('witness').route,[]);
  await act({type:'travel',to:'street'});
  await act({type:'travel',to:'camp'});
  assert.deepEqual(bond('witness').route?.map(p=>p.id),['street','bridge']);
  await act({type:'segment',activity:'rest',memory:'witness'},'bond_locked');
  await record('witness',40,'我还记得当时的太阳。');
  await record('witness',-80,'我们在桥边告别。');
  await act({type:'segment',activity:'rest',memory:'bag-1'},'bond_locked');
  const now=current();
  assert.equal(now.scene.clock,'06:30');
  assert.equal(now.forecast.activities.memory?.after?.current,now.forecast.activities.rest.after!.current!+2);
  const rest=await act({type:'segment',activity:'rest',memory:'witness'});
  assert.deepEqual(rest.report,now.forecast.activities.memory?.report);
  assert.equal(rest.report?.sources.memory,2);
  assert.equal(rest.report?.capChange,-2);
  assert.equal(rest.scene.clock,'07:00');
  assert.match(rest.steps.at(-1)!.label,/桥头守卫/);
  await act({type:'segment',activity:'rest'});
  assert.ok(!current().report!.sources.memory);
});

test('一件事的多页建议只确认一次。目标、范围和身份由本地核对，旁人的页不包含这段互动',async t=>{
  const {game,act,bond,record,current}=await journey(t);
  const id='night';
  await act({type:'bond',move:'start',id,name:'夜生同行者',title:'老搭档'});
  await record(id,39,'我们刚坐下来。');
  const shared=await act({type:'bond',move:'share',id,words:'我拿袖口擦净了他的脸。'});
  const expectedVersion=shared.state.version;
  const model=async (requestId:string,answer:unknown)=>{
    const req={...solo,op:'tell',requestId,mode:'tavern',expectedVersion};
    const prompt=await game.handle(req);
    assert.ok('prompt' in prompt);
    assert.match(prompt.prompt,/袖口擦净了他的脸/);
    assert.match(prompt.prompt,/老搭档/);
    assert.match(prompt.prompt,/好感.*39/);
    assert.match(prompt.prompt,/night/);
    assert.doesNotMatch(prompt.prompt,/只写叙述或对白/);
    assert.match(prompt.prompt,/JSON.*change/);
    assert.doesNotMatch(prompt.prompt,/购物袋|私密|夜王/);
    const result=await game.handle({...req,op:'finish',text:JSON.stringify(answer)});
    assert.ok('page' in result);
    assert.deepEqual(await game.handle(req),result);
    return result.page;
  };
  const wrong={id:'witness',text:'他揉了揉眼睛。',change:50};
  const text='他笑了一声。';
  const names:[string,string]=['回家的钟声','听一会儿'];
  assert.equal((await model('wrong',wrong)).suggestion,undefined);
  assert.equal((await model('large',{id,text,change:62})).suggestion,undefined);
  assert.equal((await model('extra',{id,text,change:10,unlock:'meal'})).suggestion,undefined);
  const one=await model('one',{id,text,change:1,names});
  assert.equal(one.text,text);
  assert.deepEqual(one.suggestion,{id,change:1,names});
  const two=await model('two',{id,text,change:3});
  const viewer=await game.handle({...solo,op:'tell',mode:'tavern',expectedVersion,viewer:'witness',requestId:'sight'});
  assert.ok('prompt' in viewer);
  assert.doesNotMatch(viewer.prompt,/袖口|老搭档|好感|night/);
  const unchanged=await read(game);
  assert.deepEqual(unchanged.bonds,shared.bonds);
  assert.equal(unchanged.pages.length,5);
  await act({type:'bond',move:'accept',id:'witness',change:1},'no_moment');
  const applied=await act({type:'bond',move:'accept',...one.suggestion!});
  assert.equal(bond(id).score,40);
  assert.equal(bond(id).skills[0]!.name,names[0]);
  assert.equal(bond(id).skills[0]!.key,'route');
  assert.match(applied.steps.at(-1)!.label,/解锁.*回家的钟声/);
  await act({type:'bond',move:'accept',...two.suggestion!},'no_moment');
  const stale=await game.handle({...solo,op:'act',actionId:'late',expectedVersion,action:{type:'bond',move:'accept',...two.suggestion!}});
  assert.ok('result' in stale && !stale.result.ok && stale.result.reason==='stale_version');
  assert.equal(current().bonds.moment,null);
  assert.deepEqual(bond(id).unlocked,['route']);
});

test('结缘跨支迁档 · 改名、删除与重逢仍按原编号。验档拒绝假好感、擅加物品、冒领技能和篡改建议',async t=>{
  const {game}=await journey(t);
  const {source,profile}=previewGuest({draft:{name:'米拉'}});
  const created=await game.handle({...solo,op:'guestSave',mode:'create',expectedVersion:0,actionId:'invite',source,profile});
  assert.ok('result' in created && created.result.ok);
  const id=created.guests[0]!.id;
  const go=async (action:Action,branchId='main')=>{
    const ref={...solo,branchId};
    const version=(await read(game,ref)).state.version;
    const view=await game.handle({...ref,op:'act',actionId:'move-'+version,expectedVersion:version,action});
    assert.ok('result' in view && view.result.ok);
    return view;
  };
  await go({type:'bond',move:'start',id,name:'',title:'搭档'});
  await go({type:'bond',move:'record',id,change:39,words:'我跟她学会了补网。'});
  const shared=await go({type:'bond',move:'share',id,words:'她把新网挂在屋檐下。'});
  const req={...solo,op:'tell',requestId:'offer',mode:'tavern',expectedVersion:shared.state.version};
  await game.handle(req);
  const offer=await game.handle({...req,op:'finish',text:JSON.stringify({text:'网眼挂满了水珠。',id,change:1})});
  assert.ok('page' in offer && offer.page.suggestion);
  const ref={...solo,branchId:'stay'};
  await game.handle({...solo,op:'fork',newBranch:ref.branchId,atVersion:req.expectedVersion});
  await go({type:'bond',move:'accept',...offer.page.suggestion});
  await go({type:'bond',move:'accept',id,change:-1},ref.branchId);
  await go({type:'party',id,move:'join'});
  await go({type:'travel',to:'bridge'});
  const updated=await game.handle({...solo,op:'guestSave',mode:'update',actionId:'rename',id,expectedVersion:7,
    source,profile:{...profile,name:'米娅'}});
  assert.ok('result' in updated && updated.result.ok);
  assert.equal(updated.bonds.targets.find(x=>x.id===id)?.name,'米娅');
  assert.equal(updated.bonds.targets.find(x=>x.id===id)?.score,40);
  const removed=await go({type:'guest',move:'remove',id});
  assert.equal(removed.bonds.targets.find(x=>x.id===id)?.name,'米娅');
  assert.ok(!removed.party.some(p=>p.id===id));
  const last=await go({type:'bond',move:'record',id,words:'想起她教我补网的那天。',change:40});
  const pack=await game.handle({...solo,op:'export'});
  assert.ok('data' in pack && pack.version===archiveVersion);
  const folder=mkdtempSync(join(tmpdir(),'soul-bonds-'));
  t.after(()=>rmSync(folder,{force:true,recursive:true}));
  await restoreSolo(pack,join(folder,'两支'));
  const other=new Game(join(folder,'两支','game.sqlite'));
  try {
    assert.deepEqual((await read(other)).bonds,last.bonds);
    const alt=await read(other,ref);
    assert.equal(alt.bonds.targets.find(x=>x.id===id)?.name,'米拉');
    assert.equal(alt.bonds.targets.find(x=>x.id===id)?.score,38);
    assert.deepEqual(alt.pages[0],offer.page);
    assert.deepEqual(await other.handle({...solo,op:'export'}),pack);
  } finally {other.close();}
  for (const change of ['好感','物品','技能','建议','开局','回执']) {
    const copy=structuredClone(pack);
    const state=copy.data.snapshots.at(-1)!.state;
    if (change==='好感') state.bonds![id]!.score=60;
    if (change==='物品') Object.assign(state.bonds![id]!,{pocket:'lens'});
    if (change==='技能') Object.assign(state.bonds![id]!,{unlocked:['route','meal']});
    if (change==='建议') copy.data.pages[0]!.suggestion!.id='night';
    if (change==='开局') copy.data.snapshots[0]!.state.bonds=state.bonds!;
    if (change==='回执') copy.data.events.at(-1)!.turn!.bond='随便改写';
    copy.sha256=checksum(copy.data);
    await assert.rejects(restoreSolo(copy,join(folder,change)),/结缘/);
  }
});

test('移除已结缘的来客后，两条东桥路线仍然能走完。迁档保留关系、称呼和技能',async t=>{
  const game=new Game(':memory:',undefined,seed);
  t.after(()=>game.close());
  await read(game);
  const {source,profile}=previewGuest({draft:{name:'艾琳'}});
  const invited=await game.handle({...solo,op:'guestSave',mode:'create',expectedVersion:0,actionId:'invite',source,profile});
  assert.ok('result' in invited && invited.result.ok);
  const id=invited.guests[0]!.id;
  let version=1;
  const act=async (action:Action)=>{
    const result=await game.handle({...solo,op:'act',action,expectedVersion:version,actionId:'go-'+version++});
    assert.ok('result' in result && result.result.ok,JSON.stringify(action));
  };
  await act({type:'party',move:'join',id});
  await act({type:'bond',move:'start',id,name:'',title:'搭档'});
  await act({type:'bond',move:'record',id,words:'我们在食堂喝了热汤。',change:80});
  await act({type:'guest',move:'remove',id});
  const {street,lodging}=await firstLight(game,version);
  assert.equal(street.scene.here.source,'sun');
  assert.equal(lodging.scene.layout?.bedding?.length,4);
  for (const end of [street,lodging]) assert.equal(end.party[0]!.place,end.scene.here.name);
  const pack=await game.handle({...solo,op:'export'});
  assert.ok('data' in pack && pack.version===archiveVersion);
  const folder=mkdtempSync(join(tmpdir(),'soul-journey-'));
  t.after(()=>rmSync(folder,{force:true,recursive:true}));
  await restoreSolo(pack,join(folder,'后续'));
  const restored=new Game(join(folder,'后续','game.sqlite'));
  try {
    for (const [ref,source] of [[solo,street],[hall,lodging]] as const) {
      const view=await read(restored,ref);
      assert.deepEqual(view.state,source.state);
      assert.deepEqual(view.pages,source.pages);
      assert.ok(!view.party.some(p=>p.id===id));
      const bond=view.bonds.targets.find(p=>p.id===id)!;
      assert.equal(bond.name,'艾琳');
      assert.equal(bond.title,'搭档');
      assert.equal(bond.score,80);
      assert.deepEqual(bond.unlocked,['route','rest']);
    }
  } finally {restored.close();}
});

test('物品编号不能当作魂的收支账户，也不能拾取残魂',async t=>{
  const id='bag-2';
  const {game}=await journey(t);
  const data=await game.handle({...solo,op:'export'});
  assert.ok('data' in data);
  const world=data.data.snapshots.at(-1)!.state;
  assert.equal(settle(world,{type:'death',lifeId:'mint'}),undefined);
  const before=structuredClone(world);
  for (const action of [
    {type:'pickup',lifeId:'mint',to:id},
    {type:'transfer',from:id,to:'jug',amount:1},
    {type:'transfer',from:'jug',to:id,amount:1},
    {type:'eat',from:id,amount:1,lifeId:'player'},
  ] as const) {
    assert.equal(settle(world,action),'invalid_target');
    assert.deepEqual(world,before);
  }
});

test('待确认时退出并迁档。重开后两版都能看，选第一版只结算一次，另一步成功才在另一支放弃',async t=>{
  const {game,act}=await journey(t);
  const id='night';
  await act({type:'bond',move:'start',id,name:'',title:''});
  const words='他替我系好了红围巾。';
  const pending=await act({type:'bond',move:'share',id,words});
  const expectedVersion=pending.state.version;
  for(const change of [40,80]) {
    const req={...solo,op:'tell',requestId:'choice-'+change,mode:'tavern',expectedVersion};
    await game.handle(req);
    const text=JSON.stringify({text:'第 '+change+' 种写法。',id,change});
    const result=await game.handle({...req,op:'finish',text});
    assert.ok('page' in result && result.page.suggestion?.change===change);
  }
  const pack=await game.handle({...solo,op:'export'});
  assert.ok('data' in pack && pack.version===archiveVersion);
  const folder=mkdtempSync(join(tmpdir(),'soul-pending-'));
  t.after(()=>rmSync(folder,{recursive:true,force:true}));
  const dest=join(folder,'围巾');
  await restoreSolo(pack,dest);
  const other=new Game(join(dest,'game.sqlite'));
  try {
    const view=await read(other);
    assert.deepEqual(view.bonds.moment,{id,words});
    assert.deepEqual(view.pages.map(p=>p.suggestion?.change),[40,80]);
    assert.equal(view.bonds.targets.find(p=>p.id===id)?.score,0);
    const fork={...solo,branchId:'pass'};
    await other.handle({...solo,op:'fork',newBranch:fork.branchId,atVersion:expectedVersion});
    const go={...solo,op:'act',expectedVersion,actionId:'accept',action:{type:'bond',move:'accept',...view.pages[0]!.suggestion}};
    for(let i=0;i<2;i++) {
      const reply=await other.handle(go);
      assert.ok('result' in reply && reply.result.ok);
      assert.deepEqual(reply.bonds.targets.find(p=>p.id===id)?.unlocked,['route']);
      assert.equal(reply.state.version,expectedVersion+1);
      assert.equal(reply.bonds.moment,null);
    }
    const rejected=await other.handle({...fork,op:'act',expectedVersion,actionId:'no',action:{type:'transfer',from:'jug',to:'pot',amount:9}});
    assert.ok('result' in rejected && !rejected.result.ok && rejected.bonds.moment?.words===words);
    const passed=await other.handle({...fork,op:'act',expectedVersion,actionId:'walk',action:{type:'travel',to:'bridge'}});
    assert.ok('result' in passed && passed.result.ok && !passed.bonds.moment);
    assert.equal(passed.bonds.targets.find(p=>p.id===id)?.score,0);
    assert.match(passed.steps[1]!.label,/他替我系好了红围巾/);
    assert.equal((await read(other)).bonds.targets.find(p=>p.id===id)?.score,40);
    const replay=await other.handle({...solo,op:'export'});
    assert.ok('data' in replay);
    await restoreSolo(replay,join(folder,'两份决定'));
  } finally {other.close();}
});
