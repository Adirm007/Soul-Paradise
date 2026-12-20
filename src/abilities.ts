import type { World } from './rules.ts';
import { chargeFaith, miracleCosts } from './sanity.ts';

export const kit = {
  wind: { type:'剑技', gear:'风暴吊坠', name:'阵风', cost:'体力 2',
    text:'让风替你敲响此处的铜铃或铁环。对峙时还能使对手失去 2 点生命。' },
  wisp: { type:'魔法', gear:'萤石', name:'光球', cost:'壶中魂 1 份',
    text:'在脚下留一团照明两段的萤火。对峙时还能挡住本次伤害。' },
  tide: { type:'神术', gear:'回声绳结', name:'治愈潮汐', cost:'理智 2',
    text:'恢复至多 3 点生命和 1 点体力。先在旧街沿途祷告，或在拱洞原地求取回声。' },
  bell: { type:'遗物', gear:'迟来的钟', name:'迟来的钟', cost:'仅一次',
    text:'让提灯下一段不耗油，或将即将出手的对手推迟一拍。两种用法共用一次机会。' },
};
export type Ability = keyof typeof kit;
export type Equipment = { type:'equip'; item:Ability|null };
export type Invocation = { type:'invoke'; item:Ability };
export const isAbility = (id:unknown):id is Ability => typeof id === 'string' && Object.hasOwn(kit,id);
export type Vigor = { hp:number; stamina:number };

export function maximum(world:World):Vigor {
  const invested = Math.floor(world.lives.player?.enhancement ?? 0);
  return { hp:8 + invested, stamina:5 + Math.floor(invested/2) };
}
export function vigorOf(world:World):Vigor {
  return world.vigor ? {...world.vigor} : maximum(world);
}
export function grow(world:World, before:Vigor) {
  if (!world.vigor) return;
  const after=maximum(world);
  world.vigor.hp += after.hp - before.hp;
  world.vigor.stamina += after.stamina - before.stamina;
}
export function equip(world:World,item:Equipment['item']) {
  if (!world.lives.player?.alive || (item !== null && !isAbility(item))) return 'invalid_target';
  if ((world.equipped ?? null) === item) return 'unchanged';
  if (item==='tide' && !world.echo) return 'no_echo';
  if (item===null) delete world.equipped;
  else world.equipped=item;
}

export function tideCost(world:World) {
  const player = world.lives.player;
  return player?.sanity ? miracleCosts.small + (player.faith?.listener ?? 0) : 0;
}

export function useTide(world:World) {
  if (!world.echo) return 'no_echo';
  const vigor = vigorOf(world);
  const max = maximum(world);
  if (vigor.hp === max.hp && vigor.stamina === max.stamina) return 'uninjured';
  const player = world.lives.player!;
  if (player.sanity) {
    const miracle = tideCost(world);
    if (player.sanity.current < miracle) return 'low_sanity';
    chargeFaith(world,'player',{miracle});
  }
  world.vigor = { hp:Math.min(max.hp,vigor.hp+3), stamina:Math.min(max.stamina,vigor.stamina+1) };
}
