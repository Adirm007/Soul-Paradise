import { content, localTime, snow } from './content.ts';
import type { Region } from './region.ts';
import type { World } from './rules.ts';
import { add } from './souls.ts';
import { hourAt, ticksPerDay } from './time.ts';

const line=snow.tram;
export const operatorId=line.operator;
export const operator=content.lives[operatorId]!;
export const hasTram=(region?:Region)=>!!region?.shade?.count;

// 旅人走哪条路都不影响交班，山上两站共用同一只钟。
export function operatorAt(region:Region) {
  if (!hasTram(region)) return;
  const hour=hourAt(localTime(region.ticks,line.to));
  return hour>=line.hours[0]! && hour<line.hours[1]! ? line.to : operator.home;
}

export type TramAction={type:'tram';move:'ride';from:'camp'|'cable'}|{type:'tram';move:'send';from:'cable'};
export type Punch=Pick<TramAction,'from'|'move'> & {tick:number};

export function parseTram(input:Record<string,unknown>):TramAction|undefined {
  const {type,from,move}=input;
  if (type!=='tram' || Object.keys(input).length!==3) return;
  if (move==='ride' && (from==='cable' || from==='camp')) return {type,from,move};
  if (move==='send' && from==='cable') return {type,from,move};
}

export function tramView(world:World) {
  const region=world.region;
  if (!region || !hasTram(region) || (region.at!==line.to && region.at!==line.from)) return null;
  const phase=world.encounters?.[line.to]?.phase;
  const night=phase==='peace';
  const tied=!night && phase!=='passed' && phase!=='won';
  const working=operatorAt(region)===line.to;
  const last=region.punch;
  const used=last && Math.floor(last.tick/ticksPerDay)===Math.floor(region.ticks/ticksPerDay) ? last : null;
  const status=tied?'tied':used?'used':working||night?'ready':'closed';
  const ticket=tied?null:snow.objects[line.ticket as keyof typeof snow.objects].name;
  return {status,name:line.name,night,working,ticket,used,hours:line.hours};
}

// 发车时验的是出发站和灰港日。05:30 的一趟在日结前入仓，06:00 抵达后可以用新票。
export function boarding(world:World,action:TramAction) {
  const view=tramView(world);
  if (!view || !world.region?.town || world.region.at!==action.from || !parseTram(action)) return 'out_of_reach';
  if (view.status==='tied') return 'tram_tied';
  if (view.status==='used') return 'punched';
  if (view.status==='closed') return 'tram_closed';
  if (action.move==='send' && !(world.balances.jug!>=1)) return 'insufficient';
}

export function punch(world:World,{move,from}:TramAction) {
  const region=world.region!;
  region.punch={tick:region.ticks,from,move};
  if (move==='send') {
    world.balances.jug=add(world.balances.jug!,-1);
    region.town!.reserve=add(region.town!.reserve,1);
  }
}
