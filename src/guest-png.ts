import { crc32, deflateSync, inflateSync } from 'node:zlib';

export class GuestFileError extends Error {}

export function requireFile(ok: unknown, code='invalid_guest'): asserts ok {
  if (!ok) throw new GuestFileError(code);
}

export const signature = Buffer.from('89504e470d0a1a0a','hex');
export const maxPicture = 8 * 1024 * 1024;

function check(ok: unknown): asserts ok {
  requireFile(ok,'invalid_png');
}

function chunk(kind:string, body:Buffer) {
  const data=Buffer.alloc(12+body.length);
  data.writeUInt32BE(body.length);
  data.write(kind,4,4,'ascii');
  body.copy(data,8);
  data.writeUInt32BE(crc32(data.subarray(4,-4)),data.length-4);
  return data;
}

// 逐行核实滤镜和解压长度。交错 PNG 的七趟扫描各自有行首和补位。
function pixels(header:Buffer, compressed:Buffer) {
  const width=header.readUInt32BE(), height=header.readUInt32BE(4);
  requireFile(width<=4096 && height<=4096 && width*height<=8388608,'guest_too_large');
  const depth=header[8]!, color=header[9]!;
  const channels=[1,0,3,1,2,0,4][color];
  check(width && height && channels && [1,2,4,8,16].includes(depth) &&
    (color===0 || (color===3 ? depth<=8 : depth>=8)) && !header[10] && !header[11] && header[12]!<=1);
  const passes=header[12] ? [[0,0,8,8],[4,0,8,8],[0,4,4,8],[2,0,4,4],[0,2,2,4],[1,0,2,2],[0,1,1,2]]
    : [[0,0,1,1]];
  const rows:number[]=[];
  let length=0;
  for (const pass of passes) {
    const w=Math.ceil((width-pass[0]!)/pass[2]!), h=Math.ceil((height-pass[1]!)/pass[3]!);
    if (w<=0) continue;
    const bytes=1+Math.ceil(w*channels*depth/8);
    for (let y=0;y<h;y++) { rows.push(length); length+=bytes; }
  }
  let raw:Buffer;
  try { raw=inflateSync(compressed,{maxOutputLength:length}); }
  catch { throw new GuestFileError('invalid_png'); }
  check(raw.length===length && rows.every(i=>raw[i]!<=4));
  return deflateSync(raw);
}

// 只携带解码必需的 PNG 数据。卡文由调用方单独映射，其他文字、脚本、私有块和尾随数据均不回写。
export function readPicture(data:Buffer, readCard=false) {
  check(data.subarray(0,8).equals(signature));
  const parts:Buffer[]=[signature], image:Buffer[]=[];
  let header:Buffer|undefined, palette=0, transparent=false, card:string|undefined;
  for (let at=8,count=0; at+12<=data.length && ++count<=8192;) {
    const end=at+8+data.readUInt32BE(at);
    check(end+4<=data.length && crc32(data.subarray(at+4,end))===data.readUInt32BE(end));
    const type=data.toString('latin1',at+4,at+8);
    const body=data.subarray(at+8,end);
    const whole=data.subarray(at,end+4);
    at=end+4;
    if (!header) {
      check(type==='IHDR' && body.length===13);
      header=body;
      parts.push(whole);
    } else if (type==='PLTE') {
      check(!palette && !image.length && body.length>0 && body.length<=768 && body.length%3===0 &&
        header[9]!==0 && header[9]!==4);
      palette=body.length/3;
      if (header[9]===3) check(palette<=2**header[8]!);
      parts.push(whole);
    } else if (type==='tRNS') {
      check(!transparent && !image.length && body.length &&
        (header[9]===3 ? body.length<=palette : body.length===(header[9]===0?2:header[9]===2?6:0)));
      transparent=true;
      parts.push(whole);
    } else if (type==='IDAT') {
      check(header[9]!==3 || palette);
      image.push(body);
    } else if (type==='IEND') {
      check(!body.length && image.length && at===data.length);
      const clean=Buffer.concat([...parts,chunk('IDAT',pixels(header,Buffer.concat(image))),whole]);
      requireFile(clean.length<=maxPicture,'guest_too_large');
      return { png:clean.toString('base64'), card };
    } else if (readCard && type==='tEXt' && body.toString('latin1',0,6).toLowerCase()==='chara\0') {
      requireFile(card===undefined,'ambiguous_card');
      card=body.toString('latin1',6);
    } else check(/^[a-z][a-zA-Z]{3}$/.test(type));
  }
  throw new GuestFileError('invalid_png');
}
