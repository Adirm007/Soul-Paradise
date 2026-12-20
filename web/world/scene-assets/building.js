import * as T from '../three.module.js';
import {group,box,rod,cylinder,batch} from '../materials.js';
import {floorOrders} from '../scene-catalog.js';
import {discardGeometry,fromPieces} from './library.js';
import {sides,axes,sizeOf,widthOf,depthOf,grain,gridFor,keyOf,yawFor,moved,rise,shaftBounds,traceryAt,paneColors,stableCode,bayOrnament,grateSeat} from './layout.js';
import {skin,disposeSkin} from './fabric.js';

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

// 生成聚落使用与蓝图同宽的地板，住宅夹层和二十级楼梯沿投影逐级落脚。
export function commonCityRoom(k,ctx) {
  const {room}=ctx;
  const shell=ctx.shellKit;
  if(room.surfaces.length===1) {
    const kit=shell?.startsWith('shell')&&Object.hasOwn(cityPartDimensions,shell)?shell:'shellShop';
    const [w,,d]=cityPartDimensions[kit];
    k.add(kit,{seed:ctx.seed,scale:[6/w,1,4/d]});
    return;
  }
  for(const floor of room.surfaces) {
    if((floor.floor<0||ctx.floor<0) && floor.floor!==ctx.floor) continue;
    const {x0,x1,z0,z1,y}=floor;
    k.box('wood',0,y-.1,(z0+z1)/2,x1-x0,.2,z1-z0);
    k.box('plaster',0,y+1.55,z0,x1-x0,3.1,.16);
    for(const x of [-6,-3,0,3,6]) k.add('glassWindow',{x,z:z0+.12,y:y+.92});
    for(const x of [x0,x1]) k.box('brick',x,y+.52,(z0+z1)/2,.2,1.04,z1-z0);
    if(y>0) k.add('railing',{x:-1.55,y,z:z1,w:12.7});
  }
  for(const {path} of room.stairs) for(const p of path.slice(1)) {
    k.box('darkWood',p.x,p.y-.09,p.z,2,.18,.31);
    k.box('brass',p.x,p.y,p.z+.13,2,.01,.03);
  }
  for(const {at} of room.zones) if(at.y/3===ctx.floor||at.y>=0&&ctx.floor>=0) k.add('table',at);
  if(ctx.floor>=0) {
    k.add('bookcase',{x:0,z:-4.7});
    k.add('bed',{x:-4,z:-1.4});
    k.add('cabinet',{x:3,y:3,z:-6.4});
    if(ctx.lod) for(const x of [-4,0,4]) k.add('chandelier',{x,z:-1,y:5.3,scale:.7});
  }
}
export function commonCityFurniture(k,ctx) {
  for(const piece of ctx.furniture??[]) {
    const kind=piece.mod.split('.').at(-1);
    // 连排槽合成一件，跨门轴或换墙面才拆分，保留正面站位。
    const rows=[];
    for(const pos of piece.slots) {
      const prev=rows.at(-1)?.at(-1)?.at;
      if(prev&&prev.y===pos.at.y&&Math.hypot(pos.at.x-prev.x,pos.at.z-prev.z)===1) rows.at(-1).push(pos);
      else rows.push([pos]);
    }
    for(const row of rows) {
      const {at,front}=row[0],end=row.at(-1).at;
      const span=row.length-.09;
      const yaw=Math.atan2(front.x-at.x,front.z-at.z);
      k.withTransform({x:(at.x+end.x)/2,y:at.y,z:(at.z+end.z)/2,yaw},()=>{
        function fit(part,y=0,top=2.3) {
          const [w,h,d]=cityPartDimensions[part];
          k.add(part,{y,scale:[span/w,Math.min(1,top/h),.86/d]});
        }
        if(kind==='darkroom') {
          k.box('darkWood',0,1.1,-.35,span,2.2,.14);
          for(let i=0;i<8;i++) k.box('velvet',span*(i-3.5)/8,1.1,.22+i%2*.06,span/7,2.2,.09,0,0,0,0x241e32);
        } else if(kind==='altar') {
          fit('cabinet',0,1.15);fit('stainedWindow',1.16,1.12);
          k.box('light',0,1.26,.32,.1,.22,.1);
        } else if(['workshop','alchemy','clockwork','tailor','phonograph'].includes(kind)) {
          fit('table');
          if(kind==='workshop') k.add('pipes',{y:.95,scale:.44});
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
    }
  }
}
