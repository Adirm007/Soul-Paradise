import type { V2State } from './contracts.ts'

// 赌桌与报社只读取实际航次快照，不触发交通及地图装配的初始化。
export type Voyage={id:string,line:string,name:string,from:string,to:string,depart:number,due:number,
  status:'open'|'sailing'|'returned'|'lost',risk:number,cargo:number,premium:number,payout:number,mission:string,charted?:boolean}
export function voyageBook(s:V2State):Voyage[] {
  return structuredClone((s.transport?.voyages as Voyage[]|undefined)??[])
}
