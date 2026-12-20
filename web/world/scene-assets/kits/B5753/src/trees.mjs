import * as T from '/three.module.js';
import {TAU,range,rand,lerp,clamp} from './pixel.mjs';
import {Pen,add,sub,unit,scale,dot,len,offset,cross,at,radial,up,color,plusY,rail,leaf,pick,clod,group,port} from './builder.mjs';
import {X,Z,O,pi,span,stalk,curved} from './botany.mjs';
import {species,spray,tuft,cone,frond,weep} from './canopy.mjs';
export {species} from './canopy.mjs';
const sizes=[0,.062,.041,.081,.034];
const axes=[null,up,Z,Z,Z];
export const socketDiameter=(id,k)=>sizes[k]*species[id].joint;
const branchName=k=>['','leader','heart','limb','trail'][k];
function pens(id,opt,seed){
  const sp=species[id];
  return {id,sp,w:new Pen(),l:new Pen(),bits:new Pen(),r:rand(seed+opt.variant*2399),seed:seed+opt.variant*2399,far:opt.far};
}
function commit(root,{w,l,bits}){
  for(const [key,pen] of [['timber',w],['crown',l],['scatter',bits]]){
    if(pen.parts.size)pen.attach(group(key,root),key);
  }
  return root;
}
function trunk(ctx,points,rs,options={}){
  const {sp,w,r,far,id}=ctx;
  const {sides=far?5:7,cut=false,base=false,tip=true,phase=0,dark=1,axis}=options;
  const length=rs.length;
  const mat=sp.bark,thick=rs[0]>.093;
  const u=thick?1:clamp(rs[0]*5.8,.065,.74);
  const shade=rs.map((v,i)=>color(sp.tone,(i===0?.74:.937+.182*i/length)*dark));
  return rail(w,points,rs,sp.tone,mat,sides,{base,baseAxis:options.baseAxis,tip:cut?'oak.end':tip,ringTint:shade,axis,
    phase,u,v:thick?1:.68,off:r(0,1)});
}
function fork(ctx,points,rad,tip=.22,opt={}){
  const rs=points.map((_,i)=>rad*lerp(1,tip,i/(points.length-1)));
  return trunk(ctx,points,rs,{sides:ctx.far?4:5,...opt});
}
function fracture(ctx,o,dir,dia,count=5){
  const {w,sp,r}=ctx;
  const x=unit(cross(dir,Math.abs(dir[1])>.881?X:up)),z=unit(cross(dir,x));
  for(let i=0;i<count;i++){
    const angle=(i+r(.03,.77))*TAU/count,axis=add(scale(x,Math.cos(angle)),scale(z,Math.sin(angle))),
      v=unit(cross(dir,axis)),b=offset(o,axis,dia*.72),u=offset(b,v,dia*.181),q=offset(b,v,-dia*.184),
      h=offset(offset(b,dir,dia*r(.42,1.37)),axis,-dia*.278),inner=offset(b,axis,-dia*.315);
    w.tri(u,q,h,sp.tone,sp.bark,[[.41,.02],[.47,.02],[.45,.22]]);
    w.tri(h,q,inner,'#d99e6a');w.tri(inner,u,h,'#ac643f');w.tri(u,inner,q,'#985438');
  }
}
function roots(ctx,origin,rad,n,spread=1,extra=false){
  const {id,sp,w,r}=ctx;
  for(let j=0;j<n;j++){
    const a=j*TAU/n+r(-.295,.292),l=r(1.723,extra?3.138:2.795)*rad*spread;
    const q=span(origin,a,.53*rad,.61*rad),bend=r(-.36,.36),m=span(origin,a+bend,l*.471,.228*rad);
    const tip=span(origin,a+bend*r(.61,1.86),l,.001),s=rad*r(.272,.51);
    const knee=span(origin,a-.23*bend,l*.718,.061*rad);
    trunk(ctx,[q,m,knee,tip],[s,s*.728,s*.365,s*.088],{sides:6,base:extra});
    if(extra||j%3===1){
      const side=j%2?-1:1,dir=a+side*r(.783,1.33);
      const h=span(m,dir,l*.487,-m[1]+.004);
      const b=span(m,dir+.377,l*.239,-m[1]*.406);
      fork(ctx,[m,b,h],s*.41,.127);
      if(extra){
        const t=span(h,a+.366,.113,-.003);
        fork(ctx,[at(b,h,.673),plusY(at(h,t,.5),.015),t],.013,.18);
        fork(ctx,[knee,span(knee,a-side*.79,l*.232,-knee[1]+.003)],s*.224,.137);
      }
    }
  }
}
function stemData(ctx,k,h,rad){
  const {id,r}=ctx;
  const offsetX=k===3?h*(id===6?.273:.244):r(-.22,.16),phase=r(0,pi);
  const p=t=>{
    const x=offsetX*(.63*t+.37*t*t),v=Math.sin(t*pi),natural=.045*v*Math.sin(4*t+phase);
    if(id===1||id===5)return [x+natural,h*t,Math.cos(phase+t*4)*.043*v];
    if(id===2)return [x-.118*Math.sin(4.9*t)*t,h*t,Math.sin(5*t)*.126];
    if(id===3)return [x+.249*Math.sin(5.32*t)*t,h*t,.287*Math.sin(5*t)*t];
    if(id===4)return [x+.32*v-.211*Math.sin(t*4.1),h*t,.171*v];
    if(id===6)return [x+.293*Math.sin(6.14*t)*Math.min(1,2.51*t),h*t,Math.sin(4.31*t)*.167];
    return [x+.479*Math.sin(t*6.12+.16)*Math.min(t*4,1)+.253*t,h*t,.309*Math.sin(t*9.23)];
  };
  const width=t=>{
    const f=id===3||id===4?.68:1;
    const taper=k===4?.704:.96;
    return rad*(.075+Math.max(0,1-taper*t)**f)*(1+.366*Math.max(0,1-t*10));
  };
  return {p,width};
}
function marks(ctx,stem,h,rad,k){
  const {sp,id,r,w,bits,far}=ctx;
  if(id===2){
    // 白皮撕口的卷边给低角度一道细影。
    for(let i=0;i<(far?3:10);i++){
      const t=r(.044,.624),a=r(-pi,pi),b=stem.p(t),s=stem.width(t),c=radial(a+pi/2);
      const u=span(b,a,s*.87,-.017),v=span(b,a,s*1.11,.015),j=span(b,a,s*1.24,.012);
      const l=s*r(.37,.93);
      bits.quad(offset(u,c,-l),offset(u,c,l),offset(v,c,l*.87),offset(v,c,-l*.69),'#ded1b8','birch',
        [[0,.13],[.117,.13],[.117,.157],[0,.157]]);
      bits.quad(offset(v,c,-l*.69),offset(v,c,l*.87),offset(j,c,l*.74),offset(j,c,-l*.4),'#857164');
    }
  }else if(id===3||id===4||id===7){
    // 不闭合的风化环，木纹向背光侧挤紧。没有生物或发光贴片。
    const t=id===7?.137:.211,b=stem.p(t),d=stem.width(t)*.874;
    for(let j=0;j<2;j++){
      const line=range(13,i=>{
        const a=i*.427;
        return add(b,[Math.cos(a)*d*(.49-j*.17),d*(.937-j*.24)*Math.sin(a),d*(1+.278*Math.cos(a*.91))]);
      });
      rail(w,line,d*(j?.053:.093),j?'#927049':'#73513b','oak.bark',4,{u:.09,v:.38});
    }
    if(id===7)for(let n=0;n<4;n++){
      const arc=range(8,i=>{
        const t=.021+i*.059;
        return span(stem.p(t),n*1.571+t*6.04,stem.width(t)*.886,0);
      });
      fork(ctx,arc,rad*.144,.35,{sides:5});
    }
  }
  if(id===7){
    for(let i=0;i<5;i++){
      const d=.205+r(0,.151),b=radial(2.4*i,d,.058);
      clod(w,b,[d*.826,d*r(.41,.84),d*.72],pick(r,['#b0a5a2','#a7a098','#b6b1ac']),r,
        {mat:'rock',n:6,profile:[[-.44,1],[.42,.782],[.94,.419]]});
    }
  }
}
function registration(ctx,root,k,stem,h,rad,limb){
  if(ctx.id===7||k===4)return;
  const {w,id}=ctx;
  const f=(n,o,axis,reach=0)=>{
    const dir=unit(axis),length=n===1?.063:.136+reach,d=socketDiameter(id,n);
    const end=offset(o,dir,length);
    trunk(ctx,[o,end],[d*.71,d*.512],{sides:7});
    port(root,branchName(n),end,dir,{slot:n,diameter:d,tree:id,overlap:.012});
  };
  f(1,stem.p(1),up);
  const inner=id===6?.684:.577,side=id===6?.735:.423;
  f(2,stem.p(inner),unit([-.27,.15,-1]),stem.width(inner));
  f(3,stem.p(side),unit([1,.169,.411]),stem.width(side));
  const {b,a}=limb;
  f(4,b,unit(radial(a,1,-.294)));
}
function evergreen(ctx,k,stem,h,rad){
  const {r,id,far,sp,w,l}=ctx,dead=k===4,young=k===2,larix=id===5;
  const count=dead?6:young?6:larix?8:9;
  let main;
  for(let j=0;j<count;j++){
    const t=j/(count-1),height=(young?.166:larix?.227:.135)+t*(larix?.675:.795),o=stem.p(height);
    const n=dead?4:young?5:larix?5:7,rotation=j*2.399+rand(ctx.seed+173*j)(-.12,.12);
    for(let i=0;i<n;i++){
      const r=rand(ctx.seed+17911*j+4053*i);
      const a=rotation+i*TAU/n+r(-.136,.136);
      if(dead&&(i+2*j)%5===2)continue;
      const lean=k===3?1+.61*Math.sin(a):1;
      const len=(young?.79:dead?(larix?1.014:1.173):larix?1.24:1.353)*r(.78,1.127)*lean*(.139+Math.pow(1-t,dead?.47:.779)*.861);
      const dip=(larix?.059:.177)*(young?.42:1),slope=young?.303:dead?(larix?.043:-.273):larix?.084:.05;
      const m=span(o,a+r(-.113,.135),len*.537,len*(slope*.47-dip*(1-t))),tip=span(o,a,len,len*(slope+r(-.128,.11)+.165*t));
      const path=[o,m,tip],girth=rad*((dead?.311:.253)-.137*t);
      fork(ctx,path,girth,.136,{cut:dead&&i%2===0});
      if(j===1&&i===0)main={b:at(m,tip,.469),a};
      if(!dead){
        frond(ctx,path,len*(larix?.292:.37)+.059,.77+.43*t);
        if(j===count-1&&i<3){
          const c=stem.p(.913);
          spray(l,c,span(stem.p(1),a,.08,.14),.105,color(sp.young,1.17),sp.cut,r);
        }
      }
      // 落叶松的果托和水平短杈也是剪影的一部分，远景缩减端面和球果截面。
      for(let s=0;s<(dead?3:far&&!larix?0:2);s++){
        const b=s===0?m:at(m,tip,.327*s),u=span(b,a+(s%2?-1:1)*1.082,len*(s===2?.168:.246),len*r(-.13,.108));
        fork(ctx,[b,u],girth*.369,.241,{sides:3,tip:!far});
        if(larix){
          const point=plusY(u,.036);
          fork(ctx,[u,point],.008,.652,{sides:far?3:4,tip:!far});
          if((s+j+i)%4===0){
            if(far)clod(w,point,[.01643,.031,.01643],'#c28b4c',r,
              {n:4,profile:[[-1,.47],[.12,1],[1,.49]],mat:'husk',rough:.06});
            else cone(w,point,.031,id,r);
          }
        }
      }
    }
  }
  if(!dead){
    const b=stem.p(.932),end=plusY(stem.p(1),.178);
    fork(ctx,[b,end],.018,.238);
    for(let j=0;j<5;j++){
      spray(l,b,span(end,j*2.4,.096,-.067),.114,color(sp.young,r(.86,1.58)),sp.cut,r);
    }
  }
  return main;
}

// 白桦保留一条高而轻的主梢。枝组沿瘦干错开，小叶团之间的缝隙有实际深度。
function silver(ctx,k,stem,h,rad){
  const {r,far,w,l,sp}=ctx,dead=k===4,young=k===2,n=young?7:dead?9:13;
  const scale=young?.62:1;
  let main;
  for(let i=0;i<n;i++){
    const r=rand(ctx.seed+13243*i);
    const t=i/n,s=.251+t*.706,b=stem.p(s),a=i*2.399+r(-.27,.27);
    const v=scale*r(.774,1.18)*(1-.58*t)*(k===3?1+.57*Math.sin(a):1);
    const high=(i===0?1.91:r(.59,1.31))*(1-t*.469)*scale;
    const path=[b,span(b,a+.196,v*.41,high*.471),span(b,a-.126,v*.78,high*.86),span(b,a,v,high)];
    const thickness=rad*(i===0?.69:.341-.18*t);
    fork(ctx,path,thickness,.137,{cut:dead&&i===1});
    if(i===1)main={b:path[2],a};
    if(!dead){
      tuft(ctx,path[3],scale*r(.236,.36),null,a);
      // 两束下叶参与后续的分枝取样。远景保留位置，避免换档时挪动次级枝梢。
      for(let j=0;j<2;j++){
        const o=span(path[3],a+1.4*j,.158,-.233);
        spray(l,path[3],o,.142,color(sp.lit,1.35),sp.cut,r);
      }
    }
    for(let j=0;j<3;j++){
      const o=path[1+j%2],z=a+(j%2?-1:1)*(j===2?1.714:.964);
      const len=scale*r(.249,.61),u=span(o,z,len*.61,len*.437),tip=span(o,z,len,len*(j===2?-.36:.762));
      fork(ctx,[o,u,tip],thickness*.48,.172,{sides:4,dark:.661});
      if(!dead)tuft(ctx,tip,r(.188,.293)*scale,null,z,.812);
      if(dead||j===2){
        const end=span(tip,z+.13,.069,-.146);
        fork(ctx,[tip,end],.0047,.362,{sides:3});
        if(!dead){
          spray(l,tip,end,.151,sp.lit,sp.cut,r);
          rail(l,[end,plusY(end,-.082)],[.008,.006],'#9f7940','husk',4);
        }
      }
    }
  }
  if(!dead)tuft(ctx,stem.p(1),.346*scale);
  return main;
}
// 老橡、伞冠松、扭干山榆共用带肘主杈。高度、折向、二级分枝和梢簇各自独立。
function spread(ctx,k,stem,h,rad){
  const {r,id,far,l,sp}=ctx,pine=id===6,elm=id===7,oak=id===3,young=k===2,dead=k===4;
  const scale=young?.576:1,mainCount=young?4:dead?6:pine?8:elm?7:8;
  let main;
  for(let j=0;j<mainCount;j++){
    const r=rand(ctx.seed+11251*j);
    const a=j*2.399+r(-.218,.218),s=j/mainCount;
    const height=pine?.566+s*.287:elm?.283+s*.515:.241+s*.464;
    const origin=stem.p(height),side=Math.sin(a);
    const l0=pine?1.98:elm?1.576:1.916;
    const reach=scale*l0*r(.79,1.15)*(1-s*(pine?.47:.369))*(k===3?1+.615*side:pine?1+.127*side:1);
    const rise=pine?h*(.866-height)+r(-.166,.188):scale*(oak?1.58:1.38)*r(.781,1.16)*(1-.35*s);
    const angle=a+(j%2?-.343:.343),thick=rad*(pine?.558:.574)*(1-.47*s);
    const knee=span(origin,angle,reach*.31,rise*(pine?.24:.356));
    const bend=span(origin,a+r(-.108,.108),reach*.63,rise*(pine?.731:.573));
    const elbow=span(origin,a-.122,reach*.856,rise*(pine?.818:.693));
    const top=span(origin,a,reach,rise),path=[origin,knee,bend,elbow,top];
    fork(ctx,path,thick,.21,{sides:far?5:7,cut:dead&&j%3===0});
    if(j===1)main={b:elbow,a};
    if(!dead){
      const size=(pine?.604:oak?.687:.462)*scale;
      tuft(ctx,top,size*r(.921,1.137),null,a,pine?.864:1.04);
      if(oak||pine)tuft(ctx,plusY(bend,.133),size*r(.74,1.1),color(sp.canopy,1.31),a,.93);
    }else if(j%3===0)fracture(ctx,top,unit(sub(top,elbow)),thick*.217,3);
    const count=young?3:elm?6:pine?4:5;
    for(let i=0;i<count;i++){
      const r=rand(ctx.seed+13517*i+12479*j);
      const b=path[1+i%3],d=a+(i%2?-1:1)*r(.622,1.423);
      const dist=scale*(pine?.581:oak?.73:.527)*r(.661,1.219);
      const upY=pine?r(.168,.407):r(.273,.788)*scale;
      const q=span(b,d+.213,dist*.62,upY*.283),tip=span(b,d,dist,upY);
      const e=thick*(i%2===0?.395:.268);
      fork(ctx,[b,q,tip],e,.181,{sides:far?4:5});
      if(!dead&&(!far||i<3||elm)){
        const s=scale*(elm?.312:pine?.412:.497)*r(.718,1.18);
        tuft(ctx,tip,s,null,d,pine?.729:1);
        if(pine&&j%3===1&&i===1)cone(ctx.bits,plusY(q,-.041),.081,id,r);
      }
      if(dead||elm||!far&&i%2===1){
        for(const t of [1,-1]){
          const b0=t>0?q:tip,z=d+t*1.31,l=dist*.49,m=span(b0,z,l*.63,l*.37);
          const u=span(b0,z+.289,l,l*(t>0?.88:1.08));
          fork(ctx,[b0,m,u],e*.349,.16,{sides:4});
          if(elm&&!dead)spray(ctx.l,m,span(u,z,.123,.065),.154,color(sp.lit,r(.77,1.36)),sp.cut,r);
          if(dead&&i===0&&t===1)fracture(ctx,u,unit(sub(u,m)),e*.059,3);
        }
      }
    }
  }
  if(!dead){
    const top=stem.p(1);
    tuft(ctx,top,(pine?.684:elm?.568:.793)*scale,null,.43,pine?.785:1.08);
    for(let j=0;j<4;j++){
      const t=j*2.4,b=stem.p(.857),end=span(b,t,scale*.739,scale*r(.25,.513));
      fork(ctx,[b,span(b,t-.39,.248*scale,.204*scale),end],.037*scale,.13);
      tuft(ctx,end,(elm?.34:.511)*scale,null,t);
    }
  }
  return main;
}
function willow(ctx,k,stem,h,rad){
  const {r,far,l,sp}=ctx,dead=k===4,young=k===2,size=young?.61:1,n=young?4:dead?5:7;
  let main;
  for(let j=0;j<n;j++){
    const r=rand(ctx.seed+13553*j);
    const t=j/n,a=j*TAU/n+.276+r(-.178,.1),b=stem.p(.183+.479*t);
    const reach=r(1.163,1.753)*size*(k===3?1+.61*Math.sin(a):1);
    const rise=(1.994-.81*t)*size,girth=rad*(.523-.229*t);
    const q=span(b,a+.241,reach*.286,rise*.566),m=span(b,a-.142,reach*.64,rise),o=span(b,a,reach,rise*.892);
    fork(ctx,[b,q,m,o],girth,.113,{cut:dead&&j%2===0,sides:7});
    if(j===0)main={b:m,a};
    if(!dead){
      tuft(ctx,m,.609*size,null,a);tuft(ctx,o,.399*size,null,a);
    }
    for(let i=0;i<3;i++){
      const b=i===0?m:i===1?o:q,d=a+(i%2?-.942:1.24);
      const z=span(b,d,.361*size,.161*size),end=span(b,d-.186,.645*size,-.147*size);
      fork(ctx,[b,z,end],girth*.413,.19);
      if(dead){
        const tip=span(end,d,.191,-.238);
        fork(ctx,[end,tip,plusY(tip,-r(.077,.368))],.019,.181);
        continue;
      }
      tuft(ctx,z,r(.394,.523)*size,null,d);
      const count=4;
      for(let u=0;u<count;u++){
        const pt=at(z,end,(u+.32)/count),target=pt[2]>.6&&u===1&&i===0?-.034:r(.154,.904)*size;
        // 柳丝远景保留所有垂点，在 weep 中减掉叶片与轴向分段。
        const length=Math.max(.216,pt[1]-target);
        weep(ctx,pt,length,d+u*.364,.072*size,i===2);
      }
    }
    if(!dead)for(let k=0;k<3;k++){
      const s=at(m,o,(k+1)/3);
      weep(ctx,s,s[1]-r(.138,.825)*size,a,.116*size);
    }
  }
  if(!dead){
    const o=stem.p(1);tuft(ctx,o,.74*size,null,0,1.36);
    for(let i=0;i<4;i++){
      const a=i*1.571,b=span(o,a,size*.74,-.21);
      fork(ctx,[o,b],.057*size,.153);
      tuft(ctx,b,.46*size,null,a);
      weep(ctx,b,size*r(1.201,1.824),a,.085*size);
    }
  }
  return main;
}
function tree(ctx,k){
  const {id,r,sp}=ctx,root=group('tree'),young=k===2,dead=k===4;
  const h=sp.h*[0,1,.568,.895,.724][k]*r(.951,1.044);
  const rad=sp.rad*(young?.536:k===4?1.06:1);
  const stem=stemData(ctx,k,h,rad),n=id===7?22:14;
  const points=range(n+1,i=>stem.p(i/n)),widths=range(n+1,i=>stem.width(i/n));
  trunk(ctx,points,widths,{sides:ctx.far?7:id===3?12:10,base:true,cut:dead,baseAxis:up});
  roots(ctx,O,rad,young?4:7,id===2?1.278:1);
  marks(ctx,stem,h,rad,k);
  let main;
  if(id===1||id===5)main=evergreen(ctx,k,stem,h,rad);
  if(id===2)main=silver(ctx,k,stem,h,rad);
  if(id===4)main=willow(ctx,k,stem,h,rad);
  if(id===3||id===6||id===7)main=spread(ctx,k,stem,h,rad);
  if(dead)fracture(ctx,points[n],unit(sub(points[n],points[n-1])),widths[n],8);
  else registration(ctx,root,k,stem,h,rad,main);
  port(root,'base',O,up,{radius:rad*1.49});
  root.userData={species:id,state:k,nominalHeight:h,coreRadius:rad*1.49};
  if(!dead){
    for(const {pos,rgb} of ctx.l.parts.values())for(let j=1;j<pos.length;j+=3){
      if(id===1&&pos[j]<.24)pos[j]=.023+.217*Math.exp((pos[j]-.24)/.217);
      const y=clamp(pos[j]/h),v=.465+.594*y;
      // 树冠内部的低枝冷而暗，轮廓明度仍由现场定向光决定。
      rgb[j-1]*=v;rgb[j]*=v+.03;rgb[j+1]*=v+.136;
    }
  }
  return commit(root,ctx);
}

// B 包的根就在切面。局部第一段与接枝轴同向，先埋入 0.012 再出枝。
function branch(ctx,k){
  const {id,sp,r,far,l,w}=ctx,root=group('graft'),d=socketDiameter(id,k),axis=axes[k];
  const R=d*.5,inner=k===2,drop=k===4,needle=id===1||id===5;
  const path=[
    null,
    [[0,.218,0],[.051,.552,.079],[.024,.967,.091]],
    [[0,0,.16],[.101,.166,.417],[.198,.234,.753]],
    [[0,0,.281],[-.171,.082,.721],[-.064,.263,1.256]],
    [[0,0,.129],[.082,-.131,.467],[.142,-.651,.588]]
  ][k];
  const seq=[scale(axis,-.012),O,...path];
  trunk(ctx,seq,[R,R,R*.824,R*.543,R*.168],{sides:7,base:true,dark:inner?.79:1});
  port(root,'plug',O,scale(axis,-1),{diameter:d,slot:k,tree:id,overlap:.012});
  root.userData={species:id,slot:k,diameter:d,axis};
  const n=inner?4:drop?5:7;
  for(let j=0;j<n;j++){
    const t=(j+.071)/n,h=t<.5?at(path[0],path[1],t*2):at(path[1],path[2],t*2-1);
    const a=k===1?2.4*j:(j%2?-1:1)*r(.969,1.55);
    const dist=(.48-.169*t)*(inner?.63:drop?.51:1);
    const m=span(h,a+.143,dist*.582,dist*(drop?-.25:needle?-.05:.21));
    const tip=span(h,a,dist,dist*(drop?-.818:needle?.18:.621));
    fork(ctx,[h,m,tip],R*.467,.16,{sides:5});
    if(needle){
      frond(ctx,[h,m,tip],dist*.471,inner?.674:1.166,true);
      if(id===5&&j%2===0)cone(w,plusY(m,.024),.037,id,r);
    }else{
      const c=inner?color(sp.shadow,1.42):color(j%2?sp.lit:sp.canopy,r(1.14,1.47));
      tuft(ctx,tip,dist*(id===2?.512:.708),c,a);
      const v=span(m,a-1.214,.173,drop?-.174:.149);
      fork(ctx,[m,v],.0081,.39,{sides:4});
      if(id===4)weep(ctx,v,drop?r(.674,1.329):r(.26,.625),a,.067,inner);
      else if(!far)spray(l,m,span(v,a,.09,.041),.143,c,sp.cut,r);
    }
  }
  const end=path[2];
  if(needle){
    spray(l,path[1],offset(end,axis,.11),.17,sp.lit,sp.cut,r);
    if(id===1)fork(ctx,[end,offset(end,axis,.116)],R*.249,.193);
  }else if(id===4&&drop)weep(ctx,end,1.237,0,.083);
  else tuft(ctx,end,k===1?.291:.211,inner?color(sp.shadow,1.638):color(sp.lit,1.636));
  return commit(root,ctx);
}
export function attachBranch(tree,graft,roll=0){
  if(!tree.isGroup||!graft.isGroup||!Number.isFinite(roll))throw Error('需要 A 根、B 根和弧度值');
  const plug=graft.getObjectByName('plug'),slot=plug?.userData.slot;
  const host=slot&&tree.getObjectByName(branchName(slot));
  if(!host||host.userData.tree!==plug.userData.tree||host.userData.diameter!==plug.userData.diameter)
    throw Error('树种、形态或口径不匹配');
  const old=host.children.find(x=>x.userData.slot===slot);
  if(old)host.remove(old);
  graft.position.set(0,0,0);
  const src=new T.Vector3(...graft.userData.axis),dst=new T.Vector3(...host.userData.normal);
  graft.quaternion.setFromUnitVectors(src,dst).multiply(new T.Quaternion().setFromAxisAngle(src,roll));
  host.add(graft);return old??null;
}
function snap(ctx){
  const {w,r,id,sp,bits}=ctx,rad=sp.rad*.367+.037;
  const l=id===3?.441:id===4?.553:r(.473,.648),tilt=id===4?-.184:id===6?.18:r(-.103,.093);
  const path=[[-l,rad,.042],[-.14,rad*.932,tilt],[.21,rad*.705,.054],[l+.012,rad*.497,r(-.167,.246)]];
  trunk(ctx,path,[rad,rad*.826,rad*.613,rad*.491],{base:'oak.end',cut:true,sides:8});
  fracture(ctx,path[0],unit(sub(path[0],path[1])),rad);
  const b=[r(-.19,.01),rad+.042,tilt-.169],c=[r(-.047,.21),.018,tilt-.299];
  fork(ctx,[path[1],b,c],rad*.41,.357,{cut:true});
  const q=[.334,r(.061,.135),r(.163,.277)];
  fork(ctx,[path[2],q,[r(.29,.51),.044,.318]],rad*.36,.236,{cut:true});
  if(id===5||id===1){
    for(let i=0;i<6;i++){
      const o=at(path[1],path[2],i/6),u=span(o,i*2.39,.121,.118);
      fork(ctx,[o,u],.013,.37);
      if(id===5&&i%2===0)cone(w,u,.034,id,r);
    }
  }else if(id===4){
    const tip=span(q,2.32,.24,-q[1]+.012);
    fork(ctx,[q,span(q,1.32,.116,-q[1]+.044),tip],.014,.281);
  }else if(id===3||id===6)fork(ctx,[b,span(b,4.771,.223,.113)],.044,.381,{cut:true});
  for(let j=0;j<7;j++){
    const q=add(path[0],[r(-.086,.041),-rad+.012,r(-.114,.114)]);
    const p=span(q,r(0,TAU),.071,0);
    bits.tri(q,offset(q,Z,.019),p,j%2?'#c7935e':'#935239');
  }
}
function seedlings(ctx){
  const {id,sp,l,r}=ctx;
  for(let i=0;i<3;i++){
    const b=radial(i*2.4+id*.716,i?.25:0),h=(i?(i===1?.343:.27):.55)*r(.812,1.133);
    const path=[b,span(b,1.2,.029,h*.53),span(b,.74,.059,h)];
    fork(ctx,path,h*.039,.247,{sides:5});
    for(let j=0;j<(i?6:10);j++){
      const t=(j+.147)/(i?6:10),o=t<.5?at(b,path[1],t*2):at(path[1],path[2],t*2-1);
      const a=j*2.399+i+id*1.14,d=h*(.365-.214*t)*(id===3?1.28:.96);
      const tip=span(o,a,d,id===4?-.019:.041);
      fork(ctx,[o,tip],.0043,.32,{sides:3});
      if(id===1||id===5||id===6){
        spray(l,o,span(tip,a,.051,.042),.061,color(sp.young,r(.87,1.47)),sp.cut,r);
        spray(l,o,span(tip,a-.81,.057,-.018),.054,sp.lit,sp.cut,r);
      }else{
        for(let k=0;k<3;k++){
          const b=at(o,tip,.63),end=span(b,a+k*.842,.123,k===1?.077:.035);
          leaf(l,b,end,.04,k%2?sp.lit:sp.young,up,.21,'leaf');
        }
        if(id===4&&tip[1]>.214)weep(ctx,tip,.098,a,.032);
      }
    }
  }
}
function duff(ctx){
  const {id,sp,bits,r,far}=ctx,n=id===1||id===5||id===6;
  const spots=[[-.328,0,-.163],[.109,0,-.014],[.351,0,-.183]];
  for(let j=0;j<(far?22:n?73:38);j++){
    const o=add(spots[j%3],[r(-.11,.11),.003+j*.000065,r(-.163,.172)]),a=r(0,TAU);
    const c=pick(r,['#974e30','#835335','#b98241','#bd8e52',sp.shadow,sp.lit]);
    if(n){
      for(let i=0;i<4;i++)leaf(bits,o,span(o,a+i*.409,r(.043,.088),r(-.003,.018)),.004+i*.00032,c,up,.72);
      if(j%22===2)cone(bits,plusY(o,.039),.043,id,r);
    }else{
      const d=r(.072,.14),tip=span(o,a,d,.009);
      leaf(bits,o,tip,id===4?.016:d*.319,c,up,.42,'leaf');
      if(id===3&&j%6===3){
        const q=plusY(o,.026);
        clod(bits,q,[.021,.031,.021],'#914b2f',r,{n:6,mat:'husk'});
        clod(bits,plusY(q,.021),[.025,.013,.025],'#685033',r,{n:6,mat:'husk'});
      }
    }
  }
}
function under(ctx,k){
  const root=group('understory');
  if(k===1)roots(ctx,O,ctx.sp.rad,8,1.51,true);
  if(k===2)snap(ctx);
  if(k===3)seedlings(ctx);
  if(k===4)duff(ctx);
  port(root,k===1?'collar':'base',O,up);
  root.userData={species:ctx.id,attach:k===1?'base':'soil',state:k};
  return commit(root,ctx);
}
export function buildTree(id,letter,k,opt){
  const ctx=pens(id,opt,id*52511+letter.charCodeAt(0)*573+k*477);
  if(letter==='A'){
    const root=tree(ctx,k);
    if(id===7&&opt.grade.some(Boolean)){
      const [gx,gz]=opt.grade;
      root.traverse(m=>{
        if(!m.isMesh)return;
        const geo=m.geometry,v=geo.attributes.position;
        for(let i=0;i<v.count;i++){
          const x=v.getX(i),y=v.getY(i),z=v.getZ(i);
          // 根颈和石块服帖坡面，高枝回到趋光方向。树身向坡下偏转。
          const follow=clamp(1-Math.max(0,y-.19)*.92),bend=.64*Math.sin(1.69*clamp(y/2.1));
          v.setXYZ(i,x-gx*bend,y+(gx*x+gz*z)*follow,z-gz*bend);
        }
        geo.computeVertexNormals();geo.computeBoundingBox();geo.computeBoundingSphere();
      });
      root.getObjectByName('base').userData.normal=unit([-gx,1,-gz]);
      root.userData.grade=opt.grade;
    }
    return root;
  }
  if(letter==='B')return branch(ctx,k);
  return under(ctx,k);
}
