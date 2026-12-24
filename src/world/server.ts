import { existsSync, lstatSync, readdirSync } from 'node:fs';
import { worldRegistry } from './components.ts';
import { cityManifest } from './cities/registry.ts';
import { GuestFileError } from '../guest-png.ts';
import { serve } from '../host.ts';
import { WorldGame, type Settings } from './game.ts';
import { sceneFiles } from '../../web/world/scene-catalog.js';
import { characterFiles } from '../../web/world/characters/catalog.js';

const pages=['app.js','host.js','view.js','geometry.js','terrain.js','landscape.js','stage.js','flat.js','arrange.js','journey.js','reading.js','world.css'];
pages.push('depth-panels.js','atlas.js','rooms.js','climber.js','fieldbook.js','visitors.js','render-clock.js','weather.js','lighting.js','water.js','pigment.js');
const shared=['materials.js','sprites.js','figures.js','models.js','history.js',
  'pilgrims.png','crew.png','ray.png','herd.png','surfaces.png','artisan.png'];
export const fontFile='fonts/soul-serif.woff2';
const engine=['three.module.js','three.core.js'];
const resources=new Map<string,string>([['/','web/world/index.html']]);
for (const file of [...pages,fontFile,...sceneFiles,...characterFiles]) resources.set('/'+file,'web/world/'+file);
for (const file of shared) resources.set('/'+file,'web/'+file);
for (const file of engine) resources.set('/'+file,'node_modules/three/build/'+file);
const base='/scene-assets/';
resources.set(base+'city-kit-base.js','web/world/scene-assets/city-kit-base.js');
const kitFiles=['web/world/scene-assets/models.js'];
// 仅在启动/构建时枚举发行目录。请求时只查表，不将 URL 拼到磁盘路径上。
function registerTree(route:string, allowed:RegExp) {
  const dir=new URL('../../web/world'+route,import.meta.url);
  if(!existsSync(dir) || !lstatSync(dir).isDirectory()) return;
  for(const entry of readdirSync(dir,{withFileTypes:true}).sort((a,b)=>a.name.localeCompare(b.name,'en'))) {
    if(!/^[\w-]+(?:\.[\w-]+)*$/.test(entry.name)) continue;
    const key=route+entry.name;
    // Blender 的 TemporaryDirectory 会出现在发布目录下，半成品不能进入包。
    if(entry.isDirectory() && !/^tmp[\w-]{8}$/.test(entry.name)) registerTree(key+'/',allowed);
    else if(entry.isFile() && allowed.test(entry.name)) kitFiles.push('web/world'+key);
  }
}
registerTree('/hd2d/',/\.js$/);
registerTree(base+'textures/',/^(?:manifest\.json|.+\.png)$/);
registerTree(base+'models/',/^(?:manifest\.json|.+\.glb)$/);
// 与旧委托的 sceneFiles 独立，供独立复制、发行包内容核对共用。
export const hd2dFiles=Object.freeze(kitFiles);
for(const file of hd2dFiles) resources.set(file.slice('web/world'.length),file);
const assets=['index.js','materials.js','districts.js','facades.js','interiors.js','landmarks.js','props.js','hooks.json','banks.js'];
function cityFile(route:string) {
  const match=/^\/scene-assets\/cities\/([a-z][a-z0-9_.]*)\/([a-z]+\.(?:js|json))$/.exec(route);
  if (!match || !assets.includes(match[2]!) || route.includes('..')) return;
  const city=match[1]!;
  if(match[2]==='banks.js'&&city!=='blackwell')return;
  const path=base+'cities/'+city+'/';
  const blueprint=worldRegistry().cities.get(city);
  const entry=cityManifest.cities.find(row=>row.id===city);
  if (!blueprint || blueprint.retired || entry && base+entry.module!==path+'index.js') return;
  const url=new URL('../../web/world'+path,import.meta.url);
  if (!existsSync(url) || !lstatSync(url).isDirectory()) return;
  const file=new URL(match[2]!,url);
  if (existsSync(file) && lstatSync(file).isFile()) return 'web/world'+route;
}
export const staticFiles=[...new Set([...resources.values(),...[...worldRegistry().cities.values()].flatMap(({id})=>
  assets.flatMap(name=>cityFile(base+'cities/'+id+'/'+name)??[]))])];
const mime=(route:string)=>route==='/'?'text/html; charset=utf-8':route.endsWith('.css')?'text/css; charset=utf-8':
  route.endsWith('.json')?'application/json; charset=utf-8':route.endsWith('.png')?'image/png':
  route.endsWith('.glb')?'model/gltf-binary':route.endsWith('.woff2')?'font/woff2':'text/javascript; charset=utf-8';
const lookup=(route:string)=>route.startsWith(base+'cities/')?cityFile(route):resources.get(route);
const files={get:(route:string)=>lookup(route)?mime(route):undefined};
export function startWorld(options:Settings & {port:number;file:string}) {
  return serve(new WorldGame(options.file,options),options.port,files,route=>lookup(route)??'',e=>e instanceof GuestFileError);
}
