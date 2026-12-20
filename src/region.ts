import type { World } from './rules.ts';
import { buildRoom, catalog, pose, roomSize, type Layout } from './layout.ts';
import { condition, rescueTicks } from './sanity.ts';
import { encounterView, ground, tracksAt } from './encounter.ts';
import { receipt, type Habitat } from './ecology.ts';
import { gateSignsAtBridge, heardWords } from './faith.ts';
import { crewAt, dispatchAt, inEast, type Town } from './settlement.ts';
import { clockAt, hourAt, ticksPerDay } from './time.ts';
import { content, sites, snow, localTime, sunWindow, type Site, type SiteId } from './content.ts';
import { carryMail, keeper, keeperId, mailView, type Mail } from './mail.ts';
import { keeperTrip, shadeView, type Shade } from './shade.ts';
import { chestView, lampTime, returnLight, revisitChest, type Chest, type RoomId } from './return-lamp.ts';
import { operatorAt, operatorId, tramView, type Punch } from './tram.ts';
import { helper, moveParty, trail } from './party.ts';
import { guestList, plainLabel } from './guests.ts';

export { sites, type SiteId };
export const isSite = (key: string): key is SiteId => typeof key === 'string' && Object.hasOwn(sites, key);
export type Travel = { type: 'travel'; to: string; prayer?: 'listener' } |
  { type: 'lamp'; on: boolean } | { type: 'bowl'; take: boolean };
export type Region = {
  mail?: Mail;
  shade?: Shade;
  punch?: Punch;
  town?: Town;
  checkedCot?: true;
  at: SiteId; visited: SiteId[]; ticks: number; darkTicks: Partial<Record<SiteId, number>>;
  lampOn: boolean; fuel: number;
  bell?: 'pending' | 'spent';
  wisps?: Partial<Record<SiteId,{ origin:number[]; remaining:number }>>;
  layouts: Partial<Record<SiteId, Layout>>;
  chests?:Partial<Record<RoomId,Chest>>;
  bowl: { id: 'bridge-bowl'; at: 'bridge' | 'street' | 'pack' | 'room' };
};
const siteIds = Object.keys(sites) as SiteId[];
export {ticksPerDay};
const remote = new Set<SiteId>(['camp', 'arch', 'room']);
const mountain = (id:SiteId)=>content.area[id]===snow;
const hearth = (id:SiteId)=>id==='camp' || id==='cable' || id==='well';
export const fuelPerTick = 250; // 每份魂供四段提灯，试算用千分之一份计。

export function initial(): Region {
  return { at: 'kitchen', visited: ['kitchen'], ticks: 0, darkTicks: {}, lampOn: false, fuel: 0,
    layouts: {}, bowl: { id: 'bridge-bowl', at: 'bridge' } };
}

export function fuelLamp(world: World, amount: number) {
  const region = world.region ??= initial();
  region.fuel += Math.round(amount * 1000);
  region.lampOn = region.fuel >= fuelPerTick;
}

export function switchLamp(world: World, on: boolean) {
  const region = world.region ??= initial();
  if (typeof on !== 'boolean' || region.lampOn === on) return 'invalid_lamp';
  if (on && region.fuel < fuelPerTick) return 'no_fuel';
  region.lampOn = on;
}

function light(region: Region, id: SiteId) {
  const { covered } = sites[id];
  const east=inEast(region,id);
  const name=id==='hall' && region.layouts.hall?.bedding?.length?'登记厅宿舍':
    east && id==='room'?'旧街住屋':east && id==='street'?'东桥旧街':sites[id].name;
  const settled=sites[id].settled || east;
  const hour = hourAt(localTime(region.ticks,id));
  const daytime = hour >= 6 && hour < 18 && !(east && region.town?.east==='waiting');
  const sky = !settled ? 'eternal' : !daytime ? 'night' : hour < 9 ? 'morning' : 'day';
  const sun = daytime && sunWindow(region.ticks,id);
  const source = settled && !covered && sun ? 'sun' : hearth(id) ? 'fire'
    : id===snow.events.mail.target && region.mail?.installed ? 'beacon'
    : region.lampOn && region.at === id ? 'lamp' : region.wisps?.[id] ? 'wisp'
    : lampTime(region,id) ? 'returnLamp' : null;
  const lit = source !== null;
  return { id, name, settled, sky, lit, source, canSpawn: !settled && !lit, darkTicks: region.darkTicks[id] ?? 0 };
}

// 按相邻地点算距离。会迎来日照的露天街道、长明营火是固定参照，夜间和临时灯都不移动它们。
function distanceToLight(region:Region,from: SiteId) {
  const queue: [SiteId,number][] = [[from,0]];
  const seen = new Set<SiteId>([from]);
  for (const [site,steps] of queue) {
    if (hearth(site) || ((sites[site].settled || inEast(region,site)) && !sites[site].covered)) return steps;
    for (const next of sites[site].exits) {
      if (!isSite(next) || seen.has(next)) continue;
      seen.add(next);
      queue.push([next,steps+1]);
    }
  }
  return seen.size;
}

export function habitat(region: Region, site: SiteId): Habitat {
  const {canSpawn,darkTicks}=light(region,site);
  // 旧街九格中靠门一列留给来路。桥下是整片浅滩。屋内没有足够宽的连续野地。
  const space=site==='street'?6:site==='arch'?9:0;
  return {canSpawn,darkTicks,distance:distanceToLight(region,site),space};
}

export function advance(region: Region, ticks: number) {
  for (let i = 0; i < ticks; i++) {
    for (const key of siteIds) {
      if (!light(region, key).lit) region.darkTicks[key] = (region.darkTicks[key] ?? 0) + 1;
      const wisp = region.wisps?.[key];
      if (wisp && --wisp.remaining === 0) delete region.wisps![key];
    }
    if (region.lampOn) {
      if (region.bell === 'pending') region.bell = 'spent';
      else region.fuel -= fuelPerTick;
      if (region.fuel < fuelPerTick) region.lampOn = false;
    }
    region.ticks++;
    if (region.mail) carryMail(region);
  }
}

export function route(at: SiteId, to: string) {
  const here: Site = sites[at];
  if (!isSite(to) || !here.exits.includes(to)) return null;
  return { to, ticks: remote.has(to) || remote.has(at) || mountain(at) || mountain(to) ? 1 : 0 };
}

// 只从已知的路口找回城的路，不能借试算探索尚未踏足的房间。
export function knownPath(region:Region, goal:(at:SiteId)=>boolean):SiteId[]|null {
  const queue: SiteId[][] = [[region.at]];
  const seen = new Set<SiteId>();
  for (const path of queue) {
    const at = path.at(-1)!;
    if (seen.has(at)) continue;
    seen.add(at);
    if (goal(at)) return path.slice(1);
    for (const id of sites[at].exits) {
      if (isSite(id) && region.visited.includes(id) && !seen.has(id)) queue.push([...path, id]);
    }
  }
  return null;
}

export function roadHome(region:Region) {
  return knownPath(region,at=>sites[at].settled || inEast(region,at));
}

export function arrive(state: World, to: SiteId) {
  const region = state.region ??= initial();
  if (region.at!==to) revisitChest(region,to);
  region.at = to;
  moveParty(state,to);
  if (!region.visited.includes(to)) region.visited.push(to);
  if (to === 'room') region.layouts.room ??= buildRoom(state.seed + '/east/room');
  if (to==='hall') region.layouts.hall??=buildRoom(state.seed+'/inn/hall',{
    furniture:['counter','cupboard','chest','screen','stool','crate'],
    rules:[{item:'screen',relation:'rightOf',target:'counter'}],
  });
  if (to === 'cellar') region.layouts.cellar ??= buildRoom(state.seed + '/inn/cellar', {
    furniture: ['counter', 'chest', 'cupboard', 'stool', 'barrel', 'basket'],
    rules: [{ item: 'cupboard', relation: 'leftOf', target: 'counter' }],
  });
}

export function moveBowl(state: World, take: boolean) {
  const region = state.region;
  const stall=region?.town?.east==='district'?'street':'bridge';
  if (!region || (region.at !== stall && region.at !== 'room') || typeof take !== 'boolean' ||
      !light(region, region.at).lit || region.bowl.at !== (take ? region.at : 'pack')) return 'out_of_reach';
  region.bowl.at = take ? 'pack' : region.at;
}

export function surroundings(region: Region, viewer: string, location?:SiteId) {
  const home=location??(viewer===keeperId ? keeperTrip(region)?.at : viewer===operatorId ? operatorAt(region) : undefined)
    ??content.lives[viewer]?.home;
  return light(region, viewer === 'witness' ? 'bridge' : home && isSite(home) ? home : region.at);
}

// 地窖和空屋从南门进，食堂为桌面特写。旧街、拱洞沿用遭遇结束时的落脚格。
export function foot(world: World, field = ground(world)): number[] | null {
  if (field) return field.actor;
  switch (world.region?.at) {
    case 'bridge': return [-.891,.024,.464];
    case 'camp': return [1.385,.027,1.096];
    case 'ridge':
    case 'cable':
    case 'well': return [0,.03,1.1];
    case 'room':
    case 'hall':
    case 'cellar': return [4.5,.03,6.05];
    default: return null;
  }
}

function description(region:Region,at:SiteId) {
  if (at==='ridge' && region.mail?.installed)
    return '路标背后的银镜接住了营火。雪地上多了一条金色的细线，沿着脚印一直指回山下。';
  if (at==='well' && light(region,at).source==='sun')
    return '一柱阳光穿过山腹。井沿的方凳全搬了出来，人们翻着手背，把两面都晒一晒。';
  const stage=region.town?.east;
  if (region.layouts.hall?.bedding?.length) {
    if (at==='hall') return '登记厅后间摆好了四个睡袋。窗台上只剩下四个浅浅的圆印。';
    if (at==='kitchen') return '四位桥工搬进了登记厅。堂里的长桌留在原处，今夜也能坐下来喝汤。';
  }
  if (stage==='district') {
    if (at==='kitchen') return '食堂的长桌一夜没挪。昨晚睡在这里的人，都搬到了桥那头。';
    if (at==='bridge') return '石板上留下两行车辙。早餐摊搬到了旧街，栏杆上的被子一直晒到桥那头。';
    if (at==='street') {
      const sky=light(region,at).sky;
      if (sky==='night') return '早餐摊停在旧街的石栏边，条纹篷布已经卷起。';
      if (sky==='morning' && region.town?.sunrise===Math.floor(region.ticks/ticksPerDay))
        return '早餐摊搬到了旧街。桥工低头看了又看，脚下的影子第一次朝西落。';
      return '早餐摊就在旧街的石栏旁。摊主用两块石头压着早班的名册。';
    }
  }
  if (stage==='waiting' && at==='street') return '接班的人把住户名册钉上门框。旧街还在等第一场日出。';
  if ((stage==='waiting' || stage==='district') && at==='room') return '门后仍挂着一串艾草。新住户把自己的名字绣在睡袋上。';
  if (stage==='outpost' && at==='street') return '轮值的人在蓝棚下垒好干粮和木板，前哨之外还是永夜。';
  return sites[at].detail;
}

export function observe(world: World, viewer = 'player') {
  const region = world.region ?? initial();
  const personal=trail(world,viewer);
  const here = surroundings(region,viewer,personal?.at);
  const at = here.id;
  const clock=clockAt(localTime(region.ticks,at));
  const visited: SiteId[] = viewer === 'witness' ? ['bridge'] : personal?.visited??region.visited;
  const known = [...new Set(visited.flatMap(id => [id, ...sites[id].exits]))];
  const person = world.lives[viewer];
  const visible = here.lit || (person?.nightborn ?? viewer === 'night');
  const layout = visible ? region.layouts[at] : null;
  const status = condition(person);
  const left = Math.max(0, rescueTicks - (world.pursuits?.[viewer] ?? 0));
  const threat = status === 'hunted' ? {
    left, text: left === 2 ? '一双湿漉漉的手正沿着你的影子爬过来。'
      : left ? '湿漉漉的手已攀上你的脚踝。只剩最后半小时。' : '湿漉漉的手捂住了你的口鼻。下一段开始时，你就会死去。',
  } : null;
  const signs: string[] = person?.alive ? heardWords(world,viewer) : [];
  const returnLamp=returnLight(region,at);
  if (returnLamp && person?.alive) signs.push('木箱前的回程灯还能照亮这里 '+returnLamp.remaining+' 段。');
  const trip=keeperTrip(region);
  const postal=(trip?.at??keeper.home)===at && visible && world.lives[keeperId]?.alive ?
    {id:keeperId,name:keeper.name,sprite:keeper.sprite,leg:trip?.leg}:null;
  if (postal?.leg) signs.push({
    wash:'诺尔用一小把湿沙擦着灯罩，黑水顺着铜圈滴下来。',
    down:'诺尔抱着洗净的灯罩往山下走。玻璃上还挂着几滴水。',
    stop:'诺尔刚把灯罩送到营火边，正蹲在火旁烘手。',
    up:'诺尔空着手往日井镇走，衣袖上还有几道黑印。',
  }[postal.leg]);
  const operator=visible && world.lives[operatorId]?.alive && at===operatorAt(region)
    ? {id:operatorId,name:content.lives[operatorId]!.name,working:at===snow.tram.to} : null;
  const tram=viewer==='player' && person?.alive && visible ? tramView(world) : null;
  if (tram?.status==='tied' && at==='camp') signs.push('灯罩里映出一串往上飞的雪点。索桥平台上有东西在拽缆绳。');
  if (at==='cable' && visible && person?.alive && world.lives[operatorId]?.alive) {
    const phase=world.encounters?.cable?.phase;
    if (phase==='peace') signs.push('听铃鳐托着吊篮，夜里也会来牵车。');
    else if (phase!=='won' && phase!=='passed') signs.push('雪从木板缝里往天上落。听铃鳐贴着绳子游，吊篮悬在半空。');
  }
  if (operator) signs.push(operator.working?'芬恩扶着手柄，低头看向山下的营火。':'芬恩下了班，正坐在井边揉手指。');
  const gate=at==='bridge' && visible && person?.alive ? world.prayers?.gate??null : null;
  if (gate) for (const sign of gateSignsAtBridge(world)) if (!signs.includes(sign)) signs.push(sign);
  if (at==='bridge' && person?.alive && world.prayers?.notice && (visible || viewer==='witness')) {
    signs.push('桥头守卫记下了红钟传来的话。“'+world.prayers.notice+'”');
  }
  for (const [id, other] of Object.entries(world.lives)) {
    const guest=world.guests?.[id];
    if (id === viewer || guest?.removed || surroundings(region,id,trail(world,id)?.at).id !== at) continue;
    const name = id === 'player' ? '旅人' : id === 'witness' ? '桥头守卫' : guest ? plainLabel(guest.name) : '同行者';
    const state = condition(other);
    if (state === 'panic' || state === 'hunted') {
      signs.push(visible ? name + '惊恐地缩起肩膀，双手抖个不停。' : '黑暗中传来' + name + '惊恐的喘息声。');
    }
    if (id === 'player' && world.call?.at === at && world.call.tick === region.ticks) {
      signs.push('你听见旅人呼救，想找人陪他坐一会儿。');
    }
    if (visible && state === 'fallen' && other.sanity) signs.push(name + '倒在地上，已经没有呼吸。');
  }
  const field = viewer === 'player' ? ground(world) : null;
  const companion=at===region.at ? helper(world,'assist') : null;
  const traveller=viewer==='player' ? foot(world,field) : null;
  const tracks = visible && person?.alive ? tracksAt(world,at) : [];
  for (const track of tracks) if (!track.fixed) signs.push(track.label+'。'+track.sign);
  return {
    clock, known, here, visited, status, signs, threat, gate, detail: visible ? description(region,at) : null,
    guests:visible ? guestList(world).filter(guest=>!guest.removed && guest.at===at && world.lives[guest.id]?.alive).map(({id,name,images})=>
      ({id,name,picture:images.token??images.portrait??null})):[],
    area:content.area[at]!.name, innClock:clockAt(region.ticks),
    ...(visited.includes('camp') ? {snowClock:clockAt(localTime(region.ticks,'well'))} : {}),
    keeper:postal,operator,tram,
    mail: person?.alive ? mailView(region,at,viewer,visible) : null,
    shade: person?.alive ? shadeView(region,at,viewer) : null,
    chest: person?.alive ? chestView(region,at,viewer,visible) : null,
    returnLamp,
    east:region.town?.east??'wild', stall:region.town?.east==='district'?'street':'bridge',interior:!!region.layouts[at],
    sentry:at==='bridge' && visible && !!person?.alive && !!world.lives.witness?.alive,
    crew:visible && person?.alive ? crewAt(world,at) : null,
    dispatch:visible && person?.alive ? dispatchAt(world,at) : null,
    tracks: viewer==='player' ? tracks : [],
    hunt: viewer==='player' && visible && person?.alive && (at==='kitchen' || at==='bridge') ? receipt(world) : null,
    companion: !!companion,
    escortId: visible && traveller && person?.alive ? companion : null,
    nightHere:!!world.lives.night?.alive && trail(world,'night')?.at===at,
    encounter: viewer==='player' ? encounterView(world,visible) : null,
    ground: field,
    foot: traveller,
    layout: layout ? { ...layout, ...roomSize,
      items: layout.items.map(item => ({ ...item, name:catalog[item.id].name, ...pose(item) })) } : null,
    bowl: visible && region.bowl.at === at ? 'table'
      : viewer === 'player' && region.bowl.at === 'pack' ? 'pack' : null,
    lampOn: region.lampOn && at === region.at,
    lampGrace: region.bell === 'pending' && at === region.at,
    wisp: region.wisps?.[at] ?? null,
    remaining: at === region.at ? Math.floor(region.fuel / fuelPerTick) : 0,
    exits: sites[at].exits.filter(isSite).map(id => ({ ...light(region, id), ticks: route(at, id)!.ticks })),
  };
}
