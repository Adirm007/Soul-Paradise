// B8027 · 完整编号与工单一一对应。每个函数返回可独立移动的 Three.Group。
import {register,build,nodes,releaseResources,setLayer,fade,releaseInstance,setMotion,freezeStatic,releaseFrozen} from './src/catalog.mjs';
export {build,nodes,releaseResources,setLayer,fade,releaseInstance,setMotion,freezeStatic,releaseFrozen};
export {heightAt} from './src/geo/catalog.mjs';
export {terrainMaterial} from './src/geo/materials.mjs';
export {pigments} from './src/geo/strata.mjs';
export {waters,waterMaterial} from './src/water/water.mjs';
export {bridge,roadRun,cascade,shopLayout} from './src/catalog.mjs';
// GEO-15D  林下花岗岩 · 地貌特写
export const GEO_15D_1=register('GEO_15D_1','林下花岗岩·隆起脊块');
export const GEO_15D_2=register('GEO_15D_2','林下花岗岩·陷落洼块');
export const GEO_15D_3=register('GEO_15D_3','林下花岗岩·侵蚀沟');
export const GEO_15D_4=register('GEO_15D_4','林下花岗岩·散落堆积体');
// GEO-18A  黑沙海滩 · 地基
export const GEO_18A_1=register('GEO_18A_1','黑沙海滩·完整地表');
export const GEO_18A_2=register('GEO_18A_2','黑沙海滩·裸露剖面');
export const GEO_18A_3=register('GEO_18A_3','黑沙海滩·起伏缓坡');
export const GEO_18A_4=register('GEO_18A_4','黑沙海滩·脚下细碎层');
// GEO-18B  黑沙海滩 · 地形切边
export const GEO_18B_1=register('GEO_18B_1','黑沙海滩·直切边');
export const GEO_18B_2=register('GEO_18B_2','黑沙海滩·凸出岬角');
export const GEO_18B_3=register('GEO_18B_3','黑沙海滩·凹入缺口');
export const GEO_18B_4=register('GEO_18B_4','黑沙海滩·孤立台地');
export const GEO_18B_5=register('GEO_18B_5','黑沙海滩·低坎过渡');
// GEO-18C  黑沙海滩 · 行走面
export const GEO_18C_1=register('GEO_18C_1','黑沙海滩·压实路面');
export const GEO_18C_2=register('GEO_18C_2','黑沙海滩·路肩过渡');
export const GEO_18C_3=register('GEO_18C_3','黑沙海滩·坡道入口');
export const GEO_18C_4=register('GEO_18C_4','黑沙海滩·坡道出口');
export const GEO_18C_5=register('GEO_18C_5','黑沙海滩·岔路接地片');
// GEO-18D  黑沙海滩 · 地貌特写
export const GEO_18D_1=register('GEO_18D_1','黑沙海滩·隆起脊块');
export const GEO_18D_2=register('GEO_18D_2','黑沙海滩·陷落洼块');
export const GEO_18D_3=register('GEO_18D_3','黑沙海滩·侵蚀沟');
export const GEO_18D_4=register('GEO_18D_4','黑沙海滩·散落堆积体');
// GEO-19A  浅海礁盘 · 地基
export const GEO_19A_1=register('GEO_19A_1','浅海礁盘·完整地表');
export const GEO_19A_2=register('GEO_19A_2','浅海礁盘·裸露剖面');
export const GEO_19A_3=register('GEO_19A_3','浅海礁盘·起伏缓坡');
export const GEO_19A_4=register('GEO_19A_4','浅海礁盘·脚下细碎层');
// GEO-19B  浅海礁盘 · 地形切边
export const GEO_19B_1=register('GEO_19B_1','浅海礁盘·直切边');
export const GEO_19B_2=register('GEO_19B_2','浅海礁盘·凸出岬角');
export const GEO_19B_3=register('GEO_19B_3','浅海礁盘·凹入缺口');
export const GEO_19B_4=register('GEO_19B_4','浅海礁盘·孤立台地');
export const GEO_19B_5=register('GEO_19B_5','浅海礁盘·低坎过渡');
// GEO-19C  浅海礁盘 · 行走面
export const GEO_19C_1=register('GEO_19C_1','浅海礁盘·压实路面');
export const GEO_19C_2=register('GEO_19C_2','浅海礁盘·路肩过渡');
export const GEO_19C_3=register('GEO_19C_3','浅海礁盘·坡道入口');
export const GEO_19C_4=register('GEO_19C_4','浅海礁盘·坡道出口');
export const GEO_19C_5=register('GEO_19C_5','浅海礁盘·岔路接地片');
// GEO-19D  浅海礁盘 · 地貌特写
export const GEO_19D_1=register('GEO_19D_1','浅海礁盘·隆起脊块');
export const GEO_19D_2=register('GEO_19D_2','浅海礁盘·陷落洼块');
export const GEO_19D_3=register('GEO_19D_3','浅海礁盘·侵蚀沟');
export const GEO_19D_4=register('GEO_19D_4','浅海礁盘·散落堆积体');
// GEO-20A  冻土苔原 · 地基
export const GEO_20A_1=register('GEO_20A_1','冻土苔原·完整地表');
export const GEO_20A_2=register('GEO_20A_2','冻土苔原·裸露剖面');
export const GEO_20A_3=register('GEO_20A_3','冻土苔原·起伏缓坡');
export const GEO_20A_4=register('GEO_20A_4','冻土苔原·脚下细碎层');
// GEO-20B  冻土苔原 · 地形切边
export const GEO_20B_1=register('GEO_20B_1','冻土苔原·直切边');
export const GEO_20B_2=register('GEO_20B_2','冻土苔原·凸出岬角');
export const GEO_20B_3=register('GEO_20B_3','冻土苔原·凹入缺口');
export const GEO_20B_4=register('GEO_20B_4','冻土苔原·孤立台地');
export const GEO_20B_5=register('GEO_20B_5','冻土苔原·低坎过渡');
// GEO-20C  冻土苔原 · 行走面
export const GEO_20C_1=register('GEO_20C_1','冻土苔原·压实路面');
export const GEO_20C_2=register('GEO_20C_2','冻土苔原·路肩过渡');
export const GEO_20C_3=register('GEO_20C_3','冻土苔原·坡道入口');
export const GEO_20C_4=register('GEO_20C_4','冻土苔原·坡道出口');
export const GEO_20C_5=register('GEO_20C_5','冻土苔原·岔路接地片');
// GEO-20D  冻土苔原 · 地貌特写
export const GEO_20D_1=register('GEO_20D_1','冻土苔原·隆起脊块');
export const GEO_20D_2=register('GEO_20D_2','冻土苔原·陷落洼块');
export const GEO_20D_3=register('GEO_20D_3','冻土苔原·侵蚀沟');
export const GEO_20D_4=register('GEO_20D_4','冻土苔原·散落堆积体');
// GEO-22A  蓝冰裂面 · 地基
export const GEO_22A_1=register('GEO_22A_1','蓝冰裂面·完整地表');
export const GEO_22A_2=register('GEO_22A_2','蓝冰裂面·裸露剖面');
export const GEO_22A_3=register('GEO_22A_3','蓝冰裂面·起伏缓坡');
export const GEO_22A_4=register('GEO_22A_4','蓝冰裂面·脚下细碎层');
// GEO-22B  蓝冰裂面 · 地形切边
export const GEO_22B_1=register('GEO_22B_1','蓝冰裂面·直切边');
export const GEO_22B_2=register('GEO_22B_2','蓝冰裂面·凸出岬角');
export const GEO_22B_3=register('GEO_22B_3','蓝冰裂面·凹入缺口');
export const GEO_22B_4=register('GEO_22B_4','蓝冰裂面·孤立台地');
export const GEO_22B_5=register('GEO_22B_5','蓝冰裂面·低坎过渡');
// GEO-22C  蓝冰裂面 · 行走面
export const GEO_22C_1=register('GEO_22C_1','蓝冰裂面·压实路面');
export const GEO_22C_2=register('GEO_22C_2','蓝冰裂面·路肩过渡');
export const GEO_22C_3=register('GEO_22C_3','蓝冰裂面·坡道入口');
export const GEO_22C_4=register('GEO_22C_4','蓝冰裂面·坡道出口');
export const GEO_22C_5=register('GEO_22C_5','蓝冰裂面·岔路接地片');
// GEO-22D  蓝冰裂面 · 地貌特写
export const GEO_22D_1=register('GEO_22D_1','蓝冰裂面·隆起脊块');
export const GEO_22D_2=register('GEO_22D_2','蓝冰裂面·陷落洼块');
export const GEO_22D_3=register('GEO_22D_3','蓝冰裂面·侵蚀沟');
export const GEO_22D_4=register('GEO_22D_4','蓝冰裂面·散落堆积体');
// GEO-23A  风蚀砂岩 · 地基
export const GEO_23A_1=register('GEO_23A_1','风蚀砂岩·完整地表');
export const GEO_23A_2=register('GEO_23A_2','风蚀砂岩·裸露剖面');
export const GEO_23A_3=register('GEO_23A_3','风蚀砂岩·起伏缓坡');
export const GEO_23A_4=register('GEO_23A_4','风蚀砂岩·脚下细碎层');
// GEO-23B  风蚀砂岩 · 地形切边
export const GEO_23B_1=register('GEO_23B_1','风蚀砂岩·直切边');
export const GEO_23B_2=register('GEO_23B_2','风蚀砂岩·凸出岬角');
export const GEO_23B_3=register('GEO_23B_3','风蚀砂岩·凹入缺口');
export const GEO_23B_4=register('GEO_23B_4','风蚀砂岩·孤立台地');
export const GEO_23B_5=register('GEO_23B_5','风蚀砂岩·低坎过渡');
// GEO-23C  风蚀砂岩 · 行走面
export const GEO_23C_1=register('GEO_23C_1','风蚀砂岩·压实路面');
export const GEO_23C_2=register('GEO_23C_2','风蚀砂岩·路肩过渡');
export const GEO_23C_3=register('GEO_23C_3','风蚀砂岩·坡道入口');
export const GEO_23C_4=register('GEO_23C_4','风蚀砂岩·坡道出口');
export const GEO_23C_5=register('GEO_23C_5','风蚀砂岩·岔路接地片');
// GEO-23D  风蚀砂岩 · 地貌特写
export const GEO_23D_1=register('GEO_23D_1','风蚀砂岩·隆起脊块');
export const GEO_23D_2=register('GEO_23D_2','风蚀砂岩·陷落洼块');
export const GEO_23D_3=register('GEO_23D_3','风蚀砂岩·侵蚀沟');
export const GEO_23D_4=register('GEO_23D_4','风蚀砂岩·散落堆积体');
// GEO-24A  铜矿风化带 · 地基
export const GEO_24A_1=register('GEO_24A_1','铜矿风化带·完整地表');
export const GEO_24A_2=register('GEO_24A_2','铜矿风化带·裸露剖面');
export const GEO_24A_3=register('GEO_24A_3','铜矿风化带·起伏缓坡');
export const GEO_24A_4=register('GEO_24A_4','铜矿风化带·脚下细碎层');
// GEO-24B  铜矿风化带 · 地形切边
export const GEO_24B_1=register('GEO_24B_1','铜矿风化带·直切边');
export const GEO_24B_2=register('GEO_24B_2','铜矿风化带·凸出岬角');
export const GEO_24B_3=register('GEO_24B_3','铜矿风化带·凹入缺口');
export const GEO_24B_4=register('GEO_24B_4','铜矿风化带·孤立台地');
export const GEO_24B_5=register('GEO_24B_5','铜矿风化带·低坎过渡');
// GEO-24C  铜矿风化带 · 行走面
export const GEO_24C_1=register('GEO_24C_1','铜矿风化带·压实路面');
export const GEO_24C_2=register('GEO_24C_2','铜矿风化带·路肩过渡');
export const GEO_24C_3=register('GEO_24C_3','铜矿风化带·坡道入口');
export const GEO_24C_4=register('GEO_24C_4','铜矿风化带·坡道出口');
export const GEO_24C_5=register('GEO_24C_5','铜矿风化带·岔路接地片');
// GEO-24D  铜矿风化带 · 地貌特写
export const GEO_24D_1=register('GEO_24D_1','铜矿风化带·隆起脊块');
export const GEO_24D_2=register('GEO_24D_2','铜矿风化带·陷落洼块');
export const GEO_24D_3=register('GEO_24D_3','铜矿风化带·侵蚀沟');
export const GEO_24D_4=register('GEO_24D_4','铜矿风化带·散落堆积体');
// GEO-25A  枯苇泥滩 · 地基
export const GEO_25A_1=register('GEO_25A_1','枯苇泥滩·完整地表');
export const GEO_25A_2=register('GEO_25A_2','枯苇泥滩·裸露剖面');
export const GEO_25A_3=register('GEO_25A_3','枯苇泥滩·起伏缓坡');
export const GEO_25A_4=register('GEO_25A_4','枯苇泥滩·脚下细碎层');
// GEO-25B  枯苇泥滩 · 地形切边
export const GEO_25B_1=register('GEO_25B_1','枯苇泥滩·直切边');
export const GEO_25B_2=register('GEO_25B_2','枯苇泥滩·凸出岬角');
export const GEO_25B_3=register('GEO_25B_3','枯苇泥滩·凹入缺口');
export const GEO_25B_4=register('GEO_25B_4','枯苇泥滩·孤立台地');
export const GEO_25B_5=register('GEO_25B_5','枯苇泥滩·低坎过渡');
// GEO-25C  枯苇泥滩 · 行走面
export const GEO_25C_1=register('GEO_25C_1','枯苇泥滩·压实路面');
export const GEO_25C_2=register('GEO_25C_2','枯苇泥滩·路肩过渡');
export const GEO_25C_3=register('GEO_25C_3','枯苇泥滩·坡道入口');
export const GEO_25C_4=register('GEO_25C_4','枯苇泥滩·坡道出口');
export const GEO_25C_5=register('GEO_25C_5','枯苇泥滩·岔路接地片');
// GEO-25D  枯苇泥滩 · 地貌特写
export const GEO_25D_1=register('GEO_25D_1','枯苇泥滩·隆起脊块');
export const GEO_25D_2=register('GEO_25D_2','枯苇泥滩·陷落洼块');
export const GEO_25D_3=register('GEO_25D_3','枯苇泥滩·侵蚀沟');
export const GEO_25D_4=register('GEO_25D_4','枯苇泥滩·散落堆积体');
// GEO-26A  地下晶簇层 · 地基
export const GEO_26A_1=register('GEO_26A_1','地下晶簇层·完整地表');
export const GEO_26A_2=register('GEO_26A_2','地下晶簇层·裸露剖面');
export const GEO_26A_3=register('GEO_26A_3','地下晶簇层·起伏缓坡');
export const GEO_26A_4=register('GEO_26A_4','地下晶簇层·脚下细碎层');
// GEO-26B  地下晶簇层 · 地形切边
export const GEO_26B_1=register('GEO_26B_1','地下晶簇层·直切边');
export const GEO_26B_2=register('GEO_26B_2','地下晶簇层·凸出岬角');
export const GEO_26B_3=register('GEO_26B_3','地下晶簇层·凹入缺口');
export const GEO_26B_4=register('GEO_26B_4','地下晶簇层·孤立台地');
export const GEO_26B_5=register('GEO_26B_5','地下晶簇层·低坎过渡');
// GEO-26C  地下晶簇层 · 行走面
export const GEO_26C_1=register('GEO_26C_1','地下晶簇层·压实路面');
export const GEO_26C_2=register('GEO_26C_2','地下晶簇层·路肩过渡');
export const GEO_26C_3=register('GEO_26C_3','地下晶簇层·坡道入口');
export const GEO_26C_4=register('GEO_26C_4','地下晶簇层·坡道出口');
export const GEO_26C_5=register('GEO_26C_5','地下晶簇层·岔路接地片');
// GEO-26D  地下晶簇层 · 地貌特写
export const GEO_26D_1=register('GEO_26D_1','地下晶簇层·隆起脊块');
export const GEO_26D_2=register('GEO_26D_2','地下晶簇层·陷落洼块');
export const GEO_26D_3=register('GEO_26D_3','地下晶簇层·侵蚀沟');
export const GEO_26D_4=register('GEO_26D_4','地下晶簇层·散落堆积体');
// GEO-27A  厚菌丝土 · 地基
export const GEO_27A_1=register('GEO_27A_1','厚菌丝土·完整地表');
export const GEO_27A_2=register('GEO_27A_2','厚菌丝土·裸露剖面');
export const GEO_27A_3=register('GEO_27A_3','厚菌丝土·起伏缓坡');
export const GEO_27A_4=register('GEO_27A_4','厚菌丝土·脚下细碎层');
// GEO-27B  厚菌丝土 · 地形切边
export const GEO_27B_1=register('GEO_27B_1','厚菌丝土·直切边');
export const GEO_27B_2=register('GEO_27B_2','厚菌丝土·凸出岬角');
export const GEO_27B_3=register('GEO_27B_3','厚菌丝土·凹入缺口');
export const GEO_27B_4=register('GEO_27B_4','厚菌丝土·孤立台地');
export const GEO_27B_5=register('GEO_27B_5','厚菌丝土·低坎过渡');
// GEO-27C  厚菌丝土 · 行走面
export const GEO_27C_1=register('GEO_27C_1','厚菌丝土·压实路面');
export const GEO_27C_2=register('GEO_27C_2','厚菌丝土·路肩过渡');
export const GEO_27C_3=register('GEO_27C_3','厚菌丝土·坡道入口');
export const GEO_27C_4=register('GEO_27C_4','厚菌丝土·坡道出口');
export const GEO_27C_5=register('GEO_27C_5','厚菌丝土·岔路接地片');
// GEO-27D  厚菌丝土 · 地貌特写
export const GEO_27D_1=register('GEO_27D_1','厚菌丝土·隆起脊块');
export const GEO_27D_2=register('GEO_27D_2','厚菌丝土·陷落洼块');
export const GEO_27D_3=register('GEO_27D_3','厚菌丝土·侵蚀沟');
export const GEO_27D_4=register('GEO_27D_4','厚菌丝土·散落堆积体');
// GEO-28A  冷却熔岩 · 地基
export const GEO_28A_1=register('GEO_28A_1','冷却熔岩·完整地表');
export const GEO_28A_2=register('GEO_28A_2','冷却熔岩·裸露剖面');
export const GEO_28A_3=register('GEO_28A_3','冷却熔岩·起伏缓坡');
export const GEO_28A_4=register('GEO_28A_4','冷却熔岩·脚下细碎层');
// GEO-28B  冷却熔岩 · 地形切边
export const GEO_28B_1=register('GEO_28B_1','冷却熔岩·直切边');
export const GEO_28B_2=register('GEO_28B_2','冷却熔岩·凸出岬角');
export const GEO_28B_3=register('GEO_28B_3','冷却熔岩·凹入缺口');
export const GEO_28B_4=register('GEO_28B_4','冷却熔岩·孤立台地');
export const GEO_28B_5=register('GEO_28B_5','冷却熔岩·低坎过渡');
// GEO-28C  冷却熔岩 · 行走面
export const GEO_28C_1=register('GEO_28C_1','冷却熔岩·压实路面');
export const GEO_28C_2=register('GEO_28C_2','冷却熔岩·路肩过渡');
export const GEO_28C_3=register('GEO_28C_3','冷却熔岩·坡道入口');
export const GEO_28C_4=register('GEO_28C_4','冷却熔岩·坡道出口');
export const GEO_28C_5=register('GEO_28C_5','冷却熔岩·岔路接地片');
// GEO-28D  冷却熔岩 · 地貌特写
export const GEO_28D_1=register('GEO_28D_1','冷却熔岩·隆起脊块');
export const GEO_28D_2=register('GEO_28D_2','冷却熔岩·陷落洼块');
export const GEO_28D_3=register('GEO_28D_3','冷却熔岩·侵蚀沟');
export const GEO_28D_4=register('GEO_28D_4','冷却熔岩·散落堆积体');
// WTR-02A  砾石溪流 · 岸线
export const WTR_02A_1=register('WTR_02A_1','砾石溪流·平岸直段');
export const WTR_02A_2=register('WTR_02A_2','砾石溪流·凸岸弯头');
export const WTR_02A_3=register('WTR_02A_3','砾石溪流·凹岸水湾');
export const WTR_02A_4=register('WTR_02A_4','砾石溪流·浅滩过渡');
// WTR-02B  砾石溪流 · 水面
export const WTR_02B_1=register('WTR_02B_1','砾石溪流·开阔水片');
export const WTR_02B_2=register('WTR_02B_2','砾石溪流·贴岸湿边');
export const WTR_02B_3=register('WTR_02B_3','砾石溪流·中心流纹');
export const WTR_02B_4=register('WTR_02B_4','砾石溪流·岸角回纹');
// WTR-02C  砾石溪流 · 落差
export const WTR_02C_1=register('WTR_02C_1','砾石溪流·上游收束口');
export const WTR_02C_2=register('WTR_02C_2','砾石溪流·跌水薄层');
export const WTR_02C_3=register('WTR_02C_3','砾石溪流·下游冲刷窝');
export const WTR_02C_4=register('WTR_02C_4','砾石溪流·回流碎沫');
export const WTR_02C_5=register('WTR_02C_5','砾石溪流·旁侧湿壁');
// WTR-03A  白石浅池 · 岸线
export const WTR_03A_1=register('WTR_03A_1','白石浅池·平岸直段');
export const WTR_03A_2=register('WTR_03A_2','白石浅池·凸岸弯头');
export const WTR_03A_3=register('WTR_03A_3','白石浅池·凹岸水湾');
export const WTR_03A_4=register('WTR_03A_4','白石浅池·浅滩过渡');
// WTR-03B  白石浅池 · 水面
export const WTR_03B_1=register('WTR_03B_1','白石浅池·开阔水片');
export const WTR_03B_2=register('WTR_03B_2','白石浅池·贴岸湿边');
export const WTR_03B_3=register('WTR_03B_3','白石浅池·中心流纹');
export const WTR_03B_4=register('WTR_03B_4','白石浅池·岸角回纹');
// WTR-03C  白石浅池 · 落差
export const WTR_03C_1=register('WTR_03C_1','白石浅池·上游收束口');
export const WTR_03C_2=register('WTR_03C_2','白石浅池·跌水薄层');
export const WTR_03C_3=register('WTR_03C_3','白石浅池·下游冲刷窝');
export const WTR_03C_4=register('WTR_03C_4','白石浅池·回流碎沫');
export const WTR_03C_5=register('WTR_03C_5','白石浅池·旁侧湿壁');
// WTR-04A  矿山排水渠 · 岸线
export const WTR_04A_1=register('WTR_04A_1','矿山排水渠·平岸直段');
export const WTR_04A_2=register('WTR_04A_2','矿山排水渠·凸岸弯头');
export const WTR_04A_3=register('WTR_04A_3','矿山排水渠·凹岸水湾');
export const WTR_04A_4=register('WTR_04A_4','矿山排水渠·浅滩过渡');
// WTR-04B  矿山排水渠 · 水面
export const WTR_04B_1=register('WTR_04B_1','矿山排水渠·开阔水片');
export const WTR_04B_2=register('WTR_04B_2','矿山排水渠·贴岸湿边');
export const WTR_04B_3=register('WTR_04B_3','矿山排水渠·中心流纹');
export const WTR_04B_4=register('WTR_04B_4','矿山排水渠·岸角回纹');
// WTR-04C  矿山排水渠 · 落差
export const WTR_04C_1=register('WTR_04C_1','矿山排水渠·上游收束口');
export const WTR_04C_2=register('WTR_04C_2','矿山排水渠·跌水薄层');
export const WTR_04C_3=register('WTR_04C_3','矿山排水渠·下游冲刷窝');
export const WTR_04C_4=register('WTR_04C_4','矿山排水渠·回流碎沫');
export const WTR_04C_5=register('WTR_04C_5','矿山排水渠·旁侧湿壁');
// WTR-07A  洞窟暗河 · 岸线
export const WTR_07A_1=register('WTR_07A_1','洞窟暗河·平岸直段');
export const WTR_07A_2=register('WTR_07A_2','洞窟暗河·凸岸弯头');
export const WTR_07A_3=register('WTR_07A_3','洞窟暗河·凹岸水湾');
export const WTR_07A_4=register('WTR_07A_4','洞窟暗河·浅滩过渡');
// WTR-07B  洞窟暗河 · 水面
export const WTR_07B_1=register('WTR_07B_1','洞窟暗河·开阔水片');
export const WTR_07B_2=register('WTR_07B_2','洞窟暗河·贴岸湿边');
export const WTR_07B_3=register('WTR_07B_3','洞窟暗河·中心流纹');
export const WTR_07B_4=register('WTR_07B_4','洞窟暗河·岸角回纹');
// WTR-07C  洞窟暗河 · 落差
export const WTR_07C_1=register('WTR_07C_1','洞窟暗河·上游收束口');
export const WTR_07C_2=register('WTR_07C_2','洞窟暗河·跌水薄层');
export const WTR_07C_3=register('WTR_07C_3','洞窟暗河·下游冲刷窝');
export const WTR_07C_4=register('WTR_07C_4','洞窟暗河·回流碎沫');
export const WTR_07C_5=register('WTR_07C_5','洞窟暗河·旁侧湿壁');
// WTR-08A  红泥浑流 · 岸线
export const WTR_08A_1=register('WTR_08A_1','红泥浑流·平岸直段');
export const WTR_08A_2=register('WTR_08A_2','红泥浑流·凸岸弯头');
export const WTR_08A_3=register('WTR_08A_3','红泥浑流·凹岸水湾');
export const WTR_08A_4=register('WTR_08A_4','红泥浑流·浅滩过渡');
// WTR-08B  红泥浑流 · 水面
export const WTR_08B_1=register('WTR_08B_1','红泥浑流·开阔水片');
export const WTR_08B_2=register('WTR_08B_2','红泥浑流·贴岸湿边');
export const WTR_08B_3=register('WTR_08B_3','红泥浑流·中心流纹');
export const WTR_08B_4=register('WTR_08B_4','红泥浑流·岸角回纹');
// WTR-08C  红泥浑流 · 落差
export const WTR_08C_1=register('WTR_08C_1','红泥浑流·上游收束口');
export const WTR_08C_2=register('WTR_08C_2','红泥浑流·跌水薄层');
export const WTR_08C_3=register('WTR_08C_3','红泥浑流·下游冲刷窝');
export const WTR_08C_4=register('WTR_08C_4','红泥浑流·回流碎沫');
export const WTR_08C_5=register('WTR_08C_5','红泥浑流·旁侧湿壁');
// WTR-09A  浓盐卤水 · 岸线
export const WTR_09A_1=register('WTR_09A_1','浓盐卤水·平岸直段');
export const WTR_09A_2=register('WTR_09A_2','浓盐卤水·凸岸弯头');
export const WTR_09A_3=register('WTR_09A_3','浓盐卤水·凹岸水湾');
export const WTR_09A_4=register('WTR_09A_4','浓盐卤水·浅滩过渡');
// WTR-09B  浓盐卤水 · 水面
export const WTR_09B_1=register('WTR_09B_1','浓盐卤水·开阔水片');
export const WTR_09B_2=register('WTR_09B_2','浓盐卤水·贴岸湿边');
export const WTR_09B_3=register('WTR_09B_3','浓盐卤水·中心流纹');
export const WTR_09B_4=register('WTR_09B_4','浓盐卤水·岸角回纹');
// WTR-09C  浓盐卤水 · 落差
export const WTR_09C_1=register('WTR_09C_1','浓盐卤水·上游收束口');
export const WTR_09C_2=register('WTR_09C_2','浓盐卤水·跌水薄层');
export const WTR_09C_3=register('WTR_09C_3','浓盐卤水·下游冲刷窝');
export const WTR_09C_4=register('WTR_09C_4','浓盐卤水·回流碎沫');
export const WTR_09C_5=register('WTR_09C_5','浓盐卤水·旁侧湿壁');
// WTR-11A  礁岸潮水 · 岸线
export const WTR_11A_1=register('WTR_11A_1','礁岸潮水·平岸直段');
export const WTR_11A_2=register('WTR_11A_2','礁岸潮水·凸岸弯头');
export const WTR_11A_3=register('WTR_11A_3','礁岸潮水·凹岸水湾');
export const WTR_11A_4=register('WTR_11A_4','礁岸潮水·浅滩过渡');
// WTR-11B  礁岸潮水 · 水面
export const WTR_11B_1=register('WTR_11B_1','礁岸潮水·开阔水片');
export const WTR_11B_2=register('WTR_11B_2','礁岸潮水·贴岸湿边');
export const WTR_11B_3=register('WTR_11B_3','礁岸潮水·中心流纹');
export const WTR_11B_4=register('WTR_11B_4','礁岸潮水·岸角回纹');
// WTR-11C  礁岸潮水 · 落差
export const WTR_11C_1=register('WTR_11C_1','礁岸潮水·上游收束口');
export const WTR_11C_2=register('WTR_11C_2','礁岸潮水·跌水薄层');
export const WTR_11C_3=register('WTR_11C_3','礁岸潮水·下游冲刷窝');
export const WTR_11C_4=register('WTR_11C_4','礁岸潮水·回流碎沫');
export const WTR_11C_5=register('WTR_11C_5','礁岸潮水·旁侧湿壁');
// WTR-12A  热泉支流 · 岸线
export const WTR_12A_1=register('WTR_12A_1','热泉支流·平岸直段');
export const WTR_12A_2=register('WTR_12A_2','热泉支流·凸岸弯头');
export const WTR_12A_3=register('WTR_12A_3','热泉支流·凹岸水湾');
export const WTR_12A_4=register('WTR_12A_4','热泉支流·浅滩过渡');
// WTR-12B  热泉支流 · 水面
export const WTR_12B_1=register('WTR_12B_1','热泉支流·开阔水片');
export const WTR_12B_2=register('WTR_12B_2','热泉支流·贴岸湿边');
export const WTR_12B_3=register('WTR_12B_3','热泉支流·中心流纹');
export const WTR_12B_4=register('WTR_12B_4','热泉支流·岸角回纹');
// WTR-12C  热泉支流 · 落差
export const WTR_12C_1=register('WTR_12C_1','热泉支流·上游收束口');
export const WTR_12C_2=register('WTR_12C_2','热泉支流·跌水薄层');
export const WTR_12C_3=register('WTR_12C_3','热泉支流·下游冲刷窝');
export const WTR_12C_4=register('WTR_12C_4','热泉支流·回流碎沫');
export const WTR_12C_5=register('WTR_12C_5','热泉支流·旁侧湿壁');
// HER-22A  潮池海藻 · 植株
export const HER_22A_1=register('HER_22A_1','潮池海藻·单株');
export const HER_22A_2=register('HER_22A_2','潮池海藻·疏丛');
export const HER_22A_3=register('HER_22A_3','潮池海藻·成熟密簇');
export const HER_22A_4=register('HER_22A_4','潮池海藻·低伏幼苗');
// HER-22B  潮池海藻 · 分布
export const HER_22B_1=register('HER_22B_1','潮池海藻·沿边长带');
export const HER_22B_2=register('HER_22B_2','潮池海藻·石缝窄簇');
export const HER_22B_3=register('HER_22B_3','潮池海藻·受压倒伏簇');
export const HER_22B_4=register('HER_22B_4','潮池海藻·干枯残束');
// HER-23A  雪地地衣 · 植株
export const HER_23A_1=register('HER_23A_1','雪地地衣·单株');
export const HER_23A_2=register('HER_23A_2','雪地地衣·疏丛');
export const HER_23A_3=register('HER_23A_3','雪地地衣·成熟密簇');
export const HER_23A_4=register('HER_23A_4','雪地地衣·低伏幼苗');
// HER-23B  雪地地衣 · 分布
export const HER_23B_1=register('HER_23B_1','雪地地衣·沿边长带');
export const HER_23B_2=register('HER_23B_2','雪地地衣·石缝窄簇');
export const HER_23B_3=register('HER_23B_3','雪地地衣·受压倒伏簇');
export const HER_23B_4=register('HER_23B_4','雪地地衣·干枯残束');
// HER-30A  炭地火绒草 · 植株
export const HER_30A_1=register('HER_30A_1','炭地火绒草·单株');
export const HER_30A_2=register('HER_30A_2','炭地火绒草·疏丛');
export const HER_30A_3=register('HER_30A_3','炭地火绒草·成熟密簇');
export const HER_30A_4=register('HER_30A_4','炭地火绒草·低伏幼苗');
// HER-30B  炭地火绒草 · 分布
export const HER_30B_1=register('HER_30B_1','炭地火绒草·沿边长带');
export const HER_30B_2=register('HER_30B_2','炭地火绒草·石缝窄簇');
export const HER_30B_3=register('HER_30B_3','炭地火绒草·受压倒伏簇');
export const HER_30B_4=register('HER_30B_4','炭地火绒草·干枯残束');
// HER-36A  湿地灯心草 · 植株
export const HER_36A_1=register('HER_36A_1','湿地灯心草·单株');
export const HER_36A_2=register('HER_36A_2','湿地灯心草·疏丛');
export const HER_36A_3=register('HER_36A_3','湿地灯心草·成熟密簇');
export const HER_36A_4=register('HER_36A_4','湿地灯心草·低伏幼苗');
// HER-36B  湿地灯心草 · 分布
export const HER_36B_1=register('HER_36B_1','湿地灯心草·沿边长带');
export const HER_36B_2=register('HER_36B_2','湿地灯心草·石缝窄簇');
export const HER_36B_3=register('HER_36B_3','湿地灯心草·受压倒伏簇');
export const HER_36B_4=register('HER_36B_4','湿地灯心草·干枯残束');
// RTE-14A  山壁凿道 · 路段
export const RTE_14A_1=register('RTE_14A_1','山壁凿道·路心直段');
export const RTE_14A_2=register('RTE_14A_2','山壁凿道·窄幅段');
export const RTE_14A_3=register('RTE_14A_3','山壁凿道·路侧肩');
export const RTE_14A_4=register('RTE_14A_4','山壁凿道·坡面段');
// RTE-14B  山壁凿道 · 路口
export const RTE_14B_1=register('RTE_14B_1','山壁凿道·直角弯段');
export const RTE_14B_2=register('RTE_14B_2','山壁凿道·三岔口');
export const RTE_14B_3=register('RTE_14B_3','山壁凿道·十字路口');
export const RTE_14B_4=register('RTE_14B_4','山壁凿道·尽头收面');
export const RTE_14B_5=register('RTE_14B_5','山壁凿道·宽窄渐变段');
// RTE-14C  山壁凿道 · 修复
export const RTE_14C_1=register('RTE_14C_1','山壁凿道·塌边路段');
export const RTE_14C_2=register('RTE_14C_2','山壁凿道·临时铺补段');
export const RTE_14C_3=register('RTE_14C_3','山壁凿道·排水横沟');
export const RTE_14C_4=register('RTE_14C_4','山壁凿道·检修开槽段');
// BRG-10A  冰拱桥 · 桥面
export const BRG_10A_1=register('BRG_10A_1','冰拱桥·中跨桥面');
export const BRG_10A_2=register('BRG_10A_2','冰拱桥·桥头接板');
export const BRG_10A_3=register('BRG_10A_3','冰拱桥·过渡坡脚');
export const BRG_10A_4=register('BRG_10A_4','冰拱桥·桥侧封边');
// BRG-10B  冰拱桥 · 桥下
export const BRG_10B_1=register('BRG_10B_1','冰拱桥·承重支点');
export const BRG_10B_2=register('BRG_10B_2','冰拱桥·下部主梁');
export const BRG_10B_3=register('BRG_10B_3','冰拱桥·横向拉结');
export const BRG_10B_4=register('BRG_10B_4','冰拱桥·岸侧锚座');
// BRG-10C  冰拱桥 · 桥侧
export const BRG_10C_1=register('BRG_10C_1','冰拱桥·直边护件');
export const BRG_10C_2=register('BRG_10C_2','冰拱桥·跨间接头');
export const BRG_10C_3=register('BRG_10C_3','冰拱桥·桥头护件');
export const BRG_10C_4=register('BRG_10C_4','冰拱桥·临边缺段');
// ABY-08  倒流水痕
export const ABY_08_1=register('ABY_08_1','逆垂水珠串');
export const ABY_08_2=register('ABY_08_2','向上收窄湿迹');
export const ABY_08_3=register('ABY_08_3','顶面水洼');
export const ABY_08_4=register('ABY_08_4','悬空水膜');
// ABY-13  潮汐洞窟
export const ABY_13_1=register('ABY_13_1','旋涡状洞门');
export const ABY_13_2=register('ABY_13_2','钙化潮汐刻痕');
export const ABY_13_3=register('ABY_13_3','竖直虹吸井');
export const ABY_13_4=register('ABY_13_4','溶空穹顶');
// ABY-15  盐晶共振室
export const ABY_15_1=register('ABY_15_1','长孔石笛');
export const ABY_15_2=register('ABY_15_2','交错空腔层');
export const ABY_15_3=register('ABY_15_3','结晶共振板');
export const ABY_15_4=register('ABY_15_4','细盐落柱');
// ABY-18  矿化菌网
export const ABY_18_1=register('ABY_18_1','石丝分叉结');
export const ABY_18_2=register('ABY_18_2','拱下连膜');
export const ABY_18_3=register('ABY_18_3','菌毯钙化边');
export const ABY_18_4=register('ABY_18_4','灰白胞腔');
// ABY-21  沉陷街角
export const ABY_21_1=register('ABY_21_1','倾斜地脚石');
export const ABY_21_2=register('ABY_21_2','没顶路沿');
export const ABY_21_3=register('ABY_21_3','吸入式地漏');
export const ABY_21_4=register('ABY_21_4','泥面旧铺痕');
// KIL-01  制陶工作区
export const KIL_01_1=register('KIL_01_1','脚踏陶轮');
export const KIL_01_2=register('KIL_01_2','拉坯坐台');
export const KIL_01_3=register('KIL_01_3','接泥木槽');
export const KIL_01_4=register('KIL_01_4','阴干层架');
// KIL-02  制陶器具
export const KIL_02_1=register('KIL_02_1','陶轮水碗');
export const KIL_02_2=register('KIL_02_2','拉坯木篦');
export const KIL_02_3=register('KIL_02_3','切泥线弓');
export const KIL_02_4=register('KIL_02_4','修坯环刀');
// KIL-03  制陶物料
export const KIL_03_1=register('KIL_03_1','湿泥球');
export const KIL_03_2=register('KIL_03_2','半拉陶胎');
export const KIL_03_3=register('KIL_03_3','倒扣素坯');
export const KIL_03_4=register('KIL_03_4','泥浆刮屑');
// KIL-10  制砖工作区
export const KIL_10_1=register('KIL_10_1','压砖台');
export const KIL_10_2=register('KIL_10_2','翻模支架');
export const KIL_10_3=register('KIL_10_3','晾砖坡架');
export const KIL_10_4=register('KIL_10_4','混砂坑');
// KIL-11  制砖器具
export const KIL_11_1=register('KIL_11_1','木砖双模');
export const KIL_11_2=register('KIL_11_2','压泥平尺');
export const KIL_11_3=register('KIL_11_3','刮砖片');
export const KIL_11_4=register('KIL_11_4','砂面撒斗');
// KIL-12  制砖物料
export const KIL_12_1=register('KIL_12_1','生砖列');
export const KIL_12_2=register('KIL_12_2','开裂砖垛');
export const KIL_12_3=register('KIL_12_3','成品砖包');
export const KIL_12_4=register('KIL_12_4','碎砖斗');
// KIL-13  石灰工作区
export const KIL_13_1=register('KIL_13_1','立式灰窑');
export const KIL_13_2=register('KIL_13_2','消灰池');
export const KIL_13_3=register('KIL_13_3','灰浆搅拌架');
export const KIL_13_4=register('KIL_13_4','落灰漏斗');
// KIL-14  石灰器具
export const KIL_14_1=register('KIL_14_1','灰铲');
export const KIL_14_2=register('KIL_14_2','灰浆长耙');
export const KIL_14_3=register('KIL_14_3','滤灰篮');
export const KIL_14_4=register('KIL_14_4','取灰斗');
// KIL-15  石灰物料
export const KIL_15_1=register('KIL_15_1','生灰块');
export const KIL_15_2=register('KIL_15_2','粉灰包');
export const KIL_15_3=register('KIL_15_3','淋灰膏桶');
export const KIL_15_4=register('KIL_15_4','凝灰残壳');
// KIL-16  采盐工作区
export const KIL_16_1=register('KIL_16_1','晒卤方池');
export const KIL_16_2=register('KIL_16_2','卤水槽架');
export const KIL_16_3=register('KIL_16_3','盐田提水轮');
export const KIL_16_4=register('KIL_16_4','卤井口');
// KIL-17  采盐器具
export const KIL_17_1=register('KIL_17_1','木盐耙');
export const KIL_17_2=register('KIL_17_2','盐花捞网');
export const KIL_17_3=register('KIL_17_3','结晶刮板');
export const KIL_17_4=register('KIL_17_4','刻槽卤尺');
// KIL-18  采盐物料
export const KIL_18_1=register('KIL_18_1','盐花堆');
export const KIL_18_2=register('KIL_18_2','盐砖模坯');
export const KIL_18_3=register('KIL_18_3','结盐麻袋');
export const KIL_18_4=register('KIL_18_4','卤罐');
// KIL-19  吹玻璃工作区
export const KIL_19_1=register('KIL_19_1','玻璃熔炉');
export const KIL_19_2=register('KIL_19_2','吹管托台');
export const KIL_19_3=register('KIL_19_3','退火小窑');
export const KIL_19_4=register('KIL_19_4','玻璃冷床');
// KIL-20  吹玻璃器具
export const KIL_20_1=register('KIL_20_1','空心吹管');
export const KIL_20_2=register('KIL_20_2','玻璃整形钳');
export const KIL_20_3=register('KIL_20_3','木滚模');
export const KIL_20_4=register('KIL_20_4','切口冷棒');
// KIL-21  吹玻璃物料
export const KIL_21_1=register('KIL_21_1','彩玻璃料');
export const KIL_21_2=register('KIL_21_2','玻璃泡坯');
export const KIL_21_3=register('KIL_21_3','拉丝玻璃棒');
export const KIL_21_4=register('KIL_21_4','吹制细颈瓶');
// FOD-28  耕作工作区
export const FOD_28_1=register('FOD_28_1','田头农具架');
export const FOD_28_2=register('FOD_28_2','犁具维护座');
export const FOD_28_3=register('FOD_28_3','蓄肥格');
export const FOD_28_4=register('FOD_28_4','晾种席台');
// FOD-29  耕作器具
export const FOD_29_1=register('FOD_29_1','木犁');
export const FOD_29_2=register('FOD_29_2','长齿耙');
export const FOD_29_3=register('FOD_29_3','锄头');
export const FOD_29_4=register('FOD_29_4','提水横担');
// FOD-30  耕作物料
export const FOD_30_1=register('FOD_30_1','有机肥筐');
export const FOD_30_2=register('FOD_30_2','待播谷袋');
export const FOD_30_3=register('FOD_30_3','泥底木鞋');
export const FOD_30_4=register('FOD_30_4','捆扎秸秆');
// FOD-37  晒鱼工作区
export const FOD_37_1=register('FOD_37_1','晒网棚架');
export const FOD_37_2=register('FOD_37_2','盐腌木台');
export const FOD_37_3=register('FOD_37_3','烟熏箱');
export const FOD_37_4=register('FOD_37_4','架高鱼笼');
// FOD-38  晒鱼器具
export const FOD_38_1=register('FOD_38_1','编织鱼篓');
export const FOD_38_2=register('FOD_38_2','收网梭');
export const FOD_38_3=register('FOD_38_3','盐水刷');
export const FOD_38_4=register('FOD_38_4','晾货叉');
// FOD-39  晒鱼物料
export const FOD_39_1=register('FOD_39_1','成捆干货');
export const FOD_39_2=register('FOD_39_2','盐封小桶');
export const FOD_39_3=register('FOD_39_3','烟熏木屑');
export const FOD_39_4=register('FOD_39_4','破网叠片');
// DOC-17  漂流遗物
export const DOC_17_1=register('DOC_17_1','漂白木干');
export const DOC_17_2=register('DOC_17_2','缠藻瓶罐');
export const DOC_17_3=register('DOC_17_3','海蚀软木塞');
export const DOC_17_4=register('DOC_17_4','破损航箱');
// FAR-10  海雾远礁
export const FAR_10_1=register('FAR_10_1','带孔海蚀柱');
export const FAR_10_2=register('FAR_10_2','远滩环礁');
export const FAR_10_3=register('FAR_10_3','薄层海崖');
export const FAR_10_4=register('FAR_10_4','雾中灯台壳');
// FAR-12  熔岩盆缘
export const FAR_12_1=register('FAR_12_1','远端冷却环');
export const FAR_12_2=register('FAR_12_2','火口缺唇');
export const FAR_12_3=register('FAR_12_3','凝灰烟孔群');
export const FAR_12_4=register('FAR_12_4','刃形黑脊');
// FX-08  水面细节
export const FX_08_1=register('FX_08_1','岸边泡沫带');
export const FX_08_2=register('FX_08_2','石后尾流面');
export const FX_08_3=register('FX_08_3','水滴同心圈');
export const FX_08_4=register('FX_08_4','漂屑浅层');
// FX-09  蒸汽冷凝
export const FX_09_1=register('FX_09_1','管口白汽层');
export const FX_09_2=register('FX_09_2','冷凝珠列');
export const FX_09_3=register('FX_09_3','落滴短线');
export const FX_09_4=register('FX_09_4','阀口雾团');
// FX-12  海洋覆盖
export const FX_12_1=register('FX_12_1','水线贝壳群');
export const FX_12_2=register('FX_12_2','桩下海藻束');
export const FX_12_3=register('FX_12_3','细盐沫纹');
export const FX_12_4=register('FX_12_4','船舷湿缝');
