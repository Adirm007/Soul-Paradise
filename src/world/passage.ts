import type { Link, Point, Side } from './space.ts';

// 场景尺寸用格，逻辑 y 仍是一层十单位。所有梯型从较低的门槛构造一次，反向走只倒序。
export type Access='stairs'|'straight'|'ladder';
export const lift=.36;
export const scaleY=(space:{generatorVersion?:number})=>space.generatorVersion===4?1:lift;
export type Curve={width:number;clearance:number;back:Side;label:string;over?:'water'|'gap'|'track';
  sections:{nx:number;nz:number;width:number}[]};
// 横断面由实走中线派生，前进与后退共用同一脚线。
export function crossSections(path:Point[],width:number){
  return path.map((p,i)=>{
    const a=path[i-1]??p,b=path[i+1]??p,dx=b.x-a.x,dz=b.z-a.z,r=Math.hypot(dx,dz);
    return {nx:round(-dz/r),nz:round(dx/r),width:round(width*(1+.055*Math.sin(Math.PI*i/(path.length-1))))};
  });
}
export const spanName={stairs:'折返楼梯',straight:'直跑楼梯',ladder:'直爬梯'} as const;
export const climbing=(way:string)=>way==='up'?'攀上':'爬下';
export const vertical=(way:string)=>way==='up'||way==='down';
export const axis:Record<Side,[number,number]>={north:[0,-1],south:[0,1],west:[-1,0],east:[1,0]};
export type Barrier=Point & {
  // y 指底面的逻辑高度，宽、深、高为实体尺寸。由场景部件登记，不接受模型直接填数。
  width:number;depth:number;height:number;
  kind:'slab'|'beam'|'eave'|'lantern'|'rail'|'swing'|'furniture'|'wall'|'monument'|'cliff';
  deck?:string;side?:Side;
};
// 遮雨面是按真实标高登记的截雨平面。透明屋顶、镜头让视和实心碰撞分开处理。
export type Cover=Point & {
  width:number;depth:number;kind:'roof'|'eave'|'bridge'|'floor'|'canopy';
};
type Surface=Point & {width:number;depth:number;thickness:number;part:'landing'|'tread'|'rung'|'base'|'hatch'|'back'|'frame'|'beam';section:string};
type Rail={a:Point;b:Point;size:number;part:'rail'|'support'|'anchor'|'grip';section:string};
type Step={p:Point;section:string;label:string;face?:Side};
// 每个装配点的局部 -Z 指向上行方向，原点在首级踢面下沿或支承墙外皮。
// 倒走只翻转 steps，拼口、梁和楼板仍在原地。
type Mount=Point & {piece:'run'|'turn'|'ladder'|'exit';section:string;forward:{x:number;z:number}};
export type Assembly={steps:Step[];surfaces:Surface[];rails:Rail[];mounts:Mount[]};
const round=(n:number)=>Math.round(n*100000)/100000+0;
const opposite:Record<Side,Side>={north:'south',south:'north',west:'east',east:'west'};

export function buildPassage(base:Point,side:Side,access:Access,closed=false,broad=false):Assembly {
  const [dx,dz]=axis[side];
  // u 平行墙面，v 从门槛向外。门外半格才是楼板边缘。
  const at=(u:number,v:number,h:number):Point=>({
    x:round(base.x-dz*u+dx*v),y:round(base.y+h/lift),z:round(base.z+dx*u+dz*v),
  });
  const steps:Step[]=[],surfaces:Surface[]=[],rails:Rail[]=[],mounts:Mount[]=[];
  const mount=(u:number,v:number,h:number,piece:Mount['piece'],section:string,sign=1)=>{
    const forward=piece==='ladder'||piece==='exit'?{x:-dx,z:-dz}:{x:-dz*sign,z:dx*sign};
    mounts.push({...at(u,v,h),piece,section,forward});
  };
  const step=(u:number,v:number,h:number,section:string,label:string,face?:Side)=>{
    steps.push({p:at(u,v,h),label,section,...(face?{face}:{})});
  };
  const panel=(u:number,v:number,h:number,w:number,d:number,t:number,part:Surface['part'],section:string)=>{
    // 宽梯向外侧扩两格半。保留门前的回廊、原梯心和折返内栏，外栏与石带同移。
    if (broad && access!=='ladder' && v+d/2>=2.99) {v+=1.25;d+=2.5;}
    surfaces.push({...at(u,v,h),width:dx?d:w,depth:dx?w:d,thickness:t,part,section});
  };
  type Local=[number,number,number];
  const bar=(a:Local,b:Local,size:number,part:Rail['part'],section:string)=>{
    const rail=([u,v,h]:Local)=>at(u,v+(broad && access!=='ladder' && v>=2.88?2.5:0),h);
    rails.push({a:rail(a),b:rail(b),size,part,section});
  };
  const fence=(a:Local,b:Local,section:string)=>{
    const [u,v,h]=a,[x,z,y]=b;
    // 扩出的横栏按原柱距插柱，不能把逐根立柱按阈值平移。
    if(broad && Math.min(z,v)<2.88 && Math.max(z,v)>=2.88) {
      const start=at(u,v+(v>=2.88?2.5:0),h),end=at(x,z+(z>=2.88?2.5:0),y);
      const n=Math.ceil(Math.hypot(end.x-start.x,end.z-start.z)/1.05);
      for(let i=0;i<=n;i++) {
        const p={x:round(start.x+(end.x-start.x)*i/n),z:round(start.z+(end.z-start.z)*i/n)};
        rails.push({a:{...p,y:round(start.y-.055/lift)},b:{...p,y:round(start.y+.98/lift)},size:.069,part:'rail',section});
      }
      for (const dy of [.29,.98]) bar([u,v,h+dy],[x,z,y+dy],.068,'rail',section);
      return;
    }
    const n=Math.ceil(Math.hypot(x-u,z-v)/1.05);
    for (let i=0;i<=n;i++) {
      const p=u+(x-u)*i/n,q=v+(z-v)*i/n,k=h+(y-h)*i/n;
      bar([p,q,k-.055],[p,q,k+.98],.069,'rail',section);
    }
    for (const level of [.43,.98]) bar([u,v,h+level],[x,z,y+level],level>.5?.085:.045,'rail',section);
  };
  step(0,0,0,'threshold','下层门口');
  if (access==='ladder') {
    // 梯脚从支承墙一侧绕入。横档到实墙留脚尖，墙顶直接接上层退出面。
    panel(0,1.72,0,3.22,2.44,.24,'base','lower');
    // WAY-13 的档心在墙外 0.20 格。让墙前皮对准原有攀爬列，四排锚臂锁入墙身。
    const wall=1.49,rung=wall+.20,approach=wall+.674;
    mount(0,wall,0,'ladder','ladder');
    mount(0,wall,3.6,'exit','exit');
    panel(0,1.315,3.475,1,.35,3.475,'back','pier');
    // WAY-14_1 洞框净宽 .90，前后内缘距墙 .079 / .939。框下托铁在板底再下探 .052。
    panel(0,.79,3.6,3.22,.58,.21,'landing','upper');
    panel(0,1.3245,3.6,1,.489,.125,'landing','exit');
    panel(0,wall+.975,3.5935,.9,.072,.225,'frame','exit');
    panel(0,2.7205,3.6,1.052,.439,.21,'landing','upper');
    for (const sign of [-1,1]) {
      panel(sign*.488,wall+.506,3.6,.076,1.005,.2115,'frame','exit');
      panel(sign*.488,wall+.514,3.416,.105,1.018,.078,'beam','exit');
      panel(sign*.513,1.285,3.6,.026,.41,.125,'landing','upper');
      panel(sign*1.068,2.01,3.6,1.084,1.86,.21,'landing','upper');
      fence([sign*.512,wall+.092,3.6],[sign*.512,wall+.974,3.6],'exit');
      fence([sign*1.55,.54,0],[sign*1.55,2.88,0],'lower');
      fence([sign*1.55,.54,3.6],[sign*1.55,2.88,3.6],'upper');
      const u=sign*.275;
      bar([u,rung,0],[u,rung,3.6],.078,'grip','ladder');
      const hand=sign*.35;
      bar([u,rung,3.6],[u,rung,3.739],.078,'grip','exit');
      bar([u,rung,3.739],[hand,rung,3.938],.056,'grip','exit');
      bar([hand,rung,3.938],[hand,rung,4.644],.068,'grip','exit');
      bar([hand,rung,4.672],[hand,wall-.304,4.672],.056,'grip','exit');
      bar([hand,wall-.304,4.672],[hand,wall-.304,3.622],.056,'grip','exit');
      bar([hand,wall-.304,3.622],[hand,wall-.304,3.644],.134,'anchor','exit');
      for(const y of [.45,1.35,2.25,3.15]) bar([u,wall-.054,y],[u,rung,y],.057,'anchor','ladder');
      bar([u,rung,.01],[u,rung,.09],.18,'anchor','ladder');
    }
    fence([-1.55,2.88,0],[1.55,2.88,0],'lower');
    fence([-1.55,2.88,3.6],[1.55,2.88,3.6],'upper');
    fence([-.512,wall+.974,3.6],[.512,wall+.974,3.6],'exit');
    if (closed) {
      // 上层盖板在末档和两只出井把手处留槽，不能把实物横档封进木板。
      panel(0,wall+.5945,3.6,.90,.689,.11,'hatch','hatch');
      panel(0,wall+.1145,3.6,.90,.071,.11,'landing','hatch');
      for(const s of [-1,1]) panel(s*.395,wall+.20,3.6,.11,.10,.11,'landing','hatch');
    }
    step(0,.78,0,'lower','下平台');
    step(1.05,.78,0,'lower','支承墙侧');
    step(1.05,approach,0,'lower','梯脚旁');
    step(0,approach,0,'lower','梯脚',opposite[side]);
    step(0,rung,0,'grasp','握稳侧梁',opposite[side]);
    for (let i=1;i<=12;i++) {
      panel(0,rung,i*.30,.492,.072,.047,'rung','ladder');
      step(0,rung,i*.30,'climb','第 '+i+' 档',opposite[side]);
    }
    step(0,wall+.036,3.6,'exit','上口落脚处',opposite[side]);
    step(0,.91,3.6,'upper','上平台');
  } else {
    // WAY-05 v2 的净通行宽 1.10，连两根扶手宽 1.30。靠楼面让出 0.10 的护边，
    // 落脚线通过工件 foot-1 至 foot-9，最后一次抬脚直接踩上平台。
    const run=(start:number,v:number,h:number,sign:number,section:string)=>{
      const end=start+2.52*sign;
      mount(start,v,h,'run',section,sign);
      for (let i=1;i<10;i++) {
        const u=start+sign*(i-.5)*.28,top=h+i*.18;
        panel(u,v,top,.28,1.3,.45,'tread',section);
        step(u,v,top,section.startsWith('flight')?'flight':section,'第 '+(i+Math.round(h/.18))+' 级');
      }
      for (const s of [-1,1]) {
        const z=v+s*.59;
        bar([start,z,h-.14],[end,z,h+1.8-.34],.12,'support',section);
        const line=v+s*.60;
        // WAY-06_1 立柱落在第三、第五和第七片踏石，栏顶则是连续斜线。
        for(const j of [3,5,7]) {
          const u=start+sign*(j-.5)*.28;
          bar([u,line,h+j*.18],[u,line,h+.98+(j-.5)*1.8/9],.098,'rail',section);
        }
        for(const dy of [.29,.98]) bar([start,line,h+dy],[end,line,h+1.8+dy],.068,'rail',section);
      }
    };
    if (access==='stairs') {
      panel(0,1.15,0,1.20,1.30,.26,'landing','lower');
      step(0,1.15,0,'lower','下平台');
      run(.60,1.15,0,1,'first');
      mount(3.12,1.80,1.8,'turn','turn');
      panel(3.72,1.80,1.8,1.20,2.6,.28,'landing','turn');
      for(const v of [.677,2.923]) for (const u of [3.29,4.15])
        bar([u,v,0],[u,v,1.54],.201,'support','turn');
      fence([3.12,.55,1.8],[4.27,.55,1.8],'turn');
      fence([4.27,.55,1.8],[4.27,3.05,1.8],'turn');
      fence([4.27,3.05,1.8],[3.12,3.05,1.8],'turn');
      for (const s of [-1,1]) {
        const v=1.8+s*.05;
        bar([3.172,v,1.8],[3.172,v,2.78],.098,'rail','turn');
        bar([4.27,1.8+s*1.25,2.78],[4.27,1.8+s*1.25,2.943],.084,'rail','turn');
      }
      bar([3.222,1.75,2.78],[3.222,1.85,2.78],.066,'rail','turn');
      for (const v of [1.15,1.8,2.45]) step(3.72,v,1.8,'turn','半层转身平台');
      run(3.12,2.45,1.8,-1,'second');
      panel(0,1.80,3.6,1.2,2.6,.26,'landing','upper');
      step(0,2.45,3.6,'upper','上平台');
      step(0,1.15,3.6,'upper','上平台');
      fence([-.56,.55,0],[-.56,1.75,0],'lower');
      fence([-.56,1.75,0],[.60,1.75,0],'lower');
      bar([.56,.55,0],[.56,.55,.98],.09,'rail','lower');
      fence([-.56,.55,3.6],[-.56,3.05,3.6],'upper');
      fence([-.56,3.05,3.6],[.60,3.05,3.6],'upper');
      fence([.56,.55,3.6],[.56,1.85,3.6],'upper');
    } else {
      // 直跑两侧留足水平进出面，上层从第二条平廊回门，平廊不占梯段净高。
      panel(-3.26,1.75,0,1.2,2.5,.26,'landing','lower');
      panel(-1.03,1.05,0,3.26,1.1,.26,'landing','lower');
      for(const u of [0,-1.1,-2.2,-3.26]) step(u,1.05,0,'lower','下平台');
      step(-3.26,2.35,0,'lower','下平台');
      run(-2.66,2.35,0,1,'flight-low');
      panel(0,2.35,1.8,.28,1.3,.45,'tread','middle');
      step(0,2.35,1.8,'flight','第 10 级');
      for(const v of [1.75,2.95]) fence([-.14,v,1.8],[.14,v,1.8],'middle');
      run(.14,2.35,1.8,1,'flight-high');
      panel(3.26,1.75,3.6,1.2,2.5,.26,'landing','upper');
      panel(1.03,1.05,3.6,3.26,1.10,.26,'landing','upper');
      step(3.26,2.35,3.6,'upper','上平台');
      for (const u of [3.26,2.2,1.1,0]) step(u,1.05,3.6,'upper','上平台');
      for (const s of [-1,1]) {
        const h=s<0?0:3.6,section=s<0?'lower':'upper';
        fence([3.8*s,.56,h],[3.8*s,2.95,h],section);
        fence([3.8*s,2.95,h],[2.66*s,2.95,h],section);
        fence([-.55*s,1.56,h],[-.55*s,.56,h],section);
        fence([-.55*s,1.56,h],[2.66*s,1.56,h],section);
        fence([.55*s,.56,h],[3.8*s,.56,h],section);
      }
    }
  }
  step(0,0,3.6,'threshold','上层门口');
  return {steps,surfaces,rails,mounts};
}

export function machinery(link:Link) {
  if (!link.access) return;
  const up=link.way==='up';
  const art=buildPassage(up?link.path[0]!:link.path.at(-1)!,link.side,link.access,link.closed,link.broad);
  if (!up) art.steps.reverse();
  return art;
}

type Bounds={x0:number;x1:number;z0:number;z1:number;lo:number;hi:number};
const overlap=(a:Bounds,b:Bounds)=>a.x0<b.x1-.0001 && b.x0<a.x1-.0001 &&
  a.z0<b.z1-.0001 && b.z0<a.z1-.0001 && a.lo<b.hi-.0001 && b.lo<a.hi-.0001;
const bounds=(a:Point,b:Point,halfX:number,halfZ:number,below:number,above:number,unit=lift):Bounds=>({
  x0:Math.min(a.x,b.x)-halfX,x1:Math.max(a.x,b.x)+halfX,z0:Math.min(a.z,b.z)-halfZ,z1:Math.max(a.z,b.z)+halfZ,
  lo:Math.min(a.y,b.y)*unit-below,hi:Math.max(a.y,b.y)*unit+above,
});

export const bodyHeight=1.9;
export const slabDepth=.25;
export const headroom=(bottom:number,top:number,unit=lift)=>(top-bottom)*unit>=bodyHeight+slabDepth-.0001;
export const finitePoint=({x,y,z}:Point)=>[x,y,z].every(Number.isFinite);
export const validBarrier=(b:Barrier)=>finitePoint(b) && [b.width,b.depth,b.height].every(n=>Number.isFinite(n) && n>0);
const solid=(b:Barrier,unit=lift)=>bounds(b,b,b.width/2,b.depth/2,0,b.height,unit);

// 平地也按肩宽扫过两脚之间。两格之间的窄墙不能因为没有覆盖任一格心而被穿过。
export function clearStep(a:Point,b:Point,barriers?:Barrier[],unit=lift) {
  if (!barriers?.length) return true;
  const body=bounds(a,b,.265,.265,0,bodyHeight,unit);
  return !barriers.some(obstacle=>overlap(body,solid(obstacle,unit)));
}

export function covered(point:Point,cover:Cover) {
  return point.y<cover.y && Math.abs(point.x-cover.x)<=cover.width/2 &&
    Math.abs(point.z-cover.z)<=cover.depth/2;
}

// 脚在档心上，肩背在靠近梯子的一侧。上身到井口前也要验算，不能只给横档正上方留空。
// 穿出上口后归回站立线。收起的盖板、两侧洞框和末档并不改变脚点。
function volumes(l:Link) {
  if(l.kind==='curve'&&l.curve){
    const {sections,clearance}=l.curve;
    return l.path.slice(1).map((p,i)=>{
      const a=sections[i]!,b=sections[i+1]!;
      const rx=Math.max(Math.abs(a.nx)*a.width,Math.abs(b.nx)*b.width)/2;
      const rz=Math.max(Math.abs(a.nz)*a.width,Math.abs(b.nz)*b.width)/2;
      return bounds(l.path[i]!,p,Math.max(.265,rx),Math.max(.265,rz),slabDepth,clearance,1);
    });
  }
  const art=machinery(l);
  const parts:Bounds[]=[];
  const [dx,dz]=axis[l.side];
  const body=l.path.map((p,i)=>{
    const phase=art?.steps[i]?.section;
    if(phase!=='climb' && phase!=='grasp') return p;
    return {...p,x:p.x+dx*.28,z:p.z+dz*.28};
  });
  for(let i=1;i<l.path.length;i++) {
    const a=body[i-1]!,b=body[i]!;
    parts.push(bounds(a,b,.265,.265,.04,bodyHeight));
  }
  if (art) {
    for(const s of art.surfaces) {
      // 回转台下有落地墩和拱腹，整片从下层标高起占用。拱孔不形成可横穿的第二条走道。
      const depth=s.section==='turn'?1.8:s.thickness;
      parts.push(bounds(s,s,s.width/2,s.depth/2,depth,0));
    }
    for(const r of art.rails) parts.push(bounds(r.a,r.b,r.size/2,r.size/2,r.size/2,r.size/2));
  } else for(const p of l.path.slice(1,-1)) {
    // 通廊的桥板、梁托和两侧立柱均计入。远景隐藏斜托不改变通行条件。
    const edge=l.broad?1.53:.53;
    parts.push(bounds(p,p,dx?.5:edge,dx?edge:.5,.25,1.06));
  }
  return parts;
}
export function fitsLinks(links:Link[],barriers:Barrier[]=[]) {
  if (!barriers.every(validBarrier)) return false;
  const unit=links.some(l=>l.kind==='curve')?1:lift;
  const prior=barriers.map(b=>solid(b,unit));
  const blocks:{box:Bounds;parts:Bounds[]}[]=[];
  for(const link of links) {
    const occupied=volumes(link);
    if(!occupied.length)return false;
    const box=extent(occupied);
    if (prior.some(b=>overlap(b,box)&&occupied.some(p=>overlap(b,p))) ||
      blocks.some(other=>overlap(box,other.box)&&occupied.some(p=>other.parts.some(b=>overlap(p,b))))) return false;
    blocks.push({box,parts:occupied});
  }
  return true;
}

// 相邻区段先各自验算，再把楼面、通行净空、护栏和实体移到同一坐标系验交叠。
// 两块地面的外皮可以相接，桥下有足够净高时也允许水平投影相交。
export function sectionBounds(origin:Point,solids:Barrier[],links:Link[]) {
  const {x,y,z}=origin;
  const unit=links.some(l=>l.kind==='curve')?1:lift;
  return [...solids.map(b=>solid(b,unit)),...links.flatMap(volumes)].map(b=>({
    x0:b.x0+x,x1:b.x1+x,z0:b.z0+z,z1:b.z1+z,lo:b.lo+y*unit,hi:b.hi+y*unit,
  }));
}
function extent(parts:Bounds[]) {
  const box={...parts[0]!};
  for (const p of parts) {
    box.x0=Math.min(box.x0,p.x0);box.x1=Math.max(box.x1,p.x1);
    box.z0=Math.min(box.z0,p.z0);box.z1=Math.max(box.z1,p.z1);
    box.lo=Math.min(box.lo,p.lo);box.hi=Math.max(box.hi,p.hi);
  }
  return box;
}
export const separate=(a:Bounds[],b:Bounds[])=>!a.length || !b.length || !overlap(extent(a),extent(b)) ||
  !a.some(p=>b.some(q=>overlap(p,q)));

export function certified(link:Link) {
  if (link.path.length<3 || !link.path.every(finitePoint)) return false;
  if(link.kind==='curve'){
    const c=link.curve;
    if(!c||link.access||link.closed||link.way!==link.side||!(c.width>=.9&&c.width<=8)||
       !Number.isFinite(c.clearance)||c.clearance<bodyHeight||c.sections.length!==link.path.length)return false;
    const expected=crossSections(link.path,c.width);
    for(const [i,p] of link.path.entries()){
      const a=c.sections[i],b=expected[i]!;
      if(!a||a.width!==b.width||a.nx!==b.nx||a.nz!==b.nz)return false;
      const prev=link.path[i-1];
      if(!prev)continue;
      const len=Math.hypot(p.x-prev.x,p.z-prev.z);
      if(len<.05||len>1.06||Math.abs(p.y-prev.y)>.201)return false;
      if(a.nx*c.sections[i-1]!.nx+a.nz*c.sections[i-1]!.nz<.75)return false;
    }
    return true;
  }
  if (!vertical(link.way)) return link.way===link.side && !link.access && !link.closed && link.path.every((p,i)=>{
    const prev=link.path[i-1],[dx,dz]=axis[link.side];
    return !prev || p.x===prev.x+dx && p.z===prev.z+dz && p.y===prev.y;
  });
  if (!link.access || (link.broad && link.access==='ladder') || (link.closed && link.access!=='ladder')) return false;
  const steps=machinery(link)!.steps;
  return steps.length===link.path.length && steps.every(({p},i)=>{
    const q=link.path[i]!;
    return p.x===q.x && p.y===q.y && p.z===q.z;
  });
}
