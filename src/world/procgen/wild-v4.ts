import {furnish} from '../interior.ts'
import {axis,crossSections,fitsLinks,certified,type Curve} from '../passage.ts'
import {opposite,type SceneRef} from '../scene.ts'
import {firstSpace,halfDepth,halfWidth,type Deck,type Link,type Point,type Side,type Space} from '../space.ts'
import type {WildSemantic,WildNodeRole} from '../space3d/types.ts'
import {chooseLayout,code,fingerprint,stream,structure,type Signature} from './dedupe.ts'
import {promontory} from '../../../web/world/landscape.js'

type Over=NonNullable<Curve['over']>
type Arc=[number,number,number,string,string,string,Over,number] // 分叉、回口、侧岸、岸名、过跨、归口、跨越对象、相对标高
type Grammar={
  knots:[number,number][];names:string[];paths:string[];loops:Arc[];bridges:[number,Over][]
  // 主路各段的开合系数。<1 收进小径，>1 向两侧摊开冲积肩。
  cadence:number[]
  min:number;max:number;ratio:number;range:number;art:string;landmark:string;hut:string
}
export type Biome='forest'|'clay'|'slate'|'ice'|'reef'|'fen'|'ruin'|'ridge'
export type Semantic=WildSemantic & {
  biome:Biome;landmark:string;views:string[];structure:number;tortuosity:number;span:number;
  banks:number;frame:string;seed:string;retry:number
}
export type WildOptions={region?:string;serial?:number;recent?:Signature[];along?:Side;name?:string;
  exits?:{id:string;side:Side}[];retry?:number}
const frames=['hangingBranch','rockLip','rockLip','icicles','canopyEdge','reedFront','lanternFront','rockLip']
const biomes:Biome[]=['forest','clay','slate','ice','reef','fen','ruin','ridge']
const sides:Side[]=['north','east','south','west']
const round=(n:number)=>Math.round(n*1e5)/1e5+0
const dist=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z)
const at=(p:Point,side:Side,n:number):Point=>({x:p.x+n*axis[side][0]+0,y:p.y+0,z:p.z+n*axis[side][1]+0})
const extent=(d:Deck,s:Side)=>axis[s][0]?halfWidth(d):halfDepth(d)
const sign=(v:number)=>v>=0?1:-1

// 结点对 = 水平岸线的横向位移系数、垂直剖面的标高系数。每种生态有自己的分汇、折返点与过跨。
function grammar(biome:Biome,variant:number,water:number):Grammar{
  const early=variant&1,late=(variant>>1)&1,split=variant>3,bank=water%2?-1:1
  switch(biome){
    case 'forest':return {
      knots:[[0,0],[.85,.16],[-.35,.09],[-1,.31],[.6,.53],[1,.74],[0,1]],
      names:['老松岔口','双溪洄潭','盘根滩','雾杉林窗','冠下风口','树海瞭望台'],
      paths:['苔岸','倒木','盘根浅滩','杉林坡','蕨径','风根阶'],
      cadence:water<3?[1.18,.82,1.32,.8,.68,1.04]:[.76,.93,.87,1.24,1.07,.69],
      loops:[[1,3+late,bank,'泉眼','根桥','蜜色林窗','water',.42],
        ...split?[[3,5,-bank,'青蕈围','冠下栈廊','松鼠隘口','gap',.8] as Arc]:[]],
      bridges:[[2,'water']],min:4,max:9,ratio:1.25,range:.1,art:'stump',landmark:'穿云巨杉',hut:'护林人的木屋'}
    case 'clay':return {
      knots:[[0,0],[1,-.12],[-.4,-.43],[1,-.72],[-1,-1],[-.7,-.79],[.4,-.46],[0,-.28]],
      names:['峡缘岩肩','窑洞门','赭泥断口','干沟窑底','旧火道','背风坡顶','丹霞回音台'],
      paths:['红土岭','下窑阶','窑洞','峡底踏步','干河床','岩肩盘阶','风蚀梁'],
      cadence:[1.24,.78,.62,.91,1.48,.87,.72],
      loops:[[1+early,5+late,-bank,'窑顶风口','背风隧道','烟囱台','gap',-.15]],
      bridges:[[3+water%2,'gap']],min:10,max:20,ratio:1.2,range:.1,art:'spire',landmark:'熄火窑塔',hut:'看窑人小屋'}
    case 'slate':return {
      knots:[[0,0],[-.3,-.07],[-1,-.39],[.7,-.63],[1,-1],[.4,-.78],[-.9,-.51],[0,-.27]],
      names:['道岔灯','旧轨卸料台','南井下口','露采坑底','北井回转台','风井坡顶','矿钟台'],
      paths:['矿轨','绞车道','下井铁梯','回转坡','石渣坡','井栏台阶','运料架'],
      cadence:[.94,1.32,.75,1.26,1.08,.68,.85],
      loops:[[2,5,bank,'一号井','井底暗轨','二号井','track',-1],
        ...split?[[1,4+late,-bank,'废轨闸口','跨坑桁架','东卸料坪','track',-.24] as Arc]:[]],
      bridges:[[1+early,'track'],[3,'track'],[7,'gap']],min:12,max:24,ratio:1.15,range:.1,art:'barrow',landmark:'双轮井架',hut:'矿灯值班室'}
    case 'ice':return {
      knots:[[0,0],[.22,.18],[1,.3],[.35,.56],[-1,.64],[-.6,.86],[0,1]],
      names:['雪松隘口','风蚀凹地','冰裂涧','冰碛垄','凛风垭口','积雪檐'],
      paths:['冰舌侧径','冰阶','雪桥','冻溪垄','背风雪坡','雪檐阶'],
      cadence:[1.16,.76,.74,1.35,1.1,.73],
      loops:[[1+early,4+late,bank,'蓝冰湖','冰拱甬道','雪堆脊','gap',.37]],
      bridges:[[3,'gap']],min:14,max:30,ratio:1.18,range:.1,art:'spire',landmark:'垭口冰檐',hut:'避雪小屋'}
    case 'reef':return {
      knots:[[0,0],[-.4,.09],[.65,.24],[1,.11],[.36,.44],[-1,.29],[-.8,.67],[0,1]],
      names:['退潮沙嘴','潮池','白沫礁','礁背','海蚀洞','潮音岬','灯台坡顶'],
      paths:['沙颈','浅滩踏石','短栈','迎浪岩','潮沟渡','洞顶斜坡','灯台阶'],
      cadence:[.73,1.25,.8,1.36,.82,1.14,.79],
      loops:[[1,3+early,bank,'海星湾','潮池弧滩','背浪石','water',.03],[2+late,6,-bank,'鲸骨滩','湾内礁链','海洞外廊','water',.35]],
      bridges:[[2,'water'],[5,'water']],min:2,max:6,ratio:1.2,range:.12,art:'column',landmark:'守潮灯台',hut:'守潮小屋'}
    case 'fen':return {
      knots:[[0,0],[1,.15],[-.6,.36],[.25,.08],[-.9,.42],[.95,.71],[0,.6],[.35,.84],[0,1]],
      names:['沉木岔口','萤草汊','浅渡','双汊洲','斜桩埠','水柳堤','青苇岗','望楼桩台'],
      paths:['柳堤','木桩道','浅渡','苇岸堤','浮桥','水边跳板','高草坡','桩台阶'],
      cadence:[.83,.71,1.17,1.36,.8,.64,1.12,.72],
      loops:[[1,3,bank,'沉船湾','浅水渡','水车埂','water',.07],[2+early,6+late,-bank,'蓑衣渡','横渡船','灯草埠','water',.21],
        ...split?[[4,7,bank,'水鸟岗','断桩道','芦花洲','water',.56] as Arc]:[]],
      bridges:[[2,'water'],[3,'water'],[5,'water']],min:1,max:3,ratio:1.25,range:.15,art:'column',landmark:'苇海望楼',hut:'摆渡人小屋'}
    case 'ruin':return {
      knots:[[0,0],[.15,.14],[.96,.31],[-.5,.09],[-.2,.44],[-.85,.78],[0,1]],
      names:['断碑前庭','列柱门','下沉月庭','神道阶前','无火祭所','观星残台'],
      paths:['碑道','残阶','天井斜坡','裂渠石梁','偏轴祭阶','观星阶'],
      cadence:[1.36,.87,1.25,.75,1.46,.82],
      loops:[[1+early,4+late,bank,'塌墙缺口','侧廊','灰烬台','gap',.56],
        ...split?[[2,4,-bank,'荒芜神龛','月井旧渠','墓门','water',.14] as Arc]:[]],
      bridges:[[4,'water']],min:6,max:12,ratio:1.15,range:.1,art:'column',landmark:'月轮祭坛',hut:'守陵人小屋'}
    case 'ridge':return {
      knots:[[0,0],[.8,.19],[.36,.37],[-.85,.29],[.11,.6],[.92,.76],[-.51,.72],[0,1]],
      names:['下鞍','裂岩支脊','石梁关','刃脊中鞍','鹰嘴崖','云海上鞍','鹰嘴台'],
      paths:['山背','崖阶','石梁','长脊','索桥','风口','崖梯'],
      cadence:[1.13,.68,.88,1.29,.77,.65,.86],
      loops:[[2+early,5+late,bank,'下层风哨','绕崖栈道','垂链崖','gap',.25]],
      bridges:[[3,'gap'],[5,'gap']],min:15,max:35,ratio:1.18,range:.12,art:'cairn',landmark:'鹰嘴台',hut:'守桥人小屋'}
  }
}

// 前 48 个值是旧版的六次选路 × 八种扫掠重试。保留原随机流和节点顺序，
// 让已插灯的路线（包括正在坡中段的脚点）按旧剖面重放。
const contourOffset=48
// 每代最多 6 × 8 个重试码。老档显式携带重试码，连旧版侧线、塔基和路肩也原样重算。
const trailOffset=2*contourOffset
// 低苇洲的首汊改作漫水汀步。保留已生成木堤的连接、标记及路肩随机流。
const fordOffset=3*contourOffset
function contours(g:Grammar,biome:Biome,water:number):Grammar{
  const upper=water>=3
  // 只改主链控制点，不移动分支挂接序号、桥型、避难所和出口。
  switch(biome){
    case 'forest':return upper?{...g,min:7,landmark:'伐木瞭望架',
      knots:[[0,0],[.23,.42],[1,.64],[.59,.77],[-1,.58],[-.8,.49],[0,1]],
      cadence:[.73,.84,1.27,1.09,.66,.74]}:
      {...g,max:6,knots:[[0,0],[1,.27],[-.82,.04],[-1,.19],[.06,.26],[1,.82],[0,1]],
        cadence:[1.09,.67,1.38,.65,.91,1.16]}
    case 'clay':return upper?{...g,min:16,
      knots:[[0,0],[.44,-.32],[1,-.7],[-.88,-1],[-1,-.87],[.61,-.57],[.83,-.13],[0,-.17]],
      cadence:[.72,.92,1.34,1.2,.65,.71,1.16]}:
      {...g,max:14,landmark:'旧关隘残门',
        knots:[[0,0],[1,-.09],[-.97,-.25],[.31,-.18],[.92,-.57],[.17,-1],[-1,-.78],[0,-.34]],
        cadence:[1.24,.61,.77,.73,1.28,1.12,.62]}
    case 'ridge':return upper?{...g,max:24,landmark:'悬崖缆轮台',
      knots:[[0,0],[.28,.21],[1,.19],[.49,.52],[-1,.57],[-.41,.82],[.96,.64],[0,1]],
      cadence:[1.36,.82,.61,.74,1.12,1.34,.74]}:
      {...g,min:26,landmark:'石林风口',
        knots:[[0,0],[1,.32],[-.28,.57],[-1,.41],[-.51,.3],[1,.58],[.44,.93],[0,1]],
        cadence:[.79,.64,1.2,1.17,.7,.69,1.04]}
    default:return g
  }
}

// 新地貌只在初访或持本代重试码时使用。低庭前两段穿过同一个浅池，
// 高庭先绕到下一层才分汊，上层走崖隙；支链节点与下潜点仍由同一套编号派生。
function trails(g:Grammar,biome:Biome,water:number,ascent:number,skeleton:number):Grammar{
  const upper=water>=3
  switch(biome){
    case 'forest':return !upper&&g.loops.length===1?{...g,
      knots:[[0,0],[-.81,.13],[-1,.45],[.76,.27],[1,.49],[-.63,.81],[0,1]],
      cadence:[.77,.71,.91,1.1,.69,.82],bridges:[[3,'water']],
      loops:g.loops.map(([,b,s,n,p,q,o,h])=>[2,Math.max(b,4),s,n,p,q,o,h])}:g
    case 'ruin':return upper?{...g,min:9.5,
      knots:[[0,0],[.76,.22],[-1,.63],[-.65,.83],[.88,.59],[1,.71],[0,1]],
      names:['卧碑阶口','侧山门','覆苔斜庭','裂崖','祈风台','观星残台'],
      paths:['卧碑道','回山长阶','神龛前阶','断崖侧径','凌空石梁','天台阶'],
      cadence:[.74,.89,.67,1.1,.72,.93],bridges:[[5,'gap']],
      loops:g.loops.map(([a,b,s,n,p,q,o,h],i)=>i?[a,b,s,n,p,q,o,h]:[2,5,s,n,p,q,o,.93])}:
      {...g,max:8.7,landmark:'淹没的月台',
        knots:[[0,0],[.31,0],[1,0],[.57,.17],[-1,.48],[-.18,.53],[0,1]],
        names:['汐痕残柱','月沼断廊','池心洲','溢水堰','崩裂塔基','雨坛'],
        paths:['水门','断廊汀步','芦花洲','分洪渠','碎瓷堤','祭雨阶'],
        cadence:[.77,.61,1.09,.72,.63,.93],bridges:[[2,'water'],[4,'water']],
        loops:g.loops.map(([a,b,s,n,p,q,o,h],i)=>i?[a,b,s,n,p,q,o,h]:[1,b,s,'倒碑浅滩','涉水廊','渠首','water',.13])}
    case 'ice':return water%3===0?{...g,min:21,
      knots:[[0,0],[-1,.13],[-.39,.44],[.73,.61],[1,.35],[-.83,.76],[0,1]],
      cadence:[.71,.98,.74,1.12,.66,.92],bridges:[[4,'gap']]}:
      {...g,max:23,knots:[[0,0],[.49,.36],[1,.27],[-1,.32],[-.96,.62],[.14,.91],[0,1]],
        cadence:[.88,.72,1.04,.67,.89,.73]}
    // 单井回路在 2→3 下方横穿。让矿坑最低点落在过轨之后，不能把井底与上层桥面压在一起。
    case 'slate':return ascent>=2?{...g,min:18,
      knots:[[0,0],[.95,-.32],[.27,-.47],[-1,-.61],[-.48,-1],[.91,-.48],[.5,-.16],[0,-.29]],
      cadence:[.73,.82,.69,1.13,.84,.71,.92],bridges:[[1,'track'],[3,'track'],[4,'gap'],[6,'track']]}:
      !upper?{...g,max:17,landmark:'旧牵引井',
        knots:[[0,0],[.9,-.23],[.12,-.42],[-1,-.51],[-.82,-1],[.92,-.68],[.58,-.46],[0,-.21]],
        cadence:[.68,.87,.81,.73,1.14,.85,.67],bridges:[[2,'gap'],[3,'track'],[5,'track']]}:
      {...g,max:18,knots:[[0,0],[-.52,-.06],[.92,-.27],[.48,-.34],[-1,-.73],[-.71,-1],[1,-.87],[0,-.52]],
        cadence:[.79,1.1,.68,.92,.83,.66,.94]}
    // 长潮池的沙嘴退到入场桥之后，短潮池保留先走上沙脊再过湾的路径。
    case 'reef':return upper&&skeleton%2?{...g,max:4.5,
      knots:[[0,0],[-.64,.08],[1,.33],[.43,.13],[-.78,.54],[-1,.44],[.67,.73],[0,1]],
      cadence:[.81,.71,.93,.66,1.04,.82,.73],bridges:[[1,'water'],[4,'water']]}:
      upper?{...g,max:4.5,
      knots:[[0,0],[1,.12],[.69,.3],[-.91,.18],[-1,.24],[.42,.59],[.73,.84],[0,1]],
      cadence:[.69,.97,.65,1.21,.72,.66,.84],bridges:[[3,'water'],[6,'water']]}:
      {...g,min:4,knots:[[0,0],[-.71,.16],[.52,.28],[1,.56],[-.45,.39],[-.86,.76],[.69,.68],[0,1]],
        cadence:[.89,.74,.91,.65,.87,1.17,.74]}
    case 'fen':return upper?{...g,
      knots:[[0,0],[-.4,.24],[.93,.36],[.52,.54],[-1,.17],[-.7,.36],[1,.66],[.26,.83],[0,1]],
      cadence:[.73,.68,1.14,.74,1.2,.83,.91,.78],bridges:[[1,'water'],[4,'water'],[7,'water']]}:
      {...g,knots:[[0,0],[.55,.08],[-1,.15],[-.46,.36],[.98,.48],[.77,.72],[-.83,.56],[-.61,.64],[0,1]],
        cadence:[1.1,.67,.89,1.03,.62,.75,1,.71],bridges:[[2,'water'],[5,'water']]}
    // 石林一侧沿脊折回，另一侧先在两道断崖之间横渡，再经长坡切入风哨。
    case 'ridge':return !upper&&skeleton%2?{...g,
      knots:[[0,0],[-.67,.19],[1,.27],[.72,.61],[-.94,.51],[-1,.78],[.63,.73],[0,1]],
      names:['索鞍','孤岫','风哨岩','嶙石背','断峰','鹰嘴崖','鹰嘴台'],
      paths:['入鞍坡','牵索栈桥','石隙长坡','横风道','碎石陉','鹰嘴索桥','登台阶'],
      cadence:[.72,.66,1.22,.85,.93,.67,1.04],bridges:[[2,'gap'],[6,'gap']]}:g
    default:return g
  }
}

// 三列行走的侧线也是旧档的合法落脚点，原样保留。单列只占中线，可按地势
// 缩窄实际净宽。收窄不会扩大扫掠体，仍由 crossSections / certified 定义通路。
function passageWidth(nominal:number,openness:number){
  return nominal>=2.4?nominal:round(Math.max(1.22,nominal*Math.min(1,openness)))
}

function curve(a:Deck,b:Deck,side:Side,label:string,width:number,bow:number,over?:Over,reverseBend=0):Link{
  const back=opposite[side],[dx,dz]=axis[side]
  const port=(d:Deck,q:Deck,s:Side)=>{
    const out=extent(d,s),sideways=dx?halfDepth(d):halfWidth(d)
    const sx=q.x-d.x,sz=q.z-d.z,den=Math.abs(sx*dx+sz*dz)
    const shift=Math.round(Math.max(2-sideways,Math.min(sideways-2,(sz*dx-sx*dz)*out/den)))+0
    const p=at(d,s,out)
    return {...p,x:p.x-dz*shift+0,z:p.z+dx*shift+0}
  }
  const p=port(a,b,side),q=port(b,a,back),run=dist(p,q),rise=q.y-p.y
  const flat=Math.min(.32,3.05/Math.abs((q.x-p.x)*dx+(q.z-p.z)*dz))
  const n=Math.max(Math.ceil((run+Math.abs(bow)*3.2+Math.abs(reverseBend)*6.3)/.92),Math.ceil(Math.abs(rise)/(.18*(1-2*flat)))+1)
  const path=Array.from({length:n+1},(_,i)=>{
    const t=i/n,bend=bow*Math.sin(Math.PI*t)+reverseBend*Math.sin(2*Math.PI*t)
    const h=Math.max(0,Math.min(1,(t-flat)/(1-2*flat)))
    return {x:round(p.x+(q.x-p.x)*t-dz*bend),z:round(p.z+(q.z-p.z)*t+dx*bend),y:round(p.y+rise*h)}
  })
  return {kind:'curve',side,way:side,from:a.id,to:b.id,path,...(width>=2.4?{broad:true}:{}),
    curve:{width,sections:crossSections(path,width),back,label,clearance:2.55,...(over?{over}:{})}}
}

// 弧长决定冲刷和沉积，陡坡加密采样不会把一个湾切成一排锯齿。
// banks 仍是每断面左右两值，净宽以外的平缓路肩与陡岸合计，不外发完整地图。
function shapeBanks(space:Space,biome:Biome,id:string,cadence:number[]){
  for(const [index,l] of space.links.entries()){
    const c=l.curve
    if(!c||c.over)continue
    const draw=stream(id,'banks/'+l.from+'/'+l.to)
    const phase=draw(628)/100,period=9+draw(800)/100
    const wind=draw(2)?1:-1,open=cadence[index]??(.72+draw(34)/100)
    const length=l.path.reduce((n,p,i)=>i?n+dist(l.path[i-1]!,p):0,0)
    let run=0
    const banks=l.path.map((p,i)=>{
      if(i)run+=dist(l.path[i-1]!,p)
      const s=c.sections[i]!,prev=c.sections[Math.max(0,i-1)]!
      const turn=Math.max(-.5,Math.min(.5,(prev.nx*s.nz-prev.nz*s.nx)*3.2))
      const t=run/length,angle=run*Math.PI*2/period+phase
      const mouth=Math.abs(Math.cos(Math.PI*t))**8
      const bulge=Math.sin(t*Math.PI)**2,eddy=Math.cos(angle*.54)
      return [-1,1].map(side=>{
        const lee=side===wind?1:0,wave=Math.sin(angle+side*1.2)
        const ripple=.09*Math.cos(2.3*angle+side*phase)+.06*Math.sin(run*3.7+side)
        let span:number
        switch(biome){
          case 'forest':span=1.8+.7*wave+1.24*Math.max(0,eddy*side)+.46*mouth;break
          case 'clay':span=1.24+lee*(.8+1.42*bulge)+.48*wave+.57*Math.abs(eddy);break
          case 'slate':span=1.19+1.43*mouth+.91*lee*(1+Math.tanh(4*wave));break
          case 'ice':span=1.2+(1-lee)*.63+lee*(1.56+1.37*eddy)+.58*wave;break
          case 'reef':span=1.08+1.5*(1+side*eddy)*bulge+1.15*mouth+.5*wave;break
          case 'fen':span=1.4+.76*wave+2.32*Math.max(0,side*eddy)**2+.54*mouth;break
          case 'ruin':span=1.48+((t<.21||t>.71) ? .88 : .17)+lee*(wave>.3?1.07:.19);break
          case 'ridge':span=1.21+.43*wave+lee*1.46*mouth-.44*bulge+.48*Math.max(0,eddy);break
        }
        // 通往台地的最后两米收回侧向冲积，留下同一段平缓的接岸断面。
        // 仅改变净宽以外的地貌，门槛、落脚线和路标选择仍按原扫掠面。
        const k=Math.min(1,Math.max(0,(Math.min(run,length-run)-2.1)/3.5))
        const natural=Math.min(5.7,Math.max(.68,span*open-side*turn+ripple))
        const throat=.88+.22*lee+.11*wave
        return round(throat+(natural-throat)*k*k*(3-2*k))
      })
    })
    Object.assign(c,{banks})
  }
}

// 在岔道外挑一处侧台。交互碑留在可达格，真正的塔基和井架错开桥口，
// 从四个街景方向看都尽量避开进场脚点及平台中央。
function lookout(d:Deck,links:Link[],seed:number,contoured:boolean){
  const ports=links.filter(l=>l.from===d.id||l.to===d.id)
    .map(l=>l.from===d.id?l.path[0]!:l.path.at(-1)!)
  const choices=sides.flatMap((side,i)=>[0,1].map(inset=>{
    const tangent=sides[(i+1)%4]!
    const p=at(at(d,side,extent(d,side)-1),tangent,extent(d,tangent)-1-inset)
    const front=at(p,opposite[side],1)
    const tower=promontory(p,front)
    let clear=6,margin=9
    for(const l of links)for(const q of l.path)
      clear=Math.min(clear,dist(q,tower)-l.curve!.width/2)
    for(const q of [d,...ports]){
      const x=tower.x-q.x,z=tower.z-q.z
      margin=Math.min(margin,Math.abs(.972*x-.234*z),Math.abs(.234*x+.972*z))
    }
    const score=Math.min(clear,4.2)*3+Math.min(margin,5)+(tower.x<d.x?1.4:0)+
      Math.min(...ports.map(q=>dist(q,p)),3)*.5+((seed>>>(i*4))&15)*.022
    // 让坡面在侧后方收向地标，避免高物贴在来路正前方，或只露出基脚。
    const x=tower.x-d.x,z=tower.z-d.z
    const depth=.972*x-.234*z,across=Math.abs(.234*x+.972*z)
    const vista=contoured?Math.abs(depth+2.8)*.84+Math.abs(across-6.6)*.72:0
    return {p,front,score:score-vista}
  }))
  return choices.sort((a,b)=>b.score-a.score)[0]!
}

export function generateWildV4(ref:string|SceneRef,biome:Biome,ground:string,options:WildOptions={}){
  const seed=typeof ref==='string'?ref:ref.layout+'/'+ref.section
  const key=(options.region??ground)+'/'+biome
  const {index,digits}=structure('wild',key,options.serial??code(seed))
  const [skeleton,water,ascent,focus,exit]=digits
  const original=grammar(biome,skeleton,water)
  const lowFen=biome==='fen'&&water<3
  const epoch=options.retry===undefined?(lowFen?fordOffset:trailOffset):Math.floor(options.retry/contourOffset)*contourOffset
  const base=epoch===0?original:contours(original,biome,water)
  const ford=lowFen&&epoch===fordOffset
  const modern=epoch===trailOffset||ford
  const g=modern?trails(base,biome,water,ascent,skeleton):base
  const contoured=g!==original,upper=water>=3
  const frame=modern&&biome==='ruin'&&!upper?'reedFront':modern&&biome==='slate'&&ascent>=2?'archSpandrel':
    contoured&&upper?({forest:'canopyEdge',clay:'archSpandrel',ridge:'eaveCorner'} as Record<string,string>)[biome]??
    frames[biomes.indexOf(biome)]:frames[biomes.indexOf(biome)]
  const along=options.along??sides[exit%4]!,flank=sides[(sides.indexOf(along)+(exit%2?1:3))%4]!
  const basis=(u:number,v:number,y:number)=>at(at({x:0,y,z:0},along,u),flank,v)
  function candidate(attempt:number){
    const retry=options.retry===undefined?attempt:options.retry-epoch
    const id=seed+'/'+ground+'/'+biome+'/'+retry
    const roll=stream(id,'road'),height=stream(id,'height'),prop=stream(id,'prop')
    const relief=g.min+(g.max-g.min)*(.07+height(861)/1000)
    const target=g.ratio+g.range*(.22+roll(510)/1000)
    const space=firstSpace(seed,options.name??'山路入口','wild')
    space.generatorVersion=4
    const entry=space.decks[0]!
    entry.halfWidth=6;entry.halfDepth=5
    const roles:Record<string,WildNodeRole>={entry:'entry'},bridges:WildSemantic['bridges']=[]
    const last=g.knots.length-1
    // 轮换六种离场折向。首段与来路相接，出水口、上坡段与尽头的折角另行派生。
    // 八种骨架将长段分散在不同坡肩。弯心在各自的岸带内浮动，保留原生态的折返顺序和最低点。
    const course=stream(id,'course')
    const knots=g.knots.map(([v,h],i)=>{
      const bank=sign(v)
      const bend=.18*Math.sin(i*1.7+skeleton)+course(65)/100-.32
      const across=Math.abs(v)<.48?v+bend:bank*Math.max(.24,Math.abs(v)+bend)
      const pitch=(.038*(ascent-2))*Math.sin(i+ascent)
      return {
        u:i?22+roll(10)+(i===1?3:0)+(i===1+skeleton%last?7:0):0,
        v:i&&i<last?across:i?[-.32,-.17,0,.14,.26,.39][exit]!:0,
        y:round(relief*(h===0||Math.abs(h)===1?h:Math.max(-1,Math.min(1,h+pitch))))}
    })
    const minimum=4*27.2+extent(entry,along)+5
    const stretch=Math.max(0,Math.ceil(minimum-knots.slice(1,last).reduce((n,p)=>n+p.u,0)))
    knots[1+skeleton%(last-1)]!.u+=stretch
    for(let i=1;i<=last;i++)knots[i]!.u+=knots[i-1]!.u
    const node=(id:string,name:string,u:number,v:number,y:number,role:WildNodeRole,run=3+roll(2),across=4+roll(2))=>{
      const deck:Deck={id,name,...basis(u,v,round(y)),style:'wild',halfWidth:axis[along][0]?run:across,
        halfDepth:axis[along][0]?across:run,layout:{items:[],fallback:false,version:2}}
      roles[id]=role;space.decks.push(deck)
      return deck
    }
    const main=[entry,...g.names.map((name,i)=>node(biome+'-'+(i+1),name,0,0,0,
      i===last-1?'summit':i===last-2?'vista':i===0?'branch':i===1?'water':i===2?'crossing':'climb'))]
    const routeSpecs=g.paths.map((label,i)=>{
      const over=g.bridges.find(([j])=>j===i+1)?.[1]
      const nominal=round(2.15+roll(116)/100)
      // 岸肩宽窄与通行带分开。开敞的驮运段仍可错身，沟口、阶道、汀步按单列扫掠。
      const wide=g.cadence[i]!>=1&&!over
      const width=modern?round((wide?2.4:over?1.54:1.68)+.32*(nominal-2.15)):nominal
      return {label:ford&&i===1?'石滩汀步':label,over,width,bow:(.54+roll(biome==='ruin'?72:220)/100)*(roll(2)?1:-1)}
    })
    // 直接在有宽度、含门前落脚线的实路上收敛曲折度。支路长度不计入。
    const lay=(factor:number)=>{
      let length=0
      space.links=[]
      for(const [i,d] of main.entries()){
        const k=knots[i]!
        Object.assign(d,basis(k.u,Math.round(k.v*factor)+0,k.y))
        if(!i)continue
        const a=main[i-1]!,spec=routeSpecs[i-1]!
        const curl=contoured&&!spec.over&&(upper||i%2===1)
          ?sign(spec.bow)*(i%2?1:-1)*(.87+.17*((skeleton+i)%4)):0
        const link=curve(a,d,along,spec.label,spec.width,spec.bow,spec.over,curl)
        space.links.push(link)
        length+=dist(a,link.path[0]!)+dist(link.path.at(-1)!,d)
        for(let j=1;j<link.path.length;j++)length+=dist(link.path[j-1]!,link.path[j]!)
      }
      return length/dist(entry,main[last]!)
    }
    let low=0,high=58
    for(let j=0;j<10;j++){
      const f=(low+high)/2
      if(lay(f)<target)low=f
      else high=f
    }
    const tortuosity=lay(high)
    for(const k of knots)k.v=round(k.v*high)
    const link=(a:Deck,b:Deck,s:Side,label:string,over?:Over)=>{
      space.links.push(curve(a,b,s,label,round(1.55+roll(70)/100),sign(roll(2)-.5)*(.55+roll(70)/100),over))
    }
    for(const [j,[start,end,dir,near,name,far,over,h]] of g.loops.entries()){
      const side=dir>0?flank:opposite[flank]
      const pa=knots[start]!,pb=knots[end]!
      const edge=Math.max(...knots.slice(start,end+1).map(p=>p.v*dir))+19+water*1.5+roll(8)
      const base=dir*edge,level=h*relief
      const branch=(suffix:string,text:string,u:number,v:number,y:number,role:WildNodeRole)=>
        node(biome+'-'+j+'-'+suffix,text,u,Math.round(v),y,role,3,3)
      // 井底暗轨从第三段运料架下返回，双井一侧各一口。过轨净空由连接件扫掠验证。
      if(biome==='slate'&&g.loops.length===1){
        const mouth=Math.round((pa.u+knots[start+1]!.u)/2)
        const bottom=Math.min(...knots.slice(start,end+1).map(p=>p.v*dir))-21
        const a=branch('spur',near,pa.u,base,level,'branch')
        const drift=branch('adit','吊轨下的矿口',mouth,base,level,'climb')
        const floor=branch('trench','泄水井底',mouth,dir*bottom,level,'crossing')
        const b=branch('rejoin',far,pb.u,dir*(bottom-4),level,'return')
        link(main[start]!,a,side,near);link(a,drift,along,'井壁矿道')
        link(drift,floor,opposite[side],name)
        link(floor,b,along,'排水槽');link(b,main[end]!,side,'通风竖井')
        continue
      }
      const skew=biome==='ruin'?1:biome==='fen'?4:3
      const a=branch('spur',near,pa.u+roll(skew*2+1)-skew,base,(pa.y+level)/2,'branch')
      const b=branch('rejoin',far,pb.u+roll(skew*2+1)-skew,base+dir*(roll(10)-4),(pb.y+level)/2,'return')
      roles[main[start]!.id]='branch'
      link(main[start]!,a,side,near,ford&&start===1?'water':undefined)
      if(pb.u-pa.u>45&&((skeleton+j)%3!==0||biome==='slate')){
        const c=branch('lookout',name+'中台',Math.round((pa.u+pb.u)/2),base+dir*(8+roll(13)),level,'crossing')
        link(a,c,along,name,over);link(c,b,along,far)
      }else link(a,b,along,name,over)
      link(b,main[end]!,opposite[side],biome==='ridge'?'垂链崖梯':far)
    }
    const hutSide=exit<3?flank:opposite[flank],summit=main[last]!
    const door=opposite[hutSide],[dx,dz]=axis[door]
    const layout=furnish(id+'/hut',{furniture:['chest','basket','stool','barrel'],rules:[]},[[4+4*dx,3+3*dz]])??
      furnish(id+'/hut-short',{furniture:['chest'],rules:[]},[[4+4*dx,3+3*dz]])
    if(!layout)throw new Error('山屋门前缺少落脚点')
    const hut:Deck={...at(summit,hutSide,16+exit),id:'hut',name:g.hut,style:'timber',layout}
    roles.hut='refuge';space.decks.push(hut)
    link(summit,hut,hutSide,'屋前石径')
    space.covers=[{...at(hut,along,0),y:round(hut.y+3.06),kind:'roof',width:9,depth:7}]
    const landmark=main[2+focus]!
    roles[landmark.id]='landmark'
    for(const d of new Set([main[1]!,main[2]!,main[3]!,landmark,main[last-1]!])){
      const post=ford&&d===main[1]
      const corner=at(at(d,along,(prop(2)?2:-2)*(post?-1:1)),flank,prop(2)?2:-2)
      const {p,front}=d===landmark?lookout(d,space.links,code(id),contoured):{
        p:corner,front:at(corner,flank,(corner.z-d.z)*axis[flank][1]+(corner.x-d.x)*axis[flank][0]>0?-1:1)}
      d.marks=[{...p,role:'landmark',name:d===landmark?g.landmark:d.name+'路标',art:d===landmark?g.art:post?'stump':'cairn',front}]
    }
    // 先按旧版的完整包络选路标和交互正面，避免重建旧档时路标换角。
    // 实际净宽再同时写入扫掠断面和遮雨面，不改变中线、侧道或寻路格。
    for(const [i,l] of space.links.entries()){
      const c=l.curve!
      const branch=c.over ? .9 : (biome==='ridge'||biome==='fen') ? .76 : biome==='ruin'?1:.87
      const width=passageWidth(c.width,g.cadence[i]??branch)
      if(width!==c.width){
        c.width=width
        c.sections=crossSections(l.path,width)
      }
      if(!c.over)continue
      bridges.push({node:l.to,over:c.over})
      const p=l.path[Math.floor(l.path.length/2)]!
      space.covers.push({...p,width,depth:width,kind:'bridge'})
    }
    const used=new Set<string>()
    for(const {id,side} of options.exits??[]){
      const tangent=sides[(1+sides.indexOf(side))%4]!
      const foot=[2,-2,3,-3,4,-4,1,-1].map(n=>at(at(entry,side,extent(entry,side)),tangent,n))
        .find(p=>!used.has(p.x+','+p.z)&&!space.links.some(l=>l.from==='entry'&&dist(l.path[0]!,p)<.6))
      if(!foot)throw new Error('野地入口已满')
      used.add(foot.x+','+foot.z)
      ;(space.portals??={})[id]={deck:'entry',foot,facing:opposite[side]}
    }
    const ids=main.map(d=>d.id),peak=ids[last-1]!
    const semantic:Semantic={biome,main:ids,roles,bridges,legacy:{entry:'entry',fork:ids[1]!,creek:ids[2]!,bank:ids[3]!,
      ridge:ids[last-2]!,peak,summit:summit.id},dungeon:{boss:peak,down:summit.id},
      landmark:landmark.id,views:[ids[1]!,landmark.id,ids[last-(focus===last-3?0:1)]!],
      structure:index,tortuosity,span:knots[last-1]!.u-extent(entry,along)-extent(main[last-1]!,along),
      banks:water,frame:'nature.foregroundFrame.'+frame,seed,retry:retry+epoch}
    space.semantic=semantic
    const ord=new Map(space.decks.map((d,i)=>[d.id,i]))
    // 指纹含有分汊、攀升和换岸的实际动作顺序，连续踏步不写进历史。
    const fp=fingerprint({nodes:space.decks,edges:space.links.map(l=>[ord.get(l.from)!,ord.get(l.to)!]),crossings:bridges.length,
      angles:space.links.map(l=>Math.atan2(l.path.at(-1)!.z-l.path[0]!.z,l.path.at(-1)!.x-l.path[0]!.x)),
      route:[entry,...space.links.slice(0,last).flatMap((l,i)=>[...l.path,main[i+1]!])],
      actions:space.links.slice(0,last).flatMap((l,i)=>{
        const turn=(knots[i+1]!.v-knots[i]!.v)*sign(knots[1]!.v),h=main[i+1]!.y-main[i]!.y
        const branches=space.links.slice(last).filter(q=>q.from===l.from||q.to===l.from)
        // 两端同样左转，沿右崖绕到桥头与沿左岸直切是不同走法。读实际弯腹相对弦线的
        // 偏距，按第一弯统一镜像；不拿名称、种子或重试次数区分路线。
        const a=l.path[0]!,b=l.path.at(-1)!,mid=l.path[Math.floor(l.path.length/2)]!
        const offset=((b.x-a.x)*(mid.z-a.z)-(b.z-a.z)*(mid.x-a.x))/dist(a,b)
        const bend=modern&&Math.abs(offset)>.82?[offset*sign(knots[1]!.v)*(exit%2?1:-1)>0?'绕外岸':'切内弯']:[]
        return [...branches.map(q=>q.from===l.from?'分汊':'汇流'),...bend,l.curve!.over?'跨越':l.curve!.width<2.6?'窄径':'宽道',Math.abs(turn)<9?'直行':Math.abs(turn)>22?'折返':turn>0?'左转':'右转',
          Math.abs(h)<.35?'平进':h>0?'上攀':'下行',roles[l.to]==='landmark'?'望标':roles[l.from]==='branch'?'分汊':l.path.length>=34?'长坡':'回进']
      })})
    return {space,semantic,fingerprint:fp,generatorVersion:4 as const}
  }
  return chooseLayout(options.retry===undefined?options.recent??[]:[],attempt=>{
    for(let shape=0;shape<8;shape++){
      const result=candidate(attempt+shape*6)
      if(result.semantic.tortuosity>=g.ratio&&result.semantic.tortuosity<=g.ratio+g.range&&
        result.space.links.every(certified)&&fitsLinks(result.space.links)){
        shapeBanks(result.space,biome,seed+'/'+result.semantic.retry,g.cadence)
        return result
      }
      if(options.retry!==undefined)break
    }
    throw Error('曲线扫掠与相邻崖岸净空不足')
  })
}
