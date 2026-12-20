import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

assert.ok(Number(process.versions.node.split('.')[0]) >= 24);
console.log(process.version, process.platform, process.arch);
const files = (dir, ext) => readdirSync(dir, { recursive: true }).filter(f=>f.endsWith(ext)).sort().map(f=>join(dir,f));
const scripts = [...files('web/world','.js'), ...files('tavern/world','.js')];
const modules = files('src/world','.ts');
let failed=0;
for (const f of [...scripts,...modules]) {
  // 每个入口用新进程，避免共享 ESM 缓存掩盖仅在特定导入顺序才触发的循环依赖。
  const args=f.endsWith('.js')?['--check',f]:['--input-type=module','-e','await import('+JSON.stringify(pathToFileURL(f).href)+')'];
  const r=spawnSync(process.execPath,args,{encoding:'utf8',windowsHide:true,timeout:30000});
  console.log(r.status===0?'PASS':'FAIL',args[0], f);
  if (r.status!==0) { failed++; console.error(r.error??'',r.stdout,r.stderr); }
}
console.log({scripts:scripts.length,modules:modules.length,failed});
assert.equal(failed,0);
