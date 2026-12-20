import { tokenFrame, inkBounds } from './atlas.js';

// 只做地图用的缩略稿。完整来客原图留在资料里，不镜像、不写回存档。
function badge(name,portrait) {
  const tile=document.createElement('canvas');
  tile.width=256;tile.height=288;
  const pen=tile.getContext('2d',{willReadFrequently:true});
  pen.beginPath();
  pen.moveTo(98,213);pen.lineTo(128,282);pen.lineTo(158,213);
  pen.fillStyle='#b8ccfa';pen.fill();
  pen.beginPath();pen.arc(128,128,123,0,Math.PI*2);
  pen.fillStyle='#090a10';pen.fill();
  pen.strokeStyle='#dbe2ef';pen.lineWidth=6;
  pen.beginPath();pen.arc(128,128,114,0,Math.PI*2);pen.stroke();
  pen.beginPath();pen.arc(128,128,102,0,Math.PI*2);pen.clip();
  if (portrait) {
    const d=Math.min(portrait.width,portrait.height);
    pen.drawImage(portrait,(portrait.width-d)/2,(portrait.height-d)/2,d,d,26,26,204,204);
  } else {
    pen.fillStyle='#f3f1ed';
    pen.textAlign='center';pen.textBaseline='middle';
    pen.font='bold 132px "STZhongsong","SimSun",serif';
    pen.fillText(Array.from(name)[0]??'客',128,132,174);
  }
  return tokenFrame(tile,.98);
}

async function thumbnail(body,key) {
  if (!body) return null;
  // 截断的响应和服务代返的肖像都不能以原棋子的摘要进入缓存。
  const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(body));
  const hex=Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('');
  if (hex!==key) return null;
  const image=new Image();
  image.src='data:image/png;base64,'+body;
  await image.decode();
  const tile=document.createElement('canvas');
  const ratio=Math.min(1,640/Math.max(image.width,image.height));
  tile.width=Math.max(1,Math.round(image.width*ratio));
  tile.height=Math.max(1,Math.round(image.height*ratio));
  const pen=tile.getContext('2d',{willReadFrequently:true});
  pen.imageSmoothingQuality='high';
  pen.drawImage(image,0,0,tile.width,tile.height);
  const bounds=inkBounds(tile);
  // 全透明是原稿的内容。记住它，等用户换图即可。读取失败才需要重试。
  return bounds?{body,tile,bounds}:{empty:true};
}

// 地图、在场名单、同行和结缘共用这次取图。只保留当前画面上的图，切分支时清空。
export function guestPictures(query) {
  const cache=new Map();
  function load(id,kind,key) {
    if (!cache.has(key)) {
      const request=query({op:'guestArt',id,portraitOnly:kind==='portrait'})
        .then(r=>thumbnail(r.image,key)).catch(()=>null).then(art=>{
          if (!art && cache.get(key)===request) cache.delete(key);
          return art;
        });
      cache.set(key,request);
    }
    return cache.get(key);
  }
  async function choose(guest,current) {
    let retry=false;
    for (const kind of ['token','portrait']) {
      const key=guest.images[kind];
      if (!key) continue;
      const art=await load(guest.id,kind,key);
      if (!current()) return;
      if (!art) retry=true;
      else if (!art.empty) return {...art,kind,retry};
    }
    return {kind:'name',retry};
  }
  function keep(people) {
    const keys=new Set(people.flatMap(p=>[p.images.token,p.images.portrait]));
    for (const key of cache.keys()) if (!keys.has(key)) cache.delete(key);
  }
  return {choose,keep};
}

function makeFrame({kind,tile,bounds},name) {
  if (kind==='portrait') return badge(name,tile);
  const {left,top,width,height}=bounds;
  const piece=document.createElement('canvas');
  piece.width=width;piece.height=height;
  piece.getContext('2d',{willReadFrequently:true}).drawImage(tile,-left,-top);
  return tokenFrame(piece,Math.min(1.58,1.54*height/width));
}

// 复用同一人的画稿。图片晚到时只能补在发起读取的那个人身上。
// 同名、换图、换分支，以及当前资料已经被移除的情况都要分开。
export function escortFor(previous,person,pictures,isCurrent) {
  if (!person) return;
  const {id,name}=person;
  const {token,portrait}=person.images;
  const same=previous?.id===id && previous.name===name && previous.token===token && previous.portrait===portrait;
  if (same && !previous.retry) return previous;
  const actor={id,name,token,portrait,kind:same?previous.kind:'name',frame:same?previous.frame:badge(name)};
  async function load() {
    const art=await pictures.choose(person,()=>isCurrent(actor));
    if (!art || !isCurrent(actor)) return;
    actor.retry=art.retry;
    if (art.kind!=='name' && art.kind!==actor.kind) {
      actor.frame=makeFrame(art,name);
      actor.kind=art.kind;
    }
  }
  if (token || portrait) actor.pending=load().finally(()=>{delete actor.pending;});
  return actor;
}
