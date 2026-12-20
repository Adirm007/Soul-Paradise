import assert from 'node:assert/strict';
import type { Game } from '../../src/game.ts';
import type { Action } from '../../src/rules.ts';

export const seed = 'east-vigil';
export const question = '门里和门外，谁先开口？';
export const answer = '别出声。把门闩扣好，我会回去。';
export const idea = '桥先不动，腾出登记厅的后间给四名桥工打地铺。';
export const solo = { saveId: 'solo', branchId: 'main' };
export const hall = { ...solo, branchId: 'hall' };

export async function read(game: Game, ref = solo) {
  const view = await game.handle({ ...ref, op: 'open' });
  assert.ok('state' in view);
  return view;
}

// 交付样例与回归共用。只发玩家可发的动作，不直接改库存、剧情标记或时钟。
export async function firstLight(game: Game, startingVersion=0) {
  const start = await read(game);
  assert.equal(start.state.version, startingVersion, '仅用于已知起始进度的临时档');
  let view = start;
  let ref = solo;
  const act = async (action: Action) => {
    const expectedVersion = view.state.version;
    const result = await game.handle({ ...ref, op: 'act', expectedVersion, action,
      actionId: ref.branchId + '-' + (expectedVersion + 1) });
    assert.ok('result' in result && result.result.ok, '第 ' + (expectedVersion + 1) + ' 步 ' + JSON.stringify(action));
    view = result;
    return result;
  };
  const go = (to: string) => act({ type: 'travel', to });
  const write = async () => {
    const result = await game.handle({ ...ref, op: 'tell', expectedVersion: view.state.version,
      mode: 'local', requestId: ref.branchId + '-page-' + view.state.version });
    assert.ok('page' in result && result.page.requests === 0);
  };
  for (let i = 0; i < 2; i++) await act({ type: 'enhance', lifeId: 'player', from: 'jug', amount: 1 });
  await go('bridge');
  await act({ type: 'evidence', clue: 'gate' });
  const prayer = await go('street');
  await write();
  const id = prayer.forecast.faith.pending!.id;
  await act({ type: 'respond', id, choice: 'ask', words: question });
  await act({ type: 'respond', id, choice: 'speak', words: answer });
  for (let i = 0; i < 2; i++) await act({ type: 'power', deviceId: 'lamp', from: 'jug', amount: 1 });
  const bypass = await act({ type: 'encounter', move: 'skirt' });
  await act({ type: 'travel', to: 'arch', prayer: 'listener' });
  const paused = await act({ type: 'encounter', move: 'engage' });
  const peace = await act({ type: 'encounter', move: 'call' });
  await write();
  await go('street');
  const room = await go('room');
  await go('street');
  await go('camp');
  await act({ type: 'lamp', on: false });
  const hunted = await go('street');
  await write();
  const helped = await act({ type: 'segment', activity: 'help' });
  const home = await act({ type: 'escort' });
  for (let i = 0; i < 3; i++) await act({ type: 'segment', activity: 'rest' });
  const choice = view.state.version;
  await write();
  await act({ type: 'settlement', order: 'outpost' });
  await act({ type: 'settlement', order: 'save' });
  await go('kitchen');
  const dawn = await act({ type: 'settleDay', day: 1 });
  await write();
  await go('bridge');
  await act({ type: 'lamp', on: false });
  await go('street');
  await write();

  const branch = await game.handle({ ...solo, op: 'fork', atVersion: choice, newBranch: hall.branchId });
  assert.ok('state' in branch);
  ref = hall;
  view = branch;
  await go('hall');
  const proposal = await game.handle({ ...ref, op: 'propose', text: idea, expectedVersion: view.state.version });
  assert.ok('beds' in proposal && proposal.beds?.length === 4);
  await act(proposal.action);
  await write();
  return { start, prayer, bypass, paused, peace, room, hunted, helped, home, choice, dawn,
    street: await read(game), lodging: await read(game, hall) };
}
