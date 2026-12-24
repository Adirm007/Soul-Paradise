import {prose} from './fixtures/world-journey.ts';
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {occupied} from '../src/furniture.ts';
import {WorldGame} from './fixtures/generated.ts';
import {library} from './fixtures/generated.ts';
import {stakeLight} from '../src/world/illumination.ts';
import {sceneOf,sceneRef} from '../src/world/scene.ts';
import {create,here,light,observe,resolve} from '../src/world/simulation.ts';
import {position} from '../src/world/space.ts';
import {check,checksum,pack,restore} from './fixtures/generated.ts';
import {conversation,journey,solo} from './fixtures/world-journey.ts';
import type {Result} from '../src/journal.ts';

function reason({result}:{result:Result}) {
  assert.equal(result.ok,false);
  return result.reason;
}
const use=(id:string)=>({type:'use',id} as const);
const mount=(from:string,zone:string,id:string,item:string)=>({type:'kindle',from,zone,id,item} as const);
const rest={type:'rest'} as const,lamp={type:'lamp'} as const;

test('营地、值守、普通照明物与法术分别供光，都不保留整片野地',()=>{
  const kit=structuredClone(library);
  kit.density={foes:0,devices:0};
  const s=create('分开查火和路',kit);
  const gate=observe(s,kit).exits.find(e=>e.kind==='boundary')!;
  assert.ok(resolve(s,lamp,kit).turn);
  assert.ok(resolve(s,gate.action,kit).turn);
  const ref=sceneRef(s);
  assert.equal(light(s,kit).source,'lamp');
  const base=structuredClone(s);
  for (const kind of ['glow','magic','beacon','camp']) {
    const v=structuredClone(base),until=v.ticks+8;
    if (kind==='glow') {
      const item=kit.items.find(i=>i.effects.some(e=>e.op==='shine'))!;
      assert.ok(resolve(v,use(item.id),kit).turn);
    }
    if (kind==='magic') v.expedition.light[v.at+'/entry']=until;
    if (kind==='beacon') {
      const guard=Object.values(v.company.members).find(p=>p.resident)!;
      v.society.services[v.at+'/beacon']={worker:guard.id,target:v.at,from:v.at,shift:'shift',until,effect:'beacon'};
    }
    if (kind==='camp') {
      const place=observe(v,kit).panels.flatMap(p=>p.options).find(p=>p.action.id.startsWith('town/camp/'));
      assert.ok(place);
      assert.ok(resolve(v,place.action,kit).turn);
    }
    assert.ok(resolve(v,lamp,kit).turn);
    assert.equal(light(v,kit).source,kind);
    const before=observe(v,kit);
    assert.equal(before.here.sky,'eternal');
    assert.equal(before.wilderness?.retained,false);
    const back=before.exits.find(e=>e.exit===gate.exit)!;
    assert.ok(resolve(v,back.action,kit).turn);
    assert.equal(sceneOf(v.map,ref.section).layout,undefined);
    assert.ok(resolve(v,gate.action,kit).turn);
    assert.notEqual(sceneRef(v).layout,ref.layout);
    assert.equal(observe(v,kit).wilderness?.retained,false);
  }
});

test('灯桩只照到同层可见范围。细墙遮光，楼上、坡后和熄灯时都不借光',()=>{
  const s=create('灯芯照到的边缘',library);
  const gate=observe(s,library).exits.find(e=>e.kind==='boundary')!;
  assert.ok(resolve(s,lamp,library).turn);
  assert.ok(resolve(s,gate.action,library).turn);
  const {action,preview}=observe(s,library).wilderness!;
  assert.ok(action && preview);
  assert.ok(resolve(s,action,library).turn);
  assert.ok(resolve(s,lamp,library).turn);
  const view=observe(s,library);
  assert.equal(view.here.source,'stake');
  assert.equal(view.here.sky,'eternal');
  assert.equal(view.trouble,null);
  assert.deepEqual(view.frame.interactions,[]);
  assert.equal(view.wilderness?.landmark,null);
  assert.ok(!view.space.tiles.some(t=>t.key===action.to));
  const {front,foot,remaining}=view.wilderness!.anchor!;
  assert.equal(position(foot),action.to);
  assert.ok(preview.litTiles.includes(position(front)));
  assert.deepEqual(view.wilderness!.anchor!.litTiles,preview.litTiles);
  const lit=(p:typeof front,ticks=s.ticks)=>stakeLight(s.map,s.at,p,ticks,library);
  assert.ok(lit(front));
  assert.ok(!lit({...front,y:front.y+10}));
  const space=here(s).space,peak=space.semantic!.main.at(-2);
  assert.ok(!lit(space.decks.find(d=>d.id===peak)!));
  assert.ok(!lit(front,s.ticks+remaining));
  const barriers=here(s).space.barriers!;
  barriers.push({x:(front.x+foot.x)/2,y:foot.y,z:(front.z+foot.z)/2,width:.1,depth:.1,height:2,kind:'wall'});
  assert.ok(!lit(front));
  assert.equal(light(s,library).source,null);
  assert.ok(sceneOf(s.map,s.at).anchor);
  barriers.at(-1)!.height=.2;
  assert.ok(lit(front));
});
const start=(game:WorldGame,way:string,room:string,annex:string,container='basket')=>{
  const trip=journey(game),home=trip.read().scene.here;
  const layout={furniture:['stool',container,'counter'],rules:[]};
  const idea={name:room,template:'workshop',layout,zones:[{id:'next',name:annex,from:'entry',way,style:'stone',layout,
    clues:[{on:container,sign:library.signs[1]!.id,leads:'entry'}]}]};
  const plan=game.plan(solo,0,idea);
  assert.ok(plan.action && !plan.fallback);
  trip.send(plan.action);
  const enter=trip.visit(room);
  assert.ok(!enter.scene.here.lit && !enter.state.on && enter.state.fuel===0);
  return {...trip,home,site:enter.scene.here.id};
};

test('没有提灯也能照亮脚下的屋子。两间各自计时，楼梯和通廊不放光，熄灭后委托人暂不可见',async t=>{
  for (const [seed,way,room,annex] of [['洗衣日','down','染料铺','晾衣间'],['窗帘','east','洗衣店','洗衣间']] as const) {
    const game=new WorldGame(':memory:',{seed});t.after(()=>game.close());
    const {read,send,walk}=start(game,way,room,annex);
    const speak=conversation(game);
    const first=read(),{foot}=first.scene.space;
    const hand=send(use('prism'));
    assert.equal(hand.state.jug,first.state.jug);
    assert.equal(hand.state.ticks,first.state.ticks);
    assert.equal(hand.scene.here.source,'room');
    assert.equal(position(hand.scene.here.roomLight!.at),foot.key);
    assert.equal(hand.scene.here.roomLight!.remaining,5);
    assert.equal(hand.items.find(i=>i.id==='prism')!.charges,2);
    assert.equal(reason(send(use('resin'),false)),'already_lit');
    const passage=hand.scene.space.links[0]!.path[1]!;
    const midway=send({type:'walk',to:position(passage)});
    assert.equal(midway.scene.space.deck,null);
    assert.equal(midway.scene.here.source,null);
    assert.equal(midway.scene.here.roomLight,null);
    send(use('resin'),false);
    walk(room);
    const dark=walk(annex);
    assert.equal(dark.scene.here.source,null);
    assert.deepEqual(dark.scene.space.parts,[]);
    const before=await speak.inspect('周围亮吗？');
    assert.ok(!before.prompt.includes('编藤果篮') && !before.prompt.includes('还能照亮'));
    assert.ok(before.prompt.includes('用随身的一份发光树脂照亮这间屋 2 段'));
    const lit=send(use('resin'));
    assert.equal(lit.scene.here.roomLight?.remaining,2);
    const offer=lit.scene.errands.find(p=>p.action.event.on==='basket')!;
    const job=send(offer.action).scene.job!;
    send({type:'accept',id:job.id});
    send({type:'study',id:'basket'});
    const note=await speak.inspect();
    assert.match(note.prompt,/地面有一份发光树脂.*2 段/);
    assert.ok(note.prompt.includes('已经核对过了') && !note.prompt.includes('用随身的一份碎光晶照亮这间屋'));
    const duration=read().scene.here.roomLight?.remaining;
  const forged=await speak(prose('光源还能照明 50 段。',{op:'lighting',until:50}));
    assert.match(forged.page.text,/50 段/);
  assert.equal(read().scene.here.roomLight?.remaining,duration);
    assert.equal(walk(room).scene.here.roomLight?.remaining,5);
    send(rest);
    assert.equal(walk(annex).scene.here.roomLight?.remaining,1);
    const ended=send(rest);
    assert.equal(ended.scene.here.lit,false);
    assert.match(ended.steps.at(-1)!.text,/光源熄灭/);
    assert.equal(ended.scene.job,null);
    send({type:'report',id:job.id},false);
    assert.equal(walk(room).scene.here.roomLight?.remaining,3);
    walk(annex);
    assert.ok(send(use('resin')).scene.job?.ready);
    const paid=send({type:'report',id:job.id});
    assert.equal(paid.scene.job?.paid,true);
    assert.equal(paid.state.jug,first.state.jug+job.reward);
    assert.equal(paid.state.fuel,0);
    assert.equal(paid.items.find(i=>i.id==='resin')!.charges,0);
  }
});

test('光源留在地面时不挡人，搬动的家具不能盖住它。过期后释放同一个 37 度落位',t=>{
  for (const seed of ['码头的早晨','红围裙']) {
    const game=new WorldGame(':memory:',{seed});t.after(()=>game.close());
    const {read,send}=journey(game);
    send({type:'walk',to:read().scene.space.connections.find(c=>c.way==='down')!.to});
    const {space}=send(lamp).scene,d=space.deck!,id=space.parts[0]!.id;
    const places=()=>game.placements(solo,read().state.version,id,37);
    const first=(p:{x:number;y:number})=>{
      const [x,z]=occupied({id,x:p.x,y:p.y,angle:37})[0]!;
      return [x+d.x-4,d.y,z+d.z-3].join(',');
    };
    const tile=places().find(p=>space.tiles.some(q=>q.key===first(p) && q.key!==space.foot.key))!;
    const to=first(tile);
    send({type:'walk',to});
    send(use('resin'));
    send({type:'walk',to:space.foot.key});
    assert.equal(position(read().scene.here.roomLight!.at),to);
    assert.ok(!places().some(p=>p.x===tile.x && p.y===tile.y));
    const arrange={type:'arrange',id,x:tile.x,y:tile.y,angle:37} as const;
    assert.equal(reason(send(arrange,false)),'blocked_layout');
    send({type:'walk',to});
    send({type:'walk',to:space.foot.key});
    send(rest);
    const ended=send(rest);
    assert.equal(ended.scene.here.source,'lamp');
    assert.equal(ended.state.fuel,library.opening.lampLife-2);
    assert.ok(places().some(p=>p.x===tile.x && p.y===tile.y));
    send(arrange);
  }
});

test('按现场和寄存来源选提案，关盖前要走到正面。重试、转向、分支、重开与历史重算只扣原处一份',async t=>{
  const root=mkdtempSync(join(tmpdir(),'world-light-'));
  t.after(()=>rmSync(root,{recursive:true,force:true}));
  const file=join(root,'first.sqlite');
  const game=new WorldGame(file,{seed:'玻璃橱窗'});
  const {read,send,walk,site}=start(game,'up','搬家公司','行李间','chest');
  const speak=conversation(game);
  const store={type:'store',id:'chest',item:'prism'} as const;
  const kindle=mount(site,'next','chest','prism');
  const open={type:'lid',open:true} as const;
  send(lamp);send(open);send(store);
  assert.equal(reason(send(kindle,false)),'invalid_target');
  walk('行李间');send(open);send(store);send(store);
  send({...store,item:'amber'});
  assert.equal(reason(send({...kindle,item:'amber'},false)),'unchanged');
  assert.equal(reason(send({...kindle,from:'wrong'},false)),'invalid_target');
  assert.equal(reason(send({...kindle,item:'resin'},false)),'empty');
  assert.equal(reason(send({...kindle,id:'stool'},false)),'not_storage');
  send({type:'lid',open:false});
  assert.equal(reason(send(kindle,false)),'closed');
  const closed=await speak.inspect('用这里的光源');
  assert.doesNotMatch(closed.prompt,/用寄存在木箱/);
  send(open);send(lamp);
  assert.equal(reason(send(kindle,false)),'need_light');
  const dark=await speak.inspect('我寄存了什么？');
  assert.match(dark.prompt,/你的寄存记录.*行李间.*碎光晶 2 份/);
  assert.doesNotMatch(dark.prompt,/用寄存在木箱|用随身的一份碎光晶/);
  send(lamp);walk('搬家公司');
  const back=walk('行李间'),front=back.scene.space.parts.find(p=>p.id==='chest')!.front.key;
  if (front===back.scene.space.foot.key) send({type:'walk',to:back.scene.space.adjacent[0]!.key});
  const text='把寄存在木箱里的一份碎光晶挂在外面。';
  const menu=(await speak.inspect(text)).prompt;
  const choice=Number(menu.match(/^act\.(\d+) 用寄存在木箱的一份碎光晶照亮这间屋 5 段/m)?.[1]);
  assert.ok(choice>0);
  const liar=await speak({choice,until:500},text);
  assert.ok(liar.page.corrected && !liar.page.offer);
  const {page}=await speak({choice},text);
  assert.deepEqual(page.offer?.action,kindle);
  const before=read(),request={...solo,expectedVersion:before.state.version,action:kindle};
  assert.throws(()=>game.preview({...request,action:{...kindle,duration:500}}),/invalid_action/);
  const trial=game.preview(request);
  assert.ok('after' in trial);
  assert.equal(trial.stored,1);
  assert.deepEqual(trial.stock,Object.fromEntries(before.items.map(i=>[i.id,i.charges])));
  assert.ok(trial.turn.path?.length);
  assert.deepEqual(read(),before);
  game.branch(solo,before.state.version,'keep');
  const now=send(kindle);
  assert.throws(()=>game.preview(request),/stale_version/);
  assert.equal(now.scene.space.foot.key,front);
  assert.equal(now.scene.here.roomLight?.on,'chest');
  assert.deepEqual(now.items,before.items);
  assert.deepEqual(now.scene.deposits.map(d=>d.stock.find(s=>s.name==='碎光晶')?.count),[1,1]);
  assert.equal(reason(send(kindle,false)),'already_lit');
  const closedAgain=send({type:'lid',open:false});
  assert.deepEqual(closedAgain.scene.here.roomLight,now.scene.here.roomLight);
  const loc=game.placements(solo,closedAgain.state.version,'chest',37)[0]!;
  const moved=send({type:'arrange',id:'chest',angle:37,x:loc.x,y:loc.y});
  const d=moved.scene.space.deck!,active=moved.scene.here.roomLight!;
  assert.deepEqual(loc.light,active.at);
  const angle=37*Math.PI/180;
  assert.notDeepEqual(active.at,now.scene.here.roomLight!.at);
  assert.ok(Math.abs(active.at.x-(d.x-4.5+loc.x+loc.width/2-Math.sin(angle)*loc.bodyDepth/2))<1e-8);
  assert.ok(Math.abs(active.at.z-(d.z-3.5+loc.y+loc.depth/2+Math.cos(angle)*loc.bodyDepth/2))<1e-8);
  assert.deepEqual(send(lamp).scene.here.roomLight,active);
  const note=(await speak.inspect()).prompt;
  assert.match(note,/木箱外侧.*碎光晶.*5 段/);
  const beforeBranch=read();
  const other=journey(game,'keep');
  assert.equal(other.read().scene.here.roomLight,null);
  other.send({type:'take',id:'chest',item:'prism'});
  other.send(use('prism'));
  assert.equal(other.read().scene.here.roomLight?.on,null);
  other.send(rest);
  const branch=other.read();
  assert.equal(branch.scene.here.roomLight?.remaining,4);
  const main=read();
  assert.deepEqual(main,{...beforeBranch,branches:branch.branches});
  game.close();
  const data=pack(file);
  const dest=join(root,'第二个 目录');
  assert.equal(restore(data,dest).branches,2);
  const copy=join(dest,'world.sqlite'),reopened=new WorldGame(copy);
  assert.deepEqual(reopened.open(solo),main);
  assert.deepEqual(reopened.open({...solo,branchId:'keep'}),branch);
  reopened.close();
  assert.deepEqual(pack(copy),data);
  for (const change of ['zone','action','summary']) {
    const altered=structuredClone(data);
    const event=altered.data.branches[0]!.events.find(e=>e.result.ok && e.action.type==='kindle')!;
    if (change==='zone') Object.assign(altered.data.pages.find(p=>p.pageId===page.pageId)!.offer!.action,{zone:'entry'});
    if (change==='action') Object.assign(event.action,{item:'resin'});
    if (change==='summary') event.state='a'.repeat(64);
    altered.sha256=checksum(altered.data);
    assert.throws(()=>check(altered),/重算/);
  }
});

test('长休逐段试算。先用室内照明，再靠提灯，余油耗尽后按无光结算，跨日无魂时整体退回',t=>{
  const until={type:'rest',until:'dawn'} as const;
  for (const enough of [true,false]) {
    const kit=structuredClone(library);
    if (!enough) kit.opening.souls=kit.opening.dayCost;
    const game=new WorldGame(':memory:',{seed:enough?'轮休':'空罐',kit});t.after(()=>game.close());
    const {read,send,walk}=start(game,'north','布料店','旧仓库');
    send(lamp);walk('旧仓库');send(use('resin'));
    const before=read(),r=game.preview({...solo,expectedVersion:before.state.version,action:until});
    assert.deepEqual(read(),before);
    if (!enough) {
      assert.equal(r.reason,'insufficient');
      assert.equal(reason(send(until,false)),r.reason);
      assert.deepEqual(read(),before);
      continue;
    }
    assert.ok('after' in r);
    assert.equal(r.forecast.length,47);
    assert.deepEqual(r.forecast.slice(0,5).map(i=>[i.source,i.roomLeft??null,i.fuel]),
      [['room',2,4],['room',1,3],['lamp',null,2],['lamp',null,1],[null,null,0]]);
    assert.ok(r.forecast.slice(4).every(i=>i.source===null && i.causes.dark===-6));
    assert.equal(r.forecast.at(-1)?.cost,kit.opening.dayCost);
    const morning=send(until);
    assert.equal(morning.state.sanity.current,r.forecast.at(-1)!.sanity);
    assert.equal(morning.state.day,2);
    assert.equal(morning.scene.here.source,null);
    assert.equal(morning.scene.here.roomLight,null);
    assert.equal(morning.state.jug,before.state.jug-kit.opening.dayCost);
    assert.equal(morning.state.fuel,0);
  }
});

test('替换物品和用途。按效果取时长，满行囊可直接用寄存物。走出建筑再来只剩实际余时',t=>{
  const kit=structuredClone(library);
  kit.items.push({...kit.items[0]!,id:'bead',name:'夜读珠',tags:['阅读'],charges:1,effects:[{op:'shine',value:1},{op:'shine',value:3}]});
  const game=new WorldGame(':memory:',{seed:'晚归',kit});t.after(()=>game.close());
  const {read,send,visit,home,site}=start(game,'west','图书馆','校对室','cupboard');
  send(lamp);send({type:'store',id:'cupboard',item:'bead'});
  visit(home.name);
  send({type:'supply',id:'bead'});
  visit('图书馆');
  assert.equal(reason(send({type:'take',id:'cupboard',item:'bead'},false)),'full');
  const lit=send(mount(site,'entry','cupboard','bead'));
  assert.equal(lit.scene.here.roomLight?.remaining,3);
  assert.equal(lit.items.find(i=>i.id==='bead')?.charges,1);
  assert.deepEqual(lit.scene.deposits,[]);
  send(lamp);
  assert.equal(visit(home.name).scene.here.roomLight,null);
  assert.equal(visit('图书馆').scene.here.roomLight?.remaining,1);
  assert.equal(send(rest).scene.here.lit,false);
  const final=send(use('bead'));
  assert.equal(final.scene.here.roomLight?.remaining,3);
  assert.equal(final.items.find(i=>i.id==='bead')?.charges,0);
  visit(home.name);
  send(rest);
  const last=visit('图书馆');
  assert.equal(last.scene.here.roomLight,null);
  assert.equal(last.scene.here.lit,false);
  assert.match(last.steps.at(-1)!.text,/光源熄灭/);
  assert.equal(reason(send(use('bead'),false)),'empty');
  assert.equal(read().scene.space.parts.length,0);
});

test('同一建筑里的露台和外梯走日光，不能当作室内放下照明物或动用寄存物照明',t=>{
  for (const way of ['up','west']) {
    const game=new WorldGame(':memory:',{seed:'露天座位'+way});t.after(()=>game.close());
    const {send,read,visit,walk}=journey(game);
    const idea={name:'电影院',template:'workshop',zones:[{id:'roof',name:'露天座位',style:'terrace',way,from:'entry',
      layout:{furniture:['crate','stool','basket'],rules:[]}}]};
    read();send(game.plan(solo,0,idea).action!);
    visit(idea.name);
    const hand=send(use('prism')).scene.here.roomLight!;
    const air=walk('露天座位');
    assert.equal(air.scene.here.source,'sun');
    assert.equal(air.scene.here.room,false);
    send(use('resin'),false);
    send({type:'store',id:'crate',item:'resin'});
    assert.equal(reason(send(mount(air.scene.here.id,'roof','crate','resin'),false)),'invalid_target');
    assert.equal(read().scene.deposits[0]!.stock[0]?.count,1);
    const p=read().scene.space.links[0]!.path.at(-2)!;
    const path=send({type:'walk',to:position(p)});
    assert.equal(path.scene.space.deck,null);
    assert.equal(path.scene.here.source,'sun');
    assert.equal(path.scene.here.roomLight,null);
    assert.deepEqual(walk(idea.name).scene.here.roomLight,hand);
  }
});
