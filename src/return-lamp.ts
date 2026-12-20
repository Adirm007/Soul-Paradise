import type { World } from './rules.ts';
import type { Region, SiteId } from './region.ts';
import { add, transfer, validAmount } from './souls.ts';
import { east } from './content.ts';
import { inspectLayout, pose, validAngle, type FloorMark, type Layout } from './layout.ts';

const lamp=east.returnLamp;
export type RoomId=keyof typeof lamp.rooms;
type Method='trace'|'search'|'reflect';
export type Chest={souls:number;mark:FloorMark;returned:boolean;method?:Method;until?:number};
export type ChestAction={type:'chest';at:RoomId} & (
  {move:'deposit'|'withdraw';amount:number} | {move:Method} | {move:'light'}
);

function isRoom(at:unknown):at is RoomId {
  return typeof at==='string' && Object.hasOwn(lamp.rooms,at);
}

// 读入历史快照时先检查定位灯光所需的物件与数值。余额、解法和旧位随后由动作逐步重算。
export function validChests(region:Region) {
  if (region.chests===undefined) return true;
  if (!region.chests || Array.isArray(region.chests) || typeof region.chests!=='object') return false;
  return Object.entries(region.chests).every(([at,chest])=>{
    if (!isRoom(at) || !chest || !validAmount(chest.souls) || typeof chest.returned!=='boolean') return false;
    const {mark,method,until}=chest;
    return !!region.layouts[at]?.items.some(i=>i.id===lamp.rooms[at]) &&
      !!mark && Number.isFinite(mark.x) && Number.isFinite(mark.y) && validAngle(mark.angle) &&
      (method===undefined || chest.returned && (method==='trace' || method==='search' || method==='reflect' && at===lamp.reflect)) &&
      (until===undefined || !!method && Number.isSafeInteger(until) && until>0 && until<=region.ticks+lamp.duration);
  });
}

export function parseChest(input:Record<string,unknown>):ChestAction|undefined {
  const {type,at,move,amount}=input;
  if (type!=='chest' || !isRoom(at)) return;
  if ((move==='trace' || move==='search' || move==='reflect' || move==='light') &&
      Object.keys(input).length===3) return {type,at,move};
  if (Object.keys(input).length===4 &&
      (move==='deposit' || move==='withdraw') && typeof amount==='number' && Number.isFinite(amount))
    return {type,at,move,amount};
}

export function revisitChest(region:Region,at:SiteId) {
  const chest=isRoom(at) && region.chests?.[at];
  if (chest) chest.returned=true;
}

// 使用点灯当时记下的熄灭时刻。离开现场、切换视角和快进日程都走同一只钟。
export function lampTime(region:Region,at:SiteId) {
  return isRoom(at) ? Math.max(0,(region.chests?.[at]?.until??0)-region.ticks) : 0;
}

export function returnLight(region:Region,at:SiteId) {
  const remaining=lampTime(region,at);
  if (!remaining || !isRoom(at)) return null;
  const box=region.layouts[at]?.items.find(i=>i.id===lamp.rooms[at]);
  const slot=box && pose(box).slots.find(slot=>slot.id==='returnLamp');
  if (!slot) return null;
  return {remaining,origin:[slot.x,slot.height,slot.y]};
}

function exposed(layout:Layout,mark:FloorMark) {
  return !inspectLayout(layout.items,layout.bedding,mark).length;
}

export function chestView(region:Region,at:SiteId,viewer:string,visible:boolean) {
  if (viewer!=='player' || !isRoom(at)) return null;
  const chest=region.chests?.[at];
  if (!visible && !chest?.method) return null;
  const layout=region.layouts[at];
  const box=layout?.items.find(i=>i.id===lamp.rooms[at]);
  if (!layout || !box) return null;
  const phase=!chest?'unused':chest.method?'ready':chest.returned?'returned':'marked';
  const mark=visible && chest?.returned ? {...chest.mark,exposed:exposed(layout,chest.mark)} : null;
  const souls=visible && box.open ? chest?.souls??0 : null;
  const stock=souls===null?'木箱合着盖。':souls?'箱里有 '+souls+' 份魂。':'箱里还没有魂。';
  const detail={
    unused:'铜扣磨得发亮，常有人来这里存取路上用的魂。',
    marked:'箱底的铜盘压着地板。下次进屋时可以看看留下了什么。',
    returned:mark?.exposed?'旧位置露出一圈灯纹，断口能和灯盘上的齿对上。':
      '灯盘还差一格。地板上的灯纹被挡住了，箱底的夹层里有一排轮齿。',
    ready:'灯盘已拨正，铜环垂在箱边。',
  }[phase];
  const bowl=visible && region.bowl.at===at ? '桌上白陶碗的釉面映着一小块亮光。':'';
  const words=visible ? stock+detail+bowl : '你还记得木箱边铜环的位置，摸黑也能拉到。';
  return {at,phase,words,mark,method:chest?.method??null,souls,cost:lamp.cost,duration:lamp.duration};
}

export function handleChest(world:World,action:ChestAction,lit:boolean) {
  if (!parseChest(action)) return 'invalid_action';
  const {region,balances}=world;
  const {at,move}=action;
  const layout=region?.layouts[at];
  const box=layout?.items.find(i=>i.id===lamp.rooms[at]);
  if (!region || region.at!==at || !layout || !box || !world.lives.player) return 'out_of_reach';
  const chest=region.chests?.[at];
  if (action.move==='light') {
    if (!chest?.method) return 'locked_lamp';
    if (lampTime(region,at)) return 'lamp_burning';
    if (chest.souls<lamp.cost) return 'insufficient';
    chest.souls=add(chest.souls,-lamp.cost);
    world.consumed=add(world.consumed,lamp.cost);
    chest.until=region.ticks+lamp.duration;
    return;
  }
  if (!lit) return 'need_light';
  if (!('amount' in action)) {
    if (!chest?.returned) return 'revisit';
    if (chest.method) return 'unchanged';
    if (move==='trace' && !exposed(layout,chest.mark)) return 'covered_mark';
    if (move==='search' && !box.open) return 'closed_chest';
    if (move==='reflect' && (at!==lamp.reflect || region.bowl.at!==at ||
        !layout.items.some(item=>item.id==='counter'))) return 'need_bowl';
    chest.method=action.move;
    return;
  }
  if (!box.open) return 'closed_chest';
  if (balances.jug===undefined) return 'invalid_target';
  const {amount}=action;
  // 临时只接通眼前这两只容器。食堂日结、拾取和随身提灯都不能直接取用木箱的余额。
  const stocks={jug:balances.jug,chest:chest?.souls??0};
  const direction=move==='deposit'?{from:'jug',to:'chest'}:{from:'chest',to:'jug'};
  const reason=transfer({balances:stocks},{...direction,amount});
  if (reason) return reason;
  balances.jug=stocks.jug;
  if (chest) chest.souls=stocks.chest;
  else {
    const {width,depth,angle}=pose(box);
    const mark={x:box.x+width/2,y:box.y+depth/2,angle};
    (region.chests??={})[at]={souls:stocks.chest,mark,returned:false};
  }
}
