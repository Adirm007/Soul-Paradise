import {createHash,randomUUID} from './engine/portable.mjs';

// 内网 HTTP 酒馆也能使用与 HTTPS 相同的存档键和一次性地图票据。
const digest=text=>createHash('sha256').update(text).digest('hex');

// 助手脚本常驻。地图可关闭，聊天收据和地图始终交同一份浏览器 SQLite 账本。
export function startBridge({request,mountMap,checkUpdates,version,dispose,parseReply,hashOps,opLabel=()=>'',withMapPrompt,autoOpen=false,setStat=()=>{}}) {
  if(typeof getChatMessages!=='function' || typeof eventOn!=='function' || typeof tavern_events==='undefined')
    throw Error('请启用酒馆助手和本卡脚本后重新打开聊天。');
  const SCHEMA = 'soul.stat/1';
  const doc = window.parent.document;
  const root = doc.createElement('div');
  root.id = 'soul-paradise-world';
  doc.getElementById(root.id)?.dispatchEvent(new Event('soul-world-release'));
  const toggle = doc.createElement('button');
  toggle.type = 'button';
  toggle.id='soul-world-open';
  toggle.setAttribute('aria-controls','soul-world');
  const caption=doc.createElement('span');
  const toolbar=doc.createElement('div');
  toolbar.className='soul-toolbar';
  const updates=doc.createElement('button');
  updates.id='soul-world-updates';
  updates.type='button';
  updates.setAttribute('aria-label','检查内容更新');
  const updateLabel=doc.createElement('span'),edition=doc.createElement('small');
  updateLabel.textContent='检查内容更新';
  edition.textContent='v'+String(version).replace(/^v/i,'');
  edition.setAttribute('aria-label','当前版本 '+edition.textContent);
  updates.append(updateLabel,edition);
  toolbar.append(toggle,updates);
  const note=doc.createElement('div');
  note.setAttribute('role','status');
  note.hidden=true;
  function notify(text='') {
    note.textContent=text;
    note.hidden=!text;
  }
  updates.onclick=async()=>{
    if(updates.disabled) return;
    updates.disabled=true;
    updateLabel.textContent='检查中…';
    try {await checkUpdates();}
    catch {notify('未能检查更新，请稍后重试。当前内容仍可游玩。');}
    finally {updates.disabled=false;updateLabel.textContent='检查内容更新';}
  };
  const bookNote=doc.createElement('div');
  bookNote.setAttribute('role','status');
  bookNote.hidden=true;
  bookNote.textContent='世界书暂时为空。若刚导入，请等设置保存，保留草稿，再刷新酒馆打开本卡。';
  const gate=doc.createElementNS('http://www.w3.org/2000/svg','svg');
  const glyph=doc.createElementNS(gate.namespaceURI,'path');
  gate.setAttribute('viewBox','0 0 24 24');
  gate.setAttribute('aria-hidden','true');
  gate.append(glyph);
  toggle.append(gate,caption);
  const style=doc.createElement('style');
  // 停靠时沿用酒馆当前主题的底色和字色，打开地图后换成地图自己的配色。
  style.textContent=`
    #soul-paradise-world{box-sizing:border-box;width:100%;color:var(--SmartThemeBodyColor,#ece5da);font:14px/1.5 -apple-system,"PingFang SC","HarmonyOS Sans SC","Microsoft YaHei UI","Microsoft YaHei",system-ui,sans-serif}
    #soul-paradise-world *{box-sizing:border-box}
    #soul-paradise-world [hidden]{display:none}
    #soul-paradise-world[data-floating]{position:fixed;bottom:58px;left:12px;width:auto;max-width:calc(100vw - 24px);z-index:10002;border-radius:12px;background:#15120f;color:#ece5da;box-shadow:0 8px 28px rgba(0,0,0,.4)}
    #soul-paradise-world[data-overlay]{position:fixed;inset:0;z-index:10002;display:flex;flex-direction:column;height:100dvh;background:#0e0c0a;color:#ece5da}
    #soul-paradise-world [role=status]{padding:8px 12px;font-size:13px;line-height:1.6;white-space:normal}
    #soul-paradise-world .soul-toolbar{display:flex;flex:none;align-items:center;justify-content:space-between;gap:8px;padding:6px 8px}
    #soul-paradise-world[data-overlay] .soul-toolbar{padding:max(3px,env(safe-area-inset-top,0px)) 8px 3px;border-bottom:1px solid rgba(240,225,200,.1)}
    #soul-paradise-world button{appearance:none;display:flex;align-items:center;gap:7px;width:auto;min-height:36px;margin:0;padding:5px 12px;border:0;border-radius:8px;background:none;color:inherit;font:inherit;letter-spacing:normal;text-shadow:none;cursor:pointer;transition:background-color .16s}
    #soul-paradise-world:not([data-overlay]) #soul-world-open{padding-inline:13px 16px;background:#e2b877;color:#1c140a;font-weight:600}
    #soul-paradise-world #soul-world-updates{font-size:13px;opacity:.76}
    #soul-paradise-world #soul-world-updates small{font-size:12px;font-variant-numeric:tabular-nums;opacity:.8}
    #soul-paradise-world svg{flex:none;width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:1.6;stroke-linecap:round;stroke-linejoin:round}
    #soul-paradise-world button:disabled{cursor:default;opacity:.6}
    #soul-paradise-world button:focus-visible{outline:2px solid #e2b877;outline-offset:2px}
    @media(hover:hover){
      #soul-paradise-world button:enabled:hover{background:rgba(127,115,98,.22)}
      #soul-paradise-world:not([data-overlay]) #soul-world-open:hover{background:#eecb93}
      #soul-paradise-world #soul-world-updates:hover{opacity:1}
    }
    @media(pointer:coarse){#soul-paradise-world button{min-height:44px}}
    #soul-paradise-world iframe{display:block;flex:1;width:100%;min-height:0;border:0;background:#0e0c0a}
    /* 右侧与正文同宽，给酒馆的翻页箭头留位。 */
    .soul-status{margin:10px var(--mes-right-spacing,30px) 2px 0;padding-top:4px;border-top:1px solid rgba(127,115,98,.3);font-size:13px;line-height:1.7}
    .soul-status>summary{display:flex;align-items:center;gap:8px;min-height:32px;list-style:none;cursor:pointer;opacity:.76}
    .soul-status>summary::-webkit-details-marker{display:none}
    .soul-status>summary::after{content:"";flex:none;width:6px;height:6px;margin:-3px 4px 0 auto;border:solid currentColor;border-width:0 1.5px 1.5px 0;rotate:45deg;transition:rotate .2s}
    .soul-status[open]>summary::after{margin-top:3px;rotate:225deg}
    .soul-status .soul-row{display:grid;grid-template-columns:repeat(auto-fit,minmax(76px,1fr));gap:8px 14px;margin:4px 0 10px;font-variant-numeric:tabular-nums}
    .soul-status .soul-row small{display:block;font-size:12px;line-height:1.5;opacity:.66}
    .soul-status .soul-verdict{font-size:12px;opacity:.76}
    .soul-status .soul-pending{display:grid;gap:10px;margin:8px 0}
    .soul-status .soul-pending>div{padding:10px 12px;border-radius:8px;background:rgba(127,115,98,.16)}
    .soul-status .soul-pending div div{display:flex}
    .soul-status .soul-pending button{appearance:none;width:auto;min-height:34px;margin:8px 8px 0 0;padding:4px 16px;border:0;border-radius:8px;background:rgba(127,115,98,.24);color:inherit;font:inherit;cursor:pointer}
    .soul-status .soul-pending button:first-of-type{background:#e2b877;color:#1c140a;font-weight:600}
    @media(pointer:coarse){.soul-status>summary,.soul-status .soul-pending button{min-height:44px}}
    /* 酒馆净化正文时会给类名加上 custom- 前缀。 */
    details:is(.soul-ops,.custom-soul-ops){margin-top:8px;font-size:12px;opacity:.6}
    details:is(.soul-ops,.custom-soul-ops)>summary{cursor:pointer}
  `;
  root.append(style,bookNote,note,toolbar);
  function dock() {
    caption.textContent='进入世界';
    glyph.setAttribute('d','M12 2.5V6M8.8 6h6.4l1.6 3v8l-1.6 3H8.8l-1.6-3V9ZM7.2 9h9.6M7.2 17h9.6M12 11c1.1 1 1.6 1.7 1.6 2.5a1.6 1.6 0 0 1-3.2 0c0-.8.5-1.5 1.6-2.5Z');
    toggle.setAttribute('aria-expanded','false');
    root.removeAttribute('data-overlay');
    const bar=doc.getElementById('form_sheld');
    root.toggleAttribute('data-floating',!bar);
    if (root.parentNode!==(bar || doc.body)) (bar || doc.body).prepend(root);
  }
  dock();

  let frame, channel, active, timer, loading, revision = 0, mounted = true;
  let opening,boundChat,unmountMap,returnWhenSaved;
  const prepared=new Map();
  const ctx = () => window.parent.SillyTavern.getContext();
  const avatarOf=st=>st.characters[st.characterId]?.avatar;
  const cardAvatar=avatarOf(ctx());
  let bookTimer, checkId=0;
  function checkBook(changed) {
    const st=ctx(), data=st.characters[st.characterId]?.data;
    const name=data?.extensions?.world;
    if (changed && changed!==name) return;
    const id=++checkId;
    clearTimeout(bookTimer);
    if (!changed) bookNote.hidden=true;
    if (!name || name!==data.character_book?.name || !st.getWorldInfoNames || !st.loadWorldInfo) return;
    bookTimer=setTimeout(async()=>{
      if (!st.getWorldInfoNames().includes(name)) return;
      const book=await st.loadWorldInfo(name).catch(()=>null);
      if (mounted && id===checkId && book?.entries) bookNote.hidden=Object.keys(book.entries).length>0;
    },400);
  }
  checkBook();
  function chat() {
    const context = ctx();
    const name = context.getCurrentChatId();
    const avatar = avatarOf(context);
    return name && avatar && cardAvatar===avatar && !context.groupId ? JSON.stringify([window.parent.location.origin, avatar, name]) : '';
  }
  const save = key => 'st_' + digest(key);
  const normalize = item => {
    const swipes=Array.isArray(item.swipes) && item.swipes.length?item.swipes:[item.message??''];
    return {...item,swipes,swipe_id:item.swipe_id??0,
      swipes_data:swipes.map((_,i)=>item.swipes_data?.[i]??{}),
      swipes_info:swipes.map((_,i)=>item.swipes_info?.[i]??{}),
    };
  };
  const history = () => getChatMessages('0-{{lastMessageId}}', { include_swipes: true }).map(normalize);
  const messageAt = id => { const row=getChatMessages(id,{ include_swipes: true })[0]; return row?normalize(row):undefined; };
  const mark = (item, index = item.swipe_id) => item.swipes_data[index]?.soulWorld;
  const fingerprint = (role, text) => digest(JSON.stringify([role, text]));
  const revisionOf = all => digest(JSON.stringify(all.map(item=>[
    item.message_id,item.role,item.swipe_id,item.swipes,item.swipes_data.map(data=>data.soulWorld),
  ])));

  // 正文与地图使用引擎的同一套解码和哈希规则。确认句只认玩家消息。
  function parseConfirm(text,pending) {
    const m=/^\s*(确认|同意|就这么办|取消|算了|不要了)\s*(cf\.\d+)?\s*[。.!！]?\s*$/u.exec(String(text??''));
    if(!m) return null;
    const accept=['确认','同意','就这么办'].includes(m[1]);
    const target=m[2]??(pending.length===1?pending[0].id:undefined);
    return target && pending.some(p=>p.id===target)?{id:target,accept}:null;
  }

  // ===== 变量：chat 作用域镜像，message 作用域按 swipe 存快照 =====
  const chatScope={type:'chat'};
  const variables=()=>typeof getVariables==='function'?getVariables(chatScope)??{}:{};
  async function writeStat(stat) {
    requireChat();
    if(stat?._schema!==SCHEMA) throw Error('invalid_stat_data');
    current=stat;
    setStat(stat);
    try {
      if(typeof updateVariablesWith==='function') await updateVariablesWith(vars=>({...vars,stat_data:stat}),chatScope);
      else if(typeof replaceVariables==='function') await replaceVariables({...variables(),stat_data:stat},chatScope);
      else throw Error('missing_variables');
    } catch {
      requireChat();
      notify('账本已保存，酒馆变量尚未同步。请检查酒馆助手后再继续对话。');
    }
    requireChat();
    paint();
    channel?.postMessage({op:'stat',statData:stat});
  }
  /** 每个 swipe 单独记录修订，保留正文和该页原有的其它变量。 */
  async function setMark(messageId,swipeId,anchor,snapshot) {
    requireChat();
    const item=messageAt(messageId);
    if(!item || item.swipe_id!==swipeId) throw Error('chat_changed');
    const swipes_data=item.swipes_data.map((d,i)=>i!==swipeId?d:{...d,soulWorld:anchor,...(snapshot?{stat_data:snapshot}:{})});
    await setChatMessages([{message_id:messageId,swipe_id:item.swipe_id,swipes:item.swipes,swipes_data,swipes_info:item.swipes_info}],{refresh:'none'});
  }

  // ===== 当前聊天的联动状态 =====
  let current=null,bound='',chatKey='',epoch=0;
  function requireChat() {
    if(!mounted || !bound || bound!==chat()) throw Error('chat_changed');
  }
  async function link(op,payload={}) {
    requireChat();
    const key=chatKey,stamp=epoch;
    const result=await request({...payload,op,chatKey:key});
    requireChat();
    if(key!==chatKey || stamp!==epoch) throw Error('chat_changed');
    return result;
  }
  const messages={
    unknown_revision:'这个浏览器里没有这段聊天的存档。内容更新或更换浏览器后，请新建聊天。',
    invalid_ops:'本轮世界变动格式不正确。请编辑这条回复或重新生成。',
    storage_full:'浏览器存储空间不足，未能保存。请释放空间并重试，保留酒馆站点数据。',
    storage_error:'浏览器无法读写存档。请检查酒馆站点的存储权限，保留原有数据。',
    stale_version:'存档已改变，请关闭其他打开本卡的标签页，再重新打开聊天核对进度。',
    changed_library:'其他窗口已换到新版内容，请刷新酒馆后继续。',
    map_failed:'地图未能打开，请重试。如仍有问题，请检查内容更新。',
  };
  // 只按接收顺序处理同一段聊天的事件。换聊天后，旧请求不得写入新聊天。
  let chain=Promise.resolve();
  function queue(fn) {
    const stamp=epoch;
    chain=chain.then(()=>{
      if(mounted && epoch===stamp) return fn();
    }).catch(error=>{
      if(!mounted || epoch!==stamp || error?.message==='chat_changed') return;
      notify(messages[error?.message]??'本次未能同步，请检查浏览器存储空间和酒馆助手后重新打开聊天。');
    });
    return chain;
  }
  /** 某楼之前最近的有效锚点（只看当前选中的页）。 */
  function anchorBefore(all,messageId) {
    for(let i=all.length-1;i>=0;i--) {
      const item=all[i];
      if(item.message_id>=messageId) continue;
      const m=mark(item);
      if(m && Number.isSafeInteger(m.rev)) return {item,mark:m};
    }
    return null;
  }
  async function checkout(rev) {
    const {statData}=await link('checkout',{rev});
    if(statData?._rev!==rev) throw Error('unknown_revision');
    await writeStat(statData);
  }
  async function refreshLinked() {
    const {statData}=await link('link.stat');
    await writeStat(statData);
  }
  async function bind() {
    bound=chat();
    current=null;
    paint();
    notify();
    if(!bound) {
      notify('请先打开本卡的单人聊天。');
      return;
    }
    chatKey=save(bound);
    const head=await link('link.stat');
    const all=history(),last=anchorBefore(all,Infinity);
    if(last && head.statData?._rev!==last.mark.rev) await checkout(last.mark.rev);
    else await writeStat(head.statData);
    // 刷新可能发生在酒馆保存正文之后、写回修订号之前。只补收最后的完整原生回复。
    // 引擎按父修订、楼层、页号和操作去重，已落库的同一条不会再结算。
    const tail=all.at(-1);
    if(tail?.role==='assistant' && tail.message_id>0 && !tail.is_hidden && !mark(tail) &&
       parseReply(tail.swipes[tail.swipe_id]??'').found) await ingestMessage(tail.message_id);
    if(autoOpen && !frame) {
      autoOpen=false;
      await showMap();
    }
  }
  /** 收到或改动一条回复：拆出 <world_ops>，在它的父修订上结算。 */
  async function ingestMessage(messageId) {
    if(!bound || bound!==chat() || !current) return;
    const all=history();
    const item=all.find(x=>x.message_id===messageId);
    if(!item || item.role!=='assistant' || item.is_hidden) return;
    const swipeId=item.swipe_id,text=item.swipes[swipeId]??'',old=mark(item);
    if(old?.pageId) return refreshLinked();
    const parsed=parseReply(text);
    if(!messageId && !parsed.found) return;
    const textHash=digest(text),opsHash=hashOps(parsed.ops);
    if(old && Number.isSafeInteger(old.rev)) {
      if(old.textHash===textHash) return checkout(old.rev);
      if(old.opsHash===opsHash && old.found===parsed.found) {
        await setMark(messageId,swipeId,{...old,textHash});
        return checkout(old.rev);
      }
    }
    const baseRev=anchorBefore(all,messageId)?.mark.rev??0;
    const {statData,rev}=await link('ingest',{messageId,swipeId,baseRev,textHash,opsHash,ops:parsed.ops,
      found:parsed.found,issues:parsed.issues,prose:parsed.prose});
    // 如果等待入库时已经换页或编辑，随后的酒馆事件会选择正确的账本版本。
    if(messageAt(messageId)?.swipes[swipeId]!==text) return;
    await setMark(messageId,swipeId,{rev,baseRev,opsHash,textHash,found:parsed.found},statData);
    await writeStat(statData);
  }
  async function onSwiped(messageId) {
    const item=messageAt(messageId);
    if(!item || item.role!=='assistant') return;
    const m=mark(item);
    if(m && Number.isSafeInteger(m.rev)) return checkout(m.rev);
    // 尚未确认的空间提案没有结算修订，切换它只改变手记选页。
    if(m?.pageId) return;
    // 新页还没写完：回到这条消息的父修订。生成完成后由 MESSAGE_RECEIVED 接手。
    const all=history();
    const prior=anchorBefore(all,messageId);
    await checkout(prior?.mark.rev??0);
  }
  async function onDeleted() {
    const all=history();
    const prior=anchorBefore(all,Infinity);
    await checkout(prior?.mark.rev??0);
  }
  async function onSent(messageId) {
    const item=messageAt(messageId);
    if(!item || item.role!=='user' || !current) return;
    const order=parseConfirm(item.swipes[item.swipe_id],current.pending||[]);
    if(order) await confirm(order.id,order.accept,messageId);
  }
  /** 确认本身不触发生成；结果并入下一轮 hooks。 */
  async function confirm(id,accept,messageId) {
    if(!current?.pending?.some(p=>p.id===id)) return;
    const at=messageId??history().at(-1)?.message_id;
    const item=at!==undefined?messageAt(at):undefined;
    const baseRev=current._rev;
    const {statData:stat}=await link('confirm',{id,accept,baseRev});
    if(item) await setMark(at,item.swipe_id,{...(mark(item)||{}),rev:stat._rev,baseRev,source:'confirm'},stat);
    await writeStat(stat);
  }
  // ===== 状态条：在最新回复下方，可折叠 =====
  let painted;
  function paint() {
    painted?.remove();
    painted=undefined;
    if(!mounted || !current || current.where?.zone==='opening' && !current.pending?.length) return;
    const last=[...doc.querySelectorAll('#chat .mes[is_user="false"] .mes_block')].at(-1) || [...doc.querySelectorAll('#chat .mes:not([is_user="true"]) .mes_block')].at(-1);
    if(!last) return;
    const S=current,name=id=>S._names?.[id]||id;
    const box=doc.createElement('details');
    box.className='soul-status';
    box.open=!!S.pending?.length;
    const summary=doc.createElement('summary');
    const season={spring:'春',summer:'夏',autumn:'秋',winter:'冬'}[S.time.season]||S.time.season;
    const spot=[S.where.city,S.where.settlement,S.where.district,S.where.building].filter(Boolean);
    const place=(spot.length?spot:[S.where.wild?.regionId,...S.where.tags??[]].filter(id=>S._names?.[id])).map(name).join(' › ')||
      ({road:'旅途中',sea:'海上',underground:'地底',wild:'城外永夜'}[S.where.zone]??'');
    summary.textContent=['夜历 '+S.time.year+' 年'+season+'季第 '+S.time.day+' 日 '+S.time.clock,place].filter(Boolean).join(' · ');
    const body=doc.createElement('div');
    const row=doc.createElement('div');row.className='soul-row';
    const band={steady:'镇定',shaken:'动摇',danger:'危险',breaking:'濒临崩溃',nightmare:'梦魇'}[S.pc.sanity.band]||S.pc.sanity.band;
    for(const [label,text] of [['生命',S.pc.hp.cur+' / '+S.pc.hp.max],['体力',S.pc.stamina.cur+' / '+S.pc.stamina.max],['理智',band],
      ['封盏',(Math.round(S.pack.zhan)/100).toFixed(2).replace(/\.00$|(\.\d)0$/,'$1')+' 盏'],
      ['提灯',S.pack.lamp.kind?(S.pack.lamp.lit?'亮着，':'')+'余油 '+Math.round(S.pack.lamp.oilTicks/2)+' 小时':'未携带'],
      ['光照',{bright:'明亮',dim:'昏暗',dark:'黑暗',pitch:'漆黑'}[S.where.lit]||S.where.lit]]) {
      const cell=doc.createElement('span'),title=doc.createElement('small');
      title.textContent=label;cell.append(title,text);row.append(cell);
    }
    body.append(row);
    for(const v of (S.verdict||[]).filter(v=>!v.ok).slice(-4)) {
      const p=doc.createElement('div');p.className='soul-verdict';p.textContent=['未成立',opLabel(v.op),v.why].filter(Boolean).join(' · ');body.append(p);
    }
    if(S.pending?.length) {
      const box2=doc.createElement('div');box2.className='soul-pending';
      for(const p of S.pending) {
        const line=doc.createElement('div');
        // 有几项同时待定时附编号，旅人也能直接回一句「确认 cf.2」。
        line.textContent=p.say+'（'+(S.pending.length>1?p.id+'，':'')+p.expires+' 轮内有效）';
        const yes=doc.createElement('button');yes.type='button';yes.textContent='确认';
        const no=doc.createElement('button');no.type='button';no.textContent='取消';
        yes.onclick=()=>queue(()=>confirm(p.id,true));
        no.onclick=()=>queue(()=>confirm(p.id,false));
        const pair=doc.createElement('div');pair.append(yes,no);
        line.append(pair);box2.append(line);
      }
      body.append(box2);
    }
    box.append(summary,body);
    last.append(box);
    painted=box;
  }

  // ===== 地图（iframe）=====
  async function sync() {
    if (!channel || !mounted) return;
    const key = chat();
    if (!key || key!==boundChat) return disconnect();
    const ticket = ++revision;
    const saveId = save(key);
    if(ticket!==revision || key!==chat() || key!==boundChat) return;
    const all=history();
    const pages=new Map();
    for (const item of all) item.swipes_data.forEach((data,index)=>{
      const pageId=data?.soulWorld?.pageId;
      if (pageId) pages.set(pageId,{item,index});
    });
    // 地图对页只核对它发布的页。原生聊天和〔地图〕动作消息按修订锚点回溯，改动它们不必再问旅人。
    const visible=all.filter(item=>mark(item)?.pageId);
    const rows = visible.map(item => {
      const anchor = mark(item);
      const hash = fingerprint(item.role, item.swipes[item.swipe_id]);
      let broken=anchor.saveId!==saveId || anchor.hash!==hash;
      if (anchor.resume && !anchor.localOnly) {
        const source=pages.get(anchor.resume);
        const old=source && mark(source.item,source.index);
        if (!source || source.item.message_id>=item.message_id || old.saveId!==saveId ||
            old.hash!==fingerprint(source.item.role,source.item.swipes[source.index])) broken=true;
      }
      return { hash, pageId: anchor.pageId, broken, resume:anchor.resume };
    });
    if (ticket === revision && chat() === key && boundChat===key) channel?.postMessage({ op: 'rows', saveId, rows });
  }
  function refresh() {
    clearTimeout(timer);
    timer = setTimeout(() => sync().catch(() => disconnect()), 80);
  }
  function stop(requestId) {
    prepared.delete(requestId);
    if (active && active === requestId) {
      active = undefined;
      try {Promise.resolve(stopGenerationById(requestId)).catch(()=>{});} catch { /* 本地仍作废这一轮。 */ }
    }
  }
  function disconnect() {
    ++revision;
    returnWhenSaved?.disconnect();
    returnWhenSaved=undefined;
    clearTimeout(timer);
    clearTimeout(loading);
    opening=undefined;
    boundChat=undefined;
    prepared.clear();
    stop(active);
    channel?.postMessage({ op: 'disconnect' });
    channel?.close();
    channel = undefined;
    frame?.remove();
    frame = undefined;
    unmountMap?.();
    unmountMap=undefined;
    if (mounted) dock();
  }
  async function publish(page, key, saveId,requestId) {
    if (page.saveId !== saveId || page.pageId!==requestId || !prepared.has(requestId)) throw new Error();
    const {before,branchId,version}=prepared.get(requestId);
    prepared.delete(requestId);
    if(page.branchId!==branchId || page.version!==version) throw new Error();
    const target=channel;
    const hash = fingerprint('assistant', page.text);
    const question=digest(JSON.stringify([page.words||'',page.replyTo||'']));
    if (chat() !== key || !target || target!==channel || page.mode!=='tavern') throw new Error();
    const all = history();
    if(before!==revisionOf(all)) throw new Error();
    if(chat()!==key || target!==channel || key!==boundChat) throw new Error();
    if (all.some(item => item.swipes_data.some(data => data?.soulWorld?.pageId === page.pageId))) return;
    const last = all.at(-1);
    const previous = last && mark(last);
    const data = { soulWorld: {
      saveId, hash, question, branchId: page.branchId, pageId: page.pageId, actionId: page.actionId, version: page.version,
      ...(page.replyTo?{replyTo:page.replyTo}:{}),
      ...(Number.isSafeInteger(page.rev)?{rev:page.rev,baseRev:page.baseRev??0}:{}),
      ...(page.opsHash?{opsHash:page.opsHash}:{}),
    } };
    const sameOrigin=previous?.branchId===page.branchId ||
      (Number.isSafeInteger(page.baseRev) && previous?.baseRev===page.baseRev);
    if (previous?.saveId === saveId && sameOrigin &&
        previous.version === page.version && previous.actionId === page.actionId && previous.replyTo===page.replyTo && previous.question===question) {
      if (previous.resume) {
        data.soulWorld.resume=previous.resume;
        if (previous.localOnly) data.soulWorld.localOnly=true;
      }
      await setChatMessages([{
        message_id: last.message_id, swipe_id: last.swipes.length,
        swipes: [...last.swipes, page.text], swipes_data: [...last.swipes_data, data],
        swipes_info: [...last.swipes_info, {}],
      }]);
    } else {
      if (last && page.replyTo && previous?.pageId!==page.replyTo) {
        const selected=last.swipes_data.findIndex(data=>data?.soulWorld?.pageId===page.replyTo);
        if (selected>=0) {
          await setChatMessages([{message_id:last.message_id,swipe_id:selected}]);
          if (chat()!==key || target!==channel) throw new Error();
        } else {
          data.soulWorld.resume=page.replyTo;
          if (!all.some(row=>row.swipes_data.some(d=>d?.soulWorld?.pageId===page.replyTo)))
            data.soulWorld.localOnly=true;
        }
      }
      // 旅人在地图里说的话也写进聊天，原生历史与地图同一份。
      const words=String(page.words||'').trim();
      const tail=history().at(-1);
      if(words && !(tail?.role==='user' && tail.swipes[tail.swipe_id]===words))
        await createChatMessages([{ role: 'user', message: words }]);
      if(chat()!==key || target!==channel || key!==boundChat) throw new Error();
      await createChatMessages([{ role: 'assistant', message: page.text, data }]);
    }
    if (chat() === key && target===channel && key===boundChat) {
      await sync();
      await refreshLinked();
    }
  }
  /** 地图上的操作：插入或合并一条〔地图〕旅人动作消息，不自动生成（3.7）。 */
  async function mapAction(info) {
    // 重开聊天和原生回复均从当前 swipe 的锚点取父修订。只更新它的快照，不改正文或动作数。
    if(info?.silent===true || info?.text==='') {
      requireChat();
      if(!Number.isSafeInteger(info.rev) || info.statData?._rev!==info.rev ||
         info.statData._schema!==SCHEMA) throw Error('invalid_stat_data');
      const last=anchorBefore(history(),Infinity);
      if(last) {
        if(last.mark.rev!==info.baseRev && last.mark.rev!==info.rev) throw Error('stale_version');
        await setMark(last.item.message_id,last.item.swipe_id,{...last.mark,rev:info.rev},info.statData);
      }
      return writeStat(info.statData);
    }
    if(!info?.text) return;
    requireChat();
    const text=String(info.text).slice(0,300);
    const all=history(),tail=all.at(-1),tailMark=tail&&mark(tail);
    if(tail?.role==='user' && tailMark?.source==='map') {
      const merged=tail.swipes[tail.swipe_id]+'；'+text;
      const swipes=tail.swipes.map((s,i)=>i===tail.swipe_id?merged:s);
      const swipes_data=tail.swipes_data.map((d,i)=>i!==tail.swipe_id?d:{...d,stat_data:info.statData,soulWorld:{...tailMark,rev:info.rev,actions:(tailMark.actions||1)+1}});
      await setChatMessages([{message_id:tail.message_id,swipe_id:tail.swipe_id,swipes,swipes_data,swipes_info:tail.swipes_info}]);
    } else {
      await createChatMessages([{role:'user',message:'〔地图〕'+text,data:{stat_data:info.statData,soulWorld:{source:'map',rev:info.rev,baseRev:info.baseRev??0}}}]);
    }
    if(info.statData) await writeStat(info.statData);
    else await refreshLinked();
  }
  /** 地图叙述使用所选分支的现场、协议和前文，保留酒馆预设与原生聊天历史。 */
  async function narrate(data,active) {
    let prompt=String(data.prompt||'');
    const words=String(data.words||'').trim().toWellFormed();
    // story.ts 把本轮输入放在前文之后，game.ts 还可能在末尾追加来客资料。
    // 有输入时只从 user_input 发送一次，空输入保留引擎给出的承接说明。
    if(words) {
      const block='\n\n<旅人本轮>\n'+words+'\n</旅人本轮>';
      const at=prompt.lastIndexOf(block);
      if(at<0) throw Error('invalid_context');
      prompt=prompt.slice(0,at)+prompt.slice(at+block.length);
    }
    const note='本次从手记选中的现场和前文接续，其他版本只作旧稿。\n'+prompt;
    return withMapPrompt(note,()=>generate({generation_id:active,should_stream:false,...(words?{user_input:words}:{})}));
  }

  async function receive({ data, target:source }) {
    if (source!==channel || !data || !mounted) return;
    const key = chat();
    if (!key || key!==boundChat) return disconnect();
    if (data.op === 'ready') {
      clearTimeout(loading);
      if(current) channel.postMessage({op:'stat',statData:current});
      return refresh();
    }
    if (data.op === 'stop') {
      if (opening===data.requestId) opening=undefined;
      return stop(data.requestId);
    }
    const target = channel;
    const tag = data.tag;
    try {
      if (data.op==='generate') {
        if (active || opening) throw new Error();
        opening=data.requestId;
      }
      const saveId = save(key);
      if (!key || key !== chat() || data.saveId !== saveId || target !== channel) throw new Error();
      let value;
      if(data.op==='map_action') {
        return queue(async()=>{
          try {
            await mapAction(data);
            target.postMessage({tag});
          } catch(error) {
            target.postMessage({tag,error:'host_busy'});
            throw error;
          }
        });
      }
      if (data.op === 'generate') {
        if (active || !opening || opening!==data.requestId) throw new Error();
        const before=revisionOf(history());
        if(opening!==data.requestId || key!==chat() || target!==channel) throw new Error();
        opening=undefined;
        active = data.requestId;
        try {
          value = await narrate(data,active);
          if (active !== data.requestId || typeof value !== 'string' || key!==chat() || target!==channel) throw new Error();
          const after=revisionOf(history());
          if (active !== data.requestId || target!==channel || key!==chat()) throw new Error();
          if (before!==after) {
            // 同一端口先送达换页后的行号，再结束本轮，避免旧页预览在确认中途被撤换。
            clearTimeout(timer);
            await sync();
            target.postMessage({tag,error:'host_revised'});
            return;
          }
          prepared.clear();
          prepared.set(data.requestId,{before,branchId:data.branchId,version:data.version});
        } finally {
          if (active === data.requestId) active = undefined;
        }
      } else if (data.op === 'publish') {
        await publish(data.page, key, saveId,data.requestId);
      } else return;
      if (key !== chat() || target !== channel || key!==boundChat) throw new Error();
      target.postMessage({ tag, value });
    } catch {
      if (opening===data.requestId) opening=undefined;
      target?.postMessage({ tag, error: data.op === 'generate' ? 'model_failed' : 'host_busy' });
    }
  }

  async function showMap() {
    requireChat();
    if(frame || !current) return;
    boundChat=bound;
    const ticket=randomUUID(),origin=window.parent.location.origin;
    const created=doc.createElement('iframe');
    frame=created;
    created.id='soul-world';
    created.title='Soul Paradise';
    root.removeAttribute('data-floating');
    root.setAttribute('data-overlay','');
    doc.body.append(root);
    toggle.setAttribute('aria-expanded','true');
    caption.textContent='返回酒馆';
    glyph.setAttribute('d','M15 5.5 8.5 12l6.5 6.5');
    try {
      const cleanup=await mountMap(created,ticket,origin);
      if(!mounted || created!==frame) {cleanup?.();return;}
      unmountMap=cleanup;
      if(boundChat!==chat()) return disconnect();
      // srcdoc 的 load 可能先于纹理异步解码。子页装好消息监听器再发送专用端口。
      created.addEventListener('soul-map-listening',()=>{
        if(!mounted || created!==frame) return;
        if(boundChat!==chat()) return disconnect();
        stop(active);
        opening=undefined;
        prepared.clear();
        ++revision;
        channel?.close();
        const ports=new MessageChannel();
        channel=ports.port1;
        channel.onmessage=receive;
        created.contentWindow.postMessage({type:'soul-world-port',ticket},origin,[ports.port2]);
      });
      loading=setTimeout(()=>{
        if(frame!==created) return;
        disconnect();
        notify(messages.map_failed);
      },20000);
      root.append(created);
    } catch {
      if(frame===created) disconnect();
      throw Error('map_failed');
    }
  }
  toggle.onclick=()=>{
    // 等本次动作的聊天回执写完再销毁地图。切换角色或关闭整页仍由 disconnect 直接释放。
    const busy=frame?.contentDocument?.querySelector('main[aria-busy=true]');
    if(busy) {
      if(returnWhenSaved) return;
      caption.textContent='完成本次操作后返回';
      returnWhenSaved=new MutationObserver(()=>{
        if(busy.getAttribute('aria-busy')!=='true') disconnect();
      });
      returnWhenSaved.observe(busy,{attributes:true,attributeFilter:['aria-busy']});
      return;
    }
    if(frame) return disconnect();
    queue(async()=>{
      if(!current || bound!==chat()) await bind();
      if(current) await showMap();
    });
  };

  // ===== 酒馆事件 =====
  const listeners=[];
  function on(name,fn) {
    const event=tavern_events[name];
    if(!event) return;
    const listener=(...args)=>{if(mounted) fn(...args);};
    eventOn(event,listener);
    listeners.push([event,listener]);
  }
  on('MESSAGE_RECEIVED',id=>{refresh();queue(()=>ingestMessage(Number(id)));});
  on('GENERATION_ENDED',()=>{refresh();queue(async()=>{
    const last=history().at(-1);
    if(last?.role==='assistant' && !Number.isSafeInteger(mark(last)?.rev) && !mark(last)?.pageId) await ingestMessage(last.message_id);
  });});
  on('MESSAGE_SWIPED',id=>{refresh();queue(()=>onSwiped(Number(id)));});
  on('MESSAGE_EDITED',id=>{refresh();queue(()=>ingestMessage(Number(id)));});
  on('MESSAGE_UPDATED',()=>{refresh();paint();});
  on('MESSAGE_DELETED',()=>{refresh();queue(onDeleted);});
  on('MESSAGE_SWIPE_DELETED',()=>{refresh();queue(onDeleted);});
  on('MESSAGE_SENT',id=>{refresh();queue(()=>onSent(Number(id)));});
  on('CHARACTER_MESSAGE_RENDERED',()=>paint());
  on('USER_MESSAGE_RENDERED',()=>paint());
  on('WORLDINFO_UPDATED',checkBook);
  on('CHAT_CHANGED',()=>{
    const avatar=avatarOf(ctx());
    if(avatar && avatar!==cardAvatar) return release();
    ++epoch;
    bound='';
    current=null;
    setStat(undefined);
    disconnect();
    checkBook();
    queue(bind);
  });
  queue(bind);
  function release() {
    if(!mounted) return;
    mounted=false;
    ++epoch;
    window.removeEventListener('pagehide',release);
    clearTimeout(bookTimer);
    if(typeof eventRemoveListener==='function') for(const [event,listener] of listeners) {
      try {eventRemoveListener(event,listener);} catch { /* 助手已释放脚本 */ }
    }
    painted?.remove();
    disconnect();
    root.remove();
    setStat(undefined);
    dispose?.();
  }
  window.addEventListener('pagehide',release,{once:true});
  root.addEventListener('soul-world-release',release,{once:true});
  return release;
}
