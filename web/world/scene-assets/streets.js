import * as T from '../three.module.js';
import {group,box,rod,cylinder,shade,batch} from '../materials.js';
import {display} from './building.js';
import {discardGeometry} from './library.js';
import {rise,sides,axes,keyOf,grain,edgeLots,roofPlan,moved,yawFor,canopyPlans,canopyCloth,stableCode} from './layout.js';
import {skin,disposeSkin} from './fabric.js';

const both=[-1,1],iron='#48404b',brass='#bb8655',wood='#674435',slate='#584f59';
const freeTown=(node,art)=>art.disposeGeometry(node);
const outward=side=>sides[(sides.indexOf(side)+2)%4];
const span=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);

function fallbackDoor(frame,d) {
  const left=d.model==='01',axis=left?-.568:.566,dir=left?1:-1;
  const wing=group(frame,axis,0,0,d.angle*Math.PI/180);
  const leaf=group(wing,-axis,0,0);
  for(const s of both) {
    box(frame,wood,s*.764,1.27,0,.185,2.54,.233,'wood');
    box(frame,slate,s*.765,.123,0,.21,.246,.286,'stone');
    box(leaf,wood,s*.524,1.168,0,.12,2.297,.149,'wood');
    box(leaf,wood,0,1.167+s*1.08,0,1.033,.14,.135,'wood');
    box(leaf,brass,dir*.481,1.033,s*.111,.106,.245,.038,'metal');
    rod(leaf,brass,[dir*.48,1.08,s*.11],[dir*.48,1.08,s*.18],.047,'metal');
    rod(leaf,brass,[dir*.48,1.08,s*.18],[dir*.314,1.08,s*.18],.046,'metal');
  }
  if(left) for(let i=-3;i<=3;i++)
    box(leaf,i%2?'#82533b':'#735144',i*.137,1.175,0,.131,2.04,.092,'wood');
  else {
    box(leaf,'#536674',0,1.175,0,.942,2.04,.047,'glaze');
    for(const x of [-.22,.22]) box(leaf,brass,x,1.175,0,.04,2.04,.074,'metal');
    for(const y of [.54,1.696]) box(leaf,wood,0,y,0,.96,.056,.086,'wood');
  }
  for(const y of [.182,1.176,2.169]) cylinder(frame,brass,axis,y,0,.066,.066,.141,'metal',8);
  if(d.locked) box(leaf,iron,.28*dir,.936,.111,.805,.079,.071,'metal');
  box(frame,wood,0,2.439,0,1.717,.185,.283,'wood');
  batch(frame);
}

function entrance(root,scene,d,frame,sections,selectable) {
  const a=d.origin,place=group(root,a.x,a.y*rise,a.z,yawFor(d.side));
  place.name='门斗/'+d.id;
  const slot=group(place),edge=group(place);
  slot.name='门轴/'+d.id;
  slot.userData.cutaway=edge.userData.cutaway=d.room?{kind:'room',side:d.side}:{kind:'portal',id:d.id};
  const id='DRS-'+d.model,far=frame.detail.far;
  const piece=frame.make(id+'A','door/'+d.id,art=>art.door(d.model,
    {open:d.open?1:0,bolt:d.locked?1:0,detail:far?'map':'near'}),
    {also:[id+'B'],reuse:[d.id,d.open,d.locked,far],free:(o,art)=>art.free(o)});
  if(piece) slot.add(piece);else fallbackDoor(slot,d);
  // 2.82 的门楣在整个门轴与铃铛上方。门前 0.78 格可站，框柱和门扇都在楼面外。
  for(const s of both) {
    box(edge,'#564040',s*.887,1.395,0,.102,2.79,.38,'wood');
    box(edge,slate,s*.883,-.093,0,.23,.186,.55,'stone');
    for(const y of [.17,2.599]) box(edge,brass,s*.883,y,.041,.118,.047,.39,'metal');
  }
  box(edge,wood,0,d.lintel-.048,0,1.88,.096,.34,'wood');
  box(edge,iron,0,-.184,.03,1.793,.124,.496,'stone');
  // 洞外回转面在不透视的内侧收口，不能通过门缝读取未切换的场景。
  if(d.room) {
    for (const s of both) box(edge,slate,s*.952,1.37,-.747,.11,2.74,1.48,'stone');
    box(edge,iron,0,1.379,-1.43,1.99,2.758,.076,'stone');
    box(edge,'#56483b',0,-.083,-.811,1.88,.166,1.186,'wood');
  }
  batch(edge);
  const threshold=frame.make('WAY-09','door/threshold/'+d.id,(art,kit)=>art.WAY_09_1(kit),{reuse:[d.id]});
  if(threshold) {threshold.position.z=.03;place.add(threshold);}
  else box(place,'#826446',0,-.0625,.03,1.34,.125,.5,'wood');
  const exit=scene.exits.find(e=>e.exit===d.id);
  Object.assign(slot.userData,{portal:d.id,open:d.open,locked:d.locked,front:d.front,
    hinge:d.pivot,sweep:d.sweep,handle:d.grip,angle:d.angle});
  frame.record(place,'jamb','door/'+d.id,d.front,'wood');
  if (exit && scene.trouble?.foe?.phase!=='active')
    selectable(slot,{go:exit.id,exit:exit.exit,action:exit.action});
  sections.push(slot,edge);
}

// 邻段与原件失载时，按同一坡线逐行铺出错缝瓦面。俯视仍看得见檐口、分水线和挡风边。
function coursedRoof(h,code) {
  const group=new T.Group(),full=h.width+.14,half=(h.depth+.30)/2,length=Math.hypot(half,h.crest);
  const tone={'01':[0x84614f,0x724f45],'02':[0xa05243,0x944739],
    '03':[0x544f62,0x494459],'06':[0x646576,0x4f5263]}[code];
  const zinc=code==='06',rows=zinc?1:Math.ceil(length/.342),tiles=skin({x:0,y:0,z:0},'tile');
  const columns=Math.ceil(full/(zinc?.29:.405)),pitch=full/columns;
  for(const sign of both) {
    const p=(x,v,bias=0)=>[x,h.crest*(1-v)+bias,v*sign*half];
    for(let j=0;j<rows;j++) {
      const low=(j+1)/rows,high=j/rows,offset=j%2/2;
      for(let i=0;i<columns+offset;i++) {
        const x=-full/2+Math.max(0,i-offset)*pitch,u=Math.min(full/2,-full/2+(i-offset+1)*pitch);
        const seed=grain({x:h.seed%237,z:sign},i,j);
        tiles.quad(p(x,low,.085),p(u,low,.085),p(u,high,.035),p(x,high,.035),tone[seed%2],'y',1+(seed%5)*.035);
        tiles.quad(p(x,low,.085),p(u,low,.085),p(u,low,.028),p(x,low,.028),0x3c3543,'z');
        if(zinc) tiles.quad(p(x,low,.085),p(x+.032,low,.146),p(x+.032,high,.095),p(x,high,.035),0x817a7d);
      }
    }
    tiles.quad(p(-full/2,0),p(full/2,0),p(full/2,1),p(-full/2,1),0x4a3941);
    box(group,wood,0,-.018,sign*half,full,.149,.125,'wood');
    for(const x of [-full/2,full/2]) rod(group,iron,p(x,0,.075),p(x,1,.075),.108,'metal');
  }
  tiles.finish(group);
  box(group,iron,0,h.crest+.06,0,full+.138,.196,.244,'metal');
  for(const s of both) box(group,brass,s*(full/2+.043),h.crest+.06,0,.056,.247,.278,'metal');
  batch(group);
  return group;
}

function roofKit(roof,h,frame,ground) {
  const {depth,width,crest,seed}=h;
  const {code,full,half,n,step,nativeRise,length,bands,ratio,seed8,fold,fitted}=roofPlan(h,ground);
  if(h.shed) {
    // 低铺最高压缝为 3.30，二层廊底至少 3.34。板边和折角随坡收在檐口。
    const columns=Math.ceil(full/.38),pitch=full/columns,angle=Math.atan2(crest,half);
    for(const s of both) {
      const plane=group(roof,0,crest*.5,s*half*.5);
      plane.rotation.x=s*angle;
      for(let j=0;j<columns;j++) {
        const x=(j+.5)*pitch-full*.5;
        box(plane,(seed+j)%3?'#596275':'#655e6a',x,0,0,pitch,.04,length,'metal');
        box(plane,'#8d8581',x-pitch*.5,.024,0,.025,.037,length,'metal');
      }
      box(roof,iron,0,-.052,s*half,full+.082,.135,.074,'metal');
      box(roof,brass,0,-.023,s*(half+.034),full+.082,.033,.022,'metal');
      box(roof,wood,s*width/2,-.018,0,.089,.122,depth+.11,'wood');
    }
    box(roof,iron,0,crest,.0,full+.04,.078,.148,'metal');
    batch(roof);
    roof.userData.pitch={code:'zinc',bands:1,panels:columns,length,source:'folded'};
    return;
  }
  const shells=fitted && frame.make('ROF-'+code+'A','house/slopes',(art,kit)=>{
    const build=new T.Group(),matrices=[],ends=[];
    for(const sign of both) for(let i=0;i<n;i++) for(let row=0;row<bands;row++) {
      const v=(row+.5)/bands,x=(i+.5)*step-full/2;
      const tr=new T.Object3D();
      tr.position.set(x,crest*(1-v),sign*half*v);
      tr.rotation.set(fold,sign>0?0:Math.PI,0,'YXZ');
      tr.scale.set(step/2,ratio,ratio);
      tr.updateMatrix();
      tr.matrix.multiply(new T.Matrix4().makeTranslation(0,-nativeRise/2-(code==='06'?.46:0),0));
      const edge=row===bands-1;
      if(kit) {
        matrices.push(tr.matrix);
        if(edge) ends.push(tr.matrix);
      } else for(const k of edge?[1,3,4]:[1]) {
        const m=art.roof(code,'A',k,{seed:seed8,lod:frame.detail.far});
        m.applyMatrix4(tr.matrix);build.add(m);
      }
    }
    if(kit) for(const k of [1,3,4])
      build.add(kit.instances('ROF_'+code+'A_'+k,k===1?matrices:ends,{seed:seed8}));
    return build;
  },{reuse:[code,seed8,width,depth,crest,frame.detail.far],
    free:code==='06'?discardGeometry:o=>o.traverse(m=>{if(m.isInstancedMesh)m.dispose();})});
  roof.userData.pitch={code,bands,panels:n,length,ratio,source:shells?'ticket':'courses'};
  if(!shells) {
    roof.add(frame.fixed('roof/courses',[width,depth,crest,seed,code],()=>coursedRoof(h,code),disposeSkin));
    return;
  }
  roof.add(shells);
  const ridge=code==='01' && frame.make('ROF-01B','house/ridge',(art,kit)=>{
    const result=new T.Group();
    for(let i=0;i<n;i++) {
      const piece=kit.make('ROF_01B_1',{seed:seed8});
      piece.position.set((i+.5)*step-full/2,crest,0);
      piece.scale.set(step/2,ratio,ratio);
      result.add(piece);
    }
    for (const s of both) {
      const stop=kit.make('ROF_01B_5',{seed:seed8});
      stop.position.set(s*full/2,crest,0);
      stop.rotation.y=s>0?0:Math.PI;
      stop.scale.set(1,ratio,ratio);result.add(stop);
    }
    return result;
  },{reuse:[seed8,width,depth,crest]});
  if(ridge) roof.add(ridge);
  else {
    const y=crest+(code==='06'?.09:.24)*ratio;
    box(roof,iron,0,y,0,full+.13,.21,.24,'metal');
    for(const s of both) box(roof,brass,s*(full/2+.043),y,0,.056,.247,.278,'metal');
  }
}

// 石匠用两块砌石和一块转角石交错起烟道。下沿薄铜泛水贴住屋面，压顶内缩出黑色通风口。
function chimney(roof,h) {
  if(!h.flue) return;
  const {x,z,top,bottom}=h.flue;
  const root=group(roof,x,bottom,z);
  const height=top-bottom;
  const cool=(h.seed>>>3)%3===1;
  const palette=cool?['#7e6f65','#89796d','#ad8b6f','#8a7363']:['#8f5243','#a3614e','#834840','#af7258'];
  const cap=cool?'#948671':'#a98069';
  box(root,'#49373e',0,height*.5,0,.505,height-.03,.431,'stone');
  const rows=Math.max(3,Math.ceil((height-.25)/.172)),dy=(height-.25)/rows;
  for(let j=0;j<rows;j++) {
    const y=(j+.5)*dy;
    for(const s of both) {
      const k=(h.seed+j*3+s+8)%4;
      box(root,palette[k],j%2?0:.139*s,y,j%2?.122*s:0,j%2?.548:.27,dy-.012,j%2?.235:.483,'stone');
    }
  }
  const joint=group(root,0,h.crest*(1-Math.abs(z)*2/(h.depth+.30))-bottom,0);
  joint.rotation.x=Math.sign(z)*Math.atan2(2*h.crest,h.depth+.30);
  box(joint,'#534d53',0,.076,0,.815,.105,1.025,'metal');
  box(joint,'#837468',0,.135,0,.742,.039,.954,'metal');
  box(root,cap,0,height-.235,0,.628,.096,.54,'stone');
  box(root,iron,0,height-.171,0,.668,.047,.565,'metal');
  box(root,cap,0,height-.102,0,.732,.111,.634,'stone');
  for(const s of both) {
    box(root,cap,0,height-.024,s*.244,.731,.05,.148,'stone');
    box(root,cap,s*.29,height-.024,0,.152,.05,.34,'stone');
  }
  box(root,'#302730',0,height-.041,0,.44,.018,.35,'stone');
  batch(root);
}

function gables(h) {
  const root=new T.Group(),half=h.depth/2;
  const triangle=skin({x:0,y:0,z:0},'wood');
  for(const s of both) {
    const x=s*h.width/2;
    const low=[x,-.038,-half],high=[x,h.crest+.076,0],end=[x,-.038,half];
    triangle.quad(low,high,end,end,h.seed%2?0x846352:0xbf986e,'x');
    for(const k of both) {
      rod(root,wood,[x,.05,k*half],[x,h.crest+.12,0],.115,'wood');
      rod(root,wood,[x,0,k*half*.61],[x,h.crest*.59,0],.09,'wood');
    }
    box(root,wood,x,h.crest*.5,0,.142,h.crest,.101,'wood');
    box(root,wood,x,.033,0,.136,.166,h.depth+.24,'wood');
    if(h.crest>1.48 && h.depth>=3.41 && (h.seed>>>4)%3) {
      const p=group(root,x+s*.083,h.crest*.545,0,s*Math.PI/2);
      box(p,'#30282d',0,0,.006,.645,.66,.064,'wood');
      for(const k of both) {
        box(p,wood,k*.347,0,.054,.076,.72,.093,'wood');
        rod(p,wood,[k*.415,.271,.047],[0,.487,.047],.083,'wood');
      }
      for(let j=-2;j<=2;j++) box(p,j===0?'#ac8457':'#896846',0,j*.117,.076,.591,.089,.091,'wood').rotation.x=.51;
      box(p,'#957957',0,-.335,.07,.862,.093,.167,'wood');
    } else box(root,brass,x+s*.079,h.crest*.637,0,.048,.263,.263,'metal').rotation.x=Math.PI/4;
  }
  batch(root);triangle.finish(root);
  return root;
}

// 二楼的染布挂在窗台托臂外侧。两枚扣钉间垂成弧，窄金边随每折布向前鼓起。
// 窗洞、窗楣和屋外滴水线不位移。远看仍留双色外轮廓，不把它画到封闭的邻段。
function sash(frame,style,far) {
  const tones=[['#20453e','#236c5c','#50957c'],['#522634','#963742','#ca6153'],
    ['#213449','#285e72','#51859b'],['#59352c','#9d5635','#ce8642'],['#31273e','#583d67','#85658e']];
  const [shade,middle,light]=tones[style%5],n=far?7:13;
  const pin=i=>1.34*(i/n-.5);
  const fall=u=>-.658-.255*(1-u*u);
  box(frame,'#4b3331',0,-.674,.288,1.436,.071,.086,'wood');
  for(let i=0;i<n;i++) {
    const a=pin(i),b=pin(i+1),u=(a+b)/1.34;
    const tilt=Math.atan((fall(b/.67)-fall(a/.67))/(b-a));
    const y=fall(u),w=(b-a)/Math.cos(tilt)+.009;
    const z=.327+(1-u*u)*.043+.019*Math.sin(i*2.46);
    const cloth=group(frame,(a+b)/2,y,z);
    cloth.rotation.z=tilt;
    box(cloth,shade,0,0,0,w,.209,.082,'cloth');
    box(cloth,i%3?middle:light,0,.016,.039,w,.106,.038,'cloth');
    box(cloth,'#d3a159',0,-.074,.045,w,.027,.033,'cloth');
    if(!far) box(cloth,middle,0,.099,.031,w,.037,.034,'cloth');
  }
  for(const s of both) {
    box(frame,shade,.649*s,-.796,.303,.084,.273,.087,'cloth');
    box(frame,'#dab276',.649*s,-.922,.312,.119,.064,.104,'metal');
    box(frame,'#c18845',.646*s,-.646,.376,.124,.124,.068,'metal').rotation.z=.785;
  }
}

// 低窗花槽。花簇、垂枝和外露的铁箍合入墙面原有材质批次。
function windowGarden(frame,seed,far) {
  box(frame,'#533933',0,-.567,.244,1.12,.188,.245,'wood');
  box(frame,'#af7b50',0,-.49,.349,1.154,.053,.062,'wood');
  box(frame,'#855132',0,-.628,.347,1.141,.045,.052,'wood');
  for(const s of both) {
    box(frame,iron,s*.364,-.562,.369,.053,.202,.044,'metal');
    box(frame,brass,s*.364,-.555,.396,.031,.032,.024,'metal');
  }
  const petal=['#e59d56','#dd8789','#b496d6','#e7cc9c'][seed%4];
  const stalks=far?5:11;
  for(let i=0;i<stalks;i++) {
    const k=grain({x:0,z:0},i,3,seed),x=(i+.5)/stalks-.5;
    const y=-.358+.035*(k%5),z=.271+.043*((k>>>7)%3);
    const green=['#516736','#78904a','#345039','#71804a'][(k>>>4)%4];
    const leaf=box(frame,green,x,y-.121,z,far?.183:.104,.251,.106,'cloth');
    leaf.rotation.z=.86*Math.sin(i*7);
    if(!far) {
      box(frame,'#9fac59',x+.051,y-.094,z+.025,.076,.115,.093,'cloth').rotation.z=-.66;
      if((k>>>6)%6===0 && Math.abs(x)>.153) {
        const drop=3+((k>>>17)%4);
        for(let j=0;j<drop;j++) {
          const p=x+.04*Math.sin(i+j*1.71),h=-.472-j*.089;
          box(frame,j%2?green:'#677f45',p,h,.406-(j/drop)*.088,.097,.144,.052,'cloth')
            .rotation.z=j%2?-.62:.66;
        }
      }
    }
    if((k>>>1)%4!==0) {
      box(frame,petal,x,y,z+.038,.109,.083,.093,'cloth').rotation.z=.58;
      if(!far) {
        box(frame,petal,x-.046,y+.013,z+.063,.065,.064,.051,'cloth');
        box(frame,'#f5dd8a',x-.017,y+.017,z+.094,.047,.043,.028,'cloth');
      }
    }
  }
}

// 按实际开洞留榫。沿街铺的卷帘、铅玻璃、小券和石台都挂在同一堵墙上。
function shutter(root,x,seed,far,low=.965,style=0) {
  const frame=group(root,x,low+.571,0);
  const cool=['#445063','#596578','#587179'],warm=['#856055','#79504c','#695655'];
  const dye=['#535c54','#864f42','#3c616a','#755539','#525470'][style%5];
  const glass=((seed>>>5)%4?cool:warm)[seed%3];
  box(frame,glass,0,0,0,1.133,1.142,.064,'glaze');
  // 只保留玻璃的环境反射。上沿暗槽、外挑石台及榫托在近角产生真正的遮阴。
  box(frame,slate,0,-.662,.12,1.427,.093,.394,'stone');
  box(frame,'#8b7667',0,.698,.093,1.43,.133,.371,'stone');
  for(const s of both) {
    box(frame,wood,s*.57,0,.086,.095,1.313,.245,'wood');
    box(frame,wood,0,s*.57,.075,1.282,.101,.297,'wood');
  }
  if(!far && style%3===0) {
    // 菱格窗。斜棂的端点收在窗框上，不在墙体上叠彩片。
    for(const k of both) for(let i=-2;i<=2;i++) {
      const v=i*.362,a=Math.max(-.54,v-.54),b=Math.min(.54,v+.54);
      rod(frame,iron,[a,k*(a-v),.083],[b,k*(b-v),.083],.031,'metal');
    }
    for(const s of both) box(frame,'#ae8055',.179*s,.179,.061,.238,.238,.014,'metal').rotation.z=Math.PI/4;
  } else {
    for(const y of [-.215,.208]) box(frame,'#aa8660',0,y,.102,1.139,.036,.054,'wood');
    if(!far) for(const u of both) {
      const glassTint=seed%3===0?'#b77c54':'#8ba0b0';
      box(frame,glassTint,.256*u,.367,.05,.468,.286,.021,'glaze');
    }
  }
  box(frame,wood,0,0,.126,.058,1.134,.091,'wood');
  for(const s of both) {
    rod(frame,wood,[s*.413,-.873,.082],[s*.413,-.678,.264],.091,'wood');
    if(style%3===1) {
      for(let k=0;k<4;k++) {
        const a=(k+.5)*Math.PI/8;
        const brick=box(frame,k%2?'#b19b7c':'#a48366',s*Math.sin(a)*.603,
          .667+Math.cos(a)*.274,.205,.233,.107,.163,'stone');
        brick.rotation.z=-s*a*.77;
      }
      if(!far) box(frame,brass,.461*s,.191,.159,.069,.069,.052,'metal').rotation.z=Math.PI/4;
    } else {
      const side=group(frame,s*.587,0,.196,-s*(.26+((seed>>>(s>0?4:8))%4)*.147));
      box(side,dye,s*.151,0,0,.293,1.13,.057,'wood');
      if(!far) {
        for(const y of [-.24,-.08,.08,.24]) box(side,dye,s*.152,y,.041,.23,.084,.046,'wood').rotation.x=.51;
        for(const y of [-.37,.374]) {
          box(side,iron,s*.151,y,.041,.292,.046,.03,'metal');
          box(side,brass,s*.237,y,.068,.054,.053,.036,'metal');
        }
      }
    }
  }
  if(low>3 && style%3!==2 && low<5) sash(frame,style,far);
  else if((seed>>>3)%5<(low<3?3:1)) windowGarden(frame,seed,far);
  // 窗扇随整栋外墙合批，避免同一批木料拆成数百次提交。
}

// 在砌体分缝和木骨之间做立面。腰线被真门截断，高处木撑和滴水只占窗上实墙。
function dressedWall(wall,length,h,holes,woodWall,style,near) {
  const {height,seed}=h;
  const stucco=['#c6a785','#c5b090','#b99a7d','#afa99a','#c4a092'];
  const brick=['#90675b','#957264','#785e5e','#927260','#9e8270'];
  const timber=['#573e37','#614136','#534049','#5c4940','#643e32'][style%5];
  const seam=woodWall?timber:'#64535a';
  const tile=woodWall?stucco[style%5]:brick[style%5];
  const jamb=holes.find(q=>q.low===0);
  const ext=length*.5;
  const skirts=jamb?[[-ext,jamb.x-jamb.width*.5],[jamb.x+jamb.width*.5,ext]]:[[-ext,ext]];
  const strip=(a,b,y,t,d,z,c,k)=>{if(b-a>.04) box(wall,c,(a+b)*.5,y,z,b-a,t,d,k);};
  for(const [l,r] of skirts) {
    strip(l,r,.225,.452,.14,.136,seam,'stone');
    const n=Math.ceil((r-l)/.79);
    for(let i=0;i<n;i++) {
      const inc=(r-l)/n,x=l+inc*i;
      if(inc<.067) continue;
      strip(x+.007,x+inc-.007,.203,.369,.149,.162,i%3?'#8b7c70':'#776764','stone');
    }
    strip(l,r,.452,.096,.197,.174,'#aa9376','stone');
    strip(l,r,.531,.052,.149,.179,seam,'wood');
  }
  if(woodWall) for(const [l,r] of skirts) strip(l,r,.765,.091,.063,.162,timber,'wood');
  // 实墙只保留一层。板底的暗条和细窗肢按同一组洞口切出。
  const breaks=[-ext,...holes.flatMap(c=>[c.x-c.width/2,c.x+c.width/2]),ext].sort((a,b)=>a-b);
  for(let i=1;i<breaks.length;i++) {
    const l=breaks[i-1],r=breaks[i],x=(l+r)/2;
    if(r-l<.001) continue;
    let y=0;
    function fill(a,b) {
      if(b-a<.002) return;
      strip(l,r,(a+b)*.5,b-a,.28,0,woodWall?tile:'#574951','stone');
      if(!woodWall) {
        const rows=Math.ceil(b/.304);
        for(let j=Math.floor(a/.304);j<rows;j++) {
          const y=Math.max(a,j*.304),top=Math.min(b,j*.304+.304);
          if(top-y<=.018) continue;
          for(let k=Math.floor(l/.673-.5);k<=Math.ceil(r/.673);k++) {
            const start=(k+(j%2)*.5)*.673,u=Math.max(l,start),v=Math.min(r,start+.673);
            const tone=(seed+j+k*7+127)%9;
            strip(u+.004,v-.004,(top+y)/2,top-y-.011,.052,.146,
              tone<3?brick[(style+tone+1)%5]:tile,'stone');
          }
        }
      }
    }
    const cells=holes.filter(c=>Math.abs(c.x-x)<c.width/2).sort((a,b)=>a.low-b.low);
    for(const c of cells) {
      fill(y,c.low);
      y=c.high;
    }
    fill(y,height);
    if(cells.length || !woodWall || r-l<.205) continue;
    // 边柱和中柱避开每一个真实开口。上层错位的开口在两边另设窗肢。
    const count=Math.max(1,Math.ceil((r-l)/1.45));
    for(let k=0;k<count;k++) {
      const p=l+(r-l)*(k+.5)/count;
      box(wall,timber,p,(height+.5)*.5,.153,.119,height-.5,.098,'wood');
      if(!near) continue;
      for(let f=0;f<h.floors;f++) {
        const top=f===h.floors-1?height-.139:3.031+2.72*f;
        const arm=Math.min(.67,.46*(r-l)/count);
        if(arm<.17) continue;
        for(const s of both) rod(wall,timber,[p,top-.66,.17],[p+s*arm,top,.17],.095,'wood');
      }
    }
  }
  for(let f=1;f<h.floors;f++) {
    const level=3.056+(f-1)*2.72;
    strip(-ext,ext,level-.052,.194,.207,.159,timber,'wood');
    strip(-ext,ext,level+.073,.066,.242,.192,'#a68561','wood');
    if(near) {
      const n=Math.ceil(length/1.38);
      for(let j=0;j<n;j++) {
        const x=length*((j+.5)/n-.5);
        box(wall,timber,x,level-.228,.174,.137,.236,.191,'wood');
        box(wall,'#ae8c66',x,level-.232,.281,.079,.079,.039,'metal').rotation.z=Math.PI/4;
      }
    }
  }
  strip(-ext,ext,height-.105,.153,.217,.134,timber,'wood');
  strip(-ext,ext,height-.235,.056,.085,.164,'#98795c','wood');
}

// 邻段只公开实体外廓。以腰檐、分色灰泥、楔石和燕尾斜撑分出同样的层高，
// 每跨都是封闭墙肢，和可操作门窗以及室内的灯火无关。
function blindBays(wall,length,h,woodWall,style,face) {
  const {height,floors,seed}=h,half=length/2;
  const plaster=['#bf9e80','#baaa92','#b09277','#a49b8c','#bd9680'];
  const clay=['#906758','#917266','#775e58','#947461','#8f7d6c'];
  const body=(woodWall?plaster:clay)[style%5];
  const trim=woodWall?'#644332':'#6d5853',key=woodWall?'#997556':'#b2997d';
  const frame=woodWall?'wood':'stone';
  box(wall,body,0,height*.5,0,length,height,.28,'stone');
  box(wall,'#715e53',0,.226,.14,length,.45,.156,'stone');
  box(wall,'#a7896c',0,.445,.189,length,.085,.136,'stone');
  const count=Math.ceil(length/(woodWall?1.66:2.31)),span=length/count;
  for(let i=1;i<count;i++) {
    const x=i*span-half;
    box(wall,trim,x,height*.5,.164,.123,height,.133,frame);
    if(!woodWall) box(wall,key,x,.81,.202,.227,.714,.189,'stone');
  }
  for(let j=0;j<floors;j++) {
    const top=j===floors-1?height-.153:3.018+j*2.72;
    const low=j?3.156+(j-1)*2.72:.512;
    const mid=(top+low)/2;
    box(wall,trim,0,top,.177,length,.178,.163,frame);
    box(wall,key,0,top-.113,.198,length,.055,.126,frame);
    if(j===0) box(wall,trim,0,low+.213,.167,length,.084,.092,frame);
    for(let i=0;i<count;i++) {
      const x=(i+.5)*span-half;
      const roll=grain({x:face,z:style},i,j,seed);
      const start=span*.5-.067;
      if(start<.125) continue;
      if(start>.49 && (roll%5===1 || j>0 && (i+face+j+seed)%3===0)) {
        // 压在实墙上的闭合板画。只按外墙种子分色，不读取邻户门牌、灯火或室内状态。
        const w=Math.min(span-.256,1.27),a=mid-.052;
        const coat=['#48616b','#944e3b','#705646','#4a6957','#5a566b'][(style+face+((roll>>>4)%7===0?2:0))%5];
        const slats=(roll>>>8)%3;
        box(wall,'#4d3939',x,a,.161,w,1.347,.093,'wood');
        for(const s of both) {
          const u=x+s*w*.227;
          box(wall,coat,u,a,.207,w*.429,1.172,.08,'wood');
          box(wall,trim,x+s*w*.464,a,.218,.071,1.32,.128,'wood');
          for(const v of [-.376,.376]) box(wall,iron,u,a+v,.263,w*.425,.047,.047,'metal');
          if(slats===0) {
            rod(wall,trim,[u-s*w*.172,a-.336,.268],[u+s*w*.172,a+.336,.268],.059,'wood');
            for(const v of [-.376,.376]) box(wall,brass,u+s*w*.155,a+v,.294,.063,.063,.027,'metal');
          } else if(slats===1) {
            box(wall,'#45353b',u,a,.249,w*.348,.661,.034,'wood');
            for(let l=-2;l<=2;l++)
              box(wall,coat,u,a+l*.123,.275,w*.33,.105,.038,'wood').rotation.x=.46;
          } else {
            for(const v of [-1,1]) box(wall,trim,u+w*v*.162,a,.247,.031,1.116,.032,'wood');
            box(wall,key,u,a,.266,.162,.162,.035,'metal').rotation.z=.785;
            box(wall,iron,u,a,.29,.072,.072,.02,'metal').rotation.z=.785;
          }
          rod(wall,trim,[x+s*w*.337,a-.96,.157],[x+s*w*.337,a-.721,.357],.076,'wood');
        }
        box(wall,key,x,a+.679,.217,w+.134,.116,.25,frame);
        box(wall,'#a68463',x,a-.707,.266,w+.125,.132,.369,frame);
        box(wall,trim,x,a+.776,.23,w+.184,.113,.32,frame);
      } else if(woodWall) {
        if(roll%4===0 && start>.38) {
          for(const s of both) rod(wall,trim,[x-s*start,top-.118,.166],[x+s*start,low+.317,.166],.085,'wood');
          box(wall,key,x,mid+.099,.22,.17,.17,.06,'wood').rotation.z=.785;
        } else {
          for(const s of both) rod(wall,trim,[x+s*start,top-.771,.162],
            [x+s*start*.196,top-.126,.162],.103,'wood');
          const y=low+(top-low)*.361;
          box(wall,trim,x,y,.163,span-.118,.115,.087,'wood');
          if(start>.444 && roll%2) {
            const a=span*.258;
            for(const s of both) rod(wall,trim,[x-s*a,y-.02,.154],[x+s*a,low+.198,.154],.077,'wood');
          }
        }
      } else {
        const width=span-.203;
        box(wall,'#70524a',x,mid,.154,width,top-low-.334,.048,'stone');
        const panel=clay[(style+(roll>>>1)%3)%5];
        box(wall,panel,x,mid-.101,.193,width-.126,top-low-.632,.063,'stone');
        for(let k=0;k<4;k++) {
          const r=(roll>>>(k*4))&15;
          const p=x+width*(k%2?1:-1)*(.19+r*.01);
          box(wall,clay[(style+k+1)%5],p,low+.538+k*.326,.226,width*.27,.204,.027,'stone');
        }
        // 背墙有砌补、封拱和系梁端三种做法。短砖与券石嵌在同一片墙上，不公开室内。
        const infill=(roll>>>6)%6;
        if(infill<=1 && width>.94) {
          const r=Math.min(.472,width*.307),y=mid+.096;
          for(const s of both) box(wall,key,x+s*r,y-.367,.249,.117,.741,.112,'stone');
          for(let k=0;k<7;k++) {
            const t=Math.PI*(k+.5)/7;
            box(wall,k===3?'#c5aa82':key,x+r*Math.cos(t),y+r*Math.sin(t),.246,
              k===3?.195:.125,r*.435,.149,'stone').rotation.z=t;
          }
          box(wall,trim,x,y-.73,.232,2*r+.224,.106,.157,'stone');
        } else if(infill===2) {
          box(wall,key,x,mid+.12,.24,.373,.373,.088,'stone').rotation.z=.785;
          box(wall,iron,x,mid+.12,.29,.205,.205,.036,'metal').rotation.z=.785;
          box(wall,brass,x,mid+.12,.313,.091,.091,.028,'metal');
        } else if(infill===3) {
          for(const k of both) {
            const u=x+k*width*.31;
            box(wall,iron,u,mid-.065,.258,.071,.628,.049,'metal');
            box(wall,brass,u,mid-.065,.298,.106,.106,.043,'metal').rotation.z=.785;
          }
        }
        for(const s of both) {
          box(wall,key,x+s*width*.427,top-.444,.194,width*.154,.35,.127,'stone');
          rod(wall,key,[x+s*width*.48,top-.512,.202],[x,top-.194,.202],.11,'stone');
        }
        box(wall,key,x,low+.201,.185,width+.104,.088,.186,'stone');
      }
      box(wall,trim,x,top-.246,.216,.124,.261,.254,frame);
      box(wall,brass,x,top-.24,.354,.065,.065,.026,'metal').rotation.z=Math.PI/4;
    }
  }
}

// 街屋在低岸或地下步道一侧会露出整层墙基。四面共用同一标高的错缝料石，
// 角石咬合，压檐在通风铁箅上方挑出。所有凸面都止于原有墙裙以内。
function footing(h,base,far,at) {
  const {seed,width,depth}=h,root=new T.Group(),m=skin(at,'limestone');
  const palette=[0x867369,0x735f59,0x927967,0x7c6c68,0x827273,0x716460,0x897067];
  const edges=[0xa39078,0xb39876,0x947766,0x998374];
  const from=Math.min(base,-.29),top=-.271,rows=Math.ceil((top-from)/.423);
  const step=(top-from)/rows;
  for(const [side,[dx,dz]] of [[0,[0,1]],[1,[1,0]],[2,[0,-1]],[3,[-1,0]]]) {
    const w=dx?depth:width,ext=w/2,offset=(dx?width:depth)/2;
    const v=(x,y,z)=>[dz*x+dx*(offset+z),y,dz*(offset+z)-dx*x];
    const f=dx?'x':'z';
    function block(l,r,b,t,z,tint,back=0,gain=1) {
      if(r-l<.02 || t-b<.01) return;
      m.quad(v(l,b,z),v(r,b,z),v(r,t,z),v(l,t,z),tint,f,gain);
      if(z<=back+.003) return;
      m.quad(v(l,t,z),v(r,t,z),v(r,t,back),v(l,t,back),tint,'y',gain*1.25);
      if(far && z<.055) return;
      for(const x of [l,r]) m.quad(v(x,b,back),v(x,b,z),v(x,t,z),v(x,t,back),tint,dx?'z':'x',gain*.75);
    }
    const salt=grain(at,side,1,seed),count=Math.max(2,Math.round(w/.93));
    block(-ext-.028,ext+.028,top,-.187,.073,0x584346);
    block(-ext-.049,ext+.049,-.187,-.119,.111,edges[salt%4]);
    for(let j=0;j<rows;j++) {
      const hi=top-j*step,lo=hi-step,over=j%2?.5:0;
      const scale=(j===0?.73:j>rows-3?.71:1);
      for(let i=0;i<count+over;i++) {
        const l=Math.max(-ext,(i-over)*w/count-ext),r=Math.min(ext,(i+1-over)*w/count-ext);
        const key=grain(at,i,j,salt);
        const end=i===0||i+1>=count+over;
        const tint=end?edges[key%4]:palette[key%7],z=end?.074:.026+(key%6)*.005;
        const faceGain=scale*(.95+((key>>>7)%5)*.031);
        block(l+.007,r-.007,lo+.012,hi-.009,z,tint,0,faceGain);
        if(!far) {
          block(l+.016,r-.016,hi-.038,hi-.009,z+.003,tint,z,faceGain*1.33);
          // 檐下的纵向水痕及边角缺口不按楼层重复。
          const cut=key%2?l+.022:r-.124;
          if((key>>>2)%4===0) block(cut,cut+.099,lo+.011,lo+.057,z+.003,0x51474a,z);
          if(!end && (key>>>6)%3===0) {
            const a=l+.067+(key%7)*.071;
            block(a,Math.min(r-.01,a+.123),hi-step*.62,hi-.042,z+.004,tint,z+.003,.62);
          }
        }
      }
      // 转角沿两轴交替伸出，合拢侧缝。墙脚末两皮石的厚度和色调较深。
      const nose=(j+side)%2?.125:.102;
      for(const s of both) {
        const a=s*ext;
        const tip=(j+side)%2?.362:.561;
        block(a-(s<0?nose:tip),a+(s<0?tip:nose),lo+.009,hi-.006,nose,
          edges[(side+j+salt)%4],-.019,scale);
      }
    }
    if(rows<5 || w<2.3) continue;
    const bays=Math.max(1,Math.floor(w/2.78));
    for(let i=0;i<bays;i++) {
      const c=grain(at,i,side,salt),x=((i+.5)/bays-.5)*w;
      const y=top-2*step;
      if((c>>>5)%4===1) {
        // 锚铁压在料石面上，收住木楼梁端。
        block(x-.035,x+.035,y-.28,y+.27,.086,0x483940,.043);
        block(x-.192,x+.192,y-.038,y+.045,.094,0x52494a,.053);
        block(x-.053,x+.053,y-.05,y+.051,.115,0xa77a48,.09);
        continue;
      }
      const rise=.268,r=.326;
      block(x-r,x+r,y-.303,y,.059,0x24222c,.046);
      for(let j=0;j<7;j++) {
        const arc=(a,r,h,z)=>v(x+r*Math.cos(a),y+h*Math.sin(a),z);
        const a=j*Math.PI/7,b=(j+1)*Math.PI/7;
        m.quad(v(x,y,.059),arc(a,r,rise,.059),arc(b,r,rise,.059),v(x,y,.059),0x24222c,f);
        const k=j===3?.179:.109;
        m.quad(arc(a+.023,r,rise,.105),arc(a+.023,r+k,rise+k,.088),
          arc(b-.024,r+k,rise+k,.088),arc(b-.024,r,rise,.105),edges[(j+salt)%4],f);
      }
      for(const s of both) block(x+s*(r+.057)-.054,x+s*(r+.057)+.054,
        y-.302,y,.102,0x90735f,.055);
      for(let j=-2;j<=2;j++) block(x+j*.119-.019,x+j*.119+.019,y-.316,
        y+rise*Math.sqrt(1-(j*.119/r)**2),.079,0x74605b,.06);
      block(x-.487,x+.487,y-.395,y-.304,.141,0xb19a78,.05);
      block(x-.407,x+.407,y-.446,y-.396,.092,0x4b393c,.04);
    }
  }
  m.finish(root);
  return root;
}

// 外壳立面、侧墙、后墙、山墙与屋脊独立于进门后的室内尺度。层高用屋身统一的标高。
function shell(h,frame,env,scene,root,sections) {
  const {width,depth,shift,at,side,seed,height,door}=h;
  const house=group(root,at.x,at.y*rise,at.z,yawFor(side));
  house.name='街屋/'+h.id;
  const core=group(house,shift,0,-depth/2);
  const base=env.base-at.y*rise;
  const cellar=group(core);
  cellar.name='地基/'+h.id;
  box(cellar,'#392f36',0,base/2-.033,0,width,-base-.066,depth,'stone');
  box(cellar,'#77635a',0,-.078,0,width+.089,.155,depth+.133,'stone');
  if(base<-.4) {
    const far=frame.detail.far || !h.near,world=env.world(at);
    cellar.add(frame.fixed('ashlar',[width,depth,world,seed,base,far],()=>footing(h,base,far,world),disposeSkin));
  }
  const walls=group(core);
  walls.name='外墙/'+h.id;
  const roof=group(core,0,height,0);
  roof.name='屋顶/'+h.id;
  cellar.userData.cutaway=walls.userData.cutaway=roof.userData.cutaway={kind:'facade',id:h.id,body:h.body};
  if(!h.shed) roof.add(frame.fixed('gable',[width,depth,h.crest,seed],()=>gables(h),disposeSkin));
  const woodWall=scene.ground==='forest'||seed%2===0;
  const style=(seed>>>6)%15;
  const shellWindows=[];
  roofKit(roof,h,frame,scene.ground);
  chimney(roof,h);
  // 远处只用同色的盲墙、承托和山墙。窗台、门牌和灯源随当前段公开。
  if(!h.near) for(let i=0;i<4;i++) {
    const yaw=i*Math.PI/2,length=i%2?depth:width,distance=(i%2?width:depth)/2;
    const wall=group(walls,Math.sin(yaw)*distance,0,Math.cos(yaw)*distance,yaw);
    blindBays(wall,length,h,woodWall,style,i);
  }
  const sills=[.965];
  for(let i=1;i<h.floors;i++) {
    const y=3.056+(i-1)*2.72;
    sills.push(y+.56);
    box(walls,wood,0,y,0,width+.13,.145,depth+.13,'wood');
    box(walls,slate,0,y+.105,0,width+.172,.072,depth+.172,'stone');
  }
  for(let i=0;h.near && i<4;i++) {
    const face=sides[(sides.indexOf(side)+6-i)%4];
    const yaw=i*Math.PI/2,length=i%2?depth:width;
    const distance=(i%2?width:depth)/2;
    const wall=group(walls,Math.sin(yaw)*distance,0,Math.cos(yaw)*distance,yaw);
    const holes=[];
    if(!i && door) holes.push({x:-shift,width:1.87,low:0,high:door.lintel});
    const bays=Math.max(1,Math.floor(length/2.08));
    const xs=Array.from({length:bays},(_,i)=>length*((i+.5)/bays-.5));
    if(!i && door) {
      xs.length=0;
      for(const s of both) {
        const w=length*.5+shift*s-.935;
        const n=Math.floor(w/1.872);
        for(let j=0;j<n;j++) xs.push(-shift+s*(.935+w*(j+.5)/n));
      }
    }
    for(const low of sills) for(const x of xs) {
      if(length<1.84 || holes.some(c=>c.high>low && Math.abs(x-c.x)<c.width/2+.70)) continue;
      holes.push({x,width:1.134,low,high:low+1.142});
      shutter(wall,x,grain(env.origin,at.x+x,at.z+i,seed+Math.round(low*100)),frame.detail.far,low,
        style+(low>3?1:0));
      const q=moved(h.body,face,-x,distance,low);
      shellWindows.push({...q,id:h.id+'/glass/'+i+'/'+x+'/'+low,side:face,width:1.134,height:1.142,thickness:.30});
    }
    dressedWall(wall,length,h,holes,woodWall,style,!frame.detail.far);
  }
  for(const s of both) for(const k of both) {
    const x=s*(width/2-.006),z=k*depth/2;
    box(walls,wood,x,height/2,z,.215,height,.215,'wood');
    box(walls,slate,x,.222,z,.288,.442,.287,'stone');
  }
  for(const k of both) {
    box(walls,wood,0,height-.104,k*depth/2,width+.22,.161,.317,'wood');
    const count=Math.max(2,Math.ceil(width/.84));
    for(let i=0;i<count;i++) {
      const x=width*((i+.5)/count-.5);
      box(walls,'#8d6d52',x,height-.143,k*(depth/2+.071),.135,.177,.43,'wood');
    }
  }
  // 剖面暗封在门洞内侧，封口不占半格外的通道，不展示门后独立内景。
  box(walls,'#403138',0,.519,-.045,width-.17,.15,depth-.233,'stone');
  box(cellar,'#846d58',0,-.116,depth/2+.178,width,.211,.37,'stone');
  // 屋身向下剖开时露出封闭的木枕和横梁。只呈现结构层，不投影内景或隐藏物件。
  const beams=Math.max(2,Math.ceil((width-.44)/1.18));
  for(let j=0;j<beams;j++) {
    const x=(width-.44)*((j+.5)/beams-.5);
    const n=Math.max(2,Math.floor(depth/.347));
    for(let i=0;i<n;i++) {
      const z=(depth-.32)*((i+.5)/n-.5);
      box(walls,(i+j+seed)%3?'#725141':'#66453b',x,.604,z,(width-.44)/beams-.01,.021,(depth-.32)/n-.012,'wood');
    }
    box(walls,'#987250',x,.642,0,.146,.071,depth-.41,'wood');
    for(const s of both) {
      box(walls,iron,x,.65,s*(depth/2-.431),.157,.074,.13,'metal');
      box(walls,brass,x,.687,s*(depth/2-.431),.042,.018,.052,'metal');
    }
  }
  for(const s of both) {
    const x=s*(width/2-.246);
    box(walls,wood,x,.603,-.061,.164,.132,depth-.267,'wood');
    box(walls,slate,0,.603,s*(depth/2-.246),width-.22,.132,.156,'stone');
  }
  batch(walls);
  if(door) {
    const sign=shift>=0?1:-1;
    const pos=sign*Math.min(1.27,width/2+sign*shift-.13);
    if(Math.abs(pos)>.79) {
      const board=frame.make('STR-05','house/sign',art=>art.signRack('STR-06',1+seed%4,{}),
        {also:['STR-06'],reuse:[seed%4],free:freeTown});
      if(board) {
        board.rotation.y=-Math.PI/2;
        board.position.set(pos-shift,1.93,depth/2+.127);
        board.scale.setScalar(.71);
        board.userData.wind={kind:'sign',fixed:true};
        walls.add(board);
      }
    }
  }
  Object.assign(house.userData,{facade:h.body,glass:shellWindows,roof:h.roof,portal:door?.id??null});
  frame.record(house,'frontage','house/'+h.id,at,woodWall?'wood':'stone');
  sections.push(walls,roof,cellar);
}

// 城门过水堤。券洞、后巷和城内铺装用同一面高；缝内有砂浆，退去左右两道轮辙。
// 堤身两侧用实墙落地，空白地带只向当前边界之外延伸，不创建新的出口。
function causeway(g,base) {
  const root=new T.Group(),stone=skin(g.at,'stone');
  const r=g.clear/2,end=g.run,near=1.28,n=Math.ceil((end+near)/.32),dz=(end+near)/n;
  const paint=[0x978475,0x867769,0x867878,0x948273,0x978879,0x7e7373,0x897373];
  const track=r*.53;
  stone.flat(0,-.023,(near-end)*.5,g.clear,end+near,0x473c40);
  for(let i=0;i<n;i++) {
    const z=near-(i+.5)*dz,seed=grain(g.at,i,6,g.seed);
    const span=2*r/Math.max(3,Math.floor(2*r/.49)),phase=(i%2)*span*.5;
    const outside=Math.max(0,-z-g.depth*.5);
    const light=.72+.28*Math.min(1,Math.max((z+.2)*.71,outside*.53));
    for(let j=0;j*span-phase<2*r-.002;j++) {
      const a=Math.max(-r,-r+j*span-phase),b=Math.min(r,-r+(j+1)*span-phase);
      const x=(a+b)*.5,w=b-a-.012;
      const worn=Math.abs(Math.abs(x)-track)<.179,h=worn?-.009:.004+(seed%5)*.001;
      const code=paint[(seed+j*3)%paint.length];
      stone.quad([x-w/2,h,z-dz*.478],[x-w/2,h,z+dz*.478],[x+w/2,h,z+dz*.478],
        [x+w/2,h,z-dz*.478],code,'y',light*(worn?.75:1));
      stone.wall(x,z+dz*.478,0,1,h,-.024,w,code,0,.56);
      for(const s of both) stone.wall(x+s*w/2,z,s,0,h,-.024,dz*.956,code,0,.71);
    }
    for(const s of both) {
      const x=s*r;
      stone.wall(x,z,s,0,.01,base,dz,0x635455);
      if(z>-g.depth*.5) continue;
      const h=i%6===0?.67:.39,w=Math.min(.24,.27*r);
      const u=x-s*w*.5;
      stone.flat(u,h,z,w,dz-.01,0x9e907b);
      stone.flat(u,h-.086,z,w+.046,dz,0x837368);
      for(const k of both) {
        stone.wall(u+k*w*.5,z,k,0,h,-.02,dz-.01,0x675a5a);
        stone.wall(u,z+k*(dz-.01)*.5,0,k,h,-.02,w,0x77625e);
      }
    }
  }
  stone.wall(0,-end,0,-1,.002,base,r*2,0x5f5053);
  stone.finish(root);
  root.name='城门/车道与护堤';
  return root;
}

// 两座石墩直接落在外街地层。中央券洞向两侧收进墩肩，走道中央净高超过四格。
function cityGate(root,env,g,frame,sections) {
  const {at,side,width:w,depth:d,height:h,clear}=g;
  const gate=group(root,at.x,at.y*rise,at.z,yawFor(side));
  gate.name='城门/'+keyOf(at);
  const base=env.base-at.y*rise,r=clear/2;
  gate.add(frame.fixed('gate/paved',[g.at,g.clear,g.run,base,g.seed],()=>causeway(g,base),disposeSkin));
  for(const sign of both) {
    const x=sign*(r+w/2),pier=group(gate,x,0,0);
    pier.userData.cutaway={kind:'gate',side};
    const rows=Math.ceil((h-.48)/.43);
    box(pier,slate,0,base/2,0,w,-base,d,'stone');
    for(let i=0;i<rows;i++) {
      const size=(h-.48)/rows;
      const count=i%2===0?1:2;
      for(let j=0;j<count;j++) {
        const u=w*((j+.5)/count-.5);
        box(pier,(i+j+g.seed)%3?'#81726a':'#70666a',u,(i+.5)*size,0,w/count-.009,size-.008,d-.04,'stone');
      }
    }
    for(const y of [.23,2.38,h-.51])
      box(pier,slate,0,y,0,w+.033,.18,d,'stone');
    for(const s of both) {
      for(const u of both) {
        const x=u*(w*.5-.09);
        box(pier,'#73635c',x,1.21,s*(d/2+.036),.19,2.42,.111,'stone');
        for(let i=0;i<6;i++) {
          const size=(i%2===0?.27:.181)*Math.min(1,w*.83);
          box(pier,i%3?'#9d836e':'#82695d',u*(w*.5-size*.5),.19+i*.39,
            s*(d/2+.079),size,.376,.128,'stone');
        }
      }
      for(const y of [.12,.43,2.29,2.51]) {
        box(pier,'#a68a6f',0,y,s*(d/2+.056),w+.092,.089,.213,'stone');
      }
      box(pier,wood,0,3.62,s*(d/2-.015),w*.51,2.05,.052,'wood');
      box(pier,brass,0,4.18,s*d/2,w*.31,.055,.059,'metal');
      for(const k of both) {
        box(pier,iron,k*w*.229,3.61,s*(d/2+.028),.047,2.04,.062,'metal');
        box(pier,brass,k*w*.163,4.18,s*(d/2+.053),.064,.075,.068,'metal');
      }
      const seal=group(pier,0,3.71,s*(d/2+.057));
      box(seal,brass,0,0,0,w*.234,w*.234,.043,'metal').rotation.z=Math.PI/4;
      box(seal,iron,0,0,s*.031,w*.152,w*.152,.032,'metal').rotation.z=Math.PI/4;
      for(let i=0;i<3;i++) {
        const x=(i-1)*w*.125;
        box(pier,i===1?'#803e38':'#8d5040',x,3.11,s*(d/2+.042),w*.117,i===1?.52:.39,.04,'cloth');
      }
      for(const u of [-.32,.32]) box(pier,'#a28a73',u*w,h-.24,s*(d/2-.21),.32*w,.48,.42,'stone');
    }
    batch(pier);
    sections.push(pier);
  }
  const vault=group(gate);
  vault.userData.cutaway={kind:'gate',side};
  box(vault,slate,0,4.86,0,clear,1.26,d,'stone');
  const lift=Math.min(1.47,r*.87),n=15;
  const joint=a=>[r*Math.cos(a),4.23-lift+lift*Math.sin(a)];
  for(let i=0;i<n;i++) {
    const [x,y]=joint(Math.PI*i/n),[u,v]=joint(Math.PI*(i+1)/n);
    const mid=(x+u)/2,top=(y+v)/2;
    const rib=box(vault,i===7?'#c39869':i%2?'#9d8974':'#8d7c70',mid,top,0,
      Math.hypot(x-u,y-v)+.009,i===7?.44:.29,d+.062,'stone');
    rib.rotation.z=Math.atan2(y-v,x-u);
    for(const sign of both) {
      const lip=box(vault,i===7?brass:i%3?'#b29a7c':'#957967',mid,top,sign*(d/2+.056),
        Math.hypot(x-u,y-v)-.014,i===7?.52:.309,.14,i===7?'metal':'stone');
      lip.rotation.z=rib.rotation.z;
      const molding=box(vault,slate,mid,top,sign*(d/2+.136),
        Math.hypot(x-u,y-v)-.01,i===7?.277:.072,.063,'stone');
      molding.rotation.z=rib.rotation.z;
    }
    if(top<4.21) box(vault,'#64565b',mid,(4.24+top)/2,0,x-u+.005,4.25-top,d-.04,'stone');
  }
  for(const z of both) {
    box(vault,'#97836c',0,5.59,z*(d/2-.13),clear,.19,.26,'stone');
    for(let i=0;i<Math.ceil(clear/.8);i++) {
      const cell=clear/Math.ceil(clear/.8);
      box(vault,'#8e806d',-r+cell*(i+.5),5.75,z*(d/2-.19),cell*.64,.16,.38,'stone');
    }
  }
  batch(vault);
  sections.push(vault);
  frame.record(gate,'gate','gate/'+keyOf(at),at,'stone');
}

// 跨距决定布幅。梭形纹样顺折线拼织，不另叠一张悬空的平面图。
function wovenRoof(width,depth,height,posts,dye,seed) {
  const root=new T.Group(),cloth=skin({x:seed%7,y:0,z:0},'cloth');
  const dark=['#583035','#263e4e','#452835','#2b3549'][seed%4];
  const accent=['#d49145','#bd8750','#b87454','#b69662'][seed%4];
  const gold='#e8bc77',ivory='#f3dca3';
  for(const [i,{span,bands,surface:p}] of canopyCloth(width,depth,height,posts).entries()) {
    const thin=span<1.46,n=bands*4;
    const bandsV=[0,.039,.055,.105,.116,.172,.246,.33,.421,.5,.579,.67,.754,.828,.884,.895,.945,.961,1];
    for(let k=0;k<n;k++) {
      const u=k/n,r=(k+1)/n,col=k>>2;
      const light=[.89,.98,1.01,1.17][k%4];
      const rich=!thin && (i+col+seed)%5===0;
      const sel=thin?dark:rich?accent:dye;
      for(let j=1;j<bandsV.length;j++) {
        const v=bandsV[j-1],s=bandsV[j],border=Math.min(j,bandsV.length-j);
        const tone=border===1?dark:border===2?gold:border===3?(k%2?accent:dark):border===4?accent:sel;
        const shade=(.83+.17*Math.sin(Math.PI*v))*(.92+.08*Math.sin(7*u+3*v+i));
        cloth.quad(p(u,v),p(u,s),p(r,s),p(r,v),tone,'y',light*shade);
      }
      for(const z of [0,1]) {
        // 卷边紧贴檩条，染边向下折回一小段，反向看也不会露白。
        cloth.quad(p(u,z),p(r,z),p(r,z,-.062),p(u,z,-.062),dark,'z');
        cloth.quad(p(u,z,-.018),p(r,z,-.018),p(r,z,-.037),p(u,z,-.037),gold,'z');
      }
      if(thin) continue;
      if(k%4===0) {
        const seam=Math.min(.021/span,.41/n);
        for(let j=1;j<bandsV.length;j++) {
          const v=bandsV[j-1],s=bandsV[j];
          cloth.quad(p(u,v,.009),p(u,s,.009),p(u+seam,s,.009),p(u+seam,v,.009),j%4?accent:gold);
        }
      }
      if(k%4!==1) continue;
      const mid=(col+.5)/bands;
      // 菱形梭眼沿布幅排两列。中间偶数幅留素色，压住细碎重复。
      const diamond=(v,x,y,dy,tone)=>cloth.quad(p(mid,v-y,dy),p(mid-x,v,dy),p(mid,v+y,dy),p(mid+x,v,dy),tone);
      for(const v of [.172,.828]) {
        diamond(v,.205/bands,.042,.012,rich?ivory:gold);
        diamond(v,.115/bands,.024,.023,dark);
      }
      if((col+i+seed)%3===1) {
        for(const v of [.33,.67]) diamond(v,.094/bands,.018,.009,gold);
        for(const [w,h,dy,tint] of [[.315,.103,.017,accent],[.245,.077,.030,dark],[.16,.049,.041,gold],[.075,.026,.051,dye]])
          diamond(.5,w/bands,h,dy,tint);
      }
    }
    for(const u of [0,1]) for(let j=1;j<bandsV.length;j++) {
      const a=bandsV[j-1],b=bandsV[j];
      cloth.quad(p(u,a),p(u,b),p(u,b,-.052),p(u,a,-.052),dark,'x');
    }
  }
  cloth.finish(root);
  return root;
}

// 挡雨几何由服务器提供。檐线位于街面一侧，集水斗靠墙。原管截面保持不变，
// 公共雨棚是落地排架。檩条承接斜面，系绳、染布和铜牌都收在通行净高以上。
function marketFrame(root,env,scene,frame,e,near,cover,width,depth,height,shade,sections) {
  env.canopyPlans??=canopyPlans(env,scene.space.marks.filter(m=>!['person','foe'].includes(m.role)));
  const bays=env.canopyPlans.get(e.id);
  const steel='#52424a',timber='#70402c',ochre='#a97345';
  const h=(near.y-e.drain.y)*rise;
  const top=z=>height*(.5-z/depth)-.139;
  const frameRoot=group(root,near.x,near.y*rise,near.z,cover.rotation.y);
  const posts=frameRoot.userData.posts=[];
  frameRoot.name='市棚排架/'+e.id;
  const xs=bays.map(b=>b.x),seed=grain(env.origin,near.x,near.z,91);
  const weave=frame.fixed('canopy/cloth/'+e.id,[width,depth,height,xs,shade,seed],
    ()=>wovenRoof(width,depth,height,xs,shade,seed),disposeSkin);
  weave.name='张挂棚布/'+e.id;
  cover.add(weave);
  frame.record(weave,'drainage','canopy/cloth/'+e.id,e.drain,'cloth');
  for(const {near:a,far:b,x} of bays) {
    const bar=group(frameRoot);
    for(const {z,head,shared} of [a,b]) {
      const y=top(z);
      if(!shared) {
        const c=Math.cos(cover.rotation.y),s=Math.sin(cover.rotation.y);
        posts.push({x:near.x+c*x+s*z,y:e.drain.y,z:near.z-s*x+c*z});
        box(bar,timber,x,head/2-h,z,.147,head,.147,'wood');
        box(bar,ochre,x+.023,head/2-h,z+.074,.04,head,.01,'wood');
        box(bar,slate,x,-h+.108,z,.244,.216,.244,'stone');
        for(const q of [-h+.237,-h+.34,y-.474,y-.15])
          box(bar,steel,x,q,z,.177,.052,.177,'metal');
        box(bar,brass,x,y-.16,z+.095,.101,.081,.017,'metal');
      }
      // 柱位因门口或立管内收时把梁头接出，两端仍落在各自的檩条下。
      const lip=Math.sign(z)*(depth/2-.032);
      if(Math.abs(lip-z)>.061) rod(bar,timber,[x,y,z],[x,top(lip),lip],.15,'wood');
      for(const sign of both) if(Math.abs(x+sign*.52)<width*.5)
        rod(bar,timber,[x,y-.582,z],[x+sign*.54,y-.082,z],.084,'wood');
      const v=z-Math.sign(z)*.53;
      rod(bar,timber,[x,y-.602,z],[x,top(v),v],.092,'wood');
    }
    rod(bar,timber,[x,top(a.z),a.z],[x,top(b.z),b.z],.15,'wood');
  }
  for(const s of both) {
    const z=s*(depth/2-.032),high=top(z);
    box(frameRoot,timber,0,high,z,width,.134,.127,'wood');
    for(let i=1;i<bays.length;i++) {
      const x=bays[i-1].x+.07,length=bays[i].x-x-.07;
      const n=Math.max(2,Math.floor(length/.39));
      for(let j=0;j<n;j++) {
        const u=x+length*(j+.5)/n,low=high-.15-.137*Math.sin(Math.PI*(j+.5)/n);
        const tint=j%3===1?'#b68755':shade;
        box(cover,tint,u,(low+high)/2,z+s*.091,length/n-.009,high-low+.105,.034,'cloth');
        box(cover,'#e9bb73',u,low-.017,z+s*.115,length/n-.014,.024,.01,'cloth');
        if(j%3===0)
          box(cover,'#ce9952',u,low+.074,z+s*.117,.074,.074,.012,'metal').rotation.z=Math.PI/4;
      }
      // 交替悬挂牌记和染线。最低处保持 2.1 格以上，摊主与来客仍可从这里经过。
      if(h+high>3 && (i+s)%2===0) {
        const m=x+length*.5;
        for(const j of both) rod(cover,steel,[m+j*.17,high,z],[m+j*.17,high-.57,z],.028,'metal');
        box(cover,wood,m,high-.61,z,.65,.399,.068,'wood');
        for(const t of both) box(cover,brass,m,high-.61+.181*t,z,.68,.042,.107,'metal');
        for(const k of [-1,0,1])
          box(cover,'#d1ad67',m+k*.161,high-.612,z,.083,.083,.091,'metal').rotation.z=.785;
      }
      const room=h+high-2.15;
      if(room>.56 && length>1.52) {
        // 花绳固定在端柱，随跨度下垂。留出的中段是牌记的摆动范围。
        const cord=t=>[x+length*t,high-.158-Math.min(.31,room*.29)*Math.sin(Math.PI*t),z-s*.122];
        const count=Math.max(6,Math.round(length/.29));
        for(let j=0;j<count;j++) {
          const a=cord(j/count),b=cord((j+1)/count);
          rod(cover,'#aa8053',a,b,.032,'cloth');
          if(j===0 || Math.abs(a[0]-x-length*.5)<.47 || j%3===2) continue;
          const v=(j+i+(s>0?1:0))%3;
          const dye=['#c58042','#a53833','#4f7961'][v];
          rod(cover,ochre,a,[a[0],a[1]-.116,a[2]],.037,'cloth');
          for(const k of both)
            cylinder(cover,dye,a[0]+k*.035,a[1]-.143,a[2],.059,.024,.167,'cloth',5).rotation.z=k*.44;
        }
      }
    }
  }
  batch(frameRoot);
  frame.record(frameRoot,'drainage','canopy/frame/'+e.id,e.drain,'wood');
  sections.push(frameRoot);
  cover.userData.cutaway={kind:'awning'};
}

// 只调整中间直管长度。门口不插柱，交给两支悬挑木撑。
function drainage(root,env,scene,frame,e,sections) {
  const {outlet,drain,lip,start,end}=e,h=(outlet.y-drain.y)*rise;
  if(h<1.12) return;
  const side=outward(e.side),yaw=yawFor(side);
  const near=env.levels.find(c=>c.id && e.id===c.id+'/'+e.side);
  if(!near || near.kind==='roof') return;
  const width=span(start,end),depth=axes[side][0]?near.width:near.depth;
  const cover=group(root,near.x,near.y*rise,near.z,yaw);
  cover.name='挑檐/'+e.id;
  const height=Math.min(.27,depth*.16),angle=Math.atan2(height,depth);
  const length=Math.hypot(depth,height),count=Math.ceil(width/.42);
  const canvas=near.kind==='canopy';
  const dye=['#85413c','#3b6267','#724253','#3b5364'][grain(env.origin,near.x,near.z,91)%4];
  if(canvas) marketFrame(root,env,scene,frame,e,near,cover,width,depth,height,dye,sections);
  else for(let i=0;i<count;i++) {
    const x=width*((i+.5)/count-.5);
    box(cover,i%3===1?'#79493a':'#714337',x,height/2-.025,0,width/count-.003,.083,length,'wood').rotation.x=angle;
  }
  if(!canvas) for(const s of both) {
    const x=s*(width/2-.18);
    rod(cover,wood,[x,-.087,depth/2],[x,height-.087,-depth/2],.118,'wood');
    box(cover,wood,0,s>0?-.092:height-.091,s*depth/2,width,.105,.137,'wood');
    if(width>2.25) {
      const seat=-depth*.5+.03;
      box(cover,wood,x,-.319,seat,.152,1.148,.177,'wood');
      rod(cover,wood,[x,-.78,seat],[x,-.059,depth*.33],.122,'wood');
      for(const y of [-.692,-.081,.115]) box(cover,iron,x,y,seat+.017,.177,.069,.201,'metal');
      rod(cover,iron,[x,height-.142,seat],[x,-.631,depth*.041],.052,'metal');
      // 从檐梁收力到门柱上侧，最高点仍在原檐板内。正面两柱间保留门扇扫掠宽度。
      rod(cover,wood,[x,-.437,seat],[s*.877,-.581,seat],.14,'wood');
    }
  }
  box(cover,'#b48f62',0,-.104,depth/2+.061,width+.059,.038,.057,'wood');
  for(let i=0;i<count;i++)
    box(cover,i%3?wood:'#855842',width*((i+.5)/count-.5),-.147,depth/2+.021,.082,.098,.224,'wood');
  batch(cover);
  const pipe=group(root,outlet.x,drain.y*rise,outlet.z,yaw);
  const fall=group(pipe);
  const street=group(root,drain.x,drain.y*rise,drain.z,yaw);
  pipe.name='落水管/'+e.id;
  const home=env.houses.find(a=>a.door && a.side===side && span(a.at,near)<depth*.5+.27);
  if(home) {
    // 近墙一起让视。脱离门柱的空檐不能悬在已经剖开的街面上。
    cover.userData.cutaway=pipe.userData.cutaway={kind:'portal',id:home.id};
  }
  const d=span(end,outlet),run=Math.sqrt(Math.max(0,d*d-.18*.18));
  const kit=frame.make('STR-14','eaves/pipe/'+e.id,art=>{
    const gutter=new T.Group(),{pipeTop,top,base}=art.gutterLine;
    const bowl=art.STR_14_2(),down=art.STR_14_3(),bands=art.STR_14_4(),bend=art.STR_14_5();
    bowl.position.y=h-(top-pipeTop);
    down.position.y=base;
    down.scale.y=(bowl.position.y-base)/(pipeTop-base);
    bands.position.set(0,.619,-.196);
    gutter.add(bowl,down,bands,bend);
    // 沿正面收满整檐。原槽向 +X 下落，镜像后出水端贴左边的集水斗。
    const lead=art.STR_14_1();
    const size=Math.max(.1,(width-.26)/1.922);
    lead.scale.x=-size;
    lead.position.set(.078+.961*size,h+.036,run);
    gutter.add(lead);
    return gutter;
  },{reuse:[width,h,run],free:freeTown});
  if(kit) pipe.add(kit);
  else {
    cylinder(fall,iron,0,h/2+.072,0,.094,.094,h-.145,'metal',10);
    rod(fall,iron,[0,.145,0],[0,.145,.459],.16,'metal');
    box(fall,iron,width/2-.18,h,run,width,.133,.226,'metal');
  }
  for(const x of [-.083,.083])
    rod(fall,iron,[x,h+.047,run],[x,h-.021,.003],.041,'metal');
  const pan=group(fall,0,h+.02,run/2);
  box(pan,slate,0,-.029,0,.195,.034,run+.027,'metal');
  batch(fall);
  const channel=frame.make('STR-13','drain/'+e.id,art=>{
    const set=new T.Group(),flume=art.STR_13_1(),lid=art.STR_13_2();
    flume.position.x=.513;
    set.add(flume,lid);
    return set;
  },{reuse:[e.id],free:freeTown});
  // 贴着路面铺薄框，不在行走平面隆起一条新门槛。
  box(street,'#372f39',.513,.004,0,2.01,.008,.352,'metal');
  if(channel) {channel.position.y=.012;street.add(channel);}
  else for(let k=0;k<7;k++) box(street,iron,(k-3)*.077,.011,0,.024,.017,.314,'metal');
  Object.assign(pipe.userData,{outlet,lip,drain,line:[start,end]});
  frame.record(pipe,'drainage','eaves/'+e.id,drain,'metal');
  sections.push(cover,pipe);
}

// 在整块真实边缘找连续空位。沿坡挂脚、靠边摆柜，避开门扇、走道、梯口与桥台。
function corner(root,scene,env,frame,lot,sections) {
  const {at,side,seed,use,node}=lot;
  const street=group(root,at.x,at.y*rise,at.z,yawFor(side));
  const site='street/'+side+'/'+keyOf(at);
  street.name='街边/'+keyOf(at);
  const active=scene.services?.some(v=>v.kind==='beacon')??false;
  const width=use==='lamp' || use==='mile'?1.04:2.18;
  const height=at.y*rise-env.base;
  const support=group(street);
  box(support,slate,0,-height/2,0,width,height,1.6,'stone');
  box(support,'#8a7763',0,-.083,0,width+.046,.166,1.61,'stone');
  if(use==='display') {
    // 摊背靠半高企口板防溅，横梁上吊着一块织纹幌。高处与两侧透空，背面也看得见货架和挑檐。
    const dyed=(seed>>>7)%2?'#8b4344':'#395966';
    for(let i=-5;i<=5;i++)
      box(support,(seed+i)%3?'#795542':'#644839',.194*i,.492,-.738,.189,.978,.083,'wood');
    for(const y of [.123,.939,2.489,2.726])
      box(support,wood,0,y,-.735,2.18,.112,.129,'wood');
    const crest=group(support,(seed&2)?.388:-.375,1.978,-.757);
    box(crest,dyed,0,0,0,.811,.948,.04,'cloth');
    for(const k of both) {
      box(crest,'#e2b668',.311*k,0,-.026,.031,.935,.016,'cloth');
      box(crest,'#e2b668',0,.366*k,-.026,.714,.032,.016,'cloth');
      box(crest,brass,k*.307,.52,-.027,.052,.187,.066,'metal');
    }
    for(const [side,tone,z] of [[.343,'#daa963',-.034],[.259,'#6a4334',-.049],[.147,'#c9955d',-.06]])
      box(crest,tone,0,.019,z,side,side,.023,'cloth').rotation.z=.785;
    for(let j=-3;j<=3;j++)
      box(crest,j%2?'#ad7b49':dyed,j*.109,-.507,0,.078,.122+.027*Math.cos(j),.028,'cloth');
    for(const s of both) {
      const x=.998*s;
      box(support,wood,x,1.411,-.717,.113,2.822,.118,'wood');
      rod(support,wood,[x,2.01,-.736],[s*.488,2.486,-.736],.089,'wood');
      for(const y of [.185,.966,2.529])
        box(support,iron,x,y,-.723,.141,.074,.147,'metal');
      box(support,wood,x,1.28,.657,.113,2.56,.113,'wood');
      rod(support,wood,[x,2.51,.675],[x,2.82,-.75],.091,'wood');
      rod(support,wood,[x,2.13,.65],[x,2.64,.096],.072,'wood');
    }
    for(let k=-3;k<=3;k++) {
      const tint=k%2?dyed:'#bb9360';
      box(support,tint,.311*k,2.665,-.055,.309,.087,1.58,'cloth').rotation.x=.221;
      box(support,tint,.311*k,2.43,.713,.309,.167,.053,'cloth');
      box(support,'#c7aa70',.311*k,2.373,.744,.309,.034,.018,'cloth');
    }
    display(street,site,frame,node);
  } else {
    const lamp=use==='lamp';
    const unit=lamp?frame.make('LIT-06',site+'/lamp',(art,kit)=>art.street(kit,{base:true,active,halo:false}),
      {also:['WAY-09'],reuse:[active]}):frame.make(use==='mile'?'STR-16':'STR-12',site+'/'+use,
      art=>use==='mile'?art.STR_16_1():art.STR_12_1(),{reuse:[use],free:freeTown});
    if(unit) street.add(unit);
    else if(use==='bench') {
      for(const z of [-.206,0,.206]) box(support,wood,0,.432,z,1.85,.096,.19,'wood');
      for(const s of both) {
        box(support,iron,.77*s,.36,0,.137,.074,.62,'metal');
        for(const z of both) rod(support,iron,[.77*s,.36,.19*z],[.81*s,.027,.26*z],.079,'metal');
      }
      box(support,wood,0,.242,0,1.58,.088,.092,'wood');
    } else {
      cylinder(support,slate,0,.57,0,.151,.21,1.14,'stone',6);
      for(const y of [.16,1.08]) cylinder(support,iron,0,y,0,.213,.227,.101,'metal',8);
      if(lamp) {
        box(support,active?'#e6b477':iron,0,1.312,0,.25,.344,.25,active?'lit':'metal');
        for(const x of both) for(const z of both)
          rod(support,brass,[x*.122,1.12,z*.122],[x*.122,1.49,z*.122],.024,'metal');
        cylinder(support,slate,0,1.553,0,.04,.254,.153,'metal',8);
      } else {
        cylinder(support,'#aa927d',0,1.198,0,.07,.187,.177,'stone',6);
        box(support,brass,0,.714,.181,.148,.148,.046,'metal').rotation.z=Math.PI/4;
      }
    }
  }
  batch(support);
  shade(street,0,.02,width*1.31,1.219);
  if(use==='lamp') street.userData.active=active;
  frame.record(street,'stall',site+'/'+use,at,use==='display'?'cloth':use==='bench'?'wood':'stone');
  sections.push(street);
}

export function streetHouses(root,scene,env,frame,sections,selectable) {
  if(!env.allowed) return;
  for(const d of env.doors)
    entrance(root,scene,d,frame.fork('portal',d.id),sections,selectable);
  if(env.kind!=='town') return;
  for(const h of env.houses) shell(h,frame.fork('house',h.id),env,scene,root,sections);
  for(const g of env.gates) cityGate(root,env,g,frame,sections);
  for(const line of env.eaves) drainage(root,env,scene,frame.fork('eave',line.id),line,sections);
  if (scene.space.deck?.style!=='town') return;
  const lots=env.lots??edgeLots(scene,env);
  for(const [i,lot] of lots.entries()) {
    if(!frame.detail.decor && i>1) continue;
    corner(root,scene,env,frame.fork('street',keyOf(lot.at)),lot,sections);
  }
}

// 按数据驱动的 terrainProfile 构造真实城市地形与外围纵深，彻底移除八城共用的平板+盒房背景。
function lowerCity(k,c) {
  const {width:w,depth:d,roads,span,neck,seed}=c;
  const profile=c.terrainProfile||(span?'gorge':roads.some(r=>r.kind==='quay')||c.tags?.includes('harbor')?'harbor':
    roads.some(r=>['winch','zipline','rope'].includes(r.kind))?'canopy':
    c.weather?.kind==='snow'||c.tags?.includes('cable_closed')?'sinkhole':
    roads.some(r=>['kiln','iron','tunnel'].includes(r.kind))?'volcanic':'plains');
  const drop=Math.max(0,...roads.flatMap(r=>r.path.map(p=>-p.y)));
  const box=(mat,x,y,z,a,h,b,tint,rx=0,ry=0,rz=0)=>k.box(mat,x,y,z,a,h,b,rx,ry,rz,tint);
  const hw=w/2,hd=d/2;

  if(profile==='cavern') {
    // 莫恩霍尔：地下三百米天然溶洞——四壁围合岩墙、辉光矿脉、洞顶垂悬钟乳与无源白昼裂隙，绝不放室外盒房。
    box('basalt',0,-26,0,w+260,1.2,d+260,0x1d2028);
    box('basalt',0,-13.5,0,w-.2,26,d-.2,0x3c414d);
    for(const side of both) {
      for(let i=-5;i<=5;i++) {
        const x=i*(w/9),code=stableCode([seed,'cav',side,i].join('/'));
        const h=26+(code%11)*1.4,rad=5.5+(code%4)*1.1;
        // 北侧主岩壁与垂悬钟乳、发光矿缝
        if(side<0) {
          const z=-hd-10-(code%5);
          k.cylinder('basalt',x,h*.36-8,z,rad*.82,rad*1.18,h+14,7,0x343a47);
          k.cylinder('crystal',x+1.2,h*.52,z+rad*.76,.35,.92,h*.42,5,0xc6e8ff);
          // 洞顶垂挂钟乳石（留在北沿和两翼高处，俯瞰立即可见，不挡中心路面）
          if(c.lod) {
            k.cylinder('weatheredStone',x,h*.82,z+4.5,.22,2.1,7.5+(code%5),6,0x525a6a);
            k.cylinder('daylight',x+2.4,h*.94,z+3.2,.18,.68,3.6,5,0xdaf2ff);
          }
        } else if(Math.abs(i)>=3) {
          // 南侧留出地下深渊与暗矿井，只在两侧立粗大岩柱与洞窟拱肋
          const z=hd+12+(code%4);
          k.cylinder('basalt',x,7-8,z,rad*.75,rad*1.1,26,7,0x2e3340);
        }
      }
      // 东西两侧弧形洞壁与无源穹光带
      for(let j=-3;j<=3;j++) {
        const z=j*10,code=stableCode([seed,'cw',side,j].join('/'));
        if(Math.abs(z)<5) continue;
        const x=side*(hw+10+(code%4)),h=24+(code%9)*1.3;
        k.cylinder('basalt',x,h*.38-8,z,4.8,6.8,h+14,7,0x353b48);
        if(c.lod && j<=1) {
          k.cylinder('weatheredStone',x-side*3.2,h*.84,z,.18,1.9,6.8+(code%4),6,0x545d6e);
          k.box('daylight',x-side*4.6,h*.72,z,.55,4.2,2.6,0,0,0,0xcfe9ff);
        }
      }
      // 矿井南缘下方发光暗河与深矿轨槽
      box('water',0,-18,hd+16,w+90,.6,24,0x233c4d);
      box('iron',side*(hw+3),-8,0,1.2,18,d+6,0x494d59);
    }
    return;
  }

  if(profile==='gorge' || profile==='gorge_water') {
    // 布莱克韦尔：黑水大峡谷与层叠九桥——垂直黑石崖壁、下方低跨石桥与煤气灯串、峡底翻涌雾河。
    const riverY=profile==='gorge_water'?-7.5:-34;
    box('water',0,riverY,0,w+280,1.2,d+320,0x1a2c38);
    if(c.lod) for(let i=-6;i<=6;i++) box('daylight',i*14,riverY+.75,((i*17)%5-2)*12,9,.18,1.8,0x7399ab);
    // 东西峡谷绝壁（垂直拔起，显出骑跨峡谷的惊险纵深）
    for(const side of both) {
      for(let j=-6;j<=6;j++) {
        const z=j*14,code=stableCode([seed,'gorge',side,j].join('/'));
        const x=side*(hw+16+(code%6)*1.4),h=Math.abs(riverY)+28+(code%9)*2.2;
        k.cylinder('basalt',x,riverY+h*.5,z,7.2,9.8,h,7,0x2c303a);
        if(c.lod && j%2===0) {
          box('stone',x-side*7,riverY+h*.62,z,4.8,5.6,8.2,0x444754);
          box('light',x-side*9.5,riverY+h*.62,z,.22,1.6,1.2,0xffc978);
        }
      }
    }
    // 非桥跨的悬崖平台（钟楼尖区等）保留峭壁承托拱；并统一在南北下方画出层叠下层石桥！
    if(!span) {
      box('basalt',0,(riverY-.5)/2,0,w-.4,Math.abs(riverY)+.5,d-.4,0x363a45);
      for(const side of both) for(let u=-hw+6;u<hw;u+=10) {
        box('weatheredStone',u,(riverY-.4)/2,side*(hd+.4),2.4,Math.abs(riverY),2.2,0x4c4f5c);
      }
    }
    // 俯瞰与桥边可见的上下层兄弟石桥（阶梯状跨过黑水峡谷，每桥有石拱、桥墩与暖黄气灯）
    const tiers=profile==='gorge_water'?[[12,-hd-24],[24,-hd-52]]:[[-12,hd+26],[-24,hd+56],[-12,-hd-28]];
    for(const [dy,bz] of tiers) {
      if(roads.some(r=>r.path.some(p=>Math.abs(p.z-bz)<6))) continue;
      box('weatheredStone',0,dy-.6,bz,w+32,1.4,10,0x4a4e5b);
      for(const s of both) box('stone',0,dy+.65,bz+s*4.7,w+32,1.2,.6,0x5a5d6a);
      for(let px=-hw+8;px<=hw-8;px+=22) {
        box('basalt',px,(dy+riverY)/2,bz,3.8,Math.abs(dy-riverY),10.4,0x343844);
        if(c.lod) {
          box('light',px,dy+2.4,bz+4.2,.55,.85,.55,0xffc36e);
          box('light',px,dy+2.4,bz-4.2,.55,.85,.55,0xffc36e);
        }
      }
      // 桥上低剪影书店/塔尖，让九桥重城一眼可辨
      if(c.lod) for(let bx=-32;bx<=32;bx+=16) {
        const bh=6+(stableCode([seed,dy,bx].join('/'))%5);
        box('brick',bx,dy+bh/2,bz-2.6,10,bh,4.2,0x4e3c42);
        box('light',bx,dy+bh*.45,bz-.4,1.2,1.5,.18,0xffca7a);
      }
    }
    return;
  }

  if(profile==='harbor' || profile==='harbor_cliff') {
    // 阿什港：宽阔深水港湾、白沫海面、木码头桩与停泊铁壳渔船，北侧阶梯海蚀崖。
    const seaY=profile==='harbor_cliff'?-12:-2.6;
    box('water',0,seaY,0,w+320,1.2,d+320,0x1f495e);
    if(c.lod) for(let i=-9;i<=9;i++) for(let j=-3;j<=3;j++) {
      const z=hd+8+j*12+((i*7)%5),x=i*11;
      if(z>hd+3) box('daylight',x,seaY+.65,z,4.8,.12,.55,0xbde4f0);
    }
    // 码头石岸基座（河口桥颈两侧分段承托）
    const bankW=neck?w/2-neck.halfLength:w;
    for(const dir of neck?both:[0]) {
      const cx=dir*(w-bankW)/2;
      box('weatheredStone',cx,(seaY-4)/2,0,bankW-.1,Math.abs(seaY)+4,d-.1,0x5c6068);
      for(const s of both) for(let px=cx-bankW/2+4;px<=cx+bankW/2-4;px+=6) {
        k.cylinder('darkWood',px,seaY/2-.6,s*(hd+1.1),.38,.46,Math.abs(seaY)+3.2,8,0x4b382e);
      }
    }
    // 停泊在南/东水面旁的真实铁壳/木壳船体与桅杆（就在俯瞰和码头视线里！）
    const ships=profile==='harbor_cliff'?[[-28,hd+22,0.18],[30,hd+26,-0.12]]:[[-28,hd+13,0.08],[24,hd+15,-0.1],[hw+15,4,Math.PI/2]];
    for(const [sx,sz,syaw] of ships) {
      if(roads.some(r=>r.path.some(p=>Math.hypot(p.x-sx,p.z-sz)<10))) continue;
      k.withTransform({x:sx,y:seaY+.8,z:sz,yaw:syaw},()=>{
        box('iron',0,1.1,0,15,2.4,4.8,0x3b444f);
        box('darkWood',0,2.4,0,13.6,.45,4.4,0x6e4a35);
        box('brick',-2.6,3.4,0,4.6,2.1,3.2,0x7c4a3c);
        box('light',-2.6,3.5,1.65,1.6,.9,.15,0xffcf82);
        k.cylinder('darkWood',2.2,6.8,0,.18,.28,9.2,7,0x5a3e2e);
        box('parchment',2.2,8.4,.2,4.4,2.8,.12,0xd9ccb2);
      });
    }
    // 北侧海蚀崖与错层灯港石屋（绝不在南侧海面上建盒房！）
    for(let i=-6;i<=6;i++) {
      const x=i*11,code=stableCode([seed,'hc',i].join('/'));
      const z=-hd-14-(code%4)*2,h=profile==='harbor_cliff'?16+(code%7)*1.8:9+(code%6)*1.4;
      k.cylinder('basalt',x,h*.4-4,z,4.6,6.4,h+8,7,0x49505c);
      if(c.lod && Math.abs(x)>8 && i%2===0) {
        box('stone',x,h*.72,z+2.8,7.4,5.4,5.8,0x7b756f);
        box('slate',x,h*.72+3.3,z+2.8,8.1,1.3,6.4,0x3d5563);
        box('light',x,h*.72,z+5.8,1.3,1.5,.16,0xffd088);
      }
    }
    return;
  }

  if(profile==='sinkhole' || profile==='sinkhole_rim') {
    // 维尔克：雪山天坑日井——弧形冰岩井壁、嵌入崖壁的红木暖屋与粗铜热管；井沿区可见深坑井底。
    const low=profile==='sinkhole_rim'?-34:-12;
    box('snow',0,low,0,w+280,1.2,d+280,profile==='sinkhole_rim'?0x485e70:0x9eb4c4);
    box('granite',0,(low-.4)/2,0,w-.2,Math.abs(low)+.4,d-.2,0x5a6875);
    // 环绕北、东、西三面的天坑雪岩井壁
    for(let i=-7;i<=7;i++) {
      const t=i/7,x=t*(hw+18),z=-hd-12-(1-t*t)*8;
      const code=stableCode([seed,'well',i].join('/'));
      const h=(profile==='sinkhole_rim'?14:26)+(code%7)*1.8+Math.abs(t)*8;
      k.cylinder('granite',x,h*.42-6,z,5.4,7.8,h+12,7,0x566878);
      k.cylinder('snow',x,h*.88,z,4.8,6.2,2.4,7,0xdbe9f4);
      if(c.lod && i%2===0 && Math.abs(x)>7) {
        const ly=h*.45;
        box('brick',x,ly,z+4.4,7.4,4.2,4.4,0x7d362d);
        box('snowRoof',x,ly+2.7,z+4.4,8.2,1.2,5.1,0xd8e6f2);
        box('light',x,ly,z+6.7,1.4,1.3,.16,0xffc777);
      }
    }
    for(const side of both) for(let j=-3;j<=3;j++) {
      if(Math.abs(j)===0) continue;
      const z=j*11,x=side*(hw+14+Math.abs(j)*1.5),h=22+(Math.abs(j)*3);
      k.cylinder('granite',x,h*.4-6,z,5.2,7.2,h+12,7,0x536675);
      k.cylinder('snow',x,h*.86,z,4.6,5.8,2.2,7,0xdce9f5);
    }
    // 井沿/索道南侧下方露出深井暖管环与炉光
    if(profile==='sinkhole_rim') {
      for(const r of [18,28,38]) k.ring('copper',0,-22,hd+28,r,.75,Math.PI/2,0,0,0xc77746);
      box('light',0,-29,hd+28,12,1.5,12,0xffba66);
    }
    return;
  }

  if(profile==='volcanic') {
    // 卡尔莫：火山玄武岩重工台地——黑玄武岩峭壁、流淌暗红熔岩/炉渣沟、巨型红砖烟囱与铁管架。
    box('obsidian',0,-18,0,w+280,1.2,d+280,0x272024);
    box('basalt',0,-9.2,0,w-.2,18,d-.2,0x3d363a);
    // 南北两侧紧贴护岸的发光熔岩/热渣沟（街景与俯瞰立即可辨！）
    for(const s of both) {
      const lz=s*(hd+6.5);
      box('cinder',0,-3.2,lz,w+40,1.2,8.5,0x382420);
      box('light',0,-2.45,lz,w+36,.35,3.2,0xff6224);
      for(let i=-6;i<=6;i++) {
        const x=i*11,code=stableCode([seed,'vol',s,i].join('/'));
        if(Math.abs(x)<7) continue;
        const h=14+(code%9)*1.9;
        k.cylinder('basalt',x,h*.35-6,s*(hd+16),4.2,5.8,h+12,6,0x332c30);
        if(c.lod && i%2===0) {
          // 重工业红砖烟囱与铁架
          k.cylinder('brick',x,h*.6,s*(hd+14),1.1,1.8,h*1.1,8,0x6e3a32);
          box('iron',x,h*1.12,s*(hd+14),2.6,.5,2.6,0x49464f);
        }
      }
    }
    return;
  }

  if(profile==='canopy' || profile==='forest_mire') {
    // 西尔瓦恩：百米巨杉树冠城 / 林底泥沼——下方是层叠苍翠林海与通天古杉巨干，绝无灰盒屋！
    const low=profile==='canopy'?-26:-4.5;
    box(profile==='canopy'?'moss':'mud',0,low,0,w+320,1.2,d+320,profile==='canopy'?0x243d2c:0x2b3629);
    if(profile==='forest_mire') {
      box('mud',0,-2.4,0,w-.2,4.4,d-.2,0x42362a);
      box('water',0,-2.1,hd+10,w+40,.5,14,0x27473c);
    }
    // 环绕平台四周与下方盛放的巨杉树干与多层次绿荫树冠海
    for(let i=-7;i<=7;i++) for(const side of both) {
      const code=stableCode([seed,'can',side,i].join('/'));
      const x=i*13+(side>0?4:-4),z=side*(hd+10+(code%4)*5);
      if(Math.abs(x)<6 && side>0) continue;
      const topY=profile==='canopy'?4+(code%7)*2.2:14+(code%7)*2;
      const trunkH=topY-low;
      k.cylinder('bark',x,low+trunkH*.5,z,1.8,3.1,trunkH,8,0x593728);
      k.ball('leaf',x,topY,z,6.8+(code%4),3.6,6.5,code%2?0x457348:0x345e3d);
      if(c.lod) k.ball('moss',x+2.4,topY-3.2,z-1.8,5.4,2.8,5.2,0x5c8b52);
    }
    // 树冠下方铺满俯瞰可见的林冠绿海（让高空悬桥和林海纵深极具冲击力）
    if(profile==='canopy') {
      for(let ix=-6;ix<=6;ix++) for(let iz=-4;iz<=4;iz++) {
        const code=stableCode([seed,'sea',ix,iz].join('/'));
        const x=ix*16+(iz%2)*6,z=iz*14+(code%5);
        k.ball('leaf',x,-14-(code%6),z,9.5,4.2,9.2,code%3?0x3a643f:0x527d4a);
      }
    }
    return;
  }

  if(profile==='hillside_terrace' || profile==='harbor_slope' || profile==='onsen_gorge') {
    // 宵见：纸灯坂阶梯海岛——北侧高阶石垣+黑瓦町屋+竹林，南侧逐级跌落石垣+下层屋脊+海湾水面！
    const seaY=-14;
    box(profile==='harbor_slope'?'water':'moss',0,seaY,0,w+320,1.2,d+320,profile==='harbor_slope'?0x20455a:0x2d4234);
    box('granite',0,-7.2,0,w-.2,14,d-.2,0x646266);
    // 北侧高阶石垣（+2.6m 与 +6.4m）+ 竹杉与朱红鸟居剪影
    box('granite',0,1.3,-hd-6,w+30,3.2,12,0x6e6c70);
    box('granite',0,3.4,-hd-17,w+50,7.2,12,0x5b5a5f);
    for(let i=-6;i<=6;i++) {
      const x=i*11,code=stableCode([seed,'yn',i].join('/'));
      if(Math.abs(x)<7) continue;
      if(code%3===0) {
        k.cylinder('bamboo',x,8.5,-hd-14,.26,.34,11,6,0x527a48);
        k.ball('leaf',x,13.2,-hd-14,3.8,2.4,3.8,0x3c633b);
      } else {
        box('plaster',x,6.2,-hd-15,7.6,4.2,6.2,0xd9ccb2);
        box('slate',x,9.1,-hd-15,8.8,1.5,7.2,0x2f3542);
        box('light',x,5.8,-hd-11.8,1.6,1.3,.16,0xffb866);
      }
    }
    // 南侧：港町/栈桥直接临海开阔港湾（不叠放屋顶）；坡道/温泉区顺山坡跌落两级石垣台与下层黑瓦町屋
    if(profile==='harbor_slope') {
      box('water',0,-2.1,hd+36,w+260,.8,72,0x20455a);
      return;
    }
    for(const [tier,ty,tz] of [[1,-4.2,hd+10],[2,-9.2,hd+23]]) {
      box('granite',0,ty-3,tz,w+24,6.4,11,0x5f5e64);
      for(let i=-5;i<=5;i++) {
        const x=i*12+tier*3,code=stableCode([seed,'ys',tier,i].join('/'));
        if(Math.abs(x)<7) continue;
        box('cedarWood',x,ty+2.2,tz,8.2,4.4,6.4,0x6e4a38);
        box('slate',x,ty+5.1,tz,9.4,1.6,7.4,0x2e3440);
        if(c.lod) box('light',x,ty+2.2,tz-3.3,1.8,1.2,.16,0xff9e54);
      }
    }
    return;
  }

  // 奥尔登（平原麦城）及默认生成聚落：金黄麦田梯地、灌溉渠与暖色白石红瓦屋群
  const low=-drop-8;
  box('thatch',0,low-.5,0,w+320,1,d+320,0x9b824a);
  box('sandstone',0,(low-.4)/2,0,w-.2,-low,d-.2,0x9c8e78);
  for(const side of both) {
    // 城外金黄条田与白石矮墙
    for(let i=-6;i<=6;i++) {
      const x=i*14,z=side*(hd+14),code=stableCode([seed,'pl',side,i].join('/'));
      if(Math.abs(x)<7) continue;
      if(code%3!==0) {
        box('thatch',x,low+1.4,z,11.5,1.8,9.5,i%2?0xc49c48:0xb28a3d);
        box('stone',x,low+.8,z-side*5,12,1.6,.6,0xbfb29d);
      } else {
        box('plaster',x,low+3.2,z,7.4,5.4,6.2,0xe2d6be);
        box('brick',x,low+6.6,z,8.2,1.8,7,0x8a483c);
        if(c.lod) box('light',x,low+3.4,z-side*3.2,1.2,1.4,.15,0xffd286);
      }
    }
  }
}

// 街区地面不穿过桥颈。承载路面只负责街外连接段，城区内的梯廊归挂点。
export function cityStreetBed(k,c,custom,ownsBed=false) {
  const {width:w,depth:d,neck,span}=c;
  const customBed=custom && ownsBed;
  if(!customBed) lowerCity(k,c);
  const profile=c.terrainProfile||'plains';
  const matMap={
    plains:'sandstone',harbor:'wetCobble',harbor_cliff:'wetCobble',
    sinkhole:'snow',sinkhole_rim:'snow',volcanic:'basalt',
    canopy:'cedarWood',forest_mire:'mud',gorge:'wetCobble',gorge_water:'wetCobble',
    cavern:'basalt',surface_quarry:'granite',
    hillside_terrace:'granite',harbor_slope:'wetCobble',onsen_gorge:'granite'
  };
  const material=c.weather?.kind==='snow'?'snow':c.weather?.kind==='rain'?'wetCobble':(matMap[profile]||'weatheredStone');
  const slab=(x,width)=>k.box(material,x,-.34,0,width,.64,d);
  // 树冠城高空木台及自行接管承台（ownsStreetBed）的专属城模块由 districts.js 自铺地面与地形，不压共用地基。
  if(!customBed) {
    if(neck) {
      const bank=w/2-neck.halfLength;
      if(bank>0) for(const dir of [-1,1]) slab(dir*(w-bank)/2,bank);
      if(!custom) k.box('wood',0,-.18,0,neck.halfLength*2,.36,neck.halfWidth*2);
    } else if((!span && profile!=='canopy') || !custom) slab(0,w);
  }
  for(const road of c.roads) {
    const {width,path,shaft,steps,folded}=road;
    for(let i=1;i<path.length;i++) {
      const a=path[i-1],b=path[i],dx=b.x-a.x,dz=b.z-a.z,dy=b.y-a.y;
      const length=Math.hypot(dx,dz),yaw=Math.atan2(dx,dz);
      if(!length) {
        if(shaft) for(const side of [-1,1]) {
          const x=a.x+side*1.2;
          k.rod('iron',[x,a.y,a.z],[x,b.y,b.z],.082);
        }
        continue;
      }
      const thick=steps?.19:.28,wide=folded?1.8:width;
      const midY=steps?b.y:(a.y+b.y)/2;
      k.withTransform({x:(a.x+b.x)/2,y:midY,z:(a.z+b.z)/2,yaw},()=>{
        k.box(steps?'stone':'darkWood',0,-thick/2,0,wide,thick,(steps?length:Math.hypot(length,dy))+.025,steps?0:-Math.atan2(dy,length));
        if(!folded) for(const x of [-wide/2,wide/2]) {
          k.rod('iron',[x,a.y-midY+.82,-length/2],[x,b.y-midY+.82,length/2],.035);
          if(i%3===1) k.cylinder('iron',x,.4,0,.045,.06,.86,6);
        }
      });
    }
  }
  if(custom) return;
  for(const side of [-1,1]) {
    for(let x=-w/2+6;x<w/2;x+=9) if(Math.abs(x)>4) {
      const z=side*(d/2-3);
      if(c.doors.some(p=>Math.abs(p.at.x-x)<11 && Math.sign(p.at.z)===side)) continue;
      k.add('gasLamp',{x,z});
      if(c.lod>0) k.add('marketStall',{x:x+2,z,yaw:side>0?Math.PI:0,seed:c.seed+x});
    }
    k.box('granite',0,-.014,side*2.8,w,.037,.28);
  }
}

export function commonCityInfill(k,lot,ctx) {
  const roll=stableCode([ctx.cityId,lot.id,lot.variant].join('/'));
  const w=Math.min(16,lot.solid.width-1.2),d=Math.min(12,lot.solid.depth-1);
  const floors=lot.stories||2,h=floors*3.3;
  const walls=['brick','plaster','sandstone','cedarWood','weatheredStone'];
  const roofs=['tile','slate','brick','copperPatina'];
  const wall=walls[roll%walls.length],roof=roofs[(roll>>>3)%roofs.length];
  k.box(wall,0,h/2,-d/2,w,h,d);
  k.add(roll%2?'pitchedRoof':'hipRoof',{y:h,z:-d/2,w:w+.8,d:d+.8,mat:roof});
  k.box('darkWood',0,1.25,-.05,1.6,2.5,.18);
  for(const s of both) {
    k.box('darkWood',s*(w/2-.14),h/2,-.08,.26,h,.26);
    for(let f=0;f<floors;f++) {
      const wy=f*3.3+1.65;
      k.box('darkWood',s*w*.28,wy,-.06,1.45,1.65,.14);
      k.box('light',s*w*.28,wy,.02,1.15,1.35,.08);
    }
  }
  // 檐口、条纹雨棚与招牌，保证非可进街屋同样具备商业级沿街细部。
  k.box(roll%2?'velvet':'lacquer',0,2.85,.65,w*.68,.16,1.45,.24);
  if(ctx.lod) {
    k.add('signboard',{x:w*.3,y:2.6,z:.35});
    k.add('lantern',{x:-w*.28,y:2.55,z:.3});
    k.box('brick',w*.32,h+1.4,-d*.6,1.1,2.4,1.1);
  }
}

export function commonCityFront(k,ctx) {
  const type=ctx.shellKit,roll=stableCode([ctx.architectureStyle,ctx.interiorTheme,ctx.owner]);
  const w=8+roll%5,d=6+(roll>>>4)%5,h=3.5+(roll%2)*3.1;
  const wall=['brick','plaster','sandstone','cedarWood'][roll%4];
  k.box(wall,0,h/2,-d/2-.21,w,h,d);
  k.add(roll%3?'pitchedRoof':'hipRoof',{y:h,z:-d/2,w:w+.68,d:d+.72,mat:roll%2?'tile':'slate'});
  k.add('doorFrame',{z:-.1});
  for(const side of [-1,1]) {
    k.box('darkWood',side*(w/2-.12),h/2,-.18,.24,h,.24);
    for(let y=.84;y<h-1.5;y+=3) k.add(type==='shellShrine'?'stainedWindow':'glassWindow',{x:side*w*.28,y,z:-.15,h:1.58});
  }
  if(ctx.lod) {
    k.add('signboard',{x:1.7,z:.2});
    k.add('lantern',{x:-1.4,y:2.4,z:.2});
    if(type==='shellWorkshop') k.add('pipes',{x:w*.4,z:-d/2,y:h});
    if(type==='shellWarehouse') k.add('crates',{x:-w*.41,z:.62});
  }
}
