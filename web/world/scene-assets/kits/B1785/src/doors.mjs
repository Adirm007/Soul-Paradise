import {T,PI,TAU,sin,cos,sqrt,hypot,abs,min,max,clamp,lerp,rand,range,Pen,add,at,sub,scale,unit,len,offset,group,rootPart,place,port,both,U,X,Z,box,beam,cord,pin,hoop,stud,sleeve,skin,plate,clod,leaf} from './brush.mjs';
import {pole,bind,weave} from './weave.mjs';
export const hinges={
 '09':{kind:'编枝院门',pivot:[-.684,0,.154],deg:101,grip:[.483,.937],faces:[.196,-.196],stand:[0,0,1.16],axle:[.261,1.178],lane:[0,.035,1.79],aperture:1.374},
 '06':{kind:'石轴门',pivot:[-.446,0,0],deg:90,grip:[.412,1.083],faces:[.214,-.214],stand:[.224,0,1.19],axle:[.057,2.272],lane:[.198,.081,1.87],aperture:1.41},
 '07':{kind:'铆接圆舱门',pivot:[-1.208,0,.381],deg:102,grip:[0,1.31],faces:[.505,-.36],stand:[0,.345,1.52],axle:[.78,1.84],lane:[0,.354,2.15],aperture:2.036}
};
const v=(q)=>new T.Vector3(...q);
const spin=(x,y,z,r,a)=>[x+r*cos(a),y+r*sin(a),z];
function arc(p,m,x,y,z,r,w,start,end,shade=1,n=18){
 cord(p,m,range(n+1,i=>spin(x,y,z,r,lerp(start,end,i/n))),w,shade,p.lod?4:6);
}
// 不规则封边直立石板。正反面均保留斜切面，正面错层的装饰带另造。
function slab(p,m,outline,z,thickness,bevel,shade=1) {
 const xs=outline.map(v=>v[0]),ys=outline.map(v=>v[1]);
 const l=min(...xs),r=max(...xs),b=min(...ys),h=max(...ys);
 const ring=(side,off)=>outline.map(([x,y])=>[lerp(x,(r+l)*.5,off*2/(r-l)),lerp(y,(h+b)*.5,off*2/(h-b)),z+side*(thickness/2-off*-.001)]);
 const f=ring(1,bevel),a=ring(-1,bevel);
 const mid=sign=>ring(sign,0).map(u=>offset(u,Z,-bevel*sign));
 const mf=mid(1),mb=mid(-1);
 const uv=outline.map(([x,y])=>[(x-l)/(r-l),(y-b)/(h-b)]);
 for(let i=1;i<f.length-1;i++){
   p.tri(f[0],f[i],f[i+1],shade,m,[uv[0],uv[i],uv[i+1]]);
   p.tri(a[0],a[i+1],a[i],shade*.81,m,[uv[0],uv[i+1],uv[i]]);
 }
 for(let i=0;i<f.length;i++){
   const j=(i+1)%f.length;
   p.quad(f[i],mf[i],mf[j],f[j],shade*1.25,m);
   p.quad(mf[i],mb[i],mb[j],mf[j],shade*.77,m);
   p.quad(mb[i],a[i],a[j],mb[j],shade,m);
 }
}
// 支座上的绳子不跟随整扇旋转。按两个真实系点求固定绳长的下垂量，弧线由同一函数供试验台复算。
export function tether(open){
 const s=hinges['09'],pivot=v(s.pivot);
 const a=[-.787,1.339,.147],b=v([-.439,1.293,.123]).sub(pivot).applyAxisAngle(v(U),-open*s.deg*PI/180).add(pivot).toArray();
 const path=d=>range(15,i=>{
   const u=i/14,q=at(a,b,u);
   return add(q,[0,-d*4*u*(1-u),.067*sin(PI*u)]);
 });
 const dist=ps=>ps.slice(1).reduce((a,t,i)=>a+len(sub(t,ps[i])),0);
 let l=0,h=.45;
 for(let j=0;j<22;j++){
   const d=(l+h)/2;
   if(dist(path(d))>.527)h=d;else l=d;
 }
 const pts=path((l+h)/2);
 return {pts,length:dist(pts)};
}
function dynamicRope(root,open){
 const layer=root.getObjectByName('tether');
 if(!layer)return;
 const {pts,length}=tether(open);
 if(layer.userData.position===open)return;
 for(const child of [...layer.children]){child.geometry?.dispose();layer.remove(child)}
 const p=new Pen({lod:root.userData.lod==='map'});
 cord(p,'twine',pts,.016,1.24,7);
 p.attach(layer,'DRS_09A_3/lead');layer.userData.length=length;layer.userData.position=open;
}
function wattleA(p,k,s,r){
 if(k===1){
   for(const x of [-.573,.573]){
     pole(p,[x,.107,0],[x,1.314,0],.062,1.25);
     for(const y of [.232,1.152])bind(p,[x,y,0],U,.079,3,.011);
   }
   for(const y of [.201,1.187]){
     beam(p,'oak',[-.638,y,0],[.638,y+.031,0],.093,.083,1.02);
     for(const sign of both)stud(p,[.572*sign,y+.013,.049],Z,.024,'iron');
   }
   // 斜拧柳枝和反向斜撑。
   weave(p,{length:1.18,rows:10,n:6,y:.305,spacing:.083,diagonal:.127,point:(t,h,z)=>[lerp(-.582,.582,t),h,z],r,depth:.053,rad:.032});
   beam(p,'bark',[-.592,.193,-.09],[.592,1.211,-.089],.053,.068,1.31);
   for(const y of s.axle){
     const q=[s.pivot[0],y,s.pivot[2]];
     sleeve(p,'iron',offset(q,U,-.048),offset(q,U,.048),.054,.029,1.24,10);
     beam(p,'hide',q,[-.367,y+.023,.082],.038,.074,1.23);
     for(const u of [-.567,-.401])stud(p,[u,y+.014,.105],Z,.016,'bronze');
   }
   pin(p,'iron',[-.439,1.184,.052],[-.439,1.293,.123],.023,1.33,7);
   hoop(p,'bronze',[-.439,1.289,.122],Z,.034,.009,1.13,10);
 }
 if(k===2){
   for(const i of both){
     const x=.796*i;
     pole(p,[x,0,0],[x,1.548+.04*i,0],.11,1.23,'bark',9);
     for(const y of [.096,.187])pin(p,'bark',[x,y-.04,0],[x,y+.04,0],.121,.86,9,.118);
     for(const y of [.18,1.391])bind(p,[x,y,0],U,.108,3,.013);
     for(const y of [.239,1.216])pin(p,'iron',[x,y-.031,0],[x,y+.031,0],.116,1.27,10);
     for(const y of [.232,1.221])stud(p,[x,y,.11],Z,.026,'bronze');
     for(let j=0;j<3;j++){
       const h=.48+.27*j;
       cord(p,'willow',[[x-.083*i,h,-.025],[x-.064*i,h+.07,.073],[x+.023*i,h+.09,.097]],.011,1.16,4);
     }
     if(i>0){
       sleeve(p,'iron',[.699,.717,.132],[.756,.717,.132],.073,.046,1.16,8);
       beam(p,'iron',[.735,.717,.106],[.817,.717,.043],.068,.073,1.06);
     }
     if(i<0)hoop(p,'iron',[x,1.338,.112],X,.047,.014,1.43,10);
   }
 }
 if(k===3){
   const [hx,,hz]=s.pivot;
   for(const y of s.axle){
     pin(p,'iron',[hx,y-.156,hz],[hx,y+.14,hz],.027,1.33,9);
     for(const v of both){
       const t=y+v*.085;
       pin(p,'bronze',[hx,t-.03,hz],[hx,t+.03,hz],.049,1.07,8);
       beam(p,'iron',[-.795,t,.029],[hx,t,hz],.06,.038,1.43);
       stud(p,[-.772,t,.088],Z,.024,'bronze');
     }
   }
 }
 if(k===4){
   for(const y of [.284,1.151]){
     beam(p,'oak',[.526,y,-.128],[.836,y,-.083],.085,.108,.98);
     box(p,'hide',.593,y,-.083,.096,.102,.032,1.19);
     stud(p,[.768,y,-.124],[0,0,-1],.02);
   }
 }
}
function wattleB(p,k,s,r){
 if(k===1){
   for(const side of both){
     const z=side*.092;
     for(const y of [.824,1.068]){
       box(p,'hide',.484,y,z,.116,.084,.025,1.28,.009);
       stud(p,[.485,y,z+side*.014],[0,0,side],.017);
     }
     const a=[.481,.824,z],b=[.481,1.068,z];
     const pts=range(11,i=>add(at(a,b,i/10),[-.025*sin(i*PI/10),0,side*.106*sin(i*PI/10)**.5]));
     cord(p,'twine',pts,.029,1.2,7);
     bind(p,[.458,.939,side*.197],U,.033,5,.009,.72);
   }
 }
 if(k===2){
   box(p,'oak',.542,.717,.132,.418,.052,.055,1.28);
   box(p,'bronze',.735,.717,.132,.04,.061,.066,.94);
   box(p,'iron',.388,.717,.173,.062,.114,.05,1.38);
   stud(p,[.39,.726,.198],Z,.021);
   pin(p,'iron',[.396,.717,.152],[.396,.717,-.109],.015,1,7);
   beam(p,'willow',[.396,.717,-.123],[.396,.788,-.146],.044,.037,1.09);
 }
 if(k===3){
   for(const i of both){
     const x=i*.573;
     for(const y of [.383,1.072]){
       pin(p,'hide',[x,y-.044,0],[x,y+.044,0],.071,1.21,9);
       bind(p,[x,y,0],U,.076,2,.009);
     }
   }
   for(const x of [.481,.602])sleeve(p,'iron',[x-.018,.717,.132],[x+.018,.717,.132],.068,.044,1.21,8);
 }
 if(k===4){
   for(const side of both){
     const z=side*.084;
     box(p,'hide',.331,1.175,z,.146,.181,.033,1.22,.011);
     arc(p,'brass',.331,1.178,z+side*.022,.047,.008,-.6,4.926,1.04,10);
     stud(p,[.349,1.164,z+side*.026],[0,0,side],.014,'bronze');
   }
 }
}

// B 组全部和扇组共轴。只有手轮、锁舌在扇的局部坐标二次运动。
const makers={'09':[wattleA,wattleB]};
function marker(parent,root,id,q,normal,role){
 const a=port(root,id,q,normal,role);
 parent.add(a);
 return a;
}
function fixedLayer(node,name,opt,fn){
 const p=new Pen(opt);fn(p);return p.attach(node,name);
}
export function door(id,family,k,opt={}){
 const name='DRS_'+id+family+'_'+k,s=hinges[id];
 const moving=family==='B'||k===1;
 const o=rootPart(name,opt,{kit:id,kind:s.kind,moving,deg:s.deg,pivot:s.pivot,axle:s.axle,front:Z,aperture:s.aperture});
 const r=rand((opt.seed??1785)+91*k+Number(id)*11);
 port(o,'base',[0,0,0],[0,-1,0],'门洞基面');
 port(o,'axis',s.pivot,U,'铰轴');
 const f=makers[id][family==='A'?0:1];
 const joint=group(moving?'swing':'fixed',o);
 if(moving)joint.position.set(...s.pivot);
 const g=group('seat',joint);if(moving)g.position.copy(joint.position).negate();
 const contact=(n,pos,axis,tag)=>marker(g,o,n,pos,axis,tag);
 if(family==='A'){
   fixedLayer(g,name,opt,p=>f(p,k,s,r));
   if(k===1){
     for(const sign of both)contact(sign>0?'face':'back',[0,s.grip[1],id==='07'?.24+sign*.08:sign*.09],scale(Z,sign),'扇面');
     for(const h of s.axle)contact('pin'+h,[s.pivot[0],h,s.pivot[2]],U,'铰接点');
   }
   if(k===2)for(const sign of both)contact(sign>0?'frontStand':'backStand',[s.stand[0],s.stand[1],sign*s.stand[2]],scale(Z,sign),'闭位操作面');
   if(k===3){
     for(const h of s.axle)contact('bearing'+h,[s.pivot[0],h,s.pivot[2]],U,'支座');
     if(id==='09')group('tether',o);
   }
   if(k===4)contact('stop',id==='09'?[.589,.284,-.067]:id==='06'?[.566,.203,-.105]:[.89,.668,.163],Z,'闭位限止');
 }else{
   const drive=k===2?'slide':id==='07'&&k===1?'wheel':'attachment';
   if(id==='07'&&k===2)lockDogs(g,name,opt,s);
   else{
     const carrier=group(drive,g);
     if(drive==='wheel')carrier.position.y=s.grip[1];
     const seat=group('local',carrier);
     if(drive==='wheel')seat.position.y=-s.grip[1];
     fixedLayer(seat,name,opt,p=>f(p,k,s,r));
     if(k===1){
       for(const sign of both){
         const [x,y]=s.grip;
         marker(seat,o,sign>0?'gripFront':'gripBack',
           [id==='09'?.458:id==='07'?.252:x,y,s.faces[sign>0?0:1]],scale(Z,sign),'手握');
       }
     }
     if(k===2)marker(seat,o,'latch',id==='09'?[.755,.717,.132]:[.785,.86,.142],X,'闭锁末端');
     if(k===3||k===4)for(const sign of both)contact(sign>0?'outer':'inner',accessory(id,k,sign),scale(Z,sign),k===3?'护缘':'无字门位');
   }
 }
 return setDoor(o,opt.open??0,opt.unlocked);
}
function accessory(id,k,side){
 if(id==='09')return k===3?[.573,1.072,.072*side]:[.331,1.175,.106*side];
 if(id==='06')return k===3?[.597,1.051,.112*side]:[.086,1.768,.134*side];
 return k===3?[0,2.365,.24+side*.097]:[0,2.128,.24+side*.125];
}
export function setDoor(root,open,unlocked){
 if(!Number.isFinite(open)||unlocked!==undefined&&!Number.isFinite(unlocked))throw TypeError('开度须为有限数');
 open=clamp(open);const u=open>0?1:clamp(unlocked??0),id=root.userData.kit,s=hinges[id];
 root.userData.open=open;root.userData.unlocked=u;
 if(root.userData.assembly){
   for(const node of root.children)if(node.userData.part)setDoor(node,open,u);
   return root;
 }
 const hinge=root.getObjectByName('swing'),wheel=root.getObjectByName('wheel'),slide=root.getObjectByName('slide');
 if(hinge)hinge.rotation.y=-open*s.deg*PI/180;
 if(wheel)wheel.rotation.z=u*PI/3;
 if(slide)slide.position.x=-u*(id==='09'?.211:.247);
 if(id==='07')for(const dog of root.getObjectsByProperty('name','dog')){
   const [x,y]=dog.userData.direction;
   dog.position.set(-.269*u*x,-.269*u*y,0);
 }
 if(id==='09')dynamicRope(root,open);
 return root;
}
export function setTravel(root,t){return setDoor(root,clamp((t-.2)/.8),clamp(t*5))}
export function doorAssembly(id,opt={}){
 const g=group('DRS_'+id);
 g.userData={assembly:true,kit:id,pivot:hinges[id].pivot,deg:hinges[id].deg};
 for(const f of ['A','B'])for(let i=1;i<=4;i++)g.add(door(id,f,i,opt));
 return setDoor(g,opt.open??0,opt.unlocked);
}

// 石轴门。门廊实宽 1.41，偏心足跟进门内、长翼出门外。
function seal(p,cx,cy,z,side,r,mat='bronze'){
 const q=[cx,cy,z],back=offset(q,Z,-side*.016);
 pin(p,'pitch',back,offset(q,Z,.006*side),r,1.12,19);
 sleeve(p,mat,offset(q,Z,.006*side),offset(q,Z,.023*side),r,r*.86,1.05,19);
 const path=range(31,i=>{
   const a=.42*i+.63,k=r*(.08+i*.023);
   return [cx+cos(a)*k,cy+sin(a)*k,z+side*.023];
 });
 cord(p,mat,path,.012,1.31,6);
 for(let j=0;j<6;j++){
   const a=.86+j*.497,pt=spin(cx,cy,z+side*.027,r*.65,a);
   pin(p,'salt',pt,offset(pt,Z,.006*side),r*(.011+j*.008),.94,6);
 }
}
function stoneA(p,k,s,r){
 const ax=s.pivot[0];
 if(k===1){
   slab(p,'rock',[[-.646,.199],[-.569,.101],[.591,.101],[.646,.174],[.646,2.066],[.51,2.241],[-.486,2.241],[-.646,2.097]],0,.179,.034);
   pin(p,'rock',[ax,.054,0],[ax,.143,0],.064,1.04,12);
   pin(p,'rock',[ax,2.219,0],[ax,2.292,0],.064,1.04,12);
   for(const i of both){
     const z=.096*i;
     const polygon=[[-.475,.436],[-.41,.301],[.38,.301],[.467,.436],[.467,1.78],[.158,2.03],[-.02,2.135],[-.448,1.759]];
     slab(p,'pitch',polygon,z,.028,.006,.93);
     slab(p,'rock',polygon.map(([x,y])=>[x*.937,1.14+(y-1.14)*.949]),z+.014*i,.035,.008,1.08);
     // 一侧空缺的矿脉同心弧，少量倒挂的钙质沉积。背面保留凿痕。
     for(let j=0;j<3;j++){
       const radius=.245+j*.069;
       arc(p,j%2?'lime':i>0?'bronze':'rock',-.058,1.123,z+.04*i,radius,j===2?.021:.012,.73+j*.22,5.78-j*.39,i<0?.78:1.1,23);
     }
     for(const sign of both){
       const a=[-.058+sign*.313,1.39,z+.039*i];
       beam(p,'lime',a,[-.044,1.882,z+.039*i],.018,.022,.97,.003,Z);
       beam(p,'lime',[a[0],.841,a[2]],[-.042,.431,z+.039*i],.017,.025,.89,.004,Z);
     }
     seal(p,-.058,1.124,z+.042*i,i,.194,i>0?'bronze':'rock');
     if(!p.lod)for(let j=0;j<25;j++){
       const x=r(-.409,.406),y=r(.49,1.81);
       const a=[x,y,z+.034*i];
       cord(p,j%4?'rock':'lime',[a,add(a,[r(-.065,.044),r(.024,.094),0])],r(.002,.007),r(.4,1),3);
     }
     for(let j=0;j<6;j++){
       const q=spin(-.058,1.123,z+i*.06,.38,2.84+j*.209);
       pin(p,'salt',q,add(q,[.004,.019+j*.019,.009*i]),.016,1.08,5,.002);
     }
   }
 }
 if(k===2){
   for(const side of both){
     const x=side*.856;
     for(let j=0;j<6;j++){
       const y=.189+j*.374;
       box(p,'rock',x,y,0,.302,.374,.389,r(.82,1.16),.022);
       box(p,j%3===1?'rock':'lime',x,y,.176,.237,.294,.067,.93,.022);
       if(j%3===0)box(p,'rock',x,y,-.217,.241,.303,.067,1.12,.017);
     }
     for(const h of [.104,2.206]){
       box(p,'lime',x+side*.041,h,0,.375,.162,.486,1.03,.021);
       box(p,'rock',x+side*.021,h+.086,0,.338,.052,.444,1.17,.006);
     }
     box(p,'bronze',x,1.337,.217,.048,1.092,.028,.87);
     for(const h of [.801,1.87])stud(p,[x,h,.236],Z,.032,'brass');
   }
   // 上楣和扇形拱石分离，轴眼四周留肩。
   box(p,'rock',0,2.417,0,2.001,.243,.401,1.04,.021);
   for(let j=0;j<9;j++){
     const a=PI*j/9+.005,b=PI*(j+1)/9-.005;
     const pt=(t,f)=>[cos(t)*(.696+f*.283),2.31+sin(t)*(.245+f*.249)];
     slab(p,j===4?'lime':'rock',[pt(a,0),pt(a,1),pt(b,1),pt(b,0)],0,.484,j===4?.025:.011,r(.83,1.22));
   }
   seal(p,0,2.646,.249,1,.089);
   for(const side of both){
     box(p,'iron',.733,.86,side*.148,.074,.166,.118,1.3);
     box(p,'pitch',.694,.86,side*.148,.057,.103,.085,.78);
   }
 }
 if(k===3){
   // 轴窝和沿转动方向磨亮的嵌石槽，脚步高度由安放处处理。
   pin(p,'rock',[ax,0,0],[ax,.053,0],.19,.93,16,.163);
   for(const [y,h] of [[.05,.046],[2.247,.049]]){
     sleeve(p,'bronze',[ax,y,0],[ax,y+h,0],.134,.073,.92,14);
     sleeve(p,'lime',[ax,y+.008,0],[ax,y+h-.003,0],.148,.129,1.03,14);
   }
   for(let i=0;i<12;i++){
     const f=(u,v)=>{
       const a=(i+u)*PI/24,d=.875+v*.164;
       return [ax+cos(a)*d,.018,sin(a)*d];
     };
     skin(p,'rock',2,1,f,.018,r(.78,1.16),{sides:'rock'});
   }
   for(let n=0;n<3;n++)cord(p,n===1?'lime':'rock',range(26,j=>{
     const a=j*PI/50,d=.946+.019*n;
     return [ax+d*cos(a),.023,d*sin(a)];
   }),.005+n*.0012,n===1?1.16:.77,4);
 }
 if(k===4){
   for(const y of [.211,2.031]){
     box(p,'rock',.651,y,-.178,.275,.164,.102,.93,.014);
     box(p,'hide',.583,y,-.109,.122,.107,.031,.88);
     stud(p,[.716,y,-.228],[0,0,-1],.027);
   }
 }
}
function stoneB(p,k,s,r){
 if(k===1){
   for(const side of both){
     const z=.147*side;
     for(const y of [.946,1.222]){
       pin(p,'bronze',[.406,y,.091*side],[.406,y,z+.046*side],.054,1.11,10,.034);
       stud(p,[.406,y,z+.052*side],scale(Z,side),.022,'brass');
     }
     const q=range(13,j=>[.406+.017*sin(PI*j/12),.947+j*.023,z+side*(.04+.035*sin(PI*j/12))]);
     cord(p,'iron',q,.024,1.27,8);
     for(const y of [.974,1.183])pin(p,'brass',[.41,y,z+side*.058],[.41,y+.035,z+side*.058],.031,1,8);
   }
 }
 if(k===2){
   for(const i of both){
     box(p,'iron',.544,.86,i*.16,.494,.069,.053,1.23,.012);
     box(p,'bronze',.361,.86,i*.194,.056,.114,.067,1.04);
     stud(p,[.361,.86,i*.228],scale(Z,i),.019);
   }
 }
 if(k===3){
   for(const side of both){
     for(const i of both){
       const x=i*.581,z=.097*side;
       beam(p,'iron',[x,.246,z],[x,2.045,z],.038,.069,1.06,.008,Z);
       for(const h of [.257,2.017]){
         const dy=h>1?-1:1;
         slab(p,'bronze',[[x-i*.31,h],[x+i*.044,h],[x+i*.032,h+dy*.237]],z+.02*side,.042,.006,.98);
         stud(p,[x,h+dy*.049,z+.046*side],scale(Z,side),.022);
       }
     }
     for(const x of [.472,.579])sleeve(p,'bronze',[x-.019,.86,side*.16],[x+.019,.86,side*.16],.074,.049,1.05,8);
   }
 }
 if(k===4){
   for(const side of both){
     const z=side*.154;
     arc(p,'brass',.063,1.764,z,.083,.014,-1.22,3.149,1.2,12);
     for(let i=0;i<3;i++)stud(p,[.034+i*.026,1.773-.021*i,z],scale(Z,side),.018-i*.002,i?'rock':'brass');
   }
 }
}
makers['06']=[stoneA,stoneB];

// 圆舱门。外面 +Z，密封圈留在内孔。手轮共轴，背面的六个滑块退到圈内才开扇。
const cy=1.31;
const hub=(z)=>[0,cy,z];
const atR=(z,r,a)=>spin(0,cy,z,r,a);
function boltCircle(p,z,rad,n,m='bronze',size=.026,phase=0){
 for(let i=0;i<n;i++){const a=TAU*i/n+phase;stud(p,atR(z,rad,a),scale(Z,Math.sign(z)),size,m,i%5===0?1.28:1.05)}
}
function disk(p,m,back,front,r,ri,shade=1,n=48){
 sleeve(p,m,hub(back),hub(front),r,ri,shade,p.lod?24:n,{inside:'iron'});
}
function hatchA(p,k,s,r){
 const [axis,,hz]=s.pivot;
 if(k===1){
   disk(p,'iron',.166,.313,1.118,.052,1.16);
   disk(p,'patina',.306,.348,.937,.066,1.08);
   disk(p,'iron',.333,.37,.391,.069,1.07);
   disk(p,'bronze',.344,.374,.414,.368,1.19);
   disk(p,'brass',.365,.409,.137,.058,1.12,24);
   // 嵌进盖片的八瓣板，背面为压环和轴套。
   for(let i=0;i<8;i++){
     const m=i%3?'lead':'patina';
     const point=(u,v)=>atR(.362,.424+.485*v,(i+.022+u*.956)*TAU/8);
     skin(p,m,6,2,point,(u,v,q)=>offset(q,Z,-.019),r(.89,1.3),{back:'iron',sides:'iron'});
     const a=i*TAU/8;
     beam(p,'iron',atR(.359,.384,a),atR(.359,.938,a),.039,.04,1.32,.005,Z);
     for(const radius of [.47,.838])stud(p,atR(.378,radius,a),Z,.025,'bronze');
     if(!p.lod&&i%3===0)for(let j=0;j<5;j++){
       const q=atR(.366,.583+j*.042,a+.184+.2*sin(j/4));
       const h=.016-.002*j;
       pin(p,'salt',q,offset(q,Z,.006),h,1.15,7);
       pin(p,'pitch',q,offset(q,Z,.008),h*.6,.74,6);
     }
   }
   disk(p,'iron',.098,.182,.931,.063,1.21);
   disk(p,'zinc',.074,.109,.784,.678,1.18);
   disk(p,'bronze',.004,.128,.142,.055,.99,18);
   for(const y of s.axle){
     sleeve(p,'bronze',[axis,y-.079,hz],[axis,y+.079,hz],.085,.046,.96,12);
     slab(p,'iron',[[axis,y-.069],[-.666,y-.06],[-.592,y+.012],[-.682,y+.08],[axis,y+.074]],hz,.072,.012,1.33);
     for(const x of [-.884,-.697])stud(p,[x,y,hz+.035],Z,.033,'brass');
   }
 }
 if(k===2){
   disk(p,'iron',-.152,.118,1.292,1.026,1.12,64);
   disk(p,'zinc',.117,.146,1.286,1.161,1.08,64);
   disk(p,'bronze',-.174,-.151,1.268,1.089,.91,64);
   disk(p,'rubber',-.138,.102,1.051,1.018,1.17,64);
   hoop(p,'rubber',hub(.139),Z,1.071,.029,1.21,48);
   boltCircle(p,.149,1.227,p.lod?14:28,'bronze',.034,.054);
   boltCircle(p,-.174,1.188,p.lod?12:24,'iron',.033);
   // 两只基脚把圆框锚到支撑面，不伸进内径。
   for(const sign of both){
     const x=sign*.623;
     box(p,'iron',x,.064,0,.392,.128,.422,1.04,.021);
     box(p,'zinc',x,.164,0,.34,.163,.312,.9,.017);
     beam(p,'iron',[x-sign*.131,.16,0],[x+sign*.165,.394,0],.291,.142,1.09,.015);
     for(const v of both)stud(p,[x+v*.119,.062,.213],Z,.031);
   }
 }
 if(k===3)for(const y of s.axle){
   pin(p,'iron',[axis,y-.217,hz],[axis,y+.214,hz],.042,1.36,10);
   for(const i of both){
     const h=y+i*.135;
     pin(p,'zinc',[axis,h-.046,hz],[axis,h+.046,hz],.078,1.14,10);
     pin(p,'bronze',[axis,h+i*.039,hz],[axis,h+i*.058,hz],.089,1.03,12);
     const x=-sqrt(1.214**2-(h-cy)**2);
     beam(p,'iron',[x,h,.054],[axis,h,hz],.116,.076,1.24,.012);
     stud(p,[x,h,.143],Z,.032,'brass');
   }
 }
 if(k===4){
   for(const a of [-.623,.623]){
     const q=atR(.107,1.132,a);
     pin(p,'iron',q,offset(q,Z,.034),.094,1.23,10);
     pin(p,'rubber',offset(q,Z,.031),offset(q,Z,.059),.071,1.04,12);
     for(const i of both)stud(p,atR(.148,1.222,a+.073*i),Z,.017,'zinc');
   }
 }
}
function hatchB(p,k,s,r){
 if(k===1){
   pin(p,'iron',hub(-.394),hub(.531),.049,1.29,14);
   for(const i of both){
     const z=i>0?.505:-.36;
     pin(p,'bronze',hub(z-.038),hub(z+.038),.09,1.1,10);
     hoop(p,'bronze',hub(z),Z,.252,.029,1.12,32);
     for(let j=0;j<6;j++){
       const a=j*PI/3;
       pin(p,'brass',atR(z,.074,a),atR(z,.248,a),.021,.95,8,.015);
       pin(p,'hide',atR(z,.249,a-.137),atR(z,.249,a+.137),.032,1.29,8);
       stud(p,atR(z+i*.026,.252,a),scale(Z,i),.014,'brass');
     }
     const q=atR(z,.252,PI/3);
     pin(p,'iron',q,offset(q,Z,i*.089),.015,1.22,8);
     pin(p,'oak',offset(q,Z,i*.027),offset(q,Z,i*.112),.023,1.12,8,.036);
     stud(p,hub(z+.039*i),scale(Z,i),.035,'iron');
   }
 }
 if(k===3){
   disk(p,'bronze',.312,.353,1.106,.958,.93);
   disk(p,'patina',.351,.369,1.065,.997,1.36);
   boltCircle(p,.371,1.03,p.lod?14:32,'brass',.022,.072);
   hoop(p,'iron',hub(.343),Z,.95,.025,1.24,48);
   disk(p,'bronze',.128,.167,1.012,.946,1.26);
   for(let j=0;j<6;j++){
     const a=j*TAU/6;
     for(const d of both){
       const q=atR(.071,.746,a+.097*d);
       pin(p,'iron',q,offset(q,Z,-.325),.028,1.24,8);
     }
     beam(p,'bronze',atR(-.263,.745,a-.123),atR(-.263,.745,a+.123),.054,.034,.95,.004,Z);
   }
 }
 if(k===4){
   for(const sign of both){
     const z=sign>0?.387:.052;
     arc(p,'brass',0,cy,z,.834,.017,1.376,1.741,1.31,14);
     for(let j=0;j<5;j++){
       const a=1.57+(j-2)*.077;
       const q=atR(z,.834,a);
       pin(p,j===2?'brass':'iron',q,atR(z,j===2?.721:.792,a),.014,1.38,6,.007);
     }
     stud(p,atR(z,.721,1.57),scale(Z,sign),.02,'brass');
   }
 }
}
// B2 在自身的导向轴上平移；轴座留在 B3。
function lockDogs(g,name,opt,s){
 fixedLayer(g,name+'/hub',opt,p=>{
   disk(p,'iron',-.237,-.179,.436,.06,1.17,30);
   disk(p,'patina',-.269,-.238,.322,.068,1.31,18);
   boltCircle(p,-.271,.267,6,'brass',.023);
 });
 for(let i=0;i<6;i++){
   const a=i*PI/3,node=group('dog',g);
   node.userData.direction=[cos(a),sin(a)];
   fixedLayer(node,name+'/tongue'+i,opt,p=>{
     beam(p,'zinc',atR(-.208,.354,a),atR(-.208,1.132,a),.074,.048,1.09,.009,Z);
     beam(p,'bronze',atR(-.214,1.024,a),atR(-.214,1.144,a),.109,.067,.98,.012,Z);
     stud(p,atR(-.239,.486,a),[0,0,-1],.026,'brass');
   });
   port(nodeWithPorts(node),'latch'+i,atR(-.214,1.144,a),[cos(a),sin(a),0],'径向锁舌');
   const root=g.parent.parent;
   root.userData.anchors['latch'+i]=node.userData.anchors['latch'+i];
 }
}
function nodeWithPorts(o){o.userData.anchors={};return o}
makers['07']=[hatchA,hatchB];
