import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {previewGuest} from '../src/guest-files.ts';
import {card} from '../src/world/card.ts';
import {WorldGame} from '../src/world/game.ts';
import {atlas,journal,landing,presentAt,projectCityScene,type Ledger} from '../src/world/cities/index.ts';
import {roomFoot,roomSlab} from '../src/world/interior.ts';
import {cityPath,localRoads,walkCity} from '../src/world/town.ts';
import {library} from '../src/world/library.ts';
import {s3Menu} from '../src/world/life-sim.ts';
import {hashText,makeSp,narrativeOf,renderSegments,spData,SP_SEGMENTS,STAT_LIMIT_BYTES,type LinkedStat} from '../src/world/narrative-sync.ts';
import {create,exportStatData,observe,resolve,worldActs} from '../src/world/simulation.ts';
import {attachRoom,firstSpace,position,roomAccess,spatial,walk} from '../src/world/space.ts';
import {localPoint,validSpace} from '../src/world/scene-space.ts';
import {reg,run,start} from './fixtures/v2-world.ts';
import {counter,lives,operate,place,refused,settled} from './fixtures/v2-life.ts';
import type {WorldOp} from '../src/world/contracts.ts';
import {conversation,journey,prose,solo} from './fixtures/world-journey.ts';
import {WorldGame as GeneratedGame} from './fixtures/generated.ts';

// 只替换聊天宿主、楼层读写与本地传输。取成卡的 DATA、解析器、精简引擎及完整 ingestMessage。
function receive(text:string,linked?:WorldGame,previous?:LinkedStat){
  const script=card.data.extensions.tavern_helper.scripts[0]!.content;
  const part=(from:string,to:string)=>{
    const i=script.indexOf(from),j=script.indexOf(to,i+from.length);
    assert.ok(i>=0&&j>i,from);
    return script.slice(i,j);
  };
  const code=[
    part('const DATA =','const doc ='),part('async function digest(','const save ='),
    part('const OPS_BLOCK=','function parseConfirm('),part('const mini=','let current=null'),
    part('async function ingestMessage(','async function onSwiped('),
    `const chatKey='隔离聊天',bound=chatKey,chat=()=>bound,channel=null,mark=()=>null;
    let mode=link?'linked':'tavern',stamp,stat;
    const history=()=>[{message_id:1,swipe_id:0,role:'assistant',swipes:[text]}];
    const baseFor=()=>({rev:previous?._rev??0,stat:previous??mini.blank()});
    const setMark=(_id,_swipe,data)=>{stamp=data;},writeStat=s=>{stat=s;};
    return ingestMessage(1).then(()=>({stat,stamp}));`
  ].join('\n');
  const send=linked?(_op:string,input:Record<string,unknown>)=>linked.syncNarrativeOps(input):null;
  return new Function('text','link','previous',code)(text,send,previous) as Promise<{
    stat:LinkedStat;stamp:{textHash:string;mode:string;rev:number}
  }>;
}

const begin={op:'begin',city:'blackwell',race:'race.human'};
const longText='每一扇窗都有一盏灯。'.repeat(1300)+'最后只剩下三盏。';
class LedgerGame extends WorldGame {
  lastReply(ref:typeof solo){
    const action=this.ledger.history(ref).at(-1)?.action;
    assert.ok(action?.type==='world_reply');
    return action;
  }
}

test('R9-3 纯酒馆在雾桥开局，进城后的实际提示分段可见全部七门课',async()=>{
  const {stat,stamp}=await receive(prose('一辆马车驶入桥市。',begin));
  assert.equal(stamp.mode,'tavern');
  assert.equal(stat.where.city,begin.city);
  const ids=[...reg.courses.values()].filter(c=>c.city===begin.city).map(c=>c.id).sort();
  assert.equal(ids.length,7);
  assert.deepEqual(stat._ids?.courses?.toSorted(),ids);
  const scene=renderSegments(stat,{mode:'tavern'}).find(s=>s.key==='scene');
  assert.ok(scene);
  for(const id of ids)assert.ok(scene.text.includes(id),id);
});

test('R7 军械铺的完整可购清单在 24 KiB 镜像内仍有名称，含动作摘要以外的弹药',()=>{
  const s=start('alden',{race:'race.dwarf'});
  run(s,{op:'move',to:'alden.b.gate_armory'});
  const acts=worldActs(s.v2,library),stat=exportStatData(s,library);
  const stock=acts.filter(a=>a.op?.op==='buy').map(a=>String(a.op!.item));
  assert.ok(stock.includes('wpn.double')&&stock.includes('amm.lead'));
  assert.ok(stock.length>(stat._acts??[]).filter(a=>a.op?.op==='buy').length);
  assert.ok(Buffer.byteLength(JSON.stringify(stat))<=STAT_LIMIT_BYTES);
  for(const id of stock){
    const def=reg.weapons.get(id)??reg.ammo.get(id)??reg.armor.get(id)??reg.items.get(id);
    assert.ok(def&&stat._ids?.goods?.includes(id),id);
    assert.equal(stat._names?.[id],def.name,id);
  }
});

test('R9-4 同一人先升后降，逐条按上界结算，不能合并或丢第二条',()=>{
  const s=start();
  run(s,{op:'npc',id:'new',name:'安迪',role:'摄影师',attitude:3});
  const who=Object.values(narrativeOf(s.v2).npcs).find(p=>p.name==='安迪')!.id;
  const ops=[1,-1].map(delta=>({op:'attitude',who,delta}));
  const result=resolve(s,{type:'world_reply',prose:'她先道谢，听到价钱又皱起了眉。',ops,found:true,issues:[],textHash:'a',opsHash:'b'},library);
  assert.ok(result.turn,result.reason);
  assert.deepEqual(s.v2.receipt?.verdicts.map(v=>[v.op,v.ok]),[['attitude',true],['attitude',true]]);
  assert.equal(narrativeOf(s.v2).npcs[who]!.attitude,2);
});

test('R9-6/8 独立入口完整保留三千字输入和超一万二千五百字正文，重读账本与页面相同',async t=>{
  const g=new LedgerGame(':memory:',{seed:'灯光'});
  t.after(()=>g.close());
  const words='雨'.repeat(2996)+'回到桥边';
  assert.equal(words.length,3000);
  assert.ok(longText.length>12500);
  const {prompt,page}=await conversation(g)(prose(longText,begin),words);
  assert.ok(prompt.includes(words));
  assert.equal(page.words,words);
  assert.equal(page.text,longText);
  assert.equal(g.open(solo).pages.at(-1)?.text,longText);
  assert.equal(g.lastReply(solo).prose,longText);
});

test('R9-8 长正文末尾的金额能触发纯酒馆核账，整楼哈希及连接 SQLite 后的正文均无截断',async t=>{
  const text=prose(longText,begin);
  const {stat,stamp}=await receive(text);
  assert.equal(stamp.mode,'tavern');
  assert.equal(stamp.textHash,hashText(text));
  assert.equal(stat._rev,1);
  assert.ok(stat.verdict.some(v=>!v.ok&&v.op==='note'&&v.why?.includes('钱款')));
  const g=new LedgerGame(':memory:',{seed:'桥下'});
  t.after(()=>g.close());
  const linked=await receive(text,g);
  assert.equal(linked.stamp.mode,'linked');
  const ref=g.rollbackToAnchor('隔离聊天',linked.stamp.rev);
  const action=g.lastReply(ref);
  assert.equal(action.prose,longText);
  assert.equal(action.textHash,stamp.textHash);
});

test('R9-7 五张来客卡同时随行，完整设定和长性格均进入提示',async t=>{
  const g=new GeneratedGame(':memory:',{seed:'五人同行'});
  t.after(()=>g.close());
  const {read,send}=journey(g);
  const profiles=['安妮','芙蕾','诺拉','梅尔','伊芙'].map(name=>({
    name,description:'雪'.repeat(1998)+name,personality:name+'喜欢看雨。'.repeat(180)
  }));
  for(const [i,data] of profiles.entries()){
    const file=Buffer.from(JSON.stringify({spec:'chara_card_v2',spec_version:'2.0',data})).toString('base64');
    const {source,profile}=previewGuest({file});
    const out=await g.handle({...solo,op:'guestSave',mode:'create',actionId:'visitor-'+i,
      expectedVersion:read().state.version,source,profile});
    assert.partialDeepStrictEqual(out,{result:{ok:true}});
    const guest=read().scene.party.find(p=>p.guest&&!p.joined)!;
    send({type:'choose',id:'people/join/'+guest.id});
  }
  assert.equal(read().scene.party.filter(p=>p.joined&&p.guest&&p.sight).length,5);
  const {prompt}=await conversation(g).inspect('大家都聊聊沿途的见闻吧。');
  for(const p of profiles){
    assert.equal(p.description.length,2000);
    assert.ok(prompt.includes(p.description)&&prompt.includes(p.personality),p.name);
  }
});

// 同景位移只交付新坐标和动画。已有待叙（例如刚跨过门）也不能被位移清空。
function silentWalk(s:ReturnType<typeof start>,point:{x:number;z:number;y?:number}){
  const before=exportStatData(s,library),at=projectCityScene(s.v2,reg)!.at;
  const result=resolve(s,{type:'world_op',op:{op:'city',action:'walk',...point}},library);
  assert.ok(result.turn,JSON.stringify([point,result.reason]));
  assert.equal(result.turn.text,'');
  assert.deepEqual(s.v2.receipt?.hooks,[]);
  const after=exportStatData(s,library),scene=projectCityScene(s.v2,reg)!;
  assert.equal(after._rev,before._rev+1);
  assert.deepEqual(after.hooks,before.hooks);
  assert.deepEqual(after._map,before._map);
  assert.deepEqual(scene.path[0],at);
  assert.deepEqual(scene.path.at(-1),scene.at);
  return scene;
}

test('G1 同景脚步静默，跨过东桥明暗界和折返各只记一次',()=>{
  const s=start('ashport');
  run(s,{op:'move',to:'ashport.d.east_bridge'});
  assert.equal(silentWalk(s,{x:0,z:0}).at.x,0);
  const n=exportStatData(s,library)._map?.length??0;
  run(s,{op:'city',action:'walk',x:1,z:0});
  assert.match(exportStatData(s,library)._map!.at(-1)!,/永夜/);
  assert.equal(s.v2.receipt?.hooks[0]?.must,true);
  silentWalk(s,{x:2,z:0});
  run(s,{op:'city',action:'walk',x:-1,z:0});
  assert.equal(exportStatData(s,library)._map?.length,n+2);
  assert.match(exportStatData(s,library)._map!.at(-1)!,/聚落一侧/);
});

test('G1 旧生成地图走到街口静默，跨街的 walk 仍保留换段回执',()=>{
  const s=create('潮汐台',library);
  const edge=observe(s,library).frame.edges.find(e=>e.kind==='street')!;
  const to=position(localPoint(s.map,s.at,edge.seam));
  const approach=resolve(s,{type:'walk',to},library).turn!;
  assert.equal(approach.text,'');
  assert.ok(approach.scenePath?.length);
  const step=observe(s,library).frame.edges.find(e=>e.id===edge.id)!.step!;
  const crossed=resolve(s,step,library).turn!;
  assert.equal(crossed.crossing?.exit,edge.id);
  assert.notEqual(crossed.text,'');
});

test('G1 酒馆普通步行只同步所选页修订和变量，保留正文、旧页和动作数',async()=>{
  const bridge=readFileSync(new URL('../st/bridge.js',import.meta.url),'utf8');
  const part=(from:string,to:string)=>{
    const i=bridge.indexOf(from),j=bridge.indexOf(to,i+from.length);
    assert.ok(i>=0&&j>i,from);
    return bridge.slice(i,j);
  };
  const row={message_id:1,role:'user',swipe_id:1,swipes:['旧页','〔地图〕推开门。'],
    swipes_data:[{soulWorld:{rev:2}},{soulWorld:{rev:3,source:'map',actions:1}}],swipes_info:[{},{}]};
  const stat={_rev:4,_schema:'soul.stat/1',_mode:'linked'};
  const send=new Function('row','info',[
    `const SCHEMA='soul.stat/1',requireChat=()=>{},history=()=>[row],messageAt=()=>row;
     const mark=item=>item.swipes_data[item.swipe_id].soulWorld;
     const setChatMessages=([update])=>Object.assign(row,update),writeStat=stat=>stat;`,
    part('async function setMark(','// ===== 当前聊天'),
    part('function anchorBefore(','async function checkout('),
    part('async function mapAction(','async function narrate('),
    'return mapAction(info);'
  ].join('\n'));
  const before=structuredClone(row);
  assert.deepEqual(await send(row,{text:'',silent:true,statData:stat,rev:4,baseRev:3}),stat);
  assert.deepEqual(row.swipes,before.swipes);
  assert.deepEqual(row.swipes_data[0],before.swipes_data[0]);
  assert.deepEqual(row.swipes_data[1],{stat_data:stat,soulWorld:{source:'map',rev:4,actions:1}});
});

test('G1 白帘静养院从门厅直上夹层，半梯折返仍逐级着地，红绒剧院可从夹层走到地库',()=>{
  const s=start('blackwell');
  run(s,{op:'move',to:'blackwell.b.sanatorium'});
  const room=projectCityScene(s.v2,reg)!.room!,stairs=room.stairs[0]!.path;
  const upper=room.zones.find(z=>z.front.y===3)!.front;
  assert.deepEqual(silentWalk(s,{x:6,z:2.97,y:.15}).at,stairs[1]);
  silentWalk(s,room.door);
  const climbed=silentWalk(s,upper);
  assert.equal(climbed.floor,1);
  assert.deepEqual(climbed.path.filter(p=>p.x===6&&p.z<=3&&p.z>=-3),stairs);
  const half=silentWalk(s,stairs[10]!);
  assert.deepEqual(half.at,stairs[10]);
  const back=silentWalk(s,room.door);
  assert.deepEqual(back.path.slice(0,11),stairs.slice(0,11).reverse());
  assert.deepEqual(silentWalk(s,{x:6,z:0}).at,stairs[10]);
  run(s,{op:'move',to:'blackwell.b.red_velvet_theater'});
  silentWalk(s,upper);
  const below=silentWalk(s,{x:0,y:-3,z:0});
  assert.equal(below.floor,-1);
  assert.equal(below.path.filter(p=>p.y%3!==0).length,38);
  assert.ok(below.path.every((p,i,a)=>!i||Math.abs(p.y-a[i-1]!.y)<=.151));
});

test('G1 宵见港町鸟居双段石阶含平台、回阶和逐步升降，跨桥走到街口再换区',()=>{
  const s=start('yoimi');
  const top=silentWalk(s,{x:0,z:-9,y:1.45});
  assert.equal(top.at.y,1.45);
  assert.ok(top.path.some(p=>p.y===.65));
  assert.ok(top.path.every((p,i,a)=>!i||Math.abs(p.y-a[i-1]!.y)<.28));
  assert.ok(silentWalk(s,{x:0,z:-10,y:top.at.y}).at.y<1.45);
  assert.equal(silentWalk(s,{x:0,z:-13}).at.y,0);
  const bridge=start('blackwell');
  run(bridge,{op:'move',to:'blackwell.d.span4_blackstone'});
  const road=projectCityScene(bridge.v2,reg)!.roads.find(r=>r.to==='blackwell.d.span3_whitecurtain')!;
  const halfway=road.path[Math.floor(road.path.length/2)]!;
  assert.deepEqual(silentWalk(bridge,halfway).at,halfway);
  run(bridge,{op:'city',action:'walk',...road.end});
  const next=projectCityScene(bridge.v2,reg)!;
  assert.equal(next.district,road.to);
  assert.equal(bridge.v2.receipt?.hooks[0]?.kind,'street');
  assert.ok(next.path.every((p,i,a)=>!i||Math.abs(p.y-a[i-1]!.y)<=.181));
  assert.deepEqual(next.path.at(-1),next.at);
});

test('G1 键盘沿用上一步高度，登梯、反向下楼和三跑折梯不在转台停死',()=>{
  const city=atlas(reg,'blackwell'),v=landing(city,null,'blackwell.b.sanatorium');
  walkCity(city,v,{x:6,y:0,z:3});
  for(const dir of [-1,1]){
    for(let i=0;i<8;i++){
      const before=v.at;
      walkCity(city,v,{...before,z:before.z+dir});
      assert.ok((v.at.z-before.z)*dir>0);
      assert.ok(v.path.every((p,n,a)=>!n||Math.abs(p.y-a[n-1]!.y)<=.151));
    }
    assert.equal(v.at.y,dir<0?3:0);
  }
  const mine=atlas(reg,'mornhall');
  const folded=mine.districts.flatMap(d=>localRoads(mine,d)).find(r=>r.folded)!;
  const visit=landing(mine,folded.from);
  visit.at=folded.start;
  const dx=Math.sign(folded.end.x-folded.start.x),dz=Math.sign(folded.end.z-folded.start.z);
  for(let n=0;n<folded.path.length&&visit.district===folded.from;n++){
    const at=visit.at;
    walkCity(mine,visit,{x:at.x+dx,y:at.y,z:at.z+dz});
    assert.ok(visit.path.length>1);
  }
  assert.equal(visit.district,folded.to);
  assert.equal(visit.at.y,0);
});

// 与预览镜头使用同一当地时刻，直接读取在场名单和房间承载面。
function crowdAt(id:string,hour:number,x:number,z:number){
  const city=atlas(reg,id.split('.')[0]!);
  const visit=id.includes('.b.')?landing(city,null,id):landing(city,id);
  visit.at={x,y:0,z};
  const state:Ledger={version:2,rev:0};
  journal(state,(1440+hour*60-city.clockOffsetMin)/30).visit=visit;
  return {city,visit,scene:projectCityScene(state,reg)!};
}

test('茶屋正午与早市、大锅食堂满座时，整格和加密位都在剖切墙内并让开门与操作面',()=>{
  for(const [id,hour,x,z,count] of [
    ['yoimi.b.tea_house',12,-2,0,1],['yoimi.b.tea_house',7,-2,0,9],
    ['kalmor.b.bigpot_canteen',6,0,2,16]
  ] as const){
    const {scene}=crowdAt(id,hour,x,z);
    const room=scene.room!,floor=room.surfaces[0]!;
    const points=scene.residents.map(p=>p.at);
    assert.equal(points.length,count,id);
    assert.equal(new Set(points.map(p=>position(p))).size,count,id);
    for(const p of points){
      assert.ok(roomSlab(room,p));
      assert.ok(p.z<floor.z1-.5&&p.z>floor.z0+.5&&p.x>floor.x0+.5&&p.x<floor.x1-.5);
      assert.ok(Math.abs(p.x-room.door.x)>1.5||p.z<room.door.z-1.5);
      for(const {front} of [...room.zones,...room.slots]){
        assert.ok(Math.hypot(p.x-front.x,p.z-front.z)>=.7);
      }
    }
  }
});

test('月之宿晚八点女侍站在低案以北的干板，前台和池北通道可走',()=>{
  const id='yoimi.b.ryokan_moon';
  const {city,visit,scene}=crowdAt(id,20,0,1);
  const maid=scene.residents.find(p=>p.name==='宫泽莲'&&p.role==='女侍');
  assert.deepEqual(maid?.at,{x:3,y:0,z:1});
  const room=scene.room!;
  for(const [x,z] of [[-4,3],[-6.67,2.65],[-7.51,2.16],[-1.65,3.38],[2.76,3.54],[4.01,3.27]] as const){
    assert.equal(roomSlab(room,{x,y:0,z}),false);
  }
  assert.throws(()=>cityPath(city,visit,{x:-4,y:0,z:3}),/没有可站立/);
  for(const z of [1,2])for(let x=-7;x<=0;x++)assert.ok(roomSlab(room,{x,y:0,z}));
  assert.deepEqual(cityPath(city,visit,{x:-4,y:0,z:1}).at(-1),room.zones[0]!.front);
  const other=crowdAt(id,20,3,1).scene.residents[0]!.at;
  assert.notDeepEqual(other,maid!.at);
  assert.ok(roomSlab(room,other,.5));
});

// 模型中石台、池石或浴槽的包围范围，按 x0、x1、z0、z1 排列。小屋已换算到 6 × 4。
const baths=[
  ['yoimi.b.ryokan_moon',-7.8,-1.1,2.1,7],
  ['yoimi.b.ryokan_cedar',-6.27,-1.73,2.5,5.72],
  ['yoimi.p.onsen_annex',.12,5.32,-.5,3.34],
  ['yoimi.p.machiya',1.34,4.1,.26,2.22],
  ['yoimi.b.public_sento',1.5,2.7,-.83,.64],
  ['yoimi.b.slope_bath_stall',1.5,2.7,-.83,.64]
] as const;

test('宵见各浴室池槽不可落脚，门口通往全部操作面、楼梯与地契槽前',()=>{
  const city=atlas(reg,'yoimi');
  for(const [id,x0,x1,z0,z1] of baths){
    const visit=landing(city,null,id),state:Ledger={version:2,rev:0};
    journal(state,0).visit=visit;
    const room=projectCityScene(state,reg)!.room!;
    assert.deepEqual(visit.at,room.door);
    for(const x of [x0,x1,Math.ceil(x0),Math.floor(x1)])for(const z of [z0,z1,Math.ceil(z0),Math.floor(z1)]){
      assert.equal(roomFoot(room,{x,y:0,z}),false,id);
    }
    for(let x=Math.ceil(x0);x<=x1;x++)for(let z=Math.ceil(z0);z<=z1;z++){
      assert.equal(roomSlab(room,{x,y:0,z}),false,id);
    }
    for(const {at} of room.slots){
      assert.ok(!room.solids.some(b=>at.y===b.y&&Math.abs(at.x-b.x)<b.halfX&&Math.abs(at.z-b.z)<b.halfZ),id);
    }
    for(const {front} of [...room.zones,...room.slots]){
      assert.deepEqual(cityPath(city,visit,front).at(-1),front,id);
    }
    for(const {path} of room.stairs){
      assert.deepEqual(cityPath(city,visit,path.at(-1)!).slice(-path.length),path,id);
    }
  }
});

test('宵见汤宿、町汤和住宅全天每半小时的居民与租客均避开水面及池沿',()=>{
  const city=atlas(reg,'yoimi');
  for(const [id,x0,x1,z0,z1] of baths){
    const state:Ledger={version:2,rev:0},day=journal(state,0);
    day.visit=landing(city,null,id);
    day.visit.at={x:0,y:0,z:1};
    if(id.includes('.p.')){
      const tenant={id:'npc.tenant',name:'租客',race:'race.human'};
      state.housing={homes:{[id]:{guests:[],visitors:[],slots:{},tenant}}};
    }
    const room=projectCityScene(state,reg)!.room!;
    let seen=0;
    for(day.tick=0;day.tick<48;day.tick++){
      const people=presentAt(city,reg,state);
      seen+=people.length;
      assert.equal(new Set(people.map(p=>position(p.at))).size,people.length,id);
      for(const {at:p} of people){
        assert.ok(roomSlab(room,p),id);
        assert.ok(p.x<x0-.46||p.x>x1+.46||p.z<z0-.31||p.z>z1+.31,id);
      }
    }
    assert.ok(seen>0,id);
  }
});

test('钟塔、白帘桥和窄桥的路人错开前后排，主轴和主角身前可通行',()=>{
  for(const [id,x,z,count] of [
    ['blackwell.d.clock_spire',-10,1,4],['blackwell.d.span3_whitecurtain',-11,-3,5],
    ['ashport.d.east_bridge',0,0,9]
  ] as const){
    const {scene,city,visit}=crowdAt(id,21,x,z);
    const points=scene.residents.map(p=>p.at);
    assert.equal(points.length,count,id);
    assert.ok(points.some(p=>p.z<0)&&points.some(p=>p.z>0));
    assert.deepEqual(crowdAt(id,21,x,z).scene.residents,scene.residents);
    for(const p of points){
      assert.ok(Math.abs(p.z)>2&&Math.abs(p.x)>2);
      assert.ok(Math.abs(p.x-x)>=1.5||p.z<z-1||p.z>z+3);
      assert.deepEqual(cityPath(city,visit,p).at(-1),p);
      assert.ok(points.every(q=>p===q||Math.hypot(p.x-q.x,p.z-q.z)>=2));
    }
  }
});

test('R9-9 从金叶咖啡馆登梯上夹层，交谈耗时、面包入包扣款，结算后仍在楼上',()=>{
  const s=start();
  run(s,{op:'move',to:'alden.b.goldleaf_cafe'});
  run(s,{op:'city',action:'stairs',floor:1});
  const floor=()=>projectCityScene(s.v2,reg)!.floor;
  assert.equal(floor(),1);
  run(s,{op:'npc',id:'new',name:'维拉',role:'侍应'});
  const who=Object.values(narrativeOf(s.v2).npcs).find(p=>p.name==='维拉')!.id;
  const tick=s.v2.tick;
  run(s,{op:'talk',who,topic:'今天的面包'});
  assert.equal(s.v2.tick,tick+1);
  assert.equal(floor(),1);
  const item='itm.bread',count=()=>s.v2.pack.items.find(i=>i.id===item)?.n??0;
  const n=count(),cash=s.v2.pack.zhan;
  run(s,{op:'buy',item,n:1});
  assert.equal(count(),n+1);
  assert.ok(s.v2.pack.zhan<cash);
  assert.equal(floor(),1);
});

test('R9-10 同楼逐间打通至十二间，每间净空、连通与原路返回都有效',()=>{
  let space=firstSpace('走廊','门厅','timber');
  const step=(id:string)=>{
    const exit=spatial(space,true).connections.find(c=>c.toDeck===id);
    assert.ok(exit,id);
    assert.ok(walk(space,exit.to,true));
    assert.equal(spatial(space,true).deck?.id,id);
  };
  for(let i=1;i<=11;i++){
    const id='room'+i,from=space.decks.at(-1)!.id;
    assert.ok(roomAccess(space,true).ways.includes('east'),from);
    const next=attachRoom(space,'长廊'+i,{id,from,style:'stone',name:'课室'+i,way:'east'},validSpace);
    assert.ok(next,id);
    space=next;
    step(id);
  }
  assert.equal(space.decks.length,12);
  for(const d of space.decks.slice(0,-1).reverse())step(d.id);
  assert.ok(validSpace(space));
});

test('R9-11 异地议价仍须先看房。同城公证所显示房号、报价，按菜单实际结算并可签约',()=>{
  const home='alden.p.bread_rowhouse',initial=lives();
  const bid={op:'home',action:'offer',home,amount:1};
  assert.match(refused(counter(initial,'notary'),bid),/先到现场看房/);
  const seen=operate(place(initial,home),{op:'home',action:'view',home,tenure:'buy'});
  const desk=counter(seen,'notary');
  assert.notEqual(desk.where.building,home);
  const option=s3Menu(desk,reg).find(m=>m.op.action==='offer'&&m.op.home===home);
  assert.ok(option&&option.label.includes('议价'));
  assert.deepEqual(option.op,{...bid,amount:seen.housing.offers[home]!.quote});
  const accepted=operate(desk,option.op);
  assert.equal(accepted.housing.offers[home]!.accepted,true);
  assert.ok(s3Menu(accepted,reg).some(m=>m.op.op==='buy_home'&&m.op.home===home));
});

// 使用正文入口保留当轮否决的回执，不能让地图快捷操作代为确认。
function replyOp(s:ReturnType<typeof start>,text:string,op:WorldOp){
  const result=resolve(s,{type:'world_reply',prose:text,ops:[op],found:true,issues:[],
    textHash:hashText(text),opsHash:hashText(JSON.stringify([op]))},library);
  assert.ok(result.turn,result.reason);
  const verdict=s.v2.receipt?.verdicts.find(v=>v.op===op.op);
  assert.ok(verdict,JSON.stringify(s.v2.receipt));
  return verdict;
}

const property='alden.p.bread_rowhouse';
const purchase={op:'buy_home',property,plan:'cash'};
const alden={...begin,city:'alden'};

test('R11 串联过户先议价，再发一张确认单，确认时按议定价扣款并登记产权',()=>{
  const s=start(),housing=()=>settled(s.v2).housing;
  s.v2.pack.zhan=500000;
  run(s,{op:'move',to:property});
  run(s,{op:'home',action:'view',home:property,tenure:'buy'});
  run(s,{op:'move',to:'alden.b.notary_house'});
  assert.equal(s.v2.where.building,'alden.b.notary_house');
  const cash=s.v2.pack.zhan;
  assert.equal(housing().offers[property]?.accepted,false);
  const denied=replyOp(s,'我请公证员办理过户。',purchase);
  assert.equal(denied.ok,false);
  assert.match(denied.why??'',/需先议定价格/);
  assert.deepEqual(exportStatData(s,library).pending,[]);
  assert.equal(housing().homes[property],undefined);
  assert.equal(s.v2.pack.zhan,cash);
  run(s,{op:'home',action:'offer',home:property,amount:housing().offers[property]!.quote});
  const offer=housing().offers[property]!;
  assert.ok(offer.accepted&&offer.quote>0);
  const accepted=replyOp(s,'屋主点了头，我重新递交契据。',purchase);
  assert.equal(accepted.ok,true,accepted.why);
  const pending=exportStatData(s,library).pending;
  assert.equal(pending.length,1);
  const id=pending[0]!.id;
  assert.match(id,/^cf\.\d+$/);
  assert.equal(pending[0]!.op.property,property);
  assert.equal(s.v2.pack.zhan,cash);
  assert.equal(housing().homes[property],undefined);
  const result=resolve(s,{type:'world_confirm',id,accept:true},library);
  assert.ok(result.turn,result.reason);
  assert.equal(s.v2.pack.zhan,cash-offer.quote);
  assert.equal(housing().homes[property]?.tenure,'buy');
  const stat=exportStatData(s,library);
  assert.equal(stat.assets.homes.find(h=>h.id===property)?.tenure,'buy');
  assert.deepEqual(stat.pending,[]);
});

test('R11 纯酒馆余额不足买房、在城内插灯均当轮否决，无待办也无扣款',async()=>{
  const initial=await receive(prose('抵达奥尔登。',alden));
  for(const [op,reason] of [[purchase,/封盏不足/],[{op:'plant'},/城外野地/]] as const){
    const {stat,stamp}=await receive(prose('抵达奥尔登后，我提出了请求。',alden,op));
    assert.equal(stamp.mode,'tavern');
    assert.equal(stat.where.city,alden.city);
    const verdict=stat.verdict.find(v=>v.op===op.op);
    assert.equal(verdict?.ok,false);
    assert.match(verdict?.why??'',reason);
    assert.deepEqual(stat.pending,[]);
    assert.deepEqual(stat.assets.homes,[]);
    assert.equal(stat.pack.zhan,initial.stat.pack.zhan);
  }
});

const baker={op:'npc',id:'new',name:'琳娜',role:'面包师',race:'人类'};
const porter={op:'npc',id:'new',name:'托林',role:'脚夫',race:'兽人'};
const bread={op:'buy',item:'面包',count:2};

test('R13 串联按中文登记人类、兽人，传闻保留自由来源并将现场人名转为编号',()=>{
  const s=start();
  for(const [op,race] of [[baker,'race.human'],[porter,'race.beastfolk']] as const){
    const verdict=replyOp(s,op.name+'走了过来。',op);
    assert.ok(verdict.ok,verdict.why);
    assert.equal(Object.values(narrativeOf(s.v2).npcs).find(p=>p.name===op.name)?.race,race);
  }
  const who=exportStatData(s,library).present.find(p=>p.name===porter.name);
  assert.ok(who);
  for(const [source,expected] of [['佐伯','佐伯'],[porter.name,who.id]] as const){
    const rumor={op:'rumor',about:'东岬巡夜人',source,text:source+'说巡夜人昨夜换了岗。'};
    const verdict=replyOp(s,rumor.text,rumor);
    assert.ok(verdict.ok,verdict.why);
    assert.partialDeepStrictEqual(narrativeOf(s.v2).rumors.at(-1),{
      text:rumor.text,about:rumor.about,source:expected
    });
  }
});

test('R13 串联金叶咖啡馆按面包和 count 结算，与编号和 n 的实际扣款、入包一致',()=>{
  const s=start();
  run(s,{op:'move',to:'alden.b.goldleaf_cafe'});
  const control=structuredClone(s),cash=s.v2.pack.zhan;
  const n=()=>s.v2.pack.items.find(i=>i.id==='itm.bread')?.n??0;
  const before=n();
  run(control,{op:'buy',item:'itm.bread',n:2});
  const verdict=replyOp(s,'我要两份面包。',bread);
  assert.ok(verdict.ok,verdict.why);
  assert.equal(n(),before+2);
  assert.ok(s.v2.pack.zhan<cash);
  assert.equal(s.v2.pack.zhan,control.v2.pack.zhan);
});

test('R13 串联现场两人重名时否决态度变更并提示改用编号，两人的账均不动',()=>{
  const s=start();
  for(const role of ['面包师','学徒'])run(s,{...baker,role,attitude:0});
  const people=exportStatData(s,library).present.filter(p=>p.name===baker.name);
  assert.equal(new Set(people.map(p=>p.id)).size,2);
  const verdict=replyOp(s,'琳娜笑了。',{op:'attitude',who:baker.name,delta:1});
  assert.equal(verdict.ok,false);
  assert.match(verdict.why??'',/重名.*编号/);
  for(const p of people)assert.equal(narrativeOf(s.v2).npcs[p.id]!.attitude,0);
});

test('R13 纯酒馆中文种族与面包 count 入账，和编号购买两份的账目一致',async()=>{
  const {stamp,stat}=await receive(prose('琳娜交给我两份面包。',alden,baker,porter,bread));
  assert.equal(stamp.mode,'tavern');
  assert.equal(stat.present.find(p=>p.name===baker.name)?.race,'race.human');
  assert.equal(stat.present.find(p=>p.name===porter.name)?.race,'race.beastfolk');
  assert.equal(stat.verdict.find(v=>v.op==='buy')?.ok,true);
  assert.equal(stat.pack.items.find(i=>i.id==='itm.bread')?.n,2);
  const initial=await receive(prose('抵达奥尔登。',alden));
  const control=await receive(prose('取走两份面包。',alden,{op:'buy',item:'itm.bread',n:2}));
  assert.ok(stat.pack.zhan<initial.stat.pack.zhan);
  assert.equal(stat.pack.zhan,control.stat.pack.zhan);
});

test('R13 纯酒馆现场两人重名时提示改用编号，不猜测态度变更对象',async()=>{
  const {stat}=await receive(prose('两位同名的面包师和学徒都在柜台旁。',alden,baker,
    {...baker,role:'学徒'},{op:'attitude',who:baker.name,delta:1}));
  const people=stat.present.filter(p=>p.name===baker.name);
  assert.equal(new Set(people.map(p=>p.id)).size,2);
  const verdict=stat.verdict.find(v=>v.op==='attitude');
  assert.equal(verdict?.ok,false);
  assert.match(verdict?.why??'',/重名.*编号/);
  assert.ok(people.every(p=>p.attitude===0));
});

const cast={op:'cast',spell:'spell.wall'};
const extinguish={op:'light',on:false};
const cross={op:'city',action:'cross',gate:'alden.gate.0'};

function checkDarkField(stat:LinkedStat,joined:boolean){
  assert.ok(stat.where.wild);
  assert.equal(stat.where.civic,false);
  assert.ok(['pitch','dark'].includes(stat.where.lit),stat.where.lit);
  assert.equal(stat.pack.lamp.lit,false);
  assert.equal(stat.party.length,joined?1:0);
  assert.equal(stat.where.observed,joined);
}

for(const change of ['leave','join'] as const){
  const leaving=change==='leave';
  const words=leaving?'托林走远后，我尝试折壁。':'托林加入队伍，我尝试折壁。';
  test('R14 串联野外熄灯，同轮 '+change+' 后按新观测状态施法并结算理智',()=>{
    const s=start();
    run(s,{op:'move',to:cross.gate});
    run(s,extinguish);
    run(s,porter);
    const who=exportStatData(s,library).present.find(p=>p.name===porter.name)!.id;
    if(leaving)run(s,{op:'join',who});
    const before=exportStatData(s,library);
    checkDarkField(before,leaving);
    assert.ok((leaving?before.party:before.present).some(p=>p.id===who));
    const sanity=s.v2.pc.sanity.cur,ops=[{op:change,who},cast];
    const result=resolve(s,{type:'world_reply',prose:words,ops,found:true,issues:[],
      textHash:hashText(words),opsHash:hashText(JSON.stringify(ops))},library);
    assert.ok(result.turn,result.reason);
    const rows=s.v2.receipt!.verdicts;
    assert.deepEqual(rows.map(v=>[v.op,v.ok]),[[change,true],['cast',leaving]],JSON.stringify(rows));
    assert.equal(s.v2.where.observed,!leaving);
    assert.deepEqual(s.v2.party.map(p=>p.id),leaving?[]:[who]);
    if(leaving)assert.ok(s.v2.pc.sanity.cur<sanity);
    else {
      assert.match(rows[1]!.why??'',/有人正在直视施法点/);
      assert.equal(s.v2.pc.sanity.cur,sanity);
    }
  });

  test('R14 纯酒馆野外熄灯，同轮 '+change+' 后按新观测状态施法并结算理智',async()=>{
    const field=await receive(prose('出了城门，熄灭提灯。',alden,cross,extinguish));
    checkDarkField(field.stat,false);
    const {stat:met}=await receive(prose('托林走过来。',porter),undefined,field.stat);
    assert.equal(met.present.length,1);
    const who=met.present[0]!.id;
    const before=leaving?(await receive(prose('托林与我同行。',{op:'join',who}),undefined,met)).stat:met;
    // 精简引擎也计入在场目击者。模拟尚未抬头的路人，入队时须按同行者重算。
    if(!leaving){
      before.present[0]!.talkable=false;
      before.where.observed=false;
    }
    checkDarkField(before,leaving);
    const sanity=before.pc.sanity.cur;
    const {stat,stamp}=await receive(prose(words,{op:change,who},cast),undefined,before);
    assert.equal(stamp.mode,'tavern');
    assert.deepEqual(stat.verdict.map(v=>[v.op,v.ok]),[[change,true],['cast',leaving]],JSON.stringify(stat.verdict));
    assert.equal(stat.where.observed,!leaving);
    assert.deepEqual(stat.party.map(p=>p.id),leaving?[]:[who]);
    if(leaving)assert.ok(stat.pc.sanity.cur<sanity);
    else {
      assert.match(stat.verdict[1]!.why??'',/有人看着.*观测/);
      assert.equal(stat.pc.sanity.cur,sanity);
    }
  });
}

test('R15 城内协议完整保留买租顺序、房产字段和赌局续局，预算裁剪不丢行',()=>{
  const stat=exportStatData(start(),library),env={mode:'linked'} as const;
  assert.equal(stat.where.civic,true);
  const protocol=renderSegments(stat,env).find(s=>s.key==='protocol')!;
  const source=SP_SEGMENTS.find(s=>s.key==='protocol')!;
  assert.equal(protocol.text,source.render(stat,makeSp(spData()),env));
  assert.match(protocol.text,/置业\/长租.*move.*view.*tenure:"buy"\|"rent".*offer.*公证所.*buy_home\/rent_home/);
  assert.ok(protocol.text.includes('home{property?,action?,tenure?}'));
  assert.match(protocol.text,/赌局.*续局.*hit\|stand/);
});

const flat='alden.p.brick_flat',flatName='红砖公寓';
for(const byZhan of [false,true]){
  test('R15 中文 property 买房看房后'+(byZhan?'按 zhan 换算厘':'省略 amount 按挂牌价')+'议定',()=>{
    const s=start(),offer=()=>settled(s.v2).housing.offers[flat]!;
    run(s,{op:'move',to:flat});
    const home={op:'home',property:flatName};
    const seen=replyOp(s,'我想买这套公寓。',{...home,action:'view',tenure:'buy'});
    assert.ok(seen.ok,seen.why);
    const listed=offer().quote;
    assert.ok(listed>100);
    assert.equal(offer().tenure,'buy');
    assert.equal(offer().accepted,false);
    const bid=replyOp(s,'我向房主出价。',{...home,action:'offer',...(byZhan?{zhan:(listed-1)/100}:{})});
    assert.ok(bid.ok,bid.why);
    assert.equal(offer().accepted,true);
    assert.equal(offer().quote,byZhan?listed-1:listed);
  });
}

test('R15 公证所未看房即提过户或出价，当轮指出房名和缺失步骤，不生成确认单',()=>{
  const s=start();
  s.v2.pack.zhan=500000;
  run(s,{op:'move',to:'alden.b.notary_house'});
  assert.equal(s.v2.where.building,'alden.b.notary_house');
  for(const op of [{op:'buy_home',property:flatName,plan:'cash'},{op:'home',action:'offer',property:flatName}]){
    const denied=replyOp(s,'我向公证员递交申请。',op);
    assert.equal(denied.ok,false);
    assert.match(denied.why??'',/红砖公寓.*view/);
    if(op.op==='buy_home')assert.match(denied.why??'',/view.*offer/);
    assert.deepEqual(exportStatData(s,library).pending,[]);
    assert.equal(settled(s.v2).housing.offers[flat],undefined);
    assert.equal(settled(s.v2).housing.homes[flat],undefined);
  }
});

for(const outside of [false,true]){
  test('R16 串联同轮'+(outside?'出城':'走进学院')+'再登记护卫，次轮在新现场可见并能同行',()=>{
    const s=start();
    if(outside){
      // 直接 move 到 gate 会自动出城，这里只走到门内街区。
      run(s,{op:'move',to:'alden.d.academy_close'});
      assert.equal(s.v2.where.district,'alden.d.academy_close');
    }
    assert.equal(s.v2.where.city,'alden');
    const words=outside?'我走出城门，遇见护卫科林。':'我走进学院，认识了护卫科林。';
    const move=outside?cross:{op:'move',to:'alden.b.solar_academy'};
    const ops=[move,{op:'npc',id:'new',name:'科林',role:'护卫',race:'人类'}];
    const result=resolve(s,{type:'world_reply',prose:words,ops,found:true,issues:[],
      textHash:hashText(words),opsHash:hashText(JSON.stringify(ops))},library);
    assert.ok(result.turn,result.reason);
    const rows=s.v2.receipt!.verdicts;
    assert.deepEqual(rows.map(v=>[v.op,v.ok]),[[move.op,true],['npc',true]],JSON.stringify(rows));
    const npc=Object.values(narrativeOf(s.v2).npcs).find(p=>p.name==='科林');
    assert.ok(npc);
    const stat=exportStatData(s,library);
    if(outside){
      assert.ok(stat.where.wild);
      assert.match(npc.place??'',/^field\..+/);
      assert.equal(npc.place,stat.where.tags.find(tag=>tag.startsWith('field.')));
    }else{
      assert.equal(stat.where.room,'alden.b.solar_academy.i.main');
      assert.equal(npc.place,stat.where.room);
    }
    assert.ok(stat.present.some(p=>p.id===npc.id&&p.name==='科林'));
    const joined=replyOp(s,'科林答应同行。',{op:'join',who:npc.id});
    assert.equal(joined.ok,true,joined.why);
    assert.ok(exportStatData(s,library).party.some(p=>p.id===npc.id));
  });
}

const shipTicket={op:'ticket',line:'line.ship.ashport_yoimi',action:'buy'};
const railTicket={op:'ticket',line:'line.greyrail.main',action:'buy'};
const ticketMoney=100000;

test('R17 串联宵见分署省略 to 买票，船票指向阿什港并按票价扣款',()=>{
  const s=start('yoimi');
  run(s,{op:'move',to:'yoimi.b.ocean_office'});
  assert.equal(s.v2.where.building,'yoimi.b.ocean_office');
  s.v2.pack.zhan=ticketMoney;
  const bought=replyOp(s,'我在分署买一张邮轮船票。',shipTicket);
  assert.equal(bought.ok,true,bought.why);
  const tickets=s.v2.transport?.tickets as {line:string,from:{place:string},to:{place:string},fare:number}[];
  assert.equal(tickets.length,1);
  const ticket=tickets[0]!;
  assert.equal(ticket.line,shipTicket.line);
  assert.equal(ticket.from.place,'yoimi');
  assert.equal(ticket.to.place,'ashport');
  assert.ok(ticket.fare>0);
  assert.equal(s.v2.pack.zhan,ticketMoney-ticket.fare);
});

test('R17 串联奥尔登灰轨多站省略 to 时明确否决，不出票不扣款',()=>{
  const s=start();
  run(s,{op:'move',to:'alden.b.rail_station'});
  assert.equal(s.v2.where.building,'alden.b.rail_station');
  s.v2.pack.zhan=ticketMoney;
  const denied=replyOp(s,'我想买张灰轨车票。',railTicket);
  assert.equal(denied.ok,false);
  assert.match(denied.why??'',/多个可达站点.*to/);
  assert.deepEqual(s.v2.transport?.tickets,[]);
  assert.equal(s.v2.pack.zhan,ticketMoney);
});

test('R17 城内协议区分跨城车船票和远洋赌局，预算裁剪后仍保留完整提示',()=>{
  const stat=exportStatData(start('yoimi'),library),env={mode:'linked'} as const;
  assert.equal(stat.where.civic,true);
  const protocol=renderSegments(stat,env).find(s=>s.key==='protocol')!;
  const source=SP_SEGMENTS.find(s=>s.key==='protocol')!;
  assert.equal(protocol.text,source.render(stat,makeSp(spData()),env));
  assert.ok(protocol.text.includes('跨城坐车船用 ticket{line,to?}（两端唯一可省to），voyage 为远洋赌局/航次。'));
});

for(const ship of [true,false]){
  test('R17 纯酒馆省略 to '+(ship?'从宵见乘船抵达阿什港':'奥尔登灰轨多站须指定终点，不扣款不换城'),async()=>{
    const city=ship?'yoimi':'alden';
    const {stat:before}=await receive(prose('在城里安顿下来。',{...begin,city}));
    assert.equal(before.where.city,city);
    before.pack.zhan=ticketMoney;
    const {stat,stamp}=await receive(prose('我买一张客票。',ship?shipTicket:railTicket),undefined,before);
    assert.equal(stamp.mode,'tavern');
    const verdict=stat.verdict.find(v=>v.op==='ticket');
    assert.ok(verdict);
    assert.equal(verdict.ok,ship,verdict.why);
    if(ship){
      assert.equal(stat.where.city,'ashport');
      assert.ok(stat.pack.zhan<ticketMoney);
    }else{
      assert.match(verdict.why??'',/多个可达站点.*to/);
      assert.equal(stat.where.city,'alden');
      assert.equal(stat.pack.zhan,ticketMoney);
    }
  });
}
