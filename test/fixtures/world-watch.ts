import assert from 'node:assert/strict';
import { library, validateLibrary, type Library } from './generated.ts';
import { create, light, observe, resolve, type State, type Action } from '../../src/world/simulation.ts';
import { generateMap } from '../../src/world/map.ts';
import { board, position, validDeck, navigation } from '../../src/world/space.ts';
import { watchEffect } from '../../src/world/watch.ts';
import { localTime } from '../../src/world/travel.ts';

export function swappedWatch(tag:string) {
  const kit=structuredClone(library);
  kit.opening.souls=72;kit.opening.lampLife=90;
  kit.density.foes=100;
  for(const [n,pool] of [kit.places,kit.creatures,kit.fixtures,kit.items,kit.campaign.assists,
    kit.campaign.duties,kit.campaign.residents,kit.campaign.reactions].entries())
    for(const [i,def] of pool.entries()) {
      def.id='v-'+n+'-'+i;
      if ('name' in def) def.name=tag+def.name;
    }
  kit.campaign.residentNames=['夏娜','特里','兰','洛伊','桑迪','格雷'];
  kit.regions.forEach((r,i)=>{r.name=tag+i;r.stems=['石子','羽毛','露珠'];});
  validateLibrary(kit);
  return kit;
}

// 只按地形选测试起点。第一处野地必须与第二处野地相接，床位和人员能否安排随后实走验收。
export function watchRoute(label:string,kit:Library,requireFoe=false) {
  for(let i=0;i<50;i++) {
    const seed=label+'/'+i,map=generateMap(seed,kit);
    const home=map.start;
    for (const at of map.sites[home]!.exits) {
      if(map.sites[at]!.settled) continue;
      const road=map.sites[at]!.exits.find(id=>!map.sites[id]!.settled);
      if(!road) continue;
      if(requireFoe && !create(seed,kit).troubles[road]?.foe) continue;
      return {seed,at,road,home};
    }
  }
  throw new Error('缺少两段野路 '+label);
}

export function take(s:State,kit:Library,steps?:Action[]) {
  function play(action:Action) {
    const result=resolve(s,action,kit);
    assert.ok(result.turn,JSON.stringify([s.seed,s.ticks,s.at,action,result]));
    steps?.push(action);
    return result.turn;
  }
  const panel=()=>observe(s,kit).panels.flatMap(p=>p.options);
  function choose(code:string) {
    const option=panel().find(o=>o.action.id===code || o.action.id.startsWith(code+'/'));
    assert.ok(option,s.seed+' 第 '+s.ticks+' 段 缺少 '+code);
    return play(option.action);
  }
  const go=(to:string)=>play({type:'go',to});
  const rest=(segments:number)=>{
    for(let j=0;j<segments;j++) play({type:'rest'});
  };
  const travel=(to:string)=>{
    choose('travel/depart/'+to);
    while(s.travel.road) choose('travel/on');
    assert.equal(s.map.area.id,to);
  };
  const ensureLight=()=>{if(!light(s,kit).lit)play({type:'lamp'});};
  const calm=()=>{
    const foe=s.troubles[s.at]?.foe;
    if(foe?.phase==='watch') play({type:'use',id:kit.items.find(it=>it.tags.includes(foe.calm))!.id});
  };
  return {play,choose,go,rest,travel,ensureLight,calm,panel};
}

export function openWatch(label:string,kit:Library,mode=0,requireFoe=false) {
  const route=watchRoute(label,kit,requireFoe);
  const s=create(route.seed,kit),steps:Action[]=[];
  const {play,go,panel,calm,ensureLight,choose}=take(s,kit,steps);
  play({type:'lamp'});
  go(route.at);calm();
  go(route.road);
  // 未插灯的野地重返会重排，新出现的生物也须安抚后才能扎营。
  go(route.at);ensureLight();calm();
  const huts=panel().filter(o=>o.action.id.startsWith('town/camp/'));
  assert.ok(huts.length,'没有可用铺位 '+route.seed);
  play((huts.find(o=>o.action.id==='town/camp/'+mode)??huts[0]!).action);
  const station=s.society.stations[route.at]!,space=s.map.sites[route.at]!.space;
  assert.ok(validDeck(space,space.decks[0]!));
  const tiles=navigation(space)!;
  const grid=board(space).map(p=>p.key);
  for(const b of station.beds) {
    assert.ok(tiles.has(position(b.front)));
    for(const p of [b,b.end]) {
      assert.equal(tiles.has(position(p)),false);
      assert.ok(!grid.includes(position(p)));
    }
  }
  choose('town/post');
  assert.equal(station.stage,2);
  assert.ok(station.watch.shift,route.seed);
  return {s,steps,station,route};
}

export function checkAccounts(s:State) {
  for(const store of Object.values(s.society.areas)) {
    assert.equal(store.stock,store.opening+store.deposited-store.building-store.expenses);
    assert.ok(store.stock>=0);
    for (const [i,day] of store.days.entries()) {
      if(i) assert.equal(day.opening,store.days[i-1]!.after);
      assert.equal(day.before,day.opening+day.deposited-day.building-day.expenses);
      assert.equal(day.after,day.before+day.imported+day.wages+day.hunted-day.food-day.fuel);
      assert.ok(day.after>=0);
      assert.equal(new Set(day.workers).size,day.workers.length);
    }
  }
  for(const p of Object.values(s.society.stations)) {
    assert.ok(p.watch.pot>=0);
    const found=p.crew.filter(id=>s.company.members[id]?.post===p.site);
    assert.deepEqual(found,p.crew);
    const log=p.watch.reports;
    assert.equal(new Set(log.map(q=>q.id)).size,log.length);
    for(const receipt of log) if(receipt.reason) assert.equal(receipt.warehouse+receipt.donated,0);
  }
}

export function watchBatch(count:number,tag:string) {
  const summary={count,ticks:0,reportRows:0,wages:0,settled:0,days:0,reliefRows:0,answers:0,beacons:0,signals:0,
    styles:[0,0,0],away:0,immune:0,expired:0,withoutOil:0,litRests:0,replies:{} as Record<string,number>};
  for(let n=0;n<count;n++) {
    // 不能让某一种回复只遇见一种分工或一种时长。每轮六种答复轮换资料、路程和人员。
    const round=Math.floor(n/6),timing=(n+Math.floor(round/2))%4;
    const variant=swappedWatch(['海边','矿区','小镇'][(n+round)%3]!);
    if(timing===1) {
      variant.campaign.duties.forEach(d=>{d.segments=4;d.duration=9;});
      variant.campaign.workday.required=4;
    }
    if(timing===3) {
      variant.density.devices=0;
      variant.campaign.residents.forEach(p=>p.nightborn=!p.nightborn);
    }
    if(n%7===1) variant.campaign.residentNames=['莫'];
    if(n%11===4) {
      variant.campaign.town.dailyImport=1;
      variant.campaign.workday.pay=1;
    }
    validateLibrary(variant);
    const {s,route,station}=openWatch(tag+n,variant,(n+Math.floor(round/3))%3);
    const {choose,play,go,rest,travel,ensureLight}=take(s,variant);
    const area=s.map.area.id,away=variant.regions.find(r=>r.id!==area)!.id;
    const kind=(n+round)%2?'warning':'beacon';
    const duty=variant.campaign.duties.find(d=>d.effect===kind)!;
    choose('town/duty/'+duty.id+'/'+route.road);
    const original=station.watch.shift!;
    const worker=s.company.members[original.worker]!;
    if(!worker.mind) summary.immune++;
    if((n+Math.floor(round/2))%3!==0) {choose('town/settle');summary.settled++;}
    choose('town/manage');
    const roster=station.crew.map(id=>({id,art:s.company.members[id]!.art}));
    const capacity=station.beds.length;
    go(route.home);
    assert.deepEqual(s.map.sites[route.at]!.space.decks,[]);
    assert.equal(station.berths,capacity);
    assert.equal(station.beds.length,station.stage===3?capacity:0);
    if(s.on)play({type:'lamp'});
    const call=s.faith.petitions.find(v=>v.source===original.id)!;
    assert.ok(call,s.seed);
    choose('faith/ask/'+call.id);
    const answer=['give','bargain','decline','harm','silent','answer'][n%6]!;
    const method=answer==='answer' && original.due-s.ticks<=1?'give':answer;
    choose('faith/'+method+'/'+call.id);
    assert.equal(call.reply,method);
    const path=kind+'/'+method;
    summary.replies[path]=(summary.replies[path]??0)+1;
    assert.equal(resolve(s,{type:'choose',id:'faith/give/'+call.id},variant).reason,'unavailable');
    summary.answers++;
    if((n+Math.floor(round/6))%3===2) {
      travel(away);summary.away++;
      rest(6);
      assert.equal(observe(s,variant).desk?.rosters.length??0,0);
      travel(area);
    }
    for(let i=0;i<24 && !watchEffect(s,route.road,kind);i++)rest(1);
    const service=watchEffect(s,route.road,kind);
    assert.ok(service,JSON.stringify([s.seed,station.watch]));
    if(kind==='warning') {
      assert.equal(service.subject,s.troubles[route.road]!.foe!.id);
      summary.signals++;
    } else summary.beacons++;
    if(!s.on)play({type:'lamp'});
    go(route.at);
    assert.equal(station.beds.length,capacity);
    for(const person of roster) assert.equal(s.company.members[person.id]!.art,person.art);
    go(route.road);
    if(kind==='beacon') {
      if(s.on) play({type:'lamp'});
      assert.equal(light(s,variant).source,'beacon');
    }
    play({type:'fight',move:'enter'});
    const f=observe(s,variant).trouble!.foe!;
    if(kind==='warning') assert.ok(f.warned);
    play({type:'fight',move:'guard'});
    play({type:'fight',move:'leave'});
    ensureLight();go(route.at);go(route.home);
    if(s.on)play({type:'lamp'});
    for(let d=0;d<3;d++) {
      // 远行后夜里才回城时，先按实际剩余理智试算长休。若在暗处被追上，改为带灯休息。
      const attempt=structuredClone(s),action={type:'rest',until:'dawn'} as const;
      const forecast=resolve(attempt,action,variant);
      assert.ok(forecast.turn,s.seed);
      if (!attempt.hp) {
        assert.match(forecast.turn.text,/独见/);
        assert.ok(!localTime(attempt).dawn && attempt.ticks<s.ticks+48);
        assert.equal(attempt.society.areas[area]!.days.length,s.society.areas[area]!.days.length);
        play({type:'lamp'});summary.litRests++;
      }
      play(action);
      assert.ok(s.hp && localTime(s).dawn,s.seed);
      if(attempt.hp) assert.deepEqual(s,attempt,s.seed);
      if(s.on)play({type:'lamp'});
      checkAccounts(s);
    }
    const store=s.society.areas[area]!;
    for(const r of store.days) {
      assert.equal(r.wages,r.workers.length*variant.campaign.workday.pay);
      summary.wages+=r.wages;
    }
    const active=s.company.members[station.watch.shift?.worker??''];
    if(active) assert.ok(active.alive && active.site===route.at);
    assert.equal(station.stage===3,s.map.sites[station.site]!.settled);
    summary.styles[station.style]!++;
    summary.days+=store.days.length;
    summary.reportRows+=station.watch.reports.length;
    summary.reliefRows+=station.watch.changes.length;
    summary.expired+=s.faith.petitions.filter(p=>p.reply==='ended').length;
    summary.withoutOil+=Number(!station.supplied);
    summary.ticks+=s.ticks;
  }
  return summary;
}

if(import.meta.main) {
  const count=Number(process.argv[2]??120);
  assert.ok(Number.isSafeInteger(count) && count>0);
  console.log(watchBatch(count,process.argv[3]??'值夜'));
}
