import * as T from '../three.module.js';
import {group,box,rod,batch} from '../materials.js';
import {contains,grain,rise,bridgePlan,bridgeArches,keyOf,axes,bankProfile} from './layout.js';
import {skin,disposeSkin,stonework as makeStonework} from './fabric.js';
import {fromPieces} from './library.js';

const both=[-1,1];
const stone='#82746c',iron='#504956',timber='#8b5943';

// 同层直岸与相接的水片无重叠。工厂将透明片逐件留下，这里按液面、波丝和泡线
// 各自的绘制顺序重新实例化。保留每件的岸向、床深和水位，分层混合仍由原材质决定。
function currentSheets(fixed) {
  const groups=new Map();
  for(const o of fixed.children) {
    if(o.isInstancedMesh || !o.isMesh || !o.material.transparent) continue;
    const key=[o.material.id,o.geometry.id,o.renderOrder].join('/');
    if(!groups.has(key)) groups.set(key,[]);
    groups.get(key).push(o);
  }
  for(const nodes of groups.values()) {
    if(nodes.length<2) continue;
    const first=nodes[0],sheet=new T.InstancedMesh(first.geometry,first.material,nodes.length);
    sheet.name=first.name;
    sheet.receiveShadow=first.receiveShadow;
    sheet.renderOrder=first.renderOrder;
    sheet.userData.sheets=nodes.length;
    nodes.forEach((o,i)=>{sheet.setMatrixAt(i,o.matrix);o.removeFromParent();});
    sheet.computeBoundingBox();sheet.computeBoundingSphere();
    fixed.add(sheet);
  }
  return fixed;
}

// 水面和河床一并对齐。原件干岸在 -Z，水在 +Z，两片干岸的零线就是批准的河宽。
// A 的湿半格与 B 的完整方格相接，不在原件上方另铺反光平面。
function riverTiles(frame,channel,water,seed) {
  const {length,width,code}=channel,far=frame.detail.far;
  const n=Math.max(1,Math.round(length)),rows=Math.max(1,Math.round(width)-1);
  const set='WTR-'+code;
  return frame.make(set+'A','stream/banks',art=>{
    const source=new T.Group();
    const h=art.waters[Number(code)].h,{sy,fit}=bankProfile(water,h);
    // 只复制出水的实体。原件、河床、泡线和液面的几何仍可供其他水道共用。
    const embankments=new Map();
    const size=width/(rows+1);
    const add=(name,x,z,turn,variant)=>{
      const dry=name[0]==='A',deep=Math.abs(z)<width*.5-1.5;
      const hide=[];
      if(!dry && (far || deep && (Math.round(x*7+z*13)+variant)%4)) hide.push('scatter');
      // 整格水丝重复会成排闪动。中流波纹改按世界坐标连续流动，原岸脚湿痕保留。
      if(!dry && (far || deep || variant!==1)) hide.push('current');
      const part=art.build('WTR_'+code+name,{variant,far,hide});
      if(dry && fit(0)<0) part.traverseVisible(o=>{
        if(!o.isMesh || o.material.transparent) return;
        const g=o.geometry;
        if(!embankments.has(g)) {
          if(!g.boundingBox) g.computeBoundingBox();
          if(g.boundingBox.max.y<=h) return;
          const clone=g.clone(),p=clone.attributes.position;
          for(let j=0;j<p.count;j++) p.setY(j,fit(p.getY(j)));
          clone.computeVertexNormals();clone.computeBoundingBox();clone.computeBoundingSphere();
          embankments.set(g,clone);
        }
        o.geometry=embankments.get(g);
      });
      part.position.set(x,-h*sy,z);
      part.scale.set(length/n,sy,size);
      part.rotation.y=turn;
      source.add(part);
    };
    for(let i=0;i<n;i++) {
      const x=length*((i+.5)/n-.5);
      for(const sign of both) add('A_1',x,sign*width/2,sign<0?0:Math.PI,(seed+i+sign)&3);
      for(let j=0;j<rows;j++) add('B_1',x,size*(j+1)-width/2,0,(i+j+seed)&3);
    }
    const assembly=currentSheets(art.instanceStatic(source));
    assembly.userData.bankGeometry=[...embankments.values()];
    return fromPieces(assembly,['WTR_'+code+'A_1','WTR_'+code+'B_1']);
  },{also:[set+'B'],reuse:[code,length,width,water.y-water.bed,seed,far],
    free:(node,art)=>{
      for(const g of node.userData.bankGeometry) g.dispose();
      art.releaseInstance(node);
    }});
}

// 远端折岸分段取同一组控制点，河面、两面滩和河床不会各自留下开放端。
// 用较暗的末端收在雾里，弯道仅作视野外延续，不派生渡口。
function cutBank(channel,water,env,fallback) {
  const root=new T.Group(),{width,length}=channel;
  const h=(water.y-water.bed)*rise;
  // 河岸网格相对水道中心生成。切换观察区段时，材质起点也固定在同一处。
  const center=env.world(water);
  const gravel=skin(center,env.kind==='town'?'stone':'cliff'),surface=skin(center,'water'),reed=skin(center,'leaf');
  const tint=channel.code==='01'?0x386576:channel.code==='06'?0x323d4c:0x465873;
  const fixed=env.kind==='town',land=fixed?0x756969:0x555344;
  const [dx,dz]=axes[water.flow];
  const mouth=(water.crossing.x-water.x)*dx+(water.crossing.z-water.z)*dz;
  const half=(dx?water.crossing.width:water.crossing.depth)*.5;
  const support=(u,v)=>{
    const p={x:water.x+dx*u-dz*v,z:water.z+dz*u+dx*v};
    return env.springs.find(q=>contains(q,p) && q.y===water.crossing.y);
  };
  const edgeY=Math.min(.34,h*.45);
  if(fallback) {
    gravel.flat(0,-h,0,length,width,0x423c42);
    surface.flat(0,0,0,length,width,tint);
    for(const s of both) gravel.wall(0,s*width/2,0,-s,edgeY,-h,length,land);
  }
  // 从上游到下游都补足护岸下皮，接到地层。河床高度不取桥板或岸坡的标高。
  gravel.flat(0,-h-.01,0,length,width+.98,0x443d42);
  for(const s of both) {
    const foot=env.base-water.y*rise;
    gravel.wall(0,s*(width/2+.49),0,s,edgeY-.02,foot,length,land);
    // 全部压在批准岸宽以内。湿线低于桥头，不能在岸外堆出一条假路。
    const n=Math.ceil(length/(fixed?.87:.63)),step=length/n;
    for(let j=0;j<n;j++) {
      const x=step*(j+.5)-length/2,seed=grain(center,j,s);
      const dry=support(x,s*(width*.5+.061));
      const gate=Math.abs(x-mouth)<half+step*.5;
      const reach=dry?(dry.y-water.y)*rise:edgeY;
      const rock=fixed || gate;
      const lip=rock?.107:.094+(seed%17)*.032;
      const top=rock?Math.max(.064,reach-.109):Math.min(.63,reach)*(.28+(seed%9)*.063);
      const wet=s*(width/2-lip),rim=s*(width/2+.46);
      const high=fixed?seed%3?0x938374:0x877873:seed%2?0x626252:0x6b6155;
      const a=x-step/2,b=x+step/2;
      gravel.wall(x,wet,0,-s,top,-.047,step,0x464654,.017);
      const above=rock?reach-.05:dry?reach+.033:edgeY;
      const back=dry?s*(width*.5+.029):rim;
      const corners=[[a,top,wet],[b,top,wet],[b,above,back],[a,above,back]];
      if(rock) {
        gravel.quad(...corners,high);
        gravel.wall(x,wet-s*.008,0,-s,top,top-.061,step-.012,high);
        const rows=Math.max(1,Math.ceil(top/.32));
        for(let i=0;i<rows;i++) {
          const t=top-i*top/rows;
          gravel.wall(x,wet-s*(.016+i%2*.013),0,-s,t-.006,t-top/rows+.012,step-.013,
            i%2?0x857067:0x756464,0,.97-i/rows*.48);
        }
      } else {
        const peak=[x+(seed%7-3)*.034,top+.091,s*(width/2-lip*.39)];
        for(let k=0;k<4;k++)
          gravel.quad(corners[k],peak,corners[(k+1)%4],corners[(k+1)%4],high,k%2?'x':'z',.83+k*.083);
        const jutted=seed%7<4;
        const a0=wet-s*.02;
        // 潮痕落在水边，石头由同一高度的下半截没入水中。芦叶不长到桥口。
        for(let k=0;k<(jutted?3:1);k++) {
          const salt=grain(center,j*s,k,seed);
          const u=x+(salt%15-7)*.031,v=a0-s*(.12+((salt>>>8)%9)*.037);
          const radius=.082+(salt%8)*.034,h=radius*(.38+(salt%4)*.19);
          const cap=[u-.077,h,v+.019],peak=[u+radius*.46,h*.79,v-.052];
          const base=Array.from({length:6},(_,i)=>[u+Math.cos(i*1.047)*radius,-.071,v+Math.sin(i*1.047)*radius*.74]);
          for(let i=0;i<6;i++) {
            const q=base[i],r=base[(i+1)%6];
            const a=i===1?peak:i>=2 && i<=4?cap:peak;
            const b=i>=1 && i<4?cap:peak;
            gravel.quad(q,r,b,a,[0x594953,0x736565,0x848473,0x50605a][salt%4],'y',.82+.15*(i%4));
          }
        }
        if(jutted && Math.abs(x-mouth)>half+1.21) {
          const n=5+seed%7;
          for(let k=0;k<n;k++) {
            const u=x+Math.cos(k*2.39)*.148,v=wet+Math.sin(k*2.39)*.073;
            const a=(k+seed)*1.91,r=.063+(seed+k)%7*.041,h=top+.35+((seed>>>k)%15)*.044;
            const dx=Math.sin(a)*r,dz=Math.cos(a)*r;
            const tip=[u+dx+.083,h,v+dz],m=[u+dx*.19,h*.71,v+dz*.19];
            const w=.025+(k%3)*.009;
            reed.quad([u,-.03,v],[m[0]-w,m[1],m[2]+w],tip,[m[0]+w,m[1],m[2]-w],
              [0x8b914d,0xabb564,0x61915d,0xa28d47][(k+seed)%4],'z',1.23);
            if(k%5===2)
              reed.quad([tip[0]-.024,h,tip[2]],[tip[0]+.024,h,tip[2]],
                [tip[0]+.099,h+.204,tip[2]],[tip[0]+.043,h+.174,tip[2]],0xdba467,'z',1.26);
          }
        }
      }
    }
    // 主渠接缝处保持原宽。外弯缓慢展开，内弯按同一断面推进河床和湿线。
    // 最后三米做成斜入浅滩的石舌，从水下抬起，遮住原本横截全河的直立端板。
    const phase=grain(center,s,21)%628*.01;
    const station=(i,v,y)=>{
      const t=i/15,turn=t*t*(3-2*t);
      const bend=s*turn*(3.4+1.31*Math.sin(phase+t*3.8));
      const widthScale=1+turn*(.16*Math.sin(t*6.2+phase)-.13);
      return [s*(length/2+i),y,bend+v*widthScale];
    };
    for(let i=0;i<15;i++) {
      const run=(a,b,ya,yb,col,cloth=gravel)=>
        cloth.quad(station(i,a,ya),station(i,b,yb),station(i+1,b,yb),station(i+1,a,ya),col,'y',1-i*.035);
      const r=width/2;
      run(-r,r,0,0,tint,surface);
      run(-r,r,-h,-h,0x373541);
      for(const k of both) {
        run(k*(r-.045),k*(r+.5),-.046,edgeY,land);
        run(k*(r-.045),k*(r-.045),-h,-.045,0x474651);
        run(k*(r+.5),k*(r+1.65),edgeY,edgeY+.16,land);
        run(k*(r+1.65),k*(r+1.65),edgeY+.16,foot,0x423942);
      }
    }
    const r=width/2,cells=Math.max(6,Math.ceil(width/.68));
    let last;
    for(let j=0;j<=cells;j++) {
      const v=width*j/cells-r,salt=grain(center,s,j,71);
      const toe=12.1+.79*Math.sin(phase+v*.85)+.027*(salt%18);
      const high=edgeY+.06+(salt%13)*.017;
      const row=[station(toe,v,-.18),station(14.16,v,high),station(15,v,edgeY+.22),station(15,v,foot)];
      if(last) for(let n=0;n<3;n++) {
        const corners=[last[n],row[n],row[n+1],last[n+1]];
        if(s<0) corners.reverse();
        gravel.quad(...corners,n===2?0x423942:land,'y',.58+(salt%7)*.027);
      }
      last=row;
    }
  }
  gravel.finish(root);reed.finish(root);
  const mesh=surface.finish(root);
  if (mesh) {mesh.castShadow=false;mesh.userData.flow=water.flow;}
  return root;
}

function river(root,env,frame,scene) {
  const w=env.stream,[dx,dz]=axes[w.flow];
  const seed=grain(env.origin,w.x,w.z);
  const code=env.kind==='town'||scene.ground==='slate'?'05':seed%2?'01':'06';
  const channel={length:dx?w.width:w.depth,width:dx?w.depth:w.width,code};
  const bed=group(root,w.x,w.y*rise,w.z,Math.atan2(-dz,dx));
  bed.name='水道/'+keyOf(env.world(w));
  const tiles=riverTiles(frame,channel,w,seed);
  if(tiles) bed.add(tiles);
  const shore=env.springs.filter(p=>p.y===w.crossing.y && Math.abs(p.x-w.x)<(p.width+w.width)/2+.6 &&
    Math.abs(p.z-w.z)<(p.depth+w.depth)/2+.6).map(p=>[p.x,p.z,p.width,p.depth]);
  const banks=frame.fixed('stream/turn',[w,code,env.base,!!tiles,shore],()=>cutBank(channel,w,env,!tiles),disposeSkin);
  bed.add(banks);
  Object.assign(bed.userData,{water:w,flow:w.flow,level:w.y*rise,bed:w.bed*rise});
  frame.record(bed,'channel','stream/'+keyOf(w),w,'water');
}

// B3165 的整桥预置含固定长度的接舌和落点，不用于变长的通路。
// 分开取同批桥面、纵梁、横枕、两排栏杆。原件的 -1/+1 端点正对两格跨度。
// 梁下没有整座预置桥自带的贯通墩，保证上层长跨下面的独立点选与净高。
function surfaceAndRails(frame,plan,n) {
  const {length,width,spans}=plan;
  const code='0'+n,id='BRG-'+code;
  const make=(groupName,keys,orders)=>frame.make(orders[0],'bridge/'+groupName,art=>{
    const source=new T.Group();
    function add(key,x,turn=0,index=0) {
      const rails=groupName==='rails',rows=rails?1:Math.ceil(width/2);
      for(let j=0;j<rows;j++) {
        const part=art.make('BRG_'+code+key,{spans,index,lit:false,roof:false});
        part.position.x=x;
        part.rotation.y=turn;
        // 宽跨分带拼板。两边的原栏只向外平移，扶手、铆钉和立柱保持原截面。
        part.position.z=rails?(turn?-1:1)*(width/2-1):width*((j+.5)/rows-.5);
        if(!rails) part.scale.z=width/(2*rows);
        source.add(part);
      }
    }
    for(let i=0;i<spans;i++) {
      const x=2*i+1-spans;
      for(const spec of keys) add(spec,x,0,i);
      if(groupName==='rails' && n===3) add('C_1',x,Math.PI,i);
    }
    if(groupName==='rails') for(let i=0;i<=spans;i++)
      for(const turn of [0,Math.PI]) add('C_2',2*i-spans,turn);
    // 约束梁底到通路验算的物理板厚。栏高、立柱脚和行走平面不受梁厚缩放。
    source.scale.set(length/(2*spans),1,1);
    const mesh=art.consolidate(source);
    // 锌板的交叉斜撑比纵梁更低。用整组实际下缘约束板厚，确保任何梁都不侵入净空。
    if(groupName==='planks') mesh.scale.y=.25/-mesh.geometry.boundingBox.min.y;
    return fromPieces(mesh,(groupName==='rails'?[...keys,'C_2']:keys).map(k=>'BRG_'+code+k));
  },{also:orders.slice(1),reuse:[n,width,length,spans],free:node=>node.geometry.dispose()});
  return {planks:make('planks',['A_1','B_2','B_3'],[id+'A',id+'B']),
    rails:make('rails',n===3?['C_1']:[],[id+'C'])};
}

// 05C 的整片三角腹杆退出长桥。新扶手接回同批立柱的铆板，向桥面内侧不伸出尖角。
function parapet(guard,plan) {
  const {width,length,spans}=plan;
  const pitch=length/spans;
  for(const sign of both) {
    const z=sign*(width/2+.087);
    box(guard,'#634741',0,1.172,z,length,.095,.126,'wood');
    box(guard,'#c69763',0,1.222,z,length,.027,.137,'metal');
    box(guard,'#554856',0,.205,z,length,.072,.072,'metal');
    for(let j=0;j<spans;j++) {
      const x=(j+.5)*pitch-length/2;
      for(const s of both) {
        const a=x+s*pitch*.244;
        rod(guard,'#65525b',[a,.211,z],[a,1.15,z],.045,'metal');
        rod(guard,'#967254',[a,.65,z],[x,s<0?.362:.948,z],.041,'metal');
        rod(guard,'#967254',[a,.65,z],[x,s>0?.362:.948,z],.041,'metal');
      }
      rod(guard,'#725447',[x,.211,z],[x,1.15,z],.046,'metal');
      if(j%2===0) box(guard,'#c89a67',x,.656,z,.15,.15,.084,'metal').rotation.z=Math.PI/4;
    }
  }
  batch(guard);
}

// 大跨石券与水中倒影由同一对墩位定形。桥台只托本层，下面留出的石径和木桥照常可走。
function viaduct(env,b,plan) {
  const {width,length,posts}=plan;
  const body=new T.Group(),courses=makeStonework(env,false);
  const ribs=bridgeArches(env,b,plan);
  for(const [i,p] of posts.entries()) {
    const h=(p.top.y-b.y)*rise,d=width>1?p.size+.078:p.size;
    if(width<1.5 && env.kind==='wild') {
      box(body,'#684335',p.u,h-p.h*.5,p.v,d,p.h,d,'wood');
      for(const height of [.17,.47]) if(height<p.h)
        box(body,'#4b4545',p.u,h-height,p.v,d+.065,.069,d+.065,'metal');
    } else courses.pier(p.u,p.v,h-p.h,h,d,d,73+i);
  }
  for(const [i,rib] of ribs.entries()) {
    const {u,v,width:w,depth,drop,leftSeat,rightSeat}=rib;
    courses.arch(u,-.247,v,w,depth,drop,91+i);
    for(const s of both) if(s<0?leftSeat:rightSeat) {
      // 跨过下层路的拱脚锚入岸台的横枕，悬臂不伸入净高。
      const x=u+s*w*.5;
      courses.pier(x,v,-.25-drop,-.242,.524,depth+.07,128+i);
      box(body,'#655557',x+s*.23,-.252-drop*.46,v,.86,drop*.91,depth,'stone');
    }
  }
  body.userData.ribs=ribs;
  for(const side of both) {
    if(width<2 || length<5) continue;
    // 端柱与长扶手同轴，避免高低两重护栏互穿。
    const z=side*(width*.5+.048);
    for(const s of both) {
      const u=s*length/2,h=1.67;
      courses.pier(u,z,-.244,h,.48,.365,136+s);
      box(body,'#be955f',u,h+.026,z,.506,.057,.395,'metal');
      const seal=box(body,'#9c714e',u,h-.25,z+side*.184,.135,.135,.034,'metal');
      seal.rotation.z=Math.PI/4;
    }
    box(body,'#775a42',0,-.073,z,length-.17,.146,.128,'metal');
    box(body,'#c4965e',0,.021,z,length-.17,.036,.112,'metal');
  }
  batch(body);
  courses.finish(body);
  return body;
}

function crossing(root,env,frame,b,sections) {
  const plan=bridgePlan(env,b),{width,length,yaw,posts,seats}=plan;
  const stonework=group(root,b.x,b.y*rise,b.z,yaw);
  stonework.name='桥台/'+keyOf(env.world(b));
  // 一座桥有两个岩石承口。端梁向岸内咬合，顶面与通路平齐，绝不另添一格台阶。
  const body=group(stonework),guard=group(stonework),fixed=group(stonework);
  body.name='桥板/'+keyOf(b);guard.name='护栏/'+keyOf(b);
  const metal=env.kind==='town' || b.y>(env.stream?.crossing.y??b.y);
  const {planks,rails}=surfaceAndRails(frame,plan,metal?5:3);
  const tint=metal?iron:timber,skin=metal?'metal':'wood';
  if (planks) body.add(planks);
  else {
    const count=Math.ceil(length*4);
    for(let i=0;i<count;i++)
      box(body,i%3?tint:'#7a6054',length*((i+.5)/count-.5),-.067,0,length/count-.003,.134,width,skin);
    for(const s of both) box(body,iron,0,-.19,s*width*.36,length,.12,.087,'metal');
    batch(body);
  }
  if(rails) {
    guard.add(rails);
    if(metal) parapet(guard,plan);
  }
  else {
    for (const s of both) {
      for(const h of [.27,.93]) box(guard,tint,0,h,s*width*.52,length,.074,.065,skin);
      for(let i=0;i<=Math.ceil(length);i++) box(guard,tint,
        length*(i/Math.ceil(length)-.5),.46,s*width*.52,.086,1.1,.086,skin);
    }
    batch(guard);
  }
  for(const end of both) {
    const x=end*length/2;
    box(fixed,'#6a605c',x,-.167,0,.36,.144,width+.18,'stone');
    box(fixed,'#b1946f',x-end*.048,-.056,0,.095,.108,width,'metal');
    for(const side of both) {
      const z=side*(width/2+.044);
      box(fixed,stone,x,-.091,z,.315,.31,.193,'stone');
      box(fixed,'#ab8a5e',x,.061,z,.344,.047,.23,'metal');
    }
  }
  for(const p of posts) {
    const {u,v,h,size}=p,head=(p.top.y-b.y)*rise;
    box(fixed,'#534b4a',u,head-h+.055,v,size+.08,.11,size+.08,'stone');
    box(fixed,'#ac8a6b',u,head-.06,v,size+.079,.12,size+.079,'metal');
    if(h>.63) for(const sign of both) {
      const to=u+sign*.39;
      if(Math.abs(to)+.04<length/2) rod(fixed,tint,[u,-.68,v],[to,-.21,v],.088,skin);
    }
  }
  batch(fixed);
  const arches=frame.fixed('bridge/piers',[b,posts,env.base,env.layer.map(p=>[p.x,p.z,p.y,p.width,p.depth])],
    ()=>viaduct(env,b,plan),disposeSkin);
  arches.name='桥墩和侧缆/'+keyOf(b);
  stonework.add(arches);
  Object.assign(stonework.userData,{span:b,seats,posts,clearDepth:.25});
  // 只有铺板跨越整条路宽。栏杆、端枕和桥墩按各自的投影让开人物和操作目标。
  for(const [part,profile] of [[body,'deck'],[guard,'rail'],[fixed,'seat'],[arches,'pier']])
    part.userData.cutaway={kind:'span',span:b,profile};
  frame.record(stonework,'span','bridge/'+keyOf(b),b,skin);
  sections.push(body,guard,fixed,arches);
}

export function waterfront(root,env,scene,frame,sections) {
  if(!env.allowed||env.wildV4||scene.districtLayout) return;
  frame=frame.fork('waterfront',env.layoutVersion??3,env.fingerprint??'');
  if(env.stream) river(root,env,frame.fork('river',keyOf(env.stream)),scene);
  for(const b of env.spans)
    crossing(root,env,frame.fork('bridge',keyOf(b)),b,sections);
}
