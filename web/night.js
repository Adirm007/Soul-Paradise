import { dailyNote, shortage } from './guide.js';

// 日期是当前分支的索引，只跳到已经显示的记录。城外跨日时也不补写当时看不到的仓库余额。
export function dayIndex(view,{node,option}) {
  if (!view.state.day) return;
  const index = node('details','');
  index.id = 'dayIndex';
  const summary = node('summary','按日查找',index);
  node('small','灰港 06:00 换日',summary);
  const heading = index.closest('dialog').querySelector('.line');
  const jump = target=>{
    target.style.scrollMarginBlockStart = (heading.offsetHeight+2)+'px';
    target.scrollIntoView({block:'start'});
  };
  index.ontoggle = ()=>{
    if (index.open) jump(index);
  };
  return (row,step)=>{
    const day = step?.daybreak ?? 1;
    const reserve = step?.turn?.dawn?.reserve;
    row.tabIndex = -1;
    row.dataset.morning = day;
    const item = option('',()=>{
      index.open = false;
      row.focus({preventScroll:true});
      jump(row);
    },index);
    item.dataset.day = day;
    node('span','第 '+day+' 日',item);
    node('span',reserve==null?'':'仓库 '+reserve+' 份',item);
    node('span',step?'第 '+step.result.version+' 步':'开局',item);
    option('返回日期',()=>{
      index.open = true;
      summary.focus({preventScroll:true});
    },row).className = 'backToDays';
  };
}

// 阴影按每段实际光源铺开。坐标从左到右对应整段休整，拉动游标只查看已经收到的试算。
function chart(panel, start, night, node) {
  const { after, points } = night;
  if (!points.length) return;
  const area = node('div','',panel);
  area.className = 'nightChart';
  const series = [start.current, ...points.map(p=>p.current)];
  const x = i => 600*i/points.length;
  const y = n => 100-92*n/start.baseMax;
  const line = series.map((n,i)=>x(i)+','+y(n)).join(' ');
  const svg = (tag,props,parent) => {
    const el = document.createElementNS('http://www.w3.org/2000/svg',tag);
    for (const [key,value] of Object.entries(props)) el.setAttribute(key,value);
    parent.append(el);
    return el;
  };
  const plot = svg('svg',{viewBox:'0 0 600 114',preserveAspectRatio:'none','aria-hidden':true},area);
  const fill = svg('linearGradient',{id:'nightInk',x1:0,x2:0,y1:0,y2:1},svg('defs',{},plot));
  svg('stop',{offset:0,'stop-color':'currentColor','stop-opacity':.23},fill);
  svg('stop',{offset:1,'stop-color':'currentColor','stop-opacity':0},fill);
  for (const [i,point] of points.entries()) {
    const width = x(i+1)-x(i);
    const light = point.light || 'dark';
    svg('rect',{x:x(i),width,height:102,class:'hours','data-light':light},plot);
    svg('rect',{x:x(i)+1,y:107,width:width-2,height:4,'data-light':light},plot);
  }
  // 两条水平线始终落在同一理智值。标在图外，避免文字与线条重叠。
  for (const n of [30,15]) {
    svg('line',{x1:0,x2:600,y1:y(n),y2:y(n),class:'threshold'},plot);
    const label = node('span',n,area);
    label.title = n===30?'惊恐':'独见追杀';
    label.className = 'nightLevel';
    label.style.top = y(n)/114*100+'%';
  }
  svg('polygon',{points:'0,102 '+line+' 600,102',fill:'url(#nightInk)'},plot);
  svg('polyline',{points:line,class:'trace','vector-effect':'non-scaling-stroke'},plot);
  const mark = node('i','',area);
  const scrub = node('input','',area);
  scrub.type = 'range';
  scrub.min = '0';
  scrub.max = String(points.length);
  scrub.value = scrub.max;
  scrub.setAttribute('aria-label','按半小时查看理智');
  scrub.setAttribute('aria-description','理智降至 30 会惊恐，降至 15 会出现独见追杀。');
  const readout = node('div','',panel);
  readout.className = 'nightRead';
  const dark = points.filter(p=>!p.light);
  node('span',dark.length ? dark[0].clock+' 起无光 · '+dark.length+' 段' : '全程有光',readout);
  const time = node('output','',readout);
  const sources = { sun:'日照', lamp:'提灯', wisp:'光球' };
  const show = event => {
    const i = scrub.valueAsNumber;
    const clock = points[i]?.clock ?? after.clock;
    const value = series[i];
    const max = points[i-1]?.max ?? start.recoverableMax;
    const period = i===0 ? '现在 '+clock :
      points[i-1].clock+'–'+clock+' '+(sources[points[i-1].light] || '无光');
    const text = period+' · 理智 '+value+' / '+max;
    time.textContent = event ? text : '拖动曲线，逐段查看理智';
    scrub.setAttribute('aria-valuetext',text);
    mark.style.left = x(i)/6+'%';
    mark.style.setProperty('--point',y(value)/114*100+'%');
  };
  scrub.oninput = show;
  scrub.onfocus = show;
  scrub.onpointerdown = show;
  show();
}

function warning(after) {
  if (!after.alive && !after.ticks) return '救援时间已尽，开始休整就会倒下。可以从旅途记录回到遇险前。';
  if (!after.alive) return '独见追杀会在 '+after.clock+' 夺走你的生命。休整在这里中断，清晨的三餐和灯油不会扣除。';
  if (after.rescue===0) return '醒来时救援时间已尽，下一段开始时就会倒下。';
  if (after.rescue!==null) return '清晨会遭到独见追杀。还剩 '+after.rescue+' 段救援时间，理智要回到 16。';
  if (after.current<=30) return '醒来时会陷入惊恐。理智恢复到 31 才能平静下来。';
  if (after.current<=36) return '离惊恐只差 '+(after.current-30)+' 点理智。';
  return '';
}

function lampChoice(panel, scene, night, {node,option,lamp}) {
  const { alternative:{action,after,reason} } = night;
  const extra = action.type==='power';
  const choice = extra ? '添油 1 份' : scene.lampOn ? '熄灭提灯' : '点亮余灯';
  const row = node('div','',panel);
  row.className = 'nightLamp';
  const copy = node('div','',row);
  const oil = scene.remaining+' 段'+(scene.lampGrace?'，下一段不耗油':'');
  node('strong', (scene.lampOn?'提灯亮着':'提灯已熄')+' · 余油 '+oil,copy);
  if (!night.after.ticks) {
    node('small','此时调灯已经来不及了。',copy);
    return;
  }
  // 白天就会烧完的油，不把它当作改善过夜的选项。
  if (extra && after?.alive && after.current===night.after.current && night.points.slice(0,4).every(p=>p.light==='sun')) {
    node('small','现在添油，天黑前就会用完。',copy);
    return;
  }
  const hint = reason ? '还要留足三餐和清晨的灯油。' :
    !after.alive ? (scene.lampOn?'熄灯后':'点灯后')+'会在 '+after.clock+' 倒下。' :
    (scene.lampOn?'熄灯后':'点灯后')+'，清晨理智 '+after.current+
    (after.rescue!==null?'，会遭到追杀':after.current<=30?'，会陷入惊恐':'')+'。';
  node('small',hint,copy);
  const button = option(choice,()=>lamp(action,panel),row);
  button.id = 'changeLamp';
  button.className = 'trim';
  button.disabled = !!reason;
  button.title = '只调整提灯，不走时。';
}

export function nightSheet(view, tools) {
  const { node,option,settle,hunt,council } = tools;
  const { state,scene,forecast } = view;
  const night = forecast.overnight;
  const after = night?.after;
  const short = shortage(view);
  const sheet = node('section','');
  sheet.id = 'nightSheet';
  if (after) {
    const start = state.lives.player.sanity;
    const times = node('div','',sheet);
    times.className = 'nightTimes';
    const now = node('div','',times);
    node('span','第 '+(state.day+1)+' 日 · '+scene.innClock,now);
    node('strong','理智 '+start.current+' / '+start.recoverableMax,now);
    const period = node('small',after.ticks?after.ticks/2+' 小时':'立即',times);
    period.title = '共 '+after.ticks+' 段，每段半小时';
    const end = node('div','',times);
    node('span',(after.alive?'第 '+(state.day+2)+' 日':'中途倒下')+' · '+after.clock,end);
    node('strong',after.alive ? after.current+' / '+after.recoverableMax : '无法等到天亮',end);
    chart(sheet,start,night,node);
    const risk = warning(after);
    if (risk) {
      const alert = node('p',risk,sheet);
      alert.className = 'nightRisk';
      alert.id = 'nightRisk';
    }
    lampChoice(sheet,scene,night,tools);
    if (after.alive) {
      const pay = node('div','',sheet);
      pay.className = 'nightPay';
      node('span','清晨扣除三餐 '+forecast.meals+' 份、供灯 '+(forecast.journey.reserve-forecast.meals)+' 份',pay);
      node('strong','壶 '+state.balances.jug+' → '+after.jug+' 份',pay);
      node('small','清晨补油后，提灯还可用 '+after.remaining+' 段。',pay);
    }
  } else {
    node('p',dailyNote(view)+'。清晨六点一并扣除。',sheet);
    if (scene.here.id!=='kitchen') node('p','回食堂才能结算一日。',sheet);
  }
  if (short) node('p',short,sheet).className='nightRisk';
  const foot = node('div','',sheet);
  foot.className = 'nightActions';
  if (scene.hunt) option('猎队交班记录',hunt,foot);
  if (forecast.council) option('东桥计划',council,foot);
  const risk = sheet.querySelector('#nightRisk');
  // 再次点击原位置只会取消。继续的选择单独放在致命时间旁。
  const confirm = option('结算一日',settle,foot);
  confirm.className = 'gold';
  confirm.id = 'settleDay';
  confirm.disabled = !after || !!short;
  if (risk) confirm.setAttribute('aria-describedby','nightRisk');
  if (after && !after.alive) {
    const proceed = option('仍要休整到倒下',settle,risk);
    proceed.id = 'acceptRisk';
    proceed.hidden = true;
    confirm.setAttribute('aria-controls',proceed.id);
    confirm.setAttribute('aria-expanded','false');
    confirm.onclick = ()=>{
      proceed.hidden = !proceed.hidden;
      confirm.textContent = proceed.hidden ? '结算一日' : '先不休整';
      confirm.setAttribute('aria-expanded',String(!proceed.hidden));
      if (!proceed.hidden) risk.scrollIntoView({block:'nearest'});
    };
  }
}
