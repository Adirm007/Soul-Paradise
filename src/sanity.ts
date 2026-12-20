export type Sanity = { current: number; recoverableMax: number; baseMax: number };

export type Segment = {
  outside: boolean;
  lit: boolean;
  danger?: boolean;
  rest?: boolean;
  memory?: boolean;
  care?: boolean;
  resilient?: boolean;
  faith?: Partial<Record<'daily' | 'prayer' | 'gift' | 'miracle', number>>;
};

export const panicLine = 30;
export const pursuitLine = 15;
export const rescueTicks = 2;

export function condition(person?: { alive: boolean; sanity: Sanity | null }) {
  if (person && !person.alive) return 'fallen';
  if (!person?.sanity) return 'immune';
  const value = person.sanity.current;
  if (value <= pursuitLine) return 'hunted';
  if (value <= panicLine) return 'panic';
  return value <= panicLine + 6 ? 'uneasy' : 'steady';
}

export function resolveSegment(before: Sanity, context: Segment) {
  const { outside, lit, danger, rest, resilient, faith = {} } = context;
  const calm = rest && !danger;
  const cap = outside ? -(resilient ? 1 : 2) : calm ? 10 : 0;
  const recoverableMax = Math.min(before.baseMax, Math.max(0, before.recoverableMax + cap));
  const sources: Record<string, number> = {};
  if (outside) sources.eternal = -6;
  if (lit) sources.light = 4;
  else sources.dark = -6;
  if (calm) sources.rest = lit ? 6 : 5;
  if (calm && context.memory) sources.memory=2;
  if (calm && lit && context.care) sources.care=2;
  if (danger) sources.danger = -4;
  if (before.current <= panicLine) sources.panic = -2;
  return balance(before, recoverableMax, sources, faith);
}

// 施术等即时事件不推进日程、永夜暴露或持续惊恐，只登本次实际发生的代价。
export function resolveFaith(before: Sanity, costs: NonNullable<Segment['faith']>) {
  return balance(before, before.recoverableMax, {}, costs);
}

export const giftCosts={ small:2, medium:5, large:9 } as const;
export const miracleCosts={ small:2, medium:4, large:7 } as const;

type Lives={
  lives:Record<string,{alive:boolean;sanity:Sanity|null}>;
  reports?:Record<string,ReturnType<typeof resolveSegment>>;
  pursuits?:Record<string,number>;
};
export function chargeFaith(world:Lives, id:string, costs:NonNullable<Segment['faith']>) {
  const person=world.lives[id];
  if (!person?.alive || !person.sanity) return;
  const report=resolveFaith(person.sanity,costs);
  person.sanity=report.next;
  (world.reports??={})[id]=report;
  if (person.sanity.current<=pursuitLine) (world.pursuits??={})[id]??=0;
}

function balance(before: Sanity, recoverableMax: number, sources: Record<string, number>,
    faith: NonNullable<Segment['faith']>) {
  for (const [name, cost] of Object.entries(faith)) {
    if (!Number.isFinite(cost) || cost < 0) throw new RangeError('信仰消耗必须非负');
    if (cost) sources[name] = -cost;
  }
  const raw = Object.values(sources).reduce((total, delta) => total + delta, before.current);
  const current = Math.min(recoverableMax, Math.max(0, raw));
  if (current !== raw) sources.limit = current - raw;
  return {
    next: { ...before, current, recoverableMax },
    sources, capChange: recoverableMax - before.recoverableMax, delta: current - before.current,
  };
}
