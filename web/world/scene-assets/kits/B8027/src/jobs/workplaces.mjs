import {Kit,X,Y,Z,NX,NY,NZ,O,S,TAU,add,polar,steps,circle,rect,mul,socket,dye,tone as c,
  moving,ring,vessel,pebble,conduit,plank,stand,bench,openBin,net} from './detail.mjs';
const {cos,sin,PI}=Math;
function tablePoint(p,x,y,z,w,d,label='操作平面'){
 const anchor=socket('work',[x,y,z],Y,label);anchor.size=[w,d];p.push(anchor);
}
function shelves(k,w,d,h,count,lean=false){
 for(const s of S)for(const b of S)k.block('oak',s*(w-.075)/2,h/2,b*(d-.071)/2,.072,h,.069,.005,.87);
 for(let i=0;i<count;i++){
   const y=.142+i*(h-.227)/(count-1);
   if(lean)k.map(([x,y,z])=>[x,y+.135*(d/2-z),z],()=>plank(k,0,y,0,w-.146,d,.041,5,.86+i*.08));
   else plank(k,0,y,0,w-.146,d,.042,4,.86+i*.052);
   for(const t of S){
     k.block('oak',t*(w/2-.037),y-.047,0,.076,.053,d,.004,.78);
     k.bolt(t*(w/2-.037),y-.043,d*.5,.012,Z);
   }
   if(lean)k.block('oak',0,y+.015,d/2-.021,w-.124,.049,.033,.003);
 }
 k.bar('oak',[-w*.47,.132,-d/2],[w*.47,h-.087,-d/2],.074,.028,.005,.77);
}
function pottery(k,n,p,meta){
 if(n===1){
   for(const t of S){
     k.block('oak',t*.414,.367,0,.084,.734,.442,.008,.83);
     k.block('oak',t*.414,.057,0,.119,.114,.781,.009,.71);
     k.bolt(t*.414,.631,.221,.021);
   }
   k.block('oak',0,.045,0,.809,.09,.118,.008,.84);
   k.block('oak',0,.632,0,.842,.079,.167,.01,.97);
   vessel(k,'biscuit',O,[[.053,.662,.71],[.46,.662,.91],[.469,.736,1.15],[.435,.742,.84],[.423,.692,.69],[.053,.692,.63],[.053,.662,.71]],c.clay,24);
   ring(k,'wet',[0,.692,0],.416,.004,.139,c.earth,24);
   moving(k,'wheel',[0,.762,0],Y,TAU,q=>{
     q.rod('iron',[0,.071,0],[0,.747,0],.042,.91,12);
     q.rod('oak',[0,.135,0],[0,.22,0],.353,.93,24);
     ring(q,'iron',[0,.143,0],.358,.062,.021,.97,24);
     for(let i=0;i<7;i++){
       const a=i*TAU/7,b=polar(a,.279,.223);q.bolt(...b,.018,Y,'iron');
       q.turn(a,O,()=>q.block('oak',0,.227,.217,.096,.018,.124,.004,1.21));
     }
     q.rod('biscuit',[0,.698,0],[0,.762,0],.26,c.clay,24,.289);
     ring(q,'wet',[0,.736,0],.294,.019,.012,c.earth,24);
     for(const s of S)q.bolt(s*.228,.756,0,.011,Y,'copper');
   });
   p.push(socket('axis',[0,.762,0],Y,'陶轮轴心'),socket('treadle',[0,.222,.282],Y,'脚轮踏点'));
   tablePoint(p,0,.762,0,.392,.392,'轮盘中心');
   meta.action='脚轮和陶盘共轴，可绕 Y 转一整圈。轮外径 .716，台沿 .938。';
 }else if(n===2){
   stand(k,0,.436,0,.524,.406,.061);
   for(let j=0;j<4;j++)k.block('oak',0,.476,-.195+j*.13,.636,.08,.128,.006,.88+j*.077);
   for(const s of S){
     k.block('iron',s*.216,.488,.261,.046,.05,.018,.004,.81);
     k.bolt(s*.216,.488,.271,.013);
   }
   tablePoint(p,0,.516,0,.61,.475,'坐面');
 }else if(n===3){
   stand(k,0,.246,0,1.175,.544,.068);
   openBin(k,'oak',0,.243,0,1.22,.285,.578,.84,.052);
   for(const s of S)k.block('iron',s*.437,.387,0,.046,.282,.587,.006,.91);
   k.layer('slurry',q=>{q.slab('wet',0,.297,0,1.109,.084,.464,.006,c.earth);for(let i=0;i<9;i++)pebble(q,'biscuit',[q.random(-.438,.439),.372,q.random(-.163,.16)],.076,.045,.049,c.clay,6);});
   p.push(socket('bed',[0,.295,0],Y,'槽底'));
 }else{
   shelves(k,1.523,.644,1.59,4);
   for(let i=0;i<4;i++)p.push(socket('tier'+i,[0,.142+i*(1.59-.227)/3,0],Y,'阴干层板'));
   tablePoint(p,0,.142,.035,1.33,.537,'首层');
 }
}
function brick(k,n,p,meta){
 if(n===1){
   bench(k,1.33,.803,.764);
   for(const t of S){
     k.block('oak',t*.53,1.203,0,.104,.878,.153,.009,.91);
     k.block('iron',t*.53,1.466,0,.117,.087,.17,.006,.97);
     k.bolt(t*.53,1.466,.091,.022);
   }
   k.block('oak',0,1.531,0,1.294,.162,.193,.009,1.07);
   ring(k,'iron',[0,1.387,0],.095,.262,.026);
   moving(k,'ram',[0,1.158,0],Y,TAU,q=>{
     q.rod('iron',[0,1.165,0],[0,1.945,0],.054,.96,12);
     const thread=steps(107,i=>polar(i*TAU/8,.056,1.203+i*.0063));
     q.pipe('iron',thread,.008,Y,4,1.39);
     q.rod('oak',[-.378,1.919,0],[.378,1.919,0],.021,1.02);
   },[0,-.177,0]);
   moving(k,'plate',[0,1.118,0],Y,0,q=>{
     q.slab('iron',0,1.034,0,.817,.131,.505,.014,.86,.027);
     q.rod('iron',[0,1.153,0],[0,1.212,0],.124,.91);
   },[0,-.177,0]);
   tablePoint(p,0,.764,0,.81,.493);
   meta.action='压头与丝杆同步下降 .177。压头底面 .857 至 1.034，回升后取放砖模。';
 }else if(n===2){
   for(const t of S){
     const x=t*.584;k.block('oak',x,.044,0,.158,.088,.729,.009);
     for(const s of S)k.bar('oak',[x,.077,s*.273],[x,.806,0],.086,.077,.007,.91);
     k.rod('iron',[x-.094,.788,0],[x+.094,.788,0],.056,.89,9);
   }
   k.block('oak',0,.143,-.212,1.124,.078,.081);
   moving(k,'turner',[0,.788,0],X,PI,q=>{
     openBin(q,'oak',0,.703,0,1.036,.17,.574,1,.043);
     q.block('oak',0,.804,0,.041,.137,.492,.003,.89);
     q.rod('iron',[.646,.788,0],[.744,.788,0],.03);
     q.bar('iron',[.732,.788,0],[.732,.968,0],.042,.041);
     q.rod('oak',[.716,.971,0],[.926,.971,0],.026);
   });
   p.push(socket('axis',[0,.788,0],X,'翻模中心'));
   meta.action='翻模绕 X 转半周。翻转净半径 .3，东侧操作柄至 x=.926。';
 }else if(n===3){
   shelves(k,1.618,.824,1.352,4,true);p.push(socket('lowLip',[0,.142,.412],Z,'坡口挡条'));
   meta.action='板面朝 +Z 每格降 .135，前挡条阻止砖坯滑落。';
 }else{
   openBin(k,'brick',0,0,0,1.612,.251,1.043,.91,.113);
   k.slab('biscuit',0,.114,0,1.384,.036,.812,.004,c.sand);
   for(let i=0;i<27;i++){
     const x=k.random(-.608,.596),z=k.random(-.324,.301);
     pebble(k,'biscuit',[x,.145,z],.093,k.random(.027,.113),.071,i%2?c.clay:c.sand,6);
   }
   p.push(socket('pit',[0,.15,0],Y,'砂面'));
 }
}
function furnace(k,p,r,h,m,metal){
 const levels=6,top=h*.79,entry=.478*h;
 const skin=m==='brick'?.95:1.11;
 const centre=[0,0,-.061];
 // 鼓腹炉膛和外圈各闭合，前方添砖券与空心短炉喉。
 vessel(k,m,centre,[[0,0,.66],[r,0,.78],[r*1.058,.118*h,.95],[r*.9,h*.603,1],[r*.69,top,.78],[r*.53,h,.97],[r*.404,h,1.14],[r*.416,.62*h,.54],[0,.61*h,.27]],skin,20);
 for(let i=0;i<levels;i++){
   const y=.156*h+i*h*.101,s=r*(1.058-.034*i);
   ring(k,m,[0,y,-.061],s,.031,.08,.79,20);
 }
 for(let i=0;i<3;i++)ring(k,'iron',[0,h*[.118,.517,.923][i],-.061],r*[1.08,.971,.601][i],.058,.064,.84,20);
 const w=r*.439,H=entry*.65;
 const door=[[-w,.105],...steps(15,i=>[-w*cos(PI*i/14),H+w*sin(PI*i/14)]),[w,.105]];
 k.cut('biscuit',door,r*.866,r+.043,c.soot);
 for(let j=0;j<11;j++){
   const t=(j1,l)=>[l*cos(j1*PI/11),H+l*sin(j1*PI/11)];
   k.cut(m,[t(j+.008,w),t(j+.992,w),t(j+.992,w+.139),t(j+.008,w+.139)],r*.748,r+.223,.91+j%2*.19);
 }
 for(const s of S)for(let i=0;i<4;i++)k.slab(m,s*(w+.068),.088+i*(H-.088)/4,r*.85+.098,.14,(H-.088)/4,r*.3+.245,.006,.88+i*.042);
 k.slab(m,0,0,r+.055,w*2+.329,.113,.552,.012);
 k.layer('grate',q=>{for(let j=-2;j<3;j++)q.block('iron',j*w*.368,.143,r+.123,.035,.054,.277,.007);});
 if(metal)for(const s of S){
   const v=[s*r*.765,.41*h,r*.613];
   k.block('iron',...v,.106,.167,.137,.011,.77);
   k.bolt(...add(v,[0,0,.066]),.039,Z,'copper');
 }
 p.push(socket('throat',[0,H,r+.148],Z,'炉口'),socket('flue',[0,h,-.061],Y,'顶口'));
}
function lime(k,n,p,meta){
 if(n===1)furnace(k,p,.596,2.103,'calc',false);
 else if(n===2){
   openBin(k,'calc',0,0,0,1.67,.496,1.186,.88,.106);
   k.layer('slurry',q=>{
     q.slab('wet',0,.111,0,1.451,.241,.965,.009,c.milk);
     for(let i=0;i<17;i++){
       const t=i*TAU/17;pebble(q,'biscuit',polar(t,.427,.331),.085,.097,.063,c.ash);
     }
   });
   p.push(socket('waterline',[0,.352,0],Y,'灰浆面'));
 }else if(n===3){
   for(const s of S){
     k.block('oak',s*.521,.684,0,.095,1.368,.124);
     k.block('oak',s*.521,.042,0,.181,.084,.728);
     k.bar('oak',[s*.521,.081,.318],[s*.521,.721,0],.064,.069);
   }
   k.block('oak',0,1.244,0,1.209,.127,.167);
   ring(k,'iron',[0,1.133,0],.086,.191,.026);
   moving(k,'paddle',[0,1.22,0],Y,TAU,q=>{
     q.rod('oak',[0,.159,0],[0,1.483,0],.043);
     for(const t of S)q.block('oak',t*.153,.281,0,.289,.189,.056,.008,.78);
     q.rod('iron',[0,1.459,0],[.322,1.459,0],.024);
     q.rod('oak',[.317,1.444,0],[.317,1.641,0],.023);
   });
   p.push(socket('axis',[0,1.22,0],Y,'搅轴'));meta.action='搅轴绕 Y 整圈。底叶半径 .30，柄端半径 .34。';
 }else{
   for(const x of S)for(const z of S)k.block('oak',x*.368,.522,z*.368,.076,1.044,.077);
   for(const s of S)k.block('oak',0,1.01,s*.361,.802,.081,.078);
   vessel(k,'iron',O,[[.097,.457,.61],[.113,.457,.91],[.113,.583,.88],[.487,1.119,1.19],[.487,1.227,1.06],[.46,1.227,1.26],[.46,1.121,.72],[.097,.591,.69],[.097,.457,.61]],1,12);
   ring(k,'copper',[0,1.17,0],.499,.043,.023);
   p.push(socket('discharge',[0,.457,0],NY,'出灰口'),socket('hopper',[0,1.227,0],Y,'料口'));
 }
}
function saline(k,n,p,meta){
 if(n===1||n===2){
   const pan=n===1,w=pan?1.64:1.5,d=pan?1.24:.414;
   if(pan){
     k.slab('salt',0,0,0,w,.153,d,.006,.77,.009);
     for(const s of S){
       k.block('salt',0,.218,s*.571,w,.158,.098,.006,.92);
       for(const a of S)k.block('salt',s*.77,.218,a*.338,.1,.158,.467,.006,.88);
       k.block('salt',s*.77,.169,0,.1,.052,.218,.005,.83);
     }
   }else{
     for(const t of S){
       k.block('oak',t*.497,.073,0,.091,.146,.552);
       k.block('oak',t*.497,.031,0,.152,.062,.605);
     }
     k.block('oak',0,.168,0,w,.054,.308,.004,.79);
     for(const t of S)k.block('oak',0,.218,t*.154,w,.158,.099,.005,.9);
   }
   const surface=pan?.521:.104;
   k.block('wet',0,.212,0,w,.032,surface*2,.001,dye('b59d92'));
   for(const s of S){
     const a=socket(s<0?'W':'E',[w*.5*s,.228,0],[s,0,0],'卤槽口');a.width=.208;p.push(a);
     for(let j=0;j<21;j++)pebble(k,'slip',[k.random(-w*.42,w*.42),.222,s*(surface-.003)],.031,k.random(.01,.044),.022,c.salt,4);
   }
   p.push(socket('level',[0,.228,0],Y,'卤水面'));meta.action='两侧通水口宽 .208，水面 .228，实底 .195。槽架与方池格心距 1.57。';
 }else if(n===3){
   for(const s of S){
     k.block('oak',0,.052,s*.257,1.229,.104,.158);
     for(const d of S)k.bar('oak',[d*.493,.088,s*.257],[0,.747,s*.257],.081,.092,.006);
     k.block('iron',0,.746,s*.257,.192,.155,.121,.014);
   }
   moving(k,'wheel',[0,.735,0],Z,TAU,q=>{
     q.rod('iron',[0,.735,-.347],[0,.735,.417],.054);
     for(const s of S){
       q.loop('oak',[0,.735,s*.106],.531,.531,.038,.89,28,Z);
       q.loop('iron',[0,.735,s*.106],.565,.565,.013,.83,28,Z);
     }
     for(let i=0;i<12;i++){
       const a=i*TAU/12;
       const pos=(u,v,z)=>[u*cos(a)-v*sin(a),.735+u*sin(a)+v*cos(a),z];
       q.map(([x,y,z])=>pos(x,y,z),()=>{
         q.block('oak',0,.28,0,.049,.535,.081,.004,.92);
         openBin(q,'oak',0,.496,0,.186,.138,.19,.98,.018);
         q.block('copper',0,.588,.099,.184,.033,.011,.002,.92);
         q.bolt(0,.537,.146,.017);
       });
     }
     q.bar('iron',[0,.735,.382],[.209,.735,.382],.036,.032);
     q.rod('oak',[.207,.735,.374],[.207,.735,.534],.021);
   });
   p.push(socket('axis',[0,.735,0],Z,'水轮轴心'),socket('scoop',[0,.228,0],Y,'取卤面'));
   meta.action='提水斗绕 Z 整圈，半径 .642，轴心 .735，前柄到 z=.534。';
 }else{
   vessel(k,'salt',O,[[.393,0,.81],[.503,0,.82],[.511,.495,.86],[.549,.513,.93],[.549,.617,1],[.389,.617,1.06],[.371,.511,.72],[.393,0,.81]],1,18);
   k.rod('wet',[0,.149,0],[0,.167,0],.392,dye('777078'),18);
   for(const x of S)k.block('oak',x*.452,1.079,0,.094,1.073,.105);
   k.block('oak',0,1.619,0,1.133,.094,.118);
   moving(k,'windlass',[0,1.322,0],X,TAU,q=>{
     q.rod('oak',[-.639,1.322,0],[.562,1.322,0],.059);
     for(let j=0;j<8;j++)q.loop('rope',[-.091+.026*j,1.322,0],.064,.064,.013,.9,13,X);
     q.bar('iron',[-.611,1.322,0],[-.611,1.322,.192],.042,.032);
     q.rod('oak',[-.599,1.322,.191],[-.744,1.322,.191],.022);
   });
   k.rod('rope',[0,1.321,.063],[0,.144,.063],.012);
   p.push(socket('waterline',[0,.167,0],Y,'井面'),socket('axis',[0,1.322,0],X,'绞盘'));
   meta.action='绞盘可整圈转，绳为井面定位线，未悬挂提桶。';
 }
}
function glass(k,n,p,meta){
 if(n===1)furnace(k,p,.684,1.862,'brick',true);
 else if(n===2){
   bench(k,1.585,.639,.763);
   for(const x of S){
     const j=x*.574;
     for(const side of S)k.bar('iron',[j,.767,side*.132],[j,.973,side*.038],.041,.045,.005);
     k.rod('iron',[j-.071,.951,0],[j+.071,.951,0],.033,.91);
     for(const s of S)k.rod('copper',[j,.914,s*.033],[j,1.03,s*.109],.022,.78);
   }
   p.push(socket('pipe',[0,1.008,0],X,'吹管轴线'));
   tablePoint(p,0,.763,.182,.828,.228);
 }else if(n===3){
   k.slab('brick',0,0,0,1.168,.242,.941,.017,.71);
   for(const s of S)k.slab('brick',s*.478,.24,0,.211,.712,.919,.012,.94);
   k.block('brick',0,.591,-.389,1.007,.706,.154,.006,.71);
   k.slab('brick',0,.944,0,1.186,.171,.969,.018);
   k.slab('biscuit',0,.252,0,.741,.102,.788,.008,c.ash);
   for(const y of [.207,.966])k.block('iron',0,y,0,1.182,.048,.964,.006,.79);
   moving(k,'fireDoor',[-.41,.622,.536],Y,-PI*.57,q=>{
     q.slab('iron',0,.258,.52,.816,.686,.091,.012,.89,.061);
     q.slab('brick',0,.3,.483,.692,.583,.076,.011,.84);
     for(const y of [.367,.818])q.block('iron',0,y,.581,.801,.046,.047,.005,1.21);
     q.loop('copper',[.284,.571,.614],.059,.103,.016,.86,12,X);
   });
   for(const y of [.37,.813])k.rod('copper',[-.415,y-.051,.538],[-.415,y+.051,.538],.034);
   tablePoint(p,0,.354,.071,.68,.572,'窑床');meta.action='门左轴外开 102.6°，外扫半径 .84。窑内物料在开门后取放。';
 }else{
   stand(k,0,.624,0,1.449,.793);
   k.block('iron',0,.63,0,1.571,.093,.879,.009);
   for(let i=0;i<9;i++)k.slab('calc',(i-4)*.169,.676,0,.165,.061,.825,.006,.81+i%3*.06);
   for(const t of S)k.block('iron',t*.769,.686,0,.029,.147,.864,.003,.76);
   tablePoint(p,0,.737,0,1.438,.771,'冷床板面');
 }
}
function farm(k,n,p,meta){
 if(n===1){
   for(const s of S){
     k.block('oak',s*.663,.767,0,.093,1.534,.127);
     k.block('oak',s*.663,.045,.046,.129,.09,.579);
     k.bar('oak',[s*.663,.083,.299],[s*.663,.635,.034],.047,.057);
   }
   for(const y of [.219,1.323])k.block('oak',0,y,0,1.489,.129,.079);
   for(let i=0;i<5;i++){
     const x=(i-2)*.241;
     k.pipe('iron',[[x,1.325,.013],[x,1.238,.16],[x,1.292,.184]],.016,X,6);
     k.bolt(x,1.34,.043,.014,Z);
     p.push(socket('hook'+i,[x,1.257,.15],Z,'挂点'));
   }
 }else if(n===2){
   for(const s of S){
     for(const z of S)k.bar('oak',[s*.491,0,z*.311],[s*.491,.664,-z*.163],.085,.077,.005);
     k.block('iron',s*.491,.414,0,.106,.088,.162,.008);
     k.bolt(s*.491,.414,.088,.021,Z);
   }
   k.block('oak',0,.287,-.111,1.249,.091,.083,.007);
   k.block('oak',0,.524,0,1.414,.073,.159,.007);
   tablePoint(p,0,.56,0,1.213,.136,'搁犁横梁');
 }else if(n===3){
   for(const x of S)for(const z of S)k.block('oak',x*.587,.415,z*.429,.079,.83,.079);
   for(let j=0;j<6;j++)for(const s of S){
     k.block('oak',0,j*.124+.079,s*.449,1.231,.106,.042,.004,.73);
     k.block('oak',s*.607,j*.124+.079,0,.043,.106,.842,.004,.89);
   }
   k.layer('compost',q=>{
     q.slab('loam',0,.008,0,1.112,.456,.764,.031,.54);
     for(let i=0;i<39;i++)pebble(q,'sludge',[q.random(-.45,.449),.428,q.random(-.271,.27)],.112,q.random(.082,.211),.109,.96,6);
   });
   p.push(socket('mouth',[0,.793,0],Y,'投料口'));
 }else{
   bench(k,1.491,.974,.611);
   k.slab('weave',0,.611,0,1.431,.026,.916,.004,c.linen);
   for(const s of S)k.block('oak',0,.651,s*.465,1.481,.082,.039,.005);
   for(let j=0;j<23;j++)k.rod('rope',[(j-11)*.062,.638,-.451],[(j-11)*.062,.638,.451],.004,.75,4);
   tablePoint(p,0,.642,0,1.374,.823,'席面');
 }
}
function fish(k,n,p,meta){
 if(n===1){
   for(const x of S){
     for(const z of S)k.bar('oak',[x*.779,.008,z*.301],[x*.779,1.792,0],.069,.087,.006,.82);
     k.block('oak',x*.779,.041,0,.113,.082,.687);
   }
   k.rod('oak',[-.877,1.71,0],[.877,1.71,0],.048);
   for(const y of [.446,1.644])k.rod('rope',[-.766,y,.041],[.766,y,.041],.013);
   net(k,[-.698,.446,.041],[1.396,0,0],[0,1.198,0],14,11,.006);
   for(const t of S)k.loop('rope',[t*.779,1.709,0],.091,.083,.013,.93,12,X);
   p.push(socket('beam',[0,1.712,0],Y,'挂网杆'));
 }else if(n===2){
   bench(k,1.524,.813,.777);
   for(const t of S)k.block('oak',t*.733,.804,0,.054,.104,.794,.005,.74);
   k.block('oak',0,.804,-.37,1.47,.098,.043,.005,.84);
   for(let i=0;i<23;i++)pebble(k,'slip',[k.random(-.611,.62),.776,k.random(-.312,-.242)],.013,.012,.018,c.salt,4);
   tablePoint(p,0,.777,.073,1.361,.556);
 }else if(n===3){
   stand(k,0,.307,0,.832,.745,.079);
   k.block('iron',0,.339,0,.913,.103,.824);
   for(const t of S)k.block('oak',t*.412,.897,0,.075,1.058,.803,.006,.61,1);
   k.block('oak',0,.912,-.365,.791,1.048,.079,.007,.64);
   for(let i=0;i<5;i++)k.rod('iron',[-.41,1.206,i*.109-.218],[.41,1.206,i*.109-.218],.013);
   k.cut('iron',rect(-.428,-.474,.856,.948,.043),1.39,1.474,.92,1,[circle(0,0,.113,14)]);
   conduit(k,'iron',[0,1.467,0],[0,1.837,0],.131,.023);
   moving(k,'smokeDoor',[-.414,.84,.454],Y,-PI*.595,q=>{
     for(let j=0;j<5;j++)q.block('oak',(j-2)*.163,.881,.436,.161,1.004,.068,.005,.64+j*.064);
     for(const y of [.487,1.246])q.block('iron',0,y,.486,.824,.066,.03,.005,.86);
     q.loop('iron',[.298,.851,.508],.05,.084,.014,1.08,12,X);
   });
   for(const y of [.479,1.241])k.rod('iron',[-.416,y-.068,.451],[-.416,y+.063,.451],.036);
   p.push(socket('flue',[0,1.837,0],Y,'排烟口'),socket('hook',[0,1.206,0],NY,'挂杆'));meta.action='箱门绕左侧 Y 轴外开 107.1°，半径 .84。无烟火和内容物。';
 }else{
   stand(k,0,.657,0,1.216,.708);
   plank(k,0,.719,0,1.307,.766,.068,5);
   for(const z of S){
     for(const x of S)k.block('oak',x*.611,.979,z*.339,.054,.577,.054);
     k.block('oak',0,1.248,z*.34,1.289,.051,.057);
     net(k,[-.597,.722,z*.338],[1.194,0,0],[0,.512,0],13,5);
     k.block('oak',z*.617,1.248,0,.051,.047,.688);
     net(k,[z*.617,.722,-.331],[0,0,.662],[0,.512,0],7,5);
   }
   tablePoint(p,0,.719,0,1.114,.581,'笼底');
 }
}
export const areas={1:pottery,10:brick,13:lime,16:saline,19:glass,28:farm,37:fish};
