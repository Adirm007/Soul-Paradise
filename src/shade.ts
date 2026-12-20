import type { Region, SiteId } from './region.ts';
import type { World } from './rules.ts';
import { snow } from './content.ts';
import { add } from './souls.ts';
import { ticksPerDay, clockAt } from './time.ts';

export type Shade = { count:number; job?:{ given?:number }; last?:{ given:number; signed:number } };
export type ShadeAction = {type:'shade';move:'start'|'cancel'|'deliver'|'sign'};
export function parseShade(input:Record<string,unknown>):ShadeAction|undefined {
  const {type,move}=input;
  if (type==='shade' && Object.keys(input).length===2 &&
    (move==='start' || move==='cancel' || move==='deliver' || move==='sign')) return {type,move};
}
const path=snow.events.mail.path;
const {fee,duration}=snow.jobs.wash;
const steps=path.length-1;
const arrival=duration+steps;
const home=arrival+steps;

// 交件时刻决定这趟往返的位置。即使旅人先签了收条，诺尔也要走完回程。
export function keeperTrip({ticks,shade}:Region) {
  const given=shade?.job?.given??shade?.last?.given;
  if (given===undefined || ticks-given>=home) return;
  const age=ticks-given;
  if (age<duration) return {at:path[steps]!,leg:'wash'} as const;
  if (age<arrival) return {at:path[arrival-age]!,leg:'down'} as const;
  if (age===arrival) return {at:path[0]!,leg:'stop'} as const;
  return {at:path[age-arrival]!,leg:'up'} as const;
}

function phase(region:Region) {
  const {shade,ticks}=region;
  if (!shade?.job) return shade?.last && (keeperTrip(region) ||
    Math.floor(shade.last.signed/ticksPerDay)===Math.floor(ticks/ticksPerDay))?'done':'offer';
  if (shade.job.given===undefined) return 'carry';
  const elapsed=ticks-shade.job.given;
  return elapsed<duration?'wash':elapsed<arrival?'down':'ready';
}

export function shadeView(region:Region,at:SiteId,viewer:string) {
  if (viewer!=='player' || !region.mail?.installed || !path.includes(at)) return null;
  const {shade}=region;
  const stage=phase(region);
  const due=shade?.job?.given===undefined?undefined:shade.job.given+arrival;
  const next=stage==='done' && shade?.last ?
    Math.max((Math.floor(shade.last.signed/ticksPerDay)+1)*ticksPerDay,shade.last.given+home):undefined;
  const when=(tick:number)=>'灰港第 '+(Math.floor(tick/ticksPerDay)+1)+' 天 '+clockAt(tick);
  return {phase:stage,fee,held:shade?.job?fee:0,count:shade?.count??0,
    due:due===undefined?null:when(due),left:due===undefined?0:Math.max(0,due-region.ticks),
    next:next===undefined?null:when(next)};
}

export function handleShade(world:World,action:ShadeAction) {
  const region=world.region;
  if (!region?.mail?.installed || !region.town ||
      region.at!==(action.move==='deliver'?path[steps]:path[0])) return 'out_of_reach';
  const {town,shade}=region;
  if (action.move==='start') {
    if (phase(region)!=='offer') return 'unchanged';
    if (town.reserve<fee) return 'no_freight';
    town.reserve=add(town.reserve,-fee);
    (region.shade??={count:0}).job={};
    return;
  }
  if (action.move==='cancel' && shade?.job && shade.job.given===undefined) {
    town.reserve=add(town.reserve,fee);
    delete shade.job;
    if (!shade.count) delete region.shade;
    return;
  }
  if (action.move==='deliver' && shade?.job && shade.job.given===undefined) {
    shade.job.given=region.ticks;
    return;
  }
  if (action.move==='sign' && shade?.job?.given!==undefined && phase(region)==='ready') {
    world.balances.jug=add(world.balances.jug!,fee);
    shade.last={given:shade.job.given,signed:region.ticks};
    delete shade.job;
    shade.count++;
    return;
  }
  return 'shade_unavailable';
}
