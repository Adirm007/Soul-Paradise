import {readFile} from 'node:fs/promises';
import {readPicture} from '../../src/guest-png.ts';
import {installTavern} from '../../test/fixtures/v2-tavern.mjs';
const path=new URL('../../release/st/Soul-Paradise.png',import.meta.url);
export const card=JSON.parse(Buffer.from(readPicture(await readFile(path),true).card,'base64').toString('utf8'));
export const base='https://raw.githubusercontent.com/Adirm007/Soul-Paradise/v'+card.data.character_version+'/fixed/';
export const origin='https://soul-test.invalid/';
export const fromDisk=name=>readFile(new URL('../../fixed/'+name,import.meta.url));
export const manifest=JSON.parse(await fromDisk('manifest.json'));
export const headers={'Access-Control-Allow-Origin':'*'};
export async function installCard(page,{title='跨过城门',route=true,ready=true}={}){
  await page.route(origin,r=>r.fulfill({contentType:'text/html; charset=utf-8',body:
    '<!doctype html><link rel="icon" href="data:,"><div id="chat"></div><div id="form_sheld"><form id="send_form"><textarea id="send_textarea"></textarea></form></div><iframe id="assistant" hidden></iframe>'}));
  if(route) await page.route(base+'*',async r=>{
    const key=r.request().url().split('/').pop();
    if(!Object.hasOwn(manifest.files,key)) return r.abort();
    return r.fulfill({headers,body:await fromDisk(key)});
  });
  await page.goto(origin);
  await page.evaluate(installTavern,{greeting:card.data.first_mes,book:card.data.character_book.name,title});
  await page.evaluate(script=>{
    const ctx=window.SillyTavern.getContext;
    const prompts=window.prompts={};
    window.SillyTavern.getContext=()=>({...ctx(),extensionPrompts:prompts,
      setExtensionPrompt(id,value,position,depth){prompts[id]={value,position,depth};}});
    const helper=document.querySelector('#assistant').contentWindow;
    const tag=helper.document.createElement('script');
    tag.textContent=script;helper.document.body.append(tag);
  },card.data.extensions.tavern_helper.scripts[0].content);
  if(ready) {
    try {await page.waitForFunction(()=>window.fixture.scope.stat_data&&document.querySelector('#soul-world-open'),null,{timeout:120000});}
    catch(error){throw Error(await page.locator('body').innerText(),{cause:error});}
  }
}
