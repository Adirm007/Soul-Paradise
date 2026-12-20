// 基于已验 OBJ-10 v1 所在 B337 的 src/atlas.mjs，本批独立维护。
// 表面坐标以图像左上为原点。每个切片四周复制边缘，留出缩小采样余量。
export const width=1024,height=768,gutter=12;
export const texels={
  bull:[144,144,96,'圆吹玻璃'],azure:[96,96,96,'浓蓝玻璃'],ruby:[96,96,96,'茜红玻璃'],amber:[96,96,96,'蜜色玻璃'],
  pearl:[96,96,96,'雾玻璃'],birch:[192,96,96,'刨白桦木'],pith:[64,64,96,'桦木髓心'],vellum:[128,96,96,'羊皮纸'],
  thread:[96,96,96,'矢车菊蓝绒线'],madder:[96,96,96,'茜草斜纹布'],dye:[96,96,96,'靛青染液'],zinc:[96,96,96,'磨砂锡铁'],
  salt:[96,96,48,'浅色砌石'],liquid:[96,96,96,'冷釉水面'],suede:[96,96,96,'磨毛革'],wet:[96,96,96,'浸水皮革'],
  grain:[256,96,96,'油橡木'],end:[96,96,96,'木料横切'],nut:[192,80,96,'深色木料'],slab:[96,96,48,'石灰岩'],
  iron:[96,96,96,'蓝黑锻铁'],bronze:[96,96,96,'磨铜'],flag:[96,96,48,'含化石的石板'],lead:[96,96,96,'灰锡'],
  hide:[128,96,96,'栗色鞣皮'],oil:[128,96,96,'靛蓝油布'],velvet:[96,96,96,'箱内红绒'],
  flax:[96,96,96,'未漂麻布'],cord:[48,48,96,'绳线'],strap:[96,48,96,'深褐皮带'],
  cover:[176,144,96,'潮纹薄被'],tick:[144,176,96,'细条棉布'],bolster:[136,88,96,'卷枕套'],
  walk:[192,96,48,'磨旧地板'],agate:[48,48,96,'烟蓝珐琅'],hem:[128,32,96,'金线折边']
};
let x=0,y=0,H=0;
export const atlas={};
for(const [name,[w,h,density,title]] of Object.entries(texels).sort((a,b)=>b[1][1]-a[1][1])){
 const t=gutter*2;
 if(x+w+t>width){y+=H;x=0;H=0}
 if(y+h+t>height)throw RangeError('图集空间不足 '+name);
 atlas[name]={x:x+gutter,y:y+gutter,w,h,density,title};
 x+=w+t;H=Math.max(H,h+t);
}
export const pigments={
  bull:['24324b','42789c','86c4d3','dcfaff'],azure:['131d48','1a4b90','297bcc','9bf0ff'],ruby:['360e38','8e2248','e64954','ffb875'],
  amber:['75352f','c96d30','ffbf51','fff4a6'],pearl:['202d51','6b86ba','b0d4e9','f2ffef'],
  birch:['5d3931','b88251','e6c08c','ffe4be'],pith:['5e372f','ba845f','e5ba88','ffda98'],
  vellum:['71462f','ce9868','edcc94','fff2c8'],thread:['1d1b41','334b7d','547db1','8ac1d7'],madder:['2c1326','8f2840','bb4d3c','fa8d5d'],
  dye:['19172e','2b2749','433465','77649e'],zinc:['242438','59647d','8d9fbc','dadde5'],salt:['504157','938686','c0ac9b','e5dcc8'],
  liquid:['152034','253d5a','556e83','96b5c0'],suede:['552937','9e5139','cf8951','f3c88b'],wet:['2c1825','54202a','8e4234','c8794f'],
  grain:['3b2427','905036','cb8951','edbc7e'],end:['352328','7d4630','b97244','dfa266'],
  nut:['281c26','60332b','99533a','d58853'],slab:['302d39','686573','9196a3','beb9ae'],
  iron:['242332','505163','717888','a0a8b4'],bronze:['4b2b2c','b36c3b','e3aa51','f7d58b'],
  flag:['373544','787584','a49e9e','d1beaa'],lead:['313041','696778','999aaa','e2e2d7'],
  hide:['341a27','743330','ae5439','da8c50'],oil:['151932','263b58','506781','968d82'],
  velvet:['281629','652138','8f3547','ba4c54'],flax:['775640','d5b282','eed4a5','fff0cd'],
  cord:['72452e','b37c47','e4b774','ffdda1'],strap:['221820','492527','803e2b','bc7142'],
  cover:['162031','234659','467184','87a1a4'],tick:['94664b','d9b984','f0d69f','fff3ca'],
  bolster:['682d2e','c46c45','f1bc7a','ffe5b7'],walk:['30202a','6a3e34','a66242','cf8d61'],
  agate:['1c243b','39567b','8cb5d1','dce4df'],hem:['65362a','b4793e','e7af58','ffe192']
};
export function UV(name,u,v){
 const t=atlas[name];
 if(!t)throw Error('没有纹理 '+name);
 return [(t.x+.5+(t.w-1)*u)/width,1-(t.y+.5+(t.h-1)*v)/height];
}

