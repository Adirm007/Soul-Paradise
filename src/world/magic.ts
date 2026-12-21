import type { WorldRegistry,V2State,StatData,LightLevel } from './contracts.ts';
import { arg,amount,demand,domain,emit,gear,hit,mind,mod,skill,draw,sample,blessing,fieldState,type FieldTurn } from './races.ts';
import { relicAction } from './relics.ts';
import { monitor } from './factions.ts';

function backfire(t:FieldTurn,pool:string[]){
  const {s,r,tick}=t;
  const effect=r.backfires.get(sample(t,pool,'backfire'));
  demand(effect,'反噬表缺失。');
  switch(effect.effectId){
    case 'lung':hit(t,7,'burn');break;
    case 'spawn':{
      const species=sample(t,[...r.monsters.values()].filter(x=>!x.personalOnly&&!x.retired&&!x.habitat.includes('ship')),'aberrant');
      s.monsters.forced.push(species.id);break;
    }
    case 'dream':mind(s,s.pc.sanity.cur);break;
    case 'blind':s.magic.blindUntil=tick+5;break;
    case 'frost':hit(t,4,'frost','right_arm');break;
    case 'shear':hit(t,5,'cut','left_arm');break;
    case 'collapse':s.pc.stamina.cur=0;s.combat.root+=2;break;
    default:mind(s,4*effect.severity);
  }
  emit(t,'backfire',effect.name+'。'+effect.description,{id:effect.id});
}
export function castAction(t:FieldTurn){
  const {s,r,tick,op}=t,w=s.where,f=s.combat,m=s.magic;
  const spell=r.spells.get(arg(op.spell??op.id)),level=amount(op.tier??op.scale??1);
  demand(spell&&!spell.retired,'找不到这项黑暗观测术。');
  const tier=spell.tiers[level-1];
  demand(tier&&tier.sanity>0&&tier.anomaly>=0,'请核对法术规模。');
  const method=arg(op.technique),origin=f.active?f.board.find(x=>x.id===op.origin):undefined;
  const self=f.active?f.board.find(x=>x.id===f.position):undefined;
  // 判定的是析出点；正文传入的 lit / observed 不能覆盖现场。
  let light:LightLevel=self?.light??w.lit,observed=w.observed;
  if((s.pack.lamp.lit&&s.pack.lamp.oilTicks>0)||w.lit==='bright'&&!w.tags.includes('lamp_only'))light='bright';
  else if(w.lit==='dim'&&!self?.edge&&!w.tags.includes('lamp_only'))light='dim';
  const witnesses=w.tags.includes('witness')||!!s.present?.some(x=>x.talkable&&!w.tags.includes('averted:'+x.id));
  observed ||= witnesses;
  const shadow=w.tags.includes('dark_corner')||blessing(t,'dim_corner');
  if(blessing(t,'drive_dark')||blessing(t,'steady_light')&&w.room)light='bright';
  if(method==='ruler'&&m.foldedUntil!==tick){
    const ruler=s.pack.relics.find(x=>r.relics.get(x.id)?.mechanic==='fold_shadow');
    demand(ruler,'需要折影铜尺。');
    relicAction({...t,op:{op:'use_relic',relic:ruler.id}});
    if(m.foldedUntil!==tick)return;
  }
  switch(method){
    case 'back':case 'eyes':
      observed=witnesses||(w.observed&&!w.tags.includes('self_observed'));
      if(method==='back'&&origin)light=origin.light;
      else if(method==='back'&&shadow)light='dark';break;
    case 'corner':
      demand(shadow||origin&&['pitch','dark'].includes(origin.light),'现场没有可供探入的暗角。');
      light=origin?.light??'dark';observed=(w.observed||witnesses)&&!w.tags.includes('corner_hidden');break;
    case 'cloak':
      demand(gear(t)?.enablesCastTechnique?.includes(method),'先穿好不透光的斗篷。');
      light='pitch';observed=false;break;
    case 'shade':
      demand(s.party?.length&&s.pack.lamp.lit&&(!w.civic||w.tags.includes('lamp_only'))&&!w.tags.includes('ambient_light'),'需要同伴遮住唯一的灯。');
      s.pack.lamp.lit=false;light='dark';observed=witnesses||w.observed&&!w.tags.includes('self_observed');break;
    case 'ruler':case '':break;
    default:demand(false,'不认识这种施法手法。');
  }
  if(m.foldedUntil===tick){light='pitch';observed=false;m.foldedUntil=-1;}
  if(blessing(t,'no_observer'))observed=false;
  demand((light==='dark'||light==='pitch')&&(spell.needs.maxLight!=='pitch'||light==='pitch'),'施法点见光，黑暗不能析出。');
  demand(!observed&&!w.tags.includes('watched_origin'),'有人正在直视施法点。');
  const mul=w.civic?Math.min(.4,spell.civicMul):1;
  demand(mul>0&&Number.isFinite(tier.sanity)&&tier.anomaly<=5,'失效的施法资料。');
  const cost=Math.max(1,Math.ceil(tier.sanity*(1+tier.anomaly*.25)*mod(t,'sorceryDrain',1)*Math.max(.2,1-skill(t,'occult')*.02))-mod(t,'castRelief'));
  demand(s.pc.sanity.cur>=cost,'理智不足，无法维持这次解释。');
  const power=tier.power*mul,range=tier.range*mul;
  const target=f.active?f.foes.find(x=>!op.target||x.id===op.target||x.kind===op.target):undefined,cell=f.board.find(x=>x.id===target?.cell);
  const aimed=['sear','fan','pin','crack','stab','slice','sever','pull','push','bind'].includes(spell.effectId);
  if(aimed&&f.active){
    demand(!target?.owner,'梦魇无法用外力杀死。');
    demand(cell&&self&&target,'需要现场的目标。');
    demand(Math.hypot(cell.x-self.x,cell.z-self.z)<=range,'目标在析出范围之外。');
  }
  mind(s,cost);
  m.last=spell.id;m.lastPower=power;m.range=range;
  m.stability=Math.max(.1,1-tier.anomaly*.035-(s.pc.sanity.cur<=15 ? .32 : 0))*mul;
  emit(t,'cast',spell.name+'。理智减少 '+cost+'。',{id:spell.id,tier:level,power,range,stability:m.stability,origin:light});
  if(w.civic&&(w.tags.includes('seen_entering')||witnesses)){
    monitor(t,'cast');
    m.heat+=level;emit(t,'inquisition',m.heat>=6?'监察员正在申请拘捕令。':'有人将暗室的出入记录递给了监察员。',{attention:m.heat});
  }
  if(!s.pc.sanity.cur||w.tags.includes('flash')||op.interrupted===true||op.flash===true||
    draw(t,'stability')>m.stability&&(s.pc.sanity.cur<=15||w.civic||tier.anomaly>1)&&!blessing(t,'backfire_guard')){
    backfire(t,spell.backfire);return;
  }
  const dmg=Math.max(1,Math.floor(power)),duration=Math.max(1,Math.floor(power/4));
  // 只解释有限的物理效果，拒绝资料包以 effectId 直接写光源、文明或界灯。
  switch(spell.effectId){
    case 'sear':case 'fan':case 'stab':case 'slice':case 'sever':
      if(target&&cell)for(const x of f.foes){
        if(x.owner)continue;
        const c=f.board.find(a=>a.id===x.cell);
        if(x!==target&&!(spell.effectId==='fan'&&c?.z===cell.z)&&!(spell.effectId==='slice'&&c?.x===cell.x))continue;
        x.hp-=dmg+(spell.effectId==='stab'?duration:0);
        if(spell.effectId==='sever')x.slow+=duration;
        if(spell.phenomenon==='fire'&&r.monsters.get(x.kind)?.weak.includes('heat'))x.stun++;
      }else {s.monsters.tracks.push(spell.description);f.guard+=duration;}
      break;
    case 'pin':case 'bind':if(target)target.stun+=duration;else f.skip+=duration;break;
    case 'crack':if(target)target.weak+=duration;else f.revealed+=duration;break;
    case 'dry':for(const g of s.pack.weapons.slice(0,duration))g.damp=false;break;
    case 'dam':f.water=Math.max(0,f.water-dmg*3);break;
    case 'wall':f.guard+=dmg;break;
    case 'dome':f.teamGuard+=dmg;break;
    case 'mute':f.mute+=duration;break;
    case 'pull':case 'push':
      if(target&&cell&&self){
        const dist=(p:{x:number,z:number})=>Math.hypot(p.x-self.x,p.z-self.z);
        const sign=spell.effectId==='pull'?1:-1;
        const next=f.board.filter(x=>cell.links.includes(x.id)&&x.id!==self.id&&!f.foes.some(e=>e.cell===x.id)&&!f.blocked.includes(x.id))
          .sort((a,b)=>sign*(dist(a)-dist(b)))[0];
        if(next&&sign*(dist(cell)-dist(next))>0)target.cell=next.id;else target.hp-=dmg;
      }else f.skip+=duration;
      break;
    case 'decoy':f.lure=origin?.id??f.board.at(-1)?.id??-1;break;
    case 'hush':f.hideName+=duration;break;
    case 'read':f.revealed+=duration;break;
    default:demand(false,'法术不能生成照明、界灯或未登记的现象。');
  }
}
export const resolveCast=domain(castAction);
export function projectMagic(state:V2State,r:WorldRegistry):Partial<StatData>{
  const s=fieldState(state),uid=r.spells.get(s.magic.last)?.lore?.uid;
  return uid===undefined||!s.where?{}:{where:{...s.where,loreUids:[...new Set([uid,...s.where.loreUids??[]])]}};
}
