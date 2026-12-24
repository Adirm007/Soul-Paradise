// M10.14d 的规则和装配材料。只用公开帧与真实通路，不启动浏览器或生成美术清单。
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {assembleSpace,bridgeSeats,componentFrame,doorFits,doorMounts,mountKey,projectStreetStream,supportedFace} from '../src/world/components.ts';
import {eaveLines,layersAt,located,openingsFor,rainLayers,roomHeight,sceneSurfaceAt,streamFor,supportPlanes,surfaceAt,
  type Waterway} from '../src/world/scene-surfaces.ts';
import {axis,bodyHeight,buildPassage,lift,slabDepth,type Cover} from '../src/world/passage.ts';
import {routesFrom,sceneOf,opposite} from '../src/world/scene.ts';
import {sceneFrame,sharedEdge,siteOrigin,spaceSurfaces,supportAt,visibleEnds,worldPoint} from '../src/world/scene-space.ts';
import {firstSpace,gate,navigation,position,sideLanes,spatial,type Point,type Side,type Space} from '../src/world/space.ts';
import {create,here,observe,resolve} from '../src/world/simulation.ts';
import {library} from '../src/world/library.ts';
import {bankProfile,bayOrnament,bracketProfile,bridgeArches,bridgePlan,canopyCloth,canopyPlans,causewayBays,contains,edgeLots,environmentFor,firMask,firSprays,grain,grateSeat,gridFor,heightAt,ridgeCuts,ridgeProfile,roofPlan,shaftBounds,stakeMount,supportFrame,terraceBays,traceryAt} from '../web/world/scene-assets/layout.js';
import {construction,finishResponse,proofOrders,sceneEdition,sceneFiles,sceneOrders,sceneUses} from '../web/world/scene-catalog.js';

const origin={x:0,y:0,z:0};
const sides:Side[]=['north','east','south','west'];
const close=(a:number,b:number)=>assert.ok(Math.abs(a-b)<.0001,[a,b].join(' ≠ '));
const gap=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z);
test('有门窗间隔的实墙按上一件去重，库房陈设和起居挂画分开选',()=>{
  for(const cellar of [true,false]) {
    const choices=new Set<string>();
    let previous:string|undefined;
    for(let i=0;i<180;i++) {
      const code=grain(origin,Math.floor(i/3),0,74);
      const name=bayOrnament(code,cellar,previous);
      assert.ok(name && name!==previous);
      assert.equal(name,bayOrnament(code,cellar,previous));
      choices.add(name);
      previous=name;
    }
    assert.deepEqual(choices,new Set(cellar?['coil','wheel','rack','dye']:['coil','picture','cloth']));
  }
});
test('地库铁箅与家具留出一格，满库或狭小房间保留原地面',()=>{
  const deck={id:'store',x:2,y:-10,z:-4,halfWidth:5,halfDepth:4};
  const m={at:deck,deck:deck.id,size:{width:1,depth:1}};
  assert.deepEqual(grateSeat({mounts:[]},deck,12)?.at,{x:2,y:-10,z:-4});
  const seat=grateSeat({mounts:[m]},deck,12);
  assert.ok(seat && Math.hypot(seat.x,seat.z)>1.57);
  assert.equal(grateSeat({mounts:[{...m,size:{width:7,depth:7}}]},deck,12),null);
  assert.equal(grateSeat({mounts:[]},{...deck,halfDepth:1},12),null);
});
test('四向岩床的上层抵达原定主峰，台缘独立缓升，共边重定位后不抬高或离地',()=>{
  for(const side of sides) for(let i=0;i<36;i++) {
    const span=8+i%9,depth=7+i%3,alongX=axis[side][0]===0;
    const box={x:i*2-20,y:0,z:i*3,side,height:8.64+(i%20)*.72,
      width:alongX?span:depth,depth:alongX?depth:span};
    const ridge=ridgeProfile({origin,base:-3.24},box),delta={x:7,y:10,z:-12};
    const other=ridgeProfile({origin:delta,base:-3.24-delta.y*lift},
      {...box,x:box.x-delta.x,y:-delta.y,z:box.z-delta.z});
    const bands=[0,1,2].map(k=>ridgeCuts(ridge,k));
    close(Math.max(...bands[2]!.map(({high}:{high:number})=>high)),box.height);
    for(const [k,band] of bands.entries()) {
      const moved=ridgeCuts(other,k);
      for(const [j,p] of band.entries()) {
        close(p.high,moved[j]!.high+delta.y*lift);
        close(p.front,moved[j]!.front);close(p.back,moved[j]!.back);
        close(p.low,k?bands[k-1]![j]!.high:-3.24);
        assert.ok(p.high>p.low && p.back>p.front && p.front>=-depth/2-.0001 && p.back<=depth/2+.0001);
        if(k<2 && j>0) assert.ok(Math.abs(p.high-band[j-1]!.high)<box.height*.083);
        if(k) assert.ok(p.front>bands[k-1]![j]!.front && p.back<bands[k-1]![j]!.back);
      }
    }
  }
});
test('室内直梯、直跑和折返的井壁都在实际梯身以外，两层回望取同一副墙架',()=>{
  for(const side of sides) for(const access of ['ladder','stairs','straight'] as const) {
    const space=firstSpace('bay','入口','timber'),deck=space.decks[0]!;
    const structure=buildPassage(point(gate(space,side)),side,access);
    const link={side,access,structure},env={kind:'interior',origin,layer:[]};
    const lower=shaftBounds(env,deck,link);
    const upper=shaftBounds(env,{...deck,y:10,style:'stone'},link);
    assert.ok(lower && upper && lower.timbered && upper.timbered);
    close(lower.y,upper.y+10*lift);
    close(lower.width,upper.width);close(lower.step,upper.step);
    assert.ok(!shaftBounds({...env,origin:{...origin,y:-10}},deck,link)?.timbered);
    assert.equal(shaftBounds({...env,kind:'wild'},deck,link),null);
    assert.equal(shaftBounds({...env,layer:[{...lower.mid,kind:'floor',width:1,depth:1}]},deck,link),null);
    for(const p of structure.surfaces) {
      const [dx,dz]=axis[side];
      const u=(p.z-lower.mid.z)*dx-(p.x-lower.mid.x)*dz;
      const v=(lower.mid.x-p.x)*dx+(lower.mid.z-p.z)*dz;
      assert.ok(Math.abs(u)+(dx?p.depth:p.width)/2+.12 < lower.width/2);
      assert.ok((dx?p.width:p.depth)/2+.12 < v);
    }
  }
});
test('背坡针林使用相同世界根位。精简只减辅枝，保持树干、枝梢和林间透光',()=>{
  const pixels=firMask();
  assert.equal(pixels.length,64*64*4);
  assert.deepEqual(firMask(),pixels);
  const alpha=pixels.filter((_,i)=>i%4===3);
  const leaves=alpha.filter(x=>x===255).length;
  assert.ok(leaves>alpha.length*.2 && leaves<alpha.length*.8);
  for(let i=0;i<100;i++) {
    const code=grain(origin,i-33,5,721);
    const tree=firSprays(code,false),light=firSprays(code,true);
    const next=grain({x:17,z:-10},i-50,15,721);
    assert.deepEqual(firSprays(next,false),tree);
    assert.deepEqual([tree.lean,tree.skew],[light.lean,light.skew]);
    assert.ok(light.branches.length<tree.branches.length);
    assert.deepEqual(light.branches,tree.branches.filter(b=>light.branches.some(s=>s.t===b.t)));
    assert.deepEqual(light.branches.at(-1),tree.branches.at(-1));
    assert.ok(tree.branches.some(b=>b.fall<0) && tree.branches.some(b=>b.fall>0));
    assert.ok(tree.branches.every(b=>b.radius>0 && b.width>0 && b.t>0 && b.t<1));
    assert.notDeepEqual(tree,firSprays(code+1,false));
  }
});
test('深水不抬高岸脚，三种水道的石缘低于一步，水位和床深仍落在原标高',()=>{
  for(const h of [-.145,-.19,-.125]) for(const depth of [1,3,5]) {
    const water={y:-11,bed:-11-depth,crossing:{y:0}};
    const {sy,bank,fit}=bankProfile(water,h);
    close((fit(-.455)-h)*sy,-depth*lift);
    close(fit(h),h);
    close((fit(0)-h)*sy,bank);
    assert.ok(bank>0 && bank<lift && fit(h)<fit(0));
  }
});
const point=({x,y,z}:Point):Point=>({x,y,z});
const shifted=(p:Point,o:Point):Point=>({x:p.x+o.x,y:p.y+o.y,z:p.z+o.z});
const entry=(side:Side,id:string,foot:Point,open=true,locked=false)=>({side,id,gate:foot,kind:'door',open,locked});
function scene(space:Space,kind='town',edges:ReturnType<typeof entry>[]=[]){
  const view=spatial(space,true);
  const components=componentFrame(space,view,true,edges,'a');
  return {here:{lit:true,id:'a',source:'sun'},exits:edges.map(e=>({...e,exit:e.id})),space:view,
    frame:{section:'a',origin,kind,components,edges:[],sections:[{id:'a',origin,surfaces:spaceSurfaces(space),covers:space.covers??[]}]}};
}

test('四向街门同一编号双面同型。门扇扫区、铜把、锁态与实际操作格一致',()=>{
  for(const side of sides) for(const id of ['leaf-1','leaf-2']) {
    const s=firstSpace('d','工坊','town'),d=s.decks[0]!;
    d.halfWidth=6;d.halfDepth=5;
    const front=point(gate(s,side));
    const [dx,dz]=axis[side];
    const offset={x:13,y:10,z:-401},world=shifted(front,offset);
    const edge=entry(side,id,world);
    const [old]=doorMounts(s,[edge],offset);
    assert.ok(old);
    assert.deepEqual(old.front,front);
    s.portals={[id]:{deck:d.id,foot:front,facing:opposite[side]}};
    const [door]=doorMounts(s,[{...edge,side:opposite[side],gate:origin}]);
    assert.ok(door);
    assert.deepEqual(door,old);
    assert.ok(doorFits(s,door));
    assert.equal(door.side,side);
    assert.equal(door.model,id==='leaf-1'?'01':'08');
    assert.ok(door.clearHeight>2.2 && door.clearHeight<door.lintel && door.clearWidth>=1.34);
    close(gap(door.origin,front),.78);
    for(const p of door.sweep) {
      close(gap(p,door.pivot),door.radius);
      assert.ok(contains(door.envelope,p,.001));
      assert.ok((p.x-front.x)*dx+(p.z-front.z)*dz>=.77999);
    }
    close((door.sweep.at(-1)!.x-door.pivot.x)*dx+(door.sweep.at(-1)!.z-door.pivot.z)*dz,door.radius);
    const [shut]=doorMounts(s,[{...edge,locked:true}]);
    assert.ok(shut && shut.angle===0 && !shut.open && shut.locked);
    assert.notDeepEqual(shut.grip,door.grip);
    assert.deepEqual(shut.pivot,door.pivot);
    close(gap(shut.pivot,shut.grip),gap(door.pivot,door.grip));
    const room=firstSpace('other','工坊','room');
    const other=opposite[side],back=point(gate(room,other));
    const [reverse]=doorMounts(room,[entry(other,id,back)]);
    assert.ok(reverse && reverse.room);
    assert.equal(reverse.model,door.model);
    assert.deepEqual(reverse.front,back);
    const hit=door.sweep[4]!;
    s.barriers=[{...hit,width:.23,depth:.26,height:1.4,kind:'wall'}];
    assert.equal(doorFits(s,door),false);
  }
});

test('屋檐、排水嘴与高层投影相互独立。退隐或取消帽檐不改变屋里是否干燥',()=>{
  for(const side of sides) {
    const s=firstSpace('rain','街','town'),foot=point(gate(s,side));
    const [dx]=axis[side];
    const over:Cover={...foot,y:9,kind:'eave',width:dx?1.6:3,depth:dx?3:1.6};
    s.covers=[over,{...over,kind:'canopy',y:15}];
    const at=surfaceAt(s,foot);
    assert.ok(at.support && at.headroom && !at.exposed && !at.indoors);
    assert.deepEqual(at.covers.map(c=>c.kind),['eave','canopy']);
    close(at.clearance!,9*lift-.14);
    const line=eaveLines(s)[0]!;
    close(gap(line.start,line.end),3);
    close(gap(line.outlet,line.drain),.459);
    close((line.lip.y-line.drain.y)*lift,.145);
    assert.equal(line.side,opposite[side]);
    const dry=surfaceAt(s,origin);
    assert.ok(dry.exposed && !dry.cover);
    const frame=componentFrame(s,spatial(s,true),true,[],'rain');
    frame.covers.length=0;
    assert.equal(surfaceAt(s,foot).cover?.kind,'eave');
  }
  const cell=firstSpace('storage','工房','room');
  assert.ok(openingsFor(cell,cell.decks[0]!).length>0);
  const room=surfaceAt(cell);
  assert.ok(room.indoors && !room.exposed && room.cover?.kind==='roof');
  cell.foot.y=cell.decks[0]!.y=-10;
  const cellar=surfaceAt(cell);
  assert.ok(cellar.underground && !cellar.exposed && cellar.headroom);
  assert.deepEqual(cellar.windows,[]);
  assert.deepEqual(cellar.eaves,[]);
});

test('有上下两层时雨只落在最上层。水位、河床、支点和桥下净空同源',()=>{
  const s=firstSpace('span','岸台','town');
  const low=s.decks[0]!;
  low.halfWidth=2;low.halfDepth=2;
  const p={x:0,y:0,z:0};
  const b:Cover={...p,y:10,kind:'bridge',width:11,depth:1};
  const lowBridge:Cover={...p,kind:'bridge',width:3,depth:1};
  s.covers=[b,lowBridge];
  const water:Waterway={...p,y:-2,bed:-4,width:3,depth:17,flow:'south',crossing:lowBridge};
  Object.assign(s,{stream:water});
  assert.deepEqual(streamFor(s),water);
  const levels=rainLayers(s);
  assert.deepEqual(layersAt(levels,p).map(c=>c.kind),['bridge']);
  assert.deepEqual(layersAt(levels,b),[]);
  const foot=surfaceAt(s,p);
  assert.equal(foot.exposed,false);
  assert.ok(foot.headroom);
  close(foot.clearance!,10*lift-slabDepth);
  const plan=bridgeSeats(b,supportPlanes(s),water.bed);
  close(gap(plan.seats[0]!,plan.seats[1]!),11);
  assert.ok(plan.posts.length);
  for(const post of plan.posts) {
    assert.equal(post.foot.y,-4);
    assert.ok(Math.abs(post.foot.x)>2.5);
  }
  const env=environmentFor(scene(s)),drawing=bridgePlan(env,b);
  assert.equal(env.spans.length,2);
  assert.deepEqual(drawing.seats,plan.seats);
  close(drawing.length,11);close(drawing.width,1);
  assert.ok(drawing.posts.every((q:{foot:Point})=>Math.abs(q.foot.x)>2.5));
  water.bed=0;
  assert.equal(streamFor(s),null);
});

test('街屋只认已注册门位。屋面两坡的法线相反，退隐后仍可查询实际雨线',()=>{
  const s=firstSpace('wall','横街','town');
  const left=located(gate(s,'north'),'north',-2,0),right=located(gate(s,'north'),'north',2,0);
  const env=environmentFor(scene(s,'town',[entry('north','same-1',left),entry('north','same-2',right)]));
  const doors=env.houses.filter((h:{door:unknown})=>!!h.door);
  assert.equal(doors.length,2);
  assert.notEqual(doors[0].id,doors[1].id);
  for(const h of doors) {
    const c=h.roof;
    assert.ok(h.body.z+h.body.depth/2< -3.5);
    const a=heightAt(c,{x:c.x,z:c.z-.59}),b=heightAt(c,{x:c.x,z:c.z+.59});
    assert.ok(a.y<c.y && a.normal.z<0 && b.normal.z>0);
    close(a.y,b.y);
    close(Math.hypot(a.normal.x,a.normal.y,a.normal.z),1);
    assert.equal(env.shadeAt({x:c.x,y:0,z:c.z})[0]?.id,c.id);
    assert.equal(env.shadeAt(h.door.front).length,0);
  }
});

test('局部桥段只替换落在两岸间的通路，余下路段和桥台不留空洞',()=>{
  const s=firstSpace('bridge','岸边','town');
  const to={...s.decks[0]!,id:'other',x:16};
  const path=Array.from({length:9},(_,i)=>({x:i+4,y:0,z:0}));
  s.decks.push(to);
  s.links=[{way:'east',from:'entry',to:'other',side:'east',path}];
  const bridge:Cover={kind:'bridge',x:8,y:0,z:0,width:3,depth:1};
  s.covers=[bridge];
  Object.assign(s,{stream:{x:8,y:-2,z:0,width:3,depth:16,bed:-4,flow:'south',crossing:bridge}});
  const env=environmentFor(scene(s)),grid=gridFor(env);
  assert.equal(env.spans.length,1);
  for (const p of path) {
    const inStream=p.x>=7 && p.x<=9;
    assert.equal(env.onSpan(p),inStream);
    assert.equal(!!grid.at(p.x,p.y,p.z),!inStream);
    assert.equal(env.pathKeys.has([p.x,p.y,p.z].join(',')),false);
    assert.ok(env.weatherAt(p).support);
  }
});

test('四向桥跨用完整低岸排柱。高差只换算一次，暗处、邻街和低层不授予同桥投影',()=>{
  for(const side of sides) {
    const s=firstSpace(side,'上岸','town'),d=s.decks[0]!;
    const path=Array.from({length:9},(_,i)=>located(gate(s,side),side,0,i+1));
    d.extensions={road:path};
    const low={...d,id:'bank',y:-10,extensions:{shore:path.slice(0,5).map(p=>({...p,y:-10}))}};
    s.decks.push(low);
    const [dx]=axis[side],crossing:Cover={...path[4]!,kind:'bridge',width:dx?9:1,depth:dx?1:9};
    const water:Waterway={...path[6]!,y:-11,bed:-14,width:dx?4:20,depth:dx?20:4,
      flow:dx?'north':'east',crossing};
    Object.assign(s,{stream:{...water,privateLabel:'邻店',crossing:{...crossing,secret:'邻人'}}});
    const road=spaceSurfaces(s).filter(p=>p.kind==='street' && p.deck===d.id);
    const from={x:-215,y:10,z:51},to={x:83,y:-20,z:-26};
    const full=bridgeSeats(crossing,supportPlanes(s),water.bed);
    const stream=projectStreetStream(s,road,from,to,true);
    assert.ok(stream && full.posts.length>0);
    assert.ok(!JSON.stringify(stream).includes('邻'));
    assert.deepEqual(Object.keys(stream).sort(),['bed','crossing','depth','flow','posts','seats','width','x','y','z']);
    assert.equal(stream.flow,water.flow);
    assert.deepEqual(shifted(stream,to),shifted(water,from));
    assert.equal(stream.bed+to.y,water.bed+from.y);
    assert.deepEqual(shifted(stream.crossing,to),shifted(crossing,from));
    const env=environmentFor({here:{id:'q',lit:true},space:{foot:origin},frame:{origin:to,kind:'town',
      components:{stream},sections:[{id:'b',origin:from,surfaces:road,covers:[crossing]}]}});
    assert.equal(env.spans.length,1);
    const plan=bridgePlan(env,env.spans[0]);
    assert.equal(plan.posts.length,full.posts.length);
    assert.deepEqual(plan.seats.map(env.world),full.seats.map(p=>shifted(p,from)));
    for(const [i,post] of full.posts.entries()) {
      const draw=plan.posts[i]!;
      const actual=env.world(draw.foot),expected=shifted(post.foot,from);
      close(gap(actual,expected),0);
      close(actual.y,expected.y);
      close(draw.top.y+to.y,post.top.y+from.y);
      close(draw.h,(post.top.y-post.foot.y)*lift);
      close(Math.cos(plan.yaw)*draw.u+Math.sin(plan.yaw)*draw.v,post.foot.x-crossing.x);
      close(-Math.sin(plan.yaw)*draw.u+Math.cos(plan.yaw)*draw.v,post.foot.z-crossing.z);
      assert.ok(low.extensions.shore.every(p=>gap(p,post.foot)>.65));
    }
    assert.equal(projectStreetStream(s,road,from,to,false),null);
    assert.equal(projectStreetStream(s,road.map(p=>({...p,y:-10})),from,to,true),null);
    assert.equal(projectStreetStream(s,road.map(p=>({...p,...located(p,side,1,0)})),from,to,true),null);
    assert.equal(projectStreetStream(s,[],from,to,true),null);
  }
});

test('正式城街从桥头和码头互看，邻段只带入口铺面及必需遮雨体，往返桥柱和接缝不动',()=>{
  for(const seed of ['半潮的木栈','冬河上的雾']) {
    const state=create(seed,library),map=state.map;
    const bridge=Object.values(map.sites).find(s=>s.district==='bridge')!;
    const quay=Object.values(map.sites).find(s=>s.district==='quay')!;
    const {route}=routesFrom(map,bridge.id).find(e=>e.to.site===quay.id)!;
    const joint=sharedEdge(map,route)!;
    const read=(id:string,lit=true)=>{
      state.at=id;
      const space=map.sites[id]!.space,view=spatial(space,lit);
      const frame=sceneFrame(state,view,lit,visibleEnds(map,id,lit,[]));
      return {frame,env:environmentFor({space:view,frame,here:{id,lit},exits:[]})};
    };
    const water=streamFor(bridge.space)!;
    const approved=bridgeSeats(water.crossing,supportPlanes(bridge.space),water.bed);
    const from=siteOrigin(map,bridge.id);
    for(const [here,there] of [[bridge,quay],[quay,bridge]] as const) {
      const {frame,env}=read(here.id);
      assert.equal(frame.abutments,undefined,'邻段已出现在街面时不再复制桥台');
      const other=frame.sections.find(s=>s.id===there.id)!;
      const outward=frame.fronts.filter(h=>h.section===there.id);
      assert.ok(outward.length);
      assert.ok(outward.every(h=>Object.keys(h).every(key=>['section','at','side','width','depth','shift','seed'].includes(key))));
      assert.ok(env.houses.filter((h:{near:boolean})=>!h.near).every((h:{door:unknown})=>!h.door));
      assert.ok(other.surfaces.every(p=>p.deck==='entry'));
      assert.deepEqual(Object.keys(other).sort(),['covers','id','origin','surfaces']);
      const paths=there.space.decks[0]!.extensions!;
      assert.equal(other.surfaces.filter(p=>p.kind==='street').length,
        paths[route.id]!.length+(paths[route.id+'/edges']?.length??0));
      assert.equal(env.spans.length,1);
      const w=env.stream,b=env.spans[0];
      assert.ok(w && b);
      assert.deepEqual(env.world(w),shifted(water,from));
      assert.deepEqual(env.world(b),shifted(water.crossing,from));
      assert.equal(w.bed+frame.origin.y,water.bed+from.y);
      assert.equal(w.flow,water.flow);
      const plan=bridgePlan(env,b);
      assert.equal(plan.posts.length,approved.posts.length);
      for(const [i,p] of approved.posts.entries()) {
        const foot=env.world(plan.posts[i]!.foot),expected=shifted(p.foot,from);
        close(gap(foot,expected),0);close(foot.y,expected.y);
      }
      assert.ok(plan.seats.some((p:Point)=>gap(env.world(p),joint.center)<.0001));
      for(const p of [joint.a,joint.b]) assert.ok(env.weatherAt(env.local(p)).support);
      const seam=env.onSpan(env.local(joint.a))?joint.a:joint.b;
      assert.equal(env.weatherAt(env.local(seam)).material,'metal');
      if(here===quay) {
        assert.ok(env.layer.every((p:{section:string;y:number})=>p.section!==bridge.id || p.y===b.y));
        assert.ok(env.doors.every((d:{id:string})=>!bridge.space.portals?.[d.id]));
      }
      const dark=read(here.id,false);
      assert.equal(dark.frame.sections.length,1);
      assert.equal(dark.env.stream,null);
      assert.equal(dark.env.spans.length,0);
      assert.deepEqual(dark.frame.fronts,[]);
      assert.deepEqual(read(there.id).frame.fronts.filter(h=>h.section===there.id),outward);
    }
    assert.deepEqual(sharedEdge(map,route),joint);
    // 走到桥下并不能直接去对岸。可见的是桥台的承载面，既无邻段身份，也没有新的出口。
    bridge.space.foot=point(bridge.space.decks.find(d=>d.id==='bank')!);
    const {frame,env}=read(bridge.id);
    assert.equal(frame.sections.length,1);
    assert.equal(frame.edges.length,0);
    assert.ok(frame.abutments?.length);
    const roads=quay.space.decks[0]!.extensions!;
    const paving=[...roads[route.id]!,...(roads[route.id+'/edges']??[])].map(p=>worldPoint(map,quay.id,p));
    for(const p of frame.abutments) {
      assert.deepEqual(Object.keys(p).sort(),['x','y','z']);
      assert.ok(paving.some(q=>q.y===env.world(p).y && gap(q,env.world(p))<.0001));
      assert.ok(env.springs.some((q:Point)=>q.y===p.y && gap(q,p)<.0001));
    }
    const dark=read(bridge.id,false);
    assert.equal(dark.frame.abutments,undefined);
    assert.equal(dark.env.stream,null);
  }
});

test('同中心的高台用路外柱，保留真正可选的两层。增设低梁需要重新验净高',()=>{
  const s=firstSpace('bank','低岸','wild'),base=s.decks[0]!;
  const upper={...base,id:'ridge',name:'高岸',y:10,halfWidth:2};
  s.decks.push(upper);
  const view=scene(s,'wild'),env=environmentFor(view);
  const d=env.decks.find((p:{deck:string})=>p.deck==='ridge');
  const anchors=supportFrame(env,d);
  assert.equal(anchors.length,4);
  for(const a of anchors) {
    assert.ok(a.span>0);
    assert.ok(!contains(env.decks[0],a.foot,a.size/2));
    close((d.y-a.anchor.y)*lift,slabDepth);
  }
  const bays=terraceBays(env,d,anchors);
  assert.equal(bays.length,4);
  for(const b of bays) {
    const [a,c]=b.ends.map((i:number)=>anchors[i]?.corner);
    assert.ok(a && c,'券肩必须有相邻的两个真实支承');
    assert.ok(a.x===c.x || a.z===c.z);
    close(b.x,(a.x+c.x)/2);close(b.z,(a.z+c.z)/2);
    assert.ok(b.drop>0 && 10*lift-slabDepth-b.drop>=bodyHeight);
  }
  const span={x:0,y:10,z:0,kind:'bridge',width:23,depth:3};
  const ribs=bridgeArches(env,span,bridgePlan(env,span));
  assert.ok(ribs.length);
  for(const rib of ribs) if(Math.abs(rib.u)<rib.width/2+4.5) {
    assert.ok(10*lift-slabDepth-rib.drop>=bodyHeight);
  }
  assert.equal(surfaceAt(s,origin).cover?.kind,'floor');
  assert.equal(surfaceAt(s,{x:0,y:10,z:0}).exposed,true);
  assert.equal(env.weatherAt(origin).exposed,false);
  assert.equal(env.weatherAt(upper).exposed,true);
  s.barriers=[{...origin,y:4,width:.35,depth:1,height:.22,kind:'beam'}];
  assert.ok(surfaceAt(s,origin).clearance!<bodyHeight);
  assert.equal(surfaceAt(s,origin).headroom,false);
});

test('外移托臂遇同列下桥与高踏步逐皮收分，柱脚避开堵角实体',()=>{
  const d={...origin,width:11,depth:9,y:10};
  const low={...d,y:0};
  const corner={x:-5.31,y:0,z:-4.31,width:1.3,depth:1.3};
  const env={base:-2,layer:[low,d],spans:[],doors:[],solids:[corner]};
  const supports=supportFrame(env,d);
  assert.equal(supports.length,4);
  const a=supports.find((p:{corner:Point})=>p.corner.x<0 && p.corner.z<0)!;
  assert.ok(!contains(corner,a.anchor,.45) && !contains(low,a.anchor,.45));
  assert.ok(a.span>1 && a.span<3.24);
  const middle={x:(a.corner.x+a.anchor.x)/2,z:(a.corner.z+a.anchor.z)/2,y:2,width:.6,depth:.6};
  const tiers=bracketProfile({...env,spans:[middle]},d,a,1.94);
  assert.ok(tiers.length>=2);
  close(tiers[0]!.top,-slabDepth);
  for(let i=1;i<tiers.length;i++) {
    const p=tiers[i-1]!,c=tiers[i]!;
    close(p.bottom,c.top);
    assert.ok(c.reach<p.reach && c.depth<p.depth);
  }
  close((d.y-middle.y)*lift+tiers.at(-1)!.bottom,2.12);
  assert.deepEqual(bracketProfile({...env,layer:[low,d,{...middle,y:4}]},d,a,1.94),[]);
});

test('通向露台时只有已照亮的接驳面保留台沿，途中不取上层陈设',()=>{
  for(const side of sides) {
    const s=firstSpace('walk','底层','town');
    const rig=buildPassage(point(gate(s,side)),side,'stairs');
    s.decks.push({...s.decks[0]!,style:'terrace',id:'high',name:'露台',y:10});
    s.links.push({from:'entry',to:'high',side,access:'stairs',way:'up',path:rig.steps.map(t=>t.p)});
    s.foot=rig.steps.find(step=>step.p.y===8)!.p;
    const v=scene(s),env=environmentFor(v);
    assert.equal(v.space.deck,null);
    assert.deepEqual(v.space.parts,[]);
    const rim=v.space.landings.find(d=>d.id==='high');
    assert.ok(rim?.terrace && !('name' in rim) && !('layout' in rim));
    assert.equal(env.decks.filter((d:{terrace:boolean})=>d.terrace).length,1);
    assert.ok(gridFor(env).edges.some((e:{p:{sheet:{terrace:boolean}};stair:boolean})=>e.p.sheet.terrace && !e.stair));
    s.seen.push('high');
    const dark=spatial(s,false);
    assert.ok(dark.landings.some(d=>d.id==='high') && dark.landings.every(d=>!('terrace' in d)));
    s.foot=rig.steps.at(-1)!.p;
    const top=scene(s);
    assert.equal(top.space.deck?.style,'terrace');
    assert.ok(top.space.landings.every(d=>!d.terrace));
  }
});

test('宽窄相邻区段按世界格拼缝。纹理起点不因切换所在段跳动',()=>{
  const s=firstSpace('wide','宽街','town'),d=s.decks[0]!;
  d.halfWidth=6;d.halfDepth=4;
  d.extensions={way:[{x:7,y:0,z:0},{x:8,y:0,z:0}]};
  const v=scene(s),o={x:200,y:10,z:-22};
  v.frame.origin=o;v.frame.sections[0]!.origin=o;
  const b=firstSpace('small','窄街','town');
  b.decks[0]!.halfWidth=2;
  v.frame.sections.push({id:'b',origin:{...o,x:211},surfaces:spaceSurfaces(b),covers:[]});
  const env=environmentFor(v);
  const grid=gridFor(env);
  assert.equal(grid.cells.size,13*9+2+5*7);
  for(const i of [6,7,8]) {
    const p={x:i,y:0,z:0};
    assert.ok(grid.at(i,0,0) && grid.at(i+1,0,0));
    assert.ok(!grid.edges.some((e:{p:Point;side:Side})=>e.side==='east' && e.p.x===p.x && e.p.z===0));
    assert.deepEqual(env.local(env.world(p)),p);
    assert.equal(grain(o,i,0),grain(v.frame.sections[1]!.origin,i-11,0));
  }
  assert.deepEqual([widthOfSupport(s),surfaceAt(s,{x:8,y:0,z:0}).support?.kind],[13,'street']);
});
function widthOfSupport(s:Space) {return supportPlanes(s)[0]!.width;}

test('踏步、转台、爬梯和地门取自 B1033 数据。开井不生虚构遮雨板',()=>{
  for(const access of ['stairs','straight','ladder'] as const) {
    const space=firstSpace('step','下层','wild');
    const base=point(gate(space,'north'));
    const rig=buildPassage(base,'north',access);
    space.decks.push({...space.decks[0]!,id:'high',name:'上层',y:10});
    space.links.push({from:'entry',to:'high',side:'north',access,way:'up',path:rig.steps.map(t=>t.p)});
    const surfaces=supportPlanes(space).filter(p=>p.link===0);
    const relevant=rig.surfaces.filter(t=>!['back','beam','frame'].includes(t.part));
    assert.equal(surfaces.length,relevant.length);
    for(const [i,t] of relevant.entries()) {
      const p=surfaces[i]!;
      assert.deepEqual(point(p),point(t));
      assert.deepEqual([p.kind,p.width,p.depth,p.thickness],[t.part,t.width,t.depth,t.thickness]);
      assert.deepEqual(p.normal,{x:0,y:1,z:0});
    }
    if(access!=='ladder') {
      assert.ok(surfaces.some(p=>p.kind==='tread'));
      assert.ok(surfaces.some(p=>p.kind==='landing'));
      continue;
    }
    assert.ok(surfaces.some(p=>p.kind==='rung' && p.material==='metal'));
    assert.ok(!surfaces.some(p=>p.kind==='hatch'));
    space.links[0]!.closed=true;
    const sealed=supportPlanes(space).find(p=>p.kind==='hatch')!;
    assert.ok(sealed);
    assert.ok(layersAt(rainLayers(space),{...sealed,y:0}).some(c=>c.material==='wood'));
  }
  for(const id of ['WAY-05','WAY-06','WAY-13','WAY-14']) {
    const row=sceneOrders.get(id) as {batch:string;version:number};
    assert.equal(row.batch,'B1033');
    assert.equal(row.version,id==='WAY-05'||id==='WAY-06'?2:1);
  }
});

test('跨段查雨按场景坐标。暗处不公开房子、补充桥面或溪谷，局部插灯同样收窄',()=>{
  const s=create('另一片檐影',library);
  const space=here(s).space,layout=sceneOf(s.map,s.at).layout!;
  const p=space.foot;
  const o=layout.origins[s.at]!;
  o.x+=107;o.z-=91;
  space.covers=[{...p,y:p.y+8,width:2,depth:2,kind:'eave'}];
  const world=worldPoint(s.map,s.at,p);
  const found=sceneSurfaceAt(s.map,s.at,world);
  assert.ok(found?.support);
  assert.deepEqual(point(found.support),world);
  assert.equal(found.cover?.kind,'eave');
  assert.deepEqual(point(found.cover!),{...world,y:world.y+8});
  const adjacent={x:o.x+32,y:o.y-10,z:o.z+16};
  // 邻檐低于本段八单位的檐面，只有两者同时纳入遮蔽时才会先遇到邻檐。
  const over:Cover={kind:'eave',width:2,depth:2,x:p.x-32,y:p.y+17,z:p.z-16};
  const neighbour={id:'other',origin:adjacent,surfaces:[],covers:[over]};
  const local=scene(space);
  const frame={...local.frame,origin:o,sections:[neighbour]};
  const env=environmentFor({...local,frame}),rain=env.weatherAt(p);
  assert.equal(rain.cover?.kind,'eave');
  close(rain.clearance!,7*lift-.14);
  assert.equal(rain.cover?.section,'other');
  assert.notEqual(env.weatherAt({...p,x:p.x+2}).cover?.section,'other');
  const unlit=environmentFor({...local,frame,here:{...local.here,lit:false}});
  assert.equal(unlit.levels.length,0);
  const cover:Cover={...p,y:10,width:5,depth:1,kind:'bridge'};
  const dark=componentFrame(space,spatial(space,false),false,[],s.at);
  for(const a of Object.values(dark)) if(Array.isArray(a)) assert.equal(a.length,0);
  assert.equal(dark.stream,null);
  const lit=scene(space);
  const screened=environmentFor({...lit,wilderness:{bridge:null,stream:null},
    frame:{...lit.frame,sections:[{...lit.frame.sections[0]!,covers:[cover]}]}});
  assert.equal(screened.spans.length,0);
  assert.equal(screened.stream,null);
  for(const source of ['dark','stake']) {
    const hidden=environmentFor({...lit,here:{...lit.here,source,lit:source==='stake'},
      wilderness:{bridge:cover,stream:{...p,crossing:cover}}});
    assert.equal(hidden.allowed,false);
    assert.equal(hidden.stream,null);
    for(const a of [hidden.spans,hidden.layer,hidden.levels,hidden.doors,hidden.houses,hidden.windows]) assert.equal(a.length,0);
  }
});

test('操作面跟随转向，插灯的建议与实物共用底心，熄灭只改发光状态',()=>{
  const s=firstSpace('fixtures','工房','town'),d=s.decks[0]!;
  d.layout.items=[{id:'counter',x:4,y:2,angle:90}];
  const parts=assembleSpace(s);
  const item=parts.mounts[0]!;
  assert.equal(item.size.width,1);assert.equal(item.size.depth,2);
  assert.deepEqual(item.front,parts.interactions[0]!.front);
  assert.ok(supportedFace(d,parts.interactions[0]!));
  assert.notEqual(mountKey('b',d.id,'item',item.id,item.at),mountKey('a',d.id,'item',item.id,item.at));
  for(const facing of sides) {
    const foot={x:-4,y:10,z:2},front=located(foot,facing,0,1);
    const seat={deck:'ridge',foot,front,facing,lift:1.05,radius:3,remaining:12};
    const preview=stakeMount(seat),placed=stakeMount({...seat,remaining:0});
    assert.ok(preview && placed);
    assert.deepEqual({...preview,remaining:0},placed);
    assert.deepEqual(preview.size,{width:.48,height:1.2,depth:.48});
    close((preview.core.y-foot.y)*lift,seat.lift);
    assert.ok((preview.grip.y-foot.y)*lift<=1.2);
    close(preview.base+.177*preview.scale,seat.lift);
    assert.ok(preview.base+.609*preview.scale<=preview.size.height);
    assert.equal(stakeMount({...seat,front:origin}),null);
  }
});

test('街口保留门前净宽，沿街分层不放大门扇。街屋和外檐不能跟着转镜挪位',()=>{
  const state=create('铜盘和横街',library),first=observe(state,library);
  const street=environmentFor(first);
  assert.ok(street.gates.length && street.houses.length);
  for(const gate of street.gates) {
    const edge=first.frame.edges.find(e=>e.kind==='boundary' && e.side===gate.side)!;
    const p=located(street.local(edge.gate),gate.side,0,1.78);
    assert.ok(gap(p,gate.at)+.5<gate.clear/2);
    assert.ok(gate.piers.every((q:Point & {width:number;depth:number})=>!contains(q,p,.5)));
    assert.ok((gate.lintel.y-p.y)*lift>bodyHeight && gate.height>bodyHeight*3);
    assert.equal(street.shadeAt(p)[0]?.kind,'roof');
  }
  for(const h of street.houses) {
    assert.ok(h.floors>=1 && h.floors<=3);
    assert.ok(h.height-2.72*(h.floors-1)>=3.179);
    close((h.roof.y-h.at.y)*lift,h.height+h.crest);
    if(h.flue) {
      const {cap,base}=h.flue;
      assert.ok(!h.shed && contains(h.body,base,-.37));
      assert.ok(contains(h.roof,cap,-.37));
      assert.ok(cap.y>h.roof.y && base.y<heightAt(h.roof,base).y);
      close((cap.y-base.y)*lift,base.height);
      assert.ok(street.solids.includes(base));
      assert.equal(street.shadeAt({...cap,y:base.y})[0]?.id,cap.id);
    }
    const plan=roofPlan(h,first.ground);
    close(plan.step*plan.n,h.width+.14);
    close(plan.bands*plan.ratio*Math.hypot(2,plan.nativeRise),plan.length);
    close(plan.length*Math.sin(plan.fold+Math.atan2(plan.nativeRise,2)),h.crest);
    if(!h.near) assert.ok(!h.door && !plan.fitted);
    if(h.door) assert.ok(h.door.lintel<h.height && !contains(h.body,h.door.front));
  }
  here(state).space.facing='east';
  const next=environmentFor(observe(state,library));
  assert.deepEqual(next.gates,street.gates);
  assert.deepEqual(next.houses,street.houses);
  const lots=edgeLots(first,street);
  assert.deepEqual(edgeLots(observe(state,library),next),lots);
  for(const lot of lots) {
    assert.ok(!street.layer.some((q:Point & {width:number;depth:number})=>contains(q,lot.at,.75)));
    assert.equal(lot.use==='display',!!lot.node);
  }
});

test('市棚和转角廊每段两榀以上，转角共柱，避开格心通路、门前和排水管',()=>{
  let sheets=0,shared=0;
  for(let i=0;i<8;i++) {
    const s=create('檐下退雨'+i,library);
    for(const site of Object.values(s.map.sites)) {
      if(!site.space.covers?.some(c=>c.kind==='canopy')) continue;
      s.at=site.id;
      const view=observe(s,library),env=environmentFor(view);
      const plans=canopyPlans(env,view.space.marks.filter(m=>!['person','foe'].includes(m.role)));
      const feet=new Set<string>();
      assert.equal(plans.size,site.space.covers.filter(c=>c.kind==='canopy').length);
      for(const [id,bays] of plans) {
        const line=eaveLines(site.space).find(e=>e.id===id)!;
        // 整棚退隐时排架仍承托檩条，不能只登记跟着布面一起消失的檐槽。
        for(const siteName of ['canopy/frame/'+line.id,'canopy/cloth/'+line.id,'eaves/'+line.id])
          assert.ok(construction.drainage.sites.some(prefix=>siteName.startsWith(prefix)),siteName);
        assert.ok(bays.length>=2);
        const sheet=env.levels.find((p:Cover & {id?:string})=>p.kind==='canopy' && p.id+'/'+line.side===id)!;
        const along=line.side==='east'||line.side==='west';
        const depth=along?sheet.width:sheet.depth,width=along?sheet.depth:sheet.width;
        const height=Math.min(.27,depth*.16),h=(sheet.y-line.drain.y)*lift;
        const fabric=canopyCloth(width,depth,height,bays.map((p:{x:number})=>p.x));
        close(fabric[0]!.left,-width/2);
        close(fabric.at(-1)!.right,width/2);
        for(const [i,part] of fabric.entries()) {
          assert.ok(part.span>0 && part.bands>0);
          for(const u of [0,.25,.5,.75,1]) for(const v of [0,.25,.5,.75,1]) {
            const [x,y,z]=part.surface(u,v);
            close(x,part.left+u*part.span);
            close(z,(v-.5)*depth);
            assert.ok(h+y>bodyHeight+.38,'棚布下垂后仍留通行净高');
            const top=height*(1-v)-.057;
            if(!v||v===1||!u||u===1) close(y,top);
            else assert.ok(y<top && y>top-.31,'跨间有下垂，端点留在檩条');
            if(!u&&i) assert.deepEqual(part.surface(0,v),fabric[i-1]!.surface(1,v));
          }
        }
        sheets++;
        for(const bay of bays) for(const leg of [bay.near,bay.far]) {
          const {at}=leg;
          assert.equal(at.y,line.drain.y);
          close(Math.abs(at.x-Math.round(at.x)),.5);
          close(Math.abs(at.z-Math.round(at.z)),.5);
          assert.ok(.5-.122>.53/2 && gap(at,line.outlet)>=.34);
          for(const door of env.doors) assert.ok(gap(at,door.front)>=1.1);
          assert.equal(feet.has(position(at)),!!leg.shared);
          if(leg.shared) shared++;
          else assert.ok(leg.head>bodyHeight+.61);
          feet.add(position(at));
        }
      }
    }
  }
  assert.ok(sheets>=32 && shared>0);
});

test('独立上厅先查顶板和外墙。柱间五联拱的实色、铅条、肩墙和遮雨高度共用一个洞口',()=>{
  const s=firstSpace('长窗','石室','stone'),d=s.decks[0]!;
  Object.assign(d,{halfWidth:6,halfDepth:5,y:10});
  s.foot={...origin,y:10};
  const tall=roomHeight(s,d),w=openingsFor(s,d).find(w=>w.tracery)!;
  assert.ok(tall>=7.2 && w.width>=3.6 && w.height>=5.58);
  close((w.y-d.y)*lift,.9);
  close(.9+w.height+.72,tall);
  close((rainLayers(s).find(c=>c.kind==='roof')!.y-d.y)*lift,tall);
  assert.equal(traceryAt(w,w.width*.48,w.height-.07),-1);
  assert.equal(traceryAt(w,w.width*.1,.55),0);
  assert.ok(traceryAt(w,0,(w.height-w.width/2)/12)>0);
  s.covers=[{...origin,y:20,kind:'floor',width:13,depth:11}];
  close(roomHeight(s,d),3.06);
  assert.ok(!openingsFor(s,d).some(w=>w.tracery));
});

import {restoreCreek} from './fixtures/wild-route.ts';
test('旧档野地的山口、灯外遮蔽、桥边横移和高台来自同一布局。无光时不给出高桥与岩脊',()=>{
  const s=create('穿石谷',library);
  const read=()=>observe(s,library);
  assert.ok(resolve(s,{type:'lamp'},library).turn);
  assert.ok(resolve(s,read().exits.find(e=>e.kind==='boundary')!.action,library).turn);
  restoreCreek(s,library);
  const land=here(s).space,seen=read();
  assert.equal(seen.wilderness?.landmark,null);
  const hike=(toDeck:string)=>{
    const c=read().space.connections.find(c=>c.toDeck===toDeck)!;
    assert.ok(resolve(s,{type:'walk',to:c.to,at:seen.frame},library).turn);
  };
  if (read().space.connections.some(c=>c.toDeck==='approach')) hike('approach');
  hike('fork');hike('creek');
  const low=read(),env=environmentFor(low);
  assert.ok(env.tower && env.ridges.length>0 && env.tower.height>=7.92);
  for(const ridge of env.ridges) for(const t of ridge.tiers) {
    assert.ok(Math.abs(t.x-ridge.box.x)+t.width/2<=ridge.box.width/2+.0001);
    assert.ok(Math.abs(t.z-ridge.box.z)+t.depth/2<=ridge.box.depth/2+.0001);
    assert.ok(env.shadeAt(t).some((c:Point)=>Math.abs((c.y-t.y)*lift-t.height)<.001));
  }
  for(const ridge of env.ridges) {
    const {width,depth,side}=ridge.box;
    const across=['east','west'].includes(side),span=across?depth:width,limit=(across?width:depth)*.5;
    const courses=[0,1,2].map(k=>ridgeCuts(ridge,k));
    for(const [k,band] of courses.entries()) {
      close(band[0]!.u,-span/2);close(band.at(-1)!.u,span/2);
      for(const [i,p] of band.entries()) {
        assert.ok(p.high>p.low && p.back>p.front);
        assert.ok(!i || p.u>band[i-1]!.u);
        assert.ok(p.front>=-limit-.0001 && p.back<=limit+.0001);
        if(k) close(p.low,courses[k-1]![i]!.high);
      }
    }
  }
  assert.ok(resolve(s,{type:'lamp'},library).turn);
  const dark=read();
  assert.deepEqual(dark.wilderness?.cliffs,[]);
  assert.equal(dark.wilderness?.landmark,null);
  assert.deepEqual(environmentFor(dark).ridges,[]);
  assert.ok(resolve(s,{type:'lamp'},library).turn);
  hike('bank');hike('ridge');hike('peak');hike('summit');
  assert.equal(read().frame.foot.y,20);
  assert.deepEqual(read().wilderness?.landmark,low.wilderness?.landmark);
  hike('peak');hike('ridge');
  const embankment=environmentFor(read()),arches=causewayBays(embankment);
  assert.ok(arches.length>=2);
  for(const b of arches) {
    assert.ok(!b.source.bridge && b.source.kind==='hall' && b.width>=1);
    for(const q of embankment.layer) if(q.y<b.y &&
      Math.abs(q.x-b.x)<(q.width+(b.alongZ?b.depth:b.width))/2 &&
      Math.abs(q.z-b.z)<(q.depth+(b.alongZ?b.width:b.depth))/2)
      assert.ok((b.y-q.y)*lift-.25-b.drop>=bodyHeight);
  }
  const link=land.links.find(l=>l.from==='slope' && l.to==='ridge')!;
  const i=Math.floor(link.path.length/2),tiles=navigation(land)!;
  const stops=sideLanes(link).map(lane=>lane[i-1]!);
  assert.equal(stops.length,2);
  for(const p of stops) {
    assert.ok(tiles.get(position(p))?.exits.includes(position(link.path[i]!)));
    assert.ok(resolve(s,{type:'walk',at:seen.frame,to:position(p)},library).turn);
    assert.equal(supportAt(land)?.step,i);
    assert.equal(surfaceAt(land).material,'metal');
    assert.ok(environmentFor(read()).onSpan(p));
  }
  hike('slope');
});

test('原票与新增装配件分列，组合验图只留在资料清单中',()=>{
  const mounted=new Set<string>(Object.values(sceneUses).flat());
  const proofs=Object.values(proofOrders).flat();
  assert.equal(proofs.length,6);
  assert.equal(mounted.size,126);
  assert.equal(sceneOrders.size-mounted.size,1028);
  for(const id of proofs) assert.ok(!mounted.has(id) && !sceneOrders.has(id));
  for(const id of mounted) {
    const info=sceneOrders.get(id) as {batch:string;version:number};
    assert.equal(sceneEdition(info.batch,id),info.version);
  }
  assert.equal(Object.keys(construction).length,17);
  for(const k of ['gate','ridge','monument','vault','skyline','stall']) assert.ok(Object.hasOwn(construction,k));
  for(const [name,p] of Object.entries(construction)) {
    assert.ok(sceneFiles.includes('scene-assets/'+p.file+'.js'),name);
    assert.ok(p.sites.length && p.anchor && p.fallback && p.version>0);
  }
  for(const p of Object.values(finishResponse)) for(const v of Object.values(p)) assert.ok(v>=0 && v<=1);
  assert.ok(finishResponse.water.roughness<finishResponse.earth.roughness);
});
