// 交付目录的影片逐段完整解码。录制帧与编码帧分账，VFR 可能合并相邻时刻或重复末帧。
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {join,relative,resolve,sep} from 'node:path';
import {worldVersion} from '../../src/world/edition.ts';

const [dir,option]=process.argv.slice(2);
assert.ok(dir && (!option || option==='--check'));
const root=resolve(dir),checking=!!option;
const local=path=>{
  const full=resolve(root,path),parts=relative(root,full).split(sep);
  assert.ok(parts[0] && parts[0]!=='..' && !parts[0].includes(':'),path);
  return full;
};
const read=path=>readFileSync(local(path));
const sha=data=>createHash('sha256').update(data).digest('hex');
const index=read('route-index.json'),data=JSON.parse(index),file='帧与解码.json';
const saved=checking?JSON.parse(read(file)):null;
assert.equal(data.worldVersion,worldVersion);
const decoder=process.env.SOUL_FFMPEG||'ffmpeg';
function run(...args) {
  const r=spawnSync(decoder,args,{windowsHide:true,encoding:'utf8',timeout:180000});
  if(r.error) throw r.error;
  assert.equal(r.status,0,r.stderr);
  assert.equal(r.stderr.trim(),'');
  return r.stdout;
}
const tool=saved?.tool??run('-version').split(/\r?\n/)[0];
const clips=[];
let rawBytes=0;
for(const [i,c] of data.clips.entries()) {
  const movie=read(c.movie);
  assert.equal(sha(movie),c.video.sha256,c.dir);
  assert.equal(movie.length,c.video.bytes,c.dir);
  const all=createHash('sha256');
  let bytes=0;
  for(let n=0;n<c.frames;n++) {
    const name=String(n).padStart(6,'0')+'.jpg';
    const b=read(c.dir+'/frames/'+name);
    assert.ok(b[0]===255 && b[1]===216 && b.at(-2)===255 && b.at(-1)===217,c.dir+'/'+name);
    all.update(sha(b)+'  '+name+'\n');
    bytes+=b.length;
  }
  rawBytes+=bytes;
  let decoded=saved?.clips[i]?.decoded;
  if(!checking) {
    const out=run('-nostdin','-v','error','-xerror','-threads','2','-i',local(c.movie),
      '-map','0:v:0','-fps_mode','passthrough','-nostats','-progress','pipe:1','-f','null','-');
    assert.match(out,/progress=end\s*$/);
    decoded=Number([...out.matchAll(/^frame=(\d+)/gm)].at(-1)?.[1]);
  }
  assert.ok(Number.isInteger(decoded) && decoded>0,c.dir);
  clips.push({dir:c.dir,frames:c.frames,bytes,rawDigest:all.digest('hex'),decoded,video:c.video.sha256});
}
const totals={movies:clips.length,images:clips.reduce((a,c)=>a+c.frames,0),rawBytes,
  decoded:clips.reduce((a,c)=>a+c.decoded,0),mp4Bytes:data.videoBytes};
assert.equal(data.frames,totals.images);
const result={worldVersion,tool,index:sha(index),
  method:'每段从 000000.jpg 起按序检查首尾标志。逐帧取小写 SHA-256，加两空格、文件名和 LF，合并后取 SHA-256。decoded 为该 MP4 完整解码输出的帧数。',
  totals,clips};
if(checking) assert.deepEqual(result,saved);
else writeFileSync(join(root,file),JSON.stringify(result,null,2)+'\n',{flag:'wx'});
console.log(checking?'按既有解码记录复核索引、影片和原帧摘要':'完整解码通过',tool,totals);
