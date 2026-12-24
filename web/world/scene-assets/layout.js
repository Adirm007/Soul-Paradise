import {finishResponse} from '../scene-catalog.js';

// 只整理已公开的画面。所有几何根都在当前区段坐标系中，世界坐标只用于纹理、风和分块。
export const rise=.36;

// 水线以下按河床深度铺，水线以上按实际低岸高差收口。两层在原水位相接。
export function bankProfile(water,h) {
  const depth=(water.y-water.bed)*rise;
  const sy=depth/(h+.455);
  const bank=Math.min(-h*sy,(water.crossing.y-water.y)*rise-.035,rise-.035);
  const ratio=bank/(-h*sy);
  return {sy,bank,fit:y=>y<=h?y:h+(y-h)*ratio};
}
// 大窗的石拱、透空铅条和有色小格共用一套局部尺寸。0 是铅条，负数是拱肩。
export const paneColors=[0,[208,111,83],[104,176,208],[245,201,121],[109,180,156],[176,127,198]];
export function traceryAt(w,x,h) {
  const r=w.width/2,k=h-w.height+r;
  if(k>0 && x*x+k*k>r*r) return -1;
  if(k>=0) {
    const a=(Math.atan2(k,x)+Math.PI)*10/Math.PI,d=Math.hypot(x,k);
    if(d<.13 || Math.abs(d-r*.51)<.036 || Math.abs(Math.sin(a*Math.PI))*d<.095) return 0;
    return 1+(Math.floor(a)+(d>r*.51?2:0))%5;
  }
  const u=(x+r)*5/w.width,v=h*6/(w.height-r);
  return Math.abs(u-Math.round(u))<.048 || Math.abs(v-Math.round(v))<.051?
    0:1+(Math.floor(u)+Math.floor(v)*2)%5;
}
export const sides=['north','east','south','west'];
export const axes={north:[0,-1],east:[1,0],south:[0,1],west:[-1,0]};
export const yawFor=side=>-sides.indexOf(side)*Math.PI/2;
export const widthOf=d=>2*(d.halfWidth??4)+1;
export const depthOf=d=>2*(d.halfDepth??3)+1;
export const sizeOf=(d,side)=>axes[side][0]?[depthOf(d),widthOf(d)]:[widthOf(d),depthOf(d)];
export const moved=(p,side,along,out,height=0)=>{
  const [dx,dz]=axes[side];
  return {x:snap(p.x-dz*along+dx*out),y:snap(p.y+height/rise),z:snap(p.z+dx*along+dz*out)};
};
export const xyz=({x,y,z})=>({x,y,z});
export const keyOf=p=>[p.x,p.y,p.z].join(',');
export const contains=(s,p,pad=0)=>Math.abs(p.x-s.x)<=s.width/2+pad && Math.abs(p.z-s.z)<=s.depth/2+pad;
const zero={x:0,y:0,z:0};
const snap=n=>Math.round(n*1e5)/1e5;
const translate=(p,a,b)=>({x:snap(p.x+a.x-b.x),y:snap(p.y+a.y-b.y),z:snap(p.z+a.z-b.z)});
const matches=(a,b)=>a.y===b.y && contains(b,a,-.00001);
const copy=(p,section,origin)=>({...p,...translate(p,section.origin,origin),section:section.id});
const index=sheet=>[keyOf(sheet),sheet.width,sheet.depth].join('/');
const plans=new WeakMap();
export function stableCode(value) {
  let v=2166136261;
  for (const ch of String(value)) v=Math.imul(v^ch.charCodeAt(0),16777619);
  return v>>>0;
}
export const grain=(origin,x,z,salt=0)=>{
  let h=Math.imul(Math.round((origin.x+x)*2),0x1f123bb5)^Math.imul(Math.round((origin.z+z)*2),0x5f356495)^salt;
  h=Math.imul(h^(h>>>16),0x7feb352d);
  return (h^(h>>>15))>>>0;
};

// 一株杉树只取自己的根位种子。按叶序从下向上长枝，短枝受相邻主枝压低。
// 精简档只去掉部分辅枝，转向、邻段拼接和切画质均保留树心、主枝和顶梢。
export function firSprays(code,compact) {
  const next=()=>((code=Math.imul(1664525,code)+1013904223>>>0)/4294967296);
  const yaw=next()*Math.PI*2,lean=(next()-.5)*.172,skew=(next()-.5)*.106;
  const length=.72+next()*.44,bare=.159+next()*.134,count=48+(code>>>5)%9;
  const branches=[];
  for(let i=0;i<count;i++) {
    const a=(i+next()*.66)/count,t=bare+(.967-bare)*a;
    const angle=yaw+i*2.39996+(next()-.5)*.56;
    const crown=.12+Math.pow(1-a,.68)*(.73+.24*Math.sin(Math.PI*Math.min(1,a*1.58)));
    const radius=length*crown*(.62+next()*.60);
    const fall=(.13+.34*next())*(1-a)-.37*a*a;
    const width=(.36+.28*next())*(1-.31*a);
    const twist=(next()-.5)*.57,bend=(next()-.5)*.5;
    const gain=(.64+.45*next())*(.73+.54*t);
    if(compact && i%3===1 && i<count-4) continue;
    branches.push({t,angle,radius,fall,width,twist,bend,gain});
  }
  return {lean,skew,branches};
}

// 枝片局部纹理，底部是分杈，尖端朝上。保留针簇间的空气，避免整层变成实心三角面。
export function firMask() {
  const pixels=new Uint8Array(64*64*4);
  const sprig=(x,y,u,v,width,light)=>{
    const dx=u-x,dy=v-y,d=dx*dx+dy*dy;
    for(let b=Math.max(0,Math.floor(y-width));b<=Math.min(63,v+width);b++)
      for(let a=Math.max(0,Math.floor(Math.min(x,u)-width));a<=Math.min(63,Math.max(x,u)+width);a++){
        const t=Math.max(0,Math.min(1,((a-x)*dx+(b-y)*dy)/d));
        if((a-x-t*dx)**2+(b-y-t*dy)**2>(width*(1-.78*t)+.27)**2) continue;
        const i=4*(a+64*b);
        const value=Math.min(255,light+37*t+((a*13+b*19)%23));
        pixels[i]=pixels[i+1]=pixels[i+2]=value;
        pixels[i+3]=255;
      }
  };
  for(const sign of [-1,1]) for(let i=0;i<12;i++) {
    const t=i/12,y=1+t*54+(sign===1?2:0),x=31.5+1.14*Math.sin(i*2);
    const dx=sign*(.85+.15*Math.sin(i*4.7+sign))*(27-20*t*t),dy=8+7*(1-t);
    const light=121+(i*31+sign*17+23)%51;
    sprig(x,y,x+dx,y+dy,4.3-1.88*t,light);
    for(let j=1;j<=4;j++) {
      const q=j*.17;
      sprig(x+q*dx,y+q*dy,x+q*dx+sign*(3+j%2),y+q*dy+5+(i+j)%5,1.32,light+26);
    }
  }
  sprig(31.5,0,31.5,62,2.7,117);
  return pixels;
}

function defaultMaterial(s,kind) {
  if (s.kind==='rung') return 'metal';
  if (s.kind==='hall' || s.kind==='hatch') return 'wood';
  if (s.kind==='floor' && s.deck==='hut') return 'wood';
  if (s.kind==='floor' && kind==='wild') return 'earth';
  return 'stone';
}

// 当雨线落在双坡上时按离屋脊的距离取实际坡高和朝向。镜头退隐不会删除此记录。
export function heightAt(c,p) {
  if(!c.pitch) return c;
  const dir=c.pitch.axis,offset=p[dir]-c[dir];
  const grade=c.pitch.grade*(offset<0?-1:1),scale=Math.hypot(1,grade);
  const normal={x:0,y:1/scale,z:0};
  normal[dir]=grade/scale;
  return {...c,y:snap(c.y-Math.abs(offset)*Math.abs(grade)/rise),normal};
}

// 同一块的 surfaces 是 wilderness 完成筛选后的最终结果。预载只给已公开的承托，
// 不从上一帧取回屋舍、灯、溪岸或退出这一段时仍在加载的远景。
// 只索引已经公开的曲路。交叠处用脚点标高消歧，保留曲路逐段坡度。
function trailGround(links,decks) {
  const spans=[];
  for(const {path,curve} of links) {
    if(!curve?.sections) continue;
    for(let i=1;i<path.length;i++) {
      const a=path[i-1],b=path[i],dx=b.x-a.x,dz=b.z-a.z,d2=dx*dx+dz*dz;
      if(d2<1e-8) continue;
      const slope=(b.y-a.y)/d2;
      spans.push({a,b,dx,dz,d2,normal:{x:-dx*slope,y:1,z:-dz*slope},
        w0:curve.sections[i-1].width,w1:curve.sections[i].width,kind:curve.over?'bridge_deck':'street'});
    }
  }
  function nearest(p,limit) {
    let found=null,distance=Infinity;
    for(const deck of decks) {
      const gap=Math.abs(p.y-deck.y);
      if(gap<=limit&&gap<distance&&contains(deck,p,.002)) {found=deck;distance=gap;}
    }
    for(const {a,b,dx,dz,d2,normal,w0,w1,kind} of spans) {
      const t=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.z-a.z)*dz)/d2));
      const y=a.y+(b.y-a.y)*t,gap=Math.abs(p.y-y);
      if(gap>limit||gap>=distance) continue;
      const edge=(w0+(w1-w0)*t)/2-Math.hypot(p.x-a.x-dx*t,p.z-a.z-dz*t);
      if(edge<-.002) continue;
      const width=Math.max(.12,Math.SQRT2*edge);
      distance=gap;
      found={x:p.x,y,z:p.z,normal,width,depth:width,kind};
    }
    return found;
  }
  return {walk:p=>nearest(p,.36),ahead:p=>nearest(p,Infinity)};
}

export function environmentFor(scene) {
  if (plans.has(scene)) return plans.get(scene);
  const rise=scene.frame?.metre?1:.36;
  const {space,frame={}}=scene,origin=frame.origin??zero,section=frame.section??scene.here.id;
  const active=space.deck,kind=frame.kind??active?.style,allowed=scene.here.lit && scene.here.source!=='stake';
  const components=allowed?frame.components??{}:{};
  // 野地对溪谷不可见的裁定也有效。城镇投影已在当前局部，不能再套 part.origin。
  const stream=allowed?(scene.wilderness?scene.wilderness.stream:components.stream)??null:null;
  const sheets=new Map(),screens=new Map(),bridges=new Map(),outlines=new Map();
  const world=p=>translate(p,origin,zero),local=p=>translate(p,zero,origin);
  const bridgeFinish=p=>kind==='town' || p.y>(stream?.crossing.y??p.y)?'metal':'wood';
  function bridge(p) {
    if (p?.kind==='bridge') bridges.set(index(p),p);
  }
  function cover(p) {
    if(p.thickness==null) {
      const canopy=p.kind==='canopy',roof=p.kind==='roof';
      const material=p.kind==='bridge'?bridgeFinish(p):canopy?'cloth':roof?'tile':p.kind==='floor'?'stone':'wood';
      p={...p,material:p.material??material,normal:p.normal??{x:0,y:1,z:0},
        thickness:canopy?.04:roof || p.kind==='eave'?.14:.25};
    }
    if (p.kind==='bridge') bridge(p);
    if (!screens.has(index(p))) screens.set(index(p),p);
  }
  function plane(s) {
    if (sheets.has(index(s))) return;
    const current=s.section===section && active && active.id===s.deck;
    const terrace=!active && s.section===section && s.kind==='floor' &&
      space.landings?.some(q=>q.id===s.deck && q.terrace)===true;
    const style=current?active.style:terrace?'terrace':s.deck==='hut'?'timber':kind==='wild'?'wild':kind==='town'?'town':'stone';
    const material=s.material??defaultMaterial(s,kind);
    sheets.set(index(s),{...s,current:!!current,terrace,style,material,response:finishResponse[material],
      normal:s.normal??{x:0,y:1,z:0},cast:s.cast??true,receive:s.receive??true});
  }
  if (allowed) {
    if (stream) cover(stream.crossing);
    if (scene.wilderness?.bridge) cover(scene.wilderness.bridge);
    const visibleCover=c=>c.kind!=='bridge' || !scene.wilderness ||
      (scene.wilderness.bridge && index(c)===index(scene.wilderness.bridge)) ||
      (stream && index(c)===index(stream.crossing));
    for (const c of components.covers??[]) if(visibleCover(c)) cover(c);
    for (const p of components.surfaces??[]) plane({...p,section});
    if(stream && kind==='town') for(const p of frame.abutments??[])
      plane({...xyz(p),section,deck:'entry',kind:'street',width:1,depth:1,link:null,thickness:.25});
    for (const part of frame.sections??[]) {
      for (const p of part.surfaces) plane(copy(p,part,origin));
      for (const c of part.covers) {
        const p=copy(c,part,origin);
        if(visibleCover(p)) cover(p);
      }
    }
    // 入口和相邻门槛已知时补足可见楼面，外墙和屋内陈设仍归各自的观察范围。
    for (const d of [active,...(space.landings??[])]) if (d)
      plane({...xyz(d),section,deck:d.id,kind:'floor',width:widthOf(d),depth:depthOf(d),link:null,thickness:.25});
  }
  const spans=[...bridges.values()];
  const onSpan=p=>spans.some(b=>matches(p,b));
  const layer=[...sheets.values()];
  for (const p of layer) {
    if ((p.kind==='street' || p.kind==='hall') && onSpan(p)) {
      p.bridge=true;p.material=bridgeFinish(p);p.response=finishResponse[p.material];
    }
    if (!p.bridge && p.kind!=='rung') cover({...p,kind:'floor'});
  }
  const decks=layer.filter(s=>s.kind==='floor'),walk=layer.filter(s=>s.kind==='street' || s.kind==='hall');
  const sheetsAt=(p,pad=0)=>layer.filter(s=>contains(s,p,pad));
  const activeLinks=allowed?space.links??[]:[];
  const trail=frame.metre&&allowed?trailGround(activeLinks,decks):null;
  const pathKeys=new Set(activeLinks.flatMap(l=>l.structure || l.path.slice(1,-1).some(onSpan)?[]:
    l.path.slice(1,-1).map(keyOf)));
  for (const edge of allowed?frame.edges??[]:[]) {
    if (edge.kind!=='street') continue;
    const p=local(edge.seam),q=edge.across?local(edge.across):null;
    if (q) outlines.set(keyOf(p),q);
  }
  const levels=[...screens.values()].sort((a,b)=>b.y-a.y);
  const shadeAt=p=>levels.filter(c=>c.y-p.y>.00001 && contains(c,p)).map(c=>heightAt(c,p))
    .filter(c=>c.y-p.y>.00001).sort((a,b)=>b.y-a.y);
  const weatherAt=p=>{
    const support=trail?.walk(p)??layer.find(s=>matches(p,s));
    const above=shadeAt(p);
    const ceiling=above.at(-1)??null;
    return {support:support??null,cover:ceiling,exposed:!!support && !ceiling,
      clearance:ceiling?snap((ceiling.y-p.y)*rise-(ceiling.thickness??0)):null,
      normal:support?.normal??null,material:support?.material??null,response:support?.response??null};
  };
  const springs=[...decks,...walk.filter(p=>!p.bridge)];
  const minY=Math.min(space.foot.y,...layer.map(p=>p.y),stream?.bed??Infinity);
  const bed=stream?.bed??minY-4;
  // 同城基础下缘为入口基准以下一层、河床四级，再留五级地基。进出桥头不移动整条街的底板。
  const datum=kind==='town'?-14:kind==='wild'?-4:null;
  const base=((datum===null?minY:Math.min(datum-origin.y,minY))-5)*rise;
  const result={allowed,kind,section,rise,trail,layoutVersion:frame.layoutVersion??(frame.metre?4:3),fingerprint:frame.fingerprint,origin,world,local,decks,walk,springs,layer,spans,onSpan,stream,levels,
    trailheads:allowed && kind==='wild'?(scene.exits??[]).filter(e=>e.kind==='boundary').map(e=>{
      const [dx,dz]=axes[e.side];
      return {...xyz(e.gate),dx,dz};
    }):[],
    components,bed,base,weatherAt,shadeAt,sheetsAt,pathKeys,outlines,links:activeLinks,
    eaves:components.eaves??[],windows:components.windows??[],solids:components.solids??[],doors:components.doors??[],
    mounts:components.mounts??[],interactions:components.interactions??[]};
  result.houses=allowed && kind==='town'?(frame.fronts?.length?
    frame.fronts.map(q=>{
      const at=local(q.at);
      const door=q.section===section?result.doors.find(d=>!d.room && d.side===q.side && keyOf(d.origin)===keyOf(at)):null;
      const id=door?.id??'wall/'+q.section+'/'+keyOf(q.at);
      return houseAt({...q,at,id,door:door??null,near:q.section===section && active?.style==='town'});
    }):active?.style==='town'?streetPlots(scene,result):[]):[];
  for (const h of result.houses) {
    result.levels.push(h.roof);
    result.solids=[...result.solids,h.body];
  }
  // 只在已公开的溪谷路标旁接入标塔。屋顶、塔冠和城门过梁在让视后仍参与截雨和挡光。
  const extra=c=>levels.push({...c,kind:'roof',material:'stone',normal:{x:0,y:1,z:0},thickness:.17});
  for(const h of result.houses) if(h.flue) {
    const {base,cap}=h.flue;
    result.solids.push(base);
    extra(cap);
  }
  const tower=allowed && scene.wilderness?.landmark?.tower;
  if(tower) {
    result.tower=tower;
    result.solids=[...result.solids,tower];
    extra({...tower,y:tower.y+tower.height/rise,width:2.19,depth:2.19});
  }
  result.gates=allowed && active?.style==='town'?cityGates(result,frame.edges??[]):[];
  for(const g of result.gates) {
    result.solids=[...result.solids,...g.piers,g.lintel];
    for(const b of [...g.piers,g.lintel]) extra({...b,y:b.y+b.height/rise});
  }
  result.ridges=allowed && kind==='wild' && scene.here.outdoor!==false?
    (scene.wilderness?.cliffs??[]).map(box=>ridgeProfile(result,box)):[];
  for(const ridge of result.ridges) {
    result.solids=[...result.solids,...ridge.tiers];
    for(const t of ridge.tiers) extra({...t,y:t.y+t.height/rise});
  }
  levels.sort((a,b)=>b.y-a.y);
  plans.set(scene,result);
  return result;
}

// 在规则留出的岩床内切分错列崖面。每列最高点有自己的截雨面，下层伸出的平台仍能积雪。
export function ridgeProfile(env,box) {
  const {side}=box,east=!!axes[side][0];
  const width=east?box.depth:box.width,depth=east?box.width:box.depth;
  const n=Math.ceil(width/1.48),pitch=width/n,tiers=[];
  const seed=grain(env.origin,box.x,box.z,stableCode(side)),peak=Math.floor(n*(.31+seed%37/100));
  const phase=(seed>>>9)%628/100,lean=(seed&1)?1:-1;
  const datum=box.y*rise;
  for(let i=0;i<n;i++) {
    const along=(i+.5)*pitch-width/2;
    const code=grain(env.origin,box.x+i,box.z,seed),u=along/width;
    // 露头沿主脊衰减。两层岩床各有自己的走向，不能随顶峰把整座山的岩层折起来。
    const slope=(i-peak)/n;
    const shoulder=Math.abs(slope)*(.56+.116*Math.sin(phase+along*.59)+.099*lean*slope);
    const high=1-Math.min(.396,shoulder);
    let base=env.base;
    for(let k=0;k<3;k++) {
      const bend=Math.sin(phase+along*.57+k*.83);
      const front=depth*(k*.211+.078+.054*bend+((code>>>(k*4))%9-4)*.0055);
      const rear=depth*(.956-k*.076+.028*Math.cos(phase+along*.76+k)+((code>>>15)%8-4)*.003);
      const run=rear-front;
      const bed=.254+.222*k+.055*u*lean+.021*Math.cos(phase+along*.54+2*k);
      const top=datum+box.height*(k===2?high:bed);
      const p=moved(box,side,along,(rear+front-depth)/2);
      tiers.push({...p,y:base/rise,width:east?run:pitch,depth:east?pitch:run,
        height:top-base,kind:'wall',code,k});
      base=top;
    }
  }
  return {box,tiers,seed};
}

// 只在确实可用的墙跨选挂件，跳过柜、门、窗后仍与上一件不同。
export function bayOrnament(code,cellar,last) {
  const list=cellar?['coil','rack','wheel','dye']:['picture','cloth','coil'];
  const index=code%list.length;
  return list[index]===last?list[(index+1+(code>>>8)%(list.length-1))%list.length]:list[index];
}

// 保持在整块石地内。优先取两侧留有操作余量的位置，满库时直接保留石地。
export function grateSeat(env,deck,seed) {
  const w=widthOf(deck),d=depthOf(deck);
  if(w<5 || d<5) return null;
  for(let i=0;i<25;i++) {
    const j=(seed%25+i*7)%25,x=w*((j%5)-2)*.082,z=d*(Math.floor(j/5)-2)*.082;
    const at={x:deck.x+x,y:deck.y,z:deck.z+z};
    if(!env.mounts.some(m=>m.deck===deck.id &&
      Math.hypot(Math.max(0,Math.abs(m.at.x-at.x)-m.size.width*.5),
        Math.max(0,Math.abs(m.at.z-at.z)-m.size.depth*.5))<1.08)) return {at,x,z};
  }
  return null;
}

// 每一级山壁穿过格心和两端接缝。两块断岩共用交界处较低的脊高与较窄的岩肩。
// 在半格内连接这两个断面，既有斜走的连续山脊，也不会超出规则分配给本段的留地。
export function ridgeCuts(ridge,k) {
  const {tiers,box}=ridge,[dx,dz]=axes[box.side];
  const span=dx?box.depth:box.width,n=tiers.length/3,pitch=span/n;
  const run=[];
  for(let i=0;i<=2*n;i++) {
    const l=Math.max(0,Math.floor((i-1)/2)),r=Math.min(n-1,Math.floor(i/2));
    const a=tiers[3*l+k],b=tiers[3*r+k];
    const at=t=>(t.x-box.x)*dx+(t.z-box.z)*dz;
    const size=t=>(dx?t.width:t.depth)/2;
    const low=Math.min(a.y,b.y)*rise;
    const high=Math.min(a.y*rise+a.height,b.y*rise+b.height);
    const back=Math.min(at(a)+size(a),at(b)+size(b));
    const front=Math.max(at(a)-size(a),at(b)-size(b));
    const u=i*pitch/2-span/2;
    const code=grain({x:0,z:0},i,k,ridge.seed);
    run.push({u,front,back,low,high,code});
  }
  // 非峰顶的格心略向两侧公共边内收，消掉侧视时一格一折的台阶。上层底仍取同一条边。
  for(let i=1;i<run.length;i+=2) {
    const p=run[i],a=run[i-1],b=run[i+1];
    if(k<2 || p.high<box.y*rise+box.height-.00001) p.high=.14*p.high+.43*(a.high+b.high);
    p.low=.14*p.low+.43*(a.low+b.low);
  }
  return run;
}

// 整格铺面用世界格心共边。非整格的 B1033 另按其承托轮廓留洞。
export function gridFor(env) {
  if (env.grid) return env.grid;
  const cells=new Map(),columns=new Map();
  for (const sheet of env.springs) {
    const {width,depth,y}=sheet;
    for(let ix=0;ix<width;ix++) for(let iz=0;iz<depth;iz++) {
      const x=sheet.x+ix-(width-1)/2,z=sheet.z+iz-(depth-1)/2;
      const p={x,y,z,sheet};
      cells.set(keyOf(p),p);
      const key=x+','+z;
      if (!columns.has(key)) columns.set(key,[]);
      columns.get(key).push(p);
    }
  }
  const at=(x,y,z)=>cells.get([x,y,z].join(','));
  const column=(x,z)=>columns.get(x+','+z)??[];
  const stairs=env.layer.filter(s=>!['floor','hall','street'].includes(s.kind));
  const edges=[];
  for (const p of cells.values()) {
    for (const side of sides) {
      const [dx,dz]=axes[side],x=p.x+dx,z=p.z+dz;
      const q={x,y:p.y,z};
      if (at(x,p.y,z) || env.onSpan(q) || keyOf(env.outlines.get(keyOf(p))??p)===keyOf(q)) continue;
      const edge={x:p.x+dx*.5,y:p.y,z:p.z+dz*.5};
      const stair=stairs.some(s=>Math.abs(s.y-p.y)<.01 && contains(s,edge,.001));
      const lower=column(x,z).filter(s=>s.y<p.y).sort((a,b)=>b.y-a.y)[0];
      edges.push({p,side,dx,dz,x,z,edge,lower,stair});
    }
  }
  return env.grid={cells,at,column,edges,stairs};
}

// 局部 X 始终沿桥身，Z 为桥宽。梁下净高按共同的 .25 格板厚保留。
// C 在最后一次投影才公开高桥，必须从这一帧已公开的全部下层表面排除墩位。
export function bridgePlan(env,b) {
  const x=b.width>=b.depth,length=x?b.width:b.depth,width=x?b.depth:b.width;
  const yaw=x?0:-Math.PI/2;
  const at=(u,v=0)=>({x:b.x+(x?u:-v),y:b.y,z:b.z+(x?v:u)});
  const lower=env.layer.filter(s=>s.y<b.y && s.kind!=='rung');
  const deck=(b.y*rise-.25),bottom=(env.stream?env.stream.bed*rise:env.base);
  const spans=Math.max(1,Math.ceil(length/2)),count=Math.max(1,Math.ceil(length/4));
  // 柱脚经过本段完整承载面筛选。即使没有可用柱位，也不能按邻段裁过的画面补柱。
  const w=env.stream;
  if(w?.posts && w.seats && index(w.crossing)===index(b)) {
    const posts=w.posts.map(({foot,top,size})=>{
      const dx=foot.x-b.x,dz=foot.z-b.z;
      return {foot,top,size,u:snap(x?dx:dz),v:snap(x?dz:-dx),h:(top.y-foot.y)*rise};
    });
    return {width,length,yaw,spans,seats:w.seats,posts};
  }
  const seats=[-1,1].map(s=>at(s*length/2)),size=width>=3?.36:.21;
  const posts=[];
  for (let i=0;i<=count;i++) for (const s of [-1,1]) {
    const u=(length-.32)*(i/count-.5),v=s*(width/2-.14),p=at(u,v);
    if (lower.some(q=>contains(q,p,size/2+.06))) continue;
    const foot=env.stream && contains(env.stream,p)?bottom:env.base;
    const h=deck-foot;
    if(h>0) posts.push({u,v,h,foot:{...p,y:foot/rise},top:{...p,y:deck/rise},size});
  }
  return {width,length,yaw,spans,seats,posts};
}

// 只在真实墩位和两端支座之间起券。高桥跨过低路时减小矢高，给身高、灯和移动留量。
// 实景和水中投影都用这组数据。局部坐标 u 沿桥身，v 横过桥面，drop 从梁底向下量。
export function bridgeArches(env,b,plan) {
  const {width,length,yaw,posts}=plan;
  if(width<1.5 && env.kind!=='town') return [];
  const lower=env.layer.filter(q=>q.y<b.y);
  const result=[];
  for(const s of [-1,1]) {
    const row=posts.filter(p=>s*p.v>0).sort((p,q)=>p.u-q.u);
    const v=s*(width*.5-.14);
    for(const end of [-1,1]) {
      const u=end*(length/2-.02);
      if(!row.some(p=>Math.abs(p.u-u)<.64)) row.push({u,v,h:2.5,seat:true});
    }
    row.sort((p,q)=>p.u-q.u);
    for(let i=1;i<row.length;i++) {
      const a=row[i-1],c=row[i],span=c.u-a.u,u=(a.u+c.u)*.5;
      if(span<1.03) continue;
      const depth=Math.min(.51,width*.31);
      const x=b.x+(yaw?-v:u),z=b.z+(yaw?u:v);
      const half=span/2+.07,across=depth/2+.1;
      let drop=Math.min(2.52,span*.47,a.h-.09,c.h-.09);
      for(const q of lower) if(Math.abs(q.x-x)<q.width/2+(yaw?across:half) &&
        Math.abs(q.z-z)<q.depth/2+(yaw?half:across))
        drop=Math.min(drop,(b.y-q.y)*rise-.25-2.12);
      if(drop<.19) continue;
      result.push({u,v,width:span-.055,depth,drop,leftSeat:!!a.seat,rightSeat:!!c.seat});
    }
  }
  return result;
}

// 所有砌券共用椭圆内轮廓。反射只采内弧和桥板之间实际有填砌的部分。
export const archRing=(width,drop)=>Math.min(.39,drop*.29,width*.11);
export function archLevel(width,drop,t) {
  const dx=t*2-1;
  return -drop+(drop-archRing(width,drop))*Math.sqrt(Math.max(0,1-dx*dx));
}

// 梯井的外皮从实际投影反推。直爬梯的上下台和洞口也在同一组平面内。
export function shaftBounds(env,deck,l) {
  const planes=l.structure?.surfaces;
  if(env.kind!=='interior' || !planes?.length || !['stairs','straight','ladder'].includes(l.access)) return null;
  const axis=l.side,[nx,nz]=axes[axis];
  const edge=p=>(p.z-deck.z)*nx-(p.x-deck.x)*nz,distance=p=>(p.x-deck.x)*nx+(p.z-deck.z)*nz;
  const w=p=>(nx?p.depth:p.width)/2,d=p=>(nx?p.width:p.depth)/2;
  const left=Math.min(...planes.map(p=>edge(p)-w(p)))-.142;
  const right=Math.max(...planes.map(p=>edge(p)+w(p)))+.142;
  const out=Math.max(...planes.map(p=>distance(p)+d(p)))+.221;
  const lo=Math.min(...planes.map(p=>p.y)),hi=Math.max(...planes.map(p=>p.y));
  const c=(left+right)/2,width=right-left,mid=moved(deck,axis,c,out);
  const outside={...mid,width:nx?.382:width,depth:nx?width:.382};
  const step=out-sizeOf(deck,axis)[1]*.5;
  if(step<=.52 || env.layer.some(p=>p.kind==='floor' &&
     Math.abs(p.x-mid.x)<(outside.width+p.width)/2 && Math.abs(p.z-mid.z)<(outside.depth+p.depth)/2)) return null;
  return {axis,mid,width,step,y:(lo-deck.y)*rise-1.13,height:(hi-lo)*rise+3.39,
    timbered:lo+env.origin.y>=0};
}

// 高台和下层有同一中心时，先向下层外侧找柱脚，再以悬臂接回台底。
// 逐处让出可走面、井口、转台和门斗。梁轴的底边不低于已验算的板底。
export function supportFrame(env,d) {
  const lower=env.layer.filter(p=>p.y<d.y);
  if(!lower.some(p=>Math.abs(p.x-d.x)<(p.width+d.width)/2-.001 &&
    Math.abs(p.z-d.z)<(p.depth+d.depth)/2-.001)) return [];
  const occupied=(p)=>env.layer.some(s=>s.y<=d.y && s!==d && contains(s,p,.45)) ||
    env.spans.some(s=>contains(s,p,.45)) || env.doors.some(q=>contains(q.envelope,p,.45)) ||
    env.solids?.some(q=>q.y<d.y && contains(q,p,.46));
  const base=env.base/rise,anchors=[];
  const pier=d.y-.25/rise;
  for(const x of [-1,1]) for(const z of [-1,1]) {
    const corner={x:d.x+x*(d.width/2-.19),y:pier,z:d.z+z*(d.depth/2-.19)};
    const options=[{...corner}];
    for (const plane of lower) {
      if (!contains(plane,corner,.451)) continue;
      const u=plane.x+x*(plane.width/2+.51),v=plane.z+z*(plane.depth/2+.51);
      options.push({...corner,x:u},{...corner,z:v},{...corner,x:u,z:v});
    }
    const dist=p=>Math.hypot(p.x-corner.x,p.z-corner.z);
    // 街屋、转台会一起占住角线。沿同一条边往回找一处还在短托臂范围里的柱位。
    // 不跨过板心，也不把脚柱插进相邻门前和拱下走道。
    const available=p=>!occupied(p) && !anchors.some(a=>Math.hypot(a.anchor.x-p.x,a.anchor.z-p.z)<.90);
    let anchor=options.filter(available).sort((a,b)=>dist(a)-dist(b))[0];
    if(!anchor) {
      const side=[];
      for(const p of options.slice(1)) for(let t=.48;t<3.12;t+=.48) {
        if(p.x===corner.x && t<d.width/2-.72) side.push({...p,x:p.x-t*x});
        if(p.z===corner.z && t<d.depth/2-.72) side.push({...p,z:p.z-t*z});
      }
      anchor=side.filter(p=>dist(p)<3.24 && available(p)).sort((a,b)=>dist(a)-dist(b))[0];
    }
    if (!anchor) continue;
    const inWater=env.stream && contains(env.stream,anchor);
    const foot={...anchor,y:inWater?env.stream.bed:base};
    if(foot.y<anchor.y) anchors.push({foot,anchor,corner,span:dist(anchor),size:.78});
  }
  return anchors;
}

// 每个外移支点按自己经过的梁底留净空。落在桥、梯和下路同一列时，以最高表面为准。
export function bracketProfile(env,d,p,drop) {
  const {x,z}=p.anchor,dx=p.corner.x-x,dz=p.corner.z-z;
  let h=Math.min(drop,(d.y-p.foot.y)*rise-.25);
  for(const q of env.layer.concat(env.spans)) if(q.y<d.y &&
    Math.abs(q.x-x-dx*.5)<(q.width+Math.abs(dx))*.5+.48 &&
    Math.abs(q.z-z-dz*.5)<(q.depth+Math.abs(dz))*.5+.48) h=Math.min(h,(d.y-q.y)*rise-.25-2.12);
  if(h<.18 || p.span<=.05) return [];
  const n=Math.max(2,Math.ceil(h/.29)),course=h/n;
  return Array.from({length:n},(_,i)=>({
    reach:.19+p.span*(.15+.85*(1-i/n)**1.85),back:.228,
    top:-.25-i*course,bottom:-.25-(i+1)*course,depth:.676-i/n*.136
  }));
}

// 支点可为避开楼梯而外移。拱肩留在板沿，用短托臂回接支点，整道石券给下层留净空。
export function terraceBays(env,d,piers) {
  const lower=env.layer.concat(env.spans).filter(q=>q.y<d.y);
  const bays=[];
  for(let i=0;i<piers.length;i++) for(let j=i+1;j<piers.length;j++) {
    const a=piers[i],b=piers[j];
    if(a.corner.x!==b.corner.x && a.corner.z!==b.corner.z) continue;
    const dx=b.corner.x-a.corner.x,dz=b.corner.z-a.corner.z;
    const width=Math.hypot(dx,dz);
    if(width<.8) continue;
    const x=(a.corner.x+b.corner.x)*.5,z=(a.corner.z+b.corner.z)*.5;
    const angle=-Math.atan2(dz,dx),depth=.51;
    let drop=Math.min(2.34,width*.42,(d.y-Math.max(a.foot.y,b.foot.y))*rise-.39);
    for(const q of lower) if(Math.abs(x-q.x)<(q.width+Math.abs(dx))*.5+.43 &&
       Math.abs(z-q.z)<(q.depth+Math.abs(dz))*.5+.43)
      drop=Math.min(drop,(d.y-q.y)*rise-.25-2.12);
    bays.push({x,z,angle,width,depth,drop:drop>=.19?drop:0,ends:[i,j]});
  }
  return bays;
}

// 连接台地与山坡的窄堤不是整座桥。只在确有下路的侧边连续跨越，券脚不下探到下路。
export function causewayBays(env) {
  if(env.kind!=='wild') return [];
  const rows=new Map(),{edges,column}=gridFor(env);
  for(const {p,edge,dx,dz,side,stair} of edges) {
    if(stair || p.sheet.kind!=='hall' || p.sheet.bridge) continue;
    const below=column(p.x,p.z).filter(a=>a.y<p.y);
    if(!below.length) continue;
    const along=dx?edge.z:edge.x;
    const key=[p.y,side,dx?edge.x:edge.z,p.sheet.link].join('/');
    if(!rows.has(key)) rows.set(key,[]);
    rows.get(key).push({along,p,edge,dx,dz});
  }
  const spans=[];
  for(const cells of rows.values()) {
    cells.sort((a,b)=>a.along-b.along);
    for(let i=0;i<cells.length;) {
      const start=i++,{edge,dx,dz,p}=cells[start];
      while(i<cells.length && cells[i].along-cells[i-1].along===1) i++;
      const width=i-start,x=edge.x+(dx?0:(width-1)/2)-dx*.144,z=edge.z+(dz?0:(width-1)/2)-dz*.144;
      const depth=.382;
      let drop=Math.min(1.21,width*.39);
      for(const q of env.layer.concat(env.spans)) if(q.y<p.y &&
        Math.abs(q.x-x)<(q.width+(dx?depth:width))/2+.42 &&
        Math.abs(q.z-z)<(q.depth+(dz?depth:width))/2+.42)
        drop=Math.min(drop,(p.y-q.y)*rise-.25-2.12);
      if(drop>=.21) spans.push({x,z,y:p.y,width,depth,drop,alongZ:!!dx,source:p.sheet});
    }
  }
  return spans;
}

// 预览和落定使用同一个操作面。亮度、范围和熄灭时间由现场提供。
export function stakeMount(seat) {
  if (!seat?.foot || !seat.front || !axes[seat.facing] || !Number.isFinite(seat.lift)) return null;
  const {foot,front,lift,facing,deck,radius,remaining}=seat;
  const [dx,dz]=axes[facing];
  if (front.x-foot.x!==dx || front.z-foot.z!==dz || front.y!==foot.y) return null;
  const core=moved(foot,facing,0,0,lift);
  // B8582 的灯芯、提环和罩顶分别在 .177、.597、.6084。整灯等比嵌入铜护笼。
  const scale=.34,base=lift-.177*scale;
  const grip=moved(foot,facing,0,0,base+.597*scale);
  return {deck,foot:xyz(foot),front:xyz(front),facing,yaw:Math.atan2(dx,dz),lift,radius,base,scale,
    core,grip,remaining,size:{width:.48,depth:.48,height:1.2}};
}

// 仅给规则的可见区段调用。屋脊按世界位置取种。客户端拿到的只有无门无窗的外廓尺寸。
export function streetProfiles(deck,part,edges,doors,layer,links,covers,stream) {
  const {id:section,origin}=part;
  const env={section,origin,allowed:true,doors,layer,links,stream,spans:covers.filter(c=>c.kind==='bridge')};
  return streetPlots({space:{deck},exits:edges},env).map(({at,side,width,depth,shift,seed})=>({
    section,at:translate(at,origin,zero),side,width,depth,shift,seed
  }));
}

function houseAt({id,at,side,door,width,depth,shift,seed,near=true}) {
  const east=!!axes[side][0],center=moved(at,side,shift,depth/2);
  const dims=(w,h)=>east?{width:h,depth:w}:{width:w,depth:h};
  const floors=width>=5.4 && depth>=4.1?2+((seed>>>9)&1):
    width>=3.8 && depth>=3?1+((seed>>>9)&1):1;
  // 浅进深街铺用低坡咬缝锌板。只看公开的轮廓尺寸，远近同形，不传递楼上有无连廊。
  const shed=depth<3;
  const height=shed?3.18:3.18+((seed>>>3)%4)*.13+(floors-1)*2.72;
  const crest=shed?.073:.74+depth*.27+(seed>>>13)%4*.135;
  const body={...center,...dims(width,depth),height,kind:'wall',opaque:true,id,side};
  const roof={...center,...dims(width+.14,depth+.30),id:id+'/roof',kind:'roof',deck:'entry',link:null,
    y:snap(center.y+(height+crest)/rise),normal:{x:0,y:1,z:0},material:'tile',thickness:.16,
    pitch:{axis:east?'x':'z',grade:2*crest/(depth+.30)},cast:true,receive:true,response:finishResponse.tile};
  // 只从已经公开的坡面取位。外墙两边所见的烟道共用石座、压顶和截雨标高，不透露屋里是否有人。
  let flue=null;
  if(!shed && width>3.18 && (seed>>>15)%5!==0) {
    const x=width*((seed&32)?-.236:.235),z=depth*((seed&4096)?.16:-.16);
    const bottom=crest*(1-(Math.abs(z)+.31)/((depth+.30)/2))-.056;
    const top=crest+.49+((seed>>>12)%4)*.094;
    const base={...moved(center,side,x,-z,height+bottom),...dims(.548,.483),
      id:id+'/flue',height:top-bottom,kind:'wall',opaque:true};
    const cap={...moved(center,side,x,-z,height+top),...dims(.732,.634),id:id+'/cap'};
    flue={x,z,bottom,top,base,cap};
  }
  return {id,at,side,door,width,depth,height,crest,seed,shift,body,roof,flue,near,shed,upper:floors>1,floors};
}

// 路外留足两座实墩和拱上步廊的净距，拥挤处改窄，不能挪动已核准的边界。
function cityGates(env,edges) {
  const gates=[];
  for(const e of edges) {
    if(e.kind!=='boundary') continue;
    const origin=env.local(e.gate);
    const east=!!axes[e.side][0];
    const dims=(w,d)=>east?{width:d,depth:w}:{width:w,depth:d};
    const seed=grain(env.origin,origin.x,origin.z,61);
    // 内廊和出城口同侧时，券心向空地偏移。门前本格连肩宽仍完全落在券洞里。
    fit:for(const [clear,width] of [[3.52,1.74],[2.6,1.31],[2.28,.89],[1.57,.76]]) {
      for(const shift of [0,.59-clear/2,clear/2-.59]) {
      const at=moved(origin,e.side,shift,1.78);
      const span=clear+width*2,depth=2.24,height=6.84+(seed%4)*.54;
      const area={...at,...dims(span,depth)};
      const overlaps=b=>Math.abs(b.x-at.x)<(b.width+area.width)/2+.10 &&
        Math.abs(b.z-at.z)<(b.depth+area.depth)/2+.10;
      if(env.layer.some(overlaps) || env.solids.some(overlaps) || env.spans.some(overlaps) ||
          env.stream && overlaps(env.stream)) continue;
      const piers=[-1,1].map(s=>({...moved(at,e.side,s*(clear+width)/2,0),
        ...dims(width,depth),height,kind:'wall'}));
      const lintel={...moved(at,e.side,0,0,4.23),...dims(clear,depth),height:1.6,kind:'beam'};
      // 出城路在券下放宽，背面一直砌到下一块已知地皮之前。只绘街景，不增加落脚格。
      const rear=depth/2;
      const lane=(run)=>({...moved(at,e.side,0,(rear+run)/2),...dims(clear,run-rear)});
      let run=rear;
      const avoid=[...env.layer,...env.solids,...env.spans,...(env.stream?[env.stream]:[])];
      for (let i=1;i<=16;i++) {
        const next=rear+i*.44,b=lane(next);
        if(avoid.some(q=>Math.abs(q.x-b.x)<(q.width+b.width)/2+.08 &&
          Math.abs(q.z-b.z)<(q.depth+b.depth)/2+.08)) break;
        run=next;
      }
      const length=run+1.28;
      const paving={...moved(at,e.side,0,(run-1.28)/2),...dims(clear,length)};
      gates.push({at,side:e.side,clear,width,depth,height,piers,lintel,seed,origin,run,paving});
      break fit;
      }
    }
  }
  return gates;
}

// 街面外的实心地块由真实门号、左右净距和后巷共同裁定。房屋只占楼面外侧，
// 独立内景不跟随它缩放。没有可进门的边段只做无门山墙。
function streetPlots(scene,env) {
  if (!env.allowed) return [];
  const d=scene.space.deck;
  const houses=[];
  const plots=env.layer.filter(p=>p.kind!=='rung');
  for(const e of scene.exits) if(e.kind==='boundary') {
    const east=!!axes[e.side][0];
    plots.push({...moved(e.gate,e.side,0,1.78),width:east?2.24:9.4,depth:east?9.4:2.24});
  }
  const occupied=[];
  const overlap=(a,b,pad)=>Math.abs(a.x-b.x)<(a.width+b.width)/2+pad &&
    Math.abs(a.z-b.z)<(a.depth+b.depth)/2+pad;
  const doors=env.doors.filter(q=>!q.room && q.deck===d.id);
  const gaps=[...scene.exits.map(e=>e.gate),...env.links.flatMap(l=>[l.path[0],l.path.at(-1)])];
  const free=(c,shed=false)=>!plots.some(p=>overlap(p,c,.08) &&
    !(shed && p.kind==='hall' && (p.y-c.y)*rise-(p.thickness??.25)>=3.34)) &&
    !occupied.some(p=>overlap(p,c,.05)) &&
    !env.spans.some(p=>overlap(p,c,.16)) && !(env.stream && overlap(c,env.stream,.07));
  function plot(at,side,id,door) {
    const [dx,dz]=axes[side],east=!!dx;
    const [span]=sizeOf(d,side),x=(at.z-d.z)*dx-(at.x-d.x)*dz;
    const seed=grain(env.origin,at.x,at.z,stableCode(side));
    const dims=(w,h)=>east?{width:h,depth:w}:{width:w,depth:h};
    const max=door?4.13+(seed%4)*.28:2.8+((seed>>>4)%5)*.23;
    const edge=s=>{
      let limit=Math.min(max,span/2-s*x+.48);
      for(const p of gaps) {
        const along=((p.z-at.z)*dx-(p.x-at.x)*dz)*s;
        const outward=(p.z-at.z)*dz+(p.x-at.x)*dx;
        if (along>.42 && Math.abs(outward)<2.4) {
          const other=doors.some(q=>keyOf(q.front)===keyOf(p));
          limit=Math.min(limit,other?along/2-.025:along-.84);
        }
      }
      return Math.floor(limit*20)/20;
    };
    const min=door?.952:1.39;
    let left=edge(-1),right=edge(1);
    if (!door && Math.min(left,right)<min) return;
    left=Math.max(min,left);right=Math.max(min,right);
    const resize=(l,r,h)=>({...moved(at,side,(r-l)/2,h/2),...dims(l+r,h)});
    let depth=4.12+(seed%6)*.32;
    // 先保门斗与回转空间，再向两侧扩展。遇背巷退进深，收窄的立面仍有四面墙。
    const clear=(l,r)=>free(resize(l,r,depth),depth<3);
    while(depth>1.7 && !clear(min,min)) depth=Math.round((depth-.2)*100)/100;
    if(!clear(min,min)) {
      if (!door) return;
      depth=1.48;
    }
    while(left>min && !clear(left,min)) left=Math.max(min,left-.25);
    while(right>min && !clear(left,right)) right=Math.max(min,right-.25);
    const house=houseAt({id,at,side,door,width:left+right,depth,seed,shift:(right-left)/2});
    occupied.push(house.body);
    houses.push(house);
  }
  for(const door of doors) plot(door.origin,door.side,door.id,door);
  for (const side of sides) {
    if(doors.some(q=>q.side===side)) continue;
    const [w,h]=sizeOf(d,side);
    for (const u of [0,Math.floor(w/3),-Math.floor(w/3)]) {
      const at=moved(d,side,u,h/2+.36);
      if (gaps.some(p=>Math.hypot(p.x-at.x,p.z-at.z)<2.24)) continue;
      plot(at,side,env.section+'/'+side+'/'+u,null);
      if(!u && houses.some(h=>h.side===side)) break;
    }
  }
  // 沿真实街带平行排厢房，建到本街段的半程为止。交叉口、低岸与桥洞保留视线。
  for(const e of scene.exits) {
    if(e.kind!=='street') continue;
    const [dx,dz]=axes[e.side],axis=dx?'x':'z';
    const run=plots.filter(p=>p.kind==='street' && p.y===d.y &&
      (p.x-e.gate.x)*dx+(p.z-e.gate.z)*dz>0 &&
      (p.x-e.gate.x)*dz===(p.z-e.gate.z)*dx);
    const length=Math.min(run.length,15.5-Math.abs(e.gate[axis]-d[axis]));
    if(length<5 || run.some(p=>env.spans.some(c=>contains(c,p)))) continue;
    for(const s of [-1,1]) {
      const side=sides[(sides.indexOf(e.side)+4+s)%4];
      const at=moved(e.gate,e.side,2.13*s,.5+length/2);
      const seed=grain(env.origin,at.x,at.z,stableCode(side));
      const width=length-.47,depth=3.75+seed%7*.26;
      const h=houseAt({id:env.section+'/'+e.side+'/'+s,at,side,door:null,width,depth,seed,shift:0});
      if(!free(h.body)) continue;
      occupied.push(h.body);houses.push(h);
    }
  }
  return houses;
}

// 生成、装配和选取取景路线共用同一份实际坡面及街缘条件。
export function roofPlan(h,ground) {
  const {seed,depth,width,crest}=h;
  const code=ground==='forest'?'01':ground==='clay'?'02':seed%2?'03':'06';
  const full=width+.14,half=(depth+.30)/2,n=Math.max(1,Math.round(full/2));
  const step=full/n,nativeRise={'01':2.52,'02':2.16,'03':1.62,'06':.58}[code];
  const length=Math.hypot(half,crest),panel=Math.hypot(2,nativeRise);
  const bands=Math.max(1,Math.round(length/panel)),ratio=length/(bands*panel);
  const seed8=seed%8;
  // 以实坡切分瓦跨，绕横轴对坡。波纹铁片不再为追屋脊而把厚度放大四倍。
  const fold=Math.atan2(crest,half)-Math.atan2(nativeRise,2);
  return {code,full,half,n,step,nativeRise,length,bands,ratio,seed8,fold,
    fitted:h.near && !h.shed && ratio>=.71 && ratio<=1.46};
}

// 棚架的两排脚都放在整格路面接缝上。避开上下层落点、公示的机关、转角和立管。
// 穿过格心的直路到最近柱心至少 .5 格，最大柱脚半宽 .122。
export function canopyBays(env,sheet,e,marks=[]) {
  if(sheet.kind!=='canopy' || !env.allowed) return [];
  const side=sides[(sides.indexOf(e.side)+2)%4];
  const [dx,dz]=axes[side],length=dx?sheet.depth:sheet.width,depth=dx?sheet.width:sheet.depth;
  const {stairs,cells}=gridFor(env);
  const y=e.drain.y;
  if((sheet.y-y)*rise<2.8) return [];
  const placed=[],wanted=Math.max(1,Math.round(length/3.92));
  const nearby=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
  function post(u,v) {
    const p=moved({...sheet,y},side,u,-v);
    p.x=Math.floor(p.x)+.5;p.z=Math.floor(p.z)+.5;
    const x=(p.z-sheet.z)*dx-(p.x-sheet.x)*dz,z=-(p.x-sheet.x)*dx-(p.z-sheet.z)*dz;
    if(Math.abs(x)>length*.5+.002 || Math.abs(z)>depth*.5+.002 ||
      nearby(p,e.outlet)<.34 || marks.some(m=>m.y===y && nearby(p,m)<.91) ||
      env.doors.some(d=>nearby(p,d.front)<1.1) || env.solids.some(s=>contains(s,p,.124)) ||
      env.spans.some(s=>contains(s,p,.124)) || stairs.some(s=>contains(s,p,.23))) return;
    let supports=0;
    for(const sx of [-.5,.5]) for(const sz of [-.5,.5]) {
      const cell=cells.get([p.x+sx,y,p.z+sz].join(','));
      if(cell && ['floor','street'].includes(cell.sheet.kind)) supports++;
    }
    // 廊口紧贴路沿的柱脚允许坐在连续两块沿石上，不许落在悬空的单块尖角。
    if(supports<2) return;
    return {x,z,at:p};
  }
  for(let i=0;i<=wanted;i++) {
    const u=(i/wanted-.5)*(length-.96);
    for(const shift of [0,i===0?1:-1,i===0?-1:1]) {
      const leg=s=>post(u+shift,s*(depth/2-.37))??post(u+shift,s*(depth/2-1.37));
      const near=leg(1),far=leg(-1);
      if(!near || !far || near.z-far.z<.88 || placed.some(q=>Math.abs(q.x-near.x)<(length<=3?.95:1.88))) continue;
      placed.push({x:near.x,near,far});
      break;
    }
  }
  return placed.sort((a,b)=>a.x-b.x);
}

// 完整街段共算一次接口。共柱处以两道梁的实际高度补接柱帽，不能在叠合的平面上重复摆脚。
export function canopyPlans(env,marks) {
  const plans=new Map(),feet=new Map();
  for(const e of env.eaves) {
    const sheet=env.levels.find(c=>c.kind==='canopy' && c.id && e.id===c.id+'/'+e.side);
    if(!sheet) continue;
    const depth=axes[e.side][0]?sheet.width:sheet.depth,height=Math.min(.27,depth*.16);
    const bays=canopyBays(env,sheet,e,marks);
    plans.set(e.id,bays);
    for(const bay of bays) for(const leg of [bay.near,bay.far]) {
      const key=keyOf(leg.at),head=(sheet.y-leg.at.y)*rise+height*(.5-leg.z/depth)-.139;
      if(feet.has(key)) {
        leg.shared=true;
        const first=feet.get(key);
        first.head=Math.max(first.head,head);
      } else {
        leg.head=head;
        feet.set(key,leg);
      }
    }
  }
  return plans;
}

// 在每一道实有排架处收紧。布面中央顺进深留浅兜，边线落在同一对檩条上，
// 余下的零头收成短檐。局部坐标与 canopyBays、雨沟和木架共用。
export function canopyCloth(width,depth,height,posts) {
  const cuts=[-width/2,...posts.filter(x=>Math.abs(x)<width/2-.001),width/2];
  return cuts.slice(1).map((right,i)=>{
    const left=cuts[i],span=right-left;
    const bands=Math.max(1,Math.round(span/.65));
    const sag=Math.min(.251,.056*span,.05*depth),fold=Math.min(.046,span*.036);
    const surface=(u,v,dy=0)=>{
      const middle=v*(1-v)*4;
      const seam=.5-.5*Math.cos(u*bands*2*Math.PI);
      const wave=sag*(4*u*(1-u))+fold*seam*(.77+.23*Math.cos(v*8+u*4));
      const drop=middle*wave;
      return [left+span*u,(1-v)*height-.057-drop+dy,depth*(v-.5)];
    };
    return {left,right,span,bands,surface};
  });
}

const displays={
  forest:['CIV_34_1','HME_02_1','STR_25_1','CIV_01_1'],
  clay:['HME_02_1','STR_25_1','MIN_13_2','HME_27_1'],
  slate:['MIN_13_2','CIV_01_1','HME_27_1','CIV_34_1'],
};
export function edgeLots(scene,env) {
  if(!env.allowed || env.kind!=='town' || scene.space.deck?.style!=='town') return [];
  const span=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
  const {edges,stairs}=gridFor(env);
  const d=scene.space.deck;
  if(!d) return [];
  const exits=scene.exits.map(e=>e.gate);
  const candidates=[];
  for(const edge of edges) {
    const {p,side,stair}=edge;
    if (!p.sheet.current || !['floor','street'].includes(p.sheet.kind) || p.sheet.bridge ||
        stair || edge.lower || p.y!==d.y) continue;
    const at=moved(p,side,0,1.30);
    if(exits.some(q=>span(q,p)<1.36) || env.doors.some(q=>span(q.front,p)<1.9)) continue;
    // 半宽沿街、进深沿法线。贴街一侧正好接外缘，转角及下层步道仍然避开。
    const halfX=edge.dx?.795:1.12,halfZ=edge.dz?.795:1.12;
    if (env.layer.some(q=>Math.abs(q.x-at.x)<q.width/2+halfX && Math.abs(q.z-at.z)<q.depth/2+halfZ) ||
        env.solids.some(q=>contains(q,at,1.26)) ||
        stairs.some(q=>contains(q,at,1.35)) || env.stream && contains(env.stream,at,1.3)) continue;
    if (env.spans.some(q=>contains(q,at,1.2))) continue;
    const seed=grain(env.origin,p.x,p.z,113);
    const distance=Math.min(...exits.map(q=>span(p,q)));
    candidates.push({at,p,side,seed,distance});
  }
  const lots=[];
  for(const lot of candidates.sort((a,b)=>a.distance-b.distance || a.seed-b.seed)) {
    if(lots.some(l=>span(l.at,lot.at)<2.66)) continue;
    lots.push(lot);
    if(lots.length>=5) break;
  }
  // 地皮不够时也有机会出现工作摊、路标和休息处，不在每条巷口重复同一排街具。
  const sequence=['lamp','mile','bench','display','display'];
  const offset=grain(env.origin,d.x,d.z,67)%sequence.length;
  const used=new Set();
  return lots.map((lot,i)=>{
    const use=sequence[(offset+i)%sequence.length];
    const list=displays[scene.ground]??displays.slate;
    let node=null;
    if(use==='display') {
      for(let j=0;j<list.length;j++) {
        const piece=list[((lot.seed>>>4)+j)%list.length];
        if(!used.has(piece)) {used.add(piece);node=piece;break;}
      }
    }
    const along=use==='lamp'||use==='mile'?1.092:2.226;
    const east=!!axes[lot.side][0];
    const footprint={...lot.at,width:east?1.61:along,depth:east?along:1.61};
    return {...lot,use,node,footprint};
  });
}

// 只按母城查套件，存取、气候和随机数始终使用本聚落自己的 ID。
// 路材与铺旁、基脚、墙面、瓦面分列。雨雪仍由材质的天气响应处理。
const townMaterials={
  alden:['laneAlden','sandstone','pilgrimSlab','plaster','stone','kilnTile','copper','nature.tree.oak'],
  ashport:['laneAshport','wetCobble','tidalSand','weatheredStone','cedarWood','slate','iron','nature.tree.willow'],
  velk:['laneVelk','granite','snowSpring','brick','cedarWood','snowRoof','copper','nature.snowCedar'],
  kalmor:['laneKalmor','basalt','slagSeam','brick','basalt','copperPatina','iron','nature.basaltOrgan'],
  sylvane:['laneSylvane','cedarWood','rootLoam','wood','bark','reedRoof','darkWood','nature.tree.giant.sylvane'],
  blackwell:['laneBlackwell','wetCobble','slate','weatheredStone','brick','slate','bronze','nature.windTor'],
  mornhall:['laneMornhall','slate','granite','basalt','weatheredStone','copper','iron','nature.strataRidge'],
  yoimi:['laneYoimi','granite','moss','plaster','cedarWood','tile','lacquer','nature.tree.sakura']
};
function townPlan(scene,seed) {
  const {streetLayout:form,terrainProfile:land,roads=[],gates=[],doors=[]}=scene;
  const paving=scene.pavingStyle?.split('_')[0];
  const inferred={plains:'alden',harbor:'ashport',sinkhole:'velk',volcanic:'kalmor',canopy:'sylvane',
    forest:'sylvane',gorge:'blackwell',cavern:'mornhall',hillside:'yoimi',onsen:'yoimi'}[land?.split('_')[0]];
  const id=scene.cultureCityId??(land==='harbor_slope'?'yoimi':inferred)??paving??'alden';
  const [lane,walk,footing,wall,wing,roof,trim,tree]=townMaterials[id]??townMaterials.alden;
  const mouths=[...roads.map(r=>r.start),...gates.map(g=>g.at)];
  const plaza=['sun_court','radial_plaza','cross_market','pit_ring','rebuilt_keep'].includes(form);
  const water=['canal_mesh','twin_islands','crescent_bay'].includes(form)||roads.some(r=>r.kind==='bridge');
  const industry=doors.flatMap(d=>d.facilities??[]);
  const trade=industry.some(f=>['workshop','shop_arms','arena'].includes(f))?'smith':
    industry.some(f=>['shop_herbs','hospital'].includes(f))?'herb':water||id==='ashport'?'fish':'grocer';
  const landmark=scene.coreLandmark??({alden:'arch.windmill',ashport:'arch.lighthouse',velk:'arch.snowDome',
    kalmor:'arch.forgeTower',sylvane:'arch.watchTower',blackwell:'arch.clockTower',
    mornhall:'arch.mineBell',yoimi:'arch.machiya'})[id];
  return {id,lane:townMaterials[paving]?.[0]??lane,walk,footing,wall,wing,roof,trim,tree,plaza,water,trade,landmark,
    north:mouths.some(p=>p?.z<0),south:mouths.some(p=>p?.z>0),east:mouths.some(p=>p?.x>0),west:mouths.some(p=>p?.x<0),
    high:form==='cedar_hold'||form==='cliff_walk',compact:['camp','outpost'].includes(scene.townScale),
    accent:seed%2?'brass':'copperPatina'};
}

// 城市投影的坐标为米，含楼梯的连续高程。不要乘旧场景的 rise。
export function cityPlan(scene,lod,weather,reducedMotion) {
  const {cityId,district,localHour:h,room,building,doors,children=[],span,light}=scene;
  const seed=stableCode([cityId,district,building].join('/'));
  const timeOfDay=light==='eternal'?'eternal':h<6||h>=18?'night':h<8?'dawn':h>=16?'dusk':'noon';
  const layout=scene.districtLayout;
  const context={...scene,seed,lod,timeOfDay,weather,reducedMotion,surfaces:layout?.surfaces,
    layoutVersion:scene.layoutVersion??(layout?4:3),fingerprint:layout?.fingerprint};
  if(layout&&!room) context.terrainPlan=terrainPlan(layout,scene.roads,scene.cityOverview,scene.map);
  if(scene.generated) context.town=townPlan(scene,seed);
  const origin={x:0,y:0,z:0};
  const jobs=[];
  function add(kind,row,model,at=origin,yaw=0) {
    const lot=row.lot??layout?.lots.find(l=>l.owner===row.id);
    jobs.push({kind,model,lot,transform:{...at,yaw},ctx:{...context,lot,id:model,
      landmarkModel:model,interiorTheme:row.interiorTheme??scene.interiorTheme,
      shellKit:room?.shellKit??row.shellKit,owner:row.id,anchor:at,yaw,
      ...(scene.generated?{solid:row.solid,services:row.facilities}: {})}});
  }
  if(room) add('room',doors.find(p=>p.id===building)??room,room.model);
  else {
    add('district',scene,scene.landmarkModel);
    for(const d of doors) {
      // span 的父件是全桥远景，当前跨由子件提供。其余父件仍保留。
      if(!layout && span && children.some(c=>d.subHooks?.includes(c.landmarkModel))) continue;
      const lot=d.lot??layout?.lots.find(l=>l.owner===d.id);
      add('front',d,d.landmarkModel,lot?.door?.threshold??d.at,lot?.yaw??d.yaw);
    }
    for(const lot of layout?.lots??[]) {
      if(doors.some(d=>d.id===lot.owner)) continue;
      const p=lot.footprint[lot.facade.edge],q=lot.footprint[(lot.facade.edge+1)%lot.footprint.length];
      add('infill',{id:lot.owner,lot},lot.hookId,{x:(p.x+q.x)/2,y:lot.base.y,z:(p.z+q.z)/2},lot.yaw);
    }
    for(const child of children) add('child',child,child.landmarkModel,child.at,child.yaw);
  }
  const key=JSON.stringify([cityId,district,context.layoutVersion,context.fingerprint,layout&&[layout.origin,layout.surfaces,layout.connections,layout.lots,
      layout.framing,layout.backdrop,layout.terrain,scene.roads?.map(r=>r.connection),context.terrainPlan?.neighbors,
      scene.cityFingerprint],room?.planV4,building,lod,reducedMotion,scene.floor,scene.localMinuteOfDay,
    scene.tags,scene.civic,scene.lit,scene.light,scene.lightingPreset,weather,scene.beam,scene.beaconOn,scene.heatOn,
    scene.cableRunning,scene.tramRunning,scene.alarm,scene.furniture,scene.stops,scene.architectureStyle,
    ...(scene.generated?[scene.cultureCityId,scene.terrainProfile,scene.streetLayout,scene.pavingStyle,scene.townScale,
      scene.coreLandmark,scene.ruined,scene.width,scene.depth,scene.infill,(scene.roads??[]).map(r=>[r.kind,r.start,r.end,r.width])]:[]),
    jobs.map(j=>[j.model,j.transform,j.ctx.shellKit,j.ctx.interiorTheme,...(scene.generated?[j.ctx.solid,j.ctx.services]:[])])]);
  return {key,context,jobs};
}

export function cityTargets(c) {
  const {room,at}=c;
  const choices=[];
  const add=(point,name,action,fields={},support)=>{
    const layer=support&&c.districtLayout?.surfaces.find(s=>s.id===support)?.layer;
    choices.push({point,name,...(layer!=null?{layer}:{}),cityOp:{op:'city',action,...fields}});
  };
  if(room) {
    if(at.y===(room.planV4?.door.inside.y??0)) add(room.door,'离开房间','exit');
    for(const z of room.zones) if(z.front.y===at.y) add(z.at,z.label,'walk',z.front);
    for(const f of c.furniture) for(const slot of f.slots)
      if(slot.front.y===at.y) add(slot.at,f.name,'walk',slot.front);
    for(const stair of room.stairs) {
      const up=stair.from===c.floor,down=stair.to===c.floor;
      if(up||down) add(up?stair.path[0]:stair.path.at(-1),'沿楼梯换层','stairs',{floor:up?stair.to:stair.from});
    }
  } else if(c.districtLayout||!at.y) {
    for(const d of c.doors) {
      const lot=d.lot??c.districtLayout?.lots.find(l=>l.owner===d.id);
      if(d.door||lot?.door) add(lot?.door?.threshold??d.at,'进入'+d.name,'enter',{building:d.id},lot?.door?.surface);
      else add(lot?.workface?.[0]?.at??d.at,d.name,'walk',lot?.workface?.[0]?.front??d.at);
    }
    for(const g of c.gates) if(g.to!=='line') add(g.at,'过城界','cross',{gate:g.id},c.districtLayout?.gates.find(q=>q.gateId===g.id)?.surface);
    for(const r of c.roads) add(r.start,'前往'+(c.map.find(d=>d.id===r.to)?.name??r.to),'go',{district:r.to},r.connection?.from.surface);
  }
  return choices;
}

// 投影、拾取与精灵接触影共用同一套区内局部坐标。
export function inRing({x,z},ring) {
  let inside=false;
  for(let i=0,j=ring.length-1;i<ring.length;j=i++) {
    const a=ring[j],b=ring[i],dx=b.x-a.x,dz=b.z-a.z;
    if(Math.abs((x-a.x)*dz-(z-a.z)*dx)<1e-6 &&
        (x-a.x)*(x-b.x)+(z-a.z)*(z-b.z)<=1e-6) return true;
    if((a.z>z)!==(b.z>z) && x<a.x+dx*(z-a.z)/dz) inside=!inside;
  }
  return inside;
}
export const onSurface=(s,p)=>inRing(p,s.outline)&&!s.holes?.some(r=>inRing(p,r));
export function ringBounds(r) {
  const xs=r.map(p=>p.x),zs=r.map(p=>p.z);
  return {x0:Math.min(...xs),x1:Math.max(...xs),z0:Math.min(...zs),z1:Math.max(...zs)};
}
export function surfaceY(s,p) {
  const e=s.elevation;
  if(!e) return s.y;
  if(e.kind==='flat') return e.y;
  if(e.kind==='plane') return e.y0+e.gx*p.x+e.gz*p.z;
  const {x0,x1,z0,z1}=ringBounds(s.outline),g=e.grid;
  const w=e.cols??Math.ceil((x1-x0)/g)+1,d=e.rows??Math.ceil((z1-z0)/g)+1;
  const x=Math.max(0,Math.min(w-1,(p.x-(e.origin?.x??x0))/g));
  const z=Math.max(0,Math.min(d-1,(p.z-(e.origin?.z??z0))/g));
  const i=Math.floor(x),j=Math.floor(z);
  const row=r=>e.ys[r*w+i]*(1-x+i)+e.ys[r*w+Math.min(i+1,w-1)]*(x-i);
  return row(j)*(1-z+j)+row(Math.min(j+1,d-1))*(z-j);
}
function surfaceNormal(s,p) {
  const h=surfaceY(s,p);
  return {x:(h-surfaceY(s,{...p,x:p.x+.02}))*50,y:1,z:(h-surfaceY(s,{...p,z:p.z+.02}))*50};
}
export function connectionsOf(layout,roads=[],overview) {
  const links=new Map(layout.connections.map(c=>[c.id,c]));
  for(const {connection:c} of roads) {
    if(!c) continue;
    // 跨区快照从本区出发。绘制时恢复全城原始方向，去程和回程的逐级踏鼻严格重合。
    const start=c.steps&&overview?.roads?.find(r=>r.id===c.id)?.poly[0];
    const distance=p=>Math.hypot(layout.origin.x+p.x-start.x,layout.origin.z+p.z-start.z);
    const flip=start&&distance(c.to.at)<distance(c.from.at);
    links.set(c.id,flip?{...c,from:c.to,to:c.from,centerline:[...c.centerline].reverse(),
      steps:{...c.steps,anchors:[...c.steps.anchors].reverse()}}:c);
  }
  return [...links.values()];
}
export function stepsOf(c) {
  return c.steps?.anchors?.length?c.steps.anchors:c.centerline;
}
// 出口仍以本区快照为准。即使踏步为统一铺设方向翻过一次，远岸也始终取原来的 to。
// 大图只有 xz 轮廓，切勿把文字锚点或邻区基准高当成桥头标高。
export function terrainPlan(layout,roads=[],overview,map=[]) {
  const links=connectionsOf(layout,roads,overview),origin=layout.origin??zero;
  const local=p=>({x:p.x-origin.x,z:p.z-origin.z});
  const outline=id=>overview?.outline?.[id]?.map(local)??[];
  const neighbors=[];
  for(const {to:id,connection:c} of roads) {
    if(!c||!id||id===layout.id) continue;
    const center=map.find(d=>d.id===id)?.center,at=c.to.at;
    const label=overview?.labels?.[id],path=stepsOf(c);
    const approach=path.findLast(p=>Math.hypot(p.x-at.x,p.z-at.z)>.01)??c.from.at;
    neighbors.push({id,link:c.id,width:c.width,at,approach,outline:outline(id),
      origin:center?{...local(center),y:center.y-origin.y}:label?{...local(label),y:at.y}:at});
  }
  return {links,neighbors,outline:outline(layout.id)};
}
export function roomFloorAt(room,y) {
  if(!room.planV4) return Math.floor(y/3);
  return room.planV4.slabs.reduce((a,b)=>Math.abs(a.y-y)<=Math.abs(b.y-y)?a:b).floor;
}
export function districtGround(c) {
  const layout=c.districtLayout,slabs=layout.surfaces.map(s=>({...s,...ringBounds(s.outline),y:surfaceY(s,s.outline[0])}));
  const byId=new Map(slabs.map(s=>[s.id,s]));
  const layer=c.currentLayer??byId.get(layout.spawn?.surface)?.layer??0;
  const treads=[];
  for(const link of connectionsOf(layout,c.roads,c.cityOverview)) {
    if(link.machine||link.kind==='ladder') continue;
    const pts=stepsOf(link);
    const from=byId.get(link.from.surface)?.layer,to=byId.get(link.to.surface)?.layer;
    for(let i=1;i<pts.length;i++) {
      // 逐段从踏鼻向高端定向。区际道路可整体翻转，折返梯也可能先上后下。
      let a=pts[i-1],b=pts[i];
      if(link.steps&&a.y>b.y) [a,b]=[b,a];
      const length=Math.hypot(b.x-a.x,b.z-a.z);
      if(!length) continue;
      const ux=(b.x-a.x)/length,uz=(b.z-a.z)/length;
      treads.push({a,b,ux,uz,length,width:link.width,ramp:!link.steps,kind:link.kind,surface:link.id,from,to,
        layer:((i-1)*2<pts.length?from:to)??from??to??layer});
    }
  }
  function support(s,p) {
    return {y:surfaceY(s,p),surface:s.id,layer:s.layer,kind:s.kind,normal:surfaceNormal(s,p),
      elevated:['bridge_deck','catwalk','boardwalk','tree_deck','roof_walk'].includes(s.kind)};
  }
  function clear(s,p) {
    const y=surfaceY(s,p);
    return (s.ceiling==null||s.ceiling-y>=1.8-1e-6)&&!layout.lots.some(l=>
      y+1.8>l.base.y-l.base.plinth+1e-6&&y<l.base.y+Math.max(1,l.stories)*3-1e-6&&inRing(p,l.footprint));
  }
  function eligible(p,hint) {
    return slabs.filter(s=>(hint==null||s.layer===hint)&&onSurface(s,p))
      .sort((a,b)=>Math.abs(surfaceY(a,p)-p.y)-Math.abs(surfaceY(b,p)-p.y));
  }
  function ahead(p,hint) {
    const s=eligible(p,hint)[0]??eligible(p)[0];
    return walk(p,hint,Infinity)??(s&&support(s,p));
  }
  function walk(p,hint,tolerance=.60001) {
    let best=null,dist=tolerance;
    for(const t of treads) {
      if(hint!=null&&hint!==t.layer&&hint!==t.from&&hint!==t.to) continue;
      const {a,b,ux,uz,length,ramp}=t,x=p.x-a.x,z=p.z-a.z,along=x*ux+z*uz;
      if(along<-.00001||along>length+.00001||Math.abs(x*uz-z*ux)>t.width*.5) continue;
      const slope=ramp?(b.y-a.y)/length:0;
      const y=ramp?a.y+along*slope:along<.00001?Math.max(Math.min(a.y,b.y),Math.min(Math.max(a.y,b.y),p.y)):b.y;
      if(Math.abs(y-p.y)>=dist) continue;
      best={y,surface:t.surface,layer:t.layer,kind:t.kind,
        elevated:t.kind==='bridge',normal:{x:-ux*slope,y:1,z:-uz*slope}};
      dist=Math.abs(y-p.y);
    }
    const s=eligible(p,hint).find(s=>clear(s,p));
    if(s&&Math.abs(surfaceY(s,p)-p.y)<=dist) return support(s,p);
    return best;
  }
  // 高程带只在脚下确有另一层可走面时决定优先级。整段梯道从两端都可进入。
  function obscured(p,band) {
    if(band===layer) return false;
    const current=walk(p,layer,Infinity);
    return !!current&&Math.abs(current.y-p.y)>=1.8-1e-5;
  }
  function pick(origin,dir) {
    let nearest=Infinity,point;
    const at=t=>({x:origin.x+dir.x*t,y:origin.y+dir.y*t,z:origin.z+dir.z*t});
    for(const s of slabs) {
      const e=s.elevation;
      let t=(s.y-origin.y)/dir.y;
      if(e.kind==='plane') t=(surfaceY(s,origin)-origin.y)/(dir.y-e.gx*dir.x-e.gz*dir.z);
      if(e.kind==='samples'&&(dir.x||dir.z)) {
        // 每个网格单元是双线性曲面，代入视线后解一元二次方程。
        const cuts=[0];
        for(const axis of ['x','z']) {
          if(!dir[axis]) continue;
          const lo=s[axis+'0'],hi=s[axis+'1'],base=e.origin?.[axis]??lo;
          for(let i=Math.floor((lo-base)/e.grid);i<=Math.ceil((hi-base)/e.grid);i++) {
            const time=(base+i*e.grid-origin[axis])/dir[axis];
            if(time>0) cuts.push(time);
          }
        }
        cuts.sort((a,b)=>a-b);
        const offset=u=>at(u).y-surfaceY(s,at(u));
        t=Infinity;
        for(let i=1;i<cuts.length;i++) {
          const a=cuts[i-1],b=cuts[i],start=offset(a),end=offset(b);
          const u=2*(end+start-2*offset((a+b)*.5)),v=end-start-u;
          const root=k=>{
            const time=a+(b-a)*k;
            if(k>=0&&k<=1&&time<t&&onSurface(s,at(time))&&clear(s,at(time))) t=time;
          };
          if(Math.abs(u)<1e-7) root(-start/v);
          else {
            const delta=Math.sqrt(v*v-4*u*start);
            root((-v-delta)/(2*u));root((-v+delta)/(2*u));
          }
        }
      } else if(e.kind==='samples') t=(surfaceY(s,origin)-origin.y)/dir.y;
      if(!(t>=0&&t<nearest)) continue;
      const p=at(t);
      if(!onSurface(s,p)||!clear(s,p)) continue;
      p.y=surfaceY(s,p);
      if(obscured(p,s.layer)) continue;
      point=p;nearest=t;
    }
    for(const {a,b,ux,uz,length,width,ramp,layer:band,from,to} of treads) {
      const start=(origin.x-a.x)*ux+(origin.z-a.z)*uz,speed=dir.x*ux+dir.z*uz;
      const grade=ramp?(b.y-a.y)/length:0;
      const t=((ramp?a.y:b.y)+grade*start-origin.y)/(dir.y-grade*speed);
      const cross=p=>Math.abs((p.x-a.x)*uz-(p.z-a.z)*ux)<=width/2;
      const available=p=>cross(p)&&(layer===from||layer===to||!obscured(p,band));
      if(t>=0&&t<=nearest+.001&&start+t*speed>=0&&start+t*speed<=length&&available(at(t))) {
        nearest=t;point=ramp?at(t):b;
      }
      if(!ramp&&speed) {
        const f=-start/speed,p=at(f);
        if(f>=0&&f<nearest&&(p.y-a.y)*(p.y-b.y)<=0&&available(p)) {point=b;nearest=f;}
      }
    }
    return point&&{x:point.x,y:point.y,z:point.z};
  }
  return {walk,pick,ahead,obscured,heightAt:surfaceY,layer,slabs,treads,layout,top:Math.max(...slabs.flatMap(s=>s.outline.map(p=>surfaceY(s,p))),...treads.map(t=>t.b.y))+1};
}
