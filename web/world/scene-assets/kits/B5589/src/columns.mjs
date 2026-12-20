import {Kit,T,X,NX,Y,NY,Z,NZ,O,S,TAU,polar,steps,add,mul,rot,rect,circle,socket,faces} from './kit.mjs';
import {strap,cleat,pin,boss,tenon,plinth,tide,spacer,splitPost,brokenBeam,shore} from './joinery.mjs';

export const specs=new Map();
function series(id,code,material,profile,rise=0){
  const chain=id===12;
  const spec={id,code,material,profile,rise,base:chain?.28:.4,body:chain?.6:1.6,head:chain?.2:.4,
    pitch:3,seat:.56,extension:.4,extensions:chain||rise?0:2,offset:chain?2.4:0,level:chain?2.4:3.2-rise};
  specs.set(id,spec);return spec;
}
export function meta(id){return specs.get(id)}
export function column(name,id,step,n,opts){
  const s=specs.get(id);
  if(!s||n>4)throw Error('未知承重件 '+name);
  const k=new Kit(id*317+n*537+step.charCodeAt(0)*2+109*opts.variant);
  const brief={section:s.profile,material:s.material,pitch:s.pitch,level:s.level,step:s.extension};
  let ports=[];
  if(step==='A'){
    const h=[0,s.base,s.body,s.head,s.extension][n];
    ports=faces(h);
    if(n===1)ports.push(socket('stand',[0,-s.offset,1],Z,'建议站位，另查支撑面'));
    if(n===3&&id===12)ports.push(socket('ceiling',[0,h,0],Y,'上层板下缘'));
    s.A(k,n,h,opts);
  }else if(step==='B'){
    if(n<=2){
      const l=(s.pitch-s.seat)/(n===1?2:4);
      ports=[socket('west',[-l,0,0],NX,'座边底线'),socket('east',[l,n===2?s.rise:0,0],X,n===1?'座边底线':'半跨对合')];
      s.beam(k,n===1?'full':'half',opts);
    }else{
      const m=.28;
      ports=[socket('foot',O,NY,'柱头顶面'),socket('east',[m,0,0],X),socket('south',[0,0,m],Z)];
      if(n===4)ports.push(socket('west',[-m,0,0],NX),socket('north',[0,0,-m],NZ));
      const cap={3:.302,4:.294,7:.284,8:.285}[id];
      if(cap)k.map(([x,y,z])=>[x,Math.max(0,y*.28/cap),z],()=>s.hub(k,n===4,opts));
      else s.hub(k,n===4,opts);
    }
  }else{
    if(n===1){
      ports=[socket('foot',O,NY,'断首底面，不接上层')];
      s.ruin(k,opts);
    }else if(n===2){
      ports=[socket('west',[-1.22,0,0],NX),socket('east',[1.22,0,0],X)];
      s.beam(k,'break',opts);
    }else if(n===3){
      ports=[socket('axis',O,Y,'柱身箍心下缘'),socket('release',[0,0,.45],Z,'正面松扣')];
      k.layer('clamp',p=>s.clamp(p,opts));
    }else{
      const h=s.level;
      ports=faces(h);ports.push(socket('release',[0,.26,.45],Z,'松楔'));
      k.layer('shore',p=>shore(p,h,id,[4,7,12].includes(id),opts.far));
    }
  }
  return k.finish(name,ports,brief);
}

// 01 · 旧橡木方柱。受力处只露木销与平铁，不做层叠托斗。
const square=series(1,'square','oak','0.34×0.34 方木，护角最外 0.39');
square.A=(k,n,h,{far})=>{
  if(n===1){
    k.slab('stone',0,0,0,.58,.125,.58,.018,.92,.048);
    k.slab('stone',0,.125,0,.47,.075,.47,.01,1.2);
    k.block('oak',0,.3,0,.34,.2,.34,.015,.7,1);
    strap(k,.238,.335,.335,.07,'iron',!far);
    for(const a of steps(4,i=>i*TAU/4))k.turn(a,O,()=>{
      k.block('iron',.137,.324,.177,.076,.152,.019,.003,1);
      k.block('iron',-.137,.324,.177,.076,.152,.019,.003,1);
      if(!far)for(const x of S)k.bolt(x*.136,.366,.185,.017);
    });
  }else if(n===2||n===4){
    k.block('oak',0,h/2,0,.34,h,.34,.014,n===2?1:.94,1);
    if(n===4)strap(k,.199,.337,.337,.064,'iron',!far);
    else{
      for(const s of S){
        k.block('oak',s*.092,h*.52,.169,.012,h*.79,.007,.001,.52,1);
        if(!far)pin(k,0,h-.17,s*.17,.026,mul(Z,s));
      }
      if(!far)for(const a of [0,Math.PI/2])k.turn(a,O,()=>cleat(k,.123,.105,.204,.176));
    }
  }else{
    k.block('oak',0,.123,0,.34,.246,.34,.013,1,1);
    k.block('oak',0,.301,0,.59,.198,.46,.013,1.15,0);
    strap(k,.073,.337,.337,.079,'iron',!far);
    for(const s of S){
      tenon(k,0,.287,.23,s,.102,.076);
      k.bar('oak',[s*.137,.1,0],[s*.257,.238,0],.077,.308,.009,.97);
    }
  }
};
square.beam=(k,kind,{far})=>{
  const half=kind==='half',broken=kind==='break',l=half?.61:1.22;
  if(broken)for(const s of S)brokenBeam(k,'oak',s*l,s*.26,0,.266,.262,-s,1);
  else k.block('oak',0,.14,0,2*l,.28,.262,.012,1,0);
  for(const s of S){
    const x=s*(l-.113);
    for(const z of S){
      cleat(k,x,.14,.277,.14,'iron',z,.061);
      if(!far)pin(k,s*(l-.239),.15,z*.13,.025,mul(Z,z));
    }
  }
  if(half)k.cut('oak',[[-.608,0],[-.608,-.45],[.166,0]],-.094,.094,.83);
  if(!half&&!broken)for(const s of S)tenon(k,.134,.143,.131,s,.116,.091);
};
square.hub=(k,cross,{far})=>{
  k.block('oak',0,.14,0,.54,.28,.54,.012,.89,0);
  for(const a of cross?[0,1,2,3]:[0,1])k.turn(a*Math.PI/2,O,()=>{
    k.block('oak',0,.14,.265,.262,.252,.03,.006,1.38,2);
    if(!far)for(const s of S)cleat(k,.193*s,.14,.257,.273,'iron',1,.042);
  });
  if(!cross)for(const a of [Math.PI,Math.PI*1.5])k.turn(a,O,()=>tenon(k,0,.132,.27,1,.1,.085));
  k.slab('iron',0,.27,0,.304,.01,.304,.003,.76);
};
square.ruin=k=>{splitPost(k,'oak',.34,.34,.86);strap(k,.265,.336,.336);cleat(k,-.119,.505,.23,.178);};
square.clamp=k=>{
  for(const y of [.049,.205])strap(k,y,.345,.345,.071);
  for(const a of [0,Math.PI])k.turn(a,O,()=>{cleat(k,0,.128,.232,.202,'copper',1,.095);boss(k,0,.128,.216,.044);});
};

import {masonry,hub,ringClamp,sliver,voussoirRuin,profile} from './masonry.mjs';
// 02 · 单圆心采石拱，顶石下探。拱座在接头两侧各多留一掌落脚。
const ash=series(2,'voussoir','stone','柱身 0.46 方，起拱托石 1.10 方',.8);
ash.A=(k,n,h,{far})=>{
  if(n===1)plinth(k,.738,h,'stone',[.97,.94,1.03]);
  else if(n===2||n===4){
    for(let i=0;i<Math.round(h/.4);i++){
      const w=i%2?.451:.46;
      k.slab('stone',0,i*.4,0,w,.4,w,.013,k.random(.81,1.21),.039);
      if(!far)for(const s of S){
        for(let j=0;j<4;j++){
          const x=k.random(-.161,.13),y=i*.4+k.random(.06,.32);
          k.rod('stone',[x,y,s*w*.5],[x+.023,y+.019,s*w*.5],.008,.55,4,.003);
        }
        if(i===2&&s===1)tide(k,0,i*.4+.174,w*.5,.081);
      }
    }
  }else{
    k.slab('stone',0,0,0,.513,.083,.513,.011,.82);
    const sections=[[.083,.48],[.166,.638],[.192,.72],[.287,1.01]].map(([y,w])=>
      rect(-w/2,-w/2,w,w,.05).map(([x,z])=>[x,y,-z]));
    k.loft('stone',sections,1,{tones:[.72,.85,1.23,1]});
    k.slab('stone',0,.287,0,1.10,.113,1.10,.014,1.24,.044);
  }
};
ash.beam=(k,kind,{far})=>{
  masonry(k,kind,{far});
  if(!far&&kind==='full')for(const s of S)tide(k,0,.913,s*.229,.071,s);
};
ash.hub=(k,cross,{far})=>hub(k,cross,'stone',1,far);
ash.ruin=k=>voussoirRuin(k,'stone',.46);
ash.clamp=k=>{for(const y of [.049,.213])strap(k,y,.465,.465,.085);for(const s of S)cleat(k,s*.072,.136,.23,.262);};

// 05 · 双层弯橡木。两边从石托起脚，铁带绕过整束，在弧顶以铆钉锁住。
const ribs=series(5,'ribs','oak','双肋 0.16×0.28，净缝 0.055，石托 1.12 方',.8);
ribs.A=(k,n,h,{far})=>{
  if(n===1){
    plinth(k,.66,.31,'stone',1.06);k.slab('iron',0,.31,0,.51,.09,.405,.009,1.16);
  }else if(n===2||n===4){
    for(const s of S)k.block('oak',s*.1075,h/2,0,.16,h,.28,.012,s===1?1.18:.91,1);
    for(const y of n===2?[.1,h*.59,h-.1]:[.19]){
      k.block('oak',0,y,0,.056,.122,.243,.004,.76,0);
      strap(k,y,.373,.278,.074,'iron',!far);
    }
    if(!far&&n===2)for(const s of S)pin(k,s*.106,.745,.14,.024);
  }else{
    for(const s of S)k.cut('oak',[[s*.028,0],[s*.188,0],[s*.393,.204],[s*.241,.204]],-.14,.14,1.15,2,[],1);
    k.slab('iron',0,.17,0,.83,.054,.41,.009,1.22);
    k.slab('stone',0,.224,0,.94,.076,.55,.012,.84);
    k.slab('stone',0,.30,0,1.12,.1,1.12,.014,1.36);
    strap(k,.074,.452,.28,.058,'iron',!far);
  }
};
ribs.beam=(k,kind,{far})=>{
  const {point}=profile(.93,.791,.27),off=kind==='half'?.61:0;
  const p=(t,s,z)=>{const [x,y]=point(t*.965,s);return [x+off,y,z];};
  const paths=kind==='break'?[[-1,-.22],[.25,1]]:kind==='half'?[[-1,0]]:[[-1,1]];
  for(const [a,b] of paths){
    const n=Math.ceil((b-a)*(far?5:10));
    for(const [rad,w,t] of [[.26,.139,1.08],[.776,.138,.85]]){
      k.sweep('oak',steps(n+1,i=>p(a+(b-a)*i/n,rad,0)),rect(-w/2,-.168,w,.336,.012),t,Z);
    }
    for(const t of [-.976,-.56,-.19,0,.19,.56,.976]){
      if(t-.027<a||t+.027>b||far&&Math.abs(t)===.19)continue;
      k.sweep('iron',[p(t-.027,.514,0),p(t,.514,0),p(t+.027,.514,0)],rect(-.15,-.182,.30,.364,.012),1.1,Z);
      for(const s of S)for(const v of [.23,.78])k.bolt(...p(t,v,.182*s),.021,mul(Z,s));
    }
  }
  for(const s of kind==='half'?[-1]:S){
    k.block('stone',off+s*1.07,.036,0,.3,.072,.39,.012,1.16);
    k.block('iron',off+s*1.07,.083,0,.278,.042,.36,.006,1.05);
  }
};
ribs.hub=(k,cross,{far})=>{
  hub(k,cross,'stone',1.18,far,1);
  if(!far)for(const a of cross?[0,1,2,3]:[0,1])k.turn(a*TAU/4,O,()=>cleat(k,0,.146,.241,.286));
};
ribs.ruin=k=>{for(const s of S)k.turn(0,[s*.107,0,0],()=>splitPost(k,'oak',.16,.28,s===1?.66:.92,.24,s===1?1:1.22));strap(k,.193,.377,.28);};
ribs.clamp=k=>{for(const y of [.04,.145,.25])strap(k,y,.381,.287,.055,'iron',false);for(const s of S)cleat(k,s*.107,.141,.276,.174,'copper');};

// 03 · 一周十二条实凹槽。柱颈把槽收回圆环，腰带按完整角度闭合。
const marble=[1.54,1.40,1.16];
const flute=series(3,'flute','stone','径 0.44，12 槽，铜环外径 0.51');
function laurel(k,y,r,far){
  k.band('iron',y,.094,r,.03,1.28,24);
  for(const q of [.003,.078])k.band('copper',y+q,.014,r+.006,.012,1.18,24);
  if(!far)for(let i=0;i<12;i++)k.turn(i*TAU/12,O,()=>{
    k.cut('copper',[[-.041,y+.047],[0,y+.017],[.041,y+.047],[0,y+.077]],r-.009,r+.003,1.23);
    k.bolt(0,y+.047,r+.003,.009,Z,'iron',1.15);
  });
}
function flutes(k,h,far){
  const n=far?24:48;
  const ring=(y,depth)=>steps(n,i=>polar(i*TAU/n,.22-depth*(.5-.5*Math.cos(i*TAU*12/n)),y));
  const bands=[[0,0],[.047,0],[.094,.029],[h-.096,.029],[h-.045,0],[h,0]];
  k.loft('stone',bands.map(([y,d])=>ring(y,d)),marble,{tones:[.84,1,1,.95,1,.87]});
  for(const y of [.012,h-.039])k.band('stone',y,.027,.232,.018,1.46,24);
}
flute.A=(k,n,h,{far})=>{
  if(n===1){
    k.slab('stone',0,0,0,.728,.108,.728,.015,marble,.076);
    k.spin('stone',[[0,.108],[.327,.108],[.353,.143,1.38],[.341,.192,1.72],[.293,.215],[.268,.251,1.42],[.245,.288],[.239,.4,1.48],[0,.4]],24);
    laurel(k,.298,.251,far);
  }else if(n===2||n===4)flutes(k,h,far);
  else{
    k.spin('stone',[[0,0],[.226,0],[.236,.098],[.257,.135],[.31,.247,1.47],[.346,.28,1.66],[.326,.315],[0,.315]],24);
    laurel(k,.006,.244,far);
    for(let i=0;i<(far?6:12);i++)k.turn(i*TAU/(far?6:12),O,()=>{
      k.bar('stone',[0,.128,.248],[0,.277,.34],.047,.036,.008,[1.77,1.61,1.39],X);
    });
    k.slab('stone',0,.31,0,.714,.09,.714,.012,marble,.05);
  }
};
flute.beam=(k,kind,{far})=>{
  const l=kind==='half'?.61:1.22,broken=kind==='break';
  for(const s of S){
    const end=broken?.286:0,len=l-end,mid=s*(l+end)*.5;
    k.slab('stone',mid,0,0,len,.071,.433,.009,marble);
    k.block('stone',mid,.142,0,len,.142,.341,.009,mul(marble,.87));
    k.slab('stone',mid,.213,0,len,.067,.458,.009,marble);
    for(const z of S){
      k.block('copper',mid,.11,z*.174,len,.019,.015,.003,1.12);
      const count=Math.ceil(len/.23);
      for(let j=0;j<count;j++){
        const x=s*(end+len*(j+.5)/count);
        k.block('stone',x,.161,z*.176,.093,.086,.039,.007,marble);
        if(!far)k.bolt(x,.16,z*.196,.022,mul(Z,z));
      }
    }
    if(broken)sliver(k,s*.262,.224,.086,.062);
  }
  if(kind==='half')k.cut('stone',[[-.61,0],[-.61,-.242],[-.44,-.224],[-.36,-.079],[-.12,0]],-.15,.15,marble);
};
flute.hub=(k,cross,{far})=>{hub(k,cross,'stone',marble,far,1);if(!cross)laurel(k,.079,.275,far);};
flute.ruin=(k,{far})=>{
  flutes(k,.435,far);
  const ring=(high)=>steps(24,i=>polar(i*TAU/24,.22-.022*(i%2),high?.659+.101*Math.cos(i*.262)+k.random(-.047,.052):.435));
  k.loft('stone',[ring(false),ring(true)],marble);
  if(!far)sliver(k,.095,.718,0,.054,'stone',marble);
};
flute.clamp=k=>ringClamp(k,.29,.234,'copper',24);

// 04 · 工字腹板的圆孔贯通。竖段与横段同一套铆接端板，外露销帽可双面观察。
const truss=series(4,'web','iron','工字截面 0.38×0.22，腹板厚 0.048，净孔径 0.186');
function web(k,h,far){
  const n=Math.round(h/.4);
  const cuts=steps(n,i=>circle(0,.2+.4*i,.093,far?8:14));
  k.cut('iron',rect(-.159,0,.318,h),-.024,.024,1.12,2,cuts);
  for(const s of S){
    k.block('iron',s*.172,h/2,0,.036,h,.22,.005,1.18);
    for(const z of S){
      k.bar('iron',[s*.147,0,z*.034],[s*.147,h,z*.034],.019,.025,.004,.81);
      if(!far)for(let i=0;i<n;i++)k.loop('iron',[0,.2+i*.4,z*.024],.103,.103,.009,1.69,14);
    }
  }
  for(const y of [0,h-.069])for(const s of S){
    k.block('iron',0,y+.0345,s*.032,.284,.069,.016,.003,1.32);
    for(const x of S)k.bolt(x*.102,y+.034,s*.04,.019,mul(Z,s));
  }
}
truss.A=(k,n,h,{far})=>{
  if(n===1){
    k.slab('stone',0,0,0,.709,.163,.59,.014,.74);
    k.slab('iron',0,.163,0,.637,.055,.535,.012,1.36);
    for(const x of S)for(const z of S){
      const p=[x*.244,.214,z*.194];
      k.rod('iron',p,add(p,Y,.082),.023,1.22,8);
      k.rod('copper',add(p,Y,.01),add(p,Y,.052),.046,1.03,6);
    }
    for(const x of S){
      k.block('iron',x*.172,.309,0,.036,.182,.22,.005,1.32);
      k.cut('iron',[[x*.185,.217],[x*.292,.217],[x*.185,.374]],-.047,.047,1.17);
    }
    k.block('iron',0,.309,0,.318,.182,.048,.005,1.1);
    for(const s of S)k.block('copper',0,.293,.03*s,.203,.062,.024,.004,.77);
  }else if(n===2||n===4)web(k,h,far);
  else{
    k.block('iron',0,.155,0,.373,.31,.217,.016,.79);
    k.slab('iron',0,.31,0,.702,.09,.521,.013,1.28);
    for(const x of S)for(const z of S){
      k.cut('iron',[[x*.17,.052],[x*.174,.31],[x*.315,.31]],z*.084-.019,z*.084+.019,1.46);
      if(!far)cleat(k,x*.12,.148,.259,.116,'copper',z,.054);
    }
  }
};
function girder(k,a,b,far,depth=.212){
  const L=b-a,x=(a+b)/2,n=Math.max(1,Math.round(L/.31));
  k.cut('iron',rect(a,.03,L,.22),-.021,.021,1.11,2,steps(n,i=>circle(a+(i+.5)*L/n,.14,.069,far?8:12)));
  for(const y of [.0175,.2625])k.block('iron',x,y,0,L,.035,depth,.005,1.27);
  for(const z of S)for(const q of [a+.033,b-.033])cleat(k,q,.14,.209,.029,'iron',z,.043);
}
truss.beam=(k,kind,{far})=>{
  if(kind==='break'){
    girder(k,-1.22,-.298,far);girder(k,.203,1.22,far);
    k.cut('iron',[[-.31,.002],[-.107,-.043],[-.099,-.025],[-.192,.024],[-.31,.036]],-.095,.095,1.14);
    k.cut('iron',[[.212,.25],[.082,.204],[.045,.257],[.212,.279]],-.08,.081,1.33);
  }else if(kind==='half'){
    girder(k,-.61,.61,far);
    k.cut('iron',[[-.61,0],[-.61,-.46],[.153,0]],-.032,.032,1.24,2,[circle(-.417,-.127,.082)]);
    k.bar('iron',[-.584,-.44,0],[.121,-.014,0],.045,.119,.005,1.38);
  }else girder(k,-1.22,1.22,far);
};
truss.hub=(k,cross,{far})=>{
  for(const y of [0,.228])k.slab('iron',0,y,0,.549,.052,.549,.007,1.13);
  k.block('iron',0,.141,0,.194,.185,.194,.019,.85);
  for(const i of [0,1,2,3])k.turn(i*TAU/4,O,()=>{
    if(i<2||cross){
      k.block('iron',0,.14,.18,.056,.184,.199,.008,1.15);
      k.block('iron',0,.14,.264,.237,.253,.032,.006,1.34);
    }else if(!far)boss(k,0,.14,.1,.07);
    for(const x of S)k.bolt(x*.104,.28,.192,.022,Y);
  });
};
truss.ruin=k=>{
  k.cut('iron',[[-.158,0],[.158,0],[.158,.49],[.074,.431],[.051,.583],[-.09,.639],[-.158,.516]],-.024,.024,1.1,2,[circle(0,.2,.093)]);
  k.block('iron',-.172,.323,0,.036,.646,.22,.006,1.12);
  k.sweep('iron',[[.172,0,0],[.172,.416,0],[.224,.567,.001],[.335,.586,.042]],rect(-.018,-.11,.036,.22,.005),1.42);
  for(const s of S)cleat(k,.096,.063,.114,.032,'copper',s);
};
truss.clamp=k=>{
  for(const s of S){
    k.cut('iron',rect(-.198,0,.396,.315,.031),s*.128-.016,s*.128+.016,1.32,2,[circle(0,.148,.059)]);
    k.block('iron',.206*s,.155,0,.029,.286,.286,.007,.98);
    for(const x of S)for(const y of [.06,.245])k.bolt(x*.137,y,s*.142,.031,mul(Z,s));
  }
};

// 06 · 上下错半砖。两长边交替转九十度包角，暗砂浆退入面层 0.012。
const bond=series(6,'bond','brick','砖墩 0.54 方，四皮续高，外挑腰线进深 0.09',.8);
function courses(k,y,count,w=.54,d=.1,far=false){
  k.block('stone',0,y+count*d*.5,0,w-.022,count*d,w-.022,.006,.37);
  for(let j=0;j<count;j++)k.turn(j%2*Math.PI/2,[0,y+j*d,0],()=>{
    const pad=w/3;
    const brick=(x,z,u,v)=>{
      const t=k.random(.72,1.29);
      if(far)k.block('brick',x,d*.5,z,u-.004,d-.004,v-.004,.005,t);
      else k.slab('brick',x,0,z,u-.004,d-.004,v-.004,.0055,t,.014);
    };
    for(const s of S){
      brick(s*pad*.5,s*pad,pad*2,pad);brick(-s*pad,s*pad*.5,pad,pad*2);
    }
    brick(0,0,pad,pad);
  });
}
bond.A=(k,n,h,{far})=>{
  if(n===1){
    k.slab('stone',0,0,0,.757,.123,.757,.014,.74);
    courses(k,.123,2,.625,.096,far);
    k.slab('brick',0,.315,0,.586,.085,.586,.012,1.08);
  }else if(n===2||n===4){
    if(n===4)courses(k,0,4,.54,.10,far);
    else{
      courses(k,0,9,.54,.1,far);
      k.slab('brick',0,.9,0,.596,.071,.596,.011,.83);
      k.slab('stone',0,.971,0,.703,.069,.703,.011,1.22);
      k.slab('brick',0,1.04,0,.644,.06,.644,.009,1.21);
      courses(k,1.1,5,.54,.1,far);
    }
  }else{
    courses(k,0,1,.63,.092,far);
    courses(k,.092,1,.786,.098,far);
    courses(k,.19,1,.956,.098,far);
    k.slab('stone',0,.288,0,1.11,.112,1.11,.015,[1.32,1.19,1.07],.032);
  }
};
bond.beam=(k,kind,{far})=>{
  masonry(k,kind,{m:'brick',width:.429,blocks:21,ink:1.07,far,lip:.012,marks:false});
  // 浅色锁砖压住两侧窄券，拱腹仍露出最内一排竖砖。
  for(const s of S)k.turn(0,[0,0,s*.216],()=>{
    masonry(k,kind,{m:'brick',width:.04,blocks:25,ink:.83,clear:.988,rise:.88,
      band:.127,end:1.15,far:true,keystone:false,marks:false,lip:0});
  });
  if(kind==='full')k.cut('stone',[[-.087,.781],[.087,.781],[.129,1.08],[-.129,1.08]],-.254,.254,[1.45,1.31,1.2]);
};
bond.hub=(k,cross,{far})=>{
  courses(k,0,2,.555,.092,far);
  k.slab('stone',0,.184,0,.556,.096,.556,.012,1.33);
  for(let i=0;i<(cross?4:2);i++)k.turn(i*TAU/4,O,()=>k.block('brick',0,.089,.274,.39,.17,.012,.003,1.2));
};
bond.ruin=(k,{far})=>{
  courses(k,0,4,.54,.1,far);
  for(const s of S)k.slab('brick',-.081*s,.4,.18*s,.354,.095,.173,.008,1.17);
  k.slab('brick',-.18,.4,-.094,.167,.09,.349,.008,.92);
  k.slab('brick',-.173,.496,.089,.17,.095,.352,.007,1.28);
  sliver(k,.061,.495,-.169,.061,'brick');sliver(k,-.024,.497,.174,.062,'stone');
};
bond.clamp=k=>{
  strap(k,.118,.546,.546,.166,'iron',true);
  for(const s of S)cleat(k,s*.237,.121,.238,.298,'copper');
  k.block('oak',0,.136,.302,.315,.083,.025,.006,1.17);
};

// 07 · 六管在环箍内分路，留出前侧观察缝。剖开的半壳可独立撤下。
const mains=series(7,'pipes','copper','外径 0.49，6 路支管径 0.103，中管径 0.162');
function pipes(k,h,far,exposed=false){
  k.rod('iron',O,[0,h,0],.081,1.08,far?8:12);
  for(let i=0;i<6;i++){
    const a=TAU*i/6;
    k.turn(a,O,()=>{
      k.rod(i===2?'iron':'copper',[0,0,.153],[0,h,.153],.0515,i%2?.87:1.27,far?6:10);
      const y=h*(.42+.043*(i%3));
      k.band('iron',y-.047,.094,.063,.016,1.3,8,[0,0,.153]);
      if(!far)k.band('copper',y-.019,.038,.068,.016,1.36,10,[0,0,.153]);
    });
  }
  for(const y of [.008,h-.086]){
    k.band('iron',y,.078,.243,.043,1.23,16);
    for(let i=0;i<6;i++)k.stud('copper',i*TAU/6,.242,y+.04,.021,1.55);
  }
  if(exposed)k.layer('shell',p=>{
    for(const s of S){
      const pts=steps(8,i=>polar(s*(.68+i*.35),.225,0));
      const ring=[...pts,...steps(8,i=>polar(s*(.68+(7-i)*.35),.21,0))].map(([x,,z])=>[z,x]);
      p.cut('copper',ring,.19,h-.304,[.82,.96,.96],1);
      p.rod('iron',[...pts[0].slice(0,1),.19,pts[0][2]],[pts[0][0],h-.304,pts[0][2]],.012,1.18,6);
      for(const y of [.253,h-.36])p.stud('copper',s*.776,.222,y,.016,1.56);
    }
  });
}
mains.A=(k,n,h,{far})=>{
  if(n===1){
    k.slab('stone',0,0,0,.691,.117,.691,.016,.88,.119);
    k.spin('iron',[[0,.117],[.316,.117],[.321,.175,1.26],[.254,.217],[.229,.309],[.251,.324],[.251,.4,1.14],[0,.4]],16);
    k.band('copper',.251,.047,.257,.033,1.2);
    for(let i=0;i<8;i++)k.bolt(...polar(i*TAU/8,.284,.204),.025,Y);
  }else if(n===2||n===4)pipes(k,h,far,n===2);
  else{
    k.spin('iron',[[0,0],[.248,0],[.248,.086],[.21,.113],[.21,.244],[.284,.287],[.281,.342],[0,.342]],16);
    for(let i=0;i<6;i++)k.turn(i*TAU/6,O,()=>k.pipe('copper',[[0,.082,.21],[0,.194,.221],[0,.276,.266],[0,.35,.274]],.034,X,8,1.12));
    k.slab('iron',0,.336,0,.647,.064,.647,.011,1.41,.086);
    k.band('copper',.027,.042,.256,.015);
  }
};
mains.beam=(k,kind,{far})=>{
  const intervals=kind==='half'?[[-.61,.61]]:kind==='break'?[[-1.22,-.206],[.246,1.22]]:[[-1.22,1.22]];
  for(const [a,b] of intervals){
    const l=b-a;
    k.block('iron',(a+b)/2,.244,0,l,.072,.293,.009,1.13);
    for(let i=-1;i<=1;i++){
      const bend=kind==='break'?.025*(i+2):0;
      const u=a>0?bend:0,v=b<0?bend:0;
      const path=[[a,.112-u,i*.115],[a+.14,.112,i*.115],[b-.14,.112,i*.115],[b,.112-v,i*.115]];
      k.pipe('copper',path,.052,Z,far?6:10,i===0?.77:1.22);
      if(bend){
        const x=a>0?a:b;
        k.rod('iron',[x,.112-u-v,i*.115],[x+(a>0?-.007:.007),.112-u-v,i*.115],.038,.21);
      }
    }
    for(const x of l>1.4?[a+.116,0,b-.116]:[a+.106,b-.106]){
      k.loop('iron',[x,.126,0],.213,.106,.02,1.22,14,X);
      k.block('iron',x,.019,0,.083,.038,.179,.007,1.18);
      for(const s of S)k.bolt(x,.126,s*.231,.021,mul(Z,s));
    }
  }
};
mains.hub=(k,cross,{far})=>{
  k.slab('iron',0,0,0,.514,.28,.514,.018,1.07,.064);
  for(const i of [0,1,2,3])k.turn(i*TAU/4,O,()=>{
    if(cross||i<2)for(const x of [-.115,0,.115])k.rod('copper',[x,.112,.241],[x,.112,.28],.059,1.35);
    else if(!far)tide(k,0,.14,.257,.11);
  });
  k.band('copper',.252,.032,.19,.036,1.03);
};
mains.ruin=k=>{
  for(let i=0;i<6;i++)k.turn(i*TAU/6,O,()=>{
    const h=.542+.199*Math.sin(i*8);
    k.rod('copper',[0,0,.153],[0,h,.153],.052,.9+i*.095);
    k.band('copper',h-.033,.067,.054,.012,1.25,10,[0,0,.153]);
    k.rod('iron',[0,h,.153],[0,h+.001,.153],.042,.17);
  });
  k.rod('iron',O,[0,.581,0],.087,1.22);
  k.band('iron',.072,.091,.243,.04,1.31);
};
mains.clamp=k=>{ringClamp(k,.284,.244);tide(k,0,.136,.295,.048);};

// 11 · 两片斜撑分夹外挑梁，销头从两侧穿出。支点内缩，露出端木。
const outrigger=series(11,'outrigger','oak','双夹柱 0.14×0.29，合宽 0.38，双侧悬臂外挑至 ±0.714');
outrigger.A=(k,n,h,{far})=>{
  if(n===1){
    k.slab('stone',0,0,0,.727,.153,.603,.02,.89);
    k.block('oak',0,.231,0,.646,.156,.392,.014,.91,0);
    for(const x of S){
      k.block('iron',x*.121,.353,0,.19,.094,.348,.01,1.15);
      for(const z of S)pin(k,x*.202,.212,z*.195,.029,mul(Z,z));
    }
  }else if(n===2||n===4){
    for(const s of S)k.block('oak',s*.12,h/2,0,.14,h,.29,.008,s===1?.83:1.09,1);
    for(const y of n===2?[.115,.926,1.451]:[.17]){
      k.block('oak',0,y,0,.101,.19,.234,.01,.75,0);
      for(const z of S){
        k.block('oak',0,y,z*.174,.471,.116,.069,.006,1.29,0);
        if(!far)for(const x of S)pin(k,x*.119,y,z*.208,.026,mul(Z,z));
      }
    }
  }else{
    for(const x of S)k.block('oak',x*.12,.118,0,.14,.236,.29,.008,.87,1);
    k.block('oak',0,.303,0,1.428,.194,.335,.012,1.14,0);
    for(const x of S)for(const z of S){
      k.cut('oak',[[x*.068,.023],[x*.193,.023],[x*.535,.319],[x*.353,.319]],z*.175-.032,z*.175+.032,1.06);
      pin(k,x*.393,.28,z*.207,.025,mul(Z,z));
      k.block('iron',x*.613,.303,z*.172,.057,.18,.019,.004,.98);
    }
  }
};
outrigger.beam=(k,kind,{far})=>{
  const half=kind==='half',broken=kind==='break',l=half?.61:1.22;
  if(!broken)k.block('oak',0,.14,0,2*l,.28,.278,.011,1.18,0);
  else for(const s of S)brokenBeam(k,'oak',s*l,s*.29,0,.28,.278,-s,.91);
  for(const x of half?[-1]:S){
    for(const z of S){
      const root=x*(l+.16),end=x*(l-.58);
      k.bar('oak',[root,-.81,z*.223],[end,.038,z*.223],.124,.083,.01,z>0?1.09:.94);
      k.block('iron',end,.062,z*.174,.141,.178,.129,.009,1.08);
      if(!far){
        pin(k,end,.053,z*.266,.033,mul(Z,z));
        pin(k,root,-.78,z*.267,.03,mul(Z,z));
      }
    }
    k.block('oak',x*(l+.16),-.792,0,.156,.13,.443,.011,1,2);
  }
};
outrigger.hub=(k,cross,{far})=>{
  k.block('oak',0,.065,0,.552,.13,.342,.009,1.09,0);
  k.block('oak',0,.205,0,.34,.15,.559,.01,.92,2);
  for(const a of cross?[0,1,2,3]:[0,1])k.turn(a*TAU/4,O,()=>{
    k.block('iron',0,.135,.242,.276,.072,.076,.005,1.27);
    if(!far)for(const x of S)k.bolt(x*.106,.14,.281,.019);
  });
  if(!cross)for(const i of [2,3])k.turn(i*TAU/4,O,()=>pin(k,0,.14,.251,.038));
};
outrigger.ruin=k=>{
  for(const s of S)k.turn(0,[s*.12,0,0],()=>splitPost(k,'oak',.14,.29,.773+s*.123));
  for(const z of S){
    k.block('oak',0,.29,z*.176,.437,.119,.075,.008,1.02);
    for(const x of S)pin(k,x*.12,.288,z*.213,.032,mul(Z,z));
  }
  k.bar('oak',[.076,.444,.194],[.465,.795,.23],.089,.083,.009,1.36);
};
outrigger.clamp=k=>{
  for(const s of S){
    k.block('oak',0,.115,s*.174,.513,.228,.056,.009,1.16,0);
    for(const x of S)pin(k,x*.118,.112,s*.206,.032,mul(Z,s));
    k.rod('iron',[s*.219,.115,-.223],[s*.219,.115,.229],.021,.93);
  }
};

import {bind,fray} from './joinery.mjs';
// 08 · 根盘偏心收束。续段两端切平并同径，叉枝在托座内侧抱住木梁。
const crotch=series(8,'crotch','bark','径 0.338 原木，根脚约 0.94，叉宽 0.86');
function log(k,p,r=.165,t=1,far=false,axis=Z){
  k.sweep('bark',p,circle(0,0,r,far?7:10,.113),t,axis);
}
crotch.A=(k,n,h,{far})=>{
  if(n===1){
    const rs=steps(12,i=>.96+.131*Math.cos(i*19.27));
    const ring=(r,y,shift)=>rs.map((f,i)=>add([shift,y,0],polar(.113+i*TAU/12,r*(y===.4?1:f),0)));
    k.loft('bark',[ring(.303,0,-.036),ring(.239,.136,-.03),ring(.188,.321,.008),ring(.169,.4,0)],1.13,{tones:[.68,.96,1.1,1]});
    for(let i=0;i<5;i++)k.turn(i*TAU/5,O,()=>{
      log(k,[[0,.26,.139],[.024,.14,.264,.83],[.027,.055,.445,.55]],.085,1.18,far,X);
      if(!far)sliver(k,.104,.001,.244,.087,'shale');
    });
  }else if(n===2){
    log(k,[[0,0,0],[0,.163,0,1.06],[.047,.741,-.032,.92],[-.031,1.257,.021,1.04],[0,1.494,0],[0,h,0]],.169,1.18,far);
    log(k,[[.02,.612,.046],[-.075,.769,.216,.78],[-.11,.871,.281,.65]],.082,1.07,far,X);
    log(k,[[.021,1.013,0],[.176,1.154,-.111,.86],[.23,1.28,-.138,.69]],.07,1.19,far);
    bind(k,[0,.126,0],Y,.181,far?2:3);
  }else if(n===4){
    log(k,[[0,0,0],[0,.105,0,1.14],[0,.22,0,1.06],[0,h,0]],.169,1.13,far);
    bind(k,[0,.126,0],Y,.19,far?2:4,.025);
  }else{
    log(k,[[0,0,0],[0,.182,0,1.03],[0,.321,0,1.21],[0,.4,0,1.1]],.169,1.09,far);
    for(const s of S){
      log(k,[[s*.053,.11,0],[s*.201,.189,0,.93],[s*.344,.326,.024*s,.73],[s*.344,.4,.024*s,.74]],.106,s>0?1.24:1.12,far);
    }
    bind(k,[0,.091,0],Y,.182,3);
    k.rod('rope',[-.162,.072,.107],[.161,.248,.112],.019,1.33,6);
  }
};
crotch.beam=(k,kind,{far})=>{
  const intervals=kind==='half'?[[-.61,.61]]:kind==='break'?[[-1.22,-.295],[.178,1.22]]:[[-1.22,1.22]];
  for(const [a,b] of intervals){
    // 束绳处削去一薄层树皮，缆圈外缘留在 0.28 厚的梁位内。
    log(k,[[a,.14,0],[a+.155,.14,0],[a+(b-a)*.46,.153,.023,.936],[b-.133,.14,0],[b,.14,0]],.131,1.18,far);
    for(const x of [a+.096,b-.096]){
      bind(k,[x,.14,0],X,.134,far?2:4,.023);
      if(!far)fray(k,[x,.138,.134],x<0?1:-1,.014);
    }
  }
  if(kind==='break')for(const x of S)for(let j=0;j<4;j++){
    const a=x<0?-.296:.183;
    k.rod('oak',[a,.102+j*.023,.057],[a-x*k.random(.02,.146),.091+j*.023,.073],.017,1.16,5,.003);
  }
  if(kind==='half')log(k,[[-.617,-.371,0],[-.356,-.152,.022,.94],[.097,.036,.001,.81]],.066,1.07,far);
};
crotch.hub=(k,cross,{far})=>{
  log(k,[[-.28,.135,0],[.28,.135,0]],.134,1.17,far);
  log(k,[[0,.152,cross?-.28:-.145],[0,.152,.28]],.122,1.28,far,Y);
  for(const s of S){
    bind(k,[.19*s,.14,0],X,.138,2,.025);
    if(cross||s===1)bind(k,[0,.152,.189*s],Z,.129,2,.025);
    k.rod('rope',[-.174,.235,s*.094],[.177,.234,-s*.099],.017,1.28,5);
  }
};
crotch.ruin=(k,{far})=>{
  log(k,[[0,0,0],[0,.273,0,1.02],[-.057,.628,-.032,.88]],.169,1.03,far);
  log(k,[[0,.346,0],[.183,.602,0,.95],[.255,.667,.011,.72]],.093,1.21,far);
  for(let i=0;i<6;i++)k.rod('oak',[-.171+i*.044,.57,-.017],[-.189+i*.043,.761+.072*Math.sin(i*9.5),-.033],.023,1.29,5,.004);
  bind(k,[0,.213,0],Y,.18,3,.021);
};
crotch.clamp=k=>{
  bind(k,[0,.116,0],Y,.185,6,.029);
  for(const s of S)k.rod('oak',[s*.038,0,.173],[s*.063,.247,.178],.024,1.26,6);
  k.rod('rope',[-.103,.217,.14],[.104,.017,.17],.023,1.21);
  fray(k,[.09,.042,.18],1,.013);
};

// 09 · 柱脚和岩顶从同一层石床切开。岩脉朝上折回，边缘有一条反向的盐线。
const quarry=series(9,'outcrop','shale','留柱接面径 0.57，腰部偏心，底缘小于 1.12',.8);
function rockShaft(k,levels,rough=.136){
  const r=steps(11,i=>1+rough*Math.cos(i*17.72));
  const rings=levels.map(([y,size,x,dz=0,rock=0])=>r.map((f,i)=>{
    const a=i*TAU/11+.18;
    return add([x,y,dz],polar(a,f*size*(1+rock*Math.sin(i*7.37)),rock*Math.cos(8.3*i)*.22));
  }));
  k.loft('shale',rings,[1.03,1.13,1.31],{tones:levels.map((e,j)=>j===0?.76:j%3===1?.92:j%3===2?1.16:1)});
}
quarry.A=(k,n,h,{far})=>{
  if(n===1){
    rockShaft(k,[[0,.493,-.018],[.096,.431,-.024,.02,.135],[.157,.364,.01,-.017,.094],[.4,.285,0]]);
    if(!far)for(let j=0;j<5;j++){
      const a=j*TAU/5;
      sliver(k,Math.cos(a)*.409,.001,Math.sin(a)*.411,.105+.042*Math.sin(j*8),'shale',1.29);
    }
  }else if(n===2){
    rockShaft(k,[[0,.285,0],[.214,.261,.03,.01,.064],[.42,.286,.064,-.02,.02],[.465,.238,.048,0,.039],
      [.77,.215,.076,0,.139],[1.116,.277,-.014,.018,.111],[1.232,.301,-.038,.04,.094],[1.3,.266,-.031,.052,.04],[h,.285,0]]);
    if(!far){
      for(const [x,y,z] of [[-.08,.36,.23],[.112,.692,.214],[.014,1.142,.281],[.16,1.232,.238]]){
        k.rod('stone',[x,y,z-.025],[x+.034,y+.119,z-.013],.017,[1.24,1.33,1.37],4,.002);
      }
    }
  }else if(n===4)rockShaft(k,[[0,.285,0],[.162,.278,.022,-.046,.117],[.251,.31,0,0,.084],[h,.285,0]]);
  else rockShaft(k,[[0,.285,0],[.125,.324,.046,-.009,.146],[.259,.487,.014,.022,.128],[h,.529,0]]);
};
function bed(k,a,b,r){
  const pts=steps(6,i=>a+(b-a)*i/5);
  const low=x=>.748*(1-Math.pow(Math.abs(x)/1.22,3.09));
  for(let i=0;i<5;i++){
    const x=pts[i],X=pts[i+1];
    const h=low(x),H=low(X),p=.5*(x+X),d=.314+.07*Math.cos(p*29);
    const q=Math.min(Math.abs(x),Math.abs(X))<1e-6?1.08:1.065-.062*Math.sin(p*7)**2;
    k.cut('shale',[[x,h],[p,Math.max(.008,.5*(h+H)-.051)],[X,H],[X,q],[x,q]],-d,d,[1.14,1.22,1.48]);
    if(i%2===1&&!r){
      k.cut('shale',[[x+.028,h+.103],[p,h+.036],[X-.01,H+.105],[X-.016,H+.157],[x+.055,h+.18]],-d-.031,d+.033,1.39);
    }
  }
}
quarry.beam=(k,kind,{far})=>{
  if(kind==='half')k.turn(0,[.61,0,0],()=>bed(k,-1.22,0,far));
  else if(kind==='break'){bed(k,-1.22,-.254,far);bed(k,.483,1.22,far);}
  else{bed(k,-1.22,0,far);bed(k,0,1.22,far);}
};
quarry.hub=(k,cross,{far})=>{
  rockShaft(k,[[0,.278,0],[.401,.259,0,.006,.085],[.756,.266,.037,-.018,.094],[1.049,.274,0]]);
  for(let i=0;i<(cross?4:2);i++)k.turn(i*TAU/4,O,()=>{
    k.cut('shale',[[-.247,.003],[.226,.016],[.192,.603],[.238,1.033],[-.255,1.036],[-.225,.44]],.099,.28,1.14);
    if(!far)sliver(k,.03,.485,.218,.126,'shale');
  });
};
quarry.ruin=k=>{
  rockShaft(k,[[0,.285,0],[.338,.236,.036,-.041,.065],[.498,.224,-.026,.018,.233],[.716,.201,.005,0,.66]]);
  sliver(k,-.168,.317,.063,.13,'stone');
};
quarry.clamp=k=>{
  for(const a of steps(6,i=>i*TAU/6))k.turn(a,O,()=>k.block('oak',0,.152,.344,.122,.304,.079,.009,.98,1));
  for(const y of [.073,.216])k.band('iron',y,.061,.412,.039,1.18,12);
  for(const y of [.1,.241])k.stud('copper',0,.402,y,.028,1.41);
};

// 10 · 两根斜肋从柱端分开，以四个向心斜面抱住同一块锁石。
const vault=series(10,'vault','stone','束柱外径 0.434，四肋外展 ±0.38，锁石厚 0.37',.8);
const pale=[1.33,1.52,1.85];
function columnettes(k,h,far){
  k.rod('shale',O,[0,h,0],.16,1.04,10);
  for(let i=0;i<8;i++){
    const a=i*TAU/8,c=polar(a,.151,0);
    k.rod(i%2?'stone':'shale',c,add(c,Y,h),.061,i%2?pale:1.48,far?5:8);
  }
  for(const y of [0,h-.065]){
    k.band('stone',y,.064,.23,.036,1.34,16);
    if(!far)k.band('copper',y+.019,.021,.236,.014,1.31,16);
  }
}
vault.A=(k,n,h,{far})=>{
  if(n===1){
    k.slab('shale',0,0,0,.754,.109,.754,.016,1.15,.131);
    k.spin('stone',[[0,.109],[.346,.109],[.324,.165,1.28],[.254,.202,1.41],[.245,.242,.95],[0,.242]],12);
    k.rod('shale',[0,.235,0],[0,.4,0],.16,1.15,10);
    for(let i=0;i<8;i++){
      const p=polar(i*TAU/8,.151,.217);
      k.rod('stone',p,add(p,Y,.183),.081,pale,8,.062);
    }
    k.band('copper',.345,.055,.229,.035,1.24,16);
  }else if(n===2||n===4)columnettes(k,h,far);
  else{
    k.rod('shale',O,[0,.341,0],.203,1.12,12,.251);
    for(let i=0;i<8;i++)k.turn(i*TAU/8,O,()=>{
      k.sweep('stone',[[0,0,.147],[0,.106,.147],[0,.27,.276],[0,.355,.397]],circle(0,0,.057,7),pale,X);
    });
    k.band('copper',.014,.046,.226,.029);
    k.slab('shale',0,.323,0,.943,.077,.943,.011,1.46,.114);
  }
};
vault.beam=(k,kind,{far})=>{
  const half=kind==='half',broken=kind==='break',off=half?.61:0;
  for(const s of half?[-1]:S)for(const z of S){
    const curve=(t,dy=0)=>[off+s*(1.123*(1-t*t)-.053*t),.09+1.35*t-.481*t*t+dy,z*.356*(1-t)];
    const stop=broken?(z===s?.557:.425):half?.977:.936;
    const N=far?5:10;
    const path=steps(N+1,i=>curve(i*stop/N));
    k.sweep('stone',path,rect(-.081,-.068,.162,.136,.019),pale,Z);
    if(!far)k.sweep('shale',steps(N+1,i=>curve(i*stop/N,-.076)),circle(0,0,.034,6),1.57,Z);
    for(const u of [.14,.419,.728])if(u<stop){
      k.sweep('shale',[curve(u-.017),curve(u+.017)],rect(-.093,-.08,.186,.16,.018),1.22,Z);
    }
    k.block('stone',off+s*1.121,.041,z*.349,.196,.082,.19,.012,pale);
  }
  if(!half&&!broken){
    k.cut('shale',[[-.091,.763],[.091,.763],[.175,1.08],[-.175,1.08]],-.185,.185,1.37);
    for(const s of S)tide(k,0,.937,s*.185,.083,s);
    k.rod('copper',[0,.701,0],[0,.794,0],.041,1.23,8,.088);
  }
};
vault.hub=(k,cross,{far})=>{
  k.rod('shale',O,[0,.231,0],.246,1.4,8,.191);
  for(let i=0;i<(cross?4:2);i++)k.turn(i*TAU/4,O,()=>{
    k.sweep('stone',[[0,.072,.123],[0,.101,.193],[0,.158,.28]],circle(0,0,.059,7),pale,X);
  });
  k.band('copper',.196,.046,.208,.036,1.3,12);
  if(!far)k.rod('stone',[0,.213,0],[0,.306,0],.151,pale,8,.07);
};
vault.ruin=k=>{
  k.rod('shale',O,[0,.432,0],.165,1.18);
  for(let i=0;i<8;i++){
    const p=polar(i*TAU/8,.151,0);
    k.rod('stone',p,add(polar(i*TAU/8,.151,0),Y,.563+.189*Math.sin(i*7.88)),.061,pale);
  }
  k.band('copper',.152,.041,.236,.04);
};
vault.clamp=k=>{ringClamp(k,.32,.221,'iron',16);for(const s of S)tide(k,0,.146,s*.272,.056,s);};

// 12 · 零点是下承梁的底。上下吊耳跨过分界面，扣合点为链节中心距的半程。
const hoist=series(12,'hoist','iron','成对吊链，轴距 0.246，隔节转 90°，链节节距 0.10');
function eye(k,c,high){
  k.turn(0,c,()=>{
    const s=high?1:-1;
    k.turn(high?Math.PI/2:0,O,()=>{
      for(const z of S){
        const poly=[[-.046,s*.109],[.046,s*.109],[.046,-s*.004],[.029,-s*.032],[-.029,-s*.032],[-.046,-s*.004]];
        k.cut('iron',poly,z*.049-.011,z*.049+.011,1.29,2,[circle(0,0,.017,8)]);
      }
      k.rod('iron',[0,0,-.073],[0,0,.073],.014,1.8);
      for(const z of S)k.bolt(0,0,z*.066,.021,mul(Z,z));
    });
  });
}
function links(k,count,far=false){
  for(const x of S){
    for(let i=0;i<count;i++){
      const t=i%4===1?1.63:1.22;
      k.loop('iron',[x*.123,(i+.5)*.1,0],.041,.063,.013,t,far?12:14,i%2===0?Z:X);
    }
  }
}
hoist.A=(k,n,h,{far})=>{
  if(n===1){
    k.slab('iron',0,0,0,.432,.077,.361,.009,.94);
    k.block('oak',0,.132,0,.426,.121,.299,.009,1.27,0);
    k.block('iron',0,.198,0,.421,.047,.339,.007,1.43);
    for(const s of S){eye(k,[.123*s,.294,0],false);k.bolt(.117*s,.128,.149,.032);}
  }else if(n===2||n===4)links(k,Math.round(h/.1),far);
  else{
    k.slab('iron',0,.075,0,.396,.049,.312,.009,1.18);
    k.slab('iron',0,.124,0,.6,.076,.456,.014,1.26);
    for(const x of S){
      eye(k,[x*.123,-.014,0],true);
      for(const z of S)k.bolt(x*.235,.124,z*.152,.034,NY,'copper');
    }
    k.block('copper',0,.116,.157,.143,.035,.019,.003,.92);
  }
};
hoist.beam=(k,kind,{far})=>{
  const half=kind==='half',broken=kind==='break',l=half?.61:1.22;
  const pieces=broken?[[-l,-.23],[.343,l]]:[[-l,l]];
  for(const [a,b] of pieces){
    k.block('iron',(a+b)*.5,.057,0,b-a,.114,.242,.011,1.13);
    k.block('oak',(a+b)*.5,.173,0,b-a,.123,.264,.012,.88,0);
    k.block('copper',(a+b)*.5,.248,0,b-a,.034,.291,.007,.96);
    for(const x of [a+.083,b-.083])for(const s of S)cleat(k,x,.136,.25,.143,'iron',s,.082);
    if(!half){
      const p=[a+.111,.073,0],q=[b-.111,.073,0];
      const count=Math.round((b-a-.222)/.117);
      const curve=t=>[p[0]+(q[0]-p[0])*t,p[1]-.081*(b-a)*Math.sin(Math.PI*t),0];
      for(let j=0;j<count;j++){
        const u=(j+.5)/count,angle=-.39*Math.cos(Math.PI*u);
        k.map(([x,y,z])=>add(curve(u),[x*Math.cos(angle)-y*Math.sin(angle),x*Math.sin(angle)+y*Math.cos(angle),z]),()=>
          k.loop('iron',O,.075,.038,.012,1.56,far?8:12,j%2?Z:Y));
      }
    }
  }
  if(half)k.bar('iron',[-.598,-.189,0],[.536,.013,0],.051,.096,.007,1.27);
  if(broken)for(let i=0;i<4;i++)k.rod('oak',[-.241,.161,.091-.058*i],[-.085,.116+.024*i,.079-.056*i],.023,1.15,5,.004);
};
hoist.hub=(k,cross,{far})=>{
  // 抱框从外侧夹住 A1，不在链轴上再叠一个实心接头。
  for(const i of [0,1,2,3])k.turn(i*TAU/4,O,()=>{
    const d=i%2?.216:.181,active=cross||i<2;
    k.block('iron',0,.122,d+.014,i%2?.36:.488,.207,.028,.004,1.16);
    if(active)k.block('iron',0,.126,(d+.28)*.5,.294,.252,.28-d,.009,1.27);
    else if(!far)boss(k,0,.124,d+.027,.062);
    if(!far)for(const x of S)k.bolt(.172*x,.11,d+.027,.022);
  });
};
hoist.ruin=(k,{far})=>{
  links(k,3,far);
  for(const x of S){
    const u=x*.123;
    k.pipe('iron',[[u,.283,0],[u,.327,-.04],[u,.361,-.049],[u,.4,.026]],.013,X,6,1.62);
  }
};
hoist.clamp=k=>{
  k.cut('iron',rect(-.235,0,.47,.156,.032),-.094,-.068,1.33,2,[circle(0,.078,.037)]);
  k.cut('iron',rect(-.235,0,.47,.156,.032),.068,.094,1.33,2,[circle(0,.078,.037)]);
  for(const s of S){
    k.rod('iron',[s*.189,.078,-.112],[s*.189,.078,.112],.027,1.48);
    k.bolt(s*.189,.078,.108,.036);
  }
};
