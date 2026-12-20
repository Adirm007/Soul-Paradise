import { changes, result } from './expedition.js';

const $ = selector => document.querySelector(selector);
const icon = (parent, id) => {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns,'svg');
  const use = document.createElementNS(ns,'use');
  use.setAttribute('href','#kit-'+id);
  svg.setAttribute('aria-hidden','true');
  svg.append(use);
  parent.append(svg);
};

export function abilityHint(game, errors) {
  const { equipped, invoke } = game.forecast.gear;
  const reason = invoke?.reason;
  if (reason === 'unchanged') return equipped === 'wind'
    ? '已经有了回声。进入对峙后可以直接喊话。' : '萤火已在脚下，还能照明两段。';
  if (reason === 'out_of_reach') return equipped === 'wind'
    ? '要先在旧街或拱洞看清还没平息的动静。' : '出了食堂再放萤火，地窖里也能用。';
  if (reason === 'exhausted' && game.scene.encounter?.phase !== 'active') return '体力不足。在光下休整后再试。';
  return errors[reason] || '此刻无法使用。';
}

export function outfit({ act, modal, node, option, errors, conflict }) {
  let game;
  const open = $('#outfit');
  const dialog = $('#modal');
  function paint(view) {
    game = view;
    const { equipped, items, vigor, max } = view.forecast.gear;
    const name = items[equipped]?.name;
    open.querySelector('use').setAttribute('href','#kit-'+(equipped ?? 'pack'));
    open.querySelector('small').textContent = name ?? '';
    open.dataset.equipped = equipped ?? '';
    open.title = (name ? name+' · ' : '')+'生命 '+vigor.hp+'/'+max.hp+'　体力 '+vigor.stamina+'/'+max.stamina;
  }
  function commit(action) {
    dialog.close();
    return act(action);
  }
  async function wear(item) {
    const sheet = $('#kitSheet');
    const next = await act({type:'equip',item});
    if (!dialog.open || !sheet.isConnected) return;
    if (!next?.result.ok) return dialog.close();
    show(item ?? sheet.dataset.chosen);
    $('#kitRack [aria-pressed=true]').focus({preventScroll:true});
  }
  function details(key) {
    const { scene, forecast:{ gear }, state } = game;
    const { equipped, items, invoke, bell } = gear;
    const spec = items[key];
    const wearing = equipped === key;
    const area = $('#kitDetail');
    $('#kitSheet').dataset.chosen = key;
    for (const button of $('#kitRack').children) button.setAttribute('aria-pressed',String(button.dataset.kit === key));
    area.replaceChildren();
    const line = node('div','',area);
    line.className = 'kitLine';
    node('h3',spec.gear + (spec.name !== spec.gear ? ' · '+spec.name : ''),line);
    const used = key === 'bell' && bell !== 'ready';
    node('span',used ? '已响过' : spec.cost,line);
    node('p',spec.text,area);
    const hint = message => { node('p',message,area).className='kitHint'; };
    if (used) hint(bell === 'pending' ? '钟声仍在。下次点灯走完一段，不耗灯油。' : '这口钟已经沉默，换装也不能再响。');
    if (scene.wisp && key === 'wisp') hint('此地的萤火还能照明 '+scene.wisp.remaining+' 段。');
    if (spec.reason) return hint(errors[spec.reason]);
    const actions = node('div','',area);
    actions.className = 'kitActions';
    function primary(label, run, id) {
      const button = option(label,run,actions);
      button.id = id;
      button.className = 'gold';
    }
    if (!wearing) {
      if (!used) primary('装备'+spec.gear,()=>wear(key),'equip');
      return;
    }
    if (!gear.remove) option('卸下',()=>wear(null),actions).id='unequip';
    if (invoke.reason) {
      if (!used) hint(abilityHint(game,errors));
    } else if (conflict.active()) {
      primary('预览'+spec.name,()=>{ dialog.close(); conflict.choose('invoke'); },'previewInvoke');
    } else {
      const { after, report } = invoke;
      const effect = {
        wind:'敲响'+scene.encounter?.fixture.name+'，对峙时可直接喊话。体力余 '+after.vigor.stamina+' 点。',
        wisp:'萤火留在此处。随身壶余 '+after.jug+' 份。',
        tide:'生命 '+after.vigor.hp+'　体力 '+after.vigor.stamina+'　理智 '+result(after),
        bell:'下次点灯走一段可保留 '+scene.remaining+' 段油量。此后不能再延迟对手出手。',
      }[key];
      const summary = node('p','使用后　'+effect,area);
      summary.className='costs';
      if (report) node('small',changes(report),summary);
      if (after.jug < game.forecast.journey.reserve && after.jug < state.balances.jug) hint('余魂将不够三餐和供灯。');
      primary('确认'+spec.name,()=>commit({type:'invoke',item:key}),'invoke');
    }
    area.append(actions);
  }
  function show(focus) {
    const { forecast:{gear}, state } = game;
    const { equipped, vigor, max, items, growth } = gear;
    modal('旅人行装');
    const sheet = node('div','');
    sheet.id = 'kitSheet';
    const stats = node('div','',sheet);
    stats.id = 'kitStats';
    for (const [label,value] of [['生命',vigor.hp+' / '+max.hp],['体力',vigor.stamina+' / '+max.stamina],
      ['随身壶',state.balances.jug+' 份']]) node('strong',value,node('span',label,stats));
    const rack = node('div','',sheet);
    rack.id='kitRack';
    rack.setAttribute('role','group');
    rack.setAttribute('aria-label','选择行装，最多佩戴一件');
    for (const [key,item] of Object.entries(items)) {
      const button=option('',()=>details(key),rack);
      button.dataset.kit=key;
      button.setAttribute('aria-label',item.type+' · '+item.gear+(key===equipped?' · 已装备':''));
      icon(button,key);
      node('span',item.type,button);
      const status = key === equipped ? '已装备' : key === 'bell' && gear.bell !== 'ready' ? '已用' :
        key === 'tide' && !state.echo ? '待回声' : item.name;
      node('small',status,button);
      button.classList.toggle('wearing',key===equipped);
    }
    const area=node('section','',sheet);
    area.id='kitDetail';
    area.setAttribute('aria-live','polite');
    details(focus ?? equipped ?? 'wind');
    const row=node('section','',sheet);
    row.id='growth';
    const copy=node('div','',row);
    node('strong','强化 · 已融入 '+state.lives.player.enhancement+' 份魂',copy);
    if (growth.reason) node('small',errors[growth.reason],copy);
    else {
      const {max:next,jug}=growth.after;
      node('small','强化后上限　生命 '+next.hp+'　体力 '+next.stamina+'　壶余 '+jug+' 份',copy);
      if (jug < game.forecast.journey.reserve) node('small','余魂将不够三餐和供灯。',copy);
      option('强化 1 份',()=>commit({type:'enhance',lifeId:'player',from:'jug',amount:1}),row).id='grow';
    }
  }
  function command(line) {
    if (['行装','装备','查看行装'].includes(line)) { show(); return true; }
    const key=Object.keys(game.forecast.gear.items).find(key=>{
      const {gear,name}=game.forecast.gear.items[key];
      return [gear,name].includes(line.replace(/^(?:装备|换上|使用)/,''));
    });
    if (!key) return false;
    show(key);
    return true;
  }
  open.onclick = () => show();
  return { paint, command };
}
