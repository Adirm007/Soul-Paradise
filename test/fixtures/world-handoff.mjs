// 独立复算 M10.14h 的四份包、卡书和素材去向。只读发行物，不重制卡，不接触存档。
import {strict as assert} from 'node:assert';
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {join,resolve} from 'node:path';
import {worldVersion} from '../../src/world/edition.ts';

const [directory,check]=process.argv.slice(2);
assert.ok(directory && (!check || check==='--check'));
const evidence=resolve(directory);
const raw=f=>readFileSync(f);
const json=f=>JSON.parse(raw(f).toString('utf8'));
const sum=(root,path)=>{
  const data=raw(join(root,path));
  return {path,bytes:data.length,sha256:createHash('sha256').update(data).digest('hex')};
};
function inventory(root,version) {
  const name='SoulParadise-World-'+version+'-win-x64';
  const [zip,sidecar,manifest,assets]=['.zip','.zip.sha256','.manifest.json','.assets.json']
    .map(suffix=>sum(root,name+suffix));
  assert.equal(raw(join(root,sidecar.path)).toString('utf8').trim(),zip.sha256+'  '+zip.path);
  const m=json(join(root,manifest.path)),a=json(join(root,assets.path));
  assert.equal(m.version,version);
  assert.equal(a.version,version);
  assert.equal(m.platform,'win-x64');
  const files=new Map(m.files.map(f=>[f.path,f]));
  assert.equal(files.size,m.files.length);
  assert.equal(files.get('assets.json').sha256,assets.sha256);
  assert.equal(files.get('assets.json').bytes,assets.bytes);
  for(const file of files.keys()) assert.ok(!/^(docs|test|design|data-world|release)\//i.test(file),file);
  return {files,a,report:{version,zip,sidecar,manifest,assets,edition:m.edition,content:m.content,
    node:m.node,three:m.three,bookEntries:m.bookEntries,payload:m.files.length,art:m.art}};
}
const older=inventory('release','0.4.0-draft.12');
const candidate=inventory(join(evidence,'候选包-镜头改前'),worldVersion);
const previousFolder=join(evidence,'复核包-地标改前');
const previous=inventory(previousFolder,worldVersion);
const {a,files,report}=inventory('release',worldVersion);
assert.equal(older.report.zip.sha256,'910d835713fbed1a7ebc34268d7ca12680adc51c09a238bbb74c97e37d8cdf16');
assert.equal(candidate.report.zip.sha256,'1b071005aa6a205548539ba053041436122f5ac2cba33d80695f6de534f13959');
assert.equal(previous.report.zip.sha256,'21d000b29eddb930f74afbebf3ebc90e900164d16cbfcc26fd680f8e23e38daa');
assert.deepEqual(previous.report,json(join(previousFolder,'交付摘要.json')).release);
assert.equal(report.edition,candidate.report.edition);
assert.deepEqual([...files.keys()],[...candidate.files.keys()]);
assert.equal(report.edition,previous.report.edition);
assert.deepEqual([...files.keys()],[...previous.files.keys()]);
const factFile='src/world/wilderness.ts';
const lastChange=[...files.keys()].filter(k=>files.get(k).sha256!==previous.files.get(k).sha256);
assert.deepEqual(lastChange,[factFile]);
assert.equal(sum(previousFolder,'wilderness.ts').sha256,previous.files.get(factFile).sha256);
assert.equal(raw(factFile).toString('utf8'),raw(join(previousFolder,'wilderness.ts')).toString('utf8')
  .replace("能望见溪谷边的'+landmark.name+'。';","能望见溪谷边的'+landmark.name;"),'与复核包相比只去掉地标句末多余标点');
const changed=[...files.keys()].filter(k=>files.get(k).sha256!==candidate.files.get(k).sha256);
for(const path of changed) {
  assert.ok(path===factFile||path==='开始游玩.txt'||path==='assets.json'||path.startsWith('web/world/'),path);
  if(path!=='assets.json') {
    const file=path==='开始游玩.txt'?'release-assets/生成世界-开始游玩.txt':path;
    assert.equal(sum('.',file).sha256,files.get(path).sha256);
  }
}
const tavern=[...files.values()].filter(f=>f.path.startsWith('tavern/'));
assert.equal(tavern.length,4);
for(const part of tavern) {
  assert.equal(part.sha256,candidate.files.get(part.path).sha256);
  assert.equal(sum('tavern/world',part.path.slice(7)).sha256,part.sha256);
}
const embedded=json('tavern/world/天亮只到城门.json').data.character_book.entries;
const book=json('tavern/world/天亮只到城门-世界见闻.json').entries;
assert.equal(embedded.length,report.bookEntries);
assert.equal(embedded.length,Object.keys(book).length);
for(const entry of embedded) {
  const other=book[entry.id];
  assert.ok(other);
  assert.deepEqual([entry.comment,entry.content,entry.keys,entry.enabled],
    [other.comment,other.content,other.key,!other.disable]);
}
const {adapters,batches,generated,totals}=a.scene;
const scene=[...adapters,...batches.flatMap(b=>b.files)];
assert.equal(batches.length,27);
assert.equal(new Set(scene.map(s=>s.path)).size,totals.files);
assert.equal(scene.reduce((n,f)=>n+f.bytes,0),totals.bytes);
assert.equal(generated.length,17);
assert.equal(a.characters.files.length,39);
for(const f of [...scene,...a.characters.files]) {
  assert.deepEqual(files.get(f.path),sum('.',f.path));
  assert.equal(f.sha256,files.get(f.path).sha256);
}
const versions=Object.fromEntries(generated.map(b=>[b.id,b.version]));
const data={release:report,tavern,changed,lastChange,beforeLandmark:previous.report,versions,characters:a.characters.files.length,
  environmentSources:batches.length,candidate:candidate.report,previous:older.report};
const out=join(evidence,'交付摘要.json'),text=JSON.stringify(data,null,2)+'\n';
if(check) assert.equal(readFileSync(out,'utf8'),text);
else writeFileSync(out,text,{flag:'wx'});
console.log(report.zip,report.payload,'载荷',embedded.length,'条见闻',changed.length,'项变更',versions);
