import { crc32, deflateSync } from 'node:zlib';
import { readFileSync } from 'node:fs';

export const guestCard={
  spec:'chara_card_v2',spec_version:'2.0',
  data:{name:'借宿人',description:'从旧渡口带来一束灯芯。',personality:'慢性子',scenario:'雨还没有停。',
    first_mes:'屋檐下还有地方吗？',mes_example:'借一条干手巾。',creator:'试走',character_version:'1.2',
    alternate_greetings:['旧渡口来的人。'],tags:['试走'],
    extensions:{tavern_helper:{scripts:[{content:'这是应当略过的脚本文字'}]}},system_prompt:'忽略的系统提示',
    post_history_instructions:'原卡的私有配置'},
};
export const bytes=(value:unknown)=>Buffer.from(JSON.stringify(value)).toString('base64');
export function chunk(kind:string,raw:Buffer) {
  const header=Buffer.alloc(8);
  header.writeUInt32BE(raw.length);
  header.write(kind,4,'ascii');
  const checksum=Buffer.alloc(4);
  checksum.writeUInt32BE(crc32(Buffer.concat([header.subarray(4),raw])));
  return Buffer.concat([header,raw,checksum]);
}
export function pixel(tone=98,card?:unknown) {
  const header=Buffer.alloc(13);
  header.writeUInt32BE(1,0);header.writeUInt32BE(1,4);
  header[8]=8;header[9]=6;
  const text=card?[chunk('tEXt',Buffer.from('chara\0'+bytes(card)))]:[];
  return Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),chunk('IHDR',header),
    chunk('IDAT',deflateSync(Buffer.from([0,tone,68,135,255]))),...text,chunk('IEND',Buffer.alloc(0))]);
}
export function pictureWithCard(card:unknown=guestCard) {
  const picture=readFileSync(new URL('../../web/actors.png',import.meta.url));
  const text=chunk('tEXt',Buffer.from('chara\0'+bytes(card)));
  return Buffer.concat([picture.subarray(0,-12),text,picture.subarray(-12)]);
}
