import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { constants, copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileInfo, verifyFiles } from '../../src/verify-files.ts';
import { card } from '../../st/legacy.mjs';
import { cardFile, bookFile, coverFile, pictureCard, pictureFile, worldBook } from '../../src/world/card.ts';
import { edition,WorldGame } from '../../src/world/game.ts';
import { readContent } from '../../src/world/content-pack.ts';
import { pack,check } from '../../src/world/transfer.ts';
import { completeDelivery } from './world-art.ts';
import files from './character-assets.json' with {type:'json'};
import { library } from '../../src/world/library.ts';
import { checkReleaseText,copyWorld, project, runtimeFiles, worldVersion } from './world-files.ts';

export const label='SoulParadise-World-'+worldVersion+'-win-x64';
export const archive=label+'.zip';
export const release=join(project,'release');
export const binaryHash='d702daa815eabbff763c7d3808e235cf031cf2ca70211b56847bc72f51e240e5';
const licenseHash='5888dbb9a1d2b18f2c3e6c5f6af1b39de658372b402a0577b002777f14c62ace';

function command(args:string,play=false) {
  return [
    '@echo off','setlocal DisableDelayedExpansion','chcp 65001 >nul','pushd "%~dp0" || exit /b 1',
    'set "SOUL_WORLD_PORT="','set "SOUL_WORLD_DATA="','set "open=--open"','if defined SOUL_NO_OPEN set "open="',
    '".\\runtime\\node.exe" '+args,'set "result=%errorlevel%"','popd',
    'if not defined SOUL_NO_OPEN '+(play?'if not "%result%"=="0" ':'')+'pause','exit /b %result%','',
  ].join('\r\n');
}
const commands={
  'World.cmd':command('src/world/main.ts --offline --window %open%',true),
  'Tavern.cmd':command('src/world/main.ts --offline --window',true),
  'Model.cmd':command('src/world/main.ts --window %open%',true),
  'Verify.cmd':command('src/verify-files.ts'),
  'Backup.cmd':command('src/world/save.ts backup'),
  'Restore.cmd':command('src/world/save.ts import "%~1" data-world'),
  'CheckSave.cmd':command('src/world/save.ts check "%~1" data-world'),
  'CheckContent.cmd':command('src/world/content-pack.ts "%~1"'),
};
export const sample='examples/旅程起点.soul',example='examples/潮尺工坊/content-pack.json';
export const extras=[example,'examples/潮尺工坊/说明.txt'];
export const artFile='assets.json';
const tavern=[cardFile,pictureFile,bookFile,'bridge.js'];
export const payload=[...runtimeFiles,...tavern.map(s=>'tavern/'+s),'package.json','src/verify-files.ts',
  ...Object.keys(commands),...extras,sample,artFile,'开始游玩.txt','runtime/node.exe','runtime/LICENSE.txt'].sort();

export async function temporary<T>(prefix:string,run:(dir:string)=>Promise<T>) {
  const base=resolve(tmpdir());
  assert.ok(!/[\\/:]/.test(prefix));
  const dir=mkdtempSync(join(base,prefix));
  assert.equal(dirname(resolve(dir)),base);
  try {return await run(dir);}
  finally {rmSync(dir,{recursive:true,force:true,maxRetries:5});}
}

// 样例只能从本次打包的空临时库中生成。保留初见路图前的一条分支，不接入任何聊天或个人目录。
async function freshJourney(file:string) {
  const game=new WorldGame(file,{seed:worldVersion+'/first-map'});
  const ref={saveId:'solo',branchId:'main'};
  try {
    const opening=game.open(ref);
    const start=opening.scene.panels.flatMap(p=>p.options).find(o=>o.action.id.startsWith('story/start/'));
    assert.ok(start,'样例初始场景缺少可接的远行线索');
    game.branch(ref,0,'arrival');
    const first=game.act({...ref,actionId:'map',expectedVersion:0,action:start.action});
    assert.ok(first.result.ok);
    assert.equal(first.state.version,1);
    await game.handle({...ref,op:'tell',requestId:'first',mode:'local',expectedVersion:first.state.version});
  } finally {game.close();}
  const data=pack(file);
  assert.deepEqual(check(data),{branches:2,actions:1,pages:1});
  return data;
}

function assetsForRelease(root:string,assets:ReturnType<typeof copyWorld>) {
  completeDelivery(assets);
  const art:Record<string,string>={
    pilgrims:'旅人及同行者',crew:'居民与值守人',ray:'翼类',herd:'兽群',
    surfaces:'环境表面纹理',artisan:'器物与建筑纹理',
  };
  const sheets=Object.entries(art).map(([key,use])=>({...fileInfo(root,'web/'+key+'.png'),use}));
  assert.deepEqual(sheets.map(f=>f.path).sort(),runtimeFiles.filter(p=>/^web\/[^/]+\.png$/.test(p)).sort());
  const roles=runtimeFiles.filter(p=>p.startsWith('web/world/characters/')).sort();
  assert.equal(roles.length,84);
  assert.deepEqual(files.map((row:{path:string})=>row.path).sort(),roles);
  for(const {path,bytes,sha256} of files) assert.deepEqual(fileInfo(root,path),{path,bytes,sha256},path);
  const characters={version:'64x64',author:'Soul Paradise',usage:'项目内角色图集与肖像',origin:'项目角色制作管线',files};
  // copyWorld 已逐城核对模块白名单。按实际随包路径登记，计入场景文件和字节总数。
  const cities=runtimeFiles.filter(path=>path.startsWith('web/world/scene-assets/cities/'))
    .sort().map(path=>fileInfo(root,path));
  assert.equal(cities.length,65); // 含 blackwell/banks.js
  const kits=runtimeFiles.filter(path=>/^web\/world\/scene-assets\/(models(?:\.js|\/)|textures\/)/.test(path))
    .sort().map(path=>fileInfo(root,path));
  const totals={...assets.totals,files:assets.totals.files+cities.length+kits.length,
    bytes:assets.totals.bytes+[...cities,...kits].reduce((n,f)=>n+f.bytes,0)};
  // 完整交付单、成本及挂点留在开发清单。随包只写来源摘要、实际装配分类和版本，不带原稿路径或备注。
  const batches=assets.batches.map(({batch,delivery,entry,files,tickets})=>({
    batch,delivery,entry,files,tickets:tickets.map(({id,version,receipt,kind,place,parts})=>
      ({id,version,receipt,kind,place,parts:parts.length})),
  }));
  return {version:worldVersion,source:'项目自制环境工件与既有 AI 辅助画稿，限本机验证。未确认原图另行分发权限。',
    cover:{...fileInfo(root,'tavern/'+pictureFile),use:'用户指定卡面，832 × 1216。原稿移除六个生成信息文本块，主卡仅追加 V2 chara。',
      original:fileInfo(project,coverFile).sha256},
    sheets,characters,scene:{totals,adapters:assets.adapters,batches,cities,kits,
      generated:assets.generated,finishResponse:assets.finishResponse},
    licenses:['runtime/LICENSE.txt','node_modules/three/LICENSE']};
}

async function stage(root:string) {
  assert.equal(process.platform,'win32');
  assert.equal(process.arch,'x64');
  assert.equal(process.version,'v24.22.1');
  const read=(path:string)=>JSON.parse(readFileSync(join(project,path),'utf8'));
  const three=read('node_modules/three/package.json').version;
  assert.equal(three,read('package.json').dependencies.three);
  assert.deepEqual(read('st/test/compat/'+cardFile),card,'请重新制卡');
  assert.deepEqual(read('st/test/compat/'+bookFile),worldBook);
  assert.ok(pictureCard(card).equals(readFileSync(join(project,'st/test/compat',pictureFile))));
  assert.equal(card.data.character_version,worldVersion);
  const guide=readFileSync(join(project,'release-assets/生成世界-开始游玩.txt'),'utf8');
  assert.ok(guide.includes(worldVersion) && guide.includes(card.data.character_book.entries.length+' 条见闻'),'随包说明版本或世界书条数不符');
  assert.equal(new Set(payload).size,payload.length);
  const assets=copyWorld(root);
  const copy=(source:string,name:string)=>{
    const target=join(root,name);
    mkdirSync(dirname(target),{recursive:true});
    copyFileSync(source,target,constants.COPYFILE_EXCL);
  };
  copy(process.execPath,'runtime/node.exe');
  copy(join(project,'release-assets/LICENSE-node-24.22.1.txt'),'runtime/LICENSE.txt');
  copy(join(project,'release-assets/生成世界-开始游玩.txt'),'开始游玩.txt');
  copy(join(project,'src/verify-files.ts'),'src/verify-files.ts');
  for (const file of tavern) copy(join(project,'st/test/compat',file),'tavern/'+file);
  for (const file of extras) copy(join(project,file),file);
  readContent(join(root,example));
  const index=assetsForRelease(root,assets);
  writeFileSync(join(root,artFile),JSON.stringify(index,null,2)+'\n',{flag:'wx'});
  const journey=await freshJourney(join(dirname(root),'sample.sqlite'));
  writeFileSync(join(root,sample),JSON.stringify(journey),{flag:'wx'});
  for(const [name,content] of Object.entries(commands)) writeFileSync(join(root,name),content,{flag:'wx'});
  for(const file of payload) {
    if(!/\.(?:exe|png)$/.test(file))
      checkReleaseText(file,readFileSync(join(root,file),'utf8'));
  }
  const files=payload.map(path=>fileInfo(root,path));
  assert.equal(files.find(x=>x.path==='runtime/node.exe')?.sha256,binaryHash,'运行时不符');
  assert.equal(files.find(x=>x.path==='runtime/LICENSE.txt')?.sha256,licenseHash);
  const manifest={name:'soul-paradise-world',version:worldVersion,platform:'win-x64',node:process.version,three,edition:edition(library),
    content:{world:library.version,campaign:library.campaign.id,version:library.campaign.version},
    bookEntries:card.data.character_book.entries.length,art:index.scene.totals,files};
  writeFileSync(join(root,'manifest.json'),JSON.stringify(manifest,null,2)+'\n',{flag:'wx'});
  assert.deepEqual(verifyFiles(root),files);
}

if(import.meta.main) await temporary('生成世界 打包-',async work=>{
  const root=join(work,label);
  await stage(root);
  execFileSync('tar.exe',['-acf',join(work,archive),'--options','zip:hdrcharset=UTF-8','-C',work,label],{windowsHide:true});
  const info=fileInfo(work,archive);
  mkdirSync(release,{recursive:true});
  copyFileSync(join(work,archive),join(release,archive));
  copyFileSync(join(root,'manifest.json'),join(release,label+'.manifest.json'));
  copyFileSync(join(root,artFile),join(release,label+'.assets.json'));
  writeFileSync(join(release,archive+'.sha256'),info.sha256+'  '+archive+'\n');
  console.log(info,payload.length+' 个载荷文件及 manifest.json。');
});
