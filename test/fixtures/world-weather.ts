import assert from 'node:assert/strict';
import { library, validateLibrary, weatherKinds, type Climate, type Library, type WeatherKind } from './generated.ts';
import { sceneRef } from '../../src/world/scene.ts';
import { create } from '../../src/world/simulation.ts';
import { advanceWeather, initialWeather } from '../../src/world/weather.ts';
import { ticksPerDay } from '../../src/time.ts';

// 供同段室内外取景和换表复现。只换开局资料，仍经同一地区时钟、抽取和遮雨查询。
export const weight=(kind:WeatherKind):Climate['initial']=>({
  clear:0,cloudy:0,rain:0,fog:0,snow:0,[kind]:1,
});

export function weatherCycle(kinds:WeatherKind[],duration=2):Climate {
  return {id:'weather-cycle',name:'天气轮换',cold:kinds.includes('snow'),morningFog:1,
    initial:weight(kinds[0]!),patterns:kinds.map((kind,i)=>({
      kind,duration:[duration,duration],intensity:[80,80],wind:[20,80],next:weight(kinds[(i+1)%kinds.length]!),
    }))};
}

export function weatherKit(kind:WeatherKind='rain',duration=12):Library {
  const kit=structuredClone(library);
  const cycle=weatherCycle([kind],duration);
  kit.climates=[cycle];
  for (const r of kit.regions) r.climate=cycle.id;
  validateLibrary(kit);
  return kit;
}

// 专查地区段钟。此处不推进人物和收支，行动、重访及同版迁档走 world-weather.test.ts。
// 按地区对调资料顺序，用同一份时差网络约束重放。重排其他条目不能改天气抽取。
export function weatherBatch(count:number,prefix:string) {
  assert.ok(Number.isSafeInteger(count) && count>0);
  const kit=structuredClone(library),other=structuredClone(kit);
  other.regions.reverse();
  other.climates.reverse();
  for (const c of other.climates) c.patterns.reverse();
  validateLibrary(kit);
  validateLibrary(other);
  const totals={clear:0,cloudy:0,rain:0,fog:0,snow:0};
  const days=3;
  const failures:{seed:string;reason:string}[]=[];
  const samples=new Map<WeatherKind,unknown>();
  function replay(seed:string) {
    const s=create(seed,kit);
    const copy={...s,weather:initialWeather(seed,other,s.travel)};
    const ref=sceneRef(s);
    for (let tick=0;tick<=days*ticksPerDay;tick++) {
      if (tick) {
        s.ticks=copy.ticks=tick;
        advanceWeather(s,kit);
        advanceWeather(copy,other);
      }
      for (const r of kit.regions) {
        const a=s.weather[r.id]!;
        const record={seed,ref,area:r.id,tick,climate:r.climate};
        const label=JSON.stringify(record);
        assert.deepEqual(copy.weather[r.id],a,label);
        assert.ok(a.start<=tick && tick<a.end,label);
        assert.ok([a.wet,a.snow,a.intensity,a.wind.force].every(n=>n>=0 && n<=1),label);
        assert.ok(Math.abs(Math.hypot(a.wind.x,a.wind.z)-1)<1e-8,label);
        if (a.start!==tick) continue;
        const c=kit.climates.find(v=>v.id===r.climate)!;
        const spec=c.patterns.find(p=>p.kind===a.kind);
        assert.ok(spec && (a.kind!=='snow' || c.cold),label);
        const inRange=(v:number,bounds:number[])=>v>=bounds[0]! && v<=bounds[1]!;
        assert.ok(inRange(a.end-tick,spec.duration) && inRange(Math.round(a.intensity*100),spec.intensity) &&
          inRange(Math.round(a.wind.force*100),spec.wind),label);
        if (!samples.has(a.kind)) samples.set(a.kind,{...record,offset:s.travel.services[r.id]!.offset,weather:structuredClone(a)});
        totals[a.kind]++;
      }
    }
  }
  for (let i=0;i<count;i++) {
    const seed=prefix+'/'+i;
    try {replay(seed);}
    catch (error) {failures.push({seed,reason:String(error)});}
  }
  const summary={prefix,count,world:kit.version,campaign:kit.campaign.version,areas:kit.regions.length,days,
    rounds:totals,samples:Object.fromEntries(samples),failures};
  if (failures.length) throw new Error(JSON.stringify(summary));
  if (count>=100) for (const k of weatherKinds) assert.ok(totals[k]>0,k);
  return summary;
}

if (import.meta.main) console.log(JSON.stringify(weatherBatch(Number(process.argv[2]??100),process.argv[3]??'新风向')));
