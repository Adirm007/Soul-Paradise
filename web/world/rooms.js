import {widthOf,depthOf} from './scene-assets/layout.js';
const ways={up:'上楼',down:'下楼',north:'向北',south:'向南',west:'向西',east:'向东'};
const materials={stone:'石室',timber:'木屋',terrace:'露台'};
const axes={east:[1,0],south:[0,1],west:[-1,0],north:[0,-1]};

// 两边的门和每级踏面都取自本次试建。找近路时把实际绕行的楼面画在下方，旧门以虚线相接。
export function passageFigure(space,name,passage,{node,line},detour) {
  const {path,center,side,way,level}=passage,from=space.deck;
  const [dx,dz]=axes[side],stairs=from.y!==center.y;
  const figure=node('figure',null,'passage'+(detour?' loop':stairs?' stair':''));
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.dataset.passage=way;
  svg.setAttribute('aria-hidden','true');
  const project=({x,y,z})=>{
    const u=(x-from.x)*dz-(z-from.z)*dx,v=(x-from.x)*dx+(z-from.z)*dz;
    const [a,b]=stairs?[u-.68*v,.22*u+.36*v-(y-from.y)*.92]:[v+.48*u,.13*v-.42*u-(y-from.y)*.92];
    return [a*10,b*10];
  };
  const coords=[];
  function draw(shape,points,style) {
    const el=document.createElementNS(svg.namespaceURI,shape);
    const pts=points.map(project);
    coords.push(...pts);
    el.setAttribute('points',pts.map(p=>p.join(',')).join(' '));
    el.setAttribute('class',style);
    svg.append(el);
  }
  const tile=({x,y,z},w,h,style)=>draw('polygon',[
    {x:x-w,z:z-h,y},{x:x+w,z:z-h,y},{x:x+w,z:z+h,y},{x:x-w,z:z+h,y},
  ],style);
  if (detour) {
    for(const d of detour.via) tile(d,widthOf(d)/2,depthOf(d)/2,'old-room');
    for(const points of detour.paths) draw('polyline',points,'old-path');
  }
  for(const deck of [from,center]) {
    const {x,y,z}=deck;
    const half=widthOf(deck)/2,deep=depthOf(deck)/2;
    tile(deck,half,deep,deck===from?'origin':'goal');
    for(let i=1-half;i<half;i++) draw('polyline',[{x:x+i,y,z:z-deep},{x:x+i,y,z:z+deep}],'grid');
    for(let i=1-deep;i<deep;i++) draw('polyline',[{x:x-half,y,z:z+i},{x:x+half,y,z:z+i}],'grid');
  }
  if (passage.structure) {
    for(const p of passage.structure.surfaces) if (p.part!=='back') tile(p,p.width/2,p.depth/2,'tread');
    for(const r of passage.structure.rails) if (r.part==='grip') draw('polyline',[r.a,r.b],'trace');
  } else for(const p of path.slice(1,-1)) tile(p,.48,.48,'tread');
  draw('polyline',path,'trace');
  tile(path[0],.55,.55,'start');
  tile(path.at(-1),.55,.55,'end');
  const xs=coords.map(c=>c[0]),ys=coords.map(c=>c[1]);
  const x=Math.min(...xs)-5,y=Math.min(...ys)-5;
  svg.setAttribute('viewBox',[x,y,Math.max(...xs)-x+5,Math.max(...ys)-y+5].join(' '));
  const caption=node('figcaption');
  figure.setAttribute('aria-label',space.name+'到'+name+' · '+ways[way]+(passage.kind?' · '+passage.kind:''));
  const stop=(label,floor,style)=>{
    const group=node('div',null,style);
    group.append(node('span',label),line(floor,'meta'));
    return group;
  };
  caption.append(stop(space.name,space.level,'start'),stop(name,level,'end'));
  if (detour) {
    const key=node('div',null,'legend');
    key.append(node('span','原路 '+detour.legs+' 段'),node('span','近路 1 段'));
    figure.append(key);
    if (detour.via.length) caption.append(line('原路经过'+detour.via.map(r=>r.name).join('、')+'。','meta'));
  }
  if (passage.kind) caption.append(line(passage.kind,'meta'));
  figure.append(svg,caption);
  return figure;
}

export function accessOptions(node,id) {
  const control=Object.assign(node('select'),{id});
  for (const [value,title] of [['','步行 · 按空间安排'],['stairs','折返楼梯'],['straight','直跑楼梯'],['ladder','固定直梯 · 需攀爬']])
    control.add(new Option(title,value));
  return control;
}

export function roomActions({scene},ui,{follow,trial}) {
  const {space,roomWays,roomKinds,roomRoutes,blockedDoors,shortcuts}=scene;
  const {node,line,heading,button,group,row,modal,run,notice,api,titleFor}=ui;
  function known() {
    const rooms=roomRoutes.filter(r=>!r.here).map(r=>row(r.name,
      !r.step?'需要照明':r.visited?'去过':'已确认',()=>run(()=>follow(r)),{room:r.id}));
    modal('本楼的去处',line('现在在'+space.name+'。选一间屋，先看下一段怎么走。','meta'),...rooms);
  }
  function search() {
    const field=(text,control)=>{
      const label=node('label',text);label.htmlFor=control.id;
      label.append(control);
      return label;
    };
    const select=id=>Object.assign(node('select'),{id});
    const name=Object.assign(node('input'),{id:'roomName',autocomplete:'off'});
    const way=select('roomWay'),kind=select('roomKind'),style=select('roomStyle'),event=select('roomEvent');
    const access=accessOptions(node,'roomAccess'),method=field('通行方式',access);
    for(const w of roomWays) way.add(new Option(ways[w],w));
    event.add(new Option('只找房间','none'));
    if (scene.canMarkRoom) event.add(new Option('找一条记号','clue'));
    if (scene.canRoomEvent) event.add(new Option('在这里遇人，去新屋查记号','auto'));
    const choices=new Map(),suggested=node('small');
    suggested.id='roomSuggestion';name.setAttribute('aria-describedby',suggested.id);
    const updateStyle=()=>{
      const option=choices.get(kind.value);
      style.disabled=!option;
      if(!option) {
        style.replaceChildren();suggested.textContent='换个方向再找';return;
      }
      const {suggestion,styles}=option;
      style.replaceChildren(...Array.from(styles,s=>new Option(materials[s],s)));
      name.dataset.suggestion=suggestion;
      suggested.textContent='留空使用「'+suggestion+'」';
    };
    const updateKinds=()=>{
      const old=kind.value;
      const level=['up','down'].includes(way.value)?way.value:'side';
      method.hidden=level==='side';
      choices.clear();
      for (const r of roomKinds) {
        if (!r.levels.includes(level)) continue;
        if (!choices.has(r.name)) choices.set(r.name,{suggestion:r.suggestion,styles:new Set()});
        for (const s of r.styles) choices.get(r.name).styles.add(s);
      }
      kind.replaceChildren(...Array.from(choices.keys(),label=>new Option(label,label)));
      if (choices.has(old)) kind.value=old;
      updateStyle();
    };
    way.onchange=updateKinds;kind.onchange=updateStyle;
    updateKinds();
    const pair=node('div',null,'room-pair');
    pair.append(field('方向',way),field('用途',kind),field('样式',style));
    const check=button('看看这条路',()=>run(async()=>{
      if(!choices.has(kind.value)) return notice('这个方向没有合适的房间用途，请换个方向。');
      const label=(name.value.trim() || choices.get(kind.value).suggestion).normalize('NFC');
      if (!/^[\p{L}\p{N}· ]{1,18}$/u.test(label)) return notice('房间名可以用文字、数字、空格或间隔号，最多 18 个字。');
      const idea={name:label,way:way.value,purpose:kind.value,style:style.value};
      if (!method.hidden && access.value) idea.access=access.value;
      if (event.value!=='none') idea.event=event.value;
      const result=await api('annex',{idea});
      if(!check.isConnected || !check.closest('dialog[open]')) return;
      if (result.existing) {
        if (result.existing.here) return notice('你已经在'+result.existing.name+'。换个名字可以找新的房间。');
        return follow(result.existing);
      }
      if (!result.action) return notice(result.reason==='blocked_layout'?
        '这个方向放不下。可以试试'+roomWays.map(w=>ways[w]).join('、')+'，或换个用途。':titleFor(result.reason));
      await trial(result.action,'新路预览',{fallback:result.fallback,revise:open});
    }),{},'primary');
    check.id='tryRoom';
    name.onkeydown=e=>{
      if(e.key==='Enter' && !e.isComposing && e.keyCode!==229) {e.preventDefault();check.click();}
    };
    const submit=group(check);
    submit.classList.add('decide');
    const open=()=>modal('从'+space.name+'找房间',
      line('同名会指向原处。留空用建议的名字。','meta'),
      pair,method,field('房间名',name),suggested,...(scene.canMarkRoom?[field('顺路做什么',event)]:[]),submit);
    open();
  }
  return target=>{
    const others=roomRoutes.filter(r=>!r.here);
    if (!roomWays.length && !others.length && !blockedDoors.length && !shortcuts.length) return;
    const tools=group();
    if (roomWays.length) tools.append(Object.assign(button('找房间',search,{},'primary'),{id:'findRoom'}));
    if (others.length) tools.append(Object.assign(button('本楼的去处 · '+others.length,known),{id:'knownRooms'}));
    target.append(heading('楼内路线'),tools);
    for(const {action,name,way,legs,alternatives} of shortcuts) {
      const shortcut=row(ways[way]+'到'+name,legs+' 段 → 1 段',
        ()=>run(()=>trial(action,'近路预览')),{shortcut:action.to});
      shortcut.firstChild.prepend(node('b','近路'));
      target.append(shortcut);
      if (alternatives.length) {
        const options=node('details',null,'alternative');
        options.append(node('summary','改用其他梯型'));
        for(const alt of alternatives) options.append(row(alt.label.split(' · ').at(-1),name,
          ()=>run(()=>trial(alt.action,'近路预览')),{via:alt.action.access}));
        target.append(options);
      }
    }
    if (blockedDoors.length) {
      target.append(line('这些门位被挡住了。可以先试着挪开家具。','meta'));
      for(const door of blockedDoors) {
        const part=space.parts.find(p=>p.id===door.id);
        const label=ways[door.side].slice(1)+'侧 · '+door.name+(door.destination?'挡住了去'+door.destination+'的近路':'');
        target.append(row(label,'试着挪开',()=>ui.rearrange(part,door),{blockedDoor:door.side}));
      }
    }
  };
}

// 店内界面从当期菜单取选项。可编辑值永远交服务端核算，展示端不推断底牌或考题答案。
export function lifeCounter(section,v) {
  const {s,s2,s3,c,node,line,heading,button,group,name,amount,actions,entries,details,record,reach,send}=v;
  const {housing,schools,casino,needs,facilities}=s3;
  const body=node('div',null,'counter');
  const add=(...parts)=>body.append(...parts);
  const list=entries(section);
  const groups=(items,key)=>Array.from(new Set(items.map(x=>x.op[key]))).map(id=>[id,items.filter(x=>x.op[key]===id)]);
  const note=text=>line(text,'meta');
  if(section==='estate') {
    add(note('到住宅看房议价，谈妥后去公证所过户、按揭或领钥匙。在报社和招工处可为已入住的住宅招租。'));
    const slots=c?.room?.slots??[];
    const plan=node('div',null,'slot-plan');
    let selected;
    if(slots.length) {
      const info=line('选择格位，再安装或移动家具。多格家具从选中的格位开始。','meta');
      for(const slot of slots) {
        const item=c.furniture.find(f=>f.slots.some(p=>p.index===slot.index));
        const b=button(String(slot.index),()=>{
          selected=slot.index;
          for(const el of plan.children) el.setAttribute('aria-pressed',String(el===b));
          for(const el of body.querySelectorAll('[name=slot]')) el.value=String(selected);
          info.textContent='第 '+selected+' 位 · '+(slot.at.y?'夹层':'门厅')+' · '+(item?.name??'空位')+
            '　('+slot.at.x+', '+slot.at.z+')';
        },{slot:slot.index});
        b.classList.toggle('occupied',!!item);
        b.title=b.ariaLabel='第 '+slot.index+' 位 · '+(item?.name??'空位');
        plan.append(b);
      }
      add(heading('布置住宅'),plan,info);
    }
    for(const home of Object.values(housing?.homes??{})) {
      const doc=details(name(home.id)+' · '+(home.tenure==='buy'?'私产':'租住'),true);
      doc.append(line((home.key?'已领钥匙':'待领钥匙')+'　房况 '+home.condition+'%　已付 '+amount(home.paid)),
        note((home.until?'租约至第 '+home.until:'下次税期第 '+home.nextTax)+' 段'+(home.heated?' · 供暖中':'')+(home.lit?' · 留灯中':'')));
      if(home.tenant) doc.append(line('租客 '+home.tenant.name+' · 可收 '+amount(home.proceeds)));
      if(home.ad) doc.append(note('招租中 · 周租 '+amount(home.ad.rent)));
      for(const [mod,index] of Object.entries(home.slots)) doc.append(note('第 '+index+' 位　'+name(mod)));
      record(doc,'寄存',home.storage);
      record(doc,'住客',home.guests);
      add(doc);
    }
    for(const [id,bid] of Object.entries(housing?.offers??{}))
      add(line(name(id)+' · '+(bid.tenure==='rent'?'求租':'求购')+' '+amount(bid.quote)+' · '+(bid.accepted?'已谈妥':'可还价')));
    record(body,'失窃记录',housing?.breakIns);
    record(body,'公证寄存',housing?.escrow);
    for(const [id,items] of groups(list,'home')) {
      const page=details(id?name(id):'公证保管',true);
      const sets=[['租售与起居',items.filter(x=>!x.op.mod&&!x.op.item)],['装修与拆移',items.filter(x=>x.op.mod)],['寄存与取回',items.filter(x=>x.op.item)]];
      for(const [label,rows] of sets) if(rows.length) {
        const fold=details(label,label!=='寄存与取回');
        actions(fold,rows);page.append(fold);
      }
      add(page);
    }
    reach(body,['notary','press','jobboard'],'住宅与经办处',true);
  } else if(section==='school') {
    add(note('到校报名、听课和练习。修满课时后按题面作答，野外课需出城采录。'));
    const exams={written:'书面',oral:'口试',practical:'实操',practice:'实操',field:'野外'};
    for(const [id,p] of Object.entries(schools?.records??{})) {
      const meter=node('progress');meter.max=p.of;meter.value=p.attended;
      meter.setAttribute('aria-label',name(id)+' 已修课时');
      add(heading(name(id)+' · '+(p.pass?'合格':exams[p.exam]??p.exam)),meter,
        note(p.attended+' / '+p.of+' 课　实操 '+p.practice+'　应试 '+p.attempts+' 次'+
          (p.terms?'　驻厂 '+p.terms+' 季':'')+(p.field?'　已采录 '+name(p.field.region):'')));
    }
    record(body,'执照与证书',[...new Set([...(s.pc.licenses??[]),...(schools?.certificates??[])])]);
    record(body,'研习所得',schools?.unlocks);
    for(const [id,items] of groups(list,'course')) {
      const exam=items.some(x=>x.op.action==='exam');
      const course=details(name(id),exam||!!schools?.records[id]);
      if(items[0].detail) course.append(line(items[0].detail,exam?'exam-question':'meta'));
      actions(course,items.map(x=>({...x,label:x.label.split(' · ').slice(1).join(' · ')||x.label,detail:null})));
      add(course);
    }
    reach(body,['university','school','academy','library'],'学校与阅览室');
  } else if(section==='casino') {
    add(line('筹码 '+(casino?.chips??0)+'　胜 '+(casino?.wins??0)+'　负 '+(casino?.losses??0)+'　查获 '+(casino?.strikes??0)));
    if(casino?.distress) add(line('赌局亏空 '+amount(casino.distress.loss)+'，到公证所查信贷条款。','warn'));
    const tables=casino?.tables??[];
    const local=new Set(c?.addresses?.map(x=>x.id));
    const directory=new Map((v.catalog.games??[]).map(g=>[g.id,g]));
    const games=new Set([...tables.map(b=>b.game),...list.filter(x=>x.op.game).map(x=>x.op.game),
      ...Array.from(directory.values()).filter(g=>local.has(g.venue)).map(g=>g.id)]);
    actions(body,list.filter(x=>!x.op.game));
    for(const id of games) {
      const rows=list.filter(x=>x.op.game===id);
      const g=directory.get(id);
      const page=details(g?.name??name(id),rows.length>0||tables.some(t=>t.game===id));
      if(g) {
        page.append(note('限注 '+amount(g.minBet)+' 到 '+amount(g.maxBet)+'　庄家优势 '+Number((100*g.houseEdge).toFixed(2))+'%'));
        if(c?.building!==g.venue && local.has(g.venue)) page.append(button('前往'+name(g.venue),
          ()=>send({op:'move',to:g.venue},'前往'+name(g.venue)),{venue:g.venue}));
        if(c?.building===g.venue&&g.kind==='voyage'&&!rows.length) page.append(note('本轮没有开放的航次。'));
      }
      if(rows[0]?.detail) page.append(note(rows[0].detail));
      for(const b of tables.filter(t=>t.game===id)) {
        const felt=node('div',null,'felt');
        felt.append(note('本局 '+amount(b.zhan)+'　'+(b.due?'第 '+b.due+' 段结案':'进行中')));
        if(b.kind==='voyage') {
          const ship=s2.transport?.voyages?.find(x=>x.id===b.target);
          felt.append(line((ship?.name??name(b.target))+' · '+(b.point?'归航':'沉没')+' ×'+b.odds.toFixed(3)));
        } else if(b.kind==='lottery') felt.append(line('票号 '+b.target));
        else {
          const card=n=>b.kind==='cards21'?['♠','♥','♣','♦'][Math.floor(n/13)]+['A',2,3,4,5,6,7,8,9,10,'J','Q','K'][n%13]:
            b.kind==='hanafuda'?(Math.floor(n/4)+1)+'月·'+(n%4+1):b.kind==='liar_dice'?'⚀⚁⚂⚃⚄⚅'[n-1]:String(n);
          for(const [label,hand] of [['桌面',b.table],['手中',b.hand]]) if(hand?.length) {
            const cards=node('div',null,'hand');
            for(const [i,n] of hand.entries()) {
              const play=hand===b.hand&&rows.find(x=>x.op.action==='play'&&x.op.index===i+1);
              cards.append(play?button(card(n),()=>send(play.op,play.label),{card:i+1}):node('span',card(n)));
            }
            felt.append(note(label),cards);
          }
          const point=({archery:'风偏',dice:'立点',heat_ticket:'压力线',race:'坡段'})[b.kind];
          if(point) felt.append(note(point+' '+b.point+'　热度 '+b.heat));
          if(b.call) felt.append(note('已叫 '+b.call+' 个 '+b.face+' 点'));
          if(['race','arena','archery'].includes(b.kind)) felt.append(line('我方 '+b.score+' ∶ '+b.opponent+' 对方'));
        }
        page.append(felt);
      }
      const wagers=rows.filter(x=>x.op.voyage);
      for(const voyage of new Set(wagers.map(x=>x.op.voyage))) {
        const ship=s2.transport?.voyages?.find(x=>x.id===voyage);
        const slips=wagers.filter(x=>x.op.voyage===voyage);
        if(!ship||!g) {actions(page,slips);continue;}
        const ticket=node('article',null,'voyage');
        ticket.append(heading(ship.name),note(ship.mission+' · 第 '+ship.depart+' 段封盘 · 第 '+ship.due+' 段结算'));
        const risk=node('div',null,'odds-track');
        risk.style.setProperty('--return',100*(1-ship.risk)+'%');
        ticket.append(risk,note('归航 '+(100*(1-ship.risk)).toFixed(1)+'%　沉没 '+(100*ship.risk).toFixed(1)+'%'));
        for(const slip of slips) {
          const safe=slip.op.side==='returned';
          const odds=(1-g.houseEdge)/Math.max(.01,safe?1-ship.risk:ship.risk);
          const label=(safe?'押归航':'押沉没')+' × '+odds.toFixed(3);
          actions(ticket,[{...slip,label,detail:null}]);
          const input=ticket.lastElementChild.querySelector('input[name=stake]');
          if(!input) continue;
          const receipt=note('');
          const quote=()=>{
            const stake=Number(input.value);
            receipt.textContent=!Number.isSafeInteger(stake)||stake<g.minBet||stake>g.maxBet?'请输入限注内的整数厘数':
              '押中约得 '+amount(Math.floor(stake*odds))+'（含本金） · 押错损失 '+amount(stake);
          };
          quote();input.addEventListener('input',quote);ticket.append(receipt);
        }
        page.append(ticket);
      }
      actions(page,rows.filter(x=>!x.op.voyage).map(x=>({...x,detail:null})));
      add(page);
    }
    for(const b of [...casino?.history??[]].reverse()) add(note(name(b.game)+' · '+b.detail+'　净额 '+amount(b.net)));
    reach(body,['casino','arena','notary'],'赌桌与公证所');
  } else if(section==='life') {
    const hunger=s.pc.hunger;
    add(line('今日 '+hunger.mealsToday+' / 3 盏　欠餐 '+hunger.debt+'　疲劳 '+(needs?.fatigue??0)),
      note('餐壶 '+amount(s.pack.jug.stored)+' / '+amount(s.pack.jug.capacity)+'　舒适 '+(needs?.comfort??0)+'　风味 '+(needs?.flavor??0)));
    actions(body,list.filter(x=>x.op.op!=='work'));
    for(const [id,j] of Object.entries(s3.employment??{})) add(heading(name(id)),
      note('第 '+(j.rank+1)+' 阶　经验 '+j.xp+'　累计 '+amount(j.earned)+'　事故 '+j.accidents));
    const shifts=list.filter(x=>x.op.op==='work');
    if(shifts.length) {add(heading('接班'));actions(body,shifts);}
    reach(body,['inn','tavern','jobboard','canteen','food'],'食宿与招工');
  } else if(section==='money') {
    add(line('封盏 '+amount(s.pack.zhan)+'　欠缴 '+amount(s3.arrears??0)),note('1 盏 = 100 厘。异地兑付请查看汇票签发地与到期日。'));
    record(body,'地方币',s.pack.coins);
    for(const b of s.assets.bills??[]) add(line(b.id+' · '+name(b.issuer)+' → '+name(b.payableAt)+'　'+amount(b.zhan)));
    for(const d of s.assets.debts??[]) add(line(name(d.creditor)+' · '+amount(d.zhan)+'　到期 '+d.due,'warn'));
    for(const t of s.assets.contracts??[]) add(line(t.summary+(t.due?' · 到期 '+t.due:'')));
    actions(body,list);
    const ledger=details('收支簿');
    for(const row of [...s3.ledger??[]].reverse()) ledger.append(note('第 '+row.tick+' 段 · '+row.why+'　'+amount(row.li)));
    if(ledger.children.length>1) add(ledger);
    reach(body,['notary','bank'],'公证与兑换');
  } else {
    const here=c?.doors.find(x=>x.id===s.where.building);
    if(here) add(heading(here.name));
    for(const lot of facilities?.lots??[]) add(note(name(lot.relic)+' · 底价 '+amount(lot.reserve)+' · 第 '+lot.closes+' 段封标'+
      (lot.known?(lot.fake?' · 赝品':' · 真品')+(lot.deadly?' · 致命':''):'')));
    record(body,'诊疗与义肢',s2.orgs?.implants);
    record(body,'浸染',s2.orgs?.stain);
    record(body,'案件',facilities?.cases);
    record(body,'已知线索',facilities?.clues);
    for(const [key,rows] of groups(list,'op')) {
      const desk=details(({venue:'当面办理',surgery:'义肢与手术',report:'取报告',read_book:'藏书',buy:'购入',sell:'卖出'})[key]??name(key),true);
      actions(desk,rows);add(desk);
    }
    reach(body,[],'百业门牌');
  }
  return body;
}
