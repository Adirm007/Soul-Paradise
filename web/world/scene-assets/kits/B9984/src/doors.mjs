import {S,O,X,Y,Z,D,PI,half,sin,cos,sqrt,abs,clamp,seq,max,min,put,group,port,setState,arch} from './work.mjs';
import {hatchPart,fold} from './hatch.mjs';
const travel={
 10:'8 组剪架沿 −X 从 1.30 收到 0.184 格。滑销在立条槽内上下滑动。左侧留折叠袋。',
 11:'双片绕 x=±0.568 的 Y 轴双向回摆 90°，reverse 选择背向。两面各留 0.72 格。',
 12:'地坪中心，z=−0.621 后轴绕 X 负转 99°。环把在独立石槽中抬起 76°。',
 13:'沿 WAY-14 墙线，后轴 z=0.88，等长双扇 0.397，折起 82°。上出口只允许请求全开位。',
 14:'竖向提升 1.51 格，上槽至 3.29。只供窑口操作。',
 15:'七排叶片绕水平 X 轴负转 78°，正面右侧留连杆。通风件不设通行。',
 16:'六排石齿向两侧各滑 0.755 格，墙内双槽，止动挡在 x=±1.449。'};
export const doorProfile=id=>({id:+id,travel:travel[+id],opening:[12,13].includes(+id)?'floor':'wall',
 height:({10:2.22,11:2.22,12:0,13:0,14:1.48,15:1.64,16:2.22})[id],width:id===13?.9:1.34});
export const spread=t=>1.30-1.116*clamp(t);
function scissor(b,n){
 const centers=[.275,.686,1.097,1.508,1.919];
 if(n===1){
   // 每根交叉杆长度恒定，只有载体和交点转动。
   for(let i=0;i<9;i++){
     b.layer('stile-'+i,[-.65+i*1.3/8,0,0],(o,s)=>o.position.x=-.65+i*spread(s.open??0)/8,q=>{
       q.b('iron',[0,1.11,0],[.020,2.139,.052],.003,1.17);
       for(const y of [.084,2.111]){
         q.cyl('lead',[0,y,0],.029,.021,0,1.17,8);
         q.cyl('gold',[0,y,.032],.011,.017,2,1.22,8);
       }
     },{field:'open',travel:'沿 X 向左收拢'});
     if(i===8)continue;
     for(const s of S)b.layer('cross-'+i+'-'+s,[-.65+(i+.5)*1.3/8,0,s*.041],(o,p)=>{
       const dx=spread(p.open??0)/8,r=Math.asin(dx/.391);
       o.position.x=-.65+(i+.5)*dx;o.children.filter(c=>c.isGroup).forEach(g=>g.rotation.z=s*r);
     },q=>{
       for(const y of centers){
         q.layer('strut',[0,y,0],null,m=>{
           m.b('iron',O,[.018,.391,.018],.003,1.34);
           for(const t of S)m.cyl('lead',[0,t*.1955,-s*.007],.012,.034,2,1.17,7);
         });
         q.cyl('gold',[0,y,s*.012],.016,.014,2,1.19,8);
       }
     },{field:'open',travel:'绕 Z 转，杆长 0.391'});
   }
 }else if(n===2)frame(b,2.22,'iron');
 else if(n===3){
   for(const y of [.028,2.185])for(const z of S)b.b('lead',[0,y,z*.049],[1.352,.051,.032],.004);
   for(const x of S)b.b('iron',[x*.684,1.109,-.078],[.064,2.193,.079],.005);
 }else for(const s of S)for(const y of [.113,2.067]){
   b.b('rust',[s*.658,y,0],[.038,.105,.108],.007);
   b.cyl('gold',[s*.658,y,.057],.013,.014,2);
 }
}
function frame(b,h,k,low=0,margin=.726){
 for(const s of S){
   b.b(k,[s*margin,(h+low)/2,0],[.112,h-low,.227],.012,1.21);
   for(const y of [low+.123,h-.139])b.b('iron',[s*margin,y,0],[.125,.065,.241],.005,1.13);
   for(const t of S)for(const y of [low+.123,h-.139])b.cyl('gold',[s*margin,y,t*.125],.013,.017,2);
 }
 b.b(k,[0,h+.078,0],[2*margin+.18,.156,.234],.011,1.24);
}
function moving(b,id,side,name,fn){
 const pos=({10:[.65,0,0],11:[side*.568,0,0],12:[0,0,-.621],14:O,15:[0,.893,0],16:O})[id];
 b.layer(name,pos,(m,p)=>{
   const t=clamp(p.open??0);
   if(id===10)m.position.x=-.65+spread(t);
   if(id===11){
     // 门把与压条的外包络也留在标准洞口内，背摆时不穿两侧厚墙。
     m.scale.x=.875;m.rotation.y=side*t*half*(p.reverse?-1:1);
   }
   if(id===12)m.rotation.x=-t*99*PI/180;
   if(id===14)m.position.y=t*1.51;
   if(id===15)m.rotation.x=-t*78*PI/180;
   if(id===16)m.position.x=side*t*.755;
 },fn,{field:'open',travel:travel[id]});
}
function tavern(b,n){
 if(n===1)for(const s of S)moving(b,11,s,'swing'+s,q=>{
   for(let i=0;i<6;i++){
     const u=(i+.5)*.105,x=-s*u,y=1.525+.126*cos(i*PI/5)-.08*sin(i*PI*.4);
     q.b(i%2?'pine':'oak',[x,(.565+y)/2,0],[.103,y-.565,.059],.005,1.17,1);
     const p=t=>[-s*(u+t),1.525+.126*cos((i+t/.105)*PI/5)-.08*sin((i+t/.105)*PI*.4),0];
     q.beam('nut',p(-.0525),p(.0525),.08,.047,.006,1.3);
   }
   for(const z of S){
     for(const y of [.666,1.277]){
       q.b('nut',[-s*.315,y,z*.038],[.62,.075,.035],.005);
       for(const a of [.034,.56])q.cyl('gold',[-s*a,y,z*.06],.013,.014,2,1.23,8);
     }
     q.beam('oak',[-s*.075,.726,z*.039],[-s*.573,1.214,z*.039],.029,.087,.004,1.25);
   }
   q.anchor('pivot',O,Y);
 });
 else if(n===2)frame(b,2.22,'oak',0,.735);
 else if(n===3)for(const s of S)for(const y of [.664,1.277]){
   b.b('iron',[s*.659,y,0],[.162,.081,.107],.004);
   b.cyl('lead',[s*.568,y,0],.035,.136,1,1.14,9);
   b.cyl('gold',[s*.568,y+.073,0],.039,.021,1,1.18,8);
   b.anchor('hinge'+s+'-'+y,[s*.568,y,0],Y);
 }else for(const s of S)for(const z of S){
   b.b('iron',[s*.731,.979,z*.104],[.092,.111,.062],.01,1.3);
   b.cyl('hemp',[s*.688,.979,z*.103],.043,.023,0);
 }
}
function cellar(b,n){
 if(n===1)moving(b,12,1,'stone-leaf',q=>{
   q.b('stone',[0,-.114,.619],[1.269,.083,1.235],.008);
   // 真实的环形把手槽。槽周用四块石料包合，上表面齐平。
   for(const x of S)q.b('stone',[x*.393,-.038,.618],[.483,.076,1.232],.006,1.17);
   for(const [z,d] of [[.409,.815],[1.174,.12]])q.b('stone',[0,-.038,z],[.303,.076,d],.005,1.21);
   q.b('slate',[0,-.075,.966],[.302,.014,.307],.004);
   for(const x of S){
     q.b('iron',[x*.414,-.174,.619],[.063,.062,1.216],.006,1.2);
     for(const z of [.113,.587,1.118])q.cyl('lead',[x*.414,-.214,z],.023,.023,1,1.16,8);
   }
   q.beam('iron',[-.381,-.189,.107],[.381,-.189,1.116],.055,.047,.003);
   q.anchor('axle',O,X);
 });
 else if(n===2){
   for(const s of S){
     b.b('slate',[s*.727,-.124,-.133],[.167,.248,1.898],.012);
     b.b('stone',[0,-.124,s>0?.729:-.953],[1.287,.248,.17],.009);
     b.b('iron',[s*.624,-.169,0],[.072,.022,1.203],.002,1.21);
   }
   b.b('slate',[0,-.27,-.743],[1.28,.046,.253],.004);
 }else if(n===3){
   b.cyl('iron',[0,0,-.621],.023,1.496,0);
   for(const x of S){
     b.cyl('lead',[x*.584,-.029,-.621],.034,.097,0,1.19,10);
     b.b('iron',[x*.687,-.031,-.621],[.093,.066,.092],.005);
   }
 }else for(const s of S){
   b.poly('iron',[[-.781,-.04],[-.625,-.04],[-.716,.312],[-.784,.312]],s*.589-.035,s*.589+.035,0);
   b.cyl('hemp',[s*.589,.276,-.687],.026,.044,2,1.13);
 }
}
function kiln(b,n){
 if(n===1)moving(b,14,1,'hot-face',q=>{
   q.b('iron',[0,.743,0],[1.365,1.444,.116],.014,1.14);
   for(let i=0;i<5;i++)for(let j=0;j<5;j++){
     q.b('brick',[(i-2)*.259,.184+j*.281,-.111],[.253,.275,.112],.011,.9+.26*q.rand(i,j));
   }
   for(const s of S){
     q.b('rust',[s*.604,.734,.076],[.071,1.407,.077],.005);
     q.ring('iron',[s*.398,1.47,-.092],.071,.036,2,1.31,14,.07);
     q.anchor('ear'+s,[s*.398,1.47,-.092],Y);
     for(let j=0;j<6;j++)q.cyl('lead',[s*.604,.12+.245*j,.118],.017,.016,2,1.16,8);
   }
   for(let i=0;i<4;i++)q.b('iron',[0,.151+i*.384,.078],[1.149,.061,.056],.006,1.24);
 });
 else if(n===2){
   frame(b,3.29,'brick',0,.755);
   b.b('brick',[0,1.611,-.287],[1.575,.212,.213],.015);
 }else if(n===3){
   for(const s of S){
     for(const z of [-.194,.148])b.b('iron',[s*.679,1.546,z],[.101,3.092,.046],.004);
     b.cyl('lead',[s*.408,3.174,-.092],.099,.103,0,1.11,12);
     b.b('iron',[s*.473,3.242,-.092],[.038,.193,.127],.003);
     b.cyl('gold',[s*.446,3.174,-.092],.027,.131,0);
     b.layer('haul'+s,[s*.399,3.174,-.092],(m,p)=>m.scale.y=1.642-1.51*clamp(p.open??0),q=>{
       q.cyl('iron',[0,-.5,0],.018,1,1,1.31,8);
     },{field:'open',travel:'升索缩短 1.51'});
   }
 }else for(const s of S){
   b.b('iron',[s*.647,3.049,0],[.158,.086,.298],.011,1.21);
   b.b('hemp',[s*.647,2.991,0],[.132,.031,.246],.003);
 }
}
function vent(b,n){
 if(n===1)for(let j=0;j<7;j++){
   const y=.239+.218*j;
   b.layer('louvre-'+j,[0,y,0],(o,s)=>o.rotation.x=-clamp(s.open??0)*78*PI/180,q=>{
     q.b('iron',O,[1.284,.206,.034],.006,1+.045*j);
     q.b('lead',[0,-.098,.019],[1.261,.019,.023],.003);
     q.b('slate',[0,.097,-.017],[1.261,.019,.019],.003);
     q.anchor('pivot'+j,O,X);
   },{field:'open',travel:travel[15]});
 }else if(n===2){
   frame(b,1.64,'slate');b.b('stone',[0,.061,0],[1.352,.122,.229],.009);
 }else if(n===3){
   for(let j=0;j<7;j++){
     const y=.239+.218*j;
     b.cyl('lead',[0,y,0],.013,1.717,0,1.27,8);
     b.layer('arm-'+j,[.849,y,0],(o,p)=>o.rotation.x=-clamp(p.open??0)*78*PI/180,q=>{
       q.b('iron',[0,-.069,0],[.028,.138,.031],.003,1.24);
       q.cyl('gold',[.017,-.138,0],.016,.053,0,1.14,8);
     },{field:'open',travel:'曲柄半径 0.138'});
   }
   b.layer('rod',[.886,.893,0],(o,p)=>{
     const a=clamp(p.open??0)*78*PI/180;
     o.position.y=.893-.138*cos(a);o.position.z=.138*sin(a);
   },q=>q.b('rust',O,[.021,1.354,.039],.004),{field:'open',travel:'同步七叶'});
 }else for(const z of S){
   b.b('iron',[.858,z<0?.122:1.628,.057],[.137,.056,.126],.004,1.23);
   b.cyl('gold',[.858,z<0?.122:1.628,.127],.015,.014,2);
 }
}
function sluice(b,n){
 if(n===1)for(const s of S)moving(b,16,s,'jaw'+s,q=>{
   for(let j=0;j<6;j++){
     const offset=(j%2?1:-1)*.059,u=.672*s,e=offset+s*.006,y=.027+.361*j;
     q.b(j%2?'stone':'slate',[(u+e)*.5,y+.179,0],[abs(u-e),.357,.268],.013,1.21);
     for(const z of S)for(let i=0;i<3;i++){
       const x=s*(.19+.076*i);
       q.beam('chalk',[x,y+.151,z*.136],[x+s*.098,y+.194,z*.136],.005,.014,.001,.96);
     }
   }
 });
 else if(n===2){
   for(const s of S){
     for(const t of S)b.b('slate',[s*1.073,1.1,t*.229],[.804,2.2,.143],.016);
     b.b('stone',[s*1.503,1.107,0],[.107,2.214,.588],.014);
   }
   b.b('stone',[0,2.321,0],[3.114,.221,.611],.017);
 }else if(n===3){
   for(const y of [.012,2.194]){
     b.b('iron',[0,y,0],[2.971,.023,.28],.004,1.27);
     for(const s of S)b.b('lead',[0,y,s*.141],[2.951,.027,.013],.003);
   }
 }else for(const s of S)for(const y of [.171,1.941]){
   b.b('iron',[s*1.449,y,0],[.03,.154,.309],.004);
   b.b('hemp',[s*1.435,y,0],[.014,.153,.248],.003);
 }
}

function medallion(b,x,y,z,side,k='gold',scale=1){
 b.frame([x,y,z],[0,side>0?0:PI,0],q=>{
   const r=.065*scale;
   q.poly('iron',[[0,r*1.28],[r,0],[0,-r*1.28],[-r,0]],0,.007,2);
   q.ring(k,[0,0,.01],r*.61,.011*scale,2,1.17,10,.007);
   q.cyl(k,[0,.014*scale,.013],r*.13,.011,2,1.4,6);
 });
}
function cellarExtras(b,n){
 moving(b,12,1,'face-'+n,q=>{
   if(n===1){
     q.cyl('iron',[0,-.027,.895],.018,.234,0,1.17,10);
     q.layer('lift-ring',[0,-.029,.895],(m,p)=>m.rotation.x=-clamp(p.pull??clamp((p.open??0)*8))*76*PI/180,a=>{
       a.ring('gold',[0,0,.086],.087,.021,1,1.12,14,.021);
       a.anchor('grab',[0,0,.169],Y,'绕 X 抬环 76°');
     },{field:'pull',travel:'0 到 76°'});
     q.b('iron',[0,-.16,.561],[.173,.024,.049],.004);
     q.anchor('push',[0,-.174,.561],D);
   }else if(n===2){
     q.b('iron',[-.274,-.16,1.108],[.094,.023,.209],.005);
     q.layer('slide',[-.274,-.187,1.171],(m,p)=>m.position.z=1.171-.172*clamp((p.open??0)*16),a=>{
       a.cyl('lead',O,.019,.241,2,1.21,8);
       a.cyl('gold',[0,-.041,-.081],.019,.071,1);
     },{field:'open',travel:'收闩 0.172'});
   }else if(n===3){
     for(const x of S)q.b('iron',[x*.628,-.044,.618],[.018,.086,1.224],.003,1.28);
     q.b('lead',[0,-.026,1.232],[1.23,.052,.022],.003,1.11);
   }else{
     q.ring('gold',[.309,-.002,.352],.083,.018,1,1.21,14,.006);
     for(const i of [-1,0,1])q.b('lead',[.309+.032*i,-.002,.352],[.011,.006,.102-abs(i)*.032],.002);
   }
 });
 if(n===2)b.ring('iron',[-.274,-.187,.657],.031,.021,2,1.14,9,.036);
}
function extras(b,id,n){
 if(id===12)return cellarExtras(b,n);
 if(id===15){
   moving(b,15,1,'lever-'+n,q=>{
     if(n===1){
       q.cyl('iron',[.983,0,0],.025,.204,0);
       q.b('lead',[1.053,0,.134],[.045,.048,.328],.005);
       for(const s of S){
         q.cyl('oak',[1.056,0,s*.29],.036,.134,0,1.27,8);
         q.b('iron',[1.053,0,s*.114],[.024,.033,.28],.004);
         q.anchor('vent'+s,[1.056,0,s*.29],[0,0,s]);
       }
     }else if(n===2){
       q.cyl('gold',[.961,0,0],.078,.028,0,1.16,10);
       q.b('iron',[.966,-.109,0],[.036,.127,.032],.004);
     }else if(n===3){
       for(const s of S)q.ring('lead',[s*.805,0,0],.081,.024,0,1.23,12,.026);
     }else for(const s of S)medallion(q,0,0,s*.021,s,'gold',.78);
   });
   return;
 }
 for(const side of id===11||id===16?S:[1]){
   if(n===2&&side===-1&&id===11)continue;
   const x=({10:0,11:-side*.559,14:.39,16:side*.109})[id];
   const y=({10:1.061,11:.998,14:.736,16:1.027})[id];
   const plane=({10:.062,11:.029,14:.11,16:.134})[id];
   moving(b,id,side,'fitting-'+n+'-'+side,q=>{
     for(const s of S){
       const z=id===14&&s<0?-.177:s*plane;
       if(n===1){
         const t=id===16?.013:id===11?.047:.091;
         q.b(id===16?'slate':'iron',[x,y,z+s*.004],[id===10?.052:.094,.261,.014],.005,1.3);
         if(id===16){
           q.ring('gold',[x,y,z+s*.014],.046,.011,2,1.24,12,.009);
         }else{
           q.wire(id===14?'lead':'gold',[[x,y-.094,z],[x,y-.088,z+s*t],[x,y+.088,z+s*t],[x,y+.094,z]],.011,1.14,7);
           q.cyl(id===14?'ivory':'nut',[x,y,z+s*t],.017,.125,1,1.42,8);
         }
         q.anchor('hand'+s,[x,y,z+s*t],[0,0,s],'操作面随扇');
       }else if(n===2){
         const h=y-.211;
         q.b('iron',[x,h,z],[.141,.063,.022],.004);
         q.layer('pin',[x,h,z+s*.008],(o,p)=>o.position.x=x+(id===10?-1:1)*side*.049*clamp((p.open??0)*15),a=>{
           a.cyl('lead',O,.011,.166,0,1.29,8);
           a.cyl('gold',[-side*.034,0,s*.006],.013,.014,2);
         },{field:'open',travel:'先沿 X 内收 0.049'});
       }else if(n===3){
         const low=id===11?.573:.036,h=id===14?1.416:id===11?.799:2.104;
         const u=id===10?.009:id===11?-side*.611:id===14?side*.551:side*.166;
         q.b(id===11?'nut':'iron',[u,low+h*.5,z+s*.002],[.028,h,.024],.003,1.15);
         for(let i=0;i<4;i++)q.cyl('lead',[u,low+.041+(h-.082)*i/3,z+s*.014],.009,.009,2,1.24,7);
       }else medallion(q,id===11?-side*.321:x,id===11?1.146:y+.307,z+s*.004,s,id===14?'ivory':'gold',id===10?.6:1);
     }
   });
 }
}
export function doors(b,id,s,n){
 if(id===13)hatchPart(b,s,n);
 else if(s==='B')extras(b,id,n);
 else ({10:scissor,11:tavern,12:cellar,14:kiln,15:vent,16:sluice})[id](b,n);
 b.g.userData.motion=doorProfile(id);
 b.anchor('frame-zero',O,id===12||id===13?Y:Z,'活动附件与主扇同源，开度 0 到 1');
}
export function assembleDoor(take,id,opts={}){
 id=+id;const f=doorProfile(id),g=group('DRS-'+id);
 g.userData.profile=f;
 for(const s of ['A','B'])for(let i=1;i<=4;i++)g.add(take('DRS_'+id+s+'_'+i,opts));
 port(g,'operation',id===13?[0,0,-.58]:id===12?[0,0,1.12]:[0,0,.912],Z);
 g.state=s=>{g.userData.open=clamp(s.open??0);g.userData.full=g.userData.open===1;return setState(g,s)};
 return g.state(opts);
}
