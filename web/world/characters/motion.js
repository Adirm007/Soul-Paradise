// 同一姿势表同时给手绘稿装配和显示层定位。脚点以靴底下缘计，格外留白不计身高。
export const cell=Object.freeze({w:64,h:64,x:32,y:60,columns:22,rows:16,perFace:88,unit:44});
export const faces=Object.freeze(['front','right','back','left']);
export const clips=Object.freeze({
  idle:{first:0,count:10,duration:4800,loop:true},
  walk:{first:10,count:8,duration:640,loop:true},
  stop:{first:18,count:2,duration:190,loop:false},
  turn:{first:20,count:2,duration:180,loop:false},
  up:{first:22,count:8,duration:780,loop:true},
  down:{first:30,count:8,duration:720,loop:true},
  climb:{first:38,count:8,duration:940,loop:true},
  hold:{first:46,count:4,duration:440,loop:false},
  interact:{first:50,count:4,duration:460,loop:false},
  plant:{first:54,count:6,duration:820,loop:false},
  guard:{first:60,count:4,duration:2400,loop:true},
  melee:{first:64,count:6,duration:520,loop:false},
  cast:{first:70,count:6,duration:710,loop:false},
  hit:{first:76,count:3,duration:300,loop:false},
  fall:{first:79,count:5,duration:750,loop:false},
  mount:{first:84,count:2,duration:280,loop:false},
  dismount:{first:86,count:2,duration:300,loop:false},
});
// 48 个播放时位，呼吸抬肩后才抬下颌、发梢跟动。闭眼只用 1 个时位。
export const idleSlots=[0,0,0,1,1,2,2,2,3,3,3,4,4,4,4,5,5,6,6,6,0,0,0,0,0,0,0,1,1,2,2,3,3,3,4,4,4,5,5,6,6,9,8,7,0,0,0,0];
// 各姿势按像素记胸、头、披风余摆，左右踏幅和抬脚量，持物手和空手的伸距/高度，重心偏移、眼睑。
// R 指人物本人的右手。正面在画面左，背面在画面右。转身不用翻整幅图。
export const poses=[
  // idle
  [0,0,0,-1,1,0,0,1,29,2,29,0,0],
  [-1,0,0,-1,1,0,0,1,29,2,29,0,0],
  [-1,-1,0,-1,1,0,0,2,28,1,29,0,0],
  [-1,-1,1,-1,1,0,0,2,28,1,28,0,0],
  [-1,-1,2,-1,1,0,0,2,28,1,28,0,0],
  [0,-1,2,-1,1,0,0,1,28,1,28,0,0],
  [0,0,1,-1,1,0,0,1,29,2,28,0,0],
  [0,0,0,-1,1,0,0,1,29,2,29,0,1],
  [0,0,0,-1,1,0,0,1,29,2,29,0,2],
  [0,0,1,-1,1,0,0,1,29,2,28,0,1],
  // walk
  [0,0,1,5,-5,0,1,-4,28,7,26,1,0],
  [1,1,2,3,-5,0,3,-2,29,6,27,2,0],
  [0,0,3,0,-1,0,4,1,29,3,29,2,0],
  [-1,-1,3,-3,3,0,2,5,27,-2,29,1,0],
  [0,0,2,-5,5,1,0,7,26,-4,28,1,0],
  [1,1,2,-5,3,3,0,6,27,-2,29,2,0],
  [0,0,3,-1,0,4,0,3,29,1,29,2,0],
  [-1,-1,3,3,-3,2,0,-2,29,5,27,1,0],
  // stop
  [1,0,3,-3,3,2,0,4,28,-2,28,1,0],
  [0,0,2,-2,2,0,0,3,29,0,29,0,0],
  // turn
  [1,0,2,1,2,0,1,4,28,-1,29,1,0],
  [0,0,3,2,0,1,0,5,27,-2,28,1,0],
  // up
  [1,1,1,4,-4,6,0,-2,28,7,24,3,0],
  [0,1,2,4,-3,4,0,-1,27,7,24,3,0],
  [-1,0,2,3,-2,1,0,2,27,4,26,2,0],
  [0,0,3,-1,2,0,3,6,25,0,28,2,0],
  [1,1,2,-4,4,0,6,7,24,-2,28,3,0],
  [0,1,2,-3,4,0,4,7,24,-1,27,3,0],
  [-1,0,2,-2,3,0,1,4,26,2,27,2,0],
  [0,0,3,2,-1,3,0,0,28,6,25,2,0],
  // down
  [1,1,1,5,-3,0,6,-4,26,6,27,-1,0],
  [1,1,2,3,-1,0,4,-3,27,4,28,0,0],
  [0,0,2,1,0,0,3,1,28,1,28,1,0],
  [0,0,1,-2,3,2,0,4,27,-3,27,0,0],
  [1,1,1,-3,5,6,0,6,27,-4,26,-1,0],
  [1,1,2,-1,3,4,0,4,28,-3,27,0,0],
  [0,0,2,0,1,3,0,1,28,1,28,1,0],
  [0,0,1,3,-2,0,2,-3,27,4,27,0,0],
  // climb
  [0,0,0,3,3,7,0,7,16,7,9,2,0],
  [1,0,1,3,3,5,0,6,13,7,11,2,0],
  [0,-1,1,3,2,2,0,7,10,6,14,2,0],
  [-1,-1,2,3,2,0,4,7,8,6,16,2,0],
  [0,0,1,3,3,0,7,7,9,7,16,2,0],
  [1,0,1,3,3,0,5,7,11,6,13,2,0],
  [0,-1,0,2,3,0,2,6,14,7,10,2,0],
  [-1,-1,1,2,3,4,0,6,16,7,8,2,0],
  // hold
  [0,0,0,-1,1,0,0,6,25,1,29,0,0],
  [0,0,1,-1,1,0,0,9,21,0,28,1,0],
  [-1,-1,2,-1,1,0,0,11,17,-1,28,1,0],
  [-1,-1,1,-1,1,0,0,10,15,-1,28,0,0],
  // interact
  [0,0,0,-1,1,0,0,5,26,1,29,0,0],
  [1,0,1,-2,2,0,0,10,23,0,29,2,0],
  [2,2,2,-2,3,0,0,14,25,-3,26,4,0],
  [1,1,2,-2,2,0,0,8,26,-1,28,2,0],
  // plant
  [0,0,1,-2,2,0,0,6,23,3,27,1,0],
  [2,2,1,-3,3,0,0,8,26,5,26,3,0],
  [5,5,2,-3,4,2,0,10,30,7,29,5,0],
  [7,8,3,-4,4,4,0,12,33,7,32,6,0],
  [6,7,2,-4,4,4,0,12,35,5,31,5,0],
  [2,2,1,-2,3,0,0,5,29,1,28,2,0],
  // guard
  [1,0,0,-4,4,0,0,5,25,6,21,1,0],
  [0,-1,0,-4,4,0,0,5,24,6,20,1,0],
  [0,-1,1,-4,4,0,0,5,24,7,20,1,0],
  [1,0,2,-4,4,0,0,5,25,7,21,1,0],
  // melee
  [1,1,1,-4,4,0,0,4,24,5,23,0,0],
  [2,1,2,-5,4,0,0,-5,18,8,23,-2,0],
  [1,1,3,-5,5,0,1,4,12,5,26,2,0],
  [3,3,3,7,-5,0,2,13,22,-4,25,5,0],
  [4,4,3,6,-5,0,0,12,31,-3,26,5,0],
  [1,1,2,3,-3,0,0,7,28,1,26,1,0],
  // cast
  [1,0,0,-3,3,0,0,3,25,4,25,0,0],
  [0,-1,1,-3,3,0,0,6,21,6,22,-1,2],
  [-1,-1,2,-3,3,0,0,7,14,3,23,-1,1],
  [0,0,3,-3,4,0,0,11,16,7,22,1,0],
  [1,1,3,-4,4,0,0,14,22,4,26,3,0],
  [1,0,1,-3,3,0,0,7,24,3,27,1,0],
  // hit
  [0,0,1,-3,3,0,0,3,27,4,25,-1,0],
  [2,2,-2,-5,4,0,1,-6,24,3,21,-4,2],
  [1,2,-1,-4,4,0,0,1,25,3,23,-2,1],
  // fall
  [2,2,-1,-4,3,0,0,3,25,4,23,-2,1],
  [5,6,0,-3,4,0,1,2,29,4,24,-2,2],
  [8,10,1,-5,4,0,2,5,35,3,30,2,2],
  [13,15,2,-6,3,0,0,9,40,8,35,5,2],
  [17,19,2,-8,1,0,0,13,42,10,39,8,2],
  // mount
  [0,0,0,1,-2,2,0,6,16,7,13,2,0],
  [0,0,1,2,1,5,0,7,16,7,10,2,0],
  // dismount
  [1,1,2,4,2,6,0,8,21,9,17,3,0],
  [1,1,2,5,-1,2,0,9,26,6,24,3,0],
];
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
const wrap=(value,n)=>((value%n)+n)%n;
const finite=n=>Number.isFinite(n)?n:0;
export function directionFor(yaw,azimuth,previous) {
  const quarter=(finite(yaw)-finite(azimuth))/(Math.PI/2);
  const old=faces.indexOf(previous);
  if(old>=0 && Math.abs(wrap(quarter-old+2,4)-2)<.56) return previous;
  return faces[wrap(Math.round(quarter),4)];
}
export function phaseFor(id) {
  let seed=2166136261;
  const text=String(id??'');
  for(let i=0;i<text.length;i++) seed=Math.imul(seed^text.charCodeAt(i),16777619);
  return (seed^(seed>>>16))>>>0;
}

export function poseAt(action,options={}) {
  const {id=action,reduced=false,yaw=0,azimuth=0,previous,distance,progress}=options;
  const face=directionFor(yaw,azimuth,previous);
  const onLadder=typeof action==='string' && action.startsWith('climb');
  const name=options.motion??(onLadder?'climb':'idle');
  const motion=Object.hasOwn(clips,name)?name:'idle';
  const clip=clips[motion];
  const seed=phaseFor(id);
  const ms=reduced?0:Math.max(0,finite(options.ms));
  const t=Number.isFinite(progress)?Math.max(0,Math.min(1,progress)):undefined;
  let slot=clip.first;
  if(motion==='idle') {
    if(!reduced) slot=idleSlots[wrap(Math.floor(ms/100)+seed,idleSlots.length)];
  } else if(motion==='climb') {
    const step=Number.isFinite(distance)?distance:onLadder?(action.endsWith('-left')?1:0):ms*2/clip.duration;
    slot+=wrap(Math.floor((reduced?Math.round(step):step)*4),8);
  } else if(reduced) {
    // 降动态仍表达倒地、持物和已确认的放下动作。
    if(['fall','hold','plant'].includes(motion)) slot+=clip.count-1;
    else if(motion!=='guard') slot=0;
  } else if(motion==='guard') {
    slot+=wrap(Math.floor((ms+seed%clip.duration)/(clip.duration/4)),4);
  } else if(clip.loop) {
    // 一个完整步态跨两次交替支撑。绝不靠语义回执数量驱动脚步。
    const cycle=Number.isFinite(distance)?distance/2:t??ms/clip.duration;
    slot+=wrap(Math.floor(cycle*clip.count),clip.count);
  } else {
    slot+=Math.min(clip.count-1,Math.floor((t??ms/clip.duration)*clip.count));
    if((motion==='stop'||motion==='turn') && (t===1 || t===undefined && ms>=clip.duration)) slot=0;
  }
  const lit=options.lit??(motion==='hold' || typeof action==='string' && action.includes('-lit'));
  const flame=reduced?0:[0,1,2,1,0,2,1,1][wrap(Math.floor(ms/125)+(seed>>>8),8)];
  return {motion,face,slot,lit,flame,seed};
}

export function rectAt(face,slot) {
  const index=faces.indexOf(face)*cell.perFace+slot;
  return {index,x:index%cell.columns*cell.w,y:Math.floor(index/cell.columns)*cell.h,w:cell.w,h:cell.h};
}
