import {Kit,TAU,steps,add,mul,polar,at,X,Y,Z,O,NX,NZ,NY,S,rect,circle,chamfer,socket} from './kit.mjs';
import {strap,cleat,boss,fray,bind,pin,tide} from './joinery.mjs';

export const edgeSpec={
  1:{name:'街沿矮栏',material:'oak',levels:[.383,.806],top:.97,foot:.113,zone:[-.125,.125]},
  5:{name:'港区绳栏',material:'rope',levels:[.436,.874],top:1.07,foot:.127,zone:[-.155,.155]},
  8:{name:'临时围挡',material:'oak',levels:[.345,.808],top:1.196,foot:.124,zone:[-.15,.46]}
};
export const run=2.52,rise=1.62;
function rails(k,a,b,dy,far){
  // 榫穿过方柱。最上沿留手掌宽的间距，磨亮只落在握持处。
  const l=b-a;
  for(const [i,h] of edgeSpec[1].levels.entries()){
    const w=i?.089:.066,d=i?.102:.071;
    k.cut('oak',[[a,h-w*.5],[b,h+dy-w*.5],[b,h+dy+w*.5],[a,h+w*.5]],-d*.5,d*.5,i?1.2:.87);
    if(i)k.cut('oak',[[a,h+w*.5],[b,h+dy+w*.5],[b,h+dy+w*.5+.014],[a,h+w*.5+.014]],-.046,.046,1.55);
  }
  for(const x of [a+.136,b-.136]){
    const y=(x-a)/l*dy;
    for(const [i,h] of edgeSpec[1].levels.entries())for(const z of S){
      k.block('iron',x,y+h,z*(i?.054:.038),.047,i?.088:.063,.012,.003,1.36);
      if(!far)k.bolt(x,y+h,z*(i?.061:.044),.014,mul(Z,z));
    }
  }
}
function street(k,kind,far){
  const end=kind==='end'||kind==='gate';
  k.slab('stone',0,0,0,.225,.073,.225,.01,.87);
  k.block('oak',0,.483,0,.149,.836,.149,.009,.91,1);
  strap(k,.148,.148,.148,.064,'iron',!far,.012);
  k.block('oak',0,.891,0,.207,.093,.191,.019,1.51,0);
  k.slab('copper',0,.937,0,.179,.027,.169,.006,1.05,.036);
  if(end){
    k.bar('oak',[-.106,.928,0],[.109,.928,0],.062,.113,.016,1.68);
    k.block('oak',.084,.383,0,.029,.061,.065,.006,1.41,0);
    if(kind==='gate'){
      for(const z of S)cleat(k,0,.671,.301,.079,'iron',z,.061);
      k.rod('copper',[0,.964,0],[0,1.016,0],.062,1.05,8,.037);
    }else strap(k,.699,.148,.148,.048,'iron',true,.012);
  }else if(kind==='inner'||kind==='outer'){
    const z=kind==='inner'?-1:1;
    for(const h of [.383,.806]){
      k.bar('iron',[.078,h,0],[.04,h,z*.079],.052,.025,.004,1.48,Y);
      if(!far)k.bolt(.046,h,z*.071,.016,mul(Z,z));
    }
  }else if(kind==='landing')strap(k,.71,.148,.148,.049,'copper',true,.011);
}
function hemp(k,a,b,dy,far){
  const L=b-a,n=far?11:13;
  for(const [j,y] of edgeSpec[5].levels.entries()){
    const sag=(j?.047:.056)*L**1.52,r=j?.033:.024;
    const path=steps(n+1,i=>{
      const u=i/n;
      return [a+u*L,y+u*dy-4*sag*u*(1-u),j?.01:-.01];
    });
    k.sweep('rope',path,circle(0,0,r,far?7:8),j?1.31:1,Z);
    for(const s of S){
      const u=s<0?.142/L:1-.142/L;
      const c=[a+L*u,y+dy*u-4*sag*u*(1-u),j?.01:-.01];
      if(!far){
        const slope=(dy-4*sag*(1-2*u))/L;
        k.map(([x,h,z])=>add(c,[x,h+slope*x,z]),()=>bind(k,O,X,r+.005,3,.011));
        fray(k,c,-s,r);
      }
    }
  }
}
function bollard(k,kind,far){
  k.rod('oak',O,[0,1.01,0],.109,.84,10,.096);
  k.band('iron',.018,.139,.123,.022,.81,12);
  k.band('iron',.942,.073,.112,.019,1.26,12);
  k.rod('oak',[0,1.015,0],[0,1.055,0],.103,1.38,10,.086);
  const end=kind==='end'||kind==='gate',elbow=kind==='inner'||kind==='outer';
  for(const [i,y] of edgeSpec[5].levels.entries()){
    for(const x of end||elbow?[-1]:S){
      k.rod('iron',[x*.084,y,i?.01:-.01],[x*.117,y,i?.01:-.01],.052,1.34,8);
      if(!far)k.loop('copper',[x*.118,y,i?.01:-.01],.042,.042,.006,1.17,10,X);
    }
    if(elbow||end){
      bind(k,[0,y,0],Y,.111,end?3:2,.021);
      if(end){
        k.sweep('rope',[[.017,y+.01,.112],[.07,y-.032,.091],[.084,y-.107,.085],[.059,y-.159,.101]],circle(0,0,.021,6),1.23,X);
        if(!far)fray(k,[.055,y-.154,.102],-1,.019);
      }
    }
  }
  if(kind==='gate'){
    k.rod('iron',[0,1.047,0],[0,1.069,0],.073,1.27);
    if(!far)tide(k,0,.663,.095,.064);
  }else if(kind==='landing'||kind==='post')bind(k,[0,.245,0],Y,.113,2,.021);
}
function planks(k,a,b,dy,far){
  const l=b-a,n=Math.max(3,Math.round(l/.217)),w=(l-.266)/n;
  for(const [i,y] of edgeSpec[8].levels.entries()){
    k.cut('oak',[[a,y-.046],[b,y+dy-.046],[b,y+dy+.046],[a,y+.046]],-.033,.033,i?1:.77);
  }
  for(let i=0;i<n;i++){
    const x=a+.133+(i+.5)*w,height=dy*(x-a)/l;
    const h=k.random(.923,1.173),foot=k.random(.093,.194),flip=i%2?1:-1;
    const tint=i%5===1?[.68,.79,.93]:i%5===2?[1.09,1.23,1.41]:k.random(.73,1.34);
    const d=w*.46,lean=k.random(-.018,.018);
    k.cut('oak',[[x-d,height+foot],[x+d,height+foot+.027],[x+d+lean,height+h-.019],[x+lean+d*.6,height+h],[x-d+lean,height+h-.029+.021*flip]],
      .033,.079,tint,2,[],1);
    if(!far)for(const y of [.344,.809])k.bolt(x+.012*flip,height+y,.078,.017,Z,'iron',.64);
    if(!far&&(i+1)%4===0){
      // 刨去两条旧漆。错长板不印门牌或方向标。
      for(const y of [.555,.6])k.cut('stone',[[x-d+.009,height+y],[x+d-.009,height+y+.039],[x+d-.009,height+y+.055],[x-d+.009,height+y+.016]],.079,.081,[1.86,1.48,.91]);
    }
  }
  if(l>1.4){
    k.bar('oak',[a+.153,.24,.114],[b-.153,.898+dy,.114],.092,.071,.01,.71);
    for(const s of S)k.bolt(s<0?a+.21:b-.21,s<0?.271:dy+.86,.148,.024,Z,'iron',1.59);
  }
}
function horse(k,kind,far){
  k.block('oak',0,.514,0,.13,.957,.118,.008,.78,1);
  k.block('oak',0,.05,.147,.19,.1,.578,.008,.86,2);
  k.cut('oak',[[.737,.056],[.868,.056],[.024,.411],[.024,.295]],-.051,.051,1.1,0,[],0);
  k.block('iron',0,.137,.003,.14,.057,.128,.006,1.09);
  for(const s of S)pin(k,s*.062,.744,.076,.024,mul(X,s));
  if(!far)k.bolt(0,.107,.326,.022,Y,'iron',1.35);
  if(kind==='inner'||kind==='outer'){
    k.turn(kind==='inner'?-TAU/4:TAU/4,O,()=>{
      k.block('oak',0,.046,.245,.13,.092,.373,.007,.88,2);
      k.bar('oak',[0,.679,0],[0,.07,.377],.079,.085,.006,.95,X);
    });
  }
  if(kind==='gate'||kind==='end'){
    strap(k,.88,.129,.116,.066,'iron',true,.013);
    k.block('oak',0,.975,0,.194,.081,.156,.011,1.41,0);
    if(kind==='gate')k.block('iron',0,.572,.067,.077,.357,.018,.003,1.48);
  }
}
const span={1:rails,5:hemp,8:planks},post={1:street,5:bollard,8:horse};
export function border(name,id,step,n,opts){
  if(!edgeSpec[id]||step==='C'||(step==='A'&&n>4))throw Error(name);
  const k=new Kit(id*517+n*23+opts.variant*541),{far}=opts;
  const s=edgeSpec[id],runPart=(a,b,dy=0)=>span[id](k,a,b,dy,far),upright=kind=>post[id](k,kind,far);
  const ends=(a,b,h=0)=>[socket('in',[a,0,0],NX,'起端柱心'),socket('out',[b,h,0],X,'末端柱心')];
  const ports=[];let posts=0,length=0,dy=0;
  if(step==='A'&&n<3){
    length=n===1?2:1;
    runPart(-length/2,length/2);ports.push(...ends(-length/2,length/2));
  }else if(step==='A'||n===5){
    posts=1;const end=n!==3;
    upright(n===3?'post':n===4?'end':'gate');
    ports.push(socket('foot',O,NY,'落柱'),socket('in',O,NX));
    if(!end)ports.push(socket('out',O,X));
    else{
      ports.push(socket('limit',[.15,0,0],X,'出入口侧净线'));
      // 木马脚必须向外。反侧端头换用对称接口，不能旋转后把撑脚挪到路内。
      if(id===8)ports.push(socket('reverse',O,X,'反侧进料'),socket('reverseLimit',[-.15,0,0],NX,'反侧净线'));
    }
  }else if(n<=2){
    posts=1;length=2;const dir=n===1?1:-1;
    upright(n===1?'inner':'outer');runPart(-1,0);
    k.turn(-dir*TAU/4,O,()=>runPart(0,1));
    ports.push(socket('in',[-1,0,0],NX),socket('turn',O,NY,'共用单柱'),socket('out',[0,0,dir],mul(Z,dir)));
  }else if(n===3){
    length=run;dy=rise;
    runPart(-run/2,run/2,rise);ports.push(...ends(-run/2,run/2,rise));
  }else{
    length=1;posts=1;
    k.turn(0,[-.5,0,0],()=>upright('landing'));
    runPart(-.5,.5);ports.push(...ends(-.5,.5),socket('landing',[-.5,0,0],NY,'坡顶单柱'));
  }
  return k.finish(name,ports,{posts,length,dy,levels:s.levels,material:s.material,outside:Z});
}
