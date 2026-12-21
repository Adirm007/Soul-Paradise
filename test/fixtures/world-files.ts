import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { constants, copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, posix, resolve } from 'node:path';
import { hd2dFiles, staticFiles } from '../../src/world/server.ts';
import { artManifest } from './world-art.ts';

import { cityManifest } from '../../src/world/cities/registry.ts';
import { BOOK_FILE } from '../../src/world/narrative-sync.ts';
import { worldVersion } from '../../src/world/edition.ts';

export const project=resolve(import.meta.dirname,'../..');
export { worldVersion };
const core=['guest-store','guest-files','guest-png','furniture','host','initiative','journal','model','roads','sanity','session','souls','time'];
const depth=['anomaly','arena','commissions','cookery','delve','enterprise','forge','gathering','growth','husbandry','nightmark','retinue','standing'];
const world=['depth-bus','depth-types',...depth,'academy','contracts','economy','estate','factions','gambling','life-sim','magic','narrative-sync','newspaper','races','relics','venues','voyage-book',
  ...['index','projection','registry','residents','rules','settlement','templates','types'].map(name=>'cities/'+name),
  'annex','chronicle','combat','commands','company','courier','decisions','devotion','expedition','settlements','systems','travel','watch','edition','events','game','illumination','interior','library','main','map','objects','passage','planning','save',
  'server','shipments','simulation','space','story','transfer','voyage','wayfinding','content-pack',
  'appearance','calendar','components','doors','plant-lamp','scene','scene-facts','scene-space','scene-surfaces',
  'scene-transition','town','town-layout','weather','weather-sight','wild-layout','wilderness'];
export const runtimeFiles=[...core.map(s=>'src/'+s+'.ts'),...world.map(s=>'src/world/'+s+'.ts'),
  ...['anomalies','arena','commissions','recipes','delve','enterprise','gear','gathering','growth','husbandry','nightmarks','retinue','standing'].map(s=>'content/depth/'+s+'.json'),
  'content/world.json','content/campaign.json','content/society.json','content/life.json','tavern/world/'+BOOK_FILE,
  ...['manifest.json','nations.json','settlement-templates.json',...cityManifest.cities.map(c=>c.file)].map(name=>'src/world/cities/'+name),
  ...staticFiles,'node_modules/three/LICENSE'];
const packageInfo={name:'soul-paradise-world',private:true,version:worldVersion,type:'module'};

export function checkReleaseText(file:string,text:string) {
  assert.doesNotMatch(text,/雪路|七天档|诺尔|伊沃|缺角|noel|finn|underpass|returnLamp|east-bridge|first-week/i,file);
  assert.doesNotMatch(text,/(?:^|[\s"'=])(?:[a-z]:[\\/]|file:\/\/\/|\/(?:Users|home)\/)[^\s"']+|\.sqlite-(?:wal|shm)|SOUL_MODEL_KEY\s*=\s*\S+|Bearer sk-/im,file);
}

type HashedAsset={file:string;sha256:string};
type Channel='albedo'|'normal'|'orm'|'emissive';
type Texture=Record<Channel,string|null>&{sha256:Partial<Record<Channel,string>>};

function checkedHd2dAssets() {
  const root='web/world/scene-assets/';
  const listed=[root+'models.js'];
  const hashes=new Map<string,string>();
  function manifest(directory:string) {
    const file=root+directory+'/manifest.json';
    listed.push(file);
    return JSON.parse(readFileSync(join(project,file),'utf8'));
  }
  function add(directory:string,{file,sha256}:HashedAsset) {
    const path=root+directory+'/'+file;
    assert.ok(!hashes.has(path),path+' 在清单中重复');
    hashes.set(path,sha256);
  }
  const atlas:{shared:Record<string,HashedAsset>;materials:Record<string,Texture>;extras:Record<string,Texture>}=manifest('textures');
  for(const asset of Object.values(atlas.shared)) add('textures',asset);
  for(const group of [atlas.materials,atlas.extras]) for(const texture of Object.values(group)) {
    for(const channel of ['albedo','normal','orm','emissive'] as const) {
      const file=texture[channel],sha256=texture.sha256[channel];
      if(channel==='emissive' && file===null && sha256===undefined) continue;
      assert.ok(file && sha256,'纹理缺少路径或哈希 '+channel);
      add('textures',{file,sha256});
    }
  }
  for(const kit of ['arch','interior','nature','street']) {
    const directory='models/'+kit;
    const {assets}:{assets:Record<string,HashedAsset & {lod1?:HashedAsset}>}=manifest(directory);
    for(const asset of Object.values(assets)) {
      add(directory,asset);
      if(asset.lod1) add(directory,asset.lod1);
    }
  }
  // 先核对完整路径集合，再读取清单指向的二进制文件。
  const published=hd2dFiles.filter(path=>path.startsWith(root));
  assert.deepEqual(published.sort(),[...listed,...hashes.keys()].sort(),'HD-2D 资源与发行清单不一致');
  for(const [path,sha256] of hashes)
    assert.equal(createHash('sha256').update(readFileSync(join(project,path))).digest('hex'),sha256,path);
  return published;
}

// 两次独立启动都按白名单复制。连类型依赖也要完整，测试工具、个人目录、回归资料都不随包走。
export function copyWorld(destination:string) {
  assert.equal(new Set(runtimeFiles).size,runtimeFiles.length);
  // 复制前整批核对版本及来源。游戏启动时无需清单生成器、原稿目录或任务板。
  const assets=artManifest();
  const expected=[...assets.adapters,...assets.batches.flatMap(b=>b.files)].map(f=>f.path);
  expected.push(...checkedHd2dAssets());
  for(const {module} of cityManifest.cities) {
    const directory=posix.dirname(module);
    for(const piece of ['index.js','districts.js','facades.js','interiors.js','landmarks.js','materials.js','props.js','hooks.json'])
      expected.push('web/world/scene-assets/'+directory+'/'+piece);
  }
  expected.sort();
  const actual=runtimeFiles.filter(s=>s.startsWith('web/world/scene-assets/')||s==='web/world/scene-catalog.js');
  assert.deepEqual(actual.sort(),expected,'运行资源超出已验场景清单');
  for (const file of runtimeFiles) {
    const source=join(project,file),copy=join(destination,file);
    if (!file.startsWith('node_modules/') && !/\.(?:png|glb)$/.test(file)) {
      const text=readFileSync(source,'utf8');
      checkReleaseText(file,text);
      if (file.endsWith('.ts')) for (const match of text.matchAll(/(?:\bfrom\s*|\bimport\s*(?:\(\s*)?)['"](\.[^'"]+)['"]/g)) {
        const name=posix.join(posix.dirname(file),match[1]!);
        assert.ok(runtimeFiles.includes(name),file+' 引用包外文件 '+name);
      }
    }
    mkdirSync(dirname(copy),{recursive:true});
    copyFileSync(source,copy,constants.COPYFILE_EXCL);
  }
  writeFileSync(join(destination,'package.json'),JSON.stringify(packageInfo,null,2)+'\n',{flag:'wx'});
  return assets;
}
