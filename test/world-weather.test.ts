import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import example from '../examples/潮尺工坊/content-pack.json' with {type:'json'};
import { ticksPerDay } from '../src/time.ts';
import { extendContent } from '../src/world/content-pack.ts';
import { WorldGame } from '../src/world/game.ts';
import { library, validateLibrary, type Climate, type Library } from '../src/world/library.ts';
import { sceneRef } from '../src/world/scene.ts';
import { create, light, observe, resolve, type Action, type State } from '../src/world/simulation.ts';
import { check, checksum, pack, restore } from '../src/world/transfer.ts';
import { advanceWeather, initialWeather, observeWeather } from '../src/world/weather.ts';
import { journey, solo } from './fixtures/world-journey.ts';
import { weatherCycle, weatherKit, weight } from './fixtures/world-weather.ts';

function play(s:State,kit:Library,action:Action) {
  const result=resolve(s,action,kit);
  assert.ok(result.turn,JSON.stringify({seed:s.seed,tick:s.ticks,scene:sceneRef(s),action,reason:result.reason}));
  return result.turn;
}
function next(s:State,kit:Library) {
  s.ticks++;
  advanceWeather(s,kit);
}

test('地区可引用底包或新增的气候。错版、重号、漏字段、非法后继或不可达天气在建库前拒绝',()=>{
  validateLibrary(library);
  const kit=extendContent(example);
  assert.equal(kit.extension?.version,2);
  assert.equal(kit.regions.at(-1)!.climate,kit.climates.at(-1)!.id);
  assert.ok(!library.climates.some(c=>c.id===kit.climates.at(-1)!.id));
  const pack=structuredClone(example);
  pack.world.regions[0]!.climate='cold-wet';
  pack.world.climates=[];
  assert.equal(extendContent(pack).regions.at(-1)!.climate,'cold-wet');
  const cycle=weatherCycle(['rain','cloudy','snow','clear'],4);
  const withClimate=(c:Climate)=>({...example,world:{climates:[c],regions:[{...example.world.regions[0]!,climate:c.id}]}});
  validateLibrary(extendContent(withClimate(cycle)));
  for (const breakIt of [
    (c:Climate)=>c.cold=false,
    (c:Climate)=>c.morningFog=0,
    (c:Climate)=>c.initial.rain=0,
    (c:Climate)=>c.initial.snow=-1,
    (c:Climate)=>c.initial.fog=1,
    (c:Climate)=>c.patterns[0]!.next.cloudy=.5,
    (c:Climate)=>c.patterns[0]!.next.cloudy=Number.MAX_SAFE_INTEGER+1,
    (c:Climate)=>c.patterns[0]!.next.cloudy=0,
    (c:Climate)=>c.patterns[0]!.next.rain=NaN,
    (c:Climate)=>c.patterns[0]!.next.snow=1,
    (c:Climate)=>c.patterns[1]!.next=weight('rain'),
    (c:Climate)=>c.patterns[2]!.next.rain=1,
    (c:Climate)=>c.patterns[0]!.duration=[0,2],
    (c:Climate)=>c.patterns[0]!.duration=[2,97],
    (c:Climate)=>c.patterns[0]!.wind=[50,49],
    (c:Climate)=>c.patterns[0]!.intensity=[1,101],
    (c:Climate)=>c.patterns[0]!.wind=[2,4,8],
    (c:Climate)=>c.patterns[0]!.kind='storm',
    (c:Climate)=>c.patterns.push(c.patterns[0]!),
    (c:Climate)=>Reflect.deleteProperty(c.initial,'fog'),
    (c:Climate)=>Object.assign(c.patterns[0]!,{url:'unknown'}),
  ]) {
    const c=structuredClone(cycle);
    breakIt(c);
    assert.throws(()=>extendContent(withClimate(c)),/无效/,String(breakIt));
  }
  const bad=structuredClone(example);
  bad.world.regions[0]!.climate='missing';
  assert.throws(()=>extendContent(bad),/气候/);
  bad.world.climates[0]!.id=library.climates[0]!.id;
  assert.throws(()=>extendContent(bad),/编号/);
  bad.requires.world--;
  assert.throws(()=>extendContent(bad),/不匹配/);
  const missing=structuredClone(library);
  missing.campaign.residents[0]!.art='unknown-art';
  assert.throws(()=>validateLibrary(missing),/居民/);
  const wrong=structuredClone(library);
  wrong.creatures[0]!.art=library.campaign.residents[0]!.art;
  assert.throws(()=>validateLibrary(wrong),/生物/);
});

test('插灯费用缺省为零，允许单列耗时和物品。非法数量、未知物品、超过携带上限及额外字段拒绝',()=>{
  const kit=weatherKit();
  const {id,charges}=kit.items[0]!;
  assert.equal(kit.opening.plant,undefined);
  for (const cost of [{},{souls:0},{ticks:2},{item:{id,count:charges}},{souls:1,ticks:1,item:{id,count:1}}]) {
    kit.opening.plant=cost;
    validateLibrary(kit);
  }
  for (const cost of [null,[],{souls:-1},{souls:Number.MAX_SAFE_INTEGER+1},{souls:1.5},{ticks:-1},{ticks:49},{ticks:.5},
    {item:null},{item:{id:'missing',count:1}},{item:{id}},{item:{id,count:0}},{item:{id,count:1.5}},
    {item:{id,count:charges+1}},{item:{id,count:1,hidden:true}},{extra:1}]) {
    Object.assign(kit.opening,{plant:cost});
    assert.throws(()=>validateLibrary(kit),/插灯/);
  }
});

test('可选插灯耗时也逐段计入地区天气，扣费失败一起回滚，缺省不推进段钟',()=>{
  for (const paid of [false,true]) {
    const kit=weatherKit('rain',1);
    kit.density={foes:0,devices:0};
    const {id}=kit.items[0]!;
    if (paid) kit.opening.plant={souls:1,ticks:1,item:{id,count:1}};
    validateLibrary(kit);
    const s=create('桥旁试灯'+paid,kit);
    play(s,kit,{type:'lamp'});
    play(s,kit,observe(s,kit).exits.find(e=>e.kind==='boundary')!.action);
    const {action,preview}=observe(s,kit).wilderness!;
    assert.ok(action && preview);
    const n=Number(paid),{jug,ticks}=s,stock=s.charges[id]!;
    assert.deepEqual([preview.souls,preview.ticks,preview.item?.count??0],[n,n,n]);
    if (paid) {
      const short=structuredClone(s);
      short.jug=0;
      assert.equal(resolve(short,action,kit).reason,'insufficient');
      short.jug=jug;
      short.charges[id]=0;
      assert.equal(resolve(short,action,kit).reason,'empty');
      short.charges[id]=stock;
      assert.deepEqual(short,s);
    }
    const clock=structuredClone(s);
    if (paid) next(clock,kit);
    const turn=play(s,kit,action);
    assert.deepEqual([turn.ticks,s.ticks,s.jug,s.charges[id]],[n,ticks+n,jug-n,stock-n]);
    assert.deepEqual(s.weather,clock.weather);
  }
});

test('左闭右开。先加上最后一段雨，再收干。雪后融水有余湿，强度与风只在段界抽取',()=>{
  const kit=weatherKit();
  kit.climates=[weatherCycle(['rain','clear','snow','fog','cloudy'])];
  validateLibrary(kit);
  const s=create('窗外的风',kit),now=()=>s.weather[s.map.area.id]!;
  const wind=structuredClone(now().wind);
  assert.deepEqual([now().kind,now().start,now().end,now().wet],['rain',0,2,0]);
  next(s,kit);
  assert.deepEqual(now().wind,wind);
  const damp=now().wet;
  next(s,kit);
  assert.deepEqual([now().kind,now().start,now().end],['clear',2,4]);
  assert.ok(damp>0 && now().wet>damp);
  const peak=now().wet;
  next(s,kit);
  assert.ok(now().wet>0 && now().wet<peak);
  next(s,kit);
  assert.equal(now().kind,'snow');
  assert.equal(now().snow,0);
  next(s,kit);next(s,kit);
  const cover=now().snow,wet=now().wet;
  assert.equal(now().kind,'fog');
  assert.ok(cover>0);
  next(s,kit);
  assert.ok(now().snow<cover && now().wet>wet);
  next(s,kit);
  assert.equal(now().kind,'cloudy');
  for (const kind of ['rain','snow'] as const) {
    const kit=weatherKit(kind,3),s=create('长时降水',kit);
    for (let t=0;t<30;t++) next(s,kit);
    assert.equal(s.weather[s.travel.home]![kind==='rain'?'wet':'snow'],1);
  }
});

test('晨雾按当地时刻加权，世界方向和抽取项独立于地名、地区顺序与出怪密度',()=>{
  const kit=weatherKit(),c=weatherCycle(['clear','fog'],3);
  c.initial.fog=1;c.morningFog=10;
  kit.climates=[c];
  validateLibrary(kit);
  const s=create('晨雾时差',kit),id=s.travel.home,network=structuredClone(s.travel);
  // 同一地区 05:00 和 09:00，其他地区的时差不动。
  s.travel.services[id]!.offset=-2;
  network.services[id]!.offset=6;
  let changes=0;
  for (let i=0;i<100;i++) {
    const seed='晨雾/'+i,morning=initialWeather(seed,kit,s.travel),late=initialWeather(seed,kit,network);
    for (const key of Object.keys(morning)) if (key!==id) assert.deepEqual(morning[key],late[key]);
    const a=morning[id]!,b=late[id]!;
    assert.deepEqual(a.wind,b.wind);
    if (a.kind!==b.kind) {
      assert.deepEqual([a.kind,b.kind],['fog','clear']);
      changes++;
    }
  }
  assert.ok(changes>0);
  const other=structuredClone(kit);
  other.density={foes:0,devices:0};
  other.regions.reverse().forEach(r=>r.name='雾谷');
  other.climates[0]!.patterns.reverse();
  assert.deepEqual(initialWeather(s.seed,other,s.travel),initialWeather(s.seed,kit,s.travel));
});

test('休整到清晨与逐段行动经过同样的日界。天气不改变判定、收支、照明与地图',()=>{
  const rain=weatherKit('rain',3),clear=weatherKit('clear',3);
  const seed='跨日换班',s=create(seed,rain),steps=structuredClone(s),dry=create(seed,clear);
  for (let t=0;t<ticksPerDay;t++) play(steps,rain,{type:'rest'});
  const sleep={type:'rest',until:'dawn'} as const;
  assert.equal(play(s,rain,sleep).ticks,ticksPerDay);
  play(dry,clear,sleep);
  assert.deepEqual(s.weather,steps.weather);
  assert.equal(s.weather[s.travel.home]!.wet,1);
  assert.equal(dry.weather[dry.travel.home]!.wet,0);
  const unweathered=(x:State)=>({...x,weather:null,v2:{...x.v2,time:{...x.v2.time,weather:null}}});
  assert.equal(s.v2.time.weather.kind,'rain');
  assert.equal(dry.v2.time.weather.kind,'clear');
  assert.deepEqual(unweathered(s),unweathered(dry));
  assert.deepEqual(light(s,rain),light(dry,clear));

  const poor=weatherKit('rain',3);
  poor.opening.souls=1;
  const game=new WorldGame(':memory:',{seed,kit:poor});
  try {
    const {read,send}=journey(game),before=read();
    const {result}=send(sleep,false);
    assert.ok(!result.ok && result.reason==='insufficient');
    assert.deepEqual(read().scene.weather,before.scene.weather);
  } finally {game.close();}
});

test('旅途中只感知出发地。折返、再前进、抵达和离区回访与一直在家的地区时钟一致',()=>{
  const kit=weatherKit('rain',2);
  for (const line of kit.campaign.journeys) Object.assign(line,{ticks:4,lit:true,offset:4,fare:1});
  const seed='陌生线路',home=create(seed,kit).travel.home;
  const target=kit.regions.find(r=>r.id!==home)!;
  const cold=weatherCycle(['snow'],2);
  cold.id='winter';
  kit.climates.push(cold);
  target.climate=cold.id;
  validateLibrary(kit);
  kit.opening.lampLife=24;
  const s=create(seed,kit),clock=structuredClone(s);
  play(s,kit,{type:'lamp'});
  const late=structuredClone(s);
  while (late.ticks<ticksPerDay-2) next(late,kit);
  play(late,kit,{type:'choose',id:'travel/depart/'+target.id});
  late.jug=0;
  const stranded=structuredClone(late);
  assert.equal(resolve(late,{type:'choose',id:'travel/on'},kit).reason,'journey_rations');
  assert.deepEqual(late,stranded);
  const travel=(id:string)=>{
    play(s,kit,{type:'choose',id:'travel/'+id});
    play(clock,kit,{type:'rest'});
    assert.deepEqual(s.weather,clock.weather);
  };
  travel('depart/'+target.id);
  assert.equal(observeWeather(s,kit).kind,'rain');
  const before=structuredClone(s);
  assert.equal(resolve(s,{type:'rest'},kit).reason,'in_transit');
  assert.deepEqual(s,before);
  travel('on');travel('back');
  assert.equal(observeWeather(s,kit).kind,'rain');
  travel('on');travel('on');travel('on');
  assert.equal(s.map.area.id,target.id);
  assert.equal(observeWeather(s,kit).kind,'snow');
  assert.ok(s.weather[target.id]!.snow>0);
  travel('depart/'+home);
  assert.equal(observeWeather(s,kit).kind,'snow');
  travel('on');travel('on');travel('on');
  assert.equal(s.map.area.id,home);
  assert.equal(observeWeather(s,kit).kind,'rain');
});

test('替换气候后无灯重建、普通灯和主动插灯三支仍按相同段钟换雨，只有插灯支保留布局',()=>{
  const kit=weatherKit();
  kit.density={foes:0,devices:0};
  kit.climates=[weatherCycle(['clear','rain','fog'],2)];
  const first=create('三次回到山口',kit);
  play(first,kit,{type:'lamp'});
  const wild=observe(first,kit).exits.find(e=>e.kind==='boundary')!;
  play(first,kit,wild.action);
  const ref=sceneRef(first);
  assert.equal(observeWeather(first,kit).kind,'clear');
  const clock=structuredClone(first);
  next(clock,kit);next(clock,kit);
  for (const way of ['dark','lamp','plant']) {
    const s=structuredClone(first);
    if (way==='dark') play(s,kit,{type:'lamp'});
    if (way==='plant') play(s,kit,observe(s,kit).wilderness!.action!);
    play(s,kit,observe(s,kit).exits.find(e=>e.id===s.map.start)!.action);
    if (way==='dark') play(s,kit,{type:'lamp'});
    play(s,kit,observe(s,kit).exits.find(e=>e.id===wild.id)!.action);
    assert.equal(sceneRef(s).layout===ref.layout,way==='plant');
    assert.equal(light(s,kit).sky,'eternal');
    assert.deepEqual(s.weather,clock.weather);
    assert.equal(observeWeather(s,kit).kind,'rain');
  }
});

test('试算、重复提交与分支不重抽，半途导出后按内容和动作重算。篡改天气或摘要均拒绝',t=>{
  const folder=mkdtempSync(join(tmpdir(),'sp-weather-'));
  t.after(()=>rmSync(folder,{recursive:true,force:true}));
  const source=join(folder,'initial.sqlite'),dest=join(folder,'restored');
  const kit=weatherKit();
  kit.climates=[weatherCycle(['rain','clear','snow','fog'],2)];
  const game=new WorldGame(source,{seed:'积雪和足迹',kit});
  const side={...solo,branchId:'window'};
  try {
    const {send}=journey(game);
    const damp=send({type:'rest'});
    const end=send({type:'rest'});
    assert.equal(damp.scene.weather.kind,'rain');
    assert.equal(end.scene.weather.kind,'clear');
    const branch=game.branch(solo,1,side.branchId);
    assert.deepEqual(branch.scene.weather,damp.scene.weather);
    assert.deepEqual(journey(game,side.branchId).send({type:'rest'}).scene.weather,end.scene.weather);
    send({type:'rest'});send({type:'rest'});
    assert.equal(game.open(solo).scene.weather.kind,'snow');
  } finally {game.close();}
  const original=pack(source,kit);
  assert.equal(restore(original,dest,kit).branches,2);
  assert.deepEqual(pack(join(dest,'world.sqlite'),kit),original);
  const changed=structuredClone(kit);
  changed.climates[0]!.patterns[0]!.wind=[0,0];
  assert.throws(()=>check(original,changed),/不匹配/);
  const injected=structuredClone(original);
  Object.assign(injected.data,{weather:{kind:'clear'}});
  injected.sha256=checksum(injected.data);
  assert.throws(()=>check(injected,kit),/校验/);
  const forged=structuredClone(original);
  forged.data.branches[0]!.events[0]!.state=checksum('晴朗');
  forged.sha256=checksum(forged.data);
  assert.throws(()=>check(forged,kit),/重算/);
});
