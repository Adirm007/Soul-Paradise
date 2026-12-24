import assert from 'node:assert/strict';
import { test } from 'node:test';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { extendContent,packFilename,readContent } from '../src/world/content-pack.ts';
import { edition,WorldGame } from '../src/world/game.ts';
import { library } from '../src/world/library.ts';
import { prepare } from '../src/world/main.ts';
import { save } from '../src/world/save.ts';
import { check,pack,restore } from '../src/world/transfer.ts';
import { observe } from '../src/world/simulation.ts';
import { acceptedReceipts } from './fixtures/world-art.ts';
import { project,runtimeFiles } from './fixtures/world-files.ts';
import { conversation,journey,solo } from './fixtures/world-journey.ts';
import { distanceKit,finishTrip,investigate,measure } from './fixtures/world-distance.ts';
import { take } from './fixtures/world-watch.ts';

const file=join(project,'examples','潮尺工坊',packFilename);

test('自制包只追加同版积木。校验引用、重号、图集、外部字段和更新边界，保留原库',()=>{
  const base=edition(library),kit=readContent(file);
  const source=()=>JSON.parse(readFileSync(file,'utf8'));
  assert.equal(kit.extension?.id,'tide-gauge');
  assert.notEqual(edition(kit),base);
  const valid=source();
  valid.version++;
  assert.notEqual(edition(extendContent(valid)),edition(kit));
  for(const breakIt of [
    (p:any)=>p.requires.version--,
    (p:any)=>p.world.items[0].id=library.items[0]!.id,
    (p:any)=>p.campaign.stories[0].paths.push('not-a-road'),
    (p:any)=>p.world.items[0].tags=['闪光'],
    (p:any)=>p.world.creatures=[{...library.creatures[0],id:'unknown',art:'missing'}],
    (p:any)=>p.world.items[0].effects[0].url='unused',
    (p:any)=>p.world.places[0].furniture=['missing'],
    (p:any)=>p.campaign.fleets=[{...library.campaign.fleets[0],id:'slow-fire'}],
    (p:any)=>p.script='unused',
  ]) {
    const bad=source();breakIt(bad);
    assert.throws(()=>extendContent(bad));
  }
  assert.equal(edition(library),base);
  const fleet=library.campaign.fleets.find(v=>v.id==='slow-fire');
  assert.ok(fleet && [fleet.log,fleet.object,fleet.mark,fleet.finding].every(t=>t.length>0 && t.length<=180));
});

test('内容包的模型提案、离线建屋、分支和在途恢复共用一份资料，缺包或换版拒绝落库',async t=>{
  const root=mkdtempSync(join(tmpdir(),'sp-user-'));
  t.after(()=>rmSync(root,{recursive:true,force:true}));
  const source=join(root,'data-world'),target=join(root,'new'),archive=join(root,'旅程.soul');
  mkdirSync(source);
  copyFileSync(file,join(source,packFilename));
  const settings=prepare(['--offline'],root,{SOUL_WORLD_DATA:target});
  const run=new WorldGame(settings.file,{kit:settings.kit,seed:'铜钉与蓝线'});
  const read=journey(run);
  const side={...solo,branchId:'ride'};
  try {
    const opening=read.read();
  assert.match(opening.content,/潮尺工坊 2/);
    assert.ok(opening.items.some(i=>i.id==='blue-cord'));
    const idea={name:'新开的量具店',template:'tide-shop'};
    const planned=run.plan(solo,0,idea);
    assert.ok(planned.action && !planned.fallback);
    const proposal=await conversation(run)({place:idea},'帮我找个量具店');
    assert.match(proposal.prompt,/tide-shop/);
    assert.deepEqual(proposal.page.offer?.action,planned.action);
    const place=read.send(planned.action);
    assert.ok(place.scene.exits.some(e=>e.name===idea.name));
    run.branch(solo,0,side.branchId);
    const route=journey(run,side.branchId);
    const depart=route.read().scene.panels.flatMap(p=>p.options).find(o=>o.action.id.startsWith('travel/depart/'));
    assert.ok(depart);
    const riding=route.send(depart.action);
    assert.equal(riding.scene.road?.passed,1);
    assert.ok(!riding.scene.exits.some(e=>e.name===idea.name));
    await run.handle({...side,op:'tell',mode:'local',expectedVersion:1,requestId:'riding'});
  } finally {run.close();}
  const stats=save(['export',archive,source]);
  assert.deepEqual(stats,{branches:2,actions:2,pages:2});
  assert.deepEqual(save(['check',archive,source]),stats);
  assert.throws(()=>save(['import',archive,target]),/不匹配/);
  assert.ok(!existsSync(join(target,'world.sqlite')));
  mkdirSync(target);
  const copy=join(target,packFilename);
  writeFileSync(copy,JSON.stringify({...JSON.parse(readFileSync(file,'utf8')),version:3}));
  assert.throws(()=>save(['import',archive,target]),/不匹配/);
  assert.ok(!existsSync(join(target,'world.sqlite')));
  copyFileSync(file,copy);
  assert.deepEqual(save(['import',archive,target]),stats);
  const again=new WorldGame(join(target,'world.sqlite'),{kit:readContent(copy)});
  try {
    assert.ok(again.open(solo).scene.exits.some(e=>e.name==='新开的量具店'));
    assert.equal(again.open(side).scene.road?.passed,1);
    const home=again.act({...side,actionId:'back',expectedVersion:1,action:{type:'choose',id:'travel/back'}});
    assert.equal(home.scene.tickets[0]?.steps.length,2);
    assert.equal(again.open(solo).scene.tickets.length,0);
  } finally {again.close();}
});

test('同一份生成档从见证人交接到发运、校图、拆报和下一程，另一路谢绝后重开互不影响',async t=>{
  const root=mkdtempSync(join(tmpdir(),'sp-common-'));
  t.after(()=>rmSync(root,{recursive:true,force:true}));
  const kit=distanceKit('尺',-5,3,3),seed='量过同一段路';
  const trip=investigate(seed,kit,'witness'),{s,steps,target,home}=trip;
  finishTrip(trip);
  const split=steps.length;
  const {choose,rest,travel}=take(s,kit,steps);
  const rate=kit.campaign.shipments.find(v=>v.count===1)!;
  choose('town/supply/'+target+'/'+rate.id);
  const chart=measure(trip);
  const aid=kit.campaign.expeditions.find(v=>v.aid==='copy')!;
  choose('story/sea/send/'+chart.id+'/'+aid.id);
  rest(chart.crossing!.due-s.ticks);
  choose('story/sea/read/'+chart.id);
  travel(home);
  const expected=observe(s,kit);
  assert.ok(expected.sea?.files.some(f=>f.report));
  assert.ok(expected.tickets[0]?.report);
  assert.ok(s.travel.shipments[0]!.loads[0]!.received!==undefined);
  const file=join(root,'world.sqlite'),dest=join(root,'same');
  const game=new WorldGame(file,{kit,seed});
  const fork={...solo,branchId:'stay'};
  try {
    game.open(solo);
    for(const [i,action] of steps.entries()) {
      if(i===split) {
        game.branch(solo,i,fork.branchId);
        const declined=game.act({...fork,expectedVersion:i,actionId:'stay',action:{type:'choose',id:'story/stay'}});
        assert.ok(declined.result.ok);
        assert.ok(!declined.scene.sea?.files.length);
      }
      const input={...solo,actionId:'step-'+i,action,expectedVersion:i};
      const actual=game.act(input);
      assert.ok(actual.result.ok,JSON.stringify([i,actual.result]));
      if (action.type==='choose' && /^town\/supply\/|^story\/sea\/read\//.test(action.id))
        assert.deepEqual(game.act(input),actual);
    }
    const last=game.open(solo);
    assert.deepEqual(last.scene.tickets,expected.tickets);
    assert.deepEqual(last.scene.sea,expected.sea);
    assert.deepEqual(last.scene.desk?.shipments,expected.desk?.shipments);
    assert.equal(last.scene.desk?.stock,s.society.areas[home]!.stock);
    assert.equal(last.state.ticks,s.ticks);
    const {prompt}=await conversation(game)('船长翻了翻账册。\n<world_ops>[]</world_ops>','翻看远航记录，最近一程的票根上有没有采用航报？');
    assert.ok(prompt.includes(expected.tickets[0]!.label));
  } finally {game.close();}
  const archive=pack(file,kit);
  assert.deepEqual(check(archive,kit),{branches:2,actions:steps.length+2,pages:1});
  restore(archive,dest,kit);
  const loaded=new WorldGame(join(dest,'world.sqlite'),{kit});
  try {
    assert.deepEqual(loaded.open(solo).scene.tickets,expected.tickets);
    assert.deepEqual(loaded.open(solo).scene.desk?.shipments,expected.desk?.shipments);
    assert.ok(!loaded.open(fork).scene.desk?.shipments.length);
    assert.ok(!loaded.open(fork).scene.sea?.files.length);
    assert.equal(loaded.open(fork).state.version,split+1);
  } finally {loaded.close();}
});

test('已验和已接入的同目录票合并，略过送审与撤单，重票或漏行拒收，正式依赖不含制作资料',()=>{
  const group='- [x] [B8 · 2 张](工件/批次/B8/) · 已验收\n  - WAY-05@1 中线、WAY-06@2 栏杆';
  const single='- [x] [WAY-13@3 地门](工件/批次/B8/) · 已接入';
  const input=[group,single,'- [ ] [WAY-07@9 梯](工件/批次/B8/) · 待验收'].join('\n');
  assert.deepEqual([...acceptedReceipts(input).get('批次/B8')!],[['WAY-05',1],['WAY-06',2],['WAY-13',3]]);
  assert.throws(()=>acceptedReceipts(group.split('\n')[0]!));
  assert.throws(()=>acceptedReceipts(input+'\n'+single));
  assert.throws(()=>acceptedReceipts(input+'\n'+single.replace('13','14')));
  assert.ok(runtimeFiles.includes('src/world/content-pack.ts'));
  assert.deepEqual(runtimeFiles.filter(path=>! /^(?:src|content|web|node_modules\/three)\//.test(path)),
    ['tavern/world/Soul-Paradise-世界书.json']);
  assert.deepEqual(runtimeFiles.filter(f=>f.startsWith('content/')).sort(),
    ['content/campaign.json',...['anomalies','arena','commissions','delve','enterprise','gathering','gear','growth',
      'husbandry','nightmarks','recipes','retinue','standing'].map(id=>'content/depth/'+id+'.json'),
      'content/life.json','content/society.json','content/world.json']);
});
