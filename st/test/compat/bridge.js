// 酒馆助手角色卡脚本：正文 ↔ 游戏双向联动（L1）。
// 1) 原生聊天框照常聊天：酒馆按正常流程组装提示（原生历史、世界书与 SP·EJS 全部生效），每回合只生成一次。
// 2) 收到回复后拆出末尾 <world_ops>，交本地游戏结算（无本地服务时交内置精简引擎），回写 chat 变量 stat_data。
// 3) 每个 swipe 在楼层变量里记 {rev, baseRev, opsHash, textHash}；切页、编辑、删除时回到对应版本。
// 4) “进入世界”打开地图；地图上的操作以〔地图〕旅人动作消息回到聊天，叙述时不清空聊天历史。
(() => {
  const origin = 'http://127.0.0.1:47835';
  const DATA = /*__SOUL_DATA__*/null || {};
  const SCHEMA = 'soul.stat/1';
  const doc = window.parent.document;
  const root = doc.createElement('div');
  root.id = 'soul-paradise-world';
  doc.getElementById(root.id)?.dispatchEvent(new Event('soul-world-release'));
  const toggle = doc.createElement('button');
  toggle.type = 'button';
  toggle.setAttribute('aria-controls','soul-world');
  const caption=doc.createElement('span');
  const bookNote=doc.createElement('div');
  bookNote.setAttribute('role','status');
  bookNote.hidden=true;
  bookNote.textContent='世界书暂时为空。若刚导入，请等设置保存，保留草稿，再刷新酒馆打开本卡。';
  const gate=doc.createElementNS('http://www.w3.org/2000/svg','svg');
  const glyph=doc.createElementNS(gate.namespaceURI,'path');
  gate.setAttribute('viewBox','0 0 32 32');
  gate.setAttribute('aria-hidden','true');
  glyph.setAttribute('d','M16 1v4m0 22v4M1 16h5m20 0h5M5 21h22m-19 3h16M9 21V12l7-6 7 6v9m-10 0v-6q3-6 6 0v6M4 16a12 12 0 1 0 24 0 12 12 0 1 0-24 0');
  gate.append(glyph);
  toggle.append(gate,caption);
  const style=doc.createElement('style');
  style.textContent=`
    #soul-paradise-world{width:100%;background:#101420}
    #soul-paradise-world[data-overlay]{position:fixed;inset:0;z-index:10002;display:flex;flex-direction:column;height:100dvh}
    #soul-paradise-world[data-floating]{position:fixed;bottom:58px;left:12px;width:auto;z-index:10002}
    #soul-paradise-world [role=status]{padding:6px 12px;font:14px/1.5 sans-serif;color:#ffe0b4;white-space:normal}
    #soul-paradise-world[data-overlay] [role=status],#soul-paradise-world [hidden]{display:none}
    #soul-paradise-world button{display:flex;align-items:center;justify-content:center;gap:10px;margin:0;width:100%;
      color:#e2ebff;background:linear-gradient(90deg,#101420,#1c263c,#101420);border:0;border-block:1px solid #485470;
      font:600 15px/1.3 "Songti SC","SimSun",serif;letter-spacing:.12em;min-height:44px;padding:5px 12px;cursor:pointer}
    #soul-paradise-world button:hover,#soul-paradise-world button:focus-visible{background:#263750;outline:1px solid #b5d3ff;outline-offset:-3px}
    #soul-paradise-world svg{width:25px;height:25px;fill:none;stroke:#ecc58e;stroke-width:1.3}
    #soul-paradise-world iframe{border:0;width:100%;flex:1;min-height:0;background:#101420}
    .soul-status{margin:6px 0 2px;border:1px solid #485470;border-radius:6px;background:#141a28;color:#dfe7f7;font:13px/1.6 sans-serif}
    .soul-status>summary{cursor:pointer;padding:4px 10px;color:#ecc58e;list-style:none}
    .soul-status>div{padding:2px 10px 8px}
    .soul-status .soul-row{display:flex;flex-wrap:wrap;gap:4px 14px}
    .soul-status .soul-pending{margin-top:6px;padding-top:6px;border-top:1px dashed #485470}
    .soul-status .soul-pending button{margin:2px 6px 2px 0;padding:2px 10px;border:1px solid #8aa0c8;border-radius:4px;background:#1f2a40;color:#e2ebff;cursor:pointer}
    .soul-status .soul-verdict{opacity:.8;font-size:12px}
    .soul-status .soul-warn{color:#ffb4a0}
    details.soul-ops{opacity:.7;font-size:12px}
  `;
  root.append(style,bookNote,toggle);
  function dock() {
    caption.textContent='进入世界';
    toggle.setAttribute('aria-expanded','false');
    root.removeAttribute('data-overlay');
    const bar=doc.getElementById('form_sheld');
    root.toggleAttribute('data-floating',!bar);
    if (root.parentNode!==(bar || doc.body)) (bar || doc.body).prepend(root);
  }
  dock();

  let frame, channel, active, timer, loading, revision = 0, mounted = true;
  let opening,boundChat;
  const prepared=new Map();
  const ctx = () => window.parent.SillyTavern.getContext();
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
    const avatar = context.characters[context.characterId]?.avatar;
    return name && avatar && !context.groupId ? JSON.stringify([window.parent.location.origin, avatar, name]) : '';
  }
  async function digest(text) {
    const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
    return Array.from(new Uint8Array(bytes), n => n.toString(16).padStart(2, '0')).join('');
  }
  const save = key => digest(key).then(result => 'st_' + result);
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

  // ===== 正文解析（与 src/world/narrative-sync.ts 的 parseReply 同一规则）=====
  const OPS_BLOCK=/<world_ops>([\s\S]*?)(?:<\/world_ops>|$)/giu;
  function parseReply(text) {
    const source=String(text??'').replace(/\r\n?/g,'\n');
    const blocks=[...source.matchAll(OPS_BLOCK)];
    const prose=source.replace(OPS_BLOCK,'').replace(/\n{3,}/g,'\n\n').trim();
    if(!blocks.length) return {prose,ops:[],found:false,issues:['missing']};
    const raw=blocks.at(-1)[1].trim().replace(/^`{3}(?:json)?\s*/iu,'').replace(/\s*`{3}$/u,'');
    let parsed;
    for(const attempt of [raw||'[]',raw.replace(/[“”]/gu,'"').replace(/,\s*([\]}])/g,'$1')]) {
      try {parsed=JSON.parse(attempt);break;} catch {/* 再试宽松写法 */}
    }
    if(parsed===undefined) return {prose,ops:[],found:true,issues:['unparsable']};
    const list=Array.isArray(parsed)?parsed:[parsed];
    return {prose,ops:list.filter(v=>v && typeof v==='object' && typeof v.op==='string').slice(0,32),found:true,issues:[]};
  }
  const stableOps=ops=>JSON.stringify(ops.map(op=>Object.fromEntries(Object.keys(op).sort().map(k=>[k,op[k]]))));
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
  function readStat() {
    try {const v=variables().stat_data;return v && v._schema===SCHEMA?v:null;} catch {return null;}
  }
  async function writeStat(stat) {
    if(!stat || stat._schema!==SCHEMA) return;
    // 断线重开时更新聊天镜像，不覆盖可直接回到的原楼账本锚点。
    if(mode==='tavern' && stat._mode==='linked') stat={...stat,_mode:'tavern'};
    current=stat;
    try {
      if(typeof updateVariablesWith==='function') await updateVariablesWith(vars=>({...vars,stat_data:stat}),chatScope);
      else if(typeof replaceVariables==='function') await replaceVariables({...variables(),stat_data:stat},chatScope);
    } catch {/* 变量接口不可用时仍以内存为准 */}
    paint();
  }
  /** 给某楼某页记锚点，可附降级快照。不改正文。 */
  async function setMark(messageId,swipeId,anchor,snapshot) {
    const item=messageAt(messageId);
    if(!item) return;
    const swipes_data=item.swipes_data.map((d,i)=>i!==swipeId?d:{...d,soulWorld:anchor,...(snapshot?{stat_data:snapshot}:{})});
    await setChatMessages([{message_id:messageId,swipe_id:item.swipe_id,swipes:item.swipes,swipes_data,swipes_info:item.swipes_info}],{refresh:'none'});
  }

  // ===== 与本地服务通信 =====
  // 地图打开时走同源的地图页（host.js 代转），否则直接请求本机端口（文本请求，无需预检）。
  let linkSeq=0;
  const linkWaiters=new Map();
  function viaChannel(request) {
    return new Promise((resolve,reject)=>{
      const tag='link-'+(++linkSeq);
      const timeout=setTimeout(()=>{linkWaiters.delete(tag);reject(Error('timeout'));},12000);
      linkWaiters.set(tag,{resolve:v=>{clearTimeout(timeout);resolve(v);},reject:e=>{clearTimeout(timeout);reject(e);}});
      channel.postMessage({op:'link',tag,request});
    });
  }
  async function link(op,payload={}) {
    const request={op,...payload};
    if(channel) return viaChannel(request);
    const response=await fetch(origin+'/api',{method:'POST',headers:{'Content-Type':'text/plain;charset=UTF-8'},
      body:JSON.stringify(request),signal:AbortSignal.timeout(op==='ingest'||op==='adopt'?12000:4000)});
    const result=await response.json();
    if(!response.ok) throw Error(result?.error||'link_failed');
    return result;
  }

  // ===== 纯酒馆降级：精简引擎（3.9）=====
  const mini=(()=>{
    const SEASONS=['spring','summer','autumn','winter'];
    // uid 5 物价标尺压缩版（厘）。注册表数据随卡注入时以数据为准。
    const P={meal:[120,150],soup:[120,150],bread:[3,8],tea:[20,60],coffee:[30,80],ale:[10,40],wine:[300,5000],cake:[300,1200],
      inn:[100,200],bunk:[40,70],oil:[100,100],lamp:[400,600],stake:[1500,3000],ticket:[600,2500],letter:[100,300],news:[5,15],
      bandage:[30,60],medicine:[80,300],lead:[25,40],ammo:[25,40],shot:[150,250],revolver:[6000,12000],rifle:[6000,12000],
      gun:[2000,4500],sword:[2000,4500],blade:[1200,4500],knife:[150,600],coat:[300,1500],cloak:[300,1500],ward:[800,1500],
      bath:[60,200],spa:[150,600],show:[100,400],book:[80,600],map:[200,1500],rope:[30,80],tool:[100,500]};
    const TIER_HOME=[[3000000,9000000],[9000000,20000000],[20000000,45000000],[50000000,90000000],[120000000,300000000]].map(r=>r.map(x=>x/100));
    const OPS=Object.fromEntries((DATA.ops||[]).map(o=>[o.op,o.tier]));
    const tierOf=op=>OPS[op]??({face:0,npc:0,note:0,rumor:0,attitude:0,detail:0,mood:0,memory:0,
      buy_home:2,sell_home:2,renovate:2,sign:2,convert:2,second_faith:2,bet_big:2,voyage:2,surgery:2,plant:2,unplant:2,kill:2,relic_bind:2}[op]??1);
    const mid=r=>Math.round((Number(r[0])+Number(r[1]))/2);
    const clone=x=>JSON.parse(JSON.stringify(x));
    const rows=key=>Array.isArray(DATA[key])?DATA[key]:[];
    const find=(key,id)=>rows(key).find(r=>(Array.isArray(r)?r[0]:r.id)===id);
    const cityOf=S=>rows('cities').find(c=>c.id===S.where.city);
    const deityOf=id=>rows('deities').find(d=>d.id===id);
    const raceOf=id=>rows('races').find(r=>r.id===id);
    const bandOf=(cur,cap)=>{const r=cap>0?Math.max(0,cur)/cap:0;return r>=.7?'steady':r>=.45?'shaken':r>=.25?'danger':r>=.1?'breaking':'nightmare';};
    const clock=(tick,extra)=>String(Math.floor(tick/2)).padStart(2,'0')+':'+String(tick%2*30+extra).padStart(2,'0');
    const offset=S=>Number(S.time.clock.slice(3))%30;
    const money=li=>(Math.round(li)/100).toFixed(2).replace(/\.00$|(\.\d)0$/,'$1')+' 盏';
    function blank() {
      const cities=rows('cities'),races=rows('races'),lineages=races.flatMap(r=>r.lineages||[]);
      const names=Object.fromEntries([...cities,...races,...lineages].map(r=>[r.id,r.name]));
      return {_schema:SCHEMA,_rev:0,_base:0,_mode:'tavern',_engine:DATA.engine||'mini',_anchor:{messageId:-1,swipeId:0},
        time:{year:400,season:'spring',day:1,tick:14,clock:'07:00',clockCity:'',light:'day',weather:{kind:'clear',intensity:0,indoor:false}},
        where:{zone:'opening',nation:null,city:null,settlement:null,district:null,building:null,room:null,wild:null,lit:'bright',observed:true,civic:true,loreUids:[],tags:[]},
        pc:{name:'',race:'',lineage:null,hp:{cur:10,max:10},stamina:{cur:6,max:6},sanity:{cur:80,cap:100,base:100,band:'steady'},
          hunger:{mealsToday:0,debt:0,diet:'meals'},wounds:[],faith:{primary:null,depth:{},marks:[],readerMark:false,imprints:[],backlash:null},
          skills:{},licenses:[],rep:{},expression:'neutral'},
        pack:{zhan:0,coins:{},jug:{stored:0,capacity:500},lamp:{kind:'',oilTicks:0,lit:false},weapons:[],items:[],relics:[]},
        assets:{homes:[],bills:[],contracts:[],debts:[],bets:[],courses:[]},
        party:[],present:[],quests:[],world:{cities:{},news:[],nightKings:[],secrets:[]},hooks:[],verdict:[],pending:[],
        _names:names,_ids:{cities:cities.map(c=>c.id),races:races.map(r=>r.id),lineages:lineages.map(l=>l.id)},_notes:[]};
    }
    const index=S=>Number(cityOf(S)?.priceIndex||S.world.cities?.[S.where.city]?.priceIndex||1);
    function priceOf(S,id) {
      for(const key of ['items','weapons','ammo']) {const r=find(key,id);if(r) return Math.round(r[2]*index(S));}
      const name=String(S._names?.[id]||'')+' '+String(id);
      const hit=Object.keys(P).find(k=>name.toLowerCase().includes(k));
      return Math.round(mid(hit?P[hit]:[80,200])*index(S));
    }
    const nameOf=(S,id)=>S._names?.[id]||String(id);
    function pay(S,li,why) {
      if(!Number.isSafeInteger(li)||li<0)return '金额须为非负整数厘';
      if(S.pack.zhan<li) return '封盏不足：'+why+'需 '+money(li)+'，现有 '+money(S.pack.zhan);
      S.pack.zhan-=li;return '';
    }
    function lightLevel(S) {
      const w=S.where,outside=w.zone==='wild'||w.zone==='road'&&!w.civic;
      if(!outside && (w.civic || S.time.light==='day')) return 'bright';
      return S.pack.lamp.lit?'dim':w.zone==='underground'?'pitch':'dark';
    }
    function newDay(S,R) {
      const h=S.pc.hunger;
      const diet=raceOf(S.pc.race)?.diet||h.diet||'meals';
      if(diet==='meals' && h.mealsToday<3) {h.debt+=3-h.mealsToday;R.hooks.push({id:'h.hunger',kind:'hunger',must:h.debt>=3,text:'昨天少吃了 '+(3-h.mealsToday)+' 顿，饥饿在拖慢旅人'});}
      h.mealsToday=0;
      for(const r of S.pack.relics) r.usedToday=false;
      if(h.debt>=3) {S.pc.stamina.cur=Math.max(0,S.pc.stamina.cur-1);S.pc.sanity.cur-=3;}
      if(++S.time.day>30) {S.time.day=1;const i=SEASONS.indexOf(S.time.season);S.time.season=SEASONS[(i+1)%4];if(i===3) S.time.year++;}
    }
    function pass(S,R,minutes,{rest=false}={}) {
      // 与本机钟相同，每满半小时才推进耗油、饥饿和伤口。保留上笔不足半小时的余数。
      const elapsed=offset(S)+Math.round(minutes);
      if(!Number.isSafeInteger(elapsed)||elapsed<0)throw Error('时长无效');
      const steps=Math.floor(elapsed/30);
      for(let i=0;i<steps;i++) {
        if(++S.time.tick>=48) {S.time.tick=0;newDay(S,R);}
        if(S.pack.lamp.lit && --S.pack.lamp.oilTicks<=0) {S.pack.lamp.oilTicks=0;S.pack.lamp.lit=false;R.hooks.push({id:'h.oil',kind:'light',must:true,text:'提灯的油烧干了，灯灭了'});}
        const lit=lightLevel(S);
        if(!S.where.civic) {
          if(i%2===0) S.pc.sanity.cap=Math.max(20,S.pc.sanity.cap-1);
          if(lit==='dark'||lit==='pitch') S.pc.sanity.cur-=1;
        } else if(rest) {
          S.pc.sanity.cap=Math.min(S.pc.sanity.base,S.pc.sanity.cap+2);
          S.pc.sanity.cur=Math.min(S.pc.sanity.cap,S.pc.sanity.cur+1);
        }
        for(const w of S.pc.wounds) if(w.bleeding && !w.treated) S.pc.hp.cur=Math.max(0,S.pc.hp.cur-(w.grade>=3?1:i%2));
      }
      S.time.clock=clock(S.time.tick,elapsed%30);
      const hour=S.time.tick/2;
      S.time.light=!S.where.civic?'eternal':hour>=6&&hour<18?'day':hour>=18&&hour<19.5||hour>=5&&hour<6?'dusk':'night';
      S.where.lit=lightLevel(S);
    }
    const ok=(why='')=>[true,why],no=why=>[false,why];
    /** 进城：位置、语感、按需世界书与本城可用 id 全部取自随卡注入的数据。 */
    function enterCity(S,city) {
      const w=S.where;
      w.city=city.id;w.nation=city.nation||null;w.zone='city';w.settlement=null;w.district=w.building=w.room=null;w.wild=null;
      w.civic=true;w.observed=true;w.loreUids=[...(city.loreUids||[])];if(city.style) w.style=city.style;else delete w.style;
      S.time.clockCity=city.id;S._names[city.id]=city.name+'（'+city.alias+'）';
      const local=(key,test)=>rows(key).filter(r=>Array.isArray(r)&&(!test||test(r))).map(r=>r[0]);
      const facKinds=new Set((city.buildings||[]).flatMap(b=>Array.isArray(b[3])?b[3]:[]));
      const cityProps=local('properties',r=>r[2]===city.id);
      // 按所在城市过滤并全量写入，不设跨城固定条数截断（R9-3）。
      const ids={
        places:[...(city.districts||[]).map(r=>r[0]),...(city.buildings||[]).map(r=>r[0]),...cityProps],
        goods:local('items',r=>!Array.isArray(r[4])||!r[4].length||r[4].includes(city.id)),
        jobs:local('jobs',r=>!Array.isArray(r[4])||!r[4].length||r[4].includes(city.id)),
        courses:local('courses',r=>r[6]?r[6]===city.id:String(r[0]).startsWith(city.id+'.')),
        properties:cityProps,
        games:local('games',r=>r[5]?r[5]===city.id:String(r[0]).startsWith(city.id+'.')),
        facilities:local('facilities',r=>!facKinds.size||!r[4]||facKinds.has(r[4])),
        lines:local('lines',r=>Array.isArray(r[4])&&r[4].includes(city.id)),
        deities:rows('deities').map(d=>d.id),spells:rows('spells').map(x=>x.id),
      };
      S._ids={...(S._ids||{}),...ids};
      for(const r of [...(city.districts||[]),...(city.buildings||[])]) S._names[r[0]]=r[1];
      const wanted=new Set(Object.values(ids).flat());
      for(const key of ['items','jobs','courses','properties','games','facilities','lines']) for(const r of rows(key)) if(Array.isArray(r)&&wanted.has(r[0])) S._names[r[0]]=r[1];
      for(const d of rows('deities')) S._names[d.id]=d.name;
      for(const x of rows('spells')) S._names[x.id]=x.name;
    }
    const person=(S,who)=>S.present.find(p=>p.id===who)||S.party.find(p=>p.id===who);
    const witnessed=S=>S.where.tags.includes('witness')||[...S.present,...S.party]
      .some(p=>p.talkable!==false&&!S.where.tags.includes('averted:'+p.id));
    const H={
      face(S,o){const e=String(o.expression||'neutral');if(o.who==='pc'||o.who==='self'){S.pc.expression=e;return ok();}const p=person(S,o.who);if(!p) return no('不在场：'+o.who);p.expression=e;return ok();},
      npc(S,o){const id=o.id&&o.id!=='new'?o.id:'npc.g.'+(S._rev+1).toString(36)+S.present.length;
        const row={id,name:String(o.name),role:String(o.role||''),race:String(o.race||''),attitude:Number(o.attitude||0),expression:'neutral',talkable:true,secretTag:null};
        S.present=[...S.present.filter(p=>p.id!==id),row].slice(-12);S.where.observed||=witnessed(S);S._names[id]=row.name;return ok('已登记 '+id);},
      note(S,o){S._notes=[...(S._notes||[]),String(o.text)].slice(-8);return ok();},
      rumor(S,o){S._notes=[...(S._notes||[]),'传闻：'+String(o.text)].slice(-8);return ok();},
      attitude(S,o){const p=person(S,o.who);if(!p) return no('不在场：'+o.who);p.attitude=Math.max(-3,Math.min(3,(p.attitude||0)+Math.sign(Number(o.delta)||0)));return ok();},
      detail(S,o){S.where.tags=[...S.where.tags.filter(t=>!t.startsWith(o.part+'：')),o.part+'：'+o.text].slice(-10);return ok();},
      mood(S,o){const p=S.party.find(p=>p.id===o.who);if(p) p.mood=String(o.mood);return p?ok():no('不是同伴');},
      memory(S,o){S._notes=[...(S._notes||[]),nameOf(S,o.who)+'记得：'+o.text].slice(-8);return ok();},
      begin(S,o,R){
        if(S.where.zone!=='opening') return no('旅程已经开始');
        const city=o.city?rows('cities').find(c=>c.id===o.city||c.name===o.city||c.alias===o.city):null;
        if(o.city && rows('cities').length && !city) return no('没有这座城：'+o.city);
        if(city) enterCity(S,city);
        else {S.where.zone=o.city?'city':'settlement';S.where.city=o.city?String(o.city):null;S.where.settlement=o.city?null:String(o.settlement||'gen.s.custom');
          S.where.civic=true;S.where.observed=true;if(o.settlement) S._names[S.where.settlement]=String(o.settlement);}
        S.where.lit='bright';
        S.pc.name=String(o.name||'');S.pc.race=String(o.race||'');S.pc.lineage=o.lineage?String(o.lineage):null;
        const race=raceOf(S.pc.race);
        if(race){S.pc.hp.max=S.pc.hp.cur=10+(race.hp||0);S.pc.sanity.base=S.pc.sanity.cap=100+(race.sanity||0);S.pc.hunger.diet=race.diet||'meals';if(race.lore!=null) S.where.loreUids.push(race.lore);}
        if(o.deity){S.pc.faith.primary=String(o.deity);S.pc.faith.depth[o.deity]=1;const d=deityOf(o.deity);if(d?.lore!=null) S.where.loreUids.push(d.lore);}
        S.pack.zhan=3000;S.pack.jug={stored:300,capacity:500};S.pack.lamp={kind:'lamp.brass',oilTicks:16,lit:false};S.pack.items=[{id:'itm.bandage',n:2}];
        S._names['itm.bandage']='绷带';S._names['lamp.brass']='黄铜提灯';
        R.hooks.push({id:'h.begin',kind:'opening',must:true,text:'旅程从这里开始：写出旅人睁眼时的第一幕'});
        return ok();},
      move(S,o,R){const to=String(o.to);
        const known=[...(cityOf(S)?.districts||[]),...(cityOf(S)?.buildings||[])].find(r=>r[0]===to||r[1]===to);
        if(known) S._names[known[0]]=known[1];
        if(known && known[0]!==to) return H.move(S,{...o,to:known[0]},R);
        if(/\.i\./.test(to)) S.where.room=to;
        else if(/\.b\.|\.p\./.test(to)){S.where.building=to;S.where.room=null;}
        else if(/\.d\./.test(to)){S.where.district=to;S.where.building=null;S.where.room=null;}
        else if(rows('cities').some(c=>c.id===to)) return no('跨城请买票（ticket）');
        else {S.where.tags=[to,...S.where.tags.filter(t=>t!==to)].slice(0,10);S.where.building=null;S.where.room=null;}
        S.where.zone=S.where.room||S.where.building?'interior':S.where.city?'city':S.where.zone;
        pass(S,R,15);return ok();},
      talk(S,o,R){if(!person(S,o.who)) return no('不在场：'+o.who);pass(S,R,10);return ok();},
      time(S,o,R){pass(S,R,Number(o.minutes)||10);return ok();},
      eat(S,o,R){const li=priceOf(S,o.kind||'meal');const err=pay(S,li,'一餐');if(err) return no(err);
        const h=S.pc.hunger;if(h.debt>0) h.debt--;else h.mealsToday++;S.pc.stamina.cur=Math.min(S.pc.stamina.max,S.pc.stamina.cur+1);pass(S,R,30);return ok('花去 '+money(li));},
      rest(S,o,R){const until=o.until?((o.until==='dawn'?12:14)-S.time.tick+48)%48||48:0;const minutes=until?until*30-offset(S):Number(o.minutes)||30;
        pass(S,R,minutes,{rest:true});if(minutes>=120){S.pc.stamina.cur=S.pc.stamina.max;S.pc.hp.cur=Math.min(S.pc.hp.max,S.pc.hp.cur+1);}return ok();},
      buy(S,o,R){const n=Number(o.n||1),li=priceOf(S,o.item)*n;const err=pay(S,li,nameOf(S,o.item));if(err) return no(err);
        const row=S.pack.items.find(i=>i.id===o.item);if(row) row.n+=n;else S.pack.items.push({id:String(o.item),n});pass(S,R,10);return ok('花去 '+money(li));},
      sell(S,o,R){const row=S.pack.items.find(i=>i.id===o.item);const n=Math.min(Number(o.n||1),row?.n||0);if(!n) return no('身上没有 '+nameOf(S,o.item));
        row.n-=n;if(!row.n) S.pack.items=S.pack.items.filter(i=>i!==row);const li=Math.round(priceOf(S,o.item)*n*.5);S.pack.zhan+=li;pass(S,R,10);return ok('得到 '+money(li));},
      give(S,o){if(!person(S,o.who)) return no('不在场：'+o.who);
        const li=o.zhan!=null?Math.round(Number(o.zhan)*100):Number(o.amount??0);
        const n=Number(o.n??1),row=o.item&&S.pack.items.find(i=>i.id===o.item);
        if(o.item&&(!row||!Number.isSafeInteger(n)||n<1||row.n<n)) return no('物品不足');
        if(!li&&!row) return no('没有可赠送的物品或封盏');
        const err=pay(S,li,'赠予');if(err)return no(err);
        if(row){row.n-=n;if(!row.n)S.pack.items=S.pack.items.filter(i=>i!==row);}
        return ok();},
      work(S,o,R){const job=find('jobs',o.job);const shifts=Number(o.shifts||1);const wage=job?job[2]:mid([300,450]);const ticks=job?job[3]:8;
        if(S.pc.stamina.cur<shifts) return no('体力不够再做 '+shifts+' 班');pass(S,R,ticks*30*shifts);S.pc.stamina.cur-=shifts;S.pack.zhan+=wage*shifts;return ok('工钱 '+money(wage*shifts));},
      study(S,o,R){const c=find('courses',o.course);let row=S.assets.courses.find(x=>x.id===o.course);
        if(!row){const fee=c?c[2]:mid([1500,12000]);const err=pay(S,fee,'学费');if(err) return no(err);row={id:String(o.course),attended:0,of:c?c[3]:6};S.assets.courses.push(row);}
        if(row.attended>=row.of) return no('课时已经上完，可以去考试');row.attended++;pass(S,R,(c?c[4]:4)*30);return ok('第 '+row.attended+'/'+row.of+' 课');},
      exam(S,o,R){const row=S.assets.courses.find(x=>x.id===o.course);if(!row) return no('还没选这门课');if(row.attended<row.of) return no('课时不够');
        pass(S,R,120);const c=find('courses',o.course);const passMark=c?c[5]:60;const score=40+Math.round(Math.random()*40)+row.attended*3;
        if(score<passMark) return ok('没考过（'+score+'/'+passMark+'），可以补课再考');S.pc.licenses.push(String(o.course)+'.cert');S.assets.courses=S.assets.courses.filter(x=>x!==row);return ok('考过了（'+score+'）');},
      gamble(S,o,R){const g=find('games',o.game);const li=o.stake!=null||o.amount!=null?Math.round(Number(o.stake??o.amount)):Math.round(Number(o.zhan||0)*100);
        if(!li) return no('请写明押注金额');
        if(g && (li<g[2]||li>g[3])) return no('这桌的注码在 '+money(g[2])+'–'+money(g[3]));const err=pay(S,li,'押注');if(err) return no(err);
        const edge=g?g[4]:.05;const win=Math.random()<(1-edge)/2;if(win) S.pack.zhan+=li*2;pass(S,R,20);return ok(win?'赢了 '+money(li):'输了 '+money(li));},
      rent(S,o,R){const p=find('properties',o.property);const nights=Number(o.nights||1);const li=(p&&p[4]?p[4]:mid([100,200]))*(p&&p[5]==='week'?Math.ceil(nights/7):nights);
        const err=pay(S,li,'租金');if(err) return no(err);S.assets.homes=[...S.assets.homes.filter(h=>h.id!==o.property),{id:String(o.property),tenure:'rent',until:S.time.year+'-'+S.time.season+'-'+Math.min(30,S.time.day+nights),mods:[]}];
        pass(S,R,10);return ok('花去 '+money(li));},
      service(S,o,R){const f=find('facilities',o.facility)||find('facilities',o.service);const li=f?f[2]:priceOf(S,o.facility);const err=pay(S,li,'服务');if(err) return no(err);
        pass(S,R,(f?f[3]:2)*30,{rest:true});S.pc.sanity.cur=Math.min(S.pc.sanity.cap,S.pc.sanity.cur+3);S.pc.stamina.cur=Math.min(S.pc.stamina.max,S.pc.stamina.cur+1);return ok('花去 '+money(li));},
      treat(S,o,R){const w=S.pc.wounds.find(w=>!w.treated&&(!o.part||w.part===o.part));if(!w) return no('没有需要处理的伤');
        const band=S.pack.items.find(i=>/bandage|绷带/.test(i.id+nameOf(S,i.id)));if(band){band.n--;if(!band.n) S.pack.items=S.pack.items.filter(i=>i!==band);}
        w.treated=true;w.bleeding=false;pass(S,R,20);return ok(band?'用掉一卷绷带':'没有绷带，只能草草止血');},
      light(S,o){if(!S.pack.lamp.kind) return no('没有提灯');if(o.on && S.pack.lamp.oilTicks<=0) return no('灯油烧干了');S.pack.lamp.lit=!!o.on;S.where.lit=lightLevel(S);return ok();},
      cast(S,o,R){const w=S.where;
        const spell=rows('spells').find(s=>s.id===o.spell),scale=spell?.tiers[Number(o.tier??1)-1];
        if(!scale||!(scale[1]>0))return no('找不到这项黑暗观测术或规模');
        const self=['back','eyes','close_eyes','turn_back','闭眼','背身'].includes(String(o.technique||'')) && w.tags.includes('self_observed');
        const corner=o.technique==='corner' && w.tags.includes('dark_corner') && w.tags.includes('corner_hidden');
        if(!(corner||w.lit==='pitch'||w.lit==='dark'&&spell.maxLight!=='pitch'))return no('有光，黑暗观测魔法无法成形（铁律一）');
        if(w.tags.includes('watched_origin')||!corner&&(witnessed(S)||w.observed&&!self))return no('有人看着，混沌已经被观测（铁律一）');
        const [power,sanity,anomaly]=scale;
        const cost=Math.max(1,Math.ceil(sanity*(1+anomaly*.25)*(raceOf(S.pc.race)?.sorceryDrain??1)*Math.max(.2,1-(S.pc.skills.occult||0)*.02)));
        if(S.pc.sanity.cur<cost) return no('理智撑不住这次施法');S.pc.sanity.cur-=cost;
        const mul=w.civic?Math.min(.4,spell.civicMul):1;pass(S,R,5);
        R.hooks.push({id:'h.cast',kind:'magic',must:true,text:'施法成形，强度 '+Math.round(power*mul*10)/10+(w.civic?'（城内效力大减）':'')+'，旅人付出了理智'});
        return ok('理智 -'+cost+'（铁律三）');},
      pray(S,o,R){const d=deityOf(o.deity);const race=raceOf(S.pc.race);
        if(d?.forbiddenRaces?.includes(S.pc.race)||race?.forbidden?.includes(o.deity)) return no('这位受祷者不接受旅人的种族');
        const cost=d?.costs?.pray??2;S.pc.sanity.cur-=cost;pass(S,R,10);
        const depth=S.pc.faith.depth;const others=Object.keys(depth).filter(k=>k!==o.deity&&depth[k]>0);
        const jealous=id=>deityOf(id)?.jealous!==false;
        if(others.length && jealous(o.deity) && others.some(jealous)){S.pc.faith.backlash='多神反噬：'+[o.deity,...others].map(x=>nameOf(S,x)).join('与');S.pc.sanity.cur-=10;S.pc.hp.cur=Math.max(0,S.pc.hp.cur-2);
          R.hooks.push({id:'h.backlash',kind:'faith',must:true,text:'同时向几位受祷者祈祷招来了反噬'});}
        if(d?.requiresMark && !S.pc.faith.marks.includes(d.requiresMark) && !S.pc.faith.readerMark) return ok('祈祷没有得到回应');
        depth[o.deity]=Math.max(1,depth[o.deity]||0);S.pc.faith.primary??=String(o.deity);return ok('理智 -'+cost);},
      use_relic(S,o,R){const r=S.pack.relics.find(x=>x.id===o.relic);if(!r) return no('身上没有这件遗物');const def=find('relics',o.relic);
        if(r.usedToday && (def?def[2]:1)<=1) return no('今天已经用过（每日 '+(def?def[2]:1)+' 次）');r.usedToday=true;S.pc.sanity.cur-=2;pass(S,R,5);
        R.hooks.push({id:'h.relic',kind:'relic',must:true,text:nameOf(S,o.relic)+'的规则生效了，按它的代价写'});return ok();},
      use_item(S,o,R){const row=S.pack.items.find(i=>i.id===o.item);if(!row) return no('身上没有 '+nameOf(S,o.item));row.n--;if(!row.n) S.pack.items=S.pack.items.filter(i=>i!==row);pass(S,R,5);return ok();},
      appraise(S,o,R){const r=S.pack.relics.find(x=>x.id===(o.relic||o.item));if(!r) return no('没有要鉴定的遗物');const err=pay(S,Math.round(mid([200,800])*index(S)),'鉴定');if(err) return no(err);
        r.appraised=true;r.fake=Math.random()<.15;pass(S,R,60);return ok(r.fake?'鉴定结果：赝品':'鉴定结果：真品');},
      ticket(S,o,R){if(o.action==='refund') return no('纯酒馆模式下退票需要本地服务');
        const line=find('lines',o.line);let dest=o.to;
        if(!dest&&line&&Array.isArray(line[4])){
          if(S.where.city&&!line[4].includes(S.where.city)) return no('当前城市不在这条线路上');
          const others=[...new Set(line[4].filter(p=>p&&p!==S.where.city))];
          if(others.length===1) dest=others[0];
          else if(others.length>1) return no('该线路有多个可达站点，买票需写明 to');
        }
        if(!dest) return no('买票需写明线路 line 与目的地 to');
        const li=line?line[2]:priceOf(S,'ticket');const err=pay(S,li,'车船票');if(err) return no(err);
        pass(S,R,Math.min(48*60,(line?line[3]:8)*60));const city=rows('cities').find(c=>c.id===dest||c.name===dest||c.alias===dest);
        if(city) enterCity(S,city);
        else {S.where.tags=[String(dest)];}
        return ok('花去 '+money(li));},
      post(S,o,R){const err=pay(S,Math.round(mid(P.letter)*index(S)),'邮费');if(err) return no(err);pass(S,R,15);R.hooks.push({id:'h.post',kind:'post',must:false,text:'信已交给邮局，几天后才会送到'});return ok();},
      news(S,o,R){const err=pay(S,Math.round(mid(P.news)*index(S)),'报纸');if(err) return no(err);pass(S,R,15);return ok();},
      quest(S,o){const id=o.id&&o.id!=='new'?o.id:'q.story.'+(S._rev+1).toString(36);const prev=S.quests.find(q=>q.id===id);
        S.quests=[...S.quests.filter(q=>q.id!==id),{id,title:String(o.title||prev?.title||'未命名的线索'),stage:String(o.stage||prev?.stage||''),next:String(o.next||prev?.next||'')}].slice(-8);return ok();},
      hazard(S,o,R){const cap=[0,1,2,4,6][Math.max(1,Math.min(4,Number(o.severity)||1))];S.pc.hp.cur=Math.max(0,S.pc.hp.cur-cap);
        if(o.part) S.pc.wounds.push({part:String(o.part),kind:String(o.kind),grade:Math.min(4,Number(o.severity)||1),bleeding:Number(o.severity)>=2,treated:false});
        if(!S.pc.hp.cur) R.hooks.push({id:'h.down',kind:'down',must:true,text:'旅人倒下了'});return ok('生命 -'+cap);},
      join(S,o){const p=S.present.find(p=>p.id===o.who);if(!p) return no('不在场：'+o.who);
        if(!S.party.some(x=>x.id===p.id)) S.party.push({id:p.id,name:p.name,race:p.race,band:'steady',mood:'',expression:p.expression});
        S.present=S.present.filter(x=>x.id!==p.id);
        if(!S.where.civic) S.where.observed=witnessed(S);
        return ok();},
      leave(S,o){const before=S.party.length;S.party=S.party.filter(p=>p.id!==o.who);
        if(before===S.party.length) return no('不是同伴');
        if(!S.where.civic) S.where.observed=witnessed(S);
        return ok();},
      reload(S,o,R){const w=S.pack.weapons.find(x=>!o.weapon||x.id===o.weapon);if(!w) return no('没有可装填的火器');const cap=find('weapons',w.id)?.[3]||6;
        const kind=Object.keys(w.ammo||{}).find(k=>w.ammo[k]>0);if(!kind) return no('弹药用完了');const n=Math.min(cap-w.loaded,w.ammo[kind]);w.loaded+=n;w.ammo[kind]-=n;pass(S,R,5);return ok('装入 '+n+' 发');},
      // Tier 2
      buy_home(S,o){const p=find('properties',o.property);const li=p&&p[3]?p[3]:mid(TIER_HOME[0]);
        if(o.plan==='loan'){const err=pay(S,Math.round(li*.3),'首付');if(err) return no(err);
          S.assets.debts.push({id:'debt.'+o.property,creditor:'notary',zhan:Math.round(li*.7),due:(S.time.year+1)+'-'+S.time.season+'-'+S.time.day});}
        else {const err=pay(S,li,'房款');if(err) return no(err);}
        S.assets.homes=[...S.assets.homes.filter(h=>h.id!==o.property),{id:String(o.property),tenure:'buy',mods:[]}];return ok('过户完成');},
      sell_home(S,o){const h=S.assets.homes.find(x=>x.id===o.property&&x.tenure==='buy');if(!h) return no('这不是旅人的房产');const p=find('properties',o.property);
        S.pack.zhan+=Math.round((p&&p[3]?p[3]:mid(TIER_HOME[0]))*.85);S.assets.homes=S.assets.homes.filter(x=>x!==h);return ok();},
      renovate(S,o,R){const h=S.assets.homes.find(x=>x.id===o.property);if(!h) return no('不是旅人的住处');const err=pay(S,mid([2000,20000]),'装修');if(err) return no(err);h.mods.push(String(o.mod));pass(S,R,240);return ok();},
      sign(S,o){const kind=String(o.kind),borrowing=['loan','credit'].includes(kind);
        const li=o.zhan?Math.round(Number(o.zhan)*100):0,amount=Math.round(Number(o.amount||li)||0);
        if(kind==='transfer')return H.give(S,{...o,who:o.who??o.with??o.beneficiary});
        const upfront=li;
        if(!borrowing && upfront){const err=pay(S,upfront,'契约');if(err) return no(err);}
        const id='ct.'+(S._rev+1).toString(36)+S.assets.contracts.length;
        const due=Number.isFinite(Number(o.due))?String(Number(o.due)):o.days?String(S.time.day*48+S.time.tick+Number(o.days)*48):undefined;
        S.assets.contracts.push({id,kind,beneficiary:String(o.beneficiary||o.with||''),amount,
          ...(due!==undefined?{due}:{}),status:'live',summary:String(o.terms||o.summary||kind).slice(0,120)});
        if(borrowing && amount>0){S.pack.zhan+=amount;S.assets.debts.push({id,creditor:String(o.with||o.beneficiary||'notary'),zhan:amount,...(due!==undefined?{due}:{})});}
        return ok();},
      race(S,o){if(S.where.zone!=='opening' && S.pc.race) return no('种族在开局时决定');S.pc.race=String(o.race);S.pc.lineage=o.lineage?String(o.lineage):null;
        const race=raceOf(S.pc.race);if(race){S.pc.hp.max=S.pc.hp.cur=10+(race.hp||0);S.pc.sanity.base=S.pc.sanity.cap=100+(race.sanity||0);S.pc.hunger.diet=race.diet||'meals';}return ok();},
      city(S,o,R){const a=String(o.action);
        if(a==='start') return H.begin(S,{city:o.city,race:S.pc.race||o.race,name:S.pc.name||o.name},R);
        if(a==='go') return H.move(S,{to:o.district||o.to},R);
        if(a==='enter') return H.move(S,{to:o.building||o.to},R);
        if(a==='exit'){if(S.where.room){S.where.room=null;}else{S.where.building=null;S.where.zone=S.where.city?'city':S.where.settlement?'settlement':S.where.zone;}pass(S,R,2);return ok();}
        if(a==='stairs'||a==='stop'){S.where.tags=['楼层 '+Number(o.floor||0),...S.where.tags.filter(t=>!/^楼层 /.test(t))].slice(0,10);pass(S,R,1);return ok();}
        if(a==='walk'){pass(S,R,5);return ok();}
        if(a==='cross'){S.where.zone='wild';S.where.civic=false;S.present=[];S.where.observed=witnessed(S);S.where.building=S.where.room=null;S.where.wild={regionId:'region.'+(S.where.city||'wild'),anchored:false};pass(S,R,10);return ok('出了城门');}
        if(a==='return'){if(!S.where.city) return no('这里没有可回的城');S.where.zone='city';S.where.civic=true;S.where.observed=true;S.where.wild=null;pass(S,R,30);return ok();}
        if(a==='visit'){const id=String(o.settlement||'gen.s.'+(S._rev+1));S.where.zone='settlement';S.where.settlement=id;S.where.civic=true;S.where.observed=true;S.where.wild=null;pass(S,R,60);return ok();}
        return no('纯酒馆模式下「'+a+'」需要本地服务');},
      bill(S,o){const amount=Math.round(Number(o.amount)||0);
        if(o.action==='issue'){if(!amount) return no('汇票要写金额');const err=pay(S,amount+Math.ceil(amount*.015),'汇票与 1.5% 手续费');if(err) return no(err);
          S.assets.bills.push({id:'bill.'+(S._rev+1).toString(36)+S.assets.bills.length,zhan:amount,payableAt:String(o.to||'notary'),issuer:S.where.city||S.where.settlement||''});return ok();}
        const b=S.assets.bills.find(x=>x.id===o.bill)||S.assets.bills[0];if(!b) return no('身上没有汇票');
        S.assets.bills=S.assets.bills.filter(x=>x!==b);S.pack.zhan+=Number(b.zhan??b.amount)||0;return ok();},
      repay(S,o){const d=S.assets.debts.find(x=>x.id===o.debt)||S.assets.debts[0];if(!d) return no('没有要还的债');
        const owe=Number(d.zhan??d.amount)||0,li=Math.min(Number(o.amount)||owe,owe);
        const err=pay(S,li,'还款');if(err) return no(err);d.zhan=owe-li;delete d.amount;if(d.zhan<=0) S.assets.debts=S.assets.debts.filter(x=>x!==d);return ok();},
      fill_jug(S,o){const j=S.pack.jug;const n=Math.min(Number(o.amount)||j.capacity,j.capacity-j.stored,S.pack.zhan);if(n<=0) return no('魂罐已满或身上没有散魂');
        S.pack.zhan-=n;j.stored+=n;return ok();},
      home(S,o,R){const id=String(o.property||o.home||S.where.building||'');const p=find('properties',id),h=S.assets.homes.find(x=>x.id===id);
        const action=String(o.action||'rest');
        if(action==='view'||action==='inspect'){if(!p) return no('找不到这处房产');if(h) return no(p[1]+'已在你名下');
          const buy=o.tenure==='buy'||!p[4];const li=buy?(p[3]||mid(TIER_HOME[0])):(p[4]||mid([100,200]));
          pass(S,R,15);return ok(p[1]+' · '+(buy?'买断':'租住')+'挂牌 '+money(li)+'，可出价或去公证所办理');}
        if(action==='offer'){if(!p) return no('找不到这处房产');if(h) return no(p[1]+'已在你名下');
          pass(S,R,10);return ok(p[1]+'已议定，可去公证所提出 '+(o.tenure==='rent'?'rent_home':'buy_home'));}
        if(action==='keys') return h?ok('拿到'+nameOf(S,id)+'钥匙'):no('请先签约');
        if(action==='rest') return h?H.rest(S,{until:'morning'},R):no('不是旅人的住处');
        return no('纯酒馆模式下「'+action+'」需要本地服务');},
      rent_home(S,o,R){return H.rent(S,{property:o.property,nights:Math.min(90,30*(Number(o.months)||1))},R);},
      convert(S,o){const d=deityOf(o.deity);if(d?.forbiddenRaces?.includes(S.pc.race)) return no('这位受祷者不接受旅人的种族');
        S.pc.faith.primary=String(o.deity);S.pc.faith.depth[o.deity]=Math.max(3,S.pc.faith.depth[o.deity]||0);S.pc.sanity.cur-=d?.costs?.receive??5;return ok();},
      second_faith(S,o,R){const jealous=id=>deityOf(id)?.jealous!==false;const others=Object.keys(S.pc.faith.depth).filter(k=>k!==o.deity);
        S.pc.faith.depth[o.deity]=Math.max(1,S.pc.faith.depth[o.deity]||0);
        if(jealous(o.deity) && others.some(jealous)){S.pc.faith.backlash='多神反噬';S.pc.sanity.cur-=15;S.pc.hp.cur=Math.max(0,S.pc.hp.cur-3);R.hooks.push({id:'h.backlash',kind:'faith',must:true,text:'兼信招来了致命的反噬'});}
        return ok();},
      bet_big(S,o,R){return H.gamble(S,o,R);},
      voyage(S,o,R){if(o.line||o.to) return H.ticket(S,o,R);
        const li=priceOf(S,'ticket');const err=pay(S,li,'远洋航次');if(err) return no(err);
        pass(S,R,8*60);return ok('已登记远洋航次，花去 '+money(li));},
      surgery(S,o,R){const err=pay(S,Math.round(mid([4000,15000])*index(S)),'手术');if(err) return no(err);S.pc.hp.cur=Math.max(1,S.pc.hp.cur-2);S.pc.skills[String(o.kind)]=(S.pc.skills[String(o.kind)]||0)+1;pass(S,R,240);return ok();},
      plant(S){if(S.where.zone!=='wild') return no('只有城外野地才能插灯');const err=pay(S,mid(P.stake),'界灯桩');if(err) return no(err);S.where.wild={...(S.where.wild||{regionId:'wild'}),anchored:true};return ok('灯立稳了');},
      unplant(S){if(!S.where.wild?.anchored) return no('这里没有界灯');S.where.wild.anchored=false;return ok();},
      kill(S,o,R){const p=person(S,o.who);if(!p) return no('不在场：'+o.who);S.present=S.present.filter(x=>x.id!==p.id);S.party=S.party.filter(x=>x.id!==p.id);
        if(!S.where.civic) S.where.observed=witnessed(S);
        R.hooks.push({id:'h.kill',kind:'crime',must:true,text:p.name+'死了。旁人会记住这件事'});S.pc.sanity.cur-=8;return ok();},
      relic_bind(S,o){const r=S.pack.relics.find(x=>x.id===o.relic);if(!r) return no('身上没有这件遗物');r.bound=true;S.pc.sanity.cur-=5;return ok();},
    };
    const unsupported=new Set(['act','explore','annex','shortcut','fight','attack','guard','flee']);
    function settle(S,op,R) {
      if(["avatar","train","absorb","strengthen","feat","equip","forge","salvage_gear","bless","cleanse","cook","brew","throw_vial","purge","choose_mark","shed_mark","delve","deepen","set_trap","defuse","commission","arena","gather","revive","farm","ranch","shop","workshop","exhibit","tax","fine","penance","retinue"].includes(op.op)||(op.op==='appraise'&&op.uid)||(op.op==='use_item'&&(op.actor||op.skill||op.q!=null||op.item==='itm.molt'))) return no('需连接本地服务');
      if(unsupported.has(op.op)) return no(op.op==='act'||op.op==='explore'||op.op==='annex'||op.op==='shortcut'?
        '纯酒馆模式下需要本地服务才能执行':'纯酒馆模式下战斗由正文叙述，伤害请用 hazard 结算');
      const fn=H[op.op];
      if(!fn) return no('未知的世界变动类型');
      try {return fn(S,op,R);} catch(e) {return no('结算失败：'+String(e?.message||e).slice(0,60));}
    }
    function finish(S,base,anchor,R) {
      S.pc.sanity.cur=Math.max(0,Math.min(S.pc.sanity.cap,S.pc.sanity.cur));
      S.pc.sanity.band=bandOf(S.pc.sanity.cur,S.pc.sanity.cap);
      S.where.lit=lightLevel(S);
      S._rev=(base._rev||0)+1;S._base=base._rev||0;S._mode='tavern';
      if(anchor) S._anchor=anchor;
      const map=new Map([...S.hooks.filter(h=>h.kind==='opening'?false:!h.must),...R.hooks].map(h=>[h.id,h]));
      S.hooks=[...map.values()].sort((a,b)=>Number(b.must)-Number(a.must)).slice(0,6);
      S.verdict=R.verdicts.slice(-16);
      // 超限时先裁历史与全局辅助，最后才动在场者与本城编号（R9-5）。
      const encoder=new TextEncoder();
      const large=()=>encoder.encode(JSON.stringify(S)).length>(DATA.statLimitBytes||24*1024);
      if(['city','settlement','district','building','room','zone'].some(k=>base.where[k]!==S.where[k])) {
        delete S._acts;
        if(S._ids)delete S._ids.acts;
      }
      if(large()) S.world.news=S.world.news.slice(-5).map(({body:_b,...rest})=>rest);
      if(large()) { S.verdict=S.verdict.slice(-8); S.world.secrets=S.world.secrets.slice(-8); S.assets.contracts=S.assets.contracts.slice(-8); }
      if(large()) { S._notes=(S._notes||[]).slice(-4); S.quests=S.quests.slice(-4); }
      if(large()) {
        const keep=new Set([...Object.values(S._ids||{}).flat(),S.pc.race,S.pc.lineage,S.pc.faith.primary,
          S.where.city,S.where.settlement,S.where.district,S.where.building,S.where.room,
          ...S.present.flatMap(p=>[p.id,p.race]),...S.party.flatMap(p=>[p.id,p.race]),
          ...S.pack.items.map(x=>x.id),...S.pack.weapons.map(x=>x.id),...S.pack.relics.map(x=>x.id),
          ...S.assets.homes.map(x=>x.id),...S.assets.courses.map(x=>x.id)]);
        S._names=Object.fromEntries(Object.entries(S._names||{}).filter(([id])=>keep.has(id)));
      }
      if(large()) S.world.news=[];
      while(S._acts?.length && large()) {
        S._acts.pop();
        if(S._ids)S._ids.acts=S._acts.map(a=>a.id);
      }
      if(large() && S._ids) {
        for(const k of ['goods','jobs','facilities']) if(Array.isArray(S._ids[k])) S._ids[k]=[];
        const keep=new Set([...Object.values(S._ids).flat(),S.pc.race,S.pc.lineage,S.pc.faith.primary,
          S.where.city,S.where.settlement,S.where.district,S.where.building,S.where.room,
          ...S.present.flatMap(p=>[p.id,p.race]),...S.party.flatMap(p=>[p.id,p.race]),
          ...S.pack.items.map(x=>x.id),...S.pack.weapons.map(x=>x.id),...S.pack.relics.map(x=>x.id),
          ...S.assets.homes.map(x=>x.id),...S.assets.courses.map(x=>x.id)]);
        S._names=Object.fromEntries(Object.entries(S._names||{}).filter(([id])=>keep.has(id)));
      }
      if(large()) {
        delete S._ids;
        S._names=Object.fromEntries([S.pc.race,S.pc.lineage,S.where.city,S.where.settlement,S.where.district,
          S.where.building,S.where.room].filter(id=>id&&S._names[id]).map(id=>[id,S._names[id]]));
      }
      return {stat:S,verdicts:R.verdicts,pending:S.pending,hooks:R.hooks};
    }
    function ingest(base,parsed,anchor) {
      const S=clone(base),R={verdicts:[],hooks:[]};
      const rev=(base._rev||0)+1;
      S.pending=S.pending.flatMap(p=>p.expires-1>0?[{...p,expires:p.expires-1}]:(R.verdicts.push({op:p.op.op,ok:false,why:p.id+' 三轮内未确认，已作废',rev,tier:2}),[]));
      let ops=parsed.ops;
      if(!parsed.found||parsed.issues.includes('unparsable')) {
        ops=[{op:'time',minutes:10}];
        R.verdicts.push({op:'world_ops',ok:false,why:(parsed.found?'上轮世界变动无法解析':'上轮未附世界变动')+'，按只过 10 分钟结算',rev});
      }
      const acts=Array.isArray(base._acts)?base._acts:[];
      const expand=raw=>{const a=raw.op==='act'&&acts.find(x=>x.id===raw.id&&x.op);if(!a) return {...raw};
        const out=clone(a.op);for(const k of Object.keys(a.fields||{})) if(raw[k]!==undefined&&k!=='confirmed') {
          if(typeof out[k]==='number'){const n=Number(raw[k]);if(Number.isFinite(n)) out[k]=n;}
          else out[k]=raw[k];
        }
        out.fromAct=a.id;return out;};
      const labelVariants=label=>{const s=String(label||'').trim().toLowerCase();if(!s)return [];
        const out=new Set([s]);const m=/^([^（(]+)[（(]([^）)]+)[）)]$/u.exec(s);
        if(m){if(m[1].trim())out.add(m[1].trim());if(m[2].trim())out.add(m[2].trim());}
        for(const x of [...out])if(/[／/]/u.test(x))for(const p of x.split(/[／/]/u))if(p.trim())out.add(p.trim());
        return [...out];};
      const resolveName=(val,field)=>{if(typeof val!=='string')return val;const t=val.trim();
        if(!t||t==='new'||/^[A-Za-z0-9][A-Za-z0-9._:/-]{0,119}$/.test(t)&&(S._names?.[t]||S.present.some(p=>p.id===t)||S.party.some(p=>p.id===t)))return t;
        const key=t.toLowerCase(),hits=new Set(),match=l=>labelVariants(l).includes(key);
        const add=(id,l)=>{if(id&&l&&match(l))hits.add(id);};
        if(field==='who'){for(const p of [...S.present,...S.party])add(p.id,p.name);return hits.size>1?null:hits.size===1?[...hits][0]:t;}
        const table={item:['items','weapons','ammo','relics'],weapon:['weapons'],relic:['relics'],course:['courses'],
          game:['games'],property:['properties'],home:['properties'],facility:['facilities'],service:['facilities'],job:['jobs'],line:['lines']}[field];
        if(field==='race')for(const r of rows('races'))add(r.id,r.name);
        else if(field==='lineage')for(const r of rows('races'))for(const l of r.lineages||[])add(l.id,l.name);
        else if(field==='deity')for(const d of rows('deities'))add(d.id,d.name);
        else if(field==='spell')for(const x of rows('spells'))add(x.id,x.name);
        else if(field==='city')for(const c of rows('cities')){add(c.id,c.name);add(c.id,c.alias);}
        else if(table)for(const k of table)for(const r of rows(k))if(Array.isArray(r)){
          add(r[0],r[1]);if(k==='items')add(r[0],r[5]);
        }
        if(!hits.size)for(const [id,l] of Object.entries(S._names||{}))add(id,l);
        return hits.size>1?null:hits.size===1?[...hits][0]:t;};
      for(const given of ops) {
        // 确认放行只来自旅人的确认指令，模型写的 confirmed 一律剥掉。
        const op=expand(given);delete op.confirmed;
        if(op.n==null&&op.count!=null&&['buy','sell','give'].includes(op.op))op.n=op.count;
        if(op.property==null&&['home','buy_home','sell_home','renovate','rent','rent_home'].includes(op.op))op.property=op.home??op.id;
        const tier=tierOf(op.op);
        let ambiguous='';
        for(const f of ['who','race','lineage','item','weapon','relic','spell','deity','course','game','property','home','facility','service','job','line','city']){
          if(typeof op[f]!=='string')continue;
          const value=resolveName(op[f],f);
          if(value===null){ambiguous=f;break;}
          op[f]=value;
        }
        if(ambiguous){R.verdicts.push({op:op.op,ok:false,why:ambiguous+'「'+op[ambiguous]+'」有多个重名对象，请改用编号',rev,tier});continue;}
        // 复用随卡的协议范围，避免离线时负数数量、失真的时间或非数值污染后续快照。
        let invalid='';
        const rules=DATA.limits?.[op.op];
        for(const [k,f] of Array.isArray(rules)?rules:[]) {
          if(op[k]==null)continue;
          if(f.kind==='int'||f.kind==='num'){
            const n=Number(op[k]);
            if(!Number.isFinite(n)||f.kind==='int'&&!Number.isSafeInteger(n)||n<f.min||n>f.max){invalid=k;break;}
            op[k]=n;
          } else if(f.kind==='bool'&&typeof op[k]!=='boolean'){invalid=k;break;}
          else if(f.kind==='str'&&f.max)op[k]=String(op[k]).slice(0,f.max);
        }
        if(invalid){R.verdicts.push({op:op.op,ok:false,why:invalid+' 超出可用范围',rev,tier});continue;}
        if(op.op==='gamble' && (Number(op.zhan)>50 || Number(op.stake??op.amount??0)>5000)) op.op='bet_big';
        if(op.op==='give' && (Number(op.zhan)>50||Number(op.amount)>5000)){op.op='sign';op.kind='transfer';op.with=op.who;op.terms='转交 '+money(op.amount??Math.round(Number(op.zhan)*100));}
        if(tierOf(op.op)===2) {
          const [can,why]=settle(clone(S),op,{verdicts:[],hooks:[]});
          if(!can){R.verdicts.push({op:op.op,ok:false,why:why||'前置条件未满足',rev,tier:2});continue;}
          const id='cf.'+rev+(S.pending.length+1);
          const say=(rows('ops').find(o=>o.op===op.op)?.label||op.op)+' · '+Object.entries(op).filter(([k])=>k!=='op').map(([k,v])=>k==='zhan'?v+' 盏':nameOf(S,v)).join('，');
          S.pending=[...S.pending,{id,op,say,expires:3,createdRev:rev}].slice(-6);
          R.verdicts.push({op:op.op,ok:true,why:'等待旅人确认 '+id,rev,tier:2});
          continue;
        }
        const [okay,why]=settle(S,op,R);
        R.verdicts.push({op:op.op,ok:okay,rev,tier,...(why?{why}:{})});
      }
      const economic=['buy','sell','give','work','gamble','bet_big','rent','rent_home','service','venue','eat','ticket','voyage','post','buy_home','sell_home','home','sign','bill','exchange','repay','chips','fill_jug','insure','guild','study','exam','appraise','surgery','renovate'];
      if(!ops.some(o=>economic.includes(o.op)) && /(?:[0-9０-９]+(?:\.[0-9]+)?|[一二两三四五六七八九十百千]+)\s*(?:盏|份魂|枚铜|枚银)/u.test(parsed.prose||''))
        R.verdicts.push({op:'note',ok:false,why:'上轮正文提到钱款往来，但没有附对应的世界变动，账面未变',rev});
      return finish(S,base,anchor,R);
    }
    function confirm(base,id,accept) {
      const S=clone(base),R={verdicts:[],hooks:[]};
      const item=S.pending.find(p=>p.id===id);
      if(!item) return null;
      S.pending=S.pending.filter(p=>p!==item);
      if(accept) {
        const [okay,why]=settle(S,item.op,R);
        R.verdicts.push({op:item.op.op,ok:okay,rev:(base._rev||0)+1,tier:2,...(why?{why}:{})});
        R.hooks.push({id:'h.'+id,kind:'confirmed',must:true,text:(okay?'已办妥：':'没办成：')+item.say+(why&&!okay?'（'+why+'）':'')});
      } else R.hooks.push({id:'h.'+id,kind:'cancelled',must:false,text:'旅人放弃了：'+item.say});
      return finish(S,base,base._anchor,R);
    }
    return {blank,ingest,confirm};
  })();

  // ===== 当前聊天的联动状态 =====
  let current=null, mode='tavern', bound='', chatKey='', probeTimer, conflict=null;
  const queue=(()=>{let chain=Promise.resolve();return fn=>chain=chain.then(fn).catch(()=>{});})();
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
  async function baseFor(all,messageId) {
    const prior=anchorBefore(all,messageId);
    if(mode==='linked') return {rev:prior?.mark.rev??0};
    const snap=prior?.item.swipes_data[prior.item.swipe_id]?.stat_data;
    const rootSnap=variables().soul_root;
    // 本地服务刚断开时，账本锚点没有降级快照：以最近一次镜像为准继续记账。
    const stat=snap&&snap._schema===SCHEMA?snap:prior&&current?._schema===SCHEMA?current:
      rootSnap&&rootSnap._schema===SCHEMA?rootSnap:current||mini.blank();
    return {rev:prior?.mark.rev??0,stat};
  }
  async function checkout(rev,item,swipeId) {
    if(mode==='linked') {
      try {
        const key=bound;
        const res=await link('checkout',{chatKey,rev});
        if(!key || key!==chat() || key!==bound || res?.statData?._rev!==rev) return false;
        conflict=null;
        await writeStat(res.statData);
        channel?.postMessage({op:'stat',statData:res.statData});
        return true;
      }
      catch {conflict={rev};paint();return false;}
    }
    const snap=item?.swipes_data[swipeId??item.swipe_id]?.stat_data;
    const root=variables().soul_root;
    await writeStat(snap&&snap._schema===SCHEMA?snap:root&&root._schema===SCHEMA?root:mini.blank());
    return true;
  }
  /** 收到或改动一条回复：拆出 <world_ops>，在它的父修订上结算。 */
  async function ingestMessage(messageId) {
    if(!bound || bound!==chat()) return;
    const all=history();
    const item=all.find(x=>x.message_id===messageId);
    if(!item || item.role!=='assistant' || item.is_hidden) return;
    const swipeId=item.swipe_id,text=item.swipes[swipeId]??'',old=mark(item);
    if(old?.pageId) {if(mode==='linked') await refreshLinked();return;}
    const parsed=parseReply(text);
    const textHash=await digest(text),opsHash=await digest(stableOps(parsed.ops));
    if(old && Number.isSafeInteger(old.rev)) {
      if(old.textHash===textHash) return checkout(old.rev,item,swipeId);
      if(old.opsHash===opsHash && old.found===parsed.found) {
        await setMark(messageId,swipeId,{...old,textHash});
        return checkout(old.rev,item,swipeId);
      }
    }
    const base=await baseFor(all,messageId);
    const anchor={messageId,swipeId};
    let stat,rev;
    if(mode==='linked') {
      try {
        const res=await link('ingest',{chatKey,messageId,swipeId,baseRev:base.rev,textHash,opsHash,ops:parsed.ops,found:parsed.found,
          issues:parsed.issues,prose:parsed.prose});
        stat=res.statData;rev=res.rev;
      } catch {
        // 本地服务刚断开：本轮改用精简引擎，稍后重连时并入。
        mode='tavern';schedule();
        return ingestMessage(messageId);
      }
    } else {
      const res=mini.ingest(base.stat,parsed,anchor);
      stat=res.stat;rev=stat._rev;
    }
    await setMark(messageId,swipeId,{rev,baseRev:base.rev,opsHash,textHash,found:parsed.found,mode},stat);
    await writeStat(stat);
    channel?.postMessage({op:'stat',statData:stat});
  }
  async function onSwiped(messageId) {
    const item=messageAt(messageId);
    if(!item || item.role!=='assistant') return;
    const m=mark(item);
    if(m && Number.isSafeInteger(m.rev)) return checkout(m.rev,item,item.swipe_id);
    // 尚未确认的空间提案没有结算修订，切换它只改变手记选页。
    if(m?.pageId) return;
    // 新页还没写完：回到这条消息的父修订。生成完成后由 MESSAGE_RECEIVED 接手。
    const all=history();
    const prior=anchorBefore(all,messageId);
    if(prior) return checkout(prior.mark.rev,prior.item,prior.item.swipe_id);
    return checkout(0);
  }
  async function onDeleted() {
    const all=history();
    const prior=anchorBefore(all,Infinity);
    if(prior) return checkout(prior.mark.rev,prior.item,prior.item.swipe_id);
    return checkout(0);
  }
  async function onSent(messageId) {
    const item=messageAt(messageId);
    if(!item || item.role!=='user' || !current) return;
    const order=parseConfirm(item.swipes[item.swipe_id],current.pending||[]);
    if(order) await confirm(order.id,order.accept,messageId);
  }
  /** 确认本身不触发生成；结果并入下一轮 hooks。 */
  async function confirm(id,accept,messageId) {
    let stat;
    if(mode==='linked') {
      try {stat=(await link('confirm',{chatKey,id,accept,baseRev:current?._rev??0}))?.statData;} catch {return;}
    } else stat=mini.confirm(current,id,accept)?.stat;
    if(!stat) return;
    const at=messageId??history().at(-1)?.message_id;
    const item=at!==undefined?messageAt(at):undefined;
    if(item) await setMark(at,item.swipe_id,{...(mark(item)||{}),rev:stat._rev,baseRev:current?._rev??0,source:'confirm',mode},stat);
    await writeStat(stat);
    channel?.postMessage({op:'stat',statData:stat});
  }
  async function refreshLinked() {
    try {const res=await link('link.stat',{chatKey});if(res?.statData) await writeStat(res.statData);} catch {/* 下次再取 */}
  }
  /** 绑定当前聊天：探测本地服务，核对锚点链与账本。默认以聊天为准。 */
  async function bind() {
    const key=chat();
    bound=key;conflict=null;
    clearTimeout(probeTimer);
    if(!key) {current=null;paint();return;}
    chatKey=await save(key);
    if(!variables().soul_root) {
      try {insertOrAssignVariables({soul_root:mini.blank()},chatScope);} catch {/* 旧版助手 */}
    }
    let head=null;
    try {head=await link('link.stat',{chatKey,create:true});mode='linked';} catch {mode='tavern';}
    const all=history();
    const last=anchorBefore(all,Infinity);
    if(mode==='linked') {
      if(all.some(item=>item.swipes_data.some(d=>d.soulWorld?.mode==='tavern'))) await adopt(all);
      else if(last && head?.statData?._rev!==last.mark.rev) await checkout(last.mark.rev,last.item,last.item.swipe_id);
      else if(head?.statData) await writeStat(head.statData);
    } else {
      const stat=last?last.item.swipes_data[last.item.swipe_id]?.stat_data:null;
      await writeStat(stat&&stat._schema===SCHEMA?stat:readStat()||mini.blank());
      schedule();
    }
    paint();
  }
  /** 重新连上本地服务：从降级快照建立新分支，以后以账本为准（3.9）。 */
  async function adopt(all=history()) {
    const key=chatKey, limit=256*1024, utf8=new TextEncoder();
    const size=p=>utf8.encode(JSON.stringify({op:'adopt',...p})).byteLength;
    const valid=()=>key===chatKey && bound===chat();
    let parent=0,batch=[],result;
    const payload=anchors=>({chatKey:key,baseRev:parent,anchors});
    async function flush(selected=true) {
      if(!batch.length) return;
      const request=payload(batch);
      const withHead={...request,statData:batch.at(-1).statData};
      if(!valid()) throw Error('chat_changed');
      const res=await link('adopt',size(withHead)<=limit?withHead:request);
      if(!valid() || !res?.statData || res.anchors?.length!==batch.length) throw Error('adopt_failed');
      let baseRev=parent;
      for(let i=0;i<batch.length;i++) {
        const {messageId,swipeId}=batch[i],row=res.anchors[i],snapshot=row.statData;
        if(!valid() || row.approximate || row.messageId!==messageId || row.swipeId!==swipeId ||
          snapshot?._schema!==SCHEMA || snapshot._mode!=='linked' || snapshot._rev!==row.rev || snapshot._base!==baseRev ||
          snapshot._anchor?.messageId!==messageId || snapshot._anchor?.swipeId!==swipeId) throw Error('invalid_anchor');
        const item=messageAt(messageId),old=item&&mark(item,swipeId);
        if(!old || old.rev!==batch[i].rev) throw Error('anchor_changed');
        await setMark(messageId,swipeId,{...old,rev:row.rev,baseRev,mode:'linked'},snapshot);
        baseRev=row.rev;
      }
      if(selected) parent=baseRev;
      result=res;
      batch=[];
    }
    try {
      for(const item of all) {
        // 同一楼的各页共用父修订。先分支保存未选中的页，再连续提交选中的页。
        const pages=item.swipes_data.flatMap((d,i)=>d.soulWorld?.mode==='tavern' && i!==item.swipe_id?[i]:[]);
        if(pages.length) await flush();
        for(const swipeId of [...pages,item.swipe_id]) {
          const m=mark(item,swipeId);
          if(!Number.isSafeInteger(m?.rev)) continue;
          if(m.mode!=='tavern') { await flush(); parent=m.rev; continue; }
          const statData=item.swipes_data[swipeId].stat_data;
          if(statData?._schema!==SCHEMA || statData._rev!==m.rev) throw Error('missing_snapshot');
          const row={messageId:item.message_id,swipeId,rev:m.rev,mode:m.mode,statData};
          if(size(payload([...batch,row]))>limit) await flush();
          if(size(payload([row]))>limit) throw Error('snapshot_too_large');
          batch.push(row);
          if(swipeId!==item.swipe_id) await flush(false);
        }
      }
      await flush();
      if(result?.rev!==parent) result=await link('checkout',{chatKey:key,rev:parent});
      if(!valid()) return;
      mode='linked';
      await writeStat(result.statData);
      channel?.postMessage({op:'stat',statData:result.statData});
    } catch {
      // 已映射的页可继续作为续传起点；未映射的页保留原快照，不能近似合并。
      if(valid()) { mode='tavern';await writeStat(readStat()||mini.blank());schedule(); }
    }
  }
  function schedule() {
    clearTimeout(probeTimer);
    if(!mounted || mode==='linked') return;
    probeTimer=setTimeout(async()=>{
      if(!bound || bound!==chat()) return;
      try {await link('link.stat',{chatKey});await queue(()=>adopt());} catch {schedule();}
    },30000);
  }
  /** 从聊天重建：在最后一个账本认得的锚点之后逐条重放（冲突时由旅人选择）。 */
  async function rebuild() {
    conflict=null;
    const all=history();
    for(const item of all) if(item.role==='assistant' && !mark(item)?.pageId) {
      const swipes_data=item.swipes_data.map((d,i)=>i!==item.swipe_id?d:{...d,soulWorld:undefined});
      await setChatMessages([{message_id:item.message_id,swipe_id:item.swipe_id,swipes:item.swipes,swipes_data,swipes_info:item.swipes_info}],{refresh:'none'});
    }
    await writeStat(mini.blank());
    for(const item of history()) if(item.role==='assistant') await ingestMessage(item.message_id);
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
    box.open=!!S.pending?.length || !!conflict;
    const summary=doc.createElement('summary');
    const season={spring:'春',summer:'夏',autumn:'秋',winter:'冬'}[S.time.season]||S.time.season;
    const place=[S.where.city,S.where.settlement,S.where.district,S.where.building].filter(Boolean).map(name).join(' › ')||S.where.tags?.[0]||'';
    summary.textContent='〔'+(mode==='linked'?'本机账本':'酒馆记账')+'〕夜历'+S.time.year+' '+season+S.time.day+'日 '+S.time.clock+' · '+place;
    const body=doc.createElement('div');
    const row=doc.createElement('div');row.className='soul-row';
    const band={steady:'镇定',shaken:'动摇',danger:'危险',breaking:'濒临崩溃',nightmare:'梦魇'}[S.pc.sanity.band]||S.pc.sanity.band;
    for(const text of ['生命 '+S.pc.hp.cur+'/'+S.pc.hp.max,'体力 '+S.pc.stamina.cur+'/'+S.pc.stamina.max,'理智 '+band,
      '封盏 '+(Math.round(S.pack.zhan)/100).toFixed(2).replace(/\.00$|(\.\d)0$/,'$1')+' 盏',
      S.pack.lamp.kind?'灯油 '+Math.round(S.pack.lamp.oilTicks/2)+' 小时'+(S.pack.lamp.lit?'（亮）':''):'无提灯',
      '光照 '+({bright:'明亮',dim:'昏暗',dark:'黑暗',pitch:'漆黑'}[S.where.lit]||S.where.lit)]) {
      const span=doc.createElement('span');span.textContent=text;row.append(span);
    }
    body.append(row);
    for(const v of (S.verdict||[]).filter(v=>!v.ok).slice(-4)) {
      const p=doc.createElement('div');p.className='soul-verdict';p.textContent='× '+v.op+(v.why?'：'+v.why:'');body.append(p);
    }
    if(S.pending?.length) {
      const box2=doc.createElement('div');box2.className='soul-pending';
      for(const p of S.pending) {
        const line=doc.createElement('div');
        line.textContent=p.id+' · '+p.say+'（'+p.expires+' 轮内有效） ';
        const yes=doc.createElement('button');yes.type='button';yes.textContent='确认';
        const no=doc.createElement('button');no.type='button';no.textContent='取消';
        yes.onclick=()=>queue(()=>confirm(p.id,true));
        no.onclick=()=>queue(()=>confirm(p.id,false));
        line.append(yes,no);box2.append(line);
      }
      body.append(box2);
    }
    if(conflict) {
      const warn=doc.createElement('div');warn.className='soul-warn';
      warn.textContent='聊天里的锚点与本机账本对不上。';
      const byChat=doc.createElement('button');byChat.type='button';byChat.textContent='以聊天为准重建';
      const byLedger=doc.createElement('button');byLedger.type='button';byLedger.textContent='以账本为准';
      byChat.onclick=()=>queue(rebuild);
      byLedger.onclick=()=>queue(async()=>{conflict=null;await refreshLinked();});
      warn.append(byChat,byLedger);body.append(warn);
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
    const saveId = await save(key);
    if(ticket!==revision || key!==chat() || key!==boundChat) return;
    const all=history();
    const pages=new Map();
    for (const item of all) item.swipes_data.forEach((data,index)=>{
      const pageId=data?.soulWorld?.pageId;
      if (pageId) pages.set(pageId,{item,index});
    });
    // 地图对页只核对它发布的页与旅人的话。原生回复与〔地图〕动作消息按修订锚点回溯，不参与对页。
    // 规则只看楼层创建时就确定的字段，结算前后不会让对页序列抖动。
    const visible=all.filter(item=>{const m=mark(item);return m?.pageId || item.role==='user' && m?.source!=='map';});
    const rows = await Promise.all(visible.map(async item => {
      const anchor = mark(item);
      const hash = await fingerprint(item.role, item.swipes[item.swipe_id]);
      if (!anchor?.pageId) return { hash };
      let broken=anchor.saveId!==saveId || anchor.hash!==hash;
      if (anchor.resume && !anchor.localOnly) {
        const source=pages.get(anchor.resume);
        const old=source && mark(source.item,source.index);
        if (!source || source.item.message_id>=item.message_id || old.saveId!==saveId ||
            old.hash!==await fingerprint(source.item.role,source.item.swipes[source.index])) broken=true;
      }
      return { hash, pageId: anchor.pageId, broken, resume:anchor.resume };
    }));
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
    clearTimeout(timer);
    clearTimeout(loading);
    opening=undefined;
    boundChat=undefined;
    prepared.clear();
    stop(active);
    for(const w of linkWaiters.values()) w.reject(Error('disconnected'));
    linkWaiters.clear();
    channel?.postMessage({ op: 'disconnect' });
    channel?.close();
    channel = undefined;
    frame?.remove();
    frame = undefined;
    if (mounted) dock();
  }
  async function publish(page, key, saveId,requestId) {
    if (page.saveId !== saveId || page.pageId!==requestId || !prepared.has(requestId)) throw new Error();
    const {before,branchId,version}=prepared.get(requestId);
    prepared.delete(requestId);
    if(page.branchId!==branchId || page.version!==version) throw new Error();
    const target=channel;
    const hash = await fingerprint('assistant', page.text);
    const question=await digest(JSON.stringify([page.words||'',page.replyTo||'']));
    if (chat() !== key || !target || target!==channel || page.mode!=='tavern') throw new Error();
    const all = history();
    if(before!==await revisionOf(all)) throw new Error();
    if(chat()!==key || target!==channel || key!==boundChat) throw new Error();
    if (all.some(item => item.swipes_data.some(data => data?.soulWorld?.pageId === page.pageId))) return;
    const last = all.at(-1);
    const previous = last && mark(last);
    const data = { soulWorld: {
      saveId, hash, question, branchId: page.branchId, pageId: page.pageId, actionId: page.actionId, version: page.version,
      ...(page.replyTo?{replyTo:page.replyTo}:{}),
      ...(Number.isSafeInteger(page.rev)?{rev:page.rev,baseRev:page.baseRev??0,mode:'linked'}:{}),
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
      await createChatMessages([{ role: 'assistant', message: page.text, data }]);
    }
    if (chat() === key && target===channel && key===boundChat) {
      await sync();
      if(mode==='linked') await refreshLinked();
    }
  }
  /** 地图上的操作：插入或合并一条〔地图〕旅人动作消息，不自动生成（3.7）。 */
  async function mapAction(info) {
    if(!info?.text) return;
    const text=String(info.text).slice(0,300);
    const all=history(),tail=all.at(-1),tailMark=tail&&mark(tail);
    if(tail?.role==='user' && tailMark?.source==='map') {
      const merged=tail.swipes[tail.swipe_id]+'；'+text;
      const swipes=tail.swipes.map((s,i)=>i===tail.swipe_id?merged:s);
      const swipes_data=tail.swipes_data.map((d,i)=>i!==tail.swipe_id?d:{...d,stat_data:info.statData,soulWorld:{...tailMark,rev:info.rev,actions:(tailMark.actions||1)+1}});
      await setChatMessages([{message_id:tail.message_id,swipe_id:tail.swipe_id,swipes,swipes_data,swipes_info:tail.swipes_info}]);
    } else {
      await createChatMessages([{role:'user',message:'〔地图〕'+text,data:{stat_data:info.statData,soulWorld:{source:'map',rev:info.rev,baseRev:info.baseRev??0,mode:'linked'}}}]);
    }
    if(info.statData) await writeStat(info.statData);
    else await refreshLinked();
  }
  /** 地图端点“叙述”：以聊天历史正常生成一次；现场参考作为一次性注入，不清空 chat_history。 */
  async function narrate(data,active) {
    const prompt=String(data.prompt||'');
    const reference=/<现场参考>[\s\S]*?<\/现场参考>/u.exec(prompt)?.[0];
    const context=/<前文>([\s\S]*?)<\/前文>/u.exec(prompt)?.[1]?.trim();
    const note=[reference,context?'本次从手记选中的这一页接续，其他版本只作旧稿。\n<前文>\n'+context+'\n</前文>':''].filter(Boolean).join('\n');
    const words=String(data.words||'').trim();
    return generate({generation_id:active,should_stream:false,...(words?{user_input:words}:{}),
      ...(note?{injects:[{role:'system',content:note,position:'in_chat',depth:1,should_scan:false}]}:{})});
  }

  async function receive({ data, target:source }) {
    if (source!==channel || !data || !mounted) return;
    if (data.op==='link-reply') {
      const waiter=linkWaiters.get(data.tag);
      linkWaiters.delete(data.tag);
      if(waiter) data.error?waiter.reject(Error(data.error)):waiter.resolve(data.value);
      return;
    }
    if (data.op === 'ready') {
      clearTimeout(loading);
      if(current) channel.postMessage({op:'stat',statData:current});
      return refresh();
    }
    if (data.op === 'stop') {
      if (opening===data.requestId) opening=undefined;
      return stop(data.requestId);
    }
    if (data.op === 'map_action') return queue(()=>mapAction(data));
    const key = chat();
    if (!key || key!==boundChat) return disconnect();
    const target = channel;
    const tag = data.tag;
    try {
      if (data.op==='generate') {
        if (active || opening) throw new Error();
        opening=data.requestId;
      }
      const saveId = await save(key);
      if (!key || key !== chat() || data.saveId !== saveId || target !== channel) throw new Error();
      let value;
      if (data.op === 'generate') {
        if (active || !opening || opening!==data.requestId) throw new Error();
        const before=await revisionOf(history());
        if(opening!==data.requestId || key!==chat() || target!==channel) throw new Error();
        opening=undefined;
        active = data.requestId;
        try {
          value = await narrate(data,active);
          if (active !== data.requestId || typeof value !== 'string' || key!==chat() || target!==channel) throw new Error();
          const after=await revisionOf(history());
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

  toggle.onclick = () => {
    if (frame) return disconnect();
    boundChat=chat();
    if (!boundChat) return;
    const ticket=crypto.randomUUID();
    const url=origin+'/#tavern?'+new URLSearchParams({ticket,origin:window.parent.location.origin});
    // IPv6 宿主不能嵌进浏览器的 frame-ancestors 来源语法，改用同一票据配对的地图窗。
    if(window.parent.location.hostname==='[::1]') {
      const peer=window.open(url,'_blank','popup,width=1366,height=860');
      if(!peer) { boundChat=undefined; caption.textContent='请允许本机地图弹窗后重试'; return; }
      const paired=event=>{
        if(event.origin===origin && event.source===peer && event.data?.type==='soul-world-window' &&
          event.data.ticket===ticket) frame?.onload();
      };
      window.addEventListener('message',paired);
      const closed=setInterval(()=>{if(peer.closed) disconnect();},500);
      frame={contentWindow:peer,remove(){
        window.removeEventListener('message',paired); clearInterval(closed); if(!peer.closed) peer.close();
      }};
    } else {
      root.removeAttribute('data-floating');
      root.setAttribute('data-overlay','');
      doc.body.append(root);
      frame = doc.createElement('iframe');
      frame.id = 'soul-world';
      frame.title = '天亮只到城门 · 夜历四百年';
    }
    toggle.setAttribute('aria-expanded','true');
    const created=frame;
    frame.onload = () => {
      if (!frame || created!==frame) return;
      if (boundChat!==chat()) return disconnect();
      stop(active);
      opening=undefined;
      prepared.clear();
      ++revision;
      channel?.close();
      const ports = new MessageChannel();
      channel = ports.port1;
      channel.onmessage = receive;
      frame.contentWindow.postMessage({ type: 'soul-world-port', ticket }, origin, [ports.port2]);
    };
    if(frame.tagName==='IFRAME') { frame.src=url; root.append(frame); }
    loading=setTimeout(()=>{
      if (frame!==created) return;
      disconnect();
      caption.textContent='请先启动 Tavern.cmd · 重试';
    },8000);
    caption.textContent = '返回酒馆';
  };

  // ===== 酒馆事件 =====
  const on=(name,fn)=>{if(tavern_events[name]) eventOn(tavern_events[name],fn);};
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
  if (tavern_events.WORLDINFO_UPDATED) eventOn(tavern_events.WORLDINFO_UPDATED,checkBook);
  eventOn(tavern_events.CHAT_CHANGED, ()=>{disconnect();checkBook();queue(bind);});
  queue(bind);
  function release() {
    mounted = false;
    clearTimeout(bookTimer);
    clearTimeout(probeTimer);
    painted?.remove();
    disconnect();
    root.remove();
  }
  window.addEventListener('pagehide', release, { once: true });
  root.addEventListener('soul-world-release', release, { once: true });
})();
