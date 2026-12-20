import * as T from './three.module.js';
import { group, box, orb, cylinder, rock, torus, ring, lathe, glow, shade, painted } from './materials.js';
import { iron, oak, brass, gilt } from './models.js';
import { hoofprints, trailOrigin } from './field.js';

import { figure } from './figures.js';
import { deerAction } from './atlas.js';

const moon='#a2f3db', amber='#ffcd77';
const up = new T.Vector3(0,1,0);
function taper(root, color, from, to, start, end, finish) {
  const a = new T.Vector3(...from), b = new T.Vector3(...to);
  const length = a.distanceTo(b);
  const part = cylinder(root,color,...a.clone().lerp(b,.5).toArray(),end,start,length,finish,8);
  part.quaternion.setFromUnitVectors(up,b.sub(a).normalize());
}

function deer(root,fight) {
  const action=deerAction(fight);
  const step=action==='deer' && fight.phase==='active'?1:0;
  shade(root,0,0,1.58,.95).raycast=()=>{};
  const stag=figure(root,action,fight.name,{step});
  stag.rotation.y=-1.31;
  if (fight.name==='叠影鹿') {
    const echo=figure(root,action,'叠影',{step,tone:'shadow'});
    echo.rotation.y=stag.rotation.y;
    echo.position.set(-.4,0,-.23);
    echo.userData.motion=t=>{echo.position.x=-.4+.16*Math.sin(t*.9);};
    echo.userData.motion.freeze=()=>{echo.position.x=-.4;};
  } else if (fight.name==='照水鹿') {
    const pool=group(root,0,.029,0);
    for(const r of [.52,.67]) ring(pool,'#83d8ef',0,0,0,r,.011,'lit').raycast=()=>{};
    pool.scale.z=.71;
    pool.userData.motion=t=>{pool.rotation.y=.21*Math.cos(t*.87);};
    pool.userData.motion.freeze=()=>{pool.rotation.y=0;};
  }
}
function arch(root) {
  shade(root,0,0,1.73,1.096).raycast=()=>{};
  figure(root,'arch','第九拱',{lift:.13});
}

// 在地面画线，鞋、机关和角色能自然遮住格边。投影层只保留点击目标和当前选择。
const plane = new T.PlaneGeometry();
const inlays = new Map();
function inlay(color,danger,reachable) {
  const key = color + danger + reachable;
  if (!inlays.has(key)) {
    const map = painted((ctx,w,h)=>{
      ctx.strokeStyle=color;
      ctx.fillStyle=danger?'#f5755b45':reachable?'#b8ccfa2c':'#090a1028';
      ctx.fillRect(0,0,w,h);
      ctx.lineWidth=reachable ? 5 : 3;
      if (danger) ctx.setLineDash([19,9]);
      ctx.strokeRect(3,3,w-6,h-6);
      ctx.setLineDash([]);
      ctx.lineWidth=6;
      ctx.strokeStyle=reachable?'#b8ccfa':color;
      for (let i=0;i<4;i++) {
        ctx.beginPath();
        ctx.moveTo(6,34);ctx.lineTo(6,6);ctx.lineTo(34,6);ctx.stroke();
        ctx.translate(w,0);ctx.rotate(Math.PI/2);
      }
    });
    inlays.set(key,new T.MeshBasicMaterial({ map, depthWrite:false, transparent:true, toneMapped:false }));
  }
  return inlays.get(key);
}
function grid(parent,scene) {
  const { pitch, tiles }=scene.ground;
  const fight=scene.encounter;
  for(const [i,[x,y,z]] of tiles.entries()) {
    const danger=fight.order.includes('foe') && fight.danger.includes(i);
    const reachable=fight.reachable.includes(i);
    const color=danger?'#ffa183':reachable?'#b8ccfa':i===fight.target||i===fight.position?'#f6cd7a':'#daceb7aa';
    const tile=new T.Mesh(plane,inlay(color,danger,reachable));
    tile.position.set(x,y+.045,z);
    tile.rotation.x=-Math.PI/2;
    tile.scale.setScalar(pitch*.952);
    tile.renderOrder=-1;
    parent.add(tile);
  }
}

function fixture(root,street,chimed) {
  const stand=group(root,-.421,0,street?.321:-.318,-.32);
  const h=street?.976:.62;
  cylinder(stand,iron,0,.045,0,.119,.146,.09,'metal',8);
  cylinder(stand,street?oak:iron,0,h*.5,0,.059,.081,h,'wood',8);
  ring(stand,brass,0,h,0,.077,.018);
  if (street) {
    box(stand,oak,.114,h,0,.391,.071,.073,'wood');
    torus(stand,brass,.258,h-.063,0,.074,.013);
    lathe(stand,brass,.258,h-.4,0,[[.176,0],[.129,.064],[.087,.229],[.061,.261],[0,.27]],'metal',12);
    ring(stand,gilt,.258,h-.4,0,.167,.013);
    orb(stand,gilt,.258,h-.421,0,.039,.063,.039,'metal');
  } else {
    torus(stand,iron,0,h-.122,.124,.176,.041);
    torus(stand,gilt,0,h-.122,.157,.184,.011,'lit');
    taper(stand,oak,[0,h-.293,.134],[-.264,.024,.205],.037,.03,'cloth');
  }
  glow(stand,.09,h-.208,.043,.844,chimed?moon:amber,.672);
}

let trailPaint;
export function visitors(scene,base,props) {
  const f=scene.encounter;
  const imprint=trailOrigin(scene);
  if (imprint) {
    trailPaint??=new T.MeshBasicMaterial({map:painted(hoofprints,512,256),
      transparent:true,depthWrite:false,toneMapped:false});
    const trail=new T.Mesh(plane,trailPaint);
    trail.position.set(...imprint);
    trail.position.y+=.04;
    trail.rotation.x=-Math.PI/2;
    trail.scale.set(1.75,.86,1);
    trail.userData.pick='tracks';
    base.add(trail);
    props.set('tracks',trail);
  }
  if (!f || ['passed','peace'].includes(f.phase)) return;
  const { tiles }=scene.ground;
  const street=scene.here.id==='street';
  if (f.phase==='active') grid(base,scene);
  fixture(group(base,...tiles[f.fixture.cell]),street || f.form==='ray',f.chimed);
  if (f.form==='ray' && f.phase!=='won') return;
  if (f.phase==='won' && !f.remains) return;
  const subject=group(base,...tiles[f.target]);
  subject.userData.pick='encounter';
  props.set('encounter',subject);
  if (f.phase==='won') {
    for (let i=0;i<f.remains;i++) {
      const x=(i-(f.remains-1)/2)*.148;
      rock(subject,moon,x,.286+.094*Math.cos(i*2),0,.057,.162,.058);
    }
    glow(subject,0,.354,0,1.43,moon,.981);
    ring(subject,moon,0,.018,0,.301,.012,'lit');
  } else if (f.form==='deer') deer(subject,f);
  else arch(subject);
}
