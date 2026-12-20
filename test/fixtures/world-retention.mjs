// 只读本次临时账本的 UTF-8 快照。弃置地形须消失，路名、访问号、账目与过去的快照另存。
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {writeFileSync,readFileSync} from 'node:fs';
import {worldVersion} from '../../src/world/edition.ts';
import {WorldLedger} from '../../src/world/game.ts';
import {library} from '../../src/world/library.ts';
import {extendContent} from '../../src/world/content-pack.ts';
import {observe} from '../../src/world/simulation.ts';
import {sceneRef,sceneOf,hasLayout} from '../../src/world/scene.ts';
import {validAction} from '../../src/world/commands.ts';
import example from '../../examples/潮尺工坊/content-pack.json' with {type:'json'};

const [file,mode]=process.argv.slice(2);
assert.ok(file && (!mode || mode==='--check'));
const rounds=6,options={rounds,openingSouls:300,journeyTicks:2,journeyLit:true};
const bytes=value=>Buffer.byteLength(JSON.stringify(value),'utf8');
function run(seed,tide) {
  const kit=tide?extendContent(example):structuredClone(library);
  kit.opening.souls=options.openingSouls;
  for(const j of kit.campaign.journeys) {j.ticks=options.journeyTicks;j.lit=options.journeyLit;}
  const db=new DatabaseSync(':memory:'),ledger=new WorldLedger(db,kit);
  const lengths=db.prepare(`SELECT count(*) AS rows,
    sum(CASE WHEN version=? THEN length(CAST(state AS BLOB)) ELSE 0 END) AS latest,
    sum(CASE WHEN version<? THEN length(CAST(state AS BLOB)) ELSE 0 END) AS history
    FROM snapshots WHERE save_id=? AND branch_id=?`);
  const main={saveId:'retention',branchId:'main'},branches=[];
  try{
    ledger.create(main,seed);
    function step(ref,action) {
      const expectedVersion=ledger.snapshot(ref).version;
      assert.ok(validAction(action,kit));
      const receipt=ledger.submit({...ref,expectedVersion,actionId:'step-'+expectedVersion,action});
      assert.ok(receipt.ok,JSON.stringify({seed,branch:ref.branchId,expectedVersion,action,receipt}));
      const s=ledger.snapshot(ref);
      assert.equal(s.version,expectedVersion+1);
      return s;
    }
    const city=step(main,{type:'lamp'}),home=city.map.area.id;
    const first=step(main,observe(city,kit).exits.find(e=>e.kind==='boundary').action);
    const base=sceneRef(first),field=first.at,town=city.at;
    const other=Object.keys(first.travel.services).find(id=>id!==home);
    assert.ok(other && hasLayout(first.map,field));
    for(const branchId of ['dark','ordinary','plant']) {
      const ref=ledger.fork(main,first.version,branchId),plant=branchId==='plant';
      let s=ledger.snapshot(ref);
      const rows=[],layouts=new Set(),history=[];
      function record(action) {
        const {version,...state}=s;
        const {rows:count,latest,history:past}=lengths.get(version,version,ref.saveId,ref.branchId);
        assert.equal(bytes(state),latest);
        const away=state.travel.away;
        const region=state.map.area.id===home?state.map:away[home]?.map;
        assert.ok(region);
        const scene=sceneOf(region,field),space=region.sites[field].space;
        const retained=hasLayout(region,field),inside=state.map.area.id===home && state.at===field;
        if(!inside && !plant) {
          assert.ok(!retained && !scene.layout && !scene.anchor);
          assert.equal(space.decks.length,0);assert.equal(space.links.length,0);
          for(const map of [state.map,...Object.values(away).map(a=>a.map)])
            for(const t of Object.values(map.scenes)) assert.ok(!layouts.has(t.layout?.id));
        }
        if(plant && version>first.version) assert.ok(retained && scene.anchor && scene.layout.id===base.layout);
        if(inside && action==='enter') {
          const id=sceneRef(s).layout;
          if(!plant) assert.ok(!layouts.has(id));
          layouts.add(id);history.push({version,id,space:bytes(space)});
        }
        rows.push({version,action,area:state.map.area.id,road:!!state.travel.road,
          latest,away:bytes(away),history:past,historyRows:count-1,hasLayout:retained,
          homeInAway:!!away[home],visit:scene.visits,layout:scene.layout?.id??null,decks:space.decks.length,
          links:space.links.length,homeSpace:bytes(space)});
      }
      function take(tag,a){s=step(ref,a);record(tag);}
      const choose=id=>({type:'choose',id:'travel/'+id});
      const go=to=>observe(s,kit).exits.find(e=>e.id===to).action;
      const ride=to=>{
        take('depart',choose('depart/'+to));
        assert.ok(s.travel.road);
        take('arrive',choose('on'));
        assert.equal(s.map.area.id,to,JSON.stringify({seed,branchId,version:s.version,hp:s.hp,sanity:s.sanity,at:s.at,to,road:s.travel.road?.passed,ticks:s.travel.road?.route.ticks}));
      };
      record('enter');
      if(branchId==='dark') take('extinguish',{type:'lamp'});
      if(plant) take('plant',observe(s,kit).wilderness.action);
      for(let i=0;i<rounds;i++) {
        take('leave',go(town));
        // 回到城内照明休整。按现行理智与消耗结算，跨区前不让追逐打断到站。
        for(let j=0;j<3 && s.sanity.current<85;j++) {
          if(!s.on) take('city-light',{type:'lamp'});
          take('rest',{type:'rest'});
        }
        if(i%2===1) {ride(other);ride(home);}
        if(branchId==='dark' && s.on) take('extinguish',{type:'lamp'});
        if(branchId!=='dark' && !s.on) take('relight',{type:'lamp'});
        take('enter',go(field));
        assert.equal(sceneOf(s.map,field).visits,plant?1:i+2);
      }
      assert.equal(layouts.size,plant?1:rounds+1);
      for(const p of history) {
        const past=ledger.snapshot(ref,p.version);
        assert.equal(sceneRef(past).layout,p.id);
        assert.equal(bytes(past.map.sites[field].space),p.space);
      }
      const returned=rows.filter(r=>r.action==='arrive' && r.homeInAway);
      assert.equal(returned.length,rounds/2);
      assert.ok(returned.every(r=>r.hasLayout===plant));
      branches.push({branchId,layouts:layouts.size,restored:history.length,remote:returned.length,rows});
    }
    assert.equal(sceneRef(ledger.snapshot(main)).layout,base.layout);
    const aggregate=db.prepare('SELECT count(*) AS snapshots,sum(length(CAST(state AS BLOB))) AS snapshotBytes FROM snapshots').get();
    return {seed,content:tide?'潮尺工坊 2':'原生',base,home,other,aggregate,branches};
  }finally{ledger.close();}
}
const runs=[run('回风驿的鞋印',false),run('落潮后的车辙',true)];
const data=JSON.stringify({worldVersion,options,unit:'UTF-8 JSON bytes',runs},null,2)+'\n';
if(mode) assert.equal(readFileSync(file,'utf8'),data);
else writeFileSync(file,data,{flag:'wx'});
for(const r of runs) for(const b of r.branches) {
  const a=b.rows.map(row=>row.latest);
  console.log(r.seed,b.branchId,b.layouts,b.restored,b.remote,Math.min(...a),Math.max(...a),
    Math.max(...b.rows.map(row=>row.away)),b.rows.at(-1).history);
}
