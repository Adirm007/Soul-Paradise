import records from 'soul:files';

export const fileURLToPath=url=>decodeURIComponent(url.pathname);
const key=file=>typeof file==='string'?file:fileURLToPath(file);
export const join=(dir,file)=>dir.replace(/\/$/,'')+'/'+file;

export function readFileSync(file,encoding) {
  const data=records.get(key(file));
  if (encoding!=='utf8'||data===undefined) throw Error('缺少世界数据 '+key(file));
  return data;
}
export function existsSync(file) {
  const path=key(file);
  return records.has(path)||[...records.keys()].some(name=>name.startsWith(join(path,'')));
}
export function readdirSync(dir) {
  const prefix=join(dir,'');
  return [...records.keys()].filter(file=>file.startsWith(prefix))
    .map(file=>({name:file.slice(prefix.length),isFile:()=>true}));
}
