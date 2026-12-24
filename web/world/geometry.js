import {group, box, cylinder, ring, torus, rod, shade, point, batch, rock, random} from './materials.js';
import {brass,iron,walnut,bark,cream,gilt,lantern,basket,bottle,furniture} from './models.js';
import {terrain,landscape,districts,nightGround} from './terrain.js';
import {touchSurfaces} from './scene-catalog.js';
import {furnishing,equipment,stakeMark} from './scene-assets/fittings.js';
import {passageParts} from './scene-assets/travel.js';
import {bindBuildingMaterials,fittedFloor,fittedWall,foundation,roomDetails,deskDetails,
  roomSteps,roomVisible,roomSlabs} from './scene-assets/building.js';
import {renderWildV4} from './landscape.js';
import {instantiate,disposeModel,kitRevision} from './scene-assets/models.js';
import {roomFloorAt,edgeLots,environmentFor,keyOf,rise,widthOf,depthOf,sides,yawFor,gridFor,stableCode} from './scene-assets/layout.js';
import {groundWorks,skin,disposeSkin} from './scene-assets/fabric.js';
import {waterfront} from './scene-assets/waterfront.js';
import {cityShadowRanges} from './scene-assets/city-kit-base.js';
import {streetHouses} from './scene-assets/streets.js';
import {mergeGeometries} from './hd2d/vendor/BufferGeometryUtils.js';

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
  const rise=scene.frame?.metre?1:.36;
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
function anchorModel(root,anchor,assets,sections,metres) {
  const holder=stakeMark(root,anchor,assets,sections);
  if(!metres||!holder) return;
  const {stake}=holder.userData;
  holder.position.y=stake.foot.y;
  holder.userData.wick.y=stake.foot.y+stake.lift;
  stake.grip.y=stake.foot.y+stake.base+.597*stake.scale;
}
export function makeDeck(root,space,angle,scene,selectable,frame,sections) {
  // 楼面与遮雨共用公开投影，路肩缓存由当前画质独立持有。
  const rise=scene.frame?.metre?1:.36;
  const env={...environmentFor(scene),rise};
  const assets=frame.fork(scene.frame?.scene??scene.here.id,scene.frame?.layout??'base',env.section,
    scene.frame?.layoutVersion??3,scene.frame?.fingerprint??'');
  frame.environment=env;
  frame.assets=assets;
  const anchor=scene.wilderness?.anchor;
  if (!env.allowed) {
    makeDarkPath(root,space,scene,selectable);
    if(scene.here.source==='stake' && anchor?.remaining>0) anchorModel(root,anchor,assets.fork(anchor.deck),sections,scene.frame?.metre);
    return;
  }
  // 正在桥上、廊中或梯段也要同时保留两岸、上下楼板和地基。
  // 摊位先占地再铺路肩，所有档位共用同一块净空。只排除种植，不向碰撞或天气表加假墙。
  env.wildV4=scene.frame?.metre&&renderWildV4(root,scene,assets,sections,
    {T,group,box,rod,batch,rock,instantiate,disposeModel,kitRevision});
  if(env.wildV4) {
    root.traverse(o=>{
      if(o.userData.layer===2||o.userData.layer==='foreground') {
        o.layers.set(2);o.userData.noPick=true;o.castShadow=false;
      }
    });
  } else {
    env.lots=edgeLots(scene,env);
    groundWorks(root,scene,env,assets,sections);
    districts(root,scene,env,frame,sections);
    waterfront(root,env,scene,assets,sections);
  }
  landscape(root,scene,env,assets,sections);
  const distant=scene.wilderness?.landmark;
  if(distant && !space.marks.some(m=>keyOf(m)===keyOf(distant.foot))) {
    const {foot,art,name,front}=distant;
    makeMark(root,{...foot,art,name,role:'landmark',front},
      {...scene,services:[],trouble:null},piece=>{piece.name=name;sections.push(piece);},frame);
  }
  if (!space.deck) {
    // 过阶时同样按公开边线铺露台、接栏。楼上物件仍在实际抵达后装配。
    for(const d of space.landings??[]) if(d.terrace&&!env.wildV4) {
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
  const attached=!env.wildV4||d.id==='hut';
  if(attached) floor(platform,d,scene.ground,deckArt,seed,env);
  if(attached) sides.forEach((side,i)=>{
    const wall=fittedWall(platform,d,side,scene,deckArt,env,seed+i);
    if(wall) {platform.add(wall);sections.push(wall);}
  });
  streetHouses(root,scene,env,deckArt,sections,selectable);
  roomDetails(platform,d,scene,env,deckArt,sections);
  if(anchor?.deck===d.id) anchorModel(root,anchor,deckArt,sections,scene.frame?.metre);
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
  if (env && (!env.allowed||env.wildV4)) return sections;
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
  const p=group(root,mark.x,mark.y*(scene.frame?.metre?1:rise),mark.z,Math.atan2(mark.front.x-mark.x,mark.front.z-mark.z));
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
import {hd2dCamera,frameCamera,streetShot,streetFocus,roomShot,wideShot} from './hd2d/camera.js';
import {lookFor} from './hd2d/look.js';
import {createLightRig,lightVisibility,cascadedSun,sunDirection} from './hd2d/lights.js';
import {adoptWater,isWater} from './hd2d/water.js';
import {createParticles} from './hd2d/particles.js';
import {shaftMesh,chainCompile} from './hd2d/volume.js';
import {litActor,SHADOW_LAYER} from './hd2d/sprite.js';

// 仅供旧档中没有 planV4 的整批室内外壳。街区与新版室内不替换材质。
function legacyRoomSection() {
  const origin=new T.Vector3(),street=new T.Vector3(),backdrop=new T.Vector3();
  const variants=[new Map(),new Map()],restore=[];
  function attach(mesh,back) {
    const src=mesh.material;
    if(!src?.isMeshStandardMaterial||isWater(mesh)) return;
    if(!back&&mesh.userData.model?.startsWith('street.streetLight.')) return;
    // 不更改共享贴图、投影或独立遮挡件的着色器。
    const copies=variants[Number(back)];
    if(!copies.has(src)) {
      const m=src.clone();
      m.defines={...src.defines};
      m.userData={finish:src.userData.finish,kind:src.userData.kind};
      for(const key of ['hdMacro','hdGrime','hdPuddle','hdSnow']) if(src[key]) m[key]=src[key];
      m.onBeforeCompile=src.onBeforeCompile.bind(src);
      m.customProgramCacheKey=src.customProgramCacheKey.bind(src);
      chainCompile(m,'city-section',shader=>{
        shader.uniforms.spOrigin={value:origin};
        shader.uniforms.spPlane={value:back?backdrop:street};
        shader.fragmentShader='uniform vec3 spOrigin, spPlane;\n'+shader.fragmentShader.replace('#include <clipping_planes_fragment>',`
          #include <clipping_planes_fragment>
          vec3 spDelta=-vViewPosition-spOrigin;
          float spHeight=dot(spDelta,viewMatrix[1].xyz);
          float spFront=dot(spDelta.yz,vec2(-viewMatrix[1].z,viewMatrix[1].y));
          if(spFront>spPlane.x && spHeight>spPlane.y+spFront*spPlane.z) discard;
        `);
      });
      copies.set(src,m);
    }
    mesh.material=copies.get(src);
    restore.push(()=>mesh.material=src);
  }
  return {
    attach,
    update(camera,foot,wide,aim) {
      origin.copy(wide?aim:foot).applyMatrix4(camera.matrixWorldInverse);
      // 旧室内俯瞰只剖掉面向相机的外壳。
      const m=camera.matrixWorld.elements;
      street.set(wide?1e4:1.35,.47,.73*m[9]/Math.max(.1,m[5]));
      backdrop.set(.15,wide?-1e4:-.24,0);
    },
    dispose() {
      for(const reset of restore) reset();
      restore.length=0;
      for(const copies of variants) {
        for(const m of copies.values()) m.dispose();
        copies.clear();
      }
    }
  };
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
    ...(c.districtLayout?.connections??[]).filter(a=>a.steps).map(a=>({width:a.width,path:a.steps.anchors})),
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

// 同室换层与转向时平滑跟随，换房间时不继承旧屋的世界坐标。
export function roomFraming(c,at,frame,state,dt) {
  const {room}=c,{angle,w,h,lens,wide,reduced}=frame;
  if(!wide && room.planV4) {
    const plan=room.planV4,floor=frame.cityWalk||c.floor==null?roomFloorAt(room,at.y):c.floor;
    const slabs=plan.slabs.filter(s=>s.floor===floor);
    const top=Math.max(...room.surfaces.filter(s=>roomVisible(c,s.floor)).map(s=>s.y));
    const roof=top<=-2.35?Math.min(0,top+3.2):top+3.4;
    const view=roomShot(plan,room,{angle,w,h,lens,floor,slabs,roof},at,state);
    const blend=state.id!==room.id||!state.view||reduced||!dt?1:1-Math.exp(-dt*12);
    state.moving=false;
    // 跟随脚点的平移立即生效。仅平滑构图偏移、换层和变焦，快速走动时不丢人。
    if(blend<1) for(const k of ['x','y','z','halfH','pitch']) {
      const prior=state.view[k]+(k==='halfH'||k==='pitch'?0:at[k]-state.foot[k]);
      if(Math.abs(view[k]-prior)<.001) continue;
      state.moving=true;
      view[k]=T.MathUtils.lerp(prior,view[k],blend);
    }
    (state.foot??=new T.Vector3()).copy(at);
    state.view=view;
    state.id=room.id;
    return view;
  }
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
  return {x:at.x+state.x,y:at.y+1.04,z:at.z+state.z,halfH:Math.min(4.75,state.height*.5*Math.max(1,.94*h/w))*(1-lens*.32)};
}

// 与 roomSteps 和 roomSlabs 同源。夹层悬挑仅在本层成为可拾取楼板，
// 楼上楼下都能命中整座相邻楼梯，包括第一跑背面、踏鼻立面与转台外角。
export function roomPicker(c) {
  const {room}=c,level=c.floor??roomFloorAt(room,c.at.y);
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


// 先排除视线段外的包围盒，再最小化到线段的距离，避免斜擦盒角时误剖。
export function capsuleOccludes(box,from,to,radius=1.2) {
  const delta=new T.Vector3().subVectors(to,from),probe=new T.Vector3();
  const d=t=>box.distanceToPoint(probe.copy(from).addScaledVector(delta,t));
  const expanded=box.clone().expandByScalar(radius);
  if(!expanded.intersectsBox(new T.Box3().setFromPoints([from,to]))) return false;
  let a=0,b=1;
  for(let i=0;i<16;i++) {
    const u=(2*a+b)/3,v=(a+2*b)/3;
    if(d(u)<d(v)) b=v;else a=u;
  }
  return d((a+b)/2)<=radius;
}

// 使用合批时的真实归属。街角器物、屋檐灯架与独立桥件都可能让视，
// 紧贴的两件即使顶点恰好相同也绝不能互相认领。
function streetShadowRanges(root,merged) {
  const shadows=root.children.find(o=>o.name==='静态投影');
  if(!shadows) return;
  for(const batch of shadows.children) {
    const ranges=cityShadowRanges(batch);
    if(!ranges) continue;
    const original=batch.geometry.index.array.slice();
    const items=ranges.map(({node,start},i)=>({
      node,indices:original.subarray(start,ranges[i+1]?.start)
    }));
    merged.push({batch,items,original});
  }
}

// 灯杆和街边小件保留各自的包围盒、灯号和遮挡判定。日照与灯影已经按格合批，
// 这里只共用静态、不透明的同一材质槽，让视变化时才重写可见实例。
function batchStreetPieces(root,parts) {
  const slots=new Map(),batches=[],solids=new Map(),merged=[];
  streetShadowRanges(root,merged);
  function shown(node) {
    for(let p=node;p&&p!==root;p=p.parent) if(!p.visible) return false;
    return true;
  }
  const inverse=root.matrixWorld.clone().invert();
  const identityMatrix=new T.Matrix4();
  // 纸灯坂、海商坡的成排町屋和商铺与聚落一样，静止檐墙、门框、窗扇共享材质。
  // 沿用逐户索引以保留独立让视，电车、招牌和楼内可动件始终留在自己的父组。
  const rowHouses=root.name.startsWith('gen.')||root.name==='yoimi.d.lantern_slope'||
    root.name==='ashport.d.merchant_terrace'||root.name==='blackwell.d.span5_bookstreet';
  for(const {node,kind,owner} of parts) {
    const house=rowHouses&&!owner&&kind==='lot'&&node.userData.lot;
    const fixed=house||!owner&&node.userData.staticScenery;
    if(!house) {
      if(kind!=='fixture'&&kind!=='lot'&&!(fixed&&kind==='bridge')) continue;
      if(!node.userData.cityBatch||!fixed&&!node.parent.name.startsWith('terrain-skin/')) continue;
    }
    node.traverseVisible(mesh=>{
      if(house) for(let p=mesh;p!==node;p=p.parent) {
        if(p.userData.moving||p.userData.cutKind) return;
      }
      if(!mesh.isMesh || (!fixed&&(mesh.isInstancedMesh||mesh.castShadow||!mesh.userData.noPick)) ||
        !mesh.material.isMeshStandardMaterial || mesh.isSkinnedMesh ||
        mesh.morphTargetInfluences || mesh.material.transparent || mesh.layers.mask!==1) return;
      const key=[mesh.material.id,mesh.receiveShadow,mesh.castShadow].join('/');
      const matrix=new T.Matrix4().multiplyMatrices(inverse,mesh.matrixWorld);
      if(!mesh.userData.model) {
        if(!fixed||mesh.isInstancedMesh||!mesh.geometry.index||!mesh.geometry.attributes.color||
          !mesh.name.startsWith('city/')||!house&&!matrix.equals(identityMatrix)) return;
        if(!solids.has(key)) solids.set(key,[]);
        solids.get(key).push({node,mesh,matrix});
        return;
      }
      if(mesh.instanceColor||mesh.morphTexture) return;
      const modelKey=mesh.geometry.id+'/'+key;
      if(!slots.has(modelKey)) slots.set(modelKey,[]);
      const list=slots.get(modelKey);
      if(mesh.isInstancedMesh) {
        for(let i=0;i<mesh.count;i++) {
          const local=new T.Matrix4();
          mesh.getMatrixAt(i,local);
          list.push({node,mesh,matrix:local.premultiply(matrix)});
        }
      } else list.push({node,mesh,matrix});
    });
  }
  // 柱架与灯串由多种原语组成，不能按同一网格实例化。只合并已经在街区
  // 坐标系烘焙好的同材质实体，保留各件的完整索引段。原投影代理仍随父件。
  for(const items of solids.values()) {
    if(items.length<2) continue;
    const geometry=mergeGeometries(items.map(({mesh,matrix})=>{
      if(matrix.equals(identityMatrix)) return mesh.geometry;
      const part=mesh.geometry.clone().applyMatrix4(matrix);
      // 各户的根只有平移和水平朝向。合批后墙根与檐口仍使用原来的世界标高。
      const bands=part.attributes.hdBands,y=matrix.elements[13];
      if(bands&&y) for(let i=0;i<bands.count;i++) bands.setXY(i,bands.getX(i)+y,bands.getY(i)+y);
      return part;
    }));
    if(!geometry) continue;
    const {mesh}=items[0],batch=new T.Mesh(geometry,mesh.material);
    batch.name=mesh.name;
    batch.castShadow=mesh.castShadow;
    batch.receiveShadow=mesh.receiveShadow;
    batch.raycast=()=>{};
    geometry.computeBoundingSphere();
    const indices=geometry.index.array.slice();
    let start=0;
    for(const item of items) {
      item.mesh.visible=false;
      const end=start+item.mesh.geometry.index.count;
      item.indices=indices.subarray(start,end);
      start=end;
    }
    root.add(batch);
    merged.push({items,batch});
  }
  for(const items of slots.values()) {
    if(items.length<2||items.every(item=>item.mesh===items[0].mesh)) continue;
    const {mesh}=items[0];
    const batch=new T.InstancedMesh(mesh.geometry,mesh.material,items.length);
    batch.name=mesh.name;
    batch.userData={...mesh.userData};
    batch.castShadow=mesh.castShadow;
    batch.receiveShadow=mesh.receiveShadow;
    batch.raycast=()=>{};
    items.forEach(({mesh,matrix},i)=>{
      batch.setMatrixAt(i,matrix);
      mesh.visible=false;
    });
    batch.computeBoundingSphere();
    root.add(batch);
    batches.push({batch,items});
  }
  return {
    update() {
      for(const {batch,items} of merged) {
        const geometry=batch.geometry;
        let count=0;
        for(const {node,indices} of items) if(shown(node)) {
          geometry.index.array.set(indices,count);
          count+=indices.length;
        }
        geometry.setDrawRange(0,count);
        geometry.index.needsUpdate=true;
      }
      for(const {batch,items} of batches) {
        let count=0;
        for(const {node,matrix} of items) if(shown(node)) batch.setMatrixAt(count++,matrix);
        batch.count=count;
        batch.instanceMatrix.needsUpdate=true;
      }
    },
    dispose() {
      for(const {batch,items,original} of merged) {
        if(original) {
          batch.geometry.index.array.set(original);
          batch.geometry.index.needsUpdate=true;
          batch.geometry.setDrawRange(0,Infinity);
          continue;
        }
        batch.removeFromParent();
        batch.geometry.dispose();
        for(const {mesh} of items) mesh.visible=true;
      }
      merged.length=0;
      for(const {batch,items} of batches) {
        batch.removeFromParent();
        batch.dispose();
        for(const {mesh} of items) mesh.visible=true;
      }
      batches.length=0;
    }
  };
}

export function cutawayRig(root,{street=false,room,lod}={}) {
  root.updateWorldMatrix(true,true);
  const parts=[],banks=[],section=!street&&room&&!room.planV4?legacyRoomSection():null;
  const groundAt=street?root.children.find(node=>node.userData.groundAt)?.userData.groundAt:undefined;
  const hiddenSlabs=new Set(),hiddenLamps=new Set(),fixtures=[],byLamp=new Map();
  const previous=new T.Vector3().setFromMatrixPosition(root.matrixWorld);
  const offset=new T.Vector3(),near=new T.Vector3(),chest=new T.Vector3(),other=new T.Vector3();
  const axis=new T.Vector3(),center=new T.Vector3(),point=new T.Vector3(),view=new T.Box2();
  const expanded=new T.Box3(),ray=new T.Ray(),contact=new T.Vector3();
  const slabs=room?.planV4?.slabs??[];
  const stages=slabs.filter(s=>s.kind==='stage').map(s=>{
    const center=new T.Vector3();
    for(const p of s.outline) center.add(point.set(p.x,s.y+1,p.z));
    return center.divideScalar(s.outline.length);
  });
  function collect(node,owner) {
    // 接岸父组由 overlap() 管理，仍要进入它逐间检查代画岸屋和高台。
    // 地床、道路和长阶没有标记，连同所有子网格保持原有材质与可见性。
    const bank=node.name?.startsWith('far-bank/');
    if(bank) banks.push({node,visible:true});
    const frame=!owner&&node.layers.mask===4&&!node.userData.terrainShell;
    const kind=bank?null:node.userData.cutKind??(frame?'frame':null);
    if(kind) {
      const bounds=new T.Box3().setFromObject(node);
      if(!bounds.isEmpty()) {
        const backdrop=node.userData.layer==='backdrop'||node.layers.mask===8;
        const id=street&&kind==='fixture'&&node.userData.lightId;
        const linked=id&&byLamp.get(id);
        const deck=kind==='bridge'&&(node.name.startsWith('bridge/')||node.name.startsWith('lift-approach/'));
        const part={node,bounds,kind,owner,backdrop,deck,hidden:false};
        // 灯杆、托架可能由两处装配。灯号相同且同属一个父件时只作一次决定。
        if(linked&&linked.owner===owner) {
          linked.bounds.union(bounds);
          part.linked=linked;
        } else if(id) byLamp.set(id,part);
        owner=part;
        parts.push(owner);
      }
    } else if(section&&!owner&&node.isMesh) {
      section.attach(node,node.layers.mask===8||node.userData.layer==='backdrop');
    }
    for(const child of node.children) collect(child,owner);
  }
  collect(root,null);
  // 扶手和吊索可先于桥板、梯跑装配。先结算承重组，再判附件自身的视线。
  // 桥跨退场时带走附件，附件退场时保留脚下的桥。
  const decks=new Map(parts.filter(p=>p.deck).map(p=>[p.node.name,p]));
  if(decks.size) {
    for(const part of parts) {
      const support=part.node.userData.bridgeSupport;
      if(support) part.support=decks.get('bridge/'+support);
    }
    parts.sort((a,b)=>Number(!a.deck)-Number(!b.deck));
  }
  // 伸出街面的托梁与桥屋共享显隐。按宅地编号认领，保持原来的逐材质合批。
  if(street&&parts.some(p=>p.node.userData.lotSupport)) {
    const houses=new Map(parts.filter(p=>p.node.userData.lot).map(p=>[p.node.userData.lot.owner,p]));
    for(const part of parts) if(part.node.userData.lotSupport) part.linked=houses.get(part.node.userData.lotSupport);
    parts.sort((a,b)=>Number(!!a.node.userData.lotSupport)-Number(!!b.node.userData.lotSupport));
  }
  // 室内平面只在本栋让视后露出，排在街屋之后结算。
  if(street&&parts.some(p=>p.kind==='plan')) {
    const houses=new Map(parts.filter(p=>p.node.userData.lot).map(p=>[p.node.userData.lot.owner,p]));
    for(const part of parts) if(part.kind==='plan') part.house=houses.get(part.node.userData.planOf);
    parts.sort((a,b)=>Number(a.kind==='plan')-Number(b.kind==='plan'));
  }
  // 坡道护栏沿线分批，短跨可能只有两根横杆，立柱分在相邻两批。
  // 先结算带柱跨。两端都让开时，横杆随柱退出，避免半空留下两条黑线。
  if(street) {
    const rails=new Map();
    for(const p of parts) if(p.kind==='bridge'&&p.node.name.startsWith('handrail/'))
      rails.set(p.node.name,p);
    const hasPost=p=>p.bounds.max.y-p.bounds.min.y>=1.2;
    let linked=false;
    for(const [name,p] of rails) {
      if(hasPost(p)) continue;
      const i=name.lastIndexOf('/')+1,section=name.slice(0,i),n=Number(name.slice(i));
      const left=rails.get(section+(n-1)),right=rails.get(section+(n+1));
      if(left&&right&&hasPost(left)&&hasPost(right)) {
        p.railEnds=[left,right];
        linked=true;
      }
    }
    if(linked) parts.sort((a,b)=>Number(!!a.railEnds)-Number(!!b.railEnds));
  }
  const pieces=street&&lod!=null?batchStreetPieces(root,parts):null;

  // 投影至 [-1,1]，只累计在屏幕内的包围矩形。跨近裁面的框景保守地整体退场。
  function coverage(box,camera) {
    view.makeEmpty();
    const {min,max}=box;
    const scale=camera.projectionMatrix.elements[5];
    let clipped=false;
    for(let i=0;i<8;i++) {
      point.set(i&1?min.x:max.x,i&2?min.y:max.y,i&4?min.z:max.z).applyMatrix4(camera.matrixWorldInverse);
      if(-point.z<camera.near) {clipped=true;continue;}
      const k=scale/-point.z;
      point.x*=k/camera.aspect;point.y*=k;
      view.expandByPoint(point);
    }
    if(view.isEmpty()) return 0;
    if(clipped) return 1;
    view.min.clampScalar(-1,1);view.max.clampScalar(-1,1);
    return (view.max.x-view.min.x)*(view.max.y-view.min.y)/4;
  }
  const central=(pad=0)=>view.min.x<.54+pad&&view.max.x>-.54-pad&&view.min.y<.53+pad&&view.max.y>-.53-pad;
  // 两个街区过渡时共用一个额度。用裁到屏幕内的包围矩形上界，重叠也重复计入。
  function rejectForeground(p,camera,budget) {
    const area=coverage(p.bounds,camera);
    if(area<=0) return false;
    if(central(p.hidden?.06:.02)||budget.area+area>.15) return true;
    budget.area+=area;
    return false;
  }
  // 精灵按俯角补偿站姿高度（见 litSpriteMaterial）。陡坡、高台也要留出头顶。
  let head=1.8;
  function blocksBody(box,eye,body,radius) {
    expanded.copy(box).expandByVector(point.set(radius,0,radius));
    expanded.min.y-=head-.9;
    expanded.max.y+=.84;
    ray.origin.copy(eye);
    ray.direction.subVectors(body,eye).normalize();
    return expanded.containsPoint(eye)||expanded.containsPoint(body)||
      !!ray.intersectBox(expanded,contact)&&contact.distanceToSquared(eye)<=body.distanceToSquared(eye);
  }
  function hide(p,cut) {
    if(cut) {
      if(!p.hidden) p.wasVisible=p.node.visible;
      p.node.visible=false;
    } else if(p.hidden) p.node.visible=p.wasVisible;
    p.hidden=cut;
  }
  // 按相机是否越过内墙面判断。斜看门口时，两面近墙连同低于脚面的墙裙一起退出。
  function frontWall(p,eye) {
    const {min,max}=p.bounds;
    // 同向墙跨、门楣和房外剪影共用实际墙线，不能随外景进深各自退场。
    const size=room?.planV4?.size;
    if(size) {
      const x=eye.x-previous.x,z=eye.z-previous.z;
      switch(p.node.userData.wall) {
        case 'S':return z>=size[1]/2-.35;
        case 'N':return z<=-size[1]/2+.35;
        case 'E':return x>=size[0]/2-.35;
        case 'W':return x<=-size[0]/2+.35;
      }
    }
    switch(p.node.userData.wall) {
      case 'S':return eye.z>=min.z-.06;
      case 'N':return eye.z<=max.z+.06;
      case 'E':return eye.x>=min.x-.06;
      case 'W':return eye.x<=max.x+.06;
      default:return capsuleOccludes(p.bounds,chest,eye);
    }
  }
  return {
    groundAt,
    cutSpans:new Set([...decks.keys()].filter(name=>name.startsWith('bridge/')).map(name=>name.slice(7))),
    framing:parts.some(p=>p.kind==='frame'||p.kind==='beam'),
    update(camera,foot,dt,reduced,wide,target,aim=foot,budget={area:0}) {
      section?.update(camera,foot,wide,aim);
      hiddenSlabs.clear();hiddenLamps.clear();fixtures.length=0;
      chest.copy(foot);chest.y+=.9;
      if(target) {other.copy(target);other.y+=.92;}
      axis.setFromMatrixColumn(camera.matrixWorld,2);
      near.copy(axis);near.y=0;
      head=Math.max(1.8,1.16/Math.max(.5,near.length()));
      near.normalize();
      // 过街时出发区的根会平移一次，沿用原包围盒与同一套遮挡规则。
      root.getWorldPosition(offset).sub(previous);
      previous.add(offset);
      const shifted=offset.lengthSq()>0;
      // 跨区装卸会让整块代画岸离场，即使镜头和所有剖切组保持不动。
      let piecesChanged=false;
      for(const bank of banks) if(bank.node.visible!==bank.visible) {
        bank.visible=bank.node.visible;
        piecesChanged=true;
      }
      for(const p of parts) {
        const {kind,bounds,node}=p;
        if(shifted) bounds.translate(offset);
        const frame=kind==='frame'||kind==='beam';
        let cut=false;
        // 高出脚面的平面会重新挡住下层的人，随整栋一起撤去。
        if(kind==='plan') cut=wide||!p.house?.hidden||!!p.owner?.hidden||node.userData.base+offset.y>foot.y+.45;
        else if(p.linked) cut=p.linked.hidden;
        else if(p.owner?.hidden||p.railEnds?.every(end=>end.hidden)) cut=true;
        // 登梯时即使上层楼板退出，脚下的折梯仍须保留。
        else if(p.support?.hidden&&!(p.deck&&node.name==='bridge/'+budget.surface)) cut=true;
        else if(kind==='roomWall') cut=frontWall(p,camera.position);
        else if(kind==='ceiling') cut=wide||camera.position.y>=bounds.min.y-.15;
        else if(frame) cut=wide||rejectForeground(p,camera,budget);
        else if(street&&wide&&p.backdrop&&kind==='lot') {
          // 俯瞰井壁、林冠只撤去朝镜头的段落，保留远岸和两翼。
          bounds.getCenter(center).sub(aim);
          const side=Math.abs(center.x*near.z-center.z*near.x);
          cut=near.dot(center)>.84*side&&bounds.max.y>aim.y;
        } else if(!wide&&street) {
          const {min,max}=bounds;
          bounds.getCenter(center).sub(chest);
          const facing=near.dot(center);
          const front=(near.x>0?max.x:min.x)*near.x+(near.z>0?max.z:min.z)*near.z-near.dot(chest);
          // 只豁免承重面与同高接缝。独立挂梁、门拱、桥台不能因紧贴脚点而豁免。
          const deck=p.deck&&(node.name==='bridge/'+budget.surface||
            min.y<=foot.y+.15&&max.y<foot.y+1.5||bounds.distanceToPoint(foot)<.2&&
              (!budget.surface||node.name.startsWith('lift-approach/')||max.y<foot.y+1.65));
          const pad=p.hidden?.13:0;
          if(!deck&&max.y>foot.y+.1) {
            // 异形墙的中心可能在身后，前缘仍然截住头胸。先判视线，再按中心限制虚化带。
            cut=front>-.08-pad&&blocksBody(bounds,camera.position,chest,(kind==='fixture'?.45:.64)+pad);
            if(!cut&&target&&front>near.dot(other)-near.dot(chest)+.12&&!bounds.containsPoint(other))
              cut=blocksBody(bounds,camera.position,other,.46+pad);
            // 进入近景虚化带的建筑、桥墩和灯架与专用框景共享画面边缘。
            // 通到脚边的实桥不按前景裁，头顶的桥面仍按视线整跨退出。
            // 斜对镜头的宅地，近侧墙面可能已进入虚化带，屋心仍在清晰带内。
            // 从屋心向前缘取四分之一，最多提前一米。不改变脚下桥面和街道。
            const lead=node.userData.lot?Math.min(1,(front-facing)*.25):0;
            if(!cut&&facing+lead>1-pad&&(kind!=='bridge'||max.y>foot.y+1.65)) {
              center.y=Math.max(0,center.y);
              if(axis.dot(center)+lead*axis.dot(near)>3.1-pad) cut=rejectForeground(p,camera,budget);
            }
          }
          // 坞闸等低矮整件可能仅遮住画底，既不压角色，也未进入虚化带。
          // 仅处理完全在脚点近侧的非承重组。背向、俯瞰、桥跨及其附件照常保留。
          if(!cut&&kind==='lot'&&!p.support&&facing>1-pad&&2*facing-front>.36-pad&&
             coverage(bounds,camera)>(p.hidden?.21:.24)&&view.min.y<-.94&&view.max.x-view.min.x>1.1)
            cut=true;
        } else if(!wide&&bounds.max.y>foot.y+.16&&!(p.deck&&bounds.distanceToPoint(foot)<.32)) {
          const {min,max}=bounds;
          const front=(near.x>0?max.x:min.x)*near.x+(near.z>0?max.z:min.z)*near.z-near.dot(chest);
          const pad=p.hidden?.14:0;
          const radius=(kind==='fixture'?.57:kind==='partition'?.64:1.08)+pad;
          // 纵深在角色之后的屋子照常绘制。巨物擦过画心时提前整组退出，避免只留下飞檐。
          cut=front>-.1-pad&&blocksBody(bounds,camera.position,chest,radius);
          if(kind==='upper'&&!cut) cut=stages.some(p=>p.y<node.userData.levelY&&
            capsuleOccludes(bounds,p,camera.position,.8));
          if(!cut&&target&&front>near.dot(other)-near.dot(chest)+.12&&!bounds.containsPoint(other))
            cut=capsuleOccludes(bounds,other,camera.position,.65);
          if(!cut&&kind==='lot'&&front>2&&near.dot(bounds.getCenter(point).sub(chest))>1)
            cut=coverage(bounds,camera)>.18&&central();
        }
        if(cut&&kind==='upper'&&node.userData.slab) hiddenSlabs.add(node.userData.slab);
        if(cut!==p.hidden) piecesChanged=true;
        if(cut&&node.userData.lightId) hiddenLamps.add(node.userData.lightId);
        else if(cut&&kind==='fixture') {
          if(node.name) hiddenLamps.add(node.name);
          fixtures.push(bounds);
        }
        hide(p,cut);
      }
      if(piecesChanged) pieces?.update();
      // 同一块夹层的楼板、栏杆、附属家具与吊具可能分开合批。
      if(hiddenSlabs.size) {
        for(const slab of slabs) if(slab.kind==='landing'&&
          slabs.some(s=>s.floor===slab.floor&&(s.kind==='mezzanine'||s.kind==='stage')&&hiddenSlabs.has(s.id)))
          hiddenSlabs.add(slab.id);
        for(const p of parts) if(hiddenSlabs.has(p.node.userData.slab)) hide(p,true);
      }
      return false;
    },
    floorVisible(floor) {
      return !slabs.length||!hiddenSlabs.size||slabs.some(s=>s.floor===floor&&!hiddenSlabs.has(s.id));
    },
    lightVisible(spec) {
      if(hiddenLamps.has(spec.id)||hiddenSlabs.has(spec.slab)) return false;
      for(let node=spec.ownerNode;node;node=node.parent) if(!node.visible) return false;
      if(spec.point&&fixtures.some(box=>box.distanceToPoint(spec.point)<=.35)) return false;
      return true;
    },
    dispose() {
      pieces?.dispose();
      for(const p of parts) hide(p,false);
      parts.length=fixtures.length=0;hiddenLamps.clear();hiddenSlabs.clear();byLamp.clear();
      section?.dispose();
    }
  };
}

export function cityView(canvas) {
  const renderer=new T.WebGLRenderer({canvas,antialias:false,alpha:false,powerPreference:'high-performance'});
  const camera=hd2dCamera();
  const scene=new T.Scene(),people=new T.Group(),aim=new T.Vector3();
  const sky=new T.HemisphereLight(),sun=new T.DirectionalLight();
  const tracer=new T.Raycaster();
  tracer.layers.set(0);
  scene.add(sky,sun,sun.target,people);
  const cascades=cascadedSun(scene,sun),terrainShot={};
  sun.castShadow=true;
  // 精灵阴影代理只在阴影层，主镜头看不到。
  sun.shadow.camera.layers.enable(SHADOW_LAYER);
  Object.assign(sun.shadow,{normalBias:.02,bias:-.0002,radius:3});
  renderer.shadowMap.type=T.PCFShadowMap;
  const actorList=[],projected=new T.Vector3(),carried=new T.Vector3(),heroFocus=new T.Vector3();
  const frustum=new T.Frustum(),viewProjection=new T.Matrix4(),sunAxis=new T.Vector3();
  const waters=new Map(),fx=[],shafts=[];
  const skyTone=new T.Color(),wideTone=new T.Color(),framing={};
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
  // 先摘树并撤掉水面代理，替换帧取得着色器程序引用后再销毁旧材质。
  // 这样换档或过街时不会反复编译整套 GLB、剖切和级联变体。
  const retired=[];
  function detach(block) {
    block.root.removeFromParent();
    block.roomShadow?.removeFromParent();
    waters.get(block)?.dispose();waters.delete(block);
    retired.push(block);
  }
  function releaseRetired() {
    for(const block of retired) {
      block.cutaway?.dispose();
      block.release();
    }
    retired.length=0;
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
      mesh.userData.source=s;
      hd.layers.fx.add(mesh);fx.push(mesh);shafts.push(mesh);
    }
  }
  function draw(snapshot,data,frame) {
    const c=snapshot.cityScene,compact=frame.quality==='compact';
    const adaptive=frame.preference==='auto'?frame.level:0;
    const lod=frame.preference==='coarse'||adaptive>=4?0:frame.wide||(compact&&!frame.near)||adaptive>=2?1:2;
    const tier=qualityFor(frame),tierChanged=tier!==quality;
    if(tierChanged) {
      setQuality(tier);
      if(chunk) {hd.setPreset(look);adopt(chunk);buildFx(sceneData??c);}
    }
    const changed=!options || options.scene!==c || options.assets!==frame.assets || options.lod!==lod || options.reduced!==frame.reduced || !!chunk?.outdated?.();
    // 精模异步抵达后 outdated() 为真，按同一计划重装；refresh 供减动态档在资源就绪时补一次重绘。
    const next=changed?cityChunk(c,frame.assets,lod,snapshot.statData.time.weather,frame.reduced,chunk,frame.refresh):chunk;
    // 跨区路径的坐标已经换算到新区。只在横穿街口时保留出发区，收步即释放。
    const from=frame.cityWalk?.from;
    if(departing && (!from || from!==departing.source)) {
      detach(departing.chunk);departing=null;
    }
    options={scene:c,assets:frame.assets,lod,reduced:frame.reduced};
    const replaced=next!==chunk;
    if(replaced) {
      if(chunk && from && from===sceneData && !departing) {
        departing={source:from,chunk};
        chunk.root.position.set(from.center.x-c.center.x,from.center.y-c.center.y-.018,from.center.z-c.center.z);
      } else if(chunk) detach(chunk);
      chunk=next;
      cascades.bind(chunk.root);
      chunk.cutaway=cutawayRig(chunk.root,{street:!c.room,room:c.room,lod});
      // 入场前完成所有材质替换。水面代理另挂管线层，原网格仍归街区持有。
      scene.add(chunk.root);
      if(chunk.roomShadow) scene.add(chunk.roomShadow);
      renderer.shadowMap.enabled=lod>0;
      renderer.renderLists.dispose();
      const p=chunk.preset;
      look=lookFor(p,{room:!!c.room,lit:c.lit,weather:snapshot.statData.time.weather,time:chunk.timeOfDay});
      const district=c.districtLayout?.id??c.district;
      const cavern=p.cavern||p.hd2d?.cavern||c.cityId==='mornhall'&&!/(^|\.)surface_fort$/.test(district);
      const fog=new T.Color().setRGB(...look.fog.color,T.SRGBColorSpace);
      if(cavern) {
        // 围岩、远雾、水面反射使用同一暗窟色。旧预设的露天色不应透过洞顶剖面。
        const peak=Math.max(fog.r,fog.g,fog.b);
        if(peak>.065) fog.multiplyScalar(.065/peak);
        look.fog.color=fog.clone().convertLinearToSRGB().toArray();
        skyTone.copy(fog).lerp(new T.Color(0x09101c),.25);
        look.sky=skyTone.clone().convertLinearToSRGB().toArray();
        wideTone.copy(skyTone);
      } else {
        skyTone.set(p.sky).lerp(fog,.32);
        wideTone.set(look.day?0x2b3441:0x0d121d).lerp(fog,look.day?.18:.12);
      }
      if(c.room) {
        // 与外街最远一排屋脊共用本城的暗色。只处理地面尽头的底色，保留原有窗光与雾。
        const bed=chunk.root.getObjectByName('room-street-bed');
        const tone=bed?.userData.streetTone??0x393953;
        skyTone.set(tone).multiplyScalar(look.dark ? .035 : look.phase==='night' ? .065 : .11);
      }
      hd.setPreset(look);
      scene.background=skyTone;
      scene.fog=null;
      sky.color.set(cavern?p.ambient??0x9db6d3:0x9fb4d8);
      sky.groundColor.set(cavern?0x454156:0x5a4a3a);
      // 聚落窄巷的背阳木墙主要靠天光和街面的漫反射。保留直射光的方向与窗灯曝光。
      if(c.generated && !c.room && !cavern && look.day && c.lit==='bright') {
        const bounce=look.phase==='noon'?1:.42;
        sky.color.lerp(new T.Color(0xc2d6f7),bounce);
        sky.groundColor.lerp(new T.Color(0xe7c9a6),bounce);
        look.ambient*=1+.46*bounce;
        look.water={...look.water,glint:.065,wave:.76,chroma:.82};
      }
      // 室内亮度来自灯池与窗光，环境光只做暖色偏移，不再抬强度。
      if(c.room && c.lit==='bright') {
        sky.color.lerp(new T.Color(0xffe4c2),.3);
        sky.groundColor.lerp(new T.Color(0x6a4a30),.3);
      }
      sun.color.set(look.solar.key);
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
    const mode=frame.wide?'wide':battle.length?'battle':c.room?'room':'street';
    let halfH,pitch=0;
    if(c.room&&mode!=='battle') {
      const view=roomFraming(c,focus,frame,framing,dt);
      halfH=view.halfH;pitch=view.pitch??0;
      aim.set(view.x,view.y,view.z);
    } else if(mode==='street') {
      framing.id=null;
      const shot=streetShot(terrainShot,data.ground,focus,frame,chunk.cutaway.groundAt,chunk.cutaway.cutSpans);
      halfH=shot.halfH;pitch=shot.pitch;
      aim.set(shot.x,shot.y,shot.z);
    } else if(frame.wide&&data.ground.layout) {
      const shot=wideShot(data.ground,frame);
      aim.copy(shot.center);
      halfH=shot.halfH;
    } else {
      framing.id=null;
      const dx=Math.abs(Math.cos(angle)),dz=Math.abs(Math.sin(angle));
      halfH=frame.wide ? .60*Math.max((dx*c.width+dz*c.depth)*h/w,
        (dx*c.depth+dz*c.width)*Math.sin(1.01)+16):9*(1-.48*lens)*Math.max(1,Math.min(1.7,.96*h/w));
      if(frame.wide) aim.set(0,focus.y+3.5,0);
      else {
        aim.set(focus.x,focus.y+1.23,focus.z);
      }
    }
    const {elevation}=frameCamera(camera,{mode,angle,lens,aim,halfH,pitch,w,h,ms,reduced});
    if(mode==='street') look.dof.sharpNear=streetFocus(camera,focus);
    viewProjection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    frustum.setFromProjectionMatrix(viewProjection);
    const upper=c.room?.surfaces.find(b=>b.floor===1&&!c.room.planV4);
    const under=upper&&c.floor>=0&&focus.y<1.75&&inFootprint(upper,focus.x,focus.z);
    // 交互面与近旁对话者也按整组让视，目标本身所在的部件保留。
    let target;
    if(mode==='room') {
      let nearest=4.7;
      for(const {at,front} of [...c.room.zones,...c.room.slots]) {
        if(Math.abs(at.y-focus.y)>.33) continue;
        const distance=Math.hypot(focus.x-front.x,focus.z-front.z);
        if(distance<nearest) {nearest=distance;target=at;}
      }
    } else if(mode==='street') {
      let nearest=3.2*3.2;
      for(const {mark,unit} of actorList) {
        if(!mark.person||unit.userData.sprite.userData.noPick) continue;
        const d2=(mark.x-focus.x)**2+(mark.y-focus.y)**2+(mark.z-focus.z)**2;
        if(d2<=nearest&&frustum.containsPoint(projected.copy(mark))) {nearest=d2;target=mark;}
      }
    }
    chunk.animate(seconds);
    departing?.chunk.animate(seconds);
    const heroSupport=battle.length?undefined:data.ground.walk?.(focus,frame.cityWalk?undefined:data.ground.layer);
    const foreground={area:0,surface:heroSupport?.surface};
    chunk.cutaway.update(camera,focus,dt,reduced,frame.wide,target,aim,foreground);
    departing?.chunk.cutaway.update(camera,focus,dt,reduced,frame.wide,target,aim,foreground);
    for(const mesh of shafts) mesh.visible=!frame.wide&&(!under||mesh.userData.shaftY<upper.y)
      &&chunk.cutaway.lightVisible(mesh.userData.source);
    const p=chunk.preset;
    // 私用暗室与停灯室内仍沿用本城色板，明暗随规则投影和旅人实际持灯状态变化。
    const shaded=c.room&&['dark','pitch'].includes(c.lit);
    sky.intensity=look.ambient;
    sun.intensity=look.solar.intensity*(shaded?.14:c.room?.6:1);
    sunDirection(p.dir,look.solar.altitude,sunAxis);
    sun.position.copy(aim).addScaledVector(sunAxis,68);
    sun.target.position.copy(aim);
    cascades.fit(camera,aim,sunAxis);
    const lantern=snapshot.statData.pack.lamp;
    const live=lantern.lit&&lantern.oilTicks>0;
    carried.set(focus.x,focus.y+1.3,focus.z);
    const activeLights=chunk.lights.filter(l=>(!under||l.point.y<upper.y)&&chunk.cutaway.lightVisible(l));
    rig.update(activeLights,aim,{look:look.room?look:{...look,lampGain:look.lampGain*(.6+.35*(p.lampBoost??1))},
      holder:live?carried:null,room:!!c.room,shaded,day:c.localHour>=8 && c.localHour<16,
      seconds,dt,frustum,ground:focus.y,reduced,visible:lightVisibility(data.ground,c.room,focus)});
    const sharp=[];
    for(const {unit,mark,shadows,light} of actorList) {
      const hero=mark===data.hero,at=hero?focus:mark;
      const floor=c.room&&roomFloorAt(c.room,at.y);
      shadows.visible=unit.visible=hero||!c.room||battle.length>0||
        (roomVisible(c,floor)&&chunk.cutaway.floorVisible(floor)&&(!under||at.y<upper.y));
      if(!unit.visible) continue;
      const support=hero?heroSupport:battle.length?undefined:data.ground.walk?.(at);
      unit.position.set(at.x,(support?.y??at.y)+.035,at.z);
      const walking=hero&&frame.cityWalk;
      const sample=unit.userData.sample({ms,azimuth:angle,yaw:walking?.direction??mark.direction??0,
        id:mark.id,lit:hero&&live,motion:walking?'walk':mark.guard?'guard':'idle',distance:walking?.distance,
        previous:frame.faces.get(mark.id),reduced,still:mark.still});
      frame.faces.set(mark.id,sample.face);
      light.update({camera,sun,hemi:sky,support,lights:rig.nearest(unit.position,4),look,occluders:[chunk.root],seconds:ms/1000,elevation});
      light.lit.userData.hd2d.hdDepthBias.value=battle.length?0:stairBias(c,at);
      // 主角与清晰带内的对话对象不受移轴虚化。
      if(hero || unit.position.distanceTo(focus)<6) sharp.push({point:unit.position,height:1.6});
    }
    const proximity=p=>Math.hypot(p.x-focus.x,p.z-focus.z);
    const signs=[];
    for(const t of targets) {
      if(proximity(t.point)>18||(!battle.length&&data.ground.obscured?.(t.point,t.layer))) continue;
      const door=t.cityOp?.action==='enter';
      signs.push({point:t.point,height:door?2.9:1.45,protectText:door});
    }
    if(!c.room) for(const l of c.districtLayout?.lots??[]) for(const face of l.workface??[])
      signs.push({point:face.at,height:1.3,protectText:true});
    for(const t of signs.sort((a,b)=>proximity(a.point)-proximity(b.point))) sharp.push(t);
    for(const water of waters.values()) water.sync();
    const pointScale=(h||1)*renderer.getPixelRatio()/(2*Math.tan(camera.fov*Math.PI/360));
    for(const item of fx) item.update?.(seconds,focus,pointScale);
    heroFocus.set(focus.x,focus.y+.9,focus.z);
    // 初次进城、精模替换和切档时先批量提交着色器，避免逐次绘制才同步等链接。
    // 使用与主通道一致的线性色域和两级日光，仅编译，不额外绘制。
    const precompile=(replaced||tierChanged)&&hd.supported;
    if(precompile) {
      const previous=renderer.getRenderTarget(),target=new T.WebGLRenderTarget(1,1,{depthBuffer:false});
      try {
        renderer.setRenderTarget(target);
        cascades.render(()=>renderer.compile(scene,camera));
      } finally {
        renderer.setRenderTarget(previous);
        target.dispose();
      }
    }
    const lampShadowCalls=rig.prepass(renderer,scene,camera);
    const stats=cascades.render(()=>hd.render(scene,camera,{seconds:ms/1000,focus:mode==='room'&&c.room.planV4?aim:heroFocus,
      sharp,framing:chunk.cutaway.framing,sun,ground:focus.y,lamps:rig.nearest(aim,8),reduced,wide:!!(frame.wide&&!c.room)}));
    // compile 也会提交视锥外的材质，连续换档时它们可能在并行链接查询结束前就被释放。
    // 整批绘制后再完成 Three 的首次链接检查。已绘制程序的 getUniforms 直接返回缓存。
    if(precompile) for(const program of renderer.info.programs) program.getUniforms();
    releaseRetired();
    fxReport();
    return recordCost(canvas,{info:{render:stats,memory:renderer.info.memory}},
      {continuous:(mode==='room'&&framing.moving)||camera.userData.hd2d.blend<1||
        (mode==='street'&&(ms-terrainShot.at<600||terrainShot.settling))||chunk.animated||(!reduced&&fx.some(f=>f.points)),blocks:1+Number(!!departing),lod,
        ...(lampShadowCalls?{lampShadowCalls}:{})});
  }
  function pick(x,y) {
    tracer.setFromCamera({x:x*2/w-1,y:1-y*2/h},camera);
    const hits=tracer.intersectObjects(actorList.filter(a=>a.unit.visible).map(a=>a.unit.userData.sprite),false);
    for(const {object} of hits) {
      if(object.userData.noPick || object.userData.layer==='foreground') continue;
      const {mark}=actorList.find(a=>a.unit.userData.sprite===object);
      if(battle.length||!saved.ground.obscured?.(mark))
        return {citizen:mark.id,name:mark.name,tactical:mark.tactical};
    }
    let best,dist=Infinity;
    for(const target of targets) {
      if(pickRoom&&!battle.length&&roomFloorAt(sceneData.room,target.point.y)!==roomFloorAt(sceneData.room,focus.y)) continue;
      if(!sceneData.room?.planV4&&target.cityOp?.action==='stairs' && sceneData.at.y!==3*sceneData.floor) continue;
      if(!battle.length&&saved.ground.obscured?.(target.point,target.layer)) continue;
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
    if(pickRoom||saved.ground.layout) return;
    const q=tracer.ray.intersectPlane(new T.Plane(new T.Vector3(0,1,0),-focus.y),new T.Vector3());
    if(q) return {name:'走到这里',cityOp:{op:'city',action:'walk',x:Math.round(q.x),y:focus.y,z:Math.round(q.z)}};
  }
  function suspend() {
    clearFx();
    if(departing) detach(departing.chunk);
    if(chunk) detach(chunk);
    releaseRetired();
    chunk=departing=saved=sceneData=options=null;targets=[];battle=[];
    framing.id=framing.view=framing.fitKey=framing.fit=pickRoom=null;
    lastMs=null;
    camera.userData.hd2d={mode:null,from:null,at:0,now:null};
    for(const a of actorList) a.light.dispose();
    actorList.length=0;people.clear();releaseFigures();renderer.renderLists.dispose();
  }
  return {draw,pick,project,suspend,lost:()=>renderer.getContext().isContextLost(),faceZones:()=>[],dispose(){
    suspend();
    rig?.dispose();hd?.dispose();rig=hd=null;quality=undefined;
    cascades.dispose();sun.shadow.dispose();renderer.dispose();
  }};
}
