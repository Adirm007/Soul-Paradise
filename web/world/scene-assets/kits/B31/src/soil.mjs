import {paintWith} from './pigments.mjs';
import {Paint,rand,field,lerp,clamp,ramp,tint,mix,rgb,grain,mod,TAU} from './pixel.mjs';

// 林下横断面共用两张母材，竖向由上部的针叶层过渡到黑土和薄矿脉。
function strata(bog) {
  const r=rand(bog?226:802),p=new Paint(96,48);
  const c=ramp(bog?'211f30 302736 49343d 594443 734f48 956044 65793a 9dab4d':
                    '281f29 392930 513637 6a4639 845942 9d6944 776139 b28b52');
  p.fill((x,y)=>{
    const d=48-y+2.5*Math.sin(x*TAU/48)+1.4*Math.sin(x*TAU/24+.84);
    const jag=field(x/8,y/3,17,12,16);
    const organic=field(x/(bog?3:12),y/(bog?7:5),15,bog?32:8,bog?7:10);
    const t=d+1.2*jag;
    const k=t<5?(bog?6:4):t<12?3:t<15?1:t<23?3:t<28?2:t<32?3:t<44?1:2;
    const shade=clamp(Math.round(k+(organic-.51)*2.75+(jag-.55)*1.61),0,t<5?7:5);
    return c[shade];
  });
  p.flecks(r,145,3.6,1.27,[c[0],c[2],c[5]]);
  for(let i=0;i<(bog?160:93);i++){
    let x=r(0,96), y=r(3,48),v=bog?r(-1.2,.91):r(-2,2);
    const n=r(1.8,bog?9:5);
    for(let k=0;k<n;k++){
      p.px(x,y-r(0,.6),c[0],.79);
      if(k<.73*n)p.px(x-.85,y,bog?c[4]:c[5],.56);
      x+=v+r(-.35,.35);v*=.93;y-=r(.46,1);
    }
  }
  return p;
}
paintWith('fir.bank',()=>strata(false));
paintWith('bog.bank',()=>strata(true));

const fir=ramp('352831 433136 513a34 624639 71503b 866342 98714a b48b53 c9a56a');
const moss=ramp('2e3932 434935 515b38 63703b 768040 899045 a3a557 c4b96a');
const peat=ramp('23232d 302732 413137 523b38 61433b 72503e 896147 a47a52 b89261');
const water=ramp('202534 263040 30434c 42575e 546c6a 85976f acaf80');
const colors=(c,i)=>c[clamp(Math.floor(i),0,c.length-1)];
const s=48,last=s-1,half=last/2;
const roadIDs=['needleway','leaves','ruts','crossing','path','verge','ascent','landing','fork'];
export const road=id=>roadIDs.includes(id);
export const directions=['N','E','S','W'];
export function exits(id,arms) {
  if(id==='fork')return arms??'NES';
  if(id==='crossing')return 'NESW';
  return road(id)?'NS':'';
}
function distanceToLane(x,z,arms) {
  if(!arms)return 100;
  let d=Math.hypot(x,z);
  if((arms.includes('N')&&z<0)||(arms.includes('S')&&z>=0))d=Math.min(d,Math.abs(x));
  if((arms.includes('W')&&x<0)||(arms.includes('E')&&x>=0))d=Math.min(d,Math.abs(z));
  return d;
}

function needleLitter(p,r,amount,bog,id) {
  const litter=bog?ramp('453139 6f563b 9f7945 847145 525736 9c9d57'):
    ramp('533938 704530 926038 b1773c a68646 8a803e c29252');
  const way=road(id);
  for(let i=0;i<amount;i++){
    const x=r(0,s),y=r(0,s),atEdge=Math.abs(x-half)>13;
    if(way&&!atEdge&&r()>.28)continue;
    const len=r(1,4.4),a=r(0,TAU);
    const dx=len*Math.sin(a),dy=len*Math.cos(a),ink=colors(litter,r(0,litter.length));
    p.dash(x,y-1,x+dx,y+dy-1,'#231f28',.61);
    p.dash(x,y,x+dx,y+dy,ink,r(.64,.9));
    if(i%5===0)p.dash(x,y,x+dy*.71,y-dx*.83,ink,.65);
    if(id==='leaves'||i%9===0){
      p.oval(x,y,1.75,1.18,ink,.81);
      p.px(x+.52,y+.81,tint(ink,1.38),.83);
    }
  }
}
function tendrils(p,r,paths){
  for(const q of paths){
    let [x,y,d,a]=q;
    for(let j=0;j<d;j++){
      const t=j/d,w=2.1*(1-t)+.42,x1=x+r(-.2,.2);
      p.oval(x1,y,w+1.6,w+.84,'#2d222b',.8);
      p.oval(x1,y+.54,w+.26,w*.89,'#875638');
      p.px(x1+.04,y+1.27,'#bc8e53',.88);
      if(!(j%7)){
        p.dash(x,y,x+Math.sin(a+.88)*6,y+Math.cos(a+.88)*6,'#3b2828',.87);
        p.dash(x,y+1,x+Math.sin(a+.88)*5,y+Math.cos(a+.88)*5,'#9c673c',.95);
      }
      a+=.081*Math.sin(j*.31)+r(-.185,.185);
      x+=Math.sin(a);y+=Math.cos(a);
    }
  }
}
function trackPaint(x,z,d,variation,kind,wet,bog,noise) {
  const soil=bog?peat:fir;
  const t=field(x/3,z/4,variation+411);
  let n=5.6+1.1*noise+1.35*(t-.52);
  n-=Math.max(0,d-8)*.15;
  if(kind==='needleway'||kind==='leaves')n-=.52;
  if(kind==='verge')n-=.34;
  if(kind==='fork'||kind==='path')n+=.49*clamp(1-d/12);
  if(kind==='ascent')n-=.35*(1+z/half);
  if(kind==='landing')n+=.25*(1-z/half);
  if(bog)n-=.95+wet;
  if(kind==='ruts'){
    const curve=.86*Math.sin((z+half)/last*TAU)*Math.cos(variation*1.85);
    const dist=Math.abs(Math.abs(x-curve)-8);
    if(dist<1.18)n-=2.9;
    else if(dist<2.39)n+=.84;
  }
  return colors(soil,n);
}

// 由端口类型、离边的距离和距中点的绝对距离取得同一片苔或腐土。
// 接口对翻、90° 转向或换变体后，最外排颜色和粗糙度完全一致。
// 向内延伸的距离由每格自己的斑块场裁切，避免齐边色带。
const firHem=[6,7,8,6,5,3,2,3,4,4,3,5,6,8,8,6,4,3,1,2,3,5,6,6];
const bogHem=[5,7,9,8,6,5,4,3,1,2,3,5,4,5,7,8,5,5,4,4,5,6,8,8];
function rim(bog,id,arms,x,z,h,seed) {
  const i=Math.min(x,last-x)<=Math.min(z,last-z)?(x<half?'W':'E'):(z<half?'N':'S');
  const d=Math.abs((i==='W'||i==='E'?z:x)-half);
  const v=d+h*.95*(field(x/3,z/3,seed+54)-.5)*2;
  const swatch=bog?bogHem:firHem;
  const k=lerp(swatch[clamp(Math.floor(24-v),0,23)]/10,field(x/6,z/7,seed+92),clamp(h*.17));
  const j=lerp(field(v/3.9,.61,73),field(x/3,z/3,seed+61),clamp(h*.34));
  const g=lerp(field(v/1.69,.53,179),field(x/1.5,z/1.4,seed+33),clamp(h*.5));
  const n=(k-.5)*1.75+(j-.5)*1.37+(g-.52)*1.21;
  const way=arms.includes(i)&&d<13.5+n;
  const herb=clamp((.66*k+.27*j+.07*g-(bog?.414:.445))*6.9);
  const pool=bog&&k*.74+j*.26<.381;
  let ink=pool?colors(water,2.94+n):mix(colors(bog?peat:fir,4+n*1.37),colors(moss,2.36+n*1.34),herb);
  let gloss=bog?(pool?77:195):234;
  if(way){
    ink=trackPaint(d,h-half,d,0,id==='ruts'?'ruts':'path',.19,bog,n);
    gloss=bog?121:209;
  }else if(g>.81)ink=colors(bog?peat:fir,6.3+(j-.51)*1.81);
  return [ink,gloss];
}

function makeTop(bog,id,variation,arms) {
  const seed=(bog?23:61)+variation*735+([...'0123456789'+id].reduce((a,b)=>(a*33+b.charCodeAt(0))|0,23));
  const p=new Paint(s,s,null,false),rough=new Paint(s,s,'#eeeeee',false),r=rand(seed);
  const c=bog?peat:fir,way=road(id);
  for(let y=0;y<s;y++)for(let x=0;x<s;x++){
    const u=x-half,v=y-half,d=distanceToLane(u,v,arms);
    const mass=field(x/14,y/15,seed), clump=field(x/5,y/6,seed+9);
    const crumb=field(x/2.7,y/2,seed+61),grain=field(x/1.55,y/1.4,seed+33);
    const noise=(mass-.52)*1.61+(clump-.54)*1.63+(crumb-.47)*1.41+(grain-.47)*.65;
    const pool=mass*.59+clump*.26+crumb*.15-(bog?.031:0);
    const wet=clamp((.52-pool)*4.8);
    const rock=mass*.34+clump*.51+grain*.15;
    let ink=colors(c,3.89+noise*1.14), gloss=234;
    if(id==='mud'){
      const patch=pool+.16*(u*u/400+v*v/510);
      if(patch<.58) {
        ink=mix(colors(c,1.24+crumb*2.68),colors(water,1+clump*2.5),.39);
        gloss=88+Math.floor(crumb*57);
      }else if(patch<.64)ink=colors(c,4.8+noise);
    }
    const veg=id==='moss'?.36:id==='mat'?(bog?.40:.495):bog?.41:id==='duff'?.68:way?.484:.71;
    if(rock>veg&&id!=='mud'){
      ink=mix(ink,colors(moss,(bog?2.43:2.23)+noise*1.38+(grain>.77?.95:0)),clamp((rock-veg)*9+.41));
    }
    if(bog) {
      if(pool<.406){
        ink=colors(water,2.35+1.8*(crumb-.31)+2.6*(pool-.4));
        if(pool>.37&&crumb>.57)ink=water[4];
        gloss=68+Math.round(crumb*42);
      }else if(pool<.47){ink=colors(peat,2.35+noise);gloss=136;}
      else gloss=Math.round(185+49*clump);
    }
    if(way){
      const width=id==='verge'?10.6:id==='ascent'?11.32+1.18*v/half:id==='landing'?11.83-.86*v/half:12.13;
      const outside=clamp((d-width+noise*1.48)/3.53+.37);
      ink=mix(trackPaint(u,v,d,variation,id,wet,bog,noise),ink,outside);
      gloss=Math.round(lerp(bog?103+crumb*48:209,gloss,outside));
      if(bog&&d<13&&wet>.42)ink=mix(ink,colors(water,2+crumb*3),wet*.67);
      if(id==='ascent'&&v>7&&Math.abs(v-15+2*Math.sin(x*.36)+noise*2)<1.44)
        ink=tint(ink,.71);
      if(id==='landing'&&d<9&&v<-8&&crumb>.57)ink=tint(ink,1.14);
    }
    p.px(x,y,ink);rough.px(x,y,[gloss,gloss,gloss]);
  }
  // 颗粒成簇，保留湿处的小石及暗边，孤立亮点不能酷似可拾取物。
  for(let i=0;i<30;i++){
    const x=r(1,46),y=r(1,46);
    const base=p.get(x,y);
    for(let j=0;j<r(1,5);j++){
      const dx=x+r(-2,2),dy=y+r(-1.46,1.46);
      p.px(dx,dy-.8,tint(base,.58),.86);
      p.px(dx,dy,tint(base,r(1.12,1.45)),.89);
    }
  }
  needleLitter(p,r,id==='duff'?100:id==='mud'?16:id==='leaves'?89:id==='needleway'?70:bog?38:42,bog,id);
  if(id==='roots'||(id==='mat'&&!bog)) {
    const sign=variation%2?1:-1;
    if(id==='roots')tendrils(p,r,[[half-sign*15,8,24,.64*sign],[half+sign*16,39,16,3.9*sign],[half-sign*13,12,13,.07]]);
    else if(variation===0)tendrils(p,r,[[9,8,23,.64],[13,13,11,.07]]);
    else if(variation===2)tendrils(p,r,[[39,24,15,-.63],[34,34,9,3.76]]);
  }
  if(id==='crossing')tendrils(p,r,[[5,7,16,.23],[38,42,11,2.88]]);
  if(id==='ruts') {
    // 压进沟内的叶片只留一线暗色，浅色叶尖留在轮印外缘。
    for(let z=1;z<last;z++)for(const side of [-1,1]){
      const x=half+side*8+.86*Math.sin(z/last*TAU)*Math.cos(variation*1.85);
      p.px(x,z,fir[1],.68+.15*field(z/5,side,seed));
    }
  }
  if(id==='mud'||bog){
    for(let i=0;i<32;i++){
      const x=r(3,44),y=r(3,44),q=p.get(x,y);
      if(rough.get(x,y)[1]<120)p.dash(x,y,x+r(1,4),y,tint(q,1.31),.75);
    }
  }
  for(let y=0;y<s;y++)for(let x=0;x<s;x++){
    const dd=Math.min(x,y,last-x,last-y);
    if(dd>6)continue;
    const [ink,v]=rim(bog,id,arms,x,y,dd,seed);
    const blend=dd===0?1:clamp(.94-dd*.226+(field(x/3,y/5,seed+407)-.5)*1.15);
    p.px(x,y,ink,blend);
    rough.px(x,y,[v,v,v],blend);
  }
  return {p,rough};
}
export function soilPaint(bog,id,variation=0,arms=exits(id),fadeRuts=''){
  const k=(bog?'bog.':'fir.')+id+'.'+mod(variation,4)+(id==='fork'?'.'+arms:'')+(fadeRuts?'.end'+fadeRuts:'');
  let pair;
  function get(){
    if(pair)return pair;
    pair=makeTop(bog,id,mod(variation,4),arms);
    if(id==='ruts'&&fadeRuts){
      const finish=makeTop(false,'needleway',mod(variation,4),'NS').p;
      for(let y=0;y<s;y++){
        const d=Math.min(fadeRuts.includes('N')?y:s,fadeRuts.includes('S')?last-y:s);
        const weight=clamp(1-d/27);
        for(let x=0;x<s;x++)pair.p.px(x,y,finish.get(x,y),weight*weight*(3-2*weight));
      }
    }
    return pair;
  }
  let wet;
  if(bog||id==='mud')wet=paintWith(k+'-rough',()=>get().rough,{clamp:true,data:true});
  return paintWith(k,()=>get().p,{clamp:true,roughness:wet?1:.94,wet});
}
