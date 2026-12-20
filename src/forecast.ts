import { observe } from './region.ts';
import { restTotal, returnToTown, settle, type Action, type RestStep, type World } from './rules.ts';
import { engaged, present, type EncounterAction } from './encounter.ts';
import { kit, maximum, tideCost, vigorOf, type Invocation } from './abilities.ts';
import { dailyFaith, faithView, type Devotion, type PrayerAction, type Evidence, type ResponseAction } from './faith.ts';
import { budget, duty, households, lodgingOf, orders, projection, supplies, survey, townOf, type Lodging, type Order } from './settlement.ts';
import { receipt } from './ecology.ts';
import { helper } from './party.ts';

// 一次选择包含同行者与对手在下个停表点前的动作。只返回这一拍能看到的结果。
function nextBeat(world: World, action: EncounterAction | Invocation) {
  const copy = structuredClone(world);
  if (settle(copy, action)) return;
  const fight = present(copy)!;
  return {
    action, ...vigorOf(copy), health: fight.health, phase: fight.phase,
    ticks: copy.region!.ticks - world.region!.ticks, log: fight.log,
  };
}

function choices(world: World, reachable: number[]) {
  const options: (EncounterAction | Invocation)[] = [
    {type:'encounter',move:'pulse'}, {type:'encounter',move:'guard'},
    {type:'encounter',move:'chime'}, {type:'encounter',move:'call'}, {type:'encounter',move:'leave'},
  ];
  if (world.equipped) options.push({ type:'invoke', item:world.equipped });
  for (const cell of reachable) options.push({type:'encounter',move:'step',cell});
  const previews: Record<string, NonNullable<ReturnType<typeof nextBeat>>> = {};
  for (const action of options) {
    const preview = nextBeat(world, action);
    const key = action.type==='invoke' ? 'invoke' : action.move === 'step' ? 'step-' + action.cell : action.move;
    if (preview) previews[key] = preview;
  }
  return previews;
}

function outcome(world: World, source:World) {
  const scene = observe(world);
  const player = world.lives.player!;
  return {
    current: player.sanity?.current, recoverableMax: player.sanity?.recoverableMax,
    alive: player.alive, rescue: scene.threat?.left ?? null,
    place: scene.here.name, clock: scene.clock, ticks: (world.region?.ticks ?? 0) - (source.region?.ticks??0),
    remaining: scene.remaining, jug: world.balances.jug,
    vigor: vigorOf(world), max: maximum(world), lampGrace: scene.lampGrace,
  };
}

// 按原路走到聚落边界即止。每一步都经过同一个结算器，途中灯灭、日结和追杀均有效。
function home(source: World) {
  const copy = structuredClone(source);
  if(engaged(copy)) {
    const stop=settle(copy,{type:'encounter',move:'leave'});
    if(stop) return {reason:stop};
  }
  const reason = returnToTown(copy);
  if (reason) return { reason };
  return outcome(copy, source);
}

// 祷词正文不影响账目。占位文字仅用于副本试算，不写入历史，也不将他人的账目交给玩家。
function prayers(world:World,scene:ReturnType<typeof observe>) {
  const journal=faithView(world);
  function estimate(action:Devotion|PrayerAction|Evidence|ResponseAction) {
    const copy=structuredClone(world);
    const prior=copy.reports?.player;
    const reason=settle(copy,action);
    if (reason) return {reason};
    const player=copy.lives.player!;
    const report=copy.reports?.player;
    return {
      daily:dailyFaith(player.faith),current:player.sanity?.current,stamina:vigorOf(copy).stamina,
      jug:copy.balances.jug,sources:report!==prior ? report?.sources : {},
    };
  }
  const options:Record<string,ReturnType<typeof estimate>>={};
  if (scene.sentry) {
    if (!journal.deed) options.gate=estimate({type:'evidence',clue:'gate'});
    if (!world.prayers?.proofs.redbell) options.chime=estimate({type:'evidence',clue:'chime'});
  }
  if (scene.detail && scene.here.id==='camp' && !world.prayers?.proofs.harbor)
    options.knot=estimate({type:'evidence',clue:'knot'});
  for (const {id:to} of journal.voices) {
    options['more-'+to]=estimate({type:'devote',to,change:1});
    options['less-'+to]=estimate({type:'devote',to,change:-1});
    if (to==='listener') options.echo=estimate({type:'pray',rite:'echo'});
    if (to==='harbor') {
      options.veil=estimate({type:'pray',rite:'veil'});
      options.stare=estimate({type:'pray',rite:'stare'});
    }
    if (to==='redbell') {
      for (const offer of [true,false]) options[offer?'signal':'withhold']=estimate({type:'pray',rite:'signal',offer,words:'…'});
    }
  }
  if (journal.pending) {
    const {id}=journal.pending;
    for (const choice of ['press','lift','gift','blight','silent','decline'] as const)
      options[choice]=estimate({type:'respond',id,choice});
    for (const choice of ['ask','speak'] as const)
      options[choice]=estimate({type:'respond',id,choice,words:'…'});
  }
  return {...journal,options};
}

export function previewHousing(world:World,action:Lodging) {
  const copy=structuredClone(world);
  const reason=settle(copy,action)??null;
  const beds=reason?null:copy.region!.layouts.hall!.bedding!;
  return {action,reason,beds,stock:supplies(world),households,lodging:lodgingOf(world),reserve:townOf(world).reserve};
}

function council(world:World,scene:ReturnType<typeof observe>) {
  if (scene.here.id!=='kitchen' && scene.here.id!=='bridge') return null;
  const town=townOf(world);
  const squad=receipt(world).shipped-town.counted;
  function estimate(order:Order) {
    const plan=order==='outpost'?'keep':order;
    const copy=structuredClone(world);
    const reason=settle(copy,{type:'settlement',order})??null;
    return {reason,budget:budget(plan),next:projection(town,plan,squad)};
  }
  const options={} as Record<Order,ReturnType<typeof estimate>>;
  for (const order of orders) options[order]=estimate(order);
  const delegated=!!town.delegated;
  const handover=settle(structuredClone(world),{type:'delegate',on:!delegated})??null;
  return {plan:town.plan,reserve:town.reserve,last:town.last??null,sunrise:town.sunrise??null,
    checks:survey(world),stock:supplies(world),households,lodging:lodgingOf(world),shift:duty(world),delegated,handover,options};
}

// 两次都从同一刻开始。换灯只是供比较的候选动作，真正点灯与结算一日仍各自确认。
function overnight(world:World, scene:ReturnType<typeof observe>) {
  if (scene.here.id!=='kitchen' || !world.lives.player?.alive) return null;
  const day = world.day+1;
  const rest:RestStep[] = [];
  const copy = structuredClone(world);
  const reason = settle(copy,{type:'settleDay',day},rest);
  if (reason) return {reason};
  const action:Action = scene.remaining ? {type:'lamp',on:!scene.lampOn} :
    {type:'power',deviceId:'lamp',from:'jug',amount:1};
  const other = structuredClone(world);
  const blocked = settle(other,action) ?? settle(other,{type:'settleDay',day});
  const alternative = blocked ? {action,reason:blocked} : {action,after:outcome(other,world)};
  const points = rest.map(({clock,light,report})=>({clock,light,current:report.next.current,max:report.next.recoverableMax}));
  return {after:outcome(copy,world), report:restTotal(rest), points, alternative};
}

export function forecast(world: World) {
  const scene = observe(world);
  function tryAction(...actions: Action[]) {
    const copy = structuredClone(world);
    const previous = copy.reports?.player;
    for (const action of actions) {
      const reason = settle(copy, action);
      if (reason) return { reason };
      if (!copy.lives.player!.alive) break;
    }
    const after = outcome(copy, world);
    return { after, report: copy.reports?.player !== previous ? copy.reports?.player : null, home: home(copy) };
  }
  const search = { type: 'segment', activity: 'search' } as const;
  const phase=scene.encounter?.phase;
  const leave={type:'encounter',move:'leave'} as const;
  const items = Object.fromEntries(Object.entries(kit).map(([key,spec]) => {
    const item = key as keyof typeof kit;
    const reason = item === world.equipped ? null : settle(structuredClone(world), {type:'equip', item});
    return [item, { ...spec, cost:item==='tide' ? '理智 '+tideCost(world) : spec.cost, reason }];
  }));
  const encounter=phase==='available'||phase==='withdrawn' ? {
    engage:tryAction({type:'encounter',move:'engage'},leave),
    skirt:tryAction({type:'encounter',move:'skirt'}),
    choices: {} as ReturnType<typeof choices>,
  } : phase==='active'?{engage:tryAction(leave),skirt:null,choices:choices(world,scene.encounter!.reachable)}:null;
  const daily = world.daily.filter(cost => cost.from === 'jug' &&
    (cost.type !== 'eat' || world.lives[cost.lifeId]?.alive));
  const book = council(world, scene);
  const chest=scene.chest?.phase==='ready' ? {light:tryAction({type:'chest',at:scene.chest.at,move:'light'})} :
    scene.chest?.phase==='returned' ? {
    search:tryAction({type:'chest',at:scene.chest.at,move:'search'}),
    trace:tryAction({type:'chest',at:scene.chest.at,move:'trace'}),
    reflect:scene.chest.at==='room'?tryAction({type:'chest',at:scene.chest.at,move:'reflect'}):null,
  } : null;
  const from=scene.here.id;
  const tram=scene.tram && (from==='camp' || from==='cable') ? {
    ride:tryAction({type:'tram',move:'ride',from}),
    send:from==='cable'?tryAction({type:'tram',move:'send',from}):null,
  } : null;
  const stage=scene.shade?.phase;
  const move=scene.here.id==='camp'?
    (stage==='offer'?'start':stage==='carry'?'cancel':stage==='ready'?'sign':null):
    scene.here.id==='well' && stage==='carry'?'deliver':null;
  const shade=move?{move,reason:settle(structuredClone(world),{type:'shade',move})}:null;
  // 回忆哪一段往事由旅人决定。所有通用休整的收益相同，只试算一段。
  const memory=Object.values(world.bonds??{}).find(b=>b.unlocked.includes('rest'));
  function mail(move:'send'|'take'|'install'|'chime') {
    const copy = structuredClone(world);
    const reason=settle(copy,move==='send'?{type:'mail',move,words:'…'}:{type:'mail',move});
    if (reason) return {reason};
    const current=copy.lives.player?.sanity?.current??0;
    return {current,cost:(world.lives.player?.sanity?.current??0)-current};
  }
  return {
    overnight: overnight(world,scene),
    encounter,
    chest,
    shade,
    tram,
    support:{help:helper(world,'comfort'),escort:helper(world,'guide')},
    mail:scene.mail ? {send:mail('send'),take:mail('take'),install:mail('install'),chime:mail('chime')} : null,
    council:book,
    journey: {
      checks: book?.checks ?? survey(world), lodging: book?.lodging ?? lodgingOf(world),
      reserve: daily.reduce((sum, cost) => sum + cost.amount, 0),
    },
    faith:prayers(world,scene),
    gear:{ max:maximum(world), vigor:vigorOf(world), equipped:world.equipped ?? null, items,
      bell:world.region?.bell ?? 'ready',
      remove:world.equipped ? settle(structuredClone(world),{type:'equip',item:null}) : null,
      growth:tryAction({type:'enhance',from:'jug',lifeId:'player',amount:1}),
      invoke:world.equipped ? tryAction({type:'invoke',item:world.equipped}) : null },
    home: home(world),
    routes: Object.fromEntries(scene.exits.map(exit => [exit.id, tryAction({ type: 'travel', to: exit.id })])),
    activities: {
      rest: tryAction({ type: 'segment', activity: 'rest' }),
      memory:memory?tryAction({type:'segment',activity:'rest',memory:memory.id}):null,
      search: tryAction(search),
      help: tryAction({ type: 'segment', activity: 'help' }),
      escort: scene.here.settled ? null : tryAction({ type: 'escort' }),
      listen: scene.here.id === 'street' ? tryAction({ type: 'travel', to: 'arch', prayer: 'listener' }) : null,
    },
    outing: scene.here.id === 'bridge' ? tryAction({ type: 'travel', to: 'street' }, search) : null,
    meals: daily.reduce((sum, cost) => sum + (cost.type === 'eat' ? cost.amount : 0), 0),
  };
}
