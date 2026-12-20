// B5589 · 按交付顺序的工厂。导出名与根名一致。仅使用宿主提供的 three。
import {build} from './src/build.mjs';
export {build, releaseResources, setLayer} from './src/build.mjs';
export {fade, freezeStatic, releaseFrozen} from './src/batch.mjs';
export {material, texture, rawPaint, palettes} from './src/materials.mjs';
const names=[];
const part=name=>{names.push(name);return opts=>build(name,opts)};

// 方木柱列 · 承重点
export const COL_01A_1=part('COL_01A_1');
export const COL_01A_2=part('COL_01A_2');
export const COL_01A_3=part('COL_01A_3');
export const COL_01A_4=part('COL_01A_4');

// 方木柱列 · 跨间
export const COL_01B_1=part('COL_01B_1');
export const COL_01B_2=part('COL_01B_2');
export const COL_01B_3=part('COL_01B_3');
export const COL_01B_4=part('COL_01B_4');

// 方木柱列 · 截断
export const COL_01C_1=part('COL_01C_1');
export const COL_01C_2=part('COL_01C_2');
export const COL_01C_3=part('COL_01C_3');
export const COL_01C_4=part('COL_01C_4');

// 砌石拱架 · 承重点
export const COL_02A_1=part('COL_02A_1');
export const COL_02A_2=part('COL_02A_2');
export const COL_02A_3=part('COL_02A_3');
export const COL_02A_4=part('COL_02A_4');

// 砌石拱架 · 跨间
export const COL_02B_1=part('COL_02B_1');
export const COL_02B_2=part('COL_02B_2');
export const COL_02B_3=part('COL_02B_3');
export const COL_02B_4=part('COL_02B_4');

// 砌石拱架 · 截断
export const COL_02C_1=part('COL_02C_1');
export const COL_02C_2=part('COL_02C_2');
export const COL_02C_3=part('COL_02C_3');
export const COL_02C_4=part('COL_02C_4');

// 弯橡木肋梁 · 承重点
export const COL_05A_1=part('COL_05A_1');
export const COL_05A_2=part('COL_05A_2');
export const COL_05A_3=part('COL_05A_3');
export const COL_05A_4=part('COL_05A_4');

// 弯橡木肋梁 · 跨间
export const COL_05B_1=part('COL_05B_1');
export const COL_05B_2=part('COL_05B_2');
export const COL_05B_3=part('COL_05B_3');
export const COL_05B_4=part('COL_05B_4');

// 弯橡木肋梁 · 截断
export const COL_05C_1=part('COL_05C_1');
export const COL_05C_2=part('COL_05C_2');
export const COL_05C_3=part('COL_05C_3');
export const COL_05C_4=part('COL_05C_4');

// 凹槽圆柱 · 承重点
export const COL_03A_1=part('COL_03A_1');
export const COL_03A_2=part('COL_03A_2');
export const COL_03A_3=part('COL_03A_3');
export const COL_03A_4=part('COL_03A_4');

// 凹槽圆柱 · 跨间
export const COL_03B_1=part('COL_03B_1');
export const COL_03B_2=part('COL_03B_2');
export const COL_03B_3=part('COL_03B_3');
export const COL_03B_4=part('COL_03B_4');

// 凹槽圆柱 · 截断
export const COL_03C_1=part('COL_03C_1');
export const COL_03C_2=part('COL_03C_2');
export const COL_03C_3=part('COL_03C_3');
export const COL_03C_4=part('COL_03C_4');

// 工字支架 · 承重点
export const COL_04A_1=part('COL_04A_1');
export const COL_04A_2=part('COL_04A_2');
export const COL_04A_3=part('COL_04A_3');
export const COL_04A_4=part('COL_04A_4');

// 工字支架 · 跨间
export const COL_04B_1=part('COL_04B_1');
export const COL_04B_2=part('COL_04B_2');
export const COL_04B_3=part('COL_04B_3');
export const COL_04B_4=part('COL_04B_4');

// 工字支架 · 截断
export const COL_04C_1=part('COL_04C_1');
export const COL_04C_2=part('COL_04C_2');
export const COL_04C_3=part('COL_04C_3');
export const COL_04C_4=part('COL_04C_4');

// 砖砌方墩 · 承重点
export const COL_06A_1=part('COL_06A_1');
export const COL_06A_2=part('COL_06A_2');
export const COL_06A_3=part('COL_06A_3');
export const COL_06A_4=part('COL_06A_4');

// 砖砌方墩 · 跨间
export const COL_06B_1=part('COL_06B_1');
export const COL_06B_2=part('COL_06B_2');
export const COL_06B_3=part('COL_06B_3');
export const COL_06B_4=part('COL_06B_4');

// 砖砌方墩 · 截断
export const COL_06C_1=part('COL_06C_1');
export const COL_06C_2=part('COL_06C_2');
export const COL_06C_3=part('COL_06C_3');
export const COL_06C_4=part('COL_06C_4');

// 铜管束柱 · 承重点
export const COL_07A_1=part('COL_07A_1');
export const COL_07A_2=part('COL_07A_2');
export const COL_07A_3=part('COL_07A_3');
export const COL_07A_4=part('COL_07A_4');

// 铜管束柱 · 跨间
export const COL_07B_1=part('COL_07B_1');
export const COL_07B_2=part('COL_07B_2');
export const COL_07B_3=part('COL_07B_3');
export const COL_07B_4=part('COL_07B_4');

// 铜管束柱 · 截断
export const COL_07C_1=part('COL_07C_1');
export const COL_07C_2=part('COL_07C_2');
export const COL_07C_3=part('COL_07C_3');
export const COL_07C_4=part('COL_07C_4');

// 悬臂木架 · 承重点
export const COL_11A_1=part('COL_11A_1');
export const COL_11A_2=part('COL_11A_2');
export const COL_11A_3=part('COL_11A_3');
export const COL_11A_4=part('COL_11A_4');

// 悬臂木架 · 跨间
export const COL_11B_1=part('COL_11B_1');
export const COL_11B_2=part('COL_11B_2');
export const COL_11B_3=part('COL_11B_3');
export const COL_11B_4=part('COL_11B_4');

// 悬臂木架 · 截断
export const COL_11C_1=part('COL_11C_1');
export const COL_11C_2=part('COL_11C_2');
export const COL_11C_3=part('COL_11C_3');
export const COL_11C_4=part('COL_11C_4');

// 树干叉撑 · 承重点
export const COL_08A_1=part('COL_08A_1');
export const COL_08A_2=part('COL_08A_2');
export const COL_08A_3=part('COL_08A_3');
export const COL_08A_4=part('COL_08A_4');

// 树干叉撑 · 跨间
export const COL_08B_1=part('COL_08B_1');
export const COL_08B_2=part('COL_08B_2');
export const COL_08B_3=part('COL_08B_3');
export const COL_08B_4=part('COL_08B_4');

// 树干叉撑 · 截断
export const COL_08C_1=part('COL_08C_1');
export const COL_08C_2=part('COL_08C_2');
export const COL_08C_3=part('COL_08C_3');
export const COL_08C_4=part('COL_08C_4');

// 岩洞留柱 · 承重点
export const COL_09A_1=part('COL_09A_1');
export const COL_09A_2=part('COL_09A_2');
export const COL_09A_3=part('COL_09A_3');
export const COL_09A_4=part('COL_09A_4');

// 岩洞留柱 · 跨间
export const COL_09B_1=part('COL_09B_1');
export const COL_09B_2=part('COL_09B_2');
export const COL_09B_3=part('COL_09B_3');
export const COL_09B_4=part('COL_09B_4');

// 岩洞留柱 · 截断
export const COL_09C_1=part('COL_09C_1');
export const COL_09C_2=part('COL_09C_2');
export const COL_09C_3=part('COL_09C_3');
export const COL_09C_4=part('COL_09C_4');

// 细肋拱顶 · 承重点
export const COL_10A_1=part('COL_10A_1');
export const COL_10A_2=part('COL_10A_2');
export const COL_10A_3=part('COL_10A_3');
export const COL_10A_4=part('COL_10A_4');

// 细肋拱顶 · 跨间
export const COL_10B_1=part('COL_10B_1');
export const COL_10B_2=part('COL_10B_2');
export const COL_10B_3=part('COL_10B_3');
export const COL_10B_4=part('COL_10B_4');

// 细肋拱顶 · 截断
export const COL_10C_1=part('COL_10C_1');
export const COL_10C_2=part('COL_10C_2');
export const COL_10C_3=part('COL_10C_3');
export const COL_10C_4=part('COL_10C_4');

// 链吊支架 · 承重点
export const COL_12A_1=part('COL_12A_1');
export const COL_12A_2=part('COL_12A_2');
export const COL_12A_3=part('COL_12A_3');
export const COL_12A_4=part('COL_12A_4');

// 链吊支架 · 跨间
export const COL_12B_1=part('COL_12B_1');
export const COL_12B_2=part('COL_12B_2');
export const COL_12B_3=part('COL_12B_3');
export const COL_12B_4=part('COL_12B_4');

// 链吊支架 · 截断
export const COL_12C_1=part('COL_12C_1');
export const COL_12C_2=part('COL_12C_2');
export const COL_12C_3=part('COL_12C_3');
export const COL_12C_4=part('COL_12C_4');

// 街沿矮栏 · 直段
export const BDR_01A_1=part('BDR_01A_1');
export const BDR_01A_2=part('BDR_01A_2');
export const BDR_01A_3=part('BDR_01A_3');
export const BDR_01A_4=part('BDR_01A_4');

// 街沿矮栏 · 转折
export const BDR_01B_1=part('BDR_01B_1');
export const BDR_01B_2=part('BDR_01B_2');
export const BDR_01B_3=part('BDR_01B_3');
export const BDR_01B_4=part('BDR_01B_4');
export const BDR_01B_5=part('BDR_01B_5');

// 港区绳栏 · 直段
export const BDR_05A_1=part('BDR_05A_1');
export const BDR_05A_2=part('BDR_05A_2');
export const BDR_05A_3=part('BDR_05A_3');
export const BDR_05A_4=part('BDR_05A_4');

// 港区绳栏 · 转折
export const BDR_05B_1=part('BDR_05B_1');
export const BDR_05B_2=part('BDR_05B_2');
export const BDR_05B_3=part('BDR_05B_3');
export const BDR_05B_4=part('BDR_05B_4');
export const BDR_05B_5=part('BDR_05B_5');

// 临时围挡 · 直段
export const BDR_08A_1=part('BDR_08A_1');
export const BDR_08A_2=part('BDR_08A_2');
export const BDR_08A_3=part('BDR_08A_3');
export const BDR_08A_4=part('BDR_08A_4');

// 临时围挡 · 转折
export const BDR_08B_1=part('BDR_08B_1');
export const BDR_08B_2=part('BDR_08B_2');
export const BDR_08B_3=part('BDR_08B_3');
export const BDR_08B_4=part('BDR_08B_4');
export const BDR_08B_5=part('BDR_08B_5');

// 河边木栈道 · 路段
export const RTE_02A_1=part('RTE_02A_1');
export const RTE_02A_2=part('RTE_02A_2');
export const RTE_02A_3=part('RTE_02A_3');
export const RTE_02A_4=part('RTE_02A_4');

// 河边木栈道 · 路口
export const RTE_02B_1=part('RTE_02B_1');
export const RTE_02B_2=part('RTE_02B_2');
export const RTE_02B_3=part('RTE_02B_3');
export const RTE_02B_4=part('RTE_02B_4');
export const RTE_02B_5=part('RTE_02B_5');

// 河边木栈道 · 修复
export const RTE_02C_1=part('RTE_02C_1');
export const RTE_02C_2=part('RTE_02C_2');
export const RTE_02C_3=part('RTE_02C_3');
export const RTE_02C_4=part('RTE_02C_4');

// 城内卵石街 · 路段
export const RTE_01A_1=part('RTE_01A_1');
export const RTE_01A_2=part('RTE_01A_2');
export const RTE_01A_3=part('RTE_01A_3');
export const RTE_01A_4=part('RTE_01A_4');

// 城内卵石街 · 路口
export const RTE_01B_1=part('RTE_01B_1');
export const RTE_01B_2=part('RTE_01B_2');
export const RTE_01B_3=part('RTE_01B_3');
export const RTE_01B_4=part('RTE_01B_4');
export const RTE_01B_5=part('RTE_01B_5');

// 城内卵石街 · 修复
export const RTE_01C_1=part('RTE_01C_1');
export const RTE_01C_2=part('RTE_01C_2');
export const RTE_01C_3=part('RTE_01C_3');
export const RTE_01C_4=part('RTE_01C_4');

// 木梁小桥 · 桥面
export const BRG_01A_1=part('BRG_01A_1');
export const BRG_01A_2=part('BRG_01A_2');
export const BRG_01A_3=part('BRG_01A_3');
export const BRG_01A_4=part('BRG_01A_4');

// 木梁小桥 · 桥下
export const BRG_01B_1=part('BRG_01B_1');
export const BRG_01B_2=part('BRG_01B_2');
export const BRG_01B_3=part('BRG_01B_3');
export const BRG_01B_4=part('BRG_01B_4');

// 木梁小桥 · 桥侧
export const BRG_01C_1=part('BRG_01C_1');
export const BRG_01C_2=part('BRG_01C_2');
export const BRG_01C_3=part('BRG_01C_3');
export const BRG_01C_4=part('BRG_01C_4');

// 石拱桥 · 桥面
export const BRG_02A_1=part('BRG_02A_1');
export const BRG_02A_2=part('BRG_02A_2');
export const BRG_02A_3=part('BRG_02A_3');
export const BRG_02A_4=part('BRG_02A_4');
export const parts=Object.freeze(names);
