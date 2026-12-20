// 按文件和测试全名合并整批联验与点名复验。失败记录保留在原批次，复验不增加分母。
import {strict as assert} from 'node:assert';
import {readFileSync,writeFileSync,readdirSync} from 'node:fs';
import {basename,resolve,join} from 'node:path';
import {createHash} from 'node:crypto';
import {worldVersion} from '../../src/world/edition.ts';

const [target,...batches]=process.argv.slice(2).filter(v=>v!=='--check');
const checking=process.argv.includes('--check');
assert.ok(target && batches.length>=2,'需要取证目录、check 和 test:ui 两个整批记录及可选的浏览器复验记录');
const base=resolve(target);
const path=name=>join(base,'log',name);
const lines=f=>readFileSync(f,'utf8').trim().split(/\r?\n/).filter(Boolean).map(JSON.parse);
const sum=f=>createHash('sha256').update(readFileSync(f)).digest('hex');
const ledger=lines(path('run.jsonl'));
const tests=new Map(),inputs=[],reports=[];
for(const [idx,name] of batches.entries()) {
  assert.ok(basename(name)===name && /^[a-z0-9-]+$/.test(name));
  const list=name+'.jsonl',log=name+'.log';
  const run=ledger.find(r=>r.name===name);
  assert.ok(run,name);
  if(idx<2) assert.equal(run.command,'npm.cmd run '+(idx===0?'check':'test:ui'));
  else assert.match(run.command,/node.*--test.*test\/browser\//);
  const rows=lines(path(list));
  const seen=new Set(),files=new Set();
  const counts={pass:0,fail:0};
  for(const row of rows) {
    assert.ok(row.file.startsWith('test/') && row.file.endsWith('.test.ts'));
    assert.ok(row.group==='world'||row.group==='archive',row.file);
    assert.equal(row.file.startsWith('test/browser/'),idx!==0);
    assert.ok(['pass','fail'].includes(row.status),row.status);
    const key=row.file+'\x00'+row.name;
    assert.ok(!seen.has(key),name+' 重复 '+row.name);
    seen.add(key);
    files.add(row.file);
    if(!tests.has(key)) tests.set(key,{file:row.file,name:row.name,group:row.group,results:[]});
    const t=tests.get(key);
    assert.equal(t.group,row.group);
    t.results.push({batch:name,status:row.status,ms:row.ms});
    counts[row.status]++;
  }
  if(idx<2) {
    const dir=idx===0?'test/':'test/browser/';
    const expected=readdirSync(dir).filter(f=>f.endsWith('.test.ts')).map(f=>dir+f);
    assert.deepEqual([...files].sort(),expected.sort(),'整批记录未覆盖全部文件');
  }
  assert.equal(run.exit,counts.fail?1:0,name);
  if(idx===0 || idx===batches.length-1)assert.equal(run.exit,0);
  reports.push({name,source:run.command,seconds:run.seconds,...counts});
  inputs.push({file:'log/'+list,sha256:sum(path(list))},{file:'log/'+log,sha256:sum(path(log))});
}
const cases=[...tests.values()];
const totals={};
for(const scope of ['rules','browser']) {
  totals[scope]={};
  for(const group of ['archive','world']) {
    const rows=cases.filter(t=>t.group===group && t.file.startsWith('test/browser/')===(scope==='browser'));
    const repeated=rows.filter(r=>r.results.length>1);
    const unresolved=rows.filter(t=>t.results.at(-1).status!=='pass');
    totals[scope][group]={distinct:rows.length,firstRun:rows.filter(t=>t.results[0].batch===batches[scope==='rules'?0:1]).length,
      repeated:repeated.length,hadFailure:rows.filter(t=>t.results.some(x=>x.status==='fail')).length,remaining:unresolved.length};
    assert.deepEqual(unresolved,[],'仍有失败项 '+unresolved.map(t=>t.name).join('、'));
  }
}
const file=join(base,'outcomes.json');
const report=JSON.stringify({worldVersion,totals,reports,inputs,cases},null,2)+'\n';
if(checking)assert.ok(readFileSync(file,'utf8')===report);
else writeFileSync(file,report,{flag:'wx'});
console.log(totals,reports);
