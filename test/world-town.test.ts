import assert from 'node:assert/strict';
import {test} from 'node:test';
import {mkdtempSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {routeTo} from '../src/roads.ts';
import {doorMounts} from '../src/world/components.ts';
import {doorsFit} from '../src/world/doors.ts';
import {WorldGame} from './fixtures/generated.ts';
import {library} from './fixtures/generated.ts';
import {generateMap,openings,toward} from '../src/world/map.ts';
import {streetPlan} from '../src/world/town-layout.ts';
import {extend,plan,validIdea,type Idea} from '../src/world/planning.ts';
import {opposite,routesFrom,sceneOf,sceneRef} from '../src/world/scene.ts';
import {landingAt,sectionFits,sharedEdge,spaceInteractions,supportAt,validSpace,worldPoint} from '../src/world/scene-space.ts';
import {openingsFor,sceneSurfaceAt,streamFor,surfaceAt} from '../src/world/scene-surfaces.ts';
import {create,here,observe,resolve,type Action,type State} from '../src/world/simulation.ts';
import {atDeck,navigation,position,type Point} from '../src/world/space.ts';
import {knownAddresses} from '../src/world/town.ts';

test('街区四向取址在写档前后坐标相同，负向延伸和轴心也不产生负零',()=>{
  const axes=new Set<string>();
  for(let i=0;i<128;i++) {
    const {slot,along,flank}=streetPlan('城墙方位/'+i);
    axes.add(along+'/'+flank);
    for(const a of [-1,0,1]) for(const b of [-1,0,1]) {
      const point=slot(a,b);
      assert.deepEqual(point,JSON.parse(JSON.stringify(point)));
    }
  }
  assert.equal(axes.size,8);
});
import {pack,restore} from './fixtures/generated.ts';
import {journey,solo} from './fixtures/world-journey.ts';

const act=(s:State,action:Action)=>{
  const changed=resolve(s,action,library);
  assert.ok(changed.turn,JSON.stringify({seed:s.seed,action,reason:changed.reason}));
  return changed.turn;
};
const shop=(name:string):Idea=>({name,template:library.places.find(p=>p.kind==='room')!.id,
  layout:{furniture:['counter','chest','stool','basket'],rules:[]},
  zones:[{id:'upstairs',name:'楼上工作间',way:'up',access:'stairs',from:'entry',style:'timber',
    layout:{furniture:['cot','crate','cupboard'],rules:[]},clues:[{on:'crate',sign:library.signs[0]!.id,leads:'entry'}]}]});

test('更换地名与种子，城门到码头共用一个布局。门扇扫区、檐面、物件和通路在同一现场',()=>{
  const kit=structuredClone(library);
  for (const [i,p] of kit.places.entries()) {p.name='新铺面'+i;p.id='sample-'+i;}
  for (const seed of ['灰泥街坊','桥下钟声','夜间货运','北门雨棚']) {
    const map=generateMap(seed,kit),city=sceneOf(map,map.start);
    const districts=new Set(city.sections.map(id=>map.sites[id]!.district));
    for (const role of ['gate','avenue','market','bridge','quay','arcade','lane'] as const)
      assert.ok(districts.has(role),seed+' '+role);
    const streets=Object.values(map.routes).filter(r=>r.kind==='street');
    assert.ok(streets.length>=city.sections.length,'街道必须有回环');
    for (const r of streets) assert.ok(sharedEdge(map,r),seed+' '+r.id);
    for (const site of Object.values(map.sites).filter(p=>p.settled)) {
      assert.ok(sectionFits(map,site.id) && validSpace(site.space) && doorsFit(map,site.id),seed+' '+site.name);
      const cells=navigation(site.space)!;
      for (const f of spaceInteractions(site.space)) assert.equal(cells.get(position(f.front))?.deck,f.deck);
      for (const {route,from} of routesFrom(map,site.id)) {
        const portal=site.space.portals?.[route.id];
        assert.ok(portal && portal.facing===opposite[from.side]);
        if (route.kind!=='door') continue;
        const foot=portal.foot,at=sceneSurfaceAt(map,site.id,worldPoint(map,site.id,foot))!;
        assert.ok(at.headroom && !at.exposed);
        if (site.kind==='town') {
          assert.ok(at.covers.some(c=>c.kind==='eave'));
          assert.ok(at.clearance!>=2.8);
        } else {
          assert.ok(at.indoors && openingsFor(site.space,site.space.decks[0]!).length);
          assert.ok(site.space.links.some(l=>l.way==='up'));
          assert.ok(site.space.decks[0]!.halfWidth!>4);
        }
      }
    }
  }
});

test('连续沿街过市场，走下低岸再上桥，同一投影的两层分别承重和挡雨',()=>{
  const s=create('岸边的木棚',library),start=sceneRef(s),market=[];
  const bridge=Object.values(s.map.sites).find(p=>p.district==='bridge')!;
  const legs=routeTo(s.map.sites,s.at,id=>id===bridge.id,id=>s.map.sites[id]!.kind==='town')!;
  for (const id of legs) {
    const exit=observe(s,library).exits.find(e=>e.id===id)!;
    const t=s.ticks,turn=act(s,exit.action);
    assert.equal(turn.crossing?.kind,'street');
    assert.equal(sceneRef(s).layout,start.layout);
    assert.equal(s.ticks,t+exit.ticks);
    market.push(here(s).district);
  }
  assert.ok(market.includes('market'));
  const high=here(s).space,stream=streamFor(high)!;
  assert.ok(stream.bed<stream.y && stream.y<stream.crossing.y);
  const above=high.decks[0]!.extensions!;
  const points=Object.values(above).flat();
  const p=points.find(a=>surfaceAt(high,a).material==='metal' && !!supportAt(high,{...a,y:-10}))!;
  assert.ok(p);
  const q={...p,y:-10};
  assert.ok(surfaceAt(high,p).exposed);
  assert.equal(surfaceAt(high,q).cover?.kind,'bridge');
  const time=s.ticks;
  const down=observe(s,library).space.connections.find(c=>c.way==='down')!;
  act(s,{type:'walk',to:down.to});
  act(s,{type:'walk',to:position(q)});
  assert.equal(supportAt(here(s).space)?.deck,'bank');
  assert.deepEqual(observe(s,library).exits,[]);
  act(s,{type:'walk',to:observe(s,library).space.connections.find(c=>c.way==='up')!.to});
  act(s,{type:'walk',to:position(p)});
  assert.equal(s.ticks,time);
  // 雨中一路走到檐下，再从窗前回到同一门。降水是否正在发生由地区时钟单独判定。
  const door=observe(s,library).exits.find(e=>e.kind==='door')!;
  act(s,{type:'walk',to:door.gate.key});
  const shade=surfaceAt(here(s).space);
  assert.ok(!shade.exposed && !shade.indoors && shade.cover?.kind==='eave');
  act(s,{type:'lamp'});
  act(s,door.action);
  const indoor=surfaceAt(here(s).space);
  assert.ok(indoor.indoors && !indoor.exposed && indoor.windows.length);
  const window=indoor.windows[0]!;
  const atWindow=[...navigation(here(s).space)!.values()].filter(tile=>tile.deck===window.deck)
    .sort((a,b)=>Math.hypot(a.x-window.x,a.z-window.z)-Math.hypot(b.x-window.x,b.z-window.z))[0]!;
  if (position(here(s).space.foot)!==atWindow.key) act(s,{type:'walk',to:atWindow.key});
  assert.equal(surfaceAt(here(s).space).exposed,false);
  act(s,observe(s,library).exits.find(e=>e.exit===door.exit)!.action);
  assert.equal(position(here(s).space.foot),door.gate.key);
  assert.equal(surfaceAt(here(s).space).cover?.kind,'eave');
  const across=observe(s,library).exits.find(e=>s.map.sites[e.id]!.district==='quay')!;
  act(s,across.action);
  assert.equal(sceneRef(s).layout,start.layout);
  assert.equal(here(s).district,'quay');
});

test('跨段双门。未见的后门不能按名或编号猜出，两端开合、锁和回程逐门独立',()=>{
  const s=create('雨衣送到后巷',library);
  const house=Object.values(s.map.sites).find(p=>p.kind==='room' && p.exits.length===2)!;
  const doors=routesFrom(s.map,house.id);
  const [a,b]=doors;
  assert.ok(a && b);
  const name=house.name;
  assert.equal(plan(s,library,{name},true).reason,'unknown_place');
  assert.equal(plan(s,library,{name,exit:b.route.id},true).reason,'unknown_place');
  for (const id of routeTo(s.map.sites,s.at,k=>k===a.to.site,k=>s.map.sites[k]!.kind==='town')!)
    act(s,observe(s,library).exits.find(e=>e.id===id)!.action);
  assert.deepEqual(knownAddresses(s,true).filter(x=>x.id===house.id).map(x=>x.exit),[a.route.id]);
  act(s,{type:'lamp'});
  act(s,observe(s,library).exits.find(e=>e.exit===a.route.id)!.action);
  const choices=plan(s,library,{name},true).choices!;
  assert.equal(choices.length,2);
  assert.equal(new Set(choices.map(c=>c.street)).size,2);
  assert.equal(new Set(choices.map(c=>c.id)).size,1);
  for (const row of choices) assert.equal(plan(s,library,{name,exit:row.exit},true).existing?.exit,row.exit);
  assert.ok(s.map.routes[a.route.id]!.open && !s.map.routes[b.route.id]!.open);
  const back=observe(s,library).exits.find(e=>e.exit===b.route.id)!;
  const target=landingAt(s.map,b.route,b.to)!;
  s.map.routes[b.route.id]!.locked=true;
  const locked=structuredClone(s);
  assert.equal(resolve(s,back.action,library).reason,'unavailable');
  assert.deepEqual(s,locked);
  s.map.routes[b.route.id]!.locked=false;
  act(s,back.action);
  assert.equal(s.at,b.to.site);
  assert.deepEqual(here(s).space.foot,target.foot);
  assert.equal(here(s).space.facing,target.facing);
  assert.ok(s.map.routes[b.route.id]!.open);
});

test('同名提案在不同街段落地。门牌和楼上记号分开，复投与未知地址都不能扩大地图',()=>{
  const s=create('两张相同的招牌',library),home=s.at;
  const first=shop('河口 B 店'),second=shop('河口ｂ店');
  const initial=plan(s,library,first,true);
  assert.ok(initial.action && !initial.fallback);
  act(s,initial.action);
  const door=observe(s,library).exits.find(e=>e.name===first.name)!;
  const old=structuredClone(here(s).space.portals);
  const next=observe(s,library).exits.find(e=>e.kind==='street')!;
  act(s,next.action);
  assert.equal(plan(s,library,second,true).existing?.id,door.id);
  second.frontage=toward(here(s),openings(s.map,[here(s)])[0]!);
  const selected=plan(s,library,second,true);
  assert.ok(selected.action && !selected.fallback);
  act(s,selected.action);
  const current=observe(s,library).exits.find(e=>e.name===second.name)!;
  assert.notEqual(current.id,door.id);
  assert.notEqual(current.exit,door.exit);
  assert.deepEqual(s.map.sites[home]!.space.portals,old);
  const query=plan(s,library,{name:'河口b店'},true);
  assert.equal(query.reason,'ambiguous_place');
  assert.deepEqual(new Set(query.choices!.map(c=>c.exit)),new Set([door.exit,current.exit]));
  assert.equal(plan(s,library,second,true).existing?.id,current.id);
  assert.equal(plan(s,library,{name:second.name,exit:'missing'},true).reason,'unknown_place');
  assert.ok(!validIdea({...second,exit:current.exit},library));
  assert.ok(!validIdea({...second,frontage:'up'},library));
  const before=structuredClone(s);
  assert.equal(extend(s,library,selected.action).reason,'known');
  assert.deepEqual(s,before);
  for (const [i,e] of [current,door].entries()) {
    if (i) act(s,observe(s,library).exits.find(o=>o.exit===next.exit)!.action);
    if (!s.on) act(s,{type:'lamp'});
    const street=s.at;
    act(s,observe(s,library).exits.find(o=>o.exit===e.exit)!.action);
    if (!s.on) act(s,{type:'lamp'});
    act(s,{type:'walk',to:observe(s,library).space.connections.find(c=>c.way==='up')!.to});
    const room=atDeck(here(s).space)!;
    assert.ok(!room.examined);
    act(s,{type:'study',id:'crate'});
    assert.ok(atDeck(here(s).space)!.examined?.crate?.includes(e.name));
    act(s,{type:'walk',to:observe(s,library).space.connections.find(c=>c.way==='down')!.to});
    act(s,observe(s,library).exits.find(o=>o.exit===e.exit)!.action);
    assert.equal(s.at,street);
    assert.equal(position(here(s).space.foot),e.gate.key);
    assert.equal(here(s).space.facing,opposite[e.side]);
  }
});

test('门斗内新设阻挡，目标足点仍能站立也不能穿扇。原门、位置和时钟不动',()=>{
  const s=create('门后的一排木箱',library);
  const door=observe(s,library).exits.find(e=>e.kind==='door')!;
  const target=s.map.sites[door.id]!,side=opposite[door.side],foot=target.space.portals![door.exit]!.foot;
  const mount=doorMounts(target.space,[{...door,id:door.exit,gate:foot,side}])[0]!;
  target.space.barriers=[{...mount.sweep.at(-1)!,kind:'wall',width:.22,depth:.22,height:2}];
  assert.ok(navigation(target.space)?.has(position(foot)));
  assert.equal(doorsFit(s.map,target.id),false);
  const before=structuredClone(s);
  assert.ok(resolve(s,door.action,library).reason);
  assert.deepEqual(before,s);
});

test('未开箱或没有寄存物时不抢走脚点，成功操作才站到实际正面并朝向箱子',()=>{
  const s=create('街角的寄存箱',library);
  const idea=shop('软木店');
  idea.layout!.facing={chest:'west'};
  act(s,plan(s,library,idea,true).action!);
  act(s,{type:'lamp'});
  act(s,observe(s,library).exits.find(e=>e.name===idea.name)!.action);
  const take={type:'take',id:'chest',item:'prism'} as const;
  const original=structuredClone(here(s).space);
  assert.equal(resolve(s,take,library).reason,'closed');
  assert.deepEqual(here(s).space,original);
  const chest=observe(s,library).space.parts.find(item=>item.id==='chest')!;
  act(s,{type:'lid',open:true});
  assert.equal(position(here(s).space.foot),chest.front.key);
  assert.equal(here(s).space.facing,'east');
  const empty=structuredClone(here(s).space);
  assert.equal(resolve(s,take,library).reason,'empty');
  assert.deepEqual(here(s).space,empty);
});

test('梯腰暂存、分支和同版迁入，从原踏段上楼再回原街，箱内物不串号',t=>{
  const root=mkdtempSync(join(tmpdir(),'town-'));
  let copy:WorldGame|undefined;
  t.after(()=>{copy?.close();rmSync(root,{recursive:true,force:true,maxRetries:3});});
  const file=join(root,'world.sqlite');
  const game=new WorldGame(file,{seed:'雨中收摊'});
  const {read,send}=journey(game);
  read();
  const idea=shop('屋檐下的工作室');
  send(game.plan(solo,0,idea).action!);
  const street=send({type:'lamp'}),door=street.scene.exits.find(e=>e.name===idea.name)!;
  const room=send(door.action);
  send({type:'lid',open:true});
  send({type:'store',id:'chest',item:'prism'});
  const stair=room.scene.space.links.find(l=>l.way==='up')!;
  const point:Point=stair.path[Math.floor(stair.path.length/2)]!;
  const mid=send({type:'walk',to:position(point)});
  assert.equal(mid.scene.space.deck,null);
  game.branch(solo,mid.state.version,'half');
  const saved=read();
  game.close();
  const archive=pack(file),folder=join(root,'restored');
  restore(archive,folder);
  copy=new WorldGame(join(folder,'world.sqlite'));
  assert.deepEqual(copy.open(solo),saved);
  const trip=journey(copy,'half');
  trip.send({type:'walk',to:position(stair.path.at(-1)!)});
  trip.walk(idea.name);
  assert.equal(trip.read().scene.space.parts.find(p=>p.id==='chest')?.contents.prism,1);
  const back=trip.send(trip.read().scene.exits.find(e=>e.exit===door.exit)!.action);
  assert.equal(back.scene.here.id,street.scene.here.id);
  assert.equal(back.scene.space.foot.key,door.gate.key);
  assert.equal(back.scene.space.facing,opposite[door.side]);
  assert.equal(copy.open(solo).scene.space.foot.key,mid.scene.space.foot.key);
});
