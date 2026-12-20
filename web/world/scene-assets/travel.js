import * as T from '../three.module.js';
import {fromPieces} from './library.js';

// 首级踢面、转身台和固定梯的承重墙由 passage.ts 定位。反向走时只颠倒步序。
function run(art,section) {
  const p=art.profile('00');
  const body=art.WAY_05_1({variant:Number(section==='second'||section==='flight-high')});
  for(const sign of [-1,1]) {
    const rail=art.WAY_06_1();
    rail.position.x=sign*p.rail;
    body.add(rail);
  }
  return body;
}

function fitted(art,mount,structure,rise) {
  const {piece,section}=mount;
  const surfaces=structure.surfaces.filter(p=>p.section===section);
  const profile=art.profile('00');
  // 按工厂实际挂点转世界坐标。转向和反走时都要命中同一组脚点，不能只比较步数。
  function contact([x,y,z]) {
    const f=mount.forward;
    const a=mount.x-f.z*x-f.x*z,b=mount.z+f.x*x-f.z*z;
    if (!structure.steps.some(({p})=>Math.hypot(p.x-a,p.z-b,(p.y-mount.y)*rise-y)<.0001))
      throw new Error('工件脚点与通路不合 '+section);
  }
  // 改版工件的级高、档距、进深或宽度不合时，保留由同一组实体面绘制的通用件。
  if (piece==='run') {
    if (profile.count-1!==surfaces.length || Math.abs(profile.rise-.18)>1e-6 ||
        profile.going!==.28 || profile.clear!==1.1) throw new Error('梯段规格与落脚线不合');
    const node=run(art,section);
    node.userData.treads.forEach(contact);
    return node;
  }
  if (piece==='turn') {
    const body=art.WAY_05_2();
    contact(body.userData.anchors.turn);
    body.add(art.WAY_06_2());
    return body;
  }
  if (piece==='ladder') {
    const p=art.ladderProfile;
    if(p.pitch!==.30 || p.count!==surfaces.length || p.offset!==.20 || p.height!==3.6)
      throw new Error('爬梯规格与楼面不合');
    const node=art.ladder();
    contact(node.userData.anchors.bottom);
    for(const step of node.children.filter(c=>c.name.startsWith('rung-'))) {
      const [a,b]=['shoe--1','shoe-1'].map(name=>step.userData.anchors[name]);
      contact([(a[0]+b[0])/2,step.position.y+a[1],a[2]]);
    }
    return node;
  }
  const node=art.hatch();
  const opening=node.getObjectByName('WAY_14_1').userData.opening;
  const sill=node.getObjectByName('WAY_14_4');
  contact(sill.userData.anchors.first);
  if (opening.x[0]!==-.45||opening.x[1]!==.45||opening.z[0]!==.079||opening.z[1]!==.939)
    throw new Error('洞框与楼板不合');
  return node;
}

// 原装配点保持不动。只分开可能遮脚的实体，避免前栏一挡，脚下整跑踏石也跟着淡掉。
function split(node,part,prefix) {
  const branches=[node];
  for (const child of [...node.children]) {
    const id=child.userData.node;
    const separate=id==='WAY_06_1'?('rail-'+Math.sign(child.position.x)):
      id==='WAY_06_2'?'rail':child.name==='vault'?'vault':
      id==='WAY_14_2'?'grip':id==='WAY_14_3'?'guard':id==='WAY_13_1'?'sides':null;
    if (!separate) continue;
    const layer=part(prefix+'-'+separate);
    layer.position.copy(node.position);
    layer.quaternion.copy(node.quaternion);
    layer.add(child);
    branches.push(child);
  }
  return branches;
}

export function passageParts(link,frame,section,rise) {
  const replaced=new Set();
  const {structure,path}=link;
  if (!structure) {
    const packed=[];
    const hall=frame.make('WAY-07','passage/'+link.side+'/hall',(art,kit)=>{
      const span=art.spanFromPath(kit,path,{slim:frame.detail.far});
      try {
        for(const child of [...span.children]) {
          const inputs=new Set();
          child.traverseVisible(o=>{
            const id=/^(WAY_0[78]_\d+)(?:$|\/)/.exec(o.name);
            if(id) inputs.add(id[1]);
          });
          const body=fromPieces(art.packStatic(kit,child),inputs);
          packed.push(body);
          body.name=child.name;
          child.removeFromParent();
          span.add(body);
        }
        return span;
      } catch(error) {
        for(const p of packed) art.releasePack(kit,p);
        throw error;
      }
    },{also:['WAY-08'],free:(_,art,kit)=>{for(const p of packed) art.releasePack(kit,p);}});
    if (hall) {
      // 栏杆可以单独退隐，桥板始终保留。
      const spans=[];
      for (const child of [...hall.children]) {
        const anchor=new T.Group();
        anchor.position.copy(hall.position);
        anchor.quaternion.copy(hall.quaternion);
        anchor.add(child);
        section('hall-'+child.name).add(anchor);
        spans.push(anchor);
      }
      frame.bind(hall,spans);
      replaced.add('hall');
    }
    return replaced;
  }
  for (const mount of structure.mounts) {
    const {piece,forward,x,y,z}=mount;
    const walking=piece==='run'||piece==='turn';
    const node=frame.make(walking?'WAY-05':piece==='exit'?'WAY-14':'WAY-13',
      'passage/'+link.side+'/'+mount.section,art=>fitted(art,mount,structure,rise),{also:walking?['WAY-06']:[]});
    if (!node) continue;
    node.position.set(x,y*rise,z);
    node.rotation.y=Math.atan2(-forward.x,-forward.z);
    // 独立让视后的扶手仍属本挂点，取证要读实际移出的分支。
    frame.bind(node,split(node,section,mount.section));
    section(mount.section).add(node);
    replaced.add(mount.section);
  }
  return replaced;
}
