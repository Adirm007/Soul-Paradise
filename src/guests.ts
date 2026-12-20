import { trail } from './party.ts';
import type { SiteId } from './content.ts';
import type { World } from './rules.ts';
import type { Identity } from './guest-store.ts';

export * from './guest-store.ts';
export type Guest=Identity & {at:SiteId; removed?:true};

export function guestList(world:World) {
  return Object.entries(world.guests??{}).map(([id,guest])=>({id,...guest,at:trail(world,id)?.at??guest.at}));
}
