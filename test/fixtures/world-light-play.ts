import assert from 'node:assert/strict';
import type {Page} from 'playwright-core';
import {reader} from './world-talk.ts';

// 直接从算法铺设的街面进入地下室。实拍和双渲染回归走同一条路。
export async function lightPlay(p:Page,mobile:boolean,shoot?:(name:string)=>Promise<void>) {
  const {el,version}=reader(p);
  const press=async(selector:string)=>{
    const b=el(selector);
    if (mobile) await b.tap();else await b.click();
    await el('main:not([aria-busy=true])').waitFor();
  };
  const confirm=async(n:number)=>{await press('#confirm');await version(n);};
  const fit=async()=>assert.ok(await p.evaluate(()=>[document.documentElement,...document.querySelectorAll('#body,#scroll')]
    .every(e=>e.scrollWidth<=e.clientWidth+1)),'窄屏不应横向溢出');
  const map=()=>el('#stage canvas:is(#world,#flat):visible');
  const light=()=>map().getAttribute('data-light');
  const earlier=async()=>{await press('[data-op=rest]:first-child');};
  const dawn=async()=>{await press('[data-op=rest]:last-child');};
  await press('[data-way=down]');await version(1);
  assert.match(await el('#light').innerText(),/无光/);
  assert.equal(await light(),null);
  if (mobile) await shoot?.('light-dark');
  await press('[data-illuminate=resin]');
  assert.match(await el('#body').innerText(),/随身的发光树脂放在脚下.*2 段.*2 → 1/s);
  await fit();await press('#close');await version(1);
  await press('[data-tab=bag]');
  assert.match(await el('#detail').innerText(),/热量、闪光.*照亮周围 2 段/);
  await press('[data-use=resin]');await confirm(2);
  const ground=await light();assert.equal(ground,await map().getAttribute('data-foot'));
  assert.ok(ground && await el('[data-use=prism]').isDisabled());
  await press('[data-tab=objects]');await press('[data-part=chest]');await press('[data-op=lid]');await version(3);
  assert.equal(await light(),ground);
  assert.notEqual(await map().getAttribute('data-foot'),ground);
  await press('[data-store=prism]');await version(4);
  assert.equal(await el('[data-kindle]').count(),0);
  await press('[data-tab=here]');
  if (!mobile) await shoot?.('light-floor');
  await earlier();await confirm(5);await earlier();await confirm(6);
  assert.equal(await light(),null);
  await press('[data-tab=objects]');
  assert.equal(await el('[data-part]').count(),0);
  await press('#lamp');await version(7);
  await press('[data-part=chest]');await press('[data-kindle=prism]');
  assert.match(await el('#body').innerText(),/木箱外侧.*提灯仍在耗油.*寄存的碎光晶.*1 → 0/s);
  await fit();
  if (mobile) await shoot?.('light-preview');
  await press('#close');await version(7);
  assert.equal(await el('[data-take=prism]').count(),1);
  await press('[data-kindle=prism]');await confirm(8);
  const original=await light();assert.ok(original && original!==ground);
  assert.equal(await el('[data-take=prism]').count(),0);
  await press('#lamp');await version(9);
  assert.equal(await light(),original);
  await press('[data-op=lid]');await version(10);
  assert.equal(await light(),original);
  await press('[data-op=arrange]');await el('#angle').fill('37');await press('#places');
  await el('#floorPlan[data-angle="37"]').waitFor();
  const plan=await el('#floorPlan').boundingBox();
  assert.ok(plan && Math.abs(plan.width/9-plan.height/7)<.1,'斜摆图中的每格应当是正方形');
  assert.match(await el('#body').innerText(),/菱形是碎光晶的位置/);
  if (!mobile) await shoot?.('light-arrange');
  await press('#place');await version(11);
  const moved=await light();assert.ok(moved && original!==moved);
  assert.match(await map().getAttribute('aria-label')??'',/木箱外侧的碎光晶.*5 段/);
  await press('#right');await press('#near');
  assert.equal(await light(),moved);
  await press('#near');await press('#left');
  if (!(await el('#mapMode').isDisabled())) {
    await press('#mapMode');await el('#stage[data-render=flat]').waitFor();
    assert.equal(await light(),moved);
    await press('#mapMode');await el('#stage[data-render=three]').waitFor();
  }
  await press('[data-way=up]');await version(12);
  assert.equal(await light(),null);
  assert.match(await el('#light').innerText(),/日光/);
  await earlier();await confirm(13);
  await press('[data-way=down]');await version(14);
  await p.reload();await version(14);
  assert.equal(await light(),moved);
  assert.match(await el('#light').innerText(),/室内光源余 4 段/);
  assert.match(await el('#detail').innerText(),/木箱外侧的碎光晶.*4 段/);
  if (!mobile) await shoot?.('light-return');
  if (mobile && shoot) {
    await press('#mapMode');await el('#stage[data-render=flat]').waitFor();
    await shoot('light-flat');
  }
  await fit();await dawn();
  assert.ok((await el('#body').innerText()).includes('在'+await el('#site').innerText()+'休息到次日清晨'));
  assert.match(await el('#body').innerText(),/09:30 熄灭/);
  await press('.periods summary');
  assert.equal(await el('.period').count(),45);
  assert.match(await el('.period').nth(3).innerText(),/室内光源余 1 段/);
  assert.match(await el('.period').nth(4).innerText(),/无光/);
  await fit();
  if (!mobile) await shoot?.('light-dawn');
  await confirm(15);
  assert.equal(await light(),null);
  assert.match(await el('#light').innerText(),/无光/);
  await press('[data-tab=bag]');
  assert.match(await el('[data-use=prism]').innerText(),/碎光晶 × 2/);
  assert.match(await el('[data-use=resin]').innerText(),/发光树脂 × 1/);
  assert.equal(await el('[data-stored]').count(),0);
  assert.equal(await el('#lamp').getAttribute('aria-pressed'),'false');
  assert.match(await el('#lamp').innerText(),/点灯 · 4/);
}
