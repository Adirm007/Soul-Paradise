import type { World } from './rules.ts';
import { shiftLength } from './time.ts';

export type Habitat = { canSpawn:boolean; distance:number; darkTicks:number; space:number };
export const ranges = ['street','arch'] as const;
export type Range = typeof ranges[number];
export type Deer = {
  id:string; name:string; bornAt:number; mark:string; nightKing:boolean;
  talent:'echo'|'mirror'|null;
  souls:number; maxHealth:number; speed:number; force:number;
};
type Colony = {
  run:number; herd:Deer[]; born:number; issued:number; caught:number; shipped:number;
  focus?:string;
};
export type Ecology = { through:number; grounds:Record<Range,Colony>; latest?:Record<Range,number> };

// 交班记录只公开交回来的数，未被遇见的生命和还在野地的魂不在簿上。
export function receipt(world:World) {
  const ledger=world.ecology;
  return {
    until:shiftLength-(world.region?.ticks??0)%shiftLength,
    latest:ledger?.latest ? {...ledger.latest} : null,
    shipped:ranges.reduce((total,key)=>total+(ledger?.grounds[key].shipped??0),0),
  };
}

// 从鹿群转交给现场后，生命账接管掉魂。绕行、平息的鹿离开这片空地，未收残魂仍可寻回。
export function tracked(world:World,site:Range) {
  return Object.values(world.encounters??{}).filter(fight=>fight.wild?.site===site &&
    (fight.phase==='won'?world.lives[fight.id]!.remains>0:!['passed','peace'].includes(fight.phase)));
}

function empty():Colony {
  return {run:0,herd:[],born:0,issued:0,caught:0,shipped:0};
}

// 试算仅用于灰港的沿阴鹿。每只至少要有连在一起的三格，黑暗越久越易出现异常。
// 两个概率都是本段条件概率，不设必出夜王的分界线。
export function pressure(ground:Habitat, run:number, occupants:number, kings=0) {
  const {distance,darkTicks,space,canSpawn}=ground;
  const capacity=Math.floor(space/3);
  if (!canSpawn || capacity<=occupants || distance===0) return {capacity,birth:0,king:0};
  const darkness=1 + Math.log2(1+darkTicks)/3 + Math.log2(1+run)/2;
  const weight=distance*darkness*Math.sqrt(space/6);
  const free=weight*(capacity-occupants)/capacity;
  // 灰港这两处小猎场各有一条靠近灯路的蹄道。它能容普通鹿，深暗处才会孕育异常。
  // 只约束下一次诞生。已经出现的个体不会因光照、追踪或改变边界而消失或降级。
  const deepSpots=Math.max(0,capacity-1);
  return { capacity, birth:free/(free+12), king:kings<deepSpots ? weight/(weight+150) : 0 };
}

// 地点、时刻与用途各有独立的抽样键。预览某处不会改变别处的下一次抽样。
function roll(key:string) {
  let n=2166136261;
  for(let i=0;i<key.length;i++) n=Math.imul(n^key.charCodeAt(i),16777619);
  n=Math.imul(n^(n>>>16),0x7feb352d);
  n=Math.imul(n^(n>>>15),0x846ca68b);
  return ((n^(n>>>16))>>>0)/4294967296;
}

const marks=['缺角','白蹄','灰额','斑背','银耳','褐尾'];

function born(world:World,site:Range,tick:number,key:string,king:boolean,used:Set<string>):Deer {
  let id='wild-'+site+'-'+tick;
  while ([world.lives,world.balances,world.devices].some(owners=>Object.hasOwn(owners,id))) id+='-';
  const variation=Math.floor(roll(key+'/body')*3);
  const talent=king ? (roll(key+'/talent')<.5?'echo':'mirror') : null;
  // 在诞生时避开重名，不能按查看顺序给活鹿改名。地面尚有残魂时也保留原记号。
  const start=Math.floor(roll(key+'/mark')*marks.length);
  let mark=marks[start]!;
  for (let i=1;used.has(mark);i++) {
    mark=marks[(start+i)%marks.length]!+(i<marks.length?'':'·'+(Math.floor(i/marks.length)+1));
  }
  return {id,mark,bornAt:tick,nightKing:king,talent,
    name:talent==='echo'?'叠影鹿':talent==='mirror'?'照水鹿':'沿阴鹿',
    maxHealth:(king?10:4)+variation, force:king?4:2, speed:(king?8:6)+variation,
    souls:king?4:1};
}

// 每个半小时只经过一次。旧快照从当前时间开始，不追补旧时段的收获。
export function rangeTick(world:World,ground:Record<Range,Habitat>) {
  const {ticks,at}=world.region!;
  const ecology:Ecology=world.ecology??={through:ticks,grounds:{street:empty(),arch:empty()}};
  const tick=ticks+1;
  if (tick<=ecology.through) return;
  const delivery=tick%shiftLength===0 ? {street:0,arch:0} : null;
  for (const site of ranges) {
    const area=ecology.grounds[site];
    const conditions=ground[site];
    area.run=conditions.canSpawn?area.run+1:0;
    if (!conditions.canSpawn) continue;
    // 每六段一班，只收异地未被追踪的普通个体。交班库存与玩家随身壶分开。
    if (site!==at && delivery) {
      const index=area.herd.findIndex(d=>!d.nightKing);
      if (index>=0) {
        const [deer]=area.herd.splice(index,1);
        area.caught++;
        area.shipped+=deer!.souls;
        delivery[site]=deer!.souls;
      }
    }
    const local=tracked(world,site);
    const living=local.filter(fight=>fight.phase!=='won');
    const occupants=area.herd.length+living.length;
    const kings=area.herd.filter(d=>d.nightKing).length+living.filter(f=>f.wild!.nightKing).length;
    const p=pressure(conditions,area.run,occupants,kings);
    const key=world.seed+'/east/'+site+'/'+tick;
    if (roll(key+'/birth')>=p.birth) continue;
    const used=new Set([...area.herd.map(d=>d.mark),...local.map(f=>f.wild!.mark)]);
    const deer=born(world,site,tick,key,roll(key+'/king')<p.king,used);
    area.herd.push(deer);
    area.born++;
    area.issued+=deer.souls;
  }
  if (delivery) ecology.latest=delivery;
  ecology.through=tick;
}
