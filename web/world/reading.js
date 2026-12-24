import { dialogueArt } from './characters/catalog.js';
import { known, mapPortrait, personCode } from './visitors.js';

// 发言人由服务按写下这一页时的现场核准。旧页不查今日的同名者，也不由台词猜人。
// 表情照账本保存的写法显示；立绘没有这一差分时回退中性稿（dialogueArt 内处理）。
export function speakerArt({node,api,get},parent,page,historical=false) {
  const who=page.speaker;
  if(!who?.id || !who.name || page.corrected) return;
  const expression=typeof who.expression==='string' && /^[a-z][a-z_]{1,23}$/.test(who.expression)?who.expression:'neutral';
  const game=get(),{saveId,branchId}=game,{id,name}=who;
  const {pageId,version}=page;
  const currentVersion=game.state?.version;
  const view=node('figure',null,'speaker-art');
  view.dataset.speaker=id;
  view.dataset.speakerPage=pageId;
  view.dataset.expression=expression;
  // 只有遇到同名的人才带编号，其余只写名字。
  const others=[...game.pages.map(p=>p.speaker),...game.statData?.present??[],...known(game.scene)]
    .filter(p=>p?.name===name&&p.id!==id).map(p=>p.id);
  const title=node('figcaption',others.length?name+' · '+personCode(game.scene,id,others):name,'speaker-name');
  view.append(title);
  parent.append(view);
  const alive=()=>view.isConnected && view.parentElement===parent && game===get() &&
    saveId===game.saveId && branchId===game.branchId && currentVersion===game.state?.version &&
    !page.corrected && page.speaker?.id===id && page.version===version && page.pageId===pageId &&
    view.dataset.speakerPage===pageId && view.dataset.speaker===id;

  const art=who.guest?null:dialogueArt(who.art,expression);
  if(!art && !who.guest) {
    const icon=mapPortrait(node,who);
    if(icon) {icon.classList.add('speaker-portrait');view.prepend(icon);}
    return;
  }
  async function show(kind) {
    try {
      if(!alive()) return;
      let url;
      if(who.guest) {
        const value=await api('guestArt',{id,saveId,branchId,expectedVersion:version,kind});
        if(!alive() || !value?.image) return;
        view.dataset.shown=expression;
        url='data:image/png;base64,'+value.image;
      } else url=art[kind];
      if(!url) return;
      const image=node('img',null,'speaker-'+kind);
      image.alt=name+(kind==='portrait'?'的头像':'的对话立绘');
      image.width=kind==='portrait'?96:320;
      image.decoding='async';
      image.src=url;
      await image.decode();
      if(!alive()) return;
      if(kind==='portrait') view.prepend(image);
      else {
        const panel=node('details',null,'speaker-panel');
        panel.append(node('summary','对话立绘'),image);
        panel.open=!historical && matchMedia('(min-width: 861px)').matches;
        view.append(panel);
      }
    } catch {
      // 一种画稿失败不移除另一种。正文、本人署名和翻页在请求前就已就绪。
    }
  }
  return Promise.resolve().then(()=>{
    if(!alive()) return;
    return Promise.all([show('portrait'),show('illustration')]);
  });
}

const VERDICT_LIMIT=8;
// 正文后的「世界变动」：本轮结算、未成立的缘由与待确认。默认折叠，不打断阅读。
export function worldChanges({node,phrase},page) {
  const ops=Array.isArray(page.ops)?page.ops:[];
  const verdicts=(Array.isArray(page.verdicts)?page.verdicts:[]).filter(v=>v.why).slice(-VERDICT_LIMIT);
  const pending=Array.isArray(page.pending)?page.pending:[];
  if(!ops.length && !verdicts.length && !pending.length) return null;
  const failed=verdicts.filter(v=>!v.ok).length;
  const box=node('details',null,'world-changes');
  box.append(node('summary',['世界变动',ops.length?ops.length+' 项':'',failed?failed+' 项未成立':'',
    pending.length?'待确认 '+pending.length:''].filter(Boolean).join(' · ')));
  const list=node('dl');
  const entry=(label,text,cls)=>{
    const row=node('div',null,cls);row.append(node('dt',label),node('dd',text));list.append(row);
  };
  for(const op of ops) {const [verb,text]=phrase(op);entry(verb,text);}
  for(const v of verdicts) entry(phrase({op:v.op})[0]||'本轮',(v.ok?'':'未成立。')+v.why,v.ok?'':'warn');
  for(const p of pending) entry('待确认',p.say);
  box.append(list);
  box.open=pending.length>0;
  return box;
}

// 提交行动时再向同一个版本试算，旧页不能把提案带到新现场。
export function reading({$,node,line,heading,button,group,run,api,get,modal,preview,notice,phrase,storageKey,savedIndex,host,reveal,arrived}) {
  const story=$('story'),mode=$('mode'),words=$('words');
  const embedded=!!host;
  const pageKey=game=>storageKey+game.saveId+':'+game.branchId+':page';
  let selected,request,known,composing=false;
  // 同一步分叉时，父支的页仍在阅读顺序中。只有本支写下的方案能在这里重新试算。
  const current=()=>{
    const {pages,saveId,state,readings=[]}=get();
    const live=pages.filter(p=>p.saveId===saveId && p.version===state.version && p.rev==null);
    return [...readings,...live];
  };
  const usable=(game,p)=>p.offer && !p.corrected && p.saveId===game.saveId &&
    p.branchId===game.branchId && p.version===game.state.version;
  const archived=()=>line('这份方案仅供回看。要在这里行动，请重新提议。','meta');
  const page=()=>current().find(p=>p.pageId===selected);
  const icon=()=>mode.value==='local'?'#eye':'#sendIcon';
  function select(id,scroll=false) {
    selected=id;
    if (id) savedIndex.setItem(pageKey(get()),id);
    paint();
    if(scroll) reveal();
  }
  function render(id) {
    const game=get();
    const remembered=id??savedIndex.getItem(pageKey(game));
    const pages=current();
    mode.querySelector('[value=model]').disabled=embedded || !game.hasModel;
    mode.querySelector('[value=tavern]').disabled=!embedded;
    if (mode.selectedOptions[0]?.disabled) mode.value='local';
    const latest=game.pages.findLast(p=>p.version===game.state.version||p.rev!=null&&p.rev===game.rev);
    select(pages.find(p=>p.pageId===remembered)?.pageId??latest?.pageId??pages.at(-1)?.pageId);
    // 聊天里写下的新页会随同步到达，此时不打断正在看的账页，只在「正文」上留个记号。
    if(known?.branch===game.branchId && game.pages.some(p=>!known.pages.has(p.pageId))) arrived();
    known={branch:game.branchId,pages:new Set(game.pages.map(p=>p.pageId))};
  }
  function paint() {
    if(host?.closed) return;
    const local=mode.value==='local',p=page(),pages=current();
    words.disabled=local;
    words.readOnly=!!request;
    mode.disabled=!!request;
    $('read').disabled=!!request;
    $('send').hidden=!!request;
    $('stop').hidden=!request;
    $('send').querySelector('span').textContent=local?'看一看':'发送';
    $('send').querySelector('use').setAttribute('href',icon());
    $('usage').textContent=request?(request.cancelled?'停止中…':'正在写…'):p?.requests?p.requests+' 次请求'+(p.tokens!=null?' · '+p.tokens+' tokens':''):'';
    story.replaceChildren();
    if (!p) {
      story.append(...(request?writing():[line(local?'这里还没有正文。点「看一看」，记下眼前的样子。':
        '这里还没有正文。写下想说的话或想做的事，故事从这里接下去。','blank')]));
      return;
    }
    const el=line(p.text);el.dataset.page=p.pageId;
    const modeLabel={local:'本地见闻',model:'独立模型',tavern:'酒馆模型'}[p.mode];
    const index=pages.indexOf(p);
    const title=node('div',null,'pair');
    title.append(heading(modeLabel),node('small','第 '+p.version+' 步 · '+(index+1)+' / '+pages.length));
    story.append(title);
    if (p.words) story.append(line(p.words,'words'));
    if (p.corrected) story.append(line('这次回应与现场对不上，先按实际见闻继续。','meta'));
    if (p.pending?.length && !usable(get(),p)) story.append(line('待确认的事项在酒馆消息下方或「眼前」里确认。','meta'));
    speakerArt({node,api,get},story,p);
    story.append(el);
    const changes=worldChanges({node,phrase},p);
    if(changes) story.append(changes);
    const snapshot=get();
    if (usable(snapshot,p)) {
      const offer=button('查看方案',()=>{
        if(request || !story.contains(offer) || get()!==snapshot || page()!==p || !usable(snapshot,p)) return;
        preview(p.offer.action,p.offer.label,p.offer.address,p.offer.fallback);
      },{},'primary');
      offer.id='offer';
      offer.disabled=!!request;
      story.append(group(offer));
    } else if (p.offer) story.append(archived());
    const flip=by=>{
      select(pages[index+by].pageId,true);
      $('scroll').focus({preventScroll:true});
    };
    const prev=button('上一页',()=>flip(-1));prev.id='previous';
    const next=button('下一页',()=>flip(1));next.id='next';
    const retell=button('重述',()=>tell(p));retell.id='retell';
    prev.disabled=!!request||index===0;
    next.disabled=!!request||index===pages.length-1;
    retell.disabled=!!request || p.mode!==mode.value || local;
    story.append(...(request?writing():[]),group(prev,next,...(p.mode==='local'?[]:[retell])));
  }
  // 写作期间先放出本轮的原话，正文到齐后换成新的一页。
  function writing() {
    return [...(request.prompt?[line(request.prompt,'words')]:[]),line(request.cancelled?'正在停止…':'正在写…','writing')];
  }
  function readAll() {
    if(request) return;
    const game=get(),list=node('section',null,'transcript');
    const scale=storageKey+'readingSize';
    const size=button('大字',()=>resize(!list.classList.contains('large')));
    function resize(big) {
      list.classList.toggle('large',big);size.setAttribute('aria-pressed',String(big));
      savedIndex.setItem(scale,big?'large':'normal');
    }
    resize(savedIndex.getItem(scale)==='large');
    const filter=node('select');filter.id='readFilter';filter.setAttribute('aria-label','阅读内容');
    for(const [key,label] of [['all','全部见闻'],['action','行动字幕'],['page','正文与原话']])
      filter.add(new Option(label,key));
    const bar=group(filter,size);bar.classList.add('read-controls');
    const more=button('再往前翻',()=>append());
    const records=[...game.pages.map(page=>({page,version:page.version})),...game.steps]
      .reverse().sort((a,b)=>b.version-a.version);
    let cursor;
    function append() {
      let n=0;
      while(cursor<records.length && n<16) {
        const {page:p,version,text}=records[cursor++];
        if(filter.value!=='all' && (p?'page':'action')!==filter.value) continue;
        const article=node('article');
        article.append(heading('第 '+version+' 步 · '+(p?({local:'本地见闻',model:'独立模型',tavern:'酒馆模型'})[p.mode]:'行动字幕')));
        if(p?.words) article.append(line(p.words,'words'));
        if(p) speakerArt({node,api,get},article,p,true);
        article.append(line(p?.text??text));
        const changes=p && worldChanges({node,phrase},p);
        if(changes) article.append(changes);
        if(p?.offer && !usable(game,p)) article.append(archived());
        if(p && version===game.state.version) {
          const resume=button(p.pageId===selected?'正在阅读':'接着这一页',()=>{
            $('sheet').close();select(p.pageId,true);
          },{resume:p.pageId});
          article.append(resume);
        }
        list.append(article);n++;
      }
      more.hidden=cursor>=records.length;
      if(!list.childElementCount) list.append(line(game.scene.space.facts+'。','meta'));
    }
    filter.onchange=()=>{list.replaceChildren();cursor=0;append();$('body').scrollTop=0;};
    filter.onchange();modal('沿途见闻',bar,list,more);
  }
  function tell(original) {
    const local=mode.value==='local',start=page();
    const prompt=local?'':original?.words??(original?'':words.value.trim());
    const parent=embedded && start?.mode!=='tavern'?undefined:start;
    const replyTo=original?original.replyTo:prompt?parent?.pageId:undefined;
    run(async()=>{
      const game=get();
      const payload={mode:mode.value,prompt,replyTo,requestId:crypto.randomUUID(),expectedVersion:game.state.version};
      request={...payload,cancelled:false};
      paint();
      if(!local) reveal(true);
      try {
        // 重述从发问前开始，追问从选中页结算后开始。原分支在取消、失败和成功后都保留。
        const source=original??(replyTo?parent:undefined);
        if(source?.rev!=null && (original || source.rev!==game.rev)) {
          const at=source.version+(original?0:1);
          const fork=await api('fork',{branchId:source.branchId,at,next:'r-'+payload.requestId});
          if(request.cancelled || game!==get() || host?.closed) throw Error('stopped');
          if(fork.rev!==(original?source.baseRev:source.rev)) throw Error('stale_version');
          payload.branchId=request.branchId=fork.branchId;
          payload.expectedVersion=fork.state.version;
        }
        const scope={branchId:payload.branchId??game.branchId,version:payload.expectedVersion};
        let value=await api('tell',payload);
        if (request.cancelled || game!==get() || host?.closed) {
          // 停止可能比 tell 登记更早到达，此时补作废原编号，不重复发问。
          if(payload.mode==='tavern' && !value.page) await api('stop',{branchId:scope.branchId,requestId:payload.requestId}).catch(()=>{});
          throw Error('stopped');
        }
        if (payload.mode==='tavern' && !value.page) {
          // 酒馆按原生聊天历史与世界书生成；旅人的话作为本轮输入，现场参考一次性注入。
          const text=await host.ask('generate',{...scope,requestId:payload.requestId,prompt:value.prompt,words:payload.prompt});
          if (request.cancelled || game!==get()) throw Error('stopped');
          value=await api('finish',{...payload,text});
        }
        if (game!==get() || host?.closed || request.cancelled) return;
        request.recorded=true;
        const response=value.page;
        if(response.rev==null && response.branchId===game.branchId) {
          if (!game.pages.some(p=>p.pageId===response.pageId)) game.pages.push(response);
          select(response.pageId,true);
        }
        if (!original && !local) words.value='';
        if (response.mode==='tavern') {
          $('stop').hidden=true;
          $('usage').textContent='正在同步…';
          await host.ask('publish',{...scope,page:response,requestId:payload.requestId});
        }
      } catch(error) {
        if (payload.mode==='tavern' && !request.recorded && !request.cancelled)
          await api('stop',{requestId:payload.requestId,branchId:payload.branchId??game.branchId}).catch(()=>{});
        if (request.cancelled) throw Error('stopped');
        throw error;
      } finally {
        request=null;paint();if(!host?.closed) reveal();
      }
    });
  }
  function stop() {
    if (!request || request.cancelled || request.recorded) return;
    request.cancelled=true;
    $('usage').textContent='停止中…';
    const {requestId}=request;
    host?.stop(requestId);
    api('stop',{requestId,branchId:request.branchId??get().branchId}).catch(()=>notice('连接已断开，重新打开地图后可查看保存的进度。'));
  }
  mode.onchange=()=>{paint();if(!words.disabled)words.focus({preventScroll:true});};
  $('compose').onsubmit=e=>{e.preventDefault();if(!composing)tell();};
  words.addEventListener('compositionstart',()=>{composing=true;});
  words.addEventListener('compositionend',()=>{composing=false;});
  words.addEventListener('keydown',e=>{
    if(e.key==='Escape' && request && !e.isComposing && !composing) {e.preventDefault();stop();return;}
    if (e.key==='Enter' && !e.shiftKey && !e.isComposing && !composing && e.keyCode!==229) {
      e.preventDefault();tell();
    }
  });
  $('read').onclick=readAll;
  $('scroll').addEventListener('keydown',e=>{
    if(!e.altKey || request || $('sheet').open || e.isComposing) return;
    if(e.key!=='PageUp' && e.key!=='PageDown') return;
    e.preventDefault();$(e.key==='PageUp'?'previous':'next')?.click();
  });
  $('stop').onclick=stop;
  matchMedia('(min-width: 861px)').addEventListener('change',event=>{
    const panel=story.querySelector('.speaker-panel');
    if(panel) panel.open=event.matches;
  });
  addEventListener('pagehide',stop);
  return {render,select,stop};
}
