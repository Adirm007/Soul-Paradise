import { result } from './expedition.js';

const $=id=>document.getElementById(id);
const stationName=up=>up?'索桥平台':'野地营火';
const mark=hour=>String(hour).padStart(2,'0')+':00';

// 声音只属于眼下这一面票。翻面、登车、关窗时连同尚在等待浏览器许可的试听一起撤销。
function stationBell(button) {
  const dialog=$('modal');
  let current,timer;
  function stop() {
    if (!current) return;
    clearTimeout(timer);
    dialog.removeEventListener('close',stop);
    current.close().catch(()=>{});
    current=undefined;
    button.disabled=false;
  }
  function silent() {
    stop();
    button.disabled=true;
    button.textContent='仅显示铃声字幕';
  }
  async function play(up) {
    if (button.disabled) return;
    button.disabled=true;
    let audio;
    try {
      audio=current=new AudioContext();
      dialog.addEventListener('close',stop);
      timer=setTimeout(silent,2000);
      await audio.resume();
      if (current!==audio) return;
      clearTimeout(timer);
      const length=up?1.32:.48;
      const start=audio.currentTime+.02;
      for (const time of up?[start]:[start,start+.52]) {
        for(const [pitch,volume] of [[740,.047],[1487,.014],[2030,.005]]) {
          const voice=audio.createOscillator(),gain=audio.createGain();
          voice.frequency.value=pitch;
          gain.gain.setValueAtTime(0,time);
          gain.gain.linearRampToValueAtTime(volume,time+.012);
          gain.gain.exponentialRampToValueAtTime(.0001,time+length);
          voice.connect(gain).connect(audio.destination);
          voice.start(time);
          voice.stop(time+length);
        }
      }
      timer=setTimeout(stop,up?1410:1100);
    } catch {
      if (current===audio) silent();
    }
  }
  return {play,stop};
}

export function station({act,modal,node,option,errors,notice,conflict,eventsOn}) {
  let game;
  const sign=$('tram');
  function paint(view) {
    game=view;
    const {scene:{tram,operator,status}}=view;
    sign.hidden=(!tram && !operator) || status==='fallen';
    sign.dataset.status=tram?.status??'off';
    sign.querySelector('span').textContent=tram?.ticket?'车票':tram?'缆车':'芬恩';
    sign.title=tram?tram.ticket||tram.name:'缆车工 · 收班';
  }
  function open(face='ride',words='') {
    const {scene,forecast,state}=game;
    const {tram,operator,here}=scene;
    if (conflict.active()) return notice(errors.in_encounter);
    if (!tram && !operator) return notice('这里没有缆车站。');
    modal(tram?.ticket??tram?.name??'缆车工 · 芬恩');
    const sheet=node('section','');
    sheet.id='tramSheet';
    const head=node('div','',sheet);
    head.className='ticketClocks';
    node('span','灰港 '+scene.innClock,head);
    node('span','白崖 '+scene.snowClock,head);
    const paper=node('div','',sheet);
    paper.className='linePrint';
    paper.append($('tramPrint').content.cloneNode(true));
    const line=node('div','',paper);
    const stub=node('b','',paper);
    const up=here.id==='camp';
    const terminus=stationName(up);
    line.textContent='野地营火　—　索桥平台';
    stub.textContent='白崖';
    const direction=up?'上山':'下山';
    const shift=tram?tram.hours.map(mark).join(' – '):'10:00 – 22:00';
    const service='芬恩在平台值班的时间是白崖 '+shift+'。';
    if (!tram) {
      node('p','芬恩坐在井边的小凳上，摘下手套，揉着冻僵的手指。',sheet);
      node('p','他用指节在凳沿上敲着站铃的节拍。一声长铃上山，两声短铃下山。',sheet);
      node('small',service,sheet);
      return;
    }
    if (tram.status==='tied') {
      node('p',up?'新洗的灯罩里，几粒雪正往天上落。通往索桥平台的缆绳绷得笔直。':
        '听铃鳐贴着缆绳游过，吊篮停在半空。它听得见第 1 格的站铃。',sheet);
      node('p',up?'沿背光山脊步行两段，去索桥平台看看。':'你仍能沿原路步行。走过去不会惊动它。',sheet);
      node('small',service,sheet);
      if (!up) {
        const meet=option('查看听铃鳐',()=>{ $('modal').close(); conflict.inspect(); },sheet);
        meet.id='meetRay';
      }
      return;
    }

    const sides=node('div','',sheet);
    sides.className='ticketSides';
    sides.setAttribute('role','group');
    sides.setAttribute('aria-label','选择票面');
    const front=option('正面　乘车',()=>choose('ride'),sides);
    const back=option('反面　托运',()=>choose('send'),sides);
    front.id='tramFront'; back.id='tramBack';
    const preview=node('p','',sheet);
    preview.id='ridePreview';
    preview.setAttribute('aria-live','polite');
    const note=node('small',tram.night?'听铃鳐夜里也来牵车。':service,sheet);
    const seal=tram.used;
    if (seal) note.textContent+=' 今天'+(seal.move==='send'?'已托运':'已乘车')+'。';
    note.textContent+=' 两面共用一次，灰港 06:00 恢复。';
    const signal=node('div','',sheet);
    signal.className='signal';
    signal.setAttribute('aria-live','polite');
    const caption=node('span','',signal);
    const test=option('试听站铃',()=>bell.play(up && front.ariaPressed==='true'),signal);
    const bell=stationBell(test);
    test.id='testBell';
    const drafts={ride:'',send:''};
    drafts[face]=words;
    let field,input;
    if (eventsOn()) {
      field=node('label','想怎样上车或交货？',sheet);
      field.className='eventField';
      input=node('textarea','',field);
      input.id='eventLine';
      input.maxLength=2000;
      input.rows=2;
      input.placeholder='可以留空。确认后演绎一次。';
      input.oninput=()=>{drafts[sheet.dataset.side]=input.value;};
    }
    const stamp=option('',null,sheet);
    stamp.id='stamp';
    function choose(move) {
      bell.stop();
      const ride=move==='ride';
      const estimate=forecast.tram[move];
      const after=estimate?.after;
      sheet.dataset.side=move;
      if (field) {
        field.hidden=!after || !after.alive;
        input.value=drafts[move];
      }
      sheet.dataset.punched=String(!!seal);
      line.textContent=ride?here.name+'　→　'+terminus:'索桥平台　→　灰港仓库';
      stub.textContent=seal?'已用':ride?'客票':'货票';
      front.ariaPressed=String(ride);
      back.ariaPressed=String(!ride);
      caption.textContent=up && ride?'一声长铃　上山':'两声短铃　下山';
      const warning=estimate?.reason;
      const plan=ride?'带上同行者，半小时到'+terminus+'。留守者在原地等。':
        '灰港仓库收下壶里的 1 份魂。半小时后，你仍在索桥平台。';
      preview.textContent=!estimate?'这里是野地营火。托运只能从索桥平台出发。'+
        (seal?'今天的票已用过。':'可以沿背光山脊步行上山，留着车票托运。'):
        warning==='insufficient'?(state.balances.jug<1 && !ride?'壶里不足一份魂。':'壶里不够支付清晨的日程。'):
        warning?errors[warning]??'暂时不能出发。':!after.alive?'追杀已到眼前。发车前你就会倒下。':
        plan+'\n'+after.clock+' 当地　理智 '+result(after)+'　壶余 '+after.jug+' 份';
      stamp.disabled=!after;
      stamp.textContent=seal?'今日已用':tram.status==='closed'?'已收班':!estimate?'请到索桥平台托运':after && !after.alive?'仍要冒险出发':
        ride?'确认乘车'+direction:'确认托运 1 份魂';
      stamp.onclick=async ()=>{
        if (!after || stamp.disabled || !sheet.isConnected) return;
        stamp.disabled=true;
        $('modal').close();
        const action={type:'tram',from:here.id,move};
        await act(action,eventsOn() && input && !field.hidden?input.value.trim():'');
      };
    }
    choose(face);
  }
  sign.onclick=()=>open();
  function command(raw) {
    const line=raw.replace(/\s/g,'').replace(/[。！]$/,'');
    if (/^(?:查看)?(?:双面车票|车票|缆车|缆车站)$/u.test(line)) {
      open();
      return true;
    }
    const ride=/^(?:我想|我要|我)?(?:坐|乘|乘坐|搭)缆车(上山|下山)?(?:[，,].+)?$/u.exec(line);
    const send=/^(?:我想|我要|我)?(?:托运(?:一|1)份魂|把(?:一|1)份魂捎给灰港(?:仓库)?)(?:[，,].+)?$/u.test(line);
    if (!send && !ride) return false;
    if (ride?.[1] && game.scene.tram && (ride[1]==='上山')!==(game.scene.here.id==='camp')) {
      notice('当前站只能乘车'+(game.scene.here.id==='camp'?'上山。':'下山。'));
      return true;
    }
    open(send?'send':'ride',raw);
    return true;
  }
  return {paint,open,command};
}
