// 玩家行动之后，只推进到下次可选择的时刻。保留对手剩余的速度条。
export type Gauge={player:number;night:number;foe:number};
export function cycle(fight:{gauge:Gauge;speed:number},ally:boolean,delay=false) {
  const gauge={...fight.gauge,player:0};
  const order:(keyof Gauge)[]=['player'];
  while(gauge.player<100) {
    gauge.player+=10;
    if(ally) gauge.night+=7;
    if (!delay) gauge.foe+=fight.speed;
    for(const who of ['night','foe'] as const) {
      if(gauge[who]>=100) { gauge[who]-=100;order.push(who); }
    }
  }
  order.push('player');
  return {order,gauge};
}
