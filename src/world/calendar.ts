import { ticksPerDay } from '../time.ts';
import type { Library, WeatherKind } from './library.ts';
import type { State } from './simulation.ts';
import type { localTime } from './travel.ts';
import { cityVisit } from './scene.ts';
import { DAYS_PER_SEASON } from './narrative-sync.ts';

export const seasons=['spring','summer','autumn','winter'] as const;
export type Season=typeof seasons[number];
type Phase='dawn'|'morning'|'noon'|'afternoon'|'dusk'|'night'|'eternal';
type Calendar=ReturnType<typeof seasonAt> & {phase:Phase;sunProgress:number|null};

// 季界用世界经过的整段。到站改的是当地钟面，不回拨物候，也不刷新仍在持续的天气。
export function seasonAt(ticks:number,{seasonDays,startSeason}:Library['calendar']) {
  const span=seasonDays*ticksPerDay;
  const index=(seasons.indexOf(startSeason as Season)+Math.floor(ticks/span))%seasons.length;
  return {season:seasons[index]!,seasonDay:1+Math.floor((ticks%span)/ticksPerDay),seasonProgress:(ticks%span)/span};
}

// 以当地 06:00 为日照起点，首末一成留给晨昏。短日照地区也至少有一段黎明和一段黄昏。
// 可见天色另由门窗、当前楼层与遮蔽决定。
export function calendarAt(s:State,kit:Library,time:ReturnType<typeof localTime>,eternal:boolean):Calendar {
  const linked=!!cityVisit(s.v2),{season,day}=s.v2.time;
  const entry=linked?{season:season as Season,seasonDay:day,seasonProgress:(day-1+time.hour/24)/DAYS_PER_SEASON}:seasonAt(s.ticks,kit.calendar);
  if (eternal || !time.sunny) return {...entry,phase:eternal?'eternal':'night',sunProgress:null};
  const {offset,daylight}=s.travel.services[s.map.area.id]!;
  const segment=linked?(time.hour-6)*2:(s.ticks+offset+ticksPerDay)%ticksPerDay;
  const sunProgress=segment/(2*daylight-1);
  const phase=sunProgress<.1?'dawn':sunProgress<.4?'morning':sunProgress<=.6?'noon':sunProgress<=.9?'afternoon':'dusk';
  return {...entry,phase,sunProgress};
}

// 首轮相对权重，保持整数抽签。乘数严格为正，地区禁用、冷暖限制和不允许的后继仍保持零权重。
export const seasonalWeights:Record<Season,Record<WeatherKind,number>>={
  spring:{clear:4,cloudy:4,rain:6,fog:5,snow:2},
  summer:{clear:6,cloudy:4,rain:5,fog:3,snow:1},
  autumn:{clear:5,cloudy:4,rain:3,fog:6,snow:3},
  winter:{clear:3,cloudy:5,rain:2,fog:4,snow:8},
};
