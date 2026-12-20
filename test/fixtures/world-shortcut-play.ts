import assert from 'node:assert/strict';
import type {Page} from 'playwright-core';
import type {WorldGame} from '../../src/world/game.ts';
import {library} from './generated.ts';
import {reader,workshop} from './world-talk.ts';

type Shot=(name:string)=>Promise<void>;
type Trip=ReturnType<typeof reader>;
type Snapshot=ReturnType<WorldGame['open']>;
const fits=async(p:Page)=>assert.deepEqual(await p.evaluate(()=>[
  document.documentElement,...document.querySelectorAll('#scroll,#body,#links,#detail,figure,figcaption'),
].filter(e=>e.scrollWidth>e.clientWidth+1).map(e=>e.id||e.tagName)),[]);

// 入口和要打通的两层分开，各端都留有不与别的路共用的南门。
const layout={furniture:['crate','basket','stool'],rules:[]};
export const kiln={name:'陶器店',template:'workshop',layout,zones:[
  {id:'clay',name:'拉坯间',from:'entry',way:'east',style:'stone',layout},
  {id:'glaze',name:'上釉间',from:'clay',way:'east',style:'stone',layout},
  {id:'dry',name:'晾坯阁',from:'glaze',way:'up',style:'timber',layout},
  {id:'paint',name:'彩绘室',from:'dry',way:'west',style:'timber',layout,
    clues:[{on:'basket',sign:'thread',leads:'dry'}]},
],event:{speaker:'entry',zone:'paint',on:'basket',motive:'inventory'}};
export const kilnReply=(n:number)=>JSON.stringify(n===1?{place:kiln}:
  n===3?{shortcut:{name:'拉坯间'}}:{annex:{name:'拉坯间'}});

// 用实地楼梯的落点在简图上点到梯腰，不从测试接口写入坐标。
async function halfway({el,click,version}:Trip,current:Snapshot,n:number) {
  const stage=el('#stage'),flat=el('#flat');
  const three=await stage.getAttribute('data-render')==='three';
  if (three) {await click('#mapMode');await flat.waitFor({state:'visible'});}
  const link=current.scene.space.links.at(-1)!;
  const turn=['east','north','west','south'].indexOf(link.side);
  for(let i=0;i<turn;i++) await click('#right');
  const point=link.path[7]!;
  const target=await flat.evaluate(async(canvas,{current,point,turn})=>{
    const file='/flat.js';
    const {createSketch}=await import(file);
    const map=createSketch(document.createElement('canvas'));
    const {foot,deck}=current.scene.space;
    const {clientWidth:w,clientHeight:h}=canvas;
    map.draw(current,{marks:[],cells:[],player:foot,direction:0},{target:deck,w,h,near:false,turn});
    const {x,y}=map.project(point);
    return {x,y};
  },{current,point,turn});
  await flat.click({position:target});await version(n);
  const foot=[point.x,point.y,point.z].join(',');
  assert.equal(await stage.getAttribute('data-foot'),foot);
  assert.equal(await el('#site').innerText(),'楼梯');
  if (three) {await click('#mapMode');await el('#world:visible').waitFor();}
  await click('#near');await click('#right');
  assert.equal(await stage.getAttribute('data-foot'),foot);
  return foot;
}

export async function toKilnStairs(v:Trip,mode:'model'|'tavern',shoot?:Shot) {
  const {el,click,choose,version,ask,story}=v;
  const confirm=async(n:number)=>{await click('#confirm');await version(n);};
  const offer=async(n:number)=>{await click('#offer');await confirm(n);};
  const foot=()=>el('#stage').getAttribute('data-foot');
  await choose(mode);
  await ask('找间陶器店。向东经过拉坯间和上釉间，上楼到晾坯阁，再向西去彩绘室。店里有人想请我核对货物。');
  assert.match(await story(),/陶器店.*拉坯间.*上釉间.*晾坯阁.*彩绘室.*理货员/s);
  await offer(1);await click('#lamp');await version(2);
  await el('[data-go]').filter({hasText:'陶器店'}).click();await confirm(3);
  const before=Number(await el('#jug').innerText());
  await click('[data-op=accept]');await confirm(4);
  for(const way of ['east','east','up','west']) await click('[data-way='+way+']');
  await version(8);assert.equal(await el('#site').innerText(),'彩绘室');
  await click('[data-seek=basket]');await click('[data-op=study]');await version(9);
  const clue=await el('[data-examined]').innerText();
  assert.ok(clue.includes(library.signs.find(s=>s.id==='thread')!.text) && clue.includes('记号指向晾坯阁'));
  await click('[data-tab=here]');
  assert.match(await el('[data-errand-step]').innerText(),/向东到晾坯阁/);
  const beforeFoot=await foot();
  await ask('原路回拉坯间要往哪儿走？');
  assert.match(await story(),/待确认.*向东到晾坯阁/);
  await click('#offer');assert.equal(await el('[data-passage]').count(),0);await click('#close');
  await ask('找条从彩绘室直通拉坯间的近路。');
  assert.match(await story(),/待确认.*彩绘室.*拉坯间的近路/);
  await click('#offer');
  assert.equal(await el('[data-passage=down] .old-path').count(),3);
  assert.equal(await el('[data-passage=down] .tread').count(),21);
  assert.match(await el('#sheet').innerText(),/原路经过晾坯阁、上釉间/);
  await shoot?.('shortcut-stairs');await click('#close');await version(9);
  assert.equal(await el('[data-way=down]').count(),0);assert.equal(await foot(),beforeFoot);
  const reply=el('#confirm').page().waitForResponse(r=>r.url().endsWith('/api') && r.request().postDataJSON()?.op==='act');
  await offer(10);
  const after:Snapshot=await (await reply).json();
  assert.equal(await foot(),beforeFoot);
  assert.match(await el('[data-errand-step]').innerText(),/下楼到拉坯间/);
  assert.equal(after.scene.shortcuts.length,0);
  assert.ok(after.scene.space.facts.includes(clue));
  await shoot?.('shortcut-studio');
  const midway=await halfway(v,after,11);
  await shoot?.('shortcut-turn');
  return {midway,before};
}

export async function fromKilnStairs(v:Trip,{midway,before}:Awaited<ReturnType<typeof toKilnStairs>>,
  mode:'local'|'model'|'tavern',shoot?:Shot) {
  const {el,version,click,choose,ask,story}=v;
  await version(11);assert.equal(await el('#stage').getAttribute('data-foot'),midway);
  if(mode==='local') await click('[data-errand-step]');
  else {
    await choose(mode);await ask('继续往拉坯间走。');
    assert.match(await story(),/待确认.*下楼到拉坯间/);
    await click('#offer');await click('#confirm');
  }
  await version(12);assert.equal(await el('#site').innerText(),'拉坯间');
  assert.equal(await el('[data-way=up]').count(),1);
  assert.equal(await el('[data-op=report]').count(),0);
  await shoot?.('shortcut-landing');
  await click('[data-errand-step]');await version(13);
  await click('[data-op=report]:not([data-give])');await click('#confirm');await version(14);
  assert.equal(Number(await el('#jug').innerText()),before+library.errands.find(e=>e.id==='inventory')!.reward);
  assert.equal(await el('[data-op=report]').count(),0);
  assert.match(await el('#detail').innerText(),/结清/);
}

export async function kilnTrip(v:Trip,mode:'model'|'tavern',reopen:()=>Promise<void>,shoot?:Shot) {
  const at=await toKilnStairs(v,mode,shoot);
  await reopen();
  await fromKilnStairs(v,at,mode,shoot);
}

// 只用离线操作，从原工坊东边的器物库接出两间。站在第二间回望工坊，试一条通廊。
export async function findBridge(p:Page,shoot?:Shot) {
  const {el,version}=await workshop(p,'树冠工坊',{way:'east',name:'器物库'});
  const tap=async(selector:string,label?:string)=>{
    const loc=el(selector);
    await (label?loc.filter({hasText:label}):loc).tap();
    await el('main:not([aria-busy=true])').waitFor();
  };
  const confirm=async(n:number)=>{await tap('#confirm');await version(n);};
  await tap('#lamp');await tap('[data-tab=route]');await tap('[data-go]','树冠工坊');await confirm(2);
  const exits=await el('#links').innerText();
  await tap('[data-way=east]');await version(3);
  assert.equal(await el('#site').innerText(),'器物库');
  for (const [way,name,n] of [['north','北值房',4],['west','换班室',6]] as const) {
    await tap('[data-tab=route]');await tap('#findRoom');
    await el('#roomWay').selectOption(way);await el('#roomKind').selectOption('值夜室');
    await el('#roomName').fill(name);await tap('#tryRoom');await confirm(n);
    await tap('[data-way='+way+']');await version(n+1);
    assert.equal(await el('#site').innerText(),name);
  }
  const before=await el('#stage').getAttribute('data-foot'),clock=await el('#time').innerText();
  await tap('[data-tab=route]');
  const offer=el('[data-shortcut=entry]');
  assert.equal(await offer.count(),1);
  assert.match(await offer.innerText(),/树冠工坊.*3 段.*1 段/s);
  await fits(p);await shoot?.('shortcut-choice');
  await tap('#knownRooms');await tap('[data-room]','树冠工坊');
  assert.match(await el('#sheet').innerText(),/向东到北值房/);
  assert.equal(await el('[data-passage]').count(),0);
  await tap('#close');await tap('[data-shortcut=entry]');
  assert.equal(await el('#confirm').innerText(),'确认近路');
  assert.equal(await el('[data-passage=south] .old-path').count(),3);
  assert.equal(await el('[data-passage=south] .tread').count(),7);
  assert.match(await el('#sheet').innerText(),/北值房.*器物库/s);
  await fits(p);await shoot?.('shortcut-bridge');await tap('#close');await version(7);
  assert.equal(await el('[data-way=south]').count(),0);
  await tap('#lamp');await version(8);assert.equal(await offer.count(),0);
  await tap('#lamp');await version(9);await tap('[data-shortcut=entry]');await confirm(10);
  assert.equal(await el('#stage').getAttribute('data-foot'),before);
  assert.equal(await el('#site').innerText(),'换班室');
  assert.equal(await el('[data-way=south]').count(),1);
  await tap('[data-tab=route]');assert.equal(await offer.count(),0);
  await tap('#knownRooms');await tap('[data-room]','树冠工坊');
  assert.match(await el('#sheet').innerText(),/向南到树冠工坊/);
  await confirm(11);
  assert.equal(await el('#site').innerText(),'树冠工坊');
  assert.ok((await el('#links').innerText()).includes(exits));
  await fits(p);await shoot?.('shortcut-return');
  await tap('[data-way=north]');await version(12);
  assert.equal(await el('#site').innerText(),'换班室');
  await tap('#save');await el('#version').selectOption('8');await tap('#fork');await version(7);
  assert.equal(await el('[data-way=south]').count(),0);
  await tap('[data-tab=route]');assert.equal(await offer.count(),1);
  await tap('[data-way=east]');await tap('[data-way=south]');await tap('[data-way=west]');await version(10);
  assert.equal(await el('#site').innerText(),'树冠工坊');
  assert.equal(await el('#links').innerText(),exits);
  await tap('#save');await tap('#body [data-branch=main]');await version(12);
  assert.equal(await el('[data-way=south]').count(),1);
  assert.equal(await el('#time').innerText(),clock);
}
