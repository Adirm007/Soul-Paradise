import { clips } from './atlas.js';

// 所有展示模式共用这一条时间轴。逻辑段钟和存档从不引用这里的毫秒值。
const clocks=new WeakMap();
const cap=n=>Math.max(0,Math.min(1,n));
const smooth=n=>n*n*(3-2*n);
export const pos=p=>[p.x,p.y,p.z].join(',');
// 两个渲染入口都从实际帧的着地点和屏幕高度留出头肩范围。只传已经在画的人物。
export function faceBox({x,y},cel,h) {
  const half=Math.max(7,Math.min(h*cel.w/cel.h*.36,h*.257));
  return {left:x-half,right:x+half,top:y-h*(cel.base-.034),bottom:y-h*cel.base*.32};
}
const zero={x:0,y:0,z:0};
const snap=n=>Math.round(n*1e5)/1e5;
export const yaw={north:Math.PI,south:0,west:-Math.PI/2,east:Math.PI/2};
export const mix=(a,b,t)=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t,z:a.z+(b.z-a.z)*t});
export function inWorld(scene,p=scene.space.foot) {
  const o=scene.frame?.origin??zero;
  return {x:snap(o.x+p.x),y:snap(o.y+p.y),z:snap(o.z+p.z)};
}
export function localTo(scene,p) {
  const o=scene.frame?.origin??zero;
  return {x:snap(p.x-o.x),y:snap(p.y-o.y),z:snap(p.z-o.z)};
}
export function sameLayout(a,b) {
  if(!a || !b || a.saveId!==b.saveId || a.branchId!==b.branchId) return false;
  const first=a.scene.frame,last=b.scene.frame;
  return first && last?first.area===last.area && first.scene===last.scene && first.layout===last.layout:
    a.scene.here.id===b.scene.here.id;
}

function bearings(snapshot) {
  const points=new Map();
  for(const link of snapshot.scene.space.links??[]) {
    if(link.closed || !link.structure) continue;
    const rungs=link.structure.steps;
    const treads=link.structure.surfaces.filter(s=>s.part==='tread');
    for(const [i,step] of rungs.entries()) {
      const key=pos(inWorld(snapshot.scene,step.p));
      const rung=link.access==='ladder' && (step.section==='grasp'||step.section==='climb');
      const tread=treads.find(p=>pos(step.p)===pos(p));
      points.set(key,{step,rung,index:i,tread,link});
    }
  }
  return points;
}

// 只使用服务端已落账的路迹。过独立门址在门槛收步，不能插值穿过门后的另一套尺度。
export function routeFor(before,after,now) {
  const turn=after.steps?.at(-1);
  if(!turn || turn.version!==undefined && turn.version!==after.state.version) return;
  const through=sameLayout(before,after);
  if(!through && !turn.crossing && before.scene.here.id!==after.scene.here.id) return;
  const first=before.scene,last=after.scene;
  const start=first.frame?.section,finish=last.frame?.section;
  const path=turn.scenePath??turn.path?.map(p=>({...inWorld(first,p),section:start}));
  if(!path?.length) return;
  const points=bearings(before);
  if(through) for(const [k,v] of bearings(after)) if(!points.has(k)) points.set(k,v);
  const segments=[];
  let a={...inWorld(first),section:start},duration=0,distance=0;
  for(const b of path) {
    if(b.section!==start && !(through && b.section===finish)) return;
    const span=Math.hypot(b.x-a.x,b.z-a.z),dy=b.y-a.y;
    if(!span && !dy) { a=b;continue; }
    const from=points.get(pos(a)),to=points.get(pos(b));
    const grip=from?.rung?from:to?.rung?to:null;
    const direction=grip?yaw[grip.step.face]:span?Math.atan2(b.x-a.x,b.z-a.z):undefined;
    const motion=grip?from?.rung?to?.rung?'climb':'dismount':'mount':dy>0?'up':dy<0?'down':'walk';
    const extent=grip?1:Math.max(.55,Math.hypot(span,dy*.36));
    const length=grip?clips[motion].loop?265:clips[motion].duration:extent*(dy?225:182);
    const high=dy>0?to:from;
    // 用真实踏面半宽求踢面位置。平台比踏步长，末级到平台的高差应在平台边缘跨过。
    const tread=high?.tread;
    const lip=tread?(a.x!==b.x?tread.width:tread.depth)*.5:Math.max(.14,span-.14);
    segments.push({a,b,from,to,dy,direction,motion,distance,extent,length,time:duration,span,lip});
    duration+=length;distance+=extent;a=b;
  }
  if(!segments.length || through && pos(a)!==pos(inWorld(last))) return;
  const limit=through && start!==finish?4200:1450;
  return {before,after,segments,through,start,finish,now,duration,total:Math.min(duration,limit)};
}

export function walkAt(track,now) {
  if(!track || now>=track.now+track.total) return;
  const {duration,total,segments,through,start,finish}=track;
  const t=cap((now-track.now)/total);
  // 起步和收步各缓动一小段。匀速通过中间格，避免逐格急停导致相机晃动。
  const ramp=Math.min(130/total,.25);
  const u=t<ramp?t*t/(2*ramp):t>1-ramp?1-ramp-(1-t)**2/(2*ramp):t-ramp/2;
  const time=u/(1-ramp)*duration;
  const s=segments.find(p=>time<p.time+p.length)??segments.at(-1);
  const f=cap((time-s.time)/s.length),foot=mix(s.a,s.b,f);
  if(s.span && s.dy && (s.motion==='up'||s.motion==='down') && (s.from||s.to)) {
    const along=(s.dy>0?f:1-f)*s.span;
    const rise=Math.min(.24,s.span*.42);
    const ahead=Math.max(0,s.span-s.lip-rise);
    foot.y=Math.min(s.a.y,s.b.y)+Math.abs(s.dy)*smooth(cap((along-ahead)/rise));
  }
  // 与 scene-space 的五位坐标精度同步，避免平台边界和反向路径的同格键因浮点尾差拆开。
  foot.x=snap(foot.x);foot.y=snap(foot.y);foot.z=snap(foot.z);
  // 同一街区的两层也可能共用段号。按脚下实面判断出门、过廊和入门，
  // 平廊即使没有独立梯级结构，也不能沿用出发屋的照明和地面标记。
  const onFloor=scene=>{
    const d=scene.space.deck;
    if(!d) return false;
    const p=localTo(scene,foot);
    return Math.abs(p.x-d.x)<=(d.halfWidth??4)+.5 && Math.abs(p.z-d.z)<=(d.halfDepth??3)+.5 &&
      Math.abs(p.y-d.y)<=.01;
  };
  const changingFloor=through && start===finish && track.before.scene.space.deck?.id!==track.after.scene.space.deck?.id;
  const reached=changingFloor && onFloor(track.after.scene);
  const destination=reached || through && start!==finish && (s.a.section===finish || s.b.section===finish && f>=.5);
  const section=destination?track.after.scene:track.before.scene;
  const distance=s.motion==='climb'?s.from.index+(s.to.index-s.from.index)*f:s.distance+s.extent*f;
  const local=localTo(section,foot);
  const passage=changingFloor?!reached && !onFloor(track.before.scene):!section.space.deck || !!(s.from||s.to) && !onFloor(section);
  return {destination,foot,local,distance,progress:f,fraction:t,passage,direction:s.direction,
    motion:s.motion,index:s.time,from:s.a,to:s.b};
}

function react(before,after,action) {
  if(!before || !sameLayout(before,after)) return {};
  const type=action?.type;
  const a=before.scene.trouble?.foe,b=after.scene.trouble?.foe;
  const hit=before.state.hp>after.state.hp;
  const strike=a && b && a.hp>b.hp;
  const move=action?.move;
  const fallen=strike && b.phase==='won' && after.scene.here.lit;
  const player=after.state.hp===0?'fall':
    type==='plant' || after.steps?.at(-1)?.plant?'plant':
    type==='lamp' && after.state.on?'hold':
    type==='fight'?(move==='pulse'?'cast':move==='guard'?'guard':undefined):
    type==='ability'||type==='choose' && a?.phase==='active' && strike?'cast':
    strike?'melee':hit?'hit':
    type && !['go','walk','rest','wait'].includes(type)?'interact':undefined;
  const foe=fallen?'fall':strike?'hit':a && b && a.beat!==b.beat?'melee':undefined;
  return {player,foe,fallen,hit:hit && player!=='hit' && player!=='fall'};
}

export function actionCue(before,after,action,at,walked=false) {
  const cue=react(before,after,action);
  if(walked && !cue.player && sameLayout(before,after)) cue.player='stop';
  if(!cue.player && !cue.foe && !cue.hit) return;
  const wait=cue.player && ['melee','cast'].includes(cue.player)?clips[cue.player].duration*.48:0;
  const recoil=wait+155;
  return {...cue,at,wait,recoil,duration:Math.max(clips[cue.player]?.duration??0,
    cue.foe?wait+clips[cue.foe].duration:0,cue.hit?recoil+clips.hit.duration:0)};
}

// G 的四向像素稿在简图和立体场景使用同一个采样协议，移动距离与时间独立。
export function poseFor(unit,frame) {
  const {ms,angle,data,snapshot,reduced,walking,cue}=frame;
  const hero=unit.role==='player',enemy=unit.role==='foe';
  const climbing=hero && snapshot.scene.space.transit?.climbing;
  const action=hero?'player':unit.action;
  let motion=hero && snapshot.state.hp===0?'fall':climbing?'climb':data.cells.length && (hero||enemy)?'guard':'idle';
  let progress=motion==='fall'?1:undefined;
  let distance=climbing?snapshot.scene.space.transit.progress:undefined;
  if(hero && walking) {
    ({motion,distance,progress}=walking);
  } else if(cue && (hero || enemy) && !climbing) {
    let name=hero?cue.player:cue.foe;
    let age=ms-cue.at-(hero?0:cue.wait);
    if(hero && cue.hit && age>=cue.recoil) {age-=cue.recoil;name='hit';}
    const clip=clips[name];
    if(clip && age>=0 && (age<clip.duration || name==='fall' || reduced)) {
      motion=name;progress=reduced?1:cap(age/clip.duration);distance=undefined;
    }
  }
  const lit=hero?!!snapshot.state.on:!!unit.lit;
  const yaw=hero?walking?.direction??data.direction:unit.direction;
  return {action,options:{id:unit.id,yaw,azimuth:angle,previous:frame.faces?.get(unit.id),
    ms,reduced,distance,progress,motion,lit,still:unit.still}};
}

// 调试入口只看本页实例。未显式采样时不积累逐帧记录，统计中不含任何存档正文。
export function renderReport(node) {return clocks.get(node)?.report();}
export function beginTiming(node) {return clocks.get(node)?.begin();}
export function endTiming(node) {return clocks.get(node)?.end();}

export function createRenderClock(node,paint) {
  let ticket,closed=false,paused=true,dirty=false,painting=false;
  let ms=0,last,lastCallback,deadline=0,fps=0,frames=0,wanted=0,latest={},sample,previous;
  let level=0,weight=0,count=0,elapsed=0,healthy=0,preset;
  const report=()=>({frames,ms,paused,active:!paused && !closed,
    intervalMs:sample?.intervalMs,walkingMs:sample?.walkingMs,
    loops:Number(ticket!==undefined || painting),level,fps,...latest});
  clocks.set(node,{
    report,
    begin() {
      previous=undefined;
      sample={source:'requestAnimationFrame',presented:false,start:performance.now(),samples:[],suspensions:0,
        intervalMs:0,walkingMs:0};
      return report();
    },
    end() {
      if(!sample) return;
      const result={...sample,end:performance.now(),final:report()};
      sample=previous=undefined;
      return result;
    },
  });
  function request() {
    if(ticket===undefined && !paused && !closed && !painting && (dirty||fps))
      ticket=requestAnimationFrame(pulse);
  }
  // 切档先清除旧预算。减少动态时不会有后续 rAF 可以纠正错误的第一帧。
  function profile(quality,reduced) {
    const key=quality+'/'+reduced;
    if(preset===key) return;
    preset=key;lastCallback=undefined;
    weight=count=healthy=elapsed=level=0;
  }
  function adjust(delta,spent,quality) {
    if(!delta || delta>500 || wanted<30 || quality==='flat') return;
    const budget=quality==='compact'?40:20;
    count++;elapsed+=delta;
    if(delta>budget || spent>budget) weight++;
    if(elapsed<2200) return;
    if(weight/count>.18) {
      if(level<4) {level++;dirty=true;}
      healthy=0;
    } else if(weight/count<.035) {
      healthy+=elapsed;
      if(healthy>=11000 && level>0) {level--;dirty=true;healthy=0;}
    } else healthy=0;
    weight=count=elapsed=0;
  }
  function pulse(timestamp,immediate=false) {
    ticket=undefined;
    if(paused || closed) return;
    // 浏览器同批回调使用同一时间戳，可能早于刚完成的同步提交。展示时钟必须单调。
    const time=Math.max(timestamp,last??0);
    if(!dirty && time+1.25<deadline) return request();
    const delta=last===undefined?0:Math.max(0,time-last);
    // 切后台时清空 last。长时间静止的减少动态档也不补帧。
    if(last!==undefined && fps) ms+=delta;
    last=time;
    const urgent=dirty;
    dirty=false;
    const begin=performance.now();
    painting=true;
    let state;
    try { state=paint(ms,level,urgent); }
    finally {painting=false;}
    const spent=performance.now()-begin;
    if(closed || paused) return;
    if(state) {
      frames++;
      latest=state;
      if(!immediate) {
        if(lastCallback!==undefined) adjust(time-lastCallback,spent,state.quality);
        lastCallback=time;
      }
      wanted=state.fps??0;
      if(sample && sample.samples.length<60000) {
        // 异步贴图引发的重绘也可能是 rAF。同步刷新单列，不用它截掉前后回调之间的长帧。
        const elapsed=!immediate && previous?Math.max(0,begin-previous.at):0;
        const moving=state.moving && previous?.moving?elapsed:0;
        sample.intervalMs+=elapsed;sample.walkingMs+=moving;
        if(!immediate) previous={at:begin,moving:state.moving};
        else if(previous && !state.moving) previous.moving=false;
        sample.samples.push([begin,spent,Number(!!state.moving),level,state.calls??0,state.triangles??0,
          state.textures??0,state.geometries??0,state.targets??0,Number(immediate),elapsed,moving,
          state.particles??0,state.holds??0,state.objects??0,state.sheets??0]);
      }
    } else wanted=0;
    if(wanted) {
      const period=1000/wanted;
      // 30 Hz 在高刷新面板上按绝对截止时间抽样，不能不断用本帧时间重置相位。
      // 同步刷新只交付本次更改，不能顶掉即将到来的动画回调。仅切频、恢复和长停顿重置相位。
      if(fps!==wanted || time-deadline>period) deadline=time+period;
      else if(!immediate && time+1.25>=deadline) deadline+=period;
    }
    fps=wanted;
    request();
  }
  function invalidate() {dirty=true;request();}
  function flush() {
    dirty=true;
    if(closed || paused || painting) return;
    if(ticket!==undefined) cancelAnimationFrame(ticket);
    pulse(performance.now(),true);
  }
  function suspend() {
    if(paused) return;
    if(sample) sample.suspensions++;
    paused=true;last=lastCallback=previous=undefined;
    if(ticket!==undefined) cancelAnimationFrame(ticket);
    ticket=undefined;
    fps=wanted=0;
  }
  function resume() {
    if(closed) return;
    paused=false;invalidate();
  }
  // 命令回执可能在低频待机的两帧之间到达，路线从收件时起算，不能预先走掉上一帧的间隔。
  function now() {
    return paused || !fps || last===undefined?ms:ms+Math.max(0,performance.now()-last);
  }
  return {
    now,invalidate,flush,suspend,resume,profile,
    dispose() {suspend();closed=true;sample=previous=undefined;clocks.delete(node);},
  };
}
