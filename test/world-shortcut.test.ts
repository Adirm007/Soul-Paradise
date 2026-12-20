import {checkStep} from './fixtures/world-space.ts';
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {WorldGame} from './fixtures/generated.ts';
import {occupied} from '../src/furniture.ts';
import {firstSpace,position,shortcut,walk as walkSpace,type Deck,type Side} from '../src/world/space.ts';
import {validSpace} from '../src/world/scene-space.ts';
import {margin} from '../src/world/town-layout.ts';
import {located} from '../src/world/scene-surfaces.ts';
import {check,checksum,pack,restore} from './fixtures/generated.ts';
import {conversation,journey,solo} from './fixtures/world-journey.ts';

test('宽入口接标准屋，从两端试建通廊时逐格反向一致，落脚各按自己的墙面',()=>{
  for (const width of [5,7]) {
    const space=firstSpace('走廊'+width,'大厅','room',['stool','crate','basket']);
    const root=space.decks[0]!;
    root.layout={version:2,fallback:false,items:[]};
    root.halfWidth=width;root.observed=true;
    const add=(id:string,x:number,z:number,w=4):Deck=>{
      const d={...root,id,name:id,x,z,halfWidth:w};
      space.decks.push(d);space.seen.push(id);return d;
    };
    const a=add('a',0,-14,width),b=add('b',width+12,-14),c=add('c',width+12,0);
    const link=(from:Deck,to:Deck,side:Side)=>space.links.push({from:from.id,to:to.id,way:side,side,
      path:Array.from({length:9},(_,n)=>located(margin(from,side),side,0,n))});
    link(root,a,'north');link(a,b,'east');link(b,c,'south');
    assert.ok(validSpace(space));
    const there=shortcut(space,c.id,'长窗')!;
    assert.ok(there && validSpace(there.next));
    assert.deepEqual(there.link.path[0],margin(root,'east'));
    assert.deepEqual(there.link.path.at(-1),margin(c,'west'));
    space.foot=margin(c,'west');
    const back=shortcut(space,root.id,'长窗')!;
    assert.ok(back && validSpace(back.next));
    assert.deepEqual(back.link.path,there.link.path.toReversed());
    assert.deepEqual(walkSpace(back.next,position(margin(root,'east')),true)?.map(p=>p.key),
      back.link.path.slice(1).map(position));
    assert.equal(space.links.length,3);
  }
});

const routes=[
  ['玻璃拼花','玻璃店','样品间','彩绘室','磨边间','north','east','south','west'],
  ['黄油面包','面包店','配料间','晾架间','包装间','east','up','west','down'],
  ['版画课','画室','颜料间','冲洗间','暗房','west','down','east','up'],
  ['旅人车票','驿站','候车厅','热水间','行李间','south','west','north','east'],
] as const;
type Route=typeof routes[number];
const layout={furniture:['crate','basket','stool'],rules:[]};
function proposal([,name,a,b,c,first,second,third]:Route) {
  return {name,template:'workshop',layout,zones:[
    {id:'a',name:a,from:'entry',way:first,style:'stone',layout},
    {id:'b',name:b,from:'a',way:second,style:'timber',layout},
    {id:'c',name:c,from:'b',way:third,style:'stone',layout},
  ]};
}
function explore(game:WorldGame,route:Route) {
  const [,name,a,b,c]=route;
  const trip=journey(game),{read,send,visit,walk}=trip;
  read();
  const plan=game.plan(solo,0,proposal(route));
  assert.ok(plan.action && !plan.fallback);
  send(plan.action);visit(name);
  const entry=send({type:'lamp'});
  walk(a);walk(b);walk(c);
  return {...trip,entry};
}

test('绕三个房间到隔壁或楼上楼下，预览和确认近路不移人、不换屋，逐级走回再沿原路绕一圈',t=>{
  for(const route of routes) {
    const [seed,name,a,b,c,,,,way]=route;
    const game=new WorldGame(':memory:',{seed});t.after(()=>game.close());
    const {read,send,walk,entry}=explore(game,route);
    const before=read(),n=before.state.version;
    const ask=()=>game.annex(solo,read().state.version,{name}).existing!;
    assert.ok(ask().step?.label.endsWith(b));
    const stop=before.scene.shortcuts?.find(r=>r.name===name);
    assert.ok(stop,seed+' 没有近路');
    assert.equal(stop.way,way);
    assert.equal(stop.legs,3);
    const trial=game.preview({...solo,expectedVersion:n,action:stop.action});
    assert.ok(trial.turn && trial.passage);
    assert.equal(trial.passage.way,way);
    assert.equal(trial.passage.level,entry.scene.space.level);
    assert.deepEqual(trial.passage.center,{x:0,y:0,z:0});
    assert.equal(trial.detour?.name,name);
    assert.deepEqual(trial.detour?.via.map(d=>d.name),[b,a]);
    assert.equal(trial.detour?.paths.length,3);
    assert.deepEqual(trial.detour?.paths[0],before.scene.space.links[0]!.path.toReversed());
    assert.deepEqual(trial.detour?.paths.at(-1),entry.scene.space.links[0]!.path.toReversed());
    assert.deepEqual(read(),before);
    const after=send(stop.action);
    assert.deepEqual(after.state,{...before.state,version:n+1});
    assert.equal(after.scene.space.name,c);
    assert.deepEqual(after.scene.space.foot,before.scene.space.foot);
    assert.deepEqual(after.scene.space.parts,before.scene.space.parts);
    assert.deepEqual(after.scene.space.links.slice(0,-1),before.scene.space.links);
    assert.equal(after.scene.roomRoutes.length,4);
    assert.deepEqual(after.scene.shortcuts,[]);
    const link=after.scene.space.links.at(-1)!;
    assert.deepEqual(link.path,trial.passage.path);
    assert.equal(link.side,trial.passage.side);
    assert.equal(ask().step?.action.to,position(link.path.at(-1)!));
    const path=game.preview({...solo,expectedVersion:n+1,action:ask().step!.action}).turn?.path!;
    assert.ok(path.length>=link.path.length-1);
    for(const p of path) {
      const from=read().scene.space.foot;
      checkStep(p,from,after.scene.space.links);
      assert.ok(Math.abs(p.y-from.y)<=1);
      assert.equal(send({type:'walk',to:p.key}).scene.space.foot.key,p.key);
    }
    const back=read();
    assert.equal(back.scene.space.name,name);
    assert.deepEqual(back.scene.exits,entry.scene.exits);
    const foot=back.scene.space.foot.key;
    assert.deepEqual(back.scene.space.parts,entry.scene.space.parts.map(p=>({...p,near:p.front.key===foot})));
    assert.deepEqual(back.scene.shortcuts,[]);
    walk(a);walk(b);walk(c);walk(name);walk(c);
    assert.equal(read().state.ticks,before.state.ticks);
  }
});

test('同一座折返梯从上下两头试找，门位和逐级落点互为逆序。换楼时会利用不同墙面',t=>{
  const walls=new Set<string>();
  for(const route of [routes[1],routes[2]]) for (const suffix of ['','清晨','新邻居','冬日']) {
    const [seed,name,a,b,c]=route;
    const game=new WorldGame(':memory:',{seed:seed+suffix});t.after(()=>game.close());
    const {read,walk,send}=explore(game,route);
    const look=(target:string)=>{
      const {scene,state}=read();
      const stop=scene.shortcuts.find(r=>r.name===target)!;
      assert.ok(stop,seed+suffix);
      const trial=game.preview({...solo,expectedVersion:state.version,action:stop.action});
      assert.ok(trial.turn && trial.passage);
      assert.equal(stop.side,trial.passage.side);
      walls.add(stop.side);
      return {passage:trial.passage,action:stop.action};
    };
    const outward=look(name);
    walk(b);walk(a);walk(name);
    const back=look(c);
    assert.equal(back.passage.side,outward.passage.side);
    assert.deepEqual(back.passage.path,outward.passage.path.toReversed());
    assert.deepEqual(send(back.action).scene.space.links.at(-1)!.path,back.passage.path);
    walk(c);walk(name);
  }
  assert.ok(walls.size>1);
});

test('十间楼的折廊可以从九段缩为一段，接着开三道横门。街门占了对面就绕行',t=>{
  const ways=['east','east','east','east','south','west','west','west','west'];
  const name='石印作坊';
  const zones=ways.map((way,i)=>({id:'r'+i,name:'工间'+(i+1),from:i===0?'entry':'r'+(i-1),way,
    style:i===8?'terrace':'stone',layout}));
  for(const seed of ['寺院','南侧回廊','七道门','伸缩廊']) {
    const game=new WorldGame(':memory:',{seed});t.after(()=>game.close());
    const {read,send,visit,walk}=journey(game);
    read();
    const plan=game.plan(solo,0,{name,template:'workshop',layout,zones});
    assert.ok(plan.action && !plan.fallback);send(plan.action);visit(name);
    const entry=send({type:'lamp'});
    for(const d of zones) walk(d.name);
    const before=read();
    assert.equal(before.scene.space.deck!.style,'terrace');
    assert.ok(before.scene.roomWays.includes('up'));
    const higher={...solo,branchId:'higher'};
    game.branch(solo,before.state.version,higher.branchId);
    const extra=game.annex(higher,before.state.version,{name:'第十一间',way:'up',style:'stone'});
    assert.ok(extra.action&&!extra.fallback,extra.reason);
    const fork=journey(game,higher.branchId);
    assert.equal(fork.send(extra.action).scene.roomRoutes.length,11);
    assert.equal(fork.walk('第十一间').scene.space.floor,1);
    assert.equal(fork.walk('工间9').scene.space.floor,0);
    assert.deepEqual(read(),{...before,branches:[...before.branches,
      {branchId:higher.branchId,version:before.state.version+3}]});
    const end=before.scene.shortcuts[0];
    const blocked=entry.scene.exits.some(e=>e.side==='south');
    assert.equal(blocked,seed==='七道门'||seed==='伸缩廊');
    if (blocked) {
      assert.equal(end,undefined);
      send({type:'shortcut',from:before.scene.here.id,zone:'r8',to:'entry'},false);
      assert.equal(read().scene.roomRoutes.find(r=>r.name===name)?.step?.label,'向东到工间8');
    } else {
      assert.ok(end && end.legs===9);
      const preview=game.preview({...solo,expectedVersion:before.state.version,action:end.action});
      assert.ok(preview.turn && preview.detour);
      assert.deepEqual(preview.detour.via.map(d=>d.name),zones.slice(0,-1).reverse().map(d=>d.name));
      assert.equal(preview.detour.paths.length,9);
      send(end.action);assert.deepEqual(walk(name).scene.exits,entry.scene.exits);
      walk('工间9');
    }
    for(let i=1;i<=3;i++) {
      const south='工间'+(9-i),north='工间'+i;
      const r=walk(south).scene.shortcuts[0]!;
      assert.equal(r.legs,!end && i===1?7:3);
      assert.equal(r.name,north);
      assert.equal(send(r.action).scene.roomRoutes.length,10);
      walk(north);walk(south);
    }
    walk('工间5');walk('工间4');walk('工间3');walk('工间2');walk('工间1');
    assert.deepEqual(walk(name).scene.exits,entry.scene.exits);
  }
});

test('模型只能提议眼前可行的近路。普通问路照旧，确认后才改道，不能自定起点、楼层或报酬',async t=>{
  for(const route of [routes[0],routes[2]]) {
    const [seed,name,,b,c]=route;
    const game=new WorldGame(':memory:',{seed});t.after(()=>game.close());
    const {read,send}=explore(game,route);
    const talk=conversation(game),before=read();
    const {action,label}=before.scene.shortcuts[0]!;
    const old=await talk({annex:{name}},'回去怎么走？');
    assert.ok(old.page.offer?.action.type==='walk' && old.page.offer.label.endsWith(b));
    const request={shortcut:{name:name.split('').join(' ')}};
    const {page,prompt}=await talk(request,'能从'+c+'直接回到'+name+'吗？');
    assert.match(prompt,/"shortcut".*"name"/);
    assert.ok(page.offer && !page.corrected);
    assert.deepEqual(page.offer,{action,label});
    assert.match(page.text,/待确认.*近路/);
    const n=prompt.split('\n').find(line=>/^act\.\d+ /.test(line) && line.endsWith(label));
    assert.ok(n);
    assert.deepEqual((await talk({choice:Number.parseInt(n.slice(4))})).page.offer,page.offer);
    for (const other of [{name,reward:90},{name,from:'b'},{name,way:'north'},{name,side:'east'},{name:c},{name:b},{name:'不认识的屋子'}]) {
      const denied=await talk({shortcut:other});
      assert.ok(denied.page.corrected && !denied.page.offer);
    }
    assert.deepEqual(read().scene,before.scene);
    send({type:'lamp'});
    const unseen=await talk(request);
    assert.ok(!unseen.page.offer && !unseen.prompt.includes('"shortcut"'));
    send({type:'lamp'});send(action);
    const direct=(await talk({annex:{name}})).page.offer;
    assert.ok(direct?.action.type==='walk' && direct.label.endsWith(name) && !direct.label.includes(b));
    assert.ok(!(await talk(request)).page.offer);
    assert.equal(send(direct.action).scene.space.name,name);
  }
});

test('近路两头都得看过。摸黑到过、只知门牌、走在半途和过期都不算，暗处仍能沿确认过的近路返回',t=>{
  for(const route of [routes[0],routes[1]]) {
    const [seed,name,a,b,c]=route;
    const game=new WorldGame(':memory:',{seed});t.after(()=>game.close());
    const {read,send,walk,visit}=journey(game);read();
    send(game.plan(solo,0,proposal(route)).action!);visit(name);
    const entry=send({type:'lamp'});
    const forged={type:'shortcut' as const,from:entry.scene.here.id,zone:'entry',to:'c'};
    assert.ok(entry.scene.roomRoutes.some(r=>r.name===c));
    assert.deepEqual(entry.scene.shortcuts,[]);
    send(forged,false);
    walk(a);walk(b);
    send({type:'use',id:'prism'});send({type:'lamp'});
    assert.equal(walk(c).scene.here.lit,false);
    walk(b);send({type:'lamp'});walk(a);
    assert.deepEqual(walk(name).scene.shortcuts,[]);
    send(forged,false);
    walk(a);walk(b);
    const lit=walk(c),choice=lit.scene.shortcuts[0]!;
    const request={...solo,expectedVersion:lit.state.version,action:choice.action};
    assert.ok(game.preview(request).turn);
    for (const invalid of [{...choice.action,from:'elsewhere'},{...choice.action,zone:'a'},
      {...choice.action,to:'b'},{...choice.action,to:'a'},{...choice.action,to:'c'},forged])
      send(invalid,false);
    for(const field of [{side:'west'},{name:'近路'},{way:'down'},{reward:4},{path:[]}])
      assert.throws(()=>game.preview({...request,action:{...choice.action,...field}}),/invalid_action/);
    const dim=send({type:'lamp'});
    assert.equal(dim.scene.here.lit,false);
    assert.deepEqual(dim.scene.shortcuts,[]);
    assert.throws(()=>game.preview(request),/stale_version/);
    const failed=send(choice.action,false).result;
    assert.ok(!failed.ok && failed.reason==='need_light');
    send({type:'lamp'});
    const path=read().scene.space.links[0]!.path;
    const halfway=send({type:'walk',to:position(path[3]!)});
    assert.equal(halfway.scene.space.deck,null);
    assert.deepEqual(halfway.scene.shortcuts,[]);
    send(choice.action,false);walk(c);
    const confirmed=send(choice.action);
    send(choice.action,false);
    assert.deepEqual(read().scene,confirmed.scene);
    send({type:'lamp'});
    assert.equal(walk(name).scene.here.lit,false);
    send(forged,false);
    assert.equal(walk(c).scene.space.name,c);
  }
});

test('从记号处找回寄存物、回街和交付都改走近路。对面站着人就走原路，留光、物件和报酬不变',t=>{
  for(const route of routes) {
    const [seed,name,a,b,c]=route;
    const game=new WorldGame(':memory:',{seed:route===routes[0]?'走廊2':seed});t.after(()=>game.close());
    const {read,visit,walk,send}=journey(game);
    const home=read().scene.here.id;
    const place=proposal(route);
    Object.assign(place.zones[2]!,{clues:[{on:'basket',sign:'thread',leads:'b'}]});
    const planned=game.plan(solo,0,{...place,event:{speaker:'entry',zone:'c',on:'basket',motive:'inventory'}});
    assert.ok(planned.action && !planned.fallback);
    send(planned.action);visit(name);send({type:'lamp'});
    const job=read().scene.job!;
    send({type:'accept',id:job.id});
    send({type:'store',id:'crate',item:'prism'});
    const stored=send({type:'use',id:'resin'});
    walk(a);walk(b);walk(c);
    const traced=send({type:'study',id:'basket'});
    assert.ok(traced.scene.space.facts.includes('记号指向'+b));
    const directions=()=>{
      const {scene}=read();
      return [scene.errandStep?.to,scene.deposits[0]?.step?.action.to,
        scene.routes.find(r=>r.id===home)?.step?.action.to];
    };
    const old=traced.scene.space.connections.find(r=>r.name===b)!.to;
    assert.deepEqual(directions(),[old,old,old]);
    if (route===routes[0]) {
      // 同一栋楼加了委托人，他正好站在东边门口。
      assert.ok(stored.scene.space.marks.some(m=>m.role==='person' && m.x===4 && m.z===0));
      assert.deepEqual(traced.scene.shortcuts,[]);
      send({type:'shortcut',from:traced.scene.here.id,zone:'c',to:'entry'},false);
      walk(b);walk(a);
      assert.deepEqual(walk(name).scene.space.marks,stored.scene.space.marks);
      assert.equal(send({type:'report',id:job.id}).scene.job?.paid,true);
      continue;
    }
    const after=send(traced.scene.shortcuts[0]!.action);
    const direct=after.scene.space.connections.find(r=>r.name===name)!.to;
    assert.deepEqual(directions(),[direct,direct,direct]);
    assert.deepEqual(after.scene.jobs,traced.scene.jobs);
    assert.deepEqual(after.scene.space.parts,traced.scene.space.parts);
    assert.equal(after.scene.here.roomLight,null);
    send({type:'report',id:job.id},false);
    send({type:'take',id:'crate',item:'prism'},false);
    send({type:'lamp'});
    const returned=send(read().scene.deposits[0]!.step!.action);
    assert.equal(returned.scene.space.name,name);
    assert.deepEqual(returned.scene.here.roomLight,stored.scene.here.roomLight);
    // 从另一扇门回来，是否伸手可及按这次的落脚点算。
    const furnishings=(parts:typeof stored.scene.space.parts)=>parts.map(({near,...rest})=>rest);
    assert.deepEqual(furnishings(returned.scene.space.parts),furnishings(stored.scene.space.parts));
    assert.equal(returned.state.ticks,stored.state.ticks);
    assert.equal(returned.state.fuel,stored.state.fuel);
    assert.deepEqual(send({type:'take',id:'crate',item:'prism'}).scene.deposits,[]);
    const paid=send({type:'report',id:job.id});
    assert.equal(paid.state.jug,stored.state.jug+job.reward);
    assert.equal(paid.scene.job?.paid,true);
    send({type:'report',id:job.id},false);
    assert.equal(send({type:'go',to:home}).scene.here.id,home);
  }
});

test('近路走到一半另存并迁入新目录，问去来两头、回旧支绕行，拒绝改写的页和连接',async t=>{
  const root=mkdtempSync(join(tmpdir(),'world-loop-'));t.after(()=>rmSync(root,{recursive:true,force:true}));
  for(const route of [routes[1],routes[3]]) {
    const [seed,name,,b,c]=route;
    const file=join(root,seed+'.sqlite'),game=new WorldGame(file,{seed});
    const {read,send}=explore(game,route);
    const old={...solo,branchId:'old'};
    const prior=game.branch(solo,read().state.version,old.branchId);
    const talk=conversation(game);
    const page=(await talk({shortcut:{name}})).page;
    const opened=send(page.offer!.action);
    const link=opened.scene.space.links.at(-1)!;
    const p=link.path[Math.floor(link.path.length/2)]!;
    send({type:'walk',to:position(p)});
    const into=(await talk({annex:{name}})).page.offer!;
    const out=(await talk({annex:{name:c}})).page.offer!;
    const mid=read();
    const {area,scene,layout,section}=mid.scene.frame,at={area,scene,layout,section};
    assert.deepEqual(into.action,{type:'walk',to:position(link.path.at(-1)!),at});
    assert.deepEqual(out.action,{type:'walk',to:position(link.path[0]!),at});
    assert.equal(mid.scene.space.deck,null);
    const unlinked=game.open(old);
    assert.deepEqual(unlinked,{...prior,branches:mid.branches});
    game.close();
    const archive=pack(file);
    const fresh=join(root,seed+' 迁入'),copy=join(fresh,'world.sqlite');
    assert.equal(restore(archive,fresh).pages,3);
    assert.deepEqual(pack(copy),archive);
    const again=new WorldGame(copy);
    try {
      assert.deepEqual(again.open(solo),mid);
      assert.deepEqual(again.open(old),unlinked);
      assert.ok(again.annex(old,prior.state.version,{name}).existing?.step?.label.endsWith(b));
      const arrived=again.act({...solo,expectedVersion:mid.state.version,actionId:'arrival',action:into.action});
      assert.equal(arrived.scene.space.name,name);
      assert.ok(arrived.scene.space.connections.some(r=>r.name===c));
    } finally {again.close();}
    for(const change of [
      (data:typeof archive.data)=>data.pages[0]!.text='近路已经确认。',
      (data:typeof archive.data)=>Object.assign(data.pages[0]!.offer!.action,{to:'b'}),
      (data:typeof archive.data)=>data.pages[1]!.offer!.action=out.action,
      (data:typeof archive.data)=>Object.assign(data.pages[1]!.offer!.action,{at:{...at,layout:layout+'-other'}}),
      (data:typeof archive.data)=>Object.assign(data.branches[0]!.events.find(e=>e.action.type==='shortcut')!.action,{zone:'entry'}),
    ]) {
      const changed=structuredClone(archive);
      change(changed.data);
      changed.sha256=checksum(changed.data);
      assert.throws(()=>check(changed),/无效|不一致/);
    }
  }
});

test('原屋或对面门位被行李箱压住时不能穿过，挪开后可重新试建，确认后两头都不能再堵',async t=>{
  for(const route of [routes[0],routes[3]]) {
    const [seed,name,a,b,c,,,,way]=route;
    const game=new WorldGame(':memory:',{seed:route===routes[3]?'走廊0':seed});t.after(()=>game.close());
    const {read,walk,send}=explore(game,route);
    const action=read().scene.shortcuts[0]!.action;
    const x=way==='west'?0:8;
    const tiles=(at:number,blocked:boolean)=>game.placements(solo,read().state.version,'crate',37)
      .filter(({x,y})=>occupied({id:'crate',x,y,angle:37}).some(([u,v])=>u===at && v===3)===blocked);
    const move=(at:number,blocked:boolean)=>{
      const {x,y}=tiles(at,blocked)[0]!;
      send({type:'arrange',id:'crate',x,y,angle:37});
    };
    move(x,true);assert.deepEqual(read().scene.shortcuts,[]);
    const obstacle=read().scene.blockedDoors.find(d=>d.side===way);
    assert.ok(obstacle && obstacle.id==='crate' && obstacle.text.includes(name));
    const hint=await conversation(game)({shortcut:{name}},'这里还有别的路吗？');
    assert.ok(hint.page.corrected && !hint.page.offer && hint.page.text.includes(obstacle.text));
    assert.ok(hint.prompt.includes(obstacle.text));
    assert.equal(tiles(x,false).find(p=>p.clearsDoor)?.clearsDoor,true);
    assert.ok(tiles(x,true).every(p=>!p.clearsDoor));
    send({type:'lamp'});assert.deepEqual(read().scene.blockedDoors,[]);send({type:'lamp'});
    send(action,false);
    move(x,false);assert.deepEqual(read().scene.shortcuts[0]?.action,action);
    walk(b);walk(a);walk(name);
    move(8-x,true);
    assert.ok(read().scene.blockedDoors.some(d=>d.text.includes(c)));
    walk(a);walk(b);walk(c);
    assert.deepEqual(read().scene.shortcuts,[]);
    assert.ok(!read().scene.blockedDoors.some(d=>d.text.includes(name)));
    send(action,false);
    walk(b);walk(a);walk(name);move(8-x,false);
    walk(a);walk(b);walk(c);send(action);
    assert.deepEqual(tiles(x,true),[]);
    walk(name);assert.deepEqual(tiles(8-x,true),[]);
  }
});
