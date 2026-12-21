import {checkStep,inspect} from './fixtures/world-space.ts';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { occupied, footprint } from '../src/furniture.ts';
import { create } from '../src/world/simulation.ts';
import { library } from '../src/world/library.ts';
import { hasLayout, routesFrom } from '../src/world/scene.ts';
import { prepareDestination } from '../src/world/scene-transition.ts';
import { landingAt, sectionFits, validSpace } from '../src/world/scene-space.ts';
import { atDeck, cell, position, walk, type Deck, type Point } from '../src/world/space.ts';

test('一百张完整地图逐门往返。每处入口、家具正面、人物、设备与梯级都能走到并且不穿模',()=>{
  let levels=0,halls=0,stairs=0,gates=0,faces=0,steps=0,sites=0,fallback=0;
  const topologies=new Set<string>();
  for(let i=0;i<100;i++) {
    const seed='验楼-'+i,s=create(seed,library),{map}=s;
    for (const site of Object.values(map.sites)) if (!hasLayout(map,site.id)) {
      assert.equal(site.kind,'wild');assert.equal(site.space.decks.length,0);
      const via=routesFrom(map,site.id).find(e=>e.route.kind!=='street');
      if (via) assert.ok(prepareDestination(s,library,seed,site.id,via.route.id),seed+' '+site.id);
    }
    for(const site of Object.values(map.sites)) {
      sites++;
      const space=site.space;
      const solids=new Set<string>();
      assert.ok(validSpace(space) && sectionFits(map,site.id),seed+' '+site.id);
      inspect(space,seed);
      for (const d of space.decks) {
        levels++;fallback+=Number(d.layout.fallback);
        for(const item of d.layout.items) for(const [x,z] of occupied(item)) solids.add(position(cell(d,x,z)));
        for(const m of d.marks??[]) solids.add(position(m));
      }
      for (const l of space.links) {
        if (l.way==='up'||l.way==='down') stairs++;
        else halls++;
      }
      const reach=(destination:Point)=>{
        const key=position(destination);
        if (position(space.foot)===key) return;
        let prev=space.foot;
        const path=walk(space,key,true);
        assert.ok(path,'不可达 '+site.id+' / '+key);
        for(const p of path) {
          steps++;
          checkStep(p,prev,space.links);
          assert.ok(Math.abs(p.y-prev.y)<=1);
          assert.ok(!solids.has(p.key));
          prev=p;
        }
        assert.equal(position(space.foot),key);
      };
      // 双桥和回环允许从任意一端进入。每条连接都要实走去回，每块楼面只展开一次。
      const visited=new Set<string>(),crossed=new Set<typeof space.links[number]>();
      const visit=(d:Deck)=>{
        visited.add(d.id);
        const start=space.foot;
        assert.equal(d.id,atDeck(space)?.id);
        for (const m of d.marks??[]) {reach(m.front);faces++;}
        for (const item of d.layout.items) {reach(cell(d,...footprint(item).front));faces++;}
        for (const l of space.links) {
          if(crossed.has(l)||l.from!==d.id&&l.to!==d.id) continue;
          crossed.add(l);
          const forward=l.from===d.id,next=forward?l.to:l.from;
          const path=forward?l.path:[...l.path].reverse();
          reach(path[0]!);
          reach(path.at(-1)!);
          assert.equal(atDeck(space)?.id,next);
          if(!visited.has(next)) visit(space.decks.find(c=>c.id===next)!);
          reach(path.at(-1)!);
          reach(path[0]!);
          assert.equal(d.id,atDeck(space)?.id);
        }
        reach(start);
      };
      const start=space.foot;
      visit(space.decks[0]!);
      assert.equal(crossed.size,space.links.length);
      assert.deepEqual(visited,new Set(space.decks.map(d=>d.id)));
      assert.equal(space.seen.length,space.decks.length);
      const doors=new Set<string>();
      for(const {route,from} of routesFrom(map,site.id)) {
        const door=landingAt(map,route,from)!.foot,key=position(door);
        assert.ok(!doors.has(key));doors.add(key);
        assert.ok(!space.links.some(l=>l.from==='entry' && position(l.path[0]!)===key));
        reach(door);reach(start);
        gates++;
      }
      assert.deepEqual(space.foot,start);
      if (space.links.length) topologies.add(space.links.map(l=>l.from+' '+l.way+' '+l.side).join('/'));
    }
  }
  console.log('100 种子实走',JSON.stringify({sites,levels,halls,stairs,gates,faces,steps,shapes:topologies.size,fallback}));
  assert.ok(faces>1000 && stairs>=200 && halls>=100 && topologies.size>30);
  assert.equal(fallback,0);
});
