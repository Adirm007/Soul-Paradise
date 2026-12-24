import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { startWorld } from './server.ts';
import { worldContent } from './content-pack.ts';

export function prepare(args:string[],root:string,env:NodeJS.ProcessEnv) {
  const offline=args.includes('--offline');
  const folder=resolve(root,offline?'data-world':env.SOUL_WORLD_DATA||'data-world');
  const port=offline?47835:Number(env.SOUL_WORLD_PORT||47835);
  if (!Number.isInteger(port)||port<0||port>65535) throw new Error('请检查 SOUL_WORLD_PORT 端口号。');
  mkdirSync(folder,{recursive:true});
  const file=join(folder,'world.sqlite');
  const {SOUL_MODEL_URL:url,SOUL_MODEL:model,SOUL_MODEL_KEY:key}=env;
  return {file,port,kit:worldContent(folder),...(!offline&&url&&model?{model:{url,model,...(key?{key}:{})}}:{})};
}

async function run(args:string[]) {
  const settings=prepare(args,process.cwd(),process.env);
  const game=await startWorld(settings);
  console.log('Soul Paradise · 世界主卡  '+game.url);
  const extra=settings.kit.extension;
  if (extra) console.log('已加载 '+extra.name+'（'+extra.id+' 第 '+extra.version+' 版）。迁档时请同时保管 content-pack.json。');
  console.log(settings.model?'独立模型已配置，仅在选择模型并发送后调用。':'使用本地叙事。酒馆内可选用宿主生成。');
  const windowed = args.includes('--window');
  console.log(windowed ? '操作后自动存档。回到此窗口按回车退出。' : '操作后自动存档，按 Ctrl+C 退出。');
  let stopping = false;
  function stop() {
    if (stopping) return;
    stopping = true;
    process.stdin.pause();
    void game.close();
  }
  if (windowed) process.stdin.once('data',stop);
  process.once('SIGINT',stop);
  process.once('SIGTERM',stop);
  if (process.platform === 'win32' && args.includes('--open')) {
    if (!process.env.SystemRoot) {
      console.log('请手动打开上方地址。');
      return;
    }
    const opener = join(process.env.SystemRoot,'System32','rundll32.exe');
    const child = spawn(opener,['url.dll,FileProtocolHandler', game.url],{windowsHide:true,stdio:'ignore'});
    child.on('error', () => console.log('请手动打开上方地址。'));
    child.unref();
  }
}

if (import.meta.main) {
  try { await run(process.argv.slice(2)); }
  catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    console.error(code === 'EADDRINUSE' ? '端口已占用。请检查游戏是否已启动，或先关闭旧窗口。'
      : code === 'EACCES' || code === 'EPERM' ? '无法写入。请将完整游戏解压至可写目录。'
      : error instanceof Error ? error.message : '未能启动游戏。');
    process.exitCode = 1;
  }
}
