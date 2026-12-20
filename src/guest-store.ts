import { createHash } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import { artKeys, checkSize, guestFormat, original, readAppearance, readImages, readProfile, readSource, type Art, type Profile, type Source } from './guest-files.ts';
import { requireFile } from './guest-png.ts';

export type GuestFile={hash:string; kind:'sheet'|'png'; body:string};
export type Identity=Pick<Profile,'name'|'nightborn'|'talent'> & {sheet:string; images:Art};
export type GuestAction={type:'guest'; move:'create'|'update'; id:string; identity:Identity}
  | {type:'guest'; move:'remove'; id:string}
  | {type:'guest'; move:'rejected'; fingerprint:string};

function hash(body:string) {
  return createHash('sha256').update(body).digest('hex');
}

// 日志会进入可识别标记和模板的阅读器。仅在叙述副本中将控制符号改为全角。
export function plainLabel(text:string) {
  return text.replace(/[<>{}\[\]`|\\]/g,c=>String.fromCharCode(c.charCodeAt(0)+0xfee0))
    .replace(/[\u0000-\u001f\u007f\u2028\u2029]/g,' ');
}

export function guestId(saveId:string,branchId:string,actionId:string) {
  return 'guest-'+hash(JSON.stringify([saveId,branchId,actionId])).slice(0,24);
}

// 拒绝的草稿不留下名字和原文。相同动作重试仍要能辨认换参。
export function rejectedGuest(action:GuestAction):GuestAction {
  if (action.move==='rejected') return action;
  return {type:'guest',move:'rejected',fingerprint:hash(JSON.stringify(action))};
}

// 只给快照和回执留下小型索引。同一存档下，两个人、两个分支可复用同一份原稿或图。
export function prepareGuest(draft:unknown,changes:unknown) {
  const source=readSource(draft), profile=readProfile(changes);
  checkSize(source,profile);
  const files:GuestFile[]=[];
  function add(kind:GuestFile['kind'],body:string) {
    const key=hash(body);
    files.push({hash:key,kind,body});
    return key;
  }
  const images:Art={};
  for (const key of artKeys) {
    const image=source.images[key];
    if (image) images[key]=add('png',image);
  }
  const sheet=add('sheet',JSON.stringify({original:source.original,profile,...readAppearance(source.appearance)}));
  const {name,nightborn,talent}=profile;
  return {identity:{name,nightborn,talent,sheet,images},files};
}

export function storeGuestFiles(db:DatabaseSync,saveId:string,files:GuestFile[]) {
  const save=db.prepare('INSERT OR IGNORE INTO guest_files(save_id,hash,kind,body) VALUES(?,?,?,?)');
  for (const file of files) save.run(saveId,file.hash,file.kind,file.body);
}

export function guestFile(db:DatabaseSync,saveId:string,key:string,kind:GuestFile['kind']) {
  const row=db.prepare('SELECT body FROM guest_files WHERE save_id=? AND hash=? AND kind=?').get(saveId,key,kind);
  if (row && typeof row.body==='string' && hash(row.body)===key) return row.body;
}

export function guestBook(db:DatabaseSync,saveId:string,guest:Identity) {
  const sheet=guestFile(db,saveId,guest.sheet,'sheet');
  requireFile(sheet,'missing_guest_file');
  const {original,profile,appearance}=JSON.parse(sheet) as Pick<Source,'original'|'appearance'> & {profile:Profile};
  const images:Art={};
  for (const key of artKeys) {
    const ref=guest.images[key];
    const picture=ref && guestFile(db,saveId,ref,'png');
    if (picture) images[key]=picture;
  }
  return {format:guestFormat,version:1,original,profile,images,...readAppearance(appearance)};
}

export function guestArt(db:DatabaseSync,saveId:string,guest:Identity,kind:boolean|keyof Art=false) {
  const {token,portrait,illustration}=guest.images;
  if(kind==='illustration') {
    if(!illustration) return null;
    const sheet=guestFile(db,saveId,guest.sheet,'sheet');
    if(!sheet || JSON.parse(sheet).appearance?.dialogue!=='illustration') return null;
    return guestFile(db,saveId,illustration,'png')??null;
  }
  const refs=kind===true||kind==='portrait'?[portrait]:kind===false||kind==='token'?[token,portrait]:[];
  for (const ref of refs) {
    const image=ref && guestFile(db,saveId,ref,'png');
    if (image) return image;
  }
  return null;
}


// 每份图只检查一次，之后只需验证历史快照引用的摘要和人物资料是否相符。
export function guestIndex(files:GuestFile[] | undefined) {
  const sheets=new Map<string,Profile>(), pictures=new Set<string>(), unused=new Set<string>();
  if (files!==undefined) {
    try {
      requireFile(Array.isArray(files) && files.length);
      for (const file of files) {
        const {hash:key,kind,body}=file;
        requireFile(typeof body==='string' && key===hash(body) && !unused.has(key) &&
          Object.keys(file).length===3);
        if (kind==='sheet') {
          const data=JSON.parse(body);
          const profile=readProfile(data.profile);
          requireFile(body===JSON.stringify({original:original(data.original),profile,...readAppearance(data.appearance)}));
          sheets.set(key,profile);
        } else {
          requireFile(kind==='png' && readImages({portrait:body}).portrait===body);
          pictures.add(key);
        }
        unused.add(key);
      }
    } catch { throw new Error('来客资料或图片损坏，未恢复存档。'); }
  }
  return {
    valid(guest:Identity) {
      const profile=sheets.get(guest.sheet);
      if (!profile || profile.name!==guest.name || profile.nightborn!==guest.nightborn ||
          profile.talent!==guest.talent || !guest.images || Array.isArray(guest.images) ||
          typeof guest.images!=='object') return false;
      unused.delete(guest.sheet);
      for (const key of Object.keys(guest.images)) {
        const name=artKeys.find(k=>k===key), ref=name && guest.images[name];
        if (!ref || !pictures.has(ref)) return false;
        unused.delete(ref);
      }
      return true;
    },
    complete:()=>unused.size===0,
  };
}
