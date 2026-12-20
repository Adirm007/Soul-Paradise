import {Kit,O,TAU,X,Y,Z,S,steps,add,mul,at,rect,polar,lerp,clamp} from './kit.mjs';
// 统一的起拱线。外弧和内弧用同一个圆心，只有脚端补切出水平承面。
export function profile(clear=.93,rise=.8,band=.28){
  const r=(clear*clear+rise*rise)/(2*rise),cy=rise-r,angle=Math.atan2(clear,-cy);
  return {r,cy,angle,point:(t,f=0)=>[Math.sin(t*angle)*(r+band*f),cy+Math.cos(t*angle)*(r+band*f)]};
}
export function masonry(k,kind,{m='stone',width=.372,blocks=13,ink=1,far=false,clear=.93,rise=.8,
  band=.28,end=1.22,base=0,halfShift=.61,keystone=true,marks=true,lip=.022}={}){
  const {point}=profile(clear,rise,band),half=kind==='half',ruin=kind==='break';
  const seg=half?(blocks+1)/2:blocks,dx=half?halfShift:0;
  const at=(t,f)=>{const [x,y]=point(t,f);return [x+dx,y+base];};
  for(let i=0;i<seg;i++){
    const a=(half?1:2)*i/seg-1,b=(half?1:2)*(i+1)/seg-1;
    if(ruin&&Math.abs((a+b)/2)<.17)continue;
    const key=keystone&&!half&&i===(blocks-1)/2;
    const L=a+(i?.0018:0),R=b-(i===seg-1?0:.0018),D=width*.5+(key?.043:i%3===1?.007:0);
    const inner=key?-.21:0;
    const A=at(L,inner),B=at(R,inner),C=at(R,1),E=at(L,1);
    const shape=[A,B,C,at((R+L)/2,1),E];
    if(i===0){shape[4]=[-end+dx,E[1]];shape.push([-end+dx,base]);}
    if(!half&&i===seg-1){shape.splice(2,0,[end+dx,base]);shape[3]=[end+dx,C[1]];}
    const t=mul(ink,key?1.32:.84+k.random(0,.34));
    k.cut(m,shape,-D,D,t);
    if(!far){
      // 边口磨出窄浅槽。两侧均有锤纹，显示受力方向。
      const edge0=at(L+.002,.031),edge1=at(R-.002,.031);
      for(const side of S){
        const z=side*(D+.001);
        if(lip)k.bar(m,[...edge0,z],[...edge1,z],lip,.012,.002,mul(t,1.42));
        if(marks)for(let j=0;j<(key?1:i%3+1);j++){
          const u=lerp(L,R,k.random(.22,.72)),v=k.random(.23,.81);
          const p=at(u,v),q=at(u+.009,v+.085);
          k.rod(m,[...p,z],[...q,z],.0055,mul(t,.52),4,.008);
        }
      }
    }
  }
}
export function ringClamp(k,h,r,m='iron',n=16){
  for(const y of [.012,h-.092])k.band(m,y,.08,r+.04,.04,1.05,n);
  for(let i=0;i<6;i++){
    const a=i*TAU/6;
    k.turn(a,O,()=>{
      k.block(m,0,h/2,r+.041,.07,h,.022,.004,1.27);
      for(const y of [.054,h-.054])k.bolt(0,y,r+.051,.018);
    });
  }
}
export function hub(k,cross,m,ink,far,style=0){
  const h=.28;
  k.slab(m,0,0,0,.515,h,.515,.012,ink,.037);
  for(const i of [0,1,2,3])k.turn(i*Math.PI/2,O,()=>{
    const active=cross||i<2;
    if(active){
      k.block(m,0,h*.5,.265,.385,.265,.03,.005,mul(ink,.94));
      if(!far)k.block(m,0,.223,.274,.404,.032,.012,.003,mul(ink,1.25));
    }else{
      k.block(m,0,.14,.265,.156,.156,.03,.018,mul(ink,1.24));
      if(!far)k.rod(style%2?'copper':m,[0,.14,.274],[0,.14,.298],.05,1.31,8,.037);
    }
  });
  k.slab(m,0,h-.003,0,.41,.015,.41,.004,mul(ink,1.18));
  if(!far)for(let i=0;i<(cross?4:2);i++)k.turn(i*Math.PI/2,O,()=>k.block('iron',0,.293,.134,.04,.017,.159,.003,.93));
}
export function sliver(k,x,y,z,size,m='stone',t=1){
  const a=steps(6,i=>TAU*i/6+.08*Math.cos(i*8+x));
  const make=(s,h)=>a.map((v,i)=>add([x,y,z],polar(v,size*s*(.9+.19*Math.sin(i*11)),size*h)));
  k.loft(m,[make(.86,0),make(1,.39),make(.58,.86)],t,{tones:[.6,.92,1.28]});
}
export function voussoirRuin(k,m,w,ink=1){
  const dz=w*.5;
  k.slab(m,0,0,0,w,.216,w,.013,mul(ink,.84));
  k.cut(m,[[-dz,0.216],[dz,.216],[dz,.424],[.09,.393],[-.03,.467],[-.104,.391],[-dz,.57]],-dz+.01,dz-.01,ink);
  k.cut(m,[[-dz,.564],[-.103,.393],[-.019,.482],[.02,.52],[-.063,.699],[-dz,.712]],-.14,.13,mul(ink,1.14));
  sliver(k,.11,.404,-.096,.067,m,mul(ink,1.18));
}
