// 所有拼口都在窗台承托线的垂直平面内，y 向上，室外 +Z。
// r 为半净宽，b 为窗芯底，t 为平窗顶或拱脚，c 为双心拱圆心偏移。
// wall 为半墙厚。splay 仅向室内扩张。grid 为部件试排步距，非通行端口。
import {arc,pi,seq,signs} from './carve.mjs';
export const specs=[
  {id:'01',title:'铅条菱玻窗',r:.56,b:.14,t:1.34,wall:.10,grid:3,sill:.82,hinge:[.65,.3],limit:153},
  {id:'02',title:'石拱窄窗',r:.25,b:.16,t:1.18,c:.19,wall:.16,splay:.156,grid:2,sill:.55,hinge:[.34,.396],limit:143},
  {id:'04',title:'百叶窗',r:.665,b:.135,t:1.015,wall:.10,grid:2,sill:.91,hinge:[1.068,.375],limit:98},
  {id:'05',title:'挑出凸窗',r:.81,b:.14,t:1.315,wall:.10,grid:2.5,sill:.655},
  {id:'03',title:'铅条彩窗',r:.525,b:.16,t:1.17,c:.235,wall:.16,grid:3,sill:.372,hinge:[.617,.408],limit:149},
  {id:'06',title:'厂房高窗',r:.77,b:.115,t:2.025,wall:.10,grid:2.5,sill:.26,vent:[2.041,.26],limit:42}
].map(s=>Object.freeze({splay:0,cut:.049,...s}));
export const spec=id=>{
  const s=specs.find(x=>x.id===String(id).padStart(2,'0'));
  if(!s)throw RangeError('窗型 '+id);
  return s;
};
export const head=(s,d=0)=>s.c?s.t+Math.sqrt((s.r+d+s.c)**2-s.c**2):s.t+d;
// 右拱脚到拱尖，再到左拱脚。各级圈口有相同点数和分段。
export function brow(s,d=0,n=8){
  if(!s.c)return [[s.r+d,s.t+d],[-s.r-d,s.t+d]];
  const radius=s.r+s.c+d,theta=Math.acos(s.c/radius);
  const a=arc(-s.c,s.t,radius,0,theta,n);
  a[n][0]=0;
  return [...a,...a.slice(0,-1).reverse().map(([x,y])=>[-x,y])];
}
export function profile(s,d=0,n=8,floor=s.b-d){
  return [[-s.r-d,floor],[s.r+d,floor],...brow(s,d,n)];
}
export const withZ=(p,z)=>p.map(q=>[...q,z]);
export function opening(id) {
  const s=spec(id),p=profile(s,s.cut),q=profile(s,s.cut+s.splay,8,s.b-s.cut);
  return {origin:[0,0,0],outside:withZ(p,s.wall),inside:withZ(q,-s.wall),outerNormal:[0,0,1],
    innerNormal:[0,0,-1],spacing:s.grid,lift:s.sill,wall:2*s.wall,tip:head(s)};
}
export function border(b,dye,inner,outer,z0,z1,closed=true){
  const a=withZ(inner,z0),c=withZ(outer,z0),d=withZ(inner,z1),e=withZ(outer,z1);
  b.skin(dye,a,d,true,closed,.75);
  b.skin(dye,c,e,false,closed,.91);
  b.skin(dye,c,a,true,closed,.83);
  b.skin(dye,e,d,false,closed);
  if(!closed){
    b.face(dye,[c[0],e[0],d[0],a[0]]);
    b.face(dye,[c.at(-1),a.at(-1),d.at(-1),e.at(-1)]);
  }
}
export function band(b,s,dye,d0,d1,z0,z1,cut=false){
  const shape=cut?brow:profile;
  border(b,dye,shape(s,d0),shape(s,d1),z0,z1,!cut);
}
export function liner(b,s,wood='dark',bead='oak'){
  const o=opening(s.id),z=s.wall;
  const a=withZ(profile(s,.003),z+.002),d=withZ(profile(s,.003+s.splay,8,s.b-.003),-z-.003);
  // 内表朝向净空，外表封口到切墙边，面内没有假背板。
  b.skin(wood,o.inside,o.outside,false,true,.82);
  b.skin(wood,d,a,true);
  b.skin(bead,o.outside,a);
  b.skin(bead,o.inside,d,true);
  border(b,bead,profile(s,s.splay+.001,8,s.b-.005),profile(s,s.splay+.064,8,s.b-.064),-z-.03,-z-.001);
  border(b,wood,profile(s,s.splay+.012,8,s.b-.017),profile(s,s.splay+.03,8,s.b-.032),-z-.044,-z-.029);
  if(!s.c)for(const side of signs){
    b.block(wood,side*(s.r+.052),(s.b+s.t)/2,-z-.025,.045,s.t-s.b+.06,.038,.005);
    if(!b.far)for(const h of [s.b+.07,s.t-.07])
      b.pin('brass',side*(s.r+.052),h,-z-.046,.011,.006,6);
  }
}
export function casing(b,s,wood='oak',bead='ash',d=.106,z=.19){
  const {r,b:y,t,wall}=s;
  const h=t-y,mid=y+h/2;
  band(b,s,'dark',-.006,d+.017,wall-.004,wall+.028);
  for(const side of signs){
    b.block(wood,side*(r+d/2),mid,(z+wall)/2,d,h+d*.76,z-wall,.012,1);
    b.block(bead,side*(r+.006),mid,z-.006,.031,h+.01,.038,.005,1);
    b.block('dark',side*(r+d-.009),mid,z-.002,.012,h-.01,.017,.002);
    if(!b.far)for(const y0 of [y+.072,t-.072]){
      b.pin('iron',side*(r+d*.58),y0,z+.003,.018,.01,8);
      b.pin('brass',side*(r+d*.58),y0,z+.012,.009,.014,6);
    }
  }
  for(const side of signs){
    const k=side>0?t:y;
    b.block(wood,0,k+side*d*.49,(z+wall)*.5+.004,2*(r+d+.014),d,z-wall+.01,.011);
    b.block(bead,0,k+side*.008,z+.008,2*r+.028,.03,.032,.005);
  }
}
export function moulding(b,s,a='oak',d='dark',g='brass'){
  const z=-s.wall,r=s.r+s.splay;
  const from=(x,base=s.b-x)=>profile(s,s.splay+x,8,base);
  border(b,a,from(.053),from(.13),z-.073,z+.002);
  border(b,d,from(.032),from(.055),z-.08,z-.025);
  border(b,g,from(.069),from(.081),z-.084,z-.071);
  border(b,d,from(.115),from(.137),z-.088,z-.046);
  for(const side of signs){
    for(const y of [s.b+.007,s.t-.032]){
      const x=side*(r+.094);
      b.block(a,x,y,z-.087,.095,.11,.067,.01);
      if(!b.far){
        b.poly(g,[[x-.03,y],[x,y-.04],[x+.03,y],[x,y+.04]],z-.13,z-.117,.003);
        b.pin(d,x,y,z-.132,.009,.01,6);
      }
    }
  }
  if(!s.c)b.block(d,0,s.t+.112,z-.06,2*r+.327,.054,.142,.009);
}
export function rivet(b,x,y,z,r=.012,sign=1){
  if(b.far)return;
  b.pin('iron',x,y,z,r*1.45,.008,8);
  b.pin('worn',x,y,z+sign*.006,r,.013,6,.002);
}
export function studStrip(b,x,y,z,w,h,n,kind='copper',side=1){
  b.block(kind,x,y,z,w,h,.018,.003);
  if(!b.far)for(const i of seq(n,i=>i))rivet(b,x+w*((i+.5)/n-.5),y,z+side*.011,Math.min(.01,h*.25),side);
}
export function rosette(b,x,y,z,r,side=1,kind='brass'){
  const f=side>0?z:z-.009;
  b.pin('rust',x,y,z,r,.012,10,.001);
  if(!b.far){
    const p=seq(16,i=>[x+Math.sin(pi*i/8)*r*(i%2?.55:.9),y+Math.cos(pi*i/8)*r*(i%2?.55:.9)]);
    b.poly(kind,p,f-.002,f+.011);
    b.pin('worn',x,y,z+side*.012,r*.24,.018,6,.002);
  }
}
