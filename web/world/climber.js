import { sampleActor } from './atlas.js';

// 横档序号由已验踏段提供，停在梯腰时不使用时间换手。灯扣在本人腰带上。
export function climber(back,left,lit,options={}) {
  const {action='player',yaw=back?Math.PI:0,distance=left?1:0}=options;
  return sampleActor(action,{...options,yaw,distance,lit,motion:'climb'}).cel;
}
