// 输入色号均为 sRGB。每行由深缝至风化断口，辅色用于夹层、泥底或苔衣。
// slate 的母岩沿用 WAY-01@260 v1 冷灰序列。从相同矿层取低明度蓝紫变体。
import {ramp} from './pixel.mjs';
export const zones=['01','02','04','05','06','07','08','09','10','11','12','16','17','13','14','15'];
export const families={};
function bed(no,key,name,ground,vein,trail,rough,notes) {
  const primary=ramp(ground),inclusion=ramp(vein),pavers=ramp(trail);
  if(primary.length!==9||inclusion.length!==6||pavers.length!==5)throw Error('色阶数量不对 '+key);
  const hex=list=>list.split(' ').map(c=>'#'+c);
  families[no]={no,key,name,primary,inclusion,pavers,rock:hex(ground),accent:hex(vein),
    path:hex(trail),rough,notes,seed:12101+Number(no)*15713};
}
bed('01','clay','白陶荒原红黏土',
  '401f2c 622e35 893e36 9e4d3d b66141 cb7650 de9060 edb177 f9d696',
  '391e2a 652f32 783434 9d4439 e6b78a ffdda2','8b4035 b26040 d88a55 e9a568 f4bf7c',228,
  '卷起的干皮、湿泥夹层和乳白陶粒');
bed('02','slate','熔炉盆地板岩',
  '242436 302d39 454353 575462 686573 77798a 9196a3 aaa9ac beb9ae',
  '3a2631 6a3935 974637 be6237 df8b4f f6c583','494555 6f7083 9293a3 a3a4b0 bcb8b3',199,
  '倾斜的薄片沿劈理断开，锈线留在刃根');
bed('04','travertine','石灰台地',
  '554451 7c6861 9f846d b49b7c c7b18f d9c8a3 e7d8b5 f3e6c9 fff2d6',
  '594247 885c45 a97348 ae9570 8b9488 a9b7aa','7b6251 96735a ad8b68 c7ab83 ddc89e',214,
  '叠池白唇下留有几道褐色退水线');
bed('05','halite','盐壳平原',
  '3f394d 5b5469 82788b 9895aa afabbd bdbdca d2cfce e3ddda f1eae3',
  '393644 5a5664 706b75 888791 adb1b5 d0d6da','746c79 928793 a99e9e c0b1ac d2c5bc',176,
  '小方晶堆起脊线，缺口下的灰泥仍潮湿');
bed('06','alluvium','干河砾床',
  '3a2c33 58473f 785945 8e7056 a78868 c19e76 d2b588 e5ce9b f6dfba',
  '282933 454153 565a68 767982 93929a b2b1ae','7c604b a17b55 c1996c d8b282 ead09f',222,
  '旧水道里卵石成带，粉砂隔开粗细砾层');
bed('07','dune','红砂风积层',
  '572835 7e3635 9e4336 b55236 c6683c d97d40 e79650 f1b264 f5ce83',
  '4b2534 6d3437 934139 ad5138 e29c5c fbd58e','84352d a74e32 e28b43 f4aa5c f9bc71',242,
  '风纹越过格口，细砂聚在背风的陡面');
bed('08','clinker','窑渣地',
  '261d2c 3f2c3c 593544 7a4442 97574d b56750 cc855c e4a66d f1c28d',
  '403345 765959 977870 c4997b e1b394 f5dbaf','653d43 90504e b97160 cd8e7c e5aa8e',218,
  '熟料孔里积粉，白砖裂口挂着冷掉的釉');
bed('09','ore','铁矿脉',
  '171925 242535 333547 404353 515465 676c7b 82868b a09e99 b9b1a6',
  '45232b 77362b 9d472b c36630 de8941 f2bb6a','49333a 784e40 a26a42 c08852 d89f62',197,
  '隆起矿带绕过黑色母岩，锈水沿裂缝下行');
bed('10','ash','火山灰台',
  '302533 4a3a43 625057 77676b 928080 ab9a91 bbad9f d3c6b1 e1d9bf',
  '241c2a 372936 483447 5c4851 896054 b7876d','45333c 5d484f 7e6062 8e726f a8887a',243,
  '针形冲槽尾端露出灰下的火山砾');
bed('11','cullet','玻璃渣带',
  '141b2d 1c2a40 263a50 2f5067 3e6b80 548495 78a0ab 98bac1 bad3d1',
  '222033 323049 534161 6f5a70 9a8293 c1a49d','273044 465976 637990 8fa3ab acbdba',139,
  '凝固的流纹裹住气泡，断口呈贝壳弧面');
bed('12','prism','玄岩柱地',
  '191828 29283b 38374f 45455f 595873 6a6d86 82879a a3aab4 bbc2c0',
  '1a1827 282435 474057 625468 937360 bf966b','393644 5d5264 817387 9d939d b7afb1',212,
  '成束的柱体崩断，节理在截面继续向下');
bed('16','tuff','洞底凝灰岩',
  '3b2a32 503943 705046 886249 9f7c56 bc9467 d0aa78 e3c088 f3d99f',
  '2d2532 40313a 5b4953 7c706e a4937f d0bba0','412f39 5f4140 805346 92684f b48561',231,
  '粗砾嵌在带盲孔的薄层里，坑缘积尘');
bed('17','flowstone','地下溶岩层',
  '43313b 654749 895d4d a37356 bc8e67 d6a975 e6c28a f2d79f fbe8bf',
  '482f3f 664253 865567 b48174 d49c73 f8dfb7','604747 895948 a97855 bf916a d8b47b',182,
  '滴蚀坑环着旧水位，裂口下生出石灰流帘');
bed('13','peat','泥炭沼地',
  '212029 30302c 434935 515b38 63703b 768040 899045 a3a557 c4b96a',
  '211e2b 392e37 49343d 614645 83523a 996a53','202534 263040 30434c 42575e 546c6a',188,
  '水苔浮毯下的黑纤维随湿陷面逐层下垂');
bed('14','silt','泉边软泥',
  '281e2b 392835 503338 68433c 805540 986c4f af865e c79d71 deba86',
  '202532 29323c 364048 4b5959 637879 809596','452d34 83523b b47c57 c4986a d7b186',185,
  '浅沟分叉，旧脚印边挤出软泥与根须');
bed('15','granite','林下花岗岩',
  '322c39 4e4249 62555c 78696e 908084 a69896 b9ad9f d2c7ae e8dbc1',
  '27312c 3f4b32 526533 788137 9da04c bbb667','422e31 5b3932 764735 956540 b58a57',217,
  '苔衣盖住圆岩，粉晶和长石落进林土');
export const pigments=Object.freeze(Object.fromEntries(zones.map(n=>{
  const m=families[n];
  return [m.key,[m.name,[m.rock[0],m.rock[4],m.rock[6],m.rock[8]],m.accent]];
})));
export function family(id){
  const f=families[id]??Object.values(families).find(s=>s.key===id);
  if(!f)throw Error('未知岩层 '+id);
  return f;
}
