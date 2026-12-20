import { arrange, catalog, directions, footprint, placements, yaw, type Arrangement } from '../furniture.ts';
import { atDeck, cell, containers, indoors, position, reachesDoor, roomAccess, validDeck, walk, type Space } from './space.ts';
import type { Library } from './library.ts';
import type { State } from './simulation.ts';
import { leaveLight, lightMount } from './illumination.ts';

export type Interaction=Arrangement | {type:'study';id:string}|{type:'store'|'take';id:string;item:string}|
  {type:'kindle';from:string;zone:string;id:string;item:string};

// 摆放菜单和落地复核用相同的出口与落脚点限制。
export function options(space:Space,id:string,angle:number) {
  const deck=atDeck(space);
  if (!deck) return [];
  const index=deck.layout.items.findIndex(i=>i.id===id);
  if (index<0) return [];
  const original=deck.layout.items[index]!;
  const choices=placements(deck.layout,id,angle);
  const door=roomAccess(space,true).blockedDoors.find(b=>b.id===id);
  const anchor=deck.light?.anchor;
  const follows=anchor && 'on' in anchor && anchor.on===id;
  const copy={...deck,layout:{...deck.layout,items:[...deck.layout.items]}};
  const trial={...space,decks:space.decks.map(d=>d===deck?copy:d)};
  return choices.flatMap(choice=>{
    const candidate={id:original.id,x:choice.x,y:choice.y,angle};
    copy.layout.items[index]=candidate;
    if (!validDeck(trial,copy)) return [];
    return [{...choice,...(follows?{light:lightMount(copy,candidate).at}:{}),
      ...(door?{clearsDoor:reachesDoor(copy,door.side)}:{})}];
  });
}

type InteractionResult=
  | {text:string;path?:ReturnType<typeof walk>;reason?:never}
  | {reason:string;text?:never;path?:never};
export function interact(s:State,space:Space,kit:Library,a:Interaction):InteractionResult {
  const deck=atDeck(space);
  const item=deck?.layout.items.find(i=>i.id===(a.type==='lid'?'chest':a.id));
  if (!deck || !item) return {reason:'invalid_target'};
  if (a.type==='kindle' && (!indoors(deck) || a.from!==s.at || a.zone!==deck.id))
    return {reason:'invalid_target'};
  const name=catalog[item.id].name;
  if (a.type==='arrange') {
    const next={...deck,layout:structuredClone(deck.layout)};
    const error=arrange(next.layout,a);
    const trial={...space,decks:space.decks.map(d=>d===deck?next:d)};
    if (error || !validDeck(trial,next)) return {reason:error??'blocked_layout'};
    deck.layout=next.layout;
    return {text:'调整了'+deck.name+'里'+name+'的位置和朝向。'};
  }
  const front=position(cell(deck,...footprint(item).front));
  // 按实际操作面找路，验过盖子、余量与挂灯条件才提交脚点。无效点击不改朝向或创建空寄存。
  const trial={...space,seen:[...space.seen]};
  const path=front===position(space.foot)?[]:walk(trial,front,true);
  if (!path) return {reason:'unreachable'};
  const facing=directions[(Math.round(yaw(item)/90)+2)%4]!;
  function finish(text:string) {
    space.foot=trial.foot;
    // 正面格朝向物件。斜置时也从物件自身角度取四向精灵，不沿用最后一步的行走方向。
    space.facing=facing;
    return {text,path};
  }
  if (a.type==='lid') {
    const error=arrange(deck.layout,a);
    return error?{reason:error}:finish(a.open?'打开了木箱。':'合上了木箱。');
  }
  if (item.id==='chest' && !item.open) return {reason:'closed'};
  if (a.type==='study') {
    const clue=deck.clues?.find(c=>c.on===item.id);
    const sign=kit.signs.find(t=>t.id===clue?.sign);
    const dest=space.decks.find(d=>d.id===clue?.leads);
    const text=sign && dest?sign.text+'记号指向'+dest.name+'。':'仔细看过，没发现别的记号。';
    (deck.examined??={})[item.id]=text;
    return finish(deck.name+'的'+name+'。'+text);
  }
  if (!containers.has(item.id)) return {reason:'not_storage'};
  const spec=kit.items.find(t=>t.id===a.item);
  if (!spec) return {reason:'invalid_target'};
  const stock=deck.storage?.[item.id]??{};
  const count=stock[a.item]??0,carried=s.charges[a.item]!;
  const store=a.type==='store';
  if (store?!carried:!count) return {reason:'empty'};
  if (a.type==='take' && carried>=spec.charges) return {reason:'full'};
  let text:string;
  if (a.type==='kindle') {
    const change=leaveLight(deck,s.ticks,spec,{on:item.id});
    if ('reason' in change) return change;
    text=change.text+(count>1?name+'里还剩 '+(count-1)+' 份'+spec.name+'。':'');
  } else {
    s.charges[a.item]=carried+(store?-1:1);
    text=store?'往'+name+'里放了一份'+spec.name+'。':'从'+name+'取回一份'+spec.name+'。';
  }
  const change=store?1:-1;
  (deck.storage??={})[item.id]=stock;
  if (count+change) stock[a.item]=count+change;
  else delete stock[a.item];
  return finish(text);
}
