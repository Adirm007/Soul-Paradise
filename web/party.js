const roles={guide:'向导 · 护送回城',comfort:'安抚 · 陪人休整',both:'安抚与护送'};
export const marked=id=>id==='night'?'夜生同行者':'#'+id.slice(-6).toUpperCase();
// 两人分开后仍要认得是谁在同行。只比对本分支已登记的姓名，不显示另一人的位置。
export const hasNamesake=(view,guest)=>view.guests.some(p=>!p.removed && p.id!==guest.id && p.name===guest.name);

export function companions({page,node,block,button,query,detail,act,read,guests,showFace,bonds}) {
  const member=id=>read().party.find(p=>p.id===id);
  const where=id=>{
    const person=member(id);
    return !person?'已离开':person.alive===false?'已遇难':person.following?'同行中':person.here?'在这里':person.place;
  };
  const canChange=p=>p.here && p.alive && read().scene.encounter?.phase!=='active' && read().state.lives.player.alive;
  function change(ui,p,confirmed=false) {
    if (!canChange(p)) return;
    const place=read().scene.here;
    if (p.following && p.sanity && !confirmed && (!place.settled || !place.lit || place.source==='lamp')) {
      const warn=page('在这里等候');
      node('h3',p.name+'  /  '+place.name,warn.body);
      node('p','这里'+(!place.settled?'在永夜中':'缺少固定照明')+'。你走后提灯会跟着你，对方的理智仍随时间结算。想让对方重新入队，你得亲自回来。',warn.body);
      node('p','当前理智 '+p.sanity.current+' / '+p.sanity.recoverableMax,warn.body);
      button(warn.foot,'waitCancel','一起走',open);
      button(warn.foot,'waitConfirm','确认留守',()=>change(warn,p,true),true);
      return;
    }
    ui.work('正在调整队伍…',async()=>{
      const out=await act({type:'party',id:p.id,move:p.following?'wait':'join'});
      if (out?.result && !out.result.ok) throw new Error(out.result.reason);
      if (out && ui.current()) open(p.id);
    });
  }
  function quick(ui,id,parent) {
    const p=member(id);
    if (!p) return;
    const controls=block(parent,'partyQuick');
    if (canChange(p)) button(controls,'guestTravel',p.following?'在这里等候':'邀请同行',()=>change(ui,p),!p.following);
    button(controls,'guestTeam','查看队伍',()=>open(id));
    button(controls,'guestBond','结缘',()=>bonds.open(id));
  }
  function observe(ui,p) {
    ui.work('正在翻阅…',async()=>{
      const scene=await query({op:'observe',viewer:p.id});
      if (!ui.current()) return;
      const next=page('个人见闻');
      const paper=block(next.body,'privateView');
      paper.id='personalSight';
      node('small','仅此人可见　/　'+scene.clock,paper);
      node('h3',p.name+' · '+scene.here.name,paper);
      if (scene.status==='fallen') node('p','已经死亡，没有新的见闻。',paper);
      else {
        node('p',scene.detail??'这里没有光，看不清周围。',paper);
        for (const line of [scene.mail?.words,scene.threat?.text,...scene.signs]) if (line) node('p',line,paper);
      }
      node('small','这是对方此刻的见闻。查看时不走时，也不会写进你的日志。',paper);
      button(next.foot,'backToParty','返回同行',()=>open(p.id));
    });
  }
  function face(ui,parent,p) {
    const icon=block(parent,'partyFace');
    if (p.id==='night') {
      icon.classList.add('night');
      return;
    }
    node('b',Array.from(p.name)[0],icon);
    const guest=read().guests.find(g=>g.id===p.id);
    if (!guest?.images?.token && !guest?.images?.portrait) return;
    const observer=new IntersectionObserver(items=>{
      if (items.some(s=>s.isIntersecting)) {
        observer.disconnect();
        if (!ui.current() || !icon.isConnected) return;
        showFace(icon,guest,ui.current);
      }
    },{root:ui.body});
    observer.observe(icon);
  }
  function open(focus) {
    const view=read();
    const ui=page('同行');
    const list=block(ui.body,'partyList');
    list.id='partyList';
    const traveling=view.party.filter(p=>p.following);
    const header=block(list,'partySummary');
    node('strong',view.scene.here.name,header);
    node('small','与你同行　'+traveling.length+' 人',header);
    let focused;
    for (const p of [...traveling,...view.party.filter(p=>!p.following)]) {
      const row=block(list,'partyRow');
      row.dataset.member=p.id;
      row.dataset.following=p.following;
      if (focus===p.id) focused=row;
      face(ui,row,p);
      const card=block(row,'partyInfo');
      node('small',where(p.id)+(p.id==='night'?'':'　/　'+marked(p.id)),card);
      node('strong',p.name,card);
      node('small',roles[p.support],card);
      node('small',!p.here?'到当地才能再次邀请':!p.alive?'仍可翻阅结缘记录':p.nightborn?'夜生 · 不受理智影响':
        '理智 '+p.sanity.current+' / '+p.sanity.recoverableMax,card);
      const controls=block(row,'partyActions');
      if (p.id!=='night') button(controls,'','资料',()=>detail(p.id));
      button(controls,'','见闻',()=>observe(ui,p)).className='partyObserve';
      button(controls,'','结缘',()=>bonds.open(p.id)).className='partyBond';
      if (p.alive===false) continue;
      const choose=button(controls,'',p.following?'留守':'同行',()=>change(ui,p),!p.following);
      choose.classList.add(p.following?'partyWait':'partyJoin');
      choose.disabled=!canChange(p);
      choose.setAttribute('aria-label',p.name+' '+marked(p.id)+(p.following?' 留守':' 邀请同行'));
    }
    node('small',view.scene.encounter?.phase==='active'?'结束对峙后才能调整队伍。':
      '留守不走时。离开后各自经历当地的光照和永夜。每轮只有一人提供援护。',list);
    button(ui.foot,'companyVisitors','来客名单',guests);
    button(ui.foot,'partyBonds','结缘名单',()=>bonds.open(),true);
    if (focused) focused.scrollIntoView({block:'nearest'});
  }
  return {open,where,quick,face};
}
