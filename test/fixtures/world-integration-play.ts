import assert from 'node:assert/strict';
import type { WorldGame } from '../../src/world/game.ts';
import type { reader } from './world-talk.ts';

type Read=()=>Promise<ReturnType<WorldGame['open']>>;
type View=ReturnType<typeof reader>;

// 三个入口都从当前柜台选第一个实际班次。模拟补全只取本轮编号，不传动作或固定地名。
export function fareReply(prompt:string) {
  const options=prompt.split('<现场参考>').at(-1)!.split('</现场参考>')[0]!;
  const choice=Number(/^act\.(\d+) 去.+ · .+ 份魂，.+ 小时。/mu.exec(options)?.[1]);
  assert.ok(choice,'未给模型可买到的车船票');
  return JSON.stringify({choice});
}

export async function boardFirst(v:View,read:Read,mode:'model'|'tavern') {
  await v.version(0);
  const before=await read();
  const first=before.scene.panels.flatMap(p=>p.options).find(o=>o.action.id.startsWith('travel/depart/'));
  assert.ok(first);
  await v.choose(mode);
  await v.ask('准备远行，我想'+first.label+'，帮我核对车票。');
  assert.deepEqual((await read()).pages.at(-1)?.offer?.action,first.action);
  await v.click('#offer');await v.click('#close');
  assert.deepEqual((await read()).state,before.state);
  await v.click('#offer');await v.click('#confirm');await v.version(1);
  const boarded=await read();
  assert.equal(boarded.scene.road?.passed,1);
  assert.equal(boarded.scene.tickets.length,0);
  assert.equal(first.label,'去'+boarded.scene.road!.to);
  return {road:boarded.scene.road!,origin:before.scene.here.id,paid:before.state.jug-boarded.state.jug};
}

export async function turnBack(v:View,read:Read,ticket:Awaited<ReturnType<typeof boardFirst>>) {
  await v.version(1);
  assert.deepEqual((await read()).scene.road,ticket.road);
  await v.click('[data-tab=here]');
  await v.click('[data-decision="travel/back"]');await v.click('#confirm');await v.version(2);
  const after=await read();
  assert.equal(after.scene.here.id,ticket.origin);
  assert.equal(after.scene.tickets.length,1);
  const receipt=after.scene.tickets[0]!;
  assert.equal(receipt.fare,ticket.paid);
  assert.equal(receipt.meals,0);
  assert.equal(receipt.turns,1);
  assert.equal(receipt.ticks,2);
  assert.equal(receipt.steps.length,2);
  assert.match(receipt.result,/^折回/);
  await v.click('[data-tab=world]');await v.click('[data-chapter=travel]');
  await v.click('details.order:has([data-ticket="1"]) > summary');
  await v.click('[data-ticket="1"] summary');
  const lines=await v.el('[data-ticket="1"] .travel-log li').allTextContents();
  assert.equal(lines.length,2);
  for(const [i,text] of receipt.steps.entries()) assert.ok(lines[i]!.includes(text));
  return receipt;
}
