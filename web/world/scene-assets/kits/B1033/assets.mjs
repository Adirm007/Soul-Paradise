// B1033 · 所有工厂在 await prepare() 后同步返回可独立移动的 Object3D。
export {prepare,release} from './source/forge.mjs';
export {cutaway,instance,consolidate,finishes} from './source/forge.mjs';
export {WAY_05_1,WAY_05_2,WAY_05_3,WAY_05_4} from './source/stone.mjs';
export {profile,stairsPath} from './source/flight.mjs';
export {WAY_06_1,WAY_06_2,WAY_06_3,WAY_06_4,stoneStair} from './source/rail.mjs';
export * from './source/sets.mjs';
export * from './source/ladder.mjs';
// 墙体另从 source/walls.mjs 取件，单独过梯时不读街市和墙面模块。
