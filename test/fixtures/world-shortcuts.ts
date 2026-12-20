import {checkStep} from './world-space.ts';
import assert from 'node:assert/strict';
import {planRoom} from '../../src/world/annex.ts';
import {validAction} from '../../src/world/commands.ts';
import {library as kit} from '../../src/world/library.ts';
import {pickFrom} from '../../src/world/map.ts';
import {options} from '../../src/world/objects.ts';
import {plan} from '../../src/world/planning.ts';
import {create,observe,resolve,type State,type Action} from '../../src/world/simulation.ts';
import {atDeck,detourPreview,passagePreview,position,type Way} from '../../src/world/space.ts';
import {doorsFit} from '../../src/world/doors.ts';
import {sectionFits,validSpace} from '../../src/world/scene-space.ts';
import {inspect} from './world-space.ts';

const count=Number(process.argv[2]??240),prefix=process.argv[3]??'走近路';
assert.ok(Number.isSafeInteger(count) && count>0,'请输入正整数场景数量。');
const ways:Way[]=['north','east','south','west','up','down'];
const reverse={north:'south',south:'north',east:'west',west:'east',up:'down',down:'up'} as const;
const templates=kit.places.filter(p=>p.kind==='room');
const directions=new Set<Way>(),sides=new Set<Way>(),styles=new Set<string>();
const stats={initial:0,street:0,piecemeal:0,whole:0,original:0,terrace:0,rejected:0,blocked:0,moved:0,
  actions:0,steps:0,stairs:0,passages:0,midway:0,paid:0,stored:0,signs:0,dark:0};
const site=(s:State)=>s.map.sites[s.at]!,room=(s:State)=>atDeck(site(s).space)!;
const view=(s:State)=>observe(s,kit);
function apply(s:State,a:Action) {
  const before=site(s).space.foot;
  assert.ok(validAction(a,kit));
  const result=resolve(s,a,kit);
  assert.ok(result.turn,JSON.stringify({seed:s.seed,a,reason:result.reason}));
  let p=before;
  for(const q of result.turn.path??[]) {
    checkStep(p,q,site(s).space.links);
    assert.ok(Math.abs(p.y-q.y)<=1,s.seed);
    assert.equal(q.key,position(q));
    p=q;
  }
  return result.turn;
}

function clearDoor(s:State,destination:string) {
  const door=view(s).blockedDoors.find(d=>d.destination===destination);
  if(!door) return false;
  const angle=37;
  const spot=options(site(s).space,door.id,angle).find(p=>p.clearsDoor);
  if(!spot) return false;
  apply(s,{type:'arrange',id:door.id,x:spot.x,y:spot.y,angle});
  assert.ok(view(s).shortcuts.some(c=>c.name===destination),s.seed);
  return true;
}

function findLoop(index:number) {
  const seed=prefix+index,pick=pickFrom(seed+'/回环'),group=index%4,base=create(seed,kit);
  const name=pick(['制鞋铺','装订铺','杂货店','画室'])+index,template=pick(templates).id;
  const layout={furniture:['crate','stool','basket'],rules:[]};
  const sign=pick(kit.signs),motive=pick(kit.errands).id;
  const go=(s:State)=>apply(s,{type:'go',to:view(s).exits.find(p=>p.name===name)!.id});
  apply(base,{type:'lamp'});
  if(group===0) {
    apply(base,{type:'go',to:view(base).exits.find(p=>base.map.sites[p.id]!.kind==='room')!.id});
    stats.initial++;
  } else if(group===1) {
    apply(base,{type:'walk',to:pick(view(base).space.connections).to});
    stats.street++;
  } else if(group===2) {
    const proposal=plan(base,kit,{name,template,layout},true);
    assert.ok(proposal.action && !proposal.fallback,seed);
    apply(base,proposal.action);go(base);stats.piecemeal++;
  } else stats.whole++;

  // 一段路沿一个轴，第二段换轴，第三段折回。第一段可沿用楼里已有的门。
  // 只尝试在当前布局可行的组合，舍弃的尝试留在临时副本。
  const firstKnown=view(base).space.connections.filter(c=>group===0 || group===1 && c.toDeck!=='entry');
  const start=Math.floor(index/4)%ways.length;
  const order=[...ways.slice(start),...ways.slice(0,start)];
  for(const first of new Set([...firstKnown.map(c=>c.way),...order])) for(const second of order) {
    if(first===second || first===reverse[second]) continue;
    const s=structuredClone(base),legs=[first,second,reverse[first]];
    const zones=legs.map((way,i)=>({id:'r'+i,name:'侧间'+index+'号'+i,way,from:i===0?'entry':'r'+(i-1),
      style:pick(['stone','timber','terrace']),layout,...(i===2?{clues:[{on:'basket',sign:sign.id,leads:'r1'}]}:{})}));
    if(group===3) {
      const proposal=plan(s,kit,{name,template,layout,zones,event:{speaker:'entry',zone:'r2',on:'basket',motive}},true);
      if(!proposal.action || proposal.fallback) {stats.rejected++;continue;}
      apply(s,proposal.action);go(s);
    }
    const startRoom=room(s),rooms=[startRoom.name],job=view(s).job;
    if(group===3) {
      assert.ok(job);apply(s,{type:'accept',id:job.id});
      apply(s,{type:'store',id:'crate',item:'prism'});apply(s,{type:'use',id:'resin'});
    }
    let original=false;
    for(const [j,z] of zones.entries()) {
      const old=j===0 && firstKnown.find(c=>c.way===first);
      if (old) original=true;
      else if(group!==3) {
        const level=z.way==='up'||z.way==='down'?z.way:'side';
        const spec=pick(kit.rooms.filter(r=>r.levels.includes(level)));
        const tryRoom=planRoom(s,kit,{name:z.name,way:z.way,purpose:spec.name,style:pick(spec.styles),event:'clue'},true,true);
        if (!tryRoom.action) {assert.equal(tryRoom.reason,'blocked_layout',seed);break;}
        apply(s,tryRoom.action);
      }
      const target=old?old.name:z.name;
      const step=view(s).space.connections.find(c=>c.name===target);
      assert.ok(step,seed+' '+target);apply(s,{type:'walk',to:step.to});
      rooms.push(room(s).name);
    }
    if(rooms.length!==4) {stats.rejected++;continue;}
    const offer=()=>view(s).shortcuts.find(r=>r.name===startRoom.name);
    let choice=offer();
    if(!choice) {
      const before=structuredClone(site(s).space);
      const denied=resolve(s,{type:'shortcut',from:s.at,zone:room(s).id,to:startRoom.id},kit);
      assert.equal(denied.reason,'blocked_layout');assert.deepEqual(site(s).space,before);
      stats.blocked++;
      if(!clearDoor(s,startRoom.name)) {
        const follow=(stop:string)=>apply(s,planRoom(s,kit,{name:stop},true).existing!.step!.action);
        for(const stop of rooms.slice(0,-1).reverse()) follow(stop);
        if(!clearDoor(s,rooms.at(-1)!)) continue;
        for(const stop of rooms.slice(1)) follow(stop);
      }
      choice=offer();assert.ok(choice,seed);stats.moved++;
    }
    assert.equal(choice.way,reverse[second]);assert.equal(choice.legs,3);
    if(original) stats.original++;
    if(startRoom.style==='terrace' || room(s).style==='terrace') stats.terrace++;
    for(const d of site(s).space.decks) if(rooms.includes(d.name)) styles.add(d.style);
    return {s,rooms,choice,task:group===3?job:null};
  }
  throw Error(seed+' 没有可行的回环');
}

for(let i=0;i<count;i++) {
  const {s,rooms,choice,task}=findLoop(i),{seed}=s;
  const act=(a:Action)=>{
    const turn=apply(s,a);stats.steps+=turn.path?.length??0;stats.actions++;return turn;
  };
  const walk=(name:string)=>{
    const c=view(s).space.connections.find(c=>c.name===name);
    assert.ok(c,seed+' 找不到 '+name);
    act({type:'walk',to:c.to});assert.equal(room(s).name,name);
  };
  const [start,a,b,end]=rooms as [string,string,string,string];
  const clue=room(s).clues![0]!;
  if(clue.on==='chest') act({type:'lid',open:true});
  act({type:'study',id:clue.on});stats.signs++;
  assert.ok(view(s).space.facts.includes('记号指向'+b));
  const old=structuredClone(site(s).space),jobs=structuredClone(s.jobs);
  const before=planRoom(s,kit,{name:start},true).existing!.step!;
  assert.ok(before.label.endsWith(b));
  if(task) {
    assert.equal(view(s).errandStep?.to,before.action.to);
    assert.deepEqual(view(s).deposits[0]?.step?.action,before.action);
  }
  const {ticks,fuel}=s;
  act(choice.action);
  const space=site(s).space,passage=passagePreview(space),detour=detourPreview(space);
  assert.deepEqual(detour.via.map(v=>v.name),[b,a]);
  assert.equal(detour.legs,3);assert.equal(detour.paths.length,3);
  assert.deepEqual(space.links.slice(0,-1),old.links);assert.deepEqual(space.decks,old.decks);
  assert.deepEqual(space.foot,old.foot);assert.deepEqual(s.jobs,jobs);
  assert.deepEqual(space.portals,old.portals,seed+' 近路不得移动另一侧门位');
  assert.ok(validSpace(space) && sectionFits(s.map,s.at) && doorsFit(s.map,s.at),seed);
  inspect(space,seed);
  const direct=planRoom(s,kit,{name:start},true).existing!.step!;
  assert.equal(direct.action.to,position(passage.path.at(-1)!));
  if(task) {
    assert.equal(view(s).errandStep?.to,direct.action.to);
    assert.deepEqual(view(s).deposits[0]?.step?.action,direct.action);
  }
  directions.add(choice.way);
  if(choice.way==='up'||choice.way==='down') {sides.add(choice.side);stats.stairs++;}
  else stats.passages++;
  const mid=Math.floor(passage.path.length/2);
  const first=act({type:'walk',to:position(passage.path[mid]!)});
  assert.deepEqual(first.path!.slice(-mid).map(p=>p.key),passage.path.slice(1,mid+1).map(position));
  if(i%2) act({type:'lamp'});
  const half=view(s);
  if(!half.here.lit) stats.dark++;
  assert.equal(half.space.deck,null);assert.deepEqual(half.shortcuts,[]);
  for(const [name,p] of [[start,passage.path.at(-1)!],[end,passage.path[0]!]] as const) {
    assert.equal(half.roomRoutes.find(r=>r.name===name)?.step?.action.to,position(p));
  }
  const rest=act(direct.action);
  assert.deepEqual(rest.path!.map(p=>p.key),passage.path.slice(mid+1).map(position));stats.midway++;
  assert.equal(room(s).name,start);
  if(i%2) act({type:'lamp'});
  if(task) {
    const jug=s.jug;
    assert.ok(view(s).job?.ready && view(s).here.roomLight);
    act({type:'take',id:'crate',item:'prism'});stats.stored++;
    act({type:'report',id:task.id});assert.equal(s.jug,jug+task.reward);stats.paid++;
  }
  walk(a);walk(b);walk(end);walk(start);walk(end);
  assert.ok(view(s).space.facts.includes('记号指向'+b));
  assert.equal(s.ticks,ticks);assert.equal(s.fuel,fuel);
}
if(count>=120) {
  assert.equal(directions.size,6);assert.equal(sides.size,4);assert.equal(styles.size,3);
  assert.ok(stats.paid && stats.original && stats.terrace && stats.blocked);
}
console.log({prefix,count,...stats,directions:directions.size,sides:sides.size,styles:styles.size});
