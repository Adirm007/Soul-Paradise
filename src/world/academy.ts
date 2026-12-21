import life from '../../content/life.json' with { type: 'json' }
import { type Course, type WorldRegistry, type CasinoGame } from './contracts.ts'
import { type Desk, type Menu, SEASON, check, must, live, ask, str, pay, income, price, note, roll, recover } from './economy.ts'

type Lesson=Course & {lesson?:string;choices?:string[];apprentice?:number;diploma?:number;specialty?:string}
type Pupil={attended:number;of:number;practice:number;attempts:number;exam:string;terms:number;
  pass:boolean;answer:number;field?:{region:string,lit:string,observed:boolean,tick:number}}
export type Schools={records:Record<string,Pupil>;unlocks:string[];review:number;certificates:string[]}
// 每门课独立记录课时、先修、题目与授予项，排序不参与计价。
export const defaultCourses:Lesson[]=life.courses as Lesson[]
const {academy,exams}=life
const {seasonDays}=life.economy

// 只在无课程、无牌桌的教学点和赌棚开办地方班、巡回桌。归档保留生成编号。
export function withApprenticeships(reg:WorldRegistry):WorldRegistry{
 const courses=new Map(reg.courses),casinoGames=new Map(reg.casinoGames)
 const basic=[...courses.values()].find(c=>!c.retired&&!c.prereq.length&&c.exam.kind==='written')
 const dice=[...casinoGames.values()].find(c=>!c.retired&&c.kind==='dice')
 for(const city of reg.cities.values())for(const b of city.buildings){
   if(b.retired||city.retired)continue
   if(basic&&b.facilities.includes('school')&&![...courses.values()].some(c=>c.school===b.id)){
     const c:Lesson={...basic,id:b.id+'.course.local',school:b.id,city:city.id,name:b.name+' · 行会识字班'}
     courses.set(c.id,c)
   }
   if(dice&&b.facilities.includes('casino')&&![...casinoGames.values()].some(c=>c.venue===b.id)){
     const g:CasinoGame={...dice,id:b.id+'.game.local',venue:b.id,city:city.id,name:b.name+' · 巡回骰桌'}
     casinoGames.set(g.id,g)
   }
 }
 return {...reg,courses,casinoGames}
}

function question(c:Lesson){
 const answers=c.choices??[c.exam.check,'资料不足']
 return {title:c.lesson??c.name+' · '+c.exam.check,answers}
}
export function applyStudy(d:Desk){
 const {s,o,r}=d,book=s.schools
 const id=ask(o.course??o.id),c:Lesson=live(r.courses.get(id)),p=book.records[id]
 const action=o.action??(!p?'enroll':p.attended<p.of?'attend':'exam')
 const {kind,pass}=c.exam,{answers,title}=question(c)
 if(action==='consult'){
   const option=ask(o.topic)
   check(p?.pass&&book.unlocks.includes(option)&&c.grants.some(x=>x.dialogue===option),'未取得对应的学术身份')
   const who=must(s.present.find(x=>x.talkable&&x.id===o.who),'受访者不在现场')
   const key=option+'.'+who.id
   if(!book.unlocks.includes(key)){
     book.unlocks.push(key);who.attitude+=academy.contactGain
     if(!s.facilities.contacts.includes(who.id))s.facilities.contacts.push(who.id)
   }
   const hint=[...r.secrets.values()].flatMap(x=>x.clues).find(x=>x.cityId===d.city&&!s.facilities.clues.includes(x.id))
   note(d,'以'+c.name+'结业生身份向'+who.name+'请教。'+title+
     (hint?.buildingId?' 对方建议去 '+hint.buildingId+' 查原始档案。':' 可凭介绍与本地行家接洽。'),
     'dialogue',{topic:option,who:who.id,subject:c.name,school:c.school})
   return
 }
 if(action==='field'){
   check(p&&!p.pass&&kind==='field'&&s.where.wild,'请在野外进行本门课程实地记录')
   p.field={region:s.where.wild.regionId,lit:s.where.lit,observed:s.where.observed,tick:d.now}
   d.duration=c.sessionTicks;note(d,'已封存实地记录，返回学校答辩。','field',{...p.field});return
 }
 check(d.site?.id===c.school,'请去授课地点 '+c.school)
 if(action==='enroll'){
   check(!p,'已经登记过此课程')
   check(c.prereq.every(k=>book.records[k]?.pass||s.pc.licenses.includes(k)||book.unlocks.includes(k)),'先修要求 '+c.prereq.join('、'))
   pay(d,c.fee,'学费 '+c.name)
   book.records[id]={attended:0,of:c.sessions,practice:0,attempts:0,exam:'听课',terms:0,pass:false,answer:0}
   note(d,c.name+' 已注册，共'+c.sessions+'课。'+title);return
 }
 check(p&&!p.pass,'请核对学籍或结业记录')
 if(action==='attend'||action==='practice'){
   const practice=action==='practice'
   const mods=r.races.get(s.pc.race)?.mods
   const speed=Number(mods?.[c.exam.check]??0)+Number(mods?.[c.exam.check+'Speed']??0)+
     Number(c.exam.check==='metal'&&!!mods?.metallurgy)
   if(practice)p.practice++
   else p.attended=Math.min(p.of,p.attended+1)
   d.duration=Math.max(1,c.sessionTicks-(speed>0?1:0))
   p.exam=p.attended<p.of?'听课':'待考'
   note(d,c.name+' '+p.attended+'/'+p.of+' · 实习'+p.practice+'次。'+title+' 讲义要点为'+answers.slice(0,-1).join(' → ')+'。','study',{id,skill:c.exam.check});return
 }
 check(p.attended>=p.of,'尚缺'+(p.of-p.attended)+'课')
 if(action==='apprentice'){
   check(c.apprentice&&p.terms<c.apprentice&&p.practice,'须先完成校内实操，且仍有学徒期')
   const count=posTerms(o.terms??1,c.apprentice-p.terms)
   d.duration=SEASON*count;d.apprentice=true;p.terms+=count;p.practice+=count
   income(d,count*seasonDays*academy.apprenticeDaily,'行会包食宿学徒津贴')
   note(d,c.name+' · 驻厂轮岗'+count+'季，计入学籍共'+p.terms+'/'+c.apprentice+'季。','study',{id,skill:c.exam.check,elapsed:d.duration});return
 }
 check(action==='exam','未知课程操作')
 check(p.terms>=(c.apprentice??0),'五年学徒期未满，完成实操后可按季驻厂推进')
 if(kind==='field')check(p.field,'需在野外采录一份现场报告')
 const response=str(o.answer),last=answers.length-2
 check(answers.includes(response),'请从试题给出的选项作答')
 const rules=kind==='practical'?exams.practical:kind==='field'?exams.field:kind==='oral'?exams.oral:exams.written
 d.duration=rules.ticks
 const bonus=Math.min(academy.bonusCap,p.practice*academy.perPractice+book.review*academy.perReview)
 let score:number
 if(kind==='practical'){
   check(p.practice,'先进行车间实操')
   if(response===answers[p.answer]&&p.answer<last){
     p.answer++;note(d,'工序通过，请执行第'+(p.answer+1)+'步。');return
   }
   score=response===answers[last]&&p.answer===last?rules.correct+bonus:rules.incorrect
 }else if(kind==='oral'){
   if(response===answers[0]&&!p.answer&&last>0){
     p.answer=1;note(d,'主张已记录。考官追问，下一步如何举证或执行？');return
   }
   score=response===answers[last]&&p.answer===last?
     rules.correct+bonus+Math.min(exams.oral.bonusCap,(s.pc.skills.law??0)*exams.oral.perLaw+s.pc.sanity.cur/exams.oral.sanityDivisor):rules.incorrect
 }else if(kind==='field'){
   const field=must(p.field)
   score=response===answers[0]?rules.correct+bonus+(field.lit==='dark'||field.lit==='pitch'?exams.field.darkBonus:exams.field.lightBonus):rules.incorrect
   note(d,'实地卷 · '+field.region+'，第'+field.tick+'段，光照'+field.lit)
   delete p.field
 }else score=response===answers[0]?rules.correct+bonus:rules.incorrect
 book.review=0;p.answer=0;p.attempts++
 score=Math.min(academy.maxScore,Math.round(score))
 if(score<pass){
   p.exam='补考 '+score;recover(d,-academy.failedLoss);note(d,c.name+' · '+score+'分，需'+pass+'分。可旁听、实习后重考。');return
 }
 if(c.diploma)pay(d,c.diploma,'执照注册 '+c.name,true)
 p.pass=true;p.exam='通过 '+score;book.certificates.push(id)
 for(const g of c.grants){
   if(g.skill){
     const [key,n]=g.skill
     s.pc.skills[key]=Math.max(s.pc.skills[key]??0,n)
   }
   if(g.license&&!s.pc.licenses.includes(g.license))s.pc.licenses.push(g.license)
   for(const grant of [g.job,g.ability,g.dialogue])if(grant&&!book.unlocks.includes(grant))book.unlocks.push(grant)
 }
 note(d,c.name+'通过，'+score+'分。证书存入学籍。','graduation',{id,grants:c.grants},true)
}
function posTerms(n:unknown,left:number){
 check(typeof n==='number'&&Number.isSafeInteger(n)&&n>=1&&n<=left,'请选择剩余学季内的整数');return n
}
export function studyMenu(d:Desk){
 const out:Menu[]=[]
 for(const c of d.r.courses.values() as Iterable<Lesson>){
   if(c.retired)continue
   const course=c.id,p=d.s.schools.records[course],{answers,title}=question(c)
   const add=(action:string,label:string,data:Record<string,unknown>={})=>out.push({label:c.name+' · '+label,detail:title+' · '+c.sessions+'课，每课'+c.sessionTicks+'段。'+
     (c.prereq.length?'先修 '+c.prereq.join('、')+'。':'')+(c.diploma?'发证费'+c.diploma+'厘。':'')+c.grants.flatMap(g=>Object.values(g)).join('、'),op:{op:'study',course,action,...data}})
   if(p?.pass){
     for(const g of c.grants)if(g.dialogue)for(const who of d.s.present.filter(x=>x.talkable))
       add('consult','采访 '+who.name,{topic:g.dialogue,who:who.id})
     continue
   }
   if(d.s.where.wild&&p&&c.exam.kind==='field')add('field','现场采录')
   if(d.site?.id!==c.school)continue
   if(!p){add('enroll','报名 '+c.fee+'厘');continue}
   add('attend','听课 '+p.attended+'/'+p.of);add('practice','实操 '+p.practice)
   if(p.attended<p.of)continue
   if(c.apprentice&&p.terms<c.apprentice){
     for(const terms of new Set([1,Math.min(academy.yearTerms,c.apprentice-p.terms),c.apprentice-p.terms]))add('apprentice','驻厂 '+terms+'季（'+terms*seasonDays+'日）',{terms})
   }else if(c.exam.kind==='field'&&!p.field)add('attend','复习，需出城采录')
   else for(const answer of [...answers].sort((a,b)=>roll(d,a+course)-roll(d,b+course)))add('exam','第'+(p.answer+1)+'问 · '+answer,{answer})
 }
 return out
}
