import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { library } from '../src/world/library.ts';
import { create, resolve, opBus, exportStatData } from '../src/world/simulation.ts';
import { worldRegistry } from '../src/world/components.ts';
import { depthModules, depthView, depthPreview, advanceDepth } from '../src/world/depth-bus.ts';
import { spawnDelves, delveModule } from '../src/world/delve.ts';
import { commissionsModule } from '../src/world/commissions.ts';
import { enterpriseModule } from '../src/world/enterprise.ts';
import { forgeModule, legacyGear } from '../src/world/forge.ts';
import type { WorldOp } from '../src/world/contracts.ts';

const r=worldRegistry();
function fixture(city='alden') {
  const s=create('gates',library);
  function act(op:WorldOp) {
    const result=resolve(s,{type:'world_op',op},library);
    if('reason' in result) assert.fail(JSON.stringify(op)+' '+result.reason);
    return s.v2.receipt!.hooks;
  }
  act({op:'begin',city,race:'race.human'});
  return {s,act};
}
test('X1 拒绝处标明 gate，预览给出数量或地点',()=>{
  const {s}=fixture();
  let calls=0,needs=0;
  for(const key of [...depthModules.map(m=>m.key),'depth-bus','factions','systems']) {
    const src=readFileSync('src/world/'+key+'.ts','utf8');
    const part=(start:string,end:string)=>{
      const from=src.indexOf(start),to=src.indexOf(end,from);
      assert.ok(from>=0&&to>from,key+' '+start);
      return src.slice(from,to);
    };
    const section=key==='factions'?part('function guildCommission(','function finishWork('):
      key==='systems'?part('function depthAction(','export type NativeRoute='):src;
    if(key==='factions') {
      assert.match(src,/requireFact\(rank>=0.*gate:G7/);
      assert.doesNotMatch(section,/requireFact\([^,]*(?:rank|rep|fame)/);
    }
    for(const [i,line] of section.split('\n').entries()) {
      if(/\brequireFact\(|return fail\(/.test(line)) assert.match(line,/gate:G[1-9]/,key+' '+line);
      if(key==='depth-bus'&&line.includes('needs.push')) {
        const id=/gate:\s*['"](G[1-9])/.exec(line)?.[1];
        assert.ok(id&&line.includes('// gate:'+id),line);
      }
      const call=/\bneed\(\s*(?:[tp]\s*,\s*)?['"](G[1-9])['"]/.exec(line);
      if(call) {
        calls++;
        assert.ok(line.includes('gate:'+call[1]),key+':'+(i+1)+' '+line);
        assert.match(line.split("//")[0]!.slice(line.indexOf(call[1]!)+2),/\d|前往|请到|暖房|所在|地点|场所|聚落|训练|战斗|设施|还差|[+]/);
      }
      if(/\b(?:ok\s*:\s*false|throw new Error)\b/.test(line)) assert.match(line,/gate:G[1-9]/);
    }
  }
  assert.ok(calls>80);
  for(const panel of Object.values(depthView(s.v2,r,s.seed).panels)) for(const entry of panel) {
    for(const n of entry.preview.needs) {
      needs++;
      assert.match(n.gate,/^G[1-9]$/);
      assert.match(n.what+' '+n.have+' '+n.want,/\d|城|厅|堂|场|店|坊|院|馆|所|前往|请到|设施|营火|白炉/);
      assert.ok(entry.detail.includes(n.what));
    }
  }
  assert.ok(needs>0);
});

function noKeys(source:string,entry:ReturnType<typeof depthPreview>,label='') {
  const {detail,preview:p}=entry;
  const text=[label,detail,...p.needs.flatMap(x=>[x.what,x.have,x.want]),...p.gain,p.next].join(' ');
  // 原始动作、费用字典与 gate 用于提交和核账，只检查会呈现给玩家的文本。
  assert.doesNotMatch(text,/\w+\.b\.|field\.cm\.|dlv\.|\b(?:arena|temple|notary|workshop|inn|sabre|cooking)\b|[a-z]/,source+' '+text);
}
test('X1 八城六面板全部按钮试算与实时预览显示中文',t=>{
  let count=0;
  const cities=[...r.cities.values()].filter(x=>!x.retired);
  assert.equal(cities.length,8);
  for(const city of cities) {
    const {s}=fixture(city.id);
    const {panels}=depthView(s.v2,r,s.seed);
    assert.equal(Object.keys(panels).length,6);
    for(const panel of Object.values(panels)) for(const entry of panel) {
      const live=depthPreview(s.v2,r,entry.op,s.seed);
      assert.deepEqual(live,{detail:entry.detail,preview:entry.preview});
      noKeys(city.id,live,entry.label);
      count++;
    }
  }
  t.diagnostic('八城共核验 '+count+' 个按钮');
  assert.ok(count>0);
});

test('X1 酒馆、招工板、秘境、产业与训练的地点、技能及拒绝提示可读',()=>{
  const {s}=fixture(),v=s.v2;
  v.where.building='alden.b.sheaf_tavern';
  const quote=(op:WorldOp)=>{
    const response=depthPreview(v,r,op,s.seed);
    noKeys(op.op,response);
    return response;
  };
  const train=quote({op:'train',skill:'sabre'});
  assert.match(train.detail,/军刀.*斗坑.*麦捆酒馆/);
  assert.equal(train.preview.needs[0]?.want,'斗坑');
  for(const skill of r.depth.skillGroups.keys()) {
    const {detail}=quote({op:'train',skill});
    assert.doesNotMatch(detail,/所选技能/);
  }
  assert.match(quote({op:'cook',recipe:'dish.soup'}).detail,/料理 基础熟练/);
  assert.match(quote({op:'arena',action:'enter',line:'solo'}).detail,/斗坑/);
  assert.match(quote({op:'penance'}).detail,/教堂或神殿/);
  assert.match(quote({op:'tax',city:'alden'}).detail,/奥尔登公证所/);
  assert.match(quote({op:'farm',action:'lease'}).detail,/租田/);
  assert.match(quote({op:'purge'}).detail,/白炉工坊/);
  v.gathering={fossils:[{id:'fossil.1',grade:1,darkAge:1}]};
  assert.match(quote({op:'revive',fossil:'fossil.1',as:'livestock'}).detail,/黑水解剖学院.*医馆或静养院/);
  const c=commissionsModule.empty();
  v.commissions=c;
  for(const [zone,expected] of [
    ['kalmor.b.steam_rest_inn','热泉歇脚旅舍'],['dlv.tooth.1','骨齿母脉·第 1 层'],
    ['field.cm.1klvyuj','城外荒野任务区'],['blackwell.b.anatomy_college','黑水解剖学院'],['alden','奥尔登']
  ] as const) {
    const id='cm.1klvyuj';
    c.offers[id]={id,org:'jobboard',city:'alden',family:'fam.cull',zone,d:3,title:'清剿',goal:1,pay:100,progress:0,due:v.tick+50};
    assert.ok(quote({op:'commission',action:'accept',id}).detail.includes('地点 '+expected));
  }
  v.pack.weapons.push({id:'wpn.sabre',loaded:0,damp:false,ammo:{}});
  v.where.tags.push('jobboard','tavern');
  const id='alden.p.dorm_bunk';
  v.housing={homes:{[id]:{id,mods:['mod.storefront','mod.furnace_small','mod.gallery','mod.pen'],storage:{'prod.shade':1}}}};
  for(const panel of Object.values(depthView(v,r,s.seed).panels)) for(const entry of panel)
    noKeys(entry.module,entry,entry.label);
  const refused=resolve(s,{type:'world_op',op:{op:'train',skill:'sabre'}},library);
  assert.ok('reason' in refused);
  assert.match(refused.reason,/军刀.*斗坑/);
  assert.doesNotMatch(refused.reason,/[a-z]/);
});

test('X1 敌对服务提示实际声望和升至首阶的差额',()=>{
  const {s}=fixture();
  s.v2.pc.rep['org.white_see']=-17;
  const result=resolve(s,{type:'world_op',op:{op:'guild',org:'org.white_see',action:'literacy'}},library);
  assert.ok('reason' in result);
  assert.match(result.reason,/声望过低.*当前声望 -17.*还差 17 声望/);
});

test('X1 秘境发现报道、通关提示与动态消息不露种子短码且兼容旧档',()=>{
  const {s}=fixture();
  const stat=exportStatData(s,library);
  const lines=stat._map??[];
  assert.ok(lines.some(line=>line.includes('发现')&&line.includes('暗龄')));
  for(const line of lines) assert.doesNotMatch(line,/·[a-z0-9]{1,3}(?=[，。；,\s]|通关|$)/);
  const d=delveModule.read(s.v2);
  const wandering=Object.values(d.sites).find(x=>!x.landmark)!;
  assert.ok(wandering);
  const ctx={seed:s.seed,tick:s.v2.tick,rev:s.v2.rev+1,confirmed:true};
  let v=delveModule.resolve(s.v2,r,{op:'delve',action:'enter',id:wandering.id},ctx).state;
  for(let f=1;f<wandering.floors;f++) v=delveModule.resolve(v,r,{op:'delve',action:'descend'},{...ctx,rev:ctx.rev+f}).state;
  const bossRoom=delveModule.read(v).active!.plan.rooms.find(x=>x.kind==='boss')!.id;
  const cleared=delveModule.observe!(v,r,[{k:'plant',actor:'pc',meta:{room:bossRoom,success:true}}],{...ctx,city:'alden',rev:ctx.rev+9});
  const clearNote=cleared.hooks.find(h=>h.text.includes('通关'));
  assert.ok(clearNote);
  assert.match(clearNote.text,/·第 \d+ 号通关/);
  assert.doesNotMatch(clearNote.text,/·[a-z0-9]{1,3}通关/);
  const legacy=structuredClone(s);
  const narrative=(legacy.v2.narrative??={mapQueue:[]}) as {mapQueue:{rev:number;tick:number;text:string}[]};
  narrative.mapQueue.push(
    {rev:1,tick:0,text:'麦田平原发现废城回廊·1bk，暗龄 1，共 3 层'},
    {rev:2,tick:1,text:'废城回廊·1bk通关，最深暗龄 1，名望 +5'},
  );
  const migrated=exportStatData(legacy,library)._map??[];
  assert.ok(migrated.includes('麦田平原发现废城回廊·第 1713 号，暗龄 1，共 3 层'));
  assert.ok(migrated.includes('废城回廊·第 1713 号通关，最深暗龄 1，名望 +5'));
});

test('X1 百单仅裁剪对话投影，原账本与面板均保留百单',t=>{
  const {s}=fixture();
  const c=commissionsModule.empty();
  for(let i=0;i<100;i++) {
    const id='cm.'+i;
    c.orders[id]={id,city:'alden',org:'jobboard',title:'工会合同 '+i,d:10,family:'fam.cull',pay:1000,
      goal:5,progress:0,due:300,acceptedAt:0};
  }
  s.v2.commissions=c;
  const copy=structuredClone(c.orders);
  const stat=exportStatData(s,library);
  const bytes=Buffer.byteLength(JSON.stringify(stat.depth));
  t.diagnostic('百单 depth 投影 '+bytes+' 字节，余量 '+(4096-bytes)+' 字节');
  assert.ok(bytes<=3600);
  assert.ok(Buffer.byteLength(JSON.stringify(stat))<=24576);
  const summary=stat.depth?.commissions;
  assert.ok(Array.isArray(summary)&&summary.length>0&&summary.length<100);
  assert.equal(depthView(s.v2,r,s.seed).panels.commissions!.filter(x=>x.op.action==='report').length,100);
  assert.deepEqual(commissionsModule.read(s.v2).orders,copy);
});

test('X2 零名望十张难度十委托、暗龄十、零级锻造烹调投掷、换专营即营业',()=>{
  const {s,act}=fixture();
  s.v2.pc.skills={};s.v2.pack.zhan=50000;
  const c=commissionsModule.empty();
  for(let i=0;i<10;i++) {
    const id='cm.'+i;
    c.offers[id]={id,org:'jobboard',family:'fam.cull',zone:'field',city:'alden',d:10,title:'清剿',
      pay:1000,goal:1,progress:0,due:1000};
  }
  s.v2.commissions=c;
  for(const id of Object.keys(c.offers)) act({op:'commission',action:'accept',id});
  assert.equal(Object.keys(commissionsModule.read(s.v2).orders).length,10);
  const d=delveModule.read(s.v2);
  const site=spawnDelves(s.v2,r,r.cities.get('alden')!.regionId??'region.alden',s.v2.tick,s.seed).find(x=>!x.landmark)!;
  d.sites[site.id]={...site,darkAge:10};s.v2.delve=d;
  act({op:'delve',action:'enter',id:site.id});
  assert.equal(delveModule.read(s.v2).active!.plan.darkAge,10);
  act({op:'delve',action:'leave'});
  s.v2.forge={gear:{blade:legacyGear({id:'wpn.sabre',uid:'blade'})}};
  s.v2.pack.items.push({id:'frag.joint.3',n:1},{id:'prod.fish',n:1},{id:'itm.water',n:1},{id:'vial.fire',q:2,n:1});
  s.v2.where.tags.push('workshop');
  act({op:'forge',action:'inscribe',uid:'blade',fragment:'frag.joint.3'});
  assert.equal(forgeModule.read(s.v2).gear.blade!.affixes.length,1);
  act({op:'cook',recipe:'dish.soup'});
  assert.ok(s.v2.pack.items.some(x=>x.id==='dish.soup'));
  act({op:'eat',item:'dish.soup'});
  assert.ok(!s.v2.pack.items.some(x=>x.id==='dish.soup'&&x.n));
  s.v2.where.tags.push('arena');
  act({op:'arena',action:'enter',line:'solo'});
  const foe=(s.v2.combat!.foes as {id:string}[])[0]!;
  act({op:'throw_vial',vial:'vial.fire',target:foe.id});
  assert.ok(!s.v2.pack.items.some(x=>x.id==='vial.fire'&&x.n));
  if(s.v2.combat?.active) act({op:'arena',action:'forfeit'});
  s.v2.where.building='home';
  s.v2.housing={homes:{home:{id:'home',mods:['mod.storefront'],storage:{'prod.shade':1}}}};
  const env={state:s,registry:r,seed:s.seed,rev:s.v2.rev,tick:s.v2.tick};
  for(const op of [{op:'shop',action:'specialize',specialty:'food'},{op:'shop',action:'specialize',specialty:'lamp'},
    {op:'shop',action:'stock',item:'prod.shade'}]) {
    const result=opBus(library).route(op)!.handler(env,op);
    assert.ok(result.ok,result.why);
  }
  advanceDepth({...env,tick:env.tick+48},[],0);
  assert.ok(enterpriseModule.read(s.v2).businesses.home!.customers>0);
});

test('X3 四个交付目录不含外部作品保留词，秘境使用本作命名',()=>{
  const terms='以太、白金币、小奖章、青铜币、奈菲亚、加洛克、收款机、记忆片、变忆结晶、神器、星光笔、进化导石、素材槌、鲁德斯、约恩、恶魔岬、波尔达姆、抗体'.split('、');
  const banned=new RegExp(terms.join('|'));
  const hits:string[]=[];
  for(const root of ['src','content','web','tavern']) {
    assert.ok(existsSync(root));
    for(const name of readdirSync(root,{recursive:true,encoding:'utf8'})) {
      if(!/\.(?:[cm]?[jt]sx?|json5?|html?|css|md|txt|ya?ml|svg|glsl|csv|xml)$/i.test(name)) continue;
      const path=join(root,name),body=readFileSync(path,'utf8');
      const match=body.match(banned);
      if (match) hits.push(path+' '+match[0]);
      if(/(?:delve|anomal(?:y|ies))\.(?:ts|json)$/.test(name)) assert.doesNotMatch(body,/觉醒|狂热/);
    }
  }
  assert.deepEqual(hits,[]);
});
