import { pursuit, visitors, signature, participant, personCode, travelerProfile } from './visitors.js';
import { calendarText, duration, surroundings } from './journey.js';

const tags={field:'远征',people:'同行',faith:'祈愿',town:'聚落',travel:'邮路',story:'线索'};
const groups={field:'携带的能力',people:'在身边的人',faith:'呼唤与回应',town:'住处与储备',travel:'时刻与交接',story:'还没走完的路'};

export function fieldbook(ui) {
  const {node,line,group,row,button,heading,get,choose,modal,notice,preview}=ui;
  let selected='field';
  const open=id=>{
    selected=id;
    const game=get();
    choose(game.statData&&!game.nativeMap?'journal':'world');
  };
  const guests=visitors({...ui,open,interact,chooseAction});
  const signed=p=>signature(get().scene,p);

  function chooseAction(option) {
    const {input,detail,action}=option;
    const label=optionTitle(option);
    if (!input) return preview(action,label);
    const personal=action.id.startsWith('travel/letter/');
    const text=Object.assign(node('textarea'),{rows:3,id:'decisionWords'});
    text.setAttribute('aria-label',input);
    const check=button('查看结果',()=>{
      const words=text.value.trim();
      if (words && (/[<>\p{Cc}\p{Cf}\u2028\u2029]/u.test(words) || words.isWellFormed?.()===false)) return notice('请用一行普通文字记录。');
      preview(words?{...action,words}:action,personal?'寄出前确认':label);
    },{},'primary');
    if(personal) {
      const note=node('div',null,'pair letter-note');
      const count=node('small','0 字');
      text.oninput=()=>{count.textContent=text.value.length+' 字';};
      note.append(node('small','写一行话，留空可请对方报平安。'),count);
      return modal('给留守者的信',line(label,'gold'),line(detail),note,text,group(check));
    }
    modal(label,line(detail),line(input+'（可选，确认后记在这次行动里）','meta'),text,group(check));
  }

  function interact(person) {
    const text=Object.assign(node('textarea'),{rows:3,id:'bondMoment'});
    const value=Object.assign(node('input'),{type:'number',step:1,min:-person.score,max:100-person.score,value:'1',id:'bondDelta'});
    if(person.score===100)value.value='0';
    const label=node('label','好感变化','field-label');label.append(value);
    const result=line('','gold');
    const update=()=>{result.textContent='好感 '+person.score+' → '+(person.score+Number(value.value));};
    value.oninput=update;update();
    const check=button('查看这次互动',()=>{
      const words=text.value.trim();
      if (!words || /[<>\p{Cc}\p{Cf}]/u.test(words)) return notice('请用一行文字记录刚刚的互动。');
      if (!value.value || !value.checkValidity()) return notice('变化后要在 0 到 100 之间，填写整数。');
      preview({type:'bond',id:person.id,delta:Number(value.value),moment:person.moment,words},'和'+signed(person)+'结缘');
    },{},'primary');
    text.setAttribute('aria-label','相处记录');
    modal(signed(person),line('这段经历只记在你和对方之间。达到 40 可以寻找结缘地，达到 80 可以在休息时回想。','meta'),
      line('记下你们之间发生的事'),text,label,result,group(check));
  }

  // 同一间屋、另一层楼、异地乘车都由当前分支给出下一步。这里不把它当作街道地址另行寻路。
  function guidance(target,guide,data,address) {
    const {label,step}=guide;
    if(!step) return target.append(line(label,'meta guide-note'));
    const next=row(label,step.label,()=>preview(step.action,step.label,address),data);
    next.classList.add('person-guide');
    target.append(next);
  }
  function profile(target,person) {
    const status=person.distress?'惊恐求助':person.leader?'负责援护':person.duty||(person.guide?'留守':person.place);
    const card=row(signed(person),status,()=>guests.inspect(person),{person:person.id});
    if(person.distress) card.lastChild.classList.add('warn');
    card.firstChild.prepend(node('b',person.role));
    target.append(card);
    if(person.guide) guidance(target,person.guide,{findPerson:person.id},'stay:'+person.id);
  }
  function people(target,scene) {
    target.append(group(button('旅人资料',()=>travelerProfile(ui))));
    if (scene.space.deck) {
      const invite=button('导入或新建来客',()=>guests.edit(),{},'primary');
      invite.id='newGuest';
      target.append(group(invite));
    }
    for(const person of scene.party) profile(target,person);
    if(scene.targets.length) {
      target.append(heading('当面互动'));
      for(const p of scene.targets)
        target.append(row('和'+signed(p)+'结缘','好感 '+p.score,()=>interact(p),{bond:p.id}));
    }
    if (scene.bonds.length) target.append(heading('一起经历过的事'));
    for(const b of scene.bonds) {
      target.append(line(signed(b)+'　好感 '+b.score,'gold'));
      if(b.skills.includes(40) && b.guide) guidance(target,b.guide,{returnBond:b.id},'bond:'+b.id);
      const notes=ledger('相处记录 · '+b.history.length+' 次');
      notes.dataset.bondHistory=b.id;
      for(const memory of b.history) {
        const item=node('article',null,'bond-note');
        item.append(line('第 '+memory.number+' 次　'+memory.name+'　'+memory.before+' → '+memory.after,'gold'),
          line(memory.where+' · '+memory.when,'meta'),line(memory.words,'speech'));
        for(const n of memory.unlocked) item.append(line('初次解锁 · '+(n===40?'记住结缘地':'休整时回想往事'),'meta'));
        notes.append(item);
      }
      target.append(notes);
    }
  }
  function optionTitle(option) {
    const {scene}=get(),who=participant(scene,option.action.id);
    if(!who) return option.label;
    const name=signature(scene,who);
    return name===who.name||option.label.includes(name)?option.label:option.label+' · '+personCode(scene,who.id);
  }
  function actions(target,options) {
    for(const option of options) {
      const control=button('',()=>chooseAction(option),{decision:option.action.id},'decision');
      control.append(node('span',optionTitle(option)),node('small',option.detail));
      target.append(control);
    }
  }
  function ledger(title,expanded=false) {
    const block=node('details',null,'order');
    block.open=expanded;
    block.append(node('summary',title));
    return block;
  }
  function station(target,panel) {
    const {scene}=get(),{desk}=scene;
    if(!desk) {
      for(const text of panel.lines) target.append(line(text));
      if(!panel.lines.length) target.append(line('到有光的聚落街面查看收支。想建营地，先照亮野地，确认退路。','meta'));
      return actions(target,panel.options);
    }
    const here=desk.rosters.find(r=>r.at===scene.here.id);
    const remaining=panel.options.slice();
    const take=(pattern)=>remaining.filter(o=>pattern.test(o.action.id));
    const orders=take(/^town\/duty\//);
    const shipments=take(/^town\/(supply|cancel)\//);
    const sleeping=take(/^town\/sleep/);
    const shifts=take(/^town\/(post|settle|manage|relieve|replace|withdraw|remove)/);
    const town=remaining.filter(o=>!orders.includes(o) && !sleeping.includes(o) && !shifts.includes(o) && !shipments.includes(o));
    const summary=node('div',null,'warehouse');
    summary.append(node('span','仓库 '+desk.stock+' 份魂'),node('small','每天口粮 '+desk.need+' 份'));
    target.append(summary);
    const show=(holder,sheet)=>{
      const item=node('div',null,'watch-sheet');
      item.dataset.station=sheet.at;
      const head=node('div',null,'pair');
      head.append(node('strong',sheet.place),node('small',sheet.light?'营灯亮着':'营灯已灭',sheet.light?'gold':'warn'));
      item.append(head);
      const a=sheet.active;
      if(a) {
        item.append(line(a.worker+' · '+a.label,'watch-title'));
        const strip=node('div',null,'watch-hours');
        strip.setAttribute('role','meter');
        strip.setAttribute('aria-label','本班已完成的工作');
        strip.setAttribute('aria-valuemin','0');
        strip.setAttribute('aria-valuemax',String(a.total));
        strip.setAttribute('aria-valuenow',String(a.progress));
        for(let i=0;i<a.total;i++)strip.append(node('i',null,i<a.progress?'done':''));
        item.append(strip,line(a.progress+' / '+a.total+' 段工作 · '+a.until+' 交班，剩 '+a.left+' 段','meta'));
      } else item.append(line(sheet.team.length?'等人到岗再开班。':'值守人已迁回。','meta'));
      if(sheet.team.length) {
        const team=node('ul',null,'watch-crew');
        for(const p of sheet.team) {
          const name=node('li');
          name.append(node('span',p.name),node('small',p.status+(p.tired?' · 疲惫':''),p.tired?'warn':''));
          team.append(name);
        }
        item.append(team,line('下一班　'+sheet.plan,'meta'));
      }
      if(sheet.pot) item.append(line('值守赠魂　'+sheet.pot+' 份，优先用于送光和营灯。','gold'));
      if(sheet===here && orders.length) {
        const assign=ledger('安排下一班');
        actions(assign,orders);item.append(assign);
      }
      if(sheet.record.length || sheet.changes.length) {
        const notes=ledger('交班记录');
        for(const change of sheet.changes) notes.append(line(change,'meta'));
        for(const r of sheet.record) notes.append(line(r.label,'record-name'),line(r.detail,r.success?'meta':'warn'));
        item.append(notes);
      }
      for(const route of scene.routes.filter(r=>r.id===sheet.at && r.step))
        item.append(row('前往值守处 · '+route.label,route.step.label,
          ()=>preview(route.step.action,route.step.label,route.address),{toStation:sheet.at}));
      holder.append(item);
    };
    if(here) show(target,here);
    if(scene.shelter) {
      actions(target,shifts.filter(o=>!o.action.id.includes('withdraw') && !o.action.id.includes('remove')));
      actions(target,sleeping);
    }
    for(const r of desk.rosters) {
      if(r===here) continue;
      const sheet=ledger(r.place+' · '+(r.active?r.active.worker+'当班':'值守簿'),!here && desk.rosters.length===1);
      show(sheet,r);target.append(sheet);
    }
    const {start,end,required,pay}=desk.day;
    const work=ledger('街面出工 · 待交 '+desk.pending+' 份魂');
    work.append(line('当地 '+start+':00 到 '+end+':00 在岗满 '+required+' 段，商队下个清晨为每人交 '+pay+' 份魂。赶路和调班另算。','meta'));
    for(const p of desk.workers) {
      const pair=node('div',null,'pair worker');
      pair.append(node('span',p.label),node('small',p.duty+'　'+p.segments+' / '+required,p.segments===required?'gold':''));
      work.append(pair);
    }
    target.append(work);
    const account=ledger('仓库收支与值守安排',!here && !desk.rosters.length);
    for (const text of panel.lines) account.append(line(text,'meta'));
    target.append(account);
    if(desk.shipments.length || shipments.length) {
      const book=ledger('跨区调拨 · 公共仓库',desk.shipments.some(v=>v.pending));
      book.append(line('装车时从本区付货款和运费，到站交给对方的仓库。同一天到的货先入仓，再结当地的账。','meta'));
      for(const slip of desk.shipments) {
        const item=node('article',null,'ticket-stub');
        item.dataset.shipment=slip.id;
        item.append(line(slip.label,'gold'),line('每班 '+slip.amount+' 份，已经入仓 '+slip.received+' 份。'+slip.note));
        slip.loads.forEach((text,i)=>{
          const load=line(text,'meta');load.dataset.load=slip.loadIds[i];item.append(load);
        });
        if(slip.cancel) actions(item,shipments.filter(o=>o.action.id==='town/cancel/'+slip.id));
        book.append(item);
      }
      actions(book,shipments.filter(o=>o.action.id.startsWith('town/supply/')));
      target.append(book);
    }
    actions(target,town);
    actions(target,shifts.filter(o=>o.action.id.includes('withdraw') || o.action.id.includes('remove')));
  }
  function prayers(target,panel) {
    const {scene}=get();
    const {pending,history}=scene.calls;
    const responses=panel.options.filter(o=>!/^faith\/(?:pray|rite|chant|closer|distance)\//.test(o.action.id));
    for(const c of pending) {
      const call=node('div',null,'watch-request');
      call.dataset.petition=c.id;
      call.append(line(c.left===null?'掌心的呼唤':'掌心的呼唤 · 还剩 '+c.left+' 段','gold'),line(c.voice,'speech'));
      actions(call,responses.filter(o=>o.action.id.endsWith('/'+c.id)));
      target.append(call);
    }
    if(history.length) {
      const notes=ledger('祈告记录');
      for(const past of history) {
        notes.append(line(past.voice,'speech'));
        if(past.answer) notes.append(line('你说，“'+past.answer+'”'));
        notes.append(line(past.mark,'meta'));
      }
      target.append(notes);
    }
    for(const text of panel.lines) if(!pending.some(c=>text.includes(c.voice))) target.append(line(text));
    for (const p of panel.options.filter(o=>o.action.id.startsWith('faith/pray/'))) {
      const code=p.action.id.split('/').at(-1);
      const list=ledger(p.label);
      actions(list,panel.options.filter(o=>!responses.includes(o) && o.action.id.endsWith('/'+code)));
      target.append(list);
    }
  }
  function seaBook(target,options) {
    const {sea,charts,space,trouble,here}=get().scene;
    if(!sea || !sea.declined && !sea.files.length && !sea.unopened.length) return actions(target,options);
    target.append(heading('远海 · 船队档案'));
    if(sea.warning) target.append(line(sea.warning,'meta sea-warning'));
    if(sea.declined) target.append(line(sea.declinedAt+' · 谢绝远航。'+
      (sea.files.length?'已经看过的资料仍可查阅，已出发的船仍能带回航报。':'其余旅程照常。'),'meta'));
    const guide=(sheet,id)=>{
      for(const route of charts.filter(r=>r.file===id && r.guide)) {
        const {guide:g}=route;
        guidance(sheet,g,{seaRoute:route.id},'chart:'+route.id);
        if(g.here && route.id.includes('-trail-') && trouble && !trouble.traced && here.lit && space.deck?.id==='entry')
          sheet.append(group(button('勘查这段路',()=>preview({type:'trace'},'勘查路况'))));
      }
    };
    for(const file of sea.files) {
      const sheet=node('details',null,'order sea-file');
      sheet.open=!file.report && (!sea.declined || file.next.length>0);
      sheet.dataset.sea=file.id;
      sheet.append(node('summary',file.title),line('原件 · '+file.source,'meta'));
      const parts=[file.logs+' / 2 份日志',file.sampled?'已取比尺':'缺比尺',file.compared?'已校核':'待校核',file.report?'已收航报':''];
      sheet.append(line(parts.filter(Boolean).join('　'),'gold'));
      const notes=node('details',null,'sea-notes');
      notes.append(node('summary','查看原件与拓片'));
      for(const text of file.notes) notes.append(line(text));
      sheet.append(notes);
      for(const text of file.next) sheet.append(line(text,'meta'));
      guide(sheet,file.id);
      actions(sheet,options.filter(o=>o.action.id.split('/')[3]===file.id));
      target.append(sheet);
    }
    for(const f of sea.unopened) guide(target,f.id);
    actions(target,options.filter(o=>o.action.id==='story/archive' || o.action.id.startsWith('story/sea/open/')));
    actions(target,options.filter(o=>o.action.id==='story/stay'));
  }
  function casebook(target,panel) {
    const {current,history}=get().scene.journal;
    const labels=['调查','送出','签收','交回'];
    if(current) {
      const stage=['search','send','deliver','return'].indexOf(current.stage);
      const sheet=node('section',null,'casebook');
      sheet.dataset.investigation=current.id;
      sheet.append(line(current.title,'gold'),line(current.origin+' · '+current.site+' → '+current.target,'meta'));
      const steps=node('ol',null,'milestones');
      labels.forEach((label,i)=>{
        const item=node('li',label);
        if(i<stage) item.dataset.done='yes';
        if(i===stage) item.setAttribute('aria-current','step');
        steps.append(item);
      });
      sheet.append(steps);
      const g=current.guide,scene=get().scene;
      if(g) {
        const entry=scene.roomRoutes.find(r=>r.id===scene.here.id+'#entry' && !r.here);
        const recorded=scene.routes.filter(r=>r.id===g.waypoint && r.step);
        const exits=scene.exits.filter(r=>r.id===g.waypoint);
        if(entry?.step) sheet.append(row('先回入口',entry.step.label,
          ()=>preview(entry.step.action,entry.step.label,entry.id),{trail:entry.id}));
        else if(recorded.length) for(const route of recorded)
          sheet.append(row(g.label+' · '+route.label,route.step.label,
            ()=>preview(route.step.action,route.step.label,route.address),{trail:route.address}));
        else if(exits.length) for(const exit of exits) sheet.append(row(g.label,'下一段 · '+exit.name,
          ()=>preview(exit.action,exit.name),{trail:exit.id,exit:exit.exit}));
        else if(g.port && scene.space.deck?.id==='entry') sheet.append(group(button(g.label,()=>open('travel'))));
        if(g.site && stage===1 && g.site!==scene.here.id) {
          for(const again of scene.routes.filter(r=>r.id===g.site && r.step))
            sheet.append(row('回现场补证 · '+again.label,again.step.label,
              ()=>preview(again.step.action,again.step.label,again.address),{revisit:g.site}));
        }
        if(g.at && g.searching && scene.here.lit && scene.space.deck?.id==='entry') {
          if(scene.trouble && !scene.trouble.traced) sheet.append(group(button('勘查路况',()=>preview({type:'trace'},'勘查路况'))));
          const look=scene.panels.find(p=>p.id==='field')?.options.filter(o=>o.action.id.startsWith('field/record/'));
          if(look?.length) actions(sheet,look);
        }
      }
      if(current.entries.length) {
        const proof=node('details',null,'order');
        proof.open=stage<=1;
        proof.append(node('summary','已核对 · '+current.entries.length+' 条'));
        for(const e of current.entries) proof.append(line(e,'meta'));
        sheet.append(proof);
      }
      if(stage<=1) {
        const ways=node('details',null,'order');
        ways.open=stage===0;
        ways.append(node('summary',stage?'还可以怎样补证':'任选一种调查方式'));
        for(const route of current.steps) {
          const done=route.count>=route.minimum;
          ways.append(line(route.title+' · '+(done?'已核对':'还需 '+(route.minimum-route.count)+' 项'),done?'gold':''),
            line(route.note,'meta'),line(route.needs.map(n=>(n.done?'✓ ':'')+n.name).join('　'),'meta'));
        }
        sheet.append(ways);
      }
      target.append(sheet);
    }
    for(const text of panel.lines) target.append(line(text));
    const other=panel.options.filter(o=>/^story\/(start|resume)\//.test(o.action.id));
    const voyage=panel.options.filter(o=>/^story\/(archive$|stay$|sea\/)/.test(o.action.id));
    actions(target,panel.options.filter(o=>!other.includes(o) && !voyage.includes(o)));
    seaBook(target,voyage);
    if(other.length) {
      if(current) target.append(heading('其他记录'));
      actions(target,other);
    }
    if(history.length) {
      target.append(heading('已交接的记录'));
      for(const v of history) {
        const past=node('details',null,'order');
        past.dataset.investigation=v.id;
        past.append(node('summary',v.title+' · '+v.place),line(v.route,'gold'),
          line(v.method+' · '+v.result),line(v.end));
        for(const item of v.entries) past.append(line(item,'meta'));
        past.append(line(['接下','送出','签收','交回'].map((a,i)=>v.dates[i]+a).join(' · '),'meta'));
        target.append(past);
      }
    }
    if(!current && !history.length && !other.length) target.append(line('到本区出发地，在亮处听听当地人的消息。','meta'));
  }
  function writers(target,letters) {
    const addresses=new Map();
    for(const option of letters) {
      const who=option.action.id.split('/')[3];
      if(!addresses.has(who)) addresses.set(who,[]);
      addresses.get(who).push(option);
    }
    const {items}=get();
    target.append(heading('写给留守者'),line('信交给本人。回邮和退件到寄信的柜台领取。','meta'));
    for(const [who,options] of addresses) {
      const list=node('div',null,'letter-writer');
      list.dataset.recipient=who;
      const attachments=group();
      for(const option of options) {
        const code=option.action.id.split('/')[4];
        if(!code) {actions(list,[option]);continue;}
        const item=items.find(i=>i.id===code);
        const send=button('随信寄'+item.name+' · 照明 '+item.shine+' 段',()=>chooseAction(option),{decision:option.action.id});
        send.setAttribute('aria-label',optionTitle(option));
        attachments.append(send);
      }
      if(attachments.childElementCount) list.append(attachments);
      target.append(list);
    }
  }
  function mailing(m,key,leg='') {
    const item=ledger(m.label);
    item.classList.add('envelope');
    item.dataset[key]=m.id;
    const title=item.querySelector('summary');
    if(!m.taken || !m.clock) title.append(node('span',m.status+leg,m.waiting?'warn':'mail-stage'));
    if(m.clock) title.append(node('small',m.clock));
    if(m.waiting && m.hint) title.append(node('small',m.hint,'warn'));
    item.append(line(m.where),line(m.sent+' 寄出','meta'));
    return item;
  }
  function envelope(m) {
    const leg=m.phase==='walk'?' · 已走 '+m.passed+' / '+m.steps+' 段':
      m.phase==='back'?' · 距当地柜台 '+m.passed+' 段':'';
    const item=mailing(m,'mail',leg);
    item.dataset.phase=m.phase;
    item.append(line('往返邮费 '+m.fee+' 份魂','meta'));
    if(m.returned) {
      item.dataset.returned=m.reason;
      item.querySelector('summary').append(node('small',m.reason==='blocked'?'退件 · 通路受阻':'退件 · 未见本人','warn'));
    }
    if(m.guide && (!m.guide.here || m.waiting || !get().scene.here.lit)) {
      if(m.waiting || m.ready) item.open=true;
      guidance(item,m.guide,{mailRoute:m.id},'mail:'+m.id);
    }
    if(m.item) item.append(line('随信寄出 '+m.item+' 一份'+(m.cargo?' · '+m.cargo:''),'gold'));
    if(m.taken) item.append(line(m.returned?'原件退回 · 投递记录':'回邮 · 收信地时间','meta'),line(m.detail,'speech'));
    item.append(line('寄信底稿','meta'),line(m.words||'请对方报平安。','letter-copy'));
    if(m.steps) {
      const route=node('ol',null,'letter-trail');
      route.setAttribute('aria-label','当地投递路线');
      m.trail.forEach((stop,i)=>{
        const step=node('li',stop);
        if(i===m.passed && ['walk','seal','back'].includes(m.phase)) step.setAttribute('aria-current','step');
        route.append(step);
      });
      item.append(line('从当地柜台到收信处 · '+m.steps+' 段','meta'),route);
    }
    return item;
  }
  function freight(target,records,options) {
    if(!records.length) return;
    const receive=new Map(options.map(o=>[o.action.id.split('/')[2],o]));
    target.append(heading('寄件与托运 · '+records.length+' 件'));
    for(const m of records) {
      const item=mailing(m,'freight'),sign=receive.get(m.id);
      item.dataset.kind=m.kind;
      item.append(line(({record:'调查专信',letter:'普通信件',parcel:'随货附言'})[m.kind]+' · 运费 '+m.fee+' 份魂','meta'));
      if(m.words) item.append(line('寄件附言','meta'),line(m.words,'letter-copy'));
      if(sign) {
        item.open=true;
        actions(item,[sign]);
      } else if(m.receipt) item.append(line(m.receipt));
      else if(m.guide) guidance(item,m.guide,{freightRoute:m.id},'freight:'+m.id);
      target.append(item);
    }
  }
  function crossing(target,panel,road) {
    const path=node('div',null,'route-progress');
    path.setAttribute('role','meter');
    path.setAttribute('aria-label','离出发地的段数');
    path.setAttribute('aria-valuemin','0');
    path.setAttribute('aria-valuemax',String(road.total));
    path.setAttribute('aria-valuenow',String(road.passed));
    for(let i=0;i<=road.total;i++) path.append(node('i',null,i===road.passed?'now':i<road.passed?'past':''));
    target.append(path);
    for(const text of panel.lines) target.append(line(text));
    for(const person of get().scene.party.filter(p=>p.here && p.joined && p.alive)) profile(target,person);
    const urgent=panel.options.filter(o=>/\/(?:comfort|rescue)\//.test(o.action.id));
    if(urgent.length) {
      target.append(heading('途中互助'),line('照看彼此时也会走一段。选好方向，再确认。','meta'));
      actions(target,urgent);
    }
    actions(target,panel.options.filter(o=>!urgent.includes(o)));
  }
  function postal(target,panel,scene) {
    const by=kind=>panel.options.filter(o=>o.action.id.startsWith('travel/'+kind+'/'));
    const collect=by('collect'),letters=by('letter');
    if(collect.length) actions(target,collect);
    if(scene.road) crossing(target,panel,scene.road);
    else {
      for(const text of panel.lines) target.append(line(text));
      if(scene.counter && !scene.counter.here) guidance(target,scene.counter,{toCounter:'local'},'counter:local');
      const dispatch=[...by('post'),...by('ship')],departures=by('depart');
      for(const option of departures) {
        const id=option.action.id.split('/')[2];
        const list=ledger(option.label+' · 寄送或出发');
        actions(list,[option,...dispatch.filter(o=>o.action.id.split('/')[2]===id)]);
        target.append(list);
      }
      if(letters.length) writers(target,letters);
      else if(departures.length && !scene.here.lit) target.append(line('照亮柜台后就能寄信和取件。','meta'));
      else if(departures.length && !scene.mailbox.length)
        target.append(line('去了别的地区，还能给留在这里的人写信。对方住在室内时，可以随信寄去照明物品。','meta'));
    }
    freight(target,scene.freight,by('receive'));
    const pending=scene.mailbox.filter(m=>!m.taken);
    const past=scene.mailbox.filter(m=>m.taken);
    if(pending.length) {
      target.append(heading('私信去向 · '+pending.length+' 封'));
      for(const m of pending) target.append(envelope(m));
    }
    if(past.length) {
      const returned=past.filter(m=>m.returned).length;
      target.append(heading('已领回邮 · '+past.length+' 封'+(returned?'，其中 '+returned+' 封退件':'')));
      for(const m of past) target.append(envelope(m));
    }
    if(scene.tickets.length) {
      const book=ledger('车船票根 · '+scene.tickets.length+' 程');
      for(const t of scene.tickets) {
        const slip=node('article',null,'ticket-stub');
        slip.dataset.ticket=t.number;
        if(t.report) slip.dataset.report=t.report;
        slip.append(line('第 '+t.number+' 程 · '+t.label,'gold'),
          line(t.start+' 出发，'+t.end+' '+t.result+'。'),
          line('实际走了 '+t.ticks+' 段'+(t.turns?'，改向 '+t.turns+' 次':'')+'。票价 '+t.fare+' 份魂，三餐 '+t.meals+' 份。','meta'));
        if(t.crew.length) slip.append(line('出发时同行　'+t.crew.join('、'),'meta'));
        if(t.report) slip.append(line('本程采用了航报 · '+t.report.slice(-4),'gold'));
        if(t.steps.length) {
          const legs=ledger('逐段记录 · '+t.steps.length+' 段');
          const log=node('ol',null,'travel-log');
          t.steps.forEach((text,i)=>{
            const entry=node('li');
            entry.append(node('small','第 '+(i+1)+' 段'),line(text));log.append(entry);
          });
          legs.append(log);slip.append(legs);
        }
        book.append(slip);
      }
      target.append(book);
    }
  }
  function conditions(target,scene) {
    const {state}=get(),{source,boundary,kept}=surroundings(scene);
    target.append(line(scene.area+' · '+scene.space.name+' · '+scene.space.level,'gold'),
      line(calendarText(scene.calendar)+'\n当地'+(state.localDay>0?'第 '+state.localDay+' 日':'前一日')+' '+state.clock+
        ' · 已过 '+state.ticks+' 段\n'+source+' · '+boundary+' · '+kept+'\n天气 · '+scene.weather.text,'meta'));
    const wild=scene.wilderness;
    if(wild) {
      target.append(line('插灯范围 · '+wild.scope,'meta'));
      if(wild.action) target.append(group(button('在此插灯',()=>preview(wild.action,'在此插灯'),{op:'plant'})));
    }
    if(state.hp && scene.trouble?.foe?.phase!=='active') target.append(group(
      button(state.on?'熄灯 · 收起提灯':'点灯 · 举起提灯',()=>preview({type:'lamp'},'随身提灯'))));
  }
  function showPanel(target,panel) {
    const {scene}=get();
    target.append(heading(groups[panel.id]));
    if(panel.id==='story') return casebook(target,panel);
    if(panel.id==='town') return station(target,panel);
    if(panel.id==='faith') return prayers(target,panel);
    if(panel.id==='people') people(target,scene);
    if(panel.id==='travel') return postal(target,panel,scene);
    if(panel.id==='field') conditions(target,scene);
    for(const text of panel.lines) target.append(line(text));
    if(panel.id==='field') for(const lost of scene.remains) {
      if(!lost.guide || panel.options.some(o=>o.action.id==='field/recover/'+lost.id)) continue;
      guidance(target,lost.guide,{dropRoute:lost.id},'drop:'+lost.id);
    }
    actions(target,panel.options);
    if(!panel.options.length && !panel.lines.length) target.append(line({
      town:'到有光的聚落街面查看收支。想建营地，先照亮野地，确认退路。',
      story:'到本区出发地听听送信人带来的消息。',
    }[panel.id]??'现在这里没有新的消息。','meta'));
  }
  function render(target) {
    const {panels}=get().scene;
    const current=panels.find(p=>p.id===selected)??panels[0];
    if (!current) return;
    if (panels.length>1) {
      const index=node('div',null,'field-index');
      for(const p of panels) {
        const item=button(tags[p.id],()=>open(p.id),{chapter:p.id});
        item.setAttribute('aria-pressed',String(current===p));
        index.append(item);
      }
      target.append(index);
    }
    showPanel(target,current);
  }
  function quick(target) {
    const {state,scene}=get();
    const by=id=>scene.panels.find(p=>p.id===id);
    if (!state.hp) return showPanel(target,by('field'));
    if(state.mood==='hunted') target.append(pursuit(node,line,state.rescue,'herd',state.private));
    if(scene.trouble?.foe?.phase==='active') {
      const f=scene.trouble.foe;
      if(f.odd) target.append(line(f.odd.tell));
      return actions(target,by('field').options);
    }
    const urgent=by('people')?.options.filter(o=>/^people\/(rescue|comfort)\//.test(o.action.id));
    if (urgent?.length) actions(target,urgent);
    const reclaim=by('field')?.options.filter(o=>o.action.id.startsWith('field/recover/'));
    if(reclaim?.length) actions(target,reclaim);
    if(by('field')?.options.some(o=>o.action.id==='field/empty')) {
      const relief=by('town')?.options.filter(o=>o.action.id==='town/relief');
      const shift=scene.supply?.shift;
      target.append(line('下半小时就要用餐，还差 '+(scene.dayCost-state.jug)+' 份魂。','warn'));
      if(relief?.length) actions(target,relief);
      if(shift && state.mood!=='hunted')
        target.append(group(button('预支工钱 · '+shift.name,()=>preview({type:'shift',id:shift.id},shift.name))));
      if(!relief?.length && !shift) target.append(line('可以先找回残魂、交付委托，或点灯查看能否领应急餐。','meta'));
      target.append(group(button('查看断粮时的选择',()=>open('field'),{rations:'short'})));
    }
    if(by('faith') && scene.calls.pending.length) {
      const urgent=scene.calls.pending.map(c=>c.left).filter(t=>t!==null);
      const until=urgent.length?' · 还有 '+Math.min(...urgent)+' 段':'';
      target.append(group(button('听见有人向你祈祷'+until,()=>open('faith'),{calls:scene.calls.pending.length},'primary')));
    }
    if(scene.road) {
      target.append(heading(groups.travel));
      crossing(target,by('travel'),scene.road);
      const ready=scene.mailbox.filter(m=>m.ready).length+scene.freight.filter(m=>m.ready).length;
      if(ready) target.append(group(button('各地柜台有 '+ready+' 件待领',()=>open('travel'),{mailReady:ready})));
      return;
    }
    const collect=by('travel')?.options.filter(o=>/^travel\/(collect|receive)\//.test(o.action.id));
    if(collect?.length) {
      const count=collect.length+(collect.every(o=>o.action.id.startsWith('travel/collect/'))?' 封回邮':' 件邮件');
      target.append(group(button('柜台有 '+count+'可领',()=>open('travel'),{mailReady:collect.length})));
    }
    const stuck=scene.mailbox.filter(m=>m.waiting);
    if(stuck.length) target.append(group(button(stuck.length+' 封回邮受阻 · 查看来路',()=>open('travel'),{mailBlocked:stuck.length})));
    const current=scene.journal.current;
    const reports=by('story')?.options.filter(o=>o.action.id.startsWith('story/sea/read/'));
    if(reports?.length) target.append(group(button('柜台有 '+reports.length+' 份航报可领',()=>open('story'),{seaReady:reports.length})));
    if(current && by('story')?.options.some(o=>/^story\/(present|finish|send)\//.test(o.action.id)))
      target.append(group(button('交接 · '+current.title,()=>open('story'),{journal:current.stage})));
    if(scene.shelter) target.append(group(button('查看'+scene.shelter.name,()=>open('town'))));
  }
  // 离线查找直接引用手册里的动作与逐段指路。每次打开都取当前一版现场。
  function search(initial='') {
    const {scene,state}=get();
    const input=Object.assign(node('input'),{type:'search',id:'actionQuery',value:initial});
    input.setAttribute('aria-label','查找人物、行动或路线');
    const list=node('div',null,'action-results'),count=line('','meta');
    count.setAttribute('role','status');
    const choices=[];
    const add=(label,note,click,tags='')=>choices.push({label,note,click,words:(label+' '+note+' '+tags).normalize('NFKC').toLowerCase()});
    add('旅人资料','头像、对话立绘和四向精灵',()=>travelerProfile(ui),'我的角色');
    add('现场见闻',calendarText(scene.calendar)+' · '+scene.weather.text,()=>{
      const info=node('section');conditions(info,scene);modal('现场见闻',info);
    },'时刻 日期 季节 天气 晨昏 永夜 光照 聚落 保留');
    const wild=scene.wilderness;
    if(wild?.action) add('在此插灯',wild.name+' · 重访保留整片野地',()=>preview(wild.action,'在此插灯'),'定路');
    if(state.hp && scene.trouble?.foe?.phase!=='active')
      add(state.on?'熄灯':'点灯','提灯 · 只管照明',()=>preview({type:'lamp'},'随身提灯'),state.on?'收起提灯':'举起提灯');
    for(const r of scene.routes) if(r.step) add('去'+r.label,r.step.label,
      ()=>preview(r.step.action,r.label,r.address),'旧址 指路 街道 门址');
    for(const e of scene.exits) if(!scene.routes.some(r=>r.exit===e.exit || !r.exit && r.id===e.id))
      add('前往'+e.name,duration(e.ticks),()=>preview(e.action,'前往'+e.name),'出口');
    for(const r of [...scene.roomRoutes,...scene.deposits]) if(r.step)
      add('去'+r.name+(r.part?' · '+r.part:''),r.step.label,()=>preview(r.step.action,r.name,r.id),r.part?'寄存 取回':'房间 楼梯');
    for(const c of scene.space.connections)
      add(c.verb+'到'+c.name,'现场通路',()=>preview({type:'walk',to:c.to},c.verb+'到'+c.name),'走路');
    for(const p of scene.space.parts) {
      const closed=p.id==='chest' && !p.open;
      if(!closed) add('细看'+p.name,p.location,()=>preview({type:'study',id:p.id},'细看'+p.name),'调查 查看');
      if(p.id==='chest') add((closed?'打开':'合上')+p.name,p.location,()=>preview({type:'lid',open:closed},p.name));
    }
    for(const p of scene.party) add(signed(p),p.role+' · '+(p.duty||p.place),()=>guests.inspect(p),'本人见闻 人物');
    for(const p of scene.targets) add('和'+signed(p)+'结缘','好感 '+p.score,()=>interact(p),'互动');
    for(const panel of scene.panels) for(const o of panel.options) {
      const id=o.action.id,aliases=/\/comfort\//.test(id)?'救援 安抚 陪伴 互助':
        /\/rescue\//.test(id)?'互助 救援 求救 借灯':id.startsWith('travel/collect/')?'退件 回邮':'';
      add(optionTitle(o),tags[panel.id]+' · '+o.detail,()=>chooseAction(o),aliases);
    }
    for(const [kind,entries] of Object.entries({stay:scene.party,bond:scene.bonds,mail:scene.mailbox,
      freight:scene.freight,chart:scene.charts,drop:scene.remains})) for(const item of entries) {
      const g=item.guide;
      if(!g?.step) continue;
      const who=['stay','bond'].includes(kind)?signed(item):item.label??'远航记录';
      add(who+' · '+g.label,g.step.label,()=>preview(g.step.action,g.step.label,kind+':'+item.id),'指路');
    }
    function fill() {
      const words=input.value.normalize('NFKC').toLowerCase().trim();
      // 常用请求只收窄候选。含糊的同名或同门不自动选中，否定和转述也不会提交。
      const cue=words.replace(/[。！!，,]+$/u,'').replace(/^(?:麻烦|请|帮我|我想要?|我要|我打算|带我|帮我找|请帮我|我|先|现在|就在这里|在这[里儿]|在此)+/u,'');
      const lamp=/^(?:插(?:上|下|好|稳)?(?:一盏|这盏|个)?灯|把(?:这盏)?灯插(?:在这里|入|下|上|稳))$/.test(cue)?'插灯':
        /^(?:点(?:亮|起)?(?:一盏|手中|手里的)?(?:提|手提)?灯|举起提灯)$/.test(cue)?'点灯':'';
      const name=cue.replace(/^(?:回到|带路去|去|前往|走到|找回?|看看|查看|回)(?=.)/u,'').replace(/(?:怎么走|在哪里|在哪儿)[?？]?$/u,'');
      const query=(lamp || (choices.some(c=>c.words.includes(name))?name:words)).split(/\s+/);
      const matches=choices.filter(c=>query.every(word=>c.words.includes(word)));
      count.textContent=matches.length?'找到 '+matches.length+' 项。先看详情，确认后才行动。':'换个关键词，或先到有光的地方看看。';
      list.replaceChildren(...matches.map(c=>row(c.label,c.note,c.click)));
    }
    input.oninput=fill;
    input.onkeydown=e=>{
      if(e.key==='ArrowDown' && !e.isComposing) {e.preventDefault();list.firstElementChild?.focus();}
    };
    fill();modal('查找旅程中的行动',line('按姓名、地名或想做的事查找，例如「插灯」。','meta'),input,count,list);input.focus();input.select();
  }
  return {open,render,quick,inspect:guests.inspect,search};
}

import {cityTravel,openingPanel,tacticalBoard} from './journey.js';
import {lifeCounter} from './rooms.js';
import {dialogueArt,artOf} from './characters/catalog.js';
import {depthChapters,depthMenu,depthKey,depthAction,depthPanel} from './depth-panels.js';
import {mapPortrait} from './visitors.js';

// 页签固定可达；领域菜单只决定此刻能提交哪些事务。扩展包的新动作仍能在“全部行动”里办理。
const chapters={
  city:['街道与门牌','city move'],people:['人物与同行','social talk give leave join'],
  life:['食宿与工作','work eat rest fill_jug blood_feed'],estate:['房产与布置','home buy_home rent_home sell_home rent renovate'],
  school:['学堂与执照','study exam'],casino:['赌桌与航运','gamble chips bet_big'],
  services:['百业与商店','venue service surgery report read_book buy sell'],money:['公证与汇兑','sign repay bill exchange'],
  travel:['班次与邮路','ticket post insure voyage'],guild:['组织与委托','guild'],news:['报纸与城况','press advertise crisis rescue'],
  frontier:['聚落与开拓','camp frontier outpost handover plant unplant explore annex'],
  pack:['随身与伤势','use_item strengthen collect_box'],combat:['战术与火器','fight combat attack heavy shoot fire reload unload dry equip guard stance swap protect step aim raise shade light throw_lamp call feed drag bandage metal ring stop_train scare mask follow sit flee detour retreat scout claim'],
  magic:['黑暗魔法','cast'],relic:['遗物与鉴定','use_relic relic_bind appraise appraise_relic salvage_relic'],
  faith:['神祇与调查','pray divine respond convert second_faith investigate'],
  ...Object.fromEntries(Object.entries(depthChapters).map(([key,label])=>[key,[label,'']])),all:['全部行动','']
};
const vocabulary={
  city:'城内',wild:'城外',settlement:'小聚落',interior:'室内',road:'途中',sea:'海上',none:'无',yes:'是',no:'否',
  bright:'明亮',dim:'微光',dark:'黑暗',pitch:'漆黑',steady:'平稳',shaken:'动摇',danger:'危险',breaking:'濒临崩溃',nightmare:'梦魇',
  north:'北',south:'南',east:'东',west:'西',normal:'正常',safe:'稳妥',rush:'赶工',front:'正面',back:'背面',
  skim:'略读',read:'精读',edit:'改写',attack:'攻击',oil:'灯油',zhan:'封盏',neutral:'平静',smile:'微笑',laugh:'大笑',
  worry:'担忧',anger:'愤怒',fear:'惊惧',sad:'悲伤',pain:'痛苦',cut:'割伤',pierce:'贯穿伤',tear:'撕裂',fracture:'骨折',
  bruise:'挫伤',burn:'灼伤',frost:'冻伤',drown:'呛水',blind:'眼伤',left_arm:'左臂',right_arm:'右臂',head:'头部',
  torso:'躯干',left_leg:'左腿',right_leg:'右腿',meals:'每日三餐',blood_or_meals:'鲜血或进食',soul_charge:'上弦',
  slot:'起始格',amount:'金额（厘）',stake:'押金（厘）',cheat:'手法',chips:'支付方式',number:'号码',currency:'币种',n:'数量',
  aim:'风偏修正',terms:'学期数',face:'点数',count:'数量',index:'第几张',tier:'规模',technique:'起手',origin:'析出格',
  ticks:'段数',target:'目标',item:'物品',mode:'方式',deity:'尊名',text:'内容',words:'原话',pace:'工速',side:'方向',
  template:'业态',to:'目的地',recipient:'收件人',address:'地址',beneficiary:'受益人',remains:'残魂',days:'天数',nights:'夜数',
  street:'街道',door:'门牌',room:'房间',name:'名称',x:'横向',y:'高度',z:'纵向',floor:'楼层',due:'到期段',share:'分账',medical:'医疗',
  minutes:'分钟',rep:'声望',rank:'位阶',reward:'报酬',part:'部位',kind:'类别',stage:'阶段',site:'地点',tick:'时段',order:'委托',
  hp:'生命',fee:'报酬',status:'状态',summary:'摘要',title:'标题',sent:'已寄出',received:'已签收',returned:'已归返',lost:'沉没',
  arrived:'已到达',reserved:'已预订',sailing:'在航',open:'开放',aboard:'候乘或在途',refund:'退票',risk:'风险',accepted:'已录用',
  station:'车站',dock:'船埠',tram:'电车',lift:'升降井',cable:'缆道',shop_arms:'枪匠',shop_lamps:'灯铺',shop_food:'食物',
  shop_herbs:'草药',shop_tailor:'裁缝',sanatorium:'静养院',casino:'赌场',arena:'竞技',school:'教务',jobboard:'招工',
  canteen:'食堂',notary:'公证',hospital:'医院',bath:'浴场',theater:'剧院',onsen:'温泉',blackmarket:'黑市',prosthetics:'义肢',
  press:'报社',bank:'兑换',post:'邮局',appraisal:'鉴定',library:'图书馆',detective:'侦探',darkroom:'暗室',temple:'教堂',
  salon:'沙龙',workshop:'工坊',inn:'旅馆',tavern:'酒馆',counter:'反击',brace:'抵住',buy:'购入',rent:'租住',
  meal:'餐馆',amputation:'截肢',infection:'感染',poison:'中毒',rot:'腐坏',grade:'级别',bleeding:'流血',treated:'已处理',
  train:'列车',cell:'战术格',job:'职业',weapon:'武器',ammo:'弹药',armor:'护甲',service:'服务',course:'课程',
  home:'住宅',property:'地契',mortgage:'按揭',notarize:'公证过户',action:'操作',op:'事项',with:'签约人',
  loan:'借贷',transfer:'转交',credit:'赊账',throat:'喉契',will:'遗嘱',sign:'签约',buy_home:'购房',sell_home:'转卖',
  rent_home:'租房',surgery:'手术',bet_big:'大额赌约',game:'赌桌',voyage:'航次',who:'当事人',org:'组织',
  line:'线路',from:'起点',id:'编号',bet:'下注',record:'档案',effect:'效力',cost:'代价',
  pay:'酬金',office:'事务所',body:'内容',reason:'原因',created:'登记',expires:'到期',progress:'进度'
};
const measures={zhan:'盏',amount:'厘',stake:'厘',minutes:'分钟',nights:'夜',shifts:'班',days:'天'};
const numbers=new Set('slot amount n terms aim face count index cell origin tier ticks x y z floor stake number days nights due share oil medical minutes depth zhan'.split(' '));
const byOp=new Map(Object.entries(chapters).flatMap(([key,[,ops]])=>ops.split(' ').map(op=>[op,key])));
function chapterOf({op}) {
  const chapter=depthKey(op);
  if(chapter) return chapter;
  if(op.op==='city' && ['discover','visit','depart','return','relief'].includes(op.action)) return 'frontier';
  return byOp.get(op.op)??'all';
}
// 去处左侧的小图标按动作种类选。条目文字不变，读屏也只念文字。
const signs={go:'road',depart:'road',cross:'gate',exit:'door',enter:'door',stairs:'rise',stop:'rise',walk:'pin'};
export function sign(icon,{op,label}) {
  const climb=/^[上下]/.exec(label)?.[0];
  const mark=icon(climb?'rise':signs[op.action]??'mark');
  if(climb==='下') mark.classList.add('down');
  return mark;
}
const formatAmount=li=>Number.isFinite(li)?(li/100).toLocaleString('zh-CN',{maximumFractionDigits:2})+' 盏':'—';
export function actionForm(v,entry,text=entry.label) {
  if(entry.depthChapter||depthKey(entry.op)) return depthAction(v,entry);
  const {node,line,button,send,name,s1}=v;
  const {id,label,detail,op,fields={}}=entry;
  const form=node('form',null,'order-form');
  form.dataset.op=op.op;
  if(id) form.dataset.act=id;
  if(op.action) form.dataset.action=op.action;
  const args=[];
  for(const [key,hint] of Object.entries(fields)) {
    if(['__proto__','constructor','prototype','op','confirmed'].includes(key)) continue;
    const choices=Array.isArray(hint);
    const numeric=numbers.has(key)||typeof op[key]==='number'||(choices&&typeof hint[0]==='number');
    const control=node(choices?'select':'input');
    control.name=key;
    const field=node('label',choices?name(key):hint);
    if(choices) {
      if(!hint.length || op.op==='cast' && ['technique','origin'].includes(key)) control.add(new Option(hint.length?'就地起手':'暂无可选项',''));
      for(const value of hint) {
        const method=key==='technique'&&s1.magic?.techniques?.find(x=>x.id===value);
        control.add(new Option(method?.name??name(value),String(value)));
      }
    } else if(numeric) {control.type='number';control.step='any';control.inputMode='decimal';}
    if(op[key]!=null) control.value=String(op[key]);
    args.push({key,numeric,control});
    field.append(control);form.append(field);
  }
  const submit=node('button',text);submit.type='submit';
  if(op.op==='city'&&!args.length&&v.icon) submit.prepend(sign(v.icon,entry));
  form.append(submit);
  if(detail) form.append(line(detail,'meta'));
  form.onsubmit=e=>{
    e.preventDefault();
    if(!form.isConnected) return;
    const result={...op};
    for(const {key,numeric,control} of args) {
      const raw=control.value.trim();
      if(!raw) continue;
      if(numeric && !Number.isFinite(Number(raw))) {control.focus();return;}
      result[key]=numeric?Number(raw):raw;
    }
    if(result.op==='gamble'&&result.stake!=null) result.amount=result.stake;
    delete result.confirmed;
    send(result,label);
  };
  return form;
}

export function nightBook(ui) {
  const {node,line,button,heading,group,row,choose,get,send,confirm,modal}=ui;
  let active='life',query='',person;
  const profile=()=>travelerProfile(ui);
  const profileButton=()=>button('旅人与外观',profile,{profile:'traveler'});
  // 条目左侧是名称，右侧是此刻能办的件数。
  const counted=(label,count,click,data)=>{
    const link=button(label,click,data);
    if(count) link.append(node('small',String(count)));
    return link;
  };
  const open=key=>{active=key;query='';choose('world');};
  function context() {
    const game=get(),s=game.statData,c=game.cityScene,catalog=ui.catalog();
    const s1=game.s1View??game.views?.s1??{},s2=game.s2View??game.views?.s2??{},s3=game.s3View??game.views?.s3??{};
    const menu=depthMenu(game,(game.acts??s._acts??[]).filter(a=>a.op?.op));
    const addresses=new Map(catalog.cities?.find(x=>x.id===c?.cityId)?.addresses?.map(a=>[a.id,a])??[]);
    for(const a of c?.addresses??[]) addresses.set(a.id,{...addresses.get(a.id),...a});
    for(const d of c?.doors??[]) addresses.set(d.id,{...addresses.get(d.id),...d});
    const labels=new Map(Object.entries({...vocabulary,...catalog.names,...s._names}));
    for(const d of catalog.deities??[]) labels.set(d.id,d.name);
    for(const a of [...(catalog.cities??[]).flatMap(x=>x.addresses??[]),...addresses.values(),...c?.map??[],...s2.faith?.names??[],
        ...s.party,...s.present,...s1.combat?.foes??[],...s1.relics??[]]) if(a.name) labels.set(a.id,a.name);
    const name=key=>labels.get(key)??(key==null?'':String(key));
    const details=(title,opened=false)=>{
      const d=node('details',null,'folio');d.open=opened;d.append(node('summary',title));return d;
    };
    function format(data) {
      if(data==null) return '';
      if(Array.isArray(data)) return data.map(format).filter(Boolean).join('、');
      if(typeof data==='boolean') return data?'是':'否';
      if(typeof data!=='object') return name(data);
      // 有名字的条目直接写名字和说明，不再列编号。
      return Object.entries(data).filter(([k,v])=>v!=null&&!(k==='id'&&(data.name??data.title)))
        .map(([k,v])=>['name','title','summary','body'].includes(k)?format(v):name(k)+' '+format(v)).join(' · ');
    }
    function record(parent,title,data) {
      if(data==null || typeof data==='object'&&!Object.keys(data).length) return;
      const d=details(title);
      for(const item of Array.isArray(data)?data:[data]) d.append(line(format(item),'meta'));
      parent.append(d);
    }
    const entries=key=>menu.filter(x=>chapterOf(x)===key);
    // 同一处经办的几件事共用一行抬头，按钮只写事由，相同的说明只写一遍。
    // lead 是外层已经写过的抬头。
    function actions(parent,items,lead) {
      if(!items.length) return;
      const list=node('div',null,'orders');
      const headOf=({label,op,depthChapter})=>depthChapter||depthKey(op)||op.op==='city'?'':label.split(' · ').slice(0,-1).join(' · ');
      for(let i=0;i<items.length;) {
        const head=headOf(items[i]),told=!!lead&&head.startsWith(lead);
        let end=i+1;
        while(head&&end<items.length&&headOf(items[end])===head) end++;
        const desk=items.slice(i,end);i=end;
        if(!head||desk.length<2&&!told) {list.append(actionForm(v,desk[0]));continue;}
        const same=desk.length>1&&desk.every(x=>x.detail&&x.detail===desk[0].detail);
        const box=told?list:node('section',null,'order-group');
        if(!told) box.append(heading(head));
        if(same) box.append(line(desk[0].detail,'meta'));
        for(const x of desk) box.append(actionForm(v,same?{...x,detail:null}:x,x.label.slice(head.length+3)));
        if(!told) list.append(box);
      }
      parent.append(list);
    }
    function reach(parent,kinds,title,homes=false) {
      if(!c) return;
      const rows=Array.from(addresses.values()).filter(a=>!kinds.length||a.facilities?.some(k=>kinds.includes(k))||
        homes&&(a.tenure||a.shellKit==='shellResidence'||a.id.includes('.p.')));
      if(!rows.length) return;
      const list=details(title+' · '+rows.length,rows.length<=6);
      const results=node('div');
      const find=node('input');find.type='search';find.ariaLabel='搜索门牌、街道与服务';
      function paint() {
        results.replaceChildren();
        for(const a of rows) {
          const info=[name(a.district),...a.facilities?.map(name)??[],...a.tenure?.map(name)??[],a.modSlots?a.modSlots+' 格':''].filter(Boolean).join(' · ');
          if(find.value.trim()&&!(a.name+info).includes(find.value.trim())) continue;
          const b=row(a.name,info,()=>send({op:'move',to:a.id},'前往'+a.name),{address:a.id});
          b.disabled=c.building===a.id;
          results.append(b);
        }
        if(!results.childElementCount) results.append(line('本地没有相符的门牌。','meta'));
      }
      if(rows.length>6) {const label=node('label','找门牌或服务');label.append(find);list.append(label);}
      find.oninput=paint;paint();list.append(results);parent.append(list);
    }
    const v={...ui,s,s1,s2,s3,c,game,catalog,menu,profile,amount:formatAmount,format,name,entries,open,details,record,reach,actions};
    return v;
  }

  function pending(parent,v) {
    for(const p of v.s.pending??[]) {
      const card=node('section',null,'ratify'),about=phrase(p.op)[1];
      card.dataset.pending=p.id;
      card.append(line('待确认 · '+p.expires+' 轮内有效','gold'),heading(p.say),
        ...(about&&!p.say.includes(about)?[line(about,'meta')]:[]),
        group(button('确认',()=>confirm(p,true),{accept:p.id},'primary'),button('拒绝',()=>confirm(p,false),{reject:p.id})));
      parent.append(card);
    }
  }
  function crowd({c,s}) {
    const all=new Map();
    for(const p of [...c?.residents??[],...s.present,...s.party]) all.set(p.id,{...all.get(p.id),...p});
    return [...all.values()];
  }
  const roleOf=(p,s)=>s.party.some(a=>a.id===p.id)?'同行':p.role??'来客';
  // 名册用地图上的同一张精灵，和场景里看见的人对得上。
  function figure(p) {
    const art=mapPortrait(node,artOf(p.art)?{...p,guest:false}:p)??node('span',null,'map-portrait');
    art.removeAttribute('role');art.removeAttribute('aria-label');art.setAttribute('aria-hidden','true');
    return art;
  }
  function gathering(parent,v) {
    const strip=node('div',null,'gathering');
    strip.setAttribute('role','group');strip.setAttribute('aria-label','在场的人');
    for(const p of crowd(v)) {
      const b=button('',()=>inspect(p.id),{present:p.id});
      b.title=p.name+' · '+roleOf(p,v.s);
      b.append(figure(p),node('span',p.name));strip.append(b);
    }
    if(strip.childElementCount) parent.append(strip);
  }
  function present(parent,v,one) {
    const {s,name,actions,entries}=v,people=crowd(v);
    for(const p of people) {
      if(one&&one!==p.id) continue;
      const member=s.party.some(a=>a.id===p.id);
      const profile=v.details('',one===p.id),title=profile.firstElementChild;
      profile.classList.add('person');
      title.append(figure(p),node('span',p.name),node('small',roleOf(p,s)));
      const expression=p.expression??'neutral';
      profile.dataset.expression=expression;
      const art=dialogueArt(p.art,expression);
      if(art?.portrait) {
        const img=node('img',null,'speaker-portrait');img.alt=p.name;img.src=art.portrait;
        img.onerror=()=>{img.onerror=null;img.src=dialogueArt(p.art,'neutral').portrait;};profile.append(img);
      }
      profile.append(line([name(p.race),name(expression),p.task,p.mood,p.attitude!=null?'态度 '+p.attitude:''].filter(Boolean).join(' · '),'meta'));
      const who=p.id;
      actions(profile,[{op:{op:'talk',who},label:'交谈',fields:{topic:'话题'}},
        {op:{op:member?'leave':'join',who},label:member?'告别':'邀请同行'},
        {op:{op:'give',who},label:'赠予封盏',fields:{zhan:'金额（盏）'}},
        ...(s.pack.items.length?[{op:{op:'give',who,n:1},label:'赠送物品',
          fields:{item:s.pack.items.map(x=>x.id),n:'数量'}}]:[]),
        ...entries('people').filter(x=>x.op.target===who)]);
      parent.append(profile);
    }
    if(!people.length) parent.append(line('这里没有其他人。','blank'));
  }
  function search(text='') {query=text;active='all';choose('world');document.querySelector('#opSearch')?.focus();}
  function inspect(id) {
    const v=context();
    if(id==='player') return profile();
    if(!v.c && v.s.party.some(p=>p.id===id)) return open('retinue');
    if(v.s1.combat?.foes?.some(f=>f.id===id)) return open('combat');
    person=id;choose('objects');
  }
  function render(parent,tab) {
    const v=context(),{s,s1,c,actions,entries,details,menu}=v;
    if(s.where.zone==='opening') {parent.append(openingPanel(v));return;}
    if(tab==='here') {
      pending(parent,v);
      if(s1.combat?.active) return combatPage(parent,v);
      const offers=['estate','school','casino','services','money','life','guild','travel','faith','news','frontier'];
      const bar=node('div',null,'counter-links');
      for(const key of offers) {
        bar.append(counted(chapters[key][0],entries(key).length,()=>open(key),{section:key}));
      }
      if(c) {
        gathering(parent,v);
        const site=c.doors.find(a=>a.id===s.where.building);
        const use=site?.facilities??[];
        const local=node('div',null,'actions');
        for(const [key,kinds] of Object.entries({school:['school'],casino:['casino','arena'],money:['notary','bank'],news:['press'],travel:['dock','station','tram','post']}))
          if(use.some(k=>kinds.includes(k))) local.append(button(chapters[key][0],()=>open(key),{},'primary'));
        const trade=use.some(k=>['workshop','appraisal','shop_arms','shop_herbs','inn','canteen'].includes(k));
        if(trade) local.append(button('锻造与调剂',()=>open('forge')));
        if(use.some(k=>['arena','tavern','jobboard'].includes(k))) local.append(button('委托与斗坑',()=>open('commissions')));
        if(site?.shellKit==='shellResidence') local.append(button('产业与声名',()=>open('enterprise')));
        if(site?.shellKit==='shellResidence') local.append(button('看房与地契',()=>open('estate'),{},'primary'));
        if(use.length) local.append(button('店内办理',()=>open('services')));
        for(const [part,text] of Object.entries(c.details??{})) parent.append(line(v.name(part)+' · '+text,'meta'));
        if(local.childElementCount) parent.append(local);
        parent.append(cityTravel('city',v,'ways'));
      }
      if(!c) {
        parent.append(group(button('永夜秘境',()=>open('delve'),{section:'delve'}),button('同伴与战术',()=>open('retinue'),{section:'retinue'})));
        actions(parent,entries('frontier'));
      }
      const services=details('生活、信仰与城务');services.append(bar);parent.append(services);
      const self=node('div',null,'counter-links');
      self.append(profileButton(),button('角色与修习',()=>open('character'),{section:'character'}));parent.append(self);
      return;
    }
    if(tab==='objects'&&c) {present(parent,v,person);person=null;return;}
    if(tab==='route'&&c) {parent.append(cityTravel('city',v,'chart'));return;}
    const key=tab==='bag'?'pack':active;
    if(tab==='world') {
      const select=node('select');select.ariaLabel='选择行动面板';select.id='worldChapter';
      for(const [k,[label]] of Object.entries(chapters)) select.add(new Option(label,k,false,k===key));
      select.onchange=()=>open(select.value);
      const rail=node('div',null,'chapter-rail');
      rail.append(select);parent.append(rail);
    }
    if(key==='people') parent.append(group(profileButton(),button('同伴与战术',()=>open('retinue'))));
    if(Object.hasOwn(depthChapters,key)) parent.append(depthPanel(v,key));
    else if(key==='all') {
      const find=node('input');find.id='opSearch';find.type='search';find.ariaLabel='查找现场行动';find.value=query;
      const label=node('label','按动作、人物或地点查找');label.append(find);
      const list=node('div');
      function paint() {
        query=find.value;
        const match=menu.filter(x=>[x.label,x.id,x.detail,v.format(x.op)].join(' ').toLowerCase().includes(query.trim().toLowerCase()));
        list.replaceChildren(line('可选 '+match.length+' 项','meta'));actions(list,match);
      }
      find.oninput=paint;paint();parent.append(label,list);
    } else if(['city','frontier','travel'].includes(key)) parent.append(cityTravel(key,v));
    else if(key==='people') present(parent,v);
    else if(key==='combat') combatPage(parent,v);
    else if(['pack','faith','relic','magic','news','guild'].includes(key)) worldRecords(parent,key,v);
    else parent.append(lifeCounter(key,v));
    if(key==='pack') {
      const self=node('div',null,'counter-links');
      self.append(profileButton());
      for(const [to,label] of [['character','角色与修习'],['retinue','同伴与战术'],['forge','锻造与调剂'],['life','用餐与休息'],['combat','武器与伤势'],['relic','遗物']])
        self.append(button(label,()=>open(to)));
      parent.append(heading('旅人'),self);
    }
  }
  function index(v=context()) {
    const links=node('div',null,'counter-links');
    const ledger=node('div',null,'counter-links depth-links');
    for(const [key,[label]] of Object.entries(chapters)) {
      const count=key==='all'?v.menu.length:Object.hasOwn(depthChapters,key)?
        v.menu.filter(e=>(depthKey(e.op)??e.depthChapter)===key).length:v.entries(key).length;
      (Object.hasOwn(depthChapters,key)?ledger:links).append(counted(label,count,()=>{ui.close();open(key);},{section:key}));
    }
    const own=node('div',null,'counter-links');
    own.append(profileButton(),button('来客、寄送与手记',()=>{ui.close();ui.journal();}));
    modal('旅程总览',heading('旅人与冒险'),ledger,heading('城中事务'),links,heading('随身'),own);
  }
  // 一项变动写成动作名和对象，如「赠予」「奥托·海斯 · 1 盏」。认不出名称的编号不露给旅人。
  function phrase(op) {
    const v=context(),bits=[];
    for(const [key,value] of Object.entries(op)) {
      if(key==='op'||value==null||value===''||typeof value==='object') continue;
      if(typeof value==='number') {
        if(key==='n') {if(value>1) bits.push('×'+value);}
        else if(measures[key]) bits.push(value+' '+measures[key]);
      } else if(typeof value==='boolean') {if(key==='on') bits.push(value?'点亮':'熄灭');}
      else {
        const text=v.name(value);
        if(text!==value||/[^\x00-\x7f]/.test(value)) bits.push(text);
      }
    }
    return [ui.catalog().verbs?.[op.op]??'',bits.join(' · ')];
  }
  return {render,open,inspect,profile,search,index,phrase,pending:parent=>pending(parent,context())};
}

function combatPage(parent,v) {
  const {node,line,heading,name,actions,entries,record,button,open,s,s1}=v;
  parent.append(tacticalBoard(v));
  // 指定格子的走位、引铃和抛灯在棋盘上点格子选，不再逐格列一遍。
  actions(parent,entries('combat').filter(x=>!s1.combat?.active||x.op.cell==null));
  const arms=s1.arms??{};
  parent.append(heading('武器 · '+name(arms.weapon)),line('枪声会引来追兵。受潮和磨损会增加哑火风险，装填前核对弹种。','meta'));
  for(const w of s.pack.weapons) {
    const rounds=arms.loaded?.[w.id];
    parent.append(line(name(w.id)+' · 已装 '+w.loaded+'　磨损 '+(arms.wear?.[w.id]??0)+(w.damp?'　受潮':''),
      w.damp?'warn':'meta'));
    record(parent,'弹膛',rounds);record(parent,'备用弹药',w.ammo);
  }
  for(const wound of s.pc.wounds) parent.append(line(name(wound.part)+' · '+name(wound.kind)+' '+wound.grade+' 级'+
    (wound.bleeding?' · 流血':'')+(wound.treated?' · 已处理':''),wound.bleeding?'warn':'meta'));
  const more=node('div',null,'counter-links');
  for(const k of ['magic','faith','relic','pack','retinue','forge','delve']) more.append(button(chapters[k][0],()=>open(k)));
  parent.append(heading('其他手段'),more);
}

function worldRecords(parent,key,v) {
  const {s,s1,s2,line,node,button,group,heading,details,record,name,entries,actions,amount,reach,open}=v;
  const add=(...parts)=>parent.append(...parts);
  const note=text=>line(text,'meta');
  const rows=entries(key);
  if(key==='magic') {
    const magic=s1.magic??{},where=s.where;
    const light=s.pack.lamp.lit&&s.pack.lamp.oilTicks>0?'bright':s1.combat?.board.find(p=>p.id===s1.combat.position)?.light??where.lit;
    const observed=where.observed||where.tags.includes('watched_origin');
    const reasons=[!['pitch','dark'].includes(light)?'析出点有光':'',observed?'正被观测':''].filter(Boolean);
    add(heading('黑暗观测'),line(name(light)+' · '+(reasons.length?'原地禁施　'+reasons.join('、'):'无人直视，可尝试析出'),reasons.length?'warn':'meta'),
      note('可改变起手位置或遮挡视线。每次施法都消耗理智，不能制造永久光。'+(where.civic?'聚落内效力减弱。':'')),
      note('理智 '+s.pc.sanity.cur+'　稳定度 '+(magic.stability??'—')+'　上次术式 '+name(magic.last)));
    const methods=group();
    for(const m of magic.techniques??[]) {
      const b=button(m.name,()=>{
        for(const el of methods.children) el.setAttribute('aria-pressed',String(el===b));
        for(const select of parent.querySelectorAll('select[name=technique]')) select.value=m.id;
      },{technique:m.id});
      methods.append(b);
    }
    add(methods);
    actions(parent,rows);
    reach(parent,['darkroom','shop_tailor'],'暗室与衣装');
  } else if(key==='relic') {
    const held=s1.relics??s.pack.relics;
    if(!held.length) add(line('身上还没有遗物。从回收品里挑拣，或去鉴定铺和暗拍打听。','meta'));
    for(const rel of held) {
      const item=details(rel.name??name(rel.id),true);
      item.append(line((!rel.appraised?'未经鉴定':rel.fake?'赝品':'真品')+(rel.usedToday?' · 今日已用':' · 今日未用')+
        (s.pc.faith.marks.includes(rel.id)?' · 已认主':'')+(rel.reset!=null?' · 重置 '+rel.reset:'')));
      actions(item,rows.filter(x=>x.op.relic===rel.id));add(item);
    }
    actions(parent,rows.filter(x=>!x.op.relic));
    reach(parent,['appraisal','blackmarket'],'鉴定与暗拍');
  } else if(key==='pack') {
    const pc=s.pc,m=pc.sanity;
    const tally=rows=>{
      const list=node('dl',null,'stats');
      for(const [label,value] of rows) {
        const cell=node('div');cell.append(node('dt',label),node('dd',String(value)));list.append(cell);
      }
      return list;
    };
    add(tally([['封盏',amount(s.pack.zhan)],['餐壶',amount(s.pack.jug.stored)],
      ['提灯',s.pack.lamp.kind?'余油 '+s.pack.lamp.oilTicks+' 段':'未携带']]));
    // 能直接用的东西，用法和按钮就在它自己那一行。
    const goods=node('div'),spent=new Set();
    for(const item of s.pack.items) {
      const entry=node('div',null,'good'),title=node('span',name(item.id));
      title.append(node('small','× '+item.n));entry.append(title);
      const use=rows.find(x=>x.op.op==='use_item'&&x.op.item===item.id&&!Object.keys(x.fields??{}).length);
      if(use) {
        const form=actionForm(v,use),submit=form.querySelector('button');
        submit.ariaLabel=use.label;submit.textContent='使用';
        entry.append(form);spent.add(use);
      }
      goods.append(entry);
    }
    add(heading('随身物品'),goods.childElementCount?goods:note('行囊里还没有物品。'));
    add(heading([pc.name,s1.race?.name,s1.race?.lineage].filter(Boolean).join(' · ')),
      tally([['理智',m.cur+' / '+m.cap],['状态',name(m.band)],['基础上限',m.base],['压损',m.base-m.cap],['暴露',s1.sanity?.exposure??0]]));
    actions(parent,rows.filter(x=>!spent.has(x)));
    record(parent,'损耗来源',s1.sanity?.causes);
    record(parent,'技能',pc.skills);
    record(parent,'随身手记',s._notes);
    record(parent,'旅途委托',s2.quests??s.quests);
    record(parent,'伤口',pc.wounds);
  } else if(key==='faith') {
    const faith=s2.faith??s.pc.faith;
    add(heading('主信仰 · '+name(faith.primary??'none')),
      line(faith.backlash||'多神立誓有反噬风险。'+(faith.readerMark?'已持有读者印记。':''),faith.backlash?'warn':'meta'));
    const paid=Object.entries({pray:'祈祷',maintain:'维系',receive:'受印',art:'神术'}).filter(([k])=>faith.costs?.[k])
      .map(([k,label])=>label+' '+faith.costs[k]);
    record(parent,'信仰深度',faith.depth);record(parent,'神印与寄宿',faith.marks);
    record(parent,'性情印记',faith.imprints);record(parent,'常驻神术',faith.passive);
    record(parent,'神术时限',faith.until);record(parent,'付出的理智',paid);record(parent,'收到的祈告',faith.petitions);
    record(parent,'神谕',faith.signals);record(parent,'查明的线索',faith.known);
    for(const god of faith.names??[]) {
      const sheet=details(god.name+(god.also?' · '+god.also:'')+'　'+(faith.depth[god.id]??0));
      actions(sheet,rows.filter(a=>a.op.deity===god.id));add(sheet);
    }
    actions(parent,rows.filter(a=>!faith.names?.some(g=>g.id===a.op.deity)));
    reach(parent,['temple','detective','library'],'神龛与调查处');
  } else if(key==='guild') {
    const org=s2.orgs??{};
    record(parent,'身份与晋升',org.career);record(parent,'学徒履历',org.apprentice);record(parent,'移交记录',org.transfers);
    record(parent,'声望',s.pc.rep);record(parent,'在办委托',org.work);
    record(parent,'通缉与移交',org.warrants);record(parent,'合约',org.contracts);
    for(const g of org.groups??[]) {
      const sheet=details(g.name+' · '+g.rank+'　'+g.rep);
      if(g.style) sheet.append(line(g.style));
      sheet.append(note('折让 '+Math.round(g.discount*100)+'%　下一阶 '+(g.next?.name??'已到最高位阶')));
      for(const address of g.seats) sheet.append(button('前往'+name(address),()=>v.send({op:'move',to:address},'前往'+name(address))));
      record(sheet,'派系',g.branches);record(sheet,'竞争组织',g.rivals);
      actions(sheet,v.menu.filter(a=>a.op.org===g.id),g.name);add(sheet);
    }
    actions(parent,rows.filter(a=>!org.groups?.some(g=>g.id===a.op.org)));
  } else if(key==='news') {
    const press=s2.press??{};
    const news=press.news??s.world.news;
    for(const id of new Set(news.map(n=>n.press))) {
      const page=details(name(id),true);
      const stories=new Map(news.filter(n=>n.press===id).map(n=>[n.title,n]));
      const issue=stories.values().next().value;
      const status=s.world.cities[issue.city];
      page.append(line(name(issue.city)+' · 第 '+issue.day+' 日　送达 '+issue.arrives,'meta'));
      if(status) page.append(note('物价指数 '+status.priceIndex+' · '+(status.crises?.length??0)+' 起危机'));
      for(const story of stories.values()) page.append(line(story.title));
      actions(page,rows.filter(x=>x.op.op==='press'&&x.op.action==='buy'&&x.op.id?.startsWith(id+'.')));
      add(page);
    }
    for(const volume of [...press.volumes??[]].reverse()) {
      const page=details(name(volume.id.split('.').slice(0,-1).join('.'))+' · 第 '+(volume.day+1)+' 日');
      page.classList.add('newspaper');
      for(const story of volume.stories) {
        if(story.title!==story.body) page.append(heading(story.title));
        page.append(line(story.body));
      }
      add(page);
    }
    actions(parent,rows.filter(x=>x.op.op==='press'&&(x.op.action!=='buy'||!news.some(n=>x.op.id?.startsWith(n.press+'.')))));
    for(const crisis of s2.crises??[]) {
      add(heading(crisis.title+' · '+(crisis.ended?'已结案':'第 '+(crisis.stage+1)+' 阶段')),line(crisis.text));
      if(crisis.at) add(button('前往'+name(crisis.at),()=>v.send({op:'move',to:crisis.at},'前往'+name(crisis.at))));
    }
    record(parent,'启事与回信',[...press.ads??[],...press.applicants??[]]);
    actions(parent,rows.filter(x=>x.op.op!=='press'));
    reach(parent,['press'],'报社');
  }
}
