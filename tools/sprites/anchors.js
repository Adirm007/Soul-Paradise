// 离线烘焙与运行时共用。替换 motion.js 的 anchors 函数时保留原 poses 表，省去此 import。
import { poses } from '../../web/world/characters/motion.js';

export function anchors(face,i,art) {
  const [, , , , , , ,rx,ry,lx,ly,lean] = poses[i];
  const side = face==='right'?1:face==='left'?-1:0;
  const hand = face==='back'?1:-1;
  const rung = (i>=38 && i<=45) || i>=84;
  const short = art==='child'?9:art==='granny'?4:art==='liftwright'?6:0;
  const scale = (44-short)/44;
  const wrist = (reach,height,right) => {
    const sign = right?hand:-hand;
    // 侧面持物手前送，另一手随步态后摆。正背视投影收短，保证不挡住眼睛。
    const lamp = art==='lamplighter' && right && i<38;
    const held = right && i>=46 && i<=49;
    const rest = i<10;
    const extent = rung?10:held?13:lamp?12:i>=54 && i<=59?right?10:5:
      i>=60 && i<=75?6+Math.abs(reach)*.62:8+Math.abs(reach)*.36;
    const forward = lamp?10+reach*.65:held?reach*.88+3:
      rest?(right?4+reach:-4+reach):reach*1.22+(rung?2:right?1:-1);
    const x = side ? side*forward : sign*extent;
    const y = 44+(height-29)*1.16-(lamp?2:0);
    return [32+Math.round(x*scale), Math.min(57,60+Math.round((y-60)*scale))];
  };
  return {dx:Math.round(side*lean*scale),short,scale,side,hand,rung,
    grip:wrist(rx,ry,true),off:wrist(lx,ly,false)};
}
