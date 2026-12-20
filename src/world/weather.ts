import { randomFrom } from '../furniture.ts';
import { hourAt, ticksPerDay } from '../time.ts';
import { weatherKinds, type Climate, type Library, type WeatherKind } from './library.ts';
import type { State } from './simulation.ts';
import type { Travel } from './travel.ts';
import { seasonAt, seasonalWeights } from './calendar.ts';

export { observeWeather, type WeatherSight } from './weather-sight.ts';

// 段号是全局半小时，生效范围 [start,end)。风向为世界坐标去向，x 东、z 南。
// 强度、风力及露天表面的余湿和积雪都存成 0..1，不保存逐个地块或粒子。
export type Weather={
  kind:WeatherKind;intensity:number;wind:{x:number;z:number;force:number};
  start:number;end:number;wet:number;snow:number;
};

const d=Math.SQRT1_2;
const compass=[[0,-1],[d,-d],[1,0],[d,d],[0,1],[-d,d],[-1,0],[-d,-d]] as const;

function draw(seed:string,area:string,climate:Climate,calendar:Library['calendar'],offset:number,start:number,previous?:Weather):Weather {
  // 每个抽取项有自己的地址。换表、换区段或多取一次观察结果都不消耗其他用途的序列。
  const roll=(key:string,n:number)=>randomFrom(JSON.stringify([seed,'weather',area,start,key]))(n);
  const sample=(key:string,range:number[])=>range[0]!+roll(key,range[1]!-range[0]!+1);
  const hour=hourAt(start+offset+ticksPerDay);
  const weights=previous?climate.patterns.find(p=>p.kind===previous.kind)!.next:climate.initial;
  const season=seasonalWeights[seasonAt(start,calendar).season];
  const chances=weatherKinds.map(k=>weights[k]*season[k]*(k==='fog' && hour>=5 && hour<9?climate.morningFog:1));
  let choice=roll('kind',chances.reduce((a,b)=>a+b,0));
  const kind=weatherKinds[chances.findIndex(weight=>(choice-=weight)<0)]!;
  const spec=climate.patterns.find(p=>p.kind===kind)!;
  const [x,z]=compass[roll('direction',compass.length)]!;
  return {kind,intensity:sample('intensity',spec.intensity)/100,wind:{x,z,force:sample('wind',spec.wind)/100},
    start,end:start+sample('duration',spec.duration),wet:previous?.wet??0,snow:previous?.snow??0};
}

export function initialWeather(seed:string,kit:Library,network:Travel):Record<string,Weather> {
  const climates=new Map(kit.climates.map(c=>[c.id,c]));
  return Object.fromEntries(kit.regions.map(({id,climate})=>[
    id,draw(seed,id,climates.get(climate)!,kit.calendar,network.services[id]!.offset,0),
  ]));
}

// 每段用整百分点评估露天积水与积雪。先融后干，刚融出的水在本段保留。
// 数值只供画面和叙述，不参与通行、照明、费用或战斗。
function finishSegment(now:Weather) {
  const {kind,intensity}=now;
  const snow=Math.round(now.snow*100),wet=Math.round(now.wet*100);
  const melt=Math.min(snow,kind==='snow'?0:kind==='rain'?15:kind==='clear'?9:3);
  const gain=kind==='snow'?Math.ceil(intensity*24):0;
  const rain=kind==='rain'?Math.ceil(intensity*36):0;
  const dry=rain?0:kind==='clear'?12:kind==='fog'?2:5;
  now.snow=Math.min(100,snow+gain-melt)/100;
  now.wet=Math.min(100,Math.max(0,wet-dry)+melt+rain)/100;
}

// 仅在 crossTick 已完成这一段的扣费后调用一次。尚未到访与已经离开的地区也走相同的段钟。
export function advanceWeather(s:State,kit:Library):void {
  for (const {id,climate} of kit.regions) {
    const now=s.weather[id]!;
    finishSegment(now);
    if (now.end===s.ticks) {
      const table=kit.climates.find(c=>c.id===climate)!;
      s.weather[id]=draw(s.seed,id,table,kit.calendar,s.travel.services[id]!.offset,s.ticks,now);
    }
  }
}
