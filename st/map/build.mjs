import { readFile } from 'node:fs/promises';
import { join, posix } from 'node:path';
import { build } from 'esbuild';
import { staticFiles } from '../../src/world/server.ts';
import { sceneKits } from '../../web/world/scene-catalog.js';

// 沿用正式地图的资源白名单。相对 import 指向网页路由，不是磁盘路径。
// 例如 figures.js 要拿正式世界的 atlas.js，同名试玩文件不能进入发布包。
function routesFor(root) {
  const routes=new Map();
  for(const file of staticFiles) {
    const route=file.replace(/^(?:web\/world|web|node_modules\/three\/build)\//,'/');
    if(!route.startsWith('/') || routes.has(route)) throw Error('未知或重复的地图资源 '+file);
    routes.set(route,join(root,file));
  }
  return routes;
}

// 在构建时枚举允许按名称导入的入口。B349 还会按目录复用三份前置材质。
function moduleTable(routes) {
  const paths=new Set([
    ...Object.values(sceneKits).map(kit=>'/'+kit.entry),
    '/scene-assets/OBJ-01/v1/oak.mjs','/scene-assets/WAY-01/v1/stone.mjs','/scene-assets/LIT-01/v1/metal.mjs',
  ]);
  for(const route of routes.keys()) {
    if(!route.startsWith('/scene-assets/cities/') || !route.endsWith('/index.js')) continue;
    if(!routes.has(posix.join(posix.dirname(route),'hooks.json'))) throw Error('城市缺挂点清单 '+route);
    paths.add(route);
  }
  return 'export default new Map(['+[...paths].sort().map(route=>{
    const key=JSON.stringify(route);
    return '['+key+',()=>import('+key+')]';
  }).join(',')+']);';
}

function mapFiles(routes) {
  return {name:'soul-world-map',setup(builder) {
    builder.onResolve({filter:/.*/},({path,importer})=>{
      const route=posix.resolve('/',posix.dirname(importer),path);
      if(!routes.has(route) && route!=='/card.js' && route!=='/modules.js')
        throw Error('地图模块未登记 '+importer+' → '+path);
      return {path:route,namespace:'map'};
    });
    builder.onLoad({filter:/.*/,namespace:'map'},async({path})=>{
      if(path==='/modules.js') return {contents:moduleTable(routes)};
      if(path==='/card.js') return {contents:await readFile(new URL('./card.js',import.meta.url),'utf8')};
      let contents=await readFile(routes.get(path),'utf8');
      // 立体场景和城市共用材质图集。打成单文件时，两个动态入口经 library 与
      // streets 循环引用，异步模块会互等。让打包器一次展开这一组静态依赖。
      // stage.js 每增一个动态入口都要在这里登记，漏一个就会让地图停在空白页且不报错。
      if(path==='/stage.js') {
        const entries={'./view.js':'cardView','./geometry.js':'cardCity','./scene-assets/library.js':'cardLibrary'};
        for(const [file,name] of Object.entries(entries)) {
          const call="import('"+file+"')";
          if(!contents.includes(call)) throw Error('地图动态入口已变更 '+file);
          contents='import * as '+name+' from '+JSON.stringify(file)+';\n'+contents.replaceAll(call,'Promise.resolve('+name+')');
        }
        if(/\bimport\(/.test(contents)) throw Error('stage.js 有未展开的动态入口');
      }
      // 新目录由 characterImage 在取图时解析动态路径。兼容旧版静态图址，避免二次解析 blob URL。
      if(path==='/characters/catalog.js' && !contents.includes('export const characterImage=')) contents=contents.replace(
        /(['"])(\/characters\/(?:(?:portraits|expanded)\/)?[\w.-]+\.png)\1/g,(_,quote,file)=>'globalThis.__soulMap.asset('+JSON.stringify(file)+')');
      if(path.startsWith('/scene-assets/')) {
        // 贴图目录始终相对各自原文件解析。URL 只作包内索引，不向宿主发请求。
        contents=contents.replaceAll('import.meta.url','(globalThis.origin+'+JSON.stringify(path)+')')
          .replace(/\bimport\(\s*(?=new URL\()/g,'globalThis.__soulMap.load(');
      }
      return {contents,loader:'js'};
    });
  }};
}

export async function buildMap(root) {
  const routes=routesFor(root);
  for(const adapter of ['city-kit-base','terrain-skin']) {
    if(!routes.has('/scene-assets/'+adapter+'.js')) throw Error('地图缺少立体装配模块 '+adapter);
  }
  const [bundle,html,assets]=await Promise.all([
    build({
      stdin:{contents:"import '/card.js'; import '/app.js';",sourcefile:'world-entry.js'},
      bundle:true,write:false,platform:'browser',format:'esm',target:'es2022',minify:true,
      define:{'crypto.randomUUID':'globalThis.__soulMap.uuid'},
      plugins:[mapFiles(routes)],
    }),
    readFile(routes.get('/index.html'),'utf8'),
    Promise.all([...routes].filter(([path])=>/\.(?:png|json|css|glb)$/.test(path))
      .map(async([path,file])=>['map'+path,await readFile(file)])),
  ]);
  const page=html.replace('__SOUL_LIBRARY__','soul-st-v1')
    .replace('href="/world.css"','href="__MAP_STYLE__"')
    .replace('src="/app.js"','src="__MAP_SCRIPT__"')
    .replace('<option value="model" disabled>','<option value="model" hidden disabled>');
  if(!page.includes('__MAP_STYLE__') || !page.includes('__MAP_SCRIPT__')) throw Error('地图页面入口已变更');
  return {'map.html':new TextEncoder().encode(page),'map/app.js':bundle.outputFiles[0].contents,...Object.fromEntries(assets)};
}
