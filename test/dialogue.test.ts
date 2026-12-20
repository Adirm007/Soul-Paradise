import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { Game } from '../src/game.ts';
import { checksum } from '../src/archive.ts';
import { restoreSolo } from '../src/saves.ts';
import { read,solo } from './fixtures/first-light.ts';

test('接话只带最近四轮，长段留首尾，截断处的补充汉字和表情仍是完整文本',async t=>{
  const game=new Game(':memory:');
  t.after(()=>game.close());
  await read(game);
  let replyTo:string|undefined;
  const ask=async(i:number)=>{
    const message={...solo,op:'tell',mode:'tavern',expectedVersion:0,requestId:'say-'+i,replyTo,prompt:'问候第'+i+'回'};
    const turn=await game.handle(message);
    assert.ok('prompt' in turn);
    return {message,prompt:turn.prompt};
  };
  for(let i=1;i<=5;i++){
    const {message}=await ask(i);
    const text=i===3?'开头'+'雪'.repeat(287)+'🪶中间这句应略去'+'𠮷'.repeat(350)+'结尾':'回答第'+i+'回';
    await game.handle({...message,op:'finish',text});
    replyTo=message.requestId;
  }
  const {prompt}=await ask(6);
  assert.match(prompt,/问候第2回.*回答第2回.*开头.*结尾.*回答第4回.*回答第5回.*问候第6回/s);
  assert.doesNotMatch(prompt,/问候第1回|回答第1回|中间这句应略去|�/);
  assert.ok(prompt.isWellFormed());
});

test('同一现场接话只跟所选页。重述、另支和旁人的话分开，迁档后能接着问',async t=>{
  const folder=mkdtempSync(join(tmpdir(),'soul-talk-'));
  t.after(()=>rmSync(folder,{recursive:true,force:true}));
  const game=new Game(':memory:');
  t.after(()=>game.close());
  const opening=await read(game);
  const cue=(requestId:string,prompt:string,replyTo?:string)=>({
    ...solo,op:'tell',requestId,prompt,replyTo,mode:'tavern',expectedVersion:0,
  });
  const one=cue('one','谁在窗边唱歌？');
  const two=cue('two',one.prompt);
  for (const [req,text] of [[one,'凯伊放下了口琴。'],[two,'大伙指了指抱着吉他的姑娘。']] as const) {
    await game.handle(req);
    await game.handle({...req,op:'finish',text});
  }
  const ref={...solo,branchId:'quiet'};
  await game.handle({...solo,op:'fork',newBranch:ref.branchId,atVersion:0});
  const reply=cue('reply','那首歌叫什么？','one');
  const ask=await game.handle(reply);
  assert.ok('prompt' in ask);
  assert.match(ask.prompt,/谁在窗边唱歌.*凯伊放下了口琴.*那首歌叫什么/s);
  assert.doesNotMatch(ask.prompt,/吉他/);
  const answer={...reply,op:'finish',text:'“第一场雨。”'};
  await assert.rejects(game.handle({...answer,replyTo:'two'}),/request_id_conflict/);
  const result=await game.handle(answer);
  assert.ok('page' in result && result.page.replyTo==='one');
  assert.deepEqual(await game.handle(answer),result);
  await assert.rejects(game.handle({...reply,prompt:'另一个问题'}),/request_id_conflict/);
  const later=cue('next','可以教我吗？','reply');
  await assert.rejects(game.handle({...later,...ref}),/invalid_context/);
  await assert.rejects(game.handle({...later,viewer:'night'}),/invalid_context/);
  assert.deepEqual((await read(game)).state,opening.state);
  const archive=await game.handle({...solo,op:'export'});
  assert.ok('data' in archive);
  const forged=structuredClone(archive);
  forged.data.pages[2]!.replyTo='reply';
  forged.sha256=checksum(forged.data);
  await assert.rejects(restoreSolo(forged,folder),/接话/);
  await restoreSolo(archive,folder);
  const resumed=new Game(join(folder,'game.sqlite'));
  try {
    const ask=await resumed.handle(later);
    assert.ok('prompt' in ask);
    assert.match(ask.prompt,/口琴.*第一场雨.*可以教我/s);
    assert.doesNotMatch(ask.prompt,/吉他/);
    const other=await resumed.handle({...later,...ref,replyTo:'two',requestId:'branch'});
    assert.ok('prompt' in other);
    assert.match(other.prompt,/吉他/);
    assert.doesNotMatch(other.prompt,/第一场雨|口琴/);
  } finally {resumed.close();}
});
