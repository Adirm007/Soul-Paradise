import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdtempSync,rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ticksPerDay } from '../src/time.ts';
import { seasonAt,seasonalWeights } from '../src/world/calendar.ts';
import { extendContent } from '../src/world/content-pack.ts';
import { WorldGame } from '../src/world/game.ts';
import { library,validateLibrary } from '../src/world/library.ts';
import { create,observe,resolve,status,type Interval } from '../src/world/simulation.ts';
import { check,pack,restore } from '../src/world/transfer.ts';
import { journey,solo } from './fixtures/world-journey.ts';
import { weatherKit } from './fixtures/world-weather.ts';
import { openWatch,swappedWatch,take } from './fixtures/world-watch.ts';

const calendar={seasonDays:1,startSeason:'winter'};
const sleep={type:'rest',until:'dawn'} as const;
test('历书只按世界段号换季，内容包可替换季长和开局季节，不能越过气候限制',()=>{
  const make=(value:unknown)=>extendContent({format:'soul-content-1',id:'short-year',version:1,name:'短年',
    requires:{world:library.version,campaign:library.campaign.id,version:library.campaign.version},world:{calendar:value}});
  const kit=make(calendar);
  assert.deepEqual(kit.calendar,calendar);
  for(const value of [{...calendar,seasonDays:0},{...calendar,seasonDays:1.5},{...calendar,seasonDays:367},
    {...calendar,startSeason:'rain'},{...calendar,offset:6}]) assert.throws(()=>make(value));
  for(const [i,season] of ['winter','spring','summer','autumn','winter'].entries()) {
    assert.deepEqual(seasonAt(i*ticksPerDay,kit.calendar),{season,seasonDay:1,seasonProgress:0});
    assert.equal(seasonAt((i+1)*ticksPerDay-1,kit.calendar).season,season);
  }
  assert.ok(seasonalWeights.winter.snow>seasonalWeights.summer.snow);
  const two={seasonDays:2,startSeason:'summer'};
  assert.deepEqual(seasonAt(ticksPerDay,two),{season:'summer',seasonDay:2,seasonProgress:.5});
});

test('跨季长休与 48 个半小时一致，未到期的地区天气不重抽，失败无部分账和预报',()=>{
  const kit=weatherKit('rain',7);
  kit.calendar=calendar;
  const s=create('檐下守日',kit),steps=structuredClone(s);
  const phase=()=>observe(steps,kit).calendar;
  for(let t=0;t<ticksPerDay;t++) {
    if(t===0) assert.equal(phase().phase,'dawn');
    if(t===12) assert.equal(phase().phase,'noon');
    if(t===23) assert.equal(phase().phase,'dusk');
    if(t===24) assert.equal(phase().phase,'night');
    assert.ok(resolve(steps,{type:'rest'},kit).turn);
  }
  assert.equal(resolve(s,sleep,kit).turn?.ticks,ticksPerDay);
  assert.deepEqual(s.weather,steps.weather);
  assert.equal(s.weather[s.travel.home]!.start,42);
  assert.equal(s.weather[s.travel.home]!.end,49);
  assert.deepEqual(observe(s,kit).calendar,phase());
  assert.equal(phase().season,'spring');
  const poor=structuredClone(kit);
  poor.opening.souls=1;
  const stalled=create('末段缺粮',poor),before=structuredClone(stalled),forecast:Interval[]=[];
  assert.equal(resolve(stalled,sleep,poor,forecast).reason,'insufficient');
  assert.deepEqual(stalled,before);
  assert.deepEqual(forecast,[]);
});

test('途中跨季，到站只改当地日历钟面与日照',()=>{
  const kit=weatherKit('clear',4);
  kit.calendar=calendar;
  for(const line of kit.campaign.journeys) Object.assign(line,{ticks:4,offset:4,daylight:4,lit:true,fare:1});
  validateLibrary(kit);
  const s=create('两地日晷',kit);
  const target=kit.regions.find(r=>r.id!==s.map.area.id)!;
  while(s.ticks<ticksPerDay-2) assert.ok(resolve(s,{type:'rest'},kit).turn);
  for(const id of ['depart/'+target.id,'on','on','on']) {
    assert.ok(resolve(s,{type:'choose',id:'travel/'+id},kit).turn);
    const c=observe(s,kit).calendar;
    assert.equal(c.season,s.ticks<ticksPerDay?'winter':'spring');
    if(s.travel.road) assert.equal(c.phase,'eternal');
  }
  assert.equal(s.map.area.id,target.id);
  assert.equal(status(s).clock,'09:00');
  assert.equal(observe(s,kit).calendar.sunProgress,6/7);
  assert.equal(observe(s,kit).calendar.phase,'afternoon');
});

test('常住到首次当地清晨才见天光。一步走出覆盖仍永夜，迁回居民立即复暗',()=>{
  const kit=swappedWatch('林间');
  kit.calendar=calendar;
  const {s,route}=openWatch('第一声晨钟',kit,1);
  const {choose,play}=take(s,kit);
  const view=()=>observe(s,kit);
  choose('town/settle');
  assert.equal(view().calendar.phase,'eternal');
  const first=s.map.sites[route.at]!.sunrise;
  assert.ok(first && first>s.ticks);
  play(sleep);
  assert.equal(s.ticks,first);
  assert.equal(view().calendar.phase,'dawn');
  assert.equal(view().wilderness?.retained,false);
  const walk=(id:string)=>play({type:'walk',to:view().space.connections.find(c=>c.toDeck===id)!.to});
  const approach=view().space.connections.some(c=>c.toDeck==='approach');
  if (approach) walk('approach');
  walk('fork');
  assert.equal(view().calendar.phase,'eternal');
  if (approach) walk('approach');
  walk('entry');
  assert.equal(view().calendar.phase,'dawn');
  choose('town/withdraw');
  assert.equal(view().calendar.phase,'eternal');
});

test('换季后入野，三支半途迁档和离开后重放均保留各自段钟、地形、行动与摘要',t=>{
  const folder=mkdtempSync(join(tmpdir(),'sp-seasons-'));
  t.after(()=>rmSync(folder,{recursive:true,force:true}));
  const file=join(folder,'original.sqlite'),kit=weatherKit('fog',7);
  kit.calendar=calendar;
  const game=new WorldGame(file,{seed:'桥头的冬尽',kit});
  const modes=['main','lantern','stake'];
  const snapshots=new Map<string,ReturnType<WorldGame['open']>>();
  try {
    const path=journey(game);
    const morning=path.send(sleep);
    assert.equal(morning.scene.calendar.season,'spring');
    const gate=morning.scene.exits.find(e=>e.kind==='boundary')!;
    const field=path.send(gate.action);
    for(const branch of modes.slice(1)) game.branch(solo,field.state.version,branch);
    journey(game,'lantern').send({type:'lamp'});
    journey(game,'stake').send(field.scene.wilderness!.action!);
    for(const branchId of modes) {
      const row=game.open({...solo,branchId});
      assert.equal(row.scene.calendar.phase,'eternal');
      assert.equal(row.scene.frame.retained,branchId==='stake');
      assert.equal(row.scene.frame.layout,field.scene.frame.layout);
      snapshots.set(branchId,row);
    }
  } finally {game.close();}
  const mid=pack(file,kit),dest=join(folder,'restored');
  assert.equal(restore(mid,dest,kit).branches,3);
  const db=join(dest,'world.sqlite');
  assert.deepEqual(pack(db,kit),mid);
  const other=structuredClone(kit);
  other.calendar.seasonDays++;
  assert.throws(()=>check(mid,other),/不匹配/);
  const resumed=new WorldGame(db,{kit});
  try {
    for(const [branchId,old] of snapshots) assert.deepEqual(resumed.open({...solo,branchId}),old);
    for(const branchId of modes) {
      const ref={...solo,branchId},old=snapshots.get(branchId)!;
      const back=old.scene.exits.find(e=>e.kind==='boundary' && e.id===old.steps.at(1)!.from)!;
      const town=resumed.act({...ref,expectedVersion:old.state.version,actionId:'leave',action:back.action});
      assert.ok(town.result.ok);
      const next=town.scene.exits.find(e=>e.exit===back.exit)!;
      const again=resumed.act({...ref,expectedVersion:town.state.version,actionId:'again',action:next.action});
      assert.ok(again.result.ok);
      assert.equal(again.scene.frame.layout===old.scene.frame.layout,branchId==='stake');
      assert.equal(again.scene.calendar.season,'spring');
      const history=resumed.branch(ref,old.state.version,'earlier-'+branchId);
      assert.deepEqual(history.scene,old.scene);
    }
  } finally {resumed.close();}
  const data=pack(db,kit),final=join(folder,'final');
  assert.equal(restore(data,final,kit).branches,6);
  assert.deepEqual(pack(join(final,'world.sqlite'),kit),data);
});
