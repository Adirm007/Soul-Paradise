import assert from 'node:assert/strict';
import {extensionTiles,halfDepth,halfWidth,ports,validDeck,type Point,type Space} from '../../src/world/space.ts';

// 独立枚举每一列的所有楼面和中间踏步。旋转后的家具、门、人物交互面再按现场复核。
export function inspect(space:Space,seed:string) {
  const columns=new Map<string,number[]>();
  for (const d of space.decks) {
    assert.ok(validDeck(space,d),seed+' '+d.name);
    assert.equal(new Set(ports(space,d.id)).size,ports(space,d.id).length);
    for(let x=-halfWidth(d);x<=halfWidth(d);x++) for(let z=-halfDepth(d);z<=halfDepth(d);z++) check(d.x+x,d.y,d.z+z);
    for (const p of extensionTiles(d)) check(p.x,p.y,p.z);
  }
  for(const l of space.links) {
    const shaft=new Set<string>();
    for(const p of l.path.slice(1,-1)) {
      const key=p.x+','+p.z;
      if(l.access==='ladder' && shaft.has(key)) continue;
      if(l.access==='ladder') shaft.add(key);
      check(p.x,p.y,p.z);
    }
  }
  function check(x:number,y:number,z:number) {
    const key=x+','+z,heights=columns.get(key)??[];
    assert.ok(heights.every(v=>Math.abs(v-y)>=6),seed+' 净高 '+key+' '+y+' 与 '+heights);
    heights.push(y);columns.set(key,heights);
  }
}

// 房内仍走正交格。平台、斜跑与梯档必须是已装配通路上的相邻两点，允许反走。
export function checkStep(a:Point,b:Point,links:{path:Point[]}[]) {
  const same=(p:Point,q:Point)=>p.x===q.x && p.y===q.y && p.z===q.z;
  const dx=Math.abs(a.x-b.x),dz=Math.abs(a.z-b.z);
  if (a.y===b.y && dx+dz===1 && dx*dz===0) return;
  assert.ok(links.some(({path})=>path.some((p,i)=>i>0 &&
    (same(p,a)&&same(path[i-1]!,b)||same(p,b)&&same(path[i-1]!,a)))),JSON.stringify({a,b}));
  assert.ok(Math.hypot(dx,dz)<=1.43 && Math.abs(a.y-b.y)<=1);
}
