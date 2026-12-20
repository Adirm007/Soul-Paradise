import {Kit,X,Y,Z,NX,NY,NZ,O,S,TAU,add,at,polar,steps,circle,rect,mul,socket,dye,tone as c,
 moving,ring,vessel,pebble,conduit,plank,stand,bench,openBin,net,grip,laces} from './detail.mjs';
import {basket} from './implements.mjs';
const {sin,cos,PI}=Math;
// 软袋在扎口下收紧。松口袋的物料置于内唇以下。
function sack(k,tint,open=false){
 const profile=[[0,0,.52],[.146,0,.79],[.216,.097,.93],[.217,.284,1.06],[.146,.413,1.1]];
 if(open)profile.push([.179,.449,.79],[.174,.482,1.19],[.141,.472,.8],[.128,.392,.62],[0,.39,.63]);
 else profile.push([.048,.478,.68],[.112,.559,1.06],[.088,.571,.98],[0,.543,.76]);
 vessel(k,'weave',O,profile,tint,14);
 if(!open)laces(k,[0,.456,0],.077,.011);
 for(let j=0;j<13;j++){
   const a=j*TAU/13;
   const pts=profile.slice(1,5).map(([r,y])=>polar(a,r*.99,y+.007));
   k.pipe('weave',pts,[.009,.018,.013,.005],polar(a,1,0),5,mul(tint,.73+j%3*.11));
 }
}
function pile(k,m,tint,rad,h,count,grain=false){
 // 最低面朝承托平面。堆心和外圈彼此搭接。
 pebble(k,m,O,rad*.84,h*.84,rad*.77,tint,10,.023);
 for(let i=0;i<count;i++){
   const a=i*2.39,d=rad*Math.sqrt((i+.25)/count),sz=k.random(.106,.236)*rad;
   const o=polar(a,d,Math.max(0,h*(.73-1.04*(d/rad)**2)));
   pebble(k,m,o,sz,sz*k.random(.61,1.21),sz*.88,mul(tint,k.random(.71,1.18)),grain?4:6,.044,grain?[[0,.94],[.81,1],[1,.81]]:undefined);
 }
}
function pottery(k,n,p,meta){
 if(n===1){
   pebble(k,'wet',O,.189,.272,.181,c.earth,13,.021,[[0,.54],[.19,.93],[.56,1],[.89,.84],[1,.31]]);
   for(let j=0;j<3;j++)k.loop('wet',[0,.117+j*.039,0],.176-j*.008,.171-j*.008,.009,c.clay,16,Y);
 }else if(n===2){
   vessel(k,'wet',O,[[0,0,.54],[.181,0,.66],[.202,.036,.85],[.171,.092,1.04],[.133,.198,.83],[.185,.281,1.18],[.172,.303,.96],[.142,.281,.94],[.115,.204,.73],[.123,.116,.59],[0,.094,.51]],c.clay,21);
   for(let i=0;i<4;i++)ring(k,'wet',[0,.112+i*.021,0],.169-.009*i,.014,.012,mul(c.clay,.8+i*.073),21);
   p.push(socket('mouth',[0,.303,0],Y,'坯口'));
 }else if(n===3){
   vessel(k,'biscuit',O,[[.193,0,.71],[.219,0,.9],[.233,.032,1.02],[.173,.184,1.08],[.112,.207,.92],[.103,.236,.83],[.073,.236,1.04],[.072,.21,.91],[0,.21,.87]],c.sand,20);
   vessel(k,'biscuit',O,[[0,.178,.55],[.101,.18,.65],[.157,.156,.7],[.193,0,.7]],c.clay,20);
 }else{
   for(let j=0;j<8;j++){
     const base=polar(j*2.39,j*.024,0);
     const path=steps(17,i=>add(base,polar(i*.458,.027+i*.0027,.009+.014*(.61+.61*sin(i*.59+j)))));
     k.sweep('wet',path,rect(-.006,-.012,.012,.024,.002),j%2?c.earth:c.clay,Y);
   }
 }
}
function bricks(k,n,p,meta){
 if(n===1){
   for(let i=0;i<4;i++)k.slab('biscuit',0,0,(i-1.5)*.173,.311,.093,.152,.008,mul(c.clay,.74+.066*i),.013);
 }else if(n===2){
   for(let j=0;j<5;j++)k.turn(j%2*PI/2,O,()=>{
     for(const x of S)for(let i=0;i<4;i++){
       const z=(i-1.5)*.158;
       if(j===4&&i===3&&x>0)continue;
       k.slab('brick',x*.161,j*.082,z,.311,.082,.143,.005,.81+.1*(i%3),.012);
       if(x===1&&i===1){
         const y=j*.082+.014;
         k.pipe('biscuit',[[.318,y,z-.013],[.318,y+.034,z+.013],[.318,y+.063,z-.011]],.006,X,4,c.dark);
       }
     }
   });
 }else if(n===3){
   for(let j=0;j<3;j++)for(let i=0;i<3;i++)k.slab('brick',0,j*.081,(i-1)*.153,.313,.081,.15,.005,1+.08*((j+i)%3));
   for(const s of S){
     const x=s*.091;
     k.sweep('rope',[[x,.016,-.236],[x,.248,-.236],[x,.248,.235],[x,.014,.235],[x,.013,-.235]],circle(0,0,.009,5),.94,X,{loop:true});
   }
   k.rod('rope',[-.097,.253,0],[.097,.253,0],.01,1.07,6);
 }else{
   openBin(k,'oak',0,0,0,.593,.248,.433,.78,.026);
   for(let i=0;i<22;i++){
     const x=i%4,z=Math.floor(i/4)%3;
     pebble(k,'brick',[(x-1.5)*.119,.028+Math.floor(i/12)*.108,(z-1)*.108],.076,k.random(.116,.194),.059,.91,5,.057);
   }
   for(const t of S)k.loop('iron',[t*.293,.192,0],.082,.047,.011,.81,12,X);
 }
}
function lime(k,n,p,meta){
 if(n===1)pile(k,'biscuit',c.ash,.32,.235,26,true);
 else if(n===2){
   sack(k,c.linen);
   for(let i=0;i<7;i++)pebble(k,'biscuit',polar(i*2.39,.179,0),.066,.019,.073,c.milk,8);
 }else if(n===3){
   vessel(k,'oak',O,[[0,0,.91],[.167,0,.81],[.218,.364,1.04],[.192,.361,1.14],[.152,.032,.81],[0,.032,.54]],1,15);
   for(const y of [.036,.291])ring(k,'iron',[0,y,0],.185+y*.131,.046,.014,.83);
   k.rod('wet',[0,.229,0],[0,.321,0],.17,c.milk,15,.186);
   for(let j=0;j<6;j++){
     const a=j*TAU/6,b=polar(a,.218,.355);
     k.pipe('wet',[polar(a,.128,.321),b,polar(a,.211,.167+.087*sin(j))],[.018,.021,.007],polar(a+1.57,1,0),6,c.milk);
   }
   k.pipe('iron',steps(17,i=>[.216*cos(i*PI/16),.307+.274*sin(i*PI/16),0]),.014,Z,6,.76);
 }else{
   for(let i=0;i<9;i++){
     const a=i*TAU/9;
     const at2=(t,r)=>[r*cos(t),r*sin(t)];
     k.map(([x,y,z])=>[x,y+.547*Math.max(0,Math.hypot(x,z)-.149),z],()=>k.cut('biscuit',
       [at2(a,.112),at2(a+.327,.086),at2(a+.632,.137),at2(a+.629,.252),at2(a+.316,.287),at2(a,.266)],0,.034,i%2?c.ash:c.milk,1));
   }
 }
}
function salt(k,n,p,meta){
 if(n===1)pile(k,'slip',c.salt,.292,.211,46,true);
 else if(n===2){
   for(let i=0;i<3;i++){
     const x=(i-1)*.162;
     k.slab('salt',x,0,0,.155,.138,.347,.009,.98+i*.066,.021);
     for(let j=0;j<5;j++)pebble(k,'slip',[x+k.random(-.044,.047),.131,k.random(-.132,.126)],.014,.021,.017,c.salt,4);
   }
 }else if(n===3){
   sack(k,dye('b3926b'),true);
   k.rod('slip',[0,.391,0],[0,.438,0],.135,c.salt,14,.152);
   for(let i=0;i<21;i++)pebble(k,'salt',polar(i*2.39,k.random(.086,.166),.42),.023,.049,.022,1.17,4,.014);
 }else{
   vessel(k,'slip',O,[[0,0,.7],[.144,0,.78],[.178,.044,.93],[.231,.321,1.11],[.172,.435,.94],[.089,.478,.86],[.088,.532,1.04],[.109,.544,1.21],[.099,.572,1],[.074,.572,.77],[.062,.477,.69],[.16,.414,.6],[.192,.297,.52],[.127,.052,.51],[0,.051,.46]],c.sea,19);
   ring(k,'salt',[0,.533,0],.108,.035,.018,1.03,19);
   for(const s of S)k.loop('slip',[s*.189,.36,0],.074,.094,.022,c.sea,14,Z);
   k.rod('wet',[0,.297,0],[0,.409,0],.154,dye('847a90'),17,.145);
 }
}
function bottle(k,n){
 const c0=n===2?dye('d69454'):dye('55959a');
 const form=n===2?[[0,0],[.032,0],[.112,.079],[.149,.193],[.136,.253],[.073,.317],[.041,.377],[.031,.431]]:
 [[0,0],[.099,0],[.128,.032],[.144,.247],[.108,.348],[.056,.408],[.047,.602],[.064,.627]];
 const high=form.at(-1)[1],width=form.at(-1)[0];
 const inner=form.slice(1).reverse().map(([r,y])=>[r-.017,Math.max(.026,y),.67]);
 vessel(k,'glass',O,[...form,...inner,[0,.026,.6]],c0,18);
 // 瓶底与唇口用实体色环，折射纹只表达玻璃带厚度，不烘焙室外光。
 ring(k,'slip',[0,high-.016,0],width+.005,.024,.019,mul(c0,1.52),18);
 ring(k,'slip',[0,0,0],form[1][0]+.007,.025,.022,mul(c0,.67),18);
 for(const t of S){
   const a=t*.924;
   const path=form.slice(1).map(([r,y])=>polar(a,r+.002,Math.max(.011,y)));
   k.pipe('slip',path,.006,polar(a+PI/2,1,0),5,mul(c0,1.76));
 }
}
function glass(k,n,p,meta){
 const colors=['62a6a8','8468aa','e99b4f','b2484a','7ebcda'].map(dye);
 if(n===1){
   for(let i=0;i<17;i++){
     const o=polar(i*2.397,(i%5)*.056,0);
     pebble(k,'glass',o,.071,.089+(i%3)*.053,.047,colors[i%5],5,.159,[[0,.83],[.67,1],[1,.27]]);
     k.rod('slip',o,add(o,[.032,.09+(i%3)*.053,.006]),.005,colors[i%5],5);
   }
 }else if(n===3){
   for(let j=0;j<10;j++){
     const z=(j-4.5)*.034,L=.271+k.random(0,.121);
     k.rod('glass',[-L,.017,z],[L,.017,z],.016,colors[j%5],9,.011);
     k.rod('slip',[-L,.017,z],[L,.017,z],.006,colors[j%5],7,.004);
     for(const s of S)k.rod('slip',[L*s,.017,z],[(L+.006)*s,.017,z],.012,colors[j%5],7);
   }
 }else bottle(k,n);
}
function farm(k,n,p,meta){
 if(n===1){
   basket(k,.197,.296,.277,17,11,true,meta.far);
   k.rod('sludge',[0,.017,0],[0,.239,0],.174,.63,15,.249);
   for(let i=0;i<21;i++)pebble(k,'loam',polar(i*2.39,k.random(0,.181),.222),.071,.091,.05,.61,5);
 }else if(n===2){
   sack(k,c.linen,true);k.rod('pulp',[0,.39,0],[0,.418,0],.14,c.sand,14);
   for(let i=0;i<(meta.far?19:63);i++){
     const pos=polar(i*2.39,.129*Math.sqrt(i/63),.408);
     pebble(k,'pulp',pos,.013,k.random(.016,.035),.02,i%3?c.sand:c.brass,5,.18);
   }
 }else if(n===3){
   for(const t of S)k.turn(-t*.113,[t*.089,0,0],()=>{
     const foot=steps(15,i=>{const a=i*TAU/15;return [.081*sin(a)*(.96+.15*cos(a)),.187*cos(a)];});
     k.cut('loam',foot.map(([x,z])=>[z,x]),0,.031,.62,1);
     k.cut('oak',foot.map(([x,z])=>[z,x]),.031,.127,1.28,1,[circle(-.065,0,.058,13,0,.047)]);
     pebble(k,'oak',[0,.11,.094],.083,.079,.092,1.06,9,.029);
     for(let j=0;j<8;j++){
       const [x,z]=foot[2*j%15];
       pebble(k,'sludge',[x,.009,z],.018,.039,.033,.78,6);
     }
   });
 }else{
   for(let j=0;j<(meta.far?19:39);j++){
     const a=2.39*j,d=.094*Math.sqrt(j/39),z=sin(a)*d,y=.123+cos(a)*d;
     const left=-.39-k.random(.009,.137),right=.35+k.random(.027,.141);
     k.pipe('pulp',[[left,y,z],[0,y*.81+.023,z*.87],[right,y,z]],[.016,.014,.011],Y,5,j%2?c.sand:c.brass);
   }
   for(const t of S)for(let j=0;j<3;j++)k.loop('rope',[t*.198+j*.014,.123,0],.1,.099,.008,.89,14,X);
 }
}
function fish(k,n,p,meta){
 if(n===1){
   // 只做包布、打结和绳束，取消一切生物外形。
   for(let i=0;i<5;i++){
     const z=(i%3-1)*.103+(i>2?.059:0),y=i>2?.142:.058;
     k.pipe('weave',[[-.223,y,z],[-.161,y,z],[.143,y,z],[.254,y,z]],[.022,.054,.056,.021],Y,8,i%2?c.linen:c.sand);
     for(const s of S)k.loop('rope',[s*.199,y,z],.037,.037,.006,.93,9,X);
   }
   for(const s of S)k.loop('rope',[s*.121,.097,0],.174,.104,.011,1.05,15,X);
 }else if(n===2){
   vessel(k,'oak',O,[[0,0,.71],[.154,0,.81],[.184,.179,1],[.158,.347,.91],[0,.347,.76]],1,14);
   for(const y of [.024,.147,.283])ring(k,'iron',[0,y,0],y===.147?.192:.177,.038,.018);
   for(let i=0;i<4;i++)k.block('oak',0,.361,(i-1.5)*.071,i===0||i===3?.212:.293,.029,.069,.004,[.91,1.08,.79,1.01][i]);
   ring(k,'salt',[0,.342,0],.17,.039,.025,.97);
   for(let i=0;i<19;i++)pebble(k,'slip',polar(i*TAU/19,.149,.374),.021,.019,.017,c.salt,5);
 }else if(n===3){
   for(let i=0;i<(meta.far?16:38);i++){
     const pt=polar(i*2.39,k.random(0,.241),0);
     k.turn(i*.918,pt,()=>k.slab('oak',0,0,0,k.random(.037,.139),k.random(.021,.062),.031,.004,k.random(.51,1.16),.006));
   }
 }else{
   for(let i=0;i<(meta.far?1:3);i++)k.turn(.064*i,[.016*i,.011+.021*i,0],()=>net(k,[-.298,0,-.179],[.596,0,0],[0,0,.358],11,7,.006,true));
   for(let j=0;j<4;j++)k.pipe('rope',[[.291,.033,j*.056-.091],[.367,.014,j*.057-.111],[.451,.011,j*.098-.192]],.007,Y,5);
 }
}
const branch={1:pottery,10:bricks,13:lime,16:salt,19:glass,28:farm,37:fish};
export function stock(k,trade,n,p,meta){branch[trade](k,n,p,meta);}
