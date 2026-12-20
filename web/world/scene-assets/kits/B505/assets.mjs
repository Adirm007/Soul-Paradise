// B505 场景件唯一入口。先 await prepare() 加载本地贴图，工厂均同步返回独立根节点。
export {prepare,bindTextures,materials,disposeMaterials,atlas,tile,uv} from './materials.mjs';
export {disposeGeometry,size} from './geom.mjs';
export {MRK_01_1,MRK_01_2,MRK_01_3,MRK_01_4} from './laundry.mjs';
export {MRK_02_1,MRK_02_2,MRK_02_3,MRK_02_4} from './market.mjs';
export {MRK_03_1,MRK_03_2,MRK_03_3,MRK_03_4} from './barrow.mjs';
export {MRK_04_1,MRK_04_2,MRK_04_3,MRK_05_1,MRK_05_2,MRK_05_3} from './wayside.mjs';
export {MRK_06_1,MRK_06_2,MRK_06_3} from './ruin.mjs';
export {landmark,arts,fromMark,placeMark,fade} from './landmarks.mjs';
export {TRC_01_1,TRC_01_2,TRC_03_1,TRC_03_2,TRC_05_1,TRC_05_2,TRC_05_3,TRC_05_4,
  TRC_08_1,TRC_08_2,TRC_08_3,TRC_08_4,stamps,stampKeys,sign,trace,orient,affix} from './traces.mjs';
export {WAL_01A_1,WAL_01A_2,WAL_01A_3,WAL_01A_4,bay,wallProfile} from './wall.mjs';
export {WAL_01B_1,WAL_01B_2,WAL_01B_3,WAL_01B_4,WAL_01B_5,junction} from './junctions.mjs';
export {wallRun,wallNetwork,floorPlan,rectangle,openedLine} from './walls.mjs';
export {fixedCopies} from './reuse.mjs';
