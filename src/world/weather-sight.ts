import { catalog } from '../furniture.ts';
import { assembleSpace } from './components.ts';
import type { Library } from './library.ts';
import { axis, lift, type Barrier } from './passage.ts';
import { routesFrom, sceneOf } from './scene.ts';
import { landingAt, localPoint, worldPoint } from './scene-space.ts';
import { sceneSurfaceAt, surfaceAt, type WindowOpening } from './scene-surfaces.ts';
import { light, type State } from './simulation.ts';
import type { Point, Side, Space } from './space.ts';
import type { Weather } from './weather.ts';

type Visible=Pick<Weather,'kind'|'intensity'|'wind'>;
type Opening={side:Side;offset:number};
type View=
  | (Visible & {sense:'open'|'shelter';wet:number;snow:number;opening?:never})
  | (Visible & {sense:'window'|'door';opening:Opening;wet?:never;snow?:never})
  | {sense:'touch'|'sound'|'unknown';kind?:never;intensity?:never;wind?:never;wet?:never;snow?:never;opening?:never};
export type WeatherSight=View & {text:string;exposed:boolean};

const unseen=(exposed=false):WeatherSight=>({sense:'unknown',text:'此处无法判断',exposed});
const rainSound=():WeatherSight=>({sense:'sound',text:'能听见雨声。',exposed:false});
const skyName={clear:'晴朗',cloudy:'阴天',rain:'在下雨',fog:'有雾',snow:'在下雪'};
const directions=['东','东南','南','西南','西','西北','北','东北'];
const visibleWind=({x,z,force}:Weather['wind'])=>({x,z,force});

function outside(w:Weather,exposed:boolean,lit:boolean):WeatherSight {
  const {kind,intensity,wind,wet,snow}=w;
  if (!lit) {
    if (!exposed) return kind==='rain'?rainSound():unseen();
    const text=kind==='rain'?'雨落在肩头。':kind==='snow'?'雪片落在手背上。':
      wind.force>=.2?'能感觉到风吹过。':'';
    return text?{sense:'touch',text,exposed}:unseen(exposed);
  }
  const direction=directions[(Math.round(Math.atan2(wind.z,wind.x)*4/Math.PI)+8)%8]!;
  const sky=kind==='rain'?(intensity>=.7?'大雨':intensity<.35?'小雨':'下雨'):
    kind==='snow'?(intensity>=.7?'大雪':intensity<.35?'小雪':'下雪'):
    kind==='fog' && intensity>=.7?'浓雾':skyName[kind];
  const breeze=wind.force<.1?'':(wind.force>=.65?'，强风吹向':'，风吹向')+direction;
  const ground=exposed?(snow>0?'脚下有积雪。':wet>0?'脚下还湿着。':''):
    kind==='rain'?'这里能避雨。':kind==='snow'?'雪落不到身上。':'';
  // 遮蔽处仍能看见外面的地表。wet、snow 是露天量，不能贴在桥洞或棚内。
  return {sense:exposed?'open':'shelter',text:sky+breeze+'。'+ground,exposed,
    kind,intensity,wind:visibleWind(wind),wet,snow};
}

type Gap=Opening & {sense:'window'|'door';center:Point;width:number;thickness:number;distance:number};
const range=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z);
const eyeHeight=1.55;

type Occluder=Barrier & {angle?:number};

// 在同一高度看向窗心或门洞。转到柜子自身的长短轴后求共同区间，斜放时保留柜角外的窄缝。
function blocked(a:Point,b:Point,solid:Occluder) {
  const height=(a.y-solid.y)*lift+eyeHeight;
  if (height<0 || height>solid.height) return false;
  const angle=(solid.angle??0)*Math.PI/180,c=Math.cos(angle),s=Math.sin(angle);
  const local=(p:Point)=>({x:(p.x-solid.x)*c+(p.z-solid.z)*s,z:(p.z-solid.z)*c-(p.x-solid.x)*s});
  const start=local(a),end=local(b);
  let near=0,far=1;
  for (const key of ['x','z'] as const) {
    const half=(key==='x'?solid.width:solid.depth)/2;
    const delta=end[key]-start[key],mid=-start[key];
    if (Math.abs(delta)<1e-8) {
      if (Math.abs(mid)>half) return false;
    } else {
      const left=(mid-half)/delta,right=(mid+half)/delta;
      near=Math.max(near,Math.min(left,right));
      far=Math.min(far,Math.max(left,right));
      if (near>far) return false;
    }
  }
  return true;
}

function through(foot:Point,g:Gap,obstacles:Occluder[]) {
  if (g.distance>3) return false;
  const [dx,dz]=axis[g.side],x=g.center.x-foot.x,z=g.center.z-foot.z;
  const depth=x*dx+z*dz,side=Math.abs(z*dx-x*dz);
  // 从墙内看向洞口，射线在墙的内外两面都要穿过净空。
  if (depth<=g.thickness/2 || side*g.thickness>depth*g.width) return false;
  return !obstacles.some(b=>blocked(foot,g.center,b));
}

function indoors(s:State,space:Space,deck:string,windows:WindowOpening[],w:Weather,lit:boolean):WeatherSight {
  const {foot}=space;
  const edges=routesFrom(s.map,s.at).flatMap(({route,from,to})=>{
    if (route.kind!=='door' || !route.open || route.locked || s.map.sites[to.site]?.kind==='room') return [];
    const landing=landingAt(s.map,route,from);
    return landing?.deck===deck?[{...route,side:from.side,gate:landing.foot}]:[];
  });
  if (!windows.length && !edges.length) return unseen();
  const parts=assembleSpace(space,edges);
  const gaps:Gap[]=[];
  for (const win of windows) {
    const sight=(foot.y-win.y)*lift+eyeHeight;
    if (sight<=0 || sight>=win.height) continue;
    gaps.push({sense:'window',center:win,side:win.side,offset:win.offset,width:win.width,
      thickness:win.thickness,distance:range(foot,win)});
  }
  for (const door of parts.doors) if (door.open && door.clearHeight>eyeHeight)
    gaps.push({sense:'door',center:door.origin,side:door.side,offset:door.offset,width:door.clearWidth,
      thickness:.5,distance:range(foot,door.origin)});
  if (lit) {
    const obstacles:Occluder[]=[...parts.solids];
    const items=space.decks.find(d=>d.id===deck)!.layout.items;
    for (const m of parts.mounts) if (m.deck===deck && m.opaque) {
      const item=items.find(i=>i.id===m.id);
      const {width,depth}=item?catalog[item.id]:m.size;
      obstacles.push({...m.at,width,depth,height:m.size.height,angle:m.angle,kind:'furniture'});
    }
    const gap=gaps.sort((a,b)=>a.distance-b.distance).find(g=>through(foot,g,obstacles));
    if (gap) {
      const {kind,intensity,wind}=w;
      return {sense:gap.sense,exposed:false,opening:{side:gap.side,offset:gap.offset},
        text:(gap.sense==='window'?'窗外':'门外')+skyName[kind]+'。',kind,intensity,wind:visibleWind(wind)};
    }
  }
  return w.kind==='rain' && gaps.some(g=>g.distance<=6)?rainSound():unseen();
}

// 唯一公开投影。世界记录、其他地区、持续段、开口编号和几何都留在本地。
// 同景多区段在统一坐标查上方悬挑，独立屋内和旅途中只查本空间。
export function observeWeather(s:State,kit:Library):WeatherSight {
  const road=s.travel.road;
  const w=s.weather[road?.from??s.map.area.id]!;
  const space=road?.space??s.map.sites[s.at]!.space;
  const at=!road && sceneOf(s.map,s.at).sections.length>1?
    sceneSurfaceAt(s.map,s.at,worldPoint(s.map,s.at,space.foot)):surfaceAt(space);
  if (!at?.support || at.underground) return unseen();
  const {lit}=light(s,kit);
  if (!at.indoors) return outside(w,at.exposed,lit);
  if (road || !at.support.deck) return unseen();
  const windows='origin' in at?at.windows.map(win=>({...win,...localPoint(s.map,s.at,win)})):at.windows;
  return indoors(s,space,at.support.deck,windows,w,lit);
}
