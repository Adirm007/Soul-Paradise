// B1545 根据已验 B31（GEO-03A@270、GEO-13A@274 v1）的共用工具适配。
import {range,TAU} from './pixel.mjs';
const perimeter=[[-.5,-.5],[.5,-.5],[.5,.5],[-.5,.5]], directions=['N','E','S','W'];
// B 组。原向的直边向南，端点固定在 z = .30。凸角、凹角都是实体多边形。
export function coastline(kind,r){
  if(kind===4){
    const arc=range(18,i=>{
      const a=i*TAU/18,d=r(.341,.406);
      return [d*Math.cos(a),d*Math.sin(a)];
    });
    return {arc:[...arc,arc[0]],closed:true,outline:arc,ports:[]};
  }
  if(kind===3){
    const arc=[[.5,.3],[.399,.274],[.308,.204],[.209,.106],[.113,.073],[.028,.102],
      [.016,.179],[.099,.248],[.203,.302],[.279,.385],[.3,.5]];
    return {arc,outline:[perimeter[0],perimeter[1],...arc,perimeter[3]],
      ports:[['N',-.5,.5],['E',-.5,.3],['S',-.5,.3],['W',-.5,.5]]};
  }
  if(kind===2){
    const arc=range(11,i=>{
      if(i===0)return [.3,-.5];
      if(i===10)return [-.5,.3];
      const a=i*Math.PI/20,rr=.80+r(-.031,.031);
      return [-.5+rr*Math.cos(a),-.5+rr*Math.sin(a)];
    });
    return {arc,outline:[perimeter[0],...arc],ports:[['N',-.5,.3],['W',-.5,.3]]};
  }
  const arc=range(11,i=>[.5-i/10,.3+(i===0||i===10?0:r(-.04,.027))]);
  return {arc,outline:[perimeter[0],perimeter[1],...arc],
    ports:[['N',-.5,.5],['E',-.5,.3],['W',-.5,.3]]};
}
export function sideEnds(side,a,b) {
  const i=directions.indexOf(side),h=i%2,w=i<2?1:-1;
  const point=t=>h?[w*.5,0,t]:[t,0,-w*.5];
  return [point(a),point(b)];
}
