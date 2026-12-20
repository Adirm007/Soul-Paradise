import assert from 'node:assert/strict';
import {planRoom} from '../../src/world/annex.ts';
import {validAction} from '../../src/world/commands.ts';
import {library,validateLibrary} from '../../src/world/library.ts';
import {plan,validName} from '../../src/world/planning.ts';
import {create,observe,resolve} from '../../src/world/simulation.ts';
import {sameName} from '../../src/world/space.ts';

const count=Number(process.argv[2]??384),prefix=process.argv[3]??'门牌对照';
assert.ok(Number.isSafeInteger(count) && count>0,'请输入正整数地图数量。');
// 地名和房型故意很少。每组同时替换词根、用途和模板名，仍须保留通路与线索。
const groups=[
  [['老城','老 城'],'路口',['下午班','下 午班']],
  [['Land','ｌＡＮＤ'],'广场',['楼上A','楼上ａ']],
  [['东'],'仓库',['东仓库','东 仓库','东仓库２']],
  [['西'],'铺面',['客房','新客房','新客房 2','新 客房３']],
  [['河边（北）'],'茶座',['茶水间（外带）','茶水间 外带','茶水间·外带']],
  [['🐚'],'🐟',['☁️','☕','房间']],
  [['楼上住户服务中心专用的联络备件登记和转运'],'书铺',['楼下读者暂时寄放当季刊物和参考书籍的休息室','楼下读者暂时寄放当季刊物和参考书籍的专用库房']],
  [['冰','冰　'],'小店',['接待处']],
] as const;
const totals={sites:0,floors:0,streets:0,doors:0,proposals:0,alternatives:0};
for(let i=0;i<count;i++) {
  const seed=prefix+i,kit=structuredClone(library);
  const [stems,part,names]=groups[i%groups.length]!;
  for(const r of kit.regions) r.stems=[...stems];
  for(const p of kit.places) p.name=part;
  kit.rooms.forEach((r,j)=>r.name=names[j%names.length]!);
  validateLibrary(kit);
  const s=create(seed,kit),sites=Object.values(s.map.sites);
  assert.equal(new Set(sites.map(p=>sameName(p.name))).size,sites.length,seed);
  for(const site of sites) {
    totals.sites++;
    assert.ok(validName(site.name),seed+' '+site.name);
    const {decks}=site.space;
    assert.equal(new Set(decks.map(d=>sameName(d.name))).size,decks.length,seed+' '+site.name);
    totals.floors+=decks.length;
    for(const room of decks.slice(1)) assert.ok(validName(room.name) && Array.from(room.name).length<=18,seed);
  }
  const entry=observe(s,kit);
  for(const street of entry.exits) {
    assert.equal(plan(s,kit,{name:street.name},true).existing?.id,street.id,seed);
    totals.streets++;
  }
  const alternative=plan(s,kit,{name:'想找的地方',template:'missing'},true);
  assert.ok(alternative.action && alternative.fallback && validAction(alternative.action,kit),seed);
  assert.ok(resolve(structuredClone(s),alternative.action,kit).turn,seed);
  totals.alternatives++;
  assert.ok(resolve(s,{type:'lamp'},kit).turn);
  for(const door of entry.space.connections) {
    const into=planRoom(s,kit,{name:door.name},true).existing?.step;
    assert.equal(into?.action.to,door.to,seed);
    assert.ok(resolve(s,into!.action,kit).turn);
    const view=observe(s,kit);
    assert.equal(view.space.name,door.name,seed);
    for(const kind of view.roomKinds) {
      const way=view.roomWays.find(w=>kind.levels.includes(w==='up'||w==='down'?w:'side'));
      if(!way) continue;
      const idea={way,purpose:kind.name,name:kind.suggestion,style:kind.styles[0]};
      const result=planRoom(s,kit,idea,true,true);
      assert.ok(result.action && !result.existing,JSON.stringify({seed,idea,reason:result.reason}));
      totals.proposals++;
    }
    const back=planRoom(s,kit,{name:entry.here.name},true).existing?.step;
    assert.ok(back && resolve(s,back.action,kit).turn,seed);
    assert.equal(observe(s,kit).space.deck?.id,'entry',seed);
    totals.doors++;
  }
}
console.log({count,prefix,groups:Math.min(count,groups.length),...totals});
