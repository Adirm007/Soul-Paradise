import assert from 'node:assert/strict';
import { library } from '../../src/world/library.ts';
import { create } from '../../src/world/simulation.ts';
import { validDeck } from '../../src/world/space.ts';
import { hasLayout, routesFrom } from '../../src/world/scene.ts';
import { prepareDestination } from '../../src/world/scene-transition.ts';
import { sectionFits, validSpace } from '../../src/world/scene-space.ts';

const count=Number(process.argv[2]??1500),prefix=process.argv[3]??'额外街面:';
assert.ok(Number.isSafeInteger(count)&&count>0,'请输入正整数地图数量。');
let sites=0,floors=0,fallbacks=0,withClue=0,wilderness=0;
const ways=new Set<string>(),parts=new Set<string>();
for (let i=0;i<count;i++) {
  const seed=prefix+i;
  const s=create(seed,library),{map}=s;
  const adjacent=map.sites[map.start]!.exits.map(id=>map.sites[id]!).filter(s=>s.kind==='room');
  const lodging=adjacent.find(s=>s.space.links.length);
  if (lodging) {
    // 先装配的可能是二层侧廊。入口直达的第一间上房才保证有记号。
    const link=lodging.space.links.find(l=>l.from==='entry' && l.way==='up')!;
    assert.ok(link,seed);
    const room=lodging.space.decks.find(d=>d.id===link.to)!;
    const clue=room.clues?.[0];
    assert.ok(clue && clue.leads===link.from && room.layout.items.some(p=>p.id===clue.on),seed);
    withClue++;
    for(const {from,to,way} of lodging.space.links) {
      const next=lodging.space.decks.find(d=>d.id===to)!;
      for (const clue of next.clues??[]) {
        assert.ok(clue.leads===from && next.layout.items.some(p=>p.id===clue.on),seed);
        ways.add(way);parts.add(clue.on);
      }
    }
  }
  for (const site of Object.values(map.sites)) {
    sites++;
    if (!hasLayout(map,site.id)) {
      assert.equal(site.kind,'wild');
      const via=routesFrom(map,site.id).find(({route})=>route.kind!=='street')!;
      if (!via) continue; // 由该场景的边界区段负责装配。
      assert.ok(prepareDestination(s,library,seed,site.id,via.route.id),seed+' '+site.id);
      wilderness++;
    }
  }
  for (const site of Object.values(map.sites)) {
    assert.ok(hasLayout(map,site.id) && validSpace(site.space) && sectionFits(map,site.id),seed+' '+site.id);
    for (const deck of site.space.decks) {
      floors++;
      assert.ok(validDeck(site.space,deck),JSON.stringify({seed,site:site.id,deck:deck.id}));
      if (deck.layout.fallback) fallbacks++;
    }
  }
}
console.log({prefix,count,sites,floors,wilderness,fallbacks,withClue,directions:ways.size,targets:parts.size});
assert.equal(fallbacks,0);
assert.equal(withClue,count);
