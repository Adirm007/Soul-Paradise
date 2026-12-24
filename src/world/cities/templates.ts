import { readFileSync } from 'node:fs'
import type { SettlementTemplate } from '../contracts.ts'
import type { CrisisSeed } from './types.ts'

export type Prototype={id:string;name:string;kind:string;shellKit:string;facilities:string[]}
export type Culture=SettlementTemplate & {stems?:string[];preferred?:string;specialties?:string[]}
type Point=[number,number]
export type Landform={
  name:string;keys:string[];edge:'cliff'|'canopy'|'water'|'skyline'|'cavern';water:number|null
  inn:string[];sites:[number,number,number][] // 跨区生长的方向、标高，与单片街道数量无关
  rim:Point[];channels:Point[][];ground:string;paving:[string,string];skirt:string;verge:string[]
  slope:{main:string[];cliff:string;foot:string;zones:{material:string;ring:Point[]}[]}
}
export const settlementData=JSON.parse(readFileSync(new URL('./settlement-templates.json',import.meta.url),'utf8')) as {
  landforms:Record<string,Landform>;scales:{id:string;name:string;min:number;max:number}[];cultures:Culture[];prototypes:Prototype[];crises:CrisisSeed[]
}
