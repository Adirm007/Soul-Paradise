// 输入色号均为 sRGB。每行由深缝至风化断口，辅色用于夹层、泥底或苔衣。
// 沿用 B1545 GEO-15A 的林岩和林土交界。其余为本批新材。
import {ramp} from './pixel.mjs';
export const zones=['15','18','19','20','22','23','24','25','26','27','28'];
export const families={};
function bed(no,key,name,ground,vein,trail,rough,notes) {
  const primary=ramp(ground),inclusion=ramp(vein),pavers=ramp(trail);
  if(primary.length!==9||inclusion.length!==6||pavers.length!==5)throw Error('色阶数量不对 '+key);
  const hex=list=>list.split(' ').map(c=>'#'+c);
  families[no]={no,key,name,primary,inclusion,pavers,rock:hex(ground),accent:hex(vein),
    path:hex(trail),rough,notes,seed:12101+Number(no)*15713};
}
// 沿岸取已验 B1545 的上表面原色，旧件不在本批另计。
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
bed('17','flowstone','地下溶岩层',
  '43313b 654749 895d4d a37356 bc8e67 d6a975 e6c28a f2d79f fbe8bf',
  '482f3f 664253 865567 b48174 d49c73 f8dfb7','604747 895948 a97855 bf916a d8b47b',182,
  '滴蚀坑环着旧水位，裂口下生出石灰流帘');
bed('15','granite','林下花岗岩',
  '322c39 4e4249 62555c 78696e 908084 a69896 b9ad9f d2c7ae e8dbc1',
  '27312c 3f4b32 526533 788137 9da04c bbb667','422e31 5b3932 764735 956540 b58a57',217,
  '苔衣盖住圆岩，粉晶和长石落进林土');
bed('18','strand','黑沙海滩',
 '171929 252534 33313f 423b46 514857 645561 786967 98847b c9a78c',
 '673f42 885550 b17b66 c7987c e5c6a1 f8e5cb','39333f 4c434d 655760 7d6d6a 938174',217,
 '潮线内外的砂色与粗糙度同步变，碎贝顺退潮线落下');
bed('19','reef','浅海礁盘',
 '18253a 293c47 3d5155 52635e 736f67 968671 b29778 c9ae8c dfcda3',
 '37485b 42737a 72a6a3 b8bfb0 e2d9b4 fff3db','4d5956 6e6e62 948574 b59b7e cab595',175,
 '白壳下的盲孔被细水道连起，暗沟积水');
bed('20','tundra','冻土苔原',
 '292431 413840 56494b 685451 7c695b 9c8469 b39d7b bdb594 ddd7b9',
 '414735 737444 979955 7195ac b2cede e7f6f1','554a4a 69564f 8c7764 ab977e d2c5ab',207,
 '冻胀推起泥块，背风洼面留苔，楔缝中有冰');
bed('22','floe','蓝冰裂面',
 '162743 203e61 295a7d 3e7895 5a96b1 78b5ce 9bd1e1 bee7ed e4f6f6',
 '263764 276191 508fbc 829fd0 cde7f5 f9fbf5','376184 5786a6 7eacc4 a9d2df dbeced',111,
 '错层气泡、斜向冰缝和薄透端面，深色裂口有实体背层');
bed('23','tafoni','风蚀砂岩',
 '3c2332 673339 844338 a75a40 c17649 d6955c eaaa6e f3c68a ffdfad',
 '513039 803d39 a9533e c0754b dd995b f8c48a','80423a ac6545 c88757 e1a671 f2c285',237,
 '层理绕角连贯，软层腰部掏蚀，孔群集中于近地面');
bed('24','verdigris','铜矿风化带',
 '201f2e 342d3c 4c3a40 68504b 865c49 a57758 c98b5c e1ab67 f1cd88',
 '18313a 225052 397974 62a48b 9ac298 c2d7ad','403239 665047 93674e b38056 cf9356',218,
 '粉绿碱铜壳抱住紫铜脉，崩口仅小面积露出金属');
bed('25','sedge','枯苇泥滩',
 '1d2230 292c33 3b3436 503e39 634d40 796047 93744d a58755 b8a174',
 '28363d 354d54 71604a a67a40 caa368 e7cb8f','342d33 533c36 735444 977758 b09768',192,
 '苇根在泥上编织，倒伏的茎秆露出分节和空口');
bed('26','druse','地下晶簇层',
 '201c34 2c263e 3e3451 534366 705784 8b739c a98cc0 c6b2db e1d1e4',
 '31285c 544580 8c76bd a290dc c7c2ea f2e5f0','383048 4b435b 695877 867898 a099b8',199,
 '暗紫围岩中斜生六面晶体，晶顶服从环境光');
bed('27','hypha','厚菌丝土',
 '251f30 372837 4f3740 684641 84594a 9b6b53 b7896c daa686 f4ceb3',
 '6f4b43 926155 b6846e cca988 e8d7ac fcf2d7','402b35 5c3c3b 795446 936c52 b88e69',220,
 '空管和腐根沿潮面伸展，浅色细丝附着断口');
bed('28','ropeflow','冷却熔岩',
 '151522 252132 312b40 413949 534452 655364 81676a a38377 c8a792',
 '272334 3b3440 564050 784946 96594a b97e64','292636 3d3443 534856 675963 827170',225,
 '冷凝表皮沿流向起皱，碎角在绳褶外翻，无发光层');
export const pigments=Object.freeze(Object.fromEntries(zones.map(n=>{
  const m=families[n];
  return [m.key,[m.name,[m.rock[0],m.rock[4],m.rock[6],m.rock[8]],m.accent]];
})));
export function family(id){
  const f=families[id]??Object.values(families).find(s=>s.key===id);
  if(!f)throw Error('未知岩层 '+id);
  return f;
}
