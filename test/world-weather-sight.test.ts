import assert from 'node:assert/strict';
import { test } from 'node:test';
import { routeTo } from '../src/roads.ts';
import type { Library } from '../src/world/library.ts';
import { covered } from '../src/world/passage.ts';
import { sceneRef } from '../src/world/scene.ts';
import { located, openingsFor, streamFor, surfaceAt } from '../src/world/scene-surfaces.ts';
import { create, here, light, observe, resolve, type Action, type State } from '../src/world/simulation.ts';
import { assemble, firstSpace, navigation, position, type Point } from '../src/world/space.ts';
import { facts, story } from '../src/world/story.ts';
import { observeWeather, type WeatherSight } from '../src/world/weather.ts';
import { weatherKit } from './fixtures/world-weather.ts';

function play(s:State,kit:Library,a:Action) {
  const outcome=resolve(s,a,kit);
  assert.ok(outcome.turn,JSON.stringify({seed:s.seed,ref:sceneRef(s),tick:s.ticks,a,reason:outcome.reason}));
}
function walk(s:State,kit:Library,p:Point) {
  if (position(here(s).space.foot)!==position(p)) play(s,kit,{type:'walk',to:position(p),at:sceneRef(s)});
}
function minimal(view:WeatherSight) {
  assert.deepEqual(Object.keys(view).sort(),['exposed','sense','text']);
}
const point=({x,y,z}:Point)=>({x,y,z});

test('同段雨街、布棚、桥面、低岸和门檐用真实脚点。敞门与临窗只显示开口外的雨',()=>{
  const kit=weatherKit('rain',24);
  for (const seed of ['石岸的台阶','窗边挂着绳索']) {
    const s=create(seed,kit),current=()=>here(s).space;
    const sites=s.map.sites,bridge=Object.values(sites).find(p=>p.district==='bridge')!;
    const route=routeTo(sites,s.at,id=>id===bridge.id,id=>sites[id]!.kind==='town')!;
    const street=observe(s,kit).weather;
    // 城门区段上方可以有楼板，沿街走到露天处再确认雨落在身上。
    assert.equal(street.kind,'rain');
    let awning=false;
    for (const id of route) {
      play(s,kit,observe(s,kit).exits.find(e=>e.id===id)!.action);
      if (here(s).district!=='market') continue;
      const canopy=current().covers!.find(c=>c.kind==='canopy')!;
      const tiles=[...navigation(current())!.values()].filter(v=>v.deck==='entry');
      const open=tiles.find(v=>!(current().covers??[]).some(c=>covered(v,c)))!;
      walk(s,kit,open);
      assert.equal(observeWeather(s,kit).sense,'open');
      const under=tiles.find(v=>covered(v,canopy))!;
      walk(s,kit,under);
      const dry=observe(s,kit).weather;
      assert.equal(dry.sense,'shelter');
      assert.equal(dry.exposed,false);
      assert.equal(dry.kind,'rain');
      assert.ok(!dry.text.includes('脚下还湿'));
      awning=true;
    }
    assert.ok(awning);
    const stream=streamFor(current())!,tiles=navigation(current())!;
    const high=[...tiles.values()].find(t=>t.deck==='entry' && t.y===stream.crossing.y &&
      covered({...t,y:t.y-10},stream.crossing) && tiles.get(position({...t,y:t.y-10}))?.deck==='bank')!;
    const low={...point(high),y:high.y-10};
    const ticks=s.ticks;
    walk(s,kit,high);
    const top=observeWeather(s,kit);
    assert.equal(top.sense,'open');
    assert.ok(top.exposed && top.wet!>0);
    assert.deepEqual(top.wind,street.wind);
    play(s,kit,{type:'walk',to:observe(s,kit).space.connections.find(c=>c.way==='down')!.to});
    walk(s,kit,low);
    const under=observeWeather(s,kit);
    assert.equal(surfaceAt(current()).cover?.kind,'bridge');
    assert.ok(!under.exposed && under.sense==='shelter');
    assert.deepEqual(under.wind,top.wind);
    assert.equal(under.wet,top.wet);
    play(s,kit,{type:'walk',to:observe(s,kit).space.connections.find(c=>c.way==='up')!.to});
    const door=observe(s,kit).exits.find(e=>e.kind==='door')!;
    walk(s,kit,door.gate);
    assert.equal(surfaceAt(current()).cover?.kind,'eave');
    assert.equal(observeWeather(s,kit).sense,'shelter');
    assert.equal(s.ticks,ticks);
    play(s,kit,{type:'lamp'});
    play(s,kit,door.action);
    const inside=observe(s,kit).weather;
    assert.equal(inside.sense,'door');
    assert.equal(inside.kind,'rain');
    assert.equal(inside.exposed,false);
    assert.ok(!('wet' in inside) && !('snow' in inside));
    assert.deepEqual(inside.wind,street.wind);
    const entry=current().decks[0]!;
    const grid=navigation(current())!;
    const byWindow=openingsFor(current(),entry).map(w=>{
      const near=located(w,w.side,0,-.75);
      return {w,tile:grid.get(position({...near,y:entry.y}))};
    }).find(({tile})=>tile?.deck===entry.id);
    assert.ok(byWindow?.tile);
    walk(s,kit,byWindow.tile);
    const local=observe(s,kit).weather;
    assert.equal(local.sense,'window');
    assert.deepEqual(local.opening,{side:byWindow.w.side,offset:byWindow.w.offset});
    assert.match(local.text,/窗外.*雨/);
    assert.equal(local.exposed,false);
    assert.ok(!('wet' in local) && !('snow' in local));
    assert.deepEqual(local.wind,street.wind);
    play(s,kit,observe(s,kit).exits.find(e=>e.exit===door.exit)!.action);
    assert.equal(observeWeather(s,kit).sense,'shelter');
    assert.equal(position(current().foot),door.gate.key);
  }
});

// 只换楼面和实物，用同一个地区与室内编号核对遮挡。没有人造的门、下雨标记或地下状态。
function room() {
  const kit=weatherKit(),s=create('有窗的房间',kit);
  const site=Object.values(s.map.sites).find(p=>p.kind==='room')!;
  s.at=site.id;
  const space=firstSpace(site.id,site.name,'town');
  site.space=space;
  const display=()=>observeWeather(s,kit);
  const deck=space.decks[0]!;
  deck.style='stone';
  s.fuel=kit.opening.lampLife;
  s.on=true;
  return {s,space,deck,display,kit};
}

test('开口同层且距离足够才可见。窗前矮箱能看过，高柜和墙挡住视线，暗处只给听觉',()=>{
  const {s,space,deck,display}=room();
  deck.halfWidth=6;
  space.foot={x:-2,y:0,z:-2};
  assert.equal(display().sense,'window');
  deck.layout.items=[{id:'chest',x:2,y:0}];
  assert.equal(display().sense,'window');
  deck.layout.items=[{id:'cupboard',x:1,y:0}];
  assert.equal(display().sense,'sound');
  minimal(display());
  deck.layout.items=[];
  space.barriers=[{kind:'wall',x:-2,y:0,z:-2.95,width:1.5,depth:.1,height:2.4}];
  assert.equal(display().sense,'sound');
  space.barriers[0]!.height=.65;
  assert.equal(display().sense,'window');
  space.foot={x:0,y:0,z:0};
  assert.equal(display().sense,'sound');
  space.foot={x:-2,y:0,z:-2};
  s.on=false;
  const noise=display();
  assert.equal(noise.sense,'sound');
  minimal(noise);
});

test('封闭楼梯和地下不传出天气。露天楼梯按每一踏段上方的覆盖判定',()=>{
  const {space,display}=room();
  assert.ok(assemble(space,'封闭梯段',[{id:'cellar',from:'entry',name:'底层',way:'down',style:'stone',access:'stairs'}]));
  const stairs=space.links[0]!;
  for (const p of [stairs.path[1]!,stairs.path[Math.floor(stairs.path.length/2)]!,stairs.path.at(-1)!]) {
    space.foot=point(p);
    assert.ok(surfaceAt(space).support);
    assert.deepEqual(display(),{sense:'unknown',text:'此处无法判断',exposed:false});
  }
  assert.deepEqual(surfaceAt(space).windows,[]);
  const upper=room();
  upper.deck.style='terrace';
  assert.ok(assemble(upper.space,'敞开的室外梯',[{id:'top',from:'entry',name:'高台',way:'up',style:'terrace',access:'stairs'}]));
  const p=upper.space.links[0]!.path.slice(1,-1).find(p=>p.y>0 && p.y<10 && surfaceAt(upper.space,p).exposed)!;
  assert.ok(p);
  upper.space.foot=point(p);
  const wet=upper.display();
  assert.equal(wet.sense,'open');
  upper.space.covers=[{...p,y:p.y+9,kind:'canopy',width:1,depth:1}];
  const dry=upper.display();
  assert.equal(dry.sense,'shelter');
  assert.deepEqual(wet.wind,dry.wind);
  assert.equal(wet.kind,dry.kind);
});

test('邻段悬檐按统一坐标截雨。转向、重复观察与改写展示副本均不改变天气',()=>{
  const kit=weatherKit('snow');
  const s=create('敞廊外的飘雪',kit);
  const first=observe(s,kit).exits.find(e=>e.kind==='street')!;
  play(s,kit,first.action);
  const street=here(s).space;
  const exposed=[...navigation(street)!.values()].find(t=>t.deck==='entry' && surfaceAt(street,t).exposed)!;
  walk(s,kit,exposed);
  const current=observe(s,kit),wet=current.weather;
  assert.equal(wet.kind,'snow');
  assert.equal(wet.sense,'open');
  const edge=current.frame.edges.find(e=>e.kind==='street')!;
  const origin=current.frame.sections.find(b=>b.id===edge.to)!.origin;
  const other=s.map.sites[edge.to]!.space;
  const p=current.frame.foot;
  (other.covers??=[]).push({x:p.x-origin.x,y:p.y-origin.y+9,z:p.z-origin.z,kind:'eave',width:2,depth:2});
  assert.equal(surfaceAt(here(s).space).exposed,true);
  const sheltered=observeWeather(s,kit);
  assert.equal(sheltered.sense,'shelter');
  const before=structuredClone(s.weather);
  for (const dir of ['north','west','south','east'] as const) {
    here(s).space.facing=dir;
    const view=observeWeather(s,kit);
    assert.deepEqual(view,sheltered);
    view.wind!.force=100;
    assert.deepEqual(s.weather,before);
  }
});

test('露天无光只留可以感到的雨雪，亮灯后仍是永夜。简报、离线与模型事实共用授权记录',()=>{
  for (const kind of ['rain','snow','fog','clear','cloudy'] as const) {
    const kit=weatherKit(kind);
    kit.density={foes:0,devices:0};
    const s=create('没有地名的风向/'+kind,kit);
    play(s,kit,{type:'lamp'});
    play(s,kit,observe(s,kit).exits.find(e=>e.kind==='boundary')!.action);
    play(s,kit,{type:'lamp'});
    const dark=observe(s,kit);
    assert.equal(dark.here.lit,false);
    assert.equal(dark.weather.sense,'touch');
    minimal(dark.weather);
    if (kind==='rain' || kind==='snow') assert.match(dark.weather.text,/雨|雪/);
    else assert.doesNotMatch(dark.weather.text,/晴|阴|雾/);
    const state=structuredClone(s.weather);
    const context=story(s,kit,undefined,'看看眼前的天气');
    assert.ok(facts(dark,s,kit).join('\n').includes(dark.weather.text));
    assert.ok(context.local().includes(dark.weather.text));
    assert.ok(context.prompt([]).includes(dark.weather.text));
    context.interpret(JSON.stringify({weather:{kind:'clear'}}));
    play(s,kit,{type:'lamp'});
    const lit=observe(s,kit).weather;
    assert.equal(light(s,kit).sky,'eternal');
    assert.equal(lit.kind,kind);
    assert.doesNotMatch(lit.text,/日出|阳光|太阳/);
    assert.deepEqual(Object.keys(lit).sort(),['exposed','intensity','kind','sense','snow','text','wet','wind']);
    assert.deepEqual(Object.keys(lit.wind!).sort(),['force','x','z']);
    assert.ok(!JSON.stringify(lit).includes(s.seed));
    assert.deepEqual(s.weather,state);
  }
});
