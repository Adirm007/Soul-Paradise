// 原图坐标（左上为零）。每格依次为左、上、右、下、定位点 X/Y、画面高度（世界单位）。
// 定位点落在两靴之间。飞行单位标在躯干，振翼时不随图框上下跳。负高度表示原画朝左。
/** @type {Record<string, [number,number,number,number,number,number,number][]>} */
const sheets={
  pilgrims:[
    [82,6,496,601,340,592,1.63], [688,8,1047,606,912,596,1.63],
    [120,629,489,1243,337,1234,1.37], [726,627,1101,1244,905,1235,-1.37],
  ],
  crew:[
    [125,0,419,510,249,504,1.51], [607,2,915,510,717,502,-1.48],
    [1037,1,1490,509,1235,501,1.49], [130,514,436,1024,264,1017,1.49],
    [604,509,930,1024,731,1018,-1.53], [1123,509,1396,1024,1260,1017,1.5],
  ],
  ray:[
    [31,36,478,454,229,293,-2.09], [478,72,1048,454,739,293,-1.91],
    [1021,64,1509,518,1281,288,-2.27], [19,548,457,980,238,762,2.16],
    [471,610,1046,968,747,758,1.79], [1055,614,1509,996,1270,766,1.91],
  ],
  herd:[
    [109,9,416,489,282,482,-1.98], [586,10,926,489,792,482,-1.98],
    [1095,9,1435,490,1302,483,-1.98], [76,521,417,1001,282,994,-1.98],
    [585,522,926,1001,792,994,-1.98], [1094,521,1462,1002,1302,995,-1.98],
  ],
};

export function createAtlas(extra={}) {
  const atlas=Object.fromEntries(Object.entries({...sheets,...extra}).map(([name,rows])=>[name,
    rows.map(([x,y,r,b,cx,cy,h],slot)=>Object.freeze({
      sheet:name,slot,x,y,w:r-x,h:b-y,foot:(cx-x)/(r-x),base:(cy-y)/(b-y),
      height:Math.abs(h),right:h>0,
    })),
  ]));

  // 手掌挂点是原画上的像素位置。给提灯留出画幅，鞋底的世界坐标不变。
  const grips=[[463,383],[1018,374]];
  const equipped=atlas.pilgrims.slice(0,2).map((source,i)=>{
    const [x,y]=grips[i], w=x-source.x+58;
    return Object.freeze({...source,source,slot:atlas.pilgrims.length+i,w,foot:source.foot*source.w/w,
      grip:[x-source.x,y-source.y]});
  });

  async function decode(name,retry) {
    let img;
    try {
      img=await readArt(name,retry);
      for (const frame of atlas[name]) unpack(img,frame);
      return true;
    } catch {
      // 损坏的一整张图不会留下半套方向帧。
      for(const frame of atlas[name]) images.delete(frame);
      return false;
    } finally { img?.close?.(); }
  }
  async function prepareArt(names,retry=false) {
    const loaded=await Promise.all(names.map(name=>{
      // 已解码的帧继续复用。缺图时，同一地点换图层、指针移入或重绘不会重复拉取。
      const previous=sheetsReady.get(name);
      if (previous===undefined || (retry && previous===false)) {
        sheetsReady.set(name,decode(name,previous===false).then(ok=>{
          sheetsReady.set(name,ok);
          return ok;
        }));
      }
      return sheetsReady.get(name);
    }));
    return loaded.every(Boolean);
  }
  return {atlas,equipped,prepareArt};
}

export const pace=Object.freeze({fps:12,steps:16});
// 画稿只跟随已确认的行动。时间和帧序都在显示层，读档或减少动画时直接站定。
export function facing(yaw,azimuth) {
  const d=yaw-azimuth;
  return {back:Math.cos(d)<0,right:Math.sin(d)>=0};
}
export function arrival(step) {
  const t=Math.min(1,Math.max(0,step/pace.steps));
  return -.46*(1-t*t*(3-2*t));
}
// 固定图集随页面缓存，来客的画稿只由正在展示的人物和材质持有。
const images=new WeakMap();
const sheetsReady=new Map();
const threshold=32;

// 随身铜灯直接合进二维动作帧，和手套一起翻面。三维铜灯只留给布景。
function handLamp(pen,x,y) {
  pen.save();
  pen.translate(x,y);
  pen.lineJoin='round';
  const ink='#170f13', brass='#bd6331', gold='#ffc563';
  function shape(path,fill,border=0) {
    const figure=new Path2D(path);
    pen.fillStyle=fill;
    pen.fill(figure);
    if (border) {pen.lineWidth=border;pen.strokeStyle=ink;pen.stroke(figure);}
  }
  shape('M-9 -3Q-39 24 -5 43L5 43Q39 24 9 -3L3 6Q21 24 0 33Q-21 24 -3 6Z',gold,5);
  shape('M-36 58L33 56L39 134L10 154L-34 140Z','#e26c26',9);
  shape('M-31 65L27 63L32 130L-2 142L-30 133Z','#ffb32d');
  shape('M-26 70L15 66L21 124L-8 136L-27 128Z','#fff7a4');
  shape('M-15 127Q-24 107 -4 98L6 77Q26 117 2 129Z','#fffbbe');
  shape('M-45 62L-19 39L-16 30L13 28L17 39L43 55L45 64L-6 72L-46 68Z',brass,7);
  shape('M-34 59L-9 40L5 39L-7 54L30 55L-6 62Z',gold);
  shape('M-22 68L-18 134L-10 140L-16 69ZM21 67L24 139L31 132L27 63Z',ink);
  shape('M-42 134L-7 138L39 126L46 147L5 163L-42 154Z',brass,7);
  shape('M-35 140L-6 144L34 134L-6 151L-35 146ZM-11 34L8 32L-6 37Z',gold);
  shape('M-6 152L40 137L41 144L4 158Z',ink);
  pen.restore();
}

// 解码时按原尺寸分格。每帧单独生成缩略层，远景不能混入相邻画稿的帽子、鞋或翼尖。
function unpack(image,frame) {
  const {x,y,w,h,sheet,slot}=frame;
  if (x+w>image.width || y+h>image.height) throw Error('图集尺寸不符 '+sheet);
  const tile=document.createElement('canvas');
  tile.width=w; tile.height=h;
  const pen=tile.getContext('2d',{willReadFrequently:true});
  // 平展与下拍两格的翼尖在横轴重叠 14px，沿两道墨线之间的透明区取样。
  if (sheet==='ray' && (slot===1 || slot===2)) {
    const side=slot===1?0:w;
    pen.beginPath();
    pen.moveTo(side,0); pen.lineTo(1062-x,0); pen.lineTo(1062-x,289-y);
    pen.lineTo(1015-x,350-y); pen.lineTo(1015-x,h); pen.lineTo(side,h);
    pen.closePath(); pen.clip();
  }
  pen.drawImage(image,x,y,w,h,0,0,w,h);
  remember(frame,tile,pen);
}
function remember(frame,tile,pen) {
  const {w,h}=frame;
  const rgba=pen.getImageData(0,0,w,h).data;
  const mask=new Uint8Array(Math.ceil(w*h/8));
  for(let i=0;i<w*h;i++) if(rgba[i*4+3]>=threshold) mask[i>>3]|=1<<(i&7);
  images.set(frame,{tile,mask});
}
// 新图集按需只解当前小格。单位自带的灯或武器先合成，再和人物共用一个透明度遮罩。
// 不修改用户导入的 token 或原有连续色调画稿。
export function pixelFrame(frame,paint) {
  return Object.freeze({...frame,pixel:true,paint});
}
// 导入图的留白不一定对称。按和拾取相同的透明度界限找到落脚处。
export function inkBounds(tile) {
  const {width:w,height:h}=tile;
  const rgba=tile.getContext('2d').getImageData(0,0,w,h).data;
  let left=w,top=h,right=-1,bottom=-1;
  for (let y=0;y<h;y++) for (let x=0;x<w;x++) {
    if (rgba[(y*w+x)*4+3]<threshold) continue;
    left=Math.min(left,x);right=Math.max(right,x);
    top=Math.min(top,y);bottom=y;
  }
  if (right>=0) return {left,top,width:right-left+1,height:bottom-top+1};
}
let nextToken=0;
export function tokenFrame(tile,height) {
  const frame=Object.freeze({sheet:`guest:${++nextToken}`,slot:0,w:tile.width,h:tile.height,
    foot:.5,base:1,right:true,height});
  remember(frame,tile,tile.getContext('2d'));
  return frame;
}
function art(frame) {
  if (!frame) return;
  if (frame.pixel && !images.has(frame)) {
    const tile=document.createElement('canvas');
    tile.width=frame.w;tile.height=frame.h;
    const pen=tile.getContext('2d',{willReadFrequently:true});
    pen.imageSmoothingEnabled=false;
    if(!frame.paint(pen)) return;
    remember(frame,tile,pen);
  }
  if (frame.source && !images.has(frame)) {
    const original=images.get(frame.source);
    if (!original) return;
    const tile=document.createElement('canvas');
    tile.width=frame.w; tile.height=frame.h;
    const pen=tile.getContext('2d',{willReadFrequently:true});
    pen.drawImage(original.tile,0,0);
    handLamp(pen,...frame.grip);
    remember(frame,tile,pen);
  }
  return images.get(frame);
}
// 浏览器可能把尺寸不对但能解码的 PNG 留在当前文档中。重访时显式重取失败的资源。
export async function readArt(name,retry=false) {
  const path='/'+name+'.png';
  const url=globalThis.__soulMap?.asset(path)??path;
  if (retry && typeof createImageBitmap==='function') {
    const response=await fetch(url,{cache:'reload'});
    if (!response.ok) throw Error('画稿缺失 '+name);
    return createImageBitmap(await response.blob());
  }
  const img=new Image();
  img.src=url;
  await img.decode();
  return img;
}
export const drawing=frame=>art(frame)?.tile;
// 两个渲染器都从左上开始求 UV，并在检测前还原镜像。
export function inkAt(frame,u,v,flip) {
  if (!frame || !(u>=0 && u<1 && v>=0 && v<1)) return false;
  const x=Math.floor(u*frame.w);
  const n=Math.floor(v*frame.h)*frame.w+(flip?frame.w-1-x:x);
  return !!(art(frame)?.mask[n>>3] & (1<<(n&7)));
}
