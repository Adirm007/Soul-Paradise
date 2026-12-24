import { fieldbook,nightBook,sign } from './fieldbook.js';
import { cityDirectory } from './scene-catalog.js';
import { artOf,dialogueArt,setPlayerAvatar } from './characters/catalog.js';
import { startStage } from './stage.js';
import { arrange } from './arrange.js';
import { travel, routeFor, atScene, calendarText, surroundings, linkedGame } from './journey.js';
import { reading } from './reading.js';
import { connectHost, preferences } from './host.js';

const $=id=>document.getElementById(id);
const main=document.querySelector('main'),sheet=$('sheet'),body=$('body');
const library=document.querySelector('meta[name=soul-library]').content;
const uuid=()=>crypto.randomUUID();
const ways={up:'上楼',down:'下楼',north:'向北',south:'向南',west:'向西',east:'向东'};
const compass={north:'北',south:'南',west:'西',east:'东'};
const causes={
  stale_scene:'这里的布局已变，请重新查看现场。',plant_ground:'请走到野地的平地上，避开门、梯子和必经的窄路。',
  already_planted:'这里已经插过灯，重访会保留整片野地。',ambiguous_place:'有几处同名的门址，请先核对街道和门向。',
  invalid_version:'这一页不在当前分支，请重新打开手记。',
  invalid_viewer:'需要当面见到本人，才能翻看这份见闻。',request_id_conflict:'这次请求已用于另一页，请从手记确认当前进度。',
  host_revised:'酒馆里的上文已经改变。请核对选中的那一页，再接着写。',
  already_used:'今天已经用过了，等清晨再试。',too_far:'离得太远了。先往前走一格。',bond_range:'好感要在 0 到 100 之间。',
  not_learned:'先通过祈愿领受神术。',uninjured:'生命已经恢复。',short_rations:'仓库要先留出一天的口粮。',in_transit:'抵达或折返以后才能在这里行动。',
  journey_rations:'这笔开支会动用路上的三餐。请看「邮路」里的时刻和余款。',
  invalid_guest:'请检查来客资料。支持 V2 角色卡和本作来客包。',guest_name:'请填写人物姓名。',guest_version:'来客文件版本不适用。',
  guest_too_large:'来客包最多 16 MB，每张 PNG 最多 8 MB。',guest_text_long:'来客资料太长，请先精简。',invalid_png:'请使用有效的 PNG 图片。',
  missing_card:'图片不含角色卡。可以直接填姓名，再把图片放在肖像栏。',missing_guest_file:'来客资料缺失。可以从保留的原稿重新导入。',
  known:'这里已有同名的去处。',invalid_proposal:'请核对房间的方向、名称和用途。',
  already_lit:'这间屋还有光源，等它熄灭后再放一份。',
  invalid_event:'委托无法安排，请核对所在楼面和物件。',unreachable:'这里走不通。请沿地面或楼梯移动。',invalid_target:'物件已不在眼前。',closed:'先打开木箱。',unchanged:'现在这样做没有效果。',
  entrance:'请先回到入口层。',need_light:'这里太暗，先点亮提灯。',unavailable:'当前无法这样做。',stale_version:'进度已经改变，已为你重读现场。',
  unknown_place:'这次旅程还没记下这个地址。可以先看看旧址，或到有光的路口找新地方。',
  changed_library:'这里换了一份数据目录。请刷新页面再继续。',no_space:'这条街已经没有空位，可以换个路口再找。',boundary:'城外只能沿野路继续探索。',
  in_encounter:'先处理眼前的对峙，或退开。',tired:'体力不足，可以守住位置调整呼吸。',insufficient:'壶里的魂不够。',fallen:'你已经倒下，可以从手记另开分支。',
  panic:'惊恐中无法这样做。',unfinished:'委托还没有完成。',blocked_layout:'这里无法摆放。请给物件和门口留出空间。',empty:'已经用完了。',full:'随身携带的数量已达上限。',
  host_changed:'酒馆连接已断开。请返回当前聊天，重新进入世界。',host_busy:'这页已经保存在本地，未能同步到酒馆。',
  invalid_context:'这页不属于当前现场，请从手记重新选择。',invalid_text:'这次没有收到可读的正文。',
  unknown_branch:'这个分支不在当前存档里。',stopped:'已停止生成。',model_failed:'模型暂时没有回应。可以切回本地见闻。',
  model_unavailable:'未接入模型。可以切回本地见闻。',storage_error:'未能读取存档。请检查本地服务。',invalid_action:'目前无法执行这个动作。',
  interrupted:'重读了进度，没找到刚才的回执。未自动重发。',request_interrupted:'上次生成中断，没有重发。可以重新发问。',
};
if(globalThis.__soulMap) causes.storage_error='存档读写失败。请检查浏览器剩余空间和站点存储权限。';
const titleFor=code=>causes[code]??(typeof code==='string'&&/[\u3400-\u9fff]/.test(code)?code:
  globalThis.__soulMap?'没有收到回应。请重新打开地图。':'没有收到回应。请检查本地服务后重试。');
const storageKey='world:'+library+':';
const savedIndex=preferences('localStorage'),directions=preferences('sessionStorage');
const embedded=!!globalThis.__soulMap || window!==parent;
const host=embedded?connectHost({storageKey,changed:checkRows,disconnected:hostGone,get:()=>game,statChanged}):null;
let catalog={},pendingSync=false,narrated,linkMessage='';
const directory=cityDirectory().then(value=>{catalog=value;}).catch(()=>{linkMessage='城市目录读取失败';});
const reference=saveId=>({saveId,branchId:savedIndex.getItem(storageKey+saveId)||'main'});
let ref=host?null:reference('solo');
let conflict=false;
main.inert=true;
let game,stage,journey,tab='here',selection='',busy=false,timer,branchSteps=[];
const node=(tag,text,style)=>{
  const n=document.createElement(tag);
  if (style) n.className=style;
  if (text!=null) n.textContent=text;
  return n;
};
const line=(text,style)=>node('p',text,style);
const heading=text=>node('h3',text);
const group=(...children)=>{
  const row=node('div',null,'actions');row.append(...children);return row;
};
function button(text,click,attributes={},style) {
  const b=node('button',text,style);b.type='button';
  Object.assign(b.dataset,attributes);
  b.onclick=e=>{if(b.isConnected && (!sheet.contains(b) || sheet.open)) return click(e);};
  return b;
}
function row(label,note,click,attributes={}) {
  const b=button('',click,attributes,'line');
  b.append(node('span',label),node('small',note));return b;
}
function icon(name) {
  const ns='http://www.w3.org/2000/svg';
  const svg=document.createElementNS(ns,'svg'),use=document.createElementNS(ns,'use');
  use.setAttribute('href','#'+name);svg.append(use);return svg;
}
function notice(message) {
  clearTimeout(timer);
  const el=$('message');
  if (sheet.open) {
    body.querySelector('.notice')?.remove();
    body.prepend(line(message,'warn notice'));body.scrollTop=0;return;
  }
  el.textContent=message;el.hidden=false;
  timer=setTimeout(()=>{el.hidden=true;},4300);
}
let panelVersion=0;
// 输入、换页和窗口替换都会使正在查询的候选失效。关闭再打开同一页也不接收旧预览。
sheet.addEventListener('input',()=>panelVersion++);
function modal(title,...items) {
  if(host?.closed) return;
  panelVersion++;
  sheet.querySelector('h2').textContent=title;
  body.replaceChildren(...items);body.scrollTop=0;
  if(!sheet.open) sheet.showModal();
  $('sheetTitle').focus({preventScroll:true});
}
// 手机把正文与账页收进底部抽屉，宽屏停靠在右侧。两种版式共用同一块面板。
const drawer=matchMedia('(max-width:600px),(max-width:760px) and (min-height:480px)');
const pane=document.querySelector('.pane');
function slide(state) {
  main.dataset.sheet=state;
  $('grip').setAttribute('aria-label',state==='full'?'收低面板':'展开面板');
}
function fold(closed) {
  main.dataset.panel=closed?'closed':'open';
  $('fold').setAttribute('aria-expanded',String(!closed));
  $('fold').title=$('fold').ariaLabel=closed?'展开右侧面板':'收起右侧面板';
}
// 从地图、摘要或按钮打开的内容，先让收起的面板露出来。
function unveil() {
  if(main.dataset.sheet==='peek') slide('half');
  if(main.dataset.panel==='closed') fold(false);
}
function openStory(end=false) {
  delete document.querySelector('[data-tab=story]').dataset.new;
  if(main.dataset.ledger==='opening') return $('story').scrollIntoView({block:'start'});
  if(tab!=='story') {tab='story';selection='';renderTab();}
  unveil();
  $('scroll').scrollTop=end?$('scroll').scrollHeight:0;
}
$('fold').onclick=()=>fold(main.dataset.panel!=='closed');
let dragged=false;
$('grip').onclick=()=>{if(!dragged) slide(main.dataset.sheet==='full'?'half':'full');};
$('grip').onpointerdown=e=>{
  const grip=e.currentTarget,start=e.clientY,height=pane.offsetHeight,tall=innerHeight;
  let next=height,last={y:start,at:e.timeStamp},speed=0;
  dragged=false;
  grip.setPointerCapture(e.pointerId);
  grip.onpointermove=ev=>{
    if(!dragged && Math.abs(ev.clientY-start)<5) return;
    dragged=true;main.dataset.drag='yes';
    speed=(ev.clientY-last.y)/Math.max(1,ev.timeStamp-last.at);
    last={y:ev.clientY,at:ev.timeStamp};
    next=Math.max(0,height+start-ev.clientY);
    pane.style.height=next+'px';
  };
  // 松手时按去向收拢，慢拖则停在最近的一档。
  grip.onpointerup=grip.onpointercancel=()=>{
    grip.onpointermove=grip.onpointerup=grip.onpointercancel=null;
    delete main.dataset.drag;pane.style.height='';
    if(!dragged) return;
    if(speed>.5) slide(height>tall*.7&&next>tall*.4?'half':'peek');
    else if(speed<-.5) slide('full');
    else slide(next<tall*.28?'peek':next<tall*.74?'half':'full');
  };
};
$('close').onclick=()=>sheet.close();
sheet.onclose=()=>{if(!sheet.open) body.replaceChildren();};
sheet.oncancel=e=>{if(conflict || host?.closed) e.preventDefault();};

function hostGone() {
  book.stop();
  main.inert=true;
  main.dataset.ready='no';
  $('close').hidden=true;
  $('words').value='';
  $('localIntent').value='';
  $('detail').replaceChildren();$('story').replaceChildren();$('feedback').textContent='';
  $('sheetTitle').textContent='已离开这次聊天';
  body.replaceChildren(line(titleFor('host_changed')));
  if(!sheet.open) sheet.showModal();
}

function checkRows() {
  if (!host || host.closed || !game || busy) return;
  // 城内以精确修订和逐页锚点为准。野外的生成地图再按楼层指纹核对所选的页。
  if(game.statData?._schema==='soul.stat/1'&&!game.nativeMap) return;
  const same=host.compare(game);
  if (same.ok) {
    if (conflict) {
      sheet.close();conflict=false;$('close').hidden=false;main.inert=false;
    }
    if (same.pageId && same.pageId!==selectedPage()) {
      if(sheet.open) sheet.close();
      book.select(same.pageId,true);
    }
    return;
  }
  const at=same.version;
  conflict=true;main.inert=true;$('close').hidden=true;
  const accept=()=>{
    host.remember();
    conflict=false;main.inert=false;$('close').hidden=false;
    sheet.close();
  };
  const keep=button('保留本地进度',()=>{if(!busy) accept();},{},'primary');
  keep.id='keep';
  const fork=button('从第 '+at+' 步另开分支',()=>run(async()=>{
    const snapshot=await api('fork',{at,next:'b-'+uuid(),follow:true});
    await tellChat(snapshot);
    accept();show(snapshot);
    const pageId=same.selected.at(-1);
    if (pageId && snapshot.pages.some(p=>p.pageId===pageId && p.version===snapshot.state.version)) book.select(pageId);
  },true));
  fork.id='recover';
  modal('手记与聊天有出入',line('聊天中的回复已更改或移除。最后能核对到第 '+at+' 步。本地第 '+game.state.version+' 步的旅程会保留。'),
    line('选择后，之前的聊天只作背景，新的回复从这里接续。','meta'),group(keep,fork));
}

/** 换了分支，聊天也从那一支接续。进度不同时留一句话，后面的回复据此认清时间和处境。 */
async function tellChat({statData,state}) {
  const baseRev=game.statData?._rev;
  if(!host || host.closed || !statData || statData._rev===baseRev) return;
  await host.mapAction({text:'旅程改从第 '+state.version+' 步接续，时间和处境以现在为准。',rev:statData._rev,baseRev,statData});
}
async function post(input) {
  if(globalThis.__soulMap) return globalThis.__soulMap.request(input);
  let response,result;
  try {
    response=await fetch(['guestPreview','guestSave'].includes(input.op)?'/guests':'/api',{method:'POST',headers:{'Content-Type':'application/json','X-Soul-Library':library},
      body:JSON.stringify(input),keepalive:input.op==='stop'});
    result=await response.json();
  } catch {throw Error('disconnected');}
  if(!response.ok) throw Error(result.error);
  return result;
}
async function api(op,fields={}) {
  if (!ref || (host?.closed && op!=='stop')) throw Error('host_changed');
  const input={...ref,op,expectedVersion:game?.state.version,...fields};
  if(op==='finish' && !host?.prepared(input)) throw Error('host_revised');
  const revision=host?.revision;
  try {
    const result=await post(input);
    if(host?.closed && op!=='stop') throw Error('host_changed');
    if(input.mode==='tavern' && op==='tell' && revision!==host?.revision) throw Error('host_revised');
    if(op==='guestSave' && result.result?.ok) await echoMap(result,game.statData?._rev,'来客登记');
    if((op==='tell'||op==='finish') && result.page && (result.statData||result.page.branchId!==game.branchId))
      narrated={...result,branchId:result.page.branchId};
    return result;
  }
  catch (error) {
    if (error.message!=='disconnected' || !['act','tell','finish','fork','guestSave','confirm'].includes(op)) throw error;
    // 可能已经落盘。只查原编号的回执，尤其不能为找回一页而再次请求模型。
    const saved=await post({op:'open',saveId:input.saveId,branchId:op==='fork'?input.next:input.branchId});
    if (op==='fork') return saved;
    if(op==='confirm' && saved.statData?._base===input.baseRev &&
      saved.state.version===input.expectedVersion+1 && !saved.statData.pending.some(p=>p.id===input.id)) return saved;
    if (op==='act' || op==='guestSave') {
      const step=saved.steps.find(t=>t.actionId===input.actionId && t.version===input.expectedVersion+1);
      if (step) return {...saved,result:{ok:true,version:step.version}};
    }
    if (op==='tell' || op==='finish') {
      const page=saved.pages.find(p=>p.pageId===input.requestId && p.version===input.expectedVersion);
      if(page?.rev!=null&&page.rev===saved.statData?._rev) {
        narrated={page,branchId:saved.branchId,statData:saved.statData};
        return narrated;
      }
      if (page && saved.state.version===input.expectedVersion) return {page};
    }
    sheet.close();show(saved);
    throw Error('interrupted');
  }
}
function disconnected() {
  if(globalThis.__soulMap) {
    modal('地图已断开',line('请回到当前聊天，重新打开地图。已保存的进度会保留。'));
    return;
  }
  const retry=button('重新连接',()=>run(async()=>{
    if (!stage) return location.reload();
    const data=await api('open');
    sheet.close();show(data);
    notice('已读回当前分支。');
  }),{},'primary');
  retry.id='reconnect';
  modal('本地服务已断开',line('请确认游戏服务仍在运行。重新连接只读回已保存的进度，不会重复提交刚才的操作。'),group(retry));
}
async function run(action,recovery=false) {
  if(busy || host?.closed || (conflict && !recovery)) return;
  busy=true;
  main.setAttribute('aria-busy','true');
  $('findAction').disabled=true;
  try {await action();}
  catch(e) {
    if (host?.closed) return;
    if (e.message==='stale_version' || e.message==='stale_scene') {
      try {sheet.close();show(await api('open'));}
      catch (err) {e=err;}
    }
    if (e.message==='disconnected') disconnected();
    else notice(titleFor(e.message));
  } finally {
    // 先让 reading 完成原版本的 publish，再读本轮实际落账的版本。绝不重发生成请求。
    if(narrated && !host?.closed) {
      const item=narrated;narrated=null;
      try {
        const snapshot=await api('open',{branchId:item.branchId??ref.branchId});
        await show(snapshot);
        book.select(item.page.pageId,true);
        if(snapshot.statData?.pending?.length) pendingCards();
      } catch {notice('正文已记录，现场刷新失败，请从手记重新打开。');}
    }
    busy=false;main.setAttribute('aria-busy','false');$('findAction').disabled=false;
    if (!conflict) checkRows();
    if(pendingSync && !host?.closed) queueMicrotask(syncHead);
  }
}
// 只记本标签页正在查看的目的地。每次重读都按这一支的现场重新找路。
const routeKey=state=>storageKey+'route:'+JSON.stringify([state.saveId,state.branchId]);
const pageNode=()=>$('story').querySelector('[data-page]');
const selectedPage=()=>pageNode()?.dataset.page;
const current=(snapshot,pageId)=>snapshot===game && !conflict && !host?.closed &&
  (!pageId || selectedPage()===pageId && game.pages.some(p=>p.pageId===pageId && p.branchId===game.branchId && p.version===game.state.version));
function watch(trackPanel=true) {
  const snapshot=game,page=pageNode(),panel=sheet.open?body.firstElementChild:null,stamp=host?.revision;
  const version=panelVersion;
  return ()=>current(snapshot) && stamp===host?.revision && pageNode()===page &&
    (!trackPanel || version===panelVersion && (!panel || sheet.open && body.contains(panel)));
}
function act(action,address,verification={}) {
  return run(async()=>{
    const baseRev=game.statData?._rev;
    action=atScene(game.scene,action);
    const outcome=await api('act',{action,address,...verification,actionId:uuid()});
    sheet.close();
    if (!outcome.result.ok) notice(titleFor(outcome.result.reason));
    else if (address) directions.setItem(routeKey(outcome),address);
    if(outcome.result.ok) await echoMap(outcome,baseRev);
    await show(outcome,outcome.result.ok && outcome.result.version===outcome.state.version,action);
    if (outcome.result.ok && action.type==='explore') choose('route');
    if (outcome.result.ok && ['errand','annex','shortcut'].includes(action.type)) choose('here');
  });
}
function road(c) {
  const b=button('',()=>act({type:'walk',to:c.to}),{way:c.way});
  b.title=compass[c.side]+'侧，'+c.verb+'到'+c.name;
  b.append(icon(['up','down'].includes(c.way)?'rise':'road'),node('i',c.verb),node('span',c.name));
  return b;
}
function show(next,moving=false,action) {
  if (host?.closed || next.saveId!==ref.saveId) return;
  // 模型页的版本是发问时的步数，重述必须从此处另开，不得改成结算后的版本。
  setPlayerAvatar(next.statData?.pc?.avatar);
  const crossing=stage.show(next,moving,action);
  if (crossing) return crossing.then(()=>display(next));
  display(next);
}
function display(next) {
  const {state:s,scene,steps}=next,{space,here}=scene;
  const changed=!game || game.cityScene?.district!==next.cityScene?.district || game.cityScene?.building!==next.cityScene?.building ||
    game.statData?.where.zone!==next.statData?.where.zone || game.scene.here.id!==here.id || game.scene.frame.layout!==scene.frame.layout || game.scene.space.deck?.id!==space.deck?.id || game.branchId!==next.branchId ||
    (game.scene.trouble?.foe?.phase==='active')!==(scene.trouble?.foe?.phase==='active');
  if (host?.closed) return;
  if (game && game.branchId!==next.branchId) {
    if(!next.branchId.startsWith('r-')&&!next.branchId.startsWith('v2_')) host?.remember();
    $('words').value='';
    $('localIntent').value='';
  }
  // 分支仍可选每一次存档。见闻只列有内容的回执，空步也不重放上一条字幕。
  branchSteps=steps;
  game={...next,steps:steps.filter(s=>s.text||s.topic)};
  const key=routeKey(game);
  const goal=directions.getItem(key);
  const route=routeFor(scene,goal);
  const clearRoute=()=>directions.removeItem(key);
  if (goal && !route) clearRoute();
  journey=travel(game,{line,heading,node,button,group,row,choose,lookAt,rearrange,modal,run,api,act,notice,titleFor,route,clearRoute,current,watch});
  ref={branchId:game.branchId,saveId:game.saveId};
  savedIndex.setItem(storageKey+ref.saveId,ref.branchId);
  if (changed) {tab='here';selection='';$('scroll').scrollTop=0;}
  const recent=steps.at(-1);
  const {source,boundary,kept}=surroundings(scene);
  const light=source+' · '+boundary;
  const mood={steady:'',uneasy:'不安',panic:'惊恐',hunted:'救援还剩 '+s.rescue+' 段',fallen:'已倒下'}[s.mood];
  const distress=scene.party.filter(p=>p.distress);
  const subtitle=recent?.topic?{faith:'掌心传来回音，详见祈愿。',mail:'邮路有了新记录。',bond:'已记下这次相处。',vision:'旅人倒下了。'}[recent.topic]:recent?.text;
  const {current:mind,recoverableMax,baseMax}=s.sanity;
  const fields={day:s.localDay>0?'第 '+s.localDay+' 日':'前一日',time:s.clock,hp:s.hp,stamina:s.stamina,sanity:mind+' / '+recoverableMax,jug:s.jug,
    area:scene.area+' · '+calendarText(scene.calendar),site:space.name,level:space.level,light,
    weather:scene.weather.text,retention:kept,localClock:'当地'+(s.localDay>0?'第 '+s.localDay+' 日':'前一日')+' '+s.clock+'，已经过 '+s.ticks+' 段。',
    loc:space.location,
    feedback:[mood,distress.length?distress.length+' 人求助':'',subtitle].filter(Boolean).join(' · '),
    guide:space.deck?'点地面移动，点人或物件查看':space.transit?.kind==='ladder'?'点横档攀爬，或选择要去的一端':'点踏面逐级走，或选择要去的一端'};
  for (const [k,v] of Object.entries(fields)) $(k).textContent=v;
  $('feedback').classList.toggle('warn',!!mood || !!distress.length);
  $('site').classList.toggle('long',space.name.length>8);
  $('mind').title='理智 '+mind+'，可恢复上限 '+recoverableMax+'，基础上限 '+baseMax;
  const meter=document.querySelector('.meter span');
  meter.style.width=(recoverableMax/baseMax*100)+'%';
  meter.style.setProperty('--current',(mind/(recoverableMax||1)*100)+'%');
  document.querySelector('.time use').setAttribute('href',['eternal','night'].includes(here.sky)?'#moon':'#sun');
  const lit=s.on,oil=s.fuel;
  $('lamp').querySelector('span').textContent=lit?'熄灯 · '+oil:oil?'点灯 · '+oil:'点灯 · 1 份魂';
  $('lamp').setAttribute('aria-pressed',String(lit));
  $('lamp').title=(lit?'熄灯保留余油':oil?'用剩余灯油点灯':'消耗 1 份魂点灯')+'。提灯只管照明。';
  $('lamp').disabled=!s.hp || scene.trouble?.foe?.phase==='active';
  if (scene.trouble?.foe?.phase==='active') $('guide').textContent='时间暂停 · 点选相邻格预览';
  else if (distress.length || s.mood==='hunted') $('guide').textContent='打开「眼前」查看互助与退路';
  else if (scene.road) $('guide').textContent='每段半小时 · 可前进或折返';
  else if (scene.shortcuts.length) $('guide').textContent='发现近路 · 在路线中查看';
  $('links').replaceChildren(...(s.hp?space.connections.map(road):[]));
  if(game.statData&&!game.nativeMap) updateLedger(recent);
  else {
    $('ledgerStrip').hidden=true;$('origins').hidden=true;delete main.dataset.ledger;
    $('origins').replaceChildren();
    tabName('objects','物件','tabObjects');tabName('route','路线','tabRoute');
  }
  renderTab();
  book.render();
  localLabel();
  Object.assign(main.dataset,{floor:space.floor??'path',version:s.version,branch:ref.branchId,ready:'yes',
    season:scene.calendar.season,phase:scene.calendar.phase,sense:scene.weather.sense});
}

function renderTab() {
  const d=$('detail');
  main.dataset.view=shownTab();
  for(const b of document.querySelectorAll('nav button')) b.setAttribute('aria-pressed',String(b.dataset.tab===shownTab()));
  d.replaceChildren();
  if(tab==='story') return;
  if(game.statData&&!game.nativeMap) {
    if(tab==='journal') return desk.render(d);
    if(game.cityScene || game.statData.where.zone==='opening' || tab==='world'||tab==='bag' ||
      tab==='here'&&game.s1View?.combat?.active) return night.render(d,tab);
  }
  // 野地沿用现场手记与原有行走操作，另开账页供秘境换层、战术与个人资料使用。
  let more;
  if(game.statData&&game.nativeMap) {
    if(tab==='ledger') return night.render(d,'world');
    if(tab==='here'&&game.s1View?.combat?.active) return night.render(d,'here');
    if(tab==='here'||tab==='world') {
      if(tab==='here'&&game.statData.pending?.length) night.pending(d);
      more=node('div',null,'counter-links');
      more.append(button('永夜秘境',()=>night.open('delve'),{section:'delve'}),
        button('旅程总览',()=>night.index()),button('更换外观',()=>night.profile()));
    }
  }
  scenePage(d);
  // 先交代眼前，再列营地、界灯和回城。
  if(tab==='here'&&linkedGame(game)) night.render(d,tab);
  if(more) d.append(more);
}
function scenePage(d) {
  const {scene,state}=game,{space,job,here}=scene;
  if(tab==='world') return desk.render(d);
  if(tab==='here' && (scene.road || !state.hp)) {
    if(scene.road) journey.returning(d);
    return desk.quick(d);
  }
  if(tab==='objects') {
    const parts=space.parts,request=journey.targetJob;
    if (!parts.length) d.append(line(here.lit?'这里没有可摆放的物件。':'太暗了，先照亮这里。'));
    for (const p of parts) {
      const mark=request && request.inside.on===p.id?(request.ready?' · 已核对':' · 委托'):'';
      const b=row(p.name+mark,p.location+' · 朝'+p.face,()=>lookAt(p),{part:p.id});
      b.setAttribute('aria-pressed',String(p.id===selection));d.append(b);
    }
    const p=parts.find(p=>p.id===selection);
    if(!p) return;
    d.append(heading(p.name+' · '+p.angle+'°'),line(p.near?'你已走到正面。':'查看时会绕到物件正面。','meta'));
    const closed=p.id==='chest'&&!p.open;
    const buttons=group();
    if (p.id==='chest') buttons.append(button(closed?'打开木箱':'合上木箱',()=>act({type:'lid',open:closed}),{op:'lid'}));
    if (!closed) buttons.append(button('细看',()=>act({type:'study',id:p.id}),{op:'study'},'primary'));
    buttons.append(button('搬动与转向',()=>rearrange(p),{op:'arrange'}));
    d.append(buttons);
    if (here.roomLight?.on===p.id) journey.describeLight(d);
    if (p.clue) {const clue=line(p.clue,'gold');clue.dataset.examined='yes';d.append(clue);}
    if (request && request.inside.on===p.id && request.ready) {
      if (job) d.append(group(button('回到眼前交付',()=>choose('here'))));
      else {
        d.append(line('可以回到'+request.originName+'交付委托。','meta'));
        journey.guide(d);
      }
    }
    if (p.container && !closed) {
      d.append(heading('寄存物品'),line('每次存取一份。里面的东西会随'+p.name+'一起搬走。','meta'));
      for(const item of game.items) {
        const count=p.contents[item.id]??0;
        const take=button('取回'+item.name+' × '+count,()=>act({type:'take',id:p.id,item:item.id}),{take:item.id});
        const store=button('存入'+item.name+' · 余 '+item.charges,()=>act({type:'store',id:p.id,item:item.id}),{store:item.id});
        take.disabled=item.charges>=item.capacity;
        store.disabled=!item.charges;
        const controls=group(store,...(count?[take]:[]));
        if (count && item.shine && here.room && !here.roomLight) {
          const action={type:'kindle',from:here.id,zone:space.deck.id,id:p.id,item:item.id};
          controls.append(button('用一份'+item.name+'照明 · '+item.shine+' 段',
            ()=>journey.preview(action,'用寄存物照明'),{kindle:item.id},'primary'));
        }
        d.append(controls);
      }
    }
    return;
  }
  if (tab==='route') return journey.exits(d);
  if (tab==='bag') return journey.bag(d);
  if (!scene.trouble?.foe || scene.trouble.foe.phase!=='active') desk.quick(d);
  journey.current(d);
  if (scene.trouble?.foe?.phase==='active') desk.quick(d);
}
// 「旅程」下还有野地手记和随身账页两种内容，分栏上都归在同一格。
const shownTab=()=>['ledger','journal'].includes(tab)?'world':tab;
function tabName(id,text,symbol) {
  const b=document.querySelector('[data-tab='+id+']');
  b.querySelector('span').textContent=text;
  b.querySelector('use').setAttribute('href','#'+symbol);
}
function choose(name) {
  if(name==='story') return openStory();
  tab=name;selection='';stage.focus(null);renderTab();unveil();$('scroll').scrollTop=0;
}
function rearrange(p,door) {
  const {space,here}=game.scene;
  arrange(p,space,{api,run,act,modal,node,line,group,button,notice,watch},here.roomLight,door);
}
function lookAt(p) {
  selection=p.id;tab='objects';
  stage.focus(p.front);renderTab();unveil();
}
function recover(id) {
  const drop=game.scene.remains.find(d=>d.id===id && d.point);
  if(!drop) return notice(titleFor('invalid_target'));
  const pickup=game.scene.panels.find(v=>v.id==='field')?.options.find(o=>o.action.id==='field/recover/'+id);
  if(pickup) return journey.preview(pickup.action,drop.label);
  const goal='drop:'+id,step=routeFor(game.scene,goal)?.step;
  if(step) return journey.preview(step.action,step.label,goal);
  sheet.close();desk.open('field');
}
function pick(p) {
  if (busy || !game || sheet.open) return;
  if(game.statData?.where.zone==='opening') return;
  if((game.s1View??game.views?.s1)?.combat?.active) {
    night.open('combat');
    if(p.tactical!=null) {
      const grid=document.querySelector('#detail .tactics');
      const floor=document.querySelector('#detail .combat-panel select');
      const cell=(game.s1View??game.views.s1).combat.board.find(a=>a.id===p.tactical);
      if(floor&&cell&&String(cell.y)!==floor.value) {floor.value=String(cell.y);floor.onchange();}
      grid?.querySelector('[data-cell="'+p.tactical+'"]')?.click();
    }
    return;
  }
  if(p.cityOp) return worldAction(p.cityOp,p.name);
  if(p.citizen) return night.inspect(p.citizen);
  if (p.person) {
    const actor=game.scene.party.find(a=>a.id===p.person);
    if(actor) return desk.inspect(actor);
  }
  if(p.drops) {
    const snapshot=game,ids=new Set(p.drops);
    const visible=game.scene.remains.filter(d=>d.point && ids.has(d.id));
    if(!visible.length) return notice(titleFor('invalid_target'));
    const options=visible.map((d,i)=>row(d.label,'第 '+(i+1)+' 份 · 查看行动',
      ()=>current(snapshot)?recover(d.id):notice(titleFor('invalid_context')),{drop:d.id}));
    return modal('同一处的残魂',line('请核对姓名和数量。每次只取选中的一份。','meta'),...options);
  }
  if(p.drop) return recover(p.drop);
  if (p.role==='camp') {
    const id=p.bed?'town/sleep/'+p.bed:'town/sleep';
    const rest=game.scene.panels.find(panel=>panel.id==='town')?.options.find(o=>o.action.id===id);
    return rest?journey.preview(rest.action,rest.label):desk.open('town');
  }
  if (p.cell!==undefined) return journey.step(p.cell);
  if (game.scene.trouble?.foe?.phase==='active') return choose('here');
  if(p.action) {
    const dest=game.scene.routes.find(r=>r.exit===p.exit);
    return journey.preview(p.action,dest?'前往'+dest.label:p.name);
  }
  if (p.go) {
    const gates=game.scene.exits.filter(e=>e.id===p.go && (!p.exit || e.exit===p.exit));
    return gates.length===1?journey.preview(gates[0].action,p.name):choose('route');
  }
  if (p.to) return act({type:'walk',to:p.to});
  const part=game.scene.space.parts.find(i=>i.id===p.part);
  if (part) return lookAt(part);
  if (p.role==='player') return choose(game.state.private || game.scene.road?'here':'bag');
  if (p.role) {
    const marks=game.scene.space.marks.filter(m=>m.role===p.role && (!p.jobId || m.jobId===p.jobId) && (!p.key || m.key===p.key));
    const m=marks.length===1?marks[0]:null;
    choose('here');
    if (m) {
      stage.focus(m.front);
      const near=m.front.key===game.scene.space.foot.key;
      $('detail').prepend(group(button(near?'已在'+m.name+'面前':'走近'+m.name,()=>{if(!near) act({type:'walk',to:m.front.key});})));
    }
  }
}
for (const b of document.querySelectorAll('nav button')) b.onclick=()=>{
  if(drawer.matches && main.dataset.sheet!=='peek' && b.dataset.tab===shownTab()) slide('peek');
  else choose(b.dataset.tab);
};
$('lamp').onclick=()=>game.statData&&!game.nativeMap?worldAction({op:'light',on:!game.statData.pack.lamp.lit},'操作提灯'):act({type:'lamp'});

function journal() {
  const versions=node('select');versions.id='version';versions.setAttribute('aria-label','从哪一步另开分支');
  for (const s of [...branchSteps].reverse()) versions.add(new Option('第 '+s.version+' 步'+(s.text?' · '+s.text:''),String(s.version)));
  versions.add(new Option('旅程开始','0'));
  const fork=button('另开分支',()=>run(async()=>{
    const created=await api('fork',{at:Number(versions.value),next:'b-'+uuid(),follow:true});
    await tellChat(created);
    sheet.close();show(created);
  }),{},'primary');fork.id='fork';
  modal('旅途手记',line('行动后自动保存。选择从哪一步继续，原来的旅程仍会保留。'),versions,fork,heading('切换分支'));
  for (const [i,b] of game.branches.entries()) {
    const active=b.branchId===ref.branchId;
    const entry=row(i?'分支 '+i:'最初的旅程','第 '+b.version+' 步'+(active?' · 当前':''),()=>run(async()=>{
      const data=await api('open',{branchId:b.branchId,follow:true});
      await tellChat(data);
      sheet.close();show(data);
    }),{branch:b.branchId});entry.disabled=active;
    body.append(entry);
  }
  body.append(line(game.saveId==='solo'?'迁档请保留原版游戏'+(game.content?'、独立备份和内容包「'+game.content+'」。':'和独立备份。'):
    '存档在这个浏览器里，和当前聊天一一对应。清除酒馆网站的数据会一并删掉存档。','meta footnote'));
}
$('save').onclick=()=>{if(!busy) journal();};
$('help').onclick=()=>modal('操作说明',...[
  ['移动','点地面，或按方向键和 W A S D。点台阶可以停在途中，点画面下方的通路可以直接走到另一端。按 Q / E 转镜头，转镜头和近看不会改变人和物的位置。'],
  ['查看','点人物与物件看详情，也可以在「眼前」「人物」「物件」里从列表选择。'],
  ['找行动','按 / 或点「查行动」，用名字或关键词找人、查路线。「展开阅读」里有完整的行动字幕和历次原话。'],
  ['时间','同一片街巷和楼里走动不耗时。过界、赶路和休整时，预览会列出段数，每段半小时。当地钟点、季节与脚下亮度分开看，城外四季永夜。'],
  ['照明','点灯只管照明。在野地的平地上点旅人，或在「眼前」挑「在此插灯」。看过位置和代价、确认成功后，整片野地才会留到下一趟。'],
  ['室内灯火','在暗室可以从行囊里取一份照明物品放在脚下。看清容器后，也能把自己寄存的一份挂在外侧。它只照这间屋。想省灯油，记得收起提灯。'],
  ['旅程','换装、邀请同行、祈愿、安排聚落和寄信远行都在「旅程」里。留意「线索」中随旅途变化的记录。通过「手记」可以另开分支。'],
].flatMap(([title,text])=>[heading(title),line(text)]));

const changeAvatar=key=>worldAction({op:'avatar',avatar:key},'更换外观',true);
const desk=fieldbook({changeAvatar,node,line,button,group,heading,row,notice,modal,choose,get:()=>game,api,run,show,titleFor,
  canWrite:()=>$('mode').value!=='local',
  address:name=>{
    const words=$('words'),insert=name+'，';
    sheet.close();openStory(true);words.setRangeText(insert,words.selectionStart,words.selectionEnd,'end');words.focus();
  },
  preview:(...args)=>journey.preview(...args)});
const night=nightBook({changeAvatar,api,node,line,heading,row,group,button,icon,modal,get:()=>game,catalog:()=>catalog,
  choose:key=>choose(game.nativeMap&&key==='world'?'ledger':key),send:worldAction,confirm:ratify,
  close:()=>sheet.close(),journal:()=>choose(game.nativeMap?'world':'journal')});
function searchActions(query='') {
  if(game.statData && (!game.nativeMap||tab==='ledger') && tab!=='journal' && game.statData.where.zone!=='opening') night.search(query);
  else desk.search(query);
}
$('findAction').onclick=()=>{if(!busy) searchActions();};
$('counters').onclick=()=>night.index();
$('changeAvatar').onclick=()=>night.profile();
$('ratification').onclick=()=>pendingCards();
$('opPolicy').value=savedIndex.getItem(storageKey+'opPolicy')==='review'?'review':'auto';
$('opPolicy').onchange=()=>savedIndex.setItem(storageKey+'opPolicy',$('opPolicy').value);
const book=reading({$,node,line,heading,button,group,run,api,get:()=>game,modal,notice,storageKey,savedIndex,host,phrase:op=>night.phrase(op),
  preview:(action,title,address,fallback)=>journey.preview(action,title,address,fallback,selectedPage()),
  reveal:openStory,arrived:()=>{if(tab!=='story') document.querySelector('[data-tab=story]').dataset.new='yes';}});
// 本地模式继续沿用原本的「看一看」。有输入时只查当页可用操作，不写入正文或联网。
const localIntent=$('localIntent');
function localLabel() {
  if($('mode').value==='local') $('send').querySelector('span').textContent=localIntent.value.trim()?'查找':'看一看';
}
localIntent.oninput=localLabel;
$('mode').addEventListener('change',localLabel);
$('compose').addEventListener('submit',e=>{
  if($('mode').value!=='local' || !localIntent.value.trim()) return;
  e.preventDefault();e.stopImmediatePropagation();
  if(!busy && !conflict && !host?.closed) {
    searchActions(localIntent.value.trim());
    localIntent.value='';localLabel();
  }
},true);
document.addEventListener('keydown',e=>{
  if (!game || host?.closed || conflict || sheet.open || e.isComposing || e.altKey || e.metaKey || e.ctrlKey || e.target.closest('select,textarea,input,[contenteditable],#preferences')) return;
  const key=e.key.toLowerCase();
  if(key==='/') {e.preventDefault();if(!busy) searchActions();return;}
  if(e.key==='Escape' && busy) {book.stop();return;}
  if(e.target.closest('#scroll') && key.startsWith('arrow')) return;
  if (key==='q' || key==='e') return $(key==='q'?'left':'right').click();
  if(key==='f'&&!$('survey').hidden) return $('survey').click();
  if (busy) return;
  const directions={arrowright:[1,0],d:[1,0],arrowleft:[-1,0],a:[-1,0],arrowup:[0,-1],w:[0,-1],arrowdown:[0,1],s:[0,1]};
  if (!Object.hasOwn(directions,key)) return;
  e.preventDefault();
  const point=stage.step(...directions[key],e.repeat);
  if(game.statData?.where.zone==='opening') return;
  const combat=(game.s1View??game.views?.s1)?.combat;
  if(combat?.active) {
    const from=combat.board.find(x=>x.id===combat.position);
    const [a,b]=directions[key],yaw=Number($('stage').dataset.angle)*Math.PI/2;
    const dx=Math.round(Math.cos(yaw)*a+Math.sin(yaw)*b),dz=Math.round(Math.cos(yaw)*b-Math.sin(yaw)*a);
    const to=from && combat.board.find(x=>combat.reachable.includes(x.id)&&Math.sign(x.x-from.x)===dx&&Math.sign(x.z-from.z)===dz);
    if(to) worldAction({op:'step',cell:to.id},'移至 '+to.id+' 格');
    else notice('这一步走不通。请在战术格查看可达位置。');
    return;
  }
  if(point?.cityOp) return worldAction(point.cityOp,point.name);
  if(game.cityScene) return;
  const f=game.scene.trouble?.foe;
  if (f?.phase==='active') return journey.step(f.board.findIndex(t=>t.key===point?.key));
  if(point) act(point.action??{type:'walk',to:point.key});
  else notice('这一步走不通。');
});
try {
  if (host) {
    ref=reference(await host.ready);
    const head=await post({op:'link.stat',chatKey:ref.saveId});
    ref.branchId=head.branchId;
    $('mode').value='tavern';
  }
  await directory;
  const [map,snapshot]=await Promise.all([startStage(pick,async (id,s)=>(await api('guestArt',{id,kind:'token',saveId:s.saveId,branchId:s.branchId,expectedVersion:s.state.version})).image),api('open').catch(e=>{
    if (e.message==='unknown_branch') return api('open',{branchId:'main'});
    throw e;
  })]);
  stage=map;
  if (!host?.closed) {show(snapshot);main.inert=false;checkRows();if(pendingSync) syncHead();}
} catch (e) {
  $('site').textContent='未能展开地图';
  $('guide').textContent=titleFor(e.message);
  if (e.message==='disconnected') disconnected();
  else notice(titleFor(e.message));
}

function statChanged(stat) {
  linkMessage='';
  if(game?.statData?._rev===stat._rev&&!busy) {updateConnection();return;}
  pendingSync=true;
  if(!busy&&stage&&game) syncHead();
}
function syncHead() {
  if(!host||host.closed||!ref||busy||!pendingSync) return;
  pendingSync=false;
  run(async()=>{
    const point=await post({op:'link.stat',chatKey:ref.saveId});
    if(host.closed || point.saveId!==ref.saveId) return;
    if(game.statData?._rev!==point.rev || game.branchId!==point.branchId) {
      const next=await post({op:'open',saveId:point.saveId,branchId:point.branchId});
      if(host.closed||pendingSync) return;
      sheet.close();
      await show(next);
      if(next.statData?.pending?.length) pendingCards();
    }
    updateConnection();
  });
}
function updateConnection() {
  const stat=game.statData;
  const synced=host?.stat?._rev===stat._rev;
  $('connection').textContent=linkMessage||(host?(synced?'酒馆同步 · ':'酒馆联动 · '):'')+'第 '+stat._rev+' 步';
  $('waiting').textContent=stat._map?.length?stat._map.length+' 件待写入正文':'';
  $('connection').title='stat_data · '+stat._schema+' · 修订 '+stat._rev;
}
function echoMap(next,baseRev,label) {
  const statData=next.statData;
  if(!host||!statData||host.closed||baseRev===statData._rev) return;
  const step=next.steps.at(-1);
  // 旧待叙可跨越多步，队列满时新事件还会挤掉首条，不能只比较条数。
  if(step?.text==='' && step.version===next.state.version) {
    const before=game.statData;
    const fresh=statData.hooks?.some(h=>!before.hooks?.some(old=>old.id===h.id));
    const queued=statData._map?.some((text,i)=>text!==before._map?.[i]);
    if(!fresh&&!queued) {
      const receipt={silent:true,text:'',rev:statData._rev,baseRev,statData};
      const sent=host.mapAction(receipt);
      return sent;
    }
  }
  const text=step?.text||label;
  if(text) return host.mapAction({text,rev:statData._rev,baseRev,statData});
}
function pendingCards() {
  if(!game.statData.pending.length) return;
  const list=node('div');night.pending(list);modal('等你决定',list);
}
function ratify(p,accept) {
  return run(async()=>{
    const baseRev=game.statData._rev;
    if(!game.statData.pending.includes(p)) throw Error('stale_version');
    const next=await api('confirm',{id:p.id,accept,baseRev});
    sheet.close();
    await echoMap(next,baseRev,(accept?'确认 ':'拒绝 ')+p.say);
    await show(next);
    const last=next.statData.verdict?.at(-1);
    if(last&&!last.ok&&accept) notice(last.why||'未能办理。');
    pendingCards();
  });
}
function worldAction(op,label,checked=false,detail='') {
  if(busy||host?.closed||!game) return;
  if(!checked && $('opPolicy').value==='review') {
    // 只核对所选意图，不用可撤销的试算提前翻牌或读取考试结果。
    const snapshot=game;
    const fields=Object.entries(op).filter(([k])=>!['op','action'].includes(k));
    const lines=fields.map(([k])=>{
      return ({amount:'金额（厘）',n:'数量',number:'号码',tier:'规模',slot:'格位',terms:'学期',stake:'押注（厘）',
        member:'同伴',rules:'战术',avatar:'外观',affinity:'亲和',skill:'技能',actor:'修习者',uid:'装备',holder:'佩戴者',
        days:'天数',target:'目标',answer:'作答',to:'去向',words:'原话',who:'当事人'})[k]??k;
    });
    const summary=fields.map(([key,value],i)=>{
      const text=key==='rules'&&Array.isArray(value)?value.length+' 条':
        Array.isArray(value)?value.join('、'):typeof value==='object'?JSON.stringify(value):catalog.names?.[value]??value;
      return lines[i]+'　'+text;
    }).join('\n');
    return modal('核对地图操作',heading(label),line(summary,'meta'),...(detail?[line(detail,'gold')]:[]),group(button('提交',()=>{
      if(snapshot!==game) return notice(titleFor('stale_version'));
      sheet.close();worldAction(op,label,true);
    },{},'primary'),button('返回',()=>sheet.close())));
  }
  return run(async()=>{
    const baseRev=game.statData?._rev;
    const action={type:'world_op',op};
    const next=await api('act',{action,actionId:uuid()});
    if(!next.result.ok) {
      if(next.statData?._rev!==baseRev) await show(next);
      notice(titleFor(next.result.reason));return;
    }
    const scroll=$('scroll').scrollTop;
    const rolls=[...$('detail').querySelectorAll('details')].map(d=>[d.firstElementChild.textContent,d.open]);
    const lastTab=tab;
    const previous=game;
    sheet.close();
    await echoMap(next,baseRev,label);
    await show(next,true,action);
    if(tab===lastTab&&previous.cityScene?.building===next.cityScene?.building&&previous.cityScene?.district===next.cityScene?.district) {
      for(const d of $('detail').querySelectorAll('details')) {
        const row=rolls.find(([text])=>text===d.firstElementChild?.textContent);
        if(row) d.open=row[1];
      }
      $('scroll').scrollTop=scroll;
    }
    if(next.statData?.pending?.some(p=>!previous.statData?.pending?.some(old=>old.id===p.id))) pendingCards();
    else if(next.s1View?.combat?.active&&!previous.s1View?.combat?.active) night.open('combat');
    else if(next.statData?.verdict?.at(-1)?.ok===false) notice(next.statData.verdict.at(-1).why);
  });
}

function updateLedger(recent) {
  const {statData:s,cityScene:c}=game;
  const {time,where,pc,pack}=s,opening=where.zone==='opening';
  const {cur,cap,base}=pc.sanity;
  const currency=li=>(li/100).toLocaleString('zh-CN',{maximumFractionDigits:2});
  main.dataset.ledger=opening?'opening':c?'city':'field';
  if(opening) fold(false);
  else $('origins').replaceChildren();
  $('origins').hidden=!opening;
  $('ledgerStrip').hidden=opening;
  $('lamp').disabled=opening||!pc.hp.cur;
  $('lamp').setAttribute('aria-pressed',String(pack.lamp.lit));
  $('lamp').querySelector('span').textContent=(pack.lamp.lit?'熄灯':'点灯')+' · '+pack.lamp.oilTicks;
  $('lamp').title='提灯剩余 '+pack.lamp.oilTicks+' 段，与野外界灯分开计量';
  $('day').textContent='第 '+time.day+' 日';$('time').textContent=time.clock;
  $('hp').textContent=pc.hp.cur;$('stamina').textContent=pc.stamina.cur;
  $('souls').querySelector('i').textContent='封盏';$('jug').textContent=currency(pack.zhan);$('souls').title='封盏 '+currency(pack.zhan)+' 盏 · 餐壶 '+currency(pack.jug.stored)+' 盏';
  $('sanity').textContent=cur+' / '+cap;
  $('mind').title='理智 '+cur+'，可恢复上限 '+cap+'，基础上限 '+base;
  const meter=$('mind').querySelector('.meter span');
  meter.style.width=100*cap/(base||1)+'%';meter.style.setProperty('--current',100*cur/(cap||1)+'%');
  updateConnection();
  $('who').textContent=pc.name||'旅人';
  const face=$('face'),src=dialogueArt('player',pc.expression)?.portrait;
  face.hidden=!src;
  if(src) {
    face.onerror=()=>{face.onerror=null;face.src=dialogueArt('player','neutral').portrait;};
    if(face.getAttribute('src')!==src) face.src=src;
    Object.assign(face.dataset,{avatar:artOf('player'),expression:pc.expression??'neutral'});
  }
  const stats=node('dl',null,'stats');
  for(const [label,value] of [['生命',pc.hp.cur+' / '+pc.hp.max],['体力',pc.stamina.cur+' / '+pc.stamina.max],
    ['理智',cur+' / '+cap],['理智基础上限',base],['压损',base-cap],['灯油',pack.lamp.oilTicks+' 段'],
    ['封盏',currency(pack.zhan)+' 盏'],['餐壶',currency(pack.jug.stored)+' 盏']]) {
    const cell=node('div');cell.append(node('dt',label),node('dd',String(value)));stats.append(cell);
  }
  $('account').replaceChildren(line((pc.name||'旅人')+' · 夜历 '+time.year+' 年','meta'),stats);
  if(s._map?.length) $('account').append(heading('还未写入正文'),line(s._map.join(' · ')));
  // 各地风声在报刊与秘境页里看，已列在上面的事也不再念一遍。
  for(const hook of s.hooks??[]) if(hook.kind!=='rumor'&&!s._map?.some(text=>text.includes(hook.text))) $('account').append(line(hook.text,'meta'));
  for(const verdict of s.verdict??[]) if(verdict.why) $('account').append(line(verdict.why,verdict.ok?'meta':'warn'));
  const wait=node('form',null,'wait-time'),minutes=node('input');
  minutes.type='number';minutes.min='1';minutes.max='240';minutes.value='30';minutes.required=true;minutes.ariaLabel='等待分钟数';
  wait.append(minutes,node('button','等待（分钟）'));
  wait.onsubmit=e=>{e.preventDefault();worldAction({op:'time',minutes:Number(minutes.value)},'等待');};
  $('account').append(wait);
  $('ratification').hidden=!s.pending.length;
  $('ratification').textContent='待定 '+s.pending.length;
  if(c) {tabName('objects','人物','tabPeople');tabName('route','街区','tabRoute');}
  else {tabName('objects','物件','tabObjects');tabName('route','路线','tabRoute');}
  $('level').classList.toggle('height',!!c&&!c.room);
  if(!c&&!opening) return;
  const site=c?.doors.find(x=>x.id===c.building);
  $('area').textContent=opening?'':c.name+' · '+c.alias;
  $('site').textContent=opening?'Soul Paradise':site?.name??c.districtName;
  $('site').classList.toggle('long',$('site').textContent.length>8);
  const level=Number.isInteger(c?.floor)?(c.floor?c.floor<0?'地下 '+(-c.floor)+' 层':c.floor===1?'夹层':'上层 '+c.floor:'门厅'):'楼梯';
  $('level').textContent=opening?'':c.room?c.districtName+' · '+level:'高程 '+Number((c.center.y+c.at.y).toFixed(2))+' 米';
  $('light').textContent=opening?'':({bright:'明亮',dim:'微光',dark:'暗处',pitch:'漆黑'})[where.lit]+(where.observed?' · 被观测':' · 无人直视');
  $('weather').textContent=opening?'':c.room?'室内':({rain:'雨',fog:'雾',snow:'雪',clear:'晴',cloud:'多云',ash:'落灰'})[time.weather?.kind]??'';
  $('retention').textContent=c?.generated?'当地聚落':c&&!c.civic?'界外永夜':'';
  $('localClock').textContent=time.clock;
  $('loc').textContent=c?[c.at.x,c.at.y,c.at.z].map(n=>Number(n.toFixed(2))).join(' · '):'';
  $('guide').textContent=c?'点地面移动，点门牌或人物互动':'在启程页选择故乡与种族';
  $('feedback').textContent=recent?.text??'';
  document.querySelector('.time use').setAttribute('href',['eternal','night'].includes(time.light)?'#moon':'#sun');
  const links=$('links');links.replaceChildren();
  if(c) {
    for(const a of game.acts??s._acts??[]) if(a.op?.op==='city'&&['exit','stairs','stop','go','cross'].includes(a.op.action))
{
      const b=button('',()=>worldAction(a.op,a.label),{pass:a.op.action});
      b.append(sign(icon,a),node('span',a.label));links.append(b);
    }
  }
}
