import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

export function fileInfo(root: string, path: string) {
  if (path.split('/').some(s => !s || /^[.]+$/.test(s) || /[:\\]/.test(s))) throw new Error('清单路径无效。');
  const content = readFileSync(join(root,path));
  return {path,bytes:content.length,sha256:createHash('sha256').update(content).digest('hex')};
}

export function verifyFiles(root: string) {
  const manifest = JSON.parse(readFileSync(join(root,'manifest.json'),'utf8'));
  const files: ReturnType<typeof fileInfo>[] = manifest.files;
  if (!Array.isArray(files) || !files.length) throw new Error('文件清单不完整。');
  const errors: string[] = [];
  for (const file of files) {
    try {
      const actual = fileInfo(root,file.path);
      if (actual.bytes !== file.bytes || actual.sha256 !== file.sha256) errors.push('内容不一致  ' + file.path);
    } catch {
      errors.push('找不到或无法读取  ' + file.path);
    }
  }
  if (errors.length) throw new Error(errors.join('\n'));
  return files;
}

if (import.meta.main) {
  try {
    const files = verifyFiles(process.cwd());
    console.log('已核对 ' + files.length + ' 个程序与资源文件。存档目录不参与检查。');
  } catch (error) {
    console.error(error instanceof Error ? error.message : '无法读取文件清单。');
    console.error('请把原包重新解压到新目录，另行保留自己的进度。');
    process.exitCode = 1;
  }
}
