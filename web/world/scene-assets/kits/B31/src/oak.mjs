import {TAU,rand,range} from './pixel.mjs';
import {Pen,anchor,group,add,offset,radial,up,at,clod,tube,fan,leaf,fern,color,pick} from './builder.mjs';

const bark='oak.bark';
// 向外舒展的板根。下边和根尖直接落在支撑面，正南刻意留空。
export function spur(p,a,length,height,width,r,origin=[0,0,0],tint='#f3e6d5'){
  const curve=r(-.24,.24);
  const rows=[[.24,height,width*.64],[.50,height*.61,width],[.71,height*.26,width*.87],
    [.90,height*.095,width*.48],[1,.014,width*.20]];
  const sections=rows.map(([s,h,w],i)=>{
    const k=a+curve*s*s,mid=add(origin,radial(k,s*length)),d=radial(k+Math.PI/2);
    return [[-1,0],[-.74,.57],[-.23,1],[.38,.92],[.84,.39],[1,0]].map(([x,y])=>
      offset(offset(mid,d,w*x),up,y*h));
  });
  for(let i=1;i<sections.length;i++)for(let j=1;j<6;j++){
    const c=[.35,.63,1,1.18,.75,.37].map(k=>color(tint,k));
    const uv=(i,j)=>[j*.036+.043,(i*.163+.53)];
    p.quad(sections[i-1][j-1],sections[i][j-1],sections[i][j],sections[i-1][j],
      [c[j-1],c[j-1],c[j],c[j]],bark,[uv(i-1,j-1),uv(i,j-1),uv(i,j),uv(i-1,j)]);
  }
  for(const s of [sections[0],sections.at(-1)])for(let j=1;j<5;j++)p.tri(s[0],s[j],s[j+1],'#59342c');
  return sections;
}
function trunk(p,r) {
  const n=32,top=[.023,.715,-.022];
  const knots=range(n,i=>r(-.014,.013)+.011*Math.cos(i*1.42));
  const rough=range(n,i=>r(-.016,.019)+.01*Math.sin(i*.54));
  const radius=[.352,.317,.272,.235,.251,.247,.223,.208];
  const ys=[0,.094,.249,.438,.62,.699,.708,.707];
  const rows=ys.map((y,j)=>range(n,i=>{
    const a=i*TAU/n+.027*Math.sin(y*12+i*.64),x=y/.71;
    const g=1+.054*Math.cos(a*3+.25)+.039*Math.cos(a*7+y*3);
    const w=radius[j]*g+knots[i]*(j>=6?.46:1)+.039*(1-x)**3*Math.sin(a*8);
    const edge=y+rough[i]*(j<4?0:j===7?.38:1)+.034*x*Math.cos(a-3.62);
    return add(radial(a,w,edge),[.023*x,0,-.022*x]);
  }));
  const tones=['#856a66','#b8a5a0','#e1cfc5','#f1e5d5','#fff5e7','#fffaf1','#ffedc4','#fff5e3'];
  for(let j=1;j<rows.length;j++){
    for(let i=0;i<n;i++){
      const k=(i+1)%n,b=rows[j-1],t=rows[j];
      const uv=(i,j)=>[i/n+.032*Math.sin(ys[j]*7),ys[j]+.085+(j>=6?.02*j:0)];
      p.quad(b[i],b[k],t[k],t[i],[tones[j-1],tones[j-1],tones[j],tones[j]],j===7?'chalk':bark,
         [uv(i,j-1),uv(i+1,j-1),uv(i+1,j),uv(i,j)]);
    }
  }
  const uv=i=>[.5+Math.sin(i*TAU/n)*.461,.5-Math.cos(i*TAU/n)*.461];
  for(let i=0;i<n;i++){
    const k=(i+1)%n,t=rows.at(-1);
    p.tri(top,t[i],t[k],'#ffffff','oak.end',[[.5,.5],uv(i),uv(k)]);
    p.tri([0,0,0],rows[0][k],rows[0][i],'#402b2a');
    if([16,17,18,19,20,22,24,6,7].includes(i)){
      const a=rows[5][i],b=rows[5][k],c=rows[7][i];
      const h=[17,20].includes(i)?.104:r(.013,.066),s=i===17?.78:.28;
      const spike=add(at(a,b,s),[-h*.26,h,-h*.15]);
      const split=add(at(a,b,.05),[-h*.11,h*(i===20?.55:.81),0]);
      p.quad(a,b,spike,split,'#dcb893',bark,[[.1,0],[.126,0],[.126,h],[.1,h]]);
      p.tri(b,c,spike,'#db985c');p.tri(c,a,split,'#9d5f41');p.tri(c,split,spike,'#e3ab6a');
    }
  }
  // 断裂线沿树皮沟延伸下去。
  for(const i of [0,9,15,23,29]){
    const q=rows[6][i],b=rows[6][(i+1)%n],c=at(q,top,r(.26,.47));
    p.tri(offset(q,up,.003),offset(at(q,b,.29),up,.003),offset(c,up,.003),'#4b2a29');
    p.tri(q,at(q,b,.29),rows[3][i],'#301e22');
  }
}
function lichen(p,origin,sz,r){
  const palette=['#708342','#899448','#566b3b','#b5ac59','#57754b'];
  for(let i=0;i<6;i++){
    const m=add(origin,radial(r(0,TAU),r(.05,.73)*sz,r(-.19,.15)*sz));
    const size=sz*r(.32,.65);
    clod(p,m,[size,.65*size,.89*size],pick(r,palette),r,{n:5,profile:[[-1,.56],[.27,1],[1,.44]]});
  }
  for(let i=0;i<4;i++){
    const b=add(origin,radial(r(0,TAU),sz*.6));
    leaf(p,b,add(b,radial(r(0,TAU),sz*.6,r(.45,1.31)*sz)),sz*.205,pick(r,palette));
  }
}
function scar(p,a,y,size) {
  const point=(d,h)=>[...radial(a,d,h),size];
  tube(p,[point(.169,y-.035),point(.237,y),[...radial(a,.258,y+.007),size*.82]],
    '#dbc4a4',{n:9,mat:bark,u:.21,base:false,tip:'oak.end'});
}
export function stump() {
  const root=group('FOR_01_1'),p=new Pen(),r=rand(8164);
  trunk(p,r);
  for(const [i,a] of [.68,1.30,2.15,2.92,3.79,4.69,5.51].entries()){
    const s=spur(p,a,r(.445,.486),r(.32,.52),r(.079,.109),r);
    if(i%3!==1)lichen(p,s[2][2],.048,r);
    const fork=add(s[2][3],radial(a+.97,.057,-.026));
    tube(p,[[...s[2][3],.026],[...fork,.022],[...radial(a+.24,.392,.026),.017],
      [...radial(a+.32,.434,.013),.011],[...radial(a+.295,.463,.006),.005]],
      '#ddc4ad',{mat:bark,n:5,u:.08,off:.65,base:false});
  }
  // 朝北的长断枝，短杈和树节在另外两侧。
  const limb=[[-.095,.352,-.048,.148],[-.204,.523,-.115,.117],[-.273,.704,-.165,.088],
      [-.326,.801,-.204,.075],[-.32,.929,-.25,.066]];
  const cork=tube(p,limb,'#f2e4d9',{mat:bark,u:.364,n:12,base:false,tip:'oak.end'});
  for(const [i,h] of [[0,.051],[2,.026],[5,.081],[6,.096],[8,.048]]){
    const v=cork.at(-1).verts,a=v[i],b=v[i+1],c=at(a,limb.at(-1),.34),d=offset(a,up,h);
    p.tri(a,b,d,'#8b593b');p.tri(b,c,d,'#daa264');p.tri(c,a,d,'#b27443');
  }
  tube(p,[[-.282,.732,-.18,.046],[-.397,.817,-.127,.036],[-.445,.911,-.095,.021]],
    '#e6c9aa',{mat:bark,n:7,u:.218,base:false,tip:'oak.end'});
  tube(p,[[.033,.237,-.17,.105],[.115,.399,-.27,.079],[.199,.46,-.349,.062]],
    '#e0c3af',{mat:bark,u:.28,n:9,base:false,tip:'oak.end'});
  scar(p,-1.04,.443,.068);scar(p,2.12,.52,.064);
  for(const [a,y,sz] of [[.64,.55,.155],[1.05,.422,.123],[.37,.383,.08],[.79,.295,.092],
      [3.14,.401,.115],[3.46,.339,.071],[-1.69,.256,.102],[-1.34,.215,.063]]){
    fan(p,radial(a,.224,y),a,sz,r);
  }
  for(const [a,y,d,sz] of [[.71,.626,.247,.039],[-.55,.68,.24,.039],[2.02,.242,.27,.056],
    [3.6,.526,.24,.039],[-1.35,.382,.24,.055],[-.06,.138,.311,.046]]){
    lichen(p,radial(a,d,y),sz,r);
  }
  for(const a of [-1.95,-1.25,1.25,2.4,3.3]){
    const pos=radial(a,.32,.013);
    fern(p,pos,r(.092,.149),a+r(-.46,.46),r,pick(r,['#95ae55','#b2ae5b','#658347']),5);
  }
  p.attach(root,'oak');
  anchor(root,'front',[0,0,.5],[0,0,1]);anchor(root,'stand',[0,0,1],[0,0,1]);
  root.userData={key:'stump',footprint:[1,1],kind:'landmark',blocks:true,base:0,forward:'+Z'};
  return root;
}
