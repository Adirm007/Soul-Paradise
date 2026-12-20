import {Kit,TAU,X,Y,Z,NX,NY,NZ,O,S,rect,polar,steps,add,mul,at,socket,faces,circle} from './kit.mjs';
import {board,nail,cobble} from './roads.mjs';
import {masonry,profile} from './masonry.mjs';
import {brokenBeam,pin,tide,boss,strap,cleat,bind} from './joinery.mjs';
// 两侧封边单独装，桥面可用宽 1.80，栏心在面外。梁、横枕与支点可分别抽换。
export const timberLevel={deck:0,stringer:-.50,tie:-.66,pile:-1.98,anchor:-1.98,edge:0,guard:.08};
const ends=(length,dy=0,role='桥面轴线')=>[
  socket('W',[-length/2,0,0],NX,role),socket('E',[length/2,dy,0],X,role)];
function deck(k,n,far){
  if(n===4){
    k.block('oak',0,.018,0,2,.124,.163,.011,.78,0);
    k.block('iron',0,-.044,.073,1.997,.06,.04,.007,1.12,0);
    for(const x of [-.822,-.144,.482,.896]){
      k.bolt(x,.022,.08,.019,Z,'iron',1.57);
      if(!far)k.bolt(x,.081,0,.016,Y,'iron',1.29);
    }
    return;
  }
  const head=n===2,L=head?1:2,N=head?4:8;
  for(let i=0;i<N;i++){
    const a=i*.25-L*.5,b=a+.25;
    if(head&&i===0){
      k.block('oak',(a+b)*.5,-.104,0,.25,.208,2,.012,.74,2);
      for(const z of [-.88,-.648,.648,.88])k.bolt(a+.119,-.008,z,.021,Y,'iron',1.12);
      for(const z of S)cleat(k,a+.107,-.104,.176,1.001,'iron',z,.062);
    }else{
      const t=k.random(.72,1.21);
      board(k,a,b,-1,1,{d:.12,ink:mul([.92,.91,.92],t),far,nails:false,wet:false,gap:.004});
      for(const z of S){
        const x=(a+b)*.5;
        // 穿板木销落到 B2 两道主梁上。销顶齐平。
        k.rod('oak',[x,-.162,z*.667],[x,.001,z*.667],.028,1.49,8);
        if(!far)nail(k,x+.044,z*.892,.0003,.014);
      }
    }
  }
  if(head)k.block('oak',.121,-.166,0,.743,.092,1.914,.009,.69,2);
  if(n===3)for(const s of S)k.block('oak',0,-.218,s*.667,2,.196,.182,.012,.65,0);
}
function trestle(k,n,far){
  if(n===1){
    for(const s of S){
      k.slab('stone',0,0,s*.667,.486,.183,.492,.019,.61);
      k.block('oak',0,.7515,s*.667,.249,1.137,.247,.012,[.64,.68,.72],1);
      for(const y of [.265,1.22])strap(k,y,.247,.245,.078,'iron',!far,.016,[0,0,s*.667]);
      for(const x of S){
        k.bar('oak',[x*.045,.727,s*.667],[x*.546,1.427,s*.667],.109,.152,.011,.79);
        k.block('oak',x*.514,1.445,s*.667,.182,.07,.166,.009,1.03,0);
        if(!far)pin(k,x*.518,1.444,s*.75,.019,mul(Z,s));
      }
      k.bar('oak',[s*.124,.362,s*.634],[s*.124,1.233,-s*.625],.094,.07,.007,.79,X);
      pin(k,s*.162,.379,s*.603,.029,mul(X,s));
    }
    k.block('oak',0,.347,0,.149,.151,1.476,.014,.71,2);
  }else if(n===2){
    for(const s of S){
      k.block('oak',0,.19,s*.667,2,.38,.226,.016,.87,0);
      for(const x of [-.793,.793]){
        k.turn(0,[0,0,s*.667],()=>{for(const z of S)cleat(k,x,.193,.357,.119,'iron',z,.064);});
        for(const z of S){
          const out=s*.667+z*.118;
          pin(k,x,.197,out,.029,mul(Z,z));
        }
      }
      if(!far)for(const x of [-.221,.221])pin(k,x,.192,s*.781,.023,mul(Z,s));
    }
  }else if(n===3){
    k.block('oak',0,.08,0,.266,.16,2.29,.012,.82,2);
    for(const s of S){
      k.block('iron',0,.079,s*1.078,.283,.156,.068,.006,1.02);
      k.rod('oak',[0,.122,s*.667],[0,.279,s*.667],.032,1.28,8);
      for(const x of S)k.bolt(x*.135,.08,s*1.08,.026,mul(X,x));
    }
  }else{
    // 接板底 -0.212，锚座顶与其相贴，岸侧留有石缝。
    k.slab('stone',0,0,0,.998,.256,2.24,.02,.77);
    for(let i=0;i<5;i++){
      const count=i%2===0?3:4;
      for(let j=0;j<count;j++){
        const width=2.12/count;
        k.slab('stone',0,.256+i*.264,-1.06+width*(j+.5),.984,.264,width,.013,k.random(.78,1.21),.034);
      }
    }
    k.slab('stone',0,1.576,0,1,.192,2.246,.021,1.02,.056);
    for(const s of S){
      k.cut('stone',[[.466,1.091],[.771,1.334],[.771,1.48],[.466,1.48]],s*.667-.191,s*.667+.191,1.13);
      k.block('iron',.498,1.027,s*.667,.034,.502,.214,.008,1.07);
      k.rod('iron',[.428,1.017,s*.667],[.53,1.017,s*.667],.063,1.42,8);
      if(!far)k.bolt(.526,1.017,s*.667,.046,X);
    }
  }
}
function rail(k,n,far){
  if(n===2){
    k.slab('iron',0,0,0,.213,.071,.162,.009,1.32);
    k.block('oak',0,.487,0,.163,.838,.146,.011,.79,1);
    strap(k,.169,.16,.143,.068,'iron',true,.009);
    k.block('iron',0,.882,0,.197,.086,.155,.011,1.19);
    k.block('oak',0,.94,0,.196,.038,.166,.01,1.39,0);
    if(!far)tide(k,0,.662,.073,.064);
    return;
  }
  if(n===3){
    k.cut('oak',[[-.5,.801],[.218,.569],[.448,.569],[.448,.671],[.226,.677],[-.5,.91]],-.063,.063,1.31);
    k.block('oak',.39,.338,0,.149,.676,.143,.016,.93,1);
    // 岸端小立柱自带卧枕和下翻角铁，填满护栏底到接板的高度。
    k.block('oak',0,-.106,0,1,.212,.17,.009,.74,0);
    k.block('iron',.39,-.252,0,.174,.08,.177,.006,1.26);
    for(const side of S)k.block('iron',.39,-.158,side*.084,.088,.217,.02,.004,1.32);
    strap(k,.075,.149,.144,.075,'iron',true,.008,[.39,0,0]);
    k.bar('oak',[-.5,.225,0],[.382,.394,0],.065,.081,.006,.87);
    for(const s of S)pin(k,.371,.616,s*.073,.023,mul(Z,s));
    return;
  }
  if(n===4){
    for(const s of S){
      brokenBeam(k,'oak',s,s*(s===1?.254:.458),.793,.116,.116,-s,1.26);
      brokenBeam(k,'oak',s,s*.341,.236,.076,.083,-s,.81);
      k.bar('oak',[s*.924,.246,0],[s*.531,.802,0],.071,.069,.007,.85);
      if(!far)pin(k,s*.561,.831,.056,.019);
    }
    k.rod('iron',[.529,.833,.054],[.316,.764,.072],.018,1.49);
    return;
  }
  k.block('oak',0,.848,0,2,.117,.126,.011,1.29,0);
  k.block('oak',0,.272,0,2,.083,.097,.009,.79,0);
  for(const s of S){
    k.bar('oak',[s*.842,.303,s*.028],[-s*.224,.821,s*.028],.059,.048,.005,.95);
    k.block('oak',s*.62,.537,0,.072,.516,.112,.006,1.06,1);
    if(!far)for(const z of S)pin(k,s*.62,.843,z*.063,.021,mul(Z,z));
  }
}
function timberBridge(k,step,n,far){
  if(step==='A'){
    if(n===3)k.map(([x,y,z])=>[x,y+.18*(x+1),z],()=>deck(k,n,far));
    else deck(k,n,far);
    const ports=ends(n===2?1:2,n===3?.36:0,n===4?'封边轴线':'桥面轴线');
    if(n===1)for(const s of S)ports.push(socket(s===1?'south':'north',[0,-.12,s*.667],NY,'承梁底线'));
    if(n===2)ports.push(socket('bank',[0,-.212,0],NY,'岸托'));
    if(n===4)ports.push(socket('guard',[0,.08,0],Y,'护件底线'));
    return ports;
  }
  if(step==='B'){
    trestle(k,n,far);
    const p=faces([0,1.32,.38,.16,1.768][n]);
    if(n===2)p.push(...ends(2,0,'两条主梁的中线'));
    for(const s of S)p.push(socket(s===1?'load-s':'load-n',[0,p[1].p[1],s*.667],Y,'梁心'));
    return p;
  }
  rail(k,n,far);
  if(n===2)return [socket('foot',O,NY,'封边上面'),...ends(0,0,'单柱共用')];
  return ends(n===3?1:2,0,n===3?'接头至岸端':'护件轴线');
}

// BRG-02 仅桥面 A 包。中跨包含本桥型的拱腹和边界两道半墩，不另立桥下委托。
function flags(k,L,far){
  k.block('stone',0,-.102,0,L,.134,2,.006,.79,0);
  for(const s of S)k.block('shale',0,-.128,s*.984,L,.032,.044,.006,1.21,0);
  const n=Math.round(L/.4);
  for(let i=0;i<n;i++){
    const x=(i+.5)*L/n-L*.5;
    const count=i%2?5:4;
    for(let j=0;j<count;j++){
      const z=((j+.5)/count-.5)*1.627;
      const tone=k.random(.85,1.16)*(1.22-.25*Math.abs(z));
      k.slab('stone',x,-.056,z,L/n-.005,.056,1.627/count-.005,far?0:.006,
        mul([1.08,1.08,1.12],tone),.019);
    }
    for(const z of S)k.slab('stone',x,-.101,z*.907,L/n-.005,.101,.186,far?0:.007,[1.37,1.26,1.17],.012);
  }
}
function arch(k,far){
  const conf={m:'stone',width:1.91,blocks:17,ink:[1.12,1.08,1.04],far,clear:1.31,
    rise:1.13,band:.225,end:1.55,base:-1.54,lip:.024};
  masonry(k,'full',conf);
  const {point}=profile(conf.clear,conf.rise,conf.band);
  const outside=steps(35,i=>{
    const p=point(i/17-1,1);return [p[0],p[1]+conf.base-.006];
  });
  // 以拱券外缘为腹墙下沿，两个圆孔从前到后完全贯穿。
  const wall=[[-2,-1.54],[-1.55,-1.54],...outside,[1.55,-1.54],[2,-1.54],[2,-.16],[-2,-.16]];
  const holes=S.map(s=>circle(s*1.391,-.527,.233,24));
  k.cut('shale',wall,-.906,.906,[1.15,1.16,1.22],2,holes);
  for(const side of S){
    const x=side*1.391;
    for(let i=0;i<12;i++){
      const at=(j,r)=>[x+Math.cos(j*TAU/12)*r,-.527+Math.sin(j*TAU/12)*r];
      const shape=[at(i+.004,.201),at(i+.996,.201),at(i+.996,.285),at(i+.004,.285)];
      k.cut('stone',shape,-.937,.937,k.random(.87,1.42));
    }
    for(const z of S){
      for(let j=0;j<5;j++)k.slab('stone',side*1.867,-1.508+j*.265,z*.905,.258,.257,.098,.008,k.random(.8,1.26));
      if(!far)tide(k,side*1.76,-.924,z*.907,.063,z);
    }
    // 半墩恰好停在 x=±2。相邻中跨相合时，+Z 的三角鼻拼成一道完整分水棱。
    for(let j=0;j<3;j++){
      const w=j===0?.792:.685,z=j===0?1.165:1.069;
      const p=[[2*side,1.51],[(2-w)*side,z],[(2-w)*side,-z],[2*side,-z]];
      k.cut('stone',p.map(([u,v])=>[v,u]),-2.148+j*.204,-1.944+j*.204,.69+.13*j,1);
    }
    for(const z of S)k.block('stone',side*1.747,-1.495,z*.935,.506,.109,.168,.012,1.32);
  }
  for(const z of S)if(!far)tide(k,0,-.298,z*.996,.071,z);
}
function archedDeck(k,n,far){
  if(n===1){flags(k,4,far);arch(k,far);}
  else if(n===2){
    flags(k,1,far);
    for(let i=0;i<6;i++)k.slab('stone',0,-2.148+i*.33,0,1,.33,i===0?2.261:2.103,.016,k.random(.81,1.15),.043);
    for(const z of S){
      k.slab('shale',0,-.526,z*1.027,.996,.178,.118,.015,1.35);
      k.cut('stone',[[-.485,-.993],[.474,-.697],[.474,-.559],[-.485,-.835]],z*1.06-.041,z*1.06+.041,1.23);
    }
  }else if(n===3){
    k.map(([x,y,z])=>[x,y+(x+1)*.18,z],()=>flags(k,2,far));
    k.cut('stone',[[-1,-.42],[1,-.42],[1,.194],[-1,-.166]],-.988,.988,.85);
    for(const s of S)for(let i=0;i<5;i++){
      const x=-1+i*.4+.006;
      k.cut('stone',[[x,-.411],[x+.389,-.411],[x+.389,-.17+.18*(x+1.389)],[x,-.17+.18*(x+1)]],
        s*.976-.026,s*.976+.026,k.random(.72,1.14));
    }
  }else{
    k.block('shale',0,-.036,0,2,.167,.192,.014,.89);
    for(let j=0;j<5;j++)k.slab('stone',-.8+.4*j,.023,0,.395,.136,.19,.011,k.random(1.14,1.36),.021);
    for(const s of S)k.block('iron',s*.812,.021,.091,.061,.174,.019,.005,.83);
  }
  const ports=ends([0,4,1,2,2][n],n===3?.36:0,n===4?'封边轴线':'桥面轴线');
  if(n===1){
    for(const s of S)ports.push(socket(s<0?'left':'right',[s*2,-2.148,0],NY,'半墩基准'));
    ports.push(socket('upstream',[0,0,1],Z,'分水侧'));
  }
  return ports;
}
export function bridge(name,id,step,n,opts){
  if(n>4||(id!==1&&id!==2)||(id===2&&step!=='A'))throw Error(name);
  const k=new Kit(id*1157+n*591+step.charCodeAt(0)*5+opts.variant*993);
  const ports=id===1?timberBridge(k,step,n,opts.far):archedDeck(k,n,opts.far);
  const isRoad=step==='A'&&n<4;
  return k.finish(name,ports,{width:isRoad?2:0,walk:isRoad?1.8:0,material:id===1?'oak':'stone',
    logic:'follow-path',water:null,dy:step==='A'&&n===3?.36:0});
}
