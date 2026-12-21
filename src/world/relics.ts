import { isValidId, LI_PER_ZHAN, TICKS_PER_DAY, type V2State, type WorldRegistry, type StatData, type Relic } from './contracts.ts';
import { arg, amount, demand, domain, draw, emit, fieldState, give, hit, mind, tagged, take, type FieldTurn } from './races.ts';

function usable(t:FieldTurn,id:string){
  const item=t.s.pack.relics.find(x=>x.id===id);
  const def=t.r.relics.get(id)??(isValidId(id)?t.s.relics.definitions[id]:undefined);
  demand(item&&def&&!def.retired,'身上没有这件遗物。');
  return {item,def};
}
function dawn(t:FieldTurn,def:Relic){
  const local=t.r.cities.get(t.city)??t.r.cities.get(t.s.time?.clockCity??'');
  const last=def.reset==='dawn_last_bell',offset=last&&t.s.relics.bellSeen?t.s.relics.bellOffset:local?.clockOffsetMin??0;
  const [h,m]=(last?'06:00':local?.sky.dawn??'06:00').split(':').map(Number);
  const phase=Math.ceil(((h??6)*60+(m??0)-offset)/30);
  return (Math.floor((t.tick-phase)/TICKS_PER_DAY)+1)*TICKS_PER_DAY+phase;
}
// 足迹与物件的旧位只属于那间房，取自已落账的装修槽位和正文写入的物件变动。
export function rememberRoom(t:FieldTurn){
  const {s,r}=t,room=s.where.room;
  if(!room)return;
  const homes=s.housing?.homes as Record<string,{slots?:Record<string,number>}>|undefined;
  const slots=homes?.[s.where.building??'']?.slots??{};
  const details=s.narrative?.details as Record<string,Record<string,string>>|undefined;
  const next:Record<string,string>={...details?.[room]};
  for(const [id,n] of Object.entries(slots))next[id]='第'+n+'处装配位';
  const key='room/'+room;
  const previous=s.relics.positions[key],marks=s.relics.impressions[key]??=[];
  if(previous)for(const [id,value] of Object.entries(previous)){
    if(next[id]!==value)marks.push((r.homeMods.get(id)?.name??id)+'在'+value+'留下旧压痕');
  }
  s.relics.positions[key]=next;
}
export function refreshRelics(t:FieldTurn){
  const {s,r,tick}=t,b=s.relics,local=r.cities.get(t.city);
  if(local&&s.where.civic&&(tick+Math.floor(local.clockOffsetMin/30))%TICKS_PER_DAY===12){
    b.bellOffset=local.clockOffsetMin;b.bellSeen=true;
  }
  for(const row of s.pack.relics){
    if((b.resets[row.id]??Infinity)<=tick){row.usedToday=false;b.uses[row.id]=0;delete b.resets[row.id];}
  }
  for(const station of Object.values(b.stations))if(station.until!==undefined&&station.until<=tick)station.lit=false;
  const station=s.where.wild?.stakeId;
  if(station&&!Object.hasOwn(Object.prototype,station)&&s.where.wild){
    const point=b.stations[station]??={regionId:s.where.wild.regionId,stored:0,box:true,lit:false};
    point.lit=s.where.wild.anchored;
  }
  if(b.stitched&&s.pack.lamp.lit&&s.where.tags.some(x=>['mirror','smiling_mirror','still_water','portrait_eyes'].includes(x))){
    b.stitched=false;s.pack.lamp.lit=false;b.impulseUntil=tick+2;mind(s,18);
    emit(t,'compulsion','自己的眼睛倒映在灯里。灯芯熄灭，指尖不由自主地向身旁的眼睛伸去。');
  }
  for(const f of b.forecasts.filter(x=>x.at<=tick)){
    emit(t,'coincidence',f.text);mind(s,8);s.monsters.shadows++;
  }
  b.forecasts=b.forecasts.filter(x=>x.at>tick);
}
export function generateMinorRelic(r:WorldRegistry,seed:string,origin?:string):Relic{
  const rules=r.minorRelicTemplates.filter(x=>x.kind==='rule'&&(!origin||x.origin===origin));
  const costs=r.minorRelicTemplates.filter(x=>x.kind==='cost');
  demand(rules.length&&costs.length,'没有可配对的遗物规则和代价。');
  let h=2166136261;
  for(const c of seed)h=Math.imul(h^c.charCodeAt(0),16777619);
  const n=h>>>0,rule=rules[n%rules.length]!,cost=costs[Math.floor(n/rules.length)%costs.length]!;
  return {id:'relic.found.r'+n.toString(36),generated:true,name:({world_distortion:'旧纪银扣',divine_drop:'祭台骨牌',
    night_king_remnant:'海蚀铜环'} as Record<string,string>)[rule.origin]??'磨损的古物',
    rule:rule.text,cost:cost.text,limit:'原件必须随身。每次触发都要承担代价。',mechanic:'minor:'+rule.mechanicId+':'+cost.mechanicId,
    value:[150000,220000],fakeChance:.23,usesPerDay:0,reset:'per_use'};
}
function minor(t:FieldTurn,rule:string,cost:string){
  const {s}=t,b=s.combat,l=s.pack.lamp,g=s.pack.weapons.find(x=>x.id===s.arms.weapon)??s.pack.weapons[0];
  switch(rule){
    case 'dry':demand(g?.damp,'没有受潮的枪械。');g.damp=false;break;
    case 'delay':demand(b.foes.length,'附近没有正在出招的敌手。');b.foes[0]!.stun++;break;
    case 'listen':b.revealed+=2;break;
    case 'mask':b.hideName+=2;break;
    case 'shield':b.guard+=4;break;
    case 'bind':{const w=s.pc.wounds.find(x=>x.bleeding);demand(w,'没有出血处。');w.bleeding=false;break;}
    case 'foot':demand(b.board.some(c=>c.id===t.op.cell),'脚步要落在现场的格子。');b.lure=Number(t.op.cell);break;
    case 'shell':b.mute+=2;break;
    case 'skip':demand(l.lit,'灯没有点亮。');b.delayOil++;break;
    case 'breath':s.pc.stamina.cur+=4;break;
    case 'sense':emit(t,'trace',s.relics.moved.at(-1)??'匣底没有压痕。');break;
    case 'spark':demand(l.oilTicks>0&&!l.lit,'需要有油的熄灯。');l.lit=true;break;
    default:demand(false,'遗物规则无法解释。');
  }
  switch(cost){
    case 'bleed':hit(t,1,'cut','left_arm');break;
    case 'blind':s.magic.blindUntil=t.tick+2;break;
    case 'hunger':s.pc.hunger.debt+=LI_PER_ZHAN;break;
    case 'sanity':mind(s,6);break;
    case 'fuel':demand(l.oilTicks>0,'灯油不足。');l.oilTicks=Math.max(0,l.oilTicks-1);if(!l.oilTicks)l.lit=false;break;
    case 'stamina':demand(s.pc.stamina.cur>=3,'体力不足。');s.pc.stamina.cur-=3;break;
    case 'voice':b.noise=4;break;
    case 'cold':hit(t,2,'frost','left_arm');break;
    case 'anger':s.relics.angerUntil=t.tick+4;break;
    case 'soul':demand(s.pack.jug.stored>=10,'餐壶不足十厘。');s.pack.jug.stored-=10;break;
    case 'rust':demand(g,'需要携带枪械。');g.damp=true;break;
    case 'slow':b.root+=2;break;
    default:demand(false,'遗物代价无法解释。');
  }
}
export function relicAction(t:FieldTurn){
  const {s,r,tick,op}=t,b=s.relics,p=s.pack,f=s.combat;
  refreshRelics(t);
  if(op.op==='collect_box'){
    const id=s.where.wild?.stakeId,station=id&&b.stations[id];
    demand(station&&station.lit&&station.box&&station.stored,'此处没有寄来的魂。');
    const n=Math.min(station.stored,p.jug.capacity-p.jug.stored);
    demand(n>0,'餐壶里没有空位。');
    station.stored-=n;p.jug.stored+=n;
    emit(t,'collect','从站台木箱里取回了 '+n+' 厘魂。');return;
  }
  if(op.op==='salvage_relic'){
    demand(s.where.tags.includes('salvage')||!!tagged(t,'rare')||!!tagged(t,'salvage'),'需要打捞点或一份异常标本。');
    const sample=tagged(t,'salvage')??tagged(t,'rare');
    if(sample)take(s,sample.id);else s.where.tags=s.where.tags.filter(x=>x!=='salvage');
    const def=generateMinorRelic(r,t.seed+'/'+s.rev+'/'+tick,arg(op.origin)||undefined);
    b.definitions[def.id]=def;p.relics.push({id:def.id,usedToday:false,appraised:false});
    b.provenance[def.id]={fake:false,hidden:true};
    emit(t,'salvage','打捞出'+def.name+'。鉴定前摸不清触发代价。',{id:def.id});return;
  }
  const id=arg(op.relic??op.item??op.id);
  const {item,def}=usable(t,id);
  const evidence=b.provenance[id]??={fake:item.fake??(!item.appraised&&draw(t,'fake/'+id)<def.fakeChance),hidden:!item.appraised&&draw(t,'omit/'+id)<.35};
  if(op.op==='appraise'||op.op==='appraise_relic'){
    demand(!item.appraised&&s.where.civic,'需要在聚落鉴定尚未验过的物件。');
    const fee=Math.ceil(def.value[0]/(100+5*(s.pc.skills.appraisal??0)));
    demand(p.zhan>=fee,'鉴定费需要 '+fee+' 厘。');
    p.zhan-=fee;s.sanity.tick++;item.appraised=true;item.fake=evidence.fake;
    emit(t,'appraisal',evidence.fake?'打开夹层，只见廉价发条。':'鉴定师记下规则与代价。'+def.rule+def.limit+def.cost,{fee,concealed:evidence.hidden});
    evidence.hidden=false;return;
  }
  if(evidence.fake){
    item.appraised=true;item.fake=true;emit(t,'counterfeit','齿轮空转，赝品没有撬动任何规则。');return;
  }
  if(def.usesPerDay>0){
    demand(!item.usedToday&&(b.uses[id]??0)<def.usesPerDay,'这件遗物尚未重置。');
    b.uses[id]=(b.uses[id]??0)+1;item.usedToday=b.uses[id]!>=def.usesPerDay;
    if(def.reset!=='never')b.resets[id]=dawn(t,def);
  }
  const target=arg(op.to??op.target),mode=arg(op.mode??op.action);
  switch(def.mechanic){
    case 'delay_change':{
      const foe=f.foes.find(x=>!target||x.id===target||x.kind===target);
      if(mode==='attack'||(f.active&&mode!=='oil')){demand(foe?.intent.length,'没有即将落下的一击。');foe.stun++;}
      else{demand(p.lamp.lit&&!f.delayOil,'没有即将燃去的灯油。');f.delayOil++;}
      break;
    }
    case 'ferry_between_stakes':{
      demand(Object.hasOwn(b.stations,target),'需要指定另一端的旧站。');
      const from=s.where.wild?.stakeId,a=from&&b.stations[from],d=b.stations[target];
      demand(a&&a.lit&&d&&target!==from,'只能连接两处亲手插过界灯的旧站。');
      if(mode==='back'||mode==='send_soul_to_box'){
        demand(p.jug.stored>=LI_PER_ZHAN,'餐壶里没有一整盏魂。');
        p.jug.stored-=LI_PER_ZHAN;
        if(d.lit&&d.box)d.stored+=LI_PER_ZHAN;else emit(t,'loss','另一头的木箱已失光。送出的魂散在永夜里。');
      }else{
        demand(d.lit&&(a.near?.includes(target)??(a.regionId===d.regionId&&a.track===d.track))&&(s.party?.length??0)<=3,'目的地必须在同一段近轨上且界灯仍亮。最多同行三人。');
        s.where.wild={regionId:d.regionId,anchored:true,stakeId:target};s.where.zone=target;s.sanity.tick++;
        emit(t,'ferry','旧轨在脚下接合，众人落在另一座界灯旁。',{from,to:target});
      }
      break;
    }
    case 'reveal_moved_things':{
      const water=tagged(t,'water');
      demand(water&&s.where.room&&s.where.tags.some(x=>['table','darkroom','private_darkroom','library','archive'].includes(x))&&['dark','pitch'].includes(s.where.lit)&&!p.lamp.lit,'把清水带到无光房间的木桌旁。');
      const n=amount(op.ticks??1);take(s,water.id);mind(s,3*n);s.sanity.tick+=n;
      rememberRoom(t);
      const marks=[...b.impressions['room/'+s.where.room]??[],...b.moved];
      if(draw(t,'behind')<1-.85**n){
        mind(s,6);emit(t,'reflection','水面里有东西站在你的肩后。');
      }else emit(t,'reflection',marks.join('。')||'木桌四周没有新近移动的痕迹。');
      b.impressions['room/'+s.where.room]=[];b.moved=[];
      break;
    }
    case 'bell_warning':{
      const text=arg(op.text??op.message??op.words);
      demand(text&&[...text].length<=10&&(!op.rhythm||op.rhythm==='三短一长'),'三短一长，只能传十字以内的警告。');
      demand([...s.party??[],...s.present??[]].some(x=>x.id===target)||s.where.tags.includes('earshot:'+target),'附近没有这位熟人。');
      b.messages.push({to:target,text});
      const signals=s.faith?.signals as {to:string,words:string,tick:number}[]|undefined;
      signals?.push({to:target,words:text,tick});hit(t,1,'cut','head');mind(s,4);b.angerUntil=tick+4;
      emit(t,'warning','三短一长。嘴唇渗出血珠，警告越过岩壁。',{target,text,art:def.hostedArt?.art});break;
    }
    case 'paired_transfer':{
      demand(isValidId(target)&&target!=='pc'&&(b.plates[target]||s.party?.some(x=>x.id===target)),'指定配对瓷碟的另一位持有人。');
      const plate=b.plates[target]??={items:[],hunger:0};
      const key=arg(op.item),spec=r.items.get(key);
      demand(spec&&(spec.tags.includes('掌心')||spec.tags.includes('palm')||spec.tags.includes('living')),'只能放进掌心大小的实物。');
      take(s,key);
      const out=spec.tags.includes('living')?[...r.items.values()].find(x=>x.tags.includes('mince'))?.id:spec.id;
      demand(out,'无法识别传送结果。');
      const stored=plate.items.find(x=>x.id===out);
      if(stored)stored.n++;else plate.items.push({id:out,n:1});
      plate.hunger+=LI_PER_ZHAN;s.pc.hunger.debt+=LI_PER_ZHAN;
      const ally=s.party?.find(x=>x.id===target);if(ally)ally.mood='饥饿';break;
    }
    case 'fold_shadow':
      demand(s.where.room||s.where.tags.some(x=>['shadow','corner','table','dark_corner'].includes(x))||f.active&&f.board.some(x=>x.edge),'铜尺必须压在桌下或墙角的阴影里。');
      s.magic.foldedUntil=tick;mind(s,12);
      if(s.pc.sanity.cur<=15){s.magic.blindUntil=tick+4;s.magic.foldedUntil=-1;}
      break;
    case 'half_oil_unseen':
      demand(p.lamp.oilTicks>0,'请先添加灯油。');b.stitched=!b.stitched;p.lamp.lit=b.stitched;
      if(b.stitched)emit(t,'corrode','缝合消解夜蚀 5 点。',{amount:-5});refreshRelics(t);break;
    case 'mask_true_name':
      if(b.inscriptions.length>=8){f.noise=4;f.hideName=0;mind(s,8);emit(t,'true_name','扇后响起自己的嗓音，连声呼喊'+s.pc.name+'。');}
      else {b.inscriptions.push(f.history.at(-1)??('第'+tick+'段，经过'+s.where.zone));f.hideName=3;}
      break;
    case 'script_foresight':{
      if(mode==='edit'){mind(s,s.pc.sanity.cur);emit(t,'vision','红字浸入指缝。眼前只有你能看见的身影正在靠近。');}
      else{
        const text='有人拿着写有“'+(s.monsters.voices.at(-1)??'门外有人')+'”的纸条来找你，脚下却没有影子。';
        if(mode!=='skim')b.forecasts.push({at:tick+1+Math.floor(draw(t,'page')*3*TICKS_PER_DAY),text});
        emit(t,'foresight','红墨写着接下来要发生的事。'+text);
      }break;
    }
    default:{const [kind,rule,cost]=def.mechanic.split(':');demand(kind==='minor'&&rule&&cost,'没有匹配的遗物机制。');minor(t,rule,cost);emit(t,'corrode','小遗物引起夜蚀 +2。',{amount:2});}
  }
  emit(t,'relic',def.name+'。'+def.rule+def.cost,{id});
}
export const resolveRelic=domain(relicAction);
export function projectRelics(state:V2State,_r:WorldRegistry):Partial<StatData>{
  const {pack}=fieldState(state);
  return pack?{pack:{...pack,relics:pack.relics.map(({fake,...item})=>item.appraised&&fake!==undefined?{...item,fake}:item)}}:{};
}
