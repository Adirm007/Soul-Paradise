import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {WorldGame} from './fixtures/generated.ts';
import {conversation,journey,solo} from './fixtures/world-journey.ts';
import {pack,restore} from './fixtures/generated.ts';
import {library,validateLibrary} from './fixtures/generated.ts';
import {create,observe,resolve} from '../src/world/simulation.ts';
import {serviceLine,post} from '../src/world/travel.ts';
import {handover} from '../src/world/settlements.ts';
import {advanceStory} from '../src/world/chronicle.ts';
import {firstSpace,assemble,walk,position,setHatch,spatial} from '../src/world/space.ts';
import {certified,fitsLinks,machinery} from '../src/world/passage.ts';

test('三种通路逐级实走、暗处折返、重开、地门和障碍，换四向入口及上下层',()=>{
  for(const access of ['stairs','straight','ladder'] as const)
  for(const way of ['up','down'] as const)
  for(const entrance of ['north','east','south','west'] as const) {
    const seed=[access,way,entrance].join('/');
    const space=firstSpace(seed,'接待间','room',['stool','barrel','crate'],undefined,entrance);
    assert.ok(assemble(space,seed,[{id:'far',name:'储物间',from:'entry',way,style:'stone',access}],{furniture:['stool','barrel','crate'],rules:[]}),seed);
    const link=space.links[0]!,art=machinery(link)!;
    assert.equal(link.access,access);
    assert.ok(certified(link) && fitsLinks([link]));
    const path=link.path,origin=position(path[0]!),goal=position(path.at(-1)!);
    const middle=path[Math.floor(path.length/2)]!;
    for(const kind of ['slab','beam','rail','furniture'] as const) {
      assert.equal(fitsLinks([link],[{...middle,y:middle.y+(kind==='beam'?4:0),kind,width:.3,depth:.3,height:.2}]),false);
    }
    if(access==='ladder') {
      const hatch={type:'hatch',from:seed,zone:'entry',to:'far',open:false} as const;
      assert.ok(setHatch(space,hatch));
      assert.equal(walk(space,goal,true),undefined);
      assert.equal(spatial(space,true).connections.length,0);
      assert.ok(setHatch(space,{...hatch,open:true}));
      assert.equal(art.steps.filter(t=>t.section==='climb').length,12);
      assert.ok(art.steps.some(t=>t.section==='exit'));
    }
    assert.ok(walk(space,position(middle),true));
    const copy=structuredClone(space);
    assert.ok(walk(copy,origin,false));
    assert.equal(position(copy.foot),origin);
    assert.ok(walk(space,goal,true));
    const back=walk(space,origin,false);
    assert.deepEqual(back?.map(position),path.slice(0,-1).reverse().map(position));
  }
});

test('出发前寄出的信不能夹带尚未发现的线索，签收时只认后来寄出的那封',()=>{
  for(const seed of ['山谷','大雨','山坡']) {
    const s=create(seed,library);
    const start=observe(s,library).panels.find(p=>p.id==='story')!.options[0]!;
    assert.ok(resolve(s,start.action,library).turn);
    const t=s.chronicle.thread!;
    const send=()=>assert.ok(resolve(s,{type:'choose',id:'travel/post/'+t.target,words:'请核对路图'},library).turn);
    send();
    s.visited.push(t.site);
    s.troubles[t.site]!.traced=true;
    assert.match(advanceStory(s,library),/线索/);
    assert.equal(advanceStory(s,library),'');
    assert.equal(t.step,'send');
    send();
    assert.equal(t.mail,undefined,'普通邮件不夹带调查记录');
    const special=observe(s,library).panels.flatMap(p=>p.options).find(o=>o.action.id==='story/send/'+t.id+'/post')!;
    assert.ok(resolve(s,special.action,library).turn);
    assert.equal(t.mail,s.travel.mail[2]!.id);
    s.ticks=s.travel.mail[2]!.due;post(s);
    s.travel.mail[0]!.taken=true;
    s.travel.mail[1]!.taken=true;
    assert.equal(advanceStory(s,library),'');
    s.travel.mail[2]!.taken=true;
    assert.match(advanceStory(s,library),/回执/);
  }
});

test('同伴跨区、途中折返分支、签收和同版迁档共用一只段钟',t=>{
  const root=mkdtempSync(join(tmpdir(),'soul-travel-')),file=join(root,'world.sqlite');
  const game=new WorldGame(file,{seed:'晚班的旅人'});
  t.after(()=>rmSync(root,{force:true,recursive:true}));
  const {send,read}=journey(game);
  try {
    const find=(prefix:string)=>read().scene.panels.flatMap(p=>p.options).find(o=>o.action.id.startsWith(prefix))?.action;
    const choose=(id:string)=>send({type:'choose',id});
    const joiner=find('people/join/')!;
    send(joiner);
    const start=read(),dest=find('travel/depart/')!;
    send({type:'choose',id:dest.id.replace('depart','post'),words:'留一盏灯'});
    const road=send(dest);
    assert.equal(road.scene.road?.passed,1);
    const fork=game.branch(solo,road.state.version,'turn-back');
    assert.equal(fork.scene.road?.passed,1);
    const back=journey(game,'turn-back').send({type:'choose',id:'travel/back'});
    assert.equal(back.scene.here.id,start.scene.here.id);
    assert.equal(back.scene.road,null);
    while(read().scene.road) choose('travel/on');
    assert.notEqual(read().scene.here.id,start.scene.here.id);
    assert.ok(read().scene.panels.find(p=>p.id==='people')!.options.some(o=>o.action.id.endsWith(joiner.id.split('/').at(-1)!)));
    if(!read().scene.here.lit) send({type:'lamp'});
    const receive=find('travel/receive/')!;
    assert.ok(receive);
    send(receive);
    assert.equal(find('travel/receive/'),undefined);
    send(receive,false);
    assert.deepEqual(journey(game,'turn-back').read().state,back.state);
  } finally {game.close();}
  const archive=pack(file),dir=join(root,'恢复');
  restore(archive,dir);
  assert.deepEqual(pack(join(dir,'world.sqlite')),archive);
});

test('强化、换装、仪式和公共仓库各自记账，单次互动不能重用',()=>{
  for(const seed of ['铁皮屋','木屋顶','晴空']) {
    const s=create(seed,library);
    const choose=(id:string)=>assert.ok(resolve(s,{type:'choose',id},library).turn,id);
    s.jug=300;
    const start=s.jug,hp=s.hp,store=s.society.areas[s.map.area.id]!,stock=store.stock;
    const member=observe(s,library).targets[0]!;
    const bond={type:'bond',id:member.id,moment:member.moment,delta:40,words:'互相认了路'} as const;
    assert.ok(resolve(s,bond,library).turn);
    assert.equal(resolve(s,bond,library).reason,'invalid_target');
    assert.deepEqual(s.company.bonds[member.id]!.skills,[40]);
    choose('field/train/vigor');
    assert.equal(s.hp,hp);
    assert.equal(s.expedition.vigor,1);
    const coat=library.campaign.outfits[0]!.id;
    choose('field/wear/'+coat);
    assert.equal(s.expedition.outfit,coat);
    assert.equal(s.jug,start-200);
    choose('town/fund');
    assert.equal(store.stock,stock+3);
    assert.equal(s.jug,start-203);
    const mind=s.sanity.current;
    const god=library.campaign.faiths.find(f=>f.gift==='echo')!.id;
    choose('faith/rite/'+god);
    assert.equal(s.jug,start-204);
    assert.equal(s.faith.taught,god);
    assert.equal(s.sanity.current,mind-3);
    choose('faith/chant/'+god);
    assert.equal(s.sanity.current,mind-4);
    assert.equal(s.faith.history.at(-1)!.answer,'没有回应。');
    assert.equal(s.ticks,0);
    assert.equal(s.company.bonds[member.id]!.score,40);
  }
});

test('重访由进门方向确定面朝，不沿用离开时的方向',()=>{
  for(const seed of ['冷风','阵雨','苔藓']) {
    const s=create(seed,library);
    const start=s.at,away=observe(s,library).exits[0]!.id;
    const go=(to:string)=>assert.ok(resolve(s,{type:'go',to},library).turn);
    go(away);
    const first=s.map.sites[away]!.space.facing;
    assert.ok(first);
    go(start);
    assert.notEqual(s.map.sites[start]!.space.facing,first);
    go(away);
    assert.equal(s.map.sites[away]!.space.facing,first);
  }
});

test('替换调查资料时拒绝断开的引用、重复证据、矛盾要求和没有普通退路的交接',()=>{
  const kit=()=>structuredClone(library);
  const a=kit();a.campaign.stories[0]!.paths.push('wrong');
  const b=kit();b.campaign.investigations[0]!.proofs=['trace','trace'];
  const c=kit();c.campaign.investigations.find(p=>p.id==='pass')!.minimum=2;
  const d=kit();d.campaign.handoffs=d.campaign.handoffs.filter(v=>v.mode!=='carry');
  const e=kit();e.campaign.settlements[0]!.requires=['camp'];
  for(const invalid of [a,b,c,d,e]) assert.throws(()=>validateLibrary(invalid));
  const extra=kit();
  extra.campaign.investigations.push({id:'path',name:'核对值守簿',proofs:['camp','fixture'],minimum:2,note:'把两边的时间对齐。'});
  extra.campaign.stories[0]!.paths.push('path');
  assert.doesNotThrow(()=>validateLibrary(extra));
});

test('三种交接实走去回，多地并行保留，失去见证人可改送原件，邮程、票价和仓储不重复叠加',()=>{
  const kit=structuredClone(library);
  kit.opening.souls=80;kit.opening.lampLife=96;
  kit.campaign.stories.forEach((v,i)=>{v.name='路簿'+i;v.start='核对一张新的路图。';});
  validateLibrary(kit);
  for(const seed of ['松籽','北窗','冬夜','钟声']) {
    const s=create(seed,kit);
    const options=()=>observe(s,kit).panels.flatMap(p=>p.options);
    const choose=(prefix:string)=>{
      const o=options().find(v=>v.action.id.startsWith(prefix));
      assert.ok(o,seed+' '+prefix);
      const result=resolve(s,o.action,kit);
      assert.ok(result.turn,seed+' '+prefix+' '+result.reason);
      return o.action;
    };
    const go=(to:string)=>assert.ok(resolve(s,{type:'go',to},kit).turn);
    const visit=(area:string)=>{
      choose('travel/depart/'+area);
      while(s.travel.road) choose('travel/on');
      assert.equal(s.map.area.id,area);
    };
    choose('story/start/');
    const t=s.chronicle.thread!;
    const first=choose('people/join/').id.split('/').at(-1)!;
    assert.ok(resolve(s,{type:'lamp'},kit).turn);
    for(const site of t.trail.slice(1)) go(site);
    assert.ok(resolve(s,{type:'trace'},kit).turn);
    assert.ok(t.proof.some(e=>e.person===first));
    assert.equal(t.step,'send');
    for(const site of t.trail.slice(0,-1).reverse()) go(site);
    const original=structuredClone(s);
    for(const method of ['speak','carry','post','change']) {
      Object.assign(s,structuredClone(original));
      const current=s.chronicle.thread!;
      const before=serviceLine(s,t.target);
      const send=choose('story/send/'+t.id+'/'+(method==='change'?'speak':method));
      assert.equal(current.step,'deliver');
      assert.equal(resolve(s,send,kit).reason,'unavailable');
      if(method==='change') {
        choose('people/stay/'+first);choose('story/alone/');
        assert.equal(current.witness,undefined);
      }
      if(method==='carry') {
        choose('story/revise/');
        assert.equal(current.step,'send');
        choose('story/send/'+t.id+'/carry');
      }
      visit(t.target);
      choose('story/start/');
      const second=s.chronicle.thread!.id;
      assert.notEqual(second,t.id);
      if(method==='post') {
        while(!s.travel.mail[0]!.reply) assert.ok(resolve(s,{type:'rest'},kit).turn);
        choose('travel/receive/');
        assert.equal(s.chronicle.pending[0]!.step,'return');
      }
      choose('story/resume/'+t.id);
      if(method!=='post') {
        const at=s.ticks;
        choose('story/present/');
        assert.equal(s.ticks-at,method==='speak'?0:1);
      }
      assert.equal(current.step,'return');
      visit(t.origin);
      const end=choose('story/finish/'+t.id+'/'+(method==='speak'?'provisions':'schedule'));
      assert.equal(resolve(s,end,kit).reason,'unavailable');
      assert.equal(s.chronicle.thread!.id,second);
      assert.equal(s.chronicle.complete.length,1);
      assert.equal(observe(s,kit).journal.history[0]!.place,t.name);
      const copy=structuredClone(s);
      copy.chronicle.complete.push(structuredClone(copy.chronicle.complete[0]!));
      if(method==='speak') {
        copy.ticks=48;handover(copy,kit);
        assert.equal(copy.society.areas[t.origin]!.days.at(-1)!.imported,kit.campaign.town.dailyImport+2);
      } else {
        assert.equal(serviceLine(copy,t.target).post,Math.max(1,before.post-1));
        copy.chronicle.complete[0]!.benefit='fare';
        assert.equal(serviceLine(copy,t.target).fare,Math.max(0,before.fare-1));
      }
    }
  }
});

test('同版复原含调查专信与分叉原件，两条交接路线相互独立',async t=>{
  const root=mkdtempSync(join(tmpdir(),'soul-post-')),file=join(root,'world.sqlite');
  const kit=structuredClone(library);kit.opening.souls=40;kit.opening.lampLife=96;
  const game=new WorldGame(file,{seed:'回邮',kit});
  t.after(()=>rmSync(root,{force:true,recursive:true}));
  try {
    const {read,send}=journey(game);
    const options=()=>read().scene.panels.flatMap(p=>p.options);
    send(options().find(o=>o.action.id.startsWith('story/start/'))!.action);
    send({type:'lamp'});
    const stop=read().scene.here.id;
    const trail=[stop];
    for(let i=0;i<60;i++) {
      const guide=read().scene.journal.current!.guide!;
      if(guide.at) break;
      send({type:'go',to:guide.waypoint});trail.push(guide.waypoint);
    }
    send({type:'trace'});
    for(const to of trail.slice(0,-1).reverse()) send({type:'go',to});
    const version=read().state.version;
    const post=options().find(o=>o.action.id.endsWith('/post') && o.action.id.startsWith('story/send/'))!;
    const ask=conversation(game);
    const question='想把调查记录寄专信。';
    const prompt=(await ask.inspect(question)).prompt;
    const choice=Number(/^act\.([0-9]+) 寄出调查记录 · /m.exec(prompt)?.[1]);
    assert.ok(choice);
    const suggested=await ask({choice},question);
    assert.deepEqual(suggested.page.offer?.action,post.action);
    assert.equal(read().state.version,version);
    const other=game.branch(solo,version,'carry');
    const carry=other.scene.panels.flatMap(p=>p.options).find(o=>o.action.id.endsWith('/carry'))!;
    journey(game,'carry').send(carry.action);
    send({...post.action,words:'请核对路图上的转弯。'});
    assert.equal(read().scene.journal.current!.stage,'deliver');
    assert.ok(!journey(game,'carry').read().scene.panels.some(p=>p.lines.some(line=>line.includes('第 1 件'))));
  } finally {game.close();}
  const archive=pack(file,kit),dir=join(root,'同版');
  restore(archive,dir,kit);
  assert.deepEqual(pack(join(dir,'world.sqlite'),kit),archive);
});
