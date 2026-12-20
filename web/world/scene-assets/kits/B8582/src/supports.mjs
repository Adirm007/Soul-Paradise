import {S,Kit,O,X,Y,Z,NX,NY,NZ,TAU,circle,chamfer,add,mul,rect,socket,steps} from './kit.mjs';
import {PI,tube,rock,studs,cords,even,drawLayer,vessel} from './common.mjs';
export const mastHeight=spans=>spans*1.85+.63;
export const shaftZ=1.224;
export const drawAngle=PI*62/180;
function apron(k,id,far){
  // 跨端贴岸，外向 +X。旋桥锁销收回到低于主梁腹面的位置。
  const m=id===9||id===16?'oak':id===14?'stone':'shale';
  const low=id===12?-.723:id===14?-.238:-.164;
  k.slab('stone',.418,low-.842,0,.739,.328,2.183,.024,.86);
  k.slab(m,.412,low-.519,0,.655,.418,2.079,.014,.87);
  k.block(m,.36,low-.059,0,.655,.129,2.078,.009,1.16);
  for(const s of S){
    if(id===9){
      tube(k,'bark',[[.14,-.259,s*.53],[.351,-.332,s*.65],[.5,-.532,s*.934],[.667,-.861,s*1.14]],[.126,.118,.104,.047],1.12,8);
    }else if(id===12){
      k.rod('iron',[.132,-.9,s*.639],[.132,-.621,s*.639],.107,1.15,12);
      drawLayer(k,'pin',u=>{
        u.rod('iron',[.132,-.688,s*.639],[.132,-.147,s*.639],.065,1.96,10);
        u.block('iron',.058,-.302,s*.639,.267,.071,.142,.012,1.14);
        u.rod('copper',[-.038,-.294,s*.639],[-.038,-.147,s*.639],.042,.95,9);
      });
      // 舌板退入井底，静止时由两根立撑承接两侧纵梁。
      k.block('iron',.61,-.43,s*.947,.103,.581,.114,.007,1.36);
      k.rod('iron',[.61,-.253,s*.961],[.61,.031,s*.961],.044,1.39,10);
      k.rod('copper',[.61,-.024,s*.961],[.61,.024,s*.961],.069,1.09,12);
    }else if(id===13){
      k.rod('iron',[0,-.481,.647*s],[.552,-.481,.647*s],.169,.81,12);
      k.rod('copper',[.025,-.481,.647*s],[.106,-.481,.647*s],.197,.91,14);
    }else if(id===14||id===15){
      for(const y of [-.289,-.49,-.679])k.slab(m,.346,y+low,s*1.03,.626,.19,.103,.012,k.random(.74,1.17));
    }else{
      k.block('iron',.312,low-.183,s*1.039,.218,.291,.037,.005,1.21);
      if(!far)for(const y of [low-.112,low-.248])k.bolt(.317,y,s*1.06,.032,mul(Z,s),'copper');
    }
  }
}
function rootBridge(k,n,far){
  if(n===1)for(const s of S){
    for(let j=-1;j<=1;j++){
      const path=[[j*.365,-1.94,s*(.752+.175*Math.abs(j))],[j*.18,-1.32,s*.837],[j*.086,-.981,s*.696],[0,-.51,s*.619]];
      tube(k,'bark',path,[.104,.132,.146,.133],k.random(.71,1.21),7);
    }
    rock(k,'shale',[0,-2.031,s*.756],.813,.378,.772,1.14,7,far);
    cords(k,0,-.752,s*.659,.184,.126,4);
  }
  if(n===2)for(const s of S){
    const path=steps(9,i=>[-1+i*.25,-.31+.026*Math.sin(i*1.67),s*(.651+.064*Math.sin(i*PI*.5))]);
    tube(k,'bark',path,.189,1.22,far?7:10);
    for(let j=0;j<2;j++){
      const wrap=steps(19,i=>{
        const a=i*TAU/9+j*PI;return [-1+i/9,-.322+.191*Math.cos(a),s*(.66+.192*Math.sin(a))];
      });
      tube(k,j?'leaf':'bark',wrap,j?.028:.055,j?[.38,.43,.19]:.96,5);
    }
    if(!far)for(const x of even(5))tube(k,'bark',[[x,-.33,s*.782],[x+.115,-.493,s*.801],[x+.129,-.667,s*.719]],[.032,.023,.006],1.44,4);
  }
  if(n===3){
    k.rod('bark',[0,-.54,-.973],[0,-.54,.973],.094,1.12,9);
    for(const s of S){
      k.rod('oak',[0,-.843,.43*s],[0,-.459,.786*s],.067,1.3,7);
      for(const y of [-.623,-.593,-.56])k.loop('rope',[0,y,.638*s],.177,.169,.015,1,10,Y);
    }
  }
}
function lifting(k,n,far,spans){
  const h=mastHeight(spans);
  if(n===1)for(const s of S){
    const z=s*shaftZ;
    k.slab('stone',-.244,-1.133,z,.834,.475,.637,.026,.95);
    k.slab('stone',-.216,-.663,z,.615,.626,.483,.022,1.15);
    k.block('iron',-.254,(h-.16)*.5,z,.172,h+.16,.184,.013,1.23,1);
    k.bar('iron',[-.6,-.269,z],[-.25,h*.42,z],.134,.111,.009,.94);
    k.bar('iron',[.044,-.291,z],[-.25,h*.32,z],.118,.117,.008,.84);
    for(const y of [0,h*.29,h*.77,h-.196])k.block('copper',-.254,y,z,.206,.084,.211,.005,.85);
    // 导链轮与桥耳同侧。轴座只随岸走。
    k.rod('iron',[-.253,h,z-.107],[-.253,h,z+.107],.163,.91,16);
    for(const j of S)k.rod('copper',[-.253,h,z+j*.067],[-.253,h,z+j*.087],.19,.98,16);
    k.rod('iron',[-.253,h,z-.132],[-.253,h,z+.132],.062,1.69,9);
    k.rod('iron',[0,0,s*.856],[0,0,s*1.344],.089,1.22,12);
    k.rod('copper',[0,0,s*1.313],[0,0,s*1.366],.116,1.07,12);
    k.block('iron',-.11,-.015,z,.314,.204,.191,.014,1.1);
  }
  if(n===2)for(const s of S){
    const z=s*.71;
    for(const y of [-.157,-.421])k.block('iron',0,y,z,2,.067,.168,.006,1.15,0);
    for(let i=0;i<6;i++){
      const u=i/3-1;
      k.bar('iron',[u,i%2?-.156:-.417,z],[u+1/3,i%2?-.416:-.156,z],.061,.082,.004,1.32);
      if(!far)k.bolt(u+.048,-.421,z+s*.085,.023,mul(Z,s),'copper');
    }
  }
  if(n===3){
    k.block('iron',0,-.228,0,.127,.156,2.542,.008,1.32,2);
    for(const side of S){
      k.block('iron',0,-.026,side*shaftZ,.11,.416,.081,.014,1.38);
      k.loop('copper',[0,.174,side*shaftZ],.087,.087,.027,1.16,13);
      k.rod('iron',[0,.18,side*shaftZ-.107],[0,.18,side*shaftZ+.107],.038,1.53,8);
    }
  }
}
function swing(k,n,far){
  if(n===1){
    vessel(k,'stone',0,0,0,[[0,-2.362],[.835,-2.362,.72],[.835,-2.134],[.687,-1.986],[.621,-.965],[.781,-.84],[.781,-.68],[0,-.68]],1,16);
    for(const y of [-1.823,-1.213,-.865])k.band('shale',y,.098,y< -1?.698:.806,.074,.91,16);
    k.band('iron',-.691,.145,.71,.169,1.22,22);
    k.band('copper',-.576,.042,.677,.109,1,22);
    k.rod('iron',[0,-.738,0],[0,-.161,0],.148,1.28,14);
    for(const a of even(12,TAU))k.bolt(.736*Math.cos(a),-.679,.736*Math.sin(a),.029,Y,'iron');
  }
  if(n===2){
    for(const z of [-.711,.711]){
      k.block('iron',0,-.247,z,2,.203,.085,.005,1.17,0);
      for(const y of [-.151,-.351])k.block('iron',0,y,z,2,.054,.164,.004,1.34);
      for(const x of even(far?3:6)){
        k.block('iron',x,-.243,z,.072,.199,.137,.005,.76);
        k.bolt(x,-.231,z+Math.sign(z)*.072,.026,mul(Z,Math.sign(z)),'copper');
      }
    }
  }
  if(n===3){
    k.rod('iron',[0,-.474,0],[0,-.377,0],.716,.93,22);
    for(const a of even(8,TAU)){
      k.turn(a,O,()=>{
        k.block('iron',0,-.298,.437,.116,.36,.843,.009,1.18,2);
        k.rod('copper',[0,-.474,.538],[0,-.474,.698],.064,.89,9);
        k.bolt(0,-.284,.857,.035,Z,'copper');
      });
    }
    k.band('iron',-.415,.132,.788,.069,1.22,20);
  }
}
function pipework(k,n,far){
  if(n===1){
    k.slab('stone',0,-1.973,0,.701,.324,2.083,.018,.83);
    for(const z of [-.647,.647]){
      k.rod('iron',[0,-1.68,z],[0,-.591,z],.139,1.33,10);
      for(const y of [-1.658,-.947,-.784])k.band('copper',y,.063,.181,.06,.96,12,[0,0,z]);
    }
    k.block('iron',0,-.727,0,.295,.116,1.89,.013,1.36,2);
  }
  if(n===2)for(const side of S){
    const z=.647*side;
    // 一片管筒带真实内壁，两个半法兰在相邻端面合为一圈。
    k.map(([x,y,z0])=>[y,-.481-x,z+z0],()=>{
      const r=.162;
      vessel(k,'iron',0,0,0,[[r-.021,-1,.46],[r,-1],[r,1],[r-.021,1,.6],[r-.021,-1,.41]],1.31,far?10:16);
      for(const y of [-1,.952]){
        k.band('copper',y,.048,.228,.073,.91,16);
        if(!far)for(const a of even(10,TAU))k.bolt(.194*Math.cos(a),y+.048,.194*Math.sin(a),.016,Y,'iron');
      }
      for(const y of [-.657,.602])k.band('iron',y,.055,.183,.029,1.61,14);
    });
  }
  if(n===3){
    k.block('iron',0,-.19,0,.156,.147,2.115,.009,1.17,2);
    for(const side of S){
      k.loop('iron',[0,-.481,side*.647],.195,.195,.029,1.61,14,X);
      k.bar('iron',[0,-.656,side*.596],[0,-.209,side*.999],.071,.088,.005,1.2,X);
      for(const z of [.431,.871])k.rod('iron',[0,-.493,z*side],[0,-.184,z*side],.032,1.47,7);
    }
  }
}
function archivolt(k,y,rx,ry,z,count,m,far){
  const arc=(i,r,t)=>[Math.cos(i*PI/count)*r,y+Math.sin(i*PI/count)*t];
  for(let i=0;i<count;i++){
    const depth=i===(count-1)/2?.145:.09;
    k.cut(m,[arc(i+.018,rx,ry),arc(i+.018,rx+.105,ry+depth),arc(i+.982,rx+.105,ry+depth),arc(i+.982,rx,ry)],
      z-.074,z+.074,k.random(.93,1.31));
  }
}
function arch(k,n,far){
  if(n===1){
    k.slab('stone',0,-3.882,0,.527,.221,1.953,.032,.87);
    for(const z of [-.57,.57]){
      k.slab('stone',0,-3.672,z,.354,3.405,.386,.018,.99);
      for(const y of [-3.611,-2.962,-2.113,-1.789,-.998,-.42])k.slab('stone',0,y,z,.416,.117,.469,.012,1.19);
    }
  }
  if(n===2)for(const z of [-.57,.57]){
    for(const [base,roof] of [[-1.838,-.136],[-3.657,-1.873]]){
      const y=base+.652,rx=.786,ry=.788;
      const hole=[[-rx,base+.114],[rx,base+.114],...steps(15,i=>[rx*Math.cos(i*PI/14),y+ry*Math.sin(i*PI/14)])];
      k.cut('stone',rect(-1,base,2,roof-base),z-.127,z+.127,.87,2,[hole]);
      for(const side of S)archivolt(k,y,rx,ry,z+side*.121,far?7:11,'stone',far);
      k.block('shale',0,base+.044,z,2,.097,.32,.005,.91);
    }
    k.block('stone',0,-.172,z,2,.104,.784,.006,1.01);
  }
  if(n===3){
    for(const y of [-.249,-1.867,-3.551]){
      k.block('stone',0,y,0,.207,.142,1.761,.007,1.17,2);
      if(y<-.3)for(const s of S)k.bar('stone',[0,y+.328,.591*s],[0,y,.101*s],.108,.112,.008,1.19,X);
    }
  }
}
function eroded(k,n,far){
  if(n===1){
    for(const side of S){
      const z=.552*side;
      const ring=(y,r,dx)=>steps(8,i=>[Math.cos(i*PI/4)*r+dx,y,z-Math.sin(i*PI/4)*r*1.07]);
      k.loft('shale',[ring(-2.808,.538,-.024),ring(-1.947,.4,.042),ring(-1.323,.237,.097),
        ring(-.772,.351,.031),ring(-.311,.456,0)],1.12,{tones:[.58,.79,1.09,.76,.94]});
      for(const y of [-2.113,-.928])rock(k,'shale',[.021,y,z],.794,.147,.788,.92,7,far);
    }
  }
  if(n===2){
    for(const side of S){
      const body=[[-1,-.799],[-.741,-.739],[-.319,-.792],[.071,-.699],[.634,-.832],[1,-.739],[1,-.134],[-1,-.134]];
      const holes=[circle(-.446,-.454,.284,9,.13,.163),circle(.213,-.389,.174,7,.25,.146),circle(.652,-.53,.131,8,.1,.097)];
      k.cut('shale',body,.617*side-.204,.617*side+.204,1.02,2,holes);
      if(!far)for(const x of even(6))rock(k,'stone',[x,-.244,side*.81],.366,.109,.153,.66,5,true);
    }
  }
  if(n===3){
    const pts=steps(8,i=>[.042*Math.sin(i),-.287-.048*Math.sin(i*PI/7),i*.259-.906]);
    tube(k,'shale',pts,.135,1.1,8,X);
    for(const side of S)rock(k,'shale',[.032,-.657,side*.366],.388,.375,.37,1.17,7,far);
  }
}
function trestle(k,n,far){
  if(n===1){
    for(const s of S){
      const y=s===1?-3.61:-3.97;
      k.slab('stone',0,y,s*.839,.571,.181,.591,.015,.94);
      k.slab('stone',0,y+.168,s*.839,.417,.173,.394,.015,1.15);
      k.bar('oak',[0,y+.315,s*.839],[0,-.499,s*.687],.197,.203,.013,1.02,X);
      for(const h of [y+.37,-1.99,-.684])k.block('iron',0,h,s*(.687+(-.5-h)*.052),.225,.098,.224,.005,1.14);
    }
    for(const [a,b] of [[-3.182,-1.934],[-1.961,-.664]])for(const s of S){
      k.bar('oak',[s*.116,a,-s*.77],[s*.116,b,s*.721],.107,.088,.006,.93,X);
      k.bolt(s*.175,(a+b)/2,-s*.022,.036,mul(X,s),'iron');
    }
    k.block('oak',0,-1.955,0,.172,.153,1.762,.008,1.26,2);
  }
  if(n===2)for(const s of S){
    k.block('oak',0,-.268,.664*s,2,.286,.176,.012,1.06,0);
    for(const x of [-.911,.911]){
      k.block('iron',x,-.257,.664*s,.083,.302,.197,.007,1.02);
      k.bolt(x,-.269,.769*s,.027,mul(Z,s),'copper');
    }
  }
  if(n===3){
    k.block('oak',0,-.497,0,.216,.191,2.07,.009,1.16,2);
    for(const s of S){
      for(const d of S)k.bar('oak',[0,-1.331,s*.721],[d*.718,-.398,s*.669],.139,.117,.008,1.14);
      k.block('iron',0,-.491,s*.998,.221,.208,.071,.007,.97);
      k.bolt(0,-.49,1.041*s,.038,mul(Z,s),'copper');
    }
  }
}
const builders={9:rootBridge,11:lifting,12:swing,13:pipework,14:arch,15:eroded,16:trestle};
export function support(k,id,n,far,ports,spans){
  if(n===4){
    apron(k,id,far);ports.push(socket('bank',[ .68,-.42,0],X,'固定岸侧'),socket('tongue',[0,-.16,0],NX,'接板承台'));
    if(id===12)ports.push(socket('pin',[.132,-.147,.639],Y,'锁销下撤 0.47'));
    return;
  }
  builders[id](k,n,far,spans);
  const foot=({9:-2.031,11:-1.133,12:-2.362,13:-1.973,14:-3.882,15:-2.808,16:-3.97})[id];
  if(n===1){
    ports.push(socket('foundation',[0,foot,0],NY,'最低基础面'),socket('seat',[0,({9:-.51,11:0,12:-.534,13:-.669,14:-.267,15:-.311,16:-.499})[id],0],Y,'支点基准'));
    if(id===16)ports.push(socket('highFoot',[0,-3.61,.839],NY,'另一柱脚'));
    if(id===11)for(const d of S)ports.push(socket('drum'+d,[-.253,mastHeight(spans),shaftZ*d],Z,'收链轮心'));
    if(id===12)ports.push(socket('turntable',[0,-.534,0],Y,'回转轨'));
  }
  if(n===2)for(const t of S)ports.push(socket(t===1?'E':'W',[t,-.157,0],mul(X,t),'同型主梁截面'));
  if(n===3){
    ports.push(socket('tie',[0,({9:-.54,11:-.228,12:-.377,13:-.19,14:-.249,15:-.287,16:-.497})[id],0],Y,'横向拉结中心'));
    if(id===11)for(const t of S)ports.push(socket('eye'+t,[0,.18,t*shaftZ],Y,'链耳中心'));
  }
}
