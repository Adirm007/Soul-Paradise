import assert from 'node:assert/strict';
import type {TestContext} from 'node:test';
import {once} from 'node:events';
import {readFileSync} from 'node:fs';
import {createServer} from 'node:http';
import ejs from 'ejs';
import {chromium,type Locator,type Page,type Response} from 'playwright-core';
import {bookFile,card,cardFile,pictureCard,pictureFile,worldBook} from '../../src/world/card.ts';
import {library} from '../../src/world/library.ts';
import {startWorld} from '../../src/world/server.ts';
import type {WorldOp} from '../../src/world/contracts.ts';
import {makeSp,spData,SP_SEGMENTS,parseReply,renderSegments,type LinkedStat} from '../../src/world/narrative-sync.ts';
import {mockModel} from './world-model.ts';
import {inspectConsole} from './v2-browser.ts';
import {installTavern,mirrored,peek,selection,settled} from './v2-tavern.mjs';

const file=(f:string)=>new URL('../../tavern/world/'+f,import.meta.url);
// 对照磁盘成卡、PNG 内的 chara 和单列世界书。后面只加载磁盘成卡内的脚本。
const actual:typeof card=JSON.parse(readFileSync(file(cardFile),'utf8'));
const book=actual.data.character_book.entries;
const lore=new Map(book.slice(0,89).map(e=>[e.comment,e.content]));
const templates=book.slice(89);
const meter=makeSp(spData());
const embedded=actual.data.extensions.tavern_helper.scripts[0]!.content;
const hosted=JSON.parse(readFileSync(file(bookFile),'utf8'));
assert.equal(book.length,97);
assert.equal(templates.length,8);
assert.ok(readFileSync(file(pictureFile)).equals(pictureCard(actual)),'主卡 PNG 与主卡 JSON 不一致');
assert.ok(JSON.stringify(actual)===JSON.stringify(card),'磁盘主卡与源码不一致，须先生成主卡');
assert.ok(JSON.stringify(hosted)===JSON.stringify(worldBook),'单列世界书与资料源不一致');
assert.equal(Object.keys(hosted.entries).length,book.length);
for(const entry of book) {
  const source=hosted.entries[entry.id];
  assert.deepEqual([entry.id,entry.keys,entry.secondary_keys,entry.enabled,entry.comment,entry.content,entry.insertion_order,
    entry.constant,entry.selective,entry.extensions.position],[source.uid,source.key,source.keysecondary,!source.disable,
    source.comment,source.content,source.order,source.constant,source.selective,source.position]);
}
assert.ok(embedded.includes('http://127.0.0.1:47835'));
assert.ok(!embedded.includes('/*__SOUL_DATA__*/'));

type Chat={role:'user'|'assistant'|'system';content:string};
type Job={generation_id?:string;user_input?:string;injects?:Chat[];should_stream?:boolean};
type Input={job:Job;stat:LinkedStat;history:Chat[]};
interface Anchor {source?:string;mode:string;rev:number;baseRev:number;actions?:number;pageId?:string;textHash?:string;opsHash?:string}
interface Row {message_id:number;role:string;swipe_id:number;swipes:string[];swipes_data:{stat_data:LinkedStat;soulWorld:Anchor}[]}
type State={stat:LinkedStat;tail:string;mark:Anchor;count:number;writes:number;keep:string;opening:string};
interface Link {
  op:string;chatKey:string;baseRev:number;rev:number;accept:boolean;bytes:number;contentType:string;
  anchors?:{rev:number;messageId:number;swipeId:number;statData:LinkedStat}[];
}
export interface Completion {
  user:string;history:number;via:string;prompt:string;segments:string[];reply:string;count:number;input:LinkedStat;
  hits:string[];triggered:number[];loaded:number[];budget:number;
}
async function render({stat,job,history}:Input) {
  assert.equal(stat._schema,'soul.stat/1');
  assert.ok(!Object.hasOwn(job,'chat_history')&&!Object.hasOwn(job,'overrides'),JSON.stringify(Object.keys(job)));
  assert.equal(history[0]?.content,actual.data.first_mes);
  const user=job.user_input??history.findLast(m=>m.role==='user')?.content??'';
  const prior=history.findLast(m=>m.role==='assistant')?.content??'';
  const out:string[]=[];
  const hits:string[]=[],fetched=new Set<string>();
  let sp:unknown;
  for(const {content,comment} of templates) {
    const text=await ejs.render(content.replace(/^@@.*\r?\n/gm,''),{
      define:(name:string,fn:unknown)=>{assert.equal(name,'SP');sp=fn;},SP:sp,
      getwi:async(k:string)=>{assert.ok(lore.has(k));fetched.add(k);return lore.get(k);},
      getvar:(k:string)=>k==='stat_data'?stat:null,
      runType:'generate',generateType:'normal',lastUserMessage:user,lastCharMessage:prior
    },{async:true});
    if(text.trim()){
      const used=meter.tok(text.trim());
      assert.ok(used<=SP_SEGMENTS.find(s=>s.title===comment)!.budget,comment+' '+used);
      hits.push(comment+' '+used);out.push(text.trim());
    }
  }
  const recent=user+'\n'+prior;
  const expected=renderSegments(stat,{mode:stat._mode,recent}).map(s=>s.text.trim());
  assert.deepEqual(out,expected);
  assert.ok(sp);
  const loaded=book.slice(0,89).filter(e=>fetched.has(e.comment)&&out.some(s=>s.includes(e.content.trim()))).map(e=>e.id);
  let budget=out.reduce((sum,line)=>sum+meter.tok(line),0);
  assert.ok(budget<=3800);
  // 本机模拟只扫描上个回复和本次输入，照实物书的常驻、关键词与顺序装入原文。预算同分段估算。
  const triggered:number[]=[],source:string[]=[];
  for(const e of book.slice(0,89).sort((a,b)=>a.insertion_order-b.insertion_order)) {
    if(!e.enabled||!e.constant&&!e.keys.some(k=>k&&recent.includes(k)))continue;
    const cost=meter.tok(e.content);
    if(budget+cost>6000)continue;
    assert.ok(!loaded.includes(e.id));
    source.push(e.content);triggered.push(e.id);budget+=cost;
  }
  assert.ok([0,1,2].every(uid=>triggered.includes(uid)));
  const trim=actual.data.extensions.regex_scripts.find(r=>r.promptOnly)!;
  const re=new RegExp(trim.findRegex.slice(1,trim.findRegex.lastIndexOf('/')),'g');
  const messages:Chat[]=[{role:'system',content:[actual.data.system_prompt,...source,...out].join('\n')}];
  for(const [i,row] of history.entries()) {
    const old=row.role==='assistant'&&history.length-1-i>=(trim.minDepth??0);
    messages.push(old?{...row,content:row.content.replace(re,trim.replaceString)}:row);
  }
  messages.push(...job.injects??[]);
  if(job.user_input)messages.push({role:'user',content:user});
  messages.push({role:'system',content:actual.data.post_history_instructions});
  return {messages,segments:out,user,hits,triggered,loaded,budget};
}

export function answer(prose:string,...ops:WorldOp[]) {
  return prose+'\n\n<world_ops>\n'+JSON.stringify(ops)+'\n</world_ops>';
}

export async function tavern(t:TestContext,settings:{ipv6?:boolean;offline?:boolean;wealth?:number;seed?:string}={}) {
  const kit=structuredClone(library);
  if(settings.wealth)kit.opening.souls=settings.wealth;
  let reply='';
  const model=await mockModel(()=>reply);
  t.after(model.close);
  const game=await startWorld({file:':memory:',port:0,seed:settings.seed??'钟声传到邮筒前',kit,model:model.options});
  t.after(()=>game.close());
  const html=(path:string)=>path!=='/'?'<!doctype html><title>隔离助手脚本框</title>':
    '<!doctype html><meta charset=utf-8><title>本机模拟酒馆</title><body>'+
      '<iframe hidden id="assistant" name="assistant" src="/assistant"></iframe>'+
      '<div id="chat"></div><form id="send_form"><textarea id="send_textarea"></textarea>'+
      '<button id="send-button">发送</button></form></body>';
  const shell=createServer((req,res)=>{
    res.setHeader('Content-Type','text/html;charset=utf-8');
    res.end(html(req.url??'/'));
  });
  shell.listen(0,settings.ipv6?'::1':'127.0.0.1');await once(shell,'listening');
  t.after(()=>{shell.closeAllConnections();shell.close();});
  const address=shell.address();assert.ok(address&&typeof address==='object');
  const origin='http://'+(settings.ipv6?'[::1]':'127.0.0.1')+':'+address.port;
  const browser=await chromium.launch({channel:process.env.SOUL_BROWSER||'chrome',args:['--disable-webgl']});
  t.after(()=>browser.close());
  const context=await browser.newContext({viewport:{width:1366,height:850},reducedMotion:'reduce'});
  const errors:string[]=[],requests:Link[]=[],completions:Completion[]=[];
  const responses:Response[]=[];
  context.on('response',r=>{
    if(r.url()===game.url+'/api'&&r.request().method()==='POST')responses.push(r);
  });
  context.on('page',p=>inspectConsole(p,errors));
  context.on('request',request=>{
    if(request.url()!==game.url+'/api'||request.method()!=='POST')return;
    const op=request.postDataJSON();
    requests.push({...op,bytes:request.postDataBuffer()?.length??0,contentType:request.headers()['content-type']??''});
  });
  t.after(()=>{
    assert.deepEqual(errors,[]);
    assert.equal(completions.length,model.prompts.length,'存在额外模型请求');
  });
  const page=await context.newPage();
  page.setDefaultTimeout(12000);
  if(settings.ipv6) {
    // 有些 Windows 测试机只允许侦听 ::1，不允许向 ::1 发起 TCP。此时只交付两个
    // 本机宿主文档。IPv6 origin、弹窗、跨来源握手、地图与全部账本请求均交给浏览器。
    try {
      const result=await fetch(origin);
      assert.equal(await result.text(),html('/'));
      console.log('IPv6 宿主文档经 ::1 回环 TCP');
    } catch(error) {
      const code=((error as Error).cause as NodeJS.ErrnoException)?.code;
      if(code!=='EACCES')throw error;
      // route.fulfill 的宿主页没有回环 TCP 地址，Chromium 会另询问本地网络权限。
      // 只在这个临时上下文中为本次 IPv6 来源授权。跨源响应仍需服务端放行。
      await context.grantPermissions(['local-network-access'],{origin});
      await page.route(url=>url.origin===origin&&['/','/assistant'].includes(url.pathname),route=>{
        assert.equal(route.request().resourceType(),'document');
        return route.fulfill({contentType:'text/html;charset=utf-8',body:html(new URL(route.request().url()).pathname)});
      });
      console.log('IPv6 ::1 TCP EACCES。隔离投递两个宿主 HTML 文档，仅授予该来源本地网络权限，地图使用真实 HTTP。');
    }
  }
  await page.exposeFunction('localCompletion',async (data:Input)=>{
    const {messages,segments,user,hits,triggered,loaded,budget}=await render(data);
    const before=model.prompts.length;
    const transport=await fetch(model.options.url,{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({model:model.options.model,stream:false,messages})});
    assert.ok(transport.ok);
    const body=await transport.json();
    const raw=body.choices[0].message.content;
    assert.equal(raw,reply);
    const prompt=model.prompts[before]!;
    assert.equal(model.prompts.length,before+1);
    assert.ok(prompt.includes(actual.data.first_mes)&&prompt.includes(user));
    assert.match(prompt,/<叙事基调>[\s\S]*<现场>[\s\S]*<world_ops>/);
    const via=data.job.generation_id?'地图叙述':'原生聊天';
    if(via==='地图叙述'){
      assert.equal(data.job.should_stream,false);
      assert.match(data.job.injects?.[0]?.content??'',/<现场参考>[\s\S]*<\/现场参考>/);
    }
    completions.push({user,history:data.history.length,via,prompt,segments,reply:raw,count:model.prompts.length-before,input:data.stat,
      hits,triggered,loaded,budget});
    return raw;
  });
  await page.goto(origin);
  assert.equal(await page.evaluate(()=>location.origin),origin);
  await page.evaluate(installTavern,{greeting:actual.data.first_mes,title:'端到端隔离对话',book:actual.data.character_book.name});
  if(settings.offline)await page.evaluate(()=>(window as any).fixture.offline(true));
  const script=page.frame({name:'assistant'})!;
  await script.addScriptTag({content:embedded.replace('http://127.0.0.1:47835',game.url)});
  const read=async():Promise<State>=>{
    const data=await page.evaluate(peek);
    assert.equal(data.keep,'原有聊天变量');
    assert.equal(data.opening,'保留开场页');
    return data;
  };
  const row=(id:number):Promise<Row>=>page.evaluate(selection,id);
  const wait=async(rev:number,writes=0,mode='linked')=>{
    await page.waitForFunction(mirrored,{rev,writes,mode});
    return read();
  };
  try {await wait(0,0,settings.offline?'tavern':'linked');}
  catch(err) {
    const now=await read();
    console.log('BIND '+JSON.stringify({errors,mode:now.stat?._mode,requests:requests.map(r=>r.op),
      secure:await page.evaluate(()=>[location.origin,isSecureContext,!!crypto.subtle])}));
    throw err;
  }
  const key=()=>{
    const chatKey=requests.find(r=>r.op==='link.stat')!.chatKey;
    assert.match(chatKey,/^st_[a-f0-9]{64}$/);
    return chatKey;
  };
  if(!settings.offline){
    key();
    const first=responses.find(r=>r.request().postDataJSON().op==='link.stat')!;
    assert.equal(first.status(),200);
    assert.equal(await first.headerValue('access-control-allow-origin'),origin);
    assert.equal(await first.request().headerValue('origin'),origin);
  } else assert.equal(requests.length,0);
  const point=async()=>{
    const res=await page.request.post(game.url+'/api',{data:{op:'link.stat',chatKey:key()}});
    assert.ok(res.ok());
    return await res.json() as {rev:number;version:number;branchId:string;statData:LinkedStat};
  };
  let popup:Page|undefined;
  const map=(selector:string):Locator=>popup?popup.locator(selector):page.frameLocator('#soul-world').locator(selector);
  async function inSync() {
    const {stat}=await read(),server=await point();
    assert.equal(stat._rev,server.rev);
    assert.deepEqual(stat,server.statData);
    if(popup||await page.locator('#soul-world').count()){
      await map('main[data-ready=yes][data-version="'+server.version+'"]:not([aria-busy=true])').waitFor();
      await map('#connection[title$="修订 '+stat._rev+'"]').waitFor({state:'attached'});
      assert.equal(await map('#time').textContent(),stat.time.clock);
      assert.equal(await map('#jug').textContent(),(stat.pack.zhan/100).toLocaleString('zh-CN',{maximumFractionDigits:2}));
      assert.equal(await map('#lamp').getAttribute('aria-pressed'),String(stat.pack.lamp.lit));
      assert.equal(await map('#sanity').textContent(),stat.pc.sanity.cur+' / '+stat.pc.sanity.cap);
    }
    return stat;
  }
  async function open() {
    const toggle=page.locator('#soul-paradise-world button');
    if(settings.ipv6) {
      const pending=page.waitForEvent('popup');
      await toggle.click();
      popup=await pending;
      assert.equal(new URL(popup.url()).origin,game.url);
      assert.equal(await page.locator('#soul-world').count(),0);
    } else await toggle.click();
    await map('main[data-ready=yes]').waitFor();
    assert.equal(await map('#mode').inputValue(),'tavern');
    return inSync();
  }
  async function close() {
    await page.locator('#soul-paradise-world button').click();
    if(popup) {
      if(!popup.isClosed())await popup.waitForEvent('close');
      popup=undefined;
    }
    await page.locator('#soul-world').waitFor({state:'detached'});
  }
  async function say(user:string,text:string) {
    const onMap=!!popup||!!await page.locator('#soul-world').count();
    const start=await read(),before=model.prompts.length;
    reply=text;
    const id=start.count+1;
    if(onMap)assert.equal(await page.evaluate(u=>(window as any).fixture.submit(u),user),id);
    else {
      await page.locator('#send_textarea').fill(user);
      await page.locator('#send-button').click();
      await page.locator('#send_form[data-last="'+id+'"]').waitFor();
    }
    await page.waitForFunction(settled,id);
    const end=await read();
    assert.equal(end.tail,text);
    assert.equal(end.mark.baseRev,start.stat._rev);
    assert.equal(end.count,start.count+2);
    assert.equal(model.prompts.length,before+1,'一轮应恰好一次生成');
    const sent=completions.at(-1)!;
    assert.equal(sent.history,start.count+1);
    assert.equal(sent.input._rev,start.stat._rev);
    assert.equal(sent.user,user);
    assert.equal(parseReply(end.tail).found,true);
    const saved=await row(id);
    assert.deepEqual(saved.swipes_data[0]!.stat_data,end.stat);
    if(end.stat._mode==='linked')await inSync();
    return end.stat;
  }
  // 点击新页时没有正文，须先收到父版本，才能用该页的上下文生成。
  async function select(id:number,index:number,expected:LinkedStat) {
    const start=await read(),before=model.prompts.length;
    await page.evaluate(({id,index})=>(window as any).fixture.swipe(id,index),{id,index});
    const end=await wait(expected._rev,start.writes,expected._mode);
    assert.deepEqual(end.stat,expected);
    assert.equal((await row(id)).swipe_id,index);
    assert.equal(model.prompts.length,before);
    if(expected._mode==='linked')await inSync();
    return end;
  }
  async function redraw(id:number,text:string) {
    const start=await read(),before=model.prompts.length;
    reply=text;
    await page.evaluate(id=>(window as any).fixture.regenerate(id),id);
    await page.waitForFunction(settled,id);
    const end=await read();
    assert.equal(end.count,start.count);
    assert.equal(end.tail,text);
    assert.equal(end.mark.baseRev,start.stat._rev);
    assert.equal(model.prompts.length,before+1);
    const sent=completions.at(-1)!;
    assert.equal(sent.history,start.count-1);
    assert.deepEqual(sent.input,start.stat);
    const saved=await row(id);
    assert.deepEqual(saved.swipes_data[saved.swipe_id]!.stat_data,end.stat);
    if(end.stat._mode==='linked')await inSync();
    return end.stat;
  }
  async function edit(id:number,text:string) {
    const start=await read(),before=model.prompts.length;
    await page.evaluate(({id,text})=>(window as any).fixture.edit(id,text),{id,text});
    await page.waitForFunction(n=>(window as any).fixture.writes.length>n,start.writes);
    const end=await read();
    assert.equal(end.count,start.count);
    assert.equal(end.tail,text);
    assert.equal(model.prompts.length,before);
    if(end.stat._mode==='linked')await inSync();
    return end;
  }
  async function remove(expected:LinkedStat) {
    const start=await read(),before=model.prompts.length;
    await page.evaluate(()=>(window as any).fixture.remove());
    const end=await wait(expected._rev,start.writes,expected._mode);
    assert.equal(end.count,start.count-1);
    assert.deepEqual(end.stat,expected);
    assert.equal(model.prompts.length,before);
    if(expected._mode==='linked')await inSync();
  }
  async function decide(accept:boolean,via:'button'|'chat') {
    const start=await read(),before=model.prompts.length;
    assert.equal(start.stat.pending.length,1);
    const pending=start.stat.pending[0]!;
    const word=accept?'确认':'取消';
    if(via==='button') {
      const buttons=page.locator('.soul-pending');
      assert.ok((await buttons.innerText()).includes(pending.id));
      await buttons.getByRole('button',{name:word,exact:true}).click();
    } else await page.evaluate(line=>(window as any).fixture.user(line),word+' '+pending.id+'。');
    const end=await wait(start.stat._rev+1,start.writes,start.stat._mode);
    assert.equal(end.stat.pending.length,0);
    assert.equal(end.count,start.count+Number(via==='chat'));
    assert.equal(end.mark.source,'confirm');
    assert.equal(end.mark.baseRev,start.stat._rev);
    assert.equal(end.mark.rev,end.stat._rev);
    assert.equal(model.prompts.length,before,'确认本身不生成额外回复');
    await page.locator('.soul-pending').waitFor({state:'detached'});
    if(end.stat._mode==='linked') {
      await inSync();
      const request=requests.findLast(r=>r.op==='confirm')!;
      const chatKey=key();
      assert.equal(request.accept,accept);
      assert.equal(request.baseRev,start.stat._rev);
      const replay=await page.request.post(game.url+'/api',{data:{op:'confirm',chatKey,id:pending.id,
        baseRev:request.baseRev,accept:true}});
      assert.equal(replay.status(),409);
      assert.equal((await replay.json()).error,'stale_version');
      const duplicate=await page.request.post(game.url+'/api',{data:{op:'confirm',chatKey,id:pending.id,
        baseRev:end.stat._rev,accept:true}});
      assert.equal(duplicate.status(),409);
      assert.equal((await duplicate.json()).error,'unknown_pending');
      assert.deepEqual((await point()).statData,end.stat);
    }
    return end.stat;
  }
  return {page,map,read,row,wait,point,inSync,open,close,say,select,redraw,edit,remove,decide,completions,requests,responses,model,
    provide:(text:string)=>{reply=text;}};
}
