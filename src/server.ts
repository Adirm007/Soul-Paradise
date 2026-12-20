import { serve } from './host.ts';
import { Game } from './game.ts';
import { GuestFileError } from './guest-png.ts';
import type { Model } from './narration.ts';

const files = new Map([
  ['/', 'text/html; charset=utf-8'], ['/style.css', 'text/css; charset=utf-8'],
  ['/encounter.css', 'text/css; charset=utf-8'],
  ['/outfit.css', 'text/css; charset=utf-8'],
  ['/faith.css', 'text/css; charset=utf-8'],
  ['/council.css', 'text/css; charset=utf-8'],
  ['/guide.css', 'text/css; charset=utf-8'], ['/guide.js', 'text/javascript; charset=utf-8'],
  ['/mail.css', 'text/css; charset=utf-8'], ['/mail.js', 'text/javascript; charset=utf-8'],
  ['/return-lamp.css','text/css; charset=utf-8'], ['/return-lamp.js','text/javascript; charset=utf-8'],
  ['/guests.css','text/css; charset=utf-8'], ['/guests.js','text/javascript; charset=utf-8'], ['/party.js','text/javascript; charset=utf-8'],
  ['/tram.css','text/css; charset=utf-8'],
  ['/party.css','text/css; charset=utf-8'],
  ['/bonds.css','text/css; charset=utf-8'], ['/bonds.js','text/javascript; charset=utf-8'],
  ['/ivo.png','image/png'],
  ['/snow.js', 'text/javascript; charset=utf-8'],
  ['/app.js', 'text/javascript; charset=utf-8'], ['/history.js', 'text/javascript; charset=utf-8'],
  ['/expedition.js', 'text/javascript; charset=utf-8'],
  ['/night.js', 'text/javascript; charset=utf-8'], ['/night.css', 'text/css; charset=utf-8'],
  ['/wraith.png', 'image/png'],
  ['/surfaces.png','image/png'], ['/artisan.png','image/png'],
  ['/map.js', 'text/javascript; charset=utf-8'], ['/kitchen.png', 'image/png'], ['/bridge.png', 'image/png'],
  ['/pieces.png', 'image/png'], ['/riverside.png', 'image/png'],
]);
const scripts = ['engine.js', 'models.js', 'rooms.js', 'outside.js', 'decor.js', 'materials.js', 'kitchen.js', 'atmosphere.js', 'lens.js', 'town.js',
  'encounter.js', 'field.js', 'visitors.js', 'outfit.js', 'faith.js', 'council.js', 'porters.js',
  'tram.js', 'sprites.js', 'atlas.js', 'figures.js', 'ray.js', 'escort.js'];
for (const name of ['pilgrims','noel','noel-back','noel-road','finn','crew','ray','herd','underpass'])
  files.set('/'+name+'.png','image/png');
for (const name of scripts) files.set('/' + name, 'text/javascript; charset=utf-8');
const engineFiles = ['/three.module.js','/three.core.js'];
for (const name of engineFiles) files.set(name, 'text/javascript; charset=utf-8');

// 交付清单与服务实际可访问的资源共用同一个白名单。
const resource=(route:string)=>route==='/ivo.png'?'examples/伊沃-棋子.png':engineFiles.includes(route)
  ? 'node_modules/three/build'+route : 'web'+(route==='/'?'/index.html':route);
export const staticFiles = Array.from(files.keys(),resource);

export async function startGame(options: { file: string; port: number; model?: Model; seed?: string }) {
  const game = new Game(options.file, options.model, options.seed);
  return serve(game,options.port,files,resource,error=>error instanceof GuestFileError);
}
