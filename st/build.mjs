import {createHash} from 'node:crypto';
import {readFile,writeFile,mkdir,unlink} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {build} from 'esbuild';
import {valid,mapIndex} from './fixed.mjs';
import {packMap} from './map/packs.mjs';
import {buildCard,pictureCard} from '../src/world/card.ts';
import {edition} from '../src/world/game.ts';
import {library} from '../src/world/library.ts';
import {engineOptions} from './engine/build.mjs';
import {buildMap} from './map/build.mjs';

const root=fileURLToPath(new URL('../',import.meta.url));
process.chdir(root);
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const {stVersion:version}=JSON.parse(await readFile('package.json','utf8'));
if(!/^\d+\.\d+\.\d+$/.test(version)) throw Error('请使用三段数字版本。');
const bundle=async options=>(await build({bundle:true,platform:'browser',format:'esm',
  minify:true,target:'es2022',charset:'utf8',write:false,legalComments:'inline',...options})).outputFiles[0].contents;
const [engine,wasm,runtime,map,notices]=await Promise.all([
  bundle({...engineOptions(root),define:{__SOUL_VERSION__:JSON.stringify(version)},format:'iife',globalName:'SoulEngine',footer:{js:'export default SoulEngine;'}}),
  readFile('node_modules/sql.js/dist/sql-wasm-browser.wasm'),
  bundle({entryPoints:['st/runtime.js']}),
  buildMap(root),
  Promise.all(['three','sql.js','@noble/hashes','fflate','buffer','base64-js','ieee754'].map(async name=>
    name+'\n'+await readFile('node_modules/'+name+'/LICENSE','utf8')).concat(readFile('web/world/fonts/OFL.txt','utf8'))),
]);
map['NOTICE.txt']=Buffer.from(notices.join('\n\n'));
const {output,targets}=packMap(map);
Object.assign(output,{'engine.js':engine,'engine.wasm':wasm,'runtime.js':runtime});
const card=buildCard(),{data}=card;
const [script]=data.extensions.tavern_helper.scripts;
const manifest={schema:1,repo:'Adirm007/Soul-Paradise',version,contentId:edition(library),
  cardId:sha(JSON.stringify(data)),
  files:Object.fromEntries(Object.entries(output).map(([name,bytes])=>[name,
    {bytes:bytes.length,sha256:sha(bytes),...(targets[name]?{target:targets[name]}:{})}]))};
if(!valid(manifest)) throw Error('发行清单或单文件大小不符');
const index=mapIndex(true);
for(const [name,file] of Object.entries(output)) index.add(name,manifest.files[name],file);
index.finish();
if(!Object.keys(map).every(key=>index.files[key])) throw Error('分卷遗漏地图文件');
const loader=await bundle({entryPoints:['st/loader.js'],format:'iife',legalComments:'none',
  define:{__SOUL_FIXED__:JSON.stringify(manifest)}});
const license=notices.filter(text=>/^(@noble\/hashes|fflate)\n/.test(text)).join('\n\n');
script.content=('/*!\n'+license+'\n*/\n'+new TextDecoder().decode(loader)).replaceAll('</script','<\\/script');
data.character_version=version;
const png=pictureCard(card);
// 仅清理旧清单拥有且内容仍与文件名相符的分卷，其他文件继续由发布检查报告。
const previous=await readFile('fixed/manifest.json','utf8').then(JSON.parse,error=>{
  if(error.code!=='ENOENT') throw error;
});
const stale=[];
for(const [name,info] of Object.entries(previous?.files??{})){
  if(Object.hasOwn(output,name)||!/^pack-[a-f0-9]{64}\.bin$/.test(name)||name!=='pack-'+info.sha256+'.bin')continue;
  const old=await readFile('fixed/'+name).catch(error=>{if(error.code!=='ENOENT')throw error;});
  if(old&&old.length===info.bytes&&sha(old)===info.sha256) stale.push(name);
}
await Promise.all(['fixed','release/st'].map(dir=>mkdir(dir,{recursive:true})));
await Promise.all([
  ...Object.entries(output).map(([name,bytes])=>writeFile('fixed/'+name,bytes)),
  writeFile('fixed/NOTICE.txt',notices.join('\n\n')),
  writeFile('release/st/Soul-Paradise.png',png),
]);
await Promise.all(stale.map(name=>unlink('fixed/'+name)));
await writeFile('fixed/manifest.json',JSON.stringify(manifest,null,2)+'\n');
console.log('v'+version,'PNG',png.length,sha(png),'资源',Object.keys(output).length,
  Object.values(output).reduce((n,file)=>n+file.length,0),'字节','世界书',data.character_book.entries.length);
