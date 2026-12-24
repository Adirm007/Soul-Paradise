import assert from 'node:assert/strict';
import type { WorldGame } from '../../src/world/game.ts';
import type { reader } from './world-talk.ts';

type Trip=ReturnType<typeof reader>;
type Read=()=>Promise<ReturnType<WorldGame['open']>>;
const words='把油留给下一班，我会再来';

// 只按当次提示中的动作序号提议，不从临时档取姓名、岗位、余额或原话。
export function watchReply(prompt:string) {
  const gift=prompt.match(/^act\.(\d+) 赠出 3 份魂（/m);
  return JSON.stringify(gift && prompt.includes('“'+words+'”')?
    {choice:Number(gift[1]),words}:{beats:[1]});
}

// 从生成的第一条野路开始。使用当前背包和实际所见，遇到和平的空地不消耗道具。
export async function toWatch(v:Trip,read:Read,mode:'model'|'tavern',shoot?:(name:string)=>Promise<void>) {
  const {click,press,el,version,choose,ask}=v;
  const initial=await read();
  const home=initial.scene.here.id;
  const outside=initial.scene.exits.find(e=>!e.settled)!;
  let step=0;
  const confirm=async()=>{await click('#confirm');await version(++step);};
  const go=async(to:string)=>{await click('[data-tab=route]');await click('[data-go="'+to+'"]');await confirm();};
  await version(0);
  await click('#lamp');await version(++step);
  await go(outside.id);
  const seen=await read(),foe=seen.scene.trouble?.foe;
  if(foe?.phase==='watch') {
    const item=seen.items.find(i=>i.charges && i.tags.includes(foe.calm))!;
    await click('[data-tab=bag]');await click('[data-use="'+item.id+'"]');await confirm();
    assert.equal((await read()).scene.trouble?.foe?.phase,'peace');
  }
  await click('[data-tab=world]');await click('[data-chapter=town]');
  await press(el('[data-decision^="town/camp/"]').first());
  await click('#body button:has-text("查看结果")');await confirm();
  await click('[data-decision="town/post"]');await confirm();
  const assigned=await read(),sheet=assigned.scene.desk!.rosters[0]!;
  assert.equal(sheet.active!.progress,0);
  assert.equal(sheet.pot,0);
  await go(home);
  await click('[data-tab=here]');await click('[data-calls]');
  const call=(await read()).scene.calls.pending[0]!;
  assert.ok(call.voice.includes(sheet.active!.worker));
  await click('[data-decision="faith/ask/'+call.id+'"]');await confirm();
  const before=await read(),detail=before.scene.calls.pending[0]!;
  assert.ok(detail.asked && detail.voice.includes(outside.name));
  await choose(mode);
  await ask('回应刚才的祈告，赠出三份魂，替我转达“'+words+'”。');
  const proposal=await read();
  assert.deepEqual(proposal.pages.at(-1)?.offer?.action,{type:'choose',id:'faith/give/'+call.id,words});
  assert.deepEqual(proposal.scene,before.scene);
  await click('#offer');
  const preview=await el('#body').innerText();
  assert.ok(preview.includes(sheet.active!.worker));
  assert.equal(preview.split(words).length,2,'确认时只显示一次要转达的原话');
  await click('#close');
  assert.deepEqual((await read()).state,before.state);
  await shoot?.('watch-offer');
  await click('#offer');await confirm();
  const after=await read();
  assert.equal(after.scene.calls.history[0]!.answer,words);
  assert.equal(after.state.jug,before.state.jug-3);
  assert.equal(after.scene.desk!.rosters[0]!.pot,3);
  assert.deepEqual(after.scene.calls.pending,[]);
  return {step,at:outside.id,name:outside.name,jug:after.state.jug,voice:detail.voice,worker:sheet.active!.worker};
}

export async function returnToWatch(v:Trip,read:Read,record:Awaited<ReturnType<typeof toWatch>>) {
  const {click,press,el,detail,version}=v;
  await version(record.step);
  await click('[data-tab=world]');await click('[data-chapter=faith]');
  await press(el('summary').filter({hasText:'祈告记录'}));
  assert.ok((await detail()).includes(words));
  assert.equal(await el('[data-decision^="faith/give/"]').count(),0);
  await click('[data-chapter=town]');
  await click('[data-to-station="'+record.at+'"]');await click('#confirm');await version(record.step+1);
  const result=await read();
  assert.equal(result.scene.here.id,record.at);
  assert.equal(result.state.jug,record.jug);
  const sheet=result.scene.desk!.rosters[0]!;
  assert.equal(sheet.active?.worker,record.worker);
  assert.equal(sheet.active?.progress,2);
  assert.equal(sheet.pot,3);
  assert.equal(result.scene.calls.history[0]!.answer,words);
  await click('[data-tab=world]');await click('[data-chapter=town]');
  assert.match(await el('.watch-sheet').innerText(),/值守赠魂.*3 份/);
  console.log('在'+record.name+'设岗，'+record.worker+'当班。第 '+record.step+
    ' 步确认原话与赠魂，重开后按值守簿指路返回，壶和油钱相符。');
}
