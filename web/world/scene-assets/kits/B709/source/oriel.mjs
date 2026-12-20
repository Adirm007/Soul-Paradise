// WIN-05 · 折线窗。三段的框、铅条、帘轴均取同一组折点。
import {signs,pi,lerp,noise,dist,curve,rect,add} from './carve.mjs';
import {hue} from '../surfaces.mjs';
import {liner,moulding,rosette,rivet,band} from './socket.mjs';
import {mosaic} from './glazier.mjs';

export const fold=[[-.841,.125],[-.514,.701],[.514,.701],[.841,.125]];
export function facets(b,fn){
  for(let j=0;j<3;j++){
    const a=fold[j],c=fold[j+1],v=lerp(a,c,.5);
    const angle=-Math.atan2(c[1]-a[1],c[0]-a[0]);
    b.at([v[0],0,v[1]],[0,angle,0],part=>fn(part,dist(a,c),j));
  }
}
const plan=(r,l,z,back=.098)=>[[-r,back],[-l,z],[l,z],[r,back]];
function frame(b,s){
  const h=s.t-s.b;
  band(b,s,'dark',-.006,.104,.096,.165);
  b.plan('oak',plan(.896,.54,.748),s.t+.014,s.t+.123,.007);
  b.plan('dark',plan(.906,.551,.765),s.t+.094,s.t+.128,.005);
  facets(b,(p,w,j)=>{
    for(const [y,tone] of [[s.b-.013,'oak'],[s.t+.003,'dark'],[1.016,'dark']]){
      p.block(tone,0,y,0,w+.034,.065,.098,.007);
      p.block(y===1.016?'brass':'ash',0,y-.011,.05,w-.03,.017,.022,.003);
    }
    p.block('ash',0,1.376,.032,w+.061,.054,.089,.005);
    p.block('rust',0,1.406,.061,w+.075,.025,.062,.005);
    if(j===1){
      p.block('dark',0,.584,.006,.061,.882,.083,.008);
      p.block('ash',0,.587,.05,.025,.82,.017,.003);
      rosette(p,0,.985,.063,.047);
    }
    for(const side of signs){
      const x=side*(w/2-.045);
      p.beam('dark',[x,.885,.04],[x-side*.15,1.016,.04],.036,.047,.004);
      if(!p.far)p.beam('copper',[x,.863,.058],[x-side*.16,.998,.058],.011,.016,.001);
    }
  });
  for(const [i,[x,z]] of fold.entries()){
    const r=i===0||i===3?.082:.077;
    b.rod('dark',[x,s.b-.038,z],[x,s.t+.094,z],r,8);
    b.rod('oak',[x,s.b+.084,z],[x,s.t-.086,z],r+.002,8);
    b.block('ash',x,.57,z+r-.001,.037,.695,.017,.005,1);
    for(const y of [.167,.246,.972,1.041,1.267,1.33]){
      const thin=y===.246||y===1.041||y===1.267;
      b.rod(thin?'copper':'dark',[x,y-(thin?.012:.028),z],[x,y+(thin?.012:.028),z],r+(thin?.012:.021),8);
    }
    if(!b.far)for(const y of [.322,.897])rivet(b,x,y,z+r+.013,.009);
  }
}
function light(b,s){
  facets(b,(p,w,j)=>{
    p.branch('aspect.'+['L','C','R'][j],[0,0,0],v=>{
      const n=j===1?4:2,r=w/2-.027,step=2*r/n;
      const cells=[];
      for(let i=0;i<n;i++){
        const x=-r+i*step,c=x+step*.5,d=x+step;
        const low=s.b+.008,top=1.011,mid=.561;
        for(const [y0,y1,colors] of [[low,mid,['water','cloud','foam']],[mid,top,['ice','water','cloud']]]){
          cells.push([rect(c,(y0+y1)/2,step,y1-y0),colors[(j+2*i)%3]]);
        }
        const h=1.16,h0=1.022,h1=s.t-.005;
        const leaf=[[x,h],[c,h0],[d,h],[c,h1]];
        cells.push([leaf,(j+i)%2?'honey':'moon'],[[[x,h0],[x,h],[c,h0]],'storm'],
          [[[c,h0],[d,h],[d,h0]],'blue'],[[[x,h],[x,h1],[c,h1]],'water'],[[[c,h1],[d,h1],[d,h]],'foam']);
      }
      mosaic(v,cells,0,{depth:.03,gauge:.016});
    });
  });
}
function bench(b,s){
  b.plan('dark',plan(.914,.565,.792,-.169),.001,.093,.012);
  b.plan('ash',plan(.94,.576,.817,-.18),.073,.109,.006);
  b.plan('oak',plan(.879,.529,.736,-.185),.106,.134,.004);
  facets(b,(v,w,j)=>{
    v.block('dark',0,.044,.066,w+.056,.074,.055,.005);
    v.block('copper',0,.063,.093,w+.086,.016,.011,.002);
    if(!v.far)for(const sign of signs){
      const x=sign*(w/2-.09);
      v.block('rust',x,.05,.093,.073,.076,.024,.006);
      rivet(v,x,.048,.107,.012);
    }
  });
  if(!b.far)for(const k of signs){
    b.block('dark',0,.1343,.194+k*.162,1.12,.001,.006);
  }
}
const roofBase=[[ -1.004,1.458,.093],[-.583,1.458,.872],[.583,1.458,.872],[1.004,1.458,.093]];
const ridge=[[-.416,1.786,.093],[-.37655,1.786,.166],[.37655,1.786,.166],[.416,1.786,.093]];
function canopy(b,s){
  // 三片坡屋面。每排的接缝轮流错开，压边与滴水嘴延伸出檐口。
  const height=p=>p.map(([x,y,z])=>[x,z]);
  b.plan('dark',height(roofBase),1.414,1.462,.006);
  b.plan('copper',height(ridge),1.775,1.831,.006);
  b.poly('dark',[[-1.004,1.458],[1.004,1.458],[.416,1.786],[-.416,1.786]],.09,.106,.005);
  b.block('oak',0,1.538,.089,1.63,.058,.026,.005);
  for(const k of signs)b.beam('oak',[k*.159,1.512,.079],[k*.387,1.777,.079],.055,.036,.004);
  for(let j=0;j<3;j++) {
    const a=roofBase[j],c=roofBase[j+1],u=ridge[j],v=ridge[j+1];
    const p=(t,l,dy=0)=>add(lerp(lerp(a,u,t),lerp(c,v,t),l),[0,dy,0]);
    b.face('shale',[a,c,v,u]);b.face('dark',[u,v,c,a]);
    if(!b.far)for(let row=0;row<5;row++){
      const n=j===1?6:4,k=row%2?.5:0;
      const t0=row/5,t1=(row+1)/5;
      for(let i=-1;i<n;i++){
        const l=Math.max(0,(i+k)/n)+.002,r=Math.min(1,(i+k+1)/n)-.002;
        if(r-l<.001)continue;
        const s0=.016+.005*noise(row,j*n+i),dye=hue('blueiron',.72+.61*noise(i+41,j+row*7));
        const lower=[p(t0,l,s0),p(t0,r,s0)];
        b.face(dye,[...lower,p(t1,r,.006),p(t1,l,.006)]);
        b.face('iron',[p(t0,l,-.001),p(t0,r,-.001),...lower.reverse()]);
      }
    }
    b.beam('rust',a,c,.075,.066,.006,.029);
    b.beam('copper',add(a,[0,-.03,0]),add(c,[0,-.03,0]),.025,.079,.003,.027);
    if(!b.far){
      for(let i=1;i<6;i++) {
        const [x,y,z]=lerp(a,c,i/6);
        if(j===1)rivet(b,x,y,z+.036,.01);
      }
    }
  }
  for(let j=0;j<4;j++){
    const a=roofBase[j],c=ridge[j];
    b.rod('rust',a,c,.036,8);
    b.rod('copper',add(a,[0,.025,0]),add(c,[0,.025,0]),.019,8);
    b.rod('copper',add(a,[0,-.082,0]),add(a,[0,.037,0]),.033,8);
  }
  b.block('rust',0,1.799,.129,.872,.078,.116,.01);
  b.block('brass',0,1.843,.146,.92,.017,.142,.003);
  if(!b.far){
    for(const sign of signs) {
      const x=sign*.38;
      b.rod('brass',[x,1.837,.156],[x,1.922,.156],.021,7);
      b.pin('copper',x,1.89,.16,.039,.063,8,.005);
    }
  }
}
function shades(b,s){
  facets(b,(p,w,j)=>{
    const span=w-.208,up=1.2178,drop=1.034,left=-span/2;
    // 件靠窗内面，帘底杆等比例上行，布体背面保留反向织纹。
    p.branch('blind.'+['L','C','R'][j],[0,0,-.088],v=>{
      const length=span+.052;
      for(const y of [.162,1.257])v.block('dark',0,y,.056,span+.052,y<1?.059:.093,.027,.003);
      for(const k of signs){
        v.block('dark',k*(span/2+.015),.709,.054,.057,1.178,.029,.004);
        v.block('dark',k*(span/2+.026),.702,.036,.038,1.18,.127,.004,1);
        v.block('rust',k*length/2,up+.031,.013,.035,.101,.066,.004);
        v.pin('brass',k*length/2,up+.031,-.026,.014,.014,6);
      }
      v.branch('roller',[0,up+.0313,0],t=>{
        t.rod('cloth',[-span/2,0,0],[span/2,0,0],.03125,12);
        t.rod('copper',[-span/2-.00696,0,0],[span/2+.00696,0,0],.016,8);
      },{type:'roll',span:7*pi});
      v.branch('fabric',[0,up,0],t=>{
        const n=t.far?6:Math.ceil(span*32);
        for(let i=0;i<n;i++){
          const x0=left+i*span/n,x1=left+(i+1)*span/n;
          const v0=i%4===1?.011:i%4===3?-.011:0;
          const v1=i%4===0?.011:i%4===2?-.011:0;
          const a=[[x0,-drop,v0],[x1,-drop,v1],[x1,0,0],[x0,0,0]];
          const q=[[x0,.704],[x1,.704],[x1,1.77],[x0,1.77]];
          for(const tri of [[0,1,2],[0,2,3]]){
            t.face('cloth',tri.map(i=>a[i]),{uv:tri.map(i=>q[i])});
            t.face('cloth',tri.reverse().map(i=>a[i]),{uv:tri.map(i=>q[i])});
          }
        }
      },{type:'panel',min:.052});
      v.branch('weighted.edge',[0,up-drop-.01601,0],t=>{
        t.rod('dark',[-span/2,0,0],[span/2,0,0],.016,8);
        t.rod('brass',[-span/2-.00695,0,0],[span/2+.00695,0,0],.011,8);
        if(!t.far)t.pin('copper',0,-.009,0,.02,.041,6,.003);
      },{type:'hem',low:up-drop-.01601,travel:drop*(1-.052)});
    });
  });
}
function supports(b,s){
  for(const side of signs){
    const x=.476*side;
    b.block('dark',x,-.261,.144,.161,.626,.093,.011);
    b.block('oak',x,-.07,.452,.145,.142,.687,.01);
    b.beam('oak',[x,-.51,.156],[x,-.079,.689],.116,.119,.01);
    b.beam('ash',[x,-.369,.164],[x,-.112,.471],.062,.058,.004);
    b.block('rust',x,-.536,.154,.175,.068,.133,.006);
    b.block('iron',x,-.489,.174,.141,.082,.117,.006);
    rivet(b,x,-.506,.237,.018);
    for(const z of [.278,.685]){
      b.block('iron',x,-.079,z,.163,.149,.051,.005);
      b.rod('copper',[x-.089,-.086,z],[x+.089,-.086,z],.014,8);
    }
    b.block('dark',x,-.07,.773,.163,.147,.056,.01);
    rosette(b,x,-.064,.803,.049);
    if(!b.far){
      const path=curve([.19,-.445],[.17,-.139],[.561,-.124],7);
      b.line('rust',path.map(([z,y])=>[x+side*.074,y,z]),.027,.019);
      const cut=path[4];
      b.rod('brass',[x+side*.06,cut[1],cut[0]],[x+side*.087,cut[1],cut[0]],.023,8);
    }
  }
}
function inside(b,s){
  moulding(b,s,'oak','dark','copper');
  b.block('ash',0,.102,-.184,1.973,.06,.184,.009);
  b.block('dark',0,.056,-.234,1.868,.064,.062,.007);
  for(const k of signs) {
    const x=.85*k;
    const path=[[x-k*.292,1.32],[x,1.32],[x,1.06],...curve([x-k*.045,1.066],[x-k*.082,1.274],[x-k*.292,1.278],6)];
    b.poly('oak',path,-.225,-.127,.005);
    rosette(b,x-k*.094,1.265,-.228,.04,-1);
    b.block('brass',k*.768,.126,-.198,.037,.024,.151,.004);
  }
}
export default [frame,light,(b,s)=>liner(b,s,'oak','dark'),bench,canopy,shades,supports,inside];
