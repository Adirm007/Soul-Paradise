import { readFileSync } from 'node:fs'
import type { SettlementTemplate } from '../contracts.ts'
import type { CrisisSeed } from './types.ts'

export type Prototype={id:string;name:string;kind:string;shellKit:string;facilities:string[]}
export type Culture=SettlementTemplate & {stems?:string[];preferred?:string;specialties?:string[]}
export const settlementData=JSON.parse(readFileSync(new URL('./settlement-templates.json',import.meta.url),'utf8')) as {
  scales:{id:string;name:string;min:number;max:number}[];cultures:Culture[];prototypes:Prototype[];crises:CrisisSeed[]
}
