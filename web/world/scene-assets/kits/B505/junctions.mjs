// WAL-01B。每个交点只有一根芯柱，支臂从芯柱表面伸至半格拼口。
import {Build,group,S,add,tone} from './geom.mjs';
import {tiers,foot,height,shoulder,postR,frameBuffers,railSection,endFace,finishWall} from './wall.mjs';
const {PI}=Math;
export const headings=['E','S','W','N'];
export const unit={E:[1,0,0],S:[0,0,1],W:[-1,0,0],N:[0,0,-1]};
export const portsByKind=[['E','S'],['W','N'],['E','W','S'],['E','W','N','S'],['W']];
export const headingYaw=side=>-headings.indexOf(side)*PI*.5;
const coreTone=[.384,.354,.462];
function turnAll(B,yaw,fn){
  const buffers=Object.values(B);
  const step=i=>i===buffers.length?fn():buffers[i].local([0,0,0],[0,yaw,0],()=>step(i+1));
  step(0);
}
function central(B,kind,dirs){
  const r=postR,l=-r,q=kind===5?0:r;
  
  function lid(name,y,id,up,c){
    B[name].face(id,[[l,y,-r],[q,y,-r],[q,y,r],[l,y,r]],c,undefined,[0,up?1:-1,0]);
  }
  lid('base',0,'schist',false,.75);
  lid('floorLid',foot,'rock',true,.91);
  lid('frameLid',shoulder,'end',true,tone(coreTone,1.23));
  lid('head',height,'end',true,tone(coreTone,1.19));
  for(const side of headings){
    const alongX=side==='E'||side==='W',s=side==='S'||side==='E'?1:-1;
    const z=alongX?(s>0?q:l):s*r;
    const point=(u,y)=>alongX?[z,y,u]:[u,y,z];
    const a=alongX?-r:l,d=alongX?r:q;
    const opened=dirs.includes(side);
    // 连接口中央只保留空洞。肩部两块窄面补足芯柱和支臂的厚度差。
    for(const [layer,y0,y1,depth] of tiers){
      const pieces=opened?[[a,-depth],[depth,d]]:[[a,d]];
      for(const [x0,x1] of pieces){
        const flush=kind===5&&side==='E'&&[.18,.813,2.49,2.699].includes(y0);
        const tex=flush?'iron':layer==='base'?'schist':layer==='head'?'end':'oak';
        const t1=.13+(x0+r)*.9,t2=.13+(x1+r)*.9;
        const u1=y0/2.76,u2=y1/2.76;
        const c=flush?1.1:layer==='base'?.88:layer==='head'?tone(coreTone,1.13):coreTone;
        B[layer].face(tex,[point(x0,y0),point(x0,y1),point(x1,y1),point(x1,y0)],c,[[u1,t1],[u2,t1],[u2,t2],[u1,t2]],unit[side]);
      }
    }
    if(!opened&&!(kind===5&&side==='E')){
      // 外露面加铁箍，丁字的背面、内外拐与自由端的扣件不同。
      const b=B.frame;
      const yaw=headingYaw(side)+PI/2;
      const pos=point((a+d)*.5,0);
      b.local(pos,[0,yaw,0],()=>{
        const w=d-a;
        for(const y of [.318,.9,2.355]){
          const k=y===.9&&kind!==2?.09:.056;
          b.box('iron',[0,y,.008],[w-.013,k,.016],1.19);
          for(const x of S)b.rod('bronze',[x*w*.343,y,.015],[x*w*.343,y,.026],.015,1.54,6);
        }
        const h=kind===2?1.69:1.55;
        const scale=kind===5&&!alongX?.54:1;
        for(const x of S){
          b.beam('oak',[x*.139*scale,.396,.012],[x*.139*scale,2.302,.012],.037,.025,tone(coreTone,1.58));
          if(kind===2){
            b.beam('oak',[x*.055,2.096,.014],[x*.165,2.331,.014],.05,.027,tone(coreTone,1.1));
          }
        }
        if(kind===5||kind===2){
          b.local([0,h,.016],[0,0,PI/4],()=>{
            b.box('iron',[0,0,0],[.114*scale,.114*scale,.024],1.11);
            b.box('bronze',[0,0,.016],[.083*scale,.083*scale,.011],1.45);
            b.rod('iron',[0,0,.021],[0,0,.032],.019*scale,1.42,8);
          });
        }
      });
    }
  }
}
// 裁切后给仍然高出相邻墙的截面封口。只在层级不同的接缝出现。
export function exposedEnd(root,side,offset=.5){
  const cap=group('reveal.'+side);
  cap.rotation.y=headingYaw(side);
  const groups={frame:new Build(323),head:new Build(75)};
  for(const band of tiers)if(groups[band[0]])endFace(groups[band[0]],offset,1,band);
  const face=groups.frame.mesh(cap,'reveal.frame'),hat=groups.head.mesh(cap,'reveal.head');
  root.add(cap);
  const rank={base:0,frame:1,full:2};
  return (a,b)=>{
    face.visible=rank[a]>=1&&rank[b]===0;
    hat.visible=rank[a]===2&&rank[b]<2;
    cap.visible=face.visible||hat.visible;
  };
}
export function junction(kind,{open=false,variant=1,cut='full'}={}){
  const dirs=portsByKind[kind-1];
  if(!dirs)throw RangeError('转接类型为 1–5');
  const B=frameBuffers(variant);
  const ports=Object.fromEntries(dirs.map(d=>[d,{p:unit[d].map(x=>x*.5),n:[...unit[d]]}]));
  const root=group('WAL_01B_'+kind,ports,{joint:kind,step:.5,wall:true,coreCount:1});
  central(B,kind,dirs);
  for(const [i,side] of dirs.entries()){
    turnAll(B,headingYaw(side),()=>{
      const skip=Array.isArray(open)?open.includes(side):open;
      railSection(B,postR,.5,variant+i,{openA:true,openB:skip});
      for(const s of S){
        // 木榫只延伸到支臂中段。拼口处保留完整基准剖面。
        B.frame.beam('oak',[postR,2.069,.129*s],[.427,2.367,.129*s],.064,.053,tone(coreTone,1.26));
        for(const y of [.9,2.393]){
          B.frame.box('iron',[.32,y,.159*s],[.159,.036,.018],1.05);
          B.frame.rod('copper',[.363,y,.168*s],[.363,y,.181*s],.013,1.27,7);
        }
      }
    });
  }
  return finishWall(root,B,cut);
}
export const WAL_01B_1=o=>junction(1,o);
export const WAL_01B_2=o=>junction(2,o);
export const WAL_01B_3=o=>junction(3,o);
export const WAL_01B_4=o=>junction(4,o);
export const WAL_01B_5=o=>junction(5,o);
