import {roomActions,passageFigure,accessOptions} from './rooms.js';
import {signature,participant,avatarPicker,mapPortrait} from './visitors.js';
import {avatarOf,avatarPresets,dialogueArt} from './characters/catalog.js';
import {skillOptions} from './depth-panels.js';

// 物品效用的说法。没写在这里的用途只供规则内部判断，不列给旅人。
const effects={heal:n=>'恢复生命 '+n,delay:n=>'拖慢对方 '+n,guard:n=>'格挡伤害 '+n,shine:n=>'照亮周围 '+n+' 段',meal:n=>'充饥 '+n+' 厘',
  comfort:n=>'平复理智 '+n,bandage:()=>'包扎止血',fuel:n=>'灯油 '+n+' 段',lamp:n=>'灯程 '+n+' 段',capacity:n=>'可装 '+n+' 厘',soul:n=>'封魂 '+n+' 厘'};
// 英文标签是规则用的分类，旅人只看中文的质地与尺寸。
const traits=item=>item.tags.filter(t=>!/^[a-z_]+$/.test(t)).join('、');
const sides={east:'东',west:'西',south:'南',north:'北'};
const lights={sun:'日光',fixture:'引路灯',lamp:'提灯',glow:'微光',room:'室内光源',camp:'营灯',beacon:'值守路灯',magic:'祈愿余光',help:'借灯',vehicle:'车灯',stake:'灯桩'};
const seasons={spring:'春',summer:'夏',autumn:'秋',winter:'冬'};
const phases={dawn:'黎明',morning:'早晨',noon:'正午',afternoon:'午后',dusk:'黄昏',night:'夜晚',eternal:'永夜'};
// 城市与野外共用的账以厘记，写给人看时折成盏。独立的生成地图按份数记。
export const linkedGame=game=>!!game.statData&&!game.nativeMap;
export const souls=(game,n)=>linkedGame(game)?(n/100).toLocaleString('zh-CN',{maximumFractionDigits:2})+' 盏':n+' 份魂';
export const duration=ticks=>ticks?ticks===1?'1 段 · 半小时':'共 '+ticks+' 段 · '+ticks/2+' 小时':'0 段 · 不耗时';
export function calendarText(calendar) {
  return seasons[calendar.season]+'季第 '+calendar.seasonDay+' 天 · '+phases[calendar.phase];
}
export function surroundings(scene) {
  const {here,wilderness,road}=scene;
  const source=(lights[here.source]??'无光')+(here.source==='room'?'余 '+here.roomLight.remaining+' 段':'');
  const kept=road?'途中':wilderness?wilderness.retained?'已插灯 · 重访保留':'未插灯 · 离开后重建':'城镇 · 长期保留';
  return {source,boundary:here.settled?'聚落内':'聚落外',kept};
}
export function atScene(scene,action) {
  const {area,scene:id,layout,section}=scene.frame;
  return action.at?action:{...action,at:{area,scene:id,layout,section}};
}
const addressOf=r=>r.address??r.id;
const titleOf=r=>r.address?r.label:r.name;
function sameStep(scene,a,b) {
  if(!a || !b) return false;
  const left=atScene(scene,a),right=atScene(scene,b);
  return ['area','scene','layout','section'].every(k=>left.at[k]===right.at[k]) &&
    Object.keys(left).length===Object.keys(right).length &&
    Object.keys(left).every(k=>k==='at' || left[k]===right[k]);
}
const sourceNames={eternal:'永夜',light:'光照',rest:'休整',dark:'无光',danger:'紧张',panic:'惊恐',memory:'回忆',care:'铺边照看',daily:'信仰'};
const signed=n=>n>0?'+'+n:String(n);
export function routeFor(scene,id) {
  if(!id) return;
  const [kind,key]=String(id).split(':');
  const list={stay:scene.party,bond:scene.bonds,mail:scene.mailbox,freight:scene.freight,chart:scene.charts,drop:scene.remains};
  const entry=Object.hasOwn(list,kind) && id===kind+':'+key?list[kind].find(p=>p.id===key):null;
  const guide=id==='counter:local'?scene.counter:entry?.guide;
  if(guide) return {id,...guide,itinerary:true,name:['stay','bond'].includes(kind)?signature(scene,entry):
    entry?.label??entry?.name??(kind==='chart'?'远航记录':'交接柜台')};
  return scene.routes.find(r=>r.address===id)??scene.deposits.find(r=>r.id===id)??
    scene.roomRoutes.find(r=>!r.here && r.id===id);
}

export function travel(game,ui) {
  const {scene,state,items}=game,{here,job,space,trouble}=scene;
  const linked=linkedGame(game),cost=n=>souls(game,n);
  const {line,heading,node,button,group,row,choose,lookAt,modal,run,api,act,notice,titleFor}=ui;
  const targetJob=here.lit && scene.jobs.find(j=>!j.paid && j.origin===here.id && j.inside?.zone===space.deck?.id && j.inside);
  const requested=targetJob && space.parts.find(p=>p.id===targetJob.inside.on);
  const preview=(action,title,address,fallback,pageId)=>run(()=>address?
    follow(routeFor(scene,address),action,pageId):trial(action,title,{fallback,pageId}));
  const rooms=roomActions(game,ui,{follow,trial});
  async function trial(action,title,{extra,address,revise,fallback,pageId}={}) {
      if(!ui.current(game,pageId)) return notice(titleFor('invalid_context'));
      action=atScene(scene,action);
      const stillHere=ui.watch();
      const trial=await api('preview',{action,address,pageId});
      if(!stillHere() || !ui.current(game,pageId)) return;
      if (trial.reason) {notice(titleFor(trial.reason));return;}
      const {after,turn}=trial,changes=node('dl',null,'changes');
      function pair(label,a,b) {
        const same=a===b;
        const cell=node('dd',same?a:a+' → '+b);
        if (!same) cell.className='gold';
        changes.append(node('dt',label),cell);
      }
      const when=s=>state.localDay===after.localDay?s.clock:(s.localDay>0?'第 '+s.localDay+' 日 ':'前一日 ')+s.clock;
      pair('时间',when(state),when(after));
      pair('耗时',duration(turn.ticks),duration(turn.ticks));
      if(turn.ticks || turn.crossing || scene.calendar.phase!==trial.calendar.phase) {
        pair('时节',calendarText(scene.calendar),calendarText(trial.calendar));
      }
      if(!linked) pair('魂',state.jug,after.jug);
      else if(state.jug!==after.jug) pair('封盏',cost(state.jug),cost(after.jug));
      const mind=s=>s.sanity.current+' / '+s.sanity.recoverableMax;
      pair('理智',mind(state),mind(after));
      if (state.hp!==after.hp || trouble?.foe) pair('生命',state.hp,after.hp);
      if (state.stamina!==after.stamina || trouble?.foe) pair('体力',state.stamina,after.stamina);
      const lamp=s=>(s.on?'亮':'灭')+' · '+s.fuel+' 段';
      if (state.on || after.on || state.fuel) pair('提灯',lamp(state),lamp(after));
      for (const item of items) {
        const left=trial.stock[item.id];
        if (left!==item.charges) pair(item.name,item.charges,left);
      }
      if (action.type==='kindle') {
        const part=space.parts.find(p=>p.id===action.id);
        pair('寄存的'+items.find(i=>i.id===action.item).name,part.contents[action.item],trial.stored);
      }
      const meeting=action.type==='errand';
      const valid=ui.watch(false);
      const sign=button(action.id==='field/empty'?'确认断粮倒下':!after.hp?'确认冒险':turn.plant?'确认插灯':meeting?'确认见面':trial.detour?'确认近路':trial.passage?'确认新路':'确认行动',()=>{
        if(!sign.isConnected || !valid() || !ui.current(game,pageId) || address && !sameStep(scene,routeFor(scene,address)?.step?.action,action))
          return notice(titleFor('invalid_context'));
        return act(action,address,{pageId,confirmation:trial.confirmation});
      },{},'primary');
      sign.id='confirm';
      const detail=[line('预计结果','meta'),line(turn.text)];
      if(turn.plant) {
        const p=turn.plant;
        const fee=[p.souls?cost(p.souls):'',p.item?p.item.name+' × '+p.item.count:''].filter(Boolean).join('，')||'不费材料';
        detail.splice(0,2,heading('落点 · '+p.location),line('重访保留'+p.scope,'gold'),
          line('灯火只照同层 '+p.radius+' 格内无遮挡的地方，预计亮 '+p.remaining+' 段。灯熄后仍保留旧路。'),
          line('插灯消耗 '+fee+'，'+duration(p.ticks)+'。照不到的地方仍暗，聚落边界和永夜不变。','meta'));
      } else if(action.type==='lamp') detail.push(line('提灯只管照明，不会为重访保留野地。','meta'));
      const leaves=turn.crossing?turn.crossing.from.scene!==turn.crossing.to.scene:turn.from!==turn.to;
      if(scene.wilderness && !scene.wilderness.retained && leaves)
        detail.push(line('这片野地还没插灯。离开后再回来，路会重建，人物与寄存记录仍在。','warn'));
      const person=action.type==='choose'?participant(scene,action.id):
        action.type==='bond'?scene.targets.find(p=>p.id===action.id):null;
      if(person) detail.unshift(line('当事人 · '+signature(scene,person),'gold'));
      if(action.type==='choose' && /^travel\/(on|back)\/(comfort|rescue)\//.test(action.id))
        detail.push(line('互助与赶路合计半小时。只走这一段。','meta'));
      if(action.words && !turn.text.includes('“'+action.words+'”')) detail.push(line(action.words,'speech'));
      if (action.type==='kindle' || here.room && action.type==='use' && items.find(i=>i.id===action.id)?.shine) {
        detail.push(line('每段半小时。只照这间屋，离开后继续计时。'+(state.on?'提灯仍在耗油。':''),'meta'));
      }
      const proposal=(trial.proposal??[]).map(text=>line(text));
      if (trial.passage) {
        detail.splice(0,1,passageFigure(space,trial.detour?.name??action.idea.name,trial.passage,ui,trial.detour));
        if (fallback) detail.unshift(line('委托无法安排，房间和记号可以保留。','gold'));
        detail.push(...proposal);
        if (changes.querySelector('.gold')) detail.push(changes);
        else detail.push(line('找路和楼内行走都不耗时。','meta'));
      } else if (meeting) detail.push(...proposal,changes);
      else detail.push(changes,...proposal);
      if (extra) detail.unshift(extra);
      if (!after.hp) detail.push(line('这次行动会让你倒下。可关闭窗口，换个做法。','warn'));
      else if (after.rescue!==null) detail.push(line('你的视角 · 剩余 '+after.rescue+' 段。'+(after.rescue?'':'下一段开始时会倒下。'),'warn'));
      else if (state.on && !after.on && turn.ticks) detail.push(line('余油会在这次行动后耗尽。','warn'));
      const out=trial.forecast.find(p=>p.roomLeft===1);
      if (out) detail.push(line('室内光源将在 '+out.end+' 熄灭。','warn'));
      if (!linked && after.hp && after.jug<scene.dayCost) detail.push(line('下次三餐还差 '+(scene.dayCost-after.jug)+' 份魂。可以在聚落街面找远行队出工。','warn'));
      if(trial.returning) {
        const r=trial.returning;
        const back=node('section',null,'travel-estimate');
        back.dataset.returning=r.fallen?'fallen':r.short?'short':r.arrived?'town':'uncertain';
        back.append(heading('到路口后就往回走'),line('沿旧路回城 · '+r.stops.join(' → '),'gold'));
        const atLight=v=>v.name+'的'+lights[v.source];
        back.append(line((r.lightAt?'出发处有'+atLight(r.lightAt):'脚下没有固定光源')+'。'+
          (r.relight?'回程预计能借到'+atLight(r.relight)+'。':'回程要自己照明。'),'meta'));
        if(!r.known) back.append(line('前方光源与敌情未知。这里只计赶路，沿途照常用灯。','meta'));
        if(r.short) back.append(line('途中三餐要留 '+r.meal+' 份魂，还差 '+r.short+' 份。按原计划无法走完全程。','warn'));
        else if(r.fallen) back.append(line('照这样走会在回城前倒下。','warn'));
        else if(!r.arrived) back.append(line('目前没法确认这条路能走到聚落。','warn'));
        else {
          back.append(line('来回 '+r.segments+' 段，'+(r.dark?r.dark+' 段无光':'一路有光')+'。'+(linked?'':'途中三餐 '+r.meal+' 份魂。')),
            line('预计 '+r.eta+' 回城，余'+(linked?'灯油 ':' '+r.jug+' 份魂、灯油 ')+r.fuel+' 段，理智 '+r.mind+' / '+r.limit+'。',
              r.mind<=30?'warn':'meta'));
          if(r.rescue!==null) back.append(line('到那时黑影还在，剩余 '+r.rescue+' 段。','warn'));
        }
        if(r.alarms.length) back.append(line('同行的人可能需要帮助 · '+r.alarms.join('、'),'warn'));
        detail.push(back);
      }
      if(trial.outlook) {
        const o=trial.outlook;
        const ticket=node('section',null,'travel-estimate');
        ticket.dataset.outlook=o.arrived?'safe':'risk';
        ticket.append(heading('照这样继续走'),line('只确认眼前这一步。之后沿同一方向走，不改提灯。','meta'));
        if(o.arrived) ticket.append(line(o.destination+' · 当地 '+o.eta+' 抵达','gold'));
        else ticket.append(line(o.fallen?'照这样走会在抵达前倒下。可先换个走法。':'暂时无法一路走到站。','warn'));
        ticket.append(line('从现在算起共 '+o.segments+' 段，'+(o.dark?'其中 '+o.dark+' 段无光':'全程有光')+'。三餐 −'+o.meal+' 份魂。'));
        if(o.arrived) ticket.append(line('到站时余 '+o.jug+' 份魂、灯油 '+o.fuel+' 段，理智 '+o.mind+' / '+o.limit+'。',
          o.mind<=30?'warn':'meta'));
        if(o.alarms.length) ticket.append(line('同行的人可能需要帮助 · '+o.alarms.join('、'),'warn'));
        detail.push(ticket);
      }
      if (trial.forecast.length) {
        const list=node('details',null,'periods');
        const rows=node('div',null,'schedule');
        rows.tabIndex=0;rows.setAttribute('role','region');rows.setAttribute('aria-label','每半小时的预计变化');
        const cost=trial.forecast.reduce((sum,p)=>sum+p.cost,0);
        list.append(node('summary','逐段查看 · '+trial.forecast.length+' 段'+(cost?' · 三餐 −'+cost+' 份魂':'')));
        for (const p of trial.forecast) {
          const reasons=Object.entries(p.causes).map(([key,n])=>key==='limit'?
            (n<0?'超出上限 '+(-n)+' 点未计':'已降至零，少扣 '+n+' 点'):(sourceNames[key]??key)+' '+signed(n));
          const source=p.source==='lamp'?'提灯余 '+p.fuel+' 段':p.roomLeft?'室内光源余 '+p.roomLeft+' 段':lights[p.source]??'无光';
          const item=node('div',null,'period');
          item.append(line(p.clock+' → '+p.end+'　'+source+(p.cost?'　扣 '+p.cost+' 份魂':'')),
            line(reasons.join('，')+'。','meta'),
            line('理智'+(p.delta?' '+signed(p.delta):'不变')+'　'+p.sanity+' / '+p.limit,'meta'));
          rows.append(item);
        }
        list.append(rows);
        detail.push(list);
      }
      const cancel=revise?Object.assign(button('改一改',revise),{id:'reviseRoom'}):
        button('再想想',()=>document.getElementById('sheet').close());
      const decide=group(cancel,sign);
      decide.classList.add('decide');
      modal(meeting?'室内委托':trial.detour?'近路预览':title,...detail,decide);
  }
  function actionButton(label,action,style) {
    return button(label,()=>preview(action,label),{op:action.type},style);
  }
  function follow(r,expected,pageId) {
    if (!r) return notice('请重新查找这个地址。');
    if(expected && !sameStep(scene,expected,r.step?.action)) return notice(titleFor('invalid_context'));
    if(r.itinerary) {
      if(!r.step) return notice(r.label);
      return trial(r.step.action,r.step.label,{extra:line(r.label,'gold'),address:r.id,pageId});
    }
    if (r.here && here.lit) {
      const part=space.parts.find(p=>p.id===r.on);
      if (!part) return notice(titleFor('invalid_target'));
      if (ui.route?.id===r.id) {ui.clearRoute();ui.route=null;}
      return lookAt(part);
    }
    if (!r.step) return notice(titleFor(!state.hp?'fallen':trouble?.foe?.phase==='active'?'in_encounter':'need_light'));
    const {action,label}=r.step;
    const last=action.type==='go' && action.to===r.id && (!r.exit || r.exit===action.exit);
    const goal=r.part?r.name+'的'+r.part:titleOf(r);
    const note=last?'已经有这处地址。'+goal+'。':('目的地是'+goal+'。这次只走下一段，途中可以改道。');
    return trial(action,last?'前往'+goal:label,{extra:line(note,'gold'),address:addressOf(r),pageId});
  }
  function addresses(entries=scene.routes) {
    const list=entries.map(r=>row(r.label,(r.visited?'去过':'已确认')+' · '+r.legs+' 段路',
      ()=>run(()=>follow(r)),{address:r.address}));
    modal('旧址',line('按街道和门向选一处，先看下一步和实际耗时。','meta'),...list);
  }
  function returning(target) {
    const route=ui.route;
    if (!route || !state.hp || trouble?.foe?.phase==='active') return;
    const box=node('section',null,'returning');
    box.setAttribute('aria-label','旧址指路');
    const stop=button('收起指路',()=>{ui.clearRoute();box.remove();ui.route=null;},{stopRoute:addressOf(route)});
    const head=node('div',null,'pair');
    head.append(node('strong',(route.itinerary?'指路 · ':route.here?'已到':'去')+titleOf(route)),stop);
    box.append(head);
    if(route.itinerary) box.append(line(route.label,'meta'));
    if (route.step) {
      const {action,label}=route.step;
      box.append(row(label,'查看下一步',()=>run(()=>follow(route)),{nextRoute:addressOf(route)}));
    } else if(route.itinerary) {
      if(route.here) box.append(group(button('查看旅程',()=>choose('world'))));
    } else if (route.here && here.lit) {
      box.append(row('查看'+route.part,'寄存处',()=>follow(route),{findStored:route.id}));
    } else box.append(line(route.here?'先点亮提灯，再找寄存的物品。':'先点亮提灯，看看出口。','meta'));
    target.append(box);
  }
  function objective(j) {
    const box=node('div',null,'objective');
    const route=j.inside?j.inside.site+(j.inside.speaker==='entry'?'':' · '+j.originName)+'　'+j.person:
      j.originName+' → '+j.directions.join(' → ');
    box.append(line(j.name+' · '+cost(j.reward),'gold'),line(route,'meta'));
    if (!j.paid) {
      for (const [i,goals] of j.goals.entries()) {
        box.append(line((i?'或  ':'')+goals.map(g=>(g.done?'✓ ':'')+g.name).join('　'),'goal'));
      }
      if (j.inside) box.append(line('或　当面交一份有「'+j.inside.need+'」用途的物品','goal'));
      if(j.inside) for(const back of scene.routes.filter(r=>r.id===j.origin))
        box.append(group(button('返回'+back.label,()=>run(()=>follow(back)),{returnJob:j.id,address:back.address})));
    } else {
      const gift=items.find(i=>i.id===j.delivered);
      box.append(line(gift?'已交付一份'+gift.name+'，委托结清。':'委托已结清。','meta'));
    }
    return box;
  }
  function describeLight(target) {
    const local=here.roomLight;
    if (!local) return;
    const text=line(local.where+'的'+local.name+'还能照亮这里 '+local.remaining+' 段。'+
      (state.on?'提灯也亮着，收起来能省油。':'离开后继续计时。')+
      (local.location?'\n光源位置　'+local.location:''),'room-light');
    text.dataset.remaining=local.remaining;
    target.append(text);
  }
  function bag(target) {
    if(scene.wilderness?.action)
      target.append(group(button('在此插灯',()=>preview(scene.wilderness.action,'在此插灯'),{op:'plant'})));
    target.append(heading('随身物品'),line('壶里有 '+state.jug+' 份魂，三餐每天当地 '+scene.mealClock+' 扣 '+scene.dayCost+' 份。','meta'));
    describeLight(target);
    if (scene.supply?.lit) target.append(line('在'+scene.supply.place+'旁可以向远行队补给。','meta'));
    for (const item of items) {
      const local=here.room && item.shine;
      const text=[local?traits(item):'',...item.effects.filter(e=>e.op!=='shine').map(e=>effects[e.op]?.(e.value)),
        item.shine?effects.shine(item.shine):''].filter(Boolean).join(' · ');
      const use=row(item.name+' × '+item.charges,local?(here.roomLight?'屋里已有光源':'放在脚下照明'):traits(item),
        ()=>preview({type:'use',id:item.id},local?'放在脚下照明':'使用'+item.name),{use:item.id});
      use.disabled=!item.charges || !!(local && here.roomLight);
      target.append(use);
      if(text) target.append(line(text,'meta effect'));
      if (scene.supply?.lit && item.charges<item.capacity) {
        target.append(group(actionButton('补充'+item.name+'　−'+scene.supply.price+' 份魂',{type:'supply',id:item.id})));
      }
    }
    if (!items.length) target.append(line('行囊里还没有物品。','meta'));
    if (scene.deposits.length) {
      target.append(heading('寄存记录'));
      for (const d of scene.deposits) {
        const stock=d.stock.map(i=>i.name+' × '+i.count).join('、');
        const hint=d.here?(here.lit?'查看':'需要照明'):'查路';
        target.append(line(d.name+' · '+d.part,'gold deposit'),
          row(stock,hint,()=>run(()=>follow(d)),{stored:d.id}));
      }
    }
    if (scene.jobs.length) target.append(heading('接下的委托'),...scene.jobs.map(objective));
  }
  function search() {
    const name=node('input'),templates=scene.templates;
    Object.assign(name,{id:'placeName',title:'想找什么地方？',autocomplete:'off'});
    const type=node('select'),direction=node('select'),zone=node('input'),extra=node('div');
    type.id='template';direction.id='direction';zone.id='zone';
    zone.title='给相连的地方取个名字';
    for (const r of templates) type.add(new Option((r.kind==='room'?'室内':'野外')+' · '+r.name,r.id));
    const ways={none:'只找这一处',up:'上楼',down:'下楼',north:'向北',east:'向东',south:'向南',west:'向西'};
    for(const [key,label] of Object.entries(ways)) direction.add(new Option(label,key));
    const field=(title,input)=>{
      const label=node('label',title);label.htmlFor=input.id;
      return [label,input];
    };
    const zoneFields=node('div');
    const frontage=node('select');frontage.id='frontage';
    frontage.add(new Option('先查旧址，沿用已知店铺',''));
    const fronts=templates.find(t=>t.kind==='room')?.frontages??[];
    for(const side of new Set(fronts)) frontage.add(new Option('另找'+sides[side]+'侧街面',side));
    extra.append(...field('街面',frontage),...field('里面还有一条路',direction),zoneFields);
    zoneFields.append(...field('通往',zone));
    const method=node('div'),access=accessOptions(node,'placeAccess');
    method.append(...field('通行方式',access));
    zoneFields.append(method);
    const event=node('select');
    if (scene.canRequest) {
      event.id='withErrand';
      event.add(new Option('只找地方','none'));
      event.add(new Option('也找一位需要帮忙的人','auto'));
      event.add(new Option('先找线索，稍后再找人','clue'));
      zoneFields.append(...field('顺路做什么',event));
    }
    const update=()=>{
      extra.hidden=templates.find(t=>t.id===type.value)?.kind!=='room';
      zoneFields.hidden=direction.value==='none';
      method.hidden=!['up','down'].includes(direction.value);
    };
    type.onchange=direction.onchange=update;
    update();
    const check=button('查找地点',()=>run(async()=>{
      const valid=(s,n)=>s.trim().length>0 && Array.from(s).length<=n && /^[\p{L}\p{N}· ]+$/u.test(s);
      const place=name.value.trim().normalize('NFC');
      if (!valid(place,20)) return notice('地名可以用文字、数字、空格或间隔号，最多 20 个字。');
      const idea=templates.length?{name:place,template:type.value}:{name:place};
      if(!extra.hidden && frontage.value) idea.frontage=frontage.value;
      if (!extra.hidden && !zoneFields.hidden) {
        const label=zone.value.trim().normalize('NFC');
        if (!valid(label,18) || label===place) return notice('请给相连的地方另取一个名字，最多 18 个字。');
        idea.zones=[{id:'next',name:label,from:'entry',way:direction.value,style:direction.value==='down'?'stone':'timber'}];
        if (!method.hidden && access.value) idea.zones[0].access=access.value;
        if (event.value==='auto' || event.value==='clue') idea.event=event.value;
      }
      const stillHere=ui.watch();
      const result=await api('plan',{idea});
      if(!stillHere() || !check.isConnected || !check.closest('dialog[open]') || !ui.current(game)) return;
      if(result.choices) {
        const list=result.choices.map(d=>{
          const hit=scene.routes.find(r=>r.id===d.id && r.exit===d.exit);
          return row(d.label,hit?'查看下一步':d.id===here.id?'已到':'暂不可达',()=>hit?
            run(()=>follow(hit)):notice(d.id===here.id?'你已在这里。':'请先核对沿途出口。'),{address:hit?.address??'',exit:d.exit});
        });
        return modal('选择门址',line('有几处同名的地址，请核对街名和门向。'),...list);
      }
      if (result.existing) {
        const old=result.existing;
        if (old.id===here.id) return modal('已有地址',line('你已经在'+old.name+'，现在的位置是'+space.name+' · '+space.level+'。'));
        const paths=scene.routes.filter(r=>r.id===old.id && (!old.exit || r.exit===old.exit));
        if(paths.length>1) return addresses(paths);
        const [path]=paths;
        if (path) return follow(path);
        const gates=scene.exits.filter(p=>p.id===old.id && (!old.exit || p.exit===old.exit));
        if(gates.length===1) return trial(gates[0].action,'前往'+old.name,{extra:line('已经有这处地址。','gold')});
        return notice('现在无法动身。');
      }
      if (!result.action) return notice(titleFor(result.reason));
      const missed=idea.event==='clue'?'未找到合适的线索，保留原建筑。':'委托无法安排，保留原建筑。';
      const alt=result.fallback?line(result.reason==='invalid_event'?missed:'原来的布置放不下。这是一处可行的替代地点。','gold'):null;
      await trial(result.action,'寻找'+result.action.idea.name,{extra:alt});
    }),{},'primary');
    check.id='propose';
    const submit=group(check);
    submit.classList.add('decide');
    modal('找地方',line(templates.length?'先查找已有地址。新路会等你确认后才出现。':'这里只能查找旧址。请到有光、还有空位的街面或野路寻找新的去处。','meta'),
      ...field('地名',name),...(templates.length?[...field('用途',type),extra]:[]),submit);
  }
  function guide(target) {
    const step=scene.errandStep;
    if (step) target.append(group(button(step.label,()=>act({type:'walk',to:step.to}),{errandStep:step.to},'primary')));
  }
  function exits(target) {
    if(scene.road) return target.append(line('你正在赶路。回到「眼前」选择继续或折返。'));
    returning(target);
    if (scene.errandStep) {
      target.append(heading('室内委托'));
      guide(target);
    }
    if (space.deck) for (const h of space.hatches) {
      const label=(h.open?'合上':'拉开')+'通往'+h.name+'的地门';
      target.append(row(label,h.open?'已开启':'已关闭',()=>preview({type:'hatch',from:here.id,zone:space.deck.id,to:h.to,open:!h.open},label),{hatch:h.to}));
    }
    rooms(target);
    target.append(heading('离开这里'));
    if (trouble?.foe?.phase==='active') {
      target.append(line('先退开，再沿路离开。'),group(button('回到对峙',()=>choose('here'))));return;
    }
    if (!scene.exits.length) target.append(line(space.deck?.id!=='entry'?'回到入口层后，可以前往别处。':'点亮提灯，看看周围。'));
    for(const e of scene.exits) {
      const {action}=e;
      const from=sides[e.side],boundary=e.settled?'聚落内':'永夜';
      const sign=scene.jobs.some(j=>!j.paid && (j.ready?j.origin:j.destination)===e.id)?' · 委托':'';
      const name=scene.routes.find(r=>r.exit===e.exit)?.label??e.name;
      target.append(row(from+'　'+name+sign,boundary+' · '+duration(e.ticks),()=>preview(action,'前往'+name),{go:e.id,exit:e.exit,boundary:e.settled?'town':'wild'}));
    }
    const findPlace=button(scene.templates.length?'找地方':'查旧址',search);findPlace.id='search';
    const tools=group(findPlace);
    if (scene.routes.length) tools.append(button('旧址 · '+scene.routes.length,()=>addresses(),{addresses:'all'}));
    target.append(tools);
    if (scene.home.length) target.append(heading('沿来路回城'),line(scene.home.join(' → ')));
    if (scene.jobs.some(j=>!j.paid)) target.append(heading('还没交付的委托'),...scene.jobs.filter(j=>!j.paid).map(objective));
  }
  function fight(move,label,style) {
    const action={type:'fight',move};
    return button(label,()=>preview(action,label),{move},style);
  }
  function step(cell) {
    if (!trouble?.foe?.reachable.includes(cell)) return notice('只能走到相邻的空格，移动需要一点体力。');
    preview({type:'fight',move:'step',cell},'移到第 '+(cell+1)+' 格');
  }
  function battle(target,f) {
    const header=node('div',null,'pair');
    header.append(heading(f.name),node('small','生命 '+f.hp+' / '+f.maxHp));
    const grid=node('div',null,'arena');
    grid.setAttribute('aria-label','战场站位，第一格在西北，叉号是对方预告的范围');
    for (const [cell,t] of f.board.entries()) {
      const player=cell===f.position,opponent=cell===f.cell;
      const text=player?'你':opponent?'敌':String(cell+1);
      const danger=f.intent.includes(cell);
      const b=button((danger?'× ':'')+text,()=>step(cell),{cell,danger});
      if (player) b.setAttribute('aria-current','true');
      b.setAttribute('aria-label','第 '+(cell+1)+' 格'+(player?'，你在这里':opponent?'，'+f.name:'')+(danger?'，危险':''));
      b.disabled=!f.reachable.includes(cell);
      grid.append(b);
    }
    const timing=f.acts?'下一拍出手':'还在蓄力';
    const times=node('ol',null,'initiative');
    times.setAttribute('aria-label','预计出手顺序');
    for(const [i,key] of f.order.entries()) {
      const label=key==='player'?i?'再到你':'你':key==='foe'?f.name:f.assistance?.name+'援护';
      const item=node('li',label);item.dataset.who=key;
      if(!i)item.setAttribute('aria-current','step');
      times.append(item);
    }
    target.append(header,times,line('时间暂停 · 对方速度条 '+f.gauge+' / 100','meta'));
    if(f.reaction) target.append(line(f.reaction,'meta reaction'));
    if(f.assistance) {
      const a=f.assistance;
      target.append(line(a.name+' · '+a.method+'　'+a.gauge+' / 100'+(a.cover?'　待用格挡 '+a.cover:''),'meta support'));
    }
    target.append(
      line(f.tell+'　'+timing+'，威力 '+f.power+'。','gold'),grid,line('上北下南 · × 是预告范围 · 点亮格移动','meta'),
      group(fight('pulse','魂力震荡 −2','primary'),fight('guard','防守 +2'),fight('leave','退开')),
      group(button('使用物品',()=>choose('bag'))));
    if (f.warned) target.append(line(f.warning+' · 若局势不变，下一招是这样的。'+f.warned,'room-light'));
  }
  function encounter(target) {
    const f=trouble.foe;
    if (f) {
      if (f.phase==='won') {
        if (f.remains) {
          target.append(heading('路上的残魂'),group(actionButton('收取 '+cost(f.remains)+(linked?'魂':''),{type:'claim'},'primary')));
        } else target.append(line('残魂已收回。','meta'));
      } else {
        target.append(heading(f.name));
        if (f.phase==='peace') target.append(line('它已经平静下来，给你让开了路。'));
        else {
          target.append(line('它对'+f.calm+'有反应。可以试试行囊里的物品，也可以沿路绕开。'));
          target.append(group(button('查看行囊',()=>choose('bag'),{},'primary'),fight('enter','应战'),button('绕开',()=>choose('route'))));
        }
      }
    }
    if (trouble.name) {
      target.append(heading(trouble.name+(trouble.active?' · 运转中':'')),line(trouble.text));
      if (!trouble.active) target.append(line('还需要'+trouble.need+'。','meta'));
    }
    if (!trouble.traced) target.append(group(actionButton('勘查现场',{type:'trace'})));
    else target.append(line('路况已记录。','meta'));
    for (const j of scene.jobs.filter(j=>j.destination===here.id && !j.paid)) target.append(objective(j));
  }
  function current(target) {
    if (!state.hp) {target.append(heading('脚步停了下来'),line('翻开手记，选择之前的一步另开分支。'));return;}
    if (trouble?.foe?.phase==='active') return battle(target,trouble.foe);
    returning(target);
    const wild=scene.wilderness;
    if(wild) {
      const box=node('section',null,'stake');
      box.append(line(wild.name+' · '+surroundings(scene).kept,'gold'));
      if(wild.action) box.append(group(button('在此插灯',()=>preview(wild.action,'在此插灯'),{op:'plant'},'primary')),
        line('提灯只管照明。插灯成功后，整片野地都能重访。','meta'));
      else if(wild.retained) box.append(line('重访保留'+wild.scope+
        (wild.anchor?wild.anchor.remaining?'灯桩还能亮 '+wild.anchor.remaining+' 段。':'灯火已熄，路还在。':''),'meta'));
      // 缺什么材料，世界账本的插灯一栏已经写明。
      else if(!linked) box.append(line(titleFor(wild.reason),'meta'));
      target.append(box);
    }
    describeLight(target);
    for (const v of scene.services) target.append(line(v.line,'room-light'));
    if (here.detail) target.append(line(here.detail));
    if (!here.lit) {
      target.append(heading('光照不到的地方'),line('你看不清周围的东西。点亮提灯，或沿已知的路折返。'));
      const carried=here.room?items.filter(i=>i.shine && i.charges):[];
      if (carried.length) {
        target.append(line('也可以从行囊里取一份放在脚下，照亮这间屋。','meta'));
        for(const i of carried) target.append(row('用'+i.name+'照明',i.shine+' 段 · 余 '+i.charges+' 份',
          ()=>preview({type:'use',id:i.id},'放在脚下照明'),{illuminate:i.id}));
      }
    }
    if (job) {
      target.append(heading(job.role+' · '+job.person));
      if (!job.paid) {
        target.append(line('“'+job.intent+'”','speech'),objective(job));
        const actions=group();
        if (!job.accepted) actions.append(actionButton('接下委托',{type:'accept',id:job.id},'primary'));
        if (job.accepted && job.ready) actions.append(actionButton('交付委托',{type:'report',id:job.id},'primary'));
        if (!job.inside || scene.errandStep) actions.append(button('查看路线',()=>choose('route')));
        target.append(actions);
        if (job.inside && job.accepted) {
          const goods=items.filter(i=>i.charges && i.tags.includes(job.inside.need));
          if (goods.length) {
            target.append(line(job.ready?'也可改交物品，只能结清一次。':'不去查找，也可以当面交一份。','meta'));
            for (const i of goods) {
              const label='交给'+job.person+'一份'+i.name;
              target.append(row('交一份'+i.name,'随身有 '+i.charges+' 份',()=>preview({type:'report',id:job.id,item:i.id},label),{op:'report',give:i.id}));
            }
          } else if (!job.ready) target.append(line('行囊里暂时没有合用的物品。','meta'));
        }
      } else target.append(line('委托已结清。','gold'));
    } else if (trouble) encounter(target);
    else if (!space.deck) {
      target.append(line(space.location,'gold'),line(space.transit?.kind==='ladder'?'面对梯身，用 ↑ 和 ↓ 攀爬。也可以逐步移动或直达一端。':'点踏面继续走，也可以选择通路直达一端。','meta'));
      target.append(group(...space.adjacent.map(p=>button(p.label,()=>act({type:'walk',to:p.key}),{step:p.key}))));
    }
    else if (here.lit) target.append(line(space.facts+'。'));
    if (requested && !targetJob.ready) {
      target.append(group(button('查看委托中的'+requested.name,()=>lookAt(requested),{seek:requested.id},'primary')));
    } else if (requested && !job) target.append(line('已核对'+requested.name+'上的记号，回到'+targetJob.originName+'就能交付。','gold'));
    if (!job) guide(target);
    if (scene.errands?.length) {
      target.append(heading('可选委托'),line('先看方案，确认见面后再决定是否接下。','meta'));
      const groups=new Map();
      for (const p of scene.errands) {
        const {zone,on,motive}=p.action.event;
        const key=zone+'/'+on;
        if (!groups.has(key)) {
          const options=node('section'),label=p.place+' · '+p.part+(p.ready?'　已查过':'');
          options.setAttribute('role','group');
          options.setAttribute('aria-label',label);
          options.append(line(label,'gold'));
          groups.set(key,options);
          target.append(options);
        }
        groups.get(key).append(row(p.name,p.role+' · '+cost(p.reward),()=>preview(p.action,p.label),{op:'errand',zone,on,motive}));
      }
    }
    if (scene.prospects.length) {
      target.append(heading('有人在打听路况'));
      for (const p of scene.prospects) {
        const action={type:'meet',destination:p.destination,motive:p.motive};
        const name='和'+p.role+'聊聊'+p.place;
        target.append(row(name,p.name,()=>preview(action,name),{op:'meet'}));
      }
    }
    const rest=group(actionButton('休整半小时',{type:'rest'}));
    if (scene.canStay) rest.append(actionButton('休息到清晨',{type:'rest',until:'dawn'}));
    target.append(rest);
    if (scene.canStay) target.append(line('当地 06:00 交班。三餐每天 '+scene.mealClock+' 扣 '+scene.dayCost+' 份魂。'+(state.jug<scene.dayCost?'还差 '+(scene.dayCost-state.jug)+' 份。':''),
      state.jug<scene.dayCost?'warn':'meta'));
    if (scene.supply) {
      const {shift,place,lit}=scene.supply;
      target.append(heading(lit?'远行队 · '+place:'听见有人招工'));
      if (shift) target.append(line(shift.intent),
        row(shift.name,shift.ticks/2+' 小时 · 预付 '+shift.wage+' 份魂',()=>preview({type:'shift',id:shift.id},shift.name),{op:'shift'}),
        line('全区每天一班，预付后再算三餐。','meta'));
      else target.append(line('今天的班已经有人接了。','meta'));
      if (lit && items.some(i=>i.charges<i.capacity)) target.append(group(button('补充物品',()=>choose('bag'))));
    }
  }
  return {current,exits,bag,preview,step,targetJob,guide,describeLight,returning};
}

// 旅程起点、城内门牌和跨境线路同用开放目录。选择门牌只送目标，整条路交账本验证。
export function openingPanel(v) {
  const {node,line,heading,button,send,game,catalog,name}=v;
  const cities=catalog.cities?.length?catalog.cities:game.starts??[];
  const races=catalog.races??game.races??[];
  const form=node('form',null,'arrival-form');
  const section=title=>{
    const part=node('section');part.append(heading(title));form.append(part);return part;
  };
  const field=(part,title,key,kind='input',half=false)=>{
    const label=node('label',title,half?'half':''),control=node(kind);
    control.name=key;label.append(control);part.append(label);return control;
  };
  function choices(control,rows) {
    control.replaceChildren(...rows.map(r=>typeof r==='string'?new Option(r,r):new Option(r.name,r.id)));
  }
  const homes=node('div',null,'homes'),home=node('div',null,'home'),likeness=node('div',null,'arrival-likeness');
  homes.setAttribute('role','group');homes.setAttribute('aria-label','故乡');
  document.getElementById('origins').replaceChildren(likeness,homes,home);

  const traveler=section('旅人');
  const caption=line('','meta'),turns=node('div',null,'traveler-turns');
  caption.setAttribute('aria-live','polite');
  let avatar=avatarOf(game.statData?.pc?.avatar??game.depthView?.avatar);
  function dress(key) {
    avatar=key;
    const preset=avatarPresets.find(x=>x.key===key);
    const art=dialogueArt(key),image=node('img',null,'speaker-illustration');
    image.alt=preset.label+'的对话立绘';
    image.decoding='async';
    image.onerror=()=>image.replaceWith(line('对话立绘暂时无法显示。','meta'));
    image.src=art.illustration;
    likeness.replaceChildren(image);
    likeness.dataset.avatar=key;
    caption.replaceChildren(node('b',preset.label),preset.description);
    turns.replaceChildren();
    for(const [i,label] of ['正面','右侧','背面','左侧'].entries()) {
      const tile=mapPortrait(node,{id:'player',name:'旅人',art:key},i*Math.PI/2);
      if(tile) {tile.setAttribute('aria-label',preset.label+' · '+label);turns.append(tile);}
    }
    if(!turns.childElementCount) turns.append(line('四向地图精灵暂时无法显示。','meta'));
  }
  dress(avatar);
  const look=node('div',null,'look');look.append(caption,turns);
  traveler.append(avatarPicker(v,avatar,dress),look);
  const hero=field(traveler,'姓名','name');hero.autocomplete='off';

  const birth=section('出身');
  const city=field(birth,'故乡','city','select',true);
  for(const entry of cities) {
    const b=button(entry.name,()=>{city.value=entry.id;city.onchange();},{origin:entry.id});
    b.append(node('small',entry.alias??''));
    homes.append(b);
  }
  choices(city,cities);
  const race=field(birth,'种族','race','select',true),lineage=field(birth,'支脉','lineage','select',true);
  choices(race,races);
  const belief=field(birth,'信仰','deity','select',true);
  choices(belief,[{id:'',name:'暂不立誓'},...catalog.deities??[]]);
  const traits=line('','meta'),affinities=node('fieldset',null,'affinities');
  affinities.append(node('legend','人类亲和，可选三项'));
  const options=skillOptions(game.depthView?.catalog,v.name);
  const slots=Array.from({length:3},(_,i)=>{
    const select=node('select');
    select.name='affinity';
    select.setAttribute('aria-label','亲和技能 '+(i+1));
    choices(select,[{id:'',name:'不指定'},...options]);
    select.value=game.statData?.pc?.affinity?.[i]??'';
    affinities.append(select);
    return select;
  });
  birth.append(traits,affinities);
  const describe=()=>{
    const x=cities[city.selectedIndex],r=races[race.selectedIndex],chosen=city.value;
    for(const b of homes.children) b.setAttribute('aria-pressed',String(chosen===b.dataset.origin));
    home.replaceChildren(...(x?[...(x.greeting?[line(x.greeting)]:[]),
      line([x.climate,x.architectureStyle,x.levels>1?x.levels+' 层街区':'',x.addresses?.length?x.addresses.length+' 处门牌':'']
        .filter(Boolean).map(name).join(' · '),'meta')]:[line('未读到开局城市。','warn')]));
    const attitude=r?.social?.cityAttitude?.[chosen];
    const alerts=r?.social?.bounties?.filter(b=>b.cityId===chosen).map(b=>b.reason)??[];
    const forbidden=(catalog.deities??[]).filter(d=>r?.forbiddenDeities?.includes(d.id)).map(d=>d.name);
    traits.textContent=[name(r?.diet),r?.description,r?.lineages?.[lineage.selectedIndex]?.description,
      attitude!=null?'本地态度 '+attitude:'',...alerts,forbidden.length?'不可立誓　'+forbidden.join('、'):''].filter(Boolean).join(' · ');
  };
  race.onchange=()=>{
    const r=races[race.selectedIndex],rows=r?.lineages??[];
    affinities.hidden=r?.id!=='race.human';
    choices(lineage,rows);
    lineage.parentElement.hidden=!rows.length;
    describe();
  };
  city.onchange=lineage.onchange=describe;
  race.onchange();

  const leave=section('启程');
  const start=field(leave,'启程地点','start','select',true);
  choices(start,[{id:'city',name:'城内'},{id:'wild',name:'城外永夜'},{id:'settlement',name:'自定义小聚落'}]);
  const village=field(leave,'聚落名','settlement','input',true);
  start.onchange=()=>{village.parentElement.hidden=!(village.required=start.value==='settlement');};
  start.onchange();
  const origin=field(leave,'来历与此行目的','origin','textarea');origin.rows=3;
  const submit=node('button','提灯启程','primary'),launch=node('div',null,'launch');
  submit.type='submit';submit.disabled=!cities.length||!races.length;
  if(submit.disabled) launch.append(button('重新读取旅程目录',()=>location.reload()));
  launch.append(submit);form.append(launch);
  form.onsubmit=e=>{
    e.preventDefault();
    const op={op:'begin',city:city.value,race:race.value,avatar};
    const affinity=[...new Set(slots.map(x=>x.value).filter(Boolean))];
    if(race.value==='race.human'&&affinity.length) op.affinity=affinity;
    for(const input of [hero,lineage,belief,origin]) if(input.value.trim()) op[input.name]=input.value.trim();
    if(start.value==='wild') op.wild=true;
    if(start.value==='settlement') op.settlement=village.value.trim();
    send(op,'从'+city.selectedOptions[0].text+'启程');
  };
  return form;
}

// 保留水平朝向与各区相对间距。井壁和悬廊的重叠点在图上错开，仍只发送街区编号。
function streetChart(v,shown) {
  const {c,node,button,line,send}=v;
  const frame=node('div',null,'street-scroll');
  const map=node('div',null,'street-chart');
  const ns='http://www.w3.org/2000/svg',paths=document.createElementNS(ns,'svg');
  paths.setAttribute('aria-hidden','true');
  map.append(paths);
  const overview=c.cityOverview;
  const town=c.generated&&overview;
  const anchors=c.map.map(d=>overview?.labels?.[d.id]??d.center);
  const polygons=Object.values(overview?.outline??{});
  const border=overview?c.civilization??[]:[];
  const extent=[...border,...polygons.flat(),...(overview?.roads??[]).flatMap(r=>r.poly),...anchors,...c.map.map(d=>d.center)];
  const xs=extent.map(p=>p.x),zs=extent.map(p=>p.z);
  const x0=Math.min(...xs),z0=Math.min(...zs);
  let scale=Math.min(3.8,Math.max(1.1,Math.sqrt(c.map.length)*182/Math.max(1,Math.max(...xs)-x0,Math.max(...zs)-z0)));
  // 保持标注中心与街心同坐标。按按钮实宽和行高等比展开整幅可滚动地图。
  if(town) for(const [i,p] of anchors.entries()) for(const q of anchors.slice(i+1)) {
    const fit=Math.min(94/Math.abs(p.x-q.x),62/Math.abs(p.z-q.z));
    if(Number.isFinite(fit)) scale=Math.max(scale,fit);
  }
  const coords=p=>({x:55+(p.x-x0)*scale,y:34+(p.z-z0)*scale});
  const nodes=new Map();
  function linework(points,attrs,close=false) {
    const path=document.createElementNS(ns,'path');
    const d=points.map(({x,y},i)=>(i?'L':'M')+x+','+y).join(' ')+(close?'Z':'');
    for(const [key,value] of Object.entries({d,...attrs})) path.setAttribute(key,String(value));
    paths.append(path);
  }
  if(border.length>2) linework(border.map(coords),{class:'land'},true);
  for(const [id,ring] of Object.entries(overview?.outline??{})) {
    const active=id===c.district;
    linework(ring.map(coords),{class:active?'block here':'block'},true);
  }
  const level=c.currentLayer??0;
  const roads=[...overview?.roads??[]].sort((a,b)=>Math.max(...a.layers)-Math.max(...b.layers));
  // 跨层折返和低层虚线保留一条连续的细底线，桥头正好接到同层引道。
  if(town) for(const road of roads) linework(road.poly.map(coords),{
    class:'lane',fill:'none','stroke-width':road.id.includes('.c.')?1.25:2
  });
  for(const road of roads) {
    const points=road.poly.map(coords),[a,b]=road.layers;
    if(points.length<2) continue;
    function route(pts,l) {
      const local=town&&road.id.includes('.c.');
      linework(pts,{class:l===level?'way level':'way',fill:'none','stroke-width':(l===level?3:2)*(local?.7:1),
        'stroke-dasharray':l<Math.max(level,a,b)?'5 4':'none',
        opacity:l===level?1:town?.72:.4});
    }
    if(a===b) route(points,a);
    else {
      const i=Math.floor(points.length/2),p=points[i-1],q=points[i];
      const m={x:(p.x+q.x)/2,y:(p.y+q.y)/2};
      route([...points.slice(0,i),m],a);
      route([m,...points.slice(i)],b);
    }
  }
  for(const d of [...c.map].sort((a,b)=>a.center.y-b.center.y)) {
    const anchor=coords(overview?.labels?.[d.id]??d.center);
    const {x}=anchor;
    let {y}=anchor;
    const occupied=Array.from(nodes.values());
    while(!town&&occupied.some(p=>Math.abs(p.x-x)<90&&Math.abs(p.y-y)<54)) y+=54;
    if(y!==anchor.y) linework([anchor,{x,y}],{class:'tie','stroke-dasharray':'2 3'});
    nodes.set(d.id,{x,y,anchor});
  }
  const points=[...nodes.values(),...extent.map(coords)];
  map.style.width=(Math.max(...points.map(p=>p.x))+52)+'px';
  map.style.height=(Math.max(...points.map(p=>p.y))+32)+'px';
  const edges=new Set();
  let current;
  for(const d of c.map) {
    const a=nodes.get(d.id);
    for(const id of overview?[]:d.adj) {
      const b=nodes.get(id),key=[id,d.id].sort().join('/');
      if(!b||edges.has(key)) continue;
      edges.add(key);
      const road=document.createElementNS(ns,'line');
      for(const [k,n] of Object.entries({x1:a.anchor.x,y1:a.anchor.y,x2:b.anchor.x,y2:b.anchor.y})) road.setAttribute(k,String(n));
      if([d.id,id].includes(c.district)) road.classList.add('lit');
      paths.append(road);
    }
    const here=d.id===c.district;
    const b=button(d.name,()=>send({op:'move',to:d.id},'前往'+d.name),{district:d.id});
    b.title=d.name+' · 高程 '+d.center.y+' 米';
    b.append(node('small',(here?'所在 · ':'')+d.center.y+' m'));
    b.style.left=a.x+'px';b.style.top=a.y+'px';
    if(here) {current=a;b.setAttribute('aria-current','location');b.disabled=!c.building&&!c.at.y;}
    map.append(b);
  }
  frame.append(map);
  const sheet=v.details('全城街区 · '+c.map.length,shown);
  sheet.append(line('上北下南 · 虚线为下层 · 点街区沿道路前往','meta'),frame);
  sheet.ontoggle=()=>{
    if(!sheet.open||!current) return;
    frame.scrollLeft=current.x-frame.clientWidth/2;
    frame.scrollTop=current.y-frame.clientHeight/2;
  };
  return sheet;
}

// 眼前只列能走的去处，街区页先展开全城图，旅程里的城市页两者都有。
export function cityTravel(section,v,part='all') {
  const {c,s,s2,node,line,heading,button,group,amount,details,entries,actions,record,name,reach,send}=v;
  const box=node('div',null,'city-travel'),note=t=>line(t,'meta');
  const add=(...parts)=>box.append(...parts);
  if(section==='travel') {
    const t=s2.transport??{};
    add(heading('当地钟　'+(s2.clock??s.time.clock)),note('出发、抵达分别采用两地时钟。1 段为半小时。'));
    for(const ticket of t.tickets??[]) {
      add(line(name(ticket.line)+' · '+name(ticket.status)+'　延误 '+ticket.delay+' 段'));
      if(ticket.status==='aboard'&&ticket.depart>s2.tick) add(button('退还未发车票',()=>send({op:'ticket',action:'refund',ticket:ticket.id},'退票')));
    }
    const menu=entries('travel');
    for(const r of t.timetable??[]) {
      const row=node('article',null,'train-row');
      row.append(heading(r.name+' · '+name(r.to.place)),
        line(r.leave+'　→　'+r.arrive),note(name(r.from.at)+' → '+name(r.to.at)+'　'+amount(r.fare)));
      if(r.disruption) row.append(line(r.disruption,'warn'));
      const desk=group();
      if(c && c.building!==r.from.at) desk.append(button('前往'+name(r.from.at),()=>send({op:'move',to:r.from.at},'前往'+name(r.from.at))));
      for(const {op,label} of menu.filter(({op})=>op.op==='ticket'&&op.from===r.from.at&&op.to===r.to.at&&op.line===r.line))
        desk.append(button('买票',()=>send(op,label),{op:'ticket'}));
      if(desk.childElementCount) row.append(desk);
      add(row);
    }
    const voyages=t.voyages??[];
    if(voyages.length) add(heading('远洋船籍簿'));
    for(const ship of voyages) {
      add(line(ship.name+' · '+name(ship.status)+'　风险 '+Math.round(ship.risk*100)+'%'),
        note(ship.mission+' · 第 '+ship.depart+' 段启航 · 第 '+ship.due+' 段结案 · 已保 '+amount(ship.premium)));
    }
    actions(box,menu.filter(x=>x.op.op!=='ticket'||!t.timetable?.some(r=>x.op.from===r.from.at&&x.op.to===r.to.at&&x.op.line===r.line)));
    record(box,'往来信件',t.mail);record(box,'航海档案',t.archive);
    reach(box,['station','dock','tram','post','cable','lift'],'车站、码头与邮所');
    return box;
  }
  if(section==='frontier') {
    record(box,'开拓地',s2.sites);
    add(note('在野地寻找聚落或调查废城。补足人手与物资后，搭营、扎前哨，再交接给常住居民。'));
    actions(box,entries(section));
    if(c?.crisis) add(heading(c.crisis.name),line(c.crisis.problem));
    if(c) reach(box,[],'城内地址');
    return box;
  }
  const routes=entries('city');
  if(!c) {
    actions(box,routes);
    return box;
  }
  const here=c.doors.find(x=>x.id===c.building);
  if(part==='all') add(heading(here?.name??c.districtName),
    note((c.room?(c.floor<0?'地下 '+(-c.floor)+' 层':c.floor?'夹层':'入口层'):'高程 '+(c.center.y+c.at.y)+' 米')+' · '+c.localClock));
  if(part!=='chart') {
    if(!c.room&&c.stops) {
      const lift=node('div',null,'lift-stops');
      for(const [i,y] of c.stops.entries()) {
        const b=button((c.level+i+1)+' 层 · '+y+' 米',()=>send({op:'city',action:'stop',floor:i},'吊笼至 '+y+' 米'));
        b.disabled=c.at.y===y;b.setAttribute('aria-pressed',String(b.disabled));lift.append(b);
      }
      add(lift);
    }
    actions(box,routes.filter(x=>!['stop','shop','expand'].includes(x.op.action)));
    if(c.room?.slots.length) add(button('住宅与布置',()=>v.open('estate')));
    for(const item of c.furniture) {
      if(item.description) add(line(item.name+' · '+item.description));
      const slot=item.slots.find(p=>p.at.y===c.at.y);
      if(slot) add(button('走近'+item.name,()=>send({op:'city',action:'walk',...slot.front},'走近'+item.name)));
    }
    if(c.room&&part==='all') add(button('查看店内服务',()=>v.open('services')));
  }
  if(part!=='ways') {
    if(c.map.length) add(streetChart(v,part==='chart'));
    reach(box,[],'按门牌前往');
    const works=routes.filter(x=>['shop','expand'].includes(x.op.action));
    if(works.length) {
      const build=details('增辟街口与铺位');actions(build,works);add(build);
    }
    const walk=details('按坐标步行');
    if(c.boundary&&!c.room) walk.append(note('明暗界在 '+c.boundary.axis.toUpperCase()+' = '+c.boundary.limit+' 米'));
    actions(walk,[{label:'走到此处',op:{op:'city',action:'walk',...c.at},fields:{x:'横向（米）',z:'纵向（米）'}}]);
    add(walk);
  }
  return box;
}

// 战术格保留实际高度和不规则边。选格先列出所有针对该格、该敌人或暗角的合法菜单项。
export function tacticalBoard(v) {
  const {s1,node,line,heading,button,name,actions,details,menu}=v;
  const f=s1.combat,box=node('section',null,'combat-panel');
  if(s1.omen) box.append(heading(s1.omen.name??'夜王预兆'),line([s1.omen.lastOmen,s1.omen.law].filter(Boolean).join(' · '),'warn'));
  if(!f?.active||!f.board.length) return box;
  const cells=f.board;
  const byId=id=>cells.find(p=>p.id===id);
  const selected=node('div',null,'cell-orders');
  const floor=node('select');floor.ariaLabel='战术高度';
  const grid=node('div',null,'tactics');
  const minX=Math.min(...cells.map(p=>p.x)),minZ=Math.min(...cells.map(p=>p.z));
  const span=Math.max(...cells.map(p=>p.x))-minX+1;
  grid.style.setProperty('--files',String(span));
  for(const height of [...new Set(cells.map(p=>p.y))].sort((a,b)=>a-b))
    floor.add(new Option('高度 '+height+' 米',height,false,height===byId(f.position)?.y));
  floor.hidden=floor.options.length===1;
  const key=node('p',null,'tactics-key');
  for(const [kind,text] of [['go','可以走到'],['risk','会被打到'],['shut','走不通']]) {
    const mark=node('span',text);mark.dataset.mark=kind;key.append(mark);
  }
  box.append(heading('第 '+f.round+' 回合 · '+name(f.stance)));
  for(const x of f.foes) {
    const track=node('meter');track.min=0;track.max=Math.max(100,x.gauge);track.value=x.gauge;track.ariaLabel='行动进度';
    const title=node('div',null,'pair');
    title.append(node('b',(x.owner?'友方 · ':'')+x.name),node('small','生命 '+x.hp+' · 格 '+x.cell));
    box.append(title,track,
      line([x.anomaly,x.mask,x.stun?'晕眩 '+x.stun:'',x.weak?'虚弱 '+x.weak:'',x.action,x.tell].filter(Boolean).join(' · '),'meta'));
  }
  for(const p of f.pursuit) box.append(line('追兵还需 '+p.remaining+' 回合抵达','warn'));
  box.append(key,floor,grid,selected);
  if(f.hull||f.water) box.append(line('船体 '+f.hull+'　积水 '+f.water,'meta'));
  for(const [id,location] of Object.entries(f.friends)) box.append(line(name(id)+' · 格 '+location+'　生命 '+f.allyHp[id],'meta'));
  const foes=id=>f.foes.filter(x=>x.cell===id);
  const threat=id=>f.foes.filter(x=>x.intent.includes(id));
  const allies=id=>Object.keys(f.friends).filter(k=>f.friends[k]===id);
  function choose(p) {
    for(const el of grid.children) el.setAttribute('aria-pressed',String(Number(el.dataset.cell)===p.id));
    const targets=[...foes(p.id).map(x=>x.id),...allies(p.id)];
    selected.replaceChildren(line('格 '+p.id+' · '+name(p.light)+(p.edge?' · 光圈边缘':'')+(p.bridge?' · 桥面':'')+
      '　可连接 '+p.links.join('、'),'meta'));
    for(const foe of foes(p.id)) if(foe.line) {
      const {distance,reach,clear,aimReach,aimed}=foe.line;
      const tip=!clear?'攻击线受阻，请换位':distance>aimReach?'距离太远，请靠近':
        distance>reach?'瞄准后可及':aimed?'已瞄准':'攻击线畅通';
      selected.append(line(foe.name+' · 距离 '+distance+' 格 · 射程 '+reach+' 格 · '+tip,
        !clear||distance>reach?'warn':'meta'));
    }
    for(const foe of threat(p.id)) selected.append(line(foe.name+' · '+foe.tell,'warn'));
    const choices=menu.filter(({op})=>op.cell===p.id||targets.includes(op.target)||
      op.op==='cast' && ['dark','pitch'].includes(p.light)).map(x=>x.op.op==='cast'?{...x,op:{...x.op,origin:p.id}}:x);
    const cast=choices.filter(x=>x.op.op==='cast');
    actions(selected,choices.filter(x=>x.op.op!=='cast'));
    if(cast.length) {const spells=details('从这一格析出法术 · '+cast.length);actions(spells,cast);selected.append(spells);}
  }
  floor.onchange=()=>{
    grid.replaceChildren();
    for(const p of cells.filter(c=>c.y===Number(floor.value))) {
      const enemy=foes(p.id)[0],danger=threat(p.id).length>0;
      const shut=f.blocked.includes(p.id),open=!shut&&f.reachable.includes(p.id);
      const glyph=p.id===f.position?'我':enemy?(enemy.owner?'友':'敌'):allies(p.id).length?'伴':shut?'':String(p.id);
      const b=button(glyph,()=>choose(p),{cell:p.id,light:p.light,edge:p.edge,...(open?{go:'yes'}:shut?{shut:'yes'}:{})});
      b.ariaLabel='第 '+p.id+' 格 · '+name(p.light)+(enemy?' · '+enemy.name:glyph&&glyph!==String(p.id)?' · '+glyph:'')+
        (open?' · 可以走到':shut?' · 走不通':'')+(danger?' · 会被打到':'');
      b.title=b.ariaLabel;
      b.classList.toggle('risk',danger);
      b.style.gridColumn=String(p.x-minX+1);b.style.gridRow=String(p.z-minZ+1);
      grid.append(b);
    }
    choose(cells.find(c=>c.y===Number(floor.value)&&c.id===f.position)??byId(Number(grid.firstChild.dataset.cell)));
  };
  floor.onchange();
  return box;
}
