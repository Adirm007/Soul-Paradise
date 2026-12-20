import {prose} from './fixtures/world-journey.ts';
import {checkStep} from './fixtures/world-space.ts';
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {WorldGame} from './fixtures/generated.ts';
import {occupied} from '../src/furniture.ts';
import {library} from './fixtures/generated.ts';
import {generateMap} from '../src/world/map.ts';
import {check,checksum,pack,restore} from './fixtures/generated.ts';
import {conversation,journey,solo} from './fixtures/world-journey.ts';
import {buildPassage} from '../src/world/passage.ts';
import {validSpace} from '../src/world/scene-space.ts';
import {attachRoom,firstSpace,roomAccess,type Deck} from '../src/world/space.ts';

test('从宽入口绕回的窄屋中心错一格也相交。问路和提交都不得给出那一面',()=>{
  for (const [x,side] of [[-16,'east'],[16,'west']] as const) {
    const space=firstSpace('折廊','门厅','room',['stool']);
    const root=space.decks[0]!;
    root.halfWidth=6;root.halfDepth=4;
    const turn:Deck={id:'turn',x,y:0,z:1,name:'拐角',style:'stone',layout:{items:[],fallback:false,version:2}};
    space.decks.push(turn);space.foot={x,y:0,z:1};
    assert.ok(roomAccess(space,true).ways.includes('up'));
    assert.ok(!roomAccess(space,true).ways.includes(side));
    assert.equal(attachRoom(space,'偏心',{id:'overlap',from:'turn',way:side,style:'stone',name:'隔间'}),undefined);
  }
});

test('第二扇临街门占用本层东墙。墙中间有柜子也不提示挪开后再打通，楼上同一侧仍可加房',()=>{
  const space=firstSpace('双面街坊','送货站','room',['counter','stool','basket'],undefined,'south');
  const entry=space.decks[0]!;
  entry.layout={version:2,fallback:false,items:[]};
  const upper:Deck={...entry,id:'loft',name:'楼上',y:10,layout:{version:2,fallback:false,items:[]}};
  delete upper.entrance;
  space.decks.push(upper);
  space.links.push({from:'entry',to:'loft',way:'up',side:'west',access:'stairs',
    path:buildPassage({x:-4,y:0,z:0},'west','stairs').steps.map(s=>s.p)});
  space.portals={
    front:{deck:'entry',foot:{x:0,y:0,z:3},facing:'north'},
    delivery:{deck:'entry',foot:{x:4,y:0,z:-2},facing:'west'},
  };
  const zone={id:'extra',name:'备货间',from:'entry',way:'east' as const,style:'stone'};
  const before=structuredClone(space.portals);
  assert.ok(validSpace(space));
  assert.ok(!roomAccess(space,true).ways.includes('east'));
  assert.equal(attachRoom(space,'双面街坊',zone),undefined);
  entry.layout.items.push({id:'cupboard',x:8,y:3,facing:'west'});
  assert.ok(validSpace(space));
  assert.ok(!roomAccess(space,true).blockedDoors.some(d=>d.side==='east'));
  space.foot={x:0,y:10,z:0};
  assert.ok(roomAccess(space,true).ways.includes('east'));
  const enlarged=attachRoom(space,'双面街坊',{...zone,from:'loft'});
  assert.ok(enlarged && validSpace(enlarged));
  assert.deepEqual(enlarged.portals,before);
});

const cases=[
  {seed:'旧橱窗',site:'纸品店',room:'纸库',via:'east',material:'stone',on:'basket',name:'装订间',way:'up',style:'timber'},
  {seed:'午后班',site:'修鞋店',room:'晾鞋间',via:'down',material:'timber',on:'crate',name:'工具库',way:'south',style:'stone'},
] as const;

function settle(game:WorldGame,c:typeof cases[number]) {
  const trip=journey(game),{read,send,walk,visit}=trip;
  read();
  const idea={name:c.site,template:'workshop',zones:[{id:'next',name:c.room,style:c.material,from:'entry',way:c.via,
    layout:{furniture:['cupboard',c.on,'stool'],rules:[]}}]};
  const planned=game.plan(solo,0,idea);
  assert.ok(planned.action && !planned.fallback);
  send(planned.action);visit(c.site);send({type:'lamp'});walk(c.room);
  send({type:'store',id:c.on,item:'prism'});
  send({type:'use',id:'resin'});
  const {x,y}=game.placements(solo,read().state.version,c.on,37)[0]!;
  send({type:'arrange',id:c.on,x,y,angle:37});
  const addition={name:c.name,way:c.way,style:c.style,
    layout:{furniture:[c.on,'cot','stool'],rules:[{item:c.on,relation:'leftOf',target:'cot'}],facing:{[c.on]:'south'}}};
  return {...trip,addition};
}

test('在住过的房间找到新路。确认只增加这一间，旧路、斜放的容器、光源和寄存保留，能逐级走过去再回来',t=>{
  for(const c of cases) {
    const game=new WorldGame(':memory:',{seed:c.seed});t.after(()=>game.close());
    const {read,send,walk,addition}=settle(game,c);
    const before=read(),old=before.scene.space;
    const plan=game.annex(solo,before.state.version,addition);
    assert.ok(plan.action && !plan.fallback,c.seed+' '+plan.reason);
    const trial=game.preview({...solo,expectedVersion:before.state.version,action:plan.action});
    assert.ok('after' in trial && trial.turn.text.includes(c.room) && trial.turn.text.includes(c.name));
    assert.ok(trial.passage);
    assert.equal(trial.passage.way,c.way);
    assert.equal(trial.passage.level,c.way==='up'?'地上 2 层':'地下 1 层');
    assert.deepEqual(Object.keys(trial.passage).sort(),['center','level','path','side','way',...(c.way==='up'?['kind','structure']:[])].sort());
    assert.deepEqual(read(),before);
    const confirmed=send(plan.action),now=confirmed.scene.space;
    assert.deepEqual(confirmed.state,{...before.state,version:before.state.version+1});
    assert.deepEqual(now.foot,old.foot);
    assert.deepEqual(now.parts,old.parts);
    assert.deepEqual(now.links.slice(0,old.links.length),old.links);
    assert.deepEqual(now.links.at(-1)!.path,trial.passage.path);
    assert.equal(now.links.at(-1)!.side,trial.passage.side);
    assert.deepEqual(confirmed.scene.here,before.scene.here);
    assert.deepEqual(confirmed.scene.deposits,before.scene.deposits);
    const added=now.connections.filter(p=>p.name===c.name);
    assert.equal(added.length,1);
    assert.equal(added[0]!.way,c.way);
    const next=game.preview({...solo,expectedVersion:confirmed.state.version,action:{type:'walk',to:added[0]!.to}});
    assert.ok(next.turn?.path?.length);
    const heights=new Set([old.foot.y]);
    for (const p of next.turn.path) {
      const foot=read().scene.space.foot;
      checkStep(foot,p,now.links);
      assert.ok(Math.abs(foot.y-p.y)<=1);
      assert.equal(send({type:'walk',to:p.key}).scene.space.foot.key,p.key);
      heights.add(p.y);
    }
    const arrived=read();
    assert.equal(heights.size,c.way==='up'?21:1);
    assert.equal(arrived.scene.space.name,c.name);
    const {x,y,z}=arrived.scene.space.deck!;
    assert.deepEqual(trial.passage.center,{x,y,z});
    assert.equal(trial.passage.level,arrived.scene.space.level);
    assert.equal(arrived.scene.here.roomLight,null);
    const part=arrived.scene.space.parts.find(p=>p.id===c.on)!;
    assert.equal(part.face,'南');
    assert.ok(part.x+part.width<=arrived.scene.space.parts.find(p=>p.id==='cot')!.x);
    assert.deepEqual(part.contents,{});
    send({type:'take',id:c.on,item:'prism'},false);
    const back=walk(c.room);
    assert.deepEqual(back.scene.here.roomLight,before.scene.here.roomLight);
    assert.equal(back.scene.space.parts.find(p=>p.id===c.on)!.angle,37);
    assert.deepEqual(send({type:'take',id:c.on,item:'prism'}).scene.deposits,[]);
    assert.equal(walk(c.site).state.ticks,before.state.ticks);
  }
});

test('街门不为新路挪位。预览列出的方向确实能走，挡住的方向和伪造的来源都不生效',t=>{
  for(const [seed,name,style] of [['窗上结霜','面包店','stone'],['红砖','果酱铺','timber'],['烘茶','饼干店','terrace']] as const) {
    const game=new WorldGame(':memory:',{seed});t.after(()=>game.close());
    const {read,send,visit,walk}=journey(game);
    const home=read().scene.here;
    const layout={furniture:['chest','stool','basket'],rules:[]};
    send(game.plan(solo,0,{name,template:'workshop',layout}).action!);
    const dark=visit(name),gate=dark.scene.exits[0]!;
    const idea={name:'打包间',way:gate.side,style};
    assert.equal(game.annex(solo,dark.state.version,idea).reason,'need_light');
    send({type:'lamp'});
    const before=read(),at=before.state.version;
    const blocked=game.annex(solo,at,idea);
    assert.equal(blocked.reason,'blocked_layout');
    assert.ok(!blocked.action);
    const choices=before.scene.roomWays;
    assert.deepEqual(dark.scene.roomWays,[]);
    assert.ok(choices.length>=3 && !choices.includes(gate.side));
    for (const way of choices) assert.ok(game.annex(solo,at,{...idea,way}).action,seed+' '+way);
    const action=game.annex(solo,at,{...idea,way:'up'}).action!;
    for(const invalid of [{...action,idea},{...action,zone:'wrong'},{...action,from:home.id}]) send(invalid,false);
    assert.throws(()=>game.preview({...solo,expectedVersion:at,action:{...action,idea:{...idea,reward:99}}}),/invalid_action/);
    assert.deepEqual(read(),before);
    const changed=send(action);
    assert.throws(()=>game.annex(solo,at,idea),/stale_version/);
    assert.deepEqual(changed.scene.exits,before.scene.exits);
    const stairs=changed.scene.space.connections[0]!;
    assert.notEqual(stairs.side,gate.side);
    assert.ok(!changed.scene.roomWays.includes(stairs.side) && !changed.scene.roomWays.includes('up'));
    send(action,false);
    assert.deepEqual(read().scene,changed.scene);
    const upper=walk(idea.name);
    assert.ok(!upper.scene.roomWays.includes('down'));
    send(action,false);
    walk(name);
    assert.equal(visit(home.name).scene.here.id,home.id);
    assert.equal(visit(name).scene.space.foot.key,gate.gate.key);
  }
});

test('新通路可以带来一份委托。约人地点可选，查旧屋里的同类物件不能代交，记号要到新屋细看',t=>{
  for(const [i,c] of cases.entries()) {
    const kit=structuredClone(library);
    const sign=kit.signs[i]!,work=kit.errands[i]!;
    sign.id='note'+i;work.id='task'+i;work.reward=5+i;
    const game=new WorldGame(':memory:',{seed:c.seed,kit});t.after(()=>game.close());
    const {read,send,walk,addition}=settle(game,c);
    const before=read(),at=before.state.version;
    const clue={on:c.on,sign:sign.id},event={motive:work.id,speaker:i?'there':'here'};
    const planned=game.annex(solo,at,{...addition,clue,event});
    assert.ok(planned.action && !planned.fallback);
    const preview=game.preview({...solo,expectedVersion:at,action:planned.action});
    assert.ok('after' in preview);
    const text=preview.proposal!.join('');
    const meeting=i?c.name:c.room;
    assert.ok(text.includes(meeting) && text.includes(work.role) && text.includes(work.reward+' 份魂'));
    assert.ok(!text.includes(sign.text) && !kit.people.some(n=>text.includes(n)));
    assert.deepEqual(read(),before);
    const opened=send(planned.action);
    assert.equal(opened.scene.job===null,!!i);
    assert.equal(opened.scene.space.marks.length,i?0:1);
    if (i) walk(c.name);
    const job=read().scene.job!;
    assert.equal(job.originName,meeting);
    assert.equal(job.place,c.name);
    assert.equal(job.ready,false);
    assert.equal(job.accepted,false);
    const accepted=send({type:'accept',id:job.id});
    assert.equal(accepted.scene.space.foot.key,accepted.scene.space.marks.find(m=>m.name===job.person)!.front.key);
    if (i) walk(c.room);
    const wrong=send({type:'study',id:c.on});
    assert.equal(wrong.scene.jobs.find(j=>j.id===job.id)?.ready,false);
    assert.ok(!wrong.scene.space.facts.includes(sign.text));
    send({type:'report',id:job.id},false);
    const inside=walk(c.name);
    assert.ok(!inside.scene.space.facts.includes(sign.text));
    assert.equal(inside.scene.here.roomLight,null);
    const proof=send({type:'study',id:c.on});
    assert.ok(proof.scene.space.facts.includes(sign.text+'记号指向'+c.room));
    if(!i) {
      send({type:'report',id:job.id},false);
      assert.ok(proof.scene.errandStep?.label.includes(c.room));
      walk(c.room);
    }
    const paid=send({type:'report',id:job.id});
    assert.equal(paid.state.jug,before.state.jug+work.reward);
    assert.equal(paid.scene.job?.paid,true);
    assert.deepEqual(paid.items,before.items);
    send({type:'report',id:job.id},false);
  }
});

test('在本楼认路。未见的新房熄灯后不误指来路，已走过后可在暗处逐段折返，查同名不重建',t=>{
  for(const [seed,name,room,way,target] of [['细雨傍晚','画室','版画库','east','调色间'],['抄表日','水站','水房','down','机房']] as const) {
    const game=new WorldGame(':memory:',{seed});t.after(()=>game.close());
    const {read,send,walk,visit}=journey(game);
    read();
    send(game.plan(solo,0,{name,template:'resthouse',zones:[{id:'rear',name:room,from:'entry',way,style:'stone'}]}).action!);
    visit(name);send({type:'lamp'});walk(room);
    const plan=(request:unknown)=>game.annex(solo,read().state.version,request);
    const idea={name:target,way:read().scene.roomWays[0],style:'timber'};
    const action=plan(idea).action!;
    send(action);
    const route=plan({name:target}).existing;
    assert.ok(route && !route.visited && !route.here && route.step && route.step.label.includes(target));
    const duplicate={...idea,name:target.split('').join(' '),way:'west'};
    assert.deepEqual(plan(duplicate).existing,route);
    send({...action,idea:{...action.idea,name:duplicate.name}},false);
    const dark=send({type:'lamp'});
    assert.deepEqual(dark.scene.space.connections.map(c=>c.name),[name]);
    assert.deepEqual(plan(idea).existing,{...route,step:null});
    assert.equal(plan({name:'别处'}).reason,'unknown_place');
    send({type:'lamp'});
    const passage=read().scene.space.links.find(l=>l.from==='rear')!.path[3]!;
    const halfway=send({type:'walk',to:[passage.x,passage.y,passage.z].join(',')});
    assert.equal(halfway.scene.space.deck,null);
    assert.deepEqual(halfway.scene.roomWays,[]);
    assert.equal(plan(idea).existing?.step?.action.to,route.step.action.to);
    send({type:'lamp'});
    assert.equal(plan(idea).existing?.step,null);
    send({type:'lamp'});
    send(route.step.action);
    const arrived=plan(idea);
    assert.ok(arrived.existing?.here && arrived.existing.visited && !arrived.action);
    send({type:'lamp'});walk(room);walk(name);
    const back=plan({name:target}).existing!;
    assert.equal(back.id,route.id);
    assert.ok(back.step && back.step.label.includes(room));
    assert.equal(send(back.step.action).scene.space.name,room);
    const last=plan(duplicate).existing!;
    assert.equal(send(last.step!.action).scene.space.name,target);
    assert.equal(read().scene.roomRoutes.length,3);
  }
});

test('离线从现有工坊或休息室找房间。换用途后按资料布置，委托取实际物件，已有委托只保留新屋与线索',t=>{
  for(const [i,seed] of ['一楼窗纸','停工的车间'].entries()) {
    const kit=structuredClone(library);
    const purpose=kit.rooms.find(r=>r.name==='值夜室')!;
    purpose.name='清点室';
    purpose.furniture=i?['counter','stool','crate']:['barrel','basket','cot'];
    const game=new WorldGame(':memory:',{seed,kit});t.after(()=>game.close());
    const {read,send,visit,walk}=journey(game);
    const found=read().scene.exits.find(p=>kit.places.some(t=>t.kind==='room' && p.name.endsWith(t.name)))!;
    visit(found.name);send({type:'lamp'});
    const old=read(),n=old.state.version;
    const input={name:'南库',way:old.scene.roomWays[0],purpose:purpose.name,style:purpose.styles[i],event:'auto'};
    const plan=game.annex(solo,n,input);
    assert.ok(plan.action && !plan.fallback);
    assert.deepEqual(game.annex(solo,n,input),plan);
    const {idea}=plan.action;
    assert.ok(idea.clue && purpose.furniture.includes(idea.clue.on));
    assert.ok(idea.event && kit.errands.some(e=>e.id===idea.event!.motive));
    assert.deepEqual(read(),old);
    const job=send(plan.action).scene.job!;
    assert.equal(job.inside?.on,idea.clue.on);
    send({type:'accept',id:job.id});
    const room=walk(input.name);
    assert.deepEqual(room.scene.space.parts.map(p=>p.id).sort(),purpose.furniture.toSorted());
    assert.match(room.scene.space.facts,/清点室/);
    assert.ok(!kit.signs.some(s=>room.scene.space.facts.includes(s.text)));
    const another=game.annex(solo,room.state.version,{...input,name:'北库',way:room.scene.roomWays[0]});
    assert.ok(another.action && another.fallback && !another.action.idea.event && another.action.idea.clue);
    assert.equal(another.reason,'invalid_event');
    const again=send(another.action);
    assert.deepEqual(again.scene.jobs,room.scene.jobs);
    assert.deepEqual(again.scene.space.parts,room.scene.space.parts);
    const more=walk('北库');
    assert.equal(more.scene.job,null);
    const studied=send({type:'study',id:another.action.idea.clue.on});
    assert.ok(studied.scene.space.facts.includes('记号指向南库'));
    assert.equal(studied.scene.jobs.find(j=>j.id===job.id)?.ready,false);
    walk(input.name);send({type:'study',id:idea.clue.on});walk(found.name);
    assert.equal(send({type:'report',id:job.id}).scene.job?.paid,true);
  }
});

test('第一次铺楼也使用问路的同名规则，避免同一门牌领向两间屋',t=>{
  for(const [seed,a,b] of [['北坡','晒药房','晒 药房'],['桥上的人','侧屋B','侧屋ｂ']] as const) {
    const game=new WorldGame(':memory:',{seed});t.after(()=>game.close());
    const {read,send,visit}=journey(game);read();
    const first={id:'a',from:'entry',name:a,way:'north',style:'stone'};
    const second={id:'b',from:'entry',name:b,way:'south',style:'timber'};
    const idea={name:'药铺',template:'workshop',zones:[first]};
    assert.ok(game.plan(solo,0,{...idea,zones:[first,second]}).fallback);
    assert.ok(game.plan(solo,0,{...idea,name:b}).fallback);
    send(game.plan(solo,0,idea).action!);
    visit(idea.name);send({type:'lamp'});
    const old=game.annex(solo,read().state.version,{name:b}).existing;
    assert.equal(old?.name,a);
    assert.equal(send(old!.step!.action).scene.space.name,a);
  }
});

test('生成的楼面避开入口和同名用途，已带编号的门牌也能分别问路、来回走',t=>{
  for(const [seed,stem,title,names] of [
    ['装货区','东','仓库',['东仓库','东 仓库','东仓库２']],
    ['临河会场','B','座',['ｂ座','B 座','b座 3']],
  ] as const) {
    const kit=structuredClone(library);
    for (const region of kit.regions) region.stems=[stem];
    for (const place of kit.places) if (place.kind==='town') place.name=title;
    kit.rooms.forEach((r,i)=>r.name=names[i%names.length]!);
    const game=new WorldGame(':memory:',{seed,kit});t.after(()=>game.close());
    const {read,send,walk}=journey(game);
    const entry=read().scene.space;
    assert.equal(entry.name,stem+title);
    assert.ok(entry.connections.length>=3);
    send({type:'lamp'});
    const ask=(name:string)=>game.annex(solo,read().state.version,{name}).existing;
    for (const door of entry.connections) {
      const route=ask(door.name.normalize('NFKC').replaceAll(' ','').toLowerCase());
      assert.equal(route?.step?.action.to,door.to);
      assert.equal(send(route!.step!.action).scene.space.name,door.name);
      assert.equal(ask(door.name)?.here,true);
      assert.equal(walk(entry.name).scene.space.deck?.id,'entry');
    }
  }
});

test('街名词根只差空格、全半角或大小写时，每个路口仍能按名找到正确的出口',async t=>{
  for(const [seed,stems] of [
    ['晨间车站',['老城','老 城']],['河谷入口',['Land','ｌＡＮＤ']],
  ] as const) {
    const kit=structuredClone(library);
    for (const region of kit.regions) region.stems=[...stems];
    for (const place of kit.places) place.name='路口';
    const game=new WorldGame(':memory:',{seed,kit});t.after(()=>game.close());
    const {read,send}=journey(game);
    const {here,exits}=read().scene;
    const ask=conversation(game);
    for (const exit of exits) {
      const name=exit.name.normalize('NFKC').replaceAll(' ','').toLowerCase();
      const match=game.plan(solo,0,{name}).existing;
      assert.equal(match?.id,exit.id,seed+' '+exit.name);
      const {page}=await ask({place:{name}},'怎么去'+name+'？');
      assert.deepEqual(page.offer?.action,exit.action);
    }
    const house=exits.find(e=>e.settled)!;
    const there=send({type:'go',to:house.id});
    assert.equal(game.plan(solo,there.state.version,{name:here.name}).existing?.id,here.id);
    assert.equal(send({type:'go',to:here.id}).scene.here.id,here.id);
  }
});

test('街面有空位而资料里的街名已经用完，替代地点仍可试建、取消和确认',async t=>{
  for(const [seed,stem,part] of [['取货单','南','货站'],['海滨路','冰','旧店']] as const) {
    const kit=structuredClone(library);
    for (const region of kit.regions) region.stems=[stem];
    for (const place of kit.places) place.name=part;
    const game=new WorldGame(':memory:',{seed,kit});t.after(()=>game.close());
    const {read,send,visit}=journey(game);
    const before=read(),request={name:'小店',template:'missing'};
    assert.ok(before.scene.templates.length);
    const plan=game.plan(solo,0,request);
    assert.ok(plan.fallback && plan.action,seed+' '+plan.reason);
    const {name}=plan.action.idea;
    assert.ok(game.preview({...solo,expectedVersion:0,action:plan.action}).turn);
    assert.deepEqual(read(),before);
    const {page}=await conversation(game)({place:request},'能找一家小店吗？');
    assert.deepEqual(page.offer?.action,plan.action);
    const confirmed=send(plan.action);
    const address=game.plan(solo,confirmed.state.version,{name}).existing;
    assert.equal(visit(name).scene.here.id,address?.id);
  }
});

test('资料带符号、标点或长说明时，自动街名和门牌都可以再输入，入屋后才显示完整用途',t=>{
  for(const [seed,stem,part,purpose] of [
    ['花园','沿河（北）','茶座','茶水间（外带）'],
    ['鹅卵石','🐚','🐟','☁️'],
    ['糖浆','楼上住户服务中心专用的联络备件登记和转运','书铺','楼下读者暂时寄放当季刊物和参考书籍的休息室'],
  ] as const) {
    const kit=structuredClone(library);
    for(const region of kit.regions) region.stems=[stem];
    for(const place of kit.places) place.name=part;
    for(const room of kit.rooms) room.name=purpose;
    const game=new WorldGame(':memory:',{seed,kit});t.after(()=>game.close());
    const {read,send,walk}=journey(game);
    const {here,exits,space}=read().scene;
    for(const {name,id} of [here,...exits]) assert.equal(game.plan(solo,0,{name}).existing?.id,id,seed+' '+name);
    const alt=game.plan(solo,0,{name:'小店',template:'missing'});
    assert.ok(alt.action && game.preview({...solo,expectedVersion:0,action:alt.action}).turn);
    assert.ok(!space.facts.includes(purpose));
    send({type:'lamp'});
    for(const {name} of space.connections) {
      assert.match(name,/^[\p{L}\p{N}· ]{1,18}$/u);
      const route=game.annex(solo,read().state.version,{name}).existing;
      assert.ok(route?.step);
      assert.ok(send(route.step.action).scene.space.facts.includes(purpose));
      walk(here.name);
    }
  }
});

test('同名用途按方向、样式与记号所在的实物选房，模型提案与离线试建用同一份家具',async t=>{
  for (const [seed,purpose,way,style,on] of [
    ['换班','接待处','down','stone','basket'],['雨点','修理间','up','timber','chest'],
  ] as const) {
    const kit=structuredClone(library);
    for(const room of kit.rooms) room.name=purpose;
    const choices=kit.rooms.filter(r=>r.levels.includes(way) && r.styles.includes(style));
    const game=new WorldGame(':memory:',{seed,kit});t.after(()=>game.close());
    const {read,send,visit,walk}=journey(game);
    read();send(game.plan(solo,0,{name:'沿河商店',template:'workshop'}).action!);
    visit('沿河商店');
    const lit=send({type:'lamp'});
    const input={name:'北间',purpose,way,style};
    const auto=game.annex(solo,lit.state.version,{...input,event:'clue'});
    assert.ok(auto.action && auto.action.idea.clue);
    assert.ok(choices.some(r=>r.furniture.includes(auto.action!.idea.clue!.on)));
    const annex={...input,clue:{on,sign:kit.signs[0]!.id}};
    const plan=game.annex(solo,lit.state.version,annex);
    assert.ok(plan.action,seed+' '+plan.reason);
    const {page}=await conversation(game)({annex});
    assert.deepEqual(page.offer?.action,plan.action);
    send(plan.action);
    const room=walk(input.name).scene.space;
    assert.ok(choices.some(r=>r.furniture.includes(on) && r.furniture.length===room.parts.length &&
      room.parts.every(p=>r.furniture.includes(p.id))));
    if (on==='chest') send({type:'lid',open:true});
    assert.ok(send({type:'study',id:on}).scene.space.facts.includes(kit.signs[0]!.text));
  }
});

test('绕到入口旁边、正上方或正下方。同名指回原路，改名不能重叠放第二间屋',t=>{
  for(const [seed,shop,a,b,c,first,second,third,back] of [
    ['翻印','书报铺','裁纸间','晒版间','收件间','east','north','west','south'],
    ['余温','织毯店','缝纫室','晾晒间','织线间','east','up','west','down'],
    ['瓷土','陶坊','釉料间','成品库','模具间','south','west','north','east'],
    ['补胶','修伞铺','上胶室','伞面库','收货处','west','down','east','up'],
  ] as const) {
    const game=new WorldGame(':memory:',{seed});t.after(()=>game.close());
    const {read,send,visit,walk}=journey(game);
    const layout={furniture:['basket','stool','crate'],rules:[]};
    read();
    const plan=game.plan(solo,0,{name:shop,template:'workshop',layout,zones:[
      {id:'a',from:'entry',name:a,way:first,style:'stone',layout},
      {id:'b',from:'a',name:b,way:second,style:'timber',layout},
      {id:'c',from:'b',name:c,way:third,style:'stone',layout},
    ]});
    assert.ok(plan.action && !plan.fallback,seed);
    send(plan.action);visit(shop);
    const start=send({type:'lamp'}).scene.space.deck;
    walk(a);walk(b);walk(c);
    const before=read();
    assert.ok(!before.scene.roomWays.includes(back));
    const build=(name:string)=>game.annex(solo,before.state.version,{name,way:back,style:'timber'});
    assert.equal(build(c+'旁').reason,'blocked_layout');
    const old=build(shop);
    assert.ok(!old.action && old.existing?.step?.label.endsWith(b));
    assert.deepEqual(read(),before);
    for(const name of [b,a,shop]) {
      const route=game.annex(solo,read().state.version,{name:shop}).existing;
      assert.ok(route?.step);
      assert.equal(send(route.step.action).scene.space.name,name);
    }
    assert.deepEqual(read().scene.space.deck,start);
  }
});

test('整栋确认过的门牌在灯下能逐段问路，折返后仍在。未到过的房间只列名字，暗处不泄露近路',async t=>{
  for(const [seed,shop,via,target,way,next] of [
    ['浅滩来信','帘布店','收件间','值夜室','east','north'],
    ['林梢的雪','图册店','晒图间','小客房','up','south'],
    ['瓷花','瓷器展廊','装箱处','器物库','west','down'],
  ] as const) {
    const game=new WorldGame(':memory:',{seed});t.after(()=>game.close());
    const {read,send,visit,walk}=journey(game);
    const layout={furniture:['basket','stool','crate'],rules:[]};
    read();
    const plan=game.plan(solo,0,{name:shop,template:'workshop',layout,zones:[
      {id:'a',from:'entry',name:via,way,style:'stone',layout},
      {id:'b',from:'a',name:target,way:next,style:'timber',layout,
        clues:[{on:'crate',sign:library.signs[0]!.id,leads:'a'}]},
    ]});
    assert.ok(plan.action && !plan.fallback);
    send(plan.action);
    const dark=visit(shop);
    assert.ok(!dark.scene.roomRoutes.some(r=>r.name===target));
    const {scene}=send({type:'lamp'});
    const ask=()=>game.annex(solo,read().state.version,{name:target}).existing;
    const first=ask();
    assert.ok(first?.step && !first.visited && first.step.label.endsWith(via),seed);
    assert.ok(!scene.space.facts.includes(target));
    assert.notEqual(scene.roomKinds.find(r=>r.name===target)!.suggestion,target);
    const {page,prompt}=await conversation(game)({annex:{name:target}},'去'+target+'怎么走？');
    assert.deepEqual(page.offer?.action,first.step.action);
    assert.ok(!prompt.includes(library.signs[0]!.text));
    assert.equal(send(first.step.action).scene.space.name,via);
    assert.equal(ask()?.visited,false);
    walk(shop);
    assert.deepEqual(ask(),first);
    send(first.step.action);
    assert.equal(send(ask()!.step!.action).scene.space.name,target);
    assert.ok(ask()?.visited);
  }
});

// 测试先从生成图选取楼层，交给玩家的问路结果仍只能来自当时所见。
function sideRoom(seed:string) {
  const map=generateMap(seed,library),space=map.sites[map.start]!.space;
  const up=space.links.find(l=>l.from==='entry' && l.way==='up')!;
  const low=space.links.find(l=>l.from==='entry' && l.way==='down')!;
  const wing=space.links.find(l=>l.from===low.to)!;
  const name=(id:string)=>space.decks.find(d=>d.id===id)!.name;
  return {start:name(up.to),via:name(low.to),hidden:name(wing.to)};
}

test('算法生成的楼里，记住走过的门前所见，不把尚未探到的房间写进问路表。留空照样可以试建',t=>{
  for(const seed of ['梯间转镜0','梯间转镜4']) {
    const {start,via:passed,hidden}=sideRoom(seed);
    const game=new WorldGame(':memory:',{seed});t.after(()=>game.close());
    const {read,send,walk}=journey(game);
    const entry=read().scene.space.name;
    send({type:'lamp'});
    const {scene}=walk(start);
    const ask=(name:string)=>game.annex(solo,read().state.version,{name});
    assert.ok(!scene.roomRoutes.some(r=>r.name===hidden));
    assert.equal(ask(hidden).reason,'unknown_place');
    const kind=scene.roomKinds.find(r=>r.name===hidden)!;
    const way=scene.roomWays.find(w=>kind.levels.includes(w==='up'||w==='down'?w:'side'))!;
    assert.ok(way);
    const auto=game.annex(solo,read().state.version,{name:kind.suggestion,purpose:kind.name,way,style:kind.styles[0]});
    assert.ok(auto.action && !auto.existing,seed+' '+auto.reason);
    const first=ask(passed).existing;
    assert.ok(first?.step && !first.visited && first.step.label.endsWith(entry));
    send(auto.action);
    assert.equal(ask(hidden).reason,'unknown_place');
    assert.equal(send(first.step.action).scene.space.name,entry);
    walk(passed);
    assert.ok(ask(hidden).existing?.step);
    walk(entry);walk(start);
    assert.ok(ask(hidden).existing?.step?.label.endsWith(entry));
    assert.ok(!ask(hidden).existing?.visited);
    assert.ok(!read().scene.space.connections.some(c=>c.name===hidden));
  }
});

test('摸黑入屋再回街上，只记得来路。开灯看过后才记住隔壁的门牌，另支不借用见闻',async t=>{
  for(const seed of ['梯间转镜0','天色','夜班','沿街']) {
    const {via,hidden}=sideRoom(seed);
    const game=new WorldGame(':memory:',{seed});t.after(()=>game.close());
    const {read,walk,send}=journey(game);
    const entry=read().scene.here.name;
    const dark=walk(via);
    assert.equal(dark.scene.here.lit,false);
    assert.deepEqual(dark.scene.space.connections.map(c=>c.name),[entry]);
    const back=walk(entry);
    assert.ok(back.scene.here.lit);
    const known=(name:string)=>game.annex(solo,read().state.version,{name});
    assert.equal(known(hidden).reason,'unknown_place',seed);
    assert.ok(known(via).existing?.visited);
    const ask=conversation(game);
    const before=await ask({annex:{name:hidden}},'还有别的去处吗？');
    assert.ok(!before.page.offer && !before.prompt.includes(hidden));
    game.branch(solo,back.state.version,'unseen');
    walk(via);send({type:'lamp'});
    assert.ok(known(hidden).existing?.step);
    send({type:'lamp'});walk(entry);
    const route=known(hidden).existing;
    assert.ok(route?.step && !route.visited && route.step.label.endsWith(via));
    assert.deepEqual((await ask({annex:{name:hidden}})).page.offer?.action,route.step.action);
    assert.equal(game.annex({...solo,branchId:'unseen'},back.state.version,{name:hidden}).reason,'unknown_place');
  }
});

test('替换资料的用途能保留说明和符号，留空建议可以直接作门牌',t=>{
  for(const [seed,purpose] of [['灯台边','小客房（双床）'],['雪后','☁️-库房'],['晨光','☕']] as const) {
    const kit=structuredClone(library);
    kit.rooms.find(r=>r.name==='小客房')!.name=purpose;
    const game=new WorldGame(':memory:',{seed,kit});t.after(()=>game.close());
    const {read,send,visit,walk}=journey(game);
    read();send(game.plan(solo,0,{name:'小店',template:'workshop'}).action!);
    visit('小店');
    const {scene,state}=send({type:'lamp'});
    const {suggestion,styles}=scene.roomKinds.find(r=>r.name===purpose)!;
    const plan=game.annex(solo,state.version,{name:suggestion,purpose,style:styles[0],way:'up'});
    assert.ok(plan.action && plan.action.idea.purpose===purpose,seed+' '+plan.reason);
    send(plan.action);
    assert.ok(walk(suggestion).scene.space.facts.includes(purpose));
  }
});

test('替换用途后，留空建议按可见门牌去重，长名称给编号留出位置。按原名还能往返',t=>{
  const long='冲印工序检查专用隔间和印刷用纸样本仓库';
  for (const [seed,name,purpose] of [
    ['画眉','值 夜室','值夜室'],['深港','小客 房','小客房'],['浅褐','A间','ａ间'],
    ['工作服',long.slice(0,18),long],
  ] as const) {
    const kit=structuredClone(library);
    if (!kit.rooms.some(r=>r.name===purpose)) kit.rooms.find(r=>r.name==='小客房')!.name=purpose;
    const game=new WorldGame(':memory:',{seed,kit});t.after(()=>game.close());
    const {read,send,visit,walk}=journey(game);
    read();send(game.plan(solo,0,{name,template:'workshop'}).action!);
    assert.deepEqual(visit(name).scene.roomKinds,[]);
    const {scene,state}=send({type:'lamp'});
    const {suggestion}=scene.roomKinds.find(r=>r.name===purpose)!;
    assert.equal(suggestion,purpose.slice(0,16)+' 2');
    const idea={name:suggestion,way:'up',style:'timber',purpose};
    const plan=game.annex(solo,state.version,idea);
    assert.ok(plan.action && !plan.existing);
    send(plan.action);
    assert.equal(walk(suggestion).scene.space.name,suggestion);
    const back=game.annex(solo,read().state.version,{name});
    assert.ok(back.existing?.step);
    assert.equal(send(back.existing.step.action).scene.space.name,name);
  }
});

test('问已知门牌也核对字段。夹带起点或报酬的提案不会变成走一步的建议',async t=>{
  for (const seed of ['坡地花圃','换班时间']) {
    const game=new WorldGame(':memory:',{seed});t.after(()=>game.close());
    const {read}=journey(game),speak=conversation(game);
    const {name,way}=read().scene.space.connections[0]!;
    const before=read();
    for(const annex of [{name,from:'entry'},{name,event:{reward:999}},{name,style:'stone',way,extra:true},
      {name,style:'timber',way,layout:{furniture:[]}}, {name,way,style:'stone',event:'clue'}]) {
      const answer=(await speak({annex})).page;
      assert.ok(answer.corrected && !answer.offer,seed+' '+JSON.stringify(annex));
    }
    const known=(await speak({annex:{name}})).page;
    assert.ok(known.offer?.action.type==='walk');
    assert.equal(known.text.split(name).length,2,'一步可达时不用把同一个名字说两次');
    assert.deepEqual(read().scene,before.scene);
  }
});

test('街面旧址与楼内门牌同样核对问路字段。离线组合和正常问路仍返回已有地点',async t=>{
  for (const seed of ['衣料铺前','远灯']) {
    const g=new WorldGame(':memory:',{seed});t.after(()=>g.close());
    const {read}=journey(g),ask=conversation(g),before=read();
    const door=before.scene.exits.find(e=>e.settled)!;
    const name=door.name,building={name,template:'workshop',
      zones:[{id:'a',from:'entry',name:'夹层',way:'up',style:'stone'}]};
    for (const place of [{name,reward:77},{...building,from:'entry'},
        {...building,event:{reward:5}},{...building,event:'auto'}]) {
      const {page}=await ask({place},'怎么回'+name+'？');
      assert.ok(page.corrected && !page.offer,seed+' '+JSON.stringify(place));
    }
    for (const place of [{name},building]) {
      const {page}=await ask({place});
      assert.deepEqual(page.offer?.action,door.action);
    }
    for (const event of ['clue','auto']) {
      assert.equal(g.plan(solo,0,{...building,event}).existing?.id,door.id);
      assert.equal(g.plan(solo,0,{...building,event,extra:true}).reason,'invalid_proposal');
    }
    assert.deepEqual(read().scene,before.scene);
    assert.deepEqual(read().state,before.state);
  }
});

test('四面被占时指出可以手动挪开的家具。搬开后再试，已有门位和楼梯不动，暗处不透露阻挡物',async t=>{
  for(const [seed,side,item] of [['路标9','east','counter'],['两季30','west','screen']] as const) {
    const g=new WorldGame(':memory:',{seed});t.after(()=>g.close());
    const {read,send,walk,visit}=journey(g);
    const source='里间',layout={furniture:['counter','screen','stool'],rules:[]};
    const building=g.plan(solo,read().state.version,{name:'装帧店',template:'workshop',zones:[
      {id:'first',name:source,from:'entry',way:'north',style:'timber',layout},
      {id:'second',name:'尽头',from:'first',way:'north',style:'stone',layout},
    ]});
    assert.ok(building.action && !building.fallback);
    send(building.action);visit('装帧店');send({type:'lamp'});walk(source);
    // 通过正常摆放占住东西两面，南北两面保留既有通廊。
    for (const [id,u] of [['counter',8],['screen',0]] as const) {
      const p=g.placements(solo,read().state.version,id,0)
        .find(({x,y})=>occupied({id,x,y,angle:0}).some(([a,b])=>a===u && b===3))!;
      assert.ok(p,seed+' '+id);
      send({type:'arrange',id,x:p.x,y:p.y,angle:0});
    }
    const before=read(),scene=before.scene;
    assert.deepEqual(scene.roomWays,[]);
    assert.deepEqual(scene.blockedDoors.map(b=>b.side),['east','west']);
    const hit=scene.blockedDoors.find(b=>b.side===side)!;
    assert.equal(hit.id,item);
    assert.equal(hit.name,scene.space.parts.find(p=>p.id===item)!.name);
    const idea={name:'读书角',way:side,style:'timber'};
    const hint=await conversation(g)({annex:idea});
    assert.ok(!hint.page.offer && hint.page.text.includes(hit.name) && hint.prompt.includes(hit.name+'挡住'));
    assert.deepEqual(read().scene,scene);
    const choices=g.placements(solo,before.state.version,item,37);
    const tile=choices[0]!;
    assert.equal(tile.clearsDoor,true);
    for (const point of choices) {
      const trial=g.preview({...solo,expectedVersion:before.state.version,action:{type:'arrange',id:item,angle:37,x:point.x,y:point.y}});
      assert.ok(trial.turn);
    }
    const moved=send({type:'arrange',id:item,angle:37,x:tile.x,y:tile.y});
    assert.ok(moved.scene.roomWays.includes(side));
    assert.ok(!moved.scene.blockedDoors.some(b=>b.side===side));
    const action=g.annex(solo,moved.state.version,idea).action!;
    const linked=send(action);
    assert.deepEqual(linked.scene.space.links.slice(0,-1),before.scene.space.links);
    assert.deepEqual(linked.scene.space.parts,moved.scene.space.parts);
    walk(idea.name);walk(source);
    const dark=send({type:'lamp'});
    assert.deepEqual(dark.scene.blockedDoors,[]);
  }
});

test('模型在旧屋只提邻室和事件。越权字段、错层发言和穿楼无效，查房间按眼前可走的下一段提议',async t=>{
  for(const [i,c] of cases.entries()) {
    const game=new WorldGame(':memory:',{seed:c.seed});t.after(()=>game.close());
    const {read,send,walk,addition}=settle(game,c);
    const speak=conversation(game);
    const sign=library.signs[i]!,work=library.errands[i]!;
    const annex={...addition,clue:{on:c.on,sign:sign.id},event:{motive:work.id,speaker:'there'}};
    const before=read();
    const message='想从这里再去'+c.name+'，看看有没有人在查东西。';
    const attempt=await speak({annex},message);
    assert.match(attempt.prompt,/"annex".*name.*way.*style/);
    assert.ok(attempt.prompt.includes('leftOf') && attempt.prompt.includes('facing'));
    assert.ok(attempt.prompt.includes(work.id) && attempt.prompt.includes(sign.id) && !attempt.prompt.includes(sign.text));
    const answer=attempt.page;
    assert.ok(answer.offer?.action.type==='annex' && !answer.offer.fallback);
    assert.deepEqual(answer.offer.action,game.annex(solo,before.state.version,annex).action);
    assert.ok(answer.text.includes('待确认') && answer.text.includes(c.name) && answer.text.includes(work.role));
    assert.ok(!answer.text.includes(sign.text));
    for (const bad of [{...annex,x:0},{...annex,from:'entry'},{...annex,reward:450},
      {...annex,event:{...annex.event,reward:70}},{...annex,event:'auto'},
      {...annex,clue:{...annex.clue,on:'chest'}},{...annex,clue:{...annex.clue,leads:'entry'}},
      {...annex,layout:{...annex.layout,rules:[...annex.layout.rules,{item:c.on,relation:'rightOf',target:'cot'}]}}]) {
      const reply=(await speak({annex:bad},message)).page;
      assert.ok(reply.corrected && !reply.offer);
    }
    const blocked=await speak({annex:{...annex,way:before.scene.space.connections[0]!.way}},message);
    assert.ok(!blocked.page.offer && blocked.page.text.includes('可以试试'));
    assert.deepEqual(read().scene,before.scene);
    assert.deepEqual(read().state,before.state);
    const built=send(answer.offer.action);
    assert.equal(built.scene.job,null);
    const talk=await speak(prose('我就等你过来了。',{op:'talk',who:'missing'}));
    assert.ok(!talk.page.speaker && !talk.page.offer && !talk.prompt.includes(sign.text));
    walk(c.site);
    const back=await speak({annex:{name:c.name}},'去'+c.name+'怎么走？');
    const first=back.page.offer!;
    assert.ok(first.action.type==='walk' && first.address);
    assert.ok(first.label.includes(c.room) && first.label.includes(c.name));
    assert.equal(send(first.action).scene.space.name,c.room);
    const last=await speak({annex},'这里的路怎么走？');
    assert.ok(last.page.offer?.action.type==='walk' && last.page.offer.address===first.address);
    const there=send(last.page.offer.action);
    const job=there.scene.job!;
    assert.ok(job && !job.ready);
    const premature=await speak(prose(sign.text));
    assert.ok(premature.page.text===sign.text && !premature.prompt.includes(sign.text) && !read().scene.job?.ready);
    send({type:'study',id:c.on});
    assert.ok((await speak.inspect()).prompt.includes(sign.text));
    send({type:'lamp'});
    const unseen=await speak({annex:{...addition,name:'休息间'}});
    assert.ok(!unseen.page.offer && !unseen.prompt.includes(sign.text) && !unseen.prompt.includes(job.person));
    assert.ok(!unseen.prompt.includes('leftOf'));
  }
});

test('半途重开仍在同一踏步。分支各留一屋，迁档重算提案、保留记号的替代方案和指路页',async t=>{
  const root=mkdtempSync(join(tmpdir(),'room-journey-'));
  t.after(()=>rmSync(root,{recursive:true,force:true}));
  for (const [i,c] of cases.entries()) {
    const file=join(root,i+'.sqlite'),game=new WorldGame(file,{seed:c.seed});
    const {read,send,addition}=settle(game,c);
    const speak=conversation(game);
    const start=read(),at=start.state.version;
    const alt={...solo,branchId:'other'};
    game.branch(solo,at,alt.branchId);
    const before=journey(game,alt.branchId);
    const otherName='小厨房';
    before.send(game.annex(alt,at,{...addition,name:otherName,event:'clue'}).action!);
    before.walk(otherName);
    const annex={...addition,clue:{on:c.on,sign:library.signs[i]!.id},event:{motive:library.errands[i]!.id,speaker:'here'}};
    const page=(await speak({annex})).page;
    const action=page.offer!.action;
    const opened=send(action);
    const another={...annex,name:'茶室',way:opened.scene.roomWays[0]};
    const fallback=(await speak({annex:another})).page;
    assert.ok(fallback.offer?.fallback && fallback.offer.action.type==='annex' && !fallback.offer.action.idea.event);
    assert.ok(fallback.text.includes('委托无法安排') && !fallback.text.includes(library.signs[i]!.text));
    send(fallback.offer.action);
    assert.equal(read().scene.job?.id,opened.scene.job?.id);
    const route=(await speak({annex:{name:c.name}})).page;
    const preview=game.preview({...solo,action:route.offer!.action,expectedVersion:read().state.version});
    assert.ok(preview.turn?.path);
    const path=preview.turn.path;
    const middle=path[Math.floor(path.length/2)]!;
    const half=send({type:'walk',to:middle.key});
    assert.equal(half.scene.space.deck,null);
    assert.deepEqual(half.scene.roomWays,[]);
    assert.ok(!game.annex(solo,half.state.version,another).action);
    const forward=(await speak({annex:{name:c.name}})).page.offer!;
    const back=(await speak({annex:{name:c.room}})).page.offer!;
    assert.notDeepEqual(forward.action,back.action);
    const a=read(),b=before.read();
    assert.equal(b.scene.space.name,otherName);
    assert.ok(!a.scene.roomRoutes.some(r=>r.name===otherName) && !b.scene.roomRoutes.some(r=>r.name===c.name));
    game.close();
    const archive=pack(file);
    assert.equal(check(archive).pages,5);
    const destination=join(root,'重开 旅程 '+i),copy=join(destination,'world.sqlite');
    restore(archive,destination);
    assert.deepEqual(pack(copy),archive);
    const next=new WorldGame(copy);
    assert.deepEqual(next.open(solo),a);
    assert.deepEqual(next.open(alt),b);
    const arrived=next.act({...solo,actionId:'after',expectedVersion:a.state.version,action:forward.action});
    assert.equal(arrived.scene.space.name,c.name);
    next.close();
    for(const mutate of [
      (data:typeof archive.data)=>Object.assign(data.pages[0]!.offer!.action,{zone:'entry'}),
      (data:typeof archive.data)=>data.pages[0]!.text+='已领到魂。',
      (data:typeof archive.data)=>data.pages[1]!.offer!.label='委托已结清',
      (data:typeof archive.data)=>data.pages[2]!.offer!.address=back.address!,
      (data:typeof archive.data)=>data.pages[3]!.offer!.action=back.action,
      (data:typeof archive.data)=>Object.assign(data.branches[0]!.events.find(e=>e.action.type==='annex')!.action,{zone:'entry'}),
    ]) {
      const changed=structuredClone(archive);mutate(changed.data);
      changed.sha256=checksum(changed.data);
      assert.throws(()=>check(changed),/无效|不一致/);
    }
  }
});
