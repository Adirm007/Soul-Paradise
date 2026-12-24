import { litStakeTiles, stake, stakeLight, stakeRemaining } from './illumination.ts';
import type { Library } from './library.ts';
import type { Site } from './map.ts';
import { planPlant, plantScope, type LampSeat } from './plant-lamp.ts';
import { address, sceneOf } from './scene.ts';
import { spaceSurfaces, type sceneFrame } from './scene-space.ts';
import { atDeck, crossingIndex, spatial, type Point } from './space.ts';
import type { State } from './simulation.ts';

type View=ReturnType<typeof spatial>;
type Frame=ReturnType<typeof sceneFrame>;
const point=({x,y,z}:Point):Point=>({x,y,z});

// 常住覆盖入口住区。以脚下的楼面判断日照和长期暴露，远处溪谷不会随交接得到白昼。
export const civilized=(site:Site)=>site.settled && (site.kind!=='wild' || atDeck(site.space)?.id==='entry');

// 只有灯桩时保留本人摸得到的一步、确实走过的路与灯火所及的地面。
// 不从完整的亮处视图中剪掉模型再留下其交互、碰撞轮廓或文案。
export function stakeView(s:State,kit:Library):View {
  const space=s.map.sites[s.at]!.space;
  const view=spatial(space,false),lit=spatial(space,true);
  const visible=(p:Point)=>stakeLight(s.map,s.at,p,s.ticks,kit);
  const known=new Set(view.tiles.map(t=>t.key));
  view.tiles=lit.tiles.filter(p=>known.has(p.key) || visible(p));
  view.marks=lit.marks.filter(visible);
  if (view.marks.length) view.facts+='。'+view.marks.map(m=>m.location+'有'+m.name).join('。');
  return view;
}

function marker(s:State,kit:Library,view:View,lit:boolean):LampSeat|null {
  const anchor=sceneOf(s.map,s.at).anchor;
  if (!lit || !anchor || anchor.section!==s.at || anchor.deck!==view.deck?.id) return null;
  const {deck,foot,front,facing,tick}=anchor;
  const space=s.map.sites[s.at]!.space,remaining=stakeRemaining(tick,s.ticks,kit);
  const litTiles=remaining?litStakeTiles(space,atDeck(space)!,foot,view.tiles):[];
  return {deck,foot:point(foot),front:point(front),facing,...stake,remaining,litTiles};
}

export function wilderness(s:State,kit:Library,view:View,frame:Frame,lit:boolean,local:boolean) {
  if (s.travel.road || frame.kind!=='wild') return null;
  const {name,space}=s.map.sites[s.at]!;
  const retained=frame.retained;
  const plan=retained?{reason:'already_planted'}:planPlant(s,kit,undefined,view);
  const deck=view.deck?.id;
  const current=frame.sections[0]!;
  const crossing=!deck && space.links.find(link=>crossingIndex(link,view.foot.key)>=0);
  const m=space.semantic!;
  // 绝不发送全图语义表、随机种子、未照亮的岔路或远景模型。
  const exposed=lit&&!local;
  const visible=new Set(view.landings.map(l=>l.id));
  if(deck)visible.add(deck);
  const over=crossing&&m.bridges.find(b=>b.node===crossing.to&&b.over===crossing.curve?.over);
  if(crossing&&exposed){
    const name=crossing.curve?.label??(over?'桥面':'山径');
    view.facts=view.facts.replace(view.name+' · '+view.level,name+' · '+view.level);
    view.name=name;
  }
  const bridge=over&&exposed?space.covers?.find(c=>c.kind==='bridge'&&crossing&&
    crossing.path.some(p=>p.x===c.x&&p.z===c.z&&p.y===c.y))??null:null;
  const visibleMark=exposed&&deck&&m.views.includes(deck)?space.decks.find(d=>d.id===m.landmark)?.marks?.[0]:undefined;
  const landmark=visibleMark?{id:address(frame.layout,m.landmark),name:visibleMark.name,art:visibleMark.art,
    foot:point(visibleMark),front:point(visibleMark.front)}:null;
  if(landmark&&deck!==m.landmark)view.facts+='。从这里能望见'+landmark.name;
  if(exposed){
    current.surfaces.push(...spaceSurfaces(space).filter(p=>p.deck&&visible.has(p.deck)&&p.deck!==deck));
    current.covers=(space.covers??[]).filter(c=>c===bridge||c.kind==='roof'&&visible.has('hut'));
  }
  return {name,scope:plantScope(name),retained,bridge,landmark,anchor:marker(s,kit,view,lit),
    ...(exposed?{terrainV4:{biome:m.biome,frame:m.frame,banks:m.banks,over:over&&over.over}}:{}),
    nodeSeats:exposed?(s.map.sites[s.at]!.nodeSeats??[]).filter(x=>x.deck===deck):[],
    reason:'reason' in plan?plan.reason:null,action:'action' in plan?plan.action:null,preview:'preview' in plan?plan.preview:null};
}
