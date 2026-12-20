const $=selector=>document.querySelector(selector);
const signed=value=>value===0?'持平':value>0?'+'+value:'−'+Math.abs(value);
const labels={outpost:'设立前哨',keep:'维持原状',expand:'动用储备',save:'停用货梯',trade:'签贸易协议'};
const stage={wild:'半桥永夜',outpost:'前哨轮值',waiting:'住户已交接',district:'旧街常住'};
const shortcuts=new Map([
  ['开会',null],['东桥计划',null],['仓库',null],['查看仓库',null],
  ['设立前哨','outpost'],['撤回前哨','keep'],['迁回食堂','keep'],['维持原状','keep'],
  ['扩张','expand'],['动用储备','expand'],['停用货梯','save'],['签贸易协议','trade'],
]);

// 日志只选择方案。勘察结果、可否签字、收支和次晨余量都取自本次快照的规则试算。
export function council({act,modal,node,option,errors,notice,schedule,propose}) {
  let game;
  function paint(view) {
    game=view;
    if (!view.forecast.council) return;
    const link=option('东桥计划',()=>open(),$('#routes'));
    link.id='council';
    link.setAttribute('aria-haspopup','dialog');
  }

  function open(selected) {
    const book=game.forecast.council;
    if (!book) return notice('回食堂或东桥内街，和住户商量东桥计划。');
    const {east}=game.scene;
    const moved=east==='waiting'||east==='district';
    const hall=book.lodging==='hall';
    const {last,reserve,plan,checks,options}=book;
    const current={...labels,keep:moved||hall?'迁回食堂':east==='outpost'?'撤回前哨':labels.keep};
    modal('明天，桥上会出太阳');
    const sheet=node('section','');
    sheet.id='councilSheet';
    sheet.dataset.east=east;
    const intro=node('div','',sheet);
    intro.className='eastView';
    const town=node('div','',intro);
    node('small','灰港　／　'+(hall?'登记厅宿舍':stage[east])+(book.delegated?' · 后勤组代管':''),town);
    const summary={
      wild:'“今夜，这几张桌子还得拼成床。”',
      outpost:'“蓝棚下有人接班了。谁愿意搬过去？”',
      waiting:'“钥匙交了。明早六点，来看第一缕光。”',
      district:'“你看，桥工的影子朝西了。”',
    };
    node('blockquote',hall?'“终于能留张桌子吃夜宵了。”':summary[east],town);
    const sketch=document.createElementNS('http://www.w3.org/2000/svg','svg');
    const drawing=document.createElementNS(sketch.namespaceURI,'use');
    drawing.setAttribute('href','#arches');
    sketch.setAttribute('aria-hidden','true');
    sketch.append(drawing);
    intro.append(sketch);

    const balance=node('div','',sheet);
    balance.className='eastBalance';
    node('strong','仓库 '+reserve+' 份魂',balance);
    node('span',moved?'近桥停猎 · '+labels[plan]:hall?'近桥开猎 · 后间住了四人':'近桥开猎 · 食堂兼作临时宿舍',balance);
    if (last) {
      const info=node('p','第 '+last.day+' 日实收 '+(last.near+last.outer+last.trade)+' 份，支出 '+last.paid+
        ' 份。近桥 '+last.near+' 份中含小队交回的 '+last.squad+' 份。'+
        (last.auto?'后勤组停梯，改走坡道。':last.shortfall?'货梯停运，缺 '+last.shortfall+' 份。':''),sheet);
      info.className='eastLast';
    }
    const body=node('div','',sheet);
    body.className='eastChoices';
    const list=node('nav','',body);
    list.setAttribute('aria-label','东桥安置方案');
    const detail=node('section','',body);
    detail.id='orderDetail';
    detail.setAttribute('aria-live','polite');
    for (const order of Object.keys(labels)) {
      if (order==='outpost' && (east!=='wild'||hall)) continue;
      const button=option('',()=>preview(order),list);
      button.id='order-'+order;
      node('span',current[order],button);
      const value=order==='outpost'?checks.filter(row=>row.done).length+' / '+checks.length:signed(options[order].budget.net);
      node('b',value,button);
    }

    function preview(order) {
      for (const button of list.children) button.setAttribute('aria-pressed',String(button.id==='order-'+order));
      detail.replaceChildren();
      const {budget,next,reason}=options[order];
      const {net,near,trade,outer,meals,facilities}=budget;
      const headline=order==='outpost'?'勘察东桥':order==='keep'?current.keep:moved?'调整供给':'安置到旧街';
      node('h3',headline,detail);
      if (order==='outpost') {
        const marks=node('ul','',detail);
        for (const row of checks) {
          const li=node('li','',marks);
          li.dataset.done=row.done;
          node('small',row.done?'已查':'待查',li);
          node('span',row.task,li);
        }
        node('p','可用木架 '+book.stock.frame+' 套，睡袋 '+book.stock.rolls+' 个。'+book.households+
          ' 名桥工愿意搬家。搭棚轮值仍是永夜，交接时仓库须备齐一人一餐。',detail);
      } else {
        const terms={
          keep:hall?'桥工交回钥匙。收起四个睡袋和木架，食堂重新兼作临时宿舍。':
            moved?'住户与早餐摊迁回。旧街、拱洞和屋内重归永夜。':'居民仍在食堂铺床。近桥继续交班，旧街仍在永夜里。',
          expand:'保留货梯，仓库按日补缺。按目前库存能补 '+Math.floor(reserve/-net)+' 整天。',
          save:'停梯省下 60 份。搬运工得另谋出路，货物改走坡道。',
          trade:'邻城每天增运 70 份，换取长期通行权。货梯照常开。',
        };
        const note=order!=='keep'&&!moved?'交接即停猎，次晨旧街天亮，早餐摊随迁。':'';
        node('p',terms[order]+note,detail);
        const ledger=node('dl','',detail);
        const row=(title,value)=>{
          node('dt',title,ledger);
          node('dd',value,ledger);
        };
        row('外线 '+outer+(near?' ＋ 近桥 '+near:trade?' ＋ 商运 '+trade:''),'+'+(outer+near+trade));
        row('三餐 '+meals+' ＋ 设施 '+facilities,'−'+(meals+facilities));
        row('日均结余',signed(net));
        row('预计明早仓库',next.closing+' 份');
        if (next.auto) node('small','明早后勤组会改为停梯，保住三餐和灯火。',detail).className='eastWarn';
        if (!near && next.squad) node('small','含停猎前已交的 '+next.squad+' 份。',detail);
        if (next.shortfall) node('small','还缺 '+next.shortfall+' 份，货梯将停运。',detail).className='eastWarn';
      }
      const confirm=node('div','',detail);
      confirm.className='eastConfirm';
      const messages={
        survey_required:'查清四处再回来。',outpost_required:hall?'先迁回食堂，腾出木架。':'请先设立前哨。',unchanged:'当前安排',
      };
      if (reason) node('small',messages[reason]??errors[reason]??'暂时无法签字。',confirm);
      const sign=option('确认'+current[order],()=>{
        $('#modal').close();
        act({type:'settlement',order});
      },confirm);
      sign.id='signOrder';
      sign.className='gold';
      sign.disabled=!!reason;
    }
    const preferred=hall?'keep':east==='wild'?'outpost':east==='outpost'?'expand':plan;
    preview(selected && list.querySelector('#order-'+selected)?selected:preferred);
    const foot=node('footer','',sheet);
    node('small','一百人共用仓库，随身壶另算。',foot);
    option(book.delegated?'班表与收回':'轮班与移交',roster,foot).id='roster';
    if (game.scene.here.id==='kitchen') option('查看日程',schedule,foot);
    else node('small','回食堂可结算一日。',foot);
  }

  function roster() {
    const book=game.forecast.council;
    if (!book) return notice('排班表留在食堂和东桥内街。');
    const {shift,delegated,handover,options,plan}=book;
    const {on,off,next,route,departure,lift,caravan,passage}=shift;
    const places={bridge:'东桥内街',street:game.scene.east==='outpost'?'旧街前哨':'东桥旧街',
      kitchen:'灰港食堂',room:'旧街住屋',hall:'登记厅宿舍'};
    modal('轮班与移交');
    const sheet=node('section','');
    sheet.id='rosterSheet';
    const time=node('div','',sheet);
    time.className='changeAt';
    node('span',game.scene.clock+'　当班',time);
    node('span',next+'　换班',time);
    const duty=node('div','',sheet);
    duty.className='watch';
    for (const [crew,label] of [[on,'值守'],[off,'轮休']]) {
      const card=node('section','',duty);
      node('strong',crew.name,card);
      node('small','两人'+label,card);
      node('div',places[crew.at],card);
    }
    const roads=node('dl','',sheet);
    function entry(name,description) {
      node('dt',name,roads);
      node('dd',description,roads);
    }
    entry('首班',departure+' 出城，'+(shift.firstRoute==='near'?'走近桥去拱洞。':'过营火走外线。'));
    if (route!==shift.firstRoute) entry('后班',route==='near'?'恢复近桥巡回。':'近桥停猎，改走外线。');
    entry('货运',lift==='open'?'桥头货梯照常开。':(lift==='idle'?'停梯节流。':'仓库欠费，货梯停了。')+'货物走坡道。');
    entry('邻城',caravan?'商队每日运来 70 份魂，持长期通行权。':
      passage?'商运已停，长期通行权仍在。':'尚未签贸易协议。');
    const bill=options[plan].next;
    const scene=node('section','',sheet);
    scene.className='care';
    node('strong',delegated?'后勤组代管中':'排班表在你手里',scene);
    const warning=bill.auto?'明早自动停梯。':bill.shortfall?'明早货梯还缺 '+bill.shortfall+' 份。':'';
    node('p','仓库现有 '+book.reserve+' 份，预计明早余 '+bill.closing+' 份。'+warning,scene);
    node('p',delegated?'收回后保持现有安排。此后若仓库不足，按实际缺口记账。':
      '交给后勤组后，仓库不足时会停梯保住三餐和灯火。后勤组不会替你搬家或签贸易协议。随时能收回。',scene);
    if (handover) node('p',errors[handover]??'暂时无法交接。',scene).className='eastWarn';
    const foot=node('footer','',sheet);
    option('返回东桥计划',()=>open(),foot);
    const button=option(delegated?'收回排班表':'交给后勤组代管',async()=>{
      $('#modal').close();
      const view=await act({type:'delegate',on:!delegated});
      if (view?.result?.ok) notice(delegated?'已收回排班表，供给照旧。':'已把排班表交给了后勤组。');
    },foot);
    button.id='delegate';
    button.className='gold';
    button.disabled=!!handover;
  }

  function housing(text,offer) {
    modal('腾出登记厅的后间');
    const {reason,beds,stock,action,reserve}=offer;
    const sheet=node('section','');
    sheet.id='lodgingSheet';
    const at=game.scene.here.id;
    sheet.dataset.at=at;
    node('small','东桥内街　／　安置提议',sheet);
    node('blockquote',text,sheet);
    const body=node('div','',sheet);
    body.className='roomPlan';
    if (beds) body.append(planOfRoom(game.scene.layout,beds));
    const summary=node('div','',body);
    node('h3',reason?'尚未交接':'四个床位都能走到',summary);
    node('p','提议安置 '+action.people+' 人。四名桥工愿意一起搬。',summary);
    node('p','可用木架 '+stock.frame+' 套，睡袋 '+stock.rolls+' 个。仓库余 '+reserve+' 份。',summary);
    if (reason) node('p',errors[reason]??'这间房暂时不能入住。',summary).className='eastWarn';
    else node('p','编号 1 到 4 是新铺位。原来的家具都在，两扇门之间留了过道。',summary);
    const foot=node('footer','',sheet);
    if (reason==='visit_hall' && (at==='kitchen'||at==='bridge')) {
      node('small','看房不签字，不扣魂。',foot);
      const to=at==='kitchen'?'bridge':'hall';
      const go=option(to==='hall'?'进登记厅查验':'去东桥内街',async()=>{
        $('#modal').close();
        const view=await act({type:'travel',to});
        if (view?.result?.ok && view.scene.here.id===to) await propose(text);
      },foot);
      go.id='visitHall';
      go.className='gold';
    } else {
      node('small','近桥继续开猎，日均结余 +20 份。',foot);
      const sign=option('确认改成宿舍',()=>{
        $('#modal').close();
        act(action);
      },foot);
      sign.id='houseAction';
      sign.className='gold';
      sign.disabled=!!reason;
    }
  }
  function command(line) {
    if (['班表','查看班表','轮班与移交','移交','收回排班表'].includes(line)) {roster();return true;}
    if (!shortcuts.has(line)) return false;
    open(shortcuts.get(line));
    return true;
  }
  return {paint,open,command,housing,roster};
}

// 北在上，房间每格十个单位。斜放家具按真实中心与旋角绘制。
function planOfRoom(layout,beds) {
  const ns='http://www.w3.org/2000/svg';
  const svg=document.createElementNS(ns,'svg');
  svg.setAttribute('role','img');
  svg.setAttribute('aria-label','四个铺位的俯视图，南北两扇门和家具交互面都可通行');
  svg.setAttribute('viewBox','-2 -2 94 74');
  const draw=(tag,attrs)=>{
    const shape=document.createElementNS(ns,tag);
    for (const [key,value] of Object.entries(attrs)) shape.setAttribute(key,value);
    svg.append(shape);
    return shape;
  };
  for (let x=10;x<90;x+=10) draw('path',{d:'M'+x+' 0v70',opacity:.12});
  for (let y=10;y<70;y+=10) draw('path',{d:'M0 '+y+'h90',opacity:.12});
  draw('path',{d:'M40 0H0V70H40M50 0H90V70H50','stroke-width':1});
  for (const item of layout.items) {
    const x=(item.x+item.width/2)*10, y=(item.y+item.depth/2)*10;
    const w=item.bodyWidth*10-1,h=item.bodyDepth*10-1;
    draw('rect',{x:x-w/2,y:y-h/2,width:w,height:h,transform:'rotate('+item.angle+' '+x+' '+y+')',class:'planWood'});
  }
  for (const [i,bed] of beds.entries()) {
    const vertical=bed.facing==='west'||bed.facing==='east';
    const x=bed.x*10+1,y=bed.y*10+1,w=vertical?8:18,h=vertical?18:8;
    draw('rect',{x,y,width:w,height:h,'data-bed':i});
    draw('path',{d:vertical?'M'+x+' '+(y+4)+'h8':'M'+(x+4)+' '+y+'v8'});
    draw('text',{x:x+w/2+(vertical?0:2),y:y+h/2+(vertical?2:0),'text-anchor':'middle',
      'dominant-baseline':'central','font-size':6,stroke:'none',fill:'currentColor'}).textContent=i+1;
  }
  return svg;
}
