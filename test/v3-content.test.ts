import assert from 'node:assert/strict';
import {test} from 'node:test';
import {mkdtempSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import society from '../content/society.json' with {type:'json'};
import standing from '../content/depth/standing.json' with {type:'json'};
import life from '../content/life.json' with {type:'json'};
import {buildWorldRegistry} from '../src/world/components.ts';
import * as s2 from '../src/world/newspaper.ts';
import * as s3 from '../src/world/life-sim.ts';
import {reg} from './fixtures/v2-world.ts';
import {lives,place,operate} from './fixtures/v2-life.ts';

test('R6A 社会资料逐表注册，神系、交通班次、日报与危机链覆盖完整',()=>{
  assert.equal(s2.defaultS2Pack.id,society.id);
  for(const key of ['deities','orgs','secrets','lines','presses','crises'] as const){
    assert.deepEqual(s2.defaultS2Pack[key],society[key],key);
    for(const row of society[key])assert.deepEqual(reg[key].get(row.id),row,row.id);
  }
  const {deities,secrets,orgs,lines,presses,crises}=society;
  assert.deepEqual(['true','secret'].map(k=>deities.filter(d=>d.tier===k).length),[4,5]);
  assert.deepEqual([deities.flatMap(d=>d.aliases).length,deities.reduce((n,d)=>n+d.imprint.length,0),
    deities.flatMap(d=>d.arts).length,secrets.length,secrets.flatMap(c=>c.clues).length],[25,40,37,8,26]);
  assert.deepEqual([orgs.length,orgs.flatMap(g=>g.ranks).length,orgs.flatMap(g=>g.orders).length,
    orgs.flatMap(g=>g.stories).length,orgs.flatMap(g=>Object.keys(g.rivals)).length],[8,40,48,16,16]);
  assert.deepEqual([lines.length,lines.flatMap(l=>l.schedule).length,lines.flatMap(l=>l.fleet??[]).length],[10,107,4]);
  assert.deepEqual([presses.length,presses.flatMap(p=>p.templates).length,society.newspaper.ads.length,
    crises.length,crises.flatMap(c=>c.stages).length,crises.flatMap(c=>c.branches).length],[8,120,4,16,64,32]);
  assert.equal(Object.keys(society.occupations).length,4);
  for(const stage of ['camp','outpost','handover'] as const)assert.ok(Object.keys(society.frontier[stage]).length);
  assert.equal(new Set(s2.s2Ops).size,22);
  for(const fn of [s2.registerS2,s2.resolveS2,s2.projectS2,s2.advanceS2,s2.s2Menu,s2.s2View,s2.projectS2Inventory])
    assert.equal(typeof fn,'function');
});

test('R6B 生活资料逐条核对注册表，校验职业晋升、房产、学校、赌桌与服务分类',()=>{
  assert.equal(s3.defaultS3Pack.id,life.pack.id);
  for(const key of ['properties','homeMods','courses','casinoGames','items','facilities','jobs'] as const){
    assert.deepEqual(s3.defaultS3Pack[key]!.map(row=>row.id),[...life[key].map(row=>row.id),...key==='jobs'?['job.penance']:[]],key);
    for(const row of life[key])assert.equal(reg[key].get(row.id)?.name,row.name,row.id);
  }
  assert.deepEqual([Object.keys(life.priceScale).length,life.currencies.length,Object.keys(life.defaultPriceIndices).length,
    Object.keys(life.propertyTiers).length,life.properties.length,life.homeMods.length],[29,8,8,5,34,21]);
  assert.deepEqual([life.courses.length,new Set(life.courses.map(c=>c.school)).size,Object.keys(life.exams).length,
    life.casinoGames.length,new Set(life.casinoGames.map(g=>g.kind)).size,life.facilities.length,
    new Set(life.facilities.map(f=>f.kind)).size],[51,11,4,13,11,48,35]);
  for(const g of life.casinoGames)assert.ok(Object.hasOwn(life.casinoRules,g.kind));
  assert.equal(life.needs.mealsPerDay,3);
  assert.equal(life.employment.indoorRanks[3],'技师');
  assert.deepEqual([life.jobs.filter(j=>!j.outdoor).length,life.jobs.filter(j=>j.outdoor).length],[51,4]);
  for(const j of life.jobs)assert.deepEqual(reg.jobs.get(j.id)?.ranks,j.outdoor?life.employment.outdoorRanks:life.employment.indoorRanks);
  assert.deepEqual(reg.jobs.get('job.penance'),standing.jobs[0]);
  assert.equal(new Set(s3.s3Ops).size,26);
  for(const fn of [s3.registerS3,s3.resolveS3,s3.projectS3,s3.advanceS3,s3.previewS3,s3.s3Menu,s3.s3View])
    assert.equal(typeof fn,'function');
});

test('R6 独立目录扩展包按编号覆盖神祇和课程、增设新课，收费使用覆盖值，原表及新注册表不受污染',t=>{
  const dir=mkdtempSync(join(tmpdir(),'soul-v3-pack-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const deity=society.deities[0]!,course=life.courses.find(c=>c.city==='alden'&&!c.prereq.length)!;
  const extra={...course,id:'alden.course.archives',name:'旧档整理'};
  const pack={format:'soul-v2-pack/1',version:1,id:'pack.supplement',name:'地方增刊',
    deities:[{...deity,name:'本地别称'}],courses:[{...course,fee:course.fee+17},extra]};
  writeFileSync(join(dir,'supplement.json'),JSON.stringify(pack),'utf8');
  const custom=buildWorldRegistry(dir);
  assert.deepEqual(custom.deities.get(deity.id),pack.deities[0]);
  assert.deepEqual(custom.courses.get(extra.id),extra);
  assert.equal(custom.courses.size,reg.courses.size+1);
  const student=place(lives(),course.school);
  const enrolled=operate(student,{op:'study',action:'enroll',course:course.id},custom);
  assert.equal(student.pack.zhan-enrolled.pack.zhan,course.fee+17);
  for(const base of [reg,buildWorldRegistry()]){
    assert.equal(base.courses.has(extra.id),false);
    assert.equal(base.courses.get(course.id)?.fee,course.fee);
    assert.equal(base.deities.get(deity.id)?.name,deity.name);
  }
});
