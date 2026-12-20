// 一次完整采样或同一版本的断点续采。回调、运动内间隔、呈现时间分开，逐项重新计算。
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { worldVersion } from '../../src/world/edition.ts';

const [target, source, previous, log]=process.argv.slice(2);
assert.ok(source && target,'需要新汇总路径、采样结果，以及可选的中断前原件和当时命令日志');
const out=resolve(target);
const inputs=[];
function read(file) {
  const bytes=readFileSync(file);
  assert.equal(dirname(resolve(file)),dirname(out),'将两轮原件和汇总置于同一目录');
  inputs.push({file:basename(file),sha256:createHash('sha256').update(bytes).digest('hex')});
  return bytes.toString('utf8');
}
const result=JSON.parse(read(source));
assert.equal(result.worldVersion,worldVersion);
assert.deepEqual(result.profiles.map(p=>p.width),[1920,1366,390]);
if(previous) {
  assert.ok(log && result.mode==='--cold-only=1920');
  const command=readFileSync(log,'utf8');
  assert.ok(command.includes('world-graphics.mjs') && command.includes(result.seed) &&
    command.includes(basename(previous,'.jsonl')));
  const standard=result.profiles[0];
  assert.ok(standard.coldOnly && !standard.idle && !standard.walking);
  const first=read(previous).trim().split(/\r?\n/).map(line=>JSON.parse(line));
  assert.deepEqual(first.map(r=>r.stage),['1920/idle','1920/walking']);
  for(const row of first) {
    assert.ok(row.time<result.started && command.includes(row.time+' '+row.stage));
    standard[row.stage.split('/')[1]]=row.summary;
  }
  standard.provenance={samples:basename(previous),finished:first.map(r=>r.time),cold:basename(source),
    note:'前次进程中断前已留两段原始回调。冷启、设备、首次现场和控制台检查由同种续采另取。前次控制台无完整收尾记录。'};
}
const round=x=>Math.round(x*100)/100;
const summary=[];
for(const profile of result.profiles) {
  const {width,quality,p95,start,cold}=profile;
  assert.equal(start.weather.kind,'rain');
  assert.deepEqual(profile.errors,[]);
  for(const stage of ['idle','walking']) {
    const measurement=profile[stage],{run,path,summary:s}=measurement;
    assert.ok(s.coverage && run.suspensions===0 && run.final.active && run.final.loops===1);
    assert.equal(run.final.quality,quality);
    assert.equal(run.presented,false);
    assert.ok(run.samples.every(r=>r.length===result.columns.length && r[12]>0 && r.every(Number.isFinite)));
    assert.ok(path.every(([v,t,key,,section],i)=>v===i+1 && t===start.ticks &&
      section===start.section && /^[wasd]$/.test(key)));
    assert.equal(path.length>0,stage==='walking');
    const sorted=i=>run.samples.map(r=>r[i]).filter(n=>n>0).sort((a,b)=>a-b);
    const all=sorted(10),active=stage==='idle'?all:sorted(11);
    const stats=arr=>({median:round(arr[Math.ceil(.50*arr.length)-1]),p95:round(arr[Math.ceil(.95*arr.length)-1]),
      max:round(arr.at(-1))});
    const span=arr=>arr.reduce((sum,x)=>sum+x,0);
    assert.ok(span(active)>=60000);
    assert.deepEqual(stats(all),s.allCallbackIntervals);
    assert.deepEqual(stats(active),s.callbackIntervals);
    assert.equal(s.longFrames,active.filter(d=>d>p95).length);
    assert.equal(s.allOver50,all.filter(d=>d>50).length);
    summary.push({width,quality,stage,steps:path.length,activeMs:s.elapsedMs,allMs:round(span(all)),
      intervals:all.length,hz:round(1000*all.length/span(all)),all:stats(all),
      overBudget:all.filter(d=>d>p95).length,over50:s.allOver50,active:stats(active),activeOver:s.longFrames,
      coldMs:round(cold.ms),threshold:p95,activeBudget:s.budget,allP95Met:s.allCallbackIntervals.p95<=p95});
  }
}
const r=result.recovery;
assert.equal(r.cycles.length,20);
assert.equal(r.flat.holds.length,0);
assert.deepEqual(r.errors,[]);
for(const key of ['version','layout','foot','worldFoot','section','angle','loops'])
  for(const phase of ['flat','afterRestore']) assert.equal(r.beforeLoss[key],r[phase][key],key);
const resources={};
const arrivals=r.cycles[0].arrival?{}:undefined;
for(const phase of ['inside','street']) {
  if(arrivals) {
    const waits=r.cycles.map((c,i)=>{
      assert.equal(c.cycle,i+1);
      const a=c.arrival[phase];
      assert.ok(a.responseMs>0 && a.interfaceMs>=a.responseMs && a.readyMs>=a.interfaceMs);
      return a;
    });
    arrivals[phase]=Object.fromEntries(['responseMs','interfaceMs','readyMs'].map(k=>{
      const sorted=waits.map(x=>x[k]).sort((a,b)=>a-b);
      return [k,{count:sorted.length,first:waits[0][k],min:sorted[0],median:sorted[9],p95:sorted[18],max:sorted[19]}];
    }));
  }
  const series=r.cycles.map(c=>c[phase]);
  resources[phase]={};
  for(const key of ['holds','objects','sheets','targets','textures','geometries','actors']) {
    const values=series.map(v=>v.cost[key]);
    assert.ok(values.every(Number.isFinite));
    const warmEnd=Math.max(...values.slice(3,8)),last=values.at(-1);
    resources[phase][key]={min:Math.min(...values),max:Math.max(...values),warmEnd,last};
    // 进出会走钟，白天离开街边的人会回来。演员数与首轮和恢复后的可见阵容对照。
    if(key==='actors') {
      assert.equal(last,values[0],phase+' 末轮可见人数与首轮不一致，需核对 '+values);
      assert.ok(values.slice(-5).every(n=>n===last));
    } else assert.ok(last<=warmEnd,phase+' '+key+' 末轮高于预热峰值，需核对 '+values);
  }
}
let settling;
if(arrivals || r.settling) {
  assert.deepEqual(r.settling.map(p=>p.at),['restored+10s','restored+20s','restored+30s']);
  settling=r.settling.map(({at,elapsedMs,current},i)=>{
    assert.ok(elapsedMs>=(i+1)*10000-5 && current.loops===1);
    for(const key of ['version','layout','foot','worldFoot','section','angle'])
      assert.equal(current[key],r.beforeLoss[key],key);
    for(const key of ['holds','objects','sheets','targets','actors'])
      assert.equal(current.cost[key],r.beforeLoss.cost[key],key);
    return {at,elapsedMs,loops:current.loops,holds:current.holds.length,cost:current.cost};
  });
}
const report={worldVersion,seed:result.seed,inputs,timing:result.timing,summary,resources,arrivals,
  recovery:{cycles:r.cycles.length,holds:[r.beforeLoss,r.flat,r.afterRestore].map(v=>v.holds.length),
    before:r.beforeLoss.cost,after:r.afterRestore.cost,loops:r.afterRestore.loops,settling},
  memory:result.memory,issues:result.issues,profiles:result.profiles};
const text=JSON.stringify(report)+'\n';
if(process.env.SOUL_GRAPHICS_CHECK==='1') assert.ok(readFileSync(out,'utf8')===text);
else writeFileSync(out,text,{flag:'wx'});
console.table(summary.map(({width,stage,steps,activeMs,allMs,hz,all,overBudget,over50,activeBudget,allP95Met})=>
  ({width,stage,steps,activeMs,allMs,hz,...all,overBudget,over50,activeBudget,allP95Met})));
console.log('换景毫秒',report.arrivals,'回收',report.recovery,'计数器',result.memory);
assert.deepEqual(result.issues,[]);
