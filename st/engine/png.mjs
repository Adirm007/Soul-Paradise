import { zlibSync, unzlibSync } from 'fflate';
import { Buffer } from 'buffer/';

const crcTable=Uint32Array.from({length:256},(_,value)=>{
  for (let i=0;i<8;i++) value=(value>>>1)^((value&1)?0xedb88320:0);
  return value;
});
export function crc32(bytes) {
  let value=-1;
  for (const byte of bytes) value=(value>>>8)^crcTable[(value^byte)&255];
  return (value^-1)>>>0;
}
export const deflateSync=bytes=>Buffer.from(zlibSync(bytes));

// 来客 PNG 的行长已经由 guest-png.ts 验过。多留一字节用于识别解压超限。
export function inflateSync(bytes,{maxOutputLength}) {
  const data=unzlibSync(bytes,{out:new Uint8Array(maxOutputLength+1)});
  if (data.length>maxOutputLength) throw Error('invalid_png');
  let a=1,b=0;
  for (const value of data) {
    a=(a+value)%65521;
    b=(b+a)%65521;
  }
  if (bytes.readUInt32BE(bytes.length-4)!==b*65536+a) throw Error('invalid_png');
  return data;
}
