import { LI_PER_ZHAN, TICKS_PER_DAY, isValidId, type WorldRegistry, type V2State, type StatData, type DomainResolver,
  type Hook, type WorldOp, type LightLevel, type Relic, type Wound, type BodyPart, type SanityBand } from './contracts.ts';
import { depthMods } from './depth-bus.ts';
import { library } from './library.ts';

export type Cell={id:number,x:number,z:number,y:number,links:number[],light:LightLevel,edge:boolean,bridge?:boolean,key?:string};
export type Threat={id:string,kind:string,hp:number,cell:number,gauge:number,beat:number,move:number,intent:number[],
  initial?:boolean,anomalies?:string[],tags?:string[],name?:string,lastActor?:string,reflected?:boolean,maxHp?:number,odd?:string,mask?:string,stun:number,weak:number,slow:number,owner?:string,bleed:number};
type DocumentRow={id:string,text?:string,signature?:string,coordinates?:string,summary?:string,sealed?:boolean};
type Station={regionId:string,lit:boolean,box:boolean,stored:number,track?:string,near?:string[],until?:number};
export function emptyBoard(){
  return {active:false,round:0,position:0,board:[] as Cell[],foes:[] as Threat[],friends:{} as Record<string,number>,
    dimUntil:{} as Record<number,number>,allyStamina:{} as Record<string,number>,allyHp:{} as Record<string,number>,aidGauge:0,stance:'neutral',guard:0,teamGuard:0,protect:'none',aim:'none',
    lure:-1,root:0,throwAt:-1,torch:0,raised:false,noise:0,bridgeDown:false,remains:0,bleedUntil:0,
    pursuit:[] as {round:number,kind:string}[],blocked:[] as number[],hull:100,water:0,trainMoving:true,
    history:[] as string[],site:'wild',serial:0,revealed:0,hideName:0,mute:0,delayOil:0,skip:0,footsteps:false};
}
function records(){
  return {
    combat:emptyBoard(),
    race:{applied:'none',contact:0,influence:{} as Record<string,number>,blood:0,weakUntil:0,rank:0,attitude:0,
      buffs:{} as Record<string,number>,citizenship:'旅人',fed:{} as Record<string,number>,trained:0},
    arms:{weapon:'none',armor:'none',rounds:{} as Record<string,string[]>,reload:0,wear:{} as Record<string,number>},
    magic:{blindUntil:0,heat:0,foldedUntil:-1,last:'none',lastPower:0,stability:1,range:0},
    relics:{definitions:{} as Record<string,Relic>,uses:{} as Record<string,number>,resets:{} as Record<string,number>,
      provenance:{} as Record<string,{fake:boolean,hidden:boolean}>,bellOffset:0,bellSeen:false,stations:{} as Record<string,Station>,
      messages:[] as {to:string,text:string}[],plates:{} as Record<string,{items:StatData['pack']['items'],hunger:number}>,
      angerUntil:0,stitched:false,inscriptions:[] as string[],forecasts:[] as {at:number,text:string}[],moved:[] as string[],impressions:{} as Record<string,string[]>,positions:{} as Record<string,Record<string,string>>,impulseUntil:0},
    monsters:{archive:[] as DocumentRow[],history:0,distance:0,shadows:0,closedRoutes:[] as string[],missing:[] as string[],
      scene:[] as Cell[],voices:[] as string[],blood:{} as Record<string,{at:number,li:number}>,detour:0,forced:[] as string[],
      ship:false,passages:[] as string[],nightmare:{} as Record<string,number>,tracks:[] as string[],sites:{} as Record<string,ReturnType<typeof emptyBoard>>},
    nightKings:{active:'none',records:{} as Record<string,{id:string,known:boolean,lastOmen:string,visits:number,law:string,domain:string}>},
    sanity:{processed:-1,hooks:[] as Hook[],tick:0,exposure:0,restUntil:0,baseStamina:0,lastCauses:{} as Record<string,number>,scream:false}
  };
}
export type FieldState=V2State & Pick<StatData,'pc'|'where'|'pack'> & Partial<Pick<StatData,'party'|'present'|'time'|'assets'|'world'>>
  & ReturnType<typeof records>;
export interface FieldTurn {s:FieldState;r:WorldRegistry;op:WorldOp;tick:number;seed:string;hooks:Hook[];city:string}
export type Action=(t:FieldTurn)=>void;
export function fieldState(state:V2State):FieldState{
  const s=structuredClone(state) as FieldState;
  for(const [key,base] of Object.entries(records())) s[key]=Object.assign(base,s[key]);
  return s;
}
class Rejected extends Error {}
export function demand(test:unknown,why:string):asserts test {if(!test)throw new Rejected(why);}
export const arg=(x:unknown)=>typeof x==='string'?x.trim():'';
export function amount(n:unknown,min=1){
  demand(typeof n==='number'&&Number.isSafeInteger(n)&&n>=min,'请使用有效的整数数量。');
  return n;
}
export function emit(t:FieldTurn,kind:string,text:string,meta:Record<string,unknown>={}){
  t.hooks.push({id:'h.s1.r'+t.s.rev+'.t'+t.tick+'.n'+t.hooks.length,kind,text,must:true,meta});
}
export function draw(t:FieldTurn,label:string){
  let n=2166136261;
  for(const ch of [t.seed,t.s.rev,t.tick,t.s.combat.round,label].join('/'))n=Math.imul(n^ch.charCodeAt(0),16777619);
  n=Math.imul(n^(n>>>16),0x7feb352d);
  n=Math.imul(n^(n>>>15),0x846ca68b);
  return ((n^(n>>>16))>>>0)/4294967296;
}
export function sample<T>(t:FieldTurn,rows:T[],key:string){
  demand(rows.length,'现场缺少相应的可用对象。');
  return rows[Math.floor(draw(t,key)*rows.length)]!;
}
export function band(n:number):SanityBand{return n<=0?'nightmare':n<=15?'breaking':n<=35?'danger':n<=60?'shaken':'steady';}
export function mind(s:FieldState,loss:number){
  const m=s.pc.sanity;
  m.cur=Math.max(0,Math.min(m.cap,m.cur-loss));m.band=band(m.cur);
  if(!m.cur)s.monsters.nightmare.pc??=0;
  if(m.cur>15)delete s.monsters.nightmare.pc;
}
export function domain(run:Action):DomainResolver{
  return (state,r,op,ctx)=>{
    const s=fieldState(state),rev=ctx?.rev??state.rev,hooks:Hook[]=[],tick=ctx?.tick??s.sanity.tick;
    try{
      demand(s.pc&&s.where&&s.pack,'缺少旅人、行囊或当前地点。');
      const t={s,r,op,tick,seed:ctx?.seed??'solan',hooks,city:s.where.settlement??s.where.city??'wild'};
      s.sanity.tick=Math.max(tick,s.sanity.tick);
      if(s.sanity.processed<0)s.sanity.processed=tick;
      if(op.op!=='cast'&&op.op!=='use_relic')s.magic.foldedUntil=-1;
      run(t);
      mind(s,0);
      s.pc.hp.cur=Math.max(0,Math.min(s.pc.hp.cur,s.pc.hp.max));
      s.pc.stamina.cur=Math.max(0,Math.min(s.pc.stamina.cur,s.pc.stamina.max));
      return {state:s,verdict:{op:op.op,ok:true,rev},hooks};
    }catch(e){
      if(!(e instanceof Rejected))throw e;
      return {state,verdict:{op:op.op,ok:false,rev,why:e.message},hooks:[]};
    }
  };
}
export function traits(s:FieldState,r:WorldRegistry){
  const race=r.races.get(s.pc.race),line=race?.lineages?.find(v=>v.id===s.pc.lineage);
  const all:Record<string,number|boolean|string|undefined>={...race?.mods,...line?.mods};
  for(const [key,value] of Object.entries(depthMods(s,r,'pc')))
    all[key]=key.endsWith('Mul')?Number(all[key]??1)*value:Number(all[key]??0)+value;
  return all;
}
export function mod(t:FieldTurn,id:string,base=0){return Number(traits(t.s,t.r)[id]??base);}
export function skill(t:FieldTurn,id:string){return (t.s.pc.skills[id]??0)+Number(t.s.race.buffs[id]??0);}
export function blessing(t:FieldTurn,id:string){return Number((t.s.faith?.until as Record<string,number>|undefined)?.[id])>t.tick;}
export const gear=(t:FieldTurn)=>t.s.pack.items.some(x=>x.n>0&&x.id===t.s.arms.armor)?t.r.armor.get(t.s.arms.armor):undefined;
export function take(s:FieldState,id:string,n=1){
  const row=s.pack.items.find(x=>x.id===id);
  demand(row&&row.n>=n,'随身物品或弹药不足。');
  row.n-=n;
  if(!row.n)s.pack.items=s.pack.items.filter(x=>x!==row);
}
export function give(s:FieldState,id:string,n=1){
  const row=s.pack.items.find(x=>x.id===id);
  if(row)row.n+=n;
  else s.pack.items.push({id,n});
}
export function tagged(t:FieldTurn,tag:string){
  return t.s.pack.items.find(x=>x.n>0&&t.r.items.get(x.id)?.tags.includes(tag));
}
export function hit(t:FieldTurn,power:number,kind?:string,part:BodyPart='torso'){
  const {s}=t;
  if(power<=0||!s.pc.hp.cur)return;
  s.pc.hp.cur=Math.max(0,s.pc.hp.cur-Math.ceil(power));
  if(!s.pc.hp.cur){
    const save=['dodge','shed','foresee'].find(x=>blessing(t,x));
    if(save){delete (s.faith!.until as Record<string,number>)[save];s.pc.hp.cur=1;emit(t,'escape','一层外皮留在原处。旅人带着最后一点气息躲开了致命伤。');}
  }
  if(!kind)return;
  const spec=library.campaign.wounds.find(x=>x.id===kind);
  s.pc.wounds.push({kind,part,grade:Math.min(4,Math.ceil(power/4)) as Wound['grade'],bleeding:!!spec?.bleeding,treated:false});
}
export function resolveSocial(r:WorldRegistry,raceId:string,lineage:string|null,city:string,org?:string){
  const race=r.races.get(raceId),line=race?.lineages?.find(x=>x.id===lineage),social=race?.social;
  const recognized=!!line?.socialTags?.includes(city);
  const attitude=(social?.cityAttitude[city]??0)+(org?social?.orgAttitude[org]??0:0)+Number(recognized);
  const bounties=social?.bounties?.filter(x=>(!x.cityId||x.cityId===city)&&(!x.orgId||x.orgId===org))??[];
  return {attitude,recognized,bounties,citizenship:bounties.length?'遭追索':attitude>0?'受接纳':attitude<0?'遭排斥':'旅人'};
}
export function applyRace(t:FieldTurn){
  const {s,r,op}=t,pc=s.pc;
  if(op.op==='race'||op.op==='choose_race'){
    const id=arg(op.race??op.id),lineage=arg(op.lineage)||null;
    demand(s.race.applied==='none'||(pc.race===id&&pc.lineage===lineage),'血脉已经登记。');
    const race=r.races.get(id);
    demand(race&&!race.retired&&(!lineage||race.lineages?.some(l=>l.id===lineage)),'请核对种族与支脉。');
    pc.race=id;pc.lineage=lineage;
  }
  const def=r.races.get(pc.race);
  if(!def)return;
  if(s.race.applied!==def.id){
    s.race.applied=def.id;
    pc.hp.max+=mod(t,'hp');pc.hp.cur+=mod(t,'hp');
    pc.stamina.max+=mod(t,'stamina');pc.stamina.cur+=mod(t,'stamina');
    pc.sanity.base+=mod(t,'sanityBase');pc.sanity.cap+=mod(t,'sanityBase');
    pc.hunger.diet=def.diet??'meals';
    for(const k of ['gunsmith','anatomy','metallurgy','divination','toxicology','perfume','herbalism','salvage','antiques','appraisal','toxin','metal','herbal'])
      if(mod(t,k))pc.skills[k]=(pc.skills[k]??0)+mod(t,k);
    s.race.rank=mod(t,'jobStartRankBonus');
    for(const [org,a] of Object.entries(def.social.orgAttitude))pc.rep[org]=(pc.rep[org]??0)+(a??0);
  }
  const social=resolveSocial(r,pc.race,pc.lineage,t.city,arg(op.org));
  if(s.where.tags.includes('asylum')){social.bounties=[];social.citizenship='获准庇护';}
  if(s.race.citizenship!==social.citizenship&&social.bounties.length)
    for(const b of social.bounties)emit(t,'bounty',b.reason,{rewardLi:b.rewardLi,city:t.city});
  s.race.attitude=social.attitude;s.race.citizenship=social.citizenship;
  if(op.op==='social'){
    const contact=s.present?.find(x=>x.id===op.target);
    if(contact){
      const met='met:'+t.city+':'+contact.id;
      if(!s.race.fed[met]){contact.attitude+=social.attitude;s.race.fed[met]=1;}
    }
    emit(t,'social',(social.recognized?'对方认出了当地妖裔的特征。':'来人查看了旅人的来历。')+'此地身份为'+social.citizenship+'。',{...social});
  }
}
export function raceAction(t:FieldTurn){
  const {s,op}=t;
  applyRace(t);
  if(op.op==='blood_feed'){
    demand(mod(t,'bloodFeed'),'这副身体不能从血液榨取残魂。');
    const target=arg(op.target);
    demand(isValidId(target),'需要在场的鲜血来源。');
    const fresh=s.monsters.blood[target],living=s.present?.find(x=>x.id===target);
    const available=fresh&&t.tick-fresh.at<=2?fresh.li:0;
    demand(available>0||(living&&living.attitude>0&&t.tick>=(s.race.fed[target]??0)),'没有温热残血或愿意献血的人。');
    const li=available?Math.min(35,available):20;
    if(available&&fresh)fresh.li-=li;
    else if(living){living.attitude--;s.race.fed[target]=t.tick+8;}
    s.race.blood+=li;s.pc.hp.cur+=2;s.pc.hunger.mealsToday=Math.round(s.pc.hunger.mealsToday*LI_PER_ZHAN+li)/LI_PER_ZHAN;
    emit(t,'blood','温热的血缓解了伤痛。榨出 '+li+' 厘残魂。');
  }else if(op.op==='strengthen'){
    demand(!s.combat.active&&!s.monsters.forced.length,'先找一个能安静休息的地方。');
    const cost=LI_PER_ZHAN*(2+s.race.trained);
    demand(s.pack.jug.stored>=cost,'餐壶里的魂不够强化。');
    s.pack.jug.stored-=cost;s.race.trained++;
    const key=arg(op.skill)||'vigor',gain=Math.floor(s.race.trained*mod(t,'soulAbsorb',1)*10)-Math.floor((s.race.trained-1)*mod(t,'soulAbsorb',1)*10);
    demand(['vigor','strength','agility'].includes(key),'请选择强化方向。');
    const score='training.'+key,progress=(s.pc.skills[score]??0)+gain;
    s.pc.skills[score]=progress%10;
    const points=Math.floor(progress/10);
    if(key==='vigor')s.pc.hp.max+=points*2;
    if(key==='agility'){s.pc.stamina.max+=points;if(s.sanity.baseStamina)s.sanity.baseStamina+=points;}
    if(key==='strength')s.pc.skills.strength=(s.pc.skills.strength??0)+points;
    s.sanity.tick++;emit(t,'training','吸收了 '+cost+' 厘魂。强化进度增加 '+gain+' 成。');
  }else demand(['choose_race','race','social'].includes(op.op),'未知血脉操作。');
}
export function racialExposure(t:FieldTurn){
  const {s,r,tick}=t,tags=s.where.tags;
  const sky=r.cities.get(t.city)?.sky;
  const noon=sky?.dayLight==='day'&&!tags.includes('sourceless')&&!tags.includes('ash')&&!tags.includes('private_darkroom')&&
    !['fog','rain','snow','cloudy'].includes(s.time?.weather.kind??'');
  if(mod(t,'sunBurn')&&(tags.includes('strong_sun')||tags.includes('beam')||tags.includes('noon_beam')||tags.includes('solar_miracle')||
    (noon&&s.where.civic&&s.where.lit==='bright'&&!s.time?.weather.indoor&&s.time?.clock?.startsWith('12:')))){
    hit(t,mod(t,'sunBurn'),'burn');s.race.weakUntil=tick+3;s.pc.stamina.cur=Math.max(0,s.pc.stamina.cur-3);
    emit(t,'sun','烈光灼伤皮肤。退到阴影里才能缓过来。');
  }
  const affinity=r.races.get(s.pc.race)?.tags?.find(x=>x.startsWith('affinity:'))?.slice(9);
  if(affinity&&mod(t,'gearExposure')){
    const building=r.cities.get(t.city)?.buildings.find(x=>x.id===s.where.building);
    if([...tags,...building?.facilities??[]].some(x=>['ore','gear','forge','mine','workshop','shop_arms'].includes(x)))s.race.contact++;
    if(tick>0&&tick%(30*TICKS_PER_DAY)===0&&s.race.contact){
      s.race.influence[affinity]=(s.race.influence[affinity]??0)+Math.ceil(s.race.contact/24);
      s.pc.skills.mechanical_precision=(s.pc.skills.mechanical_precision??0)+1;
      mind(s,Math.ceil(s.race.contact/96));
      s.race.contact=0;emit(t,'imprint','耳边的齿轮声停不下来。旅人开始反复校准身边的物件。',{deity:affinity});
    }
  }
}
export const resolveRace=domain(raceAction);
export function projectRace(state:V2State,r:WorldRegistry):Partial<StatData>{
  const s=fieldState(state);
  if(!s.pc)return {};
  return {pc:{...s.pc,hunger:{...s.pc.hunger,diet:r.races.get(s.pc.race)?.diet??'meals'}}};
}
