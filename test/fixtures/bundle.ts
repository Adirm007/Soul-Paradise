import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { contentVersion } from '../../src/archive.ts';
import { card, worldBook } from '../../src/card.ts';
import { Game } from '../../src/game.ts';
import { packSolo } from '../../src/saves.ts';
import { staticFiles } from '../../src/server.ts';
import { fileInfo, verifyFiles } from '../../src/verify-files.ts';
import { firstLight, seed } from './first-light.ts';
import { firstSnow } from './first-snow.ts';
import { verifyWeek } from './week.ts';
import { generateGuestExample } from './guest-example.ts';

export const project = join(import.meta.dirname,'../..');
const json = (path:string) => JSON.parse(readFileSync(join(project,path),'utf8'));
const pkg = json('package.json');
// 已封存的回归样例只读。当前源码拆出了共用模块，重打的包有自己的清单和输出目录。
export const sealed = {
  label:'SoulParadise-EastBridge-0.3.8-win-x64',
  release:join(project,'release'),
  sha256:'c764fa6e3b321098451de78c69ef8e65766dc669084db152ab74a43adb8337b2',
};
export const label = 'SoulParadise-EastBridge-' + pkg.version + '-win-x64';
export const release = join(sealed.release,'regression');
export const binaryHash = 'd702daa815eabbff763c7d3808e235cf031cf2ca70211b56847bc72f51e240e5';
const licenseHash = '5888dbb9a1d2b18f2c3e6c5f6af1b39de658372b402a0577b002777f14c62ace';
const modules = [
  'furniture','host','initiative','journal','model','roads','session',
  'guests','guest-store','guest-files','guest-png','party','bonds','tram','shade','return-lamp',
  'abilities','archive','ecology','encounter','faith','forecast','game','layout','ledger','main','narration',
  'content','mail','region','rules','sanity','save','saves','server','settlement','souls','time','verify-files','verify-save',
];
const sources = [
  ...modules.map(s=>'src/' + s + '.ts'), ...staticFiles, 'node_modules/three/LICENSE','content/snow.json','content/east-bridge.json',
  'tavern/bridge.js','tavern/Soul-Paradise.json','tavern/灰港-旅行见闻.json',
  'examples/伊沃.guest.json','examples/伊沃.v2.json','examples/伊沃.v2.png','examples/伊沃-肖像.png',
];

function cmd(command:string,check = false) {
  return [
    '@echo off', 'setlocal', 'chcp 65001 >nul', 'pushd "%~dp0" || exit /b 1',
    'set "open=--open"', 'if defined SOUL_NO_OPEN set "open="',
    '".\\runtime\\node.exe" ' + command + (check ? '' : ' --window %open%'),
    'set "result=%errorlevel%"','popd',
    'if not defined SOUL_NO_OPEN ' + (check ? '' : 'if not "%result%"=="0" ') + 'pause',
    'exit /b %result%', '',
  ].join('\r\n');
}

const launchers = {
  'Play.cmd':cmd('src/main.ts --offline'),
  'Sample.cmd':cmd('src/main.ts --sample'),
  'Snow.cmd':cmd('src/main.ts --snow'),
  'Week.cmd':cmd('src/main.ts --week'),
  'Verify.cmd':cmd('src/verify-files.ts',true),
};

export const payload = [
  ...sources,...Object.keys(launchers),'开始游玩.txt','runtime/node.exe','runtime/LICENSE.txt',
  'package.json','first-light.soul','first-snow.soul','first-week.soul',
].sort();

async function stage(root: string, work:string) {
  assert.equal(process.platform,'win32');
  assert.equal(process.arch,'x64');
  assert.equal(process.version,'v24.22.1');
  assert.equal(json('node_modules/three/package.json').version,pkg.dependencies.three);
  assert.deepEqual(json('tavern/Soul-Paradise.json'),card,'请先运行 npm.cmd run card');
  assert.deepEqual(json('tavern/灰港-旅行见闻.json'),worldBook,'请先运行 npm.cmd run card');
  assert.equal(card.data.character_version,pkg.version);
  const guest=generateGuestExample();
  assert.deepEqual(json('examples/伊沃.guest.json'),guest.pack,'请先运行 npm.cmd run example');
  assert.deepEqual(json('examples/伊沃.v2.json'),guest.card,'请先运行 npm.cmd run example');
  assert.deepEqual(readFileSync(join(project,'examples/伊沃.v2.png')),guest.png,'请先运行 npm.cmd run example');
  assert.equal(new Set(payload).size,payload.length,'清单包含重复文件');
  const copy = (from:string,path:string) => {
    const target = join(root,path);
    mkdirSync(dirname(target),{recursive:true});
    copyFileSync(from,target);
  };
  for (const path of sources) copy(join(project,path),path);
  copy(process.execPath,'runtime/node.exe');
  copy(join(project,'release-assets/LICENSE-node-24.22.1.txt'),'runtime/LICENSE.txt');
  copy(join(project,'release-assets/开始游玩.txt'),'开始游玩.txt');
  for (const [path,text] of Object.entries(launchers)) writeFileSync(join(root,path),text);
  const write = (path:string,value:unknown,spaces?:number) =>
    writeFileSync(join(root,path),JSON.stringify(value,null,spaces) + '\n');
  write('package.json',{name:pkg.name,private:true,version:pkg.version,type:'module'},2);
  const file = join(work,'generated.sqlite');
  const game = new Game(file,undefined,seed);
  await firstLight(game).finally(()=>game.close());
  write('first-light.soul',packSolo(file));
  write('first-snow.soul',await firstSnow());
  write('first-week.soul',(await verifyWeek()).save);
  const files = payload.map(path=>fileInfo(root,path));
  assert.equal(files.find(f=>f.path==='runtime/node.exe')?.sha256,binaryHash,'运行时与所选官方发行版不符');
  assert.equal(files.find(f=>f.path==='runtime/LICENSE.txt')?.sha256,licenseHash);
  write('manifest.json',{name:pkg.name,version:pkg.version,contentVersion,platform:'win-x64',
    node:process.version,three:pkg.dependencies.three,files},2);
  assert.deepEqual(verifyFiles(root),files);
}

if (import.meta.main) {
  const work = mkdtempSync(join(tmpdir(),'soul-bundle-'));
  try {
    const root = join(work,label);
    await stage(root,work);
    mkdirSync(release,{recursive:true});
    const archive = label + '.zip';
    // Windows 默认按本地代码页保存路径。明确使用 UTF-8，避免跨机器解压时丢失中文名。
    execFileSync('tar.exe',['-acf',join(work,archive),'--options','zip:hdrcharset=UTF-8','-C',work,label],{windowsHide:true});
    const file = fileInfo(work,archive);
    copyFileSync(join(work,archive),join(release,archive));
    copyFileSync(join(root,'manifest.json'),join(release,label + '.manifest.json'));
    writeFileSync(join(release,archive + '.sha256'),file.sha256 + '  ' + archive + '\n');
    console.log(file,payload.length + ' 个载荷文件，另有 manifest.json。输出在 release/regression，使用 verify:bundle -- --rebuilt 复验。');
  } finally { rmSync(work,{force:true,recursive:true}); }
}
