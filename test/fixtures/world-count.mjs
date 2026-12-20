// 与 Node 的 spec 并列使用。仅记测试文件、标题和结果，保留正式世界与封存回归两组独立分母。
import { relative } from 'node:path';

export default async function* counts(events) {
  for await (const {type,data} of events) {
    if(!['test:pass','test:fail'].includes(type)) continue;
    const file=relative(process.cwd(),data.file??'').replaceAll('\\','/');
    const group=/^test\/(?:browser\/)?world(?:-|\.)/.test(file)?'world':
      /^test\/(?:browser\/)?[^/]+\.test\.ts$/.test(file)?'archive':'unknown';
    const status=data.skip?'skip':data.todo?'todo':type.slice(5);
    yield JSON.stringify({file,group,status,name:data.name,ms:data.details?.duration_ms})+'\n';
  }
}
