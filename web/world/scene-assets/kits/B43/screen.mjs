// OBJ-02 · 旅店的三扇挂毯屏。两条铰轴不滑移，外脚带横撑。
import {distant,part,group,joint,box,grid,quad,cyl,cap,plate,stud,cord,bake,fade,clamp,PI,sin,cos,abs,both} from './loom.mjs';
export const pitch=.67;
function leaf(g,i) {
  const mid=i===1,shoulder=mid?1.753:1.652,rise=mid?.122:.103;
  const yTop=u=>shoulder+rise*(1-(u*2-1)**2);
  const bottom=.268,face=(u,v,s)=>[
    (u-.5)*.503,bottom+(yTop(u)-bottom)*v,
    s*.011+(.008*sin(7*PI*u+.6*v+i)+.003*cos(15*PI*u)+.004*sin(4*PI*v+9*u))*(.27+.73*sin(PI*v))
  ];
  const fabric='iris'+i;
  for(const s of both) {
    grid(g,fabric+(s===1?'':'B'),distant?8:14,distant?2:7,(u,v)=>face(u,v,s),{
      flip:s<0,gain:(u,v)=>.9+.11*sin(PI*u)+.025*cos(16*u)-.075*(v<.05||v>.98)
    });
    // 内滚边顺着拱顶压下。边框外侧压一条窄筋。
    cord(g,'hem',Array.from({length:13},(_,j)=>[(j/12-.5)*.497,yTop(j/12)-.007,.018*s]),.0065,14,5);
    for(const k of both){
      box(g,'nut',k*.246,(bottom+shoulder)*.5,s*.017,.012,shoulder-bottom,.016,.002);
      box(g,'oak',k*.264,(shoulder+.212)*.5,s*.037,.012,shoulder-.19,.012,.002,1.09);
    }
  }
  for(const s of both) {
    const x=s*.272;
    box(g,'nut',x,shoulder*.5+.044,0,.054,shoulder+.024,.074,.008);
    for(const [y,h,id] of [[.09,.076,'oak'],[.145,.022,'bronze'],[.209,.046,'oak'],[shoulder-.016,.058,'oak'],[shoulder+.032,.025,'brass']]) {
      box(g,id,x,y,0,.062,h,.079,.006);
    }
    cap(g,x,shoulder+.039,0,.034,.105,'oak');
    const outer=i===0&&s<0||i===2&&s>0;
    const span=outer?.348:.077;
    box(g,'nut',x,.044,0,.059,.054,span,.009);
    for (const side of both) {
      box(g,'iron',x,.011,side*(span/2-.017),.06,.022,.034,.004);
      if(outer){
        const foot=group(g,x,.046,0);
        plate(foot,'oak',0,0,0,[[0,.12],[side*.032,.117],[side*.047,.070],[side*.113,.031],
          [side*.155,.027],[side*.155,.012],[0,.012]],.04,.003).rotation.y=-PI/2;
      }
    }
  }
  box(g,'nut',0,.235,0,.511,.066,.072,.009);
  box(g,'oak',0,.265,0,.509,.018,.077,.004);
  box(g,'bronze',0,.222,0,.504,.012,.075,.002);
  for(const s of both){
    // 两侧拱楣由独立前后面及弧形顶面封口，木纹沿弧走。
    grid(g,'oak',14,1,(u,v)=>[(u-.5)*.534,yTop(u)+.069*v-.008,.038*s],{flip:s<0,uv:(u,v)=>[u,v*.175+.31]});
    cord(g,'nut',Array.from({length:15},(_,j)=>[(j/14-.5)*.542,yTop(j/14)+.054,s*.038]),.012,16,5);
    cord(g,'brass',Array.from({length:15},(_,j)=>[(j/14-.5)*.53,yTop(j/14)+.014,s*.039]),.004,16,4);
    for(const k of both){
      const x=.229*k;
      plate(g,'bronze',x,.236,s*.04,[[-k*.044,-.02],[k*.036,-.02],[k*.036,.055],[k*.017,.029],[-k*.018,.001]],.008,.001);
      stud(g,x+.013*k,.236,.046*s,.009);
    }
    const y=yTop(.5)+.03;
    plate(g,'nut',0,y,s*.043,[[0,-.055],[.052,0],[0,.052],[-.052,0]],.012,.003);
    plate(g,'brass',0,y,s*.052,[[0,-.036],[.033,0],[0,.036],[-.033,0]],.006);
    stud(g,0,y,.057*s,.015,mid?'blue':'wax');
    // 两端的小榫盖住拱楣截面
    for (const k of both)stud(g,.271*k,shoulder+.003,s*.045,.011);
  }
  for(const s of both)grid(g,'nut',14,1,(u,v)=>[(u-.5)*.534,yTop(u)+(s>0?.061:-.008),(v-.5)*.076],
    {flip:s>0,uv:(u,v)=>[u,.33+.15*v]});
  // 显露皮带搭接和铆钉；筒芯在折轴上，与木柱留有间距。
  for(const k of both)if((i!==0||k>0)&&(i!==2||k<0)) {
    // 折轴后的深色挡缝带，换衣时从两扇中缝看不穿。
    quad(g,'fell',[k*.293,.264,0],[k*.336,.264,0],[k*.293,1.65,0],[k*.336,1.65,0],.65);
    for(const y of [.46,1.395]) {
      const hh=i===1?.028:-.028;
      for(const s of both) {
        box(g,'hide',k*.284,y,s*.042,.087,.083,.013,.004);
        box(g,'fell',k*.289,y+.029,s*.05,.075,.008,.004);
        box(g,'fell',k*.289,y-.029,s*.05,.075,.008,.004);
        stud(g,.269*k,y,s*.051,.012);
        const corner=group(g,.311*k,y+hh,s*.023);
        box(corner,'hide',0,0,0,.015,.044,.053,.003).rotation.y=-k*s*.54;
      }
      cyl(g,'hide',pitch*.5*k,y+hh,0,.019,.019,.055,10);
      cyl(g,'brass',pitch*.5*k,y+hh*2,0,.02,.02,.009,10);
    }
  }
}
export function OBJ_02_1({fold=.44}={}) {
  const root=part('OBJ_02_1',{front:[0,0,.5],stand:[0,0,1.2]});
  Object.assign(root.userData,{pick:'screen',bodyWidth:2,bodyDepth:1,width:2,depth:1,opaque:true,transmits:false});
  const leaves=[0,1,2].map(i=>{
    const g=joint(root,['west','heart','east'][i]);
    leaf(g,i);return g;
  });
  bake(root);
  root.setFold=value=>{
    const u=clamp(value),a=(12+24*u)*PI/180;
    root.userData.fold=u;
    leaves.forEach((g,i)=>{g.position.x=(i-1)*pitch*cos(a);g.rotation.y=i===1?a:-a});
    for(const k of both)root.userData.anchors[k<0?'leftHinge':'rightHinge']=
      [k*pitch*.5*cos(a),.46,-k*pitch*.5*sin(a)];
    root.updateMatrixWorld(true);return root;
  };
  root.setOpacity=value=>{fade(root,value);return root};
  return root.setFold(fold);
}
