import * as T from './three.module.js';
import {group,box,rock,rod,cylinder,batch} from './materials.js';
import {soilOrders} from './scene-catalog.js';
import {rise,sides,axes,widthOf,depthOf,grain,keyOf,contains,stableCode,gridFor,ridgeCuts} from './scene-assets/layout.js';
import {skin,disposeSkin,edgePlots,edgeRocks,forestBackup,lowerDistrict,onSlope} from './scene-assets/fabric.js';
import {soil,wearing} from './scene-assets/soil.js';
import {fromPieces} from './scene-assets/library.js';
import {instantiate,disposeModel,modelSpec,kitRevision} from './scene-assets/models.js';
import {hd2dMaterial,disposeCityMaterial} from './scene-assets/city-kit-base.js';
import {promontory,wildBiome} from './landscape.js';
import {markRiver} from './water.js';

const vegetation=['TRE-01A','TRE-03A','TRE-08A'];

// 原件未到时使用现场独占的简化面。几何与材质随舞台回收，这里负责贴图。
// 已合批的原件和分块在 library.detach 时移出舞台，由各自工厂归还。
export function releaseTerrain(root) {
  root.traverse(o=>{
    if(o.userData.earthMap)o.material.map.dispose();
    if(o.userData.ownsFieldSurface){
      o.geometry.dispose();
      disposeCityMaterial(o.material);
      delete o.userData.ownsFieldSurface;
    }
  });
}

// 近处截面保留每个采样点的颜色，细节按世界轴连续取样。仅在三通道套件到位后
// 换掉初帧自带的颗粒材质，水面始终由水层接管。
function dressField(root,biome) {
  if(!kitRevision())return;
  root.traverse(o=>{
    const kind=o.userData.fieldSurface;
    if(!kind||o.userData.ownsFieldSurface)return;
    const mat=hd2dMaterial(kind);
    mat.vertexColors=true;
    mat.side=T.DoubleSide;
    const tread=o.userData.fieldTread;
    const gain=biome==='ice'?.94:tread?(biome==='forest'||biome==='slate'||biome==='fen'?1.44:1.13):.92;
    mat.color.setScalar(gain);
    o.material.dispose();
    o.material=mat;
    o.userData.temporary=false;
    o.userData.ownsFieldSurface=true;
  });
}

// 只使用公开的触摸面和灯桩自身的底座。中心与可点击格严格对齐。
// 同一平面相邻的砂土接到共同边界，外缘逐渐隐入暗处。楼梯、横档仍由实测踏面单独承托。
export function nightGround(root,pads,scene,seat,lit) {
  const rise=scene.frame?.metre?1:.36;
  const cells=new Map(pads.filter(p=>!p.part).map(p=>[p.key,p]));
  const base=seat?.remaining>0?keyOf(seat.foot):null;
  if(base && !cells.has(base)) cells.set(base,{...seat.foot,key:base});
  const origin=scene.frame?.origin??{x:0,z:0};
  const radius=seat?.radius??0;
  const smooth=value=>{
    const t=Math.min(1,Math.max(0,value));
    return t*t*(3-2*t);
  };
  const soil=['#76604a','#917657','#65503f','#887354','#705a46','#8e774f','#826b4c','#b79160'];
  const soot=['#414558','#494e64','#343949','#4a5169','#43485f','#3b4054','#3e4358','#717a8a'];
  // 插桩后脚座占据一格，规则从 litTiles 移去该格。用不接光的暖色底座衔接灯杆和泥地。
  const brass=new T.Color(3.6,1.86,.66);
  const bronze=base && soil.map(c=>new T.Color(c).multiply(brass));
  for(const seen of [false,true]) {
    const palette=(seen?soil:soot).map(c=>new T.Color(c));
    const n=seen?20:12,positions=[],colors=[],indices=[];
    const zero={x:0,z:0};
    for(const p of cells.values()) {
      if(lit.has(p.key)!==seen) continue;
      const mount=base && p.key===base;
      const open=(dx,dz)=>{
        const key=[p.x+dx,p.y,p.z+dz].join(',');
        return !cells.has(key) || seen && key!==base && !lit.has(key);
      };
      // 单看四条边会把相邻格的凹角照成直角。把斜对角缺格也计入距离，
      // 在公开格内收光，绝不向外扩展可见面或可点选的落脚点。
      const gaps=[];
      for(let dx=-1;dx<=1;dx++) for(let dz=-1;dz<=1;dz++)
        if((dx || dz) && open(dx,dz)) gaps.push([dx,dz]);
      for(let iz=0;iz<n;iz++) for(let ix=0;ix<n;ix++) {
        const u=(p.x+origin.x)*n+ix,v=(p.z+origin.z)*n+iz;
        const stone=grain(zero,Math.floor((u+Math.sin(v*.42))/4),Math.floor(v/3),791);
        const g=grain(zero,u,v,stone);
        const du=(ix+.5)/n-.5,dv=(iz+.5)/n-.5;
        let edge=1;
        const jitter=((g&255)/255-.5)*.092;
        for(const [dx,dz] of gaps) {
          const a=dx?.5-dx*du:0,b=dz?.5-dz*dv:0;
          // 相交的两条边分别衰减，角点比单边更暗。
          edge*=smooth((Math.sqrt(a*a+b*b)+jitter)/(seen?.46:.56));
        }
        // 暖光在桩边最实，单格宽的末梢只留微弱的反照。
        const range=seen && radius>0?Math.hypot(p.x+du-seat.foot.x,p.z+dv-seat.foot.z):0;
        const fall=seen && radius>0?smooth((radius*.94-range)/(radius*.76)):1;
        const alpha=seen?edge*edge*fall:edge;
        if(alpha<=.006) continue;
        const tint=(mount?bronze:palette)[g%41===0?7:stone%7];
        const k=(1+(g%23-11)*.023)*(p.known && !seen?.48:1)*(.32+.68*alpha);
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
    const options={vertexColors:true,transparent:true,depthWrite:true,alphaTest:.005};
    const finish=seen?new T.MeshStandardMaterial({...options,roughness:.92}):new T.MeshBasicMaterial({...options,toneMapped:false});
    if(seen) finish.name='earth/stake';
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

// 留出面向南侧默认机位的视线。锚在各承载面上，走动、缩放不重排林缘。
function southApproach(env,p) {
  return env.decks.some(d=>{
    const z=p.z-d.z-d.depth*.5;
    return z>0 && z<11 && Math.abs(p.x-d.x)<Math.min(5.6,d.width*.5)+.17*z;
  });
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
    const foreground=wild && order.startsWith('TRE') && southApproach(env,p);
    if(foreground && p.code%3!==0) continue;
    const mature=!foreground && order.startsWith('TRE') && p.distance>=2.68 &&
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

// library.begin 负责 loadKits 的共享引用和异步重绘。一个物种只借一个模型，按其材质槽
// 建立实例缓冲；固定分块先释放独占的缓冲，再归还共享几何与材质。
const prototypes=new WeakMap();
function modelBatch(id,rows,lod) {
  const source=instantiate(id,lod,{remap:finishes[id.slice(7)]});
  const result=new T.Group();
  if(!source) return result;
  prototypes.set(result,source);
  result.name=id;
  const pin=new T.Object3D(),matrix=new T.Matrix4();
  for(const part of source.children) {
    const mesh=new T.InstancedMesh(part.geometry,part.material,rows.length);
    part.updateMatrix();
    mesh.name=part.name;
    mesh.castShadow=part.castShadow && !id.includes('.grass.');
    mesh.receiveShadow=true;
    mesh.userData={...part.userData,noPick:true};
    mesh.raycast=()=>{};
    rows.forEach(([x,y,z,yaw,w,h,d],i)=>{
      pin.position.set(x,y,z);pin.rotation.y=yaw;pin.scale.set(w,h,d);pin.updateMatrix();
      mesh.setMatrixAt(i,matrix.multiplyMatrices(pin.matrix,part.matrix));
    });
    mesh.computeBoundingBox();mesh.computeBoundingSphere();
    result.add(mesh);
  }
  return result;
}
function freeBatch(node) {
  for(const mesh of node.children) mesh.dispose();
  const source=prototypes.get(node);
  if(source) {disposeModel(source);prototypes.delete(node);}
}

// 每种生态分别控制崖冠、近地簇、湿岸与远景。稀疏档仍保留第一层剪影。
const communities={
  forest:{crest:'mossFalls',forms:['buttressRoots','fernBed','fallenLog','mushroom'],bank:'bankRoots'},
  clay:{crest:'ochreCap',forms:['gullyKiln','ochreCap','scree','windTor'],bank:'ochreCap'},
  slate:{crest:'faultBand',forms:['basaltOrgan','scree','basaltColumn','strataRidge'],bank:'scree'},
  ice:{crest:'snowApron',forms:['snowCedar','iceShard','snowApron','tree.snowPine'],bank:'iceShard'},
  reef:{crest:'windTor',forms:['seaReef','windTor','bankRoots','scree'],bank:'seaReef'},
  fen:{crest:'mossFalls',forms:['fenSnag','bankRoots','fallenLog','fernBed'],bank:'bankRoots'},
  ruin:{crest:'roadRuin',forms:['roadRuin','mileStele','fernBed','wardLamp'],bank:'bankRoots'},
  ridge:{crest:'strataRidge',forms:['strataRidge','windTor','fireTent','scree'],bank:'scree'},
};
const finishes={
  ochreCap:{sandstone:'ochreCliff'},gullyKiln:{terracotta:'kilnTile'},
  basaltOrgan:{obsidian:'lavaGlass'},faultBand:{basalt:'slagSeam'},fallenLog:{wood:'splitLog'},
  roadRuin:{weatheredStone:'pilgrimSlab'},snowApron:{snow:'snowSpring'},snowCedar:{snow:'driftSnow'},
  seaReef:{granite:'mudShingle'},bankRoots:{bark:'splitLog'},
};

function habitat(env,biome,plots,far,foot,add) {
  const occupied=[],profile=communities[biome];
  const clear=(p,r)=>!occupied.some(q=>Math.hypot(q.x-p.x,q.z-p.z)<r+q.r);
  const near=plots.filter(p=>Math.abs(p.x-foot.x)<(far?13:19) && Math.abs(p.z-foot.z)<(far?13:19));
  // 世界格散列先定同一片坡上的大件，再按实尺半径筛掉压住开口、树冠和高低层通路的位置。
  const closest=p=>Math.floor(Math.hypot(p.x-foot.x,p.z-foot.z)/6);
  near.sort((a,b)=>closest(a)-closest(b) || a.code-b.code);
  function place(kind,p,scale) {
    const dimensions=modelSpec('nature.'+kind)?.dimensions;
    if(!dimensions) return false;
    const [width,height,depth]=dimensions;
    if(height*scale>2.4 && southApproach(env,p)) return false;
    const radius=Math.hypot(width,depth)/2;
    const k=Math.min(scale,(p.distance-.95)/radius,3.2/radius);
    if(k<scale*.59 || p.slope>(height<1?.28:.42)) return false;
    const r=radius*k+.16;
    if(!clear(p,r) || env.layer.some(q=>contains(q,p,r)) ||
      env.solids.some(q=>contains(q,p,r)) || env.trailheads.some(g=>
        (p.x-g.x)*g.dx+(p.z-g.z)*g.dz>0 && Math.abs((p.x-g.x)*g.dz-(p.z-g.z)*g.dx)<r+1.12)) return false;
    const a=Math.atan2(foot.x-p.x,foot.z-p.z);
    // 基座取本格低侧，长形物跨等高线放置。高差过大的地段只留原有碎屑。
    const heavy=['gullyKiln','roadRuin','fireTent','wardLamp','mileStele'].includes(kind);
    const yaw=heavy?Math.round(a/(Math.PI/2))*Math.PI/2+(p.code%13-6)*.036:
      Math.atan2(p.corners[0]-p.corners[3],p.corners[0]-p.corners[1])+(p.code%11-5)*.08;
    const floor=Math.min(...p.corners);
    add(kind,p,floor-Math.min(.14,height*k*.1),k,yaw);
    occupied.push({x:p.x,z:p.z,r});
    return true;
  }
  for(const [i,kind] of profile.forms.entries()) {
    const density=far?1:i===1?6:i===0?3:2;
    let n=0;
    for(const p of near) {
      if(i===0 && p.distance<2.6 || i>0 && (p.code>>>9)%4!==i) continue;
      if(place(kind,p,(i===1?.56:.69)+(p.code%13)*.018) && ++n>=density) break;
    }
  }
  let count=0;
  for(const p of near) if(p.wet && place(profile.bank,p,.58) && ++count>=(far?2:6)) break;
  return clear;
}

// 河面沿用规则端桥板的起止与高度，替换窄桥时同时收起旧栏、梁和桥脚。宽桥仍保留实测净空的拱券。
function trailBridges(root,env,frame,sections) {
  for(const original of [...root.children]) {
    const b=original.userData.span;
    if(!b || !env.stream || b.y!==env.stream.crossing.y || Math.min(b.width,b.depth)!==1) continue;
    const length=Math.max(b.width,b.depth);
    const id=length<=6?'nature.brookBridge':'nature.ropeBridge',spec=modelSpec(id);
    if(!spec?.mount?.clearWidth || length<5 || length>12) continue;
    const site='ford/'+keyOf(b);
    const bridge=frame.fixed(site,[kitRevision(),frame.detail.far],()=>instantiate(id,frame.detail.far?1:0)??new T.Group(),disposeModel);
    if(!bridge.children.length) continue;
    const support=group(root,b.x,b.y*rise,b.z,b.width>b.depth?0:-Math.PI/2);
    bridge.position.set(0,-spec.mount.deckY,0);
    bridge.scale.set(length/spec.dimensions[0],1,1.18/spec.mount.clearWidth);
    bridge.traverse(o=>{o.raycast=()=>{};});
    support.add(bridge);
    support.userData.cutaway={kind:'span',span:b,profile:'deck'};
    original.visible=false;
    sections.push(support);
    frame.record(support,'span',site,b,'wood');
  }
}

function nature(root,env,frame,scene,sections,trees,herbs,stones,plots) {
  const groups=new Map(),placed=new Set(),far=frame.detail.far;
  const biome=scene.wilderness?.terrainV4?.biome??wildBiome(scene.frame?.layout,scene.ground);
  const season=scene.calendar?.season,forest=biome==='forest';
  const snow=biome==='ice' || season==='winter' && scene.weather?.snow>.44;
  function add(kind,p,y,scale,yaw=(p.code%251)*.025) {
    const id='nature.'+kind;
    if(!modelSpec(id)) return;
    if(!groups.has(id)) groups.set(id,{rows:[],plots:[]});
    const {rows,plots}=groups.get(id);
    const stretch=Array.isArray(scale)?scale:[scale,scale,scale];
    rows.push([p.x,y,p.z,yaw,...stretch]);
    plots.push(p);
  }
  const foot=scene.space.foot;
  const nearby=t=>Math.abs(t.x-foot.x)<(far?15:23) && Math.abs(t.z-foot.z)<(far?15:23);
  // 随身灯不决定植株根位或遗迹朝向。进入同一承载面时从固定中心排布。
  const segment=env.links.find(l=>l.path.some(p=>keyOf(p)===keyOf(foot)));
  const anchor=scene.space.deck??segment?.path[Math.floor(segment.path.length/2)]??foot;
  const clear=habitat(env,biome,plots,far,anchor,add);
  const barren=['clay','slate','ridge','reef'].includes(biome);
  const exclude=(t,r)=>{
    if(clear(t,r)) return false;
    placed.add(t);
    return true;
  };
  // 保留错冠、枯立木和原生幼树。按树冠半径给路口和石阶留出视线。
  for(const t of trees.filter(nearby)) {
    if(exclude(t,t.mature?1.41:.6)) continue;
    if(barren && t.code%4!==0 && t.order.startsWith('TRE')) {placed.add(t);continue;}
    if(t.piece===4 || !t.order.startsWith('TRE') || !t.mature && t.code%3===0) continue;
    const pine=t.order==='TRE-01A' || !forest && !t.wet;
    const species=snow?'snowPine':t.wet || biome==='fen'?'willow':pine?'pine':
      season==='spring' && t.code%5===1?'sakura':'oak';
    const size=(t.mature?.59:.32)+((t.code>>>8)%17)*.009;
    const k=pine?size:Math.min(size,(t.distance-.34)/4.15);
    add('tree.'+species,t,t.y-.105,[k,size,k]);
  }
  for(const t of herbs.filter(nearby)) {
    if(exclude(t,.28)) continue;
    if((barren || snow) && t.code%3) {placed.add(t);continue;}
    const n=t.code>>>7;
    const small=t.piece===4 || t.distance<1.9;
    const species=t.wet?'reeds':!small && n%4===1?'bush.'+(1+(n>>>3)%4):
      !small && season==='spring' && n%4===2?'flowers.'+(1+n%3):
      'grass.tuft.'+(small?1:1+n%3);
    add(species,t,t.y-.044,(t.wet?.56:small?.72:.81)+.031*(n%8));
  }
  // 石头从已排除可走面、桥、屋舍和道路的坡格取样。水边在坡脚落一簇芦苇。
  for(const t of stones.filter(nearby).slice(0,far?17:42)) {
    if(exclude(t,.55)) continue;
    const large=t.distance>3.12 && t.slope<.44 && t.code%6===1;
    const size=large?'l':t.wet || t.code%3?'s':'m';
    const k=.64+.037*((t.code>>>9)%11);
    add('rock.'+size,t,t.y-(large?.38:size==='m'?.16:.072),k);
    if(t.wet && t.code%3===0 && !far) {
      const x=t.x+.27,z=t.z-.26;
      add('reeds',{...t,x,z},onSlope(t,x,z)-.061,.6+.018*(t.code%13));
    }
  }
  // 断层凸缘嵌回既有岩床外包内，朝向同一面崖壁。原有体量继续负责支承、挡雨与遮挡。
  for(const {box,tiers,seed} of env.ridges) {
    const [dx,dz]=axes[box.side],span=dx?box.depth:box.width,run=dx?box.width:box.depth;
    const crest=tiers.filter(t=>t.k===2);
    const kind=communities[biome].crest,size=modelSpec('nature.'+kind)?.dimensions;
    if(size) {
      const front=tiers.filter(t=>t.k===0);
      const ledge=front[Math.floor(front.length*.5)];
      const k=Math.min(1.08,(span-.38)/size[0],(run-.5)/size[2]);
      const p={x:box.x-dx*(run-size[2]*k-.28)*.5,z:box.z-dz*(run-size[2]*k-.28)*.5,code:seed};
      add(kind,p,ledge.y*rise+ledge.height-size[1]*k*.38,k,Math.atan2(-dx,-dz));
    }
    // 岩床本身参与碰撞和截雨，位置不动。朝向路口的装饰岩冠不再高出崖顶。
    const frontRidge=southApproach(env,box);
    const count=Math.max(1,Math.floor(span/4.9));
    for(let j=0;j<count;j++) {
      const u=(j+.5)/count-.5,p=crest[Math.floor((u+.5)*crest.length)];
      if(!p) continue;
      const cap=p.y*rise+p.height;
      const h=Math.min(box.height*.77,2.81+((seed>>>j)%7)*.23);
      const q={x:box.x-u*span*dz,z:box.z+u*span*dx,code:p.code};
      add('cliff.'+(snow?3:biome==='clay'?2:1),q,cap-h*(frontRidge?1:.86),
        [.93*span/count/7.2,h/3.47,.89*run/4.1],Math.atan2(-dx,-dz));
    }
  }
  for(const [id,{rows,plots}] of groups) {
    const site='rim/'+id;
    const sector=frame.fixed(site,[kitRevision(),env.layoutVersion,env.fingerprint,rows,far],()=>modelBatch(id,rows,far?1:0),freeBatch);
    if(!sector.children.length) continue;
    const tree=id.includes('.tree.') || id==='nature.snowCedar';
    const herb=/^nature\.(bush\.|grass\.|flowers\.|fernBed|reeds|mushroom)/.test(id);
    const stone=!tree && !herb;
    if(!stone) sector.userData.wind={kind:tree?'tree':'herb',roots:rows.map(p=>p.slice(0,3))};
    root.add(sector);sections.push(sector);
    for(const [i,p] of plots.entries()) {
      placed.add(p);
      const [x,y,z]=rows[i];
      frame.record(sector,'grove',site+'/'+i,{x,y:y/rise,z},stone?'stone':'leaf');
    }
  }
  return placed;
}

// 边角枝叶在透视镜头前分两层落位，随着转镜和步行稍有视差。主角、脸部、落脚提示
// 与战斗格优先。该组不进入导航、天气遮挡表、拾取或阴影图。
export function foreground(stage,frame,env,scene) {
  if(!env.allowed || env.kind!=='wild' || !scene.here.outdoor || frame.detail.far || frame.detail.combat) return;
  const pieces=[];
  const field=scene.wilderness?.terrainV4;
  const seed=field?stableCode(scene.frame.layout+'/'+field.biome):0;
  const upper=field?.banks>=3;
  const highCorner=upper&&/\.(archSpandrel|eaveCorner)$/.test(field?.frame);
  const flip=field&&((seed>>>3)&1)?-1:1;
  for(const side of [-1,1]) {
    if(field?.biome==='forest'&&upper&&side*flip===1)continue;
    if((field?.biome==='clay'||field?.biome==='ridge')&&(!highCorner||side*flip<0))continue;
    const id=highCorner?field.frame:side*flip===1?'nature.frame.leaves':'nature.frame.branch';
    if(!modelSpec(id)) continue;
    const item=frame.fixed('foreground/'+id,[kitRevision(),env.layoutVersion,env.fingerprint],()=>instantiate(id)??new T.Group(),disposeModel);
    if(!item.children.length) continue;
    item.traverse(o=>{
      o.layers.set(2);o.userData.noPick=true;o.userData.layer='foreground';
      o.castShadow=o.receiveShadow=false;o.raycast=()=>{};
    });
    stage.add(item);pieces.push({side,item});
  }
  if(!pieces.length) return;
  const biome=scene.wilderness?.terrainV4?.biome??wildBiome(scene.frame?.layout,scene.ground);
  const forest=['forest','fen'].includes(biome);
  return {update({center,angle,w,h,lens,hint},camera,faces) {
    const drift=Math.sin(center.x*.26+center.z*.17+angle*2);
    for(const {side,item} of pieces) {
      item.visible=!hint && w>h && !faces.some(f=>f.bottom>h*.7 && (side<0?f.left<w*.23:f.right>w*.77));
      if(!item.visible) continue;
      const t=field?((seed>>>(side===1?7:16))%29)/28:.5;
      const distance=(side*flip===1?5.64:7.27)-.65*lens+1.1*(t-.5);
      const hh=distance/camera.projectionMatrix.elements[5],hw=hh*camera.aspect;
      const extent=hh*(forest?.245:['ice','reef','slate','clay'].includes(biome)?.105:.18)*(1-.13*lens)*(.81+.38*t);
      const y=highCorner?1.33:-((side===1?1.48:1.53)+.19*(t-.5));
      item.position.set(hw*(side*(1.03+(t-.5)*.19)+drift*.052),hh*y,-distance);
      item.position.applyMatrix4(camera.matrixWorld);
      item.quaternion.copy(camera.quaternion);
      item.rotateY(side>0?Math.PI-.15:.08);item.rotateZ(.055*drift*side);
      item.scale.setScalar(highCorner?hh*.21:extent);
    }
  }};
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

// 与 cutBank 的第 15 站共边。再过两道弯才沉入雾底。只延长已公布水口的背景，
// 末端不放路、可交互的点或新渡口。碎石岸从水下接到崖脚底板。
function valleyMouth(w,origin,base) {
  const [dx,dz]=axes[w.flow],end=(dx?w.width:w.depth)/2+15;
  const half=(dx?w.depth:w.width)/2,H=(w.y-w.bed)*rise,bed=base-w.y*rise-.2;
  const lip=Math.min(.34,H*.45);
  const root=new T.Group(),bank=skin(origin,'cliff'),river=skin(origin,'water');
  root.position.set(w.x,w.y*rise,w.z);
  root.rotation.y=Math.atan2(-dz,dx);
  for(const sign of [-1,1]) {
    let last;
    const phase=grain(origin,sign,0)%209*.03;
    for(let i=0;i<=34;i++) {
      const t=i/34,swirl=Math.sin(i*.21+phase);
      const fade=T.MathUtils.smoothstep(t,.72,1);
      const axis=sign*(3.4+5*(1-Math.cos(i*.139))+.75*swirl*t);
      const reach=half*(1-.76*fade+.12*t*Math.sin(i*.37));
      const h=bed*fade;
      const at=(v,y)=>[sign*(end+i),y,axis+v];
      const row=[at(-reach,h),at(reach,h),at(-reach,h-H),at(reach,h-H)];
      for(const side of [-1,1]) {
        const shelf=reach+.5+t*(1+.8*Math.cos(i*.79+side));
        const rim=h+lip+.15*t*swirl;
        row.push(at(side*(reach-.045),h-.046),at(side*shelf,rim),
          at(side*(shelf+1.15+t),rim+.16),at(side*(shelf+2+t),bed));
      }
      if(last) {
        const strip=(mat,a,b,color,plane='y')=>mat.quad(last[a],last[b],row[b],row[a],color,plane,1-t*.55);
        strip(river,0,1,0x324963);
        strip(bank,2,3,0x323644);
        for(const j of [4,8]) {
          strip(bank,j===4?2:3,j,0x474651,'z');
          strip(bank,j,j+1,0x655f52);
          strip(bank,j+1,j+2,0x4c5146);
          strip(bank,j+2,j+3,0x373743,'z');
        }
      }
      last=row;
    }
  }
  bank.finish(root).castShadow=false;
  river.finish(root).castShadow=false;
  return root;
}

// 阴影与雾两个通道共享岩脚。最低层的断面向外摊开并压到谷底以下，
// 给倾斜观察时可见的岩台与崖顶模型一条连续的碎石裙边。
function talus(env) {
  const root=new T.Group(),face=skin(env.origin,'cliff');
  for(const ridge of env.ridges) {
    const {box}=ridge,[dx,dz]=axes[box.side];
    const cuts=ridgeCuts(ridge,0);
    const span=dx?box.width:box.depth;
    const station=(u,v,h)=>[box.x-dz*u+dx*v,h,box.z+dx*u+dz*v];
    let last;
    for(const p of cuts) {
      const spread=(p.code%11)*.056;
      const low=env.base-.22,h=Math.min(p.high-.24,box.y*rise+.48+spread);
      const row=[station(p.u,p.front+.71,h),station(p.u,-span*.5+.09,low),
        station(p.u,span*.5-.09,low),station(p.u,p.back-.71,h)];
      if(last) for(const j of [0,1,2]) face.quad(last[j],row[j],row[j+1],last[j+1],
        j===1?0x36313a:p.code%2?0x655c5b:0x5f5454,dx?'x':'z',.87);
      if(p===cuts[0] || p===cuts.at(-1)) face.quad(...row,0x5c5253,dx?'z':'x',.84);
      last=row;
    }
  }
  face.finish(root);
  return root;
}

// 主山体使用有深度写入的连续法线网格。林梢、剥落的崖带和残垣各自扎在取样点，
// 远雾交给场景已有的高度雾通道，不在大网格上叠几层无深度的透明色。
const ranges={
  // 基底材质、背阴/岩层/脊顶/植被、脊高、横坡尺度、输沙方向
  forest:['lichenRock',0x252f35,0x59694c,0xa2a365,0x577e54,7.6,1.12,.43],
  clay:['strataRock',0x4f2630,0x9e4630,0xcd6d46,0x9a643d,11.6,.76,1.08],
  slate:['blackwellShale',0x252238,0x645969,0xa89681,0x656049,12,.87,-.48],
  ice:['snowSlush',0x33425e,0x7697ab,0xc3d5e6,0x466474,12.8,1.08,-1.28],
  reef:['tidalWet',0x1c3947,0x496666,0xbd986b,0x698452,5.8,1.46,.12],
  fen:['sylvaneMossFoot',0x183137,0x496145,0x96804e,0x82a34b,4.6,.91,.75],
  ruin:['blackwellDampFoot',0x2c293d,0x5d634d,0xb49c78,0x56845b,8.2,1.41,1.57],
  ridge:['strataRock',0x29283e,0x756367,0xb39b7e,0x465855,15.1,.72,-.77]
};
function releaseValley(root){
  disposeSkin(root);
  for(const child of root.children)if(child.userData.mountain){
    child.geometry.dispose();
    disposeCityMaterial(child.material);
  }
}

function mountainField(scene,env,salt) {
  const {deck,landings,links,foot}=scene.space;
  const {biome,banks=0}=scene.wilderness.terrainV4;
  // 遗庭仅芦岸分支有浅池。与 landscape.js 共享水位，保留遗庭原山形。
  const reedPool=biome==='ruin'&&scene.wilderness.terrainV4.frame?.endsWith('.reedFront');
  const wet=biome==='fen'||biome==='reef',tide=(reedPool?-.116:-.64)-env.origin.y;
  const upper=banks>=3,fen=biome==='fen';
  const [finish,shade,rockColor,summit,leaf,relief,scale,turn]=upper&&biome==='ridge'
    ?['lichenRock',0x1f3038,0x58604e,0xc0ac75,0x789253,10.3,1.21,.69]:
    !upper&&biome==='clay'?['ochreCliff',0x45242a,0x95402d,0xcf7148,0x9e643d,8.4,1.27,-.82]:
    upper&&biome==='forest'?['sylvaneMossFoot',0x32271f,0x796944,0xaeba72,0x97a554,5.3,.89,-.31]:
    ranges[biome];
  const mesa=biome==='clay'&&!upper,meadow=biome==='ridge'&&upper;
  const alpine=biome==='ridge'||biome==='ice',quarry=biome==='slate'||biome==='clay';
  // 刃脊按断层纵、横和两条斜向展开；积雪侧坡则随风口连续偏转。
  const wind=biome==='ridge'?(banks%4)*Math.PI/4:biome==='ice'?(banks-2.5)*.29:0;
  const phase=(salt%6283)*.001,yaw=turn+wind+((salt>>>13)%1024/1024-.5)*Math.PI;
  const dx=Math.cos(yaw),dz=Math.sin(yaw);
  const fault=(salt>>>5)%37+42,spurSide=(salt&8)?1:-1;
  const sources=[],buttresses=[];
  for(const d of [deck,...landings])if(d)sources.push([d.x,d.z,d.y,d.halfWidth,d.halfDepth]);
  const mark=scene.wilderness.landmark;
  if(mark){
    const p=promontory(mark.foot,mark.front);
    sources.push([p.x,p.z,p.y,3,3]);
  }
  for(const l of links){
    if(!l.curve)continue;
    const r=l.curve.width*.5;
    const depth=l.curve.over==='gap'?4:l.curve.over?2:0;
    // 陡降路与开阔索桥两侧留出错开的高脊。由同一条路的上下口决定脊顶，
    // 两端观察到的山势一致；峰脚的收分在下方按全部通道的净宽统一裁定。
    const start=l.path[0],end=l.path.at(-1),drop=Math.abs(start.y-end.y);
    const key=stableCode(l.from+'/'+l.to+'/'+salt);
    for(const side of [-1,1]){
      const flank=side>0?.29+(key%21)*.01:.58+((key>>>9)%18)*.01;
      const plunge=alpine&&drop>4&&!l.curve.over;
      const t=plunge&&start.y>end.y?1-flank:flank;
      const i=Math.round((l.path.length-1)*t),p=l.path[i],{nx,nz}=l.curve.sections[i];
      const offset=side*(r+(wet?5.24:plunge?3.53:alpine?4.38:6.2)+((key>>>3)%17)*.09);
      const height=Math.max(start.y,end.y)+(alpine?4.8:wet?.35:2.83)+1.54*Math.sin(key+side);
      buttresses.push({x:p.x+offset*nx,z:p.z+offset*nz,nx,nz,
        high:height,extent:6.63+Math.min(5.1,drop*.74),side});
      if(plunge){
        const j=Math.round((l.path.length-1)*(1-t)),q=l.path[j],section=l.curve.sections[j];
        // 陡坡背面另起一段断脊，留下鞍口，让远处的峰不与下坡路一起沉进雾里。
        const reach=offset*(1+.16*side);
        buttresses.push({x:q.x+reach*section.nx,z:q.z+reach*section.nz,nx:section.nx,nz:section.nz,
          high:height+1.23,extent:6.82,side});
      }
    }
    for(let i=0;i<l.path.length;i+=2){
      const p=l.path[i];
      sources.push([p.x,p.z,p.y-depth,r,r]);
    }
  }
  const cx=Math.round((foot.x+env.origin.x)/3)*3-env.origin.x;
  const cz=Math.round((foot.z+env.origin.z)/3)*3-env.origin.z;
  const clamp=t=>Math.min(1,Math.max(0,t));
  const ease=t=>{const v=clamp(t);return v*v*(3-2*v);};
  const band=(t,l,w)=>1-ease(Math.abs(t-l)/w);
  // 低路切出沟底，高路向两岸延伸分水脊。只为已公开的当前落脚面保留转镜仰角，
  // 避免山脚一条低路把整座对峰削平。过桥时沿着脚下的真实高度过渡。
  const focus=deck??foot;
  function sample(x,z){
    let min=Infinity,sum=0,total=0,ceiling=Infinity,divide=-Infinity;
    const viewLimit=focus.y+.412*Math.hypot(
      Math.max(0,Math.abs(x-focus.x)-(focus.halfWidth??0)),
      Math.max(0,Math.abs(z-focus.z)-(focus.halfDepth??0)));
    for(const [u,v,h,w,d] of sources){
      const a=Math.max(0,Math.abs(x-u)-w),b=Math.max(0,Math.abs(z-v)-d);
      const r2=a*a+b*b;
      const weight=1/((60+r2)*(60+r2));
      total+=weight;sum+=h*weight;
      min=Math.min(min,r2);
      const distance=Math.sqrt(r2);
      // 桥底保留净空，实体路外的坡脚向上接入路肩。限制始终取所有可见通路的下包络。
      ceiling=Math.min(ceiling,h-2.87+.45*distance+(alpine?1.19:.23)*r2);
      divide=Math.max(divide,h-.15*distance);
    }
    const y=total?sum/total:foot.y;
    const dist=Math.sqrt(min);
    const u=((x+env.origin.x)*dx+(z+env.origin.z)*dz)/scale;
    const v=(z+env.origin.z)*dx-(x+env.origin.x)*dz;
    const drift=Math.sin(.13*v+phase+.55*Math.sin(.19*u));
    const rib=Math.cos(.35*u+.12*v+phase+1.45*drift);
    const fold=Math.sin(.117*u+phase+1.47*Math.cos(v*.119));
    const seam=Math.sin(.89*u-.19*v+.95*drift)*Math.cos(.68*v+phase);
    const talus=.48*seam+.21*Math.cos(1.6*u+.83*v+phase);
    // 同一断层上先定主峰、鞍口和偏轴的副峰，再由侧脊向两侧分水。
    // 近、中、远坡沿不同方向切过等距线，路口的高度上限不直接充当山顶。
    const spine=u+3.8*drift+2.15*Math.sin(.061*v+phase);
    const crest=Math.abs(Math.sin(spine*Math.PI/fault+phase));
    const saddle=.5+.5*Math.cos(v*.154+.054*spine+phase);
    const flank=Math.abs(Math.sin(.189*(v+spurSide*.76*u)+phase+drift));
    const peak=(1-crest)**1.43*(.41+.59*saddle);
    const spur=(1-flank)**1.62*(.46+.54*crest);
    const fore=band(dist+1.16*rib+.77*drift,6.65,5.4);
    const mid=band(dist+2.45*fold+2.27*drift,14.9,8.3);
    const far=ease((dist-14+2.8*rib)/12);
    const ledge=.29*fold+.23*rib+.19*drift;
    let ridge=.34+.67*peak+.36*spur+.38*ledge;
    if(alpine)ridge=.29+.95*peak+.51*spur+.24*ledge;
    if(biome==='clay')ridge=.28+.65*ease((ridge-.34)/.41)+.085*seam;
    if(biome==='slate'||biome==='ruin')ridge=.21*Math.floor(4*ridge)+.16*spur+.12*fold+.13;
    if(wet)ridge*=biome==='reef'?.9:.76;
    const gain=ease(dist/4.5);
    const coarse=.91*drift+1.36*rib+talus;
    const range=relief*(fore*(.32+.21*ledge+.14*spur)+mid*(.24+.53*ridge)+far*(.38+.81*ridge));
    const uplift=ease((dist-2.05)/3.7)*(alpine?.95:quarry?.76:.43);
    const terrace=meadow?fore*(1.95+1.48*rib)+mid*2.45:
      alpine?fore*(2.1+1.72*fold)+mid*(1.73+2.22*drift):0;
    const shallows=wet?1.17*ease((dist-2.3)/3.9)*(.78+Math.cos(.38*u+.21*v+drift)):0;
    let bed=wet?tide-2.32+range+coarse*.67+shallows:
      y+(divide-y)*uplift-4.64+gain*(1.51+coarse)+range+terrace;
    for(const p of buttresses){
      const a=x-p.x,b=z-p.z;
      const run=(a*p.nz-b*p.nx)/p.extent;
      if(Math.abs(run)>1.2)continue;
      const cross=(a*p.nx+b*p.nz+.91*drift+1.21*p.side*run)/(wet?2.93:4.39);
      const width=Math.hypot(run,cross);
      if(width>1.28)continue;
      const ridge=p.high-(wet?1.46:alpine?3.28:2.12)*width+coarse*.64;
      bed+=ease((1.28-width)/.73)*Math.max(0,ridge-bed);
    }
    if(!wet&&!alpine)bed+=gain*(.86+1.24*mid+1.55*far);
    if(meadow||mesa){
      // 薄层草甸和断墙所在的台地，崖壁按同一倾角露出，保留层顶平台。
      const depth=mesa?2.82:1.74,tilt=.067*v+.28*drift;
      const h=(bed-tilt)/depth,step=Math.floor(h);
      const bench=(step+ease((h-step-.32)/.36))*depth+tilt;
      bed+=gain*(bench-bed)*.87;
    }
    // 软化高山限高处的截面。坳谷留给碎石、松林与风化的次级脊线。
    const cap=Math.min(ceiling,viewLimit-.74);
    const erosion=.42*(1-rib)+.62*(1-flank)+.61*(1-saddle)+.49*(1-seam);
    const low=Math.min(cap,bed);
    let level=low-gain*(.52*erosion+1.16/(1+Math.abs(cap-bed))+
      (alpine?.92:.34)*(1+Math.sin(.63*u+.34*v+rib)));
    if(wet){
      // 岸间淤积出细长的泥脊，主槽穿过浅滩；不抬高桥底和近岸脚面。
      const eddy=Math.sin((upper?.78:.48)*u+.26*v+phase+1.51*drift+.56*rib);
      const bank=tide+(fen?.14:-.24)+(fen?.52:.79)*eddy+.26*fold+.21*seam;
      const fill=ease((dist-1.48)/2.57)*(1-far);
      level+=fill*Math.max(0,Math.min(cap,bank)-level);
    }
    return {x,z,y:level,headroom:viewLimit-level,dist,rib,fold,drift,seam,far,mid,fore,crest,spur,saddle};
  }
  function build(){
    const root=new T.Group(),brush=skin(env.origin,'sprig'),scarp=skin(env.origin,'cliff');
    const positions=[],uv=[],colors=[],indices=[],color=new T.Color();
    const shadow=new T.Color(shade),lit=new T.Color(summit),stone=new T.Color(rockColor);
    // 中间 36 米每格 75 厘米，外扩至 192 米；共用索引与法线，远坡节省的面数用于崖棱和林线。
    const extent=i=>{
      const d=Math.abs(i);
      return Math.sign(i)*(d<=24?d*.75:d<=36?18+(d-24)*1.5:36+(d-36)*5);
    };
    // 山脚的片岩沿断层成片剥落，侧翼延伸进母岩。与主脊合并后统一求法线，
    // 用相同的岩层材质连续覆盖岩足、风化面和斜坡，不另摆一排独立石柱。
    const spurs=[];
    function ledge(p,seed,h,r,wall,shelf){
      const reef=shelf!==undefined;
      const a=shelf??(yaw+.63*p.drift+.27*Math.sin(seed)),dx=Math.cos(a),dz=Math.sin(a);
      const n=14,base=positions.length/3,lean=(seed&4?1:-1)*(reef?.11:.49);
      const index=(i,j)=>base+j*n+i%n;
      for(let j=0;j<=4;j++)for(let i=0;i<n;i++){
        const t=i*Math.PI*2/n,c=Math.cos(t),s=Math.sin(t);
        const ripple=Math.cos(3*t+seed)+.45*Math.sin(5*t-seed);
        const fracture=wall?.99+.013*ripple:1+.16*ripple;
        const scale=reef?[1.18,1.07,.98,.87,.62][j]:wall?1.16-.081*j:
          mesa||meadow?[1.45,1.09,.95,1.04,.84][j]:[1.62,1.21,.88,.54,.19][j];
        const u=scale*fracture*c*(wall?1.88:1.58)+lean*j*.34;
        const v=scale*fracture*s*(wall?.27:.79);
        const x=p.x+r*(u*dx-v*dz),z=p.z+r*(v*dx+u*dz);
        const step=reef?.076*ripple+.13*c:wall?.13*Math.floor(2*ripple):.14*ripple+.3*c*lean+.08*s;
        const y=p.y+(j?h*((j-1)*.28+step)-.18:-1.61*r-1.58);
        const k=.39+(j*.11)+.17*ripple+.17*Math.sin(seed+i*2.38);
        color.copy(shadow).lerp(stone,clamp(k*1.51)).lerp(lit,clamp(k-.46));
        color.multiplyScalar(.92+.35*p.fore+.39*k);
        positions.push(x,y,z);
        uv.push((x+env.origin.x+u*.3)/2.6,(z+env.origin.z+y*.83)/2.6);
        colors.push(color.r,color.g,color.b);
        if(j)indices.push(index(i,j-1),index(i,j),index(i+1,j),
          index(i+1,j),index(i+1,j-1),index(i,j-1));
      }
      for(let i=1;i<n-1;i++)indices.push(index(0,4),index(i+1,4),index(i,4));
    }
    // 陡降段的两片山嘴嵌进横断面外侧。向内伸出的鹰嘴只在净空以上，
    // 两侧峰顶前后错开，中间露出下层的路面与鞍部。
    function crags(l){
      const p=l.path[0],q=l.path.at(-1),drop=Math.abs(p.y-q.y);
      if(!alpine||meadow||l.curve?.over||!l.curve||drop<4.6)return;
      const phase=stableCode(l.from+'/'+salt)%628/100;
      for(const side of [-1,1]){
        const t=(side>0?.45:.162)+.052*Math.sin(phase+side);
        const k=Math.round((l.path.length-1)*(p.y>q.y?1-t:t));
        const {x,y,z}=l.path[k],{nx,nz,width}=l.curve.sections[k];
        const reach=width*.5+2.36;
        const a=x+nx*side*reach,b=z+nz*side*reach;
        const ground=sample(a,b),h=Math.min(ground.y+ground.headroom-.17,Math.max(p.y,q.y)+6.28)-y;
        if(h<3.84)continue;
        const tilt=ease((h-3.84)/3.1);
        const n=19,base=positions.length/3;
        const index=(i,j)=>base+j*n+i%n;
        const profiles=[[-3.92,1.92,1.3],[-.35,1.45,.76],[h*.33,1.23,.35],[h*.39,1.46,.21],
          [h*.41,1.07,.47],[h*.61,1,.43],[h*.76,1.15,-.97*tilt],[h*.95,.98,-1.54*tilt],[h,.49,-1.69*tilt]];
        for(const [j,[high,scale,lean]] of profiles.entries())for(let i=0;i<n;i++){
          const r=i*2*Math.PI/n,cut=Math.sin(phase+r*4)+.56*Math.cos(r*7+phase*2);
          const v=scale*Math.cos(r)*(1.42+.23*cut)+lean,u=scale*Math.sin(r)*(2.24+.37*cut)+lean*side;
          const X=a+nx*v*side+nz*u,Z=b+nz*v*side-nx*u;
          const Y=y+high+.24*cut+.14*u+.09*Math.sin(phase+i+2*j);
          const gain=.47+.26*cut+.075*j+.26*Math.cos(1.56*i+j);
          color.copy(shadow).lerp(stone,clamp(gain)).lerp(lit,clamp(gain-.6));
          positions.push(X,Y,Z);colors.push(color.r,color.g,color.b);uv.push((u+.56*v)/2.35,(Y+.53*v)/2.35);
          if(j){
            const x0=index(i,j-1),x1=index(i,j),x2=index(i+1,j),x3=index(i+1,j-1);
            if(side>0)indices.push(x0,x2,x1,x0,x3,x2);
            else indices.push(x0,x1,x2,x0,x2,x3);
          }
        }
        const top=profiles.length-1;
        for(let i=1;i<n-1;i++)indices.push(index(0,top),index(i+(side<0?1:0),top),index(i+(side>0?1:0),top));
        // 从崖腰的风化台阶长出偏冠松。根位取自同一圈实际网格，悬在低路上方的
        // 枝条也要避开所有路面的净高。沟口仍能从树梢间看见对面的鞍部。
        if(h<7.8)continue;
        for(const i of [9,side>0?11:7]){
          const a=index(i,3)*3,b=index(i,4)*3;
          const root=k=>positions[a+k]*.74+positions[b+k]*.26;
          const x=root(0),y=root(1),z=root(2);
          const clear=sources.every(([u,v,r,w,d])=>y-r>3.6||Math.abs(x-u)>w+2.3||Math.abs(z-v)>d+2.3);
          if(!clear)continue;
          const seed=grain(env.origin,x,z,salt);
          stand({...sample(x,z),y,headroom:Math.min(.48*h,5.65)},seed,
            i===9?.95+(seed%19)*.013:.46+(seed%17)*.015);
        }
      }
    }
    // 实体树干上按叶序错开枝簇，远处逐渐减少侧枝。
    function stand(p,seed,noise){
      if(reedPool&&p.y<tide+.24)return;
      // 潮礁让出潮间带。树干埋深 44 cm，根盘四周还须有露出水面的岸土。
      if(biome==='reef'&&(p.y<tide+.54||[[-.48,0],[.48,0],[0,-.48],[0,.48]]
        .some(([x,z])=>sample(p.x+x,p.z+z).y<tide+.14)))return;
      const reed=biome==='fen',forest=biome==='forest',pine=forest||alpine;
      // 林窗背后由风口低松过渡到沟底高杉。树冠朝两侧展开，避开路面和近处视线。
      const shelter=forest?ease((p.dist-2.9)/4.4):0;
      const height=forest?5.42+shelter*(1.88+1.54*p.fold):reed?2.1:quarry?1.48:3.36;
      const h=Math.min(p.headroom*.91+shelter*(.93+.78*p.saddle),height*(.52+noise));
      if(h<.55)return;
      const angle=(seed%161)*.039,lean=.09*Math.sin(seed)+(alpine?.085:0);
      const axis=(t,x=0,z=0)=>[p.x+x+lean*h*t*t,p.y+h*t,p.z+z+lean*h*t*.67];
      const spread=(pine?.37:reed?.19:.36)*h*(.61+.74*noise+shelter*(.2+.16*p.rib));
      const crown=forest?Math.min(p.dist*.77,spread):spread;
      const root=axis(-.44/h),tip=axis(.97);
      const foot=q=>[root[0]+.036*h*Math.cos(q),root[1],root[2]+.036*h*Math.sin(q)];
      for(let i=0;i<3;i++){
        const a=angle+2.0944*i;
        scarp.quad(foot(a),tip,foot(a+2.0944),foot(a),0x604439,'x',.81+.31*i);
      }
      const count=(reed?5:pine?15:9)-(p.dist>20?3:0);
      for(let i=0;i<count;i++){
        const t=(i+.28)/count,a=angle+2.39996*i,dx=Math.cos(a),dz=Math.sin(a);
        const level=(reed?.03:pine?.17:.36)+t*(reed?.63:.72);
        const length=crown*(.8+.19*Math.sin(seed+i))*(pine?1.16-.84*t:.61+.55*Math.sin(t*3));
        const lift=reed?.48:pine?.28*t-.13:.16;
        const sprig=(s,sign)=>axis(level+lift*s+sign*.038,
          length*(s*dx-sign*(.14+.43*s)*dz),length*(s*dz+sign*(.14+.43*s)*dx));
        brush.quad(sprig(0,-1),sprig(0,1),sprig(1,1),sprig(1,-1),
          biome==='ice'&&i%4===0?summit:i%5?leaf:shade,'y',.8+.84*t+.6*noise);
      }
      const bare=.11+.18*Math.cos(seed)*Math.cos(seed);
      for(const a of [angle,angle+1.57,angle+2.54]){
        const x=crown*.84*Math.cos(a),z=crown*.84*Math.sin(a);
        const gain=1.27+.67*noise;
        brush.quad(axis(bare,-x,-z),axis(bare,x,z),axis(.83,x*.54,z*.54),axis(.83,-x*.54,-z*.54),leaf,'y',gain);
        brush.quad(axis(.54,-.61*x,-.61*z),axis(.54,.61*x,.61*z),
          axis(1.01,x*.36,z*.36),axis(1.01,-x*.36,-z*.36),leaf,'y',gain*1.14);
      }
    }
    // 苇塘的低洼处交替出现莲叶和沉茎，海湾里是浸水的黑礁与零星碎浪。
    // 植被和岩片直接写进坡面已有两批几何，太阳、阴晴和景深仍走原材质。
    function shallows(p,seed,noise){
      const theta=seed%627*.01;
      // 叶丛偏离采样格，在水纹下游稍密。坡脚上的茎仍从原地表以下起生。
      const x=p.x+.22*Math.cos(theta),z=p.z+.23*Math.sin(theta);
      const flat=(a,r,y)=>[x+Math.cos(a)*r,tide+y,z+Math.sin(a)*r];
      if(fen){
        if(p.y>tide-.72&&noise<.34){
          for(let k=0;k<7;k++){
            const a=theta+2.4*k,w=.029+.014*(k%3),h=.45+.44*Math.cos(a)**2+.24*noise;
            const foot=flat(a,.19,p.y-tide-.15),tip=flat(a,.39,h);
            const off=(q,u)=>[q[0]+u*Math.sin(a),q[1],q[2]-u*Math.cos(a)];
            scarp.quad(off(foot,w),off(foot,-w),off(tip,-.009),off(tip,.009),k%3?leaf:0xc3a45f,'x',.83+.24*(k%3));
          }
        }else if(noise<.61+.19*p.rib+.14*p.fold){
          const r=.11+.21*noise;
          const centre=[x,tide+.059,z];
          let last=flat(theta,r,.075);
          for(let j=1;j<=8;j++){
            const q=flat(theta+j*.72,r*(.92+.16*Math.sin(j+theta)),.075+.016*Math.cos(j));
            scarp.quad(centre,last,q,centre,seed%3?0x91a74b:0x547d49,'y',.85+.28*Math.sin(j));
            last=q;
          }
        }
      }else if(noise<.083&&p.y>tide-1.18){
        // 礁盘沿同一道节理向浅滩伸展。副礁压入母岩，外缘只露少量平顶。
        const a=yaw+.72*p.drift+.38*Math.sin(theta),dx=Math.cos(a),dz=Math.sin(a);
        const r=Math.min(p.dist*.32,.58+.26*p.rib+.18*Math.cos(theta)**2);
        for(let j=0;j<2+seed%2;j++){
          const u=[0,1.14,-.96][j]*r,v=[0,.48,-.67][j]*r;
          const q=sample(x+dx*u-dz*v,z+dz*u+dx*v);
          if(q.dist<1.32||q.y>tide+.22)continue;
          const width=Math.min(q.dist*.39,r*(1-.19*j)),h=(.57+noise*2.23)*(1-.16*j);
          spurs.push([{...q,y:tide-.06},seed+17*j,h,width,false,a+.14*j]);
        }
      }
    }
    const n=48,width=2*n+1;
    let previous;
    for(let i=-n;i<=n;i++){
      const z=cz+extent(i),row=[];
      for(let j=-n;j<=n;j++){
        const x=cx+extent(j),p=sample(x,z),k=positions.length/3;
        const seed=grain(env.origin,x,z,salt),noise=(seed%317)/317;
        const seam=Math.cos(p.y*2.05+p.rib+.18*z+.24*x);
        const scree=biome==='ice'?.27*Math.sin(p.y*3.43+.74*x+.39*z)+.28*p.fold:0;
        const light=.47+.29*p.rib+.24*p.seam+.23*seam+.18*p.drift+.29*p.spur-.18*p.crest+scree;
        color.copy(stone).lerp(light<.5?shadow:lit,clamp(Math.abs(light-.5)*1.94));
        color.multiplyScalar(1.11+.59*noise+.38*p.fore+.11*p.mid-.09*p.far);
        positions.push(x,p.y,z);uv.push((x+env.origin.x)/4,(z+env.origin.z)/4);
        colors.push(color.r,color.g,color.b);
        row.push(p);
        if(!previous||row.length===1)continue;
        const a=k-width-1,b=k-1,c=k-width;
        const prev=previous[row.length-1],left=row[row.length-2];
        const grade=Math.abs((p.y-left.y)/(x-left.x))+Math.abs((p.y-prev.y)/(z-prev.z));
        if(seed%2)indices.push(a,b,k,a,k,c);
        else indices.push(a,b,c,c,b,k);
        if(wet&&p.dist>1.78&&p.y<tide+.04&&Math.max(Math.abs(i),Math.abs(j))<32)
          shallows(p,seed,noise);
        if(reedPool&&p.dist>3.2&&Math.max(Math.abs(i),Math.abs(j))<34&&
          p.y>tide-.68&&p.y<tide+.42&&grade>.32&&noise<.39){
          // 浅池冲刷形成的岩台沿岸脚伸出。贴入母岩，截面一直埋到水位以下。
          const a=Math.atan2((p.y-left.y)/(x-left.x),(prev.y-p.y)/(z-prev.z));
          const width=Math.min(p.dist*.28,.79+.35*noise+.18*p.rib);
          spurs.push([{...p,y:tide-.08},seed,.66+.83*noise,width,false,a]);
        }
        if(p.dist<(alpine?1.84:2.9)||Math.max(Math.abs(i),Math.abs(j))>39||wet&&p.y<tide-.24)continue;
        const cluster=p.drift+.84*p.rib+.52*p.seam;
        const ruins=biome==='ruin'&&p.dist>7&&p.mid>.29&&cluster>.33&&seed%9<2;
        const cliffs=quarry||biome==='ridge';
        const chance=(meadow?.037:mesa?.044:cliffs?.078:wet?.039:.042)*(.36+1.06*p.spur+.41*p.fore);
        if((ruins||grade>.34||p.spur>.39)&&noise<chance){
          const h=ruins?2.1+(seed%29)*.12:.85+(cliffs?2.74:1.76)*Math.abs(p.fold);
          const radius=Math.min(p.dist*.27,.63+(seed%119)*.012);
          const shore=biome==='reef'&&p.y<tide+.65||reedPool&&p.y<tide+2.2;
          spurs.push([p,seed,Math.min(shore?.53+radius*.27:h,p.dist*.51,p.headroom-.23),
            radius,ruins,shore?yaw+.72*p.drift:undefined]);
        }else if(biome==='forest'&&p.dist>3.3&&p.dist<15&&cluster<-.27&&grade<2.6&&seed%100<18){
          // 主林带的断口只沿起伏的侧脊长出偏冠松，不把远坡一圈填满。
          stand(p,seed,.41+.51*noise+.17*p.spur);
        }else if(cluster>-.32&&grade<1.87&&seed%100<(meadow?29:cliffs?10:biome==='forest'?27:biome==='ice'?35:wet?41:21)){
          stand(p,seed,Math.min(noise,Math.max(0,p.dist-2.6)*.25));
        }else if(alpine&&p.dist<5.9&&cluster<.72&&seed%7===0){
          stand(p,seed,.66+.51*noise);
        }
      }
      previous=row;
    }
    for(const spur of spurs)ledge(...spur);
    for(const l of links)crags(l);
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    geometry.setIndex(indices);geometry.computeVertexNormals();geometry.computeBoundingSphere();
    const material=hd2dMaterial(finish);
    // 同一片地床从水下延伸到山脊。陡壁只能挂潮气，不能在每个三角面上积一层水。
    if(biome==='reef'||biome==='ruin') material.defines.HD_COAST_ROCK=1;
    if(biome==='clay') material.defines.HD_CANYON=1;
    material.vertexColors=true;material.side=T.DoubleSide;
    const bed=new T.Mesh(geometry,material);
    bed.name='谷槽与远岭';bed.userData.mountain=true;bed.userData.finish='stone';
    bed.receiveShadow=true;
    root.add(bed);
    const cliff=scarp.finish(root);
    if(cliff)cliff.material.name='地层/断层岩石';
    brush.finish(root);
    root.traverse(o=>{o.userData.noPick=true;o.raycast=()=>{};o.castShadow=false;});
    return root;
  }
  return {build,biome,reedPool,at:(x,z)=>sample(x,z).y,shore:wet?tide+.09:-Infinity,
    signature:[biome,banks,reedPool,wind,kitRevision(),salt,cx,cz,focus.x,focus.y,focus.z,sources,buttresses]};
}

// 林带两端可能跨过断崖。先按靠下的一侧落根，坡高差过大的地方只露出树梢，
// 不以峰顶标高在沟底架起整片齐平的悬崖。
function treeLine(hills,x,z,yaw,width,seed){
  const roots=[hills.at(x,z)];
  for(const t of [-.48,-.24,0,.24,.48])for(const s of [-1.36,1.36]){
    const u=t*width;
    roots.push(hills.at(x+u*Math.cos(yaw)+s*Math.sin(yaw),z+s*Math.cos(yaw)-u*Math.sin(yaw)));
  }
  const level=roots[0]+.28+(seed>>>12)%7*.13;
  roots.sort((a,b)=>a-b);
  return Math.max(hills.shore,Math.min(level,roots[2]+.67,roots[0]+1.74));
}

// 外缘的每一道岩唇重新采山体高度，沿坡沉入母岩，阴面保留断续的积雪和碎层。
function ridgeSeat(width,seed,base,{at,biome,reedPool},x,z,y,yaw){
  const face=skin({x,y,z},'cliff'),n=27;
  // 芦岸的林台后缘用湿页岩收进池壁。原本露出一圈干黄岩帽，
  // 和背后蓝黑色山坡亮差过大，倾斜远看像一块亮片悬在水面上。
  const [,foot,tint,crest]=reedPool?[null,0x3c4248,0x464e4a,0x56614e]:ranges[biome];
  const rings=Array.from({length:n},(_,i)=>{
    const a=Math.PI*2*i/n,u=Math.cos(a),v=Math.sin(a);
    const cut=Math.sin(seed+5*a)+.51*Math.cos(seed+8*a);
    const lx=width*.61*u,lz=2.29*v;
    return [1,1.13,1.31,1.54,1.88].map((r,j)=>{
      const k=r+cut*(.04+j*.023),a=lx*k,b=lz*k;
      const h=at(x+a*Math.cos(yaw)+b*Math.sin(yaw),z+b*Math.cos(yaw)-a*Math.sin(yaw))-y;
      const drop=reedPool?[-.05,-.32,-.76,-1.22,-2.08][j]:[-.05,-.28,-.48,-.8,-1.52][j];
      const blend=reedPool?[0,.13,.31,.65,1][j]:[0,.12,.46,.78,1][j];
      return [a,drop+Math.min(0,h)*blend+.086*j*cut,b];
    });
  });
  for(const [i,row] of rings.entries()){
    const next=rings[(i+1)%n],gain=.96+.22*Math.cos(seed+i);
    face.quad([0,-.04,0],next[0],row[0],[0,-.04,0],crest,'y',gain);
    for(let j=0;j<row.length-1;j++){
      const a=row[j],p=next[j];
      const dir=Math.abs(a[0]-p[0])>Math.abs(a[2]-p[2])?'z':'x';
      const hue=j===0||biome==='ice'&&j===2?crest:j===3&&biome!=='ice'?foot:tint;
      face.quad(a,p,next[j+1],row[j+1],hue,dir,gain+.16*Math.sin(i+3*j));
    }
  }
  face.finish(base).material.name='地层/山嘴岩石';
}

function horizon(root,env,frame,scene,sections) {
  const {far}=frame.detail,town=env.kind==='town',vertical=env.rise??rise;
  const order=town?'FAR-01':'FAR-03';
  const center=env.world(scene.space.foot);
  if(!town && !env.wildV4 && env.allowed && env.ridges.length) {
    const skirt=frame.fixed('foothills',[env.base,env.ridges.map(r=>r.box)],()=>talus(env),disposeSkin);
    root.add(skirt);sections.push(skirt);
  }
  if(!town && !env.wildV4 && env.allowed && env.stream) {
    const w=env.stream,origin=env.world(w);
    const banks=frame.fixed('horizon/banks',[w,origin,env.base],()=>valleyMouth(w,origin,env.base),disposeSkin);
    banks.name='河湾雾岸';
    root.add(banks);
  }
  const u=Math.floor(center.x/12),v=Math.floor(center.z/12);
  const salt=stableCode([scene.frame?.scene,scene.frame?.layout,order].join('/'));
  const hills=env.wildV4?mountainField(scene,env,salt):null;
  if(hills){
    const site='horizon/below';
    const basin=frame.fixed(site,hills.signature,hills.build,releaseValley);
    basin.name='岩谷与层林';
    root.add(basin);
    frame.record(basin,'skyline',site,{...scene.space.foot,y:env.base},'leaf');
  }
  // 远处整排的瓦脊和林梢只作天际线。近一层在空地上逐座落台，不把远景厂件拉到脚边。
  const lots=[];
  const blocks=[...env.layer,...env.solids,...env.spans,...(env.lots??[]).map(l=>l.footprint)];
  // 米制野地的曲线步道没有逐格路板，额外为弯道和路肩留空。
  const nearTrail=(x,z,pad)=>env.wildV4&&env.links.some(l=>l.curve&&l.path.some(p=>
    Math.hypot(x-p.x,z-p.z)<pad+l.curve.width*.5+1.5));
  const onRiver=(x,z,pad)=>{
    const w=env.stream;
    if(!w || town) return !!w && contains(w,{x,z},pad);
    const [a,b]=axes[w.flow];
    const u=(x-w.x)*a+(z-w.z)*b,v=(z-w.z)*a-(x-w.x)*b;
    const r=Math.abs(u)-(a?w.width:w.depth)*.5;
    const bend=r<=0?0:3.4*(1-Math.cos(Math.min(1,r/13)*Math.PI/2))+5*(1-Math.cos(Math.max(0,r-15)*.139));
    return r<49+pad && Math.abs(v-Math.sign(u)*bend)<(a?w.depth:w.width)*.5+pad+1;
  };
  const steps=far?3:4;
  if(!hills)for(let i=-steps;i<=steps;i++) for(let j=-steps;j<=steps;j++) {
    const a=(Math.floor(center.x/4.5)+i+.5)*4.5,b=(Math.floor(center.z/4.5)+j+.5)*4.5;
    const x=a-env.origin.x,z=b-env.origin.z;
    if(blocks.some(p=>contains(p,{x,z},town?2.31:2.89)) ||
      onRiver(x,z,3) || nearTrail(x,z,3) ||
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
    if(Math.hypot(a-center.x,b-center.z)<(town?14:hills?23:16) ||
      lots.some(([l,r])=>Math.abs(l-x)<5.42 && Math.abs(r-z)<5.42) ||
      env.layer.some(p=>contains(p,{x,z},5.15)) || env.solids.some(p=>contains(p,{x,z},4.73)) ||
      onRiver(x,z,5) || nearTrail(x,z,6)) continue;
    const seed=grain(env.origin,x,z,salt);
    // 远景可斜置，不能只用树心排除岩床。把台肩半径算进留地，避免半片林坡穿过远壁。
    if(!town) {
      const radius=skylineWidth(false,skylineVariant(seed),seed)*.66;
      if(env.ridges.some(({box})=>contains(box,{x,z},radius))) continue;
    }
    candidates.push({a,b,seed,x,z,distance:i*i+j*j});
  }
  candidates.sort((a,b)=>a.distance-b.distance || a.seed-b.seed);
  const used=new Map();
  const skyline=candidates.filter(({seed})=>{
    if(!hills)return true;
    const variant=skylineVariant(seed),count=used.get(variant)??0;
    used.set(variant,count+1);
    return count<3;
  });
  const limit=hills?(['forest','ice','fen'].includes(hills.biome)?5:2):12;
  for(const [k,{a,b,seed,x,z}] of skyline.slice(0,far?Math.min(6,limit):limit).entries()) {
    const variant=skylineVariant(seed),site='horizon/'+a+','+b;
    const source=order.replace('-','_')+'_'+variant;
    const part=frame.make(order,site,art=>fromPieces(art.create(source,{seed}),[source]),
      {reuse:[seed,a,b,variant],free:(node,art)=>art.disposeGeometry(node)});
    // 地层接到同一世界标高。烟囱、塔和林冠各自按原件的底宽落座。
    const scale=skylineScale(seed);
    const yaw=(seed%4)*Math.PI/2+(seed%17-8)*.017,width=skylineWidth(town,variant,seed);
    const y=hills?treeLine(hills,x,z,yaw,width,seed):
      (-3.5-env.origin.y)*vertical+(seed>>>12)%7*.26,drop=y-env.base;
    const base=group(root,x,y,z,yaw);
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
    } else if(hills) {
      const cap=frame.fixed(site+'/cap',[hills.signature,width,seed,y],()=>{
        const mound=new T.Group();
        ridgeSeat(width,seed,mound,hills,x,z,y,base.rotation.y);
        return mound;
      },disposeSkin);
      base.add(cap);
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
    frame.record(base,'skyline',site,{x,y:y/vertical,z},town?'stone':'leaf');
    if(!hills)sections.push(base);
  }
}

const skylineVariant=seed=>[1,1,1,2,2,3,4,4][(seed>>>7)%8];
const skylineScale=seed=>1.06+(seed%5)*.032;
const skylineWidth=(town,variant,seed)=>
  (town?[7.58,5.99,1.56,3.68]:[7.43,8.49,3.85,6.89])[variant-1]*skylineScale(seed);

export function landscape(root,scene,env,frame,sections) {
  if(scene.districtLayout) return;
  if(env.wildV4) {
    dressField(root,scene.wilderness.terrainV4.biome);
    if(env.allowed&&scene.here.outdoor!==false) horizon(root,env,frame,scene,sections);
    return;
  }
  // waterfront 在装配地景之前已建立直河段、浅滩和远端折岸。
  if(env.kind==='town' && env.allowed && env.stream) markRiver(root,env.stream);
  if (!env.allowed || scene.here.outdoor===false || !env.springs.length || !['town','wild'].includes(env.kind)) return;
  if(env.kind==='wild') trailBridges(root,env,frame,sections);
  const roads=routes(root,scene,env,frame);
  const ground=Object.hasOwn(soilOrders,scene.ground)?scene.ground:'slate';
  const plots=edgePlots(env,frame.detail.far).filter(t=>!roads.some(r=>contains(r,t,.97)) &&
    !env.lots?.some(l=>contains(l.footprint,t,1.12)) &&
    !env.trailheads.some(g=>(t.x-g.x)*g.dx+(t.z-g.z)*g.dz>0 && Math.abs((t.x-g.x)*g.dz-(t.z-g.z)*g.dx)<1.13));
  const biome=env.kind==='wild'?wildBiome(scene.frame?.layout,ground):null;
  const canopy=biome?(['forest','fen'].includes(biome)?'forest':biome==='clay'?'clay':'slate'):ground;
  const {trees,herbs}=choosePlots(env,canopy,plots,frame.detail.far);
  const first=sections.length;
  const stones=plots.filter(t=>!trees.some(p=>Math.hypot(p.x-t.x,p.z-t.z)<.84) &&
    !herbs.some(p=>Math.hypot(p.x-t.x,p.z-t.z)<.54)).slice(0,frame.detail.far?17:42);
  const placed=env.kind==='wild'?nature(root,env,frame,scene,sections,trees,herbs,stones,plots):new Set();
  const bare=stones.filter(p=>!placed.has(p));
  if(bare.length) sections.push(edgeRocks(root,bare,frame.detail.far));
  grove(root,env,frame,[...trees,...herbs].filter(p=>!placed.has(p)),sections);
  // 下层看桥，岸上的散石、草叶、树干和支承它们的坡面使用同一让视范围。
  for(const node of sections.slice(first)) {
    if(env.kind==='wild') node.userData.terrainDetail=true;
    if(env.stream && scene.frame?.abutments?.length) node.userData.cutaway={kind:'span',span:env.stream.crossing};
    else delete node.userData.cutaway;
  }
  horizon(root,env,frame,scene,sections);
  if(env.kind==='wild' && env.stream) markRiver(root,env.stream);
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
    if(edge && season!=='winter' && ground!=='ice' &&
       (!['reef','slate','ridge','ruin'].includes(ground) || code%4===1)) {
      const straw=season==='autumn'||clay;
      const palette=ground==='fen'?[0x425f50,0x617342,0x7c8938,0x97a865,0x9b9851,0x667d42]:
        straw?[0xbb693d,0xca8641,0xb5984d,0xe0bd69,0x867d47,0xaeb460]:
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
    if(ground==='ice' && edge) {
      chip(x,at(x,z)+.017,z,.23,.082,-.48,code%3?0xa7bfd3:0xdfebf4,.041);
    } else if(season==='autumn' && code%5!==0) {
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
  if(env.wildV4||scene.districtLayout) return;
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
  const compact=frame.detail.compact,ground=worn?wildBiome(layout,scene.ground):scene.ground;
  for(const [key,slot] of bins) {
    const {list}=slot;
    list.sort((a,b)=>a[0]-b[0] || a[1]-b[1] || a[2]-b[2]);
    const mesh=slot.mesh=cache.fixed(layout+'/'+key,[list,season,ground,compact],districtSlot,
      n=>{n.geometry.dispose();n.material.dispose();});
    mesh.position.set(-env.origin.x,-env.origin.y*rise,-env.origin.z);
    // 预取分块可能先挂空几何，不能依靠首帧包围盒来判断碎石是否需要跟随顶板退隐。
    mesh.userData.terrainDetail=env.kind==='wild';
    if(env.stream && scene.frame?.abutments?.length)
      mesh.userData.cutaway={kind:'span',span:env.stream.crossing};
    else delete mesh.userData.cutaway;
    if(mesh.userData.terrainDetail || mesh.userData.cutaway) sections.push(mesh);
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
