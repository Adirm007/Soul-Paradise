import {group, box, cylinder, ring, torus, rod, shade, point, batch, rock, random} from './materials.js';
import {brass,iron,walnut,bark,cream,gilt,lantern,basket,bottle,furniture} from './models.js';
import {terrain,landscape,districts,nightGround} from './terrain.js';
import {touchSurfaces} from './scene-catalog.js';
import {furnishing,equipment,stakeMark} from './scene-assets/fittings.js';
import {passageParts} from './scene-assets/travel.js';
import {bindBuildingMaterials,fittedFloor,fittedWall,foundation,roomDetails,deskDetails,
  roomSteps,roomVisible,roomSlabs} from './scene-assets/building.js';
import {edgeLots,environmentFor,keyOf,rise,widthOf,depthOf,sides,yawFor,gridFor,stableCode} from './scene-assets/layout.js';
import {groundWorks,skin,disposeSkin} from './scene-assets/fabric.js';
import {waterfront} from './scene-assets/waterfront.js';
import {streetHouses} from './scene-assets/streets.js';

bindBuildingMaterials({group,box,rod,cylinder,batch,discardGeometry,fromPieces,skin,disposeSkin});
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
import {cityChunk,recordCost,discardGeometry,fromPieces} from './scene-assets/library.js';
import {cityTargets} from './scene-assets/layout.js';
import {figure,releaseFigures} from './figures.js';
import {createHD2D,qualityFor} from './hd2d/pipeline.js';
import {hd2dCamera,frameCamera} from './hd2d/camera.js';
import {lookFor} from './hd2d/look.js';
import {createLightRig,fitSun} from './hd2d/lights.js';
import {adoptWater} from './hd2d/water.js';
import {createParticles} from './hd2d/particles.js';
import {shaftMesh,chainCompile} from './hd2d/volume.js';
import {litActor,SHADOW_LAYER} from './hd2d/sprite.js';

// 对合批环境在镜头空间作局部让视。只剖开挡在旅人前方的部分，地板、远侧墙体保留。
// 让视孔按人物精灵在屏幕上的实际轮廓开：片元沿视线投回旅人所在深度面再比较，近景不再随景深膨胀；补丁串接在材质已有的 onBeforeCompile 之后。
// 街景从近立面过渡到远屋檐。第二个保护点在室内取操作面，在街上取身边可交互的人。
// canopy 是共享标量，由 draw 每帧切换（室内、俯瞰与战斗为 0），不重编译。
function sightWindow(root,focus,canopy,section,desk,balcony) {
  root.traverse(o=>{
    const m=o.material;
    if(!m || !m.isMeshStandardMaterial || m.userData.cityWindow===focus) return;
    m.userData.cityWindow=focus;
    chainCompile(m,'city-window-v10',shader=>{
      shader.uniforms.cityFoot={value:focus};
      shader.uniforms.canopyMode=canopy;
      shader.uniforms.roomSection={value:section};
      shader.uniforms.roomDesk={value:desk};
      shader.uniforms.roomBalcony={value:balcony};
      shader.fragmentShader='uniform vec3 cityFoot, roomDesk;\nuniform vec4 roomSection, roomBalcony;\nuniform float canopyMode;\n'+shader.fragmentShader.replace('#include <clipping_planes_fragment>',`
        #include <clipping_planes_fragment>
        vec3 delta = -vViewPosition - cityFoot;
        // 透视方向的深度差还包含脚前铺面。还原世界高度，保护同层路面和接触影。
        float height = dot(delta, viewMatrix[1].xyz);
        // 投到旅人深度面的屏幕偏移：精灵面向镜头，身宽约 ±0.5 m，头顶约高 1.6 m。
        float reach = isOrthographic ? 1. : -cityFoot.z/max(vViewPosition.z, .05);
        vec2 q = -vViewPosition.xy*reach - cityFoot.xy;
        // 贴身遮挡也沿头肩轮廓柔化，避免在较低的前景上留下一条方槽。
        float body = canopyMode>.5 ? 1.-smoothstep(.66,1.,length((q-vec2(0.,.74))/vec2(1.04,1.53))) :
          (1.-smoothstep(.52,.76,abs(q.x)))*(1.-smoothstep(1.6,1.78,q.y))*smoothstep(-.45,-.15,q.y);
        // 只切腰胸以上的高墙屋檐：同层座椅、低货摊与栏杆下段完整保留。
        // 让视孔边缘用交错梯度噪声逐渐稀疏，叠加前景虚化后成为柔和过渡，不留生硬黑圈。
        float stipple = fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(.06711056,.00583715))));
        float cut = body*smoothstep(.78, 1.35, height)*smoothstep(.55, 1.1, delta.z);
        vec3 up = viewMatrix[1].xyz;
        vec3 toward = vec3(0., 0., 1.) - up.z*up;
        toward /= max(.05,length(toward));
        float ahead = dot(delta,toward);
        if(roomSection.x > .5) {
          // 镜头旋转时按水平前距剖开近墙，保护身后的墙和地面。上梯时
          // 把开窗下沿抬到脚面以上，脚下踏鼻和相邻的低扶手仍有实体。
          float shoulder = length((q-vec2(0.,.77))/vec2(roomSection.w,2.28));
          float facing = smoothstep(.08,.43,ahead)*smoothstep(.17,.52,delta.z);
          float wall = (1.-smoothstep(.72,.88,shoulder))*smoothstep(.26,.56,height);
          float nearBody = body*smoothstep(.05,.27,height);
          cut = max(cut,max(wall,nearBody)*facing);
          // 夹层面、挂边与上层布置一起隐去。只切投影到当前分室的悬挑部分。
          float over = length((q-vec2(0.,.73))/vec2(6.4,4.7));
          vec2 plan = vec2(dot(delta,viewMatrix[0].xyz),dot(delta,viewMatrix[2].xyz));
          float inside = step(roomBalcony.x-.25,plan.x)*step(plan.x,roomBalcony.y+.25)
                       * step(roomBalcony.z-.25,plan.y)*step(plan.y,roomBalcony.w+.18);
          // 上层三面外墙贴着楼板向外伸，正面 z1 仅有栏杆。按墙线和相机方位选近墙，
          // 连同窗、压顶和壁柱一起收至腰线。侧墙、背墙、梯口与楼板保持完整。
          if(roomSection.y>2.2 && roomBalcony.y>roomBalcony.x) {
            vec3 gap=abs(plan.xxy-roomBalcony.xyz);
            vec3 side=vec3(-viewMatrix[0].z,viewMatrix[0].z,-viewMatrix[2].z);
            vec3 outer=(1.-smoothstep(vec3(.32),vec3(.57),gap))*smoothstep(vec3(.22),vec3(.57),side);
            float facade=max(max(outer.x,outer.y),outer.z);
            float trim=smoothstep(.42,.66,height+roomSection.y-3.);
            cut=max(cut,facade*trim*facing*smoothstep(2.2,2.95,roomSection.y));
          }
          float deck = smoothstep(2.62,2.73,height+roomSection.y)*roomSection.z*inside;
          float rim = .71+roomSection.x-1.;
          // 从廊沿进入楼板下方时，剖面扩大到覆盖背厅，退出时原路收拢。
          float lip = mix(smoothstep(.05,.46,delta.z),1.,smoothstep(.79,1.2,rim));
          cut = max(cut,deck*lip*(1.-smoothstep(rim,rim+.091,over)));
          // 第二窗口保护相邻的操作面，起切距离跳过工作物本身。
          if(roomDesk.z < -.1) {
            vec3 toDesk = -vViewPosition-roomDesk;
            vec2 r = -vViewPosition.xy*(-roomDesk.z/max(.05,vViewPosition.z))-roomDesk.xy;
            float edge = length((r-vec2(0.,.71))/vec2(1.86,1.53));
            float reveal = smoothstep(.49,1.08,dot(toDesk,toward))*smoothstep(.41,.99,toDesk.z);
            cut = max(cut,(1.-smoothstep(.53,1.,edge))*reveal*smoothstep(.22,.63,dot(toDesk,up)));
          }
        }
        // 近立面到远屋檐逐渐扩展。前距与视深同时通过才让视，同排侧墙和脚下路面保留。
        if(canopyMode > .5) {
          float broad=smoothstep(6.,9.,delta.z)*smoothstep(6.5,8.5,ahead);
          vec2 radius=mix(vec2(4.85,3.74),vec2(7.4,5.8),broad);
          float spread=length((q-vec2(0.,mix(.97,1.6,broad)))/radius);
          float front=smoothstep(1.5,2.18,ahead)*smoothstep(1.5,2.17,delta.z);
          cut=max(cut,(1.-smoothstep(.62,1.2,spread))*front*smoothstep(1.5,1.97,height));
          // 以交谈者自身的深度和脚点单独判定，挡在两人之间的树冠也能退让。
          if(roomDesk.z<-.1) {
            vec3 deltaNPC=-vViewPosition-roomDesk;
            vec2 offset=-vViewPosition.xy*(-roomDesk.z/max(.05,vViewPosition.z))-roomDesk.xy;
            float edge=length((offset-vec2(0.,.9))/vec2(3.22,2.78));
            float reveal=smoothstep(1.5,2.1,dot(deltaNPC,toward))*smoothstep(1.5,2.1,deltaNPC.z);
            cut=max(cut,(1.-smoothstep(.54,1.1,edge))*reveal*smoothstep(1.5,1.92,dot(deltaNPC,up)));
          }
        }
        if(cut > stipple) discard;
      `);
    });
  });
}

// 楼梯护靴：角色脚点落在楼梯/石阶段包络内时返回深度前移量，平地为 0。
// 只看路径段的水平包络与高度区间，不参与点选与落脚。
const STAIR_BIAS=.26;
const flightSurfaces=new WeakMap();
function flightGeometry(stair) {
  if(!flightSurfaces.has(stair)) flightSurfaces.set(stair,roomSteps(stair));
  return flightSurfaces.get(stair);
}
export function stairBias(c,at) {
  if(!c || !at) return 0;
  const flights=c.room?c.room.stairs??[]:[...(c.streetSteps??[]),
    ...(c.roads??[]).filter(r=>r.kind==='stairs'||r.kind==='ramp'||r.steps)];
  const point=q=>Array.isArray(q)?{x:q[0],y:q[1],z:q[2]}:q;
  for(const stair of flights) {
    const {path,width=2,folded,runs,from,to}=stair;
    if(!path?.length) continue;
    if(c.room) {
      if(!roomVisible(c,from)&&!roomVisible(c,to)) continue;
      if(!runs.some(b=>inFootprint(b,at.x,at.z))) continue;
      if(flightGeometry(stair).landings.some(b=>Math.abs(at.y-b.y)<.001&&inFootprint(b,at.x,at.z))) return STAIR_BIAS;
    }
    const half=c.room?width/2+.001:(folded?1.8:width)/2+.35;
    const margin=c.room ? .001 : .45;
    for(let i=1;i<path.length;i++) {
      const a=point(path[i-1]),b=point(path[i]),dx=b.x-a.x,dz=b.z-a.z,length=Math.hypot(dx,dz);
      if(!length) continue;
      const ux=dx/length,uz=dz/length,ox=at.x-a.x,oz=at.z-a.z;
      const along=ox*ux+oz*uz,across=Math.abs(ox*uz-oz*ux);
      if(along< -margin || along>length+margin || across>half) continue;
      if(at.y<Math.min(a.y,b.y)-.12 || at.y>Math.max(a.y,b.y)+.12) continue;
      return STAIR_BIAS;
    }
  }
  return 0;
}

const inFootprint=(b,x,z)=>x>=b.x0-1e-6&&x<=b.x1+1e-6&&z>=b.z0-1e-6&&z<=b.z1+1e-6;
function currentArea(c,at) {
  const within=b=>b&&Math.abs(b.y-at.y)<.01&&inFootprint(b,at.x,at.z);
  // 动画期间 c.area 描述逻辑终点。经过的廊道和侧室以本帧脚点为准。
  if(within(c.area)&&c.at.x===at.x&&c.at.z===at.z) return c.area;
  return c.room.corridors.find(within)??c.room.subRooms.find(within);
}

// 将镜头跟随量与前瞻量分开。脚点逐帧跟随，不让快速横穿门洞的角色跑出画面。
// 只平滑分室中心偏移与视野大小，楼梯升降不继承上一层的构图。
export function roomFraming(c,at,frame,state,dt) {
  const {room}=c,{angle,w,h,lens,wide,reduced}=frame;
  if(wide) {
    const levels=room.surfaces.filter(b=>roomVisible(c,b.floor));
    const bound=(key,op)=>op(...levels.map(b=>b[key]));
    const x0=bound('x0',Math.min),x1=bound('x1',Math.max),z0=bound('z0',Math.min),z1=bound('z1',Math.max);
    const y0=bound('y',Math.min),y1=bound('y',Math.max)+3;
    const dx=Math.abs(Math.cos(angle)),dz=Math.abs(Math.sin(angle)),sw=x1-x0,sd=z1-z0;
    state.id=null;
    return {x:(x0+x1)/2,y:(y0+y1)/2,z:(z0+z1)/2,
      halfH:.592*Math.max((dx*sw+dz*sd+1)*h/w,(dx*sd+dz*sw)*Math.sin(1.01)+(y1-y0)*Math.cos(1.01)+2)};
  }
  const surface=room.surfaces.reduce((a,b)=>Math.abs(b.y-at.y)<Math.abs(a.y-at.y)?b:a);
  const area=currentArea(c,at),cell=area??surface;
  const sw=surface.x1-surface.x0,sd=surface.z1-surface.z0;
  const aw=cell.x1-cell.x0,ad=cell.z1-cell.z0;
  const sx=(surface.x0+surface.x1)/2,sz=(surface.z0+surface.z1)/2;
  const open=area&&['entry','gallery','passage'].includes(area.theme);
  const base=Math.min(13.7,6.32+.131*sw+.126*sd);
  const target=base+Math.min(1.23,(aw+ad)*.046)-(open ? .21 : 0);
  const factor=(1-lens*.46)*Math.max(1,Math.min(1.68,.94*h/w));
  const reach=Math.min(1,w/h)*target*.21*(1-.76*lens);
  const weight=(open||!area) ? .14 : .36;
  let ox=(sx-at.x)*.39+((cell.x0+cell.x1)/2-at.x)*weight;
  let oz=(sz-at.z)*.39+((cell.z0+cell.z1)/2-at.z)*weight;
  const scale=Math.min(1,reach/Math.max(.01,Math.hypot(ox,oz)));
  ox*=scale;oz*=scale;
  const blend=state.id!==room.id||reduced||!dt?1:1-Math.exp(-dt*9.5);
  state.id=room.id;
  state.x=(state.x??0)*(1-blend)+ox*blend;
  state.z=(state.z??0)*(1-blend)+oz*blend;
  state.height=(state.height??0)*(1-blend)+target*blend;
  return {x:at.x+state.x,y:at.y+1.04,z:at.z+state.z,halfH:state.height*.5*factor};
}

// 与 roomSteps 和 roomSlabs 同源。夹层悬挑仅在本层成为可拾取楼板，
// 楼上楼下都能命中整座相邻楼梯，包括第一跑背面、踏鼻立面与转台外角。
export function roomPicker(c) {
  const {room}=c,level=Math.floor(c.floor??c.at.y/3);
  const stairs=room.stairs.filter(s=>s.from===level||s.to===level)
    .map(s=>({...flightGeometry(s),stair:s}));
  const slabs=room.surfaces.filter(b=>b.floor===level).flatMap(b=>roomSlabs(room,b));
  return (origin,dir)=>{
    let best=Infinity,point;
    const plane=y=>Math.abs(dir.y)<1e-8?Infinity:(y-origin.y)/dir.y;
    const on=(r,t)=>t>=0&&t<best&&inFootprint(r,origin.x+t*dir.x,origin.z+t*dir.z);
    for(const {treads,landings,stair} of stairs) {
      for(const {a,b,d,w} of treads) {
        const ux=(b.x-a.x)/d,uz=(b.z-a.z)/d;
        const x=origin.x-a.x,z=origin.z-a.z;
        const start=x*ux+z*uz,speed=dir.x*ux+dir.z*uz;
        const spans=t=>Math.abs((x+dir.x*t)*uz-(z+dir.z*t)*ux)<=w/2+.00001;
        const top=plane(b.y),along=start+top*speed;
        if(top>=0&&top<best&&along>=-.00001&&along<=d+.00001&&spans(top)) {
          point=b;best=top;
        }
        if(Math.abs(speed)<1e-8) continue;
        const face=-start/speed,fy=origin.y+dir.y*face;
        if(face>=0&&face<best&&fy>=Math.min(a.y,b.y)&&fy<=Math.max(a.y,b.y)&&spans(face)) {
          point=b;best=face;
        }
      }
      for(const pad of landings) {
        const t=plane(pad.y);
        if(!on(pad,t)) continue;
        const x=origin.x+dir.x*t,z=origin.z+dir.z*t;
        let distance=Infinity;
        for(const p of stair.path) if(p.y===pad.y) {
          const r=Math.hypot(p.x-x,p.z-z);
          if(r<distance) {point=p;distance=r;best=t;}
        }
      }
    }
    for(const slab of slabs) {
      const t=plane(slab.y);
      if(!on(slab,t)) continue;
      const x=origin.x+dir.x*t,z=origin.z+dir.z*t;
      if(stairs.some(({stair})=>stair.runs.some(r=>inFootprint(r,x,z)))) continue;
      best=t;point={x:Math.round(x),y:slab.y,z:Math.round(z)};
    }
    return point;
  };
}

export function cityView(canvas) {
  const renderer=new T.WebGLRenderer({canvas,antialias:false,alpha:false,powerPreference:'high-performance'});
  const camera=hd2dCamera();
  const scene=new T.Scene(),people=new T.Group(),aim=new T.Vector3(),foot=new T.Vector3();
  const sky=new T.HemisphereLight(),sun=new T.DirectionalLight();
  const tracer=new T.Raycaster();
  scene.add(sky,sun,sun.target,people);
  sun.castShadow=true;
  // 精灵阴影代理只在阴影层，主镜头看不到。
  sun.shadow.camera.layers.enable(SHADOW_LAYER);
  Object.assign(sun.shadow,{normalBias:.02,bias:-.0002,radius:3});
  renderer.shadowMap.type=T.PCFShadowMap;
  const actorList=[],projected=new T.Vector3(),carried=new T.Vector3(),heroFocus=new T.Vector3();
  const frustum=new T.Frustum(),viewProjection=new T.Matrix4(),sunAxis=new T.Vector3();
  const waters=new Map(),fx=[],shafts=[];
  const skyTone=new T.Color(),wideTone=new T.Color(),canopyMode={value:0};
  const section=new T.Vector4(),balcony=new T.Vector4(),desk=new T.Vector3(),framing={};
  let pickRoom;
  let w,h,chunk,departing,saved,revision,targets=[],focus,sceneData,options,battle;
  let hd,rig,quality,look,lastMs;
  function project(p) {
    projected.set(p.x,p.y,p.z).project(camera);
    return {x:(projected.x+1)*w/2,y:(1-projected.y)*h/2,depth:projected.z};
  }
  // 管线与灯光配额随档位重建；阴影图 high/mid 2048，compact 1024。
  function setQuality(next) {
    clearFx();
    for(const water of waters.values()) water.dispose();
    waters.clear();
    rig?.dispose();hd?.dispose();
    quality=next;
    hd=createHD2D(renderer,{quality});
    rig=createLightRig(scene,quality,{overlay:hd.layers.pools,shared:hd.shared});
    for(const l of rig.group.children) if(l.isPointLight) l.shadow.camera.layers.enable(SHADOW_LAYER);
    const size=quality==='compact'?1024:2048;
    if(sun.shadow.mapSize.x!==size) {sun.shadow.map?.dispose();sun.shadow.map=null;sun.shadow.mapSize.set(size,size);}
    w=h=undefined;
  }
  // 光柱是裸 Mesh，three 的 Mesh 也继承了只发事件的 dispose，必须按 isMesh 先分流：
  // 摘出特效层并释放自有几何与材质（共享深度贴图属于管线，不释放）；粒子包装器走自己的 dispose。
  function clearFx() {
    shafts.length=0;
    for(const item of fx.splice(0)) {
      if(item.isMesh) {item.removeFromParent();item.geometry.dispose();item.material.dispose();}
      else item.dispose?.();
    }
    hd?.layers.fx.clear();
    fxReport();
  }
  // 特效层观测：层内子项数与其中的光柱网格数，供连续切景与离场核对清零。
  function fxReport() {
    const children=hd?.layers.fx.children??[];
    const fxCount=String(children.length),fxShafts=String(children.filter(o=>o.isMesh).length);
    if(canvas.dataset.fxCount!==fxCount) canvas.dataset.fxCount=fxCount;
    if(canvas.dataset.fxShafts!==fxShafts) canvas.dataset.fxShafts=fxShafts;
  }
  function adopt(block) {
    if(!hd?.supported || waters.has(block)) return;
    waters.set(block,adoptWater(block.root,hd.layers.water,{shared:hd.shared,look}));
  }
  function drop(block) {
    waters.get(block)?.dispose();waters.delete(block);
    block.release();
  }
  // 粒子、光柱随场景建立。普通街灯只靠 HDR 辉光与地面光池，不套光柱。
  // 光柱只给室内窗光（限制在房间轮廓内）和预设明确标记 shaft 的地标光束（日井天光、灯塔光束等）。
  function shaftReach(from,dir,room,max) {
    const slabs=room?.surfaces??[];
    if(!slabs.length) return max;
    // 房间轮廓取各层楼板外包；光柱止于窗下最近的一层楼板。
    const lo=[Infinity,Infinity],hi=[-Infinity,-Infinity];
    let floor=-Infinity;
    for(const b of slabs) {
      lo[0]=Math.min(lo[0],b.x0,b.x1);hi[0]=Math.max(hi[0],b.x0,b.x1);
      lo[1]=Math.min(lo[1],b.z0,b.z1);hi[1]=Math.max(hi[1],b.z0,b.z1);
      const inside=from.x>=Math.min(b.x0,b.x1)&&from.x<=Math.max(b.x0,b.x1)&&from.z>=Math.min(b.z0,b.z1)&&from.z<=Math.max(b.z0,b.z1);
      if((b.y??0)<=from.y && (inside || floor===-Infinity)) floor=Math.max(floor,b.y??0);
    }
    let reach=max;
    for(const [axis,i] of [['x',0],['z',1]]) {
      const d=dir[axis];
      if(Math.abs(d)<1e-4) continue;
      const t=((d>0?hi[i]-.15:lo[i]+.15)-from[axis])/d;
      reach=Math.min(reach,Math.max(0,t));
    }
    if(dir.y<-1e-4 && floor>-Infinity) reach=Math.min(reach,(from.y-floor)/-dir.y);
    return reach;
  }
  // 室内粒子限域：各层楼板外包盒内缩 0.35 m，垂向从最低地板到最高一层墙顶。
  function roomBounds(room) {
    const slabs=room?.surfaces??[];
    if(!slabs.length) return undefined;
    const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
    for(const b of slabs) {
      min[0]=Math.min(min[0],b.x0,b.x1);max[0]=Math.max(max[0],b.x0,b.x1);
      min[2]=Math.min(min[2],b.z0,b.z1);max[2]=Math.max(max[2],b.z0,b.z1);
      min[1]=Math.min(min[1],b.y??0);max[1]=Math.max(max[1],b.y??0);
    }
    const inset=.35;
    for(const i of [0,2]) {
      if(max[i]-min[i]>inset*2) {min[i]+=inset;max[i]-=inset;}
      else min[i]=max[i]=(min[i]+max[i])/2;
    }
    min[1]+=.02;max[1]+=Math.max(1,(room.clearance??2.7)+.15);
    return {min,max};
  }
  function buildFx(c) {
    clearFx();
    if(!hd.supported) return;
    let budget=quality==='compact'?200:600;
    const activeRoom=c.room&&{...c.room,surfaces:c.room.surfaces.filter(b=>roomVisible(c,b.floor))};
    const bounds=roomBounds(activeRoom);
    for(const kind of look.particles) {
      if(budget<=8) break;
      const p=createParticles(kind,{quality,budget,reduced:options.reduced,bounds});
      if(!p) continue;
      budget-=p.count;
      hd.layers.fx.add(p.points);fx.push(p);
    }
    if(!(look.shafts>0)) return;
    // 室内按亮度柔和衰减：暗室只余一缕，明室也保持通透。
    const roomGain=c.room?(['dark','pitch'].includes(c.lit)?.45:c.lit==='bright'?.85:.7):1;
    const night=!look.day&&!(c.room&&look.sky&&(.2126*look.sky[0]+.7152*look.sky[1]+.0722*look.sky[2])>.3);
    for(const s of chunk.lights) {
      const win=s.kind==='window';
      const marked=s.shaft===true;
      if(!(marked || (c.room && win))) continue;
      const from=s.point.clone();
      const dir=new T.Vector3(...(win?(s.direction??[0,-1,.6]):(s.direction??[0,-1,0]))).normalize();
      if(!win && !s.direction) from.y+=.1;
      const max=win?5.5:Math.min(6,Math.max(1.6,s.drop??3.2));
      const reach=shaftReach(from,dir,activeRoom,max);
      if(reach<.8) continue;
      const to=from.clone().addScaledVector(dir,reach);
      // 日光、暖灯取暖金琥珀；只有夜里的室内月窗用淡月蓝。
      const color=win?(c.room&&night?0x9fb2e6:0xffd9a3):s.color??0xffc27a;
      const intensity=(win?look.shafts:Math.min(.1,look.shafts))*roomGain*.8;
      const mesh=shaftMesh({from,to,radiusTop:win?.45:.2,radiusBottom:win?1.25:1.1,color,intensity},hd.shared);
      mesh.userData.shaftY=from.y;
      hd.layers.fx.add(mesh);fx.push(mesh);shafts.push(mesh);
    }
  }
  function draw(snapshot,data,frame) {
    const c=snapshot.cityScene,compact=frame.quality==='compact';
    const adaptive=frame.preference==='auto'?frame.level:0;
    const lod=frame.preference==='coarse'||adaptive>=4?0:frame.wide||(compact&&!frame.near)||adaptive>=2?1:2;
    const tier=qualityFor(frame);
    if(tier!==quality) {
      setQuality(tier);
      if(chunk) {hd.setPreset(look);adopt(chunk);buildFx(sceneData??c);}
    }
    const changed=!options || options.scene!==c || options.assets!==frame.assets || options.lod!==lod || options.reduced!==frame.reduced || !!chunk?.outdated?.();
    // 精模异步抵达后 outdated() 为真，按同一计划重装；refresh 供减动态档在资源就绪时补一次重绘。
    const next=changed?cityChunk(c,frame.assets,lod,snapshot.statData.time.weather,frame.reduced,chunk,frame.refresh):chunk;
    // 跨区路径的坐标已经换算到新区。只在横穿街口时保留出发区，收步即释放。
    const from=frame.cityWalk?.from;
    if(departing && (!from || from!==departing.source)) {
      drop(departing.chunk);departing=null;
    }
    options={scene:c,assets:frame.assets,lod,reduced:frame.reduced};
    if(next!==chunk) {
      if(chunk && from && from===sceneData && !departing) {
        departing={source:from,chunk};
        chunk.root.position.set(from.center.x-c.center.x,from.center.y-c.center.y-.018,from.center.z-c.center.z);
      } else if(chunk) drop(chunk);
      chunk=next;
      scene.add(chunk.root);
      sightWindow(chunk.root,foot,canopyMode,section,desk,balcony);
      renderer.shadowMap.enabled=lod===2;
      renderer.renderLists.dispose();
      const p=chunk.preset;
      look=lookFor(p,{room:!!c.room,lit:c.lit,weather:snapshot.statData.time.weather,time:p.id});
      hd.setPreset(look);
      // 室内剖面之外没有天空。沿用本城夜色，在地板边缘留暗部以便看清门槛。雾改由管线的高度雾计算。
      skyTone.set(c.room?0x0b0e17:p.sky);
      if(c.room) skyTone.lerp(new T.Color(p.fog),.016);
      // 俯瞰沙盘外沿不露天色（粉、橙的昏空会成为空底）。夜昏用深青夜空，日间用低饱和深灰蓝，略混本城雾色。
      wideTone.set(look.day?0x2b3441:0x0d121d).lerp(new T.Color(p.fog),look.day?.18:.12);
      scene.background=skyTone;
      scene.fog=null;
      sky.color.set(p.ambient);sky.groundColor.set(p.key);
      // 室内亮度来自灯池与窗光，环境光只做暖色偏移，不再抬强度。
      if(c.room && c.lit==='bright') {
        sky.color.lerp(new T.Color(0xffe4c2),.3);
        sky.groundColor.lerp(new T.Color(0x6a4a30),.3);
      }
      sun.color.set(p.key);
      adopt(chunk);
      buildFx(c);
      Object.assign(canvas.dataset,{lod,lighting:p.id,hooks:chunk.built.join(' '),block:chunk.root.name,hd2d:hd.supported?quality:'direct'});
    }
    const ratio=Math.min(devicePixelRatio||1,quality==='high'?1.5:quality==='mid'?1.25:1);
    if(w!==frame.w || h!==frame.h || renderer.getPixelRatio()!==ratio) {
      w=frame.w;h=frame.h;
      hd.resize(w,h,ratio);
    }
    if(data!==saved || revision!==frame.portraitRevision || sceneData!==c) {
      if(sceneData?.district!==c.district || sceneData?.building!==c.building) releaseFigures();
      saved=data;revision=frame.portraitRevision;sceneData=c;
      pickRoom=c.room?roomPicker(c):null;
      battle=data.cells;
      targets=battle.length?battle.map(point=>({point,tactical:point.tactical,name:'战术格 '+point.tactical})):cityTargets(c);
      for(const a of actorList) a.light.dispose();
      people.clear();actorList.length=0;
      for(const mark of [data.hero,...data.marks]) {
        const unit=figure(people,mark.action,mark.name,{id:mark.id,still:mark.still,lift:mark.lift});
        const shadows=new T.Group();
        people.add(shadows);
        actorList.push({unit,mark,shadows,light:litActor(unit,shadows)});
      }
    }
    focus=frame.player;
    // 俯瞰换沙盘底色并隐藏光柱，退出时恢复本城天色。
    scene.background=frame.wide&&!c.room?wideTone:skyTone;
    const {angle,lens,ms,reduced}=frame;
    const seconds=reduced?0:ms/1000;
    const dt=lastMs==null?1/60:Math.min(.25,Math.max(0,(ms-lastMs)/1000));
    lastMs=ms;
    const street=!c.room&&!battle.length;
    const mode=frame.wide?'wide':battle.length?'battle':c.room?'room':'street';
    let halfH;
    if(c.room&&mode!=='battle') {
      const view=roomFraming(c,focus,frame,framing,dt);
      halfH=view.halfH;
      aim.set(view.x,view.y,view.z);
    } else {
      framing.id=null;
      const depth=street?15:18,dx=Math.abs(Math.cos(angle)),dz=Math.abs(Math.sin(angle));
      halfH=frame.wide ? .60*Math.max((dx*c.width+dz*c.depth)*h/w,
        (dx*c.depth+dz*c.width)*Math.sin(1.01)+16):depth*(1-.48*lens)*.5*Math.max(1,Math.min(1.7,.96*h/w));
      if(frame.wide) aim.set(0,focus.y+3.5,0);
      else {
        aim.set(focus.x,focus.y+1.23,focus.z);
        if(street) aim.y+=1.65*(1-lens);
      }
    }
    const {elevation}=frameCamera(camera,{mode,angle,lens,aim,halfH,w,h,ms,reduced});
    foot.set(focus.x,focus.y,focus.z).applyMatrix4(camera.matrixWorldInverse);
    canopyMode.value=!c.room&&!frame.wide&&!battle.length?1:0;
    desk.set(0,0,0);
    const upper=c.room?.surfaces.find(b=>b.floor===1);
    const lower=upper&&c.floor>=0 ? 1-T.MathUtils.smoothstep(focus.y,.8,2.7) : 0;
    const below=lower?T.MathUtils.smoothstep(upper.z1-focus.z,-.81,3.1):0;
    if(upper) balcony.set(upper.x0-focus.x,upper.x1-focus.x,upper.z0-focus.z,upper.z1-focus.z);
    else balcony.set(0,0,0,0);
    section.set(c.room?1+below*3.2:0,focus.y,lower,Math.min(4.9,Math.max(2.57,halfH*.65)));
    // 沿行走轨迹取最近可交互面，避免动画刚开始就剖开终点远墙。
    if(c.room&&!battle.length) {
      let nearest=4.7;
      for(const {at,front} of [...c.room.zones,...c.room.slots]) {
        if(Math.abs(at.y-focus.y)>.33) continue;
        const distance=Math.hypot(focus.x-front.x,focus.z-front.z);
        if(distance>=nearest) continue;
        nearest=distance;
        desk.set(at.x,at.y,at.z).applyMatrix4(camera.matrixWorldInverse);
      }
    }
    const under=lower>.5&&inFootprint(upper,focus.x,focus.z);
    for(const mesh of shafts) mesh.visible=!frame.wide&&(!under||mesh.userData.shaftY<upper.y);
    viewProjection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    frustum.setFromProjectionMatrix(viewProjection);
    const p=chunk.preset;
    // 私用暗室与停灯室内仍沿用本城色板，明暗随规则投影和旅人实际持灯状态变化。
    const shaded=c.room&&['dark','pitch'].includes(c.lit);
    // 环境光上限：街景夜 0.45 / 昼 0.9，室内亮 0.35 / 暗 0.12（不再有 1.72、1.36 的过曝补光）。
    sky.intensity=Math.min(look.ambient,p.ambientIntensity*1.85);
    // 黄昏、夜间俯瞰：沙盘底色 wideTone 不动，只温和抬升城内屋脊（天光）与街心（灯池）的中间调。
    const wideLift=frame.wide&&!c.room&&!look.day?1:0;
    sky.intensity*=1+.4*wideLift;
    sun.intensity=p.keyIntensity*(shaded?.14:c.room?.6:1.9);
    sunAxis.fromArray(p.dir).normalize();
    sun.position.copy(aim).addScaledVector(sunAxis,68);
    sun.target.position.copy(aim);
    fitSun(sun,camera,aim,{ground:focus.y,mapSize:sun.shadow.mapSize.x,dir:sunAxis});
    const lantern=snapshot.statData.pack.lamp;
    const live=lantern.lit&&lantern.oilTicks>0;
    carried.set(focus.x,focus.y+1.3,focus.z);
    const activeLights=under?chunk.lights.filter(l=>l.point.y<upper.y):chunk.lights;
    rig.update(activeLights,aim,{look:{...look,lampGain:look.room?1:look.lampGain*(.6+.35*(p.lampBoost??1))*(1+.2*wideLift)},
      holder:live?carried:null,room:!!c.room,shaded,day:c.localHour>=8 && c.localHour<16,
      seconds,dt,frustum,ground:focus.y,reduced});
    const sharp=[];
    let nearestPerson=3.2*3.2;
    for(const {unit,mark,shadows,light} of actorList) {
      const hero=mark===data.hero,at=hero?focus:mark;
      shadows.visible=unit.visible=hero||!c.room||battle.length>0||
        (roomVisible(c,Math.floor(at.y/3))&&(!under||at.y<upper.y));
      if(!unit.visible) continue;
      unit.position.set(at.x,at.y+.035,at.z);
      if(canopyMode.value && !hero && mark.person && !unit.userData.sprite.userData.noPick) {
        const d2=(at.x-focus.x)**2+(at.y-focus.y)**2+(at.z-focus.z)**2;
        if(d2<=nearestPerson && frustum.containsPoint(unit.position)) {
          nearestPerson=d2;
          desk.set(at.x,at.y,at.z).applyMatrix4(camera.matrixWorldInverse);
        }
      }
      const walking=hero&&frame.cityWalk;
      const sample=unit.userData.sample({ms,azimuth:angle,yaw:walking?.direction??mark.direction??0,
        id:mark.id,lit:hero&&live,motion:walking?'walk':mark.guard?'guard':'idle',distance:walking?.distance,
        previous:frame.faces.get(mark.id),reduced,still:mark.still});
      frame.faces.set(mark.id,sample.face);
      light.update({camera,sun,hemi:sky,lights:rig.nearest(unit.position,4),look,occluders:[chunk.root],seconds:ms/1000,elevation});
      light.lit.userData.hd2d.hdDepthBias.value=battle.length?0:stairBias(c,at);
      // 主角与清晰带内的对话对象不受移轴虚化。
      if(hero || unit.position.distanceTo(focus)<6) sharp.push({point:unit.position,height:1.6});
    }
    for(const t of targets) {
      if(sharp.length>=8) break;
      if(Math.hypot(t.point.x-focus.x,t.point.z-focus.z)<5) sharp.push({point:t.point,height:1.2});
    }
    chunk.animate(seconds);
    departing?.chunk.animate(seconds);
    for(const water of waters.values()) water.sync();
    const pointScale=(h||1)*renderer.getPixelRatio()/(2*Math.tan(camera.fov*Math.PI/360));
    for(const item of fx) item.update?.(seconds,focus,pointScale);
    heroFocus.set(focus.x,focus.y+.9,focus.z);
    const lampShadowCalls=rig.prepass(renderer,scene,camera);
    const stats=hd.render(scene,camera,{seconds:ms/1000,focus:heroFocus,sharp,sun,ground:focus.y,lamps:rig.nearest(aim,8),reduced,wide:!!(frame.wide&&!c.room)});
    fxReport();
    return recordCost(canvas,{info:{render:stats,memory:renderer.info.memory}},
      {continuous:chunk.animated||(!reduced&&fx.some(f=>f.points)),blocks:1+Number(!!departing),lod,
        ...(lampShadowCalls?{lampShadowCalls}:{})});
  }
  function pick(x,y) {
    tracer.setFromCamera({x:x*2/w-1,y:1-y*2/h},camera);
    const hit=tracer.intersectObjects(actorList.filter(a=>a.unit.visible).map(a=>a.unit.userData.sprite),false)
      .find(({object})=>!object.userData.noPick && object.userData.layer!=='foreground');
    if(hit) {
      const {mark}=actorList.find(a=>a.unit.userData.sprite===hit.object);
      return {citizen:mark.id,name:mark.name,tactical:mark.tactical};
    }
    let best,dist=Infinity;
    for(const target of targets) {
      if(pickRoom&&!battle.length&&Math.abs(target.point.y-focus.y)>.1) continue;
      if(target.cityOp?.action==='stairs' && sceneData.at.y!==3*sceneData.floor) continue;
      const a=project(target.point),b=project({...target.point,y:target.point.y+1.1});
      const d=Math.hypot(x-a.x,Math.max(0,b.y-y,y-a.y));
      // 路口有快捷操作，但不能用门牌大小的竖直热区挡住脚下的头几级。
      const marker=target.cityOp?.action==='stairs'||target.cityOp?.action==='go';
      const distance=battle.length||marker?Math.hypot(x-a.x,y-a.y):d;
      if(distance<(marker?9:Math.max(15,Math.abs(b.y-a.y)*.82)) && distance<dist) {best=target;dist=distance;}
    }
    if(best) return best;
    // saved 与 sceneData 同帧更新。只向可走面投射，完全跳过合批网格中的框景和装饰。
    const at=(pickRoom??saved.ground.pick)(tracer.ray.origin,tracer.ray.direction);
    if(at) return {name:'走到这里',cityOp:{op:'city',action:'walk',x:at.x,y:at.y,z:at.z}};
    if(pickRoom) return;
    const q=tracer.ray.intersectPlane(new T.Plane(new T.Vector3(0,1,0),-focus.y),new T.Vector3());
    if(q) return {name:'走到这里',cityOp:{op:'city',action:'walk',x:Math.round(q.x),y:focus.y,z:Math.round(q.z)}};
  }
  function suspend() {
    clearFx();
    if(departing) drop(departing.chunk);
    if(chunk) drop(chunk);
    chunk=departing=saved=sceneData=options=null;targets=[];battle=[];
    framing.id=pickRoom=null;
    for(const a of actorList) a.light.dispose();
    actorList.length=0;people.clear();releaseFigures();renderer.renderLists.dispose();
  }
  return {draw,pick,project,suspend,lost:()=>renderer.getContext().isContextLost(),faceZones:()=>[],dispose(){
    suspend();
    rig?.dispose();hd?.dispose();rig=hd=null;quality=undefined;
    sun.shadow.dispose();renderer.dispose();
  }};
}
