import assert from 'node:assert/strict';
import {create,here,observe,resolve,type State} from '../../src/world/simulation.ts';
import {sceneOf} from '../../src/world/scene.ts';
import {buildWilderness,type WildLayout} from '../../src/world/wild-layout.ts';
import type {Space} from '../../src/world/space.ts';
import type {Library} from '../../src/world/library.ts';

// 录像端不向页面公开远景拓扑。用相同种子和入境动作在 Node 侧复原语义路线。
export function fieldRoute(seed:string,kit:Library,layout:string){
  const s=create(seed,kit);
  if(!s.on)assert.ok(resolve(s,{type:'lamp'},kit).turn);
  const gate=observe(s,kit).exits.find(e=>e.kind==='boundary')!;
  assert.ok(resolve(s,gate.action,kit).turn);
  assert.equal(observe(s,kit).frame.layout,layout);
  const semantic=here(s).space.semantic;
  assert.ok(semantic);
  return {...semantic,loop:fieldLoop(here(s).space)};
}

// 上山走语义主路，下山优先经过支桥。按有向支路端点反走，保留坡顶与山巅之间的升降。
export function fieldLoop(space:Space){
  const {main,bridges}=space.semantic!;
  const returns:string[][]=[];
  for(const edge of space.links){
    const start=main.indexOf(edge.from);
    if(start<0||main.includes(edge.to)||edge.to==='hut')continue;
    const spur=[edge.to];
    while(!main.includes(spur.at(-1)!)){
      const next=space.links.find(l=>l.from===spur.at(-1));
      assert.ok(next&&!spur.includes(next.to),'野地支路未回接');
      spur.push(next.to);
    }
    const end=main.indexOf(spur.pop()!);
    if(end>start&&end<main.length-1)
      returns.push([...main.slice(end,-1).reverse(),...spur.reverse(),...main.slice(0,start+1).reverse()]);
  }
  const path=returns.find(row=>bridges.some(b=>!main.includes(b.node)&&row.includes(b.node)))??returns[0];
  assert.ok(path,'野地未找到回环');
  return [...main,...path];
}

// 旧档仍有固定的双层溪桥和 10 格踏高，单独走版本分派，避免把它们当成新生态的模板。
export function restoreCreek(s:State,kit:Library){
  const site=here(s),scene=sceneOf(s.map,s.at),layout=scene.layout as WildLayout;
  layout.generatorVersion=3;
  delete layout.semantic;
  assert.ok(buildWilderness({s,kit,scene,layout,sites:[site]}));
  assert.equal(site.space.semantic,undefined);
}
