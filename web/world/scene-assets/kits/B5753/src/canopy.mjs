// 叶群的像素稿、分层枝扇和针束。每片枝扇沿枝心折起，离开主轴后下垂。
// 不绕摄像机转向，反面沿材质相同的阈值裁边。透明区外扩叶色，避免黑边。
import {Paint,rand,field,ramp,tint,TAU,range,clamp,mod} from './pixel.mjs';
import {register} from './paints.mjs';
import {add,sub,scale,offset,unit,cross,dot,at,up,radial,color,plusY,rail,leaf,pick,clod,lerpColor} from './builder.mjs';
import {pi,span,blade,stalk} from './botany.mjs';
export const species={
  1:{name:'冷杉',h:4.71,rad:.188,bark:'oak.bark',tone:'#b1b1bf',cut:'spruce',canopy:'#38645b',young:'#7fa579',shadow:'#1c383e',lit:'#628866',joint:1},
  2:{name:'白桦',h:4.12,rad:.117,bark:'birch',tone:'#eee5dd',cut:'catkin',canopy:'#789450',young:'#ecd382',shadow:'#405938',lit:'#adc15b',joint:.79},
  3:{name:'老橡',h:3.78,rad:.34,bark:'oak.bark',tone:'#f2ddc5',cut:'lobes',canopy:'#47734e',young:'#a2b864',shadow:'#203440',lit:'#759651',joint:1.34},
  4:{name:'泉边柳',h:3.57,rad:.241,bark:'willow',tone:'#d7c9b8',cut:'wisp',canopy:'#527c56',young:'#cebb61',shadow:'#28463e',lit:'#8aab59',joint:.96},
  5:{name:'落叶松',h:4.66,rad:.139,bark:'scales',tone:'#d1afa1',cut:'larch',canopy:'#bc822c',young:'#f0c157',shadow:'#744637',lit:'#f6b144',joint:.88},
  6:{name:'伞冠松',h:4.13,rad:.177,bark:'scales',tone:'#f4cfac',cut:'stonepine',canopy:'#315657',young:'#8fad6c',shadow:'#223444',lit:'#62906a',joint:1.05},
  7:{name:'扭干山榆',h:3.87,rad:.245,bark:'oak.bark',tone:'#d9c3ba',cut:'saw',canopy:'#8e6839',young:'#edaf48',shadow:'#4a3241',lit:'#c98d38',joint:1}
};
function birchBark(){
  const r=rand(809),p=new Paint(72,96);
  const pal=ramp('322936 483844 655556 9c8580 c1b3a0 c9c5bc e7ddcb f5eed8 fcf8ea');
  p.fill((x,y)=>{
    const v=field(x/18,y/4,13,4,24),v2=field(x/6,y/2,3,12,48);
    return pal[clamp(Math.round(4.4+v*2.84+.97*v2),4,8)];
  });
  for(let i=0;i<163;i++){
    const x=r(0,72),y=r(0,96),l=r(1,8),s=r(-.112,.092),v=i%6===0?2:4;
    p.dash(x,y,x+l,y+s*l,pal[v],r(.49,1));
    if(i%4===0)p.dash(x+1,y+1,x+l*.68,y+s*l+1,pal[8]);
  }
  for(let i=0;i<23;i++){
    const x=r(0,72),y=r(0,96),v=r(1.7,8.3);
    p.oval(x,y,v,r(.8,1.85),pal[2]);
    p.dash(x-v*.67,y,x+v*1.35,y+.4,pal[0]);
    p.dash(x-v*.95,y+1,x+v*.36,y+1,pal[7]);
    if(i%4===0){
      p.oval(x,y-1.6,v*.52,2.4,pal[1]);
      p.dash(x-v*.64,y-3,x-v*.11,y,pal[0]);
      p.oval(x,y-.83,v*.296,.74,pal[3]);
    }
  }
  return p;
}
function scales(willow){
  const w=96,h=96,r=rand(willow?381:941),p=new Paint(w,h,willow?'#392c31':'#48272a');
  const shades=ramp(willow?'2d2831 3d2d31 54443b 634c3b 716249 796449 a28a63':'3a2731 532b2c 693b2d 844530 98573a b57642 d4995a');
  const m=willow?24:12;
  for(let i=0;i<m;i++){
    const x=i*w/m,sy=r(0,h),a=willow?.38:.08;
    const X=y=>x+a*11*Math.sin(y*TAU/h*2+i*.26)+a*4*Math.cos(4*y*TAU/h-i*.18);
    for(let j=0;j<(willow?4:9);j++){
      const dy=h/(willow?4:9),y=sy+j*dy+r(-2,1),k=~~r(2,6);
      for(let l=1;l<dy+2;l++){
        const dx=X(y+l),s=Math.min(w/m*.557,1+.69*Math.min(l,dy-l+2));
        p.dash(dx-s,y+l,dx+s-1,y+l,shades[k]);
        if(l<dy-1)p.px(dx-s+1,y+l,shades[Math.min(6,k+1)]);
        if(l%5===2)p.px(dx+s-1,y+l,shades[1]);
        if(l===3||l===4)p.px(dx+.7,y+l,shades[k-1]);
      }
    }
  }
  return p;
}
const leaves=ramp('656877 707774 889082 9b9c80 a6b095 bec59b ccd39f dadea8 e5ecbe fbf0ba fff7d7');
function sprig(p,x,y,endX,endY,width,k,lobed=false){
  const dx=endX-x,dy=endY-y,len=Math.hypot(dx,dy)||1,c=leaves[clamp(k,0,10)];
  for(let i=0;i<=Math.ceil(len);i++){
    const u=i/Math.ceil(len),b=width*Math.pow(Math.sin(pi*u),.72)*(lobed&&i%3===1?.59:1);
    const x0=x+u*dx,y0=y+u*dy;
    p.dash(x0+dy*b/len,y0-dx*b/len,x0-dy*b/len,y0+dx*b/len,c);
    if(i%4!==3)p.px(x0+dy*b/len,y0-dx*b/len,leaves[clamp(k+2,0,10)]);
    if(i%3!==1)p.px(x0,y0,leaves[clamp(k-1,0,10)]);
  }
}
// 透明边界的 RGB 延续相邻枝叶。阈值与 mip 下采样分开，避免转镜重新抖动。
function bleed(p){
  for(let pass=0;pass<3;pass++){
    const s=p.data.slice();
    for(let y=0;y<p.h;y++)for(let x=0;x<p.w;x++){
      const i=4*(y*p.w+x);
      if(s[i])continue;
      for(const j of [i+4,i-4,i+4*p.w,i-4*p.w]){
        if(s[j]){p.data.set(s.subarray(j,j+3),i);break;}
      }
    }
  }
  for(let j=0;j<p.data.length;j+=4)if(!p.data[j])p.data.set([174,176,153],j);
  return p;
}
function needles(k){
  const p=new Paint(48,48,null,false),r=rand(503+k*71);
  const path=t=>[23.5+Math.sin(t*6)*1.3,t*43+1];
  for(let i=0;i<42;i++){
    const [x,y]=path(i/42);
    p.dash(x-.76,y,x+.76,y,'#9d865e');
  }
  const pairs=k===5?7:k===1?9:10;
  for(let j=0;j<pairs;j++)for(const sign of [-1,1]){
    const t=(j+r(.12,.66))/(pairs+1),[x,y]=path(t),w=(1-.67*t)*r(14,21)*(k===5?.782:1);
    const u=x+w*sign,v=y+Math.min(10,(1-t)*r(6,13)),c=~~r(3,7);
    p.dash(x,y,u,v,leaves[c-2]);
    const rays=k===5?5:6;
    for(let i=0;i<rays;i++){
      const z=i/rays,a=x+(u-x)*z,b=y+(v-y)*z;
      for(const s of [-1,1]){
        const dx=sign*r(1.5,5.3),dy=k===5?r(.4,4.2):s*r(1.2,2.3);
        const tone=clamp(c+~~r(-3,2)+~~(t*3),1,10);
        if(k===5||i%2)p.dash(a,b,a+dx,b+dy,leaves[tone]);
        else sprig(p,a,b,a+dx,b+dy,k===6?1.04:.55,tone);
      }
    }
  }
  for(let i=-2;i<=2;i++)sprig(p,24,38,24+i*1.7,46-Math.abs(i),1.19,8);
  return bleed(p);
}
function scatterLeaves(id){
  const p=new Paint(40,48,null,false),r=rand(721+id*9),count=id===3?11:8;
  const root=[19.5,1];
  for(let j=0;j<count;j++){
    const q=j/(count-1),x=20+Math.sin(j*3.78)*14*(1-.57*q),y=8+q*31;
    p.dash(...root,x,y,'#7f705b');
    for(let k=0;k<6;k++){
      const a=1.8*k+j,s=r(4,9),dx=x+Math.sin(a)*s,dy=y+Math.cos(a)*s;
      sprig(p,x,y,dx,dy,id===2?1.56:id===4?.98:2.7,clamp(~~r(1,8)+~~(3*q),0,10),id===3||id===7);
    }
    root[0]=20+(x-20)*.13;root[1]=y-3;
  }
  return bleed(p);
}
function clusters(id){
  const r=rand(321+id*17),w=48,p=new Paint(w,w,'#84816e');
  for(let i=0;i<178;i++){
    const x=r(0,w),y=r(0,w),k=clamp(~~(field(x/8,y/8,61,6,6)*6+r(-1,4)),1,8),angle=r(-2,2);
    const d=id===2?3.3:id===4?5:4.1;
    const dx=x+Math.sin(angle)*d,dy=y+Math.cos(angle)*d;
    sprig(p,x,y-.8,dx,dy-.8,id===4?1.2:2.63,k-1);
    sprig(p,x,y,dx,dy,id===4?.88:id===2?1.36:2.18,k+1,id===3||id===7);
  }
  return p;
}
register('birch',birchBark);register('scales',()=>scales(false));register('willow',()=>scales(true));
for(const [key,sp] of Object.entries(species)){
  const id=Number(key);
  register(sp.cut,()=>[1,5,6].includes(id)?needles(id):scatterLeaves(id),{edge:true,cut:id===5?.24:.36});
  if(![1,5].includes(id))register('mass'+id,()=>clusters(id));
}

// 沿弧形支枝的左右翼取整张针束（或小叶片）纹理。主脉有纵曲率，横向有折角。
export function spray(p,b,t,width,light,m,r,opt={}){
  const d=unit(sub(t,b)),ref=Math.abs(dot(d,up))>.95?radial(r(0,TAU)):up;
  const a=unit(cross(d,ref)),fold=unit(cross(a,d)),bias=opt.roll??r(-.56,.56);
  const side=add(scale(a,Math.cos(bias)),scale(fold,Math.sin(bias)));
  const arch=unit(cross(side,d)),mid=offset(at(b,t,.51),arch,width*(opt.arch??.21));
  const rows=[b,mid,t],colors=[color(light,.46),light,color(light,1.36)];
  const points=rows.map((o,i)=>{
    const w=width*[.78,1,.76][i];
    return [offset(offset(o,side,-w),arch,-w*.28),o,offset(offset(o,side,w),arch,-w*.41)];
  });
  for(let i=0;i<2;i++)for(let j=0;j<2;j++){
    const q=points[i],z=points[i+1],l=colors[i],u=colors[i+1];
    p.quad(q[j],q[j+1],z[j+1],z[j],[l,l,u,u],m,
      [[.5*j,.5*i],[.5*(j+1),.5*i],[.5*(j+1),.5*(i+1)],[.5*j,.5*(i+1)]]);
  }
}
export function cone(p,o,size,id,r){
  const k=id===5?1:.95;
  clod(p,o,[size*.53,size*k,size*.53],'#c28b4c',r,
    {n:5,profile:[[-1,.23],[-.54,.89],[.27,1],[.73,.68],[1,.34]],mat:'husk',rough:.07});
}
// 在一个真实主枝上长出左右交错的小枝，留出冠内负形和可辨的顶梢。
export function frond(ctx,path,size,shade=1,terminal=false){
  const {l,sp,id,far}=ctx;
  const a=path[0],m=path[1],b=path.at(-1),tangent=unit(sub(b,a));
  const r=rand(ctx.seed+Math.trunc(3631*b[0]+1049*b[1]+7297*b[2]));
  let normal=unit(cross(tangent,up));
  if(Math.hypot(...normal)<.1)normal=radial(r(0,TAU));
  const point=t=>t<.5?at(a,m,2*t):at(m,b,t*2-1);
  const n=id===5?4:5;
  for(let j=0;j<n;j++){
    const t=(j+r(.02,.25))/n,o=point(t),width=size*(1-t*.57)*r(.86,1.21);
    for(const d of [-1,1]){
      const q=point(Math.min(1,t+(id===5?.18:.272)));
      const tip=offset(plusY(q,width*r(id===5?.077:-.58,id===5?.73:.26)),normal,d*width);
      const col=lerpColor(sp.shadow,t>.47?sp.lit:sp.canopy,.47+.46*t);
      spray(l,o,tip,width*(far&&id!==5?.576:.537),color(col,shade*r(.82,1.46)),sp.cut,r);
    }
  }
  const tip=offset(b,tangent,.41*size);
  spray(l,point(.58),plusY(tip,id===5?.31*size:0),size*.52,color(sp.lit,shade*1.19),sp.cut,r);
  if(!far&&(id===1||terminal)){
    for(let j=0;j<3;j++){
      const q=point(j*.23+.24);
      spray(l,q,offset(plusY(q,size*r(.33,.69)),tangent,size*.53),size*.31,color(sp.young,shade*.69),sp.cut,r);
    }
  }
}
// 偏心截面堆叠成连续叶群，冠底收尖，冠顶破开。透缝来自枝丛的实际间距。
function lobe(ctx,o,rx,ry,rz,c,spokes){
  const {id,l,r}=ctx,n=spokes,seed=r(0,TAU);
  const ray=range(n,i=>r(.779,1.19)+.085*Math.cos(3*TAU*i/n+seed));
  const rows=[[-.62,.613],[.013,1],[.639,.726]],levels=[.391,.794,1.17];
  const rings=rows.map(([h,s],j)=>range(n,i=>{
    const a=TAU*i/n+seed+j*.219;
    return add(o,[rx*Math.sin(a)*ray[i]*s,ry*(h+r(-.226,.21)),rz*Math.cos(a)*s*ray[i]]);
  }));
  const mat='mass'+id,lo=add(o,[rx*.124,-ry,rz*.081]),hi=add(o,[-rx*.079,ry,rz*.107]);
  // 选择法向绝对值最大的分量作投影轴，避免叶团近竖直处拉出条纹。
  const uv=ps=>{
    const a=cross(sub(ps[1],ps[0]),sub(ps[2],ps[0])).map(Math.abs);
    const key=a.indexOf(Math.max(...a)),u=(key+1)%3,v=(key+2)%3;
    return ps.map(pt=>[pt[u]*1.11,pt[v]*1.11]);
  };
  for(let i=0;i<n;i++){
    const j=(i+1)%n,pt=[rings[0][j],rings[0][i],lo],end=[rings[2][i],rings[2][j],hi];
    l.face(mat,pt,[color(c,.48),color(c,.48),color(c,.291)],uv(pt));
    l.face(mat,end,[color(c,1.13),color(c,1.13),color(c,1.24)],uv(end));
    for(let k=1;k<=2;k++){
      const a=rings[k-1],b=rings[k],fs=[a[i],a[j],b[j],b[i]];
      const d=color(c,levels[k-1]*r(.87,1.19)),t=color(c,levels[k]*r(.89,1.16));
      l.face(mat,fs,[d,d,t,t],uv(fs));
    }
  }
}
export function tuft(ctx,o,s,c=null,angle=0,scaleY=1){
  const {id,l,sp,far}=ctx;
  const seed=ctx.seed+Math.trunc(o[0]*2933)+Math.trunc(o[1]*3727)+Math.trunc(o[2]*1321);
  const r=rand(seed),h=s*(id===2?.74:id===4?.55:id===6?.53:.841)*scaleY;
  const base=c??color(pick(r,[sp.canopy,sp.canopy,sp.lit]),r(1.16,1.83));
  // 远景保留末端簇的位置和外缘枝扇，减少内层截面。
  lobe({...ctx,r:rand(seed+487)},o,s*(far?.949:.819),h*(far?1.04:.95),s*(far?.967:.771),base,far?5:8);
  const n=id===3||id===6?8:id===4?5:6;
  for(let j=0;j<n;j++){
    const r=rand(seed+7561*j);
    const a=angle+j*2.3999,t=r(.58,.941),y=h*r(-.345,.41);
    const q=span(o,a,s*t,y),w=s*r(.279,.568);
    const shade=lerpColor(base,sp.young,.141+Math.max(0,y/s*.71));
    if(!far&&j%2===0)lobe({...ctx,r:rand(seed+j*889)},q,w,h*.59,w*1.05,color(shade,.996),5);
    const end=span(q,a+r(-.27,.27),s*r(.32,.69),h*r(-.46,.84));
    spray(l,span(o,a,s*.362,y*.61),end,s*(far?.648:.547),color(shade,r(.76,1.51)),sp.cut,r);
    if(!far&&j%2===1){
      const e=span(q,a+.76,s*.31,h*r(.49,1.13));
      spray(l,q,e,.37*s,color(sp.lit,r(.89,1.82)),sp.cut,r);
    }
  }
  for(let i=0;i<(far?2:4);i++){
    const a=angle+i*2.39;
    spray(l,span(o,a,.11*s,h*.24),span(o,a,s*.68,h*r(.93,1.47)),.453*s,
      color(sp.lit,r(1.04,2.08)),sp.cut,r);
  }
}
export function weep(ctx,b,len,a,size,dim=false){
  const {l,w,sp,far}=ctx;
  const r=rand(ctx.seed+Math.trunc(3859*b[0]+1151*b[1]+7411*b[2]));
  // 三个稀疏叶序。长枝垂直落下，叶片依据实际落差转折。
  const phase=r(0,TAU),pt=t=>span(b,a,size*(.15+1.53*t)*Math.sin(2.31*t+phase)*t+.151*Math.sin(2.59*t),-len*t);
  const n=far?Math.max(3,Math.ceil(len/.395)):Math.max(5,Math.ceil(len/.184));
  rail(l,range(n+1,i=>pt(i/n)),range(n+1,i=>.0069-.0044*i/n),dim?'#584e35':'#8c7939','chalk',3,{base:false,tip:false});
  for(let i=0;i<n;i++){
    const t=i/n,phi=i*2.399+a,q=pt(t),tone=dim?sp.shadow:i%4===0?sp.young:sp.canopy;
    const end=span(pt((i+1)/n),phi,size*r(.48,1.27),-size*r(.49,1.54));
    spray(l,q,end,size*(far?1.3:.823),color(tone,r(.87,1.75)),sp.cut,r);
    if(!far){
      const z=span(q,phi+2.78,size*.69,-.16);
      leaf(l,q,z,size*.151,color(sp.lit,r(.8,1.64)),radial(phi),.26,'leaf');
    }
  }
}
