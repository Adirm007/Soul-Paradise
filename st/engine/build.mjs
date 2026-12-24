import { readFile, readdir } from 'node:fs/promises';
import { join, relative } from 'node:path';

// 白名单只包含 WorldGame 的只读数据。试玩、用户数据和本地服务都不进入浏览器。
async function worldFiles(root) {
  const cities='src/world/cities/';
  const extensions='content/extensions/';
  const read=file=>readFile(join(root,file),'utf8');
  const [manifest,extras]=await Promise.all([
    read(cities+'manifest.json').then(JSON.parse),
    readdir(join(root,extensions),{withFileTypes:true}).catch(error=>{
      if (error.code!=='ENOENT') throw error;
      return [];
    }),
  ]);
  const names=['manifest.json','nations.json','settlement-templates.json',...manifest.cities.map(({id,file})=>{
    if (!/^[a-z][a-z0-9_.]*$/.test(id)||file!==id+'.json') throw Error('无效城市蓝图路径');
    return file;
  })];
  const files=[...names.map(file=>cities+file),'tavern/world/Soul-Paradise-世界书.json',
    ...extras.filter(file=>file.isFile()&&/\.json$/i.test(file.name)).map(file=>extensions+file.name)];
  const records=await Promise.all(files.map(async file=>['/'+file,await read(file)]));
  return {contents:'export default new Map('+JSON.stringify(records)+')',watchFiles:files.map(file=>join(root,file))};
}

export function engineOptions(root) {
  const engine=file=>join(root,'st','engine',file);
  return {
    entryPoints:[engine('runtime.mjs')],
    inject:[engine('buffer.mjs')],
    plugins:[{
      name:'soul-browser-engine',
      setup(build) {
        const shims={
          'node:sqlite':'database.mjs','node:crypto':'portable.mjs','node:util':'portable.mjs',
          'node:zlib':'png.mjs','node:fs':'files.mjs','node:url':'files.mjs','node:path':'files.mjs',
          'node:module':'registry.cjs',
        };
        build.onResolve({filter:/^node:/},({path})=>{
          if (!Object.hasOwn(shims,path)) throw Error('未提供浏览器接口 '+path);
          return {path:engine(shims[path])};
        });
        build.onResolve({filter:/^soul:files$/},({path})=>({path,namespace:'soul'}));
        build.onLoad({filter:/.*/,namespace:'soul'},()=>worldFiles(root));
        // 原模块用 new URL(relative, import.meta.url) 取文件。使用包内虚拟路径，绝不读取宿主 URL。
        build.onLoad({filter:/[\\/]src[\\/]world[\\/](cities[\\/](registry|templates)|components|narrative-sync)\.ts$/},
          async ({path})=>{
            const url='file:///'+relative(root,path).replaceAll('\\','/');
            const contents=(await readFile(path,'utf8')).replaceAll('import.meta.url',JSON.stringify(url));
            return {loader:'ts',contents};
          });
      },
    }],
  };
}
