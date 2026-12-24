import {test} from 'node:test';
import assert from 'node:assert/strict';
import {library} from '../../src/world/library.ts';
import {here,observe,resolve} from '../../src/world/simulation.ts';
import {navigation} from '../../src/world/space.ts';
import {reg,run,start} from '../fixtures/v2-world.ts';
import {gateOut} from '../fixtures/v2-civic.ts';
import {record,travel} from '../fixtures/v2-browser.ts';

test('#510 · 1366 正常视宽和八城出发的 100 块野地，入口到首个坡顶净跨至少四屏',async t=>{
  const width=1366,height=840,r=await travel(t,{width,height,three:true});
  const cities=[...reg.cities.values()];
  const first=cities[0]!;
  await r.begin(first.id);
  await gateOut(r,first.gates.find(g=>g.to==='wild')!);
  const canvas=r.page.locator('#stage[data-render=three] #world[data-art-state=ready]');
  await canvas.waitFor();
  const lens=await canvas.evaluate(async node=>{
    const path='/view.js';
    const {viewWidth,layout,scale}= (await import(path)).inspectView(node);
    return {viewWidth:Number(viewWidth),layout,scale,css:node.clientWidth};
  });
  assert.equal(lens.layout,r.snap.scene.frame.layout);
  assert.ok(lens.viewWidth>0&&Math.abs(lens.css/lens.scale-lens.viewWidth)<.001);
  // 延用 world-scale 的入口至 peak 主路测法。记录实际获准的行走路径，
  // 不把探屋、登塔、支路或退回路程计入净跨。
  const rows=[];
  for(let i=0;i<100;i++){
    const seed='北坡实距/'+i;
    const city=cities[i%cities.length]!;
    const gates=city.gates.filter(g=>g.to==='wild');
    const gate=gates[Math.floor(i/cities.length)%gates.length]!;
    const s=start(city.id,{},seed);
    if(s.v2.where.district!==gate.district)run(s,{op:'move',to:gate.district});
    run(s,{op:'city',action:'cross',gate:gate.id});
    assert.equal(s.v2.where.zone,'wild');
    if(!s.v2.pack.lamp.lit)run(s,{op:'light',on:true});
    const view=()=>observe(s,library),entry=view().frame,steps=[entry.foot];
    const space=here(s).space,main=space.semantic!.main;
    const route=main.slice(1,-1);
    assert.ok(route.length && main[0]===view().space.deck?.id);
    for(const deck of route){
      const edge=view().space.connections.find(x=>x.toDeck===deck);
      assert.ok(edge,seed+' 缺少通往 '+deck+' 的路径');
      const result=resolve(s,{type:'walk',to:edge.to},library);
      assert.ok(result.turn?.scenePath?.length,seed+' '+deck+' '+result.reason);
      assert.equal(view().space.deck?.id,deck);
      assert.equal(view().frame.layout,entry.layout);
      steps.push(...result.turn.scenePath);
    }
    const span=(axis:'x'|'z')=>{
      const a=space.decks.find(d=>d.id===main[0])!,b=space.decks.find(d=>d.id===route.at(-1))!;
      const radius=axis==='x'?'halfWidth':'halfDepth';
      return Math.max(0,Math.abs(a[axis]-b[axis])-a[radius]!-b[radius]!);
    };
    const x=span('x'),z=span('z'),net=Math.max(x,z),screens=net/lens.viewWidth;
    rows.push({seed,city:city.id,gate:gate.id,layout:entry.layout,x,z,net,screens,steps:steps.length-1,
      navigable:navigation(here(s).space)!.size,route});
  }
  const screens=rows.map(x=>x.screens),short=rows.filter(x=>x.screens<4);
  const summary={width,height,lens,worlds:rows.length,cities:new Set(rows.map(x=>x.city)).size,
    minNet:Math.min(...rows.map(x=>x.net)),min:Math.min(...screens),max:Math.max(...screens),
    average:screens.reduce((a,b)=>a+b,0)/rows.length,short:short.length};
  console.log('WILD '+JSON.stringify(summary));
  record('logs/scale-1366.json',JSON.stringify({...summary,rows},null,2)+'\n');
  assert.equal(summary.cities,cities.length);
  assert.equal(new Set(rows.map(x=>x.layout)).size,rows.length);
  assert.deepEqual(short,[]);
});
