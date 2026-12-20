// 只重读已落盘的尺度与录制回执，按入口至首个坡顶重算主轴。另一方向回环独立列出。
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,statSync} from 'node:fs';
import {join,resolve,basename} from 'node:path';
import {createHash} from 'node:crypto';

const [dir,...args]=process.argv.slice(2);
const check=args.includes('--check'),movies=args.filter(a=>a!=='--check');
assert.ok(dir && movies.length,'node test/fixtures/world-scale-review.mjs 目录 片名… [--check]');
const root=resolve(dir);
const load=file=>JSON.parse(readFileSync(join(root,file),'utf8'));
const hash=file=>createHash('sha256').update(readFileSync(join(root,file))).digest('hex');
const source='scale-actual.json',s=load(source),{rows,reference:{lift}}=s;
const width=Number(s.fieldWidth);
assert.equal(s.worldVersion,'0.4.0-draft.13');
assert.ok(rows.length>=100 && rows.length===s.count && rows.length===s.complete);
assert.equal(new Set(rows.map(r=>r.seed)).size,rows.length);
const same=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,[a,b].join(' / '));
const value=p=>[p.x,p.y,p.z].join(',');
function measure(points) {
  let distance=0;
  for(let i=1;i<points.length;i++) {
    const a=points[i-1],b=points[i];
    distance+=Math.hypot(a.x-b.x,(a.y-b.y)*lift,a.z-b.z);
  }
  const range=k=>Math.max(...points.map(p=>p[k]))-Math.min(...points.map(p=>p[k]));
  const net=Math.max(range('x'),range('z'));
  return {steps:points.length-1,net,views:net/width,distance};
}
function firstPeak(wild) {
  const last=wild.loop.indexOf('peak')-1;
  assert.ok(last>=0);
  return wild.path.slice(0,wild.receipts[last].end+1);
}
// 侧道采样有两个额外停点。按回执边界切分，相邻两段共享最后一个脚点，不重复计步。
function sections(path,ends,loop,edgeStops) {
  const peak=loop.indexOf('peak'),up=loop.indexOf('summit'),down=loop.lastIndexOf('peak');
  const bridge=loop.indexOf('slope'),last=loop.length-1;
  assert.ok(peak>0 && peak<up && up<down && down<bridge && bridge<last);
  const end=i=>i===0?0:ends[i-1+(i>=bridge?edgeStops:0)];
  const span=(from,to)=>measure(path.slice(from,to+1));
  const segments={
    firstPeak:span(0,end(peak)),ascend:span(end(peak),end(up)),
    descend:span(end(up),end(down)),returnViaBridge:span(end(down),end(last)),
    hutRoundTrip:span(end(last),path.length-1)
  };
  const total=measure(path);
  same(Object.values(segments).reduce((s,v)=>s+v.distance,0),total.distance);
  assert.equal(Object.values(segments).reduce((s,v)=>s+v.steps,0),total.steps);
  return segments;
}
const number=p=>{
  const [x,y,z]=p.split(',').map(Number);
  return {x,y,z};
};
const legs=[];
for(const {seed,wild:w,town:t} of rows) {
  const main=measure(firstPeak(w).map(number));
  same(main.net,w.net);same(main.views,w.views);same(main.distance,w.mainDistance);
  same(measure(w.path.map(number)).distance,w.distance);
  same(measure(t.path.map(number)).distance,t.distance);
  same(t.views,t.net/Number(s.townWidth));
  assert.equal(w.short,w.net<width*w.goal);
  assert.equal(w.boundaries,2);
  assert.equal(w.insideChanges+t.insideChanges,0);
  assert.ok(w.landmarks.some(l=>l.heights.length>=2));
  assert.ok(t.loops && w.loop.includes('creek') && w.loop.includes('slope'));
  let start=0;
  for(const {action,ref,end,steps} of w.receipts) {
    assert.equal(ref.layout,w.layout);
    assert.equal(action.type,'walk');
    assert.equal(end,start+steps);
    assert.equal(w.path[end],action.to);
    start=end;
  }
  assert.equal(start,w.path.length-1);
  const stops=w.receipts.map(r=>r.end);
  const parts=sections(w.path.map(number),stops,w.loop,w.edgeStops);
  assert.ok(parts.hutRoundTrip.distance>0);
  same(parts.firstPeak.distance,w.mainDistance);
  legs.push({seed,branch:w.branch,edgeStops:w.edgeStops,parts});
}
function group(set,key='wild') {
  const avg=k=>set.reduce((v,r)=>v+r[key][k],0)/set.length;
  const net=set.map(r=>r[key].net);
  return {count:set.length,short:set.filter(r=>r[key].short).length,min:Math.min(...net),
    max:Math.max(...net),views:avg('views'),mainDistance:avg('mainDistance'),total:avg('distance')};
}
function split(key) {
  return Object.fromEntries([...new Set(rows.map(key))].sort().map(x=>[x,group(rows.filter(r=>key(r)===x))]));
}
function cross(folder) {
  assert.equal(folder,basename(folder));
  const file=folder+'/timeline.json',t=load(file);
  assert.ok(t.complete && !t.errors.length && t.route==='field');
  assert.equal(t.worldVersion,s.worldVersion);
  assert.equal(t.frames.length,t.acknowledged);
  assert.ok(statSync(join(root,folder,'route.mp4')).size>0);
  const row=rows.find(r=>r.seed===t.seed);
  assert.equal(t.pack??null,row.pack);
  const w=row.wild,go=t.actions.filter(a=>a.type==='go');
  assert.equal(go.length,2);
  assert.ok(go.every(a=>a.step.crossing.kind==='boundary'));
  const at=k=>t.events.find(e=>e.name===k);
  const arrival=at('wild');
  same(arrival.camera.viewWidth,width);
  assert.equal(at('idle').layout,row.town.layout);
  assert.equal(at('return').layout,row.town.layout);
  assert.equal(at('return').scene,at('idle').scene);
  for(const id of ['creek','peak','summit','resume','long-bridge']) assert.equal(at(id).layout,w.layout);
  assert.deepEqual(at('resume').foot,at('summit').foot);
  const moves=t.actions.filter(a=>a.type==='walk');
  assert.ok(moves.every(a=>a.area===row.area && a.layout===w.layout && a.scene===arrival.scene));
  assert.deepEqual(['entry',...moves.map(a=>a.deck)],w.loop);
  const path=[arrival.camera.world];
  const stops=[],compared=[];
  const side=w.loop.indexOf('slope');
  let main;
  for(const [i,a] of moves.entries()) {
    const step=i+1;
    const index=i+(step>=side?w.edgeStops:0);
    const end=w.receipts[index].end;
    const start=i?w.receipts[i-1+(step>side?w.edgeStops:0)].end:0;
    const expected=w.path.slice(start+1,end+1),actual=a.step.scenePath.map(value);
    assert.equal(actual.at(-1),expected.at(-1));
    if(step===side) {
      // 录像直走桥心，批量路线经两侧再回到桥心。只排除两次侧向离开中线的步点。
      const from=number(w.path[start]),to=number(w.path[end]);
      const across=from.x===to.x?'x':'z';
      assert.equal(from[across],to[across]);
      assert.ok(actual.every(p=>number(p)[across]===from[across]));
      const line=expected.filter(p=>number(p)[across]===from[across]);
      assert.deepEqual(actual,line.filter((p,j)=>!j||line[j-1]!==p));
    } else assert.deepEqual(actual,expected);
    compared.push({to:a.deck,steps:actual.length,batchSteps:expected.length,extra:expected.length-actual.length});
    path.push(...a.step.scenePath);
    stops.push(path.length-1);
    if(!main && a.deck==='peak') {
      assert.deepEqual(path.map(value),firstPeak(w));
      main=measure(path);
      same(main.net,w.net);same(main.distance,w.mainDistance);
    }
  }
  const parts=sections(path,stops,w.loop,0);
  const recorded=legs.find(l=>l.seed===t.seed).parts;
  for(const key of ['firstPeak','ascend','descend']) assert.deepEqual(parts[key],recorded[key]);
  assert.equal(parts.hutRoundTrip.steps,0);
  const bridgeExtra=recorded.returnViaBridge.distance-parts.returnViaBridge.distance;
  same(bridgeExtra,compared.reduce((n,c)=>n+c.extra,0));
  const locate=Object.fromEntries(t.events.map(e=>[e.name,e.frameIndex]));
  return {folder,seed:t.seed,area:row.area,pack:t.pack??null,layout:w.layout,viewport:arrival.camera.viewport,
    viewWidth:arrival.camera.viewWidth,main,short:w.short,loop:w.loop,loopWalk:measure(path),parts,compared,bridgeExtra,
    steps:t.actions.length,frames:t.frames.length,acknowledged:t.acknowledged,locate,sha256:hash(file)};
}
const proofs=movies.map(cross);
assert.equal(new Set(proofs.map(p=>p.seed)).size,proofs.length);
const sectionSummary=Object.fromEntries(Object.keys(legs[0].parts).map(k=>{
  const lengths=legs.map(l=>l.parts[k].distance);
  return [k,{mean:lengths.reduce((a,b)=>a+b,0)/lengths.length,min:Math.min(...lengths),max:Math.max(...lengths)}];
}));
const report={worldVersion:s.worldVersion,source,sha256:hash(source),width,threshold:width*4,lift,
  town:group(rows,'town'),wild:group(rows),area:split(r=>r.area),pack:split(r=>r.pack??'原生'),
  distribution:split(r=>r.wild.net),range:split(r=>r.wild.short?'低于四屏':'达到四屏'),
  short:rows.filter(r=>r.wild.short).map(({seed,area,pack,wild:w})=>({seed,area,pack,layout:w.layout,
    net:w.net,views:w.views,mainDistance:w.mainDistance,distance:w.distance})),
  sectionSummary,legs,proofs};
const name='尺度与折返.json';
if(check) assert.deepEqual(load(name),report);
else writeFileSync(join(root,name),JSON.stringify(report,null,2)+'\n',{flag:'wx'});
console.log({town:report.town,wild:report.wild,coverage:proofs.map(p=>[p.seed,p.main.net,p.main.distance,p.loopWalk.distance,p.frames])});
