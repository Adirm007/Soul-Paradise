import { readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pack, check, restore } from './transfer.ts';
import { worldContent } from './content-pack.ts';

export function save(args:string[]) {
  const [op,filename,folder]=args;
  if (!filename || !filename.toLowerCase().endsWith('.soul') || args.length>3)
    throw new Error('请指定 .soul 文件。用法见世界存档说明。');
  const target=resolve(filename);
  if (op==='export') {
    const source=resolve(folder||process.env.SOUL_WORLD_DATA||'data-world');
    const kit=worldContent(source);
    const data=pack(join(source,'world.sqlite'),kit);
    const report=check(data,kit);
    writeFileSync(target,JSON.stringify(data),{encoding:'utf8',flag:'wx'});
    return report;
  }
  // Windows 文本工具可能给 UTF-8 文件加签名。仅移除文件头，不改正文或参与摘要的内容。
  const readArchive=():unknown=>{
    const bytes=readFileSync(target);
    try {return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));}
    catch (cause) {throw new Error('请使用完整的 UTF-8 世界存档。',{cause});}
  };
  if (op==='check') return check(readArchive(),worldContent(resolve(folder||process.env.SOUL_WORLD_DATA||'data-world')));
  if (op==='import' && folder) return restore(readArchive(),folder,worldContent(resolve(folder)));
  throw new Error('可用 export 文件.soul [源目录]、check 文件.soul [内容目录]、import 文件.soul 新目录。');
}
if (import.meta.main) {
  try {
    const args=process.argv.slice(2);
    const backup=args.length===1 && args[0]==='backup'?'旅程-'+new Date().toISOString().replace(/[:.]/g,'-')+'.soul':null;
    const {branches,actions,pages}=save(backup?['export',backup,'data-world']:args);
    if (backup) console.log('已导出独立旅程 '+backup+'。酒馆进度请另存整个 data-world 目录和相应聊天。');
    if (backup || args[0]==='export') console.log('如使用自制内容，请另存原目录中的 content-pack.json，导入前先将它放到新存档目录中。');
    console.log('校验通过。共 '+branches+' 条分支、'+actions+' 份行动回执、'+pages+' 页正文。');
  } catch (error) {
    const code=(error as NodeJS.ErrnoException).code;
    console.error(code==='EEXIST'?'目标文件已经存在，请另取文件名。':
      error instanceof SyntaxError?'存档文件不完整或无法解析。':error instanceof Error?error.message:'迁档失败。');
    process.exitCode=1;
  }
}
