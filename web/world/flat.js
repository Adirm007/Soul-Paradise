import { drawing,inkAt,sampleActor } from './atlas.js';
import { faceBox,pos,poseFor } from './render-clock.js';
import { skyFor,tint } from './landscape.js';
import { depthOf,environmentFor,widthOf } from './scene-assets/layout.js';
import { partCenter,touchSurfaces } from './scene-catalog.js';

const tones={forest:'#47524b',slate:'#53546a',clay:'#855b4e',town:'#72685e',
  timber:'#725448',stone:'#626274',terrace:'#817765'};
const displayed=new WeakMap();
export function inspectSketch(canvas,points) {return displayed.get(canvas)?.(points)??null;}

// 无 WebGL 时仍然使用提供给立体场景的落点与交互面。简图只换投影，不另存人物或路线。
export function createSketch(canvas) {
  const ink=canvas.getContext('2d'),layer=document.createElement('canvas');
  const ground=layer.getContext('2d');
  let pen=ink,oldScene,stamp,staticPicks=[];
  const picks=[];
  let project,unit;
  function label(x,y,text,color,size) {
    pen.font='600 '+size+'px "Microsoft YaHei",sans-serif';
    pen.textAlign='center';pen.textBaseline='middle';
    pen.fillStyle=color;pen.fillText(text,x,y);
  }
  function slab(p,w,h,fill,edge,thick=0) {
    const x=p.x-w/2,y=p.y-h/2;
    if(thick) {pen.fillStyle='#14110e';pen.fillRect(x,y+thick,w,h);}
    pen.fillStyle=fill;pen.fillRect(x,y,w,h);
    pen.strokeStyle=edge;pen.strokeRect(x+.5,y+.5,w-1,h-1);
  }
  function halo(p,color) {
    const {x,y}=project(p);
    pen.beginPath();pen.ellipse(x,y,unit*.473,unit*.32,0,0,Math.PI*2);
    pen.strokeStyle=color;pen.lineWidth=2;pen.stroke();pen.lineWidth=1;
  }
  const faces=new Map();
  const painted=[];
  const faceZones=()=>painted.map(({face})=>face);
  const inspect=(points=[])=>({scale:unit,projection:points.map(project),faces:faceZones(),actors:painted.map(({unit:actor,sample})=>({
    id:actor.id,face:sample.face,pose:sample.cel.pose,art:sample.cel.art,motion:sample.motion,
    role:actor.role,foot:pos(actor),pixel:project(actor),displayHeight:sample.cel.height*unit,
  }))});
  function sprite(p,unitData,frame,kind) {
    const {x,y}=project(p),{name,lift,id}=unitData;
    const {action,options}=poseFor(unitData,frame);
    const bearings=frame.faces??faces;
    const sample=action && sampleActor(action,{...options,previous:bearings.get(id)});
    if(sample) bearings.set(id,sample.face);
    const cel=sample?.cel,tile=cel && drawing(cel);
    const hit=(at)=>{if(!unitData.departing) picks.unshift({kind,at});};
    if(!tile) {
      const n=unit*.83;
      slab({x,y:y-.08*n},n,n,'#352c25','#cfb484',3);
      label(x,y-.08*n,name.slice(0,1),'#fff1db',Math.max(11,n*.62));
      hit((u,v)=>Math.abs(u-x)<n/2 && Math.abs(v-y)<n*.65);
      return sample;
    }
    const h=unit*cel.height,w=h*cel.w/cel.h,flip=sample.flip;
    const left=x-w*(flip?1-cel.foot:cel.foot),top=y-h*cel.base-(lift??0)*unit;
    pen.save();
    if(sample.motion!=='climb') {
      pen.fillStyle='#0a080682';
      pen.beginPath();pen.ellipse(x,y,unit*.32,unit*.105,0,0,Math.PI*2);pen.fill();
    }
    pen.imageSmoothingEnabled=!cel.pixel;
    painted.push({unit:unitData,sample,face:faceBox({x,y:top+h*cel.base},cel,h)});
    if(!frame.sky.allowed && unitData.role==='player') pen.globalAlpha=.81;
    pen.translate(left+(flip?w:0),top);pen.scale(flip?-1:1,1);
    pen.drawImage(tile,0,0,w,h);pen.restore();
    hit((u,v)=>inkAt(cel,(u-left)/w,(v-top)/h,flip));
    return sample;
  }
  function floorColor(raw,p,env,frame) {
    const sky=frame.sky;
    const bare=sky.visible && env.weatherAt(p).exposed;
    const day=sky.sun && bare;
    let color=parseInt(raw.slice(1),16);
    color=tint(color,day?sky.key:sky.shade,day?.21:.13);
    if(bare) {
      color=tint(color,sky.water,.31*sky.wet);
      color=tint(color,0xe5f1ff,.58*sky.snow);
    }
    if(!day) color=tint(color,0x181f38,.26);
    return '#'+color.toString(16).padStart(6,'0');
  }
  function underlay(frame) {
    const {snapshot:{scene},data,target,w,h,near,turn,hint}=frame;
    const {space,here}=scene,deck=space.deck;
    const env=environmentFor(scene);
    const anchor=here.lit && scene.wilderness?.anchor;
    const reached=new Set(anchor?.remaining>0?anchor.litTiles:[]);
    const theta=turn*Math.PI/2;
    const c=Math.round(Math.cos(theta)),s=Math.round(Math.sin(theta));
    unit=Math.min(w/(near?6.5:13.6),h/(near?5.6:11.8));
    const dy=.75,path=env.allowed?space.links.flatMap(link=>link.structure?
      [...link.structure.surfaces.filter(p=>p.part!=='back' && p.part!=='beam'),link.path[0],link.path.at(-1)]:
      link.broad?[link.path[0],link.path.at(-1)]:link.path):
      touchSurfaces(space);
    if(env.allowed) {
      const keys=new Set(path.map(pos));
      for(const t of env.walk) if(t.section===env.section && !keys.has(pos(t))) {path.push(t);keys.add(pos(t));}
    }
    canvas.dataset.sight=here.lit?'lit':'dark';
    const spanX=p=>((c?p.width:p.depth)??1),spanY=p=>((c?p.depth:p.width)??1);
    // 320 宽转到纵向梯跑时，高差投影会抵消踏步进深，相邻两级会落在同一触点。
    // 只在窄屏折返梯全景压低投影高差，直梯仍须靠高度区分横档。
    const pitch=!near && w<560 && space.links.some(l=>l.access==='stairs') &&
      !space.links.some(l=>l.access==='ladder')?.105:.22;
    const plane=p=>{
      const x=p.x-target.x,z=p.z-target.z,y=p.y-target.y;
      return {x:x*c-z*s,y:(z*c+x*s)*dy-y*pitch,depth:-y-.04*(z*c+x*s)};
    };
    let ox=w*.48,oy=h*.52;
    if(!near && (path.length || deck)) {
      const points=path.map(p=>({...plane(p),a:spanX(p)/2,b:spanY(p)*dy/2}));
      // 统计当前可达面，避免把邻区预载纳入缩放或暴露暗处墙体范围。
      if(env.allowed) {
        for(const link of space.links) for(const p of link.path)
          points.push({...plane(p),a:.5,b:dy*.5});
        if(deck) points.push({...plane(deck),a:(c?widthOf(deck):depthOf(deck))/2,
          b:(c?depthOf(deck):widthOf(deck))*dy/2});
        for(const t of space.tiles??[]) points.push({...plane(t),a:.5,b:dy*.5});
      }
      points.push({...plane(frame.player),a:.5,b:dy*.5});
      const left=Math.min(...points.map(p=>p.x-p.a)),right=Math.max(...points.map(p=>p.x+p.a));
      const top=Math.min(...points.map(p=>p.y-p.b)),bottom=Math.max(...points.map(p=>p.y+p.b+.34));
      // 抬头和底栏压在画面上，能走的地方都落在两者之间。
      const {top:head=0,bottom:foot=0}=frame.inset??{};
      const pad=Math.min(w,h)*.025,above=Math.min(Math.max(100,head+12),h*.3),below=Math.min(Math.max(88,foot+12),h*.3);
      unit=Math.min(unit,(w-2*pad)/(right-left),(h-above-below)/(bottom-top));
      ox=Math.max(pad-left*unit,Math.min(ox,w-pad-right*unit));
      oy=Math.max(above-top*unit,Math.min(oy,h-below-bottom*unit));
    }
    project=p=>{
      const {x,y,depth}=plane(p);
      return {x:ox+unit*x,y:oy+unit*y,depth};
    };
    if(env.stream) {
      const p=env.stream;
      slab(project(p),unit*spanX(p),dy*unit*spanY(p),'#'+frame.sky.water.toString(16).padStart(6,'0'),'#6f97af');
    }
    if(deck && env.allowed) {
      const width=widthOf(deck),depth=depthOf(deck);
      const a=(c?width:depth)*unit,b=(c?depth:width)*unit*dy;
      const center=project(deck);
      const ground=deck.style==='wild'?scene.ground:deck.style;
      const color=tones[ground]??'#676076';
      slab(center,a,b,color,'#c6b597',unit*.34);
      for(let x=deck.x-(width-1)/2;x<=deck.x+(width-1)/2;x++)
        for(let z=deck.z-(depth-1)/2;z<=deck.z+(depth-1)/2;z++) {
          const tile={x,y:deck.y,z};
          slab(project(tile),unit,unit*dy,floorColor(color,tile,env,frame),'#fff0c919');
        }
      pen.save();pen.translate(center.x,center.y);pen.scale(1,dy);pen.rotate(theta);
      {
        pen.strokeStyle='#f4d8a987';pen.lineWidth=Math.max(1,unit*.08);
        for (const [i,side] of ['north','east','south','west'].entries()) {
          const span=i%2?depth:width,edge=(i%2?width:depth)*unit/2;
          const openings=scene.exits.filter(e=>e.side===side).map(e=>e.gate.offset??0);
          if(deck.ports?.includes(side)) openings.push(0);
          const wide=space.links.some(l=>l.broad && !l.access &&
            (l.from===deck.id?l.side===side:l.to===deck.id && l.side===['south','west','north','east'][i]));
          let prev=-span/2;
          pen.save();pen.rotate(i*Math.PI/2);pen.beginPath();
          for(const x of openings.sort((u,v)=>u-v)) {
            const half=x===0 && wide?1.5:.67;
            if(x-half>prev) {pen.moveTo(prev*unit,-edge);pen.lineTo((x-half)*unit,-edge);}
            prev=Math.max(prev,x+half);
          }
          pen.moveTo(prev*unit,-edge);pen.lineTo(span*unit/2,-edge);pen.stroke();pen.restore();
        }
        pen.lineWidth=1;
      }
      pen.restore();
    }
    path.sort((a,b)=>project(b).depth-project(a).depth);
    for (const t of path) {
      const p=project(t);
      const delta=t.y-space.foot.y;
      const rung=t.part==='rung';
      if (!env.allowed) {
        const lit=reached.has(pos(t));
        slab(p,Math.max(2,unit*spanX(t)),Math.max(2,dy*unit*spanY(t)),
          lit?'#865e41':t.known?'#26211c':rung?'#c59b67':'#453e36',lit?'#e4b769':'#8f8677');
        if (t.known && !lit) halo(t,'#cfc4b1');
        continue;
      }
      slab(p,Math.max(2,unit*spanX(t)),Math.max(2,dy*unit*spanY(t)),t.part==='hatch'?'#813e39':rung?'#eec78f':floorColor(delta>0?'#967653':delta<0?'#414965':'#786756',t,env,frame),
        rung?'#fff0c6':'#d9bc91',unit*(t.part ? .09 : .16));
      if(t.part==='hatch') label(p.x,p.y,'闭','#fff0c6',Math.max(10,unit*.45));
      if (!t.part && Math.abs(delta)%3===1) label(p.x,p.y,delta>0?'＋':'−','#f9ebd0',unit*.61);
    }
    if(env.allowed) for (const link of space.links) if (link.structure) {
      for (const rail of link.structure.rails.filter(r=>r.part==='grip'||r.part==='rail'&&r.a.y!==r.b.y&&(r.a.x!==r.b.x||r.a.z!==r.b.z))) {
        const a=project(rail.a),b=project(rail.b);
        pen.strokeStyle='#d6a365';pen.lineWidth=Math.max(1,unit*.055);
        pen.beginPath();pen.moveTo(a.x,a.y);pen.lineTo(b.x,b.y);pen.stroke();pen.lineWidth=1;
      }
    }
    if (!data.cells.length) for (const exit of scene.exits) {
      const {x,y}=project(exit.gate);
      const index=['north','east','south','west'].indexOf(exit.side);
      label(x,y,['↑','→','↓','←'][(index+turn)%4],exit.settled?'#bcddff':'#ffd39a',unit*.95);
      picks.unshift({kind:{go:exit.id,exit:exit.exit,action:exit.action},at:(u,v)=>Math.abs(u-x)<unit*.47 && Math.abs(v-y)<unit*.37});
    }
    for (const p of space.parts??[]) {
      const {x,y}=project(partCenter(deck,p));
      const a=theta+p.angle*Math.PI/180,ww=p.bodyWidth*unit,hh=p.bodyDepth*unit;
      pen.save();pen.translate(x,y);pen.scale(1,dy);pen.rotate(a);
      slab({x:0,y:0},ww,hh,p.open?'#493332':'#896247','#ebcf98',unit*.1);
      pen.fillStyle='#fcd188';pen.fillRect(-ww*.18,hh*.38,ww*.36,hh*.11);
      for(const slot of p.slots??[]) {
        pen.fillStyle='#f8e7d2';
        pen.beginPath();pen.arc(slot.localX*unit,slot.localY*unit,Math.max(2,.1*unit),0,Math.PI*2);pen.fill();
      }
      pen.restore();
      if(near&&!data.cells.length) {
        const f=project(p.front);
        pen.fillStyle=p.near?'#ffe480':'#e5c292';
        pen.beginPath();pen.arc(f.x,f.y,Math.max(2,.07*unit),0,Math.PI*2);pen.fill();
      }
      label(x,y,p.name.slice(0,1),'#fff1db',Math.max(10,unit*.42));
      picks.unshift({kind:{part:p.id},at:(u,v)=>{
        const dx=u-x,dz=(v-y)/dy;
        return Math.abs(dx*Math.cos(a)+dz*Math.sin(a))<=ww/2 && Math.abs(-dx*Math.sin(a)+dz*Math.cos(a))<=hh/2;
      }});
    }
    for (const t of data.cells) {
      const p=project(t);
      slab(p,unit,unit*dy,t.danger?'#813e39':'#2c261f',t.reachable?'#e2b877':'#6f6557');
      label(p.x,p.y,String(t.cell+1),'#eee3cc',unit*.37);
    }
    if (deck && here.roomLight && !frame.walking?.passage) {
      const {at}=here.roomLight,{x,y}=project(at);
      canvas.dataset.light=[at.x,at.y,at.z].join(',');
      pen.save();pen.translate(x,y);pen.scale(1,dy);
      const light=pen.createRadialGradient(0,0,0,0,0,unit*1.8);
      light.addColorStop(0,'#ccf4ffb8');light.addColorStop(.32,'#81c1ff6b');light.addColorStop(1,'#77aeff00');
      pen.fillStyle=light;pen.fillRect(-2*unit,-2*unit,4*unit,4*unit);
      pen.strokeStyle='#bdeaff';pen.lineWidth=1.5;
      pen.beginPath();pen.arc(0,0,unit*.61,0,Math.PI*2);pen.stroke();
      pen.rotate(Math.PI/4);pen.fillStyle='#f3ffff';
      pen.fillRect(-unit*.128,-unit*.128,unit*.256,unit*.256);
      pen.restore();
    } else delete canvas.dataset.light;
    for(const [i,bed] of (scene.shelter?.beds??[]).entries()) {
      const p=project(bed),q=project(bed.end),f=project(bed.front);
      const center={x:(p.x+q.x)/2,y:(p.y+q.y)/2};
      const width=Math.abs(q.x-p.x)+.9*unit,height=Math.abs(q.y-p.y)+.9*dy*unit;
      slab(center,width,height,'#75483f',scene.shelter.lit?'#ffd69a':'#b3aec1',unit*.08);
      slab({x:p.x+(f.x-p.x)*.39,y:p.y+(f.y-p.y)*.39},.21*unit,.21*dy*unit,'#ffe1a5','#fff1db');
      label(center.x,center.y,String(i+1),'#fff1db',Math.max(11,unit*.55));
      picks.unshift({kind:{role:'camp',bed:i},at:(u,v)=>Math.abs(u-center.x)<width/2 && Math.abs(v-center.y)<height/2});
    }
    if (hint) halo(hint,'#f4ead8');
    const litDrops=new Set();
    for(const drop of scene.remains??[]) {
      const p=drop.point;
      if(!p) continue;
      const key=[p.x,p.y,p.z].join(',');
      if(litDrops.has(key)) continue;
      litDrops.add(key);
      const {x,y}=project(p);
      halo(p,'#90a8ed');
      pen.save();pen.fillStyle='#d9e7ff';pen.translate(x,y-unit*.22);pen.scale(.72,1);
      pen.rotate(Math.PI/4);pen.fillRect(-.15*unit,-.15*unit,.3*unit,.3*unit);pen.restore();
      picks.unshift({kind:{drop:drop.id},at:(u,v)=>Math.hypot(u-x,v-y+unit*.16)<unit*.34});
    }
    canvas.dataset.remains=String(litDrops.size);
    if (scene.weather?.text) canvas.dataset.forecast=scene.weather.text;
    else delete canvas.dataset.forecast;
  }

  function draw(snapshot,data,options) {
    const {scene}=snapshot;
    const {w,h,near,turn,target,hint}=options;
    const frame={snapshot,data,player:data.player,sky:skyFor(scene),angle:.54+turn*Math.PI/2,
      ms:0,reduced:true,...options};
    const factor=Math.min(2,devicePixelRatio);
    const key=[w,h,factor,near,turn,pos(target),hint && pos(hint),frame.sky.key,frame.sky.water,
      frame.sky.wet,frame.sky.snow,data.cells.length,frame.walking && pos(frame.player)].join('/');
    if(scene!==oldScene || stamp!==key) {
      if(scene!==oldScene) faces.clear();
      const W=Math.round(w*factor),H=Math.round(h*factor);
      // 城镇俯瞰图复用前景画布。出城时它可能尺寸未变，野地的离屏底图却已在 suspend 中释放。
      if(W!==canvas.width || H!==canvas.height) {canvas.width=W;canvas.height=H;}
      if(W!==layer.width || H!==layer.height) {layer.width=W;layer.height=H;}
      canvas.dataset.artState='flat';
      canvas.dataset.detail=data.cells.length?'battle':near?'close':'map';
      pen=ground;
      pen.setTransform(factor,0,0,factor,0,0);pen.clearRect(0,0,w,h);
      picks.length=0;
      underlay(frame);
      staticPicks=picks.slice();
      oldScene=scene;stamp=key;
    }
    pen=ink;
    pen.setTransform(factor,0,0,factor,0,0);pen.clearRect(0,0,w,h);
    pen.drawImage(layer,0,0,w,h);
    picks.length=0;picks.push(...staticPicks);
    halo(frame.player,'#ffd78c');
    const hero=data.hero??{role:'player',id:'player',action:'player',name:'旅人',lift:0};
    const actors=[...data.marks.filter(m=>!m.departing || frame.cue?.fallen),{...hero,...frame.player}];
    actors.sort((a,b)=>project(a).y-project(b).y);
    painted.length=0;
    let player;
    for(const a of actors) {
      const hit={role:a.role,person:a.person,key:a.key,jobId:a.jobId};
      const sample=sprite(a,a,frame,hit);
      if(a.role==='player') player=sample;
      if(a.distress) {
        halo(a,'#ffaba2');
        const p=project(a);
        label(p.x,p.y-unit*1.58,'！','#ffccbb',Math.max(14,unit*.56));
      }
      if(a.role==='landmark' && scene.services?.some(v=>v.kind==='beacon')) {
        halo(a,'#ffcf7c');
        const p=project(a);
        label(p.x,p.y-unit*.84,'灯','#ffdf9c',Math.max(11,unit*.48));
      }
    }
    const anchor=scene.here.lit && scene.wilderness?.anchor;
    if(anchor?.foot && (player?.motion!=='plant' || player.cel.placed)) {
      const q=project(anchor.foot);
      halo(anchor.foot,anchor.remaining>0?'#ffc983':'#9c9eac');
      label(q.x,q.y-unit*.17,'桩',anchor.remaining>0?'#fff2ca':'#b2b6ce',Math.max(10,.53*unit));
    }
    const foot=project(frame.player);
    if(!displayed.has(canvas)) displayed.set(canvas,inspect);
    Object.assign(canvas.dataset,{foot:pos(frame.player),footPixel:JSON.stringify([foot.x,foot.y]),
      pose:String(player?.cel?.pose??0),face:player?.face??'',action:player?.motion??'idle'});
    return {targets:0,holds:0,actors:actors.length,pose:player?.cel.pose,face:player?.face};
  }
  function suspend() {
    picks.length=staticPicks.length=0;project=oldScene=stamp=undefined;
    faces.clear();painted.length=0;displayed.delete(canvas);
    canvas.width=canvas.height=layer.width=layer.height=0;
    for(const key of ['light','sight','remains','foot','footPixel','worldFoot','moving','detail','surface',
      'pose','face','action','forecast','weather','sense','quality','level','phase','season']) delete canvas.dataset[key];
    canvas.dataset.artState='idle';
  }
  return {draw,suspend,faceZones,project:p=>project(p),pick:(x,y)=>picks.find(h=>h.at(x,y))?.kind};
}
