// WIN-03A · 倒生蕨。中肋、叶和萼、花冠、外轮与底色逐片切玻璃。
// 纹样只存在于铅条和厚玻璃的轮廓。扇区和拱顶共用轮廓，避免把景色画入窗芯。
import {curve,seq,lerp,pi,mix,signs,area} from './carve.mjs';
import {profile,brow} from './socket.mjs';
import {mosaic} from './glazier.mjs';
const tau=2*pi,origin=[.007,1.419],root=1.046,margin=.057;
const at=(a,r)=>[origin[0]+Math.cos(a)*r,origin[1]+Math.sin(a)*r];
const angle=p=>(Math.atan2(p[1]-origin[1],p[0]-origin[0])+tau)%tau;
function polarHit(a,outer){
  const [dx,dy]=[Math.cos(a),Math.sin(a)];
  const scale=p=>dx*(p[1]-origin[1])-dy*(p[0]-origin[0]);
  for(let i=0;i<outer.length;i++){
    const p=outer[i],q=outer[(i+1)%outer.length],v=scale(p),w=scale(q);
    if(v>1e-8||w< -1e-8||Math.abs(w-v)<1e-8)continue;
    const hit=lerp(p,q,-v/(w-v));
    if((hit[0]-origin[0])*dx+(hit[1]-origin[1])*dy>0)return hit;
  }
  throw Error('外轮放线失败');
}
function crown(cells,s){
  const boundary=[[-s.r+margin,root],[s.r-margin,root],...brow(s,-margin)];
  const petalCount=8,half=pi/petalCount,ray=i=>half*i;
  const step=i=>at(ray(i),.323);
  const center=i=>at(ray(i),.066);
  cells.push([seq(8,i=>center(2*i+1)),'honey','heart']);
  for(let i=0;i<8;i++){
    const a=ray(2*i),p=center(2*i-1),q=center(2*i+1);
    const tip=at(a,.292),low=at(a-half,.174),high=at(a+half,.174);
    const l=curve(p,at(a-half*.91,.256),tip,5),r=curve(q,at(a+half*.91,.256),tip,5);
    const vein=at(a+.028,.152);
    const tone=i%2?'petal':'moon';
    cells.push([[vein,p,...l.slice(1)],i%2?'ruby':'honey','petals']);
    cells.push([[vein,q,...r.slice(1)],tone,'petals']);
    cells.push([[p,vein,q],i%2?'moon':'bone','heart']);
    const lo=step(2*i-1),med=step(2*i),hi=step(2*i+1);
    cells.push([[...l,med,lo,low],i%2?'indigo':'reef','ground']);
    cells.push([[...r,med,hi,high],i%2?'azure':'blue','ground']);
  }
  for(let i=0;i<16;i++){
    const a=ray(i),b=ray(i+1),corners=boundary.filter(p=>{
      const t=angle(p);return t>a+1e-6&&t<b-1e-6;
    }).sort((p,q)=>angle(p)-angle(q));
    const p=polarHit(a,boundary),q=polarHit(b,boundary);
    cells.push([[step(i),p,...corners,q,step(i+1)],['azure','ice','water','lilac','reef','water','ice','blue'][i%8],'halo']);
  }
}
function leaves(cells,s){
  const xMax=s.r-margin,bottom=s.b+margin;
  const offsets=[-.016,.029,-.032,0];
  for(let j=0;j<3;j++){
    const y=mix(bottom,root,j/3),h=(root-bottom)/3;
    const m=offsets[j],d=offsets[j+1];
    cells.push([[[m-.024,y],[m+.024,y],[d+.024,y+h],[d-.024,y+h]],j%2?'honey':'moon','stem']);
    for(const k of signs){
      const base=[m+k*.024,y],next=[d+k*.024,y+h];
      const tip=[xMax*k,y+h],corner=[xMax*k,y];
      const a=curve(base,[k*.107,y+h*.931],tip,6);
      const b=curve(base,[k*.39,y+.017],tip,6);
      const vein=curve(base,[.24*k,y+h*.42],tip,5);
      cells.push([[...a,...vein.slice(1,-1).reverse()],j===1?'moon':'leaf','fronds']);
      cells.push([[...b,...vein.slice(1,-1).reverse()],j===1?'petal':'reef','fronds']);
      const l=[base,...a.slice(1),next];
      cells.push([l,j===1?'reef':'indigo','ground']);
      cells.push([[...b,corner],j===1?'indigo':'azure','ground']);
    }
  }
}
function borderGlass(cells,s){
  const a=profile(s),d=profile(s,-margin);
  for(let i=0;i<a.length;i++){
    const j=(i+1)%a.length,steps=i===0?9:i===1||j===0?9:1;
    for(let n=0;n<steps;n++){
      const t=n/steps,k=(n+1)/steps;
      const p=lerp(a[i],a[j],t),q=lerp(a[i],a[j],k),u=lerp(d[i],d[j],k),v=lerp(d[i],d[j],t);
      const tone=steps>1?(n%3===1?'honey':n%3===0?'blue':'ice'):['azure','honey','ruby','moon'][i%4];
      cells.push([[p,q,u,v],tone,'ribbon']);
    }
  }
}
export function pattern(s){
  const cells=[];borderGlass(cells,s);leaves(cells,s);crown(cells,s);
  const error=Math.abs(cells.reduce((sum,[p])=>sum+Math.abs(area(p)),0)-Math.abs(area(profile(s))));
  if(error>1e-6)throw Error('彩片投影面积不守恒 '+error);
  return cells;
}
export function stainedLight(b,s){
  mosaic(b,pattern(s),.142,{depth:.033,gauge:.014,groups:true,bevel:false});
  if(!b.far){
    for(let i=0;i<8;i++){
      const p=at(pi*i/4+pi/8,.323);
      b.pin('brass',...p,.142,.015,.055,7,.002);
    }
    for(let i=0;i<3;i++){
      const x=[.029,-.032,0][i];
      const y=mix(s.b+margin,root,(i+1)/3);
      b.pin('copper',x,y,.142,.021,.052,8,.002);
      b.pin('worn',x,y,.142,.01,.061,8,.002);
    }
  }
}
