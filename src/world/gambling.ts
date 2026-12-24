import life from '../../content/life.json' with { type: 'json' }
import { TICKS_PER_DAY as DAY, type CasinoGame } from './contracts.ts'
import { type Desk, type Menu, pos, ask, str, check, must, live, high, at, mark, pay, income, note, roll, contract, priceIndex } from './economy.ts'
import { voyageBook } from './voyage-book.ts'

const {casino,casinoRules}=life
const {lottery,cards21,dice,liar_dice:liar,voyage,heat_ticket:heat,arena,roulette,archery,race,hanafuda:hana}=casinoRules
const {cheat}=casino
const {credit}=life.economy
const drawRange=10**lottery.digits
const faces=Array.from({length:casino.dieSides},(_,i)=>i+1)
export const defaultCasinoGames:CasinoGame[]=life.casinoGames.map(game=>({
 ...game,cheat:{detect:cheat.base+Math.min(cheat.cap,game.maxBet/cheat.betScale),penalty:cheat.penalty},
 allowThroatPact:game.maxBet>casino.pledgeAbove
}))
type Round={
 id:string;game:string;kind:string;target:string;zhan:number;turn:number;hand:number[];other:number[];table:number[];deck:number[]
 won:number[];lost:number[];score:number;opponent:number;point:number;heat:number;odds:number;due:number
 cheat:boolean;peek:boolean;call:number;face:number;continued:boolean;chips:boolean
}
export type Casino={
 bets:Round[];chips:number;wins:number;losses:number;strikes:number;history:{id:string,game:string,detail:string,net:number}[]
 distress?:{id:string;game:string;loss:number;debt:number;canPledge:boolean}
}
function draw(d:Desk,b:Round,max:number,key:string){
 return Math.floor(roll(d,b.id+'.'+b.turn+'.'+key)*max)
}
function deck(d:Desk,b:Round,size:number){
 const pile=Array.from({length:size},(_,i)=>i)
 for(let n=size-1;n>0;n--){const m=draw(d,b,n+1,'deck'+n);[pile[n],pile[m]]=[pile[m]!,pile[n]!]}
 return pile
}
function take(b:Round){return must(b.deck.pop(),'牌靴已空')}
const card=(x:number)=>Math.min(cards21.faceValue,x%cards21.ranks+1)
function total(hand:number[]){
 const low=hand.reduce((n,c)=>n+card(c),0)
 return low<=cards21.target-(cards21.aceHigh-1)&&hand.some(x=>card(x)===1)?low+(cards21.aceHigh-1):low
}
function hanaScore(cards:number[]){
 const {lights,perMonth}=hana
 const bright=cards.filter(x=>lights.includes(x)).length
 const strips=cards.filter(x=>x%perMonth===1&&!hana.stripExceptions.includes(x)).length
 const beasts=cards.filter(x=>x%perMonth===0&&!lights.includes(x)||hana.extraBeasts.includes(x)).length
 const set=(s:number[])=>s.every(x=>cards.includes(x))
 return (bright>=hana.minBright?bright+(bright===hana.fullBright?hana.fullBonus:0):0)+hana.sets.filter(set).length*hana.setBonus+
   Math.max(0,beasts-hana.beastBase)+Math.max(0,strips-hana.stripBase)+Math.max(0,cards.length-bright-strips-beasts-hana.chaffBase)
}
function match(b:Round,c:number,captured:number[]){
 const other=b.table.filter(x=>Math.floor(x/hana.perMonth)===Math.floor(c/hana.perMonth))
 if(!other.length){b.table.push(c);return}
 const take=other.length===hana.perMonth-1?other:[Math.min(...other)]
 b.table=b.table.filter(x=>!take.includes(x));captured.push(c,...take)
}
function risk(d:Desk,b:Round,n:number){
 if(b.chips){check(d.s.casino.chips>=n,'筹码不足');d.s.casino.chips-=n}
 else pay(d,n,'赌桌押金',true)
}
function end(d:Desk,b:Round,multiple:number,explanation:string){
 const c=d.s.casino,g=must(d.r.casinoGames.get(b.game))
 const gross=Math.floor(b.zhan*multiple)
 const commission=casino.commissionFree.includes(g.kind)?0:Math.ceil(Math.max(0,gross-b.zhan)*g.houseEdge)
 // 偷换兑付条只影响赢注。船的生死、彩号和本金不因出千而改变。
 const payout=gross-commission+(b.cheat?Math.floor(Math.max(0,gross-b.zhan)*cheat.profit):0),net=payout-b.zhan
 if(b.chips)c.chips+=payout
 else income(d,payout,'派彩 '+g.name)
 if(net>0)c.wins++;else if(net<0)c.losses++
 c.bets=c.bets.filter(x=>x.id!==b.id)
 c.history.push({id:b.id,game:b.game,detail:explanation,net})
 note(d,g.name+' · '+explanation+'，净额 '+net+'厘。','gamble',{id:b.id,city:g.city,net})
 if(net<0&&d.s.pack.zhan<casino.distressBelow&&c.chips<casino.distressBelow){
   const debt=d.s.economy.debts.reduce((v,x)=>v+x.zhan,0)
   c.distress={id:b.id,game:b.game,loss:-net,debt,canPledge:!!g.allowThroatPact}
   note(d,'盘缠告罄，未清欠款'+debt+'厘。公证所可办普通信贷'+(g.allowThroatPact?'或高额喉契，逾期将当场窒息。':'。'),'credit',{id:b.id,debt},true)
 }
}
export function casinoClock(d:Desk){
 const bets=d.s.casino.bets
 if(!bets.length)return
 for(const b of [...bets]){
   if(b.kind==='voyage'){
     const v=voyageBook(d.s).find(v=>v.id===b.target)
     if(v&&(v.status==='returned'||v.status==='lost')){
       end(d,b,(v.status==='returned')===(b.point===1)?b.odds:0,v.name+(v.status==='lost'?'沉没':'归港'))
       d.s.economy.contracts=d.s.economy.contracts.filter(c=>c.id!==b.id)
     }
   }else if(b.kind==='lottery'&&d.now>=b.due){
     const n=Math.floor(roll(d,'lotto'+b.game+b.due)*drawRange)
     end(d,b,n===b.point?lottery.jackpot:n%100===b.point%100?lottery.lastTwo:n%10===b.point%10?lottery.lastOne:0,'开奖 '+String(n).padStart(lottery.digits,'0'))
   }
 }
}
const strikes=arena.moves
function play(d:Desk,b:Round,action:string){
 const {o,s}=d,t=b.turn++,g=must(d.r.casinoGames.get(b.game)),start=t===0
 const score=(ok:boolean,msg:string,mult=casino.evenMoney)=>end(d,b,ok?mult:0,msg)
 const log=(msg:string)=>note(d,g.name+' · '+msg,'gamble',{id:b.id})
 const die=(key:string)=>1+draw(d,b,casino.dieSides,key)
 switch(g.kind){
 case 'dice':{
   let n=die('a')+die('b')
   if(b.cheat&&draw(d,b,dice.cheatChanceDivisor,'weight')===0)n=b.point||dice.sevenOut
   if(start){
     if(dice.win.includes(n)||dice.lose.includes(n))return score(dice.win.includes(n),'首掷 '+n)
     b.point=n
   }else if(n===dice.sevenOut||n===b.point)return score(n!==dice.sevenOut,'立点'+b.point+'，掷出'+n)
   return log('掷出'+n+'，目标点 '+b.point+'。可再掷或退半注。')
 }
 case 'liar_dice':{
   if(start){
     b.hand=Array.from({length:liar.hand},(_,i)=>die('h'+i));b.other=Array.from({length:liar.hand},(_,i)=>die('o'+i))
     return log('手中 '+b.hand.join('、')+'，请叫骰。')
   }
   const count=(face:number)=>[...b.hand,...b.other].filter(x=>x===face).length
   if(action==='challenge'){
     check(b.call>0,'无人叫骰')
     return score(count(b.face)<b.call,'开盅 '+b.other+'，共'+count(b.face)+'个'+b.face)
   }
   const qty=pos(o.count,liar.hand*2),face=pos(o.face,casino.dieSides)
   check(qty>b.call||qty===b.call&&face>b.face,'请提高数量或同数提高面值')
   const own=b.other.filter(x=>x===face).length
   if(qty===liar.hand*2||qty>own+liar.bluffBase+draw(d,b,liar.bluffRange,'bluff'))return score(count(face)>=qty,'庄家质疑，开盅 '+b.other)
   const next=[...faces].sort((x,y)=>b.other.filter(n=>n===y).length-b.other.filter(n=>n===x).length)[0]!
   b.call=qty+(next>face?0:1);b.face=next
   return log('庄家叫 '+b.call+' 个 '+b.face+'，可加叫或质疑。')
 }
 case 'cards21':{
   if(start){
     b.deck=deck(d,b,cards21.cards);b.hand=[take(b),take(b)];b.other=[take(b),take(b)]
     if(total(b.other)===cards21.target||total(b.hand)===cards21.target)
       return end(d,b,total(b.hand)===total(b.other)?casino.push:total(b.hand)===cards21.target?cards21.natural:0,'首发 '+total(b.hand)+' 对 '+total(b.other))
   }else if(action==='double'||action==='hit'){
     if(action==='double'){
       check(b.hand.length===2&&b.zhan*cards21.double<=g.maxBet,'只可在初手且限额内加倍')
       if(b.zhan*cards21.double>casino.largeBet)high(d,'加倍后押金共'+b.zhan*cards21.double+'厘')
       risk(d,b,b.zhan*(cards21.double-1));b.zhan*=cards21.double
     }
     b.hand.push(take(b))
     if(total(b.hand)>cards21.target)return score(false,'爆牌 '+total(b.hand))
   }else check(action==='stand','请要牌、停牌或加倍')
   if(action==='double'||action==='stand'||total(b.hand)===cards21.target){
     while(total(b.other)<cards21.dealerStand)b.other.push(take(b))
     const x=total(b.hand),y=total(b.other)
     return end(d,b,x===y?casino.push:x>y||y>cards21.target?casino.evenMoney:0,'闲 '+x+' 对庄 '+y)
   }
   return log('手牌 '+b.hand.map(card)+'，共'+total(b.hand)+'点。庄家明牌 '+card(b.other[0]!))
 }
 case 'roulette':{
   const n=draw(d,b,roulette.slots,'wheel'),color=!n?'zero':roulette.red.includes(n)?'red':'black'
   const single=o.side==='number'
   check(single||o.side==='red'||o.side==='black','押红、黑或单号')
   return score(single?pos(o.number,roulette.slots-1,0)===n:color===o.side,'落球 '+n+' '+color,single?roulette.single:roulette.color)
 }
 case 'heat_ticket':{
   if(start){
     b.hand=[die('a'),die('b'),die('c')];b.point=Math.round(heat.base+heat.indexWeight*priceIndex(d))
     return log('热值 '+b.hand+' 目标 '+(b.point-heat.tolerance)+' 至 '+(b.point+heat.tolerance)+'。可调换一张。')
   }
   if(action==='swap')b.hand[pos(o.index,b.hand.length)-1]=die('swap')
   else check(action==='hold','换牌或保留')
   const sum=b.hand.reduce((v,x)=>v+x,0)
   return score(Math.abs(sum-b.point)<=heat.tolerance,'热压 '+sum,sum===b.point?heat.exact:heat.near)
 }
 case 'arena':{
   if(!start){
     const move=strikes.indexOf(str(o.move));check(move>=0,'选择重击、刺击或格挡')
     if(move!==b.point){if((move+strikes.length-1)%strikes.length===b.point)b.score++;else b.opponent++}
     log('对方出 '+strikes[b.point]+'，当前 '+b.score+' 比 '+b.opponent)
     if(b.score>=arena.points||b.opponent>=arena.points)return score(b.score>b.opponent,'擂台分胜负')
   }
   b.point=draw(d,b,strikes.length,'move')
   return log(arena.tells[(b.point+Number(draw(d,b,arena.feintRange,'tell')!==0))%strikes.length]+'，留心假动作。')
 }
 case 'archery':{
   if(!start){
     const aim=pos(o.aim,archery.wind,-archery.wind),skill=s.pc.skills.archery??0
     const deviation=skill>=archery.expert?archery.expertDrift:archery.noviceDrift
     const drift=draw(d,b,deviation*2+1,'drift')-deviation
     b.score+=Math.max(0,archery.bullseye-archery.missPenalty*Math.abs(aim+b.point+drift))
     b.opponent+=archery.rivalBase+draw(d,b,archery.rivalRange,'champ')
     if(t===archery.rounds)return score(b.score>b.opponent,'三轮 '+b.score+' 对 '+b.opponent,archery.payout)
   }
   b.point=draw(d,b,archery.wind*2+1,'wind')-archery.wind
   return log('侧风 '+b.point+'，左右修正 −'+archery.wind+' 至 +'+archery.wind+'。总分 '+b.score+' 对 '+b.opponent)
 }
 case 'race':{
   if(!start){
     const key=str(o.move),move=must(race.moves.find(x=>x.id===key),'请选行车方式')
     b.heat=Math.max(0,b.heat+move.heat+b.point)
     b.score+=move.speed+draw(d,b,race.speedRange,'speed')
     b.opponent+=race.rivalBase+draw(d,b,race.rivalRange,'rival')
     if(b.heat>race.maxHeat)return score(false,'轴温过高，矿车翻覆')
     if(t===race.rounds)return score(b.score>b.opponent,'赛程 '+b.score+' 对 '+b.opponent,race.payout)
   }
   b.point=draw(d,b,race.slopeRange,'slope')
   return log('轨道附加热 '+b.point+'，当前轴温 '+b.heat+'/'+race.maxHeat+'，里程 '+b.score+' 对 '+b.opponent)
 }
 case 'hanafuda':{
   if(start){
     b.deck=deck(d,b,hana.cards);b.hand=b.deck.splice(0,hana.hand);b.other=b.deck.splice(0,hana.hand);b.table=b.deck.splice(0,hana.table)
   }else{
     if(action==='collect'){check(hanaScore(b.won)>0,'尚未成役');return score(true,'收役 '+hanaScore(b.won),casino.evenMoney+hanaScore(b.won)*hana.perPoint)}
     if(hanaScore(b.won)>0)b.continued=true
     const idx=pos(o.index,b.hand.length)-1
     match(b,b.hand.splice(idx,1)[0]!,b.won);match(b,take(b),b.won)
     const ai=b.other.findIndex(x=>b.table.some(y=>Math.floor(x/hana.perMonth)===Math.floor(y/hana.perMonth)))
     match(b,b.other.splice(Math.max(0,ai),1)[0]!,b.lost);match(b,take(b),b.lost)
     const x=hanaScore(b.won),y=hanaScore(b.lost)
     if(y>0||!b.hand.length)return end(d,b,x===y?casino.push:x>y?(b.continued?hana.continued:casino.evenMoney):0,'役分 '+x+' 对 '+y)
   }
   return log('手札 '+b.hand.map(month)+'，场札 '+b.table.map(month)+'，役分 '+hanaScore(b.won))
 }
 case 'lottery':
   b.point=pos(o.number,drawRange-1,0);b.due=(Math.floor(d.now/DAY)+lottery.drawDays)*DAY;b.target=String(b.point).padStart(lottery.digits,'0')
   return log('券号 '+b.target+'，开奖段 '+b.due)
 case 'voyage':{
   const v=must(voyageBook(s).find(v=>v.id===o.voyage&&v.from===d.city&&v.status==='open'&&v.depart>d.now),'舱单已封或航次不符')
   check(o.side==='returned'||o.side==='lost','请押归航或沉没')
   b.target=v.id;b.point=Number(o.side==='returned');b.due=v.due
   b.odds=(1-g.houseEdge)/Math.max(voyage.minProbability,b.point?1-v.risk:v.risk)
   b.id=contract(d,'insurance',v.name+' · '+(b.point?'归航':'沉没')+'，押'+b.zhan+'厘',{due:v.due}).id
   return log('公证簿已锁定 '+v.name+'，派彩倍率 '+b.odds.toFixed(3)+'，预计第'+v.due+'段结案。')
 }
 default:throw new Error('该桌未登记规则')
 }
}
function month(c:number){return (1+Math.floor(c/hana.perMonth))+'月'+(1+c%hana.perMonth)}

export function applyGamble(d:Desk){
 const {s,o}=d,c=s.casino
 if(o.op==='chips'){
   at(d,'casino','arena')
   const n=pos(o.amount)
   if(o.side==='sell'){check(c.chips>=n,'筹码不足');c.chips-=n;income(d,n,'兑回筹码')}
   else{pay(d,n,'换筹码',true);c.chips+=n}
   note(d,'持有 '+c.chips+' 厘筹码');return
 }
 const g=live(d.r.casinoGames.get(ask(o.game??o.id)))
 check(g.venue===d.site?.id,'须在开局场所操作')
 const action=str(o.action??'bet')
 let b=c.bets.find(x=>x.game===g.id&&(!o.betId||x.id===o.betId))
 if(action==='bet'||action==='start'){
   check(!b||casino.deferred.includes(g.kind),'请先完成本桌上一局')
   const stake=pos(o.stake??o.amount??o.bet??o.zhan,g.maxBet,g.minBet)
   if(stake>casino.largeBet||o.op==='bet_big')high(d,g.name+' 押注 '+stake+' 厘。'+g.rules)
   b={game:g.id,id:mark(d,'bet'),kind:g.kind,target:g.venue,zhan:stake,turn:0,hand:[],other:[],table:[],deck:[],won:[],lost:[],
     score:0,opponent:0,point:0,heat:0,odds:0,due:0,cheat:false,peek:false,call:0,face:0,continued:false,chips:o.chips===true||o.chips==='筹码'}
   risk(d,b,stake);c.bets.push(b)
 }else{
   check(b&&b.turn>0&&!b.due,'无可操作的本桌赌局')
   if(action==='fold')return end(d,b,casino.fold,'认输退半注')
 }
 if(o.cheat===true||o.cheat==='出千'||action==='peek'){
   const skills=s.pc.skills
   const senses=Number(d.r.races.get(s.pc.race)?.mods.hearing??0)+(skills.hearing??0)+(skills.sleight??0)+(skills.occult??0)
   const aid=s.pack.relics.find(x=>x.id===o.relic&&x.appraised&&!x.fake&&!x.usedToday&&d.r.relics.get(x.id)?.mechanic.includes('shadow'))
   if(aid){aid.usedToday=true;s.pc.sanity.cur=Math.max(0,s.pc.sanity.cur-cheat.sanityLoss)}
   const chance=Math.max(cheat.detectionMin,Math.min(cheat.detectionMax,
     g.cheat.detect+cheat.perStrike*c.strikes-cheat.perSense*senses-(aid?cheat.relicAid:0)))
   if(roll(d,'caught'+b.id+b.turn+Number(b.peek))<chance){
     c.strikes++;const fine=Math.ceil(b.zhan/cheat.fineDivisor)
     end(d,b,0,'出千被查获')
     if(s.pack.zhan>=fine)pay(d,fine,'赌桌罚金',true)
     else{
       const due=d.now+DAY*cheat.fineDays
       const paper=contract(d,'fine','出千罚款 '+fine+' 厘',{due})
       s.economy.debts.push({id:paper.id,kind:'fine',creditor:g.venue,zhan:fine,due,throat:false})
     }
     note(d,g.cheat.penalty,'crime',{city:d.city},true);return
   }
   b.cheat=true
   if(action==='peek'){
     check(!b.peek,'已看过此轮底牌')
     b.peek=true;note(d,'窥见 '+(b.other.length?b.kind==='cards21'?b.other.map(card):b.other:b.point)+'，下张 '+(b.deck.length?card(b.deck.at(-1)!):'无'));return
   }
 }
 b.peek=false;play(d,b,action)
}
export function gambleMenu(d:Desk):Menu[]{
 const m:Menu[]=[]
 if(!d.site)return m
 const distress=d.s.casino.distress
 if(distress&&d.site.facilities.includes('notary')){
   const amount=Math.min(credit.loan.limit,distress.loss)
   m.push({label:'赌局亏空转信贷 '+amount+'厘',op:{op:'sign',kind:'credit',amount,days:credit.loan.days}})
   if(distress.canPledge)m.push({label:'以喉契周转赌资，七日违约即死',op:{op:'sign',kind:'throat',days:credit.throat.days,amount:distress.loss}})
 }
 if(d.site.facilities.some(x=>['casino','arena'].includes(x)))for(const side of ['buy','sell'])
   m.push({label:(side==='buy'?'兑换筹码':'赎回筹码')+' · 现有'+d.s.casino.chips,op:{op:'chips',amount:casino.chipAmount,side},fields:{amount:'数量（厘）'}})
 for(const g of d.r.casinoGames.values()){
   if(g.retired||g.venue!==d.site.id)continue
   const b=d.s.casino.bets.find(x=>x.game===g.id&&!x.due)
   const add=(action:string,label:string,more:Record<string,unknown>={},fields:NonNullable<Menu['fields']>={})=>
     m.push({label:g.name+' · '+label,detail:g.rules+' 限注 '+g.minBet+'–'+g.maxBet+'厘。',fields,
       op:{op:'gamble',game:g.id,action,...more}})
   if(!b){
     const bet=(label:string,params:Record<string,unknown>={},fields:NonNullable<Menu['fields']>={})=>
       add('bet',label,{stake:g.minBet,...params},{stake:'押金厘',chips:['封盏','筹码'],cheat:['守规','出千'],...fields})
     if(g.kind==='voyage'){
       for(const v of voyageBook(d.s))if(v.from===d.city&&v.status==='open'&&v.depart>d.now)
         for(const side of ['returned','lost'])bet(v.name+' · 第'+v.depart+'段起航 风险'+Math.round(100*v.risk)+'% '+(side==='returned'?'归航':'沉没'),{side,voyage:v.id})
     }else if(g.kind==='roulette'){
       bet('红',{side:'red'});bet('黑',{side:'black'});bet('单号',{side:'number',number:0},{number:'0–'+(roulette.slots-1)})
     }else if(g.kind==='lottery')bet('选号',{number:lottery.defaultNumber},{number:'0–'+(drawRange-1)})
     else bet('开局')
     continue
   }
   const k=b.kind
   if(k==='cards21'){add('hit','要牌 '+total(b.hand)+'点');add('stand','停牌');if(b.hand.length===2)add('double','加倍')}
   if(k==='dice')add('roll','再掷 · 立点 '+b.point)
   if(k==='liar_dice'){
     add('call','加叫 · 手中 '+b.hand,{count:b.call+1,face:1},{count:'数量',face:'点数'})
     if(b.call)add('challenge','质疑 '+b.call+'个'+b.face)
   }
   if(k==='archery')add('shoot','修正风偏 '+b.point,{aim:0},{aim:-archery.wind+' 至 '+archery.wind})
   if(k==='heat_ticket'){add('hold','保留 '+b.hand);add('swap','调换一张',{index:1},{index:'第几张'})}
   if(k==='arena')strikes.forEach((move,i)=>add('move',arena.labels[i]!,{move}))
   if(k==='race')for(const {id,name} of race.moves)add('move',name,{move:id})
   if(k==='hanafuda'){
     b.hand.forEach((c,i)=>add('play','出 '+month(c),{index:i+1}))
     if(hanaScore(b.won))add('collect','收役')
   }
   if(!b.peek)add('peek','出千窥牌（可能被罚）')
   add('fold','弃局退半注')
 }
 return m
}
