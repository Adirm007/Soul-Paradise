// 唯一入口。每个具名工厂独立创建一件 Three.js 布景，零网络请求。
export {OBJ_02_1} from './screen.mjs';
export {TRC_02_1,TRC_02_2,TRC_04_1,TRC_04_2,TRC_06_1,TRC_06_2,TRC_06_3,TRC_06_4,
  TRC_07_1,TRC_07_2,TRC_07_3,TRC_07_4,threadSign,receiptSign,affix} from './marks.mjs';
export {HME_04_1,HME_04_2,HME_04_3,HME_04_4,HME_04_5,HME_05_1,HME_05_2,HME_05_3,HME_05_4,bed,canopy} from './beds.mjs';
export {HME_08_1,HME_08_2,HME_08_3,HME_08_4,HME_10_1,HME_10_2,HME_10_3,HME_10_4,hang} from './home.mjs';
export {HME_20_1,HME_20_2,HME_20_3,HME_20_4,HME_22_1,HME_22_2,HME_22_3,HME_22_4,
  HME_25_1,HME_25_2,HME_25_3,HME_25_4} from './parlor.mjs';
export {swatch,sheet,clothMaterial,dyes} from './weave.mjs';
export {instances,dims} from './loom.mjs';

import {reduced} from './loom.mjs';
import {OBJ_02_1} from './screen.mjs';
import {bed,canopy} from './beds.mjs';
import {HME_20_1} from './parlor.mjs';
// 仅对这四种大件开放远景变体。裸绳床保留实编床屉。
export function forMap(kind,options={}) {
  const make=({screen:OBJ_02_1,bed,canopy,chair:HME_20_1})[kind];
  if(!make)throw Error('无此轻量版 '+kind);
  return kind==='bed'&&options.linen===false?make(options):reduced(make,options);
}

// 传入 {...item,...pose(item)}，保留网格西北角。deckNW 是楼面西北角的 X、Z。
export function placeScreen(screen,item,[x,z]=[0,0]) {
  if(screen.userData.pick!=='screen'||!(item.width>0&&item.depth>0&&[item.x,item.y,item.angle,x,z].every(Number.isFinite)))
    throw Error('需要 screen、原格坐标及其旋转后的 pose');
  screen.position.set(x+item.x+item.width*.5,0,z+item.y+item.depth*.5);
  screen.rotation.y=-item.angle*Math.PI/180;
  return screen;
}
