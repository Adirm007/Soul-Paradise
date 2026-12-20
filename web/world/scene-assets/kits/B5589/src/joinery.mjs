import {Kit,TAU,steps,polar,X,Y,Z,O,S,add,sub,mul,lerp,chamfer,circle,rect,at} from './kit.mjs';
// 铁箍内圈留空，包覆木柱或残断件。扣耳与穿栓在正面，角码跨过棱线。
export function strap(k,y,w,d,h=.067,mat='iron',bolts=true,thick=.019,center=[0,0,0]){
  k.turn(0,center,()=>{
    for(const s of S){
      k.block(mat,0,y,s*(d+thick)*.5,w+2*thick,h,thick,.004,1.08);
      k.block(mat,s*(w+thick)*.5,y,0,thick,h,d,.004,1.07);
      if(bolts)for(const x of S){
        k.bolt(x*w*.33,y,s*(d*.5+thick),Math.min(.021,h*.28),mul(Z,s));
        k.bolt(s*(w*.5+thick),y,x*d*.28,Math.min(.016,h*.25),mul(X,s),'iron',1.58);
      }
    }
  });
}
export function plinth(k,w,h=.4,mat='stone',t=1){
  k.slab(mat,0,0,0,w,h*.29,w,.017,mul(t,.77),.048);
  k.slab(mat,0,h*.29,0,w-.072,h*.51,w-.072,.018,t,.054);
  k.slab(mat,0,h*.8,0,w-.032,h*.2,w-.032,.014,mul(t,1.2),.041);
}
export function pin(k,x,y,z,r=.032,dir=Z){
  k.rod('iron',[x,y,z],add([x,y,z],dir,.014),r*1.31,.74,8);
  k.rod('oak',add([x,y,z],dir,.006),add([x,y,z],dir,.042),r,1.29,8,r*.86);
}
export function tenon(k,x,y,z,s=1,w=.114,h=.12){
  k.block('oak',x,y,z+s*.044,w,h,.1,.009,1.28,2);
  k.block('oak',x,y,z+s*.063,w*.29,h*1.66,.034,.005,.71,1);
}
export function cleat(k,x,y,h,d,m='iron',s=1,w=.075){
  k.block(m,x,y,s*d,w,h,.025,.005,1);
  for(const j of S)k.bolt(x,y+j*h*.31,s*(d+.0125),Math.min(.019,w*.26),mul(Z,s));
}
export function boss(k,x,y,z,r=.1,m='copper',s=1){
  const dir=mul(Z,s);
  k.rod('iron',[x,y,z],add([x,y,z],dir,.021),r,.74,10,r*.92);
  k.loop(m,[x,y,z+s*.023],r*.72,r*.72,.009,1.36,12);
  k.bolt(x,y,z+s*.022,r*.29,dir,m);
}
// 静止的异常仅在结构近处可见。缺齿铜圈偏离中心，盐渍沿反向抬高。
export function tide(k,x,y,z,r=.085,s=1){
  const c=[x,y,z];
  k.rod('iron',c,add(c,Z,s*.012),r,.46,12);
  for(let i=0;i<11;i++){
    if(i===3||i===7)continue;
    const a=i*TAU/11,b=a+.48;
    const point=u=>[x+Math.cos(u)*r*.85,y+Math.sin(u)*r*.85,z+s*.015];
    k.rod('copper',point(a),point(b),r*.083,i===1?1.55:1.14,5);
  }
  for(const j of [0,1,2])k.bolt(x+r*(j*.33-.44),y+r*(j*j*.115-.21),z+s*.013,
    r*(.16-.029*j),mul(Z,s),'copper',1.34);
}
export function fray(k,c,sign=1,r=.06){
  for(let i=0;i<6;i++){
    const a=TAU*i/6,o=[c[0],c[1]+Math.sin(a)*r,c[2]+Math.cos(a)*r];
    k.rod('rope',o,add(o,[sign*(.038+.006*i),Math.sin(a)*.024-.014,Math.cos(a)*.02]),.005,i%2?1.41:1,4,.0016);
  }
}
export function bind(k,center,axis,r,n=3,sep=.027){
  for(let i=0;i<n;i++)k.loop('rope',add(center,axis,(i-(n-1)*.5)*sep),r,r,sep*.53,1+i*.08,10,axis);
}
// 木梁或石料的折口。封住内露断面，端面与长纤维不共用 UV。
export function splitPost(k,m,w,d,h,amount=.25,t=1){
  const points=chamfer(w,d,.026);
  const ring=y=>points.map(([u,v],i)=>[u,y-(y===h?amount*[.78,.18,.45,.64,.21,.03,.67,.5][i]:0),-v]);
  k.loft(m,[ring(0),ring(h*.54),ring(h)],t,{tones:[.78,1,1.18]});
  if(m==='oak'){
    for(let i=0;i<7;i++){
      const x=k.random(-.35,.35)*w,z=k.random(-.32,.32)*d;
      const y=h-k.random(.01,.18)*amount;
      k.sweep(m,[[x,h-amount*.92,z],[x+k.random(-.035,.035),y,z,.16]],
        chamfer(k.random(.026,.062),.031,.006),1.45,Z);
    }
  }
}
export function brokenBeam(k,m,a,b,y,h,d,side,t=1){
  // a 为完整端，b 为撕裂端。侧边的锯齿是实际切面。
  const delta=m==='oak'?.112:.072;
  const q=[[a,y],[b,y],[b+side*delta,y+h*.2],[b-side*.04,y+h*.47],
    [b+side*delta*.64,y+h*.69],[b-side*.07,y+h],[a,y+h]];
  k.cut(m,q,-d/2,d/2,t);
}
export function spacer(k,h,w,d,mat='oak',t=1){
  k.block(mat,0,h*.5,0,w,h,d,.014,t,1);
  strap(k,h*.5,w-.003,d-.003,Math.min(.075,h*.26));
}
// 独立维修件，顶托收在水平面。底楔有压痕与销，腹部保留人手可拆的扳耳。
export function shore(k,h,style,metal=false,far=false){
  const wide=[2,5,6,9,10].includes(style);
  const w=.116+style%3*.013,shoe=wide?1.116:style%2?.47:.52;
  const m=metal?'iron':'oak';
  k.block('oak',0,.052,0,.49,.104,.33,.014,.77,0);
  k.block('iron',0,.122,0,.26,.036,.247,.005,.94);
  k.block(m,0,(h+.14-.18)/2,0,w,h-.32,w,.012,metal?1.24:.96,1);
  const r=w*.62;
  for(const y of [.215,h-.27]){
    if(metal)k.band('copper',y-.041,.082,r+.034,.036,1,10);
    else strap(k,y,w-.003,w-.003,.065,'iron',!far);
  }
  k.block('iron',0,h-.151,0,.32,.058,.23,.008,1.2);
  k.block('oak',0,h-.061,0,shoe,.122,style===10?.92:wide?.452:.27,.01,1.25,0);
  for(const s of S){
    k.bar(m,[s*.042,h-.59,0],[s*(shoe*.5-.046),h-.133,0],.065,.076,.008,.93);
    if(!far)pin(k,s*(shoe*.5-.046),h-.066,style===10?.46:wide?.226:.133,.019);
  }
  if(!far){
    k.rod('iron',[-.2,.26,0],[.13,.26,0],.015,1.7,6);
    k.loop('copper',[-.194,.26,0],.036,.036,.009,1.35,9);
    k.cut('oak',[[-.21,.103],[-.13,.103],[-.093,.207],[-.151,.196]],-.085,.085,1.52);
  }
}
