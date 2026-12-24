// 服务端、浏览器和随包清单共用此表。目录、模块和贴图均为常量，不拼接剧情或模型提供的路径。
// 每次换版同时修改下方的委托编号、来源和白名单。未列出的文件即使与工厂放在一起也不提供。
const modules=(names,dir='')=>names.split(' ').map(name=>dir+name+'.mjs');
const textures=names=>names.split(' ').map(name=>name+'.png');
function kit(dir,entry,...lists) {
  const root='scene-assets/'+dir+'/';
  return {root,entry:root+entry+'.mjs',files:lists.flat().map(name=>root+name)};
}
export const sceneKits={
  'OBJ-01': kit('OBJ-01/v1','counter',
    modules('counter oak timber'),
    textures('maps/oak maps/oak-rough')),
  'WAY-01': kit('WAY-01/v1','paving',
    modules('layout paving stone'),
    textures('maps/rock maps/rock-rg maps/setts maps/setts-rg')),
  'LIT-01': kit('LIT-01/v1','lamp',
    modules('lamp astrolabe distant lantern metal pedestal wick workshop'),
    textures('maps/copper maps/copper-hrm maps/glass maps/glass-hrm maps/iron maps/iron-hrm')),
  'B31': kit('kits/B31','assets',
    modules('assets'),
    modules('bank basket builder oak pigments pine pixel relief soil tiles','src/')),
  'B43': kit('kits/B43','assets',
    modules('assets beds home loom marks parlor screen soft weave')),
  'B55': kit('kits/B55','assets',
    modules('assets'),
    modules('bench glass joinery kiln kitchen sockets surfaces tea ware','source/')),
  'B337': kit('kits/B337','assets',
    modules('assets'),
    modules('atlas chest cot craft floor joinery luggage','src/'),
    textures('textures/color textures/hrm')),
  'B349': kit('kits/B349','assets',
    modules('assets'),
    modules('court form foundation gallery instruments kit lamplight pack placement portals street tokens','source/')),
  'B505': kit('kits/B505','assets',
    modules('assets barrow geom junctions landmarks laundry market materials reuse ruin stones tiles traces wall walls wayside'),
    textures('textures/market textures/finish textures/traces')),
  'B529': kit('kits/B529','assets',
    modules('assets surface'),
    modules('blocks damage fracture layout mesh openings profile wall','source/'),
    textures('maps/masonry maps/masonry-rg')),
  'B541': kit('kits/B541','assets',
    modules('assets damage joints mesh openings palette panels profiles'),
    textures('maps/roofs maps/roofs-rgm')),
  'B649': kit('kits/B649','assets',
    modules('assets'),
    modules('01-inn 02-freight 03-sluice 04-pocket 05-curtain 08-glazier bank fittings joinery pose surfaces','source/')),
  'B709': kit('kits/B709','assets',
    modules('assets surfaces'),
    modules('carve diamond fern florid glazier hardware lancet louvre mill oriel repeat socket','source/'),
    textures('maps/copper maps/copper-hrm maps/glass maps/glass-hrm maps/iron maps/iron-hrm maps/oak maps/oak-rough maps/rock maps/rock-rg maps/wool maps/wool-hrm')),
  'B1545': kit('kits/B1545','assets',
    modules('assets'),
    modules('brushes builder catalog faults forms ground joins materials mineral outcrops outline pixel relief sequence static strata subsoil surface wallpaint','src/')),
  'B1785': kit('kits/B1785','assets',
    modules('assets'),
    modules('brush clip cover doors fence inks materials openings pixel profile roof trim weave','src/')),
  'B3165': kit('kits/B3165','assets',
    modules('assets'),
    modules('atlas binding bridges civic craft kit shop textile windows work writing','src/'),
    textures('textures/color textures/hrm')),
  'B1033': kit('kits/B1033','assets',
    modules('assets'),
    modules('adobe chips cuts flight forge joints ladder landings rail runs sets stone timber wall-core walls','source/'),
    textures('maps/relief maps/stonewood')),
  'B5589': kit('kits/B5589','assets',
    modules('assets'),
    modules('bark batch borders bridges build columns joinery kit masonry materials metal oak pixel roads smith stone','src/')),
  'B5753': kit('kits/B5753','assets',
    modules('assets'),
    modules('borrowed botany builder canopy distribute herbs paints pixel trees water','src/')),
  'B5933': kit('kits/B5933','assets',
    modules('assets'),
    modules('abbey abyss catalog choir cut forms hearth palette votive','source/'),
    modules('metal oak stone workshop','source/basis/'),
    textures('textures/chalk textures/copper-hrm textures/copper textures/flax textures/glass-hrm textures/glass textures/hide textures/indigo textures/iron-hrm textures/iron textures/ivory textures/oak-rough textures/oak textures/port textures/rock-rg textures/rock textures/salt textures/slip textures/strata textures/twine textures/veil textures/wax textures/wet')),
  'B6173': kit('kits/B6173','assets',
    modules('assets civic distance frontage geom lanterns materials outskirts parts reuse signs skins street tiles walls waterfront workshop yard'),
    textures('textures/facade textures/finish')),
  'B4057': kit('kits/B4057','assets',
    modules('assets'),
    modules('cooper fibre forest-trades foundry harvest kit leaves mill shop trees','src/')),
  'B6923': kit('kits/B6923','assets',
    modules('assets'),
    modules('assemblies bench core forms harbor home metals stock surfaces town trades','source/')),
  'B6633': kit('kits/B6633','assets',
    modules('assets'),
    modules('apiary bench borders bread brew brine catalog ceramics court dairy ends grain herbs instances joinery kit mill nursery pantry preserves relief roads roofware stonework surfaces','source/')),
  'B8027': kit('kits/B8027','assets',
    modules('assets src/catalog'),
    modules('brushes builder catalog faults forms ground joins materials mineral outcrops outline pixel relief strata subsoil surface wallpaint','src/geo/'),
    modules('assembly bark detail implements kit materials metal oak pixel smith stock stone tin workplaces','src/jobs/'),
    modules('bridge crossing hollows horizon road','src/places/'),
    modules('builder distribute effects herbs paints water','src/water/')),
  'B8582': kit('kits/B8582','assets',
    modules('assets'),
    modules('bark batch botany bridges build camp common decks dyes farm herbs kit materials metal mine oak outpost pixel props rail repair roads rows smith species stone supports','src/')),
  'B9984': kit('kits/B9984','assets',
    modules('assets'),
    modules('crypt doors harbor hatch horizon overlays pigment snow span stairs town walls work','src/')),
};

const numbers=(a,b)=>Array.from({length:b-a+1},(_,i)=>i+a);
function series(prefix,indices,letters='') {
  return indices.flatMap(i=>(letters?[...letters]:['']).map(s=>prefix+'-'+String(i).padStart(2,'0')+s));
}
const parts=(...sets)=>sets.flat();
const span=(prefix,a,b,letters='')=>series(prefix,numbers(a,b),letters);
// 已验的整单才在这里出现。组合验图只供线下对照，和可取用的几何分开。
export const acceptedOrders={
  'OBJ-01':['OBJ-01'],'WAY-01':['WAY-01'],'LIT-01':['LIT-01'],
  B31:parts(span('FOR',1,4),'OBJ-09',series('GEO',[3],'ABCD'),series('GEO',[13],'ABC')),
  B43:parts('OBJ-02',series('TRC',[2,4,6,7]),series('HME',[4,5,8,10,20,22,25])),
  B55:parts('OBJ-03',span('KIL',7,9),span('KIL',22,24),span('FOD',7,11)),
  B337:parts(series('OBJ',[4,5,6,7,8,10]),span('WAY',2,4)),
  B349:parts(span('WAY',7,12),span('LIT',2,7)),
  B505:parts(span('MRK',1,6),series('TRC',[1,3,5,8]),series('WAL',[1],'AB')),
  B529:series('WAL',[2,5,6],'ABCD'),
  B541:span('ROF',1,3,'ABCD'),
  B649:series('DRS',[1,2,3,4,5,8],'AB'),
  B709:span('WIN',1,6,'AB'),
  B1545:parts(series('GEO',[1,2,...numbers(4,12),14,16,17],'ABCD'),'GEO-13D',series('GEO',[15],'ABC')),
  B1785:parts(span('ROF',4,16,'ABCD'),series('DRS',[6,7,9],'AB'),series('BDR',[2],'AB')),
  B3165:parts(span('WIN',7,12,'AB'),'ABB-06',span('BRG',3,8,'ABC'),span('TXT',1,24),span('CIV',1,12),span('CIV',19,21)),
  B1033:parts(series('WAY',[5,6,13,14]),series('STP',[1,2,3,4,6,7,11],'ABC'),
    series('WAL',[1],'CD'),span('WAL',3,4,'ABCD'),'WAL-07A'),
  B5589:parts(span('COL',1,12,'ABC'),series('BDR',[1,5,8],'AB'),span('RTE',1,2,'ABC'),
    series('BRG',[1],'ABC'),'BRG-02A'),
  B5753:parts(series('WTR',[1,5,6,13,14],'ABC'),series('HER',[1,2,...numbers(5,13),17,18],'AB'),
    span('TRE',1,6,'ABC'),'TRE-07A'),
  B5933:parts(span('ABB',1,4),span('ABB',7,20),span('ABY',1,7),span('ABY',9,12),series('ABY',[14,16,17]),
    series('ABY',[19,20,23,24]),span('VOW',1,18),series('HME',[1,2,3,6,7,9])),
  B6173:parts(span('STR',1,3),span('STR',5,23),span('STR',25,27),series('FAR',[1,3]),span('LIT',8,10),
    span('WAL',8,14,'ABCD'),series('WAL',[15],'AB')),
  B4057:parts(span('TRE',8,24,'ABC'),span('FOD',34,36),span('TIM',1,24),span('MIN',7,8)),
  B6923:parts(span('MIN',10,27),span('MIN',31,36),span('CIV',13,18),span('CIV',22,48),
    span('HME',11,19),series('HME',[21,23,24,26,27,28,29]),span('DOC',3,8),'DOC-13'),
  B6633:parts(series('BDR',[3,4,6,7,...numbers(9,14)],'AB'),span('RTE',6,9,'ABC'),
    span('KIL',4,6),span('KIL',25,30),span('FOD',1,6),span('FOD',12,27),span('FOD',31,33),span('FOD',40,42),'CRY-01'),
  B8027:parts('GEO-15D',series('GEO',[18,19,20,...numbers(22,28)],'ABCD'),
    series('WTR',[2,3,4,7,8,9,11,12],'ABC'),series('HER',[22,23,30,36],'AB'),
    series('RTE',[14],'ABC'),series('BRG',[10],'ABC'),series('ABY',[8,13,15,18,21]),
    span('KIL',1,3),span('KIL',10,21),span('FOD',28,30),span('FOD',37,39),'DOC-17',series('FAR',[10,12]),series('FX',[8,9,12])),
  B8582:parts(series('RTE',[3,4,5,10,11,12,15,16,17,18],'ABC'),series('BRG',[9,...numbers(11,16)],'ABC'),
    series('HER',[3,4,14,15,16,19,20,21,...numbers(25,29),...numbers(31,35)],'AB'),
    span('CMP',1,14),'CMP-16',span('MIN',1,6),span('MIN',28,30)),
  B9984:parts(series('GEO',[21],'ABCD'),span('DRS',10,16,'AB'),series('BRG',[2],'BC'),series('WAL',[7],'BCD'),
    series('TRE',[7],'BC'),series('STP',[5,8,9,10,12],'ABC'),'MIN-09','ABB-05',series('STR',[4,24,28]),
    series('DOC',[1,2,9,10,11,12,14,15,16,18]),span('CRY',2,18),series('FAR',[2,4,5,6,7,8,9,11]),
    span('FX',1,7),series('FX',[10,11,13,14]),series('WAL',[15],'CD'),span('WAL',16,20,'ABCD'),
    series('WTR',[10],'ABC'),series('HER',[24],'AB'),series('RTE',[13],'ABC'),'ABY-22','HME-30','CMP-15'),
};
export const proofOrders={B337:['TST-01'],B1033:['TST-02','TST-03','TST-04','TST-05'],B9984:['TST-06']};
const secondEdition=new Set(['B5589','B5753','B5933','B6173','B6923','B9984']);
export function sceneEdition(batch,id) {
  if (batch==='B6633') return 3;
  if (batch==='B1033' && ['WAY-05','WAY-06'].includes(id)) return 2;
  return secondEdition.has(batch)?2:1;
}
export const sceneOrders=new Map(Object.entries(acceptedOrders).flatMap(([batch,orders])=>
  orders.map(id=>[id,{batch,version:sceneEdition(batch,id)}])));
const adapters=['terrain-skin','library','fittings','building','travel','layout','fabric','soil','waterfront','streets','city-kit-base'];
export const sceneFiles=['scene-catalog.js',...adapters.map(name=>'scene-assets/'+name+'.js'),
  ...Object.values(sceneKits).flatMap(kit=>kit.files)];

export const furnitureOrders={
  counter:'OBJ-01',screen:'OBJ-02',chest:'OBJ-04',cot:'OBJ-05',cupboard:'OBJ-06',
  stool:'OBJ-07',barrel:'OBJ-08',basket:'OBJ-09',crate:'OBJ-10',
};
export const landmarkOrders={
  linen:'MRK-01',stall:'MRK-02',barrow:'MRK-03',cairn:'MRK-04',spire:'MRK-05',column:'MRK-06',
  stump:'FOR-01',light:'LIT-01',shelter:'LIT-02',signal:'LIT-03',
};
export const floorOrders={town:'WAY-01',timber:'WAY-02',stone:'WAY-03',terrace:'WAY-04'};
export const soilOrders={forest:'GEO-03A',clay:'GEO-01A',slate:'GEO-02A'};
export const lightOrders={prism:'LIT-04',resin:'LIT-05'};

// 正式入口有装配位的委托。整单中实际取到的件由档内布局、地表和画质决定。
// 其余整单只在资源包备用，不能把可加载工厂的数量当作已经出场的数量。
export const sceneUses={
  '室内家具与桌面碗位':parts(Object.values(furnitureOrders),'OBJ-03'),
  '前方地标与现场器械':Object.values(landmarkOrders),
  '可放置灯具':Object.values(lightOrders),
  '楼板及铺面':parts(Object.values(floorOrders),'WAY-10','WAY-11'),
  '梯段、回转台、侧栏、横档与井口':series('WAY',[5,6,13,14]),
  '通廊、门柱、边栏':series('WAY',[7,8,9,12]),
  '整墙与开口':series('WAL',[1,2,3,4,5,6,8,9,10,12,13],'AC'),
  '门扇与窗体':parts(series('DRS',[4,5],'AB'),series('WIN',[1],'AB')),
  '街沿檐盖、路灯与棚内展位':parts(series('ROF',[1,2,3,6],'A'),'LIT-06','CIV-01','CIV-34','STR-25',
    'HME-02','HME-27','MIN-13'),
  '野外地面、路端与隆起':parts(series('GEO',[1,2,3],'AC'),series('GEO',[1,2],'D')),
  '林缘与干岸植被':parts(series('TRE',[3,8],'A'),series('HER',[2,13],'A')),
  '水道两岸和河床':series('WTR',[1,5,6],'AB'),
  '实际路肩与两岸桥跨':parts(series('RTE',[1,2],'A'),series('BRG',[3,5],'ABC')),
  '街门和屋内回程门':series('DRS',[1,8],'AB'),
  '屋脊封口、街角与排水':parts('ROF-01B',series('STR',[5,6,12,13,14,16])),
  '工坊桌面、玄关与窗下':parts('HME-08','HME-22','CIV-40','CIV-41','CIV-42','LIT-07','LIT-08'),
  '林缘、坡脚与湿岸':parts(series('TRE',[1,4],'A'),series('HER',[1,11],'A')),
  '灯桩独立灯笼': ['CMP-05'],
  '可见天际线': ['FAR-01','FAR-03'],
};

// 共用装配件由本项目直接构造，不占用验收票号。每行对应一个实际可追溯的几何根。
// 默认尺寸由已验表面、挡雨层及门前落脚点传入。简化几何使用同样的基点和外包。
export const construction={
  grade:{version:5,file:'fabric',sites:['楼面和断面/'],name:'世界铺石、地基共边、过阶露台压边与内外角',anchor:'承托顶面及相邻标高',fallback:'同边线实心断面和石面'},
  apron:{version:3,file:'fabric',sites:['路肩和岸坡'],name:'土坡、断岩和界外旧铺石',anchor:'未拼接的土层外沿',fallback:'顺接地层'},
  trestle:{version:7,file:'fabric',sites:['梁下支承','梯下支承'],name:'平台石券、收分挑石、转台柱脚拱和室外阶侧错缝砌墙',anchor:'平台底、踏面下缘和回转台四脚',fallback:'下层通行列保留空隙和原梯梁'},
  ridge:{version:4,file:'fabric',sites:['ridge/'],name:'独立岩床、断口石片、苔舌与脊顶',anchor:'野地留出的外坡与地基下缘',fallback:'无崖位只保留岸坡和天际线'},
  monument:{version:1,file:'fabric',sites:['monument/'],name:'溪谷风标塔',anchor:'已公开路标外侧的三格基座',fallback:'塔位缺失时保留原路标和操作面'},
  channel:{version:4,file:'waterfront',sites:['stream/'],name:'水道、冲积石滩、芦苇与弯岸',anchor:'水位、河床、岸上踏面和流向',fallback:'原水位的静水面与岸坎'},
  span:{version:3,file:'waterfront',sites:['bridge/'],name:'岸台、分带桥板、石券与铜包木扶栏',anchor:'桥板顶、可用墩位和两端接缝',fallback:'同长宽板梁与护边'},
  frontage:{version:7,file:'streets',sites:['house/'],name:'错缝墙脚、封拱和木板盲墙、花槽垂幔、双坡街屋和剖面梁',anchor:'世界墙基、门前外法线与净距',fallback:'同坡实墙封脊，邻段无门窗'},
  gate:{version:3,file:'streets',sites:['gate/'],name:'双墩城门、分砌券洞、车辙与护堤',anchor:'已知边界口、廊外净距和下一地块前沿',fallback:'收窄或偏心，净距不足时只接出城路'},
  jamb:{version:1,file:'streets',sites:['door/'],name:'加高门斗与双侧操作面',anchor:'门前、轴榫和把手',fallback:'原轴木扇和把手'},
  drainage:{version:3,file:'streets',sites:['eaves/','canopy/frame/','canopy/cloth/'],name:'市棚排架与张挂棚布、双撑挑檐、落管与沟口',anchor:'棚柱、檐线、门柱和排水点',fallback:'同长檐沟与弯管'},
  room:{version:7,file:'building',sites:['wall/','room/beam','room/shaft/','room/rug','room/grate'],name:'墙跨木画、挂织、绳架、绞轮、陶器、梁架、梯井、织毯和铁箅',anchor:'楼板外缘、井口、屋面和窗台',fallback:'留洞厚墙、门槛、压边与分面井壁'},
  vault:{version:1,file:'building',sites:['vault/window/'],name:'高厅束柱、拱肋和五联彩窗',anchor:'净高充足的上层外墙窗台',fallback:'有上盖或无完整墙段时用普通窗'},
  grove:{version:4,file:'fabric',sites:['rim/'],name:'水岸林、风折树和背坡林带',anchor:'外围土层与根颈',fallback:'分层根枝、草束与碎岩'},
  stall:{version:1,file:'streets',sites:['street/'],name:'街缘承台、棚檐与街具',anchor:'公开楼面及街边实沿',fallback:'同脚位灯座、路标、条凳或空展架'},
  skyline:{version:3,file:'fabric',sites:['horizon/'],name:'分层城基与林坡天际',anchor:'路外世界格和地基标高',fallback:'错落双坡、烟囱和分枝针林'},
  stake:{version:2,file:'fittings',sites:['stake/placed','stake/preview'],name:'三脚灯桩与定位牌',anchor:'底心、操作面和灯芯',fallback:'铜架、灯罩和提环'},
};

// 吸水与表面反光留作着色参数。不能据此改世界明暗、天气或通行。
export const finishResponse={
  stone:{roughness:.88,absorption:.34,reflection:.41,snow:.79},
  earth:{roughness:.97,absorption:.68,reflection:.14,snow:.72},
  wood:{roughness:.84,absorption:.46,reflection:.29,snow:.56},
  metal:{roughness:.32,absorption:.05,reflection:.78,snow:.25},
  cloth:{roughness:.96,absorption:.81,reflection:.06,snow:.56},
  tile:{roughness:.68,absorption:.24,reflection:.55,snow:.86},
  leaf:{roughness:.76,absorption:.26,reflection:.38,snow:.42},
  glass:{roughness:.13,absorption:0,reflection:.89,snow:0},
  water:{roughness:.19,absorption:0,reflection:.82,snow:0},
};

export function partCenter(deck,part) {
  return {x:deck.x-4.5+part.x+part.width/2,y:deck.y,z:deck.z-3.5+part.y+part.depth/2};
}

// 暗处不能借地表、灯具、窗或梯井的轮廓猜测完整布局。用现场允许的脚点取局部支承面。
export function touchSurfaces(space) {
  const faces=new Map();
  for (const link of space.links) for (const p of link.structure?.surfaces??[]) {
    if (p.part!=='rung' && p.part!=='tread') continue;
    // 宽梯中线不在加宽踏面的中心。摸黑时仅公布当前足点附近的窄带。
    const foot=link.broad && link.structure.steps.find(t=>t.p.y===p.y &&
      Math.abs(t.p.x-p.x)<=p.width/2 && Math.abs(t.p.z-p.z)<=p.depth/2)?.p;
    faces.set(foot?[foot.x,foot.y,foot.z].join(','):[p.x,p.y,p.z].join(','),foot?
      {...p,width:Math.min(p.width,.78),depth:Math.min(p.depth,.78)}:p);
  }
  const adjacent=new Set(space.adjacent.map(p=>p.key));
  return space.tiles.map(p=>{
    const face=faces.get(p.key);
    const known=p.key!==space.foot.key && !adjacent.has(p.key);
    return {...p,width:face?.width??.78,depth:face?.depth??.78,part:face?.part,known};
  });
}

// 只有服务端登记的城市目录可作为模块来源。生成聚落和增建街屋不探测磁盘。
let directory;
const cityModules=new Map();
async function readCityData(url) {
  const card=globalThis.__soulMap;
  if(card) return url==='/api/cities'?card.request({op:'cities'}):card.hooks(url);
  const response=await fetch(url,{credentials:'same-origin'});
  if(!response.ok) throw Error('城市清单读取失败 '+response.status);
  return response.json();
}
export function cityDirectory() {
  return directory??=readCityData('/api/cities').then(data=>{
    if(!Array.isArray(data.cities)) throw Error('城市目录格式有误');
    return data;
  }).catch(e=>{directory=null;throw e;});
}
export async function loadCity(scene) {
  if(!scene || scene.generated || scene.cityId.startsWith('gen.')) return null;
  const {cities}=await cityDirectory();
  const row=cities.find(c=>c.id===scene.cityId);
  if(!row?.module) return null;
  if(cityModules.has(row.id)) return cityModules.get(row.id);
  const task=(async()=>{
    const card=globalThis.__soulMap;
    const origin=card?.origin??location.origin;
    const path=value=>{
      const url=new URL(value,origin+'/scene-assets/');
      if(url.origin!==origin || !url.pathname.startsWith('/scene-assets/cities/')) throw Error('城市资源路径不符');
      return url.href;
    };
    const url=path(row.module),dataUrl=path(row.hooksUrl||new URL('hooks.json',url));
    const [mod,manifest]=await Promise.all([card?card.load(url):import(url),readCityData(dataUrl)]);
    if(mod.cityId!==row.id || typeof mod.buildHook!=='function') throw Error('城市模型编号不符');
    const records=manifest.hooks??manifest;
    const hooks=new Map((Array.isArray(records)?records:Object.values(records)).map(h=>[h.id,h]));
    if(!hooks.size) throw Error('未登记城市挂点');
    return {mod,hooks};
  })().catch(e=>{cityModules.delete(row.id);throw e;});
  cityModules.set(row.id,task);
  return task;
}
