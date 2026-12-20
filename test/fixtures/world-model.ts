import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { setTimeout as delay } from 'node:timers/promises';
import type { Page } from 'playwright-core';
import { reply } from './world-talk.ts';

export async function mockModel(answer:(n:number,prompt:string)=>string=n=>JSON.stringify(reply(n))) {
  const model='local-world';
  const prompts:string[]=[];
  const stopped=new Set<number>();
  const pause=new Set<number>();
  const server=createServer(async(req,res)=>{
    res.setHeader('Content-Type','application/json');
    if(req.url==='/v1/models') return res.end(JSON.stringify({object:'list',data:[{id:model,object:'model'}]}));
    if(req.method!=='POST' || req.url!=='/v1/chat/completions') {res.writeHead(404);return res.end('{}');}
    let body='';
    req.setEncoding('utf8');
    for await(const chunk of req) body+=chunk;
    const {messages,stream}=JSON.parse(body);
    const n=prompts.push(messages.map((m:{content:string})=>m.content).join('\n'));
    if(pause.has(n)) {
      res.once('close',()=>stopped.add(n));
      return;
    }
    const content=answer(n,prompts[n-1]!);
    if (stream) {
      res.setHeader('Content-Type','text/event-stream');
      const part=(delta:object,finish_reason:string|null)=>'data: '+JSON.stringify({id:'world-'+n,object:'chat.completion.chunk',
        model,choices:[{index:0,delta,finish_reason}]})+'\n\n';
      return res.end(part({role:'assistant',content},null)+part({},'stop')+'data: [DONE]\n\n');
    }
    res.end(JSON.stringify({id:'world-'+n,object:'chat.completion',model,choices:[
      {index:0,message:{role:'assistant',content},finish_reason:'stop'},
    ],usage:{total_tokens:83}}));
  });
  server.listen(0,'127.0.0.1');await once(server,'listening');
  const address=server.address();assert.ok(address && typeof address==='object');
  const base='http://127.0.0.1:'+address.port+'/v1';
  const options={url:base+'/chat/completions',model};
  const connect=async(page:Page)=>{
    await page.click('#API-status-top');
    await page.selectOption('#main_api','openai');
    await page.selectOption('#chat_completion_source','custom');
    await page.fill('#custom_api_url_text',base);
    await page.fill('#custom_model_id',model);
    await Promise.all([
      page.waitForResponse(r=>r.url().endsWith('/api/backends/chat-completions/status') && r.ok()),
      page.click('#api_button_openai'),
    ]);
    await page.waitForSelector('#send_form:not(.no-connection)');
    await page.click('#API-status-top');
  };
  const wait=async(n:number)=>{
    for(let i=0;i<180 && prompts.length<n;i++) await delay(100);
    assert.equal(prompts.length,n);
  };
  const close=()=>{server.closeAllConnections();server.close();};
  return {connect,options,wait,pause,stopped,prompts,close};
}
