import assert from 'node:assert/strict';
import {test} from 'node:test';
import {travel,record,type Route} from '../fixtures/v2-browser.ts';
import {deed,gateOut,install} from '../fixtures/v2-civic.ts';
import {reg} from '../fixtures/v2-world.ts';
import {observeCity,readArt,slotVertices} from '../fixtures/v2-observer.mjs';
import {quality,frame,clear} from '../fixtures/v2-render.ts';

async function redraw(r:Route,previous:number){
  await r.page.waitForFunction(n=>(window as unknown as {readArt:()=>{mounted:number}}).readArt().mounted>n,previous);
  return frame(r,2);
}

test('同一广场按当地时间走过晨、昼、昏、夜，乘灰轨换城后旧街区全部卸载',async t=>{
  const r=await travel(t,{three:true,width:1600,height:960,scale:1.25}),p=r.page;
  await p.evaluate(observeCity);
  await r.begin('alden');
  await quality(p,'standard');
  const settings=new Set<string>();
  let rendered=await frame(r,2);
  for(const [phase,minutes,hour] of [['dawn',[],7],['noon',[240],11],['dusk',[240,90],16.5],['cityNight',[180],19.5]] as const){
    for(const delta of minutes){
      const previous=rendered.art.mounted;
      await r.wait(delta);
      rendered=await redraw(r,previous);
    }
    assert.equal(r.city.localHour,hour);
    assert.equal(rendered.row.light,'alden.'+phase);
    assert.equal(rendered.art.lighting.length,2);
    settings.add(JSON.stringify(rendered.art.lighting));
    console.log('LIGHT '+JSON.stringify({phase,hour,lamps:rendered.art.lighting}));
    record('shots/alden-'+phase+'.png',await p.screenshot());
  }
  assert.equal(settings.size,4);
  const from='alden.b.rail_station',to='mornhall.b.central_station';
  await r.address(from);
  const old=await frame(r,2);
  assert.ok(old.hooks.some(h=>h.includes('.alden.')));
  // 车票在时刻表对应的那一行买，班次、时刻和票价都写在行里。
  const board=r.snap.s2View;
  assert.ok('transport' in board);
  const table=board.transport.timetable,ride=table.findIndex(x=>x.line==='line.greyrail.main'&&x.from.at===from&&x.to.at===to);
  assert.ok(ride>=0,'时刻表没有开往'+to+'的班次');
  const row=(await r.chapter('travel')).locator('.train-row').nth(ride),shown=await row.innerText();
  assert.ok(shown.includes(table[ride]!.leave)&&shown.includes(table[ride]!.arrive),shown);
  const ticket=await r.commit(row.locator('[data-op=ticket]'));
  assert.deepEqual([ticket.op,ticket.line,ticket.from,ticket.to],['ticket','line.greyrail.main',from,to]);
  if(r.stat.pending.length)await r.decide(true);
  assert.equal(r.stat.where.city,'mornhall');
  const fresh=await redraw(r,old.art.mounted);
  assert.ok(fresh.hooks.every(h=>h.includes('.mornhall.')));
  assert.ok(fresh.art.closed>old.art.closed);
  assert.equal(fresh.art.created-fresh.art.closed,fresh.art.live);
  await clear(r);
});

for(const town of ['velk','kalmor','settlement'])test('房主实装家具 · '+town+' 通用书架在槽内出现，重进保持且无重复',async t=>{
  const r=await travel(t,{three:true,wealth:8_000_000}),p=r.page;
  const requests:string[]=[];
  p.on('request',req=>{if(req.url().includes('/scene-assets/cities/'))requests.push(req.url());});
  await p.evaluate(observeCity);
  const generated=town==='settlement';
  await r.begin(generated?'alden':town,'race.human',generated?'渔湾':undefined);
  assert.equal(r.city.generated,generated);
  await quality(p,'standard');
  await frame(r,2);
  const city=r.city.cityId;
  const home=generated?r.city.addresses.find(x=>x.tenure?.includes('buy'))!.id:
    reg.cities.get(city)!.properties.filter(x=>x.tenure.includes('buy')&&!x.restriction).at(-1)!.id;
  const notary=r.city.addresses.find(x=>x.facilities.includes('notary'))!.id;
  await deed(r,home,notary,true);
  const before=await frame(r,2);
  assert.equal(before.hooks.length,generated?0:1);
  const slot=r.city.room!.slots.find(x=>x.at.y===0&&!r.city.furniture.some(f=>f.slots.some(p=>p.index===x.index)))!;
  assert.ok(slot);
  const read=()=>p.evaluate(slotVertices,slot.at);
  const empty=await read();
  await install(r,home,'mod.study',slot.index);
  const after=await redraw(r,before.art.mounted),shelf=await read();
  assert.ok(shelf>empty,'槽内缺少立体书架');
  assert.ok(after.cost.triangles>before.cost.triangles);
  assert.deepEqual(after.hooks,before.hooks);
  record('shots/'+town+'-study.png',await p.screenshot());
  await r.action('city',{op:'city',action:'exit'});
  await frame(r,2);
  await r.address(home);
  const back=await frame(r,2);
  assert.equal(await read(),shelf);
  assert.equal(after.art.live,back.art.live);
  if(generated)assert.deepEqual(requests,[]);
  else assert.ok(requests.some(url=>url.endsWith('/'+city+'/index.js')));
  console.log('SHELF '+JSON.stringify({city,home,slot,empty,shelf,again:await read(),requests}));
  await clear(r);
});

test('野地多敌转镜与近看 · 所有敌我单位都有二维纹理且不挂三维人体',async t=>{
  const r=await travel(t,{three:true}),p=r.page;
  await p.evaluate(observeCity);
  await r.begin('mornhall','race.soul_doll');
  await quality(p,'standard');
  await frame(r,2);
  await gateOut(r,reg.cities.get('mornhall')!.gates.find(g=>g.to==='wild')!);
  await r.action('combat',{op:'fight'});
  const f=r.snap.s1View?.combat;
  assert.ok(f?.active);
  assert.ok(f.foes.length>=2);
  const canvas=p.locator('#stage[data-render=three] #world[data-art-state=ready]');
  for(let i=0;i<4;i++){
    await canvas.waitFor();
    const art=await p.evaluate(readArt);
    assert.deepEqual(art.bad,[]);
    assert.equal(art.live,0);
    const actors=await canvas.evaluate(async node=>{
      const path='/view.js';
      return (await import(path)).inspectView(node).actors as {id:string;role:string;isSprite:boolean}[];
    });
    assert.ok(actors.some(a=>a.role==='player')&&actors.every(a=>a.isSprite));
    for(const foe of f.foes)assert.ok(actors.some(a=>a.id===foe.id&&a.role==='foe'),JSON.stringify(actors));
    assert.ok(art.actors.length>=1+f.foes.length);
    console.log('SPRITES '+JSON.stringify({turn:i,actors:actors.map(a=>a.id)}));
    if(i===0)record('shots/wild-battle.png',await p.screenshot());
    await p.locator('#right').click();
    await p.locator('#near').click();
  }
});
