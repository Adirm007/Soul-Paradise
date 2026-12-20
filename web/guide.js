const $ = selector => document.querySelector(selector);

export function dailyNote({ state, forecast }) {
  const { meals, journey: { reserve } } = forecast;
  return '壶 ' + state.balances.jug + ' 份　·　三餐 ' + meals + ' 份，供灯 ' + (reserve - meals) + ' 份，留足 ' + reserve + ' 份';
}

export function shortage({ state, forecast, scene }) {
  const { jug, pot } = state.balances;
  const amount = Math.round((forecast.journey.reserve-jug)*1000)/1000;
  if (amount <= 0) return '';
  const stock=scene?.chest?.souls??0;
  const box=stock>0?'眼前的木箱里还有 '+stock+' 份，可以取回壶里。':'';
  const advice = pot > 0 ? '锅里还有 ' + pot + ' 份，在食堂选汤锅可以舀回。' : '';
  return '日程还差 ' + amount + ' 份。' + box + advice +
    (pot+stock < amount ? '可去有足迹的地方收魂，或在旅途记录从用魂前分支。' : '');
}

const stops = {
  kitchen: ['食堂', 0, 1], bridge: ['内街', 1, 1], street: ['旧街', 2, 1], camp: ['营火', 3, 1],
  hall: ['登记厅', 1, 0], room: ['空屋', 2, 0], cellar: ['地窖', 0, 2], arch: ['拱洞', 2, 2],
};
const snowStops = { camp:['营火',0,2],ridge:['山脊',1,1],cable:['索桥平台',2,2],well:['日井镇',3,0] };

// 只认完整的单句去向。即使认得地名，也先翻开对应的一页，等旅人自己决定是否出发。
export function destination(line, scene) {
  const match = /^(?:我(?:想|要|打算)?|请)?(?:去|到|回到?|前往|走去|走到|进|再去|下到)(.+?)(?:看看|看一看|走走)?$/.exec(line);
  if (!match) return;
  const place = match[1];
  return scene.exits.find(exit => [exit.name, (stops[exit.id]??snowStops[exit.id])?.[0]].includes(place) ||
    (exit.id === 'bridge' && place === '东桥'))?.id;
}

function notes({ state, scene, forecast }, id) {
  const { east, here, threat } = scene;
  const { checks, lodging } = forecast.journey;
  const current = here.id === id;
  if (current) {
    if (scene.status === 'fallen') return '你已倒下。翻开旅途记录，可以从出事前另走一条路。';
    if (scene.encounter?.phase === 'active')
      return '正在对峙。看指南不走时。' + (scene.encounter.canCall ? '现在能喊话了。' : '先看本场退路，再决定是否撤离。');
    if (threat) {
      if (!threat.left) return '救援时间已尽。下一段开始时就会倒下，可以从遇险前另开分支。';
      if (here.settled && here.lit) return '追杀还在。趁这里有光，立刻休整。理智回到 16，追杀才会停止。';
      const escort = forecast.activities.escort?.after;
      if (escort?.alive && !escort.ticks)
        return '跨回内街不花时间。请同行者护送，再在亮处休整。过门本身不会赶走追杀。';
      return '还剩 ' + threat.left + ' 段。先看求助和护送的结果，务必把理智救回 16。';
    }
    if (scene.status === 'panic' && here.lit && here.settled) return '先在光里休整，理智恢复到 31 才能交接。';
    if (forecast.faith.pending) return '掌心有人叩了七下。打开「七响」可追问一句，再亲口回答。也可以留到稍后再答。';
    if (forecast.council?.delegated) return '后勤组正在代管。要亲自交接住户，先去班表收回排班表。';
  }
  if (id === 'hall') return lodging === 'hall' ? '四名桥工住在后间。食堂留下长桌，近桥仍可开猎。' :
    (east === 'wild' ? '不想停猎？' : '需要收回木架？回去打开东桥计划。') +
    '可以在日志里提议“把登记厅的空房改成宿舍”。亲自看过四个铺位再决定。';
  if (id === 'cellar') return '城里的暗室不会自然生怪。供灯一份，开箱存些魂，出门再回来看看。登记厅和旧街空屋也有各自的木箱。';
  if (id === 'kitchen' || id === 'bridge') {
    if (lodging === 'hall') return '桥工已经搬进登记厅。若想换去旧街，先在东桥计划里安排他们搬回食堂，收回木架和睡袋。';
    if (east === 'district') return '早餐摊搬去旧街了。去桥东看看第一班人从哪里出城。';
    if (east === 'waiting') return '旧街交接完了。回食堂查看日程，结算一日，清晨六点去旧街看日出。';
    if (east === 'outpost') return '蓝棚下有人轮班了。再去东桥计划，比较动用储备、停用货梯和签贸易协议的代价。';
    if (checks.every(c => c.done)) return '四处都查过了。打开东桥计划，可以设立前哨，也可以另找住处。';
    if (forecast.faith.deed?.received) return '掌心的敲击停了。该沿着石栏找旧街的鹿，再去桥下看看。别忘了给回程留油。';
    if (forecast.faith.deed) return forecast.faith.deed.ready ? '掌心还有七道印。再从内街往东走，听听有什么动静。' :
      '掌心还有七道印。先在行装把生命上限强化到 10，再从内街往东走。';
    if (id === 'kitchen') {
      const need = Math.max(0, 10 - forecast.gear.max.hp);
      const prep = need ? '在行装里再强化 ' + need + ' 次，再' : '现在可以';
      return '想听见掌心的祷告？' + prep + '去内街替人托闸。新档的八份魂，可以留两份路上点灯，四份过夜。';
    }
    return '守卫正在侧闸等人搭手。点闸门或打开祈愿，替人托闸。生命上限到 10 再往东走，留心掌心。';
  }
  if (scene.tram && (id==='camp' || id==='cable')) {
    const {status,used,night}=scene.tram;
    if (status==='tied') return id==='camp'?
      '新洗的灯罩里，雪点正往上飘。沿背光山脊步行两段就能到索桥平台。':
      '吊篮悬在半空。走路可以直接通过。想搭车，可以到平台查看缆绳和站铃。';
    if (status==='used') return '今天已经'+(used.move==='ride'?'坐过缆车':'托运过一份魂')+'。灰港早上六点，票孔会合拢。步行仍走背光山脊。';
    if (status==='closed') return '白崖上午十点开车，晚上十点收班。步行经过背光山脊不受班次影响。';
    return (night?'听铃鳐夜里也会来牵车。':'芬恩在平台值班。')+'营火和平台间乘车只要半小时，平台还可托运一份魂到灰港。两面车票今天只能选一次。';
  }
  if (id==='well' && scene.operator && !scene.operator.working) return '芬恩在井边的小凳上暖手。这里比灰港快四小时。白崖上午十点，他会回到索桥平台。';
  if (id==='camp' && scene.shade) return '镜灯已经装好。在营火领灯罩，送去日井镇清洗，再回到这里签收。点「换灯罩」也能重读原信。';
  if (id === 'camp') return scene.visited.includes('camp') ? '新路向东通往白崖山脉。可以在这里寄出信件，跟着邮箱走三段，或留在火边等七段。' :
    '查过营火就能折返。火堆不消耗灯油，提灯会。熄灯能留住余油，回程前记得看理智预估。';
  if (id === 'ridge') return scene.mail?.status==='installed'?'镜灯照亮了路标。山脊仍在永夜，休整无法消除灰区。':
    '雪路上只有这一段没有固定的火。出发前备好提灯，带回镜片后也要照亮灯槽才能装上。';
  if (id === 'cable') return '索桥平台有火盆。经过时可以收起提灯，折返山脊前再点亮。火盆照得到人，迎不来日出。';
  if (id === 'well') return '日井镇比灰港快四小时。当地 11:00–13:00 阳光才落进井里。这里有人长住，火盆旁休整能恢复理智上限。';
  if (id === 'room') return lodging === 'room' ? '屋里已有四个睡袋。旧街第一次日出后，室内仍需自己照明。' :
    '空屋在旧街北面。到屋里时要有光，看清折床才算查过。灯油不足，也能进屋后再点灯。';
  const done = checks.find(c => c.id === id)?.done;
  if (id === 'arch' && done) return '桥下的退路已经查清。拱洞遮住了天光，仍要自带照明。';
  if (id === 'arch') return state.echo ? '已经听过最后那句话。面对第九拱时，进入对峙，试着喊话。也可以从浅滩绕开。' :
    '从旧街沿途祷告，或在拱洞祈求回声。听见最后的祈声，再在对峙中喊给第九拱听。';
  if (east === 'district') return '条纹棚下就是搬来的早餐摊。首班车清晨六点走外线，半小时后到营火。';
  if (done) {
    const next = ['arch','room','camp'].map(k => checks.find(c => c.id === k)).find(c => !c.done);
    return next ? '旧街的退路查过了。接下来可以' + next.task + '。' :
      '四处都已查过。回内街讨论计划。惊恐时请同行者护送。';
  }
  return '举灯才看得见沿阴鹿。一份能照四段。打开遭遇预览，绕行也能找出退路。';
}

// 只读指南。地名用来选择说明，出发沿用所在场景的相邻出口和试算。
export function routeBook(game, tools, focus, snow) {
  const { modal, node, option, walk, errors, schedule, records, preview, council, prayer, post }=tools;
  const { scene, forecast } = game;
  const { checks, lodging } = forecast.journey;
  snow ??= focus ? !(focus in stops) || (focus==='camp' && scene.here.id==='ridge') : !!scene.mail;
  const group = snow?snowStops:stops;
  modal(snow?'白崖山脉 · 雪路图':'明天，桥上会出太阳');
  const book = node('section', '');
  book.id = 'routeBook';
  book.dataset.east = scene.east;
  const caption = node('div', '', book);
  caption.className = 'line';
  node('span', (snow?'灰港 ':'东桥指南　·　') + scene.innClock, caption);
  if (snow) node('span','日井镇 '+scene.snowClock,caption);
  else node('span', '勘察 ' + checks.filter(c => c.done).length + ' / ' + checks.length, caption);
  const map = $(snow?'#snowMap':'#guideMap').content.firstElementChild.cloneNode(true);
  book.append(map);
  const detail = node('section', '', book);
  detail.className = 'roadNote';
  detail.setAttribute('aria-live', 'polite');
  const set = id => {
    for (const b of map.querySelectorAll('button')) b.setAttribute('aria-pressed', String(b.dataset.stop === id));
    detail.replaceChildren();
    const current = scene.here.id === id;
    const exit = scene.exits.find(place => place.id === id);
    const check = checks.find(c => c.id === id);
    const line = node('div', '', detail);
    line.className = 'line';
    const name = current ? scene.here.name : exit?.name ?? map.querySelector('[data-stop=' + id + '] span').textContent;
    node('strong', (current ? '此处 · ' : '') + name, line);
    if (check) node('small', check.done ? '已查' : '待查', line);
    node('p', notes(game, id), detail);
    const route = forecast.routes[id];
    if (!exit) return;
    if (!route?.after) return node('small', errors[route?.reason] || '暂时无法前往。', detail);
    const { after } = route;
    const cost = !after.alive ? '途中倒下' : '抵达理智 ' + after.current + ' / ' + after.recoverableMax +
      (after.rescue !== null ? ' · 追杀' : after.current <= 30 ? ' · 惊恐' : '');
    const row = node('div', '', detail);
    row.className = 'roadWalk';
    node('small', (exit.ticks ? '半小时' : '不计时') + ' · ' + cost, row);
    option('前往' + name, () => { $('#modal').close(); walk(id); }, row).id = 'walkHere';
  };
  for (const [id, [title, col, row]] of Object.entries(group)) {
    const button = option('', () => set(id), map);
    button.dataset.stop = id;
    button.style.gridArea = (row + 1) + ' / ' + (col + 1);
    const name = id === 'room' && lodging === 'room' ? '住屋' : title;
    node('span', name, button);
    const here = scene.here.id === id;
    if (here) button.setAttribute('aria-current', 'location');
    if (checks.some(c => c.id === id && c.done)) {
      button.dataset.done = 'true';
      button.setAttribute('aria-label', name + '，已查');
    }
  }
  set(focus ?? (scene.here.id in group ? scene.here.id : 'camp'));
  const stock = node('div', '', book);
  stock.className = 'roadStock';
  node('span', dailyNote(game), stock);
  node('span', '灯油余 ' + scene.remaining + ' 段', stock);
  if (shortage(game)) node('p', shortage(game), stock);
  const foot = node('footer', '', book);
  if (scene.status === 'fallen') return option('旅途记录', records, foot);
  if (scene.visited.includes('camp')) option(snow?'东桥指南':'雪路图',()=>routeBook(game,tools,undefined,!snow),foot);
  if (snow && scene.mail) option(scene.shade?'换灯罩':'邮件',post,foot);
  if (snow && (scene.tram || scene.operator) && scene.encounter?.phase!=='active')
    option(scene.tram?.ticket?'查看车票':scene.tram?'查看缆车':'看看芬恩',tools.station,foot).id='routeTram';
  option('行程预估', preview, foot);
  if (forecast.council) option('东桥计划', council, foot);
  if (scene.here.id === 'kitchen') option('查看日程', schedule, foot);
  if (scene.encounter?.phase !== 'active' && (forecast.faith.pending || forecast.faith.options.gate))
    option(forecast.faith.pending ? '掌心七响' : '查看侧闸', prayer, foot);
}
