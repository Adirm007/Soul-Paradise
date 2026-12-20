// B8582 · 同步 Three.js 工厂。按交付单原顺序登记，取件不依赖试验台或外置图像。
import {register} from './src/build.mjs';
export {build,bridge,kit,joinPorts,setLayer,setState,setLift,cacheInfo,releaseInstance,releaseResources} from './src/build.mjs';
export {setBridge} from './src/bridges.mjs';
export {fade,freezeStatic,releaseFrozen} from './src/batch.mjs';
export {arcAt} from './src/herbs.mjs';
export {gauge,railTop} from './src/rail.mjs';
export {material,texture,palettes,rawPaint} from './src/materials.mjs';
const ids=[];
function part(id){ids.push(id);return register(id);}

// 窑区砖路 · 路段
export const RTE_03A_1=part('RTE_03A_1'),
  RTE_03A_2=part('RTE_03A_2'),
  RTE_03A_3=part('RTE_03A_3'),
  RTE_03A_4=part('RTE_03A_4');

// 窑区砖路 · 路口
export const RTE_03B_1=part('RTE_03B_1'),
  RTE_03B_2=part('RTE_03B_2'),
  RTE_03B_3=part('RTE_03B_3'),
  RTE_03B_4=part('RTE_03B_4'),
  RTE_03B_5=part('RTE_03B_5');

// 窑区砖路 · 修复
export const RTE_03C_1=part('RTE_03C_1'),
  RTE_03C_2=part('RTE_03C_2'),
  RTE_03C_3=part('RTE_03C_3'),
  RTE_03C_4=part('RTE_03C_4');

// 盆地矿轨 · 路段
export const RTE_04A_1=part('RTE_04A_1'),
  RTE_04A_2=part('RTE_04A_2'),
  RTE_04A_3=part('RTE_04A_3'),
  RTE_04A_4=part('RTE_04A_4');

// 盆地矿轨 · 路口
export const RTE_04B_1=part('RTE_04B_1'),
  RTE_04B_2=part('RTE_04B_2'),
  RTE_04B_3=part('RTE_04B_3'),
  RTE_04B_4=part('RTE_04B_4'),
  RTE_04B_5=part('RTE_04B_5');

// 盆地矿轨 · 修复
export const RTE_04C_1=part('RTE_04C_1'),
  RTE_04C_2=part('RTE_04C_2'),
  RTE_04C_3=part('RTE_04C_3'),
  RTE_04C_4=part('RTE_04C_4');

// 砾石大路 · 路段
export const RTE_05A_1=part('RTE_05A_1'),
  RTE_05A_2=part('RTE_05A_2'),
  RTE_05A_3=part('RTE_05A_3'),
  RTE_05A_4=part('RTE_05A_4');

// 砾石大路 · 路口
export const RTE_05B_1=part('RTE_05B_1'),
  RTE_05B_2=part('RTE_05B_2'),
  RTE_05B_3=part('RTE_05B_3'),
  RTE_05B_4=part('RTE_05B_4'),
  RTE_05B_5=part('RTE_05B_5');

// 砾石大路 · 修复
export const RTE_05C_1=part('RTE_05C_1'),
  RTE_05C_2=part('RTE_05C_2'),
  RTE_05C_3=part('RTE_05C_3'),
  RTE_05C_4=part('RTE_05C_4');

// 井下枕道 · 路段
export const RTE_10A_1=part('RTE_10A_1'),
  RTE_10A_2=part('RTE_10A_2'),
  RTE_10A_3=part('RTE_10A_3'),
  RTE_10A_4=part('RTE_10A_4');

// 井下枕道 · 路口
export const RTE_10B_1=part('RTE_10B_1'),
  RTE_10B_2=part('RTE_10B_2'),
  RTE_10B_3=part('RTE_10B_3'),
  RTE_10B_4=part('RTE_10B_4'),
  RTE_10B_5=part('RTE_10B_5');

// 井下枕道 · 修复
export const RTE_10C_1=part('RTE_10C_1'),
  RTE_10C_2=part('RTE_10C_2'),
  RTE_10C_3=part('RTE_10C_3'),
  RTE_10C_4=part('RTE_10C_4');

// 盐池堤道 · 路段
export const RTE_11A_1=part('RTE_11A_1'),
  RTE_11A_2=part('RTE_11A_2'),
  RTE_11A_3=part('RTE_11A_3'),
  RTE_11A_4=part('RTE_11A_4');

// 盐池堤道 · 路口
export const RTE_11B_1=part('RTE_11B_1'),
  RTE_11B_2=part('RTE_11B_2'),
  RTE_11B_3=part('RTE_11B_3'),
  RTE_11B_4=part('RTE_11B_4'),
  RTE_11B_5=part('RTE_11B_5');

// 盐池堤道 · 修复
export const RTE_11C_1=part('RTE_11C_1'),
  RTE_11C_2=part('RTE_11C_2'),
  RTE_11C_3=part('RTE_11C_3'),
  RTE_11C_4=part('RTE_11C_4');

// 泥田土埂 · 路段
export const RTE_12A_1=part('RTE_12A_1'),
  RTE_12A_2=part('RTE_12A_2'),
  RTE_12A_3=part('RTE_12A_3'),
  RTE_12A_4=part('RTE_12A_4');

// 泥田土埂 · 路口
export const RTE_12B_1=part('RTE_12B_1'),
  RTE_12B_2=part('RTE_12B_2'),
  RTE_12B_3=part('RTE_12B_3'),
  RTE_12B_4=part('RTE_12B_4'),
  RTE_12B_5=part('RTE_12B_5');

// 泥田土埂 · 修复
export const RTE_12C_1=part('RTE_12C_1'),
  RTE_12C_2=part('RTE_12C_2'),
  RTE_12C_3=part('RTE_12C_3'),
  RTE_12C_4=part('RTE_12C_4');

// 沙地毡道 · 路段
export const RTE_15A_1=part('RTE_15A_1'),
  RTE_15A_2=part('RTE_15A_2'),
  RTE_15A_3=part('RTE_15A_3'),
  RTE_15A_4=part('RTE_15A_4');

// 沙地毡道 · 路口
export const RTE_15B_1=part('RTE_15B_1'),
  RTE_15B_2=part('RTE_15B_2'),
  RTE_15B_3=part('RTE_15B_3'),
  RTE_15B_4=part('RTE_15B_4'),
  RTE_15B_5=part('RTE_15B_5');

// 沙地毡道 · 修复
export const RTE_15C_1=part('RTE_15C_1'),
  RTE_15C_2=part('RTE_15C_2'),
  RTE_15C_3=part('RTE_15C_3'),
  RTE_15C_4=part('RTE_15C_4');

// 碎玻璃嵌路 · 路段
export const RTE_16A_1=part('RTE_16A_1'),
  RTE_16A_2=part('RTE_16A_2'),
  RTE_16A_3=part('RTE_16A_3'),
  RTE_16A_4=part('RTE_16A_4');

// 碎玻璃嵌路 · 路口
export const RTE_16B_1=part('RTE_16B_1'),
  RTE_16B_2=part('RTE_16B_2'),
  RTE_16B_3=part('RTE_16B_3'),
  RTE_16B_4=part('RTE_16B_4'),
  RTE_16B_5=part('RTE_16B_5');

// 碎玻璃嵌路 · 修复
export const RTE_16C_1=part('RTE_16C_1'),
  RTE_16C_2=part('RTE_16C_2'),
  RTE_16C_3=part('RTE_16C_3'),
  RTE_16C_4=part('RTE_16C_4');

// 洞窟导水路 · 路段
export const RTE_17A_1=part('RTE_17A_1'),
  RTE_17A_2=part('RTE_17A_2'),
  RTE_17A_3=part('RTE_17A_3'),
  RTE_17A_4=part('RTE_17A_4');

// 洞窟导水路 · 路口
export const RTE_17B_1=part('RTE_17B_1'),
  RTE_17B_2=part('RTE_17B_2'),
  RTE_17B_3=part('RTE_17B_3'),
  RTE_17B_4=part('RTE_17B_4'),
  RTE_17B_5=part('RTE_17B_5');

// 洞窟导水路 · 修复
export const RTE_17C_1=part('RTE_17C_1'),
  RTE_17C_2=part('RTE_17C_2'),
  RTE_17C_3=part('RTE_17C_3'),
  RTE_17C_4=part('RTE_17C_4');

// 上层连屋便道 · 路段
export const RTE_18A_1=part('RTE_18A_1'),
  RTE_18A_2=part('RTE_18A_2'),
  RTE_18A_3=part('RTE_18A_3'),
  RTE_18A_4=part('RTE_18A_4');

// 上层连屋便道 · 路口
export const RTE_18B_1=part('RTE_18B_1'),
  RTE_18B_2=part('RTE_18B_2'),
  RTE_18B_3=part('RTE_18B_3'),
  RTE_18B_4=part('RTE_18B_4'),
  RTE_18B_5=part('RTE_18B_5');

// 上层连屋便道 · 修复
export const RTE_18C_1=part('RTE_18C_1'),
  RTE_18C_2=part('RTE_18C_2'),
  RTE_18C_3=part('RTE_18C_3'),
  RTE_18C_4=part('RTE_18C_4');

// 盘根桥 · 桥面
export const BRG_09A_1=part('BRG_09A_1'),
  BRG_09A_2=part('BRG_09A_2'),
  BRG_09A_3=part('BRG_09A_3'),
  BRG_09A_4=part('BRG_09A_4');

// 盘根桥 · 桥下
export const BRG_09B_1=part('BRG_09B_1'),
  BRG_09B_2=part('BRG_09B_2'),
  BRG_09B_3=part('BRG_09B_3'),
  BRG_09B_4=part('BRG_09B_4');

// 盘根桥 · 桥侧
export const BRG_09C_1=part('BRG_09C_1'),
  BRG_09C_2=part('BRG_09C_2'),
  BRG_09C_3=part('BRG_09C_3'),
  BRG_09C_4=part('BRG_09C_4');

// 提升桥 · 桥面
export const BRG_11A_1=part('BRG_11A_1'),
  BRG_11A_2=part('BRG_11A_2'),
  BRG_11A_3=part('BRG_11A_3'),
  BRG_11A_4=part('BRG_11A_4');

// 提升桥 · 桥下
export const BRG_11B_1=part('BRG_11B_1'),
  BRG_11B_2=part('BRG_11B_2'),
  BRG_11B_3=part('BRG_11B_3'),
  BRG_11B_4=part('BRG_11B_4');

// 提升桥 · 桥侧
export const BRG_11C_1=part('BRG_11C_1'),
  BRG_11C_2=part('BRG_11C_2'),
  BRG_11C_3=part('BRG_11C_3'),
  BRG_11C_4=part('BRG_11C_4');

// 旋转渡桥 · 桥面
export const BRG_12A_1=part('BRG_12A_1'),
  BRG_12A_2=part('BRG_12A_2'),
  BRG_12A_3=part('BRG_12A_3'),
  BRG_12A_4=part('BRG_12A_4');

// 旋转渡桥 · 桥下
export const BRG_12B_1=part('BRG_12B_1'),
  BRG_12B_2=part('BRG_12B_2'),
  BRG_12B_3=part('BRG_12B_3'),
  BRG_12B_4=part('BRG_12B_4');

// 旋转渡桥 · 桥侧
export const BRG_12C_1=part('BRG_12C_1'),
  BRG_12C_2=part('BRG_12C_2'),
  BRG_12C_3=part('BRG_12C_3'),
  BRG_12C_4=part('BRG_12C_4');

// 管线检修桥 · 桥面
export const BRG_13A_1=part('BRG_13A_1'),
  BRG_13A_2=part('BRG_13A_2'),
  BRG_13A_3=part('BRG_13A_3'),
  BRG_13A_4=part('BRG_13A_4');

// 管线检修桥 · 桥下
export const BRG_13B_1=part('BRG_13B_1'),
  BRG_13B_2=part('BRG_13B_2'),
  BRG_13B_3=part('BRG_13B_3'),
  BRG_13B_4=part('BRG_13B_4');

// 管线检修桥 · 桥侧
export const BRG_13C_1=part('BRG_13C_1'),
  BRG_13C_2=part('BRG_13C_2'),
  BRG_13C_3=part('BRG_13C_3'),
  BRG_13C_4=part('BRG_13C_4');

// 引水渠桥 · 桥面
export const BRG_14A_1=part('BRG_14A_1'),
  BRG_14A_2=part('BRG_14A_2'),
  BRG_14A_3=part('BRG_14A_3'),
  BRG_14A_4=part('BRG_14A_4');

// 引水渠桥 · 桥下
export const BRG_14B_1=part('BRG_14B_1'),
  BRG_14B_2=part('BRG_14B_2'),
  BRG_14B_3=part('BRG_14B_3'),
  BRG_14B_4=part('BRG_14B_4');

// 引水渠桥 · 桥侧
export const BRG_14C_1=part('BRG_14C_1'),
  BRG_14C_2=part('BRG_14C_2'),
  BRG_14C_3=part('BRG_14C_3'),
  BRG_14C_4=part('BRG_14C_4');

// 天然石梁 · 桥面
export const BRG_15A_1=part('BRG_15A_1'),
  BRG_15A_2=part('BRG_15A_2'),
  BRG_15A_3=part('BRG_15A_3'),
  BRG_15A_4=part('BRG_15A_4');

// 天然石梁 · 桥下
export const BRG_15B_1=part('BRG_15B_1'),
  BRG_15B_2=part('BRG_15B_2'),
  BRG_15B_3=part('BRG_15B_3'),
  BRG_15B_4=part('BRG_15B_4');

// 天然石梁 · 桥侧
export const BRG_15C_1=part('BRG_15C_1'),
  BRG_15C_2=part('BRG_15C_2'),
  BRG_15C_3=part('BRG_15C_3'),
  BRG_15C_4=part('BRG_15C_4');

// 栈架高桥 · 桥面
export const BRG_16A_1=part('BRG_16A_1'),
  BRG_16A_2=part('BRG_16A_2'),
  BRG_16A_3=part('BRG_16A_3'),
  BRG_16A_4=part('BRG_16A_4');

// 栈架高桥 · 桥下
export const BRG_16B_1=part('BRG_16B_1'),
  BRG_16B_2=part('BRG_16B_2'),
  BRG_16B_3=part('BRG_16B_3'),
  BRG_16B_4=part('BRG_16B_4');

// 栈架高桥 · 桥侧
export const BRG_16C_1=part('BRG_16C_1'),
  BRG_16C_2=part('BRG_16C_2'),
  BRG_16C_3=part('BRG_16C_3'),
  BRG_16C_4=part('BRG_16C_4');

// 荒地针茅 · 植株
export const HER_03A_1=part('HER_03A_1'),
  HER_03A_2=part('HER_03A_2'),
  HER_03A_3=part('HER_03A_3'),
  HER_03A_4=part('HER_03A_4');

// 荒地针茅 · 分布
export const HER_03B_1=part('HER_03B_1'),
  HER_03B_2=part('HER_03B_2'),
  HER_03B_3=part('HER_03B_3'),
  HER_03B_4=part('HER_03B_4');

// 矿坡耐灰草 · 植株
export const HER_04A_1=part('HER_04A_1'),
  HER_04A_2=part('HER_04A_2'),
  HER_04A_3=part('HER_04A_3'),
  HER_04A_4=part('HER_04A_4');

// 矿坡耐灰草 · 分布
export const HER_04B_1=part('HER_04B_1'),
  HER_04B_2=part('HER_04B_2'),
  HER_04B_3=part('HER_04B_3'),
  HER_04B_4=part('HER_04B_4');

// 裂石景天 · 植株
export const HER_14A_1=part('HER_14A_1'),
  HER_14A_2=part('HER_14A_2'),
  HER_14A_3=part('HER_14A_3'),
  HER_14A_4=part('HER_14A_4');

// 裂石景天 · 分布
export const HER_14B_1=part('HER_14B_1'),
  HER_14B_2=part('HER_14B_2'),
  HER_14B_3=part('HER_14B_3'),
  HER_14B_4=part('HER_14B_4');

// 沙地龙舌兰 · 植株
export const HER_15A_1=part('HER_15A_1'),
  HER_15A_2=part('HER_15A_2'),
  HER_15A_3=part('HER_15A_3'),
  HER_15A_4=part('HER_15A_4');

// 沙地龙舌兰 · 分布
export const HER_15B_1=part('HER_15B_1'),
  HER_15B_2=part('HER_15B_2'),
  HER_15B_3=part('HER_15B_3'),
  HER_15B_4=part('HER_15B_4');

// 空心蓬草 · 植株
export const HER_16A_1=part('HER_16A_1'),
  HER_16A_2=part('HER_16A_2'),
  HER_16A_3=part('HER_16A_3'),
  HER_16A_4=part('HER_16A_4');

// 空心蓬草 · 分布
export const HER_16B_1=part('HER_16B_1'),
  HER_16B_2=part('HER_16B_2'),
  HER_16B_3=part('HER_16B_3'),
  HER_16B_4=part('HER_16B_4');

// 洞底杯菌 · 植株
export const HER_19A_1=part('HER_19A_1'),
  HER_19A_2=part('HER_19A_2'),
  HER_19A_3=part('HER_19A_3'),
  HER_19A_4=part('HER_19A_4');

// 洞底杯菌 · 分布
export const HER_19B_1=part('HER_19B_1'),
  HER_19B_2=part('HER_19B_2'),
  HER_19B_3=part('HER_19B_3'),
  HER_19B_4=part('HER_19B_4');

// 垂须菌 · 植株
export const HER_20A_1=part('HER_20A_1'),
  HER_20A_2=part('HER_20A_2'),
  HER_20A_3=part('HER_20A_3'),
  HER_20A_4=part('HER_20A_4');

// 垂须菌 · 分布
export const HER_20B_1=part('HER_20B_1'),
  HER_20B_2=part('HER_20B_2'),
  HER_20B_3=part('HER_20B_3'),
  HER_20B_4=part('HER_20B_4');

// 盐生玻璃草 · 植株
export const HER_21A_1=part('HER_21A_1'),
  HER_21A_2=part('HER_21A_2'),
  HER_21A_3=part('HER_21A_3'),
  HER_21A_4=part('HER_21A_4');

// 盐生玻璃草 · 分布
export const HER_21B_1=part('HER_21B_1'),
  HER_21B_2=part('HER_21B_2'),
  HER_21B_3=part('HER_21B_3'),
  HER_21B_4=part('HER_21B_4');

// 攀墙常春藤 · 植株
export const HER_25A_1=part('HER_25A_1'),
  HER_25A_2=part('HER_25A_2'),
  HER_25A_3=part('HER_25A_3'),
  HER_25A_4=part('HER_25A_4');

// 攀墙常春藤 · 分布
export const HER_25B_1=part('HER_25B_1'),
  HER_25B_2=part('HER_25B_2'),
  HER_25B_3=part('HER_25B_3'),
  HER_25B_4=part('HER_25B_4');

// 细丝寄生藤 · 植株
export const HER_26A_1=part('HER_26A_1'),
  HER_26A_2=part('HER_26A_2'),
  HER_26A_3=part('HER_26A_3'),
  HER_26A_4=part('HER_26A_4');

// 细丝寄生藤 · 分布
export const HER_26B_1=part('HER_26B_1'),
  HER_26B_2=part('HER_26B_2'),
  HER_26B_3=part('HER_26B_3'),
  HER_26B_4=part('HER_26B_4');

// 蜜穗花 · 植株
export const HER_27A_1=part('HER_27A_1'),
  HER_27A_2=part('HER_27A_2'),
  HER_27A_3=part('HER_27A_3'),
  HER_27A_4=part('HER_27A_4');

// 蜜穗花 · 分布
export const HER_27B_1=part('HER_27B_1'),
  HER_27B_2=part('HER_27B_2'),
  HER_27B_3=part('HER_27B_3'),
  HER_27B_4=part('HER_27B_4');

// 沼地瓶草 · 植株
export const HER_28A_1=part('HER_28A_1'),
  HER_28A_2=part('HER_28A_2'),
  HER_28A_3=part('HER_28A_3'),
  HER_28A_4=part('HER_28A_4');

// 沼地瓶草 · 分布
export const HER_28B_1=part('HER_28B_1'),
  HER_28B_2=part('HER_28B_2'),
  HER_28B_3=part('HER_28B_3'),
  HER_28B_4=part('HER_28B_4');

// 裂隙石花 · 植株
export const HER_29A_1=part('HER_29A_1'),
  HER_29A_2=part('HER_29A_2'),
  HER_29A_3=part('HER_29A_3'),
  HER_29A_4=part('HER_29A_4');

// 裂隙石花 · 分布
export const HER_29B_1=part('HER_29B_1'),
  HER_29B_2=part('HER_29B_2'),
  HER_29B_3=part('HER_29B_3'),
  HER_29B_4=part('HER_29B_4');

// 林缘宽叶草 · 植株
export const HER_31A_1=part('HER_31A_1'),
  HER_31A_2=part('HER_31A_2'),
  HER_31A_3=part('HER_31A_3'),
  HER_31A_4=part('HER_31A_4');

// 林缘宽叶草 · 分布
export const HER_31B_1=part('HER_31B_1'),
  HER_31B_2=part('HER_31B_2'),
  HER_31B_3=part('HER_31B_3'),
  HER_31B_4=part('HER_31B_4');

// 浆汁药草 · 植株
export const HER_32A_1=part('HER_32A_1'),
  HER_32A_2=part('HER_32A_2'),
  HER_32A_3=part('HER_32A_3'),
  HER_32A_4=part('HER_32A_4');

// 浆汁药草 · 分布
export const HER_32B_1=part('HER_32B_1'),
  HER_32B_2=part('HER_32B_2'),
  HER_32B_3=part('HER_32B_3'),
  HER_32B_4=part('HER_32B_4');

// 车辙小雏菊 · 植株
export const HER_33A_1=part('HER_33A_1'),
  HER_33A_2=part('HER_33A_2'),
  HER_33A_3=part('HER_33A_3'),
  HER_33A_4=part('HER_33A_4');

// 车辙小雏菊 · 分布
export const HER_33B_1=part('HER_33B_1'),
  HER_33B_2=part('HER_33B_2'),
  HER_33B_3=part('HER_33B_3'),
  HER_33B_4=part('HER_33B_4');

// 篱边藤豆 · 植株
export const HER_34A_1=part('HER_34A_1'),
  HER_34A_2=part('HER_34A_2'),
  HER_34A_3=part('HER_34A_3'),
  HER_34A_4=part('HER_34A_4');

// 篱边藤豆 · 分布
export const HER_34B_1=part('HER_34B_1'),
  HER_34B_2=part('HER_34B_2'),
  HER_34B_3=part('HER_34B_3'),
  HER_34B_4=part('HER_34B_4');

// 地下根须束 · 植株
export const HER_35A_1=part('HER_35A_1'),
  HER_35A_2=part('HER_35A_2'),
  HER_35A_3=part('HER_35A_3'),
  HER_35A_4=part('HER_35A_4');

// 地下根须束 · 分布
export const HER_35B_1=part('HER_35B_1'),
  HER_35B_2=part('HER_35B_2'),
  HER_35B_3=part('HER_35B_3'),
  HER_35B_4=part('HER_35B_4');

// 露宿帐篷
export const CMP_01_1=part('CMP_01_1'),
  CMP_01_2=part('CMP_01_2'),
  CMP_01_3=part('CMP_01_3'),
  CMP_01_4=part('CMP_01_4');

// 休息物
export const CMP_02_1=part('CMP_02_1'),
  CMP_02_2=part('CMP_02_2'),
  CMP_02_3=part('CMP_02_3'),
  CMP_02_4=part('CMP_02_4');

// 营火
export const CMP_03_1=part('CMP_03_1'),
  CMP_03_2=part('CMP_03_2'),
  CMP_03_3=part('CMP_03_3'),
  CMP_03_4=part('CMP_03_4'),
  CMP_03_5=part('CMP_03_5');

// 营地烹调
export const CMP_04_1=part('CMP_04_1'),
  CMP_04_2=part('CMP_04_2'),
  CMP_04_3=part('CMP_04_3'),
  CMP_04_4=part('CMP_04_4');

// 夜巡器材
export const CMP_05_1=part('CMP_05_1'),
  CMP_05_2=part('CMP_05_2'),
  CMP_05_3=part('CMP_05_3'),
  CMP_05_4=part('CMP_05_4');

// 驿道补给
export const CMP_06_1=part('CMP_06_1'),
  CMP_06_2=part('CMP_06_2'),
  CMP_06_3=part('CMP_06_3'),
  CMP_06_4=part('CMP_06_4');

// 临时避难棚
export const CMP_07_1=part('CMP_07_1'),
  CMP_07_2=part('CMP_07_2'),
  CMP_07_3=part('CMP_07_3'),
  CMP_07_4=part('CMP_07_4');

// 林间采集
export const CMP_08_1=part('CMP_08_1'),
  CMP_08_2=part('CMP_08_2'),
  CMP_08_3=part('CMP_08_3'),
  CMP_08_4=part('CMP_08_4');

// 农场地表
export const CMP_09_1=part('CMP_09_1'),
  CMP_09_2=part('CMP_09_2'),
  CMP_09_3=part('CMP_09_3'),
  CMP_09_4=part('CMP_09_4');

// 谷物田
export const CMP_10_1=part('CMP_10_1'),
  CMP_10_2=part('CMP_10_2'),
  CMP_10_3=part('CMP_10_3'),
  CMP_10_4=part('CMP_10_4');

// 蔬菜田
export const CMP_11_1=part('CMP_11_1'),
  CMP_11_2=part('CMP_11_2'),
  CMP_11_3=part('CMP_11_3'),
  CMP_11_4=part('CMP_11_4');

// 葡萄园
export const CMP_12_1=part('CMP_12_1'),
  CMP_12_2=part('CMP_12_2'),
  CMP_12_3=part('CMP_12_3'),
  CMP_12_4=part('CMP_12_4');

// 谷仓外沿
export const CMP_13_1=part('CMP_13_1'),
  CMP_13_2=part('CMP_13_2'),
  CMP_13_3=part('CMP_13_3'),
  CMP_13_4=part('CMP_13_4');

// 农舍院子
export const CMP_14_1=part('CMP_14_1'),
  CMP_14_2=part('CMP_14_2'),
  CMP_14_3=part('CMP_14_3'),
  CMP_14_4=part('CMP_14_4');

// 沙地营具
export const CMP_16_1=part('CMP_16_1'),
  CMP_16_2=part('CMP_16_2'),
  CMP_16_3=part('CMP_16_3'),
  CMP_16_4=part('CMP_16_4');

// 采矿工作区
export const MIN_01_1=part('MIN_01_1'),
  MIN_01_2=part('MIN_01_2'),
  MIN_01_3=part('MIN_01_3'),
  MIN_01_4=part('MIN_01_4');

// 采矿器具
export const MIN_02_1=part('MIN_02_1'),
  MIN_02_2=part('MIN_02_2'),
  MIN_02_3=part('MIN_02_3'),
  MIN_02_4=part('MIN_02_4');

// 采矿物料
export const MIN_03_1=part('MIN_03_1'),
  MIN_03_2=part('MIN_03_2'),
  MIN_03_3=part('MIN_03_3'),
  MIN_03_4=part('MIN_03_4');

// 选矿工作区
export const MIN_04_1=part('MIN_04_1'),
  MIN_04_2=part('MIN_04_2'),
  MIN_04_3=part('MIN_04_3'),
  MIN_04_4=part('MIN_04_4');

// 选矿器具
export const MIN_05_1=part('MIN_05_1'),
  MIN_05_2=part('MIN_05_2'),
  MIN_05_3=part('MIN_05_3'),
  MIN_05_4=part('MIN_05_4');

// 选矿物料
export const MIN_06_1=part('MIN_06_1'),
  MIN_06_2=part('MIN_06_2'),
  MIN_06_3=part('MIN_06_3'),
  MIN_06_4=part('MIN_06_4');

// 修车工作区
export const MIN_28_1=part('MIN_28_1'),
  MIN_28_2=part('MIN_28_2'),
  MIN_28_3=part('MIN_28_3'),
  MIN_28_4=part('MIN_28_4');

// 修车器具
export const MIN_29_1=part('MIN_29_1'),
  MIN_29_2=part('MIN_29_2'),
  MIN_29_3=part('MIN_29_3'),
  MIN_29_4=part('MIN_29_4');

// 修车物料
export const MIN_30_1=part('MIN_30_1'),
  MIN_30_2=part('MIN_30_2'),
  MIN_30_3=part('MIN_30_3'),
  MIN_30_4=part('MIN_30_4');
export const parts=Object.freeze(ids);
