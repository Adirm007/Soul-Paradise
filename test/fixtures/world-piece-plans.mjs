// 只选正式入口能走到的姿势和房间。候选不作为实拍，world-sites 提交后逐个查具名根或输入。
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {library} from '../../src/world/library.ts';
import {create,observe,resolve} from '../../src/world/simulation.ts';
import {sceneRef} from '../../src/world/scene.ts';
import {environmentFor,sides,sizeOf,stableCode} from '../../web/world/scene-assets/layout.js';

const [oldReport,out]=process.argv.slice(2);
assert.ok(oldReport&&out,'需给出原实景报告和新补录计划路径');
const routes=[];
const source=JSON.parse(readFileSync(oldReport,'utf8'));
for(const key of ['TRE_04A_3','TRE_03A_4']) {
  const prior=source.costs.find(c=>c.sites.some(m=>m.inputs?.includes(key)));
  assert.ok(prior,key);
  const {seed,layout,section,deck,route:actions}=prior;
  routes.push({seed,layout,section,deck,actions,way:'岸坡复走',confirmPieces:[key]});
}

function walk(seed){
  const state=create(seed,library),actions=[];
  function move(action) {
    const a={...action,at:sceneRef(state)};
    if(!resolve(state,a,library).turn) return false;
    actions.push(a);
    return true;
  }
  const look=()=>observe(state,library);
  const go=way=>{
    const c=look().space.connections.find(c=>c.way===way);
    return c && move({type:'walk',to:c.to});
  };
  function keep(way,confirmPieces) {
    const v=look(),{section,layout}=v.frame;
    assert.ok(v.here.lit&&v.space.deck);
    routes.push({seed,way,layout,section,deck:v.space.deck.id,actions:[...actions],confirmPieces});
  }
  return {move,look,go,keep};
}

const floor=walk('雨堂复步/1');
assert.ok(floor.go('down') && floor.move({type:'use',id:'prism'}));
floor.keep('落地光晶',['LIT_04_3']);
const hook=walk('烟雨踏勘-8');
assert.ok(hook.go('down') && hook.move({type:'lamp'}) && hook.move({type:'lid',open:true}));
const {space,here}=hook.look();
assert.ok(hook.move({type:'store',id:'chest',item:'resin'}));
assert.ok(hook.move({type:'kindle',from:here.id,zone:space.deck.id,id:'chest',item:'resin'}));
hook.keep('箱外树脂',['LIT_05_3']);

const wanted=new Set(['STR_06_2','WAL_02A_3','WAL_05A_3','WAL_06A_3',
  'WAL_06C_4','WAL_06C_5','WAL_08C_4','WAL_08C_5','WAL_02C_3','WAL_13C_3']);
for(let n=0;n<80&&wanted.size;n++) {
  const path=walk('雨堂复步/'+n),entry=path.look();
  if(wanted.has('STR_06_2') && environmentFor(entry).houses.some(h=>
      h.near && h.door && h.seed%4===1 && h.width/2+Math.abs(h.shift)>.92)) {
    assert.ok(path.move({type:'lamp'}));
    path.keep('沿街招牌',['STR_06_2']);
    wanted.delete('STR_06_2');
  } else if(!path.move({type:'lamp'})) continue;
  const door=entry.exits.find(e=>e.kind==='door');
  if(!door||!path.move(door.action)) continue;
  const front=path.look(),way=front.roomWays.find(d=>sides.includes(d));
  if(!way||!path.move({type:'annex',from:front.here.id,zone:front.space.deck.id,
    idea:{name:'铁具库',style:'stone',way}})||!path.go(way)) continue;
  const view=path.look(),env=environmentFor(view),d=view.space.deck;
  if(!d||d.style!=='stone'||env.components.roomHeight>4) continue;
  const family=view.ground==='clay'?['02','12','13']:view.ground==='forest'?['06','08','09']:['05','09','10'];
  const found=new Set();
  for(const [i,side] of sides.entries()) {
    const id='WAL_'+family[(stableCode(view.frame.scene+'/stone')+i)%3];
    const windows=env.windows.filter(w=>w.deck===d.id&&w.side===side);
    if(windows.length) {
      found.add(id+'C_4');found.add(id+'C_5');
      if(sizeOf(d,side)[0]===7 && windows.some(w=>Math.abs(w.offset)===2)) found.add(id+'A_3');
    }
    if(sides[(i+2)%4]===way) found.add(id+'C_3');
  }
  const matches=[...found].filter(k=>wanted.has(k));
  if(matches.length) {
    path.keep('添石室',matches);
    for(const k of matches) wanted.delete(k);
  }
}
assert.deepEqual([...wanted],[]);
writeFileSync(out,JSON.stringify(routes,null,2)+'\n',{flag:'wx'});
for(const r of routes) console.log(r.seed,r.way,r.confirmPieces.join(' '));
