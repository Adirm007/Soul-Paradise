// 断点接续的分母固定到文件与题名。保留首次结果、覆盖测试和最后一次判定。
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,readdirSync} from 'node:fs';
import {join,resolve,dirname,basename} from 'node:path';
import {createHash} from 'node:crypto';
import {worldVersion} from '../../src/world/edition.ts';

const [file,scope,...sources]=process.argv.slice(2);
assert.ok(file && ['ui','rules'].includes(scope) && sources.length,
  '指定汇总文件、ui 或 rules 和时间顺序的逐条 JSONL 回执');
const out=resolve(file),root=scope==='ui'?'test/browser':'test';
const files=readdirSync(root).filter(f=>f.endsWith('.test.ts')).map(f=>root+'/'+f).sort();
const cases=new Map(),inputs=[];
for(const source of sources) {
  const bytes=readFileSync(source);
  assert.equal(dirname(resolve(source)),dirname(out));
  const batch=basename(source),entries=new Set();
  const rows=bytes.toString('utf8').trim().split(/\r?\n/).map(line=>JSON.parse(line));
  for(const [i,r] of rows.entries()) {
    assert.ok(files.includes(r.file) && r.name && Number.isFinite(r.ms),r.file);
    assert.equal(r.group,/^world[.-]/.test(basename(r.file))?'world':'archive');
    const key=JSON.stringify([r.file,r.name]);
    assert.ok(!entries.has(key),'同批重名 '+key);
    entries.add(key);
    if(!cases.has(key)) cases.set(key,{file:r.file,name:r.name,group:r.group,history:[]});
    cases.get(key).history.push({batch,row:i+1,status:r.status,ms:r.ms});
  }
  inputs.push({batch,sha256:createHash('sha256').update(bytes).digest('hex'),count:rows.length,
    failed:rows.filter(r=>r.status==='fail').length});
}
const rows=[...cases.values()].map(c=>({...c,status:c.history.at(-1).status}));
assert.deepEqual([...new Set(rows.map(r=>r.file))].sort(),files);
const byGroup=Object.fromEntries(['archive','world'].map(g=>{
  const sub=rows.filter(r=>r.group===g);
  return [g,{total:sub.length,pass:sub.filter(r=>r.status==='pass').length,
    failedOnce:sub.filter(r=>r.history.some(h=>h.status==='fail')).length}];
}));
const totals={worldVersion,scope,files:files.length,count:rows.length,byGroup};
console.log(totals);
assert.deepEqual(rows.filter(r=>r.status!=='pass'),[]);
const text=JSON.stringify({...totals,inputs,rows},null,2)+'\n';
writeFileSync(out,text,{flag:'wx'});
