import { result, changes } from './expedition.js';

const $=selector=>document.querySelector(selector);
const title={trace:'对照压痕',search:'查夹层',reflect:'借碗底反光'};
const engraving={trace:'沿着地板上的断口，把灯盘转到同一个方向。',
  search:'掀起底板，顺着轮齿一格一格试。需要半小时。',reflect:'把碗留在桌上，对着釉面里的倒影拨动灯盘。'};
const add=(a,b)=>(Math.round(a*1000)+Math.round(b*1000))/1000;
const svg=(tag,parent,attrs)=>{
  const el=document.createElementNS('http://www.w3.org/2000/svg',tag);
  for (const [key,value] of Object.entries(attrs)) el.setAttribute(key,String(value));
  parent.append(el);
  return el;
};
function symbol(parent,name,viewBox='0 0 32 32') {
  const image=svg('svg',parent,{viewBox,'aria-hidden':true});
  svg('use',image,{href:'#'+name});
  return image;
}

// 小图用房内实际占地，北朝上。熄灯时只画记住的铜环。
function plan(parent,{layout,chest,bowl,returnLamp}) {
  if (!layout) return symbol(parent,'copperRing','0 0 144 116').classList.add('darkRing');
  const sheet=svg('svg',parent,{id:'chestPlan',viewBox:'-12 -12 204 164',role:'img',
    'aria-label':'上北下南。亮框是木箱，圆纹标出原来的位置。'});
  svg('path',sheet,{d:'M76 0H0V140H76M104 0H180V140H104M82 2l8-8 8 8m-8-8V9M80 145h20m-16 4h12',class:'roomWall'});
  for (const bed of layout.bedding??[]) {
    const wide=['north','south'].includes(bed.facing);
    svg('rect',sheet,{x:bed.x*20+2,y:bed.y*20+2,width:wide?36:16,height:wide?16:36,rx:5,class:'roll'});
  }
  const {mark}=chest;
  for (const item of layout.items) {
    const x=(item.x+item.width/2)*20,y=(item.y+item.depth/2)*20;
    const group=svg('g',sheet,{transform:'translate('+x+' '+y+') rotate('+item.angle+')'});
    if (item.id==='chest') {
      svg('rect',group,{x:-10,y:-9,width:20,height:17,rx:2,class:'woodBox'});
      svg('path',group,{d:'M-10-2H10M-6-8V7M6-8V7M-3 10l3 4 3-4',class:'clasp'});
    } else {
      const w=item.bodyWidth*20,h=item.bodyDepth*20;
      svg('rect',group,{x:1-w/2,y:1-h/2,width:w-2,height:h-2,rx:item.id==='barrel'?9:2,class:'obstacle'});
      if (item.id==='counter' && bowl==='table') svg('circle',group,{cx:2.8,cy:2.88,r:4,class:'porcelain'});
    }
  }
  if (mark) {
    const group=svg('g',sheet,{class:'imprint',transform:'translate('+mark.x*20+' '+mark.y*20+') rotate('+mark.angle+')'});
    svg('circle',group,{r:13,'stroke-dasharray':mark.exposed?'1 3':'6 4'});
    if (mark.exposed) {
      svg('circle',group,{r:8});
      svg('path',group,{d:'M0-7 3 0 0 7-3 0ZM0 7v5'});
    }
  }
  if (returnLamp) {
    const [x,,z]=returnLamp.origin;
    svg('circle',sheet,{cx:x*20,cy:z*20,r:5,class:'beacon'});
  }
}

export function roomChest({act,modal,node,option,errors,notice,eventsOn,move}) {
  let game;
  const dialog=$('#modal');
  function paint(view) {
    game=view;
    const {chest,returnLamp,layout}=game.scene;
    if (!chest) return;
    const button=option('',()=>open(),$('#routes'));
    button.id='chest';
    button.dataset.phase=chest.phase;
    button.dataset.left=returnLamp?.remaining??0;
    button.setAttribute('aria-haspopup','dialog');
    symbol(button,chest.phase==='ready'?'lamp':'woodChest');
    node('span',returnLamp?'回程灯 '+returnLamp.remaining+' 段':!layout?'拉铜环':
      chest.phase==='ready'?'回程灯':chest.phase==='returned'?'木箱 · 灯纹':'木箱',button);
  }

  function open(intent='',draft='',quantity=2) {
    const {scene,forecast,state}=game;
    const {chest,layout,status,returnLamp}=scene;
    if (!chest) return notice(scene.interior?'先点亮房间，找到木箱。':'要到木箱旁才能查看。');
    if (!$('#workshop').hidden) return notice('退出布置后再查看木箱。');
    const {at,phase,souls,mark}=chest;
    const panic=['panic','hunted'].includes(status);
    const ready=phase==='ready';
    const planFor=forecast.chest;
    const selected=planFor?.[intent] && title[intent] && !planFor[intent].reason;
    modal(selected?title[intent]:scene.here.name+' · '+(ready?'回程灯':'木箱'));
    const sheet=node('section','');
    sheet.id='chestSheet';
    sheet.dataset.phase=phase;
    sheet.dataset.left=returnLamp?.remaining??0;
    const button=(parent,id,text,run)=>{
      const control=option(text,run,parent);
      control.id=id;
      return control;
    };
    const request=async (action,next='',words='')=>{
      const view=await act(action,words);
      if (!dialog.open || !sheet.isConnected || !view) return;
      if (!view.result.ok) return open();
      if (next==='done') {
        dialog.close();
        $('#chest')?.focus({preventScroll:true});
        return;
      }
      open(next,draft,action.amount??quantity);
      const feedback=$('#chestMessage');
      if (feedback) feedback.textContent=view.steps.at(-1).label+' '+(view.scene.chest?.words??'');
    };
    const action=(move,extra={})=>({type:'chest',at,move,...extra});
    const hero=node('div','',sheet);
    hero.className='lampChart';
    const drawing=node('div','',hero);
    plan(drawing,scene);
    if (layout) node('small',mark?'亮框为箱 · 圆纹是旧位':'亮框是木箱 · 上北下南',drawing);
    const notes=node('div','',hero);
    node('small',scene.clock+'　'+(scene.here.settled?'聚落内':'永夜中'),notes);
    const amount=(name,value,id)=>{
      const line=node('div','',notes);
      node('span',name,line);
      node('strong',value,line).id=id;
    };
    amount('随身壶',state.balances.jug+' 份','chestJug');
    amount('木箱',souls===null?layout?'已合盖':'看不清':souls+' 份','chestStock');
    if (layout && !selected) {
      const tools=node('nav','',notes);
      button(tools,'chestLid',souls===null?'打开箱盖':'合上箱盖',
        ()=>request({type:'lid',open:souls===null},intent)).disabled=panic;
      if (phase!=='returned' || mark?.exposed) button(tools,'chestMove','搬动',()=>{dialog.close();move();}).disabled=panic;
    }
    if (selected) {
      const {after,report}=planFor[intent];
      const preview=node('section','',sheet);
      preview.id='dialPreview';
      node('p',engraving[intent],preview);
      if (after.ticks) {
        node('strong',after.clock+'　理智 '+result(after),preview);
        node('small',changes(report),preview);
        node('small','提灯余 '+after.remaining+' 段，壶里还剩 '+after.jug+' 份。',preview);
      } else node('small','不走时，壶和木箱的存量不变。',preview);
      let words;
      if (eventsOn()) {
        const label=node('label','你的做法或对白',preview);
        words=node('textarea','',label);
        words.id='dialWords';
        words.maxLength=2000;
        words.rows=2;
        words.placeholder='可以留空，确认后演绎一次';
        words.value=draft;
      }
      const foot=node('footer','',preview);
      button(foot,'dialBack','回到木箱',()=>open());
      button(foot,'dialConfirm',after.ticks?'花半小时查夹层':'拨正灯盘',
        ()=>request(action(intent),'done',words?.value.trim())).className='gold';
      return;
    }
    const note=node('p',chest.words,sheet);
    note.id='chestMessage';
    note.setAttribute('role','status');
    if (ready) {
      const power=node('section','',sheet);
      power.className='burnTime';
      const gauge=node('div','',power);
      gauge.setAttribute('aria-hidden','true');
      for (let i=0;i<chest.duration;i++) node('i','',gauge).classList.toggle('on',i<returnLamp?.remaining);
      const reason=planFor.light.reason;
      const text=returnLamp?'还可照明 '+returnLamp.remaining+' 段':reason==='insufficient'?'箱里不足 '+chest.cost+' 份':
        '拉铜环 · 箱内用 '+chest.cost+' 份';
      button(power,'chestLight',text,()=>request(action('light'),'done')).disabled=!!reason;
      node('small',returnLamp?'离开房间，灯也会继续烧。':'照亮本屋 '+chest.duration+' 段，合盖也能拉。',power);
    }
    if (panic) {
      node('small',errors.panic,sheet);
      return;
    }
    if (!layout) return;
    if (phase==='returned') {
      const choices=node('section','',sheet);
      choices.id='dialOptions';
      const row=(id,name,hint,run)=>{
        const choice=button(choices,id,name,run);
        node('small',hint,choice);
        return choice;
      };
      if (mark?.exposed) row('chestTrace','对照压痕','不走时',()=>open('trace',draft));
      else row('chestMove','挪开木箱','先看摆放位置',()=>{dialog.close();move();});
      const slow=planFor.search;
      row('chestSearch','查夹层',slow.reason==='insufficient'?'过夜缺魂':slow.reason?'先开盖':'半小时',
        ()=>open('search',draft)).disabled=!!slow.reason;
      if (planFor.reflect) {
        if (scene.bowl==='pack') row('chestBowl','把白陶碗放上桌','借碗底反光',()=>request({type:'bowl',take:false},'reflect'));
        else row('chestReflect','借碗底反光',planFor.reflect.reason?'先带来白陶碗':'不走时',
          ()=>open('reflect',draft)).disabled=!!planFor.reflect.reason;
      }
      if (slow.reason==='insufficient') node('small','清晨六点要从壶中扣 '+forecast.journey.reserve+' 份，先把魂取回壶里。',choices);
    }
    if (souls===null) return;
    const section=node('details','',sheet);
    section.id='chestStore';
    section.open=phase==='unused' || phase==='marked' || intent==='deposit' || intent==='withdraw';
    node('summary','存取补给',section);
    const line=node('div','',section);
    line.className='chestTransfer';
    const label=node('label','份数',line);
    const input=node('input','',label);
    input.id='chestQty';
    input.type='number'; input.min='0.001'; input.step='0.001'; input.inputMode='decimal';
    input.value=quantity;
    const transfer=move=>request(action(move,{amount:input.valueAsNumber}),move);
    const deposit=button(line,'chestDeposit','存入',()=>transfer('deposit'));
    const withdraw=button(line,'chestWithdraw','取回',()=>transfer('withdraw'));
    const cost=node('small','',section);
    cost.id='chestCost';
    cost.setAttribute('role','status');
    let direction=intent;
    const update=()=>{
      const count=input.valueAsNumber, jug=state.balances.jug;
      const invalid=!input.validity.valid || !count || Math.round(count*1000)/1000!==count;
      deposit.disabled=invalid || count>jug;
      withdraw.disabled=invalid || count>souls;
      const reserve=forecast.journey.reserve;
      const take=direction==='withdraw' || (direction!=='deposit' && deposit.disabled && !withdraw.disabled);
      const short=take?withdraw.disabled:deposit.disabled;
      const remaining=add(jug,take?count:-count),missing=add(reserve,-remaining);
      cost.textContent=invalid?'份数须大于零，最多三位小数。':short?(take?'箱':'壶')+'里不足 '+count+' 份。':
        (take?'取回后':'存后')+'壶里余 '+remaining+' 份。'+(missing>0?'过夜还差 '+missing+' 份。':'过夜要留 '+reserve+' 份。');
      cost.classList.toggle('short',invalid || short || missing>0);
    };
    for (const control of [deposit,withdraw]) {
      const preview=()=>{direction=control===withdraw?'withdraw':'deposit';update();};
      control.onfocus=control.onpointerenter=preview;
    }
    input.oninput=update;
    update();
  }
  // 只带入意图。即使数量明确，也等玩家在箱边确认。
  function command(line) {
    const text=line.replace(/\s/g,'').replace(/[。！]$/,'');
    if (/^(查看|看看)?(木箱|回程灯|灯盘)$/.test(text) || /^(?:我(?:想|要)?)?(?:拉(?:一下|动)?铜环|点亮回程灯)$/.test(text)) {
      open();
      return true;
    }
    if (!game.scene.chest || !$('#workshop').hidden) return false;
    const action=text.replace(/^我(?:想|要|打算)?/,'');
    const deposit=/^(?:(?:往|在|向)木箱里?)?存(?:入|下)?([一二两三四五六七八九十]|\d+(?:\.\d+)?)份魂?$/.exec(action) ??
      /^(?:把|将)([一二两三四五六七八九十]|\d+(?:\.\d+)?)份魂存(?:进|入|在)木箱里?$/.exec(action);
    const withdraw=/^(?:从木箱里?)?取(?:回|出)([一二两三四五六七八九十]|\d+(?:\.\d+)?)份魂?$/.exec(action);
    if (deposit || withdraw) {
      const raw=(deposit??withdraw)[1];
      const count=/^\d/.test(raw)?raw:'零一二三四五六七八九十'.indexOf(raw.replace('两','二'));
      open(deposit?'deposit':'withdraw','',count);
      return true;
    }
    const first=action.split(/[，,。！]/,1)[0];
    const intent=/^(?:花半小时)?(?:查|慢查|查看|检查|搜查|翻看)(?:木箱|箱底)?(?:的)?夹层$/.test(first)?'search':
      /^(?:看|查看|读|对照|辨认)(?:地板上|旧位上)?的?压痕(?:拨正灯盘)?$/.test(first)?'trace':
      /^(?:借|借助|用|利用)(?:白陶)?碗底的?(?:反光|倒影)(?:(?:看|看清|看看|辨认|读|对照|拨正)(?:灯纹|灯盘))?$/.test(first)?'reflect':'';
    if (!intent) return false;
    if (action!==first && (!eventsOn() && $('#mode').value!=='local' || !game.forecast.chest?.[intent])) return false;
    open(intent,line);
    return true;
  }
  return {paint,open,command};
}
