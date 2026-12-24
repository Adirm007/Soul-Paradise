import {stableCode} from './scene-assets/layout.js';

// 地区的地面决定优势群落，少数岔路通往相邻生态带。规则端与画面共用这个纯函数。
// 只读本次布局编号，天气、来回切换观察层、插灯或加载模型都不会重新抽样。
const belts={
  forest:['forest','fen','forest','ruin','fen','ridge','reef','ice'],
  clay:['clay','ruin','clay','slate','reef','clay','ridge','fen'],
  slate:['slate','ice','ridge','slate','ice','reef','ridge','ruin'],
};
export function wildBiome(layout,ground) {
  const choices=Object.hasOwn(belts,ground)?belts[ground]:belts.forest;
  return choices[(stableCode(layout)>>>11)%choices.length];
}

// 这里只画不可到达的山形、树冠与天际线，不画人物、开口、路标或光源标记。
// 每幅遮罩首尾相接。转镜只移动取景框，时段、季候和天气只参与着色。
const cache=new WeakMap(),palettes=new WeakMap(),backdrops=new WeakMap();

// 简图不依赖 WebGL。立体图复用 stage 已绘制的这一帧，不再重做一次全景或从 DOM 猜测画布。
export function skyBackdrop(stage,T) {
  let map,previous;
  function dispose() {
    stage.background=null;
    map?.dispose();
    map=previous=undefined;
  }
  function update(frame) {
    const field=backdrops.get(frame);
    if(!field) {dispose();return;}
    if(field.stamp===previous && map?.image===field.canvas) return;
    if(!map || map.image!==field.canvas || map.userData.width!==field.canvas.width ||
      map.userData.height!==field.canvas.height) {
      dispose();
      map=new T.CanvasTexture(field.canvas);
      map.userData.width=field.canvas.width;map.userData.height=field.canvas.height;
      map.colorSpace=T.SRGBColorSpace;
      map.generateMipmaps=false;
      map.minFilter=map.magFilter=T.LinearFilter;
      stage.background=map;
    }
    map.needsUpdate=true;
    previous=field.stamp;
  }
  return {update,dispose};
}
const tau=Math.PI*2;
const clamp=t=>Math.min(1,Math.max(0,t));
const blend=(a,b,t)=>a+(b-a)*t;
const wrap=(v,n)=>(v%n+n)%n;
const css=n=>'#'+n.toString(16).padStart(6,'0');
export function tint(a,b,t) {
  const part=s=>Math.round(blend(a>>s&255,b>>s&255,clamp(t)))<<s;
  return part(0)|part(8)|part(16);
}
const hours=[
  // 段内色标依次是天顶、低空、向阳面、背光面、水色和薄雾。
  [0,   0x383962,0xf4ae99,0xffaa72,0x9594c1,0x695775,0xdda495],
  [.14, 0x557aa8,0xffddab,0xffc482,0x9eaff0,0x62869b,0xcfc6b7],
  [.46, 0x467eaf,0xc6e8e8,0xfff1cb,0xa4c4ed,0x367b88,0xb2d6dc],
  [.67, 0x4878ac,0xf7e7ba,0xffdda1,0x9baed5,0x4b8494,0xd6cdbb],
  [.84, 0x615d91,0xffbe79,0xffad61,0xa092cb,0x696884,0xe6b08e],
  [.94, 0x423966,0xf98861,0xff8248,0x8981ba,0x624665,0xc9837a],
  [1,   0x1c234c,0xd97578,0xff9165,0x716b9f,0x3f385f,0x995f70],
];
const night=[0,0x0a1230,0x465580,0xb9d5ff,0x7186b9,0x213753,0x48567a];
// 天顶、近地与水雾用同一组冷暖关系，局部暖色仍只来自现场光源。
const midnight={
  forest:[0x071833,0x34566c,0x255660,0x405f72],
  clay:[0x231938,0x906052,0x58445b,0x815968],
  slate:[0x0d122b,0x4e4566,0x28334d,0x534d6c],
  ice:[0x102448,0x739fc1,0x448091,0x82a7c3],
  reef:[0x061d38,0x417e95,0x15617c,0x508098],
  fen:[0x091d32,0x3c665e,0x275142,0x49726b],
  ruin:[0x160e35,0x634883,0x374577,0x635c8d],
  ridge:[0x111a36,0x555e85,0x364e6a,0x627095],
};
const tones=['top','low','key','shade','water','fog'];
const seasonTint={spring:0xc7e5ae,summer:0xffda76,autumn:0xe18746,winter:0xc0dcff};
function weatherOf(scene,visible) {
  const w=visible?scene.weather:null;
  const strength=w?.intensity??0,wind=w?.wind;
  const mist=w?.kind==='fog'?strength:0;
  const cloud=w?.kind==='cloudy'?.26+.55*strength:mist*.65+
    (w?.kind==='rain'||w?.kind==='snow'?.38+.55*strength:0);
  return {mist,cloud,wet:w?.wet??0,snow:w?.snow??0,windX:(wind?.x??0)*(wind?.force??0),
    windZ:(wind?.z??0)*(wind?.force??0),rain:w?.kind==='rain'?strength:0,flakes:w?.kind==='snow'?strength:0};
}
function lightAt(scene) {
  if(palettes.has(scene)) return palettes.get(scene);
  const {here,calendar,weather}=scene;
  const allowed=!!here.lit && here.source!=='stake';
  const outside=allowed && !!here.outdoor;
  const opening=allowed && !outside && (weather?.sense==='window'||weather?.sense==='door');
  const visible=outside && ['open','shelter'].includes(weather?.sense);
  const day=allowed && here.settled && (here.sky==='morning'||here.sky==='day') &&
    (!calendar || calendar.sunProgress!=null && calendar.phase!=='eternal' && calendar.phase!=='night');
  const sun=!!(day && outside && here.source==='sun');
  const p=day?clamp(calendar?.sunProgress??(here.sky==='morning'?.1:.5)):0;
  const season=calendar?.season??'summer';
  const stage=calendar?.seasonProgress??.5;
  const summer=season==='summer',winter=season==='winter';
  const weatherHere=weatherOf(scene,visible);
  // 临窗和敞门可见的云只影响透光强度，室内仍无地表余湿、风场和降水。
  if(opening) weatherHere.cloud=weatherOf(scene,true).cloud;
  const {cloud,mist}=weatherHere;
  const angle=p*Math.PI;
  const elevation=day?.16+Math.sin(angle)*(winter?.68:summer?1.07:.91):.55;
  const dir=day?[Math.cos(angle),Math.tan(elevation),-.24-.62*Math.sin(angle)]:[-.7,.79,-.45];
  const strength=day?(.51+.49*Math.sin(angle))*(1-.77*cloud):0;
  const result={allowed,outside,opening,visible,day,sun,p,dir,season,stage,elevation,strength,
    ...weatherHere,glow:day?Math.pow(1-Math.sin(angle),1.25):1};
  let a=night,b=night,t=0;
  if(day) {
    const i=Math.max(1,hours.findIndex(row=>row[0]>=p));
    a=hours[i-1];b=hours[i];t=(p-a[0])/(b[0]-a[0]);
  }
  for(const [j,name] of tones.entries()) {
    let c=tint(a[j+1],b[j+1],t);
    c=tint(c,seasonTint[season],day?(winter?.12:.055):.025);
    c=tint(c,day?(name==='key'?0xd9e6ff:0x808fa8):0x424861,cloud*.55);
    result[name]=tint(c,day?0xc5c7d9:0x677490,mist*.57);
  }
  if(outside && !day && scene.frame?.kind==='wild' && scene.wilderness) {
    result.biome=scene.wilderness.terrainV4?.biome??wildBiome(scene.frame.layout,scene.ground);
    const colors=result.biome==='ruin'&&scene.wilderness.terrainV4?.frame?.endsWith('.reedFront')?
      [0x132e39,0x547175,0x296460,0x386269]:midnight[result.biome];
    for(const [i,k] of ['top','low','water','fog'].entries())
      result[k]=tint(result[k],colors[i],.75-.24*cloud);
  }
  if(!outside) {
    result.top=allowed?0x221d2c:0x070916;
    result.low=allowed?0x494052:0x191d31;
    result.fog=allowed?0x382e43:0x181d34;
  }
  palettes.set(scene,result);
  return result;
}

// 仅同档、同层、同一感知途径之间平滑颜色。失去日照、开口或明暗权限立即收回图像。
export function skyFor(scene,transition) {
  const now=lightAt(scene);
  if(!transition || !now.outside) return now;
  const {from,weight:t}=transition,old=lightAt(from);
  if(!old.outside || old.visible!==now.visible) return now;
  const result={...now};
  for(const name of tones) result[name]=tint(old[name],now[name],t);
  for(const key of ['mist','cloud','rain','flakes','windX','windZ','wet','snow','glow'])
    result[key]=blend(old[key],now[key],t);
  if(now.sun && old.sun) {
    result.strength=blend(old.strength,now.strength,t);
    result.dir=now.dir.map((n,i)=>blend(old.dir[i],n,t));
    result.elevation=blend(old.elevation,now.elevation,t);
  }
  return result;
}

function sheet(w,h) {
  const canvas=document.createElement('canvas');
  canvas.width=w;canvas.height=h;
  return canvas;
}
function panorama(seed,town,ground) {
  let n=seed;
  const rand=()=>((n=Math.imul(1664525,n)+1013904223>>>0)/4294967296);
  const width=4096,height=336;
  const layers=[];
  for(let j=0;j<3;j++) {
    const mask=sheet(width,height),ctx=mask.getContext('2d');
    const peaks=[];
    // 大峰、折脊、林冠三道不同频率的闭合山势。周期取整数，跨北转镜无接缝。
    const waves=Array.from({length:8},(_,i)=>[Math.round((4+2*j)*1.84**i),rand()*tau,(15+rand()*11)*.59**i]);
    const rect=(x,y,w,h)=>ctx.fillRect(Math.round(x),Math.round(y),Math.ceil(w),Math.ceil(h));
    ctx.fillStyle='#fff';
    for(let x=0;x<width;x++) {
      const flat=['reef','fen'].includes(ground),cut=['ice','ridge','slate'].includes(ground);
      const y=height*(.213+j*.165+(flat?.12:0))+waves.reduce((v,[k,p,a],i)=>{
        const s=Math.sin(tau*x*k/width+p);
        return v+a*(flat?.46:cut?1.18:1)*(i<3 && j<2?1.74*Math.abs(s)-1:s);
      },0);
      peaks.push(y);
      rect(x,y,1,height);
    }
    for(let i=0;i<width/(j===0?17:town?9:5);i++) {
      const col=Math.floor(rand()*width),y=peaks[col];
      const h=(3+j*10)*(rand()+.54);
      const roof=rand(),spire=rand(),slate=ground==='slate';
      for(const x of [col,col+(col<width/2?width:-width)]) {
        if(town && j>0 && roof>.25) {
          const r=3+roof*h*.47;
          rect(x-r,y-h,r*2,h+6);
          for(let k=0;k<=r;k++) rect(x-r+k,y-h-k*.67,2*(r-k)+1,1);
          if(spire>.84) {
            rect(x+r*.2,y-h-r,2,r*1.2);
            if(spire>.96) rect(x-r*.16,y-h-r*1.64,2,r*1.5);
          }
        } else if(ground==='ruin' && spire>.63) {
          rect(x-2,y-h,4,h+6);
          rect(x-3,y-h+1,6,3);
          if(roof>.8) rect(x-2,y-h-4,2,4);
        } else if(['forest','fen','ice'].includes(ground)||town||spire>.9) {
          // 针叶簇两侧的主枝错开，树梢斜度按世界方位固定。
          const lean=(roof-.42)*h*.23,rows=4+Math.floor(roof*4);
          rect(x,y-h*.69,1+j*.24,h*.72+3);
          for(let k=0;k<=h;k++) {
            const t=k/h,arc=.52+.48*((t*rows)%1);
            const r=(.4+h*.255*t)*arc,o=x+lean*(1-t);
            rect(o-r*(.92+spire*.29),y-h+k,r*(1.84+roof*.24)+.6,2);
          }
        } else {
          // 石原的肩脊比树冠宽。按山势分出背阴的豁口和风蚀的短阶，
          // 不在每个山头重复一排等宽的锥尖。环形接缝两端取同一列的细节。
          const run=h*(slate?.69:1.17)*(.62+roof*.83);
          const crest=h*(slate?.7:.5),pitch=.21+spire*.48;
          for(let k=-Math.ceil(run);k<=run;k++) {
            const t=k/run,axis=t>(roof-.5)*.7;
            const edge=axis?(1-t)/(.93-(roof-.5)*.7):(1+t)/(1.07+(roof-.5)*.7);
            const ridge=Math.min(1,Math.max(0,edge*(1.12+pitch)));
            const notch=Math.min(1,Math.abs(t+spire-.38)*4.3);
            const chip=(.72+.28*notch)*(.94+.06*Math.cos(k*.8+col));
            const lift=crest*ridge*chip;
            const level=slate?Math.round(lift):2*Math.round(lift/2);
            rect(x+k,y-level,1,height);
          }
        }
      }
    }
    // 山坳有浅薄一线逆光，山脚先融入雾带。浮动的雾线随山势弯折，避免整屏水平色条。
    ctx.globalCompositeOperation='destination-out';
    for(let x=0;x<width;x+=2) {
      const y=peaks[x];
      const slope=(peaks[wrap(x+7,width)]-peaks[wrap(x-7,width)])/14;
      ctx.fillStyle='rgba(0,0,0,'+clamp(.074+slope*.066)+')';
      rect(x,y+1,2,7+Math.abs(slope)*14);
    }
    ctx.globalCompositeOperation='destination-in';
    const veil=ctx.createLinearGradient(0,0,0,height);
    const edge=.21+.165*j;
    veil.addColorStop(0,'#fff');veil.addColorStop(edge,'#fff');
    veil.addColorStop(edge+.11,'#ffffffc9');veil.addColorStop(edge+.27,'#ffffff17');
    veil.addColorStop(1,'#ffffff00');
    ctx.fillStyle=veil;ctx.fillRect(0,0,width,height);
    layers.push(mask);
  }
  const flecks=Array.from({length:490},()=>[rand(),rand(),rand()]);
  return {layers,flecks,tile:sheet(1,1)};
}

function skyLight(ctx,W,H,light,heading,arc,field,low) {
  const {day,key,elevation,dir,cloud,mist}=light;
  const towards=Math.atan2(dir[0],dir[2]);
  const delta=Math.atan2(Math.sin(heading-towards),Math.cos(heading-towards));
  const x=W*(.5+delta/arc),y=H*(.24-elevation*.26);
  if(Math.abs(delta)<arc && cloud<.88) {
    const halo=ctx.createRadialGradient(x,y,0,x,y,H*.47);
    halo.addColorStop(0,css(key)+'bc');halo.addColorStop(.4,css(key)+'35');halo.addColorStop(1,css(key)+'00');
    ctx.globalAlpha=(1-cloud)*(1-mist);
    ctx.fillStyle=halo;ctx.fillRect(0,0,W,H);
    ctx.fillStyle=day?'#fff7ce':'#d4e2ff';
    ctx.beginPath();ctx.arc(x,y,H*.032,0,tau);ctx.fill();
  }
  if(!low) for(const [u,v,r] of field.flecks) {
    const dx=wrap(u+heading/tau+arc/tau/2,1)*tau/arc;
    if(dx>1) continue;
    ctx.globalAlpha=(day?.13:.7)*(.28+.72*r)*(1-cloud);
    ctx.fillStyle=day?'#ffebcd':'#d5e6ff';
    ctx.fillRect(dx*W,v*H*.33,day?W*r*.095:1+r,day?1+r*3:1+r);
  }
  ctx.globalAlpha=1;
}

export function horizon(canvas,scene,frame) {
  const {w,h,angle,center,level,quality,lens,sky}=frame;
  const low=quality!=='standard' || level>0;
  const scale=Math.max(1,w/(low?624:960));
  const W=Math.round(w/scale),H=Math.round(h/scale);
  const {ground,here}=scene;
  const town=scene.frame?.kind==='town' || !scene.frame && here.settled;
  const key=sky.outside?stableCode(JSON.stringify([scene.frame?.scene,scene.frame?.layout,scene.area,ground,town])):null;
  let field=cache.get(canvas);
  if(!field || field.key!==key) {
    field=key===null?{key}:{key,...panorama(key,town,sky.biome??ground)};
    cache.set(canvas,field);
    canvas.dataset.horizon=key===null?'closed':key.toString(16);
  }
  const heading=angle+Math.PI;
  const lateral=center.x*Math.cos(angle)-center.z*Math.sin(angle);
  const depth=center.x*Math.sin(angle)+center.z*Math.cos(angle);
  const shift=sky.outside?[Math.round(heading*800),Math.round(lateral*6),Math.round(depth*2),Math.round(lens*80)]:[];
  const stamp=[key,W,H,low,...shift,sky.top,sky.low,sky.fog,sky.key,sky.season,sky.day,
    ...sky.dir,sky.cloud,sky.mist].join('/');
  field.canvas=canvas;
  backdrops.set(frame,field);
  if(field.stamp===stamp && canvas.width===W && canvas.height===H) return;
  field.stamp=stamp;
  if(canvas.width!==W) canvas.width=W;
  if(canvas.height!==H) canvas.height=H;
  const ctx=canvas.getContext('2d');
  const gradient=ctx.createLinearGradient(0,0,0,H);
  gradient.addColorStop(0,css(sky.top));gradient.addColorStop(.31,css(sky.low));
  gradient.addColorStop(.66,css(tint(sky.top,0x171a29,.4)));gradient.addColorStop(1,'#0b0c19');
  ctx.fillStyle=gradient;ctx.fillRect(0,0,W,H);
  if(!sky.outside) return;
  const arc=Math.max(.72,Math.min(1.72,2*Math.atan(.34*W/H)+.31-lens*.14));
  skyLight(ctx,W,H,sky,heading,arc,field,low);
  const {tile,layers}=field;
  if(tile.width!==W) tile.width=W;
  if(tile.height!==H) tile.height=H;
  const mask=tile.getContext('2d');
  const valley=tint(sky.fog,sky.low,.38);
  const shoulder=tint(sky.top,0x090f20,sky.day?.32:.57);
  for(let j=0;j<layers.length;j++) {
    const layer=layers[j],width=layer.width;
    const length=width*arc/tau;
    const start=wrap(-heading*width/tau-length*.5+lateral*[.55,1.67,4.34][j],width);
    const first=Math.min(width-start,length);
    const offset=H*(.012*Math.sin(depth*.044+j)+(.018+.019*j)*lens);
    mask.clearRect(0,0,W,H);
    mask.drawImage(layer,start,0,first,layer.height,0,offset,W*first/length,H);
    if(first<length) mask.drawImage(layer,0,0,length-first,layer.height,W*first/length,offset,W*(1-first/length),H);
    // 保留原遮罩内的坡向细节，三层的山脚色趋向当帧的雾色。
    mask.globalCompositeOperation='source-atop';
    const fog=mask.createLinearGradient(0,0,0,H);
    const ridge=tint(valley,shoulder,[.38,.68,.94][j]);
    const crest=.20+j*.165;
    fog.addColorStop(0,css(ridge));fog.addColorStop(crest,css(ridge));
    fog.addColorStop(crest+.17,css(tint(ridge,valley,.48)));
    fog.addColorStop(1,css(valley));
    mask.fillStyle=fog;mask.fillRect(0,0,W,H);
    mask.globalCompositeOperation='source-over';
    ctx.globalAlpha=(.65+.16*j)*(1-sky.mist*(.7-.13*j));
    ctx.drawImage(tile,0,0);
  }
  ctx.globalAlpha=1;
  const haze=ctx.createLinearGradient(0,0,0,H);
  haze.addColorStop(0,'#0e122817');haze.addColorStop(.27,css(sky.fog)+'26');
  haze.addColorStop(.72,'#13172b44');haze.addColorStop(1,'#0d1124');
  ctx.fillStyle=haze;ctx.fillRect(0,0,W,H);
}

// 生态只影响公开地表的装配。规则端也会加载本文件，Three 与模型工厂从场景注入。
// 先定每个生境的主径、岸带与断面，再从相邻两种土色取踩实和冲刷带。
const wildSkins={
  forest:{colors:['#bb9765','#6e7746','#434939'],strata:['sylvaneMossFoot','lichenRock','strataRock'],
    canopy:['tree.pine.a','tree.pine.c','tree.cedar.a'],ledge:['fallenLog','buttressRoots','rockSet.boulder.m'],
    under:['shrub.fern','shrub.mossClump','shrub.mushroom'],crown:'tree.pine.b'},
  clay:{colors:['#d88e61','#ae5e3a','#80463a'],strata:['strataRock','ochreCliff','strataRock'],
    canopy:['ochreCap','tree.deadTree.b','windTor'],ledge:['rockSet.stalagmite','rockSet.boulder','gullyKiln'],
    under:['rockSet.rubble','grass.tuft.2'],crown:'arch.forgeTower'},
  slate:{colors:['#aaa197','#686475','#413e53'],strata:['ash','blackwellShale','mornhallCutRock'],
    canopy:['basaltOrgan','basaltColumn','tree.deadTree.c'],ledge:['rockSet.basaltColumns.m','strataRidge','rockSet.boulder.m'],
    under:['rockSet.rubble.m','rock.m'],crown:'arch.liftShaft.mineHeadframe.h12'},
  ice:{colors:['#d4e4eb','#9eb6c7','#526e94'],strata:['snowSlush','snowSpring','glacier'],
    canopy:['tree.cedar.b','snowCedar','iceShard'],ledge:['snowIce.drift','rockSet.moraine','snowIce.crackEdge.m'],
    under:['rockSet.moraine.m','shrub.grassTuft'],crown:'snowIce.cornice.m'},
  reef:{colors:['#e7c288','#947657','#45495b'],strata:['tidalWet','tidalWet','blackwellShale'],
    canopy:['tree.palm.a','tree.palm.c','seaReef'],ledge:['rockSet.reef','rockSet.reef.m','rockSet.boulder'],
    under:['grass.tuft.1','rock.s'],crown:'arch.lighthouse'},
  fen:{colors:['#b49066','#727340','#454736'],strata:['mud','sylvaneMossFoot','fenMud'],
    canopy:['tree.willow.a','tree.willow.c','fenSnag'],ledge:['bankRoots','fallenLog','reeds'],
    under:['shrub.reed','shrub.grassTuft.m','grass.tuft.2'],crown:'arch.watchTower'},
  ruin:{colors:['#bb9872','#7e7652','#635452'],strata:['lichenRock','sylvaneMossFoot','strataRock'],
    canopy:['tree.bambooClump.b','mileStele','tree.bambooClump.c'],
    ledge:['ruinPiece.fallenColumn','ruinPiece.stairRuin','ruinPiece.brokenWall'],
    under:['shrub.ivyWall','shrub.mossClump'],crown:'ruinPiece.altarBlock.m'},
  ridge:{colors:['#b6a99a','#867366','#554f5c'],strata:['blackwellShale','strataRock','mornhallCutRock'],
    canopy:['tree.pine.c','windTor','tree.pine.a'],ledge:['rockSet.boulder.l','rockSet.basaltColumns','rockSet.stalagmite'],
    under:['rockSet.rubble','grass.tuft.2'],crown:'rockSet.stalagmite.l'}
};

// 落脚格内保持平地。沿极角独立求磨损带、平肩外缘、凸出的岩唇和挡风一侧的抬升量。
// 方位来自这块地本身；切换来路或镜头时，迎风坡和海湾不会跟着旋转。
function headland(biome,a,phase,w,h,approach,rough,upper){
  const u=Math.sin(a),v=Math.cos(a);
  const rect=(x,z)=>Math.min(x/Math.abs(u),z/Math.abs(v));
  const foot=rect(w,h)+.16;
  const r=a-phase,wind=Math.cos(r),lee=Math.max(0,wind),back=Math.max(0,-wind);
  const spur=Math.max(0,Math.cos(3*r+.64)),cove=Math.sin(5*r+.4),rip=.16*Math.sin(9*r)+.14*(rough-.5);
  let apron,extension,lift,wear;
  switch(biome){
    case 'forest': // 林窗分成沿溪的浅湾与老树根下的高埂
      apron=.69+1.68*spur+.56*cove;
      extension=1.13+1.22*back+.42*Math.sin(4*r);
      lift=(upper?.87:1.36)*back+.24*spur;
      wear=(upper?.34:.51)+.13*cove+.09*wind;break;
    case 'clay': // 顺断层伸出相错的两片岩肩，红土脊一侧起墙
      apron=.3+2.15*Math.max(0,Math.abs(wind)-.18)+.48*spur;
      extension=.7+.79*Math.abs(Math.cos(2*r))+.28*cove;
      lift=2.12*lee**2+.58*spur;
      wear=.49+.23*back+.13*cove;
      if(!upper){
        apron=.31+1.53*Math.abs(Math.sin(2*r));
        extension=.65+.39*spur;lift=.24*spur;wear=.32+.17*wind;
      }
      break;
    case 'slate': // 折角采坑与装卸台
      apron=rect(w+(u>0?.46:1.77),h+(v>0?1.52:.28))-foot;
      extension=1.32+.86*Math.sign(Math.cos(4*a+phase))+.26*spur;
      lift=lee>.48?1.1+.42*spur:.24*back;
      wear=.54+.16*Math.cos(2*a)+.13*Math.sign(wind);break;
    case 'ice': // 长雪舌、风槽和背风积雪
      apron=.79+2.26*lee**3+.42*Math.cos(3*r);
      extension=1.18+.91*lee+.51*Math.cos(2*r);
      lift=.34+.95*back+.24*cove;
      wear=.46+.21*lee+.12*Math.sin(3*r);break;
    case 'reef': // 沙嘴向外变尖，退潮处有两条浅滩
      apron=.64+3.18*lee**6+.6*Math.sin(3*r);
      extension=1.03+1.46*spur+.56*back;
      lift=.45*back*spur;
      wear=.34+.17*lee+.16*cove;break;
    case 'fen': // 交错的汊洲、苇舌和凹入泥沟
      apron=.35+1.73*Math.max(0,cove)+1.13*back**4;
      extension=.77+1.51*spur+.39*Math.cos(7*r);
      lift=.22*spur+.18*back;
      wear=.31+.09*cove+.13*spur;break;
    case 'ruin': // 山庭向断层折入，浅池退至汀步边缘
      apron=upper?.33+1.24*back+.42*spur:.11+.76*spur;
      extension=upper?.79+1.47*lee:.58+.23*cove;
      lift=upper?.94*lee+.21*spur:.05*spur;
      wear=upper?.38+.17*back+.12*cove:.32+.08*cove;break;
    case 'ridge': // 两端鹰嘴，向鞍部收成细颈
      apron=.19+2.65*Math.abs(wind)**5+.32*cove;
      extension=.61+1.22*lee**2+.35*Math.cos(3*r);
      lift=1.72*back**4+.49*spur;
      wear=.32+.21*Math.abs(wind)+.09*cove;
      if(upper){
        apron=.72+1.44*spur+.81*lee;
        extension=.92+.96*back;lift=.46*back+.33*cove;wear=.31+.1*wind+.11*cove;
      }
      break;
  }
  const level=foot+Math.max(.07,(apron+rip)*(1-.77*approach));
  const radius=blend(Math.max(1.05,level*wear+rip),level-.06,approach);
  return {level,radius,span:Math.max(.43,extension+rip),rise:lift*(1-approach)};
}

// 路标与塔基共用同一朝向。向外偏到相邻两岸之间，留出正对标记的来路。
export function promontory(foot,front){
  const x=foot.x-front.x,z=foot.z-front.z;
  return {x:foot.x+x*4.8-z*3.65,y:foot.y-.19,z:foot.z+z*4.8+x*3.65};
}

// 实例不另占材质和纹理租约。缓存单元只持每种原型一份，失效时先归还独占缓冲。
const fieldOwners=new WeakMap();
function freeField(cell){
  const owner=fieldOwners.get(cell);
  if(!owner)return;
  fieldOwners.delete(cell);
  for(const mesh of cell.children)if(mesh.isInstancedMesh)mesh.dispose();
  for(const g of owner.shapes)g.dispose();
  for(const source of owner.sources)owner.release(source);
  cell.clear();
}

// 不同原件偶尔共享同一层岩石或树皮，短队列按材质合并。保留每件自己的
// RGBA 烘焙遮蔽、局部投影高度和面索引范围，射线仍可追到原放置键。
function joinField(T,parts){
  const g=new T.BufferGeometry(),p=new T.Vector3(),normal=new T.Matrix3();
  const count=parts.reduce((n,a)=>n+a.part.geometry.attributes.position.count,0);
  const index=[],faces=[];
  const arrays={};
  for(const [name,dim] of Object.entries({position:3,normal:3,color:4,uv:2,hdBands:2})){
    const attr=new T.BufferAttribute(new Float32Array(count*dim),dim);
    g.setAttribute(name,attr);arrays[name]=attr;
  }
  let start=0;
  for(const {part,matrix,key} of parts){
    const {attributes:a,index:idx}=part.geometry;
    const {position,uv,color,hdBands}=a,n=position.count,e=matrix.elements;
    normal.getNormalMatrix(matrix);
    faces.push({first:index.length/3,key,model:part.userData.model});
    for(let i=0;i<n;i++){
      const j=start+i;
      p.fromBufferAttribute(position,i).applyMatrix4(matrix);
      arrays.position.setXYZ(j,p.x,p.y,p.z);
      p.fromBufferAttribute(a.normal,i).applyNormalMatrix(normal);
      arrays.normal.setXYZ(j,p.x,p.y,p.z);
      arrays.uv.setXY(j,uv.getX(i),uv.getY(i));
      arrays.color.setXYZW(j,color?.getX(i)??1,color?.getY(i)??1,color?.getZ(i)??1,
        color?.itemSize===4?color.getW(i):1);
      arrays.hdBands.setXY(j,e[13]+e[5]*hdBands.getX(i),e[13]+e[5]*hdBands.getY(i));
    }
    for(let i=0;i<(idx?.count??n);i++)index.push(start+(idx?idx.getX(i):i));
    start+=n;
  }
  g.setIndex(index);
  const mesh=new T.Mesh(g,parts[0].part.material);
  mesh.userData.fieldFaces=faces;
  return mesh;
}

function buildField(kit,rows,lod,remap,pick){
  const {T,instantiate,disposeModel}=kit;
  const cell=new T.Group(),groups=new Map(),small=new Map();
  const owner={sources:[],shapes:[],screens:[],release:disposeModel};
  fieldOwners.set(cell,owner);
  for(const row of rows){
    if(!groups.has(row.id))groups.set(row.id,[]);
    groups.get(row.id).push(row);
  }
  const pin=new T.Object3D();
  function add(mesh,part){
    mesh.name=part.name;
    mesh.layers.mask=part.layers.mask;
    mesh.castShadow=part.castShadow;mesh.receiveShadow=part.receiveShadow;
    mesh.userData={...part.userData,...mesh.userData};
    if(!pick||part.userData.noPick){
      mesh.userData.noPick=true;
      mesh.raycast=()=>{};
    }
    if(mesh.isInstancedMesh){
      mesh.computeBoundingBox();mesh.computeBoundingSphere();
    }else if(!mesh.geometry.boundingSphere)mesh.geometry.computeBoundingSphere();
    cell.add(mesh);
  }
  try{
    for(const [id,items] of groups){
      const source=instantiate(id,lod,{remap,scope:'wild'});
      if(!source)continue;
      owner.sources.push(source);
      const places=items.map(({p,yaw,k})=>{
        pin.position.set(p.x,p.y,p.z);pin.rotation.y=yaw;pin.scale.setScalar(k);
        pin.updateMatrix();return pin.matrix.clone();
      });
      const keys=items.map(t=>t.key);
      const bounds=new T.Box3().setFromObject(source);
      const tall=items.some(row=>row.k*bounds.max.y>2.35);
      const screen=tall?{boxes:places.map(m=>bounds.clone().applyMatrix4(m)),keys,parts:[]}:null;
      if(screen)owner.screens.push(screen);
      for(const part of source.children){
        const mat=part.material,g=part.geometry;
        part.updateMatrix();
        const matrices=places.map(m=>m.clone().multiply(part.matrix));
        // 透明面需要逐件排序，水面另有代理，独立层和动态件不可挪进主通道。
        const separate=mat.transparent||mat.name==='city/water'||part.name==='city/water'||
          part.layers.mask!==1||part.userData.hd2dWater||part.userData.worldPick||part.userData.moving;
        if(!separate&&(items.length>=3||tall)){
          const mesh=new T.InstancedMesh(g,mat,items.length);
          matrices.forEach((m,i)=>mesh.setMatrixAt(i,m));
          mesh.userData.instanceKeys=keys;
          add(mesh,part);
          screen?.parts.push({mesh,matrices});
        }else{
          const attr=g.attributes;
          const merge=!separate&&attr.normal&&attr.uv&&attr.hdBands&&!g.morphAttributes.position;
          const bucket=[mat.id,part.layers.mask,+part.castShadow,+part.receiveShadow,+!!part.userData.noPick].join('/');
          for(const [i,matrix] of matrices.entries()){
            if(merge){
              if(!small.has(bucket))small.set(bucket,[]);
              small.get(bucket).push({part,matrix,key:keys[i]});
            }else{
              const mesh=new T.Mesh(g,mat);
              mesh.applyMatrix4(matrix);mesh.userData.fieldKey=keys[i];
              add(mesh,part);
              screen?.parts.push({mesh,index:i});
            }
          }
        }
      }
    }
    for(const pieces of small.values()){
      const [{part,matrix,key}]=pieces;
      if(pieces.length===1){
        const mesh=new T.Mesh(part.geometry,part.material);
        mesh.applyMatrix4(matrix);mesh.userData.fieldKey=key;add(mesh,part);
      }else if(pieces.every(e=>e.part.geometry===part.geometry)){
        const mesh=new T.InstancedMesh(part.geometry,part.material,pieces.length);
        pieces.forEach((item,i)=>mesh.setMatrixAt(i,item.matrix));
        mesh.userData.instanceKeys=pieces.map(item=>item.key);add(mesh,part);
      }else{
        const mesh=joinField(T,pieces);
        owner.shapes.push(mesh.geometry);mesh.geometry.computeBoundingBox();add(mesh,part);
      }
    }
    return cell;
  }catch(error){freeField(cell);throw error;}
}

function mountField(decor,assets,kit,placements,lod,origin,remap,pick){
  const cells=new Map(),revision=kit.kitRevision();
  const counts={},screens=[];
  for(const item of placements){
    const {id,p,yaw,k,key,frame}=item;
    if(frame||key.startsWith('vista/')||key.endsWith('/float')||id.includes('.waterFeature.')){
      const finish=frame||id.startsWith('nature.')?remap:{};
      const obj=assets.fixed('field/'+key,[revision,lod,item,finish],()=>
        kit.instantiate(id,lod,{remap:finish,scope:'wild'})??new kit.T.Group(),kit.disposeModel);
      if(!obj?.children.length)continue;
      obj.position.set(p.x,p.y,p.z);obj.rotation.y=yaw;obj.scale.setScalar(k);
      obj.userData.fieldKey=key;
      if(frame)obj.traverse(o=>{
        o.userData.noPick=true;o.userData.layer=2;o.layers.set(2);o.raycast=()=>{};
      });
      decor.add(obj);
      if(key.startsWith('vista/'))obj.userData.cutKind='lot';
    }else{
      const cell=[Math.floor((origin.x+p.x+21)/42),Math.floor((origin.z+p.z+21)/42)].join(',');
      if(!cells.has(cell))cells.set(cell,[]);
      cells.get(cell).push(item);
    }
  }
  for(const [cell,rows] of cells){
    const part=assets.fixed('field/cell/'+cell,[revision,lod,remap,pick,rows],
      ()=>buildField(kit,rows,lod,remap,pick),freeField);
    if(!part)continue;
    const owner=fieldOwners.get(part);
    const loaded=new Set(owner.sources.map(s=>s.name));
    for(const row of rows)if(loaded.has(row.id))counts[row.id]=(counts[row.id]??0)+1;
    screens.push(...owner.screens);
    decor.add(part);
  }
  return {counts,screens};
}

// 在独立深度层建好后，只收起穿过人物和前方路面的整棵树。各材质槽沿用同一份
// 可见序列，树冠不会与树干分离。无检测函数时恢复完整实例，供下一帧复用与投影。
export function fieldSight(field,obstructs){
  for(const screen of fieldOwners.get(field)?.screens??[]){
    const {boxes,keys,parts}=screen;
    const visible=boxes.map((b,i)=>!obstructs?.(b,screen.visible?.[i]===false));
    if(visible.every((v,i)=>v===(screen.visible?.[i]??true)))continue;
    screen.visible=visible;
    const kept=keys.filter((_,i)=>visible[i]);
    for(const {mesh,matrices,index} of parts){
      if(!matrices){mesh.visible=visible[index];continue;}
      let count=0;
      for(let i=0;i<matrices.length;i++)if(visible[i])mesh.setMatrixAt(count++,matrices[i]);
      mesh.count=count;mesh.instanceMatrix.needsUpdate=true;
      mesh.userData.instanceKeys=kept;
    }
  }
}

// 三维带状网格。使用相邻截面的实际公共边，每块坡裙向下封闭，消除斜角拼缝。
function ribbonMesh(parent,box,color,finish,kind,top=false,smooth=false){
  const positions=[],uv=[],colors=[],indices=[];
  const shared=smooth?new WeakMap():null;
  function vertex(p){
    if(shared){
      // 潮线高光沿连续岸坡过渡，坡顶与垂直岩壁分属两个网格，保持清楚的折角。
      const index=shared.get(p);
      if(index!==undefined){indices.push(index);return;}
      shared.set(p,positions.length/3);indices.push(positions.length/3);
    }
    positions.push(p.x,p.y,p.z);
    uv.push((p.x+p.y*.41)*.52,(p.z+p.y*.85)*.52);
    if(kind)colors.push(...(p.dye??color));
  }
  function panel(a,b,c,d){
    // 左右岸绕序相反。积雪与雨水读几何法线，不能依赖双面材质在片元阶段翻面。
    const reverse=top&&(b.z-a.z)*(c.x-a.x)<(b.x-a.x)*(c.z-a.z);
    vertex(a);vertex(reverse?c:b);vertex(reverse?b:c);
    if(d!==a){
      const flip=smooth?(c.z-a.z)*(d.x-a.x)<(c.x-a.x)*(d.z-a.z):reverse;
      vertex(a);vertex(flip?d:c);vertex(flip?c:d);
    }
  }
  function flush(isWater=false,tread=false){
    if(!positions.length)return;
    const mesh=box(parent,kind?'#ffffff':color,0,0,0,1,1,1,finish);
    const g=mesh.geometry=mesh.geometry.clone(),attribute=g.attributes.position.constructor;
    g.clearGroups();g.setIndex(shared?indices:null);
    g.setAttribute('position',new attribute(positions,3));
    g.setAttribute('uv',new attribute(uv,2));
    if(kind)g.setAttribute('color',new attribute(colors,3));
    g.deleteAttribute('normal');g.computeVertexNormals();g.computeBoundingSphere();g.computeBoundingBox();
    mesh.material=mesh.material.clone();
    mesh.material.side=2;mesh.material.vertexColors=!!kind;
    if(kind){mesh.userData.fieldSurface=kind;mesh.userData.fieldTread=tread;}
    mesh.userData.temporary=true;
    if(isWater)mesh.userData.hd2dWater=true;
  }
  return {panel,flush};
}

export function renderWildV4(root,scene,assets,sections,kit){
  const info=scene.wilderness?.terrainV4,view=scene.space;
  if(!scene.frame?.metre||!info||!view||!wildSkins[info.biome]||!scene.here.lit||scene.here.source==='stake')return false;
  const {T,group,box,rod,rock,batch}=kit;
  const {biome,banks=0}=info,far=assets.detail.far;
  const upper=banks>=3,grove=biome==='forest'&&upper,meadow=biome==='ridge'&&upper;
  const fort=biome==='clay'&&!upper;
  const shaft=biome==='slate'&&info.frame?.endsWith('.archSpandrel');
  const quarry=biome==='slate'&&!shaft&&!upper;
  const moraine=biome==='ice'&&banks%3===0;
  const tideway=biome==='reef'||biome==='fen';
  const shoal=biome==='fen'&&!upper;
  const eroded=biome==='reef'||biome==='slate';
  const pool=biome==='ruin'&&info.frame?.endsWith('.reedFront');
  const temple=biome==='ruin'&&!pool;
  const wet=tideway||pool,snow=biome==='ice';
  const {colors:[trail,rim,wall],strata,canopy,ledge,under,crown}=shoal?{
    colors:['#ab926b','#818051','#414843'],strata:['riverPebble','sylvaneMossFoot','fenMud'],
    canopy:['tree.willow.a','tree.willow.c'],ledge:['bankRoots','reeds','shrub.reed.m'],
    under:['shrub.reed','shrub.mossClump'],crown:'arch.mineBell'
  }:moraine?{
    colors:['#afcede','#83afbf','#3e678d'],strata:['snowSlush','glacier','glacier'],
    canopy:['iceShard','snowCedar','snowIce.iceArch'],ledge:['snowIce.cornice','rockSet.moraine.m','snowIce.drift.m'],
    under:['snowIce.crackEdge','rockSet.moraine'],crown:'snowIce.iceArch'
  }:quarry?{
    colors:['#a88a64','#826346','#4b3d38'],strata:['riverPebble','blackwellShale','strataRock'],
    canopy:['strataRidge','basaltColumn','basaltOrgan'],ledge:['rockSet.rubble.l','rockSet.boulder','rockSet.moraine'],
    under:['rockSet.rubble','grass.tuft.2'],crown:'arch.liftShaft.winchTimber.h12'
  }:shaft?{
    colors:['#9b806b','#776458','#403949'],strata:['strataRock','blackwellShale','blackwellShale'],
    canopy:['basaltOrgan','tree.deadTree.c','strataRidge'],ledge:['rockSet.basaltColumns','rockSet.rubble.l','basaltColumn'],
    under:['rockSet.rubble','rock.m'],crown:'arch.liftShaft.winchTimber.h12'
  }:pool?{
    colors:['#9c9a77','#596c57','#3c5552'],strata:['riverPebble','tidalWet','blackwellShale'],
    canopy:['tree.willow.a','tree.willow.c','tree.deadTree.a'],ledge:['ruinPiece.fallenColumn','bankRoots','reeds'],
    under:['shrub.reed','shrub.mossClump'],crown:'ruinPiece.altarBlock'
  }:meadow?{
    colors:['#c6b277','#859058','#565459'],strata:['riverPebble','sylvaneMossFoot','blackwellShale'],
    canopy:['tree.cedar.a','tree.pine.b','tree.deadTree.b'],ledge:['rockSet.moraine','fallenLog','rockSet.rubble.l'],
    under:['shrub.grassTuft','grass.tuft.1','shrub.fern'],crown:'arch.liftShaft.cableWheel.h12'
  }:fort?{
    colors:['#c09068','#96674c','#643c31'],strata:['strataRock','ochreCliff','ochreCliff'],
    canopy:['tree.deadTree.a','ruinPiece.gateRow','ruinPiece.brokenWall.m'],
    ledge:['ruinPiece.fallenColumn','ruinPiece.stairRuin','rockSet.rubble.l'],
    under:['grass.tuft.3','shrub.grassTuft','rockSet.rubble.m'],crown:'arch.stoneArchway.alden'
  }:grove?{
    colors:['#af8957','#776436','#493926'],strata:['mud','sylvaneMossFoot','lichenRock'],
    canopy:['tree.oak.a','tree.oak.b','tree.deadTree.a'],ledge:['fallenLog','rockSet.boulder.m','rootSystem.rootMat.s6'],
    under:['grass.tuft.3','shrub.fern','shrub.grassTuft'],crown:'arch.watchTower'
  }:wildSkins[biome];
  const stem=stableCode(scene.frame.layout+'/'+biome);
  const field=group(root),solid=group(field),skin=group(field),decor=group(field);
  field.name='野地';field.userData.field=true;
  const dye=c=>new T.Color(c).toArray(),tread=dye(trail),bank=dye(rim),face=dye(wall);
  const blendDye=(a,b,t,k=1)=>a.map((v,i)=>blend(v,b[i],t)*k);
  // 阴坡是针叶覆土，向溪一侧则走露出的苔岩。两者都不用城镇卵石铺路。
  const [roadKind,edgeKind,cliffKind]=biome==='forest'&&!grove?[strata[1],strata[0],strata[2]]:strata;
  const ground=ribbonMesh(skin,box,tread,'stone',roadKind,true),edge=ribbonMesh(skin,box,bank,'rock',edgeKind,true,wet||snow);
  // 踩实带与草肩之间共用一层裸土，顶点颜色从足迹渐退到沟坎。
  // 阶石为独立带，单独拼边角，不拿整幅砖墙贴图充作踏面。
  const paving=ribbonMesh(skin,box,tread,'stone',pool?'blackwellShale':fort?'ochreCliff':'strataRock',true);
  const cliff=ribbonMesh(skin,box,face,'rock',cliffKind),plank=ribbonMesh(skin,box,dye('#ad8058'),'wood','boardwalk',true);
  const water=ribbonMesh(skin,box,snow?'#8bbdcc':biome==='fen'?'#365755':'#2b6272','stone');
  const below=(p,y)=>({...p,y});
  const point=(p,nx,nz,h,y=p.y)=>({x:p.x+nx*h,y,z:p.z+nz*h});
  const mark=scene.wilderness.landmark;
  const shape=stem%3;
  // 同一地标有不同的营造方式。窑塔分独炉和排烟塔，井口有木绞盘和缆轮，
  // 湿岸按岸宽设高灯塔或小型航标，苇海有鸣钟台和高脚望楼。
  const alternatives={
    clay:[crown,'arch.chimneyStack.ironTriple.h12','arch.chimneyStack.brickTall.h12'],
    slate:['arch.liftShaft.cableWheel.h12','arch.liftShaft.winchTimber.h12','arch.liftShaft.cageTower.h12'],
    ice:[crown,'snowIce.iceArch.m','iceShard'],
    ruin:[crown,'ruinPiece.gateRow.m','arch.stoneArchway.t3'],
    ridge:[crown,'rockSet.basaltColumns.l','windTor']
  };
  const landmark=pool?'ruinPiece.altarBlock':fort||meadow||quarry?crown:alternatives[biome]?.[shape]??(
    biome==='forest'&&!grove?'tree.giantTrunk.b':
    biome==='reef'&&banks<3?'arch.portBeacon':
    biome==='fen'&&banks<3?'arch.mineBell':crown);
  const hero=landmark.startsWith('arch.')?landmark:'nature.'+landmark;
  const placements=[],counts=new Map();
  const model=(id,{x,y,z},yaw,k,key,frame=false)=>{
    // 限额在分块和多材质拆分以前计算，前后两岸、邻段、桥头共用。
    const cap=mark&&id===hero&&!key.startsWith('vista/')?2:3;
    if((counts.get(id)??0)>=cap)return false;
    counts.set(id,(counts.get(id)??0)+1);
    placements.push({id,p:{x,y,z},yaw,k,key,frame});
    return true;
  };
  const fertile=meadow||fort||['forest','fen','ruin','reef'].includes(biome);
  const deep=Math.min(...view.links.flatMap(l=>l.path.map(p=>p.y)),view.foot.y)-16;
  // 低矮的风化带也用真实三角面，沿岸向路心稀疏。叶尖和砾石跟随同一阵风，
  // 不把高草或大件移入可走格。顶点留在合批的地面通道。
  function wrack(q,nx,nz,seed){
    const forest=biome==='forest',stony=fort||temple||biome==='slate'||pool;
    const count=forest?17:stony?10:7;
    const drift=seed*.01;
    for(let i=0;i<count;i++){
      const spin=drift+2.4*i,dx=Math.sin(spin),dz=Math.cos(spin);
      const x=.13+.86*Math.cos(spin*3.73),z=.66*Math.sin(spin*3.33);
      const p=point(point(q,nx,nz,x),nz,-nx,z,q.y+.014+.021*dz*dz);
      const r=(forest?.085:stony?.16:.096)*(.42+Math.abs(dx));
      const rise=forest?.018:stony?.043:.029;
      const a=point(p,dx,dz,-r,p.y-rise),b=point(p,dz,-dx,r*.54);
      const c=point(p,dx,dz,r,p.y-rise),e=point(p,dz,-dx,-r*.46);
      p.y+=rise;
      p.dye=forest?blendDye(tread,face,.16+.31*dz*dz,1.51+dx):
        blendDye(tread,bank,.57+.35*dz,.93+.56*dx);
      a.dye=c.dye=face;b.dye=e.dye=blendDye(p.dye,bank,.54);
      const chips=stony?paving:ground;
      chips.panel(a,b,p,e);chips.panel(c,e,p,b);
    }
  }
  // 道旁先有一圈细砾，再从沟缝生出草丛、根须或一片片碎岩，按簇改变疏密。
  function scatter(p,nx,nz,seed,r){
    const wetGrass=fertile&&seed%4!==0;
    const n=3+seed%6;
    for(let i=0;i<n;i++){
      const f=Math.sin(seed+i*7.14),side=(i/n-.5)*r;
      const q=point(point(p,nx,nz,f*.23),nz,-nx,side);
      const w=.036+Math.abs(f)*.103;
      if(i<2||!wetGrass){
        const b=rock(solid,i%2?rim:wall,q.x,q.y-.013,q.z,w*(i?1:1.8),w*(i?.46:.84),w*1.2);
        b.rotation.y=seed*.31+i;
      }else{
        const tall=biome==='fen'?1.9:1;
        const top=point(q,nx,nz,.18*f,q.y+(.09+w*1.63)*tall);
        top.dye=blendDye(bank,tread,.26,1.65);
        const a=point(q,nz,-nx,-w*.45,q.y-.05),b=point(q,nz,-nx,w*.45,q.y-.05);
        a.dye=b.dye=face;
        edge.panel(a,top,b,a);
      }
    }
  }
  // 沙滩和沼岸由滩肩逐渐没入潮线。细砾与草根在同一折线的实测高程落脚。
  function strand(p,q,seed,key){
    if(!wet||far||seed%5>2||!free(p,.52))return;
    const a=Math.atan2(q.x-p.x,q.z-p.z);
    const fen=biome==='fen'||pool,k=.39+.36*((seed>>>4)%89)/89;
    if(fen||seed%7===0){
      const tufts=fen?['shrub.reed','shrub.reed.m','reeds']:['grass.tuft.3','shrub.grassTuft'];
      species(tufts,below(p,p.y-.084),a,k,key,seed>>>8);
    }
    for(let i=0;i<(fen?2:4);i++){
      const t=((seed>>>(i*4))&15)/16,size=(.12+.23*Math.cos(t*4)**2)*(fen?.72:1);
      const stone=rock(solid,i%2?wall:rim,blend(p.x,q.x,t),blend(p.y,q.y,t)-size*.22,blend(p.z,q.z,t),
        size*1.38,size*(.6+t*.4),size*.93);
      stone.rotation.y=a+t;
    }
    // 从浅滩折线向外长出浅水芦丛，海岸则以横向礁脊打断均匀的白沫。
    if(seed%3===0&&Math.abs(p.y-tide)<.55){
      const lift=fen?.08:.21;
      for(let i=0;i<4;i++){
        const u=(i-1.5)*.36,v=Math.cos(seed+i*1.6)*.53;
        const x=p.x+u*Math.sin(a)+v*Math.cos(a),z=p.z+u*Math.cos(a)-v*Math.sin(a);
        const r=rock(solid,wall,x,tide-.18,z,.42-.12*v,.32+lift+.14*v,.28+u*.13);
        r.rotation.y=a+v;
        if(!fen)continue;
        for(let j=0;j<5;j++){
          const w=Math.sin(seed+1.6*j),y=tide+.32+.52*w*w+.27*u;
          const root={x:x+.14*w,y:tide-.15,z:z+.13*Math.cos(j),dye:face};
          const tip={x:root.x+.19*w,y,z:root.z+.11*u,dye:blendDye(bank,tread,.36,1.93)};
          edge.panel(root,tip,point(root,Math.cos(j),Math.sin(j),.083),root);
        }
      }
    }
  }
  const path=view.links.filter(l=>l.kind==='curve'&&l.curve);
  const landings=[view.deck,...view.landings].filter(Boolean);
  // 潮间带共享同一条海平线。每座岛的坡脚穿过水面，不会在两岸之间叠出几片不同高度的水。
  const tide=(pool?-.116:-.64)-(scene.frame.origin?.y??0);
  if(wet){
    const q=(x,z)=>({x:view.foot.x+x,y:tide,z:view.foot.z+z});
    water.panel(q(-96,-96),q(-96,96),q(96,96),q(96,-96));
  }
  const clearPath=(p,r)=>!path.some(l=>l.path.some((v,i)=>
    (v.x-p.x)**2+(v.z-p.z)**2<(r+l.curve.sections[i].width*.5)**2));
  const free=(p,r)=>clearPath(p,r)&&
    !landings.some(v=>Math.abs(p.x-v.x)<=v.halfWidth+r+.55&&Math.abs(p.z-v.z)<=v.halfDepth+r+.55);
  // promontory 同时参与旧档选址与远山退让，保留其外沿。主体沿有支撑的内岸回收。
  // 朝向与路碑绑定；从邻区看也不跟随观察者旋转。井架在支路旁需要退回原来的崖嘴。
  function towerSeat({foot,front}){
    const dx=foot.x-front.x,dz=foot.z-front.z;
    const end=promontory(foot,front);
    const setback=biome==='slate'&&!shaft?2.4:meadow?-.72:.17;
    const inner={x:foot.x+4.36*dx-4.49*dz,z:foot.z+1.28*dz+setback*dx,y:end.y};
    for(const f of [0,.25,.5,.75]){
      const q={x:blend(inner.x,end.x,f),y:end.y,z:blend(inner.z,end.z,f)};
      if(free(q,1.81))return q;
    }
    return end;
  }
  const tower=mark&&towerSeat(mark);
  const reserved=tower?[{p:tower,r:3.25}]:[];
  const vacant=(p,r)=>free(p,r)&&reserved.every(v=>Math.hypot(p.x-v.p.x,p.z-v.p.z)>r+v.r);
  const species=(list,p,yaw,k,key,seed)=>{
    for(let i=0;i<list.length;i++){
      const id='nature.'+list[(seed+i)%list.length];
      // 山口相邻岩组避免重复相同的层纹和剪影，给地标的副峰留出位置。
      if(biome==='ridge'&&key.endsWith('/mass')&&placements.some(q=>
        q.id===id&&Math.hypot(q.p.x-p.x,q.p.z-p.z)<14))continue;
      if(model(id,p,yaw,k,key))return true;
    }
    return false;
  };
  // 一簇由一件定形的岩块或乔木、根旁的低草、稀疏的碎屑构成。生长处之间留空，
  // 小草、崩片直接随地表提交。靠路的根茎与民居、桥口都留出实际通行宽度。
  function thicket(site,nx,nz,seed,key,high,inner){
    if(wet&&high&&site.y<tide+.44)high=false;
    const yaw=Math.atan2(nx,nz),rnd=(seed%109)/109;
    const size=(high?.63:.46)+.31*rnd,r=high?2.16:1.21;
    if(!vacant(site,r))return;
    const cluster=biome==='forest'&&!grove&&high?['tree.oak.c','tree.pine.a','tree.deadTree.a']:
      high?canopy:biome==='ridge'&&!meadow&&stem%2?[ledge[0],'rockSet.stalagmite','rockSet.boulder.m']:ledge;
    const base=below(site,site.y-(high?.27:.13));
    if(species(cluster,base,yaw+.56*rnd,size,key+'/mass',seed>>>5)){
      reserved.push({p:site,r});
      if(biome==='fen'&&site.y<tide+.5){
        const leaf=point(site,nx,nz,1.65,tide+.028);
        if(free(leaf,.85))model('nature.lilypad',leaf,yaw,.71,key+'/pad');
      }
    }
    if(far)return;
    const side=rnd>.46?1:-1;
    // 从毗邻的岸线顶点取高度，抬起岩唇时不把脚边小草一起抬到空中。
    const q=below(inner,inner.y-.045);
    if(free(q,.52)){
      species(under,q,yaw+side,.42+.39*rnd,key+'/under',seed>>>11);
      scatter(q,nx,nz,seed%1511,1.15);
    }
  }
  // 断柱沿淹没的旧渠布置。保留一跨门楣，其余柱只剩埋在泥里的鼓石。
  // 一截落梁指向岸上的缺口，浅滩与芦丛都以本地水位落脚。
  function cistern(d,rings,seed){
    if(d.y-tide>2.4)return;
    const rank=({nx,nz,approach,noise})=>-.94*nz+.36*nx-approach+.31*noise;
    const anchor=rings.filter(q=>!q.mouth&&vacant(q.crest,1.05))
      .sort((a,b)=>rank(b)-rank(a))[0];
    if(!anchor)return;
    const {nx,nz,crest}=anchor,yaw=Math.atan2(nx,nz);
    const level=(u,v,h)=>point(point(crest,nz,-nx,u),nx,nz,v,tide+h);
    const count=3+(seed%3),gap=2.21+((seed>>>6)%41)/100;
    const high=(seed>>>4)%(count-1);
    let previous=null;
    for(let j=0;j<count;j++){
      const u=(j-(count-1)/2)*gap,v=1.4+(j-high)*.14;
      const p=level(u,v,0);
      if(!vacant(p,1.02)){previous=null;continue;}
      const key=d.id+'/cistern/'+j,old=stableCode(key+seed);
      const h=(j===high||j===high+1)?3.08+.21*(seed%6):.52+(old%10)*.17;
      const groupOfStones=group(decor);
      groupOfStones.userData.cutKind='lot';
      const drum=(s,t,y,w,height,depth,color,turn=0)=>{
        const q=level(s,t,y);
        box(groupOfStones,color,q.x,q.y,q.z,w,height,depth,'stone').rotation.y=yaw+turn;
      };
      drum(u,v,-1,1.47,2.56,1.68,'#565958',.09);
      drum(u,v,.32,1.16,.21,1.28,'#849489');
      const courses=Math.max(1,Math.round((h-.39)/.56));
      for(let k=0;k<courses;k++){
        const step=(h-.39)/courses;
        drum(u+.04*Math.cos(k*1.9+j),v,.39+(k+.5)*step,.71,Math.abs(step)+.02,.8,
          k%3?'#838879':'#69746b',.053*Math.cos(old+k));
      }
      if(h>3){
        drum(u,v,h+.065,1.14,.19,1.1,'#9da087');
        drum(u,v,h-.17,.93,.13,.98,'#73674b');
        drum(u,v,.66,.86,.18,.92,'#6a725a');
        for(const side of [-1,1])drum(u+.27*side,v-.38,(h+.7)/2,.11,h-.88,.125,'#a7a68b');
        if(j===high+1&&previous===high){
          drum(u-gap*.5,v-.07,h+.36,gap+1.51,.46,.94,'#7e8469');
          drum(u-gap*.5,v-.07,h+.62,gap+1.74,.11,1.07,'#586a42');
          species(['shrub.ivyWall','shrub.ivyWall.m'],level(u-.82,v-.58,h-.53),yaw+Math.PI,1.12,key+'/vine',old);
          species(['shrub.mossClump','shrub.mossClump.m'],level(u+.12,v-.07,h+.55),yaw,.94,key+'/moss',old);
        }
      }
      batch(groupOfStones);
      previous=j;
      reserved.push({p,r:.65});
      const q=level(u+.21,v-.61,-.11);
      species(['shrub.reed','reeds','shrub.reed.m'],q,yaw+.61,.79,key+'/rush',old);
      for(let k=0;k<5;k++){
        const b=level(u+.83*Math.sin(k*3.7+old),v+.97*Math.cos(k+old),-.13);
        rock(solid,k%2?rim:wall,b.x,b.y,b.z,.66,.32+.08*(k%3),.47).rotation.y=old+k;
      }
      const pad=level(u+.81,v-1.36,.012);
      if(free(pad,.5))model('nature.lilypad',pad,old,.55,key+'/leaves');
    }
  }
  // 沿崖把破墙接成有转折的短廊。台基从岩脚连续砌到柱根，朝内的一面留给祭道。
  function gallery(d,rings,seed){
    let rank=-1,chosen;
    for(const row of rings){
      const {crest,nx,nz}=row;
      const p=point(crest,nx,nz,1.23,d.y+.24);
      const along=t=>point(p,nz,-nx,t);
      if(![-3.6,-1.8,0,1.8,3.6].every(t=>vacant(along(t),1.35)))continue;
      const score=row.noise*.63-row.approach*.9+Math.max(Math.abs(nx),Math.abs(nz))
        +((seed&3)?-1.24*nz-.65*nx:1.18*nx+.32*nz);
      if(score>rank){chosen={p,nx,nz,along};rank=score;}
    }
    if(!chosen)return;
    const {p,nx,nz,along}=chosen,yaw=Math.atan2(-nx,-nz);
    const block=(q,w,h,b,k,parent=solid)=>{
      const stone=box(parent,k,q.x,q.y-h/2,q.z,w,h,b,'stone');
      stone.rotation.y=yaw;
    };
    const form=(seed>>>9)%4,half=form===3?3.51:4.78;
    const turn=(seed&128)?1:-1;
    // 风化层从水下向上收进柱础，前端沿缓坡插进本岸。缺口两侧各保留一段砌面。
    const baseY=t=>d.y+1.39+.14*t*turn+.38*Math.sin(t*.71+form);
    const seat=(t,r=0,h=0)=>point(along(t),nx,nz,r,baseY(t)+h);
    const count=18,rows=[];
    for(let i=0;i<=count;i++){
      const t=half*(2*i/count-1),end=(Math.abs(t)/half)**4;
      const chip=(stableCode(seed+'/buttress/'+i)%100)/100;
      const drop=.57*end+.33*chip,reach=1.53+.61*chip-.72*end;
      const lip=seat(t,-reach,-drop*.46),back=seat(t,reach+.23,-drop);
      lip.dye=blendDye(bank,tread,chip,.73);
      back.dye=blendDye(face,bank,chip);
      const foot=seat(t*1.41,3.66+chip*1.57,-3.44-chip);
      const slope=seat(t*1.22,-3.14-chip,-1.18-drop);
      const scree=seat(t*1.31,-4.06-1.35*chip-.65*Math.cos(t*1.61+form),-3.47-drop-.94*chip);
      const row=[below(scree,deep),scree,slope,lip,seat(t),back,seat(t*1.14,reach+.67,-1.1-drop),
        foot,below(foot,deep)];
      if(i)for(let j=0;j<row.length-1;j++){
        const prev=rows.at(-1);
        (j===3||j===4?edge:cliff).panel(prev[j],row[j],row[j+1],prev[j+1]);
      }
      if(!i||i===count){
        const butt=seat(t*1.37,0,-2.36-chip);
        for(let j=0;j<row.length-1;j++)cliff.panel(row[j],row[j+1],butt,row[j]);
        cliff.panel(row.at(-1),row[0],butt,row.at(-1));
      }
      if(chip>.51&&Math.abs(t)>.94){
        const q=seat(t,-reach,-drop*.46-.18);
        scatter(q,nx,nz,seed%599+i,.86);
        if(i%3===1)species(['shrub.mossClump','rockSet.rubble.m'],q,yaw+chip,.57+chip*.27,d.id+'/rubble/'+i,i);
      }
      rows.push(row);
    }
    // 柱廊沿坡错层；塌阶用短砌块咬住坡肩，散落石料的方向沿着缺口。
    const pieces=[
      [['roadRuin',.45,.17],['ruinPiece.stairRuin',-2.73,-.82]],
      [['ruinPiece.fallenColumn.m',-2.1,.16],['ruinPiece.gateRow',2.03,.33]],
      [['ruinPiece.gateRow.m',-1.96,.43],['ruinPiece.brokenWall.m',2.26,-.14]],
      [['ruinPiece.stairRuin.m',-1,-.26],['ruinPiece.brokenWall',1.86,.62]]
    ][form];
    for(const [i,[name,t,r]] of pieces.entries()){
      const q=seat(t*turn,r,-.23);
      model('nature.'+name,q,yaw+(i?.28:-.14)*turn,1.21,d.id+'/portico/'+i);
      reserved.push({p:q,r:1.87});
    }
    const stair=turn*.78;
    // 从台顶的根须垂向砌缝，斜着沉入台脚的片石压住坡裙。
    const buttress=seat(-turn*2.64,-1.37,-.66);
    if(free(buttress,1.17)){
      species(['buttressRoots','rootSystem.buttress.s6'],buttress,yaw,.51,d.id+'/buttress',seed);
      for(let i=0;i<6;i++){
        const q=seat(-turn*(2.3+.31*i),-1.43-.25*i,-.41-.16*i);
        rock(solid,i%2?wall:rim,q.x,q.y,q.z,1.33,.68,.8).rotation.y=yaw+.22*i;
      }
    }
    for(let i=0;i<9;i++){
      const q=seat(stair+.12*Math.sin(i+seed),-.67-i*.38,.19-i*.197);
      if(!clearPath(q,1.01))break;
      block(q,2.16-.24*(i%3),.74,.51,i%2?'#827667':'#9c8971');
    }
    for(const [i,t] of [turn*(half-1.04),-turn*(half-1.12),-.41*turn].entries()){
      if(i===2&&form%2)continue;
      const q=seat(t,.87,-.39),h=i?1.28+((seed>>>(5*i))&15)*.105:4.27+.64*Math.cos(seed);
      const column=group(decor);
      column.userData.cutKind='lot';
      block(below(q,q.y+.59),1.16,.88,1.12,'#756854',column);
      const courses=Math.ceil((h-.59)/.61),lift=(h-.59)/courses;
      for(let j=1;j<=courses;j++){
        const top=point(q,nz,-nx,.053*Math.sin(t+j),q.y+.59+j*lift);
        block(top,j%3?.69:.8,lift+.01,.74,j%2?'#a39880':'#958878',column);
      }
      block(below(q,q.y+h+.29),.96,.29,1.03,'#958878',column);
      batch(column);
      if(i===1)species(['shrub.ivyWall','shrub.mossClump'],seat(t,-.06,.03),yaw,1.12,d.id+'/ivy',seed);
      if(!far&&d===view.deck&&i===0&&info.frame?.endsWith('.lanternFront')&&
        Math.hypot(q.x-view.foot.x,q.z-view.foot.z)<7.8){
        const hook=point(q,nx,nz,-.46,q.y+h+.04);
        model(info.frame,hook,yaw,.49,d.id+'/frame',true);
      }
      reserved.push({p:q,r:1.31});
    }
  }
  // 把斜坡的一部分断面砌成水平踏步，落脚线穿过每级的中间。以接缝处的高差
  // 立踢面，踏步的两边嵌入原土坡。平路的遗石只略高出地表，留出被冲掉的缺口。
  function oldSteps(prev,row,seed,ford){
    const rise=row.p.y-prev.p.y,flat=Math.abs(rise)<.04;
    const grit=Math.sin(seed+row.run*4.1),split=Math.cos(.92*row.run+seed);
    if(!ford&&flat&&split<(fort?.47:-.12))return;
    if(fort&&split<-.41)return;
    const reach=ford?1.18+(shoal?.31:.17)*grit:.83+.13*grit;
    const h=ford?row.p.y+.066+.022*split:blend(row.p.y,prev.p.y,.5)+.047;
    const top=(r,j)=>{
      const q=r.faces[j].road;
      const ratio=reach+(shoal?.24:.09)*Math.cos(r.run*3.4+seed+j*5.7);
      return {x:blend(r.p.x,q.x,ratio),y:h,z:blend(r.p.z,q.z,ratio),
        dye:blendDye(bank,tread,.59+.22*grit,(ford?1.26:1.04)+.24*split)};
    };
    const a=top(prev,0),b=top(prev,1),c=top(row,1),d=top(row,0);
    // 踏面缩进几厘米，缺口处露出下层实地。
    const corners=[a,b,c,d],drain=ford?.081+.026*grit:.037+.032*grit;
    for(const [i,p] of corners.entries()){
      const to=i<2?row.p:prev.p;
      p.x=blend(p.x,to.x,drain);p.z=blend(p.z,to.z,drain);
    }
    paving.panel(a,b,c,d);
    for(const [i,p] of corners.entries()){
      const q=corners[(i+1)%4],y=h-Math.abs(rise)-.091;
      paving.panel(p,q,below(q,y),below(p,y));
    }
  }
  const tracks=path.map(l=>{
    const {sections:profiles,over}=l.curve;
    const stepping=shoal&&over==='water'&&l.from==='fen-1';
    const wood=over&&!stepping&&['forest','fen','ridge','slate','reef'].includes(biome);
    const key=l.from+'/'+l.to,seed=stableCode(stem+'/'+key);
    const waterY=wet?tide:Math.min(l.path[0].y,l.path.at(-1).y)-2.3;
    // 净空轮廓之外增加冲积与车辙宽度，拓宽集中在缓弯和避让处。
    const gain={forest:grove?.14:.24,clay:fort?.1:.23,slate:.18,ice:.36,reef:.16,fen:.13,ruin:.09,ridge:meadow?.11:.16}[biome];
    let run=0;
    const rows=l.path.map((p,i)=>{
      if(i)run+=Math.hypot(p.x-l.path[i-1].x,p.z-l.path[i-1].z);
      const {nx,nz,width}=profiles[i];
      const t=i/(profiles.length-1),f=Math.sin(Math.PI*t);
      const spread=width/2,phase=seed%2317*.01;
      const faces=[-1,1].map((sign,j)=>{
        const original=l.curve.banks?.[i]?.[j]??1.83+.55*Math.cos(run*.51+banks+sign*1.3);
        const end=i<profiles.length*.5?l.path[0]:l.path.at(-1);
        // 旧档可能没有路肩或仍有宽阔的旧断面，接缝附近同样收至岩唇以内。
        const margin=Math.min(original,1.18+Math.max(0,Math.hypot(p.x-end.x,p.z-end.z)-2.4)*.91);
        const grit=(stableCode(key+'/'+i+'/'+j)%128)/128;
        const wave=Math.sin(phase+run*.47+sign*1.13);
        const meander=.63*wave+.25*Math.cos(run*1.37+sign*banks)+.24*(grit-.5);
        const shoulder=margin*clamp(gain*(.78+.42*meander+.14*f));
        const road=point(p,nx,nz,sign*(spread+(over?0:shoulder)));
        const scuff=point(p,nx,nz,sign*(spread*(.47+.29*meander)));
        scuff.dye=blendDye(tread,bank,.23*grit,1.06+.19*meander);
        road.dye=blendDye(tread,bank,over?.12:.54+.37*grit);
        const turf=point(p,nx,nz,sign*(spread+blend(shoulder,margin,.36)),p.y-.058+.043*meander);
        turf.dye=blendDye(bank,tread,.21*grit,.73+.24*meander);
        if(eroded&&!over){
          // 浪线与矿渣沿内弯淤积，凸岸只露一条细边。一直到坡折才换材质。
          road.dye=blendDye(tread,bank,.48+.4*wave,.77+.21*grit);
          turf.dye=blendDye(bank,face,.46+.28*meander,.73+.23*grit);
        }
        const height=biome==='clay'?1.28:biome==='ice'?.96:biome==='ridge'?.84:wet?.22:.54;
        const hump=height*f*Math.max(0,wave)*clamp(margin-1);
        // 雪坡在路口积出连续的浅檐，越过平坡段后才恢复冰壁的深色断面。
        const drift=snow&&!over?1-clamp((Math.hypot(p.x-end.x,p.z-end.z)-2.7)/2.4):0;
        const lip=point(p,nx,nz,sign*(spread+margin+.72*drift),p.y-.23+.14*meander+hump);
        if(lip.y>p.y&&!free(lip,.69))lip.y=p.y-.23;
        lip.dye=blendDye(bank,face,.18+.37*grit);
        if(drift){
          turf.y=blend(turf.y,p.y-.01,drift);
          lip.y=blend(lip.y,p.y-.055,drift);
          lip.dye=blendDye(lip.dye,tread,.82*drift);
          turf.dye=blendDye(turf.dye,tread,.81*drift);
        }
        const shelf=point(lip,nx,nz,sign*(.61+grit*.32+.25*meander),
          wet?blend(lip.y,tide,.77):lip.y-(.51+grit*.41+.43*hump)*(1-.68*drift));
        shelf.dye=blendDye(face,bank,.33,1.08+.22*meander);
        const spill=wet?1.8+1.06*Math.cos(.81*run+sign*phase):1.53+f*(biome==='ridge'?.61:1.81);
        const toe=point(shelf,nx,nz,sign*spill,wet?waterY-.69:p.y-4.2-meander);
        const channel=biome==='ruin'?1.74+f*(1.92+1.12*wave):2.45+f*(3.39+1.66*wave);
        const river=point(p,nx,nz,sign*(spread+channel),waterY);
        if(snow&&over){
          // 雪桥是两座冰舌挤出的拱。净宽从头到尾按扫掠线走，破碎外檐另算；
          // 桥根增厚向内吃进山体，跨中裂隙两侧的底冰收薄、露出蓝冰断面。
          const drift=(1-f)**2,bulge=.41+.29*wave+.32*grit+1.12*drift;
          const cap=point(road,nx,nz,sign*bulge,p.y+.18*meander-.06+.23*drift);
          const fracture=point(cap,nx,nz,sign*(.12+.31*meander),cap.y-.23-.42*grit);
          const ice=point(fracture,nx,nz,-sign*(.11+.25*grit),p.y-1.09-3.64*drift-1.08*grit);
          cap.dye=blendDye(tread,bank,.29+.56*grit);
          fracture.dye=blendDye(bank,face,.18);
          ice.dye=blendDye(face,bank,.21*grit);
          return {road,scuff,turf,lip,shelf,toe,river,margin,cap,fracture,ice};
        }
        if(over!=='water'||wet)return {road,scuff,turf,lip,shelf,toe,river,margin};
        const shore=point(river,nx,nz,sign*(.49+.26*grit),waterY+.22+.31*grit);
        const rubble=point(shore,nx,nz,sign*(.63+.42*wave),waterY+.77+.48*meander);
        const crown=point(rubble,nx,nz,sign*(1.22+.46*grit),
          blend(waterY,p.y,.57+.21*wave)+.53*grit);
        shore.dye=blendDye(face,bank,.38);
        rubble.dye=blendDye(bank,face,.23*grit,1.14+.43*meander);
        const side={road,scuff,turf,lip,shelf,toe,river,margin,shore,rubble,crown};
        if(biome==='ruin'){
          // 桥头两岸从坡脚向墩底长出错落的石滩，在跨中退到水线以下。
          const reach=Math.hypot(p.x-end.x,p.z-end.z);
          const ripple=Math.sin(run*1.78+seed%43+j*2.4);
          const shoal=clamp((10.3+1.1*ripple-reach)/5.4);
          const lift=blend(waterY-.34,p.y-1.13+.43*ripple,shoal);
          side.bar=point(river,nx,nz,-sign*(.32+shoal*(channel-.38+.41*ripple)),lift);
          side.bed=point(side.bar,nx,nz,-sign*(.73+.29*ripple),waterY-.71);
        }
        return side;
      });
      return {p,faces,nx,nz,run};
    });

    return {l,rows,first:0,last:rows.length-1,seed,key,wood,over,waterY,stepping};
  });
  // 截去原来叠在台面上的平坡端头。按极角把接岸整条断面缝到台地扇面，
  // 路面、碎砾、草肩和下方坡裙各自共边，不在交会处叠两层三角片。
  function joinBanks(d,rings,centre){
    const angle=q=>Math.atan2(q.x-d.x,q.z-d.z);
    const arc=(a,b)=>wrap(a-b+Math.PI,tau)-Math.PI;
    const mouths=[];
    for(const track of tracks){
      const {l,rows,over}=track,start=l.from===d.id;
      if(over||!start&&l.to!==d.id||d.id==='hut')continue;
      const end=start?0:rows.length-1,step=start?1:-1;
      let cut=end;
      while(Math.abs(cut-end)+1<rows.length*.5){
        const next=rows[cut+step];
        if(Math.abs(next.p.y-d.y)>.001||Math.abs(next.run-rows[end].run)>2.62)break;
        cut+=step;
      }
      const {p,faces}=rows[cut],a=angle(p);
      const sides=faces.map(side=>({side,offset:arc(angle(side.lip),a)})).sort((x,y)=>x.offset-y.offset);
      const lo=sides[0].offset,hi=sides[1].offset;
      if(lo>=0||hi<=0||hi-lo>=Math.PI||mouths.some(m=>{
        const delta=arc(m.a,a);
        return delta+m.lo<hi+.04&&delta+m.hi>lo-.04;
      }))continue;
      track[start?'first':'last']=cut;
      mouths.push({a,lo,hi,sides,rows,cut,step});
    }
    if(!mouths.length)return rings;
    // 两个近乎相切的路口共用一片平肩。原本两侧的陡坎各自向外伸出，
    // 会在夹角里相穿。让它们先沿出口方向一起向下，再逐渐分成各自的岸带。
    if(mouths.length>1){
      mouths.sort((a,b)=>a.a-b.a);
      for(const [i,m] of mouths.entries()){
        const n=mouths[(i+1)%mouths.length],gap=wrap(n.a+n.lo-m.a-m.hi,tau);
        if(gap>.19)continue;
        const j=m.rows[m.cut].faces.indexOf(m.sides[1].side);
        const k=n.rows[n.cut].faces.indexOf(n.sides[0].side);
        for(let t=0;t<=6;t++){
          const a=m.rows[m.cut+t*m.step],b=n.rows[n.cut+t*n.step];
          if(!a||!b||Math.abs(a.p.y-b.p.y)>.53)break;
          const run=Math.max(Math.abs(a.run-m.rows[m.cut].run),Math.abs(b.run-n.rows[n.cut].run));
          const left=a.faces[j],right=b.faces[k];
          if(run>4.2||Math.hypot(left.lip.x-right.lip.x,left.lip.z-right.lip.z)>3.7)break;
          const f=1-clamp((run-1.35)/3);
          // 两个剖面在同一个沟心点相接，连带裙边也共边，避免把岩壁的背面翻到路上。
          const x=(left.lip.x+right.lip.x)/2,z=(left.lip.z+right.lip.z)/2;
          const y=(a.p.y+b.p.y)/2-.04-.66*(1-f)**2;
          for(const s of [left,right]){
            s.fillet=true;
            for(const q of [s.turf,s.lip]){
              q.y=blend(q.y,s.road.y,f);
              q.dye=blendDye(q.dye,s.road.dye,f*.86);
            }
            s.shelf={x,y,z,dye:blendDye(bank,tread,.73*f)};
            s.toe={x,y:deep,z};
          }
        }
      }
    }
    const joined=rings.filter(row=>mouths.every(m=>{
      const delta=arc(row.a,m.a);
      return delta<m.lo-(m.sides[0].side.fillet?.1:.058)||delta>m.hi+(m.sides[1].side.fillet?.1:.058);
    }));
    for(const mouth of mouths){
      for(const {side} of mouth.sides){
        for(const kind of ['lip','turf','road','scuff']){
          const crest=side[kind],a=angle(crest),nx=Math.sin(a),nz=Math.cos(a);
          const radius=Math.hypot(crest.x-d.x,crest.z-d.z);
          const bed=point(d,nx,nz,radius*.52,centre.y);
          const worn=point(d,nx,nz,radius*.76,centre.y);
          const flat=point(d,nx,nz,radius*.91,blend(centre.y,crest.y,.51));
          bed.dye=blendDye(tread,bank,.08);
          flat.dye=worn.dye=blendDye(tread,crest.dye,.72);
          joined.push({bed,worn,flat,crest,shelf:side.shelf,toe:side.toe,apron:below(side.toe,deep),
            nx,nz,a:wrap(a,tau),noise:.4,approach:1,mouth,fillet:side.fillet,verge:kind==='lip'||kind==='turf'});
        }
      }
    }
    // 岩肩沿接缝切线渐变，斜入弯和前后两条岔路都不弹起尖角。
    for(const row of joined){
      if(row.mouth)continue;
      let nearest=.42,anchor;
      for(const m of mouths)for(const {side} of m.sides){
        const dist=Math.abs(arc(row.a,angle(side.lip)));
        if(dist<nearest){nearest=dist;anchor=side;}
      }
      if(!anchor)continue;
      const weight=1-clamp((nearest-.05)/.37);
      row.approach=Math.max(row.approach,weight);
      const length=q=>Math.hypot(q.x-d.x,q.z-d.z);
      for(const [k,to] of [['bed',.5],['worn',.72],['flat',.88],['crest',1],['shelf',1],['toe',1],['apron',1]]){
        const target=k==='shelf'?anchor.shelf:k==='toe'||k==='apron'?anchor.toe:anchor.lip;
        const q=row[k],r=blend(length(q),length(target)*to,weight);
        q.x=d.x+r*row.nx;q.z=d.z+r*row.nz;
        if(k==='crest'||k==='shelf'||k==='toe')q.y=blend(q.y,target.y,weight);
      }
    }
    return joined.sort((a,b)=>a.a-b.a);
  }
  // 在山脊回望时能读到避难所的门、斜撑和出檐。屋内仍沿用存档里的门位与家具，
  // 只在屋外合批屋盖和外框。沿海的低檐与高山排雪的陡顶各自随长边调向。
  function shelter(d){
    const outside=view.deck?.id!=='hut',port=path.find(l=>l.to==='hut')?.curve.back;
    const timber=biome==='clay'?'#944e32':wet?'#876e4e':'#634633',trim=wet?'#c69968':'#b78a56';
    const roofTone=snow?'#bdccdc':biome==='clay'?'#a65334':wet?'#968052':'#524749';
    const cross=(stem&1)!==0,pitch=snow?.54:wet?.27:.31+.04*shape;
    const span=cross?5.03:4.02,length=cross?8.28:10.36,peak=2.93+(span-.57)*Math.tan(pitch);
    box(solid,'#77523d',d.x,d.y-.135,d.z,9,.27,7,'wood');
    for(const [side,dx,dz] of [['north',0,-1],['south',0,1],['west',-1,0],['east',1,0]]){
      const wall=group(solid,d.x+dx*4.54,d.y,d.z+dz*3.54,Math.atan2(dx,dz));
      const width=dx?7:9,open=side===port,w=open?(width-2.3)/2:width;
      const panel=(tone,x,y,z,b,h,r,material='wood')=>box(wall,tone,x,y,z,b,h,r,material);
      const h=!outside&&dz===1?.58:2.86;
      for(const x of open?[-(width+2.3)/4,(width+2.3)/4]:[0]){
        panel(timber,x,h/2,0,w,h,.15);
        panel(trim,x,h,0,w,.12,.22);
        if(!outside)continue;
        panel('#645e5b',x,.18,.05,w,.48,.27,'stone');
        for(const t of [-1,1]){
          const post=x+t*(w/2-.11);
          panel(trim,post,1.5,.1,.2,3,.25);
          rod(wall,timber,[post,1.97,.21],[post-t*.84,2.8,.21],.13,'wood');
        }
        const bay=w>5?[-w*.24,w*.24]:[0];
        for(const pos of bay){
          panel('#282939',x+pos,1.62,.1,1.36,1.13,.09,'stone');
          for(const v of [-1,0,1])panel(trim,x+pos+.61*v,1.62,.18,.09,1.15,.11);
          for(const v of [-1,1])panel(trim,x+pos,1.62+.57*v,.18,1.52,.14,.19);
        }
      }
      if(!outside)continue;
      if(open){
        panel(trim,0,2.78,.17,2.84,.28,.34);
        const hood=panel(roofTone,0,2.98,.56,3.22,.19,1.37);
        hood.rotation.x=.23;
      }
      if(Boolean(dz)===cross){
        for(let i=0;i<9;i++){
          const rise=(peak-h)/9;
          panel(i%3?timber:trim,0,h+(i+.5)*rise,0,width*(1-i/9),rise+.02,.17);
        }
      }
    }
    if(!outside)return;
    const roof=group(solid,d.x,d.y+peak,d.z,cross?Math.PI/2:0);
    for(const sign of [-1,1]){
      const plane=group(roof);
      plane.rotation.x=sign*pitch;
      const run=span/Math.cos(pitch);
      box(plane,roofTone,0,0,sign*run/2,length,.25,run+.08,'wood');
      for(const x of [-.48,-.24,0,.24,.48])
        box(plane,timber,x*length,.12,sign*run/2,.17,.17,run+.14,'wood');
      box(plane,trim,0,-.1,sign*run,length+.11,.32,.22,'wood');
    }
    box(roof,timber,0,.14,0,length+.45,.29,.36,'wood');
  }
  // 岸边先找足够长的一段可用轮廓，再把同一组物件从水下、桩脚排到岸顶。
  // 不改台面和路口。装卸侧台悬到沟外，冰舌与苇洲则从现有坡折处生长。
  function outcrop(d,rings,seed){
    const saddle=biome==='ridge'&&!meadow&&path.some(l=>l.from===d.id&&l.curve.over==='gap');
    if(!saddle&&!tideway&&!snow&&biome!=='slate'&&biome!=='forest'&&!fort)return;
    const turn=(seed&8)?1:-1;
    const score=q=>(biome==='fen'&&upper?.21:.69)*q.nx*turn-.83*q.nz+q.noise*.68-1.8*q.approach;
    const anchor=rings.filter(q=>!q.mouth&&q.approach<.31&&vacant(q.crest,1.27))
      .sort((a,b)=>score(b)-score(a))[0];
    if(!anchor)return;
    const {crest,nx,nz}=anchor,yaw=Math.atan2(nx,nz);
    const centre=point(crest,nx,nz,.62);
    const at=(t,v,y)=>point(point(centre,nz,-nx,t),nx,nz,v,y);
    const key=d.id+'/bank';
    if(saddle){
      // 索鞍的风标立在桥外岩脊上。系缆顺坡拉到另一块实岩，两根旗杆不占桥口。
      const mast=group(decor);
      mast.userData.cutKind='lot';
      const pin=(p,h)=>[p.x,p.y+h,p.z];
      const h=3.47+(seed%5)*.16;
      const peg=rings.filter(q=>{
        const gap=Math.hypot(q.crest.x-crest.x,q.crest.z-crest.z);
        return !q.mouth&&q.approach<.39&&gap>2.41&&gap<5.2&&vacant(q.crest,.91)&&
          clearPath({x:(q.crest.x+crest.x)*.5,z:(q.crest.z+crest.z)*.5},1.04);
      })
        .sort((a,b)=>score(b)-score(a))[0]?.crest;
      rod(mast,'#72452b',pin(crest,-1.32),pin(crest,h),.2,'wood');
      for(const v of [.69,h-.89,h-.24]){
        box(mast,'#af8760',crest.x,crest.y+v,crest.z,.245,.15,.24,'wood').rotation.y=yaw;
      }
      const arm=at(turn*1.49,-.62,crest.y+h-.38);
      rod(mast,'#966344',pin(crest,h-.32),pin(arm,0),.135,'wood');
      rod(mast,'#63432e',pin(crest,h-1.27),pin(arm,0),.096,'wood');
      model('street.signage.flag',below(arm,arm.y-1.3),yaw+Math.PI,1.46,key+'/flag');
      if(peg){
        const z=2.08;
        rod(mast,'#785030',pin(peg,-1.06),pin(peg,z),.17,'wood');
        const a=pin(crest,h-.91),b=pin(peg,z-.21);
        let prev=a;
        for(let i=1;i<=9;i++){
          const t=i/9,tip=a.map((v,k)=>blend(v,b[k],t)-(k===1?.63*Math.sin(t*Math.PI):0));
          rod(mast,'#967563',prev,tip,.055,'wood');
          if(i%2===1&&i<9)box(mast,i%3?'#a3452e':'#d8b072',tip[0],tip[1]-.21,tip[2],.21,.43,.063,'wood').rotation.y=yaw+.23*i;
          prev=tip;
        }
        reserved.push({p:peg,r:.75});
      }
      batch(mast);
    }else if(biome==='forest'){
      // 腐木从林坡伸到路肩，细根沿木桩外缘爬行，末端埋回落叶层。
      const floor=at(0,-.84,crest.y-.16);
      species(grove?['buttressRoots','fallenLog']:['rootSystem.buttress.s6','fallenLog'],
        floor,yaw+turn*.42,grove?.57:.52,key+'/stump',seed);
      for(const i of [-1,1]){
        const q=at(i*1.33,-.91,crest.y-.18);
        if(free(q,.53))species(['fernBed','shrub.fern','shrub.mossClump'],q,yaw+.27*i,.8,key+'/fern/'+i,seed);
      }
    }else if(fort){
      const levels=banks===2?7+seed%3:banks===1?5+seed%3:2+seed%4;
      const parapet=group(decor);
      parapet.userData.cutKind='lot';
      for(let i=-2;i<=2;i++){
        const r=1.31+.19*Math.sin(i+seed);
        const height=banks===2&&Math.abs(i)<2?levels+2-i*turn:
          i===turn*2?levels+2:Math.ceil(levels*(.54+.47*Math.cos(i*.82+seed)));
        const q=at(1.1*i,-.63+.11*i*i,crest.y);
        if(!free(q,.56))continue;
        for(let j=-2;j<height;j++){
          if(banks===2&&i===0&&j>=2&&j<5)continue;
          box(parapet,j%2?'#a26444':'#84563c',q.x,q.y+.31*j,q.z,r,.337,.88,'stone').rotation.y=yaw+.13*i;
        }
        const rockfall=at(1.07*i,-1.21,d.y-.11);
        if(clearPath(rockfall,.92))
          species(['rockSet.rubble','rockSet.rubble.m','rockSet.rubble.l'],rockfall,yaw,.74,key+'/fall/'+i,seed);
      }
      batch(parapet);
    }else if(snow){
      if(moraine){
        // 冰碛脊的蓝冰由坡肩长出，背面埋进积雪，不在踏面上独立竖冰柱。
        const ridge=group(decor);
        ridge.userData.cutKind='lot';
        for(let j=-3;j<=3;j++){
          const q=at(j*.85,-.46+.11*j*j,crest.y-.29);
          if(!vacant(q,1.08))continue;
          const rise=1.33+3.12*Math.exp(-.25*(j-turn)**2)+.4*Math.cos(j+seed);
          const wave=rock(ridge,'#6ca4be',q.x,q.y,q.z,1.34,rise,1.43);
          wave.rotation.set(.13*turn,yaw+.22*j,-.24);
          rock(ridge,'#cce0ea',q.x,q.y-.06,q.z,1.72,.93,1.64).rotation.y=yaw+.52*j;
        }
        batch(ridge);
      }
      const n=moraine?5:3;
      for(let i=0;i<n;i++){
        const t=(i-(n-1)*.5)*1.15;
        const size=.59+.76*Math.cos(i+seed)**2;
        const p=at(t,.28*Math.sin(seed+i),crest.y-.31-.083*t*t);
        if(!vacant(p,1.04))continue;
        const drift=moraine?['iceShard','snowIce.crackEdge.m','rockSet.moraine']:
          ['snowIce.drift','tree.cedar.b','snowCedar'];
        const ice=i===2&&moraine?'iceShard':i===1&&moraine?'snowIce.iceArch.m':drift[(seed+i)%3];
        const scale=ice==='tree.cedar.b'?.73:ice==='iceShard'&&i===2?1.37:size;
        model('nature.'+ice,p,yaw+.33*t,scale,key+'/ice/'+i);
        const r=rock(solid,rim,p.x,p.y-.55,p.z,1.91,.97,1.35);
        r.rotation.y=yaw+t;
      }
    }else if(tideway){
      const fen=biome==='fen',u=turn*1.55;
      if(fen&&upper&&path.some(l=>l.to===d.id&&l.curve.over==='water')){
        // 渔埠横网两头随岸边的桩落地。中间让网兜下垂，浮子沿上绳排开。
        const net=group(decor);
        net.userData.cutKind='lot';
        const knot=(i,j)=>{
          const t=i/10,p=at((t-.5)*4.42,.22+.19*j,crest.y+2.83-.46*j-.79*Math.sin(Math.PI*t)+.36*t*turn);
          return [p.x,p.y,p.z];
        };
        for(const i of [0,10]){
          const [x,y,z]=knot(i,0);
          rod(net,'#775138',[x,tide-1.43,z],[x,y+.38,z],.19,'wood');
        }
        for(let i=0;i<=10;i++){
          rod(net,'#c19566',knot(i,0),knot(i,3),.034,'wood');
          if(!(i%2))rock(net,'#d78642',...knot(i,0),.14,.12,.14);
          if(i)for(let j=0;j<=3;j++)
            rod(net,'#b68d57',knot(i-1,j),knot(i,j),j===0?.074:.038,'wood');
        }
        batch(net);
      }
      if(shoal){
        const root=at(0,-.76,crest.y-.27);
        if(vacant(root,1.32)){
          species(['tree.willow.a','tree.willow.c'],root,yaw,.88,key+'/willow',seed);
          species(['bankRoots','shrub.mossClump'],root,yaw,.81,key+'/roots',seed);
          reserved.push({p:root,r:1.48});
        }
      }
      const low=at(0,1.42,tide);
      if(!vacant(low,1.33))return;
      // 避风侧是双桩系舟，迎浪侧只剩外露礁脊。浅滩的低桩不伸进桥面。
      if((fen?upper:!upper)&&d.y-tide<3.4&&vacant(at(.11,2.25,tide),1.93)){
        const boat=at(0,2.54,tide-.13);
        if(model('street.rowboat',boat,yaw+turn*.12,.86,key+'/boat')){
          for(const sign of [-1,1]){
            const p=at(u*sign,1.35,tide),b=at(u*sign,2.39,tide);
            const h=.83+.23*(1+turn*sign);
            box(solid,'#654333',p.x,p.y+h/2-.69,p.z,.21,h+1.59,.2,'wood').rotation.y=yaw;
            rod(solid,'#aa8053',[p.x,p.y+h-.19,p.z],[b.x,b.y+.33,b.z],.058,'wood');
            species(fen?['shrub.reed','reeds']:['rockSet.reef','rockSet.reef.m'],at(u*sign,.92,tide-.13),
              yaw+sign,.52,key+'/post/'+sign,seed);
          }
        }
      }else{
        for(let i=-2;i<=2;i++){
          const q=at(i*1.19,.36+.87*Math.cos(i*1.27+seed),tide-.22);
          if(!vacant(q,.79))continue;
          const k=.87+.53*Math.cos(i*1.15+seed)**2;
          species(shoal?['shrub.reed','shrub.reed.m','reeds']:fen?['fenSnag','shrub.reed.m','reeds']:['rockSet.reef.l','seaReef','rockSet.reef.m'],
            q,yaw+.5*i,k,key+'/bar/'+i,seed+i+2);
          rock(solid,wall,q.x,q.y-.13,q.z,1.26,.72,1.13).rotation.y=yaw+.24*i;
        }
      }
    }else{
      const seat=Math.max(d.y+.15,crest.y+.23);
      if(![-1.61,1.61].every(u=>vacant(at(u,.52,seat),1.16)))return;
      const beam=(t,v,top,length,h,b,color)=>{
        const p=at(t,v,top-h/2);
        box(solid,color,p.x,p.y,p.z,length,h,b,'wood').rotation.y=yaw;
      };
      for(let i=0;i<8;i++)beam(.11*Math.cos(i),-1.36+i*.35,seat,4.6,.21,.33,i%2?'#77523d':'#845d3e');
      for(const u of [-1.83,1.83]){
        beam(u,.32,seat-.14,.26,.34,3.13,'#51382b');
        beam(u,.96,seat+.45,.24,seat-deep,.24,'#593526');
        const a=at(u,-1.01,seat-2.38),b=at(u,1.19,seat-.32);
        rod(solid,'#75472d',[a.x,a.y,a.z],[b.x,b.y,b.z],.21,'wood');
      }
      // 随岩肩抬高的装卸台从内沿接回碎石坪。岸外三角撑的内脚咬进这面枕木。
      const risers=Math.ceil((seat-d.y)/.215);
      for(let i=0;i<=risers;i++){
        beam(0,-1.18,seat-.19-.219*i,4.34,.22,.37,i%2?'#5c3e2e':'#79523a');
      }
      const stair=[0,-1.14*turn,1.14*turn].find(t=>{
        const q=at(t,-1.45-.25*risers,d.y);
        return clearPath(q,.76)&&(Math.abs(q.x-d.x)>d.halfWidth+.59||Math.abs(q.z-d.z)>d.halfDepth+.59);
      });
      if(stair!==undefined&&risers>1)for(let i=1;i<=risers;i++){
        const rise=(risers+1-i)*(seat-d.y)/(risers+1);
        beam(stair,-1.36-.25*i,d.y+rise,1.25,.25,.31,i%2?'#926745':'#835b40');
        for(const s of [-1,1])beam(stair+s*.48,-1.36-.25*i,d.y+rise-.21,.19,rise+.21,.31,'#57382a');
      }
      if(quarry){
        model('street.winch.t2',at(-.71*turn,0,seat),yaw+Math.PI,.83,key+'/winch');
        const rig=group(decor);
        rig.userData.cutKind='lot';
        const arm=(p,q,r,color)=>rod(rig,color,[p.x,p.y,p.z],[q.x,q.y,q.z],r,'wood');
        const top=at(turn*1.17,.43,seat+4.07),tip=at(turn*1.17,2.38,seat+3.78);
        for(const foot of [at(turn*.54,-.94,seat),at(turn*1.61,-.86,seat),at(turn*1.13,1.02,seat)])
          arm(foot,top,.16,'#8a5231');
        arm(top,tip,.24,'#966940');
        arm(at(turn*1.13,.69,seat+2.34),tip,.143,'#825339');
        arm(tip,below(tip,seat-2.15),.048,'#4e3932');
        batch(rig);
      }else{
        for(const v of [-.48,.38])beam(.1,v,seat+.061,4.4,.12,.11,'#392f34');
        for(const t of [-2,2]){
          for(const v of [-.48,.38])beam(t,v,seat+.42,.17,.54,.19,'#4e3527');
          beam(t,-.05,seat+.57,.19,.18,1.31,'#835734');
        }
        model(shaft?'street.tradeSet.oreCart.m':'street.oreCart',at(.42*turn,0,seat),yaw,.87,key+'/cart');
        species(['rockSet.rubble','rockSet.rubble.m'],at(-1.34*turn,.12,seat),yaw,.69,key+'/slag',seed);
      }
    }
    reserved.push({p:centre,r:2.62});
  }
  // 用真实进出口的两肩收住宽岔口。落石、倒木和断垣在足格外扎根；
  // 细砾与冲痕才越过地坪边线。用整段而非离散端点检查弯路净宽。
  function verge(d,ports,seed) {
    if(ports.length<2||d.halfWidth+d.halfDepth<6)return;
    const distances=(a,b,p)=>{
      const x=b.x-a.x,z=b.z-a.z;
      const u=clamp(((p.x-a.x)*x+(p.z-a.z)*z)/(x*x+z*z||1));
      return Math.hypot(p.x-a.x-u*x,p.z-a.z-u*z);
    };
    const safe=(p,r)=>vacant(p,r)&&!path.some(l=>l.path.some((q,i)=>i&&
      distances(l.path[i-1],q,p)<r+.14+.5*Math.max(l.curve.sections[i-1].width,l.curve.sections[i].width)));
    const timber=biome==='forest'||biome==='fen';
    const mine=biome==='slate',chalk=biome==='ridge',sand=biome==='reef';
    const canyon=biome==='clay';
    const sites=[];
    for(const [i,port] of ports.entries()) {
      const across=Math.abs(port.x)*d.halfDepth>=Math.abs(port.z)*d.halfWidth;
      const nx=across?Math.sign(port.x):0,nz=across?0:Math.sign(port.z);
      const width=across?d.halfDepth:d.halfWidth;
      const offset=port.x*nz-port.z*nx;
      const axis=point(d,nx,nz,(across?d.halfWidth:d.halfDepth)+.57,d.y-.038);
      for(const side of [-1,1]){
        const code=stableCode([seed,'verge',i,side]);
        const size=.57+.042*(code%9),run=port.r+size+.32;
        if(Math.abs(offset+run*side)>width+.32)continue;
        const site=point(point(axis,nz,-nx,offset+run*side),nx,nz,size+.04);
        if(!safe(site,size))continue;
        sites.push({site,nx,nz,side,size,code,rank:code%59+(i===0?15:0)});
      }
    }
    let count=0;
    for(const {site,nx,nz,side,size,code} of sites.sort((a,b)=>b.rank-a.rank)) {
      if(!safe(site,size))continue;
      const yaw=Math.atan2(nx,nz),slant=(code%19-9)*.023;
      const at=(t,b,y=0)=>point(point(site,nz,-nx,t*side),nx,nz,b,site.y+y);
      const vector=p=>[p.x,p.y,p.z];
      // 与平台同标高的厚根嵌入外坡，底座从内缘伸到边坡上，跨水时沉到潮线以下。
      const base=wet?Math.min(tide-.28,d.y-1.28):d.y-1.64;
      const foot=at(.02,-.18);
      const fill=rock(solid,wall,foot.x,base,foot.z,size*1.28,site.y-base+.13,size*1.39);
      fill.rotation.y=yaw;
      const spur=at(.25,.04);
      rock(solid,snow?'#96b4cc':rim,spur.x,site.y-.16,spur.z,size+.14,.45,size+.13).rotation.y=yaw+slant;
      if(timber||sand&&(code&1)){
        const end=at(1.63,.12,.16),long=safe(end,.31);
        const root=at(-size*.77,-.09,.14),tip=long?end:at(size*.78,.05,.32);
        const radius=timber?.25:.18;
        rod(solid,'#4f352b',vector(root),vector(tip),radius,'wood');
        const knot=at(.08,0,.26);
        for(let j=0;j<3;j++){
          const bud=at(.29*j-.33,.36-j*.27,.39+.16*((code+j)%4));
          rod(solid,j===1?'#97734c':'#56392a',vector(knot),vector(bud),radius*.39,'wood');
        }
        if(biome==='fen'||sand)for(let j=0;j<11;j++){
          const stem=at(.47*Math.sin(j*3.6),.3*Math.cos(j*2.74),.11);
          const tip=point(stem,nx,nz,slant+.17,stem.y+.42+.38*Math.sin(code+j)**2);
          stem.dye=face;tip.dye=blendDye(bank,tread,.48,1.92);
          edge.panel(stem,tip,point(stem,nz,-nx,.093),stem);
        }
      } else if(pool) {
        // 水庭里旧阶已向水面倾覆，裂口钻出苇丛。
        for(let j=0;j<3;j++) {
          const p=at((j-1)*size*.57,.27*j-.34,.32-.091*j);
          const cap=box(solid,j===2?rim:wall,p.x,p.y,p.z,size*.97,.22,size*1.3,'stone');
          cap.rotation.set(.21,yaw+.23+j*.19,side*(.17-j*.18),'YXZ');
          if(j)scatter(p,nx,nz,code%1897+j,.49);
        }
        const end=at(-size*.43,.3,.14);
        species(['shrub.reed.m','reeds'],end,yaw,.46,d.id+'/verge/'+count,code);
      } else if(temple) {
        // 高庭只剩倾斜的柱脚，两块断楣一立一卧。
        const h=.67+.08*(code%11);
        for(const sign of [-1,1]){
          const p=at(sign*size*.43,.09,.13);
          const tall=sign<0?h:.38;
          box(solid,sign<0?rim:wall,p.x,p.y+tall*.32,p.z,size*.69,tall,.46,'stone')
            .rotation.set(-.18,yaw+sign*slant,sign<0?.27*side:-.18,'YXZ');
        }
        const cap=at(.11,-.36,.26);
        box(solid,wall,cap.x,cap.y,cap.z,size*1.93,.31,.46,'stone').rotation.set(.11,yaw-.37,-.26,'YXZ');
      } else if(canyon) {
        // 丹霞露头的薄层整体倾斜，一端嵌进坡里，风化碎片沿低端滚落。
        const dip=.21+.023*((code>>>5)%19);
        for(let j=0;j<4;j++){
          const p=at((.19-.104*j)*side,.03*j,.02+j*.18);
          const b=rock(solid,j%2?'#984933':'#77372c',p.x,p.y,p.z,size*(1.12-j*.15),.29,.66-j*.075);
          b.rotation.set(.18,yaw+slant*j,side*dip,'YXZ');
        }
        const foot=at(-size*.72,-.31,.083);
        scatter(foot,nx,nz,code%1742,.63);
      } else {
        // 碎层顺坡跌落。刃脊高而斜，潮礁平而低，雪隘留压在冰碛上的风积面。
        const high=(snow?.88:chalk?1.29:mine?.74:sand?.42:.94)*(.64+(code%13)*.04);
        for(let j=0;j<5;j++){
          const a=j*2.41+slant,r=j?.42+.32*Math.sin(j)**2:1;
          const p=at(.63*Math.sin(a),.46*Math.cos(a),.08);
          const b=rock(solid,j%3?rim:wall,p.x,p.y,p.z,size*.68*r,high*r,.58*r);
          b.rotation.set(chalk?.28:.08,yaw+a*.29,slant*1.79);
          if(snow)rock(solid,'#cedbe8',p.x,p.y+high*r*.61,p.z,size*.58*r,.31*r,.49*r).rotation.y=yaw+a*.29;
        }
        if(mine){
          const beam=at(.11,-.24,.42);
          box(solid,'#764931',beam.x,beam.y,beam.z,size*1.73,.19,.18,'wood').rotation.set(.13,yaw,-.34);
        }
      }
      const seam=at(.06,-size-.13,.026);
      wrack(seam,nx,nz,code%7411);
      scatter(seam,nx,nz,code%1759,1.14);
      reserved.push({p:site,r:size+.45});
      if(++count>=(ports.length>2?3:2))break;
    }
  }
  for(const d of landings){
    if(d.id==='hut')shelter(d);
    const seed=stableCode(d.id+'/'+stem),w=d.halfWidth+.51,h=d.halfDepth+.51;
    const base=wet?tide-.62:d.y-3.8-seed%4;
    const ports=path.filter(l=>l.from===d.id||l.to===d.id).map(l=>{
      const p=l.from===d.id?l.path[0]:l.path.at(-1);
      return {x:p.x-d.x,z:p.z-d.z,r:l.curve.width*.5};
    });
    const phase=(seed%6283)*.001,centre=below(d,d.y-(d.id==='hut'?.29:.024));
    // 岔口在迎风侧留岩鞍，归程沿另一侧切出冲沟。几何落差从可走矩形外起算。
    const climb=path.find(l=>l.to===d.id),enter=climb?.from==='entry';
    const channel=enter?-1:1;
    const src=climb?.path.at(-1)??d;
    const heading=Math.atan2((src.x-d.x)*.47+Math.sin(phase),channel*h);
    const outline=Array.from({length:72},(_,i)=>{
      const a=tau*i/72,nx=Math.sin(a),nz=Math.cos(a);
      const noise=(stableCode(seed+'/'+i+'~')%1000)*.001;
      // 从岔口向每条真实的连接拉一条磨损带，只有来往方向会一直铺到岩唇。
      let approach=0;
      for(const port of ports){
        if(nx*port.x+nz*port.z<=0)continue;
        const cross=Math.abs(nx*port.z-nz*port.x);
        approach=Math.max(approach,clamp((port.r+1.15-cross)/1.56)**2);
      }
      const terrain=headland(biome,a,phase,w,h,approach,noise,upper);
      const erosion=climb&&d.id!=='hut'?(1-approach)**2:0;
      const lee=erosion*Math.max(0,Math.cos(a-heading+.38*Math.cos(3*a+phase)))**2;
      const cutbank=erosion*Math.max(0,-Math.cos(a-heading+.34*Math.sin(4*a)))**3;
      const limit=Math.min(w/Math.abs(nx),h/Math.abs(nz))+.05;
      const level=blend(terrain.level,limit,clamp(.54*erosion+cutbank));
      const radius=Math.min(level-.07,terrain.radius*(1-.38*erosion));
      const span=blend(terrain.span,wet?.49:.79,.75*cutbank);
      const sight=tower?clamp((Math.hypot(d.x+nx*level-tower.x,d.z+nz*level-tower.z)-1.71)/2.63):1;
      const rise=(terrain.rise+lee*(wet?.2:snow?1.39:biome==='clay'&&!fort?1.84:1.12))*sight;
      const bed=point(d,nx,nz,radius*(.51+.17*noise),centre.y+.004*noise);
      bed.dye=blendDye(tread,bank,(1-approach)*(.06+.25*noise),.97+.22*noise);
      const worn=point(d,nx,nz,radius,centre.y);
      worn.dye=blendDye(bank,tread,.32+.4*approach,.91+.22*noise);
      const flat=point(d,nx,nz,level,centre.y+.038*erosion);
      flat.dye=blendDye(bank,tread,.04+.32*approach,.87-.46*noise);
      if(biome==='ridge'&&d.id!=='hut') {
        // 刃脊裸岩的风化缝沿缓坡往岔口里切。环内只改沉积色，不抬高行走面。
        const fissure=(1-approach)*(.5+.5*Math.sin(3*a+phase+Math.sin(5*a-phase)))**2;
        bed.dye=blendDye(tread,face,.43*fissure,1.03-.46*fissure);
        worn.dye=blendDye(bank,tread,.12+.78*approach,.99-.48*fissure);
        flat.dye=blendDye(bank,face,.14+.62*fissure,.72+.45*approach);
      }
      if(eroded){
        const dry=.5+.5*Math.sin(phase+5*a+1.4*Math.sin(a*3));
        worn.dye=blendDye(bank,tread,.08+.7*approach,.56+.62*dry);
        flat.dye=blendDye(bank,face,.31+.29*dry,.57+.6*approach);
      }
      const drop=cutbank*(wet?.38:snow?1.81:biome==='clay'?1.43:.89);
      const crest=point(flat,nx,nz,span,centre.y-(pool?.043:.14)+rise-(pool?.12:.21)*noise-drop);
      // 连接口有时从侧面斜切出山体，把该侧岩唇压回脚面以下。
      if(crest.y>centre.y&&!free(crest,.65))crest.y=centre.y-.16;
      crest.dye=blendDye(bank,face,.19+.43*noise);
      const shelf=point(crest,nx,nz,.55+.41*noise+.24*span,
        wet?blend(crest.y,tide,.78):crest.y-(.48+.63*noise+.35*rise));
      shelf.dye=blendDye(bank,face,.53,.86+.29*noise);
      const cut=wet?1.29+span*.82:biome==='clay'||biome==='ridge'?.51+.83*noise:1.09+1.55*noise;
      const toe=point(shelf,nx,nz,cut,base);
      const apron=point(toe,nx,nz,1.32+span*.48,base-1.2-noise);
      apron.dye=blendDye(face,bank,.13,.74);
      return {bed,worn,flat,crest,shelf,toe,apron,nx,nz,a,noise,approach};
    });
    const local=d===view.deck;
    const rings=joinBanks(d,outline,centre);
    if(d.id!=='hut'){
      if(local&&!far){
        workBank(d,seed,rings);
        if(climb)deposits(d,ports,seed);
        if(climb)bankFold(d,rings,seed,enter);
      }
      if(biome==='ridge'&&!far&&ports.length>1) {
        for(const {worn,bed,nx,nz,a,noise,approach} of rings) {
          if(approach>.08||noise<.42||Math.sin(3*a+phase+Math.sin(5*a-phase))<.43)continue;
          // 顺裂纹散落的碎石，越近路心越小，最高处仍低于鞋面。
          for(let i=0;i<6;i++){
            const t=i*.14,spin=i*7.16+a;
            const p=point({x:blend(worn.x,bed.x,t),z:blend(worn.z,bed.z,t)},nz,-nx,.29*Math.sin(spin),d.y-.041);
            const r=(.11+.13*noise)*(1-t);
            rock(solid,i%3?rim:wall,p.x,p.y,p.z,r*1.6,.093-t*.062,r*.88).rotation.y=a+.71*Math.sin(spin);
          }
        }
      }
      if(temple)gallery(d,rings,seed);
      if(pool)cistern(d,rings,seed);
      if(!far)outcrop(d,rings,seed);
      if(!far)verge(d,ports,seed);
    }
    let groups=local?5:2;
    for(const [i,row] of rings.entries()){
      const {bed,worn,flat,crest,shelf,toe,apron,a,noise,nx,nz}=row,next=rings[(i+1)%rings.length];
      ground.panel(centre,bed,next.bed,centre);
      ground.panel(bed,worn,next.worn,next.bed);
      const mouth=row.mouth&&row.mouth===next.mouth;
      const through=mouth&&!row.verge&&!next.verge||row.fillet&&next.fillet;
      const shoulder=through?ground:edge;
      const snowbank=snow&&(row.mouth||next.mouth||row.approach>.39||next.approach>.39);
      const surface=snowbank?ground:shoulder;
      const soil=!mouth&&row.approach<.18&&next.approach<.18&&(biome==='forest'||snow||biome==='fen');
      (soil?edge:ground).panel(worn,flat,next.flat,next.worn);
      (mouth||eroded?ground:surface).panel(flat,crest,next.crest,next.flat);
      if(mouth)continue;
      (through?ground:wet||snow?edge:cliff).panel(crest,shelf,next.shelf,next.crest);
      if(through)continue;
      if(wet)strand(shelf,next.shelf,stableCode(seed+'/shelf/'+i),d.id+'/shelf/'+i);
      cliff.panel(shelf,toe,next.toe,next.shelf);
      cliff.panel(toe,apron,next.apron,next.toe);
      cliff.panel(apron,below(apron,deep),below(next.apron,deep),next.apron);
      if(row.approach>.68)continue;
      const patch=Math.cos(a*3-phase)+.61*Math.sin(a*5+phase)+.44*Math.cos(7*a+phase);
      const detail=stableCode(stem+'/'+d.id+'/'+i);
      if((fort||snow)&&local&&row.approach<.26&&patch>-.37&&noise>.18&&clearPath(worn,.56)){
        // 风蚀线沿坡面转向。积雪薄处露出暗色冰碛，关门下的石条断续埋入路肩。
        const lip=point(worn,nx,nz,.43+.53*noise,centre.y-.075);
        if(snow){
          rock(solid,'#bdd1e1',lip.x,lip.y-.057,lip.z,.48+noise,.21+.14*noise,.54).rotation.y=a;
          if(detail%3===0)scatter(lip,nx,nz,detail%1543,.92);
        }else{
          box(solid,detail%2?'#a7603a':'#834326',lip.x,lip.y,lip.z,
            .43+.48*noise,.21+.08*noise,.34+.23*noise,'stone').rotation.y=a+.27*noise;
          wrack(lip,nx,nz,detail%1571);
        }
      }
      if(!far&&local&&patch>-.58&&noise>.21&&row.approach<.46){
        wrack(point(worn,nx,nz,.39),nx,nz,detail%4219);
        if(grove&&noise>.61&&patch>.28&&i%2===0){
          const end=point(worn,nx,nz,.21,centre.y-.027);
          const elbow=point(point(worn,nx,nz,.58),nz,-nx,.21,centre.y+.026);
          const root=point(worn,nx,nz,1.14,centre.y-.09);
          const pos=q=>[q.x,q.y,q.z];
          rod(solid,'#634326',pos(root),pos(elbow),.103,'wood');
          rod(solid,'#58442e',pos(elbow),pos(end),.069,'wood');
          if(clearPath(root,.46))species(['shrub.fern','grass.tuft.3','shrub.grassTuft'],root,a,.51,d.id+'/litter/'+i,detail);
        }
        if((wet||fort||temple||eroded)&&noise>.32){
          const q=point(flat,nx,nz,-.19);
          const s=.21+.41*noise;
          rock(solid,detail%2?wall:rim,q.x,q.y-.14,q.z,s*1.4,.12+s*.32,s).rotation.y=a+noise;
          if(detail%3===0&&clearPath(q,.42))species(under,q,a,.36+.19*noise,d.id+'/skirt/'+i,detail);
        }
      }
      if(patch>-.25&&noise<.72&&row.approach<.41){
        const q=point(worn,nx,nz,.13);
        if(clearPath(q,.18))
          scatter(q,nx,nz,detail%1583,1.03);
      }
      if(patch>.36&&vacant(crest,.78)&&noise>.43){
        const size=.36+noise*.64;
        const stone=rock(solid,wall,crest.x,crest.y-.23,crest.z,size,.21+size*.45,size*.73);
        stone.rotation.y=a+noise;
        if(wet&&noise>.72&&free(shelf,.71)){
          if(biome==='fen')species(['reeds','shrub.reed.m'],shelf,a,.56+noise*.32,d.id+'/reed/'+i,detail);
          else scatter(shelf,nx,nz,detail%283,1.2);
        }
      }
      if(!groups||patch<-.42||noise<.56||row.approach>.23)continue;
      const high=vacant(crest,2.16)&&(grove||detail%5>1);
      const prior=placements.length;
      thicket(crest,nx,nz,detail,d.id+'/grove/'+i,high,next.flat);
      if(prior!==placements.length)groups--;
    }
    // 只在实际支撑处加框景，旧版的拱肩和屋檐也按现在的岸型落地。
    if(!far&&local&&info.frame&&seed%4!==1){
      const frame=info.frame;
      if(/reedFront|rockLip/.test(frame)){
        const candidates=rings.filter(p=>p.approach<.18&&vacant(p.flat,.88));
        const front=candidates[(seed>>>4)%candidates.length];
        if(front)model(frame,below(front.flat,centre.y-.17),front.a,.48+.05*(seed%6),d.id+'/frame',true);
      }else if(/canopyEdge|hangingBranch|icicles/.test(frame)){
        const trees=placements.filter(t=>t.id.startsWith('nature.tree.')&&t.key.startsWith(d.id+'/grove/'));
        const tree=trees[(seed>>>6)%trees.length];
        if(tree)model(frame,below(tree.p,tree.p.y+tree.k*5.7),tree.yaw,.64*tree.k,d.id+'/frame',true);
      }
    }
  }
  // 路基随扫掠断面转弯、升降。单侧短墙、支架和下方片岩均从同一条边取点，
  // 对侧保持视窗，桥头、岔道及实走净宽始终空出。
  function roadCut(prev,row,j,seed,key,rail){
    const side=j?1:-1,now=row.faces[j],back=prev.faces[j];
    const {run,nx,nz}=row,lip=now.lip;
    const continued=rail[j]?.end===back.lip;
    if(!continued)finishRail(rail,j);
    if(now.fillet||back.fillet||!free(lip,.41)||!free(back.lip,.41))return;
    const angle=Math.atan2(nx,nz),sway=Math.sin(seed%59+run*.61+side);
    const phase=run*.37+seed%19;
    const sheltered=side*Math.sin(phase)>.16;
    if(!far&&run-prev.run>.13&&sway>-.44){
      const q=now.turf;
      if(free(q,.09)){
        scatter(q,nx*side,nz*side,seed%601+Math.floor(run*10),.83);
        if(meadow||grove||fort){
          for(let i=0;i<6;i++){
            const r=Math.sin(seed+i*2.36+run),h=.18+.31*r*r;
            const p=point(q,nz,-nx,r*.26,q.y-.094);
            const tip=point(p,nx,nz,.19*r,p.y+h);
            p.dye=face;tip.dye=blendDye(bank,tread,.28,1.66+.61*r);
            edge.panel(p,tip,point(p,nz,-nx,.086),p);
          }
        }
      }
    }
    if(!sheltered)return;
    const reach=Math.hypot(back.lip.x-lip.x,back.lip.z-lip.z);
    if(reach>1.84)return;
    const join=(a,b,h1,h2,r,finish,color)=>{
      rod(solid,color,[a.x,a.y+h1,a.z],[b.x,b.y+h2,b.z],r,finish);
    };
    if(fort){
      const height=.33+.57*Math.max(0,Math.cos(phase*2+.34));
      for(let i=0;i<3;i++){
        const y=height-i*.34;
        join(back.lip,lip,y-.06,y,.36,'stone',i%2?'#aa795a':'#875842');
      }
    }else if(meadow||grove){
      // 栈栏断在冲刷段，斜撑从下层岩脚顶住木梁。
      const h=grove?.81:.64;
      join(back.lip,lip,h,h,.105,'wood','#946943');
      join(back.lip,lip,.06,.06,.19,'wood','#68422c');
      if(!continued)join(back.lip,back.lip,-.59,h+.17,.146,'wood','#583829');
      const post=Math.floor(run/1.36)!==Math.floor(prev.run/1.36);
      rail[j]={end:lip,post};
      if(post){
        join(lip,lip,-.59,h+.17,.146,'wood','#583829');
        join(now.shelf,lip,-.6,.23,.13,'wood','#805035');
      }
    }else if(biome==='forest'){
      const rise=.17+.26*Math.cos(phase)**2;
      join(back.lip,lip,rise,rise,.29,'wood','#60402b');
    }
    if(biome==='ridge'||biome==='clay'){
      // 断面帽石下的负形用两段深浅不同的板岩咬住崖脚。
      const layer=(r,t,h)=>point(r.faces[j].shelf,r.nx,r.nz,side*t,r.faces[j].shelf.y+h);
      const rib=r=>{
        const grit=Math.cos(r.run*1.78+seed%17);
        const p=layer(r,.39+.18*grit,-.11);
        const q=layer(r,.44+.13*grit,-.52-.11*grit);
        const b=layer(r,.19,-.71);
        p.dye=blendDye(tread,bank,.49);q.dye=face;b.dye=blendDye(face,bank,.12,.52);
        return [r.faces[j].shelf,p,q,b,r.faces[j].toe];
      };
      const a=rib(prev),b=rib(row);
      for(let k=0;k<4;k++)cliff.panel(a[k],b[k],b[k+1],a[k+1]);
    }
    if(far||Math.floor(run/3.3)===Math.floor(prev.run/3.3)||!vacant(lip,1.07))return;
    const companions=fort?['ruinPiece.brokenWall','ruinPiece.fallenColumn']:
      meadow?['rockSet.moraine','shrub.grassTuft.m']:grove?['fallenLog','shrub.fern']:
      biome==='forest'?['rootSystem.buttress.s6','buttressRoots']:
      biome==='ridge'?['rockSet.basaltColumns.l','rockSet.stalagmite.l']:['rockSet.rubble.l','ochreCap'];
    if(species(companions,below(lip,lip.y-.21),angle+.18*sway,biome==='forest'?.42:.62,
      key+'/cut/'+j+'/'+Math.floor(run/3.3),seed+Math.floor(run)))
      reserved.push({p:lip,r:1.1});
  }
  function finishRail(rail,j){
    if(!rail[j])return;
    const {end:p,post}=rail[j];
    if(!post)rod(solid,'#583829',[p.x,p.y-.59,p.z],[p.x,p.y+(grove?.98:.81),p.z],.146,'wood');
    rail[j]=null;
  }
  // 只在井架承重的轨段设木撑。斜撑在净空之上，立柱按本段扫掠宽度外移。
  function pitFrame(row,seed){
    const {nx,nz,p}=row,span=Math.hypot(row.faces[0].road.x-p.x,row.faces[0].road.z-p.z)+.37;
    const beam=group(decor),h=3.67+.12*(seed%5);
    beam.userData.cutKind='lot';
    const pin=(u,y)=>[p.x+nx*u,p.y+y,p.z+nz*u];
    const brace=(a,b,size,color)=>rod(beam,color,a,b,size,'wood');
    for(const sign of [-1,1]){
      const u=span*sign;
      brace(pin(u,-3.8),pin(u,h+.28),.25,'#633e2a');
      brace(pin(u,2.69),pin(u*.39,h),.19,'#805339');
      for(const y of [.4,h-.26])box(beam,'#383235',...pin(u,y),.31,.22,.31,'metal');
    }
    brace(pin(-span-.56,h),pin(span+.56,h),.31,'#845639');
    batch(beam);
  }
  // 在坡脚建立局部坐标。u 沿岸，v 朝路，h 从基座算起。整组支架和绳索一起让视。
  function workshop(origin,yaw){
    const nx=Math.sin(yaw),nz=Math.cos(yaw),parts=group(decor);
    parts.userData.cutKind='lot';
    const at=(u,v,h=0)=>point(point(origin,nz,-nx,u),nx,nz,v,origin.y+h);
    const pos=p=>[p.x,p.y,p.z];
    function beam(a,b,r,color='#835433',finish='wood'){
      return rod(parts,color,pos(a),pos(b),r,finish);
    }
    function slab(u,v,h,w,d,t,color,roll=0,pitch=0,finish='wood'){
      const p=at(u,v,h);
      const block=box(parts,color,p.x,p.y,p.z,w,t,d,finish);
      block.rotation.set(pitch,yaw,roll,'YXZ');
    }
    function wheel(u,v,h,r,timber){
      const centre=at(u,v,h),rim=timber?'#d19b52':'#a66b42';
      const tip=i=>at(u+r*Math.cos(i*tau/16),v,h+r*Math.sin(i*tau/16));
      for(let i=0;i<16;i++){
        beam(tip(i),tip(i+1),.14*r,rim,timber?'wood':'metal');
        if(!(i%2))beam(centre,tip(i),.087*r,'#6a4534');
      }
      beam(at(u,v-.39,h),at(u,v+.24,h),r*.3,'#433c3a','metal');
    }
    return {at,beam,slab,wheel,finish:()=>batch(parts)};
  }
  // 采掘面用斜撑吊斗，深井用封闭提升笼；高山只留跨崖托索轮和两道地锚。
  function derrick(base,yaw,cable){
    const {at,beam,slab,wheel,finish}=workshop(base,yaw);
    const metal='#51494a',oak='#ab713d',rope='#cdac74';
    for(const s of [-1,1]){
      const u=s*(cable?.93:1.16);
      slab(u,0,.12,.88,2.37,.52,'#816756',0,0,'stone');
      for(const v of [-1,1])beam(at(u,v,.23),at(u*.73,0,4.45),.26,cable?metal:oak);
      for(const h of [1.35,2.92])slab(u*.88,0,h,.24,2.1-h*.34,.17,oak);
      if(cable){
        const anchor=at(1.46*s,1.54,.26);
        beam(at(u*.73,0,4.4),anchor,.081,rope);
        slab(1.46*s,1.54,.14,.57,.64,.78,metal,-s*.2);
      }
    }
    slab(0,0,4.47,2.72,.69,.35,metal);
    if(cable){
      wheel(0,.55,4.35,1.3,true);
      const tip=at(0,.55,5.65);
      beam(tip,at(-1.73,.47,.26),.067,rope);
      beam(tip,at(1.68,.49,.26),.067,rope);
      model('street.tradeSet.ropeCoil',at(0,1.12,.03),yaw,.57,'vista-wing/coil');
    }else{
      slab(.41,.43,4.85,4.45,.32,.32,oak,.22);
      beam(at(-1.21,.43,2.1),at(1.35,.43,5.04),.17);
      wheel(-.72,.75,3.6,.88,false);
      for(const s of [-1,1]){
        beam(at(1.86,.43,5.25),at(1.86+s*.5,.43,2.32),.055,rope);
        slab(1.86+s*.48,.43,1.91,.13,1.09,.96,metal,-s*.19);
        slab(1.86,.43+.53*s,1.91,1.02,.13,.94,'#a15532');
      }
      slab(1.86,.43,1.44,.91,.96,.16,metal);
      for(let i=0;i<4;i++)slab(1.86+.24*Math.sin(i*3.6),.43+.19*Math.cos(i),2.35,.39,.32,.45,'#977867',i,.38,'stone');
    }
    finish();
  }
  function netLoft(base,yaw){
    const {at,beam,slab,finish}=workshop(base,yaw);
    for(const s of [-1,1]){
      for(const v of [-1,1])beam(at(1.34*s,1.09*v,-1.7),at(s*1.15,v,4.61),.18,'#675045');
      beam(at(1.34*s,1,.19),at(-1.18*s,1,2.55),.126);
      beam(at(s*1.16,1,3.77),at(-s*.27,1,3.77),.093);
      // 茅棚两面各压几排芦席，垂下低檐，晾网架从侧边悬挑。
      for(let i=0;i<5;i++)slab(s*(.15+i*.34),0,5.44-i*.24,.51,3.37,.23,
        i%2?'#a27a3c':'#c09b54',-s*.61);
    }
    for(let i=-4;i<=4;i++)slab(i*.36,0,2.66,.345,2.91,.15,i%2?'#99633a':'#80562e');
    beam(at(0,-1.72,5.62),at(0,1.72,5.62),.16);
    for(let i=0;i<10;i++)slab(.25,1.69-i*.031,.24+i*.26,.64,.093,.096,'#aa8653');
    for(const u of [-.04,.55])beam(at(u,1.72,-.08),at(u,1.4,2.97),.119);
    beam(at(-1.22,1,4.18),at(-2.05,1.34,4.18),.098);
    model('street.signage.flag',at(-1.91,1.33,3.31),yaw,.87,'vista-wing/tide');
    model('street.tradeSet.fishLine',at(.09,-.25,2.68),yaw,.73,'vista-wing/catch');
    finish();
  }
  // 水门把桥的两侧挑高，桥面与原扫描宽度相同。跨顶在步行净空外，断口朝向旧水渠。
  function floodGate(row,scale,key){
    const {p,nx,nz,faces}=row;
    const {at,slab,beam,finish}=workshop(p,Math.atan2(-nz,nx));
    const r=Math.hypot(faces[0].road.x-p.x,faces[0].road.z-p.z)+.65;
    for(const s of [-1,1]){
      const h=3.26*scale;
      for(let i=0;i<8;i++)slab(s*r,0,h*(i-.5)/6,.74,1.03,h*.168,i%3?'#7f8270':'#585853',.02*s,0,'stone');
      slab(s*r,0,h,1.18,1.38,.43,'#96886a',0,0,'stone');
      slab(s*r,.01,.18,1.14,1.31,.62,'#736d5c',0,0,'stone');
      beam(at(s*r,-.54,.53),at(s*r,-.54,h),.097,'#ad8742','metal');
      model('nature.shrub.ivyWall',at(s*r,-.59,h-.73),Math.atan2(nz,-nx),.82,key+'/'+s);
    }
    const h=3.26*scale+.46;
    slab(-.3,0,h,2*r+1.3,.97,.51,'#887659',.05,0,'stone');
    slab(-.69,0,h+.33,2*r+.22,1.18,.23,'#699179',.06,0,'stone');
    for(const side of [-1,1]){
      slab(0,.53*side,h,.62,.22,.63,'#b08e49',.78,0,'metal');
      for(const u of [-r,r]){
        slab(u,side*.53,2.15,.49,.09,.16,'#b3a269',0,0,'metal');
        slab(u,side*.54,1.37,.17,.09,1.28,'#898563',0,0,'stone');
      }
    }
    finish();
  }
  // 路肩向来路与去路之间伸入。染色、浅槽、压雪、苔根只越过鞋底几厘米，
  // 结构物的选址在整块可走矩形及每段曲线的净宽之外。
  function wearTrail(d,entry,exit,seed){
    const cart=biome==='clay'||biome==='slate';
    const steps=snow||biome==='forest'||meadow||wet&&!pool;
    const style=seed%3,arm=style===1?-1:1;
    const span=Math.hypot(exit.x-entry.x,exit.z-entry.z);
    if(span<1.4)return;
    const nx=(exit.x-entry.x)/span,nz=(exit.z-entry.z)/span;
    const bias=arm*(.31+(seed%17)*.026);
    // 两个端点始终在靠岸脚点，中段绕过风蚀层。以道路实际方向决定车轮和蹄印的切线。
    function at(t,r,y){
      const a=1-t,b=2*a*t;
      const x=entry.x*a*a+d.x*b+exit.x*t*t,z=entry.z*a*a+d.z*b+exit.z*t*t;
      const offset=bias*Math.sin(Math.PI*t)+.1*Math.sin(11*t+seed)+r;
      return {x:x+nz*offset,z:z-nx*offset,y:d.y+y};
    }
    const N=Math.ceil(span*3);
    const worn=blendDye(tread,face,snow?.5:wet?.73:.8,.66);
    for(const side of [-1,1]){
      let last;
      for(let i=0;i<=N;i++){
        const t=i/N,r=side*(cart?.59:.74),swirl=Math.sin(i*1.57+side+seed);
        const width=(cart?.091:.19)*(1+.64*swirl)*Math.sin(Math.PI*t);
        const row=[-1,0,1].map(j=>{
          const p=at(t,r+j*width,.008+.008*swirl-.009*Math.abs(j));
          p.dye=j?blendDye(tread,bank,.25,.83):worn;
          return p;
        });
        if(last&&(cart||swirl>-.61))for(let j=0;j<2;j++)ground.panel(last[j],last[j+1],row[j+1],row[j]);
        last=row;
        if(i%4===1&&swirl>-.48)wrack(at(t,r*1.74,-.023),nz,-nx,seed%739+i*side);
      }
    }
    if(!steps)return;
    const pace=Math.max(4,Math.floor(span/(snow?.41:.52)));
    for(let i=0;i<pace;i++){
      const t=(i+.6)/pace,s=i%2?1:-1;
      const cross=arm*(snow?.42:1.18)*Math.cos(t*3.6)+s*.142;
      const heel=at(t,cross,snow?.043:.017);
      const print=(x,z,w,h)=>{
        const q=point(point(heel,nz,-nx,x),nx,nz,z);
        q.dye=blendDye(tread,face,snow?.78:.89,.45);
        const left=point(q,nz,-nx,-w),right=point(q,nz,-nx,w);
        const top=point(q,nx,nz,h),bottom=point(q,nx,nz,-h);
        top.dye=bottom.dye=left.dye=right.dye=worn;
        ground.panel(q,left,top,right);
        ground.panel(q,right,bottom,left);
      };
      print(0,0,snow?.153:.116,.14);
      if(snow||!upper)for(let j=-1;j<2;j++)print(j*.097,.157-.022*j*j,.055,.068);
    }
  }

  // 侧岸施工点。从来路脚点量到每处可支承的位置，优先选择与下一段反向的岸肩。
  // 开口窄时沿上游错开，折返时换到出峡口。坐标由地形和来路固定，不读取实时镜头。
  function shoulderSite(d,entry,exit,opening,seed){
    const options=[],dir=opening?-1:1,prefer=seed%2?-1:1;
    for(const [nx,nz] of [[1,0],[0,1],[-1,0],[0,-1]]){
      const length=nx?d.halfDepth:d.halfWidth;
      const edge=point(d,nx,nz,(nx?d.halfWidth:d.halfDepth)+1.65);
      for(let j=-length+.27;j<=length;j+=.69){
        const q=point(edge,nz,-nx,j);
        const roots=biome==='forest'&&opening&&!grove;
        const span=roots?1.27:1.63;
        if(!vacant(q,1)||![-span,span].every(u=>vacant(point(q,nz,-nx,u),roots?.44:.77)))continue;
        const x=q.x-entry.x,z=q.z-entry.z;
        const along=dir*(.97*z+.23*x),across=.97*x-.23*z;
        const turn=Math.hypot(exit.x-q.x,exit.z-q.z);
        const score=Math.abs(along-3.4)+1.6*Math.abs(Math.abs(across)-4.15)
          +Math.max(0,-along)*2+Math.abs(turn-(opening?4:6))*.27+(across*prefer<0?.75:0)
          +(nx?1.35:0)+(roots&&nz!==-1?6:0);
        options.push({q,yaw:Math.atan2(-nx,-nz),score});
      }
    }
    return options.sort((a,b)=>a.score-b.score)[0];
  }

  // 水边只留半截船身。梁、肋与桅杆一齐歪向缺口，折断的另一半埋进退潮沙。
  function wreck(site,leaning,swamp){
    const {at,beam,slab,finish}=site;
    for(let i=-3;i<=3;i++){
      const width=1-.052*i*i,u=i*.62;
      for(const sign of [-1,1]){
        if(i===-2&&sign===1)continue;
        const tip=sign*width;
        const h=sign===1?.33+.24*Math.cos(i*3):1.21+.53*Math.sin(i*1.57)+.22*i;
        beam(at(u,.12,-.21),at(u,tip*.76+.12,.36),.15,'#7e4d2c');
        beam(at(u,tip*.76+.12,.36),at(u+.12,tip+.12,h),.15,'#b77d48');
      }
    }
    slab(0,.09,-.11,4.47,.31,.38,'#724630',-.042);
    for(let i=0;i<4;i++)slab(-.38+i*.14,-.68-i*.056,.28+i*.175,3.49-i*.44,.096,.15,
      i%2?'#955533':'#b07445',-.12-i*.03);
    if(leaning){
      const top=at(1.42,-.25,4.1);
      beam(at(-.91,0,-.26),top,.26,'#a17243');
      beam(at(-.28,-.22,3.81),at(2.24,-.33,2.33),.13);
      beam(at(-1.87,-.01,.26),top,.046,'#bb9c75');
      beam(at(1.87,-.23,.51),top,.04,'#d7c3a1');
      for(let j=0;j<6;j++)slab(j*.24+.38,-.17,2.89-j*.13,.235,.041,.94+.29*Math.cos(j*1.4),
        j===1||j===2?'#9e4834':'#c6a46d',.12);
    }else if(!swamp){
      beam(at(1.54,-.52,-.12),at(1.94,-.88,2.4),.22);
      beam(at(-1.68,-.46,1.22),at(1.94,-.88,2.29),.055,'#ecbc8e');
    }
    finish();
  }

  // 顺坡缘接出一排有根的岩块或露根。采样端口到内侧的距离，以免形成一圈等距镶边。
  function bankFold(d,rings,seed,enter){
    const hot=biome==='clay',wood=biome==='forest',bog=biome==='fen';
    const broken=hot||biome==='ridge'||biome==='slate';
    const s=seed%763;
    for(const {flat,bed,noise,nx,nz,a,approach,mouth} of rings){
      if(mouth||approach>.19)continue;
      const drift=Math.cos(3*a+s)+.86*Math.cos(5*a-s*.14)+.35*Math.cos(13*a+s);
      if(drift<-.31||noise<.26)continue;
      const height=.56+.37*drift+.38*noise;
      const yaw=a+.37*Math.sin(a*3+s);
      const hump=point(flat,nx,nz,.46,d.y-.22);
      if(!vacant(hump,.39)||!clearPath(hump,.97))continue;
      const fringe=.47+.46*noise;
      const root=point(flat,nx,nz,-fringe,d.y-.054);
      if(wood||bog){
        // 贴地苔根的末端不超过鞋尖。枝条穿过苔毯，分出两簇蕨。
        const ankle=point(root,nx,nz,.16,d.y+.013);
        rod(solid,'#714627',[hump.x,d.y+.24,hump.z],[ankle.x,ankle.y,ankle.z],.15,'wood');
        for(const u of [-1,1]){
          const tip=point(point(root,nx,nz,-.94*noise),nz,-nx,u*.63,d.y-.033);
          rod(solid,'#785433',[ankle.x,ankle.y,ankle.z],[tip.x,tip.y,tip.z],.083,'wood');
        }
        if(noise>.54)species(bog?['shrub.reed','reeds']:['fernBed','shrub.mossClump','shrub.fern'],
          below(flat,d.y-.11),yaw,.88,d.id+'/fringe/'+s+'/'+a,Math.floor(noise*51));
      }else{
        const c=snow?'#acc8d9':hot?'#9f5035':rim;
        if(!wet||drift>.43){
          const size=snow?.48:broken?.74:.38;
          const lip=rock(solid,c,hump.x,hump.y,hump.z,1.01,size*height,.74);
          lip.rotation.set(.15,yaw,.32*noise,'YXZ');
          if(hot||snow){
            const ledge=point(hump,nx,nz,.09,hump.y+size*height*.65);
            rock(solid,snow?'#c8dce9':'#723333',ledge.x,ledge.y,ledge.z,.94,.17*height,.72)
              .rotation.set(.18,yaw,.27*noise,'YXZ');
          }
        }
        const w=.38+.18*drift;
        rock(solid,c,root.x,d.y-.064,root.z,w,.109+.028*noise,.73*w).rotation.y=yaw;
      }
      // 偏移的落石扇朝脚边收尖，石间留浅色沉积，不在可走面内垒高。
      if(noise>.43){
        const p={x:blend(root.x,bed.x,.52),z:blend(root.z,bed.z,.52),y:d.y-.028};
        wrack(p,nx,nz,s+Math.floor(a*321));
        scatter(root,nx,nz,s,1.16);
      }
    }
    const isLandmark=tower&&Math.hypot(tower.x-d.x,tower.z-d.z)<15;
    if(hot&&!fort&&!isLandmark){
      // 红峡外口的风蚀石墙。每层上下同断面，脊顶向内倾，柱根在路外向下并入崖腹。
      for(const side of [-1,1]){
        const sign=-1;
        for(let i=0;i<5;i++){
          const x=side*(d.halfWidth-3.42+i*.91),z=sign*(d.halfDepth+1.99-.19*i);
          const o={x:d.x+x,y:d.y,z:d.z+z};
          if(!vacant(o,.6)||!clearPath(o,1.61))continue;
          const H=(enter?3.51:3.28)*(.52+.55*Math.sin(i*.61+side*.94)**2);
          const phase=seed%34+i*.3,skew=.12*side;
          const ring=(u,r,h)=>({x:o.x+Math.cos(u)*r+.26*side*h,
            z:o.z+Math.sin(u)*r*1.08,y:o.y+h+.16*Math.sin(u+phase)});
          const layers=[[-3,1.57],[.07,1.16],[H*.36,.99],[H*.59,1.08],[H-.2,.76],[H,.82]];
          const course=layers.map(([h,r],j)=>Array.from({length:9},(_,k)=>{
            const u=tau*k/9+skew,p=ring(u,r*(1+.13*Math.sin(5*u+phase)),h);
            p.dye=blendDye(bank,tread,[.03,.14,.62,.22,.33,.58][j],.89+.13*Math.cos(3*u));
            return p;
          }));
          const top=ring(0,0,H+.1);
          for(const [j,row] of course.entries())for(let k=0;k<9;k++){
            const n=(k+1)%9;
            if(j)edge.panel(course[j-1][k],row[k],row[n],course[j-1][n]);
            if(j===course.length-1)edge.panel(row[k],top,row[n],row[k]);
          }
        }
      }
    }
  }
  // 半掩在土中的岩层、风积雪舌、滩涂潮痕都从岸边向内长，在路径净宽前停止。
  // 范围按每个出入口向路心的线段裁切。小于靴底的高差留给磨损和根纹。
  function deposits(d,ports,seed){
    const clay=biome==='clay',forest=biome==='forest',quay=wet&&!pool;
    const cross=(x,z)=>{
      let distance=Infinity;
      for(const p of ports){
        const f=clamp((x*p.x+z*p.z)/(p.x*p.x+p.z*p.z||1));
        distance=Math.min(distance,Math.hypot(x-p.x*f,z-p.z*f)-p.r);
      }
      return distance;
    };
    const phase=(seed%3481)*.011;
    const tone=quay?dye(biome==='reef'?'#52888a':'#486457'):snow?dye('#a6cfe5'):
      clay?dye(fort?'#994328':'#b35229'):forest?dye('#536729'):blendDye(bank,face,.58);
    const rockTone=clay?'#9f5436':snow?'#bbd4df':rim;
    for(let i=0;i<6;i++){
      const a=phase+tau*i/6+.16*Math.sin(i+phase);
      const nx=Math.sin(a),nz=Math.cos(a);
      const radius=Math.min(d.halfWidth/Math.abs(nx),d.halfDepth/Math.abs(nz));
      const depth=.56+.06*Math.cos(seed+i*4.241);
      const length=radius*depth;
      const x=nx*length,z=nz*length;
      const width=cross(x,z);
      if(width<.47)continue;
      const p=point(d,nx,nz,length,d.y+.021);
      const extent=Math.min(width+.23,.92+.54*Math.cos(phase+i)**2);
      p.dye=blendDye(tone,face,quay?.28:.16,clay?1.27:1);
      let previous;
      for(let j=0;j<=22;j++){
        const k=j%22,t=tau*k/22;
        const noise=.14*Math.sin(t*4+phase)+.22*Math.sin(t*7-i);
        const dx=(1.25+noise)*Math.cos(t),dz=extent*(.72+noise)*Math.sin(t);
        const row=[.57,1,1.26].map((size,index)=>{
          const u=clamp(cross(x+(nx*dx+nz*dz)*size,z+(nz*dx-nx*dz)*size)*2);
          const pos=point(point(p,nx,nz,dx*size),nz,-nx,dz*size,d.y+[.027,.016,-.028][index]+noise*.018);
          pos.dye=blendDye(p.dye,tread,index===2?.88:index===1?.38:.09,.88+noise*.61);
          pos.y=blend(d.y-.091,pos.y,u);
          return pos;
        });
        if(previous){
          edge.panel(p,previous[0],row[0],p);
          edge.panel(previous[0],previous[1],row[1],row[0]);
          ground.panel(previous[1],previous[2],row[2],row[1]);
        }
        previous=row;
        if(j%4!==1||t<1.3||t>5.1)continue;
        const q=row[1],r=.18+.39*Math.sin(t*3+phase)**2;
        if(q.y<d.y||cross(q.x-d.x,q.z-d.z)<r)continue;
        if(forest||biome==='fen')scatter(q,nx,nz,seed%817+j,.92);
        else rock(solid,quay?wall:rockTone,q.x,q.y-.081,q.z,r,.118+.037*r,r*.54)
          .rotation.set(.043,a+.43*noise,.073,'YXZ');
      }
      if(quay){
        // 低洼处的退潮水渍内留几段反光，不另起水面或光源。
        for(let j=-2;j<=2;j++){
          const q=point(point(p,nz,-nx,extent*j*.153),nx,nz,.23*Math.cos(j+seed),p.y+.025);
          const w=(.08+.05*Math.sin(phase+j))*(3-Math.abs(j));
          const l=point(q,nx,nz,-w),r=point(q,nx,nz,w);
          const gloss=blendDye(tread,tone,.46,1.44);
          l.dye=q.dye=r.dye=gloss;
          ground.panel(l,point(q,nz,-nx,.034),r,l);
        }
      }
    }
  }
  function workBank(d,seed,rings){
    const incoming=path.find(l=>l.to===d.id),outgoing=path.find(l=>l.from===d.id);
    if(!incoming||!outgoing)return;
    const entry=incoming.path.at(-1),exit=outgoing.path[0];
    const opening=incoming.from==='entry',timber=biome==='forest',reef=biome==='reef';
    const mine=biome==='slate',canyon=biome==='clay',marsh=biome==='fen';
    const near=tower&&Math.abs(mark.foot.x-d.x)<=d.halfWidth&&Math.abs(mark.foot.z-d.z)<=d.halfDepth;
    wearTrail(d,entry,exit,seed);
    if(!mark)return;
    if(near){
      if(snow&&!moraine){
        // 断面上覆着透亮的新冰，向风一面薄而锐，三棱的亮边与山后的灰松分开。
        const yaw=Math.atan2(mark.foot.x-tower.x,mark.foot.z-tower.z);
        for(const [x,h,r] of [[.24,4.77,.78],[-.98,3.06,.56],[1.08,2.42,.48]]){
          const foot=point(point(tower,Math.cos(yaw),-Math.sin(yaw),x),Math.sin(yaw),Math.cos(yaw),.59);
          const tip=point(foot,Math.cos(yaw),-Math.sin(yaw),x*.48,tower.y+h);
          const flare=Array.from({length:6},(_,i)=>{
            const a=yaw+i*tau/6;
            const p=point(foot,Math.sin(a),Math.cos(a),r,foot.y+.4);
            const q=point(p,Math.cos(yaw),-Math.sin(yaw),x*.28,foot.y+h*(.56+.078*Math.sin(i*4.1)));
            p.dye=face;
            q.dye=blendDye(bank,tread,i===1?.91:.27,i===1?1.61:.68);
            return {p,q};
          });
          tip.dye=dye('#daf4ff');
          for(const [i,{p,q}] of flare.entries()){
            const next=flare[(i+1)%flare.length];
            cliff.panel(p,q,next.q,next.p);
            cliff.panel(q,tip,next.q,q);
          }
        }
      }
      if(pool&&incoming.curve.over){
        // 桥头水门落在对岸出口，给进桥的视线和临水落脚面留下完整净空。
        const track=tracks.find(t=>t.l===outgoing);
        const row=track.rows.find(q=>q.run>2.66);
        if(row)floodGate(row,1.04,d.id+'/sluice');
      }
      return;
    }
    const slot=shoulderSite(d,entry,exit,opening,seed);
    if(!slot)return;
    const {q}=slot;
    const pitch=opening&&shaft?-.64:opening?.39:-.39;
    const yaw=slot.yaw+Math.sin(slot.yaw)*pitch;
    // 让出已选定的作业台，面向通道的坡顶渐渐降到支脚处，避免掩埋车轮与船腹。
    for(const row of rings){
      if(row.mouth)continue;
      for(const p of [row.crest,row.shelf]){
        const r=Math.hypot(p.x-q.x,p.z-q.z);
        if(p.y>d.y-.06)p.y=blend(d.y-.06,p.y,clamp((r-1.94)/1.27));
      }
    }
    const site=workshop(q,yaw),{at,beam,slab,wheel,finish}=site;
    const key=d.id+'/work';
    const put=(id,u,v,h,k,r=0)=>model(id,at(u,v,h),yaw+r,k,key+'/'+id+'/'+u);
    reserved.push({p:q,r:2.67});
    // 支脚落到原坡里，开口处与内侧岩唇相咬。水中木架只用桩脚。
    if(!(wet&&marsh)){
      for(const s of [-1,0,1]){
        const p=at(s*1.24,.21,-1.16);
        rock(solid,snow?'#829ebc':wall,p.x,p.y,p.z,1.58,1.33,1.87).rotation.y=yaw+.19*s;
      }
    }
    const chip=at(0,1.8,-.042);
    scatter(chip,Math.sin(yaw),Math.cos(yaw),seed%1489,2.74);
    if(reef&&opening||marsh&&!opening&&!shoal){
      wreck(site,reef&&!upper,marsh);
      put('street.rope',-1.16,.81,.07,.84);
      if(marsh)put('nature.reeds',.65,-.84,-.48,1.32);
      if(upper&&reef)put('street.mooring.buoy',1.44,.71,.13,.79);
      return;
    }
    if(reef){
      // 海蚀沟在归途靠岸，裂成一列高低斜礁，背后露出拾贝的网兜。
      for(let j=-2;j<=2;j++){
        const p=at(j*.83,.11,-.36);
        const h=1.21+1.33*Math.exp(-.49*(j+1)**2);
        rock(solid,j%2?rim:wall,p.x,p.y,p.z,.79,h,.94).rotation.set(.22,yaw+j*.19,-.58,'YXZ');
      }
      put('nature.rockSet.reef.l',.87,.32,-.13,.92,.18);
      if(upper)put('street.tradeSet.fishLine',-.61,1.01,.02,.67);
      else{
        put('nature.rockSet.reef.m',-.91,1.04,-.09,.87,-.81);
        put('street.mooring.buoy',.74,.88,.09,.82);
        // 三汊路近岸沿水线接第二道斜礁，露头之间保留一条低水沟。
        const rank=r=>Math.abs(Math.abs(r.crest.x-entry.x)-4.1);
        const lip=rings.filter(r=>!r.mouth&&r.nz<-.68&&vacant(r.crest,1.02))
          .sort((a,b)=>rank(a)-rank(b))[0];
        if(lip){
          for(let j=-2;j<=2;j++){
            const p=point(lip.crest,lip.nz,-lip.nx,.72*j);
            if(!free(p,.86))continue;
            const h=.21+.71*Math.cos(j*.63)**2;
            const bottom=tide-.92,top=d.y+h;
            rock(solid,j%2?'#48393f':'#6f5347',p.x,(top+bottom)*.5,p.z,.93,(top-bottom)*.58,1.37)
              .rotation.y=lip.a+.18*j;
            if(j%2===0&&Math.abs(p.x-entry.x)>2.4)species(['rockSet.reef','rockSet.reef.m','rockSet.reef.l'],
              below(p,d.y+h*.39-.18),lip.a+.26*j,.61+.16*h,key+'/spur/'+j,seed+2+j);
          }
        }
      }
    }else if(marsh){
      if(!opening){
        // 低滩的回程小钟用木槌传讯，与正台共用铜绿屋顶，半边沉进苇荡。
        put('arch.mineBell',0,0,-.37,.61);
        beam(at(-1,1,.21),at(.98,1.14,1.58),.13,'#ae673a');
        put('nature.shoreline.reedBank.l6',-.12,.86,-.34,.8);
      }else{
        for(const u of [-1.27,1.27])beam(at(u,.05,-2),at(u,.02,2.83+u*.31),.16);
        put(shoal?'street.tradeSet.fishLine.m':'street.tradeSet.ropeCoil',0,.13,-.09,1.04);
        if(!shoal)put('street.mooring.skiff',.21,-.79,tide-q.y-.14,1.02,1.52);
        for(let i=0;i<3;i++)put('nature.shrub.reed.m',i*1.56-1.57,.68,-.24,.85+i*.22);
        beam(at(-1.27,.02,2.24),at(1.27,.02,2.73),.07,'#ba925f');
      }
    }else if(timber){
      if(opening&&grove){
        // 锯开的原木与替换桥板堆在渡口，绑索尚未收起。
        put('nature.fallenLog',0,-.25,-.08,1.1,-.08);
        put('nature.fallenLog',-.3,.66,.02,.81,.1);
        beam(at(-1.74,.16,.91),at(1.72,0,1.72),.44,'#956139');
        for(const u of [-1.16,-.91,.97,1.11])beam(at(u,-.04,1.25+u*.23),at(u,-.43,1.91+u*.23),.17);
        for(let i=0;i<4;i++)slab(.13,-.28,.71+.14*i,3.97-.2*i,.68,.12,i%2?'#ae7045':'#70472c',.067*i);
        for(const s of [-1,1])beam(at(s*1.32,.81,0),at(s*1.25,.84,2.32),.13);
        put('street.tradeSet.ropeCoil',.17,.42,.47,.73);
        put('street.signage.flag',1.39,.84,1.37,.99);
      }else if(grove){
        // 收工后的护林棚，靠山的斜铺面把雨水排下坡，杖和绳索挂在门口。
        for(const u of [-1.39,1.39]){
          beam(at(u,.51,-.18),at(u,.51,2.44),.14);
          beam(at(u,.62,2.45),at(u,-1.22,.32),.16);
        }
        for(let j=-4;j<=4;j++)slab(j*.36,-.34,1.42,.35,2.94,.13,j%3?'#836143':'#ac814c',.014,-.83);
        beam(at(-1.63,.54,2.44),at(1.63,.54,2.44),.18);
        put('street.tradeSet.ropeCoil',-.31,.38,.03,.81);
        put('nature.fernBed',1.16,.84,-.1,.78);
        put('street.signage.flag',1.02,.64,1.38,.85);
      }else{
        put(opening?'nature.rootSystem.buttress.s6':'nature.rootSystem.rootArch.s6',0,-.08,-.29,.84);
        put(opening?'nature.tree.deadTree.a':'nature.tree.deadTree.b',-.23,-.47,-.18,opening?.49:.64);
        if(opening){
          put('nature.buttressRoots',.01,.41,-.16,.94);
          put('nature.fallenLog',.57,.94,-.11,.79,.17);
        }
        for(const s of [-1,1]){
          put('nature.fernBed',1.22*s,.87,-.08,.75,s*.29);
          put('nature.shrub.mushroom',.47*s,1.26,-.04,.68);
        }
        put('street.rope',1.57,.98,.05,.63);
      }
    }else if(snow){
      for(let j=-2;j<=2;j++){
        const p=at(j*.83,-.41,-.33);
        const h=opening?.97+1.57*Math.exp(-.65*(j+1)**2):.77+.26*Math.sin(j);
        rock(solid,'#6387a9',p.x,p.y,p.z,1.16,h,1.1).rotation.set(.17,yaw+j*.21,.45,'YXZ');
        rock(solid,'#c9dfeb',p.x,p.y+h*.63,p.z,1.1,h*.49,1.02).rotation.y=yaw+j*.11;
      }
      if(opening&&moraine){
        put('nature.fallenLog',.11,.63,.22,.95,-.18);
        for(let i=0;i<4;i++)slab(.28+i*.26,.54,.86,.36,.56,.21,'#c0daed',-.2);
      }else if(opening){
        put('nature.snowIce.crackEdge.m',-.2,.37,-.21,1.15);
        put('nature.iceShard',-1.1,-.18,.2,.95);
        beam(at(1.21,.7,-.1),at(1.53,.66,2.67),.104,'#95553a');
        put('street.signage.flag',1.66,.68,1.65,.86);
      }else if(moraine){
        // 避雪小屋外竖起成对的雪杖与木板。
        for(const s of [-1,1]){
          slab(s*.32,.84,1.28,.22,.13,2.73,'#b37536',s*.26);
          slab(s*.54,.96,2.18,.29,.16,.25,'#c94e36',s*.26);
          beam(at(s*.61,1.05,0),at(-s*.37,1.05,1.76),.07);
        }
        put('street.tradeSet.ropeCoil',1.08,.71,.03,.69);
      }else{
        // 折断的雪橇斜卡在沟沿，两条滑橇一高一低。
        for(const s of [-1,1]){
          slab(.12,.8+.49*s,.55+s*.18,3.19,.14,.18,'#834e31',.19);
          beam(at(1.64,.8+.49*s,.85+s*.18),at(1.86,.8+.49*s,1.3+s*.18),.14,'#bf9656');
        }
        for(let j=-3;j<=3;j++)slab(j*.32,.8,.76+j*.065,.27,1.06,.11,'#bc8546',.19,-.36);
        put('street.tradeSet.ropeCoil',.27,.72,.77,.69);
        put('nature.snowIce.drift',-.91,1.22,.01,.54);
      }
    }else if(mine){
      if(opening&&shaft){
        // 冒顶后搭的临时坑木，手推车还留在倾斜的卸料槽边。
        for(const u of [-1.43,1.43]){
          beam(at(u,.21,-.21),at(u*.86,.06,3.31),.32);
          beam(at(u,.21,2.09),at(u*.34,.09,3.32),.21);
        }
        slab(0,.07,3.38,3.67,.73,.28,'#876043');
        beam(at(-1.64,.74,.21),at(1.48,.18,1.92),.32,'#634030');
        put('street.tradeSet.oreCart',-.1,.38,.16,.77,.3);
      }else if(opening){
        put('street.tradeSet.cartRepair',.31,.11,.07,.96,.18);
        wheel(-1.17,.84,.61,.62,true);
        for(const s of [-1,1])beam(at(1.33,s*.61,-.1),at(1.39,s*.61,2.77),.18);
        slab(1.28,0,2.77,.48,2.13,.26,'#9b6035',-.21);
      }else if(!shaft){
        // 回风井口的封板只拆下半扇，井缆留在桩间。
        for(let i=0;i<4;i++)slab(-1.31+i*.59,0,.14,.54,2.04,.18,'#815534',-.062*i);
        for(const s of [-1,1])slab(s*1.53,.19,.67,.24,.33,1.98,'#93643b',.16);
        wheel(.16,.33,1.51,1.22,true);
        beam(at(-1.77,.13,1.44),at(1.73,.13,1.44),.22);
        put('street.tradeSet.ropeCoil',-1.09,.78,.17,.64);
      }else{
        for(let i=-3;i<=3;i++)slab(i*.63,.14,.23-.14*i,.24,1.42,.2,'#85512d',-.19,.12*i);
        for(const s of [-1,1]){
          beam(at(-2.36,s*.59,.94),at(.2,s*.59,.29),.14,'#bba181','metal');
          beam(at(.2,s*.59,.29),at(2.14,s*.59,.87+s*.66),.14,'#937b65','metal');
        }
        put(shaft?'street.oreCart':'street.tradeSet.oreCart.m',-1.16,.13,.76,.78,.13);
        put('nature.rockSet.rubble.l',.96,.62,.04,.87);
      }
    }else if(fort||temple||pool){
      if(pool&&!opening){
        put('nature.ruinPiece.gateRow.m',-.09,.1,-.06,1.27);
        put('nature.reeds',1.53,1.12,-.18,.92);
      }else if(pool){
        put('nature.ruinPiece.fallenColumn.m',-.43,.13,-.2,1.06);
        put('nature.shrub.reed.m',1.33,.4,.01,1.16);
        for(const [u,h] of [[-1.35,2.37],[1.8,2.66]])beam(at(u,.91,-.61),at(u,.91,h),.13);
      }else if(fort&&opening){
        put('street.cart',-.32,.21,.12,.89);
        for(const s of [-1,1])beam(at(1.22,s*.39,-.23),at(1.22,s*.24,3.13),.14);
        put('street.signage.flag',1.26,.29,1.76,1.29);
      }else{
        put('nature.ruinPiece.brokenWall.m',.11,.11,-.06,1.24);
        put('nature.ruinPiece.fallenColumn',-.32,.92,-.11,.85,.18);
        if(temple)put('nature.shrub.ivyWall.m',.74,.87,1.17,.98);
      }
      // 新系的祭绳还垂在断口，石座旁叠着供石。
      if(!fort||!opening)for(let j=-3;j<=3;j++){
        const h=1.93+.043*j*j;
        beam(at(j*.45,.91,h),at((j+1)*.45,.91,1.93+.043*(j+1)**2),.041,'#ce9e61');
        if(j%2)slab(j*.45,.91,h-.21,.17,.041,.43,j>0?'#c99653':'#af412a',-.16);
      }
    }else if(canyon){
      // 起窑前翻倒的运土车卡在红崖缺口，另一面能看到分层垮落的石鼻。
      if(opening){
        put('street.tradeSet.cartRepair.m',.24,.21,.1,1.08,.11);
        wheel(-1.28,1.02,.61,.73,true);
        for(let i=0;i<8;i++)slab(1.07+.46*Math.sin(3.43*i),1.09+.13*Math.cos(i),.15+i*.062,
          .52,.32,.23,'#bc6431',.23*i,.38,'stone');
      }else{
        // 窑工在断崖内侧砌起的新窑口，上部留着没有拆下来的半圈拱模。
        slab(-.17,-.33,.71,2.27,1.51,1.7,'#562b26',0,0,'stone');
        for(const side of [-1,1]){
          for(let j=0;j<4;j++)slab(-.17+side*.98,.33,.14+j*.31,.54,1.14,.32,
            j%2?'#a4512b':'#bf7339',0,0,'stone');
        }
        for(let j=0;j<=8;j++){
          const a=j*Math.PI/8;
          slab(-.17+.99*Math.cos(a),.31,1.23+.99*Math.sin(a),.58,1.25,.39,
            j%3?'#ad552e':'#d18343',a,0,'stone');
        }
        for(let i=0;i<6;i++)slab(-.28+i*.18,.91,.43,.094,.13,.89,'#66412c',.16);
        beam(at(-1.63,1.13,.03),at(-.81,.95,1.81),.14);
        put('nature.rockSet.rubble.l',1.31,.68,.08,.61);
        put('street.rope',.12,1.23,.08,.73);
      }
    }else if(meadow&&opening){
      put('nature.fireTent',0,-.21,.04,.75);
      for(const s of [-1,1])beam(at(1.18*s,.74,0),at(1.4*s,.74,2.14),.13);
      put('street.tradeSet.ropeCoil',.52,1.03,.07,.72);
    }else if(!opening){
      const lean=meadow?1:-1;
      for(const u of [-1.45,.18,1.32])beam(at(u,.22,-.31),at(u+.31*lean,.21,1.58+u*.27),.21);
      beam(at(-1.47,.21,1.17),at(1.37,.2,1.91),.11,'#a88955');
      put('street.signage.flag',.57,.25,.79,.87);
      if(meadow)put('nature.fallenLog',-.26,.34,.13,.78,-.19);
      else put('nature.rockSet.basaltColumns.l',-.21,.32,-.14,.86);
    }else{
      for(let i=-2;i<=2;i++){
        const p=at(i*.76,-.11,-.52);
        const h=4.66-Math.abs(i)*.88;
        rock(solid,i%2?wall:rim,p.x,p.y,p.z,.62,h,.87).rotation.set(.07,yaw-.17,.29+i*.063,'YXZ');
      }
      put('nature.mileStele',1.47,.64,-.21,.71);
      beam(at(-1.24,.68,0),at(.54,.72,2.81),.083,'#9d4e37');
    }
    finish();
  }
  const sculpted=['ridge','clay','forest'].includes(biome);
  for(const {l,rows,first,last,wood,over,waterY,seed,key,stepping} of tracks){
    const ford=stepping||pool&&over==='water'&&Math.max(rows[0].p.y,rows[last].p.y)<tide+.34;
    // 桥口的平缓接岸段留出转身空间，护栏从岸外第一对立柱起收。
    // 依弧长留空，陡坡的密集踏步与缓坡具有一致的开口。
    const railStart=wood?rows.findIndex(r=>r.run>=1.96):0;
    const railEnd=wood?rows.findLastIndex(r=>rows[last].run-r.run>=1.96):last;
    // 长峡索桥两端落在岩台上，中跨由主索吊住，不往谷底排一列等长石墩。
    const suspended=over==='gap'&&biome==='ridge'&&!meadow&&railStart>0&&railEnd>railStart+4;
    if(suspended){
      const span=rows[railEnd].run-rows[railStart].run;
      const line=group(decor);
      line.userData.cutKind='lot';
      for(const j of [0,1]){
        let previous;
        for(let i=railStart;i<=railEnd;i++){
          const {run,faces}=rows[i],u=(run-rows[railStart].run)/span;
          const {x,y,z}=faces[j].road;
          const top=[x,y+1.08+1.92*(2*u-1)**2,z];
          if(previous)rod(line,'#977150',previous,top,.086,'wood');
          if(i===railStart||i===railEnd){
            rod(line,'#754526',[x,y-.67,z],[x,y+3.23,z],.22,'wood');
            const foot=rows[i===railStart?0:last].faces[j].road;
            rod(line,'#977150',[foot.x,foot.y,foot.z],top,.095,'wood');
          }else if(i%3===0)rod(line,'#544236',[x,y-.24,z],top,.046,'wood');
          previous=top;
        }
      }
      batch(line);
    }
    let tie=0;
    const rail=[null,null];
    const clusterAt=[0,1].map(j=>1.9+stableCode(seed+'/g/'+j)%751*.01);
    for(let i=first+1;i<=last;i++){
      const prev=rows[i-1],row=rows[i],{p,nx,nz}=row;
      const [left,right]=row.faces,[a,b]=prev.faces;
      if(over==='track'&&shaft&&(i===4||i===last-4)&&last>16)pitFrame(row,seed);
      if(ford||!over&&(fort||temple))oldSteps(prev,row,seed,ford);
      if(over&&snow){
        ground.panel(a.scuff,b.scuff,right.scuff,left.scuff);
        cliff.panel(a.ice,left.ice,right.ice,b.ice);
      }else if(over){
        (wood?plank:ground).panel(a.road,b.road,right.road,left.road);
        cliff.panel(below(a.road,prev.p.y-.32),below(left.road,p.y-.32),
          below(right.road,p.y-.32),below(b.road,prev.p.y-.32));
      }else{
        ground.panel(a.scuff,b.scuff,right.scuff,left.scuff);
      }
      if(over==='water'&&!wet)water.panel(a.river,b.river,right.river,left.river);
      for(const [j,{road,scuff,turf,lip,shelf,toe}] of row.faces.entries()){
        const back=prev.faces[j];
        if(over&&snow){
          const {cap,fracture,ice}=row.faces[j],sign=j?1:-1;
          ground.panel(back.scuff,scuff,road,back.road);
          ground.panel(back.road,road,cap,back.cap);
          edge.panel(back.cap,cap,fracture,back.fracture);
          cliff.panel(back.fracture,fracture,ice,back.ice);
          const shoreRun=Math.min(row.run,rows[last].run-row.run);
          if(shoreRun<3.2){
            const b=point(road,nx,nz,sign*(.48+.32*Math.sin(row.run*3.73)),p.y-.17);
            const h=.34+.23*Math.cos(3.1*row.run+j);
            if(clearPath(b,.29)){
              rock(solid,'#819ebe',b.x,b.y-.27,b.z,.96,h+.36,.83).rotation.y=row.run;
              rock(solid,'#c8dce9',b.x,b.y+.02,b.z,.91,h,.78).rotation.y=1.42*row.run;
            }
            wrack(road,nx,nz,(seed+i+j)%867);
          }
          if(shoreRun<1.45)continue;
          const code=stableCode(key+'/ice/'+i+'/'+j);
          if(code%4!==0){
            const tip=point(ice,nx,nz,sign*.13,ice.y-.37-.031*(code%37));
            tip.dye=blendDye(bank,face,.28);
            cliff.panel(back.fracture,fracture,tip,back.fracture);
            cliff.panel(fracture,ice,tip,fracture);
          }
          if(code%5===0){
            rock(solid,'#b5d3df',cap.x,cap.y-.16,cap.z,.43,.32,.56).rotation.y=code;
            wrack(road,nx,nz,code%2027);
          }
        }else if(over){
          cliff.panel(back.road,road,below(road,p.y-.32),below(back.road,prev.p.y-.32));
          if(over==='water'&&!wet){
            const side=j===0?-1:1;
            const {river,shore,rubble,crown}=row.faces[j];
            edge.panel(back.river,river,shore,back.shore);
            cliff.panel(back.shore,shore,rubble,back.rubble);
            edge.panel(back.rubble,rubble,crown,back.crown);
            if(biome==='ruin'){
              const {bar,bed}=row.faces[j];
              cliff.panel(back.shore,shore,bar,back.bar);
              cliff.panel(back.bar,bar,bed,back.bed);
            }
            cliff.panel(back.crown,crown,point(crown,nx,nz,side*1.9,deep),
              point(back.crown,prev.nx,prev.nz,side*1.9,deep));
            const code=stableCode(key+'/shore/'+i+'/'+j);
            if(row.run>=clusterAt[j]){
              const size=.48+(code%91)*.009;
              const b=rock(solid,code%3?wall:rim,shore.x,shore.y-.18,shore.z,size,size*.78,size*1.27);
              b.rotation.y=Math.atan2(nx,nz)+.48;
              if(!far)scatter(rubble,nx,nz,code%1921,1.66);
              const high=biome==='forest'||code%3===0;
              thicket(crown,nx*side,nz*side,code,key+'/shore/'+i+'/'+j,high,rubble);
              clusterAt[j]=row.run+1.95+(code%256)*.009;
            }
          }
          if(biome==='ruin'&&over==='water'&&!ford){
            // 石梁靠断续的石缘与加宽墩帽落座，保留整条可行走净宽。
            const side=j===0?-1:1;
            const kerb=point(road,nx,nz,side*.098);
            const last=point(back.road,prev.nx,prev.nz,side*.098);
            const lintel=(dy,r)=>rod(solid,'#807969',[kerb.x,p.y+dy,kerb.z],
              [last.x,prev.p.y+dy,last.z],r,'stone');
            lintel(-.13,.19);
            if(Math.cos(.86*row.run+j)>.03)lintel(.13,.14);
            if(i%8===3){
              const cap=box(solid,'#776d5c',road.x,p.y-.47,road.z,.84,.39,.91,'stone');
              cap.rotation.y=Math.atan2(nx,nz);
              const post=box(solid,'#9a967e',kerb.x,p.y+.23,kerb.z,.38,.69,.39,'stone');
              post.rotation.y=cap.rotation.y;
            }
          }
          if((wood||over==='track')&&i>railStart&&i<=railEnd&&!(biome==='reef'&&upper||biome==='fen'&&!upper)&&
            !(biome==='forest'&&!grove&&j===0)){
            rod(solid,'#49392e',[road.x,p.y+.79,road.z],[back.road.x,prev.p.y+.79,back.road.z],.072,'wood');
            if(i%3===0||i===railEnd)box(solid,'#4a392d',road.x,p.y+.34,road.z,.135,1.25,.135,'wood');
            if(i===railStart+1)box(solid,'#4a392d',back.road.x,prev.p.y+.34,back.road.z,.135,1.25,.135,'wood');
          }
          if(stepping){
            // 两侧石脚沉到泥底，错开顶缘，踏面仍连续覆盖可走断面。
            const s=.37+.24*Math.sin(row.run*1.72+seed+j),h=p.y-tide+.81;
            const q=point(road,nx,nz,(j?1:-1)*(s-.38),p.y-h*.76);
            rock(solid,j?wall:rim,q.x,q.y,q.z,s+.27,h*(.56+.26*s),.83).rotation.y=row.run;
          }else if(!suspended&&i%8===3){
            const low=over==='water'?waterY-1:deep;
            box(solid,wall,road.x,(p.y+low)/2-.12,road.z,.47,p.y-low,.47,'stone');
          }
        }else{
          ground.panel(back.scuff,scuff,road,back.road);
          const seam=back.fillet&&row.faces[j].fillet;
          const shoulder=seam||snow&&Math.min(row.run,rows.at(-1).run-prev.run)<4.9?ground:edge;
          ground.panel(back.road,road,turf,back.turf);
          (eroded?ground:shoulder).panel(back.turf,turf,lip,back.lip);
          shoulder.panel(back.lip,lip,shelf,back.shelf);
          if(wet&&!seam)strand(shelf,back.shelf,stableCode(seed+'/tide/'+i+'/'+j),key+'/tide/'+i+'/'+j);
          if(!seam){
            cliff.panel(back.shelf,shelf,toe,back.toe);
            cliff.panel(back.toe,toe,below(toe,deep),below(back.toe,deep));
          }
          const side=j===0?-1:1;
          const flora=stableCode(seed+'/'+i+'/'+side);
          // 潮沟外弯的礁排从沙肩伸进水下，母岩与两片低矮的翼石共边。
          if(biome==='reef'&&!seam&&free(shelf,1.18)&&row.run>=clusterAt[j]){
            const yaw=Math.atan2(nx,nz),scale=.73+.42*(flora%83)/83;
            for(let k=-1;k<=1;k++){
              const q=point(point(shelf,nx,nz,side*(.34+.46*k)),nz,-nx,k*1.07);
              if(!free(q,.98))continue;
              const h=scale*(k?.66:1.15);
              const slab=rock(solid,k?wall:'#635654',q.x,tide-.21,q.z,1.32,h,1.47);
              slab.rotation.set(.17,yaw+.29*k,.13*side);
            }
          }
          if(!far&&!seam&&Math.abs(p.y-prev.p.y)<.064&&i%3===1&&
            (grove||fort||pool||temple||eroded)&&Math.hypot(view.foot.x-p.x,view.foot.z-p.z)<15)
            wrack(below(road,p.y-.003),nx*side,nz*side,flora%3701);
          if(sculpted&&!seam)roadCut(prev,row,j,seed,key,rail);
          const clump=Math.sin(row.run*.62+seed%617+side)+.78*Math.sin(row.run*1.17+side*2.6);
          if(!sculpted&&clump>.04&&row.run-prev.run>.25&&free(turf,.13))
            scatter(turf,nx*side,nz*side,flora%1327,.93);
          if(clump>.68&&flora%4!==0&&free(lip,.54)){
            const s=.25+flora%73*.009;
            const boulder=rock(solid,flora%3?wall:rim,lip.x,lip.y-.24,lip.z,s,.23+s*.51,s*.79);
            boulder.rotation.y=flora*.01;
          }
          if(row.run>=clusterAt[j]){
            const high=row.faces[j].margin>2.46&&flora%3!==0;
            thicket(lip,nx*side,nz*side,flora,key+'/thicket/'+i+'/'+j,high,back.turf);
            clusterAt[j]=row.run+3.6+(flora%923)*.01;
            if(biome==='fen'&&clump>-.19&&free(shelf,.76))
              species(['reeds','shrub.reed.m'],shelf,Math.atan2(nx,nz),.77+flora%43*.01,key+'/rush/'+i+'/'+j,flora);
          }
        }
      }
      if(wood&&row.run>=tie){
        if(tideway&&(biome==='reef'?upper:!upper)){
          for(const end of [left,right]){
            const q=end.road;
            if(row.run<2||rows.at(-1).run-row.run<2)continue;
            const post=box(solid,'#62412e',q.x,(p.y+tide)/2-.29,q.z,.19,p.y-tide+1.16,.22,'wood');
            post.rotation.y=seed+row.run;
          }
        }
        rod(solid,biome==='slate'?'#574139':'#98745c',[left.road.x,p.y,left.road.z],[right.road.x,p.y,right.road.z],.058,'wood');
        tie=row.run+(biome==='slate'?.97:1.25);
      }
      const gauge=Math.min(.57,l.curve.width*.32);
      if(biome==='slate'&&over==='track')for(const offset of [-gauge,gauge]){
        const current=point(p,nx,nz,offset,p.y+.055);
        const last=point(prev.p,prev.nx,prev.nz,offset,prev.p.y+.055);
        rod(solid,'#786966',[current.x,current.y,current.z],[last.x,last.y,last.z],.072,'metal');
      }
      if(over==='water'&&i===Math.floor(rows.length*(.36+seed%17*.01))){
        if(wet&&!pool&&!stepping)model(biome==='fen'?'street.mooring.skiff':'street.mooring.buoy',
          point(p,nx,nz,4.35,waterY),Math.atan2(-nz,nx),.85,key+'/float');
        if(biome==='forest')model('nature.waterFeature.spring.h15',point(left.river,nx,nz,.08,waterY-.29),Math.atan2(nx,nz),1,key+'/spring');
      }
    }
    finishRail(rail,0);finishRail(rail,1);
  }
  if(mark){
    const p=mark.foot,yaw=Math.atan2(p.x-tower.x,p.z-tower.z);
    // 塔脚与山嘴共享标高。顶面托住整座塔，向内拉长的岩层咬入路标台地，
    // 外缘落到同一谷底。不以几个低面数的大球体拼出支座。
    const base=wet?tide-1:Math.min(deep,tower.y-10);
    const lean=shape===2?-1:1;
    const radius=(biome==='slate'?3.51:biome==='ruin'?3.93:biome==='ridge'?2.34:3.14)+shape*.12;
    const centre=below(tower,tower.y+.018);
    const rows=Array.from({length:32},(_,i)=>{
      const a=tau*i/32,nx=Math.sin(a),nz=Math.cos(a),tongue=Math.max(0,Math.cos(a-yaw))**4;
      const grit=(stableCode(stem+'/knoll/'+i)%100)/100;
      const rib=Math.sin(a*3+stem%29)+.56*Math.cos(a*5+banks);
      const jut=.35+.51*rib+.32*grit+tongue*(1.65+.38*shape);
      const top=point(centre,nx,nz,radius+jut,centre.y-.055-.17*Math.max(0,-rib));
      const curb=point(top,nx,nz,.4+.53*grit,tower.y-.36-.27*grit);
      const ledge=point(curb,nx,nz,.65+.83*grit+.31*rib,tower.y-(wet?.81:1.68)-.34*grit);
      const foot=point(ledge,nx,nz,1.17+grit+.45*rib,base);
      top.dye=blendDye(tread,bank,.41+.47*grit);
      curb.dye=blendDye(bank,face,.52);
      return {top,curb,ledge,foot};
    });
    for(const [i,q] of rows.entries()){
      const r=rows[(i+1)%rows.length];
      edge.panel(centre,q.top,r.top,centre);
      cliff.panel(q.top,q.curb,r.curb,r.top);
      cliff.panel(q.curb,q.ledge,r.ledge,r.curb);
      cliff.panel(q.ledge,q.foot,r.foot,r.ledge);
    }
    const flue=biome==='clay'&&!fort&&shape>0;
    const scale=fort?.78:{reef:banks<3?1.32:.391,ruin:shape===2&&!pool?.81:1.41,forest:grove?.61:.67,
      ridge:shape===2?1.31:1.91,ice:moraine?1.28:1.57,clay:flue?.49:.7,slate:.51,fen:.88}[biome];
    const forward=(r,h)=>point(tower,Math.sin(yaw),Math.cos(yaw),r,tower.y+h);
    // 主体朝向内岸，靠绞车、缆锚、晾网或祭道说明去处。高物与交互石碑分开。
    const toward=yaw+lean*.14;
    if(meadow||shaft)derrick(tower,yaw,meadow);
    else if(biome==='fen'&&!shoal)netLoft(tower,yaw);
    else model(hero,forward(flue?-.76:0,-.12),toward,scale,'vista/'+mark.id);
    if(biome==='slate'&&!shaft){
      model('street.tradeSet.oreCart.m',forward(1.57,-.07),yaw+.91,.73,'vista-wing/tub');
      const {wheel,finish}=workshop(tower,yaw);
      wheel(0,1.31,3.92,.94,true);
      finish();
    }
    if(fort){
      // 关门还留着半扇吊闸和插销。高庭的拱门则只保留石雕和祭坛。
      const {slab,beam,at,finish}=workshop(tower,toward);
      for(let i=-3;i<=3;i++)slab(i*.36,.11,2.96,.19,.23,1.12+.24*Math.sin(i),'#9d6843',0,0,'metal');
      slab(0,.24,3.29,3.1,.34,.18,'#ab7954');
      beam(at(-1.41,.63,.32),at(-1.41,.34,3.51),.09,'#d1a46b','metal');
      finish();
    }
    if(biome==='forest'&&!grove){
      model('nature.buttressRoots',forward(1.21,-.2),yaw-.19,.93,'vista-wing/girth');
      const {slab,at,beam,finish}=workshop(tower,yaw);
      for(let j=0;j<10;j++){
        const a=j*tau/10,b=(j+1)*tau/10;
        beam(at(Math.sin(a)*.91,Math.cos(a)*.91,2.56),at(Math.sin(b)*.91,Math.cos(b)*.91,2.56),.095,'#d7b281');
        if(j%2===0)slab(.93*Math.sin(a),.93*Math.cos(a),2.29,.19,.068,.57,'#e2b656',-.13);
      }
      finish();
    }
    if(snow){
      const left=point(tower,Math.cos(yaw),-Math.sin(yaw),-1.52,tower.y-.19);
      const right=point(tower,Math.cos(yaw),-Math.sin(yaw),1.35,tower.y-.12);
      model('nature.iceShard',left,yaw-.53,moraine?1.57:1.03,'vista/serac');
      if(landmark!=='iceShard')model('nature.iceShard',right,yaw+.84,1.25,'vista/needle');
      model('nature.snowIce.drift.m',forward(1.14,-.24),yaw,1.03,'vista-wing/drift');
    }
    if(temple){
      model('nature.ruinPiece.fallenColumn.m',forward(1.48,-.14),yaw-.3,.85,'vista-wing/pillar');
    }
    if(biome==='ridge'&&!meadow){
      const {at,slab,beam,finish}=workshop(tower,yaw);
      slab(-.95,1.18,1.49,1.03,.66,4.18,'#ad9666',.48,.09,'stone');
      for(let i=0;i<4;i++)slab(-1.19-.148*i,1.55,1.86+.28*i,.64,.097,.074,'#6d4232',.48,.09,'metal');
      beam(at(-1.72,1.57,2.9),at(-.42,1.66,.39),.12,'#993e2d');
      finish();
    }
    if(flue)model('nature.gullyKiln',forward(1.22,-.18),yaw,.57,'vista-wing/kiln');
    // 尾端埋入山嘴，另一头朝向交互路碑。仅做沿路可读的遗构，最后一段
    // 留在可行走范围之外；两道滑木、残阶、根系等各自指向对应的主体。
    if(sculpted){
      const timber=meadow||grove;
      const toe=(r,u,h)=>point(forward(r,h),Math.cos(yaw),-Math.sin(yaw),u);
      if(biome==='forest'&&!grove){
        const root=forward(2.25,-.18);
        if(clearPath(root,1.69))model('nature.rootSystem.rootArch.s6',root,yaw,.76,'vista-wing/roots');
      }else if(timber){
        for(const side of [-1,1]){
          const a=toe(1,side*.76,.04),b=toe(2.66,side*.84,.13);
          if(!free(b,.18))continue;
          rod(solid,'#684128',[a.x,a.y,a.z],[b.x,b.y,b.z],.24,'wood');
          for(let i=0;i<3;i++){
            const q=toe(1.1+.78*i,side*(.76+.034*i),.07);
            box(solid,'#694431',q.x,q.y-.15,q.z,.23,1.46,.23,'wood').rotation.y=yaw;
          }
          if(meadow)rod(solid,'#594330',[a.x,a.y+2.41,a.z],[b.x,b.y+.38,b.z],.065,'metal');
        }
      }else{
        for(let i=0;i<6;i++){
          const q=toe(1.44+i*.49,.11*Math.sin(i+shape),-.18+.041*i);
          if(!free(q,.32))break;
          const slab=box(solid,i%2?rim:wall,q.x,q.y,q.z,1.63+.32*Math.sin(i+stem),.45,.56,'stone');
          slab.rotation.y=yaw+.073*Math.sin(i*2);
        }
      }
    }
    // 同名地标保留功能主体，山嘴可朝一侧开裂或围成背风庭，附属物随地貌改变。
    const wings=pool?['ruinPiece.fallenColumn','shrub.reed.m','tree.willow.a']:
      fort?['ruinPiece.stairRuin','ruinPiece.brokenWall','ruinPiece.fallenColumn']:
      meadow?['fallenLog','rockSet.moraine.m','rockSet.rubble.l']:
      grove?['fallenLog','shrub.fern','shrub.grassTuft']:{
      forest:['buttressRoots','fallenLog','shrub.mushroom'],
      clay:['gullyKiln','ochreCap','rockSet.stalagmite'],
      slate:['rockSet.basaltColumns.m','strataRidge','basaltOrgan'],
      ice:['snowIce.crackEdge.m','rockSet.moraine','snowIce.drift'],
      reef:['rockSet.reef.m','tree.palm.a','rockSet.reef'],
      fen:['fenSnag','bankRoots','reeds'],
      ruin:['ruinPiece.stairRuin.m','ruinPiece.gateRow.m','ruinPiece.brokenWall.m'],
      ridge:['rockSet.stalagmite','rockSet.boulder.l','rockSet.basaltColumns']
    }[biome];
    for(const [i,side] of [lean,-lean].entries()){
      const delta=yaw+side*(1.19+.22*i+.21*shape);
      const q=point(tower,Math.sin(delta),Math.cos(delta),radius*(i?.77:.88),tower.y-.23);
      const wing=wings[(shape+i)%3];
      if(flue&&wing==='gullyKiln')continue;
      if(free(q,1.08))model('nature.'+wing,q,delta+.33*side,
        (biome==='ruin'?1.08:.76)*(i?.84:1.15),'vista-wing/'+i);
    }
  }
  for(const mesh of [ground,edge,cliff,plank,paving])mesh.flush(false,mesh===ground||mesh===plank);
  water.flush(true);
  batch(solid);
  const remap=biome==='slate'||biome==='ridge'?
    {basalt:'blackwellShale',granite:'strataRock',lichenRock:'blackwellShale',moss:'strataRock',
      sandstone:'strataRock',weatheredStone:'blackwellShale'}:
    biome==='clay'?{basalt:'ochreCliff',granite:'strataRock',lichenRock:'ochreCliff',moss:'strataRock',
      sandstone:'strataRock',weatheredStone:'ochreCliff',brick:'ochreCliff'}:
    snow?{driftSnow:'snowSlush'}:{};
  const mounted=mountField(decor,assets,kit,placements,far?1:0,scene.frame.origin??{x:0,z:0},remap,true);
  field.userData.fieldCounts=mounted.counts;
  fieldOwners.set(field,mounted);
  sections.push(skin,solid);
  return true;
}

// 蓝图保存控制点，双方用一份插值复原 64×64 高度场。不可拾取的河床与岩坡不参与导航。
export function settlementField(centres,basin,phase,form){
  const heights=new Float32Array(64*64);
  for(let i=0;i<heights.length;i++){
    const x=(i%64-32)*1.5,z=(Math.floor(i/64)-32)*1.5;
    let sum=0,weight=0,near=Infinity;
    for(const q of centres){
      const d=(x-q.x)**2+(z-q.z)**2,w=1/(1+d*d);
      sum+=w*q.y;weight+=w;near=Math.min(near,d);
    }
    const r=Math.hypot(x,z),t=Math.max(0,Math.sqrt(near)-3.5);
    let y=basin!==null?Math.max(basin-1.4,sum/weight-t*t*.21):sum/weight-t*.36;
    if(form==='L05')y-=Math.max(0,10-r)*.85;
    if(form==='L07')y-=Math.max(0,t-1.8)*1.15;
    if(form==='L10')y=basin-.85;
    if(form==='L13'||form==='L14')y=Math.floor(y/1.5)*1.5;
    if(form==='L15')y=Math.min(y,9-Math.max(0,r-10)*.75);
    heights[i]=y+Math.min(1,t)*.35*Math.sin(x*.42+phase)*Math.cos(z*.31);
  }
  return heights;
}

export function settlementGround(layout){
  if(!layout.terrain)return null;
  const {centres,basin,phase,form,material}=layout.terrain;
  const heights=settlementField(centres,basin,phase,form);
  // 防止采样网格斜切经过平台或道路。桥跨保留沟槽，阶级连续接坡脚。
  function grade(p,r,fill){
    const u=32+p.x/1.5,v=32+p.z/1.5,R=(r+2.2)/1.5;
    for(let z=Math.max(0,Math.ceil(v-R));z<=Math.min(63,v+R);z++)
      for(let x=Math.max(0,Math.ceil(u-R));x<=Math.min(63,u+R);x++){
        const d=Math.hypot(u-x,v-z)*1.5;
        if(d>r+2.2)continue;
        const k=z*64+x,y=p.y-.2-Math.max(0,d-r)*.44;
        if(fill)heights[k]=Math.max(heights[k],y-.15);
        else heights[k]=Math.min(heights[k],y);
      }
  }
  const roads=layout.connections.map(c=>[c,c.steps?.anchors??c.centerline]);
  for(const [c,line] of roads)if(!['bridge','lift','ladder','quaystep'].includes(c.kind))
    for(const p of line)grade(p,c.width/2,true);
  for(const [c,line] of roads)for(const p of line)grade(p,c.width/2,false);
  for(const p of centres)grade(p,4.25,false);
  for(const lot of layout.lots){
    for(const p of lot.footprint)grade({...p,y:lot.base.y},2,false);
  }
  const positions=[];
  function vertex(i){
    const x=(i%64-32)*1.5,z=(Math.floor(i/64)-32)*1.5;
    const rim=Math.max(0,Math.hypot(x,z)-29);
    positions.push(x,heights[i]-.09-rim**1.36*.47,z);
  }
  for(let z=0;z<63;z++)for(let x=0;x<63;x++){
    const i=z*64+x;
    vertex(i);vertex(i+64);vertex(i+1);
    vertex(i+1);vertex(i+64);vertex(i+65);
  }
  return {positions,material};
}
