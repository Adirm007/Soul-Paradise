import {S,X,Y,Z,O,port,fitting,block,poly,ring,cyl,rivetBand,wedge,stud,layer,toggle,joint,motor,chain,
 line,sweep,bez,atZ,atY,oval,diamond,cos,sin,PI,TAU,points,circle,lerp,add,mul,clamp,max,min,sqrt,atan2,rng,sprig} from './workshop.mjs';
export function foliage(b,pos,n=8,seed=1725,scale=1){
  const random=rng(seed);
  for(let j=0;j<n;j++){
    const a=j*2.39996,rad=(.08+.158*random())*scale;
    const d=[cos(a)*rad,(.077+random()*.271)*scale,sin(a)*rad];
    sprig(b,pos,d,scale*(.032+random()*.047),j%3?'leaf':'moss',.89+random()*.56);
    if(j%4===0){
      const tip=add(pos,d);b.rod('leaf',pos,tip,.008*scale,1.23,4);
      for(let k=0;k<5;k++)sprig(b,tip,[cos(k*TAU/5)*.05*scale,.032*scale,sin(k*TAU/5)*.05*scale],.02*scale,j?'rose':'ivory',1.54);
      b.orb('enamel',add(tip,[0,.031*scale,0]),mul([.019,.021,.019],scale),1.6,5,3);
    }
  }
}
function rest(i,o){
  const f=fitting('STR-12',i,o);
  if(i===1)return f('地面双脚，前沿朝 +Z，座高 0.49。两侧弯扶手与椅背分开受力。',{seat:port([0,.49,.015],Y),front:port([0,0,.71])},b=>{
    for(const s of S){
      const x=.808*s;
      for(const d of S){
        b.path('iron',bez([x,.026,.231*d],[x,.162,.126*d],[x,.274,.052*d],[x,.441,.244*d]),t=>.032+.019*t,1.37,7);
        b.box('plate',[x,.019,.231*d],[.114,.038,.124]);
      }
      b.beam('iron',[x,.421,-.291],[x,.421,.279],.062,.06,1.25);
      b.beam('iron',[x,.42,-.198],[x,.982,-.34],.051,.059,1.59);
      b.path('iron',bez([x,.462,.194],[x,.93,.31],[x,.627,-.061],[x,.709,-.284],11),.031,1.51);
      b.beam('oak',[x,.766,-.134],[x,.782,.154],.072,.056,1.68,{wear:1.51});
      b.loop('copper',[x,.29,0],.088,.103,.016,1.16,'x',14,5);
      for(const y of [.607,.758,.91])b.rod('brass',[x-.044,y,-.201-(y-.42)*.253],[x+.044,y,-.201-(y-.42)*.253],.027);
    }
    for(let k=0;k<5;k++){
      const z=(k-2)*.107;
      b.beam('oak',[-.901,.47,z],[.901,.47,z],.045,.10,k===4?1.58:1.08+(k%2)*.21,{wear:1.34});
      for(const s of S)cyl(b,'iron',s*.807,.49,z,.016,.006,1.24,6);
    }
    for(let k=0;k<3;k++){
      const y=.609+k*.144,z=-.204-k*.036;
      b.local([0,y,z],[-.23,0,0],()=>{
        b.beam('oak',[-.925,0,0],[.925,0,0],.128,.047,k===2?1.33:1.04);
        for(const s of S)stud(b,s*.809,0,.023,.021);
      });
    }
    b.beam('board',[-.899,.481,.266],[.899,.481,.266],.016,.011,1.53);
  });
  if(i===2)return f('木槽落地，盆底、土和植物分别成层。空槽内壁露出排水缝。',{ground:port(O,[0,-1,0]),bed:port([0,.371,0],Y)},(b,r)=>{
    for(const s of S){
      b.box('oak',[s*.379,.061,0],[.099,.122,.467],.93);
      for(let j=0;j<3;j++){
        b.beam('oak',[-.485,.145+.119*j,s*(.196+j*.017)],[.485,.145+.119*j,s*(.196+j*.017)],.111,.046,1.09+j*.092);
        b.box('oak',[s*.452,.145+.119*j,0],[.046,.11,.374+j*.033],1.14);
      }
      for(const t of S)rivetBand(b,[s*.359,.259,t*.249],[.059,.353,.026],3,'iron','brass',t);
    }
    b.box('oak',[0,.099,0],[.916,.055,.391],.82);
    toggle(r,layer(r,'soil',m=>m.box('soil',[0,.276,0],[.856,.198,.385])),o.soil!==false);
    toggle(r,layer(r,'plants',m=>{for(let j=0;j<4;j++)foliage(m,[(j-1.5)*.205,.368,0],8,j+31,.93)}),o.plants!==false&&o.soil!==false);
  },[1.595,0,-.17]);
  if(i===3)return f('背板朝 −Z 贴墙。石钵内壁下收，水面独立。',{wall:port([0,.472,0],[0,0,-1]),lip:port([0,.439,.614])},(b,r)=>{
    block(b,'ashlar',[0,.457,.056],[.452,.914,.112],1.28,.023);
    b.turn('rock',[0,0,.31],[[0,.18],[.076,.195],[.113,.117],[.26,.112],[.321,.254],[.42,.302],[.456,.307],[.456,.267],[.417,.261],[.321,.101],[.321,0]],16,1.49);
    ring(b,'oxide',[0,0,.31],.297,.385,.409,.023,1.2);
    poly(b,'oxide',diamond(0,.714,.154,.17),.131,.038,1.21);
    b.path('brass',[[0,.709,.137],[0,.709,.305],[0,.659,.339]],.031,1.05,8);
    toggle(r,layer(r,'drink',m=>cyl(m,'water',0,.39,.31,.217,.012,1.32,16),'water'),o.wet!==false);
  },[-1.46,0,-.334]);
  return f('方座固定在立面，铁环绕穿销 X 轴翻起，向街侧预留 0.25。',{wall:port([0,.117,0],[0,0,-1]),hinge:port([0,.195,.055],X)},(b,r)=>{
    rivetBand(b,[0,.112,.021],[.133,.224,.042],2);
    b.rod('copper',[-.07,.196,.054],[.07,.196,.054],.027);
    const hoop=layer(r,'hoop',m=>m.loop('iron',[0,-.083,0],.079,.086,.017,1.62,'z',14,6),'main',[0,.195,.055]);
    joint(r,hoop,'x',-.11,-PI/2,o.pull??.11);
  },[-1.603,.562,-.222]);
}

export const channel={run:2,fall:.056,inY:-.106,outY:-.162,half:.176};
function drain(i,o){
  const f=fitting('STR-13',i,o),d=o.drop??0,{inY:a,outY:c,run,half:w}=channel;
  if(i===1)return f('沿 +X 排水，两缘 y=0。每长 2 格沟底降 0.056，续段 drop 累加。',{up:port([-1,a-d,0],[-1,0,0]),down:port([1,c-d,0],X),surface:port(O,Y)},b=>{
    for(const s of S){
      for(let k=0;k<5;k++)block(b,'ashlar',[(k-2)*.4,-.12-d/2,s*.246],[.398,.24+d,.142],1.28-(k%3)*.142,.012);
      b.box('foot',[0,-.151-d/2,s*.184],[2,.15+d,.032],.97);
    }
    const bed=(u,v)=>[-1+run*u,line(a,c,u)-d,w*(2*v-1)];
    b.grid('foot',2,1,bed,.83);
    for(const k of [0,1]){
      b.grid('rock',2,1,(u,v)=>lerp(bed(u,k),[-1+run*u,-.251-d,w*(2*k-1)],v),.83);
      b.path('oxide',points(6,t=>add(bed(.001+.998*t,k),[0,.003,-.011*(2*k-1)])),.009,.9,4);
    }
    b.box('coal',[0,-.264-d,0],[2,.026,w*2]);
  });
  if(i===2)return f('扇肋箅装入预留槽口，顶面不高于路面。箅孔真实透空。',{lid:port(O,Y)},b=>{
    const center=[0,-.029,-.163];
    for(let j=-4;j<=4;j++){
      const a=.314*j;
      b.beam('iron',center,[.326*sin(a),-.029,.326*cos(a)-.163],.026,.058,1.37,{face:Y,bevel:.006});
    }
    for(const [r,w] of [[.335,.023],[.236,.012],[.158,.012]])b.path('lead',atY(sweep(0,-.163,r,.26,PI-.26,18),-.028),w,1.06,6);
    b.box('plate',[0,-.028,-.155],[.7,.056,.041]);
    cyl(b,'brass',0,-.055,-.146,.058,.055,1.08,10);
  },[-.513,0,0]);
  if(i===3)return f('取代一块铺石，圆盖外缘顶面 y=0。暗处两处真实起盖孔。',{ground:port(O,Y)},b=>{
    b.local(O,[-PI/2,0,0],()=>{
      poly(b,'iron',oval(0,0,.348,.348,24),-.042,.065,1.31,S.map(s=>oval(s*.202,0,.052,.026,10,.117*s+.051)),'black');
      for(let j=0;j<8;j++){
        const a=PI*(j+.5)/4;
        b.beam('plate',[.08*cos(a),.08*sin(a),-.008],[.29*cos(a),.29*sin(a),-.008],.023,.015,1.54);
        stud(b,.31*cos(a),.31*sin(a),-.01,.014,1,'brass');
      }
    });
    for(const r of [.091,.301,.366])ring(b,r>.35?'rock':'oxide',O,r,-.072,0,.025,1.36,24);
    ring(b,'foot',O,.37,-.203,-.071,.073,1.04,24);
  },[1.376,0,0]);
  return f('短管沿 +X 接沉沙井，管壁留空，埋深按沟底继续下移。',{inlet:port([-.351,.122,0],[-1,0,0]),out:port([.351,.122,0],X)},b=>{
    b.local([0,.122,0],[0,0,-PI/2],()=>{
      ring(b,'oxide',O,.105,-.351,.351,.021,1.14,14);
      for(const y of [-.35,.298])ring(b,'iron',O,.124,y,y+.051,.021,1.26,14);
    });
  },[2.041,-.283,0]);
}
export function street(id,i,o={}){
  return ({'STR-12':rest,'STR-13':drain,'STR-14':gutter})[id](i,o);
}

export const gutterLine={top:2.645,pipeTop:2.268,base:.37,bore:.073,wallZ:.196,lipZ:.655};
function gutter(i,o){
  const f=fitting('STR-14',i,o),{top,pipeTop,base,bore,wallZ,lipZ}=gutterLine;
  if(i===1)return f('开口半圆檐槽，沿 +X 下降 0.052，出水对准集水斗。',{start:port([-.961,.058,0],[-1,0,0]),end:port([.961,.006,0],X)},b=>{
    const fn=(u,v)=>[1.922*(u-.5),.058-.052*u+.131*(1-cos(PI*(v-.5))),.131*sin(PI*(v-.5))];
    b.grid('lead',6,10,fn,1.11);
    for(const s of [0,1])b.path('oxide',points(5,t=>fn(t,s)),.014,1.35,6);
    for(const t of [.118,.509,.934]){
      b.path('iron',points(10,v=>add(fn(t,v),[0,-.01,0])),.018,1.37,6);
      b.beam('iron',fn(t,0),add(fn(t,0),[0,0,-.065]),.042,.047,1.25);
    }
  },[-1.039,top,wallZ]);
  if(i===2)return f('上口收进檐槽，窄颈对准下管。十面折铅皮，内壁收暗。',{rim:port([-.078,top-pipeTop+.006,0],[-1,0,0]),neck:port(O,[0,-1,0])},b=>{
    b.turn('lead',O,[[0,.089],[.094,.089],[.257,.207],[.374,.214],[.401,.227],[.401,.206],[.265,.189],[.103,.069],[0,.069],[0,.089]],10,1.17,{cap:false,scale:[1,.81]});
    for(const [y,r] of [[.063,.102],[.271,.22],[.36,.229]])ring(b,'oxide',O,r,y,y+.031,.025,1.38,10,[1,.81]);
    for(let k=0;k<10;k++){
      const a=TAU*k/10;
      b.beam('brass',[.097*cos(a),.097,.08*sin(a)],[.211*cos(a),.26,.172*sin(a)],.014,.014,1.24);
    }
  },[0,pipeTop,wallZ]);
  if(i===3)return f('竖管中心离墙 0.196，内径 0.146，接头向下顺水套接。',{high:port([0,pipeTop-base,0],Y),low:port(O,[0,-1,0])},b=>{
    const h=pipeTop-base;
    for(let j=0;j<3;j++){
      const y=h*j/3;
      ring(b,'lead',O,.088,y,y+h/3,.015,1.02+j*.064,14);
      ring(b,'oxide',O,.097,y+.012,y+.064,.011,1.25,14);
      b.rod('iron',[.061,y+.075,.062],[.061,y+h/3-.017,.062],.006,1.12,4);
    }
  },[0,base,wallZ]);
  if(i===4)return f('双箍贴墙固定。圈心与竖管同轴，锚板后表面 z=0。',{wall:port([0,.597,0],[0,0,-1]),pipe:port([0,.597,wallZ],Y)},b=>{
    for(const y of [.079,1.273]){
      rivetBand(b,[0,y, .017],[.246,.146,.034],2,'plate','brass');
      b.box('iron',[0,y,.078],[.057,.058,.111],1.26);
      ring(b,'iron',[0,y,wallZ],.115,-.038,.038,.026,1.55,14);
      for(const s of S)stud(b,s*.082,y,wallZ+.077,.019,1);
    }
  },[0,.619,0]);
  return f('下弯管朝 +Z，出口投影离墙 0.655。街沟按此线定位，墙后不出管。',{neck:port([0,base,0],Y),lip:port([0,.145,lipZ-wallZ])},b=>{
    const z=lipZ-wallZ;
    const at=(t,v,r)=>{const a=t*PI/2;return [r*cos(v),base-(.225-r*sin(v))*sin(a),.225-(.225-r*sin(v))*cos(a)]};
    for(const r of [.088,bore])b.grid('lead',7,14,(u,v)=>at(u,v*TAU,r),r===bore?.52:1.21,{flip:r===bore});
    b.local([0,.145,.225],[PI/2,0,0],()=>{
      ring(b,'lead',O,.088,0,z-.225,.015,1.22,14);
      ring(b,'oxide',O,.103,z-.271,z-.225,.018,1.27,14);
      ring(b,'brass',O,.105,z-.24,z-.229,.016,1.25,14);
    });
    ring(b,'iron',[0,base,0],.098,-.034,.019,.016,1.14,14);
  },[0,0,wallZ]);
}
