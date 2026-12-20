// MRK-06。一道斜裂横穿十二道凹槽，岩皮、灰芯、金属和孔底是不同截面。
import {piece,circle,rng,add,mul,TAU,points,tone,clamp,S} from './geom.mjs';
import {cliff,cap,rim,scrap,vein} from './stones.mjs';
const {PI,sin,cos,abs,max,min,hypot}=Math;
const n=48;
export const shaftBase=.355,wellFloor=.876;
const polar=(a,y,r)=>[r*cos(a),y,r*sin(a)];
const cutHeight=(a,i)=>1.35-.217*sin(a+.51)+.047*sin(5*a+.29)+.023*cos(11*a+.45)-([6,7,25,26].includes(i)?.104:0);
const channel=(i,r,relief=1)=>r-[0,.029,.043,.029][i%4]*relief;
export function shaftBands(){
  const R=rng(883);
  const base=circle(n,(a,i)=>polar(a,shaftBase,.292));
  const rise=circle(n,(a,i)=>polar(a,.484,channel(i,.298,.33)));
  const bead=circle(n,(a,i)=>polar(a,.568+.014*sin(12*a),channel(i,.302)));
  const top=circle(n,(a,i)=>polar(a,cutHeight(a,i)+.016*R(),channel(i,.277,.913)-.014*R()));
  const breakLine=circle(n,(a,i)=>polar(a,top[i][1]-.056-.023*R(),channel(i,.294)-.007*R()));
  const rough=circle(n,(a,i)=>polar(a,top[i][1]+.012+.041*R(),.188+.039*R()));
  const edge=circle(n,(a,i)=>polar(a,1.301-.172*sin(a+.51)+.052*cos(6*a)+.092*(R()-.5),.133+R()*.013));
  const throat=circle(n,(a,i)=>polar(a,wellFloor,.139));
  return {base,rise,bead,top,breakLine,rough,edge,throat};
}
export function MRK_06_1(){
  const {base,rise,bead,top,breakLine,rough,edge,throat}=shaftBands();
  return piece('MRK_06_1',{inlet:[0,shaftBase,0],socket:[0,wellFloor,0],front:[0,0,1],axis:[0,1,0]},b=>{
    cliff(b,'travertine',[base,rise,bead,breakLine,top],{seed:714,height:1.71,y0:.103,
      c:(i,k)=>[0,.73,.95,1.16,1.31][k]*[1.03,.74,.71,1.12][i%4]});
    cap(b,'rock',base,[0,shaftBase,0],.617,.617,.8,false);
    rim(b,'travertine',top,rough,[0,1.4,0],.588,.588,i=>1.39+.12*sin(i*7.63));
    rim(b,'schist',rough,edge,[0,1.4,0],.47,.47,i=>.97+.23*sin(i*8.32));
    // 向内看见凹槽底部，金属芯移除后不穿透柱脚。
    cliff(b,'schist',[edge,throat],{height:.93,y0:.809,seed:714,c:.5});
    cap(b,'schist',throat,[0,wellFloor,0],.29,.29,.16);
    for(let i=0;i<n;i+=4){
      const a=i*TAU/n;
      const start=polar(a,.598,.306),end=polar(a,.808,.297);
      if(i!==8&&i!==12){
        const left=polar(a-.126,.653,.293),right=polar(a+.126,.653,.293);
        const center=polar(a,.671,.326);
        for(const p of [left,right]){
          b.face('travertine',[p,center,start],.94,[[.45,.55],[.58,.55],[.64,.62]]);
          b.face('travertine',[p,center,end],1.31,[[.34,.62],[.46,.61],[.36,.74]]);
        }
      }
      if(i===8||i===32||i===16)vein(b,[bead[i],breakLine[i],breakLine[i+1]],i+61,12,'bronze',1.19);
    }
    b.turn('schist',[0,0,0],[[.357,.299],[.38,.324],[.421,.324],[.435,.309],[.462,.308]],24,.87,{cap:false});
    b.turn('travertine',[0,0,0],[[.456,.309],[.481,.329],[.509,.329],[.537,.298]],24,1.13,{cap:false});
    // 腐蚀的断带，断面位于右前方。
    const arc=points(32,t=>polar(.948+5.57*t,.436,.32));
    b.path('bronze',arc,.016,1.41,6);
    for(const p of [arc[0],arc.at(-1)])b.orb('copper',p,[.023,.021,.023],1.36,7,4);
  });
}
export function MRK_06_2(){
  return piece('MRK_06_2',{plug:[0,wellFloor,0],axis:[0,1,0],fracture:[.012,1.471,-.009]},b=>{
    b.turn('iron',[0,0,0],[[wellFloor,.115],[1.097,.116],[1.126,.096],[1.338,.086]],16,.96);
    // 六根被扭曲的黄铜肋包住不规则的冷铁内圈。末端逐根折断。
    for(let i=0;i<6;i++){
      const level=[1.434,1.301,1.378,1.59,1.641,1.513][i];
      const a=i*PI/3;
      const run=points(11,t=>{
        const r=.103-.02*t+.027*t**6;
        return polar(a+.89*t,1.015+(level-1.015)*t,r);
      });
      b.path('bronze',run,t=>.021+.004*sin(t*10),1.45,7);
      b.rod('copper',run[10],run[11],.019,1.49,7);
    }
    const R=rng(13);
    const top=circle(16,(a,i)=>polar(a,1.467-.062*sin(a)+.035*R(),.068+.007*R()));
    const floor=circle(16,a=>polar(a,1.318,.079));
    cliff(b,'iron',[floor,top],{height:.8,y0:.955,seed:164,c:.84});
    const inside=top.map(v=>[v[0]*.6,v[1]+.005,v[2]*.6]);
    rim(b,'copper',top,inside,[0,1.495,0],.162,.162,1.58);
    const bore=inside.map(p=>[p[0],1.342,p[2]]);
    cliff(b,'iron',[inside,bore],{height:.42,y0:1.202,seed:69,c:.44});
    cap(b,'iron',bore,[0,1.342,0],.1,.1,.19);
    for(const [y,r] of [[1.138,.117],[1.198,.113],[1.334,.109]]){
      b.loop('copper',[0,y,0],r,r,.0115,1.45,'y',20,6);
    }
  });
}
const plinth=[[-.381,-.407],[.339,-.407],[.408,-.326],[.413,.205],[.328,.243],[.291,.333],[.163,.392],[-.235,.396],[-.413,.29],[-.411,-.31]];
function terrace(b,tex,y,h,scale,k){
  const R=rng(k);
  const shape=(t,s,chip)=>plinth.map(([x,z],i)=>{
    const a=s*scale-(chip?(i>=3&&i<7?.019:.005)*R():0);
    return [x*a,y+h*t-(chip?.009*R():0),z*a];
  });
  const rings=[shape(0,.982,false),shape(.17,1,false),shape(.82,1,true),shape(1,.927,false)];
  cliff(b,tex,rings,{height:.94,y0:y-.251,c:(i,j)=>[.91,.8,.92,1.37][j],seed:k});
  cap(b,tex,rings[0],[0,y,0],.86,.86,.67,false);
  cap(b,tex,rings[3],[0,y+h,0],.86,.86,1.06);
  vein(b,[rings[1][6],rings[2][6],rings[2][7]],k,9);
}
export function MRK_06_3(){
  return piece('MRK_06_3',{foot:[0,0,0],bearing:[0,shaftBase,0]},b=>{
    terrace(b,'schist',0,.121,1,109);
    terrace(b,'travertine',.121,.082,.932,112);
    b.turn('schist',[0,0,0],[[.203,.346],[.232,.371],[.255,.372],[.284,.339],[.296,.318]],24,1.18);
    b.turn('travertine',[0,0,0],[[.296,.316],[.312,.338],[.339,.337],[shaftBase,.306]],24,1.18);
    for(let i=0;i<18;i++){
      const a=i*TAU/18;
      if(i<4&&i>0)continue;
      const p=polar(a,.24,.372);
      b.local(p,[0,PI/2-a,0],()=>b.local([0,0,0],[0,0,PI/4],()=>b.box('travertine',[0,0,0],[.031,.031,.012],1.31)));
    }
    for(let i=0;i<9;i++){
      const a=i*PI/16;
      scrap(b,i%3===1?'travertine':'schist',[.422*cos(a)+.017,0,.423*sin(a)+.017],[.047+i%3*.014,.054+.032*cos(i),.051],i*64,1.08);
    }
    scrap(b,'travertine',[-.36,.124,.331],[.069,.081,.081],152,1);
  });
}
