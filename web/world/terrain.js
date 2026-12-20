import * as T from './three.module.js';
import {group,box,rock,rod,cylinder,batch} from './materials.js';
import {soilOrders} from './scene-catalog.js';
import {rise,sides,axes,widthOf,depthOf,grain,keyOf,contains,stableCode,gridFor} from './scene-assets/layout.js';
import {disposeSkin,edgePlots,edgeRocks,forestBackup,lowerDistrict,onSlope} from './scene-assets/fabric.js';
import {soil,wearing} from './scene-assets/soil.js';
import {fromPieces} from './scene-assets/library.js';

const vegetation=['TRE-01A','TRE-03A','TRE-08A'];

// 原件未到时使用现场独占的简化面。几何与材质随舞台回收，这里负责贴图。
// 已合批的原件和分块在 library.detach 时移出舞台，由各自工厂归还。
export function releaseTerrain(root) {
  root.traverse(o=>{if(o.userData.earthMap) o.material.map.dispose();});
}

// 只使用公开的触摸面、桩灯下的地面和已看见的实体基脚。中心与可点击格严格对齐。
// 同一平面相邻的砂土接到共同边界，外缘逐渐隐入暗处。楼梯、横档仍由实测踏面单独承托。
export function nightGround(root,pads,scene,seat,lit) {
  const cells=new Map(pads.filter(p=>!p.part).map(p=>[p.key,p]));
  if(seat?.remaining>0) for(const p of [seat.foot,...scene.space.marks]) {
    if(p.y!==seat.foot.y) continue;
    const key=keyOf(p);
    if(!cells.has(key)) cells.set(key,{...p,key});
    lit.add(key);
  }
  const origin=scene.frame?.origin??{x:0,z:0};
  const soil=['#76604a','#917657','#65503f','#887354','#705a46','#8e774f','#826b4c','#b79160'];
  const soot=['#414558','#494e64','#343949','#4a5169','#43485f','#3b4054','#3e4358','#717a8a'];
  for(const seen of [false,true]) {
    const palette=(seen?soil:soot).map(c=>new T.Color(c));
    const n=seen?20:12,positions=[],colors=[],indices=[];
    const zero={x:0,z:0};
    for(const p of cells.values()) {
      if(lit.has(p.key)!==seen) continue;
      const open=(dx,dz)=>!cells.has([p.x+dx,p.y,p.z+dz].join(','));
      const w=open(-1,0),e=open(1,0),s=open(0,1),b=open(0,-1);
      for(let iz=0;iz<n;iz++) for(let ix=0;ix<n;ix++) {
        const u=(p.x+origin.x)*n+ix,v=(p.z+origin.z)*n+iz;
        const stone=grain(zero,Math.floor((u+Math.sin(v*.42))/4),Math.floor(v/3),791);
        const g=grain(zero,u,v,stone);
        const distance=Math.min(w?ix:n,e?n-ix-1:n,s?n-iz-1:n,b?iz:n)/n;
        const alpha=Math.min(1,(distance+.074)*2.75+((g&255)/255-.53)*.43);
        if(alpha<=.13) continue;
        const tint=palette[g%41===0?7:stone%7];
        const k=(1+(g%23-11)*.023)*(p.known && !seen?.48:1)*(.57+.43*alpha);
        const x=p.x-.5+ix/n,z=p.z-.5+iz/n,y=p.y*rise;
        const i=positions.length/3;
        positions.push(x,y,z, x,y,z+1/n, x+1/n,y,z+1/n, x+1/n,y,z);
        for(let j=0;j<4;j++) colors.push(tint.r*k,tint.g*k,tint.b*k,alpha);
        indices.push(i,i+1,i+2,i,i+2,i+3);
      }
    }
    if(!indices.length) continue;
    const shape=new T.BufferGeometry();
    shape.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    shape.setAttribute('color',new T.Float32BufferAttribute(colors,4));
    shape.setIndex(indices);shape.computeVertexNormals();shape.computeBoundingSphere();
    const options={vertexColors:true,transparent:true,depthWrite:false};
    const finish=seen?new T.MeshStandardMaterial({...options,roughness:.92}):new T.MeshBasicMaterial({...options,toneMapped:false});
    finish.userData.finish='earth';
    const mesh=new T.Mesh(shape,finish);
    mesh.userData.temporary=true;
    mesh.userData.stakeGround=seen;
    mesh.raycast=()=>{};
    mesh.renderOrder=-3;
    root.add(mesh);
  }
}

function groundPatch(root,kind,deck,frame,env) {
  const order=soilOrders[kind],road=order.slice(0,-1)+'C';
  const portals=new Map();
  for(const e of deck.exits) portals.set(keyOf(e.gate),e.side);
  for(const l of env.links) {
    if (l.from!==deck.id && l.to!==deck.id) continue;
    const a=l.from===deck.id;
    const p=a?l.path[0]:l.path.at(-1),next=a?l.path[1]:l.path.at(-2);
    if (!next) continue;
    portals.set(keyOf(p),p.x===next.x?'north':'east');
  }
  const {far}=frame.detail;
  const width=widthOf(deck),depth=depthOf(deck);
  const hx=(width-1)/2,hz=(depth-1)/2;
  const origin=env.world(deck);
  const land=frame.make(order,'wild/ground',art=>{
    const grid=new T.Group(),used=new Set();
    for(let x=-hx;x<=hx;x++) for(let z=-hz;z<=hz;z++) {
      const p={x:deck.x+x,z:deck.z+z,y:deck.y};
      const pad=keyOf(p),side=portals.get(pad);
      const turn=side?sides.indexOf(side)%2:0;
      // 整个断面由 fabric 一次封边。这里保留原地表，禁止原件再叠加剪裁前的土壁。
      const faces='';
      const name=(side?road:order).replace('-','_')+'_1';
      used.add(name);
      const code=grain(env.origin,p.x,p.z);
      const tile=art.build(name,{variant:code&3,
        grid:[Math.round(origin.x+x),Math.round(origin.z+z)],turn,faces,scatter:!far && code%9===2,far});
      if (kind==='forest') tile.rotation.y=-turn*Math.PI/2;
      tile.position.set(x,0,z);
      grid.add(tile);
    }
    const top=soil(env,kind,deck);
    if(top.dress(grid)!==width*depth) throw Error('土坯顶面无法逐格重铺');
    const land=art.freezeStatic(grid,{byMaterial:true});
    const below=-new T.Box3().setFromObject(land).min.y;
    if(below>.25) land.scale.y=.25/below;
    const surface=new T.Group();
    surface.add(land);
    top.finish(surface);
    return fromPieces(surface,used);
  },{also:portals.size?[road]:[],reuse:[origin,width,depth,[...portals],far,env.trailheads],
    free:(node,art)=>{
      art.releaseFrozen(node.children[0]);
      const top=node.children[1];
      top.geometry.dispose();top.material.map.dispose();top.material.dispose();
    }});
  if (land) root.add(land);
  else {
    const earth=soil(env,kind,deck);
    for(let x=-hx;x<=hx;x++) for(let z=-hz;z<=hz;z++) earth.cell(x,0,z);
    const mesh=earth.finish(root);
    Object.assign(mesh.userData,{temporary:true,earthMap:true});
    box(root,'#554745',0,-.069,0,width,.135,depth,'stone');
  }
}

export function terrain(root,kind,deck,frame,env) {
  groundPatch(root,Object.hasOwn(soilOrders,kind)?kind:'slate',deck,frame,env);
}

// 只在退出场景的真实路端接一小段。街面延伸和桥板本身由共边层提供。
function routes(root,scene,env,frame) {
  const roads=[];
  for(const e of scene.exits) {
    if(e.kind!=='boundary') continue;
    const [dx,dz]=axes[e.side],g=e.gate;
    const gate=env.gates.find(a=>a.side===e.side && keyOf(a.origin)===keyOf(g));
    if(gate) {roads.push(gate.paving);continue;}
    const p={x:g.x+dx*1.5,z:g.z+dz*1.5,y:g.y};
    if (env.springs.some(a=>contains(a,p)) || env.onSpan(p)) continue;
    const bank=group(root,p.x,p.y*rise,p.z,Math.atan2(-dz,dx));
    const no=scene.ground==='forest'?'02':'01';
    const variant=grain(env.origin,g.x,g.z)&3,far=frame.detail.far;
    const road=frame.make('RTE-'+no+'A','wild/exit/'+e.exit,art=>
      art.build('RTE_'+no+'A_2',{variant,far}),{reuse:[variant,far,p]});
    if(road) bank.add(road);
    else box(bank,'#947263',0,-.069,0,2,.138,1,'stone');
    const bottom=env.base-g.y*rise;
    if(bottom<-.15) box(bank,'#685548',0,(bottom-.14)/2,0,2,-bottom-.14,1,'stone');
    roads.push({...p,width:dx?2:1,depth:dx?1:2});
  }
  return roads;
}

// 缺件也保留生长方向。树根在坡上，侧枝分三层，只有枯立木露出上枝。
function sapling(root,p) {
  const plant=group(root,p.x,p.y-.09,p.z,p.code%17);
  const h=(p.mature?3.83:1.98)+(p.code%17)*.041,r=p.mature?.91:.52;
  const pine=p.order==='TRE-01A',bare=p.piece===4;
  cylinder(plant,'#493736',0,h*.39,0,r*.05,r*.189,h*.81,'wood',7);
  for(let j=0;j<6;j++) {
    const a=j*2.399,x=Math.sin(a)*r,z=Math.cos(a)*r,y=h*(.41+j*.086);
    const reach=(p.piece===3?.53+Math.sin(a)*.32:.83)*(pine?1-j*.12:1);
    const end=[x*reach,y+h*.112,z*reach];
    rod(plant,'#493736',[0,y,0],end,r*(.111-j*.009),'wood');
    if(j<3) rod(plant,'#493736',[0,.35,0],[x*.43,0,z*.43],r*.109,'wood');
    if(bare) continue;
    if(pine) cylinder(plant,j%2?'#33453d':'#455245',x*.24,y+.15,z*.24,r*.046,r*reach,h*.31,'rock',7);
    else rock(plant,p.wet?'#425849':j%2?'#495338':'#34483d',...end,r*.78,h*.17,r*.71);
  }
  if(!bare) rock(plant,'#506045',0,h*.92,0,r*.63,h*.15,r*.66);
}

function undergrowth(root,t) {
  const stems=t.piece===4?3:t.piece===3?9:5;
  const height=t.order==='HER-13A'?.19:t.wet?.86:.39;
  for(let j=0;j<stems;j++) {
    const a=t.code+j*2.399,dx=Math.sin(a),dz=Math.cos(a),r=.09+j*.024;
    rod(root,j%3?'#62704c':'#97834e',[t.x+dx*r*.6,t.y-.04,t.z+dz*r*.6],
      [t.x+dx*r,t.y+height*(.48+(t.code+j)%5*.116)*(t.piece===4?.4:1),t.z+dz*r],.036,'cloth');
  }
}

function choosePlots(env,ground,plots,far) {
  const trees=[],herbs=[],areas=new Map();
  const wild=env.kind==='wild',rich=wild && ground==='forest';
  const cell=p=>[Math.floor((p.x+env.origin.x)/12),Math.floor((p.z+env.origin.z)/12)];
  const clear=(p,list,r)=>list.every(t=>Math.hypot(t.x-p.x,t.z-p.z)>=r);
  const limit=rich?(far?4:6):wild?(far?3:4):far?1:2;
  for(const p of plots) {
    const layer=cell(p),id=layer.join('/');
    if((areas.get(id)??0)>=limit || p.slope>.36 || p.distance<1.94 || !clear(p,trees,2.31)) continue;
    const order=p.wet?'TRE-04A':rich || !wild?vegetation[(p.code>>>7)%3]:
      p.distance>2.7 && (p.code>>>9)%5<3?(ground==='clay'?'TRE-08A':'TRE-01A'):
      soilOrders[ground].slice(0,-1)+'D';
    const mature=order.startsWith('TRE') && p.distance>=2.68 &&
      !env.layer.some(q=>contains(q,p,2.1)) && !env.solids.some(q=>contains(q,p,2.1)) &&
      clear(p,trees,3.68);
    if(!mature && !clear(p,trees.filter(q=>q.mature),3.05)) continue;
    areas.set(id,(areas.get(id)??0)+1);
    // 偏冠先给横枝多留一格，枯立木只在远离水边的背坡零星出现。
    const piece=!order.startsWith('TRE')?1:!mature?2:!p.wet && p.code%(wild && !rich?3:11)===0?4:
      p.distance>3.76 && !env.solids.some(q=>contains(q,p,3.55)) && (p.code&2)?3:1;
    trees.push({...p,order,layer,mature,piece});
  }
  areas.clear();
  for(const p of plots) {
    const layer=cell(p),id=layer.join('/');
    if((areas.get(id)??0)>=(far?2:4) || p.distance>3.31 || !clear(p,herbs,1.24) || !clear(p,trees,.83)) continue;
    const order=p.wet?'HER-11A':rich?(p.code&1?'HER-01A':'HER-02A'):'HER-13A';
    areas.set(id,(areas.get(id)??0)+1);
    const piece=p.distance<1.65 || p.slope>.37?4:p.distance>2.5 && p.code%3===1?3:1+((p.code>>>8)&1);
    herbs.push({...p,order,layer,piece});
  }
  return {trees,herbs};
}

// 每片树群持有本帧自己的实例缓冲。B5753 共享树型，不把上一个区段的一棵树搬来新位置。
// 水边、背坡和路肩共用同一高度场，根颈只埋很浅一层，不再用单独的格台垫高。
function grove(root,env,frame,plots,sections) {
  const groups=new Map(),far=frame.detail.far;
  for(const p of plots) {
    const key=[p.order,...p.layer].join('/');
    if(!groups.has(key)) groups.set(key,[]);
    groups.get(key).push(p);
  }
  for(const [key,list] of groups) {
    const p=list[0],order=p.order;
    const tree=order.startsWith('TRE'),stone=order.startsWith('GEO');
    const frozen=order==='TRE-08A' || stone;
    const site='rim/'+key;
    const node=frame.make(order,site,art=>{
      const sector=new T.Group();
      for(const plot of list) {
        const variant=(plot.code>>>5)&1;
        const part=art.build(order.replace('-','_')+'_'+plot.piece,{variant,far,scatter:false});
        part.position.set(plot.x,plot.y-(tree?.09:stone?.19:.036),plot.z);
        part.rotation.y+=plot.code%4*Math.PI/2;
        if(tree || !stone) part.scale.multiplyScalar(.78+plot.code%8*.043);
        sector.add(part);
      }
      return fromPieces(frozen?art.freezeStatic(sector,{byMaterial:true}):art.instanceStatic(sector),
        list.map(plot=>order.replace('-','_')+'_'+plot.piece));
    },{reuse:[far,list.map(p=>[p.x,p.y,p.z,p.code,p.mature,p.piece])],
      free:(node,art)=>frozen?art.releaseFrozen(node):art.releaseInstance(node)});
    const sector=group(root);
    sector.name=site;
    if(node) sector.add(node);
    else {
      const spare=group(sector);
      for(const t of list) {
        if(tree) sapling(spare,t);
        else if(stone) {
          rock(spare,'#736259',t.x,t.y-.03,t.z,.54,.61,.45);
          rock(spare,'#594f56',t.x+.36,t.y-.01,t.z+.17,.33,.25,.34);
        } else undergrowth(spare,t);
      }
      batch(spare);
    }
    if(tree || !stone) {
      sector.userData.wind={kind:tree?'tree':'herb',roots:list.map(t=>[t.x,t.y,t.z])};
    }
    for(const t of list)
      frame.record(sector,'grove',site+'/'+t.x+','+t.z,{x:t.x,y:t.y/rise,z:t.z},stone?'stone':'leaf');
    sections.push(sector);
  }
}

// 城镇失载时沿原宽度分割坡檐与墙身。野外按原林线留缺口，由背坡杉树补位。
function skylineBackup(parent,width,variant,seed) {
  const count=Math.max(1,Math.round(width/1.74));
  for(let j=0;j<count;j++) {
    if(variant===4 && Math.abs(j-(count-1)*.5)<.55) continue;
    const x=width*((j+.5)/count-.5),code=(seed>>>(j*3))%17;
    const h=(variant===3?4.31:variant===2?2.33:1.58)+code*.049,span=width/count;
    const g=group(parent,x,0,(code%5-2)*.14);
    box(g,'#574853',0,h/2,0,span-.07,h,1.23,'stone');
    const peak=variant===3?1.62:.74;
    for(const k of [-1,1]) {
      const slope=group(g,k*span/4,h+peak/2,0);
      slope.rotation.z=-k*Math.atan2(peak,span*.5);
      box(slope,'#433f4f',0,0,0,Math.hypot(peak,span/2)+.13,.105,1.53,'stone');
    }
    box(g,'#695558',span*.25,h+.24,-.21,.21,1.27,.28,'stone');
  }
}

// 三维中远层也以固定世界格取种，既不跟随取景角度，也不随邻段外包移动。
// 只在已知道路、房屋、水道和檐篷之外排入无门的屋脊或林梢，近侧由景深和让视分开。
function horizon(root,env,frame,scene,sections) {
  const {far}=frame.detail,town=env.kind==='town';
  const order=town?'FAR-01':'FAR-03';
  const center=env.world(scene.space.foot);
  const u=Math.floor(center.x/12),v=Math.floor(center.z/12);
  const salt=stableCode([scene.frame?.scene,scene.frame?.layout,order].join('/'));
  // 远处整排的瓦脊和林梢只作天际线。近一层在空地上逐座落台，不把远景厂件拉到脚边。
  const lots=[];
  const blocks=[...env.layer,...env.solids,...env.spans,...(env.lots??[]).map(l=>l.footprint)];
  const steps=far?3:4;
  for(let i=-steps;i<=steps;i++) for(let j=-steps;j<=steps;j++) {
    const a=(Math.floor(center.x/4.5)+i+.5)*4.5,b=(Math.floor(center.z/4.5)+j+.5)*4.5;
    const x=a-env.origin.x,z=b-env.origin.z;
    if(blocks.some(p=>contains(p,{x,z},town?2.31:2.89)) ||
      env.stream && contains(env.stream,{x,z},3) ||
      env.trailheads.some(g=>(x-g.x)*g.dx+(z-g.z)*g.dz>0 && Math.abs((x-g.x)*g.dz-(z-g.z)*g.dx)<3)) continue;
    lots.push([x,z,grain(env.origin,x,z,salt^0x9c92)]);
  }
  // 视野以外留给原来的天际层。按区块中心排序，单格步行不会让边缘的地块来回替换。
  const ux=Math.floor(center.x/4.5)+.5,uz=Math.floor(center.z/4.5)+.5;
  const distance=([x,z])=>(x+env.origin.x-ux*4.5)**2+(z+env.origin.z-uz*4.5)**2;
  lots.sort((a,b)=>distance(a)-distance(b) || a[2]-b[2]);
  lots.length=Math.min(lots.length,far?16:27);
  if(lots.length) {
    const site='horizon/below';
    const low=frame.fixed(site,[town,far,env.origin,env.base,lots],()=>lowerDistrict(env,lots,town,far),disposeSkin);
    low.name=town?'下城脊线':'背坡林簇';
    root.add(low);
    frame.record(low,'skyline',site,{x:lots[0][0],y:-6-env.origin.y,z:lots[0][1]},town?'stone':'leaf');
    sections.push(low);
  }
  const candidates=[];
  for(let i=-2;i<=2;i++) for(let j=-2;j<=2;j++) {
    if(!i && !j) continue;
    const a=(u+i)*12+6,b=(v+j)*12+6;
    const x=a-env.origin.x,z=b-env.origin.z;
    if(Math.hypot(a-center.x,b-center.z)<(town?14:16) ||
      lots.some(([l,r])=>Math.abs(l-x)<5.42 && Math.abs(r-z)<5.42) ||
      env.layer.some(p=>contains(p,{x,z},5.15)) || env.solids.some(p=>contains(p,{x,z},4.73)) ||
      env.stream && contains(env.stream,{x,z},5)) continue;
    const seed=grain(env.origin,x,z,salt);
    // 远景可斜置，不能只用树心排除岩床。把台肩半径算进留地，避免半片林坡穿过远壁。
    if(!town) {
      const radius=skylineWidth(false,skylineVariant(seed),seed)*.66;
      if(env.ridges.some(({box})=>contains(box,{x,z},radius))) continue;
    }
    candidates.push({a,b,seed,x,z,distance:i*i+j*j});
  }
  candidates.sort((a,b)=>a.distance-b.distance || a.seed-b.seed);
  for(const [k,{a,b,seed,x,z}] of candidates.slice(0,far?6:12).entries()) {
    const variant=skylineVariant(seed),site='horizon/'+a+','+b;
    const source=order.replace('-','_')+'_'+variant;
    const part=frame.make(order,site,art=>fromPieces(art.create(source,{seed}),[source]),
      {reuse:[seed,a,b,variant],free:(node,art)=>art.disposeGeometry(node)});
    // 地层接到同一世界标高。烟囱、塔和林冠各自按原件的底宽落座。
    const scale=skylineScale(seed);
    const y=(-3.5-env.origin.y)*rise+(seed>>>12)%7*.26,drop=y-env.base;
    const base=group(root,x,y,z,(seed%4)*Math.PI/2+(seed%17-8)*.017);
    const width=skylineWidth(town,variant,seed);
    const bed=group(base);
    if(town) {
      // 沿岸收成平台，在背阴面用错列扶壁和勒脚交代远城的重量。
      box(bed,'#493f4a',0,-drop/2,0,width,drop,2.26,'stone');
      box(bed,'#665963',0,-.11,0,width+.14,.22,2.41,'stone');
      const n=Math.ceil(width/2.36);
      for(let i=0;i<n;i++) for(const k of [-1,1]) {
        const h=drop*(.56+((seed>>>i)%5)*.067);
        box(bed,'#493f4a',width*((i+.5)/n-.5),-drop+h/2,k*1.24,.45,h,.78,'stone');
      }
    } else {
      // 岩坡向两侧收低，实体间交叠，兜住林隙下缘。
      // 椭圆上沿须兜住整排针林的四个角。固定树根接缝，失载替代林也落在同一圈台肩内。
      cylinder(bed,'#444947',0,-drop*.5,0,1,1.13,drop,'rock',12).scale.set(width*.625,drop,2.45);
      rock(bed,'#434944',width*.22,-drop*.7,.38,width*.37,drop*.73,1.73);
      rock(bed,'#40433c',-width*.26,-drop*.69,-.62,width*.34,drop*.74,1.61);
    }
    if(!part && town) skylineBackup(bed,width,variant,seed);
    if(!part && !town) {
      const grove=frame.fixed(site+'/backup',[width,variant,seed],()=>forestBackup(width,variant,seed),disposeSkin);
      if(grove) base.add(grove);
    }
    batch(bed);
    if(part) {
      part.scale.setScalar(scale);
      base.add(part);
    }
    base.userData.silhouette={order,variant,scale,anchor:{a,b},fallback:!part};
    base.traverse(m=>{if(m.isMesh) m.castShadow=false;});
    base.userData.farGround=true;
    base.userData.essential=k<4;
    frame.record(base,'skyline',site,{x,y:y/rise,z},town?'stone':'leaf');
    sections.push(base);
  }
}

const skylineVariant=seed=>[1,1,1,2,2,3,4,4][(seed>>>7)%8];
const skylineScale=seed=>1.06+(seed%5)*.032;
const skylineWidth=(town,variant,seed)=>
  (town?[7.58,5.99,1.56,3.68]:[7.43,8.49,3.85,6.89])[variant-1]*skylineScale(seed);

export function landscape(root,scene,env,frame,sections) {
  if (!env.allowed || scene.here.outdoor===false || !env.springs.length || !['town','wild'].includes(env.kind)) return;
  const roads=routes(root,scene,env,frame);
  const ground=Object.hasOwn(soilOrders,scene.ground)?scene.ground:'slate';
  const plots=edgePlots(env,frame.detail.far).filter(t=>!roads.some(r=>contains(r,t,.97)) &&
    !env.lots?.some(l=>contains(l.footprint,t,1.12)) &&
    !env.trailheads.some(g=>(t.x-g.x)*g.dx+(t.z-g.z)*g.dz>0 && Math.abs((t.x-g.x)*g.dz-(t.z-g.z)*g.dx)<1.13));
  const {trees,herbs}=choosePlots(env,ground,plots,frame.detail.far);
  const first=sections.length;
  sections.push(edgeRocks(root,plots.filter(t=>!trees.some(p=>Math.hypot(p.x-t.x,p.z-t.z)<.75)),frame.detail.far));
  grove(root,env,frame,[...trees,...herbs],sections);
  // 下层看桥，岸上的散石、草叶、树干和支承它们的坡面使用同一让视范围。
  if(env.stream && scene.frame?.abutments?.length) for(const node of sections.slice(first))
    node.userData.cutaway={kind:'span',span:env.stream.crossing};
  horizon(root,env,frame,scene,sections);
}

// 铺面碎边和季节性草木只占已公开的承载面。一个分块合为一张网，
// 在街区两侧以同一世界格为锚，预取带转为可见带时无需重造这张网。
function detailGeometry(cells,season,ground,compact) {
  const vertices=[],colors=[],indices=[];
  const tint=new T.Color();
  function face(a,b,c,d,color) {
    const i=vertices.length/3;
    vertices.push(...a,...b,...c,...d);
    tint.set(color);
    for(const f of [.73,1.07,1.13,.86]) colors.push(tint.r*f,tint.g*f,tint.b*f);
    indices.push(i,i+1,i+2,i,i+2,i+3);
  }
  function chip(x,y,z,length,width,angle,color,high=0) {
    const dx=Math.cos(angle),dz=Math.sin(angle);
    const q=(u,v,h=0)=>[x+dx*u-dz*v,y+h,z+dz*u+dx*v];
    face(q(-length*.53,0),q(.01,width*.56,high*.52),q(length*.52,0,high),q(.005,-width*.45,high*.46),color);
  }
  const clay=ground==='clay';
  for(const [x,y,z,code,kind,bare,corners,mass=1] of cells) {
    const road=kind==='street',meadow=kind==='meadow',edge=kind==='fringe'||meadow;
    const rand=()=>{seed=Math.imul(1664525,seed)+1013904223>>>0;return seed/4294967296;};
    let seed=code;
    if(road) {
      // 每格错半砖。砖缝窄于踏面高差，避免覆盖箭头、梯口或交互标记。
      for(let j=0;j<3;j++) {
        const dz=z-.5+j/3;
        const dx=x-.28+((Math.round(z)+j)&1)*.36;
        face([x-.5,y+.004,dz],[x-.5,y+.004,dz+.017],[x+.5,y+.004,dz+.017],[x+.5,y+.004,dz],0x514847);
        face([dx,y+.004,dz],[dx,y+.004,dz+.33],[dx+.014,y+.004,dz+.33],[dx+.014,y+.004,dz],0x635955);
        if(!compact) chip(dx+.051,y+.006,dz+.028,.104,.023,.05,0xab9580);
      }
    }
    if(!bare) continue;
    const at=(u,v)=>corners?onSlope({x,z,corners},u,v):y;
    if(kind==='track' || meadow) {
      // 细碎石和松针紧贴踩出的路。最高的叶尖仍低于一步，不给可走面加碰撞体。
      const count=compact?3:6;
      for(let i=0;i<count;i++) {
        const u=x+rand()*.84-.42,v=z+rand()*.84-.42;
        const a=rand()*Math.PI,r=.07+rand()*.17;
        const c=(clay?[0x824338,0x9b614e,0xd59969,0xcb8565]:
          ground==='forest'?[0x706240,0x947b47,0xb19a63,0x786847]:
          [0x645d65,0x847977,0xa4907a,0x807785])[(code+i)%4];
        chip(u,y+.006,v,r,r*.59,a,0x392e35);
        chip(u-.012,y+.009,v-.008,r*.92,r*.53,a,c,.029);
      }
    }
    if(edge && season!=='winter') {
      const straw=season==='autumn'||clay;
      const palette=straw?[0xbb693d,0xca8641,0xb5984d,0xe0bd69,0x867d47,0xaeb460]:
        season==='spring'?[0x516633,0x647d38,0x87a34c,0xa9be63,0x59895a,0x8ca151]:
        [0x3b5a38,0x466439,0x597442,0x6e913e,0x74953e,0x659152];
      const n=compact?5:8;
      const stalk=(meadow?.168:clay?.27:season==='summer'?.4:.35)*(.43+1.01*mass);
      const clusters=1+Math.floor((compact?3:6)*mass);
      for(let j=0;j<clusters;j++) {
        const u=x+rand()*.86-.43,v=z+rand()*.86-.43,o=at(u,v);
        const h=stalk*(.56+rand()*.61);
        const bloom=season==='spring' && (code+j)%13===1;
        for(let k=0;k<n;k++) {
          const a=k*2.399+rand()*.83;
          const dx=Math.cos(a),dz=Math.sin(a),length=h*(.43+rand()*.68);
          const lean=(.41+rand()*.94)*h;
          const w=(straw?.016:.034)+rand()*.034;
          const start=[u-.02*dx,o-.046,v-.02*dz];
          const m=[u+dx*lean*.27,o+length*.73,v+dz*lean*.27];
          const tip=[u+dx*lean*.72+.07,o+length,v+dz*lean*.72];
          const l=[m[0]-w*dz,m[1],m[2]+w*dx],r=[m[0]+w*dz,m[1],m[2]-w*dx];
          const tone=palette[(code+j+k)%palette.length];
          face(start,l,tip,r,tone);
          if(!compact && j%2===1 && k===1)
            chip(u+.023,o+.029,v,.36,.156,a,straw?0x775f37:0x576d3c,.04);
          if(bloom && k%2===0) {
            chip(...tip,.124,.082,a,clay?0xffc960:0xffebb7,.063);
            chip(...tip,.08,.067,a+1.35,clay?0xf49958:0xffce67,.037);
          } else if(!compact && straw && k===2) {
            face([tip[0]-.018,tip[1],tip[2]],[tip[0]+.023,tip[1],tip[2]],
              [tip[0]+.094,tip[1]+.16,tip[2]],[tip[0]+.03,tip[1]+.14,tip[2]],0xe9c47c);
          }
        }
      }
    }
    if(season==='autumn' && code%5!==0) {
      const count=edge?5:road?2:1;
      for(let i=0;i<count;i++) {
        const u=x+rand()*.82-.41,v=z+rand()*.82-.41;
        chip(u,at(u,v)+.013+i*.002,v,.076+rand()*.11,.045+rand()*.055,rand()*6,
          [0xbf6d35,0xe6a744,0x996044,0x964835][(code+i)%4],.012);
      }
    } else if(season==='winter' && edge) {
      const bark=clay?0x765442:0x66534b;
      const h=(meadow?.53:1)*(.12+(code%17)*.012);
      face([x-.019,y-.067,z],[x-.031,y+h,z-.024],[x-.013,y+h,z-.035],[x+.014,y-.055,z],bark);
      face([x-.022,y+h*.27,z],[x+.11,y+h*.65,z+.09],[x+.115,y+h*.59,z+.115],[x-.019,y+h*.19,z],bark);
    }
    if(!compact && code%3===1) chip(x-.34,at(x-.34,z-.26)+.01,z-.26,.064,.029,code%6,clay?0xae8265:0x928072);
  }
  const shape=new T.BufferGeometry();
  shape.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  shape.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  shape.setIndex(indices);shape.computeVertexNormals();shape.computeBoundingSphere();
  return shape;
}

// 槽位只持有此段公开地表的分区坐标和材质。几何仅为可见区与朝向预取区建立。
// 换分区时保留已绑定的受光、雨雪材质，刚离开两个区域的缓冲立即归还。
function districtSlot() {
  const material=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.86});
  material.userData.finish='earth';
  const mesh=new T.Mesh(new T.BufferGeometry(),material);
  mesh.receiveShadow=true;mesh.raycast=()=>{};
  return mesh;
}

export function districts(root,scene,env,frame,sections) {
  const {chunks=[],scene:id,layout}=scene.frame??{};
  if(!env.allowed || !chunks.length || !['town','wild'].includes(env.kind)) return;
  const cache=frame.fork(id,layout,'district');
  const bins=new Map();
  const size=chunks[0].size;
  const worn=env.kind==='wild'?wearing(env):null;
  function add(x,y,z,kind,open,shoulder) {
    const u=x+env.origin.x,v=z+env.origin.z;
    const code=grain(env.origin,x,z,stableCode(kind));
    const belt=.43+.24*Math.cos(u*.76+v*.52)+.23*Math.sin(v*1.18-u*.31)+.19*((code>>>6)%7)/7;
    let mass=Math.min(1,belt);
    if(kind==='floor' && worn) {
      const [track]=worn(x,y,z);
      mass=Math.min(.89,Math.max(0,belt*.94-track));
      kind=mass>.18 && code%5!==0?'meadow':'track';
      if(kind==='track' && code%4!==1) return;
    }
    if(kind==='floor' && code%6!==0) return;
    if(shoulder && (belt<.14 || env.kind==='town' && code%3===0)) return;
    const key=[Math.floor(u/size),Math.floor(v/size)].join(',');
    if(!bins.has(key)) bins.set(key,{list:[]});
    bins.get(key).list.push([u,(y+env.origin.y*rise),v,code,kind,open,
      shoulder?.corners.map(h=>h+env.origin.y*rise),mass]);
  }
  for(const p of gridFor(env).cells.values()) {
    if(!['street','floor'].includes(p.sheet.kind) || ['stone','timber'].includes(p.sheet.style)) continue;
    add(p.x,p.y*rise,p.z,p.sheet.kind,env.weatherAt(p).exposed);
  }
  for(const t of env.fringe?.fringe.values()??[]) {
    if(t.slope>.55 || t.distance>5.8 || env.solids.some(o=>contains(o,t,.29))) continue;
    if(env.lots?.some(l=>contains(l.footprint,t,.68))) continue;
    if(env.trailheads.some(g=>(t.x-g.x)*g.dx+(t.z-g.z)*g.dz>0 && Math.abs((t.x-g.x)*g.dz-(t.z-g.z)*g.dx)<.74)) continue;
    if(gridFor(env).stairs.some(s=>contains(s,t,.51))) continue;
    add(t.x,t.y,t.z,'fringe',true,t);
  }
  const season=scene.calendar?.season??'summer';
  const compact=frame.detail.compact,ground=scene.ground;
  for(const [key,slot] of bins) {
    const {list}=slot;
    list.sort((a,b)=>a[0]-b[0] || a[1]-b[1] || a[2]-b[2]);
    const mesh=slot.mesh=cache.fixed(layout+'/'+key,[list,season,ground,compact],districtSlot,
      n=>{n.geometry.dispose();n.material.dispose();});
    mesh.position.set(-env.origin.x,-env.origin.y*rise,-env.origin.z);
    if(env.stream && scene.frame?.abutments?.length) {
      mesh.userData.cutaway={kind:'span',span:env.stream.crossing};
      sections.push(mesh);
    } else delete mesh.userData.cutaway;
    root.add(mesh);
  }
  let previous,stats;
  frame.chunksFor=tiles=>{
    if(previous===tiles) return stats;
    previous=tiles;
    const active=new Map(tiles.map(t=>[[t.x,t.z].join(','),t]));
    let visible=0,preload=0;
    for(const [key,{list,mesh}] of bins) {
      const tile=active.get(key);
      mesh.visible=!!tile && !tile.preload;
      if(!tile) {
        if(mesh.geometry.hasAttribute('position')) {
          mesh.geometry.dispose();
          mesh.geometry=new T.BufferGeometry();
        }
        continue;
      }
      if(!mesh.geometry.hasAttribute('position')) {
        mesh.geometry.dispose();
        mesh.geometry=detailGeometry(list,season,ground,compact);
      }
      if(tile.preload) preload++;else visible++;
    }
    return stats={chunks:visible,preload};
  };
  frame.chunksFor(chunks);
}
