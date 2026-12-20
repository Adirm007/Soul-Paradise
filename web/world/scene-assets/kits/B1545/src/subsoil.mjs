// B1545 根据已验 B31（GEO-03A@270、GEO-13A@274 v1）的共用工具适配。
import {Paint,rand,field,lerp,clamp,ramp,tint,mix,rgb,grain,mod,TAU} from './pixel.mjs';

// 林下横断面共用两张母材，竖向由上部的针叶层过渡到黑土和薄矿脉。
export function strata(bog) {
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
