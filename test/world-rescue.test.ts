import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { WorldGame } from './fixtures/generated.ts';
import { pack, restore } from './fixtures/generated.ts';
import { create, light, observe, resolve, status, type Interval, type State } from '../src/world/simulation.ts';
import { helper, memberLabel, rescueLeft, witnessed } from '../src/world/company.ts';
import { costOfFaith, knownRemains, settleMind } from '../src/world/expedition.ts';
import { navigation, position } from '../src/world/space.ts';
import { passengerNotes } from '../src/world/travel.ts';
import { story } from '../src/world/story.ts';
import { validateLibrary } from './fixtures/generated.ts';
import { swappedWatch, take } from './fixtures/world-watch.ts';
import { journey, solo } from './fixtures/world-journey.ts';

function rescueParty(seed:string) {
  const kit=swappedWatch(seed);
  for(const line of kit.campaign.journeys) Object.assign(line,{ticks:4,lit:false,offset:4,daylight:12});
  validateLibrary(kit);
  const s=create(seed,kit),start=s.at,people=Object.values(s.company.members);
  const companion=people.find(p=>p.mind && p.talent!=='guide')!,night=people.find(p=>!p.mind)!;
  const actions=take(s,kit);
  for(const p of [companion,night]) actions.choose('people/join/'+p.id);
  const wild=s.map.sites[start]!.exits.find(id=>!s.map.sites[id]!.settled)!;
  const to=Object.keys(s.travel.services).find(id=>id!==s.map.area.id)!;
  return {s,kit,companion,night,wild,start,to,...actions};
}

const setMind=(s:State,current:number,limit=80)=>Object.assign(s.sanity,{current,recoverableMax:limit});

test('独见从首次跌破界线后开始倒数。即时祈祷不走钟，16 脱离追杀，31 才平静',()=>{
  const {s}=rescueParty('悬灯');
  setMind(s,52);
  const segment=(outside:boolean,lit:boolean,rest=false,danger=false)=>{
    const step=settleMind(s.sanity,s.pursuit,{outside,lit,rest,danger});
    s.sanity=step.next;s.pursuit=step.pursuit;
    return [s.sanity.current,s.sanity.recoverableMax,status(s).rescue];
  };
  assert.deepEqual(segment(true,false,false,true),[36,78,null]);
  segment(true,true);
  costOfFaith(s,{prayer:3,gift:5});
  assert.deepEqual([s.sanity.current,s.sanity.recoverableMax],[26,76]);
  assert.deepEqual(segment(true,false),[12,74,2]);
  assert.deepEqual(segment(true,true,true),[14,72,1]);
  const again=structuredClone(s);
  costOfFaith(again,{miracle:2});
  assert.equal(status(again).rescue,1);
  assert.deepEqual(segment(true,true,true),[16,70,null]);
  assert.equal(status(s).mood,'panic');
  segment(false,true,true);
  assert.deepEqual(segment(false,true,true),[32,90,null]);
  assert.equal(status(s).mood,'uneasy');
  assert.equal(s.ticks,0);
});

test('同程两人的追杀分别恢复，夜生者可接手援护。公共地图、旁人的记录和提示词没有独见画面',()=>{
  for(const seed of ['零星的火','晴天的路']) {
    const {s,kit,companion:p,night,wild,go,play,choose}=rescueParty(seed);
    setMind(s,27);
    Object.assign(p.mind!,{current:27,recoverableMax:80});
    go(wild);
    assert.equal(light(s,kit).lit,false);
    assert.equal(helper(s)?.id,night.id);
    const before=structuredClone(s),vision=witnessed(s,p.id,false)!;
    assert.equal(vision.rescue,2);
    assert.ok(vision.private && vision.shadow);
    assert.equal(status(s).rescue,2);
    assert.equal(witnessed(s,night.id,false)!.condition,'immune');
    const scene=observe(s,kit),view=scene.party.find(v=>v.id===p.id)!;
    assert.ok(view.distress && view.alive);
    assert.ok(!('rescue' in view) && !('mind' in view) && !('shadow' in view));
    const prompt=story(s,kit,undefined,'看看大家').prompt([]);
    assert.ok(prompt.includes('只有旅人看得见：'+status(s).private));
    assert.ok(!prompt.includes(vision.private));
    for(const data of [JSON.stringify(scene),JSON.stringify(witnessed(s,night.id)),prompt.split('<现场参考>')[1]!]) {
      assert.ok(!data.includes(vision.private));
      assert.ok(!data.includes(status(s).private));
    }
    assert.deepEqual(s,before);
    assert.equal(resolve(s,{type:'choose',id:'people/comfort/'+p.id},kit).reason,'unavailable');
    play({type:'lamp'});
    choose('people/comfort/'+p.id);
    assert.deepEqual([status(s).rescue,rescueLeft(p),p.mind!.current],[1,1,15]);
    assert.equal(witnessed(s,p.id)!.shadow,vision.shadow);
    choose('people/comfort/'+p.id);
    assert.deepEqual([status(s).rescue,rescueLeft(p),p.mind!.current],[null,null,17]);
    assert.equal(witnessed(s,p.id)!.private,'');
    assert.equal(night.mind,null);
    assert.equal(night.pursuit,0);
    assert.equal(s.expedition.remains.length,0);
    assert.equal(s.troubles[wild]!.foe!.id,before.troubles[wild]!.foe!.id);
    assert.equal(rescueLeft(before.company.members[p.id]!),2);
  }
});

test('第三段开始先判原地倒下，再走路或买票。多人同段到期不多走时钟、重复扣费或跳到下一站',()=>{
  const {s,kit,companion:p,night,start,wild,to,go}=rescueParty('早班');
  p.mind!.current=10;p.pursuit=2;
  const point=observe(s,kit).actors.find(v=>v.person===p.id)!;
  const both=structuredClone(s),boarding=structuredClone(s);
  const turn=go(wild);
  assert.ok(turn.text.includes(memberLabel(p,s)));
  const drop=knownRemains(s).find(r=>r.owner===p.id)!;
  assert.equal(drop.site,start);
  assert.ok(drop.point);
  assert.equal(position(drop.point),position(point));
  assert.equal(p.fallAt,0);
  assert.ok(!p.joined && !p.alive && p.fallSeen);
  assert.equal(night.site,wild);
  assert.equal(s.ticks,1);
  assert.equal(witnessed(s,p.id),undefined);
  assert.ok(!turn.text.includes('黑影'));
  take(boarding,kit).choose('travel/depart/'+to);
  assert.deepEqual(boarding.travel.road!.crewIds,[night.id]);
  assert.equal(knownRemains(boarding)[0]!.site,start);
  setMind(both,10);both.pursuit=2;
  assert.ok(!take(both,kit).panel().some(o=>/^people\/(comfort|rescue)\//.test(o.action.id)));
  const balance=both.jug,depart='travel/depart/'+to;
  const end=take(both,kit).choose(depart);
  assert.equal(end.topic,'vision');
  assert.deepEqual([both.ticks,both.hp,both.travel.road,both.travel.tickets.length],[0,0,null,0]);
  assert.equal(both.expedition.remains.find(r=>!r.owner)!.amount,balance);
  assert.equal(both.expedition.remains.length,2);
  assert.equal(resolve(both,{type:'rest'},kit).reason,'fallen');
  assert.equal(both.expedition.deaths,1);
  assert.ok(!story(both,kit,end,'身旁的人看到了什么').prompt([]).includes(end.text));
  const {choose}=take(both,kit);
  choose('field/return');
  assert.ok(both.hp && both.company.members[night.id]!.joined);
  for(const r of knownRemains(both)) {
    const code='field/recover/'+r.id;
    choose(code);
    assert.equal(resolve(both,{type:'choose',id:code},kit).reason,'unavailable');
  }
  assert.equal(both.jug,balance+1);
  assert.equal(both.expedition.remains.length,0);
});

test('在途借灯只亮一段。途中死亡留在原票根，救援失败不登记下一程、不在异地生成乘客',()=>{
  const {s,kit,start,to,night,companion:p,choose,panel}=rescueParty('无灯车厢');
  setMind(s,27);
  p.mind!.current=13;
  choose('travel/depart/'+to);
  assert.deepEqual([rescueLeft(p),status(s).rescue],[1,2]);
  const frames:Interval[]=[];
  const borrow='travel/on/rescue/'+night.id;
  assert.ok(resolve(s,{type:'choose',id:borrow},kit,frames).turn);
  assert.deepEqual(frames.map(f=>f.source),['help']);
  assert.deepEqual([s.on,s.fuel,light(s,kit).lit],[false,0,false]);
  assert.deepEqual([rescueLeft(p),status(s).rescue],[0,1]);
  assert.ok(!panel().some(o=>o.action.id.endsWith('/rescue/'+night.id)));
  assert.ok(witnessed(s,night.id)!.observations.some(m=>m.line.includes('借给了旅人')));
  assert.ok(!witnessed(s,p.id)!.observations.some(m=>m.line.includes('借给了旅人')));
  const fork=structuredClone(s);
  const loss=choose('travel/on');
  assert.ok(loss.text.includes('残魂送回'));
  assert.equal(knownRemains(s)[0]!.site,start);
  assert.equal(p.fallAt,2);
  assert.equal(passengerNotes(s,p.id).length,2);
  assert.equal(passengerNotes(s,night.id).length,3);
  assert.ok(!panel().some(o=>/\/(rescue|comfort)\//.test(o.action.id)));
  const end=choose('travel/on');
  assert.equal(end.ticks,0);
  const ticket=s.travel.tickets[0]!;
  assert.equal(ticket.result,'interrupted');
  assert.equal(ticket.end-ticket.start,3);
  assert.ok(ticket.crewIds.includes(p.id));
  assert.deepEqual(ticket.legs.map(l=>l.aboard.includes(p.id)),[true,true,false]);
  assert.ok(!s.travel.away[to] && s.at===start);
  assert.ok(knownRemains(s).every(r=>r.site===start && r.point && navigation(s.map.sites[start]!.space)!.has(position(r.point))));
  const back=take(fork,kit);
  back.play({type:'lamp'});
  back.choose('travel/back');
  assert.equal(fork.travel.road!.passed,1);
  assert.equal(fork.travel.tickets.length,0);
  assert.equal(ticket.turns,0);
});

test('途中陪伴只给指定乘客休整。驶入另一时区保留本程记录和当前追杀进度',()=>{
  const {s,kit,to,companion:p,choose,play}=rescueParty('斜照');
  const other=Object.values(s.company.members).find(q=>q.mind && q.id!==p.id)!;
  choose('people/join/'+other.id);
  play({type:'lamp'});
  p.mind!.current=18;other.mind!.current=18;
  choose('travel/depart/'+to);
  assert.deepEqual([p.mind!.current,other.mind!.current],[14,14]);
  choose('travel/on/comfort/'+p.id);
  assert.deepEqual([p.mind!.current,other.mind!.current],[16,10]);
  assert.deepEqual([rescueLeft(p),rescueLeft(other)],[null,1]);
  choose('travel/on');
  choose('travel/on');
  assert.equal(s.map.area.id,to);
  assert.ok(p.alive && p.joined && p.area===to);
  assert.equal(rescueLeft(p),1);
  assert.equal(other.alive,false);
  assert.ok(witnessed(s,p.id)!.observations.some(m=>m.line.includes('到达'+s.map.area.name)));
  assert.equal(passengerNotes(s,other.id).length,3);
  assert.equal(knownRemains(s)[0]!.area,s.travel.home);
  assert.ok(observe(s,kit).remains[0]!.guide?.step);
});

test('同版迁档重算两条分支。一支在途倒下，一支由两个人分段借灯，预览和重试都不多走一段',t=>{
  const root=mkdtempSync(join(tmpdir(),'soul-rescue-')),file=join(root,'world.sqlite');
  t.after(()=>rmSync(root,{recursive:true,force:true}));
  const kit=swappedWatch('雨季');
  kit.opening.sanity=27;
  kit.campaign.residents.forEach(r=>r.nightborn=true);
  kit.campaign.journeys.forEach(r=>Object.assign(r,{ticks:4,lit:false}));
  const game=new WorldGame(file,{seed:'返航前夜',kit});
  const alternate={...solo,branchId:'help'};
  const choose=(id:string)=>({type:'choose',id} as const);
  try {
    const {read,send}=journey(game);
    const pair=read().scene.party.slice(0,2);
    for(const p of pair) send(choose('people/join/'+p.id));
    const depart=read().scene.panels.flatMap(p=>p.options).find(o=>o.action.id.startsWith('travel/depart/'))!;
    const first=send(depart.action);
    assert.equal(first.state.rescue,2);
    game.branch(solo,first.state.version,alternate.branchId);
    send(choose('travel/on'));
    const caught=send(choose('travel/on'));
    assert.equal(caught.state.rescue,0);
    const end=send(choose('travel/on'));
    assert.equal(end.state.hp,0);
    assert.equal(end.state.ticks,3);
    assert.equal(end.steps.at(-1)!.topic,'vision');
    assert.equal(end.scene.tickets[0]!.steps.length,3);
    const branch=journey(game,alternate.branchId);
    for(const p of pair) branch.send(choose('travel/on/rescue/'+p.id));
    assert.equal(branch.read().state.rescue,null);
    assert.equal(branch.read().state.sanity.current,17);
    assert.equal(branch.read().scene.road!.passed,3);
    assert.equal(read().state.hp,0);
  } finally {game.close();}
  const archive=pack(file,kit),dir=join(root,'副本');
  restore(archive,dir,kit);
  const copy=new WorldGame(join(dir,'world.sqlite'),{kit});
  try {
    assert.equal(copy.open(solo).scene.remains.length,1);
    assert.equal(copy.open(alternate).scene.remains.length,0);
    const after=copy.act({...alternate,expectedVersion:copy.open(alternate).state.version,
      actionId:'last-leg',action:choose('travel/on')});
    assert.ok(after.result.ok);
    assert.equal(after.scene.tickets[0]!.steps.length,4);
    assert.equal(after.state.rescue,2);
  } finally {copy.close();}
});

test('野地失联者在远地倒下仅记一笔待落位残魂，重返见光前仍无生死消息',()=>{
  const {s,kit,companion:p,wild,start,go,play,choose,rest}=rescueParty('留在树下');
  play({type:'lamp'});go(wild);
  choose('people/stay/'+p.id);
  go(start);
  assert.deepEqual(s.map.sites[wild]!.space.decks,[]);
  const listed=observe(s,kit).desk!.need;
  p.mind!.current=8;p.pursuit=2;
  const at=s.ticks;
  rest(1);
  assert.equal(p.fallAt,at);
  const drop=s.expedition.remains.find(r=>r.owner===p.id)!;
  assert.equal(drop.point,undefined);
  assert.equal(drop.zone,'entry');
  assert.equal(observe(s,kit).desk!.need,listed);
  assert.equal(knownRemains(s).length,0);
  assert.equal(observe(s,kit).party.find(person=>person.id===p.id)!.alive,null);
  assert.ok(!JSON.stringify(observe(s,kit)).includes(drop.id));
  if(s.on) play({type:'lamp'});
  go(wild);
  assert.equal(light(s,kit).lit,false);
  assert.equal(knownRemains(s).length,0);
  assert.equal(observe(s,kit).party.find(person=>person.id===p.id)!.alive,null);
  play({type:'lamp'});
  const found=knownRemains(s).find(r=>r.id===drop.id)!;
  assert.ok(found.point && navigation(s.map.sites[wild]!.space)?.has(position(found.point)));
  const before=s.jug,id='field/recover/'+found.id;
  choose(id);
  assert.equal(s.jug,before+drop.amount);
  go(start);go(wild);
  assert.equal(resolve(s,{type:'choose',id},kit).reason,'unavailable');
  assert.ok(!s.expedition.remains.some(r=>r.owner===p.id));
});
