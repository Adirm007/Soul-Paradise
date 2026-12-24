import {fileURLToPath} from 'node:url';
import {build} from 'esbuild';
import type {Page} from 'playwright-core';
import {engineOptions} from '../../st/engine/build.mjs';
import {installTavern} from './v2-tavern.mjs';

// 成卡里的桥接脚本和正文解码器原样打包。酒馆接口由 installTavern 代替，地图页和账本由本机测试服务提供，
// 握手、专用端口、写回聊天和按楼层核对都实际运行。
const root=fileURLToPath(new URL('../../',import.meta.url));
let bundle:Promise<string>|undefined;
const {inject,plugins}=engineOptions(root);
const script=()=>bundle??=build({inject,plugins,absWorkingDir:root,
  stdin:{resolveDir:root,contents:"export {startBridge} from './st/bridge.js';\n"+
    "export {parseReply,hashOps,opLabel} from './src/world/narrative-sync.ts';"},
  bundle:true,write:false,platform:'browser',format:'iife',globalName:'bridge',
}).then(out=>out.outputFiles[0]!.text);

/** 页面里 window.host 可改的部分。reply 收到本轮现场和旅人的话，返回模型的回复。 */
export interface Host {
  prompts:{note:string;words?:string|undefined}[];stops:string[];chat:string;
  reply:(prompt:Host['prompts'][number],n:number)=>string;
  hold:boolean;release?:(()=>void)|undefined;fail:boolean;failWrite:boolean;
}
const head='<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>模拟酒馆</title>';

export async function openTavern(page:Page,url:string,{title='临时聊天',greeting='开场',book='街景',autoOpen=false,
  body='<div id="chat"></div><form id="send_form"></form>',version='0.0.0'}={}) {
  await page.route('**/tavern-host',route=>route.fulfill({contentType:'text/html;charset=utf-8',
    body:head+'<body><iframe hidden id="assistant" name="assistant"></iframe>'+body}));
  await page.addInitScript(()=>{
    if(window.frameElement?.id!=='soul-world') return;
    const request=async(data:{op:string})=>{
      const res=data.op==='cities'?await fetch('/api/cities'):await fetch('/api',{
        method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
      const out=await res.json();
      if(!res.ok) throw Error(out.error);
      return out;
    };
    Object.assign(window,{__soulMap:{origin:location.origin,ticket:location.hash.slice(1),request,
      asset:(path:string)=>new URL(path,location.origin).href,
      load:(path:string)=>import(path),hooks:async(path:string)=>(await fetch(path)).json()}});
  });
  await page.goto(url+'/tavern-host');
  await page.evaluate(installTavern,{greeting,title,book});
  const helper=page.frame({name:'assistant'})!;
  await helper.addScriptTag({content:await script()});
  await helper.evaluate(({title,autoOpen,version})=>{
    const w=window as any,top=window.parent as any,bridge=w.bridge;
    const host:Host=top.host={prompts:[],stops:[],chat:title,hold:false,fail:false,failWrite:false,
      reply:()=>'她放下杯子，等你说下去。\n<world_ops>[]</world_ops>'};
    const context=top.SillyTavern.getContext;
    top.SillyTavern.getContext=()=>({...context(),getCurrentChatId:()=>host.chat});
    let note='';
    w.generate=async({user_input}:{user_input?:string})=>{
      const prompt={note,words:user_input};
      host.prompts.push(prompt);
      const n=host.prompts.length;
      if(host.fail) throw Error('unavailable');
      if(host.hold) await new Promise<void>(done=>{host.release=()=>{host.release=undefined;done();};});
      return host.reply(prompt,n);
    };
    w.stopGenerationById=(id:string)=>{host.stops.push(id);host.release?.();};
    const create=w.createChatMessages;
    w.createChatMessages=async(rows:unknown)=>{
      if(host.failWrite) throw Error('not saved');
      return create(rows);
    };
    const request=async(data:unknown)=>{
      const res=await fetch('/api',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
      const out=await res.json();
      if(!res.ok) throw Error(out.error);
      return out;
    };
    bridge.startBridge({request,autoOpen,version,checkUpdates:async()=>{},
      parseReply:bridge.parseReply,hashOps:bridge.hashOps,opLabel:bridge.opLabel,
      withMapPrompt:async(text:string,run:()=>Promise<string>)=>{
        note=text;
        try {return await run();} finally {note='';}
      },
      mountMap:(frame:HTMLIFrameElement,ticket:string,origin:string)=>{frame.src=origin+'/#'+ticket;}});
  },{title,autoOpen,version});
  return helper;
}
