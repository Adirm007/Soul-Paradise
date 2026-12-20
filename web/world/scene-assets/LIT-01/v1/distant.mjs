import {Smith,TAU,local,facing,steps} from './workshop.mjs';
import {drill} from './astrolabe.mjs';

// 远景可见的轮廓保留。将金属合为两批，去掉螺钉与刻度，孔仍真实贯通。
export function distant(T,master,materials){
  const s=new Smith(T),fe='iron',cu='copper';
  s.spin(fe,[[0,0,.56],[.412,0,.72],[.427,.09,1.35],[.315,.145,1.35],
    [.201,.271,.87,cu],[.19,.297,1.36,fe],[.134,.451,1.14],
    [.115,.797,.91,cu],[.131,.846,1.28,fe],[.139,.93,1.05],[.224,1.044,1.24],
    [.224,1.112,.74],[.161,1.14,1],[.107,1.191,.82,cu],[.062,1.31,1.21],
    [.092,1.338,1.52],[0,1.347,.68]],8);
  for(let i=0;i<4;i++){
    const a=(i+.5)*TAU/4,p=local(a);
    s.pipe(fe,[p(0,.645,.121),p(0,.839,.219),p(0,.944,.271),p(0,1.113,.28)],
      .027,facing(a+Math.PI/2),4,1.34,false);
  }
  s.plate(cu,0,[[0,.752],[.096,.636],[0,.536],[-.096,.636]],.083,.074,1.47);
  drill(s,true);
  s.spin(fe,[[.269,1.275,.66],[.297,1.28,1.24],[.293,1.302,1.43],[.264,1.302,.76]],6);
  for(let i=0;i<6;i++){
    const a=i*TAU/6,p=local(a),q=local(a+Math.PI/6);
    s.pipe(fe,[q(0,1.133,.286),q(0,1.784,.286)],.029,facing(a),5,1.24,false);
    s.pipe(fe,[p(-.121,1.563,.245),p(-.084,1.696,.245),p(0,1.821,.245),
      p(.084,1.696,.245),p(.121,1.563,.245)],.016,facing(a),4,1.13,false);
    s.pipe(fe,[p(-.117,1.616,.236),p(0,1.548,.236),p(.117,1.616,.236)],
      .011,facing(a),4,1.37,false);
    s.pipe(cu,[q(0,1.818,.319),q(0,1.873,.263),q(0,1.965,.087)],.012,facing(a),4,1.65,false);
  }
  s.spin(fe,[[0,1.8,.62],[.327,1.8,1,cu],[.332,1.837,1.65,fe],[.236,1.884,.96],
    [.082,1.968,1.18,cu],[0,1.982,1.37]],10);
  const p=local(.27);
  s.pipe(cu,steps(11,i=>p(.08*Math.cos(i*TAU/10),2.045+.081*Math.sin(i*TAU/10),0)),
    .015,facing(.27),4,1.49,false);
  s.pipe(fe,[p(-.061,1.989,.01),p(.083,2.121,.01)],.009,facing(.27),4,1.38,false);
  const root=new T.Group();root.name='LIT-01.引路灯.远景';
  root.add(s.group('fixed',materials),master.getObjectByName('glass').clone(),master.getObjectByName('wick').clone());
  return root;
}
