import {distant,group,joint,grid,quad,box,cord,rod,turn,cyl,ring,ball,bake,TAU,PI,cos,sin,abs,lerp,clamp,both,max,min,pow} from './loom.mjs';

// 两片带省褶的软包沿鼓边合拢。y 是下表面接触高度，+z 为椅座前缘。
export function pad(p,id,x,y,z,w,h,d,{pipe='hem',depth=.07,under=id,round=.115,tuft=0,grain=0,nu=16,nv=12}={}) {
  if(distant){nu=8;nv=6}
  const g=group(p,x,y,z);
  const shape=(u,v,s)=>{
    const a=u*2-1,b=v*2-1,X=abs(a),Z=abs(b);
    const puff=pow(max(0,(1-a*a)*(1-b*b)),.41);
    const pinch=.14*tuft*(.5+.5*cos(2*TAU*a))**4*(.5+.5*cos(2*TAU*b))**4;
    const pull=(X**3*(.45+.55*cos(b*20+grain+a*2))**5+Z**3*(.5+.5*sin(a*25-b+grain))**6);
    const crease=sin(PI*(1-X*X*Z*Z))*.012+.015*pull;
    const xx=a*(1-round*Z**6-.52*X*crease);
    const zz=b*(1-round*X**6-.52*Z*crease);
    const rim=.41+depth*(sin(a*14+grain)*Z**6+sin(17*b)*X**5)*.48;
    const yy=s===1?rim+.087+puff*(.5-pinch)-depth*pull-.038*X**2*Z**2:
      max(0,rim-.079-puff*.39+.07*depth*pull);
    return [xx*w/2,h*yy,-zz*d/2];
  };
  for(const s of both)grid(g,s>0?id:under,nu,nv,(u,v)=>shape(u,v,s),
    {flip:s<0,gain:(u,v)=>.86+.14*sin(PI*u)*sin(PI*v)});
  const edge=(i,t)=>[[t,0],[1,t],[1-t,1],[0,1-t]][i];
  const points=[];
  for(let i=0;i<4;i++){
    const n=i%2?nv:nu;
    grid(g,under,n,1,(u,v)=>shape(...edge(i,u),v?1:-1),{gain:.78,uv:(u,v)=>[u,.39+v*.08]});
    for(let k=0;k<n;k++){
      const a=shape(...edge(i,k/n),1),b=shape(...edge(i,k/n),-1);
      points.push([a[0]*1.003,(a[1]+b[1])*.5,a[2]*1.003]);
    }
  }
  cord(g,pipe,points,min(.009,h*.054),points.length,5,true);
  return g;
}
export function tassel(p,x,y,z,s=1,id='hem') {
  if(distant)return cyl(p,id,x,y-.053*s,z,.011*s,.028*s,.105*s,5);
  const a=group(p,x,y,z);a.scale.setScalar(s);
  turn(a,id,0,0,0,[[.004,-.117],[.032,-.113],[.027,-.076],[.012,-.036],[.013,-.022],[.006,0]],9);
  cyl(a,'brass',0,-.034,0,.017,.019,.018,9);
  ball(a,id,0,-.013,0,.016,.018,.016,8);
  for(let i=0;i<4;i++){
    const u=TAU*i/4;
    rod(a,i%2?'flax':'twine',[.013*cos(u),-.046,.013*sin(u)],[.028*cos(u),-.12,.028*sin(u)],.0024,4);
  }
  return a;
}
// 两端状态同拓扑，运行中只更新局部顶点和法线，始终用原 UV。
export function poseBlend(p,name,draw) {
  const a=joint(p,name),b=group();draw(a,0);draw(b,1);bake(a);bake(b);
  const geo=a.children[0].geometry,attr=geo.attributes.position;
  const first=attr.array.slice(),last=b.children[0].geometry.attributes.position.array;
  if(first.length!==last.length)throw Error('活动层拓扑不一致 '+name);
  a.setOpen=value=>{
    const u=clamp(value);
    if(u===a.userData.open)return a;
    a.userData.open=u;
    for(let i=0;i<first.length;i++)attr.array[i]=lerp(first[i],last[i],u);
    attr.needsUpdate=true;geo.computeVertexNormals();geo.computeBoundingBox();geo.computeBoundingSphere();
    return a;
  };
  // 该层已合批，父件再合批时不得吞并。
  delete a.userData.joint;a.userData.separate=true;
  return a;
}
export function curtainPair(g,{id='drape',half=.7,height=2.16,base=.038,folds=5,wave=.043,short=false,waist=.43}={}) {
  const leaves=both.map(s=>poseBlend(g,s===1?'right':'left',(o,opened)=>{
    function fabric(u,v) {
      const phase=(u*folds+.089*sin(v*5+u*4))*TAU;
      const f=sin(phase)*.78+.22*sin(2*phase+.37);
      const pull=Math.exp(-((v-waist)**2)/.022);
      const run=opened?.188+.40*(1-v)**2+.204*v**3-.079*pull:1;
      const span=(half-.012)*run;
      const gather=opened?(.078+.012*sin(v*8))*(1-pull):.036;
      const x=s*(half-.012-u*span+gather*sin(PI*v)*sin(PI*u));
      const lower=(1-v)**6;
      const hem=short?.056*(1+cos(6*PI*u)):.014*(1+cos(phase+.25));
      const y=base+v*height+lower*(hem+.008+(opened?.067*u*u:0))
        +.006*sin(PI*v)*sin(phase+v*8)+opened*.043*pull*u;
      const z=wave*f*(1+.23*(1-v)-opened*.58*pull)
        +.02*sin(PI*u)*sin(PI*v)+opened*(.04*sin(PI*v)+.02*sin(2*PI*u)*pull)
        +.013*pow(1-v,4)+s*.002;
      return [x,y,z];
    }
    const n=folds*(distant?4:8),k=distant?6:short?6:15;
    grid(o,id,n,k,fabric,{flip:s>0,uv:(u,v)=>[s>0?1-u:u,v],gain:(u,v)=>.91+.09*sin(u*folds*TAU)+.06*sin(PI*v)});
    for(const side of [0,1]){
      const pts=Array.from({length:k+1},(_,j)=>fabric(side,j/k));
      cord(o,side?'hem':short?'ivory':id==='drape'?'port':'lake',pts,short?.0038:.0056,k,5);
    }
    const fold=Array.from({length:n+1},(_,j)=>fabric(j/n,0));
    cord(o,short?'ivory':'hem',fold,short?.005:.007,n,5);
    if(short)for(let j=0;j<n;j+=2) {
      const a=fabric(j/n,0),b=fabric((j+2)/n,0);
      const center=[(a[0]+b[0])*.5,(a[1]+b[1])*.5-.034,(a[2]+b[2])*.5];
      cord(o,'ivory',[a,center,b],.0038,5,4);
      if(j%4===0)ball(o,'flax',...center,.007,.012,.007,6);
    }
    for(let i=0;i<=folds;i++) {
      const [x,y,z]=fabric(i/folds,1);
      rod(o,short?'flax':'bronze',[x,y-.015,z],[x,y+.036,0],.0087,5);
      ring(o,'brass',x,y+.042,0,.026,.0058,10,TAU,'x');
    }
  }));
  g.setOpen=value=>{for(const a of leaves)a.setOpen(value);g.userData.open=clamp(value);return g};
  return g.setOpen(0);
}
