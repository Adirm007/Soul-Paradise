import {checkStep} from './world-space.ts';
import assert from 'node:assert/strict';
import {planRoom} from '../../src/world/annex.ts';
import {validAction} from '../../src/world/commands.ts';
import {library} from './generated.ts';
import {pickFrom} from '../../src/world/map.ts';
import {options} from '../../src/world/objects.ts';
import {plan} from '../../src/world/planning.ts';
import {create,observe,resolve,type Action} from '../../src/world/simulation.ts';
import {atDeck,containers,position,roomAccess,type Way} from '../../src/world/space.ts';
import {doorsFit,roomFits} from '../../src/world/doors.ts';
import {sectionFits,validSpace} from '../../src/world/scene-space.ts';
import {inspect} from './world-space.ts';

const count=Number(process.argv[2]??360),prefix=process.argv[3]??'添一间屋';
const extendedSample=12;
assert.ok(Number.isSafeInteger(count) && count>0,'请输入正整数场景数量。');
const ways:Way[]=['north','east','south','west','up','down'];
const holders=[...containers],templates=library.places.filter(p=>p.kind==='room');
const directions=new Set<Way>(),styles=new Set<string>(),furniture=new Set<string>(),signs=new Set<string>();
const stats={added:0,actions:0,steps:0,checked:0,rejected:0,paid:0,kept:0,here:0,there:0,
  initial:0,proposed:0,town:0,terrace:0,moved:0,full:0,already:0,midway:0,suggested:0};

for (let i=0;i<count;i++) {
  const seed=prefix+i,pick=pickFrom(seed+'/探路'),s=create(seed,library),home=s.at;
  const view=()=>observe(s,library),where=()=>s.map.sites[s.at]!,room=()=>atDeck(where().space)!;
  const apply=(a:Action)=>{
    assert.ok(validAction(a,library),seed+' '+JSON.stringify(a));
    const start=where().space.foot;
    const result=resolve(s,a,library);
    assert.ok(result.turn,JSON.stringify({seed,a,reason:result.reason}));
    stats.actions++;
    let p=start;
    for(const q of result.turn.path??[]) {
      checkStep(p,q,where().space.links);
      assert.ok(Math.abs(p.y-q.y)<=1,seed);
      p=q;stats.steps++;
    }
    return result.turn;
  };
  const go=(name:string)=>{
    for(let j=0;j<where().space.decks.length;j++) {
      const r=view().roomRoutes.find(r=>r.name===name);
      if (r?.here) return;
      assert.ok(r?.step,seed+' 无法到达 '+name);
      apply(r.step.action);
    }
    assert.equal(room().name,name,seed);
  };
  const group=Math.floor(i/3);
  apply({type:'lamp'});
  if (i%3===0) {
    stats.town++;
    apply({type:'walk',to:pick(view().space.connections).to});
  } else if (i%3===1) {
    stats.initial++;
    apply({type:'go',to:view().exits.find(p=>s.map.sites[p.id]!.kind==='room')!.id});
    if (i%2) apply({type:'walk',to:view().space.connections[0]!.to});
  } else {
    stats.proposed++;
    const on=holders[group%holders.length]!,via=ways[group%ways.length]!;
    const layout={furniture:[on,'counter','stool'],rules:[]};
    const idea={name:'小铺'+i,template:pick(templates).id,layout,zones:[{id:'next',name:'库房'+i,
      from:'entry',style:i%2?'timber':'stone',way:via,layout,
      clues:[{on,sign:pick(library.signs).id,leads:'entry'}]}]};
    const planned=plan(s,library,idea,true);
    assert.ok(planned.action && !planned.fallback,seed);
    apply(planned.action);
    apply({type:'go',to:view().exits.find(p=>p.name===idea.name)!.id});
    apply({type:'walk',to:view().space.connections[0]!.to});
    if(on==='chest') apply({type:'lid',open:true});
    apply({type:'study',id:on});apply({type:'store',id:on,item:'prism'});
    apply({type:'use',id:'resin'});
    const angle=pick([37,121,251,312]);
    const spot=options(where().space,on,angle)[0]!;
    assert.ok(spot,seed+' 无法斜放');
    apply({type:'arrange',id:on,x:spot.x,y:spot.y,angle});stats.moved++;
    if (on==='chest') apply({type:'lid',open:false});
  }
  const base=where(),entry=base.space.decks[0]!,start=room().name;
  // 留空取名时，每种用途都应能在可选方向试建。不能撞到旧门牌或未发现的房间。
  const seen=view();
  for (const r of seen.roomKinds) {
    const way=seen.roomWays.find(w=>r.levels.includes(w==='up'||w==='down'?w:'side'));
    if (!way) continue;
    const idea={name:r.suggestion,way,style:r.styles[0],purpose:r.name};
    const trial=planRoom(s,library,idea,true,true);
    assert.ok(trial.action && !trial.existing,JSON.stringify({seed,idea,reason:trial.reason}));
    stats.suggested++;
  }
  const original=structuredClone(base.space.portals);
  const oldTicks=s.ticks,oldFuel=s.fuel;
  const limit=group%6===0?extendedSample:base.space.decks.length+2;
  for(let j=0;base.space.decks.length<limit;j++) {
    // 先去眼前有路或已经见过的屋子。一间屋四面都占满了，不该挪门或挪家具。
    let current=view();
    const tried=new Set<string>();
    while (!current.roomWays.length) {
      tried.add(room().name);
      const next=current.roomRoutes.find(r=>!tried.has(r.name) && r.step);
      if(!next) break;
      go(next.name);current=view();
    }
    assert.ok(current.roomWays.length,seed+' 没有入口');
    if (room().style==='terrace') stats.terrace++;
    const old=structuredClone(base.space),from=room(),previous=s.jobs[s.at] && structuredClone(s.jobs[s.at]);
    const way=pick(current.roomWays),name='房间'+i+'号'+j;
    const level=way==='up'||way==='down'?way:'side';
    const part=pick(library.rooms.filter(r=>r.levels.includes(level)));
    const style=pick(part.styles),on=pick(holders),speaker=pick(['here','there']);
    const proposal=(j+group)%2?{name,way,style,purpose:part.name,event:'auto'}:{
      name,way,style,layout:{furniture:[on,'cot','stool'],rules:[{item:on,relation:'leftOf',target:'cot'}],facing:{[on]:'south'}},
      clue:{on,sign:pick(library.signs).id},event:{motive:pick(library.errands).id,speaker},
    };
    const result=planRoom(s,library,proposal,true,true);
    assert.ok(result.action,seed+' '+result.reason+' '+JSON.stringify(proposal));
    assert.deepEqual(base.space,old);
    const a=result.action,clue=a.idea.clue!,event=a.idea.event;
    assert.ok(clue);
    assert.equal(result.fallback,!!previous||base.kind!=='room',seed+' 意外丢失委托');
    assert.equal(!!event,!result.fallback);
    if(result.fallback) stats.kept++;
    if(event) stats[event.speaker]++;
    const blocked=ways.filter(w=>!current.roomWays.includes(w));
    if(blocked.length) {
      const denied=planRoom(s,library,{name,way:pick(blocked),style},true);
      assert.equal(denied.reason,'blocked_layout',seed);assert.ok(!denied.action);stats.rejected++;
    }
    apply(a);stats.added++;directions.add(way);styles.add(style);furniture.add(clue.on);signs.add(clue.sign);
    const space=base.space,deck=space.decks.at(-1)!,link=space.links.at(-1)!;
    assert.equal(space.decks.length,old.decks.length+1);
    assert.deepEqual(space.foot,old.foot);assert.deepEqual(space.links.slice(0,-1),old.links);
    assert.deepEqual(space.portals,original,seed+' 加房不得移动另一侧门位');
    assert.ok(validSpace(space) && sectionFits(s.map,s.at) && doorsFit(s.map,s.at),seed);
    for(const [k,d] of old.decks.entries()) {
      const after=space.decks[k]!;
      if (event?.speaker==='here' && d.id===from.id) {
        assert.equal(after.marks?.length,(d.marks?.length??0)+1);
        assert.deepEqual({...after,marks:d.marks},{...d,marks:d.marks});
      } else assert.deepEqual(after,d);
    }
    if (previous) assert.deepEqual(s.jobs[s.at],previous);
    inspect(space,seed);
    const job=s.jobs[s.at];
    if(event?.speaker==='here') apply({type:'accept',id:job!.id});
    const found=planRoom(s,library,{name},true).existing;
    assert.ok(found?.step && !found.visited && !found.here);stats.already++;
    if(!j) {
      const mid=link.path[Math.floor(link.path.length/2)]!;
      apply({type:'walk',to:position(mid)});stats.midway++;
      assert.equal(view().space.deck,null);assert.deepEqual(view().roomWays,[]);
      const path=view().roomRoutes.find(r=>r.id===found.id);
      assert.deepEqual(path?.step,found.step);
    }
    apply(found.step.action);
    assert.equal(room().id,deck.id);assert.equal(room().name,name);
    if(event?.speaker==='there') apply({type:'accept',id:job!.id});
    const text=library.signs.find(r=>r.id===clue.sign)!.text;
    assert.ok(!view().space.facts.includes(text));
    if(clue.on==='chest') apply({type:'lid',open:true});
    apply({type:'study',id:clue.on});stats.checked++;
    assert.ok(view().space.facts.includes(text+'记号指向'+from.name));
    if(event) {
      if (event.speaker==='here') go(from.name);
      assert.ok(view().job?.ready && !view().job?.paid);
      const souls=s.jug,reward=view().job!.reward;
      apply({type:'report',id:job!.id});stats.paid++;
      assert.equal(s.jug,souls+reward);assert.ok(view().job?.paid);
      go(name);
    }
  }
  if (base.space.decks.length===extendedSample) {
    const available=roomAccess(base.space,true,candidate=>roomFits(s.map,base,candidate)).ways;
    assert.deepEqual(view().roomWays,available);
    for(const way of ways){
      const trial=planRoom(s,library,{name:'再一间',way,style:'timber'},true);
      assert.equal(!!trial.action,available.includes(way),seed+' '+way);
      assert.equal(trial.reason,available.includes(way)?undefined:'blocked_layout');
    }
    stats.full++;
  }
  go(start);assert.equal(s.ticks,oldTicks);assert.equal(s.fuel,oldFuel);
  if (base.kind==='room') {go(entry.name);apply({type:'go',to:home});}
  else go(entry.name);
  assert.equal(s.at,home);
}
if(count>=120) {
  assert.equal(directions.size,6);assert.equal(styles.size,3);assert.equal(signs.size,library.signs.length);
  assert.ok(stats.here && stats.there && stats.full && stats.terrace && stats.rejected);
}
console.log({prefix,count,...stats,directions:directions.size,styles:styles.size,furniture:furniture.size,signs:signs.size});
