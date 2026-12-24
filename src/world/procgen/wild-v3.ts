import type { FloorPlan } from '../depth-types.ts';
import { wildBiome } from '../../../web/world/landscape.js';
import { furnish } from '../interior.ts';
import { landmarks, type Library } from '../library.ts';
import { pickFrom, type Site } from '../map.ts';
import { axis, buildPassage, lift, sectionBounds, type Barrier, type Cover } from '../passage.ts';
import { address, cityVisit, opposite, routesFrom } from '../scene.ts';
import type { SceneWork } from '../scene-transition.ts';
import { firstSpace, navigation, position, halfDepth, halfWidth, type Deck, type Link, type Point, type Side, type Space } from '../space.ts';

const sides:Side[]=['north','east','south','west'];
const offset=(p:Point,side:Side,n:number):Point=>({x:p.x+axis[side][0]*n,y:p.y,z:p.z+axis[side][1]*n});
const extent=(d:Deck,side:Side)=>axis[side][0]?halfWidth(d):halfDepth(d);
const edge=(d:Deck,side:Side)=>offset(d,side,extent(d,side));
const skin=(d:Deck,kind:Cover['kind'],rise=0):Cover=>({
  x:d.x,y:d.y+rise,z:d.z,kind,width:halfWidth(d)*2+1,depth:halfDepth(d)*2+1,
});

// 名称、河床与岩体共享同一个生态键，不改地区的资源、气候或文明覆盖。
const terrain={
  forest:['老松岔口','雾杉溪','盘根滩','林海坡顶','树冠瞭望台','护林小屋'],
  clay:['赤砂隘口','窑底涧','丹崖背坡','风蚀坡顶','千层岩台','看窑人的小屋'],
  slate:['矿灯岔路','冷渣溪','黑岩卸料场','风井坡顶','旧矿钟台','矿工小屋'],
  ice:['雪松隘口','冰裂涧','冰碛滩','凛风垭口','观雪台','避雪小屋'],
  reef:['潮沟分水头','落潮滩','白沫礁','潮音岬','守潮灯台','守潮人小屋'],
  fen:['沉木岔口','萤草汊','老渡埠','青苇岗','苇海望楼','摆渡人小屋'],
  ruin:['断碑岔口','无月渠','长阶祭庭','失火圣坛','观星残台','守陵人小屋'],
  ridge:['山脊岔路','落石溪','石梁关','云海北坡','鹰嘴台','守桥人小屋'],
} as const;
type Biome=keyof typeof terrain;
type Plot={name:string;u:number;v:number;level:number;run:number;across:number};
type Route={a:string;b:string;kind:'road'|'path'|'ford'|'high'|'stairs'|'straight';side?:Side};

// 先选择分汇，再把图嵌入山轴 u、岸轴 v。区域间的旧商道仍能直接从岔口上桥。
// 门外支流允许沿河转弯、从另一岸上桥，主路保留路书所用的五个停靠点。
function trailGraph(biome:Biome,key:string,regional:boolean,along:Side,flank:Side) {
  const pick=pickFrom(key+'/trails'),[fork,creek,bank,peak,summit]=terrain[biome];
  const bend=!regional && ['clay','ice','ruin'].includes(biome);
  const knoll=!regional && biome==='ridge';
  const split=['fen','reef','slate','ruin'].includes(biome);
  const approach=pick(bend?[43,45,47]:[30,33,36]);
  const near=pick([5,6]),far=pick([4,5]),bankWidth=biome==='ruin'?far:pick([4,5,6]);
  const gap=pick(biome==='reef'?[9,11]:[6,8]);
  const c=approach+near+1+gap+far;
  const t=pick([22,24,26]),b=bend?c:c+pick([25,28,31]),v=bend?t:0;
  // 任意入口脚点和峰顶脚点最多各吃掉 6 格。最小 112-12=100 > 4×24.149。
  // 入口岔口、河宽、山脚分别定距，余程铺在上山路上，无须 map.ts 对整片山谷做二次位移。
  const end=pick([112,115,118]);
  const plots=new Map<string,Plot>(),links:Route[]=[];
  function plot(id:string,name:string,u:number,v:number,level=0,run=4,across=4) {
    plots.set(id,{name,u,v,level,run,across});
  }
  function road(a:string,b:string,kind:Route['kind']='road') {links.push({a,b,kind});}
  function climb(a:string,b:string,side:Side,kind:'stairs'|'straight'=pick(['stairs','straight'])) {
    links.push({a,b,kind,side});
  }
  const left=opposite[flank];
  const mouth=bend||knoll?'creek':'fork';
  const back=bend||split?flank:knoll?left:pick([flank,left]);
  road('entry','fork');
  road('fork','creek','ford');
  road('creek','bank');
  climb(mouth,'slope',mouth==='fork'?flank:left);
  road('slope','ridge','high');
  climb('bank','ridge',back);
  road('ridge','peak');
  climb('peak','summit',along,'straight');

  const h=pick([4,5]),k=pick([4,5]),q=biome==='ruin'?8:pick([4,5]);
  plot('fork',fork,approach,0,0,near,h);
  plot('creek',creek,c,0,0,far,k);
  plot('bank',bank,b,v,0,bankWidth,q);
  plot('slope',bend?biome==='ice'?'冰川肩台':'转峡栈台':'近岸桥台',mouth==='fork'?approach:c,
    0,10,bend?far:3,mouth==='fork'?h:k);
  plot('ridge',ridgeName(biome),b,v,10,bend?bankWidth:3,q);
  const nose=pick([5,6]),cap=pick([2,3]);
  plot('peak',peak,end,v,10,nose,biome==='ruin'?7:pick([5,6]));
  plot('summit',summit,end+nose-cap,v,20,cap,4);

  // 旁渡和主渡同一对岸线。支路经过独立的岛坪，花掉的绕路距离不计入主轴。
  function ford(name:string,landing:string,side:number) {
    plot('inlet',name,approach,side,0,near,4);
    plot('islet',landing,c,side,0,far,4);
    road('fork','inlet');
    road('inlet','islet','ford');
  }
  function bypass(names:[string,string,string]) {
    ford(names[0],names[1],-t);
    plot('outlet',names[2],b,-t);
    road('islet','outlet');
    road('outlet','bank');
  }
  function upper(name:string) {
    plot('col',name,end,0,10,5,5);
    road('slope','col');
    road('col','peak');
  }
  switch(biome) {
    case 'forest': // 纵向双桥，上层和下层均可原路返回
      plot('spring','松根泉',c,t);
      road('creek','spring','path');
      break;
    case 'clay': { // 折返窑道，末段向回深入一条干沟
      const z=bend?0:t;
      plot('kiln','塌窑台',end,z,10,5,4);
      plot('gully','逆风沟',end-19,z,10);
      road('peak','kiln');road('kiln','gully','path');
      if(bend) road('gully','slope');
      break;
    }
    case 'slate': // 两个独立矿口都能下到同一条负层巷道
      bypass(['废轨西口','排渣台','风井东口']);
      plot('drift','下层巷道',c,-t,-10,far,4);
      plot('pit','矿井底',b,-t,-10);
      climb('drift','islet',left);climb('pit','outlet',left);
      road('drift','pit','path');
      break;
    case 'ice':
      if(bend) upper('雪檐隘道');
      plot('moraine','冰碛长垄',end,v+t,10);
      road('peak','moraine');
      plot('icefall','冰瀑远眺台',end,v+t,20);
      climb('moraine','icefall',flank,'stairs');
      break;
    case 'reef':
      bypass(['听浪岸','潮间岛','连礁东滩']);
      plot('spit','离岸沙嘴',c,-t-16,0,3,5);
      road('islet','spit','path');
      break;
    case 'fen':
      bypass(['沉木古道','双汊洲','苇埠']);
      road('islet','creek','path');
      plot('snag','沉船浅湾',b,-t-16);
      road('outlet','snag','path');
      break;
    case 'ruin':
      if(bend) {
        // 东岸的祭庭本身即为第二渡口。
        plot('inlet','废门外庭',approach,v,0,near,5);
        road('fork','inlet');road('inlet','bank','ford');
        upper('断壁回廊');
      } else {
        bypass(['废门外庭','月井广场','列柱长阶']);
        road('islet','creek');
      }
      break;
    case 'ridge': {
      const side=back===flank?-t:t;
      plot('spur','东望台',b,side,10);
      plot('crag','垂链崖',end,side,10);
      road('ridge','spur');road('spur','crag','path');road('crag','peak');
      plot('aerie','风哨上层',end,side,20);
      climb('crag','aerie',along);
      break;
    }
  }
  return {plots,links,bend,mouth};
}
function ridgeName(biome:Biome) {
  return ({clay:'窑道拐角',slate:'吊井上站',ice:'冰桥东端',ruin:'神道石阶',
    ridge:'索桥高地',fen:'沉木桥头',reef:'望潮台',forest:'林间桥头'})[biome];
}

function trail(a:Deck,b:Deck,side:Side):Link {
  const start=edge(a,side),end=edge(b,opposite[side]);
  const n=Math.abs(start.x-end.x)+Math.abs(start.z-end.z);
  return {from:a.id,to:b.id,side,way:side,path:Array.from({length:n+1},(_,i)=>offset(start,side,i))};
}
function ascent(a:Deck,b:Deck,side:Side,access:'stairs'|'straight'):Link {
  const path=buildPassage(edge(a,side),side,access).steps.map(s=>s.p);
  return {from:a.id,to:b.id,way:'up',side,access,...(access==='straight'?{broad:true as const}:{}),path};
}
function span(link:Link):Cover {
  // 两端各半格是实心岸台。桥板从第一格外伸踏面起算，下面另有可走的溪谷。
  const a=link.path[1]!,b=link.path.at(-2)!;
  return {x:(a.x+b.x)/2,y:a.y,z:(a.z+b.z)/2,width:Math.abs(b.x-a.x)+(link.broad && !axis[link.side][0]?3:1),depth:Math.abs(b.z-a.z)+(link.broad && !axis[link.side][1]?3:1),kind:'bridge'};
}

// 水道横穿岔路和低岸之间的真实跨度。水面与河床均低于桥板，沿两岸继续到近景外。
export function streamAt(space:Space) {
  const crossing=space.links.find(l=>l.from==='fork' && l.to==='creek');
  if (!crossing) return null;
  const low=span(crossing),crossesX=!!axis[crossing.side][0];
  const banks=space.decks.filter(d=>d.id==='fork' || d.id==='creek');
  const ford=space.links.find(l=>l.from==='inlet' && (l.to==='islet'||l.to==='bank'));
  const tributary=ford?span(ford):null;
  const offset=tributary?(crossesX?tributary.z-low.z:tributary.x-low.x):0;
  const run=Math.abs(offset)+2*Math.max(...banks.map(d=>crossesX?halfDepth(d):halfWidth(d)))+23;
  const flow:Side=crossing.side==='north'?'east':crossing.side==='south'?'west':crossing.side==='east'?'south':'north';
  return {x:low.x+(crossesX?0:offset/2),y:low.y-2,z:low.z+(crossesX?offset/2:0),bed:low.y-4,width:crossesX?low.width:run,
    depth:crossesX?run:low.depth,flow,crossing:low};
}

function shelter(key:string,kit:Library,p:Point,door:Side,name:string):Deck|undefined {
  const stock=kit.rooms.filter(r=>r.levels.includes('side') && r.styles.includes('timber') && r.furniture.includes('chest'));
  const spec=stock.length?pickFrom(key)(stock):undefined;
  const [x,z]=axis[door],clear:[number,number][]=[[4+4*x,3+3*z]];
  const furnished=spec && furnish(key,{furniture:spec.furniture,rules:[]},clear);
  if (spec && furnished) return {...p,id:'hut',name,style:'timber',purpose:spec.name,layout:furnished};
  // 缩减陈设时仍留下寄存处。先保门和所有物件的操作面。
  const layout=furnish(key+'/clear',{furniture:['chest','basket','stool'],rules:[]},clear);
  if (!layout) return;
  return {...p,id:'hut',name,style:'timber',layout};
}

// 山体独占外坡，先对全部实路、两跑梯、桥洞和弯岸留空。相机、天气和画质不参与选址。
function escarpments(space:Space,hosts:Deck[],along:Side,flank:Side,key:string) {
  const pick=pickFrom(key+'/cliffs'),water=streamAt(space);
  const boxes=sectionBounds({x:0,y:0,z:0},space.barriers??[],space.links);
  function reserve(p:Point,w:number,d:number) {
    boxes.push({x0:p.x-w/2,x1:p.x+w/2,z0:p.z-d/2,z1:p.z+d/2,lo:0,hi:20});
  }
  for(const d of space.decks) reserve(d,halfWidth(d)*2+2,halfDepth(d)*2+2);
  if(water) {
    const x=axis[water.flow][0];
    reserve(water,water.width+(x?30:1),water.depth+(x?1:30));
    for(const sign of [-1,1]) for(let i=1;i<=15;i++) {
      const bend=3.4*(1-Math.cos(Math.min(i/13,1)*Math.PI/2));
      const p=offset(offset(water,water.flow,sign*((x?water.width:water.depth)/2+i)),along,-sign*bend);
      reserve(p,x?1:water.width+3.3,x?water.depth+3.3:1);
    }
  }
  for(const d of hosts) {
    const side=pick([flank,opposite[flank]]),h=pick([8.64,10.8,12.96,15.12]);
    const depth=pick([7,8,9]),span=pick([12,14,16]);
    // 两岸有多条走道时，沿山轴找空出的侧壁，不把整座岩床挤进桥洞。
    search:for(const n of [0,5,-5,9,-9,14,-14]) for(const out of [side,opposite[side]]) for(const length of [span,10,8]) {
      const p=offset(offset(d,out,8.5+depth/2),along,n);
      const w=axis[out][0]?depth:length,z=axis[out][0]?length:depth;
      if(boxes.some(b=>p.x+w/2+.65>b.x0 && p.x-w/2-.65<b.x1 &&
        p.z+z/2+.65>b.z0 && p.z-z/2-.65<b.z1)) continue;
      const cliff:Barrier={...p,y:0,kind:'cliff',deck:d.id,side:out,width:w,depth:z,height:h+d.y*lift};
      (space.barriers??=[]).push(cliff);
      reserve(p,w,z);
      break search;
    }
  }
}

function generate({s,layout,kit}:SceneWork,site:Site,delve?:FloorPlan):Space|undefined {
  const ground=s.map.area.ground;
  const biome=wildBiome(layout.id,ground) as Biome;
  const key=address(layout.id,site.id+'/'+ground+'/'+site.template+(delve?'/'+delve.seed+'/'+delve.floor:''));
  const pick=pickFrom(key);
  const exits=routesFrom(s.map,site.id);
  const via=exits.find(e=>e.route.id===layout.via)??exits[0];
  const along=opposite[via?.from.side??pick(sides)];
  const flank=pick(sides.filter(side=>Math.abs(axis[side][0])!==Math.abs(axis[along][0])));
  const graph=trailGraph(biome,key,!delve && !(s.v2 && cityVisit(s.v2)),along,flank);
  const space=firstSpace(key,site.name,'wild'),entry=space.decks[0]!;
  entry.halfWidth=6;
  entry.halfDepth=5;
  const decks=new Map([['entry',entry]]);
  const onX=!!axis[along][0];
  for(const [id,{u,v,level,name,run,across}] of graph.plots) {
    const p=offset(offset(entry,along,u),flank,v);
    const deck:Deck={...p,id,name,y:level,style:'wild',halfWidth:onX?run:across,halfDepth:onX?across:run,
      layout:{version:2,items:[],fallback:false}};
    decks.set(id,deck);
    space.decks.push(deck);
  }
  const covers:Cover[]=[];
  for(const {a,b,side,kind} of graph.links) {
    const start=decks.get(a)!,end=decks.get(b)!;
    if(kind==='stairs'||kind==='straight') {
      space.links.push(ascent(start,end,side!,kind));
      continue;
    }
    const out=start.x===end.x?(end.z>start.z?'south':'north'):(end.x>start.x?'east':'west');
    const link=trail(start,end,out);
    if(kind==='road'||kind==='high') link.broad=true;
    space.links.push(link);
    if(kind==='high') covers.unshift(span(link));
    if(kind==='ford' && a!=='fork') covers.push(span(link));
  }
  const fork=decks.get('fork')!,creek=decks.get('creek')!,bank=decks.get('bank')!,peak=decks.get('peak')!;
  const features=kit.places.filter(p=>p.kind==='wild' && p.landmark);
  // 先定标塔，再为小屋和坡肩留地。转峡在东壁设塔，避开两层桥和折返梯。
  const shore=graph.bend?along:graph.mouth==='creek' || ['fen','ruin'].includes(biome)?flank:opposite[flank];
  const tangent=graph.bend?flank:along;
  for(const d of [fork,creek,bank,peak]) {
    const art=pick(features).landmark!;
    const step=pick([-2,2]),side=d===creek?shore:flank,axisSide=d===creek?tangent:along;
    const p=offset(offset(d,axisSide,step),side,d===creek?3:pick([-2,2]));
    d.marks=[{...p,role:'landmark',art,name:landmarks.get(art)!,front:offset(p,axisSide,-Math.sign(step))}];
    if(d===creek) {
      // 折谷回廊在塔前通过，横向错开四格，三格宽的栏面与三格塔座间仍有一格。
      const at=offset(edge(d,shore),tangent,graph.bend?step*2:step);
      space.barriers=[{...offset(at,shore,3),kind:'monument',width:3,depth:3,height:pick([7.92,9.36,10.8])}];
    }
  }
  // 屋门只从路书停靠点接出，不占梯口、转角、下矿口、桥面净空或沿河的留白。
  const candidates:[Deck,Side][]=[];
  const boxes=sectionBounds(entry,space.barriers!,space.links);
  for(const d of [creek,bank,peak,fork]) for(const toward of [flank,opposite[flank]]) {
    const p=offset(d,toward,17),start=edge(d,toward);
    const x0=Math.min(start.x,p.x-5),x1=Math.max(start.x,p.x+5);
    const z0=Math.min(start.z,p.z-4),z1=Math.max(start.z,p.z+4);
    if(space.decks.some(q=>q!==d && Math.abs(q.x-p.x)<=halfWidth(q)+5 && Math.abs(q.z-p.z)<=halfDepth(q)+4) ||
      boxes.some(b=>b.x0<x1+.6 && b.x1>x0-.6 && b.z0<z1+.6 && b.z1>z0-.6)) continue;
    candidates.push([d,toward]);
  }
  if(!candidates.length) return;
  const [source,toward]=pick(candidates);
  const hut=shelter(key+'/hut',kit,offset(source,toward,17),opposite[toward],terrain[biome][5]);
  if(!hut) return;
  space.links.push(trail(source,hut,toward));
  space.covers=[...covers,...space.decks.filter(d=>d.y>0 || space.decks.some(q=>q.y<d.y && q.x===d.x && q.z===d.z))
    .map(d=>skin(d,'floor')),skin(hut,'roof',9)];
  space.decks.push(hut);
  escarpments(space,[entry,fork,creek,bank,peak],along,flank,key);
  // 入口四边中央留给本次的山路。外门向边侧让两格，常住营地从别处回来也不随山路转向挪门。
  const used=new Set<string>();
  for (const {route,from:{side}} of exits) {
    const [dx,dz]=axis[side],tangent=dx?'south':'east';
    const foot=[2,-2,3,-3,1,-1,4,-4].map(n=>offset(edge(entry,side),tangent,n*(dz-dx)))
      .find(p=>!used.has(p.x+','+p.z));
    if (!foot) return;
    used.add(foot.x+','+foot.z);
    (space.portals??={})[route.id]={deck:'entry',foot,facing:opposite[side]};
  }
  return space;
}

// 只从已建图且能站立的位置给接线层返回候选点。采集次数、怪物及持久化归楼层账本。
// room 是 FloorPlan 的逻辑房间号，deck 是当前野地的承载面，不能拿两者互当存档键。
export type WildNodeSeat={deck:string;foot:Point;node?:string;room?:string};
export function wildNodeSeats(space:Space,delve?:FloorPlan):WildNodeSeat[] {
  const tiles=navigation(space);
  if(!tiles) return [];
  const used=new Set([position(space.foot),...space.decks.flatMap(d=>(d.marks??[]).map(m=>position(m.front)))]);
  const decks=space.decks.filter(d=>d.style==='wild' && d.id!=='entry');
  if(!decks.length) return [];
  const seats:WildNodeSeat[]=[];
  const nodes=delve?.nodes??decks.map(d=>({id:'',room:d.id}));
  const rooms=new Map(delve?.rooms.map((room,i)=>[room.id,room.kind==='boss'?'peak':
    room.id===delve.stairs.down?'summit':decks[i%decks.length]!.id]));
  for(const node of nodes) {
    const deck=rooms.get(node.room)??node.room;
    const d=decks.find(q=>q.id===deck);
    if(!d) continue;
    const cells=[...tiles.values()].filter(p=>p.deck===deck && !used.has(p.key) &&
      Math.abs(p.x-d.x)<halfWidth(d) && Math.abs(p.z-d.z)<halfDepth(d) && p.x!==d.x && p.z!==d.z);
    if(!cells.length) continue;
    const {x,y,z,key}=pickFrom((delve?.seed??'harvest')+'/'+node.room+'/'+node.id)(cells);
    used.add(key);
    seats.push({deck,foot:{x,y,z},...(delve?{node:node.id,room:node.room}:{})});
  }
  return seats;
}

// nextLayout 已将地区种子、稳定场景、访问号和来路编入 id。这里不建立人物、委托或第二份遭遇。
export function buildWilderness(work:SceneWork,delve?:FloorPlan,onNodes?:(site:Site,seats:WildNodeSeat[])=>void) {
  for (const site of work.sites) {
    const space=generate(work,site,delve);
    if (!space) return false;
    site.space=space;
    work.layout.origins[site.id]={x:0,y:0,z:0};
    onNodes?.(site,wildNodeSeats(space,delve));
  }
  return true;
}
