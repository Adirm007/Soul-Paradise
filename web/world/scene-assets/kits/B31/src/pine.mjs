import {Paint,rand,range,TAU,clamp,tint,ramp} from './pixel.mjs';
import {paintWith} from './pigments.mjs';
import {Pen,group,anchor,add,scale,offset,radial,up,tube,clod,leaf,pick,color,fern,fan} from './builder.mjs';
import {spur} from './oak.mjs';

// 松针的锯齿沿着枝骨画在每束针叶上。无镜头朝向运算，俯看和侧看均有起伏。
function needles(){
  const p=new Paint(48,48,null,false),r=rand(230),c=ramp('162832 1b343b 214344 2b524c 3d6657 537964 70906a 99a665');
  const axis=y=>23+1.75*Math.sin(y*.135);
  for(let y=1;y<45;y++){
    const w=(1+Math.sin(y*.071)*5.2)*(1-y/75);
    p.oval(axis(y),y,w,1.9,c[1]);
  }
  for(let i=0;i<13;i++)for(const s of [-1,1]){
    const y=1.1+2.69*i+r(-1.35,1.35),x=axis(y);
    const a=(.63+Math.sin((y+2)*.085)*.43)*(1-.51*i/13);
    const length=r(15,22)*a;
    const rise=r(8,13);
    const j=i%3===1?1:0;
    for(let k=0;k<length;k+=.5){
      const t=k/length,px=x+s*k,py=y+rise*(t*.6+t*t*.4);
      const w=(.74+.51*Math.sin(t*Math.PI))*(1-t)*3.75;
      p.oval(px,py,w*.79,w,c[1+j+Math.floor(t*2)]);
      if(k%1===0){
        const b=r(1.6,4);
        p.dash(px,py-.73,px+s*b,py+r(.64,3.98),c[clamp(2+j+Math.floor(t*3)+Math.floor(r(-1,2)),1,7)]);
        if(i%4===0)p.dash(px,py+1,px+s*2,py+4,c[t>.72?6:4]);
      }
    }
  }
  for(let i=0;i<21;i++){
    const y=r(7,43),x=axis(y),u=r(-3.16,3.16);
    p.dash(x,y,x+u,y+r(2,6),c[i%2===0?3:5]);
  }
  p.dash(22,41,23,47,c[6]);
  return p;
}
paintWith('pine.spray',needles,{clamp:true,cutoff:.42,roughness:.91});

function spray(p,origin,a,length,width,rise,drop,turn,shade){
  const rows=[0,.36,.72,1].map(t=>{
    const f=radial(a+turn*t),across=radial(a+turn*t+Math.PI/2);
    const spine=offset(offset(origin,f,length*t),up,rise*t+.16*length*Math.sin(t*Math.PI)-drop*t*t);
    return [-1,0,1].map(i=>{
      const tip=offset(spine,across,i*width*(1-.14*t));
      return offset(tip,up,-Math.abs(i)*width*(.41+.47*t)+i*width*.13*Math.cos(a));
    });
  });
  for(let i=1;i<rows.length;i++)for(let j=0;j<2;j++){
    const lo=rows[i-1],hi=rows[i],u=j*.5,v=(i-1)/3,w=i/3;
    const tone=(k,m)=>color(shade,(.69+.18*k)*(m===1?1:.87));
    p.quad(lo[j],lo[j+1],hi[j+1],hi[j],[tone(i-1,j),tone(i-1,j+1),tone(i,j+1),tone(i,j)],
      'pine.spray',[[u,v],[u+.5,v],[u+.5,w],[u,w]]);
  }
}
function branch(p,r,o,a,s,lift,shade,large) {
  const mid=add(o,radial(a,s*.42,.055*s+lift*.4));
  const end=add(o,radial(a,s*.81,lift*.73-.064*s));
  if(large)tube(p,[[...o,s*.038],[...mid,s*.022],[...end,.006]],'#75463a',
    {n:4,base:false,tip:false,mat:'oak.bark',u:.123});
  spray(p,o,a,s,s*.34,lift,.16*s,r(-.12,.12),shade);
  if(large){
    for(const side of [-1,1]){
      const base=add(o,radial(a,s*r(.21,.41),lift*.32+.05*s));
      spray(p,base,a+side*r(.44,.76),s*r(.5,.72),s*.198,lift*.4,-.04*s,
        side*r(.08,.25),color(shade,r(.87,1.14)));
      const tip=add(o,radial(a,s*.12,.023*s+lift*.17));
      spray(p,tip,a+side*.97,s*.52,s*.217,lift*.46,.22*s,r(-.16,.16),color(shade,.67));
    }
  }
}
export function pine(n,{variant=0}={}){
  const g=group('FOR_03_'+n),wood=new Pen(),sprays=new Pen(),r=rand(832+n*336+variant*458);
  const [height,width,tiers,lean]=[[3.47,.856,8,.054],[2.64,.807,6,-.164],[1.75,.747,5,.153],[2.01,.483,0,-.105]][n-1];
  const bare=n===4,b=bare?.184:.12*height**.38;
  const center=t=>[lean*t*t+.051*Math.sin(t*6.4)*t,t*height,.093*t*Math.sin(t*4.83)];
  const levels=[0,.058,.2,.4,.61,.78,.898,bare?1:.952];
  const trunk=levels.map((t,i)=>[...(i===1?[0,t*height,0]:center(t)),b*[1.46,1.13,.88,.70,.54,.39,.24,.09][i]+(bare?.044*t:0)]);
  const stem=tube(wood,trunk,'#b5a099',{n:11,mat:'oak.bark',u:.67,v:1.06,tip:'oak.end',base:true,
    ringTint:['#8c7977','#c8bbae','#cdc5be','#c4b6b4','#baa7a6','#b5978f','#bfaa97','#ccad9d']});
  // 根部收在母格内。冠幅只用于远景遮挡判定。
  for(let i=0;i<(bare?7:5);i++){
    const a=i*TAU/(bare?7:5)+r(-.25,.25);
    const panels=spur(wood,a,r(.363,.472),r(.229,.464),r(.053,.085),r,[0,0,0],'#cdb9a7');
    if(i%2===0)fern(wood,panels[3][2],.103,a+1.22,r,'#8e9b48',4);
  }
  const limbCount=bare?7:n===3?3:5;
  for(let i=0;i<limbCount;i++){
    const t=bare?.26+i*.097:.14+i*.061;
    const a=i*2.397+r(-.211,.211),s=bare?r(.193,.411):r(.16,.33),o=center(t);
    const a1=add(o,radial(a,s*.62,s*.6)),a2=add(o,radial(a+.23,s,s*.87));
    const tip=add(a2,radial(a+.44,s*.26,s*.49));
    tube(wood,[[...o,s*.246],[...a1,s*.146],[...a2,s*.098],[...tip,s*.053]],
      '#ccbba7',{mat:'oak.bark',n:6,u:.17,tip:'oak.end',base:false});
    if(i%2===0)tube(wood,[[...a1,.021],[...add(a1,radial(a-.56,s*.37,s*.48)),.012]],'#78543c',{n:5,base:false,tip:'oak.end'});
  }
  if(bare){
    const ends=stem.at(-1).verts;
    for(const j of [1,5,7]){
      const x=ends[j],y=ends[j+1],tip=add(x,[-.024,r(.046,.153),.022]);
      wood.tri(x,y,tip,'#755340');wood.tri(y,center(1),tip,'#b97a4e');wood.tri(center(1),x,tip,'#87533c');
    }
    for(const [a,h,s] of [[.47,.83,.097],[.18,.737,.055],[3.35,.49,.076]]){
      fan(wood,add(center(h/height),radial(a,.125)),a,s,r);
    }
  }else{
    const shades=['#c4d7ea','#bdced8','#d5dede','#e4e9d5','#f8f7cd','#c9e6d6'];
    for(let i=0;i<tiers;i++){
      const k=i/tiers,t=n===3?.385+.55*k:.355+.623*k;
      const amount=(i===0?5:i<tiers-2?7:5);
      const turn=1.927*i+r(-.21,.22);
      const size=width*(1-.76*k**1.43)*(i===0?.84:1);
      for(let j=0;j<amount;j++){
        if(i<tiers-2&&r()<.102)continue;
        const a=turn+TAU*j/amount+r(-.2,.174),base=center(t+r(-.029,.029));
        const f=n===3?(.96+.29*Math.sin(a)):(.96+.12*Math.cos(2*a));
        const s=size*r(.83,1.15)*f;
        branch(sprays,r,base,a,s,(k*.5-.19)*s,color(pick(r,shades),.89+k*.91),i<tiers-1);
        if(i>0&&i<tiers-2&&j===2) {
          const foot=add(base,radial(a,s*.73,s*(k*.32-.31)));
          for(let q=0;q<2;q++){
            const point=add(foot,[q*.045,-.03*q,.041*q]);
            tube(wood,[[...add(point,[0,.117,0]),.006],[...point,.004]],'#655035',{n:3,cap:false});
            clod(wood,point,[.028,.061,.028],q?'#965736':'#b67541',r,{n:5,profile:[[-1,.37],[-.19,1],[.41,.85],[1,.36]]});
          }
        }
      }
    }
    for(let i=0;i<7;i++)spray(sprays,center(.866),i*2.39,width*r(.11,.24),.136,
      height*r(.10,.166),.024,r(-.25,.22),color('#faf7d4',1.6));
    for(let i=0;i<4;i++)spray(sprays,center(.918),i*1.42,.046,.078,height*r(.098,.148),.022,.1,color('#c7dfb2',1.77));
  }
  wood.attach(g,'trunk');
  if(!bare)sprays.attach(group('crown',g),'boughs');
  anchor(g,'ground',[0,0,0]);anchor(g,'apex',center(1));
  g.userData={kind:'backdrop',footprint:[1,1],height,variant,blocks:false,fade:true};
  return g;
}
