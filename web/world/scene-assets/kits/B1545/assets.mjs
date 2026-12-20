// B1545 · 地层与行走面。只导出交付单中的 270 个实物以及装配、复验用公共接口。
import {register,nodes} from './src/catalog.mjs';
export {build,setLayer,heightAt,releaseResources} from './src/catalog.mjs';
export {pigments,zones,family} from './src/strata.mjs';
export {stoneKey,terrainMaterial,material,texture,rawPaint,usedPaints} from './src/materials.mjs';
export {fade,freezeStatic,releaseFrozen} from './src/static.mjs';
// GEO-01A · 白陶荒原红黏土 · 地基
export const GEO_01A_1=register('GEO_01A_1'),
             GEO_01A_2=register('GEO_01A_2'),
             GEO_01A_3=register('GEO_01A_3'),
             GEO_01A_4=register('GEO_01A_4');
// GEO-01B · 白陶荒原红黏土 · 地形切边
export const GEO_01B_1=register('GEO_01B_1'),
             GEO_01B_2=register('GEO_01B_2'),
             GEO_01B_3=register('GEO_01B_3'),
             GEO_01B_4=register('GEO_01B_4'),
             GEO_01B_5=register('GEO_01B_5');
// GEO-01C · 白陶荒原红黏土 · 行走面
export const GEO_01C_1=register('GEO_01C_1'),
             GEO_01C_2=register('GEO_01C_2'),
             GEO_01C_3=register('GEO_01C_3'),
             GEO_01C_4=register('GEO_01C_4'),
             GEO_01C_5=register('GEO_01C_5');
// GEO-01D · 白陶荒原红黏土 · 地貌特写
export const GEO_01D_1=register('GEO_01D_1'),
             GEO_01D_2=register('GEO_01D_2'),
             GEO_01D_3=register('GEO_01D_3'),
             GEO_01D_4=register('GEO_01D_4');
// GEO-02A · 熔炉盆地板岩 · 地基
export const GEO_02A_1=register('GEO_02A_1'),
             GEO_02A_2=register('GEO_02A_2'),
             GEO_02A_3=register('GEO_02A_3'),
             GEO_02A_4=register('GEO_02A_4');
// GEO-02B · 熔炉盆地板岩 · 地形切边
export const GEO_02B_1=register('GEO_02B_1'),
             GEO_02B_2=register('GEO_02B_2'),
             GEO_02B_3=register('GEO_02B_3'),
             GEO_02B_4=register('GEO_02B_4'),
             GEO_02B_5=register('GEO_02B_5');
// GEO-02C · 熔炉盆地板岩 · 行走面
export const GEO_02C_1=register('GEO_02C_1'),
             GEO_02C_2=register('GEO_02C_2'),
             GEO_02C_3=register('GEO_02C_3'),
             GEO_02C_4=register('GEO_02C_4'),
             GEO_02C_5=register('GEO_02C_5');
// GEO-02D · 熔炉盆地板岩 · 地貌特写
export const GEO_02D_1=register('GEO_02D_1'),
             GEO_02D_2=register('GEO_02D_2'),
             GEO_02D_3=register('GEO_02D_3'),
             GEO_02D_4=register('GEO_02D_4');
// GEO-04A · 石灰台地 · 地基
export const GEO_04A_1=register('GEO_04A_1'),
             GEO_04A_2=register('GEO_04A_2'),
             GEO_04A_3=register('GEO_04A_3'),
             GEO_04A_4=register('GEO_04A_4');
// GEO-04B · 石灰台地 · 地形切边
export const GEO_04B_1=register('GEO_04B_1'),
             GEO_04B_2=register('GEO_04B_2'),
             GEO_04B_3=register('GEO_04B_3'),
             GEO_04B_4=register('GEO_04B_4'),
             GEO_04B_5=register('GEO_04B_5');
// GEO-04C · 石灰台地 · 行走面
export const GEO_04C_1=register('GEO_04C_1'),
             GEO_04C_2=register('GEO_04C_2'),
             GEO_04C_3=register('GEO_04C_3'),
             GEO_04C_4=register('GEO_04C_4'),
             GEO_04C_5=register('GEO_04C_5');
// GEO-04D · 石灰台地 · 地貌特写
export const GEO_04D_1=register('GEO_04D_1'),
             GEO_04D_2=register('GEO_04D_2'),
             GEO_04D_3=register('GEO_04D_3'),
             GEO_04D_4=register('GEO_04D_4');
// GEO-05A · 盐壳平原 · 地基
export const GEO_05A_1=register('GEO_05A_1'),
             GEO_05A_2=register('GEO_05A_2'),
             GEO_05A_3=register('GEO_05A_3'),
             GEO_05A_4=register('GEO_05A_4');
// GEO-05B · 盐壳平原 · 地形切边
export const GEO_05B_1=register('GEO_05B_1'),
             GEO_05B_2=register('GEO_05B_2'),
             GEO_05B_3=register('GEO_05B_3'),
             GEO_05B_4=register('GEO_05B_4'),
             GEO_05B_5=register('GEO_05B_5');
// GEO-05C · 盐壳平原 · 行走面
export const GEO_05C_1=register('GEO_05C_1'),
             GEO_05C_2=register('GEO_05C_2'),
             GEO_05C_3=register('GEO_05C_3'),
             GEO_05C_4=register('GEO_05C_4'),
             GEO_05C_5=register('GEO_05C_5');
// GEO-05D · 盐壳平原 · 地貌特写
export const GEO_05D_1=register('GEO_05D_1'),
             GEO_05D_2=register('GEO_05D_2'),
             GEO_05D_3=register('GEO_05D_3'),
             GEO_05D_4=register('GEO_05D_4');
// GEO-06A · 干河砾床 · 地基
export const GEO_06A_1=register('GEO_06A_1'),
             GEO_06A_2=register('GEO_06A_2'),
             GEO_06A_3=register('GEO_06A_3'),
             GEO_06A_4=register('GEO_06A_4');
// GEO-06B · 干河砾床 · 地形切边
export const GEO_06B_1=register('GEO_06B_1'),
             GEO_06B_2=register('GEO_06B_2'),
             GEO_06B_3=register('GEO_06B_3'),
             GEO_06B_4=register('GEO_06B_4'),
             GEO_06B_5=register('GEO_06B_5');
// GEO-06C · 干河砾床 · 行走面
export const GEO_06C_1=register('GEO_06C_1'),
             GEO_06C_2=register('GEO_06C_2'),
             GEO_06C_3=register('GEO_06C_3'),
             GEO_06C_4=register('GEO_06C_4'),
             GEO_06C_5=register('GEO_06C_5');
// GEO-06D · 干河砾床 · 地貌特写
export const GEO_06D_1=register('GEO_06D_1'),
             GEO_06D_2=register('GEO_06D_2'),
             GEO_06D_3=register('GEO_06D_3'),
             GEO_06D_4=register('GEO_06D_4');
// GEO-07A · 红砂风积层 · 地基
export const GEO_07A_1=register('GEO_07A_1'),
             GEO_07A_2=register('GEO_07A_2'),
             GEO_07A_3=register('GEO_07A_3'),
             GEO_07A_4=register('GEO_07A_4');
// GEO-07B · 红砂风积层 · 地形切边
export const GEO_07B_1=register('GEO_07B_1'),
             GEO_07B_2=register('GEO_07B_2'),
             GEO_07B_3=register('GEO_07B_3'),
             GEO_07B_4=register('GEO_07B_4'),
             GEO_07B_5=register('GEO_07B_5');
// GEO-07C · 红砂风积层 · 行走面
export const GEO_07C_1=register('GEO_07C_1'),
             GEO_07C_2=register('GEO_07C_2'),
             GEO_07C_3=register('GEO_07C_3'),
             GEO_07C_4=register('GEO_07C_4'),
             GEO_07C_5=register('GEO_07C_5');
// GEO-07D · 红砂风积层 · 地貌特写
export const GEO_07D_1=register('GEO_07D_1'),
             GEO_07D_2=register('GEO_07D_2'),
             GEO_07D_3=register('GEO_07D_3'),
             GEO_07D_4=register('GEO_07D_4');
// GEO-08A · 窑渣地 · 地基
export const GEO_08A_1=register('GEO_08A_1'),
             GEO_08A_2=register('GEO_08A_2'),
             GEO_08A_3=register('GEO_08A_3'),
             GEO_08A_4=register('GEO_08A_4');
// GEO-08B · 窑渣地 · 地形切边
export const GEO_08B_1=register('GEO_08B_1'),
             GEO_08B_2=register('GEO_08B_2'),
             GEO_08B_3=register('GEO_08B_3'),
             GEO_08B_4=register('GEO_08B_4'),
             GEO_08B_5=register('GEO_08B_5');
// GEO-08C · 窑渣地 · 行走面
export const GEO_08C_1=register('GEO_08C_1'),
             GEO_08C_2=register('GEO_08C_2'),
             GEO_08C_3=register('GEO_08C_3'),
             GEO_08C_4=register('GEO_08C_4'),
             GEO_08C_5=register('GEO_08C_5');
// GEO-08D · 窑渣地 · 地貌特写
export const GEO_08D_1=register('GEO_08D_1'),
             GEO_08D_2=register('GEO_08D_2'),
             GEO_08D_3=register('GEO_08D_3'),
             GEO_08D_4=register('GEO_08D_4');
// GEO-09A · 铁矿脉 · 地基
export const GEO_09A_1=register('GEO_09A_1'),
             GEO_09A_2=register('GEO_09A_2'),
             GEO_09A_3=register('GEO_09A_3'),
             GEO_09A_4=register('GEO_09A_4');
// GEO-09B · 铁矿脉 · 地形切边
export const GEO_09B_1=register('GEO_09B_1'),
             GEO_09B_2=register('GEO_09B_2'),
             GEO_09B_3=register('GEO_09B_3'),
             GEO_09B_4=register('GEO_09B_4'),
             GEO_09B_5=register('GEO_09B_5');
// GEO-09C · 铁矿脉 · 行走面
export const GEO_09C_1=register('GEO_09C_1'),
             GEO_09C_2=register('GEO_09C_2'),
             GEO_09C_3=register('GEO_09C_3'),
             GEO_09C_4=register('GEO_09C_4'),
             GEO_09C_5=register('GEO_09C_5');
// GEO-09D · 铁矿脉 · 地貌特写
export const GEO_09D_1=register('GEO_09D_1'),
             GEO_09D_2=register('GEO_09D_2'),
             GEO_09D_3=register('GEO_09D_3'),
             GEO_09D_4=register('GEO_09D_4');
// GEO-10A · 火山灰台 · 地基
export const GEO_10A_1=register('GEO_10A_1'),
             GEO_10A_2=register('GEO_10A_2'),
             GEO_10A_3=register('GEO_10A_3'),
             GEO_10A_4=register('GEO_10A_4');
// GEO-10B · 火山灰台 · 地形切边
export const GEO_10B_1=register('GEO_10B_1'),
             GEO_10B_2=register('GEO_10B_2'),
             GEO_10B_3=register('GEO_10B_3'),
             GEO_10B_4=register('GEO_10B_4'),
             GEO_10B_5=register('GEO_10B_5');
// GEO-10C · 火山灰台 · 行走面
export const GEO_10C_1=register('GEO_10C_1'),
             GEO_10C_2=register('GEO_10C_2'),
             GEO_10C_3=register('GEO_10C_3'),
             GEO_10C_4=register('GEO_10C_4'),
             GEO_10C_5=register('GEO_10C_5');
// GEO-10D · 火山灰台 · 地貌特写
export const GEO_10D_1=register('GEO_10D_1'),
             GEO_10D_2=register('GEO_10D_2'),
             GEO_10D_3=register('GEO_10D_3'),
             GEO_10D_4=register('GEO_10D_4');
// GEO-11A · 玻璃渣带 · 地基
export const GEO_11A_1=register('GEO_11A_1'),
             GEO_11A_2=register('GEO_11A_2'),
             GEO_11A_3=register('GEO_11A_3'),
             GEO_11A_4=register('GEO_11A_4');
// GEO-11B · 玻璃渣带 · 地形切边
export const GEO_11B_1=register('GEO_11B_1'),
             GEO_11B_2=register('GEO_11B_2'),
             GEO_11B_3=register('GEO_11B_3'),
             GEO_11B_4=register('GEO_11B_4'),
             GEO_11B_5=register('GEO_11B_5');
// GEO-11C · 玻璃渣带 · 行走面
export const GEO_11C_1=register('GEO_11C_1'),
             GEO_11C_2=register('GEO_11C_2'),
             GEO_11C_3=register('GEO_11C_3'),
             GEO_11C_4=register('GEO_11C_4'),
             GEO_11C_5=register('GEO_11C_5');
// GEO-11D · 玻璃渣带 · 地貌特写
export const GEO_11D_1=register('GEO_11D_1'),
             GEO_11D_2=register('GEO_11D_2'),
             GEO_11D_3=register('GEO_11D_3'),
             GEO_11D_4=register('GEO_11D_4');
// GEO-12A · 玄岩柱地 · 地基
export const GEO_12A_1=register('GEO_12A_1'),
             GEO_12A_2=register('GEO_12A_2'),
             GEO_12A_3=register('GEO_12A_3'),
             GEO_12A_4=register('GEO_12A_4');
// GEO-12B · 玄岩柱地 · 地形切边
export const GEO_12B_1=register('GEO_12B_1'),
             GEO_12B_2=register('GEO_12B_2'),
             GEO_12B_3=register('GEO_12B_3'),
             GEO_12B_4=register('GEO_12B_4'),
             GEO_12B_5=register('GEO_12B_5');
// GEO-12C · 玄岩柱地 · 行走面
export const GEO_12C_1=register('GEO_12C_1'),
             GEO_12C_2=register('GEO_12C_2'),
             GEO_12C_3=register('GEO_12C_3'),
             GEO_12C_4=register('GEO_12C_4'),
             GEO_12C_5=register('GEO_12C_5');
// GEO-12D · 玄岩柱地 · 地貌特写
export const GEO_12D_1=register('GEO_12D_1'),
             GEO_12D_2=register('GEO_12D_2'),
             GEO_12D_3=register('GEO_12D_3'),
             GEO_12D_4=register('GEO_12D_4');
// GEO-16A · 洞底凝灰岩 · 地基
export const GEO_16A_1=register('GEO_16A_1'),
             GEO_16A_2=register('GEO_16A_2'),
             GEO_16A_3=register('GEO_16A_3'),
             GEO_16A_4=register('GEO_16A_4');
// GEO-16B · 洞底凝灰岩 · 地形切边
export const GEO_16B_1=register('GEO_16B_1'),
             GEO_16B_2=register('GEO_16B_2'),
             GEO_16B_3=register('GEO_16B_3'),
             GEO_16B_4=register('GEO_16B_4'),
             GEO_16B_5=register('GEO_16B_5');
// GEO-16C · 洞底凝灰岩 · 行走面
export const GEO_16C_1=register('GEO_16C_1'),
             GEO_16C_2=register('GEO_16C_2'),
             GEO_16C_3=register('GEO_16C_3'),
             GEO_16C_4=register('GEO_16C_4'),
             GEO_16C_5=register('GEO_16C_5');
// GEO-16D · 洞底凝灰岩 · 地貌特写
export const GEO_16D_1=register('GEO_16D_1'),
             GEO_16D_2=register('GEO_16D_2'),
             GEO_16D_3=register('GEO_16D_3'),
             GEO_16D_4=register('GEO_16D_4');
// GEO-17A · 地下溶岩层 · 地基
export const GEO_17A_1=register('GEO_17A_1'),
             GEO_17A_2=register('GEO_17A_2'),
             GEO_17A_3=register('GEO_17A_3'),
             GEO_17A_4=register('GEO_17A_4');
// GEO-17B · 地下溶岩层 · 地形切边
export const GEO_17B_1=register('GEO_17B_1'),
             GEO_17B_2=register('GEO_17B_2'),
             GEO_17B_3=register('GEO_17B_3'),
             GEO_17B_4=register('GEO_17B_4'),
             GEO_17B_5=register('GEO_17B_5');
// GEO-17C · 地下溶岩层 · 行走面
export const GEO_17C_1=register('GEO_17C_1'),
             GEO_17C_2=register('GEO_17C_2'),
             GEO_17C_3=register('GEO_17C_3'),
             GEO_17C_4=register('GEO_17C_4'),
             GEO_17C_5=register('GEO_17C_5');
// GEO-17D · 地下溶岩层 · 地貌特写
export const GEO_17D_1=register('GEO_17D_1'),
             GEO_17D_2=register('GEO_17D_2'),
             GEO_17D_3=register('GEO_17D_3'),
             GEO_17D_4=register('GEO_17D_4');
// GEO-13D · 泥炭沼地 · 地貌特写
export const GEO_13D_1=register('GEO_13D_1'),
             GEO_13D_2=register('GEO_13D_2'),
             GEO_13D_3=register('GEO_13D_3'),
             GEO_13D_4=register('GEO_13D_4');
// GEO-14A · 泉边软泥 · 地基
export const GEO_14A_1=register('GEO_14A_1'),
             GEO_14A_2=register('GEO_14A_2'),
             GEO_14A_3=register('GEO_14A_3'),
             GEO_14A_4=register('GEO_14A_4');
// GEO-14B · 泉边软泥 · 地形切边
export const GEO_14B_1=register('GEO_14B_1'),
             GEO_14B_2=register('GEO_14B_2'),
             GEO_14B_3=register('GEO_14B_3'),
             GEO_14B_4=register('GEO_14B_4'),
             GEO_14B_5=register('GEO_14B_5');
// GEO-14C · 泉边软泥 · 行走面
export const GEO_14C_1=register('GEO_14C_1'),
             GEO_14C_2=register('GEO_14C_2'),
             GEO_14C_3=register('GEO_14C_3'),
             GEO_14C_4=register('GEO_14C_4'),
             GEO_14C_5=register('GEO_14C_5');
// GEO-14D · 泉边软泥 · 地貌特写
export const GEO_14D_1=register('GEO_14D_1'),
             GEO_14D_2=register('GEO_14D_2'),
             GEO_14D_3=register('GEO_14D_3'),
             GEO_14D_4=register('GEO_14D_4');
// GEO-15A · 林下花岗岩 · 地基
export const GEO_15A_1=register('GEO_15A_1'),
             GEO_15A_2=register('GEO_15A_2'),
             GEO_15A_3=register('GEO_15A_3'),
             GEO_15A_4=register('GEO_15A_4');
// GEO-15B · 林下花岗岩 · 地形切边
export const GEO_15B_1=register('GEO_15B_1'),
             GEO_15B_2=register('GEO_15B_2'),
             GEO_15B_3=register('GEO_15B_3'),
             GEO_15B_4=register('GEO_15B_4'),
             GEO_15B_5=register('GEO_15B_5');
// GEO-15C · 林下花岗岩 · 行走面
export const GEO_15C_1=register('GEO_15C_1'),
             GEO_15C_2=register('GEO_15C_2'),
             GEO_15C_3=register('GEO_15C_3'),
             GEO_15C_4=register('GEO_15C_4'),
             GEO_15C_5=register('GEO_15C_5');
export const parts=nodes();
