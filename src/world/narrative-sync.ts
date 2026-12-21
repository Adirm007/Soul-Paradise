// 正文 ↔ 游戏双向联动的共享核心（L1）。
// 一回合只调用一次模型：模型写自由的文学正文，末尾附一段 <world_ops>，写明这一轮想发生的事。
// 本文件负责：stat_data 投影与校验、<world_ops> 解析、Tier 0/1/2 分级与总线、上轮裁决回写、
// 以及独立模式与酒馆模式共用的提示分段源（card.ts 由同一份定义导出 EJS 条目）。
// 数字一律由引擎核定。正文写错的数字不否决正文，只在下一轮以“上轮裁决”更正。
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { LI_PER_ZHAN, STANDARD_EXPRESSIONS, TICKS_PER_DAY } from './contracts.ts';
import type {
  Expression, Hook, PendingConfirm, SanityBand, StatData, Tier, V2State, Verdict, WorldOp, WorldRegistry,
} from './contracts.ts';

// ===== 常量 =====
export const STAT_SCHEMA = 'soul.stat/1' as const;
export const STAT_ENGINE = '0.5.0-v2';
export const STAT_LIMIT_BYTES = 24 * 1024;
export const LIMITS = { present: 12, party: 8, news: 10, hooks: 6, pending: 6, quests: 8, acts: 40, lore: 6 } as const;
/** 待确认项在几轮内不确认自动作废（3.4）。 */
export const PENDING_ROUNDS = 3;
/** 没有附 <world_ops> 时按“只过时间”结算的分钟数（3.3）。 */
export const MISSING_OPS_MINUTES = 10;
export const DEFAULT_YEAR = 400;
export const DEFAULT_SEASONS = ['spring', 'summer', 'autumn', 'winter'];
export const DAYS_PER_SEASON = 30;
/** 无地区语感数据时的通用语感（不按城市分支）。 */
export const DEFAULT_TONE = '欧洲暗黑奇幻译本语感：句子沉稳克制，名词具体，用器物、光线、气味与声响写情绪';
export const BOOK_FILE = '夜历四百年-世界书.json';
const bookUrl = new URL('../../tavern/world/' + BOOK_FILE, import.meta.url);

/** 理智档阈值（按可恢复上限的比例），数据化便于后续调整。 */
export const SANITY_BANDS: { band: SanityBand; atLeast: number }[] = [
  { band: 'steady', atLeast: 0.7 },
  { band: 'shaken', atLeast: 0.45 },
  { band: 'danger', atLeast: 0.25 },
  { band: 'breaking', atLeast: 0.1 },
  { band: 'nightmare', atLeast: 0 },
];
export function bandOf(cur: number, cap = 100): SanityBand {
  const ratio = cap > 0 ? Math.max(0, cur) / cap : 0;
  return SANITY_BANDS.find(b => ratio >= b.atLeast)?.band ?? 'nightmare';
}

// ===== 世界书 =====
export interface LoreEntry {
  uid: number; key: string[]; keysecondary?: string[]; comment: string; content: string;
  constant?: boolean; selective?: boolean; order?: number; position?: number; depth?: number; role?: number;
  disable?: boolean; excludeRecursion?: boolean; preventRecursion?: boolean; matchWholeWords?: boolean | null;
  probability?: number; useProbability?: boolean; selectiveLogic?: number; group?: string;
  scanDepth?: number | null; caseSensitive?: boolean | null; [k: string]: unknown;
}
export interface LoreBook { entries: Record<string, LoreEntry> }
let cachedBook: LoreBook | undefined;
export function loadLoreBook(): LoreBook {
  return cachedBook ??= JSON.parse(readFileSync(bookUrl, 'utf8')) as LoreBook;
}
/** 按书内原顺序（uid）列出条目，不改关键词、常驻与顺序。 */
export function loreEntries(book: LoreBook = loadLoreBook()): LoreEntry[] {
  return Object.values(book.entries).sort((a, b) => a.uid - b.uid);
}
/** EJS 与独立模式共用的轻量索引：uid、条目名、关键词、是否常驻。 */
export function loreIndex(book: LoreBook = loadLoreBook()) {
  return loreEntries(book).filter(e => !e.disable).map(e => ({ u: e.uid, n: e.comment, k: e.key ?? [], c: !!e.constant }));
}
export function loreText(uid: number, book: LoreBook = loadLoreBook()): string {
  return loreEntries(book).find(e => e.uid === uid)?.content ?? '';
}

/** 开局选项完全从数据读取：优先城市注册表，没有时从世界书“聚落｜”条目推出。 */
export interface OpeningChoice { id: string; name: string; alias: string; summary: string; loreUids: number[] }
export function openingChoices(registry?: WorldRegistry, book: LoreBook = loadLoreBook()): OpeningChoice[] {
  const entries = loreEntries(book);
  const related = (names: string[]) => entries.filter(e => names.some(n => n && e.comment.includes(n))).map(e => e.uid);
  if (registry && registry.cities.size) {
    return [...registry.cities.values()].filter(c => !c.retired).map(c => ({
      id: c.id, name: c.name, alias: c.alias,
      summary: (c.greeting && !INSTRUCTION_LINE.test(c.greeting) ? c.greeting.trim() : '') ||
        firstSentence(c.lore.map(l => loreText(l.uid, book)).find(Boolean) ?? ''),
      loreUids: [...new Set([...c.lore.map(l => l.uid), ...related([c.name, c.alias])])],
    }));
  }
  const out: OpeningChoice[] = [];
  for (const e of entries) {
    const m = /^聚落｜([^（(·\s]+)[（(]([^）)]+)[）)]/u.exec(e.comment);
    if (!m) continue;
    const latin = e.key.find(k => /^[A-Za-z][A-Za-z_]*$/.test(k));
    out.push({
      id: latin ? latin.toLowerCase() : 'city_' + e.uid, name: m[1]!, alias: m[2]!,
      summary: firstSentence(e.content), loreUids: related([m[1]!, m[2]!]),
    });
  }
  return out;
}
const INSTRUCTION_LINE = /风物提示|风格指令|写作指令|呈现|语感|篇章|本聚落/u;
function firstSentence(text: string) {
  const lines = text.replace(/<[^>]+>/g, '').split('\n').map(s => s.trim()).filter(s => s.length > 8 && !INSTRUCTION_LINE.test(s));
  const body = lines[0] ?? '';
  const plain = body.replace(/^[^:：]{1,12}[:：]\s*/u, '');
  const cut = plain.search(/[。！？]/u);
  return (cut > 0 ? plain.slice(0, cut + 1) : plain).slice(0, 90);
}

// ===== <world_ops> 协议：op 表（数据化，可由扩展包追加）=====
export type FieldKind = 'id' | 'ref' | 'str' | 'int' | 'num' | 'bool' | 'json' | 'value';
export interface FieldSpec { kind: FieldKind; required?: boolean; min?: number; max?: number; values?: string[]; pool?: string }
export interface OpSpec {
  op: string; tier: Tier; label: string; hint: string;
  fields: Record<string, FieldSpec>;
  /** 允许 id 写 "new" 的字段（仅限 npc/note/rumor/explore/annex/quest）。 */
  allowNew?: string[];
  /** 在哪些情境把它列进本轮协议子集：always/opening/city/settlement/wild/road/sea/interior/combat/dark/home/school/casino。 */
  scope: string[];
  /** 金额超过阈值时升级为另一 op（数值以厘计）。 */
  escalate?: { field: string; overLi: number; to: string };
  /** 关闭后只保留声明字段。默认 Tier 1/2 透传领域自定义字段（议价、出牌、号码、家具位置等，见 #103 fields）。 */
  strict?: boolean;
}
/** 永不从模型透传的字段：确认放行只由 confirmPending 在上下文里给出，模型写了也会被剥掉。 */
export const RESERVED_FIELDS = new Set(['op', 'confirmed', 'escalatedFrom', 'tier', 'rev', 'tick', 'state', 'ctx', 'context', '__proto__', 'prototype', 'constructor']);
export const PASSTHROUGH = { fields: 16, text: 300, list: 12 } as const;
const id = (pool: string, required = true): FieldSpec => ({ kind: 'id', required, pool });
const ref = (pool: string, required = true): FieldSpec => ({ kind: 'ref', required, pool });
const str = (required = true, max = 400): FieldSpec => ({ kind: 'str', required, max });
const int = (min: number, max: number, required = true): FieldSpec => ({ kind: 'int', required, min, max });

export function depthSpecs():OpSpec[] {
  const rows=[
    ['avatar','更换外观','avatar','city settlement wild interior road combat'],
    ['train','训练','skill mode pay actor','city interior settlement'],
    ['absorb','吸魂','skill attr actor','city interior wild settlement'],
    ['strengthen','强化','skill attr','city interior wild settlement'],
    ['feat','领悟心得','id action actor','city interior wild settlement'],
    ['equip','穿戴','uid holder weapon armor','city interior wild settlement combat'],
    ['forge','锻造','action uid material fragment replace donor affix','interior'],
    ['salvage_gear','拆解','uid','interior'],['bless','祝福','uid','interior'],['cleanse','净化','uid','interior'],
    ['cook','料理','recipe n inputs','interior home wild'],['brew','调剂','recipe n inputs','interior home wild'],
    ['throw_vial','投瓶','vial target q','combat'],
    ['purge','解蚀','mark','city interior'],['choose_mark','选择夜痕','mark','city interior wild'],['shed_mark','褪痕','mark','interior'],
    ['delve','秘境','action id floor room chest','city settlement wild'],['deepen','深化','id','city settlement wild'],
    ['set_trap','布设陷阱','trap','delve'],['defuse','拆陷阱','target how','delve'],
    ['commission','委托','action id org','city settlement interior wild'],['arena','斗坑','action line member','arena'],
    ['gather','采集','node','wild delve'],['revive','复育','fossil as','interior'],
    ['farm','耕作','action plot crop focus','city settlement interior'],['ranch','畜栏','action property species','pen'],
    ['shop','铺面','action property item n','storefront'],['workshop','作坊','action property recipe n','furnace_small'],
    ['exhibit','陈列','action property item slot','gallery'],['tax','缴税','bill city','city interior'],
    ['fine','罚金','action city','city interior'],['penance','赎罪','city','city interior'],
    ['retinue','同伴','action member rule rules','city interior settlement wild']
  ] as const;
  return rows.map(([op,label,params,scope])=>({op,label,hint:label,tier:op==='deepen'?2:1,scope:scope.split(' '),
    fields:Object.fromEntries(params.split(' ').map(k=>[k,{kind:['inputs','rules','rule'].includes(k)?'json' as const:'value' as const}]))}));
}
export const OP_SPECS: OpSpec[] = [
  // Tier 0 · 叙事标注：不动数值，只改记录
  { op: 'face', tier: 0, label: '表情', hint: '人物此刻的表情（8 种常用表情或新词，缺图回退中性）', scope: ['always'],
    fields: { who: id('people'), expression: str(true, 24) } },
  { op: 'npc', tier: 0, label: '登记人物', hint: '正文里新出现、以后还会再见的人', scope: ['always'], allowNew: ['id'],
    fields: { id: id('people'), name: str(true, 24), role: str(true, 40), race: ref('races', false), lineage: ref('lineages', false),
      attitude: int(-3, 3, false), place: ref('any', false), look: str(false, 120) } },
  { op: 'note', tier: 0, label: '手记', hint: '旅人值得记下的一件事', scope: ['always'], allowNew: ['id'], fields: { text: str(true, 240), id: id('notes', false) } },
  { op: 'rumor', tier: 0, label: '传闻', hint: '打听到的消息，可发展成线索', scope: ['always'], allowNew: ['id'],
    fields: { text: str(true, 240), about: str(false, 80), source: str(false, 60), id: id('rumors', false) } },
  { op: 'attitude', tier: 0, label: '态度', hint: '某人对旅人的态度变化，单条 ±1', scope: ['always'],
    fields: { who: id('people'), delta: int(-1, 1), why: str(false, 120) } },
  { op: 'detail', tier: 0, label: '陈设细节', hint: '给眼前一件已有家具或陈设补一句描写', scope: ['interior', 'city', 'settlement'],
    fields: { part: str(true, 40), text: str(true, 160) } },
  { op: 'mood', tier: 0, label: '同伴情绪', hint: '同伴的心情', scope: ['always'], fields: { who: id('people'), mood: str(true, 40) } },
  { op: 'memory', tier: 0, label: '人物记忆', hint: '某人记住了旅人刚做的事', scope: ['always'], fields: { who: id('people'), text: str(true, 160) } },
  ...depthSpecs(),
  // Tier 1 · 规则结算：数值由引擎定
  { op: 'begin', tier: 1, label: '开局', hint: '选定开局之地与旅人身份（只在开局时）', scope: ['opening'],
    fields: { city: ref('cities', false), settlement: str(false, 40), race: ref('races', false), lineage: ref('lineages', false),
      avatar:str(false,32), affinity:{kind:'json'}, name: str(false, 24), deity: ref('deities', false), origin: str(false, 240) } },
  { op: 'move', tier: 1, label: '移动', hint: '走到眼前可达的地点（出口、街区、建筑、房间）', scope: ['always'], fields: { to: ref('places') } },
  { op: 'talk', tier: 1, label: '交谈', hint: '与在场者交谈，花去一点时间', scope: ['always'], fields: { who: id('people'), topic: str(false, 80) } },
  { op: 'time', tier: 1, label: '过时间', hint: '经过的分钟数（≤240）', scope: ['always'], fields: { minutes: int(1, 240) } },
  { op: 'eat', tier: 1, label: '用餐', hint: '吃一顿饭或喝魂汤', scope: ['city', 'settlement', 'road', 'wild', 'interior'],
    fields: { item:str(false,100),actor:str(false,100),q:int(0,100,false),kind: str(false, 40), from: ref('any', false) } },
  { op: 'rest', tier: 1, label: '休整', hint: '休息若干分钟，或睡到天亮', scope: ['always'],
    fields: { minutes: int(10, 720, false), until: { kind: 'str', values: ['dawn', 'morning'] } } },
  { op: 'buy', tier: 1, label: '购买', hint: '买东西或付账，价格由引擎按物价表核定', scope: ['city', 'settlement', 'interior', 'road'],
    fields: { item: ref('goods'), n: int(1, 99, false), from: ref('any', false) } },
  { op: 'sell', tier: 1, label: '出售', hint: '卖掉随身物品', scope: ['city', 'settlement', 'interior'],
    fields: { item: ref('pack'), n: int(1, 99, false), to: ref('any', false) } },
  { op: 'give', tier: 1, label: '赠予', hint: '把物品或封盏交给某人', scope: ['always'], escalate: { field: 'zhan', overLi: 5000, to: 'sign' },
    fields: { who: id('people'), item: ref('pack', false), n: int(1, 99, false), zhan: { kind: 'num', min: 0, max: 100000 }, amount: int(0, 10000000, false) } },
  { op: 'work', tier: 1, label: '打工', hint: '接一份工作或零工', scope: ['city', 'settlement', 'interior'],
    fields: { job: ref('jobs'), shifts: int(1, 6, false) } },
  { op: 'study', tier: 1, label: '上课', hint: '听一堂课或自习', scope: ['city', 'school', 'interior'], fields: { course: ref('courses') } },
  { op: 'exam', tier: 1, label: '考试', hint: '参加课程考试', scope: ['city', 'school', 'interior'], fields: { course: ref('courses') } },
  { op: 'gamble', tier: 1, label: '下注', hint: '开局押注（超过 50 盏自动转为高风险）；续局写 action：廿一用 hit/stand/double，说谎者骰用 challenge，热票用 swap/hold，花札用 collect，认输用 fold', scope: ['city', 'casino', 'interior'],
    escalate: { field: 'zhan', overLi: 5000, to: 'bet_big' },
    fields: { game: ref('games'), zhan: { kind: 'num', required: false, min: 0.01, max: 100000 }, action: str(false, 20), pick: str(false, 60) } },
  { op: 'rent', tier: 1, label: '短租', hint: '按夜或按周租下房间、铺位', scope: ['city', 'settlement', 'interior'],
    fields: { property: ref('properties'), nights: int(1, 90, false) } },
  { op: 'service', tier: 1, label: '设施服务', hint: '使用温泉、剧院、静养院、浴场等设施', scope: ['city', 'settlement', 'interior'],
    fields: { facility: ref('facilities'), service: ref('services', false) } },
  { op: 'treat', tier: 1, label: '处理伤口', hint: '包扎、止血、上夹板', scope: ['always'], fields: { part: str(false, 20), item: ref('pack', false) } },
  { op: 'fight', tier: 1, label: '开战', hint: '与现场敌人或某类怪物交战', scope: ['wild', 'road', 'city', 'combat'], fields: { target: ref('foes') } },
  { op: 'attack', tier: 1, label: '攻击', hint: '战斗中出手', scope: ['combat'], fields: { target: ref('foes', false), weapon: ref('weapons', false), aim: str(false, 40) } },
  { op: 'reload', tier: 1, label: '装填', hint: '给火器装弹', scope: ['combat', 'always'], fields: { weapon: ref('weapons', false) } },
  { op: 'guard', tier: 1, label: '防守', hint: '战斗中格挡、找掩护', scope: ['combat'], fields: {} },
  { op: 'flee', tier: 1, label: '撤离', hint: '战斗中脱离', scope: ['combat'], fields: { to: ref('places', false) } },
  { op: 'light', tier: 1, label: '灯', hint: '点亮或熄灭提灯', scope: ['always'], fields: { on: { kind: 'bool', required: true } } },
  { op: 'cast', tier: 1, label: '施法', hint: '黑暗观测魔法：须身处暗处且无人观测，必扣理智；tier 1–3，technique 写避开观测的手法', scope: ['wild', 'dark', 'road', 'always'],
    fields: { spell: ref('spells'), tier: int(1, 3, false), technique: { kind: 'str', values: ['back', 'eyes', 'cloak', 'shade', 'corner', 'ruler'] }, target: ref('any', false) } },
  { op: 'pray', tier: 1, label: '祈祷', hint: '向受祷者祈祷（多神会招致反噬）', scope: ['always'], fields: { deity: ref('deities'), words: str(false, 200) } },
  { op: 'use_relic', tier: 1, label: '动用遗物', hint: '按遗物规则动用，有每日次数与代价', scope: ['always'], fields: { relic: ref('relics'), mode: str(false, 40), text: str(false, 200), item: ref('pack', false), to: ref('any', false), target: ref('any', false) } },
  { op: 'use_item', tier: 1, label: '使用物品', hint: '使用随身物品', scope: ['always'], fields: { item: ref('pack'), target: ref('any', false), actor:str(false,100), skill:str(false,100), q:int(0,100,false) } },
  { op: 'appraise', tier: 1, label: '鉴定', hint: '请鉴定师看物品或遗物真伪（item 与 relic 二选一）', scope: ['city', 'interior'],
    fields: { uid:str(false), item: ref('pack', false), relic: ref('relics', false) } },
  { op: 'ticket', tier: 1, label: '车船票', hint: '买票、登车或登船（跨城必须走这里，线路两端唯一时可省 to；退票写 action=refund；voyage 是远洋船队航次/航运赌局，勿混淆）', scope: ['city', 'settlement', 'road'],
    fields: { line: ref('lines', false), to: ref('any', false), action: str(false, 20) } },
  { op: 'post', tier: 1, label: '寄信', hint: '寄信或托运', scope: ['city', 'settlement'], fields: { to: ref('any'), text: str(false, 400), item: ref('pack', false) } },
  { op: 'news', tier: 1, label: '读报', hint: '买一份报纸看看', scope: ['city', 'settlement'], fields: { press: ref('presses', false) } },
  { op: 'quest', tier: 1, label: '任务', hint: '登记或推进一条委托/调查线', scope: ['always'], allowNew: ['id'],
    fields: { id: id('quests'), title: str(false, 60), stage: str(false, 120), next: str(false, 120) } },
  { op: 'explore', tier: 1, label: '寻找新地点', hint: '结构化地点提案（只用于生成聚落和野地）', scope: ['wild', 'settlement'], allowNew: ['id'],
    fields: { place: { kind: 'json', required: true }, id: id('places', false) } },
  { op: 'annex', tier: 1, label: '寻找新房间', hint: '结构化房间提案（只用于生成聚落和野地的楼房）', scope: ['settlement', 'interior'], allowNew: ['id'],
    fields: { annex: { kind: 'json', required: true }, id: id('places', false) } },
  { op: 'shortcut', tier: 1, label: '找近路', hint: '在两处已去过的房间之间找近路', scope: ['interior', 'settlement'], fields: { name: str(true, 40) } },
  { op: 'act', tier: 1, label: '执行现场动作', hint: '执行“可执行动作”表中的一项（写 act.N）', scope: ['always'], fields: { id: id('acts'), words: str(false, 200) } },
  { op: 'hazard', tier: 1, label: '环境伤害', hint: '提议环境造成的伤害，引擎按现场风险表核定上限', scope: ['always'],
    fields: { kind: str(true, 40), severity: int(1, 4), part: str(false, 20) } },
  { op: 'join', tier: 1, label: '同行', hint: '某人加入同行', scope: ['always'], fields: { who: id('people') } },
  { op: 'leave', tier: 1, label: '分别', hint: '同伴离队或留守', scope: ['always'], fields: { who: id('people'), stay: ref('any', false) } },
  { op: 'race', tier: 1, label: '定种族', hint: '开局确定旅人的种族与支脉', scope: ['opening'], fields: { race: ref('races'), lineage: ref('lineages', false) } },
  { op: 'city', tier: 1, label: '城中行动', hint: 'action=start 选城/go 去街区/enter 进楼/exit 出门/walk 走到 x,z/stairs 上下楼/stop 升降吊笼/cross 出城门/return 回城/rule 城规/discover/visit 访聚落/depart/expand/shop/relief 缓解聚落危机',
    scope: ['always'], fields: { action: { kind: 'str', required: true, values: ['start', 'go', 'enter', 'exit', 'walk', 'stairs', 'stop', 'cross', 'return', 'rule', 'discover', 'visit', 'depart', 'expand', 'shop', 'relief'] },
      city: ref('cities', false), district: ref('any', false), building: ref('any', false), gate: ref('any', false), settlement: ref('any', false),
      floor: int(-9, 40, false), x: { kind: 'num', min: -5000, max: 5000 }, z: { kind: 'num', min: -5000, max: 5000 }, y: { kind: 'num', min: -200, max: 400 }, rule: str(false, 60) } },
  { op: 'bill', tier: 1, label: '汇票', hint: '在钱庄或公证所签发/兑付汇票（action=issue/cash，amount 以厘计）', scope: ['city', 'settlement', 'interior'],
    fields: { action: { kind: 'str', required: true, values: ['issue', 'cash'] }, to: ref('any', false), amount: int(1, 1000000000, false), bill: str(false, 60) } },
  { op: 'exchange', tier: 1, label: '兑换', hint: '魂与本地铜银互兑', scope: ['city', 'settlement', 'interior'], fields: { from: str(false, 20), to: str(false, 20), amount: int(1, 100000000, false) } },
  { op: 'repay', tier: 1, label: '还款', hint: '偿还借贷或赊账', scope: ['city', 'settlement', 'interior'], fields: { debt: str(false, 60), amount: int(1, 1000000000, false) } },
  { op: 'chips', tier: 1, label: '筹码', hint: '在赌场换筹码或兑回', scope: ['casino', 'city', 'interior'], fields: { action: str(false, 20), amount: int(1, 100000000, false) } },
  { op: 'home', tier: 1, label: '房产与居家', hint: '未签约房产可先在现场 view（买房带 tenure:"buy"，租房带 tenure:"rent"）看房、再用 offer 出价，property 填房产编号；已签约住处可领钥匙、起居、招租、请客、摆放家具', scope: ['home', 'city', 'settlement', 'interior'],
    fields: { property: ref('properties', false), action: str(false, 30), tenure: { kind: 'str', values: ['buy', 'rent'] }, amount: int(1, 1000000000, false), home: ref('properties', false) } },
  { op: 'rent_home', tier: 1, label: '长租', hint: '长租房产：先 move 到房产现场用 home（action:"view", tenure:"rent"）看房，再用 home（action:"offer"）出价议定，最后到公证所提出', scope: ['city', 'settlement'], fields: { property: ref('properties'), months: int(1, 24, false) } },
  { op: 'venue', tier: 1, label: '娱乐场所', hint: '剧院、温泉、俱乐部、静养院等场所的票务与活动', scope: ['city', 'interior'], fields: { venue: ref('facilities', false), action: str(false, 30) } },
  { op: 'fill_jug', tier: 1, label: '灌魂罐', hint: '把散魂装进魂罐或倒出', scope: ['always'], fields: { amount: int(1, 100000, false) } },
  { op: 'divine', tier: 1, label: '问卜', hint: '向受祷者求示或请神术', scope: ['always'], fields: { deity: ref('deities', false), art: str(false, 60), question: str(false, 200) } },
  { op: 'investigate', tier: 1, label: '调查', hint: '查访一桩案子、一条传闻或一份档案', scope: ['city', 'settlement', 'interior'], fields: { subject: ref('any', false), method: str(false, 60) } },
  { op: 'respond', tier: 1, label: '回应事件', hint: '回应正在发生的城中危机或报上事件', scope: ['city', 'settlement'], fields: { event: str(false, 60), id: str(false, 60), action: str(false, 40) } },
  { op: 'guild', tier: 1, label: '组织事务', hint: '向组织报到、接活、交差或升阶', scope: ['city', 'settlement', 'interior'], fields: { org: ref('orgs', false), action: str(false, 30), id: str(false, 60) } },
  { op: 'insure', tier: 1, label: '投保', hint: '为货物、航程或自身投保', scope: ['city', 'interior'], fields: { kind: str(false, 30), target: ref('any', false), amount: int(1, 1000000000, false) } },
  { op: 'scout', tier: 1, label: '侦察', hint: '在野地或路上探查前方', scope: ['wild', 'road', 'dark'], fields: { dir: str(false, 20) } },
  { op: 'camp', tier: 1, label: '扎营', hint: '在野外扎营守夜', scope: ['wild', 'road'], fields: { watch: ref('people', false) } },
  // Tier 2 · 高风险：进入待确认
  { op: 'buy_home', tier: 2, label: '置业', hint: '买下房产：先 move 到房产现场用 home（action:"view", tenure:"buy"）看房，再用 home（action:"offer"）出价议定，最后到公证所提出过户', scope: ['city', 'settlement', 'home'], fields: { property: ref('properties'), plan: { kind: 'str', values: ['cash', 'loan'] } } },
  { op: 'sell_home', tier: 2, label: '卖房', hint: '出售自有房产', scope: ['home', 'city'], fields: { property: ref('homes') } },
  { op: 'renovate', tier: 2, label: '装修', hint: '给自有房产加装改造', scope: ['home', 'city'], fields: { property: ref('homes'), mod: ref('mods') } },
  { op: 'sign', tier: 2, label: '签约', hint: '公证契约：kind=will 遗嘱/throat 喉契/share 分成/loan 借贷/credit 赊账/transfer 大额转账；amount 以厘计，due 为到期绝对段，days 为借期', scope: ['city', 'interior', 'always'],
    fields: { kind: str(true, 40), with: ref('any', false), beneficiary: ref('any', false), terms: str(false, 300), zhan: { kind: 'num', min: 0, max: 10000000 },
      amount: int(0, 1000000000, false), due: int(0, 100000000, false), days: int(1, 3650, false), share: int(0, 100, false) } },
  { op: 'convert', tier: 2, label: '入教', hint: '入教或把信仰加深到三级以上', scope: ['always'], fields: { deity: ref('deities') } },
  { op: 'second_faith', tier: 2, label: '兼信', hint: '同时信奉第二位受祷者（多半招致反噬）', scope: ['always'], fields: { deity: ref('deities') } },
  { op: 'bet_big', tier: 2, label: '大额押注', hint: '超过 50 盏的押注或航运赌约', scope: ['casino', 'city'], fields: { game: ref('games'), zhan: { kind: 'num', required: false, min: 50, max: 10000000 }, target: str(false, 80) } },
  { op: 'voyage', tier: 2, label: '远洋', hint: '登记远洋船队航次或航运赌局（高风险出海分红或失联，非普通跨城客票；跨城坐船用 ticket）', scope: ['sea', 'city'], fields: { line: ref('lines', false), voyage: str(false, 80), to: ref('any', false) } },
  { op: 'surgery', tier: 2, label: '改造手术', hint: '义肢或肉体改装', scope: ['city', 'interior'], fields: { kind: str(false, 60), action: str(false, 30), org: ref('orgs', false), part: str(false, 20), at: ref('any', false) } },
  { op: 'plant', tier: 2, label: '插灯', hint: '在野地亲手插灯定路', scope: ['wild'], fields: {} },
  { op: 'unplant', tier: 2, label: '撤灯', hint: '撤下已插的界灯', scope: ['wild'], fields: {} },
  { op: 'kill', tier: 2, label: '下死手', hint: '对非敌对的人下死手', scope: ['always'], fields: { who: id('people') } },
  { op: 'relic_bind', tier: 2, label: '缔结遗物', hint: '与遗物缔结或认主', scope: ['always'], fields: { relic: ref('relics') } },
];
export const OP_INDEX = new Map(OP_SPECS.map(s => [s.op, s]));
/** Tier 0 / 2 由协议直接决定；Tier 1 的 op 可以按金额升级。 */
export function tierOf(op: WorldOp): Tier {
  if (op.op==='use_item'&&op.item==='itm.molt'||op.op==='forge'&&
    (op.action==='fuse'||op.action==='inscribe'&&op.replace!=null&&op.replace!=='')) return 2;
  return OP_INDEX.get(op.op)?.tier ?? 1;
}

// ===== 解析与清洗 =====
const OPS_BLOCK = /<world_ops>([\s\S]*?)(?:<\/world_ops>|$)/giu;
export interface ParsedReply { prose: string; ops: WorldOp[]; found: boolean; issues: string[]; raw: string }
/** 拆出正文和末尾的 <world_ops>。不重试；解析失败只记入 issues。 */
export function parseReply(text: string): ParsedReply {
  const source = String(text ?? '').replace(/\r\n?/g, '\n');
  const blocks = [...source.matchAll(OPS_BLOCK)];
  const prose = source.replace(OPS_BLOCK, '').replace(/\n{3,}/g, '\n\n').trim();
  if (!blocks.length) return { prose, ops: [], found: false, issues: ['missing'], raw: '' };
  const raw = blocks.at(-1)![1]!.trim();
  const issues: string[] = [];
  if (blocks.length > 1) issues.push('multiple');
  const parsed = lenientJson(raw);
  if (parsed === undefined) return { prose, ops: [], found: true, issues: [...issues, 'unparsable'], raw };
  const list = Array.isArray(parsed) ? parsed : [parsed];
  const ops = list.filter((v): v is WorldOp => !!v && typeof v === 'object' && !Array.isArray(v) && typeof (v as WorldOp).op === 'string');
  if (ops.length !== list.length) issues.push('malformed');
  return { prose, ops, found: true, issues, raw };
}
function lenientJson(raw: string): unknown {
  const body = raw.replace(/^\x60{3}(?:json)?\s*/iu, '').replace(/\s*\x60{3}$/u, '').trim();
  if (!body) return [];
  for (const attempt of [body, body.replace(/[“”]/gu, '"').replace(/，(?=\s*["{\[])/gu, ',').replace(/,\s*([\]}])/g, '$1')]) {
    try { return JSON.parse(attempt); } catch { /* 再试宽松写法 */ }
  }
  // 逐行 JSON（每行一个对象）。
  const rows = body.split('\n').map(s => s.trim().replace(/,$/, '')).filter(Boolean);
  const out: unknown[] = [];
  for (const row of rows) { try { out.push(JSON.parse(row)); } catch { return undefined; } }
  return out;
}
/** 只防 HTML/脚本注入，不审查措辞（K3）。 */
export function sanitizeProse(text: string): string {
  return String(text ?? '')
    .replace(/<\s*(script|style|iframe|object|embed|link|meta|base|form)\b[\s\S]*?(?:<\s*\/\s*\1\s*>|$)/giu, '')
    .replace(/<\s*\/?\s*(script|style|iframe|object|embed|link|meta|base|form)\b[^>]*>/giu, '')
    .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/giu, '')
    .replace(/(href|src|action)\s*=\s*("|')?\s*(?:javascript|vbscript|data):/giu, '$1=$2#')
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u2028\u2029]/gu, '')
    .toWellFormed().trim();
}
export function hashText(text: string): string {
  return createHash('sha256').update(String(text ?? '')).digest('hex');
}
export function hashOps(ops: WorldOp[]): string {
  return createHash('sha256').update(JSON.stringify(ops.map(stableOp))).digest('hex');
}
function stableOp(op: WorldOp): unknown {
  return Object.fromEntries(Object.keys(op).sort().map(k => [k, op[k]]));
}

// ===== 校验 =====
const LOOSE_ID = /^[A-Za-z0-9][A-Za-z0-9._:\/-]{0,119}$/;
export interface IdPools { [pool: string]: string[] | undefined }
export interface NormalizedOp { op: WorldOp; tier: Tier; seq: number; spec: OpSpec }
export interface OpCheckContext {
  pools: IdPools; stage: string[]; rev: number; seenAttitude?: Set<string>;
  /** 完整世界注册表：校验领域 id 合法性而非截断的提示清单（R9-2）。 */
  registry?: WorldRegistry;
  /** 编号到显示名的映射（如 stat._names），用于按名称唯一回退匹配编号（R13）。 */
  names?: Readonly<Record<string, string>>;
  /** 总线已接入但协议表未列的领域 op（S1–S4 衍生动作）：按 Tier 1 收下并透传字段，由领域规则判断。 */
  known?: ReadonlySet<string>;
  /** 现场动作表：act.N 带 op 模板时就地展开成具体 op。 */
  acts?: ActEntry[];
}
/** 现场动作：旧引擎菜单只有 label；领域菜单（s1Menu–s4Menu）带可直接结算的 op 模板与可填字段。 */
export interface ActEntry { id: string; label: string; op?: WorldOp; detail?: string; fields?: Record<string, string | string[] | number[]> }
function genericSpec(op: string): OpSpec {
  return { op, tier: 1, label: op, hint: '领域动作', scope: ['always'], fields: {} };
}
/** 透传未声明的标量字段：文字清洗截断、数字须有限、数组只收标量。 */
function passthrough(raw: WorldOp, spec: OpSpec, into: WorldOp): void {
  let n = 0;
  for (const [key, value] of Object.entries(raw)) {
    if (n >= PASSTHROUGH.fields) break;
    if (RESERVED_FIELDS.has(key) || key in spec.fields || !/^[A-Za-z_][\w]{0,31}$/.test(key)) continue;
    const scalar = (v: unknown) => typeof v === 'string' ? sanitizeProse(v).slice(0, PASSTHROUGH.text)
      : typeof v === 'number' ? (Number.isFinite(v) ? v : undefined) : typeof v === 'boolean' ? v : undefined;
    const out = Array.isArray(value) ? value.slice(0, PASSTHROUGH.list).map(scalar).filter(v => v !== undefined) : scalar(value);
    if (out === undefined) continue;
    into[key] = out; n++;
  }
}
/** act.N 若带 op 模板，展开成模板 op；模型只能补模板声明的 fields 里列出的字段。 */
export function expandAct(raw: WorldOp, acts: ActEntry[] | undefined): WorldOp {
  if (raw.op !== 'act' || !acts) return raw;
  const entry = acts.find(a => a.id === raw.id);
  if (!entry?.op) return raw;
  const out: WorldOp = structuredClone(entry.op);
  for (const key of Object.keys(entry.fields ?? {})) {
    if (RESERVED_FIELDS.has(key) || raw[key] === undefined) continue;
    const hint = entry.fields![key] as string | (string | number)[];
    const value = raw[key];
    // 下拉字段只收列出的值；数字字段只收有限数（#103），避免非法串把默认值变成 NaN。
    if (Array.isArray(hint) && hint.length && !hint.map(String).includes(String(value))) continue;
    const expectNum = (Array.isArray(hint) && typeof hint[0] === 'number') || typeof out[key] === 'number' ||
      (typeof hint === 'string' && /厘|数|天数|段|百分比|0–|-4/.test(hint));
    if (expectNum) {
      const n = Number(value);
      if (Number.isFinite(n)) out[key] = n;
    } else if (typeof value === 'string') {
      out[key] = sanitizeProse(value).slice(0, PASSTHROUGH.text);
    } else if (typeof value === 'number' ? Number.isFinite(value) : typeof value === 'boolean') {
      out[key] = value;
    }
  }
  if (typeof raw.words === 'string' && raw.words) out.words ??= sanitizeProse(raw.words).slice(0, PASSTHROUGH.text);
  out.fromAct = entry.id;
  return out;
}
/** 逐条校验：未知 op 跳过并写裁决；单条失败不让整段作废。 */
export function normalizeOps(ops: WorldOp[], ctx: OpCheckContext): { accepted: NormalizedOp[]; verdicts: Verdict[] } {
  const accepted: NormalizedOp[] = [], verdicts: Verdict[] = [];
  function accept(op: WorldOp, spec: OpSpec, seq: number) {
    // 地图 act 与直接输入都须按实际支付金额分级，不能让菜单默认值绕开确认。
    if (spec.escalate) {
      const zhan = op[spec.escalate.field];
      const li = spec.op === 'gamble' ? op.stake ?? op.amount ?? op.bet : op.amount;
      const amount = Number(li ?? Math.round(Number(zhan ?? 0) * LI_PER_ZHAN));
      if (!Number.isSafeInteger(amount) || amount < 0 ||
          zhan !== undefined && li !== undefined && amount !== Math.round(Number(zhan) * LI_PER_ZHAN)) {
        verdicts.push({op:spec.op,ok:false,why:'请按一种单位填写有效金额',rev:ctx.rev,tier:spec.tier});
        return;
      }
      const target = OP_INDEX.get(spec.escalate.to);
      if (amount > spec.escalate.overLi && target) {
        op.escalatedFrom = spec.op;
        op.op = target.op;
        if (target.op === 'sign') {
          op.kind = 'transfer';
          op.with = op.who;
          op.terms = '转交 ' + amount / LI_PER_ZHAN + ' 盏';
        }
        spec = target;
      }
    }
    if ((['gamble', 'bet_big', 'sign'].includes(op.op) || op.op === 'home' && op.action === 'offer') && typeof op.zhan === 'number' &&
        op.amount === undefined && op.stake === undefined && op.bet === undefined) {
      op.amount = Math.round(op.zhan * LI_PER_ZHAN);
    }
    accepted.push({op,tier:tierOf(op),seq,spec});
  }
  ops.slice(0, 32).forEach((given, seq) => {
    const raw = expandAct(given, ctx.acts);
    const spec = OP_INDEX.get(raw.op) ?? (typeof raw.op === 'string' && ctx.known?.has(raw.op) ? genericSpec(raw.op) : undefined);
    if (!spec) { verdicts.push({ op: String(raw.op).slice(0, 24), ok: false, why: '未知的世界变动类型，已跳过', rev: ctx.rev }); return; }
    const op: WorldOp = { op: spec.op };
    // 展开的 act 模板来自本地菜单，已是合法 op，直接收下（仍剥掉 confirmed）。
    if (raw !== given) {
      for (const [k, v] of Object.entries(raw)) if (!RESERVED_FIELDS.has(k)) op[k] = v;
      accept(op,spec,seq);
      return;
    }
    for (const [name, field] of Object.entries(spec.fields)) {
      let value = raw[name];
      if (name==='holder'&&value===null) value='none';
      if ((value === undefined || value === null || value === '') && name === 'n' && raw.count !== undefined) value = raw.count;
      if ((value === undefined || value === null || value === '') && name === 'property') value = raw.home ?? raw.id;
      if (value === undefined || value === null || value === '') {
        if (field.required) { verdicts.push({ op: spec.op, ok: false, why: '缺少字段 ' + name, rev: ctx.rev, tier: spec.tier }); return; }
        continue;
      }
      const checked = checkField(spec, name, field, value, ctx.pools, ctx.registry, ctx.names);
      if (typeof checked === 'object' && checked && 'error' in checked) {
        verdicts.push({ op: spec.op, ok: false, why: String((checked as { error: unknown }).error), rev: ctx.rev, tier: spec.tier }); return;
      }
      if (spec.op === 'rumor' && name === 'source' && typeof checked === 'string') {
        const hit = resolveIdByName(checked, 'people', ctx.pools, ctx.registry, ctx.names);
        op[name] = hit.id ?? checked;
      } else {
        op[name] = checked;
      }
    }
    if (spec.tier > 0 && !spec.strict) passthrough(raw, spec, op);
    if (spec.op === 'appraise' && !op.uid && !op.item && !op.relic) { verdicts.push({ op: 'appraise', ok: false, why: 'uid、item 与 relic 至少写一项', rev: ctx.rev, tier: 1 }); return; }
    if (spec.op === 'gamble' && op.zhan === undefined && op.stake === undefined && op.amount === undefined && op.bet === undefined && !op.action) {
      verdicts.push({ op: 'gamble', ok: false, why: '缺少字段 zhan', rev: ctx.rev, tier: 1 }); return;
    }
    if (spec.op === 'bet_big' && op.zhan === undefined && op.stake === undefined && op.amount === undefined && op.bet === undefined) {
      verdicts.push({ op: 'bet_big', ok: false, why: '缺少字段 zhan 或 amount', rev: ctx.rev, tier: 2 }); return;
    }
    if (spec.op === 'ticket' && op.action !== 'refund') {
      if (!op.line) {
        verdicts.push({ op: 'ticket', ok: false, why: '买票需写明 line', rev: ctx.rev, tier: 1 }); return;
      }
      const line = ctx.registry?.lines.get(String(op.line));
      if (!op.to && line && line.stops.length > 2) {
        verdicts.push({ op: 'ticket', ok: false, why: '该线路有多个可达站点，买票需写明 to', rev: ctx.rev, tier: 1 }); return;
      }
    }
    if (spec.op === 'respond' && !op.event && !op.id) {
      verdicts.push({ op: 'respond', ok: false, why: '回应需写明 event 或 id', rev: ctx.rev, tier: 1 }); return;
    }
    if (spec.op === 'voyage' && !op.line && !op.voyage && !op.id) {
      verdicts.push({ op: 'voyage', ok: false, why: '远洋需写明 voyage 或 line', rev: ctx.rev, tier: 2 }); return;
    }
    if (spec.op === 'surgery' && !op.kind && !op.action && !op.service) {
      verdicts.push({ op: 'surgery', ok: false, why: '手术需写明 kind、action 或 service', rev: ctx.rev, tier: 2 }); return;
    }
    accept(op,spec,seq);
  });
  return { accepted, verdicts };
}
function knownInRegistry(reg: WorldRegistry, pool: string | undefined, value: string): boolean {
  const hasPlace = () => {
    if (reg.cities.has(value) || reg.regions.has(value) || reg.properties.has(value)) return true;
    const ownerId = value.endsWith('.i.main') ? value.slice(0, -'.i.main'.length) : value;
    for (const c of reg.cities.values()) {
      if (c.districts.some(d => d.id === value) || c.gates.some(g => g.id === value) ||
          c.buildings.some(b => b.id === ownerId || b.rooms?.includes(value)) ||
          c.properties.some(p => p.id === ownerId || p.rooms.includes(value))) return true;
    }
    return false;
  };
  const hasDeity = () => reg.deities.has(value) || [...reg.deities.values()].some(d => d.aliases.some(a => a.id === value));
  const hasGoods = () => reg.items.has(value) || reg.weapons.has(value) || reg.ammo.has(value) || reg.armor.has(value);
  const hasLineage = () => [...reg.races.values()].some(r => r.lineages?.some(l => l.id === value));
  switch (pool) {
    case 'places': return hasPlace();
    case 'cities': return reg.cities.has(value);
    case 'races': return reg.races.has(value);
    case 'lineages': return hasLineage();
    case 'goods': return hasGoods();
    case 'weapons': return reg.weapons.has(value);
    case 'relics': return reg.relics.has(value);
    case 'spells': return reg.spells.has(value);
    case 'deities': return hasDeity();
    case 'courses': return reg.courses.has(value);
    case 'games': return reg.casinoGames.has(value);
    case 'properties': case 'homes': return reg.properties.has(value);
    case 'lines': return reg.lines.has(value);
    case 'orgs': return reg.orgs.has(value);
    case 'facilities': return reg.facilities.has(value);
    case 'jobs': return reg.jobs.has(value);
    case 'mods': return reg.homeMods.has(value);
    case 'presses': return reg.presses.has(value);
    case 'foes': return reg.monsters.has(value) || reg.nightKings.has(value);
    case 'any': default:
      return hasPlace() || hasGoods() || hasDeity() || hasLineage() ||
        reg.races.has(value) || reg.relics.has(value) || reg.spells.has(value) ||
        reg.courses.has(value) || reg.casinoGames.has(value) || reg.lines.has(value) ||
        reg.orgs.has(value) || reg.facilities.has(value) || reg.jobs.has(value) ||
        reg.homeMods.has(value) || reg.presses.has(value) || reg.monsters.has(value) || reg.nightKings.has(value);
  }
}
function labelVariants(label: string): string[] {
  const clean = label.trim().toLowerCase();
  if (!clean) return [];
  const out = new Set<string>([clean]);
  const paren = /^([^（(]+)[（(]([^）)]+)[）)]$/u.exec(clean);
  if (paren) {
    if (paren[1]?.trim()) out.add(paren[1].trim());
    if (paren[2]?.trim()) out.add(paren[2].trim());
  }
  for (const item of [...out]) {
    if (/[／/]/u.test(item)) {
      for (const part of item.split(/[／/]/u)) if (part.trim()) out.add(part.trim());
    }
  }
  return [...out];
}
function labelsFromRegistry(reg: WorldRegistry, id: string): string[] {
  const out: string[] = [];
  const add = (v?: string) => { if (v) out.push(v); };
  const city = reg.cities.get(id);
  if (city) { add(city.name); add(city.alias); }
  add(reg.regions.get(id)?.name);
  add(reg.races.get(id)?.name);
  for (const r of reg.races.values()) {
    const lin = r.lineages?.find(l => l.id === id);
    if (lin) add(lin.name);
  }
  add(reg.items.get(id)?.name);
  add(reg.items.get(id)?.alias);
  add(reg.weapons.get(id)?.name);
  add(reg.ammo.get(id)?.name);
  add(reg.armor.get(id)?.name);
  add(reg.relics.get(id)?.name);
  add(reg.spells.get(id)?.name);
  const deity = reg.deities.get(id);
  if (deity) add(deity.name);
  for (const d of reg.deities.values()) {
    const al = d.aliases.find(a => a.id === id);
    if (al) add(al.name);
  }
  add(reg.courses.get(id)?.name);
  add(reg.casinoGames.get(id)?.name);
  add(reg.properties.get(id)?.name);
  add(reg.lines.get(id)?.name);
  add(reg.orgs.get(id)?.name);
  add(reg.facilities.get(id)?.name);
  add(reg.jobs.get(id)?.name);
  add(reg.homeMods.get(id)?.name);
  add(reg.presses.get(id)?.name);
  add(reg.monsters.get(id)?.name);
  add(reg.nightKings.get(id)?.name);
  for (const c of reg.cities.values()) {
    add(c.districts.find(d => d.id === id)?.name);
    add(c.buildings.find(b => b.id === id)?.name);
    add(c.properties.find(p => p.id === id)?.name);
  }
  return out;
}
/** R13：按当前现场池与完整注册表把实体名称唯一匹配为编号；多义不猜。 */
function resolveIdByName(
  raw: string, pool: string | undefined, pools: IdPools, reg?: WorldRegistry, names?: Readonly<Record<string, string>>,
): { id?: string; ambiguous?: boolean } {
  const key = raw.trim().toLowerCase();
  if (!key) return {};
  const matchesLabel = (label: string) => labelVariants(label).includes(key);
  // 第一层：仅在当前现场/本地池内按 _names 与注册表名称匹配（避免跨城同名设施撞车）。
  const localPool = pool ? pools[pool] : undefined;
  const collapseDeities = (set: Set<string>) => {
    if (pool !== 'deities' || !reg || set.size <= 1) return set;
    const roots = new Set<string>();
    for (const id of set) {
      if (reg.deities.has(id)) { roots.add(id); continue; }
      const owner = [...reg.deities.values()].find(d => d.aliases.some(a => a.id === id));
      roots.add(owner ? owner.id : id);
    }
    return roots.size === 1 ? roots : set;
  };
  if (localPool?.length) {
    const rawHits = new Set<string>();
    for (const candidate of localPool) {
      const labels: string[] = [];
      const mapped = names?.[candidate];
      if (mapped) labels.push(mapped);
      if (reg) labels.push(...labelsFromRegistry(reg, candidate));
      if (labels.some(matchesLabel)) rawHits.add(candidate);
    }
    const hits = collapseDeities(rawHits);
    if (hits.size === 1) return { id: [...hits][0]! };
    if (hits.size > 1) return { ambiguous: true };
  }
  if (pool === 'people' || pool === 'acts') {
    if (!localPool?.length && names) {
      const hits = new Set<string>();
      for (const [candidate, label] of Object.entries(names)) {
        if (matchesLabel(label)) hits.add(candidate);
      }
      if (hits.size === 1) return { id: [...hits][0]! };
      if (hits.size > 1) return { ambiguous: true };
    }
    return {};
  }
  // 第二层：按完整注册表对应池唯一匹配（不受提示词裁剪影响）。
  if (!reg) {
    if (!names) return {};
    const hits = new Set<string>();
    for (const [candidate, label] of Object.entries(names)) {
      if (matchesLabel(label)) hits.add(candidate);
    }
    if (hits.size === 1) return { id: [...hits][0]! };
    if (hits.size > 1) return { ambiguous: true };
    return {};
  }
  const hits = new Set<string>();
  const scanMap = <T extends { id: string; name?: string; alias?: string; retired?: boolean }>(map: Map<string, T>) => {
    for (const v of map.values()) {
      if (v.retired) continue;
      if ((v.name && matchesLabel(v.name)) || (v.alias && matchesLabel(v.alias))) hits.add(v.id);
    }
  };
  const scanPlaces = () => {
    scanMap(reg.cities);
    scanMap(reg.regions);
    scanMap(reg.properties);
    for (const c of reg.cities.values()) {
      if (c.retired) continue;
      for (const d of c.districts) if (matchesLabel(d.name)) hits.add(d.id);
      for (const b of c.buildings) if (!b.retired && matchesLabel(b.name)) hits.add(b.id);
      for (const p of c.properties) if (matchesLabel(p.name)) hits.add(p.id);
    }
  };
  const scanGoods = () => { scanMap(reg.items); scanMap(reg.weapons); scanMap(reg.ammo); scanMap(reg.armor); };
  const scanLineages = () => {
    for (const r of reg.races.values()) {
      if (r.retired) continue;
      for (const l of r.lineages ?? []) if (matchesLabel(l.name)) hits.add(l.id);
    }
  };
  const scanDeities = () => {
    for (const d of reg.deities.values()) {
      if (d.retired) continue;
      if (matchesLabel(d.name)) { hits.add(d.id); continue; }
      for (const a of d.aliases) if (matchesLabel(a.name)) hits.add(a.id);
    }
  };
  switch (pool) {
    case 'places': scanPlaces(); break;
    case 'cities': scanMap(reg.cities); break;
    case 'races': scanMap(reg.races); break;
    case 'lineages': scanLineages(); break;
    case 'goods': case 'pack': scanGoods(); scanMap(reg.relics); break;
    case 'weapons': scanMap(reg.weapons); break;
    case 'relics': scanMap(reg.relics); break;
    case 'spells': scanMap(reg.spells); break;
    case 'deities': scanDeities(); break;
    case 'courses': scanMap(reg.courses); break;
    case 'games': scanMap(reg.casinoGames); break;
    case 'properties': case 'homes': scanMap(reg.properties); break;
    case 'lines': scanMap(reg.lines); break;
    case 'orgs': scanMap(reg.orgs); break;
    case 'facilities': scanMap(reg.facilities); break;
    case 'jobs': scanMap(reg.jobs); break;
    case 'mods': scanMap(reg.homeMods); break;
    case 'presses': scanMap(reg.presses); break;
    case 'foes': scanMap(reg.monsters); scanMap(reg.nightKings); break;
    case 'any': default:
      scanPlaces(); scanGoods(); scanDeities(); scanLineages();
      scanMap(reg.races); scanMap(reg.relics); scanMap(reg.spells);
      scanMap(reg.courses); scanMap(reg.casinoGames); scanMap(reg.lines);
      scanMap(reg.orgs); scanMap(reg.facilities); scanMap(reg.jobs);
      scanMap(reg.homeMods); scanMap(reg.presses); scanMap(reg.monsters); scanMap(reg.nightKings);
      break;
  }
  if (hits.size === 1) return { id: [...hits][0]! };
  if (hits.size > 1) return { ambiguous: true };
  return {};
}
function checkField(
  spec: OpSpec, name: string, field: FieldSpec, value: unknown, pools: IdPools, reg?: WorldRegistry, names?: Readonly<Record<string, string>>,
): unknown {
  switch (field.kind) {
    case 'id': case 'ref': {
      if (typeof value !== 'string') return { error: name + ' 不是有效的编号' };
      const trimmed = value.trim();
      if (trimmed === 'new') return spec.allowNew?.includes(name) ? trimmed : { error: name + ' 不能写 new' };
      const pool = field.pool && pools[field.pool];
      const any = pools.any;
      const alreadyKnown = LOOSE_ID.test(trimmed) && (
        pool?.includes(trimmed) || any?.includes(trimmed) ||
        (field.pool !== 'people' && field.pool !== 'acts' && !!reg && knownInRegistry(reg, field.pool, trimmed))
      );
      let resolved = trimmed;
      if (!alreadyKnown) {
        const hit = resolveIdByName(trimmed, field.pool, pools, reg, names);
        if (hit.ambiguous) return { error: name + '「' + trimmed + '」有多个重名对象，请改用编号' };
        if (hit.id) resolved = hit.id;
      }
      if (!LOOSE_ID.test(resolved)) return { error: name + ' 不是有效的编号' };
      // 在场人物与当前动作编号按完整现场核对；其余实体对照完整注册表并交领域规则裁定，不受提示截断限制（R9-2）。
      if (field.pool === 'people' || field.pool === 'acts') {
        if (pool && !pool.includes(resolved)) return { error: name + '「' + resolved + '」不在现场' };
        return resolved;
      }
      if (reg) {
        if (pool?.includes(resolved) || any?.includes(resolved) || knownInRegistry(reg, field.pool, resolved)) return resolved;
        if (field.kind === 'id' && pool && pool.length) return { error: name + '「' + resolved + '」未登记' };
        return resolved;
      }
      if (field.kind === 'id' && pool && pool.length && !pool.includes(resolved) && !(any && any.includes(resolved)))
        return { error: name + '「' + resolved + '」未登记' };
      return resolved;
    }
    case 'str': {
      if (typeof value !== 'string') return { error: name + ' 应为文字' };
      const text = sanitizeProse(value).slice(0, field.max ?? 400);
      if (field.values && !field.values.includes(text)) return { error: name + ' 只能是 ' + field.values.join('/') };
      return text;
    }
    case 'int': case 'num': {
      const n = typeof value === 'string' ? Number(value) : value;
      if (typeof n !== 'number' || !Number.isFinite(n) || field.kind === 'int' && !Number.isInteger(n)) return { error: name + ' 应为数字' };
      if (field.min !== undefined && n < field.min || field.max !== undefined && n > field.max)
        return { error: name + ' 超出范围 ' + (field.min ?? '') + '–' + (field.max ?? '') };
      return n;
    }
    case 'bool': return typeof value === 'boolean' ? value : value === 'true' || value === 1 ? true : value === 'false' || value === 0 ? false : { error: name + ' 应为真假' };
    case 'value': return typeof value==='string'?sanitizeProse(value).slice(0,300):
      typeof value==='boolean'||typeof value==='number'&&Number.isFinite(value)?value:{error:name+' 应为编号、文字或数值'};
    case 'json': return value && typeof value === 'object' ? structuredClone(value) : { error: name + ' 应为结构化对象' };
  }
}

// ===== 叙事子树（state.v2.narrative，由 L1 独占维护）=====
export interface NarrativeNpc {
  id: string; name: string; role: string; race?: string; lineage?: string; attitude: number; expression: Expression;
  place?: string; look?: string; memory: string[]; mood?: string; createdRev: number;
}
export interface NarrativeState {
  seq: number;
  npcs: Record<string, NarrativeNpc>;
  faces: Record<string, Expression>;
  pcExpression: Expression;
  notes: { id: string; rev: number; text: string }[];
  rumors: { id: string; rev: number; text: string; about?: string; source?: string }[];
  details: Record<string, Record<string, string>>;
  moods: Record<string, string>;
  quests: Record<string, { id: string; title: string; stage: string; next: string; rev: number }>;
  hooks: Hook[];
  verdict: Verdict[];
  pending: PendingConfirm[];
  /** 地图上刚做了、还没被正文叙述的动作（3.7）。 */
  mapQueue: { rev: number; text: string }[];
  /** 本轮 attitude 已经变过的人。每轮清空。 */
  roundAttitude: string[];
}
export function emptyNarrative(): NarrativeState {
  return { seq: 0, npcs: {}, faces: {}, pcExpression: 'neutral', notes: [], rumors: [], details: {}, moods: {}, quests: {},
    hooks: [], verdict: [], pending: [], mapQueue: [], roundAttitude: [] };
}
export function narrativeOf(v2: V2State | undefined): NarrativeState {
  const raw = v2?.narrative as Partial<NarrativeState> | undefined;
  return { ...emptyNarrative(), ...(raw ? structuredClone(raw) : {}) };
}
const nextId = (n: NarrativeState, prefix: string) => prefix + '.' + (++n.seq).toString(36);
/** 离线页携带滚动的手记末段。只接入该分支新写下的部分，给每页保留真实修订号。 */
export function adoptNotes(n: NarrativeState, visible: string[] | undefined, rev: number, origin?: string) {
  if (!visible?.length) return;
  const notes = visible.slice(origin && visible[0] === origin ? 1 : 0).map(sanitizeProse).filter(Boolean);
  let shared = Math.min(n.notes.length, notes.length);
  while (shared && !n.notes.slice(-shared).every((row, i) => row.text === notes[i])) shared--;
  for (const text of notes.slice(shared)) n.notes.push({ id: nextId(n, 'note'), rev, text });
  n.notes = n.notes.slice(-60);
}
export function isExpression(value: unknown): value is Expression {
  return typeof value === 'string' && /^[a-z][a-z_]{1,23}$/.test(value);
}
/** 前端按此回退：不在立绘差分里的表情一律显示 neutral，但账本照实保存。 */
export const EXPRESSIONS: readonly string[] = STANDARD_EXPRESSIONS;

/** Tier 0 内置处理：只写叙事子树。 */
export function applyTier0(n: NarrativeState, op: WorldOp, rev: number, ctx: { location?: string } = {}): Verdict {
  const v = (ok: boolean, why?: string): Verdict => ({ op: op.op, ok, rev, tier: 0, ...(why ? { why } : {}) });
  const npc = (who: string) => n.npcs[who];
  switch (op.op) {
    case 'face': {
      const who = String(op.who), expression = String(op.expression);
      if (!isExpression(expression)) return v(false, '表情写法无效');
      if (who === 'pc' || who === 'self') n.pcExpression = expression;
      else { n.faces[who] = expression; if (npc(who)) npc(who)!.expression = expression; }
      return v(true);
    }
    case 'npc': {
      const key = op.id === 'new' || !op.id ? nextId(n, 'npc.g') : String(op.id);
      const prev = n.npcs[key];
      n.npcs[key] = {
        id: key, name: String(op.name), role: String(op.role),
        ...(op.race ? { race: String(op.race) } : prev?.race ? { race: prev.race } : {}),
        ...(op.lineage ? { lineage: String(op.lineage) } : prev?.lineage ? { lineage: prev.lineage } : {}),
        attitude: typeof op.attitude === 'number' ? op.attitude : prev?.attitude ?? 0,
        expression: prev?.expression ?? 'neutral',
        ...(op.place ? { place: String(op.place) } : ctx.location ? { place: ctx.location } : {}),
        ...(op.look ? { look: String(op.look) } : prev?.look ? { look: prev.look } : {}),
        memory: prev?.memory ?? [], createdRev: prev?.createdRev ?? rev,
      };
      return { ...v(true), why: '已登记 ' + key };
    }
    case 'note': n.notes.push({ id: op.id && op.id !== 'new' ? String(op.id) : nextId(n, 'note'), rev, text: String(op.text) }); n.notes = n.notes.slice(-60); return v(true);
    case 'rumor': n.rumors.push({ id: op.id && op.id !== 'new' ? String(op.id) : nextId(n, 'rumor'), rev, text: String(op.text),
      ...(op.about ? { about: String(op.about) } : {}), ...(op.source ? { source: String(op.source) } : {}) }); n.rumors = n.rumors.slice(-60); return v(true);
    case 'attitude': {
      const who = String(op.who);
      n.roundAttitude.push(who);
      const target = npc(who);
      if (target) target.attitude = Math.max(-3, Math.min(3, target.attitude + Number(op.delta)));
      return v(true);
    }
    case 'detail': {
      const room = ctx.location ?? 'here';
      (n.details[room] ??= {})[String(op.part)] = String(op.text);
      return v(true);
    }
    case 'mood': n.moods[String(op.who)] = String(op.mood); if (npc(String(op.who))) npc(String(op.who))!.mood = String(op.mood); return v(true);
    case 'memory': {
      const target = npc(String(op.who));
      if (!target) { n.notes.push({ id: nextId(n, 'note'), rev, text: String(op.who) + '记得：' + String(op.text) }); return v(true); }
      target.memory = [...target.memory, String(op.text)].slice(-12);
      return v(true);
    }
    case 'quest': {
      const key = op.id === 'new' || !op.id ? nextId(n, 'q.story') : String(op.id);
      const prev = n.quests[key];
      n.quests[key] = { id: key, title: String(op.title ?? prev?.title ?? '未命名的线索'), stage: String(op.stage ?? prev?.stage ?? ''),
        next: String(op.next ?? prev?.next ?? ''), rev };
      return v(true);
    }
  }
  return v(false, '不是叙事标注');
}

// ===== 总线 =====
export interface OpEnvironment {
  /** 全量 State（含 state.v2），由 J1 传入。 */
  state: { v2?: V2State; [k: string]: unknown };
  registry: WorldRegistry;
  rev: number;
  /** 当前动作开始的绝对段；每结算一条 op 后推进到领域报告的结束段。 */
  tick: number;
  seed?: string;
  stat?: StatData;
  /** 只由 confirmPending 设置，领域规则据此放行 Tier 2（#103：拦截模型伪造的 confirmed）。 */
  confirmed?: string;
}
export interface OpOutcome { ok: boolean; why?: string; hooks?: Hook[]; pending?: PendingConfirm; settled?: unknown; tick?: number }
export type OpHandler = (env: OpEnvironment, op: WorldOp) => OpOutcome;
export interface DomainContext { rev: number; tick: number; seed?: string; confirmed?: boolean }
export type DomainResolve = (state: V2State, registry: WorldRegistry, op: WorldOp, context?: DomainContext) => {
  state: V2State; verdict: Verdict; hooks: Hook[]; pending?: PendingConfirm;
};
export interface MenuEntry { label: string; op: WorldOp; detail?: string; fields?: Record<string, string | string[] | number[]> }
/**
 * 领域模块（S1–S4 各一个）：ops 为它接手的 op，accepts 处理同名 op 的分流（如 sign 按 kind 分给 S2/S3）。
 * endTick 读出动作结束段（S1 sanity.tick、S2 transport.tick、S3 needs.tick），advance 补齐过日。
 */
export interface DomainModule {
  name: string;
  ops: Iterable<string>;
  resolve: DomainResolve;
  accepts?: (op: WorldOp) => boolean;
  endTick?: (v2: V2State) => number | undefined;
  advance?: (v2: V2State, registry: WorldRegistry, tick: number, seed?: string, events?: Hook[]) => V2State;
  project?: (v2: V2State, registry: WorldRegistry) => Partial<StatData>;
  menu?: (v2: V2State, registry: WorldRegistry) => MenuEntry[];
}
interface Route { handler: OpHandler; accepts?: (op: WorldOp) => boolean; module?: string }
/** J1 在启动时把 S1–S4 与旧引擎适配器注册进来；未注册的 op 写入裁决，不阻断其他 op。 */
export class OpBus {
  readonly routes = new Map<string, Route[]>();
  readonly modules: DomainModule[] = [];
  /** 兼容旧调用：每个 op 第一条无条件路由。 */
  get handlers(): Map<string, OpHandler> {
    return new Map([...this.routes].map(([k, list]) => [k, list[0]!.handler]));
  }
  register(op: string | string[], handler: OpHandler, accepts?: (op: WorldOp) => boolean, module?: string): this {
    for (const name of Array.isArray(op) ? op : [op]) {
      const list = this.routes.get(name) ?? [];
      list.push({ handler, ...(accepts ? { accepts } : {}), ...(module ? { module } : {}) });
      this.routes.set(name, list);
    }
    return this;
  }
  /** 直接接入 contracts.ts 的 DomainResolver：它只改 state.v2。 */
  registerDomain(ops: Iterable<string>, resolver: DomainResolve, accepts?: (op: WorldOp) => boolean, module?: string, endTick?: (v2: V2State) => number | undefined): this {
    return this.register([...ops], (env, op) => {
      const v2 = (env.state.v2 ??= { version: 1, rev: env.rev }) as V2State;
      const context: DomainContext = { rev: env.rev, tick: env.tick, ...(env.seed ? { seed: env.seed } : {}), ...(env.confirmed ? { confirmed: true } : {}) };
      const result = resolver(v2, env.registry, op, context);
      env.state.v2 = result.state;
      const end = endTick?.(result.state);
      return { ok: result.verdict.ok, ...(result.verdict.why ? { why: result.verdict.why } : {}), hooks: result.hooks,
        ...(result.pending ? { pending: result.pending } : {}), ...(typeof end === 'number' && Number.isFinite(end) ? { tick: end } : {}) };
    }, accepts, module);
  }
  registerModule(mod: DomainModule): this {
    this.modules.push(mod);
    return this.registerDomain(mod.ops, mod.resolve, mod.accepts, mod.name, mod.endTick);
  }
  route(op: WorldOp): Route | undefined {
    const list = this.routes.get(op.op);
    return list?.find(r => !r.accepts || r.accepts(op)) ?? undefined;
  }
  known(): Set<string> { return new Set(this.routes.keys()); }
  /** 依次补齐各领域到 tick（#44/#91：S2 先收当轮 hooks 进报刊，再 S3、S1、S4）；动作所在领域同样调用，领域自身会跳过已结算段。 */
  advance(env: OpEnvironment, events: Hook[]): void {
    let v2 = (env.state.v2 ??= { version: 1, rev: env.rev }) as V2State;
    for (const mod of this.modules) {
      if (!mod.advance) continue;
      try { v2 = mod.advance(v2, env.registry, env.tick, env.seed, events); }
      catch (error) { events.push({ id: 'h.advance.' + mod.name, kind: 'engine', must: false, text: mod.name + ' 过日失败：' + String(error instanceof Error ? error.message : error).slice(0, 60) }); }
    }
    env.state.v2 = v2;
  }
  /** 领域菜单 → 现场动作表（接在旧引擎菜单之后编号）。 */
  acts(v2: V2State | undefined, registry: WorldRegistry, offset = 0): ActEntry[] {
    if (!v2) return [];
    const out: ActEntry[] = [];
    for (const mod of this.modules) {
      if (!mod.menu) continue;
      let list: MenuEntry[] = [];
      try { list = mod.menu(v2, registry); } catch { continue; }
      for (const m of list) out.push({ id: 'act.' + (offset + out.length + 1), label: m.label, op: m.op,
        ...(m.detail ? { detail: m.detail } : {}), ...(m.fields ? { fields: m.fields } : {}) });
    }
    return out;
  }
  /** 领域投影，按注册顺序交给 project() 的 partials。 */
  partials(v2: V2State | undefined, registry: WorldRegistry): Partial<StatData>[] {
    if (!v2) return [];
    return this.modules.flatMap(mod => { try { return mod.project ? [mod.project(v2, registry)] : []; } catch { return []; } });
  }
}

export interface IngestOutcome {
  verdicts: Verdict[];
  hooks: Hook[];
  pending: PendingConfirm[];
  settled: NormalizedOp[];
  narrative: NarrativeState;
  /** Tier 2 待确认的新增项。 */
  created: PendingConfirm[];
}
/**
 * 一轮正文的世界变动：Tier 0 直接写叙事子树，Tier 1 交总线结算，Tier 2 进入待确认。
 * 正文里提到却没附 op 的交易，只在裁决里提示，不否决正文（3.3 第 6 条）。
 */
export function ingestOps(env: OpEnvironment, reply: ParsedReply, bus: OpBus, pools: IdPools, stage: string[], location?: string | (() => string | undefined), acts?: ActEntry[], mapStep = false): IngestOutcome {
  delete env.confirmed;
  const started = env.tick;
  const narrative = narrativeOf(env.state.v2);
  narrative.roundAttitude = [];
  const verdicts: Verdict[] = [], hooks: Hook[] = [], settled: NormalizedOp[] = [], created: PendingConfirm[] = [];
  // 待确认项按轮数老化，过期作废。
  if (!mapStep) narrative.pending = narrative.pending.flatMap(p => {
    const left = p.expires - 1;
    if (left > 0) return [{ ...p, expires: left }];
    verdicts.push({ op: p.op.op, ok: false, why: p.id + ' 三轮内未确认，已作废', rev: env.rev, tier: 2 });
    return [];
  });
  const ops = reply.found && !reply.issues.includes('unparsable') ? reply.ops : [{ op: 'time', minutes: MISSING_OPS_MINUTES }];
  if (!reply.found) verdicts.push({ op: 'world_ops', ok: false, why: '上轮未附世界变动，按只过 ' + MISSING_OPS_MINUTES + ' 分钟结算', rev: env.rev });
  else if (reply.issues.includes('unparsable')) verdicts.push({ op: 'world_ops', ok: false, why: '上轮世界变动无法解析，按只过 ' + MISSING_OPS_MINUTES + ' 分钟结算', rev: env.rev });
  const lookupNames: Record<string, string> = { ...((env.stat as LinkedStat | undefined)?._names ?? {}) };
  for (const p of env.stat?.present ?? []) if (p.id && p.name) lookupNames[p.id] ??= p.name;
  for (const p of env.stat?.party ?? []) if (p.id && p.name) lookupNames[p.id] ??= p.name;
  for (const npc of Object.values(narrative.npcs)) if (npc.id && npc.name) lookupNames[npc.id] ??= npc.name;
  const { accepted, verdicts: rejected } = normalizeOps(ops, {
    pools, stage, rev: env.rev, registry: env.registry, known: bus.known(),
    ...(Object.keys(lookupNames).length ? { names: lookupNames } : {}), ...(acts ? { acts } : {}),
  });
  verdicts.push(...rejected);
  for (const item of accepted) {
    if (item.tier === 0) {
      const current = typeof location === 'function' ? location() : location;
      verdicts.push(applyTier0(narrative, item.op, env.rev, current ? { location: current } : {}));
      settled.push(item);
      continue;
    }
    if (item.tier === 2) {
      // 叙事子树先写回，再在隔离副本上跑领域前置预检（不落账，不泄露随机结果，R11）。
      (env.state.v2 ??= { version: 1, rev: env.rev }).narrative = narrative as unknown as Record<string, unknown>;
      const probe = probeTier2(env, bus, item.op);
      if (probe && !probe.ok) {
        verdicts.push({ op: item.op.op, ok: false, why: probe.why ?? '前置条件未满足', rev: env.rev, tier: 2 });
        continue;
      }
      const pending: PendingConfirm = { id: 'cf.' + (++narrative.seq), op: item.op, say: pendingSay(item.op, env.stat), expires: PENDING_ROUNDS, createdRev: env.rev };
      narrative.pending.push(pending);
      created.push(pending);
      verdicts.push({ op: item.op.op, ok: true, why: '等待旅人确认 ' + pending.id, rev: env.rev, tier: 2 });
      continue;
    }
    if (item.op.op === 'quest') { verdicts.push(applyTier0(narrative, item.op, env.rev)); settled.push(item); continue; }
    // 叙事子树先写回，领域规则可能读取它。
    (env.state.v2 ??= { version: 1, rev: env.rev }).narrative = narrative as unknown as Record<string, unknown>;
    const outcome = runHandler(env, bus, item.op);
    // 领域规则可把 Tier 1 当场升级为待确认（S3 Confirm、S2 dangerous）；编号统一换成本档序号，避免与其他待办撞号。
    const pendingNow = outcome.pending ? adoptPending(narrative, outcome.pending, env.rev) : undefined;
    verdicts.push({ op: item.op.op, ok: outcome.ok || !!pendingNow, rev: env.rev, tier: pendingNow ? 2 : 1,
      ...(pendingNow ? { why: '等待旅人确认 ' + pendingNow.id + (outcome.why ? '：' + outcome.why : '') } : outcome.why ? { why: outcome.why } : {}) });
    if (outcome.hooks) hooks.push(...outcome.hooks);
    if (pendingNow) created.push(pendingNow);
    if (outcome.ok) settled.push(item);
    if (outcome.tick !== undefined && outcome.tick > env.tick) env.tick = outcome.tick;
  }
  // 各领域补齐到本轮结束段；其他系统当轮 hooks 交 S2 收进报刊（#91）。
  // 同刻脚步已由城市域刷新坐标；不把它当成新一轮清空上一轮的本地报刊事件。
  if (bus.modules.length && (!mapStep || hooks.length || env.tick !== started)) {
    const events = [...hooks];
    bus.advance(env, events);
    const fresh = events.slice(hooks.length);
    hooks.push(...fresh);
  }
  const note = consistencyNote(reply.prose, accepted.map(a => a.op));
  if (note) verdicts.push({ op: 'note', ok: false, why: note, rev: env.rev });
  narrative.pending = narrative.pending.slice(-LIMITS.pending);
  narrative.verdict = verdicts.slice(-16);
  narrative.hooks = mergeHooks(narrative.hooks.filter(h => !h.expires || h.expires > env.tick), hooks);
  narrative.mapQueue = [];
  (env.state.v2 ??= { version: 1, rev: env.rev }).narrative = narrative as unknown as Record<string, unknown>;
  return { verdicts, hooks, pending: narrative.pending, settled, narrative, created };
}
function adoptPending(narrative: NarrativeState, given: PendingConfirm, rev: number): PendingConfirm {
  const op = { ...given.op };
  delete op.confirmed;
  const pending: PendingConfirm = { id: 'cf.' + (++narrative.seq), op, say: given.say, expires: PENDING_ROUNDS, createdRev: rev };
  narrative.pending.push(pending);
  return pending;
}
function runHandler(env: OpEnvironment, bus: OpBus, op: WorldOp): OpOutcome {
  const route = bus.route(op);
  if (!route) return { ok: false, why: '本地引擎还没有接入「' + (OP_INDEX.get(op.op)?.label ?? op.op) + '」' };
  const clean = { ...op };
  delete clean.confirmed;
  try { return route.handler(env, clean); }
  catch (error) { return { ok: false, why: '结算失败：' + (error instanceof Error ? error.message : String(error)).slice(0, 80) }; }
}
/** R11：在克隆状态上做 Tier 2 前置条件预检，不落账、不推进时间、不暴露沙盒结算结果。 */
function probeTier2(env: OpEnvironment, bus: OpBus, op: WorldOp): OpOutcome | undefined {
  if (!bus.route(op)) return undefined;
  const trial: OpEnvironment = { ...env, state: structuredClone(env.state), confirmed: 'probe' };
  return runHandler(trial, bus, op);
}
/** 旅人确认或取消一项待办（3.4）。确认本身不触发生成，结果并入下一轮 hooks。 */
export function confirmPending(env: OpEnvironment, bus: OpBus, pendingId: string, accept: boolean): { verdict: Verdict; hooks: Hook[] } {
  const narrative = narrativeOf(env.state.v2);
  const item = narrative.pending.find(p => p.id === pendingId);
  if (!item) return { verdict: { op: 'confirm', ok: false, why: '没有找到待确认项 ' + pendingId, rev: env.rev }, hooks: [] };
  narrative.pending = narrative.pending.filter(p => p.id !== pendingId);
  (env.state.v2 ??= { version: 1, rev: env.rev }).narrative = narrative as unknown as Record<string, unknown>;
  if (!accept) {
    const hook: Hook = { id: 'h.' + pendingId, kind: 'cancelled', text: '旅人放弃了：' + item.say, must: false };
    const after = narrativeOf(env.state.v2);
    after.hooks = mergeHooks(after.hooks, [hook]);
    env.state.v2!.narrative = after as unknown as Record<string, unknown>;
    return { verdict: { op: item.op.op, ok: false, why: '旅人取消 ' + pendingId, rev: env.rev, tier: 2 }, hooks: [hook] };
  }
  const outcome = runHandler({ ...env, confirmed: pendingId }, bus, item.op);
  // 浅拷贝共享同一个 state，领域写回的 v2 直接生效；只需把结束段带回，并补齐各领域过日与报刊。
  if (outcome.tick !== undefined && outcome.tick > env.tick) env.tick = outcome.tick;
  const done: Hook = { id: 'h.' + pendingId, kind: 'confirmed', must: true,
    text: outcome.ok ? '已办妥：' + item.say : '没办成：' + item.say + (outcome.why ? '（' + outcome.why + '）' : '') };
  const events: Hook[] = [done, ...(outcome.hooks ?? [])];
  if (outcome.ok && bus.modules.length) bus.advance(env, events);
  const after = narrativeOf(env.state.v2);
  after.hooks = mergeHooks(after.hooks, events);
  const verdict: Verdict = { op: item.op.op, ok: outcome.ok, rev: env.rev, tier: 2, ...(outcome.why ? { why: outcome.why } : {}) };
  after.verdict = [...after.verdict, verdict].slice(-16);
  env.state.v2!.narrative = after as unknown as Record<string, unknown>;
  return { verdict, hooks: events };
}
/** 原生聊天框里的确认指令（3.4）。只有一项待确认时可省略编号。 */
export function parseConfirm(text: string, pending: { id: string }[]): { id: string; accept: boolean } | null {
  const m = /^\s*(确认|同意|就这么办|取消|算了|不要了)\s*(cf\.\d+)?\s*[。.!！]?\s*$/u.exec(String(text ?? ''));
  if (!m) return null;
  const accept = ['确认', '同意', '就这么办'].includes(m[1]!);
  const target = m[2] ?? (pending.length === 1 ? pending[0]!.id : undefined);
  return target && pending.some(p => p.id === target) ? { id: target, accept } : null;
}
/** 地图动作并入下一轮（3.7）。 */
export function queueMapAction(v2: V2State, rev: number, text: string): void {
  const message = sanitizeProse(text).trim().slice(0, 200);
  if (!message) return;
  const n = narrativeOf(v2);
  n.mapQueue = [...n.mapQueue, { rev, text: message }].slice(-12);
  v2.narrative = n as unknown as Record<string, unknown>;
}
export function mergeHooks(old: Hook[], fresh: Hook[]): Hook[] {
  const map = new Map<string, Hook>();
  for (const h of [...old, ...fresh]) map.set(h.id, h);
  const list = [...map.values()];
  const required = list.filter(h => h.must);
  const urgent = required.slice(-LIMITS.hooks);
  // 一发击杀会同时结算掉落、追兵和多次熟练度。裁剪投影时留住本次击发的结果，
  // 其余事件仍按时间取最近几条。完整的回执、日志及成长数值不受摘要容量影响。
  const trigger = fresh.find(h => h.must && (h.kind === 'shot' || h.kind === 'misfire'));
  if (trigger && !urgent.some(h => h.id === trigger.id)) {
    const duplicate = urgent.findIndex((h,i) => h.kind === 'growth' && urgent.slice(i+1).some(v => v.kind === h.kind));
    urgent.splice(Math.max(0,duplicate),1);
    urgent.unshift(trigger);
  }
  return urgent.concat(list.filter(h => !h.must).slice(urgent.length - LIMITS.hooks)).slice(0, LIMITS.hooks);
}
function pendingSay(op: WorldOp, stat?: StatData): string {
  const spec = OP_INDEX.get(op.op);
  const name = (v: unknown) => typeof v === 'string' ? (stat as LinkedStat | undefined)?._names?.[v] ?? v : '';
  const parts = Object.entries(op).filter(([k]) => k !== 'op' && k !== 'fromAct' && k !== 'escalatedFrom' && !(k === 'amount' && 'zhan' in op)).map(([k, v]) =>
    k === 'zhan' ? v + ' 盏' : k === 'amount' ? v + ' 厘' : typeof v === 'string' ? name(v) : typeof v === 'object' ? '' : String(v)).filter(Boolean);
  return (spec?.label ?? op.op) + (parts.length ? ' · ' + parts.join('，') : '');
}
/** 正文提到钱款往来却没有附任何经济类 op 时，提醒下一轮补记或更正。不否决正文。 */
const ECONOMIC = new Set(['buy', 'sell', 'give', 'work', 'gamble', 'bet_big', 'rent', 'rent_home', 'service', 'venue', 'eat', 'ticket', 'voyage', 'post', 'buy_home', 'sell_home', 'home', 'sign', 'bill', 'exchange', 'repay', 'chips', 'fill_jug', 'insure', 'guild', 'act', 'study', 'exam', 'appraise', 'surgery', 'renovate']);
export function consistencyNote(prose: string, ops: WorldOp[]): string | null {
  if (ops.some(o => ECONOMIC.has(o.op))) return null;
  return /(?:[0-9０-９]+(?:\.[0-9]+)?|[一二两三四五六七八九十百千]+)\s*(?:盏|份魂|枚铜|枚银)/u.test(prose ?? '') ? '上轮正文提到钱款往来，但没有附对应的世界变动，账面未变' : null;
}

// ===== stat_data 投影 =====
/** 下划线字段为只读的校验与提示辅助：名称表、可用 id 池、现场动作表。 */
export type LinkedStat = StatData & {
  _names?: Record<string, string>;
  _ids?: IdPools;
  _acts?: ActEntry[];
  _notes?: string[];
  _map?: string[];
  _stage?: string[];
};
type Deep<T> = { [K in keyof T]?: T[K] extends (infer U)[] ? U[] : T[K] extends object ? Deep<T[K]> : T[K] };
export interface ProjectInput {
  rev: number;
  base: number;
  mode: 'linked' | 'tavern';
  anchor?: { messageId: number; swipeId: number };
  registry?: WorldRegistry;
  /** 旧引擎投影（story.ts 的 legacyProjection）。 */
  legacy?: Deep<LinkedStat>;
  /** S1–S4 各自 projectX 的结果，按注册顺序细分合并（不让空数组互相覆盖）。 */
  partials?: (Partial<StatData> | Deep<StatData>)[];
  /** 旧菜单 + 领域菜单合成的现场动作表（OpBus.acts）。 */
  acts?: ActEntry[];
  v2?: V2State;
}
export function blankStat(mode: 'linked' | 'tavern' = 'linked'): LinkedStat {
  return {
    _schema: STAT_SCHEMA, _rev: 0, _base: 0, _mode: mode, _engine: STAT_ENGINE, _anchor: { messageId: -1, swipeId: 0 },
    time: { year: DEFAULT_YEAR, season: DEFAULT_SEASONS[0]!, day: 1, tick: 14, clock: '07:00', clockCity: '', light: 'day',
      weather: { kind: 'clear', intensity: 0, indoor: false } },
    where: { zone: 'opening', nation: null, city: null, settlement: null, district: null, building: null, room: null, wild: null,
      lit: 'bright', observed: true, civic: true, loreUids: [], tags: [] },
    pc: { name: '', race: '', lineage: null, hp: { cur: 10, max: 10 }, stamina: { cur: 6, max: 6 },
      sanity: { cur: 80, cap: 100, base: 100, band: 'steady' }, hunger: { mealsToday: 0, debt: 0, diet: 'meals' }, wounds: [],
      faith: { primary: null, depth: {}, marks: [], readerMark: false, imprints: [], backlash: null }, skills: {}, licenses: [], rep: {},
      expression: 'neutral' },
    pack: { zhan: 0, coins: {}, jug: { stored: 0, capacity: 500 }, lamp: { kind: '', oilTicks: 0, lit: false }, weapons: [], items: [], relics: [] },
    assets: { homes: [], bills: [], contracts: [], debts: [], bets: [], courses: [] },
    party: [], present: [], quests: [],
    world: { cities: {}, news: [], nightKings: [], secrets: [] },
    hooks: [], verdict: [], pending: [],
  };
}
function isPlain(v: unknown): v is Record<string, unknown> {
  return !!v && typeof v === 'object' && !Array.isArray(v);
}
function deepMerge<T>(target: T, source: unknown): T {
  if (!isPlain(source)) return target;
  const out = target as Record<string, unknown>;
  for (const [k, v] of Object.entries(source)) {
    if (v === undefined) continue;
    if (isPlain(v) && isPlain(out[k])) out[k] = deepMerge(structuredClone(out[k]), v);
    else out[k] = structuredClone(v);
  }
  return target;
}
function mergeById<T extends { id: string }>(old: T[], fresh: T[] | undefined): T[] {
  if (!fresh?.length) return old;
  const map = new Map<string, T>();
  for (const item of old) map.set(item.id, item);
  for (const item of fresh) map.set(item.id, structuredClone(item));
  return [...map.values()];
}
/** 细分合并一个领域的 Partial<StatData>：保护 hooks、where.loreUids、world.{news,nightKings,secrets}、assets.* 与 quests 不被其他域的空占位抹掉。 */
function mergePartial(stat: LinkedStat, part: Partial<StatData> | Deep<StatData>): void {
  const prevHooks = stat.hooks;
  const prevLore = [...(stat.where.loreUids ?? [])];
  const prevQuests = stat.quests;
  const prevWorld = { news: stat.world.news, nightKings: stat.world.nightKings, secrets: stat.world.secrets };
  const prevAssets = { homes: stat.assets.homes, bills: stat.assets.bills, contracts: stat.assets.contracts,
    debts: stat.assets.debts, bets: stat.assets.bets, courses: stat.assets.courses };
  deepMerge(stat, part);
  if (Array.isArray(part.hooks)) stat.hooks = mergeHooks(prevHooks, part.hooks);
  if (part.where && Array.isArray(part.where.loreUids)) stat.where.loreUids = [...new Set([...prevLore, ...part.where.loreUids])];
  else if (prevLore.length) stat.where.loreUids = prevLore;
  if (Array.isArray(part.quests)) stat.quests = mergeById(prevQuests, part.quests);
  if (part.world) {
    if (Array.isArray(part.world.news) && part.world.news.length) {
      const newsMap = new Map<string, StatData['world']['news'][number]>();
      for (const n of prevWorld.news) newsMap.set(n.press + '|' + n.day + '|' + n.title, n);
      for (const n of part.world.news) newsMap.set(n.press + '|' + n.day + '|' + n.title, structuredClone(n));
      stat.world.news = [...newsMap.values()];
    } else {
      stat.world.news = prevWorld.news;
    }
    stat.world.nightKings = mergeById(prevWorld.nightKings, part.world.nightKings);
    stat.world.secrets = Array.isArray(part.world.secrets) && part.world.secrets.length
      ? [...new Set([...prevWorld.secrets, ...part.world.secrets])]
      : prevWorld.secrets;
  }
  if (part.assets) {
    stat.assets.homes = mergeById(prevAssets.homes, part.assets.homes);
    stat.assets.bills = mergeById(prevAssets.bills, part.assets.bills);
    stat.assets.contracts = mergeById(prevAssets.contracts, part.assets.contracts);
    stat.assets.debts = mergeById(prevAssets.debts, part.assets.debts);
    stat.assets.bets = mergeById(prevAssets.bets, part.assets.bets);
    stat.assets.courses = mergeById(prevAssets.courses, part.assets.courses);
  }
}
/** project(state, registry)：由旧引擎、领域投影与叙事子树合成 stat_data。纯函数。 */
export function project(input: ProjectInput): LinkedStat {
  const stat = blankStat(input.mode);
  deepMerge(stat, input.legacy);
  for (const part of input.partials ?? []) mergePartial(stat, part);
  if (input.acts) stat._acts = structuredClone(input.acts);
  const narrative = narrativeOf(input.v2);
  stat._rev = input.rev;
  stat._base = input.base;
  stat._mode = input.mode;
  stat._engine = STAT_ENGINE;
  if (input.anchor) stat._anchor = { ...input.anchor };
  // 叙事子树：表情、正文登记的人物、任务线、钩子、裁决与待确认。
  stat.pc.expression = narrative.pcExpression;
  const names = (stat._names ??= {});
  const here = [stat.where.room, stat.where.building, stat.where.district, stat.where.settlement, stat.where.city].filter(Boolean) as string[];
  // 与 worldPlace 对齐，野地人物按本次探索的场景编号归属，不能跨野地串场。
  const field = stat.where.wild && stat.where.tags.find(tag => tag.startsWith('field.'));
  if (field) here.push(field);
  for (const p of stat.present) if (narrative.faces[p.id]) p.expression = narrative.faces[p.id]!;
  for (const p of stat.party) {
    if (narrative.faces[p.id]) p.expression = narrative.faces[p.id]!;
    if (narrative.moods[p.id]) p.mood = narrative.moods[p.id]!;
  }
  for (const npc of Object.values(narrative.npcs)) {
    names[npc.id] = npc.name;
    const atHere = !npc.place || here.includes(npc.place);
    if (!atHere || stat.present.some(p => p.id === npc.id)) continue;
    // 正文登记的人物在登记地点重新出现，下次再来还在。
    if (npc.createdRev >= input.rev - 1 || npc.place && here.includes(npc.place))
      stat.present.push({ id: npc.id, name: npc.name, role: npc.role, race: npc.race ?? '', attitude: npc.attitude,
        expression: npc.expression, talkable: true, secretTag: null });
  }
  for (const q of Object.values(narrative.quests)) if (!stat.quests.some(x => x.id === q.id)) stat.quests.push({ id: q.id, title: q.title, stage: q.stage, next: q.next });
  stat.hooks = mergeHooks(stat.hooks, narrative.hooks);
  stat.verdict = narrative.verdict.length ? narrative.verdict : stat.verdict;
  stat.pending = narrative.pending.length ? narrative.pending : stat.pending;
  const cleanDelveNotice = (text: string) => text
    .replace(/发现([\u4e00-\u9fff]+)·([a-z0-9]{1,3})(?=，暗龄)/g, (_, name: string, s: string) => '发现' + name + '·第 ' + (parseInt(s, 36) + 1) + ' 号')
    .replace(/([\u4e00-\u9fff]+)·([a-z0-9]{1,3})(?=通关，最深暗龄)/g, (_, name: string, s: string) => name + '·第 ' + (parseInt(s, 36) + 1) + ' 号');
  if (narrative.mapQueue.length) stat._map = narrative.mapQueue.map(m => cleanDelveNotice(m.text));
  if (narrative.notes.length) stat._notes = narrative.notes.slice(-8).map(n => n.text);
  stat._ids = { ...(stat._ids ?? {}), ...availableIds(stat) };
  if (input.registry) enrichFromRegistry(stat, input.registry);
  stat.time.tick = ((Math.trunc(Number(stat.time.tick) || 0) % TICKS_PER_DAY) + TICKS_PER_DAY) % TICKS_PER_DAY;
  stat.pack.zhan = Math.max(0, Math.round(Number(stat.pack.zhan) || 0));
  // 不泄露遗物来历与未鉴定的真伪底账（S1 #111）。
  stat.pack.relics = stat.pack.relics.map(r => ({
    id: r.id, usedToday: !!r.usedToday, appraised: !!r.appraised, ...(r.appraised && r.fake !== undefined ? { fake: !!r.fake } : {}),
  }));
  stat.pc.sanity.band = bandOf(stat.pc.sanity.cur, stat.pc.sanity.cap || 100);
  return fitStatData(stat);
}
/** 从注册表补齐名称、语感与按需世界书 uid。全部按数据查找，不按实体 id 分支。 */
export function enrichFromRegistry(stat: LinkedStat, reg: WorldRegistry): void {
  const names = (stat._names ??= {});
  const city = stat.where.city ? reg.cities.get(stat.where.city) : undefined;
  const nation = (stat.where.nation ? reg.nations.get(stat.where.nation) : undefined) ?? (city?.nationId ? reg.nations.get(city.nationId) : undefined);
  if (city) {
    names[city.id] = city.name + '（' + city.alias + '）';
    for (const d of city.districts) names[d.id] ??= d.name;
    for (const b of city.buildings) names[b.id] ??= b.name;
    for (const p of city.properties) names[p.id] ??= p.name;
    if (!stat.where.nation && city.nationId) stat.where.nation = city.nationId;
  }
  if (nation) names[nation.id] ??= nation.name;
  const region = stat.where.wild?.regionId ? reg.regions.get(stat.where.wild.regionId) : undefined;
  if (region) names[region.id] ??= region.name;
  // 语感：城市 → 国家 → 地区语感表，最后才用通用默认。
  if (!stat.where.style) {
    const style = city?.narrativeStyle ?? nation?.narrativeStyle;
    if (style) stat.where.style = { id: style.id, tonePrompt: style.tonePrompt };
  }
  // 按需世界书：城市/国家/地区 → 神 → 种族 → 遗物 → 怪物（越靠后越先被预算裁掉）。
  const uids: number[] = [...(stat.where.loreUids ?? [])];
  const push = (refs?: { uid: number }[] | { uid: number }) => { for (const r of Array.isArray(refs) ? refs : refs ? [refs] : []) uids.push(r.uid); };
  push(city?.lore); push(nation?.lore); push(region?.lore);
  for (const extra of city?.narrativeStyle?.extraLoreUids ?? []) uids.push(extra);
  const deities = new Set([stat.pc.faith.primary, ...Object.keys(stat.pc.faith.depth)].filter(Boolean) as string[]);
  for (const d of deities) { const def = reg.deities.get(d); if (def) { push(def.lore); names[d] ??= def.name; } }
  const race = reg.races.get(stat.pc.race);
  if (race) {
    push(race.lore); names[race.id] ??= race.name;
    if (stat.pc.lineage) {
      const lin = race.lineages?.find(l => l.id === stat.pc.lineage);
      if (lin) names[lin.id] ??= lin.name;
    }
  }
  for (const r of stat.pack.relics) { const def = reg.relics.get(r.id); if (def) { push(def.lore); names[r.id] ??= def.name; } }
  for (const w of stat.pack.weapons) { const def = reg.weapons.get(w.id); if (def) names[w.id] ??= def.name; }
  for (const it of stat.pack.items) { const def = reg.items.get(it.id); if (def) names[it.id] ??= def.name; }
  for (const h of stat.assets.homes) { const def = reg.properties.get(h.id); if (def) names[h.id] ??= def.name; }
  for (const c of stat.assets.courses) { const def = reg.courses.get(c.id); if (def) names[c.id] ??= def.name; }
  for (const b of stat.assets.bets) { const def = reg.casinoGames.get(b.game); if (def) names[b.game] ??= def.name; }
  for (const n of stat.world.news) {
    const pr = reg.presses.get(n.press); if (pr) names[n.press] ??= pr.name;
    const ct = reg.cities.get(n.city); if (ct) names[n.city] ??= ct.name;
  }
  for (const cw of Object.values(stat.world.cities)) {
    for (const cr of cw.crises) { const def = reg.crises.get(cr.id); if (def?.title) names[cr.id] ??= def.title; }
  }
  const pools = stat._ids;
  if (pools) {
    const fill = <T extends { name: string }>(ids: string[] | undefined, map: Map<string, T>) => {
      for (const id of ids ?? []) { const def = map.get(id); if (def) names[id] ??= def.name; }
    };
    if (stat.where.zone === 'opening') {
      fill(pools.cities, reg.cities); fill(pools.races, reg.races);
      for (const race of reg.races.values()) for (const branch of race.lineages ?? []) names[branch.id] ??= branch.name;
    }
    fill(pools.goods, reg.weapons); fill(pools.goods, reg.ammo); fill(pools.goods, reg.armor);
    fill(pools.spells, reg.spells); fill(pools.deities, reg.deities);
    fill(pools.goods, reg.items); fill(pools.facilities, reg.facilities); fill(pools.jobs, reg.jobs);
    fill(pools.courses, reg.courses); fill(pools.games, reg.casinoGames); fill(pools.properties, reg.properties);
    fill(pools.lines, reg.lines); fill(pools.orgs, reg.orgs);
  }
  for (const p of [...stat.present, ...(stat._ids?.foes ?? []).map(id => ({ id }))]) {
    const mon = reg.monsters.get(p.id) ?? reg.monsters.get((p as { race?: string }).race ?? '');
    if (mon) { push(mon.lore); names[mon.id] ??= mon.name; }
  }
  for (const nk of stat.world.nightKings) { const def = reg.nightKings.get(nk.id); if (def) { push(def.lore); names[nk.id] ??= def.name; } }
  stat.where.loreUids = [...new Set(uids)];
  for (const p of stat.present) { const r = reg.races.get(p.race); if (r) names[r.id] ??= r.name; }
}
/** 本轮可用 id 清单：模型只能用这些 id 或 "new"。 */
export function availableIds(stat: LinkedStat): IdPools {
  const people = ['pc', 'self', ...stat.present.map(p => p.id), ...stat.party.map(p => p.id)];
  const places = [stat.where.district, stat.where.building, stat.where.room, stat.where.city, stat.where.settlement].filter(Boolean) as string[];
  const merged = (key: string, list: string[]) => [...new Set([...(stat._ids?.[key] ?? []), ...list])];
  return {
    people: merged('people', people),
    places: merged('places', places),
    pack: merged('pack', [...stat.pack.items.map(i => i.id), ...stat.pack.weapons.map(w => w.id), ...stat.pack.relics.map(r => r.id)]),
    weapons: merged('weapons', stat.pack.weapons.map(w => w.id)),
    relics: merged('relics', stat.pack.relics.map(r => r.id)),
    homes: merged('homes', stat.assets.homes.map(h => h.id)),
    ...(stat._ids?.courses?.length ? { courses: merged('courses', stat.assets.courses.map(c => c.id)) } : {}),
    quests: merged('quests', stat.quests.map(q => q.id)),
    acts: merged('acts', (stat._acts ?? []).map(a => a.id)),
  };
}
/** 序列化后不超过 24 KB；完整历史留在 SQLite。超限时先裁历史与全局辅助，最后才动在场者与本城编号（R9-5）。 */
export function fitStatData<T extends LinkedStat>(stat: T): T {
  stat.present = stat.present.slice(0, LIMITS.present);
  stat.party = stat.party.slice(0, LIMITS.party);
  stat.world.news = stat.world.news.slice(-LIMITS.news);
  stat.hooks = stat.hooks.slice(0, LIMITS.hooks);
  stat.pending = stat.pending.slice(-LIMITS.pending);
  stat.quests = stat.quests.slice(-LIMITS.quests);
  if (stat._acts) {
    stat._acts = stat._acts.slice(0, LIMITS.acts);
    if (stat._ids) stat._ids.acts = stat._acts.map(a => a.id);
  }
  const size = () => Buffer.byteLength(JSON.stringify(stat), 'utf8');
  const localIds = () => new Set([
    stat.where.nation, stat.where.city, stat.where.settlement, stat.where.district, stat.where.building, stat.where.room,
    stat.pc.race, stat.pc.lineage, stat.pc.faith.primary,
    ...Object.keys(stat.pc.faith.depth),
    ...stat.present.flatMap(p => [p.id, p.race]),
    ...stat.party.flatMap(p => [p.id, p.race]),
    ...stat.pack.items.map(i => i.id), ...stat.pack.weapons.map(w => w.id), ...stat.pack.relics.map(r => r.id),
    ...stat.assets.homes.map(h => h.id), ...stat.assets.courses.map(c => c.id), ...stat.assets.bets.map(b => b.game),
    ...(stat._ids?.foes ?? []), ...(stat._ids?.courses ?? []), ...(stat._ids?.games ?? []), ...(stat._ids?.lines ?? []),
    ...(stat._ids?.properties ?? []), ...(stat._ids?.facilities ?? []), ...(stat._ids?.deities ?? []), ...(stat._ids?.spells ?? []),
    ...(stat._ids?.places ?? []), ...(stat._ids?.cities ?? []), ...(stat._ids?.races ?? []), ...(stat._ids?.lineages ?? []),
  ].filter(Boolean) as string[]);
  const steps: (() => void)[] = [
    () => { stat.world.news = stat.world.news.slice(-5).map(n => { const { body: _b, ...rest } = n; return rest; }); },
    () => { const here = stat.where.city; stat.world.cities = here && stat.world.cities[here] ? { [here]: stat.world.cities[here]! } : {}; },
    () => { stat.verdict = stat.verdict.slice(-8); stat.world.secrets = stat.world.secrets.slice(-8); stat.assets.contracts = stat.assets.contracts.slice(-8); },
    () => { if (stat._notes) stat._notes = stat._notes.slice(-4); stat.quests = stat.quests.slice(-4); },
    () => { if (stat._names) { const keep = localIds(); stat._names = Object.fromEntries(Object.entries(stat._names).filter(([k]) => keep.has(k))); } },
    () => { stat.world.news = []; stat.world.secrets = stat.world.secrets.slice(-4); },
    () => { if (stat._acts) { stat._acts = stat._acts.slice(0, 16); if (stat._ids) stat._ids.acts = stat._acts.map(a => a.id); } },
    () => { if (stat._ids) { for (const k of ['goods', 'jobs', 'orgs', 'mods', 'presses']) { const list = stat._ids[k]; if (list && list.length > 24) stat._ids[k] = list.slice(0, 24); } } },
    () => { if (stat._names) { const keep = new Set([...localIds()].filter(id => !(stat._ids?.places?.slice(24) ?? []).includes(id))); stat._names = Object.fromEntries(Object.entries(stat._names).filter(([k]) => keep.has(k))); } },
    () => { if (stat._ids?.places && stat._ids.places.length > 40) stat._ids.places = stat._ids.places.slice(0, 40); },
    () => { stat.present = stat.present.slice(0, 8); },
  ];
  for (const step of steps) { if (size() <= STAT_LIMIT_BYTES) break; step(); }
  return stat;
}
/** 结构校验：J1 回写前与 bridge 采信 adopt 快照前都调用。 */
export function validateStatData(value: unknown): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  const s = value as Partial<LinkedStat> | null;
  if (!isPlain(s)) return { ok: false, errors: ['不是对象'] };
  if (s._schema !== STAT_SCHEMA) errors.push('_schema 不匹配');
  for (const k of ['_rev', '_base'] as const) if (!Number.isSafeInteger(s[k]) || (s[k] as number) < 0) errors.push(k + ' 无效');
  if (s._mode !== 'linked' && s._mode !== 'tavern') errors.push('_mode 无效');
  if (s._notes !== undefined && (!Array.isArray(s._notes) || !s._notes.every(x => typeof x === 'string'))) errors.push('_notes 无效');
  const need: [string, (v: unknown) => boolean][] = [
    ['time', isPlain], ['where', isPlain], ['pc', isPlain], ['pack', isPlain], ['assets', isPlain], ['world', isPlain],
    ['party', Array.isArray], ['present', Array.isArray], ['quests', Array.isArray], ['hooks', Array.isArray], ['verdict', Array.isArray], ['pending', Array.isArray],
  ];
  for (const [k, test] of need) if (!test((s as Record<string, unknown>)[k])) errors.push(k + ' 缺失或类型错误');
  if (isPlain(s.time)) {
    if (!Number.isInteger(s.time.tick) || s.time.tick < 0 || s.time.tick >= TICKS_PER_DAY) errors.push('time.tick 越界');
    if (typeof s.time.clock !== 'string' || !/^\d{2}:\d{2}$/.test(s.time.clock)) errors.push('time.clock 格式');
  }
  if (isPlain(s.where) && !['bright', 'dim', 'dark', 'pitch'].includes(String(s.where.lit))) errors.push('where.lit 无效');
  if (isPlain(s.pc) && isPlain(s.pc.sanity) && !SANITY_BANDS.some(b => b.band === s.pc!.sanity.band)) errors.push('pc.sanity.band 无效');
  if (isPlain(s.pack) && (!Number.isSafeInteger(s.pack.zhan) || s.pack.zhan < 0)) errors.push('pack.zhan 应为非负整数厘');
  if (Array.isArray(s.present) && s.present.length > LIMITS.present) errors.push('present 超过 ' + LIMITS.present);
  if (Array.isArray(s.hooks) && s.hooks.length > LIMITS.hooks) errors.push('hooks 超过 ' + LIMITS.hooks);
  if (Buffer.byteLength(JSON.stringify(s), 'utf8') > STAT_LIMIT_BYTES) errors.push('超过 24 KB');
  return { ok: !errors.length, errors };
}
/** 当前情境标签，决定协议列出哪些 op。 */
export function stageOf(stat: StatData): string[] {
  const tags = new Set<string>(['always', stat.where.zone]);
  if (stat.where.zone === 'opening') return ['opening', 'always'];
  if (!stat.where.wild&&(stat.where.room || stat.where.zone === 'interior')) tags.add('interior');
  if (stat.where.city) tags.add('city');
  if (stat.where.lit === 'dark' || stat.where.lit === 'pitch') tags.add('dark');
  if (stat.where.zone === 'wild'||stat.where.wild) tags.add('wild');
  if ((stat.depth?.delve as {id?:string}|undefined)?.id) tags.add('delve');
  if (stat.hooks.some(h => h.kind === 'combat') || (stat as LinkedStat)._stage?.includes('combat')) tags.add('combat');
  for (const extra of (stat as LinkedStat)._stage ?? []) tags.add(extra);
  if (stat.assets.homes.length) tags.add('home');
  return [...tags];
}

// ===== 共享提示分段源（独立模式直接调用；card.ts 以同一函数源码导出 EJS）=====
// 以下函数会被 toString 序列化进世界书：只能使用参数，不得引用模块内其他名字；
// 源码与字符串里不出现连续两个花括号，也不写酒馆占位符。
export interface SpData {
  v: string; schema: string; defaultTone: string; seasons: string[]; daysPerSeason: number; maxLore: number;
  lore: { u: number; n: string; k: string[]; c: boolean }[];
  ops: { op: string; tier: number; label: string; sig: string; scope: string[] }[];
  expressions: string[];
}
export function spData(book: LoreBook = loadLoreBook()): SpData {
  const sigOf = (s: OpSpec) => {
    const entries = Object.entries(s.fields);
    const req = entries.filter(([, f]) => f.required).map(([k]) => k);
    const opt = entries.filter(([, f]) => !f.required).slice(0, 3).map(([k]) => k + '?');
    return s.op + '{' + [...req, ...opt].join(',') + '}';
  };
  return {
    v: STAT_ENGINE, schema: STAT_SCHEMA, defaultTone: DEFAULT_TONE, seasons: DEFAULT_SEASONS, daysPerSeason: DAYS_PER_SEASON, maxLore: LIMITS.lore,
    lore: loreIndex(book), expressions: [...STANDARD_EXPRESSIONS],
    ops: OP_SPECS.map(s => ({ op: s.op, tier: s.tier, label: s.label, sig: sigOf(s), scope: s.scope })),
  };
}

/** 公共函数库。独立模式与 EJS 共用。 */
export function makeSp(D: any): any {
  const LIGHT: any = { bright: '明亮', dim: '昏暗', dark: '黑暗', pitch: '伸手不见五指' };
  const ZONE: any = { city: '城内', settlement: '聚落', wild: '城外野地（永夜）', road: '旅途中', sea: '海上', underground: '地底', interior: '室内', opening: '开局' };
  const BAND: any = {
    steady: '镇定',
    shaken: '动摇：手在抖，会听错声音、看错距离',
    danger: '危险：思绪断续，偶尔失语，耳边有不存在的声音',
    breaking: '濒临崩溃：发抖、失语，难以分辨真假',
    nightmare: '梦魇已现：只有旅人自己看得见的怪物在逼近，它真的能致命',
  };
  const BAND_STYLE: any = {
    steady: '',
    shaken: '旅人的感官开始出错：写手抖、迟疑和误判，但不要替旅人下结论。',
    danger: '笔调转为断续：写失语、幻听和不可靠的知觉，旁人只看到旅人的反应。',
    breaking: '笔调破碎：写颤抖、记忆缺口和难以分辨的真假，环境细节可以前后矛盾地闪回。',
    nightmare: '梦魇只出现在旅人的视野里，写得具体而致命；同伴与路人看不见它，只能从旅人的举止判断出了事。',
  };
  const lore = new Map();
  for (const e of D.lore) lore.set(Number(e.u), e);
  const sp: any = {
    v: D.v,
    ok(S: any) { return !!S && typeof S === 'object' && S._schema === D.schema; },
    arr(x: any) { return Array.isArray(x) ? x : []; },
    obj(x: any) { return x && typeof x === 'object' && !Array.isArray(x) ? x : {}; },
    cut(t: any, n: number) { const s = String(t == null ? '' : t); return s.length > n ? s.slice(0, n) + '…' : s; },
    tok(t: any) {
      const s = String(t || '');
      let cjk = 0, other = 0;
      for (const ch of s) { if (/[\u3000-\u9fff\uff00-\uffef]/.test(ch)) cjk++; else other++; }
      return cjk + Math.ceil(other / 4);
    },
    clip(t: any, budget: number) {
      const lines: any = String(t || '').split('\n');
      if (lines.length >= 2 && /^<[^/][^>]*>$/.test(lines[0]) && /^<\/[^>]+>$/.test(lines[lines.length - 1])) {
        const open = lines[0], close = lines[lines.length - 1];
        let total = sp.tok(open) + sp.tok(close) + 2;
        const out: any[] = [open];
        for (let i = 1; i < lines.length - 1; i++) {
          const line = lines[i];
          const cost = sp.tok(line) + 1;
          if (total + cost > budget) continue;
          total += cost;
          out.push(line);
        }
        out.push(close);
        return out.length > 2 ? out.join('\n').trim() : '';
      }
      let total = 0;
      const out: any[] = [];
      for (const line of lines) {
        const cost = sp.tok(line) + 1;
        if (total + cost > budget) break;
        total += cost;
        out.push(line);
      }
      return out.join('\n').trim();
    },
    name(S: any, id: any) {
      if (!id) return '';
      const names = sp.obj(S && S._names);
      return names[id] ? names[id] : String(id);
    },
    sentence(t: any) { const s = String(t || '').trim(); return /[。！？!?…]$/.test(s) ? s : s + '。'; },
    money(li: any) { const n = Math.round(Number(li) || 0); return (n / 100).toFixed(2).replace(/\.00$|(\.\d)0$/, '$1') + ' 盏'; },
    band(b: any) { return BAND[b] || BAND.steady; },
    bandStyle(b: any) { return BAND_STYLE[b] || ''; },
    light(l: any) { return LIGHT[l] || String(l || ''); },
    zone(z: any) { return ZONE[z] || String(z || ''); },
    style(S: any) { const st = S && S.where && S.where.style; return st && st.tonePrompt ? st.tonePrompt : D.defaultTone; },
    season(s: any) { const i = D.seasons.indexOf(s); return ['春', '夏', '秋', '冬'][i] || String(s || ''); },
    dayKey(text: any) {
      const m = /^(\d+)-([a-z_]+)-(\d+)$/.exec(String(text || ''));
      if (!m) return 0;
      return Number(m[1]) * D.seasons.length * D.daysPerSeason + Math.max(0, D.seasons.indexOf(m[2])) * D.daysPerSeason + Number(m[3]);
    },
    today(S: any) { const t = sp.obj(S.time); return sp.dayKey(t.year + '-' + t.season + '-' + t.day); },
    loreName(u: any) { const e = lore.get(Number(u)); return e ? e.n : ''; },
    loreSeen(u: any, recent: any) {
      const e = lore.get(Number(u));
      if (!e) return true;
      if (e.c) return true;
      const r = String(recent || '');
      return sp.arr(e.k).some((k: any) => k && r.indexOf(k) >= 0);
    },
    pickLore(S: any, env: any) {
      const out: any[] = [];
      for (const u of sp.arr(S.where && S.where.loreUids)) {
        const n = Number(u);
        if (!Number.isInteger(n) || out.indexOf(n) >= 0 || !lore.has(n)) continue;
        if (sp.loreSeen(n, env && env.recent)) continue;
        out.push(n);
        if (out.length >= D.maxLore) break;
      }
      return out;
    },
    stage(S: any) {
      const w = sp.obj(S.where);
      if (w.zone === 'opening') return ['opening', 'always'];
      const tags = ['always', w.zone];
      if (!w.wild&&(w.room || w.zone === 'interior')) tags.push('interior');
      const property=sp.arr(S.assets && S.assets.homes).find((h:any)=>h.id===w.building);
      for(const key of sp.arr(property && property.mods)) tags.push(String(key).replace(/^mod[.]/,''));
      for(const key of ['storefront','furnace_small','gallery','pen','arena']) if(sp.arr(w.tags).includes(key)) tags.push(key);
      if (S.depth && S.depth.arena && S.depth.arena.active) tags.push('arena');
      if (w.city) tags.push('city');
      if (w.wild) tags.push('wild');
      if (S.depth && S.depth.delve && S.depth.delve.id) tags.push('delve');
      if (w.lit === 'dark' || w.lit === 'pitch') tags.push('dark');
      if (property) tags.push('home');
      for (const x of sp.arr(S._stage)) tags.push(x);
      if (sp.arr(S.hooks).some((h: any) => h && h.kind === 'combat')) tags.push('combat');
      return tags;
    },
    opsFor(S: any) {
      const tags = sp.stage(S);
      return D.ops.filter((o: any) => o.scope.some((t: any) => tags.indexOf(t) >= 0));
    },
    people(S: any) {
      const rows: any[] = [];
      for (const p of sp.arr(S.present)) {
        const att = Number(p.attitude) || 0;
        rows.push(p.name + '（' + p.id + '，' + (p.role || '') + (p.race ? '，' + sp.name(S, p.race) : '') +
          '，态度' + (att > 0 ? '+' + att : String(att)) + '，表情 ' + (p.expression || 'neutral') + (p.talkable === false ? '，无法交谈' : '') + '）');
      }
      return rows;
    },
  };
  return sp;
}

/** 八个 SP 分段。render 只读 S（stat_data）、sp（公共函数）与 env（本轮环境），返回纯文本。 */
export interface SpSegment {
  key: string; title: string; decorators: string[]; position: number; depth: number; order: number; budget: number; lore?: boolean;
  render: (S: any, sp: any, env: any) => string;
}
export const SP_SEGMENTS: SpSegment[] = [
  { key: 'lib', title: 'SP·公共函数', decorators: ['@@generate_before', '@@always_enabled'], position: 0, depth: 4, order: -10, budget: 0,
    render: () => '' },
  { key: 'tone', title: 'SP·叙事基调', decorators: ['@@preprocessing'], position: 0, depth: 4, order: 1, budget: 210,
    render: (S: any, sp: any) => {
      const pc = sp.obj(S.pc), band = sp.obj(pc.sanity).band;
      const imprints = sp.arr(sp.obj(pc.faith).imprints);
      const rows = ['<叙事基调>', '文风：' + sp.sentence(sp.style(S)),
        '写成连贯的文学正文：环境、动作、多人对话与氛围都由你写，可以写天气、光照、气味与价钱的说法；账目与结果以引擎为准。',
        '承接旅人刚做或刚说的事，再写在场者的反应。旅人的台词、心意和下一步决定留给玩家。人物只知道亲历或听来的事。'];
      if (S.where && S.where.zone === 'wild') rows.push('城门外是永夜：四季照常，太阳永不升起；黑暗是未经观测的混沌。');
      if (band && band !== 'steady') rows.push('旅人理智：' + sp.band(band) + '。' + sp.bandStyle(band));
      if (imprints.length) rows.push('信仰在性情上留下的痕迹：' + imprints.join('、') + '。写进习惯和反应，不必点明。');
      rows.push('</叙事基调>');
      return rows.join('\n');
    } },
  { key: 'scene', title: 'SP·现场', decorators: ['@@preprocessing'], position: 4, depth: 2, order: 10, budget: 910,
    render: (S: any, sp: any, env: any) => {
      const t = sp.obj(S.time), w = sp.obj(S.where), wx = sp.obj(t.weather);
      const rows = ['<现场>'];
      const ids = sp.obj(S._ids);
      const named = (x: any) => sp.name(S, x) === x ? x : sp.name(S, x) + '=' + x;
      const group = (label: string, list: any[], count: number) => {
        for (let i = 0; i < list.length; i += count) {
          const chunk: any[] = [];
          for (let j = i; j < list.length && j < i + count; j++) chunk.push(list[j]);
          rows.push(label + '：' + chunk.join('、') + '。');
        }
      };
      if (w.zone === 'opening') {
        rows.push('旅程尚未开始。旅人正在选择开局之地与身份；按旅人的选择铺开第一幕，用 begin 记下。');
        group('起点', sp.arr(ids.cities).map(named), 8);
        group('种族', sp.arr(ids.races).map(named), 7);
        group('支脉', sp.arr(ids.lineages).map(named), 9);
        rows.push('</现场>');
        return rows.join('\n');
      }
      rows.push('时间：夜历' + t.year + '年 ' + sp.season(t.season) + '季第' + t.day + '天 ' + t.clock + (t.clockCity ? '（' + sp.name(S, t.clockCity) + '钟）' : '') + '，天色 ' + (t.light || '') + '。');
      rows.push('天气：' + (wx.kind || '') + (wx.intensity ? '（强度 ' + wx.intensity + '）' : '') + (wx.indoor ? '，人在室内，只听得见或隔窗看得见' : '') + '。');
      const place = [w.nation, w.city, w.settlement, w.district, w.building, w.room].filter(Boolean).map((x: any) => sp.name(S, x));
      rows.push('所在：' + sp.zone(w.zone) + (place.length ? ' · ' + place.join(' › ') : '') + '。光照 ' + sp.light(w.lit) +
        (w.observed ? '，有人看着' : '，无人观测') + (w.civic ? '，在聚落内' : '，在聚落外') + '。');
      if (w.wild) rows.push(w.wild.anchored ? '这片野地已经插灯定路，重访会保留。' : '这片野地还没插灯，离开后再来路会重排。');
      if (sp.arr(w.tags).length) rows.push('现场：' + sp.arr(w.tags).join('、') + '。');
      const people = sp.people(S);
      rows.push('在场者：' + (people.length ? people.join('；') : '无') + '。');
      const party = sp.arr(S.party).map((p: any) => p.name + '（' + p.id + '，' + sp.band(p.band).split('：')[0] + '，' + (p.mood || '') + '）');
      if (party.length) rows.push('同行：' + party.join('；') + '。');
      if (sp.arr(S._map).length) rows.push('旅人刚在地图上做了：' + sp.arr(S._map).join('；') + '。正文自然承接，不要重演。');
      rows.push('编号参考：括号与等号后为已登记编号，pc 为旅人自己；新人物、手记、传闻、任务、新地点可写 new。其余本城已登记编号同样可用，由引擎规则核定。');
      // 不设每类固定条数上限（R9-1）：严格按“本轮提及 → 现场优先动作 → 本城核心域（敌情/课程/赌局/线路/房产/设施）→ 信仰/法术/可去地点 → 其余动作与目录”顺序全量排出。
      const rawRecent = String(env && env.recent || '');
      const userLine = rawRecent.split('\n')[0] || '';
      const pools: any = [
        ['foes', '敌情'], ['courses', '课程'], ['games', '赌局'], ['lines', '线路'],
        ['properties', '房产'], ['facilities', '设施'], ['deities', '可祈告'], ['spells', '法术'],
        ['places', '可去'], ['jobs', '工种'], ['orgs', '组织'], ['goods', '物品'],
      ];
      const focus = new Set();
      const matchIn = (text: string) => {
        if (!text) return;
        for (const [key] of pools) for (const id of sp.arr(ids[key])) {
          const full = String(sp.name(S, id));
          const short = full.split('（')[0];
          if (text.includes(id) || (short && text.includes(short)) || (full && text.includes(full))) focus.add(id);
        }
      };
      matchIn(userLine);
      matchIn(rawRecent);
      group('提及', [...focus].map(named), 4);
      const acts = sp.arr(S._acts);
      const hereIds = new Set([w.room, w.building].filter(Boolean));
      const actRank = (a: any) => {
        const op = sp.obj(a.op);
        const vals = Object.values(op);
        if (vals.some((v: any) => focus.has(v))) return 0;
        if (vals.some((v: any) => hereIds.has(v))) return 1;
        if (['cross', 'return', 'offer', 'keys'].indexOf(op.action) >= 0 || ['plant', 'unplant', 'ticket', 'attack', 'shoot', 'guard', 'flee'].indexOf(op.op) >= 0) return 1;
        return 2;
      };
      const fmtAct = (a: any) => a.id + ' ' + sp.cut(a.label, 30) + (a.fields ? '（' + Object.keys(a.fields).join(',') + '）' : '');
      const urgentActs = acts.filter((a: any) => actRank(a) <= 1).sort((a: any, b: any) => actRank(a) - actRank(b));
      const restActs = acts.filter((a: any) => actRank(a) > 1);
      group('现场动作', urgentActs.map(fmtAct), 3);
      for (const [key, label] of pools) {
        if (w.zone === 'wild' && ['goods', 'orgs', 'lines', 'jobs'].includes(key)) continue;
        const list = sp.arr(ids[key]).filter((id: any) => !focus.has(id) && sp.name(S, id) !== id);
        if (key === 'places' && restActs.length) {
          group(label, list.map(named), 4);
          group('其余动作', restActs.map(fmtAct), 3);
        } else {
          group(label, list.map(named), 4);
        }
      }
      rows.push('</现场>');
      return rows.join('\n');
    } },
  { key: 'pc', title: 'SP·旅人', decorators: ['@@preprocessing'], position: 4, depth: 2, order: 11, budget: 240,
    render: (S: any, sp: any) => {
      if (S.where && S.where.zone === 'opening') return '';
      const pc = sp.obj(S.pc), pack = sp.obj(S.pack), hp = sp.obj(pc.hp), st = sp.obj(pc.stamina), hunger = sp.obj(pc.hunger);
      const ratio = (o: any) => o.max ? o.cur / o.max : 1;
      const level = (r: number, words: any) => r >= 0.8 ? words[0] : r >= 0.5 ? words[1] : r >= 0.25 ? words[2] : words[3];
      const rows = ['<旅人>'];
      rows.push((pc.name || '旅人') + (pc.race ? '，' + sp.name(S, pc.race) + (pc.lineage ? '·' + sp.name(S, pc.lineage) : '') : '') + '。');
      const heat=Object.entries(sp.obj(pc.temper)).map(([id,n])=>id+' '+n+'%');
      if(heat.length) rows.push('火候 '+heat.join('、'));
      if(pc.nightmark) rows.push('夜蚀 '+pc.nightmark.value+'，夜痕 '+(sp.arr(pc.nightmark.marks).join('、')||'无')+(pc.nightmark.heir?'，夜嗣':''));
      if(pc.wanted) rows.push('当地通缉 '+(pc.wanted[S.where.settlement||S.where.city]||0)+' 级');
      const skills = Object.entries(sp.obj(pc.skills)).filter(([, v]) => Number(v) > 0);
      if (skills.length) rows.push('所长：' + skills.map(([k, v]) => sp.name(S, k) + ' ' + v).join('、') + '。');
      rows.push('身体：' + level(ratio(hp), ['无大碍', '带伤', '伤得不轻', '随时会倒下']) + '；体力' + level(ratio(st), ['充沛', '有些累', '疲惫', '透支']) +
        '；理智' + sp.band(sp.obj(pc.sanity).band).split('：')[0] + '。');
      const wounds = sp.arr(pc.wounds).map((w: any) => w.part + '·' + w.kind + '·' + w.grade + '级' + (w.bleeding ? '·在流血' : '') + (w.treated ? '·已处理' : ''));
      if (wounds.length) rows.push('伤势：' + wounds.join('；') + '。');
      rows.push('饥饿：今天吃了 ' + (hunger.mealsToday || 0) + ' 顿' + (hunger.debt ? '，欠着 ' + hunger.debt + ' 顿' : '') + (hunger.diet && hunger.diet !== 'meals' ? '，供能方式 ' + hunger.diet : '') + '。');
      const tag = (id: any) => sp.name(S, id) === id ? String(id) : sp.name(S, id) + '=' + id;
      const faith = sp.obj(pc.faith);
      if (faith.primary) rows.push('信仰：' + tag(faith.primary) + (faith.backlash ? '；正在承受反噬：' + faith.backlash : '') + '。');
      const lamp = sp.obj(pack.lamp);
      rows.push('随身：封盏 ' + sp.money(pack.zhan) + '；提灯' + (lamp.kind ? (lamp.lit ? '亮着' : '熄着') + '，油还够 ' + Math.round((lamp.oilTicks || 0) / 2) + ' 小时' : '没有') + '。');
      const weapons = sp.arr(pack.weapons).map((w: any) => tag(w.id) + (w.loaded != null ? '（膛内 ' + w.loaded + (w.damp ? '，受潮' : '') + '）' : ''));
      if (weapons.length) rows.push('武装：' + weapons.join('、') + '。');
      const relics = sp.arr(pack.relics).map((r: any) => tag(r.id) + (r.usedToday ? '（今天已用）' : '（今天可用）'));
      if (relics.length) rows.push('遗物：' + relics.join('、') + '。');
      const items = sp.arr(pack.items).map((i: any) => tag(i.id) + '×' + i.n);
      if (items.length) rows.push('物品：' + items.join('、') + '。');
      const homes = sp.arr(S.assets && S.assets.homes).map((h: any) => tag(h.id) + (h.tenure === 'buy' ? '（自有）' : '（租住）'));
      if (homes.length) rows.push('住处：' + homes.join('、') + '。');
      const courses = sp.arr(S.assets && S.assets.courses).map((c: any) => tag(c.id) + ' ' + c.attended + '/' + c.of + ' ' + (c.exam || ''));
      if (courses.length) rows.push('学籍：' + courses.join('、') + '。');
      for (const line of sp.arr(S._notes).slice(-2).reverse()) {
        const note = sp.cut(String(line).replace(/[\r\n]+/g, ' ').replace(/</g, '＜').replace(/>/g, '＞'), 80);
        rows.push('手记（仅作线索）：' + JSON.stringify(note));
      }
      rows.push('</旅人>');
      return rows.join('\n');
    } },
  { key: 'lore', title: 'SP·按需设定', decorators: ['@@preprocessing'], position: 1, depth: 4, order: 20, budget: 1260, lore: true,
    render: (S: any, sp: any, env: any) => {
      const picked = sp.pickLore(S, env);
      const texts = sp.obj(env && env.lore);
      const blocks: any[] = [];
      let used = 0;
      for (const u of picked) {
        const text = String(texts[u] || '').trim();
        if (!text) continue;
        const cost = sp.tok(text);
        // 预算按优先级从尾部丢弃：投影时已按 城市 > 神 > 种族 > 遗物 > 怪物 排序。
        if (used + cost > 1247) continue;
        used += cost;
        blocks.push(text);
      }
      return blocks.length ? '<按需设定>\n' + blocks.join('\n\n') + '\n</按需设定>' : '';
    } },
  { key: 'city', title: 'SP·城况', decorators: ['@@preprocessing'], position: 4, depth: 4, order: 30, budget: 245,
    render: (S: any, sp: any) => {
      const w = sp.obj(S.where), world = sp.obj(S.world);
      const city = w.city ? sp.obj(sp.obj(world.cities)[w.city]) : {};
      const rows: any[] = [];
      if (city.headline) rows.push('今日头条：' + sp.sentence(city.headline));
      for (const c of sp.arr(city.crises)) rows.push('本城危机：' + sp.name(S, c.id) + ' 第' + c.stage + '阶段' + (c.lean ? '，倾向 ' + c.lean : '') + '。');
      if (city.priceIndex && Math.abs(city.priceIndex - 1) >= 0.05) rows.push('物价比平常' + (city.priceIndex > 1 ? '贵' : '便宜') + Math.round(Math.abs(city.priceIndex - 1) * 100) + '%。');
      const today = sp.today(S);
      const news = sp.arr(world.news).filter((n: any) => sp.dayKey(n.arrives) <= today).slice(-4);
      for (const n of news) rows.push('报上（' + sp.name(S, n.press) + '，' + n.day + ' 发自' + sp.name(S, n.city) + '）：' + sp.sentence(n.title));
      const omens = sp.arr(world.nightKings).filter((k: any) => k.known && k.lastOmen);
      for (const k of omens) rows.push('夜王的征兆：' + sp.name(S, k.id) + ' · ' + k.lastOmen + '。');
      return rows.length ? '<城况>\n' + rows.join('\n') + '\n</城况>' : '';
    } },
  { key: 'hooks', title: 'SP·钩子与裁决', decorators: ['@@preprocessing'], position: 4, depth: 0, order: 40, budget: 270,
    render: (S: any, sp: any) => {
      const rows: any[] = [];
      const hooks = sp.arr(S.hooks);
      for (const h of hooks.filter((h: any) => h.must)) rows.push('本轮必须在正文中呈现：' + h.text);
      for (const p of sp.arr(S.pending)) rows.push('等待旅人确认 ' + p.id + '：' + p.say + '（不要替旅人确认，也不要写成已经发生）');
      const verdict = sp.arr(S.verdict);
      if (verdict.length) {
        rows.push('上轮世界变动的实际结果（正文须与之一致，被否决的事没有发生）：');
        for (const v of verdict.slice(-8)) rows.push('- ' + v.op + (v.ok ? ' 成立' : ' 未成立') + (v.why ? '：' + v.why : ''));
      }
      for (const h of hooks.filter((h: any) => !h.must)) {
        const parts = h.kind === 'read_more' ? String(h.text || '').split(/\s+(?=〔)/) : [String(h.text || '')];
        for (const part of parts) if (part) rows.push('可以呈现：' + part);
      }
      return rows.length ? '<钩子与裁决>\n' + rows.join('\n') + '\n</钩子与裁决>' : '';
    } },
  { key: 'protocol', title: 'SP·输出协议', decorators: ['@@preprocessing'], position: 4, depth: 0, order: 99, budget: 665,
    render: (S: any, sp: any) => {
      const ops = sp.opsFor(S);
      const t0 = ops.filter((o: any) => o.tier === 0), t1 = ops.filter((o: any) => o.tier === 1), t2 = ops.filter((o: any) => o.tier === 2);
      const tags = sp.stage(S);
      const local = new Set(sp.arr(S._acts).map((a: any) => a.op && a.op.op));
      const core = new Set(['move', 'home', 'rent_home', 'gamble', 'cast', 'leave', 'join', 'city', 'buy', 'talk', 'time']);
      const score = (o: any) => (local.has(o.op) ? 2 : 0) + (core.has(o.op) ? 1 : 0);
      const rank = (list: any[]) => [...list].sort((a: any, b: any) => score(b) - score(a));
      const short = new Set<string>();
      const pack = (prefix: string, list: any[], perLine: number) => {
        const out: string[] = [];
        for (let i = 0; i < list.length; i += perLine) {
          const chunk: string[] = [];
          for (let j = i; j < list.length && j < i + perLine; j++) {
            const op=list[j];
            chunk.push(short.has(op.op)?op.sig.replace(/,?[a-zA-Z_]+[?]/g,''):op.sig);
          }
          out.push((i === 0 ? prefix : '  ') + chunk.join(' '));
        }
        return out;
      };
      const inTown = tags.indexOf('city') >= 0 || tags.indexOf('settlement') >= 0 || tags.indexOf('home') >= 0;
      const protocol = () => [
        '<输出协议>',
        '先写正文，末尾附 <world_ops>JSON数组</world_ops>，只写本轮变动或意图，无变动写 []；数值以引擎为准，勿改 stat_data。',
        '用已登记编号，新建人物/手记/传闻/任务/地点写 "new"；现场动作可写 {"op":"act","id":"act.N"} 并补参数（编号限本轮）。',
        '例：<world_ops>[{"op":"move","to":"…"},{"op":"time","minutes":20}]</world_ops>；表情：neutral/smile/laugh/worry/anger/fear/sad/pain。',
        ...(tags.indexOf('opening') >= 0 ? ['开局 begin{city?,settlement?,race?,lineage?,name?,origin?,deity?,avatar?,affinity?}'] : []),
        ...(inTown ? ['置业/长租：move 到房产→home{property,action:"view",tenure:"buy"|"rent"}→home{property,action:"offer",amount?}→到公证所提 buy_home/rent_home；跨城坐车船用 ticket{line,to?}（两端唯一可省to），voyage 为远洋赌局/航次。'] : []),
        ...(tags.indexOf('city') >= 0 || tags.indexOf('casino') >= 0 ? ['赌局：gamble{game,zhan}开局；续局 action=hit|stand|double|challenge|swap|hold|collect|fold。'] : []),
        ...(tags.indexOf('dark') >= 0 || tags.indexOf('wild') >= 0 ? ['施法须暗处无人观测，technique=back|eyes|cloak|shade|corner|ruler。'] : []),
        ...(local.has('forge')||tags.includes('interior')?['合铸、刻铭覆盖、蜕技和解雇羁绊同伴须确认。']:[]),
        ...pack('叙事(T0)：', rank(t0), 12),
        ...pack('高危(T2，只写意图待确认，勿写成已办妥)：', rank(t2), 12),
        ...pack('结算(T1)：', rank(t1), 12),
        '</输出协议>',
      ];
      // 先省略远离当前操作的可选参数，仍列出所有适用动词、必填字段和确认级别。
      let rows=protocol();
      for(const op of rank(ops).reverse()) {
        if(rows.reduce((cost:number,line:string)=>cost+sp.tok(line)+1,0)<=665) break;
        if(core.has(op.op)||!op.sig.includes('?')) continue;
        short.add(op.op);
        rows=protocol();
      }
      return rows.join('\n');
    } },
];

export interface RenderEnv { mode: 'linked' | 'tavern' | 'independent'; recent?: string; lore?: Record<number, string> }
/** 独立模式：用同一份分段源拼提示。 */
export function renderSegments(stat: StatData, env: RenderEnv, book: LoreBook = loadLoreBook()): { key: string; title: string; text: string }[] {
  const sp = makeSp(spData(book));
  if (!sp.ok(stat)) return [];
  const lore: Record<number, string> = { ...(env.lore ?? {}) };
  for (const uid of sp.pickLore(stat, env)) lore[uid] ??= loreText(uid, book);
  const out: { key: string; title: string; text: string }[] = [];
  for (const seg of SP_SEGMENTS) {
    if (!seg.budget) continue;
    const text = sp.clip(seg.render(stat, sp, { ...env, lore }), seg.budget);
    if (text) out.push({ key: seg.key, title: seg.title, text });
  }
  return out;
}
export function renderPrompt(stat: StatData, env: RenderEnv, book?: LoreBook): string {
  return renderSegments(stat, env, book).map(s => s.text).join('\n\n');
}

// ===== EJS 导出（card.ts 调用）=====
/** 去掉会被酒馆宏吞掉的连续花括号。 */
export function macroSafe(code: string): string {
  let out = code;
  while (/\{\{|\}\}/.test(out)) out = out.replace(/\{\{/g, '{ {').replace(/\}\}/g, '} }');
  return out.replace(/<(user|char|bot)>/giu, '< $1 >');
}
/** 序列化共享函数。运行器已去掉类型标注；再保险地清理参数与局部变量的简单标注。 */
export function serialize(fn: (...args: any[]) => unknown): string {
  return fn.toString().replace(/([\w)\]])\s*:\s*(?:any|number|string)(?:\[\])?(?=\s*[,)=;{])/g, '$1');
}
export interface EjsEntry { title: string; content: string; position: number; depth: number; order: number; constant: true; key: string[] }
export function ejsEntries(book: LoreBook = loadLoreBook()): EjsEntry[] {
  const data = JSON.stringify(spData(book));
  const lib = '(' + serialize(makeSp) + ')';
  const boot = 'const spGen = typeof runType !== \'undefined\' && runType === \'generate\';\n' +
    'const spType = String((typeof generateType === \'undefined\' ? \'normal\' : generateType) || \'normal\').trim().toLowerCase();\n' +
    'const spStat = spGen && spType !== \'quiet\' ? getvar(\'stat_data\', { defaults: null }) : null;\n' +
    'const spLib = (typeof SP !== \'undefined\' && SP && SP.v === ' + JSON.stringify(STAT_ENGINE) + ') ? SP : ' + lib + '(' + data + ');\n';
  return SP_SEGMENTS.map(seg => {
    let content: string;
    if (seg.key === 'lib') {
      content = seg.decorators.join('\n') + '\n<%_ {\n' +
        '// 公共函数：sp.ok/clip/tok/name/money/band/style/pickLore/opsFor 等。只定义，不输出。\n' +
        'define(\'SP\', ' + lib + '(' + data + '));\n} _%>\n';
    } else {
      const fetchLore = seg.lore ? 'for (const spU of spLib.pickLore(spStat, spEnv)) { try { spEnv.lore[spU] = await getwi(spLib.loreName(spU)); } catch (spE) { spEnv.lore[spU] = \'\'; } }\n' : '';
      content = seg.decorators.join('\n') + '\n<%_ {\n' + boot +
        'if (spStat && spLib.ok(spStat)) {\n' +
        'const spRecent = [typeof lastUserMessage !== \'undefined\' ? lastUserMessage : \'\', typeof lastCharMessage !== \'undefined\' ? lastCharMessage : \'\'].join(\'\\n\');\n' +
        'const spEnv = { mode: spStat._mode, recent: spRecent, lore: {} };\n' + fetchLore +
        'const spOut = spLib.clip((' + serialize(seg.render) + ')(spStat, spLib, spEnv), ' + seg.budget + ');\n' +
        'if (spOut) { _%>\n<%- spOut %>\n<%_ }\n}\n} _%>\n';
    }
    return { title: seg.title, content: macroSafe(content), position: seg.position, depth: seg.depth, order: seg.order, constant: true, key: [] };
  });
}

/** 正文显示时把 <world_ops> 折叠；较早楼层发给模型时去掉它以省 token。 */
export function regexScripts() {
  const base = { trimStrings: [], substituteRegex: 0, disabled: false, runOnEdit: true, minDepth: null, maxDepth: null };
  return [
    { ...base, id: 'b0a7c5e2-6f31-4c1b-9c55-soulopsfold01', scriptName: 'SP·折叠世界变动',
      findRegex: '/<world_ops>([\\s\\S]*?)(?:<\\/world_ops>|$)/g',
      replaceString: '<details class="soul-ops"><summary>〔世界变动〕</summary>\n\n```json\n$1\n```\n</details>',
      placement: [2], markdownOnly: true, promptOnly: false },
    { ...base, id: 'b0a7c5e2-6f31-4c1b-9c55-soulopstrim01', scriptName: 'SP·旧楼层省略世界变动',
      findRegex: '/<world_ops>[\\s\\S]*?(?:<\\/world_ops>|$)/g', replaceString: '',
      placement: [2], markdownOnly: false, promptOnly: true, minDepth: 3 },
  ];
}
