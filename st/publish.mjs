// 先推送已验收的 main。本脚本只创建新版本，可续传当前提交尚未发布的草稿。
import {execFileSync} from 'node:child_process';
import {readFile,readdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {setTimeout as wait} from 'node:timers/promises';
import {valid,mapIndex} from './fixed.mjs';
import {readPicture} from '../src/guest-png.ts';

const repo='Adirm007/Soul-Paradise',files=['release/st/Soul-Paradise.png','fixed/manifest.json'];
const digest=data=>createHash('sha256').update(data).digest('hex');
const run=(tool,...args)=>execFileSync(tool,args,{encoding:'utf8',windowsHide:true,stdio:['ignore','pipe','inherit']}).trim();
const gh=(...args)=>run('gh',...args);
const git=(...args)=>run('git',...args);
async function get(path){
  for(let n=0;;n++){
    try{return JSON.parse(gh('api','repos/'+repo+'/'+path));}
    catch(error){if(n>=5)throw error;await wait(1500*(n+1));}
  }
}
const contents=await Promise.all(files.map(f=>readFile(f)));
const manifest=JSON.parse(contents[1]),tag='v'+manifest.version;
assert.match(tag,/^v\d+\.\d+\.\d+$/);
const card=JSON.parse(Buffer.from(readPicture(contents[0],true).card,'base64').toString('utf8'));
assert.equal(card.data.character_version,manifest.version);
assert.equal(manifest.repo,repo);
assert.ok(valid(manifest),'固定清单、分卷名称或容量不符');
assert.equal(manifest.version,JSON.parse(await readFile('package.json')).stVersion);
const index=mapIndex(true);
assert.equal(git('status','--porcelain','--untracked-files=no'),'','请先提交发行输入');
const head=git('rev-parse','HEAD');
assert.deepEqual((await readdir('fixed')).sort(),[...Object.keys(manifest.files),'manifest.json','NOTICE.txt'].sort(),
  '请先核对固定资源目录是否有遗漏或遗留文件');
for(const [name,info] of Object.entries(manifest.files)){
  const path='fixed/'+name;
  assert.equal(git('rev-parse','HEAD:'+path),git('hash-object',path));
  const data=await readFile(path);
  assert.equal(data.length,info.bytes,path);
  assert.equal(digest(data),info.sha256,path);
  index.add(name,info,data);
  assert.ok(card.data.extensions.tavern_helper.scripts[0].content.includes(info.sha256));
}
index.finish();
assert.equal(git('rev-parse','HEAD:fixed/manifest.json'),git('hash-object','fixed/manifest.json'));
assert.equal((await get('immutable-releases')).enabled,true);
// 只读分支指针。首次提交的完整 diff 可能超过子进程输出缓冲区。
assert.equal((await get('git/ref/heads/main')).object.sha,head);
const expected=Object.fromEntries(files.map((f,i)=>[f.split('/').at(-1),'sha256:'+digest(contents[i])]));
console.log(tag,head,expected);
let draft=(await get('releases?per_page=100')).find(r=>r.tag_name===tag);
if(!draft){
  const refs=await get('git/matching-refs/tags/'+tag);
  assert.ok(!refs.some(r=>r.ref==='refs/tags/'+tag),'已有同名标签，停止发布');
  assert.ok(process.argv.includes('--publish'),'请在确认验收后指定 --publish');
  const notes='**只需下载 [Soul-Paradise.png](https://github.com/'+repo+'/releases/download/'+tag+'/Soul-Paradise.png)**，在 SillyTavern 中作为角色卡导入。接受内嵌世界书、正则与酒馆助手脚本，首次打开等资源准备好，点「进入世界」。\n\n需要启用酒馆助手（JS-Slash-Runner）和本卡脚本。八城、野地、战斗和 SQLite 账本随卡运行。存档保存在当前浏览器的酒馆站点中。请保留站点数据。点「检查内容更新」后按需确认。\n\nmanifest.json 供自动校验使用。源码压缩包由 GitHub 生成，玩家无需下载。\n\nPNG SHA-256 '+digest(contents[0]);
  gh('release','create',tag,'--repo',repo,'--target',head,'--draft','--title','Soul Paradise · SillyTavern '+tag,'--notes',notes);
  draft=(await get('releases?per_page=100')).find(r=>r.tag_name===tag);
}
assert.ok(draft?.draft&&draft.target_commitish===head,'只允许继续同一提交的未发布草稿');
assert.ok(process.argv.includes('--publish'));
for(const file of files) {
  const name=file.split('/').at(-1);
  if(!draft.assets.some(a=>a.name===name)) gh('release','upload',tag,file,'--repo',repo);
}
const ready=await get('releases/'+draft.id);
assert.deepEqual(Object.fromEntries(ready.assets.map(a=>[a.name,a.digest])),expected);
assert.equal(ready.draft,true);
assert.equal((await get('immutable-releases')).enabled,true);
gh('release','edit',tag,'--repo',repo,'--draft=false','--latest');
const result=await get('releases/'+draft.id);
assert.equal(result.immutable,true);
assert.equal(result.draft,false);
assert.equal((await get('git/ref/tags/'+tag)).object.sha,head);
console.log(result.html_url,'immutable='+result.immutable);
