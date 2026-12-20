// 从正常的登记、邀请和留守操作组出长队。用同一份人物包检验编号、分支和资源去重。
import assert from 'node:assert/strict';
import { mkdtempSync,readFileSync,rmSync,writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from 'playwright-core';
import { Game } from '../../src/game.ts';
import { previewGuest } from '../../src/guest-files.ts';
import { restoreSolo } from '../../src/saves.ts';
import { startGame } from '../../src/server.ts';
import { read,solo } from './first-light.ts';
import { inspectGuide } from './escort-road.ts';
import type { Action } from '../../src/rules.ts';

const size=48;
const front={...solo,branchId:'front'};
const back={...solo,branchId:'back'};
const refs=[solo,front,back];
const pack=readFileSync(new URL('../../examples/伊沃.guest.json',import.meta.url));
const {source,profile}=previewGuest({file:pack.toString('base64')});
const ids:string[]=[];
async function setup() {
  const game=new Game(':memory:',undefined,'guests-48');
  try {
    let view=await read(game);
    let serial=0;
    const step=async (action:Action)=>{
      const next=await game.handle({saveId:solo.saveId,branchId:view.branchId,op:'act',action,
        expectedVersion:view.state.version,actionId:'step-'+ ++serial});
      assert.ok('result' in next && next.result.ok,JSON.stringify(action));
      view=next;
    };
    await step({type:'party',id:'night',move:'wait'});
    for (let n=0;n<size;n++) {
      const next=await game.handle({...solo,op:'guestSave',source,profile,mode:'create',
        expectedVersion:view.state.version,actionId:'ivo-'+n});
      assert.ok('result' in next && next.result.ok);
      view=next;
      const id=view.guests.at(-1)!.id;
      ids.push(id);
      await step({type:'party',id,move:'join'});
    }
    assert.equal(new Set(ids).size,size);
    const atVersion=view.state.version;
    for(const ref of [front,back]) {
      await game.handle({...solo,op:'fork',atVersion,newBranch:ref.branchId});
      view=await read(game,ref);
      if (ref===back) for (const id of ids.slice(0,-1)) await step({type:'party',id,move:'wait'});
      await step({type:'travel',to:'bridge'});
      await step({type:'travel',to:'street'});
      assert.equal(view.scene.escortId,null);
      await step({type:'power',from:'jug',deviceId:'lamp',amount:1});
      await step({type:'encounter',move:'engage'});
      const id=ref===front?ids[0]:ids.at(-1);
      assert.equal(view.scene.escortId,id);
      assert.equal(view.scene.encounter?.ally,id);
      assert.equal(view.party.filter(p=>p.following).length,ref===front?size:1);
    }
    const save=await game.handle({...solo,op:'export'});
    assert.ok('data' in save);
    assert.equal(save.data.guestFiles?.filter(f=>f.kind==='png').length,2);
    assert.equal(save.data.guestFiles?.filter(f=>f.kind==='sheet').length,1);
    return save;
  } finally { game.close(); }
}

async function play(file:string) {
  const browser=await chromium.launch({channel:process.env.SOUL_BROWSER||'chrome'});
  const host=await startGame({file,port:0}).catch(async error=>{
    await browser.close();
    throw error;
  });
  try {
    const page=await browser.newPage({viewport:{width:320,height:640},hasTouch:true,reducedMotion:'reduce'});
    const errors:string[]=[];
    page.on('pageerror',error=>errors.push(error.message));
    let reads=0;
    page.on('request',req=>{
      if (req.method()==='POST' && req.postDataJSON()?.op==='guestArt') reads++;
    });
    page.setDefaultTimeout(10000);
    await page.goto(host.url);
    await page.waitForSelector('#guestPins .guestMore');
    const shown=await page.locator('#guestPins [data-guest]').count();
    assert.equal(shown,2);
    assert.equal(await page.innerText('#guestPins .guestMore'),'+'+(size-shown));
    await page.tap('#guestPins .guestMore');
    await page.waitForSelector('#guestRoll .guestRow');
    assert.equal(await page.locator('#guestRoll .guestRow').count(),size);
    await page.tap('.guestRow[data-id="'+ids.at(-1)+'"]');
    await page.waitForSelector('#guestDetail[data-id="'+ids.at(-1)+'"]');
    await page.tap('#close');
    await page.tap('#party');
    await page.waitForSelector('#partyList .partyFace img');
    assert.equal(await page.locator('#partyList [data-following=true]').count(),size);
    for (const index of [size-1,0]) {
      const item=page.locator('[data-member="'+ids[index]+'"]');
      await item.scrollIntoViewIfNeeded();
      await item.locator('.partyFace img[data-art=token]').waitFor();
      assert.ok((await item.innerText()).includes('#'+ids[index]!.slice(-6).toUpperCase()));
    }
    await page.tap('#close');
    const rosterReads=reads;
    let guards=0;
    assert.equal(rosterReads,1);
    for (const ref of [front,back]) {
      const id=ref===front?ids[0]!:ids.at(-1)!;
      await page.tap('#records');
      await page.selectOption('[aria-label="切换分支"]',ref.branchId);
      await inspectGuide(page,id);
      await page.tap('[data-move=guard]');
      await page.tap('#execute');
      guards++;
      await page.waitForSelector('#prose:has-text("伊沃")');
      assert.equal((await page.innerText('#prose')).match(/伊沃/g)?.length,1);
    }
    assert.deepEqual(errors,[]);
    return {rosterReads,guards,chrome:browser.version()};
  } finally {
    await browser.close();
    await host.close();
  }
}

async function checkBranches(file:string) {
  const checked=new Game(file);
  let assists=0;
  try {
    for (const ref of refs) {
      const view=await read(checked,ref);
      if (ref===solo) {
        assert.equal(view.scene.here.id,'kitchen');
        assert.equal(view.party.filter(p=>p.following).length,size);
      } else {
        assert.equal(view.scene.encounter?.ally,ref===front?ids[0]:ids.at(-1));
        const count=view.scene.encounter?.log.filter(line=>line.includes('伊沃')).length;
        assert.equal(count,1);
        assists+=count;
      }
    }
    return assists;
  } finally { checked.close(); }
}

const temp=mkdtempSync(join(tmpdir(),'soul-queue-'));
try {
  const save=await setup();
  const file=join(temp,'game.sqlite');
  await restoreSolo(save,temp);
  const restored=new Game(file);
  const original=JSON.stringify(save);
  try {
    const exported=await restored.handle({...solo,op:'export'});
    assert.ok(JSON.stringify(exported)===original,'导回后独立档发生变化');
  } finally { restored.close(); }
  const {chrome,rosterReads,guards}=await play(file);
  const assists=await checkBranches(file);
  const files=save.data.guestFiles!;
  const report=JSON.stringify({node:process.version,chrome,people:ids.length,
    branches:refs.length,images:files.filter(f=>f.kind==='png').length,
    profiles:files.filter(f=>f.kind==='sheet').length,snapshots:save.data.snapshots.length,
    archiveBytes:Buffer.byteLength(original),rosterReads,guards,assists},null,2);
  if (process.argv[2]) writeFileSync(process.argv[2],report+'\n');
  console.log(report);
} finally { rmSync(temp,{recursive:true,force:true}); }
