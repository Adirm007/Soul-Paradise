import { changes, result } from './expedition.js';

const $=s=>document.querySelector(s);
const readOnly=view=>view.scene.encounter?.phase==='active'?'结束对峙后可以继续。':
  view.scene.status==='fallen'?'你已倒下。可以翻阅记录，或回到更早的一步。':'';
const fmt=n=>n>0?'+'+n:String(n);
const unpacked=p=>p.unlocked.length===0?'还没有解锁技能':p.unlocked.length+' 项技能已解锁';

export function bondBook({page,node,block,button,act,read,face,field,tell,errors}) {
  const people=()=>read().bonds.targets;
  const target=id=>people().find(p=>p.id===id);
  const pageFor=title=>{
    const ui=page(title);
    ui.sheet.classList.add('bondBook');
    return ui;
  };
  function commit(ui,action,next) {
    ui.work('正在写入记录…',async()=>{
      const response=await act(action);
      if (!response || !ui.current()) return;
      if (!response.result.ok) throw new Error(response.result.reason);
      next();
    });
  }
  function save(ui,id,fields) {
    commit(ui,{type:'bond',id,...fields},()=>open(id));
  }
  function image(ui,parent,p) {
    const holder=block(parent,'bondArt');
    holder.setAttribute('aria-hidden','true');
    if (p.id==='night' || p.id.startsWith('guest-')) {
      face(ui,holder,p);
    } else node('b',Array.from(p.base)[0],holder);
  }
  function index(search='') {
    const ui=pageFor('结缘名单');
    const view=read();
    const wrap=block(ui.body,'bondIndex');
    wrap.id='bondIndex';
    const tools=block(wrap,'bondTools');
    const input=node('input','',tools);
    input.type='search';
    input.setAttribute('aria-label','按名字、称呼或标记查找');
    input.placeholder='名字、称呼或标记';
    input.value=search;
    const total=node('small','',tools);
    const list=people();
    const rows=block(wrap,'bondGroups');
    function draw() {
      rows.replaceChildren();
      const key=input.value.trim().replaceAll(' ','').toLowerCase();
      const found=list.filter(p=>[p.name,p.mark,p.title,p.base].some(s=>s.replaceAll(' ','').toLowerCase().includes(key)));
      total.textContent=key?'找到 '+found.length+' 位':'已结缘 '+list.filter(p=>p.score!==null).length+' 位';
      const together=new Set(view.party.map(m=>m.id));
      const groups=['已结缘','同行与来客','沿途相识'];
      const section=p=>p.score!==null?0:together.has(p.id)?1:2;
      groups.forEach((title,i)=>{
        const subjects=found.filter(p=>section(p)===i);
        if (!subjects.length) return;
        node('h3',title,rows);
        const group=block(rows,'bondRows');
        for (const p of subjects) {
          const row=button(group,'','',()=>open(p.id));
          row.className='bondRow';
          row.dataset.bond=p.id;
          image(ui,row,p);
          const who=block(row,'bondWho','span');
          node('strong',p.name,who);
          node('small',p.mark+(p.title?' · '+p.title:''),who);
          node('span',p.score===null?'结缘 ›':String(p.score),row).className='bondCount';
          row.setAttribute('aria-label',p.name+'，'+p.mark+'，'+(p.score===null?'结缘':'好感 '+p.score));
        }
      });
      if (!found.length) node('p','没有找到这位旅伴。试试其他名字或称呼。',rows);
    }
    input.oninput=draw;
    draw();
    if (view.bonds.moment) button(ui.foot,'pendingFromList','上次互动',review,true);
    else node('small',readOnly(view)||'同名来客可按编号区分。',ui.foot);
    if (!readOnly(view)) button(ui.foot,'bondNew','手写人物',()=>edit(),true);
  }

  function banner(ui,parent,p) {
    const hero=block(parent,'bondHero');
    image(ui,hero,p);
    const info=block(hero,'bondIdentity');
    node('small',p.mark+(p.name!==p.base?'　/　'+p.base:''),info);
    node('h3',p.name,info);
    if (p.score===null) {
      node('small','从第一次互动开始记起。',info);
      return;
    }
    node('p',[p.title,p.relation].filter(Boolean).join(' · '),info);
    const strip=block(info,'bondStrip');
    node('span','好感',strip);
    node('strong',p.score,strip);
    const cord=block(strip,'bondCord');
    cord.setAttribute('role','meter');
    cord.setAttribute('aria-label','好感度');
    for (const [attr,n] of [['min',0],['max',100],['now',p.score]]) cord.setAttribute('aria-value'+attr,n);
    node('i','',cord).style.width=p.score+'%';
    for (const skill of p.skills) {
      const knot=node('b',skill.threshold,cord);
      knot.dataset.unlocked=p.unlocked.includes(skill.key);
      knot.style.left=skill.threshold+'%';
    }
  }

  function edit(p) {
    const existing=p && p.score!==null;
    const ui=pageFor(!p?'手写人物':existing?'改称呼':'开始结缘');
    const zone=block(ui.body,'bondEdit');
    if (p) banner(ui,zone,p);
    else node('p','记下旅途中遇见的人。手写姓名只建立结缘记录，不会把对方加入队伍。',zone);
    const pair=block(zone,'bondFields');
    const name=field(pair,'bondName',p?'自定名字（可留空）':'人物姓名',p && p.name!==p.base?p.name:'',48);
    name.placeholder=p?.base??'例如，米娅';
    const title=field(pair,'bondTitle','关系称呼（可留空）',p?.title??'',24);
    title.placeholder='搭档、朋友、恋人…';
    if (p) {
      node('small','只改这里的叫法。'+(!existing?'好感从 0 开始，第一次达到 40、80 时各解锁一项技能。':''),zone);
      abilities(ui,zone,p,false);
    }
    button(ui.foot,'bondCancel','返回',()=>existing?open(p.id):index());
    const submit=button(ui.foot,'bondStart',existing?'保存称呼':'确认结缘',()=>{
      const id=p?.id??'memory-'+crypto.randomUUID();
      save(ui,id,{move:!p?'remember':existing?'edit':'start',name:name.value,title:title.value});
    },true);
    const check=()=>{submit.disabled=!!readOnly(read()) || !p && !name.value.trim();};
    name.oninput=check;
    check();
    if (readOnly(read())) ui.status.textContent=readOnly(read());
  }

  function abilities(ui,zone,p,enabled) {
    const skills=block(zone,'bondSkills');
    for(const s of p.skills) {
      const active=p.unlocked.includes(s.key);
      const item=block(skills,'bondSkill');
      item.dataset.ready=active;
      const line=block(item,'bondLevel');
      node('span',s.threshold,line);
      node('strong',s.name,line);
      node('small',active?'已解锁':'未解锁',line);
      node('p',s.text,item);
      if (!active || !enabled) continue;
      const actions=block(item,'bondActions');
      if (s.key==='route') {
        node('small','结缘地 · '+p.place,actions);
        if (p.route?.length) button(actions,'bondRoute','看路线',()=>path(p,s.name));
        else node('small',p.route?'就在这里。':'没有走过的路。',actions);
      } else if (s.key==='rest') {
        button(actions,'bondRest','预览休整',()=>rest(p,s.name));
      }
    }
  }

  function path(p,title) {
    const ui=pageFor(title);
    node('h3',p.name+' · 回到'+p.place,ui.body);
    node('p',[read().scene.here.name,...p.route.map(stop=>stop.name)].join(' → '),ui.body);
    node('small','全程 '+p.route.reduce((n,s)=>n+s.ticks,0)+' 段。沿途仍要留意光照和理智。',ui.body);
    const next=p.route[0];
    const route=read().forecast.routes[next.id];
    node('p',route.reason?errors[route.reason]:'下一步　'+next.name+'　'+result(route.after),ui.body);
    button(ui.foot,'','返回',()=>open(p.id));
    if (!route.reason) button(ui.foot,'bondWalk','前往'+next.name,()=>{
      commit(ui,{type:'travel',to:next.id},()=>$('#modal').close());
    },true);
  }
  function rest(p,title) {
    const ui=pageFor(title);
    const {reason,after,report}=read().forecast.activities.memory;
    node('h3','想起'+p.name,ui.body);
    node('p',reason?errors[reason]:'半小时后　'+result(after),ui.body);
    if (report) node('p',changes(report),ui.body);
    button(ui.foot,'','返回',()=>open(p.id));
    if (!reason) button(ui.foot,'bondRestConfirm',after.alive?'确认休整':'会遇难，仍要休整',()=>{
      commit(ui,{type:'segment',activity:'rest',memory:p.id},()=>$('#modal').close());
    },true);
  }

  function open(id) {
    const p=target(id);
    if (!p) return index();
    if (p.score===null) return edit(p);
    const view=read();
    const ui=pageFor('结缘记录');
    const profile=block(ui.body,'bondProfile');
    profile.id='bondProfile';
    profile.dataset.score=p.score;
    profile.dataset.id=p.id;
    banner(ui,profile,p);
    const note=block(profile,'bondSummary');
    node('small','在'+p.place+'结缘　·　'+unpacked(p),note);
    abilities(ui,profile,p,!readOnly(view));
    const log=view.steps.filter(s=>s.action.type==='bond' && s.action.id===id || s.action.memory===id);
    if (log.length) {
      const history=node('details','',profile);
      node('summary','一起经历的事　'+log.length,history);
      for (const s of log.reverse()) {
        node('small','第 '+s.result.version+' 步',history);
        node('p',s.label,history);
      }
    }
    button(ui.foot,'bondBack','结缘名单',()=>index());
    if (readOnly(view)) node('small',readOnly(view),ui.foot);
    else {
      button(ui.foot,'bondEdit','改称呼',()=>edit(p));
      if (view.bonds.moment?.id===id) button(ui.foot,'bondReview','核对好感',review,true);
      else button(ui.foot,'bondRecord','记一次互动',()=>interaction(p),true);
    }
  }

  let variant;
  function pending(current) {
    variant=current;
    const moment=read().bonds.moment;
    const entry=$('#bondPending');
    entry.hidden=!moment;
    if (!moment) return;
    const suggestion=current?.suggestion;
    entry.textContent=(suggestion?'好感建议 '+fmt(suggestion.change):'互动已记下')+'　·　核对好感 ›';
  }
  function review() {
    const moment=read().bonds.moment;
    if (moment) interaction(target(moment.id),moment);
  }
  function interaction(p,moment) {
    const ui=pageFor(moment?'核对好感':'记一次互动');
    const zone=block(ui.body,'bondEntry');
    const suggestion=moment?variant?.suggestion:null;
    const mode=$('#mode').value;
    node('small',p.mark+'　·　好感 '+p.score+' / 100',zone);
    node('h3',p.name,zone);
    let words;
    if (moment) {
      node('p',moment.words,zone);
      if (variant) node('blockquote',variant.text,zone);
      node('small',suggestion?'这一版建议 '+fmt(suggestion.change)+'，可以改动。':'这一版没有有效建议，可自己填写。',zone);
    } else {
      words=field(zone,'bondWords','这次发生了什么','',240,3);
      words.placeholder='写下一件刚刚发生的事。';
    }
    const row=block(zone,'bondAdjust');
    const change=field(row,'bondChange','好感变化',String(suggestion?.change??0),4);
    change.type='number';
    change.min=-p.score;
    change.max=100-p.score;
    change.step=1;
    const buttons=block(row,'bondSteps');
    for (const delta of [-1,1]) button(buttons,'',fmt(delta).replace('-','−'),()=>{
      change.value=String(Math.max(-p.score,Math.min(100-p.score,Number(change.value||0)+delta)));
      check();
    });
    const preview=node('output','',row);
    preview.id='bondPreview';
    preview.setAttribute('aria-live','polite');
    let adopt;
    if (suggestion?.names) {
      const wrap=block(zone,'bondNames','label');
      adopt=node('input','',wrap);
      adopt.type='checkbox';
      node('span','采用技能名「'+suggestion.names.join('」「')+'」，效果不变。',wrap);
    }
    const note=node('small','',zone);
    if (moment) node('small','只确认一次。继续其他行动会保留这件事，放弃本次好感变化。',zone);
    else if (mode!=='local') node('small','请模型演绎会先记下这件事，再请求一次，之后由你确认好感。',zone);
    button(ui.foot,'bondCancel','返回',()=>open(p.id));
    const story=()=>words.value.trim().replace(/[\r\n\t\u2028\u2029]+/g,' ');
    let ask;
    if (!moment && mode!=='local') ask=button(ui.foot,'bondAsk','请模型演绎',()=>{
      commit(ui,{type:'bond',move:'share',id:p.id,words:story()},()=>{
        $('#modal').close();
        return tell('');
      });
    });
    const confirm=button(ui.foot,'bondCommit',moment?'确认变化':'记下互动',()=>{
      const fields=moment?{move:'accept',...(adopt?.checked?{names:suggestion.names}:{})}:{move:'record',words:story()};
      save(ui,p.id,{...fields,change:change.valueAsNumber});
    },true);
    function check() {
      const next=p.score+change.valueAsNumber;
      const valid=Number.isInteger(next) && next>=0 && next<=100;
      const empty=!moment && !words.value.trim();
      preview.textContent=valid?p.score+' → '+next:'范围 '+(-p.score)+' 到 '+(100-p.score);
      const unlocked=p.skills.filter(s=>next>=s.threshold && !p.unlocked.includes(s.key));
      note.textContent=!valid?errors.bond_range:unlocked.length?'将解锁「'+unlocked.map(s=>adopt?.checked?suggestion.names[p.skills.indexOf(s)]:s.name).join('」「')+'」。':
        '已解锁的技能会保留。';
      confirm.disabled=empty || !valid;
      if (ask) ask.disabled=empty;
    }
    if (words) words.oninput=check;
    if (adopt) adopt.onchange=check;
    change.oninput=check;
    check();
  }
  function command(line) {
    if (['结缘','结缘记录','结缘名单','羁绊','好感'].includes(line)) {
      index();
      return true;
    }
    const match=/^(?:和|与)(.+)结缘$|^结缘(.+)$/.exec(line);
    if (!match) return false;
    const name=match[1]??match[2];
    const matches=people().filter(p=>[p.name,p.base,p.mark].some(s=>s.replaceAll(' ','')===name));
    if (matches.length===1) open(matches[0].id);
    else index(name);
    return true;
  }
  $('#bonds').onclick=()=>index();
  $('#bondPending').onclick=review;
  return {open,pending,command};
}
