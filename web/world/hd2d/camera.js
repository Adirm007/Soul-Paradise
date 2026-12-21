import * as T from '../three.module.js';

// HD-2D 透视微缩镜头（3.2 节）。halfH 为瞄点处可见半高（米），距离 d = halfH / tan(FOV/2)。
const deg=Math.PI/180;
export const lensModes={
  street:{fov:27,elevation:.54,lensDrop:.087,near:1,far:260},
  room:{fov:27,elevation:.70,lensDrop:.10,near:1,far:160},
  battle:{fov:27,elevation:.63,lensDrop:0,near:1,far:220},
  wide:{fov:32,elevation:1.01,lensDrop:0,near:2,far:600}
};
const smooth=t=>t*t*(3-2*t);

export function hd2dCamera() {
  const camera=new T.PerspectiveCamera(27,1,1,260);
  camera.userData.hd2d={mode:null,from:null,at:0,now:null};
  return camera;
}

/**
 * 摆放镜头。返回 {distance,elevation,fov}。
 * @param {T.PerspectiveCamera} camera
 * @param {{mode:'street'|'room'|'battle'|'wide',angle:number,lens:number,aim:T.Vector3,halfH:number,w:number,h:number,ms?:number,reduced?:boolean,bounds?:number}} o
 */
export function frameCamera(camera,{mode='street',angle=0,lens=0,aim,halfH=7.5,w=1,h=1,ms=0,reduced=false}) {
  const spec=lensModes[mode]??lensModes.street;
  const goal={fov:spec.fov,elevation:spec.elevation-spec.lensDrop*lens,halfH};
  const state=camera.userData.hd2d??(camera.userData.hd2d={});
  if(state.mode!==mode) {
    // 切换模式时 0.35 s smoothstep 过渡；首帧或减少动态时直切。
    state.from=state.now && !reduced?{...state.now}:null;
    state.at=ms;state.mode=mode;
  }
  let now=goal;
  if(state.from) {
    const t=Math.min(1,Math.max(0,(ms-state.at)/350));
    if(t>=1) state.from=null;
    else {
      const s=smooth(t),f=state.from;
      now={fov:f.fov+(goal.fov-f.fov)*s,elevation:f.elevation+(goal.elevation-f.elevation)*s,halfH:f.halfH+(goal.halfH-f.halfH)*s};
    }
  }
  state.now=now;
  const distance=now.halfH/Math.tan(now.fov*deg/2);
  camera.fov=now.fov;
  camera.aspect=w/Math.max(1,h);
  camera.near=spec.near;
  camera.far=Math.max(spec.far,distance*3);
  camera.updateProjectionMatrix();
  const e=now.elevation;
  camera.position.set(Math.sin(angle)*Math.cos(e),Math.sin(e),Math.cos(angle)*Math.cos(e)).multiplyScalar(distance).add(aim);
  camera.up.set(0,1,0);
  camera.lookAt(aim);
  camera.updateMatrixWorld();
  return {distance,elevation:e,fov:now.fov};
}

/** 视锥半角正切，供后期通道由线性视深重建视空间坐标。 */
export function tanHalf(camera,out=new T.Vector2()) {
  const ty=Math.tan(camera.fov*deg/2);
  return out.set(ty*camera.aspect,ty);
}
