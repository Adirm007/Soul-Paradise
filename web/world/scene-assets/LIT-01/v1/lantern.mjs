import {TAU,local,facing,polar,steps,sub,len} from './workshop.mjs';
const iron='iron',cu='copper';
export const pane=Object.freeze({outer:.239,inner:.219,foot:1.282,apex:1.808});
// 实心蓝灰玻璃片。两道厚壁、侧封和 4 毫格斜磨边均在同一局部坐标中。
export function glazing(s){
  const outline=[[-.127,pane.foot],[.127,pane.foot],[.127,1.556],[.108,1.648],
    [.067,1.735],[0,pane.apex],[-.067,1.735],[-.108,1.648],[-.127,1.556]];
  for(let i=0;i<6;i++){
    const a=i*TAU/6,p=local(a);
    const U=x=>x+.5+i*.263;
    const A=[],B=[],C=[],uv=[];
    for(const [x,y] of outline){
      A.push(p(x,y,pane.inner));B.push(p(x,y,pane.outer-.004));
      C.push(p(x*.951,1.53+(y-1.53)*.974,pane.outer));uv.push([U(x),y-.39]);
    }
    s.face('glass',A,uv,.83,facing(a+Math.PI));
    s.face('glass',C,uv,i%3===0?1.04:.94,facing(a));
    for(let j=0;j<outline.length;j++){
      const k=(j+1)%outline.length;
      const d=len(sub(A[j],A[k]));
      const side=[[0,.13],[d,.13],[d,.15],[0,.15]];
      const dir=sub(A[j],p(0,1.51,pane.inner));
      s.face('glass',[A[j],A[k],B[k],B[j]],side,1.45,dir);
      s.face('glass',[B[j],B[k],C[k],C[j]],side,2.12,facing(a));
    }
  }
}
export function cage(s){
  // 八字脚卡在铜盘上。六面桁架，正南留一枚向右的灯门搭扣。
  for(let i=0;i<6;i++){
    const a=i*TAU/6,b=a+TAU/12,p=local(a),q=local(b);
    const tangent=facing(b+Math.PI/2);
    const post=[q(0,1.132,.289),q(0,1.183,.292),q(0,1.254,.279),
      q(0,1.527,.277),q(0,1.57,.277),q(0,1.703,.277),q(0,1.796,.313)];
    s.pipe(iron,post,[.027,.029,.024,.019,.029,.018,.026],tangent,6,1.2,false);
    for(const [y,R,H,r] of [[1.163,.29,.043,.035],[1.245,.28,.044,.032],[1.549,.277,.024,.029],[1.767,.303,.04,.034]]){
      s.spin(cu,[[r*.67,y-H*.5,.61],[r,y-H*.33,1.3],[r,y+H*.3,1.18],[r*.64,y+H*.5,1.76]],6,b,polar(b,R,0));
    }
    for(const sign of [-1,1]){
      const side=(x,y,r)=>p(x*sign,y,r);
      // 双曲线分段近似尖券，外沿锻铁，内缘铅条，并在六个拱脚打上铆点。
      const curve=[[.126,1.247],[.126,1.554],[.11,1.648],[.069,1.735],[0,1.824]];
      s.pipe(iron,curve.map(([x,y])=>side(x,y,.243)),[.018,.021,.019,.017,.015],facing(a),5,1.16,false);
      s.pipe(cu,curve.slice(1).map(([x,y])=>side(x,y+.008,.258)),.007,facing(a),4,1.56,false);
      const lead=[[.123,1.425],[.062,1.353],[0,1.285]];
      s.pipe(iron,lead.map(([x,y])=>side(x,y,.244)),.0085,facing(a),4,1.41,false);
      const tracery=[[.104,1.628],[.059,1.608],[0,1.677]];
      s.pipe(iron,tracery.map(([x,y])=>side(x,y,.242)),.008,facing(a),4,1.47,false);
      s.pipe(iron,[side(.059,1.608,.242),side(0,1.549,.242)],.007,facing(a),4,1.5,false);
      s.stud(cu,a,.252,1.554,.013,1.39,.121*sign);
    }
    s.plate(cu,a,[[0,1.735],[.015,1.686],[0,1.648],[-.015,1.686]],.241,.017,1.74);
    s.stud(iron,a,.256,1.685,.007,.7);
    // 小三角拱肩压在兜帽下缘，内侧保持暗面。
    for(const sign of [-1,1]){
      s.plate(iron,a,[[.138*sign,1.618],[.139*sign,1.809],[.014*sign,1.809],
        [.077*sign,1.742]],.206,.026,.71,.49);
    }
  }
  s.spin(iron,[[.274,1.26,.51],[.295,1.26,.96],[.301,1.274,1.37],
    [.292,1.299,.77,cu],[.283,1.303,1.58],[.264,1.303,1.1,iron],
    [.264,1.285,.62],[.274,1.26,.51]],6);
  // 搭扣与背面的两枚合页是方向识别点，不承载玩法开合。
  const F=local(0);
  s.plate(cu,0,[[.083,1.48],[.125,1.464],[.132,1.419],[.086,1.405],[.06,1.442]],.241,.022,1.38);
  s.stud(iron,0,.264,1.443,.014,.76,.095);
  s.pipe(cu,[F(.089,1.446,.263),F(.073,1.418,.287),F(.071,1.376,.289),
    F(.103,1.374,.288),F(.106,1.421,.285),F(.09,1.446,.263)],.0069,facing(0),5,1.55,false);
  for(const y of [1.337,1.524]){
    s.plate(iron,Math.PI,[[-.124,y-.023],[-.021,y-.012],[.005,y],[-.021,y+.012],[-.124,y+.023]],.239,.016,1.51);
    s.stud(cu,Math.PI,.254,y,.012,1.31,-.054);
  }
}

export function canopy(s){
  // 深色板铁锥帽和六道铜脊。孤立的黄铜环偏斜安装，内钉不在圆心。
  s.spin(iron,[[0,1.801,.54],[.292,1.801,.56],[.324,1.789,.72],[.333,1.806,1.55],
    [.329,1.83,1,cu],[.318,1.84,1.59],[.309,1.841,1.02,iron],
    [.285,1.869,1.45],[.223,1.889,.87],[.122,1.94,1.11],[.088,1.966,1.36],
    [0,1.965,.75]],12);
  for(let j=0;j<6;j++){
    const a=(j+.5)*TAU/6,p=local(a),n=facing(a+Math.PI/2);
    s.pipe(cu,[[.32,1.827],[.274,1.879],[.216,1.901],[.12,1.954],[.063,1.971]].map(([r,y])=>p(0,y,r)),
      [.014,.016,.013,.011,.008],n,5,1.18,false);
    s.stud(cu,a,.315,1.811,.017,1.48);
    // 交错的风向刻线。
    const t=local(a-Math.PI/6);
    s.pipe(iron,[t(0,1.857,.294),t(0,1.882,.238),t(0,1.917,.17)],
      [.01,.023,.005],facing(a),4,2,false);
  }
  s.spin(cu,[[.081,1.952,.47],[.093,1.965,1.21],[.064,1.984,1.59],[0,1.984,.76]],10);
  const axis=.27,q=local(axis);
  const ring=steps(17,i=>{
    const a=i*TAU/16;
    return q(.081*Math.cos(a),2.045+.081*Math.sin(a),.017*Math.cos(a));
  });
  s.pipe(cu,ring,.012,facing(axis),5,1.54,false);
  s.pipe(iron,[q(-.061,1.989,.01),q(.021,2.069,.01),q(.083,2.121,.01)],
    [.012,.009,.003],facing(axis),5,1.5);
  s.stud(cu,axis,.001,2.067,.027,1.76,.02);
}
