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
    result.biome=wildBiome(scene.frame.layout,scene.ground);
    const colors=midnight[result.biome];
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
