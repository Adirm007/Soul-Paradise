import * as T from '../three.module.js';
import {inRing,onSurface} from '../scene-assets/layout.js';

// HD-2D 透视微缩镜头（3.2 节）。halfH 为瞄点处可见半高（米），距离 d = halfH / tan(FOV/2)。
const deg=Math.PI/180;
const streetHalfHeight=5.4;
export const lensModes={
  street:{fov:23.1,elevation:20*deg,lensDrop:deg,near:2,far:320},
  room:{fov:23.1,elevation:34*deg,lensDrop:.08,near:2,far:200},
  battle:{fov:25,elevation:.58,lensDrop:0,near:2,far:260},
  wide:{fov:30,elevation:.95,lensDrop:0,near:4,far:700}
};
const smooth=t=>t*t*(3-2*t);

export function hd2dCamera() {
  const camera=new T.PerspectiveCamera(23.1,1,2,320);
  camera.layers.enable(2);
  camera.layers.enable(3);
  camera.userData.hd2d={mode:null,from:null,at:0,now:null};
  return camera;
}

/**
 * 摆放镜头。返回 {distance,elevation,fov}。
 * @param {T.PerspectiveCamera} camera
 * @param {{mode:'street'|'room'|'battle'|'wide',angle:number,lens:number,aim:T.Vector3,halfH:number,w:number,h:number,ms?:number,reduced?:boolean,bounds?:number}} o
 */
export function frameCamera(camera,{mode='street',angle=0,lens=0,aim,pitch=0,halfH=streetHalfHeight,w=1,h=1,ms=0,reduced=false}) {
  const spec=lensModes[mode]??lensModes.street;
  const goal={fov:spec.fov,elevation:spec.elevation+pitch-spec.lensDrop*lens,halfH};
  const state=camera.userData.hd2d??(camera.userData.hd2d={});
  if(state.mode!==mode) {
    // 切换模式时 0.45 s smoothstep 过渡；首帧或减少动态时直切。
    state.from=state.now && !reduced?{...state.now}:null;
    state.at=ms;state.mode=mode;
  }
  let now=goal;
  state.blend=1;
  if(state.from) {
    const t=Math.min(1,Math.max(0,(ms-state.at)/450));
    if(t>=1) state.from=null;
    else {
      const s=smooth(t),f=state.from;
      state.blend=s;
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

export const streetHeight=(w,h,lens)=>streetHalfHeight*(1-.4*lens)*T.MathUtils.clamp(.96*h/w,1,1.6);
export const streetAim=lens=>2.3-.85*lens;

// 以胸口为焦点，清晰带覆盖到画高 86% 处的路面。低机位下人物已在下半幅，
// 用胸口的实际投影扣掉这段偏移。专用前景仍由独立的遮罩虚化。
export function streetFocus(camera,foot) {
  const {halfH,elevation}=camera.userData.hd2d.now;
  const flat=Math.cos(elevation),m=camera.matrixWorldInverse.elements;
  const v=foot.x*m[1]+(foot.y+.9)*m[5]+foot.z*m[9]+m[13];
  const edge=.72*Math.tan(camera.fov*deg*.5),slope=Math.tan(elevation)+edge;
  const depth=-(foot.x*m[2]+(foot.y+.9)*m[6]+foot.z*m[10]+m[14]);
  return T.MathUtils.clamp((edge*depth+v-.9/flat)/slope,2.4,halfH*1.15);
}

// 常规镜头在当前层取一段可读的活动空间。墙外街景、挑空的屋脊与别层楼板
// 不增加拍摄距离。只有主动俯瞰时才需要同时看全四边。
function fitRoom(plan,slabs,angle,aspect,roof) {
  const sn=Math.sin(angle),cs=Math.cos(angle);
  let left=Infinity,right=-Infinity,back=Infinity,front=-Infinity;
  for(const slab of slabs) for(const {x,z} of slab.outline) {
    const r=x*cs-z*sn,f=x*sn+z*cs;
    left=Math.min(left,r);right=Math.max(right,r);
    back=Math.min(back,f);front=Math.max(front,f);
  }
  const base=slabs[0].y,width=right-left,depth=front-back;
  const height=T.MathUtils.clamp(roof-base,2.6,4.6);
  // 窄深的房间多看一段地面，挑高厅的视轴稍向上。取景中点略偏本层的工作面。
  const pitch=T.MathUtils.clamp(.008*(depth-width)-.028*(height-3.4),-.055,.06);
  const elevation=lensModes.room.elevation+pitch;
  const span=depth*Math.sin(elevation)+height*Math.cos(elevation);
  const focus=plan.camera?.focus;
  let r=(left+right)/2,f=(front+back)/2;
  if(focus&&Math.abs(focus.y-base-1)<.6) {
    r+=T.MathUtils.clamp(focus.x*cs-focus.z*sn-r,-2,2)*.38;
    f+=T.MathUtils.clamp(focus.x*sn+focus.z*cs-f,-2,2)*.38;
  }
  // 角色有效画高约 1 m（图集 44 px/m，扣除透明边）。焦点处最多容纳 9.5 m，
  // 竖屏裁两翼，长厅裁远墙，近门和远门都不靠拉远镜头容纳。
  const halfH=T.MathUtils.clamp(.5*(.62*span+.38*width/aspect),3.85,4.75);
  return {r,f,y:base+height*.42,halfH,pitch};
}

export function roomShot(plan,room,{w,h,lens=0,angle=0,floor,slabs,roof},foot,state={}) {
  const aspect=Math.max(1,w)/Math.max(1,h);
  floor??=plan.slabs.reduce((a,b)=>Math.abs(a.y-foot.y)<=Math.abs(b.y-foot.y)?a:b).floor;
  slabs??=plan.slabs.filter(s=>s.floor===floor);
  if(!slabs.length) slabs=plan.slabs;
  roof??=slabs[0].y+(plan.ceiling??3.4);
  const key=[room.id,plan.fingerprint,floor,angle,aspect,roof].join('/');
  if(state.fitKey!==key) {
    state.fit=fitRoom(plan,slabs,angle,aspect,roof);
    state.fitKey=key;
  }
  const view=state.fit,halfH=view.halfH*(1-.32*lens);
  const sn=Math.sin(angle),cs=Math.cos(angle);
  const base=lensModes.room.elevation-lensModes.room.lensDrop*lens;
  let pitch=view.pitch*(1-lens);
  // 下沉区的池沿属于常显地面。沿相机方向寻找含梯口切孔的实际板边，
  // 只在其会遮到小腿以上时抬镜，跨出台阶后由 roomFraming 平滑落回。
  if(slabs.some(s=>s.kind==='pit')) {
    const probe={x:0,z:0};
    for(const slab of plan.slabs) {
      const rise=slab.y-foot.y-.15;
      if(rise<=0||slab.kind!=='floor'&&slab.kind!=='pit') continue;
      const onBoard=d=>{
        probe.x=foot.x+sn*d;probe.z=foot.z+cs*d;
        return onSurface(slab,probe);
      };
      const limit=rise/Math.tan(base+pitch);
      for(let d=.25;d<limit+.15;d+=.15) {
        if(!onBoard(d)) continue;
        let a=d-.15,b=d;
        for(let i=0;i<6;i++) {
          const mid=(a+b)/2;
          if(onBoard(mid)) b=mid;else a=mid;
        }
        pitch=Math.max(pitch,Math.min(.99,Math.atan2(rise,b))-base);
        break;
      }
    }
  }
  const e=base+pitch;
  const flat=Math.cos(e),up=Math.sin(e);
  // 以胸口为锚，只沿相机的右轴、上轴借景。两轴都垂直于视线，
  // 走到远墙、下沉室或转到门后都不会改变人物视深。近镜逐渐收回借景量。
  const r=foot.x*cs-foot.z*sn-view.r,f=foot.x*sn+foot.z*cs-view.f;
  const u=(foot.y+.9-view.y)*flat-f*up;
  const margin=Math.max(0,Math.min(.3*halfH*aspect,.7*halfH*aspect-.48));
  const right=T.MathUtils.clamp(r*.56,-margin,margin)*(1-lens);
  const lift=T.MathUtils.clamp(u*.66-.12,-.48*halfH,.24*halfH)*(1-lens);
  return {x:foot.x-right*cs+lift*up*sn,y:foot.y+.9-lift*flat,
    z:foot.z+right*sn+lift*up*cs,halfH,pitch};
}

// 俯瞰范围以本区真实轮廓及屋脊拟合。透视近端收窄，按各顶点相对瞄点的视深补偿。
export function wideShot(ground,{angle,w,h}) {
  const points=[],bounds=new T.Box3();
  const add=(p,y)=>{const q=new T.Vector3(p.x,y,p.z);points.push(q);bounds.expandByPoint(q);};
  for(const slab of ground.slabs) for(const p of slab.outline) add(p,ground.heightAt(slab,p));
  for(const lot of ground.layout.lots) for(const p of lot.footprint) {
    add(p,lot.base.y);
    add(p,lot.base.y+Math.max(1,lot.stories)*3.35+3);
  }
  const center=bounds.getCenter(new T.Vector3()),{fov,elevation:e}=lensModes.wide;
  const sn=Math.sin(angle),cs=Math.cos(angle),pitch=Math.sin(e),flat=Math.cos(e),tan=Math.tan(fov*deg*.5);
  let halfH=4;
  for(const p of points) {
    p.sub(center);
    const forward=p.x*sn+p.z*cs,right=p.x*cs-p.z*sn;
    const up=p.y*flat-forward*pitch,depth=forward*flat+p.y*pitch;
    halfH=Math.max(halfH,Math.max(Math.abs(right)*h/w,Math.abs(up))+depth*tan);
  }
  return {center,halfH:halfH*1.1};
}

// 相机一侧的实地不可剖。沿脚点到镜头的水平投影，求刚好越过坡肩、
// 台沿和上行长阶所需的俯角。可退场的桥板不算实地，保留桥下街道的平视。
const decks=new Set(['bridge_deck','catwalk','boardwalk','tree_deck','roof_walk','mezzanine']);
// 水面、烟雾等仍会推动静止机位重绘。每个地床只留最后一次采样，卸区时随地床释放。
const groundViews=new WeakMap();
function groundPitch(ground,groundAt,foot,dx,dz,distance,aimHeight,reach,elevation,rim,rimHeight,cutSpans,support) {
  const key=groundAt??ground;
  const last=groundViews.get(key);
  if(last&&last.x===foot.x&&last.y===foot.y&&last.z===foot.z&&last.dx===dx&&last.dz===dz&&
    last.distance===distance&&last.aimHeight===aimHeight&&last.reach===reach&&last.elevation===elevation)
    return last.pitch;
  const probe={x:0,y:foot.y,z:0},limit=distance*Math.cos(elevation)-reach;
  function surface(d) {
    probe.x=foot.x+dx*d;probe.z=foot.z+dz*d;
    if(!groundAt) {
      const s=ground.ahead(probe);
      return s&&!decks.has(s.kind)&&s.kind!=='bridge'?s.y:-Infinity;
    }
    let y=groundAt(probe);
    // 深坑的拦水闸、岸顶包边不在可走层内。沿坑外轮廓取最低出口标高，
    // 留出压顶和泛水，内部的龙骨孔不算坑沿。
    if(rim&&!inRing(probe,rim)) y=Math.max(y,rimHeight+.36);
    for(const s of ground.slabs) {
      if(probe.x<s.x0||probe.x>s.x1||probe.z<s.z0||probe.z>s.z1||decks.has(s.kind)) continue;
      if(onSurface(s,probe)) y=Math.max(y,ground.heightAt(s,probe));
    }
    for(const t of ground.treads) {
      if(Math.max(t.a.y,t.b.y)<=y) continue;
      // 部分多层折返梯和吊桥一样会整组退场。只把正在承重的那一跨当作实地。
      if(t.surface!==support&&(t.kind==='bridge'||cutSpans?.has(t.surface))) continue;
      const x=probe.x-t.a.x,z=probe.z-t.a.z,along=x*t.ux+z*t.uz;
      if(along<0||along>t.length||Math.abs(x*t.uz-z*t.ux)>t.width*.5) continue;
      y=Math.max(y,t.ramp?T.MathUtils.lerp(t.a.y,t.b.y,along/t.length):t.b.y);
    }
    return y;
  }
  // 只在地形切过脚踝到相机的射线时抬升。突变处回查最近的板边，避免
  // 粗采样跨过一级台阶，或把脚下的轻微高差当成遮挡。
  const ankle=foot.y+.12,aim=aimHeight-.12;
  let pitch=elevation,prev=0;
  const gradeAt=e=>(distance*Math.sin(e)+aim)/(distance*Math.cos(e)-reach);
  let grade=gradeAt(pitch);
  for(let d=.35;d<limit;prev=d,d+=d<9?.32:.68) {
    const rise=surface(d)-ankle;
    if(rise<=Math.max(.16,prev*grade)) continue;
    let a=prev,b=d;
    for(let i=0;i<4;i++) {
      const mid=(a+b)/2;
      if(surface(mid)-ankle>=rise-.025) b=mid;else a=mid;
    }
    if(rise<=b*grade) continue;
    const slope=rise/b;
    const need=Math.atan(slope)-Math.asin(Math.min(1,(aim+reach*slope)/distance/Math.hypot(1,slope)));
    pitch=Math.max(pitch,Math.min(need,Math.acos((d+reach)/distance),1.03));
    if(d>=distance*Math.cos(pitch)-reach) break;
    grade=gradeAt(pitch);
  }
  groundViews.set(key,{x:foot.x,y:foot.y,z:foot.z,dx,dz,distance,aimHeight,reach,elevation,pitch});
  return pitch;
}

// 探测前方同层踏面。桥下的路只影响远眺角度，不改变脚下标高。
export function streetShot(state,ground,foot,{w,h,angle,lens,ms,reduced},groundAt,cutSpans) {
  const dx=-Math.sin(angle),dz=-Math.cos(angle),here=ground?.walk?.(foot);
  const ahead=here&&ground.ahead({...foot,x:foot.x+dx*6,z:foot.z+dz*6},here.layer);
  const delta=ahead?ahead.y-foot.y:0;
  const deck=here?.elevated||here?.kind==='bridge'||decks.has(here?.kind);
  // 四周都比坑底高一层半以上时，平视会把岸沿和坑外水面推到人物前。
  // 以最低出口为准。浅坑、同层有出口的院落和一般街道仍按前方踏面取景。
  let depth=Infinity;
  if(here?.kind==='pit') for(const {from,to} of ground.layout?.connections??[]) {
    if(from.surface===here.surface) depth=Math.min(depth,to.at.y-here.y);
    if(to.surface===here.surface) depth=Math.min(depth,from.at.y-here.y);
  }
  const pit=Number.isFinite(depth)?smooth(T.MathUtils.clamp((depth-4.5)/1.5,0,1)):0;
  // 深坑收短镜距，桥面多留两侧。高台少量仰望，下坡前探，缺少踏面时保持平视。
  // 这几档都不预加俯角，是否抬镜由镜头一侧实际地形决定。
  const goal=pit?[0,-.3*pit,0,1-.13*pit]:deck?[0,0,0,1.06]:delta>=1.2?[-deg,.14,0,1]:delta<=-1.2?[0,0,.65,1]:[0,0,0,1];
  if(goal.some((value,i)=>value!==state.goal?.[i])) Object.assign(state,{goal,from:state.now??goal,at:ms});
  const blend=reduced?1:smooth(T.MathUtils.clamp((ms-state.at)/600,0,1));
  const [pitch,up,reach,zoom]=state.now=goal.map((value,i)=>T.MathUtils.lerp(state.from[i],value,blend));
  const halfH=streetHeight(w,h,lens)*zoom,height=streetAim(lens)+up*(1-lens);
  const lead=reach*(1-lens);
  let lift=0;
  if(ground?.layout?groundAt:ground?.ahead) {
    const spec=lensModes.street,e=spec.elevation+pitch-spec.lensDrop*lens;
    const distance=halfH/Math.tan(spec.fov*deg*.5);
    const rim=pit?ground.slabs.find(s=>s.id===here.surface)?.outline:null;
    const required=groundPitch(ground,groundAt,foot,-dx,-dz,distance,height,lead,e,rim,foot.y+depth,cutSpans,here?.surface)-e;
    // 进坡及时避让，离开时平顺落回街景。静帧和切区直接对齐。
    const elapsed=Math.max(0,ms-(state.lastMs??ms));
    const district=ground.layout?.id??ground;
    if(!reduced&&state.district===district&&state.lift>required+.001)
      lift=required+(state.lift-required)*Math.exp(-elapsed/135);
    else lift=required;
    state.district=district;state.lastMs=ms;state.lift=lift;
    state.settling=lift>required+.001;
  } else state.settling=false;
  return {x:foot.x+dx*lead,y:foot.y+height,z:foot.z+dz*lead,pitch:pitch+lift,halfH};
}
