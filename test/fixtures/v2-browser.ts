import assert from 'node:assert/strict';
import type { TestContext } from 'node:test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium, type Locator, type Page } from 'playwright-core';
import { startWorld } from '../../src/world/server.ts';
import type { WorldGame } from '../../src/world/game.ts';
import { library } from '../../src/world/library.ts';
import type { WorldOp } from '../../src/world/contracts.ts';
import { press, reveal, turnTo } from './panel.ts';

export const evidence=process.env.SOUL_V2_EVIDENCE==='1';
export function record(path:string,content:string | Buffer) {
  if(!evidence) return;
  const root=new URL('../../docs/V2-联验/',import.meta.url);
  const file=new URL(path,root);
  assert.ok(file.href.startsWith(root.href));
  mkdirSync(new URL('./',file),{recursive:true});
  writeFileSync(file,content);
}
type Snapshot=ReturnType<WorldGame['open']>;
type Settings={generated?:boolean;seed?:string;wealth?:number;width?:number;height?:number;three?:boolean;motion?:boolean;scale?:number};
export function inspectConsole(page:Page,errors:string[]) {
  page.on('pageerror',e=>errors.push(e.stack??e.message));
  page.on('console',m=>{
    if (m.type()==='error'||m.type()==='warning'&&/立体地图已暂停|未能装入城市|THREE\.|WebGL: INVALID/.test(m.text()))
      errors.push(m.text()+' '+m.location().url);
  });
}
export async function onScreen(control:Locator) {
  await reveal(control.page(),control);
  // 逐个打开外层折页，交互全部走真实控件，避免跳过摘要或提交被隐藏的表单。
  for(let depth=0;depth<5;depth++) {
    const outer=control.locator('xpath=ancestor::details[not(@open)]').first();
    if(!await outer.count()) return;
    await outer.locator(':scope > summary').click();
  }
  throw new Error('未能展开操作面板');
}
export async function fit(page:Page) {
  const widths=await page.evaluate(()=>[document.documentElement,...document.querySelectorAll<HTMLElement>(
    'main,aside,#detail,#ledgerStrip,#account,.arrival-form,.avatar-picker,.arrival-likeness,.traveler-profile,.depth-ledger,.depth-preview,.order-form,.ratify,.slot-plan,.voyage,.tactics,dialog[open]')]
    .filter(e=>e.clientWidth>0&&e.scrollWidth>e.clientWidth+1)
    .map(e=>[e.id||e.className||e.tagName,e.clientWidth,e.scrollWidth]));
  assert.deepEqual(widths,[],'界面发生横向溢出 '+JSON.stringify(widths.slice(0,6)));
}

export async function travel(t:TestContext,settings:Settings={}) {
  const {width=1366,height=width<600?844:840,seed='星穗',three=false,motion=false,scale=1}=settings;
  const kit=structuredClone(library);
  if(settings.generated) kit.opening.start='generated';
  if(settings.wealth!=null) kit.opening.souls=settings.wealth;
  const browser=await chromium.launch({channel:process.env.SOUL_BROWSER||'chrome',
    args:three?['--enable-unsafe-swiftshader']:['--disable-webgl']});
  t.after(()=>browser.close());
  const app=await startWorld({port:0,file:':memory:',seed,kit});
  t.after(()=>app.close());
  const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:scale,isMobile:width<600,
    hasTouch:width<600,reducedMotion:motion?'no-preference':'reduce'});
  page.setDefaultTimeout(12000);
  const errors:string[]=[];
  inspectConsole(page,errors);
  t.after(()=>assert.deepEqual(errors,[]));
  const entry=page.waitForResponse(r=>r.url().endsWith('/api')&&r.request().postDataJSON()?.op==='open');
  await page.goto(app.url);
  const snap:Snapshot=await (await entry).json();
  await page.waitForSelector('main[data-ready=yes]');
  const route=new Route(page,snap);
  if(settings.generated) assert.ok(snap.nativeMap);
  else assert.equal(snap.statData.where.zone,'opening');
  assert.equal(snap.state.version,0);
  await fit(page);
  return route;
}

export class Route {
  page:Page;
  snap:Snapshot;
  constructor(page:Page,snap:Snapshot) {
    this.page=page;this.snap=snap;
  }
  get stat(){return this.snap.statData;}
  get city(){assert.ok(this.snap.cityScene,this.stat.where.zone);return this.snap.cityScene;}
  async commit(button:Locator,endpoint='act') {
    const page=this.page;
    await onScreen(button);
    const [response]=await Promise.all([
      page.waitForResponse(r=>r.url().endsWith('/api')&&r.request().postDataJSON()?.op===endpoint),
      button.click()
    ]);
    const body=await response.json();
    const op=response.request().postDataJSON();
    assert.ok(response.ok(),JSON.stringify([op,body.error]));
    assert.notEqual(body.result?.ok,false,JSON.stringify([op,body.result]));
    assert.equal(body.state.version,this.snap.state.version+1,JSON.stringify([op,body.statData?.verdict]));
    assert.ok(body.rev>this.snap.rev);
    assert.equal(body.rev,body.statData._rev);
    this.snap=body;
    await page.waitForSelector('main[data-ready=yes][data-version="'+body.state.version+'"]:not([aria-busy=true])');
    return op.action?.op as WorldOp;
  }
  async begin(city:string,race='race.human',settlement?:string) {
    const p=this.page,form=p.locator('.arrival-form');
    assert.equal(await p.locator('#origins [data-origin]').count(),8);
    await p.locator('#origins [data-origin="'+city+'"]').click();
    assert.equal(await form.locator('[name=city]').inputValue(),city);
    assert.equal(await form.locator('[name=race] option').count(),7);
    await form.locator('[name=race]').selectOption(race);
    const branch=form.locator('[name=lineage]');
    if(race==='race.beastfolk') {
      assert.equal(await branch.locator('option').count(),9);
      await branch.selectOption({index:7});
    }
    if(settlement) {
      await form.locator('[name=start]').selectOption('settlement');
      await form.locator('[name=settlement]').fill(settlement);
    }
    await form.locator('[name=name]').fill('桑蒲');
    await form.locator('[name=origin]').fill('背着药箱，想在新地方找个能望见灯的窗口。');
    await fit(p);
    const op=await this.commit(form.locator('button[type=submit]'));
    assert.equal(op.city,city);
    assert.equal(this.stat.pc.race,race);
    assert.equal(this.stat.pc.name,'桑蒲');
    if(race==='race.beastfolk') assert.equal(this.stat.pc.lineage,op.lineage);
    if(settlement) assert.match(this.city.cityId,/^gen\.s\./);
    else assert.equal(this.city.cityId,city);
    await fit(p);
    return this.city;
  }
  async chapter(key:string) {
    const p=this.page,chapter=p.locator('#worldChapter');
    await turnTo(p,await chapter.count()||!this.snap.nativeMap?undefined:'here');
    if(!await chapter.count()) {
      if(this.snap.nativeMap) {
        await p.getByRole('button',{name:'旅程总览',exact:true}).click();
      } else await press(p,'#counters');
      const panel=p.locator('dialog[open] .counter-links');
      assert.equal(await panel.locator('[data-section]').count(),24);
      await panel.locator('[data-section="'+key+'"]').click();
    } else if((await chapter.inputValue())!==key) await chapter.selectOption(key);
    assert.equal(await chapter.inputValue(),key);
    return p.locator('#detail');
  }
  async address(id:string) {
    const detail=await this.chapter('city');
    const button=detail.locator('[data-address="'+id+'"]');
    await this.commit(button);
    assert.equal(this.city.building,id);
    assert.equal(this.stat.where.building,id);
  }
  async district(id:string) {
    const detail=await this.chapter('city');
    await this.commit(detail.locator('[data-district="'+id+'"]'));
    assert.equal(this.city.district,id);
    assert.equal(this.stat.where.building,null);
    assert.ok(!this.city.building);
  }
  find(op:WorldOp) {
    const row=this.snap.acts.find(a=>a.op&&Object.entries(op).every(([k,v])=>a.op?.[k]===v));
    assert.ok(row,'此处没有 '+JSON.stringify(op)+' '+JSON.stringify(this.stat.where)+' '+JSON.stringify(
      this.snap.acts.filter(e=>e.op?.op===op.op).map(e=>e.op).slice(0,8)));
    return row;
  }
  async form(selector:Locator,values:Record<string,string|number>={}) {
    await onScreen(selector);
    for(const [key,value] of Object.entries(values)) {
      const input=selector.locator('[name="'+key+'"]');
      if(await input.evaluate(e=>e.tagName==='SELECT')) await input.selectOption(String(value));
      else await input.fill(String(value));
    }
    const sent=await this.commit(selector.locator('button[type=submit]'));
    for(const [key,value] of Object.entries(values)) assert.equal(sent[key],value,JSON.stringify(sent));
    return sent;
  }
  async action(key:string,op:WorldOp,values:Record<string,string|number>={}) {
    const row=this.find(op);
    const detail=await this.chapter(key);
    const form=detail.locator('.order-form[data-op="'+op.op+'"][data-act="'+row.id+'"]'+(op.action?'[data-action="'+op.action+'"]':''));
    assert.ok(await form.count(),key+' 面板缺少 '+JSON.stringify(row));
    const out=await this.form(form.first(),values);
    for(const [k,v] of Object.entries(op)) assert.equal(out[k],v,JSON.stringify(out));
    return out;
  }
  async decide(accept:boolean) {
    const pending=this.stat.pending[0];
    assert.ok(pending,'应等待本人确认');
    const card=this.page.locator('dialog[open] .ratify[data-pending="'+pending.id+'"]');
    await card.waitFor();
    await fit(this.page);
    await this.commit(card.locator(accept?'[data-accept]':'[data-reject]'),'confirm');
    assert.equal(this.stat.pending.length,0);
    return this.stat.verdict?.at(-1);
  }
  async wait(minutes:number) {
    await turnTo(this.page);
    const ctl=this.page.locator('#ledgerFold .wait-time');
    await onScreen(ctl);
    await ctl.locator('input').fill(String(minutes));
    await this.commit(ctl.locator('button'));
    assert.ok(this.stat.verdict?.at(-1)?.ok);
    await press(this.page,'#ledgerFold summary');
  }
}
