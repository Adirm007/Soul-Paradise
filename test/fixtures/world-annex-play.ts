import assert from 'node:assert/strict';
import type {Page} from 'playwright-core';
import {reader,workshop,pointAt} from './world-talk.ts';
import {library} from './generated.ts';

type Shot=(name:string)=>Promise<void>;

export async function clearDoor(p:Page,shoot?:Shot) {
  const {el,click,version}=reader(p);
  await click('#lamp');await click('[data-way=north]');await version(2);
  assert.equal(await el('#site').innerText(),'茶座');
  await click('[data-tab=route]');
  assert.equal(await el('#findRoom').count(),1);
  assert.equal(await el('[data-blocked-door]').count(),1);
  assert.match(await el('[data-blocked-door=east]').innerText(),/旧木桌/);
  await click('[data-blocked-door=east]');
  await el('#angle').fill('37');await click('#places');await el('#floorPlan[data-angle="37"]').waitFor();
  assert.match(await el('#body [role=status]').innerText(),/让出东侧门位/);
  await shoot?.('annex-clear');
  await click('#close');await version(2);
  assert.equal(await el('[data-blocked-door]').count(),1);
  await click('[data-blocked-door=east]');
  await el('#angle').fill('37');await click('#places');await click('#place');await version(3);
  assert.equal(await el('[data-blocked-door=east]').count(),0);
  await click('#findRoom');await el('#roomWay').selectOption('east');
  await el('#roomName').fill('读书角');await click('#tryRoom');await click('#confirm');await version(4);
  assert.equal(await el('#site').innerText(),'茶座');
  assert.equal(await el('[data-way]').count(),2);
  await click('[data-way=east]');await version(5);
  assert.equal(await el('#site').innerText(),'读书角');
  await click('[data-way=west]');await version(6);
  await click('[data-tab=objects]');await click('[data-part=counter]');
  assert.match(await el('#detail').innerText(),/旧木桌 · 37°/);
}

const name='拓印室';
export const roomReply=(n:number)=>JSON.stringify(n===1?{annex:{name,way:'east',style:'stone',
  layout:{furniture:['basket','screen','stool','counter'],rules:[{item:'basket',relation:'leftOf',target:'counter'}],facing:{basket:'south'}},
  clue:{on:'basket',sign:library.signs[1]!.id},event:{motive:library.errands[1]!.id,speaker:'there'}}}:
  n===2 || n===3?{annex:{name}}:{beats:[1,2]});

export async function findPassage(p:Page,shoot?:Shot) {
  const {el,click,ask,choose,story,version}=await workshop(p,'红砂工坊');
  const confirm=async(n:number)=>{await click('#confirm');await version(n);};
  await click('#lamp');await click('[data-tab=route]');
  await el('[data-go]').filter({hasText:'红砂工坊'}).click();await confirm(2);
  await choose('model');
  await ask('工坊东边能不能找到一间拓印室？去那儿找人，问问柜台西边那只果篮。');
  assert.match(await story(),/待确认.*红砂工坊向东.*拓印室.*编藤果篮/);
  assert.ok(!(await story()).includes(library.signs[1]!.text));
  await click('#offer');
  assert.equal(await el('svg[data-passage=east]').count(),1);
  await shoot?.('annex-corridor');
  await confirm(3);
  assert.equal(await el('#site').innerText(),'红砂工坊');
  assert.equal(await el('[data-op=accept]').count(),0);
  assert.match((await el('#world').getAttribute('aria-label'))!,/向东通往拓印室/);
  await shoot?.('annex-workshop');
  const hit=await pointAt(p,'east');await version(4);
  assert.equal(await el('#site').innerText(),'通廊');
  const foot=await el('#world').getAttribute('data-foot');
  assert.equal(foot,hit.key);
  await click('#right');await click('#near');await shoot?.('annex-midway');
  assert.equal(await el('#world').getAttribute('data-foot'),foot);
  await p.reload();await version(4);
  assert.equal(await el('#world').getAttribute('data-foot'),foot);
  await click('#lamp');await version(5);await choose('model');
  await ask('到拓印室还要怎么走？');
  assert.match(await story(),/先点亮提灯/);
  assert.equal(await el('#offer,[data-way=east]').count(),0);
  await click('#lamp');await version(6);await ask('亮起灯后，继续去拓印室。');
  assert.match(await story(),/待确认.*向东到拓印室/);
  await click('#offer');await confirm(7);assert.equal(await el('#site').innerText(),name);
  assert.equal(await el('[data-op=accept]').count(),1);
  const facts=(await el('#world').getAttribute('aria-label'))!;
  assert.ok(facts.includes('编藤果篮朝南') && !facts.includes(library.signs[1]!.text));
  const label=await el('#detail').innerText();assert.match(label,/保管员/);
  await click('#mapMode');await el('#flat:visible').waitFor();
  assert.equal(await el('#flat').getAttribute('aria-label'),facts);
  await click('#mapMode');await el('#world:visible').waitFor();
  await shoot?.('annex-room');
  await click('[data-op=accept]');await confirm(8);
  await click('[data-seek=basket]');await click('[data-op=study]');await version(9);
  assert.ok((await el('[data-examined]').innerText()).includes(library.signs[1]!.text));
  await click('#near');await shoot?.('annex-sign');
  await click('[data-way=west]');await version(10);
  assert.equal(await el('[data-op=report]').count(),0);
  await click('[data-errand-step]');await version(11);
  await click('[data-op=report]:not([data-give])');await confirm(12);
  assert.match(await el('#detail').innerText(),/结清/);
}

// 从已生成的工坊出发，另一间旧屋作中转，整条路线无需调用模型。
export async function findLoft(p:Page,shoot?:Shot) {
  const {el,version}=await workshop(p,'松果工坊',{way:'north',name:'偏室'});
  const tap=async(selector:string,label?:string)=>{
    const loc=el(selector);
    await (label?loc.filter({hasText:label}):loc).tap();
    await el('main:not([aria-busy=true])').waitFor();
  };
  const confirm=async(n:number)=>{await tap('#confirm');await version(n);};
  const fit=async()=>assert.ok(await p.evaluate(()=>[document.documentElement,...document.querySelectorAll('#body,#scroll')]
    .every(e=>e.scrollWidth<=e.clientWidth+1)));
  await tap('[data-tab=route]');await tap('[data-go]','松果工坊');await confirm(1);
  await tap('[data-tab=route]');assert.equal(await el('#findRoom').count(),0);
  await tap('#lamp');await version(2);
  assert.equal(await el('#findRoom').count(),1);
  const old=await el('#links').innerText();
  await tap('#findRoom');
  assert.equal(await el('#roomWay option[value=north]').count(),0);
  await el('#roomWay').selectOption('down');
  assert.equal(await el('#roomKind option[value=晾晒阁]').count(),0);
  await el('#roomWay').selectOption('up');
  await el('#roomKind').selectOption('值夜室');
  await el('#roomStyle').selectOption('timber');
  await el('#roomEvent').selectOption('auto');
  await el('#roomName').fill('轮值阁！');await tap('#tryRoom');
  assert.match(await el('#body .notice').innerText(),/18/);
  await el('#roomName').fill('轮值阁');await tap('#tryRoom');
  await fit();await version(2);
  const text=await el('#body').innerText();
  assert.match(text,/松果工坊.*轮值阁.*理货员.*旧木桌/s);
  assert.ok(!library.signs.some(s=>text.includes(s.text)));
  assert.equal(await el('svg[data-passage=up]').count(),1);
  await tap('#reviseRoom');
  assert.equal(await el('#roomName').inputValue(),'轮值阁');
  assert.equal(await el('#roomEvent').inputValue(),'auto');
  await fit();await shoot?.('annex-form');
  await tap('#tryRoom');await shoot?.('annex-stairs');
  await tap('#close');await version(2);
  assert.equal(await el('#links').innerText(),old);
  await tap('#findRoom');await el('#roomName').fill('轮值阁');
  await el('#roomWay').selectOption('up');await el('#roomKind').selectOption('值夜室');
  await el('#roomStyle').selectOption('timber');await el('#roomEvent').selectOption('auto');
  await tap('#tryRoom');await confirm(3);
  assert.equal(await el('#site').innerText(),'松果工坊');
  assert.equal(await el('[data-way=up]').count(),1);
  await tap('[data-op=accept]');await confirm(4);
  await tap('[data-way=north]');await version(5);
  await tap('[data-tab=route]');await tap('#knownRooms');
  assert.match(await el('#body').innerText(),/轮值阁.*已确认/s);
  await fit();await shoot?.('annex-known');
  await tap('[data-room]','轮值阁');
  assert.match(await el('#sheet').innerText(),/松果工坊.*轮值阁/s);
  await confirm(6);await p.reload();await version(6);
  assert.match(await el('.returning').innerText(),/去轮值阁.*上楼/s);
  await tap('[data-next-route]');await confirm(7);
  assert.equal(await el('.returning').count(),0);
  assert.equal(await el('#site').innerText(),'轮值阁');
  assert.equal(await el('[data-op=report]').count(),0);
  await fit();await shoot?.('annex-loft');
  await tap('[data-seek=counter]');await tap('[data-op=study]');await version(8);
  assert.match(await el('#detail').innerText(),/记号指向松果工坊/);
  await tap('[data-way=down]');await version(9);
  await tap('[data-op=report]:not([data-give])');await confirm(10);
  assert.match(await el('#detail').innerText(),/委托已结清/);
  await tap('[data-tab=route]');await tap('#findRoom');
  assert.equal(await el('#roomEvent option[value=auto]').count(),0);
  await el('#roomName').fill('轮 值阁');await tap('#tryRoom');
  assert.match(await el('#sheet').innerText(),/上楼到轮值阁/);
  assert.equal(await el('svg[data-passage]').count(),0);
  await confirm(11);
  assert.equal(await el('#site').innerText(),'轮值阁');
  await fit();
}
