import {TAU,polar,steps,local,facing} from './workshop.mjs';
export function burner(s){
  s.spin('iron',[
    [0,1.129,.6],[.161,1.129,.58],[.162,1.148,1.08],[.146,1.177,1.24],
    [.122,1.182,.8,'copper'],[.113,1.204,1.09],[.094,1.21,1.45,'iron'],
    [.078,1.249,.87],[.056,1.268,.82],[.055,1.306,.62,'copper'],
    [.098,1.325,1.31],[.099,1.34,.95],[.079,1.353,1.81,'iron'],[0,1.353,.54]
  ],10);
  for(let j=0;j<5;j++){
    const a=j*TAU/5+.48,p=local(a);
    s.pipe('copper',[p(0,1.323,.078),p(0,1.354,.089),p(.013,1.384,.078)],
      [.018,.014,.0035],facing(a+Math.PI/2),4,.96,false);
  }
}
// 焦黑编芯在亮时显出螺旋内层。只交换材质，所有面与顶点在两个状态间共用。
export function filament(s){
  const edge=[1.75,.25,.047],gold=[2.21,.72,.118],bright=[2.56,1.66,.62],white=[2.9,2.63,1.64];
  const profile=[
    [1.341,.057,0,0,edge],[1.392,.088,.002,.006,gold],[1.469,.094,.009,-.002,white],
    [1.561,.065,-.018,-.004,bright],[1.619,.037,-.014,.002,gold],[1.686,.018,.014,0,edge],
    [1.725,.002,.041,.002,bright]
  ];
  const count=10;
  const ring=profile.map(([y,r,x,z],j)=>steps(count,i=>{
    const a=i*TAU/count+j*.22;
    const p=polar(a,r*(i%2?.88:1),y);p[0]+=x;p[2]+=z;return p;
  }));
  for(let i=0;i<count;i++)for(let k=1;k<ring.length;k++){
    const j=(i+1)%count,X=ring[k-1],Y=ring[k],u=i/count,v=(i+1)/count;
    const a=profile[k-1][4],b=profile[k][4];
    s.face('wick',[X[i],X[j],Y[j],Y[i]],[[u,0],[v,0],[v,1],[u,1]],1,null,[a,a,b,b]);
  }
  const uv=steps(count,j=>[Math.sin(j*TAU/count),Math.cos(j*TAU/count)]);
  s.face('wick',ring[0],uv,edge,[0,-1,0]);
  s.face('wick',ring.at(-1),uv,white,[0,1,0]);
  for(let i=0;i<3;i++){
    const a=i*TAU/3-.4;
    const path=[[.067,1.36],[.114,1.435],[.113,1.493],[.091,1.578],[.103,1.626]];
    s.pipe('wick',path.map(([r,y],n)=>polar(a+n*.32,r,y)),[.01,.025,.021,.013,.002],
      [0,1,0],5,i===0?bright:gold);
  }
}
