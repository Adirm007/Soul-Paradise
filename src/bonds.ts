import { partyView } from './party.ts';
import { plainLabel } from './guests.ts';
import type { World } from './rules.ts';
import { initial, knownPath, observe, route, surroundings, type SiteId } from './region.ts';
import { faithView } from './faith.ts';

export const skills={
  route:{name:'认得来路',text:'找出一条走过的路，回到结缘的地方。'},
  rest:{name:'安心一会儿',text:'休整半小时，想起这段经历，额外恢复 2 点理智。'},
};
type Skill=keyof typeof skills;
export type Moment={id:string;words:string};
export type Suggestion={id:string;change:number;names?:[string,string]};
type Subject={id:string;base:string;mark:string};
type Bond=Subject & {
  name:string; title:string; at:SiteId;
  score:number; unlocked:Skill[];
  names?:[string,string];
};
export type Bonds=Record<string,Bond>;
export type BondAction=
  | ({type:'bond';move:'share'} & Moment)
  | ({type:'bond';move:'accept'} & Suggestion)
  | {type:'bond';move:'start'|'edit'|'remember';id:string;name:string;title:string}
  | {type:'bond';move:'record';id:string;words:string;change:number};

const line=(value:unknown,limit:number):value is string=>typeof value==='string' && value.isWellFormed()
  && [...value].length<=limit && !/[\u0000-\u001f\u007f\u2028\u2029]/.test(value);
export function parseBond(input:Record<string,unknown>):BondAction|undefined {
  const {id,move,name,title,words,change,names}=input;
  if (input.type!=='bond' || typeof id!=='string' || !/^[a-zA-Z0-9_-]{1,100}$/.test(id)) return;
  const only=(...fields:string[])=>Object.keys(input).every(k=>['id','type','move',...fields].includes(k));
  if (move==='share' && only('words') && line(words,240) && words.trim())
    return {type:'bond',move,id,words:words.trim()};
  if (move==='accept' && only('change','names') && typeof change==='number' && Number.isInteger(change) && Math.abs(change)<=100) {
    if (names===undefined) return {type:'bond',move,id,change:change||0};
    if (Array.isArray(names) && names.length===2 && names.every(n=>line(n,16) && n.trim()))
      return {type:'bond',move,id,change:change||0,names:[names[0].trim(),names[1].trim()]};
  }
  if ((move==='start' || move==='edit' || move==='remember' && /^memory-[0-9a-f-]{36}$/.test(id) && typeof name==='string' && name.trim())
      && only('name','title') && line(name,48) && line(title,24))
    return {type:'bond',move,id,name:name.trim(),title:title.trim()};
  if (move==='record' && only('words','change') && line(words,240) && words.trim() && typeof change==='number'
      && Number.isInteger(change) && Math.abs(change)<=100)
    return {type:'bond',move,id,words:words.trim(),change:change||0};
}

const milestones=[{key:'route',threshold:40},{key:'rest',threshold:80}] as const;
function skillName(key:Skill,bond?:Bond) {
  return bond?.names?.[milestones.findIndex(skill=>skill.key===key)]??skills[key].name;
}
function relation(score:number) {
  return ['刚认识','熟悉','亲近','亲密','挚爱或同等深厚的关系','无可替代'][Math.floor(score/20)]!;
}

// 只列同行、来客和实际遇见的角色。同名桥工与野生个体按各自的编号记录。
function subjects(world:World,scene=observe(world)) {
  const list=new Map<string,Subject>();
  function add(id:string,base:string,mark:string) {list.set(id,{id,base,mark});}
  const {here,crew,encounter,keeper}=scene;
  for (const p of partyView(world)) add(p.id,p.name,p.id==='night'?'同行者':'来客 #'+p.id.slice(-6).toUpperCase());
  if (scene.sentry) add('witness','桥头守卫','内街');
  if (crew) for (const i of [1,2]) add(crew.id+'-'+i,'桥工',crew.name+' · 0'+i);
  if (keeper) add(keeper.id,keeper.name,'邮差');
  if (scene.operator) add(scene.operator.id,scene.operator.name,'缆车工');
  for (const track of scene.tracks) add(track.id,track.label,'足迹 · '+track.id.slice(-5));
  if (encounter) add(encounter.id,(encounter.mark??'')+encounter.name,here.name);
  for (const voice of faithView(world).voices) add(voice.id,voice.title,'祈愿');
  for (const {id,base,mark} of Object.values(world.bonds??{})) {
    if (!list.has(id)) add(id,world.guests?.[id]?.name??base,mark);
  }
  return list;
}

export function bondView(world:World,scene=observe(world)) {
  const region=world.region??initial();
  const routes=new Map<SiteId, {id:SiteId;name:string;ticks:number}[]>();
  function back(to:SiteId) {
    if (!routes.has(to)) {
      const path=knownPath(region,id=>id===to);
      if (!path) return null;
      routes.set(to,path.map((id,i)=>({id,name:surroundings(region,'player',id).name,
        ticks:route(path[i-1]??region.at,id)!.ticks})));
    }
    return routes.get(to)!;
  }
  const targets=Array.from(subjects(world,scene).values(),subject=>{
    const {id}=subject;
    const b=world.bonds?.[id];
    return {...subject,name:b?.name||subject.base,title:b?.title??'',score:b?.score??null,
      relation:b?relation(b.score):'',at:b?.at??null,unlocked:b?.unlocked??[],
      route:b?.unlocked.includes('route')?back(b.at):null,
      place:b?surroundings(region,'player',b.at).name:null,
      skills:milestones.map(({key,threshold})=>({key,threshold,...skills[key],name:skillName(key,b)}))};
  });
  return {targets,moment:world.moment??null};
}

export function applyBond(world:World,action:BondAction) {
  const data=parseBond(action);
  if (!data) return 'invalid_action';
  const {id,move}=data;
  if (move==='accept' && world.moment?.id!==id) return 'no_moment';
  const subject=move==='remember'?{id,base:data.name,mark:'手记 #'+id.slice(-6).toUpperCase()}:subjects(world).get(id);
  if (!subject || !world.lives.player?.alive) return 'invalid_target';
  const before=world.bonds?.[id];
  if (move==='start' || move==='remember') {
    if (before) return 'unchanged';
    (world.bonds??={})[id]={...subject,name:data.name,title:data.title,at:world.region?.at??'kitchen',score:0,unlocked:[]};
    return;
  }
  if (!before) return 'invalid_target';
  if (data.move==='share') {
    world.moment={id,words:data.words};
    return;
  }
  if (move==='edit') {
    if (before.name===data.name && before.title===data.title) return 'unchanged';
    world.bonds![id]={...before,...subject,name:data.name,title:data.title};
    return;
  }
  if (data.move==='record' || data.move==='accept') {
    const score=before.score+data.change;
    if (score<0 || score>100) return 'bond_range';
    const unlocked=[...before.unlocked];
    for (const {key,threshold} of milestones) {
      if (score>=threshold && !unlocked.includes(key)) unlocked.push(key);
    }
    const names=data.move==='accept' && data.names && !before.names?{names:data.names}:{};
    world.bonds![id]={...before,...subject,score,unlocked,...names};
  }
}

// 用当时的名字和解锁结果写日志，后来改名、降分、换装均不改旧页。
export function bondNote(action:BondAction,before:Bond|undefined,after:Bond) {
  const who=plainLabel(after.name||after.base)+'（'+after.mark+'）';
  if (action.move==='share') return who+'　'+plainLabel(action.words);
  if ((action.move==='record' || action.move==='accept') && before) {
    const gained=after.unlocked.filter(key=>!before.unlocked.includes(key));
    return who+(action.move==='record'?'　'+plainLabel(action.words):'')+'\n好感 '+before.score+' → '+after.score+
      (gained.length?'　解锁「'+gained.map(key=>plainLabel(skillName(key,after))).join('」「')+'」':'');
  }
  const title=after.title?'　称呼「'+plainLabel(after.title)+'」。':'';
  return (action.move==='edit'?'你改了'+who+'的称呼。':'你和'+who+'结缘了。')+title;
}

// 只在玩家专门记下互动的这一步请模型给建议，原卡、其他关系、个人见闻都不传。
export function suggestionPrompt(world:World) {
  const id=world.moment?.id;
  const bond=id && world.bonds?.[id];
  if (!bond) return [];
  const points=bond.score;
  return [
    '按玩家指定的方式演绎刚才这次互动。双方的关系由玩家决定，好感变化作为待确认的建议单列。',
    '旅人给这段关系的称呼是「'+plainLabel(bond.title||relation(points))+'」，当前好感 '+points+'。',
    '只返回 JSON 对象，text 为叙述正文，id 必须是 "'+id+'"，change 为建议的好感变化整数，范围 '+(-points)+' 到 '+(100-points)+'，无变化填 0。',
    ...(!bond.names?['可以另加 names 字符串数组，依次给记路和休整各起一个不超过 16 字的技能名。只改名字。']:[]),
  ];
}

export function readSuggestion(world:World,data:unknown):Suggestion|undefined {
  if (!world.moment || !data || typeof data!=='object' || Array.isArray(data) ||
    Object.keys(data).some(k=>!['id','change','names'].includes(k))) return;
  const action=parseBond({type:'bond',move:'accept',...data});
  if (action?.move!=='accept' || action.id!==world.moment.id) return;
  const bond=world.bonds?.[action.id];
  if (!bond || bond.score+action.change<0 || bond.score+action.change>100 || (bond.names && action.names)) return;
  return {id:action.id,change:action.change,...(action.names?{names:action.names}:{})};
}

export function interpretResponse(world:World,text:string):{text:string;suggestion?:Suggestion} {
  if (!world.moment) return {text};
  try {
    const value=JSON.parse(text.replace(/^```(?:json)?\s*|\s*```$/gi,''));
    if (!value || typeof value.text!=='string' || !value.text.trim()) return {text:'这次没有收到可用的正文，可以重新演绎。'};
    const {text:body,...fields}=value;
    const suggestion=readSuggestion(world,fields);
    return {text:body.trim(),...(suggestion?{suggestion}:{})};
  } catch {
    return {text};
  }
}
