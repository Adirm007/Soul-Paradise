import * as T from './three.module.js';
import { group } from './materials.js';
import { arrival, drawing, facing, frameAt, inkAt, pace } from './atlas.js';
import * as artwork from './atlas.js';

// 所有角色只画一张随相机朝向的二维画稿。相同帧的实例复用材质，镜像共享纹理源。
const sources=new Map(), materials=new Map();
function paper(frame,flip,tone) {
  const source=frame.sheet+'/'+frame.slot;
  const key=[source,flip,tone].join('/');
  if (!materials.has(key)) {
    if (!sources.has(source)) {
      const map=new T.CanvasTexture(drawing(frame));
      map.colorSpace=T.SRGBColorSpace;
      if(frame.pixel) {
        map.magFilter=map.minFilter=T.NearestFilter;
        map.generateMipmaps=false;
      }
      sources.set(source,{map,sheet:frame.sheet});
    }
    const map=sources.get(source).map.clone();
    if (flip) { map.offset.x=1; map.repeat.x=-1; }
    const shadow=tone==='shadow';
    const material=new T.SpriteMaterial({
      map,alphaTest:32/255,transparent:true,toneMapped:false,
      depthWrite:!shadow,opacity:shadow?.52:1,
    });
    if (tone==='night') material.color.setScalar(.48);
    if (shadow) material.color.set(0x496493);
    material.userData.sheet=frame.sheet;
    materials.set(key,material);
  }
  return materials.get(key);
}
// 离开使用该图集的场景后释放显存。切镜头和原地换帧只切材质，不再上传相同画稿。
export function releaseFigures(keep=[]) {
  for (const [key,mat] of materials) if (!keep.includes(mat.userData.sheet)) {
    mat.map.dispose();
    mat.dispose();
    materials.delete(key);
  }
  for (const [source,{map,sheet}] of sources) if (!keep.includes(sheet)) {
    map.dispose();
    sources.delete(source);
  }
}
const axis=new T.Vector3();
// Three 的 Sprite 默认会命中整个矩形。射线只接收有墨的像素。
function hit(raycaster,hits) {
  const proposed=[];
  T.Sprite.prototype.raycast.call(this,raycaster,proposed);
  for (const contact of proposed) {
    const {x,y}=contact.uv;
    if (!inkAt(this.userData.cel,x,1-y,this.userData.flip)) continue;
    // 立体地图的正交相机仍按画稿像素命中。排序深度与着色器中竖直的画面一致。
    if(this.userData.upright && raycaster.camera?.isOrthographicCamera) {
      const m=raycaster.camera.matrixWorld.elements;
      contact.distance-=(y-this.center.y)*this.scale.y*m[9]/Math.max(.1,m[5]);
      raycaster.ray.at(contact.distance,contact.point);
    }
    hits.push(contact);
  }
}
export function figure(parent,action,name,options={}) {
  const {step=0,tone='day',lift=.035,still}=options;
  const actor=group(parent);
  const body=group(actor,0,lift,0);
  const sprite=new T.Sprite(paper(still??frameAt(action,step),false,tone));
  sprite.name=name;
  sprite.userData.actor=true;
  sprite.raycast=tone==='shadow'?()=>{}:hit;
  body.add(sprite);
  const data=actor.userData;
  const walking=action==='down' || action==='up';
  let direction={back:false,right:true};
  const sampleActor=Reflect.get(artwork,'sampleActor');
  let yaw=0,azimuth=0,latest={ms:step*100},previous;
  function apply(cel,flip) {
    if (sprite.userData.cel===cel && sprite.userData.flip===flip) return;
    sprite.material=paper(cel,flip,tone);
    sprite.center.set(flip?1-cel.foot:cel.foot,1-cel.base);
    sprite.scale.set(cel.height*cel.w/cel.h,cel.height,1);
    Object.assign(sprite.userData,{cel,flip});
  }
  // 由当前视图唯一的时钟驱动。这里不注册自己的动画循环，也不移动世界根节点。
  function sample(time={}) {
    if(!sampleActor) return;
    latest=time;
    const result=sampleActor(action,{id:options.id??action,yaw,azimuth,previous,...time,still});
    previous=result.face;
    data.frame=result.cel.pose??0;
    data.face=result.face;
    data.motionName=result.motion;
    apply(result.cel,result.flip);
    return result;
  }
  function pose(n) {
    if(sampleActor) return sample({ms:n*100,
      distance:typeof action==='string'&&action.startsWith('climb')?n+Number(action.endsWith('-left')):undefined});
    const frame=walking?Math.min(n,pace.steps):n;
    data.frame=frame;
    const cel=still??frameAt(action,frame,direction.back);
    if (walking) body.position.z=arrival(frame);
    if (action==='ray') body.position.y=lift+.069*Math.sin(frame*Math.PI/10);
    apply(cel,!still && cel.right!==direction.right);
  }
  function orient(az) {
    actor.getWorldDirection(axis);
    yaw=Math.atan2(axis.x,axis.z);azimuth=az;
    if(sampleActor) return sample({...latest,yaw,azimuth});
    direction=facing(yaw,az);
    pose(data.frame);
  }
  Object.assign(data,{leg:action,body,sprite,pose,orient,sample});
  pose(step);
  if (!sampleActor && (walking || ['ray','wash','arch'].includes(action))) {
    let start;
    const motion=seconds=>{
      start??=seconds-data.frame/pace.fps;
      const n=Math.floor((seconds-start)*pace.fps+1e-6);
      if(n>data.frame) pose(n);
      return !walking || data.frame<pace.steps;
    };
    motion.freeze=()=>{
      start=undefined;
      pose(walking?pace.steps:0);
    };
    data.motion=motion;
  }
  return actor;
}
