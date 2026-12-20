import { isDeepStrictEqual } from 'node:util';
import type { Journey } from './archive.ts';
import { id, version } from './game.ts';
import { restTotal, settle, type RestStep, type World } from './rules.ts';
import { dawnNote } from './settlement.ts';
import { heardWords, incoming } from './faith.ts';
import type { Turn } from './ledger.ts';
import { isSite, observe } from './region.ts';
import { catalog, validAngle, yaw } from './layout.ts';
import { validAmount } from './souls.ts';
import { bondNote, parseBond, readSuggestion } from './bonds.ts';
import { keeper, keeperId, validMail } from './mail.ts';
import { hasTram, operatorId, operator, parseTram } from './tram.ts';
import { snow } from './content.ts';
import { parseShade } from './shade.ts';
import { parseChest, validChests } from './return-lamp.ts';
import { isViewer } from './party.ts';
import { guestId, guestIndex } from './guests.ts';

function requireValue(ok: unknown, part: string): asserts ok {
  if (!ok) throw new Error(part + '不完整或相互矛盾，未恢复存档。');
}

function checkState(world: World, seed: string) {
  const { region, lives, balances, devices, daily, consumed } = world;
  requireValue(typeof seed === 'string' && seed.trim() && world.seed === seed && Array.isArray(daily)
    && lives?.player?.sanity && typeof lives.player.alive === 'boolean'
    && [balances?.jug, balances?.pot, devices?.lamp, consumed, ...Object.values(balances)]
      .every(value => typeof value === 'number' && validAmount(value))
    && Number.isSafeInteger(world.day) && world.day >= 0, '独立档状态');
  for (const life of Object.values(lives)) {
    const s = life.sanity;
    requireValue(!s || (Number.isFinite(s.baseMax) && 0 <= s.current && s.current <= s.recoverableMax &&
      s.recoverableMax <= s.baseMax && Number.isFinite(s.current) && Number.isFinite(s.recoverableMax)), '理智状态');
  }
  if (hasTram(region)) {
    requireValue(lives[operatorId]?.alive && lives[operatorId]?.nightborn===operator.nightborn,'缆车工');
  } else {
    requireValue(region?.punch===undefined && !lives[operatorId] && !lives[snow.tram.boss.id] &&
      world.encounters?.cable===undefined,'缆车起点');
  }
  if (!region) return;
  requireValue(isSite(region.at) && region.visited.includes(region.at) && region.visited.every(isSite)
    && Number.isSafeInteger(region.ticks) && region.ticks >= 0 && region.fuel >= 0, '地点状态');
  requireValue(validMail(region),'雪路邮箱');
  if (region.mail || region.visited.some(id=>id===keeper.home))
    requireValue(lives[keeperId]?.alive && lives[keeperId]?.nightborn===keeper.nightborn,'诺尔');
  for (const [name, layout] of Object.entries(region.layouts)) {
    requireValue(isSite(name) && layout.version === 2 &&
      layout.items.every(item => Object.hasOwn(catalog,item.id) && validAngle(yaw(item)) &&
        Number.isFinite(item.x) && Number.isFinite(item.y)), '房间快照');
  }
  // 各历史点仍可分叉，复核存下的房间，保持布局。
  requireValue(validChests(region),'木箱与回程灯快照');
  observe(world);
}

type Route = {
  first: number;
  head: number;
  cursor: number;
  cut: number;
  parent: string | null;
  states: Map<number, World>;
  actions: Map<number, string>;
};

// 校验分支有向无环、版本连续、成功动作与快照一一对应。失败回执不消耗版本。
export function verifyJourney(data: Journey) {
  const { snapshots, events, pages, requests } = data;
  requireValue([snapshots,events,pages,requests].every(Array.isArray) && snapshots[0]?.branchId === 'main', '历史');
  const branches = new Map<string, Route>();
  const resources=guestIndex(data.guestFiles);
  for (const row of snapshots) {
    const key = id(row.branchId), at = version(row.version);
    let route = branches.get(key);
    if (!route) {
      if (key === 'main') requireValue(row.parent === null && at === 0, '开局快照');
      else {
        const source = branches.get(id(row.parent));
        requireValue(source && isDeepStrictEqual(source.states.get(at),row.state)
          && version(row.pageCut) >= source.cut && row.pageCut! <= pages.length, '分支起点或日志截止点');
      }
      route = { first:at, head:at, cursor:at, cut:row.pageCut ?? 0, parent:row.parent, states:new Map(), actions:new Map() };
      branches.set(key,route);
    } else {
      requireValue(row.parent === null && row.pageCut === undefined && at === route.head + 1, '快照历史');
      route.head = at;
    }
    checkState(row.state,snapshots[0]!.state.seed);
    if (at===0) requireValue(row.state.region?.shade===undefined,'换灯罩起点');
    if (at===0) requireValue(row.state.region?.chests===undefined,'回程灯起点');
    if (at===0) requireValue(row.state.bonds===undefined && row.state.moment===undefined,'结缘起点');
    if (row.state.guests!==undefined) {
      const {guests,lives}=row.state;
      requireValue(guests && !Array.isArray(guests) && Object.keys(guests).length && at>0,'来客名单');
      for (const [key,guest] of Object.entries(guests)) {
        const life=lives[key];
        requireValue(/^guest-[0-9a-f]{24}$/.test(key) && guest && isSite(guest.at) &&
          (guest.removed===undefined || guest.removed===true) && life && life.nightborn===guest.nightborn &&
          (guest.nightborn ? life.sanity===null : !!life.sanity) && resources.valid(guest),'来客引用');
      }
    }
    const party=row.state.party;
    if (party!==undefined) {
      requireValue(at>0 && party && !Array.isArray(party) && Object.keys(party).length,'同行名单');
      for (const [actor,member] of Object.entries(party)) {
        requireValue((actor==='night' || actor.startsWith('guest-')) && isViewer(row.state,actor)
          && member && typeof member.following==='boolean' && isSite(member.at)
          && Array.isArray(member.visited) && member.visited.every(isSite) && member.visited.includes(member.at)
          && (!member.following || !row.state.lives[actor]?.alive || member.at===(row.state.region?.at??'kitchen')),'同行位置');
      }
    }
    route.states.set(at,row.state);
  }
  requireValue(resources.complete(),'来客资源清单');
  for (const step of events) {
    const branch = branches.get(step.branchId);
    requireValue(step.saveId === 'solo' && branch && typeof step.action?.type === 'string'
      && typeof step.result?.ok === 'boolean', '行动历史');
    const target = version(step.expectedVersion);
    if (step.action.type==='tram') requireValue(parseTram(step.action),'缆车指令');
    if (step.action.type==='shade') requireValue(parseShade(step.action),'换灯罩指令');
    if (step.action.type==='chest') requireValue(parseChest(step.action),'木箱指令');
    if (step.action.type==='settleDay') {
      const {day}=step.action;
      requireValue(Number.isSafeInteger(day) && day>=0 && Object.keys(step.action).length===2,'日程指令');
    }
    if (step.result.ok) {
      requireValue(target === branch.cursor && step.result.version === target + 1, '行动历史');
      const before=branch.states.get(target)!, after=branch.states.get(target+1);
      requireValue(after,'行动快照');
      const bonding=step.action.type==='bond' || before.bonds!==undefined || after.bonds!==undefined
        || before.moment!==undefined || after.moment!==undefined || step.action.type==='segment' && step.action.memory!==undefined;
      if (step.action.type==='guest') {
        const action=step.action;
        requireValue(action.move==='create' || action.move==='update' || action.move==='remove','来客行动');
        if (action.move==='create') requireValue(action.id===guestId('solo',step.branchId,step.actionId),'来客编号');
        if (action.move==='remove') requireValue(after.guests?.[action.id]?.name===step.turn?.guest,'来客姓名');
      } else {
        requireValue(isDeepStrictEqual(before.guests,after.guests),'来客历史');
      }
      const freight=step.action.type==='shade' || before.region?.shade!==undefined || after.region?.shade!==undefined;
      // 第一次进屋和存魂前的挪动也决定灯纹在哪里。逐步核对，不从开启某条委托的时刻才开始。
      const base=step.action.type==='chest' || before.region?.chests || after.region?.chests;
      const replay=structuredClone(before);
      const tram=step.action.type==='tram' || hasTram(before.region);
      const kind=tram?'缆车':base?'木箱与回程灯':freight?'换灯罩':bonding?'结缘':step.action.type==='guest'?'来客':
        step.action.type==='party' || before.party || after.party?'同行':'';
      const rest:RestStep[]|undefined = step.action.type==='settleDay' ? [] : undefined;
      requireValue(!settle(replay,step.action,rest) && isDeepStrictEqual(replay,after),kind+'行动和快照');
      if (rest) {
        const turn:Turn = {ticks:after.region!.ticks-(before.region?.ticks??0)};
        const dawn = dawnNote(after,before.day);
        const report = restTotal(rest);
        if (dawn) turn.dawn=dawn;
        if (report) turn.report=report;
        if (before.lives.player!.alive && !after.lives.player!.alive) turn.fallen=true;
        if (!incoming(before) && incoming(after)) turn.prayer=heardWords(after,'player').join('\n\n');
        requireValue(isDeepStrictEqual(step.turn,turn),'日程回执');
      }
      if (step.action.type==='tram') requireValue(step.turn?.ticks===after.region!.ticks-before.region!.ticks &&
        !!step.turn.fallen===!after.lives.player!.alive && !step.turn.encounter,'车票回执');
      if (step.action.type==='bond') {
        const action=step.action;
        requireValue(isDeepStrictEqual(action,parseBond(action)) && after.bonds?.[action.id] &&
          step.turn?.bond===bondNote(action,before.bonds?.[action.id],after.bonds[action.id]!),'结缘回执');
      } else {
        requireValue(!step.turn?.bond,'结缘事件');
      }
      branch.actions.set(++branch.cursor, id(step.actionId));
    } else {
      requireValue(step.result.version === branch.cursor && typeof step.result.reason === 'string', '失败历史');
      if (step.action.type==='settleDay') requireValue(step.turn===undefined,'日程失败回执');
      if (step.action.type==='chest' || step.action.type==='tram' || step.action.type==='settleDay') {
        const reason=target===branch.cursor ? settle(structuredClone(branch.states.get(target)!),step.action) : 'stale_version';
        requireValue(reason===step.result.reason,{tram:'缆车',chest:'木箱',settleDay:'日程'}[step.action.type]+'失败回执');
      }
      if (step.action.type==='guest') requireValue(step.action.move==='rejected' &&
        /^[\da-f]{64}$/.test(step.action.fingerprint) && Object.keys(step.action).length===3,'来客失败回执');
    }
  }
  for (const branch of branches.values()) {
    requireValue(branch.cursor === branch.head, '分支历史');
    if (branch.parent && branch.first > 0) {
      const anchor = branches.get(branch.parent)!.actions.get(branch.first);
      requireValue(anchor, '分支起点');
      branch.actions.set(branch.first,anchor);
    }
  }

  const claimed = new Map<string, Journey['requests'][number]>();
  for (const job of requests) {
    const viewer=job.mode.split('/')[1]??'player';
    const state=branches.get(job.branchId)?.states.get(job.version);
    requireValue(state && isViewer(state,viewer) &&
      /^(?:model|tavern)(?:\/(night|witness|guest-[0-9a-f]{24}))?$/.test(job.mode) && [0,1].includes(job.stopped), '请求历史');
    claimed.set(id(job.requestId),job);
  }
  const seenPages=new Map<string,number>();
  for (const [index,page] of pages.entries()) {
    const branch = branches.get(page.branchId);
    const viewer = page.viewer ?? 'player';
    requireValue(page.saveId === 'solo' && branch && index >= branch.cut && branch.states.has(page.version)
      && isViewer(branch.states.get(page.version)!,viewer) && ['local','model','tavern'].includes(page.mode)
      && typeof page.text === 'string' && page.text.trim() && page.requests === (page.mode === 'local' ? 0 : 1), '日志');
    const anchor = viewer === 'player' ? branch.actions.get(page.version) ?? null : null;
    requireValue(page.actionId === anchor, '日志锚点');
    if (page.words!==undefined) requireValue(viewer==='player' && page.mode!=='local' &&
      typeof page.words==='string' && page.words.trim() && page.words.length<=2000 && page.words.isWellFormed(),'演绎原话');
    if (page.replyTo!==undefined) {
      const prior=seenPages.get(page.replyTo);
      const source=prior===undefined?undefined:pages[prior];
      requireValue(source && prior!==undefined && page.words && (source.viewer??'player')==='player' &&
        source.version===page.version && source.actionId===page.actionId && !branch.states.get(page.version)?.moment,'接话来源');
      // 跨支接话只能取分叉时已经看见的那一页。
      let owner=page.branchId;
      while (owner!==source.branchId) {
        const child=branches.get(owner)!;
        requireValue(child.parent && page.version===child.first && prior<child.cut,'接话分支');
        owner=child.parent;
      }
    }
    requireValue(!seenPages.has(page.pageId),'日志页号');
    seenPages.set(page.pageId,index);
    if (page.suggestion!==undefined) {
      const advice=readSuggestion(branch.states.get(page.version)!,page.suggestion);
      requireValue(viewer==='player' && page.mode!=='local' && advice &&
        isDeepStrictEqual(advice,page.suggestion),'结缘建议');
    }
    const claim = claimed.get(id(page.pageId));
    if (claim) requireValue(claim.branchId === page.branchId && claim.version === page.version && !claim.stopped
      && claim.mode === page.mode + (viewer === 'player' ? '' : '/' + viewer), '日志请求');
  }
}

