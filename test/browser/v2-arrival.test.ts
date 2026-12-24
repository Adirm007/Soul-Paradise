import assert from 'node:assert/strict';
import {test} from 'node:test';
import {library} from '../../src/world/library.ts';
import {travel,fit} from '../fixtures/v2-browser.ts';
import {press} from '../fixtures/panel.ts';

for(const width of [1366,390,320]) test('默认资金 · '+width+' 选择族脉、逛街、买桩、回到街上，24 页均可打开',async t=>{
  const r=await travel(t,{width}),p=r.page;
  await r.begin('alden','race.beastfolk');
  const wallet=library.opening.souls-library.opening.dayCost;
  assert.equal(r.stat.pack.zhan,wallet);
  await press(p,'#ledgerFold summary');
  assert.match(await p.locator('#account').innerText(),/桑蒲.*夜历/);
  await fit(p);
  await press(p,'#ledgerFold summary');
  await r.chapter('city');
  const chapters=await p.locator('#worldChapter option').evaluateAll(opts=>opts.map(e=>(e as HTMLOptionElement).value));
  assert.equal(new Set(chapters).size,24);
  for(const key of chapters) {
    await r.chapter(key);
    assert.ok(await p.locator('#detail').innerText());
    await fit(p);
  }
  const next=r.city.map.find(d=>d.id===r.city.district)!.adj[0]!;
  await r.action('city',{op:'city',action:'go',district:next});
  assert.equal(r.city.district,next);
  await r.address('alden.b.lamp_chandler');
  const stake={op:'buy',item:'itm.stake'};
  const price=Number(r.find(stake).label.match(/(\d+)厘/)?.[1]);
  assert.ok(price>0&&price<=wallet);
  await r.action('services',stake,{n:1});
  assert.equal(r.stat.pack.zhan,wallet-price);
  assert.equal(r.stat.pack.items.find(i=>i.id==='itm.stake')?.n,1);
  await r.action('city',{op:'city',action:'exit'});
  assert.ok(!r.city.building);
  await p.reload();
  await p.waitForSelector('main[data-ready=yes][data-version="5"]');
  await p.waitForLoadState('networkidle');
  assert.equal(await p.locator('#jug').innerText(),String((wallet-price)/100));
  await fit(p);
});
