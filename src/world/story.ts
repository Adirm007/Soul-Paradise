import { wordsOk } from './decisions.ts';
import { delivered, readLetter } from './courier.ts';
import { climbing } from './passage.ts';
import type { EntryPage } from '../session.ts';
import { describe, fields, plan } from './planning.ts';
import { describeRoom, planRoom, type Annex } from './annex.ts';
import { sameName, wayName } from './space.ts';
import { inventory } from './events.ts';
import { stamina as staminaMax, vitality } from './expedition.ts';
import { here, observe, resolve, returnOutlook, status, trailhead, type State, type Action, type Turn, type Interval } from './simulation.ts';
import type { Library } from './library.ts';
import type { Expression, Hook, PendingConfirm, StatData, V2State, Verdict, WorldOp, WorldRegistry } from './contracts.ts';
import {
  DEFAULT_YEAR, hashOps, hashText, isExpression, normalizeOps, parseReply, project, renderPrompt, sanitizeProse,
  stageOf, availableIds, consistencyNote, type ActEntry, type LinkedStat, type ProjectInput,
} from './narrative-sync.ts';

// 正文是模型自由写的文学文本；结构化的世界变动在末尾 <world_ops>。
// 本文件把旧引擎的现场整理成“现场参考”，把 <world_ops> 里能由旧引擎直接结算的 op 换成动作，
// 高风险操作换成待确认方案。每回合只调用一次模型，不重试。
export type Offer={action:Action;label:string;fallback?:boolean;address?:string};
export type Speaker={id:string;name:string;art:string;guest:boolean;expression:Expression};
type Line={text:string;offer?:Offer;corrected?:true;speaker?:Speaker;
  ops?:WorldOp[];opsHash?:string;textHash?:string;settle?:Action[];pending?:PendingConfirm[];verdicts?:Verdict[];hooks?:Hook[]};
export type Page=EntryPage & Line;
/** J1 传入：注册表、领域投影、账本修订号与叙事子树。缺省时只投影当前场景。 */
export type StoryLink={registry?:WorldRegistry;partials?:ProjectInput['partials'];rev?:number;base?:number;
  anchor?:{messageId:number;swipeId:number};statData?:StatData;
  /** 领域菜单（OpBus.acts，编号接在场景菜单之后）与总线已接入的 op，供本页解析展开 act.N 和收下衍生动作。 */
  acts?:(offset:number)=>ActEntry[];known?:ReadonlySet<string>};
type Scene=ReturnType<typeof observe>;

// 先看信封，再按问题取一封的正文。寄存、信仰和调查专信各走自己的记录。
// 英文标签是规则内部的分类，写给人看的只留中文。
const kinds=(item:{tags:string[]})=>item.tags.filter(t=>!/^[a-z_]+$/.test(t)).join('、');
const numbered=/第\s*([0-9]+|[一二两三四五六七八九十]+)\s*封/u;
const personalPost=/私信|回邮|回信|来信|留守.{0,8}信|写信|写封|寄灯|信封|封信|寄信|投递|信里|信上|信中|收信|退件|退信|送信|读信|拆信|邮路|邮袋|底稿|给.{1,60}(?:的信|寄(?!存)|写了什么)|寄(?!存).{1,40}给/u;
const parcel=/第\s*([0-9]+|[一二两三四五六七八九十]+)\s*件/u;
// 话题从玩家的指令中取。名册为同名者附上的职业、要转述的原句都不能代替寄件指令。
// 寻人、核对原话仍使用原文，只有话题判断略去这些字段。
function mailSubject(line:string,scene:Scene) {
  let subject=envelope(line).replace(
    /(^|[。!?;])我(?:当面)?(?:对[^,:。!?;]{1,24}说|说|(?:把[^,:。!?;]{1,20})?告诉(?:你|他|她|对方))\s*[,:][^。!?;]*/gu,'$1');
  if(subject.includes('(')) for(const p of scene.party) {
    const label=p.name.normalize('NFKC');
    if(label.endsWith(')')) subject=subject.replaceAll(label,' ');
  }
  return subject;
}
function postal(line:string,scene:Scene) {
  const text=mailSubject(line,scene);
  return personalPost.test(text) || numbered.test(text) || parcel.test(text) ||
    /邮递|邮寄|邮件|信件|寄出|寄件|托运|随货|附言|专信|货单|运到/.test(text);
}
const sharedMemory=/相处记录|相处过|回想|回忆|记不记得|还记得|上次.{0,12}互动|第一次.{0,12}结缘|一起经历|记过什么/;
const maritime=/航海|远航|船队|漂来|漂流物|航报|海图|远海|拓印|拓片|比尺|复勘|新大陆|失落大陆|给.*送行|校核|挑战.{0,8}夜王/;
const correspondence=(id:string)=>/^(?:travel\/(?:post|ship|letter)\/|story\/send\/)/.test(id);
const personalVision=/独见|黑影.{0,12}(?:模仿|追上|逼近)|鞋底下的影子|头顶有片影子|只有我看见|你独自看见/;
const assistance=/互助|陪伴|坐下|求救|求援|救援|帮忙|借灯|理智|安抚|惊恐|害怕|追杀/;
type Identity={id:string;name:string};

// 尾号只供辨认。四位撞号时给出更长的尾号，含糊的指代不能被模型擅自绑定到其中一人。
function identities(scene:Scene,line='') {
  const people=new Map<string,Identity>();
  for(const p of [...scene.bonds,...scene.targets,...scene.party]) people.set(p.id,p);
  // 旧信封沿用寄出时的署名。改名、送别后仍能按原来的称呼查到这封信。
  const aliases:Identity[]=[];
  for(const m of scene.mailbox) {
    const name=m.label.replace(/^第 \d+ 封 · /u,'').replace(/ · [a-f0-9]{4,64}$/iu,'');
    const old={id:m.who,name};
    aliases.push(old);
    if(!people.has(m.who)) people.set(m.who,old);
  }
  for(const b of scene.bonds) for(const m of b.history) aliases.push({id:b.id,name:m.name});
  const known=[...people.values()];
  const ids=[...people.keys()];
  function code(id:string) {
    let n=4;
    while(n<id.length && ids.some(other=>other!==id && other.endsWith(id.slice(-n)))) n++;
    return id.slice(-n);
  }
  const label=(p:Identity)=>p.name+' · '+code(p.id);
  const subject=envelope(line);
  const tags=[...subject.matchAll(/(?:·|编号|尾号)\s*([a-f0-9]{4,64})(?![\w-])/giu)].map(m=>m[1]!.toLowerCase());
  const current=[...known,...(postal(subject,scene) || sharedMemory.test(subject)?aliases:[])];
  const names=current.flatMap(p=>{
    const full=p.name.normalize('NFKC');
    const short=full.replace(/\([^()]+\)$/u,'');
    const name=subject.includes(full)?full:short;
    return name && subject.includes(name)?[{id:p.id,name}]:[];
  });
  const matched=names.filter(p=>!names.some(q=>q.name!==p.name && q.name.includes(p.name)));
  const candidates=ids.filter(id=>(tags.length?tags.some(tag=>id.endsWith(tag)):matched.length>0) &&
    (!matched.length || matched.some(p=>p.id===id)));
  const specified=!!(tags.length || matched.length);
  const single=candidates.length===1 && new Set(tags).size<=1?candidates[0]:undefined;
  const ambiguous=specified && !single;
  const allows=(id:string)=>!specified || single===id;
  return {label,code,single,specified,ambiguous,allows,known,candidates};
}

function participant(id:string) {
  return /^(?:people\/[^/]+|travel\/(?:on|back)\/(?:comfort|rescue)|travel\/letter\/[^/]+|story\/send\/[^/]+\/[^/]+)\/([^/]+)/.exec(id)?.[1];
}

function envelope(line:string) {
  return line.normalize('NFKC').replace(/“[^”]*”|「[^」]*」|"[^"]*"/gu,'');
}

function travelChoices(scene:Scene,line:string) {
  const topic=mailSubject(line,scene);
  const personal=personalPost.test(topic) || numbered.test(topic);
  const addressed=identities(scene,line);
  const selected=numbered.exec(line)?.[1],packet=parcel.exec(line)?.[1];
  const freight=/托运|邮寄|随货|货单|寄件|寄出|邮件|邮递|邮路|寄信|信件|附言|发货/.test(topic);
  return (id:string,label:string)=>{
    const [,kind,,who]=id.split('/');
    if(kind==='letter') return personal && !selected && !!who && addressed.allows(who);
    if(kind==='collect') return personal && (!selected || label.includes('第 '+serial(selected)+' 封')) &&
      (!addressed.specified || scene.mailbox.some(m=>id==='travel/collect/'+m.id && addressed.allows(m.who)));
    if(kind==='receive') return packet?label.includes('第 '+serial(packet)+' 件'):freight || /签收|取件|回执|专信/.test(line);
    if(kind==='post' || kind==='ship') return freight && !selected && !addressed.specified;
    return kind!=='depart' || !postal(line,scene) || line.includes(label.slice(1));
  };
}

// 寄存是旅人的记忆。只在问到时取相关记录，不把沿途所有容器写进每轮见闻。
function recalled(scene:Scene,kit:Library,line:string) {
  const names=kit.items.filter(i=>line.includes(i.name)).map(i=>i.name);
  if (names.length) return /哪|找|存|拿|放|取|留|还剩|有多少|落在/.test(line)?
    scene.deposits.filter(d=>d.stock.some(i=>names.includes(i.name))):[];
  return /寄存|存放|存过|存进|存在哪|取回|取出/.test(line)?scene.deposits:[];
}

function reunions(scene:Scene,line:string,s:State) {
  if(!/找|重逢|再见|见面|接回|去接|汇合|会合|在哪|怎么去|怎么走|回到|带路|指路|受阻|取件|领回邮|领信|去柜台|去签收|取航报|复勘|查日志|取回.{0,6}魂/u.test(line)) return [];
  const identity=identities(scene,line);
  const named=(p:Identity)=>identity.single===p.id;
  const people=scene.party.filter(p=>p.guide && named(p));
  const bonds=scene.bonds.filter(p=>p.guide && named(p));
  const staying=/留守|重逢|接回|去接|等我|汇合|会合/.test(line),bonded=/结缘|羁绊/.test(line);
  const direction=(group:typeof scene.party|typeof scene.bonds,kind:string)=>group.flatMap(p=>p.guide?
    [{who:identity.label(p),address:kind+':'+p.id,...p.guide}]:[]);
  const routes=[
    ...direction(bonded && !staying?[]:people.length?people:staying && !identity.specified?scene.party:[],'stay'),
    ...direction(!bonded && (staying || people.length)?[]:bonds.length?bonds:bonded && !identity.specified?scene.bonds:[],'bond'),
  ];
  const letter=numbered.exec(line)?.[1],box=parcel.exec(line)?.[1];
  if(letter || /回邮|回信|受阻|领信/.test(line)) for(const m of scene.mailbox) {
    if(!m.guide || !identity.allows(m.who) || letter && !m.label.startsWith('第 '+serial(letter)+' 封') || /受阻/.test(line) && !m.waiting) continue;
    routes.push({who:m.label,address:'mail:'+m.id,...m.guide});
  }
  if(box || /取件|托运|去签收/.test(line)) for(const m of scene.freight) {
    if(!m.guide || box && !m.label.startsWith('第 '+serial(box)+' 件')) continue;
    routes.push({who:m.label,address:'freight:'+m.id,...m.guide});
  }
  if(maritime.test(line) || line.includes('查日志')) for(const row of scene.charts) {
    if(!row.guide || /取航报/.test(line) && !row.guide.label.startsWith('取航报') ||
        /复勘|比尺/.test(line) && !row.guide.label.startsWith('复勘')) continue;
    routes.push({who:'远航记录',address:'chart:'+row.id,...row.guide});
  }
  if(/残魂|取回.{0,6}魂|掉落/.test(line)) for(const drop of scene.remains) {
    const owner=s.expedition.remains.find(r=>r.id===drop.id)?.owner;
    if(identity.specified && (!owner || !identity.allows(owner))) continue;
    if(drop.guide) routes.push({who:drop.label,address:'drop:'+drop.id,...drop.guide});
  }
  if(!routes.length && !letter && !box && /柜台|交接处|出发地/.test(line) && scene.counter)
    routes.push({who:'本区',address:'counter:local',...scene.counter});
  return routes;
}

function serial(value:string) {
  if(/^\d+$/.test(value)) return Number(value);
  const digit=(n:string)=>'零一二三四五六七八九'.indexOf(n.replace('两','二'));
  const [tens,units]=value.split('十');
  return units===undefined?digit(value):(tens?digit(tens):1)*10+digit(units);
}

function freightFacts(rows:string[],scene:Scene,line:string) {
  const n=parcel.exec(line)?.[1];
  if(!n && !/托运|寄件|货单|邮件|调查专信|运到/.test(line)) return;
  const matched=scene.freight.filter(m=>n?m.label.startsWith('第 '+serial(n)+' 件'):
    m.label.includes('调查专信')===line.includes('专信'));
  for(const {label,status,where,clock,fee} of matched.slice(0,4)) rows.push('交接单 · '+label+'，'+where+'。运费 '+fee+' 份魂。'+status+'。'+clock+'。');
  if(!/附言|原话|原文|写了|写过|看回执|读回执/.test(line)) return;
  const one=matched.length===1?matched[0]:undefined;
  if(!one) {
    rows.push(matched.length?'请按交接单上的件号查阅。':'没有对应的交接单。');
    return '';
  }
  if(/回执/.test(line)) rows.push(one.taken?'已签收的回执 · '+one.receipt:'还没有签收这件邮件。');
  else rows.push('你的寄件附言 · '+one.label+'。'+one.words);
  return '';
}

function returnFacts(rows:string[],scene:Scene,s:State,kit:Library,subject:string) {
  if(!/出城|城外|回城|返程|来回|能回来|能回去|灯油够|还有多少油|往返/.test(subject) || scene.road) return;
  const exits=scene.exits.filter(v=>!v.settled);
  const selected=exits.filter(v=>subject.includes(v.name));
  for(const e of selected.length?selected:exits) {
    const start=trailhead(s,kit,e.id);
    if(!start) continue;
    const copy=structuredClone(s),frames:Interval[]=[];
    const move=resolve(copy,e.action,kit,frames);
    const title='走到'+e.name+'就折回 · ';
    if(!move.turn || !copy.hp) {
      rows.push(title+(!copy.hp?'迈出这一步就会倒下。':move.reason==='insufficient'?'三餐所需的魂不够。':'还没法动身。'));
      continue;
    }
    const r=returnOutlook(copy,kit,start,frames);
    const result=r.short?'三餐还差 '+r.short+' 份魂。':r.fallen?'会在回城前倒下。':!r.arrived?'返程还不能确定。':
      '预估 '+r.eta+' 回城，余 '+r.jug+' 份魂，灯油 '+r.fuel+' 段，理智 '+r.mind+' / '+r.limit+'。';
    rows.push(title+(r.known?'':'沿途未探明的光源与敌情未知。')+'沿'+r.stops.join('、')+'走，三餐预留 '+r.meal+' 份。'+
      (r.lightAt?'出发时'+r.lightAt.name+'有光。':'')+result);
  }
}

function memoryFacts(rows:string[],scene:Scene,line:string) {
  if(!sharedMemory.test(line) || postal(line,scene)) return;
  const identity=identities(scene,line);
  const records=identity.specified?scene.bonds.filter(b=>identity.allows(b.id)):
    /相处记录|互动|结缘|一起经历/.test(line)?scene.bonds:[];
  if(!records.length) return;
  if(records.length!==1) {
    rows.push('相处记录里有几个名字，用名字旁的编号区分。'+records.map(identity.label).join('、')+'。');
    return '';
  }
  const b=records[0]!,which=/第\s*([0-9]+|[一二两三四五六七八九十]+)\s*次/.exec(line)?.[1];
  const m=which?b.history.find(v=>v.number===serial(which)):b.history[0];
  if(!m) {rows.push('这一次还没有相处记录。');return '';}
  rows.push('你记下的第 '+m.number+' 次相处 · '+identity.label(b)+'，'+m.when+'，'+m.where+'。当时的名字是'+m.name+'。'+m.words);
  return scene.targets.some(p=>p.id===b.id)?b.id:'';
}

function ticketFacts(rows:string[],scene:Scene,line:string) {
  if(!/票根|乘车记录|坐过|第\s*[\d一二两三四五六七八九十]+\s*程|上次.{0,10}(?:车|船|折返|同行)|这趟.{0,10}花了/.test(line)) return;
  const n=/第\s*([0-9]+|[一二两三四五六七八九十]+)\s*程/.exec(line)?.[1];
  const t=n?scene.tickets.find(t=>t.number===serial(n)):scene.tickets[0];
  if(!t) {rows.push('还没有找到这趟车船的票根。');return;}
  rows.push('票根 · 第 '+t.number+' 程，'+t.label+'。'+t.start+' 出发，'+t.end+' '+t.result+'。'+
    '共 '+t.ticks+' 段，改向 '+t.turns+' 次，路费 '+t.fare+' 份魂，三餐 '+t.meals+' 份。'+
    (t.crew.length?'出发时同行的是'+t.crew.join('、')+'。':'出发时独行。')+
    (t.report?'采用航报 · '+t.report.slice(-4)+'。':''));
  if(/经过|逐段|明细|途中|怎么走|改向|折返|借灯|互助|照明|第.{1,8}段/.test(line)) {
    const step=/第\s*([0-9]+|[一二两三四五六七八九十]+)\s*段/.exec(line)?.[1];
    if(step) rows.push(t.steps[serial(step)-1]??'这趟车船没有这一段记录。');
    else rows.push(...t.steps.slice(-8));
  }
}

// 返回可以谈论这份正文的在场者编号。空串表示这次只有旅人在读信。
function letterFacts(rows:string[],scene:Scene,s:State,subject:string) {
  if(!scene.mailbox.length) return;
  const number=numbered.exec(subject)?.[1];
  if(!number && !personalPost.test(mailSubject(subject,scene))) return;
  const direct=/还记得|记得我|收到我|给你的信|寄给你|你读过|你看过|你收到/.test(subject);
  const read=/读|拆开|翻看|内容|原话|原文|写了|写过|说了|说过|怎么说|写的|哪句|底稿|信里有什么/.test(subject) ||
    /看.*(?:回信|私信|回邮)[?。!]*$/.test(subject);
  const reply=/回信|回邮|来信|退件|对方|答复|回复/.test(subject);
  const track=/邮路|在途|退件|投递|进度|几封|送到|送达|到哪|回邮|回信|来信|收到/.test(subject);
  if(!number && !direct && !read && !track) return;
  const identity=identities(scene,subject);
  const selected=scene.mailbox.filter(m=>identity.allows(m.who) && (!number || m.label.startsWith('第 '+serial(number)+' 封')));
  if(!selected.length) {
    rows.push('邮路 · 没有找到对应的私信。');
    return direct || read?'':undefined;
  }
  if(!number && track) rows.push('邮路 · 对应的私信共 '+selected.length+' 封，'+
    selected.filter(m=>!m.taken && !m.ready).length+' 封在途，'+selected.filter(m=>m.ready).length+' 封回邮待领。');
  for(const m of selected.slice(0,4)) {
    const path=/哪条路|经过|投递路线|送到哪|走到哪|进度/.test(subject)?'按 '+m.trail.join(' → ')+' 投递。':'';
    const reason=m.returned?(m.reason==='blocked'?'原件因通路受阻退回。':'没有见到本人，原件已退回。'):'';
    rows.push('邮路 · '+m.label+'，'+m.where+'。'+m.status+'。'+m.clock+'。'+reason+m.hint+path);
  }
  if(!direct && !read) return;
  if(!number && (new Set(selected.map(m=>m.who)).size>1 || selected.length>1 && !/最近|上次|上封|上一封|最新/.test(subject))) {
    rows.push('同一说法能指向几封信，按封面序号再查。');
    return '';
  }
  const m=selected[0]!,original=s.travel.letters.find(l=>l.id===m.id)!;
  const present=scene.targets.some(p=>p.id===m.who) && (reply?delivered(original):readLetter(original));
  if(reply) {
    if(!m.taken) rows.push('你还没在寄出地领到这封回邮。');
    else rows.push((m.returned?'你的退件记录 · ':'你拆过的回邮 · ')+m.label+'。'+m.detail+(m.cargo?m.cargo+'。':''));
    return present && m.taken?m.who:'';
  }
  if(direct && !present) {
    rows.push('还不能当面核对那封信里的原话。');
    return '';
  }
  rows.push((direct?'在场的本人已收过这封信 · ':'你寄出的底稿 · ')+m.label+'。'+
    (m.words?'你写道，“'+m.words+'”':'这封没有另写附言。'));
  return present?m.who:'';
}

// 现场可执行动作。面板始终全部列出，只按情境排序（K8）；插灯不再看玩家措辞（K7）。
export function choices(s:State,scene:Scene,kit:Library,line='') {
  const identity=identities(scene,postal(line,scene)?envelope(line):line);
  const list:Offer[]=[];
  function offer(label:string,action:Action,address?:string) {
    if (resolve(structuredClone(s),action,kit).turn) list.push({action,label,...(address?{address}:{})});
  }
  const {space,job,trouble}=scene,items=inventory(s,kit);
  offer(s.on?'熄灯':'点灯',{type:'lamp'});
  const field=scene.wilderness;
  if(field?.action && field.preview) offer('在此插灯 · '+field.preview.location+'，重访保留'+field.scope,field.action);
  offer('休整半小时',{type:'rest'});
  if (scene.canStay) offer('休息到次日清晨',{type:'rest',until:'dawn'});
  if (scene.supply) {
    const {shift,price}=scene.supply;
    if (shift) offer(shift.name+'，预支 '+shift.wage+' 份魂，耗时 '+shift.ticks/2+' 小时',{type:'shift',id:shift.id});
    for (const i of items) if (i.charges<i.capacity) offer('补充'+i.name+'，付 '+price+' 份魂',{type:'supply',id:i.id});
  }
  for (const e of scene.exits) {
    const door=scene.routes.find(r=>r.exit===e.exit);
    offer('前往'+(door?.label??e.name)+' · '+wayName[e.side]+' · '+e.ticks+' 段',e.action);
  }
  for (const c of space.connections) offer(c.verb+'去'+c.name,{type:'walk',to:c.to});
  for (const {label,action,alternatives} of scene.shortcuts) list.push({label,action},...alternatives);
  if (space.deck) for (const gate of space.hatches)
    offer((gate.open?'合上':'拉开')+'通往'+gate.name+'的地门',{type:'hatch',from:s.at,zone:space.deck.id,to:gate.to,open:!gate.open});
  for (const tile of space.adjacent) offer(tile.label,{type:'walk',to:tile.key});
  for (const m of space.marks) offer('走近'+m.name,{type:'walk',to:m.front.key});
  for (const p of space.parts) {
    if (!p.near) offer('走近'+p.name,{type:'walk',to:p.front.key});
    if (p.id==='chest') offer(p.open?'合上木箱':'打开木箱',{type:'lid',open:!p.open});
    if (p.id==='chest' && !p.open) continue;
    offer('细看'+p.name,{type:'study',id:p.id});
    if (p.container) for (const i of items) {
      if (i.charges) offer('把'+i.name+'存进'+p.name,{type:'store',id:p.id,item:i.id});
      if (p.contents[i.id]) {
        offer('从'+p.name+'取回'+i.name,{type:'take',id:p.id,item:i.id});
        if (i.shine && space.deck && scene.here.room && !scene.here.roomLight)
          offer('用寄存在'+p.name+'的一份'+i.name+'照亮这间屋 '+i.shine+' 段',
            {type:'kindle',from:s.at,zone:space.deck.id,id:p.id,item:i.id});
      }
    }
  }
  for (const i of items) if (i.charges) {
    const label=scene.here.room && i.shine?'用随身的一份'+i.name+'照亮这间屋 '+i.shine+' 段':
      '使用'+i.name+(kinds(i)?'（'+kinds(i)+'）':'');
    offer(label,{type:'use',id:i.id});
  }
  if (job && !job.paid) {
    offer(job.accepted?'交付委托':'接下委托',{type:job.accepted?'report':'accept',id:job.id});
    if (job.inside && job.accepted) for (const i of items) if (i.charges && i.tags.includes(job.inside.need))
      offer('交给'+job.person+'一份'+i.name+'，领 '+job.reward+' 份魂',{type:'report',id:job.id,item:i.id});
  }
  for (const p of scene.prospects) offer('与'+p.role+'聊聊'+p.place+'的事（'+p.name+'）',
    {type:'meet',motive:p.motive,destination:p.destination});
  for (const {label,action} of scene.errands) list.push({label,action});
  for (const record of recalled(scene,kit,line)) {
    const next=record.step;
    if (!next || next.action.type==='choose' && !next.action.id.startsWith('travel/depart/')) continue;
    offer('找回寄存物品 · '+record.name+' · '+record.part+'，先'+next.label,next.action,record.id);
  }
  for(const route of reunions(scene,line,s)) if(route.step)
    offer(route.who+' · '+route.label+'，先'+route.step.label,route.step.action,route.address);
  if (trouble) {
    offer('勘查现场',{type:'trace'});
    const f=trouble.foe;
    if (f) {
      offer('应战',{type:'fight',move:'enter'});
      offer('收取残魂',{type:'claim'});
      if (f.phase==='active') {
        offer('退开',{type:'fight',move:'leave'});
        offer('防守',{type:'fight',move:'guard'});
        offer('魂力震荡',{type:'fight',move:'pulse'});
        for (const cell of f.reachable) offer('移至第'+(cell+1)+'格',{type:'fight',move:'step',cell});
      }
    }
  }
  // 排序不改变动作的可用性。出发柜台可能排在数十种补给和仪式之后。
  const first=scene.trouble?.foe?.phase==='active'?'field':scene.road?'travel':
    postal(line,scene)?line.includes('调查')?'story':'travel':
    /远行|车票|船票|班次|票价|出发|乘车|乘船|托运/.test(line)?'travel':'';
  const panels=[...scene.panels].sort((a,b)=>Number(b.id===first)-Number(a.id===first));
  for(const panel of panels) for (const o of panel.options) {
    if(o.action.id==='field/empty') continue;
    const person=participant(o.action.id);
    if(person && !identity.allows(person)) continue;
    if(identity.specified && o.action.id.startsWith('field/recover/')) {
      const owner=s.expedition.remains.find(r=>o.action.id==='field/recover/'+r.id)?.owner;
      if(!owner || !identity.allows(owner)) continue;
    }
    const call=panel.id==='faith' && /祈|祷|信仰|回音|神术|受祷/.test(envelope(line)) &&
      scene.calls.pending.find(c=>o.action.id.endsWith('/'+c.id));
    const who=call?'（'+call.voice+'）':person && !o.label.includes('· '+identity.code(person))?' · '+identity.code(person):'';
    const describe=['town','story','faith','travel'].includes(panel.id) || o.action.id.startsWith('people/assist/');
    const input=o.input && (panel.id==='faith' || correspondence(o.action.id))?'〔可附原话〕':'';
    offer(o.label+who+(describe?' · '+o.detail:'')+input,o.action);
  }
  return list;
}

export function facts(scene:Scene,s:State,kit:Library,last?:string) {
  const {space,here:h,trouble:t,job}=scene;
  const clock=status(s),rows:string[]=[];
  const cal=scene.calendar;
  const season={spring:'春',summer:'夏',autumn:'秋',winter:'冬'}[cal.season];
  const phase={dawn:'黎明',morning:'早晨',noon:'正午',afternoon:'午后',dusk:'黄昏',night:'夜晚',eternal:'永夜'}[cal.phase];
  const source={sun:'日光',fixture:'引路灯',glow:'微光',lamp:'提灯',room:'室内光源',camp:'营灯',beacon:'值守路灯',
    magic:'祈愿余光',vehicle:'车灯',stake:'插下的灯'} as Record<string,string>;
  const day=clock.localDay>0?'第'+clock.localDay+'日':'前一日';
  // 日历与脚下受光分开。无法看到室外时，钟点不代表眼前能看见日出或天色。
  const sky=h.sky==='eternal'?'永夜':scene.weather.kind?phase:'当地时刻';
  rows.push('历书 · '+season+'季第'+cal.seasonDay+'天，'+day+' '+clock.clock+'，'+sky+'。已过 '+clock.ticks+' 段。'+
    (h.settled?'聚落内':'聚落外')+'，'+(h.source?'这里有'+(source[h.source]??'照明')+'。':'这里没有照明。'));
  rows.push('天气 · '+scene.weather.text);
  const wild=scene.wilderness;
  if (wild) {
    rows.push(wild.retained?'你在'+wild.name+'插过灯。重访保留'+wild.scope:
      wild.name+'还没插灯。这趟可以原路折返，离开这片野地后再来，路会重排。');
    if(wild.anchor) rows.push(wild.anchor.remaining?'灯桩还能亮 '+wild.anchor.remaining+' 段，只照同层 '+wild.anchor.radius+' 格内无遮挡的地方。':'灯火已熄，旧路还在。');
  } else if(!scene.road) rows.push('城镇和城里的屋子可以重访。');
  const local=h.roomLight;
  if (local) rows.push(space.name+'的'+local.where+'有一份'+local.name+'，还能照亮这间屋 '+local.remaining+' 段。'+
    (local.location?'光源位置为'+local.location+'。':''));
  if (last) rows.push(last);
  if (h.lit && h.detail) rows.push(h.detail);
  rows.push(space.facts+'。');
  if (scene.blockedDoors.length) rows.push(scene.blockedDoors.map(b=>b.text).join(''));
  const bag=inventory(s,kit);
  for (const p of space.parts) {
    const stored=bag.filter(i=>p.contents[i.id]).map(i=>i.name+' '+p.contents[i.id]+' 份');
    if (stored.length) rows.push(p.name+'里有'+stored.join('、')+'。');
  }
  if (scene.exits.length) rows.push('这里的路通向'+scene.exits.map(e=>
    wayName[e.side]+'去'+(scene.routes.find(r=>r.exit===e.exit)?.label??e.name)).join('、')+'。');
  if (scene.errandStep) rows.push('委托路线 · '+scene.errandStep.label+'。');
  for (const j of scene.jobs) {
    if (!j.inside || j.paid || j.origin===h.id) continue;
    for(const route of scene.routes.filter(r=>r.id===j.origin))
      if (route.step) rows.push('记在手里的委托「'+j.name+'」在'+route.label+'。要回去，先'+route.step.label+'。');
  }
  if (job) {
    rows.push(job.role+job.person+'在这里。'+(job.paid?'这份委托已经结清。':job.intent));
    if (!job.paid && job.inside) rows.push(job.name+(job.accepted?'已接下。':'尚未接下。')+
      '细看'+job.place+'的'+job.inside.part+'，或当面交一份具有「'+job.inside.need+'」用途的物品。约定报酬为 '+job.reward+' 份魂。'+(job.ready?'已经核对过了。':''));
    else if (!job.paid) rows.push(job.name+'，目的地是'+job.place+'。'+(job.ready?'现场条件已达成。':''));
    if (job.inside && job.ready) {
      const {zone,on,part}=job.inside;
      const proof=here(s).space.decks.find(d=>d.id===zone)?.examined?.[on];
      const visible=space.deck?.id===zone && space.parts.some(p=>p.id===on && p.clue);
      if (proof && !visible) rows.push('你记得在'+job.place+'查过'+part+'。'+proof);
    }
  }
  if (h.lit) for (const j of scene.jobs) {
    if (j.inside && !j.paid && j.origin===h.id && j.inside.zone===space.deck?.id)
      rows.push('委托要找的'+j.inside.part+'就在此处，'+(j.ready?'已核对。可以回'+j.originName+'交付。':'未核对。'));
  }
  if (t?.text) rows.push(t.name+'。'+t.text+(t.active?'':'还需要'+t.need+'。'));
  const f=t?.foe;
  if (f) rows.push(f.phase==='won'?(f.remains?'第 '+(f.cell+1)+' 格留有残魂。':'余魂已经收过了。'):
    f.name+(f.phase==='peace'?'已经平静下来。':f.phase==='active'?'在第 '+(f.cell+1)+' 格，你在第 '+(f.position+1)+' 格。'+f.tell:'在附近徘徊。'));
  if (t?.traced) rows.push('路况已记录。');
  for(const lost of scene.remains) if(lost.point) rows.push('眼前有'+lost.label+'。');
  if (f && (f.phase==='watch' || f.phase==='withdrawn')) rows.push(f.name+'对'+f.calm+'有反应。');
  if (f?.phase==='active') rows.push('对方瞄准了'+f.intent.map(i=>'第 '+(i+1)+' 格').join('、')+'，'+(f.acts?'下一拍出手。':'还在蓄力。'));
  const shift=scene.supply?.shift;
  if (shift) rows.push('听见远行队在招人。'+shift.intent+'可以做的工作是'+shift.name+'，需要 '+shift.ticks/2+' 小时，预付 '+shift.wage+' 份魂。');
  if (scene.canStay) rows.push((scene.mealClock==='06:00'?'清晨':'当地 '+scene.mealClock)+'要为三餐留 '+scene.dayCost+' 份魂。壶里还剩 '+s.jug+' 份。');
  if (h.source==='lamp' || local && s.on) rows.push('提灯还能亮 '+s.fuel+' 段。');
  if (scene.road) {
    const {from,to,passed,total,back,reserved}=scene.road;
    rows.push((back?'正在折返'+from+'，还要走 '+passed:'去往'+to+'的途中，还要走 '+(total-passed))+' 段。'+
      '全程 '+total+' 段。三餐预留 '+reserved+' 份，另有 '+(s.jug-reserved)+' 份魂可用。');
  }
  if (scene.shelter) rows.push('这里有'+scene.shelter.name+'，'+scene.shelter.beds.length+' 张铺，'+(scene.shelter.lit?'营灯亮着。':'营灯熄灭了。'));
  for (const service of scene.services) rows.push(service.line);
  if (f?.phase==='active') {
    if (f.reaction) rows.push(f.reaction);
    if (f.warned) rows.push(f.warning+'让你估计，局势不变时下一招会是这样的。'+f.warned);
    if (f.assistance) {
      const a=f.assistance;
      const names={player:'你',foe:f.name,night:a.name};
      rows.push('预计顺序 · '+f.order.map(k=>names[k]).join('、')+'。'+a.name+'负责援护，'+a.detail+
        (a.cover?'待用格挡 '+a.cover+'。':''));
    }
  }
  if (f?.odd && f.phase!=='won') rows.push(f.odd.tell);
  const identity=identities(scene);
  for (const p of scene.party.filter(p=>p.sight && p.alive)) rows.push(p.role+identity.label(p)+'在身边，'+p.duty+'。');
  if (s.sanity.current<=30 && s.hp) rows.push('你在发抖，身边的人能看出你在害怕。可以向能帮忙的人求助。');
  return rows;
}

const plain=(s:string)=>s.normalize('NFKC').replace(/[\s\p{P}]/gu,'');
// 只用于整理前文时避开别人私信的原话。
function quotedMail(s:State,text:string) {
  const quote=plain(text);
  const repeats=(words:string)=>{const key=plain(words);return key.length>=2 && quote.includes(key);};
  return Object.values(s.company.bonds).some(b=>b.moments.some(m=>repeats(m.words))) ||
    s.travel.mail.some(m=>repeats(m.words)) ||
    s.travel.letters.some(m=>repeats(m.words) || !!m.reply && repeats(m.reply.text));
}
function parse(text:string):unknown {
  try {return JSON.parse(text.trim().replace(/^\x60{3}(?:json)?\s*/iu,'').replace(/\s*\x60{3}$/u,''));}
  catch {return null;}
}
function roomProposal(at:string,action:Annex,kit:Library,fallback=false):Line {
  const {way,name}=action.idea;
  const label='从'+at+(action.idea.access==='ladder'?climbing(way):wayName[way])+'寻找'+name;
  const change=fallback?'委托无法安排，房间和记号可以保留。':'';
  return {text:change+'待确认 · '+label+'。'+describeRoom(at,action,kit).join(''),
    offer:{action,label,...(fallback?{fallback:true}:{})}};
}

const PHASE_LIGHT:Record<string,string>={dawn:'dusk',morning:'day',noon:'day',afternoon:'day',dusk:'dusk',night:'night',eternal:'night'};
/** 当前场景 → stat_data 的投影（project 在它上面叠加各领域的投影）。 */
export function sceneProjection(s:State,scene:Scene,kit:Library,menu:Offer[]):NonNullable<ProjectInput['scene']> {
  const view=status(s),h=scene.here,cal=scene.calendar,weather=scene.weather as {kind?:string;intensity?:number;text:string};
  const [hh,mm]=view.clock.split(':').map(Number);
  const bright=['sun','fixture','room','camp','beacon','vehicle'];
  const lit=!h.lit?'pitch':bright.includes(String(h.source))?'bright':'dim';
  const zone=scene.road?'road':scene.wilderness?'wild':h.room?'interior':h.settled?'settlement':'wild';
  const visible=scene.targets.filter(p=>p.role!=='生物');
  const party=scene.party.filter(p=>p.sight && p.alive);
  const names:Record<string,string>={[s.at]:scene.space.name,[s.map.area.id]:scene.area};
  const places:string[]=[];
  for(const e of scene.exits) {names[e.id]=scene.routes.find(r=>r.exit===e.exit)?.label??e.name;places.push(e.id);}
  for(const c of scene.space.connections) {names[c.to]=c.name;places.push(c.to);}
  for(const r of scene.routes) if(r.step) {names[r.id]??=r.label;places.push(r.id);}
  const items=inventory(s,kit);
  for(const i of items) names[i.id]=i.name;
  const foe=scene.trouble?.foe;
  if(foe) names[foe.id]=foe.name;
  const hooks:Hook[]=[];
  if(view.private) hooks.push({id:'h.vision',kind:'nightmare',must:true,text:'只有旅人看得见：'+view.private+'。旁人只能从旅人的举止判断出了事'});
  if(foe?.phase==='active') hooks.push({id:'h.combat',kind:'combat',must:true,text:foe.name+'正在交锋。'+(foe.tell??'')});
  if(scene.road) hooks.push({id:'h.road',kind:'road',must:false,text:(scene.road.back?'正在折返':'正在去往'+scene.road.to+'的途中')+'，车船照常前进'});
  const shift=scene.supply?.shift;
  const souls=Math.max(0,Math.round(s.jug*100));
  return {
    time:{year:DEFAULT_YEAR,season:cal.season,day:cal.seasonDay,tick:Math.max(0,Math.min(47,(hh??0)*2+((mm??0)>=30?1:0))),clock:view.clock,
      clockCity:s.map.area.id,light:PHASE_LIGHT[cal.phase]??'night',
      weather:{kind:String(weather.kind??'clear'),intensity:Number(weather.intensity??0),indoor:!!h.room}},
    where:{zone,settlement:h.settled?s.map.area.id:null,district:h.settled && !h.room?s.at:null,building:h.room?s.at:null,room:null,
      wild:scene.wilderness?{regionId:s.map.area.id,anchored:!!scene.wilderness.retained}:null,
      lit,observed:visible.length>0 || party.length>0,civic:!!h.settled,tags:[scene.space.name,scene.space.level,scene.ground].filter(Boolean)},
    pc:{hp:{cur:s.hp,max:vitality(s,kit)},stamina:{cur:s.stamina,max:staminaMax(s,kit)},
      sanity:{cur:s.sanity.current,cap:s.sanity.recoverableMax,base:s.sanity.baseMax}},
    pack:{zhan:souls,jug:{stored:souls,capacity:Math.max(500,souls)},
      lamp:{kind:'lamp.hand',oilTicks:s.fuel,lit:s.on},items:items.filter(i=>i.charges).map(i=>({id:i.id,n:i.charges}))},
    party:party.map(p=>({id:p.id,name:p.name,race:'',band:'steady',mood:p.duty??'',expression:'neutral'})),
    present:visible.map(p=>({id:p.id,name:p.name,role:p.role,race:'',attitude:p.score>=60?2:p.score>=25?1:0,
      expression:'neutral',talkable:true,secretTag:null})),
    quests:[...(scene.job?[{id:scene.job.id,title:scene.job.name,stage:scene.job.paid?'已结清':scene.job.accepted?'已接下':'未接下',next:scene.job.intent??''}]:[]),
      ...(scene.journal.current?[{id:'journal',title:scene.journal.current.title,stage:scene.journal.current.site,next:''}]:[])],
    hooks,
    _names:names,
    _ids:{places:[...new Set(places)],goods:items.map(i=>i.id),foes:foe?[foe.id]:[],jobs:shift?[shift.id]:[]},
    _acts:menu.map((o,i)=>({id:'act.'+(i+1),label:o.label})),
    _stage:foe?.phase==='active'?['combat']:[],
  } as NonNullable<ProjectInput['scene']>;
}

export function story(s:State,kit:Library,last:Turn|undefined,line:string,link:StoryLink={}) {
  const scene=observe(s,kit);
  const heading=scene.area+' · '+scene.space.name+' · '+scene.space.level;
  const mail=postal(line,scene),subject=mail?envelope(line):line;
  const identity=identities(scene,subject);
  const faith=!mail && /祈|祷|信仰|回音|神术|受祷/.test(subject);
  const privateTurn=!!last?.topic;
  const rows=facts(scene,s,kit,privateTurn?undefined:last?.text);
  if(identity.ambiguous) {
    const names=identity.known.filter(p=>identity.candidates.includes(p.id)).map(identity.label);
    rows.push(names.length?'这次称呼能指向几个人：'+names.join('、')+'。':'没有找到这个编号的人。');
  }
  // 按旅人的话补充相关记录。这是检索材料，不是闸门。
  const prayer=faith?scene.calls.history.find(c=>{
    const call=s.faith.petitions.find(p=>p.id===c.id);
    return call && identity.allows(call.kind==='shift'?call.worker:call.source);
  }):undefined;
  if(mail) {
    rows.push('旅人在查阅自己的记录。信件原话只供寄件人和已读信的收信人回忆。');
    letterFacts(rows,scene,s,subject)??freightFacts(rows,scene,subject);
  }
  memoryFacts(rows,scene,subject);
  ticketFacts(rows,scene,subject);
  returnFacts(rows,scene,s,kit,subject);
  if(maritime.test(subject)) {
    const book=scene.sea;
    if(book?.warning) rows.push('航海者的记录 · '+book.warning);
    if(book?.declined) rows.push(book.declinedAt+' · 你已谢绝远航。'+(book.files.length?'已经抄录的档案仍在。':''));
    if(book) {
      for(const f of book.unopened.slice(0,3)) rows.push('尚未调阅 · '+f.title);
      const selected=book.files.filter(v=>v.title.split(' ↔ ').some(t=>subject.includes(t)) || subject.includes(v.source));
      for(const f of (selected.length?selected:book.files).slice(-3)) rows.push('远航档案 · '+f.title+' · '+f.source,...f.notes,...f.next);
    }
  }
  for(const r of reunions(scene,subject,s)) rows.push(r.who+' · '+r.label+(r.step?'。第一步 · '+r.step.label:''));
  for(const b of scene.bonds.filter(b=>identity.allows(b.id)).slice(0,6))
    rows.push('相处记录 · '+identity.label(b)+' · 好感 '+b.score+'。');
  for (const panel of scene.panels) {
    if(panel.id==='story' && scene.journal.current) for(const entry of scene.journal.current.entries.slice(-4)) rows.push('手记已核对 · '+entry);
    if(panel.id==='faith' && prayer) rows.push('你的回忆 · '+prayer.voice+(prayer.answer?'你说，“'+prayer.answer+'”':'')+prayer.mark);
    if(panel.id==='town' && scene.desk) for(const report of scene.desk.rosters) rows.push(report.place+'的下一班 · '+report.plan+'。'+
      report.team.map(t=>t.name+'在'+t.status+(t.tired?'，需要休息':'')).join('、')+'。');
    const lines=panel.id==='faith'?(faith?panel.lines.slice(-3):[]):panel.lines.slice(-4);
    for (const detail of lines) if(!personalVision.test(detail)) rows.push(panel.title+' · '+detail);
  }
  for (const d of recalled(scene,kit,subject)) rows.push('你的寄存记录 · '+d.name+'的'+d.part+'里存有'+d.stock.map(i=>i.name+' '+i.count+' 份').join('、')+'。');

  const summary=()=>heading+'\n'+rows.join('\n');
  const local=()=>{
    const own=last?.topic && !line?heading+'\n'+facts(scene,s,kit,last.text).join('\n'):summary();
    const view=status(s);
    return view.private?own+'\n你的视角 · '+view.private:own;
  };
  let options:Offer[]|undefined;
  const menu=()=>options??=choices(s,scene,kit,line);
  const v2=(s as {v2?:V2State}).v2;
  let cached:LinkedStat|undefined;
  let actList:ActEntry[]|undefined;
  const acts=():ActEntry[]=>actList??=[...menu().map((o,i)=>({id:'act.'+(i+1),label:o.label})),...(link.acts?.(menu().length)??[])];
  const stat=():LinkedStat=>cached??=link.statData?{...(link.statData as LinkedStat),_acts:acts()}:project({
    rev:link.rev??0,base:link.base??0,scene:sceneProjection(s,scene,kit,menu()),
    ...(link.registry?{registry:link.registry}:{}),...(link.partials?{partials:link.partials}:{}),
    ...(link.anchor?{anchor:link.anchor}:{}),...(v2?{v2}:{}),...(link.acts?{acts:acts()}:{}),
  });
  /** 现场参考：场景里的事实与可执行动作。只作材料，正文全部由模型写（K2）。 */
  function spatialOptions() {
    const hints:string[]=[];
    if(scene.templates.length) {
      hints.push('可提议 {"op":"explore","place":{"name":"店名","template":"模板编号","zones":[{"id":"房间编号","name":"房名","from":"entry","way":"up","style":"timber"}]}}。每处可附 creature、fixture。门面按现场方向填写。模板 '+JSON.stringify(scene.templates));
      hints.push('place.event 使用 motive、speaker、zone、on，标注需求、见面层、线索层和物件。');
    }
    if(scene.roomWays.length) {
      hints.push('相邻房间 {"op":"annex","annex":{"name":"房名","way":"方向","style":"地板"}}，可用方向 '+scene.roomWays.join('/')+'。');
      hints.push('新房用途表（仅供提案）· '+kit.rooms.map(r=>r.name+'('+r.levels.join('/')+'，'+r.styles.join('/')+')').join('、')+'。');
    }
    if(scene.shortcuts.length) hints.push('连通旧房 {"op":"shortcut","name":"已有房名"}。');
    if(scene.templates.length || scene.roomWays.length) {
      hints.push('方位 north/south/east/west/up/down。layout 可填 furniture、facing 和 rules（item、relation 如 leftOf 或 rightOf、target）。clues 使用 on、sign、leads。');
      hints.push('记号 '+kit.signs.map(x=>x.id).join('/')+'。动机 '+kit.errands.map(x=>x.id+'='+x.name).join('/')+'。');
    }
    if(scene.errands.length) hints.push('旧址委托为可选提议，现场确认可行后安排见面，尚未接单。');
    return hints;
  }
  const reference=()=>['<现场参考>',heading,...rows,...spatialOptions(),
    '可执行动作（用 {"op":"act","id":"act.N"}，带“可填”的动作把字段一并写上）',
    ...acts().map(a=>a.id+' '+a.label+(a.detail?' · '+a.detail:'')+(a.fields?' 〔可填 '+Object.entries(a.fields).map(([k,v])=>k+(Array.isArray(v)?'='+v.join('/'):'：'+v)).join('；')+'〕':'')),
    '</现场参考>'].join('\n');
  function include(page:Page) {
    if (page.mode==='local' && (privateTurn || !!status(s).private)) return false;
    if(personalVision.test(page.text) || personalVision.test(page.words??'')) return false;
    const action=page.offer?.action;
    if(page.words && (postal(page.words,scene) || sharedMemory.test(page.words)) || action?.type==='bond' ||
        action?.type==='choose' && correspondence(action.id) || quotedMail(s,page.text)) return false;
    const previous=identities(scene,page.words??'');
    return !previous.specified || !!identity.single && previous.single===identity.single;
  }
  // 一回合一次调用：共享分段＋现场参考＋所选前文＋本次意图。
  const prompt=(earlier:Page[])=>[
    '你在主持原创角色扮演《Soul Paradise》。',
    renderPrompt(stat(),{recent:[line,...earlier.map(p=>p.text)].join('\n')}),
    reference(),
    '<前文>\n'+earlier.filter(include).slice(-4).map(p=>(p.words?'旅人：'+p.words+'\n':'')+p.text.replace(/<world_ops>[\s\S]*?<\/world_ops>/g,'')).join('\n\n')+'\n</前文>',
    '<旅人本轮>\n'+(line || '（旅人没有说话，按眼下情形承接一段所见）')+'\n</旅人本轮>',
  ].join('\n\n');

  // 不能让补全替玩家在同名铺面或同室两门之间猜一扇。
  function askDoor(name:string,exit:string):Line|undefined {
    const {choices:doors}=plan(s,kit,{name},scene.here.lit && scene.here.source!=='stake');
    if(!doors) return;
    const cue=envelope(line).replace(/\s/gu,'');
    let selected=doors.filter(d=>cue.includes(d.label.replace(/\s/gu,'')) || cue.includes(d.exit));
    if(!selected.length) {
      const street=doors.filter(d=>cue.includes(d.street));
      const side=doors.filter(d=>{
        const at=wayName[d.side].slice(1);
        return cue.includes(at+'侧') || cue.includes(at+'门') || cue.includes('朝'+at);
      });
      selected=street.length && side.length?street.filter(d=>side.includes(d)):street.length?street:side;
    }
    if(selected.length===1 && selected[0]!.exit===exit) return;
    return {text:'请先选一处门址。'+doors.map(d=>d.label).join('、')+'。在「路线」的旧址里可逐一查看。'};
  }
  const lit=scene.here.lit && scene.here.source!=='stake';
  /** 结构化空间提案：新店、附室、近路与羁绊。 */
  function proposal(value:unknown):Line|undefined {
    if (!value || typeof value!=='object') return;
    if (fields(value,['bond']) && 'bond' in value) {
      const b=value.bond;
      if (!fields(b,['target','delta','words']) || typeof b.target!=='number' || !Number.isSafeInteger(b.target) || b.target<1 || b.target>scene.targets.length ||
        typeof b.delta!=='number' || !Number.isSafeInteger(b.delta) || !wordsOk(b.words)) return;
      const target=scene.targets[b.target-1]!;
      if(!identity.allows(target.id)) return;
      const action:Action={type:'bond',id:target.id,moment:target.moment,words:b.words,delta:b.delta};
      if(!resolve(structuredClone(s),action,kit).turn) return;
      const label='和'+identity.label(target)+'的互动 · '+target.score+' → '+(target.score+b.delta);
      return {text:'待确认 · '+label+'。'+b.words,offer:{action,label}};
    }
    if (scene.road && fields(value,['place','shortcut','annex'])) return;
    if (fields(value,['shortcut']) && 'shortcut' in value) {
      const request=value.shortcut;
      if (!fields(request,['name']) || typeof request.name!=='string') return;
      const wanted=sameName(request.name);
      const route=scene.shortcuts.find(r=>sameName(r.name)===wanted);
      return route?{text:'待确认 · '+route.label+'。',offer:{label:route.label,action:route.action}}:undefined;
    }
    if (fields(value,['annex']) && 'annex' in value) {
      if(!fields(value.annex,['name','way','style','access','layout','purpose','clue','event'])) return;
      const {existing,action,fallback}=planRoom(s,kit,value.annex,lit);
      if (existing) {
        const {step,name,id}=existing;
        if (!step || !menu().some(o=>o.action.type==='walk' && o.action.to===step.action.to)) return;
        const direct=scene.space.connections.some(c=>c.to===step.action.to && c.name===name);
        const label=direct?step.label:'去'+name+'，先'+step.label;
        return {text:'待确认 · '+label+'。',offer:{action:step.action,label,address:id}};
      }
      return action?roomProposal(scene.space.name,action,kit,fallback):undefined;
    }
    if (fields(value,['place']) && 'place' in value) {
      if(!fields(value.place,['name','exit','template','frontage','layout','zones','clues','creature','fixture','event'])) return;
      const result=plan(s,kit,value.place,lit);
      if(result.choices) return {text:'请先选一处门址。'+result.choices.map(d=>d.label).join('、')+'。'};
      if (result.existing) {
        const {name,id,exit}=result.existing;
        if(exit) {const clarify=askDoor(name,exit);if(clarify) return clarify;}
        if (id===s.at) return {text:'你已经在'+name+'。'};
        const routes=scene.routes.filter(r=>r.id===id && (!exit || r.exit===exit));
        if(routes.length>1) return {text:'请先选一处门址。'+routes.map(r=>r.label).join('、')+'。'};
        const [route]=routes;
        if(route?.step && resolve(structuredClone(s),route.step.action,kit).turn)
          return {text:'待确认 · '+route.label+'，先'+route.step.label+'。',offer:{action:route.step.action,label:route.step.label,address:route.address}};
        const nearby=scene.exits.filter(e=>e.id===id && (!exit || e.exit===exit));
        const gate=nearby.length===1?nearby[0]:undefined;
        const old=!route && gate && menu().find(({action:a})=>a.type==='go' && a.exit===gate.exit);
        return old?{text:'待确认 · '+old.label+'。',offer:old}:undefined;
      }
      const action=result.action;
      if (!action || !resolve(structuredClone(s),action,kit).turn) return;
      const label='在'+here(s).name+'旁寻找'+action.idea.name;
      const change=result.reason==='invalid_event'?'委托无法安排，保留原建筑。':result.fallback?'原方案无法落实，以下是替代方案。':'';
      return {text:change+'待确认 · '+label+'。'+describe(action.idea,kit).join(''),offer:{label,action,...(result.fallback?{fallback:true}:{})}};
    }
    if (fields(value,['choice','words']) && 'choice' in value && typeof value.choice==='number' && Number.isSafeInteger(value.choice) &&
        value.choice>=1 && value.choice<=menu().length) {
      const offer=menu()[value.choice-1]!;
      const move=offer.action;
      if(!offer.address && move.type==='go' && move.exit) {
        const door=scene.routes.find(r=>r.exit===move.exit);
        const clarify=door && askDoor(door.name,move.exit);
        if(clarify) return clarify;
      }
      if ('words' in value) {
        const a=offer.action,words=value.words;
        if (a.type!=='choose' || !wordsOk(words) || typeof words!=='string' || !line.includes(words)) return;
        const action={...a,words};
        if (!resolve(structuredClone(s),action,kit).turn) return;
        return {text:'待确认 · '+offer.label+'。'+(correspondence(a.id)?'信上写着':'你说')+'，“'+words+'”',offer:{...offer,action}};
      }
      return {text:'待确认 · '+offer.label+'。',offer};
    }
  }
  function person(who:string) {
    const target=scene.targets.find(t=>t.id===who);
    const job=scene.job?.id===who?scene.job:null;
    const member=scene.party.find(p=>p.id===who && p.sight && p.alive);
    if(!target && !member && !job) return;
    const art=job?.art??member?.art;
    return art!==undefined?{id:who,name:target?.name??member?.name??job!.person,art,guest:!!member?.guest}:undefined;
  }
  const same=(a:string,b:string)=>!!a && !!b && sameName(a)===sameName(b);
  /** 把一条 op 换成旧引擎的动作。没有对应的交给领域规则（J1 总线）。 */
  function toAction(op:WorldOp):Action|undefined {
    const text=(v:unknown)=>typeof v==='string'?v:'';
    switch(op.op) {
      case 'act': {
        const n=Number(text(op.id).replace(/^act\./,''));
        const o=Number.isSafeInteger(n)?menu()[n-1]:undefined;
        if(!o) return;
        const words=text(op.words);
        return words && o.action.type==='choose' && wordsOk(words)?{...o.action,words}:o.action;
      }
      case 'move': {
        const to=text(op.to);
        const exit=scene.exits.find(e=>e.id===to || e.exit===to || same(e.name,to) || same(scene.routes.find(r=>r.exit===e.exit)?.label??'',to));
        if(exit) return exit.action;
        const c=scene.space.connections.find(c=>c.to===to || same(c.name,to));
        if(c) return {type:'walk',to:c.to};
        const r=scene.routes.find(r=>(r.id===to || same(r.label,to)) && r.step);
        if(r?.step) return r.step.action;
        const m=scene.space.marks.find(m=>same(m.name,to));
        if(m) return {type:'walk',to:m.front.key};
        const p=scene.space.parts.find(p=>p.id===to || same(p.name,to));
        return p?{type:'walk',to:p.front.key}:undefined;
      }
      case 'light': return Boolean(op.on)!==s.on?{type:'lamp'}:undefined;
      case 'rest': return op.until && scene.canStay?{type:'rest',until:'dawn'}:{type:'rest'};
      case 'plant': return scene.wilderness?.action??undefined;
      case 'work': {
        const shift=scene.supply?.shift;
        return shift && (op.job===shift.id || same(text(op.job),shift.name))?{type:'shift',id:shift.id}:undefined;
      }
      case 'buy': {
        const item=inventory(s,kit).find(i=>i.id===op.item || same(text(op.item),i.name));
        return item && scene.supply?{type:'supply',id:item.id}:undefined;
      }
      case 'use_item': {
        const item=inventory(s,kit).find(i=>i.id===op.item || same(text(op.item),i.name));
        return item?.charges?{type:'use',id:item.id}:undefined;
      }
      case 'fight': return scene.trouble?.foe?{type:'fight',move:'enter'}:undefined;
      case 'attack': return scene.trouble?.foe?.phase==='active'?{type:'fight',move:'pulse'}:undefined;
      case 'guard': return scene.trouble?.foe?.phase==='active'?{type:'fight',move:'guard'}:undefined;
      case 'flee': return scene.trouble?.foe?.phase==='active'?{type:'fight',move:'leave'}:undefined;
      case 'explore': return proposal({place:op.place})?.offer?.action;
      case 'annex': return proposal({annex:op.annex})?.offer?.action;
      case 'shortcut': return proposal({shortcut:{name:op.name}})?.offer?.action;
      case 'attitude': {
        const target=scene.targets.find(t=>t.id===op.who);
        const words=text(op.why)||'记下刚才的互动';
        return target && wordsOk(words)?{type:'bond',id:target.id,moment:target.moment,words,delta:Number(op.delta)}:undefined;
      }
    }
    return undefined;
  }
  /** 不可逆的动作走确认。 */
  const risky=(a:Action)=>a.type==='plant';
  function interpret(text:string):Line {
    const value=text.trim().startsWith('{')?parse(text):null;
    // 地图端的结构化提案按固定字段核对。
    if(value && typeof value==='object' && !('op' in value) &&
        ['place','annex','shortcut','choice','bond'].some(k=>Object.hasOwn(value,k))) {
      const line=proposal(value);
      if(line) return line;
      const directions=scene.roomWays.map(side=>wayName[side]).join('、');
      const hint='annex' in value
        ? !lit?'这里太暗，先点亮提灯，再辨认门牌。':directions?'可以试试'+directions+'。':''
        :'';
      return {text:hint+summary(),corrected:true};
    }
    const reply=parseReply(text);
    const prose=sanitizeProse(reply.prose);
    const linked=stat();
    const pools={...(linked._ids??{}),...availableIds(linked)};
    pools.acts=acts().map(a=>a.id);
    const lookupNames:Record<string,string>={...(linked._names??{})};
    for(const p of linked.present) if(p.id && p.name) lookupNames[p.id]??=p.name;
    for(const p of linked.party) if(p.id && p.name) lookupNames[p.id]??=p.name;
    const {accepted,verdicts}=normalizeOps(reply.found?reply.ops:[],{pools,stage:stageOf(linked),rev:linked._rev,acts:acts(),
      ...(Object.keys(lookupNames).length?{names:lookupNames}:{}),...(link.registry?{registry:link.registry}:{}),...(link.known?{known:link.known}:{})});
    if(!reply.found) verdicts.push({op:'world_ops',ok:false,why:'这一轮没有附世界变动，只过时间',rev:linked._rev});
    else if(reply.issues.includes('unparsable')) verdicts.push({op:'world_ops',ok:false,why:'世界变动无法解析，只过时间',rev:linked._rev});
    const settle:Action[]=[],pending:PendingConfirm[]=[],hooks:Hook[]=[];
    let offer:Offer|undefined,speaker:Speaker|undefined;
    let trial=structuredClone(s);
    for(const item of accepted) {
      const {op}=item;
      if((op.op==='face' || op.op==='talk') && !speaker) {
        const who=person(String(op.who));
        const expression=op.op==='face' && isExpression(op.expression)?op.expression:'neutral';
        if(who) speaker={...who,expression};
      }
      const action=toAction(op);
      if(item.tier===2 || action && risky(action)) {
        const say=item.spec.label+(action && risky(action) && scene.wilderness?.preview?' · '+scene.wilderness.preview.location:'');
        pending.push({id:'cf.'+(pending.length+1),op,say,expires:3,createdRev:linked._rev});
        if(action && !offer) offer={action,label:say};
        continue;
      }
      if(!action) continue;
      const attempt=structuredClone(trial);
      const result=resolve(attempt,action,kit);
      if(result.turn) {trial=attempt;settle.push(action);}
      else verdicts.push({op:op.op,ok:false,why:'现场无法执行（'+result.reason+'）',rev:linked._rev,tier:1});
    }
    // 视角：在场者不该知道旅人的独见。不否决正文，下一轮提醒（K4 降级）。
    const view=status(s);
    if(view.private) {
      const secret=plain(view.private);
      const quoted=[...prose.matchAll(/[“「"]([^”」"]{4,})[”」"]/gu)].map(m=>plain(m[1]!));
      if(quoted.some(q=>q.length>=4 && secret.includes(q.slice(0,Math.min(12,q.length)))))
        hooks.push({id:'h.perspective',kind:'perspective',must:true,text:'在场的人看不见旅人的独见，并不知道那些细节，正文须让他们按自己看到的举止反应'});
    }
    const note=consistencyNote(prose,accepted.map(a=>a.op));
    if(note) verdicts.push({op:'note',ok:false,why:note,rev:linked._rev});
    const ops=accepted.map(a=>a.op);
    return {
      text:prose || summary(),
      ops,opsHash:hashOps(ops),textHash:hashText(prose),
      ...(settle.length?{settle}:{}),...(pending.length?{pending}:{}),...(verdicts.length?{verdicts}:{}),...(hooks.length?{hooks}:{}),
      ...(offer?{offer}:{}),...(speaker?{speaker}:{}),
    };
  }
  // 迁档：发言人必须是当页现场的人，表情是合法写法；正文自由，不再逐条还原事实。
  function validSpeaker(page:Page) {
    const who=page.speaker;
    if (page.ops) {
      const signed=page.ops.find(op=>(op.op==='face'||op.op==='talk') && person(String(op.who)));
      if (who?.id!==signed?.who) return false;
      if (who && signed && who.expression!==(signed.op==='face' && isExpression(signed.expression)?signed.expression:'neutral')) return false;
    }
    if(who===undefined) return page.mode!=='local' || page.text===local();
    if(page.mode==='local' || !fields(who,['id','name','art','guest','expression']) || !isExpression(who.expression)) return false;
    const match=person(who.id);
    return !!match && match.art===who.art && match.guest===who.guest &&
      (match.name===who.name || scene.targets.some(t=>t.id===who.id && identity.label(t)===who.name));
  }
  const guests=scene.party.filter(p=>p.guest && p.sight && p.alive && identity.allows(p.id) &&
    (identity.single===p.id || p.joined && !mail && !faith));
  return {prompt,interpret,local,menu,acts,validSpeaker,reference,stat,
    guests:guests.map(p=>({...p,name:identity.label(p)}))};
}
