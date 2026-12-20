import { advance, arrive, foot, fuelLamp, fuelPerTick, habitat, initial, moveBowl, roadHome, route, surroundings, switchLamp, ticksPerDay,
  type Region, type SiteId, type Travel } from './region.ts';
import { panicLine, pursuitLine, rescueTicks, resolveSegment, type Sanity } from './sanity.ts';
import { clockAt } from './time.ts';
import { arrange, type Arrangement } from './layout.ts';
import { engaged, follow, present, resolveEncounter, type Encounters, type EncounterAction } from './encounter.ts';
import { equip, grow, maximum, useTide, type Equipment, type Ability, type Invocation, type Vigor } from './abilities.ts';
import { rangeTick, type Ecology } from './ecology.ts';
import { handleMail, hearMail, keeper, keeperId, type MailAction } from './mail.ts';
import { operator, operatorId, boarding, punch, type TramAction } from './tram.ts';
import { handleShade, type ShadeAction } from './shade.ts';
import { handleChest, type ChestAction } from './return-lamp.ts';
import { add, transfer, units, validAmount } from './souls.ts';
import { changeParty, following, helper, leaveParty, trail, type PartyAction, type Trail } from './party.ts';
import type { Guest, GuestAction } from './guests.ts';
import { applyBond, type Bonds, type BondAction, type Moment } from './bonds.ts';
import { dawnAtInn, decide, delegate, dispatchFirst, lodge, townOf, type Decision, type Delegation, type Lodging } from './settlement.ts';
import { dailyFaith, devote, gather, hearGate, listenAtArch, pray, respond, type Devotion, type Evidence,
  type PrayerAction, type PrayerBook, type ResponseAction } from './faith.ts';

export type { Sanity } from './sanity.ts';

type Traits = {
  nightborn?: boolean;
  resilient?: boolean;
  faith?: Record<string, number>;
};

export type Setup = {
  seed?: string;
  balances: Record<string, number>;
  lives?: Record<string, Traits & { souls: number; sanity?: Sanity }>;
  devices?: readonly string[];
  daily?: readonly DailyCost[];
};

type Life = Traits & {
  sanity: Sanity | null;
  alive: boolean;
  souls: number;
  remains: number;
  nourishment: number;
  enhancement: number;
};
export type World = {
  seed: string;
  guests?: Record<string,Guest>;
  party?: Record<string,Trail>;
  bonds?: Bonds;
  moment?:Moment;
  region?: Region;
  encounters?: Encounters;
  ecology?: Ecology;
  equipped?: Ability;
  vigor?: Vigor;
  reports?: Record<string, ReturnType<typeof resolveSegment>>;
  pursuits?: Record<string, number>;
  echo?: { receivedAt: number; words: string };
  prayers?: PrayerBook;
  call?: { at: SiteId; tick: number };
  balances: Record<string, number>;
  lives: Record<string, Life>;
  devices: Record<string, number>;
  consumed: number;
  day: number;
  daily: readonly DailyCost[];
};

type Debit = { from: string; amount: number };
type DailyCost = Debit & (
  | { type: 'eat'; lifeId: string }
  | { type: 'power'; deviceId: string }
);
type Spending = DailyCost
  | (Debit & { type: 'transfer'; to: string })
  | (Debit & { type: 'enhance'; lifeId: string });
export type Action = Spending | Travel | Arrangement | EncounterAction | Equipment | Invocation | MailAction | GuestAction | PartyAction | BondAction
  | Devotion | PrayerAction | Evidence | ResponseAction | Decision | Delegation | Lodging | ShadeAction | TramAction | ChestAction
  | { type:'track'; id:string }
  | { type: 'escort' }
  | { type: 'segment'; activity: 'rest' | 'search' | 'help'; memory?:string }
  | { type: 'settleDay'; day: number }
  | { type: 'death'; lifeId: string }
  | { type: 'pickup'; lifeId: string; to: string };

function createLife(souls: number, sanity: Sanity | null, traits: Traits): Life {
  if (traits.nightborn) sanity = null;
  if (Object.values(traits.faith ?? {}).some(depth => !Number.isInteger(depth) || depth < 0 || depth > 3)) {
    throw new RangeError('信仰深度须为 0–3 的整数');
  }
  if (sanity !== null) {
    const { current, recoverableMax, baseMax } = sanity;
    if (![current, recoverableMax, baseMax].every(Number.isFinite) ||
        current < 0 || current > recoverableMax || recoverableMax > baseMax) {
      throw new RangeError('理智须满足 0 ≤ 当前值 ≤ 可恢复上限 ≤ 基础上限');
    }
  }
  return { ...traits, alive: true, souls, remains: 0, nourishment: 0, enhancement: 0, sanity };
}

export function createWorld(setup: Setup): World {
  const seed = setup.seed ?? crypto.randomUUID();
  if (typeof seed !== 'string' || !seed.trim()) throw new TypeError('需要非空种子');
  const ids = [...Object.keys(setup.balances), ...Object.keys(setup.lives ?? {}), ...(setup.devices ?? [])];
  if (ids.some(id => typeof id !== 'string' || !id.trim() || id.includes('\0')) ||
      new Set(ids).size !== ids.length) {
    throw new TypeError('生命和物件编号必须非空且唯一');
  }
  const stocks = [...Object.values(setup.balances), ...Object.values(setup.lives ?? {}).map(x => x.souls)];
  // 初始总量限制在可以逐个千分位往返转换的范围内，之后只转移或消耗。
  if (!stocks.every(validAmount) || stocks.reduce((sum, stock) => sum + units(stock), 0) > 2 ** 51) {
    throw new RangeError('初始魂数量越界或精度超过千分之一份');
  }
  const lives = Object.fromEntries(Object.entries(setup.lives ?? {}).map(([id, { souls, sanity, ...traits }]) =>
    [id, createLife(souls, sanity ?? null, traits)]));
  const devices = Object.fromEntries((setup.devices ?? []).map(id => [id, 0]));
  const daily = setup.daily ?? [];
  for (const cost of daily) {
    const validTarget = cost.type === 'eat' ? owns(lives, cost.lifeId)
      : cost.type === 'power' && owns(devices, cost.deviceId);
    if (!validTarget || !owns(setup.balances, cost.from) || !validAmount(cost.amount) || !cost.amount) {
      throw new TypeError('日程需要有效的来源、目标与正数份额');
    }
  }
  return { seed, balances: { ...setup.balances }, lives, devices, consumed: 0, day: 0, daily };
}

function owns(record: object, id: string) {
  return typeof id === 'string' && Object.hasOwn(record, id);
}

// 清晨补的油不能照亮刚刚过去的夜晚。照度取段首，理智取段末，只记旅人本人。
export type RestStep = {
  clock:string;
  light:ReturnType<typeof surroundings>['source'];
  report:ReturnType<typeof resolveSegment>;
};

export function restTotal(steps:RestStep[]) {
  const last = steps.at(-1);
  if (!last) return;
  const sources:Record<string,number> = {};
  let delta = 0, capChange = 0;
  for (const {report} of steps) {
    delta += report.delta;
    capChange += report.capChange;
    for (const [key,value] of Object.entries(report.sources)) sources[key] = (sources[key]??0)+value;
  }
  return {next:last.report.next, sources, capChange, delta};
}

// 只修改本次结算的副本，失败时由调用端丢弃。逐段明细只用于此次试算和回执。
export function settle(world: World, action: Action, rest?:RestStep[]) {
  const reason=resolveAction(world,action,rest);
  // 只有当前这一步的重述可以提供建议。确认、放弃或继续行动后，原话仍留在历史里。
  if (!reason && world.moment && !(action.type==='bond' && action.move==='share')) delete world.moment;
  const region=world.region;
  const player=world.lives.player;
  if (!reason && region?.at==='room' && !region.checkedCot && player?.alive &&
      (player.nightborn || surroundings(region,'player').lit) && region.layouts.room?.items.some(item=>item.id==='cot'))
    region.checkedCot=true;
  return reason;
}

function resolveAction(world: World, action: Action, rest?:RestStep[]) {
  const { balances, lives } = world;
  const player = lives.player;
  if (player && !player.alive && !['death', 'pickup', 'settleDay'].includes(action.type)) return 'fallen';
  if (action.type === 'invoke') {
    if (!world.equipped || action.item !== world.equipped) return 'not_equipped';
    if (!player) return 'invalid_target';
    if (action.item === 'wind') return encounterTurn(world,action);
    if (action.item === 'bell') {
      const region = world.region;
      if (region?.bell) return 'spent';
      if (engaged(world)) return encounterTurn(world,action);
      if (!region?.lampOn) return 'no_lamp';
      region.bell = 'pending';
      return;
    }
    if (action.item === 'tide') {
      const reason = useTide(world);
      if (reason || !engaged(world)) return reason;
      const cast = world.reports?.player;
      const problem = encounterTurn(world,action);
      const end = world.reports?.player;
      // 若同一拍也结束了遭遇，保存两次实际结算的合计。咒文没有另走半小时。
      if (!problem && cast && end && end !== cast) {
        end.sources = { ...cast.sources, ...end.sources };
        end.delta += cast.delta;
      }
      return problem;
    }
    if (action.item === 'wisp') {
      const { region }=world;
      const origin=foot(world);
      if (!region || !origin) return 'out_of_reach';
      const old=region.wisps?.[region.at];
      if (!engaged(world) && old?.remaining===2 && old.origin.every((v,i)=>v===origin[i])) return 'unchanged';
      if (!owns(balances,'jug') || balances.jug! < 1) return 'insufficient';
      balances.jug = add(balances.jug!,-1);
      world.consumed = add(world.consumed,1);
      (region.wisps??={})[region.at]={origin,remaining:2};
      if (!engaged(world)) return;
      if ((region.ticks+1)%ticksPerDay===0) {
        const reason=spendTime(structuredClone(world),'search');
        if (reason) return reason;
      }
      return encounterTurn(world,action);
    }
    return 'invalid_action';
  }
  if(action.type==='encounter') return encounterTurn(world,action);
  if(engaged(world)) return 'in_encounter';
  if (action.type==='bond') return applyBond(world,action);
  if (action.type==='party') return changeParty(world,action);
  if (action.type==='guest') {
    if (action.move==='rejected') return 'invalid_action';
    if (action.move!=='create') {
      const guest=world.guests && owns(world.guests,action.id) ? world.guests[action.id] : null;
      if (!guest || guest.removed) return 'invalid_target';
      if (action.move==='remove') {
        guest.removed=true;
        leaveParty(world,action.id);
        if (world.pursuits) delete world.pursuits[action.id];
        if (world.reports) delete world.reports[action.id];
        return;
      }
      if (guest.nightborn!==action.identity.nightborn) return 'guest_birth';
      Object.assign(guest,action.identity);
      return;
    }
    const {id,identity}=action;
    if (!player || !/^guest-[0-9a-f]{24}$/.test(id) ||
        [lives,balances,world.devices].some(list=>owns(list,id))) return 'invalid_target';
    (world.guests??={})[id]={...identity,at:'kitchen'};
    lives[id]=createLife(1,{current:100,recoverableMax:100,baseMax:100},{nightborn:identity.nightborn});
    return;
  }
  if (action.type==='mail' && action.move==='chime') return hearMail(world);
  if (action.type==='devote') return devote(world,action);
  if (action.type==='respond') return respond(world,action);
  if (action.type==='evidence') {
    if (!world.region || !(player?.nightborn || surroundings(world.region,'player').lit)) return 'out_of_reach';
    return gather(world,action);
  }
  if (action.type==='pray') {
    world.region??=initial();
    return pray(world,action);
  }
  if (action.type==='track') {
    if (!player || !world.region || !surroundings(world.region,'player').lit) return 'out_of_reach';
    const first=!Object.values(world.encounters??{}).some(fight=>fight.id===action.id);
    const reason=follow(world,action.id);
    if (reason) return reason;
    if (first) return registerEncounter(world);
    return;
  }
  if (player?.sanity && player.sanity.current <= panicLine &&
      ['enhance','bowl','arrange','lid','equip','settlement','lodge','delegate','mail','shade'].includes(action.type)) return 'panic';
  if (action.type==='tram') {
    const reason=boarding(world,action);
    if (reason) return reason;
    const destination=action.move==='ride' ? (action.from==='camp'?'cable':'camp') : undefined;
    return spendTime(world,'walk',destination,{ticket:action});
  }
  if (action.type==='shade') {
    const reason=handleShade(world,action);
    if (!reason && action.move==='sign')
      lives[operatorId]??=createLife(operator.souls,null,{nightborn:operator.nightborn});
    return reason;
  }
  if (action.type==='chest') {
    if (action.move!=='light' && player?.sanity && player.sanity.current<=panicLine) return 'panic';
    const reason=handleChest(world,action,!!world.region && surroundings(world.region,'player').lit);
    if (reason || action.move!=='search') return reason;
    return spendTime(world,'search');
  }
  if (action.type==='mail') {
    if (!player || !world.region) return 'out_of_reach';
    const error=handleMail(world.region,action,!!player.nightborn || surroundings(world.region,'player').lit);
    if (!error && action.move==='send') ensureKeeper(world);
    return error;
  }
  if (action.type === 'delegate') return delegate(world,world.region??=initial(),action.on);
  if (action.type==='lodge') {
    if (world.region?.at==='hall' && !player?.nightborn && !surroundings(world.region,'player').lit) return 'need_light';
    return lodge(world,action);
  }
  if (action.type === 'settlement') return decide(world,world.region??=initial(),action.order);
  if (action.type === 'equip') return equip(world,action.item);
  if (action.type === 'arrange' || action.type === 'lid') {
    const region = world.region;
    const layout = region?.layouts[region.at];
    if (!region || !layout || !(player?.nightborn || surroundings(region, 'player').lit)) return 'out_of_reach';
    return arrange(layout, action);
  }
  if (action.type === 'travel') {
    if (action.prayer !== undefined && (action.prayer !== 'listener' || action.to !== 'arch')) return 'invalid_action';
    const path = route(world.region?.at ?? 'kitchen', action.to);
    if (!path) return 'unreachable';
    if (path.ticks) return spendTime(world, action.prayer ? 'listen' : 'walk', path.to);
    const from=world.region?.at;
    arrive(world,path.to);
    if (from==='bridge' && path.to==='street') hearGate(world);
    return;
  }
  if (action.type === 'escort') {
    if (!helper(world,'guide')) return 'alone';
    if (!world.region || surroundings(world.region, 'player').settled) return 'already_home';
    return returnToTown(world, true);
  }
  if (action.type === 'segment') {
    if (action.activity !== 'rest' && action.activity !== 'search' && action.activity !== 'help') return 'invalid_action';
    if (action.memory!==undefined) {
      if (action.activity!=='rest' || typeof action.memory!=='string') return 'invalid_action';
      if (!world.bonds || !owns(world.bonds,action.memory) || !world.bonds[action.memory]!.unlocked.includes('rest')) return 'bond_locked';
    }
    return spendTime(world, action.activity,undefined,{memory:action.memory!==undefined});
  }
  if (action.type === 'lamp') return switchLamp(world, action.on);
  if (action.type === 'bowl') return moveBowl(world, action.take);
  if (world.region && world.region.at !== 'kitchen' &&
      (action.type === 'eat' || action.type === 'transfer' || action.type === 'settleDay')) return 'out_of_reach';
  if (action.type === 'settleDay') {
    if (action.day !== world.day + 1) return 'invalid_day';
    const region = world.region ??= initial();
    const remaining = ticksPerDay - region.ticks % ticksPerDay;
    for (let i = 0; i < remaining; i++) {
      const alive = player?.alive;
      const light = rest ? surroundings(region,'player').source : null;
      const reason = spendTime(world, 'rest');
      if (reason || (alive && !player.alive)) return reason;
      const report = world.reports?.player;
      if (rest && report) rest.push({clock:clockAt(region.ticks-1),light,report});
    }
    return;
  }
  if (action.type === 'death' || action.type === 'pickup') {
    if (!owns(lives, action.lifeId)) return 'invalid_target';
    if (action.lifeId===keeperId || action.lifeId===operatorId || world.guests?.[action.lifeId]) return 'out_of_reach';
    // 已在地图上落位的个体须通过现场遭遇结算，通用账本动作没有地点和拾取坐标。
    if (Object.values(world.encounters ?? {}).some(fight => fight.id === action.lifeId)) return 'out_of_reach';
    const life = lives[action.lifeId]!;
    if (action.type === 'death') {
      if (!life.alive) return 'already_dead';
      die(life);
      if (world.pursuits) delete world.pursuits[action.lifeId];
    } else return collect(world,life,action.to);
    return;
  }
  return spend(world, action);
}

function ensureKeeper(world:World) {
  world.lives[keeperId]??=createLife(keeper.souls,null,{nightborn:keeper.nightborn});
}

function die(life: Life) {
  life.alive = false;
  life.remains = life.souls;
  life.souls = 0;
}

function collect(world:World,life:Life,to:string) {
  if (!owns(world.balances, to)) return 'invalid_target';
  if (life.alive || !life.remains) return 'no_remains';
  world.balances[to] = add(world.balances[to]!, life.remains);
  life.remains = 0;
}

function registerEncounter(world:World) {
  const fight=present(world)!;
  if ([world.lives,world.balances,world.devices].some(owners=>owns(owners,fight.id))) return 'invalid_target';
  world.lives[fight.id]=createLife(fight.souls,null,{nightborn:true});
}

function encounterTurn(world:World,action:EncounterAction | Invocation) {
  const player=world.lives.player;
  if(!player) return 'invalid_target';
  const move=action.type==='encounter'?action.move:'invoke';
  if(['engage','skirt'].includes(move) && player.sanity && player.sanity.current<=pursuitLine) return 'panic';
  // 停表后不能调整库存。跨日先验证能承担撤离的一段，免得所有出口同时被日程卡住。
  if (move==='engage' && world.region && (world.region.ticks + 1) % ticksPerDay === 0) {
    const reason = spendTime(structuredClone(world),'search');
    if (reason) return reason;
  }
  const first=!present(world);
  const problem=resolveEncounter(world,action,world.region ? surroundings(world.region,'player').source : null);
  if(problem) return problem;
  const fight=present(world)!;
  if(first && registerEncounter(world)) return 'invalid_target';
  const foe=world.lives[fight.id]!;
  if(move==='claim') return collect(world,foe,'jug');
  if(fight.phase==='active' || fight.phase==='available' || (move==='invoke' && fight.phase==='withdrawn')) return;
  if(fight.phase==='won') die(foe);
  const reason=spendTime(world,fight.phase==='passed'?'walk':'search');
  if(reason) return reason;
  if(fight.phase==='lost' && player.alive) {
    die(player);
    if(world.pursuits) delete world.pursuits.player;
  }
}

export function returnToTown(world: World, escorted = false) {
  const region = world.region ?? initial();
  const path = roadHome(region);
  if (!path) return 'unknown';
  for (const to of path) {
    if (!world.lives.player?.alive) break;
    if (route(region.at, to)!.ticks) {
      const reason = spendTime(world, escorted ? 'escort' : 'walk', to);
      if (reason) return reason;
    } else arrive(world, to);
  }
}

function spendTime(world: World, activity: 'walk' | 'rest' | 'search' | 'help' | 'listen' | 'escort', destination?: SiteId,
  {memory=false,ticket}:{memory?:boolean;ticket?:TramAction}={}) {
  if (activity === 'help' && !helper(world,'comfort')) return 'alone';
  // 先判段首追杀。致命袭击不会让玩家先赶到目的地、花掉一份灯油或得到馈赠。
  for (const [id, age] of Object.entries(world.pursuits ?? {})) {
    const person = world.lives[id];
    if (age >= rescueTicks && person?.alive && person.sanity && person.sanity.current <= pursuitLine) {
      die(person);
      delete world.pursuits![id];
      if (world.reports) delete world.reports[id];
      if (id === 'player') return;
    }
  }
  if (ticket) punch(world,ticket);
  if (destination) arrive(world, destination);
  if (destination===keeper.home) ensureKeeper(world);
  const region = world.region ??= initial();
  if ((activity === 'help' || activity === 'escort') && !surroundings(region, 'player').lit) {
    const reason = region.fuel >= fuelPerTick ? switchLamp(world, true)
      : spend(world, { type: 'power', from: 'jug', deviceId: 'lamp', amount: 1 });
    if (reason && activity === 'help') return reason;
  }
  if (activity === 'help') world.call = { at: region.at, tick: region.ticks + 1 };
  else delete world.call;
  const reports: [string, ReturnType<typeof resolveSegment>][] = [];
  const pursuits: [string, number][] = [];
  const dawn = (region.ticks + 1) % ticksPerDay === 0;
  const request=activity==='listen' && world.lives.player?.alive ? listenAtArch(world,region.ticks+1) : null;
  for (const [id, life] of Object.entries(world.lives)) {
    if (!life.alive || !life.sanity || world.guests?.[id]?.removed) continue;
    const hunted = life.sanity.current <= pursuitLine;
    const age = world.pursuits && owns(world.pursuits, id) ? world.pursuits[id]! : 0;
    const here = surroundings(region,id,trail(world,id)?.at);
    const inParty = id!=='witness' && (world.guests?.[id] || id==='night' ? following(world,id) : true);
    const daily = dawn ? dailyFaith(life.faith) : 0;
    const { prayer, gift }=id==='player' && request ? request : {prayer:0,gift:0};
    const report = resolveSegment(life.sanity, { outside: !here.settled, lit: here.lit,
      resilient: life.resilient ?? false, faith: { daily, prayer, gift },
      rest: inParty ? activity === 'rest' || activity === 'help' : here.sky === 'night',
      danger: inParty && activity === 'search',memory:memory && id==='player' });
    life.sanity=report.next;
    if (report.next.current <= pursuitLine) pursuits.push([id, hunted ? age + 1 : 0]);
    reports.push([id, report]);
  }
  world.pursuits = Object.fromEntries(pursuits);
  world.reports = Object.fromEntries(reports);
  if(activity==='rest' && world.vigor && surroundings(region,'player').lit) world.vigor=maximum(world);
  if (world.lives.player) region.town??=townOf(world);
  rangeTick(world,{street:habitat(region,'street'),arch:habitat(region,'arch')});
  advance(region, 1);
  if (dawn) {
    const reason=dailyCost(world);
    if (reason) return reason;
  }
  dispatchFirst(world);
}

function dailyCost(world: World) {
  for (const cost of world.daily) {
    if (cost.type === 'eat' && !world.lives[cost.lifeId]!.alive) continue;
    const reason = spend(world, cost);
    if (reason) return reason;
  }
  world.day++;
  dawnAtInn(world);
}

function spend(world: World, action: Spending) {
  const { balances, lives } = world;
  const { from, amount } = action;
  if (!owns(balances, from)) return 'invalid_target';
  if (!validAmount(amount) || (amount === 0 && action.type !== 'eat')) {
    return 'invalid_amount';
  }
  if (balances[from]! < amount) return 'insufficient';

  switch (action.type) {
    case 'transfer': return transfer(world,action);
    case 'eat':
    case 'enhance':
      if (!owns(lives, action.lifeId) || !lives[action.lifeId]!.alive) return 'invalid_target';
      const life = lives[action.lifeId]!;
      const field = action.type === 'eat' ? 'nourishment' : 'enhancement';
      const before = field === 'enhancement' && action.lifeId === 'player' ? maximum(world) : null;
      life[field] = add(life[field], amount);
      if (before) grow(world,before);
      break;
    case 'power':
      if (!owns(world.devices, action.deviceId)) return 'invalid_target';
      world.devices[action.deviceId] = add(world.devices[action.deviceId]!, amount);
      if (action.deviceId === 'lamp') fuelLamp(world, amount);
      break;
    default:
      return 'invalid_action';
  }
  balances[from] = add(balances[from]!, -amount);
  world.consumed = add(world.consumed, amount);
}
