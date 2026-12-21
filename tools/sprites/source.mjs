import { anchors } from './anchors.js';
import { poses, clips, faces, idleSlots } from '../../web/world/characters/motion.js';

const pins={};
for (const key of ['adult','child','granny','lamplighter','liftwright']) {
  pins[key]=faces.map(face=>poses.map((_,i)=>anchors(face,i,key)));
}
if (faces.join()!=='front,right,back,left' || poses.length!==88 ||
    Object.values(clips).flatMap(c=>Array.from({length:c.count},(_,i)=>c.first+i)).some((n,i)=>n!==i)) {
  throw Error('动作表与 22×16 图集不匹配');
}
process.stdout.write(JSON.stringify({faces,poses,clips,idleSlots,pins}));
