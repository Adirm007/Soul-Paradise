import { createWorld, restTotal, settle, type Action, type RestStep, type Setup, type World } from './rules.ts';
import { engaged, present } from './encounter.ts';
import { heardWords, incoming, responseNote } from './faith.ts';
import { dawnNote, type East } from './settlement.ts';
import { surroundings } from './region.ts';
import { bellNote } from './mail.ts';
import { helper, partyName } from './party.ts';
import { bondNote } from './bonds.ts';
import { rejectedGuest, storeGuestFiles, type GuestFile } from './guests.ts';

import { Journal, type Request as Submission } from './journal.ts';

export type { Branch, Result } from './journal.ts';
export type Request = Submission<Action>;
export type Turn = {
  ticks: number;
  guest?:string;
  bond?:string;
  memory?:string;
  track?: string;
  prayer?: string;
  encounter?: string[];
  report?: NonNullable<World['reports']>[string];
  fallen?: boolean;
  echo?: string;
  priorEast?: East;
  place?:string;
  dawn?: {first:boolean;reserve?:number;shortfall?:number;auto?:true};
};

export class SoulLedger extends Journal<World, Action, Setup, Turn, GuestFile> {
  protected createWorld(setup:Setup) { return createWorld(setup); }
  protected rejected(action:Action) { return action.type==='guest' ? rejectedGuest(action) : action; }
  protected saveFiles(saveId:string,files:GuestFile[]) { storeGuestFiles(this.db,saveId,files); }

  protected resolve(state:World,action:Action) {
    const start = state.region?.ticks ?? 0;
    const alive = state.lives.player?.alive;
    const priorEast=state.region?.town?.east??'wild';
    const day=state.day;
    const inFight = engaged(state);
    const received = state.echo;
    const previousReport = state.reports?.player;
    const waiting = incoming(state);
    const previousBond=action.type==='bond'?state.bonds?.[action.id]:undefined;
    const support=action.type==='escort'?helper(state,'guide'):
      action.type==='segment' && action.activity==='help'?helper(state,'comfort'):null;
    const rest:RestStep[]|undefined = action.type==='settleDay' ? [] : undefined;
    const reason=settle(state,action,rest);
    if (reason) return {reason};
    const entry:{turn?:Turn}={};
    const ticks = (state.region?.ticks ?? 0) - start;
    const fallen = alive && !state.lives.player!.alive;
    const hasLog = action.type==='encounter' || (action.type==='invoke' && (inFight || action.item==='wind'));
    const report = rest ? restTotal(rest) : state.reports?.player;
    const changed = report && report !== previousReport;
    const heard = !waiting && incoming(state);
    if (action.type==='bond') entry.turn={ticks,bond:bondNote(action,previousBond,state.bonds![action.id]!)};
    const renamed=action.type==='travel' && state.region && (state.region?.layouts.hall?.bedding?.length ||
      state.region.town?.east==='waiting' || state.region.town?.east==='district');
    if (action.type==='party') entry.turn={ticks,guest:partyName(state,action.id),place:state.region?surroundings(state.region,'player').name:'灰港食堂'};
    if (action.type==='guest' && action.move==='remove') entry.turn={ticks,guest:state.guests![action.id]!.name};
    if (ticks || fallen || (support && support!=='night') || hasLog || changed || heard || renamed || action.type==='track' || action.type==='pray' || action.type==='respond' || action.type==='settlement' || action.type==='mail') {
      entry.turn = { ticks };
      if (support && support!=='night') entry.turn.guest=partyName(state,support);
      if (action.type==='segment' && action.memory) {
        const bond=state.bonds![action.memory]!;
        entry.turn.memory=bond.name||bond.base;
      }
      if (action.type==='mail' && action.move==='chime') entry.turn.prayer=bellNote(state.region!)!;
      if (renamed) entry.turn.place=surroundings(state.region!,'player').name;
      if (action.type==='settlement') entry.turn.priorEast=priorEast;
      const dawn = dawnNote(state,day);
      if (dawn) entry.turn.dawn=dawn;
      if (heard) entry.turn.prayer=heardWords(state,'player').join('\n\n');
      if (action.type==='respond') entry.turn.prayer=responseNote(state,action);
      if (action.type==='pray') {
        const event=state.prayers!.history.at(-1)!;
        entry.turn.prayer='“'+event.words+'”\n\n'+(event.sign??'没有回应。');
      }
      if (action.type==='track') {
        const fight=present(state)!;
        entry.turn.track=(fight.wild?.mark??'')+fight.name;
      }
      if (hasLog) entry.turn.encounter=present(state)!.log;
      if (changed) entry.turn.report = report;
      if (fallen) entry.turn.fallen = true;
      if (state.echo && !received) entry.turn.echo = state.echo.words;
    }
    return entry;
  }
}
