import { inkBounds,tokenFrame } from './sprites.js';
import { drawing,frameAt,prepareArt,sampleActor } from './atlas.js';
import {loadCity} from './scene-catalog.js';
import {cityTargets,districtGround,roomFloorAt,inRing} from './scene-assets/layout.js';
import {artOf} from './characters/catalog.js';
import { horizon,skyFor } from './landscape.js';
import { createSketch } from './flat.js';
import { signature } from './visitors.js';
import { actionCue,createRenderClock,inWorld,localTo,mix,pos,routeFor,sameLayout,walkAt,yaw } from './render-clock.js';

const $=id=>document.getElementById(id);
const quarter=Math.PI/2;
const smooth=t=>t*t*(3-2*t);
const clamp=t=>Math.min(1,Math.max(0,t));
// 保留一小段侧墙，主视方向接近街道正面。简图仍用正交四向。
const streetYaw=.236;
const entryYaw=c=>c?.districtLayout?.views?.[0]?.angle??streetYaw;
const toAngle=(t,c)=>entryYaw(c)+t*quarter;
const face=(p,q)=>Math.atan2(q.x-p.x,q.z-p.z);
const actorKey=(m,scene)=>m.jobId??m.person??(m.role==='foe'?scene.trouble?.foe?.id:null)??
  [scene.frame?.layout,scene.here.id,m.role,pos(m)].join('/');
const choice=(value,values)=>values.includes(value)?value:'auto';
const mapPrefs='soul-paradise/world-map/';

// 鼠标在人物上时先找头肩两侧的空位。边缘或多人重叠时，选覆盖已知人物最少的位置。
function tooltipPosition(x,y,w,h,tw,th,faces) {
  const x0=x+12,y0=y-th-10;
  let best;
  function consider(a,b) {
    const left=Math.max(4,Math.min(w-tw-4,Math.round(a)));
    const top=Math.max(4,Math.min(h-th-4,Math.round(b)));
    let overlap=0;
    for(const f of faces) {
      const dx=Math.min(f.right+3,left+tw)-Math.max(f.left-3,left);
      const dy=Math.min(f.bottom+3,top+th)-Math.max(f.top-3,top);
      if(dx>0 && dy>0) overlap+=dx*dy;
    }
    const pointer=left<x+3 && x<left+tw+3 && top<y+3 && y<top+th+3;
    const score=overlap*1e4+Number(pointer)*2000+Math.hypot(left-x0,top-y0);
    if(!best || score<best.score) best={score,left,top};
  }
  consider(x0,y0);
  if(best.score>0) {
    consider(x-tw-12,y0);consider(x0,y+12);consider(x-tw-12,y+12);
    for(const f of faces) {
      consider(f.right+6,y0);consider(f.left-tw-6,y0);
      consider(x-tw/2,f.top-th-6);consider(x-tw/2,f.bottom+6);
    }
  }
  return best;
}

// 两份名册共用人物编号。已登记的精灵优先于照片标记。
function castArt(snapshot,p,actor) {
  const member=snapshot.depthView?.members?.find(m=>m.id===p.id);
  const art=artOf(member?.species)??artOf(p.art)??artOf(member?.art)??artOf(actor?.art);
  const guest=!art && !!(p.guest||p.picture||actor?.guest||actor?.picture||actor?.role==='ally');
  const action=art??(guest?'guest':'adventurer');
  return {art:guest?null:action,action,picture:guest&&!!(actor?.picture??p.picture??p.guest)};
}

// 经纬由交战格提供。野地按格号找落点，独立的遭遇场才以旅人的脚点作原点。
function combatCast(snapshot,player) {
  const f=(snapshot.s1View??snapshot.views?.s1)?.combat;
  if(!f?.active) return;
  const origin=f.board.find(p=>p.id===f.position);
  if(!origin) return;
  const cells=f.board.map(p=>{
    const tile=!snapshot.cityScene && p.key && snapshot.scene.space.tiles.find(t=>t.key===p.key);
    const at=tile||{x:player.x+p.x-origin.x,y:player.y+p.y-origin.y,z:player.z+p.z-origin.z};
    return {...at,cell:p.id-1,tactical:p.id,reachable:f.reachable.includes(p.id),
      danger:f.foes.some(x=>!x.owner&&x.intent.includes(p.id))};
  });
  const cell=id=>cells.find(c=>c.tactical===id);
  const enemies=[];
  for(const foe of f.foes) {
    const at=cell(foe.cell);
    if(!at) continue;
    const wing=['wing','ray'].includes(foe.art);
    enemies.push({...at,id:foe.id,key:foe.id,role:'foe',action:artOf(foe.art)??(wing?'ray':'herd'),name:foe.name??foe.kind,
      direction:face(at,player),guard:true,lift:wing?1.1:0});
  }
  return {cells,enemies,friend:id=>cell(f.friends?.[id])};
}

function occupants(snapshot) {
  const {scene,steps}=snapshot;
  const {space,trouble}=scene,foe=trouble?.foe,active=foe?.phase==='active';
  const cells=active?foe.board.map((tile,i)=>({
    ...tile,cell:i,danger:foe.intent.includes(i),reachable:foe.reachable.includes(i),
  })):[];
  const player=space.foot;
  const engagement=combatCast(snapshot,player);
  const marks=space.marks.flatMap(m=>{
    const f=m.role==='foe';
    if(f&&engagement) return [];
    if (f && foe?.phase==='won') return [];
    const direction=face(m,f && active?player:m.front);
    const action=f?artOf(m.art)??(m.art==='wing'?'ray':'herd'):m.role==='person'?artOf(m.art)??m.art:null;
    return [{...m,id:actorKey(m,scene),action,direction,lift:action==='ray'?1.14:0}];
  });
  for (const p of scene.actors??[]) {
    const direction=face(p,p.front);
    const person=scene.party?.find(a=>a.id===p.person);
    const who=snapshot.statData?.party?.find(a=>a.id===p.person)??person??{id:p.person};
    marks.push({...p,id:p.person,direction,lift:0,...castArt(snapshot,who,p),distress:!!person?.distress});
  }
  // 复育同伴可能只在新账本。野外沿用当前层已经照亮的落脚点，战斗格优先。
  for(const p of snapshot.statData?.party??[]) {
    const actor=marks.find(m=>m.person===p.id);
    let at=engagement?.friend(p.id);
    if(actor) {
      if(at) Object.assign(actor,at);
      Object.assign(actor,castArt(snapshot,p,actor));
      continue;
    }
    if(!at && !engagement && scene.here.lit && space.deck && !scene.party?.some(a=>a.id===p.id)) {
      const dist=t=>Math.hypot(t.x-player.x,t.z-player.z);
      at=space.tiles.filter(t=>t.y===player.y&&dist(t)>=1&&dist(t)<=4&&
        !marks.some(m=>pos(m)===pos(t))&&!space.parts.some(m=>m.front?.key===t.key))
        .sort((a,b)=>Math.abs(dist(a)-2)-Math.abs(dist(b)-2))[0];
    }
    if(at) marks.push({...at,id:p.id,person:p.id,name:p.name,role:'ally',lift:0,direction:face(at,player),...castArt(snapshot,p)});
  }
  if(engagement) {
    marks.push(...engagement.enemies);
    return {player,marks,direction:engagement.enemies.length?face(player,engagement.enemies[0]):0,
      cells:engagement.cells,hero:{role:'player',id:'player',action:'player',name:snapshot.statData.pc.name||'旅人',lift:0}};
  }
  const last=steps?.at(-1)?.path?.at(-2);
  const target=active?cells[foe.cell]:null;
  const step=space.transit?.climbing?space.links[0]?.structure?.steps[space.transit.progress]:null;
  const direction=target?face(player,target):yaw[step?.face??space.facing]??(last?face(last,player):0);
  return {player,marks,direction,cells,hero:{role:'player',id:'player',action:'player',name:'旅人',lift:0}};
}

function token(m,img) {
  const tile=document.createElement('canvas');
  tile.width=192;tile.height=244;
  const ink=tile.getContext('2d');
  if (img) {
    // 先在有界画布上量透明留白，按实际墨迹下沿落脚。全透明导入保留姓名牌。
    const source=document.createElement('canvas');
    const k=Math.min(1,1024/Math.max(img.naturalWidth,img.naturalHeight));
    source.width=Math.max(1,Math.round(img.naturalWidth*k));
    source.height=Math.max(1,Math.round(img.naturalHeight*k));
    source.getContext('2d').drawImage(img,0,0,source.width,source.height);
    const area=inkBounds(source);
    if (area) {
      const {left,top,width,height}=area;
      const scale=Math.min(192/width,244/height);
      const w=width*scale,h=height*scale;
      ink.drawImage(source,left,top,width,height,96-w/2,244-h,w,h);
      return tokenFrame(tile,1.52);
    }
  }
  ink.fillStyle='#111627';ink.strokeStyle='#efc48b';ink.lineWidth=7;
  ink.beginPath();ink.moveTo(96,5);ink.lineTo(181,68);ink.lineTo(174,174);ink.lineTo(96,240);
  ink.lineTo(18,174);ink.lineTo(11,68);ink.closePath();ink.fill();ink.stroke();
  ink.font='bold 110px serif';ink.textAlign='center';ink.fillStyle='#e1edff';ink.fillText([...m.name][0],96,154);
  return tokenFrame(tile,1.52);
}
async function pictureFor(m,fetchPicture,snapshot,initial) {
  try {
    const body=await fetchPicture(m.person,snapshot);
    if (body) {
      const source=new Image();source.src='data:image/png;base64,'+body;
      await source.decode();
      return token(m,source);
    }
  } catch { /* 读取不到来客图时，保留本人的姓名。 */ }
  return initial;
}

function preference(id,values,signal,changed) {
  const select=$(id);
  let value='auto';
  try {value=choice(localStorage.getItem(mapPrefs+id),values);} catch {/* 禁用存储时只在本页保留 */}
  if(select) {
    select.value=value;
    select.addEventListener('change',()=>{
      value=choice(select.value,values);
      try { localStorage.setItem(mapPrefs+id,value); } catch {/* 隔离入口可禁用存储 */}
      changed();
    },{signal});
  }
  return ()=>value;
}

// 全景在小屋内看全房间，街上贴近旅人。偏离可读区后缓缓跟随，中心始终在世界坐标中。
function follow(scene,p,battle) {
  const d=scene.space.deck;
  if(!d || battle || scene.frame?.kind==='town' || scene.frame?.kind==='wild') return p;
  const aim=inWorld(scene,d);
  const distance=Math.hypot(aim.x-p.x,aim.z-p.z);
  const pull=smooth(clamp((distance-3.3)/3.8));
  return mix(aim,p,pull);
}

export async function startStage(onSelect,fetchPicture) {
  const stage=$('stage'),canvas=$('world'),flat=$('flat'),sky=$('sky');
  const portraits=new Map(),faces=new Map(),events=new AbortController(),{signal}=events;
  const sketch=createSketch(flat);
  const media=matchMedia('(prefers-reduced-motion: reduce)');
  const clock=createRenderClock(stage,paint);
  const quality=preference('quality',['auto','standard','compact','coarse'],signal,refresh);
  const cityCanvas=$('cityView'),planView=citySketch(flat);
  let city,assets,cityWalk,cityLayer,waitingAssets=false,loading=0;
  let holdBatch,cityHold;
  function releaseCityHold() {
    const release=cityHold;
    cityHold=undefined;
    release?.();
  }
  const labels=$('doorLabels'),survey=$('survey');
  const keeps=[...document.querySelectorAll('[data-keep]')],hud=document.querySelector('header'),deck=document.querySelector('.deck');
  let wide=false,labelPoints=[];
  const motion=preference('motion',['auto','reduced'],signal,refresh);
  const limited=()=>motion()==='reduced' || media.matches;
  let current,data,hint,travel,cue,blend,finishTrip,mode,renderer,art=false,closed=false,failed=false;
  let turn=0,angle=toAngle(0),near=false,lens=0,orbit,manual=false,paused=document.hidden,last;
  let w=0,h=0,inset={top:0,bottom:0},ready=false,request=0,portraitRevision=0;
  const crossing=$('crossing'),tooltip=$('tooltip'),button=$('mapMode');
  const compass=document.querySelector('.compass');
  const context=canvas.getContext('webgl2',{alpha:true,antialias:true});
  const lost=()=>!context || context.isContextLost();
  const simple=()=>manual || failed || (current?.cityScene?!city||waitingAssets||city.lost():!art||!renderer||lost());
  function qualityFor() {
    if(simple()) return 'flat';
    const setting=quality();
    const compact=setting==='coarse' || setting==='compact' || setting==='auto' &&
      (w<560 || navigator.deviceMemory<=4 || navigator.hardwareConcurrency<=4);
    return compact?'compact':'standard';
  }

  async function getRenderer() {
    if(!context || renderer || closed) return;
    try {
      const {createView}=await import('./view.js');
      if(!closed && !lost()) renderer=createView(canvas,context);
    } catch(error) {
      console.warn('设备未能初始化立体地图，使用简图',error);
    }
  }
  async function getArt(retry) {
    const id=++request;
    const loaded=await prepareArt(['pilgrims','crew','ray','herd'],retry);
    if(!closed && id===request) art=loaded;
  }
  function done() {
    crossing.hidden=true;
    finishTrip?.();finishTrip=undefined;
  }
  function settle(ms,skip=false) {
    if(!travel) return;
    const {before,after,action}=travel;
    travel=undefined;
    cue=skip?undefined:actionCue(before,after,action,ms,true);
    done();
  }
  function aim(final=false) {
    const ms=clock.now(),next=toAngle(turn,current?.cityScene);
    const offset=Math.atan2(Math.sin(next-angle),Math.cos(next-angle));
    if(final || limited() || !current) {
      angle=next;lens=Number(near);orbit=undefined;
    } else {
      orbit={at:ms,start:angle,offset,lens};
    }
  }
  function refresh(leaveForFrame=false) {
    if(!ready || closed || paused || !current) return;
    if(limited()) {settle(clock.now(),true);aim(true);blend=undefined;}
    w=stage.clientWidth;h=stage.clientHeight;
    const box=stage.getBoundingClientRect();
    inset={top:Math.max(0,hud.getBoundingClientRect().bottom-box.top),bottom:Math.max(0,box.bottom-deck.getBoundingClientRect().top)};
    if(!w || !h) {
      settle(clock.now(),true);
      releaseCityHold();
      clock.suspend();mode?.suspend();mode=undefined;return;
    }
    // flush 会同步切到简图并卸下旧街区。连续改道仍沿用这一票，直到新街区画完。
    if(waitingAssets && city && mode===city && !manual && !failed && !city.lost())
      cityHold??=holdBatch('hd2d');
    clock.profile(qualityFor(),limited());
    clock.resume();
    // 步行全程已有可见舞台和唯一的动画时钟，回执先排队，保留即将到来的浏览器绘制。
    // 初次装配、换投影及减少动态仍在本次刷新中给出完整终态。
    if(leaveForFrame!==true || !mode || !travel) clock.flush();
  }
  function controls(map,frame) {
    const {snapshot:{scene},data,quality,angle,reduced}=frame;
    const {space,here}=scene,local=!frame.walking?.passage && here.roomLight;
    const source=local?local.where+'的'+local.name+'还能照亮这里 '+local.remaining+' 段。':'';
    const drops=scene.remains?.filter(v=>v.point).map(v=>v.label+'。').join('')??'';
    const distress=data.marks.filter(m=>m.distress).map(m=>m.name+'正在求助。').join('');
    const text=space.facts+'。'+source+drops+distress+(scene.shelter?scene.shelter.name+'，共 '+scene.shelter.beds.length+' 张铺。':'')+
      (scene.services??[]).map(s=>s.line).join('')+(scene.weather?.text??'')+'点地面移动，点人或物品查看。';
    map.setAttribute('aria-label',text);
    const flatMode=map===flat;
    button.textContent=flatMode?'立体':'简图';
    button.disabled=current.cityScene?!city:!renderer||lost();
    button.title=button.disabled?'当前设备仅支持简图':!art || failed?'重试载入立体地图':'切换地图画面';
    Object.assign(stage.dataset,{render:flatMode?'flat':'three',angle:String(turn),
      quality,preference:frame.preference,motion:reduced?'reduced':'auto',foot:pos(current.scene.space.foot),
      worldFoot:pos(inWorld(current.scene)),layout:scene.frame?.layout??'',section:scene.frame?.section??'',
      scene:scene.frame?.scene??'',phase:scene.calendar?.phase??here.sky,season:scene.calendar?.season??''});
    if(!compass) return;
    const a=flatMode?(current?.cityScene?.districtLayout?angle:angle-streetYaw):Math.atan2(Math.sin(angle),Math.cos(angle)*.46);
    compass.querySelector('svg').style.transform='rotate('+a+'rad)';
    const dist=compass.offsetWidth*.55;
    compass.querySelector('b').style.transform='translate(-50%,-50%) translate('+Math.sin(a)*dist+'px,'+(-Math.cos(a)*dist)+'px)';
  }
  function transition(ms,level) {
    const reduced=limited();
    if(reduced) {settle(ms,true);aim(true);blend=undefined;}
    if(orbit) {
      const t=clamp((ms-orbit.at)/330);
      angle=orbit.start+orbit.offset*smooth(t);
      lens=orbit.lens+(Number(near)-orbit.lens)*smooth(t);
      if(t===1) aim(true);
    }
    if(current.cityScene) {
      const point=cityWalk?.sample(ms);
      if(!point || reduced) cityWalk=undefined;
      const c=current.cityScene,player=cityWalk?point.at:c.at;
      // 走到梯井再切地下剖面。模型只按整层装配，不能每升一级就重建整条街。
      const floor=c.room?roomFloorAt(c.room,player.y):data.ground.gallery||c.districtLayout?c.floor:0;
      if(floor===c.floor) cityLayer=null;
      else if(cityLayer?.snapshot.cityScene.floor!==floor) {
        const cityScene={...c,floor};
        cityLayer={snapshot:{...current,cityScene},data:{...data,ground:cityGround(cityScene)}};
      }
      return {snapshot:cityLayer?.snapshot??current,data:cityLayer?.data??data,world:player,player,cityWalk:cityWalk?point:null,assets,wide,
        ms,turn,angle,lens,near,w,h,level,quality:qualityFor(),preference:quality(),reduced,faces,portraitRevision,
        refresh:clock.invalidate};
    }
    const walking=walkAt(travel,ms);
    if(travel && !walking) settle(ms);
    if(cue && !reduced && ms-cue.at>=cue.duration) cue=undefined;
    if(blend && ms>=blend.at+620) blend=undefined;
    const arrived=walking && (walking.destination || travel.through && travel.start===travel.finish &&
      (travel.before.scene.space.deck?.id===current.scene.space.deck?.id || walking.fraction>=.5));
    const depart=walking && !arrived;
    const snapshot=depart?travel.before:current,actors=depart?travel.origin:data;
    const {scene}=snapshot;
    const world=walking?.foot??inWorld(scene),player=walking?localTo(scene,world):actors.player;
    let target=follow(scene,world,!!actors.cells.length);
    if(walking && !['town','wild'].includes(scene.frame?.kind)) {
      const a=follow(travel.before.scene,inWorld(travel.before.scene),!!actors.cells.length);
      const b=travel.through?follow(current.scene,inWorld(current.scene),!!actors.cells.length):travel.segments.at(-1).b;
      const t=walking.fraction;
      target=mix(mix(a,b,smooth(t)),world,Math.sin(Math.PI*t)**2);
    }
    const focus=hint && !walking?inWorld(scene,hint):world;
    const center=mix(target,focus,lens);
    const preference=quality(),style=qualityFor();
    const weatherBlend=blend && !depart?{from:blend.from,weight:smooth(clamp((ms-blend.at)/620))}:null;
    return {snapshot,data:actors,world,player,walking,cue,ms,center,target:localTo(scene,center),
      turn,angle,lens,near,hint,w,h,inset,level,quality:style,preference,reduced,weatherBlend,orbiting:!!orbit,
      sky:skyFor(scene,weatherBlend),faces,portraitRevision,refresh:clock.invalidate};
  }
  function paint(ms,level,dirty) {
    if(!current || closed || paused || !w || !h) return;
    const frame=transition(ms,level);
    const {snapshot:{scene},player,walking,reduced}=frame;
    const simple=frame.quality==='flat';
    const urban=frame.snapshot.cityScene;
    const next=urban?(simple?planView:city):(simple?sketch:renderer),map=simple?flat:urban?cityCanvas:canvas;
    if(cityHold && (!urban || manual || failed || city.lost())) releaseCityHold();
    const switched=mode!==next;
    if(switched) {
      mode?.suspend();mode=next;
      canvas.hidden=map!==canvas;cityCanvas.hidden=map!==cityCanvas;flat.hidden=!simple;sky.hidden=!!urban;
    }
    if(dirty || switched || last?.snapshot!==frame.snapshot || last.angle!==angle || last.quality!==frame.quality ||
        !!last.walking?.passage!==!!walking?.passage)
      controls(map,frame);
    if(!urban) horizon(sky,scene,frame);
    else {
      map.setAttribute('aria-label',urban.name+' · '+urban.districtName+'，点地面走动，点门牌或操作面互动。');
      Object.assign(stage.dataset,{scene:urban.cityId,layout:urban.district,section:urban.room?.id??urban.district,
        foot:pos(urban.at),worldFoot:pos(urban.at)});
    }
    let cost;
    try {
      cost=mode.draw(frame.snapshot,frame.data,frame)??{};
      // city.draw 返回时 cityChunk 已持有自己的引用，模块载入完成本身不代表接手。
      if(cityHold && mode===city && !waitingAssets) releaseCityHold();
    } catch(error) {
      releaseCityHold();
      if(simple) throw error;
      failed=true;
      console.warn('立体地图已暂停，切换到同一现场的简图',error);
      return paint(ms,level,true);
    }
    if(urban&&wide&&(switched||dirty||last?.snapshot!==frame.snapshot||last?.angle!==angle||last?.wide!==wide)) {
      const areas=[],box=stage.getBoundingClientRect();
      // 抬头、通路和镜头按钮压在地图上，门牌让开它们。
      const held=keeps.map(el=>el.getBoundingClientRect()).filter(r=>r.width)
        .map(r=>({left:r.left-box.left-48,right:r.right-box.left+48,top:r.top-box.top-18,bottom:r.bottom-box.top+18}));
      for(const {b,at} of labelPoints) {
        const point=mode.project(at);
        const x=Math.min(w-45,Math.max(45,point.x)),y=Math.min(h-24,Math.max(20,point.y));
        b.hidden=areas.some(a=>Math.abs(x-a.x)<92&&Math.abs(y-a.y)<43)||held.some(r=>x>r.left&&x<r.right&&y>r.top&&y<r.bottom);
        if(b.hidden) continue;
        areas.push({x,y});
        b.style.left=x+'px';b.style.top=y+'px';
      }
    }
    const foot=mode.project(player);
    if(switched || dirty || walking || last?.walking || frame.cityWalk || last?.cityWalk || last?.angle!==angle || last?.lens!==lens ||
        last.snapshot!==frame.snapshot || last.hint!==hint || last.wide!==frame.wide) {
      if(switched || walking || last?.angle!==angle || last?.lens!==lens || last?.snapshot!==frame.snapshot)
        tooltip.hidden=true;
      Object.assign(map.dataset,{foot:pos(player),worldFoot:pos(frame.world),footPixel:JSON.stringify([foot.x,foot.y]),
        surface:walking?.passage?'passage':scene.space.deck?.id??'passage',sight:scene.here.lit?'lit':'dark',
        weather:scene.weather?.kind??'',sense:scene.weather?.sense??'',season:scene.calendar?.season??'',
        phase:scene.calendar?.phase??scene.here.sky,quality:frame.quality,level:String(level)});
      if(walking||frame.cityWalk) map.dataset.moving='true';
      else delete map.dataset.moving;
      if(scene.here.roomLight && !walking?.passage) map.dataset.light=pos(scene.here.roomLight.at);
      else delete map.dataset.light;
    }
    last=frame;
    const busy=!!(walking || frame.cityWalk || orbit || cue || blend);
    const fps=reduced?0:simple?(busy?30:12):busy || cost.continuous?(frame.quality==='compact'?30:60):12;
    return {...cost,quality:frame.quality,reduced,moving:!!(walking||frame.cityWalk),fps};
  }
  function skip() {
    settle(clock.now(),true);refresh();
  }
  crossing.onclick=skip;
  cityCanvas.addEventListener('webglcontextlost',event=>{
    event.preventDefault();
    releaseCityHold();
    if(!closed) refresh();
  },{signal});
  cityCanvas.addEventListener('webglcontextrestored',()=>{
    if(!closed) {failed=false;clock.invalidate();}
  },{signal});
  canvas.addEventListener('webglcontextlost',e=>{
    e.preventDefault();
    releaseCityHold();
    if(closed) return;
    settle(clock.now(),true);
    if(mode===renderer) {mode?.suspend();mode=undefined;}
    refresh();
  },{signal});
  canvas.addEventListener('webglcontextrestored',async()=>{
    if(closed) return;
    failed=false;
    await getRenderer();
    // 等 Three 的恢复监听也处理完，再按最新快照建立绘制目标。
    clock.invalidate();
  },{signal});
  button.onclick=async()=>{
    if((!art&&!current?.cityScene) || failed) {
      failed=false;manual=false;
      await getArt(true);
    } else manual=!manual;
    refresh();
  };
  function surveyMode(enabled) {
    wide=enabled;
    labels.hidden=!enabled;
    survey.textContent=enabled?'跟随':'俯瞰';
    survey.setAttribute('aria-pressed',String(enabled));
  }
  survey.onclick=()=>{
    if(survey.hidden) return;
    if(near) $('near').click();
    surveyMode(!wide);
    // 切换俯瞰会重装整个街区，交给同一条渲染时钟，避免在点击事件内编译材质。
    clock.invalidate();
  };
  $('near').onclick=()=>{
    surveyMode(false);
    near=!near;
    $('near').setAttribute('aria-pressed',String(near));
    $('near').querySelector('span').textContent=near?'全景':'近看';
    $('near').setAttribute('aria-label',near?'全景':'近看');
    aim();refresh();
  };
  function rotate(delta) {
    settle(clock.now(),true);
    turn=(turn+delta+4)%4;
    aim();
    if(!limited() && !current?.cityScene && !cue) cue={player:'turn',at:clock.now(),duration:180};
    refresh();
  }
  $('left').onclick=()=>rotate(-1);
  $('right').onclick=()=>rotate(1);
  const observer=new ResizeObserver(refresh);
  observer.observe(stage);
  function pause(release) {
    paused=true;
    releaseCityHold();
    settle(clock.now(),true);cue=blend=undefined;
    aim(true);clock.suspend();
    if(release) {
      mode?.suspend();mode=last=undefined;
    }
  }
  function resume() {
    if(closed || document.hidden) return;
    paused=false;refresh();
  }
  document.addEventListener('visibilitychange',()=>document.hidden?pause(false):resume(),{signal});
  media.addEventListener('change',refresh,{signal});
  window.addEventListener('pagehide',e=>{
    pause(true);
    if(e.persisted) return;
    ready=false;closed=true;
    events.abort();observer.disconnect();portraits.clear();faces.clear();
    clock.dispose();renderer?.dispose();city?.dispose();sketch.suspend();
    sky.width=sky.height=1;
  },{signal});
  window.addEventListener('pageshow',resume,{signal});
  function hit(e) {
    if(!current || !mode || paused) return;
    if(travel) {
      if(e.type==='click') skip();
      return;
    }
    const {scene,scene:{space}}=current;
    // 悬停可带小数，点击按 CSS 像素取整。让提示与点击在同一像素取样。
    const x=Math.round(e.offsetX),y=Math.round(e.offsetY);
    const object=mode.pick(x,y),project=mode.project;
    if(current.cityScene) return object;
    if(object?.role==='foe' && data.cells[0]?.tactical!=null) {
      const enemy=data.marks.find(m=>m.role==='foe'&&m.key===object.key);
      if(enemy) return {tactical:enemy.tactical,name:enemy.name};
    }
    const passage=exit=>exit && {go:exit.id,exit:exit.exit,action:exit.action,name:'前往'+exit.name};
    if(object?.go) {
      return passage(scene.exits.find(exit=>object.exit?exit.exit===object.exit:exit.id===object.go));
    }
    if(object?.person) {
      const person=scene.party?.find(p=>p.id===object.person);
      if(!person && current.statData?.party?.some(p=>p.id===object.person))
        return {...object,citizen:object.person,name:current.statData.party.find(p=>p.id===object.person).name};
      return person && {...object,name:person.role+' · '+signature(scene,person)+(person.distress?' · 正在求助':'')};
    }
    if(object?.drop) {
      // 一个标记可以对应多份独立的残魂，每次命中重新核对当前快照与楼层。
      const list=scene.remains??[],first=list.find(d=>d.id===object.drop);
      if(!first?.point) return;
      const {x,y,z}=first.point;
      const drops=list.filter(({point:p})=>p && p.x===x && p.y===y && p.z===z).map(d=>d.id);
      return drops.length>1?{drops,name:'同一处的残魂 · '+drops.length+' 份'}:{drop:first.id,name:first.label};
    }
    if(object?.role==='camp') return {...object,name:scene.shelter.name+' · 第 '+(object.bed+1)+' 张铺'};
    // 在同柱横档上，二维人物会覆盖上方的落脚点。让可达的横档先接收点选。
    const onLadder=object?.role==='player' && space.transit?.kind==='ladder';
    if(object?.role && !onLadder) {
      const m=space.marks.find(m=>m.role===object.role && (!object.key || m.key===object.key) &&
        (!object.jobId || m.jobId===object.jobId));
      return {...object,name:m?.name??'旅人'};
    }
    if(object?.part) return {...object,name:space.parts.find(p=>p.id===object.part)?.name};
    // 近邻横档在同一竖线上。先量投影到脚底的距离，再按深度消除完全重合的落点。
    if(!data.cells.length) {
      const active=new Set(space.tiles.map(t=>t.key));
      let choice;
      for(const l of space.links) if(l.structure && !l.closed) {
        for(const step of l.structure.steps) {
          if(step.section==='threshold') continue;
          const key=pos(step.p);
          if(!active.has(key) || key===space.foot.key) continue;
          const a=project(step.p),b=project({...step.p,x:step.p.x+1});
          const radius=Math.max(4,Math.hypot(a.x-b.x,a.y-b.y)*.40);
          const dist=Math.hypot(x-a.x,y-a.y);
          if(dist<=radius && (!choice || dist<choice.dist-.01 || Math.abs(dist-choice.dist)<.01 && a.depth<choice.depth))
            choice={dist,depth:a.depth,to:key,name:step.label};
        }
      }
      if(choice) return choice;
    }
    if(onLadder) return {...object,name:'旅人'};
    const candidates=data.cells.length?data.cells:space.tiles;
    let best,dist=Infinity,masked,hiddenDepth=Infinity;
    for(const tile of candidates) {
      const a=project(tile);
      const b=project({...tile,x:tile.x+1}),c=project({...tile,z:tile.z+1});
      const det=(b.x-a.x)*(c.y-a.y)-(c.x-a.x)*(b.y-a.y);
      if(Math.abs(det)<1e-6) continue;
      const u=((x-a.x)*(c.y-a.y)-(y-a.y)*(c.x-a.x))/det;
      const v=((y-a.y)*(b.x-a.x)-(x-a.x)*(b.y-a.y))/det;
      if(Math.max(Math.abs(u),Math.abs(v))>.505) continue;
      const depth=a.depth+(b.depth-a.depth)*u+(c.depth-a.depth)*v;
      if(depth>=dist) continue;
      if(mode.cutSurface?.(x,y,depth,tile)) {
        if(depth<hiddenDepth) {masked=tile;hiddenDepth=depth;}
        continue;
      }
      dist=depth;
      best=tile;
    }
    best??=masked;
    if(!best) return;
    if(!data.cells.length) {
      const exit=scene.exits.find(e=>e.gate.key===best.key);
      if(exit) return passage(exit);
    }
    if(pos(best)===pos(data.player)) return;
    if(best.tactical!=null) return {tactical:best.tactical,name:'第 '+best.tactical+' 格'};
    if(data.cells.length) return {cell:best.cell,name:'第 '+(best.cell+1)+' 格'};
    const way=space.connections.find(c=>c.to===best.key);
    return {to:best.key,name:way?'前往'+way.name:'走到这里'};
  }
  for(const screen of [canvas,flat,cityCanvas]) {
    screen.addEventListener('click',e=>{tooltip.hidden=true;const p=hit(e);if(p)onSelect(p);},{signal});
    screen.addEventListener('pointermove',e=>{
      if(e.pointerType==='touch') return;
      const p=hit(e);
      screen.style.cursor=p?'pointer':'default';
      tooltip.hidden=!p || p.name==='走到这里';
      if(!tooltip.hidden) {
        tooltip.textContent=p.name;
        const place=tooltipPosition(e.offsetX,e.offsetY,w,h,tooltip.offsetWidth,tooltip.offsetHeight,mode.faceZones());
        tooltip.style.left=place.left+'px';
        tooltip.style.top=place.top+'px';
      }
    },{signal});
    screen.addEventListener('pointerleave',()=>{tooltip.hidden=true;},{signal});
  }
  function loadPortraits(snapshot,marks) {
    const photos=marks.filter(m=>m.role==='ally' && m.action==='guest' && !artOf(m.art)),live=new Set();
    for(const m of photos) {
      const key=JSON.stringify([snapshot.saveId,snapshot.branchId,snapshot.scene.frame?.layout,m.person,m.picture,m.name]);
      live.add(key);
      let task=portraits.get(key);
      // 已取得的人物原画可以复用，仍在途中或上次读取失败的结果必须与请求版本相符。
      if(!task || task.version!==snapshot.state.version && (task.promise || task.failed)) {
        const initial=token(m);
        task={frame:initial,version:snapshot.state.version,promise:m.picture?pictureFor(m,fetchPicture,snapshot,initial):null};
        portraits.set(key,task);
      }
      m.still=task.frame;
      if(!task.promise) continue;
      task.promise.then(frame=>{
        if(!ready || current!==snapshot || portraits.get(key)!==task) return;
        task.failed=task.frame===frame;
        task.frame=m.still=frame;task.promise=null;portraitRevision++;
        clock.invalidate();
      });
    }
    for(const key of portraits.keys()) if(!live.has(key)) portraits.delete(key);
  }
  await Promise.all([getRenderer(),getArt(false)]);
  ready=!closed;
  return {
    show(snapshot,moving=false,action) {
      if(closed) return;
      settle(clock.now(),true);
      const before=current,origin=data,ms=clock.now(),ongoing=cityWalk;
      const avatar=artOf('player');
      const changedAvatar=stage.dataset.avatar!==avatar;
      if(changedAvatar) {
        stage.dataset.avatar=avatar;
        portraitRevision++;
        faces.delete('player');
      }
      const committed=!changedAvatar && moving && before && before.saveId===snapshot.saveId && before.branchId===snapshot.branchId &&
        before.state.version+1===snapshot.state.version;
      const sequence=++loading;
      if(snapshot.statData?.where.zone==='opening') {
        // 选城页盖住整张地图，启程后才装配场景。
        releaseCityHold();clock.suspend();mode?.suspend();
        mode=last=current=data=hint=undefined;cityWalk=cityLayer=null;waitingAssets=false;
        return;
      }
      stage.toggleAttribute('data-camp',!!snapshot.scene.shelter?.beds?.length&&!snapshot.cityScene);
      current=snapshot;hint=null;cityWalk=cityLayer=null;waitingAssets=false;
      if(before?.cityScene?.district!==snapshot.cityScene?.district||
          before?.cityScene?.cityId!==snapshot.cityScene?.cityId) {
        turn=0;aim(true);
      }
      survey.hidden=!snapshot.cityScene||!!snapshot.cityScene.room||!!snapshot.s1View?.combat?.active;
      if(survey.hidden||before?.cityScene?.district!==snapshot.cityScene?.district) surveyMode(false);
      labels.replaceChildren();labelPoints=[];
      if(snapshot.cityScene) {
        data=cityActors(snapshot);
        for(const door of snapshot.cityScene.doors) {
          const b=document.createElement('button');
          b.type='button';b.textContent=door.name;b.title=door.name;
          const {districtLayout:layout}=snapshot.cityScene;
          const lot=door.lot??layout?.lots.find(l=>l.owner===door.id);
          const layer=layout?.surfaces.find(s=>s.id===lot?.door?.surface)?.layer;
          const at=lot?.door?.threshold??door.at;
          if(data.ground.obscured?.(at,layer)) {
            b.disabled=true;b.style.opacity='.4';b.style.pointerEvents='none';
          }
          b.onclick=()=>onSelect({cityOp:door.door||lot?.door?{op:'city',action:'enter',building:door.id}:
            {op:'city',action:'walk',...(lot?.workface?.[0]?.front??door.at)},name:door.name});
          labelPoints.push({b,at});labels.append(b);
        }
        labelPoints.sort((p,q)=>Number(p.b.disabled)-Number(q.b.disabled));
        loadPortraits(snapshot,data.marks);
        if(!art) for(const mark of [data.hero,...data.marks]) {
          if(!mark.still&&!drawing(frameAt(mark.action))) mark.still=token(mark);
        }
        faces.clear();tooltip.hidden=true;cue=blend=undefined;
        if(before?.cityScene?.cityId!==snapshot.cityScene.cityId) assets=null;
        if(committed && !limited()) cityWalk=cityPathMotion(before.cityScene,snapshot.cityScene,ms,action,data.ground,ongoing);
        // 装配异步完成前提供同投影简图，旧请求不能把玩家送回上一城。
        if(!assets && !snapshot.cityScene.generated) {
          waitingAssets=true;
          loadCity(snapshot.cityScene).then(value=>{
            if(sequence===loading && !closed) {assets=value;waitingAssets=false;refresh();}
          },e=>{
            if(sequence!==loading || closed) return;
            // 通用街屋同样需要贴图，待它实际绘制或降级时归还。
            waitingAssets=false;console.warn('未能装入城市挂点，沿用通用街屋',e);refresh();
          });
        }
        if(context && !city) Promise.all([import('./geometry.js'),import('./scene-assets/library.js')])
          .then(([{cityView},library])=>{
            if(closed || sequence!==loading || city) return;
            holdBatch=library.holdBatch;
            city=cityView(cityCanvas);
            refresh();
          }).catch(e=>console.warn('城市立体视图不可用',e));
        refresh();return;
      }
      releaseCityHold();
      assets=null;
      data=occupants(snapshot);
      // 转镜中途切换渲染器也沿用上一张画稿的朝向。换支或换景时不能沿用旧人物。
      if(!committed || !sameLayout(before,snapshot)) faces.clear();
      else for(const key of faces.keys()) if(key!=='player' && !data.marks.some(m=>m.id===key)) faces.delete(key);
      loadPortraits(snapshot,data.marks);
      tooltip.hidden=true;
      cue=blend=undefined;
      if(committed && !paused && !before.cityScene) {
        if(!limited()) {
          const route=routeFor(before,snapshot,ms);
          if(route) travel={...route,origin,action};
          const old=before.scene;
          if(sameLayout(before,snapshot) && before.state.ticks!==snapshot.state.ticks &&
              old.here.lit && snapshot.scene.here.lit &&
              old.weather?.sense===snapshot.scene.weather?.sense && old.here.source!=='stake' &&
              snapshot.scene.here.source!=='stake' && old.frame?.section===snapshot.scene.frame?.section &&
              old.space.deck?.id===snapshot.scene.space.deck?.id && old.here.outdoor===snapshot.scene.here.outdoor) {
            blend={from:old,at:ms};
          }
        }
        if(!travel) cue=actionCue(before,snapshot,action,ms);
        if(cue?.fallen && !limited() && before.scene.frame?.section===snapshot.scene.frame?.section) {
          const enemy=origin.marks.find(m=>m.role==='foe');
          if(enemy) data.marks.push({...enemy,departing:true});
        }
      } else aim(true);
      if(!travel) {refresh();return;}
      const end=new Promise(resolve=>{finishTrip=resolve;});
      const a=before.scene.space.name,b=current.scene.space.name;
      crossing.textContent=a===b?'正在走近':'前往'+b;
      crossing.hidden=false;
      refresh(true);
      return end;
    },
    focus(point) {hint=point;refresh();},
    step(x,z,repeat=false) {
      if(!current || travel) return;
      const {space,frame}=current.scene;
      const a=current.cityScene?.districtLayout?toAngle(turn,current.cityScene):turn*quarter,dx=Math.round(x*Math.cos(a)+z*Math.sin(a)),dz=Math.round(-x*Math.sin(a)+z*Math.cos(a));
      if(current.cityScene) {
        // 按住方向键不能让系统连发抢在动画前面提交整段路。新按键仍可转向。
        if(repeat && cityWalk) return;
        const {x,y,z}=current.cityScene.at;
        // 原样传回上一踏面的高度和小数坐标。寻路按进深判级，三跑折梯在转台自动换向。
        return {cityOp:{op:'city',action:'walk',x:x+dx,y,z:z+dz},name:'步行'};
      }
      if(space.transit?.kind==='ladder' && z) {
        const path=space.links[0].path,index=space.transit.progress;
        const p=path[index+(path[0].y<path.at(-1).y?-z:z)];
        return p && space.adjacent.find(q=>q.key===pos(p));
      }
      const target=space.adjacent.find(p=>Math.sign(p.x-space.foot.x)===dx && Math.sign(p.z-space.foot.z)===dz);
      if(target) return target;
      const edge=frame?.edges.find(e=>e.step && !e.locked && e.open && e.across &&
        e.across.x-e.seam.x===dx && e.across.z-e.seam.z===dz);
      if(edge) return {key:edge.step.to,exit:edge.id,action:edge.step};
    },
  };
}

function cityActors(snapshot) {
  const {cityScene:c,statData:s}=snapshot;
  const engagement=combatCast(snapshot,c.at),active=!!engagement;
  // 角色组为战斗图标预留 35 mm。v4 的行走精灵落在真实踏面。
  const grounded=(c.districtLayout||c.room?0:.015)-.035;
  const roster=new Map();
  for(const p of [...s.present,...c.residents,...s.party]) roster.set(p.id,{...roster.get(p.id),...p});
  const marks=[];
  const ground=cityGround(c);
  // 避开同层家具、隔墙与门洞。梯级上沿已知踏步站开，不把全队叠到旅人脚下。
  const beside=()=>{
    const {x,y,z}=c.at,room=c.room;
    const free=q=>!marks.some(p=>Math.abs(p.y-q.y)<1&&Math.hypot(p.x-q.x,p.z-q.z)<1);
    if(ground.layout) {
      for(let r=1;r<=5;r++) for(let i=0;i<8*r;i++) {
        const a=i*Math.PI/(4*r),q={x:x+Math.round(r*Math.sin(a)),z:z+Math.round(r*Math.cos(a)),y};
        const support=ground.walk(q,ground.layer);
        if(!support||!free(q)||ground.layout.lots.some(l=>Math.abs(l.base.y-y)<1&&inRing(q,l.footprint))) continue;
        return {...q,y:support.y};
      }
      return c.at;
    }
    if(!ground.slabs.some(s=>s.y===y)) {
      const distance=p=>Math.hypot(p.x-x,p.y-y,p.z-z);
      const step=ground.treads.flatMap(t=>[t.a,t.b]).filter(p=>distance(p)>=1&&free(p))
        .sort((p,q)=>distance(p)-distance(q))[0];
      if(step) return step;
    }
    const solids=room?[]:[...c.doors,...c.infill??[]].map(d=>d.solid).filter(Boolean);
    const slab=ground.slabs.find(t=>t.y===y)??ground.slabs[0];
    const h=slab?.y??y;
    for(let r=1;r<=6;r++) for(let dz=-r;dz<=r;dz++) for(let dx=-r;dx<=r;dx++) {
      if(Math.max(Math.abs(dx),Math.abs(dz))!==r) continue;
      const a=x+dx,b=z+dz;
      if(!ground.slabs.some(t=>t.y===h&&a>t.x0&&a<t.x1&&b>t.z0&&b<t.z1)) continue;
      if(room?.solids.some(t=>t.y===h&&Math.abs(t.x-a)<t.halfX+.3&&Math.abs(t.z-b)<t.halfZ+.3)) continue;
      if(room?.slots.some(({at})=>at.y===h&&Math.hypot(at.x-a,at.z-b)<1)) continue;
      if(room?.stairs.some(t=>t.path.some(p=>Math.hypot(p.x-a,p.z-b)<1))) continue;
      if(room?.partitions?.some(w=>w.y===h&&Math.abs((w.axis==='x'?b:a)-w.at)<1.2&&
        w.openings.some(o=>Math.abs((w.axis==='x'?a:b)-o.center)<o.width/2+.25))) continue;
      if(solids.some(t=>Math.abs(t.x-a)<t.width/2+.3&&Math.abs(t.z-b)<t.depth/2+.3)) continue;
      const point={x:a,y:h,z:b};
      if(ground.plan&&!ground.walk(point)) continue;
      if(free(point)) return point;
    }
    return c.at;
  };
  for(const p of roster.values()) {
    const actor=snapshot.scene.actors?.find(a=>a.person===p.id);
    const sprite=castArt(snapshot,p,actor);
    const at=engagement?.friend(p.id)??p.at??beside();
    marks.push({...at,id:p.id,person:p.id,role:sprite.art?'person':'ally',name:p.name,...sprite,
      direction:face(at,c.at),lift:grounded,guard:!!active});
  }
  if(engagement) marks.push(...engagement.enemies);
  return {player:c.at,ground,hero:{id:'player',name:s.pc.name||'旅人',role:'player',action:'player',lift:grounded,guard:!!active},
    marks,cells:engagement?.cells??[]};
}

// 只收现场下发的承载面。两种视图共用这些面，框景、家具和灯光不会参与地面求交。
function cityGround(c) {
  if(!c.room&&c.districtLayout) return districtGround(c);
  const {room,at}=c;
  const floor=room?c.floor:Math.min(0,Math.floor(c.floor));
  // 廊台之间由吊笼连接，隔着楼板不能步行到另一个停靠层。
  const gallery=!room && c.galleries?.find(g=>g.y===at.y && Math.abs(at.x)<=g.width/2 && Math.abs(at.z)<=g.depth/2);
  const {width,depth}=gallery||c;
  const slabs=room?room.surfaces.filter(s=>s.floor===floor):
    [{y:gallery?.y??0,x0:-width/2,x1:width/2,z0:-depth/2,z1:depth/2}];
  const treads=[];
  function flight({path,width=2,folded,kind},lanes=false) {
    for(let i=1;i<path.length;i++) {
      const a=path[i-1],b=path[i],dx=b.x-a.x,dz=b.z-a.z;
      const length=Math.hypot(dx,dz);
      if(!length) continue;
      // 街阶横向按米分道。跨区道只取中心线，折梯每一跑各占 1.8 米。
      treads.push({a,b,length,ux:dx/length,uz:dz/length,width:folded?1.8:width,
        side:lanes?(dx?'z':'x'):null,ramp:kind==='ramp'});
    }
  }
  if(room) {
    for(const s of room.stairs) if(s.from===floor||s.to===floor) flight(s);
  } else if(!gallery) {
    for(const s of c.streetSteps??[]) flight(s,true);
    for(const r of c.roads) if(r.kind==='stairs'||r.kind==='ramp') flight(r);
  }
  function pick(origin,dir) {
    let nearest=Infinity,point;
    for(const {a,b,length,ux,uz,width,side,ramp} of treads) {
      // 沿该段建立局部纵轴，在斜坡或水平踏面上解射线参数。踏鼻的立面也归本级。
      const ox=origin.x-a.x,oz=origin.z-a.z;
      const start=ox*ux+oz*uz,speed=dir.x*ux+dir.z*uz;
      const grade=ramp?(b.y-a.y)/length:0;
      const t=((ramp?a.y:b.y)+grade*start-origin.y)/(dir.y-grade*speed);
      const along=start+t*speed;
      const across=d=>(ox+dir.x*d)*uz-(oz+dir.z*d)*ux;
      let hit=Infinity;
      if(t>=0 && t<nearest && along>=-1e-6 && along<=length+1e-6 && Math.abs(across(t))<=width/2) hit=t;
      if(!ramp && a.y!==b.y && speed) {
        const front=-start/speed,y=origin.y+dir.y*front;
        if(front>=0 && front<hit && front<nearest && y>=Math.min(a.y,b.y) && y<=Math.max(a.y,b.y) &&
            Math.abs(across(front))<=width/2) hit=front;
      }
      if(hit===Infinity) continue;
      nearest=hit;
      point=(ramp||a.y===b.y)&&along<length/2?a:b;
      if(side) {
        const lane=Math.round(origin[side]+dir[side]*hit);
        point={...point,[side]:Math.max(Math.ceil(a[side]-width/2),Math.min(Math.floor(a[side]+width/2),lane))};
      }
    }
    // 下行石阶替代街面，不能再让同一位置的零高平面挡住它。室内按实际楼板开口透选下层梯级。
    if(point&&!room) return point;
    for(const slab of slabs) {
      const {x0,x1,y,z0,z1}=slab,t=(y-origin.y)/dir.y;
      if(!(t>=0 && t<nearest)) continue;
      const x=origin.x+t*dir.x,z=origin.z+t*dir.z;
      if(x<x0 || x>x1 || z<z0 || z>z1) continue;
      if(room&&!room.planV4.slabs.some(s=>s.floor===floor&&inRing({x,z},s.outline)&&!s.holes.some(r=>inRing({x,z},r)))) continue;
      if(room?.stairs.some(({path})=>{
        const a=path[0],b=path.at(-1);
        return a.y===y && a.y>b.y && Math.abs(x-a.x)<=1 && z<=a.z && z>=b.z;
      })) continue;
      point={x:Math.round(x),y,z:Math.round(z)};
      nearest=t;
    }
    return point;
  }
  const top=Math.max(...slabs.map(s=>s.y),...treads.map(t=>t.b.y))+1;
  function roomSupport(p) {
    const level=roomFloorAt(room,p.y);
    const slab=room.planV4.slabs.find(s=>s.floor===level&&inRing(p,s.outline)&&!s.holes.some(h=>inRing(p,h)));
    if(slab&&Math.abs(slab.y-p.y)<.01) return {surface:slab.id,y:slab.y,layer:level,elevated:level>0};
    for(const {a,b,length,ux,uz,width} of treads) {
      const x=p.x-a.x,z=p.z-a.z,along=x*ux+z*uz;
      if(along<-.001||along>length+.001||Math.abs(x*uz-z*ux)>width/2) continue;
      if(p.y<Math.min(a.y,b.y)-.01||p.y>Math.max(a.y,b.y)+.01) continue;
      return {surface:'step',y:p.y,layer:level,elevated:true};
    }
    return null;
  }
  return {pick,slabs,treads,gallery,top,plan:room?.planV4,
    ...(room?{walk:roomSupport,layer:floor}:{})};
}

// S4 已验算每一段高程和转角。按路长而非节点数量取得帧位置，吊笼与楼梯不会跨层跳帧。
function cityPathMotion(previous,next,ms,action,ground,ongoing) {
  if(previous?.cityId!==next.cityId || previous.building!==next.building ||
     !['walk','stairs','stop','go'].includes(action?.op?.action)) return;
  const path=next.path;
  const crossing=previous.district!==next.district;
  let length=0;
  const legs=[];
  function append(a,b,direction) {
    const size=Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);
    if(!size) return;
    legs.push({a,b,size,direction,start:length});length+=size;
  }
  // 连续输入的第二次回执可能在上一步落地前到达，保留余下的梯级，避免从逻辑终点起跳。
  const tail=ongoing?.sample(ms);
  if(tail) {
    const local=p=>crossing?{x:p.x+previous.center.x-next.center.x,y:p.y+previous.center.y-next.center.y,
      z:p.z+previous.center.z-next.center.z}:p;
    let a=local(tail.at);
    for(const leg of ongoing.legs.slice(tail.index)) {
      const b=local(leg.b);
      append(a,b,leg.direction);a=b;
    }
  }
  for(let i=1;i<path.length;i++) {
    const a=path[i-1],b=path[i],direction=face(a,b);
    // 同一踏面往返都在同一道踏鼻处升降。斜坡与吊笼仍沿原始三维线段插值。
    if(a.y!==b.y && (a.x!==b.x || a.z!==b.z)) {
      const matches=(p,q,side)=>Math.abs(p.y-q.y)<1e-5 && (side==='x'||Math.abs(p.x-q.x)<1e-5) &&
        (side==='z'||Math.abs(p.z-q.z)<1e-5);
      const step=ground.treads.find(t=>!t.ramp && (
        matches(a,t.a,t.side)&&matches(b,t.b,t.side) || matches(a,t.b,t.side)&&matches(b,t.a,t.side)));
      if(step) {
        const corner=matches(a,step.a,step.side)?{...a,y:b.y}:{...b,y:a.y};
        append(a,corner,direction);append(corner,b,direction);continue;
      }
    }
    append(a,b,direction);
  }
  if(!length) return;
  const duration=Math.min(2350,Math.max(185,length*110));
  const from=crossing?previous:tail?.from;
  return {legs,sample(now){
    const t=clamp((now-ms)/duration);
    if(t===1) return;
    const distance=length*t;
    const index=legs.findIndex(p=>p.start+p.size>=distance),leg=legs[index];
    const fraction=clamp((distance-leg.start)/leg.size);
    const vertical=leg.a.x===leg.b.x&&leg.a.z===leg.b.z;
    return {index,from,distance,direction:leg.direction,at:mix(leg.a,leg.b,vertical?smooth(fraction):fraction)};
  }};
}

function citySketch(canvas) {
  const pen=canvas.getContext('2d');
  let scale,angle,w,h,center,ground,targets=[];
  function project(p) {
    const dx=p.x-center.x,dz=p.z-center.z;
    return {x:w/2+scale*(dx*Math.cos(angle)-dz*Math.sin(angle)),
      y:h/2+scale*(dx*Math.sin(angle)+dz*Math.cos(angle)),depth:0};
  }
  function draw(snapshot,data,frame) {
    const c=snapshot.cityScene;
    ground=data.ground;
    w=frame.w;h=frame.h;angle=c.districtLayout?frame.angle:frame.turn*quarter;center=frame.wide?{x:0,y:c.at.y,z:0}:frame.player;
    if(canvas.width!==w || canvas.height!==h) {canvas.width=w;canvas.height=h;}
    pen.fillStyle='#100e0c';pen.fillRect(0,0,w,h);
    scale=Math.min(w,h)*(1+frame.lens)/(c.room?(c.room.door.z===2?9:20):29);
    if(frame.wide) scale=.85*(frame.turn%2?Math.min(w/c.depth,h/c.width):Math.min(w/c.width,h/c.depth));
    if(frame.wide&&ground.layout) {
      const pts=ground.slabs.flatMap(s=>s.outline);
      const xs=pts.map(p=>p.x),zs=pts.map(p=>p.z);
      center={x:(Math.min(...xs)+Math.max(...xs))/2,y:c.at.y,z:(Math.min(...zs)+Math.max(...zs))/2};
      scale=1;
      const projected=pts.map(project);
      scale=.44*Math.min(w/Math.max(1,...projected.map(p=>Math.abs(p.x-w/2))),
        h/Math.max(1,...projected.map(p=>Math.abs(p.y-h/2))));
    }
    function polygon(s,color,active) {
      pen.save();pen.globalAlpha=active?1:.4;
      pen.beginPath();
      for(const ring of [s.outline,...s.holes??[]]) {
        ring.map(project).forEach(({x,y},i)=>i?pen.lineTo(x,y):pen.moveTo(x,y));
        pen.closePath();
      }
      pen.fillStyle=color;pen.fill('evenodd');pen.strokeStyle='#7d7262';pen.stroke();pen.restore();
    }
    function base(x,z,width,depth,color,yaw=0) {
      const p=project({x,z});
      pen.save();pen.translate(p.x,p.y);pen.rotate(angle-yaw);pen.fillStyle=color;
      pen.fillRect(-width*scale/2,-depth*scale/2,width*scale,depth*scale);
      pen.restore();
    }
    if(ground.layout) {
      const layers=[...ground.slabs].sort((a,b)=>Number(a.layer===ground.layer)-Number(b.layer===ground.layer)||a.layer-b.layer);
      for(const f of layers) polygon(f,'hsl('+(34+(f.layer%5-2)*9)+' 15% '+(20+(f.layer%5)*5)+'%)',f.layer===ground.layer);
      for(const l of ground.layout.lots) polygon({outline:l.footprint},l.door?'#8a6a48':'#443b32',
        l.door?layers.some(s=>s.id===l.door.surface&&s.layer===ground.layer):Math.abs(l.base.y-c.at.y)<1);
    } else if(c.room) {
      for(const slab of c.room.planV4.slabs) polygon(slab,slab.floor?'#4c443a':'#373029',slab.floor===c.floor);
      for(const t of c.room.solids) if(roomFloorAt(c.room,t.y)===c.floor) base(t.x,t.z,t.halfX*2,t.halfZ*2,'#675844');
    } else if(ground.gallery) base(0,0,ground.gallery.width,ground.gallery.depth,'#453d34');
    else {
      base(0,0,c.width,c.depth,'#2e2822');
      if(c.neck) for(const sign of [-1,1]) {
        const d=c.depth/2-c.neck.halfWidth;
        base(0,sign*(c.neck.halfWidth+d/2),c.neck.halfLength*2,d,'#161310');
      }
      for(const {solid:b} of c.infill??[]) if(b) base(b.x,b.z,b.width,b.depth,'#3f372f');
      for(const {solid:b} of c.doors) if(b) base(b.x,b.z,b.width,b.depth,'#6d5840');
    }
    for(const {a,b,length,ux,uz,width,ramp,layer,from,to} of ground.treads) {
      pen.globalAlpha=layer==null||layer===ground.layer||from===ground.layer||to===ground.layer?1:.4;
      const yaw=Math.atan2(ux,uz);
      base((a.x+b.x)/2,(a.z+b.z)/2,width,length,b.y<0?'#504842':'#80705d',yaw);
      if(!ramp && a.y!==b.y) base(a.x,a.z,width,Math.min(length/3,1.4/scale),'#efcb92',yaw);
    }
    pen.globalAlpha=1;
    targets=data.cells.length?data.cells.map(point=>({point,tactical:point.tactical,name:String(point.tactical)})):
      cityTargets(c).filter(t=>{
        if(ground.layout) return !ground.obscured(t.point,t.layer);
        return c.room||t.cityOp.action!=='stairs'||c.at.y===3*c.floor;
      });
    for(const p of data.marks) if(ground.layout?!ground.obscured(p):p.y===c.at.y||c.room&&roomFloorAt(c.room,p.y)===c.floor)
      targets.push({point:p,citizen:p.id,tactical:p.tactical,name:p.name,mark:p});
    targets.push({point:frame.player,citizen:'player',name:data.hero.name,mark:data.hero});
    pen.font='13px "PingFang SC","Microsoft YaHei",sans-serif';pen.textAlign='center';
    for(const t of targets) {
      const {x,y}=project(t.point);
      pen.fillStyle=t.citizen==='player'?'#fff8ea':t.citizen?'#f0c9a4':'#e2b877';
      pen.beginPath();pen.arc(x,y,t.citizen?6:4,0,2*Math.PI);pen.fill();
      let labelY=y-12;
      if(!frame.wide && t.mark && artOf(t.mark.action)) {
        const {cel}=sampleActor(t.mark.action,{id:t.citizen,yaw:t.mark.direction??0,azimuth:angle,
          lit:t.citizen==='player'&&snapshot.statData?.pack?.lamp?.lit,reduced:true});
        const tile=drawing(cel);
        if(tile) {
          const h=Math.min(72,Math.max(32,Math.round(cel.height*scale))),w=Math.round(h*cel.w/cel.h);
          pen.imageSmoothingEnabled=false;
          pen.drawImage(tile,Math.round(x-w*cel.foot),Math.round(y-h*cel.base),w,h);
          labelY-=h*.7;
        }
      }
      if(!t.citizen||t.citizen==='player') {pen.strokeStyle='#100e0c';pen.lineWidth=3;pen.strokeText(t.name,x,labelY);pen.fillText(t.name,x,labelY);}
    }
  }
  function pick(x,y) {
    const near=targets.findLast(t=>{
      const p=project(t.point),marker=t.cityOp?.action==='stairs'||t.cityOp?.action==='go';
      return Math.hypot(p.x-x,p.y-y)<(marker?7:14);
    });
    if(near) return near;
    const dx=(x-w/2)/scale,dz=(y-h/2)/scale;
    const origin={x:center.x+dx*Math.cos(angle)+dz*Math.sin(angle),y:ground.top,z:center.z-dx*Math.sin(angle)+dz*Math.cos(angle)};
    const at=ground.pick(origin,{x:0,y:-1,z:0})??(!ground.layout&&!ground.plan&&{x:Math.round(origin.x),y:center.y,z:Math.round(origin.z)});
    if(!at) return;
    return {name:'走到这里',cityOp:{op:'city',action:'walk',...at}};
  }
  return {draw,project,pick,faceZones:()=>[],suspend(){targets=[];ground=null;}};
}
