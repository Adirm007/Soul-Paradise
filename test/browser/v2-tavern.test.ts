import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {test} from 'node:test';
import {tavern,answer} from '../fixtures/v2-tavern.ts';
import {validateStatData,type LinkedStat} from '../../src/world/narrative-sync.ts';

const arrival=answer('隔着铺石路，送报人把沾着浆糊的手藏进了围裙。你一抬头，楼群上方的光正往下落。',
  {op:'begin',city:'alden',race:'race.human',name:'梅拉'});
const move=answer('通往面包街的长巷里已经有了炭火的香气。',{op:'move',to:'alden.d.bread_street'});

test('纯酒馆冷开局 · 先离线记手记，再恢复本机，下一轮提示保留离线事迹',async t=>{
  const h=await tavern(t,{offline:true});
  const first=await h.say('我是人类梅拉，去奥尔登。',arrival);
  assert.equal(first._mode,'tavern');
  assert.equal(first.where.city,'alden');
  const note='左手信箱，只有最下层的铜锁能打开。';
  const second=await h.say('把信箱的位置写下来。',answer('邮差用一小块蜡在铜锁上做了记号。',
    {op:'note',text:note},{op:'time',minutes:30}));
  assert.ok(second._notes?.includes(note));
  assert.equal(h.requests.length,0);
  await h.page.evaluate(()=>{
    const f=(window as any).fixture;
    f.offline(false);f.fire('CHAT_CHANGED');
  });
  await h.wait(2);
  const end=await h.inSync();
  assert.equal(end.pc.name,first.pc.name);
  assert.equal(end.time.clock,second.time.clock);
  assert.deepEqual(end._notes,second._notes);
  await h.say('信箱在哪儿？',answer('邮差把手指移到最下面一排。“看，蜡还没干呢。”'));
  assert.ok(h.completions[0]!.segments.join('\n').includes('人类=race.human'));
  assert.ok(h.completions.at(-1)!.segments.join('\n').includes(note));
  assert.equal(h.model.prompts.length,3);
});

test('离线重开已联动聊天 · 当前模式、短时等待和高额赠礼确认均能接回原账本',async t=>{
  const h=await tavern(t,{wealth:100000});
  const base=await h.say('晨钟响时抵达奥尔登。',arrival);
  const who=base.present[0]!.id;
  const before=await h.read();
  await h.page.evaluate(()=>{
    const f=(window as any).fixture;
    f.offline(true);f.fire('CHAT_CHANGED');
  });
  const again=await h.wait(base._rev,before.writes,'');
  assert.equal(again.stat._mode,'tavern');
  assert.deepEqual(again.stat,{...base,_mode:'tavern'});
  assert.deepEqual((await h.row(base._anchor.messageId)).swipes_data[0]!.stat_data,base);
  const short=await h.say('留十分钟给我。',answer('钟楼上的分针走了一小段。',{op:'time',minutes:10},
    {op:'sell',item:base.pack.items[0]!.id,n:-5},{op:'work',job:'copy',shifts:-1},{op:'time',minutes:-10}));
  assert.deepEqual(short.verdict.map(v=>v.ok),[true,false,false,false]);
  assert.deepEqual(short.pack,base.pack);
  const minutes=(s:LinkedStat)=>Number(s.time.clock.slice(0,2))*60+Number(s.time.clock.slice(3));
  assert.equal(minutes(short),minutes(base)+10);
  const order=answer('他先展开一张空白的收条。',{op:'give',who,amount:6000,confirmed:true});
  for(const yes of [false,true]){
    const pending=await h.say('给他六十盏，先让我签字。',order);
    assert.ok(!Object.hasOwn(pending.pending[0]!.op,'confirmed'));
    assert.equal(pending.pack.zhan,base.pack.zhan);
    const end=await h.decide(yes,yes?'chat':'button');
    assert.equal(end.pack.zhan,base.pack.zhan-(yes?6000:0));
    assert.equal(end.time.clock,short.time.clock);
    assert.ok(end.hooks.some(x=>x.kind===(yes?'confirmed':'cancelled')));
  }
  assert.deepEqual((await h.point()).statData,base);
  await h.page.evaluate(()=>{
    const f=(window as any).fixture;
    f.offline(false);f.fire('CHAT_CHANGED');
  });
  await h.page.waitForFunction(()=>(window as any).fixture.scope.stat_data._mode==='linked');
  const end=await h.inSync();
  assert.equal(end.pack.zhan,base.pack.zhan-6000);
  assert.equal(end.time.clock,short.time.clock);
  assert.deepEqual(end.pending,[]);
  assert.equal(h.model.prompts.length,4);
});

test('纯酒馆降级对新增深度动作明确拒绝，保留余额与物品，不发起额外请求',async t=>{
  const h=await tavern(t,{offline:true});
  const base=await h.say('到奥尔登。',arrival);
  for(const ops of [
    ['train','absorb','feat','forge','salvage_gear','bless','cleanse','cook','brew','throw_vial','purge','choose_mark','shed_mark'],
    ['delve','deepen','set_trap','defuse','commission','arena','gather','revive','farm','ranch','shop','workshop','exhibit','tax','fine','penance'],
    ['avatar','retinue','strengthen','equip'],
  ]) {
    const stat=await h.say('查看可用服务。',answer('柜台暂时无人。',...ops.map(op=>({op}))));
    assert.deepEqual(stat.verdict.map(v=>v.op),ops);
    for(const verdict of stat.verdict) {
      assert.equal(verdict.ok,false);
      assert.match(verdict.why??'',/需连接本地服务/);
    }
    assert.deepEqual(stat.pack,base.pack);
    assert.equal(stat.pending.length,0);
  }
  assert.equal(h.requests.length,0);
});

test('纯酒馆观测术 · 不受伪造光照影响，不得调用悬灯，目击者在场时背身也不能施法',async t=>{
  const h=await tavern(t,{offline:true});
  const start=await h.say('进奥尔登。',arrival);
  const wall={op:'cast',spell:'spell.wall',tier:1,observed:false,lit:'pitch'};
  const bright=await h.say('站在广场上试试折壁。',answer('什么都没发生。',wall));
  assert.equal(bright.verdict[0]?.ok,false);
  assert.equal(bright.pc.sanity.cur,start.pc.sanity.cur);
  const dark=await h.say('从北门去野地。',answer('城门在身后合拢。',{op:'city',action:'cross',gate:'alden.gate.0'}));
  assert.equal(dark.where.zone,'wild');
  const alone=await h.say('没有目光，先试悬灯，再施展折壁。',answer('黑暗里传来一声脆响。',{...wall,spell:'spell.halo'},wall));
  assert.deepEqual(alone.verdict.map(v=>v.ok),[false,true]);
  assert.ok(alone.pc.sanity.cur<dark.pc.sanity.cur);
  assert.equal(alone.where.wild?.anchored,false);
  assert.equal(alone.pack.lamp.lit,false);
  const seen=await h.say('一个人走近施法点盯着我。我背过身再试。',answer('那双眼睛一直没有移开。',
    {op:'npc',id:'new',name:'提桶人',role:'守夜人'},{...wall,technique:'back'}));
  assert.deepEqual(seen.verdict.map(v=>v.ok),[true,false]);
  assert.equal(seen.pc.sanity.cur,alone.pc.sanity.cur);
  assert.ok(seen.where.observed);
  assert.equal(h.model.prompts.length,5);
});

test('#201 · 长手记跨过镜像预算时先收起离线不可用的菜单，重连后可再断线与续传',async t=>{
  const h=await tavern(t);
  await h.say('我是梅拉。',arrival);
  let base=await h.say('去圣座学院。',answer('门厅里铺了厚毡。',{op:'move',to:'alden.b.solar_academy'}));
  for(let i=0;i<2;i++){
    await h.page.evaluate(()=>(window as any).fixture.offline(true));
    const notes=Array.from({length:2},(_,j)=>'第'+(i*2+j+1)+'页。'+'铅字箱以末笔排架，书目寄到面包街。'.repeat(11));
    const current=await h.say('记下两页讲义。',answer('老师又翻开一页，笔尖沙沙响着。',...notes.map(text=>({op:'note',text}))));
    assert.equal(current._mode,'tavern');
    assert.equal(current._base,base._rev);
    assert.ok(validateStatData(current).ok,JSON.stringify([validateStatData(current),Buffer.byteLength(JSON.stringify(current))]));
    assert.deepEqual(current._notes!.slice(-2),notes);
    await h.page.evaluate(()=>{
      const f=(window as any).fixture;
      f.offline(false);f.fire('CHAT_CHANGED');
    });
    await h.wait(current._rev);
    base=await h.inSync();
    assert.deepEqual(base._notes,current._notes);
    assert.ok(base._acts?.some(a=>a.op?.op==='study'));
    assert.equal(base._notes?.length,(i+1)*2);
  }
  assert.equal(h.model.prompts.length,4);
});

for(const ipv6 of [false,true])test('实物主卡 · '+(ipv6?'[::1] 独立窗':'IPv4 助手内嵌地图')+' 票据配对、地图合并回写、原生和地图各一次生成',async t=>{
  const host=await tavern(t,{ipv6});
  const {map,read,wait,say,model}=host;
  const start=await say('我叫梅拉，在奥尔登醒来。',arrival);
  assert.equal(start.where.city,'alden');
  assert.equal(start.pc.name,'梅拉');
  await host.open();
  const count=(await read()).count;
  for(const [i,minutes] of [10,20].entries()){
    const before=await read();
    const form=map('#ledgerFold .wait-time');
    if(!await form.isVisible())await map('#ledgerFold summary').click();
    await form.locator('input').fill(String(minutes));
    await form.locator('button').click();
    const next=await wait(before.stat._rev+1);
    assert.equal(next.mark.source,'map');
    assert.equal(next.mark.baseRev,start._rev);
    assert.equal(next.mark.actions??1,i+1);
    assert.equal(next.mark.rev,next.stat._rev);
    assert.equal(next.count,count+1);
    assert.match(next.tail,/^〔地图〕/);
    if(i)assert.ok(next.tail.startsWith(before.tail+'；'));
    assert.deepEqual((await host.row(count)).swipes_data[0]!.stat_data,next.stat);
    await host.inSync();
  }
  assert.equal(model.prompts.length,1);
  const fromChat=await say('沿长巷走到面包街。',move);
  assert.equal(fromChat.where.district,'alden.d.bread_street');
  assert.match(await map('#site').innerText(),/面包街/);
  assert.equal(model.prompts.length,2);
  const text=answer('铺子半开着门，烤架上的一排面包被拨了个面。老板用手背碰了碰炉门，摇头道：“这一炉还早。”',
    {op:'time',minutes:10});
  const words='我等第一炉面包出炉。';
  host.provide(text);
  await map('#words').fill(words);
  await map('#send').click();
  const narrated=await wait(fromChat._rev+1);
  assert.equal(model.prompts.length,3);
  assert.equal(host.completions.at(-1)!.via,'地图叙述');
  assert.ok(narrated.tail.includes('第一炉')||narrated.tail.includes('烤架'));
  assert.ok(narrated.mark.pageId);
  assert.equal(narrated.mark.rev,narrated.stat._rev);
  assert.equal(narrated.stat.verdict.at(-1)?.op,'time');
  await host.inSync();
  await host.close();
  await host.open();
  assert.equal(model.prompts.length,3);
  await host.close();
});

test('原生楼层 · 新 swipe 先回父版，选页、润色、改账、删楼和撤掉地图动作逐次对照 SQLite 与地图',async t=>{
  const host=await tavern(t),{say,map,read,row,select,edit,remove,requests,model}=host;
  const base=await say('在奥尔登记下名字。',arrival);
  await host.open();
  const here=await map('#site').innerText();
  const first=await say('往面包街去。',move);
  const id=(await read()).count-1;
  assert.match(await map('#site').innerText(),/面包街/);
  assert.deepEqual(first._anchor,{messageId:id,swipeId:0});
  assert.equal((await select(id,1,base)).tail,'');
  assert.equal(await map('#site').innerText(),here);
  const lamp={op:'light',on:true};
  const other=await host.redraw(id,answer('她收回脚，拨亮了提灯。',lamp));
  assert.notEqual(other._rev,first._rev);
  assert.deepEqual(other._anchor,{messageId:id,swipeId:1});
  assert.equal(other.where.district,base.where.district);
  assert.equal(other.pack.lamp.lit,true);
  assert.equal((await select(id,0,first)).tail,move);
  assert.match(await map('#site').innerText(),/面包街/);
  const old=await select(id,1,other);
  assert.equal(await map('#site').innerText(),here);
  const calls=()=>requests.filter(r=>r.op==='ingest').length;
  assert.equal(calls(),3);
  const wording=answer('梅拉收回脚，把灯芯拨高了一线。',lamp);
  const revised=await edit(id,wording);
  assert.deepEqual(revised.stat,other);
  assert.equal(revised.mark.opsHash,old.mark.opsHash);
  assert.notEqual(revised.mark.textHash,old.mark.textHash);
  assert.equal(revised.mark.textHash,createHash('sha256').update(wording).digest('hex'));
  assert.equal(calls(),3);
  const gift={op:'give',who:base.present[0]!.id,amount:120};
  const changed=await edit(id,answer('她把钱数在送报人的手里。',gift));
  assert.notEqual(changed.mark.opsHash,old.mark.opsHash);
  assert.ok(changed.stat._rev>other._rev);
  assert.equal(changed.stat._base,base._rev);
  assert.equal(changed.stat.pack.zhan,base.pack.zhan-120);
  assert.equal(changed.stat.pack.lamp.lit,base.pack.lamp.lit);
  assert.deepEqual((await row(id)).swipes_data.map(d=>d.stat_data),[first,changed.stat]);
  await select(id,0,first);
  await select(id,1,changed.stat);
  assert.equal(calls(),4);
  assert.equal(model.prompts.length,3);
  await remove(base);
  await remove(base);
  const form=map('#ledgerFold .wait-time');
  if(!await form.isVisible())await map('#ledgerFold summary').click();
  await form.locator('input').fill('60');
  await form.locator('button').click();
  await host.page.waitForFunction(()=> (window as any).fixture.rows.at(-1).swipes_data[0].soulWorld?.source==='map');
  const after=await host.inSync();
  assert.notEqual(after.time.clock,base.time.clock);
  await remove(base);
  assert.equal(model.prompts.length,3);
  assert.ok(requests.filter(r=>r.op==='checkout').length>=9);
  await host.close();
});

test('Tier 2 · 助手状态栏与聊天确认句分别同意或拒绝，禁止模型代签与已决请求重放',async t=>{
  const h=await tavern(t,{wealth:100000});
  const start=await h.say('去城心找送报人。',arrival);
  const who=start.present[0]!.id;
  let before=start;
  for(const via of ['button','chat'] as const)for(const yes of [false,true]){
    const pending=await h.say('我想捐六十盏，先让我看看收据。',answer('对方把印泥推到柜台边，空着手等你的意思。',
      {op:'give',who,amount:6000,confirmed:true}));
    assert.equal(pending.pending.length,1,JSON.stringify(pending.verdict));
    assert.equal(pending.pack.zhan,before.pack.zhan);
    assert.equal(pending.pending[0]!.op.kind,'transfer');
    assert.ok(!Object.hasOwn(pending.pending[0]!.op,'confirmed'));
    const end=await h.decide(yes,via);
    assert.equal(end.pack.zhan,before.pack.zhan-(yes?6000:0));
    assert.equal(end._base,pending._rev);
    assert.ok(end.hooks.some(x=>x.kind===(yes?'confirmed':'cancelled')&&x.id==='h.'+pending.pending[0]!.id));
    if(!yes){
      assert.deepEqual(end.pack,pending.pack);
      assert.deepEqual(end.pc,pending.pc);
      assert.deepEqual(end.time,pending.time);
      assert.deepEqual(end.assets,pending.assets);
    }
    before=end;
  }
  assert.equal(h.requests.filter(r=>r.op==='confirm').length,4);
  assert.equal(h.model.prompts.length,5);
  assert.equal((await h.open()).pack.zhan,start.pack.zhan-12000);
  await h.close();
});

test('#201 · 断连期间多页重抽与连续长对话分批接回，各页按原父修订落账且无近似替代',async t=>{
  const h=await tavern(t),{say,read,row,page,model,requests,responses}=h;
  const linked=await say('早班报童已经来了吗？',arrival);
  const snapshots:LinkedStat[]=[];
  const keep=(s:LinkedStat)=>{
    assert.equal(s._mode,'tavern');
    const check=validateStatData(s);
    assert.ok(check.ok,JSON.stringify([check.errors,Buffer.byteLength(JSON.stringify(s))]));
    assert.ok(s.verdict.every(v=>v.ok),JSON.stringify(s.verdict));
    snapshots.push(s);
    return s;
  };
  await page.evaluate(()=>(window as any).fixture.offline(true));
  const base=keep(await say('我去长巷看看。',move));
  assert.equal(base.where.district,'alden.d.bread_street');
  assert.match(await page.locator('.soul-status summary').innerText(),/酒馆记账/);
  const question='给我来些吃的。';
  const first=keep(await say(question,answer('店员端来一盘浓汤。',{op:'eat',kind:'soup'})));
  const id=first._anchor.messageId;
  await h.select(id,1,base);
  const second=keep(await h.redraw(id,answer('店员递来尚且烫手的面包。',{op:'buy',item:'itm.bread',n:2})));
  await h.select(id,2,base);
  const third=keep(await h.redraw(id,answer('今天的炖锅还没开，店员让你过半个钟头再来。',{op:'time',minutes:30})));
  assert.equal(new Set([first,second,third].map(s=>s.pack.zhan)).size,3);
  assert.equal(first._rev,third._rev,'离线分支可拥有相同的临时编号');
  await h.select(id,0,first);
  await h.select(id,1,second);
  assert.equal(h.completions.at(-1)?.user,question);
  // 真实累积到一条连续的选中链本身就超过 256 KiB，不能靠不同 swipe 恰好分批过关。
  let size=0;
  for(let i=1;size<=256*1024;i++){
    assert.ok(i<=96);
    const snap=keep(await say('再等半小时，看第 '+i+' 趟邮车。',answer('车轮随钟声碾过石缝，车尾的布帘上写着“'+i+'”。',
      {op:'time',minutes:30})));
    size+=Buffer.byteLength(JSON.stringify(snap));
  }
  const old=await read();
  assert.deepEqual((await h.point()).statData,linked);
  assert.equal(requests.filter(r=>r.op==='ingest').length,1);
  const calls=model.prompts.length;
  assert.equal(calls,snapshots.length+1);
  await page.evaluate(()=>{
    const host=(window as any).fixture;
    host.offline(false);
    host.fire('CHAT_CHANGED');
  });
  try {
    await page.waitForFunction(n=>{
      const f=(window as any).fixture;
      return f.writes.length>n&&f.scope.stat_data._mode==='linked';
    },old.writes,{timeout:30000});
  } catch(error) {
    for(const res of responses.filter(r=>r.request().postDataJSON().op==='adopt')){
      console.log('adopt',res.status(),res.ok()?res.request().postDataJSON().anchors.length:await res.text());
    }
    throw error;
  }
  const elected=await h.inSync();
  assert.equal((await read()).count,old.count);
  assert.match(await page.locator('.soul-status summary').innerText(),/本机账本/);
  const sent=requests.filter(r=>r.op==='adopt');
  const returned=responses.filter(r=>r.request().postDataJSON().op==='adopt');
  assert.equal(sent.length,returned.length);
  assert.ok(sent.length>=5);
  assert.ok(sent.every(r=>r.bytes<=256*1024&&r.contentType.startsWith('text/plain')));
  const mapped=new Map<string,{rev:number;base:number}>();
  for(const [i,res] of returned.entries()){
    assert.equal(res.status(),200);
    const body=await res.json(),request=sent[i]!;
    assert.equal(body.anchors.length,request.anchors!.length);
    assert.equal(body.statData._mode,'linked');
    let parent=request.baseRev;
    for(const [j,anchor] of request.anchors!.entries()){
      const {messageId,swipeId,rev,approximate}=body.anchors[j];
      assert.notEqual(approximate,true);
      assert.deepEqual([messageId,swipeId],[anchor.messageId,anchor.swipeId]);
      assert.equal(anchor.statData._mode,'tavern');
      assert.equal(anchor.statData._rev,anchor.rev);
      assert.ok(rev>parent);
      mapped.set(messageId+'/'+swipeId,{rev,base:parent});
      parent=rev;
    }
    assert.equal(body.rev,parent);
  }
  assert.equal(mapped.size,snapshots.length);
  assert.equal(sent.flatMap(r=>r.anchors!).length,snapshots.length);
  assert.equal(new Set([...mapped.values()].map(x=>x.rev)).size,snapshots.length);
  console.log('ADOPT '+JSON.stringify({pages:snapshots.length,bytes:sent.map(r=>r.bytes),
    anchors:sent.map(r=>r.anchors!.length),head:elected._rev,model:calls}));
  const track=(s:LinkedStat)=>[s.time.clock,s.time.day,s.where.city,s.where.district,s.pack.zhan,s.pack.items,s.pc.hunger];
  let parent=linked._rev;
  assert.deepEqual(track(elected),track(old.stat));
  for(const snapshot of snapshots){
    const {messageId,swipeId}=snapshot._anchor;
    const {rev,base}=mapped.get(messageId+'/'+swipeId)!;
    const saved=await row(messageId),data=saved.swipes_data[swipeId]!;
    assert.equal(base,parent);
    assert.deepEqual([data.soulWorld.mode,data.soulWorld.baseRev,data.soulWorld.rev],['linked',parent,rev]);
    assert.deepEqual([data.stat_data._mode,data.stat_data._base,data.stat_data._rev],['linked',parent,rev]);
    assert.deepEqual(track(data.stat_data),track(snapshot));
    if(swipeId===saved.swipes.length-1)parent=mapped.get(messageId+'/'+saved.swipe_id)!.rev;
  }
  assert.equal(elected._rev,parent);
  // 实走 checkout，不能只相信助手重写过的标号。逐页核对真实账目再回到尾页。
  await h.open();
  for(const snapshot of snapshots){
    const {messageId,swipeId}=snapshot._anchor;
    const {rev}=mapped.get(messageId+'/'+swipeId)!;
    const before=await read();
    await page.evaluate(({messageId,swipeId})=>(window as any).fixture.swipe(messageId,swipeId),snapshot._anchor);
    await h.wait(rev,before.writes);
    const actual=await h.inSync();
    assert.deepEqual(actual._anchor,snapshot._anchor);
    assert.deepEqual(track(actual),track(snapshot));
    const copy=(await row(messageId)).swipes_data[swipeId]!.stat_data;
    const changed=Object.keys(actual).filter(k=>JSON.stringify(actual[k as keyof LinkedStat])!==JSON.stringify(copy[k as keyof LinkedStat]));
    assert.deepEqual(changed,[],'再次断连前，每页须留存本机重建后的完整现场与菜单');
  }
  assert.deepEqual(await h.inSync(),elected);
  assert.equal(model.prompts.length,calls);
  await h.close();
});
