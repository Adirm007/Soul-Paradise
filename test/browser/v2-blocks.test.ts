import assert from 'node:assert/strict';
import {test} from 'node:test';
import {reg} from '../fixtures/v2-world.ts';
import {travel,record} from '../fixtures/v2-browser.ts';
import {quality,frame,clear} from '../fixtures/v2-render.ts';
import {observeCity,readArt} from '../fixtures/v2-observer.mjs';

// 每一条街都从游戏界面按真实门牌行走，实际渲染跟随镜头与俯瞰，逐块比对场景树和资源。
for(const city of reg.cities.values())test('分块全巡 · '+city.id,async t=>{
  const r=await travel(t,{three:true}),p=r.page;
  await p.evaluate(observeCity);
  await r.begin(city.id);
  await quality(p,'standard');
  const costs:Awaited<ReturnType<typeof frame>>['row'][]=[];
  const over:string[]=[],children=new Set<string>(),visited=new Set<string>();
  for(const block of city.districts) {
    if(!r.city.cableRunning&&block.adj.length===1&&block.verticalLinks?.some(e=>e.kind==='cable'&&e.to===block.adj[0])) {
      for(let n=0;!r.city.cableRunning&&n<12;n++)await r.wait(120);
      assert.ok(r.city.cableRunning,'索桥应在开放时段乘缆车抵达');
    }
    if(r.city.district!==block.id)await r.district(block.id);
    assert.ok(!visited.has(block.id));
    visited.add(block.id);
    const street=await frame(r,2,over);
    for(const hook of r.city.children) {
      assert.ok(street.hooks.includes(hook.landmarkModel),block.id+' '+hook.landmarkModel);
      children.add(hook.landmarkModel);
    }
    assert.ok(street.hooks.includes(r.city.landmarkModel),r.city.landmarkModel);
    await p.locator('#survey').click();
    const survey=await frame(r,1,over);
    assert.deepEqual(survey.hooks,street.hooks);
    costs.push(street.row,survey.row);
    if(r.city.span)assert.deepEqual(street.hooks.filter(h=>h.includes('.nine_bridges.')),['mdl.blackwell.nine_bridges.span'+r.city.span]);
  }
  if(city.id==='alden')for(const way of ['north','south','east','west'])assert.ok(children.has('mdl.alden.iron_gates.'+way));
  if(city.id==='blackwell')for(let i=1;i<=9;i++)assert.ok(children.has('mdl.blackwell.nine_bridges.span'+i));
  if(city.id==='yoimi')for(const item of ['track','car'])assert.ok(children.has('mdl.yoimi.tram_line.'+item));
  await clear(r);
  console.log('CENSUS '+JSON.stringify({city:city.id,blocks:visited.size,children:[...children],
    max:[2,1].map(lod=>Math.max(...costs.filter(row=>row.lod===lod).map(row=>row.calls))),over}));
  assert.deepEqual(over,[]);
  record('logs/draw-'+city.id+'.json',JSON.stringify(costs,null,2)+'\n');
});

test('连续行走 · 宵见电车沿坡轨运行，过街同时可见两块，落脚只留一块',async t=>{
  const r=await travel(t,{three:true,motion:true}),p=r.page;
  await p.evaluate(observeCity);
  await r.begin('yoimi');
  await quality(p,'standard');
  await frame(r,2);
  await r.action('city',{op:'city',action:'go',district:'yoimi.d.tram_terminus'});
  const {art,hooks,cost}=await frame(r,2);
  assert.ok(hooks.includes('mdl.yoimi.tram_line.car'));
  assert.equal(art.maxBlocks,2);
  assert.equal(cost.blocks,1);
  assert.ok(cost.continuous&&r.city.tramRunning);
  const tram=async()=> (await p.evaluate(readArt)).moves.find((g:{name:string})=>g.name==='tram');
  const a=await tram();
  assert.ok(a);
  await p.waitForFunction(x=>(window as unknown as {readArt:()=>{moves:{name:string;position:number[]}[]}}).readArt()
    .moves.some(g=>g.name==='tram'&&Math.abs(g.position[0]!-x)>.02),a.position[0] as number);
  const b=await tram();
  assert.notEqual(a.position[1],b.position[1]);
  assert.equal(a.position[2],b.position[2]);
  assert.deepEqual(a.quaternion,b.quaternion);
  console.log('TRAM '+JSON.stringify({a,b,maxBlocks:art.maxBlocks,rest:cost.blocks}));
  await clear(r);
});
