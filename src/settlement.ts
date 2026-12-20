import type { World } from './rules.ts';
import type { Region, SiteId } from './region.ts';
import { receipt } from './ecology.ts';
import { panicLine } from './sanity.ts';
import { planBedding, type Layout } from './layout.ts';
import { clockAt, shiftLength, ticksPerDay } from './time.ts';

export type Plan='keep'|'expand'|'save'|'trade';
export const orders=['outpost','keep','expand','save','trade'] as const;
export type Order=typeof orders[number];
export type Decision={type:'settlement';order:Order};
export type Delegation={type:'delegate';on:boolean};
export type Lodging={type:'lodge';place:'hall';people:number};
export const isOrder=(value:unknown):value is Order=>orders.some(order=>order===value);
export type East='wild'|'outpost'|'waiting'|'district';
export type Town={
  east:East; plan:Plan; reserve:number; counted:number;
  stock?:{frame:number;rolls:number};
  passage?:true;
  delegated?:true;
  sunrise?:number;
  dispatch?:{tick:number;route:'near'|'outer';freight:'lift'|'ramp'};
  last?:ReturnType<typeof projection> & {day:number};
};

// 灰港试算。一百人含搬到桥上的住户，旅人自己的日程另由随身壶支付。
export function budget(plan:Plan) {
  const outer=330,near=plan==='keep'?80:0,trade=plan==='trade'?70:0;
  const meals=100*3,facilities=plan==='save'?30:90;
  return {outer,near,trade,meals,facilities,net:outer+near+trade-meals-facilities};
}

// 近桥小队是全城近桥收入的一部分。若已停猎，仍要入账停猎前交回的实物。
export function closeBooks(plan:Plan,opening:number,squad:number) {
  const {outer,near:average,trade,meals,facilities}=budget(plan);
  const near=Math.max(squad,average);
  const available=opening+outer+near+trade;
  const paid=Math.min(available,meals+facilities);
  return {plan,opening,outer,near,squad,trade,meals,facilities,paid,
    shortfall:meals+facilities-paid,closing:available-paid};
}

// 移交只授权后勤组在付不起货梯时停梯。放弃住区和签贸易协议仍由旅人亲自决定。
export function projection(town:Town,plan:Plan,squad:number):ReturnType<typeof closeBooks> & {auto?:true} {
  const bill=closeBooks(plan,town.reserve,squad);
  if (town.delegated && plan==='expand' && bill.shortfall)
    return {...closeBooks('save',town.reserve,squad),auto:true};
  return bill;
}

// 首次写入前先计算已交回的总数。只读预览不把默认值写回快照。
export function townOf(world:World):Town {
  return world.region?.town??{east:'wild',plan:'keep',reserve:180,counted:receipt(world).shipped};
}

// 四名自愿迁居的桥工已在百人名册里。核对交班饭，不在三餐之外再扣一次。
export const households=4;

// 本地叙述模式仅将明确的改宿舍提议转为候选。人数不能由文本改写，签字时再次查验。
export function interpretHousing(input:unknown):Lodging|undefined {
  if (typeof input!=='string' || input.length>2000) return;
  const text=input.normalize('NFKC').replace(/\s/g,'');
  if (!text.includes('登记厅') || !/(宿舍|安置|铺床|铺.{1,5}张床|打地铺|过夜|住下|住进|入住|住人|睡|搬去|搬进|搬到|落脚)/.test(text) ||
      /不要|别把|别让|别搬|取消|不搬|不能|不改|不想|无需|不必|不住|不安|不让|不打算|暂缓|放弃/.test(text)) return;
  if (/[负+\-−.点到至~～/]\d|[负+\-−.点~～/][零一二两三四五六七八九十]|(?:多少|几|若干)个?(?:人|位|名|桥工)|\d+户/.test(text)) return;
  const units='零一二三四五六七八九';
  let people:number|undefined;
  for (const match of text.matchAll(/([0-9零一二两三四五六七八九十百千万]+)个?(位|名|人|桥工|张床|床位|睡袋)?/g)) {
    const amount=match[1]!.replaceAll('两','二');
    let count:number;
    if (!match[2]) return;
    if (/^\d+$/.test(amount)) count=Number(amount);
    else if (amount.length===1 && units.includes(amount)) count=units.indexOf(amount);
    else if (/^[一二三四五六七八九]?十[一二三四五六七八九]?$/.test(amount)) {
      const [tens,ones]=amount.split('十');
      count=(tens?units.indexOf(tens):1)*10+(ones?units.indexOf(ones):0);
    } else return;
    if (!Number.isSafeInteger(count) || count<1 || (people!==undefined && people!==count)) return;
    people=count;
  }
  return {type:'lodge',place:'hall',people:people??households};
}

export function lodgingOf(world:World) {
  if (world.region?.layouts.hall?.bedding?.length) return 'hall';
  const {east}=townOf(world);
  return east==='waiting'||east==='district'?'room':'kitchen';
}

const crews=[{id:'flax',name:'麻绳班'},{id:'pine',name:'松脂班'}] as const;

// 两人交班、两人回住处。地点和时刻由快照推导，读日志与重连不会额外换班。
export function duty(world:World) {
  const {east,plan,last,passage,dispatch}=townOf(world);
  const ticks=world.region?.ticks??0;
  const index=Math.floor(ticks/shiftLength)%2;
  const until=shiftLength-ticks%shiftLength;
  const on={...crews[index]!,at:east==='wild'?'bridge':'street'};
  const off={...crews[1-index]!,at:lodgingOf(world)};
  const route=plan==='keep'?'near' as const:'outer' as const;
  const lift=plan==='save'?'idle':last?.shortfall?'unpaid':'open';
  const freight=lift==='open'?'lift' as const:'ramp' as const;
  const departure=clockAt(dispatch?.tick??(east==='district'?0:4));
  return {on,off,next:clockAt(ticks+until),until,route,departure,firstRoute:dispatch?.route??route,
    lift,freight,caravan:plan==='trade',passage:!!passage||plan==='trade'};
}

// 只在经过发车时刻时落一次记录。改签或迁回后，路上的首班仍按出门时的线路走。
export function dispatchFirst(world:World) {
  const town=world.region?.town;
  if (!town) return;
  const tick=world.region!.ticks;
  const elapsed=tick%ticksPerDay;
  if (!elapsed) delete town.dispatch;
  if (town.dispatch || elapsed!==(town.east==='district'?0:4)) return;
  const {route,freight}=duty(world);
  town.dispatch={tick,route,freight};
}

export function dispatchAt(world:World,site:SiteId) {
  const cart=world.region?.town?.dispatch;
  if (!cart) return null;
  const elapsed=world.region!.ticks-cart.tick;
  const outer=cart.route==='outer';
  const from=cart.tick%ticksPerDay===0?'street':'bridge';
  if (!elapsed && site===from) return {route:cart.route,words:
    '首班车'+(cart.freight==='lift'?'从货梯口':'沿着坡道')+'上了桥。'+(outer?'车夫朝营火挥了挥手。':'车夫正往拱洞边赶。')};
  if (elapsed===1 && site===(outer?'camp':'arch')) return {route:cart.route,words:outer?
    '刚出城的首班车停在营火边。车夫把绳结紧了紧，指向更远的黑暗。':
    '拱洞里传来车轮的吱呀声。首班车到了，猎队正卸下空壶。'};
  return null;
}

export function crewAt(world:World,site:SiteId) {
  const {on,off,next,route,freight,caravan}=duty(world);
  if (site===off.at) return {...off,working:false,words:off.name+'的两名桥工轮休，'+next+' 再去接班。'};
  if (site!==on.at) return null;
  const trail=route==='near'?'近桥的绳索':'外线的绳索';
  const job=freight==='ramp'?'货梯已经停下，货物走坡道。':
    caravan?'邻城的商队正在排队等货梯。':'货梯照常运转。';
  return {...on,working:true,words:on.name+'正检查'+trail+'，'+next+' 交班。'+job};
}

export function supplies(world:World) {
  const {stock,east}=townOf(world);
  return stock ? {...stock} : {frame:east==='wild'?1:0,rolls:east==='district'||east==='waiting'?0:households};
}

function noSteward(world:World) {
  const steward=world.lives.witness;
  return !steward?.alive || (steward.sanity && steward.sanity.current<=panicLine);
}

function handoff(world:World) {
  if (noSteward(world)) return 'no_steward';
  if (townOf(world).reserve<households) return 'no_rations';
}

export function delegate(world:World,region:Region,on:boolean) {
  if (typeof on!=='boolean') return 'invalid_action';
  if (!world.lives.player || (region.at!=='kitchen' && region.at!=='bridge')) return 'out_of_reach';
  const town=townOf(world);
  if (!!town.delegated===on) return 'unchanged';
  if (on && noSteward(world)) return 'no_steward';
  if (on) town.delegated=true;
  else delete town.delegated;
  region.town=town;
}

function prepareBeds(layout:Layout|undefined,stock:Required<Town>['stock']) {
  if (!layout) return 'no_space';
  if (layout.bedding?.length) return 'occupied';
  if (stock.rolls<households) return 'no_rolls';
  const bedding=planBedding(layout,households);
  if (!bedding) return 'no_space';
  layout.bedding=bedding;
  stock.rolls-=households;
}

export function lodge(world:World,action:Lodging) {
  const {region}=world;
  if (action.place!=='hall' || !Number.isSafeInteger(action.people) || action.people<=0) return 'invalid_action';
  if (!world.lives.player || region?.at!=='hall') return 'visit_hall';
  if (action.people>households) return 'no_volunteers';
  if (action.people<households) return 'keep_together';
  const town=townOf(world);
  if (town.delegated) return 'under_care';
  if (town.east!=='wild' || region.layouts.hall?.bedding?.length) return 'occupied';
  const problem=handoff(world);
  if (problem) return problem;
  const stock=supplies(world);
  if (!stock.frame) return 'no_frame';
  const reason=prepareBeds(region.layouts.hall,stock);
  if (reason) return reason;
  stock.frame--;
  town.stock=stock;
  region.town=town;
}

// 旧街、楼下的拱洞和街边屋舍一起交接。营火仍在下一段野路上。
export function inEast(region:Region,id:SiteId) {
  const east=region.town?.east;
  return (east==='waiting' || east==='district') && (id==='street' || id==='arch' || id==='room');
}

export function survey(world:World) {
  const cleared=(id:'street'|'arch')=>['passed','peace','won'].includes(world.encounters?.[id]?.phase??'');
  const region=world.region;
  return [
    {id:'street',task:'在旧街绕过或平息沿阴鹿',done:cleared('street')},
    {id:'arch',task:'找到绕过第九拱的路，或解决异常',done:cleared('arch')},
    {id:'camp',task:'到野地营火查验补给',done:!!region?.visited.includes('camp')},
    {id:'room',task:'照亮旧街空屋，核对床位',done:!!region?.checkedCot && !!region.layouts.room?.items.some(item=>item.id==='cot')},
  ];
}

export function decide(world:World,region:Region,order:Order) {
  if (!isOrder(order)) return 'invalid_action';
  if (!world.lives.player || (region.at!=='kitchen' && region.at!=='bridge')) return 'out_of_reach';
  const town=townOf(world);
  if (town.delegated) return 'under_care';
  const stock=supplies(world);
  if (order==='outpost') {
    if (region.layouts.hall?.bedding?.length) return 'occupied';
    if (town.east!=='wild') return 'unchanged';
    if (survey(world).some(check=>!check.done)) return 'survey_required';
    const problem=handoff(world);
    if (problem) return problem;
    if (!stock.frame) return 'no_frame';
    stock.frame--;
    town.east='outpost';
  } else if (order==='keep') {
    if (town.east==='wild' && !region.layouts.hall?.bedding?.length) return 'unchanged';
    if (region.layouts.hall) delete region.layouts.hall.bedding;
    if (region.layouts.room) delete region.layouts.room.bedding;
    stock.frame++;
    if (town.east!=='outpost') stock.rolls+=households;
    town.east='wild';
    town.plan=order;
    delete town.sunrise;
    if (region.bowl.at==='street') region.bowl.at='bridge';
  } else {
    if (town.east==='wild') return 'outpost_required';
    if (town.plan===order) return 'unchanged';
    if (town.east==='outpost') {
      const problem=handoff(world);
      if (problem) return problem;
      const reason=prepareBeds(region.layouts.room,stock);
      if (reason) return reason;
      town.east='waiting';
    }
    town.plan=order;
    if (order==='trade') town.passage=true;
  }
  town.stock=stock;
  region.town=town;
}

export function dawnAtInn(world:World) {
  const town=world.region?.town;
  if (!town) return;
  const shipped=receipt(world).shipped;
  town.last={day:world.day,...projection(town,town.plan,shipped-town.counted)};
  town.plan=town.last.plan;
  town.reserve=town.last.closing;
  town.counted=shipped;
  if (town.east==='waiting') {
    town.east='district';
    town.sunrise=world.day;
    const {bowl}=world.region!;
    if (bowl.at==='bridge') bowl.at='street';
  }
}

// 同一份清晨交班记录供现场回执和迁档重放核对。只有城内能查仓库。
export function dawnNote(world:World, previousDay:number) {
  const town = world.region?.town;
  if (world.day===previousDay || !town?.last) return;
  const at = world.region!.at;
  const first = town.sunrise===world.day;
  if (at==='kitchen' || at==='bridge') {
    return {first,reserve:town.reserve,shortfall:town.last.shortfall,...(town.last.auto?{auto:true as const}:{})};
  }
  if (at==='street' && first) return {first};
}
