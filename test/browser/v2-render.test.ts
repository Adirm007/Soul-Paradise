import {test} from 'node:test';
import assert from 'node:assert/strict';
import {travel,fit,record} from '../fixtures/v2-browser.ts';
import {observeCity} from '../fixtures/v2-observer.mjs';
import {reg} from '../fixtures/v2-world.ts';
import {quality,frame,clear} from '../fixtures/v2-render.ts';
import {filmPage} from '../fixtures/world-film.ts';

const landmarks=new Set(['cathedral','great_lighthouse','central_furnace','axis_cathedral',
  'great_greenhouse','clocktower','cracked_bell','grand_shrine']);

for(const city of reg.cities.values()) test('三维主城 · '+city.id+' LOD、俯瞰门牌、室内、相邻区与资源释放',async t=>{
  const r=await travel(t,{three:true,width:1600,height:960,scale:1.25}),p=r.page;
  if(process.env.SOUL_V2_FILM) await filmPage(p,t,[],city.id,'standalone','星穗',process.env.SOUL_V2_FILM);
  await p.evaluate(observeCity);
  await r.begin(city.id);
  await quality(p,'standard');
  let start=await frame(r,2);
  await fit(p);
  record('shots/'+city.id+'-street.png',await p.screenshot());
  if(!r.city.doors.some(d=>d.door)) {
    // 露天广场没有可入内的户，按实有门址步行到下一处街段。
    const host=city.buildings.find(b=>b.interior==='full'&&b.district!==r.city.district)!;
    await r.district(host.district);
    start=await frame(r,2);
  }
  await p.locator('#cityView').focus();
  await p.keyboard.press('f');
  await p.locator('#survey[aria-pressed=true]').waitFor();
  await frame(r,1);
  record('shots/'+city.id+'-survey.png',await p.screenshot());
  const labels=p.locator('#doorLabels button');
  assert.equal(await labels.count(),r.city.doors.length);
  const door=r.city.doors.find(d=>d.door);
  assert.ok(door);
  await r.commit(labels.filter({hasText:door.name}).first());
  assert.equal(r.city.building,door.id);
  await frame(r,2);
  record('shots/'+city.id+'-inside.png',await p.screenshot());
  await r.action('city',{op:'city',action:'exit'});
  const back=await frame(r,2);
  assert.equal(back.art.live,start.art.live);
  await quality(p,'coarse');
  await frame(r,0);
  await quality(p,'standard');
  const target=r.city.map.find(d=>d.id===r.city.district)!.adj[0]!;
  await r.action('city',{op:'city',action:'go',district:target});
  await frame(r,2);
  // 不拿出生点全景替代主地标。按建筑本身的门址进出，露天警钟直接走到台前。
  const main=city.buildings.find(b=>landmarks.has(b.id.split('.').at(-1)!));
  assert.ok(main);
  if(r.city.district!==main.district)await r.district(main.district);
  const front=r.city.doors.find(b=>b.id===main.id)!;
  const street=await frame(r,2);
  assert.ok(street.hooks.includes(front.landmarkModel));
  await p.locator('#survey').click();
  await frame(r,1);
  record('shots/'+city.id+'-panorama.png',await p.screenshot());
  await p.locator('#survey').click();
  await frame(r,2);
  if(front.door) {
    await r.action('city',{op:'city',action:'enter',building:main.id});
    await frame(r,2);
    record('shots/'+city.id+'-hall.png',await p.screenshot());
    await r.action('city',{op:'city',action:'exit'});
  } else await r.action('city',{op:'city',action:'walk',...front.at});
  assert.deepEqual(r.city.at,front.door?.outside??front.at);
  await frame(r,2);
  record('shots/'+city.id+'-landmark.png',await p.screenshot());
  if(!front.door) {
    // 裂纹铜钟在露天，沿实有街道去相邻站台，另留地下中央站内厅的画面。
    const hall=city.buildings.find(b=>b.id.endsWith('.central_station')&&b.interior==='full');
    assert.ok(hall);
    await r.district(hall.district);
    await frame(r,2);
    const entrance=r.city.doors.find(b=>b.id===hall.id);
    assert.ok(entrance?.door);
    await r.action('city',{op:'city',action:'enter',building:hall.id});
    assert.equal(r.city.building,hall.id);
    const scene=await frame(r,2);
    assert.ok(scene.hooks.includes(entrance.landmarkModel+'.i.main'));
    record('shots/'+city.id+'-hall.png',await p.screenshot());
    await r.action('city',{op:'city',action:'exit'});
    await frame(r,2);
  }
  await clear(r);
});
