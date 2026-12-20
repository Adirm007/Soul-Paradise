import { mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { packSolo, restoreSolo } from './saves.ts';
import { verifyJourney } from './verify-save.ts';

const usage = [
  'node src/save.ts export <新文件.soul> [原数据目录或数据库]',
  'node src/save.ts check <文件.soul>',
  'node src/save.ts import <文件.soul> <新数据目录>',
].join('\n');

function fromDisk(path: string) {
  const file = statSync(path).isDirectory() ? join(path,'game.sqlite') : path;
  return packSolo(file);
}

function fromArchive(path: string): unknown {
  const bytes = readFileSync(path);
  try {
    return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
  } catch { throw new Error('存档文件损坏或不完整，请重新复制 .soul 文件。'); }
}

async function run(args: string[]) {
  const [operation,source,target] = args;
  if (!source || args.length > 3) throw new Error(usage);
  if (operation === 'export') {
    const pack = fromDisk(target || process.env.SOUL_DATA || 'data');
    verifyJourney(pack.data);
    writeFileSync(source,JSON.stringify(pack) + '\n',{flag:'wx'});
    console.log('已导出独立档，包含所有分支和日志。分享前请检查私人文字、来客原稿与图片。');
    console.log('SHA-256（数据） ' + pack.sha256);
    return;
  }
  if (!(operation === 'check' && !target || operation === 'import' && target))
    throw new Error(usage);
  const pack = fromArchive(source);
  const folder = target || mkdtempSync(join(tmpdir(),'soul-check-'));
  try {
    const {branches,snapshots,events,pages} = await restoreSolo(pack,folder);
    console.log((target ? '已恢复并重开' : '校验及临时重开通过') + '。' + branches + ' 条分支，' +
      snapshots + ' 份快照，' + events + ' 笔回执，' + pages + ' 页日志。');
    if (target) console.log('请将 SOUL_DATA 指向新目录，再启动游戏。');
  } finally {
    if (!target) rmSync(folder,{recursive:true,force:true});
  }
}

if (import.meta.main) {
  try { await run(process.argv.slice(2)); }
  catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    const message = code === 'EEXIST' ? '目标文件已存在，请换一个新文件名。'
      : code === 'ENOENT' ? '找不到文件或目录，请核对路径。'
      : code === 'ERR_SQLITE_ERROR' ? '数据库读取失败，请检查存档是否完整。'
      : error instanceof TypeError || error instanceof SyntaxError ? '存档结构损坏或不完整。'
      : error instanceof Error ? error.message : '无法处理存档。';
    console.error(message);
    process.exitCode = 1;
  }
}
