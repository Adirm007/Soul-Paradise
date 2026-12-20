// 旧生成地图、支线与收支回归的可替换资料。用本版的引擎、八地区、神系和动作，
// 保留 draft.13 用例依赖的低额货单、满行囊和独立物品编号。正式开局及制卡不载入此文件。
import stock from './generated-stock.json' with {type:'json'};
import { library as base, type Library } from '../../src/world/library.ts';
import { WorldGame as Engine, type Settings } from '../../src/world/game.ts';
import * as saves from '../../src/world/transfer.ts';
import { startWorld as serve } from '../../src/world/server.ts';

export { validateLibrary, weatherKinds, type Library, type Climate, type WeatherKind } from '../../src/world/library.ts';
export { checksum } from '../../src/world/transfer.ts';
export { edition, type Settings } from '../../src/world/game.ts';
export const library: Library=structuredClone(base);
library.opening={...stock.opening,start:'generated',stock:'full'};
library.items=stock.items.map(i=>({...i,category:'tool',stackable:true,price:[1,1],description:i.name+'供行路队使用。',lore:{uid:5}}));
library.fixtures=stock.fixtures;
library.errands=stock.errands;
library.motives=stock.motives;
library.creatures=stock.creatures.map(c=>({...base.creatures[0]!,...c,moves:c.moves.map((m,i)=>({
  ...base.creatures[0]!.moves[i]!,...m
}))}));
Object.assign(library.campaign,{postage:stock.postage,courier:stock.courier,shipments:stock.shipments,journeys:stock.journeys});
// 补齐早班、晚班和夜生者三种排班条件，仍使用当期人物与画像。
library.campaign.workday={start:8,end:17,required:6,pay:3};
library.campaign.residents=library.campaign.residents.slice(0,6);
library.campaign.residents[1]!.nightborn=true;
library.supply.price=1;
library.supply.wage=16;

export class WorldGame extends Engine {
  constructor(file:string,settings:Settings={}) {super(file,{kit:library,...settings});}
}
export function startWorld(options:Parameters<typeof serve>[0]) { return serve({kit:library,...options}); }
export const pack=(file:string,kit=library)=>saves.pack(file,kit);
export const check=(input:unknown,kit=library)=>saves.check(input,kit);
export const restore=(input:unknown,folder:string,kit=library)=>saves.restore(input,folder,kit);
