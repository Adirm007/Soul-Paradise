import {S,X,Y,Z,O,port,fitting,block,poly,ring,cyl,rivetBand,wedge,stud,layer,toggle,joint,motor,chain,group,put,
 line,sweep,bez,atZ,atY,oval,diamond,cos,sin,PI,TAU,points,circle,lerp,add,mul,clamp,max,min,sqrt,atan2,rng,sprig} from './workshop.mjs';
import {foliage} from './street.mjs';
export const rampartProfile={len:2.8,deck:3.224,depth:1.92,spring:2.014,inner:.821,outer:.946};
function rampart(i,o){
  const f=fitting('STR-23',i,o),{len:w,deck:h,depth:d,spring:y,inner:a,outer:c}=rampartProfile;
  const ends={west:port([-w/2,0,0],[-1,0,0]),east:port([w/2,0,0],X)};
  if(i===1)return f('临外侧 +Z，开口垛与步道分件。只沿现场确认的边线安装，近侧可整段淡出。',ends,(b,r)=>{
    const m=layer(r,'merlons',b=>{
      b.box('coal',[0,.271,0],[w,.542,.26]);
      for(let j=0;j<3;j++){
        const n=5+j%2;
        for(let k=0;k<n;k++)block(b,j?'rock':'foot',[w*((k+.5)/n-.5),.093+j*.185,0],[w/n-.005,.184,.336],1.02+((k+2*j)%4)*.131,.022,.004,k);
      }
      for(let k=-1;k<=1;k++){
        const x=k*.941;
        for(let j=0;j<2;j++)block(b,'ashlar',[x,.674+j*.234,0],[.564,.231,.339],1.23+(j+k)*.096,.028,.008,j+k+3);
        block(b,'slate',[x,1.073,0],[.622,.104,.398],1.47,.017);
        rivetBand(b,[x,.573,.189],[.068,.346,.022],3,'iron','copper');
      }
    });
    toggle(r,m,o.outer!==false);
  },[0,h,.761]);
  if(i===2)return f('踏面顶 y=0，沿 X 等高连铺，前后预留垛口及内沟。不生成独立路点。',ends,b=>{
    b.box('foot',[0,-.183,0],[w,.135,d],1.04);
    b.box('coal',[0,-.072,.131],[w,.088,1.658]);
    for(let j=0;j<4;j++){
      const n=j%2?5:6;
      for(let k=0;k<n;k++)block(b,'rock',[(k+.5)*w/n-w/2,-.057,-.485+j*.413],[w/n-.002,.114,.411],1.05+(k*3+j)%4*.068,.009);
    }
    for(const s of S)for(let k=0;k<7;k++)block(b,'ashlar',[.4*(k-3),-.176,s*.963],[.397,.147,.06],1.33+(k%3)*.096,.014);
  },[0,h,0]);
  if(i===3)return f('沿步道内侧分槽，水槽下挂 0.113。内缘石顶与步道在同一平面。',ends,b=>{
    for(const s of S)b.box('rock',[0,-.057,s*.109],[w,.113,.044],1.44);
    b.grid('oxide',5,6,(u,v)=>[w*(u-.5),-.051-.04*u-.021*sin(PI*v),.188*(v-.5)],1.12);
    for(let k=-3;k<=3;k++)b.box('iron',[k*.411,-.021,0],[.041,.042,.252],1.21);
  },[0,h,-.829]);
  return f('承托下层实拱。沿 Z 两侧彻底贯通，仅在已有巡道相交时安装，禁止据此新增出口。',{entry:port([0,0,.96]),exit:port([0,0,-.96],[0,0,-1]),seat:port([0,h-.251,0],Y)},b=>{
    const top=h-.251;
    for(const s of S){
      for(let j=0;j<7;j++){
        const n=j%2?3:4;
        for(let k=0;k<n;k++)block(b,j?'rock':'foot',[s*(w/2+a)*.5,y/7*(j+.5),d*((k+.5)/n-.5)],[(w/2-a)-.003,y/7-.002,d/n-.004],1.11+(k+j)%4*.086,.024,.005,j*n+k);
      }
      block(b,'ashlar',[s*1.107,y-.077,0],[.58,.136,1.978],1.53,.013);
    }
    // 拱圈内皮贯穿全深；拱肩按外轮廓裁收。各楔块在两面均能读到放射缝。
    const n=13;
    for(let j=0;j<n;j++){
      const l=j*PI/n,r=(j+1)*PI/n,isKey=j===6;
      const p=(angle,t)=>[t*cos(angle),y+t*sin(angle)];
      const row=[p(l,a),p(r,a),p(r,c),p(l,c)];
      poly(b,isKey?'ashlar':'dry',row,0,isKey?2.026:1.971,isKey?1.59:1.22+j%3*.126);
    }
    for(const s of S){
      const path=[[s*c,y],[s*w/2,y],[s*w/2,top],[0,top],[0,y+c*cos(PI/26)]];
      for(let k=6;k>0;k--)path.push([s*c*cos(PI*k/n),y+c*sin(PI*k/n)]);
      poly(b,'rock',path,0,1.894,1.26);
      for(const t of S)rivetBand(b,[s*1.197,2.46,t*.958],[.084,.43,.023],3,'iron','brass',t);
    }
  });
}

function garden(i,o){
  const f=fitting('STR-25',i,o);
  if(i===1)return f('围石在花床外缘，soil、plants 可独立撤下，保留裸床。',{soil:port([0,.215,0],Y)},(b,r)=>{
    for(const s of S){
      for(let j=0;j<5;j++)block(b,'dry',[(j-2)*.324,.135,s*.394],[.321,.27,.147],1.22+(j%3)*.087,.03,.019,j);
      for(let j=0;j<2;j++)block(b,'ashlar',[s*.732,.122,(j-.5)*.316],[.154,.244,.312],1.43,.026);
    }
    toggle(r,layer(r,'soil',m=>{
      m.box('soil',[0,.1,0],[1.321,.2,.666],1.05);
      const g=rng(312);
      for(let j=0;j<21;j++)m.orb('soil',[(g()-.5)*1.239,.201,(g()-.5)*.557],[.076,.031,.061],.86+g()*.55,6,3);
    }),o.soil!==false);
    toggle(r,layer(r,'plants',m=>{
      for(let k=0;k<8;k++)foliage(m,[((k%4)-1.5)*.329,.187,(k<4?1:-1)*.139],8,142+k,.82+.13*(k%3));
    }),o.plants!==false&&o.soil!==false);
  },[-1.429,0,.972]);
  if(i===2)return f('低池沿围出实腔，水面可撤，外径 1.54。',{center:port([0,.173,0],Y)},(b,r)=>{
    cyl(b,'rock',0,0,0,.756,.077,1.05,24);
    for(let j=0;j<12;j++){
      const a=TAU*j/12;
      wedge(b,j%3?'ashlar':'dry',0,0,.07,.198,.58,.769,a+.003,a+TAU/12-.003,1.38,3);
    }
    ring(b,'oxide',O,.773,.108,.141,.015,1.41,24);
    const water=layer(r,'pool',m=>cyl(m,'water',0,.145,0,.582,.028,1.36,24),'water');
    toggle(r,water,o.wet!==false);
  },[1.807,0,.391]);
  if(i===3)return f('铁拱脚中心相距 1.64，拱心净高大于 2.35，枝藤可撤。',{L:port([-.82,0,0],[0,-1,0]),R:port([.82,0,0],[0,-1,0])},(b,r)=>{
    for(const s of S){
      block(b,'dry',[.82*s,.115,0],[.222,.23,.505],1.29);
      for(const d of S)b.rod('iron',[s*.82,.227,d*.181],[s*.82,1.813,d*.181],.031,1.67,6);
      b.path('iron',atZ(sweep(0,1.81,.82,0,PI,18),.181*s),.034,1.7,7);
      for(let j=0;j<5;j++){
        const y=j*.324+.217;
        b.beam('brass',[s*.82,y,-.18],[s*.82,y+.308,.18],.021,.021,1.28);
        b.beam('iron',[s*.82,y,.18],[s*.82,y+.308,-.18],.024,.024,1.5);
      }
    }
    for(const a of circle(10,a=>a*.55))b.rod('oxide',[.82*cos(a),1.81+.82*sin(a),-.185],[.82*cos(a),1.81+.82*sin(a),.185],.023,1.57,6);
    toggle(r,layer(r,'vine',m=>{
      const p=t=>[.844*cos(PI*t),1.813+.844*sin(PI*t),.151+.061*cos(t*TAU*7)];
      m.path('willow',points(28,p),.018,1.28,5);
      for(let j=0;j<28;j++){
        const q=p(j/28);
        sprig(m,q,[.148*(j%2?1:-1),.178*cos(j),.063],.069,j%4?'leaf':'moss',1.43);
        if(j%4===0)m.orb('rose',q,[.059,.06,.065],1.51,7,4);
      }
    }),o.plants!==false);
  });
  return f('南端接主街，北端接花圃。踏面 y=0，碎石压入基层，整格连铺。',{street:port([0,0,.5]),garden:port([0,0,-.5],[0,0,-1])},b=>{
    b.box('foot',[0,-.08,0],[1,.109,1],1.25);
    for(const s of S)for(let k=0;k<3;k++)block(b,'dry',[s*.441,-.069,(k-1)/3],[.118,.138,.332],1.36,.019);
    const rand=rng(o.seed??1725);
    for(let k=0;k<7;k++)for(let j=0;j<7;j++){
      b.local([(k-3)*.108,-.033,(j-3)*.137],[0,rand()*.36,0],()=>{
        b.turn(rand()>.24?'rock':'dry',O,[[0,.049],[.023,.061],[.033,.05]],6,1.04+.65*rand(),{scale:[.879,1.139]});
      });
    }
  },[0,0,.445]);
}
export function outskirts(id,i,o={}){
  return ({'STR-23':rampart,'STR-25':garden,'STR-26':inn,'STR-27':mill})[id](i,o);
}

function inn(i,o){
  const f=fitting('STR-26',i,o),w=clamp(o.width??3.5,3,5),L=w*.53,x=w*.278;
  if(i===1)return f('阳台背梁靠墙，宽度为立面宽度的 53%。入口侧不设栏。下方留出斜托高度 0.609。',{door:port([0,.711,0],[0,0,-1]),rail:port([0,1.57,.858])},b=>{
    for(const s of S){
      const u=s*(L/2-.116);
      b.beam('oak',[u,0,.049],[u,.626,.049],.113,.098,.97);
      b.beam('oak',[u,.097,.068],[u,.577,.744],.089,.102,1.32);
      b.beam('oak',[u,.579,0],[u,.579,.944],.126,.113);
      b.box('plate',[u,.157,.046],[.124,.066,.122],1.39);
      for(const z of [.055,.863]){
        b.beam('oak',[u,.687,z],[u,1.638,z],.094,.094,1.19);
        b.box('iron',[u,1.561,z],[.103,.068,.103],1.44);
        b.turn('brass',[u,1.64,z],[[0,.062],[.08,.026]],6);
      }
      for(let j=1;j<=3;j++)b.beam('oak',[u,.709,.053+j*.202],[u,1.549,.053+j*.202],.047,.048,1.36);
      b.beam('oak',[u,1.566,0],[u,1.566,.882],.091,.078,1.28);
    }
    for(let j=0;j<7;j++)b.beam('oak',[-L/2,.674,(j+.5)*.133],[L/2,.674,(j+.5)*.133],.074,.128,1.06+(j%3)*.115);
    for(const y of [.764,1.559])b.beam('oak',[-L/2,y,.862],[L/2,y,.862],.078,.094,1.26);
    for(let j=1;j<8;j++){
      const u=(j/8-.5)*(L-.232);
      b.turn('oak',[u,.79,.861],[[0,.036],[.166,.026],[.293,.046],[.356,.047],[.417,.036],[.598,.023],[.745,.034]],6,1.21);
      ring(b,'iron',[u,1.119,.861],.052,0,.036,.021,1.27,6);
    }
  },[-w*.211,0,0]);
  if(i===2)return f('实木双扇，竖铰向外开至 93°。只装在已有储物口，不生成通路。',{L:port([-.487,.019,.091],Y),R:port([.487,.019,.091],Y)},(b,r)=>{
    for(const s of S){
      b.beam('oak',[s*.535,0,0],[s*.535,1.171,0],.091,.127,.93);
      const m=layer(r,s<0?'west':'east',m=>{
        for(let j=0;j<4;j++)m.box('oak',[-s*(j+.5)*.119,.532,0],[.115,1.043,.066],1.14+j%2*.25);
        for(const y of [.159,.879])rivetBand(m,[-s*.21,y,.045],[.431,.081,.033],4,'iron','brass');
        m.beam('oak',[-s*.063,.196,-.044],[-s*.413,.824,-.044],.061,.043,.98);
        m.loop('copper',[-s*.414,.486,.061],.039,.054,.012,1.36,'z',10,5);
      },'main',[s*.487,.019,.091]);
      joint(r,m,'y',0,s*1.623,o.open??0);
      b.beam('oak',[-.607,s<0?.018:1.118,0],[.607,s<0?.018:1.118,0],.059,.141,1.16);
    }
  },[x,.718,0]);
  if(i===3)return f('挑梁沿 +Z。导轮下空钩绕 X 摆动 ±12°，仅在临墙装卸带使用。',{back:port([0,.954,0],[0,0,-1]),pulley:port([0,.789,.92],X)},(b,r)=>{
    b.beam('oak',[0,.957,0],[0,.957,1.199],.137,.144,1.22);
    for(const z of [.085,.739,1.095])b.box('iron',[0,.951,z],[.148,.149,.074],1.19);
    b.rod('iron',[0,.92,.917],[0,.759,.917],.029);
    b.loop('brass',[0,.78,.924],.103,.103,.021,1.25,'x',14,6);
    b.rod('oak',[-.063,.78,.924],[.063,.78,.924],.074,1.39,10);
    const hook=layer(r,'hook',m=>{
      m.rod('twine',[0,0,0],[0,-.531,0],.019,1.33);
      m.path('lead',[[0,-.479,0],[0,-.536,0],...atZ(sweep(0,-.591,.065,PI*.6,PI*2.08,11))],.017,1.19,6);
    },'main',[0,.78,1.022]);
    joint(r,hook,'x',-PI/15,PI/15,o.swing??.5);
  },[x,1.106,0]);
  return f('坡面阁窗有独立厚玻璃和铅条，双坡板岩顶向前挑出。后口套接屋面留洞。',{back:port([0,.398,0],[0,0,-1]),ridge:port([0,1.161,.412],Y)},(b,r)=>{
    for(const s of S){
      b.local([s*.511,0,0],[0,-PI/2,0],()=>poly(b,'lime',[[0,.686],[.659,0],[.659,.693]],0,.086,1.06));
      b.beam('oak',[s*.478,0,.66],[s*.478,.68,.66],.091,.091,.99);
      b.beam('oak',[s*.613,.582,.739],[0,1.175,.739],.094,.116,1.25);
      for(let j=0;j<4;j++){
        const u=(j+.5)/4;
        b.local([s*.611*u,1.17-.546*u,.359],[0,0,-s*.73],()=>{
          for(let k=0;k<3;k++)b.box('slate',[0,0,(k-1)*.306],[.219,.066,.301],1.17+.12*((k+j)%3));
        });
      }
      b.beam('oak',[-.549,s<0?.053:.656,.658],[.549,s<0?.053:.656,.658],.094,.107,1.23);
    }
    poly(b,'lime',[[-.436,.682],[.436,.682],[0,1.114]],.651,.081,1.04);
    b.beam('oak',[0,.669,.713],[0,1.104,.713],.066,.076);
    b.beam('oxide',[0,1.19,-.09],[0,1.19,.812],.082,.094,1.52);
    for(let j=0;j<5;j++)b.box('lead',[(j-2)*.216,.352,.673],[.025,.553,.042],1.15);
    b.box('lead',[0,.357,.673],[.871,.031,.046],1.38);
    for(let j=0;j<4;j++)for(const d of S){
      layer(r,'pane-'+j+'-'+d,m=>m.box('glass',[0,0,0],[.208,.246,.047],j%2?[1.28,1.44,1.55]:[1.16,1.54,1.7]),'glass',[(j-1.5)*.216,.357+.132*d,.656]);
    }
  },[-w*.195,1.841,-.46]);
}

export const millProfile={axis:[0,3.83,1.595],ring:.96,blade:1.89,deck:1.49};
function mill(i,o){
  const f=fitting('STR-27',i,o),{axis,deck}=millProfile;
  if(i===1)return f('四翼共用轮心 Z 轴，0～1 对应一整转。安装中心高 3.83，翼面扭角一致。',{shaft:port(O,[0,0,-1])},(b,r)=>{
    const m=layer(r,'rotor',m=>{
      for(let j=0;j<4;j++)m.local(O,[0,0,PI*j/2],()=>{
        m.beam('oak',[0,.064,0],[0,1.887,0],.078,.093,1.34);
        m.beam('oak',[.419,.527,-.081],[.423,1.842,-.081],.034,.038,1.27);
        for(let k=0;k<8;k++){
          const y=.547+k*.183;
          m.beam('oak',[-.077,y,.021],[.464,y,-.09],.038,.038,1.52);
        }
        for(let k=0;k<7;k++)m.grid(k===6||k===0?'port':'flax',4,3,(u,v)=>[.029+.367*u,.559+.183*k+.153*v,.017-.081*u+.029*sin(PI*u)*sin(v*PI)],(u,v)=>.98+.37*sin(PI*u));
        for(const y of [.232,.452,1.828])m.box('iron',[0,y,.002],[.087,.047,.103],1.51);
        m.path('twine',[[0,.177,0],[.412,.526,-.08]],.012,1.28,5);
      });
      m.rod('iron',[0,0,-.104],[0,0,.113],.216,1.26,12);
      m.rod('copper',[0,0,.112],[0,0,.155],.173,1.32,12);
      stud(m,0,0,.153,.067,1,'brass',1.37);
      for(let j=0;j<8;j++)stud(m,.137*cos(j*PI/4),.137*sin(j*PI/4),.152,.017);
    });
    joint(r,m,'z',0,TAU,o.spin??.07);
  },axis);
  if(i===2)return f('轴帽后座贴塔身，铜套水平，前轴挂四翼。前帽可跟随同轴转动。',{wall:port(O,[0,0,-1]),shaft:port([0,0,.625])},(b,r)=>{
    b.rod('oak',O,[0,0,.486],.149,1.17,12);
    b.local(O,[PI/2,0,0],()=>{
      b.turn('oxide',O,[[0,.389],[.104,.35],[.137,.274],[.307,.241],[.369,.173]],12,1.42);
      ring(b,'brass',O,.29,.153,.194,.056,1.29,12);
      ring(b,'plate',O,.354,.067,.109,.026,1.26,12);
    });
    const cap=layer(r,'hub',m=>{
      m.rod('brass',[0,0,.384],[0,0,.625],.156,1.19,10);
      m.rod('iron',[0,0,.431],[0,0,.472],.171,1.41,10);
    });
    joint(r,cap,'z',0,TAU,o.spin??.07);
  },[0,3.83,.97]);
  if(i===3)return f('塔身半径 0.96，环形踏面 y=0。留一段内侧检修入口。外栏与风翼分居两侧。',{surface:port([1.16,0,0],Y),tower:port(O,Y)},b=>{
    for(let k=0;k<20;k++){
      const a=TAU*k/20;
      wedge(b,'oak',0,0,-.096,.096,.958,1.337,a+.004,a+TAU/20-.004,k%2?1.02:1.32,2);
      if(k%2===0)b.local(O,[0,-a,0],()=>{
        b.beam('oak',[1.291,-.079,0],[1.291,.721,0],.061,.061,1.19);
        b.beam('oak',[.949,-.552,0],[1.303,-.081,0],.073,.087,.94);
        b.box('brass',[1.291,.679,0],[.068,.047,.074]);
      });
    }
    for(const y of [.336,.707])b.loop('iron',[0,y,0],1.293,1.293,.024,1.51,'y',20,5);
    ring(b,'iron',O,1.349,-.102,-.04,.041,1.35,20);
  },[0,deck,0]);
  return f('同一转台后部承接风向尾架。尾板立放，随塔帽绕 Y 对风。',{wall:port(O),vane:port([0,.524,-1.922],[0,0,-1])},b=>{
    for(const s of S)b.beam('oak',[s*.314,0,0],[0,.462,-1.959],.073,.092,1.27);
    b.beam('oak',[0,-.391,0],[0,.326,-1.364],.096,.088,1.16);
    b.local(O,[0,PI/2,0],()=>{
      poly(b,'oak',[[1.286,.304],[1.92,-.033],[2.151,.008],[2.109,.914],[1.767,.903]],0,.048,1.23);
      for(const s of S){
        b.beam('iron',[1.351,.328,s*.035],[2.104,.797,s*.035],.047,.025,1.54);
        poly(b,'port',[[1.849,.844],[2.078,.866],[2.103,.209],[1.982,.313]],s*.026,.012,1.5);
      }
    });
    b.box('iron',[0,.395,-1.708],[.168,.142,.112],1.44);
  },[0,3.89,-.93]);
}
