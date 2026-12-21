import { pixelFrame, readArt } from './sprites.js';
import { artOf, avatarKeys, isTraveler, residents, revivedArt, sheetName, traveler } from './characters/catalog.js';
import { anchors, cell, faces, poseAt, rectAt } from './characters/motion.js';
export { pace, facing, arrival, drawing, inkAt } from './sprites.js';
export { clips, directionFor, phaseFor } from './characters/motion.js';

const sheets=new Map(),pending=new Map(),cache=new Map();
const revived=new Set(revivedArt);
const isBeast=action=>revived.has(action)||action==='ray'||action==='wing'||action==='herd'||
  (typeof action==='string' && /^herd-[0-5]$/.test(action));
const kitSize={equipment:[320,120],creatures:[1024,384]};
function load(key,retry) {
  if(sheets.has(key)) return true;
  if(retry && pending.get(key)===false) pending.delete(key);
  if(!pending.has(key)) {
    const ready=readArt(sheetName(key),retry).then(img=>{
      const [w,h]=Object.hasOwn(kitSize,key)?kitSize[key]:revived.has(key)?[1024,192]:[cell.columns*cell.w,cell.rows*cell.h];
      if(img.width!==w || img.height!==h) {
        img.close?.();
        throw Error('人物画幅不符');
      }
      sheets.set(key,img);
      return true;
    }).catch(()=>{pending.set(key,false);return false;});
    pending.set(key,ready);
  }
  return pending.get(key);
}

export async function prepareArt(names=['pilgrims','crew','herd','ray'],retry=false) {
  const keys=new Set(['equipment']);
  for(const name of names) {
    if(name==='crew') for(const {key} of residents) keys.add(key);
    else if(name==='pilgrims') for(const key of avatarKeys) keys.add(key);
    else if(revived.has(name)) keys.add(name);
    else if(isBeast(name)) {
      keys.add('creatures');
      if(name==='herd') for(const key of revived) keys.add(key);
    } else keys.add(artOf(name)??artOf('player'));
  }
  const results=await Promise.all([...keys].map(key=>load(key,retry)));
  // 一套图损坏时仍可在简图里操作其他人，损坏者落到姓名标识。
  return results.every(Boolean);
}

// 配色只动身上的缎带和系绳。不改变轮廓，不碰头发、眼睛或手持装备。
const ribbons=[
  [0xae495b,0xdf7c73,0xffd594],
  [0x425da4,0x7da6e2,0xcbe4ff],
  [0x663b73,0xb076b0,0xf1bdd3],
  [0x895027,0xc58a3a,0xffdc7f],
];
function dye(pen,variant) {
  if(!variant) return;
  const image=pen.getImageData(12,8,cell.w,cell.h),a=image.data;
  for(let i=0;i<a.length;i+=4) {
    if(!a[i+3]) continue;
    const n=ribbons[0].indexOf((a[i]<<16)+(a[i+1]<<8)+a[i+2]);
    if(n<0) continue;
    const value=ribbons[variant][n];
    a[i]=value>>>16;a[i+1]=(value>>>8)&255;a[i+2]=value&255;
  }
  pen.putImageData(image,12,8);
}

// 装备格 40×40，(20,20) 落在手柄。左手侧发辫和右手装备各有自己的坐标。
function layers(art,pose,pins) {
  const {slot,lit,flame}=pose;
  const {hand,side,grip,rung}=pins;
  // 腰带在髋上两像素。正背面避开右手的职业物，侧身时系在后腰。
  const belt=[cell.x+Math.round((side?-side*6:-hand*8)*pins.scale),cell.y-Math.round(18*pins.scale)];
  const outward=side||hand;
  const parts=[];
  const add=(index,point,dir=outward)=>parts.push({index,point,flip:dir<0});
  const planting=slot>=54 && slot<=59;
  // 管灯人的日常稿已经画了手提罩灯。
  const builtIn=art==='lamplighter' && slot<38;
  if(lit && !builtIn && (slot<79 || rung)) {
    // 居民在街上保留职业工具，随身灯挂腰。单独举灯的四帧腾出持灯手。
    if(rung || slot>=50 || (!isTraveler(art) && slot<38)) add(3+flame,belt);
    else add(flame,grip);
  }
  if(planting && slot<58) add(18+flame,grip);
  if(slot>=60 && slot<=63) add(6,grip);
  if(slot>=64 && slot<=69) add(6+slot-64,grip);
  if(slot>=70 && slot<=75) add(12+slot-70,grip);
  return parts;
}
function gear(pen,parts) {
  const sheet=sheets.get('equipment');
  if(!sheet) return;
  for(const {index,point:[x,y],flip} of parts) {
    pen.save();
    pen.translate(x+12+(flip?1:0),y+8);
    pen.scale(flip?-1:1,1);
    pen.drawImage(sheet,index%8*40,Math.floor(index/8)*40,40,40,-20,-20,40,40);
    pen.restore();
  }
}
function shared(key,build) {
  if(cache.has(key)) return cache.get(key);
  const cel=build();
  if(cache.size>=640) cache.delete(cache.keys().next().value);
  cache.set(key,cel);
  return cel;
}
function human(art,pose) {
  const {slot,face,seed,lit,flame}=pose;
  const variant=isTraveler(art)?0:seed%ribbons.length;
  const rect=rectAt(face,slot);
  const lamp=lit || (slot>=54 && slot<58);
  const code=((rect.index*4+variant)*2+Number(lit))*3+(lamp?flame:0);
  const sheet='actor:'+art;
  return shared(sheet+'/'+code,()=>{
    const pins=anchors(face,slot,art);
    const parts=layers(art,pose,pins);
    const point=([x,y])=>[x+12,y+8];
    return pixelFrame({
      sheet,slot:code,art,pose:slot,face,variant,rect,right:true,
      placed:slot===58 || slot===59,
      w:88,h:80,foot:.5,base:68/80,height:80/cell.unit,
      grip:point(pins.grip),off:point(pins.off),
      gear:parts.map(p=>({...p,point:point(p.point)})),
    },pen=>{
      const page=sheets.get(art)??(art===traveler?sheets.get(avatarKeys[0]):undefined);
      if(!page) return false;
      pen.drawImage(page,rect.x,rect.y,rect.w,rect.h,12,8,rect.w,rect.h);
      dye(pen,variant);
      gear(pen,parts);
      return true;
    });
  });
}

// 石角兽重心在四蹄之间。纸翼兽拍翼时身体上浮，投影和拾取原点不跟着翼尖跑。
// 复育图集独占四行。四足的地面线同石角兽，蜂群与鸟的悬空高度画在格内，倒地也可贴地。
const revivedHeight={
  revived_hare:.86,revived_goat:1.17,revived_horse:1.76,revived_bees:1.14,
  revived_hound:1.21,revived_stag:1.8,revived_mastiff:1.36,revived_sabertooth:1.55,revived_dawnbird:1.24,
};
function beast(action,pose,options) {
  const wing=action==='ray'||action==='wing';
  const art=revived.has(action)?action:wing?'wing':'herd';
  const flying=wing || art==='revived_bees' || art==='revived_dawnbird';
  const {motion,face,slot,seed}=pose;
  const beat=options.reduced?0:Math.floor((options.ms??0)/(flying?105:270))+(seed%8);
  let index=flying?[0,1,2,3,3,2,1,0][beat&7]:[0,0,1,1,2,2,3,0][beat&7];
  // 降动态会将非终态动作收至站姿。先确认姿势位再查专用行，避免用站姿索引攻击帧。
  if(slot>=10 && ['walk','up','down','climb'].includes(motion)) index=4+((slot-10)&3);
  if(slot>=64 && slot<=75) index=8+Math.floor((slot-64)%6/2);
  if(slot>=76 && slot<=78) index=slot===77?12:11;
  if(motion==='fall') index=slot===83?15:slot>=81?14:13;
  const row=faces.indexOf(face)+(wing?4:0);
  const sheet='actor:'+art;
  return shared(sheet+'/'+row+'/'+index,()=>pixelFrame({
    sheet,slot:row*16+index,art,pose:index,face,right:true,foot:.5,base:wing ? .5 : 45/48,w:64,h:48,height:revivedHeight[art]??(wing?1.94:2.04),
    rect:{x:index*64,y:row*48,w:64,h:48},
  },pen=>{
    const page=sheets.get(revived.has(art)?art:'creatures');
    if(!page) return false;
    pen.drawImage(page,index*64,row*48,64,48,0,0,64,48);
    return true;
  }));
}

export function sampleActor(action,options={}) {
  const pose=poseAt(action,options);
  if(options.still) return {cel:options.still,flip:false,face:pose.face,motion:'still'};
  // 未登记的键没有图，交给简图的姓名标识。不能把另一个人物画成旅人。
  const cel=isBeast(action)?beast(action,pose,options):human(artOf(action,options.pc?.avatar??options.avatar)??'missing',pose);
  return {cel,flip:false,face:pose.face,motion:pose.motion};
}
// 旧调用仍可按时位取帧；新画面传统一毫秒时钟和距离。
export function frameAt(action,step=0,back=false) {
  const climb=typeof action==='string' && action.startsWith('climb');
  return sampleActor(action,{ms:step*100,yaw:back?Math.PI:0,
    distance:climb?step+Number(action.endsWith('-left')):undefined}).cel;
}
