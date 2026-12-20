import assert from 'node:assert/strict';
import {test} from 'node:test';
import {TICKS_PER_DAY as DAY,type Course} from '../src/world/contracts.ts';
import {type Resident} from '../src/world/economy.ts';
import {projectAcademy,s3Menu} from '../src/world/life-sim.ts';
import {reg} from './fixtures/v2-world.ts';
import {lives,place,counter,operate,refused} from './fixtures/v2-life.ts';

test('八主校、三学堂全 51 课均经历听课、错误判卷、补考和授证。笔试、实操、口试和实地考核各有门槛',()=>{
  const exams=new Set<string>(),schools=new Set<string>(),jobs=new Set<string>();
  const graduates=new Map<string,Resident>();
  function graduate(c:Course):Resident{
    const course=c.id,kind=c.exam.kind;
    const cached=graduates.get(course);
    if(cached)return structuredClone(cached);
    const fresh=place(lives(c.city),c.school);
    const attend={op:'study',course,action:'attend'};
    const student={...attend,action:'enroll'};
    if(c.prereq.length)assert.match(refused(fresh,student),/先修/);
    const start=c.prereq.length?place(graduate(reg.courses.get(c.prereq[0]!)!),c.school):fresh;
    let s=operate(start,student);
    assert.equal(start.pack.zhan-s.pack.zhan,c.fee);
    const answers=(c as Course&{choices:string[]}).choices;
    const exam={op:'exam',course,answer:answers[0]};
    assert.match(refused(s,exam),/尚缺/);
    for(let i=0;i<c.sessions;i++)s=operate(s,attend);
    assert.equal(s.schools.records[course]!.attended,c.sessions);
    const apprenticeship=(c as Course&{apprentice?:number}).apprentice;
    if(kind==='practical'&&!apprenticeship)assert.match(refused(s,exam),/实操/);
    if(kind==='field')assert.match(refused(s,exam),/采录/);
    for(let i=0;i<2;i++)s=operate(s,{...attend,action:'practice'});
    if(apprenticeship){
      const enroll={...attend,action:'apprentice'};
      refused(s,{...enroll,terms:21});
      const almost=operate(s,{...enroll,terms:19});
      assert.match(refused(almost,exam),/五年/);
      const complete=operate(almost,{...enroll,terms:1});
      assert.equal(complete.needs.tick-s.needs.tick,5*120*DAY);
      assert.equal(complete.pack.zhan-s.pack.zhan,5*120*45);
      assert.equal(complete.pc.hunger.debt,s.pc.hunger.debt);
      s=complete;
    }
    function sample(w:Resident){
      const field=place(w,null);
      Object.assign(field.where,{city:null,wild:{regionId:'region.alden',anchored:false},lit:'pitch',civic:false,observed:false});
      const report=operate(field,{...attend,action:'field'});
      assert.equal(report.schools.records[course]!.field!.lit,'pitch');
      report.where=structuredClone(w.where);
      return report;
    }
    if(kind==='field')s=sample(s);
    const failed=operate(s,{...exam,answer:answers.at(-1)});
    assert.match(failed.schools.records[course]!.exam,/补考/);
    assert.ok(!failed.schools.certificates.includes(course));
    s=kind==='field'?sample(failed):failed;
    for(const answer of answers.slice(0,-1)){
      const page=s3Menu(s,reg).filter(row=>row.op.course===course&&row.op.action==='exam');
      assert.equal(page.length,answers.length);
      assert.ok(page.some(row=>row.op.answer===answer));
      s=operate(s,{...exam,answer});
    }
    const result=s.schools.records[course]!;
    assert.ok(result.pass,c.id+' '+result.exam);
    assert.equal(result.attempts,2);
    assert.ok(s.schools.certificates.includes(course));
    assert.ok(projectAcademy(s,reg).assets!.courses.some(a=>a.id===course && a.exam?.startsWith('通过')));
    refused(s,exam);
    for(const g of c.grants){
      if(g.skill)assert.ok(s.pc.skills[g.skill[0]]!>=g.skill[1]);
      if(g.license)assert.ok(s.pc.licenses.includes(g.license));
      for(const entitlement of [g.job,g.ability,g.dialogue])if(entitlement)assert.ok(s.schools.unlocks.includes(entitlement));
      if(g.job){
        const op={op:'work',job:g.job,wait:true};
        const worker=reg.jobs.get(g.job)?.requiresNotaryContract
          ?operate(counter(s,'notary'),{op:'sign',kind:'share',beneficiary:'同班工友'}):s;
        const qualified=operate(counter(worker,'jobboard'),op);
        assert.ok(qualified.jobs.history[g.job]!.xp>0);
        jobs.add(g.job);
      }
    }
    graduates.set(course,s);schools.add(c.school);exams.add(kind);
    return structuredClone(s);
  }
  for(const c of reg.courses.values())graduate(c);
  assert.equal(schools.size,11);
  assert.deepEqual(exams,new Set(['written','oral','field','practical']));
  assert.equal(graduates.size,51);
  assert.ok(jobs.has('job.glassblower'));
  const post={op:'work',job:'job.scribe',wait:true};
  assert.match(refused(counter(lives(),'jobboard'),post),/先取得/);
  const scholar=graduates.get('alden.course.literacy')!;
  const who='npc.printer';
  scholar.present.push({id:who,name:'池',race:'race.human',role:'活字师傅',expression:'neutral',attitude:0,talkable:true,secretTag:null});
  const interview=operate(scholar,{op:'study',action:'consult',course:'alden.course.literacy',who,topic:'talk.reader'});
  assert.ok(interview.facilities.contacts.includes(who)&&interview.present[0]!.attitude>0);
});
