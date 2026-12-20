// 从一次完整采样的逐帧和逐门数据复算。仅报告浏览器回调，实际显示器呈现需要独立采集。
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {worldVersion} from '../../src/world/edition.ts';
const [src,out,check]=process.argv.slice(2);
assert.ok(src&&out);
const bytes=readFileSync(src),r=JSON.parse(bytes.toString('utf8'));
assert.equal(r.worldVersion,worldVersion);
assert.deepEqual(r.issues,[]);
assert.deepEqual(r.profiles.map(p=>p.width),[1920,1366,390]);
const round=n=>Math.round(n*100)/100;
function stats(a){
  const values=a.toSorted((l,r)=>l-r);
  assert.ok(values.length&&values.every(Number.isFinite));
  const v=p=>round(values[Math.ceil(p*values.length)-1]);
  return {min:values[0],median:v(.5),p95:v(.95),max:v(1)};
}
const timing=[];
for(const profile of r.profiles){
  const {width,height,quality,emulated=false,cold,targetHz,p95}=profile;
  assert.deepEqual(profile.errors,[]);
  for(const phase of ['idle','walking']){
    const {run,summary:s}=profile[phase];
    const walking=phase==='walking';
    assert.ok(s.coverage && !run.suspensions && run.final.loops===1 && run.final.quality===quality);
    assert.equal(s.actualPresentation,null);
    const dt=run.samples.map(row=>row[walking?11:10]).filter(d=>d>0);
    const time=dt.reduce((a,b)=>a+b,0);
    const hz=1000*dt.length/time;
    const {min,...dist}=stats(dt);
    assert.ok(time>=60000);
    assert.deepEqual(dist,s.callbackIntervals);
    assert.equal(round(time),s.elapsedMs);
    assert.equal(round(hz),s.callbackHz);
    assert.equal(dt.filter(d=>d>p95).length,s.longFrames);
    assert.equal(dt.filter(d=>d>50).length,s.over50);
    assert.equal(s.budget,dist.p95<=p95 && hz>=targetHz-.5);
    assert.equal(s.callbacks,dt.length);
    timing.push({width,height,quality,emulated,phase,targetHz,limit:p95,coldMs:round(cold.ms),...s});
  }
}
const c=r.recovery;
assert.equal(c.cycles.length,20);
assert.deepEqual(c.errors,[]);
assert.match(c.failed,/WAY-01/);
const series=['holds','objects','sheets','targets','textures','geometries','actors','calls','triangles'];
const cost=v=>Object.fromEntries(series.map(k=>[k,v.cost?.[k]??null]));
const visits={};
for(const phase of ['inside','street']) {
  const a=c.cycles.map(x=>x[phase]);
  assert.ok(a.every(row=>row.loops===0 && row.holds.every(h=>h.users>0&&!h.pending)));
  const bins=Object.fromEntries(series.map(k=>{
    const v=a.map(row=>row.cost[k]);
    return [k,{first:v[0],warm:stats(v.slice(3,8)),end:stats(v.slice(-5)),last:v.at(-1),
      increasing:v.slice(-5).every((x,i,b)=>x>Math.max(...v.slice(3,8))&&(!i||x>b[i-1]))}];
  }));
  for(const k of series.slice(0,7)) assert.equal(bins[k].increasing,false,phase+' '+k);
  const arrived=c.cycles.map(x=>x.arrival[phase]);
  visits[phase]={resources:bins,confirmedTo:Object.fromEntries(Object.keys(arrived[0]).map(k=>[k,stats(arrived.map(row=>row[k]))]))};
}
assert.equal(c.flat.holds.length,0);
assert.deepEqual(c.settling.map(v=>v.at),['restored+10s','restored+20s','restored+30s']);
const restore={before:cost(c.beforeLoss),flat:cost(c.flat)};
for(const {at,current} of [{at:'restored',current:c.afterRestore},...c.settling]){
  assert.equal(current.loops,1);
  for(const k of ['layout','foot','worldFoot','section','version']) assert.deepEqual(current[k],c.beforeLoss[k]);
  for(const k of ['holds','objects','sheets','targets','actors']) assert.equal(current.cost[k],c.beforeLoss.cost[k]);
  restore[at]=cost(current);
}
const memoryMiB=r.memory.map(o=>({at:o.at,dedicated:round(o.dedicated/1048576),shared:round(o.shared/1048576),
  committed:round(o.committed/1048576)}));
const data={worldVersion,seed:r.seed,browser:r.browser,started:r.started,finished:r.finished,
  rawSHA:createHash('sha256').update(bytes).digest('hex'),callbacksOnly:true,timing,cycles:c.cycles.length,visits,restore,memoryMiB};
const text=JSON.stringify(data,null,2)+'\n';
if(check==='--check')assert.equal(readFileSync(out,'utf8'),text);
else writeFileSync(out,text,{flag:'wx'});
for(const s of timing) console.log(s.width,s.phase,s.elapsedMs,s.callbackHz,s.callbackIntervals,s.longFrames,s.over50,s.budget);
console.log('重复进出',c.cycles.length,'次，恢复后静置',c.settling.at(-1).elapsedMs,'ms，驱动采样',memoryMiB.length,'次。');
