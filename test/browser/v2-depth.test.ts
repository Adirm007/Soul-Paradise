import assert from 'node:assert/strict';
import {test} from 'node:test';
import type {Locator} from 'playwright-core';
import {avatarKeys} from '../../src/world/appearance.ts';
import {fit,onScreen,travel,type Route} from '../fixtures/v2-browser.ts';
import {turnTo} from '../fixtures/panel.ts';

const panels=['character','forge','delve','commissions','enterprise','retinue'] as const;
async function chapters(r:Route) {
  for(const key of panels) {
    const detail=await r.chapter(key);
    const ledger=detail.locator('.depth-ledger[data-depth="'+key+'"]');
    await ledger.waitFor();
    const actions=r.snap.depthView.panels[key];
    assert.ok(actions,key);
    if(actions.length) {
      const controls=ledger.locator('form[data-op]');
      assert.ok(await controls.count(),key);
      assert.equal(await controls.locator('.depth-preview').count(),await controls.count(),key);
    } else {
      // 野外没布告板、斗坑或可招募居民，账页仍要显示当下状态和去处。
      const summary=({commissions:'当地可接 0 份',enterprise:'名望',retinue:'随行'} as Record<string,string>)[key];
      assert.ok(summary,key);
      assert.ok((await ledger.innerText()).includes(summary),key);
    }
    await fit(r.page);
  }
}
async function change(r:Route,key:string) {
  const p=r.page,origin=r.stat.where.zone;
  if(r.snap.nativeMap) {
    await turnTo(p,'here');
    await p.getByRole('button',{name:'更换外观',exact:true}).click();
  } else {
    const open=p.locator('#changeAvatar');
    await onScreen(open);
    await open.click();
  }
  const modal=p.locator('dialog[open]');
  await modal.locator('button[data-avatar="'+key+'"]').click();
  const profile=modal.locator('.traveler-profile[data-avatar="'+key+'"]');
  assert.equal(await profile.locator('canvas[data-art="'+key+'"]').count(),4);
  await profile.locator('img').evaluateAll(imgs=>Promise.all(imgs.map(img=>(img as HTMLImageElement).decode())));
  await fit(p);
  const op=await r.commit(modal.locator('.traveler-profile + button'));
  assert.deepEqual(op,{op:'avatar',avatar:key});
  assert.equal(r.stat.pc.avatar,key);
  assert.equal(r.snap.depthView.avatar,key);
  assert.equal(r.stat.where.zone,origin);
  const version=r.snap.state.version;
  assert.equal(await p.locator('#stage').getAttribute('data-avatar'),key);
  await p.reload();
  await p.waitForSelector('main[data-version="'+version+'"][data-ready=yes] #stage[data-avatar="'+key+'"]');
  await fit(p);
}

// 通过浏览器读取实际预览回执，不以本地拼接文案替代规则裁决。
async function preview(r:Route,form:Locator,change:()=>Promise<unknown>,matches:(op:any)=>boolean) {
  const p=r.page;
  const [response]=await Promise.all([p.waitForResponse(res=>{
    if(!res.url().endsWith('/api')) return false;
    const q=res.request().postDataJSON();
    return q.op==='depthPreview' && matches(q.depthOp);
  }),change()]);
  assert.ok(response.ok());
  assert.equal(response.request().postDataJSON().expectedVersion,r.snap.state.version);
  const {detail}=await response.json();
  assert.ok(detail);
  await form.locator('.depth-preview').filter({hasText:detail}).waitFor();
  assert.equal(await p.locator('main').getAttribute('data-version'),String(r.snap.state.version));
  return response.request().postDataJSON().depthOp;
}

test('六套旅人四向预览、三亲和、街道与室内换装，技能和战术换参只读且提交一致',async t=>{
  const r=await travel(t,{width:390,wealth:60000}),p=r.page;
  const form=p.locator('.arrival-form');
  assert.equal(await form.locator('.avatar-picker button[data-avatar]').count(),6);
  for(const key of avatarKeys) {
    await form.locator('button[data-avatar="'+key+'"]').click();
    const img=p.locator('#origins .arrival-likeness[data-avatar="'+key+'"] .speaker-illustration');
    await img.evaluate(el=>(el as HTMLImageElement).decode());
    assert.deepEqual(await form.locator('.traveler-turns canvas[data-art="'+key+'"]').evaluateAll(
      rows=>rows.map(x=>x.getAttribute('data-face'))),['front','right','back','left']);
  }
  await form.locator('[name=race]').selectOption('race.human');
  const slots=form.locator('select[name=affinity]');
  assert.equal(await slots.count(),3);
  const affinity=[];
  for(let i=0;i<3;i++) affinity.push(...await slots.nth(i).selectOption({index:i+1}));
  await r.begin('alden');
  assert.equal(r.stat.pc.avatar,avatarKeys.at(-1));
  assert.deepEqual(r.stat.pc.affinity,affinity);
  await change(r,'traveler_m2');
  await r.address('alden.b.sheaf_tavern');
  assert.ok(r.city.room!.subRooms.length>=2);
  await change(r,'traveler_f2');
  await chapters(r);
  await r.chapter('character');
  const train=p.locator('form[data-op=train]').first(),skill=train.locator('select[name=skill]');
  await onScreen(skill);
  const id=await skill.locator('option').nth(2).getAttribute('value');
  assert.ok(id);
  await preview(r,train,()=>skill.selectOption(id),op=>op.op==='train'&&op.skill===id);
  await r.chapter('retinue');
  const hire=p.locator('form[data-action=hire]').first();
  await r.form(hire);
  assert.ok(r.snap.depthView.members.length);
  await r.chapter('retinue');
  const editor=p.locator('.tactics-editor').first();
  await onScreen(editor);
  const presets=editor.locator('button[data-preset]');
  assert.equal(await presets.count(),5);
  await presets.last().click();
  await editor.locator('select[name=act]').first().selectOption('bandage');
  const target=editor.locator('select[name=target]').first();
  const quote=await preview(r,editor,()=>target.selectOption('self'),
    op=>op.action==='tactic'&&op.rules?.[0]?.do?.target==='self');
  await fit(p);
  assert.deepEqual(await r.form(editor),quote);
  assert.deepEqual(r.snap.depthView.members[0]!.tactics,quote.rules);
});

test('320 宽野地开局打开六章，换装重开仍保留',async t=>{
  const r=await travel(t,{width:320}),p=r.page;
  const form=p.locator('.arrival-form');
  await form.locator('[name=start]').selectOption('wild');
  await r.commit(form.locator('button[type=submit]'));
  assert.equal(r.stat.where.zone,'wild');
  await change(r,'traveler_m3');
  await chapters(r);
});

test('1366 宽城外原生地图可进入旅程总览、六章并换装重开',async t=>{
  const r=await travel(t,{width:1366,generated:true}),p=r.page;
  assert.ok(r.snap.nativeMap);
  await change(r,'traveler_f3');
  await turnTo(p,'here');
  await p.getByRole('button',{name:'旅程总览',exact:true}).click();
  assert.equal(await p.locator('dialog[open] .depth-links [data-section]').count(),6);
  await p.locator('dialog[open] [data-section=delve]').click();
  await chapters(r);
});
