import assert from 'node:assert/strict';
import {test} from 'node:test';
import {TICKS_PER_DAY as DAY,type V2State,type WorldOp} from '../src/world/contracts.ts';
import {type WorldState} from '../src/world/scene.ts';
import {fieldState} from '../src/world/races.ts';
import {advanceS1} from '../src/world/expedition.ts';
import {resolveDevotion,projectDevotion,deityView} from '../src/world/devotion.ts';
import {resolveCompany,projectCompany,crisisLedger,cityAccounts} from '../src/world/company.ts';
import {resolveChronicle,projectChronicle,tickChronicle} from '../src/world/chronicle.ts';
import {resolveNewspaper,projectNewspaper,resolveS2,projectS2,projectS2Inventory,advanceS2,s2View} from '../src/world/newspaper.ts';
import {resolveFactions,projectFactions,transaction} from '../src/world/factions.ts';
import {resolveSettlements,projectSettlements} from '../src/world/settlements.ts';
import {resolveTravel,projectTravel,cityClock,timetable} from '../src/world/travel.ts';
import {commissionsModule} from '../src/world/commissions.ts';
import {turn,reg,traveler,start,run} from './fixtures/v2-world.ts';

const seed='风里有回声';
const step=(s:V2State,tick:number)=>advanceS2(s,reg,tick,seed) as WorldState;
const act=(s:V2State,op:WorldOp,tick=14,confirmed=false,roll=seed)=>{
  const a=resolveS2(s,reg,op,{tick,rev:s.rev+1,seed:roll,confirmed});
  assert.ok(a.verdict.ok,JSON.stringify([op,a.verdict]));
  return a.state as WorldState;
};

test('四真神与五秘神均可回应。二十五个地方名归入原信仰，异地线索不向旁人泄露',()=>{
  const audit=projectS2Inventory(reg);
  assert.deepEqual(audit.unresolvedBuildings,[]);
  assert.deepEqual(audit.orgs.flatMap(g=>g.unresolved),[]);
  let aliases=0;
  for(const god of reg.deities.values()){
    for(const key of [god,...god.aliases]){
      const s=traveler('city' in key && key.city?key.city:'alden');
      const r=turn(resolveDevotion,s,{op:'pray',to:key.name,words:'能不能让他们听见？'});
      const pc=projectDevotion(r.state,reg).pc!;
      assert.ok(pc.sanity.cur<s.pc.sanity.cur);
      assert.ok((r.state.faith?.known as string[]).includes(god.id));
      if(key!==god) aliases++;
    }
  }
  assert.equal(reg.deities.size,9);
  assert.ok(aliases>=25);
  const s=traveler();
  const secret=reg.secrets.get('secret.ash')!;
  turn(resolveDevotion,s,{op:'investigate',id:secret.id},14,seed,false);
  let f=s;
  for(const clue of secret.clues){
    Object.assign(f.where,{city:clue.cityId,building:clue.buildingId});
    f=turn(resolveDevotion,f,{op:'investigate',id:clue.id}).state as WorldState;
  }
  assert.ok(projectS2(f,reg).world?.secrets.includes(secret.revelation));
  assert.ok(deityView(f,reg,'alden','pc').some(n=>n.also==='白日'));
  assert.ok(!deityView(f,reg,'alden').some(n=>n.also));
});

test('多神当日只反噬一次，过日再结。读者被动不争信、保护理智上限，吸血鬼无法借别名改信白日',()=>{
  const base=traveler(),white={op:'convert',deity:'金轮'};
  const p=resolveS2(base,reg,white,{tick:14,rev:1,seed});
  assert.ok(p.pending && p.state===base);
  const vampire=traveler();vampire.pc.race='race.vampire';
  for(const op of ['pray','convert','second_faith']) turn(resolveDevotion,vampire,{...white,op},14,seed,false);
  const sworn=act(base,white,14,true);
  const both=act(sworn,{op:'second_faith',deity:'deity.long_table'},14,true);
  assert.ok(both.pc.faith.backlash);
  assert.equal(both.pc.sanity.base,sworn.pc.sanity.base-20);
  const evening=step(both,DAY-1);
  assert.equal(evening.pc.sanity.base,both.pc.sanity.base);
  const next=step(evening,DAY);
  assert.equal(next.pc.sanity.base,both.pc.sanity.base-20);
  assert.equal(next.faith?.checked,1);
  assert.equal(step(next,DAY).pc.sanity.base,next.pc.sanity.base);
  const reader='deity.reader';
  turn(resolveDevotion,base,{op:'convert',deity:reader},14,seed,false);
  const chosen=act(base,{op:'pray',deity:reader},14,false,'读者198');
  assert.ok(chosen.pc.faith.readerMark);
  const safe=step(act(chosen,white,14,true),DAY);
  assert.equal(safe.pc.faith.backlash,null);
  assert.ok(safe.faith?.capProtected);
  for(const art of reg.deities.get(reader)!.arts)
    turn(resolveDevotion,safe,{op:'divine',deity:reader,art:art.id},DAY,seed,false);
  for(const s of [safe,base]){
    Object.assign(s.where,{city:null,civic:false,observed:false,lit:'pitch',wild:{regionId:'region.alden',anchored:false}});
    const before=s.pc.sanity.cap;
    const after=fieldState(advanceS1(s,reg,21));
    assert.ok(after.pc.sanity.cur<s.pc.sanity.cur);
    if(s===safe) assert.equal(after.pc.sanity.cap,before);
    else assert.ok(after.pc.sanity.cap<before);
  }
});

test('裂声铜哨借施神术不用改信，唇裂、讯息和代价仍结算。藏在账本里的赝品不能施术',()=>{
  const s=fieldState(traveler());
  const relic='relic.crack_whistle',target='npc.crew';
  s.party!.push({id:target,name:'桑',race:'race.human',expression:'neutral',band:'steady',mood:'同行'});
  s.pack.relics.push({id:relic,appraised:false,usedToday:false});
  const op={op:'divine',relic,target,words:'别上桥',rhythm:'三短一长'};
  turn(resolveDevotion,s,{...op,rhythm:'两短'},14,seed,false);
  s.relics.provenance[relic]={fake:false,hidden:true};
  const real=act(s,op);
  assert.deepEqual(real.pc.faith.depth,{});
  assert.ok(real.pc.wounds.some(x=>x.kind==='bitten_lip' && x.bleeding));
  assert.ok(real.pc.sanity.cur<s.pc.sanity.cur);
  assert.deepEqual(real.faith?.signals,[{to:target,words:'别上桥',tick:14}]);
  s.relics.provenance[relic]!.fake=true;
  turn(resolveDevotion,s,op,14,seed,false);
});

test('三次真实事迹让凡人收到祈求，能追问并付魂赐福。私密事件不传播',()=>{
  const deed={id:'d',kind:'rescue',text:'救出轮班者',must:true,meta:{who:'伊娜'}};
  const unheard=advanceS2(traveler(),reg,14,seed,[1,2,3].map(i=>({...deed,id:'d'+i,meta:{private:true}})));
  assert.deepEqual(unheard.faith?.petitions,[]);
  const asked=advanceS2(unheard,reg,15,seed,[1,2,3].map(i=>({...deed,id:'h'+i})));
  const inspect=act(asked,{op:'respond',action:'ask',id:'plea.1'},16);
  assert.match(JSON.stringify(inspect.faith?.petitions),/伊娜，求你/);
  const given=act(inspect,{op:'respond',action:'bless',id:'plea.1'},17);
  assert.equal(given.pack.zhan,inspect.pack.zhan-100);
  assert.equal((given.faith?.petitions as {souls:number}[])[0]?.souls,100);
  turn(resolveDevotion,given,{op:'respond',action:'bless',id:'plea.1'},18,seed,false);
});

test('十六条危机逐阶段提交两种证词，三十二个结局逐项改变价格、人口、交通、猎场、声望与城账',()=>{
  let endings=0;
  for(const c of reg.crises.values()){
    // 隔开同期其它案件，以便按条核对每笔增减。
    const forward=transaction(t=>{
      cityAccounts(t,c.city);
      tickChronicle({...t,r:{...t.r,crises:new Map([[c.id,c]])}});
    });
    const initial=turn(forward,traveler(c.city),{op:'advance_s2'}).state as WorldState;
    const before=crisisLedger(initial).cities[c.city]!;
    for(const b of c.branches){
      let s=structuredClone(initial),tick=14;
      for(const [i,stage] of c.stages.entries()){
        const line=crisisLedger(s).lines[c.id]!;
        assert.equal(line.stage,i);
        assert.equal(line.next,tick+stage.ticksToAdvance!);
        const op={op:'crisis',id:c.id,branch:b.id};
        s.where.building=(c as {sites?:string[]}).sites?.[i]??null;
        s=turn(resolveChronicle,s,op,tick).state as WorldState;
        turn(resolveChronicle,s,op,tick,seed,false);
        tick=line.next;
        s=turn(forward,s,{op:'advance_s2'},tick).state as WorldState;
      }
      assert.equal(crisisLedger(s).lines[c.id]!.ended,b.id);
      assert.equal(projectChronicle(s,reg).world!.cities[c.city]!.crises.find(x=>x.id===c.id)?.lean,b.id);
      const after=crisisLedger(s).cities[c.city]!;
      assert.notDeepEqual(after,before);
      for(const effect of b.effects){
        const [k,v='',n]=effect.split(':');
        switch(k){
          case 'population': assert.equal(after.population,before.population+Number(v));break;
          case 'price': assert.equal(after.pressure,before.pressure+Number(v)/100);break;
          case 'income': assert.equal(after.daily,before.daily+Number(v));break;
          case 'spawn': assert.equal(after.spawn,before.spawn+Number(v)/100);break;
          case 'close': assert.ok(after.closed.includes(v));break;
          case 'flag': assert.ok(after.flags.includes(v));break;
          case 'hunt': assert.ok(after.closedHunts.includes(v));break;
          case 'rep': assert.equal(s.pc.rep[v],Number(n));break;
          default: assert.fail(effect);
        }
      }
      assert.equal(projectCompany(s,reg).world!.cities[c.city]!.priceIndex,after.priceIndex);
      assert.ok(JSON.stringify(s2View(s,reg)).includes(b.outcome));
      endings++;
    }
  }
  assert.equal(endings,32);
});

test('灰轨、车队、索道、铁船按出发与到达两地钟售票。遭遇确实延误并改到站时间，退票还款且不能复退',()=>{
  for(const kind of ['rail','caravan','cable','ship']){
    const line=[...reg.lines.values()].find(l=>l.kind===kind)!;
    const s=traveler(line.stops[0]!.place);
    const row=timetable(s,reg,14).find(x=>x.line===line.id)!;
    assert.equal(row.leave,cityClock(reg,row.from.place,row.depart).stamp);
    assert.equal(row.arrive,cityClock(reg,row.to.place,row.due).stamp);
    if(kind==='cable') assert.match(row.leave,/10:05/);
    const op={op:'ticket',line:line.id,to:row.to.at};
    const ticketed=turn(resolveTravel,s,op).state as WorldState;
    assert.equal(projectTravel(ticketed,reg).pack?.zhan,s.pack.zhan-row.fare);
    const refund={op:'ticket',action:'refund',ticket:'ticket.1'};
    const returned=turn(resolveTravel,ticketed,refund).state as WorldState;
    assert.equal(returned.pack.zhan,s.pack.zhan);
    turn(resolveTravel,returned,refund,14,seed,false);
    const end=act(s,op,14,false,'延误91');
    const trip=(end.transport?.tickets as {status:string,due:number,delay:number,monster:string}[])[0]!;
    assert.ok(trip.monster && trip.delay>0);
    assert.equal(trip.due,row.due+trip.delay);
    assert.equal(trip.status,'arrived');
    assert.equal(end.time.clockCity,row.to.place);
    assert.equal(end.transport?.tick,trip.due);
    assert.equal(end.where.building,row.to.at);
    assert.ok(JSON.stringify(end.press?.events).includes(cityClock(reg,row.to.place,trip.due).stamp));
  }
});

test('开拓三步先搭火圈，凭退路雇值夜人，迁入后猎场立刻停产，次日见天，撤户后复暗',()=>{
  const s=traveler(),id='camp.peninsula';
  Object.assign(s.where,{zone:id,city:null,district:null,wild:{regionId:'region.alden',anchored:false},civic:false,lit:'pitch'});
  s.pack.items.push({id:'itm.oil',n:1});
  const camp=turn(resolveSettlements,s,{op:'camp'}).state as WorldState;
  assert.equal(camp.pack.zhan,s.pack.zhan-300);
  assert.equal(camp.where.civic,false);
  turn(resolveSettlements,camp,{op:'outpost'},15,seed,false);
  camp.where.tags.push('retreat');
  const post=act(camp,{op:'outpost'},15);
  const village=act(post,{op:'handover'},16);
  const town=crisisLedger(village).cities.alden!;
  assert.ok(town.closedHunts.includes(id));
  assert.equal(town.daily,-300);
  assert.ok(village.where.civic && village.where.tags.includes('no_spawn'));
  const dawn=(village.frontier?.sites as Record<string,{dawn:number}>)[id]!.dawn;
  assert.ok(dawn>DAY);
  assert.equal(projectSettlements(step(village,dawn-1),reg).time,undefined);
  const light=step(village,dawn);
  assert.equal(projectSettlements(light,reg).time?.light,'day');
  const empty=step(act(light,{op:'frontier',action:'evacuate'},dawn+1),dawn+DAY);
  assert.equal(crisisLedger(empty).cities.alden!.daily,0);
  assert.ok(!empty.where.civic && !empty.where.tags.includes('no_hunting'));
  assert.ok(!crisisLedger(empty).cities.alden!.closedHunts.includes(id));
});

test('八份日报先见标题，付费后见正文。跨城寄递送回执，失联者可据实救回',()=>{
  for(const press of reg.presses.values()){
    const s=step(traveler(press.city),DAY+14);
    const news=projectNewspaper(s,reg).world!.news.filter(n=>n.press===press.id);
    assert.ok(news.length && news.every(n=>!n.body));
    // R4：同一期不重复同一栏头，失联 0 人不印零值，招聘栏只刊真实招工。
    const cols=news.map(n=>n.title.match(/^〔[^〕]+〕/)?.[0]);
    assert.equal(new Set(cols).size,cols.length,press.id+' 出现重复栏目 '+JSON.stringify(cols));
    assert.ok(news.every(n=>!/尚有 0 张灯牌/.test(n.title)),press.id+' 出现零值失联');
    const op={op:'press',action:'buy',id:press.id};
    const boughtRes=turn(resolveNewspaper,s,op,DAY+14);
    const bought=boughtRes.state as WorldState;
    const mustRead=boughtRes.hooks.filter(h=>h.must);
    const optRead=boughtRes.hooks.filter(h=>!h.must);
    assert.equal(mustRead.length,1,press.id+' 必须呈现应仅留头条一句');
    assert.ok(optRead.length>=1,press.id+' 其余栏目应进可选信息');
    assert.equal(bought.pack.zhan,s.pack.zhan-5);
    assert.ok(projectNewspaper(bought,reg).world!.news.some(n=>n.press===press.id && n.body));
    assert.equal((turn(resolveNewspaper,bought,op,DAY+14).state as WorldState).pack.zhan,bought.pack.zhan);
  }
  const letter=act(traveler(),{op:'post',to:'mornhall',address:'中央站一楼',recipient:'白姨',words:'冬衣已经寄出。',receipt:true});
  const due=(letter.transport?.mail as {returnAt:number}[])[0]!.returnAt;
  const posted=step(letter,due);
  assert.equal((posted.transport?.mail as {status:string}[])[0]!.status,'received');
  const winter=step(posted,DAY*10);
  const [city,account]=Object.entries(crisisLedger(winter).cities).find(([,a])=>a.missing.length)!;
  const id=account.missing[0]!;
  winter.where.city=city;winter.pc.skills.cartography=1;
  const rescued=turn(resolveCompany,winter,{op:'rescue',id},DAY*10).state;
  const now=crisisLedger(rescued).cities[city]!;
  assert.equal(now.population,account.population+1);
  assert.ok(!now.missing.includes(id) && !(rescued.transport?.lostResidents as string[]).includes(id));
});

test('八组织委托登记在委托簿，交差按实际进度结算一次。喉契按期履约可解除，逾期窒息并执行遗嘱',()=>{
  for(const guild of reg.orgs.values()){
    const city=Object.keys(guild.seats)[0]!,org=guild.id,order=guild.jobs[0]!;
    const s=start(city);
    run(s,{op:'guild',action:'accept',org,order});
    const work=(s.v2.orgs?.work as {id:string,due:number}[])[0]!;
    assert.ok(projectFactions(s.v2,reg).quests?.some(q=>q.id===work.id));
    const entry=commissionsModule.read(s.v2).orders[work.id]!;
    assert.equal(entry.org,org);
    assert.equal(entry.due,work.due);
    const op={op:'guild',action:'finish',org,id:work.id};
    const before=s.v2.pack.zhan;
    // 完成各职业自身要求的进度后，沿正式总线核销委托、组织底联和报酬。
    entry.progress=entry.goal;
    run(s,op);
    assert.ok(s.v2.pc.rep[org]!>0,org);
    assert.ok(s.v2.pack.zhan>before);
    assert.ok(s.v2.tick<work.due);
    assert.ok(!projectFactions(s.v2,reg).quests?.some(q=>q.id===work.id));
    assert.ok(commissionsModule.read(s.v2).orders[work.id]!.settledAt!=null);
    turn(resolveFactions,s.v2,op,s.v2.tick,seed,false);
  }
  const will=act(traveler('blackwell'),{op:'sign',kind:'will',beneficiary:'幼妹',amount:1500},14,true);
  const oath=act(will,{op:'sign',kind:'throat',amount:600,due:20,beneficiary:'店主'},15,true);
  const paid=act(oath,{op:'guild',action:'settle',target:'ct.s2.2'},19);
  assert.ok(step(paid,20).pc.hp.cur>0);
  assert.equal((paid.orgs?.transfers as Record<string,number>)['店主'],600);
  const dead=step(oath,20);
  assert.equal(dead.pc.hp.cur,0);
  assert.equal((dead.orgs?.transfers as Record<string,number>)['幼妹'],1500);
  assert.equal(step(dead,22).pack.zhan,dead.pack.zhan);
});
