// 八类墙材共用同一墙线。外皮、夹层、紧固件和透空位都在真实深度上，+Z 朝街。
import {Build,S,O,X,Y,Z,TAU,PI,ring,cyl,cos,sin,poly,block,rivetBand,oval,diamond,stud,points,circle,atZ,
  mapRect,lerp,line,tone,rng,min,max,abs,round,ceil,floor,clamp,mul,add,sub,port} from './workshop.mjs';
export const profiles={
  '08':['泥覆编篱','mud','bark','willow','oak','榛木桩交编柳条，泥面侵蚀露出编层，绑扎留在边桩。'],
  '09':['板岩叠墙','slate','foot','rock','slate','两皮偏蓝层岩薄片错缝，顶覆石向外分水，端部逐层可读。'],
  '10':['铸铁厂墙','iron','plate','coal','lead','湿区用窑砖裙，板间有工字肋和角码，室内侧留出检修槽。'],
  '11':['铜框玻璃墙','oxide','copper','glass','brass','厚玻璃分块，铜扣铆固。磨砂带与通透带分开拆，透光性由现场判定。'],
  '12':['窑镇陶墙','fired','enamel','coal','fired','烧结面零星龟裂，烟孔收成三叶，暗铁锚压在灰缝上。'],
  '13':['干垒塔墙','dry','rock','foot','ashlar','两皮内收楔石夹住碎心。小片嵌大石，断头外露，压顶石立砌。'],
  '14':['铸铁隔墙','plate','iron','black','plate','下板和上梁铆固。中部疏密分档的真透空栅，内侧留锁耳。'],
  '15':['玄岩堡墙','basalt','plate','coal','basalt','凸腹玄岩和嵌缝拉片，箭缝外窄里宽。转角用厚重咬合包石。']
};
export const core=.16,extent=.20;
const bandBox=(b,t,x0,x1,y0,y1,z,d,c=1,opts)=>b.box(t,[(x0+x1)/2,(y0+y1)/2,z],[x1-x0,y1-y0,d],c,opts);
function solid(b,t,l,r,a,d,dep=.32,c=1){bandBox(b,t,l,r,a,d,0,dep,c)}
const split=(l,r,count,fn)=>{for(let j=0;j<count;j++)fn(line(l,r,j/count),line(l,r,(j+1)/count),j)};
const panelCount=w=>max(1,round(w/.941));
// 窄侧先做切面，再铺每层暗芯。相邻模块装配时删去两端接触面。
function daub(b,l,r,a,d,k,o){
  const w=r-l,h=d-a,seed=o.seed+137*k;
  const sec=max(1,round(w/.494)),rods=2*sec+1;
  const x0=l+.049,x1=r-.049;
  const peg=j=>line(x0,x1,j/(rods-1));
  const n=max(2,round(h/.089)),ry=.114;
  solid(b,'mud',l,r,a,d,.137,.46);
  for(let j=0;j<rods;j++){
    const x=peg(j),full=j===0||j===rods-1;
    if(o.slim&&j%2&&!full)continue;
    b.beam('bark',[x,a,0],[x,d,0],full?.088:.054,full?.323:.223,full?1.42:1.06,{bevel:.008,end:'end'});
    if(full)for(const p of (o.slim?[.22]:[.12,.78])){
      if(h<.24)continue;
      for(const v of [-.018,.008]){
        const y=a+p*h+v;
        b.loop('twine',[x,y,0],.037,.161,.009,1.19,'y',8,4);
      }
    }
  }
  for(const s of S){
    const exposed=o.peel&&s===1,cut=exposed?.76:k===0?.31:k===1?.19:.33;
    const both=o.breakEnd||exposed;
    const u0=l+.066,u1=r-.066,span=u1-u0;
    for(let j=0;j<n;j++){
      const y=a+(j+.5)*h/n;
      if(!both&&j/n<1-cut-.11&&j/n>.24&&w>.45)continue;
      const ps=points((rods-1)*2,(u,jj)=>[line(x0,x1,u),y+sin(u*7+j)*min(.008,h/(n*25)),s*(ry+.023*cos(PI*(j+jj/2)))]);
      const t=j%3?'willow':'board';
      b.grid(t,ps.length-1,2,(u,v,i)=>add(ps[i],[0,(v-.5)*min(.076,h/n*.875),s*.007*sin(PI*v)]),j%3?[.63,.501,.39]:1.18);
    }
    if(h<.2||span<.08)continue;
    const N=max(4,round(w/.103));
    const upper=points(N,(u,j)=>{
      const cutout=(s<0?1-u:u);
      const v=clamp((cutout-.43)*1.92,0,1);
      const height=exposed?.47-.22*sin(u*PI):1-cut*(v+.14*cos(j*3+seed)+.047);
      return [line(u0,u1,u),a+clamp(height,.18,1)*h];
    });
    const low=points(N,(u,j)=>[line(u0,u1,u),a+h*clamp((exposed?.046:.19)*(.058+.76*max(0,sin(u*7+seed))+.22*cos(j*3)),.001,.21)]);
    poly(b,'mud',[...low,...upper.reverse()],s*.149,.031,1.18+.067*sin(seed),[],'dry');
    // 小片草秸、泥面碎边与逆向盐线；只有露皮的位置用偏亮的旧层。
    const R=rng(seed+(s+1)*17);
    for(let j=0;j<w*5;j++){
      const x=u0+span*(.1+.8*R()),y=a+h*(.23+R()*(exposed?.049:.334));
      const t=min(span*.094,.054);
      poly(b,j%2?'flax':'dry',[[x-t,y],[x+.008,y-.009],[x+t,y+.011],[x-.007,y+.005]],s*.166,.004,j%2?.811:1.04);
    }
    for(const y of [a+.027,d-.027])b.beam('willow',[l,y,s*.141],[r,y,s*.141],.049,.027,[.66,.51,.37],{bevel:.006});
  }
}
// 五边倒角的砌块。depth 从内皮到街面的厚度。面内两级暗边比均匀描边更能读出石层。
function facing(b,t,l,r,a,d,z0,z1,c,seed,rough=.013,grade=0){
  const s=Math.sign(z1-z0),w=r-l,h=d-a;
  const cut=min(w*.126,h*.209,.023),R=rng(8851+seed*1731);
  const q=()=>R()*.64+.53;
  const uv=mapRect(t,w,h,seed),st=(x,y)=>uv((x-l)/w,(d-y)/h);
  const p=[[l,a],[r,a],[r,d],[l,d]];
  const rim=[[l+cut*q(),a+cut*.51],[r-cut*.63,a+cut*.38],[r-cut*.47,d-cut*q()],[l+cut*.59,d-cut*.49]];
  const back=p.map(([x,y])=>[x,y,z0]);
  const mid=p.map(([x,y])=>[x,y,z1-s*(cut+grade*(y-a))]);
  const front=rim.map(([x,y])=>[x,y,z1+s*(R()-.5)*rough-s*grade*(y-a)]);
  const colors=[.73,.85,1.22,.85];
  for(let j=0;j<4;j++){
    const i=(j+1)%4,A=back[j],B=back[i],C=mid[i],D=mid[j],E=front[i],F=front[j];
    const end=mapRect(t,j%2?h:w,abs(z1-z0),seed+j);
    const out=[[0,-1,0],X,Y,[-1,0,0]][j];
    b.face(t,[A,B,C,D],tone(c,colors[j]*.91),[end(0,0),end(1,0),end(1,1),end(0,1)],out);
    b.face(t,[D,C,E,F],tone(c,colors[j]),[D,C,E,F].map(([x,y])=>st(x,y)),[0,0,s]);
  }
  b.face(t,front,c,front.map(([x,y])=>st(x,y)),[0,0,s]);
}
function bond(b,t,l,r,a,d,k,o){
  const w=r-l,h=d-a;
  const [toneId,step,len,gap,dep]=({
    '09':['slate',.114,.437,.005,.17],
    '10':['fired',.175,.361,.009,.171],
    '12':['fired',.207,.361,.009,.172],
    '13':['dry',.285,.457,.005,.181],
    '15':['basalt',.324,.527,.008,.184]
  })[t];
  const rows=max(1,round(h/step)),dry=t==='13',slate=t==='09',dark=t==='15';
  const R=rng(11093+o.seed+k*9173);
  const levels=[a,...Array.from({length:rows-1},(_,j)=>a+(j+1+(R()-.5)*(dry?.27:slate?.35:.1))*h/rows),d];
  solid(b,dry?'foot':dark?'coal':slate?'slate':'rock',l,r,a,d,dry?.152:.239,dry?.69:.54);
  for(let row=0;row<rows;row++){
    const y0=levels[row],y1=levels[row+1],H=y1-y0;
    const low=y0+gap*.5,high=y1-gap*.5;
    for(const s of S){
      const start=dry?.069:.112;
      const rnd=rng(o.seed*137+row*61+k*275+97*s);
      const n=max(1,round(w/len)),edge=(row+k+(s<0?1:0))%2;
      const xs=[l];
      for(let j=0;j<n-1+edge;j++){
        const q=(j+1-.49*edge+(rnd()-.5)*(dry||slate?.37:.136))/n;
        if(q*w>.091&&q*w<w-.091)xs.push(l+q*w);
      }
      xs.push(r);
      for(let j=1;j<xs.length;j++){
        const x0=xs[j-1]+(j===1?0:gap/2),x1=xs[j]-(j===xs.length-1?0:gap/2);
        const C=(dark?1.14:t==='12'?1.025:1.035)+rnd()*(slate?.45:.31);
        const seed=o.seed+row*295+s*71+j;
        const z=s*(dep+(rnd()-.5)*(dry?.026:slate?.023:.012));
        const damage=o.peel&&s>0&&((x0+x1)/2-(l+.521*w))**2/(w*.414)**2+((y1+y0)*.5-1.357)**2/.803<1.03;
        if(damage){
          if(dry||slate){
            for(let q=0;q<3;q++){
              const m=(x1-x0)/3;
              facing(b,q%2?'coal':'foot',x0+q*m,x0+(q+1)*m,low,high,.052,.113,C*.89,seed+q);
            }
          }else if((row+j)%3===0)facing(b,'coal',x0,x1,low,high,.103,.13,C,seed);
          continue;
        }
        const small=dry&&(row+j)%3===0&&H>.22;
        const tex=dry&&rnd()>.77?'ashlar':t==='12'&&rnd()>.82?'enamel':toneId;
        facing(b,tex,x0,x1,low,high-(small?.057:0),start*s,z,C,seed,slate?.008:dark?.025:.009,dry?.073:0);
        if(small)for(let u=0;u<2;u++){
          const mid=line(x0,x1,.451);
          facing(b,'foot',u?mid:x0,u?x1:mid,high-.056,high,.069*s,z*.961,C*1.28,seed+u);
        }
        if(slate&&(row+j)%3===0&&x1-x0>.146){
          b.box('lead',[(x0+x1)/2,low+.036,z+s*.004],[(x1-x0)*.781,.009,.006],.86);
        }
      }
      if((dark||t==='12')&&row===0&&w>.307){
        for(const q of [.263,.731]){
          if(w<.7&&q>.5)continue;
          const x=l+q*w,y=y1-.029;
          rivetBand(b,[x,y,s*(dark?.197:.181)],[min(.173,w*.396),.051,.013],2,'plate',dark?'iron':'brass',s);
        }
      }
    }
  }
}

function millPlate(b,l,r,a,d,k,o){
  const h=d-a,w=r-l;
  if(k===0&&h>.66){
    bond(b,'10',l,r,a,a+.573,k,o);
    solid(b,'iron',l,r,a+.573,a+.642,.347,1.23);
    a+=.642;
  }
  const A=d-a;
  if(A<.087){solid(b,'plate',l,r,a,d,.31,1.31);return}
  solid(b,'coal',l,r,a,d,.221,.83);
  split(l,r,max(1,round(w/.864)),(x0,x1,j)=>{
    const W=x1-x0,x=(x0+x1)/2;
    const peel=o.peel&&k===1&&j===0;
    for(const s of S){
      if(!peel||s<0)bandBox(b,'iron',x0+.004,x1-.004,a+.009,d-.009,s*.129,.044,1.1+((j+k)%3)*.083);
      else{
        for(let q=0;q<4;q++)b.box('rust',[x-W*.31+q*W*.204,(a+d)/2,.118],[.033,A,.028],1.22);
        poly(b,'iron',[[x0+.008,a+.007],[x1-.006,a+.007],[x1-.006,a+A*.29],[x-W*.13,a+.239],[x-W*.234,a+.463],[x0+.008,d-.009]],.131,.042,1.17);
      }
      if(!o.slim&&W>.482){
        // 纵肋有翼缘和腹板，背侧让开一道直通检修槽。
        const xx=x0+.071;
        b.box('plate',[xx,a+A/2,s*.164],[.029,A,.049],1.32);
        rivetBand(b,[xx,a+A/2,s*.185],[.101,A,.015],max(2,round(A/.269)),'plate','lead',s);
      }
      for(const y of [a+.025,d-.026]){
        const X=x0+(o.slim?.008:.085),L=x1-X;
        rivetBand(b,[X+L/2,y,s*.157],[L-.006,.046,.016],max(2,round(L/.201)),'plate','copper',s);
      }
      if(W>.455&&k===1&&A>.62&&!peel){
        const u=x0+.133,v=x1-.027;
        for(const q of S){
          const y=q>0?d-.052:a+.052;
          poly(b,'plate',[[u,y],[u+min(.149,W*.18),y],[u,y-.169*q]],s*.166,.022,1.32);
          stud(b,u+.043,y-.041*q,s*.178,.014,s,'lead');
        }
        if(s===1){
          const center=x+.041;
          poly(b,'oxide',diamond(center,a+A*.48,W*.169,.217),.159,.019,1.19,[diamond(center,a+A*.48,W*.113,.163)],'lead');
          stud(b,center,a+A*.48,.157,.042,1,'copper');
        }else{
          b.box('black',[v-.102,(a+d)/2,-.154],[.143,A-.135,.012],.91);
          for(const p of [-.169,-.026])b.box('lead',[v+p,(a+d)/2,-.17],[.021,A-.102,.034],.94);
          for(let m=0;m<5;m++)b.box('rust',[v-.1,a+.174+(A-.326)*m/4,-.17],[.143,.019,.014],1.11);
        }
      }
    }
  });
}
function insertGlass(b,l,r,a,d,k,o){
  const w=r-l,h=d-a,sill=k===0,header=k===2;
  const foot=sill?min(.174,h*.37):.043;
  if(h<.175){solid(b,'oxide',l,r,a,d,.332,1.06);return}
  solid(b,'oxide',l,r,a,a+foot,.329,1.171);
  solid(b,'copper',l,r,d-.047,d,.313,1.216);
  if(sill)for(const s of S)rivetBand(b,[(l+r)/2,a+foot*.5,s*.17],[w-.005,.048,.018],max(2,round(w/.244)),'copper','brass',s);
  const low=a+foot,top=d-.047,H=top-low,n=max(1,round(w/.514));
  for(let j=0;j<=n;j++){
    // 拼口两边为各半根压条，不放重复整柱。
    const outer=j===0||j===n,W=outer?.031:.059,x=line(l,r,j/n)+(j===0?W/2:j===n?-W/2:0);
    b.box('oxide',[x,low+H/2,0],[W,H,.291],1.36);
    for(const s of S){
      b.box('copper',[x,low+H/2,s*.151],[W*.754,H,.019],1.33);
      if(!outer)for(const y of [low+.043,top-.043])stud(b,x,y,s*.16,.018,s,'brass',1.42);
    }
  }
  split(l,r,n,(x0,x1,j)=>{
    const x=(x0+x1)/2,W=x1-x0-.06;
    if(W<.04)return;
    const cells=k===1&&!o.slim&&H>.8?[[low,low+H*.697,false],[low+H*.697,top,true]]:[[low,top,k===0||k===2&&j%2===1]];
    for(const [u,v,fog] of cells){
      const hh=v-u,y=(u+v)/2,peel=o.peel&&k===1&&j===0&&u===low;
      const glass=b.pane(fog?'frost':'glass');
      const col=fog?[1.9,1.76,1.53]:[1.15+j%2*.13,1.46,1.83];
      if(!peel)glass.box('glass',[x,y,0],[W-.003,hh-.008,.065],col);
      else{
        const L=x-W/2,R=x+W/2;
        poly(glass,'glass',[[L,u],[R,u],[R,u+.16],[x+.034,u+.088],[x-.022,u+.289],[x-.076,u+.142],[L,u+.346]],0,.064,col);
        poly(glass,'glass',[[L,v],[L,v-.079],[x+.047,v-.138],[x+.086,v-.071],[R,v-.314],[R,v]],0,.064,col);
      }
      for(const s of S){
        for(const p of [u+.011,v-.011])b.box('brass',[x,p,s*.052],[W,.02,.043],1.15);
        for(const d of S)b.box('copper',[x+d*(W*.5-.011),y,s*.083],[.021,hh,.101],1.089);
        if(!peel&&W>.266&&hh>.31){
          const U=x-W*.456,V=x+W*.456,mid=v-hh*.303;
          b.path('oxide',atZ([[U,mid],[U+W*.099,v-hh*.14],[x,v-.038],[V-W*.099,v-hh*.14],[V,mid]],s*.051),.014,1.36,5);
          const lobe=hh>.495?.074:.043;
          poly(b,'brass',diamond(x,v-hh*.217,lobe*.619,lobe),s*.059,.017,1.24,[diamond(x,v-hh*.217,lobe*.291,lobe*.534)]);
          b.beam('oxide',[x,v-hh*.217+lobe,s*.058],[x,v-.024,s*.058],.013,.014,1.31,{bevel:0});
        }
      }
    }
    if(cells.length>1){
      b.box('oxide',[x,cells[0][1],0],[W,.054,.224],1.41);
      for(const s of S)rivetBand(b,[x,cells[0][1],s*.121],[W,.034,.023],2,'copper','brass',s);
    }
  });
}
function firebrick(b,l,r,a,d,k,o){
  const w=r-l,h=d-a;
  if(k!==2||h<.42||w<.441){bond(b,'12',l,r,a,d,k,o);return}
  // 陶烟道压成外宽内窄的三瓣孔。孔周陶肋与灰缝分开，留出透光面积。
  const n=max(1,round(w/.514));
  split(l,r,n,(x0,x1,j)=>{
    const L=x0,R=x1,x=(L+R)/2,y=a+.243;
    const m=min((R-L)*.309,.146);
    const rose=t=>circle(24,q=>{const rad=t*(.842-.183*sin(3*q));return [x+cos(q)*rad,y+sin(q)*rad]},.019);
    poly(b,'fired',[[L,a],[R,a],[R,d],[L,d]],0,.307,1.21,[rose(m)],'coal');
    for(const s of S){
      b.path('enamel',atZ(rose(m+.019),s*.154),.022,1.15,5,true);
      for(const p of [a+.032,d-.028])b.box('fired',[x,p,s*.163],[R-L,.052,.031],1.46);
      stud(b,x,a+.046,s*.178,.019,s,'iron');
    }
  });
}
function grate(b,l,r,a,d,k,o){
  const w=r-l,h=d-a,mid=(a+d)/2;
  if(k!==1||h<.484||o.slim){
    solid(b,'plate',l,r,a,d,.286,1.34);
    split(l,r,max(1,round(w/.91)),(u,v,j)=>{
      const x=(u+v)*.5,W=v-u;
      for(const s of S){
        if(!o.slim)bandBox(b,'iron',u+.026,v-.026,a+.037,d-.037,s*.148,.023,1.19+(j%2)*.12);
        for(const y of [a+.038,d-.038])rivetBand(b,[x,y,s*.164],[W-.005,.063,.023],max(2,round(W/.209)),'plate','lead',s);
        if(h>.294&&!o.slim){
          b.beam('plate',[u+.046,a+.087,s*.161],[u+.046,d-.077,s*.161],.053,.029,1.55);
          poly(b,'plate',diamond(x,mid,min(W*.305,.146),h*.301),.168*s,.018,1.28,[diamond(x,mid,min(W*.182,.082),h*.208)],'copper');
          stud(b,x,mid,.166*s,.028,s,'lead');
        }
      }
    });
    return;
  }
  for(const y of [a+.05,d-.05])b.box('iron',[(r+l)/2,y,0],[w,.1,.327],1.26);
  split(l,r,panelCount(w),(u,v,j)=>{
    const w=v-u,x=(v+u)/2,L=a+.098,H=d-.098;
    for(const s of S){
      b.box('plate',[x+s*(w/2-.021),mid,0],[.042,h-.193,.301],1.35);
      for(const y of [a+.05,d-.05])stud(b,x+s*(w/2-.073),y,.165,.024,1,'brass');
    }
    const skew=o.peel&&j===0;
    const pos=w>.659?[.11,.202,.341,.5,.659,.798,.89]:w>.417?[.191,.5,.809]:[.5];
    for(const [n,t] of pos.entries()){
      const X=u+t*w,q=n===0||n===pos.length-1?.037:.022;
      if(skew&&n%2){
        b.path('iron',[[X,L,0],[X,L+.23,.037],[X+.072,L+.36,.133]],q,1.43,6);
        b.rod('rust',[X,H-.137,0],[X,H,0],q,1.29,6);
        continue;
      }
      b.rod('iron',[X,L,0],[X,H,0],q,1.58,6);
      for(const y of [L+.092,H-.11])cyl(b,'copper',X,y,0,q+.013,.061,1.21,6);
    }
    if(w>.449){
      b.beam('plate',[u+.02,L+.163,.041],[v-.02,L+.163,.041],.063,.048,1.57);
      for(const s of S)b.beam('iron',[x+s*w*.436,H-.297,.045],[x,H-.056,.045],.032,.033,1.41);
      b.box('copper',[v-.06,mid,-.142],[.109,.095,.051],1.24);
      b.loop('lead',[v-.103,mid,-.173],.052,.052,.014,1.11,'z',10,5);
    }
  });
}
function fortress(b,l,r,a,d,k,o){
  const w=r-l,h=d-a;
  if(k!==1||h<1||w<.717){bond(b,'15',l,r,a,d,k,o);return}
  split(l,r,panelCount(w),(u,v,j)=>{
    const x=(u+v)/2,y0=a+.286,y1=d-.217,g=min((v-u)*.249,.219);
    bond(b,'15',u,v,a,y0,k,o);
    bond(b,'15',u,v,y1,d,k,{...o,seed:o.seed+17});
    for(const s of S){
      const out=s>0?v:u,p=x+s*g,n=x+s*.047;
      bond(b,'15',min(out,p),max(out,p),y0,y1,k,{...o,seed:o.seed+19*s});
      b.local(O,[PI/2,0,0],()=>poly(b,'basalt',[[p,-.181],[n,.155],[n,.182],[p,.182]],-(y0+y1)/2,y1-y0,1.19,[],'rock'));
      b.box('plate',[n+s*.026,(y1+y0)/2,.187],[.051,y1-y0,.013],1.39);
      for(const y of [y0+.076,y1-.073])stud(b,n+s*.024,y,.194,.014,1,'iron');
    }
    for(const y of [y0,y1])b.box('ashlar',[x,y,0],[g*2+.04,.031,.376],1.18);
  });
}
export function faceBand(b,t,l,r,a,d,k,o){
  if(r-l<.065||d-a<.065){solid(b,profiles[t][0]==='泥覆编篱'?'mud':profiles[t][1],l,r,a,d);return}
  if(t==='08')daub(b,l,r,a,d,k,o);
  if(t==='09'||t==='13')bond(b,t,l,r,a,d,k,o);
  if(t==='10')millPlate(b,l,r,a,d,k,o);
  if(t==='11')insertGlass(b,l,r,a,d,k,o);
  if(t==='12')firebrick(b,l,r,a,d,k,o);
  if(t==='14')grate(b,l,r,a,d,k,o);
  if(t==='15')fortress(b,l,r,a,d,k,o);
}

export function coping(b,t,l,r,y,options){
  const w=r-l,x=(l+r)/2,[,skin,edge,heart,trim]=profiles[t];
  if(t==='13'){
    solid(b,'foot',l,r,y,y+.042,.36,1.11);
    solid(b,'rock',l,r,y+.041,y+.18,.123,.77);
    split(l,r,max(1,round(w/.147)),(a,d,j)=>{
      const H=.132+(j%3)*.007;
      block(b,j%3?'dry':'ashlar',[(a+d)/2,y+.03+H/2,0],[d-a-.006,H,.379],1.06+(j%4)*.131,.016,.011,j);
    });
  }else if(t==='09'){
    solid(b,'slate',l,r,y,y+.054,.354,1.39);
    // 叠瓦由脊分坡，街侧向 +Z 多挑出一线。
    b.local(O,[0,PI/2,0],()=>{
      const p=[[-.235,y+.065],[-.235,y+.139],[-.023,y+.18],[.203,y+.141],[.203,y+.072],[0,y+.051]];
      poly(b,'slate',p,x,w,1.61,[],'slate');
    });
  }else if(t==='08'){
    b.beam('oak',[l,y+.079,0],[r,y+.079,0],.158,.369,1.17);
    b.box('board',[x,y+.166,0],[w,.028,.394],1.04);
    for(const s of S)b.box('willow',[x,y+.039,s*.181],[w,.021,.026],1.35);
    for(const v of [.136,.864])if(w>.417)b.box('twine',[l+v*w,y+.095,0],[.029,.17,.389],1.13);
  }else if(t==='12'||t==='15'){
    solid(b,skin,l,r,y,y+.061,.355,1.07);
    solid(b,skin,l,r,y+.059,y+.18,.237,1.21);
    split(l,r,max(1,round(w/.303)),(a,d,j)=>{
      block(b,t==='12'?'enamel':'basalt',[(a+d)/2,y+.119,0],[d-a-.003,.12,.399],1.14+(j%4)*.085,.013);
    });
  }else{
    solid(b,skin,l,r,y,y+.056,.344,1.21);
    solid(b,edge,l,r,y+.056,y+.143,.384,1.15);
    solid(b,trim,l,r,y+.143,y+.18,.409,1.27);
    for(const s of S)for(let j=0;j<ceil(w/.243);j++)stud(b,l+(j+.5)*w/ceil(w/.243),y+.096,.192*s,.02,s,t==='11'?'brass':'lead');
  }
}
// B 的共享落柱只造一次。接臂止在 0.20，内侧没有第二根贯通立柱。
export function hub(b,t,a,d,k,mask){
  const [,skin,edge,heart]=profiles[t],h=d-a,y=(a+d)/2;
  if(['09','12','13','15'].includes(t)){
    const n=max(1,round(h/({'09':.114,'12':.214,'13':.261,'15':.317})[t]));
    b.box(heart,[0,y,0],[.362,h,.362],.71);
    for(let j=0;j<n;j++){
      const q=h/n;
      block(b,skin,[0,a+(j+.5)*q,0],[.4,q-.003,.4],1.16+(j%3)*.137,t==='09'?.009:.021,0,j);
    }
  }else{
    b.box(t==='08'?'bark':skin,[0,y,0],[.4,h,.4],1.22);
  }
  for(const [i,dir] of [...'SENW'].entries())if(!mask.includes(dir))b.local(O,[0,i*PI/2,0],()=>{
    if(t==='08'){
      for(const x of [-.13,.126])b.beam('willow',[x,a,.207],[x,d,.207],.045,.018,1.24);
      for(const y of [a+.099,d-.068])for(const z of [-.013,.012])b.box('twine',[0,y+z,.211],[.397,.019,.015],1.36);
    }else if(['10','11','14'].includes(t)){
      rivetBand(b,[0,y,.214],[.138,h-.006,.028],max(2,round(h/.296)),edge,t==='11'?'brass':'lead');
      for(const x of [-.161,.161])b.box('plate',[x,y,.204],[.037,h,.019],1.48);
    }else if(t==='15'){
      for(const y of [a+.118,d-.109])rivetBand(b,[0,y,.211],[.369,.068,.026],3,'iron','lead');
    }else if(t==='12')b.box('enamel',[0,d-.039,.204],[.395,.054,.021],1.18);
  });
}
export function edgeSeal(b,t,x,a,d,side){
  const [,skin,edge]=profiles[t],y=(a+d)/2,h=d-a;
  b.local([x,0,0],[0,side*PI/2,0],()=>{
    // 端靴退入墙线；剖面外轮廓不越过装配口。
    b.box(edge,[0,y,-.03],[.379,h,.034],1.23);
    b.box(skin,[0,y,-.007],[.224,h,.014],1.27);
    if(t==='08')for(const u of [-.085,.085])b.beam('willow',[u,a,-.032],[u,d,-.032],.042,.031,1.57);
    if(['10','11','14'].includes(t)){
      for(const s of S){
        rivetBand(b,[s*.144,y,-.009],[.028,h-.012,.008],max(2,round(h/.28)),skin,t==='11'?'brass':'lead');
      }
    }
  });
}
