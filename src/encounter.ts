import { cycle, type Gauge } from './initiative.ts';
import { following, helper, partyName } from './party.ts';
import { plainLabel } from './guests.ts';
import type { World } from './rules.ts';
import type { SiteId } from './region.ts';
import { tracked, type Deer } from './ecology.ts';
import { maximum, vigorOf, type Invocation } from './abilities.ts';

import { snow } from './content.ts';
import { hasTram } from './tram.ts';

// 作者布置的遭遇，不参与自然刷怪。首次接触后随快照保存实际个体。
const residents={
  cable:snow.tram.boss,
  street:{id:'east-deer',name:'沿阴鹿',souls:1,maxHealth:6,speed:8,force:3},
  arch:{id:'ninth-arch',name:'第九拱',souls:3,maxHealth:10,speed:9,force:4},
};
type Site=keyof typeof residents;
type Range=Exclude<Site,'cable'>;
const isRange=(site?:SiteId):site is Range=>site==='street'||site==='arch';
const hasEncounter=(world:World,site?:SiteId):site is Site=>isRange(site) || (site==='cable' && hasTram(world.region));
type Phase='available'|'active'|'withdrawn'|'won'|'lost'|'passed'|'peace';
type Encounter=typeof residents[Site] & {
  health:number; phase:Phase; position:number; gauge:Gauge; beat:number; log:string[]; chimed:boolean;
  wild?:Pick<Deer,'mark'|'bornAt'|'nightKing'|'talent'> & {site:Range};
};
// 固定遭遇用地点作键。自然诞生的个体用自己的编号，不能替换原遭遇。
export type Encounters=Record<string,Encounter>;
export type EncounterAction={type:'encounter';move:'engage'|'leave'|'guard'|'pulse'|'claim'|'skirt'|'chime'|'call'}
  | {type:'encounter';move:'step';cell:number};

const cells=Array.from({length:9},(_,i)=>i);
const distance=(i:number,j:number)=>Math.abs(i%3-j%3)+Math.abs(Math.floor(i/3)-Math.floor(j/3));
const target=5;
// 与探索共用坐标。地块从西到东、从北到南编号，中央偏西的第 4 格是来路。
export function ground(world:World) {
  const site=world.region?.at;
  if(!hasEncounter(world,site)) return null;
  const [x,z]=site==='street' ? [1.869,.366] as const : site==='cable' ? [-1.6,1.3] as const : [-2.982,-.021] as const;
  const pitch=1.18;
  const tiles=cells.map(cell=>[x+cell%3*pitch,site==='street'?.024:.027,z+(Math.floor(cell/3)-1)*pitch]);
  const actor=tiles[present(world)?.position??3]!;
  return {tiles,actor,pitch};
}
const hoofbeats=[
    {intent:'踏影',danger:[3,4]}, {intent:'回身',danger:[0,3,6]}, {intent:'逐光',danger:[1,4,7]},
];
const archBeats=[
    {intent:'倒流',danger:[3,4,6,7,8]}, {intent:'落石',danger:[1,4,7,8]}, {intent:'合拱',danger:[0,1,2,3,6]},
];
function hazard(fight:Encounter) {
  const {id,beat,wild}=fight;
  // 威胁格在旅人本拍的选择之前划定。只有对手实际出手才换方向。
  if (id===residents.cable.id) {
    const column=beat%2===0;
    const axis=(n:number)=>column ? n%3 : Math.floor(n/3);
    return {intent:column?'循声扫列':'横掠一行',danger:cells.filter(i=>axis(i)===axis(fight.position))};
  }
  if (id===residents.arch.id) return archBeats[beat%archBeats.length]!;
  const current=hoofbeats[beat%hoofbeats.length]!;
  if (!wild?.talent) return current;
  // 按实际出手次数取上一次的蹄印，停表、拨钟和退出都不会让影子先走。
  const echo=wild.talent==='echo';
  const extra=echo ? (beat ? hoofbeats[(beat-1)%hoofbeats.length]!.danger : [])
    : current.danger.map(cell=>cell%3*3+Math.floor(cell/3));
  return {intent:(echo?'叠影':'照水')+'·'+current.intent,danger:[...new Set([...current.danger,...extra])].sort((a,b)=>a-b)};
}
function initial(site:Site,spec=residents[site]):Encounter {
  return {...spec,health:spec.maxHealth,phase:'available',position:3,chimed:false,
    gauge:{player:100,night:62,foe:42},beat:0,log:[]};
}

// 同一片猎场里的足迹各自可追。眼前的痕迹不透露诞生时刻、远地收获或确切来历。
function trail(deer:Pick<Deer,'id'|'name'|'mark'|'talent'>,phase:Phase='available') {
  const label=deer.mark+deer.name;
  const sign=phase==='won'?'第 6 格还留着残魂。':deer.talent==='echo'?'鹿停了，影子还在走。':
    deer.talent==='mirror'?'蹄边的倒影朝另一个方向转身。':'蹄印一道挨着一道。';
  return {id:deer.id,label,sign,phase,fixed:false};
}

export function tracksAt(world:World,site:SiteId) {
  if (!isRange(site)) return [];
  const area=world.ecology?.grounds[site];
  if (!area) return [];
  const pending=tracked(world,site).map(f=>trail({...f,...f.wild!},f.phase));
  if (!area.focus && !pending.length && !area.herd.length) return [];
  const fixed=world.encounters?.[site]??initial(site);
  const sign=fixed.phase==='won' ? (world.lives[fixed.id]?.remains?'第 6 格还留着残魂。':'残魂已收取。') :
    site==='arch'?'水沿着桥拱往上流。':'有蹄声贴着灯影走。';
  return [{id:fixed.id,label:fixed.name,sign,phase:fixed.phase,fixed:true},
    ...pending,...area.herd.map(d=>trail(d))];
}

function key(world:World,site:Site) {
  return isRange(site)?world.ecology?.grounds[site].focus??site:site;
}

export function follow(world:World,id:string) {
  const site=world.region?.at;
  if (!isRange(site)) return 'out_of_reach';
  const area=world.ecology?.grounds[site];
  if (!area) return 'out_of_reach';
  if ((area.focus??residents[site].id)===id) return 'unchanged';
  // 只有一个持灯人。切换痕迹沿用脚下格，不能把另一场保存的旧站位当作传送点。
  const position=present(world)?.position??3;
  if (id===residents[site].id) {
    (world.encounters??={})[site]??=initial(site);
    delete area.focus;
  } else {
    const index=area.herd.findIndex(deer=>deer.id===id);
    if (index!==-1) {
      const {mark,bornAt,nightKing,talent,...spec}=area.herd.splice(index,1)[0]!;
      (world.encounters??={})[id]={...initial(site,spec),wild:{site,mark,bornAt,nightKing,talent}};
    } else if (!tracked(world,site).some(fight=>fight.id===id)) return 'out_of_reach';
    area.focus=id;
  }
  const next=present(world)!;
  // 在第六格拾取过残魂后再追活物，先退到相邻的中央格给它让位。
  next.position=position===target && ['available','withdrawn'].includes(next.phase) ? target-1 : position;
}
// 固定步长推进到下一次玩家满条。预览和实际结算都使用同一条队列。
const fixtures={street:{cell:6,name:'铜铃'},arch:{cell:0,name:'铁环'},cable:{cell:0,name:'站铃'}};
function inspect(world:World,site:Site,fight:Encounter) {
  const vigor=vigorOf(world);
  const ally=helper(world,'assist');
  const companion=!!ally;
  const allyName=ally && ally!=='night'?plainLabel(partyName(world,ally)):'同行者';
  const {order}=cycle(fight,companion);
  const reachable=cells.filter(i=>i!==target && vigor.stamina>=1 && distance(i,fight.position)===1);
  const range=cells.filter(i=>i!==fight.position && distance(i,fight.position)<=2);
  const fixture=fixtures[site];
  const canCall=fight.chimed || (fight.id===residents.arch.id && !!world.echo);
  return {vigor,max:maximum(world),target,reachable,range,order,fixture,canCall,companion,ally,allyName,...hazard(fight)};
}

export function present(world:World) {
  const site=world.region?.at;
  return hasEncounter(world,site) ? world.encounters?.[key(world,site)] : undefined;
}
export function engaged(world:World) {
  return present(world)?.phase==='active';
}
export function encounterView(world:World,visible:boolean) {
  const site=world.region?.at;
  if(!hasEncounter(world,site)||!visible||!world.lives.player?.alive) return null;
  const fight=present(world)??initial(site);
  const {wild,...view}=fight;
  return {...view,mark:wild?.mark??null,form:site==='cable'?'ray':fight.id===residents.arch.id?'arch':'deer',
    ...inspect(world,site,fight),remains:world.lives[fight.id]?.remains??0};
}
export function resolveEncounter(world:World,action:EncounterAction | Invocation,source:string|null) {
  const site=world.region?.at;
  const lamp=source==='lamp',sun=source==='sun',fire=source==='fire';
  if(!hasEncounter(world,site)||!source||!world.lives.player?.alive) return 'out_of_reach';
  const fight=present(world)??initial(site);
  const move=action.type==='encounter'?action.move:'invoke';
  const log:string[]=[];
  if (action.type==='invoke' && action.item==='wind') {
    if (!['active','available','withdrawn'].includes(fight.phase)) return 'out_of_reach';
    const vigor=vigorOf(world);
    if (vigor.stamina<2) return 'exhausted';
    if (fight.chimed && fight.phase!=='active') return 'unchanged';
    vigor.stamina-=2;
    world.vigor=vigor;
    if (!fight.chimed) log.push('风纹一闪，'+fixtures[site].name+'应声而鸣。');
    fight.chimed=true;
    if (fight.phase!=='active') {
      fight.log=log;
      (world.encounters??={})[key(world,site)]=fight;
      return;
    }
  }
  if(move==='claim') {
    if(fight.phase!=='won') return 'no_remains';
    fight.position=target;
    log.push('你走到第 '+(target+1)+' 格，将 '+fight.souls+' 份残魂收进随身壶。');
  } else if(move==='skirt') {
    if(fight.phase!=='available' && fight.phase!=='withdrawn') return 'invalid_action';
    fight.phase='passed';
    log.push(fight.wild?'你绕开蹄印。'+fight.wild.mark+fight.name+'追着一线微光，离开了这片空地。':
      site==='cable'?'趁听铃鳐游开，你解开缆绳，从吊篮底取下双面车票。芬恩值班时可以坐车了。':
      site==='street'?'你贴着石栏绕过鹿群的足迹。沿阴鹿仍在追逐远处的灯。':'你从浅滩绕了过去。水声盖住了拱洞的呼吸。');
  } else if(move==='engage') {
    if(fight.phase!=='available'&&fight.phase!=='withdrawn') return 'invalid_action';
    fight.phase='active';
    log.push('你停住脚步，'+(sun?'日光下':lamp?'灯下':fire?'火光里':'萤火中')+'显出'+fight.name+'的轮廓。');
  } else if(fight.phase!=='active') return 'invalid_action';
  else if(move==='leave') {
    fight.phase='withdrawn';
    log.push('你退出了对峙。'+fight.name+'仍留在原地。');
  } else if(move==='call') {
    if(!inspect(world,site,fight).canCall) return 'unheard';
    fight.phase='peace';
    log.push(fight.wild?'你循着金属的余响唤它。'+fight.wild.mark+fight.name+'俯下头，慢慢退回暗处。':
      site==='cable'?'听见你的喊声，听铃鳐打了个转，用双鳍托起吊篮。夜里它也会来牵车。篮底落下一张双面车票。':
      site==='street'?'你循着铃声唤它。鹿蹄缓下来，一步步退回阴影。':
      '“桥下还有人，别解开最后一根绳。”你把这句话喊进桥洞。拱背缓缓放低，逆流的水停了。');
  } else {
    const view=inspect(world,site,fight);
    const {vigor}=view;
    const delay=action.type==='invoke' && action.item==='bell';
    let cover=0;
    if (delay) {
      if (!view.order.includes('foe')) return 'no_intent';
      world.region!.bell='spent';
      log.push('迟来的钟响了。'+fight.name+'的「'+view.intent+'」推迟一拍。');
    } else if (action.type==='invoke' && action.item==='wisp') {
      cover=fight.force;
      log.push('你消耗 1 份魂，萤火在脚下聚成一圈光幕。');
    } else if (action.type==='invoke' && action.item==='tide') {
      log.push('你借回声绳结唤起治愈潮汐。伤口合拢，呼吸渐渐平稳。');
    } else if (action.type==='invoke' && action.item==='wind') {
      const damage=Math.min(2,fight.health);
      fight.health-=damage;
      log.push('阵风掠过，'+fight.name+'的生命 −'+damage+'。');
    } else if(action.type==='invoke') return 'invalid_action';
    else if(action.move==='step') {
      if(!view.reachable.includes(action.cell)) return 'unreachable';
      fight.position=action.cell;
      vigor.stamina--;
      log.push((sun?'你借着日光':lamp?'你提灯':fire?'你借着火光':'你借着萤火')+'移到第 '+(action.cell+1)+' 格。');
    } else if(move==='pulse') {
      if(!view.range.includes(target)) return 'out_of_reach';
      if(vigor.stamina<2) return 'exhausted';
      vigor.stamina-=2;
      const damage=Math.min(fight.health,distance(fight.position,target)===1?4:3);
      fight.health-=damage;
      log.push((sun?'日光震荡':lamp?'灯芯震响':fire?'炉火震荡':'萤火震荡')+'，'+fight.name+'的生命 −'+damage+'。');
    } else if(move==='chime') {
      if(view.fixture.cell!==fight.position || fight.chimed) return 'out_of_reach';
      fight.chimed=true;
      cover=fight.force;
      log.push(site==='cable'?'你敲了敲站铃。听铃鳐收起双鳍，等你开口。':
        site==='street'?'你拨响铜铃。鹿耳转了过来，它能听见你了。':
        fight.wild?'你轻叩铁环。鹿耳转向水声传来的地方。':'你轻叩铁环。洞里传来回声，反复说着“别解开最后一根绳”。');
    } else if(move==='guard') {
      cover=2;
      vigor.stamina=Math.min(view.max.stamina,vigor.stamina+3);
      log.push(sun?'你迎着日光摆好守势。':lamp?'你稳住呼吸，护在灯前。':fire?'你在火光里摆好守势。':'你在萤火中稳住呼吸，摆好守势。');
    } else return 'invalid_action';
    if(fight.health===0) {
      fight.phase='won';
      log.push(fight.name+'消散，留下 '+fight.souls+' 份残魂。');
      if (site==='cable') log.push('吊篮落地。你从篮底取下双面车票。往后只有芬恩值班时才通车。');
    } else {
      if (world.prayers?.forgotten && following(world,'night')) {
        log.push('同行者一时认不出你，错过了这一拍。');
        delete world.prayers.forgotten;
      }
      const {gauge,order}=cycle(fight,view.companion,delay);
      fight.gauge=gauge;
      for(const unit of order) {
        if(unit==='night') {
          if(vigor.hp<=3) { cover++;log.push(view.allyName+'挡在你身前，减伤 1 点。'); }
          else {
            const bonus=Number(vigor.stamina<view.max.stamina);
            vigor.stamina+=bonus;
            log.push(view.allyName+(bonus?'接过背包，体力 +1。':'替你照看身后。'));
          }
        }
        if(unit==='foe') {
          fight.beat++;
          if(view.danger.includes(fight.position)) {
            const loss=Math.min(vigor.hp,Math.max(0,fight.force-cover));
            if (loss && world.prayers?.veil) {
              log.push('缠在灯影上的纤毛忽然合拢。避目替你躲过了'+view.intent+'。');
              delete world.prayers.veil;
              continue;
            }
            vigor.hp-=loss;
            log.push(fight.name+'使出'+view.intent+(loss?'，你的生命 −'+loss+'。':'，你挡住了这一下。'));
            if(!vigor.hp) { fight.phase='lost';break; }
          } else log.push('你躲开了'+view.intent+'。');
        }
      }
    }
    world.vigor=vigor;
  }
  fight.log=log;
  (world.encounters??={})[key(world,site)]=fight;
}
