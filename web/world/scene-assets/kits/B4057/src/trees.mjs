import {Pen,anchor,add,at,scale,sub,unit,offset,up,radial,color,tube,clod,group,leaf,fan} from '../../B31/src/builder.mjs';
import {TAU,range,rand,clamp} from '../../B31/src/pixel.mjs';
import {finish,species,tuft,berry,blade,fruitR,crystal,frond,crozier} from './leaves.mjs';
const {sin,cos,PI,abs,max,min}=Math, O=[0,0,0],Y=(o,h)=>offset(o,up,h),go=(o,a,d,h=0)=>add(o,radial(a,d,h));
const dims={
 // 分冠高度、主半径、舒展半径、上扬量、骨枝数
 8:[3.78,.281,1.58,.14,15], 9:[1.33,.129,1.12,.38,9],10:[1.55,.174,1.26,.55,8],
 11:[1.87,.206,1.43,.13,12],12:[1.39,.19,1.2,.24,8],13:[2.58,.35,1.95,.47,11],
 14:[3.56,.189,1.99,.03,13],15:[1.27,.08,1.02,.68,7],16:[2.82,.523,.92,.41,8],
 17:[2.84,.255,1.27,.75,6],18:[1.56,.105,1.17,.67,7],19:[3.02,.302,1.37,.31,14],
 20:[2.95,.186,1.58,.43,8],21:[2.66,.188,1.49,.43,10],22:[4.39,.172,.772,.75,15],
 23:[1.31,.232,1.61,.18,8],24:[1.86,.164,1.05,.5,7]
};
export const plug=[.052,.038,.06,.041];
function bark(c,path,radii,opts={}){
 return tube(c.w,path.map((p,i)=>[...p,radii[i]]),c.wood,{n:radii[0]>.14?10:radii[0]>.057?7:5,mat:'oak.bark',
  u:clamp(radii[0]*4.2,.085,2.3),tip:'oak.end',...opts});
}
function callus(c,o,a,w,len,tilt=.28){
 const pt=go(o,a,len,tilt*len);
 bark(c,[o,go(o,a,len*.8,len*tilt*.8),pt],[w*1.13,w,w*.85],{n:8});
 return pt;
}
function tendril(c,o,a,h,tint=0x877856){
 const path=range(7,i=>[...go(o,a+.23*i,.053*sin(i*.92),-h*i/6),.013-i*.0015]);
 tube(c.f,path,tint,{n:4,mat:'willow'});
 return path;
}
function hook(c,name,o,normal=[0,-1,0]){
 const n=(c.hooks[name]??0)+1;c.hooks[name]=n;
 return anchor(c.root,name+'.'+n,o,normal);
}
function bob(c,o,fruit,hue,drop=.17){
 tube(c.f,[[...o,.008],[...Y(o,-drop),.005]],0x75512e,{n:4,mat:'willow'});
 berry(c.f,Y(o,-drop),fruit,hue);
}
function harvest(c,o,a,i,s){
 const {id,f}=c,r=rand(Math.floor(c.r()*19000)+191);
 const tip=go(o,a,s*c.pal[3]*(id===9?1.49:1.12),id===9?.081:-.012);
 if([9,19,23].includes(id))bark(c,[o,tip],[.018,.007]);
 if(id===8&&i%3===1)for(let j=-1;j<=1;j++)tendril(c,go(o,a+PI/2,.068*j),a,r(.27,.66),0x849580);
 if(id===9&&i%3===0)for(let j=0;j<3;j++){
    const b=go(tip,a+j*2.1,.049);
    bark(c,[tip,b],[.009,.006]);bob(c,b,.049,0xff371b,.087+j*.021);
 }
 if(id===10){
   const z=go(o,a,s*.641,-s*.13);
   bark(c,[o,go(o,a,s*.44,.041),z],[.032,.019,.011]);
   blade(f,z,a+.82,.143,.081,.069,0xb0c357);
   hook(c,'fruit',z);
   bob(c,z,fruitR,i%3?0xd8471a:0xef9825,.09);
   if(i%3===1){
     const second=go(z,a+PI/2,.167,.04);
     bark(c,[z,second],[.011,.008]);bob(c,second,fruitR,0xf0b52d,.07);
   }
 }
 if(id===15)for(let j=0;j<3;j++){
   const b=go(o,a+j*.5,.24,.22);
   tube(f,[[...o,.009],[...b,.006]],0xdce2c0,{n:4,mat:'willow'});
   for(let k=0;k<4;k++)berry(f,go(b,a+k*2,.041,-k*.039),.023,k%2?0xedb5a4:0xffe8d7);
 }
 if(id===18){
   const flower=i%2===0,pt=go(o,a,.14,flower?.38:-.21);
   tube(f,[[...o,.018],[...pt,.009]],0x8e753b,{mat:'willow',n:4});
   hook(c,flower?'corymb':'elderberry',pt,flower?up:[0,-1,0]);
   for(let j=0;j<(c.far?4:10);j++){
     const b=go(pt,j*2.4,.047*Math.sqrt(j+1),flower?r(.061,.089):r(-.09,-.04));
     tube(f,[[...pt,.004],[...b,.003]],0xaa7950,{n:3,mat:'willow'});
     berry(f,b,flower?.056:.043,flower?0xffeab8:0x493256,flower?.47:1.1);
   }
 }
 if(id===19&&i%4===1){bob(c,tip,.042,0xb21d31,.12);bob(c,go(tip,a,.092),.033,0xe63128,.084)}
 if(id===20){
   for(let k=0;k<2;k++){
     const b=go(go(o,a,.247*s),a+PI/2,.16*k),h=r(.77,1.14)*s;
     bark(c,[o,b],[.013,.007]);
     const vine=tendril(c,b,a,h,0x818574);
     for(let j=1;j<=6;j++)for(let m=0;m<2;m++){
       const z=vine[j],v=a+j*2.4+m*PI;
       blade(f,z,v,(.21-.023*j)*s,-.145*s,.058*s,j<5?0xa681b0:0xe9bad0);
     }
   }
 }
 if(id===21){
   const b=Y(o,-.21);tube(f,[[...o,.006],[...b,.003]],0xac6434,{n:4});
   for(const k of [-1,1]){blade(f,b,a+k*1.28,.107,-.086,.045,0xf8ad56);berry(f,go(b,a+k*1.28,.022),.024,0xca5023)}
 }
 if(id===23){
   const b=go(tip,a,-.107,-.127);bark(c,[tip,b],[.033,.012]);
   for(const k of [0,1])berry(f,go(b,a+k*2.1,.065,-.075),.072,k?0x693853:0x8d524c,1.35);
   blade(f,Y(b,.075),a,.31,.08,.15,0x7ba455);
 }
}
function claw(c,o,a,size){
 const {id,w,wood}=c,peat=id===8;
 const q=go(o,a,size*.24,-o[1]*.43),x=go(o,a-.2,size*.65,.064-o[1]),end=go(o,a+.12,size,.026-o[1]);
 bark(c,[o,q,x,end],[size*.17,size*.145,size*.079,size*.018],{n:6});
 if(id===13||id===17||id===19){
   const lower=[o,[q[0],.036,q[2]],x],upper=[Y(o,size*.52),Y(q,size*.32),Y(x,.017)];
   for(const sign of [-1,1]){
     const row=lower.map(p=>go(p,a+1.57,.047*sign));
     for(let j=0;j<2;j++)w.quad(row[j],row[j+1],upper[j+1],upper[j],wood,'oak.bark',[[0,0],[.42,0],[.42,.31],[0,.55]]);
   }
 }
 if(peat){
   const h=c.r(.22,.54);
   tube(w,[[...x,.101],[...Y(x,.102),.083],[...Y(x,.13),.074],[...go(x,a,.029,h),.041],[...go(x,a,.05,h+.041),.017]],wood,
    {n:7,mat:'oak.bark',u:.27,ringTint:[0x455156,0x576662,0xe2c794,wood,wood]});
 }
 if(id===22)for(let k=1;k<=3;k++){
   const b=at(x,end,k/3);
   bark(c,[b,Y(b,.17+k*.062)],[.022,.008]);
   for(let j=0;j<3;j++)blade(c.f,Y(b,.094*j+.044),j*2.45,.11,.108,.052,0xb1cc93);
 }
}
function bleached(c,b,a,w){
 // 沿卷边展开，不用环形封口
 const pts=range(11,i=>go(Y(b,w*i*.05),a+.2,w*(.3+sin(i*.69)*.75),w*cos(i*.69)));
 for(let j=1;j<pts.length;j++){
   const side=p=>go(p,a+PI/2,1.4*w);
   c.w.quad(pts[j-1],pts[j],side(pts[j]),side(pts[j-1]),j<5?0xe7a672:0xffcf8f,'willow');
 }
}
function specialBole(c,points,w,h) {
 const {id,wood,r}=c;
 if(id===8){
  // 水线缠绕实际锥面
  const ht=.157,foot=points[0],next=points[1],s=ht/(next[1]-foot[1]);
  const ring=at(foot,next,s),rad=w*(1.84-.85*s);
  tube(c.w,[[...Y(ring,-.024),rad*1.08],[...ring,rad*1.06],[...Y(ring,.028),rad*1.045]],0xbcb991,{n:10,mat:'willow',cap:false,ringTint:[0x526461,0x788879,0xe7d59f]});
 }
 if(id===14||id===11){
   for(let j=0;j<points.length-1;j++)for(let i=1;i<=4;i++){
     const p=at(points[j],points[j+1],i/4),a=(i+4*j)*2.4;
     if(id===14){
       const v=unit(sub(points[j+1],points[j])),rad=w*(1.12-j*.054);
       tube(c.w,[[...offset(p,v,-.044),rad],[...p,rad*1.08],[...offset(p,v,.018),rad*.93]],0xdeab73,{n:9,mat:'oak.bark',cap:false,ringTint:[0x68412b,color(0xffdfad,2.3),0xf5c784]});
     }else for(let k=0;k<3;k++){
       const t=a+2.1*k;callus(c,p,t,w*.46,w*1.44,.52);
     }
   }
 }
 if(id===20||id===19){
   for(let k=0;k<3;k++){
    const path=range(37,i=>{
      const t=i/36*(points.length-1),j=min(Math.floor(t),points.length-2),p=at(points[j],points[j+1],t-j);
      return [...go(p,k*2.1+t*2.12,w*(1.08-.107*t)),w*(k===0?.19:.13)];
    });
    tube(c.w,path,k===0?0x60452b:0x977548,{n:5,mat:'willow'});
   }
 }
 if(id===21)for(let i=0;i<8;i++){
   const j=i%3,a=i*2.4;
   bleached(c,go(at(points[j],points[j+1],.48),a,w*.83),a,w*.49);
 }
 if(id===16){
   for(let j=0;j<8;j++){
     const a=TAU*j/8;
     const path=points.map((q,k)=>[...go(q,a+.09*sin(j+k),w*[1.07,1.22,1.18,.78,.5,.38][k]),w*[.048,.064,.083,.068,.029,.012][k]]);
     tube(c.w,path,0xc09a70,{n:5,mat:'willow'});
   }
 }
}
function principal(c,h,w,lean) {
 const {id,dead,k,r}=c;
 const tilt=id===14?.74:id===12?1.15:id===22?.03:.17;
 const pts=range(6,j=>{
   const t=j/5,wind=lean*t**1.36;
   return [wind+tilt*(id===12?sin(t*1.81):id===14?sin(t*3)-t*.72:sin(t*5))+.054*sin(t*11),h*(id===12?t**1.56:t),.12*sin(t*4.7)+t*r(-.076,.076)];
 });
 let radii=[1.38,1,.9,.73,.52,.31];
 if(id===8)radii=[1.84,.99,.84,.67,.48,.26];
 if(id===16)radii=[1.07,1.22,1.18,.78,.5,.38];
 if(id===11||id===14)radii=[1.25,1,.92,.88,.83,.76];
 const hollow=[13,17,19].includes(id);
 if(hollow) {
   // 两片弯曲木肋在树腰相接。榕树通孔，另两种在后侧有腐朽内壁。
   for(const sign of [-1,1]){
     const pieces=[pts[0],at(pts[0],pts[1],.51),pts[1],at(pts[1],pts[2],.51),pts[2],pts[3]];
     const limb=pieces.map((p,j)=>add(p,[sign*w*[.98,1.06,1.16,.96,.59,.18][j],0,sign*w*sin(j*1.1)*.37]));
     bark(c,limb,[.91,.84,.64,.61,.68,.67].map(a=>w*a),{n:9});
     for(let i=-1;i<=1;i++)claw(c,at(limb[0],limb[1],.75),sign*(1.57+i*.96),w*r(2.47,3.5));
   }
   if(id!==13){
     const walls=pts.slice(0,4).map((v,i)=>add(v,[0,0,-w*(i===3?.22:.94)]));
     tube(c.w,walls.map(p=>[...p,w*1.08,w*.27]),id===17?0x271e2a:0x4b3134,{n:9,mat:'B4057.char',axis:[1,0,0]});
   }
   bark(c,pts.slice(3),[.82,.51,.26].map(x=>x*w));
 }else{
   bark(c,pts,radii.map(x=>x*w),{base:true,axis:[0,0,1],n:10});
   for(let j=0;j<(id===8?9:id===22?2:6);j++)claw(c,at(pts[0],pts[1],id===12?.8:.37),j*2.4,max(.31,w*r(2.53,4.27))*(id===16?.61:id===22?2.1:1));
 }
 specialBole(c,pts,w,h);
 if(dead)for(let i=0;i<4;i++){
   const a=i*2.4,b=go(pts[5],a,w*.18);
   bark(c,[b,go(b,a,w*.19,r(.14,.34))],[w*.117,.004]);
 }
 return pts;
}
function forkedCoral(c,o,a,size,depth){
 const t=go(o,a,size*.5,size*.79);
 bark(c,[o,go(o,a-.11,size*.28,size*.31),t],[size*.245,size*.171,size*.125],{ringTint:[c.wood,0xffa1a7,0xffc8a4]});
 if(depth>0)for(const s of [-1,1])forkedCoral(c,t,a+s*c.r(.62,1.12),size*c.r(.59,.78),depth-1);
 else if(!c.dead)for(const s of [-1,0,1])crystal(c,t,a+s*1.31,size*(s===0?1.23:.91),s===0?.21:.76);
}
function limb(c,origin,a,L,H,w,i,size,kind=0){
 const {id,r,f,dead,far}=c,hard=dead||id===17&&i>1;
 let elbow=go(origin,a-.22,L*.37,H*.61),joint=go(origin,a+.08,L*.73,H*.91),end=go(origin,a,L,H);
 if(id===10||id===18||id===23){
    elbow=go(origin,a+.17,L*.32,H*.76+.15);joint=go(origin,a-.065,L*.77,H+.17);
 }
 if(id===8||id===12||id===19){elbow=go(origin,a-.12,L*.41,H*.47-.09);joint=go(origin,a+.09,L*.77,H*.94-.042)}
 if(id===24){forkedCoral(c,origin,a,size*(.38+L*.27),dead?1:2);return}
 if(hard)end=at(joint,end,.33);
 bark(c,[origin,elbow,joint,end],[w,w*.74,w*.41,w*(hard?.244:.135)],{n:w>.075?7:5});
 if(id===10||id===23||id===17){
    const q=callus(c,elbow,a-.92,w*.52,w*1.46,.66);
    if(id===23)tube(c.w,[[...q,.013],[...Y(q,-.104),.008]],0xffedce,{n:5,mat:'fruit'});
 }
 if(id===13&&!hard&&i%2===0&&!kind){
    const pt=at(joint,end,.28);
    for(let t=0;t<3;t++){
      const y=t===0?.019:pt[1]*r(.22,.69);
      const rad=t===0?.051:.019;
      const p=go(pt,a+t*1.16,.093,y-pt[1]);
      bark(c,[pt,go(pt,a+.62*t,.12,-.33),Y(p,.1),p],[rad*1.7,rad,rad*.81,rad*(t===0?1.55:.29)]);
    }
 }
 const density=id===9||id===15?4:id===16?1:2;
 for(let k=0;k<density;k++){
   const t=a+(k%2?-1:1)*r(.65,1.41),b=k%2===0?elbow:joint;
   const m=go(b,t,L*(.25+.061*k),size*r(.054,.31));
   const q=go(m,t+.24,L*r(.09,.22),size*r(-.04,.17));
   bark(c,[b,m,q],[w*.52,w*.31,w*.089],{base:false});
   if(id===9||id===15||id===19){
    for(const s of [-1,1])callus(c,m,t+s*1.11,.015,.11,.67);
   }
   if(!hard){
     const shade=kind===2?.50:r(.61,.93);
     if(!far||k===0)tuft(c,q,t,size*(id===17?.53:id===9?.56:id===10?.86:.72),shade);
     else r();
   }
 }
 if(hard)return;
 tuft(c,end,a,size,kind===2?.54:r(.91,1.19));
 if(id===18||id===10||id===23||id===9||id===20||id===15||id===21||id===19||id===8)harvest(c,end,a,i,size);
}
function crown(c,pts,h,w,L,H,N,scale,lean){
 const {r,id,dead,k}=c;
 const t=pts.at(-1),palm=id===14||id===11,shrubs=id===15||id===18||id===9;
 const tiered=[8,22,19].includes(id),side=k===3;
 const sockets=[t,pts[3],pts[4],pts[4]];
 if(palm){
   for(let i=0;i<N;i++){
    const a=i*2.4+(side?.4:0),d=r(.71,1.08)*(1-i/N*.24);
    const h0=-.44+.97*i/N;
    if(!dead)frond(c,t,a,L*d*(side&&sin(a)<0?.29:1),h0);
    else callus(c,t,a,w*.41,d*.52,h0);
    if(i<6&&id===14&&!dead)frond(c,Y(t,-.081),a+.2,L*.38,-1.27,true);
   }
   if(id===11&&!dead)for(let j=0;j<3;j++)crozier(c,t,j*2.4,r(.61,1.02)*scale);
   if(id===14&&!dead)for(let j=0;j<3;j++)berry(c.f,go(t,j*2.4,w*1.19,-.14),.124,0x936231,1.33);
   sockets.fill(t);
 }else{
   for(let i=0;i<N;i++){
     const f=i/(N-1),a0=i*2.39996+r(-.16,.16);
     let a=side?1.61+1.25*sin(a0):a0;
     if(id===12)a=1.44+1.15*sin(a0);
     const z=shrubs?(.08+.91*f):id===16?4.1+.87*f:id===10||id===23?2.33+2.64*f:id===24?1+3.98*f:id===17&&i===0?.8:1.61+3.38*f;
     const j=Math.floor(z),b=at(pts[j],pts[j+1],z-j);
     if([13,17,19].includes(id)&&z<2.74){
       const sign=sin(a)>0?1:-1;
       b[0]+=sign*w*(z<1.5?1.03:1.03*(3-z)/1.5);
     }
     let d=L*r(.81,1.15)*(tiered?1-.49*f:shrubs?1.1:id===16?.81:1-.24*f);
     let rise=H*r(.69,1.24)+(shrubs?h*.62*f:tiered?f*.26:.04);
     if(id===17&&i<2){a=2.18;d*=.69;rise=.56}
     if(id===24&&i%2===0)a+=.52;
     if(id===8&&i<2)rise=-.44;
     if(id===10){d*=.95+.21*sin(PI*f);rise=.29+(1-f)*.27}
     if(id===9)rise=.51+.56*f;
     if(id===22)rise=.97+.29*f;
     if(id===23)rise=.08+.11*sin(a);
     limb(c,b,a,d,rise,w*(shrubs?.75:id===16?.24:tiered?.32:.53)*(1-.36*f),i,scale*r(.86,1.16));
     if(i===1)sockets[1]=b;
     if(i===Math.floor(N*.5))sockets[2]=b;
     if(i===N-2)sockets[3]=b;
   }
   if(!dead&&![24,17].includes(id))tuft(c,t,.7,scale*(tiered?.88:1.14),1.08);
   if(id===12||side){
     for(let j=0;j<3;j++){
       const a=-1.72+j*.51,o=pts[j+2];
       const q=callus(c,o,a,w*.31,.34+j*.13,.26);
       callus(c,at(o,q,.7),a+.76,w*.18,.23,1.2);
     }
   }
 }
 if(id===18&&!dead&&c.hooks.corymb==null)harvest(c,t,1,0,scale);
 // 垂梢必须挂到实际高枝，按近远两种垂幅中较大的留余量。
 const clearance=[1.25,1.01,1.09,.85,.97,1.18,.85,1.04,.99,.86,1.07,.95,1.70,1.10,1.11,1.10,1.27][id-8];
 if(sockets[3][1]<clearance)sockets[3]=t;
 if(shrubs){sockets[1]=pts[2];sockets[2]=pts[3]}
 // 可选嫁接座带实物短枝和端面，局部 +Y 为插入轴的反向。
 sockets.forEach((o,j)=>{
   const w0=plug[j],ext=j===0?.083:w0*2.6;
   const b=j===0?Y(o,ext):go(o,[0,-.41,1.66,2.75][j],ext,.045);
   if(j===3)b[1]=Math.max(b[1],clearance-.045);
   const seat=Y(b,.045);
   bark(c,[o,b,seat],[w0*1.24,w0*1.09,w0],{n:7});
   const a=anchor(c.root,'graft.'+(j+1),seat);a.userData.bore=w0*2;
 });
}
function tree(c){
 const [height,radius,length,rise,count]=dims[c.id],young=c.k===2,side=c.k===3;
 const h=height*(young?.59:side?.89:c.dead?.83:1),w=radius*(young?.54:side?.88:1);
 const L=length*(young?.53:c.dead?.69:1),H=rise*(young?.63:1),N=Math.max(4,Math.round(count*(young?.48:side?.79:c.dead?.67:1)));
 const lean=(side?.23:young?-.075:c.dead?-.12:0)*h;
 const pts=principal(c,h,w,lean);
 crown(c,pts,h,w,L,H,N,young?.58:1,lean);
 if(c.dead&&![11,14,24].includes(c.id))for(let j=0;j<3;j++)fan(c.w,go(pts[1],.48,w*.83,j*.075),.48-j*.51,.081+j*.025,c.r);
}
function branch(c){
 const {id,k}=c,d=plug[k-1];
 const start=[0,.094,0];bark(c,[[0,-.034,0],[0,.022,0],start],[d*.94,d,d*.88]);
 anchor(c.root,'joint',O,[0,-1,0]).userData.bore=d*2;
 const upright=k===1,drop=k===4,inside=k===2;
 const n=upright?4:inside?2:3;
 for(let i=0;i<n;i++){
    const a=upright?i*2.4:PI/2+(i-1)*.69;
    const span=upright?.48:inside?.58:drop?.54:1.02;
    const h=upright?.45+i*.062:inside?.115:drop?-.51-i*.085:.035;
    const base=i===0?start:go(start,a,.19,h*.22);
    if(i>0)bark(c,[start,base],[d*.72,d*.68]);
    if(id===14||id===11){
      frond(c,base,a,span*1.22,h/span*.86,inside&&i===0);
      if(id===11&&upright)crozier(c,base,a,.74);
    }else if(id===24){
      const q=go(base,a,span*.81,h*.98);
      bark(c,[base,q],[d,.038]);
      if(drop)for(const s of [-1,1]){
        const end=go(q,a+s*.94,.24,-.219);
        bark(c,[q,end],[.032,.023]);
        crystal(c,end,a+s*.42,-.27,-.57);
      }else forkedCoral(c,q,a,.33,1);
    }else limb(c,base,a,span*(1-i*.105),h,d*.81,i+(inside?1:0),inside?.57:.72,k);
 }
}
function floorPiece(c){
 const {id,k,w,pal,r}=c;
 if(k===1){
   // 露根扇沿一侧展开，中心不截成平顶。
   const count=[6,7,4,8,3,5,8,6,3,4,5,4,5,6,3,4,6][id-8];
   for(let j=0;j<count;j++){
     const o=[-.38+r(-.068,.03),.06+r(.024,.113),-.12+j*.054],a=.21+r(-.26,.26)+j*(2.68/count);
     const reach=r(.46,1.03);claw(c,o,a,reach);
     if(id===24&&j%2===0)crystal(c,go(o,a-.2,.65*reach,.064-o[1]),a,.132);
     if(id===16||id===17)clod(w,Y(o,.006),[.217,.109,.132],id===17?0x463343:0xb39570,r,{mat:'B4057.char'});
     if(id===21&&j%2===0)bleached(c,go(o,a,.25,.04),a,.046);
     if(id===14||id===11)for(const s of [-1,1])bark(c,[o,go(o,a+s*.22,reach*.5),go(o,a+s*.51,reach*.81,.029-o[1])],[.048,.034,.012]);
     if(id===20||id===13)bark(c,[o,go(o,a+.22,.37,.115),go(o,a,.78,-.094)],[.052,.034,.015]);
   }
 }else if(k===2){
   const width=clamp(dims[id][1]*.54,.067,.144);
   const axis=[[-r(.41,.67),width+.01,r(-.094,.054)],[-.18,width*.99,r(-.111,.074)],[r(.08,.24),width*.86,r(.01,.13)],[r(.41,.683),width*.54,r(-.13,.184)]];
   bark(c,axis,[width,width*.966,width*.74,width*.43],{base:'oak.end'});
   for(let j=0;j<6;j++){
     const side=go(axis[0],j*1.03,width*.72);
     side[0]=axis[0][0];side[1]=axis[0][1]+width*.71*sin(j*1.03);
     bark(c,[side,add(side,[-r(.047,.14),.02,.014])],[.018,.003],{tip:'oak.end'});
   }
   const twig=callus(c,axis[2],r(-3.52,-2.17),width*.58,r(.235,.441),r(.11,.53));
   if(id===9||id===19||id===18||id===10){
     const rad=id===10?fruitR:.039;
     for(let j=0;j<(id===10?1:5);j++){
       const a=j*2.4;
       const b=[.043+.085*sin(a),.90*rad,.238+.091*cos(a)];
       berry(c.f,b,rad,id===18?0x4b2f58:id===19?0xbb1733:0xe34a28);
       if(id===10)bark(c,[Y(b,.057),Y(b,.106)],[.008,.004]);
     }
   }
   if(id===16||id===13||id===17)fan(c.w,Y(axis[1],width*.67),.28,.132,r);
   if(id===20){
     const path=range(31,i=>[i*.024-.34, .115+.115*sin(i*.54),.135*cos(i*.54),.018]);
     tube(w,path,0x9c9266,{n:4,mat:'willow'});
   }
   if(id===8||id===12||id===15)tuft(c,twig,.7,.29);
   if(id===21)bleached(c,Y(axis[1],.069),.66,.071);
   if(id===24)crystal(c,axis.at(-1),.6,.16);
   if(id===14||id===11)frond(c,axis.at(-1),.6,.58,-.044,true);
   if(id===23)tube(w,[[...axis[0],.019],[...Y(axis[0],-.11),.012]],0xffefd3,{mat:'fruit'});
 }else if(k===3){
   const m=[2,4,2,2,2,3,1,5,2,2,4,3,3,2,5,2,3][id-8];
   for(let i=0;i<m;i++){
     const a=id===22?1.57:i*2.4+r(-.385,.516);
     const b=id===22?[(i-2)*.15,0,r(-.051,.05)]:radial(a,i*r(.085,.14)),h=r(.219,.415)+.059*i,t=go(b,a,r(.032,.146),h);
     bark(c,[b,at(b,t,.54),t],[id===16?.096:.027,id===16?.073:.017,.011]);
     if(id===11)crozier(c,t,1.22,.328);
     if(id===11||id===14)for(let j=0;j<4;j++)frond(c,t,j*2.4,.35,.14);
     else if(id===24)forkedCoral(c,t,a,.16,1);
     else {
       tuft(c,t,a,.27);
       for(let j=1;j<5;j++)blade(c.f,at(b,t,j/6),j*2.4,.146,.072,.062,pal[2]);
     }
   }
 }else{
   for(let j=0;j<17;j++){
     const a=j*2.4+r(-.44,.391),b=radial(a,r(.067,.113)*Math.sqrt(j),.004+r(0,.011)),q=go(b,a+.85,r(.092,.181),.008);
     if(j%4===0&&id===17)clod(w,b,[.111,.029,.062],0x584758,r,{mat:'B4057.char'});
     if(j%4===1&&id===18)berry(c.f,Y(b,.031),.043,0x56324f);
     if(j%3===0&&id===20)blade(c.f,b,a,.191,.024,.062,0xb085ad);
     if(j%3===0&&id===15)berry(c.f,Y(b,.012),.027,0xffd7c8);
     if(j%4===0)bark(c,[b,q],[.012,.007]);
     if(id===24)crystal(c,b,a,.074,1.44);
     else if(id===11||id===14||id===12||id===19||id===8){
       for(let i=0;i<4;i++)blade(c.f,b,a+i*.29,id===14?.342:r(.113,.247),.017,id===11?.033:.014,i%2?pal[1]:0xb58154);
     }else for(let i=0;i<(id===21||id===23?5:1);i++)blade(c.f,b,a+i*.49,r(.102,.17),.021,id===23?.064:.043,j%3?pal[2]:0xbe713b);
     if(id===10&&j%6===0)berry(c.f,Y(b,fruitR*.87),fruitR,0xc44520);
     if(id===9&&j%4===0)berry(c.f,Y(b,.022),.034,0xa33729);
     if(id===21&&j%5===0)bleached(c,Y(b,.017),a,.041);
   }
 }
}
export function grow(root,id,kind,k,far){
 const pal=species[id],r=rand(id*8317+kind.charCodeAt(0)*145+k*11);
 const c={id,k,root,r,pal,w:new Pen(),f:new Pen(),wood:color(pal[0],id===17?1.35:id===22?3.2:1.68),far,dead:kind==='A'&&k===4,hooks:{}};
 if(kind==='A')tree(c);
 else if(kind==='B')branch(c);
 else floorPiece(c);
 finish(c.w,root,'cambium');
 if(c.f.parts.size)finish(c.f,group('crown',root),'leaves');
 Object.assign(root.userData,{id,kind,k,far,hooks:c.hooks});
}

