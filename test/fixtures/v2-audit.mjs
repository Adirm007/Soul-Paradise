// 在完整生产注册表上验证总纲第 4.4、4.5 和 5.2 至 5.7 节。仓库中保留的独立旧版试玩不计入数据量。
import assert from 'node:assert/strict';
import ts from 'typescript';
import {registerHooks} from 'node:module';
import {Vector3} from 'three';
import {districtGround} from '../../web/world/scene-assets/layout.js';
import {fingerprintDistrict,similarity} from '../../src/world/space3d/fingerprint.ts';
import {SCALE} from '../../src/world/space3d/scale.ts';
import {cityInterior} from '../../src/world/interior.ts';
import {readFileSync,readdirSync} from 'node:fs';
import {buildWorldRegistry} from '../../src/world/components.ts';
import {projectS1Inventory} from '../../src/world/library.ts';
import {tacticalRadius} from '../../src/world/combat.ts';
import {projectS2Inventory} from '../../src/world/newspaper.ts';
import {priceScale,defaultPriceIndices} from '../../src/world/economy.ts';
import {atlas,cityManifest,cityResidents,measuredDistrictMetrics,settlementData,validateAtlas} from '../../src/world/cities/index.ts';
import {blankStat,EXPRESSIONS,OP_SPECS,parseReply,SP_SEGMENTS} from '../../src/world/narrative-sync.ts';
import {card} from '../../st/legacy.mjs';
import {cardFile,bookFile,worldBook} from '../../src/world/card.ts';
import {staticFiles} from '../../src/world/server.ts';

const read=f=>readFileSync(new URL('../../'+f,import.meta.url),'utf8');
const reg=buildWorldRegistry(),v=k=>[...reg[k].values()].filter(x=>!x.retired);
const world=JSON.parse(read('content/world.json')),campaign=JSON.parse(read('content/campaign.json'));
const original=JSON.parse(read('tavern/world/夜历四百年-世界书.json')).entries;
const doc=read('docs/V2-系统深度与联动总纲.md');
const errors=[];
let predicates=0;
function check(label,value,detail) {
  predicates++;
  if(!value) errors.push(label+' '+JSON.stringify(detail??''));
}
const count=a=>new Set(a).size;
const each=(a,f)=>a.length>0&&a.every(f);
const unique=(a,select=x=>x.id)=>count(a.map(select))===a.length;
const inPrice=(price,key)=>Array.isArray(price)&&price.length===2&&price.every(x=>Number.isSafeInteger(x)&&x>=priceScale[key][0]&&x<=priceScale[key][1]);
const price=p=>Array.isArray(p)&&p.length===2&&p.every(n=>n>=0&&Number.isInteger(n))&&p[0]<=p[1];
const s1=projectS1Inventory(reg),s2=projectS2Inventory(reg);
console.log('S1',JSON.stringify(s1));
console.log('S2',JSON.stringify(s2));
check('原书完整',Object.keys(original).length===89&&reg.loreMap.length===89&&unique(reg.loreMap,x=>x.uid)&&
  reg.loreMap.every(x=>x.targets.length>0&&x.title===original[x.uid].comment&&campaign.history.find(h=>h.uid===x.uid)?.content===original[x.uid].content));
check('跨域目标',!s1.unresolved.length&&!s2.unresolvedBuildings.length&&s2.orgs.every(g=>!g.unresolved.length));
check('种族',s1.races.length===7&&s1.races.every(x=>x.mods>=4&&x.traits>=2&&x.social>=2));
const lines=reg.races.get('race.beastfolk').lineages;
check('兽人九支',lines.length===9&&lines.every(l=>Object.keys(l.mods).some(k=>lines.filter(x=>k in x.mods).length===1)));
const fire=v('weapons').filter(w=>w.firearm);
check('兵器、弹药与护具',s1.melee>=10&&s1.firearms>=7&&s1.ammunition>=6&&s1.armor>=10&&
  [...v('weapons'),...v('ammo'),...v('armor')].every(w=>price(w.price)&&Number.isFinite(w.noise)&&w.wound?.length));
check('火器装填、湿度与弹种',fire.every(({firearm:f})=>f.capacity>0&&f.reloadTicksPerRound>0&&
  f.misfire.base>0&&f.misfire.damp>0&&f.misfire.rain>=0&&each(f.ammo,id=>reg.ammo.has(id))));
check('黑暗观测魔法',s1.spells>=16&&s1.phenomena.length>=6&&s1.techniques===6&&s1.backfires>=8&&
  v('spells').every(s=>s.tiers.length===3&&s.tiers.every(t=>t.sanity>0)&&s.needs.unobserved&&['dark','pitch'].includes(s.needs.maxLight)&&
    s.civicMul>0&&s.civicMul<=.4&&each(s.backfire,id=>reg.backfires.has(id))));
check('九件经典遗物与小遗物',s1.relics===9&&unique(v('relics'),x=>x.mechanic)&&s1.rules>=12&&s1.costs>=12&&
  v('relics').every(r=>r.rule&&r.limit&&r.cost&&r.reset&&r.fakeChance>0&&inPrice(r.value,'relic')));
const battle=read('src/world/combat.ts').split('export function combatAction')[1].split('export function combatMenu')[0];
const moves=count([...battle.matchAll(/case '([^']+)'/g)].map(m=>m[1]));
check('战术格、动作与创伤',tacticalRadius>=4&&moves>=20&&s1.wounds>=9);
check('怪物、招牌动作、异常个体与画皮',s1.monsters===13&&s1.anomalies>=8&&s1.masks>=4&&
  v('monsters').every(m=>m.moves.length>=3&&m.signature&&m.moves.every(a=>a.effect&&a.tell))&&unique(v('monsters'),m=>m.signature));
check('夜王',s1.kings.length>=5&&s1.kings.every(k=>k.omens>=3&&k.persistent&&k.law&&!k.killable));
check('神术与印记',s2.deities.length===9&&s2.arts>=36&&s2.aliases>=20&&v('deities').every(d=>
  (d.id==='deity.reader'||d.imprint.length===5&&d.imprint.every(x=>x.mechanicId&&x.mechanic))&&
  ['pray','maintainPerDay','receive','art'].every(k=>Object.hasOwn(d.costs,k))&&d.arts.every(a=>a.effectId&&a.effect)));
check('调查链',s2.cities.length>=5&&s2.chains.length>=8&&s2.chains.every(c=>c.sites>=2)&&
  ['deity_identity','eternal_night_hypothesis'].every(k=>s2.chains.filter(c=>c.kind===k).length>=4));
check('组织声望、订单与任务',s2.orgs.length===8&&s2.orgs.every(o=>o.ranks>=5&&o.jobs>=6&&o.stories>=2&&o.rivals>=1));
check('四网交通与市内线', ['rail','caravan','cable','ship','lift','tram'].every(k=>s2.routes.some(r=>r.kind===k))&&
  s2.routes.every(r=>r.stops>=2&&r.departures>=1&&(['lift','tram'].includes(r.kind)||inPrice(r.fare,'ticket'))));
check('日报版面',s2.press.length===8&&s2.press.every(p=>p.templates>=12));
check('危机阶段与真实后果',s2.crises.length===16&&v('crises').every(c=>c.stages.length>=4&&c.branches.length>=2&&
  c.branches.every(b=>b.effects.some(e=>/^(?:price|spawn|close|open|population|rep|hunt|income|reserve|casualty|access|reputation|route|ban|toll|loss):/.test(e)))));
const standard={meal:[120,150],bread:[3,8],delicacy:[300,5000],inn:[100,200],bunk:[40,70],sanatorium:[800,1500],
 lamp:[400,600],oil:[100,100],stake:[1500,3000],wage:[350,450],guard:[800,1500],steel:[2000,4500],fine:[6000,12000],
 lead:[25,40],shot:[150,250],ticket:[600,2500],post:[100,300],prosthetics:[4000,15000],course:[1500,12000],degree:[30000,150000],
 relic:[150000,800000],house1:[30000,90000],house2:[90000,200000],house3:[200000,450000],house4:[500000,900000],house5:[1200000,3000000],weekly2:[1000,2500],weekly3:[3000,6000]};
for(const [key,band] of Object.entries(standard)) check('4.4 标尺 '+key,JSON.stringify(priceScale[key])===JSON.stringify(band));
for(const [id,k] of Object.entries({'itm.hot_meal':'meal','itm.bread':'bread','itm.ale':'bread','itm.stake':'stake','itm.oil':'oil','lamp.brass':'lamp',
  'wpn.longsword':'steel','wpn.double':'steel','wpn.rifle':'fine','wpn.soul_revolver':'fine','amm.lead':'lead'}))
  check('物价 '+id,inPrice((reg.items.get(id)??reg.ammo.get(id)??reg.weapons.get(id))?.price,k));
check('汇率与指数',Object.keys(defaultPriceIndices).length>=8&&v('cities').every(c=>c.priceIndex>=.85&&c.priceIndex<=1.6&&c.localCurrency?.baseLiRate>0));
check('房产价格、维护、房租',reg.properties.size===34&&v('properties').every(p=>
  (p.price||p.rent)&&(!p.price||inPrice(p.price,'house'+p.tier))&&(!p.rent||inPrice(p.rent.li,p.tier===1?'bunk':p.tier>=4?'seasonal':'weekly'+p.tier))&&
  p.maintenancePerSeason>=0&&p.taxPerSeason>=0&&p.rooms.length));
check('装修',reg.homeMods.size>=21&&v('homeMods').every(m=>m.id.startsWith('mod.')&&Object.keys(m.effect).length)&&unique(v('homeMods'),m=>JSON.stringify(m.effect)));
const schools=Object.groupBy(v('courses'),c=>c.school), exams=count(v('courses').map(c=>c.exam.kind)),
  grants=count(v('courses').flatMap(c=>c.grants.flatMap(g=>Object.entries(g).map(([k,val])=>k+':'+(Array.isArray(val)?val[0]:val)))));
const syllabi={solar_academy:'识字 历法 神学 医护 古文',navigation_school:'航海 测深 船炮 海图',furnace_school:'白炉 铜管热网 雪地',
 guild_academy:'封盏 枪管 义肢 魂偶',herbal_academy:'药草 调香 辨毒 弓弩 追踪',anatomy_college:'缝合 精神医学 神秘学 契约',
 deep_school:'地质 爆破 掘进机 导航',exorcist_dojo:'竹钢 除厄术 怪谈 避忌'};
for(const [suffix,keywords] of Object.entries(syllabi)){
 const courses=Object.entries(schools).find(([id])=>id.endsWith('.'+suffix))?.[1]??[];
 check('主校 '+suffix,courses.length>=6&&keywords.split(' ').every(w=>courses.some(c=>c.name.includes(w))));
}
check('课程、考试与解锁',reg.courses.size>=48&&Object.keys(schools).length>=11&&exams>=4&&grants>=30&&v('courses').every(c=>
  inPrice([c.fee,c.fee],'course')&&c.lesson&&c.sessions>0&&c.sessionTicks>0&&Array.isArray(c.prereq)&&c.exam.pass>0&&c.grants.length));
const kinds=new Set(v('casinoGames').map(g=>g.kind));
check('赌场玩法、赔率和查弊',kinds.size>=11&&kinds.has('voyage')&&v('casinoGames').every(g=>g.minBet>0&&g.maxBet>=g.minBet&&g.rules&&g.houseEdge>0&&g.cheat.detect>0&&g.cheat.penalty));
const required=[...doc.match(/export type FacilityKind=([^;]+);/)[1].matchAll(/'(\w+)'/g)].map(m=>m[1]);
for(const k of required) check('服务 '+k,v('facilities').some(f=>f.kind===k&&f.handlerId&&f.description&&price(f.price)));
check('职业和晋升',reg.jobs.size>=30&&v('jobs').every(j=>j.shiftTicks>0&&price(j.wage)&&(j.id==='job.penance'?Array.isArray(j.ranks):j.ranks.length>1))&&
  ['猎魂手','探路人','信使','打捞工'].every(n=>v('jobs').some(j=>j.name.includes(n)&&inPrice(j.wage,'guard'))));
console.log('S3',JSON.stringify({homes:reg.properties.size,mods:reg.homeMods.size,courses:reg.courses.size,schools:Object.keys(schools).length,exams,grants,
 games:reg.casinoGames.size,kinds:[...kinds],facilities:reg.facilities.size,facilityKinds:count(v('facilities').map(f=>f.kind)),required:required.length,jobs:reg.jobs.size}));

const blueprints=doc.split('### 4.5 ')[1].split('### 4.6 ')[0];
const requiredRows=blueprints.split('\n').filter(r=>r.startsWith('| \x60')).map(r=>r.split('|').slice(1).map(x=>x.trim().replace(/[\x60*]/g,'')));
const plan=new Map(v('cities').flatMap(c=>[...c.districts,...c.buildings,...c.properties].map(x=>[x.id,x])));
check('4.5 表覆盖',requiredRows.length>=369&&unique(requiredRows,r=>r[0]));
for(const [id,name,kind,district,inside] of requiredRows){
  const entity=plan.get(id);
  const canonical=name.replace(/（(?:子挂点 |只租|带工作间|非精灵|长租).*）$/u,'');
  check('4.5 '+id,entity?.name===canonical&&entity.model===true,[name,entity?.name]);
  if(id.includes('.b.')) {
    check('室内 '+id,entity?.interior===(inside==='★'?'full':inside),[inside,entity?.interior]);
    if(/^\w+$/.test(district))check('门址 '+id,entity?.district===id.split('.')[0]+'.d.'+district,[entity?.district,district]);
  }
  if(id.includes('.p.')) check('地契 '+id,entity?.rooms.length&&reg.properties.has(id)&&(!name.includes('只租')||!entity.price));
  if(id.includes('.d.')&&/^L-?\d+$/.test(kind))check('标高 '+id,entity?.level===Number(kind.slice(1)));
}
check('八国、八城、地区、八种货币',reg.nations.size>=8&&reg.cities.size>=8&&reg.regions.size>=8&&reg.currencies.size>=8&&cityManifest.cities.length===8);
// 复用渲染器的实际镜头。首视机位的四个角射线落在脚点标高平面，按透视梯形面积折算屏数。
const hook=registerHooks({resolve(spec,ctx,next){
  return spec.endsWith('/three.module.js')?{shortCircuit:true,url:import.meta.resolve('three')}:next(spec,ctx);
}});
const {hd2dCamera,frameCamera,streetShot}=await import('../../web/world/hd2d/camera.js');
hook.deregister();
const camera=hd2dCamera(),streets=[],cities=[],rooms=[],lodging=[];
function screenArea(layout){
  const {at:foot,angle}=layout.views[0],w=1366,h=840,lens=0,reduced=true;
  const ground=districtGround({districtLayout:layout,roads:[]});
  const shot=streetShot({},ground,foot,{w,h,angle,lens,reduced,ms:0});
  frameCamera(camera,{mode:'street',w,h,lens,reduced,angle,aim:new Vector3(shot.x,shot.y,shot.z),pitch:shot.pitch,halfH:shot.halfH});
  const corners=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([x,y])=>{
    const dir=new Vector3(x,y,0).unproject(camera).sub(camera.position);
    return dir.multiplyScalar((foot.y-camera.position.y)/dir.y).add(camera.position);
  });
  return Math.abs(corners.reduce((s,p,i)=>s+p.x*corners[(i+1)%4].z-p.z*corners[(i+1)%4].x,0))/2;
}
const levels={alden:1,ashport:3,velk:6,kalmor:3,sylvane:5,blackwell:9,mornhall:14,yoimi:5};
const sum={districts:0,buildings:0,full:0,shell:0,homes:0,npc:0,screens:0,rules:0};
const ruleIds=new Set(),cityTerrains=new Set(),cityPavings=new Set(),allLayouts=new Set();
for(const {id} of cityManifest.cities){
  const c=atlas(reg,id),pop=cityResidents(c,reg);
  validateAtlas(c);
  cities.push(c.compiledV4.fingerprint);
  for(const place of [...c.buildings,...c.properties].filter(p=>p.rooms?.length)){
    const room=cityInterior(place);
    rooms.push(room.planV4.fingerprint);
    if(place.kind==='lodging')lodging.push(room.planV4.archetype);
  }
  cityTerrains.add(c.terrainProfile);cityPavings.add(c.pavingStyle);
  const dMetrics=c.districts.map(d=>{
    if(d.streetLayout)allLayouts.add(d.streetLayout);
    const m=measuredDistrictMetrics(c,d),layout=c.compiledV4.districts[d.id].layout;
    const fp=fingerprintDistrict(layout),view=layout.views[0];
    streets.push({id:d.id,fp,view});
    const screen=screenArea(layout);
    check('街区可达面与标高 '+d.id,m.walkableArea>0&&screen>0&&Number.isFinite(screen)&&layout.bands.length>=3&&
      d.width<=SCALE.maxDistrictSpan&&d.depth<=SCALE.maxDistrictSpan&&m.maxEmptyGap<=SCALE.maxBlankRun+1e-6,m);
    return {...m,measuredScreens:m.walkableArea/screen};
  });
  const totalScreens=dMetrics.reduce((n,m)=>n+m.measuredScreens,0);
  const minScreens=Math.min(...dMetrics.map(m=>m.measuredScreens));
  const minBuilt=Math.min(...dMetrics.map(m=>m.builtRatio));
  const maxGap=Math.max(...dMetrics.map(m=>m.maxEmptyGap));
  const minEnterable=Math.min(...dMetrics.map(m=>m.enterableCount));
  const metrics={districts:c.districts.length,buildings:c.buildings.length,full:c.buildings.filter(b=>b.interior==='full').length,
    shell:c.buildings.filter(b=>b.interior==='shell').length,homes:c.properties.length,npc:pop.length,
    screens:Number(totalScreens.toFixed(2)),minScreens:Number(minScreens.toFixed(2)),
    minBuiltRatio:Number(minBuilt.toFixed(3)),maxEmptyGap:Number(maxGap.toFixed(1)),minEnterable,rules:c.cityRules.length};
  console.log('S4',id,JSON.stringify(metrics));
  for(const k of Object.keys(sum)) sum[k]+=metrics[k];
  check(id+' 规模与实测面积',metrics.districts>=12&&metrics.districts<=18&&metrics.buildings>=25&&metrics.full>=12&&metrics.full+metrics.homes>=16&&
    totalScreens>0&&minScreens>0&&c.districts.every(d=>d.width>0&&d.depth>0&&d.center&&d.adj.length),metrics);
  check(id+' 密度与沿街建筑',minEnterable>=2&&minBuilt>0&&maxGap<=SCALE.maxBlankRun+1e-6,metrics);
  check(id+' 高差',c.levels>=levels[id]&&Math.max(...c.districts.map(d=>d.level))-Math.min(...c.districts.map(d=>d.level))+1>=levels[id]);
  check(id+' 居民',metrics.npc>=80&&unique(pop)&&unique(pop,x=>x.name)&&pop.every(n=>n.art&&reg.races.has(n.race)&&
    ['工作','吃饭','睡觉','礼拜'].every(label=>n.schedule.some(p=>p.task===label))));
  check(id+' 城界',c.gates.some(g=>g.to==='wild'&&plan.has(g.district)));
  check(id+' 独有规则',metrics.rules>=3&&c.cityRules.every(r=>r.trigger&&r.kind&&r.effect&&!ruleIds.has(r.id)));
  for(const r of c.cityRules) ruleIds.add(r.id);
}
check('八城地势与铺装非同构',cityTerrains.size===8&&cityPavings.size===8&&allLayouts.size>=40,
  {terrains:[...cityTerrains],pavings:[...cityPavings],layouts:allLayouts.size});
check('大图拓扑',new Set(cities).size===8);
check('内景与旅舍',rooms.length===378&&new Set(rooms).size===378&&lodging.length===15&&new Set(lodging).size===15,lodging);
for(const [label,key] of Object.entries({
  街段:s=>s.fp.macroHash,转角:s=>JSON.stringify(s.fp.turning),动作:s=>s.fp.routeSentence,
  首视机位:s=>JSON.stringify([s.view.at.x,s.view.at.y,s.view.at.z,s.view.angle]),首视描述:s=>s.view.note
}))check('121 区'+label,streets.length===121&&unique(streets,key));
let closest={score:-Infinity},pairs=0;
for(const [i,a] of streets.entries())for(const b of streets.slice(0,i)){
  const score=similarity(a.fp,b.fp);
  pairs++;
  if(score>closest.score)closest={a:a.id,b:b.id,score};
  check('街段余弦相似度',score<.92,[a.id,b.id,score]);
}
console.log('三尺度静态审计',JSON.stringify({cities:cities.length,streets:streets.length,pairs,closest,rooms:rooms.length,lodging:lodging.length}));
const generated={scales:settlementData.scales.length,cultures:settlementData.cultures.length,prototypes:settlementData.prototypes.length,
  crises:settlementData.crises.length,streets:count(settlementData.cultures.flatMap(c=>c.streetLayouts))};
check('中小聚落',generated.scales>=4&&generated.cultures>=8&&generated.prototypes>=40&&generated.crises>=20&&generated.streets>=5);
console.log('S4 合计',JSON.stringify(sum),'生成器',JSON.stringify(generated));
const story=read('src/world/story.ts'),link=read('src/world/narrative-sync.ts'),bridge=read('st/test/compat/bridge.js');
// 只检查分段和进城函数，避免把协议单轮操作数或逐楼变量的体积保护混进来。
function inspect(file,source,visit){
  const root=ts.createSourceFile(file,source,ts.ScriptTarget.Latest,true);
  function walk(node){visit(node,root);ts.forEachChild(node,walk);}
  walk(root);
}
function uncut(file,source,name){
  const cuts=[];
  let found=0;
  inspect(file,source,(node,root)=>{
    if(!(ts.isVariableDeclaration(node)||ts.isFunctionDeclaration(node))||node.name?.getText(root)!==name)return;
    found++;
    const body=node.getText(root);
    cuts.push(...body.match(/\.\s*slice\s*\(\s*0\s*,\s*[1-9][\d_]*\s*\)/g)??[]);
  });
  const ok=found===1&&!cuts.length;
  check('R9 注入分段无固定条数截断 '+name,ok,{found,cuts});
  return ok;
}
const society=JSON.parse(read('content/society.json')),life=JSON.parse(read('content/life.json'));
function tables(pack,data,counts,modules,extraNames=[]){
  const names=new Set(extraNames);
  for(const [key,n] of Object.entries(counts)){
    const rows=data[key];
    check('R6 '+pack+'.'+key,Array.isArray(rows)&&rows.length===n&&unique(rows)&&
      rows.every(r=>reg[key].has(r.id)),rows?.length);
    for(const row of rows)names.add(row.name??row.title);
  }
  const leaks=[];
  for(const file of modules){
    const path='src/world/'+file+'.ts';
    let imported=false;
    inspect(path,read(path),(node,root)=>{
      if(ts.isImportDeclaration(node)&&node.moduleSpecifier.text==='../../content/'+pack+'.json')imported=true;
      if(ts.isStringLiteralLike(node)&&names.has(node.text))leaks.push([file,root.getLineAndCharacterOfPosition(node.getStart(root)).line+1,node.text]);
    });
    check('R6 '+file+' 导入 '+pack,imported);
  }
  check('R6 '+pack+' 无静态实体名或版面模板回流',!leaks.length,leaks);
}
tables('society',society,{deities:9,secrets:8,orgs:8,lines:10,presses:8,crises:16},
  ['devotion','travel','factions','settlements','company','chronicle','newspaper'],
  [...society.deities.flatMap(d=>d.aliases.map(a=>a.name)),...society.presses.flatMap(p=>p.templates.map(t=>t.pattern))]);
tables('life',life,{currencies:8,properties:34,homeMods:21,courses:51,casinoGames:13,items:3,facilities:48,jobs:55},
  ['estate','academy','gambling','venues','economy','life-sim']);
for(const [data,keys] of [[society,'faith occupations serviceLabels serviceTargets serviceTicks transport newspaper council accounts legacy frontier'],
  [life,'pack priceScale defaultPriceIndices economy propertyTiers housing exams academy casino casinoRules trade venueRules employment needs sanityBands operations']]){
  for(const key of keys.split(' '))check('R6 配置 '+key,Object.keys(data[key]??{}).length>0);
}
console.log('R6 默认表与规则模块',JSON.stringify({society:society.id,life:life.pack.id,ok:!errors.some(e=>e.startsWith('R6'))}));
console.log('R9 注入分段无固定条数截断',JSON.stringify({SP_SEGMENTS:uncut('narrative-sync.ts',link,'SP_SEGMENTS'),
  enterCity:uncut('bridge.js',bridge,'enterCity')}));
const stat=blankStat();
check('变量结构',['_schema','_rev','_base','_mode','_engine','_anchor','time','where','pc','pack','assets','party','present','quests','world','hooks','verdict','pending'].every(k=>k in stat));
check('操作协议',OP_SPECS.length>=40&&unique(OP_SPECS,x=>x.op)&&count(OP_SPECS.map(o=>o.tier))===3);
check('分段模板',SP_SEGMENTS.length===8&&SP_SEGMENTS.filter(s=>s.budget>0).length===7&&
  worldBook.entries[90].content.includes("spType !== 'quiet'")&&link.includes('spLib.clip'));
check('随卡 89+8',Object.keys(worldBook.entries).length===97&&card.data.character_book.entries.length===97&&
  card.data.character_book.entries.filter(e=>e.comment.startsWith('SP·')).length===8);
for (const row of Object.values(original)) assert.deepEqual(worldBook.entries[row.uid],row);
assert.deepEqual(JSON.parse(read('st/test/compat/'+cardFile)),card);
assert.deepEqual(JSON.parse(read('st/test/compat/'+bookFile)),worldBook);
check('开局',v('cities').every(c=>card.data.first_mes.includes(c.name))&&card.data.first_mes.includes('自定义开局'));
const leakedInstr=/呈现|语感|篇章|本聚落|风格指令|写作指令|风物提示/u;
check('开场白无写作指令',!leakedInstr.test(card.data.first_mes)&&card.data.alternate_greetings.every(g=>!leakedInstr.test(g)));
const sample='“雨里连光都在发抖。”门旁的人数了十盏魂。';
const reply=parseReply(sample+'<world_ops>[{"op":"time","minutes":10}]</world_ops>');
const cleanup={
 K1:reply.prose.trim()===sample&&reply.ops[0]?.op==='time'&&!/只能回|只回一个 JSON/.test(story),
 K2:story.includes('text:prose')&&!/beats\.map/.test(story),
 K3:!/\b(?:function speech|corrected\s*\()/.test(story),
 K4:!/\boverheard\s*\(/.test(story)&&story.includes('h.perspective'),
 K5:EXPRESSIONS.length===8&&count(EXPRESSIONS)===8,
 K6:OP_SPECS.some(s=>s.op==='buy'&&s.tier===1)&&OP_SPECS.some(s=>s.op==='plant'&&s.tier===2),
 K7:!/\bwantsStake\s*\(/.test(story),
 K8:!/\brelevant\s*\(/.test(story),
 K9:!campaign.disciplines.some(d=>d.id==='halo')&&!JSON.stringify([world,campaign]).includes('悬灯术'),
 K10:campaign.faiths.length===9&&campaign.faiths.every(f=>reg.deities.has(f.id)),
 K11:world.regions.length>=8&&generated.cultures>=8,
 K12:world.unit==='厘'&&world.opening.dayCost===300&&world.supply.wage>=350,
 K13:campaign.workday.required!==6&&campaign.workday.start===0&&campaign.workday.end===24&&count(v('jobs').map(j=>j.shiftTicks))>=3,
 K14:!JSON.stringify([card,worldBook]).includes('丰饶纪')&&card.data.name.includes('夜历四百年')
};
for(const [k,ok] of Object.entries(cleanup))check(k,ok);
check('桥接协议',!/\bchat_history\s*[:=]\s*(?:\[\]|null|false)/.test(bridge)&&
 ['ingest','checkout','adopt','confirm','stat_data','swipes_data','world_ops'].every(w=>bridge.includes(w)));
console.log('L1',JSON.stringify({ops:OP_SPECS.length,segments:SP_SEGMENTS.length,expressions:EXPRESSIONS.length,cleanup}));
const files=new Set(staticFiles.filter(f=>f.startsWith('web/')));
for(const folder of ['src','content','tavern/world','web/world']){
  for(const file of readdirSync(new URL('../../'+folder+'/',import.meta.url),{recursive:true}))files.add(folder+'/'+file.replaceAll('\\','/'));
}
const matches=[];
let scanned=0;
for (const file of [...files].sort()) {
  if(!/\.(?:ts|js|mjs|html|css|json|txt)$/i.test(file))continue;
  scanned++;
  const data=read(file);
  for(const m of data.matchAll(/\b(?:TODO|TBD|placeholder|lorem|xxx)\b|待补|示例文本/giu))matches.push(file+':'+data.slice(0,m.index).split('\n').length+' '+m[0]);
  if(file!=='src/world/card.ts' && /悬灯术|(?<![\w.])disciplines\.halo/.test(data))errors.push('K9 '+file);
}
check('占位词',!matches.length,matches);
console.log('扫描源文件、内容、主卡、网页及所有运行时共享资源',scanned,'占位词命中',matches.length);
console.log('检查数',predicates,'问题数',errors.length);
if(errors.length){console.error(errors.join('\n'));process.exitCode=1;}
