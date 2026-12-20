import { sites, type SiteId } from './content.ts';
import { surroundings } from './region.ts';
import { condition } from './sanity.ts';
import type { World } from './rules.ts';

// 夜生同行者从开局就在队中。直到第一次分开才需要单独记录路线。
// 来客只有食堂的初始记忆。入队不会获得旅人从前去过的地点。
export type Trail={at:SiteId;following:boolean;visited:SiteId[]};
export type PartyAction={type:'party';id:string;move:'join'|'wait'};
export type Viewer='player'|'witness'|'night'|`guest-${string}`;

export function isViewerId(key:unknown):key is Viewer {
  return key==='player' || key==='night' || key==='witness' || typeof key==='string' && /^guest-[0-9a-f]{24}$/.test(key);
}

export function isViewer(world:World,key:unknown):key is Viewer {
  if (!isViewerId(key)) return false;
  if (!key.startsWith('guest-')) return true;
  const guest=world.guests?.[key];
  return !!guest && !guest.removed;
}

export function trail(world:World,id:string):Trail|undefined {
  const guest=world.guests?.[id];
  if (id!=='night' && (!guest || guest.removed)) return;
  if (world.party?.[id]) return world.party[id];
  if (guest) return {at:guest.at,visited:[guest.at],following:false};
  return {at:world.region?.at??'kitchen',visited:world.region?.visited??['kitchen'],following:true};
}

export function following(world:World,id:string) {
  return !!world.lives[id]?.alive && !!trail(world,id)?.following;
}

export function partyName(world:World,id:string) {
  return id==='night'?'夜生同行者':world.guests?.[id]?.name??'来客';
}

export function changeParty(world:World,action:PartyAction) {
  const {id,move}=action;
  if (move!=='join' && move!=='wait') return 'invalid_action';
  if (!world.lives.player?.alive || !world.lives[id]?.alive || (id!=='night' && !/^guest-[0-9a-f]{24}$/.test(id))) return 'invalid_target';
  const before=trail(world,id);
  if (!before) return 'invalid_target';
  if (before.at!==(world.region?.at??'kitchen')) return 'out_of_reach';
  if (before.following===(move==='join')) return 'unchanged';
  (world.party??={})[id]={at:before.at,visited:[...before.visited],following:move==='join'};
}

export function moveParty(world:World,to:SiteId) {
  for (const [id,member] of Object.entries(world.party??{})) {
    if (!member.following || !world.lives[id]?.alive) continue;
    member.at=to;
    if (!member.visited.includes(to)) member.visited.push(to);
  }
}

export function leaveParty(world:World,id:string) {
  if (!world.party?.[id]) return;
  delete world.party[id];
  if (!Object.keys(world.party).length) delete world.party;
}

// 同一拍只有一个援护位。结伴人数不限，援护不能因队伍变长而重复结算。
export function helper(world:World,role:'guide'|'comfort'|'assist') {
  if (following(world,'night') && (role!=='assist' || !world.prayers?.forgotten)) return 'night';
  for (const [id,guest] of Object.entries(world.guests??{})) {
    if (!following(world,id) || (role!=='assist' && guest.talent!==role)) continue;
    const state=condition(world.lives[id]);
    if (state!=='panic' && state!=='hunted') return id;
  }
  return null;
}

export function partyView(world:World) {
  const at=world.region?.at??'kitchen';
  return ['night',...Object.keys(world.guests??{})].flatMap(id=>{
    const member=trail(world,id);
    const life=world.lives[id];
    if (!member || !life) return [];
    const here=at===member.at;
    const place=world.region?surroundings(world.region,id,member.at).name:sites[member.at].name;
    return [{id,name:partyName(world,id),at:member.at,place,here,
      following:following(world,id),nightborn:life.nightborn??false,support:world.guests?.[id]?.talent??'both',
      // 在队中或已经重逢时才能检查身体状况。独见的追杀细节只出现在本人视角。
      ...(here?{alive:life.alive,sanity:life.sanity}:{}),
    }];
  });
}
