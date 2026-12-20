import assert from 'node:assert/strict';
import {type Route,fit} from './v2-browser.ts';
import {reg} from './v2-world.ts';

export async function deed(r:Route,home:string,notary:string,decline=false) {
  const deal={op:'home',home};
  await r.address(home);
  await r.action('estate',{...deal,action:'view',tenure:'buy'});
  const bid={...deal,action:'offer'};
  const quote=Number(r.find(bid).op?.amount);
  assert.ok(quote>0);
  await r.action('estate',bid,{amount:quote});
  assert.equal(r.snap.s3View.housing.offers[home]!.accepted,true);
  await r.address(notary);
  const transfer={op:'buy_home',action:'notarize',home};
  const before=r.stat.pack.zhan;
  if(decline) {
    await r.action('estate',transfer);
    assert.equal(r.stat.pack.zhan,before);
    await r.decide(false);
    assert.equal(r.stat.pack.zhan,before);
    assert.ok(!r.stat.assets.homes.some(h=>h.id===home));
  }
  await r.action('estate',transfer);
  assert.equal(r.stat.pack.zhan,before);
  assert.ok((await r.decide(true))?.ok);
  assert.ok(r.stat.assets.homes.some(h=>h.id===home&&h.tenure==='buy'));
  const receipt=r.snap.s3View.housing.homes[home]!;
  assert.equal(receipt.paid,quote);
  assert.equal(receipt.key,false);
  await r.action('estate',{...deal,action:'keys'});
  assert.ok(r.snap.s3View.housing.homes[home]!.key);
  await r.address(home);
  const detail=await r.chapter('estate');
  assert.match(await detail.innerText(),/私产[\s\S]*已领钥匙/);
  assert.equal(await detail.locator('.slot-plan [data-slot]').count(),r.city.room!.slots.length);
  return receipt.paid;
}

export async function install(r:Route,home:string,mod:string,slot:number) {
  const detail=await r.chapter('estate'),op={op:'home',action:'install',home,mod};
  const def=reg.homeMods.get(mod)!;
  const chosen=detail.locator('.slot-plan [data-slot="'+slot+'"]');
  await chosen.click();
  assert.equal(await chosen.getAttribute('aria-pressed'),'true');
  const row=r.find(op);
  assert.equal(await detail.locator('[data-act="'+row.id+'"] [name=slot]').inputValue(),String(slot));
  const sent=await r.action('estate',op);
  assert.equal(sent.slot,slot);
  assert.ok(r.stat.assets.homes.find(h=>h.id===home)?.mods.includes(mod));
  const item=r.city.furniture.find(f=>f.mod===mod);
  assert.ok(item,mod+' 应有实际地图投影');
  assert.deepEqual(item.slots.map(s=>s.index),Array.from({length:def.slots},(_,i)=>slot+i));
  assert.ok(item.slots.every(s=>s.at.y===item.slots[0]!.at.y));
  for(const s of item.slots)assert.equal(await detail.locator('.slot-plan .occupied[data-slot="'+s.index+'"]').count(),1);
  await fit(r.page);
}
export async function gateOut(r:Route,gate:{id:string;district?:string}) {
  assert.ok(gate.district);
  if(r.city.district!==gate.district||r.city.building) await r.district(gate.district);
  await r.action('city',{op:'city',action:'cross',gate:gate.id});
  assert.equal(r.stat.where.zone,'wild');
}
export async function returnCity(r:Route,city:string) {
  await r.action('frontier',{op:'city',action:'return'});
  assert.equal(r.city.cityId,city);
  assert.equal(r.stat.where.zone,'city');
}
