import * as T from '../three.module.js';
import {floorOrders} from '../scene-catalog.js';
import {sides,axes,sizeOf,widthOf,depthOf,grain,gridFor,keyOf,yawFor,moved,rise,shaftBounds,traceryAt,paneColors,stableCode,bayOrnament,grateSeat} from './layout.js';
// 旧场景的画布材质在 geometry 入口初始化。城市挂点也能在不创建 DOM、
// 不循环装载 library 与街景的情况下独立读取多室装配接口。
let group,box,rod,cylinder,batch,discardGeometry,fromPieces,skin,disposeSkin;
export function bindBuildingMaterials(kit) {
  ({group,box,rod,cylinder,batch,discardGeometry,fromPieces,skin,disposeSkin}=kit);
}

const both=[-1,1];
const timber='#664638',iron='#554b51',stone='#80736a';
const offset=(p,d,side)=>(p.z-d.z)*axes[side][0]-(p.x-d.x)*axes[side][1];
function wallFrame(d,side,outset=0) {
  const yaw=yawFor(side),distance=sizeOf(d,side)[1]/2+outset;
  const root=new T.Group();
  root.rotation.y=yaw;
  root.position.set(-Math.sin(yaw)*distance,0,-Math.cos(yaw)*distance);
  root.userData.boundary=side;
  root.name='墙面/'+side;
  return root;
}
function openings(deck,side,env) {
  const gates=deck.exits.filter(exit=>exit.side===side && exit.kind!=='door').map(e=>offset(e.gate,deck,side));
  for (const l of env.links) {
    if(l.access || l.from!==deck.id && l.to!==deck.id) continue;
    const from=l.from===deck.id;
    const toward=from?l.side:sides[(sides.indexOf(l.side)+2)%4];
    if (toward===side) gates.push(offset(from?l.path[0]:l.path.at(-1),deck,side));
  }
  return [...new Set(gates)].sort((a,b)=>a-b);
}

export function foundation(frame,deck) {
  const width=widthOf(deck),depth=depthOf(deck),slim=frame.detail.far;
  // 露台下面有人走时，把底板封在已验算的 .25 格板厚里，板面仍在 -.125。
  return frame.make('WAY-11','deck/base',(art,kit)=>{
    const part=art.WAY_11_1(kit,{width,depth,slim});
    if (!slim) {part.scale.y=.5;part.position.y=-.0625;}
    return part;
  },{reuse:[width,depth,slim]});
}
export function fittedFloor(deck,frame,seed,env) {
  const order=floorOrders[deck.style];
  if(!order) return null;
  const {far}=frame.detail;
  const width=widthOf(deck),depth=depthOf(deck),hx=(width-1)/2,hz=(depth-1)/2;
  const world=env.world(deck);
  const origin=[world.x-hx,world.z-hz];
  const gates=sides.map(side=>openings(deck,side,env));
  const rimEdges=gridFor(env).edges.filter(e=>e.p.sheet.section===env.section && e.p.sheet.deck===deck.id &&
    !e.stair && e.p.sheet.kind==='floor');
  const exposed=new Set(rimEdges.map(e=>keyOf(e.p)+'/'+e.side));
  // 同一座城只在多路会合的宽地保留铜镶石心，连接街和门前以整幅错缝铺石接续。
  const hub=world.x===0 && world.z===0 || gates.filter(a=>a.length).length===4 && seed%5===1;
  const inset=deck.style==='town' && hub && width>=5 && depth>=5 && frame.make('WAY-10','deck/inlay',(art,kit)=>
    art.packStatic(kit,art.court(kit,{seed})),{reuse:[seed],free:(o,art,kit)=>art.releasePack(kit,o)});
  const surface=frame.make(order,'deck/'+deck.style,(art,kit)=>{
    if (deck.style==='town') {
      if(!inset) return fromPieces(art.layCourse(T,kit,{width,depth,seed,origin,far}),['createPaver']);
      const rim=new T.Group();
      // 中央五格嵌石完整保留。外围铺到当前地块的边界，世界坐标跨段连续。
      const strip=(x,z,w,h)=>{
        if(w<1 || h<1) return;
        const at=[world.x+x-(w-1)/2,world.z+z-(h-1)/2];
        const band=art.layCourse(T,kit,{width:w,depth:h,seed,origin:at,far});
        band.position.set(x,0,z);rim.add(band);
      };
      for(const sign of both) {
        strip(sign*(width+5)/4,0,(width-5)/2,depth);
        strip(0,sign*(depth+5)/4,5,(depth-5)/2);
      }
      return fromPieces(rim,rim.children.length?['createPaver']:[]);
    }
    const family=Number(order.slice(-1));
    const used=new Set();
    const choose=(i,j,v)=>{
      if (family!==4) return {kind:(v+seed)%5===0?2:1};
      const x=i-hx,z=j-hz;
      const key=keyOf({x:deck.x+x,y:deck.y,z:deck.z+z});
      const edges=sides.map((side,k)=>exposed.has(key+'/'+side) && !gates[k].includes([x,z,-x,-z][k]));
      for (let k=0;k<4;k++) if (edges[k]&&edges[(k+1)%4])
        return {kind:2,turn:(k+3)%4};
      const k=edges.indexOf(true);
      // 铜缝露台砖只沿真正的落差或压边走一圈。中央换回错缝青石，避免把排水线密铺到脚底。
      if(k>=0) return {kind:1,turn:(k+2)%4};
      const rim=Math.min(hx-Math.abs(x),hz-Math.abs(z));
      if(rim===1 && Math.min(width,depth)>=9)
        return {kind:1,cut:'S',turn:hx-Math.abs(x)<hz-Math.abs(z)?1:0};
      return {family:3,kind:grain(world,x,z,seed)%4===0?2:1,turn:(v%2)*2};
    };
    const pick=(i,j,v)=>{
      const choice=choose(i,j,v);
      used.add('WAY_0'+(choice.family??family)+'_'+choice.kind);
      return choice;
    };
    return fromPieces(art.consolidate(art.patchwork({width,depth,family,seed,origin,choose:pick})),used);
  },{also:deck.style==='terrace'?['WAY-03']:[],
    reuse:[seed,origin,width,depth,gates,far,!!inset,[...exposed]],free:discardGeometry});
  if(!surface || !inset) return surface;
  const plaza=new T.Group();
  plaza.add(surface,inset);
  return plaza;
}

// 只封真实落差，不在连接街巷、楼梯或门户的共边加门柱。按连续的格段合并栏杆。
function railing(deck,side,frame,env,gates) {
  const rim=wallFrame(deck,side);
  const tiles=gridFor(env).edges.filter(e=>e.p.sheet.section===env.section && e.p.sheet.deck===deck.id && e.p.sheet.kind==='floor' &&
      e.side===side && !e.stair)
    .map(e=>offset(e.p,deck,side)).filter(x=>gates.every(c=>Math.abs(c-x)>1)).sort((a,b)=>a-b);
  const runs=[];
  for(const x of tiles) {
    const last=runs.at(-1);
    if(last && last[1]===x-.5) last[1]++;
    else runs.push([x-.5,x+.5]);
  }
  if(!runs.length) return null;
  const piece=frame.make('WAY-12','edge/'+side,(art,kit)=>{
    const bar=new T.Group();
    for(const [a,b] of runs) {
      const count=Math.ceil((b-a)/2.5),length=(b-a)/count;
      for(let i=0;i<count;i++) {
        const unit=art.WAY_12_3(kit,{length});
        unit.position.x=a+(i+.5)*length;
        bar.add(unit);
      }
    }
    return art.packStatic(kit,bar);
  },{reuse:[runs],free:(o,art,kit)=>art.releasePack(kit,o)});
  if(piece) rim.add(piece);
  else for(const [a,b] of runs) {
    for(const h of [.12,.7]) box(rim,timber,(a+b)/2,h,0,b-a,.088,.117,'wood');
    for(let i=a+.15;i<b;i++) box(rim,iron,i,.36,0,.09,.72,.09,'metal');
  }
  return rim;
}

// 高厅的五联彩窗。立梃、铅线与放射肋分别按洞宽重排，余白能看见外侧天气。
function lancets(socket,w) {
  const r=w.width/2,h=w.height-r,y=.9+h;
  const color=(x,v)=>{
    const [a,b,c]=paneColors[traceryAt(w,x,v)]||[95,84,94];
    return (a<<16)|(b<<8)|c;
  };
  for(let i=0;i<=5;i++) {
    const x=w.width*(i/5-.5),dx=w.width/5,dy=h/6;
    box(socket,stone,x,.90+h/2,.05,.089,h,.22,'stone');
    if(i===5) continue;
    for(let k=0;k<6;k++) {
      const v=dy*(k+.5),u=x+dx/2;
      box(socket,iron,u,.9+k*dy,.04,dx,.047,.081,'metal');
      const tint=color(u,v);
      // 每片有色玻璃只占本格的一部分，背后的天气层不会被一张不透明大板封死。
      box(socket,tint,u,.90+v,.013,dx*.61,dy*.78,.029,'glaze');
      for(const s of both) rod(socket,iron,[u,.90+v+dy*.47*s,.055],[x+.055,.90+v,.055],.022,'metal');
    }
  }
  box(socket,stone,0,y,.043,w.width+.14,.095,.26,'stone');
  const at=(a,l,z)=>[Math.cos(a)*l,y+Math.sin(a)*l,z];
  for(let i=0;i<10;i++) {
    const a=i*Math.PI/10,b=(i+1)*Math.PI/10;
    rod(socket,iron,at(a,0,.06),at(a,r,.06),.07,'metal');
    rod(socket,iron,at(a,.51*r,.06),at(b,.51*r,.06),.071,'metal');
    rod(socket,i===4||i===5?'#b59c7a':stone,at(a,r,.083),at(b,r,.083),.202,'stone');
    for(const v of [.32,.74]) {
      const mid=(a+b)/2,[x,p]=at(mid,r*v,0);
      const pane=box(socket,color(x,p-.90),x,p,.014,r*v*.26,r*.35,.028,'glaze');
      pane.rotation.z=mid-Math.PI/2;
    }
  }
  for(const s of both) for(let i=0;i<18;i++) {
    const d=r/18,l=r-Math.sqrt(r*r-(d*(i+.5))**2);
    box(socket,stone,s*(r-l/2),y+(i+.5)*d,0,l,d+.001,.37,'stone');
  }
  batch(socket);
}

// 窗洞的宽、高、底沿取服务端的开口。暗处没有虚构的室外灯光。
function glazing(root,w,frame) {
  const {far}=frame.detail;
  const socket=group(root,w.offset,0,0);
  socket.userData.window=w;
  if(w.tracery) {
    lancets(socket,w);
    frame.record(socket,'vault','vault/window/'+w.side,w,'glass');
    return socket;
  }
  const unit=frame.make('WIN-01A','window/'+w.side+'/'+w.offset,(art,kit)=>
    art.assemble(kit,'01',{far,open:1,transmit:true}),{also:['WIN-01B'],reuse:[far]});
  if(unit) {
    unit.position.set(0,.81,0);unit.rotation.y=Math.PI;
    socket.add(unit);
  } else {
    const h=w.height,low=.90;
    box(socket,'#516076',0,low+h/2,-.053,w.width,h,.035,'glaze');
    for(const x of [-.5,0,.5]) box(socket,timber,x*w.width,low+h/2,0,.048,h,.14,'wood');
    for(const y of [0,.5,1]) box(socket,timber,0,low+h*y,0,w.width+.09,.06,.14,'wood');
    batch(socket);
  }
  return socket;
}

// 只装已经能通行的门。移门外置轨道只占一侧实墙，隔帘收起后留有双向净宽。
// 结构墙 2.20 的净高在门内侧控制。轨道及其包边在墙的另一侧，不穿过玩家或家具。
function door(root,side,x,slide,frame) {
  const id=slide?'04':'05';
  const part=frame.make('DRS-'+id+'A','door/'+side+'/'+x,art=>
    art.door(id,{open:1,bolt:0,detail:frame.detail.far?'map':'near'}),
    {also:['DRS-'+id+'B'],reuse:[id,frame.detail.far],free:(node,art)=>art.free(node)});
  if (part) {
    part.position.set(x,0,-.39);
    root.add(part);
  }
}

// 新街墙的原工厂一次为一个开口排段。合并成一条墙线后一次求相邻接触区，
// 门窗相邻时也只留一份拼口。压顶从整墙取，避免在各段接头上叠加端盖。
function streetWall(art,family,length,{doors,windows,seed}) {
  let left=-length/2;
  const entries=[];
  function segment(width,opening='') {
    if(width<=0) return;
    const mid=left+width/2;
    for(const e of art.linePlan(width,{opening,cap:false})) {
      e.at[0]+=mid;
      entries.push(e);
    }
    left+=width;
  }
  for (const x of [...doors,...windows].sort((a,b)=>a-b)) {
    segment(x-1-left);
    segment(2,doors.includes(x)?'door':'window');
  }
  segment(length/2-left);
  entries.push(...art.linePlan(length).filter(e=>e.part==='A4'));
  return art.wallSet(family,entries,{seed});
}

// 带高门的墙按洞口切成独立墙肢、裙墙和过梁。两侧都有厚度，剖开上层时保留独立的地脚。
export function cutWall(root,span,height,cuts,wood,seed,thickness=.34,defer=false) {
  const wall=group(root);
  const cladding=wood?'#97735b':'#867a75';
  const fill=(a,b,low,high)=>{
    const x=(a+b)/2,w=b-a,h=high-low;
    if(w<.004 || h<.004) return;
    box(wall,cladding,x,(low+high)/2,0,w,h,thickness,wood?'wood':'stone');
    const end=thickness/2+.014;
    // 两面都有压条和脚线，回望时看不到空面的拐角。
    if(wood) {
      const count=Math.max(1,Math.ceil(w/1.64));
      for(const sign of both) {
        for(let i=0;i<=count;i++) {
          const u=a+.037+(w-.074)*i/count;
          box(wall,timber,u,low+h/2,end*sign,.073,h,.057,'wood');
        }
        for(const y of [.09,.81,high-.081]) if(y>low+.052 && y<high-.052)
          box(wall,timber,x,y,sign*end,w,.098,.063,'wood');
        if (h>1.75 && w>1.04) {
          for(let i=0;i<count;i++) {
            const right=(seed+i)%2===1;
            const s=a+i*w/count+.042,f=a+(i+1)*w/count-.042;
            rod(wall,timber,[right?s:f,high-.094,sign*end],
              [right?f:s,Math.max(low+.09,high-.84),sign*end],.076,'wood');
          }
        }
      }
    } else {
      const rows=Math.ceil(h/.42),dh=h/rows;
      for(let j=0;j<rows;j++) {
        const size=w/Math.max(1,Math.ceil(w/.84));
        for(let start=a-(j%2)*size*.5;start<b-.001;start+=size) {
          const l=Math.max(start,a),r=Math.min(start+size,b);
          if(r-l<.03) continue;
          box(wall,(j+Math.round(start*4)+seed)%3?'#8c8079':'#706970',(l+r)/2,
            low+(j+.5)*dh,0,r-l-.012,dh-.011,thickness+.033,'stone');
        }
      }
    }
  };
  // 门上有窗、上下层错缝时按横向分段求全部空洞的并集，避免上层墙裙封死下一层。
  const edges=Array.from(new Set([-span/2,span/2,...cuts.flatMap(c=>[c.x-c.width/2,c.x+c.width/2])]))
    .filter(u=>Math.abs(u)<=span/2).sort((a,b)=>a-b);
  for(let i=1;i<edges.length;i++) {
    const a=edges[i-1],b=edges[i],u=(a+b)/2;
    let y=0;
    for(const c of cuts.filter(c=>Math.abs(c.x-u)<c.width/2).sort((p,q)=>p.low-q.low)) {
      fill(a,b,y,c.low);
      y=Math.max(y,c.high);
    }
    fill(a,b,y,height);
  }
  for(const {x,width,low,high} of cuts) {
    if(high<height-.08) box(wall,wood?timber:stone,x,high+.054,0,width+.14,.108,thickness+.13,wood?'wood':'stone');
    if(low>.075) box(wall,timber,x,low-.037,0,width+.15,.074,thickness+.163,'wood');
  }
  box(wall,wood?timber:iron,0,height+.028,0,span+.049,.076,thickness+.09,wood?'wood':'stone');
  if(!defer) batch(wall);
  return wall;
}

function footings(platform,deck,side,openings,span,wood) {
  const foot=wallFrame(deck,side,.25);
  const plinth=(l,r)=>{
    if(r-l<.01) return;
    box(foot,wood?'#443035':'#534d56',(l+r)/2,-.06,.02,r-l,.12,.545,wood?'wood':'stone');
    box(foot,wood?'#634135':'#998175',(l+r)/2,.059,.04,r-l,.118,.389,wood?'wood':'stone');
  };
  let l=-span/2;
  for(const c of [...openings].sort((a,b)=>a.x-b.x)) {
    if(c.low>0) continue;
    plinth(l,c.x-c.width/2);l=c.x+c.width/2;
  }
  plinth(l,span/2);
  batch(foot);
  platform.add(foot);
}

function roomProps(root,side,holes,span,frame,env,d,scene) {
  const at=point=>moved(d,side,point,span/2+.75);
  const first=env.windows.find(w=>w.deck===d.id && !w.tracery);
  if(first?.side===side) {
    const u=first.offset;
    const curtain=frame.make('HME-22','room/valance/'+side,art=>art.HME_22_2({open:.92}),
      {reuse:[u],free:discardGeometry});
    if(curtain) {
      curtain.position.set(u,1.66,.244);curtain.scale.x=.76;root.add(curtain);
      curtain.userData.wind={kind:'cloth',fixed:true};
    }
    const lamp=frame.make('LIT-08','room/sill/'+side,art=>art.LIT_08_1({lit:false}),
      {reuse:[u],free:(o,art)=>art.disposeGeometry(o)});
    if(lamp) {
      // 灯底贴在窗台前端的独立托板上。无明确窗灯依据时，无论天色和楼面亮度均熄灯。
      const shelf=group(root,u-.28,.91,.279);
      box(shelf,timber,0,-.046,0,.608,.092,.446,'wood');
      lamp.scale.setScalar(.68);shelf.add(lamp);
    }
  }
  if (side!=='north' || !scene.space.parts.some(p=>p.id==='counter')) return;
  const [width]=sizeOf(d,side);
  const peg=[0,-1,1,-3,3].find(x=>Math.abs(x)+.57<width/2 &&
    holes.every(c=>Math.abs(c.x-x)>c.width/2+.59) && !env.mounts.some(m=>{
      const p=at(x);
      return m.deck===d.id && m.size.height>1.1 && Math.abs(p.x-m.at.x)<m.size.width/2+.64 &&
        Math.abs(p.z-m.at.z)<m.size.depth/2+.64;
    }));
  if(peg===undefined) return;
  const keys=frame.make('CIV-40','room/keys/'+side,art=>art.CIV_40_1(),{reuse:[peg]});
  if(keys) {
    keys.position.set(peg,1,.29);
    root.add(keys);
    return peg;
  }
}

// 沿两根墙柱之间的实墙挂织物、嵌木画或收存绳索。背板和挂钩都在墙裙的进深内。
// 装饰跟随整面墙剖开，没有取用面、物品内容或独立光源。
function wallBay(root,x,z,w,code,family,wood) {
  const g=group(root,x,1.656,z),gold='#d4ae73',dark='#50353a',ivory='#e0c8a1';
  const edge=wood?'#885936':'#94705c';
  const coat=['#a35845','#456878','#685077','#917040','#497165'][(code>>>9)%5];
  if(family==='wheel') {
    // 贴墙收起的绞轮。辐条、围铁和包铜的轮毂分别受光。
    const r=Math.min(w*.399,.524);
    box(g,edge,0,0,.017,.135,1.24,.092,'wood');
    const point=(i,h,d)=>[h*Math.cos(i*Math.PI/8),h*Math.sin(i*Math.PI/8),d];
    for(let i=0;i<16;i++) {
      rod(g,i%4?edge:gold,point(i,r,.076),point(i+1,r,.076),.091,'wood');
      rod(g,iron,point(i,r+.036,.108),point(i+1,r+.036,.108),.046,'metal');
      if(!(i%2)) rod(g,'#b18154',[0,0,.064],point(i,r,.064),.061,'wood');
    }
    for(const [a,d,c] of [[.132,.098,iron],[.086,.131,gold],[.041,.151,dark]])
      cylinder(g,c,0,0,d,a,a,.031,'metal',10).rotation.x=Math.PI/2;
  } else if(family==='rack' || family==='dye') {
    // 壁龛里的陶罐做成浅浮雕。托板起自实墙，最高处留给上方的横梁。
    const glaze=[coat,'#9a6047','#59827a','#bd9166','#745175'];
    const jars=(y,n)=>{
      box(g,dark,0,y,.058,w,.092,.167,'wood');
      box(g,'#bf915d',0,y+.023,.136,w,.036,.039,'wood');
      for(const s of both) rod(g,edge,[s*w*.343,y-.208,-.02],[s*w*.343,y-.046,.104],.062,'wood');
      for(let i=0;i<n;i++) {
        const x=w*.89*((i+.5)/n-.5),r=Math.min(w/n*.362,.158);
        const h=.18+.043*((code>>>(i*3))%5),c=glaze[(i+(code>>>6))%glaze.length];
        const band=(low,top,a,b,color)=>{
          const part=cylinder(g,color,x,y+.046+h*(low+top)/2,.062,r*b,r*a,h*(top-low),'stone',9);
          part.scale.z=Math.min(.081,r)*a;
        };
        band(0,.58,.72,1,c);band(.58,.82,1,.49,c);
        band(.82,.94,.49,.49,dark);band(.94,1,.6,.61,ivory);
        band(.46,.53,1,1,gold);
      }
    };
    jars(.186,Math.max(2,Math.round(w/.422)));
    if(family==='rack') jars(-.486,Math.max(2,Math.round(w/.528)));
    else for(let i=-1;i<=1;i++) {
      const len=.527+.068*((code>>>(i*4+8))%4),x=i*w*.245;
      box(g,glaze[i+2],x,.11-len/2,.081,w*.19,len,.062,'cloth');
      box(g,ivory,x,.166-len,.116,w*.19,.032,.026,'cloth');
      for(const s of both) box(g,gold,x+s*w*.076,.11-len/2,.117,.018,len,.022,'cloth');
    }
  } else if(family==='coil') {
    const a=w*.4;
    for(const s of both) {
      rod(g,edge,[-a*s,-.73,.006],[a*s,.73,.006],.092,'wood');
      box(g,dark,a*s,.451,.024,.108,.225,.092,'metal');
      box(g,gold,a*s,.451,.082,.057,.057,.034,'metal');
    }
    box(g,dark,0,.439,.026,w,.102,.102,'wood');
    box(g,edge,0,.476,.072,w,.029,.063,'wood');
    // 缠绳从托钉两侧垂下，松紧随墙垛宽度变化。
    const u=w*((code>>>6)%2?.219:-.219),r=Math.min(.206,w*.178);
    box(g,iron,u,.355,.056,.081,.086,.157,'metal');
    for(const s of both) {
      const p=t=>[u+(r+s*.023)*Math.cos(t),-.045+(.382+s*.013)*Math.sin(t),.076+s*.019];
      for(let i=0;i<12;i++) rod(g,s<0?'#987150':'#c59d68',p(i*Math.PI/6),p((i+1)*Math.PI/6),.046,'cloth');
    }
    rod(g,'#d4ad74',[u,.32,.116],[u+r*.96,-.58,.116],.039,'cloth');
  } else if(family==='picture') {
    const y=.466;
    // 有榫头的木嵌画，三道山脊和一轮浅月都没有自发光材质。
    box(g,dark,0,0,.018,w,1.096,.067,'wood');
    box(g,coat,0,0,.056,w-.105,.944,.036,'wood');
    for(const s of both) {
      box(g,edge,0,s*.52,.072,w+.046,.072,.089,'wood');
      box(g,gold,0,s*y,.091,w-.028,.026,.046,'metal');
      box(g,edge,(w*.5-.039)*s,0,.07,.076,1.015,.068,'wood');
    }
    cylinder(g,ivory,w*.216,.19,.088,.104,.104,.024,'wood',10).rotation.x=Math.PI/2;
    for(let i=0;i<12;i++) {
      const u=(i+.5)/12-.5;
      const ridge=.258+Math.max(.483-1.59*Math.abs(u+.127),.365-1.41*Math.abs(u-.25));
      const h=.152+Math.max(0,.208-1.13*Math.abs(u-.091));
      for(const [v,depth,c] of [[ridge,.098,'#c49e7e'],[h,.121,'#3e4755']])
        box(g,c,u*(w-.18),-.441+v*.5,depth,(w-.18)/12+.001,v,.026,'wood');
    }
  } else {
    const a=Math.min(1.013,w-.137);
    box(g,edge,0,.728,.018,a+.145,.069,.104,'wood');
    for(const s of both) box(g,gold,s*(a+.082)/2,.72,.062,.074,.129,.079,'metal');
    for(let i=-3;i<=3;i++) {
      const v=i/7,h=1.17+.226*(1-2*Math.abs(v));
      box(g,coat,v*a,.71-h*.5,.036-(i%2)*.012,a/7+.002,h,.041,'cloth');
      box(g,gold,v*a,.684-h,.071,a/7-.012,.046,.022,'cloth');
    }
    for(const s of both) {
      box(g,gold,a*s*.431,.08,.084,.033,1.214,.022,'cloth');
      rod(g,ivory,[0,-.22,.088],[s*a*.318,.09,.088],.041,'cloth');
      rod(g,gold,[0,-.11,.09],[s*a*.287,.183,.09],.032,'cloth');
    }
    box(g,ivory,0,.24,.089,.206,.206,.036,'cloth').rotation.z=Math.PI/4;
    box(g,coat,0,.24,.116,.09,.09,.025,'cloth').rotation.z=Math.PI/4;
  }
}

// 墙裙、嵌板和墙柱以可用的实墙为单位。避开真实窗扇、门扇和整道井口，装饰不进入脚点。
function paneling(root,span,holes,wood,hall,height,seed,far,decor) {
  const trim=group(root);
  const axis=hall?.263:.209,body=wood?'#603c30':'#7d6d63',edge=wood?'#a7794e':'#ba9869';
  const panel=wood?'#815038':hall?'#af9980':'#8b7870',shade=wood?'#372635':'#554450';
  const strip=(x,y,out,w,h,d,c,finish=wood?'wood':'stone')=>{
    if(w>.016) box(trim,c,x,y,axis+out,w,h,d,finish);
  };
  const limits=[...holes].sort((l,r)=>l.x-r.x);
  let left=-span*.5+.085,last;
  function fill(a,b) {
    const width=b-a;
    if(width<.19) return;
    const c=(a+b)/2;
    strip(c,.398,.008,width,.711,.109,body);
    strip(c,.12,.057,width,.103,.176,shade);
    strip(c,.718,.054,width,.115,.181,edge);
    strip(c,.784,.021,width,.043,.149,shade);
    const count=Math.max(1,Math.round(width/1.16)),unit=width/count;
    for(let i=0;i<count;i++) {
      const x=a+unit*(i+.5);
      strip(x,.421,.068,unit-.106,.433,.045,shade);
      strip(x,.418,.089,unit-.163,.367,.036,panel);
      if(far || unit<.59) continue;
      for(const s of both) strip(x,.417+s*.153,.113,unit-.207,.019,.023,edge,'metal');
      if((seed+i)%2 || hall) strip(x,.405,.119,.086,.086,.035,edge,'metal');
    }
    const n=Math.max(1,Math.ceil(width/2.16));
    if(width<.49) return;
    const step=(width-.218)/n;
    if(!hall && !far && step>1.21 && decor) {
      // 隔一跨留一段空墙，短墙只留一件。梁端、窗帘、墙上钥匙和高家具都优先。
      for(let i=(seed>>>3)%Math.min(n,2);i<n;i+=2) {
        const x=a+.109+step*(i+.5),w=step-.368;
        const {deck,side,peg,env,depth}=decor,p=moved(deck,side,x,depth*.5);
        if(peg!=null && Math.abs(x-peg)<w*.5+.614) continue;
        if(env.mounts.some(m=>m.deck===deck.id && m.size.height>.885 &&
          Math.abs(m.at.x-p.x)<m.size.width/2+(axes[side][0]?.23:w*.5) &&
          Math.abs(m.at.z-p.z)<m.size.depth/2+(axes[side][1]?.23:w*.5))) continue;
        const code=grain(env.origin,p.x,p.z,seed);
        last=bayOrnament(code,env.world(deck).y<0,last);
        wallBay(trim,x,axis+.017,w,code,last,wood);
      }
    }
    for(let i=0;i<=n;i++) {
      const x=a+.109+(width-.218)*i/n;
      strip(x,height*.5,.038,.164,height,.135,body);
      strip(x,height*.5,.111,.069,height-.17,.058,edge);
      for(const y of [.205,.724,height-.295]) {
        strip(x,y,.108,.25,.143,.162,body);
        strip(x,y+.076,.108,.266,.038,.189,edge,'metal');
      }
      if(hall) {
        const R=height-1.1;
        strip(x,R*.5+.794,.167,.149,R,.144,'#938275');
        for(const y of [1.05,2.63,height-.51]) strip(x,y,.165,.297,.159,.202,edge);
      }
    }
    if(hall && width>1.28 && !far) {
      const dye=['#80433e','#405b6c','#433b60','#653e52'][seed%4],w=Math.min(1.27,width*.51);
      const top=height-.9,drop=Math.min(height-2.04,4.55);
      strip(c,top,.197,w+.26,.083,.07,edge,'metal');
      strip(c,top-drop/2,.196,w,drop,.047,dye,'cloth');
      for(const s of both) strip(c+s*w*.415,top-drop*.5,.228,.044,drop,.031,edge,'cloth');
      box(trim,edge,c,top-drop*.68,axis+.246,w*.354,w*.354,.025,'cloth').rotation.z=Math.PI/4;
      for(const s of both) {
        rod(trim,edge,[c,top-drop*.52,axis+.251],[c+s*w*.31,top-drop*.37,axis+.251],.039,'cloth');
      }
      strip(c,top-drop*.68,.272,w*.193,w*.193,.026,dye,'cloth');
      for(let i=-3;i<=3;i++) strip(c+i*w/7,top-drop-.052,.215,w*.111,.102+.055*(3-Math.abs(i)),.037,edge,'cloth');
    }
  }
  for(const hole of limits) {
    const a=hole.x-hole.width/2-.093,b=hole.x+hole.width/2+.093;
    fill(left,Math.min(a,span/2));
    if(hole.low>.80) {
      strip(hole.x,.346,.015,hole.width,.544,.105,body);
      strip(hole.x,.671,.061,hole.width+.143,.092,.19,edge);
      strip(hole.x,.338,.081,hole.width-.185,.337,.047,shade);
    }
    left=Math.max(left,b);
  }
  fill(left,span*.5-.085);
  for(const [level,c,w] of [[height-.16,body,.167],[height-.286,edge,.062],[height-.361,shade,.066]]) {
    // 门楣、过廊和高窗不能被整条檐线封住。
    let u=-span/2;
    for(const q of limits) if(q.high>level-w*.5) {
      const x=q.x-q.width*.5;
      strip((u+x)*.5,level,.068,x-u,w,.172,c);
      u=Math.max(u,q.x+q.width*.5);
    }
    strip((u+span*.5)*.5,level,.068,span*.5-u,w,.172,c);
  }
  batch(trim);
}

export function fittedWall(platform,deck,side,scene,frame,env,seed) {
  if (deck.style==='wild') return null;
  const [span,distance]=sizeOf(deck,side);
  const gates=openings(deck,side,env);
  const shaft=scene.space.links.find(l=>l.access && l.side===side && (l.from===deck.id || l.to===deck.id));
  const exterior=deck.style==='town'||deck.style==='terrace';
  const hall=env.components.roomHeight>4;
  const wood=!hall && deck.style==='timber';
  const portals=env.doors.filter(d=>d.deck===deck.id && d.side===side);
  const windows=env.windows.filter(w=>w.side===side && w.deck===deck.id);
  const holes=[...portals.map(d=>({x:d.offset,width:1.87,low:0,high:d.lintel})),
    ...gates.map(x=>({x,width:1.34,low:0,high:2.20})),
    ...windows.map(w=>({x:w.offset,width:w.width,low:.90,high:.90+w.height}))];
  if (exterior) {
    if(deck.style!=='terrace') return null;
    // 只给梯口本身让路。整条长边都去栏会令楼梯旁边八九格的楼板一直裸露。
    const mouths=shaft?[offset(shaft.from===deck.id?shaft.path[0]:shaft.path.at(-1),deck,side)]:[];
    return railing(deck,side,frame,env,[...gates,...mouths,...portals.map(d=>d.offset)]);
  }
  if(shaft) {
    // 从梯口的真实平台、踏段和扶手求洞宽，避免用一张整墙穿过转台。
    const rig=shaft.structure;
    const cuts=(rig?.surfaces??[]).flatMap(p=>{
      const a=offset(p,deck,side),r=(axes[side][0]?p.depth:p.width)/2;
      return [a-r-.12,a+r+.12];
    });
    const lo=cuts.length?Math.max(-span/2,Math.min(...cuts)):-span/2;
    const hi=cuts.length?Math.min(span/2,Math.max(...cuts)):span/2;
    holes.push({x:(lo+hi)/2,width:hi-lo,low:0,high:3.06});
  }
  const masonry=scene.ground==='clay'?['02','12','13']:scene.ground==='forest'?['06','08','09']:['05','09','10'];
  const family=(wood?['01','03','04']:masonry)[seed%3];
  const slide=gates.length===1 && (side==='north'||side==='east') && span/2-gates[0]>=2.04 &&
    windows.every(w=>w.offset<gates[0] || w.offset-gates[0]>=3) &&
    portals.every(d=>d.offset<gates[0] || d.offset-gates[0]>=3);
  const options={doors:gates,windows:windows.map(w=>w.offset),seed};
  const root=wallFrame(deck,side,.25);
  root.userData.cutaway={kind:'room',side};
  const all=[...gates,...options.windows].sort((a,b)=>a-b);
  // 同层廊口沿用 2.20 格洞，真实回程门只装于按门号开的高洞中。
  const regular=!hall && !shaft && portals.length===0 && span<=32 && all.length &&
    all.every((v,i)=>Math.abs(v)+1<=span/2 && (!i || v-all[i-1]>=2));
  const wall=regular && frame.make('WAL-'+family+'C','wall/'+side,(art,kit)=>{
    if(wood) return art.openingLine(family,{length:span,...options});
    if(Number(family)>=8) return streetWall(art,family,span,options);
    const plan=art.linePlan(family,span,options);
    return art.assemble(T,kit,plan,{seed,far:frame.detail.far,cap:true,flat:true});
  },{also:['WAL-'+family+'A'],reuse:[span,family,gates,options.windows,seed,frame.detail.far],
    free:wood?(node)=>{if(family==='01')node.traverse(o=>{
      if(o.isMesh && o.material.name.startsWith('B505')) o.geometry.dispose();
    });}:discardGeometry});
  if (wall) root.add(wall);
  else cutWall(root,span,hall?env.components.roomHeight-.10:portals.length?2.97:2.8,holes,wood,seed,hall?.46:.34);
  footings(platform,deck,side,holes,span,wood);
  for(const w of windows) glazing(root,w,frame);
  for(const x of gates) door(root,side,x,slide,frame);
  const peg=frame.detail.decor && !shaft?roomProps(root,side,holes,distance,frame,env,deck,scene):null;
  paneling(root,span,holes,wood,hall,hall?env.components.roomHeight-.12:2.87,seed,frame.detail.far,
    frame.detail.decor?{deck,side,env,depth:distance,peg}:null);
  frame.record(root,'room','wall/'+side,moved(deck,side,0,distance/2+.25),wood?'wood':'stone');
  return root;
}

// 纹样直接织在真实楼面。中心色场和回纹留出四边的门槛，踏面高度和家具选取都不改变。
function wovenField(w,d,hall,seed) {
  const rug=skin({x:0,y:0,z:0},'cloth'),root=new T.Group();
  const [dark,field,tone]=[[0x34263b,0x76393e,0xa14743],[0x213041,0x375566,0x406b71],
    [0x372637,0x593648,0x784354],[0x302c3d,0x475047,0x526655]][seed%4];
  const silk=hall?0xe4b875:0xcfa260;
  const band=(gap,y,color)=>rug.flat(0,y,0,w-2*gap,d-2*gap,color);
  const diamond=(x,z,rx,rz,y,c)=>rug.quad([x-rx,y,z],[x,y,z+rz],[x+rx,y,z],[x,y,z-rz],c);
  band(0,.003,dark);
  band(.046,.005,silk);
  band(.078,.006,dark);
  band(.239,.008,silk);
  band(.267,.009,field);
  band(.319,.01,dark);
  band(.35,.011,field);
  for(const s of both) {
    const rows=Math.round((d-.28)/.37),cols=Math.round((w-.28)/.37);
    for(let i=0;i<rows;i++) diamond(s*(w*.5-.155),(d-.28)*((i+.5)/rows-.5),.076,.143,.012,i%2?tone:silk);
    for(let i=0;i<cols;i++) diamond((w-.28)*((i+.5)/cols-.5),s*(d*.5-.155),.143,.076,.012,i%2?tone:silk);
    const warp=Math.floor(w*12);
    for(let i=0;i<warp;i++) rug.flat(w*((i+.5)/warp-.5),.006,s*(d*.5+.043),
      .054,.103+.027*(i%4),i%3?0x9f7854:silk);
  }
  const x=w/2-.457,z=d/2-.457;
  diamond(0,0,x,z,.012,tone);
  diamond(0,0,x*.86,z*.86,.013,silk);
  diamond(0,0,x*.807,z*.807,.014,dark);
  diamond(0,0,x*.73,z*.73,.015,field);
  for(const a of both) for(const b of both) {
    diamond(x*a*.78,z*b*.78,x*.164,z*.164,.014,silk);
    diamond(x*a*.78,z*b*.78,x*.109,z*.109,.016,dark);
    diamond(x*a*.227,z*b*.227,x*.19,z*.19,.016,tone);
  }
  diamond(0,0,x*.25,z*.25,.017,silk);
  diamond(0,0,x*.154,z*.154,.018,dark);
  const mat=rug.finish(root);
  mat.castShadow=false;
  root.name='内景/织毯';
  return root;
}

// 地下石地上的排水箅与磨亮的石圈。同一层平嵌，不生成第二个洞口或可拾取的东西。
function cellarGrate(x,z,seed) {
  const stone=skin({x:0,y:0,z:0},'limestone'),root=new T.Group();
  const rim=(i,r,y)=>[x+Math.cos(i*Math.PI/8)*r,y,z+Math.sin(i*Math.PI/8)*r];
  const colors=[0x776760,0x746464,0x665965,0x716569];
  for(let i=0;i<16;i++) {
    const tone=colors[(seed+i*3+(i>>2))%4];
    stone.quad(rim(i,.571,.003),rim(i+1,.571,.003),rim(i+1,.95,.003),rim(i,.95,.003),0x3b3541);
    stone.quad(rim(i+.021,.596,.005),rim(i+.979,.596,.005),rim(i+.979,.926,.005),rim(i+.021,.926,.005),tone);
    stone.quad(rim(i,.489,.006),rim(i+1,.489,.006),rim(i+1,.58,.006),rim(i,.58,.006),i%4?0x60493f:0xb08453);
    stone.quad([x,.004,z],rim(i,.492,.004),rim(i+1,.492,.004),[x,.004,z],0x292435);
    if(i%2) continue;
    const p=rim(i,.537,.009);
    stone.flat(p[0],p[1],p[2],.044,.044,0xbda474);
  }
  for(let i=-3;i<=3;i++) {
    const offset=i*.134,h=2*Math.sqrt(.512**2-offset**2);
    stone.flat(x+offset,.007,z,.078,h,0x62555a);
    stone.flat(x+offset-.026,.009,z,.021,h,0x9d7b5e);
  }
  for(const s of both) stone.flat(x,.011,z+.187*s,.93,.061,0x807068);
  stone.finish(root).castShadow=false;
  root.name='内景/地库铁箅与磨石圈';
  return root;
}

// 墙板按井壁分跨。每面从中线到压条最外侧不超过 .12 格，保留踏面、护栏和把手的净空。
function shaftWall(root,width,height,wood,seed) {
  const fill=wood?'#754b39':'#675863',post=wood?'#593832':'#706360',bronze='#af8554';
  const bays=Math.max(1,Math.round(width/1.58)),span=(width-.147)/bays;
  const floor=height/2;
  box(root,fill,0,height/2,0,width,height,.124,wood?'wood':'stone');
  for(const s of both) {
    for(let j=0;j<bays;j++) {
      const x=span*(j+.5-bays*.5);
      for(let level=0;level<2;level++) {
        const base=level*floor,variant=(seed+j+level)%3;
        const w=span-.152;
        if(wood) {
          // 深色木柱前嵌短板和斜撑。上下层错向，避免误读为门或可穿过的窗。
          const boards=Math.max(2,Math.ceil(w/.33)),pitch=w/boards;
          for(let k=0;k<boards;k++) {
            const color=['#93644a','#886044','#85533e','#946450'][(k+variant)%4];
            box(root,color,x+(k+.5-boards/2)*pitch,base+floor/2,s*.066,pitch-.012,floor-.17,.019,'wood');
          }
          const tilt=(j+level)%2?1:-1;
          for(const end of both) {
            const y=base+(end<0?.23:floor-.23),z=s*.087;
            rod(root,post,[x+end*tilt*w*.46,y,z],[x-end*tilt*w*.41,y-end*Math.min(1.03,w*.68),z],.063,'wood');
          }
          box(root,post,x,base+floor*.48,s*.078,w,.086,.047,'wood');
        } else {
          // 地下层用错缝的嵌石和两道脚线，压顶与上方木梁同宽。
          const rows=Math.ceil(floor/.45),pitch=(floor-.18)/rows;
          for(let k=0;k<rows;k++) {
            const y=base+.09+(k+.5)*pitch,split=w*(.31+.15*((k+variant)%3));
            const a=['#83746e','#736566','#766764'][(k+variant)%3];
            box(root,a,x+(split-w)/2,y,s*.069,split-.012,pitch-.017,.028,'stone');
            box(root,k%2?'#7d716e':'#88766e',x+split/2,y,s*.069,w-split-.012,pitch-.017,.028,'stone');
          }
        }
      }
    }
    for(let i=0;i<=bays;i++) {
      const x=span*(i-bays/2);
      box(root,post,x,height*.5,s*.075,.137,height,.054,wood?'wood':'stone');
      for(const y of [.32,floor-.22,floor+.22,height-.32]) {
        box(root,'#473b40',x,y,s*.086,.19,.112,.039,'metal');
        box(root,bronze,x,y,s*.11,.052,.052,.016,'metal');
      }
    }
    for(const y of [.127,floor,height-.127]) {
      box(root,post,0,y,s*.084,width,.177,.056,'wood');
      box(root,bronze,0,y+.086,s*.102,width,.027,.033,'metal');
    }
  }
  box(root,timber,0,height,0,width,.079,.237,'wood');
  batch(root);
}

// 独立内景中按实际纵深围合梯井，三面分别让视。镜头转到一侧时，仍能看见对面的承托。
function stairReturn(platform,deck,frame,env,sections) {
  if(env.kind!=='interior') return;
  for(const link of env.links) {
    const shell=shaftBounds(env,deck,link);
    if(!shell) continue;
    const {axis,mid,width,step,y,height,timbered}=shell;
    const bay=group(platform,mid.x-deck.x,y,mid.z-deck.z,yawFor(axis));
    bay.name='内景/楼梯井/'+axis;
    const seed=grain(env.origin,mid.x,mid.z,101);
    const wall=(side,w,x,z,angle,salt)=>{
      const panel=group(bay,x,0,z,angle);
      panel.name=bay.name+'/'+side;
      panel.userData.cutaway={kind:'room',side};
      shaftWall(panel,w,height,timbered,seed+salt);
      sections.push(panel);
    };
    wall(axis,width,0,0,0,0);
    for(const s of both) {
      const side=sides[(sides.indexOf(axis)+s+4)%4];
      wall(side,step-.12,s*(width/2+.006),(step+.12)*.5,-s*Math.PI*.5,s+2);
    }
    box(bay,'#4e3f40',0,.046,step*.5,width,.092,step,'stone');
    frame.record(bay,'room','room/shaft/'+axis,mid,timbered?'wood':'stone');
  }
}

export function roomDetails(platform,deck,scene,env,frame,sections) {
  if(!['stone','timber'].includes(deck.style)) return;
  const portal=env.doors.find(d=>d.deck===deck.id);
  if(portal) {
    const mat=frame.make('HME-08','room/entry/'+portal.id,art=>art.HME_08_2(),{reuse:[portal.id],free:discardGeometry});
    if (mat) {
      mat.position.set(portal.front.x-deck.x,.002,portal.front.z-deck.z);
      mat.rotation.y=yawFor(portal.side);
      platform.add(mat);
    }
  }
  // 只在实墙之间架起横梁。缩短挂链，以两段提环连接梁底，灯底留出两格以上净空。
  const high=group(platform);
  high.name='内景/梁和吊灯';
  high.userData.cutaway={kind:'frame'};
  const hall=env.components.roomHeight>4;
  stairReturn(platform,deck,frame,env,sections);
  if(env.world(deck).y>=0) {
    const w=Math.min(hall?6.66:5.23,widthOf(deck)-3.75),d=Math.min(hall?7.24:4.54,depthOf(deck)-3.75);
    const seed=stableCode(scene.frame?.section+'/'+deck.id);
    if(w>=2.27 && d>=2.27) {
      const rug=frame.fixed('room/rug',[w,d,hall,seed],()=>wovenField(w,d,hall,seed),disposeSkin);
      frame.record(rug,'room','room/rug',deck,'cloth');
      platform.add(rug);
    }
  } else {
    const seed=stableCode(scene.frame?.section+'/'+deck.id),seat=grateSeat(env,deck,seed);
    if(seat) {
      const {x,z,at}=seat;
      const grate=frame.fixed('room/grate',[x,z,seed],()=>cellarGrate(x,z,seed),disposeSkin);
      frame.record(grate,'room','room/grate',at,'stone');
      platform.add(grate);
    }
  }
  const hook=hall?env.components.roomHeight-.175:2.965;
  if(hall) {
    const w=widthOf(deck)+.98,d=depthOf(deck)+.98,top=env.components.roomHeight;
    // 每个剖分区单独让视。顶板上皮与实际截雨层同高，梁和角柱保留自己的轮廓。
    for(const sx of both) for(const sz of both) {
      const cap=group(platform,sx*w/4,top,sz*d/4);
      cap.name='高厅/顶板/'+sx+'/'+sz;
      cap.userData.cutaway={kind:'ceiling'};
      const n=Math.ceil(d/1.16),step=d/(2*n);
      for(let i=0;i<n;i++) {
        const z=step*(i+.5)-d/4;
        box(cap,i%2?'#5d545a':'#665b59',0,-.07,z,w/2,.14,step-.003,'stone');
        if(i%3===1) box(cap,timber,0,-.21,z,w/2,.158,.116,'wood');
      }
      for(const x of [-.197,0,.197]) box(cap,timber,x*w,-.25,0,.129,.217,d/2,'wood');
      batch(cap);
      sections.push(cap);
    }
    cylinder(high,'#af8d5e',0,hook-.143,0,.413,.348,.29,'metal',12);
  }
  box(high,timber,0,hook+.035,0,widthOf(deck)+.37,.14,.166,'wood');
  const lamp=frame.make('LIT-07','room/beam',(art,kit)=>{
    if(hall) return art.hanging(kit,{active:false,halo:false});
    const set=new T.Group();
    for(const [part,y] of [[1,0],[4,.49]]) {
      const m=art['LIT_07_'+part](kit,{active:false,halo:false});
      m.position.y=y;set.add(m);
    }
    return set;
  },{reuse:[deck.id,hall]});
  const beam=hook-.035;
  if(lamp) {
    lamp.position.y=hall?Math.min(beam,4.45):hook-.9;
    high.add(lamp);
    const top=lamp.position.y+(hall?0:.857);
    if(top<beam) rod(high,iron,[0,top,0],[0,beam,0],.041,'metal');
    if(hall) box(high,timber,0,lamp.position.y+.04,0,.32,.085,.17,'wood');
  } else {
    // 灯组失载时仍有钩座、铜环、玻璃和灯帽。吊灯没有独立的照明依据。
    const y=hall?Math.min(beam-1.36,3.09):hook-.9;
    rod(high,iron,[0,y+.684,0],[0,beam,0],.042,'metal');
    cylinder(high,iron,0,y+.072,0,.19,.147,.144,'metal',8);
    cylinder(high,'#9d8266',0,y+.319,0,.133,.143,.372,'glaze',8);
    for(const k of both) rod(high,iron,[k*.172,y+.13,0],[k*.169,y+.532,0],.033,'metal');
    cylinder(high,iron,0,y+.609,0,.064,.207,.218,'metal',8);
  }
  // 柱帽仅在四角封相邻墙的短边，不进入可走格。
  for(const sign of both) for(const end of both) {
    if(hall) {
      // 柱脚圆心在两面墙的外角，最近的可走格仍有一整格宽度。
      const x=sign*(widthOf(deck)/2+.33),z=end*(depthOf(deck)/2+.33);
      const pier=group(platform,x,0,z);
      pier.name='高厅/束柱/'+sign+'/'+end;
      pier.userData.cutaway={kind:'column',x,z};
      const n=Math.ceil((hook-.88)/.72),step=(hook-.88)/n;
      cylinder(pier,stone,0,.22,0,.53,.64,.44,'stone',12);
      for(let i=0;i<n;i++)
        cylinder(pier,i%3?'#887b72':'#73686a',0,.44+step*(i+.5),0,.445,.453,step-.009,'stone',12);
      for(let i=0;i<8;i++) {
        const a=i*Math.PI/4;
        cylinder(pier,'#b99e86',Math.cos(a)*.43,hook/2,Math.sin(a)*.43,.061,.061,hook-.78,'stone',6);
      }
      cylinder(pier,stone,0,hook-.22,0,.67,.47,.44,'stone',12);
      for(let i=0;i<6;i++) {
        const point=t=>[x*(1-t),hook-.15-1.96*(1-t)**2,z*(1-t)];
        rod(pier,'#988375',point(i/6).map((v,j)=>v-[x,0,z][j]),point((i+1)/6).map((v,j)=>v-[x,0,z][j]),.21,'stone');
      }
      batch(pier);
      sections.push(pier);
      continue;
    }
    const x=sign*(widthOf(deck)/2+.18),z=end*(depthOf(deck)/2+.18);
    box(high,timber,x,1.444,z,.348,2.89,.348,'wood');
    box(high,stone,x,.129,z,.39,.258,.39,'stone');
    for(const y of [.264,2.47,2.79]) box(high,iron,x,y,z,.365,.072,.365,'metal');
    rod(high,timber,[x,2.36,z],[x-sign*.78,2.913,z],.133,'wood');
    rod(high,timber,[x,2.36,z],[x,2.913,z-end*.78],.133,'wood');
  }
  platform.add(high);
  frame.record(high,'room','room/beam',deck,'wood');
  sections.push(high);
}

export function deskDetails(body,frame) {
  if(!frame.detail.decor) return;
  // 沿实际桌面两端摆放，保留原碗位、正面和箱盖独立命中。物件保留在桌子的局部转轴下。
  for(const [code,x,z] of [['41',.636,.102],['42',-.488,-.139]]) {
    const piece=frame.make('CIV-'+code,'room/counter/'+code,art=>art['CIV_'+code+'_1'](),{reuse:[x,z]});
    if (piece) {piece.position.set(x,.82,z);body.add(piece);}
  }
}

// 摊架占地在柱间，原货物、台架及同用途替代物都在该围栏内，不占街面。
export function display(shop,side,frame,node) {
  const order=node.slice(0,-2).replace('_','-');
  const piece=frame.make(order,'street/display/'+side,(art,kit)=>{
    const object=kit?art[node](kit):art[node]();
    const b=new T.Box3().setFromObject(object,true);
    if(b.isEmpty()||b.max.x>.98||b.min.x<-.98||b.max.z>.65||b.min.z<-.65||b.max.y-b.min.y>2.36)
      throw Error('展位净空不足 '+node);
    object.position.y-=b.min.y;
    return fromPieces(object,[node]);
  },{reuse:[node],free:order.startsWith('STR-')?(o,art)=>art.disposeGeometry(o):undefined});
  const mat=node==='HME_27_1',fuel=node==='HME_02_1',smith=node==='MIN_13_2';
  const beds=node==='STR_25_1',bouquet=node==='CIV_34_1',scribe=node==='CIV_01_1';
  const shelf=group(shop),lift=mat || fuel?.666:0;
  const brass='#ad804c',hemp='#c89b60',red='#9e4940',leaf='#697341',blue='#315060';
  function plank(y,z,w,d) {
    box(shelf,timber,0,y-.047,z,w,.094,d,'wood');
    box(shelf,'#a1734b',0,y-.032,z+d/2,w,.059,.028,'wood');
    for(const s of both) box(shelf,brass,s*(w/2-.093),y-.027,z+d/2+.018,.047,.046,.019,'metal');
  }
  function roll(x,y,z,r,tone,length) {
    cylinder(shelf,tone,x,y,z,r,r,length,'cloth',9).rotation.z=Math.PI/2;
    for(const s of both) {
      cylinder(shelf,hemp,x+s*length*.32,y,z,r+.009,r+.009,.054,'cloth',9).rotation.z=Math.PI/2;
      cylinder(shelf,timber,x+s*length*.5,y,z,r*.36,r*.36,.067,'wood',8).rotation.z=Math.PI/2;
    }
  }
  function splitWood(y,z) {
    for(let i=-3;i<=3;i++) {
      const u=i*.196;
      cylinder(shelf,timber,u,y,z,.103,.1,.577,'wood',6).rotation.x=Math.PI/2;
      cylinder(shelf,i%2?hemp:'#a9764c',u,y,z+.292,.084,.084,.013,'wood',6).rotation.x=Math.PI/2;
      box(shelf,timber,u+.009,y-.032,z+.302,.014,.085,.013,'wood').rotation.z=.41*i;
    }
  }
  if(lift) {
    for(const s of both) for(const t of both)
      box(shelf,timber,.799*s,.291,.321*t,.107,.582,.107,'wood');
    plank(lift,0,1.78,.823);
    plank(.136,0,1.76,.81);
    if(fuel) {splitWood(.236,.027);splitWood(.434,-.031);}
    if(mat) {
      for(const s of both) {
        roll(.376*s,.243,.165,.104,s<0?red:blue,.706);
        roll(.376*s,.446,.165,.088,s<0?blue:'#a96a43',.711);
      }
      box(shelf,blue,0,.521,.419,.679,.333,.027,'cloth');
      for(const y of [.413,.45]) box(shelf,hemp,0,y,.436,.679,.017,.012,'cloth');
    }
  }
  if(piece) group(shop,0,lift,0).add(piece);
  else if(fuel) splitWood(lift+.103,0);
  else if(mat) roll(0,lift+.21,.015,.21,blue,.99);
  else if(smith) {
    cylinder(shelf,timber,0,.304,0,.33,.375,.608,'wood',9);
    for(const y of [.106,.534]) cylinder(shelf,iron,0,y,0,.38,.38,.061,'metal',9);
    for(const [w,y,h] of [[.68,.67,.124],[.319,.775,.137],[.928,.927,.169]])
      box(shelf,iron,0,y,0,w,h,.482,'metal');
  } else if(scribe) {
    for(const x of both) for(const z of both) box(shelf,timber,x*.586,.425,z*.352,.13,.856,.127,'wood');
    plank(.93,0,1.53,.941);
    box(shelf,'#885037',0,1.016,0,1.48,.043,.859,'wood').rotation.x=.155;
    box(shelf,'#dec28a',0,1.064,.046,.661,.034,.495,'cloth').rotation.x=.155;
  } else {
    if(beds) {
      box(shelf,stone,0,.128,0,1.62,.256,.854,'stone');
      box(shelf,'#51393b',0,.251,0,1.45,.037,.71,'earth');
    } else plank(.137,0,1.65,.796);
    for(let i=-2;i<=2;i++) {
      const x=i*.311,y=beds?.266:.533;
      if(bouquet) cylinder(shelf,'#824b38',x,.337,0,.145,.096,.421,'wood',8);
      for(const s of both) {
        const h=y+.192+(bouquet?.17:.02)+(i+s)%2*.042;
        rod(shelf,leaf,[x,y,0],[x+.074*s,h,.063*s],.041,'cloth');
        box(shelf,i%2?red:hemp,x+.074*s,h,.063*s,.111,.126,.151,'cloth').rotation.z=.697;
      }
    }
  }
  // 横架抵住背板，货物高度不超过 1.21，最上层器物上方留出斜篷空间。
  plank(1.59,-.493,1.858,.421);
  for(const s of both) {
    rod(shelf,timber,[.698*s,1.211,-.697],[.698*s,1.495,-.301],.082,'wood');
    box(shelf,timber,.889*s,1.253,-.664,.085,2.501,.098,'wood');
  }
  for(let i=-2;i<=2;i++) {
    const x=.347*i;
    if(smith) {
      rod(shelf,brass,[x,1.607,-.474],[x+.068,2.129,-.641],.058,'wood');
      box(shelf,iron,x+.068,2.123,-.626,.246,.127,.14,'metal').rotation.z=i*.124;
    } else if(mat || scribe) {
      const count=3+((i+3)%3);
      for(let k=0;k<count;k++)
        box(shelf,[blue,red,hemp][(i+k+3)%3],x,1.632+.092*k,-.49,.305,.086,.37,'cloth');
    } else {
      const h=i%2?.354:.247,c=i%2?'#99593e':'#426470';
      cylinder(shelf,c,x,1.59+h*.39,-.494,.145,.099,h*.78,'stone',8);
      cylinder(shelf,c,x,1.59+h*.89,-.494,.069,.145,h*.22,'stone',8);
      cylinder(shelf,hemp,x,1.609+h,-.494,.077,.077,.051,'wood',8);
      if(bouquet || beds) for(const j of both)
        rod(shelf,leaf,[x,1.625+h,-.5],[x+.139*j,1.863+h,-.451],.056,'cloth');
    }
  }
  batch(shelf);
}

import {cityPartDimensions} from './city-kit-base.js';
import {modelSpec} from './models.js';
import {roomFloorAt as roomLevel} from './layout.js';
export {roomLevel};

// 一楼与夹层合成一景。下地库时仅保留当前层与上下相邻的梯段。
// stage 的步行动画使用整层，静止在踏面上的投影可能传来小数层。
export function roomVisible(ctx,floor) {
  if(ctx.room?.planV4) {
    const {room}=ctx;
    const active=room.surfaces.find(s=>s.floor===ctx.floor)??
      room.surfaces.find(s=>s.floor===roomLevel(room,ctx.at?.y??0))??room.surfaces[0];
    const level=room.surfaces.find(s=>s.floor===floor);
    if(!level)return false;
    if(active.y<=-2.35)return active.floor===floor;
    if(level.y<=-2.35)return false;
    if(level.y<2.35||level.y<=active.y)return true;
    return active.y<2.35&&level===room.surfaces.find(s=>s.y>=2.35);
  }
  const level=Math.floor(ctx.floor??(ctx.at?.y??0)/3);
  return level<0?floor===level:floor>=0;
}

const boxCenter=b=>({x:(b.x0+b.x1)/2,z:(b.z0+b.z1)/2,w:b.x1-b.x0,d:b.z1-b.z0});
const insideRect=(b,x,z)=>x>=b.x0&&x<=b.x1&&z>=b.z0&&z<=b.z1;
function subtractRect(b,hole) {
  const x0=Math.max(b.x0,hole.x0),x1=Math.min(b.x1,hole.x1);
  const z0=Math.max(b.z0,hole.z0),z1=Math.min(b.z1,hole.z1);
  if(x0>=x1||z0>=z1) return [b];
  return [{...b,x1:x0},{...b,x0:x1},{...b,x0,x1,z1:z0},{...b,x0,x1,z0:z1}]
    .filter(r=>r.x1-r.x0>1e-6&&r.z1-r.z0>1e-6);
}
function cutRects(base,holes) {
  return holes.reduce((pieces,h)=>pieces.flatMap(p=>subtractRect(p,h)),[base]);
}
export function roomSlabs(room,surface) {
  if(room.planV4) {
    const slab=room.planV4.slabs.find(s=>s.id===surface.slabId)??room.planV4.slabs.find(s=>s.floor===surface.floor);
    const cuts=surface.cuts??slab?.holes.map(r=>({x0:r[0].x,x1:r[2].x,z0:r[0].z,z1:r[2].z}))??[];
    return cutRects(surface,cuts);
  }
  const holes=room.stairs.filter(s=>s.from===surface.floor&&s.to<s.from).flatMap(s=>s.runs);
  return cutRects(surface,holes);
}

// 从梯线取每一级的顶面和整跑方向。平台只取水平段及其转角垫台，
// 同一标高的重叠区仅铺一次。拾取与绘制复用，双跑内侧始终留空。
export function roomSteps(stair) {
  const {path,width}=stair,half=width/2;
  const treads=[],landings=[],slopes=[];
  const spiral=path.some((p,i)=>i&&p.x!==path[i-1].x&&p.z!==path[i-1].z);
  let slope;
  for(let i=1;i<path.length;i++) {
    const a=path[i-1],b=path[i],dx=b.x-a.x,dz=b.z-a.z;
    const depth=Math.hypot(dx,dz),ux=dx/depth,uz=dz/depth;
    if(spiral) {
      const sign=Math.sign(path[0].y-path.at(-1).y);
      treads.push({a,b,x:(a.x+b.x)/2,z:(a.z+b.z)/2,y:b.y,h:Math.abs(a.y-b.y)||.086,
        yaw:Math.atan2(sign*ux,sign*uz),w:width,d:depth});
      continue;
    }
    if(a.y===b.y) {
      slope=null;
      // 只有水平段转弯才延长半个梯宽，绝不延伸到相邻斜跑上。
      const turn=p=>p&&p.y===b.y&&(dx?p.z!==a.z:p.x!==a.x);
      const padA=turn(path[i-2])?half:0,padB=turn(path[i+1])?half:0;
      const x=a.x-ux*padA,z=a.z-uz*padA,xx=b.x+ux*padB,zz=b.z+uz*padB;
      const flat={x0:Math.min(x,xx)-Math.abs(uz)*half,x1:Math.max(x,xx)+Math.abs(uz)*half,
        z0:Math.min(z,zz)-Math.abs(ux)*half,z1:Math.max(z,zz)+Math.abs(ux)*half,y:b.y};
      // 裁回 runs 的并集，兼容扩展蓝图的不等宽转台。
      for(const r of stair.runs) {
        const cell={...flat,x0:Math.max(flat.x0,r.x0),x1:Math.min(flat.x1,r.x1),
          z0:Math.max(flat.z0,r.z0),z1:Math.min(flat.z1,r.z1)};
        if(cell.x1-cell.x0>1e-6&&cell.z1-cell.z0>1e-6)
          landings.push(...cutRects(cell,landings.filter(p=>p.y===b.y)));
      }
      continue;
    }
    const sign=Math.sign(a.y-b.y);
    treads.push({a,b,x:(a.x+b.x)/2,z:(a.z+b.z)/2,y:b.y,h:Math.abs(b.y-a.y),
      yaw:Math.atan2(sign*ux,sign*uz),w:width,d:depth});
    if(!slope||slope.ux!==ux||slope.uz!==uz) {
      slope={a,b,ux,uz};
      slopes.push(slope);
    } else slope.b=b;
  }
  // 共边矩形能合成一块时不重复拼花与栏柱。
  for(const [axis,other] of [['x','z'],['z','x']]) {
    landings.sort((a,b)=>a[axis+'0']-b[axis+'0']);
    for(let i=0;i<landings.length;i++) {
      const b=landings[i];
      for(let j=i+1;j<landings.length;j++) {
        const n=landings[j];
        if(n.y!==b.y||Math.abs(n[axis+'0']-b[axis+'1'])>1e-6||
          n[other+'0']!==b[other+'0']||n[other+'1']!==b[other+'1']) continue;
        b[axis+'1']=n[axis+'1'];landings.splice(j--,1);
      }
    }
  }
  return {treads,landings,slopes};
}

function gaps(start,end,cuts,draw) {
  let u=start;
  for(const [a,b] of cuts.sort((l,r)=>l[0]-r[0])) {
    if(a>u) draw(u,Math.min(end,a));
    u=Math.max(u,b);
    if(u>=end) return;
  }
  if(u<end) draw(u,end);
}
function lineRail(k,key,x,z,y,length,yaw,p) {
  if(length<.01) return;
  k.withTransform({x,z,y,yaw},()=>{
    const n=Math.ceil(length/2.45),w=length/n;
    if(k.hasModel('interior.'+key)&&w>.34) {
      for(let i=0;i<n;i++) k.addModel('interior.'+key,{x:(i+.5)*w-length/2,w,remap:p.remap});
    } else {
      for(const h of [.14,.87]) k.box(p.trim,0,h,0,length,.078,.093);
      const m=Math.ceil(length/.41);
      for(let i=0;i<m;i++) k.cylinder(p.metal,((i+.5)/m-.5)*length,.45,0,.024,.041,.89,8);
    }
  });
}

// motion 在房间坐标原点另开一批。整件（含附件、接触影）一起退出，
// 上层被剖切时仍跟随所属楼板。楼梯扶栏跨层，独立于任一侧的楼板。
function roomPartition(k,ctx,id,surface,draw,{lightId,bridgeSupport}={}) {
  if(!ctx.motion||!ctx.room?.planV4)return draw(k);
  ctx.motion({id,pivot:[0,0,0],draw,update(group){
    const data=group.userData;
    data.cutKind='partition';
    if(surface){
      data.slab=surface.slabId;
      data.levelY=surface.y;
    }
    if(lightId)data.lightId=lightId;
    if(bridgeSupport)data.bridgeSupport=bridgeSupport;
  }});
}

// 仅给平台的外露边加栏杆。相邻直跑、拼块内边和梯口没有横杆。
function platformRails(railGroup,stair,landings,p) {
  for(const b of landings) for(const side of both) for(const alongX of [true,false]) {
    const axis=alongX?'x':'z',normal=alongX?'z':'x';
    const edge=b[normal+(side===1?'1':'0')],outer=edge+side*.001;
    const cuts=stair.runs.filter(r=>r[normal+'0']<=outer&&outer<=r[normal+'1'])
      .map(r=>[r[axis+'0'],r[axis+'1']]);
    gaps(b[axis+'0'],b[axis+'1'],cuts,(a,c)=>{
      const at=edge-side*.063,u=(a+c)/2;
      if(c-a>=.01)railGroup(k=>lineRail(k,'galleryRail',alongX?u:at,alongX?at:u,b.y,c-a,alongX?0:Math.PI/2,p));
    });
  }
}

// 楼层整组退让时，末级仍须接到看得见的梯口。沿实际楼板裁出包边和托座，
// 不改变导航用的孔、停靠面或梯线。螺旋梯末级沿井边切向落脚，出口朝井外。
function flightHead(k,ctx,s,p,spiral,bridgeSupport) {
  const t=s.path.at(-1),a=s.path.at(-2);
  if(!ctx.room?.planV4||t.y<2.35||t.y<=s.path[0].y)return;
  const run=s.runs[0];
  const dx=spiral?Math.sign(t.x-(run.x0+run.x1)/2):Math.sign(t.x-a.x);
  const dz=spiral?Math.sign(t.z-(run.z0+run.z1)/2):Math.sign(t.z-a.z);
  const across=spiral?Math.max(1.3,s.width):s.width*.56;
  const depth=spiral?1.56:1.18;
  const x=t.x+dx*depth/2,z=t.z+dz*depth/2;
  const rx=dx?depth/2:across,rz=dz?depth/2:across;
  // 独立停靠板已有实面和封边，梯顶盖板只覆其余裸露的切口。
  const surfaces=ctx.room.surfaces.filter(b=>b.floor===s.to&&!b.slabId?.endsWith('.landing'));
  const pads=surfaces.flatMap(b=>roomSlabs(ctx.room,b)).map(b=>({
    x0:Math.max(x-rx,b.x0),x1:Math.min(x+rx,b.x1),z0:Math.max(z-rz,b.z0),z1:Math.min(z+rz,b.z1)
  })).filter(b=>b.x1-b.x0>.02&&b.z1-b.z0>.02);
  if(!pads.length)return;
  function draw(kit) {
    for(const b of pads){
      const {x,z,w,d}=boxCenter(b);
      kit.box(p.trim,x,t.y-.079,z,w,.174,d);
      kit.box(p.metal,x,t.y-.11,z,w+.022,.03,d+.022);
    }
    kit.withTransform({...t,yaw:Math.atan2(dx,dz)},()=>{
      kit.box(p.trim,0,-.096,0,across*2,.2,.11);
      kit.box(p.metal,0,.01,0,across*2,.015,.085);
      for(const sign of both){
        const u=sign*across*.87;
        kit.box(p.trim,u,-.207,.44,.11,.11,.98);
        if(t.y-s.path[0].y>=2.9)kit.rod(p.trim,[u,-.61,-.12],[u,-.188,.68],.057);
      }
    });
  }
  if(ctx.motion&&ctx.floor!==s.to){
    roomPartition(k,ctx,ctx.room.id+'.landingCap.'+ctx.room.stairs.indexOf(s),null,draw,{bridgeSupport});
  }else draw(k);
}

function buildFlight(k,ctx,s,p) {
  const {treads,landings,slopes}=roomSteps(s);
  const key=ctx.room.id+'.flight.'+ctx.room.stairs.indexOf(s);
  const base=Math.min(s.path[0].y,s.path.at(-1).y);
  let segment=0;
  const railGroup=(draw,bridgeSupport)=>roomPartition(k,ctx,key+'.rail.'+segment++,null,draw,{bridgeSupport});
  if(treads.length&&!slopes.length) {
    // 扇形踏板按每一级真实弦线展开，平休息段保留弧线。不把整座螺旋井拉成一个大平台。
    const {x,z}=boxCenter(s.runs[0]),exit=s.path.at(-1);
    const rise=Math.abs(s.path[0].y-exit.y);
    k.cylinder(p.trim,x,base+rise/2,z,.154,.198,rise,16);
    function fan(kit,{x:u,z:v,w,d,h,y,yaw},i){
      kit.withTransform({x:u,y,z:v,yaw},()=>{
        // 内外三带随半径改变踏深，使邻阶外角相接。
        const radius=Math.hypot(x-u,z-v);
        for(const t of [-1,0,1]){
          const off=t*w/3;
          const localR=Math.hypot(x-u-Math.cos(yaw)*off,z-v+Math.sin(yaw)*off);
          kit.box(i%3?'cedarWood':p.trim,off,-h/2,0,w/3+.004,h,d*localR/radius+.039);
        }
        kit.box(p.metal,0,-.012,d*.39,w,.023,.041);
      });
      kit.rod(p.trim,[x,y-.14,z],[u,y-.09,v],.059);
    }
    // 每三阶一段，避免一侧的栏杆或踏面使整个螺旋井退场。
    const rail=(q,h)=>{
      const f=1+(s.width/2-.03)/Math.hypot(q.x-x,q.z-z);
      return [x+(q.x-x)*f,q.y+h,z+(q.z-z)*f];
    };
    let cap;
    for(let i=0;i<treads.length;i+=3){
      const arc=treads.slice(i,i+3);
      const low=Math.min(arc[0].a.y,arc.at(-1).b.y);
      cap=deck('fan.'+i,low,kit=>arc.forEach((step,j)=>fan(kit,step,i+j)));
      // 井边落脚处要从踏板侧面走出，末级外栏不能绕回楼板上。
      const outer=arc.filter(({a})=>!ctx.room.planV4||exit.y<s.path[0].y||
        Math.hypot(a.x-exit.x,a.z-exit.z)>.76||Math.abs(a.y-exit.y)>.65);
      if(outer.length)railGroup(kit=>{
        for(const {a,b} of outer){
          kit.rod(p.metal,rail(a,.04),rail(a,.92),.026);
          kit.rod(p.trim,rail(a,.92),rail(b,.92),.048);
        }
      },cap);
    }
    flightHead(k,ctx,s,p,true,cap);
    return;
  }
  const id='interior.stair.'+s.kind;
  const craft=p.craft,local=craft&&(craft.lodge||craft.works||craft.sacred||craft.dim);
  const treadMaterial=local&&(craft.works?'rivetSteel':craft.sacred?'marble':
    ({velk:'cedarWood',blackwell:'darkWood',mornhall:'granite',ashport:'boardwalk',
      sylvane:'sylvaneCarvedCedar',kalmor:'castIron',alden:'parquet',yoimi:'cedarWood'})[craft.city]);
  // 折返上跑和转台会横过下层视线。逐跑保留承重面身份，行走时由脚点保护，
  // 顶部扶手各自退让，梯板退场则一并带走梯梁和扶手。
  function deck(name,low,draw){
    if(!ctx.motion||!ctx.room.planV4||low-base<.9){
      draw(k);
      return;
    }
    const support=key+'.'+name;
    ctx.motion({id:'bridge/'+support,pivot:[0,0,0],draw,update(group){
      group.userData.cutKind='bridge';
    }});
    return support;
  }
  for(const [index,flat] of landings.entries()) {
    const {x,z,w,d}=boxCenter(flat);
    const support=deck('turn.'+index,flat.y,kit=>{
      if(kit.hasModel('interior.landing')&&Math.min(w,d)>.27) kit.addModel('interior.landing',{x,z,y:flat.y-.15,w,d,h:.15,remap:p.remap});
      else kit.box(p.trim,x,flat.y-.075,z,w,.15,d);
    });
    platformRails(draw=>railGroup(draw,support),s,[flat],p);
  }
  let first=0,headSupport;
  for(const [index,{a,b,ux,uz}] of slopes.entries()) {
    const length=Math.hypot(a.x-b.x,a.z-b.z),dy=b.y-a.y;
    const end=treads.findIndex(t=>t.b===b)+1;
    const run=treads.slice(first,end);
    first=end;
    const offset=s.width/2-(ctx.room.planV4 ? .012 : .065);
    const support=deck('run.'+index,Math.min(a.y,b.y),kit=>{
      for(const {x,y,z,w,d,h,yaw} of run) {
        if(local)kit.withTransform({x,y,z,yaw},()=>{
          const closed=craft.sacred||craft.city==='mornhall'||craft.city==='alden';
          const rise=closed?h:Math.min(h,.083);
          kit.box(treadMaterial,0,-rise/2,0,w,rise,d);
          kit.box(craft.rim,0,-.023,d/2-.022,w,.041,.039);
        });
        else if(kit.hasModel(id))kit.addModel(id,{x,y:y-h,z,w,h,d,yaw,remap:p.remap});
        else kit.withTransform({x,y,z,yaw},()=>{
          kit.box(s.kind==='cellar'?'granite':p.trim,0,-h/2,0,w,h,d);
          kit.box(p.metal,0,-.013,d/2-.026,w,.026,.049);
        });
      }
      for(const side of both){
        const below=t=>[t.x+uz*side*offset,t.y-.124,t.z-ux*side*offset];
        kit.rod(p.trim,below(a),below(b),.079);
      }
    });
    if(b===s.path.at(-1))headSupport=support;
    // 斜栏沿局部 +X 上升，踏面沿局部 +Z 下行。
    const n=Math.ceil(length/1.5001),yaw=Math.atan2(-uz*Math.sign(dy),ux*Math.sign(dy));
    for(const side of both) {
      const x=a.x+uz*side*offset,z=a.z-ux*side*offset;
      const point=(t,h)=>[x+ux*t*length,a.y+dy*t+h,z+uz*t*length];
      railGroup(kit=>{
        if(local){
          const rope=craft.city==='ashport'||craft.city==='sylvane',rail=rope?'ropeHemp':craft.post;
          const count=rope?n:craft.sacred?n*4:n*2;
          for(let i=0;i<=count;i++){
            const t=i/count;
            kit.rod(craft.rim,point(t,-.07),point(t,.91),rope?.043:.033);
            if(i<count)kit.rod(rail,point(t,.91),point((i+1)/count,.91),rope?.04:.057);
          }
          if(!rope)kit.rod(craft.post,point(0,.29),point(1,.29),.033);
        }else if(kit.hasModel('interior.handrail')) {
          for(let i=0;i<n;i++) {
            const [cx,cy,cz]=point((i+.5)/n,-Math.abs(dy)/(2*n));
            kit.addModel('interior.handrail',{x:cx,y:cy,z:cz,w:length/n,yaw,remap:p.remap});
          }
        } else {
          for(const h of [.16,.87]) kit.rod(p.trim,point(0,h),point(1,h),.046);
          for(let i=0;i<=n*3;i++) kit.rod(p.metal,point(i/(n*3),-.078),point(i/(n*3),.87),.034);
        }
      },support);
    }
  }
  if(ctx.room?.planV4){
    flightHead(k,ctx,s,p,false,headSupport);
    return;
  }
  if(s.to<s.from&&roomVisible(ctx,s.from)) {
    // 沿井口收边并保留上端入口，井底有自己的落脚石。
    const entry=s.path[0],end=s.path.at(-1);
    for(const r of s.runs) {
      const {x,z,w,d}=boxCenter(r);
      for(const side of both) {
        lineRail(k,'wellGuard',x+side*(w/2+.064),z,entry.y,d,Math.PI/2,p);
        k.box(p.trim,x+side*(w/2+.048),entry.y-.178,z,.087,.356,d);
      }
      lineRail(k,'wellGuard',x,end.z-Math.sign(entry.z-end.z)*.064,entry.y,w+.13,0,p);
      k.box('basalt',x,end.y-.102,end.z,w,.204,1.24);
    }
  } else if(s.to<s.from) {
    // 从地下回望上一层，剖面只保留梯口的横梁、托架和引路灯。
    const {x,y,z}=s.path[0];
    k.box(p.trim,x,y-.125,z+.085,s.width,.25,.17);
    for(const side of both) {
      const u=x+side*(s.width/2-.09);
      k.box('basalt',u,y-1.5,z,.17,3,.18);
      k.rod(p.metal,[u,y-1,z],[u,y-.61,z-.75],.047);
      k.box('light',u,y+.135,z,.103,.28,.119);
    }
  }
}

const roomPalettes=[
  // 城市标识可能是新聚落的门牌，只从文化和门型判定材料。
  [/白石/,'stone','checkerMarble','plaster','marble','gold',0x963941,'stainedWindow'],
  [/焦油/,'timber','herringbone','brick','darkWood','bronze',0x446476,'glassWindow'],
  [/黑石/,'gothic','checkerMarble','wallpaper','basalt','brass',0x833349,'stainedWindow'],
  [/锻台/,'gothic','slate','basalt','granite','copper',0x9b513b,'stainedWindow'],
  [/矿台/,'stone','tile','stone','iron','brass',0x384b6c,'glassWindow'],
  [/雕花木/,'timber','herringbone','plaster','cedarWood','bronze',0x397157,'glassWindow'],
  [/冰壁/,'timber','wood','brick','lacquer','copper',0x934536,'glassWindow'],
  [/纸屏/,'shoji','bamboo','shoji','darkWood','lacquer',0x405c77,'paperWindow']
];
function roomPalette(ctx,opts) {
  const [,style,floor,wall,trim,metal,runner,window]=roomPalettes.find(([pattern])=>
    pattern.test(ctx.architectureStyle))??roomPalettes[stableCode(ctx.room.id)%roomPalettes.length];
  const p={style,floor,upper:style==='shoji'?'bamboo':'herringbone',wall,trim,metal,runner,window,...opts};
  const base={stone:'stone',timber:'plaster',gothic:'basalt',shoji:'shoji'}[p.style];
  const frame={stone:'marble',timber:'darkWood',gothic:'granite',shoji:'cedarWood'}[p.style];
  p.remap={brass:p.metal,...p.remap};
  p.panelMap={[base]:p.wall,[frame]:p.trim,...p.remap};
  return p;
}

function divideWall(k,ctx,part,p) {
  const {y,axis,thickness,height,at}=part,alongX=axis==='x';
  const yaw=alongX?0:-Math.PI/2,id='interior.wall.'+p.style;
  for(const b of ctx.room.solids) if(b.kind==='wall'&&b.source===part.id) {
    const width=(alongX?b.halfX:b.halfZ)*2;
    k.withTransform({x:b.x,y,z:b.z,yaw},()=>{
      const n=Math.max(1,Math.round(width/2.72)),w=width/n;
      if(k.hasModel(id)&&w>.58) {
        for(let i=0;i<n;i++) k.addModel(id,{x:(i+.5)*w-width/2,w,h:height-.004,d:thickness,remap:p.panelMap});
      } else {
        k.box(p.wall,0,height/2,0,width,height,thickness*.78);
        for(const dy of [.084,.79,height-.082]) k.box(p.trim,0,dy,0,width,.14,thickness);
        for(let i=1;i<n;i++) k.box(p.trim,i*w-width/2,height*.5,0,.1,height,thickness);
      }
      if(ctx.lod&&width>3.5) for(const s of both) {
        const x=width>8?s*width*.22:0;
        if(k.hasModel('interior.sconce'))
          k.addModel('interior.sconce',{x,y:1.69,z:s*(thickness/2+.154),yaw:s===1?0:Math.PI,scale:.68,remap:p.remap});
        else k.box('light',x,2,s*(thickness/2+.057),.126,.28,.11);
      }
    });
  }
  for(const {kind,center,width} of part.openings) {
    const arch=kind==='arch',key='interior.'+(arch?'arch.'+p.style:kind);
    k.withTransform({x:alongX?center:at,z:alongX?at:center,y,yaw},()=>{
      if(k.hasModel(key)) k.addModel(key,{scale:[width/(arch?3.2:2.2),height/2.7,thickness/.24],
        remap:arch?p.panelMap:p.remap});
      else {
        for(const s of both) k.box(p.trim,s*(width/2+.086),height/2,0,.172,height,.34);
        k.box(p.trim,0,height-.18,0,width+.38,.36,.36);
        k.box(p.metal,0,height-.35,0,width+.45,.045,.39);
      }
      // 齐平门槛，给开口两向都留出无障碍通路。
      k.box(p.trim,0,.006,0,width,.012,.34);
      for(const s of both) k.box(p.metal,0,.014,s*.134,width,.006,.021);
    });
  }
}

// 外墙沿楼板边界向外生长。夹层正面整排剖开，只在非出口区铺栏。
function perimeter(k,ctx,b,p) {
  const {x0,x1,z0,z1,y,floor}=b,{x,z,w,d}=boxCenter(b);
  const height=3,wall=floor<0?'weatheredStone':p.wall;
  const back=(span,yaw,x,z)=>{
    k.withTransform({x,y,z,yaw},()=>{
      k.box(wall,0,height*.5,-.099,span,height,.198);
      k.box(floor<0?'basalt':'wainscot',0,.388,.021,span,.776,.042);
      for(const dy of [.101,.802,height-.093]) k.box(p.trim,0,dy,.042,span,.148,.114);
      for(const dy of [.871,height-.171]) k.box(p.metal,0,dy,.056,span,.026,.119);
      const n=Math.max(1,Math.round(span/3.86)),step=span/n;
      for(let i=0;i<=n;i++) {
        const u=(i-n/2)*step;
        if(ctx.lod&&p.style==='stone'&&k.hasModel('interior.colonnette'))
          k.addModel('interior.colonnette',{x:u,z:-.006,w:.369,h:height-.1,d:.282,remap:p.panelMap});
        else {
          k.box(p.trim,u,1.49,.018,.163,2.978,.211);
          for(const dy of [.192,2.694]) k.box(p.trim,u,dy,.034,.28,.253,.239);
        }
        if(i===n) continue;
        const xx=u+step/2;
        if(floor<0) {
          for(const s of both) k.rod(p.trim,[xx+s*.47,2.77,.058],[xx+s*(step/2-.06),2.113,.058],.069);
          if(k.hasModel('interior.sconce')) k.addModel('interior.sconce',{x:xx,y:1.613,z:.201,scale:.85});
        } else if(ctx.lod||!yaw) {
          const choice=(i+stableCode(ctx.seed+'/'+floor+'/'+yaw))%4;
          if(ctx.lod&&choice===0&&k.hasModel('interior.displayShelf')) {
            k.addModel('interior.displayShelf',{x:xx,y:.896,z:.164,w:Math.min(2.74,step-.52),d:.248,remap:p.remap});
            k.box(p.trim,xx,2.467,.109,Math.min(2.91,step-.42),.11,.261);
            continue;
          }
          if(ctx.lod&&choice===2&&k.hasModel('interior.pennant')) {
            for(const side of both) k.addModel('interior.pennant',{
              x:xx+side*step*.321,y:.712,z:.131,w:step*.233,h:1.91,tint:p.runner,remap:p.remap});
          }
          k.add(p.window,{x:xx,y:.937,z:.113,w:Math.min(1.684,step-.59),h:1.671,d:.159,lights:false,
            mat:p.trim,trim:p.metal,remap:p.remap});
          if(ctx.lod&&i%2&&!yaw) ctx.addLight?.({id:'window/'+floor+'/'+i,kind:'window',
            position:[x+xx,y+2.47,z+.264],direction:[-.19,-1,.81],distance:6.8,
            color:ctx.timeOfDay==='night'?0xa6c2eb:0xffedc5,intensity:.65,pool:2.34,drop:1.99});
        }
      }
    });
  };
  back(w,0,x,z0);
  for(const s of both) back(d,-s*Math.PI/2,s===1?x1:x0,z);
  if(floor>0) {
    const exits=ctx.room.stairs.filter(s=>s.to===floor&&s.from<floor).map(s=>{
      const end=s.path.at(-1),r=s.width/2+.066;
      return [end.x-r,end.x+r];
    });
    gaps(x0,x1,exits,(a,c)=>lineRail(k,'galleryRail',(a+c)/2,z1-.063,y,c-a,0,p));
    k.box(p.trim,x,y-.147,z1+.004,w,.292,.144);
    k.box(p.metal,x,y-.103,z1+.08,w,.035,.026);
    return;
  }
  const gates=floor===0?[[ctx.room.door.x-1.13,ctx.room.door.x+1.13]]:[];
  gaps(x0,x1,gates,(a,c)=>{
    k.box(wall,(a+c)/2,y+.233,z1+.062,c-a,.466,.207);
    k.box(p.trim,(a+c)/2,y+.492,z1+.061,c-a,.066,.26);
    k.box(p.metal,(a+c)/2,y+.441,z1-.046,c-a,.046,.022);
  });
  if(floor===0) {
    const door=ctx.room.door;
    k.box(p.trim,door.x,door.y-.065,door.z,2.26,.13,.424);
    for(const s of both) {
      const u=door.x+s*1.239;
      k.box(p.trim,u,y+.447,door.z,.216,.894,.256);
      k.cylinder(p.metal,u,y+.898,door.z,.075,.157,.116,8);
      k.ball('light',u,y+1.026,door.z,.096,.127,.096);
    }
  }
}

function occupiedRuns(room,b) {
  return room.stairs.filter(s=>s.from===b.floor||s.to===b.floor).flatMap(s=>s.runs);
}

// 新增陈设只占既有墙脚和已登记工作面。门洞两边、楼梯落脚点、
// 玩家可装修的空槽与操作格也列为禁放区，不能只检查当前可见家具。
export function furnishingExclusions(room,b) {
  const same=o=>o.y===b.y,rect=(x,z,w,d=w)=>({x0:x-w,x1:x+w,z0:z-d,z1:z+d});
  const holes=room.solids.filter(same).map(s=>rect(s.x,s.z,s.halfX,s.halfZ));
  holes.push(...room.corridors.filter(same));
  if(same(room.door))holes.push(rect(room.door.x,room.door.z,1.58,1.6));
  for(const face of [...room.slots,...room.zones])if(same(face.at)){
    for(const p of [face.at,face.front])holes.push(rect(p.x,p.z,.61));
  }
  for(const s of room.stairs)if(s.from===b.floor||s.to===b.floor){
    for(const r of s.runs)holes.push({x0:r.x0-.65,x1:r.x1+.65,z0:r.z0-.65,z1:r.z1+.65});
    for(const p of [s.path[0],s.path.at(-1)])if(same(p))holes.push(rect(p.x,p.z,1.2));
  }
  for(const w of room.partitions.filter(same))for(const g of w.openings){
    const half=g.width/2+.45;
    holes.push(w.axis==='x'?rect(g.center,w.at,half,1.55):rect(w.at,g.center,1.55,half));
  }
  return holes;
}

// 每跨贴墙深度限定为 0.48 米，前缘距墙轴 0.69 米，距最近整米步点仍有 0.31 米。
// 仅在整段实体隔墙或外墙上取位，剔除壁灯位置，局部 +Z 指向室内。
export function furnishingBays(room,b,width,low=false) {
  const holes=furnishingExclusions(room,b),out=[];
  const floor=room.surfaces.find(s=>s.floor===b.floor);
  for(const axis of ['x','z'])for(const side of both){
    const row=axis==='x',edge=(row?'z':'x')+(side<0?0:1),line=b[edge];
    const lo=b[axis+'0'],hi=b[axis+'1'],outer=line===floor[edge];
    const rail=outer&&row&&side>0;
    if(rail&&!low)continue; // 南侧剖切栏只放低矮物件
    const lamp=[];
    if(outer){
      const a=floor[axis+'0'],run=floor[axis+'1']-a,n=Math.max(1,Math.round(run/3.86));
      if(b.floor<0)for(let i=0;i<n;i++)lamp.push(a+run*(i+.5)/n);
    }else{
      const wall=room.partitions.find(p=>p.floor===b.floor&&p.axis===axis&&p.at===line&&p.start<=lo&&p.end>=hi);
      if(!wall)continue;
      for(const s of room.solids)if(s.kind==='wall'&&s.source===wall.id){
        const half=row?s.halfX:s.halfZ;
        if(half>1.75)lamp.push(s[axis]+(half>4?half*.44:0));
      }
    }
    const h=width/2;
    for(let u=lo+1+h;u<=hi-1-h;u+=.25){
      if(rail&&Math.abs(u)<h+2.5)continue;
      if(!low&&lamp.some(v=>Math.abs(u-v)<h+.32))continue;
      const v=line-side*.45,x=row?u:v,z=row?v:u,dx=row?h:.24,dz=row?.24:h;
      if(holes.some(r=>x+dx>=r.x0&&x-dx<=r.x1&&z+dz>=r.z0&&z-dz<=r.z1))continue;
      out.push({x,z,y:b.y,yaw:row?(side<0?0:Math.PI):-side*Math.PI/2,outer,edge,low});
      u+=width+.38;
    }
  }
  return out;
}

// 大厅的空白铺面可容纳镶嵌圆章。按墙线、梯井与走廊选圆心和半径，
// 小铺用细木嵌线，礼堂用放射状铜饰。图案与地面齐平，不新增阻挡物。
function floorInlay(k,ctx,b,p,runs) {
  const {x,z,w,d}=boxCenter(b);
  if(Math.min(w,d)<5.7||w*d<68) return;
  const {room}=ctx,y=b.y+.006;
  const obstructions=[...runs,...room.corridors.filter(c=>c.y===b.y)];
  for(const s of room.solids) if(s.y===b.y&&s.kind!=='wall')
    obstructions.push({x0:s.x-s.halfX,x1:s.x+s.halfX,z0:s.z-s.halfZ,z1:s.z+s.halfZ});
  let best=0,center;
  for(const dx of [0,.227,-.227]) for(const dz of [0,.21,-.21]) {
    const u=x+w*dx,v=z+d*dz;
    let space=Math.min(u-b.x0,b.x1-u,v-b.z0,b.z1-v,2.87)-.49;
    for(const o of obstructions)
      space=Math.min(space,Math.hypot(Math.max(0,u-o.x1,o.x0-u),Math.max(0,v-o.z1,o.z0-v))-.22);
    if(space>best) {best=space;center={x:u,y,z:v};}
  }
  if(best<1.36) return;
  if(p.medallion?.(b,center,best))return;
  const petals=p.style==='shoji'?8:p.style==='stone'?12:10;
  k.withTransform(center,()=>{
    k.cylinder(p.trim,0,0,0,best,best,.006,48,0xc3adaa);
    k.cylinder(b.floor<0?'basalt':p.style==='stone'?'marble':'herringbone',0,.004,0,
      best*.889,best*.889,.006,48,0x8e7a6d);
    for(const r of [.25,.884,.978]) k.ring(p.metal,0,.011,0,best*r,.014,Math.PI/2);
    for(let i=0;i<petals;i++) k.withTransform({yaw:i*2*Math.PI/petals},()=>{
      k.box(p.metal,0,.012,best*.539,.039,.006,best*.444);
      for(const s of both) k.box(p.trim,s*best*.05,.014,best*.61,.041,.006,best*.342,0,-s*.297);
      k.box(p.metal,0,.014,best*.812,best*.077,.006,best*.077,0,Math.PI/4);
    });
  });
}
function inlay(k,ctx,b,p,corridor) {
  const {x,z,w,d}=boxCenter(b),y=b.y;
  const runs=occupiedRuns(ctx.room,b);
  if(corridor) {
    if(p.inn)return; // 旅舍改用独立会客区铺装，通道露出原地板。
    // 顺着通道长度重复纹样，楼梯与实体墙下不铺织物。
    const cross=w>d,inset=.14,holes=[...runs];
    for(const s of ctx.room.solids) if(s.kind==='wall'&&s.y===y)
      holes.push({x0:s.x-s.halfX,x1:s.x+s.halfX,z0:s.z-s.halfZ,z1:s.z+s.halfZ});
    for(const tile of cutRects({x0:b.x0+inset,x1:b.x1-inset,z0:b.z0+inset,z1:b.z1-inset},holes)) {
      const q=boxCenter(tile),wide=Math.min(2.06,cross?q.d:q.w),length=cross?q.w:q.d;
      if(length<.29||wide<.43) continue;
      const n=Math.max(1,Math.round(length/3.6));
      k.withTransform({x:q.x,y:y+.005,z:q.z,yaw:cross?Math.PI/2:0},()=>{
        if(k.hasModel('interior.runner')) for(let i=0;i<n;i++)
          k.addModel('interior.runner',{z:(i+.5)*length/n-length/2,w:wide,d:length/n,tint:p.runner});
        else {
          k.box('carpet',0,.011,0,wide,.022,length,0,0,0,p.runner);
          for(const s of both) k.box(p.metal,s*(wide/2-.075),.024,0,.037,.006,length);
        }
      });
    }
    return;
  }
  const code=stableCode(ctx.seed+'/'+b.id);
  const secondary=b.floor<0?'basalt':({hospital:'marble',bath:'tile',workshop:'slate',temple:'checkerMarble',
    library:'herringbone',inn:'wood',dock:'cedarWood',home:'herringbone',school:'wood'})[b.theme];
  if(secondary&&b.id!=='room.0'&&p.style!=='shoji')
    for(const r of cutRects(b,runs)) {
      const q=boxCenter(r);
      k.box(secondary,q.x,y-.01,q.z,q.w,.024,q.d);
    }
  if(!ctx.lod) return;
  const crest=b.id==='room.0'||b.theme==='entry'||b.theme==='cellar';
  if(p.inn&&crest)innInlay(k,ctx,b,p);
  else if(crest) floorInlay(k,ctx,b,p,runs);
  // 嵌条在楼板上方几毫米。墙线、门槛和室内地毯各占不同标高。
  const accent=code%2?p.trim:p.metal;
  for(const side of both) {
    for(const edge of [
      {x0:b.x0+.29,x1:b.x1-.29,z0:z+side*(d/2-.32)-.03,z1:z+side*(d/2-.32)+.03},
      {z0:b.z0+.35,z1:b.z1-.35,x0:x+side*(w/2-.32)-.03,x1:x+side*(w/2-.32)+.03}
    ]) for(const r of cutRects(edge,runs)) {
      const q=boxCenter(r);
      k.box(accent,q.x,y+.004,q.z,q.w,.003,q.d);
    }
  }
  const small=Math.min(w,d);
  const blocked=(xx,zz,hw,hd)=>runs.some(r=>xx+hw>r.x0&&xx-hw<r.x1&&zz+hd>r.z0&&zz-hd<r.z1)
    ||ctx.room.solids.some(r=>r.y===y&&Math.abs(xx-r.x)<r.halfX+hw&&Math.abs(zz-r.z)<r.halfZ+hd);
  // 每一间独立选图案和挂灯位置。净空下限 2.1 m，悬挑处压缩吊链。
  const cx=x;
  const points=[[cx,z],[cx-w*.216,z],[cx+w*.216,z],[cx,z+d*.235],[cx,z-d*.235]];
  const center=points.find(([xx,zz])=>!blocked(xx,zz,.83,.83));
  if(!center) return;
  const [lx,lz]=center;
  const carpet=small>=4&&!crest&&b.theme!=='workshop'&&b.theme!=='bath';
  const id='interior.rug.'+(1+code%3),rw=Math.min(w*.49,3.6),rd=Math.min(d*.5,3.8);
  if(carpet&&k.hasModel(id)&&!blocked(lx,lz,rw/2,rd/2)&&
    !ctx.room.corridors.some(c=>c.y===y&&lx+rw/2>c.x0&&lx-rw/2<c.x1&&lz+rd/2>c.z0&&lz-rd/2<c.z1))
    k.addModel(id,{x:lx,y:y+.007,z:lz,w:rw,d:rd,tint:code%2?p.runner:0xcfad84});
  const overhead=ctx.room.surfaces.some(a=>a.floor===b.floor+1&&insideRect(a,lx,lz-.8));
  const scale=b.floor<0||overhead ? .47 : b.id==='room.0'?1:.72;
  if(k.hasModel('interior.hallPendant'))
    k.addModel('interior.hallPendant',{x:lx,y:y+2.11,z:lz,scale,remap:p.remap});
  else {
    k.cylinder('light',lx,y+2.34,lz,.192,.228,.291,8);
    ctx.addLight?.({id:'lamp/'+b.id,position:[lx,y+2.21,lz],distance:8,color:0xffd397,intensity:1,kind:'room',pool:3});
  }
}

// 局部工作面原点在占地底心，+Z 指向操作格。模型按实测外包尺寸收边，
// 不以名称猜占地。精模未就绪时也保留有尺寸的柜体和器物。
function fittedProp(k,key,w,d,remap={},top=2.48) {
  const spec=modelSpec(key);
  if(!spec||!k.hasModel(key)) return false;
  const [mw,mh,md]=spec.dimensions,[cx,cz]=spec.centerXZ??[0,0];
  const inset=spec.centerXZ ? .996 : .924;
  const sx=Math.min(1.13,w*inset/mw),sz=Math.min(1.17,d*inset/md);
  const sy=Math.min(1,top/mh,Math.sqrt(sx*sz)*1.29);
  k.addModel(key,{x:-cx*sx,z:-cz*sz,scale:[sx,sy,sz],remap});
  return true;
}
function zoneKey(area,zone,index) {
  const label=area.name+zone.label;
  const special=[
    [/药|配剂/,'apothecary'],[/问诊|接诊|消毒|诊疗/,'consultation'],[/病房|静养/,'wardBed'],
    [/休息|卧|客房|上房|客舍/,'daybed'],[/后厨|炉|冷却|锻|熔|伙房/,'hearth'],
    [/后殿|神|坛|祭|祈|祷|圣|礼拜/,'altar'],[/书|阅|抄|档案|文献|编辑|典藏/,'archive'],
    [/汤|沐|浴池|蒸室/,'cedarBath'],[/屏|更衣|衣帽|服装/,'carvedScreen'],[/盥|洗漱/,'washstand'],
    [/茶|配膳|食|酒席|雅座|议事|会客|宴/,'refectory'],[/寄存|储|货|封存|器材/,'cabinet.t2'],
    [/检票|迎客|接待|账|门厅|前店|售票/,'reception']
  ].find(([exp])=>exp.test(label));
  const byUse={
    temple:['altar','archive'],school:['archive','refectory'],theater:['piano.t2','carvedScreen'],
    workshop:['hearth','reception'],inn:['reception','daybed'],hospital:['consultation','apothecary'],
    library:['archive','refectory'],home:['daybed','refectory','archive'],casino:['casinoTable.t2','roulette.t2'],
    meal:['refectory','hearth'],shop_herbs:['apothecary','consultation'],bath:['cedarBath','washstand'],
    cellar:['cabinet.t2','archive'],vault:['cabinet.t2'],shop:['reception','cabinet.t2']
  };
  const choices=byUse[area.theme]??byUse[zone.service]??['reception','archive','refectory'];
  return 'interior.'+(special?.[1]??choices[index%choices.length]);
}
function casework(k,w,d,p) {
  k.box(p.trim,0,.413,0,w*.918,.826,d*.81);
  k.box('cedarWood',0,.862,0,w,.079,d);
  k.box(p.metal,0,.756,0,w*.96,.03,d*.858);
  k.box('parchment',w*.136,.915,0,w*.3,.031,d*.6);
  k.cylinder('bronze',-w*.283,1.023,.1,.071,.108,.248,10);
}
function workFaces(k,ctx,p) {
  const {room}=ctx;
  for(const [index,zone] of room.zones.entries()) {
    const {at,front}=zone,area=room.subRooms.find(b=>b.id===zone.roomId);
    const solid=room.solids.find(s=>s.kind==='zone'&&s.source===zone.roomId);
    if(!solid||!area||!roomVisible(ctx,area.floor)) continue;
    const side=front.x!==at.x,yaw=Math.atan2(front.x-at.x,front.z-at.z);
    const w=2*(side?solid.halfZ:solid.halfX),d=2*(side?solid.halfX:solid.halfZ);
    k.withTransform({...at,yaw},()=>{
      const fit=key=>fittedProp(k,key,w,d,p.remap);
      if(!p.zone?.({zone,solid,area,w,d,yaw,index,fit})&&!fit(zoneKey(area,zone,index))) casework(k,w,d,p);
      k.contact(0,0,0,w*1.1,d*1.14);
    });
  }
  for(const b of room.solids) if(b.kind==='fixture'&&roomVisible(ctx,b.y/3)) {
    if(p.fixture?.(b)) continue;
    const w=2*b.halfX,d=2*b.halfZ,main=b.source==='bath.0';
    if(main) k.add('bath',{x:b.x,y:b.y,z:b.z,scale:[w/4,Math.min(1,d/2.1),d/3]});
    else if(w>.99&&d>.75) k.withTransform(b,()=>casework(k,w,d,p));
    else k.cylinder(p.trim,b.x,b.y+.191,b.z,Math.min(w,d)*.47,Math.min(w,d)*.44,.382,10);
  }
  const filled=new Set((ctx.furniture??[]).flatMap(f=>f.slots.map(s=>s.index)));
  for(const {index,at,front} of room.slots) if(!filled.has(index)&&roomVisible(ctx,at.y/3)) {
    // 空槽保留低矮箱台，装修后整格替换，始终与阻挡面一致。
    k.withTransform({...at,yaw:Math.atan2(front.x-at.x,front.z-at.z)},()=>{
      k.box(p.trim,0,.171,0,.891,.342,.788);
      k.box('cedarWood',0,.367,0,.924,.077,.822);
      for(const x of [-.33,.33]) k.box(p.metal,x,.219,0,.052,.39,.841);
      k.box('brass',0,.268,.401,.113,.126,.053);
    });
  }
}

/**
 * 八城共用实尺装配。floor/upper/wall/trim/metal 传材质名，runner 传色值。
 * surface 与 decorate 采用世界坐标。zone 在工作面局部坐标中执行，
 * fixture 在世界坐标执行，两者返回 true 时替代默认陈设。已安装家具由 library 追加。
 * V4 的 slabDetail(kit,surface,kind) 在房间坐标补铺地纹，clusterDetail(kit,c,w,d,p)
 * 在家具局部坐标放从属物。clusterBase(kit,c,w,d) 同坐标，在楼板组内铺固定地轨与地纹。
 */
export function assembleCityRoom(k,ctx,opts={}) {
  const {room}=ctx,p=roomPalette(ctx,opts),visible=b=>roomVisible(ctx,b.floor);
  if(room.planV4) return assembleInteriorV4(k,ctx,p);
  for(const b of room.surfaces.filter(visible)) {
    for(const r of roomSlabs(room,b)) {
      const {x,z,w,d}=boxCenter(r);
      const material=b.floor<0?'slate':b.floor>0?p.upper:p.floor;
      k.box(material,x,b.y-.124,z,w,.248,d,0,0,0,material==='checkerMarble'?0xb9a99b:0xffffff);
    }
    perimeter(k,ctx,b,p);
    p.surface?.(b);
  }
  for(const b of room.subRooms.filter(visible)) inlay(k,ctx,b,p,false);
  for(const c of room.corridors.filter(visible)) inlay(k,ctx,c,p,true);
  for(const wall of room.partitions.filter(visible)) divideWall(k,ctx,wall,p);
  for(const stair of room.stairs)
    if(roomVisible(ctx,stair.from)||roomVisible(ctx,stair.to)) buildFlight(k,ctx,stair,p);
  workFaces(k,ctx,p);
  if(p.decorate) for(const b of room.subRooms.filter(visible)) p.decorate(b);
}

// 同一旅舍用一套色彩与木作。建筑种子只改变摆放侧、织纹和箱笼组合，
// 不随相机、楼层、天气或重新读档改变。
const inns={
  alden:['salon','table',0xb9773e],ashport:['pair','baggage',0x457786],
  velk:['salon','hearth',0xad4945],kalmor:['border','hearth',0xc58252],
  sylvane:['pair','table',0x719762],blackwell:['salon','screen',0x853457],
  mornhall:['border','baggage',0x617ba2],yoimi:['pair','screen',0x537d79]
};
function innInlay(k,ctx,b,p) {
  const {pattern,side,weave}=p.inn,holes=furnishingExclusions(ctx.room,b);
  const {x,z,w,d}=boxCenter(b);
  for(const sign of pattern==='salon'?[side,-side]:both){
    // 从侧墙向内挑一块连续净地，避开前台、通道和门廊。
    const mid=x+sign*w*.238;
    const wide=Math.min(w*.32,pattern==='salon'?4.6:pattern==='pair'?1.78:3.18);
    const deep=Math.min(d*.71,pattern==='salon'?4.28:7.5);
    const offsets=pattern==='salon'?[.29,.2,.1,0,-.11]:[.12,0,-.12];
    const options=offsets.flatMap(offset=>{
      const v=Math.min(b.z1-deep/2-.83,Math.max(b.z0+deep/2+.83,z+offset*d));
      return cutRects({x0:mid-wide/2,x1:mid+wide/2,z0:v-deep/2,z1:v+deep/2},holes).map(boxCenter);
    }).filter(r=>r.w>1.13&&r.d>1.52).sort((a,b)=>b.w*b.d-a.w*a.d+.26*(b.z-a.z));
    const q=options[0];
    if(!q)continue;
    k.withTransform({x:q.x,y:b.y+.008,z:q.z},()=>{
      const id='interior.rug.'+(pattern==='salon'?2:weave);
      if(pattern!=='border'&&k.hasModel(id)){
        k.addModel(id,{w:q.w-.12,d:q.d-.12,tint:p.runner});
        return;
      }
      const field=p.inn.piece==='hearth'?'slate':'herringbone';
      k.box(field,0,0,0,q.w,.008,q.d);
      for(const s of both){
        k.box(p.metal,s*(q.w/2-.092),.006,0,.049,.004,q.d-.14);
        k.box(p.trim,0,.007,s*(q.d/2-.12),q.w-.21,.005,.11);
      }
      const n=Math.round(q.d/1.34);
      for(let i=0;i<n;i++){
        const v=q.d*((i+.5)/n-.5);
        k.box(p.metal,0,.008,v,.34,.005,.34,0,Math.PI/4);
        k.box(p.trim,0,.012,v,.22,.004,.22,0,Math.PI/4);
      }
    });
    if(pattern==='salon')break;
  }
}
function baggage(k,w,d,p) {
  const h=p.inn.weave===1?1.34:.72;
  for(const s of both)k.box(p.trim,s*(w/2-.066),h/2,0,.11,h,d);
  for(const y of h>1?[.11,.75]:[.11]){
    k.box('wood',0,y,0,w,.087,d);
    for(const s of both){
      const x=s*w*.216;
      k.box(s<0?'lacquer':'cedarWood',x,y+.284,0,w*.393,.48,d*.81);
      for(const u of both)k.box(p.metal,x+u*w*.126,y+.289,0,.04,.51,d*.85);
      k.box('brass',x,y+.33,d*.417,.12,.128,.033);
    }
  }
}
function innFurnish(k,ctx,p,b) {
  if(!ctx.lod||b.floor||!(b.id==='room.0'||b.theme==='entry'))return;
  const {piece,side}=p.inn;
  const tables=furnishingBays(ctx.room,b,2.68,true);
  const frontFirst=(a,b)=>a.outer-b.outer||b.z-a.z||side*(b.x-a.x);
  const spots=piece==='table'?tables.sort(frontFirst):
    [...furnishingBays(ctx.room,b,2.68).sort(frontFirst),...tables.sort(frontFirst)];
  const seen=new Set();
  for(const spot of spots){
    const rail=spot.edge==='z1'&&spot.outer;
    if(seen.has(spot.edge)||rail&&seen.size===0)continue;
    const kind=seen.size||spot.low?'table':piece;
    // 外窗下只设低柜与坐席。
    k.withTransform(spot,()=>{
      if(kind==='baggage'&&!spot.outer)return baggage(k,2.6,.44,p);
      if(!spot.outer&&kind==='hearth'&&fittedProp(k,'interior.fireplace.t2',2.59,.48,p.remap))return;
      if(!spot.outer&&kind==='screen'&&fittedProp(k,'interior.carvedScreen',2.49,.48,p.remap))return;
      k.add('table',{w:1.27,h:.72,d:.43});
      for(const s of both)k.add('chair',{x:s*.99,w:.49,h:.94,d:.43});
      if(k.hasModel('interior.shelfClutter'))k.addModel('interior.shelfClutter',{y:.72,scale:.78});
    });
    seen.add(spot.edge);
    if(seen.size===(piece==='table'?3:2))break;
  }
}

export function commonCityRoom(k,ctx) {
  if(ctx.room.planV4||!ctx.town||ctx.room.subRooms[0]?.theme!=='inn')return assembleCityRoom(k,ctx);
  const [pattern,piece,runner]=inns[ctx.town.id]??inns.alden;
  const code=stableCode(ctx.room.id+'/'+ctx.town.id);
  const inn={pattern,piece,side:code%2?1:-1,weave:code&4?3:1};
  const p=roomPalette(ctx,{inn,runner});
  assembleCityRoom(k,ctx,{...p,
    zone({area,fit,w,d}){
      if(!area.name.includes('寄存'))return false;
      if(piece==='screen'&&fit('interior.carvedScreen'))return true;
      if(piece==='table'&&fit('interior.trolley'))return true;
      baggage(k,w*.94,d*.92,p);
      return true;
    },
    decorate:b=>innFurnish(k,ctx,p,b)
  });
}
export function commonCityFurniture(k,ctx) {
  for(const piece of ctx.furniture??[]) {
    const kind=piece.mod.split('.').at(-1);
    // 连排槽合成一件，跨门轴或换墙面才拆分，保留正面站位。
    const rows=[];
    for(const pos of piece.slots) {
      if(!roomVisible(ctx,ctx.room?.planV4?roomLevel(ctx.room,pos.at.y):pos.at.y/3)) continue;
      const prev=rows.at(-1)?.at(-1),{at,front}=pos;
      const dx=at.x-prev?.at.x,dz=at.z-prev?.at.z;
      if(prev&&prev.roomId===pos.roomId&&prev.at.y===at.y&&Math.abs(dx)+Math.abs(dz)===1&&
        dx*(front.x-at.x)+dz*(front.z-at.z)===0&&front.x-prev.front.x===dx&&front.z-prev.front.z===dz)
        rows.at(-1).push(pos);
      else rows.push([pos]);
    }
    for(const row of rows) {
      const {at,front}=row[0],end=row.at(-1).at;
      const span=row.length-.09;
      const yaw=Math.atan2(front.x-at.x,front.z-at.z);
      const draw=k=>k.withTransform({x:(at.x+end.x)/2,y:at.y,z:(at.z+end.z)/2,yaw},()=>{
        function fit(part,y=0,top=2.3) {
          const [w,h,d]=cityPartDimensions[part];
          k.add(part,{y,scale:[span/w,Math.min(1,top/h),.86/d]});
        }
        const model=({altar:'altar',bath:'cedarBath',study:'archive',hearth:'hearth',
          guest:'daybed',bed:'daybed',kitchen:'hearth',lamp:'shadeLamp',alchemy:'apothecary'})[kind];
        if(model&&fittedProp(k,'interior.'+model,span,.921)) return;
        if(kind==='darkroom') {
          k.box('darkWood',0,1.1,-.35,span,2.2,.14);
          for(let i=0;i<8;i++) k.box('velvet',span*(i-3.5)/8,1.1,.22+i%2*.06,span/7,2.2,.09,0,0,0,0x241e32);
        } else if(kind==='altar') {
          fit('cabinet',0,1.15);fit('stainedWindow',1.16,1.12);
          k.box('light',0,1.26,.32,.1,.22,.1);
        } else if(['workshop','alchemy','clockwork','tailor','phonograph'].includes(kind)) {
          fit('table');
          if(kind==='workshop') k.add('pipes',{y:.91,scale:Math.min(.44,span/2.2)});
          if(kind==='alchemy') k.add('boiler',{y:.9,scale:.36});
          if(kind==='clockwork') k.add('clockFace',{y:1.34,scale:.4});
          if(kind==='tailor') {
            k.box('iron',0,1.01,0,.54,.32,.16);
            k.ring('brass',.26,1.14,.09,.12,.03);
          }
          if(kind==='phonograph') {
            k.cylinder('obsidian',0,.92,0,.32,.32,.05,20);
            k.cylinder('brass',0,1.24,0,.36,.035,.57,12);
          }
        } else if(kind==='vault'||kind==='lock'||kind==='seal') {
          k.box(kind==='vault'?'iron':'cedarWood',0,.92,0,span,1.84,.4);
          for(const y of [.24,1.56]) k.box('brass',0,y,.21,span,.09,.06);
          if(kind!=='seal') k.add('clockFace',{y:1,z:.25,scale:.28});
        } else if(kind==='chime') {
          k.rod('brass',[-.4,2,0],[.4,2,0],.02);
          for(let i=-2;i<3;i++) k.cylinder('copper',i*.16,1.7-i*.04,0,.033,.046,.6+i*.08,8);
        } else {
          const part=({storage:'cabinet',hearth:'fireplace',bath:'bath',study:'bookcase',kitchen:'fireplace',
            guest:'bed',cellar:'barrelStack',greenhouse:'greenhouse',lamp:'gasLamp',bed:'bed'})[kind]??'crates';
          fit(part);
          if(kind==='kitchen') k.cylinder('copper',0,1.8,0,.31,.24,.2,14);
        }
      });
      // 连排装修改造只建一个组，保留原槽号。矮榻在本层合批，在高台上随台面退出。
      const surface=ctx.room?.planV4&&ctx.room.surfaces.find(s=>s.y===at.y);
      if(surface&&(!['guest','bed'].includes(kind)||surface.y>0)){
        roomPartition(k,ctx,ctx.room.id+'.furnishing.'+row[0].index,surface,draw);
      }else draw(k);
    }
  }
}

// 浏览器的旧画布模块注册软装与线脚。只加载城市套件的离线消费者不必初始化 DOM。
const interiorFinish={};
export function bindInteriorFinish(parts) { Object.assign(interiorFinish,parts); }

function lampSockets(spec) {
  return !!spec?.lights?.length&&spec.lights.every(l=>Array.isArray(l.point??l.position??l.at));
}
function modelFit(k,id,w,h,d,options={}) {
  const spec=k.hasModel?.(id)&&modelSpec(id);
  if(!spec?.dimensions) return;
  const [sw,sh,sd]=spec.dimensions,[cx,cz]=spec.centerXZ??[0,0];
  if(!sw||!sh||!sd) return;
  const sx=w/sw,sy=h/sh,sz=d/sd;
  k.addModel(id,{lights:lampSockets(spec),...options,scale:[sx,sy,sz],x:-cx*sx,z:-cz*sz});
  return {spec,sx,sy,sz,cx,cz};
}

// 跨距、墙裙、侧柱、压顶和窗洞共用同一城市木石体系。门牌决定同城的开间节奏。
const roomCraft={
  alden:    {bay:3.18,sill:.83,post:'aldenPlinth',base:'wainscot',rim:'brass',pane:'daylight',hue:0xffdc98,light:0xffe2b1,floor:'parquet',upper:'herringbone'},
  ashport:  {bay:3.76,sill:.91,post:'darkWood',base:'ashportTarGranite',rim:'verdigrisCopper',pane:'daylight',hue:0x73ccd9,light:0x99d9f5,floor:'ashportFloorDeck',upper:'ashportFloorDeck'},
  velk:     {bay:2.64,sill:.73,post:'velkRedLacquer',base:'granite',rim:'copperPipe',pane:'crystal',hue:0xa7dfff,light:0xb5dfff,floor:'velkFloorGrate',upper:'wood'},
  kalmor:   {bay:4.12,sill:1.02,post:'castIron',base:'rivetSteel',rim:'copperPipe',pane:'paper',hue:0xff9f58,light:0xffbf93,floor:'kalmorFloorPlate',upper:'kalmorFloorPlate'},
  sylvane:  {bay:2.97,sill:.58,post:'sylvaneCarvedCedar',base:'rattan',rim:'bamboo',pane:'paper',hue:0xffcb64,light:0xffde9f,floor:'sylvaneFloorRing',upper:'sylvaneFloorRing'},
  blackwell:{bay:3.51,sill:.71,post:'blackwellShale',base:'wainscot',rim:'bronze',pane:'crystal',hue:0x859cc7,light:0xb4c8ed,floor:'herringbone',upper:'parquet'},
  mornhall: {bay:3.88,sill:1.12,post:'mornhallCutRock',base:'basalt',rim:'mornhallRoofCage',pane:'crystal',hue:0x669cbb,light:0x9bcde5,floor:'mornhallFloorShale',upper:'mornhallFloorShale'},
  yoimi:    {bay:2.32,sill:.47,post:'cedarWood',base:'darkWood',rim:'lacquerRed',pane:'paper',hue:0xffddb5,light:0xffdeb4,floor:'yoimiFloorTatamiEdge',upper:'tatami'}
};
// 从门厅看向对面墙。大窗旁留整段实墙，侧墙的节奏独立。
// 字符为本城主窗、横楣、圆眼、窄扇、实墙。末两列是开间倍率和地面做法。
const lodgeDesign={
  wheatlamp_inn:['.A.A.','n..',1.14,'medallion'],
  tidewatch_inn:['nAA.','o..o',1.29,'rope'],
  frostlamp_inn:['.An.','t..',1.16,'felt'],
  ledge_bunkhouse:['tt..','..n',.91,'bare'],
  ember_inn:['.o..','t..',1.14,'iron'],
  steam_rest_inn:['.n.','o..',1.31,'slats'],
  branchrest_inn:['nA.n','A..',1.09,'rush'],
  hammock_loft:['.o.','n.n',1.22,'bare'],
  fogmoor_inn:['n.An','..o',.88,'medallion'],
  gorge_coach_inn:['.t.o','n.A',1.14,'felt'],
  stonewindow_inn:['.A.','on.',1.23,'slate'],
  surface_wayfarer_inn:['oo..','..t',.8,'bare'],
  station_ticket_inn:['ttt.','A..',1.16,'iron'],
  ryokan_moon:['.o.A.','nn..A',1.56,'rush'],
  ryokan_cedar:['.tt.','A.t',1.18,'slats'],
  N01:['A.nn.','t..',1.18,'rush'],N02:['.Aoo','ot.',1.13,'rope'],
  N03:['nt..','A..',.91,'felt'],N04:['t.At','nt..',1.28,'iron'],
  N05:['o.A.','n.n',1.11,'rush'],N06:['nAn..','t.t',.97,'medallion'],
  N07:['o..t','n..',1.12,'bare'],N08:['A.o..','tt.A',1.23,'slats'],
  N09:['.t.nA','..A',.86,'rope'],N10:['.o.A','nt.',1.26,'slate'],
  N11:['.nn.','A.o',.93,'felt'],N12:['At..n','o..',1.14,'bare']
};
function roomCraftFor(ctx,p) {
  const plan=ctx.room.planV4;
  const city=[ctx.cultureCityId,ctx.town?.id,plan.owner.split('.')[0],ctx.cityId].find(v=>Object.hasOwn(roomCraft,v))??'alden';
  const code=stableCode(plan.owner),theme=ctx.room.subRooms[0]?.theme;
  const home=theme==='home'||theme==='inn',works=theme==='workshop'||theme==='station';
  const sacred=theme==='temple'||/nave|shrine/.test(plan.archetype);
  const wet=theme==='bath'||/bath|onsen|pools/.test(plan.archetype);
  const craft=roomCraft[city];
  const pitch=ctx.lit==='pitch'||ctx.light==='pitch'||ctx.lightsOn===false;
  const dim=pitch||ctx.lit==='dark'||ctx.light==='dark'||/darkroom/.test(plan.owner);
  const lodge=lodgeDesign[plan.family??plan.owner.split('.').at(-1)];
  const bay=craft.bay*(lodge?.[2]??1)*(sacred?1.14:home?.96:works?1.08:1)*(.91+code%11*.018);
  // 禁用光源时不用自发光材质。暗室仅留深色封窗，不产生虚假的室外光。
  return {...craft,city,theme,home,works,sacred,wet,bay,pitch,dim,lodge,code,netHouse:plan.family==='N02',boiler:plan.archetype==='ring-around-core',band:/band-stage|arch-band/.test(plan.archetype),
    dockside:plan.archetype==='wharf-switchback',
    pane:dim?'slate':ctx.timeOfDay==='night'?'crystal':craft.pane,
    hue:dim?0x615966:ctx.timeOfDay==='night'?0x6985a5:craft.hue,
    post:city==='yoimi'&&p.style==='shoji'?p.trim:craft.post};
}
function deckMaterial(p,kind,s) {
  const c=p.craft;
  if(c.boiler)return kind==='landing'?'stairNosing':kind==='floor'?'rivetSteel':'slate';
  if(kind==='landing')return c.works?'stairNosing':c.city==='yoimi'?'cedarWood':c.upper;
  // 湿区可指定防滑铺面，池身的釉面和浴池边的独立木踏板仍用各自材质。
  if(c.wet&&p.wetFloor&&(kind==='floor'||kind==='pit'||s.y<0))return p.wetFloor;
  if(kind==='pit'||s.y<0)return c.wet?'glazedTile':c.city==='ashport'?'boardwalk':c.works?'rivetSteel':'slate';
  if(kind==='stage')return c.wet?'ceramicTile':c.city==='yoimi'?'tatami':c.sacred?'marble':c.works?'stairNosing':'parquet';
  const upper=kind==='mezzanine';
  if(c.city==='blackwell'&&!upper&&!['blackwellFloorCheck','checkerMarble'].includes(p.floor))return p.floor;
  if(c.city==='alden'){
    if(c.sacred&&!upper)return 'marble';
    if(c.works)return upper?'wood':'granite';
    if(c.theme==='home')return upper?'wood':'herringbone';
  }
  if(c.city==='yoimi'){
    if(!upper&&['terrazzo','boardwalk','parquet','yoimiFloorTatamiEdge'].includes(p.floor))return p.floor;
    if(p.style!=='shoji')return upper?'parquet':'boardwalk';
  }
  if(c.wet&&!upper)return c.city==='yoimi'?'boardwalk':'glazedTile';
  if(c.city==='velk'){
    if(c.works)return 'velkFloorGrate';
    if(!upper&&['boardwalk','slate'].includes(p.floor))return p.floor;
    if(c.home&&!upper)return 'wood';
  }
  if(c.theme==='home'&&c.city==='kalmor')return upper?'wood':'herringbone';
  return upper?c.upper:c.floor;
}

// 所有窗在同一局部坐标中制作，+Z 朝室内。弧顶沿实际开间离散成券石与嵌片。
function lightBay(k,c,w,h,variant,shape) {
  const {city,post,rim,pane,hue}=c;
  const glass=(x,y,width,height)=>k.box(pane,x,y,.008,width,height,.045,0,0,0,hue);
  const rail=(x,y,width,height,mat=post)=>k.box(mat,x,y,.061,width,height,.095);
  const line=(a,b,thick=.026,mat=post)=>k.rod(mat,[...a,.085],[...b,.085],thick);
  const sill=(span,at=0)=>k.box(post,0,at,.046,span+.13,.105,.208);
  // 以同一对边点做窗框和嵌片。将截锥压成薄片，沿 Y 线性收尖，
  // 边缘埋进框条中，斜看也没有矩形玻璃越过叶尖或券石。
  function inset(x,y0,y1,r0,r1,thick){
    const trim=r=>Math.max(0,r-.012);
    k.withTransform({x,z:.056,scale:[1,1,.014/Math.max(r0,r1)]},()=>{
      k.cylinder(pane,0,(y0+y1)/2,0,trim(r1),trim(r0),y1-y0,12,hue);
    });
    for(const s of both)line([x+s*r0,y0],[x+s*r1,y1],thick);
  }
  const arch=(x,span,top,pointed)=>{
    const r=span/2,archH=Math.min(top*.47,r*(pointed?1.45:.93)),spring=top-archH;
    glass(x,spring/2,span,spring);
    for(const s of both)rail(x+s*r,spring/2,.087,spring+.06);
    const curve=t=>[x+t*r,spring+archH*Math.sqrt(Math.max(0,1-(pointed?Math.abs(t):t*t)))];
    let bottom=spring,width=r;
    for(let j=1;j<=6;j++){
      const t=j===6?0:Math.cos(j*Math.PI/12);
      const y=curve(t)[1];
      inset(x,bottom,y,width,t*r,.055);
      bottom=y;width=t*r;
    }
    rail(x,spring,span+.11,.056,rim);
    rail(x,spring/2,.042,spring,rim);
    if(pointed){
      line([x-r*.67,spring],[x,top-.07],.027,rim);
      line([x+r*.67,spring],[x,top-.07],.027,rim);
    }else{
      for(const t of [-.7,0,.7])line([x,spring],curve(t),.026,rim);
      rail(x,top+.015,.16,.15,'marble');
    }
  };
  if(shape==='o'){
    const r=Math.min(w*.31,h*.43),y=h*.51;
    k.ball(pane,0,y,.02,r,r,.036,hue);
    k.ring(post,0,y,.05,r+.032,.081);
    k.ring(rim,0,y,.093,r-.025,.027);
    for(const i of [-1,0,1]){
      const u=i*r*.46,dy=Math.sqrt(r*r-u*u);
      line([u,y-dy],[u,y+dy],.026);
    }
    if(city==='yoimi'||city==='sylvane')line([-r,y],[r,y],.032,rim);
    else for(const i of [-1,1])line([-r*.94,y+i*r*.31],[r*.94,y+i*r*.31],.021,rim);
    sill(r*2.29,y-r-.11);
  }else if(shape==='t'){
    const a=w*.38,b=h*.38,n=Math.max(2,Math.round(w/(city==='yoimi'?.27:.52)));
    glass(0,b,a*2,b*2);
    for(let i=0;i<=n;i++)rail(a*(2*i/n-1),b,.055,b*2+.08);
    for(const y of [0,b*2])rail(0,y,a*2+.12,.086);
    sill(a*2);
    for(const s of both)line([s*a*.57,-.16],[s*a*.8,.02],.032,rim);
  }else if(shape==='n'){
    const span=Math.min(w*.45,h*.48);
    if(city==='blackwell'||city==='alden')arch(0,span,h,city==='blackwell');
    else{
      glass(0,h*.5,span,h);
      for(const s of both)rail(s*span/2,h*.5,.082,h);
      for(const y of [0,.34,.84,1])rail(0,h*y,span+.1,.062);
      for(const s of both)line([s*span*.48,h*.34],[-s*span*.48,h*.84],.022,rim);
    }
    sill(span);
  }else if(city==='alden'){
    const span=Math.min(w*.71,h*(c.sacred?.62:.94));
    arch(0,span,h,false);
    sill(span);
    for(const s of both)rail(s*(span/2+.1),h*.23,.075,h*.46,'marble');
  }else if(city==='ashport'){
    const n=w>2.85&&variant%3!==0?2:1,r=Math.min(w/(n*2.72),h*.38);
    for(let j=0;j<n;j++){
      const x=(j-(n-1)/2)*r*2.53,y=h*.51;
      k.ball(pane,x,y,.01,r,r,.046,hue);
      k.ring(post,x,y,.015,r+.039,.092);
      k.ring(rim,x,y,.092,r,.048);
      line([x-r,y],[x+r,y],.029,rim);
      for(let t=0;t<6;t++){
        const a=t*Math.PI/3;
        k.ball('brass',x+Math.cos(a)*(r+.067),y+Math.sin(a)*(r+.067),.104,.033,.033,.024);
      }
    }
    sill(w*.81,h*.51-r-.19);
  }else if(city==='velk'){
    const pitch=Math.min(w*.247,h*.34),r=pitch*.402;
    for(const j of [-1,0,1]){
      const x=j*pitch,cap=h*(j?.7:.95);
      glass(x,cap*.45,2*r,cap*.9);
      for(const s of both){
        line([x+s*r,0],[x+s*r,cap*.9],.042);
        line([x+s*(r+.04),cap*.9],[x,cap],.048,'frost');
      }
      rail(x,cap*.32,2*r,.045,rim);
    }
    sill(pitch*3);
  }else if(city==='kalmor'){
    const span=w*.84,n=Math.max(3,Math.floor(span/.57));
    glass(0,h*.54,span,h*.59);
    for(let j=0;j<=n;j++)rail(span*(j/n-.5),h*.54,.069,h*.62);
    for(const t of [.24,.46,.84])rail(0,h*t,span+.13,t===.46?.044:.107);
    for(const t of [.065,.152])line([-span/2,h*t],[span/2,h*t],.039,rim);
    for(const s of both)rail(s*span*.4,h*.12,.11,h*.17);
  }else if(city==='sylvane'){
    const r=Math.min(w*.32,h*.35);
    // 从一根主脉向两旁分出细藤，树脂嵌片随叶缘收尖。
    let last=0;
    for(let i=0;i<8;i++){
      const next=i===7?0:r*Math.sin(Math.PI*(i+1)/8);
      inset(0,i*h/8,(i+1)*h/8,last,next,.061);
      last=next;
    }
    line([0,0],[0,h],.032,rim);
    for(const t of [.29,.54,.76])for(const s of both)
      line([0,(t-.17)*h],[s*r*Math.sin(t*Math.PI),h*t],.024,rim);
  }else if(city==='blackwell'){
    const count=w>2.28?2:1,span=Math.min(w*.7/count,h*.48);
    for(let j=0;j<count;j++)arch((j-(count-1)/2)*span*1.15,span,h*.85,true);
    if(count===2) {
      const r=Math.min(.16,h*.125);
      k.ball(pane,0,h*.8,.03,r,r,.03,hue);
      k.ring(rim,0,h*.8,.066,r,.041);
    }
    sill(span*count*1.13);
  }else if(city==='mornhall'){
    const span=w*.62,rise=h*.52;
    glass(0,h*.48,span,rise);
    for(const t of [.22,.74])rail(0,h*t,span+.25,.178);
    for(const s of both){
      rail(s*span*.5,h*.48,.172,rise);
      line([s*span*.48,h*.45],[s*span*.29,h*.73],.103);
    }
    for(const t of [-.25,0,.25])rail(t*span,h*.48,.047,rise,rim);
    sill(span,h*.15);
  }else{
    const span=w*.9,n=Math.max(4,Math.round(span/.26)),top=h*.89;
    glass(0,top/2,span,top);
    for(let i=0;i<=n;i++)rail(span*(i/n-.5),top/2,i===0||i===n?.085:.029,top);
    for(const y of [0,.17,.67,.75,1])rail(0,y*top,span+.1,y===0||y===1?.096:.043);
    rail(0,top/2,.064,top,'darkWood');
    rail(0,top+.1,span+.13,.05,rim);
  }
}

// 把柱脚、踢脚和顶檐接入各自的受力构件，窗间实墙也有连续收边。
function wallBayV4(k,p,w,h,variant,basement,glazed){
  const c=p.craft,{city,post,base,rim}=c;
  const plinth=basement?Math.min(h*.32,.64):Math.min(c.sill,h*.29);
  // 和纸贴图自带发光木格。内景已用实体格扇，背墙改为灰泥，光只留在窗内。
  const mat=basement?'weatheredStone':p.wall==='washiPanel'?'plasterLime':p.wall;
  k.box(mat,0,h/2,-.144,w,h,.288);
  k.box(base,0,plinth/2,.014,w,plinth,.055);
  k.box(post,0,.078,.056,w,.156,.092);
  k.box(rim,0,plinth,.052,w,.052,.095);
  const x=w/2;
  if(w<.57)return;
  k.box(post,-x,h/2,.012,city==='mornhall'?.33:.147,h,.184);
  if(basement){
    k.box('retainAshlar',0,h-.106,.014,w,.212,.139);
    return;
  }
  const top=h-.31;
  if(city==='alden'){
    k.box('marble',0,h-.118,.036,w,.19,.223);
    k.box(rim,0,top+.075,.1,w,.035,.118);
    k.box('marble',-x,top+.017,.064,.29,.165,.249);
    if(w>1.35)for(const s of both){
      k.box('wood',s*w*.226,plinth*.54,.05,w*.394,plinth*.61,.04);
      k.box(base,s*w*.226,plinth*.54,.078,w*.346,plinth*.45,.029);
    }
  }else if(city==='ashport'){
    k.box(post,0,h-.18,.019,w,.24,.235);
    for(let n=1;n<4;n++)k.box('cedarWood',0,plinth*n/4,.056,w,.14,.048);
    for(const s of both)k.rod(post,[s*(x-.05),h-.72,.045],[s*(x-.51),h-.21,.045],.097);
    k.box(rim,-x,h-.18,.12,.239,.31,.077);
  }else if(city==='velk'){
    k.box('darkWood',0,h-.147,0,w,.294,.296);
    k.box('frost',0,top,.029,w,.052,.178);
    k.box(post,-x,h-.325,.121,.205,.46,.095);
    k.box(rim,-x,h-.516,.14,.24,.085,.132);
    k.box('velkRedLacquer',0,plinth*.64,.051,w,.109,.049);
  }else if(city==='kalmor'){
    k.box('castIron',0,h-.152,.021,w,.304,.15);
    for(const t of [.106,.25])k.rod(rim,[-x,h-t,.112],[x,h-t,.112],t<.2?.072:.047);
    k.box(post,-x,h-.17,.17,.134,.34,.087);
    for(const s of both)k.box(post,s*w*.287,plinth*.5,.079,.18,plinth,.094);
  }else if(city==='sylvane'){
    k.box('rootBark',0,h-.09,.016,w,.18,.191);
    for(const s of both){
      k.rod(post,[s*x,h-.89,.073],[s*x*.56,h-.263,.087],.092);
      k.rod(post,[s*x*.56,h-.263,.087],[0,h-.147,.066],.068);
      k.rod(rim,[s*x*.87,h-.58,.09],[s*x*.25,h-.207,.067],.029);
    }
    k.box('rootBark',0,plinth,.044,w,.108,.156);
  }else if(city==='blackwell'){
    k.box(post,0,h-.12,.048,w,.24,.208);
    k.box('wainscot',0,top,.049,w,.104,.136);
    k.cylinder(post,-x,h*.5,.063,.119,.152,h,8);
    for(const t of [plinth,top-.06])k.cylinder(rim,-x,t,.063,.18,.184,.088,8);
    for(const t of [-.33,0,.33])k.box('velvet',w*t,plinth*.55,.059,w*.26,plinth*.55,.038,0,0,0,0x59364a);
  }else if(city==='mornhall'){
    k.box('basalt',0,h-.131,.044,w,.258,.281);
    for(const s of both)k.box(post,s*x*.79,h-.351,.091,w*.39,.211,.219,0,0,s*.39);
    k.box('strataRock',0,plinth*.56,.049,w,plinth*.63,.061);
    k.box(rim,-x,h/2,.128,.083,h,.066);
  }else{
    k.box('darkWood',0,h-.168,.032,w,.243,.228);
    k.box(post,0,top,.037,w,.067,.168);
    k.box(rim,0,plinth*.76,.058,w,.039,.091);
    k.box(post,0,h-.105,.135,w,.075,.061);
  }
  if(glazed){
    const available=Math.min(top-plinth-.29,c.sacred?3.78:2.67);
    const aperture=available*(glazed==='t'?.54:glazed==='n'?.86:glazed==='o'?.78:1);
    const lift=(available-aperture)*(glazed==='t'?.94:.56);
    k.withTransform({y:plinth+.151+lift,z:.013},()=>lightBay(k,c,w,aperture,variant,glazed));
  }
}

function thresholdV4(k,c,half,h) {
  const {city,post,rim}=c;
  const frame=city==='mornhall'?.25:city==='yoimi'?.114:.165;
  const span=half*2;
  for(const s of both){
    const x=s*(half+frame*.22);
    k.box(post,x,h/2,-.058,frame,h,.337);
    k.box(rim,x,.234,-.036,frame+.039,.437,.356);
    if(city==='alden'||city==='blackwell'){
      k.box(post,x,h-.334,.045,frame+.18,.146,.314);
      k.rod(post,[x,h-.676,.063],[x*.59,h-.245,.063],.083);
    }else if(city==='sylvane'||city==='ashport'){
      k.rod(city==='sylvane'?'rootBark':post,[x,h-.9,.092],[x*.63,h-.22,.063],.088);
      for(const y of [.61,.68])k.box('ropeHemp',x,y,0,frame+.044,.04,.282);
    }else if(city==='kalmor'||city==='mornhall'){
      k.box(rim,x,h-.496,.097,frame+.098,.667,.062);
      for(const y of [.32,.66])k.ball('copper',x,h-y,.144,.043,.043,.03);
    }
  }
  k.box(post,0,h-.134,-.022,span+.34,.268,.362);
  k.box(rim,0,h-.237,.147,span+.31,.048,.071);
  if(city==='yoimi'){
    for(let i=-2;i<=2;i++)k.box('linen',i*span*.199,h-.394,.031,span*.19,.458,.045,0,0,0,0x314965);
    k.box('lacquerRed',0,h-.141,.179,span+.576,.117,.156);
  }else if(city==='velk'){
    k.box('frost',0,h-.286,.078,span+.38,.092,.21);
    for(const s of both)k.rod(rim,[s*half,h-.75,.126],[s*half*.5,h-.18,.13],.045);
  }else if(city==='alden'||city==='blackwell')k.box(rim,0,h-.179,.181,.2,.332,.08,0,0,Math.PI/4);
}
function registerRoomLight(ctx,info){
  const register=ctx.addLight??ctx.light;
  if(ctx.lit==='pitch'||ctx.light==='pitch'||ctx.lightsOn===false||typeof register!=='function')return;
  register({...info,point:new T.Vector3(...info.position),castShadow:false,shadow:false,shaft:false});
}
// 带反光罩的工作灯。支架与灯芯跟随家具让视，点光沿家具正面偏置。
export function taskLamp(k,ctx,c,x,z,h,color=0xffc57a,intensity=1.26){
  const slab=ctx.room.planV4.slabs.find(s=>s.kind!=='landing'&&s.y===c.at.y);
  if(!slab)return;
  const on=ctx.lightsOn!==false&&![ctx.lit,ctx.light].some(v=>v==='pitch'||v==='dark');
  k.rod('castIron',[x,0,z],[x,h+.18,z],.037);
  k.rod('brass',[x,h+.18,z],[x,h+.18,z+.23],.034);
  k.cylinder('bronze',x,h+.098,z+.23,.08,.235,.173,10);
  k.ball(on?'light':'soot',x,h-.044,z+.23,.124,.124,.124);
  if(!on)return;
  const a=Math.cos(c.yaw),b=Math.sin(c.yaw);
  registerRoomLight(ctx,{id:c.id,kind:'room',main:true,slab:slab.id,floor:slab.floor,color,intensity,
    position:[c.at.x+x*a+(z+.38)*b,c.at.y+h-.17,c.at.z-x*b+(z+.38)*a],drop:h-.17,distance:5.45});
}
function sillLight(ctx,p,slab,windows){
  const c=p.craft;
  if(!slab||c.dim||!windows.length)return;
  const plan=ctx.room.planV4,{x,z}=plan.camera.focus;
  // 灯点总在窗内，优先照向主操作面，第二盏照向入口对侧。避开被挖去的楼板。
  const pieces=roomSlabs(ctx.room,slab);
  const deep=p.entryShade&&slab.y===0;
  const available=windows.filter(q=>pieces.some(b=>insideRect(b,q.x,q.z)));
  const near=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
  const first=available.sort((a,b)=>near(a,{x,z})-near(b,{x,z}))[0];
  if(!first)return;
  // 栖枝树井和烬炉工作台自有一盏面光，留一个位置给城内挂点。
  const localFill=!!p.feature&&(c.city==='sylvane'||c.city==='kalmor');
  const other=!localFill&&available.filter(q=>q.wall!==first.wall&&near(q,first)>5.2)
    .sort((a,b)=>near(a,ctx.room.door)-near(b,ctx.room.door))[0];
  for(const q of [first,other])if(q){
    registerRoomLight(ctx,{id:slab.slabId+'.bounce.'+q.wall,kind:'bounce',slab:slab.slabId,floor:slab.floor,
      position:[q.x,slab.y+q.drop,q.z],drop:q.drop,distance:deep?6.45:5.2,decay:0,
      color:ctx.timeOfDay==='night'?0x92b1e6:c.light,intensity:ctx.timeOfDay==='night'?.23:deep?.79:.46});
  }
}

// 墙外是室内剖面的近邻，和街区使用同一套木石与瓦面。地面不随近墙消失。
// 局部 +Z 向室内，街坊沿 -Z 依次为檐沟、近侧街巷和后排天际线。
const streetFinish={
  alden:    ['laneAlden','aldenLoessWall','aldenRoofOchre','darkWood',0x695573,0x443a58],
  ashport:  ['laneAshport','weatheredStone','ashportRoofZinc','darkWood',0x48647c,0x354764],
  velk:     ['snowSlush','brick','velkRoofSnow','cedarWood',0x556e87,0x3b4b68],
  kalmor:   ['blackwellShale','brick','kalmorRoofIron','castIron',0x865457,0x593f56],
  sylvane:  ['rootLoam','sylvaneCarvedCedar','sylvaneRoofBark','bark',0x4d7364,0x354657],
  blackwell:['wetCobble','blackwellShale','blackwellRoofSlate','darkWood',0x595a85,0x40395e],
  mornhall: ['mornhallFloorShale','mornhallCutRock','slate','castIron',0x4d6483,0x343e5a],
  yoimi:    ['riverPebble','plasterLime','yoimiBlackTile','cedarWood',0x75566a,0x4b405e]
};
function wallAxes([w,d]){
  return [['N',w,0,-d/2,0],['S',w,0,d/2,Math.PI],['E',d,w/2,0,-Math.PI/2],['W',d,-w/2,0,Math.PI/2]];
}
function outsideProfile(ctx,c,active,bottom){
  const plan=ctx.room.planV4,city=c.city;
  const site=[plan.owner,plan.archetype,ctx.district,ctx.terrainProfile,ctx.streetLayout].join('/');
  const quay=/wharf|waterside|boat|harbor|harbour|ferry|canal|quay|tidal|crescent_bay|dock|stilt|islands|river|beach|seaside/.test(site);
  const cave=city==='mornhall'||active.y<=-2.35&&!/waterside|boat|ship-hold/.test(site);
  const tree=!cave&&(city==='sylvane'||/tree-well|canopy|treetop|hammock/.test(site));
  const water=cave?/ferry|river/.test(site):quay||city==='ashport';
  const [road,wall,roof,post,near,far]=streetFinish[city];
  // 岩窟里的摆渡处保留暗河。临水层从窗下看到码头，升到塔顶仍俯瞰同一片港湾。
  const level=bottom-(tree?1.74:water?1.18:.56);
  return {city,wall,roof,post,near,far,level,cave,tree,water,road:cave?'strataRock':road,
    rock:city==='mornhall'?'mornhallCutRock':city==='kalmor'?'kalmorBasaltCol':'strataRock',
    pane:c.dim?far:ctx.timeOfDay==='night'?0xa26741:0x96705e};
}

// 近墙退场后还能看见脚下的巷边与低处树叶。最高点压在本层脚面以下，
// 避开正对门的位置，留出通向远排的横巷。
function vergeDetails(k,e,len,seed,door){
  const {near,far,city,post}=e;
  const n=Math.ceil((len+4)/3.4);
  for(let j=0;j<n;j++){
    const v=stableCode(seed+'@'+j),u=(len+4)*((j+.5)/n-.5);
    if(Math.abs(u-door)<1.95||v%5===1)continue;
    const z=-4.67-v%8*.22;
    k.withTransform({x:u,z,yaw:(v%9-4)*.065},()=>{
      if(e.cave){
        for(let i=-1;i<=1;i++){
          const r=.66+((v>>4)+i)%3*.15;
          k.cylinder(e.rock,i*.68,.058,-Math.abs(i)*.39,r*.68,r,.32+(i+1)*.094,6,i?far:near);
        }
        k.rod(post,[-1.46,.187,.72],[1.21,.103,.82],.092,near);
      }else if(e.tree){
        k.rod('rootBark',[-1.78,.13,.04],[1.61,.58,-.84],.28,far);
        for(let i=-2;i<=2;i++){
          const r=.67+((v+i)%3)*.24;
          k.ball(i%2?'moss':'leaf',i*.68,.24+r*.22,(i%2)*.48,r,.64*r,r*.87,i%2?near:far);
        }
      }else if(e.water){
        k.box('boardwalk',0,.113,0,2.89,.21,1.11,0,0,0,far);
        for(const s of both){
          k.cylinder(post,s*1.26,.267,.38,.109,.149,.62,7,near);
          k.cylinder('ropeHemp',s*1.26,.429,.38,.137,.149,.156,7,near);
        }
        for(let i=0;i<3;i++)k.ring('ropeHemp',.51,.267+i*.067,.02,.33-i*.05,.041,Math.PI/2,0,0,near);
      }else if(city==='kalmor'){
        for(const s of both)k.rod('copperPipe',[-1.46,.17,s*.16],[1.46,.17,s*.16],.128,near);
        for(const s of both)k.box('castIron',s*.99,.159,0,.102,.32,.71,0,0,0,far);
      }else{
        const snow=city==='velk',wall=city==='yoimi'?'yoimiIshigaki':'weatheredStone';
        k.box(wall,0,.116,0,2.33,.232,.76,0,0,0,far);
        for(let i=-2;i<=2;i++){
          const r=.39+((v+i)%3)*.081;
          k.ball(snow?'snow':'leaf',i*.47,.211,i%2*.147,r,.206+i*.035,r*.83,i%2?near:far);
        }
      }
    });
  }
}

// 公共路基跨过四角，深底仅在最低可站层以下。门外踏步和排水带保留在切口前景。
function outsideBed(k,ctx,e,basement){
  const {room}=ctx,plan=room.planV4,[w,d]=plan.size,{level,road,water,tree,cave,near,far,post}=e;
  const deep=Math.min(level,...plan.slabs.map(s=>s.y))-2;
  const apron=water?'wetLine':tree?'moss':road;
  const ground=water?0x365477:tree?0x41565a:far;
  k.box('basalt',0,deep,0,w+76,.21,d+76,0,0,0,far);
  for(const [side,len,x,z,yaw] of wallAxes(plan.size)){
    const horizontal=side==='N'||side==='S';
    const seed=stableCode(plan.owner+'/apron/'+side);
    k.withTransform({x,z,yaw,y:level},()=>{
      // 斜角转镜时也不截断。长边含角、短边正好抵齐，避免两层地面重合。
      k.box(apron,0,-.105,-19,len+(horizontal?76:0),.21,38,0,0,0,ground);
      const verge=tree||water?'boardwalk':cave?'slate':e.city==='velk'?'snowSlush':'retainAshlar';
      const width=horizontal?len+2.64:len;
      k.box(verge,0,.039,-.66,width,.078,1.32,0,0,0,near);
      k.box(post,0,.084,-1.26,width,.096,.117,0,0,0,far);
      // 墙脚连续下探至坡底，地坑和阁层均不会出现向下透空的缝。
      k.box(road,0,-.31,-.03,len,.81,.068,0,0,0,far);
      const entrance=!basement&&plan.door.wall===side;
      const u=(side==='S'||side==='W'?-1:1)*(horizontal?room.door.x:room.door.z);
      vergeDetails(k,e,len,seed,entrance?u:Infinity);
      if(entrance){
        const height=Math.min(.51,-level-.09),pad=-level-height-.09;
        for(let i=0;i<3;i++){
          const h=height*(1-i/3);
          k.box(verge,u,pad+h/2+.08,-.48-i*.315,2.12+.14*i,h,.35,0,0,0,near);
        }
        if(pad>.01){
          const h=pad;
          k.box(post,u,.08+h/2,-.74,2.4,h,1.11,0,0,0,far);
          k.box(verge,u,h+.071,-.77,2.54,.069,1.21,0,0,0,near);
        }
      }
      if(water){
        // 暗水用不透明潮线和短碎反光，避免水面着色器穿过室内地板。
        for(let i=0;i<32;i++){
          const a=stableCode(seed+'/'+i);
          k.box('slate',((a%101)/100-.5)*(len+3),.008+i*.00034,-1.68-((a>>8)&63)*.17,
            .21+(a%9)*.19,.012,.032+(i%4)*.021,0,i%2?.08:-.04,0,i%3?0x50798a:0x71969b);
        }
      }else if(!tree){
        const lane=1.48+(seed%4)*.31;
        for(const s of both){
          const v=lane/2*s+1.47+lane/2;
          k.box(road,0,.011,-v,len,.022,.24,0,0,0,near);
        }
        for(let i=0;i<len/1.8;i++){
          const u=(i+.43)*1.8-len/2;
          k.box(verge,u,.007,-1.57-lane*.48,1.55,.014,lane*.69,0,0,0,i%3?far:near);
        }
      }
      for(let i=0;i<len/2.2;i++){
        const x=-len/2+(i+.4)*2.2;
        const a=stableCode(seed+'#'+i);
        if(tree||water){
          if(entrance&&Math.abs(u-x)<1.42)continue;
          k.cylinder(post,x,.12,-1.23,.095,.124,.45,7,far);
          k.cylinder('ropeHemp',x,.26,-1.23,.116,.116,.069,7,near);
        }else if(a%3!==0){
          const mat=cave?e.rock:e.city==='velk'?'snow':'mossJoint';
          for(const s of both)k.ball(mat,x+s*.23,.012,-(3.84+a%5*.21),.47,.11+a%4*.053,.33,s>0?near:far);
        }
      }
    });
  }
}

// 断崖沿节理退台。洞室还有跨空木栈和承托斜撑，低层与地面街区用不同剖面。
function outsideRock(k,e,w,h,n,back){
  const {rock,near,far,post}=e;
  const tint=back?far:near;
  const seam=h*(.34+n%4*.073);
  k.withTransform({scale:[w*.68,1,back?1.65:1.39],yaw:(n%7-3)*.048},()=>{
    k.cylinder(rock,0,seam*.46,0,.92,1.09,seam*1.12,7,tint);
    k.cylinder(rock,.087,(seam+h)/2,-.096,.68,.91,h-seam+.32,6,tint);
    k.cylinder('slate',0,seam,.028,.93,1,.24,7,far);
    k.cylinder(e.city==='velk'&&!e.cave?'snow':rock,.08,h-.07,-.102,.53,.74,.33,6,near);
  });
  if(back)return;
  const y=Math.min(2.46,seam*.74);
  k.box(post,0,y,1.29,w+.04,.21,.99,0,0,0,tint);
  k.box(post,0,y+.75,1.75,w+.04,.088,.084,0,0,0,near);
  for(const s of both){
    const x=s*w*.32;
    k.box(post,x,y+.31,1.75,.116,1.04,.116,0,0,0,tint);
    k.rod(post,[x,.09,.56],[x,y,1.72],.097,tint);
  }
  if(e.cave&&n%2)k.box('mortar',0,y+1.13,1.36,.24,.42,.29,0,0,0,e.pane);
}

function outsideTree(k,e,w,h,n,back){
  const tint=back?e.far:e.near,lean=(n%7-3)*.22,r=w*.14;
  const a=[lean,h*.55,0],crown=[-lean*.44,h,.13];
  k.rod('rootBark',[0,-.45,0],a,r,tint);
  k.rod('bark',a,crown,r*.69,tint);
  for(const s of both){
    const end=[s*w*.39,h*(s>0?.79:.68),.29*s];
    k.rod('rootBark',a,end,r*.43,tint);
    k.rod('bark',[0,.8,0],[s*w*.31,0,1.15],r*.46,tint);
    for(let j=0;j<3;j++){
      const x=end[0]+s*(j-1)*r,z=end[2]+(j%2)*.59;
      k.ball('leaf',x,end[1]+(n+j)%3*.21,z,1.57*r,.81*r,1.39*r,j===1?e.far:tint);
    }
  }
  k.ball('leaf',crown[0],h,.13,w*.54,h*.18,1.73,tint);
  if(back||n%3===0)return;
  const y=Math.min(3.7,h*.45);
  k.cylinder('boardwalk',lean,y,0,w*.46,w*.45,.24,10,tint);
  for(let j=-2;j<=2;j++){
    const x=lean+Math.sin(j*.63)*w*.42,z=Math.cos(j*.63)*w*.42;
    k.rod('bamboo',[x,y,z],[x,y+.71,z],.056,tint);
    if(j<2)k.rod('ropeHemp',[x,y+.67,z],[lean+Math.sin((j+1)*.63)*w*.42,y+.67,Math.cos((j+1)*.63)*w*.42],.038,e.near);
  }
}

function outsideHouse(k,e,w,h,n,back){
  const {city,roof,post,wall,near,far}=e;
  const tint=back?far:near;
  const snow=city==='velk',paper=city==='yoimi',factory=city==='kalmor',arch=city==='blackwell';
  const depth=back?2.72:3.34,face=depth/2;
  const sill=arch?Math.min(2.8,h*.45):e.water?1.38:0;
  k.box(wall,0,(h+sill)/2,0,w,h-sill,depth,0,0,0,tint);
  if(arch){
    const r=w*.36;
    for(const s of both){
      k.box(wall,s*w*.43,sill/2,0,w*.16,sill,depth,0,0,0,tint);
      for(let j=0;j<6;j++){
        const a=(j+.5)*Math.PI/12;
        k.box('weatheredStone',s*r*Math.cos(a),sill-r+r*Math.sin(a),face-.09,.34,r*.29,.34,
          0,0,s*a,tint);
      }
    }
    k.box('basalt',0,sill/2,-.43,w,sill,.21,0,0,0,far);
  }else if(sill){
    for(const s of both)for(const t of both)k.cylinder(post,s*w*.38,sill*.5,t*face*.82,.135,.16,sill,7,tint);
    k.rod(post,[-w*.38,.12,face*.83],[w*.38,sill,face*.83],.068,tint);
    k.box('boardwalk',0,sill,face,w+.16,.19,.89,0,0,0,tint);
  }
  const rise=factory?.24:paper?.63:snow?2.22:arch?1.92:city==='alden'?1.53:1.14;
  const run=face+(paper?.49:.25),angle=Math.atan2(rise,run);
  // 屋脊、瓦坡、悬山封板，纸灯坂长出二层檐，金穗在屋面上开阁窗。
  for(const s of both){
    k.box(roof,0,h+rise/2,s*run/2,w+.35,.204,Math.hypot(run,rise)+.12,s*angle,0,0,tint);
    k.box(post,0,h-.087,s*run,w+.41,.13,.131,0,0,0,far);
    for(let i=0;i<4;i++){
      const dy=rise*.25;
      k.box(wall,s*(w/2-.06),h+dy*(i+.5),0,.12,dy,depth*(1-i*.25),0,0,0,tint);
    }
  }
  k.box(post,0,h+rise+.085,0,w+.58,.17,.21,0,0,0,tint);
  if(!back){
    for(const s of both)k.box(post,s*w*.46,(h+sill)*.5,face,.128,h-sill,.185,0,0,0,tint);
    k.box(post,0,h-1.87,face,w,.165,.19,0,0,0,far);
    if(city==='alden'&&n%2){
      k.box(wall,.43,h+.33,face-.22,1.17,.86,.86,0,0,0,near);
      k.box(roof,.43,h+.81,face-.21,1.39,.14,1.23,.18,0,0,near);
      k.box(post,.43,h+.39,face+.23,.59,.6,.056,0,0,0,far);
    }
    if(paper){
      k.box(roof,0,h-1.83,face+.43,w+.29,.15,1.31,.31,0,0,near);
      for(let j=0;j<8;j++)k.box(post,(j-3.5)*w*.103,h-2.76,face+.08,.076,1.71,.12,0,0,0,near);
      if(n%3)for(let j=0;j<3;j++)
        k.box('velvet',w*(j-1)*.169,h-2.39,face+.77,w*.158,.66,.07,0,0,0,n%2?0x602f49:0x414462);
    }
  }
  const bays=factory?4:Math.max(2,Math.floor(w/1.45));
  for(let j=0;j<bays;j++){
    const x=((j+.5)/bays-.5)*w*.9,y=h-1.13;
    k.box(post,x,y,face+.032,.84,1.27,.09,0,0,0,far);
    if((n+j)%3===0||paper){
      k.box('mortar',x,y,face+.085,.63,.93,.027,0,0,0,e.pane);
      k.box(post,x,y,face+.114,.057,1.07,.056,0,0,0,far);
    }
  }
  if(factory){
    const top=h+2.5+n%4;
    k.cylinder('brick',w*.27,top/2,0,.38,.58,top,10,tint);
    for(const y of [top-.24,top-.71])k.cylinder(post,w*.27,y,0,.456,.456,.15,10,near);
    k.rod('copperPipe',[-w*.35,.12,face+.25],[-w*.35,h-.52,face+.25],.177,tint);
    k.rod('copperPipe',[-w*.35,h-.52,face+.25],[w*.49,h-.52,face+.25],.177,tint);
  }else if(arch&&back){
    k.cylinder(wall,w*.24,h*.57,0,1.04,1.14,h*1.14,8,near);
    k.cylinder(roof,w*.24,h*1.14+1.53,0,.056,1.33,3.18,8,near);
  }else if(snow||city==='alden'){
    k.box('brick',-w*.32,h+rise-.22,-.57,.48,2.27,.49,0,0,0,tint);
    k.box(snow?roof:post,-w*.32,h+rise+.94,-.57,.67,.23,.64,0,0,0,tint);
  }else if(e.water){
    k.rod(post,[0,0,face+.61],[0,h+2.62,face+.61],.088,tint);
    k.rod(post,[-w*.38,h+.99,face+.61],[w*.38,h+.99,face+.61],.071,tint);
    for(const s of both)k.rod('ropeHemp',[0,h+2.52,face+.61],[s*w*.44,sill,face+.68],.026,tint);
  }
}

function outsideStreet(k,e,len,seed){
  const {city,cave,water,tree}=e;
  for(const back of [true,false]){
    // 把四角分给对角线两侧的街坊。近排留巷，透出后排不等高的屋脊。
    const width=len+(back?18:5.4);
    const count=Math.max(2,Math.round(width/(back?5.44:4.68)));
    const weights=Array.from({length:count},(_,i)=>.83+(stableCode(seed+'/'+i)%33)*.011);
    const pitch=width/weights.reduce((a,b)=>a+b);
    let edge=-width/2;
    const gap=seed%count;
    for(let i=0;i<count;i++){
      const w=pitch*weights[i],x=edge+w/2;
      edge+=w;
      const n=stableCode(seed+'/'+(back?'ridge':'lane')+'/'+i);
      const rock=cave||city==='velk'&&back&&n%3!==0||city==='kalmor'&&!back&&n%3===0;
      const grove=tree&&(!back||city==='sylvane')||!rock&&city==='yoimi'&&!back&&(i===gap||n%4===0);
      if(!back&&!grove&&!cave&&(i===gap||water&&(i+seed)%3===0)){
        if(water){
          for(const s of both){
            k.cylinder('darkWood',x+s*.66,.83,-3.14,.117,.163,1.66,8,e.near);
            k.cylinder('ropeHemp',x+s*.66,1.31,-3.14,.164,.164,.18,8,e.near);
          }
          k.box('boardwalk',x,.81,-3.49,2.18,.24,2.3,0,0,0,e.near);
        }else if(city==='alden'||city==='velk'){
          k.cylinder('bark',x,1.41,-4.92,.11,.28,2.86,7,e.far);
          for(let j=0;j<4;j++)k.cylinder(city==='velk'&&j%2?'snow':'leaf',x,2.13+j*.95,-4.92,
            .05,1.61-j*.22,2.71,8,j%2?e.near:e.far);
        }
        continue;
      }
      const z=back?-11.38-(n%3)*.18:-5.27-(n%7)*.29;
      const h=back?7.8+(n%11)*.53:4.4+(n%9)*.35;
      k.withTransform({x,z,yaw:(n%5-2)*(back?.028:.052)},()=>{
        if(rock)outsideRock(k,e,w,h,n,back);
        else if(grove)outsideTree(k,e,w,h,n,back);
        else outsideHouse(k,e,w-.23,h,n,back);
      });
    }
  }
}

function outsideRoom(k,ctx,p,active,bottom,basement){
  const plan=ctx.room.planV4,e=outsideProfile(ctx,p.craft,active,bottom);
  // 每个方向和路基各自合批，跟随房间一起释放。先清投影位，再交给室内投影合批器。
  function mount(id,draw,wall){
    if(!ctx.motion)return draw(k);
    ctx.motion({id,pivot:[0,0,0],draw,update(root){
      if(root.userData.streetBed)return;
      if(wall)Object.assign(root.userData,{cutKind:'roomWall',wall});
      else Object.assign(root.userData,{streetBed:true,streetTone:e.far});
      root.traverse(node=>{
        node.userData.noPick=true;
        node.raycast=()=>{};
        node.castShadow=node.receiveShadow=false;
      });
    }});
  }
  mount('room-street-bed',kit=>outsideBed(kit,ctx,e,basement));
  for(const [side,len,x,z,yaw] of wallAxes(plan.size)){
    const seed=stableCode(plan.owner+'/outside/'+side);
    mount('room-outside/'+side,kit=>kit.withTransform({x,z,yaw,y:e.level},()=>{
      // 墙根压条接入檐沟，包围盒内沿与近墙接近，防止镜头进了街巷才退场。
      kit.box(e.post,0,.133,-.23,len,.21,.72,0,0,0,e.far);
      outsideStreet(kit,e,len,seed);
    }),side);
  }
}

// 外墙每跨独立，门洞按室内落脚点切出。跨距和实墙节奏由城市、用途、门牌及楼层共同决定。
function wallLantern(k,c,variant){
  const {post,rim,city}=c;
  const r=city==='yoimi'?.21:city==='mornhall'?.17:.14;
  k.box(post,0,0,.089,.24,.72,.164);
  k.rod(rim,[0,-.27,.15],[0,-.27,.43],.043);
  k.rod(rim,[0,-.35,.12],[0,-.24,.4],.022);
  k.cylinder('paper',0,0,.42,r,r*.84,.43,variant%2?6:8,0xffc471);
  for(const sign of both){
    k.cylinder(rim,0,sign*.229,.42,r+.04,r+.03,.061,8);
    k.rod(post,[sign*r,-.23,.42],[sign*r,.23,.42],.019);
  }
  if(city==='sylvane'||city==='yoimi')k.ball(rim,0,-.34,.42,.045,.096,.045);
  else k.cylinder(post,0,.314,.42,.05,r+.041,.12,8);
}
// 灯臂从门楣伸到门内，保持门洞净空。剖掉近墙时，门内的投光仍来自原门楣。
function lintelLight(k,c,h,shade){
  const metal=c.rim;
  for(const side of both){
    const u=side*.34;
    k.rod(metal,[u,h-.16,.12],[u,h-.16,1.19],.036);
    k.rod(metal,[u,h-.32,.1],[u,h-.16,.67],.023);
  }
  if(shade==='hood'){
    k.box('castIron',0,h-.18,1.03,1.08,.098,.48);
    k.box('paper',0,h-.29,1.03,.91,.15,.32,0,0,0,0xffddaa);
    for(const u of [-.45,-.22,.22,.45])k.box('copper',u,h-.28,1.03,.036,.21,.361);
  }else{
    k.box(metal,0,h-.17,1.05,.85,.092,.19);
    k.cylinder(metal,0,h-.24,1.05,.13,.287,.14,8);
    k.cylinder('paper',0,h-.397,1.05,.18,.143,.208,8,0xffc87c);
    k.cylinder('brass',0,h-.514,1.05,.183,.16,.04,8);
    for(const side of both)k.rod(metal,[side*.18,h-.287,1.05],[side*.133,h-.53,1.05],.021);
  }
}
function outerShell(kit,ctx,p,y0,y1,active) {
  const {room}=ctx,plan=room.planV4,c=p.craft;
  const h=y1-y0,basement=y1<=0,windows=[];
  const slab=room.surfaces.find(s=>s.y===y0);
  for(const [wall,len,x,z,yaw] of wallAxes(plan.size)) {
    const entry=wall===plan.door.wall&&y0===0;
    const offset=(wall==='S'||wall==='W'?-1:1)*(wall==='S'||wall==='N'?room.door.x:room.door.z);
    const at=Math.max(-len/2+.66,Math.min(len/2-.66,offset));
    const half=entry?Math.min(1.06,len/2-Math.abs(at)-.04):0;
    const seed=stableCode(plan.owner+'/'+wall+'/'+y0),sconces=[];
    let serviceLamp;
    const shade=entry&&!c.dim&&slab&&h>=2.78&&p.entryShade;
    if(shade){
      const drop=Math.min(3,h)-(shade==='hood'?.31:.39);
      registerRoomLight(ctx,{id:slab.slabId+'.lintel',kind:'door',main:true,slab:slab.slabId,floor:slab.floor,
        position:[x+Math.cos(yaw)*at+Math.sin(yaw)*1.1,drop,z-Math.sin(yaw)*at+Math.cos(yaw)*1.1],
        drop,distance:5.5,color:shade==='hood'?0xffdca6:0xffbd79,intensity:1});
    }
    const draw=k=>k.withTransform({x,z,yaw,y:y0},()=>{
      function span(a,b) {
        const back=wall===({N:'S',S:'N',E:'W',W:'E'})[plan.door.wall];
        const rhythms=c.sacred?['nAn.','A.A','nn.A.']:c.works?['.t.A','tt..','o..t']:['.An.','o..A','A.t.','nn..','A..'];
        const rhythm=p.bays?.[wall]??(y0===0&&c.lodge?c.lodge[back?0:1]:rhythms[seed%rhythms.length]);
        const n=Math.max(1,Math.round((b-a)/c.bay));
        const forms=Array.from({length:n},(_,i)=>rhythm[i%rhythm.length]);
        if(n===1&&back)forms[0]='A';
        if(back&&n>1&&!forms.includes('.'))forms[n-1]='.';
        const widths=forms.map(v=>v==='A'?1.28:v==='n'?.75:v==='t'?1.14:1);
        const unit=(b-a)/widths.reduce((s,t)=>s+t,0);
        let edge=a;
        const blank=forms.findIndex((v,i)=>v==='.'&&widths[i]*unit>1.28);
        if(unit<.02)return;
        for(let i=0;i<n;i++) {
          const dx=unit*widths[i],mid=edge+dx/2,variant=(seed+i)%7;
          edge+=dx;
          const glazed=!basement&&h>2.22&&dx>=1.36&&forms[i]!=='.'&&forms[i];
          // 暖台挡住墙脚，在晾衣架旁的下一格实墙增设检修灯。
          const service=plan.family==='N03'&&back&&!y0&&!c.dim&&blank>=0&&i>blank&&
            forms[i]==='.'&&dx>1.28&&!forms.slice(blank+1,i).includes('.');
          const lamp=!c.pitch&&(i===blank||service)&&h>2.3&&slab&&(back||c.dim||basement||c.city==='mornhall'||c.city==='ashport');
          // 侧窗隔着磨砂玻璃，只有主窗及其洞口参与反照。
          const frosted=glazed&&!c.dim&&p.clearWall&&wall!==p.clearWall;
          const panel=frosted?{...p,craft:{...c,pane:'linen',hue:p.frostColor??0x80949e}}:p;
          k.withTransform({x:mid},()=>wallBayV4(k,panel,dx,h,variant,basement,glazed));
          if(p.sillDetail&&glazed&&!y0&&dx>1.8&&!entry)
            k.withTransform({x:mid},()=>p.sillDetail?.(k,dx,wall));
          if(back&&i===blank&&!y0&&h>2.3&&dx>1.34)
            k.withTransform({x:mid,y:1.28},()=>interiorFinish.activityRail?.(k,p,plan,dx));
          if(lamp){
            const drop=Math.min(h-.51,service?2.09:p.entryShade?2.42:2.08),reach=.63;
            k.withTransform({x:mid,y:drop},()=>wallLantern(k,c,variant));
            const position=[x+Math.cos(yaw)*mid+Math.sin(yaw)*reach,y0+drop,z-Math.sin(yaw)*mid+Math.cos(yaw)*reach];
            sconces.push(position);
            // 供热层离操作位较远，检修灯跟墙体一同剖切，避开近景灯的距离筛选。
            if(service&&ctx.motion)serviceLamp=position;
            else registerRoomLight(ctx,{id:slab.slabId+'.sconce.'+wall+'.'+mid,kind:'room',slab:slab.slabId,floor:slab.floor,
              position,
              drop,distance:c.dim||p.entryShade?5.6:4.9,color:c.dim?0xffca84:0xffd397,intensity:c.dim?1.12:.74});
          }else if(!glazed&&!basement&&c.city==='alden'&&interiorFinish.panel)
            k.withTransform({y:-y0},()=>interiorFinish.panel(k,p,mid,dx,y0,y1,false,variant));
          if(glazed&&!c.dim&&!frosted){
            const drop=Math.min(h-.57,c.sill+.15+Math.min(1.27,(h-c.sill-.6)*.56));
            windows.push({wall,drop,x:x+Math.cos(yaw)*mid+Math.sin(yaw)*.91,z:z-Math.sin(yaw)*mid+Math.cos(yaw)*.91});
          }
        }
      }
      if(!entry)return span(-len/2,len/2);
      span(-len/2,at-half);span(at+half,len/2);
      k.withTransform({x:at},()=>{
        const upper=Math.min(3,h);
        if(h>upper)k.box(p.wall==='washiPanel'?'plasterLime':p.wall,0,(h+upper)/2,-.145,2*half,h-upper,.29);
        thresholdV4(k,c,half,upper);
        if(shade)lintelLight(k,c,upper,shade);
        p.gateDetail?.(k,half,upper);
      });
    });
    if(entry){
      // 门槛与下方基石留在静态地面组，近墙隐去后仍然接住入口，但不占门内净宽。
      kit.withTransform({x,z,yaw},()=>{
        const span=2*half;
        kit.box(c.city==='yoimi'?'cedarWood':'stairNosing',at,-.079,-.188,span,.15,.378);
        kit.box(c.rim,at,.004,-.044,span,.009,.061);
        kit.box(c.base,at,-.405,-.133,span,.502,.26,0,0,0,0xaca19b);
        kit.box('basalt',at,-1.332,-.101,span,1.352,.22,0,0,0,0x595363);
      });
    }
    if(ctx.motion)ctx.motion({id:plan.id+'.wall.'+wall+'.'+y0,pivot:[0,0,0],draw,update(group){
      group.userData.cutKind='roomWall';
      group.userData.wall=wall;
      if(sconces.length)p.mountLamps?.(group,sconces);
      if(serviceLamp&&!group.getObjectByName('service-lamp')){
        const bulb=new T.PointLight(0xffc17a,4.2,5.4,1.45);
        bulb.name='service-lamp';
        bulb.position.fromArray(serviceLamp);
        group.add(bulb);
      }
    }});
    else draw(kit);
  }
  if(!basement&&slab&&y0<=Math.max(0,active.y))sillLight(ctx,p,slab,windows);
}

function detailWall(k,ctx,p,wall,surface) {
  const {room}=ctx,along=wall.axis==='x',yaw=along?0:-Math.PI/2;
  const opening=room.planV4.openings[room.partitions.indexOf(wall)];
  const family=({screen:'shoji',curtain:'curtain',arch:'colonnade'})[opening?.kind]??
    (p.style==='stone'?'grille':p.style==='shoji'?'screenFold':'halfWall');
  const id='interior.partition.'+family+'.w2';
  for(const [index,s] of room.solids.filter(a=>a.source===wall.id).entries()) {
    const span=(along?s.halfX:s.halfZ)*2,n=Math.max(1,Math.round(span/2.5));
    const draw=kit=>kit.withTransform({...s,yaw},()=>{
      for(let i=0;i<n;i++)kit.withTransform({x:span*((i+.5)/n-.5)},()=>{
        const asset=span/n>2.85?id.replace('w2','w4'):id;
        const height=family==='halfWall'?1.25:2.2;
        const remap={...p.remap};
        if(!s.y&&room.planV4.family==='N08'){
          // 浴区只有一扇透光，其余用染布。
          if(index!==0||i!==Math.floor(n/2))remap.paper=remap.washiPanel='linen';
        }
        if(!s.y&&p.wardCurtains)remap.velvet=(index+i)%2?'canvas':'linen';
        if(!modelFit(kit,asset,span/n,height,.14,{remap})){
          kit.box(family==='curtain'?'velvet':p.wall,0,height/2,0,span/n,height,.14,0,0,0,
            family==='curtain'?p.runner:0xffffff);
          for(const y of [.1,height-.1])kit.box(p.trim,0,y,0,span/n,.13,.168);
        }
      });
    });
    roomPartition(k,ctx,room.id+'.'+wall.id+'.'+index,surface,draw);
  }
  const frame=kit=>kit.withTransform({...opening.at,yaw},()=>{
    const w=opening.width;
    for(const s of both)kit.box(p.trim,s*(w/2+.014),1.126,0,.088,2.252,.195);
    kit.box(p.trim,0,2.292,0,w+.22,.146,.2);
    // 乐舍从外门到内厅的第二道门，侧灯留在门柱外，不占用通行宽度。
    if(!surface.y&&room.planV4.family==='N06'&&!p.craft.dim){
      const x=w/2+.159;
      kit.rod(p.metal,[w/2,2.245,0],[x,2.245,0],.032);
      for(const y of [1.852,2.22])kit.cylinder(p.metal,x,y,0,.142,.142,.052,8);
      kit.cylinder('light',x,2.04,0,.122,.122,.326,8);
      registerRoomLight(ctx,{id:wall.id+'.usher',kind:'room',main:true,slab:surface.slabId,
        floor:surface.floor,position:[opening.at.x+x*Math.cos(yaw),2.04,opening.at.z-x*Math.sin(yaw)],
        drop:2.04,distance:5.6,color:0xffc475,intensity:1.88});
    }
  });
  // 门楣和立柱同时让视，门底压条仍贴在地板上。
  roomPartition(k,ctx,room.id+'.'+wall.id+'.frame',surface,frame);
  k.withTransform({...opening.at,yaw},()=>k.box(p.metal,0,.008,0,opening.width,.016,.085));
}

// 石窗公寓的床、折毯和床头柜都在原卧具实体内。转身时只让开高背板。
function windowBed(k,ctx,c,s,w,d){
  const place=(q,draw)=>q.withTransform({...c.at,yaw:c.yaw},draw);
  const x=-.167*w;
  place(k,()=>{
    k.contact(0,0,0,w,d);
    k.box('darkWood',x,.145,0,w*.61,.29,d*.919);
    k.box('cedarWood',x,.31,0,w*.65,.08,d*.95);
    k.box('linen',x,.417,0,w*.628,.134,d*.919);
    k.ball('linen',x,.532,-d*.333,w*.235,.091,.205,0xffe8bd);
    k.box('felt',x,.527,d*.116,w*.634,.087,d*.688,0,0,0,0x377276);
    k.box('velvet',x,.608,d*.311,w*.618,.075,d*.199,0,0,0,0x923731);
    for(const i of both){
      k.box('linen',x,.649,d*.311+i*.153,w*.616,.009,.028,0,0,0,0xd7ac68);
      k.box('linen',x+i*w*.265,.575,d*.116,.027,.01,d*.684,0,0,0,0xffdfac);
    }
    const u=w*.327,v=-d*.244;
    k.box('darkWood',u,.23,v,w*.26,.46,.76);
    k.box('cedarWood',u,.493,v,w*.291,.066,.79);
    k.cylinder('glazedTile',u+.117,.622,v-.143,.107,.08,.192,10,0x7bb3a4);
    k.ring('brass',u+.225,.631,v-.143,.059,.015);
    for(const i of both){
      k.box('velvet',u-.058,.544,v+.145+i*.085,.398,.036,.17,0,0,0,0x7a312e);
      k.box('paper',u-.058,.58,v+.145+i*.085,.379,.036,.162);
      for(let j=-1;j<=1;j++)k.box('darkWood',u-.058+j*.069,.6,v+.145+i*.085,.009,.005,.12);
    }
  });
  roomPartition(k,ctx,c.id+'.bedhead',s,q=>place(q,()=>{
    const z=-d*.478;
    q.box('darkWood',x,.544,z,w*.66,.91,.08);
    for(let i=-3;i<=3;i++)q.box('cedarWood',x+i*w*.09,.765,z+.047,w*.08,.38,.033);
    q.box('brass',x,1,z,w*.667,.032,.119);
  }));
}

// 操作面与高件分别绘制。尺寸取经过朝向收边的实体，+Z 始终面向服务格。
// 首件是 plan 的主工位。其余小件、支线工位仍由各城自行装配。
function sideHall(k,ctx,p,c,s,w,d){
  const plan=ctx.room.planV4;
  if(plan.owner==='mornhall.p.window_flat'&&c.kind==='sleep'){
    windowBed(k,ctx,c,s,w,d);
    return true;
  }
  if(c.at.y)return false;
  const key=plan.family==='N03'?'N03':plan.owner.split('.').at(-1);
  const primary=plan.clusters[0]===c;
  const place=(q,draw)=>q.withTransform({...c.at,yaw:c.yaw},()=>draw(q));
  const high=(suffix,draw)=>{
    const id=c.id+'.'+suffix;
    roomPartition(k,ctx,id,s,q=>place(q,kit=>draw(kit,id)),{lightId:id});
  };
  const lamp=(x,z,h,power,tint=0xffce8c)=>high('workLight',(q,id)=>
    taskLamp(q,ctx,{...c,id},x*w,z*d,h,tint,power));
  if(!primary){
    if(key==='glassworks_great'&&c.kind==='work'&&c.at.z===0)lamp(.38,-.29,2.17,2.38,0xffbd82);
    if(key==='rail_station'&&c.kind==='storage'&&c.at.x<0)lamp(-.38,-.21,2.28,2.22);
    if(key==='cable_station'&&c.asset.endsWith('.shelfRow'))lamp(-.39,-.28,1.94,2.1);
    if(key==='stonewindow_inn'&&c.kind==='dining'&&c.at.z>0)lamp(.41,-.3,1.85,1.98);
    if(key==='N03'&&c.kind==='storage'&&d>.72)lamp(.37,.05,2.03,2.32);
    return false;
  }
  // 已有大型机械和车体保留原来的动画及让视。独立臂灯照向工人一侧。
  if(key==='glassworks_great'){lamp(-.41,.18,2.31,2.64,0xffbc6b);return false;}
  if(key==='rail_station'){lamp(.435,.16,2.39,2.28,0xffd298);return false;}
  if(key==='cable_station'){lamp(-.426,.39,2.12,2.38,0xffddae);return false;}
  if(key==='winch_lift'){lamp(.456,.27,1.87,1.72);return false;}
  if(key==='tram_line'){lamp(.44,.28,1.78,1.4);return false;}
  // 同一聚落房型可能缩成窄工位。只在能容下炉膛和两套餐具的格子装长桌。
  if(key==='N03'&&(c.kind!=='hearth'||w<1.74||d<1.28))return false;
  if(!['N03','bridge_rowhouse','window_flat','clocktower','manor_council','anchor_tavern',
    'hammock_loft','branchrest_inn','canopy_cabin','gorge_coach_inn','stonewindow_inn',
    'ryokan_moon','root_darkrooms'].includes(key))return false;

  const ring=(m,x,y,z,r,t)=>k.ring(m,x,y,z,r,t,Math.PI/2);
  function table(x,z,a,b,h,top='cedarWood'){
    for(const i of both){
      k.box('darkWood',x+i*a*.385,(h-.095)/2,z,.124,h-.095,b*.88);
      k.box('bronze',x+i*a*.385,.084,z,.145,.063,b*.905);
    }
    k.box('darkWood',x,h*.37,z,a*.8,.11,.093);
    for(let i=-1;i<=1;i++)k.box(top,x,h-.05,z+i*b/3,a,.1,b*.326);
  }
  function bowl(x,y,z,r,food){
    k.cylinder('glazedTile',x,y+.065,z,r,r*.53,.13,12);
    ring('brass',x,y+.127,z,r,.012);
    k.cylinder('wood',x,y+.128,z,r*.88,r*.88,.012,12,food);
  }
  function pages(x,y,z,a,b,tilt){
    k.withTransform({x,y,z,yaw:tilt},()=>{
      k.box('velvet',0,.025,0,a,.05,b,0,0,0,0x823f31);
      for(const i of both){
        k.box('paper',i*a*.236,.067,0,a*.451,.043,b*.905);
        for(let j=-2;j<=2;j++)k.box('darkWood',i*a*.236,.09,j*b*.136,a*(j===2?.19:.323),.005,.012);
      }
    });
  }
  function bundle(x,y,z,a,b,h,shade){
    k.box('felt',x,y+h/2,z,a,h,b,0,0,0,shade);
    for(const sign of both)k.box('ropeHemp',x+sign*a*.29,y+h/2,z,.039,h+.019,b+.024);
    k.box('linen',x+a*.22,y+h+.018,z+.04,.128,.022,.171,0,.15);
  }
  place(k,()=>{
    k.contact(0,0,0,w,d);
    switch(key){
      case 'N03': {
        // 两头留碗，汤锅陷进炉膛。炉边的铜箍、炭条和手柄在剖面也完整。
        table(0,0,w*.975,d*.75,.51);
        k.box('basalt',0,.33,0,w*.39,.66,d*.72);
        k.cylinder('castIron',0,.676,0,.417,.44,.078,16);
        ring(p.craft.dim?'soot':'cinder',0,.718,0,.329,.037);
        if(!p.craft.dim)registerRoomLight(ctx,{id:c.id+'.embers',kind:'bounce',slab:s.slabId,floor:s.floor,
          position:[c.at.x,.946,c.at.z],drop:.946,distance:3.84,decay:0,color:0xffb363,intensity:.75});
        k.cylinder('copper',0,.776,0,.298,.231,.156,16);
        k.cylinder('wood',0,.856,0,.263,.26,.013,16,0xd57731);
        for(const i of both){
          k.ring('brass',i*.312,.802,0,.078,.021);
          for(const j of both)bowl(i*w*.34,.514,j*d*.16,.147,(p.craft.code+i+j)%3?0xab5722:0x7f8c44);
          k.box('wood',i*w*.331,.23,d*.427,w*.28,.46,d*.134);
        }
        break;
      }
      case 'window_flat': {
        // 两人饭桌，一端给还没补好的矿工外套让出位置。
        k.box('felt',0,.017,0,w*1.26,.025,d*1.14,0,0,0,0x823c35);
        for(const i of both){
          k.box('linen',i*w*.559,.035,0,.044,.013,d*1.102,0,0,0,0xbba16f);
          for(let j=-5;j<=5;j++)k.box('linen',i*w*.596,.035,j*.218,.063,.014,.079,0,.76,0,0xbf924f);
        }
        table(-w*.095,0,w*.75,d*.76,.58,'wood');
        for(const i of both){
          k.cylinder('wood',w*.373,.195,i*d*.235,.236,.19,.39,10);
          bowl(w*.104,.585,i*d*.18,.179,0xc57a39);
          k.rod('brass',[-.051,.609,i*d*.195],[.013,.609,i*d*.112],.022);
        }
        k.box('felt',-w*.29,.598,0,w*.305,.034,d*.61,0,.045,0,0x336672);
        ring('cedarWood',-w*.27,.641,.133,.199,.024);
        for(let i=-2;i<=2;i++)k.rod('linen',[-w*.323+i*.032,.635,.068],[-w*.287+i*.032,.635,.189],.007);
        for(let i=0;i<3;i++)k.cylinder(i===2?'brass':'velvet',-w*.385+i*.15,.702,-.32,.058,.06,.175,9);
        break;
      }
      case 'bridge_rowhouse': {
        // 联排的铁盘面包炉，石砧上是待揉的面团。
        k.box('blackwellShale',-.25*w,.305,0,w*.423,.61,d*.8);
        k.box('castIron',-.25*w,.633,0,w*.45,.087,d*.84);
        table(.238*w,-.063*d,w*.47,d*.68,.56);
        for(let i=0;i<3;i++){
          k.ball('wood',-.25*w,.733,(i-1)*.328,.359,.119,.137,0xe4a054);
          k.ball('linen',w*.218,.612,(i-1)*.207,.141,.076,.102);
        }
        k.rod('wood',[.08*w,.621,.31*d],[.413*w,.621,.31*d],.057);
        break;
      }
      case 'clocktower': {
        // 拆下的钟面、擒纵轮和并排铜锤。
        table(0,0,w,d,.586,'darkWood');
        const x=-w*.258;
        k.cylinder('linen',x,.624,0,.39,.39,.068,24);
        ring('brass',x,.669,0,.391,.027);
        for(let i=0;i<12;i++){
          const a=i*Math.PI/6;
          k.box('castIron',x+.312*Math.sin(a),.669,.312*Math.cos(a),.035,.014,.095,0,a);
        }
        for(const t of [.63,3.91])k.rod('castIron',[x,.694,0],[x+.285*Math.sin(t),.694,.285*Math.cos(t)],.022);
        ring('brass',.213,.643,0,.272,.048);
        for(let i=0;i<18;i++){
          const a=i*Math.PI/9;
          k.box('bronze',.213+.325*Math.sin(a),.65,.325*Math.cos(a),.045,.057,.105,0,a);
        }
        for(const sign of both){
          k.rod('wood',[w*.26,.63,.15*sign],[w*.391,.63,.15*sign],.037);
          k.cylinder('brass',w*.399,.68,.15*sign,.097,.137,.182,10);
        }
        break;
      }
      case 'manor_council': {
        // 联署投票台，只有中间一只票匣，旁边是两色待点的票筹。
        table(0,0,w,d*.84,.553,'parquet');
        k.box('velvet',0,.568,0,w*.53,.023,d*.84,0,0,0,0x365048);
        k.box('darkWood',0,.701,0,.69,.24,.54);
        k.box('brass',0,.834,0,.72,.045,.58);
        k.box('soot',0,.86,0,.41,.01,.055);
        pages(-w*.308,.556,0,.811,.626,-.17);
        for(const i of both){
          const x=.92,z=.224*i;
          k.box('bronze',x,.587,z,.684,.067,.358);
          for(let j=0;j<5;j++)k.cylinder(i<0?'linen':'lacquerRed',x+(j-2)*.117,.651,z,.055,.055,.068,8);
        }
        break;
      }
      case 'anchor_tavern': {
        // 从旧船拆下的弧肋板做成吧台，桶口、量杯和杯圈沿两边错开。
        for(let i=-4;i<=4;i++){
          const x=i*w*.108,z=(i*i*.015-.06)*d;
          k.box('ashportFloorDeck',x,.301,z,w*.107,.602,d*.467);
          k.box('cedarWood',x,.637,z,w*.109,.08,d*.51);
          k.box('brass',x,.477,z+d*.236,w*.107,.043,.024);
          if(i%2===0){
            ring('ropeHemp',x,.694,z,.131,.018);
            k.cylinder('bronze',x,.763,z,.089,.094,.174,10);
            k.ring('brass',x+.087,.762,z,.051,.013);
          }
        }
        for(const i of both){
          k.cylinder('wood',i*w*.297,.26,-d*.35,.243,.225,.52,12);
          ring('castIron',i*w*.297,.41,-d*.35,.248,.026);
        }
        break;
      }
      case 'hammock_loft': {
        // 绳床领用处。帆布卷两端扎绳，旁边按长度分好绳圈。
        table(0,0,w,d*.83,.44,'bamboo');
        for(let i=-1;i<=1;i++){
          k.rod(i===1?'felt':'canvas',[-w*.452,.59,i*.307],[-w*.173,.59,i*.307],.149);
          for(const x of [-.39,-.23])k.ring('ropeHemp',x*w,.59,i*.307,.152,.021,0,Math.PI/2);
        }
        for(let i=0;i<4;i++)ring('ropeHemp',w*.304,.48+i*.068,0,.313-i*.012,.036);
        break;
      }
      case 'branchrest_inn': {
        // 保留树心，左右两端是树液试饮与交钥匙的不同操作面。
        for(const sign of both){
          const x=w*.313*sign;
          k.cylinder('sylvaneCarvedCedar',x,.264,0,.59,.512,.528,10);
          k.cylinder('splitLog',x,.579,0,.692,.712,.109,12);
          ring('brass',x,.631,0,.673,.022);
          if(sign<0)pages(x,.635,0,.874,.629,.22);
          else for(let i=0;i<5;i++)bowl(x+.38*Math.sin(i*1.257),.635,.38*Math.cos(i*1.257),.121,0x99701d);
        }
        k.cylinder('wood',0,.249,0,.493,.574,.498,10);
        ring('bamboo',0,.51,0,.47,.054);
        break;
      }
      case 'canopy_cabin': {
        // 小屋低榻上的编网活。交织的两色经纬与半卷网布。
        table(0,0,w*.92,d*.84,.298,'bamboo');
        k.box('felt',0,.341,0,w*.88,.085,d*.8,0,0,0,0x285f59);
        for(const i of both){
          k.rod('cedarWood',[i*.62,.456,-d*.33],[i*.62,.456,d*.33],.065);
          for(let j=-3;j<4;j++)k.rod(i===1?'ropeHemp':'linen',[j*.147+i*.192,.447,-d*.32],[j*.147-i*.192,.447,d*.32],.018);
        }
        k.rod('canvas',[-w*.374,.537,-d*.301],[w*.373,.537,-d*.301],.159);
        k.rod('brass',[.32,.481,-.27],[.19,.48,.12],.047);
        break;
      }
      case 'gorge_coach_inn': {
        // 驿站打包秤。铜包边秤盘、邮袋、散包和称量单。
        k.box('blackwellShale',0,.095,0,w,.19,d*.88);
        k.cylinder('castIron',-w*.193,.282,0,.368,.504,.184,12);
        k.cylinder('brass',-w*.193,.404,0,.569,.538,.067,12);
        bundle(-w*.193,.438,0,.739,.61,.31,0x704433);
        bundle(w*.29,.19,-.173,.881,.653,.477,0x2e575d);
        pages(w*.29,.193,.368,.617,.316,.021);
        break;
      }
      case 'stonewindow_inn': {
        // 井下旅馆的寄存台。交还的钥匙、签名册和两件包裹在同一工作面。
        k.box('mornhallCutRock',0,.28,-d*.083,w*.94,.56,d*.763);
        k.box('wood',0,.602,-d*.083,w*.953,.086,d*.747);
        k.box('velvet',0,.657,-d*.061,w*.886,.024,d*.572,0,0,0,0x7a3430);
        pages(-.452,.67,.142,.868,.734,-.09);
        for(const i of both){
          bundle(i*w*.233,0,d*.385,w*.394,.434,.477,i===1?0x38504a:0x835135);
          const x=.486+i*.18;
          ring('brass',x,.692,.242,.093,.018);
          k.box('brass',x,.69,.016,.043,.039,.294);
          k.box('brass',x+.041,.69,-.106,.12,.043,.051);
        }
        break;
      }
      case 'ryokan_moon': {
        const r=Math.min(w,d)*.46;
        k.cylinder('cedarWood',0,.22,0,r,r*.91,.44,24);
        for(const h of [.134,.361])ring('bronze',0,h,0,r*(.91+h*.21),.025);
        k.cylinder('water',0,.449,0,r*.927,r*.92,.016,32,0x69b7ba);
        ring('lacquerRed',0,.461,0,r*.968,.058);
        for(let i=0;i<3;i++)ring('glass',-.29,.462,-.151,.183+i*.105,.01);
        k.box('bamboo',r*.53,.536,0,.456,.06,r*1.78);
        for(let i=0;i<3;i++)k.box('linen',r*.53,.613+i*.089,.39,.41,.093,.52,0,.07*i);
        k.cylinder('wood',r*.53,.692,-.294,.189,.163,.25,14);
        ring('brass',r*.53,.758,-.294,.189,.016);
        // 前台递给客人的木牌，横搁在入浴一侧的池沿。
        k.box('lacquerRed',0,.553,r*.795,r*1.338,.076,.321);
        for(let i=-2;i<=1;i++){
          const x=i*.197;
          k.box('bamboo',x,.609,r*.788,.147,.041,.228,0,i*.039);
          k.cylinder('lacquerRed',x,.632,r*.825,.029,.029,.012,8);
        }
        break;
      }
      case 'root_darkrooms': {
        // 坐式浸片台后收，留下靠过道的脚位。夹灯与遮光架都落在后板上。
        const z=-d*.105,h=.307;
        table(0,z,w,d*.79,h,'darkWood');
        for(let i=-1;i<=1;i++){
          k.box('brass',i*w*.291,h+.031,z+.039,w*.252,.062,d*.53);
          k.box('glass',i*w*.291,h+.069,z+.039,w*.227,.019,d*.479,0,0,0,0x45746a);
          k.box('linen',i*w*.291,h+.085,z+.039,w*.157,.014,d*.36,0,i*.14);
        }
        break;
      }
    }
  });
  if(['root_darkrooms','branchrest_inn','hammock_loft'].includes(key)){
    high('canopy',q=>p.clusterDetail?.(q,c,w,d,p));
  }else if(key==='stonewindow_inn'){
    high('keys',q=>{
      const z=-d*.337;
      for(const i of both)q.box('bronze',i*w*.344,1.192,z,.113,1.146,.158);
      q.box('darkWood',0,1.451,z,w*.776,.762,.1);
      q.box('brass',0,1.862,z,w*.817,.082,.204);
      for(let i=-2;i<=2;i++){
        const x=i*w*.137;
        q.rod('brass',[x,1.66,z],[x,1.66,z+.196],.018);
        if(i!==1){
          q.ring('brass',x,1.585,z+.14,.079,.019);
          q.box('brass',x,1.403,z+.14,.04,.227,.04);
          q.box('brass',x+.042,1.296,z+.14,.125,.056,.05);
        }
      }
    });
  }else if(key==='bridge_rowhouse'||key==='N03'){
    high('hood',q=>{
      const x=key==='N03'?0:-w*.25;
      for(const i of both)q.rod('castIron',[x+i*.443,.58,-d*.32],[x+i*.443,1.68,-d*.32],.041);
      q.box('castIron',x,1.654,-d*.071,1.19,.15,d*.643);
      q.cylinder('copper',x,1.937,-d*.071,.224,.56,.433,8);
      q.cylinder('castIron',x,2.242,-d*.071,.196,.196,.207,8);
    });
  }
  if(key!=='root_darkrooms')lamp(key==='bridge_rowhouse'?.423:-.419,-.318,1.78,
    ['N03','clocktower','stonewindow_inn'].includes(key)?2.57:1.58);
  return true;
}

function placeCluster(k,ctx,p,c,s,active) {
  const [a,,b]=c.solid,side=Math.abs(Math.sin(c.yaw))>.5;
  const span=side?b.z-a.z:b.x-a.x,deep=side?b.x-a.x:b.z-a.z;
  const co=Math.abs(Math.cos(c.yaw)),si=Math.abs(Math.sin(c.yaw));
  const u=Math.max(co,si),v=Math.min(co,si);
  const shrink=.987*Math.min(span/(span*u+deep*v),deep/(deep*u+span*v));
  const w=span*shrink,d=deep*shrink;
  if(sideHall(k,ctx,p,c,s,w,d))return;
  const spec=k.hasModel?.(c.asset)&&modelSpec(c.asset);
  if(c.feature&&p.clusterBase)
    k.withTransform({...c.at,yaw:c.yaw},()=>p.clusterBase(k,c,w,d));
  // 柜身、坐面和卧放木料常驻承重层。高过胸口的附件交给下方独立让视组。
  if(p.lowFixture)k.withTransform({...c.at,yaw:c.yaw},()=>p.lowFixture(k,c,w,d));
  const draw=kit=>clusterV4(kit,ctx,p,c,w,d,spec);
  // 胸点在脚上方 .90m。跨半层时也要计入高台、下沉池与附加背板的高差。
  // 城市专属设备和工作面可能带高架、树冠或车篷，不能只看底座尺寸。
  const custom=c.feature||c.asset.includes('.ringTrunk.')||c.workface&&p.clusterDetail;
  const modelH=spec?.dimensions?.[1]??2.18;
  const high=Math.min(2.18,modelH);
  const top=(spec?.tabletop?.[1]??0)*high/modelH;
  const dressed=(c.decor??[]).reduce((height,id)=>Math.max(height,top+(modelSpec(id)?.dimensions?.[1]??0)),high);
  const height=interiorFinish.fittingHeight?.(c,w,d,p,dressed)??dressed;
  const tall=custom||s.y+height>=active.y+.9;
  if(tall)roomPartition(k,ctx,c.id+'.cluster',s,draw,{lightId:c.id});
  else draw(k);
}

function clusterV4(k,ctx,p,c,w,d,spec) {
  const fire=/hearthHood|cauldronLine|bakeOven|anvilForge|glassBench/.test(c.asset);
  const slab=ctx.room.planV4.slabs.find(s=>s.kind!=='landing'&&s.y===c.at.y);
  k.withTransform({...c.at,yaw:c.yaw},()=>{
    // 专属摆件和主件共用局部坐标与显隐，含 feature 和窄位替换件。
    p.clusterDetail?.(k,c,w,d,p);
    if(p.feature?.(k,c,w,d,p)===true||c.feature&&interiorFinish.feature?.(k,c,w,d,p)===true||
      interiorFinish.smallFitting?.(k,c,w,d,p)){
      k.contact(0,0,0,w*1.04,d*1.04);
      return;
    }
    const h=spec?.dimensions?.[1]??1,high=Math.min(2.18,h);
    const info={id:c.id,kind:fire?'furnace':'candle',color:fire?0xff995a:0xffd49d,intensity:fire?.87:.54,
      distance:fire?4.3:3.2,pulse:fire?.073:.025,frequency:1.4};
    if((fire||/altar|candleRack/.test(c.asset))&&!lampSockets(spec)){
      const {x,y,z}=c.at,drop=fire?.87:1.46;
      registerRoomLight(ctx,{...info,position:[x,y+drop,z],slab:slab.id,floor:slab.floor,drop});
    }
    const remap={...p.remap,...(p.craft.pitch?{light:'soot',cinder:'basalt'}:{})};
    if(c.kind==='dining'||c.kind==='sleep'){
      const city=p.craft.city;
      remap.cedarWood??=city==='sylvane'?'sylvaneCarvedCedar':city==='yoimi'?'lacquerRed':
        city==='ashport'||city==='blackwell'?'darkWood':'cedarWood';
      remap.brocade??=city==='ashport'?'canvas':city==='velk'?'felt':'brocade';
    }
    // 背板占用原包围盒的一小段，连同台面挂点在余下深度内重新居中。
    const back=spec&&interiorFinish.fittingBack?.(k,c,w,d,p)||0;
    k.withTransform({z:back/2},()=>{
      const fit=spec&&modelFit(k,c.asset,w,high,d-back,{remap,...groupedLight(ctx,spec,slab,0,high/h,info)});
      if(fit) {
        const {sx,sy,sz,cx,cz}=fit;
        if(fit.spec.tabletop) {
          const [x,y,z]=fit.spec.tabletop;
          const scale=Math.min(1,sx,sz);
          for(const id of c.decor??[])if(k.hasModel(id)){
            const light=groupedLight(ctx,modelSpec(id),slab,y*sy,scale,{...info,id:c.id+'.table',intensity:.36});
            k.addModel(id,{x:(x-cx)*sx,y:y*sy,z:(z-cz)*sz,scale,remap,...light});
          }
        }
      }else if(!interiorFinish.cluster?.(k,c,w,d,p)) {
        if(c.kind==='bath') {
          k.box('basalt',0,.19,0,w,.38,d);
          k.box('water',0,.386,0,w*.86,.018,d*.86);
        }else if(c.kind==='sleep'){
          k.box(p.trim,0,.21,0,w,.42,d);
          k.box('velvet',0,.52,0,w*.94,.2,d*.94,0,0,0,p.runner);
          k.box('paper',0,.67,-d*.31,w*.72,.1,d*.23);
        }else casework(k,w,d,p);
      }
    });
    k.contact(0,0,0,w*1.07,d*1.08);
  });
}

// 以切孔后的矩形并集确定外露断面，夹层挑檐和坑沿只在真实边界处收口。
function deckEdges(k,ctx,p,s,pieces,kind) {
  const {room}=ctx,[w,d]=room.planV4.size;
  const runs=room.stairs.filter(a=>a.from===s.floor||a.to===s.floor).flatMap(a=>{
    // 螺旋梯只有顶端一段是出入口，余下三边须沿井口连续收栏。
    if(a.to!==s.floor||!a.path.some((q,i)=>i&&q.x!==a.path[i-1].x&&q.z!==a.path[i-1].z))return a.runs;
    const {x,z}=a.path.at(-1),r=a.width/2+.14;
    return [{x0:x-r,x1:x+r,z0:z-r,z1:z+r}];
  });
  for(const b of pieces)for(const side of both)for(const row of [true,false]){
    const axis=row?'x':'z',normal=row?'z':'x';
    const at=b[normal+(side>0?'1':'0')],edge=at+side*.002;
    const outside=Math.abs(at)>=(row?d:w)/2-.001;
    const wall=row?(side>0?'S':'N'):(side>0?'E':'W');
    const doorway=outside&&s.floor===0&&room.planV4.door.wall===wall;
    const landing=room.surfaces.filter(a=>a.floor===s.floor&&a!==s);
    const join=pieces.concat(landing).filter(q=>q[normal+'0']<=edge&&edge<=q[normal+'1'])
      .map(q=>[q[axis+'0'],q[axis+'1']]);
    const entry=runs.filter(q=>q[normal+'0']-.05<=edge&&edge<=q[normal+'1']+.05)
      .map(q=>[q[axis+'0']-.13,q[axis+'1']+.13]);
    if(doorway){
      const center=room.door[axis],half=Math.min(1.06,(row?w:d)/2-Math.abs(center)-.04);
      entry.push([center-half,center+half]);
    }
    gaps(b[axis+'0'],b[axis+'1'],[...join,...entry],(lo,hi)=>{
      if(hi-lo<.06)return;
      const mid=(lo+hi)/2,x=row?mid:at,z=row?at:mid,span=hi-lo;
      k.withTransform({x,y:s.y,z,yaw:row?0:Math.PI/2},()=>{
        if(outside){
          // 永留在楼板组中的切面，不随前墙剖离。负层和地面落到暗基座，悬挑层只收楼板厚度。
          const {base,post,rim}=p.craft;
          k.box(post,0,-.097,0,span,.194,.155);
          k.box(rim,0,-.037,0,span,.031,.188);
          k.box(base,0,.066,0,span,.134,.094);
          if(kind==='mezzanine')return;
          const height=Math.max(.25,s.y)+.51;
          k.box(base,0,-.194-height/2,0,span,height,.129,0,0,0,0x928890);
          k.box(post,0,-.234,0,span,.102,.182,0,0,0,0xbdafa8);
          k.box('basalt',0,-.194-height-.68,0,span,1.36,.154,0,0,0,0x595363);
          return;
        }
        k.box(p.trim,0,-.078,0,span,.15,.091);
        k.box(p.metal,0,-.027,0,span,.025,.111);
        if(kind==='pit'){
          // 连续下沉池之间只补相邻两面之差。上池不再沿共边竖一面通到首层的墙。
          const pits=room.surfaces.filter(q=>q.y<0&&q.floor!==s.floor&&
            q[normal+'0']<=edge&&edge<=q[normal+'1']&&q[axis+'0']<hi&&q[axis+'1']>lo);
          const ends=[lo,hi,...pits.flatMap(q=>[q[axis+'0'],q[axis+'1']]).filter(t=>t>lo&&t<hi)]
            .sort((a,b)=>a-b);
          for(let i=1;i<ends.length;i++){
            const a=ends[i-1],b=ends[i],u=(a+b)/2;
            const next=pits.find(q=>q[axis+'0']<u&&u<q[axis+'1']);
            const rise=(next?.y??0)-s.y;
            if(rise>.001&&b-a>.001)k.box('weatheredStone',(row?1:-1)*(u-mid),rise/2,0,b-a,rise,.11);
          }
        }
        if(kind==='stage')k.box(p.trim,0,-s.y/2,0,span,s.y,.108);
      });
      if(!outside&&kind==='mezzanine'){
        const id=s.slabId+'.rail.'+wall+'.'+at+'.'+lo;
        roomPartition(k,ctx,id,s,kit=>lineRail(kit,'galleryRail',x,z,s.y,span,row?0:Math.PI/2,p));
      }
    });
  }
}

// 发光元件按一次装配合为一盏实灯。位置取清单灯芯几何中心，落差始终相对本层。
function groupedLight(ctx,spec,slab,base,scale,info){
  if(ctx.lightsOn===false||ctx.lit==='pitch'||ctx.light==='pitch'||!lampSockets(spec))return {lights:false};
  const rise=spec.lights.reduce((sum,l)=>sum+(l.point??l.position??l.at)[1],0)/spec.lights.length;
  return {lights:true,slab:slab.id,drop:Math.max(.15,base+rise*scale),
    groupLights:{floor:slab.floor,shaft:false,shadow:false,castShadow:false,...info}};
}
function framingV4(k,ctx,plan,p,active) {
  const floor=Math.abs(active.y)<2.35?0:active.floor;
  const slab=plan.slabs.find(s=>s.floor===floor&&s.kind!=='landing');
  if(!slab)return;
  for(const [index,node] of plan.framing.entries()){
    if(node.floor!=null&&node.floor!==floor)continue;
    const {asset,at,height=1.02}=node;
    const beam=node.group==='beam'||asset.includes('beamCeiling');
    // 上层只留墙冠。即便转镜头，顶梁也不会投到楼廊、床和扶手上。
    if(beam&&active.y>=2.35)continue;
    const kind=beam?'beam':'fixture',id=slab.id+'.'+kind+'.'+index;
    const draw=kit=>{
      if(beam){
        const cross=plan.door.wall==='W'||plan.door.wall==='E',span=plan.size[cross?1:0];
        kit.withTransform({...at,yaw:cross?Math.PI/2:0},()=>{
          if(!modelFit(kit,asset,span,Math.min(.32,height),.31,{remap:p.remap,lights:false}))
            kit.box(p.trim,0,-.102,0,span,.204,.24);
        });
        return;
      }
      const {x,y,z}=at;
      if(node.anchor>y)kit.rod(p.metal,[x,node.anchor,z],[x,y,z],.017);
      const spec=kit.hasModel?.(asset)&&modelSpec(asset);
      const lit=/lanternString|chandelier/.test(asset);
      const task=p.entryShade&&floor===0;
      const info={id,kind:'room',color:0xffd59b,intensity:task?.92:.45,distance:task?5.55:4.4,decay:2,pulse:.018,frequency:1.1};
      if(spec){
        const laundry=asset.endsWith('.laundry');
        const scale=Math.min(.89,height/spec.dimensions[1])*(laundry ? .73 : 1);
        const remap={...p.remap,light:p.craft.pitch?'soot':'paper'};
        // 晾衣组最长的一幅原槽名为 paper，逆光下会与后墙叶窗连成亮柱。
        if(laundry)remap.paper='linen';
        if(p.craft.pitch)Object.assign(remap,{stainedAmber:'bronze',crystal:'glass'});
        kit.addModel(asset,{...at,scale,remap,...groupedLight(ctx,spec,slab,y-slab.y,scale,info)});
      }else if(lit){
        kit.rod(p.metal,[x,y,z],[x,y-height*.56,z],.024);
        kit.cylinder(p.craft.pitch?'soot':'paper',x,y-height*.74,z,.194,.174,height*.39,8);
        for(const h of [.55,.96])kit.cylinder(p.trim,x,y-height*h,z,.211,.206,height*.061,8);
      }else{
        kit.rod(p.trim,[x-.62,y,z],[x+.62,y,z],.035);
        kit.box('velvet',x,y-height*.48,z,1.17,height*.95,.049,0,0,0,p.runner);
      }
      if(lit&&!lampSockets(spec)){
        const drop=node.drop??y-slab.y-height*.72;
        registerRoomLight(ctx,{...info,position:[x,slab.y+drop,z],slab:slab.id,floor,drop});
      }
    };
    if(!ctx.motion){draw(k);continue;}
    ctx.motion({id,pivot:[0,0,0],draw,update(group){
      if(group.userData.cutKind===kind)return;
      Object.assign(group.userData,{cutKind:kind,slab:slab.id,levelY:slab.y,lightId:id});
      group.traverse(o=>{
        // 挂灯源文件的前景层标记也需覆盖，防止玻璃罩被近景虚化。
        o.layers.set(beam?2:0);o.userData.noPick=true;o.userData.layer=beam?'foreground':0;
        o.raycast=()=>{};o.castShadow=false;
      });
    }});
  }
}

// 聚落高台剖面：露出当地梁架与检修板。分跨取决于台宽和建筑开间，
// 留给入口、转台和末阶的走面仍由 roomSlabs 和 buildFlight 负责。
function raisedSubfloor(k,p,s,{x,z,w,d}){
  if(Math.min(w,d)<3)return;
  const {post,base,bay,city}=p.craft;
  const count=Math.max(2,Math.round((w-.48)/bay)),step=(w-.48)/count;
  const service=stableCode(s.slabId)%count;
  const cap=city==='kalmor'?'rivetSteel':city==='yoimi'?'bamboo':'cedarWood';
  k.box(base,x,.102,z,w-.31,.01,d-.31,0,0,0,0xa9a3a0);
  for(const sign of both)k.box(post,x,.127,z+sign*(d/2-.33),w-.34,.065,.22);
  for(let i=0;i<=count;i++){
    const u=x-w/2+.24+i*step;
    k.box(post,u,.155,z,.14,.09,d-.36);
    for(const sign of both)k.box(p.metal,u,.207,z+sign*(d/2-.33),.19,.021,.23);
    if(i===count)break;
    const cx=u+step/2;
    if(i===service){
      k.box('castIron',cx,.126,z,step-.15,.032,d-.93);
      const n=Math.ceil((d-.93)/.21);
      for(let j=0;j<n;j++)k.box(cap,cx,.153,z+((j+.5)/n-.5)*(d-.93),step-.13,.063,.105);
    }else{
      const offset=(stableCode(s.slabId+i)%5-2)*.06;
      for(const sign of both){
        const len=(d-.96)*(.5+sign*offset);
        k.box(cap,cx,.128,z+sign*((d-.96)-len)/2,step-.19,.042,len-.04,0,0,0,i%2?0xb4a8a1:0xc9bab5);
      }
      k.box(p.metal,cx,.162,z-(d-.96)*offset,step-.19,.034,.086);
    }
  }
}

// 炉脚寄宿屋的暖台由供热管和活动盖板支承。剖开平台时保留工作层。
function heatingDucts(k,p,s,b,ctx){
  raisedSubfloor(k,p,s,b);
  const {x,z,w,d}=b;
  if(Math.min(w,d)<3)return;
  const len=w-.71;
  k.box('castIron',x,.228,z,len,.051,1.29);
  for(const i of both){
    const u=z+i*.294;
    k.rod('copperPipe',[x-len*.494,.374,u],[x+len*.494,.374,u],.122);
    for(let j=-2;j<=2;j++)k.ring('brass',x+len*.196*j,.374,u,.132,.034,0,Math.PI/2);
    k.box('bronze',x+i*len*.455,.35,z,.247,.2,.973);
    k.box('rivetSteel',x+i*len*.289,.538,z,len*.169,.065,1.275);
    for(let j=-2;j<=2;j++)k.box('brass',x+i*len*.289,.581,z+j*.186,len*.126,.027,.037);
  }
  k.rod('castIron',[x,.265,z],[x,.574,z],.131);
  k.ring('lacquerRed',x,.586,z,.361,.05,Math.PI/2);
  for(const i of both)k.rod('bronze',[x-.259,.585,z-i*.259],[x+.259,.585,z+i*.259],.032);
  // 灯具嵌在本层供热阀两端，光心低于暖台，避免洗亮台上的餐桌。
  const floor=ctx.room.planV4.slabs.find(q=>q.y===0&&q.kind==='floor');
  if(!floor||p.craft.dim)return;
  // 暖台检修门下是两匣余炭，暗处仍能由栅缝看出管路朝向。
  if(d>3.7)for(const sign of both){
    const u=x+sign*len*.163,v=z+.99;
    const span=Math.min(1.52,len*.24);
    k.box('castIron',u,.293,v,span,.172,.74);
    k.box('cinder',u,.385,v,span*.903,.021,.613,0,0,0,0xea661f);
    for(let j=-5;j<=5;j++)k.box('castIron',u+span*j*.087,.442,v,span*.058,.085,.724);
    for(const t of both)k.box('bronze',u,.436,v+t*.325,span,.113,.084);
  }
  for(const sign of both){
    const u=x+sign*len*.372;
    k.cylinder('bronze',u,.443,z,.105,.19,.384,10);
    k.cylinder('light',u,.758,z,.115,.115,.245,8,0xffbf66);
    k.cylinder('castIron',u,.908,z,.088,.239,.115,10);
    registerRoomLight(ctx,{id:s.slabId+'.valve.'+sign,kind:'room',main:true,slab:floor.id,floor:floor.floor,
      position:[u-sign*.32,.917,z-.237],drop:.917,distance:5.85,color:0xffbf79,intensity:1.2});
  }
}

function assembleInteriorV4(k,ctx,p) {
  const {room}=ctx,plan=room.planV4;
  const active=room.surfaces.find(s=>s.floor===ctx.floor)??
    room.surfaces.find(s=>s.floor===roomLevel(room,ctx.at?.y??0))??room.surfaces[0];
  const levels=room.surfaces.filter(b=>roomVisible(ctx,b.floor));
  const visible=y=>levels.some(b=>b.y===y);
  const basement=active.y<=-2.35;
  const top=Math.max(...levels.map(s=>s.y)),bottom=Math.min(...levels.map(s=>s.y));
  p.craft=roomCraftFor(ctx,p);
  if(plan.family==='N06'||plan.family==='N03')p.entryShade='cage';
  if(plan.family==='N03')p.stageFoot=(kit,palette,s,b)=>heatingDucts(kit,palette,s,b,ctx);
  if(/\.(canopy_cabin|hammock_loft)$/.test(plan.owner))p.stageFoot=raisedSubfloor;
  outsideRoom(k,ctx,p,active,bottom,basement);
  const upperFloors=[...new Set(levels.map(s=>s.y).filter(y=>y>=2.35))].sort((a,b)=>a-b);
  const heights=basement?[bottom,Math.min(0,top+3.2)]:[...(bottom<0?[bottom]:[]),0,...upperFloors,top+3.4];
  for(let i=1;i<heights.length;i++)outerShell(k,ctx,p,heights[i-1],heights[i],active);
  const filled=new Set((ctx.furniture??[]).flatMap(f=>f.slots.map(s=>s.index)));
  function floor(k,s) {
    const kind=plan.slabs.find(q=>q.id===s.slabId)?.kind;
    const material=deckMaterial(p,kind,s);
    const pieces=roomSlabs(room,s);
    for(const b of pieces) {
      const {x,z,w,d}=boxCenter(b);
      // 正面只用真实平铺材质。承板与封边严格沿同一切孔后的矩形铺设。
      k.box(material,x,s.y-.035,z,w,.07,d);
      const depth=kind==='mezzanine'||kind==='landing'?.068:.122;
      k.box(p.craft.base,x,s.y-.07-depth/2,z,w,depth,d,0,0,0,0x8f8280);
      interiorFinish.floor?.(k,p,b,s,kind,plan);
    }
    if(kind==='landing') {
      const {x,z,w,d}=boxCenter(s);
      for(const u of both)k.box(p.metal,x+u*w*.425,s.y+.004,z,.028,.008,d-.04);
      return;
    }
    deckEdges(k,ctx,p,s,pieces,kind);
    interiorFinish.wovenZones?.(k,ctx,p,s);
    p.slabDetail?.(k,s,kind);
    for(const wall of room.partitions)if(wall.y===s.y)detailWall(k,ctx,p,wall,s);
    for(const c of plan.clusters)if(c.at.y===s.y)placeCluster(k,ctx,p,c,s,active);
    for(const {index,at,front} of room.slots)if(at.y===s.y&&!filled.has(index)){
      k.withTransform({...at,yaw:Math.atan2(front.x-at.x,front.z-at.z)},()=>{
        if(p.vacantSlot?.(k,index))return;
        k.box(p.trim,0,.2,0,.87,.4,.8);
        k.box('cedarWood',0,.412,0,.9,.064,.84);
        for(const x of both)k.box(p.metal,x*.3,.213,0,.04,.435,.834);
        k.box('brass',0,.325,.414,.092,.139,.036);
      });
    }
  }
  for(const s of levels) {
    const stage=s.y>0&&s.y<2.35&&s.y-active.y>=.9;
    if(stage&&ctx.motion&&plan.slabs.some(b=>b.id===s.slabId&&b.kind==='stage')){
      // 实心错层在首层有等大的挖孔。只剖开上部，底座与踢脚留在原孔内，
      // 从低处回望不会露出房间外的地床，也不会切走脚下的台阶。
      const {x,z,w,d}=boxCenter(s);
      k.box(p.craft.base,x,-.085,z,w,.29,d);
      k.box(p.trim,x,.072,z,w,.05,d);
      const footing=p.stageFoot??(plan.owner.startsWith('gen.')?raisedSubfloor:null);
      footing?.(k,p,s,{x,z,w,d});
      // 高台梯井同样从首层挖出。首级以下保留同材底衬，避免从栏杆背后望见屋外地床。
      for(const flight of room.stairs)if(flight.to===s.floor&&flight.path[0].y===0){
        for(const run of flight.runs){
          const pad=boxCenter(run);
          k.box(p.trim,pad.x,-.062,pad.z,pad.w,.12,pad.d);
        }
      }
    }
    if((stage||s.y>=2.35&&s.y>active.y)&&ctx.motion){
      ctx.motion({id:s.slabId,pivot:[0,0,0],draw:kit=>floor(kit,s),update(group){
        group.userData.cutKind='upper';
        group.userData.slab=s.slabId;
        group.userData.levelY=s.y;
      }});
    }else floor(k,s);
  }
  for(const s of room.stairs) {
    const a=s.path[0].y,b=s.path.at(-1).y;
    if((visible(a)&&visible(b))||basement&&(visible(a)||visible(b))||visible(a)&&b<=-2.35)
      buildFlight(k,ctx,s,p);
  }
  framingV4(k,ctx,plan,p,active);
}
