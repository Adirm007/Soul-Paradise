// 一日从清晨六点起算，每段半小时。交班、日结和各地所见都读同一时刻。
export const ticksPerDay=48;
export const shiftLength=6;
export const hourAt=(ticks:number)=>(6+Math.floor(ticks/2))%24;
export const clockAt=(ticks:number)=>String(hourAt(ticks)).padStart(2,'0')+(ticks%2?':30':':00');
