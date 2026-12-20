import {group, box, cylinder, ring, torus, rod, shade, point, batch, rock, random} from './materials.js';
import {brass,iron,walnut,bark,cream,gilt,lantern,basket,bottle,furniture} from './models.js';
import {terrain,landscape,districts,nightGround} from './terrain.js';
import {touchSurfaces} from './scene-catalog.js';
import {furnishing,equipment,stakeMark} from './scene-assets/fittings.js';
import {passageParts} from './scene-assets/travel.js';
import {fittedFloor,fittedWall,foundation,roomDetails,deskDetails} from './scene-assets/building.js';
import {edgeLots,environmentFor,keyOf,rise,widthOf,depthOf,sides,yawFor,gridFor,stableCode} from './scene-assets/layout.js';
import {groundWorks} from './scene-assets/fabric.js';
import {waterfront} from './scene-assets/waterfront.js';
import {streetHouses} from './scene-assets/streets.js';

export {rise,keyOf};
const wood=(...a)=>box(...a,'wood'), stone=(...a)=>box(...a,'stone');
const metal=(...a)=>box(...a,'metal');
const pale='#b29f90', slate='#534f5d', cedar='#5a3830', stripe='#a1463e';
const both=[-1,1];
export function entropy(name) {
  let hash=2166136261;
  for(const c of name) hash=Math.imul(hash^c.charCodeAt(0),16777619);
  return random(hash);
}
function footing(parent,x,z,height,skin) {
  stone(parent,skin,x,height*.5,z,.29,height,.29);
  stone(parent,slate,x,.14,z,.43,.28,.43);
  stone(parent,pale,x,.32,z,.35,.1,.35);
  stone(parent,slate,x,height-.14,z,.37,.18,.37);
  metal(parent,brass,x,height-.23,z,.385,.037,.385);
}
function flag(parent,x,y,z,size,tint) {
  const p=group(parent,x,y,z);
  p.scale.setScalar(size);
  wood(p,bark,0,-.88,0,.062,2.08,.062);
  metal(p,brass,0,.12,0,.133,.14,.133);
  metal(p,brass,.32,0,0,.84,.054,.06);
  box(p,tint,.36,-.48,0,.57,.91,.045,'cloth');
  box(p,gilt,.36,-.49,.028,.29,.29,.018,'metal').rotation.z=Math.PI/4;
  box(p,tint,.36,-.49,.042,.213,.213,.018,'cloth').rotation.z=Math.PI/4;
  for (const k of [0,1,2,3,4]) {
    box(p,tint,.13+k*.115,-.94,0,.117,.54-.13*Math.abs(k-2),.045,'cloth');
  }
}
function mosaic(root) {
  for(const r of [1.12,1.24,1.34,1.86]) ring(root,r>1.4?'#484253':'#d2aa64',0,.013,0,r,.016);
  for(let j=0;j<16;j++) {
    const a=j*Math.PI/8;
    const p=group(root,0,.009,0,a);
    const n=j%4===0?1.74:j%2===0?1.38:1.07;
    for(const x of both) rod(p,'#dbc389',[x*.16,0,.39],[0,0,n],.022,'metal');
    metal(p,'#dfc183',0,.012,1.86,.101,.016,.11).rotation.y=.785;
  }
  ring(root,brass,0,.014,0,.39,.032);
}

function floor(root,deck,ground,frame,seed,env) {
  if(deck.style==='wild') return terrain(root,ground,deck,frame,env);
  const width=widthOf(deck),depth=depthOf(deck);
  const support=foundation(frame,deck);
  if(support) root.add(support);
  else stone(root,'#493c40',0,-.1875,0,width,.125,depth);
  const paving=fittedFloor(deck,frame,seed,env);
  const simple=group(root);
  if (paving) root.add(paving);
  else {
    const timber=deck.style==='timber',step=timber?1/3:.5;
    const colors=timber?['#91644c','#89563d','#936249','#80513d']:['#857779','#817574','#877e7c','#746b74'];
    for(let j=0;j<depth/step;j++) {
      const w=timber?3:1;
      let x=-width/2;
      for(let i=0;x<width/2-.001;i++) {
        const n=Math.min(width/2-x,!i && j%2?w*.5:w);
        const tone=colors[(seed+i+j*5)%colors.length];
        box(simple,tone,x+n/2,-.0625,-depth/2+step*(j+.5),n-.012,.125,step-.014,timber?'wood':'stone');
        x+=n;
      }
    }
  }
  if(deck.style==='terrace' && Math.min(width,depth)>=5) mosaic(simple);
  batch(simple);
}

// 一张铺占两个落脚点，朝向取自能走到的长边。所有支脚、铺板和灯架留在这两格里。
function bunk(parent,bed,house,index) {
  const yaw=Math.atan2(bed.front.x-bed.x,bed.front.z-bed.z);
  const section=()=>group(parent,(bed.x+bed.end.x)/2,bed.y*rise,(bed.z+bed.end.z)/2,yaw);
  const base=section(),frame=section();
  base.name=frame.name=house.name+' · 第 '+(index+1)+' 张铺';
  base.userData.bedding=true;
  const sewn=house.style===0,covered=house.style!==2;
  const fabric=sewn?'#984f44':'#515f80',binding='#d3a06e';
  shade(base,0,0,2.3,1.25);
  for(const x of both) {
    for(const z of both) {
      wood(base,bark,x*.84,.18,z*.36,.092,.36,.09);
      metal(base,brass,x*.84,.082,z*.36,.105,.05,.105);
    }
    wood(base,walnut,x*.86,.31,0,.09,.14,.87);
    wood(base,walnut,0,.31,x*.395,1.8,.139,.071);
    rod(base,bark,[x*.86,.08,.36],[x*.63,.31,.36],.04,'wood');
  }
  box(base,'#c8af8a',0,.397,0,1.73,.12,.74,'cloth');
  box(base,fabric,.21,.48,0,1.24,.109,.79,'cloth');
  box(base,cream,-.636,.516,0,.369,.136,.65,'cloth');
  for(const x of [-.38,.59,.68]) box(base,binding,x,.489,0,.033,.11,.802,'cloth');
  // 棚顶遮住人时，仍能看清下面的枕头和铺板。上下两部分指向同一张铺。
  for (const x of both) {
    const high=covered?1.59:x<0?1.2:.67;
    wood(frame,bark,x*.894,high/2,-.4,.071,high,.08);
    metal(frame,brass,x*.894,high-.081,-.4,.09,.052,.09);
  }
  if (covered) {
    for(const x of both) {
      wood(frame,bark,x*.894,.68,.393,.062,1.36,.068);
      rod(frame,cedar,[x*.894,1.557,-.43],[x*.894,1.338,.43],.063,'wood');
    }
    wood(frame,walnut,0,1.52,-.391,1.85,.072,.071);
    for(let i=0;i<9;i++) {
      const x=(i-4)*.21;
      box(frame,sewn?(i%3===0?'#c07b5c':fabric):(i%2?cedar:walnut),x,1.502,0,.208,.058,.968,sewn?'cloth':'wood').rotation.x=.267;
      if (sewn) box(frame,i%3===0?binding:fabric,x,1.29,.449,.208,.17,.035,'cloth');
    }
    for(const i of both) box(frame,gilt,i*.708,1.294,.477,.084,.084,.025,'metal').rotation.z=.785;
  } else wood(frame,walnut,0,.63,-.393,1.84,.097,.062);
  if (!index) {
    const h=covered?1.32:1.12;
    wood(frame,cedar,-.89,h,-.155,.072,.072,.566);
    metal(frame,brass,-.89,h-.05,.055,.035,.119,.035);
    lantern(frame,-.89,h-.589,.055,.558,house.lit);
    if(house.lit) point(frame,-.83,h-.28,.22,6,5.5,0xffbb72);
  }
  batch(base);
  batch(frame);
  return [base,frame];
}

export function makeDarkPath(root,space,scene,selectable) {
  const pads=touchSurfaces(space);
  const seat=scene.here.source==='stake' && scene.wilderness?.anchor;
  const lit=new Set(seat?.remaining>0?seat.litTiles:[]);
  const surface=group(root);
  nightGround(root,pads,scene,seat,lit);
  for (const p of pads) {
    const y=p.y*rise;
    if(!p.part) {
      if(p.known && !lit.has(p.key)) ring(surface,'#8795b3',p.x,y+.007,p.z,.186,.014,'lit');
      continue;
    }
    const rung=p.part==='rung';
    const t=rung?.047:.078;
    // 只有服务器明确给出的受光格才使用可受光材质。记忆里的远端不参与灯影。
    if(lit.has(p.key)) box(surface,'#93775e',p.x,y-t/2,p.z,p.width,t,p.depth,'stone');
    else {
      box(surface,p.known?'#454969':rung?'#c59b67':'#5b6381',p.x,y-t/2,p.z,p.width,t,p.depth,'lit');
      if (p.known) ring(surface,'#abbcdd',p.x,y+.007,p.z,.27,.022,'lit');
    }
  }
  batch(surface);
  for(const e of scene.exits) {
    const p=group(root,e.gate.x,e.gate.y*rise+.035,e.gate.z,-sides.indexOf(e.side)*Math.PI/2);
    if(!pads.some(t=>t.key===keyOf(e.gate))) box(p,'#333b5b',0,0,0,.78,.03,.78,'lit');
    for(const s of both) rod(p,'#c1d0ea',[s*.29,.035,.11],[0,.035,-.15],.055,'lit');
    selectable(p,{go:e.id,exit:e.exit,action:e.action});
  }
}

// 只在本地根中装配。scene.frame 的原点由视图统一施加一次，镜头不参与门洞和桥跨选型。
export function makeDeck(root,space,angle,scene,selectable,frame,sections) {
  // 楼面与遮雨共用公开投影，路肩缓存由当前画质独立持有。
  const env={...environmentFor(scene)};
  const assets=frame.fork(scene.frame?.scene??scene.here.id,scene.frame?.layout??'base',env.section);
  frame.environment=env;
  frame.assets=assets;
  const anchor=scene.wilderness?.anchor;
  if (!env.allowed) {
    makeDarkPath(root,space,scene,selectable);
    if(scene.here.source==='stake' && anchor?.remaining>0) stakeMark(root,anchor,assets.fork(anchor.deck),sections);
    return;
  }
  // 正在桥上、廊中或梯段也要同时保留两岸、上下楼板和地基。
  // 摊位先占地再铺路肩，所有档位共用同一块净空。只排除种植，不向碰撞或天气表加假墙。
  env.lots=edgeLots(scene,env);
  groundWorks(root,scene,env,assets,sections);
  districts(root,scene,env,frame,sections);
  waterfront(root,env,scene,assets,sections);
  landscape(root,scene,env,assets,sections);
  const distant=scene.wilderness?.landmark;
  if(distant && !space.marks.some(m=>keyOf(m)===keyOf(distant.foot))) {
    const {foot,art,name,front}=distant;
    makeMark(root,{...foot,art,name,role:'landmark',front},
      {...scene,services:[],trouble:null},piece=>{piece.name=name;sections.push(piece);},frame);
  }
  if (!space.deck) {
    // 过阶时同样按公开边线铺露台、接栏。楼上物件仍在实际抵达后装配。
    for(const d of space.landings??[]) if(d.terrace) {
      const platform=group(root,d.x,d.y*rise,d.z),edgeArt=assets.fork(d.id);
      const deck={...d,style:'terrace',exits:[]};
      platform.name='台沿/'+d.id;
      floor(platform,deck,scene.ground,edgeArt,stableCode((scene.frame?.scene??scene.here.id)+'/terrace'),env);
      sections.push(platform);
      for(const side of sides) {
        const rim=fittedWall(platform,deck,side,scene,edgeArt,env,0);
        if(rim) platform.add(rim);
      }
    }
    if(env.houses.length) streetHouses(root,scene,env,assets.fork('entry'),sections,selectable);
    return;
  }
  const d={...space.deck,exits:scene.exits};
  const deckArt=assets.fork(d.id);
  const platform=group(root,d.x,d.y*rise,d.z);
  platform.name='楼面/'+d.id;
  const seed=stableCode([scene.frame?.scene??scene.here.id,d.style].join('/'));
  floor(platform,d,scene.ground,deckArt,seed,env);
  sides.forEach((side,i)=>{
    const wall=fittedWall(platform,d,side,scene,deckArt,env,seed+i);
    if(wall) {platform.add(wall);sections.push(wall);}
  });
  streetHouses(root,scene,env,deckArt,sections,selectable);
  roomDetails(platform,d,scene,env,deckArt,sections);
  if(anchor?.deck===d.id) stakeMark(root,anchor,deckArt,sections);
  for(const [i,bed] of (scene.shelter?.beds??[]).entries())
    for(const piece of bunk(root,bed,scene.shelter,i)) selectable(piece,{role:'camp',bed:i});
  if (scene.trouble?.foe?.phase!=='active') for (const e of scene.exits) {
    // 街道入口与房门方向使用服务器给出的局部落脚点，不用场景坐标的 gate 再叠原点。
    const door=env.doors.find(q=>q.id===e.exit);
    const arrow=group(platform,e.gate.x-d.x,.047,e.gate.z-d.z,yawFor(door?.side??e.side));
    arrow.userData.guide=e.gate;
    const tint=e.locked?'#d37a66':e.settled?'#9ad6ff':'#ffd39a';
    for(const x of [-1,1]) for(const z of [-.2,.117]) {
      rod(arrow,'#1c2135',[x*.32,-.01,z+.137],[0,-.01,z-.132],.096,'lit');
      rod(arrow,tint,[x*.32,.021,z+.137],[0,.021,z-.132],.062,'lit');
    }
    selectable(arrow,{go:e.id,exit:e.exit,action:e.action});
  }
  // 家具仍在规则的九乘七局部排布框中，外围可按独立楼面扩大。
  const local=group(platform,-4.5,0,-3.5);
  for(const part of space.parts) {
    const model=furnishing(platform,d,part,deckArt);
    const object=model??furniture(local,part,part.id==='counter');
    if(model && part.id==='counter') deskDetails(model,deckArt);
    selectable(object,{part:part.id});
  }
}

// 每个构件来自本地试建记录。按实际梯段分组退隐，平台的转身区和爬梯洞口各自独立。
export function makeLinks(root,space,frame) {
  const sections=[];
  const originals=new Set();
  const env=frame.environment,assets=frame.assets??frame;
  if (env && !env.allowed) return sections;
  for (const link of space.links) {
    // 野地平路由共边地层承托。跨溪段整跨装配，两者都不再叠加旧通廊。
    const bridge=env && link.path.slice(1,-1).some(env.onSpan);
    if(!link.structure && (env?.kind==='wild' || bridge)) continue;
    const groups=new Map();
    const part=id=>{
      if (!groups.has(id)) {
        const frame=group(root);
        frame.name='通路/'+link.side+'/'+id;
        groups.set(id,frame);
        sections.push(frame);
      }
      return groups.get(id);
    };
    const {path,structure}=link;
    const replaced=link.broad?new Set():passageParts(link,assets.fork('link',link.from,link.to,link.side),part,rise);
    for (const original of groups.values()) originals.add(original);
    if (structure) {
      const xyz=p=>[p.x,p.y*rise,p.z];
      for (const {a,b,size,part:kind,section} of structure.rails) {
        if (replaced.has(section)) continue;
        const r=part(section+'-'+kind);
        const support=kind==='support';
        const wood=kind==='rail' && a.y===b.y;
        rod(r,support?slate:wood?walnut:kind==='grip'?brass:iron,xyz(a),xyz(b),size,support?'stone':wood?'wood':'metal');
        if (kind==='rail' && a.x===b.x && a.z===b.z)
          metal(r,gilt,b.x,b.y*rise-.04,b.z,.09,.081,.09);
      }
      for (const p of structure.surfaces) {
        const {width:w,depth:d,thickness:t,section,part:kind}=p;
        if (replaced.has(section)) continue;
        const base=group(part(section),p.x,p.y*rise,p.z);
        if (kind==='frame'||kind==='beam') {
          box(base,kind==='beam'?iron:walnut,0,-t/2,0,w,t,d,kind==='beam'?'metal':'wood');
          continue;
        }
        if (kind==='rung') {
          metal(base,brass,0,-t/2,0,w,t,d);
          metal(base,'#e4bd84',0,-.005,0,w*.89,.011,d*.89);
          continue;
        }
        if (kind==='hatch') {
          for (let i=-2;i<=2;i++) wood(base,cedar,w*i/5,-t/2,0,w/5-.006,t,d);
          for (const s of both) metal(base,iron,0,.015,s*d*.36,w,.03,.055);
          continue;
        }
        if (kind==='back') {
          const pitch=t/12;
          for(let i=0;i<12;i++) stone(base,i%2?slate:'#665b5a',0,-(i+.5)*pitch,0,w,pitch-.007,d);
          continue;
        }
        const tread=kind==='tread';
        stone(base,tread?'#585057':slate,0,-t*.5-.042,0,w,t-.084,d);
        stone(base,tread?'#a39686':'#897d75',0,-.041,0,w-.003,.082,d-.003);
        if (tread) {
          const along=w<d;
          if(link.broad) {
            const long=Math.max(w,d),count=Math.ceil(long/.84);
            for(let j=1;j<count;j++) {
              const c=long*(j/count-.5)+.07*Math.sin(p.y*3);
              stone(base,'#595052',along?0:c,-.047,along?c:0,along?w+.002:.012,.096,along?.012:d+.002);
            }
          }
          const sign=(section==='second'?-1:1)*(['north','east'].includes(link.side)?-1:1);
          metal(base,'#c39b68',along?sign*(w/2-.018):0,-.002,along?0:sign*(d/2-.018),along?.032:w*.93,.012,along?d*.93:.032);
        } else {
          const n=Math.ceil(Math.max(w,d)/.64);
          for(let i=1;i<n;i++) stone(base,'#5e5655',w>d?w*(i/n-.5):0,-.002,w>d?0:d*(i/n-.5),
            w>d?.012:w-.008,.007,w>d?d-.008:.012);
        }
      }
    }
    for(const [i,p] of path.entries()) {
      const prev=path[i-1],next=path[i+1];
      if (!prev || !next) {
        if (space.deck?.id===(i?link.to:link.from) || env && gridFor(env).at(p.x,p.y,p.z)) continue;
        const pad=group(part('end'+i),p.x,p.y*rise,p.z);
        stone(pad,pale,0,-.135,0,1,.27,1);
        const other=next??prev;
        const threshold=group(pad,0,0,0,Math.atan2(other.x-p.x,other.z-p.z));
        for(const sign of both) {
          footing(threshold,sign*.61,.02,1.28,slate);
          metal(threshold,gilt,sign*.61,1.26,.02,.24,.077,.24);
        }
        ring(pad,'#ffe0a2',0,.009,0,.306,.028,'lit');
      } else if (!structure && !replaced.has('hall')) {
        const step=group(part('hall'),p.x,p.y*rise,p.z,Math.atan2(next.x-p.x,next.z-p.z));
        for (const u of [-1,0,1]) wood(step,cedar,0,-.054,u/3,1.13,.108,.325);
        for (const sign of both) {
          wood(step,walnut,sign*.48,-.15,0,.13,.18,1);
          wood(step,cedar,sign*.536,.404,0,.074,.88,.075);
          metal(step,gilt,sign*.536,.735,0,.089,.075,.089);
          for(const y of [.36,.824]) wood(step,walnut,sign*.536,y,0,.082,.072,1);
        }
      }
    }
  }
  for(const section of sections) if (!originals.has(section)) batch(section);
  return sections;
}

function cargo(p) {
  wood(p,walnut,0,.38,0,.66,.104,.91);
  for (const s of both) {
    for(let i=0;i<3;i++) wood(p,i===1?'#b07a54':'#985b39',s*.299,.48+i*.1,0,.063,.091,.89);
    wood(p,bark,.24*s,.33,.396,.058,.085,.41);
    wood(p,cedar,0,.527,.407*s,.601,.32,.076);
    const wheel=group(p,.389*s,.294,0,Math.PI*.5);
    torus(wheel,iron,0,0,0,.267,.032);
    for (let i=0;i<4;i++) {
      const x=.255*Math.cos(i*.785),y=.255*Math.sin(i*.785);
      rod(wheel,walnut,[x,y,0],[-x,-y,0],.04,'wood');
    }
    metal(wheel,brass,0,0,0,.101,.101,.16);
    box(p,s<0?'#c28c57':'#d0a780',s*.108,.822,0,.193,.36,.65,'cloth');
    box(p,cedar,s*.108,.825,0,.206,.374,.062,'cloth');
  }
}

function market(p,stall) {
  for (const s of both) {
    wood(p,bark,.394*s,.863,0,.082,1.72,.087);
    metal(p,brass,.394*s,1.73,0,.11,.135,.11);
    stone(p,slate,.394*s,.09,0,.185,.184,.182);
  }
  wood(p,cedar,0,1.55,0,.96,.061,.057);
  if (stall) {
    wood(p,walnut,0,.346,0,.78,.69,.68);
    wood(p,'#b7794e',0,.72,0,.956,.093,.712);
    basket(p,-.09,.775,.057,.74);
    bottle(p,.254,.771,-.173,.69,'#a24d36');
    for (let i=-2;i<=2;i++) {
      const color=i%2?cream:stripe;
      box(p,color,i*.189,1.61,0,.19,.063,.917,'cloth').rotation.x=.216;
      box(p,color,i*.189,1.429,.433,.19,.172,.046,'cloth');
    }
  } else {
    for (const s of both) {
      const tone=s<0?'#b86453':'#d4b990';
      box(p,tone,s*.167,1.136,0,.304,.847,.075,'cloth');
      box(p,cream,s*.167,.796,.042,.31,.044,.027,'cloth');
      for (const v of both) wood(p,'#c8a675',s*.167+v*.117,1.552,.035,.028,.103,.056);
    }
    basket(p,0,.02,.147,1.03);
  }
}

function wayside(p,art,live) {
  stone(p,slate,0,.106,0,.848,.212,.848);
  switch (art) {
    case 'column':
      cylinder(p,pale,0,.82,0,.311,.344,1.38,'stone',8);
      for (const y of [.26,.39,1.421]) cylinder(p,y>.4?brass:slate,0,y,0,.399,.399,.089,'metal',8);
      rock(p,pale,0,1.48,0,.321,.222,.325);
      break;
    case 'stump':
      cylinder(p,walnut,0,.432,0,.277,.446,.798,'wood',9);
      cylinder(p,'#b08363',0,.844,0,.241,.241,.039,'wood',9);
      for(const s of both) rod(p,bark,[0,.47,0],[.365*s,1.106+s*.219,.169],.152,'wood');
      break;
    case 'spire':case 'cairn':
      for (let i=0;i<5;i++) {
        const width=.455-i*.058;
        rock(p,i%2?pale:'#886656',.054*Math.sin(i),.26+i*.231,0,width,.194,width*.96);
      }
      if (art==='spire') cylinder(p,'#ab8274',0,1.23,0,.081,.376,1.39,'stone',6);
      else flag(p,0,2.19,0,.55,stripe);
      break;
    case 'light':
      cylinder(p,iron,0,.557,0,.118,.227,.867,'metal',8);
      lantern(p,0,.986,0,1.37,live);
      if (live) point(p,0,1.51,0,9,6);
      break;
    case 'shelter':case 'signal':
      for (let i=-1;i<=1;i++) {
        const h=art==='shelter'?.757:1.091+.312*i;
        cylinder(p,iron,i*.267,.194+h/2,0,.117,.126,h,'metal');
        for (const y of [.312,.122+h]) ring(p,brass,i*.267,y,0,.124,.023);
        cylinder(p,live?'#fbb267':'#191620',i*.267,.201+h,0,.081,.081,.018,live?'lit':'metal');
      }
      torus(p,live?gilt:stripe,0,.672,.246,.206,.032);
      for(const s of both) rod(p,brass,[-.14,.672+s*.14,.245],[.14,.672-s*.14,.245],.028,'metal');
  }
}

export function makeMark(root,mark,scene,selectable,frame) {
  const p=group(root,mark.x,mark.y*rise,mark.z,Math.atan2(mark.front.x-mark.x,mark.front.z-mark.z));
  shade(p,0,0,1.53,1.3);
  const model=equipment(mark,scene,(frame.assets??frame).fork('mark',keyOf(mark)));
  if (model) p.add(model);
  else if (mark.art==='barrow') cargo(p);
  else if (['stall','linen'].includes(mark.art)) market(p,mark.art==='stall');
  else wayside(p,mark.art,scene.trouble?.active);
  if (mark.role==='landmark' && scene.services?.some(v=>v.kind==='beacon')) {
    wood(p,bark,.38,.996,.39,.075,1.68,.075);
    metal(p,brass,.246,1.809,.39,.355,.06,.053);
    lantern(p,.129,1.203,.39,.65,true);
    point(p,.13,1.46,.48,9,6,0xffc67f);
  }
  if (!model) batch(p);
  selectable(p,{role:mark.role,key:mark.key??keyOf(mark),jobId:mark.jobId});
}

import * as T from './three.module.js';
import {cityChunk,recordCost} from './scene-assets/library.js';
import {cityTargets} from './scene-assets/layout.js';
import {figure,releaseFigures} from './figures.js';

// 对合批环境在镜头空间作局部让视。只剖开挡在旅人前方的部分，地板、远侧墙体保留。
function sightWindow(root,focus) {
  root.traverse(o=>{
    const m=o.material;
    if(!m || !m.isMeshStandardMaterial || m.userData.cityWindow===focus) return;
    m.userData.cityWindow=focus;
    m.customProgramCacheKey=()=>'city-window-v2';
    m.onBeforeCompile=shader=>{
      shader.uniforms.cityFoot={value:focus};
      shader.fragmentShader='uniform vec3 cityFoot;\n'+shader.fragmentShader.replace('#include <clipping_planes_fragment>',`
        #include <clipping_planes_fragment>
        vec3 delta = -vViewPosition - cityFoot;
        // 透视方向的深度差还包含脚前铺面。还原世界高度，保护同层路面和接触影。
        float height = dot(delta, viewMatrix[1].xyz);
        float radius = length(vec2(delta.x, (delta.y - .82)*.79));
        float stipple = fract(dot(floor(gl_FragCoord.xy), vec2(.25,.625)));
        if(height > .12 && delta.z > .38 && radius < 1.10 + min(2.2, delta.z*.23) - stipple*.32) discard;
      `);
    };
  });
}

export function cityView(canvas) {
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false});
  const camera=new T.OrthographicCamera(-1,1,1,-1,.1,600);
  const scene=new T.Scene(),people=new T.Group(),aim=new T.Vector3(),foot=new T.Vector3();
  const sky=new T.HemisphereLight(),sun=new T.DirectionalLight();
  const bulbs=Array.from({length:5},()=>new T.PointLight(0,0,1));
  const floorShadow=new T.CircleGeometry(.38,18);
  const ink=new T.MeshBasicMaterial({color:0x111222,transparent:true,opacity:.46,depthWrite:false});
  const tracer=new T.Raycaster();
  scene.add(sky,sun,sun.target,people,...bulbs);
  sun.castShadow=true;
  sun.shadow.mapSize.set(1024,1024);
  Object.assign(sun.shadow.camera,{left:-22,right:22,top:22,bottom:-22,near:.2,far:135});
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.normalBias=.032;
  sun.shadow.bias=-.00035;
  renderer.shadowMap.type=T.PCFShadowMap;
  const actorList=[],projected=new T.Vector3();
  let w,h,chunk,departing,saved,revision,targets=[],focus,sceneData,options,battle;
  function project(p) {
    projected.set(p.x,p.y,p.z).project(camera);
    return {x:(projected.x+1)*w/2,y:(1-projected.y)*h/2,depth:projected.z};
  }
  function draw(snapshot,data,frame) {
    const c=snapshot.cityScene,compact=frame.quality==='compact';
    const adaptive=frame.preference==='auto'?frame.level:0;
    const lod=frame.preference==='coarse'||adaptive>=4?0:frame.wide||(compact&&!frame.near)||adaptive>=2?1:2;
    const changed=!options || options.scene!==c || options.assets!==frame.assets || options.lod!==lod || options.reduced!==frame.reduced;
    const next=changed?cityChunk(c,frame.assets,lod,snapshot.statData.time.weather,frame.reduced,chunk):chunk;
    // 跨区路径的坐标已经换算到新区。只在横穿街口时保留出发区，收步即释放。
    const from=frame.cityWalk?.from;
    if(departing && (!from || from!==departing.source)) {
      departing.chunk.release();departing=null;
    }
    options={scene:c,assets:frame.assets,lod,reduced:frame.reduced};
    if(next!==chunk) {
      if(chunk && from && from===sceneData && !departing) {
        departing={source:from,chunk};
        chunk.root.position.set(from.center.x-c.center.x,from.center.y-c.center.y-.018,from.center.z-c.center.z);
      } else chunk?.release();
      chunk=next;
      scene.add(chunk.root);
      sightWindow(chunk.root,foot);
      renderer.shadowMap.enabled=lod===2;
      renderer.renderLists.dispose();
      const p=chunk.preset;
      // 室内剖面之外没有天空。沿用本城夜色，在地板边缘留暗部以便看清门槛。
      scene.background=c.room?new T.Color(0x111521).lerp(new T.Color(p.fog),.016):new T.Color(p.sky);
      scene.fog=new T.Fog(p.fog,145+p.fogNear,145+p.fogFar);
      sky.color.set(p.ambient);sky.groundColor.set(p.key);
      // 民居和营业场所的灯光来自室内，不能用窗外夜色把明亮房间压黑。
      if(c.room && c.lit==='bright') {
        sky.color.lerp(new T.Color(0xffe4c2),.61);
        sky.groundColor.lerp(new T.Color(0xe8a76a),.44);
      } else if(c.civic && c.lit==='bright') sky.color.lerp(new T.Color(0xb9caef),.25);
      sun.color.set(p.key);
      Object.assign(canvas.dataset,{lod,lighting:p.id,hooks:chunk.built.join(' '),block:chunk.root.name});
    }
    const ratio=Math.min(devicePixelRatio||1,compact||!lod?1:1.6);
    if(w!==frame.w || h!==frame.h || renderer.getPixelRatio()!==ratio) {
      w=frame.w;h=frame.h;
      renderer.setPixelRatio(ratio);
      renderer.setSize(w,h,false);
    }
    if(data!==saved || revision!==frame.portraitRevision) {
      if(sceneData?.district!==c.district || sceneData?.building!==c.building) releaseFigures();
      saved=data;revision=frame.portraitRevision;sceneData=c;
      battle=data.cells;
      targets=battle.length?battle.map(point=>({point,tactical:point.tactical,name:'战术格 '+point.tactical})):cityTargets(c);
      people.clear();actorList.length=0;
      for(const mark of [data.hero,...data.marks]) {
        const unit=figure(people,mark.action,mark.name,{id:mark.id,still:mark.still,lift:mark.lift});
        const shadow=new T.Mesh(floorShadow,ink);
        shadow.rotation.x=-Math.PI/2;
        shadow.scale.y=.66;
        people.add(shadow);
        actorList.push({unit,mark,shadow});
      }
    }
    focus=frame.player;
    const {angle,lens,ms,reduced}=frame;
    const seconds=reduced?0:ms/1000;
    const street=!c.room&&!battle.length;
    const depth=c.room?(c.room.door.z===2?7:13):street?15:18;
    const elevation=frame.wide?.92:(c.room ? .67 : street?.50:.54)-lens*.16;
    const dx=Math.abs(Math.cos(angle)),dz=Math.abs(Math.sin(angle));
    const vertical=frame.wide ? .60*Math.max((dx*c.width+dz*c.depth)*h/w,
      (dx*c.depth+dz*c.width)*Math.sin(elevation)+16):depth*(1-.48*lens)*.5*Math.max(1,Math.min(1.7,.96*h/w));
    const horizontal=vertical*w/h;
    Object.assign(camera,{left:-horizontal,right:horizontal,top:vertical,bottom:-vertical});
    camera.updateProjectionMatrix();
    if(frame.wide) aim.set(0,focus.y+3.5,0);
    else {
      aim.set(focus.x,focus.y+1.23,focus.z);
      // 街心正常镜头给前方店铺留出空间。近看和战斗回到脚下。
      if(street) aim.y+=1.65*(1-lens);
      if(c.room&&!battle.length) {
        // 入门时把镜头向屋中留出空间。近看逐步回到脚下，旋转和点选仍共用一个相机。
        const room=c.room.surfaces[0];
        const center=new T.Vector3((room.x0+room.x1)/2,aim.y,(room.z0+room.z1)/2);
        aim.lerp(center,.64*(1-lens));
      }
    }
    camera.position.set(Math.sin(angle)*Math.cos(elevation),Math.sin(elevation),Math.cos(angle)*Math.cos(elevation)).multiplyScalar(145).add(aim);
    camera.lookAt(aim);camera.updateMatrixWorld();
    foot.set(focus.x,focus.y,focus.z).applyMatrix4(camera.matrixWorldInverse);
    const p=chunk.preset;
    // 私用暗室与停灯室内仍沿用本城色板，明暗随规则投影和旅人实际持灯状态变化。
    const shaded=c.room&&['dark','pitch'].includes(c.lit);
    const roomLit=c.room&&c.lit==='bright';
    const fill=roomLit?1.72:c.civic&&c.lit==='bright'?1.36:0;
    sky.intensity=Math.max(fill,p.ambientIntensity*(shaded ? .48 : 1.85));
    sun.intensity=p.keyIntensity*(shaded ? .14 : 1.9);
    sun.position.fromArray(p.dir).normalize().multiplyScalar(68).add(aim);
    sun.target.position.copy(aim);
    const lights=chunk.lights;
    for(const light of lights) light.range=aim.distanceToSquared(light.point);
    lights.sort((a,b)=>a.range-b.range);
    const lantern=snapshot.statData.pack.lamp;
    const live=lantern.lit&&lantern.oilTicks>0;
    for(const [i,bulb] of bulbs.entries()) {
      const spec=lights[i-Number(live)];
      if(!i && live) {
        bulb.position.copy(aim);bulb.color.set(0xffcf93);bulb.distance=8;bulb.intensity=8;
      } else if(spec && !shaded && (!compact || i<3)) {
        bulb.position.copy(spec.point);bulb.color.set(spec.color);bulb.distance=spec.distance??8;
        bulb.intensity=(spec.intensity??1)*(roomLit?3.2:1.65)*(.8+p.lampBoost)*(1+(spec.pulse??0)*Math.sin(seconds*(spec.frequency??1)));
      } else bulb.intensity=0;
    }
    for(const {unit,mark,shadow} of actorList) {
      const hero=mark===data.hero,at=hero?focus:mark;
      unit.position.set(at.x,at.y+.035,at.z);
      shadow.position.copy(unit.position);
      const walking=hero&&frame.cityWalk;
      const sample=unit.userData.sample({ms,azimuth:angle,yaw:walking?.direction??mark.direction??0,
        id:mark.id,lit:hero&&live,motion:walking?'walk':mark.guard?'guard':'idle',distance:walking?.distance,
        previous:frame.faces.get(mark.id),reduced,still:mark.still});
      frame.faces.set(mark.id,sample.face);
    }
    chunk.animate(seconds);
    departing?.chunk.animate(seconds);
    renderer.render(scene,camera);
    return recordCost(canvas,renderer,{continuous:chunk.animated,blocks:1+Number(!!departing),lod});
  }
  function pick(x,y) {
    tracer.setFromCamera({x:x*2/w-1,y:1-y*2/h},camera);
    const hit=tracer.intersectObjects(actorList.map(a=>a.unit.userData.sprite),false)[0];
    if(hit) {
      const {mark}=actorList.find(a=>a.unit.userData.sprite===hit.object);
      return {citizen:mark.id,name:mark.name,tactical:mark.tactical};
    }
    let best,dist=Infinity;
    for(const target of targets) {
      const a=project(target.point),b=project({...target.point,y:target.point.y+1.1});
      const d=Math.hypot(x-a.x,Math.max(0,b.y-y,y-a.y));
      const distance=battle.length?Math.hypot(x-a.x,y-a.y):d;
      if(distance<Math.max(15,Math.abs(b.y-a.y)*.82) && distance<dist) {best=target;dist=distance;}
    }
    if(best) return best;
    const q=tracer.ray.intersectPlane(new T.Plane(new T.Vector3(0,1,0),-focus.y),new T.Vector3());
    if(q) return {name:'走到这里',cityOp:{op:'city',action:'walk',x:Math.round(q.x),y:focus.y,z:Math.round(q.z)}};
  }
  function suspend() {
    departing?.chunk.release();chunk?.release();chunk=departing=saved=sceneData=options=null;targets=[];battle=[];
    actorList.length=0;people.clear();releaseFigures();renderer.renderLists.dispose();
  }
  return {draw,pick,project,suspend,lost:()=>renderer.getContext().isContextLost(),faceZones:()=>[],dispose(){
    suspend();sun.shadow.dispose();floorShadow.dispose();ink.dispose();renderer.dispose();
  }};
}
