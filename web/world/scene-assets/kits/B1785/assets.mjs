// B1785 · 原创屋面、活动门和编篱／v1。命名工厂保持交付清单的依赖顺序。
// 每个工厂返回独立的 THREE.Group，不加载外部文件。options 可省，见 使用.md。
import {roof} from './src/roof.mjs';
import {door} from './src/doors.mjs';
import {fence} from './src/fence.mjs';
export {roof,roofAssembly,roofView,setGlazing,setRepair} from './src/roof.mjs';
export {door,hinges,doorAssembly,setDoor,setTravel} from './src/doors.mjs';
export {fence,fenceAssembly} from './src/fence.mjs';
export {profile,recipes} from './src/profile.mjs';
export {atlas,material,layout,pigmentUV,dyes,disposeAtlas} from './src/materials.mjs';
export {fade,release,bounds} from './src/brush.mjs';

// ROF-04A · 麦秆厚顶 · 主面
export const ROF_04A_1=(options={})=>roof('04','A',1,options);
export const ROF_04A_2=(options={})=>roof('04','A',2,options);
export const ROF_04A_3=(options={})=>roof('04','A',3,options);
export const ROF_04A_4=(options={})=>roof('04','A',4,options);

// ROF-04B · 麦秆厚顶 · 脊沟
export const ROF_04B_1=(options={})=>roof('04','B',1,options);
export const ROF_04B_2=(options={})=>roof('04','B',2,options);
export const ROF_04B_3=(options={})=>roof('04','B',3,options);
export const ROF_04B_4=(options={})=>roof('04','B',4,options);
export const ROF_04B_5=(options={})=>roof('04','B',5,options);

// ROF-04C · 麦秆厚顶 · 穿顶
export const ROF_04C_1=(options={})=>roof('04','C',1,options);
export const ROF_04C_2=(options={})=>roof('04','C',2,options);
export const ROF_04C_3=(options={})=>roof('04','C',3,options);
export const ROF_04C_4=(options={})=>roof('04','C',4,options);

// ROF-04D · 麦秆厚顶 · 残损
export const ROF_04D_1=(options={})=>roof('04','D',1,options);
export const ROF_04D_2=(options={})=>roof('04','D',2,options);
export const ROF_04D_3=(options={})=>roof('04','D',3,options);
export const ROF_04D_4=(options={})=>roof('04','D',4,options);

// ROF-05A · 折铜屋面 · 主面
export const ROF_05A_1=(options={})=>roof('05','A',1,options);
export const ROF_05A_2=(options={})=>roof('05','A',2,options);
export const ROF_05A_3=(options={})=>roof('05','A',3,options);
export const ROF_05A_4=(options={})=>roof('05','A',4,options);

// ROF-05B · 折铜屋面 · 脊沟
export const ROF_05B_1=(options={})=>roof('05','B',1,options);
export const ROF_05B_2=(options={})=>roof('05','B',2,options);
export const ROF_05B_3=(options={})=>roof('05','B',3,options);
export const ROF_05B_4=(options={})=>roof('05','B',4,options);
export const ROF_05B_5=(options={})=>roof('05','B',5,options);

// ROF-05C · 折铜屋面 · 穿顶
export const ROF_05C_1=(options={})=>roof('05','C',1,options);
export const ROF_05C_2=(options={})=>roof('05','C',2,options);
export const ROF_05C_3=(options={})=>roof('05','C',3,options);
export const ROF_05C_4=(options={})=>roof('05','C',4,options);

// ROF-05D · 折铜屋面 · 残损
export const ROF_05D_1=(options={})=>roof('05','D',1,options);
export const ROF_05D_2=(options={})=>roof('05','D',2,options);
export const ROF_05D_3=(options={})=>roof('05','D',3,options);
export const ROF_05D_4=(options={})=>roof('05','D',4,options);

// ROF-06A · 波纹铁棚 · 主面
export const ROF_06A_1=(options={})=>roof('06','A',1,options);
export const ROF_06A_2=(options={})=>roof('06','A',2,options);
export const ROF_06A_3=(options={})=>roof('06','A',3,options);
export const ROF_06A_4=(options={})=>roof('06','A',4,options);

// ROF-06B · 波纹铁棚 · 脊沟
export const ROF_06B_1=(options={})=>roof('06','B',1,options);
export const ROF_06B_2=(options={})=>roof('06','B',2,options);
export const ROF_06B_3=(options={})=>roof('06','B',3,options);
export const ROF_06B_4=(options={})=>roof('06','B',4,options);
export const ROF_06B_5=(options={})=>roof('06','B',5,options);

// ROF-06C · 波纹铁棚 · 穿顶
export const ROF_06C_1=(options={})=>roof('06','C',1,options);
export const ROF_06C_2=(options={})=>roof('06','C',2,options);
export const ROF_06C_3=(options={})=>roof('06','C',3,options);
export const ROF_06C_4=(options={})=>roof('06','C',4,options);

// ROF-06D · 波纹铁棚 · 残损
export const ROF_06D_1=(options={})=>roof('06','D',1,options);
export const ROF_06D_2=(options={})=>roof('06','D',2,options);
export const ROF_06D_3=(options={})=>roof('06','D',3,options);
export const ROF_06D_4=(options={})=>roof('06','D',4,options);

// ROF-07A · 温室玻璃顶 · 主面
export const ROF_07A_1=(options={})=>roof('07','A',1,options);
export const ROF_07A_2=(options={})=>roof('07','A',2,options);
export const ROF_07A_3=(options={})=>roof('07','A',3,options);
export const ROF_07A_4=(options={})=>roof('07','A',4,options);

// ROF-07B · 温室玻璃顶 · 脊沟
export const ROF_07B_1=(options={})=>roof('07','B',1,options);
export const ROF_07B_2=(options={})=>roof('07','B',2,options);
export const ROF_07B_3=(options={})=>roof('07','B',3,options);
export const ROF_07B_4=(options={})=>roof('07','B',4,options);
export const ROF_07B_5=(options={})=>roof('07','B',5,options);

// ROF-07C · 温室玻璃顶 · 穿顶
export const ROF_07C_1=(options={})=>roof('07','C',1,options);
export const ROF_07C_2=(options={})=>roof('07','C',2,options);
export const ROF_07C_3=(options={})=>roof('07','C',3,options);
export const ROF_07C_4=(options={})=>roof('07','C',4,options);

// ROF-07D · 温室玻璃顶 · 残损
export const ROF_07D_1=(options={})=>roof('07','D',1,options);
export const ROF_07D_2=(options={})=>roof('07','D',2,options);
export const ROF_07D_3=(options={})=>roof('07','D',3,options);
export const ROF_07D_4=(options={})=>roof('07','D',4,options);

// ROF-08A · 帆布棚顶 · 主面
export const ROF_08A_1=(options={})=>roof('08','A',1,options);
export const ROF_08A_2=(options={})=>roof('08','A',2,options);
export const ROF_08A_3=(options={})=>roof('08','A',3,options);
export const ROF_08A_4=(options={})=>roof('08','A',4,options);

// ROF-08B · 帆布棚顶 · 脊沟
export const ROF_08B_1=(options={})=>roof('08','B',1,options);
export const ROF_08B_2=(options={})=>roof('08','B',2,options);
export const ROF_08B_3=(options={})=>roof('08','B',3,options);
export const ROF_08B_4=(options={})=>roof('08','B',4,options);
export const ROF_08B_5=(options={})=>roof('08','B',5,options);

// ROF-08C · 帆布棚顶 · 穿顶
export const ROF_08C_1=(options={})=>roof('08','C',1,options);
export const ROF_08C_2=(options={})=>roof('08','C',2,options);
export const ROF_08C_3=(options={})=>roof('08','C',3,options);
export const ROF_08C_4=(options={})=>roof('08','C',4,options);

// ROF-08D · 帆布棚顶 · 残损
export const ROF_08D_1=(options={})=>roof('08','D',1,options);
export const ROF_08D_2=(options={})=>roof('08','D',2,options);
export const ROF_08D_3=(options={})=>roof('08','D',3,options);
export const ROF_08D_4=(options={})=>roof('08','D',4,options);

// ROF-09A · 土拱穹顶 · 主面
export const ROF_09A_1=(options={})=>roof('09','A',1,options);
export const ROF_09A_2=(options={})=>roof('09','A',2,options);
export const ROF_09A_3=(options={})=>roof('09','A',3,options);
export const ROF_09A_4=(options={})=>roof('09','A',4,options);

// ROF-09B · 土拱穹顶 · 脊沟
export const ROF_09B_1=(options={})=>roof('09','B',1,options);
export const ROF_09B_2=(options={})=>roof('09','B',2,options);
export const ROF_09B_3=(options={})=>roof('09','B',3,options);
export const ROF_09B_4=(options={})=>roof('09','B',4,options);
export const ROF_09B_5=(options={})=>roof('09','B',5,options);

// ROF-09C · 土拱穹顶 · 穿顶
export const ROF_09C_1=(options={})=>roof('09','C',1,options);
export const ROF_09C_2=(options={})=>roof('09','C',2,options);
export const ROF_09C_3=(options={})=>roof('09','C',3,options);
export const ROF_09C_4=(options={})=>roof('09','C',4,options);

// ROF-09D · 土拱穹顶 · 残损
export const ROF_09D_1=(options={})=>roof('09','D',1,options);
export const ROF_09D_2=(options={})=>roof('09','D',2,options);
export const ROF_09D_3=(options={})=>roof('09','D',3,options);
export const ROF_09D_4=(options={})=>roof('09','D',4,options);

// ROF-10A · 树皮覆顶 · 主面
export const ROF_10A_1=(options={})=>roof('10','A',1,options);
export const ROF_10A_2=(options={})=>roof('10','A',2,options);
export const ROF_10A_3=(options={})=>roof('10','A',3,options);
export const ROF_10A_4=(options={})=>roof('10','A',4,options);

// ROF-10B · 树皮覆顶 · 脊沟
export const ROF_10B_1=(options={})=>roof('10','B',1,options);
export const ROF_10B_2=(options={})=>roof('10','B',2,options);
export const ROF_10B_3=(options={})=>roof('10','B',3,options);
export const ROF_10B_4=(options={})=>roof('10','B',4,options);
export const ROF_10B_5=(options={})=>roof('10','B',5,options);

// ROF-10C · 树皮覆顶 · 穿顶
export const ROF_10C_1=(options={})=>roof('10','C',1,options);
export const ROF_10C_2=(options={})=>roof('10','C',2,options);
export const ROF_10C_3=(options={})=>roof('10','C',3,options);
export const ROF_10C_4=(options={})=>roof('10','C',4,options);

// ROF-10D · 树皮覆顶 · 残损
export const ROF_10D_1=(options={})=>roof('10','D',1,options);
export const ROF_10D_2=(options={})=>roof('10','D',2,options);
export const ROF_10D_3=(options={})=>roof('10','D',3,options);
export const ROF_10D_4=(options={})=>roof('10','D',4,options);

// ROF-16A · 覆土草屋 · 主面
export const ROF_16A_1=(options={})=>roof('16','A',1,options);
export const ROF_16A_2=(options={})=>roof('16','A',2,options);
export const ROF_16A_3=(options={})=>roof('16','A',3,options);
export const ROF_16A_4=(options={})=>roof('16','A',4,options);

// ROF-16B · 覆土草屋 · 脊沟
export const ROF_16B_1=(options={})=>roof('16','B',1,options);
export const ROF_16B_2=(options={})=>roof('16','B',2,options);
export const ROF_16B_3=(options={})=>roof('16','B',3,options);
export const ROF_16B_4=(options={})=>roof('16','B',4,options);
export const ROF_16B_5=(options={})=>roof('16','B',5,options);

// ROF-16C · 覆土草屋 · 穿顶
export const ROF_16C_1=(options={})=>roof('16','C',1,options);
export const ROF_16C_2=(options={})=>roof('16','C',2,options);
export const ROF_16C_3=(options={})=>roof('16','C',3,options);
export const ROF_16C_4=(options={})=>roof('16','C',4,options);

// ROF-16D · 覆土草屋 · 残损
export const ROF_16D_1=(options={})=>roof('16','D',1,options);
export const ROF_16D_2=(options={})=>roof('16','D',2,options);
export const ROF_16D_3=(options={})=>roof('16','D',3,options);
export const ROF_16D_4=(options={})=>roof('16','D',4,options);

// ROF-11A · 塔楼锥形顶 · 主面
export const ROF_11A_1=(options={})=>roof('11','A',1,options);
export const ROF_11A_2=(options={})=>roof('11','A',2,options);
export const ROF_11A_3=(options={})=>roof('11','A',3,options);
export const ROF_11A_4=(options={})=>roof('11','A',4,options);

// ROF-11B · 塔楼锥形顶 · 脊沟
export const ROF_11B_1=(options={})=>roof('11','B',1,options);
export const ROF_11B_2=(options={})=>roof('11','B',2,options);
export const ROF_11B_3=(options={})=>roof('11','B',3,options);
export const ROF_11B_4=(options={})=>roof('11','B',4,options);
export const ROF_11B_5=(options={})=>roof('11','B',5,options);

// ROF-11C · 塔楼锥形顶 · 穿顶
export const ROF_11C_1=(options={})=>roof('11','C',1,options);
export const ROF_11C_2=(options={})=>roof('11','C',2,options);
export const ROF_11C_3=(options={})=>roof('11','C',3,options);
export const ROF_11C_4=(options={})=>roof('11','C',4,options);

// ROF-11D · 塔楼锥形顶 · 残损
export const ROF_11D_1=(options={})=>roof('11','D',1,options);
export const ROF_11D_2=(options={})=>roof('11','D',2,options);
export const ROF_11D_3=(options={})=>roof('11','D',3,options);
export const ROF_11D_4=(options={})=>roof('11','D',4,options);

// ROF-12A · 葡萄藤棚顶 · 主面
export const ROF_12A_1=(options={})=>roof('12','A',1,options);
export const ROF_12A_2=(options={})=>roof('12','A',2,options);
export const ROF_12A_3=(options={})=>roof('12','A',3,options);
export const ROF_12A_4=(options={})=>roof('12','A',4,options);

// ROF-12B · 葡萄藤棚顶 · 脊沟
export const ROF_12B_1=(options={})=>roof('12','B',1,options);
export const ROF_12B_2=(options={})=>roof('12','B',2,options);
export const ROF_12B_3=(options={})=>roof('12','B',3,options);
export const ROF_12B_4=(options={})=>roof('12','B',4,options);
export const ROF_12B_5=(options={})=>roof('12','B',5,options);

// ROF-12C · 葡萄藤棚顶 · 穿顶
export const ROF_12C_1=(options={})=>roof('12','C',1,options);
export const ROF_12C_2=(options={})=>roof('12','C',2,options);
export const ROF_12C_3=(options={})=>roof('12','C',3,options);
export const ROF_12C_4=(options={})=>roof('12','C',4,options);

// ROF-12D · 葡萄藤棚顶 · 残损
export const ROF_12D_1=(options={})=>roof('12','D',1,options);
export const ROF_12D_2=(options={})=>roof('12','D',2,options);
export const ROF_12D_3=(options={})=>roof('12','D',3,options);
export const ROF_12D_4=(options={})=>roof('12','D',4,options);

// ROF-13A · 矿场锯齿屋面 · 主面
export const ROF_13A_1=(options={})=>roof('13','A',1,options);
export const ROF_13A_2=(options={})=>roof('13','A',2,options);
export const ROF_13A_3=(options={})=>roof('13','A',3,options);
export const ROF_13A_4=(options={})=>roof('13','A',4,options);

// ROF-13B · 矿场锯齿屋面 · 脊沟
export const ROF_13B_1=(options={})=>roof('13','B',1,options);
export const ROF_13B_2=(options={})=>roof('13','B',2,options);
export const ROF_13B_3=(options={})=>roof('13','B',3,options);
export const ROF_13B_4=(options={})=>roof('13','B',4,options);
export const ROF_13B_5=(options={})=>roof('13','B',5,options);

// ROF-13C · 矿场锯齿屋面 · 穿顶
export const ROF_13C_1=(options={})=>roof('13','C',1,options);
export const ROF_13C_2=(options={})=>roof('13','C',2,options);
export const ROF_13C_3=(options={})=>roof('13','C',3,options);
export const ROF_13C_4=(options={})=>roof('13','C',4,options);

// ROF-13D · 矿场锯齿屋面 · 残损
export const ROF_13D_1=(options={})=>roof('13','D',1,options);
export const ROF_13D_2=(options={})=>roof('13','D',2,options);
export const ROF_13D_3=(options={})=>roof('13','D',3,options);
export const ROF_13D_4=(options={})=>roof('13','D',4,options);

// ROF-14A · 厚石平屋 · 主面
export const ROF_14A_1=(options={})=>roof('14','A',1,options);
export const ROF_14A_2=(options={})=>roof('14','A',2,options);
export const ROF_14A_3=(options={})=>roof('14','A',3,options);
export const ROF_14A_4=(options={})=>roof('14','A',4,options);

// ROF-14B · 厚石平屋 · 脊沟
export const ROF_14B_1=(options={})=>roof('14','B',1,options);
export const ROF_14B_2=(options={})=>roof('14','B',2,options);
export const ROF_14B_3=(options={})=>roof('14','B',3,options);
export const ROF_14B_4=(options={})=>roof('14','B',4,options);
export const ROF_14B_5=(options={})=>roof('14','B',5,options);

// ROF-14C · 厚石平屋 · 穿顶
export const ROF_14C_1=(options={})=>roof('14','C',1,options);
export const ROF_14C_2=(options={})=>roof('14','C',2,options);
export const ROF_14C_3=(options={})=>roof('14','C',3,options);
export const ROF_14C_4=(options={})=>roof('14','C',4,options);

// ROF-14D · 厚石平屋 · 残损
export const ROF_14D_1=(options={})=>roof('14','D',1,options);
export const ROF_14D_2=(options={})=>roof('14','D',2,options);
export const ROF_14D_3=(options={})=>roof('14','D',3,options);
export const ROF_14D_4=(options={})=>roof('14','D',4,options);

// ROF-15A · 修院尖券屋顶 · 主面
export const ROF_15A_1=(options={})=>roof('15','A',1,options);
export const ROF_15A_2=(options={})=>roof('15','A',2,options);
export const ROF_15A_3=(options={})=>roof('15','A',3,options);
export const ROF_15A_4=(options={})=>roof('15','A',4,options);

// ROF-15B · 修院尖券屋顶 · 脊沟
export const ROF_15B_1=(options={})=>roof('15','B',1,options);
export const ROF_15B_2=(options={})=>roof('15','B',2,options);
export const ROF_15B_3=(options={})=>roof('15','B',3,options);
export const ROF_15B_4=(options={})=>roof('15','B',4,options);
export const ROF_15B_5=(options={})=>roof('15','B',5,options);

// ROF-15C · 修院尖券屋顶 · 穿顶
export const ROF_15C_1=(options={})=>roof('15','C',1,options);
export const ROF_15C_2=(options={})=>roof('15','C',2,options);
export const ROF_15C_3=(options={})=>roof('15','C',3,options);
export const ROF_15C_4=(options={})=>roof('15','C',4,options);

// ROF-15D · 修院尖券屋顶 · 残损
export const ROF_15D_1=(options={})=>roof('15','D',1,options);
export const ROF_15D_2=(options={})=>roof('15','D',2,options);
export const ROF_15D_3=(options={})=>roof('15','D',3,options);
export const ROF_15D_4=(options={})=>roof('15','D',4,options);

// DRS-09A · 编枝院门 · 活动结构
export const DRS_09A_1=(options={})=>door('09','A',1,options);
export const DRS_09A_2=(options={})=>door('09','A',2,options);
export const DRS_09A_3=(options={})=>door('09','A',3,options);
export const DRS_09A_4=(options={})=>door('09','A',4,options);

// DRS-09B · 编枝院门 · 操作附件
export const DRS_09B_1=(options={})=>door('09','B',1,options);
export const DRS_09B_2=(options={})=>door('09','B',2,options);
export const DRS_09B_3=(options={})=>door('09','B',3,options);
export const DRS_09B_4=(options={})=>door('09','B',4,options);

// DRS-06A · 石轴门 · 活动结构
export const DRS_06A_1=(options={})=>door('06','A',1,options);
export const DRS_06A_2=(options={})=>door('06','A',2,options);
export const DRS_06A_3=(options={})=>door('06','A',3,options);
export const DRS_06A_4=(options={})=>door('06','A',4,options);

// DRS-06B · 石轴门 · 操作附件
export const DRS_06B_1=(options={})=>door('06','B',1,options);
export const DRS_06B_2=(options={})=>door('06','B',2,options);
export const DRS_06B_3=(options={})=>door('06','B',3,options);
export const DRS_06B_4=(options={})=>door('06','B',4,options);

// DRS-07A · 铆接圆舱门 · 活动结构
export const DRS_07A_1=(options={})=>door('07','A',1,options);
export const DRS_07A_2=(options={})=>door('07','A',2,options);
export const DRS_07A_3=(options={})=>door('07','A',3,options);
export const DRS_07A_4=(options={})=>door('07','A',4,options);

// DRS-07B · 铆接圆舱门 · 操作附件
export const DRS_07B_1=(options={})=>door('07','B',1,options);
export const DRS_07B_2=(options={})=>door('07','B',2,options);
export const DRS_07B_3=(options={})=>door('07','B',3,options);
export const DRS_07B_4=(options={})=>door('07','B',4,options);

// BDR-02A · 田间编篱 · 直段
export const BDR_02A_1=(options={})=>fence('A',1,options);
export const BDR_02A_2=(options={})=>fence('A',2,options);
export const BDR_02A_3=(options={})=>fence('A',3,options);
export const BDR_02A_4=(options={})=>fence('A',4,options);

// BDR-02B · 田间编篱 · 转折
export const BDR_02B_1=(options={})=>fence('B',1,options);
export const BDR_02B_2=(options={})=>fence('B',2,options);
export const BDR_02B_3=(options={})=>fence('B',3,options);
export const BDR_02B_4=(options={})=>fence('B',4,options);
export const BDR_02B_5=(options={})=>fence('B',5,options);
