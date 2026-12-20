import {fitting,S,X,Y,Z,O,port,mul,poly,stud,block,ring,layer,rivetBand,oval,diamond,
  sprig,sweep,atZ,bez,chain,line,cos,sin,PI,TAU,atan2,min,max,clamp,circle,points} from './workshop.mjs';

// 半木构檐口借 WAL-01A 的 0.22 灰芯和 0.316 木面。两条风板沿同一坡线裁出斜接头。
export function gable(width=3){
  if(!Number.isFinite(width)||width<2||width>5)throw RangeError('山墙宽度为 2 到 5 格');
  const h=width*.61,l=width/2;
  return {h,l,rise:x=>h*(1-Math.abs(x)/l),pitch:atan2(h,l)};
}
function truss(i,o){
  const f=fitting('STR-01',i,o),width=o.width??3,{h,l,rise,pitch}=gable(width);
  const feet={west:port([-l,0,0],[-1,0,0]),east:port([l,0,0],X),ridge:port([0,h+.16,0],Y)};
  if(i===1)return f('墙顶承口，接 WAL-01A 顶高 2.76。坡比 1.22，双端不越相邻墙线。',feet,b=>{
    b.beam('oak',[-l,.08,0],[l,.08,0],.16,.34,.91);
    for(const s of S){
      poly(b,'oak',[[0,h+.16],[s*l,.16],[s*(l-.153),.16],[0,h-.027]],0,.32,1.18);
      const x=s*(l*.49);
      b.beam('oak',[x,.155,0],[x,rise(x)+.016,0],.098,.294,1.04);
      b.beam('oak',[s*.048,.35,0],[x,rise(x)*.78,0],.092,.282,1.22);
      for(const t of S){
        const z=t*.172;
        rivetBand(b,[x,.14,z],[.088,.26,.018],2,'plate','brass',t);
        b.beam('board',[s*.03,h+.105,t*.17],[s*(l-.034),.15,t*.17],.035,.032,1.45);
        stud(b,s*(l-.115),.21,t*.165,.029,t);
      }
    }
    b.beam('oak',[0,.16,0],[0,h+.101,0],.16,.35,.92);
    for(const s of S){
      const z=s*.184;
      rivetBand(b,[0,h-.088,z],[.102,.26,.022],3,'iron','brass',s);
      for(const a of S)b.beam('plate',[a*.02,h-.02,z],[a*.225,h-.181,z],.061,.016,1);
    }
  });
  if(i===2)return f('灰泥三角底边嵌入横木，内外两面沿坡背收口。',{seat:port(O,[0,-1,0]),peak:port([0,h-.174,0],Y)},b=>{
    for(const s of S){
      const x=l-.143;
      poly(b,'lime',[[0,0],[s*x,0],[0,rise(0)-.174]],0,.218,s>0?1.02:.96);
      for(const t of S){
        const z=t*.111;
        const p=[[s*.185,.058],[s*.26,.032],[s*.42,.041],[s*.36,.088],[s*.29,.07],[s*.243,.124]];
        poly(b,'mud',p,z,.005,.71);
      }
    }
  },[0,.16,0]);
  if(i===3)return f('檐缘向街挑出，椽端垂直截切，沿两条斜边等距穿入风板。',feet,b=>{
    for(const s of S)for(let j=0;j<4;j++){
      const x=s*l*(j+.6)/4.18,y=rise(x)+.062;
      b.local([x,y,0],[0,0,-s*pitch],()=>{
        b.beam('oak',[0,0,-.22],[0,0,.309],.124,.107,1.05);
        b.box('iron',[0,0,.248],[.129,.12,.036],.96);
        b.box('brass',[0,.006,.31],[.046,.044,.008],.94);
      });
    }
  });
  return f('拉杆轴向 +Z。背面螺帽和前端带缺口的铁花夹住中柱。',{bolt:port([0,.14,.19])},b=>{
    for(const s of S){
      const z=s*.203;
      poly(b,'plate',[[0,.32],[.055,.204],[.169,.145],[.056,.094],[0,0],[-.045,.08],[-.18,.142],[-.065,.197]],z,.026,1.16);
      for(const a of S)stud(b,a*.11,.145,z+s*.013,.015,s,'brass');
      stud(b,0,.145,z+s*.01,.074,s,'iron');
      stud(b,0,.145,z+s*.052,.043,s,'brass');
    }
    b.rod('black',[0,.145,-.2],[0,.145,.2],.026);
  },[0,.39,0]);
}
function jetty(i,o){
  const f=fitting('STR-02',i,o),w=o.width??3,a=w/2-.22;
  const seat={left:port([-a,0,-.32],[0,-1,0]),right:port([a,0,-.32],[0,-1,0]),front:port([0,.26,.45])};
  if(i===1)return f('沿街楼板顶建议 3.60。两外梁轴与下层托木同线，后端回压墙顶。',seat,b=>{
    for(let k=0;k<5;k++){
      const x=a*(k-2)/2;
      b.beam('oak',[x,.095,-.48],[x,.095,.479],.165,.19,.93+k*.05);
      b.box('plate',[x,.1,.376],[.174,.196,.067]);
      stud(b,x,.091,.48,.03,1,'brass');
    }
    for(let k=0;k<6;k++)b.beam('oak',[-w/2,.225,-.4+k*.16],[w/2,.225,-.4+k*.16],.07,.157,1.25-.055*(k%3));
  },[0,.76,0]);
  if(i===2)return f('两只地撑靠下层墙面。托肩距外挑板底 0.76，最下点在楼面下 1.02。',{left:port([-a,.76,-.32],Y),right:port([a,.76,-.32],Y)},b=>{
    for(const s of S){
      const x=s*a;
      b.beam('oak',[x,0,-.32],[x,.76,-.32],.167,.18,.94);
      b.beam('oak',[x,.674,-.35],[x,.674,.41],.153,.17,1.23);
      b.beam('oak',[x,.135,-.29],[x,.642,.258],.148,.156,1.23);
      for(const y of [.108,.543])b.box('plate',[x,y,-.32],[.18,.062,.193],1.1);
      for(const d of S)for(const [y,z] of [[.166,-.24],[.659,.261]])b.rod('brass',[x,y,z],[x+d*.093,y,z],.034,1,7);
    }
  });
  if(i===3)return f('沿板头前缘横向连续，外端按楼面宽度裁切。',{left:port([-w/2,0,0],[-1,0,0]),right:port([w/2,0,0],X)},b=>{
    b.beam('oak',[-w/2,.087,0],[w/2,.087,0],.17,.093,.86);
    for(const y of [.015,.154])b.beam('board',[-w/2,y,.051],[w/2,y,.051],.024,.025,1.41);
    for(let j=-2;j<=2;j++){
      const x=j*a/2;poly(b,'iron',diamond(x,.086,.054,.077),.053,.018);
      stud(b,x,.085,.065,.022);
    }
  },[0,.857,.507]);
  return f('右外角短托夹住端梁，搭接封边内面。',{post:port(O,[0,-1,0]),head:port([0,.48,0],Y)},b=>{
    b.beam('oak',[0,.064,0],[0,.48,0],.148,.16);
    b.beam('oak',[0,.117,0],[-.39,.451,0],.11,.126,1.33);
    b.beam('oak',[-.46,.433,0],[.13,.433,0],.092,.164,.92);
    for(const [y,r] of [[.054,.072],[.151,.092],[.387,.101]])b.turn('iron',O,[[y-.039,r*.86],[y,r],[y+.02,r],[y+.024,r*.88]],8);
    b.orb('brass',[0,.045,0],[.057,.045,.057]);
    for(const x of [-.365,.018])stud(b,x,.429,.082,.021);
  },[a,.28,.302]);
}
function quoin(i,o){
  const f=fitting('STR-03',i,o);
  if(i===1)return f('占用墙端方角。七层长短石交替沿 +X、−Z 咬接，接 WAL-02A 墙顶 2.70。',{axis:port(O,Y),east:port([.5,0,0],X),north:port([0,0,-.5],[0,0,-1])},b=>{
    for(let j=0;j<7;j++){
      const y=2.7*(j+.5)/7,h=2.7/7;
      for(const q of [0,1]){
        const main=(j+q)%2===0;
        const len=main?.717:.282,k=main?.1415:.359;
        block(b,j<2?'foot':'ashlar',q?[0,y,-k]:[k,y,0],q?[.432,h,len]:[len,h,.432],main?1.32:.99,.029,q?0:.008,j*11+q);
      }
    }
  });
  if(i===2)return f('石基沿墙线延伸 2 格，离开门洞两边各 0.67 格的安装线。',{west:port([-1,0,0],[-1,0,0]),east:port([1,0,0],X)},b=>{
    for(let j=0;j<2;j++){
      const n=j?4:3;
      for(let k=0;k<n;k++)block(b,j?'ashlar':'foot',[(k+.5)*2/n-1,.108+j*.216,0],[2/n-.004,.216,.392],.91+(k%3)*.14,.023,.012,k+7*j);
    }
    block(b,'rock',[0,.472,0],[2,.08,.43],1.23,.014);
  },[1.5,0,0]);
  if(i===3)return f('地脚占 0.46 方格。靠墙角，车行侧留在门外。',{foot:port(O,[0,-1,0])},b=>{
    block(b,'foot',[0,.084,0],[.46,.168,.46],1.1,.028);
    b.turn('ashlar',O,[[.16,.21],[.23,.215],[.32,.181],[.57,.147],[.646,.115],[.68,.056]],8,1.28);
    ring(b,'iron',O,.174,.45,.518,.03);
    for(const a of [0,PI/2,PI,PI*1.5])b.orb('brass',[.173*cos(a),.484,.173*sin(a)],[.019,.022,.018],.86,6,3);
  },[.139,0,.611]);
  return f('背口贴墙，开口凹槽下斜出向 +Z，接街沟中心线。',{inlet:port([0,.169,0],[0,0,-1]),out:port([0,.037,.668],[0,-1,0])},b=>{
    b.local([0,.123,0],[.151,0,0],()=>{
      b.box('oxide',[0,.003,.335],[.224,.046,.67]);
      for(const s of S)b.beam('ashlar',[s*.115,.065,0],[s*.115,.064,.666],.056,.123,1.18);
      for(const z of [.08,.536])b.box('iron',[0,-.022,z],[.295,.031,.045]);
    });
    for(const s of S)stud(b,s*.114,.098,.681,.019);
  },[1.205,.072,.212]);
}
export function frontage(id,i,o){
  return ({'STR-01':truss,'STR-02':jetty,'STR-03':quoin})[id](i,o);
}
