import assert from 'node:assert/strict';
import {test} from 'node:test';
import {type WorldOp,TICKS_PER_DAY as DAY} from '../src/world/contracts.ts';
import {projectGambling,s3Menu,s3View,resolveGambling} from '../src/world/life-sim.ts';
import {advanceS2} from '../src/world/newspaper.ts';
import {voyageBook} from '../src/world/voyage-book.ts';
import {reg} from './fixtures/v2-world.ts';
import {lives,place,later,operate,refused,settled} from './fixtures/v2-life.ts';

test('十二张非航运赌桌走到底。筹码或封盏守恒，关键决策可从公开菜单取得，不公开暗手与牌靴',()=>{
  const played=new Set<string>();
  let tables=0;
  for(const g of reg.casinoGames.values()){
    if(g.kind==='voyage')continue;
    tables++;
    const initial=place(lives(g.city,'夜市'),g.venue);
    const game=g.id,stake=g.minBet,op='gamble',chips=g.kind==='liar_dice';
    const bet={op,action:'bet',game,stake,side:'red',number:32,chips};
    refused(initial,{...bet,stake:g.maxBet+1});
    refused(place(initial,null),bet);
    const start=chips?operate(initial,{op:'chips',amount:stake}):initial;
    assert.ok(s3Menu(start,reg).some(x=>x.op.game===game&&x.op.action==='bet'));
    let s=operate(start,bet);
    if(g.kind==='lottery'){
      assert.equal(s.casino.bets[0]!.target,'032');
      assert.equal(later(s,DAY-1).casino.history.length,0);
      s=later(s,DAY);
    }
    for(let n=0;s.casino.bets.length;n++){
      assert.ok(n<100,g.name+'未结束');
      const menu=s3Menu(s,reg).filter(x=>x.op.game===game).map(x=>x.op);
      const row=s3View(s,reg).casino.tables[0]!;
      for(const key of ['other','deck','lost','won'])assert.ok(!Object.hasOwn(row,key));
      if(g.kind==='arena')assert.ok(!Object.hasOwn(row,'point'));
      const select=(action:string,params:Record<string,unknown>={}):WorldOp=>{
        const choice=menu.find(x=>x.action===action);
        assert.ok(choice,g.id+': '+action);
        return {...choice,...params};
      };
      let next:WorldOp;
      switch(g.kind){
        case 'dice':next=select('roll');break;
        case 'cards21':next=select('stand');break;
        case 'liar_dice':next=row.call?select('challenge'):select('call',{count:1,face:1});break;
        case 'heat_ticket':next=select('swap',{index:2});break;
        case 'arena':next=select('move',{move:['heavy','guard','stab'][n%3]});break;
        case 'race':next=select('move',{move:row.heat>=4?'brake':'boost'});break;
        case 'archery':next=select('shoot',{aim:-row.point!});break;
        case 'hanafuda':next=select(menu.some(m=>m.action==='collect')?'collect':'play');break;
        default: assert.fail(g.kind);
      }
      s=operate(s,next);
    }
    assert.deepEqual(projectGambling(s,reg).assets?.bets,[]);
    const history=s.casino.history;
    assert.equal(history.length,1,game);
    assert.equal(s.pack.zhan+s.casino.chips-initial.pack.zhan,history[0]!.net);
    assert.ok(history[0]!.detail);
    assert.deepEqual(operate(start,bet),operate(start,bet));
    played.add(g.kind);
  }
  assert.equal(tables,12);
  assert.equal(played.size,10);
});

test('双向押航运。多日中途不派彩，到港与沉没分别结清，重放不二付，封盘后拒绝追加',()=>{
  const game='ashport.game.voyage_wager',g=reg.casinoGames.get(game)!;
  for(const [seed,outcome] of [['黑海0','lost'],['黑海1','returned']] as const){
    const at=(s:ReturnType<typeof lives>,tick:number)=>later(settled(advanceS2(s,reg,tick,seed)),tick);
    const s=at(place(lives('ashport',seed),g.venue),14);
    const ship=voyageBook(s)[0]!;
    assert.ok(ship.due-ship.depart>DAY*2);
    const bid={op:'gamble',stake:10000,game,voyage:ship.id,side:'lost'};
    assert.ok(resolveGambling(s,reg,bid).pending);
    assert.equal(s3Menu(s,reg).filter(x=>x.op.game===game&&x.op.voyage===ship.id).length,2);
    const both=operate(operate(s,bid),{...bid,side:'returned'});
    assert.equal(s.pack.zhan-both.pack.zhan,20000);
    const underway=at(both,ship.due-1);
    assert.equal(voyageBook(underway)[0]!.status,'sailing');
    assert.equal(underway.casino.history.length,0);
    refused(underway,bid);
    const paid=at(underway,ship.due);
    assert.equal(voyageBook(paid)[0]!.status,outcome);
    assert.equal(paid.casino.bets.length,0);
    assert.equal(paid.casino.history.length,2);
    assert.equal(paid.casino.wins,1);
    assert.equal(paid.casino.losses,1);
    assert.ok(!paid.economy.contracts.some(x=>x.kind==='insurance'));
    const probability=outcome==='lost'?ship.risk:1-ship.risk;
    assert.equal(paid.pack.zhan-both.pack.zhan,Math.floor(bid.stake*((1-g.houseEdge)/probability)));
    const repeat=at(paid,ship.due+DAY);
    assert.equal(repeat.pack.zhan,paid.pack.zhan);
    assert.deepEqual(repeat.casino.history,paid.casino.history);
  }
});
