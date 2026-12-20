// B6923 的同场试装。仅用本批具名模型，以真实挂点对接，不附送地图或玩法。
import {T,PI,create,set,sockets,pose,dock,bounds,add,keys,seq} from './core.mjs'
import {Bench} from './bench.mjs'
import {bench} from './forms.mjs'
function group(name){const root=new T.Group();root.name=name;return root}
export function put(parent,id,p=[0,0,0],angle=0,state={},name=id){
  const g=pose(create(id,state),p,angle);g.name=name;parent.add(g);return g
}
export function attach(base,host,sock,id,key='base',angle=0,state={},name=id){
  const target=sockets(host,true)[sock]
  if(!target)throw Error('缺 '+host.name+'.'+sock)
  const g=create(id,state)
  dock(g,key,target.p,angle);g.name=name;base.add(g)
  ;(base.userData.connections??=[]).push([host.name,sock,name,key])
  return g
}
export function tableLayout(width=2){
  if(width!==2&&width!==1.6)throw RangeError('本批实测两档桌宽 2、1.6')
  const x=width/2
  const joints=[
    [-x+.314,.82,.183],[-x+.231,.82,-.239],
    [x-.246,.82,-.23],[x-.171,.82,.232]
  ]
  const root=group('HME_15')
  root.userData.width=width
  root.userData.bowl=[.14,.82,.144]
  joints.forEach((p,i)=>put(root,'HME_15_'+(i+1),p))
  return root
}
// OBJ-01 与 OBJ-03 v1 实尺装配规；仅供试验台，不冒充前置的资源导出。
export function tableProof(width){
  const root=tableLayout(width)
  const s=new Bench()
  bench(s,width-.03,.97,.82)
  s.lathe(.14,.82,.144,[[0,.017,'foot'],[.078,.014],[.085,0],[.099,0],[.107,.031,'bone'],[.158,.049],[.211,.11],[.239,.153],[.247,.17,'honey'],[.242,.182,'milk'],[.234,.1856],[.221,.156],[.18,.098],[.119,.058],[.064,.048],[0,.047]],28)
  const q=s.finish();q.name='fit-gauge';root.add(q);return root
}
export function crane({yaw=.5,lower=.39,net=true}={}){
  const root=group('DOC_03'),base=put(root,'DOC_03_2',[0,0,0],0,{winch:lower})
  const arm=attach(root,base,'slew','DOC_03_1','slew',0,{yaw,lower})
  const block=attach(root,arm,'block','DOC_03_3','block',75-yaw*150,{spin:lower})
  // 回转导索位于臂外，沿止推环到滑轮，不把同一绳端留在两个坐标系中。
  const start=sockets(base,true).rope.p,centre=sockets(base,true).slew.p,end=sockets(arm,true).takeUp.p
  const link=new Bench(),a=(yaw-.5)*5*PI/6
  const path=seq(9,i=>[centre[0]+.368*Math.sin(a*i/8),start[1]+.151+.343*i/8,centre[2]+.368*Math.cos(a*i/8)])
  link.tube('hemp',[start,...path,end],.02)
  const guide=link.finish();guide.name='feed';root.add(guide)
  if(net)attach(root,block,'hook','DOC_03_4','hang',75-yaw*150)
  for(const e of [-1,1])attach(root,base,'stop'+e,'DOC_03_5','stop',-75*e+(e<0?180:0),{},'limit'+e)
  return root
}
export function warehouse(){
  const root=group('DOC_04')
  const stage=dock(create('DOC_04_2'),'threshold',[0,3.6,0]);root.add(stage)
  attach(root,stage,'end','DOC_04_3','high')
  root.add(dock(create('DOC_04_1'),'hang',[0,5.908,1.454]))
  root.add(dock(create('DOC_04_4'),'wall',[.477,4.659,0]))
  return root
}
export function beacon({lit=false,sector=1}={}){
  const g=group('DOC_13')
  // 环台为独立建筑套口；本组合只试装信号机构。
  const lens=put(g,'DOC_13_1')
  const p=sockets(lens,true).focus.p
  g.add(dock(create('DOC_13_3'),'focus',[0,p[1],p[2]-.086]))
  g.add(dock(create('DOC_13_4'), 'focus',[0,p[1],p[2]+.188]))
  set(lens,{lit:lit&&sector>0});set(g.getObjectByName('DOC_13_4'),{sector})
  return g
}
export function skiff({seats=true,sweep=.5,right=true}={}){
  const root=group('DOC_05'),hull=put(root,'DOC_05_1')
  if(seats)for(const key of ['seatA','seatB'])attach(root,hull,key,'DOC_05_2','seat',0,{},key)
  const oarlock=attach(root,hull,right?'gunwaleR':'gunwaleL','DOC_05_4','gunwale',0,{sweep})
  attach(root,oarlock,'lock','DOC_05_3','lock',(right?0:180)-(sweep-.5)*1.294*180/PI)
  return root
}
export function lighter({canopy=true,hatch=true,steer=.52}={}){
  const g=group('DOC_06'),hull=put(g,'DOC_06_1')
  if(hatch)attach(g,hull,'hatch','DOC_06_2','hatch')
  if(canopy)attach(g,hull,'canopy','DOC_06_3','canopy')
  attach(g,hull,'tiller','DOC_06_4','tiller',0,{steer})
  return g
}
export function ship({bays=1,furl=false,rig=true}={}){
  if(!Number.isInteger(bays)||bays<1)throw RangeError('至少一个中段')
  const g=group('DOC_07+08'),aft=put(g,'DOC_07_3')
  let last=aft,mid
  for(let i=0;i<bays;i++){
    last=attach(g,last,'fore','DOC_07_2','aft',0,{},'bay'+i)
    if(i===Math.floor(bays/2))mid=last
    attach(g,last,'rib','DOC_07_4','rib',0,{},'rib'+i)
  }
  attach(g,last,'fore','DOC_07_1','aft')
  if(rig){
    const mast=attach(g,mid,'mast','DOC_08_1','step')
    const yard=attach(g,mast,'yard','DOC_08_2','yard',-90)
    const sail=attach(g,yard,'head',furl?'DOC_08_3':'DOC_08_4','head',-90)
    const ladder=attach(g,mast,'ladder','DOC_08_5','hang',90)
    for(const e of [-1,1]){
      g.userData.connections.push([mast.name,'lift'+e,yard.name,'lift'+e],[mast.name,'eye'+e,ladder.name,'eye'+e])
      for(const k of [-1,1]){
        const pin='stay'+e*.771+':'+k
        g.userData.connections.push([mid.name,pin,mast.name,pin])
      }
    }
    for(let i=0;i<7;i++)g.userData.connections.push([yard.name,'tie'+i,sail.name,'tie'+i])
  }
  const c=bounds(g).getCenter(new T.Vector3())
  for(const o of g.children){o.position.x-=c.x;o.position.z-=c.z}
  return g
}
export function nursery(swing=.5){
  const g=group('HME_26'),u=put(g,'HME_26_1',[0,0,0],0,{swing})
  attach(g,u,'cradle','HME_26_2','cradle')
  return g
}
export function wash(){
  const g=group('HME_11'),u=put(g,'HME_11_1')
  attach(g,u,'basin','HME_11_2')
  attach(g,u,'pitcher','HME_11_3')
  return g
}
export function tub(water=true){
  const g=group('CIV_22'),u=put(g,'CIV_22_1',[0,0,0],0,{water})
  if(water)attach(g,u,'waterline','CIV_24_3')
  return g
}
export function mould(){
  const g=group('MIN_10')
  const u=put(g,'MIN_10_1')
  const f=attach(g,u,'flask','MIN_11_1','base',0,{cope:.7})
  attach(g,f,'split','MIN_12_2','split')
  return g
}
export function tubeBench(){
  const g=group('MIN_25'),u=put(g,'MIN_25_4')
  const pipe=attach(g,u,'left','MIN_27_3','in')
  g.userData.connections.push([u.name,'right',pipe.name,'out'])
  return g
}
export function lanternKit(){
  const g=group('MIN_31'),u=put(g,'MIN_31_1')
  const cage=attach(g,u,'work','MIN_33_1')
  attach(g,cage,'seat','MIN_33_2','seat')
  attach(g,u,'shade','MIN_32_4')
  return g
}
// 19 道工作台同场样例，工具与物料均保留可单取根。
const recipes={
  MIN_10:mould,MIN_13:['2','MIN_14_1',{},{}],MIN_16:['4','MIN_18_1',{},{}],
  MIN_19:['3',null,{},{}],MIN_22:['4','MIN_23_4',{turn:.47},{},'driverHub','square'],
  MIN_25:tubeBench,MIN_31:lanternKit,MIN_34:['1',null,{needle:.69}],
  CIV_25:['1','CIV_27_2'],CIV_31:['4','CIV_33_1'],CIV_43:['1',null,{lift:.637,swivel:.964}],
  CIV_13:['1','CIV_14_2'],CIV_16:['3','CIV_17_1'],CIV_22:()=>tub(true),
  CIV_28:['1','CIV_30_2'],CIV_34:['2','CIV_36_1'],CIV_37:['1',null,{draft:.87}],
  CIV_40:['4','CIV_41_1'],CIV_46:['1','CIV_48_4']
}
export const workIds=Object.keys(recipes)
export function working(code){
  const plan=recipes[code]
  if(typeof plan==='function')return plan()
  const [i,part,baseState={},itemState={},point='work',item='base']=plan
  const g=group(code)
  const p=put(g,code+'_'+i,[0,0,0],0,baseState)
  if(part)attach(g,p,point,part,item,0,itemState)
  return g
}
export const groups={crane,warehouse,beacon,skiff,lighter,ship,nursery,wash,tub,mould,tubeBench,lanternKit}

export function kitchen(){
  const root=group('HME_17')
  for(const [i,id] of ['HME_17_1','HME_17_2','HME_17_3','HME_17_5'].entries()){
    const h=dock(create('HME_17_4'),'wall',[[-.982,-.219,.466,.961][i],1.95,0])
    h.name='hook'+i;root.add(h)
    attach(root,h,'hang',id,'hook')
  }
  return root
}
export function steam(){
  const root=group('MIN_34')
  let last=put(root,'MIN_34_1')
  for(const id of ['MIN_34_2','MIN_34_4','MIN_34_3'])last=attach(root,last,'out',id,'in')
  return root
}
export function wheelSet(){
  const root=group('MIN_16'),machine=put(root,'MIN_16_1')
  for(const side of ['L','R'])attach(root,machine,'adjust'+side,'MIN_17_1','wheelHub',side==='R'?180:0,{},'wheel'+side)
  return root
}
export function dip(lift=1){
  const root=group('CIV_31'),arm=put(root,'CIV_31_2',[0,0,0],0,{lift})
  attach(root,arm,'wickRack','CIV_33_2','rod')
  return root
}
export function wrench(turn=.5){
  const root=group('MIN_35'),valve=put(root,'MIN_35_2',[0,0,0],0,{turn})
  attach(root,valve,'cap','MIN_35_4','seat',-180*turn)
  return root
}
