import assert from 'node:assert/strict';
import type {TestContext} from 'node:test';
import type {WorldOp} from '../../src/world/contracts.ts';
import {parseReply,type LinkedStat} from '../../src/world/narrative-sync.ts';
import {record} from './v2-browser.ts';
import {answer,tavern} from './v2-tavern.ts';

function changes(a:LinkedStat,b:LinkedStat) {
  const here=(s:LinkedStat)=>[s.where.city,s.where.district,s.where.building,s.where.zone]
    .filter((x):x is string=>!!x).map(x=>s._names?.[x]??x).join(' / ');
  const stamp=(s:LinkedStat)=>'第'+s.time.day+'日 '+s.time.clock;
  const result:string[]=['rev '+a._rev+' → '+b._rev];
  const add=(name:string,left:unknown,right:unknown)=>{
    if(JSON.stringify(left)!==JSON.stringify(right))result.push(name+' '+JSON.stringify(left)+' → '+JSON.stringify(right));
  };
  add('本地钟',stamp(a),stamp(b));add('所在',here(a),here(b));
  add('光照',a.where.lit,b.where.lit);add('有人观测',a.where.observed,b.where.observed);
  add('封盏（厘）',a.pack.zhan,b.pack.zhan);add('理智',a.pc.sanity.cur,b.pc.sanity.cur);
  add('所长',a.pc.skills,b.pc.skills);add('信仰',a.pc.faith,b.pc.faith);
  add('同行',a.party.map(x=>x.name),b.party.map(x=>x.name));
  add('枪械',a.pack.weapons,b.pack.weapons);add('随身',a.pack.items,b.pack.items);
  add('学籍',a.assets.courses,b.assets.courses);add('赌局',a.assets.bets,b.assets.bets);
  add('房产',a.assets.homes,b.assets.homes);add('待决',a.pending.map(x=>x.id),b.pending.map(x=>x.id));
  add('手记',a._notes,b._notes);
  return result.join(' · ');
}

export function transcript() {
  let rounds=0,calls=0,checked=0,sessions=0,decisions=0;
  const rows:string[]=[];
  const ledger=(before:LinkedStat,after:LinkedStat)=>{
    assert.equal(after._mode,'linked');
    assert.equal(after._base,before._rev);
    assert.equal(after._rev,before._rev+1);
    rows.push('','- SQLite 与 stat_data 一致。'+changes(before,after),
      '- 裁决 '+after.verdict.map(v=>v.op+' '+(v.ok?'通过':'未通过')+(v.why?'（'+v.why+'）':'')).join('，'));
    for(const h of after.hooks)rows.push('- '+(h.must?'下轮须呈现':'可选信息')+' · '+h.kind+' · '+h.text);
    rows.push('');
    checked++;
  };
  async function session(t:TestContext,title:string) {
    const h=await tavern(t,{seed:'对照稿·汽笛与松香',wealth:250000});
    sessions++;
    rows.push('## '+title,'');
    async function turn(user:string,prose:string,ops:WorldOp[],needed:string[]=[],reject?:RegExp) {
      const before=(await h.read()).stat;
      const result=await h.say(user,answer(prose,...ops));
      const sent=h.completions.at(-1)!;
      const parsed=parseReply(sent.reply);
      const prompt=sent.segments.join('\n');
      assert.deepEqual(sent.input,before);
      assert.equal(sent.count,1);
      assert.deepEqual(parsed.ops,ops);
      assert.equal(parsed.prose,prose);
      assert.deepEqual(parsed.issues,[]);
      assert.equal(result.verdict.length,ops.length,JSON.stringify({user,ops,verdict:result.verdict}));
      const denied=result.verdict.filter(v=>!v.ok);
      if(reject) {
        assert.equal(denied.length,1,user);
        assert.match(denied[0]!.why??'',reject);
      } else assert.deepEqual(denied,[],user+' '+JSON.stringify(result.verdict));
      for(const text of needed)assert.ok(prompt.includes(text),user+' 的实际分段缺少 '+text);
      if(before.where.style)assert.ok(prompt.includes(before.where.style.tonePrompt));
      for(const segment of sent.segments)assert.ok(sent.prompt.includes(segment));
      assert.ok(sent.prompt.includes(user)&&sent.prompt.includes(sent.segments[0]!));
      assert.ok(sent.hits.some(x=>x.startsWith('SP·输出协议')));
      assert.ok(sent.hits.some(x=>x.startsWith('SP·现场')));
      const style=prompt.split('\n').find(line=>line.startsWith('文风'))!;
      const hook=prompt.split('\n').find(line=>line.startsWith('本轮必须')||line.startsWith('- ')||line.startsWith('提及'));
      assert.ok(style);
      calls+=sent.count;
      rows.push('### '+String(++rounds).padStart(2,'0')+' · '+user,'',
        '- '+sent.via+'，保留 '+sent.history+' 楼，单次补全 '+sent.count+' 次，输入 rev '+before._rev+'，回复锚点 '+result._anchor.messageId+'/'+result._anchor.swipeId+'。',
        '- 原书命中 UID '+sent.triggered.join('、')+'。按需实际注入 '+(sent.loaded.join('、')||'无')+'。',
        '- EJS 与独立模式逐段相等。'+sent.hits.join(' · ')+'。含原书合计估算 '+sent.budget+' tokens。',
        '- '+style,...(hook?['- 输入片段 “'+hook+'”']:[]),
        ...(needed.length?['- 已核对注入 '+needed.join('、')]:[]),'','~~~text',sent.reply,'~~~');
      ledger(before,result);
      return result;
    }
    async function decision(accept:boolean,via:'button'|'chat'){
      const before=(await h.read()).stat;
      const after=await h.decide(accept,via);
      const id=before.pending[0]!.id;
      rows.push('**玩家'+(via==='button'?'按键':'发送确认句')+'「'+(accept?'确认':'取消')+' '+id+'」**。额外补全 0 次，旧版本和已决编号重放均被拒绝。');
      assert.equal(after.verdict.at(-1)?.ok,accept);
      ledger(before,after);
      decisions++;
      return after;
    }
    return {turn,decision};
  }
  function save(){
    assert.equal(sessions,3);
    assert.ok(rounds>=34);
    assert.equal(decisions,2);
    assert.equal(calls,rounds);
    assert.equal(checked,rounds+decisions);
    const summary='三个隔离新档共 '+rounds+' 轮输入，'+calls+' 次本机补全，另有 '+decisions+' 次玩家决定。逐笔对照 '+checked+' 个修订，未发起额外补全或重试。';
    console.log('TRANSCRIPT '+summary);
    record('logs/v2-narrative-transcript.md',[
      '# 正文、提示与本机账本往返记录','',summary,'',
      '使用磁盘主卡、随卡脚本、临时 SQLite、隔离 Chromium 宿主与本机 mockModel。正文为编写的固定回包，保留了实际传输的原文与指令，供复核叙事衔接和结算。未调用外部模型，不能据此评价供应商的文学能力或指令遵循率。','',
      '原书共 89 条，模拟宿主扫描上一条回复及本次输入，按原书常驻与关键词载入。8 个 EJS 条目中公共函数只定义一次，其余逐段和独立模式比对，按项目算法估算预算。记录只列实际写入提示的分段。每轮核对聊天变量、消息快照、SQLite 当前修订以及历史首楼和其他变量。','',
      '种子为「对照稿·汽笛与松香」。为在同一档内核对现金购房，临时资料库的开局资金为 250000 厘。各档从 rev 0 独立开始，价格、考试、术式、时刻和随机结算使用项目规则。','',...rows
    ].join('\n'));
  }
  return {session,save};
}
