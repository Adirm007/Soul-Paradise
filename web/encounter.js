import { changes, result } from './expedition.js';
import { aim, onCell } from './field.js';
import { abilityHint } from './outfit.js';
import { hasNamesake,marked } from './party.js';

const $ = selector => document.querySelector(selector);
const cells = list => list.map(i => i + 1).join('、');
const phaseText = {
  withdrawn:'已经撤离，伤势与行动顺序保留', passed:'已经绕过，未惊动它',
  peace:'回应了你的喊话，四周归于平静', collected:'残魂已收入随身壶', won:'残魂留在第 6 格',
};
const directions = { '-3':'北', '3':'南', '-1':'西', '1':'东' };
const stats = data => '生命 ' + data.hp + '　体力 ' + data.stamina;
const titles = { step:'移位', pulse:'震灯', guard:'守势', chime:'敲响', call:'喊话', leave:'撤离' };
const action = move => ({ type:'encounter', move });
const fullName = fight => (fight.mark || '') + fight.name;

export function encounters({ act, modal, option, node, notice, errors }) {
  let game, fight, selected, phase, callWords='';
  const active = () => phase === 'active';
  const worn = () => game.forecast.gear.items[game.forecast.gear.equipped];
  function follow(track) {
    $('#modal').close();
    if (track.id !== fight.id) return act({type:'track',id:track.id});
  }
  function trails() {
    if (active()) return notice(errors.in_encounter);
    if (!fight) return notice(game.scene.ground ? '太暗了。点亮提灯或布下光球再辨认足迹。' : '附近没有可追踪的足迹。');
    const choices = game.scene.tracks;
    if (!choices.length) return notice('只发现了'+fullName(fight)+'的痕迹。');
    modal('灯下足迹 · '+game.scene.here.name);
    const list=node('div','');
    list.id='trails';
    for (const track of choices) {
      const current=track.id===fight.id;
      const row=option('',()=>follow(track),list);
      row.dataset.track=track.id;
      row.setAttribute('aria-current',String(current));
      const symbol=$(track.id==='ninth-arch'?'#eyes svg':'#tracks svg').cloneNode(true);
      symbol.setAttribute('aria-hidden','true');
      row.append(symbol);
      const description=node('span','',row);
      node('strong',track.label,description);
      const note=track.phase==='won' ? track.sign : phaseText[track.phase] || track.sign;
      node('small',note,description);
      node('span',current?'眼前':track.fixed?'转回':'追踪',row);
    }
    node('p','认准斑纹再追。追踪不走时，猎队会避开你追过的鹿。').className='trailNote';
  }
  function explain(route, title) {
    node('h3',title);
    if (route.reason) {
      node('p',route.reason === 'panic' ? '先摆脱独见追杀，恢复到 16 再来。' : errors[route.reason]);
      return;
    }
    const { after, report, home } = route;
    node('p','半小时后　理智 ' + result(after) + '　·　灯余 ' + after.remaining + ' 段');
    if (report) node('p',changes(report)).className = 'costs';
    node('p','随后原路回城　' + result(home) + (home.clock ? '　·　' + home.clock : ''));
  }
  function enter(move) {
    $('#modal').close();
    return act(action(move));
  }
  function preview() {
    const data = game.forecast.encounter;
    if (!fight || !data) return notice('灯下没有需要应对的动静。');
    modal(fullName(fight) + (active() ? ' · 退路' : ' · 遭遇预览'));
    node('p',stats(fight.vigor) + '　·　' + fight.name + ' ' + fight.health + ' / ' + fight.maxHealth);
    const ally=game.party.find(p=>p.id===fight.ally);
    node('p',ally ? '本轮援护　'+ally.name+(ally.id==='night'?'':'　'+marked(ally.id)) :
      '本轮无人援护。');
    const spent=game.forecast.gear.equipped==='bell' && game.forecast.gear.bell!=='ready';
    node('p', worn() ? '已装备'+worn().gear+'　·　'+(spent?'已响过':worn().cost) :
      active()?'未装备能力。退出对峙后可在「行装」里选择一件。':'未装备能力。可在对峙前打开「行装」选择一件。');
    node('p','对峙时停表。每次行动后等你决定，全场结束才结算半小时。撤离保留站位、伤势和行动进度。光下休整可恢复生命和体力。');
    node('p',fight.canCall ? '已经听懂了回应，可以直接喊话。' :
      '可到第 ' + (fight.fixture.cell+1) + ' 格敲响' + fight.fixture.name + '，试着和它说话。');
    if (fight.form==='ray') node('p','它先追着你脚下的一列，再横扫一行。看清危险格再移步。平息后它会在夜里牵车。');
    explain(data.engage,'对峙后撤离、平息或取胜');
    if (!active() && !data.engage.reason) {
      const start = option(phase === 'withdrawn' ? '继续对峙' : '进入对峙', () => enter('engage'));
      start.id = 'engage';
      start.className = 'gold';
    }
    if (data.skirt) {
      explain(data.skirt,fight.form==='ray'?'解开缆绳绕行 · 只开白班，不收魂':'绕行 · 不再与它对峙，也不收魂');
      if (!data.skirt.reason) option('确认绕行', () => enter('skirt')).id = 'skirt';
    }
  }
  function hint(move) {
    const n = fight.fixture.cell + 1;
    switch (move) {
      case 'invoke': return abilityHint(game,errors);
      case 'step': return '体力不足，先用守势恢复。';
      case 'pulse': return fight.vigor.stamina < 2 ? '震灯需要 2 点体力。' : '震灯只能触及两步以内的格子。先向它靠近。';
      case 'chime': return fight.chimed ? '已经敲响，可以喊话。' : '先移到第 ' + n + ' 格，才能敲响' + fight.fixture.name + '。';
      case 'call': return '先敲响第 ' + n + ' 格的' + fight.fixture.name + '，让它听见你。';
      default: return '该格不可达，请选择相邻的空格。';
    }
  }
  function choose(key,words='') {
    if (!active()) return;
    const area = $('#outcome'), execute = $('#execute');
    const choices = game.forecast.encounter.choices;
    selected = choices[key];
    callWords=key==='call' && selected?words:'';
    const move = selected?.action.move ?? key;
    area.replaceChildren();
    execute.hidden = !selected;
    $('#resolve').classList.toggle('lethal', selected?.phase === 'lost');
    for (const button of $('#moves').children) button.setAttribute('aria-pressed',String(button.dataset.move === move));
    const target = {wind:fight.target,wisp:fight.position,tide:fight.position,bell:fight.target};
    aim(fight, move, move === 'invoke' ? target[selected?.action.item] : selected?.action.cell);
    if (!key) {
      node('span','点相邻格移位，或选择行动查看结果。确认前不走时。',area);
    } else if (key === 'step' && fight.reachable.length) {
      for (const cell of fight.reachable) {
        const label = directions[cell-fight.position] + ' · ' + (cell+1) + ' 格';
        option(label + (fight.danger.includes(cell) && fight.order.includes('foe') ? ' 危' : ''),
          () => choose('step-' + cell),area);
      }
    } else if (!selected) node('span',hint(key),area);
    else {
      const { phase:end, health, ticks, log } = selected;
      const verb = move === 'step' ? '移到 ' + (selected.action.cell+1) + ' 格' : move === 'chime' ? '敲响' + fight.fixture.name :
        move === 'invoke' ? worn().name : titles[move];
      const after = game.forecast.gear.invoke?.after;
      const extra = move !== 'invoke' ? '' : selected.action.item === 'wisp' ? '　壶余 '+after.jug+' 份' :
        selected.action.item === 'tide' ? '　理智 '+result(after) : '';
      node('strong',(end === 'lost' ? '致命 · ' : '预览 · ') + stats(selected) + '　' + fight.name + ' ' + health + extra,area);
      const line=callWords?Array.from(callWords).slice(0,24).join(''):'';
      node('span',(line?line+(line===callWords?'　':'…　'):'')+log.join('') + (ticks ? ' 本场结束，经过半小时。' : ''),area);
      execute.textContent = end === 'lost' ? '仍要' + verb : '确认' + verb;
    }
  }
  function execute() {
    if (active() && selected) return act(selected.action,callWords);
  }
  function paintTurn() {
    const { order, name, health, maxHealth, vigor, max, intent, danger, fixture, gauge } = fight;
    const names = { player:'你', night:fight.ally==='night'?'同行':fight.allyName, foe:name };
    $('#tactics').dataset.health = health;
    $('#adversary').textContent = fullName(fight) + ' ' + health + ' / ' + maxHealth;
    $('#vitals').textContent = '生命 ' + vigor.hp + '/' + max.hp + '　体力 ' + vigor.stamina + '/' + max.stamina;
    $('#intent').textContent = intent + (order.includes('foe') ? ' · 危险 ' : ' · 下次出手 ') + cells(danger) + ' 格';
    $('#initiative').replaceChildren();
    node('b','停表', $('#initiative'));
    const label=Array.from(names.night);
    const short=label.length>4?label.slice(0,3).join('')+'…':names.night;
    const guest=game.scene.guests.find(p=>p.id===fight.ally);
    const duplicate=guest && hasNamesake(game,guest);
    const full=id=>id==='night' && guest ? guest.name+' '+marked(guest.id) : names[id];
    const queue=node('span','',$('#initiative'));
    for (const [i,id] of order.entries()) {
      if (i) queue.append('  ›  ');
      queue.append(id==='night'?short:names[id]);
      if (id==='night' && duplicate) node('small',marked(guest.id),queue);
    }
    queue.setAttribute('aria-label',order.map(full).join('，'));
    $('#fuel').textContent = '灯余 ' + game.scene.remaining + ' 段' + (game.scene.lampGrace ? ' +1' : '') +
      (game.scene.wisp ? ' · 光球 '+game.scene.wisp.remaining+' 段' : '');
    $('#gauges').replaceChildren();
    for(const id of ['player','night','foe']) {
      if (id === 'night' && !game.scene.companion) continue;
      const row = node('div','', $('#gauges'));
      node('span',names[id],row).title=full(id);
      node('i','',node('div','',row)).style.width = gauge[id] + '%';
      node('span',gauge[id] + ' / 100',row);
    }
    const costs = {step:'体力 −1',pulse:'体力 −2',guard:'体力 +3',chime:(fixture.cell+1)+' 格',call:fight.canCall?'可回应':'未听见',leave:'半小时'};
    $('#moves').replaceChildren();
    const options = Object.entries(titles);
    if (worn()) {
      options.splice(4,0,['invoke',worn().name]);
      costs.invoke = game.forecast.gear.invoke.reason === 'spent' ? '已用' : worn().cost.replace('壶中魂 1 份','魂 −1').replace('理智 ','理智 −').replace('体力 ','体力 −');
    }
    for (const [move,title] of options) {
      const button = option(move === 'chime' ? fixture.name : title,() => choose(move),$('#moves'));
      button.dataset.move = move;
      node('small',costs[move],button);
      const available = move === 'step' ? fight.reachable.length : game.forecast.encounter.choices[move];
      if (!available) {
        button.className = 'unready';
        button.title = hint(move);
      }
    }
    choose(null);
  }
  function paint(view) {
    game = view;
    fight = view.scene.encounter;
    phase = fight?.phase === 'won' && !fight.remains ? 'collected' : fight?.phase;
    selected = null;
    $('main').dataset.fight = phase ?? '';
    $('#encounter').hidden = !fight;
    $('#initiative').hidden = $('#tactics').hidden = $('#timing').hidden = !active();
    $('#contact').hidden = active();
    $('#tracks').hidden = !fight || active() || !view.scene.tracks.length;
    $('#tracks span').textContent = view.scene.tracks.length;
    if (!fight) return;
    if (active()) return paintTurn();
    $('#challenge').hidden = !view.forecast.encounter;
    $('#claim').hidden = phase !== 'won';
    $('#claim').textContent = '收取残魂 · ' + fight.remains + ' 份';
    $('#foe').textContent = fullName(fight);
    const trail=view.scene.tracks.find(t=>t.id===fight.id);
    const ray={available:'雪沿着绳子往天上落。',withdrawn:'还在缆绳旁，能继续对峙。',peace:'夜里也会来牵车。',passed:'已解开缆绳，白班通车。',collected:'已收取残魂，白班通车。'};
    $('#trace').textContent = (phase==='available'||phase==='withdrawn') && fight.canCall ? '已听见回声，对峙时可直接喊话' :
      (fight.form==='ray'?ray[phase]:null) ?? phaseText[phase] ?? trail?.sign ?? (fight.form === 'deer' ? '有蹄声贴着灯影走。' : '水正沿着桥拱往上流。');
  }
  function inspect() {
    if (active()) choose('pulse');
    else if (phase === 'won') enter('claim');
    else preview();
  }
  function command(line,raw=line) {
    if (['足迹','查看足迹','追踪'].includes(line) || /^追踪.{1,10}(鹿|拱)$/.test(line)) {
      const track=game.scene.tracks.find(t=>line==='追踪'+t.label);
      if (active() || !track) trails();
      else if (track.id===fight.id) notice('你已在追踪'+track.label+'。');
      else follow(track);
      return true;
    }
    if (!fight) return false;
    if (['对峙','遭遇预览','战斗预览',fight.name,fullName(fight)].includes(line)) preview();
    else if (line === '绕行' && !active()) preview();
    else if (['收魂','收取残魂'].includes(line) && phase === 'won') enter('claim');
    else if (active()) {
      const match = /^移(?:到|至|位)?第?([1-9])格?$/.exec(line);
      const move = Object.keys(titles).find(key => titles[key] === line);
      if (fight.form==='ray' && /^(?:喊话|我?(?:对|向|朝)听铃鳐(?:喊话?|说))[：:，,].+/u.test(line)) choose('call',raw);
      else if (match) choose('step-' + (Number(match[1])-1));
      else if (move) choose(move);
      else if (worn() && [worn().name,worn().gear,'使用'+worn().name].includes(line)) choose('invoke');
      else if (['拨铃','敲环',fight.fixture.name,'敲响'+fight.fixture.name].includes(line)) choose('chime');
      else if (line === '确认' && selected) execute();
      else if (line === '取消') choose(null);
      else return false;
    } else return false;
    return true;
  }
  onCell(cell => {
    if (!active()) return;
    if (cell === fight.target) choose('pulse');
    else if (cell === fight.fixture.cell && cell === fight.position) choose('chime');
    else if (cell === fight.position) choose('guard');
    else choose('step-' + cell);
  });
  $('#risk').onclick = $('#challenge').onclick = preview;
  $('#tracks').onclick = trails;
  $('#claim').onclick = () => enter('claim');
  $('#execute').onclick = execute;
  return { paint, inspect, command, active, choose, trails };
}
