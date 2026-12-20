import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToHex } from '@noble/hashes/utils.js';

const encoder=new TextEncoder();
export function createHash(kind) {
  if (kind!=='sha256') throw Error('unsupported_hash');
  const hash=sha256.create();
  return {
    update(input) {
      hash.update(typeof input==='string'?encoder.encode(input):input);
      return this;
    },
    digest(format) {
      if (format!=='hex') throw Error('unsupported_hash_format');
      return bytesToHex(hash.digest());
    },
  };
}

export function randomUUID() {
  if (crypto.randomUUID) return crypto.randomUUID();
  const bytes=crypto.getRandomValues(new Uint8Array(16));
  bytes[6]=(bytes[6]&15)|64;
  bytes[8]=(bytes[8]&63)|128;
  const id=bytesToHex(bytes);
  return [id.slice(0,8),id.slice(8,12),id.slice(12,16),id.slice(16,20),id.slice(20)].join('-');
}

// Journal 需要验证状态能无损往返 JSON。区分 -0、数组空位和缺失的对象成员。
export function isDeepStrictEqual(a,b) {
  if (Object.is(a,b)) return true;
  if (!a||!b||typeof a!=='object'||typeof b!=='object'||Object.getPrototypeOf(a)!==Object.getPrototypeOf(b)) return false;
  if (Array.isArray(a)&&a.length!==b.length) return false;
  const keys=Object.keys(a);
  return keys.length===Object.keys(b).length && keys.every(key=>Object.hasOwn(b,key)&&isDeepStrictEqual(a[key],b[key]));
}
