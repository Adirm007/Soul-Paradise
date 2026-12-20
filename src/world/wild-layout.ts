import { furnish } from './interior.ts';
import { landmarks, type Library } from './library.ts';
import { pickFrom, type Site } from './map.ts';
import { axis, buildPassage, lift, sectionBounds, type Barrier, type Cover } from './passage.ts';
import { address, opposite, routesFrom } from './scene.ts';
import type { SceneWork } from './scene-transition.ts';
import { firstSpace, halfDepth, halfWidth, type Deck, type Link, type Point, type Side, type Space } from './space.ts';

const sides:Side[]=['north','east','south','west'];
const offset=(p:Point,side:Side,n:number):Point=>({x:p.x+axis[side][0]*n,y:p.y,z:p.z+axis[side][1]*n});
const extent=(d:Deck,side:Side)=>axis[side][0]?halfWidth(d):halfDepth(d);
const edge=(d:Deck,side:Side)=>offset(d,side,extent(d,side));
const level=(p:Point):Point=>({x:p.x,y:p.y+10,z:p.z});
const skin=(d:Deck,kind:Cover['kind'],rise=0):Cover=>({
  x:d.x,y:d.y+rise,z:d.z,kind,width:halfWidth(d)*2+1,depth:halfDepth(d)*2+1,
});

// 各地用同一套承载面，岔道朝向、溪谷的宽窄、上坡位置和路旁的屋舍分别取样。
const terrain={
  forest:{fork:'林间岔路',water:'松林溪谷',rock:'树根下的浅滩',peak:'林海坡顶',summit:'树冠瞭望台',hut:'护林小屋',length:[18,20,22]},
  clay:{fork:'窑边岔路',water:'白石溪谷',rock:'红土河岸',peak:'风蚀坡顶',summit:'风蚀岩台',hut:'看窑人的小屋',length:[19,21,23]},
  slate:{fork:'矿道岔路',water:'石板溪谷',rock:'碎石浅滩',peak:'黑岩坡顶',summit:'旧矿高台',hut:'矿工小屋',length:[18,21,23]},
};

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
  const run=2*Math.max(...banks.map(d=>crossesX?halfDepth(d):halfWidth(d)))+17;
  const flow:Side=crossing.side==='north'?'east':crossing.side==='south'?'west':crossing.side==='east'?'south':'north';
  return {x:low.x,y:low.y-2,z:low.z,bed:low.y-4,width:crossesX?low.width:run,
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
    search:for(const out of [side,opposite[side]]) for(const length of [span,10,8]) {
      const p=offset(d,out,8.5+depth/2);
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

function generate({s,layout,kit}:SceneWork,site:Site):Space|undefined {
  const ground=s.map.area.ground;
  const shape=terrain[ground as keyof typeof terrain]??terrain.forest;
  const key=address(layout.id,site.id+'/'+ground+'/'+site.template);
  const pick=pickFrom(key);
  const exits=routesFrom(s.map,site.id);
  const via=exits.find(e=>e.route.id===layout.via)??exits[0];
  const along=opposite[via?.from.side??pick(sides)];
  const flank=pick(sides.filter(side=>Math.abs(axis[side][0])!==Math.abs(axis[along][0])));
  const space=firstSpace(key,site.name,'wild'),entry=space.decks[0]!;
  // 营地、对峙九格与地区道路都接在入口这块空地上。地形起伏在空地外，常住范围不会蔓延到山后。
  entry.halfWidth=6;
  entry.halfDepth=5;
  const add=(id:string,name:string,p:Point,w:number,d:number)=>{
    const deck:Deck={...p,id,name,style:'wild',halfWidth:w,halfDepth:d,layout:{version:2,items:[],fallback:false}};
    space.decks.push(deck);
    return deck;
  };
  const next=(d:Deck)=>offset(d,along,pick(shape.length));
  const fork=add('fork',shape.fork,next(entry),pick([4,5,6]),pick([4,5]));
  const creek=add('creek',shape.water,next(fork),pick([4,5,6]),pick([4,5,6]));
  const bank=add('bank',shape.rock,next(creek),pick([4,5]),pick([4,5]));
  // 上层向溪岸外侧收窄，给下层留出露天台阶。梯口中心和下层的同一条边严格对齐。
  const higher=(d:Deck,id:string,name:string)=>add(id,name,level(d),
    axis[along][0]?pick([2,3]):halfWidth(d),axis[along][1]?pick([2,3]):halfDepth(d));
  const slope=higher(fork,'slope','近岸坡道'),ridge=higher(bank,'ridge','对岸桥头');
  const peak=add('peak',shape.peak,next(ridge),pick([5,6]),pick([5,6]));
  // 外缘与坡顶共用梯口，内缘退进，留下露天的来路和侧路。两次爬升各有真实平台。
  const run=pick([2,3]),sideSpan=pick([4,5]);
  const shelf=offset(level(peak),along,extent(peak,along)-run);
  const summit=add('summit',shape.summit,shelf,axis[along][0]?run:sideSpan,axis[along][1]?run:sideSpan);
  const back=pick([flank,opposite[flank]]);
  const road=(a:Deck,b:Deck):Link=>({...trail(a,b,along),broad:true});
  const bridge=road(slope,ridge);
  space.links.push(road(entry,fork),trail(fork,creek,along),road(creek,bank),
    ascent(fork,slope,flank,pick(['stairs','straight'])),bridge,
    ascent(bank,ridge,back,pick(['stairs','straight'])),road(ridge,peak),ascent(peak,summit,along,'straight'));
  // 屋门有时在溪边，有时藏在背坡。进出同一条通路不经过地区出口。
  const source=pick([creek,bank,peak]),toward=source===bank?opposite[back]:pick([flank,opposite[flank]]);
  const hut=shelter(key+'/hut',kit,offset(source,toward,pick([13,14,16])),opposite[toward],shape.hut);
  if (!hut) return;
  space.decks.push(hut);
  space.links.push(trail(source,hut,toward));
  space.covers=[span(bridge),skin(slope,'floor'),skin(ridge,'floor'),skin(summit,'floor'),skin(hut,'roof',9)];
  const features=kit.places.filter(p=>p.kind==='wild' && p.landmark);
  // 在低岸和高处读同一座路标。路标离开桥下轴线，让桥上和溪谷的视线都能落到它。
  // 路标底座保留一格，背后另给山口标塔留地。避开进屋的岔道、两层桥和溪床。
  const shore=source===creek?opposite[toward]:pick([flank,opposite[flank]]);
  for (const d of [fork,creek,bank,peak]) {
    const art=pick(features).landmark!;
    const step=pick([-2,2]),p=offset(offset(d,along,step),d===creek?shore:flank,d===creek?3:pick([-2,2]));
    d.marks=[{...p,role:'landmark',art,name:landmarks.get(art)!,front:offset(p,along,-Math.sign(step))}];
    if(d===creek) {
      const at=offset(edge(d,shore),along,step);
      space.barriers=[{...offset(at,shore,3),kind:'monument',width:3,depth:3,
        height:pick([7.92,9.36,10.8])}];
    }
  }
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

// nextLayout 已将地区种子、稳定场景、访问号和来路编入 id。这里不建立人物、委托或第二份遭遇。
export function buildWilderness(work:SceneWork) {
  for (const site of work.sites) {
    const space=generate(work,site);
    if (!space) return false;
    site.space=space;
    work.layout.origins[site.id]={x:0,y:0,z:0};
  }
  return true;
}
