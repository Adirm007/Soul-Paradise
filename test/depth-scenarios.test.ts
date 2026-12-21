import test from 'node:test';
import assert from 'node:assert/strict';
import { library } from '../src/world/library.ts';
import { create, resolve, opBus, exportStatData } from '../src/world/simulation.ts';
import { worldRegistry } from '../src/world/components.ts';
import type { WorldOp, Hook } from '../src/world/contracts.ts';
import type { DepthSignal } from '../src/world/depth-types.ts';
import { narrativeOf, renderSegments } from '../src/world/narrative-sync.ts';
import { settleDepth, advanceDepth, depthView } from '../src/world/depth-bus.ts';
import { actorData, growthModule } from '../src/world/growth.ts';
import { forgeModule, legacyGear } from '../src/world/forge.ts';
import { delveModule, floorPlan, spawnDelves, bossLoot } from '../src/world/delve.ts';
import { commissionsModule, type Commission } from '../src/world/commissions.ts';
import { enterpriseModule, galleryValue } from '../src/world/enterprise.ts';
import { retinueModule } from '../src/world/retinue.ts';
import { arenaModule } from '../src/world/arena.ts';
import { standingModule, taxBill } from '../src/world/standing.ts';

const r=worldRegistry();
function start() {
  const s=create('scenarios',library);
  function act(op:WorldOp) {
    const result=resolve(s,{type:'world_op',op},library);
    if ('reason' in result) assert.fail(JSON.stringify(op)+' '+result.reason);
    return s.v2.receipt!.hooks;
  }
  act({op:'begin',city:'alden',race:'race.human'});
  s.v2.pack.zhan=50000;
  const env=(tick=s.v2.tick)=>({state:s,registry:r,tick,rev:s.v2.rev,seed:s.seed});
  function at(op:WorldOp,tick=s.v2.tick) {
    const result=opBus(library).route(op)!.handler(env(tick),op);
    assert.ok(result.ok,result.why);
    return result.hooks??[];
  }
  const observe=(facts:DepthSignal[],tick?:number)=>settleDepth(env(tick),facts);
  function clock(tick:number) {const events:Hook[]=[];advanceDepth(env(tick),events,0);return events;}
  function ally() {
    s.v2.party.push({id:'ally',name:'小铃',race:'race.human',expression:'neutral',band:'steady',mood:'同行'});
    observe([{k:'job',actor:'ally'}]);
  }
  return {s,act,at,observe,clock,ally};
}
const order=(family:string,extra:Partial<Commission>={}):Commission=>({id:'cm.'+family,title:'灯路',d:4,
  family:'fam.'+family,org:'jobboard',city:'alden',zone:'field',due:20,acceptedAt:0,progress:0,pay:1000,goal:1,...extra});
const xp=(skill:string,base:number):DepthSignal=>({k:'xp',actor:'pc',skill,base,src:'study'});

test('SC1 同级火候、训练与睡眠，升级后分两阶段领悟',()=>{
  const {s,act,observe,ally}=start();
  ally();
  const g=growthModule.read(s.v2);
  g.actors.ally=actorData(s.v2,r,'ally');
  for (const [id,heat] of [['pc',100],['ally',40]] as const) {
    const a=g.actors[id]!;
    a.skills.metallurgy=1;a.temper.metallurgy=heat;
  }
  s.v2.pc.skills.metallurgy=1;
  s.v2.growth=g;
  observe(['pc','ally'].map(actor=>({k:'xp',actor,skill:'metallurgy',base:25,src:'craft'})));
  const pc=()=>actorData(s.v2,r);
  assert.ok(pc().prog.metallurgy!>actorData(s.v2,r,'ally').prog.metallurgy!);
  const {tick,pack}=s.v2;
  s.v2.where.tags.push('workshop');
  act({op:'train',mode:'temper',skill:'metallurgy'});
  assert.equal(s.v2.tick-tick,4);
  assert.equal(pack.zhan-s.v2.pack.zhan,175);
  assert.equal(pc().temper.metallurgy,115);
  const sleep=act({op:'rest',minutes:360});
  assert.ok(sleep.some(h=>h.kind==='rest_temper'));
  const rested=actorData(s.v2,r,'ally').temper.metallurgy!;
  assert.ok(rested>40);
  act({op:'rest',minutes:360});
  assert.equal(actorData(s.v2,r,'ally').temper.metallurgy,rested);
  const growth=growthModule.read(s.v2),a=growth.actors.pc!;
  s.v2.pc.skills.cooking=a.skills.cooking=7;
  a.temper.cooking=100;a.prog.cooking=99;a.featPoints=1;
  s.v2.growth=growth;
  act({op:'feat',id:'feat.kitchen_heart'});
  observe([xp('cooking',5)]);
  assert.ok(pc().pendingFeats.includes('feat.kitchen_heart'));
  assert.ok(!pc().feats.includes('feat.kitchen_heart'));
  observe([xp('cooking',150)]);
  assert.ok(pc().feats.includes('feat.kitchen_heart'));
});

test('SC2 同一把刀经改材、刻铭、回火、鉴定和换手，分别计入持有者',()=>{
  const {s,act,ally}=start();
  ally();
  const uid='blade.1',base='wpn.sabre',ingot='itm.ingot.furnace_steel',fragment='frag.joint.3';
  s.v2.forge={gear:{[uid]:{...legacyGear({id:base,uid}),insight:0}}};
  s.v2.pack.weapons.push({id:base,uid,loaded:0,ammo:{},damp:false});
  s.v2.pc.skills[r.weapons.get(base)!.cls]=12;
  s.v2.pack.items.push({id:ingot,n:10},{id:fragment,n:1});
  function run(op:WorldOp) {
    s.v2.where.tags.push('workshop');
    return act({...op,uid}).map(x=>x.text).join(' ');
  }
  assert.match(run({op:'forge',action:'rematerial',material:'mat.furnace_steel'}),/改用/);
  assert.match(run({op:'forge',action:'inscribe',fragment}),/刻入/);
  assert.match(run({op:'forge',action:'temper'}),/回火/);
  assert.match(run({op:'appraise'}),/显形/);
  const pc=run({op:'equip',holder:'pc'}),other=run({op:'equip',holder:'ally'});
  for(const text of [pc,other]) assert.match(text,/武器.*命中.*伤害.*断节/);
  assert.notEqual(pc.match(/命中.*伤害[^，]+/)?.[0],other.match(/命中.*伤害[^，]+/)?.[0]);
  const gear=forgeModule.read(s.v2).gear[uid]!;
  assert.equal(gear.temper,1);
  assert.equal(gear.affixes[0]!.known,true);
  assert.equal(retinueModule.read(s.v2).members.ally!.gear.weapon,uid);
  assert.equal(s.v2.pack.items.find(x=>x.id===ingot)?.n,7);
  assert.ok(!s.v2.pack.items.some(x=>x.id===fragment&&x.n));
});

test('SC3 同暗龄异地貌，夜潮与深化叠加，撤离后用首领残念教同伴',()=>{
  const {s,act,ally}=start();
  ally();
  const d={...spawnDelves(s.v2,r,r.cities.get('alden')!.regionId??'region.alden',s.v2.tick,s.seed).find(x=>!x.landmark)!,
    darkAge:5,biome:'bio.mine',deepened:false,floors:3};
  const mine=floorPlan(r,d,3),roots=floorPlan(r,{...d,biome:'bio.roots'},3);
  assert.notDeepEqual(mine.foes.map(x=>x.monster),roots.foes.map(x=>x.monster));
  assert.notDeepEqual(mine.nodes,roots.nodes);
  const counts=new Set<number>();
  for(const deepened of [false,true]) for(const tide of [false,true]) {
    const site={...d,deepened};
    const plan=floorPlan(r,site,3,{tide});
    counts.add(plan.chests.length);
    assert.equal(plan.foes[0]!.anomalies.length,mine.foes[0]!.anomalies.length+Number(deepened));
    assert.equal(plan.nodes.length>mine.nodes.length,tide);
    const prize=bossLoot(site,'mon.stonehorn',tide,plan.seed)[0]!;
    assert.ok(prize.kind==='item'&&prize.n===3+Number(deepened)+Number(tide));
  }
  assert.ok(counts.size>1);
  const ledger=delveModule.read(s.v2);
  ledger.sites[d.id]=d;s.v2.delve=ledger;
  act({op:'delve',action:'enter',id:d.id});
  const active=()=>delveModule.read(s.v2).active!;
  assert.equal(active().floor,1);
  assert.equal(s.v2.where.room,active().room);
  const text=renderSegments(exportStatData(s,library),{mode:'linked'}).find(x=>x.key==='protocol')!.text;
  for(const op of ['delve','defuse','gather']) assert.ok(text.includes(op+'{'));
  assert.ok(!text.includes('shop{'));
  const confirm=()=>{
    const id=narrativeOf(s.v2).pending[0]!.id;
    const result=resolve(s,{type:'world_confirm',id,accept:true},library);
    if ('reason' in result) assert.fail(result.reason);
    assert.ok(s.v2.receipt!.verdicts[0]!.ok);
  };
  s.v2.pack.items.push({id:'itm.stake',n:1});
  const seed=active().plan.seed;
  act({op:'plant'});confirm();
  assert.equal(actorData(s.v2,r).practice.cartography,25);
  assert.ok(active().plan.anchored);
  act({op:'delve',action:'leave'});
  act({op:'delve',action:'enter',id:d.id});
  assert.equal(active().plan.seed,seed);
  assert.ok(s.v2.where.wild?.anchored);
  act({op:'unplant'});confirm();
  assert.equal(active().plan.anchored,false);
  // 使用生成的房间连接行走，保证目标确实在当前房间。
  function walk(to:string) {
    const paths=new Map([[active().room,[] as string[]]]);
    for (const [here,path] of paths) for (const link of active().plan.rooms.find(x=>x.id===here)!.links) {
      if(!paths.has(link)) paths.set(link,[...path,link]);
    }
    for(const room of paths.get(to)!) act({op:'delve',action:'room',room});
    assert.equal(s.v2.where.room,to);
  }
  const chest=active().plan.chests[0]!;
  walk(chest.room);
  act({op:'delve',action:'chest',chest:chest.id});
  assert.ok(!active().plan.chests.some(x=>x.id===chest.id));
  act({op:'delve',action:'descend'});
  act({op:'delve',action:'descend'});
  assert.equal(active().floor,3);
  const boss=active().plan.foes.find(x=>x.id.startsWith('boss.'))!;
  walk(boss.room);
  act({op:'fight'});
  const enemy=(s.v2.combat!.foes as {id:string;hp:number}[]).find(x=>x.id===boss.id)!;
  enemy.hp=1;
  s.v2.pack.items.push({id:'vial.fire',n:1,q:3});
  const hooks=act({op:'throw_vial',vial:'vial.fire',target:boss.id});
  const kill=hooks.find(h=>h.kind==='kill'&&h.meta?.foe===boss.id)!.meta!;
  assert.equal(kill.initial,true);
  assert.deepEqual(kill.anomalies,boss.anomalies);
  assert.ok(active().cleared);
  const item='itm.remnant.'+boss.monster;
  assert.ok(s.v2.pack.items.some(x=>x.id===item));
  s.v2.pack.items.push({id:'itm.return_flare',n:2});
  const flares=()=>s.v2.pack.items.filter(x=>x.id==='itm.return_flare').reduce((n,row)=>n+row.n,0);
  const prior=flares();
  act({op:'use_item',item:'itm.return_flare'});
  assert.equal(flares(),prior-1);
  assert.equal(active(),undefined);
  assert.equal(s.v2.where.city,'alden');
  const before=actorData(s.v2,r,'ally');
  act({op:'use_item',item,actor:'ally'});
  assert.notDeepEqual(actorData(s.v2,r,'ally').skills,before.skills);
});

test('SC4 原生敌群、陷阱与同段到期离场只结一次',()=>{
  const {s,observe,clock}=start();
  const c=order('cull',{initial:['one']}),t=order('defuse',{goal:12});
  s.v2.commissions={...commissionsModule.empty(),orders:{[c.id]:c,[t.id]:t}};
  const orders=()=>commissionsModule.read(s.v2).orders;
  const kill:DepthSignal={k:'kill',actor:'pc',monster:'mon.stonehorn',zone:'field',foe:'one',tier:1,initial:false,anomalies:[]};
  const trap:DepthSignal={k:'trap',actor:'pc',origin:'pc',how:'defuse',difficulty:12,trap:'wire',zone:'field'};
  observe([kill,trap],19);
  assert.ok(Object.values(orders()).every(x=>x.progress===0));
  const leave:DepthSignal={k:'zone',from:'field',to:'alden'};
  const events=observe([leave,{...kill,initial:true},{...trap,origin:'native'}],20);
  assert.equal(events.filter(h=>h.meta?.success).length,2);
  const balance=s.v2.pack.zhan;
  assert.ok(Object.values(orders()).every(x=>x.success&&x.settledAt===20));
  clock(20);observe([leave],20);clock(21);
  assert.equal(s.v2.pack.zhan,balance);
});

test('SC5 采收赚本地币、培训店长、陈列减值、季度出账',()=>{
  const {s,act,at,clock,ally}=start();
  ally();
  const c=order('harvest',{due:1000,crop:'crop.wheat'});
  delete c.acceptedAt;
  s.v2.commissions={...commissionsModule.empty(),offers:{[c.id]:c}};
  act({op:'commission',action:'accept',id:c.id});
  act({op:'rest',minutes:720});act({op:'rest',minutes:720});
  act({op:'farm',action:'harvest',plot:'field.'+c.id});
  act({op:'commission',action:'report',id:c.id});
  const coins=s.v2.pack.coins['coin.alden']!;
  assert.ok(coins>0);
  s.v2.where.tags.push('workshop');
  at({op:'train',actor:'ally',skill:'metallurgy',mode:'temper',pay:'coins'});
  assert.ok(s.v2.pack.coins['coin.alden']!<coins);
  s.v2.where.building='home';
  s.v2.housing={homes:{home:{id:'home',storage:{'prod.shade':10},mods:['mod.storefront','mod.gallery']}}};
  const g=growthModule.read(s.v2);
  g.actors.ally!.skills.trade=300;s.v2.growth=g;
  at({op:'shop',action:'keeper',keeper:'ally'});
  assert.ok(!s.v2.party.some(x=>x.id==='ally'));
  at({op:'shop',action:'specialize',specialty:'food'});
  at({op:'shop',action:'specialize',specialty:'lamp'});
  at({op:'shop',action:'stock',item:'prod.shade',n:10});
  const item='itm.specimen_raw.mon.stonehorn';
  s.v2.pack.items.push({id:item,n:2,darkAge:1});
  const shop=()=>enterpriseModule.read(s.v2).businesses.home!;
  const gallery=()=>galleryValue(Object.values(shop().exhibits));
  at({op:'exhibit',action:'place',item});
  const first=gallery();
  at({op:'exhibit',action:'place',item});
  assert.ok(gallery()<first*2&&gallery()>first);
  clock(1440);
  // 开店当季不足一整季，第一张税单在完整经营一季后产生。
  assert.equal(enterpriseModule.project(s.v2,r).depth?.taxDue,0);
  clock(2880);
  assert.ok(shop().customers>0&&shop().shop!.sold>0);
  assert.ok(enterpriseModule.read(s.v2).keepers.ally!.days>0);
  const summary=enterpriseModule.project(s.v2,r).depth!;
  assert.equal(summary.taxDue,Math.round(shop().net[1]!*.08));
  assert.equal(summary.balance,s.v2.pack.zhan);
});

test('SC6 同伴决策可查，斗坑胜、败、弃权保留累计，奖励可转给同伴',()=>{
  const {s,act,ally}=start();
  ally();
  act({op:'retinue',action:'role',member:'ally',role:'marksman'});
  s.v2.combat={...s.v2.combat,allyStamina:{ally:0}};
  const next=depthView(s.v2,r,s.seed).summary.retinue!.members as {id:string;next:string}[];
  assert.match(next.find(x=>x.id==='ally')!.next,/弹药.*体力.*守护/);
  act({op:'retinue',action:'role',member:'ally',role:'vanguard'});
  s.v2.arena={...arenaModule.empty(),ward:49.99};
  const arena=()=>arenaModule.read(s.v2);
  function enter() {
    s.v2.where.tags.push('arena');
    act({op:'arena',action:'enter',line:'ward',member:'ally'});
    assert.equal((s.v2.combat!.foes as unknown[]).length,1);
    return arena().active!;
  }
  const b=enter();
  (s.v2.combat!.foes as {hp:number}[])[0]!.hp=1;
  const round=act({op:'guard'});
  assert.ok(round.some(x=>x.kind==='kill'&&x.meta?.foe===b.foe&&x.meta?.actor==='ally'));
  const wins=arena().ward;
  assert.ok(wins>=50);
  assert.ok(!s.v2.combat?.active);
  act({op:'use_item',actor:'ally',item:'itm.bell_of_pact'});
  assert.equal(actorData(s.v2,r,'ally').featPoints,1);
  enter();
  s.v2.combat!.allyHp={ally:0};
  act({op:'guard'});
  assert.equal(arena().active,undefined);
  enter();
  act({op:'arena',action:'forfeit'});
  assert.equal(arena().ward,wins);
  assert.match(String(arenaModule.project(s.v2,r).depth?.next),/100 胜/);
});

test('SC7 缴税、欠税、诚信与名望分别记账，重伤护送或扣押，罚金消案',()=>{
  const timely=start(),late=start();
  for(const {s} of [timely,late]) {
    s.v2.assets={bills:[taxBill('home','alden',1000,1440)]};
    s.v2.standing={...standingModule.empty(),tick:1440};
    s.v2.where.tags.push('notary','temple');
    s.v2.pc.hp.cur=1;
  }
  const rep=timely.s.v2.pc.rep['org.notary']??0;
  timely.at({op:'tax'},1440);
  const paid=()=>standingModule.read(timely.s.v2);
  assert.equal(paid().credit,1);
  assert.equal(timely.s.v2.pc.rep['org.notary'],rep+2);
  late.clock(5760);
  const overdue=()=>standingModule.read(late.s.v2);
  assert.equal(overdue().credit,-9);assert.equal(overdue().wanted.alden,1);
  const holder=timely.s.v2.present[0]!.id;
  const lost=order('retrieve',{holder,item:'itm.case',due:1800});
  const delivery=order('deliver',{item:'itm.seal',to:'velk',recipient:'npc.r.velk.0001',due:1800});
  timely.s.v2.commissions={...commissionsModule.empty(),orders:{[lost.id]:lost,[delivery.id]:delivery}};
  timely.s.v2.pack.items.push({id:'itm.seal',n:1});
  timely.at({op:'talk',who:holder},1440);
  timely.at({op:'commission',action:'report',id:lost.id},1441);
  assert.equal(paid().credit,5); // 履约 +1，归还失物 +3
  assert.equal(paid().fame,40);
  timely.at({op:'commission',action:'abandon',id:delivery.id},1441);
  assert.equal(paid().credit,0);
  assert.equal(paid().fame,36);
  timely.s.v2.pc.rep['org.notary']=500;
  const before=timely.s.v2.pack.zhan;
  const mail=timely.clock(2160).find(h=>h.meta?.mail)!;
  assert.ok(paid().salary>0);
  assert.equal(timely.s.v2.pack.zhan-before,paid().salary);
  assert.ok((timely.s.v2.transport!.mail as {id:string}[]).some(x=>x.id===mail.id));
  const zone:DepthSignal={k:'zone',from:'gate',to:'alden'};
  assert.ok(timely.observe([zone],2160).some(h=>h.meta?.hospital));
  late.observe([zone],5760);
  assert.ok(late.s.v2.where.tags.includes('detained'));
  const money=late.s.v2.pack.zhan;
  late.at({op:'fine'},5760);
  assert.ok(!overdue().wanted.alden&&late.s.v2.pack.zhan<money);
  const stat=exportStatData(timely.s,library);
  assert.ok(stat.depth);
  const watched=start();
  watched.s.v2.nightmark={value:100,heir:true};
  for (let day=1;day<=10;day++) {
    watched.observe([{k:'day',day,tick:day*48}],day*48);
    assert.equal(standingModule.read(watched.s.v2).wanted.alden??0,Number(day>=7));
  }
});
