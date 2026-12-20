import { following } from './party.ts';
import type { World } from './rules.ts';
import type { SiteId } from './region.ts';
import { chargeFaith, giftCosts, miracleCosts } from './sanity.ts';
import { transfer, type Transfer } from './souls.ts';
import { maximum, vigorOf } from './abilities.ts';

// 名号的流传、真正的来历、能做到的事各有用途。真身只在世界账里，回应不等于确认身份。
export type Patron = 'listener'|'harbor'|'redbell'|'player';
type Voice = {
  title:string; spread:'wide'|'secret'; identity:'deity'|'nightKing'|'mortal'|'traveller';
  powers:(PrayerAction['rite']|'gate')[];
};
const patrons:Record<Patron,Voice> = {
  listener: { title:'垂听者', spread:'wide', identity:'deity', powers:['echo'] },
  harbor: { title:'闭港圣母', spread:'secret', identity:'nightKing', powers:['veil','stare'] },
  redbell: { title:'红钟', spread:'wide', identity:'mortal', powers:['signal'] },
  player: { title:'撑住天的那双手', spread:'secret', identity:'traveller', powers:['gate'] },
};
export type Devotion = {type:'devote';to:Exclude<Patron,'player'>;change:1|-1};
export type PrayerAction = {type:'pray';rite:'echo'|'veil'|'stare'} |
  {type:'pray';rite:'signal';offer:boolean;words:string};
export type Evidence = {type:'evidence';clue:'knot'|'chime'|'gate'};
export type GateMark='press'|'lift'|'blight'|'gift';
export type ResponseAction = {type:'respond';id:string} & (
  {choice:'speak'|'ask';words:string} | {choice:'silent'|'decline'|GateMark}
);
export const depthNames=['未信','浅信','虔信','深信'];
const urges:Record<Patron,readonly string[]>={
  listener:['会不由自主地留心人群里的私语。','每当旁人压低声音，就很想走近些听清。','几乎无法忍受秘密，连沉默也像一句隐瞒。'],
  harbor:['有些在意旁人的视线。','更愿意待在别人看不到的地方。','连画中人的目光也灼得皮肤发疼，想把那些眼睛都蒙上。'],
  redbell:['对迟来的回话有些着急。','越来越不愿意等人把话讲完。','稍许迟疑也像蓄意轻慢，一阵怒气直冲胸口。'],
  player:['不自觉地替人把着门。','总想先问清每个进门人的来历。','越来越想替别人决定谁有资格进门。'],
};
export function isPatron(id:unknown):id is Patron {
  return typeof id==='string' && Object.hasOwn(patrons,id);
}
export function isDevotionTarget(id:unknown):id is Devotion['to'] {
  return isPatron(id) && id!=='player';
}

export function influence(world:World,id:string) {
  const faith=world.lives[id]?.faith??{};
  return Object.entries(faith).flatMap(([key,depth])=> {
    if (!depth || !isPatron(key)) return [];
    return [patrons[key].title+' · '+depthNames[depth]+'。'+urges[key][depth-1]];
  });
}

export function devote(world:World,action:Devotion) {
  const player=world.lives.player;
  const {to,change}=action;
  if (!player?.alive || !isDevotionTarget(to) || (change!==1 && change!==-1)) return 'invalid_action';
  if (!proofOf(world,to) && !player.faith?.[to]) return 'no_proof';
  const faith=player.faith??={};
  const next=(faith[to]??0)+change;
  if (next<0 || next>3) return 'faith_limit';
  if (next===0) delete faith[to];
  else faith[to]=next;
}

export function devotionText(action:Devotion) {
  return '你'+(action.change>0?'加深':'放淡')+'了对'+patrons[action.to].title+'的信仰。';
}
type Proof = { kind:'title'|'token'|'link'|'deed'; clue:string };
type Prayer = {
  id:string; sender:string; recipient:Patron; channel:'prayer'|'ritual'|'spell'; proof:Proof;
  tick:number; place:SiteId; words:string; offering:number; rite:PrayerAction['rite']|'gate';
  outcome:'silent'|'gift'|'blight'|'exchange'|'waiting'|'declined'|'answered';
  costs:{prayer:number;gift:number}; sign?:string;
  question?:{tick:number;words:string;fragment:string};
  reply?:{tick:number;choice:ResponseAction['choice'];words:string};
  transfer?:Transfer;
};
export type PrayerBook = {
  voices:typeof patrons; proofs:Partial<Record<Patron,Proof>>; history:Prayer[];
  veil?:string; forgotten?:string; notice?:string;
  gate?:GateMark;
};

function bookOf(world:World):PrayerBook {
  return world.prayers??={voices:structuredClone(patrons),proofs:{},history:[]};
}

export function proofOf(world:World,to:Patron):Proof|undefined {
  return to==='listener' ? {kind:'title',clue:'垂听者'} : world.prayers?.proofs[to];
}

export function gather(world:World,action:Evidence) {
  if (!world.lives.player?.alive) return 'invalid_action';
  if (action.clue==='gate') {
    if (world.region?.at!=='bridge' || !world.lives.witness?.alive) return 'out_of_reach';
    const book=bookOf(world);
    if (book.proofs.player) return 'unchanged';
    const vigor=vigorOf(world);
    if (vigor.stamina<1) return 'exhausted';
    vigor.stamina--;
    world.vigor=vigor;
    book.proofs.player={kind:'deed',clue:'替守卫托住东桥侧闸，掌心被门钉压出七道浅痕'};
    return;
  }
  if (action.clue==='chime') {
    if (world.region?.at!=='bridge' || !world.lives.witness?.alive) return 'out_of_reach';
    const book=bookOf(world);
    if (book.proofs.redbell) return 'unchanged';
    book.proofs.redbell={kind:'link',clue:'守卫传授的三短一长传讯术'};
    return;
  }
  if (action.clue!=='knot') return 'invalid_action';
  if (world.region?.at!=='camp') return 'out_of_reach';
  const book=bookOf(world);
  if (book.proofs.harbor) return 'unchanged';
  book.proofs.harbor={kind:'token',clue:'七户船家打的闭眼船结'};
}

function petition(world:World,input:Pick<Prayer,'sender'|'recipient'|'proof'|'channel'|'rite'|'tick'|'words'|'offering'>) {
  const book=bookOf(world);
  const speaker=world.lives[input.sender]!;
  const depth=speaker.faith?.[input.recipient]??0;
  const event:Prayer={
    ...input,id:'plea-'+(book.history.length+1),place:input.sender==='witness'?'bridge':world.region!.at,outcome:'silent',
    costs:{prayer:speaker.sanity ? 1+depth : 0,gift:0},
  };
  book.history.push(event);
  return { event, heard:book.voices[input.recipient].powers.includes(input.rite) };
}

// 沿用强化后的生命上限衡量旅人能否托起这扇闸。信徒人数、称号与当前理智都不决定实力。
export function canBearGate(world:World) {
  return !!world.lives.player?.alive && maximum(world).hp>=10;
}

export function hearGate(world:World) {
  const proof=proofOf(world,'player');
  if (!proof || !canBearGate(world) || !world.lives.witness?.alive) return;
  const book=bookOf(world);
  if (book.history.some(p=>p.recipient==='player')) return;
  const {event,heard}=petition(world,{sender:'witness',recipient:'player',proof,channel:'prayer',rite:'gate',offering:0,
    tick:world.region!.ticks,words:'撑住天的那双手，今晚能不能把门压下来？外面有东西在学我父亲说话。'});
  if (heard) event.outcome='waiting';
  chargeFaith(world,'witness',event.costs);
}

export function incoming(world:World) {
  return world.prayers?.history.find(p=>p.recipient==='player' && p.outcome==='waiting');
}

export function heardWords(world:World,viewer:string) {
  const request=world.prayers?.history.findLast(p=>p.recipient==='player');
  if (!request) return [];
  if (viewer==='player' && request.outcome==='waiting') {
    return ['有人从你掌心里面敲了七下。你只听见喘息和门外另一双手的敲击。', '“'+request.words+'”',
      ...(request.question?['你问道：“'+request.question.words+'”',request.question.fragment]:[])];
  }
  if (viewer===request.sender) {
    if (request.reply) return [request.reply.words];
    return ['你刚才向撑住天的那双手祈求。“'+request.words+'”',
      ...(request.question?['掌心有人追问。“'+request.question.words+'”']:[])];
  }
  return [];
}

const gateSigns:Record<GateMark,string>={
  press:'门楣里的指骨一节节合拢，侧闸落地，门外的声音停了。',
  lift:'门楣里伸出一排指骨，将侧闸托起。门槛内外各多了一行湿脚印。',
  blight:'门楣上的指骨相互咬合，侧闸卡在半空。每逢有人经过，门就学着那个人的声音叩响。',
  gift:'门楣里伸出三根细长的指骨，各放下一份魂。门房收到了 3 份魂。',
};

export function gateSignsAtBridge(world:World) {
  const signals:string[]=[];
  const mark=world.prayers?.gate;
  if (mark) signals.push(gateSigns[mark]);
  if (world.lives.witness?.alive && world.lives.witness.faith?.player) {
    signals.push('守卫替赶路的客人扶住门，请他们先一个个报上名字。');
  }
  return signals;
}

function alterGate(world:World,event:Prayer,choice:GateMark) {
  const person=world.lives[event.sender]!;
  if (choice==='gift') {
    const reason=remit(world,event,'gatehouse',3);
    if (reason) return reason;
    event.outcome='gift';
    event.costs.gift=person.sanity ? giftCosts.medium : 0;
    chargeFaith(world,event.sender,{gift:event.costs.gift});
  } else {
    const player=world.lives.player!;
    const miracle=choice==='blight'?miracleCosts.medium:miracleCosts.small;
    if (player.sanity && player.sanity.current<miracle) return 'low_sanity';
    chargeFaith(world,'player',{miracle});
    event.outcome=choice==='blight'?'blight':'answered';
  }
  if (choice!=='blight') (person.faith??={}).player=Math.max(1,person.faith?.player??0);
  bookOf(world).gate=choice;
  event.reply={choice,tick:world.region!.ticks,words:gateSigns[choice]};
}

export function respond(world:World,action:ResponseAction) {
  const request=incoming(world);
  if (!request || request.id!==action.id || !canBearGate(world)) return 'unheard';
  const tick=world.region!.ticks;
  const {choice}=action;
  if (choice!=='silent' && !world.lives[request.sender]?.alive) return 'unheard';
  if (choice==='ask' || choice==='speak') {
    if (!validWords(action.words)) return 'invalid_action';
    if (choice==='ask') {
      if (request.question) return 'already_asked';
      request.question={tick,words:action.words.trim(),fragment:'门里传来一声抽气。门外的声音也跟着抽了一口气，晚了半拍。'};
      return;
    }
    request.outcome='answered';
    request.reply={choice,tick,words:action.words.trim()};
  } else if (choice==='silent' || choice==='decline') {
    request.outcome=choice==='silent'?'silent':'declined';
    request.reply={choice,tick,words:choice==='silent'?'掌心的敲击停了。没有回音。':'掌心传来一句话。“这一次，我不能替你决定。”'};
  } else if (choice==='press' || choice==='lift' || choice==='blight' || choice==='gift') {
    return alterGate(world,request,choice);
  } else return 'invalid_action';
}

export function responseNote(world:World,action:ResponseAction) {
  const event=world.prayers!.history.find(p=>p.id===action.id)!;
  if (action.choice==='ask') return '你问道：“'+event.question!.words+'”\n\n'+event.question!.fragment;
  return action.choice==='speak'?'你向掌心低语。“'+event.reply!.words+'”':event.reply!.words;
}

// 沿途祈祷与赶路在同一段内结算。此处只登记实际发生的事，理智交给当段统一扣。
export function listenAtArch(world:World,tick:number) {
  const {event,heard}=petition(world,{
    sender:'player',recipient:'listener',channel:'prayer',rite:'echo',tick,offering:0,
    proof:proofOf(world,'listener')!,words:'请让我再听一次桥下最后获答的祈声。',
  });
  if (heard && event.place==='arch' && !world.echo) {
    world.echo={receivedAt:tick,words:'别解开最后一根绳。桥下还有人。'};
    event.outcome='gift';
    event.sign='水珠里的薄鳃睁开无数眼睛。你得到了回声。\n\n“'+world.echo.words+'”';
    if (world.lives.player!.sanity) event.costs.gift=giftCosts.medium;
  }
  return event.costs;
}

export function validWords(value:unknown):value is string {
  return typeof value==='string' && !!value.trim() && value.isWellFormed() &&
    !/[\u0000-\u001f\u007f]/.test(value) && [...value].length<=120;
}

function remit(world:World,event:Prayer,to:'belfry'|'gatehouse',amount:number) {
  if (Object.hasOwn(world.lives,to) || Object.hasOwn(world.devices,to)) return 'invalid_target';
  world.balances[to]??=0;
  const movement={from:'jug',to,amount};
  const reason=transfer(world,movement);
  if (reason) return reason;
  event.transfer=movement;
}

function signal(world:World,action:Extract<PrayerAction,{rite:'signal'}>) {
  const proof=proofOf(world,'redbell');
  if (!proof) return 'no_proof';
  if (!validWords(action.words) || typeof action.offer!=='boolean') return 'invalid_action';
  const book=bookOf(world);
  const {event,heard}=petition(world,{sender:'player',recipient:'redbell',proof,channel:'spell',rite:'signal',
    tick:world.region!.ticks,words:action.words.trim(),offering:action.offer?1:0});
  if (action.offer && heard && world.lives.witness?.alive) {
    const reason=remit(world,event,'belfry',1);
    if (reason) return reason;
    event.outcome='exchange';
    event.sign='每一口小钟都龇开了牙。钟楼收去壶中 1 份魂，桥头守卫听见了你的话。';
    book.notice=event.words;
  }
  chargeFaith(world,'player',event.costs);
}

export function pray(world:World,action:PrayerAction) {
  const player=world.lives.player;
  if (!player?.alive) return 'invalid_action';
  const tick=world.region!.ticks;
  if (action.rite==='signal') return signal(world,action);
  if (action.rite==='echo') {
    chargeFaith(world,'player',listenAtArch(world,tick));
    return;
  }
  if (action.rite!=='veil' && action.rite!=='stare') return 'invalid_action';
  const proof=proofOf(world,'harbor');
  if (!proof) return 'no_proof';
  const book=bookOf(world);
  const eyesClosed=action.rite==='veil';
  const granted=book.history.some(p=>p.recipient==='harbor' && p.sender==='player' && p.outcome==='gift');
  const {event,heard}=petition(world,{
    sender:'player',recipient:'harbor',channel:'ritual',rite:action.rite,proof,tick,offering:0,
    words:eyesClosed?'我已闭上眼。请遮住归船。':'我偏要睁开眼，看清船底的东西。',
  });
  if (heard) {
    if (eyesClosed && !granted) {
      event.outcome='gift';
      event.sign='船结的绳股长出两排纤毛。它们一合，水里的你便不见了。避目会替你躲过一次伤害。';
      event.costs.gift=player.sanity ? giftCosts.small : 0;
      book.veil=event.id;
    } else if (!eyesClosed && !book.forgotten && following(world,'night')) {
      event.outcome='blight';
      event.sign='水下那道眼睑向上翻开。同行者望着你，像在看一个陌生人。下一拍，他会认不出你。';
      book.forgotten=event.id;
    }
  }
  chargeFaith(world,'player',event.costs);
}

function effectsOf(book:PrayerBook|undefined) {
  const effects:string[]=[];
  if (book?.veil) effects.push('避目尚在，会挡下一次伤害。');
  if (book?.forgotten) effects.push('下一拍，同行者会认不出你。');
  return effects;
}

// 旅人的日志只抄已知称呼与亲见的凭据。收听时不知道发话者的姓名、位置、理智或真身。
export function faithView(world:World) {
  const faith=world.lives.player?.faith??{};
  const book=world.prayers;
  const voices=(['listener','harbor','redbell'] as const).flatMap(id=>{
    const depth=faith[id]??0;
    const proof=proofOf(world,id);
    if (!proof && !depth) return [];
    const {title,spread}=(book?.voices??patrons)[id];
    return [{id,title,spread,proof:proof?.clue??'旧识',depth,level:depthNames[depth],
      feeling:depth ? urges[id][depth-1] : null}];
  });
  const request=incoming(world);
  const deed=proofOf(world,'player');
  return {
    voices,effects:effectsOf(book),daily:dailyFaith(faith),
    deed:deed ? {clue:deed.clue,ready:canBearGate(world),
      received:!!request || !!book?.history.some(p=>p.recipient==='player' && p.reply)} : null,
    pending:request ? {id:request.id,words:request.words,question:request.question?.words??null,
      fragment:request.question?.fragment??null} : null,
  };
}

// 只回忆自己学过、经历过的事。学咒和托闸时遇到的人不能据此认作掌心里的祈祷者。
export function prayerMemories(world:World) {
  const memories:string[]=[];
  if (proofOf(world,'redbell')) memories.push('你学过向红钟报信的咒文，三短一长。');
  if (proofOf(world,'harbor')) memories.push('你知道闭港圣母的称呼，会打七户船家的闭眼船结。');
  if (proofOf(world,'player')) memories.push('替人托闸时，门钉在你手上压出了七道浅痕。');
  if (world.echo) memories.push('你已得过一次回声。');
  return [...memories,...effectsOf(world.prayers)];
}

export function dailyFaith(faith:Record<string,number>|undefined) {
  return Object.values(faith??{}).reduce((sum,depth)=>sum+depth,0);
}
