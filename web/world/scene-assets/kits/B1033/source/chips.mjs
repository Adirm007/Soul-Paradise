// 单位为纹素。源门板、铜铁、铺石取已验 v1 的指定切片，贴图由 test/paint.mjs 重建。
export const width=1024,height=640,gutter=12;
const palette={
 grain:[256,96,96,'油橡木','3b2427 905036 cb8951 edbc7e'],
 end:[96,96,96,'木材断面','352328 7d4630 b97244 dfa266'],
 nut:[192,80,96,'熏木','281c26 60332b 99533a d58853'],
 slab:[96,96,48,'石灰岩','302d39 686573 9196a3 beb9ae'],
 flag:[96,96,48,'化石板','373544 787584 a49e9e d1beaa'],
 iron:[96,96,96,'蓝黑锻铁','242332 505163 717888 a0a8b4'],
 bronze:[96,96,96,'磨铜','4b2b2c b36c3b e3aa51 f7d58b'],
 lead:[96,96,96,'锡包边','313041 696778 999aaa e2e2d7'],
 cord:[48,48,96,'麻绳','72452e b37c47 e4b774 ffdda1'],
 walk:[192,96,48,'步道板','30202a 6a3e34 a66242 cf8d61'],
 plaster:[112,224,48,'抹灰','53454b b19881 e3c8a3 f8e3c6'],
 bark:[144,96,48,'老橡树皮','301f27 50352d 8a5741 bf8860'],
 ash:[240,104,96,'锯口白蜡木','392731 81503b c7935c f8d297'],
 fired:[128,96,48,'盐斑烧砖','3a2730 834032 bb6345 e2a269'],
 sand:[128,112,48,'白垩土坯','483337 986646 d59e68 f0d69e'],
 earth:[144,120,48,'湿润土层','2d2026 624032 916447 c19a69'],
 salt:[192,112,48,'潮痕灰岩','2a2938 505469 838798 c6c1b4'],
 pane:[160,96,96,'蚀刻厚玻璃','182440 446383 86b6ce ddf1ed'],
 scale:[144,96,96,'斑蚀铸铁','19202e 363c4e 707886 a7acb4'],
 verdigris:[96,96,96,'氧化铜','242536 354350 587982 bb8951'],
 moss:[112,80,48,'灰金地衣','242731 454930 7b793d b7a259'],
};
let x=0,y=0,H=0;
export const atlas={};
for(const [name,[w,h,density,title,ramp]] of Object.entries(palette).sort((a,b)=>b[1][1]-a[1][1])){
 const p=2*gutter;
 if(x+w+p>width){y+=H;x=0;H=0}
 if(y+h+p>height)throw Error('图集空间不足 '+name);
 atlas[name]={x:x+gutter,y:y+gutter,w,h,density,title,colors:ramp.split(' ')};
 x+=w+p;H=Math.max(H,h+p);
}
export function UV(name,u,v){
 const t=atlas[name];return [(t.x+.5+(t.w-1)*u)/width,1-(t.y+.5+(t.h-1)*v)/height];
}
