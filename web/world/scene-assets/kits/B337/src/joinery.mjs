// 同一套尖拱木线、铜包带与缺齿星盘。高柜保留闭合状态和独立顶饰。
import {Shop,info,mount,cached,rect,both,PI,TAU,abs,sin,cos,hypot,max,min,clamp,roll,plus,X,Y,Z} from './craft.mjs';
function lancet(x,y,w,h){
 const pts=[[x-w/2,y],[x-w/2,y+h-w*.56]];
 for(let i=1;i<=8;i++){
   const t=i/8;pts.push([x-w*.5*(1-t*t),y+h-w*.56*(1-t)**1.27]);
 }
 return [...pts,...pts.slice(0,-1).reverse().map(([u,v])=>[2*x-u,v])];
}
function crest(b,x,y,z,r){
 b.frame([x,y,z],[0,0,0],()=>{
   b.cyl('strap',[0,0,0],r,.029,16,1.23,2,.003);
   b.ring('bronze',[0,0,.017],r*.92,r*.92,.009,2,24,1.41);
   for(let i=0;i<12;i++){
     const a=i*PI/6;
     if(i===8)continue;
     b.frame([0,0,.017],[0,0,a],()=>{
       const q=i%3?.66:.97;
       b.shape('bronze',[[0,.09*r],[.112*r,.31*r],[0,q*r],[-.112*r,.31*r]],2,0,.017,.001,i%3?1.16:1.55);
     });
   }
   b.cyl('agate',[0,0,.033],.21*r,.017,10,1.31,2,.004);
 });
}
function panel(b,x,s){
 b.frame([x,0,.286],[0,0,0],()=>{
   b.box('nut',[0,1.134,0],[.746,1.742,.059],.008,.89,1);
   for(let n=0;n<4;n++){
     b.box('grain',[(n-1.5)*.162,1.108,.029],[.161,1.62,.038],.004,.59+.069*(n%3),1);
   }
   const edge=lancet(0,.785,.553,1.108);
   b.shape('nut',edge,2,.045,.067,.007,1.17,1);
   b.shape('grain',lancet(0,.818,.489,1.016),2,.063,.085,.016,.81,1);
   b.tube('grain',edge.map(([x,y])=>[x,y,.084]),.023,7,.97,{loop:true});
   const small=lancet(0,.837,.462,.962);
   b.tube('bronze',small.map(([x,y])=>[x,y,.086]),.0065,5,.92,{loop:true});
   // 竖向浮雕和小窗式盲拱，无透空面。
   for(const d of both){
     const leaf=lancet(d*.104,.916,.145,.567);
     b.shape('nut',leaf,2,.084,.096,.005,.97,1);
     b.shape('grain',lancet(d*.104,.939,.102,.498),2,.093,.106,.006,.8,1);
     b.box('nut',[d*.331,1.124,.052],[.083,1.712,.082],.009,1.38,1);
     b.box('grain',[d*.35,1.124,.097],[.026,1.7,.013],.004,1.12,1);
   }
   for(const y of [.324,.702,1.948]){
     b.box('nut',[0,y,.057],[.603,.103,.085],.008,1.43);
     b.box('grain',[0,y+.017,.096],[.599,.033,.023],.003,.97);
   }
   b.shape('grain',rect(0,.508,.521,.216,.034),2,.048,.087,.011,.9);
   b.shape('nut',[[0,.405],[.235,.51],[0,.611],[-.235,.51]],2,.087,.102,.005,1.04);
   for(const d of both)b.stud([d*.148,.51,.103],.016,2,'bronze',1.52);
   b.stud([0,.51,.104],.035,2,'bronze',1.32);
   crest(b,0,1.596,.101,.103);
   for(const y of [.444,1.74]){
     const q=.37*s;
     b.frame([q,y,.11],[0,0,s<0?PI:0],()=>{
       const plate=[[.034,-.052],[-.073,-.043],[-.101,-.025],[-.201,-.017],
        [-.239,0],[-.201,.017],[-.101,.025],[-.073,.043],[.034,.052]];
       b.shape('iron',plate,2,0,.018,.002,1.28);
       for(const x of [-.137,-.053])b.stud([x,0,.02],.012,2,'bronze',1.42);
       b.cyl('iron',[.038,0,.012],.027,.136,10,1.12,1,.003);
       for(const k of both)b.cyl('bronze',[.038,k*.055,.012],.029,.015,10,1.53,1,.002);
     });
   }
   // 铜环有可见孔，金属座从内侧门梃伸出。
   const u=-s*.276;
   b.shape('iron',[[u,1.303],[u+.06,1.202],[u,1.114],[u-.06,1.202]],2,.093,.117,.004,.87);
   b.cyl('bronze',[u,1.211,.14],.034,.061,12,1.54,2,.003);
   b.stud([u,1.211,.17],.021,2,'bronze',1.41);
   b.ring('bronze',[u,1.125,.151],.064,.072,.015,2,18,1.73);
 });
}
function cupboard(r){
 info(r,'cupboard',2,1,true,true);mount(r,'crest',[0,2.13,0]);
 const b=new Shop(44);
 // 双层背板，反面可以看清燕尾压条、斜撑和木销。
 for(let j=0;j<8;j++)b.box('grain',[(j-3.5)*.204,1.102,-.352],[.203,1.827,.065],.005,.62+.127*(j%3),1);
 b.box('nut',[0,1.11,-.298],[1.707,1.807,.048],.003,.57);
 for(const s of both){
   for(const t of both){
     b.box('nut',[s*.811,.0955,t*.313],[.161,.191,.151],.012,1.11,1);
     b.box('iron',[s*.811,.051,t*.313],[.175,.056,.164],.004,1.06);
     b.stud([s*.812,.05,t*.396],.015,2,'bronze',1.37,t);
   }
   for(let i=0;i<4;i++)b.box('nut',[s*.827,1.124,(i-1.5)*.18-.034],[.087,1.84,.181],.006,1.16+i*.07,1);
   b.box('grain',[s*.803,1.13,.294],[.107,1.784,.158],.013,1.04,1);
   b.cyl('nut',[s*.832,1.173,.395],.046,1.512,10,1.34,1,.005);
   for(const y of [.395,1.935]){
     b.cyl('grain',[s*.832,y,.392],.061,.12,10,1.22,1,.006);
     b.cyl('bronze',[s*.832,y,.392],.068,.027,10,1.42,1,.002);
   }
   for(const z of [-.334,.258])b.box('grain',[s*.878,1.13,z],[.037,1.803,.093],.006,.71,1);
   for(const y of [.305,1.112,1.963]){
     b.box('grain',[s*.879,y,-.04],[.039,.082,.556],.005,.91,2);
     b.stud([s*.9,y,-.204],.015,0,'bronze',1.12,s);
     b.stud([s*.9,y,.127],.015,0,'bronze',1.12,s);
   }
   b.box('nut',[s*.812,1.127,-.391],[.101,1.81,.097],.007,1.45,1);
   b.beam('grain',[-.74*s,.35,-.413-.002*s],[.74*s,1.894,-.413-.002*s],.117,.054,.006,s>0?.76:.99);
   panel(b,.376*s,s);
 }
 b.box('iron',[0,1.122,-.446],[.105,.105,.014],.004,.9);
 for(const x of [-.684,0,.684])for(const s of both){
   if(!x&&s<0)continue;
   const y=1.122+s*x*1.043;
   b.stud([x,y,-.443],.024,2,'bronze',1.19,-1);
 }
 for(const [y,w,h,d,t,k] of [[.147,1.85,.064,.846,'nut',.85],[.203,1.805,.058,.81,'grain',.77],
  [.24,1.872,.035,.862,'nut',1.06],[2.018,1.825,.072,.828,'nut',1.51],[2.077,1.897,.057,.888,'grain',.84],[2.116,1.945,.041,.928,'nut',1.08]]){
   b.box(t,[0,y,-.008],[w,h,d],.008,k);
 }
 for(let i=0;i<5;i++)b.box('grain',[0,2.142,(i-2)*.176-.015],[1.87,.024,.174],.004,.9+i*.041);
 b.box('bronze',[0,2.076,.436],[1.862,.012,.006],.001,1.34);
 b.finish(r,'case');
 const crown=new Shop(90),top=r.getObjectByName('crest');
 const line=[[-.937,0],[-.937,.083],[-.78,.105],[-.59,.114],[-.44,.145],[-.26,.23],[-.104,.283],[0,.347]];
 const edge=[...line,...line.slice(0,-1).reverse().map(([x,y])=>[-x,y])];
 crown.shape('nut',edge,2,.298,.382,.009,1.39);
 crown.tube('grain',edge.slice(1,-1).map(([x,y])=>[x,y,.38]),.019,7,1.18);
 for(const s of both){
   const leaf=[[.131,.109],[.257,.209],[.409,.146],[.69,.099],[.459,.085],[.305,.12],[.20,.093]];
   crown.shape('grain',leaf.map(([x,y])=>[x*s,y]),2,.379,.401,.003,1.18);
   for(const x of [.284,.769])crown.stud([s*x,.081,.405],.017,2,'bronze',1.43);
   crown.lathe('nut',[s*.856,0,.341],[[.008,.067],[.109,.063],[.14,.033],[.17,.042],[.249,.008]],10,1.42);
   crown.cyl('bronze',[s*.856,.142,.341],.047,.027,10,1.56,1,.004);
 }
 crest(crown,0,.179,.397,.121);
 crown.finish(top,'finial');
}
export function OBJ_06_1({crown=true}={}){
 const r=cached('OBJ_06_1','v1',cupboard);r.getObjectByName('crest').visible=!!crown;return r;
}
// 以平行弦切出真正的拼板。凳面右前侧削去短短一块，桶盖按圆口收边。
function rounds(b,r,lo,hi,count,bevel,wear=false){
 const segment=r*2/count;
 for(let j=0;j<count;j++){
   const a=-r+segment*j+.0016,z=-r+segment*(j+1)-.0016;
   const minA=Math.asin(a/r),maxA=Math.asin(z/r);
   const pts=[],n=Math.ceil((maxA-minA)*8);
   for(const s of both)for(let k=0;k<=n;k++){
     const v=minA+(maxA-minA)*(s<0?k/n:1-k/n);
     const x=s*r*cos(v),y=r*sin(v);
     const nick=wear&&x>.13&&v>.23&&v<1.01?.018*(1+.25*sin(v*22)):0;
     pts.push([x-nick,y]);
   }
   b.shape('grain',pts,1,lo,hi,bevel,.74+roll(j,count)*.43);
 }
}
function stool(root){
 info(root,'stool',1,1);mount(root,'seat',[0,.534,0]);
 const b=new Shop(82);
 // 横撑一高一低，四腿外撇。车圆榫的脚垫底面独立保持水平。
 for(const x of both)for(const z of both){
   const u=.245*x,v=.245*z;
   b.cyl('nut',[u,.022,v],.051,.044,10,1.18,1,.005,.05);
   b.frame([u,.044,v],[z*-.185,0,x*.185],()=>{
     b.lathe('grain',[0,0,0],[[-.014,.048,.77],[.014,.052],[.023,.044],[.052,.042],[.069,.034],
     [.12,.037],[.144,.045],[.163,.047],[.205,.037],[.247,.041],[.296,.054],[.334,.053],[.412,.046]],10,.8);
     b.cyl('iron',[0,.036,0],.049,.034,10,1.13,1,.003);
     b.cyl('nut',[0,.319,0],.058,.022,10,1.26,1,.003);
     b.cyl('bronze',[0,.302,0],.054,.009,10,1.31,1,.002);
   });
   b.box('nut',[x*.176,.402,z*.176],[.113,.092,.111],.009,1.35,1);
   b.cyl('nut',[x*.172,.528,z*.172],.029,.01,8,1.11,1,.002);
   b.box('nut',[x*.172,.533,z*.172],[.041,.002,.007],0,.72);
 }
 for(const s of both){
   b.box('grain',[0,.154,s*.224],[.495,.048,.052],.005,.86);
   b.box('grain',[s*.209,.212,0],[.054,.048,.462],.005,.81,2);
   b.box('nut',[s*.168,.397,0],[.08,.057,.304],.004,1.26,2);
   b.box('nut',[0,.398,s*.17],[.302,.057,.081],.005,1.31,0);
 }
 b.cyl('nut',[0,.43,0],.327,.048,32,1.19,1,.008);
 rounds(b,.359,.446,.534,3,.008,true);
 b.lathe('iron',[0,0,0],[[.448,.351],[.454,.365,1.11],[.493,.365],[.498,.351,1.15]],40,1.01,{caps:false});
 for(let k=0;k<12;k++){
   b.frame([0,0,0],[0,k*TAU/12,0],()=>{
     if(!k)b.box('iron',[0,.475,.364],[.083,.043,.011],.002,1.27);
     b.stud([0,.473,k?.365:.371],.01,2,'bronze',1.37);
   });
 }
 b.finish(root,'stool');
}
export const OBJ_07_1=()=>cached('OBJ_07_1','v1',stool);
function barrel(root){
 info(root,'barrel',1,1,false,true);
 const b=new Shop(11),n=16,curve=h=>.399-.061*((h-.495)/.496)**2;
 const levels=[0,.034,.193,.358,.497,.67,.824,.943,.978];
 const stave=(i,k,y,inner=false)=>{
   const a=TAU*(i+.5*k)/n;
   const r=curve(y)-(inner?.05:0);
   return [r*sin(a),y,r*cos(a)];
 };
 for(let i=0;i<n;i++){
   const shade=.67+.51*roll(i,77),k=.976,o=roll(i,93)*.53;
   // 每块桶片的纵纹沿桶身向上，近端与远端同一套弦长。
   for(let j=0;j<levels.length-1;j++){
     const a=levels[j],h=levels[j+1];
     const yp=stave(i,-k,a),yn=stave(i,k,a),yt=stave(i,k,h),yv=stave(i,-k,h);
     const outward=[sin(TAU*i/n),0,cos(TAU*i/n)];
     const ua=o+a*.37,ub=o+h*.37,v=.31+o*.82;
     b.face('grain',[yp,yn,yt,yv],outward,shade,[[ua,v],[ua,v+.156],[ub,v+.156],[ub,v]]);
     for(const s of both){
       const u=[s*cos(TAU*i/n),0,-s*sin(TAU*i/n)];
       b.face('nut',[stave(i,k*s,a),stave(i,k*s,h),stave(i,k*s,h,true),stave(i,k*s,a,true)],u,.63,null,1,14+i);
     }
   }
   const y=levels.at(-1);
   b.face('end',[stave(i,-k,y),stave(i,k,y),stave(i,k,y,true),stave(i,-k,y,true)],Y,1.13,undefined,0,i+11);
   b.face('nut',[stave(i,-k,.90),stave(i,-k,y),stave(i,k,y),stave(i,k,.90)].map(([x,h,z])=>[x*.858,h,z*.858]),
    [-sin(TAU*i/n),0,-cos(TAU*i/n)],.76);
 }
 // 内里用暗色背板托住木缝，不让底部或纵缝见穿。
 b.lathe('nut',[0,0,0],levels.slice(0,-1).map(y=>[y,curve(y)-.017]),n,.45,{phase:PI/n});
 rounds(b,.292,.936,.962,5,.004);
 b.cyl('nut',[0,.012,0],.331,.024,24,.81,1,.004);
 for(const [idx,y,d] of [[0,.07,.072],[1,.285,.061],[2,.712,.062],[3,.912,.072]]){
   const q=y-d/2,r=y+d/2;
   b.lathe('iron',[0,0,0],[[q,curve(q)-.009],[q+.006,curve(q+.006)+.014,1.18],[r-.006,curve(r-.006)+.014],[r,curve(r)-.008,1.29]],
     n,.98+idx*.078,{phase:PI/n,caps:false});
   for(let i=0;i<8;i++){
     b.frame([0,0,0],[0,i*PI/4+(idx%2?0:PI/n*2),0],()=>{
       const z=(curve(y)+.014)*cos(PI/n);
       if(i===1){
         b.box('iron',[0,y,z+.005],[.084,d-.009,.017],.003,1.19);
         for(const s of both)b.stud([.024*s,y,z+.016],.01,2,'bronze',1.46);
       }else b.stud([0,y,z],.011,2,idx===0||idx===3?'lead':'bronze',1.3);
     });
   }
 }
 // 塞口偏到右侧一片，外灯的正面投影落在两箍之间。
 const theta=TAU/n,y=.567;
 b.frame([0,y,0],[0,theta,0],()=>{
   b.cyl('iron',[0,0,.395],.076,.045,12,1.02,2,.005);
   b.cyl('bronze',[0,0,.418],.062,.021,12,1.39,2,.004);
   b.cyl('nut',[0,0,.44],.044,.043,12,.85,2,.004);
   b.box('grain',[0,0,.466],[.076,.024,.017],.004,.81);
 });
 mount(root,'bung',[.466*sin(theta),y,.466*cos(theta)],[sin(theta),0,cos(theta)]);
 b.finish(root,'staves');
}
export const OBJ_08_1=()=>cached('OBJ_08_1','v1',barrel);
