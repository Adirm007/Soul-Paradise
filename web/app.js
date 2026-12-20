import { align } from './history.js';
import { renderMap, onObject } from './map.js';
import { expedition } from './expedition.js';
import { createDecor } from './decor.js';
import { encounters } from './encounter.js';
import { outfit } from './outfit.js';
import { devotions } from './faith.js';
import { council } from './council.js';
import { routeBook, destination } from './guide.js';
import { dayIndex, nightSheet } from './night.js';
import { station } from './tram.js';
import { postOffice } from './mail.js';
import { roomChest } from './return-lamp.js';
import { guestHouse } from './guests.js';
import { marked } from './party.js';

const $ = selector => document.querySelector(selector);
const uuid = () => crypto.randomUUID();
const embedded = location.hash === '#tavern';
const library = $('meta[name=soul-library]').content;
const intro = '东桥只亮了一半。栏杆上的被子，半截还浸在夜里。\n“帮桥工看看东头的空屋吧。指南在日志里。”';
const objects = {
  jug: ['随身壶', '倒入汤锅', '魂入锅只换了地方。每喝下一碗汤，才会消耗一份魂。', '强化自身 · 1 份'],
  pot: ['汤锅', '喝下热汤', '每碗汤用一份魂，喝下后计入累计摄入。剩下的可以舀回壶里。', '舀回壶中 · 1 份'],
  lamp: ['铜灯', '给灯供能', '壶里的魂也能点亮铜灯。供给灯的份额不能再拿来用餐。', '查看日程'],
  cake: ['酥皮糕点', '尝一块', '灶边刚烤好的小点心。无魂的食物只有滋味，不能充饥。', '查看日程'],
};
const errors = {
  closed_chest:'先打开木箱。', covered_mark:'灯纹还被挡着，挪开上面的东西再试。',
  need_bowl:'先把白陶碗放在旧街空屋的桌上。', revisit:'在这里存过魂，离开再回来看看。',
  locked_lamp:'先拨正这间屋的灯盘。', lamp_burning:'回程灯还亮着。熄灭后可以再拉铜环。',
  tram_tied:'缆绳还被拽着。可以先步行去索桥平台。',tram_closed:'白崖上午十点开车，芬恩在日井镇休息。',
  punched:'今天已用过车票，灰港清晨六点再来。',
  no_freight:'灰港仓库的余粮不够预留运费。', shade_unavailable:'请查看灯罩的交接进度。',
  mail_sent:'邮箱已经交给邮差。', mail_not_here:'回程的邮箱还没到营火。',
  invalid_letter:'请写一行不超过 120 字的邮件。', no_lens:'先到营火边取回银背镜片。',
  changed_library:'本地服务已更换数据目录。这次操作未写入新档，请重新载入页面。',
  no_steward:'守卫无法交接，暂时无人轮班。', no_rations:'仓库备不齐一班口粮，等下次交回再试。',
  no_frame:'没有可用的木架。', no_rolls:'食堂的睡袋不够分了。',
  no_space:'铺不开四卷被褥。先布置房间，给门和家具留出通路。', need_light:'先点灯看清空房。',
  occupied:'桥工和木架已经安排好了。回内街查看东桥计划。', visit_hall:'先从东桥内街进登记厅，核实后间还空不空。',
  no_volunteers:'只有四名桥工愿意搬家。', keep_together:'四名桥工约好一起搬，不分开住。',
  unknown_proposal:'还没听懂安置办法。可以说明在哪里、想让几个人住。请再试一次。',
  under_care:'后勤组代管中。请在东桥计划的班表里收回排班表。',
  survey_required:'还有地方没查清。可在东桥计划里看勘察记录。', outpost_required:'请先设立前哨。',
  no_proof:'先找到指向对方的凭据。', faith_limit:'信仰已到尽头。', already_asked:'这一次已经问过了。',
  no_echo:'在旧街选「沿途祷告」，或到拱洞向垂听者求一次回声，得到回声后才能装备。',
  not_equipped:'先从行装换上这件物品。', uninjured:'生命和体力都已满。', low_sanity:'理智不足以施术，先在光里休整。',
  spent:'迟来的钟已经响过。', no_intent:'这一拍对手不会出手，钟声可以留待下一次。',
  no_lamp:'先点亮提灯，才能延缓灯油消耗。',
  in_encounter:'正在对峙。先撤离或平息事态，再做其他事。', exhausted:'体力不足，试试守势。',
  unheard:'它还听不见你。', no_remains:'此处已没有残魂。', invalid_action:'现在无法这样行动。',
  blocked_layout:'这里会挡住通路、遮住门或与别的家具重叠。', unchanged:'已是这个状态。',
  panic:'你惊恐得握不稳东西。先在光里休整，恢复到 31 再试。', alone:'身边没有能回应的同行者。',
  bond_locked:'这项技能尚未解锁。', bond_range:'好感要保持在 0 到 100 之间。', no_moment:'这次互动已经结束。',
  fallen:'你已经倒下。可从旅途记录另开分支。',
  no_fuel: '灯芯已尽。先用壶里的魂供灯。', unreachable: '从这里走不到那个地方。', out_of_reach: '你现在够不到那件物品。',
  insufficient: '余量不足，这次没有扣魂。', invalid_target: '这里找不到那件物品。', invalid_amount: '请选一个有效的份额。',
  stale_version: '进度已更新，这次操作没有生效。', model_failed: '模型暂时没有回应，可以切回本地叙述。',
  model_unavailable: '当前没有连接模型，可用本地指令。', stopped: '已停止，本次没有新增正文。',
  request_interrupted: '上次生成中断，请重新发起。', missing_branch: '找不到这条分支，原档仍保留。',
  invalid_context:'这页不在当前对话里，请重新打开旅行日志。',
  host_changed: '酒馆的聊天已经切换。', host_busy: '这条回复未写入酒馆，日志仍保留在本地。',
  offline: '本地服务未连接。启动服务后可重连，已保存的行动不会重复扣款。',
};
let ref = { saveId: 'solo', branchId: 'main' };
let game, chosen = 'jug', amount = 3, pageId, busy = false, generation, timer;
let eventDraft = '';
let port, rows = [], lastHostPage, epoch = 0, blocked = false, changedLibrary = false;
const waiting = new Map();
const pendingFiles = new Map();
const key = (name, branch = ref.branchId) => ['soul', library, ref.saveId, branch, name].join('.');
const recall = (name, fallback) => {
  try { return JSON.parse(localStorage.getItem(name)) ?? fallback; } catch { return fallback; }
};
function remember(name, value) {
  if (value == null) localStorage.removeItem(name);
  else localStorage.setItem(name, JSON.stringify(value));
}
function notice(text) {
  clearTimeout(timer);
  $('#notice').textContent = text;
  $('#notice').hidden = false;
  timer = setTimeout(() => { $('#notice').hidden = true; }, 4200);
}
function fail(error) {
  if (error.message === 'offline' || error.message === 'changed_library' || !game) {
    $('#modal').close();
    changedLibrary = error.message === 'changed_library';
    $('#retry').textContent = changedLibrary ? '重新载入' : '重新连接';
    $('#problem p').textContent = errors[error.message] || '进度读取失败，请重新连接。';
    $('#problem').hidden = false;
    $('#saved').textContent = '未连接';
  } else notice(errors[error.message] ?? '操作没有完成，请从旅途记录核对进度。');
}
async function api(request, signal) {
  let response, result;
  try {
    const file=request.op==='guestPreview' || request.op==='guestSave';
    response = await fetch(file?'/guests':'/api', {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Soul-Library': library }, body: JSON.stringify(request),
      signal: signal || AbortSignal.timeout(file?45000:12000),
    });
    // 收到响应头后仍可能断线。只有完整读到回执，才可以丢掉原动作编号。
    result = await response.json();
  } catch {
    throw new Error(signal?.aborted ? 'stopped' : 'offline');
  }
  if (!response.ok) throw new Error(result.error);
  return result;
}

function lock(on) {
  busy = on;
  $('#events').disabled=on || blocked || !game;
  $('#guide').disabled = on || blocked || !game;
  $('#guests').disabled = $('#party').disabled = $('#bonds').disabled = $('#bondPending').disabled = on || blocked || !game;
  $('#guestPins').inert=on || blocked || !game;
  $('#tram').disabled = $('#mail').disabled = on || blocked || !game;
  for (const element of document.querySelectorAll('#encounter,#field,#timing,#kitSheet,#faithSheet,#chestSheet')) element.inert = on || blocked || !game;
  for (const control of document.querySelectorAll('#take,#extra,#records,#outfit,#faith,#retell,#send,#mode,#words,#prev,#next,#gear button,#routes button,#travel button,#mindInfo,#expedition button')) {
    control.disabled = on || blocked || !game;
  }
  $('#stop').hidden = !generation;
  if (!on && game && !blocked) {
    showStory();
    if (game.scene.status === 'fallen') {
      for (const button of document.querySelectorAll('#take,#extra,#outfit,#retell,#send,#words,#routes button,#gear button:not(#eyes),#travel button:not(#inspect)')) {
        button.disabled = true;
      }
    }
  }
}

function currentTurn() {
  const here=game.pages.filter(page=>page.version===game.state.version);
  const current=here.find(page=>page.pageId===pageId)??here.at(-1);
  return {current,variants:here.filter(p=>p.replyTo===current?.replyTo)};
}
function choosePage(id) {
  pageId = id;
  // 只记页码。新回复到达、切库或跨支后，不恢复过期的选择。
  remember(key('choice'), { pageId, tail:game.pages.at(-1)?.pageId });
  showStory();
}
function showStory() {
  const {current,variants}=currentTurn();
  pageId = current?.pageId;
  lodging.bonds.pending(current);
  const step = game.steps.at(-1);
  const scene = game.scene;
  const travelText = scene.here.id === 'kitchen' ? step?.label || intro :
    [step?.label, scene.detail || '脚下没有一点光。你只能凭记忆辨认来路。',scene.chest?.words,scene.dispatch?.words,scene.crew?.words,scene.mail?.words,
      (scene.keeper?.leg || scene.operator || scene.tram || scene.returnLamp) && scene.signs.join(' ')].filter(Boolean).join('\n\n');
  $('#prose').textContent = current?.text || (scene.status === 'fallen' ? step?.label :
    (scene.threat ? scene.threat.text + '\n\n' : '') + travelText);
  $('#prose').scrollTop = 0;
  const index = current ? variants.indexOf(current) + 1 : 1;
  $('#page').textContent = index + ' / ' + (variants.length || 1);
  $('#prev').disabled = busy || blocked || index <= 1;
  $('#next').disabled = busy || blocked || index >= variants.length;
  const retry = eventDraft && !current && $('#mode').value!=='local';
  $('#retell span').textContent = retry ? '重试演绎' : current ? '重述' : embedded ? '写入酒馆' : '写入日志';
  $('#retell').title = retry ? '用刚才的原话重试，行动已经完成' : '只重述当前场景，不重复行动';
}

function select(item) {
  if (!game) return;
  if (item !== chosen) amount = item === 'jug' ? 3 : 1;
  chosen = item;
  const [name, verb, hint, extra] = objects[item];
  const { balances, lives, devices, consumed } = game.state;
  for (const button of document.querySelectorAll('[data-item]')) {
    button.setAttribute('aria-pressed', String(button.dataset.item === item));
  }
  $('#item').textContent = name;
  $('#stock').textContent = item === 'cake' ? '只供风味' : item === 'lamp' ? '已供能 ' + devices.lamp + ' 份' : '余 ' + balances[item] + ' 份魂';
  $('#hint').textContent = hint;
  $('#take span').textContent = verb;
  $('#extra').textContent = extra;
  $('#stepper').hidden = item === 'cake';
  $('#amount').textContent = amount;
  $('#less').disabled = amount <= 1;
  $('#more').disabled = amount >= 99;
  $('#consumed').textContent = '已摄入 ' + lives.player.nourishment + ' 份 · 共消耗 ' + consumed + ' 份';
}

function display(view) {
  if (!game || view.saveId!==game.saveId || view.branchId!==game.branchId || view.state.version!==game.state.version)
    eventDraft = '';
  if (game && (view.state.version!==game.state.version || view.branchId!==game.branchId)) {
    clearTimeout(timer);
    $('#notice').hidden=true;
  }
  game = view;
  ref = { saveId: view.saveId, branchId: view.branchId };
  remember(key('branch', ''), ref.branchId);
  $('#problem').hidden = true;
  $('#saved').textContent = '已存档';
  const { state } = game;
  conflict.paint(game);
  wardrobe.paint(game);
  wishes.paint(game);
  paintScene();
  decor.sync(game);
  journey.paint(game);
  for (const item of ['jug', 'pot']) $('#' + item + 'Value').textContent = state.balances[item] + ' 份';
  $('#lampValue').textContent = '供能 ' + state.devices.lamp;
  if ($('#mode').options.length === 1 && (embedded || view.hasModel)) {
    $('#mode').add(new Option(embedded ? '酒馆生成' : '独立模型', embedded ? 'tavern' : 'model'));
  }
  select(chosen);
  showStory();
}

async function openGame(branch = ref.branchId) {
  const ticket = ++epoch;
  lastHostPage = undefined;
  ref = { ...ref, branchId: branch };
  generation?.abort();
  $('#modal').close();
  lock(true);
  try {
    const pending = pendingFiles.get(key('pending')) ?? recall(key('pending'), null);
    const view = await api(pending || { op: 'open', ...ref });
    if (ticket !== epoch) return;
    remember(key('pending'), null);
    pendingFiles.delete(key('pending'));
    const saved = recall(key('choice',view.branchId),null);
    pageId = saved?.tail===view.pages.at(-1)?.pageId ? saved?.pageId : undefined;
    display(view);
    if (pending && view.result && !view.result.ok) notice(errors[view.result.reason] || '未能执行。');
    if (embedded) checkRows();
  } catch (error) {
    if (ticket === epoch) fail(error);
  } finally { if (ticket === epoch) lock(false); }
}

async function change(request) {
  if (blocked || busy || !game || !$('#problem').hidden) return;
  if (pendingFiles.has(key('pending')) || recall(key('pending'), null)) return openGame();
  const ticket = epoch;
  lock(true);
  const pendingKey = key('pending');
  try {
    // 只在当前窗口内保留待重试的大图，避免把人物原稿写进浏览器本地存储。
    if (request.op==='guestSave') pendingFiles.set(pendingKey,request);
    else remember(pendingKey, request);
    const view = await api(request);
    if (ticket !== epoch) return;
    remember(pendingKey, null);
    pendingFiles.delete(pendingKey);
    display(view);
    if (view.result && !view.result.ok) notice(errors[view.result.reason] || '未能执行。');
    if (request.op === 'fork') {
      remember(key('base'), rows);
      $('#modal').close();
      notice('已另开分支，原进度仍在旅途记录里。');
    }
    return view;
  } catch (error) {
    if (ticket !== epoch) return;
    if (error.message !== 'offline') {
      pendingFiles.delete(pendingKey);
      remember(pendingKey, null);
    }
    if (request.op==='guestSave' && !['offline','changed_library'].includes(error.message)) throw error;
    fail(error);
  } finally { if (ticket === epoch) lock(false); }
}
function eventsOn() {
  return $('#mode').value!=='local' && $('#events').checked;
}
function storyMode() {
  const local=$('#mode').value==='local';
  $('#eventSwitch').hidden=local;
  $('#words').placeholder=local?'说些什么，或输入行动…':'你想怎么做，或想对谁说什么？';
  if (game) showStory();
}
$('#mode').onchange=storyMode;
function isEvent(step,inFight) {
  const {action,turn}=step;
  if (turn?.fallen) return false;
  if (turn?.dawn?.first || turn?.prayer || turn?.echo) return true;
  if (action.type==='chest') return ['trace','search','reflect'].includes(action.move);
  if (['mail','shade','tram','respond','pray','settlement','lodge'].includes(action.type)) return true;
  return !!turn?.encounter && game.scene.encounter?.phase!=='active' &&
    (inFight || action.type==='encounter' && action.move==='skirt');
}
async function act(action,words='') {
  const actionId=uuid();
  const inFight=game.scene.encounter?.phase==='active';
  const view=await change({op:'act',...ref,actionId,expectedVersion:game.state.version,action});
  const step=view?.steps.at(-1);
  // 只有此次确认且仍在眼前的回执才能触发。重连、翻页与读档只恢复已有内容。
  if (view?.result?.ok && view===game && step?.actionId===actionId && eventsOn() && isEvent(step,inFight)) {
    $('#modal').close();
    // 仅在当前页内保留演绎草稿。停止或失败后，由玩家决定是否重试。
    eventDraft=words;
    await tell(words,{eventId:actionId});
  }
  return view;
}
const journey = expedition({ act, modal, node, option, errors, notice, guide, schedule, fork: version => fork(version) });
const conflict = encounters({ act, modal, node, option, errors, notice });
const wardrobe = outfit({ act, modal, node, option, errors, conflict });
const wishes = devotions({ act, modal, node, option, errors, notice, conflict });
const meeting = council({act,modal,node,option,errors,notice,schedule,propose});
const lift = station({act,modal,node,option,errors,notice,conflict,eventsOn});
const letters = postOffice({act,modal,node,option,errors,notice,guide,eventsOn});
const chest = roomChest({act,modal,node,option,errors,notice,eventsOn,move:()=>decor.open('chest',true)});
const lodging = guestHouse({act,modal,node,option,errors,notice,records,tell,
  query:payload=>api({...ref,expectedVersion:game.state.version,...payload}),
  save:payload=>change({op:'guestSave',...ref,expectedVersion:game.state.version,actionId:uuid(),...payload}),
});
const fork = async (atVersion,selected) => {
  const view=await change({ op: 'fork', ...ref, atVersion, newBranch: uuid() });
  if (selected && view && view===game) choosePage(selected);
  return view;
};
function use(item, quantity) {
  select(item);
  if (item === 'jug') return act({ type: 'transfer', from: 'jug', to: 'pot', amount: quantity });
  if (item === 'pot') return act({ type: 'eat', lifeId: 'player', from: 'pot', amount: quantity });
  if (item === 'lamp') return act({ type: 'power', from: 'jug', deviceId: 'lamp', amount: quantity });
  return act({ type: 'eat', lifeId: 'player', from: 'cake', amount: 0 });
}

const layers = { lighting: false, boundary: false };
const walk = to => act({ type:'travel', to });
const goNames = { kitchen:'回食堂', cellar:'地窖', street:'桥外旧街', bridge:'东桥内街', room:'旧街空屋', camp:'野地营火', arch:'桥下拱洞',hall:'登记厅',ridge:'背光山脊',cable:'索桥平台',well:'日井镇' };
const directions = { kitchen:'西', cellar:'下', street:'东', bridge:'西', room:'北', camp:'东', arch:'下',hall:'北' };
const names = { counter:'旧木桌', cot:'折床', cupboard:'高柜', chest:'木箱', screen:'布屏风', stool:'小凳',
  barrel:'箍铁木桶', basket:'编藤果篮', crate:'行李箱', stall:'早餐摊', bowl:'白陶碗', gate:'东桥侧闸' };
const timeNames = { morning:'清晨', day:'白昼', night:'入夜', eternal:'永夜' };
const lamps = { fire:'营火', lamp:'灯下', sun:'日照', wisp:'光球',beacon:'镜灯',returnLamp:'回程灯' };
function exitTitle(from, to) {
  if (to==='ridge') return (from==='camp'?'东':'西')+' · 背光山脊';
  if (to==='cable') return (from==='ridge'?'东':'西')+' · 索桥平台';
  if (to==='well') return '东 · 日井镇';
  if (from==='ridge' && to==='camp') return '西 · 野地营火';
  if (from === 'cellar') return '上 · 回食堂';
  if (from === 'hall') return '南 · 回内街';
  if (from === 'kitchen' && to === 'bridge') return '东 · 去东桥';
  if (from === 'arch') return '上 · 回旧街';
  if (['waiting','district'].includes(game.scene.east)) {
    if (to==='street') return (from==='bridge'?'东':'返')+' · 东桥旧街';
    if (to==='room') return '北 · 旧街住屋';
  }
  if (from === 'camp' || from === 'room') return '返 · 桥外旧街';
  return directions[to] + ' · ' + goNames[to];
}
let mapScene;
function paintScene() {
  const { scene, state } = game;
  const { here, lampOn, remaining, exits, bowl } = scene;
  const home = here.id === 'kitchen';
  const main = $('main');
  main.dataset.place = here.id;
  main.dataset.east = scene.east;
  main.dataset.beds = String(scene.layout?.bedding?.length??0);
  main.dataset.bowl = bowl ?? '';
  main.dataset.lit = here.lit;
  $('.stage').setAttribute('aria-label', here.name);
  $('.painting img:not(#phantom)').hidden = !home;
  for (const item of document.querySelectorAll('.spot,.inventory,#controls')) item.hidden = !home;
  for (const item of document.querySelectorAll('#travel,#layers,#gear')) item.hidden = home;
  $('h1').textContent = home ? '灰港 · 食堂' : here.name;
  $('#day').textContent = '第 ' + (state.day + 1) + ' 日 · ' + scene.clock + ' · ' + timeNames[here.sky];
  $('#routes').replaceChildren();
  for (const exit of exits) {
    const link = option(exitTitle(here.id,exit.id), () => walk(exit.id), $('#routes'));
    link.dataset.go = exit.id;
    link.title = exit.name + (exit.ticks ? '，耗时半小时' : '，不计时');
    if (exit.ticks) node('small','30 分',link);
  }
  meeting.paint(game);
  letters.paint(game);
  lift.paint(game);
  chest.paint(game);
  $('#bottle').textContent = '壶 ' + state.balances.jug + ' 份';
  $('#switchLight').textContent = (lampOn ? '熄灯' : '点灯') + ' · 余 ' + remaining + ' 段';
  if (scene.lampGrace) $('#switchLight').textContent += ' +1';
  $('#environment').textContent = (here.settled ? '聚落内' : '聚落外') + ' · ' + (lamps[here.source] || '无光');
  $('#hunt').hidden = !scene.hunt || home;
  $('#sight').textContent = here.settled ? '有人长住，黑暗中也不会自然生怪。' :
    here.canSpawn ? '这里终日无光，可能有怪物诞生。' : '你站在光里。越过光圈，仍是永夜。';
  if (scene.wisp) $('#sight').textContent += '此地光球余 '+scene.wisp.remaining+' 段。';
  if (scene.returnLamp) $('#sight').textContent += '回程灯余 '+scene.returnLamp.remaining+' 段，离开也会继续烧。';
  if (scene.lampGrace) $('#sight').textContent += '下一段提灯不耗油。';
  if (here.id==='bridge' && scene.signs.length) $('#sight').textContent += ' '+scene.signs.join(' ');
  if (here.id==='hall' && scene.layout && !scene.layout.bedding) $('#sight').textContent += '后间闲着。可以写下自己的安置办法。';
  if (scene.layout?.bedding?.length) $('#sight').textContent += '四个睡袋在墙边，布置家具时要留出床位。';
  const nearby = here.id === scene.stall || here.id === 'room';
  $('#moveBowl').hidden = !bowl || !nearby || !here.lit;
  $('#moveBowl').textContent = bowl === 'table' ? '收起白陶碗' : '把白陶碗放上桌';
  $('#pack').textContent = scene.shade?.phase==='carry' ? '背包里有铜边灯罩' : bowl === 'pack' ? '背包里有一只白陶碗' : '已到访 ' + scene.visited.length + ' 处';
  const signs=scene.tracks.map(t=>t.label).join('、');
  const description=here.name+'。'+(scene.detail || '当前无光')+(scene.sentry?'桥头守卫站在侧闸旁。':'')+(scene.dispatch?.words??'')+(scene.crew?.words??'')+(scene.mail?.words??'')+(signs?' 附近足迹有'+signs+'。':'');
  const courier=scene.keeper;
  const work={wait:'在井边等信',wash:'擦洗灯罩',down:'托着灯罩下山',stop:'蹲在火边烘手',up:'空手上山'};
  const job=courier ? courier.name+' · '+work[courier.leg??'wait'] : '';
  $('#postalNote').textContent=job;
  $('#postalNote').hidden=!job;
  const escort=lodging.paint(game);
  const label=description+(scene.chest?.words??'')+(scene.tram || scene.operator?scene.signs.join(' '):'')+
    (job?' '+job+'。':'')+(escort?' '+escort.name+' '+marked(escort.id)+' 在你身旁。可点人或从同行名单查看资料。':'');
  for (const canvas of [$('#map'),$('#world')]) canvas.setAttribute('aria-label',label);
  mapScene=escort?{...scene,escort}:scene;
  const redraw=()=>renderMap(mapScene,layers).catch(()=>notice('场景图缺失，仍可用文字选择出口。'));
  redraw();
  // 先画姓名，晚到的原图只补到这一幕。期间仍可走路、选格或切分支。
  escort?.pending?.then(()=>{if (game.scene===scene && mapScene.escort===escort) redraw();});
}
function inspect(selected) {
  const { scene } = game;
  if (selected==='crew' && scene.crew || selected==='dispatch' && scene.dispatch) {
    modal(selected==='crew'?scene.crew.name+' · 东桥值守':'首班车');
    node('p',scene[selected].words);
    if (selected==='crew' && game.forecast.council) option('轮班与移交',meeting.roster);
    if (selected==='dispatch' && ['street','bridge'].includes(scene.here.id)) {
      const to=scene.here.id==='bridge'?'street':scene.dispatch.route==='outer'?'camp':'arch';
      option(exitTitle(scene.here.id,to)+(to==='street'?'':' · 半小时'),()=>{
        $('#modal').close(); walk(to);
      });
    }
    return;
  }
  modal(names[selected] || scene.here.name);
  node('p',scene.detail || '眼下无光，暂时无法辨认物件。');
  if (scene.crew) node('p',scene.crew.words);
  if (scene.dispatch) node('p',scene.dispatch.words);
  for (const sign of scene.signs) node('p',sign);
  if (scene.layout) node('p','眼前有' + scene.layout.items.map(item => names[item.id]).join('、') + '。');
  if (scene.bowl === 'table') node('p','木桌边有只白陶碗。碗沿磕了一小道口子。');
  if (scene.chest) option('查看木箱',()=>chest.open());
  if (scene.sentry) option('桥头守卫的见闻',()=>reports(true)).id='seeGuard';
  node('p', '此地已累计 ' + scene.here.darkTicks + ' 段无光。提灯每份魂可照四段，经过一次远路用掉一段。');
  for (const exit of scene.exits) option(exitTitle(scene.here.id,exit.id) + (exit.ticks ? ' · 半小时' : ''), () => {
    $('#modal').close(); walk(exit.id);
  });
}
function selectObject(item) {
  if (item && item===mapScene?.escort?.id && !busy && !blocked) return lodging.detail(item);
  if ((item==='chest' || item==='mark') && !busy && !blocked) return chest.open(item==='mark'?'trace':'');
  if (item==='tram' && !busy && !blocked) return lift.open();
  if (item==='mail' && !busy && !blocked) return letters.open();
  if (item === 'encounter') return conflict.inspect();
  if (item === 'tracks') return conflict.trails();
  if (conflict.active()) return;
  if (item==='sentry' && game.scene.sentry) return reports(true);
  if (item==='gate' && game.forecast.faith.options.gate) return wishes.local();
  if (objects[item]) return select(item);
  if (item === 'bowl' && !$('#moveBowl').hidden) $('#moveBowl').click();
  else inspect(item);
}
onObject(selectObject);
const decor=createDecor({ api, act, names, fail, notice, select:selectObject });
for (const key of ['boundary','lighting']) {
  $('#' + key).onclick = () => {
    layers[key] = !layers[key];
    $('#' + key).setAttribute('aria-pressed', String(layers[key]));
    renderMap(mapScene,layers).catch(() => notice('未能切换图层。'));
  };
}
$('#inspect').onclick = () => inspect();
$('#drawer').onclick = () => {
  const closed = $('#side').classList.toggle('folded');
  $('#drawer').setAttribute('aria-expanded',String(!closed));
  $('#drawer').textContent = closed ? '展开日志与操作' : '收起日志与操作';
};
$('#feed').onclick = () => use('lamp',1);
$('#switchLight').onclick = () => act({type:'lamp',on:!game.scene.lampOn});
$('#moveBowl').onclick = () => act({type:'bowl',take:game.scene.bowl === 'table'});
$('#eyes').onclick = () => reports();
async function reports(guardOnly=false) {
  const ticket = epoch;
  try {
    const viewers=guardOnly?['witness']:['night','witness'];
    const records = await Promise.all(viewers.map(viewer =>
      api({op:'observe',...ref, expectedVersion:game.state.version,viewer})));
    if (ticket !== epoch) return;
    modal(guardOnly?'桥头守卫的见闻':'各人见闻');
    for (const [index, report] of records.entries()) {
      node('h3',(viewers[index]==='witness' ? '桥头守卫' : '夜生同行者') + ' · ' + report.here.name);
      node('p', report.status === 'fallen' ? '已经死亡，没有新的见闻。' : report.detail || '这里没有光。');
      if (report.mail?.words) node('p',report.mail.words);
      if (report.threat) node('p', report.threat.text);
      for (const sign of report.signs) node('p', sign);
    }
    if (guardOnly) {
      const {gate,chime}=game.forecast.faith.options;
      if (gate || chime) option('侧闸与红钟',wishes.local).id='seeGate';
      option('与守卫结缘',()=>lodging.bonds.open('witness')).id='meetGuard';
      return;
    }
    node('p','以上是各人自己的观察，玩家视角的叙述只读取你看见的事。');
    option('同行与来客见闻',lodging.team);
  } catch (error) { fail(error); }
}
function extra() {
  if (chosen === 'jug') return act({ type: 'enhance', lifeId: 'player', from: 'jug', amount: 1 });
  if (chosen === 'pot') return act({ type: 'transfer', from: 'pot', to: 'jug', amount: 1 });
  schedule();
}

function node(tag, text, parent = $('#content')) {
  const item = document.createElement(tag);
  item.textContent = text;
  parent.append(item);
  return item;
}
function option(text, run, parent) {
  const button = node('button', text, parent);
  button.onclick = run;
  return button;
}
function modal(title) {
  $('#heading').textContent = title;
  $('#content').replaceChildren();
  $('#close').hidden = false;
  $('#modal').showModal();
  $('#modal').scrollTop = 0;
}
function hunt() {
  const report=game.scene.hunt;
  if (!report) return notice('交班记录放在食堂与内街，需要有光才能读。');
  modal('猎队交班记录');
  const {latest,until,shipped}=report;
  node('h3','东桥猎队　·　累计交回 '+shipped+' 份魂');
  const shift=game.forecast.council.shift;
  node('p','首班 '+shift.departure+' 出城。'+shift.on.name+'在岗，'+shift.next+' 由'+shift.off.name+'接班。');
  option('轮班与移交',meeting.roster);
  if (latest) {
    const entry=node('section','');
    entry.className='entry';
    node('small','上一班　·　交回 '+(latest.street+latest.arch)+' 份',entry);
    node('p','桥外旧街　'+latest.street+' 份\n桥下拱洞　'+latest.arch+' 份',entry);
  } else node('p','第一班还没回来。');
  if (['waiting','district'].includes(game.scene.east)) {
    node('p','近桥已停猎。原来的足迹还在，猎队改走外线。');
    option('东桥计划',()=>meeting.open());
    return;
  }
  node('p','离下次交班还有 '+until*30+' 分钟。每三小时轮班，交回的魂存入仓库，不会装进你的随身壶。');
  node('p','纸上有一条留言。\n“你去哪儿，我们就换条路。你跟过的鹿，我们不碰。”');
}
$('#hunt').onclick=hunt;
function guide(focus) {
  routeBook(game, { modal, node, option, walk, errors, schedule, records, post:letters.open, station:()=>lift.open(),
    preview: () => journey.plan(), council: () => meeting.open(), prayer: () => wishes.command('祈愿') },
    typeof focus === 'string' ? focus : undefined);
}
function schedule() {
  modal('留给明天的魂');
  if (!game.state.lives.player.alive) return node('p', '你已倒下。请先从旅途记录选一个更早的时刻。');
  nightSheet(game, { node,option,hunt,council:()=>meeting.open(),
    lamp:async (action,sheet)=>{
      sheet.inert=true;
      const view=await act(action);
      if (!sheet.isConnected || !$('#modal').open) return;
      if (view!==game || !view?.result?.ok) return $('#modal').close();
      schedule();
      $('#changeLamp')?.focus({preventScroll:true});
    },
    settle:()=>{
      $('#modal').close();
      act({type:'settleDay',day:game.state.day+1});
    },
  });
}
function portable() {
  modal('带走独立档');
  node('p', '下载所有分支、行动和日志，包含你写下的原话、生成的正文，以及移除前后的来客原稿和图片。分享前请检查私人内容。');
  node('p', '来客名单里历次登记的原稿、本地副本和图片也会随档带走，包括已离开的来客。');
  node('p', '文件不含酒馆聊天、模型设置或公用美术。换电脑时请带上同版本的游戏包，恢复到新的数据目录。');
  const status = node('p','');
  status.setAttribute('role','status');
  const button = option('下载独立档 · .soul', async () => {
    button.disabled = true;
    status.textContent = '正在整理分支和日志…';
    try {
      const data = await api({op:'export',...ref});
      const url = URL.createObjectURL(new Blob([JSON.stringify(data)+'\n'], {type:'application/octet-stream'}));
      const file = document.createElement('a');
      file.href = url;
      file.download = '东桥-' + data.sha256.slice(0,10) + '.soul';
      file.click();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
      status.textContent = '已请求下载。共 ' + data.data.snapshots.length + ' 份快照，' +
        data.data.pages.length + ' 页日志。请在浏览器下载列表中核对。';
    } catch {
      status.textContent = '未能导出。请确认本地服务已启动，或按说明使用命令行导出。';
    } finally { button.disabled = false; }
  });
  button.id = 'downloadSolo';
  button.className = 'gold';
  option('返回旅途记录', records);
}
function records() {
  modal('旅途记录');
  const selectBranch = node('select', '');
  selectBranch.setAttribute('aria-label', '切换分支');
  for (const [i, branch] of game.branches.entries()) {
    const label = (i ? '分支 ' + i : '原支') + ' · 第 ' + branch.version + ' 步';
    selectBranch.add(new Option(label, branch.branchId, false, branch.branchId === ref.branchId));
  }
  selectBranch.onchange = () => openGame(selectBranch.value);
  option('查看日程', schedule);
  option('东桥指南', guide);
  option('来客名单',lodging.open);
  option('同行',lodging.team);
  option('结缘',()=>lodging.bonds.open());
  if (!embedded) option('导出独立档', portable).id = 'portable';
  const models = game.pages.filter(page => page.requests);
  node('p', '当前分支共 ' + game.steps.length + ' 步，强化 ' + game.state.lives.player.enhancement +
    ' 份。日志中有 ' + models.length + ' 页来自模型。每次另开分支都会保留原进度。');
  const mark = dayIndex(game,{node,option});
  for (const step of [...game.steps].reverse().concat(null)) {
    const version = step?.result.version ?? 0;
    const row = node('section', '');
    row.className = 'entry';
    const date = step?.daybreak ? ' · 第 ' + step.daybreak + ' 日' : '';
    node('small', version ? '第 ' + version + ' 步' + date : '开局', row);
    node('p', step?.label ?? '推开灰港食堂的木门。', row);
    journey.record(row, step?.turn, step?.action);
    if (step?.action.type==='guest') option('翻当时的来客名单',()=>lodging.detail(step.action.id,version),row);
    const pages = game.pages.filter(page => page.version === version);
    for (const [i, page] of pages.entries()) {
      const label = (i + 1) + ' · ' + ({ local: '本地', model: '独立模型', tavern: '酒馆' }[page.mode]);
      option(label, () => {
        modal('日志 · ' + label);
        if (page.words) node('p','你　'+page.words);
        node('article', page.text);
        node('p', '模型请求 ' + page.requests + ' 次' + (page.tokens ? ' · ' + page.tokens + ' tokens' : ''));
        option('返回旅途记录', records);
        option('从这里另开分支', () => fork(version,page.pageId));
      }, row);
    }
    option(step ? '从行动前分支' : '从开局分支', () => fork(step?.expectedVersion ?? 0), row);
    if (mark && (!step || step.daybreak)) mark(row,step);
  }
}
function help() {
  modal('可用指令');
  node('p','选用模型后，可以直接写下自己的做法或对白。开启「事件演绎」，交接、拨正灯盘、祈愿、安置和遭遇结果会各请求一次。关掉后仍能自由对话，也可以随时改用本地叙述。');
  node('p','在亮着的房间选木箱，开盖后可以说“往木箱存两份魂”或“取回一份魂”。重访时试试“查夹层”“看压痕”或“借碗底反光”。拨正灯盘后可以“拉铜环”。');
  node('p','在井边试试“我把灯罩交给诺尔，问他能不能教我清洗”。核对交接单后再确认。普通走路和预览都不请求模型。');
  if (game.scene.tram || game.scene.operator)
    node('p','输入“缆车”查班次。敲过站铃后，试试“喊话：愿意载我们一程吗？”。拿到车票后，可以输入“乘缆车”或在平台输入“托运一份魂”，确认前都只看预览。');
  option('东桥指南', guide);
  option('来客名单',lodging.open);
  option('同行',lodging.team);
  option('结缘',()=>lodging.bonds.open());
  node('p','输入“同行”可邀请来客、查看个人见闻或安排留守。输入“结缘”可以选人，记下一次互动。');
  node('p','输入“来客”可试读制灯师的样例，或从 V2 卡、来客包、肖像和文字登记一个人。确认前不会写档。');
  node('p','试试“我想去东桥内街看看”“我替守卫托住侧闸”。听见七响后可以写下「我追问：“谁在门外？”」或「我回答：“别出声。”」。先核对，再确认。');
  node('p','可以提出安置的办法，例如“把登记厅的空房改成宿舍”。可以先去核实条件，离开预览不会搬家。');
  node('p','回食堂或东桥内街输入“东桥计划”。查看勘察进度和仓库，也可以先试算“动用储备”“停用货梯”或“签贸易协议”。确认后才会改变安排。');
  node('p','输入“祈愿”查看凭据、祷词和信仰深浅。去东桥或野地营火留心当地习俗。掌心传来敲击时，输入“掌心七响”收听，关上日志可稍后回答。');
  node('p','食堂和东桥内街有光时，输入“交班记录”查看猎队交回的魂。');
  node('p','输入“班表”查看桥工、货路与移交办法。可以一直独行，也可以交由后勤组代管。');
  node('p','旧街与桥下有光时，输入“足迹”查看附近的痕迹。输入“追踪”加完整特征与名字，如“追踪灰额叠影鹿”。追踪不走时，对峙中不能更换目标。');
  node('p','输入“行装”查看强化与换装。输入“阵风”“光球”“治愈潮汐”或“迟来的钟”选中物品，查看代价再确认。对峙时只能用已经装备的能力。');
  node('p','在桥外旧街或拱洞点灯，输入“遭遇预览”。对峙中可输入“移到7格”“震灯”“守势”“敲响”“喊话”“撤离”，查看结果后输入“确认”或“取消”。战胜后可在原地“收魂”。');
  node('p', '输入“理智”“行程预估”查看收支与返程。输入“休整”“搜寻”“求助”或在旧街输入“沿途祷告”。一段是半小时。只查看预览不会推进时间。');
  node('p', '输入当前出口的地名，或点画面下方的方向牌。试试“去东桥”“桥外旧街”“野地营火”。在外可输入“点灯”“熄灯”“收起白陶碗”“放下白陶碗”。');
  node('p', '在亮着的地窖或空屋，输入“布置房间”“布置果篮”“开箱”或“合箱”。布置时可点地面的浅蓝标记，或选中位置栏按方向键移动。上北下南，左西右东。点“放好”保存，Esc 取消预览。');
  node('p', '点选画面中的菱形或下方物件，再选择份数。也可以输入“倒入3份”“喝一碗汤”“点灯”“吃糕点”“强化”或“查看日程”。');
  node('p', '按 Enter 送出。写入日志和重述只改变文字。要改变行动，从旅途记录另开分支。');
  node('p', '本地叙述不调用模型。自由输入会把当前场景和选中页之前的对话一起交给所选模型，最多接续四轮。点开长文可看完整对话。重述只改这一轮的回应。');
  if (embedded) node('p', '写入酒馆会新增楼层。同一动作重述会在末楼追加回复页。选择酒馆生成会使用当前聊天补全预设。');
  else if (!game.hasModel) node('p', '本次未配置独立模型，仍可离线操作桌上物件。');
}

for (const button of document.querySelectorAll('[data-item]')) button.onclick = () => select(button.dataset.item);
$('#more').onclick = () => { amount++; select(chosen); };
$('#less').onclick = () => { amount--; select(chosen); };
$('#take').onclick = () => use(chosen, amount);
$('#extra').onclick = extra;
$('#records').onclick = records;
$('#guide').onclick = guide;
$('#help').onclick = help;
$('#read').onclick = () => {
  modal('旅行日志');
  const {current}=currentTurn();
  if (!current) return node('article',$('#prose').textContent);
  const pages=new Map(game.pages.map(p=>[p.pageId,p]));
  const chain=[];
  for(let page=current;page;page=pages.get(page.replyTo)) chain.push(page);
  for (const page of chain.reverse()) {
    if (page.words) node('p','你　'+page.words).className='spoken';
    node('article',page.text);
  }
};
$('#close').onclick = () => $('#modal').close();
$('#modal').oncancel = event => { if (blocked) event.preventDefault(); };
$('#retry').onclick = () => changedLibrary ? location.reload() : openGame();
for (const [selector, delta] of [['#prev', -1], ['#next', 1]]) {
  $(selector).onclick = () => {
    const {variants}=currentTurn();
    choosePage(variants[variants.findIndex(page => page.pageId === pageId) + delta]?.pageId);
  };
}
$('#retell').onclick = () => tell($('#mode').value==='local'?'':currentTurn().current?.words??eventDraft,{retell:true});
$('#stop').onclick = () => generation?.abort();
let composing = false;
$('#words').addEventListener('compositionstart', () => { composing = true; });
$('#words').addEventListener('compositionend', () => { composing = false; });
$('#words').addEventListener('keydown', event => {
  if (event.key === 'Enter' && (composing || event.isComposing || event.keyCode === 229)) event.preventDefault();
});
$('#command').onsubmit = event => {
  event.preventDefault();
  if (busy || blocked || !game || composing) return;
  const line = $('#words').value.trim();
  if (!line) return help();
  const normal = line.replace(/\s/g, '').replace(/[。！]$/, '');
  if (chest.command(line)) { $('#words').value=''; return; }
  if (lift.command(line)) { $('#words').value=''; return; }
  if (letters.command(line)) { $('#words').value=''; return; }
  if (lodging.bonds.command(normal)) { $('#words').value=''; return; }
  if (['同行','队伍','查看队伍'].includes(normal)) { $('#words').value=''; return lodging.team(); }
  if (['来客','来客名单','导入角色'].includes(normal)) { $('#words').value=''; return lodging.open(); }
  if (wishes.propose(line)) { $('#words').value=''; return; }
  const target = game.scene.exits.find(exit => [exit.name,goNames[exit.id],exit.id === 'bridge' ? '东桥' : ''].includes(normal.replace(/^去/,'')) && normal !== '去');
  if (target) { $('#words').value = ''; return walk(target.id); }
  const stop = destination(normal, game.scene);
  if (stop) { $('#words').value = ''; return guide(stop); }
  if (['猎队交班记录','交班记录','查看交班记录'].includes(normal)) { $('#words').value=''; return hunt(); }
  if (meeting.command(normal)) { $('#words').value=''; return; }
  if (normal.includes('登记厅') && !/^(?:去|进)?登记厅(?:宿舍|空房)?$/.test(normal)) return propose(line);
  if (conflict.command(normal,line)) { $('#words').value=''; return; }
  if (wishes.command(normal)) { $('#words').value=''; return; }
  if (wardrobe.command(normal)) { $('#words').value=''; return; }
  if (decor.command(normal)) { $('#words').value=''; return; }
  const activity = new Map([['休整','rest'],['休息','rest'],['搜寻','search'],['搜索','search'],
    ['求助','help'],['呼救','help'],['沿途祷告','listen'],['护送回城','escort']]).get(normal);
  if (activity || normal === '行程预估' || normal === '理智') {
    $('#words').value = '';
    return activity ? journey.run(activity) : normal === '理智' ? journey.showMind() : journey.plan();
  }
  if (normal === '收起白陶碗' || normal === '放下白陶碗') {
    $('#words').value = ''; return act({ type:'bowl', take:normal.startsWith('收') });
  }
  if (normal === '熄灯' || (normal === '点灯' && game.scene.remaining > 0)) {
    $('#words').value = ''; return act({type:'lamp', on: normal === '点灯'});
  }
  const match = /^(倒入|倒|喝下|喝|点灯)([一二三四五六七八九十]|\d{1,2})?(?:份|碗)?(?:魂|热汤|汤)?$/.exec(normal);
  if (match) {
    const item = match[1].startsWith('倒') ? 'jug' : match[1] === '点灯' ? 'lamp' : 'pot';
    const count = !match[2] ? (item === 'jug' ? 3 : 1) : Number(match[2]) || '零一二三四五六七八九十'.indexOf(match[2]);
    if (count < 1) return notice('请至少选一份。');
    select(item);
    amount = count;
    use(item, count);
  } else if (normal === '吃糕点') use('cake', 0);
  else if (normal === '强化') { select('jug'); extra(); }
  else if (normal === '查看日程') schedule();
  else if ($('#mode').value === 'local') return help();
  else return tell(line);
  $('#words').value = '';
};

async function propose(text) {
  const ticket=epoch;
  lock(true);
  let fallback=false;
  try {
    const plan=await api({op:'propose',...ref,expectedVersion:game.state.version,text});
    if (ticket!==epoch) return;
    $('#words').value='';
    meeting.housing(text,plan);
  } catch (error) {
    if (ticket!==epoch) return;
    if (error.message==='unknown_proposal' && $('#mode').value!=='local') fallback=true;
    else fail(error);
  } finally { if (ticket===epoch) lock(false); }
  if (fallback) return tell(text);
}

function host(op, body, signal) {
  const tag = uuid();
  const channel = port;
  return new Promise((resolve, reject) => {
    const stop = () => {
      channel.postMessage({ op: 'stop', requestId: body.requestId });
      finish(null, 'stopped');
    };
    const timeout = setTimeout(stop, 90000);
    function finish(value, error) {
      clearTimeout(timeout);
      signal.removeEventListener('abort', stop);
      waiting.delete(tag);
      if (error) reject(new Error(error));
      else resolve(value);
    }
    waiting.set(tag, finish);
    signal.addEventListener('abort', stop, { once: true });
    channel.postMessage({ op, tag, saveId: ref.saveId, ...body });
  });
}

async function tell(line,{eventId,retell}={}) {
  if (busy || blocked || !game) return;
  const ticket = epoch;
  const controller = new AbortController();
  const request = { op: 'tell', ...ref, expectedVersion: game.state.version,
    mode: $('#mode').value, prompt: line, requestId: eventId?'event-'+eventId:uuid() };
  if (line && !eventId && !game.bonds.moment && request.mode!=='local') {
    const {current}=currentTurn();
    request.replyTo=retell?current?.replyTo:current?.pageId;
  }
  generation = controller;
  const { signal } = controller;
  signal.addEventListener('abort', () => {
    void api({ ...request, prompt: '', op: 'stop' }).catch(() => {});
  }, { once: true });
  lock(true);
  $('#saved').textContent = '正在写入';
  try {
    let result = await api(request, signal);
    if (result.prompt) {
      const text = await host('generate', { requestId: request.requestId, prompt: result.prompt }, signal);
      result = await api({ ...request, op: 'finish', text }, signal);
    }
    if (ticket !== epoch || signal.aborted) return;
    eventDraft='';
    pageId = result.page.pageId;
    const view = await api({ op: 'open', ...ref }, signal);
    if (ticket !== epoch || signal.aborted) return;
    display(view);
    if (line && !eventId && !retell) $('#words').value = '';
    if (embedded && view.state.version === request.expectedVersion) {
      await host('publish', { page: result.page, requestId: request.requestId }, signal);
    }
  } catch (error) {
    if (ticket === epoch) fail(error);
  } finally {
    if (generation === controller) generation = null;
    if (ticket === epoch) {
      if ($('#problem').hidden) $('#saved').textContent = '已存档';
      if (embedded) checkRows();
      lock(false);
    }
  }
}

// 已明确保留的旧聊天前缀只作历史背景，不能把它的事件并到新支里。
function checkRows() {
  if (!game || !embedded) return;
  const base = recall(key('base'), []);
  const before = recall(key('rows'), []);
  const previous = before.length ? before : base;
  const mismatch = base.some((row, i) => row.hash !== rows[i]?.hash);
  const agreement = align(previous.slice(base.length), rows.slice(base.length), game.pages);
  if (mismatch || !agreement.ok) {
    blocked = true;
    lock(false);
    modal('日志与聊天有出入');
    $('#close').hidden = true;
    const at = mismatch ? 0 : agreement.version;
    node('p', '聊天楼层已删改，或这一页没有可核对的行动。最后能确认的是第 ' + at + ' 步。本地第 ' + game.state.version + ' 步的存档仍然保留。');
    const accept = () => {
      blocked = false;
      remember(key('base'), rows);
      remember(key('rows'), rows);
      $('#modal').close();
      lock(false);
    };
    option('保留本地进度', accept);
    option('从第 ' + at + ' 步另开分支', () => { accept(); fork(at,mismatch?undefined:agreement.selected.at(-1)); });
    return;
  }
  blocked = false;
  remember(key('rows'), rows);
  const latest = agreement.selected.at(-1);
  // 同一次发布会收到即时回执和延迟通知。只在初次载入或酒馆实际翻页时跟随它。
  if (latest && latest !== lastHostPage) pageId = latest;
  lastHostPage = latest;
  showStory();
}

function connect(event) {
  if (!embedded || event.data?.type !== 'soul-port' || !event.ports[0] ||
      !/^http:\/\/(?:127\.0\.0\.1|localhost)(?::\d+)?$/.test(event.origin)) return;
  port?.close();
  port = event.ports[0];
  port.onmessage = ({ data }) => {
    if (data.tag) return waiting.get(data.tag)?.(data.value, data.error);
    if (data.op === 'disconnect') {
      epoch++;
      generation?.abort();
      for (const resolve of waiting.values()) resolve(null, 'host_changed');
      game = null;
      lock(true);
      return;
    }
    if (data.op !== 'rows') return;
    rows = data.rows;
    if (data.saveId !== ref.saveId || !game) {
      ref = { saveId: data.saveId, branchId: 'main' };
      $('#words').value = '';
      $('#mode').value = 'local';
      storyMode();
      blocked = false;
      game = null;
      openGame(recall(key('branch', ''), 'main'));
    } else if (!busy) {
      checkRows();
      if (!blocked) lock(false);
    }
  };
  port.postMessage({ op: 'ready' });
}
lock(true);
if (embedded) window.addEventListener('message', connect);
else openGame(recall(key('branch', ''), 'main'));
window.addEventListener('pagehide', () => generation?.abort());
window.addEventListener('online', () => { if (!$('#problem').hidden) openGame(); });
