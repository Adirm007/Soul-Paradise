import assert from 'node:assert/strict';
import { constants, copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, posix, resolve } from 'node:path';
import { staticFiles } from '../../src/world/server.ts';
import { checkedHd2dAssets } from './hd2d-assets.ts';
export { checkedHd2dAssets };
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
  ...['compile','connection','fingerprint','index','interior-data-v4','interior-v4','nav','polygon','projection','scale','types'].map(name=>'space3d/'+name),
  ...['index','alden','ashport','blackwell','kalmor','mornhall','sylvane','velk','yoimi'].map(name=>'cities/v4/'+name),
  ...['dedupe','settlement-dressing','settlement-v4','wild-v4'].map(name=>'procgen/'+name),
  'annex','chronicle','combat','commands','company','courier','decisions','devotion','expedition','settlements','systems','travel','watch','edition','events','game','illumination','interior','library','main','map','objects','passage','planning','save',
  'server','shipments','simulation','space','story','transfer','voyage','wayfinding','content-pack',
  'appearance','calendar','components','doors','plant-lamp','scene','scene-facts','scene-space','scene-surfaces',
  'scene-transition','town','town-layout','weather','weather-sight','wild-layout','wilderness'];
export const runtimeFiles=[...core.map(s=>'src/'+s+'.ts'),...world.map(s=>'src/world/'+s+'.ts'),
  ...['anomalies','arena','commissions','recipes','delve','enterprise','gear','gathering','growth','husbandry','nightmarks','retinue','standing'].map(s=>'content/depth/'+s+'.json'),
  'content/world.json','content/campaign.json','content/society.json','content/life.json','tavern/world/'+BOOK_FILE,
  ...['manifest.json','nations.json','settlement-templates.json',...cityManifest.cities.map(c=>c.file)].map(name=>'src/world/cities/'+name),
  ...staticFiles,'web/world/fonts/OFL.txt','node_modules/three/LICENSE','node_modules/three/package.json','node_modules/three/src/extras/lib/earcut.js'];
const packageInfo={name:'soul-paradise-world',private:true,version:worldVersion,type:'module'};

export function checkReleaseText(file:string,text:string) {
  assert.doesNotMatch(text,/雪路|七天档|诺尔|伊沃|缺角|noel|finn|underpass|returnLamp|east-bridge|first-week/i,file);
  assert.doesNotMatch(text,/(?:^|[\s"'=])(?:[a-z]:[\\/]|file:\/\/\/|\/(?:Users|home)\/)[^\s"']+|\.sqlite-(?:wal|shm)|SOUL_MODEL_KEY\s*=\s*\S+|Bearer sk-/im,file);
}

// 两次独立启动都按白名单复制。连类型依赖也要完整，测试工具、个人目录、回归资料都不随包走。
export function copyWorld(destination:string) {
  assert.equal(new Set(runtimeFiles).size,runtimeFiles.length);
  // 复制前整批核对版本及来源。游戏启动时无需清单生成器、原稿目录或任务板。
  const assets=artManifest();
  const expected=[...assets.adapters,...assets.batches.flatMap(b=>b.files)].map(f=>f.path);
  expected.push(...checkedHd2dAssets().published);
  for(const {id,module} of cityManifest.cities) {
    const directory=posix.dirname(module);
    if(id==='blackwell')expected.push('web/world/scene-assets/'+directory+'/banks.js');
    for(const piece of ['index.js','districts.js','facades.js','interiors.js','landmarks.js','materials.js','props.js','hooks.json'])
      expected.push('web/world/scene-assets/'+directory+'/'+piece);
  }
  expected.sort();
  const actual=runtimeFiles.filter(s=>s.startsWith('web/world/scene-assets/')||s==='web/world/scene-catalog.js');
  assert.deepEqual(actual.sort(),expected,'运行资源超出已验场景清单');
  for (const file of runtimeFiles) {
    const source=join(project,file),copy=join(destination,file);
    if (!file.startsWith('node_modules/') && !/\.(?:png|glb|woff2)$/.test(file)) {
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
