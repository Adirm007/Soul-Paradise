// 沿用已验 B5753 的四种弧长与控制半宽。每个根按所在位置取安装面。
// 侧壁藤、下垂菌和顶板细根有独立的安装方向。沿弧长做软限幅，留出脚边空带。
import {Kit,S,TAU,X,Y,Z,O,NY,add,sub,mul,unit,steps,socket,clamp} from './kit.mjs';
import {PI,rangeCheck} from './common.mjs';
import {forms} from './species.mjs';
export const stripLengths=[0,2,.68,1.22,.88],stripRadii=[0,.335,.132,.297,.25];
export function arcAt(s,z,bend,length,grade=[0,0]){
  const a=bend?s*bend/length:0;
  const x=bend?(length/bend-z)*Math.sin(a):s;
  const v=bend?2*(length/bend)*Math.sin(a/2)**2+z*Math.cos(a):z;
  return [x,x*grade[0]+v*grade[1],v];
}
const fold=(n,r)=>n/Math.sqrt(1+(n/r)**2);
export function herb(name,id,phase,n,opt){
  const edge=phase==='B',young=!edge&&n===4,pressed=edge&&n===3,dried=edge&&n===4;
  const wall=[20,25,26,34].includes(id),ceiling=id===35;
  const length=edge?stripLengths[n]:0,radius=edge?stripRadii[n]:0;
  const bend=edge?opt.bend:0,grade=opt.grade;
  const [gx,gz]=grade,kit=new Kit(id*4787+n*901+opt.variant*983+(edge?1709:0));
  const ports=[],points=[],r=kit.random;
  const count=edge?[0,6,3,4,3][n]:[0,1,wall?2:3,wall?4:5,1][n];
  if(edge)for(const d of S){
    const dx=d*Math.cos(bend/2),dz=Math.sin(bend/2);
    ports.push({...socket(d===1?'end':'start',arcAt(d*length/2,0,bend,length,grade),unit([dx,gx*dx+gz*dz,dz]),'沿边切线'),halfWidth:radius});
  }
  const surface=ceiling?'ceiling':wall?'wall':'soil';
  for(let i=0;i<count;i++){
    const phi=i*2.39996+r(-.16,.16),space=id===16||id===15?.274:.214;
    const dx=wall?(i-(count-1)/2)*.235:i===0?0:space*Math.cos(phi),dz=wall||i===0?0:space*Math.sin(phi);
    const u=edge?(i+.5+r(-.128,.128))/count:0;
    const s=edge?(u-.5)*length:dx,z=edge?(wall?0:r(-.19,.19)*radius):dz;
    const root=arcAt(s,z,bend,length,grade);
    const az=edge?bend*s/length:0;
    const normal=wall?[-Math.sin(az),0,Math.cos(az)]:mul(unit([-gx,1,-gz]),ceiling?-1:1);
    ports.push({...socket('root'+i,root,normal,ceiling?'顶板根位':wall?'贴附面':'地根'),s,z,surface});
    points.push(root);
    const size=edge?r(.68,.93)*(n===2?.665:pressed?.87:1):young?.431:n===1?1:n===2?r(.61,.737):i===0?1.19:r(.789,1.029);
    const yaw=wall?0:r(-PI,PI);
    const warp=([x0,y,z0])=>{
      let x=(Math.cos(yaw)*x0+Math.sin(yaw)*z0)*size,
        a=(Math.cos(yaw)*z0-Math.sin(yaw)*x0)*size;
      const dy=y*size*(pressed?.32:dried?.76:1);
      x+=(pressed?.72:dried?.19:0)*Math.abs(y)*size;
      if(edge){
        x=fold(x,length*.5-(x>0?s:-s));
        a=fold(a*(n===2?.63:1),radius-(a>0?z:-z));
      }
      const p=arcAt(s+x,z+a,bend,length,grade);
      p[1]+=dy;
      return p;
    };
    kit.map(warp,()=>forms[id](kit,{fine:!opt.far&&(count===1||i%2===0),young,dried,pressed}));
  }
  if(dried)for(const data of kit.stocks.values()){
    for(let i=0;i<data.color.length;i+=3){
      const v=data.color[i]*.33+data.color[i+1]*.52+data.color[i+2]*.15;
      data.color[i]=v*1.071;data.color[i+1]=v*.621;data.color[i+2]=v*.294;
    }
  }
  return kit.finish(name,ports,{kind:'herb',type:id,phase,count,length,bend,grade,surface,halfWidth:radius,
    growth:young?'幼苗':pressed?'倒伏':dried?'干枯':edge?'沿边':n===1?'单株':n===2?'疏丛':'成熟',
    footprint:'装饰，避让脚底，整件可淡出',clearance:edge?{offset:.6,footRadius:.18}:null,walk:0});
}
