const $=selector=>document.querySelector(selector);
const labels={idle:'邮件',up:'灯芯上山',arrived:'信已送达',down:'回信下山',ready:'收到回信',
  carried:'装上镜片',installed:'镜灯已亮',away:'邮件'};
const seal={idle:'待寄',up:'上行',arrived:'送达',down:'回程',ready:'已到',carried:'已取',installed:'已亮',away:'在途'};
const titles={send:'寄出信件',take:'取出镜片',install:'装上镜片',chime:'追踪铃声'};
const stamps={offer:'待领',carry:'上山',wash:'清洗',down:'下山',ready:'到货',done:'已付'};
const steps={offer:'换灯罩',carry:'送往日井镇',wash:'诺尔在洗灯罩',down:'灯罩下山',ready:'营火签收',done:'已签收'};
const actions={start:'领取灯罩',cancel:'退回灯罩',deliver:'交给诺尔',sign:'签收领酬'};

export function postOffice({act,modal,node,option,errors,notice,guide,eventsOn}) {
  let game;
  function paint(view) {
    game=view;
    const {mail,status,here}=view.scene;
    const button=$('#mail');
    button.hidden=!mail || status==='fallen';
    $('#guide').textContent=mail?'雪路图':'东桥指南';
    if (!mail) return;
    button.dataset.status=mail.status;
    const job=view.scene.shade;
    button.dataset.shade=job?.phase??'';
    button.querySelector('span').textContent=job ? ({offer:'换灯罩',carry:'送灯罩',wash:'清洗中',down:'灯罩下山',ready:'待签收',done:'已签收'})[job.phase] :
      mail.status==='carried' && here.id!=='ridge'?'镜片在手':labels[mail.status];
    button.title=job?'换灯罩 · 查看邮件':'把正午寄下山 · 邮件与邮箱';
  }
  function receipt(book,draft) {
    const {scene,forecast,state}=game;
    const {phase,fee,held,count,due,left,next}=scene.shade;
    const place=scene.here.id;
    const order=forecast.shade;
    const slip=node('section','',book);
    slip.id='shadeSlip';
    const top=node('div','',slip);
    top.append($('#shadePrint').content.cloneNode(true));
    const details=node('div','',top);
    node('small','灰港运输单　№ '+String(count+(phase==='done'?0:1)).padStart(3,'0'),details);
    node('strong','铜边灯罩',details);
    node('span',phase==='done'?'运费已入壶  +'+fee+' 份':held?'已预留运费  '+held+' 份':'运费  '+fee+' 份魂',details);
    const instruction={
      offer:place==='camp'?'把熏黑的灯罩送到日井镇。诺尔洗净后送回来，你在营火签收。':'镜灯亮了。回到野地营火，可以接一趟送灯罩的活。',
      carry:place==='well'?'诺尔在井沿等你。把灯罩交给他，半小时洗净，再走三段下山。':
        '沿雪路向东，把灯罩送到日井镇的诺尔手里。交件前可在营火退回。',
      wash:'诺尔要用半小时洗净灯罩。可以在井边休整一段，跟他一起下山。',
      down:'沿雪路向西回营火。你可以先走，灯罩送到后会留在火堆旁。',
      ready:place==='camp'?'灯罩已经洗净。签收后把灯罩装回去，运费倒进随身壶。':'按约定，灯罩已经送到野地营火。回去签收就能领运费。',
      done:'灯罩擦干净了。透过玻璃，能看清灯芯上细细的麻线。'
    }[phase];
    node('p',instruction,slip);
    const note=phase==='done'?'下次领件　'+next:
      due?(left?'还需 '+left+' 段　':'到货　')+due:
      held?'退件时运费退回灰港仓库。':'领件时从灰港仓库预留 '+fee+' 份，签收后付给你。';
    node('small',note,slip);
    if (order?.move==='sign') node('small','随身壶　'+state.balances.jug+' → '+(Math.round((state.balances.jug+held)*1000)/1000)+' 份',slip);
    if (order?.reason) node('p',errors[order.reason]||'暂时无法交接。',book);
    if (scene.mail.letter) {
      const old=node('details','',book);
      node('summary','重读原信与回信',old);
      letterPair(old,scene.mail);
    }
    let words;
    if (order && !order.reason && eventsOn()) {
      const field=node('label','这次交接，你想怎么做？',book);
      field.className='eventField';
      words=node('textarea','',field);
      words.id='eventLine';
      words.rows=2;
      words.maxLength=2000;
      words.value=draft;
      words.placeholder='可以写动作或对白，也可以留空';
      node('small','确认后按这张单交接，模型演绎一次。',field);
    } else if (draft) {
      node('small','本地只办理这笔交接，其他做法可在启用模型后再谈。',book);
    }
    const foot=node('footer','',book);
    option('查看雪路图',()=>guide(),foot);
    if (!order) return;
    const {move}=order;
    const button=option(actions[move],async ()=>{
      button.disabled=true;
      const result=await act({type:'shade',move},words?.value.trim());
      if (!result?.result?.ok) { button.disabled=false; return; }
      if (!$('#modal').open || !book.isConnected) return;
      $('#modal').close();
      notice({start:'带上灯罩，向东去日井镇。',cancel:'灯罩已退回，运费退还灰港仓库。',
        deliver:'诺尔收下了灯罩。休整半小时就能跟他一起走。',sign:'签收完成，随身壶收到 '+fee+' 份魂。'}[move]);
    },foot);
    button.id='shade-'+move;
    if (move!=='cancel') button.className='gold';
    button.disabled=!!order.reason;
  }
  function letterPair(parent,mail) {
    const letter=node('blockquote','',parent);
    node('small','寄往山上',letter);
    node('p',mail.letter,letter);
    if (mail.reply) {
      node('small','日井镇回信',letter);
      node('p',mail.reply,letter);
    }
  }
  function open(draft,how='') {
    const {scene,forecast}=game;
    const {mail,here}=scene;
    if (!mail) return notice('先到野地营火，那里有人送信上山。');
    if (scene.status==='fallen') return notice('你已倒下。可从旅途记录另开分支。');
    modal(scene.shade?'营火与日井镇':'把正午寄下山');
    const book=node('section','');
    book.id='mountainBook';
    const head=node('div','',book);
    head.className='postmark';
    const lettering=node('div','',head);
    const clocks=node('small','',lettering);
    node('span','营火 '+scene.innClock,clocks);
    node('span','日井镇 '+scene.snowClock,clocks);
    if (scene.shade) {
      node('strong',steps[scene.shade.phase],lettering);
      node('b',stamps[scene.shade.phase],head);
      return receipt(book,how);
    }
    node('strong',mail.status==='idle'?'寄往日井镇 · 诺尔收':mail.status==='away'?'邮差还在路上':labels[mail.status],lettering);
    node('b',seal[mail.status],head);
    const say=line=>node('p',line,book);
    const hint=line=>node('small',line,book);
    let field;
    if (mail.status==='idle') {
      if (here.id==='camp') {
        say('日井镇的诺尔需要一卷白麻灯芯。邮差可以把你写的信一起捎上山。');
        field=node('input','',book);
        field.id='letter';
        field.autocomplete='off';
        field.setAttribute('aria-label','写给诺尔的信');
        field.placeholder='写给诺尔，至多 120 字';
        field.value=typeof draft==='string'?draft:'山下的雪路太暗。能借一点天井的太阳吗？';
        hint('三段送到，诺尔回信一段，再走三段回到营火。可跟着邮差上山，也可以在这里等。');
      } else say(here.id==='well'?'诺尔的线轴空了。你可以在野地营火把灯芯和信一起寄给他。':
        '邮差每天沿这条路把信送到日井镇。回到营火，可以请他把一卷白麻灯芯捎上山。');
    } else {
      if (mail.words) say(mail.words);
      if (mail.letter) letterPair(book,mail);
      if (mail.status==='up') hint('出发后三段抵达日井镇。跟着邮箱向东走，山脊上记得带灯。');
      if (mail.status==='arrived') hint('诺尔正写回信。休整半小时，就能看到他把回信封进邮箱里。');
      if (mail.status==='down') hint('沿原路向西回到营火，再取出镜片。');
      if (mail.status==='away') say('邮差上山三段，等一段回信，再下山三段。到野地营火看邮箱回来了没有。');
      if (mail.status==='ready') hint('取走镜片，带到背光山脊。装镜时需要照明。');
      if (mail.status==='carried') say(here.id==='ridge'?'路标背后的空灯正好能装下这枚镜片。':
        '镜片已在背包里。前往背光山脊，灯下才能看清灯槽。');
      if (mail.status==='installed') say('镜灯把营火的光送到山脊。它能照亮脚下的雪，山脊仍在永夜。');
      if (mail.heard) say(mail.heard);
    }
    const moves=[];
    if (here.id==='camp' && mail.status==='idle') moves.push('send');
    if (here.id==='camp' && mail.status==='ready') moves.push('take');
    if (here.id==='ridge' && mail.status==='carried') moves.push('install');
    const chime=forecast.mail.chime;
    if (!chime.reason && !mail.here) {
      hint('追踪铃声可以确认邮件位置。消耗理智 '+chime.cost+'，余 '+chime.current+'。'+
        (chime.current<=15?'会遇到独见追杀。':chime.current<=30?'会陷入惊恐。':''));
      moves.push('chime');
    } else if (mail.status==='away' && chime.reason==='no_proof') hint('在东桥内街学过传讯术，可以追踪铃声确认邮件位置。');
    else if (chime.reason==='low_sanity') hint('理智不足，暂时无法追踪铃声。');
    const foot=node('footer','',book);
    option('查看雪路图',()=>guide(),foot);
    for (const move of moves) {
      const {reason}=forecast.mail[move];
      if (reason) hint(reason==='need_light'?'看不清灯槽。先点灯照亮它。':errors[reason] || '现在还做不到。');
      const button=option(titles[move],async ()=>{
        const action={type:'mail',move};
        if (move==='send') {
          const line=field.value.trim();
          if (!line || [...line].length>120) {
            field.setCustomValidity(errors.invalid_letter);
            field.reportValidity();
            field.oninput=()=>field.setCustomValidity('');
            return;
          }
          action.words=line;
        }
        button.disabled=true;
        const result=await act(action);
        if (!result?.result?.ok) { button.disabled=false; return; }
        if (!$('#modal').open || !book.isConnected) return;
        if (move==='chime') return open();
        $('#modal').close();
        notice({send:'邮箱出发了。沿山脊向东，三段到日井镇。',take:'收到银背镜片。到背光山脊装灯。',install:'路标背面亮起了镜灯。'}[move]);
      },foot);
      button.className='gold';
      button.disabled=!!reason;
      button.id='mail-'+move;
    }
  }
  function command(line) {
    const job=game.forecast.shade;
    if (job && !job.reason && (eventsOn() || $('#mode').value==='local')) {
      const phrase={
        start:/^我(?:想|要|打算)?(?:在营火边?)?领(?:取|走|一只)?(?:这只|那只)?(?:铜边)?灯罩/,
        cancel:/^我(?:想|要|打算)?(?:把(?:这只|那只)?灯罩退回|退回(?:这只|那只)?灯罩)/,
        deliver:/^我(?:想|要|打算)?(?:把|将)(?:这只|那只)?(?:铜边)?灯罩(?:递|交|送)给诺尔/,
        sign:/^我(?:想|要|打算)?(?:在营火边?)?签收(?:这只|那只)?(?:洗净的)?(?:铜边)?灯罩/,
      };
      if (phrase[job.move].test(line)) {
        open(undefined,line);
        return true;
      }
    }
    const draft=/^(?:我想|我)?(?:写信给诺尔|寄信|寄邮件)[：:]\s*(.+)$/u.exec(line);
    if (!draft && !/^(邮件|邮箱|寄信|寄出信件|取出镜片|装上镜片|追踪铃声|雪路图|换灯罩|领取灯罩|退回灯罩|交给诺尔|签收领酬|送灯罩|签收)[。！]?$/.test(line)) return false;
    if (line.startsWith('雪路图') && game.scene.mail) guide();
    else open(draft?.[1]);
    return true;
  }
  $('#mail').onclick=open;
  return {paint,open,command};
}
