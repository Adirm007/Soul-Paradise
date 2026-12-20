import {S,X,Y,Z,O,rect,steps,add,mul,chamfer,socket} from './kit.mjs';
import {PI,even,drawLayer,studs} from './common.mjs';
// 枕木顶 y=-.062。轨座、窄腹和磨光轨头分截面，轨面 y=.038。
// 检修坑、举轮螺台、夹片和轮对也读这两个常量。缩窄的是道床，轨距不变。
export const gauge=.68,railTop=.038;
export const wheelLine=[-gauge*.5,gauge*.5];
export function barRail(k,points,far=false){
  const tiers=far?[[.066,-.012,.10,1.3]]:[[.091,-.051,.022,.72],[.035,-.015,.056,.86],[.065,.024,.028,1.74]];
  for(const [span,y,h,t] of tiers)k.sweep('iron',points.map(([x,z])=>[x,y,z]),
    chamfer(span,h,far?0:.0045),t,Y);
}
export function sleeper(k,x,z,w,far,deep=false){
  k.block('oak',x,deep?-.137:-.083,z,.134,deep?.15:.042,w,.006,k.random(.75,1.11),2);
  if(!far)for(const s of wheelLine){
    k.block('iron',x,-.057,z+s,.107,.014,.177,.003,.84);
    for(const q of S)k.bolt(x,-.05,z+s+q*.068,.014,Y,'iron',1.86);
  }
}
function curve(side,d,n){
  return steps(n+1,i=>{
    const a=i*PI*.5/n,r=1-d;
    return [side*(1-r*Math.sin(a)),1-r*Math.cos(a)];
  });
}
// 路口所有轨头都回到接口共用的双线，分叉内的连杆可独立移除或拨动。
export function rails(k,s,far,ports){
  const {phase,index,thin,taper,cut}=s;
  const crossing=phase==='B'&&!taper,turn=crossing&&index===1,fork=crossing&&index===2;
  const ranges=cut>=3?[[-1,-.2],[.2,1]]:cut?[[-1,-.4],[.4,1]]:crossing&&index===4?[[-1,.61]]:[[-1,1]];
  const width=x=>Math.min(1.38,s.width(x)-.065);
  if(!crossing||index===4){
    for(const [a,b] of ranges){
      for(const x of even(Math.max(2,Math.round((b-a)/.32)),b-a,(a+b)/2))sleeper(k,x,0,width(x),far);
      for(const z of wheelLine)barRail(k,[[a,z],[b,z]],far);
    }
    if(cut){
      // 塌陷时保留靠里的单股和截面。外轨在补上临时桥枕后接通。
      if(cut<=2)barRail(k,[[-.4,-.34],[.4,-.34]],far);
      if(cut===2)drawLayer(k,'fishplate',u=>{
        barRail(u,[[-.4,.34],[.4,.34]],far);
        for(const x of [-.38,.38])u.block('iron',x,-.013,.37,.16,.043,.026,.003,1.32);
      });
    }
    if(crossing){
      for(const z of wheelLine){
        k.bar('iron',[.29,.025,z],[.64,.36,z],.068,.074,.005,1.12);
        k.bar('iron',[.67,-.05,z],[.64,.36,z],.068,.074,.005,1.24);
      }
      k.block('oak',.591,.31,0,.13,.168,1.23,.012,1.45);
      studs(k,[[.526,.31,.34],[.526,.31,-.34]],'copper',.028,[-1,0,0]);
    }
  }else if(index===3){
    // 菱形交叉轨头在交点切缝，交叉口中央为木铺检修面。
    for(const t of [0,PI*.5])k.turn(t,O,()=>{
      for(const x of [-.89,-.608,.608,.89])sleeper(k,x,0,1.135,far);
      for(const z of wheelLine)for(const [a,b] of t?[[-1,-.387],[-.293,.293],[.387,1]]:[[-1,1]])barRail(k,[[a,z],[b,z]],far);
    });
    for(const x of even(4,.53))k.block('oak',x,-.062,0,.125,.065,.527,.006,1.04,2);
  }else{
    for(const q of turn?[-1]:[-1,1]){
      for(let j=0;j<6;j++){
        const a=PI*(j+.5)/12;
        k.turn(q*a,[q*(1-Math.sin(a)),0,1-Math.cos(a)],()=>sleeper(k,0,0,1.18,far));
      }
      for(const d of wheelLine)barRail(k,curve(q,d,far?7:14),far);
    }
    if(fork){
      for(const d of wheelLine)barRail(k,[[-1,d],[1,d]],far);
      // 两片尖轨受同一横向转辙杆牵引，固定枕与转辙器分层。
      drawLayer(k,'switch',u=>{
        for(const q of S)u.bar('iron',[q*.71,.011,.264],[q*.23,.011,.548],.035,.037,.004,1.65,Y);
        u.block('iron',0,-.003,.543,.51,.045,.059,.004,1.2);
        u.block('iron',0,.012,-.092,.033,.039,1.305,.004,.87,2);
        u.block('copper',0,.019,-.701,.238,.049,.075,.007,.98);
      });
      ports.push(socket('lever',[0,.019,-.701],[0,0,-1],'拨杆沿 +Z 平移 0.065'));
    }
  }
  if(!far&&!crossing&&!thin)for(const q of S)for(const s0 of S)
    k.block('iron',q*.914,-.014,s0*.374,.16,.044,.024,.002,1.18);
}
