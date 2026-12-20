import {sides,tau,curve,radial,stop} from './bench.mjs';

// 拼接和运动工具；正面一律向 +Z。
export function moving(s,id,pos,spec,draw){
  const node=s.layer(id,pos,draw,[0,0,0],{motion:spec});
  node[spec.field??'position'][spec.axis??'y']=spec.start;
  return node;
}
export function operate(root,t,channel){
  if(!Number.isFinite(t))throw TypeError('需要 0–1 之间的姿态');
  root.traverse(o=>{
    const m=o.userData.motion;
    if(!m||channel&&channel!==m.channel)return;
    const {field='position',axis='y',start,end}=m;
    o[field][axis]=start+(end-start)*stop(t);
  });
  root.updateMatrixWorld(true);
  return root;
}
export function toggle(root,id,visible) {
  const node=root.getObjectByName(id);
  if(!node)throw Error('未找到层 '+id);
  node.visible=!!visible;return root;
}
export function pin(s,x,y,z,r=.023,side=1) {
  s.rod('wrought',[x,y,z-.005*side],[x,y,z+.006*side],r*1.3,8);
  s.rod('gold',[x,y,z+.006*side],[x,y,z+.014*side],r,6,r*.84);
}
export function strap(s,x,y,z,w,h,depth=.026) {
  s.box('wrought',x,y,z,w,h,depth);
  s.box('iron',x,y,z+depth*.54,w*.68,h-.005,.008,.002);
  for(const i of sides)pin(s,x,y+i*h*.33,z+depth*.68,Math.min(.019,w*.18));
}
export function rails(s,x,y,z,w,d,h,t,paints=['dark','walnut']) {
  for(const i of sides){
    s.box(paints[0],x,y,z+i*(d-t)/2,w,h,t,.006);
    s.box(paints[1]??paints[0],x+i*(w-t)/2,y,z,t,h,d-t*2,.006);
  }
}
export function planks(s,x,top,z,w,d,h,n,paints=['teak','oak','walnut'],gap=.008) {
  s.box('dark',x,top-h*.65,z,w-.034,h*.36,d-.022);
  for(let i=0;i<n;i++) {
    const Z=z+(i-(n-1)/2)*d/n;
    s.box(paints[i%paints.length],x,top-h/2,Z,w,h,d/n-gap,Math.min(.009,h*.17));
    if(h>.064)for(const a of sides)s.cyl('wrought',x+a*(w/2-.119),top-.00174,Z,.014,.004,6);
  }
}
export function post(s,x,z,h,w=.135,wood='walnut') {
  s.box(wood,x,h/2,z,w,h,w,.013,1);
  s.box('dark',x,.04,z,w*1.14,.08,w*1.14,.008);
  s.box('iron',x,.101,z,w*1.15,.048,w*1.15,.006);
  s.box('old',x,.128,z,w*1.11,.01,w*1.11,.002);
  s.box('bark',x,h-.077,z,w*1.15,.15,w*1.15);
}
export function tableFrame(s,w,d,top,{depth=.09,paint='walnut',brace=true,apron=.135}={}){
  const X=w/2-.12,Z=d/2-.119, a=top-depth;
  for(const i of sides) {
    for(const j of sides){
      post(s,i*X,j*Z,a,.136,paint);
      if(brace) s.beam('teak',[i*X,a-.376,Z*j],[i*(X-.28),a-.102,Z*j],.077,.085);
      if(j>0)pin(s,i*X,.101,j*Z+.078,.016);
    }
    s.box('bark',i*X,.207,0,.082,.098,2*Z);
    s.box('dark',i*X,a-apron/2,0,.085,apron,2*Z);
    s.box(paint,0,a-apron/2,i*Z,w-.21,apron,.089,.009);
    s.box('oak',0,a-apron+.015,i*(Z+.039),w-.244,.028,.027);
    if(i>0)for(const j of sides)strap(s,j*X,a-apron/2,Z+.073,.078,apron+.018);
  }
  s.box('walnut',0,.206,-.07,2*X,.108,.08);
  for(const i of sides) s.box('cut',i*(X+.073),.206,-.07,.043,.075,.052);
}
export function handleRing(s,x,y,z,r=.072,paint='brass'){
  s.pose([x,y,z],[Math.PI/2,0,0],b=>b.ring(paint,0,0,0,r,r*.155,14,4));
}
export function apronGem(s,x,y,z,w=.114,col='tide'){
  s.pose([x,y,z],[0,0,Math.PI/4],a=>{
    a.box('old',0,0,0,w,w,.028,.009);
    a.box('gold',0,0,.015,w*.76,w*.76,.012,.004);
    a.box(col,0,0,.024,w*.61,w*.61,.016,.006);
  });
}
export function lip(s,r,y,p='brass',n=24,t=.012){
  s.lathe(0,y,0,[[r-t,-t,p],[r+.003,-t],[r+t,-t*.38],[r+t,t*.45],[r,t],[r-t,t],[r-t,-t]],n);
}
export function hoop(s,r,y,w=.059,n=20,p='iron',studs=10) {
  const a=y-w/2,b=y+w/2;
  s.lathe(0,0,0,[[r-.018,a,'wrought'],[r+.006,a,p],[r+.014,a+.01,p],[r+.014,b-.01,'brass'],[r+.009,b,'wrought'],[r-.018,b],[r-.018,a]],n,{flat:true});
  for(let j=0;j<studs;j++)s.pose(radial(r+.008,tau*j/studs,y),[0,tau*j/studs,0],a=>pin(a,0,0,0,.013));
}
export function spoked(s,r,t,n=6,paint='walnut'){
  s.ring(paint,0,0,0,r,t,24,6);
  s.ring('brass',0,0,0,r+t*.82,t*.29,24,4);
  for(let i=0;i<n;i++){
    const a=tau*i/n;
    s.rod('old',[0,0,0],radial(r,a),t*.58,6,t*.38);
    s.cyl('gold',r*Math.sin(a),t*.87,r*Math.cos(a),t*.39,t*.35,6);
  }
  s.cyl('iron',0,0,0,t*2.1,t*3.3,10);
  s.cyl('brass',0,t*1.9,0,t*1.37,t*.8,8);
}
export function sHook(s,x,y,z,size=1,paint='steel'){
  const pts=[[-.011,.024,0],[-.038,.051,0],[-.02,.085,0],[.026,.084,0],[.04,.047,0],[.009,.002,0],[-.038,-.046,0],[-.04,-.083,0],[-.005,-.105,0],[.037,-.089,0],[.051,-.055,0]];
  s.pose([x,y,z],null,a=>{
    a.tube(paint,curve(pts,20),.011,7);
    a.egg('gold',.051,-.055,0,.013,.014,.013,6,4);
  },[size,size,size]);
}
// 金属网由独立经纬丝构成，孔洞不烘阴影。
export function screen(s,r,y,num,p='steel',t=.0025,sag=0) {
  for(const axis of [0,1])for(let m=1;m<=num;m++){
    const d=2*r*(m/(num+1)-.5),a=Math.sqrt(r*r-d*d);
    const at=q=>[axis?d:q,y+(axis-.5)*t*1.05-sag*(1-(q*q+d*d)/(r*r)),axis?q:d];
    if(sag)s.tube(p,[-a,-a*.5,0,a*.5,a].map(at),t,4);
    else s.rod(p,at(-a),at(a),t,4);
  }
}
export function flatTray(s,w,d,y=0){
  planks(s,0,y+.033,0,w,d,.033,3,['walnut','teak','oak'],.003);
  rails(s,0,y+.055,0,w,d,.076,.025,['teak','oak']);
  for(const k of sides)for(const j of sides){
    s.box('old',k*(w*.5-.04),y+.053,j*d*.5,.065,.071,.013,.005);
    pin(s,k*(w*.5-.04),y+.052,j*(d*.5+.008),.009,j);
  }
}
export function drip(s,x,y,z,length,w,p='celadon'){
  s.egg(p,x,y-length*.48,z,w,length*.54,.005,7,4);
  s.egg(p,x,y-length*.95,z+.001,w*1.12,w*1.4,.007,7,4);
}
