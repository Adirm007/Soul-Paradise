// 尺度为格。卡口与器具靠局部装配，不引用固定地图或动作状态。
import {T,Kit,X,Y,Z,NX,NY,NZ,S,O,TAU,mul,steps,socket,polar,add,sub,at,circle,rect,unit,cross} from './kit.mjs';
export {T,Kit,X,Y,Z,NX,NY,NZ,S,O,TAU,mul,steps,socket,polar,add,sub,at,circle,rect,unit,cross};
export const dye=hex=>new T.Color('#'+hex).toArray();
export const tone={milk:dye('f6e0b6'),sand:dye('dda779'),red:dye('bd5c3c'),rust:dye('924336'),earth:dye('724539'),dark:dye('382637'),soot:dye('2b2331'),ash:dye('d0c2ad'),clay:dye('c47a56'),salt:dye('f7e7ca'),water:dye('6799ad'),sea:dye('558b8d'),blue:dye('426b89'),brass:dye('d8ac61'),linen:dye('c8a97e')};
export function moving(k,name,o,axis,angle,draw,delta=O){
 k.layer(name,q=>q.map(p=>sub(p,o),()=>draw(q)));
 const g=k.layers.at(-1);g.position.set(...o);
 g.userData.motion={axis,angle,origin:o,delta};
 return g;
}
export function ring(k,m,base,rad,h,wall=.018,c=1,n=14){
 const y=base[1],r=rad;
 const c1=mul(c,.7),c2=mul(c,1.12);
 k.spin(m,[[r-wall,0,c1],[r*.98,0,c],[r,h*.24,c],[r,h*.85,c2],[r*.98,h,c2],[r-wall,h,c],[r-wall,0,c1]],n,Math.PI/n,base);
}
export function vessel(k,m,base,profile,c=1,n=16){
 // 径高序列由圈足外缘向上到口沿，折回内壁和内底。
 k.spin(m,profile.map(([r,y,t=1])=>[r,y,mul(c,t)]),n,Math.PI/n,base);
}
export function pebble(k,m,base,w,h,d,t=1,n=7,slant=.09,profile=[[0,.71],[.4,1],[.86,.81],[1,.51]]){
 const edge=steps(n,i=>k.random(.83,1.11));
 const rings=profile.map(([y,r])=>steps(n,i=>{
   const a=i*TAU/n+.12*y;
   return add(base,[w*r*edge[i]*Math.sin(a)+h*slant*y,y*h,d*r*edge[i]*Math.cos(a)]);
 }));
 k.loft(m,rings,t,{tones:profile.map(([y])=>.58+.58*y)});
}
export function conduit(k,m,a,b,r,wall=.01,t=1,n=10){
 // 管心敞开，内外壁和两个环形断面均有实面。
 const axis=unit(sub(b,a)),q=Math.abs(axis[1])>.88?Z:Y,u=unit(cross(axis,q)),v=cross(axis,u);
 const section=(o,s)=>steps(n,i=>add(add(o,u,s*Math.cos(i*TAU/n)),v,s*Math.sin(i*TAU/n)));
 const rows=[section(a,r),section(b,r),section(b,r-wall),section(a,r-wall)];
 for(let j=0;j<4;j++)for(let i=0;i<n;i++){
   const h=(i+1)%n,s=rows[j],e=rows[(j+1)%4];
   k.face(m,[s[i],s[h],e[h],e[i]],[[i/n,0],[(i+1)/n,0],[(i+1)/n,.5],[i/n,.5]],mul(t,[1,1.16,.48,.91][j]));
 }
}
export function plank(k,x,y,z,w,d,h=.072,count=5,t=1){
 const width=d/count;
 for(let j=0;j<count;j++)k.block('oak',x,y-h/2,z-d/2+(j+.5)*width,w,h,width-.003,.004,t*(.87+.06*(j%4)),0);
}
export function stand(k,x,y,z,w,d,leg=.085,base=0,brace=true){
 for(const a of S)for(const b of S){
   const X=x+a*(w/2-leg*.5),Z=z+b*(d/2-leg*.5);
   k.block('oak',X,(y+base)/2,Z,leg,y-base,leg,.005,.82,1);
   k.block('iron',X,base+.046,Z,leg+.012,.045,leg+.012,.004,.78);
 }
 for(const s of S){
   const v=z+s*(d-leg)/2;
   k.block('oak',x,y-.053,v,w-leg,.091,leg*.91,.005,1);
   for(const t of S)k.bolt(x+t*(w/2-leg*.56),y-.051,v+s*(leg/2+.003),.013,[0,0,s],'iron');
 }
 if(brace)k.bar('oak',[x-w/2+leg*.63,base+.103,z-d/2+leg*.46],[x+w/2-leg*.63,y-.115,z-d/2+leg*.46],.067,.053,.005,.89);
}
export function bench(k,w=1.36,d=.76,h=.77){
 stand(k,0,h-.068,0,w-.1,d-.1);plank(k,0,h,0,w,d);
}
export function openBin(k,m,x,y,z,w,h,d,t=1,b=.033){
 k.block(m,x,y+b/2,z,w,b,d,.004,t);
 for(const s of S){
   k.block(m,x+s*(w-b)*.5,y+(h+b)/2,z,b,h-b,d,.004,mul(t,.87));
   k.block(m,x,y+(h+b)/2,z+s*(d-b)*.5,w-2*b,h-b,b,.004,t);
 }
}
export function laces(k,o,r,h,n=3){
 for(let j=0;j<n;j++)k.loop('rope',add(o,[0,h*j,0]),r,r,.009,.99,14,Y);
}
export function grip(k,a,b,r=.021,m='oak'){
 k.rod(m,a,b,r,1,9,r*.89);
 const q=at(a,b,.125);
 k.rod('iron',at(a,b,.07),q,r*1.19,.91,9);
}
export function net(k,origin,u,v,n,l,r=.006,breaks=false){
 // 每股绳落在交叉点处，上下交错。破口单独断股。
 const atUV=(i,j)=>add(add(origin,u,i/n),v,j/l);
 const normal=unit(cross(u,v));
 for(let i=0;i<=n;i++){
   const entry=steps(l+1,j=>add(atUV(i,j),normal,(i+j)%2?r*.52:-r*.52));
   if(breaks&&i>n*.3&&i<n*.68){
     const a=Math.floor(l*.32);k.pipe('rope',entry.slice(0,a+1),r,normal,4,.95);k.pipe('rope',entry.slice(a+2),r,normal,4,1);
   }else k.pipe('rope',entry,r,normal,4,1.05);
 }
 for(let j=0;j<=l;j++){
   const row=steps(n+1,i=>add(atUV(i,j),normal,(i+j)%2?-r*.52:r*.52));
   if(breaks&&j>l*.29&&j<l*.67){
     k.pipe('rope',row.slice(0,3),r,normal,4,.84);k.pipe('rope',row.slice(-3),r,normal,4,.84);
   }else k.pipe('rope',row,r,normal,4,.9);
 }
}
