import { changes } from './expedition.js';

const $ = selector => document.querySelector(selector);
const meanings = {
  gate:['替人托闸','让等在闸边的孩子先过去。手掌会压在七颗门钉上。'],
  chime:['学传讯术','跟着守卫敲三短一长，记下钟楼认得的调子。'],
  knot:['学打船结','拿起火堆旁的旧绳，跟着船家闭眼打结。'],
  echo:['求一次回声','“请让我再听一次桥下最后获答的祈声。”'],
  veil:['闭目祈求','“我已闭上眼。请遮住归船。”'],
  stare:['睁眼窥视','“我偏要睁开眼，看清船底的东西。”'],
  signal:['献魂报信','献给钟楼一份魂，请它把这句话送到桥头。'],
  withhold:['不献祭物','只念咒，不交出壶里的魂。即使没有回应，也要付祷告的代价。'],
  ask:['追问一句','可以追问一次。听清回音后，你仍能决定如何回答。'],
  speak:['亲口回答','对方会听到你的原话。说完，这次祷告就结束了。'],
  gift:['赠三份魂','把随身壶里的三份魂送进控制室。受赠的人会为此失去 5 点理智。'],
  press:['压下侧闸','让侧闸落地。城门仍可通行。'],
  lift:['抬起侧闸','让侧闸敞开，放门外的东西进来。'],
  blight:['降下不幸','让门卡在半空，学每一个过路人的声音。'],
  decline:['婉言拒绝','“这一次，我不能替你决定。”说完，掌心将归于安静。'],
  silent:['不作回应','让这次祷告落空。若想稍后再决定，直接关上日志即可。'],
};
const texts = {
  signal:'要传到桥头的话', withhold:'向钟楼低语', ask:'还想听清什么', speak:'说给门里的人听',
};
const portraits = { local:'seven', palm:'seven', listener:'kit-tide', harbor:'knot-eye', redbell:'kit-bell' };

function emblem(parent, name) {
  const ns='http://www.w3.org/2000/svg';
  const svg=document.createElementNS(ns,'svg');
  const use=document.createElementNS(ns,'use');
  use.setAttribute('href','#'+portraits[name]);
  svg.setAttribute('aria-hidden','true');
  svg.append(use);
  parent.prepend(svg);
}

export function devotions({act, modal, node, option, errors, notice, conflict}) {
  const open=$('#faith'), dialog=$('#modal');
  let game;
  function paint(view) {
    game=view;
    const {options,pending}=view.forecast.faith;
    const found=!!(options.knot || options.chime || options.gate);
    open.hidden=conflict.active() || view.scene.status==='fallen';
    open.dataset.mark=pending?'pending':found?'found':'';
    open.querySelector('span').textContent=pending?'七响':'祈愿';
    open.title=pending?'掌心七响 · 有人在向你祈求':found?'祈愿 · 此处有新的凭据':'祈愿与信仰';
    open.setAttribute('aria-label',open.title);
  }
  async function send(action, tab) {
    const sheet=$('#faithSheet');
    const next=await act(action);
    if (!dialog.open || !sheet.isConnected) return;
    if (!next?.result.ok || !tab) return dialog.close();
    show(tab);
    $('#faithTabs [aria-pressed=true]').focus({preventScroll:true});
  }
  function preview(key, action, name, detail, next) {
    const after=game.forecast.faith.options[key];
    const box=$('#faithCheck');
    const group=$('#faithSheet');
    for (const item of group.querySelectorAll('[data-wish]')) item.setAttribute('aria-pressed',String(item.dataset.wish===key));
    box.hidden=false;
    box.replaceChildren();
    node('p',detail,box);
    if (after.reason) {
      node('p',errors[after.reason] ?? '无法这样做。',box).className='faithWarning';
    } else {
      const {balances,lives}=game.state;
      const {gear,faith,journey}=game.forecast;
      const costs=[];
      if (after.stamina!==gear.vigor.stamina) costs.push('体力 −1，余 '+after.stamina);
      if (after.jug!==balances.jug) costs.push('壶余 '+after.jug+' 份魂');
      if (after.daily!==faith.daily) costs.push('此后每日共耗 '+after.daily+' 点理智');
      if (changes(after)) costs.push(changes(after)+'　理智余 '+after.current);
      node('p',costs.join('　') || '不消耗你的理智或魂。',box).className='costs';
      if (after.current<=30 && after.current<lives.player.sanity.current)
        node('p',after.current<=15?'理智低至追杀线。':'这会使你陷入惊恐。',box).className='faithWarning';
      if (after.jug<journey.reserve && after.jug<balances.jug)
        node('p','余魂将不够三餐和供灯。',box).className='faithWarning';
      const line=node('div','',box);
      line.className='petitionLine';
      const input=texts[key] && node('input','',line);
      const commit=option('确认'+name,()=>send(input?{...action,words:input.value.trim()}:action,next),line);
      commit.id='commitFaith';
      commit.className='gold';
      if (input) {
        input.id='petitionWords';
        input.setAttribute('aria-label',texts[key]);
        input.placeholder=texts[key];
        input.autocomplete='off';
        const count=node('small','',box);
        let composing=false;
        const validate=()=>{
          const n=[...input.value].length;
          count.textContent=n+' / 120 字';
          commit.disabled=composing || !input.value.trim() || n>120 || /[\u0000-\u001f\u007f]/.test(input.value);
        };
        input.addEventListener('input',validate);
        input.addEventListener('compositionstart',()=>{ composing=true; validate(); });
        input.addEventListener('compositionend',()=>{ composing=false; validate(); });
        validate();
        input.focus({preventScroll:true});
      }
    }
    box.scrollIntoView({block:'nearest'});
  }

  function draw(tab, sheet) {
    const {voices,options,deed,pending,effects}=game.forecast.faith;
    const voice=voices.find(v=>v.id===tab);
    for (const button of $('#faithTabs').children) button.setAttribute('aria-pressed',String(tab===button.dataset.voice));
    const body=$('#faithBody');
    body.replaceChildren();
    const scene=node('div','',body);
    scene.className='faithScene';
    emblem(scene,tab);
    const story=node('div','',scene);
    const actions=node('div','',body);
    actions.className='faithActions';
    function add(parent,key,action,next=null,caption=meanings[key]) {
      const [name,detail]=caption;
      const choice=option(name,()=>preview(key,action,name,detail,next),parent);
      choice.id='wish-'+key;
      choice.dataset.wish=key;
      choice.setAttribute('aria-pressed','false');
      if (options[key].reason==='faith_limit') choice.disabled=true;
    }
    if (tab==='palm') {
      node('small','掌心七响　·　门里有人喘息',story);
      node('blockquote','“'+pending.words+'”',story);
      if (pending.question) {
        node('p','你问道，“'+pending.question+'”',body);
        node('p',pending.fragment,body).className='faithOmen';
      } else node('p','门外还有另一双手在敲。你看不见是谁。',story);
      for (const choice of ['ask','speak','press','lift','gift','blight','decline','silent']) {
        if (choice==='ask' && pending.question) continue;
        add(actions,choice,{type:'respond',id:pending.id,choice},choice==='ask'?'palm':null);
      }
      node('small','关上日志，留待稍后回答。',body);
    } else if (tab==='local') {
      const camp=!!options.knot;
      node('small',(camp?game.scene.here.name:'东桥内街')+'　·　'+(camp?'旧绳':'七道门钉'),story);
      node('blockquote',camp?'一条绳上，七个结都闭着眼。':'“能帮我撑一会儿吗？还有两个孩子没过来。”',story);
      if (deed && !camp) {
        story.querySelector('blockquote').textContent=deed.clue+'。';
        if (!deed.received) node('p',deed.ready?'再从东桥走到旧街，留心掌心的动静。':'还少一点力气。把生命上限强化到 10，再从东桥走去旧街。',story);
      }
      for (const clue of ['gate','chime','knot']) if (options[clue]) {
        add(actions,clue,{type:'evidence',clue},{gate:'local',chime:'redbell',knot:'harbor'}[clue]);
      }
    } else {
      node('small',(voice.spread==='secret'?'私下传授':'广为人知')+'　·　'+voice.proof,story);
      const tips={
        listener:game.state.echo?'那一句话仍在耳畔。桥下不会再赐第二份回声。':
          '听说在桥下拱洞问祂，能听见上一个人的祈声。别处也能试，只是沉默照样耗费理智。',
        harbor:'闭着眼打七个结。船家说，无论听见什么动静，都别往水里看。',
        redbell:'三短，一长。把壶里的魂送上一份，远在桥头的人也能听清你的话。',
      };
      node('p',tips[tab],story);
      const row=node('div','',body);
      row.className='faithLevel';
      const label=node('strong',voice.level,row);
      label.setAttribute('aria-label',voice.level+'，深度 '+voice.depth);
      for (let i=1;i<=3;i++) node('i','',label).className=i<=voice.depth?'filled':'';
      for (const change of [-1,1]) {
        const key=(change>0?'more-':'less-')+tab;
        const name=change>0?'加深':'放淡';
        add(row,key,{type:'devote',to:tab,change},tab,[name,'你想'+name+'对'+voice.title+'的信仰。此刻不扣理智。']);
      }
      if (voice.feeling) node('p',voice.feeling,body).className='faithOmen';
      if (tab==='redbell') for (const offer of [true,false]) add(actions,offer?'signal':'withhold',{type:'pray',rite:'signal',offer});
      else for (const rite of tab==='listener'?['echo']:['veil','stare']) add(actions,rite,{type:'pray',rite});
    }
    body.append(actions);
    for (const line of effects) node('small',line,body).className='faithEffect';
    const box=node('section','',body);
    box.id='faithCheck';
    box.hidden=true;
    box.setAttribute('aria-live','polite');
    sheet.dataset.voice=tab;
    dialog.scrollTop=0;
    $('#content').scrollTop=0;
  }
  function show(focus) {
    if (conflict.active()) return notice(errors.in_encounter);
    if (game.scene.status==='fallen') return notice(errors.fallen);
    const {voices,pending,daily,options,deed}=game.forecast.faith;
    const tabs=[];
    if (pending) tabs.push(['palm','七响']);
    if (options.gate || options.knot || options.chime || deed) tabs.push(['local',options.gate || options.knot || options.chime?'此地':'掌痕']);
    for (const v of voices) tabs.push([v.id,v.title]);
    modal('祈愿日志');
    const sheet=node('div','');
    sheet.id='faithSheet';
    const stats=node('div','',sheet);
    stats.id='faithStats';
    const {balances,lives}=game.state;
    for (const text of ['理智 '+(lives.player.sanity?.current??'无'),'每日信仰 '+(daily?'−'+daily:'0'),'壶 '+balances.jug+' 份']) node('span',text,stats);
    const nav=node('div','',sheet);
    nav.id='faithTabs';
    nav.setAttribute('role','group');
    nav.setAttribute('aria-label','查看凭据与祈愿');
    for (const [key,name] of tabs) option(name,()=>draw(key,sheet),nav).dataset.voice=key;
    node('section','',sheet).id='faithBody';
    draw(focus??tabs[0][0],sheet);
  }
  function propose(line) {
    const {pending,options}=game.forecast.faith;
    if (conflict.active() || game.scene.status==='fallen') return false;
    if (options.gate && /^(?:我(?:想|来|要)?)?(?:替|帮)(?:人|他们|守卫|孩子们)(?:托住|托起|托)(?:东桥)?(?:侧闸|闸门|闸)[。！]?$/.test(line)) {
      show('local');
      $('#wish-gate').click();
      return true;
    }
    if (!pending) return false;
    const said=/^(?:我(?:想|要)?)?(追问|回答|答复)(?:一句)?\s*[：:]?\s*(?:“([^”]+)”|「([^」]+)」|"([^"]+)")[。！]?$/.exec(line);
    if (!said) return false;
    const ask=said[1]==='追问';
    if (ask && pending.question) { notice(errors.already_asked); return true; }
    show('palm');
    $(ask?'#wish-ask':'#wish-speak').click();
    const input=$('#petitionWords');
    if (input) {
      input.value=said[2]??said[3]??said[4];
      input.dispatchEvent(new Event('input'));
    }
    return true;
  }
  open.onclick=()=>show();
  return {paint,propose,local:()=>show('local'),command(line){
    if (!['祈愿','祈愿日志','信仰','掌心七响','收听祷告'].includes(line)) return false;
    show();
    return true;
  }};
}
