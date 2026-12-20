import { catalog, pose, type Furniture, type Item as Part } from '../furniture.ts';
import type { Library } from './library.ts';
import { onFloor, roomPosition, same, type Deck, type Point, type Space } from './space.ts';
import { lift } from './passage.ts';
import type { Region } from './map.ts';
import type { State } from './simulation.ts';

type Item=Library['items'][number];
type Anchor={on:Furniture}|{at:Point};
export type RoomLight={item:string;until:number;anchor:Anchor};

// 灯芯高、光程用实际格长。燃料只控制光照，熄灭不修改场景记录。
export const stake={lift:1.05,radius:3};
export const stakeRemaining=(start:number,ticks:number,kit:Library)=>Math.max(0,start+kit.opening.lampLife-ticks);

// 水平射线与灯芯高度处的实体相交。分别求两轴上进入、离开障碍的区间，避免用整条斜线的包围盒遮光。
function intersects(a:Point,b:Point,c:Point,width:number,depth:number) {
  let near=0,far=1;
  for (const [key,size] of [['x',width],['z',depth]] as const) {
    const step=b[key]-a[key],center=c[key]-a[key],half=size/2;
    if (!step) {
      if (Math.abs(center)>half) return false;
      continue;
    }
    const start=(center-half)/step,end=(center+half)/step;
    near=Math.max(near,Math.min(start,end));
    far=Math.min(far,Math.max(start,end));
    if (near>far) return false;
  }
  return near<=far;
}

export function reachesStake(space:Space,deck:Deck,base:Point,foot:Point) {
  if (!onFloor(deck,base) || !onFloor(deck,foot) || Math.hypot(base.x-foot.x,base.z-foot.z)>stake.radius) return false;
  const y=base.y*lift+stake.lift;
  for (const b of space.barriers??[]) {
    if (b.kind==='lantern' && same(b,base)) continue;
    if (b.y*lift<=y && b.y*lift+b.height>=y && intersects(base,foot,b,b.width,b.depth)) return false;
  }
  return !deck.marks?.some(m=>(m.role==='landmark' || m.role==='device') && !same(m,foot) &&
    intersects(base,foot,m,.8,.8));
}

// 预览和场景投影只标记当前视图中的受光格，不通过试摆泄露还没看到的墙后轮廓。
export function litStakeTiles(space:Space,deck:Deck,base:Point,tiles:(Point & {key:string})[]) {
  return tiles.filter(p=>!same(p,base) && reachesStake(space,deck,base,p)).map(p=>p.key);
}

// 同一份查询也用于留守者。灯下站在桥面和站在桥洞是两个不同的脚点。
export function stakeLight(map:Region,site:string,foot:Point,ticks:number,kit:Library) {
  const place=map.sites[site],scene=place && map.scenes[place.scene],anchor=scene?.anchor;
  if (!place || !scene?.layout || !anchor || anchor.section!==site || !stakeRemaining(anchor.tick,ticks,kit)) return false;
  const deck=place.space.decks.find(d=>d.id===anchor.deck);
  return !!deck && reachesStake(place.space,deck,anchor.foot,foot);
}

// 与野外同一物品的照明效果一致。多条照明效果取最长的一条。
export function shineDuration(item:Item) {
  return item.effects.reduce((n,e)=>e.op==='shine'?Math.max(n,e.value):n,0);
}

// 时间跳过多段时只清理一次。异地地面也要释放给下次搬动和来客落位。
export function clearSpentLights(s:State) {
  for (const region of [s,...Object.values(s.travel.away)])
    for (const site of Object.values(region.map.sites)) for (const deck of site.space.decks)
      if (deck.light && deck.light.until<=s.ticks) delete deck.light;
}

// 只保存截止时刻与挂靠对象。离开现场、合盖或重新摆放都不会重置时间。
export function leaveLight(deck:Deck,ticks:number,item:Item,anchor:Anchor):{reason:'unchanged'|'already_lit'}|{text:string} {
  const duration=shineDuration(item);
  if (!duration) return {reason:'unchanged'};
  if (deck.light && deck.light.until>ticks) return {reason:'already_lit'};
  deck.light={item:item.id,until:ticks+duration,anchor};
  const where='on' in anchor?'挂在'+catalog[anchor.on].name+'外侧':'放在脚下';
  const from='on' in anchor?'寄存的':'随身的';
  return {text:'把一份'+from+item.name+where+'，能照亮'+deck.name+' '+duration+' 段。'};
}

export function lightMount(deck:Deck,part:Part) {
  const slot=pose(part,[{id:'light',localX:0,localY:catalog[part.id].depth/2,height:.36}]).slots[0]!;
  const at={x:deck.x-4.5+slot.x,y:deck.y,z:deck.z-3.5+slot.y};
  return {at,lift:slot.height};
}

// 地面照明没有碰撞体。容器外侧挂点与物件的模型、交互面用同一朝向。
export function roomLight(deck:Deck|undefined,ticks:number,kit:Library) {
  const light=deck?.light;
  if (!deck || !light || light.until<=ticks) return null;
  const {item,until,anchor}=light;
  const name=kit.items.find(i=>i.id===item)!.name;
  const remaining=until-ticks;
  if ('at' in anchor) return {item,name,remaining,on:null,where:'地面',at:anchor.at,lift:.1,location:roomPosition(anchor.at,deck)};
  const part=deck.layout.items.find(i=>i.id===anchor.on)!;
  return {item,name,remaining,on:part.id,where:catalog[part.id].name+'外侧',...lightMount(deck,part),location:null};
}
