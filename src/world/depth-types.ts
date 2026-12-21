// ============================================================================
// Soul Paradise · E2 玩法深度拓展公共类型契约（由总管 M 按 E2 §9.1/§9.7 落盘）
// E3 / E4 / E5 只 import 本文件与 contracts.ts，严禁横向互相 import。
// ============================================================================
import type { EntityId, CityId, PropertyId, Hook, V2State, WorldRegistry, Tick, Li } from './contracts.ts';
import type { DomainResolve, MenuEntry } from './narrative-sync.ts';

export type ActorId = string; // 'pc' 或 company 成员 id

/** J1 从各领域 hooks、动作和时钟中提炼的事实，E3–E5 只通过 observe() 读取，彼此不直接调用。 */
export type DepthSignal =
  | { k: 'xp'; actor: ActorId; skill: string; base: number; src: string }
  | { k: 'strike' | 'shot'; actor: ActorId; weapon?: EntityId; uid?: string; target: string; damage: number }
  | { k: 'kill'; actor: ActorId; monster: EntityId; foe: string; initial: boolean; anomalies: string[]; zone: string; tier: number }
  | { k: 'cast'; actor: ActorId; spell: EntityId; tier: number }
  | { k: 'round'; actors: ActorId[]; holders: Record<ActorId, string[]> }
  | { k: 'slept'; actors: ActorId[]; quality: number; civic: boolean; at: Tick; cook?: ActorId }
  | { k: 'ate'; actor: ActorId; item: EntityId; category?: string; q?: number }
  | { k: 'job' | 'study' | 'trade' | 'perform' | 'plant' | 'unplant' | 'gather' | 'craft';
      actor: ActorId; skill?: string; amount?: number; meta?: Record<string, unknown> }
  | { k: 'trap'; actor: ActorId; trap: string; how: 'defuse' | 'trigger'; origin: 'native' | 'pc'; difficulty: number; zone: string }
  | { k: 'zone'; from: string; to: string }
  | { k: 'deliver'; item: EntityId; uid?: string; to: EntityId; city: CityId }
  | { k: 'exposure'; ticks: number; darkAge: number; lamp: 'lit' | 'dark' | 'anchored'; deepened: boolean }
  | { k: 'corrode'; amount: number }
  | { k: 'crime'; city: CityId; kind: 'theft' | 'assault' | 'kill' | 'monitor'; seen: boolean }
  | { k: 'day'; day: number; tick: Tick }
  | { k: 'delve_clear'; delve: EntityId; darkAge: number }
  | { k: 'income'; property: PropertyId; li: Li; source: string };

export interface DepthCtx { rev: number; tick: Tick; seed: string; city: CityId | null; confirmed?: boolean }

export interface DepthPreview {
  ok: boolean;                     // 现在能否执行
  needs: { what: string; have: number | string; want: number | string; gate: GateId }[]; // 不满足项与差额
  cost: { li?: Li; coins?: Record<string, number>; items?: Record<EntityId, number>; ticks?: number; stamina?: number; sanity?: number };
  chance?: number;                 // 0–1，必成则省略
  gain: string[];                  // 预计收益，如 "火候 64%→79%"
  next?: string;                   // 下一节点，如 "已达标，下一次升级时领悟【读招 II】"
  tier: 1 | 2;
}

/** 第 10 章白名单编号，代码中每一处拒绝都必须带一个。 */
export type GateId = 'G1' | 'G2' | 'G3' | 'G4' | 'G5' | 'G6' | 'G7' | 'G8' | 'G9';

export interface DepthModule<Slice = unknown> {
  key: string;                                     // v2 子树键：growth|forge|cookery|nightmark|delve|commissions|arena|gathering|husbandry|enterprise|standing|retinue
  ops: readonly string[];
  accepts?: (op: { op: string; [k: string]: unknown }) => boolean;
  empty(): Slice;
  read(v2: V2State): Slice;                        // 懒初始化：缺字段补默认，不修改入参
  resolve: DomainResolve;                          // 只写 9.4 规定的字段
  preview(v2: V2State, reg: WorldRegistry, op: { op: string; [k: string]: unknown }, ctx: DepthCtx): DepthPreview;
  observe(v2: V2State, reg: WorldRegistry, signals: DepthSignal[], ctx: DepthCtx): { state: V2State; hooks: Hook[]; emit?: DepthSignal[]; loot?: LootSpec[] };
  advance(v2: V2State, reg: WorldRegistry, tick: Tick, seed: string, events: Hook[]): V2State;
  project(v2: V2State, reg: WorldRegistry): DepthProjection;
  menu(v2: V2State, reg: WorldRegistry): MenuEntry[];
  register(reg: WorldRegistry): WorldRegistry;     // 合并本包 content/depth/*.json 与物品定义
  mods?(v2: V2State, reg: WorldRegistry, actor: ActorId): Record<string, number>; // 并入 traits()
}

/** E4 产出、J1 交给 E3/E5 实体化的战利品描述（避免 E4 直接依赖 E3）。 */
export type LootSpec =
  | { kind: 'gear'; score: number; slot?: 'weapon' | 'armor' | 'ammo'; biome?: string; darkAge: number; taintChance?: number }
  | { kind: 'item'; id: EntityId; n: number; q?: number; darkAge?: number }
  | { kind: 'fragment'; family?: string; power: number }
  | { kind: 'ingot'; material: string; n: number };

export interface GearInstance {
  uid: string; base: EntityId; slot: 'weapon' | 'armor' | 'ammo';
  material: string; quality: 'crude' | 'common' | 'fine' | 'master' | 'named' | 'relicform' | string;
  temper: number; seal: 'blessed' | 'plain' | 'tainted';
  affixes: { id: string; power: number; known: boolean }[];
  insight: number; wear: number; holder: ActorId | null; name?: string;
  known: { material: boolean; quality: boolean };
  origin: { kind: 'shop' | 'loot' | 'craft' | 'reward' | 'legacy'; darkAge?: number; bought?: boolean };
}

export interface FloorPlan {
  delve: EntityId; floor: number; seed: string; biome: string; darkAge: number;
  rooms: { id: string; kind: 'hall' | 'room' | 'deadend' | 'boss' | 'cache' | 'stair'; links: string[]; tags: string[] }[];
  stairs: { down?: string; up?: string };
  foes: { id: string; monster: EntityId; room: string; initial: true; anomalies: string[]; hpMul: number }[];
  nodes: { id: string; kind: string; room: string; uses: number }[];
  traps: { id: string; trap: string; room: string; difficulty: number; deep: boolean; origin: 'native' }[];
  chests: { id: string; room: string; loot: LootSpec[] }[];
  law?: string; anchored: boolean;
}

export interface TacticRule { when: TacticCond[]; do: TacticAct; weight?: number }
export type TacticCond =
  | { self: 'hp' | 'stamina'; lt: number } | { ally: ActorId | 'any'; hpLt: number }
  | { pcBand: string[] } | { foeDist: 'ge' | 'le'; n: number } | { ammo: 0 } | { lampOilLt: number }
  | { foeTag: string } | { foeCount: number } | { always: true };
export type TacticAct =
  | { act: 'attack' | 'shoot'; pick: 'nearest' | 'weakest' | 'strongest' | `tag:${string}` }
  | { act: 'reload' | 'raise_lamp' | 'retreat' | 'hold' }
  | { act: 'guard' | 'protect' | 'bandage' | 'call_name' | 'feed_hot' | 'throw_vial'; target: ActorId | 'self' | 'pc' };

export interface DepthProjection {
  pc?: Record<string, unknown>;        // 并入 stat_data.pc（9.5）
  pack?: Record<string, unknown>;
  time?: Record<string, unknown>;
  depth?: Record<string, unknown>;     // 并入 stat_data.depth[key]
}

// +修订（E2 玩法拓展）：9.7 注册表深度目录（全部为 Map<EntityId, Def>，开放扩展）
export interface DepthCatalog {
  attrs: Map<EntityId, Record<string, unknown>>;
  raceAttrs: Map<EntityId, Record<string, unknown>>;
  xpTable: Map<EntityId, Record<string, unknown>>;
  skillGroups: Map<EntityId, Record<string, unknown>>;
  almanacGroups: Map<EntityId, Record<string, unknown>>;
  trainers: Map<EntityId, Record<string, unknown>>;
  feats: Map<EntityId, Record<string, unknown>>;
  remnantSkills: Map<EntityId, Record<string, unknown>>;
  qualities: Map<EntityId, Record<string, unknown>>;
  materials: Map<EntityId, Record<string, unknown>>;
  affixes: Map<EntityId, Record<string, unknown>>;
  relicAffixes: Map<EntityId, Record<string, unknown>>;
  forgeSites: Map<EntityId, Record<string, unknown>>;
  recipes: Map<EntityId, Record<string, unknown>>;
  nightmarks: Map<EntityId, Record<string, unknown>>;
  biomes: Map<EntityId, Record<string, unknown>>;
  traps: Map<EntityId, Record<string, unknown>>;
  laws: Map<EntityId, Record<string, unknown>>;
  cityEvents: Map<EntityId, Record<string, unknown>>;
  landmarks: Map<EntityId, Record<string, unknown>>;
  anomalies: Map<EntityId, Record<string, unknown>>;
  commissionFamilies: Map<EntityId, Record<string, unknown>>;
  arenaMilestones: Map<EntityId, Record<string, unknown>>;
  gatherYields: Map<EntityId, Record<string, unknown>>;
  reviveTable: Map<EntityId, Record<string, unknown>>;
  crops: Map<EntityId, Record<string, unknown>>;
  livestock: Map<EntityId, Record<string, unknown>>;
  specialties: Map<EntityId, Record<string, unknown>>;
  keeperFeats: Map<EntityId, Record<string, unknown>>;
  workshopRecipes: Map<EntityId, Record<string, unknown>>;
  tacticPresets: Map<EntityId, Record<string, unknown>>;
  [bucket: string]: Map<EntityId, Record<string, unknown>>;
}

export interface DepthPackData {
  [bucket: string]: readonly ({ id: EntityId; [k: string]: unknown })[] | Record<string, Record<string, unknown>> | undefined;
}
