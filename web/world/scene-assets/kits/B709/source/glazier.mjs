// 小片厚玻璃与凸铅条。分片边界同时生成玻璃、嵌缝和焊点。
import {area,clean,dist,noise,rect,trim} from './carve.mjs';
import {stained} from '../surfaces.mjs';

export const colors={
  water:0x8ab6c7, cloud:0xb0c3d1, blue:0x497baf, ice:0xc3dfe2, foam:0x83c3bf,
  storm:0x606e9c, moon:0xffdb91, honey:0xf8ab42, ruby:0xda4253, petal:0xf68069,
  lilac:0xb68ebd, indigo:0x384f9c, reef:0x278898, azure:0x4389cf, bone:0xf7e7c2,
  vine:0x5ebdb4, leaf:0x86c4a3, dusk:0x5c758e, smoke:0x8495a2
};
function key(point){return point.map(n=>Math.round(n*1e5)).join(':')}
export function sheet(b,p,z,d,color,faceted=true,gain=1){
  p=clean(p);
  if(p.length<3||Math.abs(area(p))<.000004)return;
  if(area(p)<0)p.reverse();
  const size=Math.min(...p.map((a,i)=>dist(a,p[(i+1)%p.length])));
  const e=faceted?Math.min(.0075,size*.085,d*.27):0;
  const tint=stained(typeof color==='string'?colors[color]:color,gain);
  b.poly(tint,p,z-d*.5,z+d*.5,e,{lip:1.31,edge:.62});
}
export function mosaic(b,cells,z,{depth=.029,gauge=.016,lead='lead',boss=false,groups=false,bevel=true}={}){
  const seams=new Map(),nodes=new Map(),sets=new Map();
  for(const [i,cell] of cells.entries()){
    let [points,color,id='glazing']=cell;
    points=clean(points);
    if(points.length<3||Math.abs(area(points))<.000006)continue;
    if(area(points)<0)points.reverse();
    if(!sets.has(id))sets.set(id,[]);
    sets.get(id).push([points,color,.88+.24*noise(i,900)]);
    for(let j=0;j<points.length;j++) {
      const a=points[j],d=points[(j+1)%points.length],k=[key(a),key(d)].sort().join('|');
      if(!seams.has(k))seams.set(k,[a,d]);
      const l=key(a);
      if(!nodes.has(l))nodes.set(l,[a,0]);
      nodes.get(l)[1]++;
    }
  }
  for(const [label,c] of sets){
    const draw=t=>{
      for(const [p,color,level] of c)sheet(t,p,z,depth,color,bevel,level);
      t.root.userData.panes=c.length;
    };
    if(groups)b.branch('glass.'+label,[0,0,0],draw,{type:'tint',key:label});
    else draw(b);
  }
  for(const [a,d] of seams.values()) {
    if(dist(a,d)<1e-5)continue;
    b.beam(lead,[...a,z],[...d,z],gauge,depth+.013,0,gauge*.52);
  }
  if(boss&&!b.far){
    for(const [p,count] of nodes.values())if(count>=4){
      b.pin('leadLight',...p,z,gauge*.89,depth+.02,6);
    }
  }
}
export function lozenges(s){
  const p=[],rx=s.r/5,ry=(s.t-s.b)/8;
  const corner=(x,y)=>{
    const edge=Math.abs(x)>=5||y<=0||y>=8;
    return [rx*x+(edge?0:(noise(x,y)-.5)*.025),s.b+ry*y+(edge?0:(noise(x+33,y)-.5)*.027)];
  };
  for(let y=0;y<=8;y++)for(let x=-5;x<=5;x++){
    if((x+y)%2)continue;
    const poly=trim([[x-1,y],[x,y-1],[x+1,y],[x,y+1]].map(([i,j])=>corner(i,j)),[-s.r,s.b,s.r,s.t]);
    if(poly.length<3)continue;
    const field=['cloud','water','ice','water','foam','cloud','ice','water'];
    let color=field[Math.floor(noise(x+7,y)*field.length)];
    if(Math.abs(x)===3&&[3,5].includes(y))color=y===3?'moon':'honey';
    if(Math.abs(x)===4&&y%4===2)color='blue';
    if(y===0||y===8)color=x===0?'honey':'storm';
    if(Math.abs(x)===5)color='storm';
    p.push([poly,color]);
  }
  return p;
}
export function squareLights(b,box,z,cols,rows,opt={}){
  const [x0,y0,x1,y1]=box,w=(x1-x0)/cols,h=(y1-y0)/rows;
  const a=opt.hues??['water','cloud','ice','foam'];
  for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
    const x=x0+(i+.5)*w,y=y0+(j+.5)*h;
    const color=a[(i*3+j*7+Math.floor(noise(i,j)*3))%a.length];
    sheet(b,rect(x,y,w,h),z,opt.d??.026,color,true,.91+.17*noise(i+1,j+8));
  }
  const width=opt.width??.024,thick=opt.depth??.055;
  for(let i=1;i<cols;i++)b.block(opt.metal??'iron',x0+i*w,(y0+y1)/2,z,width,y1-y0,thick,.002);
  for(let j=1;j<rows;j++)b.block(opt.metal??'iron',(x0+x1)/2,y0+j*h,z,x1-x0,width,thick+.005,.002);
  b.root.userData.panes=rows*cols;
}
