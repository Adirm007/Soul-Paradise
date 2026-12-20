// 可选取证挂在本轮已有的独立端、模拟及隔离宿主上。只收临时浏览器标签页，不接真实聊天或桌面。
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { mkdirSync,mkdtempSync,writeFileSync,readFileSync,readdirSync,existsSync } from 'node:fs';
import { join,resolve,relative,sep } from 'node:path';
import assert from 'node:assert/strict';
import type { Page, Request } from 'playwright-core';
import type { TestContext } from 'node:test';
import { worldVersion } from '../../src/world/edition.ts';
import type { WorldGame } from '../../src/world/game.ts';

type Frame={file:string;time:number};
type Line=1|2|3|4|5|6|7|8;
type Snapshot=ReturnType<WorldGame['open']>;
const token=(id:unknown)=>typeof id==='string' && /^[a-zA-Z0-9_.:-]{1,100}$/.test(id)?id:undefined;
// 只取允许公开的结构字段。票据随请求对象关联，迟到回复不与后一笔同名操作配对。
function receipt(reply:Partial<Snapshot>&{result?:{ok:boolean;reason?:string};error?:string;reason?:string;
  after?:Partial<Snapshot['state']>;turn?:{ticks?:number;souls?:number;sanity?:number}}) {
  const {state,scene,steps}=reply;
  const status={ok:reply.result?.ok,reason:token(reply.result?.reason??reply.reason??reply.error)};
  if(reply.after && reply.turn && !state) {
    const {ticks,souls,sanity}=reply.turn;
    const {jug,on,fuel,hp}=reply.after;
    return {...status,preview:{ticks,souls,sanity,jug,on,fuel,hp}};
  }
  if(!state || !scene?.frame || !Array.isArray(steps)) return status;
  const {frame,space,weather,here}=scene,last=steps.at(-1);
  return {...status,branch:token(reply.branchId),version:state.version,area:frame.area,scene:frame.scene,
    section:frame.section,layout:frame.layout,visit:frame.visit,retained:frame.retained,
    deck:space.deck?.id,foot:frame.foot,source:here.source,clock:state.clock,sky:here.sky,settled:here.settled,
    weather:{sense:weather.sense,exposed:weather.exposed,kind:weather.kind,wind:weather.wind,wet:weather.wet,snow:weather.snow},
    anchor:scene.wilderness?.anchor && {remaining:scene.wilderness.anchor.remaining,deck:scene.wilderness.anchor.deck},
    units:[...scene.actors.map(a=>token(a.person)),...space.marks.map(m=>token(m.jobId)),
      token(scene.trouble?.foe?.id)].filter(Boolean),content:reply.content,
    ticks:state.ticks,hp:state.hp,on:state.on,fuel:state.fuel,jug:state.jug,
    step:last && {actionId:token(last.actionId),version:last.version,ticks:last.ticks,souls:last.souls,
      sanity:last.sanity,crossing:last.crossing,scenePath:last.scenePath,path:last.path}};
}
type Call={before:number;op:string;status?:number;after?:number;receipt?:ReturnType<typeof receipt>;lost?:boolean};
const draft=resolve(import.meta.dirname,'../../docs/world-draft12');
function destination(path:string) {
  const folder=resolve(path),rel=relative(draft,folder);
  assert.ok(rel==='..' || rel.startsWith('..'+sep) || resolve(rel)===rel,'不得写入 draft.12');
  return folder;
}
export function encodeFilm(folder:string,frames:Frame[]) {
  const out=destination(folder);
  assert.ok(frames.length>=2,'原始帧不足 '+folder);
  const list=frames.flatMap(({file,time},i)=>{
    assert.match(file,/^frames\/\d+\.jpg$/);
    assert.ok(Number.isFinite(time) && existsSync(join(out,file)));
    return ["file '"+file+"'",'duration '+Math.max(.001,(frames[i+1]?.time??time+.1)-time)];
  });
  list.push("file '"+frames.at(-1)!.file+"'");
  const plan=join(out,'frames.txt'),input=list.join('\n')+'\n';
  if(!existsSync(plan)) writeFileSync(plan,input,{flag:'wx'});
  else assert.equal(readFileSync(plan,'utf8'),input);
  const video=spawnSync(process.env.SOUL_FFMPEG||'ffmpeg',['-nostdin','-v','error','-n','-f','concat','-safe','1',
    '-i','frames.txt','-fps_mode','vfr','-vf','pad=ceil(iw/2)*2:ceil(ih/2)*2','-pix_fmt','yuv420p',
    '-c:v','libx264','-crf','16','-movflags','+faststart','route.mp4'],{cwd:out,windowsHide:true,encoding:'utf8'});
  assert.ifError(video.error);
  assert.equal(video.status,0,video.stderr);
}
export async function filmPage(page:Page,t:Pick<TestContext,'name'>,lines:Line[],fixture:string,host='standalone',seed?:string,
  dest=process.env.SOUL_ROUTE_FILM) {
  if(!dest) return;
  const folder=destination(dest),title=t.name,viewport=page.viewportSize();
  const key=createHash('sha256').update(JSON.stringify([fixture,title,viewport])).digest('hex').slice(0,14);
  mkdirSync(folder,{recursive:true});
  const out=mkdtempSync(join(folder,fixture+'-'+key+'-'));
  mkdirSync(join(out,'frames'));
  const stream=await page.context().newCDPSession(page);
  const frames:Frame[]=[],calls:Call[]=[],errors:string[]=[];
  const pending=new WeakMap<Request,Call>();
  const browser=page.context().browser()?.version();
  const save=(closed:boolean)=>writeFileSync(join(out,'timeline.json'),JSON.stringify({
    worldVersion,fixture,host,lines,title,seed,viewport,browser,closed,frames,calls,errors,
  },null,2)+'\n');
  page.on('request',req=>{
    if(req.method()!=='POST' || !req.url().endsWith('/api')) return;
    try {
      const input=req.postDataJSON(),op=input?.op;
      if(typeof op!=='string' || !/^[a-zA-Z-]{1,24}$/.test(op)) return;
      const call={before:frames.length,op,branch:token(input.branchId),actionId:token(input.actionId),
        expected:Number.isInteger(input.expectedVersion)?input.expectedVersion:undefined,
        type:token(input.action?.type),move:token(input.action?.move),option:token(input.action?.id),
        cell:Number.isInteger(input.action?.cell)?input.action.cell:undefined,exit:token(input.action?.exit)};
      calls.push(call);
      if(['act','open','fork','preview','plan'].includes(op)) pending.set(req,call);
    } catch { /* 无结构请求不记入动作目录。 */ }
  });
  page.on('requestfailed',req=>{const call=pending.get(req);if(call) call.lost=true;});
  page.on('response',async r=>{
    const call=pending.get(r.request());
    if(!call) return;
    call.status=r.status();call.after=frames.length;
    try {call.receipt=receipt(await r.json());}
    catch {call.lost=true;} // 中途换页可能只留下状态码。不得将缺失正文猜作成功。
    if(page.isClosed()) save(true);
  });
  stream.on('Page.screencastFrame',f=>{
    const file='frames/'+String(frames.length).padStart(6,'0')+'.jpg';
    writeFileSync(join(out,file),Buffer.from(f.data,'base64'),{flag:'wx'});
    frames.push({file,time:f.metadata.timestamp??Date.now()/1000});
    void stream.send('Page.screencastFrameAck',{sessionId:f.sessionId}).catch(()=>{
      if(!page.isClosed()) errors.push('frame-ack');
    });
  });
  save(false);
  page.once('close',()=>save(true));
  await stream.send('Page.startScreencast',{format:'jpeg',quality:94,everyNthFrame:1});
}

// 编码在测试全部结束后单做。目录只追加，已完成视频不覆盖，保留所有未合格原始资料。
if(import.meta.main) {
  assert.ok(process.argv[2],'需要本轮 SOUL_ROUTE_FILM 目录');
  const folder=destination(process.argv[2]);
  const failures:string[]=[],clips:unknown[]=[];
  for(const entry of readdirSync(folder,{withFileTypes:true})) {
    if(!entry.isDirectory()) continue;
    const out=join(folder,entry.name),file=join(out,'timeline.json');
    if(!existsSync(file)) continue;
    try {
      const row=JSON.parse(readFileSync(file,'utf8'));
      assert.ok(row.closed && row.worldVersion===worldVersion && row.errors.length===0);
      const movie=join(out,'route.mp4');
      if(!existsSync(movie)) encodeFilm(out,row.frames);
      const sha256=createHash('sha256').update(readFileSync(movie)).digest('hex');
      clips.push({dir:entry.name,host:row.host,title:row.title,lines:row.lines,frames:row.frames.length,sha256});
    } catch(e) {failures.push(entry.name+' '+String(e));}
  }
  writeFileSync(join(folder,'clips-'+Date.now()+'.json'),JSON.stringify({worldVersion,clips,failures},null,2)+'\n',{flag:'wx'});
  assert.ok(clips.length,'未取得路线录像');
  assert.deepEqual(failures,[]);
}
