import {Shop,group,info,mount,cached,rect,both,PI,cos,sin,clamp,X,Y,Z} from './craft.mjs';
// 前槽位是交互参考点，不是锁舌的实体。背轴、扇形铜扣均沿 X 转。
export const axle=[0,.542,-.331],limit=1.49;
const tongue=[0,.048,.695];
function boxBody(root){
 const b=new Shop(19);
 for(const x of both)for(const z of both){
   const p=[x*.373,.044,z*.281];
   b.box('nut',p,[.133,.088,.116],.014,.75);
   b.box('iron',[p[0],.018,p[2]],[.137,.034,.12],.006,.9);
 }
 b.box('nut',[0,.094,0],[.901,.056,.71],.009,.76);
 for(let i=0;i<5;i++)b.box('grain',[0,.131,(i-2)*.133],[.862,.045,.132],.004,.74+.07*(i%2));
 // 侧墙厚 0.055，内壁另覆绒。内温色只来自色图。
 for(const s of both){
   for(let i=0;i<3;i++){
     b.box('grain',[0,.196+i*.129,s*.311],[.861,.13,.06],.005,[.69,.9,.78][i]);
     b.box('grain',[s*.407,.196+i*.129,0],[.055,.13,.559],.006,[.67,.81,.95][i],2);
   }
   b.box('velvet',[0,.328,s*.273],[.756,.342,.016],.004,.9);
   b.box('velvet',[s*.37,.328,0],[.02,.342,.546],.004,.84);
   b.box('nut',[0,.506,s*.311],[.894,.044,.082],.005,1.17);
   b.box('nut',[s*.407,.506,0],[.085,.044,.544],.004,1.12);
   for(const z of both){
     b.box('iron',[s*.409,.321,z*.316],[.081,.415,.075],.006,.8);
     b.box('bronze',[s*.409,.21,z*.355],[.051,.041,.009],.004,1.16);
     for(const y of [.154,.46])b.stud([s*.409,y,z*.355],.013,2,'bronze',1.37,z);
   }
   // 侧耳只固定在短壁，两片铁叶之间留空。
   for(const z of both){
     b.box('iron',[s*.442,.367,z*.097],[.035,.083,.056],.006,1.21);
     b.stud([s*.462,.384,z*.097],.011,0,'bronze',1.24,s);
   }
   b.tube('iron',[[s*.452,.352,-.101],[s*.469,.346,-.106],[s*.476,.285,-.109],
     [s*.476,.265,-.08],[s*.476,.265,.08],[s*.476,.285,.109],[s*.469,.346,.106],[s*.452,.352,.101]],.013,8,1.37,{ref:X});
   b.cyl('strap',[s*.476,.266,0],.017,.121,9,1.31,2,.003);
   // 铰带与包边。前后表面保留铆钉和受力方向。
   for(const z of both){
     b.box('iron',[s*.25,.315,z*.348],[.081,.402,.022],.004,1.05);
     b.box('bronze',[s*.25,.188,z*.361],[.087,.026,.01],.002,1.03);
     for(const y of [.147,.225,.405,.479])b.stud([s*.25,y,z*.361],.012,2,'bronze',1.41,z);
   }
   b.box('iron',[s*.25,.473,-.362],[.067,.111,.02],.004,1.15);
   b.cyl('iron',[s*.25,axle[1],axle[2]],.024,.148,12,.97,0,.003);
   for(const d of both)b.cyl('bronze',[s*.25+d*.058,axle[1],axle[2]],.026,.022,12,1.4,0,.003);
   b.box('iron',[0,.128,s*.354],[.908,.067,.026],.005,.93);
   b.box('iron',[s*.442,.126,0],[.023,.066,.69],.004,.95);
   b.box('bronze',[0,.151,s*.369],[.851,.007,.005],.001,1.36);
   for(const x of [-.32,-.15,.15,.32])b.stud([x,.121,s*.369],.009,2,'lead',1.2,s);
 }
 // 缝边完整绕过四角。衬底位于实木底板上。
 b.box('velvet',[0,.166,0],[.723,.033,.535],.008,1.12);
 const rim=rect(0,0,.7,.506,.018);
 b.tube('hem',rim.map(([x,z])=>[x,.184,z]),.005,5,.99,{loop:true,ref:Y});
 for(const s of both){
   b.box('hem',[0,.461,s*.264],[.712,.009,.005],.001,.93);
   b.box('hem',[s*.359,.461,0],[.005,.009,.53],.001,.93);
 }
 // 锁板与钥匙孔。圆头销钉高于室内挂光的上缘。
 b.shape('bronze',[[-.08,.513],[-.088,.463],[-.057,.416],[-.057,.344],[0,.304],[.057,.344],[.057,.416],[.088,.463],[.08,.513]],2,.339,.369,.005,1.21);
 b.shape('iron',[[0,.317],[-.04,.353],[-.04,.41],[0,.448],[.04,.41],[.04,.353]],2,.368,.376,.002,.6);
 b.cyl('bronze',[0,.392,.38],.033,.013,12,1.32,2,.003);
 b.cyl('strap',[0,.397,.389],.012,.006,9,.33,2);
 b.box('strap',[0,.381,.389],[.013,.021,.007],0,.23);
 for(const s of both)b.stud([s*.065,.47,.373],.009,2,'iron',1.2);
 b.finish(root,'base');
}
function chestTop(root){
 const lid=group('lid',axle);lid.userData.hinge=true;root.add(lid);
 const b=new Shop(44),center=.338,r=.343;
 const arch=u=>[.026+.101*(1-u*u),center+r*u];
 const sample=(u,offset=0)=>{
   const [y,z]=arch(u),a=Math.atan2(-.202*u,r);
   return [y+cos(a)*offset,z-sin(a)*offset];
 };
 const pt=(x,u,d)=>{const [y,z]=sample(u,d);return [x,y,z]};
 // 每道桶拱板沿长边顺纹，分板接缝处切出窄亮边。抬盖后露出衬过的弧形内皮。
 for(let j=0;j<9;j++){
   const u=j/4.5-1,v=(j+1)/4.5-1;
   const [y,z]=arch((u+v)/2),a=Math.atan2(.202*(u+v)/2,r);
   const length=Math.hypot(...arch(u).map((x,k)=>x-arch(v)[k]));
   b.frame([0,y,z],[a,0,0],()=>{
     b.box('grain',[0,0,0],[.864,.043,length+.001],.004,[1.04,.81,.94,.79,.93,.87,.98,.89,1.07][j]);
     b.box('velvet',[0,-.024,0],[.758,.011,length+.003],.002,.81+.18*cos(j*1.68));
   });
 }
 for(const side of both){
   const boundary=[[-.005,-.003],[.681,-.003],...Array.from({length:10},(_,i)=>arch(1-i/4.5).reverse())];
   b.shape('nut',boundary,0,.38*side-(side<0?.055:0),.38*side+(side>0?.055:0),.002,1.3,2);
   b.box('iron',[side*.418,.013,.337],[.057,.031,.699],.004,1.09);
   for(const [x,w,t,m] of [[.25,.079,'iron',1.17],[.417,.05,'iron',.86],[.25,.013,'bronze',1.06]]){
     const z=x*side;
     const top=t==='iron'?.041:.044,under=t==='iron'?.016:.04;
     for(let j=0;j<12;j++){
       const u=j/6-1,v=(j+1)/6-1;
       b.face(t,[pt(z-w/2,u,top),pt(z+w/2,u,top),pt(z+w/2,v,top),pt(z-w/2,v,top)],Y,m);
       for(const d of both){
         const edge=z+d*w/2;
         b.face(t,[pt(edge,u,under),pt(edge,v,under),pt(edge,v,top),pt(edge,u,top)],[d,0,0],m*.76);
       }
       if(t==='iron'&&(j%3===1||j===11)){
         const mid=(u+v)/2;
         b.frame(pt(z,mid,.043),[Math.atan2(.202*mid,r),0,0],()=>b.stud([0,0,0],.012,1,'bronze',1.56));
       }
     }
   }
   // 盖内止口与铰接片。包边端板使用真厚度。
   b.tube('hem',Array.from({length:13},(_,i)=>pt(.336*side,i/6-1,-.032)),.005,5,.87,{ref:X});
   b.box('iron',[.25*side,.024,.681],[.083,.06,.023],.004,1.13);
   b.box('iron',[.25*side,.025,.012],[.074,.043,.037],.006,.83);
 }
 b.box('nut',[0,.013,.668],[.882,.03,.035],.003);
 b.box('bronze',[0,.014,.687],[.814,.013,.012],.001,1.13);
 b.box('nut',[0,.013,.01],[.887,.026,.028],.003);
 b.cyl('bronze',tongue,.017,.128,10,1.47,0,.003);
 // 拱脊镶嵌的半枚星盘，磨损处缺一段。
 b.cyl('nut',[0,.151,center],.116,.011,12,.73,1,.002);
 b.ring('bronze',[0,.157,center],.088,.088,.007,1,24,1.28);
 for(let j=0;j<8;j++)if(j!==5){
   b.frame([0,.158,center],[0,j*PI/4,0],()=>{
     const reach=j%2?.065:.098;
     b.shape('bronze',[[0,.012],[.014,.032],[0,reach],[-.014,.032]],1,0,.008,.001,j%2?.92:1.52);
   });
 }
 b.cyl('agate',[0,.162,center],.028,.012,8,1.33,1,.003);
 b.finish(lid,'arch');
 const hasp=group('hasp',tongue);lid.add(hasp);
 const k=new Shop(18);
 k.shape('bronze',[[-.04,.004],[-.048,-.047],[-.032,-.066],[-.032,-.111],[0,-.135],[.032,-.111],[.032,-.066],[.048,-.047],[.04,.004]],2,.009,.025,.003,1.11,1);
 k.cyl('iron',[0,-.094,.026],.019,.01,8,.69,2,.002);
 k.stud([0,-.094,.031],.012,2,'bronze',1.86);
 k.finish(hasp,'catch');
}
export function setOpen(root,value){
 if(root.userData.node!=='OBJ_04_1'||!Number.isFinite(Number(value)))throw TypeError('木箱开度应为 0…1');
 const amount=clamp(Number(value));
 // 锁片先向外转。开盖时保留挂灯在固定底座上，复位时动作逆序。
 root.getObjectByName('hasp').rotation.x=-.51*clamp(amount/.125);
 root.getObjectByName('lid').rotation.x=-limit*clamp((amount-.125)/.875);
 root.userData.open=amount;root.updateMatrixWorld(true);return root;
}
export function OBJ_04_1({open=0}={}){
 const r=cached('OBJ_04_1','v1',root=>{
   info(root,'chest',1,1,false,true);
   mount(root,'inner',[0,.1825,0]);mount(root,'hinge',axle,X);
   boxBody(root);chestTop(root);
 });
 return setOpen(r,open);
}
