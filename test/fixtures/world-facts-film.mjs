// 路线④的贯穿录像。用正式规则事先选定路线，再从零创建另一份本机存档。
// 后一份只用页面上的真实操作推进。若现场、版本、账目与前一份分歧就停留并留图。
import {strict as assert} from 'node:assert';
import {mkdirSync,writeFileSync} from 'node:fs';
import {resolve,join,relative,sep} from 'node:path';
import {chromium} from 'playwright-core';
import {routeTo} from '../../src/roads.ts';
import {worldVersion} from '../../src/world/edition.ts';
import {create,here,observe} from '../../src/world/simulation.ts';
import {atDeck,deckGraph,position} from '../../src/world/space.ts';
import {sceneOf,sceneRef} from '../../src/world/scene.ts';
import {shineDuration} from '../../src/world/illumination.ts';
import {validateLibrary} from '../../src/world/library.ts';
import {startWorld} from '../../src/world/server.ts';
import {swappedWatch,take,checkAccounts} from './world-watch.ts';
import {filmPage} from './world-film.ts';
import {reader} from './world-talk.ts';

const [target,tag='河床']=process.argv.slice(2);
assert.ok(target && process.env.SOUL_ROUTE_FILM,'需要原图输出及录像目录');
const seed=tag+'的旧约',out=resolve(target);
const rel=relative(resolve('docs/world-draft12'),out);
assert.ok(rel==='..'||rel.startsWith('..'+sep)||resolve(rel)===rel);
const kit=swappedWatch(tag);
kit.opening.souls=180;
kit.creatures.forEach(c=>c.hp=1);
kit.campaign.residentNames=['安'];
kit.campaign.residents.forEach(r=>r.nightborn=true);
for(const m of kit.motives) m.goals=[['traced','safe']];
validateLibrary(kit);
const plan=[],events=[],errors=[];
function journey() {
  const s=create(seed,kit),home=s.at,area=s.map.area.id;
  const other=kit.regions.find(r=>r.id!==area).id;
  const {play,choose,go,travel,rest,calm}=take(s,kit,plan);
  const record=name=>{
    const view=observe(s,kit),p=here(s).space.foot;
    events.push({name,version:plan.length,layout:view.frame.layout,site:view.here.id,deck:view.space.deck?.id,
      foot:position(p),jug:s.jug,ticks:s.ticks,source:view.here.source,weather:view.weather.kind,
      deposits:view.deposits.map(d=>d.id),actors:view.actors.map(a=>a.person)});
  };
  const walk=zone=>{
    const space=here(s).space,route=routeTo(deckGraph(space),atDeck(space).id,id=>id===zone);
    for(const next of route) {
      const c=observe(s,kit).space.connections.find(v=>v.toDeck===next);
      play({type:'walk',to:c.to,at:sceneRef(s)});
    }
  };
  const {id,art}=Object.values(s.company.members)[0],job=s.jobs[home];
  play({type:'accept',id:job.id});choose('people/join/'+id);play({type:'lamp'});
  const wild=here(s).exits.find(k=>s.map.sites[k].kind==='wild');
  go(wild);record('first');
  const foe=s.troubles[wild].foe.id;
  choose('field/record/'+foe);play({type:'trace'});
  play({type:'fight',move:'enter'});play({type:'fight',move:'pulse'});
  const souls=s.troubles[wild].foe.remains;
  assert.ok(souls>0);record('remains');
  choose('town/camp');choose('town/post');
  walk('hut');choose('people/stay/'+id);
  const item=kit.items.find(it=>it.charges>0 && !shineDuration(it)).id;
  play({type:'lid',open:true});play({type:'store',id:'chest',item});
  record('storage');
  walk('entry');go(home);
  assert.ok(!sceneOf(s.map,wild).layout);
  const watch=s.society.stations[wild].watch.shift;
  travel(other);
  rest(Math.max(1,watch.due-s.ticks));
  assert.equal(s.society.stations[wild].watch.reports.filter(r=>r.id===watch.id).length,1);
  assert.deepEqual(s.travel.away[area].map.sites[wild].space.decks,[]);
  record('handover');
  const lamp=kit.items.find(it=>shineDuration(it)>0 && s.charges[it.id]);
  choose('travel/letter/'+area+'/'+id+'/'+lamp.id);
  const mail=s.travel.letters.at(-1);
  rest(2*(mail.post+mail.stops.length-1)+mail.seal);
  choose('travel/collect/'+mail.id);record('reply');
  travel(area);if(!s.on) play({type:'lamp'});
  go(wild);record('revisit');
  const old=s.jug;
  play({type:'claim'});assert.equal(s.jug,old+souls);
  walk('hut');record('reunion');
  play({type:'take',id:'chest',item});
  choose('people/join/'+id);record('collected');
  walk('entry');go(home);
  if(job.destination!==wild) {
    for(const stop of job.route) go(stop);
    calm();play({type:'trace'});
    for(const stop of [home,...job.route.slice(0,-1)].reverse()) go(stop);
  }
  const reward=s.jobs[home].reserve,before=s.jug;
  play({type:'report',id:job.id});record('paid');
  assert.equal(s.jug,before+reward);
  checkAccounts(s);
  return {home,area,other,id,art,wild,item,foe,souls,watch:watch.id,mail:mail.id,job:job.id,reward};
}
const facts=journey();
if(process.argv.includes('--plan')) {
  console.log(facts,plan.length,events.map(e=>e.name+'/'+e.version));
  process.exit(0);
}
mkdirSync(out);
const browser=await chromium.launch({channel:process.env.SOUL_BROWSER||'chrome'});
const host=await startWorld({kit,seed,file:':memory:',port:0});
const viewport={width:1366,height:800};
const page=await browser.newPage({viewport,locale:'zh-CN',reducedMotion:'reduce'});
const {el,click,version}=reader(page),tab=id=>click('[data-tab="'+id+'"]');
page.on('pageerror',e=>errors.push(e.message));
page.setDefaultTimeout(12000);
let snapshot,completed=false;
const steps=[];
const receipt=async(op,fn)=>{
  const [r]=await Promise.all([page.waitForResponse(r=>r.url().endsWith('/api') &&
    r.request().method()==='POST' && r.request().postDataJSON()?.op===op),fn()]);
  assert.ok(r.ok());
  const data=await r.json();
  if(op==='act') assert.ok(data.result.ok,data.result.reason);
  await version(data.state.version);
  return data;
};
async function unfold(button) {
  assert.ok(await button.count(),'未找到行动 '+button);
  const folded=button.locator('xpath=ancestor::details[not(@open)]');
  while(await folded.count()) await folded.first().locator(':scope > summary').click();
}
async function perform(a) {
  let button,preview=true;
  switch(a.type) {
    case 'lamp':button=el('#lamp');preview=false;break;
    case 'go':await tab('route');button=el('[data-go="'+a.to+'"]').first();break;
    case 'walk': {
      const c=snapshot.scene.space.connections.find(c=>c.to===a.to);
      assert.ok(c,'本次楼层找不到目标 '+a.to);
      await tab('here');
      button=el('[data-way="'+c.way+'"]').filter({hasText:c.name}).first();
      preview=false;break;
    }
    case 'choose':{
      const panel=snapshot.scene.panels.find(p=>p.options.some(o=>o.action.id===a.id));
      assert.ok(panel,a.id);
      await tab('world');
      if(await el('[data-chapter="'+panel.id+'"]').count()) await click('[data-chapter="'+panel.id+'"]');
      button=el('[data-decision="'+a.id+'"]').first();break;
    }
    case 'lid':case 'store':case 'take':
      await tab('objects');await click('[data-part=chest]');
      button=el(a.type==='lid'?'[data-op=lid]':'[data-'+a.type+'="'+a.item+'"]');
      preview=false;break;
    case 'use':await tab('bag');button=el('[data-use="'+a.id+'"]');break;
    default:
      await tab('here');
      button=a.type==='fight'?el('[data-move="'+a.move+'"]'):a.type==='rest'?
        el('[data-op=rest]').filter({hasText:'休整半小时'}):el('[data-op="'+a.type+'"]:not([data-give])').first();
  }
  await unfold(button);
  if(!preview) return receipt('act',()=>button.click());
  await button.click();
  await el('#sheet[open] :is(#confirm,#decisionWords)').first().waitFor();
  if(await el('#sheet[open] #decisionWords').count()) await click('#body button:has-text("查看结果")');
  return receipt('act',()=>click('#confirm'));
}
async function compare(e) {
  const {scene,state}=snapshot;
  for(const [key,value] of Object.entries({version:state.version,site:scene.here.id,layout:scene.frame.layout,
    foot:scene.space.foot.key,jug:state.jug,ticks:state.ticks,deck:scene.space.deck?.id,weather:scene.weather.kind,
    source:scene.here.source,deposits:scene.deposits.map(d=>d.id),actors:scene.actors.map(a=>a.person)}))
    assert.deepEqual(value,e[key],e.name+' '+key);
  await page.waitForSelector('#stage[data-render=three] #world[data-art-state=ready]:not([data-moving])');
  await page.mouse.move(2,2);
  await page.screenshot({path:join(out,e.name+'.png')});
  e.seen=true;
}
try {
  await filmPage(page,{name:'未插灯地的留守、原箱、残魂、跨区交班与交付，回到原支查看旧箱'},[4],
    'facts','standalone-replacement',seed);
  snapshot=await receipt('open',()=>page.goto(host.url));
  for(const [i,a] of plan.entries()) {
    console.log(i+1,a.type,a.id??a.to??a.move??'');
    snapshot=await perform(a);
    assert.equal(snapshot.state.version,i+1);
    const step=snapshot.steps.at(-1);
    steps.push({i:i+1,action:a,step,layout:snapshot.scene.frame.layout});
    const e=events.find(v=>v.version===i+1);
    if(e) await compare(e);
    if(e?.name==='handover') {
      const before=snapshot;
      snapshot=await receipt('open',()=>page.reload());
      assert.deepEqual(snapshot.state,before.state);
      assert.deepEqual(snapshot.scene,before.scene);
      assert.ok(!JSON.stringify(snapshot.scene).includes(facts.foe));
    }
  }
  assert.notEqual(events.find(e=>e.name==='first').layout,events.find(e=>e.name==='revisit').layout);
  assert.equal(await el('[data-op=report]').count(),0);
  const stored=events.find(e=>e.name==='storage');
  await click('#save');await el('#version').selectOption(String(stored.version));
  snapshot=await receipt('fork',()=>click('#fork'));
  assert.notEqual(snapshot.branchId,'main');
  await compare({...stored,name:'history'});
  assert.deepEqual(errors,[]);
  completed=true;
} finally {
  if(!completed) await page.screenshot({path:join(out,'interrupted.png')}).catch(()=>{});
  writeFileSync(join(out,'facts.json'),JSON.stringify({completed,worldVersion,seed,viewport,
    browser:browser.version(),facts,events,steps,errors},null,2)+'\n',{flag:'wx'});
  await page.close();await host.close();await browser.close();
}
