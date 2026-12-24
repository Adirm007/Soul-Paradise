// 房间以门槛为局部原点。u 沿门墙，v 向里，所有可操作点仍落在原来的一米步行格上。
// 仅生成数值和资产键。导航、镜头、桌饰与渲染都使用同一套板边和梯级。
import { interiorBriefs, roomEquipment, roomSets, type InteriorBrief } from './interior-data-v4.ts'
import type { Connection, InteriorPlanV4, InteriorSlab, Ring, V3 } from './types.ts'
import { foot, type Bounds, type Interior, type Owner, type RoomSolid, type RoomSurface, type WorkFace } from '../cities/types.ts'
import { primaryRoomId, hookIdForRoom } from '../contracts.ts'

const briefs = new Map(interiorBriefs.map(a=>[a.id,a]))
type Inn = [number,number,string,number[],string,string[]]
const inns:Record<string,Inn>={
  N01:[16,13,'S-3',[0,3.2],'granary-court',['共食长桌','卸包寄存台','谷仓门','大灶','二层客房']],
  N02:[15,12,'W+2',[0,-.9,3.2],'wharf-switchback',['斜岸吧台','湿靴架','缆具','临水窗座','临港客房']],
  N03:[14,13,'N-2',[0,1.2,3.6],'windbreak-alcoves',['中央炉火','挡风门斗','烘具','两翼床龛','窄阁通铺']],
  N04:[13,12,'E+1',[0,-.9,1.2,3.6],'wash-rail',['值班柜台','洗尘池','轨场餐桌','轮班床']],
  N05:[15,15,'S0',[0,1.8,3.6],'tree-well',['树干吧台','茶席','吊床','绕干弧廊']],
  N06:[13,11,'W-1',[0,.6,3],'arch-band',['乐台','临窗餐桌','拱腹接待台','卧龛']],
  N07:[12,14,'N+1',[0,-1.8,2.8],'counterweight-shaft',['工具寄存台','配重架','下沉饭厅','井壁通铺']],
  N08:[11,16,'S+2',[0,.45,-.9,3.2],'garden-onsen',['座敷茶席','更衣柜','脱履台','露天温泉浴池','榻榻米客房']],
  N09:[14,14,'E0',[0,2.4],'stilt-hearth',['中央火塘','栈道寄存处','餐桌','吊床']],
  N10:[12,12,'W+2',[0,-3,3],'rock-window',['石窗炉火','岩凹登记台','凿岩卧龛','峡谷窗座']],
  N11:[13,13,'S-1',[0,3,6],'spiral-lantern',['灯芯烛台','灯油桶','扇形客房','卧床']],
  N12:[18,14,'S+3',[0,.9,3.6],'gatehouse-court',['马具寄存台','马厩','货架','门楼饭堂','卧床']]
}
function hash(s:string){
  let v=2166136261
  for(const c of s)v=Math.imul(v^c.charCodeAt(0),16777619)
  return v>>>0
}
const clamp=(n:number,a:number,b:number)=>Math.min(b,Math.max(a,n))
const round=(v:number)=>Math.round(v*1e5)/1e5+0

// 扩街、随机聚落和增补门牌沿用同一族谱。分配不依赖访问顺序。
const shells=interiorBriefs.filter(b=>b.family&&!b.feature)
const townUse:Record<string,string[]>={
  meal:['canteenLong','hearthHall','noodleBar'],tavern:['hearthHall','dicePit'],bath:['bathTiered'],
  onsen:['bathTiered'],station:['ticketBooth'],clinic:['clinicBay'],hospital:['clinicBay'],
  school:['studyCarrels'],temple:['chapelSmall','shrineNiche'],shop_herbs:['apothecary'],
  workshop:['forgeHearth','pressLine'],post:['postSorting'],press:['pressRoom'],theater:['stageSmall'],
  shellWarehouse:['storeStack','yardShed','freightShed'],shellWorkshop:['machineTower','forgeHearth'],
  shellOffice:['deskScreen','briefing'],shellResidence:['hearthHall','teahouseRaised']
}
export function interiorBrief(place:Owner & {innTopology?:string;interiorTopology?:string}):InteriorBrief {
  const fixed=briefs.get(place.id)
  if(fixed)return fixed
  const seed=hash(place.id),home='tier' in place
  const services=home?[]:[...place.facilities,place.shellKit??'']
  const code=place.innTopology??place.interiorTopology??(services.includes('inn')?Object.keys(inns)[seed%12]:undefined)
  if(code&&inns[code]){
    const [w,d,entry,levels,topology,clusters]=inns[code]
    return {id:place.id,family:code,size:[w+seed%5*.5,d+(seed>>>4)%5*.5],entry,levels,topology,clusters,
      focal:clusters[0]!,source:'settlement'}
  }
  if(home)return {id:place.id,size:[14,15],entry:'S+1',levels:[0,3.2],topology:'studio-loft',
    clusters:['起居餐桌','书桌','炉火','床龛'],focal:'起居厅',source:'settlement'}
  const variants=services.map(k=>townUse[k]).find(Boolean)??['cornerL','splitShop','islandShop','counterFront','deepAisle']
  const pool=shells.filter(b=>b.family===variants[seed%variants.length])
  const sample=pool[(seed>>>9)%pool.length]!
  const transverse=sample.entry[0]==='W'||sample.entry[0]==='E'
  const wall=(transverse?['W','E']:['S','N'])[(seed>>>14)%2]!
  const span=sample.size[transverse?1:0],half=Math.floor((span-1.5)/2)
  const entry=wall+String(((seed>>>16)%(2*half+1))-half)
  return {...sample,id:place.id,entry,size:[sample.size[0]+(seed>>>3)%6*.5,sample.size[1]+(seed>>>7)%6*.5],
    clusters:sample.clusters.slice(0,-1),focal:place.name,source:'settlement'}
}

function frame(b:InteriorBrief){
  const wall=b.entry[0] as InteriorPlanV4['door']['wall'],swap=wall==='E'||wall==='W'
  const w=b.size[+swap]!,d=b.size[+!swap]!,sign=wall==='S'||wall==='E'?1:-1
  const A=Math.floor((w-.9)/2),L=2*Math.floor((d-.9)/2)
  const p=(u:number,v:number,y=0)=>{
    // 朝北或朝西时中心线会算出 -0。把梯口、门和步行格统一为同一个零坐标。
    const along=sign*(L/2-v)+0
    return swap?foot(along,y,u+0):foot(u+0,y,along)
  }
  const uv=({x,z}:V3)=>[swap?z:x,L/2-sign*(swap?x:z)] as const
  const offset=Number(b.entry.slice(1)),entry=clamp(offset,-A,A)
  const facing={S:Math.PI,E:-Math.PI/2,W:Math.PI/2,N:0}[wall]
  const door={inside:p(entry,0),facing,wall,offset}
  const left=-w/2,right=w/2,near=(L-d)/2,far=(L+d)/2
  function rect(u0:number,u1:number,v0:number,v1:number){
    const a=p(u0,v0),b=p(u1,v1)
    return {x0:Math.min(a.x,b.x),x1:Math.max(a.x,b.x),z0:Math.min(a.z,b.z),z1:Math.max(a.z,b.z)}
  }
  return {wall,A,L,p,uv,door,entry,rect,left,right,near,far}
}
export const interiorDoorV4=(place:Owner)=>frame(interiorBrief(place)).door.inside

function ring({x0,x1,z0,z1}:Bounds):Ring{
  return [{x:x0,z:z0},{x:x1,z:z0},{x:x1,z:z1},{x:x0,z:z1}]
}
export function rectOf(r:Ring):Bounds{
  const a=r[0]!,b=r[2]!
  return {x0:a.x,x1:b.x,z0:a.z,z1:b.z}
}
function box(x:number,z:number,w:number,d:number):Bounds{
  return {x0:x-w/2,x1:x+w/2,z0:z-d/2,z1:z+d/2}
}
const contains=(r:Bounds,p:V3,m=0)=>p.x>=r.x0+m&&p.x<=r.x1-m&&p.z>=r.z0+m&&p.z<=r.z1-m
const intersects=(a:Bounds,b:Bounds,g=0)=>a.x1+g>b.x0&&b.x1+g>a.x0&&a.z1+g>b.z0&&b.z1+g>a.z0
function solid(b:Bounds,y:number,kind:RoomSolid['kind'],source:string):RoomSolid{
  return {...foot((b.x0+b.x1)/2,y,(b.z0+b.z1)/2),kind,source,halfX:(b.x1-b.x0)/2,halfZ:(b.z1-b.z0)/2}
}
type Level=RoomSurface & {slabId:string; cuts:Bounds[]}
const width=(b:Bounds)=>b.x1-b.x0,depth=(b:Bounds)=>b.z1-b.z0
const same=(a:V3,b:V3)=>a.x===b.x&&a.y===b.y&&a.z===b.z
type FramePart = {
  asset:string; at:V3; height:number; slab:string; floor:number; group:'beam'|'fixture'; drop:number; anchor?:number
}
type Plan=Omit<InteriorPlanV4,'framing'|'clusters'> & {
  source:string; focal:string; motifs:string[]; fingerprint:string
  framing:FramePart[]
  clusters:(InteriorPlanV4['clusters'][number]&{feature?:keyof typeof roomEquipment})[]
}
type Room=Omit<Interior,'planV4'|'surfaces'> & {planV4:Plan; surfaces:Level[]}
const signs=[-1,1]
type Space=ReturnType<typeof frame>

// 同一段的端点和每一级共用同一条脚线。平段补足整米格差，长跑在第 16 级前折返。
function flight(plan:Plan,from:InteriorSlab,to:InteriorSlab,nodes:V3[],runs:Bounds[],kind:Connection['kind'],w:number) {
  const dy=to.y-from.y, count=Math.round(Math.abs(dy)/.168), riser=Math.abs(dy)/count
  const path=[nodes[0]!],pads:NonNullable<Connection['landings']>=[]
  let advanced=0
  function walk(a:V3,b:V3,n:number){
    for(let j=1;j<=n;j++)path.push(foot(round(a.x+(b.x-a.x)*j/n),round(a.y+(b.y-a.y)*j/n),round(a.z+(b.z-a.z)*j/n)))
  }
  let tread=.3
  for(let i=1;i<nodes.length;i++){
    const a=path.at(-1)!,b=nodes[i]!,len=Math.hypot(a.x-b.x,a.z-b.z)
    const dx=(b.x-a.x)/len,dz=(b.z-a.z)/len
    if(i%2===0){
      walk(a,{...b,y:a.y},Math.ceil(len/.5))
      pads.push({at:foot((b.x+a.x)/2,a.y,(b.z+a.z)/2),size:{x:Math.max(1.2,Math.abs(b.x-a.x)+w),z:Math.max(1.2,Math.abs(b.z-a.z)+w)}})
      const pad=pads.at(-1)!
      runs.push(box(pad.at.x,pad.at.z,pad.size.x,pad.size.z))
      continue
    }
    const n=Math.round(count*(i+1)/nodes.length)-advanced
    advanced+=n
    const y=advanced===count?to.y:round(from.y+dy*advanced/count)
    tread=clamp(len/n,.28,.32)
    const spare=Math.max(0,len-n*tread)
    // 转弯处留水平踏面，避免内侧踏鼻重叠。
    const start=i>1?spare:0
    if(start>.0001)walk(a,foot(a.x+dx*start,a.y,a.z+dz*start),Math.ceil(start/.5))
    const end=foot(b.x-dx*(spare-start),y,b.z-dz*(spare-start))
    walk(path.at(-1)!,end,n)
    if(spare-start>.0001)walk(path.at(-1)!,{...b,y},Math.ceil(spare/.5))
    runs.push(box((a.x+b.x)/2,(a.z+b.z)/2,dx?len:w,dz?len:w))
  }
  const s:Connection={id:plan.id+'.stair.'+plan.stairs.length,kind,width:w,
    from:{surface:from.id,at:path[0]!},to:{surface:to.id,at:path.at(-1)!},
    centerline:path,steps:{riser,tread,anchors:path},landings:pads,clearance:2.2}
  plan.stairs.push(s)
  return {kind:(dy<0?'cellar':kind==='straight'?'wing':kind==='dogleg'?'elbow':'return') as Interior['stairs'][number]['kind'],
    from:from.floor,to:to.floor,width:w,path,runs}
}

// 自楼梯对侧量取挑空宽度，纵向从门墙量起。临港靠窗留一排座，工班沿梁，
// 驿站饭堂压在门楼上，双院二层用不同长度的观景廊。
const galleries:Record<string,[number,number,number,number]>={
  wheatlamp_inn:[0,.69,0,.49],tidewatch_inn:[.24,.57,.15,.69],
  frostlamp_inn:[.16,.63,.27,.71],ember_inn:[.26,.65,.44,1],
  branchrest_inn:[.18,.69,.19,.75],fogmoor_inn:[0,.38,.36,.72],
  stonewindow_inn:[0,.63,0,.62],ledge_bunkhouse:[.18,.58,0,.35],
  steam_rest_inn:[0,.53,.35,1],hammock_loft:[.2,.62,.24,.76],
  gorge_coach_inn:[0,.44,0,.56],surface_wayfarer_inn:[.28,.52,.18,.8],
  station_ticket_inn:[0,.34,0,.73],ryokan_moon:[.23,.59,.19,.6],ryokan_cedar:[0,.57,.51,1],
  N01:[.16,.62,.23,.7],N02:[0,.52,0,.62],N03:[.28,.65,0,.58],N04:[0,.56,.53,1],
  N05:[.2,.67,.23,.8],N06:[0,.39,.26,1],N07:[.24,.6,.33,.74],N08:[0,.61,.12,.56],
  N09:[.13,.64,.31,.71],N10:[0,.66,0,.63],N12:[.19,.72,.47,1]
}

// 旅舍楼梯的首跑相对于门厅进深的位置、上行方向和转台横跨格数。
// 大堂留给登记和用餐，岩壁、沿岸和锅炉井的梯段靠采光面折回。
const lodgeFlights:Record<string,[number,1|-1,number]>={
  wheatlamp_inn:[.82,-1,2],tidewatch_inn:[.18,1,3],frostlamp_inn:[.36,-1,2],
  ember_inn:[.64,1,3],branchrest_inn:[.72,-1,2],fogmoor_inn:[.45,1,2],
  stonewindow_inn:[.91,1,2],ledge_bunkhouse:[.12,-1,2],steam_rest_inn:[.74,-1,2],
  hammock_loft:[.24,1,2],gorge_coach_inn:[.92,-1,2],surface_wayfarer_inn:[.16,1,2],
  station_ticket_inn:[.58,-1,2],ryokan_moon:[.73,1,2],ryokan_cedar:[.08,-1,2],
  N01:[.8,1,2],N02:[.28,-1,2],N03:[.62,1,2],N04:[.2,1,2],N05:[.95,-1,2],
  N06:[.52,-1,2],N07:[.86,1,2],N08:[.38,1,2],N09:[.63,-1,2],N10:[.72,-1,2],
  N12:[.16,-1,2]
}

// 一层内的连续台阶切开地坪。可站人的上层才允许跨过下层，净高不足处留洞。
function structure(room:Room,b:InteriorBrief,f:Space,seed:number){
  const plan=room.planV4,{A,L,entry,p,near,far,left,right,rect}=f
  const levels=[...b.levels].sort((a,b)=>a-b),ground=levels.indexOf(0)
  const back=rect(left,right,near,far)
  const add=(area:Bounds,y:number,kind:InteriorSlab['kind'])=>{
    const floor=levels.indexOf(y)-ground,id=plan.id+'.slab.'+floor
    const slab={id,y,floor,kind,outline:ring(area),holes:[] as Ring[]}
    plan.slabs.push(slab)
    const surface:Level={...area,floor,y,slabId:id,cuts:[]}
    room.surfaces.push(surface)
    return slab
  }
  function cut(slab:InteriorSlab,area:Bounds){
    const s=room.surfaces.find(q=>q.floor===slab.floor)!
    const r={x0:Math.max(s.x0,area.x0),x1:Math.min(s.x1,area.x1),z0:Math.max(s.z0,area.z0),z1:Math.min(s.z1,area.z1)}
    if(width(r)>.01&&depth(r)>.01){
      const holes=s.cuts
      if(holes.some(a=>a.x0<=r.x0&&a.x1>=r.x1&&a.z0<=r.z0&&a.z1>=r.z1))return
      holes.push(r);slab.holes.push(ring(r))
    }
  }
  const main=add(back,0,'floor')
  const big=b.levels.filter(y=>Math.abs(y)>=2.35)
  const small=b.levels.filter(y=>y&&Math.abs(y)<2.35)
  const central=/pit|arena|dance|theatre|grotto|tree|ring|sunken/.test(b.topology)
  const sacred=/nave|shrine|kabuki|stage|theatre/.test(b.topology)
  const grand=/double-stair|mansion/.test(b.topology)
  // 镜框式剧场：池座在台口正前方，两侧各留一条通往包厢的廊道。
  const proscenium=b.feature==='stage'
  const stageHalf=Math.max(3,A-4),pitFront=Math.round(L*.27),stageEdge=Math.round(L*.77)
  const side=entry?-Math.sign(entry):seed%2?1:-1
  const lane=big.length?(grand?4:A>=5?3:2):0
  const splitCore=big.some(y=>y<0)&&big.some(y=>y>0)
  // 围绕入口的主视线分给仪式台、错层包厢或设备坑。多台按实际使用方向分翼。
  let lo=-A+(side<0||grand||splitCore?lane:0),hi=A-(side>0||grand||splitCore?lane:0)
  if(!big.length&&A>=4&&small.length===1&&!sacred){
    const trim=central?Math.ceil(A*.33):seed%Math.max(2,A-1)
    if(side<0||central)lo+=trim
    if(side>0||central)hi-=trim
  }
  const byHeight=small.length>1&&small.every(y=>Math.sign(y)===Math.sign(small[0]!))&&(sacred||hi-lo<6||/bath|grotto|court|anatomy/.test(b.topology))
  let last=main,lastEdge=0
  const ordered=byHeight?[...small].sort((a,b)=>Math.abs(a)-Math.abs(b)):small
  for(const [i,y] of ordered.entries()){
    const n=byHeight?1:small.length
    const a=proscenium?-stageHalf:Math.round(lo+(hi-lo+1)*(byHeight?0:i)/n)
    const c=proscenium?stageHalf:Math.round(lo+(hi-lo+1)*(byHeight?1:i+1)/n)-1
    const parent=byHeight?last:main
    const run=Math.ceil(.28*Math.round(Math.abs(y-parent.y)/.168))
    const tiers=ordered.length
    const line=proscenium?(y>0?stageEdge:pitFront):byHeight?Math.floor((L+1)*(i+1)/(tiers+1))+(b.id==='alden.b.cathedral'&&!i?2:0):
      central&&y<0?Math.ceil(L*.39):Math.round(L*(.49+((seed>>i)&3)*.065))
    const compact=byHeight&&L<=tiers*2
    const v=compact?(i+1)*2:clamp(Math.max(line,run+1,lastEdge+run,b.family==='openStall'?3:0),run,L-(byHeight?tiers-i-1:0))
    const end=proscenium?(y>0?far:stageEdge-4.5):byHeight&&i<tiers-1?
      Math.max(v+1,Math.floor((L+1)*(i+2)/(tiers+1)),v+Math.ceil(.28*Math.round(Math.abs(ordered[i+1]!-y)/.168)))-.5:
      central&&y<0&&L>=10&&v<L-3?L-1.5:far
    const area=rect(a===-A?left:a-.5,c===A?right:c+.5,v-.5,end)
    const slab=add(area,y,y>0?'stage':'pit')
    cut(main,area)
    const u=clamp(sacred?entry:seed%2?a+1:c-1,a+1,c-1)
    const dual=(sacred||grand)&&c-a>=7
    for(const x of dual?[a+1,c-1]:[u]){
      const runs:Bounds[]=[],w=dual?1.6:c-a>=5?1.42:1.08
      room.stairs.push(flight(plan,parent,slab,[p(x,v-run,parent.y),p(x,v,y)],runs,'straight',w))
      for(const r of runs){
        cut(parent,r)
        // 末级向内接半格踏面。上板从终点开始，坑沿同理。
        cut(slab,r)
      }
    }
    last=slab;lastEdge=byHeight?v:0
  }
  for(const sign of signs){
    let previous=main
    const stack=big.filter(y=>Math.sign(y)===sign).sort((a,b)=>Math.abs(a)-Math.abs(b))
    for(const [index,y] of stack.entries()){
      const rise=Math.abs(y-previous.y),count=Math.round(rise/.168)
      const up=sign>0,tall=up&&y>5&&index===0
      const full=(!up||/tower|stack|floor|villa|room|row|loft|manor|narrow|house|ryokan/.test(b.topology))
      const shaftSide=big.some(y=>y<0)&&up?-side:side
      const turn=count>16||/^(stilt-hearth|tree-inn)$/.test(b.topology)||L<Math.ceil(count*.28)+2||/fold|switchback|shaft|spiral|tree|stack|rock/.test(b.topology)
      const span=turn?Math.ceil(Math.ceil(count/2)*.29+.6):Math.ceil(count*.29)
      const lodge=b.family??b.id.split('.').at(-1)!
      const [bias,dir,across]=lodgeFlights[lodge]??[((seed>>>2)%3+1)/4,1,2]
      const low=clamp(Math.round((L-span)*(up||!lodgeFlights[lodge]?bias:1-bias)),1,Math.max(1,L-span-1))
      // 半层横亘厅后，首跑从门侧进入，避免梯井与高台合围梯脚。
      const direction=small.length?1:dir
      const start=direction===1?low:low+span
      const finish=start+direction*span
      const cross=Math.min(across,A-1),w=1.08
      const spiral=lodge==='ember_inn'||(!small.length&&count>16&&/spiral|tower-stack|shaft-stack|clock-tower/.test(b.topology)&&L>=8)||count>32
      const top=add(back,y,up?'mezzanine':'floor')
      if(up){
        const layout=(seed>>>3)%4
        // 开敞的风琴楼、临窗楼廊、U 形看台、井口和门楼饭堂。
        const beam=grand?4:Math.min(4,A)
        const mid=shaftSide>0?A-beam+.5:-A+beam-.5
        const begin=full?Math.round(L*.34)-.5:near
        const end=full?Math.round(L*.62)+.5:Math.round(L*.6)+.5
        if(A>=4&&L>=6){
          const opening=grand||full||layout===0||/tree|ring|gallery|tower/.test(b.topology)?
            rect(-A+beam-.5,A-beam+.5,begin,end):
            rect(shaftSide>0?left:mid,shaftSide>0?mid:right,tall||layout===2?L*.44-.5:near,tall||layout===2?far:end)
          const gallery=galleries[b.family??b.id.split('.').at(-1)!]
          if(proscenium){
            cut(top,rect(-stageHalf-.5,stageHalf+.5,pitFront-1.5,far))
          }else if(gallery&&!spiral){
            const [u0,u1,v0,v1]=gallery
            const u=(ratio:number)=>ratio===0?left:Math.min(A-cross-1.5,Math.round((2*A+1)*ratio)-A-.5)
            const v=(ratio:number)=>ratio===0?near:ratio===1?far:Math.round((L+1)*ratio)-.5
            const a=u(u0),c=u(u1)+(index&&u1<.62?1:0)
            if(c-a>.5)cut(top,rect(shaftSide>0?a:-c,shaftSide>0?c:-a,v(v0),v(v1)))
          }else if(!spiral)cut(top,opening)
        }
        for(const s of plan.slabs)if(y>s.y&&y-s.y<2.34){
          cut(top,rectOf(s.outline))
          for(const stair of room.stairs.filter(a=>a.to===s.floor))for(const r of stair.runs)cut(top,r)
        }
      }
      if(spiral){
        // 螺旋梯逐层转满一圈。上下共用同一切点，楼层之间只改标高，不平移梯脚。
        const radius=count>31?2.15:count>=24?1.5:1.25
        const cx=small.length||lodge==='ember_inn'?shaftSide*(A-3):0
        const v=small.length?1:Math.max(1,Math.floor(L/2-radius))
        const runs=[rect(cx-radius-.56,cx+radius+.56,v,v+2*radius+.56)]
        const shaft=up?top:previous
        cut(shaft,runs[0]!)
        const nPads=Math.ceil(count/16)-1,tread=.295
        const pad=(2*Math.PI*radius-count*tread)/nPads
        const anchors=[p(cx,v,previous.y)],landings:NonNullable<Connection['landings']>=[]
        const rise=(y-previous.y)/count
        let arc=0
        function sample(distance:number,height:number){
          const angle=distance/radius
          return p(round(cx+radius*Math.sin(angle)),round(v+radius*(1-Math.cos(angle))),round(height))
        }
        for(let j=1;j<=count;j++){
          const at=previous.y+j*rise
          arc+=tread
          anchors.push(sample(arc,at))
          if(j<count&&j%Math.ceil(count/(nPads+1))===0){
            landings.push({at:sample(arc+pad/2,at),size:{x:1.2,z:1.2}})
            const n=Math.ceil(pad/.3)
            for(let k=1;k<=n;k++)anchors.push(sample(arc+pad*k/n,at))
            arc+=pad
          }
        }
        anchors[anchors.length-1]=p(cx,v,y)
        const id=plan.id+'.stair.'+plan.stairs.length
        plan.stairs.push({id,kind:'spiral',width:1.1,from:{surface:previous.id,at:anchors[0]!},to:{surface:top.id,at:anchors.at(-1)!},
          centerline:anchors,steps:{riser:Math.abs(rise),tread,anchors},landings,clearance:2.2})
        room.stairs.push({kind:up?'return':'cellar',width:1.1,from:previous.floor,to:top.floor,path:anchors,runs})
        previous=top
        continue
      }
      for(const s of grand?signs:[shaftSide]){
        const u=s*A,h=s*(A-cross),nodes=turn?
          [p(u,start,previous.y),p(u,finish),p(h,finish),p(h,start,y)]:
          [p(u,start,previous.y),p(u,finish,y)]
        const runs:Bounds[]=[]
        const stair=flight(plan,previous,top,nodes,runs,turn?'switchback':'straight',w)
        room.stairs.push(stair)
        const higher=up?top:previous
        for(const r of runs)cut(higher,r)
        // 楼梯投影遇到低台也必须让出台阶上方的空间。
        if(!index)for(const a of plan.slabs)if(a!==main&&a!==top&&a.y>Math.min(y,0)&&a.y<Math.max(y,0))
          for(const r of runs)cut(a,r)
      }
      previous=top
    }
  }
  for(const slab of plan.slabs)if(slab.y>=2.35||slab.y===0&&big.some(y=>y<0))
    for(const r of slab.holes){
      const lower=levels.filter(y=>y<=slab.y-2.34).at(-1)
      if(lower!==undefined)plan.voids.push({ring:r,from:lower,to:slab.y})
    }
}

// 容纳 0.9 m 的步行格。孔洞和运动包络来自同一次装配，墙、家具和空槽逐次试放。
// 不允许新群落切断已保留的入口、梯口、门洞或任一工作面。
const key=(x:number,z:number)=>x*128+z
const dirs=[[0,1],[1,0],[-1,0],[0,-1]] as const
function circulation(room:Room,s:Level){
  const cells=new Map<number,V3>(),reserved=new Set<number>(),obstacles:Bounds[]=[]
  const endpoints:V3[]=!s.floor?[room.door]:[]
  const runs:Bounds[]=[]
  for(const a of room.stairs){
    if(a.from!==s.floor&&a.to!==s.floor)continue
    endpoints.push(a.from===s.floor?a.path[0]!:a.path.at(-1)!)
    runs.push(...a.runs)
  }
  for(let x=Math.ceil(s.x0+.45);x<=s.x1-.45;x++)for(let z=Math.ceil(s.z0+.45);z<=s.z1-.45;z++){
    const p=foot(x,s.y,z)
    if(!endpoints.some(q=>same(q,p))&&[...s.cuts,...runs].some(r=>contains(r,p,-.44999)))continue
    cells.set(key(x,z),p)
  }
  const root=key(endpoints[0]!.x,endpoints[0]!.z)
  function flood(blocked:Set<number>){
    const reached=new Set([root])
    for(const q of reached)for(const d of [128,-128,1,-1])if(cells.has(q+d)&&!blocked.has(q+d))reached.add(q+d)
    return reached
  }
  const reached=flood(new Set())
  for(const q of cells.keys())if(!reached.has(q))cells.delete(q)
  const reserve=(p:V3)=>reserved.add(key(p.x,p.z))
  for(const p of endpoints)reserve(p)
  const can=(p:V3)=>cells.has(key(p.x,p.z))
  const guard=endpoints.map(p=>box(p.x,p.z,1.25,1.25))
  const fixed=[...s.cuts,...runs,...guard]
  function commit(parts:Bounds[],fronts:V3[],gap=.05){
    if(parts.some(part=>!contains(s,foot(part.x0,0,part.z0))||!contains(s,foot(part.x1,0,part.z1))||
        fixed.some(b=>intersects(part,b,.005))||obstacles.some(b=>intersects(part,b,gap))))return false
    const blocked=new Set<number>()
    for(const [q,p] of cells)if(parts.some(r=>contains(r,p,-.44999))){
      if(reserved.has(q))return false
      blocked.add(q)
    }
    const keep=flood(blocked)
    if(fronts.some(p=>!keep.has(key(p.x,p.z))))return false
    for(const q of reserved)if(!keep.has(q))return false
    for(const q of cells.keys())if(!keep.has(q))cells.delete(q)
    obstacles.push(...parts)
    for(const p of fronts)reserve(p)
    return true
  }
  return {s,guard,cells,can,commit,reserved,reserve,obstacles}
}
type Walk=ReturnType<typeof circulation>

function subroom(room:Room,s:Level,name:string,use:string,area:Bounds){
  const id='room.'+room.subRooms.length
  room.subRooms.push({id,name,theme:use,...area,floor:s.floor,y:s.y})
  room.planV4.rooms.push({id,name,slab:s.slabId,outline:ring(area),use})
  return id
}
function areaFor(room:Room,p:V3){
  return room.subRooms.find(q=>q.y===p.y&&contains(q,p))!
}
function allocateSlots(room:Room,walks:Walk[],total:number){
  // v3 地契固定连续段：2+2、4+2、6+2、6+4 或 6+6。整段试装，保持所有旧双格组合。
  const first=total<=6?Math.max(2,total-2):6
  function placeLine(i:number,n:number){
    const candidates:{g:Walk;line:WorkFace[];score:number}[]=[]
    for(const g of walks){
      const {s,cells,can}=g
      for(const [dx,dz] of dirs)for(const at of cells.values()){
        if(can(foot(at.x-dx,s.y,at.z-dz)))continue
        const line:WorkFace[]=[]
        for(let j=0;j<n;j++){
          const a=foot(at.x+j*Math.abs(dz),s.y,at.z+j*Math.abs(dx)),front=foot(a.x+dx,s.y,a.z+dz)
          if(!can(a)||!can(front)||can(foot(a.x-dx,s.y,a.z-dz)))break
          line.push({at:a,front,roomId:areaFor(room,a).id})
        }
        if(line.length!==n)continue
        const score=(i===0?!s.floor:s.floor!==0)?20:0
        candidates.push({g,line,score:score+Math.hypot(at.x-room.door.x,at.z-room.door.z)})
      }
    }
    return candidates.sort((a,b)=>b.score-a.score).find(({g,line})=>
      g.commit(line.map(a=>box(a.at.x,a.at.z,.9,.9)),line.map(a=>a.front)))
  }
  // 优先沿用扩容地契的整段。短墙只拆第 13 格以后的余量，逐段重新验证所有已留操作面。
  for(let i=0;i<total;){
    const end=[first,12,21,24].find(k=>k>i)??total
    const n=Math.min(total,end)-i
    let set=placeLine(i,n)
    if(!set&&i>=12)for(const size of [6,4,3,2,1]){
      if(size<n&&(set=placeLine(i,size)))break
    }
    if(!set)throw new Error(room.id+' 装修墙段不足 '+i+'+'+n)
    for(const cell of set.line)room.slots.push({...cell,index:++i})
  }
}

// 以半格墙线分室，留出一到两个整格门洞。门洞两面是保留的落脚点。
function partition(room:Room,g:Walk,theme:string,seed:number,repeat:number){
  const {s}=g,plan=room.planV4
  const sleep=theme==='inn'&&s.y>2.35
  const style=plan.owner.startsWith('yoimi.')?'screen':sleep||theme==='hospital'?'curtain':
    /temple|theater|station/.test(theme)?'arch':'door'
  for(let j=0;j<repeat;j++){
    const areas=room.subRooms.filter(a=>a.y===s.y).sort((a,b)=>width(b)*depth(b)-width(a)*depth(a))
    let built=false
    for(const a of areas){
      const useX=(width(a)>depth(a))!==!!((seed>>j)&1)
      for(const alongX of [useX,!useX]){
        const lo=alongX?a.z0:a.x0,hi=alongX?a.z1:a.x1
        const start=alongX?a.x0:a.z0,end=alongX?a.x1:a.z1
        if(hi-lo<6||end-start<4)continue
        for(const frac of [.34,.69,.5,.25,.78,.18,.84]){
          const at=Math.floor(lo+(hi-lo)*frac)+.5
          if(at-lo<2.4||hi-at<2.4)continue
          // 两侧都要能摆下家具和工作面。窄廊、梯井和已预留的整面地契不再硬切成独立房间。
          const available=[...g.cells.values()].filter(p=>contains(a,p)&&!g.reserved.has(key(p.x,p.z)))
          const count=(sign:number)=>available.filter(p=>((alongX?p.z:p.x)-at)*sign>1).length
          if(count(1)<6||count(-1)<6)continue
          const pos=(u:number,v:number)=>alongX?foot(u,s.y,v):foot(v,s.y,u)
          const strip=(a:number,b:number)=>alongX?box((a+b)/2,at,b-a,.14):box(at,(a+b)/2,.14,b-a)
          const open:number[]=[]
          for(let k=Math.ceil(start+1);k<=end-1;k++)if(g.can(pos(k,at+.5))&&g.can(pos(k,at-.5)))open.push(k)
          if(open.length<2)continue
          const center=open[Math.floor(open.length*(((seed>>j)&2) ? .33 : .6))]!
          const parts=[strip(start,center-.91),strip(center+.91,end)]
          if(parts.some(r=>Math.max(width(r),depth(r))<.55)||
            !g.commit(parts,[pos(center,at+.5),pos(center,at-.5)]))continue
          const id='wall.'+room.partitions.length
          const next=alongX?{x0:start,x1:end,z0:at,z1:hi}:{z0:start,z1:end,x0:at,x1:hi}
          if(alongX)a.z1=at
          else a.x1=at
          plan.rooms.find(r=>r.id===a.id)!.outline=ring(a)
          const other=subroom(room,s,(sleep?'客房':theme==='home'?'书房':theme==='hospital'?'诊室':'侧厅')+' '+(j+1),theme,next)
          const opening={a:a.id,b:other,at:pos(center,at),width:1.82,kind:style} as const
          plan.openings.push(opening)
          room.partitions.push({id,axis:alongX?'x':'z',floor:s.floor,y:s.y,at,start,end,height:2.22,thickness:.14,
            openings:[{kind:style==='curtain'?'screen':style,center,width:opening.width}]})
          for(const part of parts)room.solids.push(solid(part,s.y,'wall',id))
          built=true;break
        }
        if(built)break
      }
      if(built)break
    }
    if(!built)break
  }
  for(const a of plan.openings)if(a.at.y===s.y){
    const w=room.partitions[plan.openings.indexOf(a)]!
    const side=(v:number)=>areaFor(room,foot(a.at.x+(w.axis==='x'?0:v),s.y,a.at.z+(w.axis==='x'?v:0))).id
    a.a=side(-.5);a.b=side(.5)
  }
}

const assets:Record<string,string>={
  reception:'serviceCluster.reception',ticket:'serviceCluster.ticketWindow',grille:'serviceCluster.grilleCounter',
  board:'serviceCluster.jobBoard',odds:'serviceCluster.oddsBoard',clinic:'serviceCluster.nurseStation',ration:'serviceCluster.rationWindow',
  glass:'storageCluster.glassCase',rack:'storageCluster.shelfRow',drawers:'storageCluster.drawerWall',cargo:'storageCluster.crateStack',
  barrel:'storageCluster.barrelRack',books:'storageCluster.scrollRack',island:'storageCluster.displayIsland',
  hearth:'kitchenCluster.hearthHood',pot:'kitchenCluster.cauldronLine',pump:'kitchenCluster.sinkPump',soba:'kitchenCluster.sobaCounter',
  oven:'kitchenCluster.bakeOven',table:'diningCluster.round4',long:'diningCluster.long8',tea:'diningCluster.lowTable',
  booth:'diningCluster.booth',square:'diningCluster.square4',stool:'diningCluster.stoolRow',
  bed:'sleepCluster.bedSide',bunk:'sleepCluster.bunk',niche:'sleepCluster.alcove',futon:'sleepCluster.futon',
  hammock:'sleepCluster.hammock',ward:'sleepCluster.wardBed',anvil:'workCluster.anvilForge',bench:'workCluster.glassBench',
  lathe:'workCluster.lathe',map:'workCluster.draftTable',repair:'workCluster.repairBench',paper:'workCluster.paperBench',
  mortar:'workCluster.mortarBench',anatomy:'workCluster.dissectTable',pew:'ritualCluster.pewRow',altar:'ritualCluster.altar',
  lectern:'ritualCluster.lectern',kami:'ritualCluster.kamidana',offer:'ritualCluster.offeringBox',candle:'ritualCluster.candleRack',
  organ:'ritualCluster.organ',piano:'piano.t2',pool:'bathCluster.squarePool',round:'bathCluster.roundPool',cascade:'bathCluster.cascadePool',
  steam:'bathCluster.steamTiers',plunge:'bathCluster.coldPlunge',tub:'bathCluster.tubBath',
  bar:'barCounter.L.l3',curve:'barCounter.curved.l3',tree:'barCounter.ringTrunk.l3',ring:'barCounter.ringColumn.l3',
  counter:'barCounter.straight.l3',corner:'barCounter.corner.l3'
}
const themes:Record<string,string>={
  inn:'reception hearth long barrel table',home:'hearth seat drawers bed',temple:'pew candle offer altar',
  hospital:'clinic ward ward drawers',workshop:'repair lathe cargo rack',bath:'round tub pump steam drawers',
  meal:'counter long pot table pump',theater:'organ pew booth lectern',school:'lectern map books pew',shop:'counter island rack glass',
  station:'ticket pew cargo board',casino:'square odds table booth',office:'reception map books drawers',library:'books map glass paper'
}
// 族内按楼板用途选主件，非首件在墙柱和独立岛之间成组重复。
const palettes:Record<string,string>={
  studyCarrels:'map books paper map hearth',noodleBar:'soba stool pot pump',watchOffice:'map board candle rack',
  deskScreen:'grille map drawers pew',canteenLong:'ration long long pump',pressRoom:'lathe paper drawers books',
  postSorting:'reception drawers paper cargo',islandShop:'island glass island counter',cornerL:'corner island glass stool',
  machineTower:'lathe repair rack cargo',forgeHearth:'anvil anvil pump cargo',openStall:'counter stool rack cargo',
  bathTiered:'cascade plunge pump drawers',splitShop:'counter glass repair cargo',teahouseRaised:'seat seat hearth booth',
  hearthHall:'hearth pew barrel pew',yardShed:'repair cargo rack pump',storeStack:'rack cargo map rack',
  ticketBooth:'ticket pew board',deepAisle:'rack counter map cargo',stable:'rack pump cargo stool',lookoutStack:'rack map bed candle',
  dicePit:'square grille stool',briefing:'map board rack niche',chapelSmall:'pew altar candle organ',
  shrineNiche:'kami offer candle',apothecary:'drawers mortar glass',counterFront:'counter glass rack cargo',
  pressLine:'lathe repair cargo',stageSmall:'organ pew stool',freightShed:'cargo cargo map rack',valveRoom:'repair lathe rack',
  clinicBay:'clinic ward ward drawers',
  N01:'long hearth cargo rack',N02:'curve booth barrel pump',N03:'hearth niche rack niche',N04:'reception pump long cargo',
  N05:'tree seat hammock',N06:'host table table reception',N07:'rack cargo long hearth',N08:'seat tub drawers',
  N09:'hearth hammock table hammock',N10:'niche hearth reception booth',N11:'candle barrel niche rack',N12:'rack cargo long barrel',
  wheatlamp_inn:'reception hearth long booth table',tidewatch_inn:'reception booth booth drawers map',
  frostlamp_inn:'hearth reception niche pew barrel',ember_inn:'pot counter square long anvil',
  branchrest_inn:'tree long seat hammock',fogmoor_inn:'reception curve glass booth',stonewindow_inn:'niche hearth grille seat',
  ledge_bunkhouse:'hearth niche niche rack niche',steam_rest_inn:'pump reception long bunk',hammock_loft:'tree hammock seat hammock',
  gorge_coach_inn:'host table table counter niche',surface_wayfarer_inn:'rack cargo hearth long',station_ticket_inn:'seat ticket bunk rack',
  ryokan_moon:'round offer seat reception futon',ryokan_cedar:'reception tub seat futon',
  cathedral:'pew pew candle offer',axis_cathedral:'ring pew pew candle',whitefire_parish:'pew candle hearth',grand_shrine:'offer kami candle',
  great_greenhouse:'tree island glass mortar',seal_mint:'lathe repair cargo',
  seven_hall:'table pew map',central_furnace:'ring hearth repair lathe',
  akamaku_theater:'seat pew lectern booth',shanty_hall:'booth table organ curve',
  lava_baths:'steam plunge cascade drawers',rain_baths:'cascade round pump drawers',soba_shop:'soba hearth stool seat',
  forbidden_vault:'grille books map glass',ropeladder_tavern:'tree hammock table booth',smoke_tavern:'curve hearth square board',
  anchor_tavern:'bar board barrel table',sheaf_tavern:'bar board table long',lamp_tavern:'counter board table booth'
}
const cue:[RegExp,string][]=[
  [/护士|接诊/,'clinic'],[/病床|诊床|帘床/,'ward'],[/吊床|吊铺/,'hammock'],[/通铺|双层|卧铺/,'bunk'],[/床龛|卧龛/,'niche'],
  [/床|卧房|主卧/,'bed'],[/烤炉/,'oven'],[/炉|火盆|火塘|灶/,'hearth'],[/洗碗|水泵|洗脸|水缸/,'pump'],[/浴|汤池|泉池/,'pool'],
  [/吧台|咖啡台/,'curve'],[/售票|票窗/,'ticket'],[/赔率/,'odds'],[/报板|线索墙|布告|接单/,'board'],[/长椅|长凳|阶座/,'pew'],
  [/祭坛|祭台/,'altar'],[/神棚|神龛/,'kami'],[/琴/,'organ'],[/玻璃|标本|陈列|展柜/,'glass'],[/长桌|议席/,'long'],
  [/讲台|演讲|主席/,'lectern'],[/圆桌|围坐|会桌/,'table'],[/茶|矮桌|座敷|榻榻米/,'seat'],[/档案|书架|书库/,'books'],
  [/抽屉|衣柜|药柜|壁柜/,'drawers'],[/货箱|储物|物料|寄存|货垛/,'cargo'],[/酒柜|油桶/,'barrel'],[/架|工具墙/,'rack'],
  [/地图|图桌|海图|书桌|办公桌|账桌/,'map'],[/修理|工作台|试装|装配/,'repair'],[/拆解|解剖/,'anatomy'],
  [/滚料|吹制/,'bench'],[/研钵|药/,'mortar'],[/枪|流水线|机械|齿轮/,'lathe'],[/纸|抄录/,'paper'],[/牌|方桌/,'square'],
  [/铜栅|铁笼/,'grille'],[/配给|打饭|取餐/,'ration'],[/登记|柜台|前台|接待|办事/,'reception']
]
const family=(key:string)=>{
  // seat、host、score 只是占地类别。维持原位置求解的朝向、净宽和工作面距离。
  if(key==='seat')return 'dining'
  if(key==='host'||key==='score'||key==='piano')return 'ritual'
  const id=assets[key]!
  if(id.startsWith('bar'))return 'bar'
  if(id.startsWith('kitchen'))return 'hearth'
  if(id.startsWith('service'))return key==='board'||key==='odds'?'board':'reception'
  return id.split('Cluster')[0]!
}
function pattern(b:InteriorBrief,theme:string,y:number){
  // 优先按实际工作面选器物。解剖阶梯教室的平面虽似剧场，讲席和标本廊独立配套。
  if(b.id.endsWith('.anatomy_college'))return y>=2.35?['glass','books','glass','drawers']:
    y?['pew','pew','map','glass']:['anatomy','glass','map','drawers']
  switch(b.feature){
    case 'stage':return y===1.2?['lectern']:y<0?['pew','pew','pew']:y?['booth','pew','booth']:['pew','pew','booth']
    case 'bell':return y?['candle','offer']:['altar','candle','pew']
    case 'keel':return y?['repair','rack','barrel','map']:['repair','rack','cargo','barrel']
    case 'tram':return y?['map','board','repair','rack']:['repair','ticket','pew','board']
    case 'cable':return y>=2.35?['lathe','repair','rack']:y?['pew','board']:['lathe','ticket','pew','board']
    case 'winch':return y?['repair','rack','lathe']:['lathe','repair','cargo','board']
    case 'lens':return y===4.5?['bed','map','drawers']:y===9?['glass','bench','rack']:['repair','barrel','map']
    case 'stable':if(!y)return ['rack','pump','barrel','cargo']
  }
  const name=b.family??b.id.split('.').at(-1)!
  const explicit=palettes[name]
  const notes=b.clusters.map(m=>cue.find(([re])=>re.test(m))?.[1]).filter((k):k is string=>!!k)
  const base=(explicit??themes[theme]??themes.office!).split(' ')
  const mix=explicit?base:[...notes,...base]
  if(!y)return mix
  if(theme==='inn'){
    if(y>=2.35){
      if(name==='N12')return ['long','pot','booth','bed']
      const bed=/ryokan|N08/.test(name)?'futon':/tree|hammock|branch|N05|N09/.test(name)?'hammock':
        /ticket|steam|bunk|wayfarer|N07/.test(name)?'bunk':/gorge|rock|stone|N10/.test(name)?'niche':'bed'
      return [bed,bed,bed,'drawers','seat',bed]
    }
    if(y<0)return /fogmoor|N02/.test(name)?['curve','barrel','booth']:/steam|N04|N08/.test(name)?['pump','tub']:['long','booth','hearth']
    return /coach|N06/.test(name)?['score','lectern']:name==='station_ticket_inn'?['ticket','bunk']:
      /hammock|N05/.test(name)?['hammock','seat']:['seat','booth','rack']
  }
  if(theme==='home')return y>0?[/yoimi/.test(b.id)?'futon':'bed','map','drawers','seat']:['niche','cargo','rack']
  if(/nave|shrine|chapel/.test(b.topology))return y>4?['lectern','pew','books','pew']:['altar','offer','candle','lectern']
  if(theme==='bath'||/pools|bath|grotto/.test(b.topology))return y<0?['cascade','plunge','tub']:['steam','pump','drawers']
  if(theme==='theater'||/stage|kabuki|theatre/.test(b.topology))return y>0&&y<2?['organ','lectern']:['booth','pew','seat']
  if(theme==='hospital')return ['ward','ward','clinic','drawers']
  if(theme==='meal'&&y<0)return ['long','long','pump']
  if(name==='forbidden_vault')return y===-3?['books','rack']:y===-6?['long','map','books']:['grille','glass','books']
  const n=(Math.round(Math.abs(y)*2)%mix.length)
  const marker=b.clusters.find(m=>m.includes((y>0?'+':'−')+Math.abs(y)))
  const featured=marker&&cue.find(([r])=>r.test(marker))?.[1]
  return [...(featured?[featured]:[]),...mix.slice(n),...mix.slice(0,n)]
}

const category:Record<string,string>={
  dining:'席位',bar:'吧台',ritual:'礼台',board:'告示牌',work:'工作台',storage:'储物架',sleep:'卧榻',bath:'汤池',
  hearth:'炉台',reception:'柜台'
}
const decor:Record<string,string>={
  dining:'drinks',bar:'drinks',bench:'vials',mortar:'vials',work:'partsTray',map:'mapRoll',
  reception:'ledgerScale',paper:'books',ritual:'candles'
}
const scale:Record<string,[number,number]>={
  dining:[2.8,2.6],long:[3.8,2.4],stool:[2.6,.87],pew:[3.4,.88],ritual:[2.8,1.45],bar:[3.8,1.85],
  reception:[3.1,1.35],board:[2.6,.9],storage:[2.7,.92],island:[2.4,1.7],sleep:[2.25,2.3],
  bath:[3.65,3.3],hearth:[2.55,1.78],work:[2.35,1.65]
}
const halls:Record<string,string>={
  inn:'迎宾间',temple:'礼拜堂',home:'起居室',shop:'铺面',hospital:'诊疗厅',school:'讲堂',office:'正厅',meal:'食厅',
  bath:'汤堂',workshop:'作业间',station:'候行厅',theater:'演艺厅',library:'阅览厅',casino:'牌厅'
}
function useOf(place:Owner){
  if('tier' in place)return 'home'
  const services=place.facilities
  if(services.includes('inn'))return 'inn'
  if(services.includes('sanatorium')||services.includes('clinic'))return 'hospital'
  if(services.includes('onsen'))return 'bath'
  if(services.includes('lift'))return 'station'
  if(services.includes('tavern'))return 'meal'
  return services.find(s=>halls[s])??(/Warehouse|Workshop/.test(place.shellKit??'')?'workshop':
    services.some(s=>s.startsWith('shop'))||place.shellKit==='shellShop'?'shop':'office')
}

function equipmentAt(b:InteriorBrief,y:number){
  return b.feature&&roomEquipment[b.feature].at.some(level=>level===y)?b.feature:undefined
}

// 分室和通路已接受一块占地后再定其内容。配套件选在同一房间，以工作台、床龛、
// 食桌或服务台为中心；同场所跨层去重，撤回一次分室时也会随 clusters 一同撤回。
function roomDressing(b:InteriorBrief,theme:string,plan:Plan){
  const name=b.id.split('.').at(-1)!
  const profile=b.source==='settlement'?b.family??theme:name
  const raised=b.family==='teahouseRaised'
  const matRoom=raised&&b.id.startsWith('yoimi.')
  const [seats,side,setting]=roomSets[profile]??roomSets[raised?'meal':theme]??roomSets.office!
  const choices=(matRoom?'tea stool':seats).split(' '),support=side.split(' ')
  const pick=(options:string[],n:number)=>options[n%options.length]!
  const asset=(key:string)=>'interior.'+assets[key]
  return (bay:string,at:V3,area:Bounds,w:number,d:number,hero:boolean)=>{
    const {clusters}=plan
    const local=clusters.filter(c=>c.at.y===at.y&&contains(area,c.at))
    const near=local.filter(c=>Math.hypot(c.at.x-at.x,c.at.z-at.z)<5.35)
      .sort((a,b)=>Math.hypot(a.at.x-at.x,a.at.z-at.z)-Math.hypot(b.at.x-at.x,b.at.z-at.z))[0]
    const seen=(key:string)=>clusters.some(c=>c.asset===asset(key))
    const count=(key:string)=>local.filter(c=>c.asset===asset(key)).length
    const index=local.length,small=w<1.57||d<1.04
    const canPlay=theme==='temple'||theme==='theater'||/nave|chapel|kabuki|dance-pit/.test(b.topology)
    const freeInstrument=!seen('organ')&&!seen('piano')
    const stage=profile==='N06'||name==='gorge_coach_inn'
    const upper=theme==='inn'&&at.y>=2.35
    const corner=()=>{
      if(near?.kind==='work')return theme==='hospital'?'drawers':theme==='workshop'?'rack':'books'
      if(near?.kind==='sleep')return index%2?'drawers':'cargo'
      if(near?.kind==='bar'||near?.kind==='hearth')return theme==='meal'?'barrel':'stool'
      if(near?.kind==='bath')return index%2?'drawers':'pump'
      return pick(support,index)
    }
    function choose(){
      if(hero)return bay
      if(bay==='host'){
        if(profile==='N06'&&!seen('curve'))return 'curve'
        return !seen('reception')?'reception':index%2?'barrel':'cargo'
      }
      if(stage&&at.y>0&&at.y<2.35)return !count('lectern')?'lectern':index%2?'stool':'rack'
      if(bay==='score')return 'lectern'
      if(bay==='organ'){
        if(canPlay&&freeInstrument)return 'organ'
        if(freeInstrument&&b.clusters.some(t=>t.includes('钢琴')))return 'piano'
        return canPlay?'pew':corner()
      }
      if(name==='manor_house'&&at.y===.6&&freeInstrument)return 'piano'
      if(name==='root_darkrooms')return !index?'paper':index%2?'drawers':'mortar'
      if(name==='artisan_loft'&&bay==='seat')return seen('repair')?'map':'repair'
      if(upper&&(bay==='seat'||bay==='booth')){
        if(!small&&['tidewatch_inn','N02','station_ticket_inn'].includes(profile))return 'map'
        if(!small&&['N03','frostlamp_inn','ledge_bunkhouse'].includes(profile))return 'niche'
        if(!small&&['branchrest_inn','hammock_loft','N05','N09'].includes(profile))return 'hammock'
        return ['drawers','cargo','rack','paper'][(index+hash(profile))%4]!
      }
      if(bay==='seat'){
        if(small)return w<1.35?'cargo':'stool'
        if(choices.includes('tea')&&!seen('tea'))return 'tea'
        const next=choices.find(key=>key!=='tea'&&!count(key))
        return next??corner()
      }
      // 旅舍的接待、就餐、寄存分开。客房和配膳间不再逐层复制迎宾间。
      if(theme==='inn'){
        if(profile==='N06'&&bay==='table')return count('booth')?'square':'booth'
        if(upper&&['bed','bunk','niche','hammock','futon'].includes(bay)&&count(bay)){
          if(small)return 'cargo'
          if(index>1)return corner()
          if(bay==='bed'&&/frost|rock|N03|N06/.test(profile))return 'niche'
        }
        if(bay==='reception'&&seen('reception'))return count('cargo')?'drawers':'cargo'
        if(bay==='booth'&&(!/wharf|harbor|waterside|coach|lounge|rock-window|steam-rest/.test(b.topology)||seen('booth')))
          return corner()
        if(bay==='table'&&count('table'))return count('square')?corner():'square'
        if(bay==='hearth'&&count('hearth'))return count('pot')?'rack':'pot'
        if((bay==='niche'||bay==='hammock')&&count(bay)>=2)return corner()
      }
      if(theme==='home'&&at.y===0&&b.levels.some(y=>y>=2.35)&&bay==='bed')return corner()
      if(raised&&bay==='booth')return count('booth')||small?corner():'booth'
      if(bay==='lectern'&&seen('lectern')&&!b.feature&&theme!=='temple')return index%2?'books':'paper'
      if(bay==='hearth'&&count('hearth')&&!b.feature&&!/forge|furnace|kitchen/.test(b.topology))return corner()
      if(bay==='candle'&&count('candle')>=2)return count('offer')?'books':'offer'
      if(bay==='altar'&&count('altar'))return count('offer')?'candle':'offer'
      if(['bar','corner','curve','tree','ring','counter','board','ticket','clinic','reception'].includes(bay)&&count(bay))
        return corner()
      if(theme==='bath'&&count(bay))return d>1.9?(index%2?'tub':'plunge'):index%2?'drawers':'stool'
      return bay
    }
    const item=choose(),kind=family(item)
    const tabletop=hero||['piano','organ','lectern','pew','stool'].includes(item)?undefined:
      item==='tea'?'teaSet':kind==='dining'?setting:item==='clinic'?'vials':
      item==='reception'&&theme==='inn'?'books':decor[item]??decor[kind]
    const label=item==='piano'?'钢琴':item==='organ'?'风琴':stage&&item==='lectern'?'乐手席':
      item==='pew'?'长椅':item==='lectern'?'讲台':item==='tea'?'茶席':category[kind]
    return {fitting:{kind,asset:asset(item),decor:tabletop?['interior.tableDecor.'+tabletop]:[]},label}
  }
}
function furnishLevel(room:Room,place:Owner,b:InteriorBrief,g:Walk,f:Space,theme:string,seed:number){
  const {s,cells,can}=g,{uv,L,A,entry,p}=f,plan=room.planV4
  const uses='tier' in place?['起居','收纳','会客']:place.facilities
  const activities='tier' in place?[]:place.activities??[]
  const pieces=pattern(b,theme,s.y).map(item=>item==='kami'&&!b.id.startsWith('yoimi.')?'altar':item)
  const dress=roomDressing(b,theme,plan)
  const feature=equipmentAt(b,s.y)
  const equipment=feature&&roomEquipment[feature]
  const ritual=/nave|mini-nave/.test(b.topology)
  const auditorium=b.feature==='stage'&&s.y<=0
  const target=feature==='stage'?1:auditorium?(s.y<0?4:5):Math.max(s.floor?1:2,Math.round(cells.size/(equipment?18:s.floor?15:11.5)))
  const groups=room.subRooms.filter(a=>a.floor===s.floor)
  const filled=new Set<string>()
  const placed:V3[]=[]
  const use=uses.length?uses:['inspect']
  const gearHall=b.topology.includes('gear-axis')
  const axial=!s.floor&&/side-aisles|gear-axis|tiered-lecture/.test(b.topology)
  const lecture=b.topology.includes('tiered-lecture')
  const aisle=f.rect(entry-1.02,entry+1.02,f.near,Math.min(L,gearHall?8:9))
  // 吊脚客舍的中央火塘兼做前台，主通道一直留到炉前，坐凳在侧面围炉。
  const vestibule=f.rect(entry-.45,entry+.45,f.near,Math.min(L,b.family==='N09'?5.45:2.45))
  const forward=p(entry,1)
  const stations:Record<string,string>={'献烛台':'candle','入学册':'paper','铁母像':'altar','主轴齿盘':'lectern'}
  // 原工作面先落位，保留接待点与服务朝向。其后才铺两侧席列，普通前厅也留两步进深。
  const served=()=>filled.size===groups.length&&room.zones.length>=Math.max(activities.length,use.length)
  const seating=()=>axial&&served()
  const focal=plan.clusters.length===0
  function put(item:string,index:number,aim?:V3,exact=false){
    const row=seating()
    const furnished=!s.floor&&served()
    const hero=placed.length===0&&equipment
    const kind=family(item),[wide,deep]=hero?hero.span:scale[item]??scale[kind]!
    const lead=!!hero||index===0&&focal
    const inside=groups.find(a=>!filled.has(a.id))
    const ranked=[...cells.values()].map(at=>{
      const [u,v]=uv(at),q=key(at.x,at.z)
      const edge=Math.min(at.x-s.x0,s.x1-at.x,at.z-s.z0,s.z1-at.z)
      const spread=placed.length?Math.min(...placed.map(a=>Math.hypot(a.x-at.x,a.z-at.z))):0
      const targetV=Math.min(L,Math.max(4,Math.round(L*(.45+seed%4*.06))))
      const sight=Math.abs(u-entry)*14+Math.abs(v-targetV)*3+(v<Math.min(3,L)?65:0)
      const wall=['board','storage','sleep'].includes(kind)||item==='hearth'
      const axis=hero&&feature==='stage'?Math.abs(at.x-(s.x0+s.x1)/2)*6+Math.abs(at.z-(s.z0+s.z1)/2)*4:sight
      const order=aim?Math.hypot(aim.x-at.x,aim.z-at.z)*100:lead?axis:
        (wall?edge*4:Math.abs(edge-2))*1.2+((hash(seed+'/'+q+':'+index)%100)/36)-Math.min(spread,5)*1.6+
        (inside&&!contains(inside,at)?48:0)
      return {at,order}
    }).filter(a=>!g.reserved.has(key(a.at.x,a.at.z))&&(!exact||!aim||same(a.at,aim))).sort((a,b)=>a.order-b.order)
    const facing=f.p(entry,0)
    const sizes:[number,number][]=[[wide,deep]]
    if(hero)sizes.push([wide*.9,deep*.84],[wide*.82,deep*.72])
    sizes.push([wide*.76,deep*.78])
    if(hero)sizes.push([wide*.7,deep*.68],[wide*.62,deep*.62])
    sizes.push([Math.min(1.8,wide),.9],[.88,.82])
    if(!placed.length||inside)sizes.push([.71,.69])
    const sections=inside&&!lead?[ranked.filter(a=>contains(inside,a.at)),ranked.filter(a=>!contains(inside,a.at))]:[ranked]
    for(const list of sections)for(const [w,d] of sizes)for(const {at} of list){
      if(row&&item==='pew'&&w<1.5)continue
      const {x,y,z}=at,area=areaFor(room,at)
      const towards=lead?facing:foot((area.x0+area.x1)/2,y,(area.z0+area.z1)/2)
      const facings=dirs.map(([dx,dz])=>{
        const reach=Math.ceil(d/2+.45)
        const front=foot(x+dx*reach,y,z+dz*reach)
        const seats=b.feature==='stage'&&item==='pew'
        const weight=seats?-dz:hero&&feature==='bell'?dz:dx*(towards.x-x)+dz*(towards.z-z)
        return {dx,dz,front,weight}
      }).sort((a,b)=>b.weight-a.weight)
      for(const {dx,dz,front} of facings){
        if(row&&item==='pew'&&(dx!==forward.x-f.door.inside.x||dz!==forward.z-f.door.inside.z))continue
        if(!can(front)||g.reserved.has(key(front.x,front.z))||!contains(area,front))continue
        const shape=box(x,z,dx?d:w,dx?w:d)
        if(furnished&&intersects(shape,row?aisle:vestibule))continue
        if(row&&!aim&&Math.abs(uv(at)[0]-entry)<3.5)continue
        if(!contains(area,foot(shape.x0,y,shape.z0))||!contains(area,foot(shape.x1,y,shape.z1)))continue
        const serving=box(front.x,front.z,.9,.9)
        if(w>.72&&g.guard.some(a=>intersects(a,serving))||g.obstacles.some(a=>intersects(a,serving)))continue
        if(!g.commit([shape],[front],kind==='dining' ? .92 : .21))continue
        const id=plan.id+'.group.'+plan.clusters.length
        const isZone=!filled.has(area.id)||room.zones.length<Math.max(activities.length,use.length)
        // 侧廊迎门处的献烛台与学院的入学册沿原服务边布置，避免迎面看见一排椅背。
        const bay=axial&&isZone&&item==='pew'?stations[activities[room.zones.length]??'']??item:item
        const {fitting,label}=dress(bay,at,area,w,d,!!hero)
        const tilt=b.family==='N02'&&kind==='bar'?-.26:
          b.family==='islandShop'&&kind==='storage'?(index%2?-.26:.26):
          b.id.endsWith('forbidden_vault')&&y===-3 ? .26 : 0
        const yaw=Math.atan2(dx,dz)+tilt
        plan.clusters.push({id,...fitting,...(hero&&feature?{feature}:{}),at,yaw,solid:ring(shape),
          ...(isZone?{workface:{at,front}}:{})})
        if(isZone){
          const i=room.zones.length
          room.zones.push({at,front,roomId:area.id,service:use[i%use.length]!,label:activities[i]??area.name+' · '+(hero?hero.label:label)})
        }
        room.solids.push(solid(shape,y,isZone?'zone':'fixture',isZone?area.id:id))
        placed.push(at);filled.add(area.id)
        return true
      }
    }
    return false
  }
  if(auditorium&&s.y<0){
    for(let z=Math.ceil(s.z0+1);z<=s.z1-2;z+=2)for(const side of signs){
      put('pew',placed.length,foot(side*3,s.y,z),true)
    }
  }
  if(ritual&&!s.floor&&A>=6){
    const rows=Math.min(6,Math.max(2,Math.floor(L*.33)))
    for(let r=0;r<rows;r++)for(const side of signs)if(!seating())put('pew',r,p(side*4,2+r*2),true)
  }
  let rowsPlaced=false
  for(let i=0;i<target+groups.length&&(!i||placed.length<target||filled.size<groups.length);i++){
    if(seating()&&!rowsPlaced){
      rowsPlaced=true
      if(gearHall)put('ring',i,p(entry,9),true)
      // 转梯占去侧廊一部分，窄侧沿同一条中道放短席。另一侧留出与高台梯脚相接的横路。
      for(const v of (lecture?[5,3]:gearHall?[10,8,6,4]:[8,6,4,2]))for(const side of signs){
        const u=entry+side*(lecture?3:4)
        if(!put('pew',i,p(u,v),true))put('pew',i,p(entry+side*2,v),true)
      }
      if(placed.length>=target)break
    }
    const item=i<pieces.length?pieces[i]!:(theme==='inn'&&s.y>2.3?
      ['rack','seat','booth','map','drawers','island'][(i+seed)%6]!:pieces[i%pieces.length]!)
    const piece=rowsPlaced&&(item==='pew'||item==='ring')?(lecture?'books':i%2?'lectern':'candle'):item
    if(!put(piece,i))break
  }
  // 楼层上方的梁架、织物和灯具拥有独立绘制批次，无地面碰撞体。
  const hanging=b.family==='N08'||/yoimi/.test(b.id)?'lanternString':theme==='theater'?'drape':theme==='temple'?'banner':
    /ashport/.test(b.id)?'net':theme==='workshop'?'trophy':theme==='home'?'laundry':'chandelier'
  const beam=theme==='workshop'?'ironTruss':theme==='temple'?'vaultRib':theme==='theater'?'coffered':
    /velk|kalmor/.test(b.id)?'exposedPipe':'timberBeams'
  if(!s.floor||Math.abs(s.y)>=2.35){
    const roof=s.y<0?Math.min(0,s.y+3.2):s.y>0?s.y+3.4:Math.max(0,...b.levels.filter(t=>t<2.35),b.levels.find(t=>t>=2.35)??0)+3.4
    // 梁托只占背墙最外 .32m。转镜头和换层时可整组剔除，不带走实际灯具。
    const rear=p(0,f.far-.16,roof)
    plan.framing.push({group:'beam',asset:'interior.beamCeiling.'+beam+(f.right-f.left>11?'.w12':'.w8'),
      at:rear,height:.32,floor:s.floor,slab:s.slabId,drop:roof-s.y})
    const furnishings=plan.clusters.filter(c=>c.at.y===s.y)
    const beds=furnishings.filter(c=>c.kind==='sleep'||c.feature)
    const clear=(a:V3)=>!beds.some(c=>contains(rectOf(c.solid),a,-.84))
    // 从非床面家具、再从空闲地面挑挂灯垂足。分散成组，避免小间重复叠灯。
    const targets=furnishings.filter(c=>!c.feature&&c.kind!=='sleep').map(c=>c.at)
    const spare=[...cells.values()].filter(a=>!g.reserved.has(key(a.x,a.z)))
      .sort((a,b)=>Math.hypot(a.x,a.z)-Math.hypot(b.x,b.z))
    const lamps:V3[]=[]
    const limit=Math.min(beds.length?2:3,Math.ceil(placed.length/6)||1)
    for(const a of [...targets,...spare]){
      if(lamps.length>=limit)break
      if(!clear(a)||!contains(s,a,1)||lamps.some(q=>Math.hypot(q.x-a.x,q.z-a.z)<4.8))continue
      const overhead=room.surfaces.filter(q=>q.y>=s.y+2.35&&contains(q,a,-.72)&&!q.cuts.some(c=>contains(c,a,.72)))
        .sort((a,b)=>a.y-b.y)[0]
      const item=lamps.length%2?'lanternString':hanging
      const anchor=Math.min(roof,overhead?overhead.y-.18:Infinity)-.04
      // 挑空大厅加长吊杆，灯芯仍在本层照明半径内。
      const ceiling=item==='chandelier'||item==='lanternString'?Math.min(anchor,s.y+3.64):anchor
      const height=Math.min(1.09,ceiling-s.y-2.24)
      if(height<.38)continue
      plan.framing.push({group:'fixture',asset:'interior.hangingDecor.'+item,at:foot(a.x,ceiling,a.z),
        anchor,height,floor:s.floor,slab:s.slabId,drop:round(ceiling-s.y-height*.72)})
      lamps.push(a)
    }
  }
}

// 从楼板中独立切出梯顶平台。面积只算一次，板与平台共享层号，导航格跨缝连续。
function landingSlabs(room:Room){
  const plan=room.planV4
  for(const stair of plan.stairs){
    if(stair.kind!=='switchback'&&stair.kind!=='straight')continue
    const t=stair.to.at,q=stair.centerline.at(-2)!
    const dx=Math.sign(t.x-q.x),dz=Math.sign(t.z-q.z)
    const plate=plan.slabs.find(s=>s.id===stair.to.surface)!
    const surface=room.surfaces.find(s=>s.slabId===plate.id)!
    const pad=box(t.x+dx*.6,t.z+dz*.6,1.2,1.2)
    if(pad.x0<surface.x0||pad.x1>surface.x1||pad.z0<surface.z0||pad.z1>surface.z1||
       surface.cuts.some(r=>intersects(r,pad,-.0001))||
       room.solids.some(o=>o.y===t.y&&intersects(box(o.x,o.z,o.halfX*2,o.halfZ*2),pad))||
       room.slots.some(o=>o.at.y===t.y&&intersects(box(o.at.x,o.at.z,.9,.9),pad)))continue
    const id=stair.id+'.landing',outline=ring(pad)
    plate.holes.push(outline)
    surface.cuts.push(pad)
    plan.slabs.push({id,kind:'landing',floor:plate.floor,y:t.y,outline,holes:[]})
    room.surfaces.push({...pad,floor:plate.floor,y:t.y,slabId:id,cuts:[]})
    stair.to.surface=id
  }
}

const masks=new WeakMap<Interior,Map<number,Set<number>>>()
export function onRoomGrid(room:Interior,at:V3){
  // 格键的低位范围只覆盖本屋。先排除远端输入，防止越墙坐标折回同一个键。
  if(room.planV4&&(Math.abs(at.x)>room.planV4.size[0]/2||Math.abs(at.z)>room.planV4.size[1]/2))return false
  return masks.get(room)?.get(at.y)?.has(key(at.x,at.z))
}
export function buildInteriorV4(place:Owner):Room{
  const b=interiorBrief(place),f=frame(b),seed=hash(b.id+'/'+b.topology),id=primaryRoomId(place.id)
  const [w,d]=b.size,theme=useOf(place),fill=w*d<130 ? .62 : w*d<240 ? .55 : w*d<340 ? .5 : .45
  if(w*d>560)throw new RangeError(id+' 单层超出 560m²')
  const plan:Plan={id,owner:place.id,archetype:b.topology,...(b.family?{family:b.family}:{}),source:b.source,
    motifs:b.clusters,focal:b.focal,size:b.size,door:f.door,slabs:[],voids:[],rooms:[],openings:[],stairs:[],
    clusters:[],framing:[],camera:{fill:[fill-.03,fill+.03],focus:foot()},fingerprint:''}
  const room:Room={id,model:hookIdForRoom(id),planV4:plan,archetype:place.interiorPlan?.archetype??(theme==='inn'?'lodge':'shop'),
    clearance:2.2,door:f.door.inside,surfaces:[],subRooms:[],corridors:[],partitions:[],stairs:[],solids:[],zones:[],slots:[],
    ...('shellKit' in place&&place.shellKit?{shellKit:place.shellKit}:{})}
  structure(room,b,f,seed)
  const walks=room.surfaces.map(s=>circulation(room,s))
  for(const {s} of walks){
    const name=!s.floor?halls[theme]!:s.y<0?(s.y<=-2.35?'地下室':'下沉间'):
      s.y<2.35?(theme==='theater'?'舞台':'高台'):theme==='inn'?'客房回廊':theme==='home'?'卧室':'楼廊'
    subroom(room,s,name,theme,{x0:s.x0,x1:s.x1,z0:s.z0,z1:s.z1})
  }
  if('tier' in place)allocateSlots(room,walks,place.modSlots)
  const vestibule=f.rect(f.entry-.63,f.entry+.63,f.near,1.48)
  room.corridors.push({...vestibule,id:'entry',name:'门厅',theme:'entry',y:0,floor:0})
  const hall=walks[0]!
  const inward=f.p(f.entry,1)
  if(hall.can(inward))hall.reserve(inward)
  for(const g of walks){
    const {s}=g
    const count=equipmentAt(b,s.y)||b.feature==='stage'?0:theme==='inn'&&s.y>=2.35?2:theme==='hospital'||b.topology.includes('cells')?2:
      !s.floor&&/nave|theatre|stage|shrine|open-front|island|arena/.test(b.topology)?0:
      g.cells.size>48||/screen|windbreak|clinic/.test(b.topology)?1:0
    // 分室约束与布置约束联合求解。若隔出一间仅能通行的空房，撤销当前层最后一堵墙再试。
    const base=room.subRooms.find(a=>a.floor===s.floor)!,original={...base}
    const area=plan.rooms.find(a=>a.id===base.id)!
    const positions=[...g.cells],reserved=[...g.reserved]
    const checkpoint=[room.subRooms,room.zones,room.solids,room.partitions,plan.rooms,plan.openings,
      plan.clusters,plan.framing,g.obstacles].map(items=>({items,n:items.length}))
    for(let limit=count;limit>=0;limit--){
      if(limit)partition(room,g,theme,seed+s.floor,limit)
      furnishLevel(room,place,b,g,f,theme,hash(seed+'/'+s.y))
      if(!limit||room.subRooms.every(r=>r.floor!==s.floor||plan.clusters.some(c=>c.at.y===s.y&&contains(r,c.at))))break
      for(const {items,n} of checkpoint)items.length=n
      Object.assign(base,original)
      area.outline=ring(original)
      g.cells.clear();g.reserved.clear()
      for(const [index,p] of positions)g.cells.set(index,p)
      for(const index of reserved)g.reserved.add(index)
    }
  }
  for(const a of room.slots)a.roomId=areaFor(room,a.at).id
  landingSlabs(room)
  masks.set(room,new Map(walks.map(g=>[g.s.y,new Set(g.cells.keys())])))
  const focus=plan.clusters.find(c=>c.feature)?.at??plan.clusters[0]?.at??plan.stairs[0]?.to.at??room.door
  plan.camera.focus=foot(focus.x,focus.y+1,focus.z)
  plan.fingerprint=hash(JSON.stringify([b.size,b.levels,plan.slabs.map(s=>[s.kind,s.outline,s.holes]),
    plan.openings.map(a=>[a.a,a.b,a.at]),plan.clusters.map(c=>[c.kind,f.uv(c.at),c.at.y,c.solid])])).toString(36)
  return room
}
