import {prose} from './fixtures/world-journey.ts';
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {WorldGame} from './fixtures/generated.ts';
import {library} from './fixtures/generated.ts';
import {create,observe,resolve,status} from '../src/world/simulation.ts';
import {makeMember,memberLabel,witnessed} from '../src/world/company.ts';
import {story} from '../src/world/story.ts';
import {previewGuest} from '../src/guest-files.ts';
import {conversation,journey,solo} from './fixtures/world-journey.ts';

const same='同程旅客';
const record='雨披里还夹着一枚铜纽扣';
function pair(seed:string) {
  const kit=structuredClone(library);
  kit.campaign.journeys.forEach(j=>Object.assign(j,{ticks:3,lit:true}));
  const s=create(seed,kit);
  const people=['s-1111111111111111abcd','s-2222222222222222abcd'].map(id=>{
    const p=makeMember(id,same,s.map.area.id,s.at);
    p.met=true;p.stay=false;p.joined=true;s.company.members[id]=p;
    return p;
  });
  return {s,kit,first:people[0]!,second:people[1]!};
}
const say=(who:string,text:string,expression='smile')=>prose('“'+text+'”',{op:'face',who,expression});
test('同名来客按本页本人署名，错表情回中性，更换署名和画稿会被识别，正文可以描写天气',()=>{
  const {s,kit,first,second}=pair('雨后的一封信');
  const scene=observe(s,kit),line=same+' · 1abcd，你打算走哪边？';
  const context=story(s,kit,undefined,line),prompt=context.prompt([]);
  assert.ok(prompt.includes(scene.weather.text));
  assert.ok(context.local().includes(scene.weather.text));
  assert.ok(!prompt.includes(s.seed) && !prompt.includes(scene.frame.layout));
  assert.doesNotMatch(prompt,/traveler-portrait|\.png|seasonProgress|sunProgress|litTiles|knownExits/);
  const answer=context.interpret(say(first.id,'我想从熟悉的那边绕。','换张脸'));
  assert.equal(answer.speaker?.id,first.id);
  assert.equal(answer.speaker?.expression,'neutral');
  const page={...solo,...answer,words:line,mode:'tavern' as const,pageId:'known',version:0,actionId:null,requests:1};
  assert.ok(context.validSpeaker(page));
  const unsigned={...page};
  delete unsigned.speaker;
  assert.ok(!context.validSpeaker(unsigned));
  assert.ok(!context.validSpeaker({...unsigned,corrected:true}));
  for(const change of [{id:second.id},{art:'baker'},{guest:!answer.speaker!.guest},{name:'走错屋的人'}])
    assert.ok(!context.validSpeaker({...page,speaker:{...answer.speaker!,...change}}));
  const weather=context.interpret(say(first.id,'雨停了。你已经插好了灯。'));
  assert.equal(weather.speaker?.expression,'smile');
  assert.ok(!weather.settle && weather.text.includes('雨停了'));
  const missing=context.interpret(say('s-not-here','我在这里。'));
  assert.ok(!missing.speaker && missing.verdicts?.some(v=>!v.ok));
  const art=context.interpret(prose('看这边。',{op:'face',who:first.id,expression:'smile',art:'baker'}));
  assert.equal(art.speaker?.art,first.art);
  first.alive=false;
  assert.ok(!story(s,kit,undefined,line).validSpeaker(page));
});
test('当面转述含回信、件号的原话不会打开邮袋。明确请求查信或寄件则只给本人读',()=>{
  for(const [seed,intro] of [['信来了','我当面把这句话告诉你，'],['河上停船','我对你说：'],['陶厂换班','我说，']] as const) {
    const s=create(seed,library);
    const words='请把第 1 封回信和第 2 件货单留到下一班';
    for(const line of [intro+words,'我对你说“'+words+'”']) {
      const spoken=story(s,library,undefined,line);
      assert.doesNotMatch(spoken.prompt([]),/旅人在查阅自己的记录|你的寄件附言|没有对应的交接单/);
      const answer=spoken.interpret(prose(words));
      assert.ok(!answer.corrected && answer.text.includes(words));
    }
    for(const line of ['请查第一封回信','请帮我寄信，告诉对方“'+words+'”',intro+words+'。再查第一封信。']) {
      const request=story(s,library,undefined,line);
      assert.match(request.prompt([]),/旅人在查阅自己的记录/);
      const reply=request.interpret(prose(words));
      assert.ok(!reply.speaker && !reply.offer && !reply.settle);
    }
  }
});

test('同名又同尾号，先认人再选择援护、相处和发言。重述、预览与翻到别的话题不泄露原句',()=>{
  const {s,kit,first,second}=pair('两张座票');
  const speakers=observe(s,kit).targets;
  const a=speakers.findIndex(p=>p.id===first.id)+1,b=speakers.findIndex(p=>p.id===second.id)+1;
  assert.ok(a && b);
  for(const name of [same,same+' · abcd','编号 0badcafe']) {
    const ctx=story(s,kit,undefined,name+'，跟我结缘吧');
    assert.ok(!ctx.guests.length && !ctx.interpret(prose('好啊')).speaker);
    assert.ok(ctx.interpret(JSON.stringify({bond:{target:b,delta:40,words:record}})).corrected);
    assert.ok(!ctx.menu().some(o=>o.action.type==='choose' && o.action.id.startsWith('people/stay/')));
  }
  const words=same+' · 1abcd，记下这次相处';
  const before=structuredClone(s);
  const ctx=story(s,kit,undefined,words);
  assert.ok(ctx.prompt([]).includes('1abcd'));
  assert.equal(ctx.interpret(say(second.id,'你叫我吗')).speaker?.id,second.id);
  const result=ctx.interpret(JSON.stringify({bond:{target:a,delta:40,words:record}}));
  assert.ok(result.offer && result.offer.action.type==='bond' && result.offer.action.id===first.id);
  assert.deepEqual(before,s);
  const turn=resolve(s,result.offer.action,kit).turn;
  assert.ok(turn);
  const own=story(s,kit,turn,same+' · 1abcd，还记得上次相处记录吗');
  assert.ok(own.prompt([]).includes(record));
  assert.equal(own.interpret(say(second.id,record)).speaker?.id,second.id);
  assert.equal(own.interpret(say(first.id,record)).speaker?.id,first.id);
  assert.ok(!witnessed(s,second.id)!.memories.some(m=>m.includes(record)));
  const other=story(s,kit,turn,same+' · 2abcd，想想上次相处记录');
  assert.ok(!other.prompt([]).includes(record));
  assert.ok(!story(s,kit,turn,'今天天色如何').prompt([]).includes(record));
  second.alive=false;
  assert.ok(!story(s,kit,turn,same+' · 2abcd').interpret(say(second.id,'好')).speaker);
});

test('旅人与同伴的独见分别读取。公共事实、原话、前一页和致死回执都不能代替本人视角',()=>{
  for(const seed of ['远处的灯','换个清晨']) {
    const {s,kit,first}=pair(seed);
    s.sanity.current=12;first.mind!.current=14;
    const subject=witnessed(s,first.id)!;
    const view=status(s);
    assert.ok(subject.private && view.private && subject.private!==view.private);
    const local=story(s,kit,undefined,'').local();
    assert.ok(local.includes(view.private) && !local.includes(subject.private));
    const ctx=story(s,kit,undefined,'有谁能借灯？想安抚身边的人');
    const prior={...solo,version:0,actionId:null,pageId:'own',mode:'local' as const,text:local,requests:0};
    const prompt=ctx.prompt([prior]);
    assert.ok(!prompt.includes(subject.private) && prompt.includes('只有旅人看得见：'+view.private));
    assert.ok(!prompt.split('<前文>')[1]!.includes(view.private));
    assert.match(prompt,/惊恐求助/);
    const answer=ctx.interpret(say(first.id,view.private));
    assert.ok(answer.text.includes(view.private) && answer.hooks?.some(h=>h.kind==='perspective'));
    assert.ok(!witnessed(s,first.id)?.observations.some(o=>o.line.includes(view.private!)));
    const fallen={text:'独见的黑影追上了你。',topic:'vision' as const,ticks:0,sanity:0,souls:0,from:s.at,to:s.at};
    assert.ok(!story(s,kit,fallen,'问问同行的事').prompt([]).includes(fallen.text));
    assert.ok(story(s,kit,fallen,'').local().includes(fallen.text));
  }
});

test('车上借灯与照看同伴都只走选中的一段。模型、手册、实际签名和乘员见闻指向同一个人',()=>{
  for(const kind of ['comfort','rescue']) {
    const {s,kit,first,second}=pair('对开班次'+kind);
    const to=Object.keys(s.travel.services).find(id=>id!==s.map.area.id)!;
    assert.ok(resolve(s,{type:'choose',id:'travel/depart/'+to},kit).turn);
    if(kind==='comfort') first.mind!.current=20;
    else s.sanity.current=20;
    const id='travel/back/'+kind+'/'+first.id;
    const panel=observe(s,kit).panels.find(p=>p.id==='travel')!;
    const button=panel.options.find(o=>o.action.id===id)!;
    assert.ok(button);
    const before=structuredClone(s),ctx=story(s,kit,undefined,same+' · 1abcd，互助后折返');
    const options=ctx.menu(),choice=options.findIndex(o=>o.action.type==='choose' && o.action.id===id)+1;
    assert.ok(choice && !options.some(o=>o.action.type==='choose' && o.action.id.endsWith('/'+second.id)));
    const offer=ctx.interpret(JSON.stringify({choice})).offer!;
    assert.deepEqual(offer.action,button.action);
    assert.deepEqual(s,before);
    assert.equal(resolve(s,offer.action,kit).turn?.ticks,1);
    const ticket=observe(s,kit).tickets[0]!;
    assert.equal(ticket.turns,1);
    assert.equal(ticket.steps.length,2);
    assert.ok(ticket.steps[1]!.includes('1abcd'));
    assert.ok(story(s,kit,undefined,'第一程票根第二段怎么走').prompt([]).includes(ticket.steps[1]!));
    const own=kind==='comfort'?'旅人陪我':'我把灯借给了旅人';
    assert.ok(witnessed(s,first.id)!.observations.some(o=>o.line.includes(own)));
    assert.ok(!witnessed(s,second.id)!.observations.some(o=>o.line.includes(own)));
  }
});

test('本人收下信封、读过原信与旅人领回回邮是三个视角。封号、改名、同名及话题分别核对',()=>{
  const {s,kit,first,second}=pair('只在灯下拆信');
  const to=s.map.area.id,from=Object.keys(s.travel.services).find(id=>id!==to)!;
  const reply='柜台的灯芯还在冒烟。';
  // 这里只构造已交到本人手里的一封信，逐段投递和亮灯时点由 world-courier 覆盖。
  s.travel.letters.push({
    id:'test-letter',from,to,who:first.id,name:memberLabel(first,s),place:s.map.sites[s.at]!.name,words:record,
    sent:0,service:s.travel.services[from]!.route.id,fee:1,post:1,seal:1,stops:[{site:s.at,zone:'entry'}],
    index:0,phase:'ready',due:3,scans:[],reply:{at:1,result:'dark',text:reply},
  });
  s.ticks=3;
  const ask=()=>story(s,kit,undefined,'编号 1abcd，你读过第一封私信吗？');
  const draft=story(s,kit,undefined,'翻看第一封私信的底稿');
  assert.ok(draft.prompt([]).includes(record));
  assert.ok(!ask().prompt([]).includes(record) && !witnessed(s,first.id)?.memories.some(m=>m.includes(record)));
  assert.ok(!story(s,kit,undefined,'第一封回邮写了什么').prompt([]).includes(reply));
  const letter=s.travel.letters[0]!;
  letter.readAt=s.ticks;
  assert.ok(ask().prompt([]).includes(record) && ask().interpret(say(first.id,record)).speaker?.id===first.id);
  assert.ok(!witnessed(s,second.id)?.memories.some(m=>m.includes(record)));
  assert.ok(!story(s,kit,undefined,'编号 2abcd，翻看第一封私信的底稿').prompt([]).includes(record));
  assert.ok(!story(s,kit,undefined,'编号 1abcd，附近有什么').prompt([]).includes(record));
  letter.phase='taken';letter.taken=s.ticks;
  first.name='新称呼';
  const response=story(s,kit,undefined,'新称呼，第一封回邮写了什么？').prompt([]);
  assert.ok(response.includes(reply) && !response.includes(record));
  assert.ok(!story(s,kit,undefined,'问'+same+'，上次给你的信写了什么').prompt([]).includes(record));
});

test('同名来客只带入指定人物的资料。重述与迟到回执不覆盖新分支或另一份聊天',async t=>{
  const game=new WorldGame(':memory:',{seed:'看清姓名'});
  t.after(()=>game.close());
  const {read,send}=journey(game);
  const secrets=['只用红绳系箱子','从不乘头班车'];
  for(const [i,description] of secrets.entries()) {
    const {source,profile}=previewGuest({draft:{name:same,description}});
    const res=await game.handle({...solo,op:'guestSave',mode:'create',actionId:'person-'+i,
      expectedVersion:read().state.version,source,profile});
    assert.partialDeepStrictEqual(res,{result:{ok:true}});
  }
  const start=read(),ask=conversation(game),guest=start.scene.party.find(p=>p.guest)!;
  const question=same+' · '+guest.id.slice(-4)+'，聊聊你来的路。';
  const p=await ask(prose('她把背包挪到膝上。'),question);
  assert.ok(p.prompt.includes(secrets[0]!) && !p.prompt.includes(secrets[1]!));
  const unclear=await ask(prose('两个人一同转过了头。'),same+'，说说你呢？',p.page.pageId);
  assert.ok(secrets.every(secret=>!unclear.prompt.includes(secret)));
  const version=read().state.version;
  assert.equal(version,start.state.version+2);
  const fork=game.branch(solo,version,'earlier');
  const other={saveId:'st_other',branchId:'main'};
  game.open(other);
  const req={...solo,requestId:'wait',mode:'tavern',prompt:question,expectedVersion:version};
  await game.handle({...req,op:'tell'});
  const reply={...req,op:'finish',text:prose('这句话来迟了。')};
  await assert.rejects(game.handle({...reply,...other,expectedVersion:0}),/interrupted/);
  await assert.rejects(game.handle({...reply,branchId:'earlier'}),/interrupted/);
  await game.handle({...req,op:'stop'});
  await assert.rejects(game.handle(reply),/interrupted/);
  const next={...req,requestId:'late'};
  await game.handle({...next,op:'tell'});
  send({type:'lamp'});
  await assert.rejects(game.handle({...reply,requestId:next.requestId}),/stale_version/);
  assert.deepEqual(game.open({...solo,branchId:'earlier'}).pages,fork.pages);
  assert.equal(game.open(other).pages.length,0);
  assert.equal(read().pages.length,2);
});
