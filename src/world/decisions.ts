import type { Segment } from '../sanity.ts';
import type { State, Turn } from './simulation.ts';
import type { Library } from './library.ts';

// 只提交选择编号和玩家自己的话。每次从当时的快照重建选项，实际代价与结果不从输入反序列化。
export type Decision={type:'choose';id:string;words?:string};
export type SegmentOptions={companionship?:string;borrowed?:boolean;lastMeal?:true};
export type Effect=SegmentOptions & {
  text:string;ticks?:number;afterTime?:()=>void;path?:Turn['path'];context?:Pick<Segment,'danger'|'rest'|'memory'>;
  battle?:{damage:number;guard:number;delay:boolean};reason?:never;
}|{reason:string;text?:never};
export type Option={
  label:string;detail:string;action:Decision;input?:string;
};
export type Panel={id:string;title:string;lines:string[];options:Option[]};
export type Context={s:State;kit:Library;lit:boolean;engaged:boolean;entry:boolean};
export type Chapter=ReturnType<typeof chapter>;

export function chapter(id:string,title:string) {
  const lines:string[]=[],options:Option[]=[];
  const rules=new Map<string,(words:string)=>Effect>();
  const panel:Panel={id,title,lines,options};
  function add(code:string,label:string,detail:string,perform:(words:string)=>Effect,input?:string) {
    const key=id+'/'+code;
    if (rules.has(key)) throw new Error('选择编号重复 '+key);
    const action:Decision={type:'choose',id:key};
    options.push({action,label,detail,...(input?{input}:{})});
    rules.set(key,perform);
  }
  function run(a:Decision):Effect {
    const option=options.find(o=>o.action.id===a.id);
    if (!option || (a.words!==undefined && !option.input)) return {reason:'unavailable'};
    return rules.get(a.id)!(a.words??'');
  }
  return {panel,add,run,lines};
}

export const wordsOk=(v:unknown):v is string=>typeof v==='string' && v.length>0 && v.length<=400 &&
  v.trim()===v && v.isWellFormed() && !/[<>\p{Cc}\p{Cf}\u2028\u2029]/u.test(v);
export function validDecision(v:Record<string,unknown>) {
  return Object.keys(v).every(k=>['type','id','words'].includes(k)) &&
    typeof v.id==='string' && /^[a-zA-Z0-9_./-]{1,150}$/.test(v.id) &&
    (!Object.hasOwn(v,'words') || wordsOk(v.words));
}
