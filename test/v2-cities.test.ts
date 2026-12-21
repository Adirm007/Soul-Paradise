import assert from 'node:assert/strict';
import {test} from 'node:test';
import {fileURLToPath} from 'node:url';
import {buildWorldRegistry,cityCatalog,scopedRegistry} from '../src/world/components.ts';
import {type WorldOp} from '../src/world/contracts.ts';
import {newWorldState,type WorldState} from '../src/world/scene.ts';
import {library} from '../src/world/library.ts';
import {advanceS4,resolveS4,resolveCityMove,projectS4,projectCityScene,generateSettlement,s4Menu,
  atlas,validateAtlas,settlementData} from '../src/world/cities/index.ts';
import {resolveS2} from '../src/world/newspaper.ts';
import {s3Menu} from '../src/world/life-sim.ts';
import {reg,traveler,turn,start,run,view} from './fixtures/v2-world.ts';

test('从每个开局点实际走遍 121 区段、362 座建筑与 34 处房产。双向通行、室内楼梯、井笼和越界拒绝',()=>{
  let districts=0,buildings=0,homes=0,rooms=0,stairs=0,lifts=0;
  for(const c of reg.cities.values()){
    const city=atlas(reg,c.id),s=traveler(c.id);
    assert.equal(s.where.district,city.entry);
    const go=(state:WorldState,op:WorldOp)=>turn(resolveS4,state,op,22).state as WorldState;
    const move=(to:string)=>turn(resolveCityMove,s,{op:'move',to},22).state as WorldState;
    turn(resolveS4,s,{op:'city',action:'walk',x:800,z:0},22,'远方',false);
    turn(resolveS4,s,{op:'city',action:'start',city:c.id},22,'重选',false);
    for(const d of city.districts){
      const at=move(d.id);
      const p=projectCityScene(at,reg)!;
      assert.equal(p.district,d.id);
      assert.ok(!p.generated&&p.cityId===c.id);
      assert.deepEqual(p.residents,projectS4(at,reg).present);
      assert.ok(p.map.length===city.districts.length);
      districts++;
      for(const near of d.adj){
        const across=go(at,{op:'city',action:'go',district:near});
        assert.equal(across.where.district,near);
        const reverse=go(across,{op:'city',action:'go',district:d.id});
        assert.equal(reverse.where.district,d.id);
      }
      for(const [floor,y] of (d.stops??[]).entries())if(floor>0){
        const above=go(at,{op:'city',action:'stop',floor});
        assert.equal(projectCityScene(above,reg)!.at.y,y);
        assert.equal(projectCityScene(go(above,{op:'city',action:'stop',floor:0}),reg)!.at.y,0);
        lifts++;
      }
      for(const front of p.doors){
        if(c.properties.some(h=>h.id===front.id))homes++;else buildings++;
        const inside=move(front.id);
        const scene=projectCityScene(inside,reg)!;
        assert.equal(scene.district,d.id);
        if(!front.door){assert.deepEqual(scene.at,front.at);continue;}
        if(front.solid)assert.deepEqual(front.door.outside,{...front.at,z:front.at.z+Math.round(Math.cos(front.yaw))});
        rooms++;
        assert.equal(scene.room?.id,front.door.room);
        const room=scene.room!,base=room.surfaces[0]!;
        assert.ok(base.x1-base.x0>=12 && base.z1-base.z0>=10,room.id);
        assert.ok(room.subRooms.length>=2 && room.corridors.length && room.partitions.length,room.id);
        assert.ok(room.partitions.some(w=>w.openings.some(o=>o.width>=2)),room.id);
        assert.deepEqual(scene.at,front.door.inside);
        assert.equal(inside.where.building,front.id);
        const levels=new Map([[0,inside]]);
        for(const link of scene.room!.stairs){
          const [from,floor]=levels.has(link.from)?[link.from,link.to]:[link.to,link.from];
          const next=go(levels.get(from)!,{op:'city',action:'stairs',floor});
          assert.equal(projectCityScene(next,reg)!.floor,floor);
          turn(resolveS4,next,{op:'city',action:'exit'},22,'上层',false);
          levels.set(floor,next);
          assert.equal(projectCityScene(go(next,{op:'city',action:'stairs',floor:from}),reg)!.floor,from);
          stairs++;
        }
        for(const z of scene.room!.zones){
          const inFront=go(levels.get(z.front.y/3)!,{op:'city',action:'walk',...z.front});
          assert.deepEqual(projectCityScene(inFront,reg)!.at,z.front);
        }
        const back=go(inside,{op:'city',action:'exit'});
        assert.deepEqual(projectCityScene(back,reg)!.at,front.door.outside);
      }
    }
    const later=advanceS4(s,reg,30);
    assert.notEqual(projectCityScene(later,reg)!.localClock,projectCityScene(s,reg)!.localClock);
  }
  assert.deepEqual({districts,buildings,homes,rooms},{districts:121,buildings:362,homes:34,rooms:378});
  assert.ok(stairs>=34 && lifts>0);
});

test('四种规模、六类街网在八种文化区均按种子复现。建筑、房产和可办业务属于当前存档',()=>{
  const seen=new Set<string>();
  for(const culture of reg.settlementTemplates.values())for(const scale of settlementData.scales)
    for(const layout of culture.streetLayouts){
      const options={seed:'高山背阴',origin:layout+'.'+scale.id+'.'+culture.id,city:culture.cultureCityId!,layout,scale:scale.id};
      const record=generateSettlement(reg,options);
      assert.deepEqual(record,generateSettlement(reg,options));
      const city=validateAtlas(record.blueprint);
      assert.match(city.id,/^gen\.s\./);
      assert.ok(!seen.has(city.id)&&!reg.cities.has(city.id));
      seen.add(city.id);
      assert.ok(city.districts.length>=scale.min && city.districts.length<=scale.max);
      for(const kind of ['notary','school','casino','jobboard','inn','meal',record.crisis.solution])
        assert.ok(city.buildings.some(b=>b.facilities.includes(kind)),[layout,scale.id,kind].join('/'));
      assert.ok(city.properties.length && city.properties.every(p=>p.city===city.id));
    }
  assert.equal(seen.size,192);
});

test('跨城进野地，发现聚落后插灯，出入并重访仍同址。撤灯后野地重新生成，村镇身份不变',()=>{
  const s=start();
  const go=(to:string)=>run(s,{op:'move',to});
  go('alden.b.lamp_chandler');
  run(s,{op:'buy',item:'itm.stake'});
  go('alden.b.rail_station');
  run(s,{op:'ticket',line:'line.greyrail.main',from:'alden.b.rail_station',to:'mornhall.b.central_station'});
  assert.equal(s.v2.where.city,'mornhall');
  assert.equal(s.map.area.id,'region.mornhall');
  const gate=reg.cities.get('mornhall')!.gates.find(g=>g.to==='wild')!;
  assert.ok(gate.district);
  go(gate.district);
  const city=(action:string,fields:Record<string,unknown>={})=>run(s,{op:'city',action,...fields});
  const cross=()=>city('cross',{gate:gate.id});
  cross();
  const acts=view(s)._acts!;
  assert.ok(acts.slice(0,18).some(a=>a.op?.op==='plant'));
  assert.ok(!acts.some(a=>a.op?.op==='guild'));
  city('discover',{scale:'town'});
  const record=Object.values(s.v2.settlements!.byId)[0]!;
  const settlement=record.blueprint.id;
  run(s,{op:'plant'});
  const scene=s.v2.where.wild!.stakeId!;
  assert.equal(s.v2.settlements!.byId[settlement]!.origin,scene);
  assert.ok(!s.v2.pack.items.some(x=>x.id==='itm.stake'));
  const layout=s.map.scenes[scene]!.layout!.id;
  city('visit',{settlement});
  assert.equal(s.v2.where.settlement,settlement);
  assert.ok(!reg.cities.has(settlement));
  city('depart');
  assert.equal(s.v2.where.wild?.stakeId,scene);
  city('return');cross();
  assert.equal(s.map.scenes[scene]!.layout!.id,layout);
  assert.ok(s4Menu(s.v2,reg).some(x=>x.op.settlement===settlement));
  run(s,{op:'unplant'});
  assert.ok(!s.v2.where.wild?.anchored);
  city('return');
  assert.ok(!s.map.scenes[scene]!.layout);
  cross();
  assert.notEqual(s.map.scenes[scene]!.layout!.id,layout);
  city('visit',{settlement});
  assert.equal(s.v2.where.settlement,settlement);
  assert.deepEqual(s.v2.settlements!.byId[settlement]!.blueprint,record.blueprint);
});

test('生成聚落在实际总线走公证过户、家具、学堂拿证和巡回赌桌。去另一档查无此地',()=>{
  const s=start();
  s.v2.pack.zhan=500000;
  const go=(to:string)=>run(s,{op:'move',to});
  go('alden.gate.0');
  run(s,{op:'city',action:'discover',scale:'outpost'});
  const settlement=Object.keys(s.v2.settlements!.byId)[0]!;
  run(s,{op:'city',action:'visit',settlement});
  const local=scopedRegistry(s.v2),city=local.cities.get(settlement)!;
  assert.ok(projectCityScene(s.v2,reg)?.generated);
  const home=city.properties[0]!.id;
  go(home);
  run(s,{op:'home',action:'view',home,tenure:'buy'});
  run(s,{op:'home',action:'offer',home,amount:100000});
  go(city.buildings.find(b=>b.facilities.includes('notary'))!.id);
  run(s,{op:'buy_home',home});
  run(s,{op:'home',action:'keys',home});
  go(home);
  run(s,{op:'renovate',home,mod:'mod.study',slot:1});
  assert.equal(projectCityScene(s.v2,reg)?.furniture[0]?.mod,'mod.study');
  const course=[...local.courses.values()].find(c=>c.city===settlement)!;
  go(course.school);
  const basic={op:'study',course:course.id};
  run(s,{...basic,action:'enroll'});
  assert.ok(view(s)._acts!.slice(0,18).some(a=>a.op?.action==='attend'));
  for(let i=0;i<course.sessions;i++)run(s,{...basic,action:'attend'});
  const exam=s3Menu(s.v2,local).find(a=>a.op.course===course.id && a.op.answer==='街道门牌和房间')!;
  run(s,exam.op);
  const grade=view(s).assets.courses[0]!.exam;
  assert.ok(grade);
  assert.match(grade,/通过/);
  const table=[...local.casinoGames.values()].find(g=>g.city===settlement)!;
  go(table.venue);
  run(s,{op:'gamble',action:'bet',game:table.id,stake:table.minBet});
  for(let n=0;view(s).assets.bets.length&&n<80;n++)run(s,{op:'gamble',action:'roll',game:table.id});
  assert.equal((s.v2.casino?.history as unknown[]).length,1);
  const stranger=scopedRegistry(traveler());
  assert.ok(!stranger.cities.has(settlement)&&!stranger.courses.has(course.id)&&!stranger.casinoGames.has(table.id));
});

test('隔离外部 JSON 包首次载入第九城、第九国和独立受祷者。无定制模型仍能开局、走街和按别名祷告',()=>{
  const extra=buildWorldRegistry(fileURLToPath(new URL('./fixtures/content-packs/',import.meta.url)));
  assert.deepEqual([extra.cities.size,extra.nations.size,extra.deities.size],[9,9,10]);
  const port=cityCatalog(extra).cities.find(c=>c.id==='reedport')!;
  assert.equal(port.name,'芦苇港');
  assert.ok(!port.module);
  const ctx={seed:'舟师',tick:14,rev:1};
  const landed=resolveS4(newWorldState(library),extra,{op:'city',action:'start',city:port.id},ctx);
  assert.ok(landed.verdict.ok,landed.verdict.why);
  assert.equal(projectS4(landed.state,extra).where?.nation,'polis.reeds');
  const walked=resolveCityMove(landed.state,extra,{op:'move',to:'reedport.b.ferry'},ctx);
  assert.ok(walked.verdict.ok,walked.verdict.why);
  assert.equal(projectCityScene(walked.state,extra)!.building,'reedport.b.ferry');
  const sworn=resolveS2(walked.state,extra,{op:'convert',deity:'渡娘'},{...ctx,confirmed:true});
  assert.ok(sworn.verdict.ok,sworn.verdict.why);
  assert.equal((sworn.state as WorldState).pc.faith.primary,'deity.ferry');
  assert.ok(!reg.cities.has('reedport')&&!reg.deities.has('deity.ferry'));
});
