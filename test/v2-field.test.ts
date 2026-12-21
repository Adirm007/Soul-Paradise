import assert from 'node:assert/strict';
import {test} from 'node:test';
import {library,projectS1Inventory} from '../src/world/library.ts';
import {fieldState,resolveRace,projectRace,resolveSocial,type FieldState} from '../src/world/races.ts';
import {resolveCast,projectMagic} from '../src/world/magic.ts';
import {resolveRelic,projectRelics,generateMinorRelic} from '../src/world/relics.ts';
import {resolveS1,resolveSanity,advanceS1,projectS1,s1View} from '../src/world/expedition.ts';
import {resolveNightKing,projectEvents} from '../src/world/events.ts';
import {resolveCombat,projectCombat} from '../src/world/combat.ts';
import {newWorldState} from '../src/world/scene.ts';
import {type DomainResolver,type WorldOp} from '../src/world/contracts.ts';
import {depthMods} from '../src/world/depth-bus.ts';
import {mergeHooks} from '../src/world/narrative-sync.ts';
import {turn,reg} from './fixtures/v2-world.ts';

test('击发带来击杀、追兵和两次熟练时，六条摘要保留本轮结果与最新进度',()=>{
  const hooks=['shot','kill','fallen','round','pursuit','growth','growth'].map((kind,i)=>({
    id:'h.'+i,kind,must:true,text:kind+i,
  }));
  const shown=mergeHooks([],hooks);
  assert.deepEqual(shown.map(h=>h.id),['h.0','h.1','h.2','h.3','h.4','h.6']);
  assert.equal(hooks.length,7);
  assert.deepEqual(mergeHooks(shown,[{id:'h.7',kind:'round',must:true,text:'下一轮'}]).map(h=>h.id),
    ['h.1','h.2','h.3','h.4','h.6','h.7']);
});

function field(){
  const s=fieldState(newWorldState(library));
  Object.assign(s.where,{zone:'field.rail',lit:'pitch',observed:false,civic:false,
    wild:{regionId:'region.alden',anchored:false},tags:['bridge','rail']});
  s.pc.race='race.human';
  s.pack.jug.stored=300;
  s.pack.lamp.oilTicks=20;
  return s;
}
const mate={id:'npc.crew',name:'萨拉',race:'race.human',expression:'neutral',band:'steady',mood:'同行'} as const;
function attempt(s:FieldState,op:WorldOp,fn:DomainResolver=resolveS1,ok=true,seed='山口'){
  const result=turn(fn,s,op,s.sanity.tick,seed,ok);
  return {...result,state:fieldState(result.state)};
}
const act=(s:FieldState,op:WorldOp,fn:DomainResolver=resolveS1)=>attempt(s,op,fn).state;
const deny=(s:FieldState,op:WorldOp,fn:DomainResolver=resolveS1)=>attempt(s,op,fn,false).verdict.why!;
function own(s:FieldState,id:string){
  s.pack.relics.push({id,appraised:true,usedToday:false,fake:false});
}
test('七族与九支脉在角色上生效，重复登记不叠加。吸血、曝晒与本地身份按现场结算',()=>{
  assert.deepEqual(projectS1Inventory(reg).unresolved,[]);
  for(const race of reg.races.values()) for(const branch of race.lineages?.length?race.lineages:[null]){
    const op={op:'race',race:race.id,lineage:branch?.id??null};
    const s=act(field(),op,resolveRace),again=act(s,op);
    assert.equal(s.pc.race,race.id);
    assert.equal(s.pc.lineage,op.lineage);
    assert.equal(s.pc.hunger.diet,race.diet);
    assert.deepEqual(again.pc,s.pc);
    assert.deepEqual(projectRace(s,reg).pc?.race,race.id);
    assert.ok(resolveSocial(reg,race.id,op.lineage,'yoimi').citizenship);
    if(race.id==='race.vampire'){
      s.monsters.blood['foe.1']={at:14,li:20};
      const fed=act(s,{op:'blood_feed',target:'foe.1'});
      assert.equal(fed.race.blood,20);
      assert.equal(fed.monsters.blood['foe.1']?.li,0);
      deny(fed,{op:'blood_feed',target:'foe.1'});
      fed.where.tags.push('strong_sun');
      const sun=fieldState(advanceS1(fed,reg,15));
      assert.ok(sun.pc.hp.cur<fed.pc.hp.cur && sun.race.weakUntil>15);
    }
  }
});

test('18 项观测术逐档验证光、目击者、理智与效果边界。伪造环境和永续光源均不通行',()=>{
  assert.ok(!library.campaign.disciplines.some(d=>d.id==='halo'||d.name.includes('悬灯')));
  assert.ok(!reg.spells.has('spell.halo'));
  let casts=0;
  for(const spell of reg.spells.values()){
    const op={op:'cast',spell:spell.id,lit:'pitch',observed:false,anchored:true};
    for(const lit of ['dim','bright'] as const){
      const s=field();s.where.lit=lit;
      assert.match(deny(s,op,resolveCast),/见光/);
    }
    const seen=field();seen.where.observed=true;
    assert.match(deny(seen,op),/直视/);
    const witness=field();witness.where.tags.push('witness');
    assert.match(deny(witness,op),/直视/);
    const exhausted=field();exhausted.pc.sanity.cur=0;
    assert.match(deny(exhausted,op),/理智/);
    for(const [index,tier] of spell.tiers.entries()){
      const before=field(),after=act(before,{...op,tier:index+1});
      assert.ok(before.pc.sanity.cur-after.pc.sanity.cur>=tier.sanity);
      assert.equal(after.where.lit,'pitch');assert.deepEqual(after.where.wild,before.where.wild);
      assert.equal(after.pack.lamp.lit,false);assert.deepEqual(after.relics.stations,{});
      assert.equal(after.magic.last,spell.id);
      assert.ok(projectMagic(after,reg).where?.loreUids?.includes(spell.lore!.uid));
      casts++;
    }
  }
  assert.equal(casts,reg.spells.size*3);
  const spells=new Map(reg.spells),sample=spells.get('spell.wall')!;
  spells.set(sample.id,{...sample,effectId:'permanent_light'});
  const s=field();
  const denied=resolveCast(s,{...reg,spells},{op:'cast',spell:sample.id},{tick:14,rev:2});
  assert.ok(!denied.verdict.ok && denied.state===s);
});

test('六种施法准备都要改变实际析出条件。室内削弱，突亮触发反噬，遮灯消耗当场灯火',()=>{
  const op={op:'cast',spell:'spell.wall'};
  const base=field(),wild=act(base,op);
  const room=field();room.where.civic=true;room.where.room='alden.i.cellar';
  assert.ok(act(room,op).magic.lastPower<wild.magic.lastPower);
  assert.ok(attempt(base,{...op,flash:true}).hooks.some(h=>h.kind==='backfire'));
  for(const technique of ['eyes','back','corner','cloak','shade','ruler']){
    const s=field(),cast={...op,technique};s.where.observed=true;
    deny(s,cast);
    switch(technique){
      case 'eyes':case 'back':s.where.tags.push('self_observed');break;
      case 'corner':s.where.tags.push('corner_hidden','dark_corner');s.where.lit='dim';break;
      case 'cloak':s.pack.items.push({id:'arm.black',n:1});s.arms.armor='arm.black';break;
      case 'shade':s.party=[mate];s.pack.lamp.lit=true;s.where.tags.push('self_observed','lamp_only');break;
      case 'ruler':own(s,'relic.fold_ruler');s.where.tags.push('shadow');break;
    }
    const after=act(s,cast);
    assert.equal(after.magic.last,op.spell);assert.ok(after.pc.sanity.cur<s.pc.sanity.cur);
    assert.ok(!after.pack.lamp.lit);
    if(technique==='ruler') assert.equal(after.magic.foldedUntil,-1);
  }
});

test('九件经典遗物逐件实用。日限、配对、牺牲、预言、仿品和小遗物规则不混用',()=>{
  const use=(id:string,extra:Record<string,unknown>={})=>({op:'use_relic',relic:'relic.'+id,...extra});
  const s=field();s.party=[mate];
  for(const id of reg.relics.keys())own(s,id);
  s.pack.lamp.lit=true;
  const delayed=act(s,use('late_clock'),resolveRelic);
  assert.equal(delayed.combat.delayOil,1);
  deny(delayed,use('late_clock'));
  const next=fieldState(advanceS1(delayed,reg,15));
  assert.equal(next.pack.lamp.oilTicks,s.pack.lamp.oilTicks);
  next.where.civic=true;next.where.lit='bright';
  const reset=fieldState(advanceS1(next,reg,next.relics.resets['relic.late_clock']!));
  assert.equal(reset.pack.relics.find(x=>x.id==='relic.late_clock')!.usedToday,false);
  s.pack.lamp.lit=false;
  s.where.wild={regionId:'region.alden',anchored:true,stakeId:'old.a'};
  for(const id of ['old.a','old.b'])s.relics.stations[id]={regionId:'region.alden',lit:true,box:true,stored:0,track:'rail'};
  const transfer=act(s,use('twin_ticket',{to:'old.b',mode:'back'}));
  assert.equal(transfer.relics.stations['old.b']!.stored,100);
  assert.equal(transfer.pack.jug.stored,200);
  const trip=act(s,use('twin_ticket',{to:'old.b'}));
  assert.equal(trip.where.wild?.stakeId,'old.b');
  s.pack.items=[{id:'itm.water',n:1},{id:'itm.beetle',n:1}];
  s.where.tags.push('table');s.where.room='cellar.1';s.relics.moved.push('衣架留下了印痕');
  const bowl=attempt(s,use('white_bowl'));
  assert.equal(bowl.state.relics.moved.length,0);
  assert.ok(bowl.hooks.some(h=>h.kind==='reflection') && bowl.state.pc.sanity.cur<s.pc.sanity.cur);
  const whistle=act(s,use('crack_whistle',{target:mate.id,text:'退到桥后'}));
  assert.equal(whistle.relics.messages.at(-1)?.text,'退到桥后');
  assert.ok(whistle.pc.hp.cur<s.pc.hp.cur && whistle.pc.sanity.cur<s.pc.sanity.cur);
  assert.equal(whistle.pc.faith.primary,null);
  deny(s,use('crack_whistle',{target:mate.id,text:'这句话超出了十个字的上限'}));
  const plate=act(s,use('bottomless_dish',{target:mate.id,item:'itm.beetle'}));
  assert.deepEqual(plate.relics.plates[mate.id]!.items,[{id:'itm.mince',n:1}]);
  assert.equal(plate.pc.hunger.debt,100);
  assert.equal(act(s,use('fold_ruler')).pc.sanity.cur,s.pc.sanity.cur-12);
  const stitched=act(s,use('stitched_lantern'));
  assert.equal(fieldState(advanceS1(stitched,reg,15)).pack.lamp.oilTicks,19.5);
  s.where.tags.push('mirror');
  assert.ok(!act(s,use('stitched_lantern')).pack.lamp.lit);
  let fan=s;
  for(let i=0;i<8;i++)fan=act(fan,use('paper_fan'));
  assert.equal(fan.relics.inscriptions.length,8);assert.equal(act(fan,use('paper_fan')).combat.hideName,0);
  assert.ok(act(s,use('nameless_script')).relics.forecasts[0]!.at>14);
  assert.equal(act(s,use('nameless_script',{mode:'edit'})).pc.sanity.cur,0);
  const fake=field();fake.pack.relics=[{id:'relic.late_clock',appraised:false,usedToday:false}];
  fake.relics.provenance['relic.late_clock']={fake:true,hidden:true};
  fake.where.civic=true;fake.pack.zhan=100000;
  const checked=act(fake,{op:'appraise',relic:'relic.late_clock'});
  assert.ok(checked.pack.zhan<fake.pack.zhan && checked.pack.relics[0]!.fake);
  assert.equal(act(checked,use('late_clock')).combat.delayOil,0);
  assert.equal(projectRelics(checked,reg).pack?.relics[0]?.fake,true);
  assert.deepEqual(generateMinorRelic(reg,'水闸'),generateMinorRelic(reg,'水闸'));
  s.where.tags.push('salvage');
  assert.ok(act(s,{op:'salvage_relic'}).pack.relics.length>s.pack.relics.length);
});

test('击发双管逐发装填。雨中同样的射击可哑火，实弹枪响后追兵沿速度条到达',()=>{
  const s=field(),weapon='wpn.double',ammo='amm.lead';
  s.pack.weapons=[{id:weapon,loaded:0,damp:false,ammo:{}}];
  s.pack.items=[{id:ammo,n:3}];
  deny(s,{op:'reload',weapon,ammo:'amm.bolt'});
  const loaded=act(s,{op:'reload',weapon,ammo,n:2},resolveCombat);
  assert.equal(loaded.pack.items[0]!.n,1);
  const time=2*reg.weapons.get(weapon)!.firearm!.reloadTicksPerRound*depthMods(s,reg).reloadMul!;
  assert.ok(time>0&&time<1);
  assert.equal(loaded.sanity.tick-s.sanity.tick+loaded.arms.reload,time);
  assert.deepEqual(loaded.arms.rounds[weapon],[ammo,ammo]);
  deny(loaded,{op:'reload',weapon,ammo});
  const fight=act(loaded,{op:'fight',enemies:['mon.stonehorn','mon.bearer','mon.ink_moth','mon.paperwing']});
  const f=fight.combat;
  assert.equal(f.foes.length,4);
  assert.equal(projectCombat(fight,reg).hooks?.length,4);
  assert.equal(s1View(fight,reg)?.combat.board.length,81);
  const self=f.board.find(x=>x.id===f.position)!,target=f.foes[0]!;
  // 固定敌我相邻，排除距离影响，其他敌人不能占同格。
  target.cell=self.links.find(id=>!f.foes.some(x=>x.cell===id))!;
  const wet=structuredClone(fight);wet.time!.weather={kind:'rain',indoor:false,intensity:1};
  const op={op:'shoot',weapon,target:target.id};
  let misfires=0,shots=0;
  for(let i=0;i<96;i++){
    const seed='骤雨'+i;
    const damp=attempt(wet,op,resolveS1,true,seed);
    assert.ok(Number.isFinite(damp.state.pc.hp.cur),'未穿护甲的近身攻击不能把生命写成 NaN');
    assert.equal(damp.state.pack.weapons[0]!.loaded,1);
    if(!damp.state.pack.weapons[0]!.damp||!damp.hooks.some(h=>h.kind==='misfire'))continue;
    assert.ok(!damp.hooks.some(h=>h.kind==='shot'));
    assert.equal(damp.state.combat.foes.find(x=>x.id===target.id)?.hp,target.hp);
    misfires++;
    const dry=attempt(fight,op,resolveS1,true,seed);
    if(!dry.hooks.some(h=>h.kind==='shot')) continue;
    assert.ok(dry.hooks.some(h=>h.kind==='pursuit'));
    assert.ok(dry.state.combat.pursuit.length);
    assert.ok((dry.state.combat.foes.find(x=>x.id===target.id)?.hp??0)<target.hp);
    let pursuit=dry.state;
    for(let n=0;n<4&&pursuit.combat.serial===f.serial;n++)pursuit=act(pursuit,{op:'guard'});
    assert.ok(pursuit.combat.serial>f.serial);
    shots++;
    if(shots>=2)break;
  }
  assert.ok(shots>=2&&misfires>=2);
});

test('猎枪可穿过开阔对角线，墙角两侧封死、断桥与同柱异层会截断射线',()=>{
  const s=field(),weapon='wpn.double',ammo='amm.lead';
  s.pack.weapons=[{id:weapon,loaded:0,damp:false,ammo:{}}];
  s.pack.items=[{id:ammo,n:3}];
  const loaded=act(s,{op:'reload',weapon,ammo}),fight=act(loaded,{op:'fight',monster:'mon.bearer'});
  const f=fight.combat,foe=f.foes[0]!,p=f.board.find(c=>c.id===f.position)!;
  const cell=(dx:number,dz:number)=>f.board.find(c=>c.x===p.x+dx&&c.z===p.z+dz)!;
  const op={op:'shoot',weapon,target:foe.id};
  for(const dx of [-1,1]) for(const dz of [-1,1]) {
    foe.cell=cell(3*dx,3*dz).id;
    f.blocked=[];
    assert.equal(act(fight,op).pack.weapons[0]!.loaded,0);
    f.blocked.push(cell(dx,0).id);
    assert.equal(act(fight,op).pack.weapons[0]!.loaded,0);
    f.blocked.push(cell(0,dz).id);
    assert.match(deny(fight,op),/阻隔/);
    f.blocked=[cell(2*dx,2*dz).id];
    assert.match(deny(fight,op),/阻隔/);
  }
  f.blocked=[cell(1,0).id];foe.cell=cell(3,0).id;
  assert.match(deny(fight,op),/阻隔/);
  f.blocked=[];foe.cell=cell(4,0).id;
  assert.match(deny(fight,op),/范围/);
  f.aim=foe.id;
  assert.equal(act(fight,op).pack.weapons[0]!.loaded,0);
  f.board.push({...p,id:99,y:p.y+1,links:[]});
  foe.cell=99;
  assert.match(deny(fight,op),/阻隔/);
});

test('噬墨蛾啃掉可读文本而保留封存本。击杀承重者使桥段断边并持久封路',()=>{
  const written=act(field(),{op:'archive',text:'西坡的路标被雪盖住了。'});
  written.monsters.archive.unshift({id:'note.sealed',text:'机密',sealed:true});
  let swarm=act(written,{op:'fight',monster:'mon.ink_moth'});
  const moth=swarm.combat.foes[0]!;
  moth.gauge=99;moth.move=reg.monsters.get(moth.kind)!.moves.findIndex(m=>m.effect==='erase');
  assert.ok(moth.move>=0);
  for(let i=0;i<8&&!swarm.monsters.missing.length;i++)swarm=act(swarm,{op:'guard'});
  assert.equal(swarm.monsters.archive[0]!.text,'机密');
  assert.equal(swarm.monsters.archive[1]!.text,undefined);
  assert.equal(swarm.monsters.missing[0],written.monsters.archive[1]!.id+'/text');
  const bridge=act(field(),{op:'fight',monster:'mon.bearer'});
  const f=bridge.combat,at=f.board.find(x=>x.id===f.position)!;
  const bearing=f.foes[0]!,tile=f.board.find(x=>x.id===at.links[0])!;
  tile.bridge=true;bearing.cell=tile.id;bearing.hp=1;
  bridge.monsters.scene=structuredClone(f.board);
  bridge.pack.items=[{id:'wpn.hammer',n:1}];
  const result=attempt(bridge,{op:'attack',weapon:'wpn.hammer',target:bearing.id});
  const after=result.state;
  assert.ok(result.hooks.some(h=>h.kind==='collapse'));
  assert.ok(after.combat.bridgeDown && after.combat.blocked.includes(tile.id));
  assert.ok(after.monsters.closedRoutes.includes(f.site));
  assert.ok(after.monsters.scene.every(c=>c.id!==tile.id&&!c.links.includes(tile.id)));
  const back=act(after,{op:'fight',monster:'mon.ink_moth'});
  assert.ok(!back.combat.board.some(x=>x.id===tile.id));
  deny(back,{op:'step',cell:tile.id});
});

test('五个夜王各三次预兆，绕行与再次进入沿用同一领域。战斗、挑战均不能击杀夜王',()=>{
  let state=field();
  for(const k of reg.nightKings.values()){
    const seen=new Set<string>();
    for(let i=0;i<3;i++){
      state=act(state,{op:'omen',king:k.id},resolveNightKing);
      const record=state.nightKings.records[k.id]!;
      seen.add(record.lastOmen);
      assert.equal(record.visits,i+1);
      if(i>0)assert.ok(record.known);
      for(const op of [{op:'fight',target:k.id},{op:'challenge',king:k.id}]){
        const death=act(state,op);
        assert.equal(death.pc.hp.cur,0);assert.deepEqual(death.nightKings.records[k.id],record);
      }
      state=act(state,{op:'detour'});
      assert.equal(state.nightKings.active,'none');
      assert.ok(state.monsters.detour>state.sanity.tick);
      // 每次远行后回到光下休整，仍须保留同一份夜王见闻。
      state.where.civic=true;state.where.lit='bright';
      state=act(state,{op:'rest',ticks:8});
      state.where.civic=false;state.where.lit='pitch';
    }
    assert.equal(seen.size,3);
  }
  assert.equal(projectEvents(state,reg).world?.nightKings.length,5);
  assert.equal(projectS1(state,reg).world?.nightKings.length,5);
});

test('三值理智的压损和恢复只结算一次。崩溃后独见不能被武器击杀，活着的同伴可叫醒旅人',()=>{
  const s=field();
  const dark=fieldState(advanceS1(s,reg,17));
  assert.equal(dark.pc.sanity.cap,99);
  assert.ok(dark.pc.sanity.cur<dark.pc.sanity.cap && dark.pc.sanity.base===100);
  assert.ok(dark.sanity.lastCauses.night!<0 && dark.sanity.lastCauses.blackout!<0);
  assert.deepEqual(fieldState(advanceS1(dark,reg,17)).pc,dark.pc);
  const rest=act(dark,{op:'sanity',rest:true},resolveSanity);
  assert.equal(rest.pc.sanity.cap,99);
  rest.where.civic=true;rest.where.lit='bright';
  assert.equal(act(rest,{op:'rest'}).pc.sanity.cap,100);
  s.pc.sanity.cur=1;
  const nightmare=act(s,{op:'sanity'});
  const vision=nightmare.combat.foes.find(x=>x.owner==='pc')!;
  assert.ok(vision && nightmare.pc.sanity.cur===0);
  assert.ok(projectS1(nightmare,reg).hooks?.some(h=>h.kind==='vision'));
  deny(nightmare,{op:'attack',target:vision.id});
  deny(nightmare,{op:'call',target:'pc'});
  nightmare.party=[mate];
  const saved=act(nightmare,{op:'call',target:'pc'});
  assert.ok(saved.pc.sanity.cur>15 && !saved.combat.foes.some(x=>x.owner==='pc'));
  assert.equal(saved.monsters.nightmare.pc,undefined);
});

