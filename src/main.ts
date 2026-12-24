import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { restoreSolo } from './saves.ts';
import { startGame } from './server.ts';

const samples = [
  {flag:'--snow',label:'白崖索桥样例',file:'first-snow.soul',folder:'data-snow',port:47833},
  {flag:'--sample',label:'东桥日出样例',file:'first-light.soul',folder:'data-sample',port:47832},
  {flag:'--week',label:'两地间的一周',file:'first-week.soul',folder:'data-week',port:47834},
];
const sampleFor = (args:string[])=>samples.find(s=>args.includes(s.flag));

export async function prepare(args: string[], root: string, env: NodeJS.ProcessEnv): Promise<Parameters<typeof startGame>[0]> {
  const sample = sampleFor(args);
  const offline = !!sample || args.includes('--offline');
  const folder = resolve(root, sample?.folder ?? (offline ? 'data' : env.SOUL_DATA || 'data'));
  const port = sample?.port ?? (offline ? 47831 : Number(env.SOUL_PORT || 47831));
  if (!Number.isInteger(port) || port < 0 || port > 65535) throw new Error('请检查 SOUL_PORT 端口号。');
  const file = join(folder, 'game.sqlite');
  if (sample && !existsSync(file)) {
    let input: unknown;
    try { input = JSON.parse(readFileSync(join(root,sample.file),'utf8')); }
    catch { throw new Error('缺少样例或样例损坏，请重新解压完整预演包。'); }
    await restoreSolo(input,folder);
  }
  mkdirSync(folder, {recursive:true});
  const { SOUL_MODEL_URL: url, SOUL_MODEL: model, SOUL_MODEL_KEY: key } = env;
  if (!offline && url && model) return { file,port,model:{url,model,...(key ? {key} : {})} };
  return {file,port};
}

async function run(args: string[]) {
  const settings = await prepare(args,process.cwd(),process.env);
  const game = await startGame(settings);
  const place=sampleFor(args)?.label ?? '灰港食堂';
  console.log('Soul Paradise · ' + place + '  ' + game.url);
  console.log(settings.model ? '可按需请求独立模型。' : '本地叙述已就绪。');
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
    const opener = join(process.env.SystemRoot || 'C:\\Windows','System32','rundll32.exe');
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
