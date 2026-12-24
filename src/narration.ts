import { plainLabel } from './guests.ts';
import { suggestionPrompt, type Suggestion } from './bonds.ts';
import type { Branch, Turn } from './ledger.ts';
import type { Action, World } from './rules.ts';
import { isSite, observe, sites } from './region.ts';
import { catalog, yaw, type Furniture } from './layout.ts';
import { kit } from './abilities.ts';
import { devotionText, influence, prayerMemories } from './faith.ts';

import { partyName, type Viewer } from './party.ts';
export type { Viewer };
export type Page = Branch & {
  viewer?: Viewer;
  pageId: string;
  version: number;
  actionId: string | null;
  text: string;
  words?: string;
  replyTo?: string;
  requests: number;
  mode: 'local' | 'model' | 'tavern';
  tokens?: number;
  suggestion?: Suggestion;
};

function orientation(angle:number) {
  if (angle%45===0) return ['南','西南','西','西北','北','东北','东','东南'][angle/45];
  const sides=['南','西','北','东','南'];
  const quadrant=Math.floor(angle/90), remainder=angle%90;
  const [a,b]=remainder<45 ? [quadrant,quadrant+1] : [quadrant+1,quadrant];
  return sides[a]!+'偏'+sides[b]+' '+Math.min(remainder,90-remainder)+'°';
}

export function describe(action?: Action, turn?: Turn) {
  const line=describeAction(action,turn);
  const dawn=turn?.dawn;
  if (!dawn || turn?.fallen) return line;
  const change=dawn.first?'旧街第一次迎来日出。早餐摊搬到了桥那头，第一班人提早两个钟头出城。':'';
  const cut=dawn.auto?'后勤组改走坡道，停下货梯，留下了饭钱和灯油。':dawn.shortfall?'货梯缺 '+dawn.shortfall+' 份，今天停运。':'';
  const account=dawn.reserve===undefined?'':'仓库余 '+dawn.reserve+' 份。'+cut;
  return line+'\n\n'+change+account;
}

function describeAction(action?: Action, turn?: Turn) {
  if (!action) return '你推开了灰港食堂的木门。';
  if (action.type==='encounter' || turn?.encounter) return (turn?.encounter??[]).join('')+(turn?.fallen?'你倒在渐暗的灯影里。':'');
  if (turn?.fallen) return '最后一点光在眼前暗了下去。你倒在了这里。';
  switch (action.type) {
    case 'chest': {
      if ('amount' in action) return action.move==='deposit' ? '你把 '+action.amount+' 份魂存进了木箱。' :
        '你从木箱取回了 '+action.amount+' 份魂。';
      return {
        trace:'你对照地板上的压痕拨正灯盘。木箱边垂下来一只铜环。',
        search:'你花了半小时摸清夹层里的轮齿。灯盘转到位，一只铜环落在手里。',
        reflect:'桌上的白陶碗映出了箱底的灯纹。你顺着倒影拨正灯盘，铜环轻轻碰了一下木板。',
        light:'你拉了一下铜环。木箱里少了一份魂，回程灯亮了，能照这间屋四段。',
      }[action.move];
    }
    case 'tram': return action.move==='send' ?
      '你翻过车票，把壶里的 1 份魂交给吊篮。半小时后，灰港仓库收到了这份魂。你仍在索桥平台。' :
      '车票上多了个小孔。半小时后，缆车停在了'+(action.from==='camp'?'索桥平台':'营火')+'。';
    case 'shade': return {
      start:'你在营火边领走熏黑的铜边灯罩。灰港仓库已留出 1 份魂作运费。',
      cancel:'你把灯罩挂回营火旁。预留的 1 份魂退回灰港仓库。',
      deliver:'诺尔接过灯罩，开始清洗。半小时后他会动身，再走三段送到营火。',
      sign:'你在营火签收了洗净的灯罩。预留的 1 份魂已付进随身壶。',
    }[action.move];
    case 'bond': return turn?.bond??'你翻开了结缘记录。';
    case 'party': return plainLabel(turn?.guest??'同行者')+(action.move==='join'?'加入了队伍。':'留在'+(turn?.place??'这里')+'等你。');
    case 'guest': return action.move==='rejected' ? '来客名单没有变动。' :
      action.move==='remove' ? plainLabel(turn?.guest??'来客')+'已经离开，来客名单里还留着旧页。' :
      action.move==='update' ? '你为'+plainLabel(action.identity.name)+'换了一页新的来客记录。' :
      '食堂的来客名单添了一个名字。'+plainLabel(action.identity.name)+'在炉边留了座。';
    case 'mail': return action.move==='chime'?turn?.prayer??'你静下来追踪铃声。':
      action.move==='send' ? '你把白麻灯芯压进邮箱，夹进一封信。\n\n“'+action.words+'”' :
      action.move==='take' ? '你从邮箱里取出一枚银背镜片，仔细收进背包。' :
      '镜片嵌进灯槽，脚下的雪上忽然亮起一长串脚印。';
    case 'delegate': return action.on?'你把排班表交给了后勤组。若仓库付不起货梯，他们会先保住三餐和灯火。':'后勤组交回排班表。供给照旧，往后由你决定去留。';
    case 'lodge': return '你和四位桥工把登记厅的后间改成了宿舍。旧木架晾起四床被子，东桥照旧开猎。';
    case 'settlement': {
      if (action.order==='outpost') return '第一班人把木板和干粮送到桥那头，支起蓝棚。前哨有人轮值，旧街仍在永夜里。';
      if (action.order==='keep' && turn?.priorEast==='wild') return '住户搬回食堂，登记厅的后间腾了出来。四枚钥匙又摆回了窗台。';
      if (action.order==='keep') return turn?.priorEast==='outpost' ?
        '你撤回前哨，猎队照旧在近桥交班。今夜，食堂还得收桌铺床。' :
        '最后一户搬回食堂。旧街重归永夜，早餐摊回到内街，近桥重新开猎。';
      const terms={
        expand:'市政厅决定照常开货梯，用仓库补足每日缺口。',
        save:'货梯停了。搬运工另找出路，每天省下 60 份魂。',
        trade:'邻城换得长期通行权，答应每天送来 70 份魂。',
      };
      return terms[action.order]+(turn?.priorEast==='outpost' ?
        '住户接过钥匙，旧街和桥下从此不再自然生怪。天要到下个清晨才亮。':'');
    }
    case 'devote': return devotionText(action);
    case 'respond': return turn?.prayer??'你听着掌心的敲击声。';
    case 'pray': return turn?.prayer??'你发出了一次祈求。';
    case 'evidence': return action.clue==='gate' ? '你替守卫托起东桥侧闸。他带着孩子们穿过闸下，门钉在你掌心留下七道浅痕。' :
      action.clue==='chime' ? '守卫教你敲出三短一长。念着这段咒文，红钟就能替人报信。' :
      '你学会了七户船家的闭眼船结。绳尾藏着一个称呼，闭港圣母。';
    case 'track': return turn?.track ? '你循着'+turn.track+'留下的痕迹望去。' : '你沿着另一道痕迹望去。';
    case 'invoke': return {
      wisp:'萤石从壶里吸去一份魂。萤火聚在脚边，能在此地照亮两段路程。',
      tide:'你唤起治愈潮汐，绳结渗出清凉的水，疲惫随潮声退去。',
      bell:'迟来的钟只响了这一次。下次提灯走过半小时，灯油不会减少。',
      wind:'你握住吊坠，一阵风吹响了附近的金属。',
    }[action.item];
    case 'equip': return action.item ? '你换上了' + kit[action.item].gear + '。' : '你收起了随身装备。';
    case 'lid': return action.open ? '你掀开铜扣。箱盖靠着铰链立了起来。' : '你合上木箱，扣好锁扣。';
    case 'arrange': return '你把' + catalog[action.id as Furniture].name + '摆好，正面朝' + orientation(yaw(action)) + '。';
    case 'escort': return plainLabel(turn?.guest??'同行者')+'牵住了你的袖口，一路领你跨回聚落。';
    case 'segment': return turn?.memory?'你卸下背包，想起了'+plainLabel(turn.memory)+'，坐下来歇了半个钟头。':
      action.activity === 'help' ? plainLabel(turn?.guest??'同行者')+'守在你身旁，陪你坐了半个钟头。'
      : action.activity === 'rest' ? '你卸下背包，坐下来歇了半个钟头。' : '你屏息循着异响搜寻，半个钟头过去了。';
    case 'travel':
      if (action.prayer) {
        const ask = '你沿木梯走进拱洞，向垂听者求问桥下最后的祈声。';
        return ask + (turn?.echo ? '水珠里有无数眼睛同时睁开。你得到了回声。\n\n“' + turn.echo + '”' : '这一次没有回应。');
      }
      return isSite(action.to) ? '你来到' + (turn?.place??sites[action.to].name) + '。' + (turn?.prayer ? '\n\n'+turn.prayer : '') : '';
    case 'lamp': return action.on ? '你拧亮了提灯。' : '你压下灯芯，收起了灯。';
    case 'bowl': return action.take ? '你用旧布包好白陶碗，收进了背包。' : '你把白陶碗摆在桌上。碗沿磕了一小道口子。';
    case 'transfer': return action.to === 'pot'
      ? `你沿锅沿倒入 ${action.amount} 份魂。汤面漾开一圈金光。`
      : `你从锅里舀回 ${action.amount} 份魂。`;
    case 'eat': return action.amount ? `你喝了含有 ${action.amount} 份魂的热汤。` : '酥皮一碰就碎。甜味留在嘴里，饥饿却没有消退。';
    case 'power': return '你给灯添了 ' + action.amount + ' 份魂，灯芯亮了起来。';
    case 'enhance': return '你将魂融入身体，指尖渐渐暖了起来。';
    case 'death': return '你摘下了最后一枝薄荷，叶脉里凝出一点微光。';
    case 'pickup': return '薄荷叶脉间的残魂落入容器，叶片暗了下去。';
    case 'settleDay': return '食堂分过三餐，又添了灯油。窗沿落下新一天的晨光。';
  }
}

const lines = [
  '有人把刚洗好的白碗扣在窗台上。碗底一只接一只，接住了东边的太阳。',
  '送货人打着呵欠，把两双沾了泥的靴子搁在灶旁。桥那头还黑着。',
  '门口有人问，明儿能不能把被子晒到桥上去。灶房里静了片刻。',
  '厨师往汤里撒了点盐。檐下水珠滴答，远处传来一声换班的铜铃。',
];

function account(state: World, viewer: Viewer) {
  const scene = observe(state, viewer);
  const role = viewer==='player'?'旅人':viewer==='witness'?'桥头守卫':plainLabel(partyName(state,viewer));
  const facts = [scene.detail ?? '这里一片漆黑，只能凭听觉和触感辨认周围。', ...scene.signs];
  if (scene.crew) facts.push(scene.crew.words);
  if (scene.dispatch) facts.push(scene.dispatch.words);
  if (scene.chest) facts.push(scene.chest.words);
  if (scene.mail?.words) facts.push(scene.mail.words);
  if (scene.keeper && !scene.keeper.leg) facts.push('邮差'+scene.keeper.name+'在日井镇的井边。');
  if (scene.mail?.heard) facts.push(scene.mail.heard);
  if (scene.mail?.reply) facts.push('诺尔的回信上写着：“'+scene.mail.reply+'”');
  if (scene.wisp) facts.push('此处有一簇驻留的萤火，还能照明 ' + scene.wisp.remaining + ' 段。');
  const fight=scene.encounter;
  if(fight && fight.phase!=='available') {
    const phase={active:'正在对峙，等待旅人决定',lost:'旅人倒下',won:'已被击败',
      withdrawn:'旅人已撤出对峙',passed:'旅人已绕行',peace:'已听见喊话，平静下来'}[fight.phase];
    facts.push((fight.mark??'')+fight.name+'，'+phase+'。');
  }
  if (scene.threat) facts.push('只有你看得见。' + scene.threat.text);
  if (scene.status === 'fallen') return { scene, role, facts: ['已经死亡，没有新的见闻。'] };
  if (viewer==='player' && state.lives.player?.alive) facts.push(...prayerMemories(state));
  const leanings=influence(state,viewer);
  if (leanings.length) facts.push(...leanings);
  if (scene.status === 'panic' || scene.status === 'hunted') facts.push('你正处在惊恐中，手抖得难以完成精细动作。');
  return { scene, role, facts };
}

export function localText(state: World, action: Action | undefined, variant: number, turn?: Turn, viewer: Viewer = 'player') {
  const { scene, facts } = account(state, viewer);
  if (viewer !== 'player') return facts.join('\n\n');
  const event = describe(action, turn);
  if (turn?.fallen) return event;
  if (scene.threat) return event + '\n\n' + scene.threat.text;
  if (scene.here.id !== 'kitchen') {
    const sense = scene.detail ?? '你伸手探了探。这里太暗，看不见手指。';
    const nearby = scene.here.id==='well' ? '头顶的石缝里滴下一点雪水。' :
      scene.here.settled ? '远处传来城里的钟声。' : '身后的脚步停了下来。';
    const signs=scene.here.id==='bridge' || scene.keeper?.leg || scene.tram || scene.operator || scene.returnLamp ?
      scene.signs.filter(sign=>!event.includes(sign)) : [];
    const note=scene.mail?.reply ? '诺尔的回信上写着：“'+scene.mail.reply+'”' : null;
    return [event, sense, scene.chest?.words, ...signs, scene.dispatch?.words, scene.crew?.words, scene.mail?.words,note,
      variant%2?nearby:null].filter(Boolean).join('\n\n');
  }
  const flavor=state.region?.layouts.hall?.bedding?.length ? scene.detail :
    scene.east==='district' ? (variant%2 ? '长桌底下空出来一整排。孩子们蹲在桌脚下，找昨夜落在这里的木珠。' : scene.detail) :
    scene.east==='waiting' ? '有人正把最后一床被子卷好，打算趁天亮前送过去。' : lines[variant % lines.length];
  return [event,flavor??'灶火已经熄了。',scene.crew?.words,
    `壶里还有 ${state.balances.jug} 份魂，锅里有 ${state.balances.pot} 份。`].filter(Boolean).join('\n\n');
}

export { complete, type Model } from './model.ts';

// 只读当前视角。人物是否在场看地图，货单只证明交接状态与约定。
function snowNotes(scene:ReturnType<typeof observe>) {
  const {keeper,mail,shade,operator,encounter}=scene;
  const notes:string[]=[];
  if (operator) notes.push(operator.working?
    '缆车工芬恩想让吊篮平稳落地。他守着绞盘，听长短铃分辨山上山下的请求。':
    '芬恩收班后回井边暖手，想赶在下一班前弄干手套。');
  if (encounter?.form==='ray' && ['available','active','withdrawn'].includes(encounter.phase)) {
    notes.push(encounter.chimed?'站铃响过了。听铃鳐收拢双鳍，等旅人的回应。':
      '听铃鳐正循着金属的颤声游动。站铃在平台西北角。步行的路还通着。');
  }
  if (keeper && mail) {
    if (mail.letter) notes.push('旅人和诺尔都读过这封信。旅人当时写道“'+plainLabel(mail.letter)+'”');
    const aim={
      wash:'诺尔想洗掉铜圈缝里的烟灰。手边有井水和湿沙。',
      down:'诺尔要把洗净的灯罩送到营火，正护着玻璃走雪路。',
      stop:'诺尔刚送到货，想烘干手再空手回山上。',
      up:'诺尔已将货物留在营火，正空手返回日井镇。',
    };
    if (keeper.leg) notes.push(aim[keeper.leg]);
    else if (shade?.phase==='carry') notes.push('诺尔在井边准备接件，旅人还拿着灯罩。');
    else if (mail.status==='arrived') notes.push('诺尔拿到了白麻灯芯，正准备写回信。');
    else if (mail.status==='idle') notes.push('诺尔想托人从营火捎一卷白麻灯芯。');
  }
  const ticket=scene.tram;
  if (ticket?.ticket) {
    const used=ticket.used ? (ticket.used.move==='ride'?'已乘车':'已托运') : '今天还没有打孔';
    notes.push(ticket.ticket+'，'+used+'。票孔每天灰港 06:00 合拢。正面随队乘车，反面从平台托运 1 份魂进灰港仓库。');
    notes.push(ticket.night?'听铃鳐夜里也能牵车。':ticket.working?'白崖的缆车正在运行。':'缆车收班了，白崖上午十点才开。');
  }
  if (shade) {
    const {phase,held,fee,due,left,next}=shade;
    if (phase==='offer') notes.push('营火有一份自愿接的差事。把铜边灯罩送到日井镇清洗，运费 '+fee+' 份魂。');
    if (phase==='carry') notes.push('熏黑的灯罩在旅人手上。交给诺尔前可以回营火退件。');
    if (held) notes.push('灰港仓库预留的运费为 '+held+' 份魂，旅人在营火签收后才入壶。');
    if (left) notes.push('按交接约定，距送到营火还需 '+left+' 段，预计到货时间为'+due+'。');
    if (phase==='ready') notes.push('洗净的灯罩已送到营火，正在等旅人签收。');
    if (phase==='done') notes.push('这趟运费已经付清，下次可领件时间为'+next+'。');
  }
  return notes;
}

// 当前现场至多接四轮对话。只沿玩家选中的版本回读，同一问的其他写法不会混进来。
function recentSpeech(pages:Page[]) {
  if (!pages.length) return [];
  const clip=(text:string)=>{
    if (text.length<=600) return text;
    const chars=Array.from(text);
    return chars.length<=600?text:chars.slice(0,290).join('')+'…'+chars.slice(-300).join('');
  };
  return ['刚才的交谈，按先后顺序',...pages.flatMap(p=>[
    ...(p.words?['旅人　'+clip(p.words)]:[]),'现场回应　'+clip(p.text),
  ])];
}

export function scenePrompt(state: World, action: Action | undefined, line: string, turn?: Turn, viewer: Viewer = 'player', earlier:Page[]=[]) {
  const { scene, role, facts } = account(state, viewer);
  const place = scene.here;
  const sky = { eternal: '永夜', morning: '清晨', day: '白昼', night: '夜晚' }[place.sky];
  return [
    '你在演绎《Soul Paradise》。用自然的现代中文写一小段现场反应。沿用已有名字，新人物用简短的异世界人名，职业和地名直白。',
    '从眼前的声音、动作和手边的东西写起。让在场者按各自的见闻、目的和处境回应。个人感受与信件内容仅供当事人回想。',
    `限于${role}自己的见闻。当前在${place.name}，当地 ${scene.clock}，${sky}。`,
    ...facts.filter(fact=>viewer!=='player' || !turn?.prayer?.includes(fact)),
    ...(viewer==='player' && influence(state,viewer).length ?
      ['信仰带来冲动。是否顺从由玩家决定。'] : []),
    ...(viewer === 'player' ? [
      ...snowNotes(scene),
      '已发生的事　' + describe(action, turn),
      `当前壶内 ${state.balances.jug} 份魂` + (place.id === 'kitchen' ? `，锅内 ${state.balances.pot} 份。` : '。'),
      ...recentSpeech(earlier),
      ...(line ? ['玩家的原话或做法　' + line] : []),
      '接住玩家自己的做法。以已发生的事实为准，涉及时间、位置、物资和关系的进一步变化留待确认。把旅人的话、心意和下一步留给玩家。',
      ...(state.moment ? suggestionPrompt(state) : ['回复叙述或对白正文。']),
    ] : ['只写这个视角下的现场见闻。']),
  ].join('\n');
}
