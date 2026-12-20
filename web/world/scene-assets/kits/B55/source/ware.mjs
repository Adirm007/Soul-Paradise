import * as T from '/three.module.js';
import {factory,tau,radial} from './bench.mjs';

// 只给颈和沿极轻的拉坯偏差，足圈保持水平。整件外径按 counter 上的 1.14 倍碗校准。
export const bowlProfile=[
  [0,.017,'foot'], [.067,.017,'marl'], [.078,.014,'clay'], [.081,.003,'foot'],
  [.085,0,'foot'], [.099,0,'pale'], [.104,.004,'foot'], [.105,.022,'clay'],
  [.108,.027,'toast'], [.119,.030,'bone',.73], [.136,.037,'pool',.79],
  [.158,.049,'bone',.94], [.178,.065,'milk'], [.193,.081,'milk'],
  [.207,.101,'milk'], [.219,.124,'bone'], [.222,.131,'toast',.86],
  [.221,.134,'honey'], [.224,.139,'snow'], [.238,.153,'milk'],
  [.246,.166,'honey'], [.247,.170,'bone'], [.246,.176,'snow'],
  [.242,.182,'milk'], [.237,.184,'bone'], [.233,.183,'pool'],
  [.230,.181,'bone'], [.227,.18,'snow'], [.216,.165,'milk'],
  [.209,.151,'bone'], [.205,.143,'pool'], [.204,.139,'bone'],
  [.202,.134,'milk'], [.194,.116,'milk'], [.182,.098,'milk'],
  [.166,.082,'milk'], [.145,.068,'butter'], [.121,.057,'pearl',.98],
  [.104,.052,'pool'], [.096,.051,'pearl'], [.085,.05,'butter'], [.063,.048,'milk'], [0,.047]
];
function pinch(r,h,a,index) {
  const t=Math.max(0,(h-.03)/.155)*Math.min(1,r/.13);
  if(index>=37&&index<=39)r+=.002*Math.sin(a*7+.24)+.0032*Math.sin(3*a)+.0009*Math.sin(17*a);
  if(index===31||index===32) h+=.0009*Math.cos(a*17)+.001*Math.sin(a*4+.35);
  return radial(r*(1+t*(Math.sin(a*3)*.004+Math.cos(a*7)*.002)),a,h+t*.0016*Math.sin(3*a+.17));
}
function outside(h) {
  const i=bowlProfile.findIndex((q,i)=>i>10&&q[1]>=h);
  const [r,y]=bowlProfile[i-1], [R,Y]=bowlProfile[i];
  return r+(h-y)*(R-r)/(Y-y);
}
// 麦粒绕曲面折出阴阳两面，脊线距釉面约两千分之一格。
function wheat(s,a) {
  const point=(u,v,d)=>{
    const h=.087+v*.73+u*.125;
    return pinch(outside(h)+d,h,a+u/.201);
  };
  function grain(x,z,u,v,w) {
    const L=Math.hypot(u,v), A=point(x,z,.0009), B=point(x+u,z+v,.0012);
    const n=radial(1,a,-.72), mid=point(x+.48*u,z+.48*v,.0034);
    const left=point(x+u*.46-v*w/L,z+v*.46+u*w/L,.0009);
    const right=point(x+u*.5+v*w/L,z+v*.5-u*w/L,.0009);
    s.face('toast',[A,left,mid],n,null,.87);
    s.face('honey',[left,B,mid],n);
    s.face('bone',[A,right,mid],n);
    s.face('milk',[right,B,mid],n);
  }
  const stem=(u)=>point(u,.009+.169*(u+.052)+1.9*u*u,.00045);
  s.tube('honey',[-.077,-.05,-.024,0,.03,.06].map(stem),.0019,5);
  for(let i=0;i<3;i++) {
    const u=-.031+i*.023,v=.009+.169*(u+.052)+1.9*u*u;
    grain(u,v,.024,.019,.006);
    grain(u+.001,v-.001,.027,-.012,.0057);
  }
  grain(.039,.027,.035,.012,.0064);
}
export function drawBowl(s){
  s.lathe(0,0,0,bowlProfile,48,{warp:pinch,blend:true});
  for(let j=0;j<6;j++)wheat(s,(j+.24)*tau/6);
}
const bowlMeta={
  pick:'bowl',support:[0,0,0],slot:[.14,.82,.144],north:'-Z',inside:[0,.047,0],rim:[0,.184,0]
};
const closeBowl=factory('OBJ_03_1',drawBowl,bowlMeta);
// 地图档保持接触面、最高点、口宽和内腔，省去亚像素的压纹与轮制细沟。
const mapBowl=factory('OBJ_03_1',s=>{
  const meridian=[0,2,3,4,5,7,9,12,15,16,18,21,24,26,30,33,36,38,40,42].map(i=>bowlProfile[i]);
  s.lathe(0,0,0,meridian,20,{warp:pinch,blend:true});
},{...bowlMeta,detail:'map'},'OBJ_03_1:map');
export function OBJ_03_1({detail}={}){
  return detail==='map'?mapBowl():closeBowl();
}
// 只用于不需要各自淡出的重复静物。点选时保留 instanceId 对应输入的索引。
export function instanceBowls(matrices,{detail='map'}={}){
  if(!matrices.length||matrices.some(m=>!m.isMatrix4))throw TypeError('需要非空 Matrix4 数组');
  const root=new T.Group();root.name='bowl-row';root.userData.pick='bowl';
  const bowl=OBJ_03_1({detail});bowl.updateMatrixWorld(true);
  bowl.traverse(m=>{
    if(!m.isMesh)return;
    const mesh=new T.InstancedMesh(m.geometry,m.material,matrices.length);
    matrices.forEach((mat,i)=>mesh.setMatrixAt(i,mat.clone().multiply(m.matrixWorld)));
    mesh.castShadow=true;mesh.receiveShadow=true;mesh.name=m.name;root.add(mesh);
  });
  return root;
}
