import assert from 'node:assert/strict';
import {test} from 'node:test';
import type {CityBlueprint,Course} from '../../src/world/contracts.ts';
import {reg} from '../fixtures/v2-world.ts';
import {travel,fit,type Route} from '../fixtures/v2-browser.ts';
import {deed,install,gateOut,returnCity} from '../fixtures/v2-civic.ts';

const syllabus:Record<string,string>={alden:'literacy',ashport:'navigation',velk:'valve',kalmor:'metal',
  sylvane:'herbal',blackwell:'psychiatry',mornhall:'geology',yoimi:'sword'};
const loadout='wpn.double';

async function school(r:Route,c:Course,gate:CityBlueprint['gates'][number]){
  const course=c.id,study=(action:string)=>r.action('school',{op:'study',action,course});
  await r.address(c.school);
  await study('enroll');
  for(let i=0;i<c.sessions;i++) {
    await study('attend');
    assert.equal(await r.page.locator('#detail progress').first().getAttribute('value'),String(i+1));
  }
  if(c.exam.kind==='practical') {await study('practice');await study('practice');}
  if(c.exam.kind==='field') {
    assert.ok(c.city);
    await gateOut(r,gate);
    await study('field');
    assert.ok(r.snap.s3View.schools.records[course]!.field);
    await returnCity(r,c.city);
    await r.address(c.school);
  }
  const choices=(c as Course&{choices:string[]}).choices;
  for(const answer of choices.slice(0,-1)) {
    const box=await r.chapter('school');
    assert.ok(await box.locator('.exam-question').count());
    await fit(r.page);
    await r.action('school',{op:'study',action:'exam',course,answer});
  }
  assert.ok(r.snap.s3View.schools.certificates.includes(course),JSON.stringify(r.stat.verdict));
  assert.ok(r.stat.assets.courses.some(x=>x.id===course&&x.exam?.includes('通过')));
  assert.match(await r.page.locator('#detail').innerText(),/合格/);
}

async function play(r:Route,city:string) {
  const tables=[...reg.casinoGames.values()].filter(g=>g.city===city);
  const g=tables.find(v=>!['voyage','lottery','roulette','dice'].includes(v.kind))!;
  await r.address(g.venue);
  const game=g.id,play=(action:string,extra:Record<string,unknown>={},values:Record<string,string|number>={})=>
    r.action('casino',{op:'gamble',action,game,...extra},values);
  await play('bet',{},{stake:g.minBet});
  for(let n=0;r.stat.assets.bets.some(b=>b.game===game);n++){
    assert.ok(n<60,g.name+' 迟迟未结算');
    const table=r.snap.s3View.casino.tables.find(x=>x.game===game)!;
    await fit(r.page);
    switch(g.kind) {
      case 'liar_dice': if(table.call) await play('challenge'); else await play('call',{},{count:1,face:1}); break;
      case 'cards21':await play('stand');break;
      case 'heat_ticket':await play('swap',{},{index:2});break;
      case 'arena':await play('move',{move:['heavy','guard','stab'][n%3]});break;
      case 'archery':assert.ok(table.point!=null);await play('shoot',{},{aim:-table.point});break;
      case 'race':await play('move',{move:table.heat>=4?'brake':'boost'});break;
      case 'hanafuda':await play(r.snap.acts.some(x=>x.op?.game===game&&x.op.action==='collect')?'collect':'play');break;
      default:assert.fail(g.kind);
    }
  }
  assert.ok(r.snap.s3View.casino.history.some(x=>x.game===game&&x.detail));
  const ship=tables.find(v=>v.kind==='voyage');
  if(ship) {
    if(r.city.building!==ship.venue)await r.address(ship.venue);
    const detail=await r.chapter('casino'),bet=detail.locator('article.voyage').first();
    const text=await bet.innerText();
    assert.match(text,/押归航 × .*[\s\S]*押沉没 × /);
    assert.match(text,/押中约得/);
    const order={op:'gamble',action:'bet',game:ship.id,side:'returned'};
    const voyage=r.find(order).op!.voyage;
    await fit(r.page);
    await r.action('casino',order,{stake:ship.minBet});
    if(r.stat.pending.length)await r.decide(true);
    assert.ok(r.stat.assets.bets.some(b=>b.game===ship.id&&b.target===voyage));
  }
  return g.kind;
}

async function wilderness(r:Route,city:CityBlueprint) {
  const gate=city.gates.find(g=>g.to==='wild')!;
  await gateOut(r,gate);
  assert.equal(r.stat.where.wild?.anchored,false);
  await r.action('frontier',{op:'plant'});
  assert.equal(r.stat.where.wild?.anchored,false);
  assert.ok((await r.decide(true))?.ok);
  assert.ok(r.stat.where.wild?.anchored&&r.stat.where.wild.stakeId);
  await r.action('combat',{op:'fight'});
  const combat=()=>{assert.ok(r.snap.s1View);return r.snap.s1View.combat;};
  const fight=combat();
  assert.ok(fight.active);
  assert.equal(fight.board.length,81);
  assert.ok(fight.foes.length>0);
  const box=await r.chapter('combat');
  assert.equal(await box.locator('.tactics button').count(),81);
  await fit(r.page);
  if(r.stat.pc.stamina.cur<2)await r.action('combat',{op:'guard'});
  const target=combat().foes.filter(e=>e.line?.clear&&e.line.distance<=e.line.aimReach)
    .sort((x,y)=>x.line!.distance-y.line!.distance)[0];
  assert.ok(target?.line,JSON.stringify(combat().foes));
  assert.equal(target.line.reach,reg.weapons.get(loadout)!.reach);
  if(target.line.distance>target.line.reach)await r.action('combat',{op:'aim',target:target.id});
  const position=combat().foes.find(e=>e.id===target.id)!.cell;
  await box.locator('.tactics [data-cell="'+position+'"]').click();
  assert.ok(await box.locator('.cell-orders [data-op=shoot]').count());
  assert.match(await box.locator('.cell-orders').innerText(),/攻击线畅通|已瞄准/);
  await r.action('combat',{op:'shoot',target:target.id});
  const shot=r.stat.hooks.find(h=>['shot','misfire'].includes(h.kind));
  assert.ok(shot,JSON.stringify(r.stat.verdict));
  assert.equal(r.stat.pack.weapons.find(w=>w.id===loadout)!.loaded,0);
  if(combat().active)await r.action('combat',{op:'flee'});
  assert.ok(!combat().active);
  await returnCity(r,city.id);
  const press=[...reg.presses.values()].find(p=>p.city===city.id)!;
  const issue=r.snap.acts.find(a=>a.op?.op==='press'&&a.op.action==='buy'&&String(a.op.id).startsWith(press.id+'.'));
  assert.ok(issue?.op,'回城后需有当地报刊');
  await r.action('news',issue.op);
  assert.ok(r.snap.s2View.press?.volumes.some(v=>v.id===issue.op!.id));
  const pages=r.page.locator('#detail .newspaper');
  assert.ok(await pages.count()>0);
  await pages.last().locator('summary').click();
  assert.ok((await pages.last().innerText()).length>60);
  return [fight.foes.length,shot.kind];
}

const races=[...reg.races.keys()];
for(const [index,city] of [...reg.cities.values()].entries())test('主城生活与远征 · '+city.id,async t=>{
  // 置业验收用高资金的独立库。报价、课时、判卷、赌桌、武器、敌人及所有支出均按原表。
  const r=await travel(t,{wealth:8_000_000,width:[1366,390,320][index%3]!});
  const id=city.id,race=races[index%races.length]!;
  await r.begin(id,race);
  const shop=(kind:string)=>city.buildings.find(b=>b.facilities.includes(kind));
  const venue=shop('shop_arms')!;
  await r.address(venue.id);
  const ammo=index%2?'amm.damp':'amm.lead';
  for(const item of ['itm.stake',loadout,ammo])await r.action('services',{op:'buy',item},{n:item===ammo?2:1});
  await r.action('combat',{op:'equip',weapon:loadout});
  await r.action('combat',{op:'reload',weapon:loadout,ammo});
  assert.equal(r.stat.pack.weapons.find(w=>w.id===loadout)?.loaded,1);
  const home=city.properties.filter(p=>p.tenure.includes('buy')&&!p.restriction).at(-1)!.id;
  const paid=await deed(r,home,shop('notary')!.id,id==='alden'||id==='velk');
  const slots=r.city.room!.slots;
  const upper=slots.find(s=>s.at.y>0);
  assert.ok(upper);
  await install(r,home,'mod.study',upper.index);
  await r.action('city',{op:'city',action:'stairs',floor:1});
  assert.equal(r.city.at.y,upper.at.y);
  const course=[...reg.courses.values()].find(c=>c.city===id&&c.id.endsWith('.'+syllabus[id]))!;
  await school(r,course,city.gates.find(g=>g.to==='wild')!);
  const table=await play(r,id);
  const [foes,result]=await wilderness(r,city);
  await fit(r.page);
  console.log('CITY '+JSON.stringify({id,race,home,paid,exam:course.exam.kind,certificate:course.id,table,
    foes,ammo,result,news:r.snap.s2View.press?.volumes.at(-1)?.id,rev:r.snap.rev}));
});
