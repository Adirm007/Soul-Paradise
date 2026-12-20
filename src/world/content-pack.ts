import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { library, validateLibrary, type Library } from './library.ts';

// 扩充包只提供数据。用原有工厂和积木解释它，不从用户目录加载脚本、图片、路径或改写规则。
export const packFilename='content-pack.json';
const world=['climates','regions','places','signs','items','creatures','fixtures','errands','motives'] as const;
const campaign=['disciplines','faiths','outfits','journeys','shipments','fleets','expeditions','investigations','stories'] as const;
function requirePack(ok:unknown,reason:string):asserts ok {
  if (!ok) throw new Error('自制内容包无效。'+reason);
}
function record(row:unknown,keys:readonly string[],name:string):asserts row is Record<string,unknown> {
  requirePack(row && typeof row==='object' && !Array.isArray(row) && Object.keys(row).every(k=>keys.includes(k)),
    name+' 含未知栏目或格式错误。');
}

// 同一类原件可能有多个形状，例如城镇地标和室内家具。逐层核字段，之后统一校验用途和跨表引用。
function shape(value:unknown,samples:unknown[]):boolean {
  if (Array.isArray(value)) {
    const examples=samples.filter(Array.isArray);
    return examples.length>0 && value.every(v=>shape(v,examples.flat()));
  }
  if (typeof value==='string' && /[\p{Cc}\p{Cf}<>]/u.test(value)) return false;
  if (!value || typeof value!=='object') return samples.some(e=>typeof e===typeof value && value!==null);
  const fields=Object.entries(value);
  return samples.some(example=>{
    if (!example || typeof example!=='object' || Array.isArray(example) || Object.keys(example).length!==fields.length) return false;
    return fields.every(([k,v])=>Object.hasOwn(example,k) && shape(v,[(example as Record<string,unknown>)[k]]));
  });
}

export function extendContent(input:unknown):Library {
  record(input,['format','id','version','name','requires','world','campaign'],'包头');
  const {format,id,version,name,requires}=input;
  requirePack(format==='soul-content-1' && typeof id==='string' && /^[a-z][a-z0-9-]{0,40}$/.test(id) &&
    id!==library.campaign.id && typeof name==='string' && name.trim()===name && name.length && name.length<=40 &&
    name.isWellFormed() && !/[\p{Cc}\p{Cf}<>]/u.test(name) &&
    typeof version==='number' && Number.isSafeInteger(version) && version>0,'请核对格式、编号、名称与版次。');
  record(requires,['world','campaign','version'],'依赖');
  requirePack(requires.world===library.version && requires.campaign===library.campaign.id &&
    requires.version===library.campaign.version,'底包不匹配，需世界第 '+library.version+' 版和 '+library.campaign.id+
    ' 第 '+library.campaign.version+' 版。请保留原游戏和存档，换用配套内容。');
  const kit:Library=structuredClone(library);
  let count=0;
  function add(group:unknown,keys:readonly string[],source:Record<string,unknown>,target:Record<string,unknown>) {
    if (group===undefined) return;
    record(group,keys,'内容');
    for(const key of keys) {
      if (!Object.hasOwn(group,key)) continue;
      const rows=group[key];
      requirePack(Array.isArray(rows),key+' 应为列表。');
      const samples=source[key] as {kind?:string}[];
      const destination=target[key] as unknown[];
      for(const [index,row] of rows.entries()) {
        const examples=key==='places'?samples.filter(p=>p.kind===row?.kind):samples;
        requirePack(shape(row,examples),key+' 第 '+(index+1)+' 项字段与底包不符。');
        destination.push(structuredClone(row));
        count++;
      }
    }
  }
  if (input.world!==undefined) {
    record(input.world,[...world,'calendar'],'世界资料');
    const {calendar,...tables}=input.world;
    if (Object.hasOwn(input.world,'calendar')) {
      requirePack(shape(calendar,[library.calendar]),'历书字段与底包不符。');
      kit.calendar=structuredClone(calendar) as Library['calendar'];
      count++;
    }
    add(tables,world,library,kit);
  }
  add(input.campaign,campaign,library.campaign,kit.campaign);
  requirePack(count,'至少要添加一项内容。');
  kit.extension={id,name,version};
  validateLibrary(kit);
  return kit;
}

export function readContent(file:string) {
  const bytes=readFileSync(file);
  let input:unknown;
  try {input=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));}
  catch {throw new Error('自制内容包必须是完整的 UTF-8 JSON。');}
  return extendContent(input);
}

export function worldContent(folder:string):Library {
  try {return readContent(join(folder,packFilename));}
  catch (error) {
    if ((error as NodeJS.ErrnoException).code==='ENOENT') return library;
    throw error;
  }
}

if (import.meta.main) {
  try {
    const path=process.argv[2];
    if (!path) throw new Error('请指定要校验的内容包 JSON。');
    const info=readContent(path).extension!;
    console.log(info.name+'（'+info.id+' 第 '+info.version+' 版）已通过资料校验。未改动存档。');
  } catch (error) {
    console.error(error instanceof Error?error.message:'无法读取内容包。');
    process.exitCode=1;
  }
}
