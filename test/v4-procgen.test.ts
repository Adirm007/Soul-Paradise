import assert from 'node:assert/strict';
import {test} from 'node:test';
import {generateWildV4} from '../src/world/procgen/wild-v4.ts';
import {chooseLayout,districtPrint,nearEntrance,similarity,streetCycle,streetOrdinal,type Signature} from '../src/world/procgen/dedupe.ts';
import {generateSettlement,withSettlements} from '../src/world/cities/settlement.ts';
import type {DistrictLayout,Lot,V3} from '../src/world/space3d/types.ts';
import {position,spatial,walk} from '../src/world/space.ts';
import {validSpace} from '../src/world/scene-space.ts';
import {fieldLoop} from './fixtures/wild-route.ts';
import {compileCity} from '../src/world/space3d/compile.ts';
import type {Ledger,Atlas} from '../src/world/cities/types.ts';
import {reg} from './fixtures/v2-world.ts';
import {route,measure} from './fixtures/road-clearance.mjs';

function distinct(items:Signature[]){
  assert.equal(new Set(items.map(f=>f.macroHash)).size,items.length);
  assert.equal(new Set(items.map(f=>f.routeSentence)).size,items.length);
  for(const [i,a] of items.entries()) for(let j=0;j<i;j++)
    assert.ok(similarity(a,items[j]!)<.92,[i,j].join('/'));
}

test('八生态按语义路线逐段往返，标高、支路、远景、桥和熄灯后的可见范围随现场变化',()=>{
  const signatures:Signature[]=[];
  for(const biome of ['forest','clay','slate','ice','reef','fen','ruin','ridge'] as const){
    for(let serial=0;serial<4;serial++){
      const {space,semantic:m,fingerprint}=generateWildV4('scene-'+serial,biome,'forest',{serial});
      signatures.push(fingerprint);
      assert.ok(validSpace(space));
      assert.equal(new Set(m.views).size,3);
      assert.ok(m.bridges.length&&m.bridges.every(b=>space.links.some(l=>l.to===b.node&&l.curve?.over===b.over)));
      assert.ok(space.links.length>=space.decks.length);
      assert.equal(spatial(space,false).links.length,0);
      assert.ok(m.span>=4*27.2);
      for(const id of [...m.main.slice(1),...m.main.slice(0,-1).reverse()]){
        const edge=spatial(space,true).connections.find(c=>c.toDeck===id);
        assert.ok(edge);
        assert.ok(walk(space,edge.to,true));
        assert.equal(spatial(space,true).deck?.id,id);
      }
      const loop=fieldLoop(space);
      assert.ok(m.bridges.some(b=>loop.slice(m.main.length).includes(b.node)));
      for(const id of loop.slice(1)){
        const edge=spatial(space,true).connections.find(c=>c.toDeck===id);
        assert.ok(edge);
        assert.ok(walk(space,edge.to,true));
      }
      const bridge=space.links.find(l=>l.to===m.bridges[0]!.node&&l.curve?.over)!;
      for(const id of m.main.slice(1,m.main.indexOf(bridge.from)+1)){
        const edge=spatial(space,true).connections.find(c=>c.toDeck===id)!;
        assert.ok(walk(space,edge.to,true));
      }
      const tile=bridge.path[Math.floor(bridge.path.length/2)]!;
      assert.ok(walk(space,position(tile),true));
      assert.equal(space.foot.y,tile.y);
      assert.equal(spatial(space,false).transit,null);
    }
  }
  distinct(signatures);
});

// 地形与街墙是生成聚落的附加字段，旧存档和预装主城不必提供。
function checkStreetWalls(d:DistrictLayout){
  const walls=new Map<string,Lot[]>();
  for(const lot of d.lots){
    const key=(lot as Lot & {streetWall?:string}).streetWall;
    if(!key)continue;
    if(!walls.has(key))walls.set(key,[]);
    walls.get(key)!.push(lot);
  }
  assert.ok(walls.size>=2,d.id+' 至少两段街墙');
  for(const [key,lots] of walls){
    const label=d.id+' / '+key;
    assert.ok(lots.length>=3,label+' 每段至少三栋');
    const yaw=lots[0]!.yaw,s=Math.sin(yaw),c=Math.cos(yaw);
    // 沿街向和进深向分别投影。避免把异向、隔街或相距过远的楼算作同一段。
    const spans=lots.map(lot=>{
      assert.ok(Math.cos(lot.yaw-yaw)>=Math.cos(Math.PI/18),label+' 门面不同向');
      const along=lot.footprint.map(p=>p.x*c-p.z*s);
      const depth=lot.footprint.map(p=>p.x*s+p.z*c);
      return {lo:Math.min(...along),hi:Math.max(...along),back:Math.min(...depth),front:Math.max(...depth)};
    }).sort((a,b)=>a.lo-b.lo);
    for(let i=1;i<spans.length;i++){
      const prev=spans[i-1]!,next=spans[i]!;
      assert.ok(next.lo-prev.hi<=1.2+1e-6,label+' 山墙间距超过 1.2 m');
      assert.ok(Math.max(prev.back,next.back)<Math.min(prev.front,next.front),label+' 街墙错开');
    }
  }
}

test('百个聚落覆盖 16 地貌、12 种旅舍，台面数量有变化，每片至少两段街墙，大小街网的结构和路线均不重复',()=>{
  const cultures=[...reg.settlementTemplates.values()];
  const counts=new Set<number>();
  const forms=new Set(),inns=new Set(),signatures:Signature[]=[];
  for(let i=0;i<100;i++){
    const city=cultures[Math.floor(i/4)%8]!.cultureCityId!;
    const record=generateSettlement(reg,{city,seed:'survey-'+i,origin:'field.'+i,serial:i,
      scale:['outpost','camp','town','small_city'][i%4]!,layout:['straight','cross','ring','canal','slope','viaduct'][i%6]!});
    assert.equal(record.lotVersion,2);
    const town=record.blueprint as typeof record.blueprint & {signature:Signature;landform:string;innTopology:string};
    assert.ok(town.signature&&town.landform&&town.innTopology);
    signatures.push(town.signature!);
    forms.add(town.landform);inns.add(town.innTopology);
    const layout=record.layoutV4!;
    const paths=layout.roads.map(c=>route(c,undefined));
    for(const d of Object.values(layout.districts)){
      paths.push(...d.connections.map(c=>route(c,d.origin)));
      const {terrain} = d as DistrictLayout & {terrain:{centres:V3[]}};
      assert.ok(d.bands.length>1,d.id);
      assert.equal(d.surfaces.length,terrain.centres.length,d.id);
      assert.ok(d.surfaces.length>=3&&d.surfaces.length<=24,d.id+' 台面数量');
      counts.add(d.surfaces.length);
      assert.ok(d.lots.length>=14&&d.lots.length<=24,d.id+' 栋数 '+d.lots.length);
      checkStreetWalls(d);
      assert.ok(d.connections.length>=d.surfaces.length);
    }
    for(const [j,a] of paths.entries())for(const b of paths.slice(0,j)){
      const issue=measure(a,b);
      assert.ok(!issue||issue==='overpass',`survey-${i} ${issue} ${a.id} / ${b.id}`);
    }
  }
  assert.equal(forms.size,16);
  assert.ok(counts.size>1,'各地貌不能共用固定数量的台面');
  assert.equal(inns.size,12);
  distinct(signatures);
});

test('聚落主街按序轮换，换向、镜像、错序和异名不能掩盖相同的台面',()=>{
  const axes:[V3,V3][]=[
    [{x:-13,y:2,z:2},{x:10,y:2,z:2}],
    [{x:15,y:0,z:6},{x:21,y:0,z:19}],
    [{x:-2,y:-2,z:8},{x:7,y:-2,z:21}]
  ];
  function signature(name:string,lines:[V3,V3][]):Signature{
    return {macroHash:name,turning:[],doorHist:[],bandDiffs:[],routeSentence:name,
      settlement:{form:'L04',districts:[districtPrint(name,lines)]}};
  }
  const a=signature('甲',axes);
  const f=({x,y,z}:V3)=>({x:z+11,y:y+6,z:x-17});
  const b=signature('乙',axes.map(([p,q]):[V3,V3]=>[f(q),f(p)]).reverse());
  const c=signature('丙',[axes[0]!,axes[1]!,[{x:5,y:1,z:-13},{x:-8,y:1,z:-11}]]);
  assert.ok(nearEntrance(a,b));
  assert.equal(similarity(a,b),1);
  assert.ok(!nearEntrance(a,c));
  assert.equal(chooseLayout([a],i=>({fingerprint:i?c:b})).fingerprint,c);
  assert.deepEqual(streetCycle('L04',['甲','乙','丙','丁'],0,[a,b,c]),['丁','甲','乙']);
});

test('跨轮更换首街时仍完整遍历一轮，边界两侧不相同',()=>{
  assert.deepEqual(['谷风-A','谷风-B','海盆/2','北关3','未命名'].map(s=>streetOrdinal(s,7)),[0,1,2,3,7]);
  for(const plans of [['甲','乙','丙','丁'],['甲','乙','丙','丁','戊','己']]){
    let prev;
    for(let start=-plans.length;start<2304;start+=plans.length){
      const batch=plans.map((_,i)=>streetCycle('测试',plans,start+i,[])[0]!);
      assert.notEqual(batch[0],prev);
      assert.equal(new Set(batch).size,plans.length);
      prev=batch.at(-1);
    }
  }
});

test('十六地貌连续序号有独立主街、可达街区和唯一市集，旧档直接还原',()=>{
  for(let i=1;i<=16;i++){
    const landform='L'+String(i).padStart(2,'0');
    const count=['L04','L08','L15'].includes(landform)?6:4;
    const prints:Signature[]=[];
    for(let serial=0;serial<8;serial++){
      const options={city:'alden',seed:'terraces-'+landform+'-'+serial,origin:'test.street',serial,landform,
        scale:['L03','L07','L13'].includes(landform)?'town':'outpost'};
      const rec=generateSettlement(reg,options),town=rec.blueprint as Atlas & {signature:Signature};
      const f=town.signature;
      assert.equal(f.settlement?.form,landform);
      const inCycle=prints.slice(Math.floor(serial/count)*count);
      if(serial)assert.notEqual(f.settlement!.districts[0]!.skeleton,prints.at(-1)!.settlement!.districts[0]!.skeleton);
      for(const other of inCycle){
        assert.notEqual(f.settlement!.districts[0]!.skeleton,other.settlement!.districts[0]!.skeleton,landform);
        assert.ok(!nearEntrance(f,other),landform+' 台面过近');
      }
      prints.push(f);
      const layout=rec.layoutV4!;
      compileCity(town,layout);
      for(const d of Object.values(layout.districts)){
        assert.equal(d.surfaces.filter(s=>s.kind==='plaza').length,1);
        assert.ok(d.lots.length>=14&&d.lots.length<=24);
        checkStreetWalls(d);
      }
      if(serial===0&&i===4){
        assert.deepEqual(generateSettlement(reg,options),rec);
        const old=structuredClone(rec);
        const saved=old.blueprint as Atlas & {signature:Signature};
        delete saved.signature.settlement;
        old.fingerprint=JSON.stringify(saved.signature);
        delete saved.layoutV4;
        const ledger={settlements:{byId:{[saved.id]:old}}} as Ledger;
        const before=structuredClone(ledger);
        assert.deepEqual((withSettlements(ledger,reg).cities.get(saved.id) as Atlas).layoutV4,layout);
        assert.deepEqual(ledger,before);
      }
    }
  }
});
