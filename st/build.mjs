import {createHash} from 'node:crypto';
import {readFile,writeFile,mkdir,unlink} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {build} from 'esbuild';
import {valid,mapIndex} from './fixed.mjs';
import {packMap} from './map/packs.mjs';
import {card,pictureCard} from '../src/world/card.ts';
import {edition} from '../src/world/game.ts';
import {library} from '../src/world/library.ts';
import {engineOptions} from './engine/build.mjs';
import {buildMap} from './map/build.mjs';
import {buildLegacyCard} from './legacy.mjs';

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
    name+'\n'+await readFile('node_modules/'+name+'/LICENSE','utf8'))),
]);
map['NOTICE.txt']=Buffer.from(notices.join('\n\n'));
const {output,targets}=packMap(map);
Object.assign(output,{'engine.js':engine,'engine.wasm':wasm,'runtime.js':runtime});
const data=structuredClone(card.data);
data.character_version=version;
data.creator_notes='导入本卡的世界书、正则和酒馆助手脚本，允许脚本运行。首次打开自动下载固定版本内容，准备好后点「进入世界」。'+
  '地图、战斗、聊天和存档共用一份浏览器账本。请保留当前浏览器的酒馆站点数据。点「检查内容更新」可手动升级。';
data.character_book.entries=data.character_book.entries.filter(e=>!e.comment.startsWith('SP·'));
if(data.character_book.entries.length!==89) throw Error('原书条目数有变，请核对发行内容。');
// 避免与历史稿的 EJS 条目混用。原书、角色卡指令与脚本接口一并纳入兼容性检查。
data.extensions.world='夜历四百年 · 天亮只到城门';
data.description=data.description.replace(data.character_book.name,data.extensions.world);
data.character_book.name=data.extensions.world;
const [script]=data.extensions.tavern_helper.scripts;
script.name='天亮只到城门 · 完整世界';
script.info='下载并校验完整资源，在本浏览器中运行地图与账本，跟随聊天切页、编辑和回溯。';
script.content='';
const manifest={schema:1,repo:'Adirm007/Soul-Paradise',version,contentId:edition(library),
  cardId:sha(JSON.stringify({...data,character_version:''})),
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
const png=pictureCard({...card,data});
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
  buildLegacyCard(),
]);
await Promise.all(stale.map(name=>unlink('fixed/'+name)));
await writeFile('fixed/manifest.json',JSON.stringify(manifest,null,2)+'\n');
console.log('v'+version,'PNG',png.length,sha(png),'资源',Object.keys(output).length,
  Object.values(output).reduce((n,file)=>n+file.length,0),'字节','世界书',data.character_book.entries.length);
