// ============================================================================
// Soul Paradise · V2 共享契约与数据驱动注册表（由总管 M 按 A1 总纲与 #9 补充锁定）
//
// 铁律：
// 1. 本文件为全项目只读共享契约，S1/S2/S3/S4/L1/J1 仅 import，不得随意破坏签名。
// 2. 所有世界实体 ID（城市、国家、地区、种族、支脉、神祇、组织、武装分类、建筑分类、
//    设施分类、交通分类、天空光照、赌局分类、表情等）均采用开放 string 别名，
//    严禁在类型、规则代码、UI 或 EJS 中写死具体实体数量或硬编码某个 ID 的特例分支。
// 3. 任何特例规则（如某神无性格浸染、某神豁免多神、某族不能信某神、某城切换叙事语感、
//    某城悬赏某族、某城正午光柱/无源白昼/15点气灯等）全部声明在数据结构中，由通用规则引擎解释。
// 4. 后续扩展（例如八城扩为九城/八国九国、新增神祇/种族/组织/设施/课程/赌局）
//    只需追加 JSON 数据包与可选模型清单，通过 ContentExtensionPack 合并进 WorldRegistry，
//    无需修改引擎核心代码。
// ============================================================================

import type { DepthCatalog, DepthPackData } from './depth-types.ts'; // +修订（E2 玩法拓展）

// ===== 基础开放类型 =====
export type EntityId = string;
export type NationId = string;
export type RegionId = string;
export type CityId = string;
export type SettlementId = string;
export type DistrictId = string;
export type BuildingId = string;
export type RoomId = string;
export type PropertyId = string;
export type RaceId = string;
export type LineageId = string;
export type DeityId = string;
export type OrgId = string;
export type WeaponClass = string;
export type WoundKind = string;
export type Phenomenon = string;
export type CastTechnique = string;
export type LineKind = string;
export type BuildingKind = string;
export type FacilityKind = string;
export type CasinoGameKind = string;
export type SkyLight = string;
export type LightLevel = 'bright' | 'dim' | 'dark' | 'pitch';
export type Expression = string;
export type BodyPart = 'head' | 'torso' | 'left_arm' | 'right_arm' | 'left_leg' | 'right_leg';
export type SanityBand = 'steady' | 'shaken' | 'danger' | 'breaking' | 'nightmare';

/** 厘：1 封盏 = 100 厘，一律以整数存储，杜绝浮点误差。 */
export type Li = number;
export const LI_PER_ZHAN: Li = 100;

/** 绝对段号：每段 30 分钟，每天 48 段。 */
export type Tick = number;
export const TICKS_PER_DAY = 48;

/** 指向世界书（默认 tavern/world/夜历四百年-世界书.json）的条目索引。 */
export interface LoreRef {
  uid: number;
  book?: string;
}

/** 常用标准表情集合（开放可扩展，缺图时前端回退 neutral）。 */
export const STANDARD_EXPRESSIONS = [
  'neutral', 'smile', 'laugh', 'worry', 'anger', 'fear', 'sad', 'pain',
] as const;

export const ID_PATTERN = /^[a-z][a-z0-9_]*(\.[a-z0-9_]+)*$/;
export function isValidId(id: string): boolean {
  return typeof id === 'string' && ID_PATTERN.test(id) && !Object.hasOwn(Object.prototype, id);
}

// ===== 通用数据驱动规则与叙事风格 =====
export interface NarrativeStyleProfile {
  id: string;
  name: string;
  /** 注入 EJS / 独立提示词的文风指令。 */
  tonePrompt: string;
  /** 优先选用的词汇意象或称谓习惯。 */
  glossary?: string[];
  /** 需要同时拉取的额外世界书 uid。 */
  extraLoreUids?: number[];
}

export interface CityRuleDef {
  id: string;
  name: string;
  /** 如 'noon_beam' | 'lighting_schedule' | 'boundary_contrast' | 'bounty' | 'heating_ration' | 'taboo' | 'toll' | 'ash_visibility' | 'custom' */
  kind: string;
  trigger: string;
  params: Record<string, unknown>;
  effect: string;
  lore?: LoreRef;
}

export interface LocalCurrencyDef {
  id: string;
  name: string;
  /** 允许流通的城市、国家或地区 ID；越界失效。 */
  validIn: EntityId[];
  /** 1 枚本地币折合多少厘封盏（参考基准，受行情浮动）。 */
  baseLiRate: Li;
}

// ===== 国家与大区（面向八城→八国/九国无痛扩展）=====
export interface NationDef {
  id: NationId;
  name: string;
  shortName?: string;
  summary: string;
  capitalCityId?: CityId;
  cityIds: CityId[];
  regionIds?: RegionId[];
  currencyId?: string;
  narrativeStyle?: NarrativeStyleProfile;
  laws?: CityRuleDef[];
  diplomacy?: Record<NationId, number>;
  lore?: LoreRef[];
  tags?: string[];
  retired?: boolean;
}

export interface RegionDef {
  id: RegionId;
  name: string;
  nationId?: NationId;
  climateId: string;
  ground: string;
  dangerTier: 1 | 2 | 3 | 4;
  monsterPool: EntityId[];
  nightKingPool?: EntityId[];
  nearestCityId?: CityId;
  stems: string[];
  detail: string;
  lore?: LoreRef[];
  tags?: string[];
  retired?: boolean;
}

// ===== 世界书映射（S1，确保 89/89 及未来新条目全覆盖）=====
export interface LoreMappingEntry {
  uid: number;
  title?: string;
  targets: EntityId[];
  category?: string;
}

// ===== 种族（S1）=====
export interface RaceLineageDef {
  id: LineageId;
  name: string;
  mods: Record<string, number | boolean | string>;
  socialTags?: string[];
  description: string;
}

export interface Race {
  id: RaceId;
  name: string;
  lore: LoreRef;
  /** 支脉列表（如兽人九支脉，可按需扩展）。 */
  lineages?: RaceLineageDef[];
  /** 供能方式：meals=日常餐饮，soul_charge=每日上弦，blood_or_meals=鲜血榨魂或进食。 */
  diet?: 'meals' | 'soul_charge' | 'blood_or_meals' | string;
  /** 禁止信仰的神祇 ID（数据驱动，不写死种族/神祇分支）。 */
  forbiddenDeities?: DeityId[];
  mods: {
    hp?: number;
    stamina?: number;
    sanityBase?: number;
    soulAbsorb?: number;
    darkSight?: number;
    hearing?: number;
    coldResist?: number;
    heatResist?: number;
    sorceryDrain?: number;
    divineShock?: number;
    sunBurn?: number;
    bloodFeed?: boolean;
    noMeal?: boolean;
    frenzyDamageMul?: number;
    repGainMul?: number;
    jobStartRankBonus?: number;
    [key: string]: number | boolean | undefined;
  };
  social: {
    cityAttitude: Partial<Record<CityId, number>>;
    orgAttitude: Partial<Record<OrgId, number>>;
    /** 城市/组织对本族的特殊悬赏或身份待遇（数据驱动）。 */
    bounties?: { cityId?: CityId; orgId?: OrgId; reason: string; rewardLi: Li; crisisId?: EntityId }[];
  };
  /** 机制特性 ID 列表，由规则表解释。 */
  traits: string[];
  tags?: string[];
  retired?: boolean;
}

// ===== 武装、弹药、护具与生活物资（S1）=====
export interface FirearmSpec {
  capacity: number;
  /** 每装填 1 发消耗的段数（可为小数，如 0.34，战斗中折算为动作回合）。 */
  reloadTicksPerRound: number;
  ammo: EntityId[];
  misfire: { base: number; rain: number; fog: number; damp: number };
}

export interface Weapon {
  id: EntityId;
  name: string;
  cls: WeaponClass;
  price: [Li, Li];
  city?: CityId[];
  hands: 1 | 2;
  reach: 0 | 1 | 2 | 3;
  damage: [number, number];
  wound: WoundKind[];
  /** 0 无声 … 4 数里外引怪。 */
  noise: 0 | 1 | 2 | 3 | 4;
  firearm?: FirearmSpec;
  traits: string[];
  mountedOnly?: boolean;
  lore?: LoreRef;
  retired?: boolean;
}

export interface AmmoDef {
  id: EntityId;
  name: string;
  price: [Li, Li];
  damageBonus?: number;
  misfireDelta?: number;
  dampSensitive?: boolean;
  dryable?: boolean;
  traits: string[];
  lore?: LoreRef;
  retired?: boolean;
}

export interface ArmorDef {
  id: EntityId;
  name: string;
  price: [Li, Li];
  city?: CityId[];
  guard: number;
  coldResist?: number;
  heatResist?: number;
  enablesCastTechnique?: CastTechnique[];
  traits: string[];
  lore?: LoreRef;
  retired?: boolean;
}

export interface ItemDef {
  id: EntityId;
  name: string;
  alias?: string;
  category: string;
  price: [Li, Li];
  city?: CityId[];
  charges?: number;
  stackable?: boolean;
  effects: { op: string; value?: number; params?: Record<string, unknown> }[];
  tags: string[];
  description: string;
  lore?: LoreRef;
  retired?: boolean;
}

export interface Wound {
  id?: string;
  part: BodyPart;
  kind: WoundKind;
  grade: 1 | 2 | 3 | 4;
  bleeding: boolean;
  treated: boolean;
}

// ===== 黑暗观测魔法（S1）：三条铁律引擎强制 =====
export interface SpellTier {
  power: number;
  sanity: number;
  range: number;
  /** 违背常理程度 0–5，放大理智损耗。 */
  anomaly: number;
}

export interface Spell {
  id: EntityId;
  name: string;
  phenomenon: Phenomenon;
  tiers: SpellTier[];
  /** 铁律一：施法点必须在暗处且无人观测。 */
  needs: { maxLight: LightLevel; unobserved: true };
  /** 铁律二：活聚落内效力倍率，必须 <= 0.4。 */
  civicMul: number;
  backfire: EntityId[];
  effectId: string;
  description: string;
  lore?: LoreRef;
  retired?: boolean;
}

export interface SpellBackfireDef {
  id: EntityId;
  name: string;
  severity: 1 | 2 | 3 | 4;
  effectId: string;
  description: string;
}

// ===== 神祇与信仰（S2）：数据驱动，不写死神数量与特例 =====
export interface DivineArt {
  id: EntityId;
  name: string;
  minDepth: 1 | 2 | 3 | 4 | 5;
  sanity: number;
  passive?: boolean;
  effectId: string;
  effect: string;
  manifest: string;
}

export interface DeityAlias {
  id: EntityId;
  name: string;
  city?: CityId;
  nation?: NationId;
  region?: RegionId;
}

export interface DeityImprint {
  depth: 1 | 2 | 3 | 4 | 5;
  text: string;
  mechanicId: string;
  mechanic: string;
  mods?: Record<string, number | boolean | string>;
}

export interface Deity {
  id: DeityId;
  name: string;
  lore: LoreRef;
  tier: 'true' | 'secret' | string;
  truth: 'true_god' | 'night_king' | 'ascended_human' | 'unknown' | string;
  /** 同神异名暗线组 ID（供深层真相机制使用，不硬编码）。 */
  truthGroupId?: string;
  aliases: DeityAlias[];
  /** 性格浸染模式：none=无性格浸染（如白日），gradual=逐级浸染，passive=仅赐被动。 */
  imprintMode?: 'none' | 'gradual' | 'passive';
  /** 在暗处/城外每级深度的理智损耗倍率增量（如白日 0.2）。 */
  darknessPenaltyPerDepth?: number;
  /** 禁止信仰的种族（与 Race.forbiddenDeities 双向生效）。 */
  forbiddenRaces?: RaceId[];
  /** 需要特殊印记才会回应（如读者 readerMark），缺省为全员可祈告。 */
  requiresMark?: string;
  imprint: DeityImprint[];
  arts: DivineArt[];
  /** 四种独立理智代价：祈祷、每日维持、受赐、施展神术。 */
  costs: { pray: number; maintainPerDay: number; receive: number; art: number };
  /** 是否触发多神排斥反噬（false 表示豁免多神禁忌，如读者）。 */
  jealous: boolean;
  reveal: string;
  retired?: boolean;
}

export interface RelicHostedArt {
  relic: EntityId;
  art: EntityId;
  deity: DeityId;
  condition: string;
}

export interface SecretChain {
  id: EntityId;
  kind: 'deity_identity' | 'eternal_night_hypothesis' | string;
  title: string;
  clues: { id: EntityId; cityId: CityId; buildingId?: BuildingId; summary: string; lore?: LoreRef }[];
  revelation: string;
}

// ===== 遗物（S1）=====
export interface Relic {
  id: EntityId;
  name: string;
  lore?: LoreRef;
  rule: string;
  limit: string;
  cost: string;
  reset: 'dawn_local' | 'dawn_last_bell' | 'never' | 'per_use' | string;
  usesPerDay: number;
  mechanic: string;
  value: [Li, Li];
  fakeChance: number;
  hostedArt?: RelicHostedArt;
  generated?: boolean;
  retired?: boolean;
}

export interface MinorRelicTemplate {
  id: EntityId;
  origin: 'world_distortion' | 'divine_drop' | 'night_king_remnant' | string;
  kind: 'rule' | 'cost';
  mechanicId: string;
  text: string;
  params?: Record<string, unknown>;
}

// ===== 怪物与夜王（S1）=====
export type MonsterSense = 'sight' | 'sound' | 'vibration' | 'light' | 'voice' | 'smell' | string;

export interface MonsterMove {
  id: EntityId;
  name?: string;
  tell: string;
  shape: string;
  power: number;
  wound?: WoundKind;
  effect?: string;
}

export interface Monster {
  id: EntityId;
  name: string;
  lore: LoreRef;
  habitat: string[];
  tier: 1 | 2 | 3 | 4;
  hp: number;
  speed: number;
  souls: [Li, Li];
  senses: MonsterSense[];
  moves: MonsterMove[];
  signature: string;
  weak: string[];
  anomalyChance: number;
  art?: string;
  personalOnly?: boolean;
  retired?: boolean;
}

export interface NightKing {
  id: EntityId;
  name: string;
  lore?: LoreRef;
  domain: string;
  omens: string[];
  law: string;
  lawId?: string;
  retreat: string;
  persistent: true;
  killable: false;
  retired?: boolean;
}

// ===== 组织（S2）=====
export interface OrgRank {
  id: EntityId;
  name: string;
  rep: number;
  perks: string[];
  priceDiscount?: number;
}

export interface Org {
  id: OrgId;
  name: string;
  lore: LoreRef;
  seats: Partial<Record<CityId, BuildingId[]>>;
  subfactions?: { id: EntityId; name: string; summary: string }[];
  cityStyles?: Partial<Record<CityId, string>>;
  ranks: OrgRank[];
  jobs: EntityId[];
  chains: EntityId[];
  rivals: Partial<Record<OrgId, number>>;
  retired?: boolean;
}

// ===== 交通、航线与报业（S2）=====
export interface LineStop {
  place: CityId | SettlementId | string;
  at: BuildingId | string;
}

export interface Line {
  id: EntityId;
  kind: LineKind;
  name: string;
  stops: LineStop[];
  schedule: { departLocal: string; everyDays: number }[];
  fare: [Li, Li];
  hours: number;
  risk: number;
  disrupt: string[];
  lit: boolean;
  operator: OrgId | string;
  encounterPool?: EntityId[];
  retired?: boolean;
}

export interface Press {
  id: EntityId;
  name: string;
  city: CityId;
  nation?: NationId;
  canon: boolean;
  sections: string[];
  templates: { id: EntityId; section: string; pattern: string; triggers: string[] }[] | number;
  retired?: boolean;
}

// ===== 危机（S2）=====
export interface Crisis {
  id: EntityId;
  city: CityId;
  nation?: NationId;
  lore?: LoreRef;
  title?: string;
  stages: { id: EntityId; text: string; trigger: string; ticksToAdvance?: number }[];
  branches: { id: EntityId; when: string; outcome: string; effects: string[] }[];
  news: string[];
  retired?: boolean;
}

// ===== 城市蓝图（S4）与 3D 模型挂点（C1–C4）=====
export interface District {
  id: DistrictId;
  name: string;
  level: number;
  role: string;
  adj: DistrictId[];
  civic: boolean;
  model: true;
  /** 可选兼容字段；主城由实测可走面积计算，不再写死。 */
  screens?: number;
  /** 城市与区段地形类型（驱动非同构地势）。 */
  terrainProfile?: string;
  /** 街网与铺装形态（避免八城共用同一平面模板）。 */
  streetLayout?: string;
  pavingStyle?: string;
  /** 层间垂直接口（梯、绞盘、升降井、缆车）。 */
  verticalLinks?: { to: DistrictId; kind: 'stairs' | 'ramp' | 'winch' | 'lift' | 'cable' | 'tram' | string; tollLi?: Li }[];
  /** 是否允许暗处施法或处于光照特殊区。 */
  ambientLight?: LightLevel;
}

export interface Building {
  id: BuildingId;
  name: string;
  kind: BuildingKind;
  kinds2?: BuildingKind[];
  district: DistrictId;
  model: true;
  interior: 'full' | 'shell' | 'none';
  /** interior='full' 时至少包含 `<buildingId>.i.main`；shell 可省略或写 `i.main`。 */
  rooms?: RoomId[];
  /** shell 内景建议映射的 P1/底座壳套件 ID（如 'shellShop'）。 */
  shellKit?: string;
  /** 若有独立子挂点（如铁闸城门四向、九桥桥体、电车轨道与车体）。 */
  subHooks?: string[];
  facilities: FacilityKind[];
  owner?: OrgId | string;
  open?: [string, string];
  lore?: LoreRef;
  retired?: boolean;
}

export interface Property {
  id: PropertyId;
  name: string;
  city?: CityId;
  district: DistrictId;
  tier: 1 | 2 | 3 | 4 | 5;
  tenure: ('rent' | 'buy')[];
  rent?: { per: 'night' | 'week' | 'season'; li: [Li, Li] };
  price?: [Li, Li];
  maintenancePerSeason?: Li;
  taxPerSeason?: Li;
  rooms: RoomId[];
  modSlots: number;
  model: true;
  restriction?: string;
  riskTags?: string[];
  retired?: boolean;
}

export interface CityBlueprint {
  id: CityId;
  name: string;
  alias: string;
  nationId?: NationId;
  regionId?: RegionId;
  lore: LoreRef[];
  clockOffsetMin: number;
  sky: {
    dawn: string;
    dusk: string;
    dayLight?: SkyLight;
    special?: string;
    noonWindow?: [string, string];
    lightsOnAt?: string;
  };
  lightingPreset?: string;
  /** 面向玩家的开局单句简介（不含写给模型的风格指令）。 */
  greeting?: string;
  /** 城市基础地形与铺装特征。 */
  terrainProfile?: string;
  pavingStyle?: string;
  narrativeStyle?: NarrativeStyleProfile;
  localCurrency?: LocalCurrencyDef;
  priceIndex?: number;
  climate: string;
  levels: number;
  districts: District[];
  buildings: Building[];
  properties: Property[];
  gates: { id: EntityId; to: 'wild' | 'line' | 'sea' | string; building?: BuildingId; district?: DistrictId }[];
  population: { named: number; races: Partial<Record<RaceId, number>> };
  cityRules?: CityRuleDef[];
  assetManifestPath?: string;
  retired?: boolean;
}

// ===== 模拟人生级生活系统（S3）=====
export interface Course {
  id: EntityId;
  school: BuildingId;
  city?: CityId;
  name: string;
  sessions: number;
  sessionTicks: number;
  fee: Li;
  prereq: EntityId[];
  exam: { kind: 'written' | 'practical' | 'oral' | 'field' | string; check: string; pass: number };
  grants: { license?: EntityId; skill?: [string, number]; ability?: EntityId; dialogue?: EntityId; job?: EntityId }[];
  retired?: boolean;
}

export interface CasinoGame {
  id: EntityId;
  venue: BuildingId;
  city?: CityId;
  name: string;
  kind: CasinoGameKind;
  minBet: Li;
  maxBet: Li;
  houseEdge: number;
  rules: string;
  cheat: { detect: number; penalty: string };
  allowThroatPact?: boolean;
  retired?: boolean;
}

export interface HomeMod {
  id: EntityId;
  name: string;
  cost: Li;
  ticks: number;
  slots: number;
  effect: {
    restSanity?: number;
    capRepair?: number;
    storage?: number;
    security?: number;
    income?: Li;
    darkroom?: boolean;
    altar?: DeityId;
    workshop?: string;
    keepLit?: boolean;
    warding?: boolean;
    dampProof?: boolean;
    vault?: boolean;
    [key: string]: unknown;
  };
  retired?: boolean;
}

export interface FacilityServiceDef {
  id: EntityId;
  kind: FacilityKind;
  name: string;
  price: [Li, Li];
  ticks: number;
  handlerId: string;
  description: string;
  riskTags?: string[];
  retired?: boolean;
}

export interface Job {
  id: EntityId;
  name: string;
  city?: CityId[];
  org?: OrgId;
  outdoor?: boolean;
  requiresNotaryContract?: boolean;
  wage: [Li, Li];
  per: 'shift' | 'day' | 'trip' | string;
  shiftTicks: number;
  risk: number;
  needs?: EntityId[];
  ranks: string[];
  retired?: boolean;
}

// ===== 中小聚落生成模板（S4）=====
export interface SettlementTemplate {
  id: EntityId;
  cultureCityId?: CityId;
  nationId?: NationId;
  name: string;
  streetLayouts: string[];
  buildingPrototypes: EntityId[];
  raceWeights: Partial<Record<RaceId, number>>;
  deityPool: DeityId[];
  currencyId?: string;
  priceIndexRange: [number, number];
}

// ===== 正文双向联动协议（L1 / J1）=====
export type Tier = 0 | 1 | 2;
export type WorldOp = { op: string; [k: string]: unknown };

export interface Verdict {
  op: string;
  ok: boolean;
  why?: string;
  rev: number;
  tier?: Tier;
}

export interface Hook {
  id: EntityId;
  kind: string;
  text: string;
  must: boolean;
  expires?: Tick;
  meta?: Record<string, unknown>;
}

export interface PendingConfirm {
  id: EntityId;
  op: WorldOp;
  say: string;
  expires: number;
  createdRev?: number;
}

export interface StatData {
  _schema: 'soul.stat/1';
  _rev: number;
  _base: number;
  _mode: 'linked' | 'tavern';
  _engine: string;
  _anchor: { messageId: number; swipeId: number };
  time: {
    year: number;
    season: string;
    day: number;
    tick: number;
    clock: string;
    clockCity: CityId;
    light: SkyLight;
    weather: { kind: string; intensity: number; indoor: boolean };
    // +修订（E2 玩法拓展）
    almanac?: { today: string; tomorrow: string; label: string };
    tide?: boolean;
  };
  where: {
    zone: string;
    nation?: NationId | null;
    city: CityId | null;
    settlement: SettlementId | null;
    district: DistrictId | null;
    building: BuildingId | null;
    room: RoomId | null;
    wild: { regionId: RegionId; anchored: boolean; stakeId?: EntityId } | null;
    lit: LightLevel;
    observed: boolean;
    civic: boolean;
    /** 当前位置的叙事语感（数据驱动，供 EJS 直接消费，禁止硬编码城市判断）。 */
    style?: { id: string; tonePrompt: string };
    /** 本轮按状态需要强制拉取的世界书 UID 列表（数据驱动，含城市/种族/神/怪/遗物）。 */
    loreUids?: number[];
    tags: string[];
  };
  pc: {
    name: string;
    race: RaceId;
    lineage: LineageId | null;
    hp: { cur: number; max: number };
    stamina: { cur: number; max: number };
    sanity: { cur: number; cap: number; base: number; band: SanityBand };
    hunger: { mealsToday: number; debt: number; diet?: string };
    wounds: Wound[];
    faith: {
      primary: DeityId | null;
      depth: Record<DeityId, number>;
      marks: string[];
      readerMark?: boolean;
      imprints: string[];
      backlash: string | null;
    };
    skills: Record<string, number>;
    licenses: EntityId[];
    rep: Record<OrgId, number>;
    expression: Expression;
    // +修订（E2 玩法拓展）
    avatar?: import('./appearance.ts').AvatarKey;
    affinity?: string[];
    attrs?: Record<string, number>;
    temper?: Record<string, number>;
    featPoints?: number;
    feats?: EntityId[];
    pendingFeats?: EntityId[];
    nightmark?: { value: number; marks: EntityId[]; heir: boolean };
    fame?: number;
    credit?: number;
    wanted?: Record<CityId, number>;
  };
  pack: {
    zhan: Li;
    coins: Record<string, number>;
    jug: { stored: Li; capacity: Li };
    lamp: { kind: EntityId; oilTicks: number; lit: boolean };
    weapons: { id: EntityId; uid?: string; loaded: number; ammo: Record<EntityId, number>; damp: boolean }[];
    // +修订（E2 玩法拓展）
    gear?: {
      uid: string;
      name: string;
      quality: string;
      seal: string;
      affixes: string[];
      insight: number;
      holder: string | null;
    }[];
    items: { id: EntityId; n: number; q?:number; darkAge?:number }[];
    relics: { id: EntityId; usedToday: boolean; appraised: boolean; fake?: boolean }[];
  };
  assets: {
    homes: { id: PropertyId; tenure: 'rent' | 'buy'; until?: string; mods: EntityId[] }[];
    bills: { id: EntityId; zhan: Li; payableAt: string; issuer: EntityId }[];
    contracts: { id: EntityId; kind: string; due?: string; summary: string }[];
    debts: { id: EntityId; creditor: EntityId; zhan: Li; due?: string }[];
    bets: { id: EntityId; game: EntityId; target: string; zhan: Li }[];
    courses: { id: EntityId; attended: number; of: number; exam?: string }[];
  };
  party: { id: EntityId; name: string; art?: string; race: RaceId; band: SanityBand; mood: string; expression: Expression }[];
  present: {
    art?: string;
    id: EntityId;
    name: string;
    role: string;
    race: RaceId;
    attitude: number;
    expression: Expression;
    talkable: boolean;
    secretTag: string | null;
  }[];
  quests: { id: EntityId; title: string; stage: string; next: string }[];
  world: {
    cities: Record<CityId, { crises: { id: EntityId; stage: number; lean?: string }[]; priceIndex: number; headline?: string }>;
    news: { press: EntityId; city: CityId; day: string; arrives: string; title: string; body?: string }[];
    nightKings: { id: EntityId; known: boolean; lastOmen?: string }[];
    secrets: string[];
  };
  hooks: Hook[];
  verdict: Verdict[];
  pending: PendingConfirm[];
  // +修订（E2 玩法拓展）
  depth?: Record<string, unknown>;
}

export interface IngestRequest {
  op: 'ingest';
  chatKey: string;
  messageId: number;
  swipeId: number;
  baseRev: number;
  textHash: string;
  ops: WorldOp[];
}

export interface IngestResult {
  rev: number;
  statData: StatData;
  verdicts: Verdict[];
  pending: { id: EntityId; say: string }[];
  hooks: Hook[];
}

// ===== 运行期 V2 状态子树与数据驱动注册表 =====
export interface V2State {
  version: number;
  rev: number;
  depthVersion?: number; // +修订（E2 玩法拓展）
  race?: Record<string, unknown>;
  arms?: Record<string, unknown>;
  combat?: Record<string, unknown>;
  magic?: Record<string, unknown>;
  relics?: Record<string, unknown>;
  monsters?: Record<string, unknown>;
  nightKings?: Record<string, unknown>;
  sanity?: Record<string, unknown>;
  faith?: Record<string, unknown>;
  transport?: Record<string, unknown>;
  orgs?: Record<string, unknown>;
  press?: Record<string, unknown>;
  crises?: Record<string, unknown>;
  frontier?: Record<string, unknown>;
  economy?: Record<string, unknown>;
  housing?: Record<string, unknown>;
  schools?: Record<string, unknown>;
  casino?: Record<string, unknown>;
  facilities?: Record<string, unknown>;
  jobs?: Record<string, unknown>;
  needs?: Record<string, unknown>;
  cities?: Record<string, unknown>;
  settlements?: Record<string, unknown>;
  narrative?: Record<string, unknown>;
  [moduleKey: string]: unknown;
}

export interface WorldRegistry {
  version: number;
  loreMap: LoreMappingEntry[];
  nations: Map<NationId, NationDef>;
  regions: Map<RegionId, RegionDef>;
  cities: Map<CityId, CityBlueprint>;
  settlementTemplates: Map<EntityId, SettlementTemplate>;
  narrativeStyles: Map<EntityId, NarrativeStyleProfile>;
  currencies: Map<EntityId, LocalCurrencyDef>;
  races: Map<RaceId, Race>;
  weapons: Map<EntityId, Weapon>;
  ammo: Map<EntityId, AmmoDef>;
  armor: Map<EntityId, ArmorDef>;
  items: Map<EntityId, ItemDef>;
  spells: Map<EntityId, Spell>;
  backfires: Map<EntityId, SpellBackfireDef>;
  relics: Map<EntityId, Relic>;
  minorRelicTemplates: MinorRelicTemplate[];
  monsters: Map<EntityId, Monster>;
  nightKings: Map<EntityId, NightKing>;
  deities: Map<DeityId, Deity>;
  secrets: Map<EntityId, SecretChain>;
  orgs: Map<OrgId, Org>;
  lines: Map<EntityId, Line>;
  presses: Map<EntityId, Press>;
  crises: Map<EntityId, Crisis>;
  properties: Map<PropertyId, Property>;
  homeMods: Map<EntityId, HomeMod>;
  courses: Map<EntityId, Course>;
  casinoGames: Map<EntityId, CasinoGame>;
  facilities: Map<EntityId, FacilityServiceDef>;
  jobs: Map<EntityId, Job>;
  depth: DepthCatalog; // +修订（E2 玩法拓展）
}

/** 供玩家/作者后续追加或覆写任意内容的数据包（纯 JSON，无须改动引擎代码）。 */
export interface ContentExtensionPack {
  format: 'soul-v2-pack/1' | string;
  id: EntityId;
  name: string;
  version: number;
  loreMap?: LoreMappingEntry[];
  nations?: NationDef[];
  regions?: RegionDef[];
  cities?: CityBlueprint[];
  settlementTemplates?: SettlementTemplate[];
  narrativeStyles?: NarrativeStyleProfile[];
  currencies?: LocalCurrencyDef[];
  races?: Race[];
  weapons?: Weapon[];
  ammo?: AmmoDef[];
  armor?: ArmorDef[];
  items?: ItemDef[];
  spells?: Spell[];
  backfires?: SpellBackfireDef[];
  relics?: Relic[];
  minorRelicTemplates?: MinorRelicTemplate[];
  monsters?: Monster[];
  nightKings?: NightKing[];
  deities?: Deity[];
  secrets?: SecretChain[];
  orgs?: Org[];
  lines?: Line[];
  presses?: Press[];
  crises?: Crisis[];
  properties?: Property[];
  homeMods?: HomeMod[];
  courses?: Course[];
  casinoGames?: CasinoGame[];
  facilities?: FacilityServiceDef[];
  jobs?: Job[];
  depth?: Partial<DepthPackData>; // +修订（E2 玩法拓展）
}

// +修订（E2 玩法拓展）
export function createEmptyDepthCatalog(): DepthCatalog {
  return {
    attrs: new Map(),
    raceAttrs: new Map(),
    xpTable: new Map(),
    skillGroups: new Map(),
    almanacGroups: new Map(),
    trainers: new Map(),
    feats: new Map(),
    remnantSkills: new Map(),
    qualities: new Map(),
    materials: new Map(),
    affixes: new Map(),
    relicAffixes: new Map(),
    forgeSites: new Map(),
    recipes: new Map(),
    nightmarks: new Map(),
    biomes: new Map(),
    traps: new Map(),
    laws: new Map(),
    cityEvents: new Map(),
    landmarks: new Map(),
    anomalies: new Map(),
    commissionFamilies: new Map(),
    arenaMilestones: new Map(),
    gatherYields: new Map(),
    reviveTable: new Map(),
    crops: new Map(),
    livestock: new Map(),
    specialties: new Map(),
    keeperFeats: new Map(),
    workshopRecipes: new Map(),
    tacticPresets: new Map(),
  };
}

export function createEmptyRegistry(version = 1): WorldRegistry {
  return {
    version,
    loreMap: [],
    nations: new Map(),
    regions: new Map(),
    cities: new Map(),
    settlementTemplates: new Map(),
    narrativeStyles: new Map(),
    currencies: new Map(),
    races: new Map(),
    weapons: new Map(),
    ammo: new Map(),
    armor: new Map(),
    items: new Map(),
    spells: new Map(),
    backfires: new Map(),
    relics: new Map(),
    minorRelicTemplates: [],
    monsters: new Map(),
    nightKings: new Map(),
    deities: new Map(),
    secrets: new Map(),
    orgs: new Map(),
    lines: new Map(),
    presses: new Map(),
    crises: new Map(),
    properties: new Map(),
    homeMods: new Map(),
    courses: new Map(),
    casinoGames: new Map(),
    facilities: new Map(),
    jobs: new Map(),
    depth: createEmptyDepthCatalog(), // +修订（E2 玩法拓展）
  };
}

function mergeMap<T extends { id: string }>(target: Map<string, T>, list?: readonly T[]): void {
  if (!list) return;
  for (const item of list) {
    if (item && isValidId(item.id)) target.set(item.id, structuredClone(item));
  }
}

/** 将外部扩展包或内置默认表按 ID 幂等合并进注册表（支持新增城市、国家、神祇、种族等）。 */
export function mergeContentPack(reg: WorldRegistry, pack: Partial<ContentExtensionPack>): WorldRegistry {
  if (pack.loreMap) {
    const byUid = new Map(reg.loreMap.map(e => [e.uid, e]));
    for (const entry of pack.loreMap) byUid.set(entry.uid, structuredClone(entry));
    reg.loreMap = [...byUid.values()].sort((a, b) => a.uid - b.uid);
  }
  mergeMap(reg.nations, pack.nations);
  mergeMap(reg.regions, pack.regions);
  mergeMap(reg.cities, pack.cities);
  if (pack.cities) {
    for (const city of pack.cities) {
      if (city.narrativeStyle) reg.narrativeStyles.set(city.narrativeStyle.id, structuredClone(city.narrativeStyle));
      if (city.localCurrency) reg.currencies.set(city.localCurrency.id, structuredClone(city.localCurrency));
      for (const prop of city.properties) reg.properties.set(prop.id, structuredClone({ ...prop, city: prop.city ?? city.id }));
    }
  }
  mergeMap(reg.settlementTemplates, pack.settlementTemplates);
  mergeMap(reg.narrativeStyles, pack.narrativeStyles);
  mergeMap(reg.currencies, pack.currencies);
  mergeMap(reg.races, pack.races);
  mergeMap(reg.weapons, pack.weapons);
  mergeMap(reg.ammo, pack.ammo);
  mergeMap(reg.armor, pack.armor);
  mergeMap(reg.items, pack.items);
  mergeMap(reg.spells, pack.spells);
  mergeMap(reg.backfires, pack.backfires);
  mergeMap(reg.relics, pack.relics);
  if (pack.minorRelicTemplates) {
    const byId = new Map(reg.minorRelicTemplates.map(t => [t.id, t]));
    for (const tpl of pack.minorRelicTemplates) byId.set(tpl.id, structuredClone(tpl));
    reg.minorRelicTemplates = [...byId.values()];
  }
  mergeMap(reg.monsters, pack.monsters);
  mergeMap(reg.nightKings, pack.nightKings);
  mergeMap(reg.deities, pack.deities);
  mergeMap(reg.secrets, pack.secrets);
  mergeMap(reg.orgs, pack.orgs);
  mergeMap(reg.lines, pack.lines);
  mergeMap(reg.presses, pack.presses);
  mergeMap(reg.crises, pack.crises);
  mergeMap(reg.properties, pack.properties);
  mergeMap(reg.homeMods, pack.homeMods);
  mergeMap(reg.courses, pack.courses);
  mergeMap(reg.casinoGames, pack.casinoGames);
  mergeMap(reg.facilities, pack.facilities);
  mergeMap(reg.jobs, pack.jobs);
  // +修订（E2 玩法拓展）
  if (pack.depth) {
    for (const [bucket, entries] of Object.entries(pack.depth)) {
      if (!entries) continue;
      let target = reg.depth[bucket];
      if (!target) {
        target = new Map();
        reg.depth[bucket] = target;
      }
      if (Array.isArray(entries)) {
        for (const item of entries) {
          if (item && typeof item.id === 'string' && item.id) target.set(item.id, structuredClone(item));
        }
      } else if (typeof entries === 'object') {
        for (const [id, def] of Object.entries(entries)) {
          if (id && def && typeof def === 'object') target.set(id, structuredClone({ id, ...def }));
        }
      }
    }
  }
  return reg;
}

// ===== 统一模块解耦接口（S1–S4 实现，J1 注册进总线）=====
export interface ResolveResult<S = V2State> {
  state: S;
  verdict: Verdict;
  hooks: Hook[];
  pending?: PendingConfirm;
}

export type DomainResolver<S = V2State> = (
  state: S,
  registry: WorldRegistry,
  op: WorldOp,
  context?: { rev: number; tick: Tick; seed?: string },
) => ResolveResult<S>;

export type DomainProjector<S = V2State> = (
  state: S,
  registry: WorldRegistry,
) => Partial<StatData>;

/** 城市 3D 挂点规范工具（S4 蓝图与 C1–C4 hooks.json 必须 100% 同名对齐）。 */
export function hookIdForDistrict(districtId: DistrictId): string {
  return `mdl.${districtId}`;
}
export function hookIdForBuilding(buildingId: BuildingId): string {
  const parts = buildingId.split('.');
  if (parts.length >= 3 && parts[1] === 'b') return `mdl.${parts[0]}.${parts.slice(2).join('.')}`;
  return `mdl.${buildingId}`;
}
export function hookIdForProperty(propertyId: PropertyId): string {
  return `mdl.${propertyId}`;
}
export function primaryRoomId(ownerId: BuildingId | PropertyId): RoomId {
  return `${ownerId}.i.main`;
}
export function hookIdForRoom(roomId: RoomId): string {
  const idx = roomId.indexOf('.i.');
  if (idx < 0) return `mdl.${roomId}`;
  const owner = roomId.slice(0, idx);
  const roomSlug = roomId.slice(idx + 3);
  const parts = owner.split('.');
  if (parts.length >= 3 && parts[1] === 'b') return `mdl.${parts[0]}.${parts.slice(2).join('.')}.i.${roomSlug}`;
  return `mdl.${owner}.i.${roomSlug}`;
}
