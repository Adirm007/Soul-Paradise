import { dailyNote, shortage } from './guide.js';
const $ = selector => document.querySelector(selector);
const names = {
  eternal: '永夜', light: '光照', dark: '无光', rest: '放松', danger: '紧张', panic: '持续恶化',
  daily: '日常信仰', prayer: '祷告', gift: '受赠', miracle: '神术', memory:'回忆', limit: '上下限修正',
};
const actions = {
  rest: { type:'segment', activity:'rest' },
  search: { type:'segment', activity:'search' },
  help: { type:'segment', activity:'help' },
  escort: { type:'escort' },
  listen: { type:'travel', to:'arch', prayer:'listener' },
};
const titles = { rest:'平静休整', search:'深入搜寻', help:'举灯求助', listen:'沿途祷告', escort:'护送回城' };
const sources = { sun:'日照', fire:'营火', lamp:'提灯', wisp:'光球', beacon:'镜灯',returnLamp:'回程灯' };
const signed = value => value === 0 ? '±0' : value < 0 ? '−' + -value : '+' + value;
const mind = data => data.current + ' / ' + data.recoverableMax;
export const changes = report => Object.entries(report.sources).map(([key, cost]) =>
  names[key] + ' ' + signed(cost)).join('　');
const summary = report => '理智 ' + signed(report.delta) + ' · 上限 ' + signed(report.capChange) + '　' + changes(report);
export const result = data => {
  if (!data || data.reason) return data?.reason === 'insufficient' ? '日程缺魂' : '未知';
  if (!data.alive) return '途中倒下';
  const danger = data.rescue !== null ? ' · 追杀' : data.current <= 30 ? ' · 惊恐' : '';
  return mind(data) + danger;
};

export function expedition({ act, modal, node, option, notice, errors, guide, schedule, fork }) {
  let view;
  function apply(action) {
    $('#modal').close();
    act(action);
  }
  function showMind() {
    modal('理智与永夜');
    const stats = view.state.lives.player.sanity;
    node('h3', '当前 ' + mind(stats) + '　·　基础上限 ' + stats.baseMax);
    node('p', '灰纹内暂时无法恢复 ' + (stats.baseMax - stats.recoverableMax) +
      ' 点。永夜里每段降低上限 2 点，回到聚落平静休整，每段先恢复上限 10 点。');
    if (view.report) {
      node('h3', (view.report.sources.miracle ? '施术收支　' : '上段收支　') + signed(view.report.delta) + '　·　上限 ' + signed(view.report.capChange));
      node('p', changes(view.report)).className = 'costs';
    }
    node('p', '一段是半小时。无光时，即使休整也会损失理智。提灯每份魂照四段，熄灯能保留余量。');
    node('p', '理智降至 30 会惊恐，精细动作受阻。降至 15 会遇到只有你能看到的追杀，须在两段内回到 16。恢复至 31 才能平静下来。');
    option('查看行程预估', plan);
  }
  function plan() {
    const { forecast, scene } = view;
    const { here } = scene;
    modal('行程预估');
    node('p', dailyNote(view) + '。提灯余 ' +
      scene.remaining + ' 段' + (scene.lampOn ? '（点亮）' : '（熄灭）'));
    if (shortage(view)) node('p', shortage(view));
    if (here.id==='kitchen') option('查看日程', schedule);
    option(scene.mail?'雪路图':'东桥指南', guide);
    const safe = [here, ...scene.exits].find(place => place.lit);
    if (scene.wisp) node('p','此处光球还可照明 '+scene.wisp.remaining+' 段，不会随人移动。');
    if (scene.returnLamp) node('p','回程灯还可照亮这间屋 '+scene.returnLamp.remaining+' 段，离开后继续计时。');
    if (scene.lampGrace) node('p','迟来的钟仍有效。下一段提灯不耗油。');
    node('p', safe ? '就近光源　' + safe.name + ' · ' + sources[safe.source] : '附近没有已知的可靠光源。');
    if (forecast.outing) node('p', (scene.exits.find(exit=>exit.id==='street')?.settled?'在旧街搜寻　':'出城到旧街搜寻，再折回内街　') + result(forecast.outing.home));
    if (!here.settled) node('p', '现在原路回城　' + result(forecast.home) +
      (forecast.home.clock ? '　·　' + forecast.home.clock : ''));
    if (scene.encounter?.phase === 'active') {
      node('p','回城预估已计入撤离对峙的半小时。撤离后才能赶路。');
      return;
    }
    node('h3', '沿途与返程');
    for (const exit of scene.exits) {
      const row = node('section', '');
      row.className = 'entry';
      const route = forecast.routes[exit.id];
      node('strong', exit.name + '　·　' + (exit.ticks ? '半小时' : '不计时'), row);
      if (route.reason) node('p', errors[route.reason] || '无法前往', row);
      else {
        node('p', '抵达 ' + result(route.after) + (exit.settled ? '' : '　·　回城 ' + result(route.home)), row);
        if (route.report) node('small', changes(route.report), row);
      }
    }
    node('p', '按现在的灯火与日程原路折返，进城后未计休整。未探明的危险仍是未知。');
    for (const key of ['rest','search','help','escort','listen']) {
      if (forecast.activities[key]) option(titles[key] + '预览', () => preview(key));
    }
  }
  function preview(key) {
    const route = view.forecast.activities[key];
    if (!route) return notice(key === 'escort' ? '已经在聚落里了。' : '从桥外旧街下拱洞时才能沿途祷告。');
    modal(titles[key]);
    if (route.reason) return node('p', errors[route.reason] || '此刻无法行动。');
    const { report, after, home } = route;
    if (key === 'listen') {
      if (!after.alive) node('p','你已来不及走到拱洞发出祷告。');
      else node('p', '沿旧街的木梯去桥下拱洞，向垂听者求问此处最后一次获答的请求。' +
        (report?.sources.gift ? '此行会收到「回声」，祷告与受赠各付一次代价。' :
          view.state.echo ? '已经得到过回声，再次祈祷仍需付出代价。' : '这次祷告没有得到回应。'));
    }
    const helper=view.party.find(p=>p.id===view.forecast.support[key]);
    if (key === 'help') node('p', helper.name+'会陪你坐下。没有光时，会先用余油点灯。油尽则从壶里取 1 份魂。');
    if (key === 'escort') node('p', helper.name+'会领你回到最近的聚落。能供灯时会先举灯，路上仍有损耗。仅跨过门槛不计时，也不会驱散追杀。');
    if ((key === 'help' || key === 'escort') && after.alive) {
      node('p', '本次用魂 ' + (view.state.balances.jug - after.jug) + ' 份，壶内余 ' + after.jug + ' 份。');
    }
    if (report) {
      node('h3', after.place + '　·　' + (after.ticks>1?after.ticks+' 段后':'半小时后')+' '+result(after));
      node('p', changes(report)).className = 'costs';
      node('p', '理智 ' + signed(report.delta) + '　·　可恢复上限 ' + signed(report.capChange) +
        '　·　提灯余 ' + after.remaining + ' 段');
      if (!view.scene.here.settled && key !== 'escort') node('p', '随后直接回城　' + result(home));
    } else if (after.alive) node('p', '跨过门槛　·　理智 ' + result(after));
    if (after.alive && after.rescue !== null) node('p', '行动后还剩 ' + after.rescue + ' 段救援时间。');
    if (!after.alive) node('p', '追杀已到眼前。继续耗时将会死亡。');
    const button = option('确认' + titles[key], () => apply(actions[key]));
    button.id = 'commit';
    button.className = 'gold';
  }
  function run(key) {
    const route = view.forecast.activities[key];
    if (key !== 'rest' || !route?.after?.alive) return preview(key);
    apply(actions[key]);
  }
  function paint(game) {
    view = game;
    const { state, scene, forecast } = view;
    const { current, baseMax, recoverableMax } = state.lives.player.sanity;
    $('#mind').textContent = current + ' / ' + recoverableMax;
    $('.meter i').style.width = current / baseMax * 100 + '%';
    $('.meter b').style.width = (baseMax - recoverableMax) / baseMax * 100 + '%';
    $('#mindInfo').title = '查看理智收支 · 基础上限 ' + baseMax + '，暂时无法恢复 ' + (baseMax - recoverableMax) + ' 点';
    $('#plan span').textContent = scene.here.settled ? '行程预估' : '返程 ' + result(forecast.home);
    $('#listen').hidden = !forecast.activities.listen;
    $('#listen').textContent = '沿途祷告 · 去拱洞';
    $('main').dataset.mood = scene.status;
    $('#mindInfo').dataset.mood = scene.status;
    const fallen = scene.status === 'fallen';
    $('#retryLife').hidden = !fallen;
    const last=view.steps.at(-1);
    $('#retryLife').textContent=last?.action.type==='settleDay' && last.turn?.ticks ? '回到休整前' : '从遇险前分支';
    $('.march').hidden = fallen;
    if (fallen) {
      $('#escort').hidden = true;
      $('#warning').hidden = false;
      $('#symptom').textContent = '你已倒下 · 此处留下残魂 ' + state.lives.player.remains + ' 份';
      return;
    }
    const frightened = scene.status === 'hunted' || scene.status === 'panic';
    $('#rescue').hidden = !frightened;
    $('#escort').hidden = !frightened || scene.here.settled;
    $('#warning').hidden = !frightened && scene.status !== 'uneasy';
    const left = scene.threat?.left;
    $('#symptom').textContent = scene.threat
      ? left ? '独见追杀 · 还剩 ' + left + ' 段，须恢复到 16' : '救援时间已尽，下一段开始时将会死亡'
      : frightened ? '惊恐 · 手抖难以精细操作，恢复到 31 后平静' : '心跳加快 · 理智降至 30 会陷入惊恐';
    for (const [key, selector] of [['rest','#rest'],['search','#search'],['help','#rescue']]) {
      const { report, reason } = forecast.activities[key];
      $(selector + ' small').textContent = report ? signed(report.delta) : reason ? '不可用' : '致命';
      $(selector).title = report ? '半小时 · ' + summary(report) : errors[reason] || '追杀将至';
    }
  }
  function record(row, turn, action) {
    if (!turn?.report) return;
    const period = action?.type==='settleDay' ? '休整 '+turn.ticks+' 段合计 · ' : turn.ticks>1 ? '最后一段 · ' : '';
    node('small', period + summary(turn.report), row).className = 'recordCost';
  }
  $('#mindInfo').onclick = showMind;
  $('#plan').onclick = plan;
  $('#rest').onclick = () => run('rest');
  $('#search').onclick = () => run('search');
  $('#rescue').onclick = () => run('help');
  $('#escort').onclick = () => run('escort');
  $('#retryLife').onclick = () => {
    const last = view.steps.at(-1);
    if (last?.turn?.fallen && (last.turn.encounter || last.action.type==='settleDay' && last.turn.ticks))
      return fork(last.expectedVersion);
    const start = view.steps.findLast(step => {
      const report = step.turn?.report;
      return report && report.next.current <= 15 && report.next.current - report.delta > 15;
    });
    fork(start?.expectedVersion ?? 0);
  };
  $('#listen').onclick = () => run('listen');
  return { paint, record, run, plan, showMind };
}
