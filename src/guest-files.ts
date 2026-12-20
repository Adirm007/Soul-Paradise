import { GuestFileError, maxPicture, readPicture, requireFile, signature } from './guest-png.ts';

export const guestFormat='soul-paradise/guest';
const maxFile=16*1024*1024;
export const artKeys=['portrait','token','illustration'] as const;
export type Art=Partial<Record<typeof artKeys[number],string>>;
export type Profile={
  name:string; origin:string; description:string; personality:string; greeting:string;
  nightborn:boolean; talent:'guide'|'comfort';
};
export type Source={ original:ReturnType<typeof original>; images:Art; appearance?:{dialogue:'illustration'} };

function record(value:unknown):value is Record<string,unknown> {
  return !!value && typeof value==='object' && !Array.isArray(value);
}

function binary(value:unknown, limit=maxFile) {
  requireFile(typeof value==='string' && value.length>0);
  requireFile(value.length<=Math.ceil(limit/3)*4,'guest_too_large');
  const data=Buffer.from(value,'base64');
  requireFile(data.length<=limit && data.toString('base64')===value);
  return data;
}

function json(data:Buffer) {
  try {
    const value:unknown=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(data));
    if (record(value)) return value;
  } catch { /* 不把原卡正文带进报错 */ }
  throw new GuestFileError('invalid_guest');
}

function field(value:unknown='',limit=65536) {
  requireFile(typeof value==='string' && value.isWellFormed() && !value.includes('\0'));
  requireFile(value.length<=limit,'guest_text_long');
  return value;
}

function strings(items:unknown=[]) {
  requireFile(Array.isArray(items) && items.length<=256);
  return items.map(item=>field(item));
}

// 白名单只取人物资料。原稿永远不引用卡内脚本、世界书、提示模板或连接字段。
export function original(value:unknown) {
  requireFile(record(value));
  const name=field(value.name,256);
  requireFile(name.trim(),'guest_name');
  const copy={
    name, description:field(value.description), personality:field(value.personality), scenario:field(value.scenario),
    first_mes:field(value.first_mes), mes_example:field(value.mes_example), creator:field(value.creator,1024),
    character_version:field(value.character_version,256), alternate_greetings:strings(value.alternate_greetings),
    tags:strings(value.tags),
  };
  requireFile(JSON.stringify(copy).length<=256*1024,'guest_text_long');
  return copy;
}

export function readProfile(value:unknown):Profile {
  requireFile(record(value));
  const name=field(value.name,48).trim();
  requireFile(name && !/[\r\n\t]/.test(name),'guest_name');
  const {nightborn,talent}=value;
  requireFile(typeof nightborn==='boolean' && (talent==='guide' || talent==='comfort'));
  return {name, origin:field(value.origin,120).trim(),description:field(value.description,4000),
    personality:field(value.personality,2000), greeting:field(value.greeting,2000), nightborn,talent};
}

export function readImages(value:unknown):Art {
  requireFile(record(value));
  const images:Art={};
  for (const key of artKeys) {
    if (value[key]!==undefined) images[key]=readPicture(binary(value[key],maxPicture)).png;
  }
  return images;
}

// 来客包有可供收藏的插画，不代表允许在对话页使用。选项只引用本包的用途名。
export function readAppearance(value:unknown):Pick<Source,'appearance'> {
  if(value===undefined) return {};
  requireFile(record(value) && Object.keys(value).length===1 && value.dialogue==='illustration');
  return {appearance:{dialogue:'illustration'}};
}

function mapped(source:Source, notes:string[], changes:unknown={}):Profile {
  requireFile(record(changes));
  const overrides={...changes};
  if (changes.talent!==undefined && changes.talent!=='guide' && changes.talent!=='comfort') {
    notes.push('没有匹配的能力，改用通用的向导。');
    overrides.talent='guide';
  }
  const draft=source.original;
  function excerpt(text:string,limit:number) {
    if (text.length<=limit) return text;
    const note='长文已在本地副本中节选，原稿仍可查阅。';
    if (!notes.includes(note)) notes.push(note);
    return text.slice(0,limit).toWellFormed();
  }
  return readProfile({
    name:excerpt(draft.name.trim().replace(/[\r\n\t]+/g,' '),48), origin:'异乡',
    description:excerpt(draft.description,4000), personality:excerpt(draft.personality,2000),
    greeting:excerpt(draft.first_mes,2000), nightborn:false, talent:'guide', ...overrides,
  });
}

function fromFile(file:Buffer, notes:string[]) {
  let data:Record<string,unknown>, images:Art={};
  if (file.subarray(0,8).equals(signature)) {
    const picture=readPicture(file,true);
    requireFile(picture.card,'missing_card');
    images.portrait=picture.png;
    data=json(binary(picture.card,2*1024*1024));
  } else data=json(file);
  let source:Source;
  if (data.format===guestFormat && !images.portrait) {
    requireFile(data.version===1,'guest_version');
    source={original:original(data.original),images:readImages(data.images??{}),...readAppearance(data.appearance)};
  } else {
    requireFile(data.spec==='chara_card_v2' && data.spec_version==='2.0','guest_version');
    source={original:original(data.data),images};
    notes.push('仅读取人物文字与图像，已略过脚本、系统指令和世界书。');
  }
  return {source,profile:mapped(source,notes,data.format===guestFormat && !images.portrait ? data.profile : undefined)};
}

export function readSource(value:unknown):Source {
  requireFile(record(value));
  return {original:original(value.original),images:readImages(value.images),...readAppearance(value.appearance)};
}

// 预览成功后必须能再次作为同规格单文件导入，原卡和三幅图合并时一起计量。
export function checkSize(source:Source,profile:Profile) {
  requireFile(Buffer.byteLength(JSON.stringify({format:guestFormat,version:1,...source,profile}))<=maxFile,'guest_too_large');
}

export function previewGuest(input:Record<string,unknown>) {
  const notes:string[]=[];
  let source:Source, profile:Profile;
  if (input.file!==undefined) {
    requireFile(input.draft===undefined);
    ({source,profile}=fromFile(binary(input.file),notes));
  } else {
    source={original:original(input.draft),images:{}};
    profile=mapped(source,notes);
  }
  if (input.images!==undefined) Object.assign(source.images,readImages(input.images));
  if (input.appearance!==undefined) Object.assign(source,readAppearance(input.appearance));
  checkSize(source,profile);
  if (!source.images.token) notes.push(source.images.portrait?'地图将使用肖像棋子。':'缺少地图形象，先用姓名棋子。');
  return {source,profile,notes};
}
